'use strict';
// Rendering: stilisierte schräge Draufsicht (Canvas 2D). Nur sichtbare Kacheln/Objekte.
SW.Render = (function () {
  const W = SW.World, T = W.T, O = W.O, TAU = 6.2832;
  const R = { tile: 40, pixelTileDivisor: 7.5 };
  // Groessentabelle 2D: Werte kommen aus SW.SCALE (js/config.js), damit 2D und 3D
  // denselben Charakter als Bezug haben. Hoehen in Charakterhoehen mal Kachelhoehe;
  // nur die Breiten stehen hier, weil sie von der Sprite-Proportion abhaengen.
  const SCL = SW.SCALE || {};
  const CHAR_H = SCL.charTiles || 1.3;      // Spielerfigur (drawActorSprite: u * 1.3)
  const T2 = SCL.tree2d || {}, R2 = SCL.rock2d || {};
  const ch = r => Math.round(CHAR_H * (r || 1) * 100) / 100;
  const SPRITE_SCALE = {
    char: CHAR_H,
    tree: { w: 1.45, h: ch(T2.tree || 1.5) },    // Laubbaum ca. 1,5 Charakterhoehen
    pine: { w: 1.70, h: ch(T2.pine || 1.65) },   // Kiefer/Sakura
    bamboo: { w: 1.25, h: ch(T2.bamboo || 1.5) },
    boulder: { w: 1.05, h: ch(R2.boulder || .7) },
    pillar: { w: .88, h: ch(R2.pillar || 1.15) },
    building: 1                                  // Gebaeude folgen der Weltgroesse (s.w / s.h)
  };
  // Sichtbare Gebaeudehoehe 2D aus SW.SCALE.building2d (in Charakterhoehen). Der Grundriss
  // und die Kollision bleiben s.w x s.h; das Dach ragt darueber hinaus wie beim echten Haus.
  const B2D = SCL.building2d || {};
  const building2dTiles = (type) => Math.max(2.0, (+B2D[type] || 2.8) * CHAR_H);
  const TREE_SPRITE_SCALE = SPRITE_SCALE.tree.h;
  let shades = null, shadesSeason = null, vign = null, vw = 0, vh = 0;

  // Phase 32: echte 16-Bit-Pixel-Art-Ressourcen, darunter Props aus dem frueher
  // erstellten Samurai-Wanderer-Asset-Sheet.
  const ART = { tiles: new Image(), plain: new Image(), props: new Image(), actors: new Image(), biomes: new Image(), details: new Image(), regionTransitions: new Image(), mountainEdges: new Image(), extra: new Image(), pickups: new Image() };
  ART.plain.src = 'assets/images/world/world-plain-tiles.png?v=5';
  ART.tiles.src = 'assets/images/world/world-tiles-full.png?v=3';
  ART.props.src = 'assets/images/world/world-props.png?v=33';
  ART.actors.src = 'assets/images/world/world-actors.png?v=2';
  ART.biomes.src = 'assets/images/world/world-biome-overlays.png?v=3';
  ART.details.src = 'assets/images/world/world-water-cliffs.png?v=3';
  ART.regionTransitions.src = 'assets/images/world/world-region-transitions.svg?v=4';
  ART.mountainEdges.src = 'assets/images/world/world-mountain-edges.svg?v=2';
  ART.extra.src = 'assets/images/world/world-extra-tiles.png?v=1';
  ART.pickups.src = 'assets/images/world/world-pickups.png?v=1';
  const artLoaded = img => !!img && img.complete && img.naturalWidth > 0;
  // Engine-Kompatibilitaet (Obscura 0.2.7 u. a.): manche Engines malen CanvasPattern
  // nicht, dann fuellt createPattern nichts. Einmal beim Start testen und bei Bedarf
  // den flaechigen Terrain-Zweig nehmen, statt schwarzen Boden zu malen.
  const PATTERN_OK = (function () {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 4;
      const g = cv.getContext('2d');
      const t = document.createElement('canvas'); t.width = t.height = 2;
      const tg = t.getContext('2d');
      tg.fillStyle = '#ffffff'; tg.fillRect(0, 0, 2, 2);
      const pat = g.createPattern(t, 'repeat');
      if (!pat) return false;
      g.fillStyle = pat; g.fillRect(0, 0, 4, 4);
      return g.getImageData(0, 0, 1, 1).data[3] > 0;
    } catch (e) { return false; }
  })();
  R.patternOk = PATTERN_OK;
  // Obscura 0.2.7 malt <img> nicht auf Canvas (drawImage bleibt leer). Einmal mit einem
  // selbst erzeugten PNG testen; wenn es nicht ankommt, ueberspringen alle Bild-Pfade und
  // die prozeduralen Ersatzzeichnungen uebernehmen. In Chrome/Safari/Firefox bleibt alles.
  let IMG_DRAW_OK = true;
  (function () {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 2;
      const g = cv.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 2, 2);
      const probe = new Image();
      probe.onload = function () {
        try {
          const t = document.createElement('canvas'); t.width = t.height = 2;
          const tg = t.getContext('2d');
          tg.drawImage(probe, 0, 0);
          IMG_DRAW_OK = tg.getImageData(0, 0, 1, 1).data[3] > 0;
        } catch (e) { IMG_DRAW_OK = false; }
      };
      probe.src = cv.toDataURL('image/png');
    } catch (e) { IMG_DRAW_OK = true; }
  })();
  Object.defineProperty(R, 'imgDrawOk', { get: () => IMG_DRAW_OK });
  const EXTRA_TILE_VARIANTS = new Map([
    [T.GRASS, [0, 1, 2]], [T.FOREST, [4, 5, 6]], [T.DEEP, [8, 9, 10]], [T.SEA, [12, 13, 14]],
    [T.ASH, [20, 21, 22]], [T.LAVA, [24, 25, 26]],
    [T.DUNE, [28, 29, 30]], [T.STAIR, [32, 34, 36]]
  ]);
  const TRANSFORMABLE_TILES = new Set([T.GRASS, T.FOREST, T.BAMBOO, T.ROCK, T.SAND, T.STONE, T.CAVE, T.DIRT, T.SNOW, T.ASH, T.LAVA, T.DUNE]);
  const REGION_TILE_FILTERS = {
    1: 'hue-rotate(8deg) saturate(.94) brightness(1.02)',
    3: 'hue-rotate(-5deg) saturate(1.12) brightness(.99)',
    6: 'saturate(.72) brightness(.94)',
    17: 'hue-rotate(7deg) saturate(1.04) brightness(1.06)',
    19: 'hue-rotate(4deg) saturate(.92) brightness(.97)',
    21: 'hue-rotate(18deg) saturate(.88) brightness(.93)',
    23: 'saturate(.82) brightness(1.12)',
    24: 'hue-rotate(14deg) saturate(1.18) brightness(1.03)',
    25: 'saturate(1.2) brightness(1.04)'
  };
  function tileVariantCount(type) { return TRANSFORMABLE_TILES.has(type) ? 12 : 3; }
  R.tileVariantCount = tileVariantCount;
  // Prototyp "flaechig": Gras/Wald nutzen eine ruhige Basiskachel (ohne gebackene Blumen),
  // die Details kommen nur noch als Deko-Sprites mit Prozentverteilung je Region (js/decor.js).
  R.plainTiles = true;
  R.regionTileFilters = REGION_TILE_FILTERS;
  function drawTileSprite(c, type, dx, dy, size, variant, region, noFilter) {
    if (type < 0 || type > 18) return false;
    const count = tileVariantCount(type), v = ((variant | 0) % count + count) % count;
    const sourceVariant = v % 3, transform = TRANSFORMABLE_TILES.has(type) ? Math.floor(v / 3) : 0;
    c.save(); c.imageSmoothingEnabled = false;
    const regionFilter = REGION_TILE_FILTERS[region];
    if (IMG_DRAW_OK) c.filter = noFilter ? 'none' : (SW.Visual && SW.Visual.isPixel()
      ? (regionFilter || 'brightness(1.14) saturate(1.08)') : 'none');
    const destX = Math.round(dx), destY = Math.round(dy), destSize = Math.ceil(size + 1);
    const drawCell = (img, sx, sy, cellSize) => {
      if (transform) {
        c.translate(destX + destSize / 2, destY + destSize / 2);
        c.scale(transform & 1 ? -1 : 1, transform & 2 ? -1 : 1);
        c.drawImage(img, sx, sy, cellSize, cellSize, -destSize / 2, -destSize / 2, destSize, destSize);
      } else c.drawImage(img, sx, sy, cellSize, cellSize, destX, destY, destSize, destSize);
    };
    if (R.plainTiles && (type === T.GRASS || type === T.FOREST) && artLoaded(ART.plain)) {
      // Drei Fassungen je Biom (ruhig, aufgehellt, mit Erd-/Grasflecken) fuer gemischte Farben.
      const pv = ((v % 3) + 3) % 3, px = (type * 3 + pv) * 64;
      c.imageSmoothingEnabled = false;
      c.drawImage(ART.plain, px, 0, 64, 64, Math.round(dx), Math.round(dy), Math.ceil(size + 1), Math.ceil(size + 1));
      c.restore(); return true;
    }
    const extraVariants = EXTRA_TILE_VARIANTS.get(type);
    if (extraVariants && artLoaded(ART.extra)) {
      const cell = extraVariants[sourceVariant];
      drawCell(ART.extra, (cell % 8) * 32, Math.floor(cell / 8) * 32, 32);
      c.restore(); return true;
    }
    if (artLoaded(ART.tiles)) {
      const i = type * 3 + sourceVariant;
      drawCell(ART.tiles, (i % 8) * 64, Math.floor(i / 8) * 64, 64);
      c.restore(); return true;
    }
    const rgb = W.PAL[type] || [96, 96, 96];
    c.fillStyle = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
    c.fillRect(destX, destY, destSize, destSize);
    c.restore(); return false;
  }
  function drawBiomeOverlay(c, region, dx, dy, size, variant) {
    if (!IMG_DRAW_OK || !artLoaded(ART.biomes)) return false;
    const column = region === 17 ? 0 : (region === 12 || region === 22) ? 1 : region === 1 ? 2 : region === 18 ? 3 : -1;
    if (column < 0) return false;
    c.save(); c.imageSmoothingEnabled = false;
    if (IMG_DRAW_OK) c.filter = SW.Visual && SW.Visual.isPixel() ? (REGION_TILE_FILTERS[region] || 'brightness(1.14) saturate(1.08)') : 'none';
    c.drawImage(ART.biomes, column * 64, (Math.max(0, Math.min(2, (variant | 0) % 3))) * 64, 64, 64, Math.round(dx), Math.round(dy), Math.ceil(size + 1), Math.ceil(size + 1));
    c.restore(); return true;
  }
  function drawExtraTransitionEdge(c, cell, direction, dx, dy, size) {
    if (!IMG_DRAW_OK || !artLoaded(ART.extra)) return false;
    const px = Math.round(dx), py = Math.round(dy), s = Math.ceil(size + 1), band = Math.max(2, Math.round(s * .48));
    c.save(); c.imageSmoothingEnabled = false; c.beginPath();
    if (direction === 0) c.rect(px, py, s, band);
    else if (direction === 1) c.rect(px + s - band, py, band, s);
    else if (direction === 2) c.rect(px, py + s - band, s, band);
    else c.rect(px, py, band, s);
    c.clip(); c.drawImage(ART.extra, (cell % 8) * 32, Math.floor(cell / 8) * 32, 32, 32, px, py, s, s);
    c.restore(); return true;
  }
  function drawMountainEdge(c, direction, dx, dy, size) {
    if (!IMG_DRAW_OK || !artLoaded(ART.mountainEdges)) return false;
    const s = Math.ceil(size + 1);
    c.save(); c.imageSmoothingEnabled = false;
    c.filter = SW.Visual && SW.Visual.isPixel() ? 'brightness(1.14) saturate(1.08)' : 'none';
    c.drawImage(ART.mountainEdges, direction * 64, 0, 64, 64,
      Math.round(dx), Math.round(dy), s, s);
    c.restore(); return true;
  }
  function drawWaterCliffDetail(c, x, y, dx, dy, size, variant) {
    if (!IMG_DRAW_OK) return false;
    const hasExtra = artLoaded(ART.extra), hasDetails = artLoaded(ART.details);
    if (!hasExtra && !hasDetails && !artLoaded(ART.mountainEdges)) return false;
    const type = W.t(x, y), dirs = [[0,-1],[1,0],[0,1],[-1,0]];
    const isWater = t => t === T.WATER || t === T.DEEP || t === T.SEA;
    const isRock = t => t === T.ROCK; let drawn = false;
    c.save(); c.imageSmoothingEnabled = false;
    if (IMG_DRAW_OK) c.filter = SW.Visual && SW.Visual.isPixel() ? 'brightness(1.14) saturate(1.08)' : 'none';
    for (let d = 0; d < 4; d++) {
      const n = W.t(x + dirs[d][0], y + dirs[d][1]); let legacyCell = -1;
      if (!isWater(type) && isWater(n)) {
        if (hasExtra && drawExtraTransitionEdge(c, 40 + d, d, dx, dy, size)) { drawn = true; continue; }
        legacyCell = d * 4 + (variant & 3);
      } else if (isRock(type) && !isRock(n)) {
        if (drawMountainEdge(c, d, dx, dy, size)) { drawn = true; continue; }
        if (hasExtra && drawExtraTransitionEdge(c, 44 + d, d, dx, dy, size)) { drawn = true; continue; }
        legacyCell = 16 + d * 4 + (variant & 3);
      }
      if (legacyCell < 0 || !hasDetails) continue;
      c.drawImage(ART.details, (legacyCell % 8) * 64, Math.floor(legacyCell / 8) * 64, 64, 64,
        Math.round(dx), Math.round(dy), Math.ceil(size + 1), Math.ceil(size + 1)); drawn = true;
    }
    c.restore(); return drawn;
  }
  function drawPropSprite(c, id, cx, baseY, u, widthTiles, heightTiles) {
    if (!IMG_DRAW_OK || !artLoaded(ART.props) || id < 0 || id >= 10) return false;
    const w = u * widthTiles, h = u * heightTiles, sx = (id % 4) * 72, sy = Math.floor(id / 4) * 72;
    c.save(); c.imageSmoothingEnabled = false;
    c.filter = SW.Visual && SW.Visual.isPixel() ? 'brightness(1.14) saturate(1.08)' : 'none';
    c.drawImage(ART.props, sx, sy, 72, 72, Math.round(cx - w / 2), Math.round(baseY - h), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    c.restore(); return true;
  }
  function drawActorSprite(c, sx, sy, u, kind, frame, dir, scale) {
    if (!IMG_DRAW_OK || !artLoaded(ART.actors)) return false;
    const rows = { samurai: 0, bandit: 1, ronin: 2, armored: 3, oni: 4, monk: 5, elder: 6, merchant: 7 };
    const row = rows[kind] === undefined ? 2 : rows[kind], f = ((frame | 0) % 4 + 4) % 4;
    const k = scale || 1, w = u * .86 * k, h = u * 1.3 * k, dx = Math.round(sx - w / 2), dy = Math.round(sy - h);
    c.save(); c.imageSmoothingEnabled = false;
    c.filter = SW.Visual && SW.Visual.isPixel() ? 'brightness(1.14) saturate(1.08)' : 'none';
    if (dir < 0) { c.translate(Math.round(sx * 2), 0); c.scale(-1, 1); }
    c.drawImage(ART.actors, f * 32, row * 48, 32, 48, dx, dy, Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    c.restore(); return true;
  }
  R.treeSpriteScale = TREE_SPRITE_SCALE;
  R.spriteScale = SPRITE_SCALE;
  R.building2dTiles = building2dTiles;
  R.drawTile = drawTileSprite;
  R.drawBiomeOverlay = drawBiomeOverlay;
  R.drawWaterCliffDetail = drawWaterCliffDetail;
  R.drawProp = drawPropSprite;
  // Compact sprite atlases: individual sprites are cropped from a few WebP sheets.
  const SPR = { man: null, img: [] };
  fetch('assets/images/sprites/props-atlas.json?v=2')
    .then(r => r.ok ? r.json() : null)
    .then(m => { if (m && Array.isArray(m.sheets) && m.sprites) SPR.man = m; })
    .catch(() => { /* Optional pixel-art sprites; vector fallback remains active. */ });
  R.sprites = SPR;
  R.spriteImg = function (id) {
    if (!IMG_DRAW_OK) return null;
    const m = SPR.man, e = m && m.sprites && m.sprites[id];
    if (!e || !m.sheets[e.sheet]) return null;
    let im = SPR.img[e.sheet];
    if (!im) { im = SPR.img[e.sheet] = new Image(); im.src = m.sheets[e.sheet]; return null; }
    return artLoaded(im) ? im : null;
  };
  R.blit = function (c, id, im, dx, dy, dw, dh) { const m = SPR.man, e = m.sprites[id], k = e.k || m.scale || 1; c.drawImage(im, e.x * k, e.y * k, e.w * k, e.h * k, dx, dy, dw, dh); };
  // Waldboden-Deko ohne Atlas-Eintrag: klein und procedual gezeichnet, damit kein neues Sheet noetig ist.
  const DECO_ART = {
    deco_fern: (c, cx, by, u) => {
      const h = u * .88, w = u * .36;
      c.save(); c.lineCap = 'round';
      const frond = (off, len, lw, col) => {
        c.strokeStyle = col; c.lineWidth = Math.max(1, u * lw);
        c.beginPath(); c.moveTo(cx + off * .25, by);
        c.quadraticCurveTo(cx + off * 2.2, by - h * len * .55, cx + off * 1.4, by - h * len); c.stroke();
      };
      for (let i = -3; i <= 3; i++) frond(i * w * .30, 1 - Math.abs(i) * .12, .085, '#26461f');
      for (let i = -3; i <= 3; i++) frond(i * w * .30, 1 - Math.abs(i) * .12, .045, i % 2 ? '#5f9b46' : '#74b356');
      c.restore();
    },
    deco_mushroom: (c, cx, by, u) => {
      const s = u * .24, capW = u * .36, capH = u * .24;
      c.save(); c.imageSmoothingEnabled = false;
      c.fillStyle = '#2a2018'; c.fillRect(Math.round(cx - s * .42), Math.round(by - capH - s), Math.ceil(s * .9), Math.ceil(capH + s));
      c.fillStyle = '#e8dfc6'; c.fillRect(Math.round(cx - s * .32), Math.round(by - capH - s * .9), Math.ceil(s * .64), Math.ceil(capH + s * .9));
      c.fillStyle = '#7a3428'; c.beginPath(); c.ellipse(cx, by - capH - s * .9, capW * .66, capH * .78, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#b2553f'; c.beginPath(); c.ellipse(cx, by - capH - s * .95, capW * .56, capH * .62, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#f2e7cf';
      c.fillRect(Math.round(cx - capW * .3), Math.round(by - capH - s * 1.6), Math.max(1, u * .035), Math.max(1, u * .035));
      c.fillRect(Math.round(cx + capW * .12), Math.round(by - capH - s * 1.9), Math.max(1, u * .03), Math.max(1, u * .03));
      c.restore();
    },
    deco_leafpile: (c, cx, by, u) => {
      c.save();
      const leaf = [[-.26, -.03, .17, '#7b4a22'], [.06, -.06, .15, '#b9803a'], [.28, .02, .13, '#8f5a28'], [-.02, .08, .16, '#a86c2d']];
      leaf.forEach(([dx, dy, r, col], i) => {
        c.fillStyle = col; c.beginPath();
        c.ellipse(cx + dx * u, by + dy * u, r * u * 1.25, r * u * .62, i * .7, 0, TAU); c.fill();
      });
      c.restore();
    }
  };
  R.drawSprite = function (ctx, id, cx, baseY, widthTiles, tileSize) {
    const im = R.spriteImg(id), m = SPR.man, e = m && m.sprites && m.sprites[id];
    if ((!im || !e) && DECO_ART[id]) { DECO_ART[id](ctx, cx, baseY, tileSize); return true; }
    if (!im || !e) return false;
    const w = tileSize * widthTiles, h = w * e.h / e.w, k = e.k || m.scale || 1;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, e.x * k, e.y * k, e.w * k, e.h * k,
      Math.round(cx - w / 2), Math.round(baseY - h), Math.ceil(w), Math.ceil(h));
    ctx.restore(); return true;
  };
  // Waffen-Icons (assets/images/items/icons/<id>.png, 256x256, diagonal): Spitze zeigt je nach Icon nach links unten oder rechts oben.
  const WIMG = {}, TIP_TR = { spear: 1, naginata: 1, naginata_monk: 1, tanto: 1, blade_heaven: 1 };
  R.weaponImg = id => { let e = WIMG[id]; if (!e) { e = WIMG[id] = new Image(); e.src = 'assets/images/items/icons/' + id + '.png'; } return artLoaded(e) ? e : null; };
  // Zeichnet die Waffe mit Griff bei (hx,hy), Spitze in Richtung ang (rad), len = Klingenlänge in px. false, solange das Icon lädt/fehlt.
  R.drawWeapon = function (c, id, hx, hy, ang, len, al) {
    const im = id && R.weaponImg(id); if (!im) return false;
    const full = len * 1.25, size = full / 272 * 256, cx = hx + Math.cos(ang) * full * .3, cy = hy + Math.sin(ang) * full * .3;
    c.save(); if (al !== undefined) c.globalAlpha *= al; c.imageSmoothingEnabled = false; c.translate(cx, cy);
    c.rotate(ang - (TIP_TR[id] ? -Math.PI / 4 : Math.PI * .75)); c.drawImage(im, -size / 2, -size / 2, size, size); c.restore(); return true;
  };
  R.drawActor = drawActorSprite;
  R.artStatus = function () {
    const inspect = img => ({
      loaded: artLoaded(img), complete: !!img && !!img.complete,
      naturalWidth: img ? img.naturalWidth || 0 : 0,
      naturalHeight: img ? img.naturalHeight || 0 : 0,
      src: img ? (img.currentSrc || img.src || '') : ''
    });
    const assets = {
      tiles: inspect(ART.tiles), props: inspect(ART.props), actors: inspect(ART.actors),
      biomes: inspect(ART.biomes), details: inspect(ART.details),
      regionTransitions: inspect(ART.regionTransitions), extra: inspect(ART.extra)
    };
    const tiles = assets.tiles.loaded, props = assets.props.loaded, actors = assets.actors.loaded,
      biomes = assets.biomes.loaded, details = assets.details.loaded,
      regionTransitions = assets.regionTransitions.loaded, extra = assets.extra.loaded;
    return { tiles, props, actors, biomes, details, regionTransitions, extra, assets,
      ready: tiles && props && actors && biomes && details && regionTransitions && extra,
      tileTypes: 19, tileVariants: 3, propCount: 10, actorRows: 8, actorFrames: 4,
      regionTransitionPairs: 4, extraTerrainTypes: 9, shorelineVariants: 8,
      tileVariants: 3, renderedTileVariants: 12, regionTileFilters: Object.keys(REGION_TILE_FILTERS).length };
  };

  // Jahreszeit faerbt nur Gras, Wald und Bambus (PAL 0-2); Stein, Wasser und Schnee bleiben.
  function seasonMul(i) {
    const t = (SW.Seasons && SW.Seasons.tint) ? SW.Seasons.tint() : null;
    if (!t || i > 2) return [1, 1, 1];
    return [1 + (t[0] - 1) * .8, 1 + (t[1] - 1) * .8, 1 + (t[2] - 1) * .8];
  }
  function mkShades() {
    shades = W.PAL.map((c, idx) => {
      const m = seasonMul(idx), a = [];
      for (let i = 0; i < 8; i++) { const k = .9 + i * .026; a.push('rgb(' + Math.min(255, c[0] * k * m[0] | 0) + ',' + Math.min(255, c[1] * k * m[1] | 0) + ',' + Math.min(255, c[2] * k * m[2] | 0) + ')'); }
      return a;
    });
    shadesSeason = (SW.Seasons && SW.Seasons.key) ? SW.Seasons.key() : null;
  }
  function shadow(c, x, y, rx, ry) { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
  function poly(c, pts, bx, by, u) { c.beginPath(); c.moveTo(bx + pts[0][0] * u, by + pts[0][1] * u); for (let i = 1; i < pts.length; i++) c.lineTo(bx + pts[i][0] * u, by + pts[i][1] * u); c.closePath(); c.fill(); }

  // Kachelkanten-Maske (N=1, O=2, S=4, W=8): oeffentliche Hilfe fuer Karten/Tests.
  function transitionMask(type,n,e,s,w){return(n!==type?1:0)|(e!==type?2:0)|(s!==type?4:0)|(w!==type?8:0);}
  R.transitionMask=transitionMask;
  // Region borders use hand-authored texture transitions; unsupported pairs keep the procedural fallback.
  const REGION_TRANSITION_PAIRS = [
    [T.GRASS, T.DIRT, 0],
    [T.GRASS, T.SAND, 1],
    [T.GRASS, T.ROCK, 2],
    [T.DIRT, T.SNOW, 3]
  ];
  // Atlas-Spalten: 0 = erste links/zweite rechts, 1 = zweite links/erste rechts,
  // 2 = erste oben/zweite unten, 3 = zweite oben/erste unten.
  // Tabellenreihenfolge der Spalten: Richtung N, O, S, W.
  const CELL_COL_FIRST = [3, 0, 2, 1], CELL_COL_SECOND = [2, 1, 3, 0];
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // N, O, S, W
  function regionTransitionCell(type, neighbor, dir) {
    for (let i = 0; i < REGION_TRANSITION_PAIRS.length; i++) {
      const pair = REGION_TRANSITION_PAIRS[i];
      if (type === pair[0] && neighbor === pair[1]) return { row: pair[2], col: CELL_COL_FIRST[dir] };
      if (type === pair[1] && neighbor === pair[0]) return { row: pair[2], col: CELL_COL_SECOND[dir] };
    }
    return null;
  }
  function regionTransitionInfo(type, neighbor, axis) { // alte Schnittstelle (x/y)
    return regionTransitionCell(type, neighbor, axis === 'x' ? 1 : 2);
  }
  R.regionTransitionInfo = regionTransitionInfo;
  R.regionTransitionCell = regionTransitionCell;
  // Region je Kachel: terrainRegionAt ist deterministisch. Der Cache spart die teure
  // Nachbarsuche in jedem Frame (auch fuer die Kanten der Nachbarkacheln).
  const regionMemo = new Map();
  function tileRegion(x, y) {
    const k = x * 65536 + y;
    let r = regionMemo.get(k);
    if (r === undefined) {
      r = W.terrainRegionAt ? W.terrainRegionAt(x, y) : W.regionAt(x, y);
      if (regionMemo.size > 50000) regionMemo.clear();
      regionMemo.set(k, r);
    }
    return r;
  }
  R.tileRegion = tileRegion;
  function regionFilter(region, pixel) {
    if (!pixel) return 'none';
    return REGION_TILE_FILTERS[region] || 'brightness(1.14) saturate(1.08)';
  }
  // ---- Kantenbaender -----------------------------------------------------
  // Ein Uebergang liegt in genau EINER Kachel: die Seite mit dem kleineren Rang
  // zeichnet das Band. Die Zackenlinie haengt an der absoluten Weltkoordinate,
  // darum treffen sich Baender benachbarter Kacheln ohne Sprung und ohne Luecke.
  const EDGE_N = 6, EDGE_MIN = .17, EDGE_MAX = .38;
  function edgeDepth(x, y, dir, k) {
    const vert = dir === 1 || dir === 3;
    const along = (vert ? y : x) * EDGE_N + k;
    const across = (vert ? x : y) * 7 + dir * 31;
    const a = W.h(along, across, 1207), b = W.h(along + 17, across + 5, 1211);
    return EDGE_MIN + (EDGE_MAX - EDGE_MIN) * (a * .7 + b * .3);
  }
  // Clip-Pfad fuer die Bandflaeche einer Kachelkante. dir: 0 = N, 1 = O, 2 = S, 3 = W.
  function edgePath(c, px, py, size, dir, x, y) {
    const pt = k => {
      const f = edgeDepth(x, y, dir, k) * size, t = size * k / EDGE_N;
      if (dir === 1) return [px + size - f, py + t];
      if (dir === 3) return [px + f, py + t];
      if (dir === 2) return [px + t, py + size - f];
      return [px + t, py + f];
    };
    c.beginPath();
    if (dir === 1) c.moveTo(px + size, py);
    else if (dir === 3) c.moveTo(px, py);
    else if (dir === 2) c.moveTo(px, py + size);
    else c.moveTo(px, py);
    for (let k = 0; k <= EDGE_N; k++) { const q = pt(k); c.lineTo(q[0], q[1]); }
    if (dir === 1) c.lineTo(px + size, py + size);
    else if (dir === 3) c.lineTo(px, py + size);
    else if (dir === 2) c.lineTo(px + size, py + size);
    else c.lineTo(px + size, py);
    c.closePath(); c.clip();
  }
  // Nur eine Seite eines Paars zeichnet das Band, sonst liegen zwei Texturen uebereinander.
  const rankOf = (type, region) => type * 256 + (region | 0);
  function ownsEdge(type, region, nt, nreg) { return rankOf(type, region) < rankOf(nt, nreg); }
  R.ownsEdge = ownsEdge;
  // Eine Zelle des Atlasses. Der Aufrufer hat den Band-Clip schon gesetzt.
  function drawRegionTransitionHalf(c, pair, axis, dx, dy, u, flip, region) {
    if (!artLoaded(ART.regionTransitions)) return false;
    const px = Math.round(dx), py = Math.round(dy), size = Math.ceil(u + 1);
    const sx = pair.col * 64, sy = pair.row * 64;
    c.save();
    c.imageSmoothingEnabled = false;
    // 0.99.0: kein c.filter je Band. Der Filter (brightness/saturate) kostet im
    // Software-Renderer mehr als das ganze Band und drueckte Pixel auf ~7 fps.
    if (flip && axis === 'x') { c.translate(0, 2 * py + size); c.scale(1, -1); }
    else if (flip && axis === 'y') { c.translate(2 * px + size, 0); c.scale(-1, 1); }
    c.drawImage(ART.regionTransitions, sx, sy, 64, 64, px, py, size, size);
    c.restore();
    return true;
  }
  // Band einer Kante: Atlas-Textur fuer die vier gemalten Materialpaare, sonst die
  // echte Nachbarkachel. Im Lite-Stil die Nachbarfarbe mit leichter Koernung.
  function drawTransitionBand(c, x, y, px, py, size, dir, type, region, nt, nreg, hasAtlas) {
    const pixel = !!(SW.Visual && SW.Visual.isPixel());
    c.save();
    if (pixel) {
      // Pixel: das Atlasbild traegt die gezackte Materialgrenze selbst; ein flacher
      // Rechteck-Clip begrenzt nur die Tiefe (billiger als ein Pfad je Kante).
      const depth = Math.min(size, Math.ceil(size * EDGE_MAX) + 1);
      const bx = Math.round(px), by = Math.round(py);
      c.beginPath();
      if (dir === 1) c.rect(bx + size - depth, by, depth, size);
      else if (dir === 3) c.rect(bx, by, depth, size);
      else if (dir === 2) c.rect(bx, by + size - depth, size, depth);
      else c.rect(bx, by, size, depth);
      c.clip();
    } else {
      // Lite: keine Atlaszelle, also die Zackenkante als Clip. Sonst bliebe dort
      // eine gerade 50/50-Linie (Screenshot 0.99.0).
      edgePath(c, Math.round(px), Math.round(py), size, dir, x, y);
    }
    if (pixel) {
      const cell = hasAtlas ? regionTransitionCell(type, nt, dir) : null;
      const axis = (dir === 1 || dir === 3) ? 'x' : 'y';
      if (cell) drawRegionTransitionHalf(c, cell, axis, px, py, size - 1, false, nreg);
      else drawTileSprite(c, nt, px, py, size - 1, 0, nreg, true);
    } else {
      c.fillStyle = (shades && shades[nt]) ? shades[nt][4] : '#777777';
      c.fillRect(Math.round(px) - 1, Math.round(py) - 1, size + 2, size + 2);
      // Koernung: ein paar Bloecke der eigenen Flaeche brechen das Band auf.
      if (shades && shades[type]) for (let i = 0; i < 4; i++) {
        const hx = W.h(x * 13 + i, y * 7 + dir, 1311), hy = W.h(x * 5 + dir, y * 11 + i, 1317);
        const s2 = Math.max(1, Math.round(size / 10));
        const qx = dir === 1 ? px + size * (.55 + hx * .3) : dir === 3 ? px + size * (.15 + hx * .3) : px + size * hx;
        const qy = dir === 2 ? py + size * (.55 + hy * .3) : dir === 0 ? py + size * (.15 + hy * .3) : py + size * hy;
        c.fillStyle = shades[type][4];
        c.fillRect(Math.round(qx), Math.round(qy), s2, s2);
      }
    }
    c.restore();
  }
  // Uebergaenge fuer alle vier Richtungen und fuer Regionsgrenzen (gleiche Kachelart,
  // andere Region). Laeuft im Pixel- und im Lite-Stil.
  function paintTerrainTransitions(c, x0, x1, y0, y1, ox, oy, u) {
    if (!SW.Visual || !IMG_DRAW_OK) return;
    const size = Math.ceil(u + 1), hasAtlas = artLoaded(ART.regionTransitions);
    c.save(); c.imageSmoothingEnabled = false;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const type = W.t(x, y), region = tileRegion(x, y);
      for (let d = 0; d < 4; d++) {
        const nt = W.t(x + DIRS[d][0], y + DIRS[d][1]);
        // Wege und Waende tragen ihre eigene Kante (Wegband, Mauerwerk).
        if (type === T.PATH || type === T.BRIDGE || nt === T.PATH || nt === T.BRIDGE) continue;
        if (type === T.WALL || nt === T.WALL) continue;
        const nreg = tileRegion(x + DIRS[d][0], y + DIRS[d][1]);
        if (nt === type && nreg === region) continue;
        if (!ownsEdge(type, region, nt, nreg)) continue;
        drawTransitionBand(c, x, y, x * u + ox, y * u + oy, size, d, type, region, nt, nreg, hasAtlas);
      }
    }
    c.restore();
  }
  // Kachelkanten der flachen Tiles: treffen zwei Varianten desselben Bioms aufeinander (N/O/S/W),
  // zieht die hoehere Variante die niedrigere zur Haelfte (zackige Kante) in ihre Kachelmitte.
  // Ergebnis ist ein 50/50-Uebergang statt einer harten Kachellinie. Typwechsel macht paintTerrainTransitions.
  // Grosse Flecken statt Kachelmuster: ein 3x3-Block teilt eine Variante. Die Kante
  // zwischen zwei Bloecken wird mit paintPlainSeams zackig zur Haelfte gemischt,
  // darum ist kein Schachbrett und keine Blockkante sichtbar.
  const GROUND_BLOCK = 3;
  function plainVariantAt(x, y) {
    const bx = Math.floor(x / GROUND_BLOCK), by = Math.floor(y / GROUND_BLOCK);
    return Math.floor(W.h(bx, by, 804) * 12) % 3;
  }
  R.plainVariantAt = plainVariantAt;
  function paintPlainSeams(c, x, y, px, py, u, type, pv, region) {
    if (!IMG_DRAW_OK || !R.plainTiles || !artLoaded(ART.plain) || (type !== T.GRASS && type !== T.FOREST)) return;
    const sz = Math.ceil(u + 1), dirs = DIRS;
    // Gleicher Farbfilter wie die Grundkachel, sonst sind die Nahtstuecke dunkler.
    for (let d = 0; d < 4; d++) {
      const nx = x + dirs[d][0], ny = y + dirs[d][1];
      if (W.t(nx, ny) !== type) continue;
      const nv = plainVariantAt(nx, ny);
      if (nv === pv || pv < nv) continue; // nur eine Seite mischt, sonst doppelt
      c.save();
      // Dieselbe weltfeste Zackenkante wie die Material- und Regionsbaender.
      edgePath(c, Math.round(px), Math.round(py), sz, d, x, y);
      c.imageSmoothingEnabled = false; if (IMG_DRAW_OK) c.filter = 'none';
      c.drawImage(ART.plain, (type * 3 + nv) * 64, 0, 64, 64, Math.round(px), Math.round(py), sz, sz);
      c.restore();
    }
  }
  // Weg-Kurven: äußere Ecken werden mit Nachbarboden rund geschnitten, innere Kurven mit Weg aufgefüllt.
  // shortcut: nur Viertelkreise (Radius .5 Kachel), keine eigenen Kurven-Tiles; reicht für 45°/90°-Wege.
  function roundPathCorners(c, x, y, px, py, u, region) {
    const r = u * .5, isP = t => t === T.PATH || t === T.BRIDGE;
    for (let sx = -1; sx <= 1; sx += 2) for (let sy = -1; sy <= 1; sy += 2) {
      const a = W.t(x + sx, y), b = W.t(x, y + sy), d = W.t(x + sx, y + sy);
      const cx = sx < 0 ? px + r : px + u - r, cy = sy < 0 ? py + r : py + u - r;
      const cxp = sx < 0 ? px : px + u - r, cyp = sy < 0 ? py : py + u - r;
      if (isP(a) && isP(b) && !isP(d)) { // Innenkurve: Viertelkreis Weg in die Ecke
        c.save(); c.beginPath(); c.rect(cxp, cyp, r, r); c.clip();
        c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
        drawTileSprite(c, T.PATH, px, py, u, 0, region); c.restore();
        continue;
      }
      if (isP(a) || isP(b) || a !== b) continue; // Außenkurve nur auf gleichartigem Boden
      c.save(); c.beginPath(); c.rect(cxp, cyp, r, r); c.clip();
      c.beginPath(); c.rect(px - u, py - u, 3 * u, 3 * u); c.moveTo(cx + r, cy); c.arc(cx, cy, r, 0, TAU); c.clip('evenodd');
      drawTileSprite(c, a, px, py, u, 0, region); c.restore();
    }
  }
  // ---------- Terrain ----------
  // Boden unter einer Wegkachel: naechster Nicht-Weg-Nachbar, sonst Gras.
  const UNDER = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  function groundUnder(x, y) {
    for (let i = 0; i < UNDER.length; i++) {
      const t = W.t(x + UNDER[i][0], y + UNDER[i][1]);
      if (t !== T.PATH && t !== T.BRIDGE) return t;
    }
    return T.GRASS;
  }
  // Wege als geschwungenes Band: ein dicker Stroke mit Wegtextur. Die Kante folgt der Kurve,
  // nicht der Kacheltreppe; runde Enden/Joints halten Kurven weich.
  let roadCv = null;
  function roadPattern(c, u, ox, oy) {
    if (!PATTERN_OK) return null;    // Engine malt Patterns nicht: dann nur die flaechige Basis
    const S = Math.ceil(u + 1);
    if (!roadCv) roadCv = document.createElement('canvas');
    if (roadCv.width !== S) { roadCv.width = roadCv.height = S; }
    const g = roadCv.getContext('2d');
    g.clearRect(0, 0, S, S);
    // neunmal kacheln, damit die Pattern-Flaeche lueckenlos gefuellt ist (Versatz = Weltausrichtung)
    const sx = ((ox % S) + S) % S, sy = ((oy % S) + S) % S;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) drawTileSprite(g, T.PATH, sx + i * S, sy + j * S, u, 0, 0);
    return c.createPattern(roadCv, 'repeat');
  }
  const roadBoxes = [];
  // W.roads besteht aus vielen Segmenten; benachbarte Segmente treffen sich punktgenau.
  // Getrennt gestrichen entstehen an flachen Kreuzungen zwei Baender mit Grasnaht
  // dazwischen. Darum hier zu durchgehenden Zuegen verketten: ein Stroke, ein Rand.
  let roadChainCache = null, roadChainSource = null;
  function roadChains() {
    const src = W.roads;
    if (!src || !src.length) return src;
    if (roadChainSource === src && roadChainCache) return roadChainCache;
    const key = p => Math.round(p[0] * 4) + ',' + Math.round(p[1] * 4);
    const used = new Array(src.length).fill(false), byStart = new Map(), byEnd = new Map();
    for (let i = 0; i < src.length; i++) {
      const p = src[i];
      if (p.length < 2) continue;
      if (!byStart.has(key(p[0]))) byStart.set(key(p[0]), i);
      if (!byEnd.has(key(p[p.length - 1]))) byEnd.set(key(p[p.length - 1]), i);
    }
    const out = [];
    for (let i = 0; i < src.length; i++) {
      if (used[i] || src[i].length < 2) continue;
      used[i] = true;
      let pts = src[i].slice();
      for (let g = 0; g < 500; g++) { // vorwaerts anhaengen
        const nx = byStart.get(key(pts[pts.length - 1]));
        if (nx === undefined || used[nx]) break;
        used[nx] = true; pts = pts.concat(src[nx].slice(1));
      }
      for (let g = 0; g < 500; g++) { // rueckwaerts voranstellen
        const pv = byEnd.get(key(pts[0]));
        if (pv === undefined || used[pv]) break;
        used[pv] = true; pts = src[pv].slice(0, -1).concat(pts);
      }
      out.push(pts);
    }
    roadBoxes.length = 0;
    roadChainSource = src; roadChainCache = out;
    return out;
  }
  function lineBox(lines, i) {
    if (roadBoxes[i]) return roadBoxes[i];
    const p = lines[i];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of p) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    return (roadBoxes[i] = [x0, y0, x1, y1]);
  }
  // Wege nur andeuten (BOTW-Waldweg): ein sehr schwacher Trampelstreifen plus
  // unregelmaessige Erd-Flicken, zwischen denen das Gras stehen bleibt.
  function drawRoadRibbon(c, x0, x1, y0, y1, ox, oy, u) {
    const lines = roadChains();
    if (!lines || !lines.length) return;
    const pat = roadPattern(c, u, ox, oy);
    if (!pat) return;
    const smp = [], paths = [];
    c.save();
    for (let li = 0; li < lines.length; li++) {
      const pts = lines[li], bb = lineBox(lines, li);
      // Nur Wege im Blick: W.t() baut Chunks, ein Aufruf pro Wegpunkt der ganzen Welt kostet Frames.
      if (bb[2] < x0 - 3 || bb[0] > x1 + 3 || bb[3] < y0 - 3 || bb[1] > y1 + 3) continue;
      let open = false;
      const path = new Path2D();
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const n = Math.max(1, Math.ceil(segLen / .5)), ux = (b[0] - a[0]) / segLen, uy = (b[1] - a[1]) / segLen;
        for (let k = 0; k <= n; k++) {
          const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n;
          if (x < x0 - 3 || x > x1 + 3 || y < y0 - 3 || y > y1 + 3) { open = false; continue; }
          const t = W.t(Math.round(x), Math.round(y));
          if (t === T.BRIDGE || t === T.WATER || t === T.DEEP || t === T.SEA || t === T.LAVA || t === T.ROCK) { open = false; continue; }
          const X = x * u + ox, Y = y * u + oy;
          smp.push({ X, Y, x, y, dx: ux, dy: uy });
          if (open) path.lineTo(X, Y); else { path.moveTo(X, Y); open = true; }
        }
      }
      paths.push(path);
    }
    if (!paths.length) { c.restore(); return; }
    // Weg als deckende braune Linie mit runden Ecken. Jeder Weg ist ein eigenes
    // Path2D und alle Wege werden Lage fuer Lage gestrichen: erst ueberall der
    // Gras-Saum, dann ueberall die braune Erdkante (ohne dunklen Rand).
    // Die Wege laufen als ein Fleck zusammen, statt sich mit Kanten zu kreuzen.
    c.lineCap = 'round'; c.lineJoin = 'round';
    const layer = (col, w, alpha) => {
      c.strokeStyle = col; c.lineWidth = Math.max(1, w * u); c.globalAlpha = alpha;
      for (let i = 0; i < paths.length; i++) c.stroke(paths[i]);
    };
    layer('rgba(150,164,96,1)', 3.0, .1);   // weicher Gras-Saum
    layer('rgba(150,164,96,1)', 2.4, .16);
    layer('#6b5138', 1.9, 1);               // braune Basis
    layer(pat, 1.9, .5);                    // Erdtextur darauf, etwas zurueckgenommen
    c.globalAlpha = 1;
    c.restore();
    roadDetails(c, smp, u, pat);
  }
  // Auf dem Weg: helle Erd-Flecken, Grasbueschel, Blumen und kleine Steine.
  function grassTuft(c, x, y, u, h) {
    c.strokeStyle = 'rgba(' + (92 + (h * 46 | 0)) + ',' + (128 + (h * 46 | 0)) + ',62,.95)';
    c.lineWidth = Math.max(1, u * .05);
    c.beginPath();
    for (let k = 0; k < 3; k++) {
      const bx = x + (k - 1) * u * .07, a = h * 6.28 + k * .9;
      c.moveTo(bx, y);
      c.lineTo(bx + Math.cos(a) * u * .08, y - u * (.16 + k * .04));
    }
    c.stroke();
  }
  function roadDetails(c, smp, u, pat) {
    if (!smp.length) return;
    c.save(); c.imageSmoothingEnabled = false;
    for (let i = 0; i < smp.length; i++) {
      const s = smp[i], nx = -s.dy, ny = s.dx, ang = Math.atan2(s.dy, s.dx);
      const gx = Math.floor(s.x * 2), gy = Math.floor(s.y * 2);
      const h = W.h(gx, gy, 811), h2 = W.h(gx, gy, 812), h3 = W.h(gx, gy, 813);
      // helle und dunkle Erd-Flecken, damit die Flaeche nicht flach wirkt
      if (h < .55) {
        const o = (h2 - .5) * .7 * u;
        c.globalAlpha = .22;
        c.fillStyle = h3 > .5 ? 'rgba(186,156,112,1)' : 'rgba(96,74,50,1)';
        c.beginPath();
        c.ellipse(s.X + nx * o, s.Y + ny * o, u * (.12 + h2 * .16), u * (.09 + h3 * .08), ang, 0, TAU);
        c.fill();
      }
      // Grasbueschel mitten auf dem Weg und an den Raendern (bricht die gerade Kante)
      if (h2 > .62 && h3 < .86) grassTuft(c, s.X + nx * (h - .5) * 1.2 * u, s.Y + ny * (h - .5) * 1.4 * u, u, h3);
      if (h2 < .30) grassTuft(c, s.X + nx * (.5 - h) * 1.3 * u, s.Y + ny * (.5 - h) * 1.5 * u, u, h);
      // Blumen
      if (h3 > .90) {
        const o = (h2 - .5) * 1.1 * u, id = h < .34 ? 'deco_flower_pink' : h < .67 ? 'deco_flower_yellow' : 'deco_flower_small';
        c.globalAlpha = 1;
        R.drawSprite(c, id, s.X + nx * o, s.Y + ny * o + u * .1, .45 + h2 * .2, u);
      }
      // kleine Steine
      if (h > .93) {
        const o = (h2 - .5) * 1.0 * u, sx = s.X + nx * o, sy = s.Y + ny * o;
        c.globalAlpha = 1;
        if (!R.drawSprite(c, h2 < .5 ? 'deco_rock_a' : 'deco_rock_b', sx, sy + u * .35, .32 + h3 * .22, u)) {
          c.fillStyle = 'rgba(112,104,94,1)';
          c.beginPath(); c.ellipse(sx, sy, u * .17, u * .11, 0, 0, TAU); c.fill();
        }
      }
      // Kiesel
      if (h3 > .86 && h3 < .9) {
        const o = (h - .5) * 1.3 * u;
        c.globalAlpha = .9;
        c.fillStyle = 'rgba(70,58,42,1)';
        c.fillRect(Math.round(s.X + nx * o), Math.round(s.Y + ny * o), Math.max(2, Math.round(u * .09)), Math.max(2, Math.round(u * .07)));
      }
    }
    c.restore();
  }
  function drawTerrain(c, x0, x1, y0, y1, ox, oy, u, time) {
    if (SW.Visual && SW.Visual.isPixel() && artLoaded(ART.tiles) && PATTERN_OK && IMG_DRAW_OK) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const type = W.t(x, y), region = tileRegion(x, y);
        // Wegkacheln zeigen den Boden darunter; die sichtbare Wegflaeche kommt als geschwungenes Band (drawRoadRibbon).
        const dt = type === T.PATH ? groundUnder(x, y) : type;
        // Ruhige Basis je Region, Variation nur in grossen Flecken (kein Kachel-Schachbrett).
        let variant = (dt === T.GRASS || dt === T.FOREST) ? plainVariantAt(x, y) : 0;
        // Fels: Mitte = Pflasterkachel (0/2 gespiegelt), Rand = Felskante (1). shortcut: Zelle-Zuordnung nach Sheet ungeprüft.
        if (dt === T.ROCK) {
          const edge = W.t(x - 1, y) !== type || W.t(x + 1, y) !== type || W.t(x, y - 1) !== type || W.t(x, y + 1) !== type;
          const flip = 3 * Math.floor(W.h(x, y, 9) * 4); // Spiegelung 0-3: bricht das Raster auf
          variant = (edge ? 1 : 0) + flip;
        }
        // Im flaechigen Modus keine Mix-Boden-Sprites: die tragen die gebackenen Blumen wieder ein.
        const gid = !R.plainTiles && SW.Mix && SW.Mix.ground(dt, region, x, y), gim = gid && R.spriteImg(gid);
        if (gim) { c.save(); c.imageSmoothingEnabled = false; if (IMG_DRAW_OK) c.filter = REGION_TILE_FILTERS[region] || 'brightness(1.14) saturate(1.08)'; R.blit(c, gid, gim, Math.round(x * u + ox), Math.round(y * u + oy), Math.ceil(u + 1), Math.ceil(u + 1)); c.restore(); }
        else drawTileSprite(c, dt, x * u + ox, y * u + oy, u, variant, region);
        paintPlainSeams(c, x, y, x * u + ox, y * u + oy, u, dt, variant % 3, region);
        drawBiomeOverlay(c, W.regionAt(x, y), x * u + ox, y * u + oy, u, 0);
        drawWaterCliffDetail(c, x, y, x * u + ox, y * u + oy, u, variant % 4);
      }
      paintTerrainTransitions(c, x0, x1, y0, y1, ox, oy, u);
      drawRoadRibbon(c, x0, x1, y0, y1, ox, oy, u);
      return;
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = W.t(x, y), v = W.h(x, y, 3), px = x * u + ox, py = y * u + oy;
      // Lite-Boden: ein Ton je Landart. Vorher hatte jede Kachel eine von acht
      // Helligkeiten - das war das sichtbare Schachbrett. Abwechslung kommt aus Details.
      c.fillStyle = shades[t][4]; c.fillRect(px, py, u + 1, u + 1);
      if (t <= T.BAMBOO || t === T.DIRT) {
        const r = W.h(x, y, 4);
        if (r < .4) {
          c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = Math.max(1, u * .04); c.beginPath();
          c.moveTo(px + r * u * 2, py + u * .6); c.lineTo(px + r * u * 2 - u * .05, py + u * .4);
          c.moveTo(px + u * .6, py + u * .8); c.lineTo(px + u * .65, py + u * .6); c.stroke();
        }
        if (t === T.GRASS && W.h(x, y, 6) < .03) { c.fillStyle = W.h(x, y, 7) < .5 ? '#f2b8c6' : '#f1de7a'; c.beginPath(); c.arc(px + u * .5, py + u * .5, u * .06, 0, TAU); c.fill(); }
      } else if (t === T.WATER || t === T.DEEP || t === T.LAVA) {
        if (W.h(x, y, 7) < .3) {
          c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = Math.max(1, u * .05); c.beginPath();
          const s = Math.sin(time * 1.4 + v * 6) * u * .12;
          c.moveTo(px + u * .2 + s, py + u * .5); c.lineTo(px + u * .6 + s, py + u * .5); c.stroke();
        }
      } else if (t === T.ROCK) {
        if (W.t(x, y + 1) !== T.ROCK) { c.fillStyle = 'rgba(20,20,30,.38)'; c.fillRect(px, py + u * .62, u + 1, u * .38 + 1); }
        else if (W.h(x, y, 5) < .3) { c.fillStyle = 'rgba(255,255,255,.09)'; c.fillRect(px + u * .15, py + u * .2, u * .4, u * .12); }
        // Berg-Details: Licht links/oben, Schatten rechts, Risse
        if (W.t(x - 1, y) !== T.ROCK) { c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(px, py, u * .14, u + 1); }
        if (W.t(x + 1, y) !== T.ROCK) { c.fillStyle = 'rgba(20,20,30,.28)'; c.fillRect(px + u * .86, py, u * .14 + 1, u + 1); }
        if (W.t(x, y - 1) !== T.ROCK) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(px, py, u + 1, u * .12); }
        if (W.h(x, y, 6) > .82) { c.strokeStyle = 'rgba(30,30,40,.4)'; c.lineWidth = Math.max(1, u * .05); c.beginPath(); c.moveTo(px + u * .3, py + u * .15); c.lineTo(px + u * .5, py + u * .5); c.lineTo(px + u * .4, py + u * .85); c.stroke(); }
      } else if (t === T.STAIR) {
        c.strokeStyle = 'rgba(40,36,30,.5)'; c.lineWidth = Math.max(1, u * .05); c.beginPath();
        for (let i = 1; i < 4; i++) { c.moveTo(px, py + u * i / 4); c.lineTo(px + u, py + u * i / 4); } c.stroke();
      } else if (t === T.WALL) {
        c.strokeStyle = 'rgba(50,35,25,.5)'; c.lineWidth = Math.max(1, u * .04); c.beginPath();
        c.moveTo(px, py + u * .5); c.lineTo(px + u, py + u * .5); c.moveTo(px + u * (y & 1 ? .3 : .7), py); c.lineTo(px + u * (y & 1 ? .3 : .7), py + u * .5); c.stroke();
        if (W.t(x, y + 1) !== T.WALL) { c.fillStyle = 'rgba(20,14,10,.4)'; c.fillRect(px, py + u * .62, u + 1, u * .38 + 1); }
      } else if (t === T.BRIDGE) {
        c.strokeStyle = 'rgba(40,25,10,.55)'; c.lineWidth = Math.max(1, u * .05); c.beginPath();
        for (let i = 1; i < 4; i++) { c.moveTo(px, py + u * i / 4); c.lineTo(px + u, py + u * i / 4); } c.stroke();
      } else if (t === T.STONE || t === T.CAVE) {
        // Nur die Aussenkante der Flaeche, nicht jede Kachel (sonst sichtbares Gitter).
        c.fillStyle = 'rgba(0,0,0,.22)';
        if (W.t(x, y + 1) !== t) c.fillRect(px, py + u, u + 1, 1);
        if (W.t(x + 1, y) !== t) c.fillRect(px + u, py, 1, u + 1);
      } else if (t === T.PATH && W.h(x, y, 4) < .25) {
        c.fillStyle = 'rgba(90,70,40,.35)'; c.beginPath(); c.arc(px + u * W.h(x, y, 8), py + u * .6, u * .05, 0, TAU); c.fill();
      }
    }
    paintTerrainTransitions(c, x0, x1, y0, y1, ox, oy, u);
  }

  // ---------- Objekte ----------
  function tree(c, bx, by, u, v, sn, pk, time, tx, ty) {
    const sc = pk ? SPRITE_SCALE.pine : SPRITE_SCALE.tree;
    if (SW.Visual && SW.Visual.isPixel() && SW.Mix) { // Prozent-Mix pro Region; Hoehe aus der Groessentabelle
      const id = SW.Mix.tree(W.regionAt(tx, ty), tx, ty, sn), im = id && R.spriteImg(id);
      if (im) { const e = SPR.man.sprites[id], h2 = u * sc.h * (.94 + v * .12), w2 = h2 * e.w / e.h; shadow(c, bx + u * .15, by, u * .34, u * .1); c.save(); c.imageSmoothingEnabled = false; R.blit(c, id, im, Math.round(bx - w2 / 2), Math.round(by - h2), Math.ceil(w2), Math.ceil(h2)); c.restore(); return; }
    }
    if (SW.Visual && SW.Visual.isPixel() && drawPropSprite(c, pk ? 0 : 1, bx, by, u, sc.w, sc.h)) return;
    // Lite-/Ersatzzeichnung: gleiche Zielhoehe wie die Sprites aus der Tabelle (max. sc.h).
    const s = (.62 + v * .33) * (sc.h / 1.95), maple = v > .9, wind = Math.sin(time * .92 + bx * .013 + by * .009) * u * .045;
    shadow(c, bx + u * .18, by, u * .42 * s, u * .14 * s);
    c.fillStyle = '#4a3424'; c.fillRect(bx - u * .07 * s, by - u * .45 * s, u * .14 * s, u * .45 * s);
    const g = sn ? ['#3f5f58', '#6a8c86', '#e4eef2'] : pk ? ['#b8607e', '#e48eaa', '#f8c8d8'] : maple ? ['#8f3a2a', '#b04a2c', '#d0653a'] : ['#2f6b3a', '#3a8244', '#4b9a52'];
    for (let i = 0; i < 3; i++) {
      const w = (.62 - i * .14) * u * s, top = by - u * (1.05 + i * .5) * s, bot = by - u * (.35 + i * .5) * s, lean = wind * (.45 + i * .28);
      c.fillStyle = g[i]; c.beginPath(); c.moveTo(bx + lean, top); c.lineTo(bx + w + lean * .55, bot); c.lineTo(bx - w + lean * .55, bot); c.closePath(); c.fill();
    }
  }
  function bamboo(c, bx, by, u, v, time) {
    if (SW.Visual && SW.Visual.isPixel() && drawPropSprite(c, 6, bx, by, u, SPRITE_SCALE.bamboo.w, SPRITE_SCALE.bamboo.h)) return;
    shadow(c, bx + u * .15, by, u * .35, u * .1);
    for (let i = 0; i < 3; i++) {
      const f = (v * 7 + i * .37) % 1, ox = (i - 1) * .22 * u + (v - .5) * .1 * u, hg = SPRITE_SCALE.bamboo.h * (.78 + f * .22) * u, lean = (i - 1) * .04 * u, sway = Math.sin(time * 1.18 + v * 9 + i * 1.7) * u * .07;
      c.strokeStyle = i === 1 ? '#6fae4b' : '#5f9b43'; c.lineWidth = Math.max(2, u * .09); c.beginPath(); c.moveTo(bx + ox, by); c.lineTo(bx + ox + lean + sway, by - hg); c.stroke();
      c.strokeStyle = '#3f6f2c'; c.lineWidth = Math.max(1, u * .03); c.beginPath();
      for (let k = 1; k * .55 * u < hg; k++) { const ratio = k * .55 * u / hg, yy = by - k * .55 * u, xx = bx + ox + (lean + sway) * ratio; c.moveTo(xx - u * .06, yy); c.lineTo(xx + u * .06, yy); } c.stroke();
      c.fillStyle = '#8cc75a'; c.beginPath(); c.ellipse(bx + ox + lean + sway + u * .14, by - hg + u * .1, u * .2, u * .06, -.5, 0, TAU); c.ellipse(bx + ox + lean + sway - u * .14, by - hg + u * .3, u * .2, u * .06, .5, 0, TAU); c.fill();
    }
  }
  function boulder(c, bx, by, u, v) {
    if (SW.Visual && SW.Visual.isPixel() && drawPropSprite(c, 7, bx, by, u, SPRITE_SCALE.boulder.w, SPRITE_SCALE.boulder.h)) return;
    const s = (.8 + v * .5) * u; shadow(c, bx + u * .15, by, u * .45 * (s / u), u * .13);
    c.fillStyle = '#6f737b'; poly(c, [[-.42,0],[-.5,-.35],[-.2,-.7],[.25,-.72],[.5,-.38],[.42,0]], bx, by, s);
    c.fillStyle = '#9a9ea6'; poly(c, [[-.2,-.7],[.25,-.72],[.1,-.4],[-.3,-.35]], bx, by, s);
  }
  function pillar(c, bx, by, u, v) {
    if (SW.Visual && SW.Visual.isPixel() && drawPropSprite(c, 5, bx, by, u, SPRITE_SCALE.pillar.w, SPRITE_SCALE.pillar.h)) return;
    const hg = (.9 + v * .6) * u; shadow(c, bx + u * .15, by, u * .3, u * .1);
    c.fillStyle = '#8f8a7e'; c.fillRect(bx - u * .22, by - hg, u * .44, hg);
    c.fillStyle = '#6d695f'; c.fillRect(bx + u * .05, by - hg, u * .17, hg);
    c.fillStyle = '#a9a496'; poly(c, [[-.22,0],[-.22,0],[-.1,-.12],[.05,0],[.22,-.1],[.22,0]], bx, by - hg, u);
  }

  // ---------- Strukturen ----------
  const PALS = {
    cave: ['#6b665e', '#4a463f', '#2c2a26'], house: ['#d9c9a6', '#3c4c5e', '#5a3b2a'], hall: ['#bfa57a', '#7a2e2a', '#4a2a1e'],
    hut: ['#8a6b46', '#a58b4a', '#4a3220'], tower: ['#6b4a30', '#454a58', '#3a2818'], shrine: ['#efe6d0', '#2f3340', '#b5352b']
  };
  function building(c, s, sx, sy, u) {
    const P = PALS[s.type], w = s.w * u, hh = s.h * u, bot = sy + hh;
    // Einheitliche Gebaeudehoehe (Fuss bis First) aus der zentralen Skalentabelle.
    const totalH = Math.max(hh * .9, building2dTiles(s.type) * u);
    const wallH = Math.min(totalH * .48, Math.max(s.h * .42, 1.5) * u);
    if (s.type === 'cave') { // Höhle: Tür-Sprite im Pixel-Modus, sonst Felshügel mit dunklem Eingang
      if (SW.Visual && SW.Visual.isPixel() && R.drawSprite(c, 'prop_cave_door', sx + w / 2, bot, Math.min(s.w * .9, s.h * 1.18), u)) return;
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(sx + u * .3, bot - u * .15, w, u * .35);
      c.fillStyle = P[0]; c.beginPath(); c.moveTo(sx, bot); c.quadraticCurveTo(sx + w / 2, bot - hh * 1.5, sx + w, bot); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,.7)'; c.beginPath(); c.moveTo(sx + w / 2 - u * .6, bot); c.lineTo(sx + w / 2 - u * .6, bot - u * 1.1); c.quadraticCurveTo(sx + w / 2, bot - u * 1.8, sx + w / 2 + u * .6, bot - u * 1.1); c.lineTo(sx + w / 2 + u * .6, bot); c.closePath(); c.fill();
      return;
    }
    if (SW.Visual && SW.Visual.isPixel() && SW.Mix && (s.type === 'house' || s.type === 'hut')) {
      const sid = SW.Mix.house(s, W.regionAt(s.x, s.y)), sim = sid && R.spriteImg(sid);
      if (sim) { const e = SPR.man.sprites[sid], w2 = Math.min(w * 1.1, hh * 1.25 * e.w / e.h), h2 = w2 * e.h / e.w; c.save(); c.imageSmoothingEnabled = false; R.blit(c, sid, sim, Math.round(sx + w / 2 - w2 / 2), Math.round(bot - h2), Math.ceil(w2), Math.ceil(h2)); c.restore(); return; }
    }
    if (SW.Visual && SW.Visual.isPixel()) {
      const id = s.type === 'shrine' ? 4 : s.type === 'hut' ? 9 : 8;
      const width = Math.min(s.w * .9, s.h * 1.18), height = Math.max(Math.min(s.h * .94, s.w * .9), building2dTiles(s.type) * .86);
      if (drawPropSprite(c, id, sx + w / 2, bot, u, width, height)) return;
    }
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(sx + u * .3, bot - u * .15, w, u * .35);
    c.fillStyle = P[0]; c.fillRect(sx + u * .1, bot - wallH, w - u * .2, wallH);
    c.fillStyle = P[2];
    for (let i = 0; i <= s.w; i++) if (i === 0 || i === s.w || s.type !== 'tower') c.fillRect(sx + u * .1 + (w - u * .2) * i / s.w - u * .04, bot - wallH, u * .08, wallH);
    c.fillRect(sx + w / 2 - u * .3, bot - wallH * .75, u * .6, wallH * .75);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(sx + w / 2 - u * .24, bot - wallH * .7, u * .48, wallH * .7);
    const eave = bot - wallH + u * .12, ridge = bot - totalH, ins = Math.min(w * .22, u * 1.2);
    c.fillStyle = P[1]; c.beginPath(); c.moveTo(sx - u * .3, eave); c.lineTo(sx + w + u * .3, eave); c.lineTo(sx + w - ins, ridge); c.lineTo(sx + ins, ridge); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(sx + ins, ridge); c.lineTo(sx + w - ins, ridge); c.lineTo(sx + w - ins - u * .1, ridge + (eave - ridge) * .35); c.lineTo(sx + ins + u * .1, ridge + (eave - ridge) * .35); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = Math.max(1, u * .04); c.beginPath();
    for (let i = 1; i < 4; i++) { const yy = ridge + (eave - ridge) * i / 4, k = i / 4; c.moveTo(sx + ins - (ins + u * .3) * k, yy); c.lineTo(sx + w - ins + (ins + u * .3) * k, yy); } c.stroke();
    if (s.dmg) { // beschädigtes Dorfhaus (5c): Loch im Dach, Trümmer
      const mx = sx + w * .62, my = ridge + (eave - ridge) * .55;
      c.fillStyle = 'rgba(20,12,8,.85)'; c.beginPath(); c.moveTo(mx - u * .55, my - u * .25); c.lineTo(mx + u * .2, my - u * .4); c.lineTo(mx + u * .6, my + u * .1); c.lineTo(mx - u * .1, my + u * .35); c.closePath(); c.fill();
      c.fillStyle = '#5a3b2a'; c.fillRect(mx - u * .4, my - u * .1, u * .7, u * .07);
      c.fillStyle = '#6a4a2c'; c.fillRect(sx + u * .2, bot - u * .12, u * .7, u * .1); c.fillRect(sx + w - u * 1.1, bot - u * .2, u * .6, u * .09);
    }
    if (s.type === 'shrine') {
      c.fillStyle = P[2];
      for (let i = 0; i <= s.w; i += 2) c.fillRect(sx + u * .1 + (w - u * .2) * i / s.w - u * .1, bot - wallH, u * .2, wallH);
    }
  }
  function tent(c, s, sx, sy, u) {
    const w = s.w * u, bot = sy + s.h * u;
    shadow(c, sx + w / 2 + u * .3, bot, w * .5, u * .25);
    c.fillStyle = s.v < .5 ? '#a9442f' : '#c8b88a'; c.beginPath(); c.moveTo(sx, bot); c.lineTo(sx + w, bot); c.lineTo(sx + w / 2, bot - u * 2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(sx + w / 2, bot - u * 2); c.lineTo(sx + w, bot); c.lineTo(sx + w / 2, bot); c.closePath(); c.fill();
    c.fillStyle = '#2a1e16'; c.beginPath(); c.moveTo(sx + w / 2 - u * .35, bot); c.lineTo(sx + w / 2 + u * .35, bot); c.lineTo(sx + w / 2, bot - u * .9); c.closePath(); c.fill();
  }
  function palisade(c, s, sx, sy, u) {
    const horiz = s.w >= s.h, n = (horiz ? s.w : s.h) * 2;
    for (let i = 0; i < n; i++) {
      const x = horiz ? sx + i * u * .5 : sx + u * .3, yb = horiz ? sy + u * .9 : sy + (i + 1) * u * .5;
      c.fillStyle = i % 2 ? '#6a4a2c' : '#7a5632'; c.fillRect(x, yb - u * 1.7, u * .4, u * 1.7);
      c.beginPath(); c.moveTo(x, yb - u * 1.7); c.lineTo(x + u * .2, yb - u * 2.0); c.lineTo(x + u * .4, yb - u * 1.7); c.fill();
    }
  }
  function toriiPost(c, s, sx, sy, u) { shadow(c, sx + u * .6, sy + u, u * .4, u * .12); c.fillStyle = '#b5352b'; c.fillRect(sx + u * .25, sy + u - u * 2.9, u * .5, u * 2.9); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(sx + u * .55, sy + u - u * 2.9, u * .2, u * 2.9); }
  function lintel(c, s, sx, sy, u) {
    const w = s.w * u, y = sy + u - u * 2.85;
    c.fillStyle = '#b5352b'; c.fillRect(sx + u * .25, y + u * .5, w - u * .5, u * .22);
    c.fillStyle = '#1e1b22'; c.beginPath(); c.moveTo(sx - u * .3, y + u * .1); c.lineTo(sx + u * .2, y - u * .1); c.lineTo(sx + w - u * .2, y - u * .1); c.lineTo(sx + w + u * .3, y + u * .1); c.lineTo(sx + w + u * .2, y + u * .4); c.lineTo(sx - u * .2, y + u * .4); c.closePath(); c.fill();
  }
  function ruinwall(c, s, sx, sy, u) { const hg = (.35 + s.v * .6) * u; shadow(c, sx + u * .6, sy + u, u * .5, u * .12); c.fillStyle = '#8a857a'; c.fillRect(sx + u * .05, sy + u - hg, u * .9, hg); c.fillStyle = '#6d695f'; c.fillRect(sx + u * .05, sy + u - hg * .3, u * .9, hg * .3); c.fillStyle = '#a39e92'; c.fillRect(sx + u * .05, sy + u - hg, u * .9, u * .1); }
  function ruinhouse(c, s, sx, sy, u) {
    const w = s.w * u, hh = s.h * u; c.strokeStyle = '#7d786d'; c.lineWidth = u * .35; c.lineCap = 'butt';
    c.beginPath(); c.moveTo(sx, sy + hh); c.lineTo(sx, sy + hh * .3); c.moveTo(sx, sy + hh); c.lineTo(sx + w * .55, sy + hh); c.moveTo(sx + w, sy + hh); c.lineTo(sx + w, sy + hh * .6); c.moveTo(sx + w * .15, sy + hh * .1); c.lineTo(sx + w * .6, sy + hh * .1); c.stroke();
    c.fillStyle = 'rgba(70,65,60,.35)'; c.fillRect(sx + u * .3, sy + u * .6, w - u * .6, hh - u * 1.0);
  }
  function cage(c, s, sx, sy, u) {
    const w = s.w * u, hh = s.h * u; shadow(c, sx + w / 2 + u * .2, sy + hh, w * .5, u * .2);
    c.fillStyle = 'rgba(30,20,10,.45)'; c.fillRect(sx, sy + hh - u * 1.4, w, u * 1.4);
    c.strokeStyle = '#6a4a2c'; c.lineWidth = u * .08; c.beginPath();
    for (let i = 0; i <= 6; i++) { const x = sx + w * i / 6; c.moveTo(x, sy + hh - u * 1.4); c.lineTo(x, sy + hh); } c.stroke();
    c.fillStyle = '#6a4a2c'; c.fillRect(sx - u * .05, sy + hh - u * 1.5, w + u * .1, u * .15);
  }
  function fence(c, s, sx, sy, u) {
    const x = sx, y = sy - u * .55, w = s.w * u;
    c.fillStyle = '#4a2e1d'; c.fillRect(x, y, w, u * .16);
    c.fillStyle = '#8b6038'; c.fillRect(x, y - u * .28, w, u * .12);
    for (let i = 0; i <= s.w; i += 2) {
      c.fillStyle = '#684329'; c.fillRect(x + i * u - u * .07, y - u * .38, u * .14, u * .65);
      c.fillStyle = '#a87949'; c.fillRect(x + i * u - u * .04, y - u * .36, u * .05, u * .58);
    }
  }
  function dummy(c, s, sx, sy, u) { // Trainingspuppe
    if (SW.Visual && SW.Visual.isPixel() && R.drawSprite(c, 'deco_training_dummy', sx + u / 2, sy + u * .9, 1.05, u)) return;
    const x = sx + u / 2 + (s.fl > 0 ? Math.sin(s.fl * 60) * u * .06 : 0), b = sy + u * .9;
    shadow(c, x, b, u * .4, u * .1);
    c.fillStyle = '#6a4a2c'; c.fillRect(x - u * .07, b - u * 1.5, u * .14, u * 1.5); c.fillRect(x - u * .4, b - u * 1.15, u * .8, u * .12);
    c.fillStyle = s.fl > 0 ? '#f2dd9a' : '#c8b070'; c.fillRect(x - u * .24, b - u * 1.3, u * .48, u * .75);
    c.beginPath(); c.arc(x, b - u * 1.55, u * .2, 0, 6.3); c.fill();
    c.fillStyle = '#a9442f'; c.fillRect(x - u * .24, b - u * .85, u * .48, u * .1);
  }
  function roomItem(c, item, s, sx, sy, u) {
    const x = sx + item.x * u, y = sy + item.y * u, w = item.w * u, h = item.h * u;
    const wood = s.v > .5 ? '#68452b' : '#795132', light = '#b58a54', dark = '#3b281d';
    const rect = (color, rx, ry, rw, rh) => { c.fillStyle = color; c.fillRect(Math.round(rx), Math.round(ry), Math.max(1, Math.round(rw)), Math.max(1, Math.round(rh))); };
    const line = (color, x1, y1, x2, y2, width) => { c.strokeStyle = color; c.lineWidth = Math.max(1, width); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    switch (item.kind) {
      case 'rug': case 'runner':
        rect('#4a3028',x,y,w,h); rect(s.v>.5?'#9b5540':'#a47b42',x+u*.06,y+u*.06,w-u*.12,h-u*.12);
        rect('#d3b47a',x+u*.14,y+u*.14,w-u*.28,Math.max(2,u*.045));
        rect('#d3b47a',x+u*.14,y+h-u*.19,w-u*.28,Math.max(2,u*.045));
        for(let i=1;i<5;i++) rect('#704333',x+w*i/5,y+h*.28,Math.max(1,u*.035),h*.44);
        break;
      case 'painting': case 'scroll':
        rect(dark,x,y,w,h); rect('#c49a5e',x+u*.055,y+u*.055,w-u*.11,h-u*.11);
        rect(s.v>.5?'#8f5b50':'#57725c',x+u*.12,y+u*.12,w-u*.24,h-u*.24);
        if(item.kind==='scroll'){
          line('#e1c98b',x+w*.48,y+h*.23,x+w*.48,y+h*.76,Math.max(1,u*.035));
          line('#e1c98b',x+w*.36,y+h*.42,x+w*.61,y+h*.42,Math.max(1,u*.035));
        } else {
          rect('#e3d29c',x+w*.2,y+h*.2,w*.6,h*.08);
          line('#273f36',x+w*.28,y+h*.74,x+w*.5,y+h*.35,Math.max(1,u*.05));
          line('#273f36',x+w*.5,y+h*.35,x+w*.73,y+h*.74,Math.max(1,u*.05));
          rect('#d6b66f',x+w*.43,y+h*.58,w*.14,h*.12);
        }
        break;
      case 'window':
        rect(dark,x,y,w,h); rect('#6b8c91',x+u*.07,y+u*.06,w-u*.14,h-u*.12);
        rect('#c7a36d',x+w*.46,y+u*.06,Math.max(2,u*.07),h-u*.12);
        rect('#c7a36d',x+u*.07,y+h*.46,w-u*.14,Math.max(2,u*.07));
        break;
      case 'lantern':
        line(dark,x+w*.5,y,x+w*.5,y+u*.18,Math.max(1,u*.04));
        rect('#6a482b',x+w*.18,y+u*.17,w*.64,h*.13);
        rect('#d8a34d',x+w*.25,y+u*.3,w*.5,h*.45);
        rect('#f7d58b',x+w*.38,y+u*.34,w*.24,h*.35);
        rect('#6a482b',x+w*.18,y+h-u*.18,w*.64,u*.12);
        break;
      case 'bed': case 'bedroll':
        rect(dark,x+u*.04,y+h-u*.22,w-u*.08,u*.18);
        rect(wood,x,y+h-u*.34,w,u*.18); rect(s.v>.5?'#6c7180':'#8c9a9b',x+u*.06,y+u*.12,w-u*.12,h-u*.42);
        rect('#e4d7b8',x+u*.1,y+u*.13,w*.34,Math.max(2,h*.2));
        rect(s.v>.5?'#a34d43':'#4b647b',x+w*.42,y+h*.48,w*.52,h*.22);
        line(light,x+u*.04,y+h-u*.35,x+w-u*.04,y+h-u*.35,Math.max(1,u*.04));
        break;
      case 'table': case 'altar': case 'offering':
        rect(dark,x+u*.12,y+h*.28,w-u*.24,h*.16);
        rect(wood,x+u*.08,y+h*.12,w-u*.16,h*.2);
        rect(light,x+u*.1,y+h*.12,w-u*.2,Math.max(1,h*.045));
        rect(dark,x+u*.18,y+h*.3,u*.1,h*.65); rect(dark,x+w-u*.28,y+h*.3,u*.1,h*.65);
        if(item.kind!=='table'){
          rect('#a94438',x+w*.22,y+h*.08,w*.56,h*.12);
          rect('#e2bd76',x+w*.42,y+h*.02,w*.16,h*.1);
        } else {
          rect('#d9c18f',x+w*.38,y+h*.02,w*.24,h*.1);
          rect('#7b3025',x+w*.46,y-h*.02,w*.08,h*.08);
        }
        break;
      case 'barrel':
        rect(dark,x+w*.12,y+h*.07,w*.76,h*.85);
        rect('#8c623d',x+w*.18,y+h*.1,w*.64,h*.78);
        rect('#b38a54',x+w*.18,y+h*.1,w*.64,Math.max(1,h*.08));
        rect('#593b29',x+w*.18,y+h*.48,w*.64,Math.max(1,h*.07));
        line('#4a3022',x+w*.34,y+h*.15,x+w*.34,y+h*.82,Math.max(1,u*.03));
        line('#4a3022',x+w*.66,y+h*.15,x+w*.66,y+h*.82,Math.max(1,u*.03));
        break;
      case 'cabinet':
        rect(dark,x,y,w,h); rect(wood,x+u*.05,y+u*.05,w-u*.1,h-u*.1);
        rect('#987044',x+u*.11,y+u*.12,w*.35,h*.68); rect('#987044',x+w*.54,y+u*.12,w*.35,h*.68);
        rect('#e2c47d',x+w*.46,y+h*.42,Math.max(2,u*.06),Math.max(2,u*.07));
        rect(light,x+u*.05,y+u*.05,w-u*.1,Math.max(1,u*.05));
        break;
      case 'crate':
        rect(dark,x,y,w,h); rect('#9b7041',x+u*.06,y+u*.06,w-u*.12,h-u*.12);
        line('#503321',x+u*.08,y+u*.08,x+w-u*.08,y+h-u*.08,Math.max(1,u*.07));
        line('#503321',x+w-u*.08,y+u*.08,x+u*.08,y+h-u*.08,Math.max(1,u*.07));
        break;
      case 'pot': case 'incense':
        rect('#49332a',x+w*.22,y+h*.28,w*.56,h*.58);
        rect(item.kind==='incense'?'#9c7650':'#a8583e',x+w*.16,y+h*.24,w*.68,h*.55);
        rect('#d6a86e',x+w*.2,y+h*.22,w*.6,Math.max(1,h*.07));
        rect('#33251f',x+w*.26,y+h*.3,w*.48,h*.1);
        if(item.kind==='incense'){line('#d8d1b4',x+w*.5,y+h*.1,x+w*.5,y+h*.24,Math.max(1,u*.025));}
        break;
      case 'bench':
        rect(dark,x+u*.05,y+h*.72,w-u*.1,h*.18);
        rect(wood,x,y+h*.38,w,h*.24);
        rect(light,x,y+h*.35,w,Math.max(1,h*.05));
        rect(dark,x+u*.1,y+h*.58,u*.1,h*.4); rect(dark,x+w-u*.2,y+h*.58,u*.1,h*.4);
        break;
    }
  }
  // Höhle: unregelmäßiger Felsrand, Kiesboden, Stalaktiten und Kristalllicht statt Holzwand, Dielung und Türblatt.
  function caveRoom(c, s, sx, sy, u) {
    const w = s.w * u, hh = s.h * u, wall = (W.roomWallThickness || .18) * u;
    const fx = sx + wall, fy = sy + wall, fw = Math.max(2, w - wall * 2), fh = Math.max(2, hh - wall * 2);
    const jig = k => u * (.06 + W.h(Math.round(s.x) * 7 + k, Math.round(s.y) * 3 + k, 91) * .34);
    const N = 7, P = [];
    for (let i = 0; i < N; i++) P.push([fx + fw * i / N, fy + jig(i)]);
    for (let i = 0; i < N; i++) P.push([fx + fw - jig(10 + i), fy + fh * i / N]);
    for (let i = N; i > 0; i--) P.push([fx + fw * i / N, fy + fh - jig(20 + i)]);
    for (let i = N; i > 0; i--) P.push([fx + jig(30 + i), fy + fh * i / N]);
    const room = () => { c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
    // Felsmasse außen, begehbarer Boden innen (gleiche Fläche wie beim Haus, damit die Kollision stimmt).
    c.fillStyle = '#2e2a24'; c.fillRect(sx, sy, w, hh);
    c.save(); room(); c.clip();
    c.fillStyle = '#4d473d'; c.fillRect(fx, fy, fw, fh);
    for (let i = 0; i < 46; i++) { // Kiesel und Mulden
      const px = fx + W.h(s.x + i, s.y, 71) * fw, py = fy + W.h(s.x, s.y + i, 72) * fh, r = Math.max(1, u * (.02 + W.h(i, s.x, 73) * .05));
      c.fillStyle = W.h(i, s.y, 74) > .55 ? 'rgba(126,118,102,.34)' : 'rgba(24,21,17,.34)';
      c.beginPath(); c.ellipse(px, py, r, r * .68, 0, 0, TAU); c.fill();
    }
    for (let i = 0; i < 6; i++) { // feuchte Stellen mit Moos
      const px = fx + W.h(s.x, i, 81) * fw, py = fy + W.h(i, s.y, 82) * fh;
      c.fillStyle = 'rgba(84,104,68,.22)'; c.beginPath(); c.ellipse(px, py, u * .34, u * .2, 0, 0, TAU); c.fill();
    }
    c.fillStyle = '#2a2620';
    for (let i = 0; i < 7; i++) { // Stalaktiten an der Decke (oberer Rand)
      const x = fx + fw * (.08 + i * .14), len = u * (.18 + W.h(i, s.x, 92) * .32), wid = u * .055;
      c.beginPath(); c.moveTo(x - wid, fy - u * .04); c.lineTo(x, fy + len); c.lineTo(x + wid, fy - u * .04); c.closePath(); c.fill();
    }
    for (let i = 0; i < 3; i++) { // Kristalllicht in der Wand
      const x = fx + fw * (.22 + i * .28), y = fy + fh * (i === 1 ? .9 : .18), r = u * .34;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(178,120,238,.5)'); g.addColorStop(1, 'rgba(178,120,238,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      c.fillStyle = '#b98cf0'; c.beginPath(); c.moveTo(x, y - u * .07); c.lineTo(x + u * .04, y); c.lineTo(x, y + u * .07); c.lineTo(x - u * .04, y); c.closePath(); c.fill();
    }
    (s.roomItems || []).filter(d => d.kind === 'rug' || d.kind === 'runner').forEach(d => roomItem(c, d, s, sx, sy, u));
    (s.roomItems || []).filter(d => d.kind !== 'rug' && d.kind !== 'runner').forEach(d => roomItem(c, d, s, sx, sy, u));
    c.restore();
    room(); c.strokeStyle = '#211d19'; c.lineWidth = Math.max(1, u * .07); c.stroke(); // Felslippe
    // Durchgang: nur eine Lücke im Fels, kein Türblatt.
    const d0 = s.d0 * u, d1 = (s.d1 + 1) * u, wallY = sy + hh - wall;
    c.fillStyle = '#4d473d'; c.fillRect(sx + d0, wallY - u * .02, d1 - d0, wall + u * .06);
    c.fillStyle = 'rgba(20,17,14,.55)'; c.fillRect(sx + d0, wallY + wall - Math.max(1, u * .05), d1 - d0, Math.max(1, u * .05));
    c.fillStyle = '#26221c'; c.fillRect(sx + d0 - u * .05, wallY - u * .02, u * .05, wall + u * .06); c.fillRect(sx + d1, wallY - u * .02, u * .05, wall + u * .06);
  }
  function interior(c, s, sx, sy, u) { // Innenraum passt exakt zur Hausgrundfläche und zur Kollisionsgeometrie.
    if (s.type === 'cave') { caveRoom(c, s, sx, sy, u); return; }
    const P = PALS[s.type], w = s.w * u, hh = s.h * u, wood = P ? P[2] : '#4a3220';
    // Steinhaeuser, Schreine, Hallen und Hoehlen bekommen Steinboeden statt Holzdielen.
    const stone = s.type === 'cave' || s.type === 'shrine' || s.type === 'hall' || s.type === 'tower';
    const wallCol = stone ? (s.type === 'cave' ? '#3b3731' : '#494338') : wood;
    const floorCol = s.type === 'cave' ? '#55514a' : s.type === 'shrine' ? '#6d675b' : stone ? '#6f6a5e' : '#806348';
    const wall = (W.roomWallThickness || .18) * u, floorX = sx + wall, floorY = sy + wall;
    const floorW = Math.max(1, w - wall * 2), floorH = Math.max(1, hh - wall * 2);
    // Außenwand nur als dünner Rand; die begehbare Bodenfläche nutzt fast die gesamte Hausgröße.
    c.fillStyle = wallCol; c.fillRect(sx, sy, w, hh);
    c.fillStyle = floorCol;
    c.fillRect(floorX, floorY, floorW, floorH);
    c.save();
    c.beginPath(); c.rect(floorX, floorY, floorW, floorH); c.clip();
    // Bodenbretter/Tatami-Fugen auf der inneren Fläche, nicht über die Wand ziehen.
    c.strokeStyle = stone ? 'rgba(18,16,14,.34)' : 'rgba(35,24,17,.22)'; c.lineWidth = Math.max(1, u * (stone ? .035 : .025)); c.beginPath();
    const sp = stone ? 2 : 1; // Steinquader sind doppelt so groß wie Bodendielen
    for (let i = sp; i < s.h; i += sp) { const y = sy + i * u; c.moveTo(floorX, y); c.lineTo(floorX + floorW, y); }
    for (let i = sp; i < s.w; i += sp) { const x = sx + i * u; c.moveTo(x, floorY); c.lineTo(x, floorY + floorH); }
    c.stroke();
    for (let i = 0; i < s.h; i++) {
      c.fillStyle = stone ? (i % 2 ? 'rgba(235,232,224,.05)' : 'rgba(16,14,12,.06)')
        : (i % 2 ? 'rgba(226,202,155,.055)' : 'rgba(35,22,14,.04)');
      c.fillRect(floorX, sy + i * u + u * .12, floorW, u * (stone ? .76 : .76));
    }
    // Teppiche zuerst zeichnen, Möbel kommen danach.
    (s.roomItems || []).filter(d => d.kind === 'rug' || d.kind === 'runner').forEach(d => roomItem(c, d, s, sx, sy, u));
    c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(floorX, floorY, floorW, Math.max(1, u * .08));
    (s.roomItems || []).filter(d => d.kind !== 'rug' && d.kind !== 'runner').forEach(d => roomItem(c, d, s, sx, sy, u));
    c.restore();
    // The doorway is the only opening in the lower wall, identical to the collision gap.
    const d0 = s.d0 * u, d1 = (s.d1 + 1) * u, wallY = sy + hh - wall;
    c.fillStyle = wallCol;
    c.fillRect(sx, sy, w, wall); c.fillRect(sx, sy, wall, hh);
    c.fillRect(sx + w - wall, sy, wall, hh);
    c.fillRect(sx, wallY, d0, wall);
    c.fillRect(sx + d1, wallY, Math.max(0, w - d1), wall);
    // Eingang: Boden läuft durch die Türöffnung nach außen, Schwelle markiert den Durchgang.
    c.fillStyle = floorCol; c.fillRect(sx + d0, wallY, d1 - d0, wall + 1);
    c.fillStyle = stone ? 'rgba(240,238,230,.10)' : 'rgba(240,238,230,0)'; c.fillRect(sx, sy, w, Math.max(1, u * .06)); // Lichtkante an der Rueckwand
    c.fillStyle = '#382318'; c.fillRect(sx + d0, wallY + wall - Math.max(1, u * .04), d1 - d0, Math.max(1, u * .04));
    // Clearly visible, open interior door leaf at the exit. It sits to one side
    // of the doorway, leaving the collision-free passage unobstructed.
    const doorX = sx + d0 + wall * .35, doorY = wallY - u * .58;
    const doorW = Math.max(u * .52, (d1 - d0) * .72), doorH = u * .12;
    c.fillStyle = '#382318'; c.fillRect(doorX - u * .035, doorY - u * .035, doorW + u * .07, doorH + u * .07);
    c.fillStyle = '#9a6037'; c.fillRect(doorX, doorY, doorW, doorH);
    c.fillStyle = '#c18a50'; c.fillRect(doorX + u * .06, doorY + doorH * .22, doorW - u * .12, Math.max(1, doorH * .2));
    c.fillStyle = '#e5bd69'; c.beginPath(); c.arc(doorX + doorW * .78, doorY + doorH * .52, Math.max(1, u * .035), 0, Math.PI * 2); c.fill();
  }
  // Dungeon-Eingang: begehbarer Steinbogen mit dunklem Durchgang, roter Torii-Rahmen
  // und Stufen. Bewusst als eigener Typ, damit er nicht wie ein zufaelliges Menueobjekt
  // im Dorf wirkt und in Lite und Pixel gleich lesbar bleibt.
  function dungeonGate(c, s, sx, sy, u) {
    const w = s.w * u, hh = s.h * u, bot = sy + hh, cx = sx + w / 2;
    shadow(c, cx, bot, w * .55, u * .22);
    c.fillStyle = '#6d695f'; c.fillRect(sx + u * .1, bot - u * .28, w - u * .2, u * .28);
    c.fillStyle = '#8a8578'; c.fillRect(sx + u * .2, bot - u * .42, w - u * .4, u * .16);
    // Dunkler Durchgang, von einem Steinbogen gefasst.
    c.fillStyle = '#2a2620'; c.beginPath();
    c.moveTo(cx - u * .72, bot - u * .3); c.lineTo(cx - u * .72, bot - u * 1.35);
    c.quadraticCurveTo(cx, bot - u * 2.15, cx + u * .72, bot - u * 1.35);
    c.lineTo(cx + u * .72, bot - u * .3); c.closePath(); c.fill();
    c.strokeStyle = '#a39e92'; c.lineWidth = Math.max(1, u * .12); c.stroke();
    c.fillStyle = '#b5352b'; c.fillRect(cx - u * 1.15, bot - u * 2.35, u * .16, u * 2.05);
    c.fillRect(cx + u * .99, bot - u * 2.35, u * .16, u * 2.05);
    c.fillStyle = '#8f2a22'; c.fillRect(cx - u * 1.3, bot - u * 2.5, u * 2.6, u * .18);
    c.fillStyle = '#1e1b22'; c.fillRect(cx - u * 1.45, bot - u * 2.72, u * 2.9, u * .16);
    c.fillStyle = 'rgba(255,210,120,.18)'; c.beginPath(); c.ellipse(cx, bot - u * .55, u * .55, u * .3, 0, 0, TAU); c.fill();
  }
  function drawStruct(c, s, ox, oy, u) {
    const sx = s.x * u + ox, sy = s.y * u + oy;
    if (SW.Visual && SW.Visual.isPixel() && (s.type === 'toriipost' || s.type === 'lintel') && artLoaded(ART.props)) {
      if (s.type === 'lintel') drawPropSprite(c, 3, sx + s.w * u / 2, sy + u, u, 6.5, 3.5);
      return;
    }
    switch (s.type) {
      case 'house': case 'hall': case 'hut': case 'tower': case 'shrine': case 'cave': if (s.in) interior(c, s, sx, sy, u); else building(c, s, sx, sy, u); break;
      case 'tent': tent(c, s, sx, sy, u); break;
      case 'palisade': palisade(c, s, sx, sy, u); break;
      case 'fence': fence(c, s, sx, sy, u); break;
      case 'toriipost': toriiPost(c, s, sx, sy, u); break;
      case 'lintel': lintel(c, s, sx, sy, u); break;
      case 'ruinwall': ruinwall(c, s, sx, sy, u); break;
      case 'ruinhouse': ruinhouse(c, s, sx, sy, u); break;
      case 'cage': cage(c, s, sx, sy, u); break;
      case 'pillar': pillar(c, sx + u / 2, sy + u * .85, u, s.v); break;
      case 'dummy': dummy(c, s, sx, sy, u); break;
      case 'dungeon_gate': dungeonGate(c, s, sx, sy, u); break;
    }
  }

  // ---------- Truhen (Phase 4) ----------
  function chest(c, s, sx, sy, u, time) {
    const rc = SW.Data.rarityCol[s.rar] || '#b9b2a2', w = u * .72, h = u * .4, x = sx - w / 2, y = sy - h;
    shadow(c, sx, sy, u * .4, u * .1);
    const spriteId = 'prop_chest_' + (s.rar || 'common') + (s.open ? '_open' : '_closed');
    if (SW.Visual && SW.Visual.isPixel() && R.drawSprite(c, spriteId, sx, sy + u * .04, .95, u)) return;
    if (!s.open && s.rar !== 'common') { c.save(); c.globalAlpha = .25 + .15 * Math.sin(time * 3 + s.x); c.fillStyle = rc; c.beginPath(); c.ellipse(sx, sy - h * .5, u * .6, u * .45, 0, 0, TAU); c.fill(); c.restore(); }
    c.fillStyle = s.open ? '#4a3626' : '#7a5230'; c.fillRect(x, y, w, h);
    c.fillStyle = rc; c.fillRect(x, y + h * .42, w, h * .12); c.fillRect(x + w * .1, y, w * .08, h); c.fillRect(x + w * .82, y, w * .08, h);
    if (s.open) { c.fillStyle = '#1c130c'; c.fillRect(x + w * .06, y - h * .05, w * .88, h * .22); c.fillStyle = '#5a3d24'; c.fillRect(x, y - h * .55, w, h * .22); }
    else { c.fillStyle = '#8c6038'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(sx, y - h * .85, x + w, y); c.closePath(); c.fill(); c.fillStyle = rc; c.fillRect(sx - w * .06, y + h * .1, w * .12, h * .22); }
  }

  // ---------- Schreine und Nachtlicht (Phase 5a) ----------
  function shrineObj(c, s, sx, sy, u, time) {
    const on = SW.Shrines.isOn(s.id);
    if (SW.Visual && SW.Visual.isPixel() && drawPropSprite(c, 2, sx, sy, u, 1.15, 1.68)) { // Schrein = Steinlaterne (an Schreinen erlaubt)
      if (on) { c.fillStyle = 'rgba(255,215,112,.82)'; c.fillRect(Math.round(sx - u * .035), Math.round(sy - u * 1.28), Math.max(2, Math.round(u * .07)), Math.max(2, Math.round(u * .07))); }
      return;
    }
    shadow(c, sx, sy, u * .55, u * .14);
    c.fillStyle = '#6e6a64'; c.fillRect(sx - u * .42, sy - u * .16, u * .84, u * .16);
    c.fillStyle = '#8a867e'; c.fillRect(sx - u * .3, sy - u * .46, u * .6, u * .3);
    c.fillStyle = on ? '#b5352b' : '#5a4a4a';
    c.fillRect(sx - u * .34, sy - u * 1.3, u * .1, u * .84); c.fillRect(sx + u * .24, sy - u * 1.3, u * .1, u * .84);
    c.fillRect(sx - u * .5, sy - u * 1.42, u, u * .12); c.fillRect(sx - u * .38, sy - u * 1.16, u * .76, u * .07);
    const f = on ? .75 + .25 * Math.sin(time * 5 + s.x) : .3;
    c.fillStyle = on ? 'rgba(255,205,100,' + f + ')' : 'rgba(130,160,230,.4)';
    c.beginPath(); c.arc(sx, sy - u * .72, u * (on ? .13 : .09), 0, TAU); c.fill();
  }
  let glowSpr = null;
  function glowSprite() {
    if (glowSpr) return glowSpr;
    glowSpr = document.createElement('canvas'); glowSpr.width = glowSpr.height = 128;
    const g = glowSpr.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,190,90,.9)'); r.addColorStop(.35, 'rgba(255,150,60,.35)'); r.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return glowSpr;
  }
  const GLOWTYPES = { house: 1, hall: 1, hut: 1, tent: 1, tower: 1, shrine: 1 };
  const glows = [];

  // ---------- Alte Schriftzeichen und versiegeltes Tor ----------
  function inscription(c,s,sx,sy,u,time){const w=u*.62,h=u*.74,x=sx-w/2,y=sy-h;shadow(c,sx,sy,u*.38,u*.1);c.fillStyle='#484a4b';c.beginPath();c.moveTo(x+w*.12,y);c.lineTo(x+w*.88,y);c.lineTo(x+w,y+h*.12);c.lineTo(x+w*.94,y+h);c.lineTo(x+w*.06,y+h);c.lineTo(x,y+h*.12);c.closePath();c.fill();c.fillStyle='#77756d';c.fillRect(x+w*.1,y+h*.08,w*.8,h*.82);c.strokeStyle='rgba(25,27,29,.55)';c.lineWidth=Math.max(1,u*.025);c.strokeRect(x+w*.1,y+h*.08,w*.8,h*.82);if(SW.Inscriptions)SW.Inscriptions.drawMark(c,s,sx,sy-h*.52,u*.34);c.fillStyle='rgba(224,190,115,'+(.24+.12*Math.sin(time*2+s.shape))+')';c.beginPath();c.arc(sx,sy-h*.5,u*.42,0,TAU);c.fill();}
  function forgottenGate(c,sx,sy,u,opened,time){shadow(c,sx,sy,u*.85,u*.13);c.fillStyle='#393a3b';c.fillRect(sx-u*.58,sy-u*1.65,u*.19,u*1.65);c.fillRect(sx+u*.39,sy-u*1.65,u*.19,u*1.65);c.fillStyle='#77766e';c.fillRect(sx-u*.7,sy-u*1.82,u*1.4,u*.23);c.fillRect(sx-u*.66,sy-u*.12,u*1.32,u*.14);c.fillStyle=opened?'rgba(75,150,170,.82)':'rgba(16,18,24,.92)';c.fillRect(sx-u*.35,sy-u*1.48,u*.7,u*1.35);c.strokeStyle=opened?'rgba(155,226,228,.95)':'rgba(205,174,112,.7)';c.lineWidth=u*.055;c.strokeRect(sx-u*.35,sy-u*1.48,u*.7,u*1.35);if(opened){c.fillStyle='rgba(96,190,205,'+(.25+.12*Math.sin(time*2.5))+')';c.beginPath();c.ellipse(sx,sy-u*.8,u*.48,u*.75,0,0,TAU);c.fill();}}

  // ---------- NPCs (Phase 4b) ----------
  function npc(c, s, sx, sy, u, time) {
    shadow(c, sx, sy, u * .3, u * .1);
    const role = String(s.role || '');
    const kind = /merchant|weapon|armor|general|herb|smith/.test(role) ? 'merchant' : 'elder';
    if (!(SW.Visual && SW.Visual.isPixel() && drawActorSprite(c, sx, sy, u, kind, Math.floor(time * .7 + s.x) % 4, 1, 1))) {
      const by = sy - Math.abs(Math.sin(time * 2 + s.x)) * u * .02;
      c.fillStyle = '#2b2b33'; c.fillRect(sx - u * .14, by - u * .4, u * .28, u * .4);
      c.fillStyle = s.robe; c.beginPath(); c.moveTo(sx - u * .24, by - u * .38); c.lineTo(sx + u * .24, by - u * .38); c.lineTo(sx + u * .17, by - u * .95); c.lineTo(sx - u * .17, by - u * .95); c.closePath(); c.fill();
      if (role === 'smith') { c.fillStyle = '#3a2a22'; c.fillRect(sx - u * .14, by - u * .75, u * .28, u * .36); c.fillStyle = '#9a9aa2'; c.fillRect(sx + u * .2, by - u * .7, u * .22, u * .09); }
      if (role === 'weapon') { c.strokeStyle = '#d9e0e6'; c.lineWidth = u * .04; c.beginPath(); c.moveTo(sx - u * .3, by - u * .2); c.lineTo(sx - u * .3, by - u * .9); c.stroke(); }
      c.fillStyle = '#e3bf9a'; c.beginPath(); c.arc(sx, by - u * 1.08, u * .13, 0, TAU); c.fill();
      c.fillStyle = s.hat; c.beginPath(); c.moveTo(sx - u * .24, by - u * 1.12); c.lineTo(sx, by - u * 1.38); c.lineTo(sx + u * .24, by - u * 1.12); c.closePath(); c.fill();
    }
    if (s.amb) return;
    if (role === 'smith' && SW.Village && SW.Village.stage >= 4) { c.fillStyle = 'rgba(255,' + Math.round(110 + Math.sin(time * 9 + 1) * 40) + ',30,.9)'; c.fillRect(sx + u * .3, sy - u * .3, u * .14, u * .1); }
    const mk = SW.Quests ? SW.Quests.mark(s.id) : 0;
    if (s.q && !mk) return;
    const my = sy - u * 1.6 + Math.sin(time * 3 + s.x) * u * .04, r = mk ? u * .15 : u * .1;
    c.fillStyle = mk === 2 ? '#6fd36f' : '#f2c14e'; c.beginPath(); c.moveTo(sx, my - r); c.lineTo(sx + r, my); c.lineTo(sx, my + r); c.lineTo(sx - r, my); c.fill();
    if (mk) { c.save(); c.fillStyle = '#1a1208'; c.font = '700 ' + Math.round(u * .19) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(mk === 2 ? '?' : '!', sx, my + 1); c.restore(); }
  }

  // ---------- Spieler ----------
  function drawPixelSamurai(c, sx, sy, u, p) {
    const rows = [
      '....HHHH....',
      '...HHHHHH...',
      '...HFFFFH...',
      '....FFFF....',
      '..RRRRRRRR..',
      '.BBBBBBBBBB.',
      '.BBBBBBBBBB.',
      '.BBBGGBBBBB.',
      '.BBBBGBBBBB.',
      '..BBBBBBBB..',
      '..DD....DD..',
      '..DD....DD..',
      '.DDD....DDD.',
      '.DD......DD.',
      '............',
      '............',
      '............',
      '............'
    ];
    const palette = {
      H:'#171419', F:'#d7ad87', R:'#762b31', B:'#344b72',
      G:'#c8a86a', D:'#29232a', W:'#dbe3e4', S:'#70503a'
    };
    const px = u / 14, bob = p.moving ? Math.abs(Math.sin(p.anim)) * px : 0;
    c.fillStyle = 'rgba(0,0,0,.36)';
    c.fillRect(Math.round(sx - u * .22), Math.round(sy - u * .035), Math.max(3, Math.round(u * .44)), Math.max(2, Math.round(px * 1.4)));
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < 12; x++) {
      const ch = rows[y][x];
      if (ch === '.') continue;
      const col = p.dir < 0 ? 11 - x : x;
      const xx = Math.round(sx + (col - 6) * px);
      const yy = Math.round(sy - (rows.length - y) * px - bob);
      c.fillStyle = palette[ch];
      c.fillRect(xx, yy, Math.ceil(px), Math.ceil(px));
    }
    const sq = SW.WCombat && SW.WCombat.swingQ && SW.WCombat.swingQ();
    if (sq) {
      const q = Math.max(0, Math.min(1, sq.q));
      const wid = SW.Inv && SW.Inv.eq && SW.Inv.eq.main, fa = (sq.a !== undefined ? sq.a : (p.dir < 0 ? Math.PI : 0)) - 1 + q * 2; // Schlagrichtung, Hieb von einer Seite zur anderen
      if (R.drawWeapon(c, wid, sx, sy - u * .55, fa, u * .8)) return;
      const bladeX = sx + (p.dir < 0 ? -1 : 1) * u * (.42 + q * .42);
      const bladeY = sy - u * (.72 + q * .12);
      c.fillStyle = '#e2e8e7';
      c.fillRect(Math.round(bladeX), Math.round(bladeY), Math.max(2, Math.round(px)), Math.max(2, Math.round(px * 3)));
      c.fillStyle = '#b99858';
      c.fillRect(Math.round(bladeX - px), Math.round(bladeY + px), Math.max(2, Math.round(px)), Math.max(2, Math.round(px)));
    }
  }
  function drawPlayer(c, sx, sy, u, p) {
    const sq = SW.WCombat && SW.WCombat.swingQ && SW.WCombat.swingQ();
    // Sprung: die Figur hebt sich vom Boden, der Schatten bleibt unten und wird kleiner.
    const jy = (p.jumpY || 0) * u, lift = Math.min(1, (p.jumpY || 0) / 2.4);
    shadow(c, sx, sy, u * .3 * (1 - lift * .4), u * .1 * (1 - lift * .3));
    c.save(); c.translate(0, -jy);
    if (SW.Visual && SW.Visual.isPixel()) {
      const frame = p.moving ? Math.floor((p.anim || 0) * 2.4) % 4 : 0;
      if (!drawActorSprite(c, sx, sy, u, 'samurai', frame, p.dir, 1)) drawPixelSamurai(c, sx, sy, u, p);
      if (sq) {
        const q = Math.max(0, Math.min(1, sq.q)), dx = p.dir < 0 ? -1 : 1;
        c.fillStyle = '#edf1e8'; c.fillRect(Math.round(sx + dx * u * (.38 + q * .34)), Math.round(sy - u * .78), Math.max(2, Math.round(u * .06)), Math.max(3, Math.round(u * .52)));
        c.fillStyle = '#c9a45f'; c.fillRect(Math.round(sx + dx * u * .34), Math.round(sy - u * .48), Math.max(2, Math.round(u * .1)), Math.max(2, Math.round(u * .1)));
      }
      c.restore();
      return;
    }
    const d = p.dir, a = p.anim, bob = p.moving ? Math.abs(Math.sin(a)) * u * .05 : 0, sw = p.moving ? Math.sin(a) * u * .14 : 0;
    c.lineCap = 'round';
    c.strokeStyle = '#1e2433'; c.lineWidth = u * .16;
    c.beginPath(); c.moveTo(sx - u * .08, sy - u * .45); c.lineTo(sx - u * .08 + sw, sy - u * .03); c.moveTo(sx + u * .08, sy - u * .45); c.lineTo(sx + u * .08 - sw, sy - u * .03); c.stroke();
    const by = sy - bob;
    c.fillStyle = '#2b3d6b'; c.beginPath(); c.moveTo(sx - u * .2, by - u * .42); c.lineTo(sx + u * .2, by - u * .42); c.lineTo(sx + u * .17, by - u * .95); c.lineTo(sx - u * .17, by - u * .95); c.closePath(); c.fill();
    c.fillStyle = '#c9b57a'; c.fillRect(sx - u * .2, by - u * .55, u * .4, u * .08);
    c.strokeStyle = '#1b1b1f'; c.lineWidth = u * .07; c.beginPath(); c.moveTo(sx - d * u * .22, by - u * .5 + u * .05); c.lineTo(sx + d * u * .38, by - u * .5 - u * .22); c.stroke();
    c.strokeStyle = '#c9b57a'; c.lineWidth = u * .03; c.beginPath(); c.moveTo(sx - d * u * .22, by - u * .45); c.lineTo(sx - d * u * .3, by - u * .42); c.stroke();
    if (sq) {
      const ag = sq.a - 1.1 + sq.q * 2.2, hx = sx + d * u * .1, hy = by - u * .55;
      c.strokeStyle = '#e6ecf2'; c.lineWidth = u * .07; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + Math.cos(ag) * u * .85, hy + Math.sin(ag) * u * .5 - u * .1); c.stroke();
    }
    c.fillStyle = '#e3bf9a'; c.beginPath(); c.arc(sx, by - u * 1.08, u * .13, 0, TAU); c.fill();
    c.fillStyle = '#17141a'; c.beginPath(); c.arc(sx, by - u * 1.12, u * .135, Math.PI, 0); c.fill();
    c.beginPath(); c.arc(sx - d * u * .1, by - u * 1.28, u * .07, 0, TAU); c.fill();
    c.restore();
  }

  // ---------- Atmosphaere: Sakura, Schnee und weltgebundene Gluehwuermchen ----------
  function hash01(x, y, region, salt) {
    const n = Math.sin(x * 127.1 + y * 311.7 + region * 74.7 + salt * 19.19) * 43758.5453;
    return n - Math.floor(n);
  }
  function fireflyPoints(region, x0, x1, y0, y1, time) {
    const points = [], size = 4;
    const gx0 = Math.floor(x0 / size) - 1, gx1 = Math.floor(x1 / size) + 1;
    const gy0 = Math.floor(y0 / size) - 1, gy1 = Math.floor(y1 / size) + 1;
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const density = hash01(gx, gy, region, 0);
      if (density < .43) continue;
      const phase = hash01(gx, gy, region, 1) * TAU;
      const baseX = gx * size + .35 + hash01(gx, gy, region, 2) * (size - .7);
      const baseY = gy * size + .35 + hash01(gx, gy, region, 3) * (size - .7);
      // Bewegung bleibt klein und an den Weltpunkt gebunden; die Kamera kann am Spieler bleiben,
      // die Lichtpunkte selbst laufen aber nicht mit dem Spieler mit.
      points.push({
        cellX: gx, cellY: gy,
        x: baseX + Math.sin(time * .62 + phase) * .16,
        y: baseY + Math.cos(time * .53 + phase) * .12,
        phase
      });
    }
    return points;
  }
  R.fireflyPoints = fireflyPoints; // deterministische Weltpunkte für Regressionstests
  function atmosphere(c, cw, ch, time, p, u, ox, oy) {
    const region = W.regionAt(Math.floor(p.x), Math.floor(p.y));
    c.save();
    if (region === 17) {
      for (let i = 0; i < 13; i++) {
        const seed = hash01(i, 0, region, 4), unit = seed;
        const x = ((unit * cw + Math.sin(time * .55 + i * 1.8) * 24 + i * 17) % (cw + 36)) - 18;
        const y = ((unit * ch + time * (12 + i % 4 * 3)) % (ch + 36)) - 18;
        c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(time * .72 + i * 1.9);
        c.globalAlpha = .3 + (i % 3) * .12; c.fillStyle = i % 2 ? '#f5b7cd' : '#f8d9e3';
        c.beginPath(); c.ellipse(0, 0, Math.max(2, u * .12), Math.max(1, u * .045), 0, 0, TAU); c.fill(); c.restore();
      }
    } else if (region === 12 || region === 22) {
      for (let i = 0; i < 15; i++) {
        const unit = hash01(i, 0, region, 5);
        const x = (unit * cw + Math.sin(time * .25 + i) * 12) % cw, y = (unit * ch + time * (8 + i % 3 * 3)) % ch;
        c.globalAlpha = .28 + (i % 4) * .08; c.fillStyle = '#e6f4ff'; c.beginPath(); c.arc(x, y, Math.max(1, u * .025), 0, TAU); c.fill();
      }
    }
    if (SW.Time.period() === 'night') {
      const x0 = Math.floor(p.x - cw / (2 * u)), x1 = Math.ceil(p.x + cw / (2 * u));
      const y0 = Math.floor(p.y - ch / (2 * u)), y1 = Math.ceil(p.y + ch / (2 * u));
      const points = fireflyPoints(region, x0, x1, y0, y1, time);
      for (let i = 0; i < points.length; i++) {
        const q = points[i], x = Math.round(q.x * u + ox), y = Math.round(q.y * u + oy);
        if (x < -5 || y < -5 || x > cw + 5 || y > ch + 5) continue;
        const pulse = .38 + .48 * (.5 + .5 * Math.sin(time * 2.2 + q.phase));
        const size = Math.max(2, Math.round(u * .075));
        c.globalAlpha = pulse * .2; c.fillStyle = '#b7d58b';
        c.fillRect(x - size, y - size, size * 2, size * 2);
        c.globalAlpha = pulse; c.fillStyle = '#e6f4b0';
        c.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    c.restore();
  }

  // ---------- Frame ----------
  const items = [];
  R.resize = function (w, h) { vign = null; vw = w; vh = h; };
  R.resume = function () { glowSpr = null; vign = null; }; // iOS verwirft Offscreen-Canvas
  // Bodenobjekte (0.99.18): eigene Silhouette je Art statt eines gleichen Atlas-Bildes.
  // Gezeichnet auf einem 16x16-Raster, Groesse und Fusspunkt wie vorher (Mitte x, Boden y).
  function pickupArt(c, kind, cx, by, s) {
    const q = s / 16, X = x => Math.round(cx - s / 2 + x * q), Y = y => Math.round(by - s + y * q);
    const rect = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(X(x), Y(y), Math.max(1, Math.round(w * q)), Math.max(1, Math.round(h * q))); };
    const poly = (pts, col, edge) => {
      c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(X(pts[i]), Y(pts[i + 1])); c.closePath();
      c.fillStyle = col; c.fill();
      if (edge) { c.strokeStyle = edge; c.lineWidth = Math.max(1, q * .6); c.lineJoin = 'round'; c.stroke(); }
    };
    c.save();
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(cx, by - q * .5, s * .3, s * .08, 0, 0, TAU); c.fill();
    if (kind === 'coin') {                       // kleiner goldener Muenzstapel + lose Muenze
      const disc = (y, top) => {
        c.fillStyle = '#8a641a'; c.beginPath(); c.ellipse(cx, Y(y), q * 4.5, q * 1.7, 0, 0, TAU); c.fill();
        c.fillStyle = top ? '#f0cf5e' : '#d8a934'; c.beginPath(); c.ellipse(cx, Y(y) - q * .8, q * 4.3, q * 1.5, 0, 0, TAU); c.fill();
        c.strokeStyle = '#3a2a0c'; c.lineWidth = Math.max(1, q * .45); c.stroke();
      };
      disc(12.6); disc(10.9); disc(9.2, true);
      rect(5.3, 8.4, 2.6, .8, '#f7e39a');            // Glanz auf der obersten Muenze
      rect(7.6, 8.6, 1.1, 1.1, '#6b4c12');            // quadratisches Loch
      c.fillStyle = '#d8a934'; c.beginPath(); c.ellipse(X(13.2), Y(11.8), q * 1.9, q * .9, 0, 0, TAU); c.fill();
      c.strokeStyle = '#3a2a0c'; c.lineWidth = Math.max(1, q * .4); c.stroke();
      rect(12.7, 10.9, .9, .5, '#f7e39a');            // lose Muenze, Kante
    } else if (kind === 'berry') {                // Strauchzweig mit drei Beeren
      rect(7.6, 3.6, .9, 3.6, '#3f6d33');
      poly([8.4, 4.2, 12.1, 3.0, 11.2, 6.0], '#4f8c3c', '#20361a');
      poly([7.5, 5.0, 4.2, 4.4, 5.6, 7.0], '#35602c', '#20361a');
      const berry = (bx, by2) => {
        c.fillStyle = '#b8283c'; c.beginPath(); c.arc(X(bx), Y(by2), q * 2.45, 0, TAU); c.fill();
        c.strokeStyle = '#2a0f14'; c.lineWidth = Math.max(1, q * .45); c.stroke();
        rect(bx - 1.5, by2 - 1.7, .9, .9, '#ff8a9a');
        rect(bx - .4, by2 - 2.2, .6, .5, '#ffc2cc');
        poly([bx - 1.2, by2 - 2.3, bx + 1.2, by2 - 2.6, bx, by2 - 1.4], '#4f8c3c', null);
      };
      berry(5.2, 9.8); berry(10.0, 9.2); berry(7.4, 12.3);
    } else if (kind === 'rice') {                 // Rebuendel: drei goldene Halme
      for (const q of [[-3.2, 12.5], [0, 12.8], [3.2, 12.4]]) {
        rect(q[0] + 7.7, 5.2, .55, 7.4, '#6f7d35');
        for (let i = 0; i < 4; i++) rect(q[0] + 7.2 + (i % 2 ? .55 : 0), 4.6 + i * 1.05, 1.0, 1.4, i % 2 ? '#d8b04a' : '#c69a38');
      }
      rect(5.0, 10.2, 6.2, 1.0, '#6a4a2e');
      rect(5.4, 10.4, 5.4, .35, '#8a6532');
    } else if (kind === 'iron') {                 // dunkler Erzklumpen mit Rostflecken
      poly([2.4, 12, 1.8, 7.8, 5.2, 4.8, 11.2, 5.4, 13.6, 9.0, 12.6, 12], '#4f5361', '#1c1410');
      poly([5.2, 5.6, 10.8, 5.9, 12.2, 8.4, 6.4, 8.2], '#6d7183', null);
      poly([3.0, 9.2, 5.4, 8.8, 6.0, 11.4, 3.6, 11.6], '#3f4351', null);
      rect(4.8, 6.6, 1.1, 1.1, '#c47840'); rect(9.4, 7.4, 1.0, 1.0, '#9a5528');
      rect(3.4, 9.6, .9, .9, '#c47840'); rect(10.4, 10.2, .8, .8, '#9a5528');
      rect(6.2, 9.6, .7, .6, '#a9b0c0'); rect(11.2, 6.2, .6, .6, '#a9b0c0');
    } else {                                     // Stein: zwei graue, kantige Brocken
      poly([2.2, 12, 2.6, 9.0, 5.4, 6.2, 9.8, 6.0, 12.8, 8.8, 12.2, 12], '#7a7e86', '#1c1410');
      poly([5.0, 7.2, 9.6, 6.9, 10.9, 8.7, 5.7, 8.9], '#a6aab2', null);
      rect(3.9, 11.1, 7.8, .8, '#4c4e56');
      poly([11.6, 12, 11.3, 10.2, 13.2, 9.4, 14.9, 10.8, 14.5, 12], '#6b6f78', '#1c1410');
      rect(12.5, 10.3, 1.2, .5, '#969aa2');
    }
    c.restore();
  }

  function drawScene(c, cw, ch, time) {
    // Stil '3d': der Weltboden kommt aus 3d/world3d.js (eigener Canvas unter #game),
    // hier bleibt nur Overlay (Joystick). HUD/Menues zeichnen weiter wie immer.
    if (SW.World3D && SW.World3D.active() && SW.World3D.show()) { SW.World3D.drawOverlay(c, cw, ch); return; }
    if (SW.World3D) SW.World3D.hide();
    const sk = (SW.Seasons && SW.Seasons.key) ? SW.Seasons.key() : null;
    if (!shades || sk !== shadesSeason) mkShades();
    const tileDivisor = SW.Visual && SW.Visual.isPixel() ? R.pixelTileDivisor : 9.5;
    const u = R.tile = Math.max(12, Math.round(ch / tileDivisor * (SW.zoom || 1))), cam = SW.cam, p = SW.Player;
    const ox = Math.round(cw / 2 - cam.x * u), oy = Math.round(ch / 2 - cam.y * u);
    const x0 = Math.floor(cam.x - cw / 2 / u) - 1, x1 = Math.ceil(cam.x + cw / 2 / u) + 1;
    const y0 = Math.floor(cam.y - ch / 2 / u) - 1, y1 = Math.ceil(cam.y + ch / 2 / u) + 1;
    drawTerrain(c, x0, x1, y0, y1, ox, oy, u, time);
    items.length = 0; glows.length = 0;
    for (let y = y0; y <= y1 + 5; y++) for (let x = x0 - 2; x <= x1 + 2; x++) { const o = W.o(x, y); if (o) items.push({ k: o, x, y, key: y + .85 }); }
    for (let i = 0; i < W.S.length; i++) {
      const s = W.S[i];
      if (s.x + s.w < x0 - 2 || s.x > x1 + 2 || s.y + s.h < y0 - 1 || s.y - 4 > y1 + 1) continue;
      if (W.trackRoom) W.trackRoom(s, p.x, p.y);
      s.in = W.roomInteriorActive ? W.roomInteriorActive(s, p.x, p.y) : !!s.door && p.x > s.x + .42 && p.x < s.x + s.w - .42 && p.y > s.y + .42 && p.y < s.y + s.h - .42; // Cutaway erst nach sicherem Eintritt, nicht beim Umrunden
      items.push({ k: -1, s, key: s.in || (W.roomInDoorway && W.roomInDoorway(s, p.x, p.y)) ? s.y - 100 : s.y + s.h - .01 });
      if (GLOWTYPES[s.type]) glows.push(s.x + s.w / 2, s.y + s.h - .4, s.type === 'tent' ? 2.4 : 3.2);
    }
    const sp = SW.Combat.spots;
    for (let i = 0; i < sp.length; i++) { const e = sp[i]; if (SW.Combat.on(e) && e.x > x0 - 1 && e.x < x1 + 1 && e.y > y0 - 1 && e.y < y1 + 2) items.push({ k: -3, s: e, key: e.y + .3 }); }
    const chs = SW.Inv.chests;
    for (let i = 0; i < chs.length; i++) { const e = chs[i]; if (e.x > x0 - 1 && e.x < x1 + 1 && e.y > y0 - 1 && e.y < y1 + 2) items.push({ k: -4, s: e, key: e.y + .3 }); }
    const np = SW.Shop.npcs;
    for (let i = 0; i < np.length; i++) { const e = np[i]; if (SW.Shop.on(e) && e.x > x0 - 1 && e.x < x1 + 1 && e.y > y0 - 1 && e.y < y1 + 2) items.push({ k: -5, s: e, key: e.y + .3 }); }
    const shr = SW.Shrines.list;
    for (let i = 0; i < shr.length; i++) { const e = shr[i]; if (e.x > x0 - 1 && e.x < x1 + 1 && e.y > y0 - 1 && e.y < y1 + 2) { items.push({ k: -6, s: e, key: e.y + .3 }); glows.push(e.x, e.y - .7, SW.Shrines.isOn(e.id) ? 5 : 2.2); } }
    if (SW.Seals && SW.Seals.altarVisible()) {
      if (!SW.Seals.isDeposited()) { items.push({ k: -9, s: SW.Seals.altar, key: SW.Seals.altar.y + .3 }); glows.push(SW.Seals.altar.x, SW.Seals.altar.y - .35, 2.4); }
      if (SW.Seals.isOpen()) { items.push({ k: -10, s: SW.Seals.portal, key: SW.Seals.portal.y + .3 }); glows.push(SW.Seals.portal.x, SW.Seals.portal.y - 1, 5.2); }
    }
    if (SW.Inscriptions) {
      SW.Inscriptions.list.forEach(e => { if (!SW.Inscriptions.isFound(e.id) && e.x > x0 - 1 && e.x < x1 + 1 && e.y > y0 - 1 && e.y < y1 + 2) { items.push({ k: -7, s: e, key: e.y + .3 }); glows.push(e.x, e.y - .45, 1.15); } });
      // Nach dem Einsetzen der fünf Edelsteine ersetzt das Endportal das alte Tor an exakt derselben Stelle.
      if (SW.Inscriptions.gateVisible() && !(SW.Seals && SW.Seals.isOpen())) { const e = SW.Inscriptions.gate; if (e.x > x0 - 2 && e.x < x1 + 2 && e.y > y0 - 2 && e.y < y1 + 2) { items.push({ k: -8, s: e, key: e.y + .3 }); glows.push(e.x, e.y - 1, SW.Inscriptions.isGateOpened() ? 4 : 1.6); } }
    }
    if (SW.Gather && SW.Gather.pickups) SW.Gather.pickups(x0, x1, y0, y1).forEach(e => items.push({ k: -11, s: e, key: e.y + .6 }));
    if (SW.Loot && SW.Loot.list) SW.Loot.list('world', x0, x1, y0, y1).forEach(e => items.push({ k: -13, s: e, key: e.y + .6 }));
    if (SW.Decor && SW.Visual && SW.Visual.isPixel()) SW.Decor.list(x0, x1, y0, y1).forEach(e => items.push({ k: -12, s: e, key: e.y + .5 }));
    // Phase 7 (0.99.33): Tiere und Ereignismarken im 2D-Stil (der 3D-Stil nutzt Animals3D).
    if (SW.Wildlife && SW.Wildlife.draw2d) SW.Wildlife.draw2d(c, cam, u, cw, ch);
    if (SW.Events && SW.Events.draw2d) SW.Events.draw2d(c, cam, u, cw, ch);
    items.push({ k: -2, key: p.y + .3 });
    items.sort((a, b) => a.key - b.key);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.k === -2) { drawPlayer(c, Math.round(p.x * u + ox), Math.round((p.y + .3) * u + oy), u, p); continue; }
      if (it.k === -1) { drawStruct(c, it.s, ox, oy, u); continue; }
      if (it.k === -12 && it.s.id === 'deco_campfire') {
        const fx = Math.round((it.s.x + .5) * u + ox), fy = Math.round((it.s.y + .9) * u + oy);
        c.save(); c.globalAlpha = .22 + .06 * Math.sin(time * 9 + it.s.x);
        c.drawImage(glowSprite(), fx - u * 1.3, fy - u * 1.2, u * 2.6, u * 2.6); c.restore();
        const frame = ((Math.floor(time * 7 + it.s.x) % 4) + 4) % 4;
        if (R.drawSprite(c, 'prop_campfire_' + frame, fx, fy, it.s.w, u)) continue;
      }
      if (it.k === -12) { R.drawSprite(c, it.s.id, Math.round((it.s.x + .5) * u + ox), Math.round((it.s.y + .9) * u + oy), it.s.w, u); continue; }
      if (it.k === -13) { SW.Loot.drawDrop(c, Math.round(it.s.x * u + ox), Math.round((it.s.y + .3) * u + oy), u, time, it.s); continue; }
      if (it.k === -11) {
        // Bekannte Arten mit eigener Silhouette; unbekannte Arten bleiben beim Atlas.
        const kind = it.s.kind, px = Math.round((it.s.x + .5) * u + ox), py = Math.round((it.s.y + .9) * u + oy);
        if (kind === 'coin' || kind === 'berry' || kind === 'stone' || kind === 'iron' || kind === 'rice') { pickupArt(c, kind, px, py, u * .9); continue; }
        if (IMG_DRAW_OK) { const s = u * .9, i = SW.Gather.KINDS.indexOf(kind); c.imageSmoothingEnabled = false; c.drawImage(ART.pickups, i * 16, 0, 16, 16, px - s / 2, py - s, s, s); }
        continue;
      }
      if (it.k === -10) { SW.Seals.drawPortal(c,Math.round(it.s.x*u+ox),Math.round((it.s.y+.3)*u+oy),u,time); continue; }
      if (it.k === -9) { SW.Seals.drawAltar(c,Math.round(it.s.x*u+ox),Math.round((it.s.y+.3)*u+oy),u,time); continue; }
      if (it.k === -8) { forgottenGate(c,Math.round(it.s.x*u+ox),Math.round((it.s.y+.3)*u+oy),u,SW.Inscriptions.isGateOpened(),time); continue; }
      if (it.k === -7) { inscription(c,it.s,Math.round(it.s.x*u+ox),Math.round((it.s.y+.3)*u+oy),u,time); continue; }
      if (it.k === -6) { shrineObj(c, it.s, Math.round(it.s.x * u + ox), Math.round((it.s.y + .3) * u + oy), u, time); continue; }
      if (it.k === -5) { npc(c, it.s, Math.round(it.s.x * u + ox), Math.round((it.s.y + .3) * u + oy), u, time); continue; }
      if (it.k === -4) { chest(c, it.s, Math.round(it.s.x * u + ox), Math.round((it.s.y + .3) * u + oy), u, time); continue; }
      if (it.k === -3) { SW.Combat.drawWorld(c, Math.round(it.s.x * u + ox), Math.round((it.s.y + .3) * u + oy), u, time, it.s); continue; }
      const bx = it.x * u + ox + u / 2, by = (it.y + .85) * u + oy, v = W.h(it.x, it.y, 12);
      if (it.k === O.TREE) tree(c, bx, by, u, v, W.t(it.x, it.y) === T.SNOW, W.regionAt(it.x, it.y) === 17, time, it.x, it.y); else if (it.k === O.BAMBOO) bamboo(c, bx, by, u, v, time);
      else if (it.k === O.BOULDER) boulder(c, bx, by, u, v); else if (it.k === O.PILLAR) pillar(c, bx, by, u, v);
    }
    const tn = SW.Time.tint();
    if (tn.on) { c.globalCompositeOperation = 'multiply'; c.fillStyle = tn.css; c.fillRect(0, 0, cw, ch); c.globalCompositeOperation = 'source-over'; }
    if (tn.lamp > .04 && glows.length) {
      const sp = glowSprite(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, tn.lamp);
      for (let i = 0; i < glows.length; i += 3) { const r = glows[i + 2] * u; c.drawImage(sp, glows[i] * u + ox - r, glows[i + 1] * u + oy - r, r * 2, r * 2); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    atmosphere(c, cw, ch, time, p, u, ox, oy);
    if (!vign || vw !== cw || vh !== ch) {
      vw = cw; vh = ch; vign = c.createRadialGradient(cw / 2, ch / 2, ch * .45, cw / 2, ch / 2, Math.max(cw, ch) * .75);
      vign.addColorStop(0, 'rgba(0,0,0,0)');
      // Pixel-Art bleibt auch nachts lesbar; Lite behält die bisherige Vignette.
      vign.addColorStop(1, 'rgba(8,6,14,' + (SW.Visual && SW.Visual.isPixel() ? '.08' : '.45') + ')');
    }
    c.fillStyle = vign; c.fillRect(0, 0, cw, ch);
    const j = SW.Input.joy, dpr = (SW.dpr || 1) / (SW.Visual && SW.Visual.isPixel() ? (SW.Visual.renderScale || 2) : 1);
    if (j.active) {
      c.strokeStyle = 'rgba(232,224,208,.5)'; c.lineWidth = 3 * dpr; c.beginPath(); c.arc(j.bx * dpr, j.by * dpr, SW.Input.RAD * dpr, 0, TAU); c.stroke();
      c.fillStyle = 'rgba(232,224,208,.35)'; c.beginPath(); c.arc(j.cx * dpr, j.cy * dpr, 26 * dpr, 0, TAU); c.fill();
    }
  };

  let pixelCanvas = null;
  R.pixelPass = function (c, cw, ch, draw) {
    if (!SW.Visual || !SW.Visual.isPixel()) {
      draw(c, cw, ch);
      return;
    }
    const scale = SW.Visual.renderScale || 2;
    const w = Math.max(160, Math.round(cw / scale));
    const h = Math.max(90, Math.round(ch / scale));
    if (!pixelCanvas) pixelCanvas = document.createElement('canvas');
    if (pixelCanvas.width !== w || pixelCanvas.height !== h) {
      pixelCanvas.width = w; pixelCanvas.height = h;
    }
    const low = pixelCanvas.getContext('2d', { alpha: false });
    low.imageSmoothingEnabled = false;
    low.clearRect(0, 0, w, h);
    draw(low, w, h);
    c.save();
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, cw, ch);
    c.drawImage(pixelCanvas, 0, 0, w, h, 0, 0, cw, ch);
    c.restore();
  };
  R.draw = function (c, cw, ch, time, overlay) {
    R.pixelPass(c, cw, ch, (target, w, h) => {
      drawScene(target, w, h, time);
      if (typeof overlay === 'function') overlay(target, w, h);
    });
  };
  R.drawPlayer = drawPlayer;
  return R;
})();
