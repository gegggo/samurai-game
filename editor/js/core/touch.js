// Touch- und Maussteuerung.
// Ein Finger: Ansicht drehen oder Objekt ziehen (je nach Werkzeug).
// Zwei Finger: Zoom, Drehen der Ansicht und Verschieben des Blickpunkts.
import { view, orbit, pan, zoom, pick, groundPoint, focusObject } from './viewport.js';
import { state, select, toggleSelect, primary } from './scene-state.js';
import { transform } from '../tools/transform.js';

const pointers = new Map();
let mode = null;
let gesture = null;
let lastTap = { t: 0, x: 0, y: 0 };
let tapHandler = null;
let placement = null;
let faceHandler = null;

export function setTapHandler(fn) { tapHandler = fn; }
export function setPlacementHandler(fn) { placement = fn; }
export function setFaceHandler(fn) { faceHandler = fn; }

function isDescendant(a, b) {
  let p = a;
  while (p) { if (p === b) return true; p = p.parent; }
  return false;
}

function belongsToSelection(obj) {
  return state.selection.some(s => s === obj || isDescendant(obj, s) || isDescendant(s, obj));
}

function pointOf(e) { return { x: e.clientX, y: e.clientY }; }

export function initTouch(canvas) {
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    canvas.setPointerCapture(e.pointerId);
    const p = pointOf(e);
    pointers.set(e.pointerId, { ...p, startX: p.x, startY: p.y, t: performance.now(), moved: false });

    if (e.pointerType === 'mouse' && (e.button === 2 || e.button === 1)) {
      mode = 'pan';
      return;
    }
    if (pointers.size === 1 && placement && placement.active) {
      mode = 'placement';
      placement.move(groundPoint(p.x, p.y, 0));
      return;
    }
    if (pointers.size === 1) {
      const hit = pick(p.x, p.y, state.root ? [state.root] : []);
      const canTransform = state.tool !== 'select' && primary() && hit && belongsToSelection(hit.object);
      if (canTransform) {
        mode = transform.beginDrag(p.x, p.y, hit.point.clone()) ? 'transform' : 'orbit';
      } else {
        mode = 'orbit';
      }
    } else if (pointers.size === 2) {
      if (transform.active) transform.cancelDrag();
      mode = 'gesture';
      gesture = gestureData();
    }
  });

  canvas.addEventListener('pointermove', e => {
    const p = pointOf(e);
    const rec = pointers.get(e.pointerId);
    if (!rec) {
      if (placement && placement.active && e.pointerType === 'mouse') placement.move(groundPoint(p.x, p.y, 0));
      return;
    }
    if (Math.abs(p.x - rec.startX) + Math.abs(p.y - rec.startY) > 6) rec.moved = true;
    rec.x = p.x; rec.y = p.y;

    if (mode === 'gesture' && pointers.size >= 2) {
      const next = gestureData();
      if (next && gesture) {
        if (gesture.dist > 0) zoom(gesture.dist / Math.max(1, next.dist));
        const da = next.angle - gesture.angle;
        let wrapped = da;
        while (wrapped > Math.PI) wrapped -= Math.PI * 2;
        while (wrapped < -Math.PI) wrapped += Math.PI * 2;
        if (Math.abs(wrapped) > 0.004) orbit(-wrapped * 90, 0);
        pan(next.cx - gesture.cx, next.cy - gesture.cy);
      }
      gesture = next;
    } else if (mode === 'transform') {
      transform.drag(p.x, p.y);
    } else if (mode === 'placement') {
      if (placement && placement.active) placement.move(groundPoint(p.x, p.y, 0));
    }
  });

  // Eigene Bewegungsschleife: delta aus zwei aufeinanderfolgenden Punkten.
  let lastMove = { x: 0, y: 0 };
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    if (mode === 'orbit') {
      orbit(e.clientX - lastMove.x, e.clientY - lastMove.y);
      lastMove = { x: e.clientX, y: e.clientY };
    } else if (mode === 'pan') {
      pan(e.clientX - lastMove.x, e.clientY - lastMove.y);
      lastMove = { x: e.clientX, y: e.clientY };
    }
  });

  canvas.addEventListener('pointerup', e => {
    const rec = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!rec) return;
    const p = pointOf(e);
    const quick = performance.now() - rec.t < 420 && !rec.moved;

    if (quick && mode !== 'gesture') {
      const hit = pick(p.x, p.y, state.root ? [state.root] : []);
      if (placement && placement.active) {
        placement.place(groundPoint(p.x, p.y, 0));
      } else if (faceHandler && hit) {
        faceHandler(hit);
      } else if (hit) {
        if (state.multiSelect) toggleSelect(hit.object); else select([hit.object]);
        if (tapHandler) tapHandler(hit);
      } else {
        select([]);
        if (tapHandler) tapHandler(null);
      }
      const now = performance.now();
      if (now - lastTap.t < 340 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 26 && primary()) {
        focusObject(primary());
        lastTap = { t: 0, x: 0, y: 0 };
      } else {
        lastTap = { t: now, x: p.x, y: p.y };
      }
    }

    if (mode === 'transform') transform.endDrag();
    mode = null;
    gesture = null;
    if (pointers.size === 1) {
      const only = Array.from(pointers.values())[0];
      lastMove = { x: only.x, y: only.y };
    }
  });

  canvas.addEventListener('pointercancel', e => {
    pointers.delete(e.pointerId);
    if (transform.active) transform.cancelDrag();
    mode = null;
    gesture = null;
  });

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.0012));
  }, { passive: false });

  canvas.addEventListener('pointerdown', e => {
    lastMove = { x: e.clientX, y: e.clientY };
  });
}

function gestureData() {
  const list = Array.from(pointers.values());
  if (list.length < 2) return null;
  const a = list[0], b = list[1];
  return {
    dist: Math.hypot(a.x - b.x, a.y - b.y),
    angle: Math.atan2(b.y - a.y, b.x - a.x),
    cx: (a.x + b.x) / 2,
    cy: (a.y + b.y) / 2
  };
}

// Für Werkzeuge, die den Platzierungsmodus starten.
export function setPlacement(p) { placement = p; }
