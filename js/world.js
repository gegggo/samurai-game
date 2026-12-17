'use strict';
// Weltgenerierung: deterministisch, Chunk-Cache. Keine Kachel-Arrays für die ganze Welt.
SW.World = (function () {
  const T = { GRASS: 0, FOREST: 1, BAMBOO: 2, ROCK: 3, WATER: 4, DEEP: 5, PATH: 6, BRIDGE: 7, SAND: 8, STONE: 9, CAVE: 10, DIRT: 11, SNOW: 12, ASH: 13, LAVA: 14, DUNE: 15, STAIR: 16, WALL: 17, SEA: 18 };
  const O = { NONE: 0, TREE: 1, BAMBOO: 2, BOULDER: 3, PILLAR: 4 };
  // Shared geometry for room rendering, entry detection and player collision.
  const ROOM_WALL_THICKNESS = .18, ROOM_ENTRY_MARGIN = .42, ROOM_INSIDE_MARGIN = .2;
  const PAL = [[98,142,70],[58,102,58],[118,150,84],[112,108,112],[58,128,168],[34,88,134],[180,150,100],[130,92,58],[214,196,146],[150,148,150],[58,52,66],[150,122,86],[232,238,244],[74,62,60],[226,92,34],[226,190,120],[176,170,160],[160,138,110],[0,0,0]];
  // Regionen 0-8: Dorf, Bambus, Schrein, Wald, See, Gebirge, Ruinen, Banditen, Höhlen; 9-16 siehe Namen reg_N. Mitten aus dem Layout (CEN).
  const ROCKY = [2, 2, .66, 2, 2, .56, 2, 2, .58, 2, 2, 2];
  const DENS = [.05, .08, .12, .2, .03, .07, .05, .07, .05, .14, .12, .06, .07, .04, .02, .03, .05, .1, .06, .08, .045, .17, .06, .09, .14, .11];

  function h(x, y, s) {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function vn(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h(xi, yi, s), b = h(xi + 1, yi, s), c = h(xi, yi + 1, s), d = h(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s) { return vn(x / 40, y / 40, s) * .6 + vn(x / 15, y / 15, s + 1) * .3 + vn(x / 6, y / 6, s + 2) * .1; }

  // ---------- Layout (Form der Welt) ----------
  // Segmente aus js/layout*.js: Rechteck, Zellgitter (0 Meer, reg+1 Land, 128+reg+1 See), Mittelpunkte, Straßen, Flüsse. Außerhalb aller Segmente ist Meer.
  const SEG = (SW.Layouts || []).map(s => {
    const g = new Uint8Array(s.w * s.h), rows = s.rows.split('|');
    for (let y = 0; y < s.h; y++) { let x = 0; rows[y].split(',').forEach(tk => { const p = tk.split('*'), n = p[1] ? +p[1] : 1; g.fill(parseInt(p[0], 36), y * s.w + x, y * s.w + x + n); x += n; }); }
    return { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, c: s.cell, w: s.w, g, centers: s.centers || {}, roads: s.roads || [], rivers: s.rivers || [] };
  });
  const CAMP = [600, 1500]; // 0.20.2: Banditenlager in Western Woods (vorher CEN[7])
  const CEN = []; // Regionsmitte je Region (Mirror Lake = Seemitte). Strukturen und Inhalte hängen daran.
  SEG.forEach(s => Object.keys(s.centers).forEach(k => { CEN[+k] = s.centers[k]; }));
  function code(x, y) {
    // Spaeter geladene Layout-Segmente duerfen als Region-Overlay an bestehendes Land
    // anschliessen. Leere Overlay-Zellen fallen weiterhin auf aeltere Segmente zurueck.
    for (let i = SEG.length - 1; i >= 0; i--) {
      const s = SEG[i];
      if (x >= s.x0 && x < s.x1 && y >= s.y0 && y < s.y1) { const v = s.g[(((y - s.y0) / s.c) | 0) * s.w + (((x - s.x0) / s.c) | 0)]; if (v) return v; }
    }
    return 0;
  }
  const warpX = (x, y) => x + (vn(x / 12, y / 12, 11) - .5) * 6, warpY = (x, y) => y + (vn(x / 12, y / 12, 12) - .5) * 6; // unregelmäßige Ränder
  function regionAt(x, y) { const c = code(warpX(x, y), warpY(x, y)); return c ? (c & 127) - 1 : 0; }

  // 20-Tile-Übergang an Erweiterungen: 60% neuere Region, 40% angrenzendes Altterrain.
  // 10 Tiles Suchradius auf jeder Seite ergibt zusammen einen 20 Tiles breiten Übergang.
  const MIX_DIRS = [[1,0],[-1,0],[0,1],[0,-1],[.70710678,.70710678],[.70710678,-.70710678],[-.70710678,.70710678],[-.70710678,-.70710678]];
  const MIX_STEPS = [5, 10], MIX_THRESHOLD = .539;
  function blendRegion(reg, wx, wy, x, y) {
    let neighbor = -1, nearest = 11;
    for (const d of MIX_DIRS) {
      for (const dist of MIX_STEPS) {
        const v = code(wx + d[0] * dist, wy + d[1] * dist);
        if (!v || v > 127) break; // Küsten und Seen bleiben scharf abgegrenzt.
        const other = v - 1;
        if (other !== reg) {
          if (Math.max(reg, other) >= 17 && dist < nearest) { neighbor = other; nearest = dist; }
          break;
        }
      }
    }
    if (neighbor < 0) return reg;
    const older = Math.min(reg, neighbor), newer = Math.max(reg, neighbor);
    // Geklumptes, deterministisches Rauschen statt zufälliger Einzelpixel: ca. 60% neu / 40% alt.
    return fbm(x * 1.8, y * 1.8, 200 + older * 31 + newer * 17) < MIX_THRESHOLD ? newer : older;
  }
  function nearBorder(wx, wy, reg) {
    for (const d of MIX_DIRS) for (const dist of [20, 40]) {
      const v = code(wx + d[0] * dist, wy + d[1] * dist);
      if (v && v <= 127 && v - 1 !== reg) return true;
    }
    return false;
  }
  function terrainRegionAt(x, y) {
    const wx = warpX(x, y), wy = warpY(x, y), v = code(wx, wy);
    if (!v) return 0;
    const reg = (v & 127) - 1;
    return v > 127 ? reg : blendRegion(reg, wx, wy, x, y);
  }
  // Linien (Straßen, Flüsse): geglättet, in 64er-Felder einsortiert (Abfrage nur im eigenen Feld, Segmente 8 Kacheln überlappt)
  function chaikin(p) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } q.push(p[p.length - 1]); return q; }
  // Ecken mit grossem Radius ausrunden: pro Knick eine quadratische Kurve ueber bis zu 10 Kacheln,
  // danach Chaikin fuer gleichmaessige Punktdichte. So entstehen weite Boegen statt enger Knicke.
  function fillet(p) {
    if (p.length < 3) return p.slice();
    const out = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1], v = p[i], b = p[i + 1];
      const da = Math.hypot(v[0] - a[0], v[1] - a[1]) || 1, db = Math.hypot(b[0] - v[0], b[1] - v[1]) || 1;
      const ta = Math.min(.45, 14 / da), tb = Math.min(.45, 14 / db);
      const p1 = [v[0] + (a[0] - v[0]) * ta, v[1] + (a[1] - v[1]) * ta];
      const p2 = [v[0] + (b[0] - v[0]) * tb, v[1] + (b[1] - v[1]) * tb];
      out.push(p1);
      const n = Math.max(4, Math.ceil((Math.hypot(v[0] - p1[0], v[1] - p1[1]) + Math.hypot(p2[0] - v[0], p2[1] - v[1])) / 2));
      for (let k = 1; k <= n; k++) {
        const t = k / n, mt = 1 - t;
        out.push([mt * mt * p1[0] + 2 * mt * t * v[0] + t * t * p2[0], mt * mt * p1[1] + 2 * mt * t * v[1] + t * t * p2[1]]);
      }
    }
    out.push(p[p.length - 1]);
    return out;
  }
  // Fillet + Chaikin und danach ein leichtes Maandern: auch lange Geraden bekommen
  // eine ruhige Querwelle. Maske und Render nutzen dieselbe Kurve, also bleibt es stimmig.
  function roadCurve(p) {
    const q = chaikin(chaikin(fillet(p)));
    if (q.length < 4) return q;
    const acc = [0];
    for (let i = 1; i < q.length; i++) acc.push(acc[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    const tot = acc[acc.length - 1];
    const out = [];
    for (let i = 0; i < q.length; i++) {
      const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const fade = Math.min(1, acc[i] / 12, (tot - acc[i]) / 12); // Enden bleiben am Anschlusspunkt
      const amp = (Math.sin(acc[i] * .33) * 1.15 + Math.sin(acc[i] * .12 + 1.7) * .75) * fade;
      out.push([q[i][0] - dy / L * amp, q[i][1] + dx / L * amp]);
    }
    return out;
  }
  function lineIndex(key, curves) {
    const m = new Map(); let lid = 0;
    const list = curves || SEG.reduce((a, s) => a.concat(s[key].map(pl => key === 'roads' ? roadCurve(pl) : chaikin(chaikin(pl)))), []);
    list.forEach(p => {
      {
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1], sg = [a[0], a[1], b[0], b[1], key === 'roads' ? lid : -1];
        for (let bx = (Math.min(a[0], b[0]) - 8) >> 6; bx <= (Math.max(a[0], b[0]) + 8) >> 6; bx++) for (let by = (Math.min(a[1], b[1]) - 8) >> 6; by <= (Math.max(a[1], b[1]) + 8) >> 6; by++) { const k = bx + by * 1000; if (!m.has(k)) m.set(k, []); m.get(k).push(sg); }
      }
      if (key === 'roads') lid++;
      }
    });
    return m;
  }
  function segDist2(s, x, y) { const dx = s[2] - s[0], dy = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1))), ex = x - s[0] - dx * t, ey = y - s[1] - dy * t; return ex * ex + ey * ey; }
  function lineDist(m, x, y) {
    const l = m.get((x >> 6) + (y >> 6) * 1000); if (!l) return 99;
    let d = 9801;
    for (let i = 0; i < l.length; i++) d = Math.min(d, segDist2(l[i], x, y));
    return Math.sqrt(d);
  }
  // Geglättete Wege: Maske (RI) und Zeichnen (ROAD_LINES) nutzen dieselben Kurven.
  const ROAD_CURVES = SEG.reduce((a, s) => a.concat(s.roads.map(roadCurve)), []);
  // Zwei Wege, die fast parallel dicht nebeneinander laufen, teilen sich eine Spur:
  // die Punkte werden zur Mitte gezogen, bis sie deckungsgleich sind. Danach laufen
  // sie als EIN Band und gabeln erst, wo sie wirklich auseinandergehen. Ohne das
  // bleibt ein spitzer Gras-Splitter mit zwei dunklen Raendern mitten im Weg.
  (function mergeParallel() {
    const R = 5.0, FADE = 3.0, R2 = R * R;
    for (let pass = 0; pass < 5; pass++) {
      const grid = new Map(), pts = [];
      ROAD_CURVES.forEach((p, li) => {
        for (let i = 0; i < p.length; i++) {
          const q = p[i], a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
          const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
          const rec = { x: q[0], y: q[1], dx: dx / L, dy: dy / L, li, i, bd: R2, bq: null };
          const id = pts.push(rec) - 1, k = (q[0] >> 3) + ',' + (q[1] >> 3);
          let cell = grid.get(k); if (!cell) grid.set(k, cell = []); cell.push(id);
        }
      });
      for (let a = 0; a < pts.length; a++) {
        const p = pts[a], bx = p.x >> 3, by = p.y >> 3;
        for (let gx = bx - 1; gx <= bx + 1; gx++) for (let gy = by - 1; gy <= by + 1; gy++) {
          const cell = grid.get(gx + ',' + gy); if (!cell) continue;
          for (let c = 0; c < cell.length; c++) {
            const q = pts[cell[c]], ex = q.x - p.x, ey = q.y - p.y, d2 = ex * ex + ey * ey;
            if (d2 >= p.bd) continue;
            const dot = p.dx * q.dx + p.dy * q.dy;
            if (q.li === p.li) {
              // Derselbe Weg: nur der Rueckweg (Haarnadel/Schleife) verschmilzt, also
              // Gegenrichtung und ein paar Punkte Abstand. Nachbarpunkte bleiben.
              if (Math.abs(q.i - p.i) < 6 || dot > -.8) continue;
            } else if (Math.abs(dot) < .9) continue; // quer laufend = echte Kreuzung, bleibt
            p.bd = d2; p.bq = q;
          }
        }
      }
      // Nur den naechsten Partner nehmen und die Anziehung zum Rand hin ausblenden:
      // im Kern voll angleichen, zwischen FADE und R linear. Ohne diese Blende springt
      // die Kurve am Rand der Reichweite um bis zu R/2 Kacheln -> sichtbarer Knick.
      pts.forEach(p => {
        if (!p.bq) return;
        const d = Math.sqrt(p.bd), m = d <= R - FADE ? 1 : (R - d) / FADE;
        if (m <= 0) return;
        const mx = (p.x + p.bq.x) / 2, my = (p.y + p.bq.y) / 2;
        ROAD_CURVES[p.li][p.i] = [p.x + (mx - p.x) * m, p.y + (my - p.y) * m];
      });
    }
    // Das Angleichen setzt Punkte um Bruchteile einer Kachel; weil jeder Punkt einen
    // anderen Nachbarn als Partner hat, entstehen dabei kleine Zacken. Zwei glaettende
    // Durchlaeufe (Punkt und seine beiden Nachbarn, Enden fest) nehmen die Knicke raus.
    for (let pass = 0; pass < 2; pass++) {
      for (const p of ROAD_CURVES) {
        if (p.length < 3) continue;
        const src = p.map(q => [q[0], q[1]]);
        for (let i = 1; i < p.length - 1; i++) {
          p[i] = [src[i - 1][0] * .25 + src[i][0] * .5 + src[i + 1][0] * .25,
                  src[i - 1][1] * .25 + src[i][1] * .5 + src[i + 1][1] * .25];
        }
      }
    }
  })();
  // Zwei Bergbäche: entspringen in den Bergen und münden in See bzw. einen Fluss.
  // Fluesse aus den Layouts bleiben unverändert; die Bäche kommen nur dazu.
  const MOUNTAIN_STREAMS = [
    [[742, 762], [800, 900], [900, 1000], [1060, 1110], [1260, 1200], [1480, 1310], [1660, 1390], [1790, 1430]],
    [[2904, 1986], [2890, 2120], [2830, 2220], [2720, 2310], [2560, 2370], [2400, 2398], [2262, 2402]]
  ];
  if (SEG[0]) SEG[0].rivers = SEG[0].rivers.concat(MOUNTAIN_STREAMS);
  const RI = lineIndex('roads', ROAD_CURVES), VI = lineIndex('rivers');
  // Geglättete Wege für die Karte (lückenlos auch beim Hineinzoomen).
  const ROAD_LINES = ROAD_CURVES;
  const roadDist = (x, y) => lineDist(RI, x, y);
  // Wege: Die Kachelmaske bleibt breit genug fuer Gehbarkeit (4-Nachbarn).
  // Sichtbar ist trotzdem das geschwungene Vektorband aus render.js -> keine Kachel-Treppen.
  function roadHalf(x, y) {
    const w = 1.88 + Math.sin(x * .045 + y * .021) * .2 + Math.sin(y * .07 - x * .013) * .18;
    return Math.max(1.7, Math.min(2.2, w));
  }
  function onRoad(x, y, rd) {
    if (rd < roadHalf(x, y)) return true;
    return rd < 4.6 && twoRoads(x, y); // Kreuzung: beide Wege liegen in Reichweite
  }
  // Kreuzung: liegen zwei verschiedene Wege in Reichweite, wird der Gras-Splitter zwischen ihnen gepflastert.
  const JUNC_R2 = 21.16; // 4.6 Kacheln (breitere Wege)
  function twoRoads(x, y) {
    const l = RI.get((x >> 6) + (y >> 6) * 1000); if (!l) return false;
    let bd = 9801, bid = -1;
    for (let i = 0; i < l.length; i++) { const d = segDist2(l[i], x, y); if (d < bd) { bd = d; bid = l[i][4]; } }
    if (bd > JUNC_R2) return false;
    let d2 = 9801;
    for (let i = 0; i < l.length; i++) { const s = l[i]; if (s[4] === bid) continue; const d = segDist2(s, x, y); if (d < d2) d2 = d; }
    return d2 < JUNC_R2;
  }
  const WW = SW.CFG.W, HH = SW.CFG.H, K = CEN[16] || [0, 0], LK = CEN[4] || [0, 0]; // K = Karst Spires, LK = Seemitte

  // Karst: sechs schmale Berge, Lage relativ zur Mitte K. Plateau (p = Anteil), Treppe auf der Südseite. Dorf Berg 1 (Mitte), Tempel Berg 2 (Ost), Windturm Berg 3 (West), Wolkenturm Berg 4 (Nord), Berg 5 (Süd), Berg 6 (fern im Osten).
  const MT = [[-40, 0, 18, 34, .36], [50, 0, 22, 66, .09], [-150, 0, 20, 32, .36], [-40, -110, 22, 30, .36], [-40, 110, 22, 30, .36], [150, 0, 20, 34, .36]].map(a => ({ x: K[0] + a[0], y: K[1] + a[1], rx: a[2], ry: a[3], p: a[4] }));
  const BR = [[-39, 49, -2, -1], [-149, -41, -2, -1], [-41, -40, -109, -3], [-41, -40, 3, 109], [51, 149, -2, -1]].map(b => [K[0] + b[0], K[0] + b[1], K[1] + b[2], K[1] + b[3]]); // Brücken (x0, x1, y0, y1): Dorf-Ost, Dorf-West, Dorf-Nord, Dorf-Süd, Tempel-Ost
  function mtn(x, y) { // 0 Boden, 1 Fels, 2 Treppe, 3 Dorf-Plateau (Gras), 4 Plateau (Stein)
    for (let i = 0; i < MT.length; i++) {
      const m = MT[i], dx = x - m.x, dy = y - m.y, e = (dx / m.rx) * (dx / m.rx) + (dy / m.ry) * (dy / m.ry);
      if (e > 1.08) continue;
      if (e < m.p) return i ? 4 : 3;
      if (Math.abs(dx) < 2 && dy > 0) return 2;
      if (e < 1) return 1;
    }
    return 0;
  }
  function biome(reg, x, y, m) {
    if (reg === 16) {
      const k = mtn(x, y);
      if (k < 3 && BR.some(b => x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3])) return T.BRIDGE;
      if (k) return k === 1 ? T.ROCK : k === 2 ? T.STAIR : k === 3 ? T.GRASS : T.STONE;
    }
    const d = Math.hypot(x - m[0], y - m[1]), f = fbm(x, y, 50 + reg);
    if (d < 5) return T.STONE; // Plattform um den Schrein (klein)
    if (reg === 12) return d > 22 && f > .64 ? T.ROCK : T.SNOW;
    if (reg === 13) return d > 28 && f > .7 ? T.ROCK : d > 22 && f > .62 ? T.LAVA : T.ASH;
    if (reg === 14) { const o = Math.hypot(x - m[0] - 22, y - m[1]); return o < 8 ? T.WATER : o < 11 ? T.GRASS : d > 30 && f > .75 ? T.ROCK : T.DUNE; } // Oase
    if (reg === 15) return f > .62 ? T.SAND : T.GRASS; // Sun Coast
    if (reg === 17) return f > .72 ? T.FOREST : T.GRASS; // Sakura Grove
    if (reg === 18) return Math.abs(x - m[0]) < 24 && Math.abs(y - m[1]) < 17 ? T.STONE : d > 40 && f > .68 ? T.ROCK : T.GRASS; // Verlassene Festung: Steinhof
    if (reg === 19) return d < 18 ? T.STONE : d > 42 && f > .62 ? T.ROCK : f > .58 ? T.FOREST : T.GRASS; // Phase 25: Flüsterklamm
    if (reg === 20) return d < 26 ? T.STONE : d > 320 && f > .72 ? T.SNOW : f > .57 ? T.ROCK : f < .34 ? T.FOREST : T.GRASS; // Drachenwall: Felsgrat und Hochland
    if (reg === 21) return d < 18 ? T.STONE : f > .54 ? T.FOREST : f > .43 ? T.DIRT : T.GRASS; // Tal der Geister: dichter, verwunschener Wald
    if (reg === 22) return d < 18 ? T.STONE : d > 85 && f > .64 ? T.ROCK : T.SNOW; // Frostwall: kalte Nordhaenge
    if (reg === 23) return d < 16 ? T.STONE : f > .69 ? T.ROCK : f < .30 ? T.FOREST : T.GRASS; // Wolkensteppe: offene Hochlandebenen
    if (reg === 24) return d < 16 ? T.STONE : f > .52 ? T.FOREST : f > .35 ? T.BAMBOO : T.GRASS; // Jadehochland: dichter Jade-Wald
    if (reg === 25) return d < 16 ? T.STONE : f > .62 ? T.BAMBOO : f > .43 ? T.FOREST : T.GRASS; // Verdant Basin: bewaldetes, gruenes Hochland
    if (reg === 26) return d < 16 ? T.STONE : f > .66 ? T.BAMBOO : f > .50 ? T.GRASS : T.SAND; // Sunset Reach: Sandbucht mit Bambus hinter dem Strand
    if (reg === 27) return d < 16 ? T.STONE : d > 300 && f > .72 ? T.ROCK : f > .58 ? T.FOREST : f > .42 ? T.DIRT : T.GRASS; // Amber Downs: goldene Huegel mit Feldern und Waldstuecken
    if (reg === 28) return d < 16 ? T.STONE : d > 320 && f > .78 ? T.ROCK : f > .68 ? T.FOREST : f > .48 ? T.GRASS : T.DIRT; // Petalfall Terrace: Bluetenwiese ueber dem Sakura-Wald
    if (reg === 29) return d < 16 ? T.STONE : d > 280 && f > .66 ? T.SNOW : f > .60 ? T.ROCK : f > .46 ? T.FOREST : T.GRASS; // Tidefall Cove: kalte Bucht unter dem Frostwall
    if (reg === 30) return d < 16 ? T.STONE : d > 300 && f > .72 ? T.ROCK : f > .58 ? T.SAND : f > .40 ? T.GRASS : T.SAND; // Saltwind Shore: flache Sandbucht mit Grassstreifen
    if (reg === 31) return d < 16 ? T.STONE : d > 320 && f > .74 ? T.ROCK : f > .60 ? T.SAND : f > .44 ? T.GRASS : T.DIRT; // Emberfall Coast: warme Sand- und Lehmkueste
    return T.GRASS; // 16 Karst
  }
  // Gelände einer Landkachel je Region (procedural)
  function ground(reg, x, y, rd) {
    if (reg >= 12) return biome(reg, x, y, CEN[reg]);
    const m = CEN[reg] || [x, y], dx = x - m[0], dy = y - m[1], d2 = dx * dx + dy * dy;
    if (reg >= 9) {
      if (reg === 9) return d2 < 25 ? T.STONE : T.FOREST;
      if (d2 < (reg === 10 ? 49 : 25)) return T.STONE; // Plattform um den Schrein
      if (reg === 11) { const f = fbm(x, y, 41); return d2 > 169 && f > .66 ? T.WATER : f > .6 ? T.SAND : T.GRASS; } // Tümpel mit Sandrand
      return T.GRASS;
    }
    if (reg === 2 && d2 < 64) return T.STONE;
    if (reg === 6 && Math.abs(dx) < 12 && Math.abs(dy) < 9) return T.STONE;
    if (reg === 8 && d2 < 2500) return T.CAVE;
    if (reg === 7 && Math.abs(dx) < 21 && Math.abs(dy) < 15) return T.DIRT;
    if (reg === 3 && Math.abs(x - CAMP[0]) < 21 && Math.abs(y - CAMP[1]) < 15) return T.DIRT;
    if (reg === 0 && Math.abs(dx) < 7 && Math.abs(dy) < 7) return T.DIRT;
    if (ROCKY[reg] < 1 && Math.hypot(dx, dy) > 45 && rd > 3 && fbm(x, y, 5) > ROCKY[reg]) return T.ROCK;
    if (reg === 1) return T.BAMBOO;
    if (reg === 3) return T.FOREST;
    if (reg === 7 && fbm(x, y, 8) > .6) return T.DIRT;
    return T.GRASS;
  }
  function terrain(x, y) {
    if (x < 0 || y < 0 || x >= WW || y >= HH) return T.SEA;
    const wx = warpX(x, y), wy = warpY(x, y);
    let c = code(wx, wy);
    if (!c) { // Lücke zwischen zwei Landsegmenten: kein Meer im Wald, sondern Land.
      const D = 24, l = code(wx - D, wy), r = code(wx + D, wy), u = code(wx, wy - D), d = code(wx, wy + D);
      if (l && r && u && d && l < 128 && r < 128 && u < 128 && d < 128) c = r;
      else return T.SEA; // offenes Meer: schwarz, nicht betretbar
    }
    const baseReg = (c & 127) - 1, rd = lineDist(RI, wx, wy), road = onRoad(wx, wy, rd) && !nearSolid(x, y, 1); // Weg endet vor Gebäuden
    if (c > 127) return road ? T.BRIDGE : code(wx + 7, wy) > 127 && code(wx - 7, wy) > 127 && code(wx, wy + 7) > 127 && code(wx, wy - 7) > 127 ? T.DEEP : T.WATER; // See
    if (lineDist(VI, wx, wy) < 3.4) return road ? T.BRIDGE : T.WATER; // Fluss (breiter), Brücke wo ein Weg kreuzt
    const reg = blendRegion(baseReg, wx, wy, x, y);
    if (road && !(reg === 16 && mtn(x, y))) return T.PATH; // Karst-Berge gehen vor Wegen
    let g = ground(reg, x, y, rd);
    if (g === T.ROCK && baseReg >= 17 && nearBorder(wx, wy, baseReg)) g = T.GRASS; // keine Felswand an Regionsgrenzen: Landverbindung
    if (g === T.GRASS || g === T.FOREST || g === T.BAMBOO || g === T.DIRT) { // Sandsaum an Küste und Ufer
      const a = code(wx + 3, wy), b = code(wx - 3, wy), d = code(wx, wy + 3), e = code(wx, wy - 3);
      if (!a || !b || !d || !e || a > 127 || b > 127 || d > 127 || e > 127) return T.SAND;
    }
    return g;
  }

  // ---------- Strukturen ----------
  const S = [], B = new Map(), bk = (bx, by) => bx + by * 1000;
  function roomFurnishings(s) {
    const items = [], put = (kind, x, y, w, h, solid) => items.push({ kind, x, y, w, h, solid: !!solid });
    const ISC = (SW.SCALE && SW.SCALE.interior) || {}, margin = ISC.wallMargin || .18, lane = ISC.doorLane || 1.35;
    const clampItems = arr => {
      for (const it of arr) {
        it.x = Math.max(margin, Math.min(s.w - margin - it.w, it.x));
        it.y = Math.max(margin, Math.min(s.h - margin - it.h, it.y));
        // Solide Moebel duerfen nie in den Tuerflucht-Korridor ragen; sonst blockieren
        // sie den Eingang, obwohl die Wandkollision offen ist.
        if (it.solid) {
          const x0 = (s.d0 == null ? s.w / 2 - .5 : s.d0) - .35, x1 = (s.d1 == null ? s.w / 2 : s.d1 + 1) + .35;
          const inLane = it.x + it.w > x0 && it.x < x1 && it.y + it.h > s.h - lane;
          if (inLane) it.y = Math.max(margin, Math.min(it.y, s.h - lane - it.h - .02));
        }
      }
      return arr;
    };
    const center = s.w / 2, small = s.w <= 4 || s.h <= 4;
    if (small) {
      put('rug', center - .45, s.h - 1.85, .9, .34, false);
      put('scroll', center - .72, .05, 1.44, .54, false);
      put('bedroll', 1.12, 1.15, .68, .52, true);
      put('pot', Math.max(2.12, s.w - 1.72), 1.18, .46, .48, true);
      put('crate', 1.12, s.h - 1.82, .48, .48, true);
      put('lantern', s.w - .92, .08, .42, .62, false);
      return clampItems(items);
    }
    if (s.type === 'cave') { // Höhle: Schlafmatte, Vorräte, Laternen an der Rückwand (kein Teppich auf dem Felsboden)
      put('lantern', 1.0, .08, .42, .62, false); put('lantern', s.w - 1.42, .08, .42, .62, false);
      put('bedroll', 1.12, 1.15, .68, .52, true);
      put('crate', s.w - 1.7, 1.2, .56, .56, true);
      put('barrel', s.w - 1.9, s.h - 1.9, .64, .68, true);
      put('pot', 1.2, s.h - 1.8, .46, .48, true);
      return clampItems(items);
    }
    if (s.type === 'shrine') {
      put('runner', center - 1.05, s.h / 2 + .05, 2.1, 1.25, false);
      put('scroll', center - .95, .04, 1.9, .62, false);
      put('altar', 1.35, 1.08, 1.8, .9, true);
      put('incense', s.w - 2.05, 1.16, .64, .62, true);
      put('offering', 1.35, s.h - 1.88, 1.0, .64, true);
      put('cabinet', s.w - 2.0, s.h - 1.92, .72, .7, true);
      put('lantern', center - .3, .08, .6, .7, false);
      return clampItems(items);
    }
    if (s.type === 'hall') {
      put('runner', center - 1.35, s.h / 2 + .1, 2.7, 1.35, false);
      put('painting', center - 1.05, .04, 2.1, .66, false);
      put('table', 1.45, 1.3, 2.15, .95, true);
      put('bench', 1.55, 2.45, 1.95, .48, true);
      put('cabinet', s.w - 2.15, 1.35, .85, .82, true);
      put('barrel', s.w - 2.0, s.h - 1.95, .66, .7, true);
      put('window', .42, .1, .66, .5, false);
      put('lantern', s.w - 1.05, .08, .54, .7, false);
      return clampItems(items);
    }
    // Standard houses: a clear central aisle stays open from the door to the back wall.
    put('rug', center - .86, s.h / 2 - .35, 1.72, .9, false);
    put('painting', center - .78, .04, 1.56, .58, false);
    put('window', .42, .08, .58, .48, false);
    put('lantern', s.w - 1.02, .08, .54, .66, false);
    put('bed', 1.08, 1.12, 1.48, .86, true);
    put('table', s.w - 1.98, 1.18, .84, .82, true);
    // Barrel and cupboard sit against the side walls. Before they reached into the
    // lower door lane: the player was caught at the flank right after the doorway.
    put('barrel', .22, s.h - 1.94, .64, .68, true);
    put(s.v > .5 ? 'crate' : 'cabinet', s.w - 1.66, s.h - 1.92, .68, .68, true);
    return clampItems(items);
  }
  // Systematische Innenraum-Pruefung: jedes Moebelstueck muss innerhalb der Waende
  // stehen, einen Mindestabstand zur Wand halten und darf den Tuerkorridor nicht
  // blockieren. Liefert eine Liste konkreter Verstoesse (leer = sauber).
  function interiorAudit(list) {
    const ISC = (SW.SCALE && SW.SCALE.interior) || {}, margin = ISC.wallMargin || .18, lane = ISC.doorLane || 1.35;
    const deco = { rug: 1, runner: 1, painting: 1, scroll: 1, window: 1 };
    const issues = [], rooms = list || S;
    for (const s of rooms) {
      if (!s || !Array.isArray(s.roomItems)) continue;
      const id = s.type + '@' + s.x + ',' + s.y;
      if (!(s.w > margin * 2 + .5 && s.h > margin * 2 + .5)) issues.push({ id, issue: 'room-too-small', w: s.w, h: s.h });
      for (const it of s.roomItems) {
        if (!(it.w > 0 && it.h > 0)) { issues.push({ id, issue: 'zero-size', item: it }); continue; }
        if (deco[it.kind]) continue;
        if (it.x < margin - .001 || it.y < margin - .001 || it.x + it.w > s.w - margin + .001 || it.y + it.h > s.h - margin + .001)
          issues.push({ id, issue: 'outside-walls', item: it.kind });
        if (it.solid) {
          const x0 = (s.d0 == null ? s.w / 2 - .5 : s.d0) - .35, x1 = (s.d1 == null ? s.w / 2 : s.d1 + 1) + .35;
          if (it.x + it.w > x0 && it.x < x1 && it.y + it.h > s.h - lane + .01) issues.push({ id, issue: 'blocks-door', item: it.kind });
        }
      }
    }
    return issues;
  }
  let DUNGEON_GATE = null; // 0.99.36: sichtbarer Eingang zum Dungeon (Phase 8)
  function add(type, x, y, w, hh, solid, keep) {
    if (type === 'tent' || type === 'cave') {
      // Das gesamte Zelt-Footprint muss auf begehbarem Land liegen; Felswände sind ausgeschlossen.
      const clear = (ax, ay) => {
        for (let yy = Math.floor(ay); yy < Math.ceil(ay + hh); yy++) {
          for (let xx = Math.floor(ax); xx < Math.ceil(ax + w); xx++) if (!land(xx, yy)) return false;
        }
        return !S.some(q => q.solid && ax < q.x + q.w && ax + w > q.x && ay < q.y + q.h && ay + hh > q.y);
      };
      if (!clear(x, y)) {
        let found = null;
        for (let r = 2; r <= 48 && !found; r += 2) for (let a = 0; a < 24 && !found; a++) {
          const ang = a / 24 * Math.PI * 2, ax = Math.round(x + Math.cos(ang) * r), ay = Math.round(y + Math.sin(ang) * r);
          if (clear(ax, ay)) found = [ax, ay];
        }
        if (found) { x = found[0]; y = found[1]; }
        else return null; // Kein gültiger Platz: Zelt überspringen, nicht in einer Felswand erzeugen.
      }
    }
    const s = { type, x, y, w, h: hh, solid: solid !== false, v: h(x, y, 9) };
    if (s.solid && w >= 4 && hh >= 3 && (type === 'house' || type === 'hall' || type === 'hut' || type === 'shrine' || type === 'cave')) {
      s.door = true; s.d0 = Math.floor((w - 1) / 2); s.d1 = Math.floor(w / 2);
      s.roomItems = roomFurnishings(s); // Interior props are only active while this room is occupied.
    }
    // Deko-Hütten bleiben draußen (winzige Flächen im Sprite-Mix); nur der Dorfbau setzt Hütten.
    if (type === 'hut' && keep !== true) return s;
    S.push(s); return s;
  }
  function land(x, y) { const t = terrain(x, y); return t !== T.WATER && t !== T.DEEP && t !== T.ROCK && t !== T.WALL && t !== T.LAVA && t !== T.BRIDGE && t !== T.SEA; }
  function onLand(x, y, w, hh, dx, dy) {
    for (let i = 0; i < 40; i++) {
      if (land(x, y) && land(x + w, y) && land(x, y + hh) && land(x + w, y + hh)) break;
      x += dx; y += dy;
    }
    return [Math.round(x), Math.round(y)];
  }
  const POI = [];
  function build() {
    const [vx, vy] = CEN[0];                       // Hinode Village
    // 0.99.63 (Phase 7): organisch gewachsene Dorfstelle statt gleicher Reihen.
    // Feste, unregelmaessige Offsets und verschiedene Hausgroessen; die Anzahl
    // bleibt gleich (8 Haeuser), damit NPC-Wohnsitze und Dorfstufen erhalten bleiben.
    [[-21,-12,6,5],[-11,-9,7,5],[5,-13,6,6],[15,-8,5,5],[-23,5,5,5],[-9,7,7,5],[7,3,6,5],[16,8,6,6]]
      .forEach(o => add('house', vx + o[0], vy + o[1], o[2], o[3]).grp = 'hinode');
    const [bx, by] = CEN[1];                       // Bamboo Forest: verlassene Hütten
    [[-25,-12],[18,8],[-30,10]].forEach(o => add('hut', bx + o[0], by + o[1], 4, 4));
    const [sx, sy] = CEN[2];                       // Mountain Shrine
    add('shrine', sx + 5, sy - 12, 10, 6);
    [[-3, 18],[3, 18],[-3, 27],[3, 27]].forEach(o => add('toriipost', sx + o[0], sy + o[1], 1, 1));
    add('lintel', sx - 3, sy + 18, 7, 1, false); add('lintel', sx - 3, sy + 27, 7, 1, false);
    add('hut', CEN[3][0] - 20, CEN[3][1] + 15, 4, 4); // Einsiedlerhütte (Western Woods)
    // Fischerhütten am See: erste bei den Fischern (Schrein/NPC), die anderen am Ufer
    const shore = a => { const co = Math.cos(a), si = Math.sin(a); let r = 0; while (r < 700 && code(LK[0] + co * r, LK[1] + si * r) > 127) r += 4; return r + 6; };
    [[100, 1], [200, -1], [300, 1]].forEach((a, i) => {
      const ang = a[0] * Math.PI / 180 * 1.1 + i, r = shore(ang);
      const p = onLand(i ? LK[0] + Math.cos(ang) * r : LK[0] - 90, i ? LK[1] + Math.sin(ang) * r : LK[1] + 246, 4, 3, Math.cos(ang) * 2, Math.sin(ang) * 2);
      add('hut', p[0], p[1], 4, 3);
      if (i === 0) POI.push({ id: 'fishers', x: p[0], y: p[1] });
    });
    // 0.70.2: Miniatur-Aussichtsturm entfernt; der Aussichtspunkt bleibt als POI.
    const [rx, ry] = CEN[6];                       // Forgotten Ruins
    for (let dx = -12; dx <= 12; dx++) for (let dy = -9; dy <= 9; dy++) {
      if (Math.abs(dx) !== 12 && Math.abs(dy) !== 9) continue;
      if (Math.abs(dx) <= 2 || Math.abs(dy) <= 2) continue;
      if (h(rx + dx, ry + dy, 41) > .4) add('ruinwall', rx + dx, ry + dy, 1, 1);
    }
    [[-35,-20],[28,15],[-30,22]].forEach(o => add('ruinhouse', rx + o[0], ry + o[1], 5, 4));
    const [cx, cy] = CAMP;                         // Bandit Camp (Western Woods)
    add('palisade', cx - 21, cy - 15, 19, 1); add('palisade', cx + 3, cy - 15, 19, 1);
    add('palisade', cx - 21, cy + 15, 19, 1); add('palisade', cx + 3, cy + 15, 19, 1);
    add('palisade', cx - 21, cy - 14, 1, 11); add('palisade', cx - 21, cy + 4, 1, 11);
    add('palisade', cx + 21, cy - 14, 1, 11); add('palisade', cx + 21, cy + 4, 1, 11);
    [[-23,-17],[22,-17],[-23,15],[22,15]].forEach(o => add('tower', cx + o[0], cy + o[1], 2, 2));
    add('hall', cx + 7, cy - 12, 9, 6);
    [[-17,-10],[-9,-10],[7,6],[13,6]].forEach(o => add('tent', cx + o[0], cy + o[1], 4, 3));
    add('tent', cx - 17, cy + 6, 4, 3);
    add('cage', cx - 10, cy + 8, 2, 2); add('cage', cx - 7, cy + 8, 2, 2);
    const [kx, ky] = CEN[8];                       // Hollow Caves: Höhlentempel
    add('shrine', kx + 5, ky - 14, 10, 6);
    const cave = add('cave', kx + 18, ky - 12, 5, 5); // Höhle: betretbar über die Tür unten, Innenraum wie ein Haus; Truhe innen setzt inventory.js
    [[-8,-8],[8,8],[-8,8],[8,-8]].forEach(o => add('pillar', kx + o[0], ky + o[1], 1, 1));
    [[-12, -13, 6, 5], [2, -10, 5, 5], [-11, 2, 7, 5], [3, 3, 6, 5]].forEach(o => add('house', K[0] - 40 + o[0], K[1] + o[1], o[2], o[3]).grp = 'peak'); // Bergdorf (Berg 1), unregelmaessig
    add('shrine', K[0] + 45, K[1] - 11, 10, 6); // Tempel (Berg 2)
    add('shrine', K[0] - 155, K[1] - 10, 10, 6); // Windturm-Schrein (Berg 3)
    add('tower', K[0] - 46, K[1] - 124, 2, 2); add('hut', K[0] - 34, K[1] - 122, 4, 4); // Wolkenturm (Berg 4)
    add('tower', K[0] - 41, K[1] + 105, 2, 2); add('tower', K[0] + 149, K[1] - 3, 2, 2); // Berg 5 (Süd), Berg 6 (fern im Osten)
    if (CEN[17]) { const [ax, ay] = CEN[17]; add('shrine', ax + 5, ay - 12, 10, 6); add('hut', ax - 26, ay + 10, 4, 4, true, true).grp = 'sakura'; add('hut', ax + 30, ay + 14, 4, 4, true, true).grp = 'sakura'; } // Sakura Grove: Schrein, Gärtnerhütte, Rasthütte
    { // 0.17.0 Phase 16: Sakura-Stadt (Edo-Stil), Hauptstraße West-Ost, 2 Hausreihen + Kaufmannshalle. Gruppe sakuratown (village.js nutzt Gruppen-IDs, kein Index).
      // 0.99.63: Die beiden Reihen sind leicht versetzt und unterschiedlich tief, damit das Dorf nicht wie ein Raster wirkt.
      const upY = [1474, 1480, 1472, 1477, 1471, 1478], dnY = [1506, 1501, 1510, 1504, 1508, 1502];
      for (let i = 0; i < 6; i++) { add('house', 4098 + 13 * i + (i % 2), upY[i], 6, 5).grp = 'sakuratown'; add('house', 4107 + 13 * i - (i % 2), dnY[i], 6, 5).grp = 'sakuratown'; }
      add('hall', 4192, 1476, 12, 7);
    }
    if (CEN[19]) { // Phase 25: Pilot-Region – Lager und Dungeon
      const [mx,my]=CEN[19], cx=mx-150, cy=my+70, dx=mx+145, dy=my-55;
      add('palisade',cx-22,cy-15,19,1); add('palisade',cx+4,cy-15,19,1); add('palisade',cx-22,cy+15,19,1); add('palisade',cx+4,cy+15,19,1);
      add('palisade',cx-22,cy-14,1,11); add('palisade',cx+22,cy-14,1,11);
      [[-24,-17],[23,-17],[-24,15],[23,15]].forEach(o=>add('tower',cx+o[0],cy+o[1],2,2));
      add('hall',cx+6,cy-11,10,6); [[-15,-9],[-7,-9],[8,6]].forEach(o=>add('tent',cx+o[0],cy+o[1],4,3)); add('cage',cx-7,cy+8,2,2);
      for(let ox=-20;ox<=20;ox++) for(let oy=-14;oy<=14;oy++) if((Math.abs(ox)===20||Math.abs(oy)===14)&&!(oy===14&&Math.abs(ox)<=3)) add('ruinwall',dx+ox,dy+oy,1,1);
    }
    if (CEN[18]) { // 0.16.0 Phase 14: Verlassene Festung (Region 18): Ruinenmauer mit Südtor und Lücken, 4 Türme, Bergfried (begehbar). Kein 'hut'/'house' hier (village.js zählt Hütten/Häuser per Index).
      const [fx, fy] = CEN[18];
      for (let dx = -24; dx <= 24; dx++) for (let dy = -17; dy <= 17; dy++) {
        if (Math.abs(dx) !== 24 && Math.abs(dy) !== 17) continue;
        if (dy === 17 && Math.abs(dx) <= 3) continue; // Südtor
        if (h(fx + dx, fy + dy, 61) > .3) add('ruinwall', fx + dx, fy + dy, 1, 1);
      }
      [[-27, -20], [26, -20], [-27, 18], [26, 18]].forEach(o => add('tower', fx + o[0], fy + o[1], 2, 2));
      add('hall', fx - 7, fy - 14, 14, 8);
    }
    if (CEN[25]) { // 0.32.0: Gezeitentempel im geschlossenen Becken zwischen Sun Coast und Abandoned Fortress.
      const tx = 3150, ty = 2632;
      add('shrine', tx, ty, 18, 12);
      add('toriipost', tx + 5, ty + 14, 1, 1, false);
      add('toriipost', tx + 12, ty + 14, 1, 1, false);
      add('lintel', tx + 5, ty + 14, 8, 1, false);
    }
    if (CEN[26]) { // 0.77.0: Fischerdorf an der Abendrot-Kueste, direkt an der Strasse zur Fluesterklamm
      const vx = 5940, vy = 2540;
      [[-13, -8, 6, 5], [-2, -6, 7, 5], [10, -9, 6, 5], [-14, 3, 5, 5], [-2, 4, 6, 5], [12, 2, 7, 5]]
        .forEach(o => add('house', vx + o[0], vy + o[1], o[2], o[3]).grp = 'sunsetvillage');
      add('hall', vx + 4, vy - 16, 10, 6).grp = 'sunsetvillage';
      add('hut', vx - 24, vy + 12, 4, 4).grp = 'sunsetvillage'; // Netzhaus am Strand
      add('hut', vx + 26, vy + 6, 4, 4).grp = 'sunsetvillage';
      POI.push({ id: 'sunsetvillage', x: vx + 3, y: vy + 2 });
    }
    if (CEN[27]) { // 0.77.0: Weiler auf den Bernstein-Huegeln, an der Strasse zum Tal der Geister
      const vx = 5100, vy = 4440;
      [[-12, -8, 6, 5], [-1, -6, 5, 5], [11, -8, 7, 5], [-13, 3, 7, 5], [0, 4, 6, 5], [12, 3, 5, 5]]
        .forEach(o => add('house', vx + o[0], vy + o[1], o[2], o[3]).grp = 'ambervillage');
      add('hall', vx - 4, vy + 11, 10, 6).grp = 'ambervillage';
      POI.push({ id: 'ambervillage', x: vx + 3, y: vy + 2 });
    }
    { const [gx, gy] = CEN[10]; add('hall', gx - 9, gy - 19, 14, 8); [[-6, -1], [-2, -1], [6, -1]].forEach(o => add('dummy', gx + o[0], gy + o[1], 1, 1)); } // 0.14.0 Meistertempel + Trainingsplatz (Steingarten)
    { // 0.99.55: Dungeon-Eingang als verfallenes Heiligtum ausserhalb des Dorfes.
      // Nordhuegel vor Hinode: kein Haus, keine Strasse, kein NPC-Weg. Der Vorplatz
      // wird von Baeumen/Felsen freigehalten; Tor, Ruine und Laternen bilden den Ort.
      const gx = Math.round(CEN[0][0]), gy = Math.round(CEN[0][1]) - 24;
      clearRect(gx + .5, gy - 2, 8);
      add('dungeon_gate', gx - 2, gy - 1, 5, 2, false);       // sichtbarer Steinbogen, begehbar
      add('ruinhouse', gx - 3, gy - 8, 7, 5);                 // verfallenes Heiligtum dahinter
      add('ruinwall', gx - 5, gy - 4, 1, 1); add('ruinwall', gx + 5, gy - 4, 1, 1);
      add('pillar', gx - 4, gy - 1, 1, 1); add('pillar', gx + 4, gy - 1, 1, 1);
      add('toriipost', gx - 4, gy + 2, 1, 1, false); add('toriipost', gx + 4, gy + 2, 1, 1, false);
      add('lintel', gx - 4, gy + 2, 9, 1, false);
      DUNGEON_GATE = { x: gx + .5, y: gy + 1.2 };
      POI.push({ id: 'dungeongate', x: gx + .5, y: gy + 1.2 });
    }
    // Index
    S.forEach(indexStructure);
    const fl = SEG[0] && SEG[0].rivers[1] ? SEG[0].rivers[1][0] : LK; // Wasserfall: Quelle des Ostflusses
    POI.push({ id: 'village', x: vx, y: vy }, { id: 'huts', x: bx - 23, y: by - 10 }, { id: 'shrine', x: sx + 10, y: sy - 8 },
      { id: 'hermit', x: CEN[3][0] - 18, y: CEN[3][1] + 17 }, { id: 'lake', x: LK[0], y: LK[1] }, { id: 'lookout', x: CEN[5][0] + 7, y: CEN[5][1] - 7 },
      { id: 'falls', x: fl[0], y: fl[1] }, { id: 'ruins', x: rx, y: ry }, { id: 'camp', x: cx, y: cy }, { id: 'cave', x: (cave ? cave.x + cave.w / 2 : kx + 10), y: (cave ? cave.y + cave.h / 2 : ky - 11) }, // Marker sitzt auf der Höhle, nicht daneben
      { id: 'grove', x: CEN[9][0], y: CEN[9][1] }, { id: 'garden', x: CEN[10][0], y: CEN[10][1] }, { id: 'marsh', x: CEN[11][0], y: CEN[11][1] },
      { id: 'frost', x: CEN[12][0], y: CEN[12][1] }, { id: 'ember', x: CEN[13][0], y: CEN[13][1] }, { id: 'dunes', x: CEN[14][0], y: CEN[14][1] }, { id: 'coast', x: CEN[15][0], y: CEN[15][1] },
      { id: 'karst', x: K[0], y: K[1] }, { id: 'peakvillage', x: K[0] - 40, y: K[1] }, { id: 'temple', x: K[0] + 50, y: K[1] - 5 }, { id: 'windspire', x: K[0] - 150, y: K[1] }, { id: 'cloudspire', x: K[0] - 40, y: K[1] - 110 });
    if (CEN[17]) POI.push({ id: 'sakura', x: CEN[17][0], y: CEN[17][1] }, { id: 'sakuratown', x: 4170, y: 1491 });
    if (CEN[19]) POI.push({ id: 'mist', x: CEN[19][0], y: CEN[19][1] }, { id: 'pilotcamp', x: CEN[19][0]-150, y: CEN[19][1]+70 }, { id: 'pilotdungeon', x: CEN[19][0]+145, y: CEN[19][1]-55 });
    if (CEN[18]) POI.push({ id: 'fortress', x: CEN[18][0], y: CEN[18][1] });
    // Alte Wacht: kleiner Ruinenturm am Ende des Festungswegs (ersetzt die Dreiecksschleife)
    add('tower', 4298, 2492, 2, 2); add('ruinwall', 4291, 2504, 1, 1); add('ruinwall', 4305, 2504, 1, 1);
    POI.push({ id: 'fortruin', x: 4300, y: 2503 });
    if (CEN[20]) POI.push({ id: 'dragonwall', x: CEN[20][0], y: CEN[20][1] });
    if (CEN[21]) POI.push({ id: 'spiritvalley', x: CEN[21][0], y: CEN[21][1] });
    if (CEN[22]) POI.push({ id: 'frostwall', x: CEN[22][0], y: CEN[22][1] });
    if (CEN[23]) POI.push({ id: 'cloudsteppe', x: CEN[23][0], y: CEN[23][1] });
    if (CEN[24]) POI.push({ id: 'jadehighlands', x: CEN[24][0], y: CEN[24][1] });
    if (CEN[25]) POI.push({ id: 'gaptemple', x: 3159, y: 2653 });
  }

  // Dauerhafte Quest-Bauten. Werden aus dem Quest-Spielstand rekonstruiert.
  let questFence = false;
  function indexStructure(s) {
    for (let bx2 = Math.floor(s.x / 32); bx2 <= Math.floor((s.x + s.w - 1) / 32); bx2++)
      for (let by2 = Math.floor(s.y / 32); by2 <= Math.floor((s.y + s.h - 1) / 32); by2++) {
        const k = bk(bx2, by2); if (!B.has(k)) B.set(k, []); B.get(k).push(s);
      }
  }
  const PROJECT_STRUCTURES = Object.create(null);
  function addProjectStructure(id, type, x, y, w, hh) {
    if (typeof id !== 'string' || !id || !['hut', 'tower', 'fence'].includes(type)) return null;
    if (PROJECT_STRUCTURES[id]) return PROJECT_STRUCTURES[id];
    const existing = S.find(q => q.projectId === id);
    if (existing) { PROJECT_STRUCTURES[id] = existing; return existing; }
    const s = add(type, x, y, w, hh, false, true); // dekorativ: keine neue Kollision auf bestehenden Wegen
    if (!s) return null;
    s.projectId = id;
    PROJECT_STRUCTURES[id] = s;
    return s;
  }
  // Festes Gebaeude nach dem Weltaufbau einsetzen (Reisanlagen, 0.99.26).
  // Anders als addProjectStructure ist es solide: Land, freie Flaeche und kein
  // Weg davor werden geprueft, danach kommt der Grundriss in den Index.
  function addFixedStructure(type, x, y, w, hh) {
    x = Math.floor(x); y = Math.floor(y); w = Math.floor(w); hh = Math.floor(hh);
    if (!type || w < 1 || hh < 1) return null;
    for (let yy = y; yy < y + hh; yy++) for (let xx = x; xx < x + w; xx++) {
      if (xx < 1 || yy < 1 || xx >= WW - 1 || yy >= HH - 1) return null;
      if (!land(xx, yy) || terrainSolid(xx, yy)) return null;
      if (roadDist(xx, yy) < 2.5) return null;
    }
    for (const s of S) if (s.solid && x < s.x + s.w + 1 && x + w > s.x - 1 && y < s.y + s.h + 1 && y + hh > s.y - 1) return null;
    // keep=true: Hütten werden sonst nur als Deko zurueckgegeben und nicht in S
    // eingetragen. Ein Bauernhaus braucht Grundriss, Tuer und Kollision.
    const s = add(type, x, y, w, hh, true, true);
    if (!s) return null;
    indexStructure(s);
    return s;
  }
  function removeProjectStructure(id) {
    const s = PROJECT_STRUCTURES[id] || S.find(q => q.projectId === id);
    if (!s) return false;
    const i = S.indexOf(s);
    if (i >= 0) S.splice(i, 1);
    delete PROJECT_STRUCTURES[id];
    return true;
  }
  function buildVillageFence() {
    if (questFence) return;
    questFence = true;
    // Zwei sichtbare Zaunsegmente mit einer offenen Durchfahrt südlich des Dorfes.
    const y = CEN[0][1] + 13;
    const a = add('fence', CEN[0][0] - 25, y, 20, 1);
    const b = add('fence', CEN[0][0] + 5, y, 20, 1);
    indexStructure(a); indexStructure(b);
  }

  function structSolid(x, y) {
    const l = B.get(bk(x >> 5, y >> 5));
    if (!l) return false;
    for (let i = 0; i < l.length; i++) { const s = l[i]; if (s.solid && x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) {
      if (!s.door) return true;
      const dx = x - s.x, dy = y - s.y;
      if ((dx === 0 || dy === 0 || dx === s.w - 1 || dy === s.h - 1) && !(dy === s.h - 1 && dx >= s.d0 && dx <= s.d1)) return true;
    } }
    return false;
  }
  // Sichtbarer Gebäudekörper (deckt sich mit dem Sprite in render.js: Breite/Höhe, unten mittig).
  // Nur dieser Teil ist von außen solide; der übrige Grundriss ist begehbar (kein unsichtbarer Wandkasten).
  const ROOM_BODY_TOP = .62, ROOM_DOOR_DEPTH = .75;
  function roomBody(s) {
    const width = Math.min(s.w * .9, s.h * 1.18), height = Math.min(s.h * .94, s.w * .9);
    return { x0: s.x + s.w / 2 - width / 2 + .12, x1: s.x + s.w / 2 + width / 2 - .12,
             y0: s.y + s.h - height * ROOM_BODY_TOP, y1: s.y + s.h };
  }
  // Innenraum ist nur aktiv, wenn der Spieler ihn durch die Tür betreten hat (s.entered) und sicher drin steht.
  // 0.99.64: Baukasten-Gebaeude (Landmarken, Boss-Hallen) werden im 3D-Stil auf die
  // Grundflaeche des sichtbaren Modells skaliert (world3d.js: min((w-.5)/b.w,
  // (h-.5)/b.d)). Innenraum, Kollision und Innenraumbox folgen derselben Flaeche wie
  // das Mesh, statt ueber die sichtbare Aussenwand hinauszuragen.
  function bmodelRect(s) {
    if (!s || !s.btype || !SW.Buildings || typeof SW.Buildings.meta !== 'function') return null;
    const m = SW.Buildings.meta(s.btype);
    if (!m || !(m.w > 0) || !(m.d > 0)) return null;
    const k = Math.min((s.w - .5) / m.w, (s.h - .5) / m.d);
    if (!(k > 0) || !isFinite(k)) return null;
    const mw = m.w * k, md = m.d * k, cx = s.x + s.w / 2;
    const x0 = cx - mw / 2, y0 = s.y + s.h - md;
    return { x0: x0, x1: x0 + mw, y0: y0, y1: s.y + s.h, w: mw, d: md, k: k,
      doorW: Math.max(1, Math.min(s.w - 2, Math.round((m.doorW || 1) * k))) };
  }
  // Tuerbreite des Baukastenmodells schon beim Weltaufbau setzen, damit 2D-Tuerkanal
  // und 3D-Collider von Anfang an dieselbe Oeffnung nutzen.
  function syncBModelDoor(s) {
    const r = bmodelRect(s);
    if (!r) return;
    const d0 = Math.floor((s.w - r.doorW) / 2);
    s.d0 = d0; s.d1 = d0 + r.doorW - 1;
  }
  function roomInsideBox(s, x, y) {
    if (!!s && s.btype && in3D()) {
      const r = bmodelRect(s);
      if (r) return x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;
    }
    // Kleiner Rand als die Wandstaerke: sonst kippt `entered` schon, waehrend der Spieler noch
    // in der unteren Wandzone am Tuerrand steht -> dort ist er dann im Koerper eingesperrt.
    const m = ROOM_INSIDE_MARGIN;
    return !!s && !!s.door && x > s.x + m && x < s.x + s.w - m && y > s.y + m && y < s.y + s.h - m;
  }
  // Steht der Spieler im sichtbaren Gebaeudekoerper (nicht nur im Grundriss)?
  function roomInsideBody(s, x, y) { const b = roomBody(s); return x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1; }
  // 3D: das Modell deckt die ganze Grundflaeche (0,9 x 0,9 der Struktur), nicht nur den
  // unteren 2D-Koerper. Die Kollision muss derselben Flaeche folgen, sonst laeuft man im
  // 3D-Stil durch die hintere Hauswand. 0,45 je Seite = Wand + Pfosten des Modells.
  const in3D = () => !!(SW.World3D && SW.World3D.active && SW.World3D.active());
  function roomFootprint3D(s) {
    const br = bmodelRect(s);
    if (br) return br;
    const cx = s.x + s.w / 2, cz = s.y + s.h / 2, hx = s.w * .45, hz = s.h * .45;
    return { x0: cx - hx, x1: cx + hx, y0: cz - hz, y1: cz + hz };
  }
  // Grundflaeche eines Innenraums fuer NPC-/Deko-Platzierung: im 3D-Stil bei
  // Baukastenmodellen die sichtbare Modellflaeche, sonst die volle Struktur.
  function roomBounds(s) {
    if (!s) return null;
    if (in3D() && s.btype) { const r = bmodelRect(s); if (r) return { x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1 }; }
    return { x0: s.x, x1: s.x + s.w, y0: s.y, y1: s.y + s.h };
  }
  // Möbelrechteck in Weltkoordinaten; im 3D-Stil bei Baukastenmodellen genauso
  // auf die Modellflaeche abgebildet wie beim Zeichnen in world3d.js.
  function roomItemRect(s, it) {
    if (!s || !it) return null;
    const br = (in3D() && s.btype) ? bmodelRect(s) : null;
    if (!br) return { x: s.x + it.x, y: s.y + it.y, w: it.w, h: it.h };
    const sx = br.w / s.w, sz = br.d / s.h;
    return { x: br.x0 + it.x * sx, y: br.y0 + it.y * sz, w: it.w * sx, h: it.h * sz };
  }
  // Spieler steht im Türkanal (Schwelle): muss vor dem Gebäudesprite gezeichnet werden, sonst unsichtbar.
  function roomInDoorway(s, x, y) { return !!s.door && x >= s.x + s.d0 && x < s.x + s.d1 + 1 && y >= s.y + s.h - ROOM_ENTRY_MARGIN - ROOM_DOOR_DEPTH && y < s.y + s.h; }
  function roomInteriorActive(s, x, y) { return !!s && !!s.entered && roomInsideBox(s, x, y); }
  function trackRoom(s, x, y) {
    if (!s.door) return;
    if (!roomInsideBox(s, x, y)) { s.entered = false; return; }
    // Innenraum nur durch den Tuergang betreten, nicht seitlich am Haus vorbei.
    // Ausnahmen: steht der Spieler schon im Koerper (Laden/Teleport), tief im hinteren
    // Raumteil oder irgendwo im 3D-Grundriss (dort ist die ganze Flaeche solide, also
    // nur durch die Tuer erreichbar), damit er nach dem Laden nicht festsitzt.
    if (!s.entered && (roomInDoorway(s, x, y) || roomInsideBody(s, x, y) || (in3D() && roomInsideBox(s, x, y)))) s.entered = true;
  }
  function trackRooms(x, y) {
    for (let bx = Math.floor((x - 1) / 32); bx <= Math.floor((x + 1) / 32); bx++)
      for (let by = Math.floor((y - 1) / 32); by <= Math.floor((y + 1) / 32); by++) {
        const l = B.get(bk(bx, by)); if (!l) continue;
        for (let i = 0; i < l.length; i++) if (l[i].door) trackRoom(l[i], x, y);
      }
  }
  // Precise collision geometry for the player: thin wall strips match the visible interior frame.
  // Interior furniture is solid only while the player is safely inside the room.
  function structSolidAt(x, y) {
    const l = B.get(bk(Math.floor(x / 32), Math.floor(y / 32)));
    if (!l) return false;
    const player = SW.Player;
    for (let i = 0; i < l.length; i++) {
      const s = l[i];
      if (!s.solid || x < s.x || x >= s.x + s.w || y < s.y || y >= s.y + s.h) continue;
      // 3D: Zaeune sind niedrige Collide3D-Koerper (1,2 hoch) und damit ueberspringbar.
      // Die volle 2D-Kachelsperre bleibt nur fuer Pixel/Lite.
      if ((s.type === 'fence' || s.type === 'palisade') && in3D()) continue;
      if (!s.door) return true;
      const br = (in3D() && s.btype) ? bmodelRect(s) : null;
      if (br && (x < br.x0 || x >= br.x1 || y < br.y0 || y >= br.y1)) continue;
      if (!s.entered) { // Außenansicht: nur sichtbarer Körper, Türkanal bleibt frei
        if (in3D()) { // 3D-Modell: volle Grundflaeche, gleiche Tueroeffnung wie innen
          const fb = roomFootprint3D(s);
          if (x < fb.x0 || x >= fb.x1 || y < fb.y0 || y >= fb.y1) continue;
          const lane = x >= s.x + s.d0 && x < s.x + s.d1 + 1 && y >= s.y + s.h - ROOM_ENTRY_MARGIN - ROOM_DOOR_DEPTH;
          if (!lane) return true;
          continue;
        }
        const b = roomBody(s);
        if (x < b.x0 || x >= b.x1 || y < b.y0) continue;
        // Gleiche Tueroeffnung wie innen: unterschiedliche Raender liessen den Spieler am Tuerrand
        // beim Umschalten von innen nach aussen in der Wand haengen.
        const inChannel = x >= s.x + s.d0 && x < s.x + s.d1 + 1 && y >= s.y + s.h - ROOM_ENTRY_MARGIN - ROOM_DOOR_DEPTH;
        if (!inChannel) return true;
        continue;
      }
      const bx = br ? br.x0 : s.x, by = br ? br.y0 : s.y;
      const bw = br ? br.w : s.w, bh = br ? br.d : s.h;
      const dx = x - bx, dy = y - by, wall = ROOM_WALL_THICKNESS;
      const top = dy < wall, left = dx < wall, right = dx >= bw - wall, bottom = dy >= bh - wall;
      const dl = s.x + s.d0 - bx, dr = s.x + s.d1 + 1 - bx;
      const doorway = bottom && dx >= dl && dx < dr;
      if ((top || left || right || bottom) && !doorway) return true;
      if (player && roomInteriorActive(s, player.x, player.y) && Array.isArray(s.roomItems)) {
        for (let j = 0; j < s.roomItems.length; j++) {
          const item = s.roomItems[j];
          if (!item.solid) continue;
          const rr = roomItemRect(s, item);
          if (x >= rr.x && x < rr.x + rr.w && y >= rr.y && y < rr.y + rr.h) return true;
        }
      }
    }
    return false;
  }
  function nearSolid(x, y, m) {
    for (let bx = Math.floor((x - m) / 32); bx <= Math.floor((x + m) / 32); bx++)
      for (let by = Math.floor((y - m) / 32); by <= Math.floor((y + m) / 32); by++) {
        const l = B.get(bk(bx, by)); if (!l) continue;
        for (let i = 0; i < l.length; i++) { const s = l[i]; if (s.solid && s.type !== 'fence' && x >= s.x - m && x < s.x + s.w + m && y >= s.y - m && y < s.y + s.h + m) return true; }
      }
    return false;
  }
  function nearStruct(x, y, m) {
    for (let bx = Math.floor((x - m) / 32); bx <= Math.floor((x + m) / 32); bx++)
      for (let by = Math.floor((y - m) / 32); by <= Math.floor((y + m) / 32); by++) {
        const l = B.get(bk(bx, by)); if (!l) continue;
        for (let i = 0; i < l.length; i++) { const s = l[i]; if (x >= s.x - m && x < s.x + s.w + m && y >= s.y - m && y < s.y + s.h + m) return true; }
      }
    return false;
  }
  // Keine Objekte (Bäume, Felsen) rund um Orte: [Mitte x, Mitte y, Halbbreite, Halbhöhe]
  const ZONES = [[CEN[2][0], CEN[2][1], 20, 20], [CEN[8][0], CEN[8][1], 52, 52], [CEN[0][0], CEN[0][1], 26, 20], [CAMP[0], CAMP[1], 24, 18], [CEN[6][0], CEN[6][1], 15, 12]];
  for (let r = 9; r <= 25; r++) if (CEN[r]) ZONES.push([CEN[r][0], CEN[r][1], 10, 10]);
  if (CEN[17]) ZONES.push([4170, 1491, 80, 40]); // Sakura-Stadt: keine Bäume
  function objAt(x, y, t) {
    if (t !== T.GRASS && t !== T.FOREST && t !== T.BAMBOO && t !== T.CAVE && t !== T.SNOW && t !== T.ASH && t !== T.DUNE) return 0;
    const reg = terrainRegionAt(x, y);
    if (reg === 16 && mtn(x, y)) return 0;
    // Bambus-Teleportpunkt und Hauptweg zum Dorf freihalten; Bambus bleibt zusätzlich durchquerbar.
    if (reg === 1 && (Math.hypot(x - CEN[1][0], y - CEN[1][1]) < 30 || roadDist(x, y) < 7.5)) return 0;
    if (h(x, y, 77) >= (t === T.CAVE ? .06 : DENS[reg] === undefined ? .05 : DENS[reg])) return 0;
    for (let i = 0; i < ZONES.length; i++) { const z = ZONES[i]; if (Math.abs(x - z[0]) < z[2] && Math.abs(y - z[1]) < z[3] && t !== T.CAVE) return 0; }
    if (roadDist(x, y) < 6.4 || nearStruct(x, y, 1.5)) return 0;
    if (t === T.CAVE) return O.BOULDER;
    const r = h(x, y, 78);
    if (reg === 12) return r < .75 ? O.TREE : O.BOULDER;
    if (reg === 13 || reg === 14) return O.BOULDER;
    if (reg === 1) return O.BAMBOO;
    if (reg === 10) return r < .6 ? O.BOULDER : O.TREE;
    if (reg === 5 || reg === 8) return r < .55 ? O.BOULDER : O.TREE;
    if (reg === 6) return r < .35 ? O.BOULDER : O.TREE;
    return O.TREE;
  }

  // ---------- Chunk-Cache ----------
  const CS = 16, cache = new Map();
  function chunk(cx, cy) {
    const k = cx * 8192 + cy; let c = cache.get(k);
    if (c) return c;
    c = { t: new Uint8Array(256), o: new Uint8Array(256) };
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
      const x = cx * 16 + i, y = cy * 16 + j, t = terrain(x, y);
      c.t[j * 16 + i] = t; c.o[j * 16 + i] = objAt(x, y, t);
    }
    // Schmale Grasritzen zwischen zwei Wegen schliessen (Kreuzung wird gepflastert).
    const isP = v => v === T.PATH || v === T.BRIDGE;
    for (let pass = 0; pass < 4; pass++) {
      const src = c.t.slice();
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        const kk = j * 16 + i, v = src[kk];
        if (v === T.PATH || v === T.BRIDGE || v === T.SEA || v === T.WATER || v === T.DEEP || v === T.LAVA || v === T.ROCK || v === T.WALL || v === T.STAIR) continue;
        const x = cx * 16 + i, y = cy * 16 + j;
        const P = (xx, yy) => (xx >= cx * 16 && xx < cx * 16 + 16 && yy >= cy * 16 && yy < cy * 16 + 16) ? isP(src[(yy - cy * 16) * 16 + (xx - cx * 16)]) : isP(terrain(xx, yy));
        if (!((P(x - 1, y) && P(x + 1, y)) || (P(x, y - 1) && P(x, y + 1)))) continue;
        if (nearSolid(x, y, 1)) continue;
        c.t[kk] = T.PATH; c.o[kk] = objAt(x, y, T.PATH);
      }
    }
    cache.set(k, c);
    if (cache.size > 220) cache.delete(cache.keys().next().value);
    return c;
  }
  function t(x, y) { if (x < 0 || y < 0 || x >= WW || y >= HH) return T.SEA; return chunk(x >> 4, y >> 4).t[(y & 15) * 16 + (x & 15)]; }
  // Freihaltezonen fuer grosse Bauwerke (Pagoden, 0.99.26): Baeume und Felsen
  // wachsen nicht in den Grundriss hinein. Geprueft wird im Zugriff, nicht im
  // Chunk-Cache: die Tuerme werden erst nach dem Gelaende platziert.
  const CLEAR = [];
  function clearRect(cx, cy, half) {
    if (!(half > 0)) return;
    CLEAR.push([cx, cy, half]);
  }
  function cleared(x, y) {
    for (let i = 0; i < CLEAR.length; i++) {
      const c = CLEAR[i];
      if (Math.abs(x + .5 - c[0]) < c[2] && Math.abs(y + .5 - c[1]) < c[2]) return true;
    }
    return false;
  }
  function o(x, y) {
    if (x < 0 || y < 0 || x >= WW || y >= HH) return 0;
    if (CLEAR.length && cleared(x, y)) return 0;
    if (SW.Gather && SW.Gather.isDepleted && SW.Gather.isDepleted(x, y)) return 0;
    return chunk(x >> 4, y >> 4).o[(y & 15) * 16 + (x & 15)];
  }
  function gateOpenAt(x, y) {
    return !!(SW.Inscriptions && SW.Inscriptions.isGateOpened() &&
      Math.abs(x - SW.Inscriptions.gate.x) < 1.6 && Math.abs(y - SW.Inscriptions.gate.y) < .8);
  }
  function terrainSolid(x, y) {
    if (gateOpenAt(x, y)) return false;
    const tt = t(x, y);
    // Terrain collision only. Structure footprints are handled separately:
    // solidAt() must use precise sub-tile wall geometry, never the coarse tile AABB.
    // Fels (T.ROCK) ist begehbar: Berge werden im 3D-Stil erklommen (js/player.js, Klettern).
    return tt === T.WALL || tt === T.LAVA || tt === T.WATER || tt === T.DEEP || tt === T.SEA ||
      (o(x, y) !== 0 && o(x, y) !== O.BAMBOO) ||
      !!(SW.Inscriptions && SW.Inscriptions.blocks(x, y)) || !!(SW.Seals && SW.Seals.blocks(x, y));
  }
  function solid(x, y) {
    if (gateOpenAt(x, y)) return false;
    return terrainSolid(x, y) || structSolid(x, y);
  }
  // Im 3D-Stil blockiert ein Baum nur den Stamm, nicht die ganze Kachel. Sonst steht im Wald
  // eine Wand, die breiter ist als das Modell (und bei knappem Baum-Budget ganz unsichtbar).
  const TREE_CORE = .42; // Radius um die Kachelmitte, dort ist der Stamm
  function treePass(x, y) {
    if (!in3D()) return false;
    const tx = Math.floor(x), ty = Math.floor(y);
    if (o(tx, ty) !== O.TREE) return false;
    const dx = x - (tx + .5), dy = y - (ty + .5);
    return dx * dx + dy * dy > TREE_CORE * TREE_CORE;
  }
  function solidAt(x, y) {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (gateOpenAt(tx, ty)) return false;
    // Keep terrain tile collision, but evaluate houses at the actual sub-tile position.
    // Previously terrainSolid() also called structSolid(), making the entire house tile
    // footprint solid and preventing the player from walking around the exterior.
    return (terrainSolid(tx, ty) && !treePass(x, y)) || structSolidAt(x, y);
  }
  // Phase 4 (0.99.30): neue Gebaeudetypen aus 3d/js/buildings.js in die Welt setzen.
  // Sie laufen als normale Struktur (Grundriss, Tuer, Innenraum, 2D-Sprite); das 3D-Modell
  // kommt aus dem modularen Baukasten, s.btype sagt world3d.js, welcher Typ gezeichnet wird.
  const LANDMARK_TYPES = {
    house_small: ['house', 4, 4], house_medium: ['house', 5, 5], house_tall: ['house', 5, 6],
    chinese_block: ['hall', 6, 6], smithy: ['house', 5, 5],
    merchant_general: ['house', 5, 4], merchant_herb: ['house', 5, 4], merchant_weapon: ['house', 5, 4], merchant_armor: ['house', 5, 4],
    temple: ['hall', 8, 7], monastery: ['hall', 9, 7],
    ruin_house: ['hut', 4, 4], ruin_fort: ['hut', 5, 5], ruin_village: ['hut', 4, 4], fort_tower: ['hall', 6, 6]
  };
  function addLandmarks() {
    if (!SW.Buildings || !SW.Buildings.sites) return 0;
    let list = [];
    try { list = SW.Buildings.sites() || []; } catch (e) { return 0; }
    let n = 0;
    for (let i = 0; i < list.length && n < 44; i++) {
      const site = list[i], m = LANDMARK_TYPES[site.type];
      if (!m) continue;
      const w = m[1], h = m[2], x = Math.round(site.x - w / 2), y = Math.round(site.y - h / 2);
      if (x < 2 || y < 2 || x + w >= WW - 2 || y + h >= HH - 2) continue;
      if (!land(x, y) || !land(x + w - 1, y) || !land(x, y + h - 1) || !land(x + w - 1, y + h - 1)) continue;
      if (nearStruct(site.x, site.y, 2)) continue;
      const s = add(m[0], x, y, w, h, true, true);
      if (!s) continue;
      s.btype = site.type; s.landmark = site.id; s.turn = 0; s.grp = 'landmark';
      syncBModelDoor(s);
      indexStructure(s); n++;
    }
    return n;
  }
  build();
  addLandmarks();
  // PR 7: Jeder Boss und Miniboss steht in einer begehbaren Halle an seinem Ort.
  // Grosse Halle fuer Bosse, kleinere fuer Minibosse, ein groesseres Kloster fuer den Endboss.
  function bossHallDef(spot) {
    const t = spot.type;
    if (t === 'boss_oni' && spot.seal === 'final') return { w: 13, h: 11, kind: 'oni_final', btype: 'monastery_boss' };
    if (t === 'boss_oni') return { w: 11, h: 9, kind: 'oni', btype: 'temple_boss' };
    if (t.indexOf('mini_') === 0) return { w: 9, h: 7, kind: t.slice(5), btype: 'temple_boss' };
    if (t.indexOf('boss') === 0) return { w: 11, h: 9, kind: t === 'boss' ? 'boss' : t.slice(5), btype: 'temple_boss' };
    return null;
  }
  const BOSS_HALL_MISSES = [];
  function addBossHalls() {
    let n = 0;
    const spots = (SW.Data && SW.Data.spots) || [];
    const okGround = (gx, gy) => { const t = terrain(gx, gy); return t !== T.WATER && t !== T.DEEP && t !== T.LAVA && t !== T.SEA && t !== T.WALL; };
    for (let i = 0; i < spots.length; i++) {
      const spot = spots[i], def = bossHallDef(spot);
      if (!def) continue;
      const w = def.w, hh = def.h;
      // Jede Kachel des Grundrisses pruefen, nicht nur Ecken und Mitte. Fels ist begehbar
      // und erlaubt; Wasser, Lava und Waende nicht. Objekte (Baum, Fels, Saeule)
      // werden spaeter im Grundriss freigehalten.
      const rectFree = (x, y, rw, rh, ignore) => {
        if (x < 2 || y < 2 || x + rw >= WW - 2 || y + rh >= HH - 2) return false;
        for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) {
          if (!okGround(xx, yy)) return false;
        }
        for (let k = 0; k < S.length; k++) { const q = S[k]; if (q === ignore || !q.solid) continue;
          if (x < q.x + q.w + .5 && x + rw > q.x - .5 && y < q.y + q.h + .5 && y + rh > q.y - .5) return false; }
        return true;
      };
      const free = (x, y) => rectFree(x, y, w, hh) &&
        spot.x > x + .7 && spot.x < x + w - .7 && spot.y > y + .7 && spot.y < y + hh - .7;
      let at = null;
      for (let r = 0; r <= 8 && !at; r++) for (let dy = -r; dy <= r && !at; dy++) for (let dx = -r; dx <= r; dx++) {
        if (r && Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = Math.round(spot.x - w / 2 + dx), y = Math.round(spot.y - hh / 2 + dy);
        if (free(x, y)) { at = [x, y]; break; }
      }
      // Kein freier Platz: eine vorhandene Halle im Umfeld uebernehmen und passend
      // vergroessern (Banditenlager). Der Boss zieht in ihre Mitte; keine neue Flaeche,
      // keine Ueberlappung. Gibt es auch das nicht, bleibt der Boss ohne Halle und der
      // Fall steht in BOSS_HALL_MISSES (Test und Doku).
      let host = null;
      if (!at) {
        for (let k = 0; k < S.length && !host; k++) {
          const q = S[k];
          if (q.type !== 'hall' || q.bossHall) continue;
          if (Math.abs(q.x + q.w / 2 - spot.x) > 40 || Math.abs(q.y + q.h / 2 - spot.y) > 40) continue;
          for (let oy = -2; oy <= 2 && !host; oy++) for (let ox = -2; ox <= 2 && !host; ox++) {
            const x = q.x + ox, y = q.y + oy;
            if (rectFree(x, y, w, hh, q)) host = { q: q, x: x, y: y };
          }
        }
      }
      if (host) {
        const q = host.q;
        q.x = host.x; q.y = host.y; q.w = w; q.h = hh; q.solid = true; q.door = true;
        q.d0 = Math.floor((w - 1) / 2); q.d1 = Math.floor(w / 2); q.roomItems = []; q.in = false;
        spot.x = host.x + w / 2; spot.y = host.y + hh / 2;
        q.btype = def.btype; q.bossHall = def.kind; q.bossSpot = spot.id; q.landmark = 'boss_' + spot.id; q.grp = 'boss'; q.turn = 0;
        syncBModelDoor(q);
        clearRect(q.x + q.w / 2, q.y + q.h / 2, Math.max(q.w, q.h) / 2 + .5);
        indexStructure(q); n++;
        continue;
      }
      if (!at) { BOSS_HALL_MISSES.push({ id: spot.id, type: spot.type }); continue; }
      const s = add('hall', at[0], at[1], w, hh, true, true);
      if (!s) { BOSS_HALL_MISSES.push({ id: spot.id, type: spot.type }); continue; }
      s.btype = def.btype; s.bossHall = def.kind; s.bossSpot = spot.id; s.landmark = 'boss_' + spot.id; s.grp = 'boss'; s.turn = 0; s.roomItems = [];
      syncBModelDoor(s);
      // Baeume und Findlinge im Grundriss entfernen. Die Freihaltezone wirkt beim
      // Objekt-Zugriff, also auch fuer bereits erzeugte Chunks.
      clearRect(s.x + s.w / 2, s.y + s.h / 2, Math.max(s.w, s.h) / 2 + .5);
      indexStructure(s); n++;
    }
    return n;
  }
  addBossHalls();
  return { mtn, WIDTH: WW, HEIGHT: HH, T, O, PAL, S, POI, CEN, roads: ROAD_LINES, roadDist, h, terrain, regionAt, terrainRegionAt, t, o, clearRect, cleared, solid, solidAt, nearStruct, bossHallMisses: BOSS_HALL_MISSES, dungeonGate: DUNGEON_GATE, interiorAudit, roomFurnishings, roomBody, modelRect3D: bmodelRect, roomBounds, roomItemRect,
    roomWallThickness: ROOM_WALL_THICKNESS, roomEntryMargin: ROOM_ENTRY_MARGIN, roomInteriorActive, roomInDoorway, trackRooms, trackRoom,
    buildVillageFence, addProjectStructure, addFixedStructure, removeProjectStructure, spawn: { x: CEN[0][0] + .5, y: CEN[0][1] + 3.5 } };
})();