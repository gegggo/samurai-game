// 3D-Ansicht: rendert nur bei Bedarf (kein Dauer-Loop), hält Kamera,
// Licht, Raster und Auswahlrahmen. Alle Editor-Hilfen liegen außerhalb
// der Modellwurzel und werden deshalb nie exportiert.
import * as THREE from 'three';

const isMobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;

export const view = {
  renderer: null,
  scene: null,
  camera: null,
  canvas: null,
  target: new THREE.Vector3(0, 1, 0),
  radius: 7,
  theta: 0.8,
  phi: 1.12,
  ms: 0,
  frames: 0,
  resolutionScale: isMobile ? 0.9 : 1,
  helperRoot: null,
  grid: null,
  ground: null,
  lights: {},
  dirty: true,
  frameHook: null,
  ready: false
};

let frameQueued = false;
let resizeObserver = null;

export function init(canvas) {
  view.canvas = canvas;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * view.resolutionScale);
  renderer.shadowMap.enabled = false;
  view.renderer = renderer;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14110e);
  scene.fog = new THREE.Fog(0x14110e, 28, 90);
  view.scene = scene;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 400);
  view.camera = camera;

  const hemi = new THREE.HemisphereLight(0xc8dcf0, 0x3d2f24, 1.15);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe6c2, 2.1);
  key.position.set(5, 9, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x93a9c4, 0.55);
  fill.position.set(-6, 4, -5);
  scene.add(fill);
  const ambient = new THREE.AmbientLight(0xffffff, 0.18);
  scene.add(ambient);
  view.lights = { hemi, key, fill, ambient };

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0x1b1712, roughness: 1, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.name = '__ground';
  scene.add(ground);
  view.ground = ground;

  const grid = new THREE.GridHelper(40, 40, 0x5a4a30, 0x322a20);
  grid.material.transparent = true;
  grid.material.opacity = 0.9;
  grid.position.y = 0.001;
  scene.add(grid);
  view.grid = grid;

  const axes = new THREE.AxesHelper(1.6);
  axes.position.y = 0.003;
  scene.add(axes);

  const helperRoot = new THREE.Group();
  helperRoot.name = '__helpers';
  scene.add(helperRoot);
  view.helperRoot = helperRoot;

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  resize();
  updateCamera();
  renderer.render(scene, camera);
  view.ready = true;
  invalidate();
  return view;
}

export function resize() {
  if (!view.renderer || !view.camera) return;
  const el = view.canvas.parentElement;
  const w = Math.max(1, el.clientWidth);
  const h = Math.max(1, el.clientHeight);
  view.renderer.setSize(w, h, false);
  view.camera.aspect = w / h;
  view.camera.updateProjectionMatrix();
  invalidate();
}

export function invalidate() {
  view.dirty = true;
  if (frameQueued) return;
  frameQueued = true;
  requestAnimationFrame(frame);
}

function frame() {
  frameQueued = false;
  if (!view.dirty || !view.renderer) return;
  view.dirty = false;
  updateCamera();
  const t0 = performance.now();
  view.renderer.render(view.scene, view.camera);
  const dt = performance.now() - t0;
  view.ms = view.ms ? view.ms * 0.8 + dt * 0.2 : dt;
  view.frames++;
  if (view.frameHook) view.frameHook(view);
}

export function updateCamera() {
  const c = view.camera;
  if (!c) return;
  const sp = Math.sin(view.phi), cp = Math.cos(view.phi);
  c.position.set(
    view.target.x + view.radius * sp * Math.sin(view.theta),
    view.target.y + view.radius * cp,
    view.target.z + view.radius * sp * Math.cos(view.theta)
  );
  c.lookAt(view.target);
  c.updateMatrixWorld();
}

export function orbit(dx, dy) {
  view.theta -= dx * 0.006;
  view.phi = THREE.MathUtils.clamp(view.phi + dy * 0.006, 0.06, 1.55);
  invalidate();
}

export function pan(dx, dy) {
  const scale = view.radius * 0.0016;
  const right = new THREE.Vector3().setFromMatrixColumn(view.camera.matrix, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(view.camera.matrix, 1);
  view.target.addScaledVector(right, -dx * scale);
  view.target.addScaledVector(up, dy * scale);
  view.target.y = Math.max(-2, view.target.y);
  invalidate();
}

export function zoom(factor) {
  view.radius = THREE.MathUtils.clamp(view.radius * factor, 0.25, 160);
  invalidate();
}

export function focusBox(box) {
  if (!box || box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  view.target.copy(center);
  view.radius = Math.max(1.2, size.length() * 1.15);
  view.phi = 1.05;
  invalidate();
}

export function focusObject(obj) {
  if (!obj) return;
  const box = new THREE.Box3().setFromObject(obj);
  focusBox(box);
}

export function setCameraState(s) {
  if (!s) return;
  if (Array.isArray(s.target)) view.target.set(s.target[0], s.target[1], s.target[2]);
  if (Number.isFinite(s.radius)) view.radius = s.radius;
  if (Number.isFinite(s.theta)) view.theta = s.theta;
  if (Number.isFinite(s.phi)) view.phi = s.phi;
  invalidate();
}

export function getCameraState() {
  return { target: view.target.toArray(), radius: view.radius, theta: view.theta, phi: view.phi };
}

export function setGrid(on) {
  if (view.grid) view.grid.visible = !!on;
  if (view.ground) view.ground.visible = !!on;
  invalidate();
}

export function setResolutionScale(s) {
  view.resolutionScale = THREE.MathUtils.clamp(Number(s) || 1, 0.5, 1.5);
  view.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * view.resolutionScale);
  resize();
}

export function setLighting({ ambient, key, fill, exposure } = {}) {
  if (Number.isFinite(ambient)) { view.lights.hemi.intensity = ambient; view.lights.ambient.intensity = ambient * 0.16; }
  if (Number.isFinite(key)) view.lights.key.intensity = key;
  if (Number.isFinite(fill)) view.lights.fill.intensity = fill;
  if (Number.isFinite(exposure)) view.renderer.toneMappingExposure = exposure;
  invalidate();
}

export function setBackground(hex) {
  view.scene.background.set(hex);
  view.scene.fog.color.set(hex);
  invalidate();
}

export function updateSelectionBoxes(selection) {
  const root = view.helperRoot;
  if (!root) return;
  for (const child of root.children.slice()) {
    root.remove(child);
    if (child.geometry) child.geometry.dispose();
    if (child.material) child.material.dispose();
  }
  for (const obj of selection) {
    if (!obj || !obj.visible) continue;
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) continue;
    const helper = new THREE.Box3Helper(box, 0xd7b25a);
    helper.material.depthTest = false;
    helper.material.transparent = true;
    helper.material.opacity = 0.95;
    helper.renderOrder = 10;
    root.add(helper);
  }
  invalidate();
}

function visibleChain(obj) {
  let p = obj;
  while (p) { if (p.visible === false) return false; p = p.parent; }
  return true;
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

export function screenRay(clientX, clientY) {
  const rect = view.canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, view.camera);
  return raycaster;
}

export function pick(clientX, clientY, roots) {
  const ray = screenRay(clientX, clientY);
  const hits = ray.intersectObjects(roots || [], true);
  for (const hit of hits) {
    if (!hit.object.isMesh || !visibleChain(hit.object)) continue;
    return hit;
  }
  return null;
}

export function groundPoint(clientX, clientY, y = 0) {
  const ray = screenRay(clientX, clientY);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
  const p = new THREE.Vector3();
  return ray.ray.intersectPlane(plane, p) ? p : null;
}

export function snapshot(width = 320) {
  if (!view.renderer) return '';
  view.renderer.render(view.scene, view.camera);
  const src = view.canvas;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round(width * src.height / Math.max(1, src.width));
  const ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}

export function disposeView() {
  if (resizeObserver) resizeObserver.disconnect();
  if (view.renderer) view.renderer.dispose();
}

// Bequeme Methoden für Konsole und UI.
view.updateSelectionBoxes = updateSelectionBoxes;
view.invalidate = invalidate;
view.focusObject = focusObject;
view.getCameraState = getCameraState;
view.setCameraState = setCameraState;
view.pick = pick;
view.groundPoint = groundPoint;
view.screenshot = snapshot;
view.focusBox = focusBox;
view.orbit = orbit;
view.zoom = zoom;
view.pan = pan;
