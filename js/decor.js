'use strict';
// Deko (Phase 0.63g): kleine, rein optische Teile (Blumen, Steinchen, Fässer, Laternen ...) ohne Kollision und ohne Spielstand.
// Pro 8x8-Chunk deterministisch aus W.h; Dorf-Teile nur nahe Gebäuden, Wild-Teile nur abseits. Render fragt nur SW.Decor.list().
SW.Decor = (function () {
  const W = SW.World, T = W.T, CH = 8, cache = {}, D = {};
  // [Sprite (deco_<id>), Breite in Tiles, Gewicht]
  const WILD = [['flower_pink', .7, 6], ['flower_yellow', .8, 5], ['flower_orange', .8, 5], ['flower_small', .45, 6], ['rock_a', .7, 6], ['rock_b', .7, 6], ['rock_flowers', 1.1, 3], ['campfire', 1.1, .3], ['grave_a', .8, .3], ['grave_b', .8, .3]];
  const VILLAGE = [['barrel', .75, 5], ['barrel_big', 1, 3], ['jar', .7, 4], ['urn', .75, 3], ['pot', .8, 3], ['lantern', .85, 3], ['lantern_b', .85, 2], ['sign', .9, 2], ['banner_hang', .7, 1], ['banner_pole', 1, 1], ['cart', 2.3, .8], ['well', 1.3, .5]];
  const OK_WILD = { [T.GRASS]: 1, [T.DIRT]: 1, [T.SAND]: 1, [T.STONE]: 1, [T.SNOW]: 1 }, FLOWER = /^flower/;
  function pick(list, r) { let tot = 0; list.forEach(e => { tot += e[2]; }); r *= tot; for (const e of list) { if (r < e[2]) return e; r -= e[2]; } return list[0]; }
  function chunk(cx, cy) {
    const k = cx + ',' + cy; if (k in cache) return cache[k]; const out = [];
    for (let i = 0; i < 3; i++) {
      if (W.h(cx, cy, 701 + i * 7) > .5) continue; const x = cx * CH + Math.floor(W.h(cx, cy, 702 + i * 7) * CH), y = cy * CH + Math.floor(W.h(cx, cy, 703 + i * 7) * CH);
      if (x < 1 || y < 1 || x > W.WIDTH - 2 || y > W.HEIGHT - 2 || W.solid(x, y)) continue;
      const t = W.t(x, y), village = W.nearStruct(x, y, 2.5);
      if (!OK_WILD[t] || (village && W.nearStruct(x, y, .4))) continue; // nur Gelände, nie in/auf Gebäuden
      const e = pick(village ? VILLAGE : WILD, W.h(cx, cy, 704 + i * 7));
      if (FLOWER.test(e[0]) && t !== T.GRASS) continue;
      out.push({ x, y, id: 'deco_' + e[0], w: e[1] });
    }
    return (cache[k] = out);
  }
  // Höhleneingang (Phase 0.63h): rein optisch am POI 'cave' (Hollow Caves), nächste freie Zelle; keine Kollision, kein Zugang.
  let cave = null;
  function caveEntry() {
    if (cave !== null) return cave; cave = false; const p = W.POI.find(e => e.id === 'cave'); if (!p) return cave;
    for (let r = 0; r < 12 && !cave; r++) for (let dy = -r; dy <= r && !cave; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = p.x + dx, y = p.y + dy;
      if (!W.solid(x, y) && W.t(x, y) !== T.WATER && W.t(x, y) !== T.DEEP && !W.nearStruct(x, y, 1)) { cave = { x, y, id: 'prop_cave_a', w: 3 }; break; }
    }
    return cave;
  }
  D.list = function (x0, x1, y0, y1) {
    const out = [], cv = caveEntry(); if (cv && cv.x >= x0 - 3 && cv.x <= x1 + 3 && cv.y >= y0 - 1 && cv.y <= y1 + 4) out.push(cv);
    for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) chunk(cx, cy).forEach(e => out.push(e));
    return out;
  };
  return D;
})();
