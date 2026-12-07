'use strict';
// 3D-Modelle (S3 Objekte, S4 Figuren): reine Koerper aus Primitiven, keine Spiellogik.
// Objekte werden zu EINEM Geometriestueck mit Backfarben zusammengekopiert, damit die
// Welt sie mit wenigen Draw-Calls instanziert zeichnen kann. Figuren sind kleine Groups.
SW.Models = (function () {
  const M = {}, cache = {};
  const T = () => window.THREE;
  const tr = () => new (T().MeshLambertMaterial)({ vertexColors: true });
  let MAT = null;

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
  const G = () => T();
  function box(w, h, d) { return new (G().BoxGeometry)(w, h, d); }
  function cyl(a, b, h, s) { return new (G().CylinderGeometry)(a, b, h, s || 8); }
  function cone(r, h, s) { return new (G().ConeGeometry)(r, h, s || 8); }
  function ico(r, d) { return new (G().IcosahedronGeometry)(r, d || 0); }
  function sph(r) { return new (G().SphereGeometry)(r, 10, 8); }

  const WOOD = 0x4a3626, BARK = 0x584431, STONE = 0x76736b, PLASTER = 0xd9d0b6;

  // ---- Objekte (S3) -----------------------------------------------------
  function buildProp(kind, v) {
    const L = [];
    if (kind === 'pine') {
      L.push(part(cyl(.07, .13, 1.0, 6), WOOD, 0, .5, 0));
      L.push(part(cone(.62, 1.0, 7), 0x2f5a2c, 0, 1.05, 0));
      L.push(part(cone(.5, .9, 7), 0x376331, 0, 1.55, 0));
      L.push(part(cone(.34, .8, 7), 0x3f6d35, 0, 2.05, 0));
    } else if (kind === 'broad') {
      L.push(part(cyl(.09, .15, .95, 6), WOOD, 0, .47, 0));
      L.push(part(ico(.62), 0x35682f, 0, 1.35, 0, 0, v, 0));
      L.push(part(ico(.42), 0x3d7336, .38, 1.15, .18));
      L.push(part(ico(.36), 0x2e5c2a, -.32, 1.2, -.2));
      L.push(part(ico(.3), 0x427a38, 0, 1.85, 0));
    } else if (kind === 'sakura') {
      L.push(part(cyl(.09, .16, 1.0, 6), 0x5a4038, 0, .5, 0));
      L.push(part(ico(.58), 0xdfa0b8, 0, 1.4, 0, 0, v, 0));
      L.push(part(ico(.4), 0xe8b2c6, .36, 1.18, .14));
      L.push(part(ico(.34), 0xd690aa, -.3, 1.22, -.16));
      L.push(part(ico(.28), 0xf0c4d4, .04, 1.86, .02));
    } else if (kind === 'dead') {
      L.push(part(cyl(.08, .16, 1.4, 6), BARK, 0, .7, 0));
      L.push(part(cyl(.04, .07, .9, 5), BARK, .3, 1.35, 0, 0, 0, -.7));
      L.push(part(cyl(.04, .07, .8, 5), BARK, -.26, 1.5, .1, .5, 0, .8));
    } else if (kind === 'bamboo') {
      for (let i = 0; i < 4; i++) {
        const a = v * 6.28 + i * 1.6, r = i ? .18 : 0;
        L.push(part(cyl(.05, .06, 2.4 + (i % 2) * .5, 5), 0x7a9a3f, Math.cos(a) * r, 1.2, Math.sin(a) * r, 0, a, (i % 3 - 1) * .05));
        L.push(part(cone(.16, .5, 5), 0x8fae48, Math.cos(a) * r, 2.3, Math.sin(a) * r, 0, a, 1.1));
      }
    } else if (kind === 'rock') {
      L.push(part(ico(.62), STONE, 0, .34, 0, .3, v * 6.28, 0, 1, .8, 1));
      L.push(part(ico(.36), 0x807d74, .46, .2, .18, 0, v * 4, .4));
      L.push(part(ico(.26), 0x63615a, -.4, .16, -.22));
    } else if (kind === 'pillar') {
      L.push(part(box(.5, 1.6, .5), 0x8a8578, 0, .8, 0, 0, v * 6.28, 0));
      L.push(part(box(.66, .18, .66), 0x9a9488, 0, 1.66, 0));
      L.push(part(box(.36, .1, .36), 0x6a6055, .04, 1.8, 0, 0, .3, .1));
    } else if (kind === 'torii') {
      L.push(part(cyl(.09, .1, 2.1, 6), 0xb5352b, -.8, 1.05, 0));
      L.push(part(cyl(.09, .1, 2.1, 6), 0xb5352b, .8, 1.05, 0));
      L.push(part(box(2.2, .16, .2), 0xb5352b, 0, 2.16, 0));
      L.push(part(box(2.5, .12, .26), 0x8f2a22, 0, 2.34, 0));
      L.push(part(box(1.7, .12, .16), 0xb5352b, 0, 1.72, 0));
    } else if (kind === 'lantern') {
      L.push(part(box(.36, .16, .36), STONE, 0, .08, 0));
      L.push(part(cyl(.09, .11, .5, 6), STONE, 0, .4, 0));
      L.push(part(box(.34, .3, .34), 0xd8c48a, 0, .78, 0));
      L.push(part(cone(.32, .22, 4), STONE, 0, 1.02, 0, 0, Math.PI / 4, 0));
    } else return buildHouse(kind, v);
    return merge(L);
  }

  // Haeuser: Grundflaeche 1x1, Wand .55, Dach bis 1.0 -> Instanz skaliert auf echte Groesse.
  function buildHouse(type, v) {
    const L = [];
    const roof = type === 'hall' ? 0x8a3a2e : type === 'shrine' ? 0x9a3a34 : type === 'hut' ? 0x8a7a4a : type === 'tent' ? 0xa89878 : [0x3a3a3e, 0x4a3a34, 0x333f38, 0x45353f][v % 4];
    const wall = type === 'shrine' ? 0xe9e2ce : type === 'hall' ? 0xcfc3a4 : type === 'hut' ? 0xbc9f72 : PLASTER;
    if (type === 'tent') {
      L.push(part(cone(.78, 1.0, 6), 0xa89878, 0, .5, 0));
      L.push(part(cyl(.03, .03, 1.2, 4), WOOD, 0, .6, 0));
      L.push(part(box(.5, .5, .04), 0x3a3128, 0, .22, .62, -.18, 0, 0));
      return merge(L);
    }
    if (type === 'cave') {
      L.push(part(ico(.95), 0x5a5750, 0, .4, 0, 0, v, 0, 1.2, .75, 1));
      L.push(part(ico(.5), 0x4e4b46, .75, .3, -.3));
      L.push(part(box(.55, .62, .3), 0x101014, 0, .28, .56));
      return merge(L);
    }
    L.push(part(box(1.02, .07, 1.02), 0x8a8578, 0, .035, 0));                    // Sockel
    L.push(part(box(.92, .5, .92), wall, 0, .3, 0));                              // Waende
    for (const sx of [-.44, .44]) for (const sz of [-.44, .44]) L.push(part(box(.07, .5, .07), WOOD, sx, .3, sz)); // Pfosten
    L.push(part(box(.96, .06, .06), WOOD, 0, .5, .46));                          // Balken vorn
    L.push(part(box(.06, .06, .96), WOOD, .46, .5, 0));
    if (type === 'hall' || type === 'shrine') {
      L.push(part(cone(.7, .42, 4), roof, 0, .72, 0, 0, Math.PI / 4, 0));
      L.push(part(box(1.0, .07, .07), type === 'hall' ? 0xc9a03c : 0x6a6055, 0, .9, 0));
    } else {
      L.push(part(cone(.66, .38, 4), roof, 0, .7, 0, 0, Math.PI / 4, 0));
      L.push(part(box(.94, .06, .06), 0x2a2a2c, 0, .53, 0));                      // Traufe
      L.push(part(box(.06, .06, .94), 0x2a2a2c, 0, .53, 0));
    }
    L.push(part(box(.19, .3, .05), 0x5a4028, 0, .17, .46));                       // Tuer
    L.push(part(box(.1, .1, .05), 0xf2c14e, -.26, .33, .46));                     // Fenster
    L.push(part(box(.1, .1, .05), 0xf2c14e, .26, .33, .46));
    return merge(L);
  }

  M.prop = function (kind, opt) {
    const v = opt && opt.v != null ? opt.v : 0;
    const key = kind + '|' + v;
    if (!cache[key]) cache[key] = buildProp(kind, v);
    return cache[key];
  };
  M.material = function () { return MAT || (MAT = tr()); };

  // ---- Figuren (S4) -----------------------------------------------------
  function mat(hex) { return new (T().MeshLambertMaterial)({ color: hex }); }
  function limb(g, hex, w, h, d, x, y, z) {
    const m = new (G().Mesh)(box(w, h, d), mat(hex));
    m.position.set(x, y, z); m.castShadow = false;
    g.add(m); return m;
  }
  function humanoid(opt) {
    const o = opt || {}, g = new (G().Group)();
    const kim = o.kimono != null ? o.kimono : 0xb5352b, pants = o.pants != null ? o.pants : 0x2b2b33;
    const skin = 0xd8b48a, hat = o.hat;
    const sc = o.scale || 1;
    const legL = limb(g, pants, .15, .46, .16, -.12, .24, 0), legR = limb(g, pants, .15, .46, .16, .12, .24, 0);
    limb(g, kim, .42, .5, .26, 0, .72, 0);
    limb(g, kim, .5, .16, .3, 0, .94, 0);                    // Schultern
    const armL = limb(g, kim, .12, .42, .13, -.29, .72, 0);
    // Rechter Arm haengt an einer Schulter-Achse, damit Schwert und Arm zusammen schwingen.
    const armPivot = new (G().Group)(); armPivot.position.set(.29, .95, 0); g.add(armPivot);
    const armR = new (G().Mesh)(box(.12, .42, .13), mat(kim)); armR.position.set(0, -.23, 0); armR.castShadow = false; armPivot.add(armR);
    const head = new (G().Mesh)(sph(.17), mat(skin)); head.position.set(0, 1.14, 0); g.add(head);
    if (hat) {
      const h = new (G().Mesh)(cone(hat.r || .3, hat.h || .16, 10), mat(hat.c || 0xd8c48a));
      h.position.set(0, 1.28, 0); g.add(h);
    }
    if (o.horns) {
      for (const s of [-1, 1]) {
        const h = new (G().Mesh)(cone(.05, .2, 5), mat(0xe8e0cc));
        h.position.set(s * .12, 1.3, -.02); h.rotation.z = -s * .4; g.add(h);
      }
    }
    let weapon = null;
    if (o.weapon) {
      weapon = new (G().Mesh)(box(.05, o.weapon === 'club' ? .9 : .98, .05), mat(o.weapon === 'club' ? 0x5a4028 : 0xdfe4ea));
      weapon.position.set(.05, -.19, .02); weapon.rotation.z = .18; armPivot.add(weapon);
    }
    g.scale.setScalar(sc);
    g.userData = { legs: [legL, legR], arms: [armL, armR], head, armPivot, weapon };
    return g;
  }
  function wolf() {
    const g = new (G().Group)(), fur = 0x50505a, dark = 0x3a3a42;
    limb(g, fur, .34, .34, .78, 0, .52, 0);
    limb(g, dark, .26, .26, .3, 0, .56, -.46);
    for (const sx of [-.16, .16]) for (const sz of [-.28, .28]) limb(g, dark, .1, .42, .1, sx, .21, sz);
    const tail = new (G().Mesh)(cone(.09, .42, 5), mat(fur)); tail.position.set(0, .6, .5); tail.rotation.x = -1.0; g.add(tail);
    const ear = new (G().Mesh)(cone(.06, .16, 4), mat(0x2a2a30)); ear.position.set(-.08, .74, -.44); g.add(ear);
    const ear2 = ear.clone(); ear2.position.x = .08; g.add(ear2);
    g.userData = { legs: [] };
    return g;
  }
  M.figure = function (kind, opt) {
    const k = String(kind || ''), o = opt || {};
    if (k === 'player') return humanoid({ kimono: 0xb5352b, pants: 0x26262e, weapon: 'katana', hat: { r: .3, h: .16, c: 0xc9b183 } });
    if (k === 'npc') {
      const pal = [0x3f6b8a, 0x6a4a7a, 0x3f7a5a, 0x8a5a3a, 0x5a5a8a, 0x7a3a4a];
      return humanoid({ kimono: pal[(o.v || 0) % pal.length], pants: 0x2e2a30, hat: { r: .34, h: .18, c: 0xcdb98e } });
    }
    if (k === 'wolf') return wolf();
    if (k === 'monk') {
      const g = humanoid({ kimono: 0x8a6a3a, pants: 0x6a5228, hat: { r: .24, h: .12, c: 0xc9b183 } });
      const staff = new (G().Mesh)(cyl(.035, .04, 1.7, 5), mat(0x6a5238)); staff.position.set(.36, .85, .04); g.add(staff);
      return g;
    }
    if (k === 'shadow') return humanoid({ kimono: 0x2a2a38, pants: 0x1c1c26, weapon: 'katana' });
    if (/warden|boss/i.test(k)) return humanoid({ kimono: 0x4a2a5e, pants: 0x2a1c34, horns: true, weapon: 'club', scale: 1.35 });
    if (/oni/i.test(k)) return humanoid({ kimono: 0x7a2a26, pants: 0x3a1c1a, horns: true, weapon: 'club', scale: 1.25 });
    if (/monk|templ/i.test(k)) return M.figure('monk');
    if (/wolf|dog|beast/i.test(k)) return wolf();
    if (/shadow|ninja|assassin/i.test(k)) return M.figure('shadow');
    return humanoid({ kimono: 0x7a5a3a, pants: 0x3a2e26, weapon: 'katana' });
  };
  // Kleine Dinge (S2-Rest): Truhe, Schrein, Altar, Portal, Inschrift, Tor, Pickup.
  M.thing = function (kind) {
    const g = new (G().Group)();
    const add = (m, x, y, z) => { m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
    if (kind === 'chest') {
      add(new (G().Mesh)(box(.7, .42, .45), mat(0x6b4a2a)), 0, .21, 0);
      add(new (G().Mesh)(box(.74, .16, .49), mat(0xc9a03c)), 0, .5, 0);
      add(new (G().Mesh)(box(.1, .12, .1), mat(0x8a6a2a)), .26, .54, 0);
    } else if (kind === 'shrine') {
      add(new (G().Mesh)(cyl(.52, .62, .22, 8), mat(0x8a8578)), 0, .11, 0);
      add(new (G().Mesh)(box(.4, 1.2, .4), mat(0x9a9488)), 0, .8, 0);
      const r = new (G().Mesh)(new (G().TorusGeometry)(.34, .06, 6, 16), mat(0xf2c14e));
      r.rotation.x = Math.PI / 2; add(r, 0, 1.45, 0);
      add(new (G().Mesh)(cone(.5, .26, 4), mat(0x6a6055)), 0, 1.72, 0).rotation.y = Math.PI / 4;
    } else if (kind === 'altar') {
      add(new (G().Mesh)(box(1.3, .5, .85), mat(0x8a8578)), 0, .25, 0);
      add(new (G().Mesh)(box(1.4, .1, .95), mat(0x9a9488)), 0, .53, 0);
      add(new (G().Mesh)(box(.3, .26, .3), mat(0xc9a03c)), 0, .7, 0);
    } else if (kind === 'portal') {
      const r = new (G().Mesh)(new (G().TorusGeometry)(.85, .09, 6, 20), mat(0x7fd0ff));
      r.position.y = 1.15; g.add(r);
      const d = new (G().Mesh)(new (G().CircleGeometry)(.78, 18), new (G().MeshBasicMaterial)({ color: 0x3fa8d8, transparent: true, opacity: .35, side: 2 }));
      d.position.y = 1.15; g.add(d);
    } else if (kind === 'inscription') {
      add(new (G().Mesh)(box(.9, .8, .25), mat(0x8f8a7e)), 0, .4, 0);
      add(new (G().Mesh)(box(.8, .1, .1), mat(0xd8c48a)), 0, .62, .14);
    } else if (kind === 'pickup') {
      const m = new (G().Mesh)(new (G().OctahedronGeometry)(.2), mat(0xf2c14e)); add(m, 0, .28, 0);
    } else if (kind === 'gate') {
      add(new (G().Mesh)(box(.3, 2.2, .3), mat(0x6a6055)), -.75, 1.1, 0);
      add(new (G().Mesh)(box(.3, 2.2, .3), mat(0x6a6055)), .75, 1.1, 0);
      add(new (G().Mesh)(box(1.9, .3, .4), mat(0x7a7065)), 0, 2.25, 0);
    } else {
      add(new (G().Mesh)(box(.4, .4, .4), mat(0x999999)), 0, .2, 0);
    }
    return g;
  };

  M.colorOf = function (kind) { // Ersatzfarbe fuer alte Kapsel-Pfade
    const k = String(kind || '');
    return /warden|boss/i.test(k) ? 0x5a2a6e : /oni/i.test(k) ? 0x8a2a2a : /wolf/i.test(k) ? 0x555555 : 0x8f3b2e;
  };
  return M;
})();
