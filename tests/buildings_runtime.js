'use strict';
// Node-Harness fuer 3d/js/buildings.js (Phase 4). Kein Browser, kein WebGL.
// Stubbt nur BufferGeometry/BufferAttribute; die Geometrie selbst entsteht im Modul.
const path = require('path');

class BufferAttribute {
  constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.count = array.length / itemSize; }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
  setX(i, v) { this.array[i * this.itemSize] = v; }
  setY(i, v) { this.array[i * this.itemSize + 1] = v; }
  setZ(i, v) { this.array[i * this.itemSize + 2] = v; }
}
class BufferGeometry {
  constructor() { this.attributes = {}; this.boundingBox = null; this.boundingSphere = null; }
  setAttribute(name, attr) { this.attributes[name] = attr; return this; }
  computeBoundingBox() {
    const p = this.attributes.position; if (!p) return;
    const bb = { min: { x: Infinity, y: Infinity, z: Infinity }, max: { x: -Infinity, y: -Infinity, z: -Infinity } };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      bb.min.x = Math.min(bb.min.x, x); bb.min.y = Math.min(bb.min.y, y); bb.min.z = Math.min(bb.min.z, z);
      bb.max.x = Math.max(bb.max.x, x); bb.max.y = Math.max(bb.max.y, y); bb.max.z = Math.max(bb.max.z, z);
    }
    this.boundingBox = bb;
  }
  computeBoundingSphere() { this.computeBoundingBox(); }
}

global.window = { THREE: { BufferGeometry: BufferGeometry, BufferAttribute: BufferAttribute } };
require(path.join(__dirname, '..', '3d', 'js', 'buildings.js'));
const B = global.window.SW.Buildings;

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('FAIL ' + msg); } }
function finite(a) { for (let i = 0; i < a.length; i++) if (!isFinite(a[i])) return false; return true; }

const TYPES = B.list();
ok(TYPES.length === 16, '16 Typen, gefunden ' + TYPES.length);

for (const type of TYPES) {
  const m = B.meta(type);
  for (const seed of [1, 77, 4242]) {
    for (const rot of [0, Math.PI / 2]) {
      const b = B.build(type, seed, { rot: rot });
      ok(!!b, type + ' baut (seed ' + seed + ', rot ' + rot.toFixed(2) + ')');
      if (!b) continue;
      const p = b.geometry.attributes.position.array, n = b.geometry.attributes.normal.array, c = b.geometry.attributes.color.array;
      ok(p.length > 300 && p.length % 9 === 0, type + ' Geometrie hat Dreiecke');
      ok(finite(p), type + ' Position endlich');
      ok(finite(n), type + ' Normale endlich');
      ok(finite(c), type + ' Farben endlich');
      const bb = b.geometry.boundingBox;
      ok(bb && bb.min.y >= -0.06 && bb.min.y <= 0.4, type + ' Fuss auf y=0 (' + (bb && bb.min.y.toFixed(3)) + ')');
      ok(bb && bb.max.y > 2 && bb.max.y < 13, type + ' Hoehe plausibel (' + (bb && bb.max.y.toFixed(2)) + ')');
      const spanX = bb.max.x - bb.min.x, spanZ = bb.max.z - bb.min.z;
      const wantX = rot ? m.d : m.w, wantZ = rot ? m.w : m.d;
      const tol = type === 'monastery' ? 4.2 : 3.3;
      ok(Math.abs(spanX - wantX) < tol && Math.abs(spanZ - wantZ) < tol,
        type + ' Grundriss ' + spanX.toFixed(1) + 'x' + spanZ.toFixed(1) + ' erwartet ' + wantX + 'x' + wantZ);
      ok(b.colliders.length >= 3, type + ' Kollider vorhanden (' + b.colliders.length + ')');
      const lim = 1.2;
      const bad = b.colliders.filter(k => !isFinite(k.x + k.z + k.w + k.d + k.y0 + k.y1)
        || Math.abs(k.x) + k.w / 2 > wantX / 2 + lim || Math.abs(k.z) + k.d / 2 > wantZ / 2 + lim || k.y1 <= k.y0 || k.w <= 0 || k.d <= 0);
      ok(bad.length === 0, type + ' Kollider innerhalb Grundriss (' + bad.length + ' falsch)');
      ok(b.door && b.door.w > 0.6 && b.door.z > 0, type + ' Tuer definiert');
      ok(b.doorLeaf && b.doorLeaf.geometry.attributes.position.array.length > 0, type + ' Tuerblatt vorhanden');
      ok(b.tris > 100, type + ' Dreieckszahl ' + b.tris);
    }
  }
  const a1 = B.build(type, 99), a2 = B.build(type, 99);
  ok(a1 === a2, type + ' gleicher Seed liefert dieselbe Geometrie (Cache)');
  const s1 = B.build(type, 100, { rot: 0 }), s2 = B.build(type, 101, { rot: 0 });
  ok(s1.geometry.attributes.color.array.join(',') !== s2.geometry.attributes.color.array.join(','),
    type + ' Witterung streut mit dem Seed');
}

// Innenraeume: Haeuser, Smede, Laeden, Tempel haben Moebel; Ruinen nicht.
for (const t of ['house_small', 'house_medium', 'house_tall', 'smithy', 'merchant_general', 'temple', 'chinese_block']) {
  const b = B.build(t, 5);
  ok(b.interior && b.interior.props.length >= 3, t + ' Innenraum-Props vorhanden (' + (b.interior ? b.interior.props.length : 0) + ')');
  ok(b.interior && b.interior.seats.length >= 1, t + ' Sitzplaetze vorhanden');
}
for (const t of ['ruin_house', 'ruin_fort']) {
  const b = B.build(t, 5);
  ok(b.interior && b.interior.props.length === 0, t + ' kein Wohn-Innenraum');
}
const fortB = B.build('fort_tower', 5);
ok(fortB.interior && fortB.interior.props.length >= 3, 'fort_tower hat Wachraum mit Moebeln');

// Standorte.
const sites = B.sites();
ok(sites.length === 64, '64 Standorte, gefunden ' + sites.length);
ok(sites.every(s => s.x >= 0 && s.x <= 8000 && s.y >= 0 && s.y <= 5200), 'Standorte in der Welt');
ok(sites.every(s => B.types[s.type]), 'alle Standorttypen bekannt');
const used = new Set(sites.map(s => s.type));
ok(used.size === 14, 'alle 14 Typen platziert (' + used.size + ')');

// 2D-Rueckfall: zeichnet ohne Ausnahme und benutzt nur 2D-APIs.
let calls = 0;
const ctx = new Proxy({}, {
  get: (o, k) => {
    if (k === 'canvas') return { width: 800, height: 400 };
    if (k === 'save' || k === 'restore') return () => { calls++; };
    if (k === 'measureText') return () => ({ width: 10 });
    return (...a) => { calls++; return undefined; };
  },
  set: () => true
});
for (const t of TYPES) B.draw2d(ctx, 100, 100, 8, t, 7);
ok(calls > 100, '2D-Rueckfall zeichnet (' + calls + ' Aufrufe)');

// Ohne THREE: kein Absturz, nur null.
const saved = global.window.THREE;
global.window.THREE = null;
ok(B.build('house_small', 1) === null, 'ohne THREE liefert build() null');
global.window.THREE = saved;

console.log('\nbuildings_runtime: ' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
process.exit(fail ? 1 : 0);
