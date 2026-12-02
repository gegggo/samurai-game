'use strict';
// Dekorative Weltobjekte: deterministisch, rein optisch und ohne Einfluss auf Spielstand oder Kollision.
SW.Decor = (function () {
  const W = SW.World, T = W.T, CH = 8, cache = {}, D = {};
  // [Sprite-ID ohne deco_-Präfix, Breite in Tiles, Gewicht]
  const WILD = [
    ['flower_pink', .7, 6], ['flower_yellow', .8, 5], ['flower_orange', .8, 5],
    ['flower_small', .45, 6], ['rock_a', .7, 6], ['rock_b', .7, 6],
    ['rock_flowers', 1.1, 3], ['campfire', 1.1, .3], ['grave_a', .8, .3], ['grave_b', .8, .3]
  ];
  const VILLAGE = [
    ['barrel', .75, 5], ['barrel_big', 1, 3], ['jar', .7, 4], ['urn', .75, 3],
    ['pot', .8, 3], ['lantern', .85, 3], ['lantern_b', .85, 2], ['sign', .9, 2],
    ['banner_hang', .7, 1], ['banner_pole', 1, 1], ['cart', 2.3, .8], ['well', 1.3, .5],
    ['crate', .85, 2.2], ['sack', .8, 1.7], ['torii_small', 1.45, .65]
  ];
  const OK_WILD = { [T.GRASS]: 1, [T.DIRT]: 1, [T.SAND]: 1, [T.STONE]: 1, [T.SNOW]: 1 };
  const FLOWER = /^flower/;
  function pick(list, r) {
    let total = 0;
    list.forEach(e => { total += e[2]; });
    r *= total;
    for (const e of list) { if (r < e[2]) return e; r -= e[2]; }
    return list[0];
  }
  function chunk(cx, cy) {
    const key = cx + ',' + cy;
    if (key in cache) return cache[key];
    const out = [];
    for (let i = 0; i < 3; i++) {
      if (W.h(cx, cy, 701 + i * 7) > .5) continue;
      const x = cx * CH + Math.floor(W.h(cx, cy, 702 + i * 7) * CH);
      const y = cy * CH + Math.floor(W.h(cx, cy, 703 + i * 7) * CH);
      if (x < 1 || y < 1 || x > W.WIDTH - 2 || y > W.HEIGHT - 2 || W.solid(x, y)) continue;
      const tile = W.t(x, y), village = W.nearStruct(x, y, 2.5);
      if (!OK_WILD[tile] || (village && W.nearStruct(x, y, .4))) continue;
      const item = pick(village ? VILLAGE : WILD, W.h(cx, cy, 704 + i * 7));
      if (FLOWER.test(item[0]) && tile !== T.GRASS) continue;
      out.push({ x, y, id: 'deco_' + item[0], w: item[1] });
    }
    return (cache[key] = out);
  }
  function findPoiEntry(poiId) {
    const poi = W.POI.find(e => e.id === poiId);
    if (!poi) return null;
    for (let r = 0; r < 12; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = poi.x + dx, y = poi.y + dy, tile = W.t(x, y);
        if (!W.solid(x, y) && tile !== T.WATER && tile !== T.DEEP && tile !== T.SEA && tile !== T.LAVA && !W.nearStruct(x, y, 1)) return { x, y };
      }
    }
    return null;
  }
  // Der bestehende Höhlen-POI bleibt ein rein optischer Marker; keine Kollision oder Betretbarkeit.
  let cave = null;
  function caveEntry() {
    if (cave !== null) return cave;
    cave = false;
    const point = findPoiEntry('cave');
    if (point) cave = { x: point.x, y: point.y, id: 'prop_cave_a', w: 3 };
    return cave;
  }
  function trainingTargets(x0, x1, y0, y1, out) {
    for (let i = 0; i < W.S.length; i++) {
      const st = W.S[i];
      if (st.type !== 'dummy') continue;
      const x = st.x + 1.45, y = st.y, tile = W.t(x, y);
      if (x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2 &&
          !W.solid(x, y) && OK_WILD[tile] && !W.nearStruct(x, y, .4)) {
        out.push({ x, y, id: 'deco_target', w: .9 });
      }
    }
  }
  D.list = function (x0, x1, y0, y1) {
    const out = [], entry = caveEntry();
    if (entry && entry.x >= x0 - 3 && entry.x <= x1 + 3 && entry.y >= y0 - 1 && entry.y <= y1 + 4) out.push(entry);
    for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) {
      for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) chunk(cx, cy).forEach(e => out.push(e));
    }
    trainingTargets(x0, x1, y0, y1, out);
    return out;
  };
  return D;
})();