// Bauteiltrennung. Alle Verfahren arbeiten auf Kopien der Geometrie;
// das Original wird erst ersetzt, wenn ein Ergebnis vorliegt.
import * as THREE from 'three';
import { state, select, emit, uniqueName, insertAt } from '../core/scene-state.js';
import { push } from '../core/history.js';
import { disposeObject } from '../core/dispose.js';
import { view, invalidate } from '../core/viewport.js';

const PRECISION = 1e-4;

function meshFrom(objects) {
  const list = [];
  for (const o of objects) {
    if (!o || /^COL_/.test(o.name)) continue;
    if (o.isMesh && !o.isSkinnedMesh) list.push(o);
    else o.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && !/^COL_/.test(m.name)) list.push(m); });
  }
  return list;
}

function triCount(geom) {
  return geom.index ? Math.floor(geom.index.count / 3) : Math.floor(geom.attributes.position.count / 3);
}

function vertexIndex(geom, tri, corner) {
  return geom.index ? geom.index.getX(tri * 3 + corner) : tri * 3 + corner;
}

function materialIndexFor(geom, tri) {
  if (!geom.groups || !geom.groups.length) return 0;
  const at = tri * 3;
  for (const g of geom.groups) if (at >= g.start && at < g.start + g.count) return g.materialIndex || 0;
  return 0;
}

function readAttr(attr, index) {
  switch (attr.itemSize) {
    case 1: return [attr.getX(index)];
    case 2: return [attr.getX(index), attr.getY(index)];
    case 3: return [attr.getX(index), attr.getY(index), attr.getZ(index)];
    case 4: return [attr.getX(index), attr.getY(index), attr.getZ(index), attr.getW(index)];
    default: return [];
  }
}

function writeAttr(attr, index, values) {
  attr.setX(index, values[0] || 0);
  if (attr.itemSize > 1) attr.setY(index, values[1] || 0);
  if (attr.itemSize > 2) attr.setZ(index, values[2] || 0);
  if (attr.itemSize > 3) attr.setW(index, values[3] || 0);
}

// Baut aus einer Liste von Dreiecken eine neue, kompakte Geometrie.
function extractTriangles(geom, triList, materialForTri) {
  if (!triList.length) return null;
  const names = Object.keys(geom.attributes);
  const out = new THREE.BufferGeometry();
  const buffers = new Map();
  const vertsCount = triList.length * 3;
  for (const name of names) {
    const src = geom.attributes[name];
    const arr = new src.array.constructor(vertsCount * src.itemSize);
    const attr = new THREE.BufferAttribute(arr, src.itemSize, src.normalized);
    buffers.set(name, attr);
    out.setAttribute(name, attr);
  }
  const indices = new Uint32Array(vertsCount);
  let v = 0;
  let group = null;
  for (const tri of triList) {
    const mat = materialForTri ? materialForTri(tri) : 0;
    if (!group || group.mat !== mat) {
      group = { start: v, count: 0, mat };
      out.groups.push({ start: v, count: 0, materialIndex: mat });
      group.ref = out.groups[out.groups.length - 1];
    }
    for (let k = 0; k < 3; k++) {
      const vi = vertexIndex(geom, tri, k);
      for (const name of names) {
        const src = geom.attributes[name];
        writeAttr(buffers.get(name), v, readAttr(src, vi));
      }
      indices[v] = v;
      v++;
      group.ref.count += 1;
    }
  }
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  if (!out.groups.length || out.groups.every(g => g.materialIndex === out.groups[0].materialIndex)) out.clearGroups();
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

function copyMeshMeta(mesh, next) {
  next.position.copy(mesh.position);
  next.quaternion.copy(mesh.quaternion);
  next.scale.copy(mesh.scale);
  next.visible = mesh.visible;
  next.userData = JSON.parse(JSON.stringify(mesh.userData || {}));
  next.matrixAutoUpdate = mesh.matrixAutoUpdate;
  if (!mesh.matrixAutoUpdate) next.matrix.copy(mesh.matrix);
  next.name = uniqueName(next.name || mesh.name || 'Teil');
}

// Ersetzt ein Mesh durch mehrere Teile und macht den Schritt rückgängig-fähig.
function replaceMesh(mesh, parts, label) {
  const parent = mesh.parent;
  if (!parent) return [];
  const index = parent.children.indexOf(mesh);
  const created = parts.map(part => {
    const next = new THREE.Mesh(part.geometry, part.material !== undefined ? part.material : mesh.material);
    next.name = part.name || mesh.name;
    copyMeshMeta(mesh, next);
    parent.add(next);
    return next;
  });
  parent.remove(mesh);
  const before = { parent, index };
  push(label,
    () => {
      created.forEach(o => o.parent && o.parent.remove(o));
      before.parent.add(mesh);
      emit('structure');
      select([mesh]);
    },
    () => {
      before.parent.remove(mesh);
      created.forEach(o => before.parent.add(o));
      emit('structure');
      select(created);
    },
    () => {
      if (!mesh.parent) disposeObject(mesh, state.root);
      created.forEach(o => { if (!o.parent) disposeObject(o, state.root); });
    });
  emit('structure');
  select(created);
  return created;
}

export function splitLooseParts(objects = state.selection) {
  const meshes = meshFrom(objects);
  let total = 0;
  for (const mesh of meshes) {
    const geom = mesh.geometry;
    if (!geom || !geom.attributes.position) continue;
    const count = triCount(geom);
    if (!count) continue;
    const keys = new Map();
    const parent = new Int32Array(count);
    for (let i = 0; i < count; i++) parent[i] = i;
    const find = a => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
    const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
    const pos = geom.attributes.position;
    for (let t = 0; t < count; t++) {
      for (let k = 0; k < 3; k++) {
        const vi = vertexIndex(geom, t, k);
        const key = `${Math.round(pos.getX(vi) / PRECISION)},${Math.round(pos.getY(vi) / PRECISION)},${Math.round(pos.getZ(vi) / PRECISION)}`;
        const other = keys.get(key);
        if (other === undefined) keys.set(key, t);
        else union(t, other);
      }
    }
    const groups = new Map();
    for (let t = 0; t < count; t++) {
      const r = find(t);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(t);
    }
    if (groups.size < 2) continue;
    const parts = [];
    let i = 0;
    for (const triList of groups.values()) {
      const geometry = extractTriangles(geom, triList, t => materialIndexFor(geom, t));
      if (!geometry) continue;
      parts.push({ geometry, name: `${mesh.name || 'Teil'}_${++i}` });
    }
    if (parts.length > 1) total += replaceMesh(mesh, parts, 'Lose Teile trennen').length;
  }
  return total;
}

export function splitByMaterial(objects = state.selection) {
  const meshes = meshFrom(objects);
  let total = 0;
  for (const mesh of meshes) {
    const geom = mesh.geometry;
    if (!geom || !geom.groups || geom.groups.length < 2) continue;
    const groups = geom.groups.filter(g => g.count >= 3);
    if (groups.length < 2) continue;
    const parts = [];
    for (const g of groups) {
      const tris = [];
      const start = Math.floor(g.start / 3);
      const end = Math.floor((g.start + g.count) / 3);
      for (let t = start; t < end; t++) tris.push(t);
      const geometry = extractTriangles(geom, tris, () => 0);
      if (!geometry) continue;
      const mat = Array.isArray(mesh.material)
        ? mesh.material[g.materialIndex || 0]
        : mesh.material;
      const matName = mat && mat.name ? String(mat.name).replace(/[^\w\-]+/g, '_') : `M${g.materialIndex || 0}`;
      parts.push({ geometry, material: mat, name: `${mesh.name || 'Teil'}_${matName}` });
    }
    if (parts.length > 1) total += replaceMesh(mesh, parts, 'Nach Material trennen').length;
  }
  return total;
}

// ---- Ebenenschnitt -------------------------------------------------------
function readCorner(geom, tri, k) {
  const vi = vertexIndex(geom, tri, k);
  const attrs = {};
  for (const name of Object.keys(geom.attributes)) attrs[name] = readAttr(geom.attributes[name], vi);
  return { attrs };
}

function lerpCorner(a, b, t) {
  const attrs = {};
  for (const name of Object.keys(a.attrs)) {
    const av = a.attrs[name], bv = b.attrs[name];
    attrs[name] = av.map((v, i) => v + ((bv[i] ?? v) - v) * t);
  }
  return { attrs };
}

function clipPolygon(poly, plane, positive) {
  const out = [];
  const eps = 1e-7;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const va = new THREE.Vector3(...a.attrs.position);
    const vb = new THREE.Vector3(...b.attrs.position);
    const da = plane.distanceToPoint(va);
    const db = plane.distanceToPoint(vb);
    const ina = positive ? da >= -eps : da <= eps;
    const inb = positive ? db >= -eps : db <= eps;
    if (ina) out.push(a);
    if (ina !== inb) {
      const denom = da - db;
      const t = Math.abs(denom) < 1e-12 ? 0 : da / denom;
      out.push(lerpCorner(a, b, t));
    }
  }
  return out;
}

function buildFromPolygons(geom, polygons) {
  const names = Object.keys(geom.attributes);
  let triTotal = 0;
  for (const poly of polygons) if (poly.length >= 3) triTotal += poly.length - 2;
  if (!triTotal) return null;
  const out = new THREE.BufferGeometry();
  const arrays = new Map();
  for (const name of names) {
    const src = geom.attributes[name];
    arrays.set(name, new src.array.constructor(triTotal * 3 * src.itemSize));
  }
  const indices = new Uint32Array(triTotal * 3);
  let v = 0;
  for (const poly of polygons) {
    for (let i = 1; i < poly.length - 1; i++) {
      for (const corner of [poly[0], poly[i], poly[i + 1]]) {
        for (const name of names) {
          const src = geom.attributes[name];
          const target = arrays.get(name);
          const off = v * src.itemSize;
          const values = corner.attrs[name];
          for (let c = 0; c < src.itemSize; c++) target[off + c] = values[c] ?? 0;
        }
        indices[v] = v;
        v++;
      }
    }
  }
  for (const name of names) {
    const src = geom.attributes[name];
    out.setAttribute(name, new THREE.BufferAttribute(arrays.get(name), src.itemSize, src.normalized));
  }
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

export function splitByPlane(mesh, axis = 'y', value = 0) {
  if (!mesh || !mesh.isMesh) return 0;
  mesh.updateWorldMatrix(true, false);
  const inv = mesh.matrixWorld.clone().invert();
  const nWorld = new THREE.Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0);
  const pointWorld = nWorld.clone().multiplyScalar(Number(value) || 0);
  const pointLocal = pointWorld.applyMatrix4(inv);
  const nLocal = nWorld.clone().transformDirection(inv).normalize();
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(nLocal, pointLocal);
  const geom = mesh.geometry;
  if (!geom || !geom.attributes.position) return 0;
  const count = triCount(geom);
  const posPolys = [];
  const negPolys = [];
  for (let t = 0; t < count; t++) {
    const poly = [readCorner(geom, t, 0), readCorner(geom, t, 1), readCorner(geom, t, 2)];
    const dists = poly.map(c => plane.distanceToPoint(new THREE.Vector3(...c.attrs.position)));
    if (dists.every(d => d > 1e-7)) { posPolys.push(poly); continue; }
    if (dists.every(d => d < -1e-7)) { negPolys.push(poly); continue; }
    if (dists.every(d => Math.abs(d) <= 1e-7)) { posPolys.push(poly); continue; }
    const p = clipPolygon(poly, plane, true);
    const n = clipPolygon(poly, plane, false);
    if (p.length >= 3) posPolys.push(p);
    if (n.length >= 3) negPolys.push(n);
  }
  const gPos = buildFromPolygons(geom, posPolys);
  const gNeg = buildFromPolygons(geom, negPolys);
  if (!gPos || !gNeg) { if (gPos) gPos.dispose(); if (gNeg) gNeg.dispose(); return 0; }
  const parts = [
    { geometry: gNeg, name: `${mesh.name || 'Teil'}_A` },
    { geometry: gPos, name: `${mesh.name || 'Teil'}_B` }
  ];
  return replaceMesh(mesh, parts, 'An Ebene schneiden').length;
}

// ---- Manuelle Flächenauswahl --------------------------------------------
const faceState = { mesh: null, faces: new Set(), overlay: null };

export function faceSelectionCount() { return faceState.faces.size; }
export function faceSelectionMeshName() { return faceState.mesh ? faceState.mesh.name : ''; }

export function clearFaceSelection() {
  faceState.mesh = null;
  faceState.faces.clear();
  if (faceState.overlay) {
    const o = faceState.overlay;
    faceState.overlay = null;
    if (o.parent) o.parent.remove(o);
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
    invalidate();
  }
}

function refreshOverlay() {
  if (faceState.overlay) {
    const o = faceState.overlay;
    faceState.overlay = null;
    if (o.parent) o.parent.remove(o);
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  }
  const mesh = faceState.mesh;
  if (!mesh || !faceState.faces.size) { invalidate(); return; }
  const geometry = extractTriangles(mesh.geometry, Array.from(faceState.faces), () => 0);
  if (!geometry) return;
  const mat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const overlay = new THREE.Mesh(geometry, mat);
  overlay.name = '__faceSelection';
  overlay.matrixAutoUpdate = false;
  overlay.matrix.copy(mesh.matrixWorld);
  overlay.renderOrder = 5;
  view.helperRoot.add(overlay);
  faceState.overlay = overlay;
  invalidate();
}

export function toggleFace(hit) {
  if (!hit || !hit.object || !hit.object.isMesh) return;
  if (faceState.mesh !== hit.object) {
    clearFaceSelection();
    faceState.mesh = hit.object;
  }
  if (faceState.faces.has(hit.faceIndex)) faceState.faces.delete(hit.faceIndex);
  else faceState.faces.add(hit.faceIndex);
  refreshOverlay();
}

export function detachSelectedFaces() {
  const mesh = faceState.mesh;
  if (!mesh || !faceState.faces.size) return 0;
  const geom = mesh.geometry;
  const count = triCount(geom);
  const chosen = Array.from(faceState.faces).filter(t => t < count);
  const rest = [];
  const chosenSet = new Set(chosen);
  for (let t = 0; t < count; t++) if (!chosenSet.has(t)) rest.push(t);
  const gPart = extractTriangles(geom, chosen, t => materialIndexFor(geom, t));
  if (!gPart) return 0;
  const parent = mesh.parent;
  if (!parent) return 0;
  const index = parent.children.indexOf(mesh);

  let keep = null;
  if (rest.length) {
    const gRest = extractTriangles(geom, rest, t => materialIndexFor(geom, t));
    if (gRest) {
      keep = new THREE.Mesh(gRest, mesh.material);
      keep.name = uniqueName(mesh.name || 'Teil');
      copyMeshMeta(mesh, keep);
      parent.add(keep);
    }
  }
  const part = new THREE.Mesh(gPart, mesh.material);
  part.name = uniqueName(`${mesh.name || 'Teil'}_Flaeche`);
  copyMeshMeta(mesh, part);
  parent.add(part);
  parent.remove(mesh);

  // Ein Befehl für den ganzen Schnitt: Original zurück oder beide Teile.
  push('Fläche abtrennen',
    () => {
      parent.remove(part);
      if (keep) parent.remove(keep);
      insertAt(parent, mesh, index);
      emit('structure'); select([mesh]);
    },
    () => {
      parent.remove(mesh);
      if (keep) parent.add(keep);
      parent.add(part);
      emit('structure'); select([part]);
    },
    () => {
      if (!mesh.parent) disposeObject(mesh, state.root);
      if (keep && !keep.parent) disposeObject(keep, state.root);
      if (!part.parent) disposeObject(part, state.root);
    });
  clearFaceSelection();
  select([part]);
  emit('structure');
  return 1;
}

export function faceTapHandler(hit) {
  toggleFace(hit);
  emit('faceSelect');
}
