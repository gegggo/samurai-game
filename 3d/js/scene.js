'use strict';
// WebGL-Ansicht der Boss-Arena, P1: Geruest aus Szene, Kamera, Licht, Render-Loop, Resize und Context-Loss.
// Keine Spiellogik: gelesen werden nur Kamera {x, y, yaw} und Figurenpositionen (SW.Arena.view() ab P2).
(function () {
  const V = SW.View3D, RA = 9, EYE = 1.5, WALL = 3.4;
  let renderer = null, scene = null, camera = null, canvas = null, bossMesh = null;
  let raf = 0, last = 0, lost = false, ready = false;
  const view = { x: -6, y: 0, yaw: 0, boss: { x: 3, y: 0 } };
  const onFrame = [];

  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }

  function arena() {
    const root = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.CircleGeometry(RA, 64),
      new THREE.MeshStandardMaterial({ color: 0x2b2621, roughness: .96 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; root.add(ground);

    const wall = new THREE.Mesh(new THREE.CylinderGeometry(RA, RA, WALL, 48, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x3b342c, roughness: .95, side: THREE.DoubleSide }));
    wall.position.y = WALL / 2; wall.receiveShadow = true; root.add(wall);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0xd8cfae, transparent: true, opacity: .16, depthWrite: false });
    [3, 6, RA - .2].forEach(R => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(R - .04, R + .04, 72), ringMat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = .02; root.add(ring);
    });

    scene.add(new THREE.HemisphereLight(0x8fa3c4, 0x2a241e, .95));
    const sun = new THREE.DirectionalLight(0xffd6a0, 1.5);
    sun.position.set(6, 11, 5); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 40;
    sun.shadow.camera.left = -RA; sun.shadow.camera.right = RA;
    sun.shadow.camera.top = RA; sun.shadow.camera.bottom = -RA;
    scene.add(sun);

    bossMesh = SW.View3D.placeholders.fighter({ color: 0x5a2a6e, horns: true, height: 2.1 });
    scene.add(bossMesh);
    scene.add(root);
  }

  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b0e);
    camera = new THREE.PerspectiveCamera(70, 1, .08, 80);
    arena();
  }

  V.init = function () {
    if (ready) return V;
    if (!window.THREE) throw 'load:three';
    canvas = document.getElementById('webgl3d');
    if (!canvas) {
      canvas = document.createElement('canvas'); canvas.id = 'webgl3d';
      canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none;z-index:1;pointer-events:none;touch-action:none';
      document.body.appendChild(canvas);
    }
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    build();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; stop(); }, false);
    canvas.addEventListener('webglcontextrestored', () => { lost = false; build(); V.resize(); V.show(); }, false);
    window.addEventListener('resize', V.resize);
    ready = true;
    V.resize();
    return V;
  };

  V.resize = function () {
    if (!renderer || !camera) return;
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };

  V.setView = function (v) { if (v) Object.assign(view, v); };
  V.onFrame = fn => { if (typeof fn === 'function') onFrame.push(fn); };
  V.isReady = () => ready;
  V.hasContext = () => !lost;
  V.canvas = () => canvas;

  V.show = function () {
    if (!ready) return false;
    canvas.style.display = 'block'; V.resize(); start(); return true;
  };
  V.hide = function () { stop(); if (canvas) canvas.style.display = 'none'; };

  function sync() {
    const c = Math.cos(view.yaw || 0), s = Math.sin(view.yaw || 0);
    camera.position.set(view.x, EYE, view.y);
    camera.lookAt(view.x + c * 3, EYE - .25, view.y + s * 3);
    if (bossMesh && view.boss) {
      bossMesh.position.set(view.boss.x, 0, view.boss.y);
      bossMesh.rotation.y = Math.atan2(view.y - view.boss.y, view.x - view.boss.x);
    }
  }
  function frame(now) {
    if (!ready || lost) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const t = now / 1000, dt = Math.min(.1, last ? t - last : 0); last = t;
    sync();
    renderer.render(scene, camera);
    onFrame.forEach(fn => { try { fn(dt, t); } catch (e) { /* Effekt darf Bild nicht stoppen */ } });
  }
  function start() { if (!raf && ready && !lost) raf = requestAnimationFrame(frame); }
  V.start = start; V.stop = stop;

  V.dispose = function () {
    stop();
    if (renderer) { renderer.dispose(); renderer = null; }
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    window.removeEventListener('resize', V.resize);
    scene = camera = bossMesh = canvas = null; ready = false;
  };
})();
