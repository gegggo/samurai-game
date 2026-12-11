// Direkte Touch-Transformation: ein Finger zieht das gewählte Objekt.
// Weltmatrizen werden sauber über den Elternknoten zurückgerechnet, damit
// auch Objekte in Gruppen richtig sitzen. Undo gilt für die ganze Geste.
import * as THREE from 'three';
import { state, emit } from '../core/scene-state.js';
import { push } from '../core/history.js';
import { view, groundPoint } from '../core/viewport.js';
import { snapValue, snapAngle, snapScaleValue } from './grid-snap.js';

const dragState = {
  active: false,
  mode: 'move',
  startX: 0,
  startY: 0,
  startPoint: new THREE.Vector3(),
  planeY: 0,
  moved: false,
  entries: [],
  angle: 0,
  scale: 1,
  pivot: new THREE.Vector3()
};

function tops(list) {
  return list.filter(o => !list.some(p => p !== o && isAncestor(p, o)));
}

function isAncestor(a, b) {
  let p = b.parent;
  while (p) { if (p === a) return true; p = p.parent; }
  return false;
}

function worldDecompose(obj) {
  obj.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  obj.matrixWorld.decompose(p, q, s);
  return { p, q, s };
}

function setWorldMatrix(obj, mWorld) {
  const parent = obj.parent;
  parent.updateWorldMatrix(true, false);
  const local = new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(mWorld);
  local.decompose(obj.position, obj.quaternion, obj.scale);
  obj.updateMatrixWorld(true);
}

export const transform = {
  get active() { return dragState.active; },
  get moved() { return dragState.moved; },
  get mode() { return dragState.mode; }
};

export function beginDrag(clientX, clientY, fallbackPoint) {
  const list = tops(state.selection);
  if (!list.length) return false;
  const mode = state.tool === 'rotate' || state.tool === 'scale' ? state.tool : 'move';
  const box = new THREE.Box3();
  list.forEach(o => box.expandByObject(o));
  const center = box.getCenter(new THREE.Vector3());

  dragState.active = true;
  dragState.mode = mode;
  dragState.moved = false;
  dragState.startX = clientX;
  dragState.startY = clientY;
  dragState.planeY = center.y;
  dragState.startPoint.copy(fallbackPoint || center);
  dragState.pivot.copy(center);
  dragState.angle = 0;
  dragState.scale = 1;
  dragState.entries = list.map(o => ({
    obj: o,
    local: { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() },
    world: o.matrixWorld.clone(),
    pos: worldDecompose(o).p
  }));
  if (mode === 'move') {
    const hit = groundPoint(clientX, clientY, dragState.planeY);
    if (hit) dragState.startPoint.copy(hit);
  }
  return true;
}

export function drag(clientX, clientY) {
  if (!dragState.active) return;
  const dx = clientX - dragState.startX;
  const dy = clientY - dragState.startY;
  if (Math.abs(dx) + Math.abs(dy) > 1) dragState.moved = true;

  if (dragState.mode === 'move') {
    const hit = groundPoint(clientX, clientY, dragState.planeY);
    if (!hit) return;
    const delta = new THREE.Vector3(hit.x - dragState.startPoint.x, 0, hit.z - dragState.startPoint.z);
    delta.x = snapValue(delta.x, state.snap.translate);
    delta.z = snapValue(delta.z, state.snap.translate);
    const m = new THREE.Matrix4().makeTranslation(delta.x, 0, delta.z);
    for (const e of dragState.entries) {
      setWorldMatrix(e.obj, new THREE.Matrix4().multiplyMatrices(m, e.world));
    }
  } else if (dragState.mode === 'rotate') {
    let angle = dx * 0.009;
    angle = snapAngle(angle);
    dragState.angle = angle;
    const rot = new THREE.Matrix4().makeRotationY(angle);
    const pivot = dragState.pivot;
    const t1 = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z);
    const t2 = new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z);
    const m = new THREE.Matrix4().multiplyMatrices(t1, rot).multiply(t2);
    for (const e of dragState.entries) {
      setWorldMatrix(e.obj, new THREE.Matrix4().multiplyMatrices(m, e.world));
    }
  } else {
    let f = 1 + (dx - dy) * 0.004;
    f = Math.max(0.05, Math.min(50, f));
    f = snapScaleValue(f);
    dragState.scale = f;
    const s = new THREE.Matrix4().makeScale(f, f, f);
    const pivot = dragState.pivot;
    const t1 = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z);
    const t2 = new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z);
    const m = new THREE.Matrix4().multiplyMatrices(t1, s).multiply(t2);
    for (const e of dragState.entries) {
      setWorldMatrix(e.obj, new THREE.Matrix4().multiplyMatrices(m, e.world));
    }
  }
  emit('transform');
}

export function endDrag() {
  if (!dragState.active) return;
  const moved = dragState.moved;
  const entries = dragState.entries;
  dragState.active = false;
  if (!moved) return;
  const after = entries.map(e => ({ p: e.obj.position.clone(), q: e.obj.quaternion.clone(), s: e.obj.scale.clone() }));
  const before = entries.map(e => e.local);
  const label = dragState.mode === 'rotate' ? 'Drehen' : dragState.mode === 'scale' ? 'Skalieren' : 'Verschieben';
  push(label,
    () => { entries.forEach((e, i) => { e.obj.position.copy(before[i].p); e.obj.quaternion.copy(before[i].q); e.obj.scale.copy(before[i].s); }); emit('transform'); },
    () => { entries.forEach((e, i) => { e.obj.position.copy(after[i].p); e.obj.quaternion.copy(after[i].q); e.obj.scale.copy(after[i].s); }); emit('transform'); });
  emit('transform');
}

export function cancelDrag() {
  if (!dragState.active) return;
  for (const e of dragState.entries) {
    e.obj.position.copy(e.local.p);
    e.obj.quaternion.copy(e.local.q);
    e.obj.scale.copy(e.local.s);
  }
  dragState.active = false;
  dragState.moved = false;
  emit('transform');
}

export function setTool(mode) {
  state.tool = mode;
  emit('tool');
}

export function hintForTool() {
  if (state.tool === 'move') return 'Ein Finger zieht das Objekt über den Boden · Zwei Finger: Ansicht';
  if (state.tool === 'rotate') return 'Waagerecht ziehen dreht um die Hochachse · Zwei Finger: Ansicht';
  if (state.tool === 'scale') return 'Ziehen skaliert gleichmäßig · Zwei Finger: Ansicht';
  return 'Tippen wählt · Ziehen dreht die Ansicht · Zwei Finger: Zoom und Drehen';
}
