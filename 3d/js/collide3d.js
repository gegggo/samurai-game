'use strict';
// Zentrales 3D-Kollisionssystem (0.99.0). Ein Vorrat aus achsen- oder drehbaren
// Kaesten/Cylindern in Kachelkoordinaten; die 3D-Welt meldet ihre Gebaeude, Zaeune,
// Tuerme und Plattformen hier an. Der 3D-Spieler fragt nur noch diese Liste.
// Keine Szene, kein THREE: reine Rechnung, damit sie auch im Test ohne GPU laeuft.
//
//   addBox(x, z, w, d, yaw, y0, y1, tag)   Mitte, volle Groesse (Kacheln), Hoehenbereich
//   addCyl(x, z, r, y0, y1, tag)
//   clear(tag) / clearAll()                Chunks bzw. Weltwechsel
//   block(x, z, y, r)                      steht ein Koerper (Fuss y, Radius r) im Weg?
//   resolve(x, z, y, r)                    aus allen Hindernissen schieben
//   ground(x, z, y, r)                     begehbare Oberflaeche (Boden/Plattform) oder null
//
// Ein Koerper ist 1,4 Welteinheiten hoch; die Fuesse stehen auf y. Ein Dach ueber dem
// Kopf blockiert deshalb nicht, eine Wand in Kniehoehe schon.
SW.Collide3D = (function () {
  const V = { count: 0 };
  const CAP = 20000, CELL = 4, BODY_H = 1.4, TAU = Math.PI * 2;
  const all = [];                  // jeder Eintrag ist ein Koerper (on = false nach clear)
  const pool = [];                 // freigegebene Eintraege, kein Muell je Frame
  const grid = new Map();          // Zellen-Schluessel -> Indizes in all
  const out = { x: 0, z: 0, hit: false };
  let live = 0, meshStamp = 0;

  const cellKey = (cx, cz) => cx + ',' + cz;
  const finite = v => typeof v === 'number' && isFinite(v);
  const fnum = (v, d) => finite(v) ? v : d;

  function cellsFor(e, fn) {
    const ex = Math.abs(e.c) * e.hw + Math.abs(e.s) * e.hd;
    const ez = Math.abs(e.s) * e.hw + Math.abs(e.c) * e.hd;
    const x0 = Math.floor((e.x - ex) / CELL), x1 = Math.floor((e.x + ex) / CELL);
    const z0 = Math.floor((e.z - ez) / CELL), z1 = Math.floor((e.z + ez) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) fn(cellKey(cx, cz));
  }
  function insert(e, i) {
    cellsFor(e, k => { let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); });
  }
  function rebuild() {
    grid.clear();
    for (let i = 0; i < all.length; i++) if (all[i].on) insert(all[i], i);
  }
  // Ausgediente Eintraege wirklich entfernen: sonst zeigt `all` nach dem Wiederverwenden
  // eines gepoolten Objekts auf denselben Koerper zweimal (doppelte Kollision).
  function compact() {
    let n = 0;
    for (let i = 0; i < all.length; i++) if (all[i].on) all[n++] = all[i];
    all.length = n; live = n;
    rebuild();
  }
  function add(e) {
    if (live >= CAP) return false; // Notbremse: nie unbegrenzt wachsen
    e.on = true;
    all.push(e); live++;
    insert(e, all.length - 1);
    return true;
  }
  function make() { const e = pool.pop(); return e || {}; }

  // ---- Anmelden ----------------------------------------------------------
  V.addBox = function (x, z, w, d, yaw, y0, y1, tag) {
    try {
      if (!finite(x) || !finite(z) || !finite(w) || !finite(d)) return false;
      const hw = Math.abs(w) / 2, hd = Math.abs(d) / 2;
      if (!(hw > 0) || !(hd > 0)) return false;
      const e = make();
      e.kind = 0; e.x = x; e.z = z; e.hw = hw; e.hd = hd;
      e.yaw = finite(yaw) ? yaw % TAU : 0;
      e.c = Math.cos(e.yaw); e.s = Math.sin(e.yaw);
      e.y0 = Math.min(fnum(y0, -1e9), fnum(y1, 1e9));
      e.y1 = Math.max(fnum(y0, -1e9), fnum(y1, 1e9));
      e.tag = String(tag || '');
      e.tris = null; e.grid = null; e.seen = null; e.triCount = 0;
      // Nur ausdrueckliche Bodenflaechen tragen den Spieler. Wandoberseiten nie:
      // sonst bleibt die Figur auf einer Mauer stehen, die sie nicht betreten soll.
      e.top = /floor|platform|deck|bridge|stair|ramp/i.test(e.tag);
      return add(e);
    } catch (err) { return false; }
  };
  V.addCyl = function (x, z, r, y0, y1, tag) {
    try {
      if (!finite(x) || !finite(z) || !finite(r) || !(r > 0)) return false;
      const e = make();
      e.kind = 1; e.x = x; e.z = z; e.hw = r; e.hd = r; e.yaw = 0; e.c = 1; e.s = 0;
      e.y0 = Math.min(fnum(y0, -1e9), fnum(y1, 1e9));
      e.y1 = Math.max(fnum(y0, -1e9), fnum(y1, 1e9));
      e.tag = String(tag || ''); e.top = false;
      e.tris = null; e.grid = null; e.seen = null; e.triCount = 0;
      return add(e);
    } catch (err) { return false; }
  };
  // Mesh-Collider: flache Dreiecksliste [ax,az,bx,bz,cx,cz, ...] in Weltkoordinaten.
  // Ein Eintrag traegt viele Dreiecke; die grobe Zelle kommt aus der AABB, die
  // feine Suche aus einem eigenen 1-Kachel-Raster. So kostet ein grosses Mesh
  // nicht bei jeder Spielerfrage alle Dreiecke.
  V.addMesh = function (tris, y0, y1, tag) {
    try {
      if (!tris || tris.length < 6 || tris.length % 6 !== 0) return false;
      if (live >= CAP) return false;
      const t = tris instanceof Float32Array ? tris : new Float32Array(tris);
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < t.length; i += 2) {
        const x = t[i], z = t[i + 1];
        if (!finite(x) || !finite(z)) return false;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
      const e = make();
      e.kind = 2; e.x = (minX + maxX) / 2; e.z = (minZ + maxZ) / 2;
      e.hw = Math.max(.01, (maxX - minX) / 2); e.hd = Math.max(.01, (maxZ - minZ) / 2);
      e.yaw = 0; e.c = 1; e.s = 0;
      e.y0 = Math.min(fnum(y0, -1e9), fnum(y1, 1e9));
      e.y1 = Math.max(fnum(y0, -1e9), fnum(y1, 1e9));
      e.tag = String(tag || '');
      e.top = /floor|platform|deck|bridge|stair|ramp/i.test(e.tag);
      e.tris = t; e.triCount = t.length / 6;
      e.grid = new Map(); e.seen = new Int32Array(e.triCount);
      let cells = 0;
      for (let i = 0; i < e.triCount; i++) {
        const o = i * 6;
        const ax = t[o], az = t[o + 1], bx = t[o + 2], bz = t[o + 3], cx = t[o + 4], cz = t[o + 5];
        const x0 = Math.floor(Math.min(ax, bx, cx)), x1 = Math.floor(Math.max(ax, bx, cx));
        const z0 = Math.floor(Math.min(az, bz, cz)), z1 = Math.floor(Math.max(az, bz, cz));
        const span = (x1 - x0 + 1) * (z1 - z0 + 1);
        cells += span;
        if (span > 4096 || cells > 20000) { e.grid = null; break; }
        for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
          const k = gx + ',' + gz;
          let a = e.grid.get(k); if (!a) e.grid.set(k, a = []);
          a.push(i);
        }
      }
      return add(e);
    } catch (err) { return false; }
  };
  V.clear = function (tag) {
    if (tag === undefined) return V.clearAll();
    const t = String(tag);
    for (let i = 0; i < all.length; i++) {
      const e = all[i];
      if (e.on && e.tag === t) { e.on = false; e.tris = null; e.grid = null; e.seen = null; pool.push(e); }
    }
    compact();
    return true;
  };
  V.clearAll = function () {
    pool.length = 0; all.length = 0; grid.clear(); live = 0;
    return true;
  };

  // ---- Abfragen ----------------------------------------------------------
  // Kandidaten im Umkreis; callback bekommt jeden aktiven Koerper genau einmal.
  function near(x, z, r, fn) {
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const a = grid.get(cellKey(cx, cz));
      if (!a) continue;
      for (let i = 0; i < a.length; i++) {
        const e = all[a[i]];
        if (!e || !e.on) continue;
        if (fn(e) === true) return true;
      }
    }
    return false;
  }
  // ---- Dreieckshelfer fuer Mesh-Collider --------------------------------
  // Naechster Punkt auf einem Dreieck in der XZ-Ebene. inside = Punkt liegt im
  // Dreieck; sonst liegt der Punkt auf der naechsten Kante oder Ecke.
  function closestOnTri(ax, az, bx, bz, cx, cz, px, pz) {
    const v0x = bx - ax, v0z = bz - az, v1x = cx - ax, v1z = cz - az;
    const v2x = px - ax, v2z = pz - az;
    const d00 = v0x * v0x + v0z * v0z, d01 = v0x * v1x + v0z * v1z, d11 = v1x * v1x + v1z * v1z;
    const d20 = v2x * v0x + v2z * v0z, d21 = v2x * v1x + v2z * v1z;
    const den = d00 * d11 - d01 * d01;
    if (Math.abs(den) > 1e-12) {
      const u = (d11 * d20 - d01 * d21) / den, v = (d00 * d21 - d01 * d20) / den;
      if (u >= -1e-7 && v >= -1e-7 && u + v <= 1 + 1e-7) return { x: px, z: pz, inside: true };
    }
    let best = null;
    const edge = (x1, z1, x2, z2) => {
      const dx = x2 - x1, dz = z2 - z1, l2 = dx * dx + dz * dz;
      let q = l2 > 1e-12 ? ((px - x1) * dx + (pz - z1) * dz) / l2 : 0;
      q = q < 0 ? 0 : q > 1 ? 1 : q;
      const x = x1 + dx * q, z = z1 + dz * q, d2 = (px - x) * (px - x) + (pz - z) * (pz - z);
      if (!best || d2 < best.d2) best = { x: x, z: z, d2: d2 };
    };
    edge(ax, az, bx, bz); edge(bx, bz, cx, cz); edge(cx, cz, ax, az);
    return { x: best.x, z: best.z, inside: false };
  }
  // Naechste Kante eines Dreiecks mit nach aussen zeigender Normale.
  function nearestEdge(ax, az, bx, bz, cx, cz, px, pz) {
    const mx = (ax + bx + cx) / 3, mz = (az + bz + cz) / 3;
    let best = null;
    const edge = (x1, z1, x2, z2) => {
      let nx = -(z2 - z1), nz = x2 - x1;
      const l = Math.hypot(nx, nz);
      if (l < 1e-9) return;
      nx /= l; nz /= l;
      if ((px - mx) * nx + (pz - mz) * nz < 0) { nx = -nx; nz = -nz; }
      const d = Math.abs((px - x1) * nx + (pz - z1) * nz);
      if (!best || d < best.d) best = { nx: nx, nz: nz, d: d };
    };
    edge(ax, az, bx, bz); edge(bx, bz, cx, cz); edge(cx, cz, ax, az);
    return best || { nx: 1, nz: 0, d: 0 };
  }
  // Nur die Dreiecke in der Naehe pruefen (1-Kachel-Raster, 3x3 Zellen).
  function meshNear(e, x, z, fn) {
    if (!e.grid) {
      for (let i = 0; i < e.triCount; i++) if (fn(i) === true) return true;
      return false;
    }
    meshStamp++;
    if (meshStamp > 0x3fffffff) { meshStamp = 1; e.seen.fill(0); }
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
      const a = e.grid.get(gx + ',' + gz);
      if (!a) continue;
      for (let j = 0; j < a.length; j++) {
        const i = a[j];
        if (e.seen[i] === meshStamp) continue;
        e.seen[i] = meshStamp;
        if (fn(i) === true) return true;
      }
    }
    return false;
  }
  function meshHit(e, x, z, r) {
    return meshNear(e, x, z, i => {
      const o = i * 6, t = e.tris;
      const c = closestOnTri(t[o], t[o + 1], t[o + 2], t[o + 3], t[o + 4], t[o + 5], x, z);
      if (c.inside) return true;
      const dx = x - c.x, dz = z - c.z;
      return dx * dx + dz * dz < r * r;
    });
  }
  function meshPush(e, x, z, r) {
    let best = null;
    meshNear(e, x, z, i => {
      const o = i * 6, t = e.tris;
      const ax = t[o], az = t[o + 1], bx = t[o + 2], bz = t[o + 3], cx = t[o + 4], cz = t[o + 5];
      const c = closestOnTri(ax, az, bx, bz, cx, cz, x, z);
      let nx, nz, push;
      if (c.inside) {
        const edge = nearestEdge(ax, az, bx, bz, cx, cz, x, z);
        nx = edge.nx; nz = edge.nz; push = r + edge.d;
      } else {
        const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz);
        if (d >= r) return false;
        if (d < 1e-6) {
          const edge = nearestEdge(ax, az, bx, bz, cx, cz, x, z);
          nx = edge.nx; nz = edge.nz; push = r;
        } else { nx = dx / d; nz = dz / d; push = r - d; }
      }
      if (!best || push > best.push) best = { nx: nx, nz: nz, push: push };
      return false;
    });
    return best;
  }
  function meshContains(e, x, z) {
    return meshNear(e, x, z, i => {
      const o = i * 6, t = e.tris;
      return closestOnTri(t[o], t[o + 1], t[o + 2], t[o + 3], t[o + 4], t[o + 5], x, z).inside;
    });
  }

  // Kreis gegen Koerper: Abstand im lokalen System.
  const HIT = {};
  function hit(e, x, z, r) {
    if (e.kind === 1) {
      const dx = x - e.x, dz = z - e.z, rr = r + e.hw;
      return dx * dx + dz * dz < rr * rr;
    }
    if (e.kind === 2) return meshHit(e, x, z, r);
    const dx = x - e.x, dz = z - e.z;
    const lx = dx * e.c + dz * e.s, lz = -dx * e.s + dz * e.c;
    const px = lx < -e.hw ? -e.hw : lx > e.hw ? e.hw : lx;
    const pz = lz < -e.hd ? -e.hd : lz > e.hd ? e.hd : lz;
    const ex = lx - px, ez = lz - pz;
    if (ex * ex + ez * ez < r * r) {
      HIT.lx = lx; HIT.lz = lz; HIT.ex = ex; HIT.ez = ez;
      return true;
    }
    return false;
  }
  function vertical(e, y) { return !(y + BODY_H <= e.y0 || y + .06 >= e.y1); }

  V.block = function (x, z, y, r) {
    if (!live || !finite(x) || !finite(z)) return false;
    const rr = Math.max(.01, fnum(r, .28)), fy = fnum(y, 0);
    // Begehbare Flaechen (top) tragen ueber V.ground; sie sind keine Wand.
    // Sonst blockiert eine GLB-Bodenplatte den Spieler in ihrer ganzen Grundflaeche.
    return near(x, z, rr, e => !e.top && vertical(e, fy) && hit(e, x, z, rr));
  };

  // Aus jedem ueberlappenden Koerper herausschieben. Mehrere Durchlaeufe, damit
  // eine Ecke aus zwei Waenden nicht in der Wand stehen bleibt.
  V.resolve = function (x, z, y, r) {
    out.x = x; out.z = z; out.hit = false;
    if (!live || !finite(x) || !finite(z)) return out;
    const rr = Math.max(.01, fnum(r, .28)), fy = fnum(y, 0);
    let px = x, pz = z;
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      near(px, pz, rr, e => {
        if (e.top || !vertical(e, fy) || !hit(e, px, pz, rr)) return false;
        let nx = 0, nz = 0, push = 0;
        if (e.kind === 1) {
          const dx = px - e.x, dz = pz - e.z, d = Math.hypot(dx, dz);
          if (d < 1e-5) { nx = 1; nz = 0; push = rr + e.hw; }
          else { nx = dx / d; nz = dz / d; push = rr + e.hw - d; }
        } else if (e.kind === 2) {
          // Steckt der Spieler im Mesh, reicht die naechste Dreieckskante nicht:
          // an einer internen Diagonale schieben sich beide Dreiecke hin und her.
          // Dann aus der AABB des Meshes herausschieben; aussen zaehlen weiter
          // die feinen Dreieckskanten.
          if (meshContains(e, px, pz)) {
            const lx = px - e.x, lz = pz - e.z;
            const ox = e.hw - Math.abs(lx), oz = e.hd - Math.abs(lz);
            if (ox < oz) { nx = lx < 0 ? -1 : 1; nz = 0; push = ox + rr; }
            else { nx = 0; nz = lz < 0 ? -1 : 1; push = oz + rr; }
          } else {
            const p = meshPush(e, px, pz, rr);
            if (!p) return false;
            nx = p.nx; nz = p.nz; push = p.push;
          }
        } else {
          const ex = HIT.ex, ez = HIT.ez, d = Math.hypot(ex, ez);
          if (d > 1e-5) { nx = ex / d; nz = ez / d; push = rr - d; }
          else { // Mitte im Kasten: ueber die naechste Seite hinaus
            const ox = e.hw - Math.abs(HIT.lx), oz = e.hd - Math.abs(HIT.lz);
            if (ox < oz) { nx = HIT.lx < 0 ? -1 : 1; nz = 0; push = ox + rr; }
            else { nx = 0; nz = HIT.lz < 0 ? -1 : 1; push = oz + rr; }
          }
          // lokal -> Welt
          const wx = nx * e.c - nz * e.s, wz = nx * e.s + nz * e.c;
          nx = wx; nz = wz;
        }
        px += nx * (push + .001); pz += nz * (push + .001);
        moved = true; out.hit = true;
        return false;
      });
      if (!moved) break;
    }
    out.x = px; out.z = pz;
    return out;
  };

  // Begehbare Oberflaeche unter den Fuessen (Etagen, Plattformen, Bruecken).
  // Nur Koerper mit Boden-Tag zaehlen, und nur wenn die Kante knapp unter den
  // Fuessen liegt: so ist es eine Stufe, kein Sprung auf ein Dach.
  V.ground = function (x, z, y, r) {
    if (!live || !finite(x) || !finite(z)) return null;
    const rr = Math.max(.01, fnum(r, .28)), fy = fnum(y, 0);
    let best = null;
    near(x, z, rr, e => {
      if (!e.top) return false;
      if (e.y1 > fy + .62 || e.y1 < fy - .35) return false;
      if (e.kind === 2) {
        if (!meshContains(e, x, z)) return false;
      } else if (!hit(e, x, z, Math.max(.02, rr * .6))) return false;
      if (best === null || e.y1 > best) best = e.y1;
      return false;
    });
    return best;
  };

  V.count = () => live;
  V.debug = function () {
    const tags = {};
    for (let i = 0; i < all.length; i++) if (all[i].on) { const k = all[i].tag || '-'; tags[k] = (tags[k] || 0) + 1; }
    return { count: live, cap: CAP, cells: grid.size, tags };
  };
  // Tester/Diagnose: alle Koerper als einfache Werte (keine internen Objekte).
  V.list = () => all.filter(e => e.on).map(e => ({ kind: e.kind, x: e.x, z: e.z, hw: e.hw, hd: e.hd, yaw: e.yaw, y0: e.y0, y1: e.y1, tag: e.tag, tris: e.kind === 2 ? e.triCount : 0 }));
  return V;
})();
