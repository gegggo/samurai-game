// Import: GLB/glTF zuerst, OBJ und FBX nur bei Bedarf (dynamischer Import).
// Die Datei bleibt unverändert; wir arbeiten auf der Three.js-Szene.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { countObject } from '../core/dispose.js';
import { state } from '../core/scene-state.js';

const MAX_TRIANGLES_WARN = 400000;
const MAX_FILE_WARN = 40 * 1024 * 1024;

let baseUrl = '';

export function setBaseUrl(url) { baseUrl = url || ''; }

export function safeName(name) {
  return String(name || 'Modell')
    .replace(/\.[^.]+$/, '')
    .replace(/[^\w\-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'Modell';
}

function convertMaterial(mat) {
  if (!mat || mat.isMeshStandardMaterial || mat.isMeshBasicMaterial) return mat;
  const std = new THREE.MeshStandardMaterial({
    name: mat.name || 'Material',
    color: mat.color ? mat.color.clone() : new THREE.Color(0xcccccc),
    map: mat.map || null,
    transparent: !!mat.transparent,
    opacity: mat.opacity != null ? mat.opacity : 1,
    side: mat.side,
    emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
    metalness: 0,
    roughness: 0.82
  });
  if (mat.map) std.map = mat.map;
  mat.dispose();
  return std;
}

function normalizeMaterials(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    if (Array.isArray(o.material)) o.material = o.material.map(convertMaterial);
    else if (o.material) o.material = convertMaterial(o.material);
  });
}

// Texturen auf eine Höchstkante bringen. Das spart auf dem iPhone viel Speicher.
function clampTextures(root, max) {
  if (!max || max < 64) return 0;
  let changed = 0;
  const replacements = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      if (!mat) continue;
      for (const key of Object.keys(mat)) {
        const tex = mat[key];
        if (!tex || !tex.isTexture || !tex.image) continue;
        const img = tex.image;
        const w = img.width || img.naturalWidth || 0;
        const h = img.height || img.naturalHeight || 0;
        if (!w || !h || (w <= max && h <= max)) continue;
        let next = replacements.get(tex);
        if (!next) {
          const f = max / Math.max(w, h);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * f));
          c.height = Math.max(1, Math.round(h * f));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          next = new THREE.CanvasTexture(c);
          next.name = tex.name;
          next.colorSpace = tex.colorSpace;
          next.wrapS = tex.wrapS;
          next.wrapT = tex.wrapT;
          next.magFilter = tex.magFilter;
          next.minFilter = tex.minFilter;
          next.flipY = tex.flipY;
          next.repeat.copy(tex.repeat);
          next.offset.copy(tex.offset);
          next.center.copy(tex.center);
          next.rotation = tex.rotation;
          next.needsUpdate = true;
          replacements.set(tex, next);
          changed++;
        }
        mat[key] = next;
      }
    }
  });
  replacements.forEach((next, old) => { if (next !== old) old.dispose(); });
  return changed;
}

function stripHelpers(root) {
  const remove = [];
  root.traverse(o => { if (o.isCamera || o.isLight) remove.push(o); });
  remove.forEach(o => o.parent && o.parent.remove(o));
  return remove.length;
}

function resources(files) {
  const urls = new Map();
  for (const f of files) urls.set(f.name, URL.createObjectURL(f));
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => {
    const clean = decodeURIComponent(url.split('?')[0].split('/').pop());
    return urls.get(clean) || url;
  });
  return { manager, urls };
}

function releaseResources(urls) {
  for (const u of urls.values()) URL.revokeObjectURL(u);
}

export async function importFiles(fileList, { name } = {}) {
  const files = Array.from(fileList || []);
  if (!files.length) throw new Error('Keine Datei gewählt.');
  const main = files.find(f => /\.(glb|gltf|obj|fbx)$/i.test(f.name));
  if (!main) throw new Error('Format nicht erkannt. Unterstützt: GLB, glTF, OBJ, FBX.');
  const ext = (main.name.split('.').pop() || '').toLowerCase();
  const { manager, urls } = resources(files);
  const warnings = [];
  let root, clips = [];

  try {
    if (ext === 'glb' || ext === 'gltf') {
      const loader = new GLTFLoader(manager);
      const buffer = await main.arrayBuffer();
      const gltf = await loader.parseAsync(buffer, '');
      root = gltf.scene || gltf.scenes[0];
      if (!root) throw new Error('Die Datei enthält keine Szene.');
      // Animationen bleiben an der Datei: nur ansehen, nicht exportieren.
      clips = Array.isArray(gltf.animations) ? gltf.animations.slice() : [];
      // Ein GLB mit genau einem Wurzelknoten wird direkt übernommen; sonst
      // entsteht eine sinnlose Hülle namens „AuxScene“ um das eigentliche Modell.
      if (root.children.length === 1 && /^(AuxScene|Scene)$/i.test(root.name || '')) root = root.children[0];
    } else if (ext === 'obj') {
      const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
      const loader = new OBJLoader(manager);
      const text = await main.text();
      root = loader.parse(text);
      warnings.push('OBJ bringt keine Materialien mit. Farben im Material-Tab setzen.');
    } else if (ext === 'fbx') {
      const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
      const loader = new FBXLoader(manager);
      const buffer = await main.arrayBuffer();
      root = loader.parse(buffer, '');
      if (!root) throw new Error('FBX konnte nicht gelesen werden.');
      warnings.push('FBX: Animationen werden nicht übernommen.');
    } else {
      throw new Error(`Format .${ext} wird nicht unterstützt.`);
    }
  } finally {
    releaseResources(urls);
  }

  if (!root) throw new Error('Modell konnte nicht gelesen werden.');
  const stripped = stripHelpers(root);
  if (stripped) warnings.push(`${stripped} Kamera/Licht aus der Datei entfernt.`);
  normalizeMaterials(root);

  // Wurzel benennen; leere Zwischenknoten bleiben als Gruppen erhalten.
  const rootName = safeName(name || main.name);
  if (!root.name) root.name = rootName;
  else root.name = safeName(root.name);
  if (/^Scene$/i.test(root.name)) root.name = rootName;

  // Texturgröße begrenzen, solange die Bilder noch im Speicher sind.
  const clamped = clampTextures(root, state.textureCap);
  if (clamped) warnings.push(`${clamped} Textur(en) auf ${state.textureCap} px begrenzt.`);

  const info = countObject(root);
  if (main.size > MAX_FILE_WARN) warnings.push(`Große Datei (${(main.size / 1048576).toFixed(1)} MB). iPhone-Speicher beobachten.`);
  if (info.triangles > MAX_TRIANGLES_WARN) warnings.push(`Viele Dreiecke (${info.triangles.toLocaleString('de-DE')}). Bearbeitung kann auf dem iPhone ruckeln.`);

  root.userData.editor = {
    source: main.name,
    imported: new Date().toISOString(),
    format: ext,
    triangles: info.triangles
  };

  return { root, warnings, info, format: ext, fileName: main.name, clips };
}

export async function importUrl(url, name) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Laden fehlgeschlagen: HTTP ${res.status}`);
  const buffer = await res.arrayBuffer();
  const file = new File([buffer], name || (url.split('/').pop() || 'modell.glb'), { type: 'model/gltf-binary' });
  return importFiles([file]);
}
