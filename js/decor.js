'use strict';
// Dekorative Weltobjekte: deterministisch, rein optisch und ohne Einfluss auf Spielstand oder Kollision.
SW.Decor = (function () {
  const W = SW.World, T = W.T, CH = 8, cache = {}, D = {};
  // [Sprite-ID ohne deco_-Präfix, Breite in Tiles, Gewicht]
  const WILD = [
    ['flower_pink', .7, 4], ['flower_yellow', .8, 3.5], ['flower_orange', .8, 3.5],
    ['flower_small', .45, 4], ['rock_a', .7, 6], ['rock_b', .7, 6],
    ['rock_flowers', 1.1, 3], ['campfire', 1.1, .3], ['grave_a', .8, .3], ['grave_b', .8, .3]
  ];
  // Waldboden: Farne, Pilze, Laub. Sprites zeichnet render.js procedual (kein Atlas-Eintrag).
  const WOODS = [
    ['fern', .62, 7], ['leafpile', .58, 4], ['mushroom', .32, 2.5],
    ['rock_a', .55, 2], ['rock_b', .5, 1.6], ['flower_small', .32, 1.2]
  ];
  const VILLAGE = [
    ['barrel', .75, 5], ['barrel_big', 1, 3], ['jar', .7, 4], ['urn', .75, 3],
    ['pot', .8, 3], ['sign', .9, 2],
    ['banner_hang', .7, 1], ['banner_pole', 1, 1], ['cart', 2.3, .8], ['well', 1.3, .5],
    ['crate', .85, 2.2], ['sack', .8, 1.7], ['torii_small', 1.45, .65]
  ];
  // Eigene Deko je Region: der Boden bleibt ruhig, die Region bekommt ihre Handschrift.
  const REGION = {
    1: [['flower_small', .45, 4], ['rock_b', .7, 3], ['lantern', .8, 2], ['grave_b', .8, .4]], // Bambuswald
    3: WILD.slice(), // Wald
    12: [['rock_a', .7, 6], ['rock_b', .7, 6], ['grave_b', .8, .5], ['flower_small', .45, .8]], // Schnee
    13: [['rock_a', .7, 5], ['rock_b', .7, 5], ['grave_a', .8, 1.2], ['campfire', 1.1, .4]], // Vulkan/Asche
    14: [['rock_a', .7, 4], ['rock_flowers', 1.1, 4], ['grave_b', .8, .6]], // Düne/Oase
    15: [['rock_b', .7, 5], ['rock_flowers', 1.1, 3], ['flower_yellow', .8, 2]], // Sun Coast
    16: [['rock_b', .7, 4], ['flower_small', .45, 1], ['torii_small', 1.45, .5]], // Karst
    17: [['flower_pink', .7, 10], ['flower_small', .45, 5], ['lantern', .8, 2], ['torii_small', 1.45, 1.2], ['grave_a', .8, .4]], // Sakura
    18: [['urn', .75, 3], ['crate', .85, 3], ['barrel', .75, 3], ['banner_pole', 1, 1], ['sign', .9, 1], ['grave_a', .8, 1]], // Festung
    19: [['rock_a', .7, 3], ['flower_small', .45, 3], ['grave_b', .8, .8]], // Flüsterklamm
    20: [['rock_a', .7, 5], ['rock_b', .7, 5], ['grave_a', .8, .5]], // Drachenwall
    21: [['grave_a', .8, 1.4], ['grave_b', .8, 1.4], ['lantern', .8, 2], ['campfire', 1.1, .5], ['flower_small', .45, 2]], // Tal der Geister
    22: [['rock_a', .7, 6], ['rock_b', .7, 6], ['grave_b', .8, .6]], // Frostwall
    23: [['rock_b', .7, 5], ['flower_yellow', .8, 3], ['flower_small', .45, 4]], // Wolkensteppe
    24: [['flower_small', .45, 5], ['lantern', .8, 2], ['rock_b', .7, 3], ['torii_small', 1.45, .6]], // Jadehochland
    25: [['flower_pink', .7, 4], ['flower_small', .45, 4], ['lantern', .8, 1.5]] // Verdant Basin
  };
  const OK_WILD = {
    [T.GRASS]: 1, [T.FOREST]: 1, [T.BAMBOO]: 1, [T.DIRT]: 1, [T.SAND]: 1,
    [T.STONE]: 1, [T.SNOW]: 1, [T.ASH]: 1, [T.DUNE]: 1
  };
  // Im flaechigen Modus tragen auch Wald und Bambus Deko, weil die Basiskachel dort leer ist.
  const OK_PLAIN = Object.assign({}, OK_WILD, { [T.FOREST]: 1, [T.BAMBOO]: 1 });
  const FLOWER = /^flower/;
  // Prozentverteilung je Region (1 = Standard). Wirkt nur im flaechigen Tile-Modus,
  // damit Gras/Wald ohne gebackene Blumen nicht leer wirken.
  const REGION_DECOR = { 0: .55, 1: 1.2, 2: .8, 3: 2.2, 6: .8, 9: .7, 16: .65, 17: 1, 21: .8, 23: .65, 24: .9, 25: 1.05 };
  const REGION_DECOR_DEFAULT = 1;
  function pick(list, r) {
    let total = 0;
    list.forEach(e => { total += e[2]; });
    r *= total;
    for (const e of list) { if (r < e[2]) return e; r -= e[2]; }
    return list[0];
  }
  function chunk(cx, cy) {
    const plainMode = !!(SW.Render && SW.Render.plainTiles);
    const key = (plainMode ? 'p' : 's') + cx + ',' + cy;
    if (key in cache) return cache[key];
    const out = [];
    const plain = plainMode;
    const tries = plain ? 13 : 3;
    const region = W.terrainRegionAt(cx * CH + CH / 2, cy * CH + CH / 2);
    const regionDens = REGION_DECOR[region] === undefined ? REGION_DECOR_DEFAULT : REGION_DECOR[region];
    for (let i = 0; i < tries; i++) {
      if (W.h(cx, cy, 701 + i * 7) > (plain ? regionDens * .55 : .5)) continue;
      const x = cx * CH + Math.floor(W.h(cx, cy, 702 + i * 7) * CH);
      const y = cy * CH + Math.floor(W.h(cx, cy, 703 + i * 7) * CH);
      if (x < 1 || y < 1 || x > W.WIDTH - 2 || y > W.HEIGHT - 2 || W.solid(x, y)) continue;
      const tile = W.t(x, y), village = W.nearStruct(x, y, 2.5);
      const reg = W.terrainRegionAt ? W.terrainRegionAt(x, y) : W.regionAt(x, y);
      // Regionale Liste schlaegt den Waldboden: dort stehen schon eigene Farne/Pilze/Laub.
      const woods = plain && !REGION[reg] && (tile === T.FOREST || tile === T.BAMBOO);
      if (!(plain ? OK_PLAIN : OK_WILD)[tile] || (village && W.nearStruct(x, y, .4))) continue;
      if (W.roadDist && W.roadDist(x, y) < 2.1) continue; // das Wegband liegt breiter als die schmale Kachelmaske
      // Baumkronen ragen nach oben: Deko direkt darunter waere unsichtbar. Seitlich und unterhalb ist frei.
      if (plain && (W.o(x, y - 1) || W.o(x, y - 2) || W.o(x, y - 3))) continue;
      const list = village ? VILLAGE : (REGION[reg] || (woods ? WOODS : WILD));
      const item = pick(list, W.h(cx, cy, 704 + i * 7));
      if (FLOWER.test(item[0]) && tile !== T.GRASS && tile !== T.FOREST) continue;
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
  // Die Höhle ist jetzt ein betretbares Gebäude (world.js, Typ 'cave'); kein separates Optik-Sprite mehr.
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
    const out = [];
    for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) {
      for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) chunk(cx, cy).forEach(e => out.push(e));
    }
    trainingTargets(x0, x1, y0, y1, out);
    return out;
  };
  return D;
})();
