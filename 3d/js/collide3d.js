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
  let live = 0;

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
      return add(e);
    } catch (err) { return false; }
  };
  V.clear = function (tag) {
    if (tag === undefined) return V.clearAll();
    const t = String(tag);
    for (let i = 0; i < all.length; i++) {
      const e = all[i];
      if (e.on && e.tag === t) { e.on = false; pool.push(e); }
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
  // Kreis gegen Koerper: Abstand im lokalen System.
  const HIT = {};
  function hit(e, x, z, r) {
    if (e.kind === 1) {
      const dx = x - e.x, dz = z - e.z, rr = r + e.hw;
      return dx * dx + dz * dz < rr * rr;
    }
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
    return near(x, z, rr, e => vertical(e, fy) && hit(e, x, z, rr));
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
        if (!vertical(e, fy) || !hit(e, px, pz, rr)) return false;
        let nx = 0, nz = 0, push = 0;
        if (e.kind === 1) {
          const dx = px - e.x, dz = pz - e.z, d = Math.hypot(dx, dz);
          if (d < 1e-5) { nx = 1; nz = 0; push = rr + e.hw; }
          else { nx = dx / d; nz = dz / d; push = rr + e.hw - d; }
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
      if (!hit(e, x, z, Math.max(.02, rr * .6))) return false;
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
  V.list = () => all.filter(e => e.on).map(e => ({ x: e.x, z: e.z, hw: e.hw, hd: e.hd, yaw: e.yaw, y0: e.y0, y1: e.y1, tag: e.tag }));
  return V;
})();
