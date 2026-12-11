// Modulares Baukastensystem und Möbel aus Primitiven.
// Jedes Modul wird je Material zu einem Mesh verschmolzen (wenige Draw-Calls),
// steht mit dem Fuß auf y = 0 und ist am 0,5-m-Raster ausgerichtet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { state, uniqueName, addObject, emit } from '../core/scene-state.js';
import { view, invalidate } from '../core/viewport.js';
import { mat } from '../materials/palette.js';
import { disposeObject } from '../core/dispose.js';

function bx(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return g;
}
function cy(rt, rb, h, x = 0, y = 0, z = 0, seg = 10) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y, z);
  return g;
}
function sp(r, x = 0, y = 0, z = 0, sy = 1) {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(1, sy, 1);
  g.translate(x, y, z);
  return g;
}

function assemble(baseName, parts, meta = {}) {
  const group = new THREE.Group();
  group.name = uniqueName(baseName);
  group.userData = { category: 'bauteil', grid: 0.5, floor: 0, ...meta };
  const buckets = new Map();
  for (const p of parts) {
    if (!buckets.has(p.m)) buckets.set(p.m, []);
    buckets.get(p.m).push(p.g);
  }
  for (const [key, geos] of buckets) {
    let geometry;
    if (geos.length === 1) geometry = geos[0];
    else {
      geometry = mergeGeometries(geos, false);
      geos.forEach(g => g.dispose());
    }
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, mat(key));
    mesh.name = `${group.name}_${key}`;
    group.add(mesh);
  }
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  group.userData.size = box.getSize(new THREE.Vector3()).toArray().map(v => +v.toFixed(3));
  return group;
}

// ---- Bauteile -----------------------------------------------------------
function wall() {
  const p = [];
  p.push({ g: bx(3.0, 2.55, 0.1, 0, 1.35, 0), m: 'plaster' });
  p.push({ g: bx(3.06, 0.16, 0.15, 0, 0.08, 0), m: 'wood_dark' });
  p.push({ g: bx(3.06, 0.18, 0.16, 0, 2.62, 0), m: 'wood_dark' });
  p.push({ g: bx(3.06, 0.1, 0.13, 0, 1.0, 0), m: 'wood_dark' });
  p.push({ g: bx(0.15, 2.7, 0.17, -1.46, 1.35, 0), m: 'wood_dark' });
  p.push({ g: bx(0.15, 2.7, 0.17, 1.46, 1.35, 0), m: 'wood_dark' });
  return assemble('Wand', p, { part: 'wall' });
}

function cornerWall() {
  const p = [];
  p.push({ g: bx(1.5, 2.55, 0.1, 0.75, 1.35, 0), m: 'plaster' });
  p.push({ g: bx(0.1, 2.55, 1.5, 0, 1.35, 0.75), m: 'plaster' });
  p.push({ g: bx(0.18, 2.7, 0.18, 0, 1.35, 0), m: 'wood_dark' });
  p.push({ g: bx(0.16, 2.7, 0.17, 1.46, 1.35, 0), m: 'wood_dark' });
  p.push({ g: bx(0.17, 2.7, 0.16, 0, 1.35, 1.46), m: 'wood_dark' });
  p.push({ g: bx(1.55, 0.16, 0.15, 0.75, 0.08, 0), m: 'wood_dark' });
  p.push({ g: bx(0.15, 0.16, 1.55, 0, 0.08, 0.75), m: 'wood_dark' });
  p.push({ g: bx(1.55, 0.18, 0.16, 0.75, 2.62, 0), m: 'wood_dark' });
  p.push({ g: bx(0.16, 0.18, 1.55, 0, 2.62, 0.75), m: 'wood_dark' });
  return assemble('Eckwand', p, { part: 'corner' });
}

function doorFrame() {
  const p = [];
  p.push({ g: bx(0.16, 2.3, 0.22, -0.82, 1.15, 0), m: 'wood_dark' });
  p.push({ g: bx(0.16, 2.3, 0.22, 0.82, 1.15, 0), m: 'wood_dark' });
  p.push({ g: bx(1.8, 0.2, 0.22, 0, 2.3, 0), m: 'wood_dark' });
  p.push({ g: bx(1.65, 0.08, 0.26, 0, 0.04, 0), m: 'stone' });
  p.push({ g: bx(1.6, 0.06, 0.2, 0, 2.19, 0), m: 'wood' });
  return assemble('Tuerrahmen', p, { part: 'door' });
}

function windowModule() {
  const p = [];
  p.push({ g: bx(1.5, 1.5, 0.1, 0, 1.55, 0), m: 'plaster' });
  p.push({ g: bx(1.16, 1.14, 0.04, 0, 1.55, 0.06), m: 'paper' });
  p.push({ g: bx(1.3, 0.09, 0.12, 0, 2.26, 0.02), m: 'wood_dark' });
  p.push({ g: bx(1.3, 0.09, 0.12, 0, 0.84, 0.02), m: 'wood_dark' });
  p.push({ g: bx(0.09, 1.5, 0.12, -0.62, 1.55, 0.02), m: 'wood_dark' });
  p.push({ g: bx(0.09, 1.5, 0.12, 0.62, 1.55, 0.02), m: 'wood_dark' });
  for (let i = -2; i <= 2; i++) p.push({ g: bx(0.035, 1.1, 0.05, i * 0.22, 1.55, 0.09), m: 'wood_dark' });
  for (let i = -2; i <= 2; i++) p.push({ g: bx(1.1, 0.035, 0.05, 0, 1.55 + i * 0.22, 0.09), m: 'wood_dark' });
  return assemble('Fenster', p, { part: 'window' });
}

function roof() {
  // Unterkante der Dachflächen liegt bei y = 0, damit das Modul direkt auf
  // die Oberkante einer Wand gesetzt werden kann.
  const p = [];
  p.push({ g: bx(3.4, 0.12, 1.95, 0, 0.4, -0.78, -0.42, 0, 0), m: 'roof' });
  p.push({ g: bx(3.4, 0.12, 1.95, 0, 0.4, 0.78, 0.42, 0, 0), m: 'roof' });
  p.push({ g: bx(3.5, 0.18, 0.2, 0, 0.77, 0), m: 'wood_dark' });
  p.push({ g: bx(0.16, 0.16, 1.9, -1.5, 0.38, -0.74, -0.42, 0, 0), m: 'wood_dark' });
  p.push({ g: bx(0.16, 0.16, 1.9, 1.5, 0.38, -0.74, -0.42, 0, 0), m: 'wood_dark' });
  p.push({ g: bx(0.16, 0.16, 1.9, -1.5, 0.38, 0.74, 0.42, 0, 0), m: 'wood_dark' });
  p.push({ g: bx(0.16, 0.16, 1.9, 1.5, 0.38, 0.74, 0.42, 0, 0), m: 'wood_dark' });
  return assemble('Dach', p, { part: 'roof' });
}

function beam() {
  const p = [
    { g: bx(3.0, 0.2, 0.2, 0, 0.1, 0), m: 'wood_dark' },
    { g: bx(0.26, 0.1, 0.3, -1.45, 0.05, 0), m: 'wood_dark' },
    { g: bx(0.26, 0.1, 0.3, 1.45, 0.05, 0), m: 'wood_dark' }
  ];
  return assemble('Dachbalken', p, { part: 'beam' });
}

function floorPlate() {
  const p = [{ g: bx(3.0, 0.12, 3.0, 0, 0.06, 0), m: 'wood' }];
  for (let i = -2; i <= 2; i++) p.push({ g: bx(3.0, 0.012, 0.03, 0, 0.125, i * 0.55), m: 'wood_dark' });
  p.push({ g: bx(3.05, 0.08, 0.1, 0, 0.04, -1.5), m: 'wood_dark' });
  p.push({ g: bx(3.05, 0.08, 0.1, 0, 0.04, 1.5), m: 'wood_dark' });
  return assemble('Bodenplatte', p, { part: 'floor' });
}

function stairs() {
  const p = [];
  for (let i = 0; i < 6; i++) {
    const h = (i + 1) * 0.18;
    p.push({ g: bx(1.3, h, 0.32, 0, h / 2, -i * 0.32), m: 'wood' });
  }
  p.push({ g: bx(0.08, 1.2, 2.0, -0.69, 0.6, -0.8, -0.72, 0, 0), m: 'wood_dark' });
  p.push({ g: bx(0.08, 1.2, 2.0, 0.69, 0.6, -0.8, -0.72, 0, 0), m: 'wood_dark' });
  return assemble('Treppe', p, { part: 'stairs', walkable: true });
}

function column() {
  const p = [
    { g: bx(0.36, 0.16, 0.36, 0, 0.08, 0), m: 'stone' },
    { g: bx(0.3, 0.12, 0.3, 0, 0.22, 0), m: 'wood_dark' },
    { g: cy(0.12, 0.15, 2.3, 0, 1.43, 0, 12), m: 'wood' },
    { g: bx(0.32, 0.12, 0.32, 0, 2.64, 0), m: 'wood_dark' }
  ];
  return assemble('Saeule', p, { part: 'column' });
}

function foundation() {
  const p = [
    { g: bx(3.0, 0.3, 3.0, 0, 0.15, 0), m: 'stone' },
    { g: bx(3.1, 0.1, 0.2, 0, 0.05, -1.45), m: 'stone' },
    { g: bx(3.1, 0.1, 0.2, 0, 0.05, 1.45), m: 'stone' },
    { g: bx(0.2, 0.1, 3.1, -1.45, 0.05, 0), m: 'stone' },
    { g: bx(0.2, 0.1, 3.1, 1.45, 0.05, 0), m: 'stone' }
  ];
  return assemble('Fundament', p, { part: 'foundation' });
}

// ---- Möbel --------------------------------------------------------------
function bed() {
  const p = [
    { g: bx(1.45, 0.34, 2.1, 0, 0.2, 0), m: 'wood_dark' },
    { g: bx(1.34, 0.2, 1.98, 0, 0.45, 0), m: 'tatami' },
    { g: bx(0.55, 0.14, 0.34, 0, 0.62, -0.76), m: 'plaster' },
    { g: bx(1.36, 0.08, 1.25, 0, 0.6, 0.34), m: 'fabric' },
    { g: bx(0.12, 0.5, 0.12, -0.66, 0.62, -1.0), m: 'wood_dark' },
    { g: bx(0.12, 0.5, 0.12, 0.66, 0.62, -1.0), m: 'wood_dark' }
  ];
  return assemble('Bett', p, { category: 'moebel', part: 'bed', grid: 0.25 });
}

function table() {
  const p = [{ g: bx(1.2, 0.09, 0.8, 0, 0.79, 0), m: 'wood' }];
  for (const x of [-0.5, 0.5]) for (const z of [-0.31, 0.31]) p.push({ g: bx(0.09, 0.76, 0.09, x, 0.38, z), m: 'wood_dark' });
  p.push({ g: bx(1.02, 0.08, 0.08, 0, 0.64, -0.31), m: 'wood_dark' });
  return assemble('Tisch', p, { category: 'moebel', part: 'table', grid: 0.25 });
}

function chair() {
  const p = [
    { g: bx(0.46, 0.07, 0.46, 0, 0.45, 0), m: 'wood' },
    { g: bx(0.46, 0.55, 0.06, 0, 0.76, -0.2), m: 'wood' },
    { g: bx(0.04, 0.44, 0.04, -0.19, 0.22, -0.19), m: 'wood_dark' },
    { g: bx(0.04, 0.44, 0.04, 0.19, 0.22, -0.19), m: 'wood_dark' },
    { g: bx(0.04, 0.44, 0.04, -0.19, 0.22, 0.19), m: 'wood_dark' },
    { g: bx(0.04, 0.44, 0.04, 0.19, 0.22, 0.19), m: 'wood_dark' }
  ];
  return assemble('Stuhl', p, { category: 'moebel', part: 'chair', grid: 0.25 });
}

function cupboard() {
  const p = [
    { g: bx(1.0, 1.9, 0.5, 0, 0.95, 0), m: 'wood_dark' },
    { g: bx(0.44, 1.7, 0.05, -0.24, 0.98, 0.26), m: 'wood' },
    { g: bx(0.44, 1.7, 0.05, 0.24, 0.98, 0.26), m: 'wood' },
    { g: bx(0.05, 0.22, 0.05, -0.06, 0.95, 0.3), m: 'metal' },
    { g: bx(0.05, 0.22, 0.05, 0.06, 0.95, 0.3), m: 'metal' },
    { g: bx(1.04, 0.08, 0.54, 0, 1.92, 0), m: 'wood_dark' }
  ];
  return assemble('Schrank', p, { category: 'moebel', part: 'cupboard', grid: 0.25 });
}

function chest() {
  const p = [
    { g: bx(0.9, 0.45, 0.52, 0, 0.25, 0), m: 'wood' },
    { g: bx(0.94, 0.12, 0.56, 0, 0.53, 0), m: 'wood_dark' },
    { g: bx(0.1, 0.55, 0.58, -0.28, 0.3, 0), m: 'metal' },
    { g: bx(0.1, 0.55, 0.58, 0.28, 0.3, 0), m: 'metal' },
    { g: bx(0.16, 0.14, 0.06, 0, 0.4, 0.28), m: 'metal' }
  ];
  return assemble('Truhe', p, { category: 'moebel', part: 'chest', grid: 0.25 });
}

function shelf() {
  const p = [
    { g: bx(0.06, 1.7, 0.36, -0.55, 0.85, 0), m: 'wood_dark' },
    { g: bx(0.06, 1.7, 0.36, 0.55, 0.85, 0), m: 'wood_dark' },
    { g: bx(1.16, 0.05, 0.36, 0, 1.7, 0), m: 'wood_dark' }
  ];
  for (let i = 0; i < 4; i++) p.push({ g: bx(1.06, 0.05, 0.34, 0, 0.3 + i * 0.45, 0), m: 'wood' });
  p.push({ g: bx(0.3, 0.3, 0.25, -0.25, 0.48, 0), m: 'paper' });
  p.push({ g: bx(0.26, 0.26, 0.22, 0.2, 0.93, 0), m: 'fabric' });
  return assemble('Regal', p, { category: 'moebel', part: 'shelf', grid: 0.25 });
}

function stove() {
  const p = [
    { g: bx(0.72, 1.0, 0.72, 0, 0.5, 0), m: 'stone' },
    { g: bx(0.5, 0.42, 0.04, 0, 0.44, 0.37), m: 'metal' },
    { g: cy(0.1, 0.1, 1.3, 0.16, 1.62, -0.1, 10), m: 'metal' },
    { g: bx(0.74, 0.08, 0.74, 0, 1.01, 0), m: 'stone' },
    { g: bx(0.26, 0.26, 0.03, 0, 0.46, 0.39), m: 'lamp' }
  ];
  return assemble('Ofen', p, { category: 'moebel', part: 'stove', grid: 0.25 });
}

function anvil() {
  const p = [
    { g: bx(0.48, 0.24, 0.34, 0, 0.12, 0), m: 'wood_dark' },
    { g: bx(0.28, 0.26, 0.26, 0, 0.37, 0), m: 'metal' },
    { g: bx(0.74, 0.16, 0.28, 0, 0.58, 0), m: 'metal' },
    { g: bx(0.16, 0.1, 0.16, 0.4, 0.58, 0), m: 'metal' }
  ];
  return assemble('Amboss', p, { category: 'moebel', part: 'anvil', grid: 0.25 });
}

function weaponRack() {
  const p = [
    { g: bx(1.2, 0.1, 0.42, 0, 0.05, 0), m: 'wood_dark' },
    { g: bx(0.1, 1.8, 0.12, -0.5, 0.9, -0.12), m: 'wood_dark' },
    { g: bx(0.1, 1.8, 0.12, 0.5, 0.9, -0.12), m: 'wood_dark' },
    { g: bx(1.1, 0.08, 0.1, 0, 1.5, -0.12), m: 'wood_dark' },
    { g: bx(0.05, 0.9, 0.02, -0.25, 0.95, 0.03, 0.12, 0, 0), m: 'metal' },
    { g: bx(0.05, 0.9, 0.02, 0.28, 0.95, 0.03, -0.16, 0, 0), m: 'metal' },
    { g: bx(0.14, 0.06, 0.06, -0.25, 1.34, 0.03), m: 'wood' },
    { g: bx(0.14, 0.06, 0.06, 0.28, 1.38, 0.03), m: 'wood' }
  ];
  return assemble('Waffenstaender', p, { category: 'moebel', part: 'weaponrack', grid: 0.25 });
}

function lamp() {
  const p = [
    { g: bx(0.5, 0.08, 0.5, 0, 0.04, 0), m: 'wood_dark' },
    { g: bx(0.08, 1.7, 0.08, 0, 0.85, 0), m: 'wood_dark' },
    { g: bx(0.5, 0.06, 0.06, 0, 1.66, 0), m: 'wood_dark' },
    { g: cy(0.26, 0.2, 0.5, 0, 1.9, 0, 4), m: 'paper' },
    { g: sp(0.09, 0, 1.72, 0), m: 'lamp' }
  ];
  return assemble('Lampe', p, { category: 'moebel', part: 'lamp', grid: 0.25 });
}

function lantern() {
  const p = [
    { g: bx(0.42, 0.14, 0.42, 0, 0.07, 0), m: 'stone' },
    { g: cy(0.12, 0.16, 0.9, 0, 0.6, 0, 8), m: 'stone' },
    { g: bx(0.34, 0.34, 0.34, 0, 1.18, 0), m: 'paper' },
    { g: new THREE.ConeGeometry(0.32, 0.24, 4), m: 'roof' },
    { g: bx(0.36, 0.04, 0.36, 0, 1.36, 0), m: 'roof' },
    { g: bx(0.12, 0.12, 0.12, 0, 1.14, 0), m: 'lamp' }
  ];
  p[3].g.translate(0, 1.46, 0);
  return assemble('Laterne', p, { category: 'moebel', part: 'lantern', grid: 0.25 });
}

function plant() {
  const p = [
    { g: cy(0.24, 0.18, 0.32, 0, 0.16, 0, 12), m: 'stone' },
    { g: bx(0.26, 0.04, 0.26, 0, 0.33, 0), m: 'wood_dark' },
    { g: sp(0.3, 0, 0.62, 0, 1.2), m: 'fabric' },
    { g: sp(0.22, -0.2, 0.52, 0.1, 1.1), m: 'fabric' },
    { g: sp(0.2, 0.18, 0.78, -0.08, 1.15), m: 'fabric' }
  ];
  return assemble('Pflanze', p, { category: 'moebel', part: 'plant', grid: 0.25 });
}

function barrel() {
  const p = [
    { g: cy(0.3, 0.34, 0.8, 0, 0.4, 0, 12), m: 'wood' },
    { g: cy(0.335, 0.335, 0.06, 0, 0.16, 0, 12), m: 'metal' },
    { g: cy(0.315, 0.315, 0.06, 0, 0.64, 0, 12), m: 'metal' },
    { g: cy(0.31, 0.31, 0.04, 0, 0.81, 0, 12), m: 'wood_dark' }
  ];
  return assemble('Fass', p, { category: 'moebel', part: 'barrel', grid: 0.25 });
}

function crate() {
  const p = [
    { g: bx(0.6, 0.55, 0.6, 0, 0.28, 0), m: 'wood' },
    { g: bx(0.64, 0.06, 0.64, 0, 0.04, 0), m: 'wood_dark' },
    { g: bx(0.64, 0.06, 0.64, 0, 0.52, 0), m: 'wood_dark' },
    { g: bx(0.05, 0.56, 0.64, -0.3, 0.28, 0), m: 'wood_dark' },
    { g: bx(0.05, 0.56, 0.64, 0.3, 0.28, 0), m: 'wood_dark' }
  ];
  return assemble('Kiste', p, { category: 'moebel', part: 'crate', grid: 0.25 });
}

const BUILDERS = {
  wall, corner: cornerWall, door: doorFrame, window: windowModule, roof, beam,
  floor: floorPlate, stairs, column, foundation,
  bed, table, chair, cupboard, chest, shelf, stove, anvil, weaponrack: weaponRack,
  lamp, lantern, plant, barrel, crate
};

export const MODULES = [
  { id: 'wall', name: 'Wand', icon: '▭', cat: 'Bauteile' },
  { id: 'corner', name: 'Eckwand', icon: '⌐', cat: 'Bauteile' },
  { id: 'door', name: 'Türrahmen', icon: '∩', cat: 'Bauteile' },
  { id: 'window', name: 'Fenster', icon: '▢', cat: 'Bauteile' },
  { id: 'roof', name: 'Dach', icon: '⌂', cat: 'Bauteile' },
  { id: 'beam', name: 'Dachbalken', icon: '—', cat: 'Bauteile' },
  { id: 'floor', name: 'Bodenplatte', icon: '▬', cat: 'Bauteile' },
  { id: 'stairs', name: 'Treppe', icon: '≣', cat: 'Bauteile' },
  { id: 'column', name: 'Säule', icon: '│', cat: 'Bauteile' },
  { id: 'foundation', name: 'Fundament', icon: '▤', cat: 'Bauteile' },
  { id: 'bed', name: 'Bett', icon: '▭', cat: 'Möbel' },
  { id: 'table', name: 'Tisch', icon: '▭', cat: 'Möbel' },
  { id: 'chair', name: 'Stuhl', icon: '▯', cat: 'Möbel' },
  { id: 'cupboard', name: 'Schrank', icon: '▯', cat: 'Möbel' },
  { id: 'chest', name: 'Truhe', icon: '▭', cat: 'Möbel' },
  { id: 'shelf', name: 'Regal', icon: '≡', cat: 'Möbel' },
  { id: 'stove', name: 'Ofen', icon: '▣', cat: 'Möbel' },
  { id: 'anvil', name: 'Amboss', icon: '⊓', cat: 'Möbel' },
  { id: 'weaponrack', name: 'Waffenständer', icon: '⚔', cat: 'Möbel' },
  { id: 'lamp', name: 'Lampe', icon: '◉', cat: 'Möbel' },
  { id: 'lantern', name: 'Laterne', icon: '⌂', cat: 'Möbel' },
  { id: 'plant', name: 'Pflanze', icon: '♣', cat: 'Möbel' },
  { id: 'barrel', name: 'Fass', icon: '◍', cat: 'Möbel' },
  { id: 'crate', name: 'Kiste', icon: '▢', cat: 'Möbel' }
];

let ghostMat = null;
function ghostMaterial() {
  if (!ghostMat) {
    ghostMat = new THREE.MeshBasicMaterial({
      name: 'Platzierung',
      color: 0x6fbf7a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      wireframe: false
    });
    ghostMat.userData.shared = true;
  }
  return ghostMat;
}

export const placement = {
  active: false,
  kind: null,
  ghost: null,
  rotation: 0,
  height: 0,
  move(point) {
    if (!this.active || !this.ghost || !point) return;
    const x = Math.round(point.x / 0.5) * 0.5;
    const z = Math.round(point.z / 0.5) * 0.5;
    this.ghost.position.set(x, this.height, z);
    this.ghost.rotation.y = this.rotation;
    invalidate();
  },
  setHeight(delta) {
    this.height = Math.max(0, Math.round((this.height + delta) * 10) / 10);
    if (this.ghost) this.ghost.position.y = this.height;
    invalidate();
    emit('placement');
  },
  rotate() {
    this.rotation += Math.PI / 2;
    if (this.ghost) this.ghost.rotation.y = this.rotation;
    invalidate();
    emit('placement');
  },
  place(point) {
    if (!this.active) return null;
    if (point) this.move(point);
    const def = MODULES.find(m => m.id === this.kind);
    if (!def) return null;
    const group = BUILDERS[def.id]();
    const at = this.ghost ? this.ghost.position : new THREE.Vector3();
    group.position.set(at.x, this.height, at.z);
    group.rotation.y = this.rotation;
    group.userData.placed = true;
    addObject(group, { label: `${def.name} platzieren` });
    return group;
  }
};

export function startPlacement(kind, point) {
  cancelPlacement();
  const def = MODULES.find(m => m.id === kind);
  if (!def || !BUILDERS[kind]) return false;
  placement.active = true;
  placement.kind = kind;
  placement.rotation = 0;
  placement.height = 0;
  const ghost = BUILDERS[kind]();
  ghost.name = '__ghost';
  ghost.traverse(m => {
    if (m.isMesh) {
      m.userData.__realMaterial = m.material;
      m.material = ghostMaterial();
    }
  });
  placement.ghost = ghost;
  view.helperRoot.add(ghost);
  placement.move(point || new THREE.Vector3(0, 0, 0));
  emit('placement');
  return true;
}

export function cancelPlacement() {
  if (placement.ghost) {
    disposeObject(placement.ghost, state.root);
    placement.ghost = null;
  }
  const was = placement.active;
  placement.active = false;
  placement.kind = null;
  placement.rotation = 0;
  placement.height = 0;
  if (was) emit('placement');
}

export function placementInfo() {
  const def = MODULES.find(m => m.id === placement.kind);
  return { active: placement.active, name: def ? def.name : '', rotation: placement.rotation, height: placement.height };
}

export { BUILDERS };
