'use strict';
// Händler, Schmied, Interaktion (Phase 4b). Namensraum SW.Shop. Zahlungsmittel: nur Münzen (+ Ressourcen beim Schmied).
// Braucht inventory.js (SW.Inv) und menus.js (SW.Menus.h).
SW.Shop = (function () {
  const D = SW.Data, W = SW.World, I = SW.Inv, TAU = 6.2832, T = (k, n) => SW.t(k, n);
  const S = { npcs: [], cur: null, tab: 'buy', RANGE: 2.3 };
  const it = id => D.itemMap[id];

  // ---- Standortpruefung (0.99.0) -----------------------------------------
  // NPCs brauchen einen freien Platz mit Koerperbreite: keine Wand, kein Baum,
  // kein Wasser, kein anderer NPC. W.solidAt ist die genaue 2D-Kollision.
  const solidAt = (x, y) => (W.solidAt ? W.solidAt(x, y) : !!W.solid(Math.floor(x), Math.floor(y)));
  function waterAt(x, y) {
    const t = W.t(Math.floor(x), Math.floor(y)), T = W.T;
    return t === T.WATER || t === T.DEEP || t === T.SEA || t === T.LAVA;
  }
  function npcClear(x, y, self) {
    for (let i = 0; i < S.npcs.length; i++) {
      const n = S.npcs[i];
      if (n === self) continue;
      if (Math.hypot(n.x - x, n.y - y) < 1.2) return false;
    }
    return true;
  }
  // Steht der Punkt im sichtbaren Gebaeudekoerper (Dachflaeche)? Dieselbe Form wie in
  // js/world.js roomBody, damit niemand unter einem Dach "im Freien" steht.
  function inHouseBody(x, y) {
    for (let i = 0; i < W.S.length; i++) {
      const s = W.S[i];
      if (!s.solid || s.type === 'fence' || x < s.x || x >= s.x + s.w || y < s.y || y >= s.y + s.h) continue;
      const bw = Math.min(s.w * .9, s.h * 1.18), bh = Math.min(s.h * .94, s.w * .9);
      const x0 = s.x + s.w / 2 - bw / 2 + .12, x1 = s.x + s.w / 2 + bw / 2 - .12;
      const y0 = s.y + s.h - bh * .62;
      if (x >= x0 && x < x1 && y >= y0) {
        // Tuerkanal unten bleibt begehbar.
        if (s.door && x >= s.x + s.d0 && x < s.x + s.d1 + 1 && y > s.y + s.h - 1.7) continue;
        return true;
      }
    }
    return false;
  }
  // Freier Standplatz fuer einen NPC (Kachelmitte, Radius .4).
  function spotOk(x, y, self) {
    if (x < 2 || y < 2 || x >= W.WIDTH - 2 || y >= W.HEIGHT - 2) return false;
    if (waterAt(x, y) || W.o(Math.floor(x), Math.floor(y))) return false;
    for (const o of [[0, 0], [-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) if (solidAt(x + o[0], y + o[1])) return false;
    if (inHouseBody(x, y)) return false;
    return npcClear(x, y, self);
  }
  S.spotOk = (x, y, self) => spotOk(x, y, self || null);
  S.roomFree = roomFree;
  // Deterministische Ringsuche: erst nah am Wunschplatz, dann weiter aussen.
  function free(x, y, self) {
    const bx = Math.floor(x) + .5, by = Math.floor(y) + .5;
    if (spotOk(bx, by, self)) return { x: bx, y: by };
    for (let r = 1; r <= 40; r++) {
      const n = Math.max(8, Math.round(r * 8));
      for (let a = 0; a < n; a++) {
        const g = a / n * TAU, px = bx + Math.round(Math.cos(g) * r) * 1, py = by + Math.round(Math.sin(g) * r);
        if (spotOk(px, py, self)) return { x: px, y: py };
      }
    }
    return { x: bx, y: by };
  }
  S.free = free;
  D.npcs.forEach(n => {
    if (n.role === 'herb') return;
    const npc = { id: n.id, role: n.role, amb: !!n.amb, q: !!n.q, night: !!n.night, gone: n.gone, kmin: n.kmin, rmin: n.rmin, x: 0, y: 0, robe: n.robe, hat: n.hat };
    S.npcs.push(npc);
    const p = free(n.x, n.y, npc);
    npc.x = p.x; npc.y = p.y; npc.hx = p.x; npc.hy = p.y;
  });

  // ---- Wohnsitze und Tagesablauf (0.99.0) --------------------------------
  // Jeder NPC mit Haus bekommt einen Innenplatz hinter der Tuer. Dieselben Werte
  // benutzen 2D (render.js) und 3D (world3d.js): eine logische Position fuer beide.
  // Nur Bewohner von Doerfern/Tempeln bekommen ein Haus. Einsiedler, Faenger und
  // andere Questgeber in der Wildnis bleiben an ihrem Platz.
  const HOUSED = /^(n_elder|n_watch|n_smith|n_weapon|n_armor|n_general|n_master|n_sage|n_climber|n_gardener|n_pv_|n_st_|n_sv_)/;
  // Questgeber sind tagsueber draussen (sonst waeren Marker und Dialog hinter der
  // Hauswand versteckt), nachts gehen sie wie alle anderen ins Haus.
  const giver = {};
  D.quests.forEach(q => { if (q.giver) giver[q.giver] = 1; });
  function roomsNear(x, y, rad) {
    const out = [];
    for (let i = 0; i < W.S.length; i++) {
      const s = W.S[i];
      if (!s.door || s.type === 'cave' || s.type === 'fence') continue;
      const d = Math.hypot(s.x + s.w / 2 - x, s.y + s.h / 2 - y);
      if (d <= rad) out.push({ s, d });
    }
    out.sort((a, b) => a.d - b.d || a.s.y - b.s.y || a.s.x - b.s.x);
    return out;
  }
  function roomFree(s, x, y, pad) {
    // 0.99.64: Gleiche Flaeche wie der sichtbare Raum (3D-Baukastenmodelle sind kleiner
    // als ihr Welt-Grundriss); im 2D-Stil bleibt der volle Grundriss.
    const bb = SW.World && SW.World.roomBounds ? SW.World.roomBounds(s) : { x0: s.x, x1: s.x + s.w, y0: s.y, y1: s.y + s.h };
    if (x < bb.x0 + .55 || x > bb.x1 - .55 || y < bb.y0 + .55 || y > bb.y1 - .55) return false;
    // Tuerkanal bleibt frei, damit der Spieler hinein und hinaus kommt.
    if (x > s.x + s.d0 - .3 && x < s.x + s.d1 + 1.3 && y > s.y + s.h - 1.7) return false;
    if (Array.isArray(s.roomItems)) for (let i = 0; i < s.roomItems.length; i++) {
      const it = s.roomItems[i];
      if (!it.solid) continue;
      const rr = SW.World && SW.World.roomItemRect ? SW.World.roomItemRect(s, it) : { x: s.x + it.x, y: s.y + it.y, w: it.w, h: it.h };
      if (x > rr.x - pad && x < rr.x + rr.w + pad && y > rr.y - pad && y < rr.y + rr.h + pad) return false;
    }
    return true;
  }
  function insideSpot(s, seed) {
    const cx = s.x + s.w / 2, cy = s.y + s.h * .48, a0 = (seed % 628) / 100;
    if (roomFree(s, cx, cy, .4)) return { x: cx, y: cy };
    for (let r = .5; r <= Math.max(1, s.w / 2); r += .5)
      for (let a = 0; a < 10; a++) {
        const g = a / 10 * TAU + a0, x = cx + Math.cos(g) * r, y = cy + Math.sin(g) * r * .8;
        if (roomFree(s, x, y, .4)) return { x, y };
      }
    return { x: cx, y: cy };
  }
  function doorPoints(s) {
    const dx = s.x + (s.d0 + s.d1 + 1) / 2;
    return { x: dx, inside: { x: dx, y: s.y + s.h - 1.15 }, outside: { x: dx, y: s.y + s.h + .95 } };
  }
  function assignHome(n) {
    if (n.home || !HOUSED.test(n.id)) return;
    const hx = n.hx === undefined ? n.x : n.hx, hy = n.hy === undefined ? n.y : n.hy;
    // Nur Haeuser in Gehnaehe: der Weg zur Tuer bleibt kurz und glaubwuerdig.
    for (const c of roomsNear(hx, hy, 16)) {
      const s = c.s, d = doorPoints(s), ip = insideSpot(s, n.id.length * 97 + s.x);
      if (!spotOk(d.outside.x, d.outside.y, n)) continue;
      if (Math.hypot(d.outside.x - hx, d.outside.y - hy) > 18) continue;
      n.home = { s: s, door: d, inside: ip, outside: { x: hx, y: hy } };
      n.in = false; n.path = null; n.pathInside = null; n.lastMode = null; n.stuck = 0;
      return;
    }
  }
  S.homed = function () { S.npcs.forEach(assignHome); return S.npcs.filter(n => !!n.home); };
  S.homed();
  // 06-09 innen, 09-12 draussen, 12-14 innen, 14-18 draussen, sonst innen.
  const wantInside = (h, n) => (n && giver[n.id])
    ? (h < 7 || h >= 19)
    : (h < 6 || h < 9 || (h >= 12 && h < 14) || h >= 18);
  // Gehen ohne Wand: draussen wird ein blockierter Schritt seitlich umgangen,
  // innen laeuft der Weg durch den Tuerkanal (dort sind keine Hindernisse).
  function stepFree(x, y) {
    if (waterAt(x, y) || W.o(Math.floor(x), Math.floor(y))) return false;
    return !solidAt(x, y) && !solidAt(x + .3, y) && !solidAt(x - .3, y) && !solidAt(x, y + .3) && !solidAt(x, y - .3);
  }
  function walk(n, tx, ty, step, through) {
    const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
    if (d <= step || d < 1e-4) { n.x = tx; n.y = ty; return true; }
    const nx = n.x + dx / d * step, ny = n.y + dy / d * step;
    if (through || n.in || stepFree(nx, ny)) { n.x = nx; n.y = ny; return false; }
    // Hindernis: seitlich ausweichen (links/rechts), sonst stehen bleiben.
    const px = -dy / d * step, py = dx / d * step;
    if (stepFree(n.x + px, n.y + py)) { n.x += px; n.y += py; }
    else if (stepFree(n.x - px, n.y - py)) { n.x -= px; n.y -= py; }
    return false;
  }
  S.route = function (n, inside) {
    const h = n.home; if (!h) return;
    n.path = inside ? [h.door.outside, h.door.inside, h.inside] : [h.door.inside, h.door.outside, h.outside];
    n.pathInside = inside;
    n.mode = inside ? 'in' : 'out';
  };
  // PR 2: kleiner Weg zum Anker des Zeitplans. Gilt auch fuer NPCs ohne Haus.
  // In Spielernaehe steht der NPC still, damit Dialog und Reden-Knopf ruhig bleiben.
  function anchorMove(n, sc, step, dt) {
    if (!sc || !sc.anchor || !(sc.speed > 0)) return false;
    const p = SW.Player;
    if (p && Math.hypot(p.x - n.x, p.y - n.y) < 4) return false;
    const ax = sc.anchor.x, ay = sc.anchor.y;
    if (!stepFree(ax, ay)) return false;
    const d = Math.hypot(ax - n.x, ay - n.y);
    if (d <= .12) return false;
    const bx = n.x, by = n.y;
    walk(n, ax, ay, Math.min(step, Math.max(.2, sc.speed) * dt));
    // Der Ausweichschritt kann naeher an eine Wand fuehren als der Standplatz
    // erlaubt. Dann bleibt der NPC am letzten freien Punkt stehen (Welt-Test).
    if (!spotOk(n.x, n.y, n)) { n.x = bx; n.y = by; return false; }
    return true;
  }
  let lastTick = 0;
  S.tick = function (now) {
    const t = (now === undefined ? (typeof performance !== 'undefined' ? performance.now() : Date.now()) : now) / 1000;
    if (!lastTick) { lastTick = t; return; }
    const dt = Math.min(.25, Math.max(0, t - lastTick)); lastTick = t;
    if (SW.paused || dt <= 0 || !SW.Time) return;
    const step = 1.1 * dt;
    for (let i = 0; i < S.npcs.length; i++) {
      const n = S.npcs[i];
      if (!n.home) {
        // Ereignis-Haendler (0.99.62) stehen fest am Ereignisort und wandern nicht.
        if (n.ev) continue;
        // Ohne Haus gibt es keinen Innenweg. Der Zeitplan bewegt den NPC trotzdem
        // ein Stueck um seinen festen Platz (Arbeit, Wache, Wanderung).
        let sc0 = null;
        if (SW.Schedules && SW.Schedules.state) {
          try { sc0 = SW.Schedules.state({ id: n.id, role: n.role, x: n.hx === undefined ? n.x : n.hx, y: n.hy === undefined ? n.y : n.hy }, SW.Time.h, SW.Time.day); } catch (e) { sc0 = null; }
        }
        if (!sc0 || sc0.inside) continue;
        anchorMove(n, sc0, step, dt);
        continue;
      }
      // Phase 5 (0.99.31): Tagesablauf je Rolle (arbeiten, essen, schlafen, Wache)
      // bestimmt, ob der NPC drinnen oder draussen ist. Ohne Daten gilt die alte Regel.
      // PR 2 (0.99.38): Der Anker wird um den Heimatplatz gerechnet, nicht um die
      // laufende Position. Sonst wandert das Ziel mit und der NPC laeuft endlos.
      let sc = null;
      if (SW.Schedules && SW.Schedules.state) {
        const base = { id: n.id, role: n.role, x: n.hx === undefined ? n.x : n.hx, y: n.hy === undefined ? n.y : n.hy, home: n.home };
        try { sc = SW.Schedules.state(base, SW.Time.h, SW.Time.day); } catch (e) { sc = null; }
      }
      let inside = wantInside(SW.Time.h, n);
      if (sc && typeof sc.inside === 'boolean') inside = sc.inside;
      if (n.mode === undefined) { n.in = inside; n.mode = inside ? 'in' : 'out'; n.x = inside ? n.home.inside.x : n.home.outside.x; n.y = inside ? n.home.inside.y : n.home.outside.y; continue; }
      if (inside !== (n.mode === 'in')) S.route(n, inside);
      if (n.path && n.path.length) {
        // Letzte zwei Wegpunkte liegen im Tuerkanal: dort nicht gegen die Wand pruefen.
        const through = n.path.length <= 2 || n.in;
        const target = n.path[0], d0 = Math.hypot(target.x - n.x, target.y - n.y);
        const arrived = walk(n, target.x, target.y, step, through);
        if (arrived) { n.path.shift(); n.stuck = 0; }
        else {
          // Festgefahren (Ecke, Hindernis ohne Fortschritt): nach 5 s zum Wegpunkt setzen.
          const d1 = Math.hypot(target.x - n.x, target.y - n.y);
          n.stuck = (d1 > d0 - step * .25) ? (n.stuck || 0) + dt : 0;
          if (n.stuck > 5) { n.x = target.x; n.y = target.y; n.path.shift(); n.stuck = 0; }
        }
        if (!n.path.length) { n.in = n.pathInside; n.mode = n.pathInside ? 'in' : 'out'; n.path = null; n.stuck = 0; }
      } else if (n.in) {
        // Kleine Bewegung im Raum, bleibt vom Tuerkanal und den Moebeln weg.
        const s = n.home.s, ox = Math.sin(t * .37 + n.id.length) * .5, oy = Math.cos(t * .29 + n.id.length) * .35;
        if (roomFree(s, n.home.inside.x + ox, n.home.inside.y + oy, .3)) walk(n, n.home.inside.x + ox, n.home.inside.y + oy, step * .5);
      } else {
        anchorMove(n, sc, step, dt);
      }
    }
  };
  // Pruefliste fuer Tests: kein NPC in Wand, Wasser, Baum oder in einem anderen NPC.
  S.validate = function () {
    const bad = [];
    for (const n of S.npcs) {
      if (n.path && n.path.length) continue;        // gerade unterwegs: Zwischenstand
      const inside = !!(n.home && n.in);
      if (inside) {
        const s = n.home.s, m = .45;
        if (n.x < s.x + m || n.x > s.x + s.w - m || n.y < s.y + m || n.y > s.y + s.h - m) bad.push({ id: n.id, x: n.x, y: n.y, why: 'room' });
        else if (!s.entered && !roomFree(s, n.x, n.y, 0) && !(n.y > s.y + s.h - 1.7)) bad.push({ id: n.id, x: n.x, y: n.y, why: 'furniture' });
      } else if (!spotOk(n.x, n.y, n)) bad.push({ id: n.id, x: n.x, y: n.y, why: 'spot' });
    }
    return bad;
  };
  // Startplaetze pruefen (ohne Bewegung): kein NPC in Gebaeude, Wand, Wasser oder Baum.
  S.auditSpawns = function () {
    const out = [];
    for (const n of S.npcs) {
      const hx = n.hx === undefined ? n.x : n.hx, hy = n.hy === undefined ? n.y : n.hy;
      if (!spotOk(hx, hy, n)) out.push({ id: n.id, x: hx, y: hy, why: 'spot' });
      for (let i = 0; i < W.S.length; i++) {
        const s = W.S[i];
        if (!s.solid || s.door) continue;
        if (hx > s.x && hx < s.x + s.w && hy > s.y && hy < s.y + s.h) { out.push({ id: n.id, x: hx, y: hy, why: 'structure/' + s.type }); break; }
      }
    }
    return out;
  };

  // Karma wirkt auf Preise: guter Ruf = Rabatt, schlechter Ruf = Aufschlag; bei sehr schlechtem Ruf verweigern Kräuter- und Allgemeinhändler
  const KM = { revered: .8, honored: .9, neutral: 1, distrusted: 1.2, despised: 1.35 };
  S.mul = () => {
    const relation = S.cur && SW.Relations ? SW.Relations.get(S.cur.id) : 0;
    const personal = relation >= 60 ? .9 : relation >= 25 ? .95 : relation <= -60 ? 1.15 : relation <= -25 ? 1.08 : 1;
    return (KM[SW.Karma.rank()] || 1) * personal;
  };
  S.price = id => { const p = D.price(id); return p > 0 ? Math.max(1, Math.round(p * S.mul())) : 0; };
  S.refuses = role => (SW.Karma.rank() === 'despised' && (role === 'herb' || role === 'general' || role === 'armor')) || !!(S.cur && S.cur.role === role && SW.Relations && SW.Relations.get(S.cur.id) <= -70);
  S.list = role => {
    const stock = (D.stock[role] || []).slice();
    if (role === 'general') stock.push(...(D.stock.herb || []));
    return stock.concat((D.stockK[role] || []).filter(e => SW.Karma.v >= e.k).map(e => e.id));
  }; // Allgemeiner Händler führt auch Kräuter

  // ---------- Geschäftslogik (ohne Oberfläche, testbar) ----------
  S.buy = function (id, amount) {
    const list = S.cur ? S.list(S.cur.role) : [].concat(...Object.keys(D.stock).map(S.list));
    if (S.cur && S.refuses(S.cur.role)) return false;
    const p = S.price(id), have = I.bag[id] || 0, item = it(id);
    amount = Math.floor(Number(amount) || 1);
    const singlePurchase = !!(item && (item.type === 'weapon' || (S.cur && S.cur.role === 'armor' && item.type === 'armor')));
    if (singlePurchase && I.owned(id)) return false;
    amount = Math.min(amount, singlePurchase ? 1 : I.MAXSTACK - have, p > 0 ? Math.floor(I.coins / p) : 0);
    if (!it(id) || p <= 0 || list.indexOf(id) < 0 || amount < 1) return false;
    if (!I.spend(p * amount)) return false;
    return I.add(id, amount);
  };
  S.buyMax = id => S.buy(id, Math.min(I.MAXSTACK - (I.bag[id] || 0), Math.floor(I.coins / Math.max(1, S.price(id)))));
  S.sell = function (id, amount) {
    if (S.cur && S.refuses(S.cur.role)) return false;
    const v = D.sellPrice(id);
    amount = Math.min(Math.floor(Number(amount) || 1), I.bag[id] || 0);
    if (!v || amount < 1) return false; // nicht verkäuflich (Legendäres) oder nicht im Beutel; Ausgerüstetes bleibt sicher
    I.remove(id, amount); I.addCoins(v * amount); return true;
  };
  S.sellAll = id => S.sell(id, I.bag[id] || 0);
  const repairFactor = { common: 2, uncommon: 2, rare: 3, epic: 4 };
  S.repairTargets = function () {
    const out = [];
    D.slots.forEach(slot => {
      const id = I.eq[slot], max = id && I.DUR[it(id).rar] || 0, current = I.durOf(slot);
      if (max && current !== null && current < max) out.push({ id, slot, current, max, key: 'eq:' + slot });
    });
    Object.keys(I.dur).forEach(id => {
      const max = I.DUR[it(id).rar] || 0;
      (I.dur[id] || []).forEach((current, index) => {
        if (max && current < max) out.push({ id, index, current, max, key: 'bag:' + id + ':' + index });
      });
    });
    return out;
  };
  S.repairCost = target => {
    const missing = target.max - target.current, factor = repairFactor[it(target.id).rar] || 2;
    return { coins: Math.ceil(missing * factor * (D.priceFactor || 1)), iron: Math.max(1, Math.ceil(missing / 20)) };
  };
  S.canRepair = function (target) {
    if (!target) return false;
    const cost = S.repairCost(target);
    return I.coins >= cost.coins && (I.bag.iron || 0) >= cost.iron;
  };
  S.repair = function (target) {
    if (!target || !S.canRepair(target)) return false;
    const cost = S.repairCost(target);
    if (!I.spend(cost.coins)) return false;
    if (!I.remove('iron', cost.iron)) { I.addCoins(cost.coins); return false; }
    const ok = I.repair(target.id, target.index, target.slot);
    if (!ok) { I.addCoins(cost.coins); I.add('iron', cost.iron); return false; }
    return true;
  };
  S.upgradable = id => it(id) && (it(id).type === 'weapon' || it(id).type === 'armor') && I.owned(id);
  S.canUpgrade = function (id) {
    if (!S.upgradable(id)) return false;
    const l = I.lvl(id); if (l >= D.upMax) return false;
    const c = D.upCost(id, l); return I.coins >= c.coins && (I.bag.iron || 0) >= c.iron;
  };
  S.upgrade = function (id) {
    if (!S.canUpgrade(id)) return false;
    const l = I.lvl(id), c = D.upCost(id, l);
    I.spend(c.coins); I.remove('iron', c.iron); I.up[id] = l + 1; SW.Save.touch(); return true;
  };
  S.recipePrice = r => Math.round(r.coins * (D.priceFactor || 1));
  S.craftMax = function (r) {
    const coinMax = S.recipePrice(r) > 0 ? Math.floor(I.coins / S.recipePrice(r)) : I.MAXSTACK;
    const resourceMax = Object.keys(r.res).reduce((m, k) => r.res[k] > 0 ? Math.min(m, Math.floor((I.bag[k] || 0) / r.res[k])) : m, I.MAXSTACK);
    if (it(r.id) && it(r.id).type === 'weapon' && I.owned(r.id)) return 0;
    return Math.max(0, Math.min(coinMax, resourceMax, it(r.id) && it(r.id).type === 'weapon' ? 1 : I.MAXSTACK - (I.bag[r.id] || 0)));
  };
  S.canCraft = function (r, amount) { return S.craftMax(r) >= (amount || 1); };
  S.craft = function (r, amount) {
    amount = Math.floor(Number(amount) || 1);
    if (amount < 1 || !S.canCraft(r, amount)) return false;
    // Rezepte gibt es nur an ihrer Werkstatt. Ohne offenen passenden Laden
    // (z. B. aus der Konsole) wird nichts hergestellt.
    const station = S.cur && stationOf(S.cur.role);
    if (!station || recipesAt(S.cur.role).indexOf(r) < 0) return false;
    const price = S.recipePrice(r) * amount, res = {};
    for (const k in r.res) res[k] = r.res[k] * amount;
    if (!I.spend(price)) return false;
    for (const k in res) if (!I.remove(k, res[k])) {
      for (const j in res) if (j !== k) I.add(j, res[j]);
      I.addCoins(price); return false;
    }
    if (!I.add(r.id, amount)) {
      for (const k in res) I.add(k, res[k]);
      I.addCoins(price); return false;
    }
    return true;
  };
  S.on = n => (!n.night || SW.Time.period() === 'night') && (n.kmin === undefined || SW.Karma.v >= n.kmin) && (n.rmin === undefined || !SW.Relations || SW.Relations.get(n.id) >= n.rmin) && !(n.gone && SW.Quests && SW.Quests.st[n.gone] === 'done'); // Nacht-NPCs nur nachts; gone = weg nach Quest
  // Innen stehende NPCs sind nur erreichbar, wenn der Spieler im selben Raum ist
  // (sonst liesse sich durch die Wand reden).
  const reachable = function (n, p) {
    if (!n.home || !n.in) return true;
    const W2 = SW.World;
    return !!(W2 && W2.roomInteriorActive && W2.roomInteriorActive(n.home.s, p.x, p.y));
  };
  S.near = function (p) {
    let best = null, bd = S.RANGE;
    S.npcs.forEach(n => { if (n.amb || !S.on(n) || !reachable(n, p)) return; const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; best = n; } });
    return best;
  };

  // ---------- Oberfläche ----------
  const H = SW.Menus.h, el = H.el, add = H.add, btn = H.btn;
  let root, body, tabsEl, titleEl, coinsEl, act;
  function ensure() {
    if (root) return;
    root = el('div'); root.id = 'shop';
    const head = el('div', 'shop-h');
    titleEl = el('h3'); coinsEl = el('span', 'chip');
    const close = btn(T('close'), '', () => S.close());
    add(head, titleEl, coinsEl, close);
    tabsEl = el('div', 'row shop-t'); body = el('div'); body.id = 'shop-body';
    add(root, head, tabsEl, body); document.body.appendChild(root);
  }
  // Werkstatt-Station je Rolle (data/progression.json): nur passende Rezepte anbieten.
  // Der allgemeine Haendler fuehrt Kraeuter und uebernimmt deshalb auch die
  // Kräuterkundigen-Rezepte. Eigene Kraeuterhaendler gibt es seit 0.99.x nicht mehr.
  const stationOf = role => role === 'smith' ? 'smithy' : role === 'armor' ? 'armorer' : role === 'herb' || role === 'general' ? 'herbalist' : null;
  const tabsFor = role => role === 'smith' ? ['upgrade', 'repair', 'craft'] : role === 'armor' || role === 'herb' || role === 'general' ? ['buy', 'sell', 'craft'] : role === 'master' ? [] : ['buy', 'sell'];
  const recipesAt = role => {
    const st = stationOf(role);
    if (!st || !SW.Progression || !SW.Progression.recipesFor) return D.recipes;
    return SW.Progression.recipesFor(st);
  };
  const costTxt = o => Object.keys(o).map(k => o[k] + ' ' + T('it_' + k)).join(', ');
  const itemIcon = id => {
    if (id.indexOf('seal_gem_') === 0) {
      const gem = el('span', 'shop-item-glyph', '◆');
      gem.style.color = ({ ruby: '#e64b58', emerald: '#55d68a', onyx: '#a5a9b5', sapphire: '#62b8f2', amethyst: '#c18aff' })[id.slice(9)] || '#e6d8ff';
      return gem;
    }
    const img = document.createElement('img');
    img.className = 'shop-item-icon'; img.src = 'assets/images/items/icons/' + id + '.png';
    img.alt = I.name(id); img.loading = 'lazy';
    img.onerror = () => {
      const d = it(id), fallback = el('span', 'shop-item-glyph', d && d.type === 'weapon' ? '⚔' : d && d.type === 'armor' ? '🛡' : '◆');
      img.replaceWith(fallback);
    };
    return img;
  };
  const nameChip = id => { const wrap = el('span', 'shop-item-name'); add(wrap, itemIcon(id), el('span', 'chip r_' + it(id).rar, I.name(id))); return wrap; };
  const info = id => el('span', 'dim shop-item-description', I.fxLines(it(id).fx).join(' · '));
  function itemRow(id) {
    const root = el('div', 'shop-item-row card'), meta = el('div', 'shop-item-meta'), actions = el('div', 'shop-item-actions');
    add(meta, nameChip(id)); add(root, meta, actions);
    return { root, meta, actions };
  }
  function quantityInput(max) {
    const input = el('input', 'shop-quantity');
    input.type = 'number'; input.inputMode = 'numeric'; input.min = '1';
    input.max = String(Math.max(1, max)); input.value = '1';
    input.setAttribute('aria-label', T('quantity') || 'Quantity');
    return input;
  }

  // Meister: gefundene Schriftrollen gegen Yin/Yang entziffern (Daten: SW.Data.scrolls)
  function masterBody() {
    const K = SW.Skills, list = SW.Data.scrolls.filter(s => K.scr[s.id]);
    const first = !K.taught; K.teach();
    if (first) add(body, el('div', 'card', T('master_teach')));
    add(body, el('div', 'dim', T('hi_master')));
    if (!list.length) add(body, el('div', 'dim', T('master_none')));
    list.forEach(s => {
      const r = el('div', 'row card'), done = K.scr[s.id] === 2;
      add(r, el('b', '', done ? T('sk_' + s.id) : T('scr_unread')));
      if (done) add(r, el('span', 'dim', T('st_active')));
      else {
        add(r, el('span', 'dim', [T('req_lvl', s.lvl), s.yin ? T('cost_yin', s.yin) : '', s.yang ? T('cost_yang', s.yang) : ''].filter(Boolean).join(' · ')));
        add(r, btn(T('decipher'), 'pri', () => { K.decipher(s.id); render(); }, !K.canDecipher(s.id)));
      }
      add(body, r);
      if (done) add(body, el('div', 'dim', T('skd_' + s.id)));
    });
  }
  function render() {
    if (!S.cur) return;
    const scrollTop = body ? body.scrollTop : 0;
    const role = S.cur.role, tabs = tabsFor(role);
    titleEl.textContent = T('npc_' + role); coinsEl.textContent = T('coins') + ': ' + I.coins;
    tabsEl.innerHTML = '';
    tabs.forEach(t => add(tabsEl, btn(T(t === 'buy' ? 'buy' : t === 'sell' ? 'sell' : t === 'upgrade' ? 'shop_upgrade' : t === 'repair' ? 'shop_repair' : 'shop_craft'), t === S.tab ? 'pri' : '', () => { S.tab = t; render(); })));
    body.innerHTML = '';
    if (role === 'master') { masterBody(); return; }
    if (S.refuses(role)) { add(body, el('div', 'no', T('refuse_' + role))); return; }
    add(body, el('div', 'dim', T('hi_' + role)));
    if (S.mul() !== 1 && S.tab === 'buy') add(body, el('div', S.mul() < 1 ? 'ok' : 'no', T('karma_price', (S.mul() < 1 ? '' : '+') + Math.round((S.mul() - 1) * 100) + '%')));
    if (S.tab === 'buy') {
      S.list(role).forEach(id => {
        const p = S.price(id), row = itemRow(id), r = row.meta, actions = row.actions;
        add(r, info(id));
        const oneOnly = it(id).type === 'weapon' || (role === 'armor' && it(id).type === 'armor');
        const owned = oneOnly ? I.owned(id) : I.bag[id] > 0;
        if (owned) add(r, el('span', 'dim', oneOnly ? T('owned') + ((I.bag[id] || 0) > 1 ? ' ' + I.bag[id] : '') : T('owned') + ' ' + I.bag[id]));
        const max = oneOnly && I.owned(id) ? 0 : Math.min(oneOnly ? 1 : I.MAXSTACK - (I.bag[id] || 0), Math.floor(I.coins / Math.max(1, p)));
        add(actions, btn(T('buy') + ' ' + p, 'pri', () => { S.buy(id, 1); render(); }, max < 1));
        if (!oneOnly) {
          const qty = quantityInput(max);
          add(actions, qty, btn('Buy X', 'pri', () => { S.buy(id, qty.value); render(); }, max < 1));
          add(actions, btn('Buy Max', '', () => { S.buyMax(id); render(); }, max < 1));
        }
        add(body, row.root);
      });
    } else if (S.tab === 'sell') {
      const ids = Object.keys(I.bag).filter(id => I.bag[id] > 0 && it(id));
      if (!ids.length) add(body, el('div', 'dim', T('nothing_sell')));
      ids.forEach(id => {
        const v = D.sellPrice(id), row = itemRow(id), r = row.meta, actions = row.actions;
        add(r, info(id), el('span', 'dim', '×' + I.bag[id]));
        if (v) {
          const qty = quantityInput(I.bag[id]);
          add(actions, btn(T('sell') + ' ' + v, '', () => { S.sell(id, 1); render(); }));
          add(actions, qty, btn('Sell X', '', () => { S.sell(id, qty.value); render(); }));
          add(actions, btn('Sell All', '', () => { S.sellAll(id); render(); }));
        } else add(actions, el('span', 'dim', T('cannot_sell')));
        add(body, row.root);
      });
    } else if (S.tab === 'repair') {
      const targets = S.repairTargets();
      if (!targets.length) add(body, el('div', 'dim', T('repair_none')));
      targets.forEach(target => {
        const c = S.repairCost(target), place = target.slot ? T('eqs_' + target.slot) : T('repair_bag');
        const row = itemRow(target.id), r = row.meta, actions = row.actions;
        add(r, el('span', 'dim', target.current + '/' + target.max), el('span', 'dim', place));
        add(r, el('span', 'dim shop-item-description', T('cost') + ': ' + c.coins + ' ' + T('coins') + ', ' + c.iron + ' ' + T('it_iron')));
        add(actions, btn(T('shop_repair'), 'pri', () => { S.repair(target); render(); }, !S.canRepair(target)));
        add(body, row.root);
      });
    } else if (S.tab === 'upgrade') {
      const ids = D.items.filter(d => S.upgradable(d.id)).map(d => d.id);
      if (!ids.length) add(body, el('div', 'dim', T('no_upgrade')));
      else add(body, el('div', 'dim', T('up_hint_w') + ' ' + T('up_hint_a')));
      ids.forEach(id => {
        const l = I.lvl(id), row = itemRow(id), r = row.meta, actions = row.actions;
        add(r, info(id));
        if (l >= D.upMax) add(actions, el('span', 'ok', T('max_lvl')));
        else { const c = D.upCost(id, l); add(r, el('span', 'dim shop-item-description', T('cost') + ': ' + c.coins + ' ' + T('coins') + ', ' + c.iron + ' ' + T('it_iron'))); add(actions, btn(T('upgrade'), 'pri', () => { S.upgrade(id); render(); }, !S.canUpgrade(id))); }
        add(body, row.root);
      });
    } else {
      const station = stationOf(role), list = recipesAt(role);
      if (station) add(body, el('div', 'dim', T('station_' + station)));
      if (!list.length) add(body, el('div', 'dim', T('nothing_craft')));
      list.forEach(rc => {
        const row = itemRow(rc.id), r = row.meta, actions = row.actions;
        add(r, info(rc.id));
        if (I.owned(rc.id)) add(r, el('span', 'dim', T('owned')));
        add(r, el('span', 'dim shop-item-description', T('cost') + ': ' + S.recipePrice(rc) + ' ' + T('coins') + (Object.keys(rc.res).length ? ', ' + costTxt(rc.res) : '')));
        const max = S.craftMax(rc), qty = quantityInput(max);
        add(actions, btn(T('craft'), 'pri', () => { S.craft(rc, 1); render(); }, max < 1));
        add(actions, qty, btn('Craft X', 'pri', () => { S.craft(rc, qty.value); render(); }, max < 1));
        add(actions, btn('Craft Max', '', () => { S.craft(rc, max); render(); }, max < 1));
        add(body, row.root);
      });
    }
    body.scrollTop = scrollTop;
  }
  S.open = function (npc, skipScene) {
    if (!npc || SW.paused || SW.Combat.active) return false;
    if (npc.q && SW.Quests) return SW.Quests.open(npc);
    const sc = !skipScene && SW.Dialog && SW.Dialog.find(npc); // Händler-/Schmied-Szene (einmalig), danach Shop
    if (sc) { SW.Dialog.play(sc, npc, () => S.open(npc, true)); return true; }
    ensure(); S.cur = npc; S.tab = tabsFor(npc.role)[0];
    if (SW.Engine && SW.Engine.pause) SW.Engine.pause('shop'); SW.Input.reset(); root.classList.add('open'); if (act) act.style.display = 'none';
    render(); return true;
  };
  S.openMaster = function (npc) {
    if (!npc || npc.role !== 'master' || SW.paused || SW.Combat.active) return false;
    ensure(); S.cur = npc; S.tab = '';
    if (SW.Engine && SW.Engine.pause) SW.Engine.pause('shop'); SW.Input.reset(); root.classList.add('open'); if (act) act.style.display = 'none';
    render(); return true;
  };
  S.close = function () {
    if (!S.cur) return;
    S.cur = null; if (root) root.classList.remove('open');
    if (SW.Engine && SW.Engine.resume) SW.Engine.resume('shop'); SW.Input.reset(); SW.Save.touch();
  };
  // Interaktionsknopf: nur sichtbar, wenn ein NPC nah ist
  S.update = function (p) {
    S.tick();
    if (!act) {
      act = el('button', '', T('talk')); act.id = 'act-btn'; act.style.display = 'none';
      act.addEventListener('click', () => {
        // Das offene Endportal und der Siegelaltar haben Vorrang vor allen anderen Zielen.
        const portal = SW.Seals && SW.Seals.nearPortal(SW.Player); if (portal) { SW.Seals.interactPortal(); return; }
        const altar = SW.Seals && SW.Seals.nearAltar(SW.Player); if (altar) { SW.Seals.interactAltar(); return; }
        const loot = SW.Loot && SW.Loot.near(SW.Player); if (loot) { SW.Loot.pickup(loot); return; }
        const n = S.near(SW.Player); if (n) { S.open(n); return; }
        const glyph = SW.Inscriptions && SW.Inscriptions.near(SW.Player); if (glyph) { SW.Inscriptions.read(glyph); return; }
        const gate = SW.Inscriptions && SW.Inscriptions.nearGate(SW.Player); if (gate) { SW.Inscriptions.interactGate(); return; }
        const sh = SW.Shrines && SW.Shrines.near(SW.Player); if (sh) { SW.Shrines.interact(sh); return; }
        const node = SW.Gather && SW.Gather.near(SW.Player);
        if (node) {
          const result = SW.Gather.isChop(node) ? SW.Gather.chop(node) : SW.Gather.harvest(node);
          if (result && SW.UI) SW.UI.banner(result.noWeapon ? T('need_weapon') : result.full ? T('gather_full') : result.rewards ? Object.keys(result.rewards).map(k => '+' + result.rewards[k] + ' ' + T('it_' + k)).join(' · ') : T('chop') + ' ' + result.hits + '/' + result.max);
        }
      });
      document.body.appendChild(act);
    }
    const busy = SW.paused || SW.Combat.active || (SW.Trials && SW.Trials.active);
    const got = (busy || !SW.Gather) ? null : SW.Gather.pick(p);
    if (got && SW.UI) SW.UI.banner(Object.keys(got.rewards).map(k => '+' + got.rewards[k] + ' ' + T(k === 'coins' ? 'coins' : 'it_' + k)).join(' · '));
    const portal = (busy || !SW.Seals) ? null : SW.Seals.nearPortal(p);
    const altar = (busy || portal || !SW.Seals) ? null : SW.Seals.nearAltar(p);
    const loot = (busy || portal || altar || !SW.Loot) ? null : SW.Loot.near(p);
    const n = (busy || portal || altar || loot) ? null : S.near(p);
    const glyph = (busy || portal || altar || n || !SW.Inscriptions) ? null : SW.Inscriptions.near(p);
    const gate = (busy || portal || altar || n || glyph || !SW.Inscriptions) ? null : SW.Inscriptions.nearGate(p);
    const sh = (busy || portal || altar || n || glyph || gate || !SW.Shrines) ? null : SW.Shrines.near(p);
    const activated = !!(sh && SW.Shrines.isOn(sh.id));
    const canEnter = !!(activated && SW.Trials && SW.Trials.can(sh.id));
    const node = (busy || portal || altar || loot || n || glyph || gate || sh || !SW.Gather) ? null : SW.Gather.near(p);
    const want = (portal || altar || loot || n || glyph || gate || sh || node) ? 'block' : 'none';
    const lbl = portal ? T('enter_final_portal') : altar ? T('open_seal_altar') : loot ? T('pickup') : n ? T('talk') : glyph ? T('read_glyph') : gate ? T('open_gate') : sh ? (activated ? (canEnter ? T('tr_enter') : T('tr_done')) : T('pray')) : node ? T(SW.Gather.isChop(node) ? 'chop' : 'gather') : '';
    act.disabled = !!(sh && activated && !canEnter);
    if (act.style.display !== want) act.style.display = want;
    if (act.textContent !== lbl) act.textContent = lbl;
  };
  return S;
})();

Object.assign(SW.TEXT.en || (SW.TEXT.en = {}), { gather_full: 'Inventory full — make room first.' });
