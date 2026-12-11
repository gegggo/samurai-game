// Einfache Collider als Kind-Nodes: COL_box_* und COL_mesh_*.
// Im Editor orange Wireframe, im Export unsichtbar (Deckkraft 0).
import * as THREE from 'three';
import { state, emit, uniqueName, select, isInside } from '../core/scene-state.js';
import { push } from '../core/history.js';
import { disposeObject } from '../core/dispose.js';
import { invalidate } from '../core/viewport.js';

let displayMat = null;
function editorMaterial() {
  if (!displayMat) {
    displayMat = new THREE.MeshBasicMaterial({
      name: 'Collider_editor',
      color: 0xffb35c,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    displayMat.userData.shared = true;
  }
  return displayMat;
}

export function isCollider(obj) {
  let p = obj;
  while (p) {
    if (/^COL_/.test(p.name || '')) return p;
    p = p.parent;
  }
  return null;
}

export function colliderCount() {
  let boxes = 0, meshes = 0;
  if (!state.root) return { boxes, meshes };
  state.root.traverse(o => {
    if (o.userData && o.userData.collider === 'box') boxes++;
    if (o.userData && o.userData.collider === 'mesh' && /^COL_mesh_/.test(o.name)) meshes++;
  });
  return { boxes, meshes };
}

function localBox(obj) {
  obj.updateWorldMatrix(true, true);
  const inv = obj.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const tmp = new THREE.Matrix4();
  obj.traverse(m => {
    if (!m.isMesh || !m.geometry || /^COL_/.test(m.name)) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox.clone();
    b.applyMatrix4(tmp.multiplyMatrices(inv, m.matrixWorld));
    box.union(b);
  });
  return box;
}

function baseName(prefix, obj) {
  const n = (obj.name || 'Bauteil').replace(/^COL_(box|mesh)_/, '');
  return uniqueName(`COL_${prefix}_${n}`);
}

export function addBoxCollider(objects = state.selection) {
  const list = objects.filter(o => o && !isCollider(o));
  const created = [];
  for (const obj of list) {
    const box = localBox(obj);
    if (box.isEmpty()) continue;
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    size.set(Math.max(0.02, size.x), Math.max(0.02, size.y), Math.max(0.02, size.z));
    const geometry = new THREE.BoxGeometry(size.x, size.y, size.z);
    const mesh = new THREE.Mesh(geometry, editorMaterial());
    mesh.name = baseName('box', obj);
    mesh.position.copy(center);
    mesh.userData = { collider: 'box', walkable: false, blocks: 'player', editorOnly: false };
    mesh.visible = state.collidersVisible;
    obj.add(mesh);
    created.push({ mesh, parent: obj });
  }
  if (!created.length) return [];
  push('Box-Collider',
    () => { created.forEach(c => c.parent.remove(c.mesh)); emit('structure'); },
    () => { created.forEach(c => c.parent.add(c.mesh)); emit('structure'); },
    () => created.forEach(c => { if (!isInside(c.mesh)) disposeObject(c.mesh, state.root); }));
  select(created.map(c => c.mesh));
  emit('structure');
  return created.map(c => c.mesh);
}

export function addMeshCollider(obj = state.selection[0]) {
  if (!obj || isCollider(obj)) return null;
  obj.updateWorldMatrix(true, true);
  const inv = obj.matrixWorld.clone().invert();
  const group = new THREE.Group();
  group.name = baseName('mesh', obj);
  group.userData = { collider: 'mesh', walkable: false, blocks: 'player' };
  group.visible = state.collidersVisible;
  let i = 0;
  const meshes = [];
  obj.traverse(m => {
    if (!m.isMesh || !m.geometry || /^COL_/.test(m.name)) return;
    const geometry = m.geometry.clone();
    const mesh = new THREE.Mesh(geometry, editorMaterial());
    mesh.name = `${group.name}_${++i}`;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    mesh.userData = { part: i };
    group.add(mesh);
    meshes.push(mesh);
  });
  if (!meshes.length) return null;
  obj.add(group);
  push('Mesh-Collider',
    () => { obj.remove(group); emit('structure'); },
    () => { obj.add(group); emit('structure'); },
    () => { if (!isInside(group)) { meshes.forEach(m => m.geometry.dispose()); group.remove(); } });
  select([group]);
  emit('structure');
  return group;
}

export function resizeBoxCollider(obj, axis, value) {
  const col = isCollider(obj);
  if (!col || col.userData.collider !== 'box' || !col.geometry) return;
  const size = col.geometry.parameters ? { ...col.geometry.parameters } : null;
  if (!size) return;
  const before = new THREE.Vector3(size.width, size.height, size.depth);
  const after = before.clone();
  after[axis] = Math.max(0.02, Number(value) || 0.02);
  const make = s => new THREE.BoxGeometry(s.x, s.y, s.z);
  const old = col.geometry;
  col.geometry = make(after);
  push('Collider-Größe',
    () => { col.geometry = old; emit('collider'); },
    () => { const g = make(after); col.geometry = g; emit('collider'); });
  emit('collider');
}

export function setColliderFlag(obj, key, value) {
  const col = isCollider(obj);
  if (!col) return;
  const before = col.userData[key];
  col.userData[key] = value;
  push('Collider ändern',
    () => { col.userData[key] = before; emit('collider'); },
    () => { col.userData[key] = value; emit('collider'); });
  emit('collider');
}

export function removeCollider(obj) {
  const col = isCollider(obj);
  if (!col) return;
  const parent = col.parent;
  if (!parent) return;
  const index = parent.children.indexOf(col);
  const geoms = [];
  col.traverse(o => { if (o.isMesh && o.geometry) geoms.push(o.geometry); });
  parent.remove(col);
  select([]);
  push('Collider löschen',
    () => { parent.add(col); emit('structure'); },
    () => { parent.remove(col); emit('structure'); },
    () => { if (!isInside(col)) geoms.forEach(g => g.dispose()); });
  emit('structure');
}

export function setCollidersVisible(on) {
  state.collidersVisible = !!on;
  if (state.root) {
    state.root.traverse(o => {
      if (!/^COL_/.test(o.name || '')) return;
      if (o.parent && /^COL_/.test(o.parent.name || '')) return;
      o.visible = state.collidersVisible;
    });
  }
  invalidate();
  emit('structure');
}
