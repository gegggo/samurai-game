// Szene, Auswahl, Namen und alle strukturellen Befehle.
// Jede Änderung läuft über emit(); die Oberfläche zeichnet dann neu.
import * as THREE from 'three';
import { push } from './history.js';
import { disposeObject, countObject } from './dispose.js';

export const state = {
  root: null,
  selection: [],
  tool: 'select',
  snap: { enabled: true, translate: 0.25, rotate: 15, scale: 0.1 },
  multiSelect: false,
  collidersVisible: true,
  wireframe: false,
  grid: true,
  textureCap: 1024,
  projectName: 'Samurai'
};

const listeners = new Set();
let counter = 1;

export function onState(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function emit(reason = 'change') {
  for (const fn of listeners) {
    try { fn(reason); } catch (err) { console.error('[Editor] Zustandsänderung', err); }
  }
}

export function init(root) {
  state.root = root;
  root.name = 'Szene';
  emit('init');
}

export function isInside(obj) {
  let p = obj;
  while (p) {
    if (p === state.root) return true;
    p = p.parent;
  }
  return false;
}

export function primary() { return state.selection[0] || null; }

export function select(list) {
  const seen = new Set();
  state.selection = (Array.isArray(list) ? list : [list])
    .filter(o => o && o.isObject3D && isInside(o) && !seen.has(o) && seen.add(o));
  emit('select');
  return state.selection;
}

export function selectOnly(obj) { return select(obj ? [obj] : []); }

export function toggleSelect(obj) {
  if (!obj) return;
  if (state.selection.includes(obj)) select(state.selection.filter(o => o !== obj));
  else select(state.selection.concat(obj));
}

export function isSelected(obj) { return state.selection.includes(obj); }

export function allObjects(includeColliders = true) {
  const out = [];
  if (!state.root) return out;
  state.root.traverse(o => {
    if (o === state.root) return;
    if (!includeColliders && /^COL_/.test(o.name)) return;
    out.push(o);
  });
  return out;
}

export function nameSet() {
  const set = new Set();
  if (state.root) state.root.traverse(o => { if (o.name) set.add(o.name); });
  return set;
}

export function uniqueName(base) {
  const clean = String(base || 'Objekt').trim().replace(/\s+/g, '_') || 'Objekt';
  const set = nameSet();
  if (!set.has(clean)) return clean;
  const stem = clean.replace(/_\d+$/, '');
  let i = 2;
  while (set.has(`${stem}_${i}`)) i++;
  return `${stem}_${i}`;
}

export function ensureUniqueNames(root) {
  const used = new Set();
  root.traverse(o => {
    if (!o.name) return;
    let name = o.name;
    let i = 2;
    while (used.has(name)) name = `${o.name.replace(/_\d+$/, '')}_${i++}`;
    o.name = name;
    used.add(name);
  });
}

export function insertAt(parent, obj, index) {
  parent.add(obj);
  const at = parent.children.indexOf(obj);
  if (index != null && at !== index && index >= 0) {
    parent.children.splice(at, 1);
    parent.children.splice(Math.min(index, parent.children.length), 0, obj);
  }
}

function selectedTop() {
  return state.selection.filter(o => !state.selection.some(p => p !== o && isAncestor(p, o)));
}

function isAncestor(a, b) {
  let p = b.parent;
  while (p) { if (p === a) return true; p = p.parent; }
  return false;
}

export function addObject(obj, { parent = state.root, selectIt = true, label = 'Objekt hinzufügen' } = {}) {
  parent.add(obj);
  const index = parent.children.indexOf(obj);
  push(label,
    () => { parent.remove(obj); emit('structure'); },
    () => { insertAt(parent, obj, index); emit('structure'); },
    () => { if (!isInside(obj)) disposeObject(obj, state.root); });
  if (selectIt) select([obj]); else emit('structure');
  return obj;
}

export function removeObjects(objs = state.selection) {
  const entries = objs.filter(o => o && o.parent && isInside(o)).map(o => ({ obj: o, parent: o.parent, index: o.parent.children.indexOf(o) }));
  if (!entries.length) return 0;
  for (const e of entries) e.parent.remove(e.obj);
  select([]);
  push('Löschen',
    () => { for (const e of entries.slice().reverse()) insertAt(e.parent, e.obj, e.index); emit('structure'); },
    () => { for (const e of entries) e.parent.remove(e.obj); emit('structure'); },
    () => { for (const e of entries) disposeObject(e.obj, state.root); });
  emit('structure');
  return entries.length;
}

export function duplicateSelection() {
  const tops = selectedTop();
  if (!tops.length) return [];
  const created = [];
  for (const src of tops) {
    // clone() teilt Geometrie und Material: Duplikate kosten wenig Speicher.
    // Collider werden nicht mitkopiert, sie gehören zum Original.
    const copy = src.clone(true);
    const doomed = [];
    copy.traverse(o => { if (/^COL_/.test(o.name)) doomed.push(o); });
    doomed.forEach(o => o.parent && o.parent.remove(o));
    copy.name = uniqueName(src.name ? `${src.name}_Kopie` : 'Kopie');
    copy.position.x += state.snap.translate;
    copy.position.z += state.snap.translate;
    src.parent.add(copy);
    created.push(copy);
  }
  const parents = created.map(o => o.parent);
  push('Duplizieren',
    () => { created.forEach(o => o.parent && o.parent.remove(o)); emit('structure'); },
    () => { created.forEach((o, i) => parents[i].add(o)); emit('structure'); },
    () => created.forEach(o => { if (!isInside(o)) disposeObject(o, state.root); }));
  select(created);
  return created;
}

export function mirrorSelection(axis = 'x') {
  const tops = selectedTop();
  if (!tops.length) return;
  const before = tops.map(o => o.scale.clone());
  for (const o of tops) o.scale[axis] *= -1;
  const after = tops.map(o => o.scale.clone());
  push('Spiegeln',
    () => { tops.forEach((o, i) => o.scale.copy(before[i])); emit('transform'); },
    () => { tops.forEach((o, i) => o.scale.copy(after[i])); emit('transform'); });
  emit('transform');
}

export function groupSelection() {
  const tops = selectedTop();
  if (!tops.length) return null;
  const parent = tops.every(o => o.parent === tops[0].parent) ? tops[0].parent : state.root;
  const box = new THREE.Box3();
  tops.forEach(o => box.expandByObject(o));
  const center = box.getCenter(new THREE.Vector3());
  const group = new THREE.Group();
  group.name = uniqueName('Gruppe');
  parent.add(group);
  parent.updateWorldMatrix(true, false);
  group.position.copy(parent.worldToLocal(center.clone()));
  group.updateMatrixWorld(true);
  const before = tops.map(o => ({ obj: o, parent: o.parent, index: o.parent.children.indexOf(o) }));
  for (const o of tops) group.attach(o);
  push('Gruppieren',
    () => {
      for (const e of before.slice().reverse()) { e.parent.attach(e.obj); insertAt(e.parent, e.obj, e.index); }
      parent.remove(group);
      select(before.map(e => e.obj));
      emit('structure');
    },
    () => {
      parent.add(group);
      group.updateMatrixWorld(true);
      for (const e of before) group.attach(e.obj);
      select([group]);
      emit('structure');
    },
    () => { if (!isInside(group)) disposeObject(group, state.root); });
  select([group]);
  emit('structure');
  return group;
}

export function ungroupSelection() {
  const groups = state.selection.filter(o => o.isGroup && o.children.length && o !== state.root);
  if (!groups.length) return;
  const entries = [];
  for (const g of groups) {
    const parent = g.parent;
    const kids = g.children.slice();
    for (const k of kids) entries.push({ obj: k, parent, group: g });
  }
  for (const g of groups) {
    for (const k of g.children.slice()) g.parent.attach(k);
    g.parent.remove(g);
  }
  const kids = entries.map(e => e.obj);
  push('Gruppe lösen',
    () => {
      for (const g of groups) { g.children.length = 0; g.parent && g.parent.add(g); g.updateMatrixWorld(true); }
      for (const e of entries) e.group.attach(e.obj);
      select(groups);
      emit('structure');
    },
    () => {
      for (const g of groups) { for (const k of g.children.slice()) g.parent.attach(k); g.parent.remove(g); }
      select(kids);
      emit('structure');
    });
  select(kids);
  emit('structure');
}

export function centerSelection() {
  const tops = selectedTop();
  if (!tops.length) return;
  const box = new THREE.Box3();
  tops.forEach(o => box.expandByObject(o));
  const center = box.getCenter(new THREE.Vector3());
  const delta = new THREE.Vector3(-center.x, -box.min.y, -center.z);
  moveWorld(tops, delta, 'Modell zentrieren');
}

export function resetTransforms() {
  const tops = selectedTop();
  if (!tops.length) return;
  const before = tops.map(o => ({ p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }));
  tops.forEach(o => { o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); });
  const after = tops.map(o => ({ p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }));
  push('Ursprung zurücksetzen',
    () => { tops.forEach((o, i) => { o.position.copy(before[i].p); o.quaternion.copy(before[i].q); o.scale.copy(before[i].s); }); emit('transform'); },
    () => { tops.forEach((o, i) => { o.position.copy(after[i].p); o.quaternion.copy(after[i].q); o.scale.copy(after[i].s); }); emit('transform'); });
  emit('transform');
}

export function moveWorld(tops, worldDelta, label = 'Verschieben') {
  const before = tops.map(o => o.position.clone());
  for (const o of tops) {
    const parent = o.parent || state.root;
    parent.updateWorldMatrix(true, false);
    const local = worldDelta.clone().applyQuaternion(parent.getWorldQuaternion(new THREE.Quaternion()).invert())
      .divide(parent.getWorldScale(new THREE.Vector3()));
    o.position.add(local);
  }
  const after = tops.map(o => o.position.clone());
  push(label,
    () => { tops.forEach((o, i) => o.position.copy(before[i])); emit('transform'); },
    () => { tops.forEach((o, i) => o.position.copy(after[i])); emit('transform'); });
  emit('transform');
}

export function setPivot(mode = 'center') {
  const tops = selectedTop();
  if (!tops.length) return null;
  const parent = state.root;
  const group = new THREE.Group();
  group.name = uniqueName(mode === 'origin' ? 'Pivot' : 'Pivot_Mitte');
  parent.add(group);
  parent.updateWorldMatrix(true, false);
  if (mode === 'origin') {
    group.position.set(0, 0, 0);
  } else {
    const box = new THREE.Box3();
    tops.forEach(o => box.expandByObject(o));
    group.position.copy(box.getCenter(new THREE.Vector3()));
  }
  group.updateMatrixWorld(true);
  const entries = tops.map(o => ({ obj: o, parent: o.parent, index: o.parent.children.indexOf(o) }));
  for (const o of tops) group.attach(o);
  push('Pivot bearbeiten',
    () => { for (const e of entries.slice().reverse()) { e.parent.attach(e.obj); insertAt(e.parent, e.obj, e.index); } parent.remove(group); select(tops); emit('structure'); },
    () => { parent.add(group); group.updateMatrixWorld(true); for (const e of entries) group.attach(e.obj); select([group]); emit('structure'); },
    () => { if (!isInside(group)) disposeObject(group, state.root); });
  select([group]);
  emit('structure');
  return group;
}

export function rename(obj, name) {
  if (!obj) return;
  const next = uniqueName(name);
  const old = obj.name;
  if (next === old) return;
  obj.name = next;
  push('Umbenennen', () => { obj.name = old; emit('structure'); }, () => { obj.name = next; emit('structure'); });
  emit('structure');
}

export function toggleVisibility(obj) {
  if (!obj) return;
  const before = obj.visible;
  obj.visible = !before;
  push('Sichtbarkeit', () => { obj.visible = before; emit('structure'); }, () => { obj.visible = !before; emit('structure'); });
  emit('structure');
}

export function stats() {
  const s = countObject(state.root);
  s.selection = state.selection.length;
  return s;
}

export function focusBox() {
  const box = new THREE.Box3();
  const list = state.selection.length ? state.selection : allObjects(false);
  list.forEach(o => { if (o.visible) box.expandByObject(o); });
  return box.isEmpty() ? null : box;
}
