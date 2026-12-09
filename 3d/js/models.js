'use strict';
// 3D-Modelle (S3 Objekte, S4 Figuren): reine Koerper aus Primitiven, keine Spiellogik.
// Objekte werden zu EINEM Geometriestueck mit Backfarben zusammengekopiert, damit die
// Welt sie mit wenigen Draw-Calls instanziert zeichnen kann.
// Figuren bestehen aus wenigen verschmolzenen Teilen (2 Beine, Rumpf, 2 Arme) und
// brauchen damit rund 5 Draw-Calls statt einem pro Koerperteil.
SW.Models = (function () {
  const M = {}, cache = {};
  const T = () => window.THREE;
  let MAT = null;

  // Ein gemeinsames Material fuer alle Figuren/Objekte (Farbe kommt aus den Vertex-Farben).
  M.material = function () { return MAT || (MAT = new (T().MeshLambertMaterial)({ vertexColors: true })); };

  // ---- Geometrie-Helfer -------------------------------------------------
  function paint(g, hex) {
    const c = new (T().Color)(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new (T().BufferAttribute)(a, 3));
    return g;
  }
  function part(geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new (T().Matrix4)().compose(
      new (T().Vector3)(x || 0, y || 0, z || 0),
      new (T().Quaternion)().setFromEuler(new (T().Euler)(rx || 0, ry || 0, rz || 0)),
      new (T().Vector3)(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    return paint(g, hex);
  }
  function merge(list) {
    let n = 0;
    for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const g of list) {
      const p = g.attributes.position.array, nn = g.attributes.normal.array, cc = g.attributes.color.array, k = g.attributes.position.count * 3;
      pos.set(p, o); nor.set(nn, o); col.set(cc, o); o += k;
      g.dispose();
    }
    const out = new (T().BufferGeometry)();
    out.setAttribute('position', new (T().BufferAttribute)(pos, 3));
    out.setAttribute('normal', new (T().BufferAttribute)(nor, 3));
    out.setAttribute('color', new (T().BufferAttribute)(col, 3));
    out.computeBoundingSphere();
    return out;
  }
  // Gleichmaessig auf eine Zielhoehe bringen: Baumgrundformen sind in kleinen Einheiten
  // gebaut; die Welt skaliert sie danach noch mit .82-1.32 (bzw. 3-4 fuer Riesenbaeume).
  function fitHeight(g, target) {
    g.computeBoundingBox();
    const bb = g.boundingBox, h = Math.max(.001, bb.max.y - Math.min(0, bb.min.y));
    const k = target / h, a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) { a[i] *= k; a[i + 1] *= k; a[i + 2] *= k; }
    g.attributes.position.needsUpdate = true;
    g.computeBoundingBox();
    return g;
  }
  // Stufe A: AO-Andeutung per Vertexfarbe - unten dunkler, oben unveraendert.
  // Keine zusaetzlichen Draw-Calls, nur eine Farbkorrektur auf vorhandenen Eckpunkten.
  function shadeLow(g, yTop, k) {
    const p = g.attributes.position, c = g.attributes.color;
    if (!p || !c) return g;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), t = Math.max(0, Math.min(1, (yTop - y) / yTop)), f = 1 - k * t * t;
      c.setX(i, c.getX(i) * f); c.setY(i, c.getY(i) * f); c.setZ(i, c.getZ(i) * f);
    }
    c.needsUpdate = true;
    return g;
  }
  const G = () => T();
  function box(w, h, d) { return new (G().BoxGeometry)(w, h, d); }
  function cyl(a, b, h, s) { return new (G().CylinderGeometry)(a, b, h, s || 8); }
  function cone(r, h, s) { return new (G().ConeGeometry)(r, h, s || 8); }
  function ico(r, d) { return new (G().IcosahedronGeometry)(r, d || 0); }
  function sph(r) { return new (G().SphereGeometry)(r, 10, 8); }
  function torus(r, t, seg) { return new (G().TorusGeometry)(r, t, 5, seg || 12); }
  const mesh = list => new (G().Mesh)(merge(list), M.material());

  const WOOD = 0x4a3626, BARK = 0x584431, STONE = 0x76736b, PLASTER = 0xd9d0b6;
  const IRON = 0x53555f, GOLD = 0xc9a03c, PAPER = 0xe9e2ce, SKIN = 0xd8b48a, BLADE = 0xdfe4ea;

  // ---- Objekte (S3) -----------------------------------------------------
  function propPine(v) {
    const L = [], lean = (v - .5) * .07;
    L.push(part(cyl(.15, .21, .18, 6), BARK, 0, .09, 0));                                  // Wurzelansatz
    L.push(part(cyl(.06, .13, 1.2, 6), WOOD, lean * .2, .62, 0, lean, 0, 0));              // Stamm
    for (const s of [-1, 1]) L.push(part(cone(.2, .34, 5), BARK, s * .13, .02, .04, 0, 0, s * 1.35)); // Wurzeln
    const layers = [[.66, 1.02, 1.16, 0x2a5028], [.56, .92, 1.52, 0x30592c], [.46, .82, 1.86, 0x356331], [.34, .7, 2.18, 0x3b6b34], [.2, .52, 2.42, 0x447a38]];
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      L.push(part(cone(l[0], l[1], 7), l[3], (i % 2 ? .035 : -.035), l[2], (i % 3 ? .02 : -.02), 0, v * 6.28 + i * .9, i % 2 ? .04 : -.04));
    }
    for (const s of [-1, 1]) L.push(part(cone(.26, .44, 5), 0x2e562b, s * .36, 1.3 + (s > 0 ? .2 : 0), .06, 0, 0, s * 1.2)); // Zweige
    L.push(part(cone(.1, .3, 5), 0x4a7d3c, 0, 2.66, 0));                                   // Spitze
    return merge(L);
  }

  function propBroad(v) {
    const L = [], green = [0x2f6129, 0x35682f, 0x3d7336, 0x2e5c2a, 0x427a38];
    L.push(part(cyl(.15, .22, .2, 6), BARK, 0, .1, 0));
    L.push(part(cyl(.08, .16, .95, 6), WOOD, 0, .52, 0, (v - .5) * .06, 0, 0));
    L.push(part(cyl(.05, .08, .55, 5), WOOD, .16, 1.15, .04, 0, 0, -.75));                 // Gabel
    L.push(part(cyl(.05, .08, .5, 5), WOOD, -.14, 1.2, -.03, .2, 0, .85));
    const clusters = [[0, 1.42, 0, .6, 0], [.4, 1.2, .18, .44, 1], [-.36, 1.26, -.2, .4, 3], [.12, 1.5, -.34, .38, 2], [-.2, 1.55, .3, .34, 4], [.02, 1.92, .02, .3, 1], [.52, 1.5, -.24, .27, 2], [-.5, 1.42, .26, .25, 0]];
    for (const c of clusters) L.push(part(ico(c[3]), green[c[4]], c[0], c[1], c[2], 0, v * 6.28 + c[0], 0));
    L.push(part(ico(.22), 0x467f3a, .3, .98, -.16));                                        // unterer Busch
    return merge(L);
  }

  function propSakura(v) {
    const L = [], pink = [0xd99cb4, 0xdfa0b8, 0xe8b2c6, 0xd690aa, 0xf0c4d4];
    L.push(part(cyl(.14, .2, .18, 6), 0x4a3630, 0, .09, 0));
    L.push(part(cyl(.08, .16, 1.0, 6), 0x5a4038, 0, .52, 0, (v - .5) * .08, 0, .05));
    L.push(part(cyl(.04, .07, .6, 5), 0x5a4038, .2, 1.22, .05, 0, 0, -.8));
    L.push(part(cyl(.04, .07, .55, 5), 0x5a4038, -.18, 1.3, -.06, .25, 0, .85));
    const clots = [[0, 1.42, 0, .56, 0], [.4, 1.2, .16, .42, 1], [-.34, 1.26, -.18, .38, 3], [.06, 1.86, .02, .32, 4], [.56, 1.44, -.2, .26, 2], [-.52, 1.5, .22, .26, 1], [.3, 1.66, .3, .2, 0]];
    for (const c of clots) L.push(part(ico(c[3]), pink[c[4]], c[0], c[1], c[2], 0, v * 6.28 + c[0] * 2, 0));
    L.push(part(ico(.19), pink[4], -.24, 1.0, .18));                                        // haengende Bluete
    L.push(part(ico(.15), pink[2], .28, .96, -.14));
    return merge(L);
  }

  function propDead(v) {
    const L = [];
    L.push(part(cyl(.16, .22, .18, 6), BARK, 0, .09, 0));
    L.push(part(cyl(.07, .17, 1.5, 6), BARK, 0, .78, 0, .05, 0, .04));
    L.push(part(cyl(.035, .07, 1.0, 5), BARK, .3, 1.5, .04, 0, 0, -.85));
    L.push(part(cyl(.035, .07, .9, 5), BARK, -.27, 1.62, -.06, .4, 0, .95));
    L.push(part(cyl(.025, .05, .55, 5), BARK, .38, 1.98, .1, 0, .4, -1.25));                // duennes Reisig
    L.push(part(cyl(.04, .06, .3, 5), BARK, -.05, 1.3, .14, 1.2, 0, .2));                   // Stummel
    for (const s of [-1, 1]) L.push(part(cone(.17, .3, 5), BARK, s * .14, .02, .02, 0, 0, s * 1.3));
    return merge(L);
  }

  function propBamboo(v) {
    const L = [], culm = 0x7a9a3f, node = 0x6a8a36, leaf = 0x8fae48;
    for (let i = 0; i < 5; i++) {
      const a = v * 6.28 + i * 1.42, r = i ? .17 + (i % 2) * .07 : 0, h = 2.25 + (i % 3) * .38;
      const lean = (i % 2 ? .05 : -.04);
      L.push(part(cyl(.045, .055, h, 5), culm, Math.cos(a) * r, h / 2, Math.sin(a) * r, lean, a, lean));
      for (let k = 1; k <= 3; k++) L.push(part(cyl(.058, .058, .03, 5), node, Math.cos(a) * r, k * h / 3.4, Math.sin(a) * r));
      L.push(part(cone(.15, .46, 5), leaf, Math.cos(a) * r, h - .1, Math.sin(a) * r, 0, a, 1.15));
      L.push(part(cone(.11, .34, 5), leaf, Math.cos(a) * r + .12, h - .3, Math.sin(a) * r, .4, a + 1, .9));
    }
    return merge(L);
  }

  function propRock(v) {
    const L = [];
    L.push(part(ico(.62), STONE, 0, .34, 0, .3, v * 6.28, 0, 1, .78, 1));
    L.push(part(ico(.36), 0x807d74, .46, .2, .18, 0, v * 4, .4));
    L.push(part(ico(.26), 0x63615a, -.4, .16, -.22));
    L.push(part(ico(.18), 0x8a8880, .05, .62, -.12, .2, v * 3, .2, 1.2, .7, 1));            // Kuppe
    L.push(part(box(.05, .22, .4), 0x4f4d47, -.14, .3, .3, .3, 0, .2));                    // Riss
    L.push(part(ico(.11), 0x5f6b46, .18, .56, .1, 0, 0, 0, 1.4, .5, 1.4));                 // Moos
    return merge(L);
  }

  // 12b: Karst-Saeule (Guilin/Avatar). Grundform: Fuss bei y=0, Spitze bei y=1, Radius 1
  // (Fuss 1.18). Die Welt setzt scale.set(radiusKacheln, hoeheEinheiten, radiusKacheln),
  // daraus werden 80-250 Einheiten hohe, duenne Felstuerme (Verhaeltnis > 10:1).
  function propPillar(v) {
    const L = [], bands = [0x7b7770, 0x8a8578, 0x6c675e, 0x827c70, 0x7a6f62];
    const R0 = [1.18, 1.0, .9, .8, .68], R1 = [1.0, .9, .8, .68, .55];
    let y = 0;
    for (let i = 0; i < 5; i++) {                        // Fuellung in Schichten
      const h = i ? .21 : .16, g = new (G().CylinderGeometry)(R1[i], R0[i], h, 9, 2);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {                // Felskanten: Radius je Winkel leicht rau
        const x = p.getX(k), z = p.getZ(k), rad = Math.hypot(x, z);
        if (rad < .04) continue;
        const a = Math.atan2(z, x);
        const n = 1 + Math.sin(a * 3 + i * 1.7 + v * 9) * .07 + Math.sin(a * 7 - i * 2.3 + v * 4) * .045;
        p.setX(k, x * n); p.setZ(k, z * n);
      }
      p.needsUpdate = true; g.computeVertexNormals();
      const lean = (v - .5) * .5 * (y + h);              // leichte Biegung/Neigung nach oben
      L.push(part(g, bands[i % bands.length], lean, y + h / 2, lean * .5, 0, v * 6.28 + i * .4, 0));
      y += h;
    }
    const bx = (v - .5) * .5;
    L.push(part(ico(.52), 0x8d877a, bx, y - .02, 0, 0, v * 3, 0, 1, .3, 1));                  // abgerundete Kuppe
    L.push(part(ico(.3), 0x62704a, bx + .12, y + .02, -.1, 0, v * 5, 0, 1.3, .4, 1.2));      // Moos/Gras oben
    L.push(part(ico(.11), 0x4e6a34, bx - .18, y + .05, .12, 0, 0, 0, 1.5, .6, 1.5));
    L.push(part(cone(.16, .2, 5), 0x3f6b2e, bx + .02, y + .02, 0, 0, v * 4, .1));            // kleiner Busch
    L.push(part(ico(.14), 0x5c6650, bx + .46, .58, .3, 0, v * 2, 0, 1.4, .5, 1.2));           // Absatz-Bewuchs
    L.push(part(ico(.1), 0x62704a, bx - .4, .3, -.36, 0, 0, 0, 1.3, .5, 1.3));
    return merge(L);
  }

  function propTorii(v) {
    const L = [], red = 0xb5352b, dark = 0x8f2a22;
    L.push(part(cyl(.16, .18, .2, 6), STONE, -.8, .1, 0));                                  // Steinsockel
    L.push(part(cyl(.16, .18, .2, 6), STONE, .8, .1, 0));
    L.push(part(cyl(.09, .11, 2.2, 8), red, -.8, 1.12, 0, 0, 0, .018));                     // Pfeiler, leicht geneigt
    L.push(part(cyl(.09, .11, 2.2, 8), red, .8, 1.12, 0, 0, 0, -.018));
    L.push(part(box(.34, .14, .12), dark, -.8, 1.9, .13));                                  // Halter
    L.push(part(box(.34, .14, .12), dark, .8, 1.9, .13));
    L.push(part(box(1.86, .13, .14), red, 0, 1.72, 0));                                     // Nuki
    L.push(part(box(2.12, .14, .2), red, 0, 2.14, 0));                                      // Shimaki
    L.push(part(box(.62, .18, .18), dark, 0, 2.16, 0));                                     // Plakette
    L.push(part(box(1.6, .1, .26), dark, 0, 2.35, 0, 0, 0, .035));                          // Kasagi, gebogen
    for (const s of [-1, 1]) {
      L.push(part(box(.5, .1, .26), dark, s * .72, 2.38, 0, 0, 0, s * .16));                // Fluegelspitzen
      L.push(part(box(.14, .5, .14), red, s * .52, 1.45, 0));                               // Gitterstrebe
    }
    return merge(L);
  }

  function propLantern(v) {
    const L = [], light = 0xd8c48a;
    L.push(part(box(.42, .1, .42), 0x6f6c64, 0, .05, 0));
    L.push(part(cyl(.2, .26, .1, 6), STONE, 0, .15, 0));
    L.push(part(cyl(.1, .12, .52, 6), STONE, 0, .45, 0));
    L.push(part(cyl(.17, .17, .07, 6), STONE, 0, .73, 0));                                  // Sims
    L.push(part(box(.3, .24, .3), 0x8a8578, 0, .86, 0));
    for (const d of [[.17, 0], [-.17, 0], [0, .17], [0, -.17]]) L.push(part(box(.05, .14, .05), 0x3a362e, d[0], .86, d[1])); // Fensterrahmen
    L.push(part(box(.24, .16, .24), light, 0, .86, 0, 0, 0, 0, .8, 1, .8));
    L.push(part(box(.34, .05, .34), STONE, 0, 1.0, 0));
    L.push(part(cone(.3, .24, 4), 0x76736b, 0, 1.13, 0, 0, Math.PI / 4, 0));
    L.push(part(ico(.055), STONE, 0, 1.28, 0));
    L.push(part(ico(.07), 0x62704a, -.12, .08, .12, 0, 0, 0, 1.6, .5, 1.6));                // Moos
    return merge(L);
  }

  // 0.91: Reisfeld (Grundflaeche 1x1 im Modell, Welt skaliert mit 4): zwei Becken mit
  // Schlammdaemmen, getruebtem Wasser und Setzlingen.
  function propPaddy(v) {
    const L = [], mud = 0x6a563c, mud2 = 0x7b6647, water = 0x4f7f6a, rice = 0x74a046, rice2 = 0x8ab04e;
    const dike = (x, z, w, d) => L.push(part(box(w, .13, d), mud, x, .065, z));
    dike(0, -.44, 1, .12); dike(0, .44, 1, .12); dike(-.44, 0, .12, 1); dike(.44, 0, .12, 1);
    dike(0, 0, .1, .88);                                                                  // Mitteldaemm
    L.push(part(box(.86, .03, .4), water, 0, .1, -.23));                                  // Wasser
    L.push(part(box(.86, .03, .4), water, 0, .1, .23));
    for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const c = (i + j) % 2 ? rice : rice2;
      L.push(part(cone(.05, .2 + ((i + j) % 3) * .03, 4), c, -.28 + i * .28, .21, sz * .28 + (j - .5) * .12));
    }
    L.push(part(box(.1, .16, .3), 0x8f7a52, .42, .16, .3, .2, 0, 0));                     // Reishaufen
    return merge(L);
  }
  // Holzzulauf (Wasserkanal) fuer die Felder, 1x1 im Modell, laengs skaliert.
  function propCanal(v) {
    const L = [], wood = 0x5a4630, wood2 = 0x6d573c, water = 0x4f7f6a;
    L.push(part(box(1, .16, .09), wood, 0, .08, -.13));
    L.push(part(box(1, .16, .09), wood, 0, .08, .13));
    L.push(part(box(.98, .05, .18), water, 0, .11, 0));
    L.push(part(box(.14, .34, .3), wood2, -.42, .14, 0));                                  // Stuetze
    L.push(part(box(.14, .34, .3), wood2, .42, .14, 0));
    L.push(part(box(1.04, .06, .04), wood2, 0, .2, -.14));
    L.push(part(box(1.04, .06, .04), wood2, 0, .2, .14));
    return merge(L);
  }
  // Sekisho (Grenzposten): Tor mit Dach, Palisade und Wachhütte. In Welteinheiten gebaut.
  function propSekisho(v) {
    const L = [], wood = 0x5a4028, wood2 = 0x6f5334, roof = 0x3a3228, paper = 0xd8d0b0;
    for (const s of [-1, 1]) {
      L.push(part(box(.22, 3.2, .22), wood, s * 1.5, 1.6, 0));                            // Torpfeiler
      L.push(part(box(.3, .16, .3), 0x7a7568, s * 1.5, .08, 0));
      for (let i = 0; i < 4; i++) L.push(part(box(.14, 1.5, .14), wood2, s * (2.4 + i * .8), .75, 0)); // Palisade
      L.push(part(box(2.6, .1, .09), wood2, s * (2.4 + 1.2), 1.2, 0));
      L.push(part(box(2.6, .1, .09), wood2, s * (2.4 + 1.2), .55, 0));
    }
    L.push(part(box(3.4, .2, .26), wood, 0, 3.15, 0));                                     // Querbalken
    L.push(part(cone(2.1, .5, 4), roof, 0, 3.5, 0, 0, Math.PI / 4, 0));                   // Tor-Dach
    L.push(part(box(1.05, .12, .8), 0x8a5a2e, 0, 3.02, 0));                                // Namensschild
    L.push(part(box(.22, .7, .05), 0x2a2318, 0, 2.1, .05));                                // Haengendes Brett
    for (const s of [-1, 1]) {                                                             // Wachhütte
      const x = s * 3.4;
      L.push(part(box(1.8, .08, 1.8), 0x8a8578, x, .04, 1.4));
      L.push(part(box(1.7, 1.3, 1.7), paper, x, .7, 1.4));
      for (const a of [-1, 1]) for (const b of [-1, 1]) L.push(part(box(.1, 1.4, .1), wood, x + a * .8, .7, 1.4 + b * .8));
      L.push(part(cone(1.5, .6, 4), roof, x, 1.65, 1.4, 0, Math.PI / 4, 0));
      L.push(part(box(.5, .8, .06), 0x2a2318, x, .5, 2.26));                               // Tuer
    }
    L.push(part(box(.16, 1.6, .16), wood2, 2.6, .8, -1.0));                                // Fahnenmast
    L.push(part(box(.06, 1.1, .7), 0xb5352b, 2.6, 1.1, -1.5));                             // Banner
    return merge(L);
  }
  // Teehaus am Weg: offene Hütte, Bank, roter Sonnenschirm, Laterne.
  function propTeahouse(v) {
    const L = [], wood = 0x5a4028, paper = 0xd8d0b0, roof = 0x4a3a2e, red = 0xb5413a;
    L.push(part(box(3, .1, 2.4), 0x8a8578, 0, .05, 0));                                    // Podest
    for (const a of [-1, 1]) for (const b of [-1, 1]) L.push(part(box(.14, 1.9, .14), wood, a * 1.3, .95, b * 1.0));
    L.push(part(box(2.8, .14, .14), wood, 0, 1.9, 1.0));                                   // Balken
    L.push(part(box(2.8, .14, .14), wood, 0, 1.9, -1.0));
    L.push(part(box(.14, .14, 2.2), wood, 1.3, 1.9, 0));
    L.push(part(cone(2.3, .75, 4), roof, 0, 2.3, 0, 0, Math.PI / 4, 0));                   // Dach
    L.push(part(box(.1, .9, 1.6), paper, -1.3, 1.25, 0, 0, 0, .02));                       // Rueckwand
    L.push(part(box(2.4, .09, .6), wood, 0, .6, .7));                                      // Bank
    for (const s of [-.8, .8]) L.push(part(box(.12, .55, .12), wood, s, .3, .7));
    L.push(part(cyl(.05, .06, 1.9, 6), wood, 1.9, .95, 1.2));                              // Schirmstange
    L.push(part(cone(1.5, .5, 8), red, 1.9, 2.05, 1.2));                                   // Sonnenschirm
    L.push(part(cyl(.16, .16, .1, 8), 0x2a2318, 1.9, .55, 1.2));                           // Tisch
    L.push(part(cyl(.06, .06, .5, 6), wood, 1.9, .32, 1.2));
    L.push(part(box(.26, .28, .26), 0xd8c48a, -1.0, 1.8, 1.0));                            // Laterne
    return merge(L);
  }
  // Komainu (Löwenhund) und Jizo-Statue mit rotem Lätzchen.
  function propKomainu(v) {
    const L = [], stone = 0x8a8778, stone2 = 0x76736a, mane = 0x6f6c62;
    L.push(part(box(.8, .6, .8), 0x7e7b70, 0, .3, 0));                                     // Sockel
    L.push(part(box(.66, .1, .66), stone2, 0, .64, 0));
    L.push(part(ico(.3), stone, 0, .95, 0, 0, v * 6.28, 0, 1.1, .9, 1.4));                 // Koerper
    L.push(part(ico(.24), stone, 0, 1.25, .22));                                           // Kopf
    L.push(part(ico(.13), mane, 0, 1.3, .04, 0, 0, 0, 1.3, 1.1, 1.1));                     // Maehne
    L.push(part(box(.09, .16, .09), stone, -.13, 1.42, .38));                              // Ohren
    L.push(part(box(.09, .16, .09), stone, .13, 1.42, .38));
    L.push(part(box(.07, .05, .05), 0x3a362e, -.09, 1.29, .43));                           // Augen
    L.push(part(box(.07, .05, .05), 0x3a362e, .09, 1.29, .43));
    L.push(part(cone(.14, .3, 4), mane, 0, 1.15, -.3, 0, 0, .4));                          // Schwanz
    return merge(L);
  }
  function propJizo(v) {
    const L = [], stone = 0x9a978c, stone2 = 0x817e74, red = 0xa8352e, red2 = 0xc0483c;
    L.push(part(box(.36, .12, .36), stone2, 0, .06, 0));
    L.push(part(ico(.17), stone, 0, .32, 0, 0, 0, 0, 1, 1.3, 1));                          // Koerper
    L.push(part(ico(.13), stone, 0, .58, 0));                                              // Kopf
    L.push(part(cone(.15, .2, 6), 0x6f6c62, 0, .66, 0));                                   // Steinhut
    L.push(part(box(.26, .16, .2), red, 0, .38, -.06));                                    // Lätzchen
    L.push(part(box(.06, .2, .05), red2, -.13, .32, .12));                                 // Arme
    L.push(part(box(.06, .2, .05), red2, .13, .32, .12));
    if (v > .5) L.push(part(ico(.07), 0xd8c48a, .2, .12, .16));                            // Opfergabe
    return merge(L);
  }
  // Chozuya: Waschbecken mit Dach und Bambusschöpfer.
  function propChozuya(v) {
    const L = [], wood = 0x5a4028, stone = 0x8a8778, stone2 = 0x74716a, water = 0x5f8f88, roof = 0x3f3a30;
    L.push(part(box(.32, .16, .32), stone2, -.7, .08, 0));
    L.push(part(box(.32, .16, .32), stone2, .7, .08, 0));
    L.push(part(box(1.9, .16, .9), stone, 0, .12, 0));                                     // Becken
    L.push(part(box(1.7, .06, .7), water, 0, .19, 0));
    for (const a of [-1, 1]) for (const b of [-1, 1]) L.push(part(cyl(.07, .08, 1.7, 5), wood, a * .8, .95, b * .5));
    L.push(part(box(2.0, .1, .16), wood, 0, 1.75, -.5));
    L.push(part(box(2.0, .1, .16), wood, 0, 1.75, .5));
    L.push(part(cone(1.5, .5, 4), roof, 0, 1.95, 0, 0, Math.PI / 4, 0));                   // Dach
    L.push(part(cyl(.03, .03, .7, 4), 0xb8a878, .5, .5, .1, 0, 0, 1.2));                   // Schöpfer
    L.push(part(cyl(.09, .09, .06, 6), 0xa89868, .2, .32, .1));
    L.push(part(box(.14, .3, .14), 0x7a7568, -.95, .15, .35));                             // Steinlaterne klein
    return merge(L);
  }

  // 0.92: Matsuri-Buehne (Fest): Podest, rote Pfosten, Vorhang, Trommel, Lampions.
  function propMatsuri(v) {
    const L = [], wood = 0x5a4028, wood2 = 0x6f5334, red = 0xb53a32, cream = 0xe0d6bc, gold = 0xc8a24a, paper = 0xe8c88a;
    L.push(part(box(4.4, .4, 3.4), wood2, 0, .2, 0));                                     // Buehne
    L.push(part(box(4.6, .12, 3.6), 0x7a5a34, 0, .44, 0));                                 // Bodenbrett
    for (const a of [-1, 1]) for (const b of [-1, 1]) L.push(part(cyl(.1, .12, 3.4, 6), red, a * 2.0, 1.9, b * 1.5));
    L.push(part(box(4.4, .16, .18), red, 0, 3.5, -1.5));                                   // Querbalken
    L.push(part(box(4.4, .16, .18), red, 0, 3.5, 1.5));
    for (let i = 0; i < 6; i++) L.push(part(box(.72, 1.1, .06), i % 2 ? cream : red, -1.8 + i * .72, 2.85, -1.5)); // Vorhang
    L.push(part(box(4.5, .08, .08), gold, 0, 3.42, -1.42));
    L.push(part(cyl(.46, .46, .62, 10), 0xd8c49a, .9, .75, 0));                            // Trommel
    L.push(part(cyl(.47, .47, .05, 10), 0x6a4a28, .9, 1.06, 0));
    L.push(part(cyl(.47, .47, .05, 10), 0x6a4a28, .9, .44, 0));
    for (const s of [-1, 1]) L.push(part(box(.1, 1.4, .1), wood, .9 + s * .6, .7, 0));
    for (const s of [-1, 1]) {
      L.push(part(cyl(.03, .03, .5, 4), 0x3a3020, s * 1.8, 3.1, 1.1));                     // Lampions
      L.push(part(ico(.22), paper, s * 1.8, 2.8, 1.1, 0, 0, 0, 1, 1.2, 1));
      L.push(part(cyl(.05, .05, .12, 6), 0x2a2318, s * 1.8, 2.62, 1.1));
    }
    L.push(part(box(.9, .5, .05), 0x9a3a34, -2.1, 2.6, 1.3, 0, .4, 0));                    // Wimpel
    L.push(part(cyl(.02, .02, .6, 4), 0x8a7a5a, 1.9, 1.0, -1.9, 0, 0, 0));                 // Stab
    return merge(L);
  }
  // 0.92: Onsen (heisse Quelle): Steinrand, dampfendes Wasser, Holzzaun, Eimer.
  function propOnsen(v) {
    const L = [], stone = 0x7e7b70, stone2 = 0x8e8b80, water = 0x76a8a0, wood = 0x5a4028, steam = 0xdfe8e6;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.2832, r = 2.0 + (i % 2) * .12;
      L.push(part(ico(.34), i % 3 ? stone : stone2, Math.cos(a) * r, .22, Math.sin(a) * r, 0, a, 0, 1.1, .8, 1.1)); // Fassung
    }
    L.push(part(cyl(1.9, 1.9, .12, 14), water, 0, .2, 0));
    L.push(part(cyl(1.55, 1.55, .04, 12), 0x8cc0b6, 0, .27, 0));                           // hellere Mitte
    for (const s of [-1, 1]) L.push(part(ico(.16), 0xd8e4e0, s * .7, .34, s * .5));        // Dampfblasen (hell)
    L.push(part(ico(.12), steam, -.4, .4, .9));
    L.push(part(ico(.1), steam, .9, .36, -.6));
    for (const s of [-1, 1]) {                                                             // Bambuszaun hinten
      L.push(part(cyl(.06, .07, 1.6, 5), 0x8a8a4a, s * 1.4, .8, -2.2));
      L.push(part(cyl(.06, .07, 1.6, 5), 0x8a8a4a, s * 2.3, .8, -2.0));
    }
    L.push(part(box(3.0, .08, .08), 0x8a8a4a, 0, 1.2, -2.1));
    L.push(part(box(3.0, .08, .08), 0x8a8a4a, 0, .7, -2.1));
    L.push(part(cyl(.22, .2, .3, 8), wood, 2.2, .15, .9));                                 // Eimer
    L.push(part(box(.5, .06, .35), 0xe8e4d8, 1.5, .3, 1.4));                               // Handtuch
    L.push(part(box(.16, .5, .16), 0x7a7568, -1.6, .25, 1.6));                             // Steinlaterne
    return merge(L);
  }
  // 0.92: Bambus-Palisade (Dorfrand): angespitzte Stangen, zwei Querriemen.
  function propPalisade(v) {
    const L = [], bam = 0x8a8a4a, bam2 = 0x9a9a58, rope = 0x6a5a3a;
    for (let i = 0; i < 7; i++) {
      const x = -1.5 + i * .5, h = 1.8 + (i % 3) * .18;
      L.push(part(cyl(.085, .095, h, 5), i % 2 ? bam : bam2, x, h / 2, 0));
      L.push(part(cone(.09, .18, 5), bam2, x, h + .08, 0));                                 // Spitze
    }
    L.push(part(box(3.1, .1, .07), rope, 0, 1.2, .09));
    L.push(part(box(3.1, .1, .07), rope, 0, .6, .09));
    for (const s of [-1.5, 0, 1.5]) L.push(part(box(.14, .14, .3), 0x6f5334, s, .07, 0));   // Fusslatten
    return merge(L);
  }

  // 0.76: Bodendekor (Gras, Blueten) und zwei neue Baumarten (Birke, Ahorn).
  function propGrass(v) {
    const L = [], c = [0x5a7a3a, 0x6a8a42, 0x4e6a34][v % 3];
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * 6.2832;
      L.push(part(box(.06, .52, .025), c, Math.cos(a) * .07, .26, Math.sin(a) * .07, 0, a, .16));
    }
    return merge(L);
  }
  function propFlower(v) {
    const L = [], petal = [0xe8a0b8, 0xf0d060, 0xd8d8f0, 0xe87060][v % 4];
    L.push(part(box(.022, .22, .022), 0x4e6a34, 0, .11, 0));
    L.push(part(box(.13, .05, .13), petal, 0, .23, 0, 0, .6, .3));
    L.push(part(box(.05, .03, .05), 0xffe9a8, 0, .26, 0));
    return merge(L);
  }
  function propBirch(v) {
    const L = [], wood = 0xd8d4c4, leaf = 0x9ab85a;
    L.push(part(cyl(.055, .075, 1.5, 5), wood, 0, .75, 0));
    for (let i = 0; i < 3; i++) L.push(part(ico(.30 + i * .05), leaf, (i % 2 ? .17 : -.15), 1.35 + i * .17, (i % 2 ? -.12 : .14)));
    L.push(part(box(.02, .1, .02), 0x3a3a34, .05, .7, .05));
    return merge(L);
  }
  function propMaple(v) {
    const L = [], wood = 0x5a4030, leaf = [0xb8482e, 0xc8622e][v % 2];
    L.push(part(cyl(.06, .1, 1.1, 5), wood, 0, .55, 0));
    L.push(part(ico(.44), leaf, 0, 1.12, 0));
    L.push(part(ico(.30), leaf, .26, 1.42, .12));
    L.push(part(ico(.28), leaf, -.23, 1.3, -.1));
    return merge(L);
  }

  // Schneehaube fuer Daecher (nur Winter): flache Pyramide, Grundflaeche knapp 1x1.
  function propSnowcap() {
    const L = [], snow = 0xeef4ff;
    L.push(part(cone(.72, .34, 4), snow, 0, .16, 0, 0, Math.PI / 4, 0));
    L.push(part(cone(.7, .16, 4), 0xdde7f6, 0, .02, 0, 0, Math.PI / 4, 0));
    return merge(L);
  }
  // Blueten im Fruehling: rosa Cluster am Baumkopf.
  function propBlossom() {
    const L = [], p = 0xf3bfcf, p2 = 0xf8d6e1;
    L.push(part(ico(.4), p, 0, 0, 0));
    L.push(part(ico(.26), p2, .3, .14, .12));
    L.push(part(ico(.22), p2, -.27, .08, -.15));
    return merge(L);
  }

  // Bluetenblaetter auf dem Boden (nur Fruehling): flache rosa Scheiben.
  function propPetal() {
    const L = [], p = 0xf4c4d4, p2 = 0xf9dbe5, p3 = 0xe8aec2;
    L.push(part(cyl(.5, .5, .02, 9), p, 0, 0, 0, 0, 0, 0, 1, 1, 1));
    L.push(part(cyl(.24, .24, .022, 7), p2, .22, 0, .18));
    L.push(part(cyl(.16, .16, .024, 6), p3, -.2, 0, -.22));
    return merge(L);
  }

  // Schneeflecken auf Gras/Steinen (nur Winter): flache weisse Scheiben.
  function propSnowpatch() {
    const L = [], w1 = 0xeef4ff, w2 = 0xdde8f8;
    L.push(part(cyl(.5, .5, .03, 8), w1, 0, 0, 0, 0, 0, 0, 1, 1, 1));
    L.push(part(cyl(.3, .3, .034, 7), w1, .3, 0, .2));
    L.push(part(cyl(.2, .2, .036, 6), w2, -.28, 0, -.24));
    return merge(L);
  }

  function buildProp(kind, v) {
    if (kind === 'snowcap') return propSnowcap(v);
    if (kind === 'snowpatch') return propSnowpatch(v);
    if (kind === 'petal') return propPetal(v);
    if (kind === 'blossom') return propBlossom(v);
    if (kind === 'grass') return propGrass(v);
    if (kind === 'flower') return propFlower(v);
    if (kind === 'birch') return propBirch(v);
    if (kind === 'maple') return propMaple(v);
    if (kind === 'pine') return propPine(v);
    if (kind === 'broad') return propBroad(v);
    if (kind === 'sakura') return propSakura(v);
    if (kind === 'dead') return propDead(v);
    if (kind === 'bamboo') return propBamboo(v);
    if (kind === 'rock') return propRock(v);
    if (kind === 'pillar') return propPillar(v);
    if (kind === 'torii') return propTorii(v);
    if (kind === 'lantern') return propLantern(v);
    if (kind === 'paddy') return propPaddy(v);
    if (kind === 'canal') return propCanal(v);
    if (kind === 'sekisho') return propSekisho(v);
    if (kind === 'teahouse') return propTeahouse(v);
    if (kind === 'komainu') return propKomainu(v);
    if (kind === 'jizo') return propJizo(v);
    if (kind === 'chozuya') return propChozuya(v);
    if (kind === 'matsuri') return propMatsuri(v);
    if (kind === 'onsen') return propOnsen(v);
    if (kind === 'palisade') return propPalisade(v);
    return buildHouse(kind, v);
  }

  // Haeuser: Grundflaeche 1x1, Wand .55, Dach bis 1.0 -> Instanz skaliert auf echte Groesse.
  function buildHouse(type, v) {
    const L = [];
    // 0.96.0: Daecher etwas heller - bei den hoeheren Haeusern war die grosse dunkle Flaeche zu hart.
    const roof = type === 'hall' ? 0x8a3a2e : type === 'shrine' ? 0x9a3a34 : type === 'hut' ? 0x8a7a4a : type === 'tent' ? 0xa89878 : [0x5a5e66, 0x6a5248, 0x50605a, 0x63525c][v % 4];
    const wall = type === 'shrine' ? PAPER : type === 'hall' ? 0xcfc3a4 : type === 'hut' ? 0xbc9f72 : PLASTER;
    if (type === 'tent') {
      L.push(part(cone(.8, 1.04, 6), 0xa89878, 0, .52, 0, 0, v, 0));                        // Zeltbahn
      L.push(part(cone(.66, .5, 6), 0x9a8a6c, 0, .28, 0, 0, v + .4, 0));                    // untere Lage
      L.push(part(cyl(.028, .028, 1.4, 4), WOOD, 0, .68, 0));                               // Mittelstange
      L.push(part(box(.16, .22, .02), 0x8a7a5a, .1, 1.3, 0, 0, 0, -.15));                   // Wimpel
      for (const s of [-1, 1]) {
        L.push(part(cyl(.012, .012, .95, 3), 0x6a6250, s * .42, .28, .34, .9, 0, s * .7));  // Halteseile
        L.push(part(cyl(.03, .03, .16, 4), WOOD, s * .66, .03, .55, .3, 0, 0));             // Heringe
      }
      L.push(part(box(.5, .46, .05), 0x2a2318, 0, .25, .56, -.18, 0, 0));                   // offener Eingang
      L.push(part(box(.56, .1, .05), 0x8a7a5a, 0, .5, .6, -.18, 0, 0));
      return merge(L);
    }
    if (type === 'cave') {
      L.push(part(ico(.98), 0x5a5750, 0, .42, 0, 0, v, 0, 1.25, .78, 1));                   // Felsmasse
      L.push(part(ico(.62), 0x4e4b46, .78, .3, -.28, .3, v, 0));
      L.push(part(ico(.46), 0x615e57, -.74, .26, .18, 0, v * 2, .2));
      L.push(part(box(.58, .66, .32), 0x0e0e12, 0, .3, .58));                               // Durchgang
      L.push(part(box(.7, .12, .18), 0x6a6760, 0, .66, .56, .12, 0, 0));                    // Sturz
      L.push(part(ico(.2), 0x6a6760, -.55, .14, .62));                                      // Geröll
      L.push(part(ico(.14), 0x625f58, .56, .1, .66));
      return merge(L);
    }
    L.push(part(box(1.02, .07, 1.02), 0x8a8578, 0, .035, 0));                               // Sockel
    L.push(part(box(.9, .5, .9), wall, 0, .3, 0));                                          // Waende
    for (const sx of [-.44, .44]) for (const sz of [-.44, .44]) L.push(part(box(.08, .52, .08), WOOD, sx, .31, sz)); // Pfosten
    L.push(part(box(.96, .07, .07), WOOD, 0, .5, .44));                                     // Balken vorn/hinten
    L.push(part(box(.96, .07, .07), WOOD, 0, .5, -.44));
    L.push(part(box(.07, .07, .96), WOOD, .44, .5, 0));
    L.push(part(box(.07, .07, .96), WOOD, .44 + .02, .22, 0));                              // Sockelrahmen
    L.push(part(box(.96, .05, .96), 0x9a9488, 0, .1, 0, 0, 0, 0, 1, 1, 1));                 // Schwelle
    if (type === 'hall' || type === 'shrine') {
      L.push(part(box(1.1, .06, 1.1), 0x8a8578, 0, .56, 0));                                // Umgang
      L.push(part(box(.4, .1, .22), 0x9a9488, 0, .12, .6));                                 // Stufe
      L.push(part(box(.34, .07, .18), 0x9a9488, 0, .05, .74));
      L.push(part(cone(.78, .44, 4), roof, 0, .78, 0, 0, Math.PI / 4, 0));                  // Dach, Ueberstand
      L.push(part(cone(.58, .34, 4), roof, 0, 1.02, 0, 0, Math.PI / 4, 0));                 // zweite Dachlage
      L.push(part(box(1.16, .05, .1), type === 'hall' ? 0x6a6055 : GOLD, 0, .9, 0));        // Firstbalken
      if (type === 'hall') L.push(part(box(1.2, .05, .1), 0x6a6055, 0, .68, 0));
      else L.push(part(part_torus_ring(), GOLD, 0, 1.12, 0));                               // Ring am Schrein
      if (type === 'shrine') {
        L.push(part(box(.7, .05, .04), 0xd8c48a, 0, .86, .5));                              // Shimenawa
        L.push(part(box(.12, .18, .1), 0xa89878, 0, .25, .58));                             // Opferkasten
      }
      L.push(part(box(.22, .34, .05), 0x5a4028, 0, .18, .46));                              // Tuer
      for (const sx of [-.26, .26]) {
        L.push(part(box(.16, .16, .04), PAPER, sx, .34, .46));                              // Fenster
        L.push(part(box(.02, .16, .05), WOOD, sx, .34, .47));
        L.push(part(box(.16, .02, .05), WOOD, sx, .34, .47));
      }
      L.push(part(box(.12, .18, .12), 0xd8c48a, -.33, .66, .5));                            // Laterne am Eingang
      return merge(L);
    }
    L.push(part(cone(.72, .4, 4), roof, 0, .72, 0, 0, Math.PI / 4, 0));                     // Dach
    L.push(part(cone(.5, .26, 4), roof, 0, .92, 0, 0, Math.PI / 4, .02));                   // obere Lage
    L.push(part(box(.98, .06, .08), 0x2a2a2c, 0, .54, .46));                                // Traufe
    L.push(part(box(.98, .06, .08), 0x2a2a2c, 0, .54, -.46));
    L.push(part(box(.08, .06, .98), 0x2a2a2c, .46, .54, 0));
    L.push(part(box(.08, .06, .98), 0x2a2a2c, -.46, .54, 0));
    L.push(part(box(.8, .05, .05), WOOD, 0, .62, 0));                                       // Kehlbalken
    L.push(part(box(.2, .34, .05), 0x5a4028, 0, .18, .46));                                 // Tuer
    L.push(part(box(.24, .03, .06), 0x3a2a1c, 0, .33, .47));                                // Tuersturz
    for (const sx of [-.27, .27]) {
      L.push(part(box(.15, .14, .04), PAPER, sx, .34, .46));
      L.push(part(box(.02, .14, .05), WOOD, sx, .34, .47));
      L.push(part(box(.15, .02, .05), WOOD, sx, .34, .47));
    }
    L.push(part(box(.5, .08, .16), 0x9a9488, 0, .06, .6));                                  // Trittstufe
    L.push(part(box(.12, .12, .12), 0x6a6760, -.58, .06, .42));                             // Steinhaufen
    if (type === 'hut') { L.push(part(cone(.78, .12, 6), 0x8f7f52, 0, .6, 0, 0, v, 0)); }   // Strohkranz
    return merge(L);
  }
  function part_torus_ring() { const r = new (G().TorusGeometry)(.19, .035, 5, 14); r.rotateX(Math.PI / 2); return r; }

  // Zielhoehen der Baeume: zentrale Tabelle SW.SCALE (js/config.js) in Charakterhoehen,
  // hier nur in Welteinheiten umgerechnet (Charakter = charU, Standard 1,5). Haende weg
  // von Zahlen hier: eine Aenderung gilt fuer 3D und 2D gemeinsam.
  const SCL = SW.SCALE || { charU: 1.5, tree: { pine: 6, broad: 5.6, sakura: 4.8, dead: 4, bamboo: 4.6, birch: 5.6, maple: 4.8 } };
  const TREE_H = {};
  for (const k in SCL.tree) TREE_H[k] = Math.round(SCL.tree[k] * SCL.charU * 10) / 10;
  M.prop = function (kind, opt) {
    const v = opt && opt.v != null ? opt.v : 0;
    const key = kind + '|' + v;
    if (!cache[key]) {
      let g = buildProp(kind, v);
      if (TREE_H[kind]) g = fitHeight(g, TREE_H[kind]);
      cache[key] = g;
    }
    return cache[key];
  };
  // LOD-Zugriff (3d/js/lod3d.js): Grundgeometrie einer Art, dieselbe Instanz wie prop().
  // Die vereinfachte Stufe 1 entsteht dort aus genau dieser Geometrie; hier wird nichts gebaut.
  M.geomFor = function (kind, v) { return M.prop(kind, { v: v == null ? 0 : v }); };
  // Hoehe eines Objekts in Welteinheiten (vor Instanzskalierung): z. B. fuer Blueten am
  // Baumkopf oder Kollisionsradius. Ohne Angabe die hoeachste Variante.
  M.propHeight = function (kind, v) {
    const g = M.prop(kind, { v: v == null ? 0 : v });
    g.computeBoundingBox();
    return g.boundingBox ? g.boundingBox.max.y : 1;
  };
  M.treeHeight = kind => TREE_H[kind] || 0;

  // ---- Figuren (S4) -----------------------------------------------------
  // Jedes bewegliche Teil ist EIN verschmolzenes Geometriestueck (Vertex-Farben).
  function figureMesh(list) { return mesh(list); }

  function legGeo(pants, footColor) {
    return [part(box(.15, .44, .17), pants, 0, -.22, 0), part(box(.16, .07, .25), footColor || 0x2a2a2c, 0, -.45, .04)];
  }

  function weaponKatana() {
    return [
      part(box(.042, .52, .05), BLADE, .02, -.47, .03, 0, 0, .1),                           // Klinge
      part(box(.05, .18, .06), 0x2a2a30, .0, -.12, 0),                                      // Griff
      part(box(.055, .03, .09), 0x8a7a3a, -.01, -.2, .01),                                  // Griffwicklung
      part(cyl(.07, .07, .018, 8), 0x6a6055, .015, -.24, .02),                              // Tsuba
    ];
  }
  function weaponClub() {
    const L = [
      part(cyl(.05, .085, .62, 6), 0x5a4028, .03, -.6, .02, 0, 0, .12),
      part(cyl(.09, .09, .04, 6), 0x3a3020, .05, -.34, .02),
    ];
    for (let i = 0; i < 3; i++) L.push(part(ico(.033), 0x8a8a92, .06 + (i % 2) * .045, -.5 - i * .13, .03 + (i % 2) * .05));
    return L;
  }

  function humanoid(opt) {
    const o = opt || {}, g = new (G().Group)();
    const kim = o.kimono != null ? o.kimono : 0xb5352b, pants = o.pants != null ? o.pants : 0x2b2b33;
    const accent = o.accent != null ? o.accent : 0x2a2a30, skin = o.skin != null ? o.skin : SKIN;
    const sc = o.scale || 1, hipY = .5;
    const body = new (G().Group)(); g.add(body);

    const legL = figureMesh(legGeo(pants, o.foot)); legL.position.set(-.11, hipY, 0);
    const legR = figureMesh(legGeo(pants, o.foot)); legR.position.set(.11, hipY, 0);
    g.add(legL, legR);

    // Rumpf: Kimono, Guertel, evtl. Ruestung, Kopf, Hut.
    const B = [];
    B.push(part(box(.42, .3, .28), kim, 0, .6, 0));                                         // Huefte/Rock
    B.push(part(box(.44, .06, .3), accent, 0, .72, 0));                                     // Guertel
    B.push(part(box(.1, .07, .06), accent, .13, .7, .15));                                  // Guertelknoten
    B.push(part(box(.4, .36, .26), kim, 0, .88, 0));                                        // Brust
    if (o.armor) {
      B.push(part(box(.42, .3, .29), o.armor, 0, .9, 0));                                   // Brustplatte
      B.push(part(box(.43, .04, .3), 0x3a3a42, 0, .77, 0));
      B.push(part(box(.43, .04, .3), 0x3a3a42, 0, 1.03, 0));
      for (const s of [-1, 1]) B.push(part(box(.17, .11, .22), o.armor, s * .3, 1.03, 0, 0, 0, s * .18)); // Schulterplatten
      for (const s of [-1, 1]) B.push(part(box(.15, .04, .23), 0x3a3a42, s * .31, 1.08, 0, 0, 0, s * .18)); // zweite Lage
      for (let i = 0; i < 4; i++) B.push(part(box(.115, .13, .035), o.armor, (i - 1.5) * .105, .585, .16, .22, 0, 0)); // Bauchlamellen
      for (const s of [-1, 1]) B.push(part(box(.1, .1, .035), o.armor, s * .18, .585, -.16, -.18, 0, 0));
      if (o.spikes) for (const s of [-1, 1]) B.push(part(cone(.06, .2, 5), 0xc9c4b4, s * .34, 1.14, 0, 0, 0, s * .5));
    } else {
      B.push(part(box(.46, .14, .3), kim, 0, 1.02, 0));                                     // Schultertuch
    }
    if (o.bodyColor) B.push(part(box(.36, .3, .04), o.bodyColor, 0, .9, -.15));             // Ruecken/Umhang
    B.push(part(box(.1, .09, .1), skin, 0, 1.06, 0));                                       // Hals
    B.push(part(sph(.165), skin, 0, 1.19, 0));                                              // Kopf
    if (o.mask) {
      B.push(part(box(.2, .11, .06), o.mask, 0, 1.15, .14));                                // Gesichtsmaske
      for (const s of [-1, 1]) B.push(part(box(.05, .025, .02), 0x14161a, s * .055, 1.18, .17));
    } else {
      for (const s of [-1, 1]) B.push(part(box(.03, .022, .02), 0x1c1a18, s * .055, 1.2, .15));
      for (const s of [-1, 1]) B.push(part(box(.055, .014, .022), 0x241c18, s * .055, 1.235, .145)); // Brauen
      B.push(part(box(.032, .05, .045), skin, 0, 1.185, .152));                             // Nase
      B.push(part(box(.06, .012, .018), 0x6a3a30, 0, 1.145, .148));                         // Mund
    }
    if (o.hair !== false) {
      B.push(part(box(.24, .08, .24), o.hairColor || 0x2a2320, 0, 1.3, 0));                 // Haare
      for (const s of [-1, 1]) B.push(part(box(.05, .16, .06), o.hairColor || 0x2a2320, s * .15, 1.24, .01)); // Seitenstraehnen
      if (o.topknot !== false) B.push(part(cyl(.045, .055, .12, 5), o.hairColor || 0x2a2320, 0, 1.38, -.02, .3, 0, 0));
    }
    if (o.headband) B.push(part(box(.3, .05, .28), o.headband, 0, 1.29, 0));                // Stirnband
    if (o.horns) for (const s of [-1, 1]) B.push(part(cone(.05, .22, 5), 0xe8e0cc, s * .12, 1.36, -.02, 0, 0, -s * .4));
    if (o.tusks) for (const s of [-1, 1]) B.push(part(cone(.022, .08, 4), 0xe8e0cc, s * .06, 1.09, .16, 1.1, 0, 0));
    if (o.hat) {
      B.push(part(cyl((o.hat.r || .3) * 1.5, (o.hat.r || .3) * 1.5, .028, 10), o.hat.c || 0xd8c48a, 0, 1.285, 0)); // Krempe
      B.push(part(cone(o.hat.r || .3, o.hat.h || .16, 10), o.hat.c || 0xd8c48a, 0, 1.34, 0));
      B.push(part(box(.05, .05, .05), 0x8a7a3a, 0, 1.42, 0));                               // Knopf
    }
    if (o.hood) B.push(part(cone(.2, .3, 6), o.hood, 0, 1.31, -.02, 0, 0, 0, 1.2, 1, 1.2));
    if (o.helmet) {
      B.push(part(box(.3, .16, .3), o.helmet, 0, 1.31, 0));
      B.push(part(cone(.16, .14, 4), o.helmet, 0, 1.44, 0, 0, Math.PI / 4, 0));
      if (o.crest) B.push(part(cone(.05, .3, 4), 0xc9a03c, 0, 1.58, .02, .2, 0, 0));
      B.push(part(box(.34, .04, .2), o.helmet, 0, 1.24, .1));                               // Nackenschutz
    }
    if (o.sash) B.push(part(box(.3, .1, .04), o.sash, 0, .6, .16));
    if (o.scabbard) {
      B.push(part(box(.05, .05, .6), 0x2a2a30, -.2, .66, -.16, 0, .5, .25));                // Scheide
      B.push(part(box(.06, .06, .04), 0x8a7a3a, -.255, .53, -.36, 0, .5, .25));            // Scheidenmund
      B.push(part(box(.035, .035, .05), 0xc9a03c, -.15, .78, .02, 0, .5, .25));             // Kojiri
      B.push(part(box(.02, .3, .02), 0x8f3b2e, -.26, .7, -.12, 0, .5, .25));                // Sageo-Band
    }
    if (o.pack) B.push(part(box(.24, .26, .18), 0x8a7a5a, 0, .9, -.22));                    // Tragekorb
    const bodyMesh = figureMesh(B);
    shadeLow(bodyMesh.geometry, 1.05, .2);                                                   // AO: unten dunkler
    body.add(bodyMesh);

    // Arme: linker Arm am Koerper, rechter Arm als Achse (Kampf).
    const armGeo = () => [part(box(.12, .4, .13), kim, 0, -.2, 0), part(sph(.055), skin, 0, -.41, 0)];
    const armL = figureMesh(armGeo()); armL.position.set(-.28, .99, 0); g.add(armL);
    const armPivot = new (G().Group)(); armPivot.position.set(.28, .99, 0); g.add(armPivot);
    const armRList = armGeo();
    if (o.weapon === 'club') for (const p of weaponClub()) armRList.push(p);
    else if (o.weapon === 'katana') for (const p of weaponKatana()) armRList.push(p);
    else if (o.staff) armRList.push(part(cyl(.03, .035, 1.7, 5), 0x6a5238, 0, -.45, .04));  // Stab in der Hand
    armPivot.add(figureMesh(armRList));

    // Idle: ruhiges Atmen, leichte Gewichtsverlagerung.
    const phase = (o.phase || 0) * 6.28;
    g.userData = {
      legs: [legL, legR], arms: [armL, armPivot.children[0]], head: null,
      armPivot, weapon: null, body, kind: o.kind || 'samurai',
      idle: function (t, moving) {
        const m = moving || 0;
        body.position.y = Math.sin(t * 1.7 + phase) * .012 * (1 - m * .7) + Math.abs(Math.sin(t * 9)) * .018 * m;
        body.rotation.z = Math.sin(t * .9 + phase) * .014 * (1 - m);
        armL.rotation.z = Math.sin(t * 1.1 + phase) * .05 * (1 - m) + .04;
      }
    };
    g.scale.setScalar(sc);
    return g;
  }

  function wolf() {
    const g = new (G().Group)(), fur = 0x50505a, dark = 0x3a3a42, light = 0x6a6a74;
    const body = [part(box(.34, .34, .78), fur, 0, .52, 0), part(box(.3, .28, .34), light, 0, .46, .1)];
    body.push(part(box(.3, .3, .3), fur, 0, .56, -.44));                                    // Brust
    body.push(part(box(.2, .22, .22), fur, 0, .68, -.58, .35, 0, 0));                       // Hals
    const torso = figureMesh(body); g.add(torso);
    const head = [part(box(.24, .2, .24), fur, 0, .78, -.68), part(box(.16, .13, .2), light, 0, .74, -.83)];
    head.push(part(box(.08, .07, .06), 0x1a1a1e, 0, .73, -.94));                            // Schnauze
    for (const s of [-1, 1]) {
      head.push(part(box(.05, .04, .04), 0xd8c060, s * .07, .83, -.8));                     // Augen
      head.push(part(cone(.06, .16, 4), dark, s * .08, .93, -.64, 0, 0, s * .15));           // Ohren
    }
    const headM = figureMesh(head); g.add(headM);
    const tail = figureMesh([part(cone(.09, .34, 5), fur, 0, .62, .46, -1.05, 0, 0), part(cone(.07, .26, 5), dark, 0, .74, .68, -1.25, 0, 0)]);
    g.add(tail);
    const legs = [];
    for (let i = 0; i < 4; i++) {
      const sx = i < 2 ? -.16 : .16, sz = i % 2 ? -.28 : .28;
      const m = figureMesh([part(box(.11, .3, .12), dark, 0, -.14, 0), part(box(.12, .07, .16), 0x2a2a30, 0, -.28, .03)]);
      m.position.set(sx, .32, sz); g.add(m); legs.push(m);
    }
    const phase = Math.random() * 6.28;
    g.scale.setScalar(.85);                              // passt zum kleineren Spieler
    g.userData = {
      legs, arms: [], head: headM, armPivot: null, weapon: null, body: torso, kind: 'wolf',
      idle: function (t, moving) {
        const m = moving || 0, s = Math.sin(t * 7 + phase);
        for (let i = 0; i < legs.length; i++) legs[i].rotation.x = s * .35 * m * (i % 2 ? 1 : -1);
        tail.rotation.y = Math.sin(t * 2.2 + phase) * .25 * (1 - m);
        headM.rotation.x = Math.sin(t * 1.8 + phase) * .05;
        torso.position.y = Math.sin(t * 2.5 + phase) * .01;
      }
    };
    return g;
  }

  M.figure = function (kind, opt) {
    const k = String(kind || ''), o = Object.assign({}, opt || {});
    o.phase = o.v != null ? (o.v % 7) / 7 : Math.random();
    // Spieler und Menschen 0.75: Gesamthoehe ~1,1 Einheiten, Baeume wirken dadurch gross.
    if (k === 'player') return humanoid({ kimono: 0xb5352b, pants: 0x26262e, armor: 0x6d6f78, accent: 0x2a2a30, mask: 0x3b3b44, hat: { r: .32, h: .15, c: 0xc9b183 }, weapon: 'katana', scabbard: true, topknot: true, scale: .75, kind: 'player', phase: o.phase });
    if (k === 'npc') {
      const pal = [0x3f6b8a, 0x6a4a7a, 0x3f7a5a, 0x8a5a3a, 0x5a5a8a, 0x7a3a4a];
      const kim = pal[(o.v || 0) % pal.length];
      return humanoid({ kimono: kim, pants: 0x2e2a30, accent: kim, hat: { r: .34, h: .17, c: 0xcdb98e }, pack: (o.v || 0) % 3 === 0, scale: .75, kind: 'npc', phase: o.phase });
    }
    if (k === 'wolf') return wolf();
    if (k === 'monk') return humanoid({ kimono: 0x8a6a3a, pants: 0x6a5228, accent: 0xb08a4a, hat: { r: .24, h: .11, c: 0xc9b183 }, staff: true, hair: false, scale: .75, kind: 'monk', phase: o.phase });
    if (k === 'shadow') return humanoid({ kimono: 0x2a2a38, pants: 0x1c1c26, accent: 0x16161e, mask: 0x12121a, hood: 0x22222e, weapon: 'katana', sash: 0x8a2a3a, scale: .75, kind: 'shadow', phase: o.phase });
    // Bosse bleiben deutlich groesser als der kleinere Spieler (1,15 bzw. 1,05 gegen 0,75).
    if (/warden|boss/i.test(k)) return humanoid({ kimono: 0x4a2a5e, pants: 0x2a1c34, armor: 0x5a3a6e, accent: 0x2a1c34, mask: 0x2a1c34, horns: true, spikes: true, crest: true, weapon: 'club', bodyColor: 0x3a2448, scale: 1.15, kind: 'warden', phase: o.phase });
    if (/oni/i.test(k)) return humanoid({ kimono: 0x7a2a26, pants: 0x3a1c1a, skin: 0xa0442f, accent: 0x3a1c1a, mask: 0x8a3a2a, horns: true, tusks: true, weapon: 'club', scale: 1.05, hair: false, kind: 'oni', phase: o.phase });
    if (/monk|templ/i.test(k)) return M.figure('monk', opt);
    if (/wolf|dog|beast/i.test(k)) return wolf();
    if (/shadow|ninja|assassin/i.test(k)) return M.figure('shadow', opt);
    return humanoid({ kimono: 0x7a5a3a, pants: 0x3a2e26, accent: 0x4a3a26, headband: 0x8a2a2a, weapon: 'katana', scale: .75, kind: 'bandit', phase: o.phase });
  };

  // Kleine Dinge (S2-Rest): Truhe, Schrein, Altar, Portal, Inschrift, Tor, Pickup.
  M.thing = function (kind) {
    const g = new (G().Group)(), L = [];
    if (kind === 'chest') {
      L.push(part(box(.7, .42, .45), 0x6b4a2a, 0, .21, 0));
      L.push(part(box(.72, .09, .47), 0x5a3d22, 0, .06, 0));                                // Fuss
      L.push(part(box(.74, .14, .49), 0x8a6532, 0, .47, 0, 0, 0, 0, 1, 1, 1));              // Deckel
      L.push(part(box(.74, .05, .5), 0xc9a03c, 0, .4, 0));                                  // Scharnierband
      for (const s of [-1, 1]) L.push(part(box(.07, .3, .05), 0x8a6a2a, s * .3, .26, .23)); // Beschlaege
      L.push(part(box(.12, .14, .06), 0xc9a03c, 0, .3, .24));                               // Schloss
      L.push(part(box(.04, .06, .02), 0x3a2a18, 0, .3, .27));
    } else if (kind === 'shrine') {
      L.push(part(cyl(.52, .62, .22, 8), 0x8a8578, 0, .11, 0));
      L.push(part(box(.4, 1.2, .4), 0x9a9488, 0, .8, 0));
      L.push(part(box(.48, .1, .48), 0x8a8578, 0, 1.38, 0));
      const ring = new (G().TorusGeometry)(.3, .05, 5, 16); ring.rotateX(Math.PI / 2);
      L.push(part(ring, GOLD, 0, 1.48, 0));
      L.push(part(cone(.58, .28, 4), 0x6a6055, 0, 1.72, 0, 0, Math.PI / 4, 0));
      L.push(part(cone(.4, .2, 4), 0x6a6055, 0, 1.9, 0, 0, Math.PI / 4, 0));
      L.push(part(box(.7, .05, .05), 0xd8c48a, 0, 1.52, .2));                               // Shimenawa
      for (const s of [-1, 1]) L.push(part(box(.08, .3, .08), 0x7d7a70, s * .26, .3, .18)); // Opferschalen
      L.push(part(box(.2, .12, .2), 0xc9a03c, 0, 1.2, .24));                                // Goldplatte
    } else if (kind === 'altar') {
      L.push(part(box(1.3, .5, .85), 0x8a8578, 0, .25, 0));
      L.push(part(box(1.4, .1, .95), 0x9a9488, 0, .53, 0));
      L.push(part(box(.3, .26, .3), 0xc9a03c, 0, .7, 0));
      L.push(part(ico(.1), 0xf2c14e, 0, .9, 0));
      for (const s of [-1, 1]) L.push(part(box(.12, .08, .12), 0x7d7a70, s * .5, .62, .3));
    } else if (kind === 'portal') {
      const ring = new (G().TorusGeometry)(.85, .09, 6, 20);
      g.add(new (G().Mesh)(paint(ring, 0x7fd0ff), M.material()));
      const disc = new (G().Mesh)(new (G().CircleGeometry)(.78, 18),
        new (G().MeshBasicMaterial)({ color: 0x3fa8d8, transparent: true, opacity: .35, side: 2 }));
      disc.position.y = 1.15; g.add(disc);
      return g;
    } else if (kind === 'inscription') {
      L.push(part(box(.9, .8, .25), 0x8f8a7e, 0, .4, 0));
      L.push(part(box(1.0, .08, .34), 0x7d7a70, 0, .04, 0));
      for (let i = 0; i < 3; i++) L.push(part(box(.26, .06, .04), 0xd8c48a, 0, .56 - i * .14, .14));
      L.push(part(box(.04, .16, .04), 0x8f8a7e, .22, .56, .14));                            // eingemeisselte Zeichen
      L.push(part(box(.12, .04, .04), 0xd8c48a, -.16, .3, .14));
    } else if (kind === 'pickup') {
      L.push(part(new (G().OctahedronGeometry)(.2), 0xf2c14e, 0, .28, 0));
      const halo = new (G().TorusGeometry)(.24, .012, 4, 14); halo.rotateX(Math.PI / 2);
      L.push(part(halo, 0xffe9a8, 0, .28, 0));
    } else if (kind === 'gate') {
      for (const s of [-1, 1]) {
        L.push(part(box(.32, 2.2, .32), 0x6a6055, s * .75, 1.1, 0));
        L.push(part(box(.42, .12, .42), 0x5a564d, s * .75, .06, 0));
      }
      L.push(part(box(1.96, .3, .4), 0x7a7065, 0, 2.25, 0));
      L.push(part(box(1.7, .12, .2), 0x6a6055, 0, 2.06, 0));
      L.push(part(box(.5, .34, .1), 0x8a8578, 0, 1.84, .12));                               // Plakette
    } else {
      L.push(part(box(.4, .4, .4), 0x999999, 0, .2, 0));
    }
    g.add(figureMesh(L));
    return g;
  };

  M.colorOf = function (kind) { // Ersatzfarbe fuer alte Kapsel-Pfade
    const k = String(kind || '');
    return /warden|boss/i.test(k) ? 0x5a2a6e : /oni/i.test(k) ? 0x8a2a2a : /wolf/i.test(k) ? 0x555555 : 0x8f3b2e;
  };
  return M;
})();
