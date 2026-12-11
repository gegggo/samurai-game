// Raster und Winkel-Snapping an einer Stelle, damit alle Werkzeuge gleich rechnen.
import * as THREE from 'three';
import { state } from '../core/scene-state.js';

export function snapOn() { return !!state.snap.enabled; }

export function snapValue(value, step = state.snap.translate) {
  if (!snapOn() || !step) return value;
  return Math.round(value / step) * step;
}

export function snapVector(v, step = state.snap.translate) {
  if (!snapOn()) return v;
  v.x = snapValue(v.x, step);
  v.z = snapValue(v.z, step);
  return v;
}

export function snapAngle(rad) {
  if (!snapOn()) return rad;
  const step = THREE.MathUtils.degToRad(state.snap.rotate || 15);
  return Math.round(rad / step) * step;
}

export function snapScaleValue(f) {
  if (!snapOn()) return f;
  return Math.round(f / 0.05) * 0.05;
}

export function snapPointToGrid(v) {
  if (!snapOn()) return v;
  v.x = Math.round(v.x / 0.5) * 0.5;
  v.z = Math.round(v.z / 0.5) * 0.5;
  return v;
}
