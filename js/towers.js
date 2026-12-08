'use strict';
// Wachtuerme (0.76): ein grosser Aussichtsturm je Region, rein aesthetisch (BOTW-Anmutung).
// Aufbau: Steinplateau, schlanker Holzschaft mit Streben, zwei Plattformen mit Geländer,
// geschwungenes Dach mit Laterne und Banner. Platzierung laeuft haeppchenweise ueber
// step(), damit die erste Suche keinen Frame blockiert.
// Zeichnen: SW.Towers.build(THREE, heightAt) -> THREE.Group; die Laternen hängen in
// userData.lanterns, damit sie nachts leuchten koennen.
SW.Towers = (function () {
  const V = { list: [], ready: false, height: null };
  const REGIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29];
  const NATIVE = 28;                       // Bauhoehe der Vorlage; je Turm gleichmaessig skaliert
  const NAMES = ['Hinode Watch', 'Bamboo Lookout', 'Shrine Watch', 'Western Watch', 'Lakeside Watch', 'Iron Watch',
    'Ruin Watch', 'Bandit Watch', 'Cave Watch', 'Grove Watch', 'Garden Watch', 'Marsh Watch', 'Frost Watch',
    'Ember Watch', 'Dune Watch', 'Coast Watch', 'Spire Watch', 'Sakura Watch', 'Fortress Watch', 'Vale Watch',
    'Dragonwall Spire', 'Spirit Watch', 'Frostwall Spire', 'Cloudsteppe Spire', 'Jade Watch', 'Basin Watch',
    'Sunset Spire', 'Amber Spur', 'Petal Watch', 'Tidewatch'];
  const NAMES_DE = ['Wachturm von Hinode', 'Bambusspäher', 'Schreinturm', 'Westwacht', 'Seeuferwacht', 'Eisenwacht',
    'Ruinenturm', 'Lagerwacht', 'Höhlenwacht', 'Hainwacht', 'Gartenwacht', 'Marschwacht', 'Frostwacht',
    'Glutwacht', 'Dünenwacht', 'Küstenwacht', 'Turmspitze', 'Sakura-Wacht', 'Festungswacht', 'Klammwacht',
    'Drachenwallspitze', 'Geisterwacht', 'Frostwallspitze', 'Wolkensteppen-Turm', 'Jadewacht', 'Beckenturm',
    'Abendrotspitze', 'Bernsteinwarte', 'Blütenwacht', 'Gezeitenwacht'];
  // 22 bis 34 Einheiten, fest je Region: hoch genug, um von Weitem die Landschaft zu gliedern.
  const HEIGHT = [26, 24, 30, 25, 23, 27, 26, 22, 25, 24, 23, 22, 32, 28, 27, 26, 34, 24, 30, 28, 34, 30, 33, 31, 29, 28,
    30, 26, 29, 27];

  let qi = 0, found = {}, scanning = false, prev = null;

  const W = () => SW.World;
  const idx = i => 'tower_' + i;
  const nameOf = i => SW.t('tower_' + i);
  const hash = (x, y, s) => { // gleiche Streuung wie SW.World.h, aber ohne Abhaengigkeit
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };

  // ---- Texte ------------------------------------------------------------
  (function () {
    const en = SW.TEXT.en = SW.TEXT.en || {}, de = SW.TEXT.de = SW.TEXT.de || {};
    for (let i = 0; i < REGIONS.length; i++) {
      const r = REGIONS[i], n = NAMES[i] || (SW.t('reg_' + r) + ' Watchtower');
      if (!en['tower_' + r]) en['tower_' + r] = n;
      if (!de['tower_' + r]) de['tower_' + r] = NAMES_DE[i] || (SW.t('reg_' + r) + 'wachturm');
    }
    if (!en.tower_found) en.tower_found = 'Watchtower discovered: {n}';
    if (!de.tower_found) de.tower_found = 'Wachturm entdeckt: {n}';
    en.leg_tower = en.leg_tower || 'Tower';
    de.leg_tower = de.leg_tower || 'Turm';
  })();

  // ---- Platzierung ------------------------------------------------------
  function walkable(x, y) {
    const w = W(), T = w.T;
    if (x < 2 || y < 2 || x >= w.WIDTH - 2 || y >= w.HEIGHT - 2) return false;
    const t = w.t(x, y);
    if (t === T.WATER || t === T.DEEP || t === T.SEA || t === T.LAVA || t === T.WALL) return false;
    if (w.o && w.o(x, y)) return false;                       // Baum/Fels in der Kachel
    return !(w.solid && w.solid(x, y));
  }
  function flat(x, y) {
    if (!V.height) return true;
    const h = V.height, a = h(x - 2, y), b = h(x + 2, y), c = h(x, y - 2), d = h(x, y + 2);
    return Math.max(a, b, c, d) - Math.min(a, b, c, d) <= 2;
  }
  function free(x, y) {
    const w = W();
    for (const t of V.list) if (Math.abs(t.x - x) < 4 && Math.abs(t.y - y) < 4) return false;
    if (w.S) for (const s of w.S) {
      const cx = s.x + (s.w || 1) / 2, cy = s.y + (s.h || 1) / 2;
      if (Math.abs(cx - x) < 7 && Math.abs(cy - y) < 7) return false;
    }
    if (w.POI) for (const p of w.POI) if (Math.abs(p.x - x) < 6 && Math.abs(p.y - y) < 6) return false;
    return true;
  }
  // Suchmuster: Ringe um die Regionsmitte, je Region deterministisch verdreht.
  function candidates(i) {
    const w = W(), c = w.CEN && w.CEN[i];
    const out = [];
    if (!c) return out;
    const step = 9;
    for (let ring = 1; ring <= 9; ring++) {
      const rad = ring * step;
      for (let k = 0; k < 14; k++) {
        const a = (k / 14 + hash(i, ring, 5)) * 6.283185307;
        const jx = hash(i, k + ring * 31, 6) - .5, jy = hash(i, k + ring * 17, 7) - .5;
        out.push([Math.round(c[0] + Math.cos(a) * rad + jx * 6), Math.round(c[1] + Math.sin(a) * rad + jy * 6)]);
      }
    }
    return out.slice(0, 400);
  }
  function place(i) {
    const w = W();
    if (!w || !w.CEN || !w.CEN[i]) return null;
    for (const p of candidates(i)) {
      if (!walkable(p[0], p[1])) continue;
      if (!flat(p[0], p[1])) continue;
      if (!free(p[0], p[1])) continue;
      return { id: idx(i), region: i, x: p[0] + .5, y: p[1] + .5, h: HEIGHT[i] || NATIVE, name: nameOf(i), yaw: hash(i, 11, 3) * 6.283185307 };
    }
    return null;
  }

  // ---- Oeffentlich ------------------------------------------------------
  // Eine Region je Aufruf; Timeslice nur als Obergrenze fuer sehr grosse Suchen.
  V.step = function (ms) {
    if (!W() || scanning) return V;
    const budget = Math.max(4, ms || 8), t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    while (qi < REGIONS.length) {
      const i = REGIONS[qi++];
      const t = place(i);
      if (t) V.list.push(t);
      const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (now - t0 >= budget) break;
    }
    if (qi >= REGIONS.length) V.ready = true;
    V.list.sort((a, b) => a.region - b.region);
    return V;
  };
  V.ensure = function () { // sofort fertig bauen (Tests, Karte) - nicht im Frame benutzen
    scanning = true;
    while (qi < REGIONS.length) { const t = place(REGIONS[qi++]); if (t) V.list.push(t); }
    scanning = false; V.ready = true; V.list.sort((a, b) => a.region - b.region);
    return V.list;
  };
  V.setHeight = fn => { if (typeof fn === 'function') V.height = fn; };
  V.near = function (x, y, r) {
    let best = null, bd = r === undefined ? 1e9 : r;
    for (const t of V.list) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  };
  V.isFound = id => !!found[id];
  V.found = function (id) {
    if (found[id]) return false;
    found[id] = 1;
    const t = V.list.find(q => q.id === id);
    if (t && SW.UI && SW.UI.banner) SW.UI.banner(SW.t('tower_found', t.name));
    if (SW.Save && SW.Save.touch) SW.Save.touch();
    return true;
  };
  V.mapPins = function () { return V.list.map(t => ({ x: t.x, y: t.y, id: t.id })); };
  V.dump = () => ({ found: Object.keys(found) });
  V.load = function (d) { found = {}; if (d && Array.isArray(d.found)) for (const k of d.found) found[k] = 1; };

  // ---- Zeichnen ---------------------------------------------------------
  const WOOD = 0x5b4636, WOOD_D = 0x3a2c22, PLANK = 0x4a382b, RED = 0x8f3b2e,
    STONE = 0x6b6660, ROOF = 0x2c2a30, GOLD = 0xb8923a, IRON = 0x3f3a36;
  // Teile der Vorlage: Geometrie, Farbe, Lage (x,y,z), Neigung, Grundflaeche
  function parts() {
    const P = [];
    const add = (g, c, x, y, z, rx, ry, rz) => P.push({ g, c, x, y, z, rx: rx || 0, ry: ry || 0, rz: rz || 0 });
    add({ k: 'cyl', r0: 4.9, r1: 5.4, h: 1, n: 8 }, STONE, 0, .5, 0);              // Plateau
    add({ k: 'cyl', r0: 4.2, r1: 4.6, h: .5, n: 8 }, STONE, 0, 1.2, 0);           // Stufe
    add({ k: 'cyl', r0: 1.05, r1: 1.65, h: 19.5, n: 6 }, WOOD, 0, 11.0, 0);        // Schaft
    for (const y of [5.4, 11.2, 17.0]) add({ k: 'cyl', r0: 1.62, r1: 1.62, h: .38, n: 6 }, WOOD_D, 0, y, 0); // Eisenbaender
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      add({ k: 'box', w: .34, h: 19.5, d: .34 }, WOOD_D, Math.cos(a) * 1.42, 11.0, Math.sin(a) * 1.42);      // Eckpfeiler
    }
    for (const [y, a] of [[7.2, .8], [15.4, -.8]]) {                              // Andreaskreuz
      add({ k: 'box', w: .16, h: 8.6, d: .16 }, WOOD, 0, y, 1.5, 0, 0, a);
      add({ k: 'box', w: .16, h: 8.6, d: .16 }, WOOD, 0, y, -1.5, 0, 0, -a);
    }
    add({ k: 'cyl', r0: 3.5, r1: 3.3, h: .4, n: 8 }, PLANK, 0, 20.9, 0);          // untere Plattform
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      add({ k: 'box', w: .16, h: 1.2, d: .16 }, RED, Math.cos(a) * 3.2, 21.7, Math.sin(a) * 3.2);
    }
    add({ k: 'cyl', r0: 3.25, r1: 3.25, h: .14, n: 8, open: 1 }, RED, 0, 22.25, 0); // Geländer
    add({ k: 'cyl', r0: .85, r1: 1.25, h: 6, n: 6 }, WOOD, 0, 24.0, 0);            // oberer Schaft
    add({ k: 'cyl', r0: 4.1, r1: 3.7, h: .42, n: 8 }, PLANK, 0, 27.0, 0);          // obere Plattform
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + .39;
      add({ k: 'box', w: .16, h: 1.3, d: .16 }, RED, Math.cos(a) * 3.5, 27.9, Math.sin(a) * 3.5);
    }
    add({ k: 'cyl', r0: 3.55, r1: 3.55, h: .14, n: 8, open: 1 }, RED, 0, 28.5, 0);
    add({ k: 'cone', r: 4.8, h: 3.2, n: 8 }, ROOF, 0, 29.9, 0);                    // geschwungenes Dach
    add({ k: 'cyl', r0: 4.0, r1: 4.4, h: .2, n: 8 }, IRON, 0, 28.4, 0);            // Dachtraufe
    add({ k: 'cone', r: .34, h: .9, n: 6 }, GOLD, 0, 31.7, 0);                     // Spitze
    add({ k: 'cyl', r0: .12, r1: .12, h: 7.4, n: 5 }, WOOD_D, 3.2, 24.6, 0);       // Bannermast
    add({ k: 'box', w: 1.9, h: 1.15, d: .07 }, RED, 3.2, 27.6, .98);               // Banner
    add({ k: 'cone', r: .26, h: .46, n: 6 }, GOLD, 0, 27.3, 3.25);                 // Glocke
    return P;
  }
  let lanternMat = null;
  function material(T, color) {
    const M = T.MeshLambertMaterial || T.MeshStandardMaterial;
    return new M({ color });
  }
  function geometry(T, d) {
    // Die Bauteile liegen als Deskriptor in d.g (add(geo, farbe, ...)); beides erlauben.
    const g = d.g || d;
    if (g.k === 'box') return new T.BoxGeometry(g.w, g.h, g.d);
    if (g.k === 'cone') return new T.ConeGeometry(g.r, g.h, g.n);
    return new T.CylinderGeometry(g.r0, g.r1, g.h, g.n, 1, !!g.open);
  }
  V.build = function (T, heightAt) {
    if (!T) return null;
    V.dispose();
    const hf = typeof heightAt === 'function' ? heightAt : (V.height || (() => 0));
    if (!V.list.length && W()) V.ensure();
    const list = V.list.slice();
    if (!list.length) return null;
    const group = new T.Group(), lanterns = [];
    const P = parts();
    const inst = !!(T.InstancedMesh && T.Object3D);
    const dummy = inst ? new T.Object3D() : null;
    const mats = P.map(d => material(T, d.c));
    const geos = P.map(d => geometry(T, d));
    if (!lanternMat) lanternMat = new (T.MeshBasicMaterial || T.MeshLambertMaterial)({ color: 0xffc86a });
    for (let pi = 0; pi < P.length; pi++) {
      const d = P[pi];
      if (inst) {
        const m = new T.InstancedMesh(geos[pi], mats[pi], list.length);
        m.frustumCulled = false;
        for (let ti = 0; ti < list.length; ti++) {
          const t = list[ti], s = (t.h || NATIVE) / NATIVE, co = Math.cos(t.yaw), si = Math.sin(t.yaw);
          dummy.position.set(t.x + d.x * co + d.z * si, hf(t.x, t.y) - .25 + d.y * s, t.y - d.x * si + d.z * co);
          dummy.rotation.set(d.rx, t.yaw + d.ry, d.rz);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          m.setMatrixAt(ti, dummy.matrix);
        }
        m.instanceMatrix.needsUpdate = true;
        group.add(m);
      } else {
        for (const t of list) {
          const s = (t.h || NATIVE) / NATIVE, co = Math.cos(t.yaw), si = Math.sin(t.yaw);
          const m = new T.Mesh(geos[pi], mats[pi]);
          m.position.set(t.x + d.x * co + d.z * si, hf(t.x, t.y) - .25 + d.y * s, t.y - d.x * si + d.z * co);
          m.rotation.set(d.rx, t.yaw + d.ry, d.rz);
          m.scale.setScalar(s);
          group.add(m);
        }
      }
    }
    // Laterne je Turm: kleines Mesh, das ich nachts pulsieren lassen kann.
    const LG = new T.SphereGeometry(.3, 8, 6);
    for (const t of list) {
      const s = (t.h || NATIVE) / NATIVE, co = Math.cos(t.yaw), si = Math.sin(t.yaw), ox = 0, oz = 2.1;
      const m = new T.Mesh(LG, lanternMat);
      m.position.set(t.x + ox * co + oz * si, hf(t.x, t.y) - .25 + 26.2 * s, t.y - ox * si + oz * co);
      group.add(m); lanterns.push(m);
    }
    group.userData.lanterns = lanterns;
    group.userData.towers = list;
    prev = group;
    return group;
  };
  V.dispose = function () {
    if (!prev) return;
    const geos = new Set();
    prev.traverse && prev.traverse(o => { if (o.geometry) geos.add(o.geometry); });
    geos.forEach(g => { if (g.dispose) g.dispose(); });
    if (prev.parent && prev.parent.remove) prev.parent.remove(prev);
    prev = null;
  };
  return V;
})();
