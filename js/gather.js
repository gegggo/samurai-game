'use strict';
// Ressourcen sammeln: Baeume/Bambus liefern Holz, Felsen liefern Stein und gelegentlich Eisen.
// Ein Knoten regeneriert nach einem vollstaendigen Ingame-Tag. Der Status wird im Spielstand gespeichert.
SW.Gather = (function () {
  const W = SW.World, G = { used: {} };
  const key = (x, y) => x + ',' + y;
  const day = () => SW.Time && Number.isFinite(SW.Time.day) ? SW.Time.day : 0;
  const valid = o => o === W.O.TREE || o === W.O.BAMBOO || o === W.O.BOULDER;

  G.isDepleted = function (x, y) {
    const last = G.used[key(x, y)];
    return Number.isFinite(last) && last >= day();
  };
  G.near = function (p) {
    if (!p || SW.paused || (SW.Combat && SW.Combat.active)) return null;
    const cx = Math.floor(p.x), cy = Math.floor(p.y), range = 2.65;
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
    Object.keys(rewards).forEach(id => {
      rewards[id] = Math.min(rewards[id], Math.max(0, SW.Inv.MAXSTACK - (SW.Inv.bag[id] || 0)));
      if (!rewards[id]) delete rewards[id];
    });
    if (!Object.keys(rewards).length) return false;
    Object.keys(rewards).forEach(id => SW.Inv.add(id, rewards[id]));
    G.used[key(node.x, node.y)] = day();
    if (SW.Audio) SW.Audio.play('harvest');
    if (SW.Save) SW.Save.touch();
    return { x: node.x, y: node.y, rewards };
  };
  G.dump = function () {
    const nodes = {};
    Object.keys(G.used).forEach(k => { if (G.used[k] >= day()) nodes[k] = G.used[k]; });
    return { nodes };
  };
  G.load = function (data) {
    G.used = {};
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
