'use strict';
// 3D-Koerper der Tiere (Phase 7). Reine Geometrie aus Primitiven, ein Material,
// Vertexfarben. Kein GLB, keine Animation, keine Textur. Der Kopf ist ein eigenes
// Mesh, damit SW.Wildlife ihn beim Laufen leicht heben und senken kann.
SW.Animals3D = (function () {
  const V = {};
  const T = () => window.THREE;
  function paint(g, c) {
    const col = new (T().Color)(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new (T().BufferAttribute)(a, 3));
    return g;
  }
  function part(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
    const Th = T(), g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new Th.Matrix4().compose(
      new Th.Vector3(x || 0, y || 0, z || 0),
      new Th.Quaternion().setFromEuler(new Th.Euler(rx || 0, ry || 0, rz || 0)),
      new Th.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    return paint(g, color);
  }
  function merge(list) {
    const Th = T();
    let n = 0;
    for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const g of list) {
      const p = g.attributes.position.array, nn = g.attributes.normal.array, cc = g.attributes.color.array, k = g.attributes.position.count * 3;
      pos.set(p, o); nor.set(nn, o); col.set(cc, o); o += k;
      g.dispose();
    }
    const out = new Th.BufferGeometry();
    out.setAttribute('position', new Th.BufferAttribute(pos, 3));
    out.setAttribute('normal', new Th.BufferAttribute(nor, 3));
    out.setAttribute('color', new Th.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }
  function scaleGeo(g, k) {
    if (!(k > 0) || Math.abs(k - 1) < 1e-6) return g;
    const a = g.attributes.position.array;
    for (let i = 0; i < a.length; i++) a[i] *= k;
    g.attributes.position.needsUpdate = true;
    g.computeBoundingSphere();
    return g;
  }
  const box = (w, h, d) => new (T().BoxGeometry)(w, h, d);
  const cone = (r, h, s) => new (T().ConeGeometry)(r, h, s || 6);
  const cyl = (r, h, s) => new (T().CylinderGeometry)(r, r, h, s || 6);
  const sph = r => new (T().SphereGeometry)(r, 8, 6);
  const REF = { deer: 1.36, fox: 0.72, rabbit: 0.48, bird: 0.34, crane: 1.06, boar: 0.94 };

  // Quadruped: koerper, hals, kopf, beine. cfg haelt Masse in Referenzhoehe.
  function quadruped(sp, cfg) {
    const body = [], head = [];
    const c = sp.body, a = sp.accent, l = sp.leg || '#3a2f28';
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      body.push(part(box(cfg.legW, cfg.legH, cfg.legW), l, sx * cfg.legX, cfg.legH / 2, sz * cfg.legZ));
    body.push(part(box(cfg.bw, cfg.bh, cfg.bl), c, 0, cfg.by, 0));
    body.push(part(box(cfg.bw * .92, cfg.bh * .9, cfg.bl * .35), c, 0, cfg.by + .03, cfg.bl * .38));
    if (cfg.tail) body.push(part(cone(cfg.tailR, cfg.tailH, 5), a, 0, cfg.tailY, -cfg.bl * .5, -1.2, 0, 0));
    if (cfg.mane) for (let i = 0; i < 3; i++) body.push(part(cone(cfg.maneR, cfg.maneH, 4), a, 0, cfg.by + cfg.bh * .5, cfg.bl * (.1 - i * .18), -.3, 0, 0));
    if (cfg.neck) body.push(part(box(cfg.neckW, cfg.neckH, cfg.neckW), c, 0, cfg.neckY, cfg.bl * .42, -cfg.neckTilt, 0, 0));
    head.push(part(box(cfg.headW, cfg.headH, cfg.headL), c, 0, cfg.headY, cfg.headZ));
    if (cfg.snout) head.push(part(box(cfg.snoutW, cfg.snoutH, cfg.snoutL), a, 0, cfg.headY - cfg.headH * .18, cfg.headZ + cfg.headL * .55));
    for (const sx of [-1, 1]) {
      if (cfg.ear) head.push(part(cone(cfg.earR, cfg.earH, 4), c, sx * cfg.headW * .38, cfg.headY + cfg.headH * .6, cfg.headZ - cfg.headL * .1, .15, 0, sx * .18));
      if (cfg.antler) {
        for (let i = 0; i < 2; i++) {
          const dz = cfg.headZ - cfg.headL * .05 - i * .05;
          head.push(part(box(.025, .3, .025), a, sx * .07, cfg.headY + .26 + i * .03, dz, 0, 0, sx * .28));
          head.push(part(box(.025, .18, .025), a, sx * (.07 + .08), cfg.headY + .38, dz - .04, 0, 0, sx * 1.1));
        }
      }
      if (cfg.tusk) head.push(part(cone(.02, .12, 4), '#e8e0cc', sx * .07, cfg.headY - .06, cfg.headZ + .22, 1.9, 0, 0));
    }
    return { body: body, head: head };
  }
  function bird(sp, crane) {
    const body = [], head = [], c = sp.body, a = sp.accent, l = sp.leg;
    const legH = crane ? .5 : .14, by = legH + (crane ? .16 : .07);
    for (const sx of [-1, 1]) body.push(part(cyl(crane ? .012 : .008, legH, 4), l, sx * (crane ? .04 : .03), legH / 2, 0));
    body.push(part(box(crane ? .17 : .11, crane ? .15 : .1, crane ? .38 : .24), c, 0, by, 0));
    body.push(part(box(crane ? .2 : .13, .03, crane ? .2 : .14), a, 0, by + (crane ? .09 : .06), -0.01)); // Ruecken
    body.push(part(box(crane ? .12 : .08, .02, crane ? .26 : .16), a, 0, by + .01, -(crane ? .28 : .16), .25, 0, 0)); // Schwanz
    for (const sx of [-1, 1]) body.push(part(box(crane ? .03 : .02, crane ? .14 : .09, crane ? .26 : .18), c, sx * (crane ? .1 : .07), by + .03, .02, 0, sx * .5, sx * .35)); // Fluegel
    if (crane) body.push(part(cyl(.025, .46, 4), c, 0, by + .3, .12, -.3, 0, 0));
    else body.push(part(box(.05, .05, .06), c, 0, by + .06, .1));
    const hy = by + (crane ? .56 : .08), hz = crane ? .2 : .13;
    head.push(part(box(crane ? .07 : .06, crane ? .07 : .05, crane ? .1 : .07), c, 0, hy, hz));
    head.push(part(cone(crane ? .018 : .015, crane ? .12 : .07, 4), a, 0, hy - .01, hz + (crane ? .09 : .06), 1.57, 0, 0));
    if (crane) head.push(part(box(.05, .03, .05), '#b23a2e', 0, hy + .045, hz - .01)); // rote Krone
    return { body: body, head: head };
  }

  V.REF = REF;
  V.build = function (sp) {
    if (!sp || !window.THREE) return null;
    let parts;
    if (sp.id === 'deer') parts = quadruped(sp, { legW: .07, legH: .58, legX: .18, legZ: .3, bw: .4, bh: .34, bl: .86, by: .8,
      neckW: .15, neckH: .34, neckY: 1.0, neckTilt: .55, headW: .19, headH: .16, headL: .3, headY: 1.2, headZ: .6,
      snout: true, snoutW: .12, snoutH: .09, snoutL: .12, ear: true, earR: .055, earH: .13, antler: true, tail: true, tailR: .035, tailH: .16, tailY: .9 });
    else if (sp.id === 'fox') parts = quadruped(sp, { legW: .045, legH: .26, legX: .1, legZ: .2, bw: .22, bh: .19, bl: .54, by: .38,
      neckW: .11, neckH: .14, neckY: .5, neckTilt: .35, headW: .15, headH: .13, headL: .2, headY: .58, headZ: .3,
      snout: true, snoutW: .08, snoutH: .07, snoutL: .1, ear: true, earR: .05, earH: .13, tail: true, tailR: .09, tailH: .4, tailY: .46 });
    else if (sp.id === 'rabbit') parts = quadruped(sp, { legW: .04, legH: .13, legX: .08, legZ: .12, bw: .18, bh: .18, bl: .3, by: .22,
      headW: .13, headH: .12, headL: .14, headY: .38, headZ: .17, snout: false, ear: false, tail: true, tailR: .05, tailH: .08, tailY: .3 });
    else if (sp.id === 'boar') parts = quadruped(sp, { legW: .06, legH: .28, legX: .14, legZ: .25, bw: .36, bh: .32, bl: .68, by: .48,
      headW: .24, headH: .22, headL: .24, headY: .55, headZ: .44, snout: true, snoutW: .16, snoutH: .12, snoutL: .1,
      ear: true, earR: .045, earH: .1, tusk: true, mane: true, maneR: .05, maneH: .13, tail: true, tailR: .025, tailH: .14, tailY: .56 });
    else parts = bird(sp, sp.id === 'crane');
    const k = (sp.size || REF[sp.id] || 1) / (REF[sp.id] || 1);
    return {
      body: scaleGeo(merge(parts.body), k),
      head: scaleGeo(merge(parts.head), k),
      height: (sp.size || REF[sp.id] || 1)
    };
  };
  return V;
})();
