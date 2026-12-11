// Materialien: Farbe, Metall, Rauheit, Deckkraft, Texturen, Duplikate.
// Änderungen an einem geteilten Material wirken auf alle Meshes, die es nutzen.
import * as THREE from 'three';
import { push } from '../core/history.js';
import { state, emit } from '../core/scene-state.js';
import { invalidate } from '../core/viewport.js';

export function materialEntries(obj) {
  if (!obj) return [];
  const map = new Map();
  obj.traverse(o => {
    if (!o.isMesh || /^COL_/.test(o.name) || !o.material) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    list.forEach((m, index) => {
      if (!m) return;
      if (!map.has(m)) map.set(m, { material: m, count: 0, slots: [] });
      const entry = map.get(m);
      entry.count++;
      entry.slots.push({ mesh: o, index, array: Array.isArray(o.material) });
    });
  });
  return Array.from(map.values());
}

function applyColor(mat, hex) { mat.color.set(hex); mat.needsUpdate = true; }
function applyNumber(mat, key, value) {
  if (key === 'opacity') {
    mat.opacity = value;
    mat.transparent = value < 1 || mat.userData.forceTransparent === true;
  } else if (key === 'emissiveIntensity') {
    mat.emissiveIntensity = value;
    if (!mat.emissive) mat.emissive = new THREE.Color(0x000000);
  } else if (key in mat) {
    mat[key] = value;
  }
  mat.needsUpdate = true;
}

export function setMaterialColor(mat, hex) {
  if (!mat) return;
  const before = mat.color.getHexString();
  applyColor(mat, hex);
  const after = mat.color.getHexString();
  push('Materialfarbe',
    () => { applyColor(mat, '#' + before); emit('material'); invalidate(); },
    () => { applyColor(mat, '#' + after); emit('material'); invalidate(); });
  emit('material');
  invalidate();
}

export function setMaterialNumber(mat, key, value) {
  if (!mat) return;
  const before = key === 'opacity' ? mat.opacity : mat[key];
  applyNumber(mat, key, Number(value));
  const after = key === 'opacity' ? mat.opacity : mat[key];
  push('Materialwert',
    () => { applyNumber(mat, key, before); emit('material'); invalidate(); },
    () => { applyNumber(mat, key, after); emit('material'); invalidate(); });
  emit('material');
  invalidate();
}

export function setTransparent(mat, on) {
  if (!mat) return;
  const before = mat.transparent;
  mat.transparent = !!on;
  mat.userData.forceTransparent = !!on;
  mat.needsUpdate = true;
  push('Transparenz',
    () => { mat.transparent = before; mat.needsUpdate = true; emit('material'); invalidate(); },
    () => { mat.transparent = !!on; mat.needsUpdate = true; emit('material'); invalidate(); });
  emit('material');
  invalidate();
}

export async function applyTextureFile(mat, file, maxSize = state.textureCap) {
  if (!mat || !file) return false;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
      im.src = url;
    });
    const w = img.naturalWidth, h = img.naturalHeight;
    const f = Math.min(1, maxSize / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * f));
    canvas.height = Math.max(1, Math.round(h * f));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    const before = mat.map || null;
    mat.map = tex;
    mat.needsUpdate = true;
    push('Textur setzen',
      () => { mat.map = before; mat.needsUpdate = true; emit('material'); invalidate(); },
      () => { mat.map = tex; mat.needsUpdate = true; emit('material'); invalidate(); });
    emit('material');
    invalidate();
    return true;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function clearTexture(mat) {
  if (!mat || !mat.map) return;
  const before = mat.map;
  mat.map = null;
  mat.needsUpdate = true;
  push('Textur entfernen',
    () => { mat.map = before; mat.needsUpdate = true; emit('material'); invalidate(); },
    () => { mat.map = null; mat.needsUpdate = true; emit('material'); invalidate(); });
  emit('material');
  invalidate();
}

export function duplicateMaterialFor(obj, mat) {
  if (!obj || !mat) return null;
  const copy = mat.clone();
  copy.name = `${mat.name || 'Material'}_Kopie`;
  copy.userData = { ...(mat.userData || {}) };
  delete copy.userData.shared;
  const changed = [];
  obj.traverse(o => {
    if (!o.isMesh || !o.material) return;
    if (Array.isArray(o.material)) {
      const i = o.material.indexOf(mat);
      if (i >= 0) { changed.push({ mesh: o, index: i, before: o.material[i] }); o.material[i] = copy; }
    } else if (o.material === mat) {
      changed.push({ mesh: o, before: o.material });
      o.material = copy;
    }
  });
  if (!changed.length) return null;
  push('Material duplizieren',
    () => { changed.forEach(c => { if (c.mesh.material) { if (Array.isArray(c.mesh.material) && c.index != null) c.mesh.material[c.index] = c.before; else c.mesh.material = c.before; } }); emit('material'); invalidate(); },
    () => { changed.forEach(c => { if (Array.isArray(c.mesh.material) && c.index != null) c.mesh.material[c.index] = copy; else c.mesh.material = copy; }); emit('material'); invalidate(); });
  emit('material');
  invalidate();
  return copy;
}

export function texturePreview(mat) {
  if (!mat || !mat.map || !mat.map.image) return '';
  try {
    const img = mat.map.image;
    const c = document.createElement('canvas');
    c.width = 48; c.height = 48;
    c.getContext('2d').drawImage(img, 0, 0, 48, 48);
    return c.toDataURL('image/jpeg', 0.7);
  } catch (e) { return ''; }
}

export function materialColor(mat) {
  return mat && mat.color ? '#' + mat.color.getHexString() : '#ffffff';
}

export function setWireframeAll(root, on) {
  const seen = new Set();
  root.traverse(o => {
    if (!o.isMesh || !o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      if (!m || seen.has(m)) return;
      seen.add(m);
      m.wireframe = !!on;
      m.needsUpdate = true;
    });
  });
  invalidate();
}

export function allMaterials(root) {
  const set = new Set();
  root.traverse(o => {
    if (!o.isMesh || !o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => set.add(m));
  });
  return set;
}
