'use strict';
// Phase 4: modulares Gebaeudesystem fuer Samurai Wanderer.
// Reine Koerper aus Primitiven, EIN verschmolzenes Geometriestueck je Gebaeude
// (Vertexfarben, ein Draw-Call). Keine Spiellogik, keine Dateien, kein Netz.
// THREE wird erst beim Bauen benutzt; ohne THREE gibt build() null zurueck.
// Masse in Welteinheiten, Figur = 1,5 Einheiten. Fuss liegt auf y = 0.
(function () {
  const TAU = 6.283185307;
  const C = (function () {
    const raw = {
      stone: 0x8d887a, stone2: 0x6f6a5e, stone3: 0x56524a, plaster: 0xd7cdb2, plaster2: 0xc7b795,
      paper: 0xe7dfc7, timber: 0x5a4330, timber2: 0x3f2e21, deck: 0x8b6c4a, tile: 0x39404a,
      tile2: 0x4d545e, thatch: 0x9a8756, moss: 0x53663c, iron: 0x4a4c55, gold: 0xc9a03c,
      red: 0x8e3a30, red2: 0x6e2a24, soot: 0x33302e, fire: 0xd9782e, cloth: 0x9c3f36,
      cloth2: 0x35506e, sack: 0xb5a077, wood: 0x6b5236, wood2: 0x84663f, ink: 0x2b2b30,
      green: 0x5b6b3c, bone: 0xd9d2c0
    }, o = {};
    for (const k in raw) o[k] = srgb(raw[k]);
    return o;
  })();
  function srgb(hex) {
    const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, bl = (hex & 255) / 255;
    return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(bl, 2.2)];
  }
  function mul(c, f) { return [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  // ---- deterministischer Zufall -----------------------------------------
  function prng(seed) {
    let s = (seed | 0) || 1;
    return function () {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return ((s >>> 0) % 100000) / 100000;
    };
  }
  let R = prng(1);
  const rnd = () => R();

  // ---- Dreieckssammler ---------------------------------------------------
  function Mesh() { this.p = []; this.n = []; this.c = []; }
  Mesh.prototype.triN = function (a, b, c, n, col) {
    for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); }
  };
  Mesh.prototype.quad = function (a, b, c, d, center, col) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    const mid = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4];
    if (center && (n[0] * (mid[0] - center[0]) + n[1] * (mid[1] - center[1]) + n[2] * (mid[2] - center[2])) < 0) {
      n = [-n[0], -n[1], -n[2]];
      this.triN(a, c, b, n, col); this.triN(a, d, c, n, col);
    } else {
      this.triN(a, b, c, n, col); this.triN(a, c, d, n, col);
    }
  };
  function rot3(p, rx, ry, rz) {
    let [x, y, z] = p;
    if (rz) { const c = Math.cos(rz), s = Math.sin(rz); const nx = x * c - y * s; y = x * s + y * c; x = nx; }
    if (rx) { const c = Math.cos(rx), s = Math.sin(rx); const ny = y * c - z * s; z = y * s + z * c; y = ny; }
    if (ry) { const c = Math.cos(ry), s = Math.sin(ry); const nx = x * c + z * s; z = -x * s + z * c; x = nx; }
    return [x, y, z];
  }
  Mesh.prototype.box = function (cx, cy, cz, w, h, d, col, rx, ry, rz) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const V = [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, hh, -hd], [-hw, hh, -hd], [-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]]
      .map(v => { const q = rot3(v, rx || 0, ry || 0, rz || 0); return [q[0] + cx, q[1] + cy, q[2] + cz]; });
    const ctr = [cx, cy, cz];
    this.quad(V[0], V[1], V[2], V[3], ctr, col); // -z
    this.quad(V[5], V[4], V[7], V[6], ctr, col); // +z
    this.quad(V[4], V[0], V[3], V[7], ctr, col); // -x
    this.quad(V[1], V[5], V[6], V[2], ctr, col); // +x
    this.quad(V[3], V[2], V[6], V[7], ctr, col); // +y
    this.quad(V[4], V[5], V[1], V[0], ctr, col); // -y
  };
  Mesh.prototype.cyl = function (cx, cy, cz, rt, rb, h, col, seg, ry) {
    seg = seg || 8;
    const y0 = cy, y1 = cy + h, ctr = [cx, cy + h / 2, cz];
    const ring = (r, y) => {
      const out = [];
      for (let i = 0; i < seg; i++) {
        const a = i / seg * TAU + (ry || 0);
        out.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
      }
      return out;
    };
    // Zylinder waechst nach oben: Basis bei cy, Deckel bei cy+h.
    const a = ring(rb, y0), b = ring(rt, y1);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      this.quad(a[i], a[j], b[j], b[i], ctr, col);
    }
    if (rt > 0.001) for (let i = 1; i < seg - 1; i++) this.triN(b[0], b[i], b[i + 1], [0, 1, 0], col);
    if (rb > 0.001) for (let i = 1; i < seg - 1; i++) this.triN(a[0], a[i + 1], a[i], [0, -1, 0], col);
  };
  Mesh.prototype.cone = function (cx, cy, cz, r, h, col, seg, ry) { this.cyl(cx, cy, cz, 0, r, h, col, seg || 4, ry); };
  Mesh.prototype.geo = function () {
    const T = window.THREE;
    if (!T || !T.BufferGeometry) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.c), 3));
    if (g.computeBoundingBox) g.computeBoundingBox();
    if (g.computeBoundingSphere) g.computeBoundingSphere();
    return g;
  };

  // ---- Bausteine ---------------------------------------------------------
  const TYPES = {
    house_small: { w: 5.0, d: 4.2, wallH: 2.7, h: 4.7, doorW: 1.25, kind: 'house' },
    house_medium: { w: 6.6, d: 5.0, wallH: 2.9, h: 5.3, doorW: 1.35, kind: 'house' },
    house_tall: { w: 6.4, d: 5.4, wallH: 3.0, h: 7.6, doorW: 1.35, kind: 'house', floors: 2 },
    chinese_block: { w: 6.6, d: 6.6, wallH: 7.0, h: 10.2, doorW: 1.4, kind: 'block', floors: 3 },
    smithy: { w: 6.6, d: 5.2, wallH: 3.3, h: 5.5, doorW: 1.8, kind: 'smithy' },
    merchant_general: { w: 6.2, d: 4.8, wallH: 2.9, h: 5.0, doorW: 1.9, kind: 'shop', sign: 0x9c3f36 },
    merchant_herb: { w: 6.0, d: 4.8, wallH: 2.9, h: 5.0, doorW: 1.9, kind: 'shop', sign: 0x4d6b3a },
    merchant_weapon: { w: 6.2, d: 4.8, wallH: 2.9, h: 5.0, doorW: 1.9, kind: 'shop', sign: 0x37424f },
    merchant_armor: { w: 6.4, d: 5.0, wallH: 3.0, h: 5.2, doorW: 1.9, kind: 'shop', sign: 0x6e5a2e },
    temple: { w: 8.4, d: 6.4, wallH: 3.6, h: 7.8, doorW: 2.0, kind: 'temple' },
    monastery: { w: 9.2, d: 7.0, wallH: 3.8, h: 7.4, doorW: 1.8, kind: 'monastery' },
    // Bossvarianten: schmalere Tuer, damit die sichtbare Oeffnung genau eine Kachel breit
    // ist wie die Kollisionsluecke in js/world.js (Massstab rund 1,25 bzw. 1,36).
    temple_boss: { w: 8.4, d: 6.4, wallH: 3.6, h: 7.8, doorW: 0.8, kind: 'temple' },
    monastery_boss: { w: 9.2, d: 7.0, wallH: 3.8, h: 7.4, doorW: 0.74, kind: 'monastery' },
    ruin_house: { w: 5.8, d: 4.6, wallH: 2.5, h: 3.6, doorW: 1.4, kind: 'ruin' },
    ruin_fort: { w: 8.2, d: 7.0, wallH: 4.2, h: 6.2, doorW: 1.6, kind: 'ruin' },
    fort_tower: { w: 5.0, d: 5.0, wallH: 6.2, h: 7.4, doorW: 1.3, kind: 'fort' }
  };

  function buildPanel(m, meta) {
    // Sockel, Boden und Trittstufe an der Tuer (+z).
    m.box(0, 0.15, 0, meta.w + 0.55, 0.30, meta.d + 0.55, C.stone);
    m.box(0, 0.31, 0, meta.w + 0.40, 0.05, meta.d + 0.40, C.stone2);
    m.box(0, 0.13, meta.d / 2 + 0.55, 1.65, 0.18, 0.75, C.stone2);
    m.box(0, 0.06, meta.d / 2 + 0.90, 1.85, 0.12, 0.50, C.stone);
  }

  function addWallPiece(m, cx, cz, w, d, y0, h, col) {
    if (w <= 0.02 || d <= 0.02 || h <= 0.02) return;
    m.box(cx, y0 + h / 2, cz, w, h, d, col);
  }

  // Wand mit sichtbarem Holzfachwerk. Liefert Kollider fuer den geschlossenen Teil.
  function wallRun(m, col, colliders, x0, z0, x1, z1, y0, h, t, timber) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    if (len < 0.05 || h < 0.05) return;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const alongX = Math.abs(dx) >= Math.abs(dz);
    const w = alongX ? len : t, d = alongX ? t : len;
    m.box(cx, y0 + h / 2, cz, w, h, d, col);
    // Pfosten und Riegel minimal vor der Wand, damit sie sichtbar bleiben.
    const posts = Math.max(2, Math.round(len / 1.7) + 1);
    for (let i = 0; i < posts; i++) {
      const f = posts === 1 ? .5 : i / (posts - 1);
      const px = x0 + dx * f, pz = z0 + dz * f;
      const pw = alongX ? 0.12 : t + 0.06, pd = alongX ? t + 0.06 : 0.12;
      m.box(px, y0 + h / 2, pz, pw, h, pd, timber);
    }
    for (const ry of [y0 + h * 0.42, y0 + h - 0.12]) {
      m.box(cx, ry, cz, alongX ? len : t + 0.07, 0.10, alongX ? t + 0.07 : len, timber);
    }
    colliders.push({ x: cx, z: cz, w: w + 0.04, d: d + 0.04, y0: y0, y1: y0 + h, kind: 'wall' });
  }

  function windowsOn(m, x, y, z, side, w, h, paperCol, frameCol) {
    // side: 'front' (+z), 'back' (-z), 'left' (-x), 'right' (+x)
    const ry = side === 'front' ? 0 : side === 'back' ? Math.PI : side === 'left' ? -Math.PI / 2 : Math.PI / 2;
    const q = rot3([x, 0, z], 0, ry, 0);
    const paper = paperCol || C.paper, fr = frameCol || C.timber2;
    m.box(q[0], y, q[2], w, h, 0.05, paper, 0, ry, 0);
    for (let i = -1; i <= 1; i++) m.box(q[0] + rot3([i * w / 3, 0, 0.035], 0, ry, 0)[0], y, q[2] + rot3([i * w / 3, 0, 0.035], 0, ry, 0)[2], 0.045, h, 0.03, fr, 0, ry, 0);
    m.box(q[0], y + h / 2, q[2] + 0.035, w, 0.05, 0.04, fr, 0, ry, 0);
    m.box(q[0], y - h / 2, q[2] + 0.035, w, 0.05, 0.04, fr, 0, ry, 0);
  }

  function gableRoof(m, w, d, baseY, rise, ov, col, colRidge, thatch) {
    const half = d / 2 + ov, sl = Math.hypot(half, rise), ang = Math.atan2(rise, half), th = thatch ? 0.28 : 0.14;
    for (const s of [-1, 1]) {
      m.box(0, baseY + rise / 2 + 0.02, s * half / 2, w + ov * 2, th, sl, col, s * ang, 0, 0);
      // Traufbalken
      m.box(0, baseY + 0.02, s * (half - 0.03), w + ov * 2 + 0.12, 0.12, 0.14, colRidge);
    }
    m.box(0, baseY + rise + 0.10, 0, w + ov * 2 + 0.10, 0.18, 0.26, colRidge);
    // Giebeldreiecke an beiden Enden (dunkles Holz).
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + ov - 0.05);
      for (let i = 0; i < 3; i++) {
        const f = i / 3, y = baseY + rise * f, wid = rise * (1 - f);
        m.box(x, y + wid * 0.25, 0, 0.10, wid * 0.5, (d + ov) * (1 - f * .1), mul(colRidge, 1 - i * .05));
      }
    }
    // Aufgebogene Ecken andeuten.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      m.box(sx * (w / 2 + ov), baseY + 0.20, sz * (half - 0.12), 0.55, 0.12, 0.20, colRidge, 0, 0, sx * sz * 0.28);
    }
  }

  function pagodaRoof(m, w, d, y, rise, ov, col, col2) {
    const r = Math.max(w, d) / 2 + ov;
    m.box(0, y, 0, w + ov * 2, 0.16, d + ov * 2, col2);
    m.cone(0, y + 0.06, 0, r, rise, col, 4, Math.PI / 4);
    // Zweite, kleinere Lage.
    m.cone(0, y + rise * 0.55, 0, r * 0.55, rise * 0.55, mul(col, 1.06), 4, Math.PI / 4);
    // Hochgezogene Ecken.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      m.box(sx * (w / 2 + ov * .8), y + 0.28, sz * (d / 2 + ov * .8), 0.55, 0.12, 0.22, col2, 0, 0, sx * sz * 0.5);
    }
    m.box(0, y + rise + 0.55, 0, 0.16, 0.55, 0.16, C.gold);
    m.box(0, y + rise + 0.85, 0, 0.34, 0.10, 0.34, C.gold);
  }

  function railing(m, x0, x1, z, y, h, col) {
    const n = Math.max(1, Math.round((x1 - x0) / 1.1));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n;
      m.box(x, y + h / 2, z, 0.08, h, 0.08, col);
    }
    m.box((x0 + x1) / 2, y + h, z, x1 - x0 + 0.08, 0.08, 0.10, col);
    m.box((x0 + x1) / 2, y + h * 0.55, z, x1 - x0 + 0.08, 0.05, 0.06, col);
  }

  function stairs(m, x0, z0, steps, rise, run, wid, col, alongZ) {
    for (let i = 0; i < steps; i++) {
      const y = rise * (i + 0.5), off = run * i;
      if (alongZ) m.box(x0, y, z0 + off, wid, rise, run + 0.04, col);
      else m.box(x0 + off, y, z0, run + 0.04, rise, wid, col);
    }
  }

  function doorFrame(m, w, zPos, y0, h, col) {
    m.box(-w / 2 - 0.08, y0 + h / 2, zPos, 0.14, h + 0.12, 0.24, col);
    m.box(w / 2 + 0.08, y0 + h / 2, zPos, 0.14, h + 0.12, 0.24, col);
    m.box(0, y0 + h + 0.08, zPos, w + 0.30, 0.16, 0.26, col);
    m.box(0, y0 + 0.04, zPos + 0.02, w + 0.26, 0.08, 0.30, C.stone2);
  }

  // ---- Innenraum-Moebel (auch als Geometrie, damit man es durch die Tuer sieht)
  function interior(m, type, w, d, doorW) {
    const props = [], seats = [], put = (kind, x, z, solid) => props.push({ kind: kind, x: x, z: z, solid: !!solid });
    const add = (x, z, bw, bh, bd, col) => { m.box(x, 0.34 + bh / 2, z, bw, bh, bd, col); };
    const side = w / 2, back = -d / 2;
    if (type === 'smithy') {
      add(-side + 1.0, back + 1.1, 2.0, 0.55, 1.2, C.stone2);        // Ofen
      m.box(-side + 1.0, 0.62, back + 1.1, 1.2, 0.14, 0.8, C.fire);
      m.box(-side + 1.0, 1.05, back + 1.1, 0.8, 0.5, 0.7, C.soot);
      add(0.4, -0.5, 1.3, 0.72, 1.6, C.wood);                          // Werkbank
      m.box(0.4, 1.08, -0.5, 1.1, 0.06, 1.3, C.wood2);
      add(side - 1.0, 0.3, 0.7, 1.5, 0.7, C.wood2);                    // Werkzeuggestell
      for (let i = 0; i < 3; i++) m.box(side - 1.0, 1.05 + i * 0.24, 0.3, 0.9, 0.05, 0.08, C.iron);
      put('forge', -side + 1.0, back + 1.1, true); put('anvil', 0.4, -0.5, true); put('rack', side - 1.0, 0.3, true);
      seats.push({ x: 0.4, z: 0.9 });
    } else if (type === 'shop') {
      add(0, d / 2 - 1.0, w - 1.0, 0.95, 0.55, C.wood);                // Verkaufstresen
      m.box(0, 1.28, d / 2 - 1.0, w - 0.8, 0.07, 0.7, C.wood2);
      for (let i = 0; i < 3; i++) add(-side + 0.7, back + 1.2 + i * 1.0, 0.5, 1.6, 0.7, C.wood); // Regal
      for (let i = 0; i < 6; i++) m.box(-side + 0.45 + (i % 2) * 0.4, 0.9 + Math.floor(i / 2) * 0.4, back + 0.95 + (i % 3) * 0.8, 0.22, 0.24, 0.22, [C.cloth, C.sack, C.green][i % 3]);
      add(side - 0.9, d / 2 - 1.6, 0.8, 0.8, 0.8, C.wood2);            // Kiste
      m.box(side - 0.9, 1.2, d / 2 - 1.6, 0.84, 0.06, 0.84, C.wood);
      put('counter', 0, d / 2 - 1.0, true); put('shelf', -side + 0.7, back + 1.2, true); put('crate', side - 0.9, d / 2 - 1.6, true);
      seats.push({ x: 0, z: d / 2 - 2.0 });
    } else if (type === 'temple') {
      add(0, back + 1.2, 2.4, 1.15, 1.0, C.wood2);                     // Altar
      m.box(0, 1.55, back + 1.2, 2.0, 0.08, 0.8, C.gold);
      m.box(0, 2.05, back + 1.45, 0.7, 0.9, 0.55, C.gold);             // Figur
      m.box(0, 2.6, back + 1.45, 0.42, 0.35, 0.4, C.gold);
      for (const sx of [-1, 1]) m.box(sx * 1.6, 0.5, 0.4, 0.5, 0.32, 0.5, C.red); // Weihrauch
      for (const sx of [-1, 1]) add(sx * 2.1, 0.6, 2.2, 0.45, 0.7, C.wood); // Baenke
      put('altar', 0, back + 1.2, true); put('statue', 0, back + 1.45, true);
      put('bench', -2.1, 0.6, true); put('bench', 2.1, 0.6, true);
      seats.push({ x: 0, z: 0.4 });
    } else if (type === 'house' || type === 'block') {
      add(-side + 1.0, back + 1.0, 1.1, 0.55, 1.9, C.wood);            // Bett
      m.box(-side + 1.0, 0.68, back + 1.0, 0.9, 0.10, 1.6, C.plaster2);
      add(0.6, -0.2, 1.2, 0.72, 0.9, C.wood);                          // Tisch
      m.box(0.6, 1.10, -0.2, 1.3, 0.06, 1.0, C.wood2);
      add(side - 0.9, d / 2 - 1.3, 0.7, 1.2, 0.7, C.wood2);            // Schrank
      m.box(side - 0.9, 0.55, d / 2 - 1.3, 0.55, 0.06, 0.9, C.sack);   // Kiste davor
      m.box(0.6, 0.42, back + 0.9, 0.8, 0.16, 0.5, C.soot);            // Herd
      put('bed', -side + 1.0, back + 1.0, true); put('table', 0.6, -0.2, true);
      put('cabinet', side - 0.9, d / 2 - 1.3, true); put('hearth', 0.6, back + 0.9, true);
      seats.push({ x: 0.6, z: 0.9 }, { x: -0.4, z: -0.2 });
    } else if (type === 'ruin') {
      for (let i = 0; i < 4; i++) m.box(-side + 0.8 + i * 1.1, 0.44, back + 0.9 + (i % 2) * 0.5, 0.55, 0.28, 0.45, C.stone3, 0, i, 0);
      add(side - 1.2, d / 2 - 1.5, 0.8, 0.5, 0.8, C.wood2);
      put('rubble', 0, back + 1.2, false); put('broken_crate', side - 1.2, d / 2 - 1.5, true);
    } else if (type === 'fort') {
      add(-side + 0.9, back + 0.9, 0.8, 1.4, 0.8, C.wood);             // Waffenregal
      for (let i = 0; i < 3; i++) m.box(-side + 0.9, 1.0 + i * 0.3, back + 0.9, 0.08, 0.9, 0.08, C.iron);
      add(side - 1.0, 0.0, 1.0, 0.8, 1.0, C.wood2);                    // Kiste
      m.box(0, 0.55, back + 1.0, 1.2, 0.25, 1.2, C.soot);              // Feuerstelle
      m.box(0, 0.72, back + 1.0, 0.7, 0.12, 0.7, C.fire);
      put('rack', -side + 0.9, back + 0.9, true); put('crate', side - 1.0, 0, true); put('brazier', 0, back + 1.0, true);
      seats.push({ x: 0, z: 0.4 });
    }
    return { props: props, seats: seats };
  }

  // ---- Gebaeudetypen -----------------------------------------------------
  function house(m, meta, o, seed) {
    const colA = o.plaster, colB = o.plaster2, timber = o.timber;
    buildPanel(m, meta);
    const y0 = 0.34, h = meta.wallH, w = meta.w, d = meta.d, dw = meta.doorW;
    wallRun(m, colA, o.colliders, -w / 2, -d / 2 + 0.11, w / 2, -d / 2 + 0.11, y0, h, 0.22, timber);
    wallRun(m, colB, o.colliders, -w / 2 + 0.11, -d / 2, -w / 2 + 0.11, d / 2, y0, h, 0.22, timber);
    wallRun(m, colB, o.colliders, w / 2 - 0.11, -d / 2, w / 2 - 0.11, d / 2, y0, h, 0.22, timber);
    const seg = (w - dw) / 2;
    wallRun(m, colA, o.colliders, -w / 2, d / 2 - 0.11, -w / 2 + seg, d / 2 - 0.11, y0, h, 0.22, timber);
    wallRun(m, colA, o.colliders, w / 2 - seg, d / 2 - 0.11, w / 2, d / 2 - 0.11, y0, h, 0.22, timber);
    wallRun(m, colA, o.colliders, -dw / 2, d / 2 - 0.11, dw / 2, d / 2 - 0.11, y0 + 2.15, h - 2.15, 0.22, timber);
    doorFrame(m, dw, d / 2, y0, 2.1, timber);
    windowsOn(m, -w / 4 - 0.25, y0 + 1.45, d / 2 - 0.06, 'front', 0.95, 0.8, o.paper, C.timber2);
    windowsOn(m, w / 4 + 0.25, y0 + 1.45, d / 2 - 0.06, 'front', 0.95, 0.8, o.paper, C.timber2);
    windowsOn(m, -w / 2 + 0.05, y0 + 1.45, 0, 'left', 1.0, 0.8, o.paper, C.timber2);
    windowsOn(m, w / 2 - 0.05, y0 + 1.45, 0, 'right', 1.0, 0.8, o.paper, C.timber2);
    // Veranda an der Vorderseite.
    m.box(0, 0.36, d / 2 + 0.55, w - 0.2, 0.10, 1.2, C.deck);
    for (const sx of [-1, 1]) m.box(sx * (w / 2 - 0.25), 0.62, d / 2 + 0.95, 0.10, 0.5, 0.10, timber);
    if (meta.floors > 1) {
      // Zweites Stockwerk: zurueckgesetzt, mit Fensterband und eigenem Dach.
      const w2 = w - 0.9, d2 = d - 0.7, y2 = y0 + h;
      m.box(0, y2 + 0.06, -0.15, w2 + 0.4, 0.12, d2 + 0.4, C.stone2);  // Balkenlage
      m.box(0, y2 + 1.35, -0.15, w2, 2.6, d2, colB);
      for (let i = 0; i < 4; i++) m.box(-w2 / 2 + 0.12, y2 + 1.35, -0.15 - d2 / 2 + 0.11 + i * (d2 / 3), 0.12, 2.6, 0.12, timber);
      windowsOn(m, -w2 / 4, y2 + 1.5, -0.15 + d2 / 2 - 0.05, 'front', 0.9, 0.75, o.paper, C.timber2);
      windowsOn(m, w2 / 4, y2 + 1.5, -0.15 + d2 / 2 - 0.05, 'front', 0.9, 0.75, o.paper, C.timber2);
      gableRoof(m, w2, d2, y2 + 2.7, 1.25, 0.5, o.roof, C.timber2, false);
      railing(m, -w2 / 2, w2 / 2, d2 / 2 - 0.15, y2 + 0.12, 0.7, C.timber2);
      o.colliders.push({ x: 0, z: -0.15, w: w2, d: d2, y0: y2, y1: y2 + 2.7, kind: 'upper' });
    } else {
      gableRoof(m, w, d, y0 + h, 1.35, 0.55, o.roof, C.timber2, false);
    }
    m.box(0, y0 + 0.02, d / 2 + 0.1, dw + 0.2, 0.06, 0.2, C.stone3);
  }

  function block(m, meta, o) {
    buildPanel(m, meta);
    const w = meta.w, d = meta.d, dw = meta.doorW, timber = o.timber;
    const fh = meta.wallH / 3;
    for (let f = 0; f < 3; f++) {
      const y0 = 0.34 + f * fh, h = fh - 0.10, inset = 0.16 * f;
      wallRun(m, o.plaster, o.colliders, -w / 2 + inset, -d / 2 + 0.11, w / 2 - inset, -d / 2 + 0.11, y0, h, 0.24, timber);
      wallRun(m, o.plaster2, o.colliders, -w / 2 + 0.11, -d / 2 + inset, -w / 2 + 0.11, d / 2 - inset, y0, h, 0.24, timber);
      wallRun(m, o.plaster2, o.colliders, w / 2 - 0.11, -d / 2 + inset, w / 2 - 0.11, d / 2 - inset, y0, h, 0.24, timber);
      if (f === 0) {
        const seg = (w - dw) / 2;
        wallRun(m, o.plaster, o.colliders, -w / 2, d / 2 - 0.11, -w / 2 + seg, d / 2 - 0.11, y0, h, 0.24, timber);
        wallRun(m, o.plaster, o.colliders, w / 2 - seg, d / 2 - 0.11, w / 2, d / 2 - 0.11, y0, h, 0.24, timber);
        wallRun(m, o.plaster, o.colliders, -dw / 2, d / 2 - 0.11, dw / 2, d / 2 - 0.11, y0 + 2.1, h - 2.1, 0.24, timber);
      } else {
        wallRun(m, o.plaster, o.colliders, -w / 2 + inset, d / 2 - 0.11, w / 2 - inset, d / 2 - 0.11, y0, h, 0.24, timber);
        for (let i = -1; i <= 1; i++) windowsOn(m, i * w / 3.2, y0 + h * 0.55, d / 2 - 0.05, 'front', 0.85, 0.75, o.paper, C.timber2);
      }
      for (let i = -1; i <= 1; i++) windowsOn(m, i * w / 3.2, y0 + h * 0.55, -d / 2 + 0.05, 'back', 0.85, 0.75, o.paper, C.timber2);
      // Umlaufender Balkon ab dem ersten Stock.
      if (f > 0) {
        m.box(0, y0 - 0.04, 0, w + 0.5, 0.12, d + 0.5, C.timber2);
        railing(m, -w / 2 - 0.2, w / 2 + 0.2, d / 2 + 0.2, y0 + 0.05, 0.75, C.red);
        railing(m, -w / 2 - 0.2, w / 2 + 0.2, -d / 2 - 0.2, y0 + 0.05, 0.75, C.red);
      }
    }
    // Aussenstiege an der rechten Seite bis zum ersten Balkon.
    stairs(m, w / 2 + 0.45, d / 2 - 0.6, 8, fh / 8, 0.42, 1.0, C.stone2, true);
    railing(m, w / 2 + 0.95, w / 2 + 0.95, d / 2 - 0.6, 0.5, 0.7, C.timber2);
    // Wehrplattform mit Zinnen auf dem Dach.
    const topY = 0.34 + 3 * fh;
    m.box(0, topY + 0.05, 0, w + 0.7, 0.16, d + 0.7, C.timber2);
    for (let i = 0; i < 4; i++) {
      m.box(-w / 2 - 0.2 + i * (w + 0.4) / 3, topY + 0.55, -d / 2 - 0.2, 0.55, 0.9, 0.3, C.stone);
      m.box(-w / 2 - 0.2 + i * (w + 0.4) / 3, topY + 0.55, d / 2 + 0.2, 0.55, 0.9, 0.3, C.stone);
    }
    pagodaRoof(m, w - 0.4, d - 0.4, topY + 0.9, 1.5, 0.55, o.roof, C.timber2);
    doorFrame(m, dw, d / 2, 0.34, 2.1, timber);
    m.box(0, 1.1, d / 2 + 0.15, dw - 0.1, 2.0, 0.08, C.ink);          // dunkles Tor
  }

  function smithy(m, meta, o) {
    buildPanel(m, meta);
    const w = meta.w, d = meta.d, y0 = 0.34, h = meta.wallH;
    // Rueckwand und Seitenwaende aus Stein/Holz, Front offen.
    wallRun(m, o.plaster, o.colliders, -w / 2, -d / 2 + 0.11, w / 2, -d / 2 + 0.11, y0, h, 0.24, C.timber2);
    wallRun(m, o.plaster2, o.colliders, -w / 2 + 0.11, -d / 2, -w / 2 + 0.11, d / 2 - 0.4, y0, h, 0.24, C.timber2);
    wallRun(m, o.plaster2, o.colliders, w / 2 - 0.11, -d / 2, w / 2 - 0.11, d / 2 - 0.4, y0, h, 0.24, C.timber2);
    for (const sx of [-1, 1]) m.box(sx * (w / 2 - 0.3), y0 + h / 2, d / 2 - 0.3, 0.22, h, 0.22, C.timber);
    m.box(0, y0 + h - 0.15, d / 2 - 0.3, w, 0.3, 0.24, C.timber2);
    // Offene Werkstatt vorne: Amboss auf Holzblock, Esse, Werkzeugwand.
    m.box(-w / 2 + 1.5, 0.55, d / 2 - 0.9, 0.9, 0.75, 0.55, C.wood);
    m.box(-w / 2 + 1.5, 1.02, d / 2 - 0.9, 1.15, 0.28, 0.6, C.iron);
    m.box(-w / 2 + 1.5, 1.20, d / 2 - 0.95, 0.55, 0.12, 0.4, C.iron);
    m.box(w / 2 - 1.4, 0.62, d / 2 - 0.7, 0.9, 0.9, 0.7, C.stone2);   // Schleifstein
    m.cyl(w / 2 - 1.4, 1.1, d / 2 - 0.7, 0.34, 0.34, 0.12, C.stone3, 10, 0);
    // Schornstein.
    m.box(-w / 2 + 1.0, y0 + h + 0.9, -d / 2 + 0.9, 0.7, 1.8, 0.7, C.stone2);
    m.box(-w / 2 + 1.0, y0 + h + 1.85, -d / 2 + 0.9, 0.9, 0.12, 0.9, C.stone3);
    gableRoof(m, w, d, y0 + h, 1.25, 0.6, o.roof, C.timber2, false);
    windowsOn(m, -w / 2 + 0.06, y0 + 1.5, 0.4, 'left', 0.8, 0.7, o.paper, C.timber2);
    doorFrame(m, 1.8, d / 2, y0, 2.2, C.timber2);
  }

  function shop(m, meta, o) {
    buildPanel(m, meta);
    const w = meta.w, d = meta.d, y0 = 0.34, h = meta.wallH, dw = meta.doorW;
    wallRun(m, o.plaster, o.colliders, -w / 2, -d / 2 + 0.11, w / 2, -d / 2 + 0.11, y0, h, 0.22, o.timber);
    wallRun(m, o.plaster2, o.colliders, -w / 2 + 0.11, -d / 2, -w / 2 + 0.11, d / 2, y0, h, 0.22, o.timber);
    wallRun(m, o.plaster2, o.colliders, w / 2 - 0.11, -d / 2, w / 2 - 0.11, d / 2, y0, h, 0.22, o.timber);
    // Offener Laden: nur zwei Pfeiler und ein Sturz an der Front.
    for (const sx of [-1, 1]) m.box(sx * (w / 2 - 0.25), y0 + h / 2, d / 2 - 0.15, 0.24, h, 0.24, o.timber);
    m.box(0, y0 + h - 0.2, d / 2 - 0.15, w, 0.3, 0.26, o.timber);
    m.box(0, y0 + 0.95, d / 2 - 0.7, w - 0.7, 0.16, 0.9, C.wood);      // Ladentisch
    m.box(0, y0 + 0.05, d / 2 - 0.7, w - 0.9, 0.7, 0.16, C.wood2);
    // Sonnensegel in der Signalfarbe.
    m.box(0, y0 + 2.15, d / 2 + 0.55, w + 0.2, 0.08, 1.5, o.signCol, -0.18, 0, 0);
    for (const sx of [-1, 1]) m.box(sx * (w / 2 + 0.05), y0 + 1.1, d / 2 + 1.25, 0.08, 2.2, 0.08, C.wood2);
    // Haengendes Schild rechts.
    m.box(w / 2 - 0.35, y0 + 1.9, d / 2 + 0.35, 0.7, 0.5, 0.06, o.signCol);
    m.box(w / 2 - 0.35, y0 + 2.2, d / 2 + 0.35, 0.06, 0.5, 0.06, C.timber2);
    m.box(w / 2 - 0.35, y0 + 1.9, d / 2 + 0.39, 0.36, 0.20, 0.02, C.paper);
    // Warenkisten und Fass vor dem Laden.
    m.box(-w / 2 + 0.7, 0.55, d / 2 + 0.55, 0.7, 0.7, 0.7, C.wood2);
    m.cyl(w / 2 - 0.6, 0.0, d / 2 + 0.6, 0.36, 0.32, 0.75, C.wood, 8, 0);
    gableRoof(m, w, d, y0 + h, 1.15, 0.6, o.roof, C.timber2, false);
  }

  function temple(m, meta, o) {
    const w = meta.w, d = meta.d, y0 = 0.34, h = meta.wallH, dw = meta.doorW;
    // Breite Steintreppe und Podest.
    for (let i = 0; i < 4; i++) m.box(0, 0.10 + i * 0.10, d / 2 + 1.15 - i * 0.22, w - 1.6 + i * 0.3, 0.14, 0.5, i % 2 ? C.stone2 : C.stone);
    m.box(0, 0.34, 0, w + 0.8, 0.68, d + 0.8, C.stone);
    m.box(0, 0.70, 0, w + 0.5, 0.08, d + 0.5, C.stone2);
    // Offene Vorhalle mit roten Saeulen.
    const py = 0.74;
    for (const sx of [-1, -0.34, 0.34, 1]) m.cyl(sx * (w / 2 - 0.35), py, d / 2 - 0.35, 0.16, 0.18, h, C.red, 8, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.cyl(sx * (w / 2 - 0.3), py, sz * (d / 2 - 0.4), 0.14, 0.16, h, C.red, 8, 0);
    // Wand hinter der Halle.
    wallRun(m, o.plaster, o.colliders, -w / 2 + 0.8, -d / 2 + 0.5, w / 2 - 0.8, -d / 2 + 0.5, py, h, 0.24, o.timber);
    wallRun(m, o.plaster2, o.colliders, -w / 2 + 0.8, -d / 2 + 0.5, -w / 2 + 0.8, d / 2 - 1.1, py, h, 0.24, o.timber);
    wallRun(m, o.plaster2, o.colliders, w / 2 - 0.8, -d / 2 + 0.5, w / 2 - 0.8, d / 2 - 1.1, py, h, 0.24, o.timber);
    const seg = (w - 1.6 - dw) / 2;
    wallRun(m, o.plaster, o.colliders, -w / 2 + 0.8, d / 2 - 1.1, -w / 2 + 0.8 + seg, d / 2 - 1.1, py, h, 0.24, o.timber);
    wallRun(m, o.plaster, o.colliders, w / 2 - 0.8 - seg, d / 2 - 1.1, w / 2 - 0.8, d / 2 - 1.1, py, h, 0.24, o.timber);
    wallRun(m, o.plaster, o.colliders, -dw / 2, d / 2 - 1.1, dw / 2, d / 2 - 1.1, py + 2.4, h - 2.4, 0.24, o.timber);
    m.box(0, py + 1.2, d / 2 - 1.12, dw, 2.3, 0.08, C.ink);          // offener Eingang
    doorFrame(m, dw, d / 2 - 1.1, py, 2.3, C.red2);
    // Goldene Plakette und Laternen.
    m.box(0, py + 2.85, d / 2 - 0.98, 1.0, 0.42, 0.08, C.gold);
    for (const sx of [-1, 1]) {
      m.box(sx * (w / 2 - 1.1), py + 2.0, d / 2 - 1.3, 0.28, 0.5, 0.28, C.paper);
      m.box(sx * (w / 2 - 1.1), py + 2.25, d / 2 - 1.3, 0.34, 0.06, 0.34, C.red);
    }
    pagodaRoof(m, w, d, py + h, 2.2, 1.0, o.roof, C.tile2);
    // Gelaender an der Vorhalle.
    railing(m, -w / 2 + 0.7, w / 2 - 0.7, d / 2 - 0.65, py + 0.05, 0.75, C.red);
    return { noInterior: false };
  }

  function monastery(m, meta, o) {
    house(m, meta, o, 0);
    const w = meta.w, d = meta.d, y0 = 0.34, h = meta.wallH;
    // Seitenfluegel links, an die Haupthalle gerueckt (bleibt im Grundriss).
    const ww = 3.4, wd = d * 0.55, wx = -w / 2 + 0.9;
    m.box(wx, y0 + h * 0.46, -d * 0.10, ww, h * 0.88, wd, o.plaster2);
    for (let i = 0; i < 3; i++) m.box(wx - ww / 2 + 0.15, y0 + h * 0.42, -d * 0.10 - wd / 2 + 0.2 + i * wd / 3, 0.12, h * 0.8, 0.12, o.timber);
    gableRoof(m, ww, wd, y0 + h * 0.86, 0.85, 0.4, o.roof, C.timber2, false);
    // Saeulengang vor der Haupthalle.
    for (let i = 0; i < 5; i++) m.cyl(w / 2 - 0.7 - i * (w - 1.4) / 4, 0.34, d / 2 + 0.65, 0.12, 0.14, h, o.timber, 8, 0);
    m.box(0, 0.34 + h + 0.15, d / 2 + 0.65, w, 0.2, 0.4, C.timber2);
    // Gebetsraum-Anbau nach hinten, flach gehalten.
    m.box(0, 0.34 + 1.0, -d / 2 - 0.85, w * 0.55, 2.0, 1.7, o.plaster);
    gableRoof(m, w * 0.55, 1.7, 0.34 + 2.0, 0.7, 0.3, o.roof, C.timber2, false);
  }

  function ruin(m, meta, o) {
    const w = meta.w, d = meta.d, dw = meta.doorW, timber = o.timber;
    // Zerfallenes Sockelband.
    for (let i = 0; i < 8; i++) {
      const x = -w / 2 + (i + 0.5) * w / 8, z = -d / 2 + 0.15;
      if (R() < 0.25) continue;
      m.box(x, 0.14, z, w / 8 - 0.05, 0.28 - R() * 0.12, 0.4, mul(C.stone, 0.8 + R() * 0.2), R() * 0.2, 0, R() * 0.1);
    }
    // Waende mit wechselnder Hoehe und Luecken.
    const runs = [
      [-w / 2, -d / 2 + 0.11, -w / 6, -d / 2 + 0.11, 2.3],
      [w / 5, -d / 2 + 0.11, w / 2, -d / 2 + 0.11, 1.6],
      [-w / 2 + 0.11, -d / 2, -w / 2 + 0.11, d / 6, 1.9],
      [-w / 2 + 0.11, d / 4, -w / 2 + 0.11, d / 2, 1.2],
      [w / 2 - 0.11, -d / 2, w / 2 - 0.11, d / 3, 2.5],
      [w / 2 - 0.11, d / 2 - 1.2, w / 2 - 0.11, d / 2, 1.0]
    ];
    for (const r of runs) wallRun(m, mul(o.plaster, 0.8 + R() * 0.2), o.colliders, r[0], r[1], r[2], r[3], 0.3, r[4], 0.24, mul(timber, 0.9));
    // Halb eingestuerztes Dach: ein Sparrenfeld bleibt.
    if (R() < 0.7) gableRoof(m, w * 0.55, d * 0.55, 1.6 + R(), 0.9, 0.4, mul(o.roof, 0.8), C.timber2, true);
    // Herabgefallene Balken und Steine, hoch genug, damit nichts im Boden steckt.
    for (let i = 0; i < 6; i++) {
      const x = (R() - 0.5) * w, z = (R() - 0.5) * d;
      m.box(x, 0.32 + R() * 0.2, z, 0.8 + R() * 1.2, 0.16, 0.14, C.timber2, R() * 0.4, R() * 3, R() * 0.3);
    }
    for (let i = 0; i < 7; i++) m.box((R() - 0.5) * w, 0.20, (R() - 0.5) * d, 0.35 + R() * 0.4, 0.24, 0.3 + R() * 0.3, mul(C.stone, 0.75 + R() * 0.3), R(), R() * 3, R());
    // Moos auf dem Boden.
    for (let i = 0; i < 5; i++) m.box((R() - 0.5) * w * 0.8, 0.05, (R() - 0.5) * d * 0.8, 0.8 + R(), 0.05, 0.8 + R(), C.moss);
    doorFrame(m, dw, d / 2, 0.3, 1.9, mul(timber, 0.85));
  }

  function ruinFort(m, meta, o) {
    ruin(m, meta, o);
    const w = meta.w, d = meta.d;
    // Reste eines Steinturms in der Mitte.
    m.box(0, 2.2, -d / 4, 3.0, 4.4, 3.0, mul(C.stone, 0.85));
    m.box(0, 4.5, -d / 4, 3.2, 0.2, 3.2, C.stone3);
    for (let i = 0; i < 3; i++) m.box(-1.3 + i * 1.3, 4.9, -d / 4 - 1.5, 0.7, 0.7, 0.5, mul(C.stone, 0.8));
    m.box(0, 1.6, -d / 4 + 1.55, 0.9, 1.9, 0.2, C.ink);               // Torbogen
    // Umgestuerzte Mauerteile.
    for (let i = 0; i < 4; i++) m.box(-w / 2 + 1 + i * 1.4, 0.35, d / 2 - 0.4, 1.2, 0.7, 0.5, mul(C.stone, 0.75 + R() * 0.2), 0, R() * 0.3, 0.1 * R());
    o.colliders.push({ x: 0, z: -d / 4, w: 3.0, d: 3.0, y0: 0, y1: 4.4, kind: 'tower' });
  }

  function fort(m, meta, o) {
    const w = meta.w, d = meta.d, dw = meta.doorW;
    const stone = mul(C.stone, 0.90 + R() * 0.16), stoneD = mul(C.stone2, 0.90 + R() * 0.14);
    m.box(0, 0.15, 0, w + 0.6, 0.3, d + 0.6, C.stone3);
    m.box(0, 0.31, 0, w + 0.4, 0.06, d + 0.4, stoneD);
    // Steinwaende, 0,55 dick, oben offen.
    const h = meta.wallH, y0 = 0.34;
    wallRun(m, stone, o.colliders, -w / 2, -d / 2 + 0.28, w / 2, -d / 2 + 0.28, y0, h, 0.55, stoneD);
    wallRun(m, stone, o.colliders, -w / 2 + 0.28, -d / 2, -w / 2 + 0.28, d / 2, y0, h, 0.55, stoneD);
    wallRun(m, stone, o.colliders, w / 2 - 0.28, -d / 2, w / 2 - 0.28, d / 2, y0, h, 0.55, stoneD);
    const seg = (w - dw) / 2;
    wallRun(m, stone, o.colliders, -w / 2, d / 2 - 0.28, -w / 2 + seg, d / 2 - 0.28, y0, h, 0.55, stoneD);
    wallRun(m, stone, o.colliders, w / 2 - seg, d / 2 - 0.28, w / 2, d / 2 - 0.28, y0, h, 0.55, stoneD);
    wallRun(m, stone, o.colliders, -dw / 2, d / 2 - 0.28, dw / 2, d / 2 - 0.28, y0 + 2.2, h - 2.2, 0.55, stoneD);
    // Zinnen.
    const top = y0 + h;
    for (let i = 0; i < 5; i++) {
      const x = -w / 2 + 0.3 + i * (w - 0.6) / 4;
      m.box(x, top + 0.35, -d / 2 + 0.1, 0.55, 0.7, 0.5, C.stone);
      m.box(x, top + 0.35, d / 2 - 0.1, 0.55, 0.7, 0.5, C.stone);
    }
    for (let i = 0; i < 4; i++) {
      const z = -d / 2 + 0.5 + i * (d - 1) / 3;
      m.box(-w / 2 + 0.1, top + 0.35, z, 0.5, 0.7, 0.55, C.stone);
      m.box(w / 2 - 0.1, top + 0.35, z, 0.5, 0.7, 0.55, C.stone);
    }
    // Schlitzfenster.
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
      m.box(sx * (w / 2 - 0.02), y0 + h * 0.55, sz * d * 0.24, 0.08, 1.0, 0.28, C.ink);
    }
    m.box(0, y0 + h * 0.5, d / 2 - 0.02, 0.3, 0.9, 0.08, C.ink);
    // Holztor und Verstrebung.
    m.box(0, 1.45, d / 2 + 0.05, dw - 0.1, 2.2, 0.12, C.wood2);
    m.box(0, 1.45, d / 2 + 0.12, 0.1, 2.2, 0.06, C.iron);
    for (let i = 0; i < 3; i++) m.box(0, 0.75 + i * 0.7, d / 2 + 0.12, dw - 0.2, 0.08, 0.05, C.iron);
    doorFrame(m, dw, d / 2, y0, 2.2, C.stone3);
    return { noInterior: false };
  }

  // ---- Oeffentliche API --------------------------------------------------
  const CACHE = Object.create(null);
  const T = () => window.THREE;

  function meta(type) { return TYPES[type] || TYPES.house_small; }

  function build(type, seed, opts) {
    const TH = T();
    if (!TH || !TH.BufferGeometry) return null;
    opts = opts || {};
    const m = meta(type);
    const rot = opts.rot || 0;
    const key = type + '|' + (seed | 0) + '|' + rot.toFixed(3);
    if (CACHE[key]) return CACHE[key];
    R = prng((seed | 0) * 2654435761 + 17);
    const tint = 0.86 + R() * 0.2;
    const o = {
      plaster: mul(C.plaster, tint), plaster2: mul(C.plaster2, tint), paper: C.paper,
      timber: mul(C.timber, 0.92 + R() * 0.14), roof: mul(m.kind === 'temple' ? C.tile2 : C.tile, 0.88 + R() * 0.2),
      signCol: srgb(m.sign || 0x8e3a30), colliders: []
    };
    const b = new Mesh();
    const info = { colliders: o.colliders, noInterior: false };
    if (m.kind === 'house') house(b, m, o, seed);
    else if (m.kind === 'block') block(b, m, o);
    else if (m.kind === 'smithy') smithy(b, m, o);
    else if (m.kind === 'shop') shop(b, m, o);
    else if (m.kind === 'temple') temple(b, m, o);
    else if (m.kind === 'monastery') monastery(b, m, o);
    else if (m.kind === 'ruin') {
      if (type === 'ruin_fort') ruinFort(b, m, o); else ruin(b, m, o);
    } else if (m.kind === 'fort') fort(b, m, o);
    else house(b, m, o, seed);
    // Innenraum: Moebel nur bei begehbaren Typen.
    let interior = { type: 'none', props: [], seats: [] };
    if (!info.noInterior && !/^ruin/.test(type)) {
      const it = interiorFor(m.kind);
      if (it) interior = { type: it, props: interiorProps(b, m, it), seats: seatsFor(it, m) };
    }
    // Geometrie und Kollider drehen (Gebaeude bleiben achsenparallel, wenn rot = k*90 Grad).
    if (rot) {
      const ca = Math.cos(rot), sa = Math.sin(rot);
      const p = b.p, n = b.n;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i], z = p[i + 2];
        p[i] = x * ca + z * sa; p[i + 2] = -x * sa + z * ca;
        const nx = n[i], nz = n[i + 2];
        n[i] = nx * ca + nz * sa; n[i + 2] = -nx * sa + nz * ca;
      }
      for (const c of o.colliders) {
        const nx = c.x * ca + c.z * sa, nz = -c.x * sa + c.z * ca;
        c.x = nx; c.z = nz;
        if (Math.abs(sa) > 0.5) { const t = c.w; c.w = c.d; c.d = t; }
      }
    }
    // Fuss exakt auf y = 0: schraege Daecher und herabgefallene Balken duerfen
    // nicht unter den Boden ragen.
    let minY = Infinity;
    for (let i = 1; i < b.p.length; i += 3) if (b.p[i] < minY) minY = b.p[i];
    if (minY < 0) {
      for (let i = 1; i < b.p.length; i += 3) b.p[i] -= minY;
      for (const c of o.colliders) { c.y0 -= minY; c.y1 -= minY; }
    }
    const geom = b.geo();
    if (!geom || !geom.attributes || !geom.attributes.position) return null;
    geom.computeBoundingBox && geom.computeBoundingBox();
    const bb = geom.boundingBox;
    const h = bb ? bb.max.y : m.h;
    // Tuerblatt separat, damit die Animation es um die Angel drehen kann.
    const leaf = new Mesh();
    const dw = m.doorW;
    leaf.box(dw / 2, 0, 0, dw, 2.05, 0.07, mul(C.wood2, 0.95));
    leaf.box(dw / 2, 0, 0.045, dw - 0.1, 1.9, 0.02, mul(C.wood, 0.9));
    for (let i = 0; i < 3; i++) leaf.box(dw / 2, -0.45 + i * 0.6, 0.06, dw - 0.18, 0.06, 0.02, C.iron);
    const leafGeo = leaf.geo();
    const res = {
      type: type, seed: seed | 0, w: m.w, d: m.d, h: h, tris: b.p.length / 9,
      geometry: geom, colliders: o.colliders,
      door: { x: 0, y0: 0.34, y1: 2.15, z: m.d / 2, w: dw, hinge: 'left', angle: 1.3 },
      doorLeaf: { geometry: leafGeo, tris: leaf.p.length / 9, hingeX: -dw / 2, z: m.d / 2 - 0.02, h: 2.05, w: dw },
      interior: interior
    };
    CACHE[key] = res;
    return res;
  }

  function interiorFor(kind) {
    if (kind === 'smithy') return 'smithy';
    if (kind === 'shop') return 'shop';
    if (kind === 'temple') return 'temple';
    if (kind === 'house') return 'house';
    if (kind === 'block') return 'house';
    if (kind === 'monastery') return 'temple';
    if (kind === 'fort') return 'fort';
    return '';
  }
  function interiorProps(b, m, kind) {
    // Eigene kleine Moebel, gleiche Idee wie js/world.js roomFurnishings.
    const it = interior(b, kind, m.w, m.d, m.doorW);
    return it.props;
  }
  function seatsFor(kind, m) {
    if (kind === 'temple') return [{ x: 0, z: 0.4 }];
    if (kind === 'shop') return [{ x: 0, z: m.d / 2 - 2.0 }];
    return [{ x: m.w / 4, z: 0.8 }];
  }

  // ---- 2D-Rueckfall ------------------------------------------------------
  function draw2d(ctx, px, py, scale, type, seed) {
    if (!ctx) return;
    const m = meta(type), s = Math.max(0.4, scale || 1), r = prng((seed | 0) + 3);
    const w = m.w * s, d = m.d * s, h = m.h * s * 0.55;
    ctx.save();
    ctx.translate(px, py);
    // Schatten und Sockel.
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, d * 0.32, w * 0.56, d * 0.28, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#6f6a5e'; ctx.fillRect(-w / 2 - s * 0.2, d * 0.30, w + s * 0.4, Math.max(2, s * 0.5));
    // Dachflaeche als Trapez mit First.
    const roof = type === 'temple' || type === 'monastery' ? '#4d545e' : type.indexOf('ruin') === 0 ? '#4d4a42'
      : type === 'chinese_block' ? '#3c3f47' : type === 'fort_tower' ? '#8d887a' : (type.indexOf('merchant') === 0 ? '#5b4a3a' : '#3f434c');
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(-w * 0.62, d * 0.16); ctx.lineTo(-w * 0.42, -h * 0.72);
    ctx.lineTo(w * 0.42, -h * 0.72); ctx.lineTo(w * 0.62, d * 0.16);
    ctx.closePath(); ctx.fill();
    // First und Traufe.
    ctx.strokeStyle = '#2b2b30'; ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.beginPath(); ctx.moveTo(-w * 0.42, -h * 0.72); ctx.lineTo(w * 0.42, -h * 0.72); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.moveTo(-w * 0.62, d * 0.16); ctx.lineTo(w * 0.62, d * 0.16); ctx.stroke();
    // Vorderwand mit Tuer und Fenstern.
    if (type.indexOf('ruin') !== 0) {
      ctx.fillStyle = type === 'fort_tower' ? '#8d887a' : '#d7cdb2';
      ctx.fillRect(-w * 0.42, d * 0.02, w * 0.84, h * 0.62);
      ctx.fillStyle = '#3a2f24';
      ctx.fillRect(-w * 0.07, d * 0.30, w * 0.14, h * 0.34);
      ctx.fillStyle = 'rgba(233,226,206,.85)';
      ctx.fillRect(-w * 0.32, d * 0.10, w * 0.12, h * 0.2);
      ctx.fillRect(w * 0.20, d * 0.10, w * 0.12, h * 0.2);
      if (type.indexOf('merchant') === 0) {
        ctx.fillStyle = '#9c3f36';
        ctx.fillRect(-w * 0.5, d * 0.0, w, Math.max(2, s * 0.35));
        ctx.fillStyle = '#2b2b30';
        ctx.fillRect(w * 0.34, -h * 0.3, Math.max(3, s * 0.5), Math.max(3, s * 0.35));
      }
      if (type === 'smithy') {
        ctx.fillStyle = '#4a4c55'; ctx.fillRect(w * 0.18, d * 0.22, w * 0.12, h * 0.14);
        ctx.fillStyle = '#d9782e'; ctx.fillRect(-w * 0.42, d * 0.18, w * 0.1, h * 0.12);
      }
      if (type === 'fort_tower' || type === 'chinese_block') {
        ctx.fillStyle = '#8d887a';
        for (let i = 0; i < 4; i++) ctx.fillRect(-w * 0.44 + i * w * 0.25, -h * 0.86, w * 0.12, h * 0.12);
      }
    } else {
      // Ruine: unregelmaessige Mauerreste.
      ctx.fillStyle = '#7a7466';
      for (let i = 0; i < 5; i++) {
        const bw = w * (0.1 + r() * 0.16), bh = h * (0.12 + r() * 0.4);
        ctx.fillRect(-w * 0.44 + i * w * 0.18, d * 0.16 - bh, bw, bh);
      }
      ctx.strokeStyle = '#3a2f24'; ctx.lineWidth = Math.max(1, s * 0.1);
      ctx.beginPath(); ctx.moveTo(-w * 0.3, -h * 0.5); ctx.lineTo(w * 0.1, -h * 0.2); ctx.stroke();
    }
    ctx.restore();
  }

  // ---- Standorte ---------------------------------------------------------
  // Kompaktfassung von data/buildings.json; benutzt nur, wenn SW.Data fehlt
  // (z. B. Test, alter Spielstand ohne neues Buendel).
  const FALLBACK = [
    ['house_small', 898, 1174, 0, 1037], ['chinese_block', 1521, 774, 1, 1074], ['merchant_herb', 2515, 443, 2, 1111],
    ['temple', 442, 1733, 3, 1148], ['ruin_fort', 3336, 1533, 3, 1185], ['house_medium', 1809, 1704, 3, 1222],
    ['smithy', 728, 2272, 2, 1259], ['merchant_weapon', 2701, 2349, 2, 1296], ['monastery', 1343, 1167, 1, 1333],
    ['fort_tower', 2277, 1006, 0, 1370], ['house_tall', 1320, 1985, 1, 1407], ['merchant_general', 734, 710, 2, 1444],
    ['merchant_armor', 3033, 802, 3, 1481], ['ruin_house', 1153, 2507, 0, 1518], ['house_medium', 1969, 2607, 2, 1555],
    ['smithy', 2873, 1915, 1, 1592], ['merchant_weapon', 2918, 1950, 1, 1629], ['monastery', 2693, 1928, 3, 1666],
    ['fort_tower', 2842, 1826, 1, 1703], ['house_tall', 121, 1100, 0, 1740], ['merchant_general', 3487, 2273, 2, 1777],
    ['merchant_armor', 1532, 2936, 2, 1814], ['ruin_house', 2168, 2079, 3, 1851], ['house_small', 2335, 1542, 2, 1888],
    ['chinese_block', 238, 2231, 0, 1925], ['merchant_herb', 1828, 1180, 0, 1962], ['temple', 2446, 2756, 1, 1999],
    ['ruin_fort', 666, 1527, 2, 2036], ['house_tall', 1033, 1594, 0, 2073], ['merchant_general', 3656, 1888, 0, 2110],
    ['merchant_armor', 478, 1301, 3, 2147], ['ruin_house', 3128, 2439, 3, 2184], ['house_small', 1417, 1568, 0, 2221],
    ['chinese_block', 4349, 1472, 3, 2258], ['merchant_herb', 4190, 2501, 0, 2295], ['temple', 5584, 2109, 1, 2332],
    ['ruin_fort', 3159, 2639, 3, 2369], ['house_medium', 1855, 4365, 2, 2406], ['smithy', 5587, 3846, 3, 2443],
    ['merchant_weapon', 895, 1164, 1, 2480], ['monastery', 1532, 785, 2, 2517], ['fort_tower', 2506, 444, 2, 2554],
    ['chinese_block', 462, 1726, 1, 2591], ['merchant_herb', 3340, 1549, 3, 2628], ['temple', 1798, 1685, 3, 2665],
    ['ruin_fort', 735, 2280, 0, 2702], ['house_medium', 2685, 2356, 0, 2739], ['smithy', 1353, 1158, 2, 2776],
    ['merchant_weapon', 2285, 1020, 1, 2813], ['monastery', 1298, 1979, 1, 2850], ['fort_tower', 748, 708, 1, 2887],
    ['house_tall', 3018, 812, 2, 2924], ['merchant_general', 1147, 2514, 0, 2961], ['merchant_armor', 1980, 2609, 2, 2998],
    ['ruin_house', 2853, 1912, 0, 3035], ['house_small', 2927, 1939, 0, 3072], ['smithy', 2698, 1944, 0, 3109],
    ['merchant_weapon', 2833, 1818, 1, 3146], ['monastery', 125, 1111, 0, 3183], ['fort_tower', 3478, 2271, 0, 3220],
    ['house_tall', 1535, 2922, 3, 3257], ['merchant_general', 2175, 2099, 3, 3294], ['merchant_armor', 2315, 1536, 2, 3331],
    ['ruin_house', 251, 2231, 1, 3368]
  ];

  function dataSites() {
    const d = window.SW && window.SW.Data && window.SW.Data.buildings;
    const list = d && (d.sites || d);
    if (Array.isArray(list) && list.length) return list;
    return FALLBACK.map((r) => ({ type: r[0], x: r[1], y: r[2], rot: r[3] * Math.PI / 2, seed: r[4] }));
  }
  function sites() {
    return dataSites().filter(s => s && TYPES[s.type]).map(s => ({
      id: s.id, type: s.type, x: +s.x, y: +s.y, rot: +s.rot || 0, seed: (s.seed | 0) || 1
    }));
  }

  // Prueft einen Standort gegen Gelaende und vorhandene Strukturen. Ohne Welt
  // (Node-Test) gilt der Standort als gueltig.
  function validSite(site) {
    const W = window.SW && SW.World;
    const m = meta(site.type), x = site.x, y = site.y;
    if (!W || !W.t) return true;
    const Tt = W.T || {};
    if (!/^ruin|^fort/.test(site.type)) {
      // Ein Gebaeude braucht begehbaren Boden an allen vier Ecken und in der Mitte.
      for (const q of [[0, 0], [-m.w / 2, -m.d / 2], [m.w / 2, -m.d / 2], [-m.w / 2, m.d / 2], [m.w / 2, m.d / 2]]) {
        const t = W.t(Math.floor(x + q[0]), Math.floor(y + q[1]));
        if (t === Tt.WATER || t === Tt.DEEP || t === Tt.SEA || t === Tt.ROCK || t === Tt.WALL || t === Tt.LAVA || t === Tt.BRIDGE) return false;
      }
    }
    if (W.solid) {
      for (const q of [[0, 0], [-m.w / 2 + 0.5, -m.d / 2 + 0.5], [m.w / 2 - 0.5, m.d / 2 - 0.5]]) {
        if (W.solid(Math.floor(x + q[0]), Math.floor(y + q[1]))) return false;
      }
    }
    if (W.S) for (const s of W.S) {
      if (x + m.w / 2 > s.x && x - m.w / 2 < s.x + s.w && y + m.d / 2 > s.y && y - m.d / 2 < s.y + s.h) return false;
    }
    return true;
  }

  // Platzierte Standorte: nur die, die auf begehbarem Boden frei sind.
  function placed() {
    return sites().filter(validSite).map(s => {
      const m = meta(s.type);
      return { id: s.id, type: s.type, x: s.x - m.w / 2, y: s.y - m.d / 2, rot: s.rot, seed: s.seed, w: m.w, d: m.d };
    });
  }

  window.SW = window.SW || {};
  window.SW.Buildings = {
    version: '1.0.0',
    types: TYPES,
    build: build,
    draw2d: draw2d,
    sites: sites,
    placed: placed,
    validSite: validSite,
    meta: meta,
    list: function () { return Object.keys(TYPES); }
  };
})();
