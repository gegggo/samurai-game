// GLB-Export. Collider werden nur für den Export unsichtbar gemacht
// (transparent, Deckkraft 0), danach im Editor wieder orange angezeigt.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { state } from '../core/scene-state.js';

let invisibleMaterial = null;

function colliderMaterial() {
  if (!invisibleMaterial) {
    invisibleMaterial = new THREE.MeshBasicMaterial({
      name: 'Collider_invisible',
      color: 0x000000,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  }
  return invisibleMaterial;
}

function prepareColliders(root) {
  const changed = [];
  root.traverse(o => {
    if (!o.isMesh || !/^COL_/.test(o.name)) return;
    changed.push({ obj: o, visible: o.visible, material: o.material });
    o.visible = true;
    o.material = colliderMaterial();
  });
  return () => {
    for (const c of changed) { c.obj.visible = c.visible; c.obj.material = c.material; }
  };
}

export function cloneForExport(obj) {
  // clone() teilt Geometrie/Material; nur Knoten werden kopiert.
  const copy = obj.clone(true);
  copy.matrix.copy(obj.matrixWorld);
  copy.matrix.decompose(copy.position, copy.quaternion, copy.scale);
  copy.matrixAutoUpdate = true;
  return copy;
}

export function exportSource(selectionOnly) {
  if (!selectionOnly) return state.root;
  const list = state.selection.filter(o => o && o.parent);
  if (!list.length) throw new Error('Nichts ausgewählt.');
  if (list.length === 1) {
    const copy = cloneForExport(list[0]);
    copy.name = list[0].name || 'Bauteil';
    return copy;
  }
  const group = new THREE.Group();
  group.name = 'Auswahl';
  for (const obj of list) {
    const copy = cloneForExport(obj);
    group.add(copy);
  }
  return group;
}

export async function exportGLB(root, { maxTextureSize = 1024 } = {}) {
  if (!root) throw new Error('Keine Szene zum Exportieren.');
  root.updateMatrixWorld(true);
  const restore = prepareColliders(root);
  try {
    const exporter = new GLTFExporter();
    const result = await exporter.parseAsync(root, {
      binary: true,
      onlyVisible: false,
      trs: true,
      maxTextureSize,
      includeCustomExtensions: false
    });
    return result;
  } finally {
    restore();
  }
}

export function download(buffer, fileName) {
  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportFileName(name, selectionOnly) {
  const base = String(name || (selectionOnly ? 'Bauteil' : state.projectName) || 'samurai')
    .replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'samurai';
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `${base}-${stamp}.glb`;
}
