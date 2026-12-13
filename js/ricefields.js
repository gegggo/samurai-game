'use strict';
// Reisanlagen (Phase 3.1): zwei zusammenhaengende Landschaften.
//   A Flussanlage: Reisfelder, Bewaesserungskanaele, kleiner Zulauf, Windmuehle,
//     Bauernhaus und Bauer als Questgeber (Region 4, Mirror Lake).
//   B Bergterrassen: gestufte Felder am Hang mit Stuetzmauern, Wasserlauf,
//     Wegen und Treppen (Region 5, Iron Peaks).
// Die Felder liegen auf dem vorhandenen Gelaende; es wird kein Huegel in die
// Flaeche gesetzt. SW.Rice.props() liefert die 3D-Objekte je Chunk, die
// Reisbuendel laufen ueber das normale Sammelsystem (Gather).
SW.Rice = (function () {
  const W = () => SW.World;
  const T = () => W().T;
  const R = { A: null, B: null, built: false, taken: {} };
  const A = { x: 1693, y: 1296 };                 // Flussanlage, Mitte
  const B = { x: 3253, y: 1521 };                 // Terrassen, Mitte
  const day = () => SW.Time && Number.isFinite(SW.Time.day) ? SW.Time.day : 0;
  const key = (x, y) => x.toFixed(1) + ',' + y.toFixed(1);

  // ---- Bauernhaus (nach dem Weltaufbau) ---------------------------------
  // addFixedStructure prueft Land, Objekte und bestehende Gebaeude und traegt
  // den neuen Grundriss in den Kollisionsindex ein.
  function farmhouse(cx, cy) {
    const wd = W();
    if (!wd.addFixedStructure) return null;
    for (let r = 0; r <= 30; r += 3) for (let a = 0; a < 12; a++) {
      const ang = a / 12 * Math.PI * 2;
      const x = Math.round(cx + Math.cos(ang) * r), y = Math.round(cy + Math.sin(ang) * r);
      const s = wd.addFixedStructure('hut', x, y, 5, 4);
      if (s) { s.grp = 'ricefarm'; return s; }
    }
    return null;
  }

  // ---- Reisbuendel ------------------------------------------------------
  // Feste Stellen auf Wegen und Daemmen. Taeglicher Nachwuchs wie bei Beeren;
  // der Questfortschritt selbst steckt im Beutel und im Queststand.
  const SPOTS = [
    [1683.5, 1297.5], [1691.5, 1297.5], [1697.5, 1293.5], [1702.5, 1304.5],
    [3241.5, 1532.5], [3253.5, 1532.5], [3265.5, 1532.5]
  ];
  function freeSpot(x, y) {
    const wd = W();
    for (let r = 0; r <= 6; r++) for (let a = 0; a < (r ? 8 : 1); a++) {
      const ang = a / 8 * Math.PI * 2;
      const px = Math.floor(x + Math.cos(ang) * r), py = Math.floor(y + Math.sin(ang) * r);
      if (px < 1 || py < 1 || px >= wd.WIDTH - 1 || py >= wd.HEIGHT - 1) continue;
      if (!wd.solid(px, py) && !wd.solid(px + 1, py) && !wd.solid(px, py + 1)) return [px + .5, py + .5];
    }
    return [x, y];
  }
  const pickups = [];
  SPOTS.forEach(s => { const p = freeSpot(s[0], s[1]); pickups.push({ x: p[0], y: p[1], kind: 'rice' }); });
  const picked = (x, y) => { const t = R.taken[key(x, y)]; return t !== undefined && t >= day(); };
  R.pickups = function (x0, x1, y0, y1) {
    const out = [];
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      if (p.x < x0 || p.x > x1 + 1 || p.y < y0 || p.y > y1 + 1) continue;
      if (picked(p.x, p.y)) continue;
      out.push(p);
    }
    return out;
  };
  R.pick = function (pl) {
    if (!pl || SW.paused || (SW.Combat && SW.Combat.active)) return null;
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      if (picked(p.x, p.y)) continue;
      if (Math.hypot(p.x + .5 - pl.x, p.y + .5 - pl.y) > 1.35) continue;
      if ((SW.Inv.bag.rice || 0) >= SW.Inv.MAXSTACK) return null;
      SW.Inv.add('rice', 1);
      R.taken[key(p.x, p.y)] = day();
      if (SW.Audio) SW.Audio.play('harvest');
      if (SW.Save) SW.Save.touch();
      return { x: p.x, y: p.y, kind: 'rice', rewards: { rice: 1 } };
    }
    return null;
  };

  // ---- 3D-Objekte -------------------------------------------------------
  // Wird erst beim Chunkaufbau gerufen: dann steht heightAt bereit.
  let props = null;
  function heightAt() { return SW.World3D && SW.World3D.heightAt; }
  function span(H, x, y, r) {
    let lo = H(x, y), hi = lo;
    for (const q of [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]]) {
      const v = H(x + q[0], y + q[1]); if (v < lo) lo = v; if (v > hi) hi = v;
    }
    return { lo: lo, hi: hi, d: hi - lo };
  }
  function add(list, k, x, z, y, sx, sy, sz, r, extra) {
    list.push(Object.assign({ k: k, x: x, z: z, y: y, sx: sx == null ? 1 : sx, sy: sy == null ? 1 : sy, sz: sz == null ? 1 : sz, r: r || 0 }, extra || {}));
  }
  function build() {
    const H = heightAt(), wd = W(), out = [];
    if (!H) return out;
    R.A = { paddies: 0, canals: 0, terraces: 0 };
    R.B = { paddies: 0, canals: 0, terraces: 0 };
    // A: 3x2 Becken, Kanaele am Sued- und Ostrand, Zulauf zum See.
    const ax = [1680, 1686, 1692], ay = [1284, 1290];
    for (const ox of ax) for (const oy of ay) {
      const cx = ox + 3, cz = oy + 3;
      if (wd.solid(ox, oy) || wd.solid(ox + 5, oy) || wd.solid(ox, oy + 5) || wd.solid(ox + 5, oy + 5)) continue;
      const sp = span(H, cx, cz, 3.2);
      if (sp.d > 2.0) continue;
      add(out, 'paddy', cx, cz, sp.hi - .02, 6, 1, 6, 0);
      R.A.paddies++;
    }
    // Kanal am Suedrand, in kurzen Stuecken: folgt dem Boden, kein langer Balken.
    for (let x = 1680; x <= 1698; x += 2) {
      add(out, 'canal', x, 1297, H(x, 1297) + .02, 2.2, 1, 1, 0);
      R.A.canals++;
    }
    // Zulauf vom Wasser im Sueden bis zum Feld.
    for (let z = 1296; z <= 1308; z += 2) {
      const x = 1701.5;
      add(out, 'canal', x, z, H(x, z) + .02, 2.2, 1, 1, Math.PI / 2);
      R.A.canals++;
    }
    // Windmuehle am Feldrand, Bauernhaus setzt farmhouse() als Struktur.
    add(out, 'windmill', 1703, 1285, H(1703, 1285) - .1, 1, 1, 1, .35);
    R.solids = [{ x: 1703, z: 1285, w: 2.4, d: 2.4, h: 5.6 }];

    // B: vier Terrassenstufen am Hang, jede mit Stuetzmauer zur Talseite (-x).
    // Fuenf Stufen auf einer ebenen Geländeterrasse am Bergfuss. Feste
    // Steigungen (0,7 je Stufe) statt Geländehöhe: auf dem welligen Hang
    // verschwanden die Becken sonst hinter dem Grat.
    const bx = [3238, 3244, 3250, 3256, 3262], bz = [1518];
    const base = H(3238, 1521) + .2;
    for (let i = 0; i < bx.length; i++) {
      for (const z0 of bz) {
        const cx = bx[i] + 3, cz = z0 + 3;
        if (wd.solid(bx[i], z0) || wd.solid(cx, cz) || wd.solid(bx[i] + 5, z0 + 5)) continue;
        if (span(H, cx, cz, 3.2).d > 2.0) continue;
        add(out, 'terrace', cx, cz, base + i * .7, 6, 1, 6, -Math.PI / 2);
        R.B.terraces++;
      }
    }
    // Kein Kanal quer ueber die Stufen: ein durchgehender Streifen lag auf den
    // hoeheren Becken in der Luft. Das Wasser steht sichtbar in jeder Terrasse.
    // Keine flachen Wegkacheln auf der Steigung: sie lagen sichtbar in der Luft.
    // Die Stuetzmauern selbst bilden die Stufen; der Weg bleibt der Wiesengrund.
    R.terraceProps = out.length;
    return out;
  }
  R.props = function (x0, x1, y0, y1) {
    if (!props) props = build();
    const out = [];
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.x < x0 - 8 || p.x > x1 + 8 || p.z < y0 - 8 || p.z > y1 + 8) continue;
      out.push(p);
    }
    return out;
  };
  // Freihalten: Baeume und Felsen stehen nicht in den Feldern. Die Flaeche deckt
  // nur die Anlage ab; daneben bleibt der Wald stehen.
  const ZONES = [
    { x0: 1668, x1: 1708, z0: 1280, z1: 1314 },
    { x0: 3228, x1: 3272, z0: 1508, z1: 1534 }
  ];
  R.inside = (x, y) => ZONES.some(z => x >= z.x0 && x <= z.x1 && y >= z.z0 && y <= z.z1);
  if (W().clearRect) for (const z of ZONES) {
    const cx = (z.x0 + z.x1) / 2, cz = (z.z0 + z.z1) / 2;
    W().clearRect(cx, cz, Math.max(z.x1 - z.x0, z.z1 - z.z0) / 2 + .5);
  }
  R.debug = () => ({ A: R.A, B: R.B, pickups: pickups.length, props: props ? props.length : 0 });

  // Haus erst nach dem Weltaufbau einsetzen; der Bauer braucht ein Dach.
  const home = farmhouse(A.x - 22, A.y + 2);
  R.home = home;
  const homeB = farmhouse(B.x - 38, B.y + 10);
  R.homeB = homeB;
  return R;
})();
