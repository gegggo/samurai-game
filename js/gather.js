'use strict';
// Ressourcen sammeln: Baeume/Bambus liefern Holz, Felsen liefern Stein und gelegentlich Eisen.
// Ein Knoten regeneriert nach einem vollstaendigen Ingame-Tag. Der Status wird im Spielstand gespeichert.
SW.Gather = (function () {
  const W = SW.World, G = { used: {} };
  const key = (x, y) => x + ',' + y;
  const day = () => SW.Time && Number.isFinite(SW.Time.day) ? SW.Time.day : 0;
  const valid = o => o === W.O.TREE || o === W.O.BAMBOO || o === W.O.BOULDER;
  const HITS = 4, hits = {};
  let chopTarget = null;
  function liveChopTarget() {
    if (!chopTarget) return null;
    const k = key(chopTarget.x, chopTarget.y), current = W.o(chopTarget.x, chopTarget.y);
    if ((current !== W.O.TREE && current !== W.O.BAMBOO) || current !== chopTarget.type || G.isDepleted(chopTarget.x, chopTarget.y)) {
      delete hits[k]; chopTarget = null; return null;
    }
    return chopTarget;
  }

  G.isDepleted = function (x, y) {
    const last = G.used[key(x, y)];
    return Number.isFinite(last) && last >= day();
  };
  G.near = function (p) {
    if (!p || SW.paused || (SW.Combat && SW.Combat.active)) return null;
    const range = 2.65, locked = liveChopTarget();
    if (locked) {
      const d = Math.hypot(locked.x + .5 - p.x, locked.y + .5 - p.y);
      // Ein begonnener Baum bleibt das aktive Ziel. Beim kurzen Verlassen der Reichweite
      // darf der Fortschritt nicht auf einen anderen Knoten umspringen.
      if (d < range) return { x: locked.x, y: locked.y, type: locked.type, distance: d };
      return null;
    }
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    let best = null, bd = range;
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      const o = W.o(x, y);
      if (!valid(o) || G.isDepleted(x, y)) continue;
      const d = Math.hypot(x + .5 - p.x, y + .5 - p.y);
      if (d < bd) { bd = d; best = { x, y, type: o, distance: d }; }
    }
    return best;
  };
  G.harvest = function (node) {
    if (!node || !Number.isInteger(node.x) || !Number.isInteger(node.y)) return false;
    const o = W.o(node.x, node.y);
    if (!valid(o) || G.isDepleted(node.x, node.y)) return false;
    const rewards = {};
    if (o === W.O.TREE || o === W.O.BAMBOO) {
      rewards.wood = 3;
      if (W.h(node.x, node.y, 79) < .14) rewards.herb = 1;
    } else {
      rewards.stone = 2;
      if (W.h(node.x, node.y, 80) < .22) rewards.iron = 1;
    }
    // Volle Ressourcenstapel werden nicht stillschweigend verschwendet.
    const possible = Object.keys(rewards).length > 0;
    Object.keys(rewards).forEach(id => {
      rewards[id] = Math.min(rewards[id], Math.max(0, SW.Inv.MAXSTACK - (SW.Inv.bag[id] || 0)));
      if (!rewards[id]) delete rewards[id];
    });
    if (!Object.keys(rewards).length) return possible ? { full: true } : false;
    Object.keys(rewards).forEach(id => SW.Inv.add(id, rewards[id]));
    G.used[key(node.x, node.y)] = day();
    if (SW.Audio) SW.Audio.play('harvest');
    if (SW.Save) SW.Save.touch();
    return { x: node.x, y: node.y, rewards };
  };
  // Baeume/Bambus werden mit dem ausgeruesteten Schwert gehackt: jeder Schlag kostet 1 Haltbarkeit.
  G.isChop = node => !!node && (node.type === W.O.TREE || node.type === W.O.BAMBOO);
  G.chop = function (node) {
    const locked = liveChopTarget();
    if (locked) node = locked;
    if (!G.isChop(node) || W.o(node.x, node.y) !== node.type || G.isDepleted(node.x, node.y)) return false;
    if (!SW.Inv.eq.main) return { noWeapon: true };
    if (!chopTarget) chopTarget = { x: node.x, y: node.y, type: node.type };
    const k = key(chopTarget.x, chopTarget.y), n = hits[k] = (hits[k] || 0) + 1;
    SW.Inv.wear(['main']);
    if (n < HITS) { if (SW.Audio) SW.Audio.play('hit'); return { hits: n, max: HITS, target: k }; }
    delete hits[k];
    const result = G.harvest(chopTarget);
    chopTarget = null;
    return result;
  };
  // Bodenobjekte (Stein, Eisen, alte Muenze, Beeren): pro 16x16-Chunk hoechstens eines, Ort/Art aus Hash. Aufgesammelte kommen am naechsten Tag zurueck.
  // Beeren sind der Hauptheilweg im Spiel, also häufiger als früher (40% aller Fundstellen).
  const CH = 16, KINDS = [['stone', .22], ['iron', .4], ['coin', .58], ['berry', 1]], cache = {}, taken = {};
  G.KINDS = KINDS.map(k => k[0]);
  const chunk = (cx, cy) => {
    const ck = key(cx, cy); if (ck in cache) return cache[ck];
    let r = null;
    if (W.h(cx, cy, 91) < .55) {
      const x = cx * CH + Math.floor(W.h(cx, cy, 92) * CH), y = cy * CH + Math.floor(W.h(cx, cy, 93) * CH), f = W.h(cx, cy, 94);
      if (x > 0 && y > 0 && x < W.WIDTH - 1 && y < W.HEIGHT - 1 && !W.solid(x, y) && W.t(x, y) !== W.T.WATER && W.t(x, y) !== W.T.DEEP && W.t(x, y) !== W.T.SEA && W.t(x, y) !== W.T.LAVA)
        r = { x, y, kind: KINDS.find(k => f < k[1])[0] };
    }
    return (cache[ck] = r);
  };
  const gone = p => taken[key(p.x, p.y)] >= day();
  G.pickups = function (x0, x1, y0, y1) {
    const out = [];
    for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
      const p = chunk(cx, cy); if (p && !gone(p)) out.push(p);
    }
    // Reisbuendel der Anlagen (js/ricefields.js) teilen sich Anzeige und Aufsammeln.
    if (SW.Rice && SW.Rice.pickups) for (const p of SW.Rice.pickups(x0, x1, y0, y1)) out.push(p);
    return out;
  };
  G.pick = function (pl) {
    if (!pl || SW.paused || (SW.Combat && SW.Combat.active)) return null;
    if (SW.Rice && SW.Rice.pick) { const r = SW.Rice.pick(pl); if (r) return r; }
    const cx = Math.floor(pl.x / CH), cy = Math.floor(pl.y / CH);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const p = chunk(cx + dx, cy + dy);
      if (!p || gone(p) || Math.hypot(p.x + .5 - pl.x, p.y + .5 - pl.y) > 1.35) continue;
      let reward;
      if (p.kind === 'coin') reward = { coins: SW.Inv.addCoins(8 + Math.floor(W.h(p.x, p.y, 95) * 25)) };
      else {
        const n = p.kind === 'stone' ? 1 + Math.floor(W.h(p.x, p.y, 96) * 2) : p.kind === 'berry' ? 2 + (W.h(p.x, p.y, 97) < .5 ? 1 : 0) : 1;
        if ((SW.Inv.bag[p.kind] || 0) >= SW.Inv.MAXSTACK) return null; // voller Stapel: liegen lassen
        SW.Inv.add(p.kind, n); reward = { [p.kind]: n };
      }
      taken[key(p.x, p.y)] = day();
      if (SW.Audio) SW.Audio.play('harvest');
      if (SW.Save) SW.Save.touch();
      return { x: p.x, y: p.y, kind: p.kind, rewards: reward };
    }
    return null;
  };
  G.dump = function () {
    const nodes = {}, pick = {};
    Object.keys(G.used).forEach(k => { if (G.used[k] >= day()) nodes[k] = G.used[k]; });
    Object.keys(taken).forEach(k => { if (taken[k] >= day()) pick[k] = taken[k]; });
    return { nodes, pick };
  };
  G.load = function (data) {
    G.used = {}; Object.keys(taken).forEach(k => delete taken[k]);
    const pk = data && data.pick;
    if (pk && typeof pk === 'object' && !Array.isArray(pk)) Object.keys(pk).slice(0, 2500).forEach(k => { if (/^\d{1,5},\d{1,5}$/.test(k) && Math.floor(pk[k]) === day()) taken[k] = day(); });
    const nodes = data && data.nodes;
    if (!nodes || typeof nodes !== 'object' || Array.isArray(nodes)) return;
    Object.keys(nodes).slice(0, 2500).forEach(k => {
      const m = /^(\d{1,5}),(\d{1,5})$/.exec(k), last = nodes[k];
      if (!m || typeof last !== 'number' || !Number.isFinite(last)) return;
      const x = Number(m[1]), y = Number(m[2]);
      if (x >= 0 && y >= 0 && x < W.WIDTH && y < W.HEIGHT && Math.floor(last) === day()) G.used[k] = day();
    });
  };
  return G;
})();
