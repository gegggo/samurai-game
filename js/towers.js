'use strict';
// Wachtuerme (0.76) -> Pagoden (0.89): ein Aussichtsturm je Region, begehbar.
// Aufbau: Steinsockel mit Stufe, 4-5 Etagen (jede kleiner als die darunter), rote
// Holzsaeulen, helle Waende, dunkle Ziegeldaecher mit geschwungenen, hochgezogenen
// Traufen und goldener Spitze. Innen: Tuer zur Regionsmitte, Wendelrampe (keine
// Kletterei) bis zur offenen Aussichtsplattform mit Geländer und Pavillondach.
// Zeichnen: SW.Towers.build(THREE, heightAt) -> THREE.Group; alles gemerged und je
// Bauteil instanziert (wenige Draw-Calls). Laternen haengen in userData.lanterns.
//
// Hoehen fuer Spieler/Kamera:
//   SW.Towers.groundAt(x, z) -> Zahl | null   (Etagenboden, Rampe, Plattform)
//   SW.Towers.wallHit(x, z, y) -> boolean     (Waende, Decken, Mast, Geländer)
SW.Towers = (function () {
  const V = { list: [], ready: false, height: null };
  const REGIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31];
  const NAMES = ['Hinode Watch', 'Bamboo Lookout', 'Shrine Watch', 'Western Watch', 'Lakeside Watch', 'Iron Watch',
    'Ruin Watch', 'Bandit Watch', 'Cave Watch', 'Grove Watch', 'Garden Watch', 'Marsh Watch', 'Frost Watch',
    'Ember Watch', 'Dune Watch', 'Coast Watch', 'Spire Watch', 'Sakura Watch', 'Fortress Watch', 'Vale Watch',
    'Dragonwall Spire', 'Spirit Watch', 'Frostwall Spire', 'Cloudsteppe Spire', 'Jade Watch', 'Basin Watch',
    'Sunset Spire', 'Amber Spur', 'Petal Watch', 'Tidewatch', 'Saltwind Watch', 'Emberfall Watch'];
  const NAMES_DE = ['Wachturm von Hinode', 'Bambusspäher', 'Schreinturm', 'Westwacht', 'Seeuferwacht', 'Eisenwacht',
    'Ruinenturm', 'Lagerwacht', 'Höhlenwacht', 'Hainwacht', 'Gartenwacht', 'Marschwacht', 'Frostwacht',
    'Glutwacht', 'Dünenwacht', 'Küstenwacht', 'Turmspitze', 'Sakura-Wacht', 'Festungswacht', 'Klammwacht',
    'Drachenwallspitze', 'Geisterwacht', 'Frostwallspitze', 'Wolkensteppen-Turm', 'Jadewacht', 'Beckenturm',
    'Abendrotspitze', 'Bernsteinwarte', 'Blütenwacht', 'Gezeitenwacht', 'Salzwindwacht', 'Glutfallwacht'];
  // 27 bis 41 Einheiten (0.96.0: rund 1,22-mal hoeher), fest je Region: hoch genug, um
  // von Weitem die Landschaft zu gliedern.
  const HEIGHT = [32, 29, 37, 31, 28, 33, 32, 27, 31, 29, 28, 27, 39, 34, 33, 32, 41, 29, 37, 34, 41, 37, 40, 38, 35, 34,
    37, 32, 35, 33, 34, 36];

  // ---- Bauform ----------------------------------------------------------
  // Alle Masse in Baueinheiten; der Turm wird gleichmaessig auf HEIGHT skaliert.
  const FL0 = .9;          // Boden der Erdgeschoss-Etage ueber dem Sockel
  const SH = 3.6;          // Etagenhoehe
  const R0 = 3.5;          // halbe Seitenbreite Erdgeschoss (quadratische Pagode)
  const SHRINK = .12;      // jede Etage kleiner (Ringbreite bleibt begehbar)
  const CORE = .58;        // Radius des zentralen Turmkoerpers (nicht begehbar)
  const STAIR_R = 1.75;    // Aussenradius der Wendeltreppe um den Kern
  const STEPS = 18;        // Stufen je Etage (volle Windung 360 Grad)
  const LANDING = .55;     // halber Winkel des Landebereichs an der Treppe (Richtung +z)
  const DOORW = .9;        // Tuerbreite in Baueinheiten an der +z-Seite
  const STYLE = {
    // Japan: Holz, helle Daecher, 5 Etagen. China: rot/gold, gruene Glasurziegel, 4 Etagen.
    japan: { stories: 5, wall: 0xe9e2ce, pillar: 0xb5443a, beam: 0x5a4028, roof: 0x3b3f48, roof2: 0x2c3038, eave: 0x4a4f58, base: 0x8a8578, gold: 0xc9a03c, rail: 0x8f3b2e },
    china: { stories: 4, wall: 0xf2e9d6, pillar: 0xa8322a, beam: 0x6a3a24, roof: 0x2f6a52, roof2: 0x23513f, eave: 0x3a7a5e, base: 0x7d7a70, gold: 0xd8b24a, rail: 0xa8322a }
  };
  const NATIVE = FL0 + STYLE.japan.stories * SH + 3.4; // Bauhoehe der Vorlage

  let qi = 0, found = {}, scanning = false, prev = null;

  const W = () => SW.World;
  const idx = i => 'tower_' + i;
  const nameOf = i => SW.t('tower_' + i);
  const hash = (x, y, s) => { // gleiche Streuung wie SW.World.h, aber ohne Abhaengigkeit
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };
  const TAU = Math.PI * 2;
  const norm = a => { a = a % TAU; return a < 0 ? a + TAU : a; };
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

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
  // Ebenheit ueber den ganzen Grundriss (Radius ~6 Kacheln), nicht nur +-2: sonst stand
  // der Turm auf einer Kuppe und der Sockelrand lag in der Luft.
  // Ebenheit ueber den ganzen Grundriss (drei Ringe bis 7 Kacheln). Ein Bergpfad mit
  // 40 Hoeheneinheiten Unterschied haette sonst als "flach" gegolten und der Turm
  // steckte zur Haelfte im Fels.
  function flat(x, y, region) {
    if (!V.height) return false;
    const h = V.height;
    let lo = h(x, y), hi = lo;
    // Der Sockel ist ein Quadrat mit Ecken bei (R0*1.42+.3)*s. Genau diesen Radius
    // pruefen: mit r=6 lag tower_24 auf einer Klippe bei r=7 und stand 21 m im Fels.
    const s = (HEIGHT[region] || 28) / NATIVE, rad = (R0 * 1.42 + .3) * s;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      for (const r of [2, rad * .55, rad]) {
        const q = h(x + Math.cos(a) * r, y + Math.sin(a) * r);
        if (q < lo) lo = q;
        if (q > hi) hi = q;
      }
    }
    // 5,5 Einheiten Spielraum: mehr waere ein Hang, den das Fundament nicht mehr abdeckt.
    return hi - lo <= 5.5;
  }
  function free(x, y) {
    const w = W();
    // Mindestabstand: Turmradius ~7 Kacheln. 7 war zu klein - der Turm stand mitten im
    // Dorf in und zwischen den Haeusern. Jetzt bleibt ein ganzer Platz um ihn frei.
    for (const t of V.list) if (Math.abs(t.x - x) < 16 && Math.abs(t.y - y) < 16) return false;
    if (w.S) for (const s of w.S) {
      const cx = s.x + (s.w || 1) / 2, cy = s.y + (s.h || 1) / 2;
      if (Math.abs(cx - x) < 9 + (s.w || 1) / 2 && Math.abs(cy - y) < 9 + (s.h || 1) / 2) return false;
    }
    if (w.POI) for (const p of w.POI) if (Math.abs(p.x - x) < 10 && Math.abs(p.y - y) < 10) return false;
    // Nicht auf Wegen: der Turm ist ein Ziel, keine Strasse.
    if (w.roadDist && w.roadDist(x, y) < 7) return false;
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
    if (!w || !w.CEN || !w.CEN[i] || !V.height) return null;   // ohne Gelaende keine Platzierung
    for (const p of candidates(i)) {
      if (!walkable(p[0], p[1])) continue;
      if (!flat(p[0], p[1], i)) continue;
      if (!free(p[0], p[1])) continue;
      // Stil je Region fest (China in den westlichen/fremden Regionen, sonst Japan).
      const style = hash(i, 3, 9) > .62 ? 'china' : 'japan';
      // Tuer zeigt zur Regionsmitte: local +z wird per yaw zur Mitte gedreht.
      let yaw = Math.atan2(w.CEN[i][0] - p[0] - .5, w.CEN[i][1] - p[1] - .5);
      // Liegt die Mitte hoeher als die Umgebung, zeigt die Tuer in den Hang. Dann dreht
      // sich der Eingang zur tiefsten Seite - sonst liegt die Schwelle im Boden.
      if (V.height) {
        const hc = V.height(p[0] + .5, p[1] + .5);
        let best = null, bh = hc - .25;
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * TAU;
          const q = V.height(p[0] + .5 + Math.sin(a) * 6, p[1] + .5 + Math.cos(a) * 6);
          if (q < bh) { bh = q; best = a; }
        }
        if (best !== null) yaw = best;
      }
      // Baeume und Felsen im Grundriss entfernen. Die Flaeche deckt Sockel und
      // Dachueberstand ab, nicht mehr: daneben bleibt der Wald stehen.
      if (w.clearRect) {
        const sc = (HEIGHT[i] || 28) / NATIVE;
        w.clearRect(p[0] + .5, p[1] + .5, (R0 + 1.6) * sc + .4);
      }
      return { id: idx(i), region: i, x: p[0] + .5, y: p[1] + .5, h: HEIGHT[i] || 28, name: nameOf(i), yaw, style, stories: STYLE[style].stories };
    }
    return null;
  }

  // ---- Oeffentlich ------------------------------------------------------
  // Eine Region je Aufruf; Timeslice nur als Obergrenze fuer sehr grosse Suchen.
  V.step = function (ms) {
    if (!W() || scanning) return V;
    // Ohne Gelaendehoehe koennte weder flat() noch baseOf() rechnen: der Turm landete
    // dann auf einer Bergschulter und war zur Haelfte im Fels. Erst platzieren, wenn
    // world3d die Hoehe gesetzt hat (ensureTowers macht das vor dem Bau).
    if (!V.height) return V;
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
  V.setHeight = fn => {
    if (typeof fn !== 'function') return;
    V.height = fn; V.list.forEach(t => { t.base = null; t.rad = 0; });
  };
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

  // ---- Masse eines Turms (skaliert) ------------------------------------
  function scaleOf(t) { return (t.h || 28) / NATIVE; }
  // Aussenradius eines Turms in Kacheln (Tests, Karte). Aendert sich mit R0.
  V.radiusOf = t => R0 * scaleOf(t); // halbe Seitenbreite (Tests, Grundriss)
  // Fuss des Turms: die TIEFSTE Stelle unter dem Grundriss, nicht die Mitte. Auf einer Kuppe
  // stand der Sockel sonst in der Luft, weil die Platzierung Hoehenunterschiede bis 2 zulaesst.
  // Zusaetzlich sinkt der Sockel um SINK Einheiten ein; das Fundament reicht weit darunter.
  const SINK = .6;
  function baseOf(t) {
    if (t.base != null) return t.base;
    // Quadrat: die Ecken liegen 1,41-mal weiter aussen als die Seitenmitte.
    const s = scaleOf(t), rad = (R0 * 1.42 + .3) * s;
    let h = V.height ? V.height(t.x, t.y) : 0;
    if (V.height) {
      // Ring plus Mitte: 12 Punkte decken den ganzen Steinsockel ab.
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU, r = i % 2 ? rad * .55 : rad;
        const q = V.height(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r);
        if (q < h) h = q;
      }
    }
    t.groundH = h;                       // Gelaende unter dem Turm (Tests, Karte)
    t.base = h - SINK * s;
    t.rad = rad;
    t.floorY = t.base + FL0 * s;
    return t.base;
  }
  // Turm unter (x,z) suchen (grob ueber die Platzierungsliste).
  function towerAt(x, z) {
    for (let i = 0; i < V.list.length; i++) {
      const t = V.list[i];
      baseOf(t);
      const dx = x - t.x, dz = z - t.y;
      if (dx * dx + dz * dz > (t.rad + 2.2) * (t.rad + 2.2)) continue;
      return t;
    }
    return null;
  }
  V.towerAt = towerAt;
  // Lokale Koordinaten: +z zeigt aus der Tuer heraus zur Regionsmitte.
  function local(t, x, z) {
    const dx = x - t.x, dz = z - t.y, c = Math.cos(t.yaw), s = Math.sin(t.yaw);
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }
  function storyGeom(t) {
    const s = scaleOf(t), st = STYLE[t.style] || STYLE.japan, n = st.stories;
    const topR = R0 - (n - 1) * SHRINK - .35;                 // begehbare Aussichtsplattform
    return { s, n, sh: SH * s, r0: R0 * s, shrink: SHRINK * s, core: CORE * s, stairR: STAIR_R * s,
      fl0: baseOf(t) + FL0 * s, plat: baseOf(t) + (FL0 + n * SH) * s, topR: topR * s };
  }
  // Boden im Turm: Etagenring, echte Wendeltreppe (360 Grad um den Kern) oder Plattform.
  // Die Treppe windet in jeder Etage gleichsinnig von +z (Winkel 0) einmal herum bis
  // +z auf der naechsten Etage. Mehrere Etagen liegen uebereinander; gewaehlt wird die
  // Hoehe, die der aktuellen Spielerhoehe am naechsten liegt.
  V.groundAt = function (x, z) {
    const t = towerAt(x, z);
    if (!t) return null;
    const g = storyGeom(t), l = local(t, x, z);
    const m = Math.max(Math.abs(l.x), Math.abs(l.z));         // quadratischer Grundriss
    if (m > g.r0 + .8 * g.s) return null;
    const r = Math.hypot(l.x, l.z);
    const ang = norm(Math.atan2(l.x, l.z));                   // 0 = +z (Tuer), waechst nach +x
    const cands = [];
    for (let k = 0; k < g.n; k++) {
      const Rk = g.r0 - k * g.shrink, fw = Rk - .16 * g.s, yk = g.fl0 + k * g.sh;
      // Wendeltreppe: Ring zwischen Kern und Aussenkante, Hoehe steigt mit dem Winkel.
      if (r >= g.core - .02 * g.s && r <= g.stairR + .02 * g.s) cands.push(yk + (ang / TAU) * g.sh);
      // Etagenboden: Ring ausserhalb der Treppenoeffnung bis zur Wand.
      if (r >= g.stairR - .04 * g.s && m <= fw) cands.push(yk);
    }
    // Aussichtsplattform ueber der letzten Etage: Ring um die Treppenoeffnung, nur der
    // Landebereich (+z) verbindet Treppe und Plattform. Sonst waere die Oeffnung unsichtbar
    // geschlossen und der Abstieg nicht moeglich.
    const landing = ang < LANDING || ang > TAU - LANDING;
    if (m <= g.topR && (r >= g.stairR - .04 * g.s || landing)) cands.push(g.plat);
    if (!cands.length) return null;
    const pz = SW.Player && SW.Player.z != null ? SW.Player.z : null;
    let best = cands[0];
    if (pz == null) { for (const c of cands) if (c < best) best = c; }
    else for (const c of cands) if (Math.abs(c - pz) < Math.abs(best - pz)) best = c;
    return best;
  };
  // Fest? Aussenwaende, zentraler Kern, Treppen-Gelaender, Etagendecken, Plattform.
  // Die Tuer im Erdgeschoss und der Landebereich der Wendeltreppe sind offen.
  V.wallHit = function (x, z, y) {
    const t = towerAt(x, z);
    if (!t) return false;
    const g = storyGeom(t), l = local(t, x, z);
    const m = Math.max(Math.abs(l.x), Math.abs(l.z));
    const r = Math.hypot(l.x, l.z);
    const ang = norm(Math.atan2(l.x, l.z));
    const landing = ang < LANDING || ang > TAU - LANDING;
    // Zentraler Turmkoerper: durchgehend bis unter die Plattform, nicht begehbar.
    if (y >= g.fl0 - .8 * g.s && y <= g.plat - .15 * g.s && r < g.core + .1 * g.s) return true;
    // Plattform-Gelaender und Dachkante.
    if (y >= g.plat - .15 * g.s && y <= g.plat + 1.15 * g.s && m >= g.topR - .5 * g.s && m <= g.topR + .2 * g.s) return true;
    for (let k = 0; k < g.n; k++) {
      const Rk = g.r0 - k * g.shrink, fw = Rk - .16 * g.s;
      const fl = g.fl0 + k * g.sh, top = fl + g.sh * .82;
      // Vier Aussenwaende; die Tuer ist nur im Erdgeschoss auf der +z-Seite offen.
      if (y >= fl && y <= top && m >= Rk - .3 * g.s && m <= Rk + .3 * g.s) {
        if (k === 0 && l.z > 0 && Math.abs(l.x) < DOORW / 2 * g.s) continue;
        return true;
      }
      // Gelaender an der Aussenkante der Wendeltreppe: nur am Landebereich (+z) offen.
      if (!landing && y > fl + .1 * g.s && y <= fl + g.sh + .05 * g.s &&
        r >= g.stairR - .09 * g.s && r <= g.stairR + .09 * g.s) return true;
      // Etagendecke/-boden ausserhalb der runden Treppenoeffnung als Sperre.
      if (k > 0 && Math.abs(y - fl) < .22 * g.s && r > g.stairR - .02 * g.s && m <= Rk + .2 * g.s) return true;
    }
    // Plattformboden als Decke von unten (ausserhalb der Treppenoeffnung).
    if (Math.abs(y - g.plat) < .22 * g.s && r > g.stairR - .02 * g.s && m <= g.topR + .2 * g.s) return true;
    return false;
  };
  // Layout fuer Tests und Doku (Wendelgeometrie in lokalen Einheiten).
  V.stairLayout = function (t) {
    if (!t) return null;
    const g = storyGeom(t);
    return { core: g.core, stairR: g.stairR, storyH: g.sh, stories: g.n, steps: STEPS, floorY: g.fl0, platformY: g.plat, topR: g.topR, r0: g.r0 };
  };

  // ---- Zeichnen ---------------------------------------------------------
  // Bauteile werden je Farbe zu EINEM Geometriestueck verschmolzen; jedes Stueck ist
  // ein InstancedMesh ueber alle Tuerme. Dadurch wenige Draw-Calls fuer alle Tuerme.
  const COL = {
    stone: 0x000, // wird je Stil gesetzt
  };
  function prim(T, p) {
    const o = p.open ? 1 : 0;
    if (p.k === 'box') return new T.BoxGeometry(p.w, p.h, p.d);
    if (p.k === 'cone') return new T.ConeGeometry(p.r, p.h, p.n || 8);
    if (p.k === 'ring') return new T.RingGeometry(p.r0, p.r1, p.n || 24, 1);
    return new T.CylinderGeometry(p.r0, p.r1, p.h, p.n || 8, 1, o, p.ts || 0, p.tl === undefined ? TAU : p.tl);
  }
  function mergeGroup(T, list) {
    const geos = [];
    for (const p of list) {
      const g = prim(T, p), ng = g.index ? g.toNonIndexed() : g;
      ng.applyMatrix4(new T.Matrix4().compose(
        new T.Vector3(p.x || 0, p.y || 0, p.z || 0),
        new T.Quaternion().setFromEuler(new T.Euler(p.rx || 0, p.ry || 0, p.rz || 0)),
        new T.Vector3(p.sx == null ? 1 : p.sx, p.sy == null ? 1 : p.sy, p.sz == null ? 1 : p.sz)));
      geos.push(ng);
    }
    let n = 0;
    for (const g of geos) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let o = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, o);
      if (!g.attributes.normal) g.computeVertexNormals();
      nor.set(g.attributes.normal.array, o);
      o += g.attributes.position.count * 3;
      g.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.computeBoundingSphere();
    return out;
  }
  // Quadratische Pagode: Etagen mit zurueckgesetzten Waenden, weit auskragenden
  // Daechern und hochgezogenen Ecken. Masse kommen aus FL0/SH/R0/SHRINK.
  function pagodaSquare(st) {
    const B = new Map(), add = (c, p) => { let a = B.get(c); if (!a) B.set(c, a = []); a.push(p); };
    const box = (c, w, h, d, x, y, z, rx, ry, rz) => add(c, { k: 'box', w, h, d, x, y, z, rx, ry, rz });
    // (RAMP_W und die alte gerade Rampe sind durch die Wendeltreppe ersetzt.)
    const cone = (c, r, h, x, y, z, n, ry) => add(c, { k: 'cone', r, h, x, y, z, n: n || 4, ry });
    const N = st.stories;
    box(st.base, 9.8, 5.4, 9.8, 0, -2.5, 0);
    box(st.base, 8.2, .55, 8.2, 0, .28, 0);
    box(st.base, 7.4, .3, 7.4, 0, .7, 0);
    for (let i = 0; i < 3; i++) box(st.base, 2.2 - i * .2, .16, .7, 0, .14 + i * .16, 4.0 + i * .55);
    for (let k = 0; k < N; k++) {
      const y0 = FL0 + k * SH, Rk = R0 - k * SHRINK, WH = SH * .82, RI = Rk - .6, t = .18;
      if (k === 0) {
        const seg = Rk - DOORW / 2;
        box(st.wall, seg, WH, t, -(DOORW / 2 + seg / 2), y0 + WH / 2, Rk);
        box(st.wall, seg, WH, t, DOORW / 2 + seg / 2, y0 + WH / 2, Rk);
        box(st.wall, DOORW, .45, t, 0, y0 + WH - .22, Rk);
      } else box(st.wall, 2 * Rk, WH, t, 0, y0 + WH / 2, Rk);
      box(st.wall, 2 * Rk, WH, t, 0, y0 + WH / 2, -Rk);
      box(st.wall, t, WH, 2 * Rk, Rk, y0 + WH / 2, 0);
      box(st.wall, t, WH, 2 * Rk, -Rk, y0 + WH / 2, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(st.pillar, .24, WH, .24, sx * Rk, y0 + WH / 2, sz * Rk);
      // Mittelpfosten je Seite: die Wand ist sonst eine leere Flaeche.
      for (const sz of [-1, 1]) box(st.pillar, .2, WH, .2, 0, y0 + WH / 2, sz * Rk);
      if (!(k === 0)) for (const sx of [-1, 1]) box(st.pillar, .2, WH, .2, sx * Rk, y0 + WH / 2, 0);
      if (k === 0) for (const sx of [-1, 1]) box(st.pillar, .2, WH, .2, sx * DOORW / 2, y0 + WH / 2, Rk);
      // Dunkle Fensterfelder zwischen den Pfosten, auf allen vier Seiten.
      const wy = y0 + WH * .54, ww = .7, whh = 1.0;
      for (const s2 of [-1, 1]) {
        if (!(k === 0 && s2 > 0)) for (const sx of [-1, 1]) box(st.roof2, ww, whh, .07, sx * Rk * .52, wy, s2 * (Rk + .12));
        for (const sz of [-1, 1]) box(st.roof2, .07, whh, ww, s2 * (Rk + .12), wy, sz * Rk * .52);
      }
      for (const yy of [y0 + .1, y0 + WH - .1]) {
        box(st.beam, 2 * Rk + .1, .18, .22, 0, yy, Rk);
        box(st.beam, 2 * Rk + .1, .18, .22, 0, yy, -Rk);
        box(st.beam, .22, .18, 2 * Rk, Rk, yy, 0);
        box(st.beam, .22, .18, 2 * Rk, -Rk, yy, 0);
      }
      // Etagenboden als Ring um die Treppenoeffnung plus vier Eckstuecke bis zur Wand.
      add(st.beam, { k: 'ring', r0: STAIR_R, r1: Rk - .2, n: 28, x: 0, y: y0 - .05, z: 0, rx: -Math.PI / 2 });
      const corner = Rk * (1 - .7071), cc = Rk * .85355;
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        box(st.beam, corner, .18, corner, sx * cc, y0 - .09, sz * cc);
      // Echte Wendeltreppe: STEPS Stufen je Etage, eine volle Windung um den Kern.
      // Die Stufe i liegt bei Winkel (i+.5)/STEPS*2PI und Hoehe (i+.5)/STEPS*SH.
      const rMid = (CORE + STAIR_R) / 2, stepH = SH / STEPS;
      for (let i = 0; i < STEPS; i++) {
        const a = (i + .5) / STEPS * TAU, u = (i + .5) / STEPS;
        const tw = rMid * TAU / STEPS * 1.08, td = STAIR_R - CORE + .04;
        box(st.roof2, tw, .12, td, Math.sin(a) * rMid, y0 + u * SH - .06, Math.cos(a) * rMid, 0, a, 0);
        // Handlauf an der Aussenkante, nur ausserhalb des Landebereichs.
        if (!(a < LANDING || a > TAU - LANDING))
          box(st.rail, .07, .95, .07, Math.sin(a) * (STAIR_R - .06), y0 + u * SH + .48, Math.cos(a) * (STAIR_R - .06));
      }
      if (k < N - 1) {
        const ry = y0 + WH, e = Rk + 1.5;
        box(st.roof2, 2 * e + .4, .22, 2 * e + .4, 0, ry + .1, 0);
        box(st.roof, 2 * e, .34, 2 * e, 0, ry + .36, 0);
        box(st.roof, 2 * (e - .55), .3, 2 * (e - .55), 0, ry + .62, 0);
        for (let i = 0; i < 4; i++) {
          const sx = i < 2 ? -1 : 1, sz = i % 2 ? -1 : 1;
          box(st.eave, 1.0, .14, .38, sx * (e - .55), ry + .76, sz * (e - .55), 0, sx * sz * Math.PI / 4, sz * .55);
        }
      }
    }
    const PL = FL0 + N * SH, RL = R0 - (N - 1) * SHRINK - .35;
    // Plattform als Ring mit Treppenoeffnung; der Landebereich (+z) ist die Bruecke.
    add(st.beam, { k: 'ring', r0: STAIR_R, r1: RL - .05, n: 28, x: 0, y: PL - .05, z: 0, rx: -Math.PI / 2 });
    const pcorner = RL * (1 - .7071), pcc = RL * .85355;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(st.beam, pcorner, .18, pcorner, sx * pcc, PL - .09, sz * pcc);
    const bridgeW = 2 * STAIR_R * Math.sin(LANDING) * .95;
    box(st.beam, bridgeW, .18, RL - STAIR_R + .05, 0, PL - .09, (STAIR_R + RL) / 2);
    // Zentraler Turmkoerper (durchgehend vom Erdgeschoss bis unter die Plattform).
    add(st.pillar, { k: 'cyl', r0: CORE, r1: CORE, h: N * SH, n: 12, x: 0, y: FL0 + N * SH / 2, z: 0 });
    for (let i = 0; i < 12; i++) {
      const q = (i % 3 - 1) * (RL - .2), side = Math.floor(i / 3);
      const x = side === 0 ? RL : side === 1 ? -RL : q, z = side < 2 ? q : (side === 2 ? RL : -RL);
      box(st.rail, .1, 1.05, .1, x, PL + .52, z);
    }
    box(st.rail, 2 * RL, .1, .12, 0, PL + 1.02, RL); box(st.rail, 2 * RL, .1, .12, 0, PL + 1.02, -RL);
    box(st.rail, .12, .1, 2 * RL, RL, PL + 1.02, 0); box(st.rail, .12, .1, 2 * RL, -RL, PL + 1.02, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(st.pillar, .18, 2.7, .18, sx * 1.55, PL + 1.35, sz * 1.55);
    box(st.beam, 4.2, .18, 4.2, 0, PL + 2.7, 0);
    box(st.roof2, 6.2, .22, 6.2, 0, PL + 2.86, 0);
    box(st.roof, 5.4, .38, 5.4, 0, PL + 3.1, 0);
    box(st.roof2, 4.2, .34, 4.2, 0, PL + 3.42, 0);
    box(st.roof, 3.0, .34, 3.0, 0, PL + 3.72, 0);
    box(st.gold, .16, .5, .16, 0, PL + 4.2, 0);
    cone(st.gold, .3, .6, 0, PL + 4.7, 0, 4, Math.PI / 4);
    return B;
  }
  let lanternMat = null;
  function material(T, color) {
    const M = T.MeshLambertMaterial || T.MeshStandardMaterial;
    return new M({ color });
  }
  V.build = function (T, heightAt) {
    if (!T) return null;
    V.dispose();
    if (typeof heightAt === 'function') V.setHeight(heightAt);
    if (!V.list.length && W()) V.ensure();
    const list = V.list.slice();
    if (!list.length) return null;
    const group = new T.Group(), lanterns = [];
    const hf = V.height || (() => 0);
    for (const t of list) { t.base = null; baseOf(t); }
    const inst = !!(T.InstancedMesh && T.Object3D);
    const dummy = inst ? new T.Object3D() : null;
    if (!lanternMat) lanternMat = new (T.MeshBasicMaterial || T.MeshLambertMaterial)({ color: 0xffc86a });
    for (const key in STYLE) {
      const towers = list.filter(t => (t.style || 'japan') === key);
      if (!towers.length) continue;
      const st = STYLE[key], groups = pagodaSquare(st);
      for (const [color, parts] of groups) {
        const geo = mergeGroup(T, parts), mat = material(T, color);
        if (inst) {
          const m = new T.InstancedMesh(geo, mat, towers.length);
          m.frustumCulled = false;
          for (let i = 0; i < towers.length; i++) {
            const t = towers[i], s = scaleOf(t), co = Math.cos(t.yaw), si = Math.sin(t.yaw);
            dummy.position.set(t.x, baseOf(t), t.y);
            dummy.rotation.set(0, t.yaw, 0);
            dummy.scale.setScalar(s);
            dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
          }
          m.instanceMatrix.needsUpdate = true;
          group.add(m);
        } else {
          for (const t of towers) {
            const s = scaleOf(t);
            const m = new T.Mesh(geo, mat);
            m.position.set(t.x, baseOf(t), t.y); m.rotation.y = t.yaw; m.scale.setScalar(s);
            group.add(m);
          }
        }
      }
    }
    // Laterne je Turm an der vorderen Dachecke (nachts sichtbar; Farbe/Glow wie bisher).
    const LG = new T.SphereGeometry(.3, 8, 6);
    for (const t of list) {
      const s = scaleOf(t), co = Math.cos(t.yaw), si = Math.sin(t.yaw), oz = R0 - .2, oy = FL0 + (t.stories || 5) * SH - .5;
      const m = new T.Mesh(LG, lanternMat);
      m.position.set(t.x + oz * si * s, baseOf(t) + oy * s, t.y + oz * co * s);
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
  V.NATIVE = NATIVE;
  V.STYLE = STYLE;
  return V;
})();
