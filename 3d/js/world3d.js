'use strict';
// 3D-Boden der offenen Welt (S2-S6): Terrain-Chunks, Wege/Wasser, Objekte und Haeuser als
// instanzierte Modelle (3d/js/models.js), Figuren als Platzhalter-Modelle, Tag/Nacht,
// Kamera-Drehen per Ziehen auf der rechten Bildhaelfte, Chunk-Streaming.
// Eigene Three.js-Szene auf eigenem Canvas (#webglworld) UNTER #game. Die 2D-Zeichnung in
// js/render.js faellt weg, solange diese Ansicht laeuft; HUD, Menues und Kampf bleiben 2D.
// Keine Spiellogik: gelesen werden nur Kacheln, Objekte, Strukturen, Figuren und die Zeit.
SW.World3D = (function () {
  const V = { ready: false, error: null };
  const W = () => SW.World;
  const CS = 16;                           // Chunk-Groesse in Kacheln
  const STEPS = [3, 4, 5, 6, 8, 10, 12];   // Sichtweite in Chunks (7x7 ... 25x25), dazu "map"
  // 0.99.7: Standard ist die ganze Karte ("map"); die nahen Chunks bleiben in voller Aufloesung.
  let VIEW = 3, mapMode = true;           // mapMode = eine Flaeche der ganzen Welt
  try {
    const s = localStorage.getItem('sw_3d_dist');
    if (s && s !== 'map' && STEPS.indexOf(+s) >= 0) { VIEW = +s; mapMode = false; }
    // 0.99.7 einmalig: die ganze Karte ist der neue Standard (auch fuer alte Spielstaende).
    if (!localStorage.getItem('sw_3d_map_default')) { localStorage.setItem('sw_3d_map_default', '1'); mapMode = true; }
  } catch (e) { /* Einstellung optional */ }
  // Spieler ist jetzt 0,75-mal so gross (models.js): Kamera rueckt mit, sonst wirkt er winzig.
  const EYE = 4.2, BACK = 5.0, LOOK = 2.3, CH = .95, FOV = 58; // CH = Kamerahoehe ueber den Fuessen
  const PITCH = [.5, -.62, 1.35];          // Kamera-Neigung: Standard, flachster (Blick nach oben) und steilster Blick
  const CAM_PROBE = [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4], [2.8, 0], [0, 2.8]];
  const PROP_LIM = 420, HOUSE_LIM = 90, THING_R = 70;
  // Platz je Sorte. Gezeichnet wird nach Naehe zum Spieler, damit keine Kollisionsflaeche
  // ohne sichtbares Modell in der Naehe steht (sonst unsichtbare Waende im Wald).
  const CAP = { pine: 520, broad: 520, sakura: 400, dead: 300, bamboo: 320, rock: 340, pillar: 200, birch: 260, maple: 260, grass: 900, flower: 420, snowcap: 160, blossom: 320, petal: 420, snowpatch: 520,
    paddy: 60, canal: 80, terrace: 240, terrstair: 40, farmpath: 200, windmill: 6, jizo: 70, teahouse: 4, sekisho: 2, komainu: 90, chozuya: 50,
    matsuri: 60, onsen: 3, palisade: 60 };
  const capFor = k => CAP[k] || PROP_LIM;
  let cv, rd, scene, cam, hemi, sun, player, arrow, chunkGrp, waterGrp, propGrp, thingGrp, bldGrp, glow, glowMat, waterMat, raf = 0;
  // Himmel, Türme (js/towers.js), Wetter (js/weather.js) und Sprung-Effekte.
  let skyDome, skyMat, stars, clouds = null, cloudMat = null, towerGrp = null, towerLights = [], fxPool = [], fxN = 0, towerT = 0;
  let slash = null, slashMat = null, slashWeapon = '';
  // Partikel (Effekseer, 3d/js/fx3d.js): letzter Hieb, letzter Paraden-Funken, letzter Staub.
  let fxPm = null, fxSpark = 0, fxLand = 0, fxHurt = 0;
  let last = 0, lastCx = 1e9, lastCy = 1e9, tier = 'low';
  let px = 0, py = 0, face = 0, lastPx = 0, lastPy = 0, moving = 0, walkPhase = 0;
  let camOff = 0, camPitch = PITCH[0], dragId = -1, dragX = 0, dragY = 0, dragYaw = true, keys = {};
  // Kamera-Modus: 'third' (Standard) oder 'first' (Ego). Die Wahl bleibt lokal gespeichert.
  let camMode = 'third';
  try { const s = localStorage.getItem('sw_3d_cam'); if (s === 'first' || s === 'third') camMode = s; } catch (e) { /* egal */ }
  let skyT = 0, dprCap = 1, slow = 0, fast = 0, lastDt = .016, camJumpY = 0;
  // 0.95: Schatten, Wind in den Blaettern und ein Mond bei Nacht.
  let sunDirV = null, moon = null, moonMat = null, nightAmt = 0;
  const windU = { value: 0 };            // gemeinsame Uhr/Windstaerke fuer alle Pflanzenmaterialien

  // Ein kleines Fenster auf dem Rechner (393 px hoch) ist kein Handy: erst Beruehrung plus
  // kleine Bildflaeche zaehlt als mobil. Sonst verliert ein Desktop-Fenster ohne Grund
  // Schatten und Aufloesung.
  const mobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '')
    || ((navigator.maxTouchPoints || 0) > 1 && Math.min(screen.width, screen.height) < 500);
  const TAU = 6.283185307;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => { a = a % TAU; return a < 0 ? a + TAU : a; }; // volle 360 Grad, kein Anschlag

  // ---- Berge: grosse, weiche Hoehen, je Biom anders -----------------------
  // Zwei weiche Rausch-Ebenen (bilinear interpoliert) ergeben breite Haenge statt
  // Zinnen pro Kachel; die Amplitude kommt aus der Region (Drachenwall hoch, Dorf flach).
  // Hochgebirge: Gipfel 200-300 Kacheln. Laufen reicht nicht mehr, Klettern ist Pflicht.
  const AMP = { 0: 7, 1: 6, 2: 10, 3: 14, 6: 8, 9: 10, 12: 240, 13: 150, 14: 12, 16: 230, 17: 12, 18: 58, 19: 120, 20: 260, 21: 100, 22: 250, 23: 205, 24: 210, 25: 215 };
  // Nebel weiter hinten: die hohen Gipfel muessen von Weitem stehen bleiben (Kamera-Far 320).
  const FOG_NEAR = 62, FOG_FAR = 150, MAP_FAR = 11000; // Grundnebel; Wetter (js/weather.js) skaliert ihn
  const ampCache = new Map(), ampOf = reg => AMP[reg] !== undefined ? AMP[reg] : 14;
  function ampAt(x, y) {
    const k = Math.floor(x / 8) + ',' + Math.floor(y / 8);
    let v = ampCache.get(k);
    if (v !== undefined) return v;
    const Rg = W().terrainRegionAt || W().regionAt;
    v = (ampOf(Rg(x, y)) * 2 + ampOf(Rg(x - 10, y)) + ampOf(Rg(x + 10, y)) + ampOf(Rg(x, y - 10)) + ampOf(Rg(x, y + 10))) / 6;
    if (ampCache.size > 30000) ampCache.clear();
    ampCache.set(k, v);
    return v;
  }
  function sn(x, y, s, salt) { // weiches Rauschen: Gitter + bilineare Glaettung
    const gx = x / s, gy = y / s, x0 = Math.floor(gx), y0 = Math.floor(gy);
    const fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = W().h(x0, y0, salt), b = W().h(x0 + 1, y0, salt), c = W().h(x0, y0 + 1, salt), d = W().h(x0 + 1, y0 + 1, salt);
    const ab = a + (b - a) * sx, cd = c + (d - c) * sx;
    return ab + (cd - ab) * sy;
  }
  function mountain(x, y, smooth) {
    const m = .62 * sn(x, y, 54, 701) + .38 * sn(x, y, 21, 702);
    // Schwelle tiefer als frueher: sonst kippte die Haelfte der Karte auf genau 0 und lag
    // als gruene Platte auf einer Hoehe. Jetzt traegt fast jede Kachel eine kleine Neigung.
    const k = clamp((m - .30) / .70, 0, 1);
    let h = Math.pow(k, 1.5); // steiler als k*k: Haenge kommen ueber 45 Grad
    if (smooth) return clamp(h, 0, 1); // Ferne Karte: grosse Formen reichen, kein Kleinkram
    // Klippen-Rauschen: kleinflaechige Rippen schneiden echte Wandstufen in die Haenge.
    const cliff = clamp((sn(x, y, 8, 703) - .46) / .54, 0, 1);
    h += cliff * cliff * .16 * (1 - h * .5);
    // Terrassen: 6 flache Absaetze je Berg, dazwischen steile Waende. Auf den Absaetzen
    // kann man verschnaufen (Klettern kostet Ausdauer), ohne geht 250 nicht hoch.
    // Wichtig: erst das Rauschen, dann die Terrassen – sonst kippt das Rauschen die
    // flachen Absaetze wieder schief.
    const n = 6, s = clamp(h, 0, 1) * n, fr = s - Math.floor(s);
    return clamp((Math.floor(s) + Math.pow(fr, 6)) / n, 0, 1); // 0 Ebene, 1 hoechster Gipfel
  }
  // Ohne diese Wellen waren Ebenen komplett flach (mountain() klemmt niedriges Rauschen auf 0).
  // Drei Groessen geben Taelern, Mulden und Huegeln Form; die Steigung bleibt klar unter der
  // Kletterschwelle (0,5 pro 0,7 Kachel), damit niemand auf flachem Land klettern muss.
  function valleyAt(x, y, smooth) {
    const big = (sn(x, y, 150, 705) - .5) * 3.4;
    if (smooth) return big; // Ferne Karte: nur grosse Mulden
    return big + (sn(x, y, 46, 706) - .5) * .7 + (sn(x, y, 17, 707) - .5) * .30;
  }
  // Wellen: offenes Meer war exakt eine Ebene und las sich als graue Platte.
  // Kleine, weiche Hoehenunterschiede geben der Flaeche Licht und Schatten.
  function waveAt(x, y) { return (sn(x, y, 6, 731) - .5) * .22 + (sn(x, y, 17, 732) - .5) * .10; }
  function tileH(t, x, y) {
    const T = W().T, n = W().h(x, y, 91);
    if (t === T.WATER) return -.35 + waveAt(x, y) * .6;
    if (t === T.DEEP || t === T.SEA) return -1.1 + waveAt(x, y);
    if (t === T.LAVA) return -.15;
    const mnt = ampAt(x, y) * mountain(x, y), vl = valleyAt(x, y);
    if (t === T.PATH || t === T.BRIDGE || t === T.STONE || t === T.STAIR) return .03 + mnt + vl;
    if (t === T.ROCK) return .6 + n * .6 + mnt * 1.15 + vl * .8;
    if (t === T.WALL) return 1.3;
    if (t === T.CAVE) return .5 + n * .5 + vl * .5;
    return .16 + n * .42 + mnt + vl; // Gras/Schnee/Asche tragen die Haenge mit
  }
  // Ferne Karte: gleiche grosse Gelaendeform, aber ohne Kleinkram. Nur eine Regionsabfrage
  // je Punkt statt fuenf (ampAt) - das war der teuerste Teil des Kartenaufbaus.
  function ampFast(x, y) {
    const Rg = W().terrainRegionAt || W().regionAt;
    return ampOf(Rg(x, y));
  }
  function mapHeight(t, x, y) {
    const T = W().T, n = W().h(x, y, 91);
    if (t === T.WATER) return -.35;
    if (t === T.DEEP || t === T.SEA) return -1.1;
    if (t === T.LAVA) return -.15;
    const mnt = ampFast(x, y) * mountain(x, y, true), vl = valleyAt(x, y, true);
    if (t === T.PATH || t === T.BRIDGE || t === T.STONE || t === T.STAIR) return .03 + mnt + vl;
    if (t === T.ROCK) return .6 + n * .6 + mnt * 1.15 + vl * .8;
    if (t === T.WALL) return 1.3;
    if (t === T.CAVE) return .5 + n * .5 + vl * .5;
    return .16 + n * .42 + mnt + vl;
  }
  // Eckenhoehe: Mittel der bis zu vier angrenzenden Kacheln (glatte Kanten).
  function rawCornerH(x, y) {
    let s = 0, k = 0;
    for (let j = -1; j <= 0; j++) for (let i = -1; i <= 0; i++) {
      const tx = x + i, ty = y + j;
      if (tx < 0 || ty < 0 || tx >= W().WIDTH || ty >= W().HEIGHT) continue;
      s += tileH(W().t(tx, ty), tx, ty); k++;
    }
    return k ? s / k : 0;
  }
  // Ebenes Podest unter jedem Bossgebaeude: auf Gipfeln versank das Modell sonst im Berg.
  // Hoehe kommt von der Tuer (Sueden), damit der Eingang bodengleich bleibt; der Rest
  // schneidet sich in den Hang. Gilt fuer Mesh, Boden und Kollision.
  let bossPads = [];
  function initBossPads() {
    // Nach Sueden breiter: der Vorplatz muss begehbar sein, sonst steht die Kamera
    // unter dem Podest und die Halle ist nur von unten zu sehen.
    bossPads = (W().S || []).filter(s => s.bossHall).map(s => ({
      x0: s.x - 1.5, x1: s.x + s.w + 1.5, z0: s.y - 1, z1: s.y + s.h + 12,
      y: rawCornerH(s.x + s.w / 2, s.y + s.h + .5)
    }));
    hCache.clear();
  }
  function bossPadAt(x, z) {
    for (let i = 0; i < bossPads.length; i++) {
      const p = bossPads[i];
      if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) return p.y;
    }
    return null;
  }
  function cornerH(x, y) {
    const pad = bossPadAt(x, y);
    if (pad !== null) return pad;
    return rawCornerH(x, y);
  }
  // Bodenfarbe: zwei Rausch-Ebenen (grobe Flecken + feine Sprenkel) und eine leichte
  // Aufhellung mit der Hoehe. Das nimmt der Flaeche den einfarbigen "Platten"-Look.
  function colorOf(t, x, y, out, h, slope) {
    const p = W().PAL[t] || W().PAL[0];
    const v = .74 + W().h(x, y, 55) * .28 + (W().h(Math.floor(x / 5), Math.floor(y / 5), 57) - .5) * .2;
    const water = t === W().T.WATER || t === W().T.SEA || t === W().T.DEEP;
    const lift = water ? (h === undefined ? 0 : clamp((h + 1.35) * .07, 0, .1)) // Wellenkämme heller
      : h === undefined ? 0 : clamp(h / 300, 0, 1) * .14;
    let r = p[0] / 255 * v, g = p[1] / 255 * v, b = p[2] / 255 * v;
    // Hoch = Fels, ganz oben Schnee: sonst blieben 250 Kacheln hohe Gipfel gruen.
    if (!water && h !== undefined) {
      // Fels auch an steilen Haengen (nicht nur in der Hoehe): Kletterwaende lesen sich so.
      const rock = clamp(Math.max((h - 105) / 85, (slope || 0) * .62 - .1), 0, 1), snow = clamp((h - 200) / 55, 0, 1) * .85;
      r = r * (1 - rock) + .50 * v * rock; g = g * (1 - rock) + .48 * v * rock; b = b * (1 - rock) + .46 * v * rock;
      r = r * (1 - snow) + .88 * snow; g = g * (1 - snow) + .91 * snow; b = b * (1 - snow) + .96 * snow;
    }
    out[0] = clamp(r + lift * .5, 0, 1);
    out[1] = clamp(g + lift * .55, 0, 1);
    out[2] = clamp(b + lift * .4, 0, 1);
  }
  // Hoehe je Kachel: das Gelaende ist statisch, also werden die vier Eckhoehen gemerkt.
  // heightAt liefert die EXAKTE Dreiecksflaeche des Chunk-Meshs (nicht nur die Eckhoehe),
  // sonst laufen Fuesse, Kamera und Props auf Haengen neben der sichtbaren Flaeche.
  const hCache = new Map();
  let inTowerH = false;
  function corners(ix, iy) {
    const k = ix + ',' + iy;
    let c = hCache.get(k);
    if (c) return c;
    c = [cornerH(ix, iy), cornerH(ix + 1, iy), cornerH(ix, iy + 1), cornerH(ix + 1, iy + 1)];
    if (hCache.size > 60000) hCache.clear();
    hCache.set(k, c);
    return c;
  }
  function heightAt(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const c = corners(ix, iy), h00 = c[0], h10 = c[1], h01 = c[2], h11 = c[3];
    // Gleiche Diagonale wie buildChunk (a,c,b / b,c,d): kein Versatz zur Anzeige.
    let h = fx + fy <= 1
      ? h00 + fx * (h10 - h00) + fy * (h01 - h00)
      : h11 + (1 - fx) * (h01 - h11) + (1 - fy) * (h10 - h11);
    // Turm-Inneres (js/towers.js): Etagenboden, Treppenstufe, Plattform liegen ueber dem Land.
    // Die Sperre verhindert Selbstaufruf: der Turm fragt fuer seinen Sockel selbst heightAt.
    const TW = SW.Towers;
    if (!inTowerH && TW && TW.groundAt) {
      inTowerH = true;
      try {
        const g = TW.groundAt(x, y);
        if (g !== null && g !== undefined && g > h) h = g;
      } finally { inTowerH = false; }
    }
    return h;
  }
  // Boden-Normale fuer flache Dekore (Schnee, Blueten, Gras): auf Haengen bündig statt schwebend.
  function surf(x, y) {
    const e = .5, h = heightAt(x, y);
    const hx = heightAt(x + e, y) - heightAt(x - e, y), hz = heightAt(x, y + e) - heightAt(x, y - e);
    const l = Math.hypot(hx, 2 * e, hz) || 1;
    return { h, nx: -hx / l, ny: 2 * e / l, nz: -hz / l };
  }
  // Liegt die Kachel in einem geladenen Chunk? Nur dort darf etwas stehen (sonst schwebt es im Himmel).
  const loaded = (x, y) => chunks.has(Math.floor(x / CS) + ',' + Math.floor(y / CS));
  const isWater = t => t === W().T.WATER || t === W().T.SEA || t === W().T.DEEP;

  // ---- Terrain-Chunks ---------------------------------------------------
  const chunks = new Map();
  function buildChunk(cx, cy) {
    const T = window.THREE, n = CS + 1, cnt = n * n;
    const pos = new Float32Array(cnt * 3), col = new Float32Array(cnt * 3), uv = new Float32Array(cnt * 2), idx = [];
    const rgb = [0, 0, 0];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const wx = cx * CS + i, wy = cy * CS + j, o = (j * n + i) * 3;
      pos[o] = i - CS / 2; pos[o + 1] = cornerH(wx, wy); pos[o + 2] = j - CS / 2;
      // UV in Weltkoordinaten, damit die Korn-Textur ueber Chunkgrenzen durchlaeuft.
      uv[(j * n + i) * 2] = wx / 6; uv[(j * n + i) * 2 + 1] = wy / 6;
      const sl = (Math.abs(cornerH(wx + 1, wy) - cornerH(wx - 1, wy)) + Math.abs(cornerH(wx, wy + 1) - cornerH(wx, wy - 1))) * .5;
      colorOf(W().t(clamp(wx, 0, W().WIDTH - 1), clamp(wy, 0, W().HEIGHT - 1)), wx, wy, rgb, pos[o + 1], sl);
      col[o] = rgb[0]; col[o + 1] = rgb[1]; col[o + 2] = rgb[2];
    }
    for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, matTerrain);
    m.position.set(cx * CS + CS / 2, 0, cy * CS + CS / 2);
    m.receiveShadow = true;              // Berghaenge und Taeler nehmen den Schatten der Baeume
    m.matrixAutoUpdate = false; m.updateMatrix();
    chunkGrp.add(m);
    // Wasserflaeche ueber den Wasser-/See-Kacheln. Vier Ecken je Kachel mit Wellenhoehe:
    // dadurch echte Normalen (Sonnenglitzer = einfacher Fresnel-Ersatz). Farbe je Ecke
    // nach Tiefe (tief = dunkelblau) und Uferschaum (flach = hell).
    const wp = [], wi = [], wc = [], rgbW = [0, 0, 0];
    const waver = (wx, wy, t) => {
      const base = (t === T.SEA || t === T.DEEP) ? -1.1 : -.35;
      return base + waveAt(wx, wy) * (base < -1 ? 1 : .6) + .16;
    };
    for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
      const wx = cx * CS + i, wy = cy * CS + j, t = W().t(clamp(wx, 0, W().WIDTH - 1), clamp(wy, 0, W().HEIGHT - 1));
      if (!isWater(t)) continue;
      const o = wp.length / 3;
      for (const q of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const x2 = wx + q[0], y2 = wy + q[1], h = waver(x2, y2, t);
        wp.push(i + q[0] - CS / 2, h, j + q[1] - CS / 2);
        // Tiefe unter der Wasserflaeche: 0 = Ufer, >3 = offenes Meer.
        const d = clamp(h - heightAt(x2, y2), 0, 3.5) / 3.5;
        const foam = clamp(1 - d * 6, 0, 1);
        rgbW[0] = .16 + .62 * foam + .12 * (1 - d);
        rgbW[1] = .34 + .52 * foam + .16 * (1 - d);
        rgbW[2] = .42 + .46 * foam + .18 * (1 - d);
        wc.push(rgbW[0], rgbW[1], rgbW[2]);
      }
      wi.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
    let wm = null;
    if (wp.length) {
      const wg = new T.BufferGeometry();
      wg.setAttribute('position', new T.BufferAttribute(new Float32Array(wp), 3));
      wg.setAttribute('color', new T.BufferAttribute(new Float32Array(wc), 3));
      wg.setIndex(wi); wg.computeVertexNormals();
      wm = new T.Mesh(wg, waterMat);
      wm.receiveShadow = true;
      wm.position.set(cx * CS + CS / 2, 0, cy * CS + CS / 2);
      wm.matrixAutoUpdate = false; wm.updateMatrix();
      waterGrp.add(wm);
    }
    const skirt = buildSkirt(cx, cy);
    chunks.set(cx + ',' + cy, { terrain: m, water: wm, skirt });
  }
  // Rand-Schuerze: ein dunkler Streifen 6 Einheiten tief an jeder Chunkkante. Damit scheint
  // durch Versaetze und Haenge nie Himmel, auch wenn zwei Chunks unterschiedlich hoch enden.
  function buildSkirt(cx, cy) {
    const T = window.THREE, per = [];
    for (let i = 0; i < CS; i++) per.push([i, 0]);
    for (let j = 0; j < CS; j++) per.push([CS, j]);
    for (let i = CS; i > 0; i--) per.push([i, CS]);
    for (let j = CS; j > 0; j--) per.push([0, j]);
    const pos = [], idx = [], top = (i, j) => cornerH(cx * CS + i, cy * CS + j);
    for (let k = 0; k < per.length; k++) {
      const a = per[k], b = per[(k + 1) % per.length], o = pos.length / 3;
      const ay = top(a[0], a[1]), by = top(b[0], b[1]);
      pos.push(a[0] - CS / 2, ay, a[1] - CS / 2, b[0] - CS / 2, by, b[1] - CS / 2,
        a[0] - CS / 2, ay - 6, a[1] - CS / 2, b[0] - CS / 2, by - 6, b[1] - CS / 2);
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, matSkirt);
    m.position.set(cx * CS + CS / 2, 0, cy * CS + CS / 2);
    m.matrixAutoUpdate = false; m.updateMatrix();
    chunkGrp.add(m);
    return m;
  }
  // Chunks gestaffelt bauen: hoechstens EIN neuer Chunk je Frame (keine 30-ms-Spitze),
  // beim ersten Aufbau die naechsten neun sofort, damit unter dem Spieler Boden liegt.
  let chunkLeft = 0;
  function ensureChunks(cxp, cyp) {
    const want = new Set(), need = [];
    // "Ganze Karte": die grobe Flaeche hat ein Loch von MAP_CUT Kacheln. Damit dort kein
    // Himmel durchscheint, werden alle Chunks geladen, die diesen Kreis beruehren
    // (rund 130 statt 49). Ausserhalb von "map" bleibt der quadratische VIEW-Ring.
    const P = SW.Player, px0 = P ? P.x : (cxp + .5) * CS, py0 = P ? P.y : (cyp + .5) * CS;
    const R = mapMode ? Math.ceil((MAP_CUT + CS) / CS) : VIEW, rad = mapMode ? MAP_CUT + 2 : 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const cx = cxp + i, cy = cyp + j;
      if (mapMode) {
        // Abstand vom Spieler zum naechsten Punkt des Chunk-Rechtecks.
        const x0 = cx * CS, y0 = cy * CS;
        const dx = Math.max(0, x0 - px0, px0 - (x0 + CS)), dy = Math.max(0, y0 - py0, py0 - (y0 + CS));
        if (dx * dx + dy * dy > rad * rad) continue;
      }
      const key = cx + ',' + cy;
      want.add(key);
      if (!chunks.has(key)) need.push([cx, cy, Math.hypot(cx * CS + CS / 2 - px0, cy * CS + CS / 2 - py0)]);
    }
    need.sort((a, b) => a[2] - b[2]);
    // "Ganze Karte" braucht rund 130 Chunks statt 49; drei je Bild fuellen den Ring schnell,
    // ohne den Start mit einem Block auszubremsen.
    const limit = lastCx === 1e9 ? Math.min(mapMode ? 24 : 9, need.length) : Math.min(mapMode ? 3 : 1, need.length);
    for (let k = 0; k < limit; k++) buildChunk(need[k][0], need[k][1]);
    chunkLeft = Math.max(0, need.length - limit);
    for (const [key, c] of chunks) {
      if (want.has(key)) continue;
      chunkGrp.remove(c.terrain); c.terrain.geometry.dispose();
      if (c.water) { waterGrp.remove(c.water); c.water.geometry.dispose(); }
      if (c.skirt) { chunkGrp.remove(c.skirt); c.skirt.geometry.dispose(); }
      chunks.delete(key);
    }
  }

  // ---- Ganze Karte als grobe Flaeche (Sichtweite "Map") -----------------
  // Ein Mesh fuer die ganze Welt, Abtastung alle MAP_STEP Kacheln: zeigt Berge und Taeler
  // bis zum Rand, waehrend die nahen Chunks in voller Aufloesung darueber liegen.
  const MAP_STEP = 48;                     // Karte-Probe alle 48 statt 64 Kacheln: etwas feiner, baut noch schnell
  // 0.99.13: Die grobe Kartenflaeche ("Baseplate") beginnt erst 100 Kacheln vom Spieler
  // entfernt. Vorher lag sie ab 40 Kacheln ueber dem Gelaende und war als Platte zu sehen.
  const MAP_CUT = 100;
  let mapMesh = null, mapJob = null, mapTimer = 0;
  // Der Aufbau laeuft in kurzen Stuecken per Timer weiter, nicht nur einmal pro Bild:
  // im Software-Renderer waren das nur wenige Zeilen je Sekunde.
  function pumpMap() {
    mapTimer = 0;
    stepMapBuild();
    if (mapJob && !mapTimer) mapTimer = setTimeout(pumpMap, 16);
  }
  function startMapBuild() {
    if (mapMesh || mapJob || !scene) return;
    const Wd = W().WIDTH, Ht = W().HEIGHT, nx = Math.ceil(Wd / MAP_STEP) + 1, ny = Math.ceil(Ht / MAP_STEP) + 1;
    const idx = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    mapJob = { nx, ny, row: 0, pos: new Float32Array(nx * ny * 3), col: new Float32Array(nx * ny * 3), uv: new Float32Array(nx * ny * 2), idx, rgb: [0, 0, 0] };
    if (!mapTimer) mapTimer = setTimeout(pumpMap, 16);
  }
  // Zeilenweise ueber mehrere Frames bauen: kein Standbild beim Wechsel auf "Ganze Karte".
  function stepMapBuild() {
    const j0 = mapJob; if (!j0) return;
    const T = window.THREE, t0 = performance.now(), Wd = W().WIDTH, Ht = W().HEIGHT;
    while (j0.row < j0.ny && performance.now() - t0 < 9) {
      const j = j0.row++;
      for (let i = 0; i < j0.nx; i++) {
        const wx = Math.min(Wd - 1, i * MAP_STEP), wy = Math.min(Ht - 1, j * MAP_STEP), o = (j * j0.nx + i) * 3;
        const ty = W().t(wx, wy);
        j0.pos[o] = wx; j0.pos[o + 1] = mapHeight(ty, wx, wy) - .35; j0.pos[o + 2] = wy;
        j0.uv[(j * j0.nx + i) * 2] = wx / 6; j0.uv[(j * j0.nx + i) * 2 + 1] = wy / 6;
        colorOf(ty, wx, wy, j0.rgb, j0.pos[o + 1]);
        j0.col[o] = j0.rgb[0] * .92; j0.col[o + 1] = j0.rgb[1] * .92; j0.col[o + 2] = j0.rgb[2] * .92;
      }
    }
    if (j0.row < j0.ny) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(j0.pos, 3));
    g.setAttribute('color', new T.BufferAttribute(j0.col, 3));
    g.setAttribute('uv', new T.BufferAttribute(j0.uv, 2));
    g.setIndex(j0.idx); g.computeVertexNormals();
    mapMesh = new T.Mesh(g, mapTerrainMaterial(T));
    mapMesh.frustumCulled = false; mapMesh.visible = mapMode; mapMesh.matrixAutoUpdate = false;
    scene.add(mapMesh);
    mapJob = null;
  }
  function mapTerrainMaterial(T) {
    if (mapMat) return mapMat;
    mapMat = matTerrain.clone();
    mapCut = { value: new T.Vector3(0, 0, MAP_CUT) };
    mapMat.onBeforeCompile = sh => {
      sh.uniforms.uMapCut = mapCut;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vMapXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMapXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uMapCut;\nvarying vec2 vMapXZ;')
        .replace('void main() {', 'void main() {\n  if (distance(vMapXZ, uMapCut.xy) < uMapCut.z) discard;');
    };
    mapMat.customProgramCacheKey = () => 'mapcut';
    return mapMat;
  }
  function applyDist() {
    if (!scene) return;
    scene.fog.near = mapMode ? 90 : FOG_NEAR;
    scene.fog.far = mapMode ? MAP_FAR : FOG_FAR;
    if (cam) { cam.far = mapMode ? 12000 : 340; cam.updateProjectionMatrix(); }
    if (mapMesh) mapMesh.visible = mapMode;
  }

  // ---- Objekte und Haeuser (S3), instanziert je Sorte --------------------
  const insts = new Map(), buckets = new Map(), dummy = { o: null }, upV = { v: null }, qV = { v: null }, nV = { v: null };
  function bucket(key) {
    let b = buckets.get(key);
    if (!b) { b = []; buckets.set(key, b); }
    return b;
  }
  // Jahreszeit-Farbe je Baumart (Wert 1 = unveraendert). Herbst faerbt Laub warm,
  // Winter zieht alles ins Kalte, Fruehling gibt frisches Gruen.
  const SEASON_PROP = {
    spring: { broad: [1.02, 1.09, .97], pine: [1.01, 1.04, 1], birch: [1.02, 1.06, 1], maple: [1.05, 1, 1], sakura: [1.06, 1.02, 1.02], bamboo: [1.02, 1.08, .95], grass: [1.06, 1.12, .95], flower: [1.04, 1.02, 1.05] },
    summer: {},
    autumn: { broad: [1.18, .8, .42], pine: [1.03, .96, .86], birch: [1.22, .92, .5], maple: [1.28, .72, .36], sakura: [1.14, .82, .74], bamboo: [1.05, 1, .82] },
    winter: { broad: [.86, .92, 1], pine: [.9, .95, 1.02], birch: [.96, .99, 1.04], maple: [.9, .93, 1], sakura: [.95, .96, 1.02], bamboo: [.94, .97, .92], grass: [.94, .97, 1], flower: [.92, .94, 1], rock: [.95, .97, 1] }
  };
  function applyPropSeason() {
    const key = (SW.Seasons && SW.Seasons.key) ? SW.Seasons.key() : 'summer';
    // Schnee/Blueten haengen an der Jahreszeit: Ring neu aufbauen, wenn sie wechselt.
    if (propSeason && propSeason !== key) lastCx = lastCy = 1e9;
    const pal = SEASON_PROP[key] || {};
    for (const [k, m] of insts) {
      if (!m.material || !m.material.color) continue;
      const c = pal[k] || [1, 1, 1];
      m.material.color.setRGB(c[0], c[1], c[2]);
    }
    propSeason = key;
  }
  let propSeason = '';
  // Letzte Gebaeudehoehe (Welteinheiten) fuer fxInfo() und die Tests.
  let lastHouseSy = 0;
  // LOD (0.94.0, meshoptimizer): je Sorte ein zweites InstancedMesh fuer alles, was weiter
  // als LOD_DIST Kacheln weg ist. Dort steht die vereinfachte Geometrie aus 3d/js/lod3d.js;
  // ist meshopt (noch) nicht da, nimmt die Ferngruppe die volle - das Bild bleibt gleich.
  const farInsts = new Map(), propMeta = new Map(), LOD_DIST = 30;
  // Eigene GLB-Modelle (0.99.8): je Sorte ein Klon je Objekt, hoechstens GLB_CAP.
  // Ein GLB-Mesh kostet einen eigenen Draw-Call - darum bleibt der Rest instanziert.
  const GLB_CAP = 40, glbLists = new Map();
  let glbGrp = null, glbBaseGrp = null, glbBaseMat = null;
  let lodPending = false; // Ferngruppen warten auf den Simplifier; danach einmal nachziehen

  // ---- Wind in Blaettern und Gras -------------------------------------
  // Ein kleiner Eingriff in den Vertex-Shader: nur die Spitzen wiegen sich (transformed.y),
  // Staemme und Sockel bleiben stehen. Alle Pflanzen teilen sich Uhr und Windstaerke,
  // es gibt also keine Uniform je Objekt. Faellt der Shader aus, bleibt das Modell stehen.
  const swayMats = [];
  function sway(mat, amp, base) {
    if (!mat || mat.__sway) return mat;
    mat.__sway = amp;
    const a = (+amp || .01).toFixed(3), b = (+base || 0).toFixed(3);
    mat.onBeforeCompile = sh => {
      sh.uniforms.uSway = windU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uSway;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' +
          '#ifdef USE_INSTANCING\n  vec3 swayIp = instanceMatrix[3].xyz;\n#else\n  vec3 swayIp = vec3(0.0);\n#endif\n' +
          '  float swayW = sin(uSway * 1.7 + swayIp.x * .37 + swayIp.z * .29) * ' + a + ' * (max(0.0, transformed.y) + ' + b + ');\n' +
          '  transformed.x += swayW; transformed.z += swayW * .55;');
    };
    mat.customProgramCacheKey = () => 'sway' + a + 'b' + b;
    swayMats.push(mat);
    return mat;
  }
  const SWAY_PROP = { grass: [.10, .35], flower: [.09, .22], blossom: [.05, .1], petal: [.04, .1], bamboo: [.012, .4], sakura: [.010, .3], broad: [.009, .3], birch: [.009, .3], maple: [.010, .3], pine: [.007, .4], dead: [.006, .3], snowpatch: [0, 0] };
  // Farbe je Instanz: kein Wald aus identischen Klonen. Nur Natur, keine Haeuser.
  const TINT_PROP = { pine: 1, broad: 1, sakura: 1, dead: 1, bamboo: 1, birch: 1, maple: 1, grass: 1, flower: 1, blossom: 1, petal: 1, snowpatch: 1, rock: 1, pillar: 1 };
  const tintC = { c: null };

  function pushProp(key, geomKey, item, vs) {
    // Eigene Datei fuer diese Sorte? Dann Klon statt Instanz (max. GLB_CAP je Sorte,
    // die naechsten Objekte kommen zuerst, weil die Listen nach Naehe sortiert sind).
    const A3 = window.SW && SW.Assets3D;
    if (A3 && A3.glb && A3.glb(geomKey)) {
      let l = glbLists.get(key);
      if (!l) glbLists.set(key, l = []);
      if (l.length < GLB_CAP) { l.push(item); return; }
    }
    bucket(key).push(item);
    if (!insts.has(key)) {
      const T = window.THREE, geo = SW.Models.prop(geomKey, { v: vs || 0 });
      // Eigene Materialkopie je Sorte: nur so laesst sich eine Baumart allein umfaerben.
      const mat = SW.Models.material().clone();
      const cap = /house|hut|hall|shrine|tent|cave/.test(geomKey) ? HOUSE_LIM : capFor(geomKey);
      const sw = SWAY_PROP[geomKey];
      if (sw) sway(mat, sw[0], sw[1]); // Halm/Blaetter wiegen sich, Stamm nicht
      const m = new T.InstancedMesh(geo, mat, cap);
      m.count = 0; m.frustumCulled = false;
      m.castShadow = true; m.receiveShadow = true;
      insts.set(key, m); propGrp.add(m);
      propMeta.set(key, { geomKey: geomKey, vs: vs || 0, cap: cap });
    }
  }
  function place(m, i, it, key) {
    dummy.o.position.set(it.x, it.y, it.z);
    dummy.o.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
    if (it.n) {
      // Flache Scheiben (Schnee, Blueten, Gras) auf die Hangflaeche legen.
      const T = window.THREE;
      if (!upV.v) { upV.v = new T.Vector3(0, 1, 0); qV.v = new T.Quaternion(); nV.v = new T.Vector3(); }
      nV.v.set(it.n[0], it.n[1], it.n[2]);
      dummy.o.quaternion.setFromUnitVectors(upV.v, nV.v);
      qV.v.setFromAxisAngle(upV.v, it.r || 0);
      dummy.o.quaternion.multiply(qV.v);
    } else dummy.o.rotation.set(0, it.r || 0, 0);
    dummy.o.updateMatrix();
    m.setMatrixAt(i, dummy.o.matrix);
    // Eigene Helligkeit je Pflanze/Fels (Hash aus der Position, also stabil und billig).
    if (TINT_PROP[key]) {
      const Tn = window.THREE;
      if (!tintC.c) tintC.c = new Tn.Color();
      const hh = Math.sin(it.x * 12.9898 + it.z * 78.233) * 43758.5453, f = hh - Math.floor(hh);
      const k = .86 + f * .26;
      tintC.c.setRGB(k, k * (1 + (f - .5) * .2), k * (1 + (.5 - f) * .16));
      m.setColorAt(i, tintC.c);
    }
  }
  // Ferngruppe je Sorte; die Geometrie wird bei jedem Aufbau nachgezogen (gecacht, billig).
  function farFor(key, m) {
    const T = window.THREE, md = propMeta.get(key);
    const geo = () => (SW.Lod3D && SW.Lod3D.geom) ? SW.Lod3D.geom(md.geomKey, 1, md.vs) : m.geometry;
    let f = farInsts.get(key);
    if (!f) {
      f = new T.InstancedMesh(geo(), m.material, md.cap); // Material geteilt: Jahreszeit faerbt mit
      f.count = 0; f.frustumCulled = false;
      f.castShadow = true; f.receiveShadow = true;
      farInsts.set(key, f); propGrp.add(f);
    } else { const g = geo(); if (g !== f.geometry) f.geometry = g; }
    return f;
  }
  function flushProps() {
    for (const [key, m] of insts) {
      const list = buckets.get(key) || [];
      let nn = 0, nf = 0, f = null;
      const lim = LOD_DIST * LOD_DIST;
      for (let i = 0; i < list.length; i++) {
        // it.y ist die Hoehe; die Kartenposition steckt in it.x/it.z (wie place() setzt).
        const it = list[i], dx = it.x - px, dz = it.z - py;
        if (dx * dx + dz * dz > lim) {
          f = f || farFor(key, m);
          if (nf < f.instanceMatrix.count) place(f, nf++, it, key);
        } else if (nn < m.instanceMatrix.count) place(m, nn++, it, key);
      }
      m.count = nn; m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      if (f) { f.count = nf; f.instanceMatrix.needsUpdate = true; if (f.instanceColor) f.instanceColor.needsUpdate = true; }
      else if (farInsts.has(key)) { const o = farInsts.get(key); if (o.count) { o.count = 0; } }
    }
    for (const b of buckets.values()) b.length = 0;
    flushGlb();
    // Nach einem Chunk-Neuaufbau das offene Haus erneut ausblenden.
    if (roomGrp && roomGrp.userData && roomGrp.userData.room) hideOuter(roomGrp.userData.room);
    // Erst beim ersten weiten Objekt laden: der Simplifier ist ein eigenes WASM.
    if (farInsts.size && SW.Lod3D && !SW.Lod3D.ready()) { lodPending = true; if (SW.Lod3D.load) SW.Lod3D.load(); }
  }
  // GLB-Klone neu setzen: alte weg, neue aus den gesammelten Posen. clone(true) teilt
  // Geometrie und Material mit dem Prototyp - kein neuer Grafikspeicher je Objekt.
  function flushGlb() {
    if (!glbGrp) return;
    // Alte GLB-Collider entfernen; die Klone werden ohnehin neu gesetzt.
    if (SW.GLBCollide3D && SW.GLBCollide3D.clear) SW.GLBCollide3D.clear('glb');
    if (SW.Collide3D && SW.Collide3D.clear) SW.Collide3D.clear('foundation-stair');
    for (let i = glbGrp.children.length - 1; i >= 0; i--) glbGrp.remove(glbGrp.children[i]);
    if (glbBaseGrp) for (let i = glbBaseGrp.children.length - 1; i >= 0; i--) {
      const o = glbBaseGrp.children[i]; glbBaseGrp.remove(o); if (o.geometry) o.geometry.dispose();
    }
    const A3 = window.SW && SW.Assets3D, T = window.THREE;
    for (const [key, list] of glbLists) {
      const proto = A3 && A3.glb ? A3.glb(key) : null;
      if (proto) for (const it of list) {
        const o = proto.clone(true), ps = proto.scale;
        o.position.set(it.x, it.y, it.z);
        // Editor-Gebaeude: Das GLB ist in echten Metern gebaut (6 m breit), nicht auf
        // 1 Einheit normiert. Es wird deshalb genau auf die Grundflaeche der Struktur
        // skaliert. Die alte Formel multiplizierte Breite und Tiefe ein zweites Mal
        // und machte das Haus breiter als sein Grundriss.
        // Import-Skalierung (docs/SCALE_GUIDE.md): GLB3D.prepare setzt Fuss auf y=0,
        // zentriert x/z und normiert die Prototyp-Gruppe auf opts.height. Weltobjekte
        // mit fester Grundflaeche (slope) werden danach exakt auf sx/sy/sz gestreckt:
        // Faktor = Zielmass / Rohmass, unabhaengig von der Datei-Herkunft. Alle anderen
        // GLBs behalten ihre normierte Proportion und werden nur mit it.sx/sy/sz skaliert.
        const gb = proto.userData && proto.userData.glb;
        if (it.slope && gb && gb.size && gb.size[0] > 0 && gb.size[1] > 0 && gb.size[2] > 0) {
          const sz = gb.size, quarter = Math.abs(Math.round((proto.rotation.y || 0) / (Math.PI / 2))) % 2 === 1;
          const bx = quarter ? sz[2] : sz[0], bz = quarter ? sz[0] : sz[2];
          o.scale.set((it.sx || 1) / bx, (it.sy || 1) / sz[1], (it.sz || 1) / bz);
        } else {
          o.scale.set((it.sx || 1) * ps.x, (it.sy || 1) * ps.y, (it.sz || 1) * ps.z);
        }
        o.rotation.set(0, (it.r || 0) + proto.rotation.y, 0);
        o.updateMatrixWorld(true);
        // Editor-Gebaeude: Fuss auf den hoechsten Punkt legen, damit an keinem Rand
        // Gelaende durch die Waende sticht. Das Fundament fuellt bis zum tiefsten Punkt.
        if (it.slope && T) {
          const bb = new T.Box3().setFromObject(o), size = bb.getSize(new T.Vector3());
          const span = groundSpan(it.x, it.z, Math.max(.2, size.x * .48), Math.max(.2, size.z * .48));
          o.position.y = span.hi;
          o.updateMatrixWorld(true);
          const h = span.hi - span.lo;
          if (h > .06) {
            if (!glbBaseMat) glbBaseMat = new T.MeshLambertMaterial({ color: 0x8a8578 });
            const m = new T.Mesh(new T.BoxGeometry(size.x + .08, h + .12, size.z + .08), glbBaseMat);
            m.position.set(it.x, span.lo - .12 + (h + .12) / 2, it.z);
            m.name = 'glb_foundation'; m.castShadow = true; m.receiveShadow = true;
            if (glbBaseGrp) glbBaseGrp.add(m);
          }
        }
        glbGrp.add(o);
        // Eigene Collider aus dem GLB (Editor-Export) an die Welt melden.
        if (SW.GLBCollide3D && SW.GLBCollide3D.register) SW.GLBCollide3D.register(o, 'glb');
        // Steht das Gebaeude am Hang hoch, fehlt sonst der Weg zur Tuer. Eine kurze
        // Steintreppe vor dem Eingang ueberbrueckt die Fundamentshoehe (0,55 m je Stufe).
        if (it.slope && it.doorW && T && SW.Collide3D && SW.Collide3D.ground) {
          const C = SW.Collide3D, bb2 = new T.Box3().setFromObject(o);
          const stepTop = C.ground(it.x, it.z, o.position.y + .5, .2);
          if (typeof stepTop === 'number' && isFinite(stepTop)) {
            const frontZ = bb2.max.z, w = Math.min(2.6, Math.max(1.2, it.doorW + .3)), depth = .52;
            const gA = heightAt(it.x, frontZ + .3);
            let n = 1, gOut = gA;
            while (n < 8 && (stepTop - Math.min(gA, gOut)) / n > .55) { n++; gOut = heightAt(it.x, frontZ + .3 + (n - 1) * depth); }
            const g0 = Math.min(gA, gOut), rise = stepTop - g0;
            if (rise > .2) {
              if (!glbBaseMat) glbBaseMat = new T.MeshLambertMaterial({ color: 0x8a8578 });
              for (let i = 0; i < n; i++) {
                const z = frontZ + .3 + i * depth;
                const top = g0 + rise * (n - i) / n;
                const bottom = Math.min(heightAt(it.x, z), top) - .15;
                const m = new T.Mesh(new T.BoxGeometry(w, top - bottom, depth), glbBaseMat);
                m.position.set(it.x, (top + bottom) / 2, z);
                m.name = 'glb_step'; m.castShadow = true; m.receiveShadow = true;
                if (glbBaseGrp) glbBaseGrp.add(m);
                C.addBox(it.x, z, w, depth, 0, bottom, top, 'foundation-stair');
              }
            }
          }
        }
      }
      list.length = 0;
    }
  }
  // Sobald meshopt fertig ist, bekommen die Ferngruppen ihre vereinfachte Geometrie.
  function refreshFar() {
    lodPending = false;
    if (!SW.Lod3D || !SW.Lod3D.geom) return;
    for (const [key, f] of farInsts) {
      const md = propMeta.get(key);
      if (!md) continue;
      const g = SW.Lod3D.geom(md.geomKey, 1, md.vs);
      if (g && g !== f.geometry) f.geometry = g;
    }
  }

  function treeKind(x, y, t) {
    const T = W().T, reg = W().regionAt(x, y);
    if (reg === 17) return 'sakura';
    // 0.99.1: Bambus nicht mehr als 3D-Modell. Die duennen dunklen Halme standen
    // wie schwarze Lichtsaeulen im Wald. Die Kachel bleibt, dort waechst jetzt Laub.
    if (t === T.BAMBOO) return 'broad';
    if (t === T.ASH || t === T.LAVA) return 'dead';
    if (t === T.SNOW) return 'pine';
    if (reg === 3 || reg === 9) return W().h(x, y, 12) > .45 ? 'maple' : 'pine'; // Westwaelder: roter Ahorn
    if (W().h(x, y, 11) > .82) return 'birch';                                    // helle Birken dazwischen
    return W().h(x, y, 3) < .55 ? 'pine' : 'broad';
  }
  // 0.99: Auch die kleinen Weltbauten bekommen ihr eigenes Modell. Vorher fielen
  // Zaeune, Ruinenmauern, Torii-Pfosten und Trainingspuppen auf 'house' zurueck und
  // standen als kleine Haeuser in der Landschaft (falsche Gebaeude, falsche Kollision).
  const S_KIND = { house: 'house', hut: 'hut', hall: 'hall', shrine: 'shrine', tent: 'tent', cave: 'cave',
    tower: 'watchtower_small', warehouse: 'warehouse', ruinhouse: 'house_b',
    fence: 'palisade', palisade: 'palisade', ruinwall: 'palisade', lintel: 'torii', pillar: 'pillar',
    dungeon_gate: 'gate_arch' };
  const SKIP_3D = { toriipost: 1, cage: 1, dummy: 1 };   // 2D-Deko ohne eigenes 3D-Modell
  // Modellart aus der Modellbibliothek (models.js); fehlt die Auskunft, gilt S_KIND.
  function buildingKind(s, v) {
    const Mdl = SW.Models;
    const basic = s.type === 'house' || s.type === 'hut' || s.type === 'hall' || s.type === 'shrine'
      || s.type === 'tent' || s.type === 'cave' || s.type === 'warehouse';
    if (basic && Mdl && typeof Mdl.buildingKind === 'function') {
      try { const k = Mdl.buildingKind(s.type, v); if (k && (!Mdl.has || Mdl.has(k))) return k; } catch (e) { /* Rueckfall */ }
    }
    const want = S_KIND[s.type];
    if (want) return want;
    return 'house';
  }
  // Hoehe in Welteinheiten (Fuss bis First). Quellen: Modellbibliothek, sonst SW.SCALE.
  // Auftrag 8: Haeuser deutlich groesser und hoeher, Tempel/Pagoden noch mehr.
  function buildingHeight(kind) {
    const Mdl = SW.Models;
    let h = 0;
    if (Mdl && typeof Mdl.buildingHeight === 'function') {
      try { h = +Mdl.buildingHeight(kind) || 0; } catch (e) { h = 0; }
    }
    if (!h) { const SC = SW.SCALE && SW.SCALE.house; h = (SC && SC[kind]) || 5.4; }
    // Keine versteckten Multiplikatoren mehr: SW.SCALE.house / Models.BUILDING_H ist die
    // endgueltige, dokumentierte Hoehe (docs/SCALE_GUIDE.md).
    return h;
  }
  // Grundflaeche des sichtbaren Modells (wie pushProp sie skaliert).
  function modelFoot(s) { return { hx: Math.max(1.1, s.w * .96) / 2, hz: Math.max(1.1, s.h * .96) / 2 }; }
  // Tiefster Gelaendepunkt unter dem Modell. Auf einer Kuppe stand ein Haus sonst
  // auf der Mitte und schwebte an den Raendern ueber dem Hang.
  function groundUnder(s) {
    const f = modelFoot(s), cx = s.x + s.w / 2, cz = s.y + s.h / 2;
    let h = heightAt(cx, cz);
    for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const v = heightAt(cx + q[0] * f.hx, cz + q[1] * f.hz);
      if (v < h) h = v;
    }
    return h;
  }
  function groundTop(s) {
    const f = modelFoot(s), cx = s.x + s.w / 2, cz = s.y + s.h / 2;
    let h = heightAt(cx, cz);
    for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const v = heightAt(cx + q[0] * f.hx, cz + q[1] * f.hz);
      if (v > h) h = v;
    }
    return h;
  }
  function groundSpan(x, z, hx, hz) {
    let lo = Infinity, hi = -Infinity;
    for (const q of [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
      const v = heightAt(x + q[0] * hx, z + q[1] * hz);
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    return { lo: lo, hi: hi };
  }
  // Masse je Modellart: Zaeune/Torii sind in ihrer eigenen Groesse gebaut, Haeuser
  // werden auf den Grundriss der Struktur skaliert.
  function modelSpec(kind, s) {
    if (kind === 'palisade') return { sx: Math.max(1, s.w / 3.2), sy: 1, sz: 1 };
    if (kind === 'torii') return { sx: Math.max(.7, s.w / 4), sy: 1.1, sz: 1 };
    if (kind === 'pillar') return { sx: 1, sy: Math.max(4, s.h * 2.5), sz: 1 };
    return { sx: Math.max(1.1, s.w * .96), sy: buildingHeight(kind), sz: Math.max(1.1, s.h * .96) };
  }

  // 0.91: Reisfeld? Flacher Wiesen-Plot (4x4) in Wassernaehe. Ergebnis wird je Plot
  // gemerkt, damit die 16 Kacheln nicht 16-mal rechnen.
  const PADDY = 6;                          // Plotgroesse in Kacheln (0.92: 6x6 statt 4x4)
  const paddyMemo = new Map();
  function paddyAt(x, y) {
    const key = x + ',' + y;
    if (paddyMemo.has(key)) return paddyMemo.get(key);
    const Wd = W(), T = Wd.T;
    let ok = false;
    const g = (i, j) => Wd.t(x + i, y + j) === T.GRASS && !Wd.solid(x + i, y + j);
    if (Wd.h(Math.floor(x / PADDY), Math.floor(y / PADDY), 73) < .34
        && g(0, 0) && g(PADDY - 1, 0) && g(0, PADDY - 1) && g(PADDY - 1, PADDY - 1) && g(2, 2) && g(3, 3)) {
      const hh = heightAt(x + 3, y + 3);
      let flat = hh > .5 && hh < 70;
      for (const p of [[0, 0], [PADDY, 0], [0, PADDY], [PADDY, PADDY], [3, 3]]) if (Math.abs(heightAt(x + p[0], y + p[1]) - hh) > .6) flat = false;
      if (flat) {
        for (let r = 4; r <= 12 && !ok; r += 4) for (let a = 0; a < 8 && !ok; a++) {
          const wx = Math.round(x + 3 + Math.cos(a / 8 * 6.2832) * r), wy = Math.round(y + 3 + Math.sin(a / 8 * 6.2832) * r);
          if (isWater(Wd.t(wx, wy))) ok = true;
        }
      }
    }
    paddyMemo.set(key, ok);
    return ok;
  }
  const paddyOrigin = (x, y) => paddyAt(Math.floor(x / PADDY) * PADDY, Math.floor(y / PADDY) * PADDY);

  // ---- Dorf-Dekoration (Auftrag 10) -------------------------------------
  // Kisten, Faesser, Baenke, Holzpiles und Marktstaende stehen einmal fest je Haus
  // (deterministisch aus der Position) und laufen durch dasselbe Instanz-System wie
  // Baeume und Felsen. Nichts davon liegt im Tuerkanal oder auf einer soliden Kachel.
  let decorList = null;
  function buildDecorList() {
    const Wd = W(), out = [];
    if (!Wd || !Wd.S) return out;
    const Mdl = SW.Models;
    const has = k => !Mdl || typeof Mdl.has !== 'function' || Mdl.has(k);
    const solidAt = (x, z) => !!(Wd.solid && Wd.solid(Math.floor(x), Math.floor(z)));
    const generic = ['crate_stack', 'barrel', 'woodpile', 'bench'].filter(has);
    const town = ['crate_stack', 'barrel', 'woodpile', 'bench', 'market_stall'].filter(has);
    for (const s of Wd.S) {
      if (!/^(house|hut|hall|shrine|warehouse)$/.test(s.type)) continue;
      const cx = s.x + s.w / 2, cz = s.y + s.h / 2, rr = Math.max(s.w, s.h) * .58 + 1.3;
      const temple = s.type === 'shrine' || s.type === 'hall';
      const kinds = temple ? ['lantern_stone', 'bench', 'barrel', 'woodpile'].filter(has) : generic;
      if (!kinds.length) continue;
      const n = temple ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const seed = Wd.h(Math.floor(s.x), Math.floor(s.y), 401 + i);
        const a = seed * 6.2832 + i * 1.7;
        const x = cx + Math.cos(a) * (rr + seed * 1.4), z = cz + Math.sin(a) * (rr * .9 + seed * 1.4);
        if (x < 2 || z < 2 || x > Wd.WIDTH - 3 || z > Wd.HEIGHT - 3) continue;
        if (solidAt(x, z)) continue;
        // Tuer und Weg vor dem Eingang frei halten.
        if (x > s.x + s.d0 - 1.2 && x < s.x + s.d1 + 2.2 && z > s.y + s.h - 2 && z < s.y + s.h + 3.2) continue;
        out.push({ kind: kinds[(i + Math.floor(seed * 11)) % kinds.length], x: x, z: z, r: seed * 6.28 });
      }
    }
    // Marktplatz und Brunnen am Dorfmittelpunkt (nur wo Platz ist).
    const c = Wd.CEN && Wd.CEN[0];
    if (c) {
      if (has('market_stall')) for (const o of [[-7, 6], [7, 6]]) {
        const x = c[0] + o[0], z = c[1] + o[1];
        if (!solidAt(x, z)) out.push({ kind: 'market_stall', x: x, z: z, r: o[0] < 0 ? .5 : -.5 });
      }
      if (has('well_stone')) {
        const x = c[0] + 1.5, z = c[1] + 9;
        if (!solidAt(x, z)) out.push({ kind: 'well_stone', x: x, z: z, r: 0 });
      }
    }
    return out;
  }
  function addDecor(x0, x1, y0, y1) {
    if (!decorList) decorList = buildDecorList();
    for (let i = 0; i < decorList.length; i++) {
      const d = decorList[i];
      if (d.x < x0 || d.x > x1 + 1 || d.z < y0 || d.z > y1 + 1) continue;
      pushProp(d.kind, d.kind, { x: d.x, y: heightAt(d.x, d.z) - .05, z: d.z, r: d.r, d: 1 }, 0);
    }
  }

  // ---- Kollision der Weltgebaeude (Auftrag 3/14) ------------------------
  // Die sichtbare Modellflaeche wird als Wand gemeldet: gleiche Position, gleiche
  // Groesse, Tuer auf der +z-Seite offen. Keine groesseren unsichtbaren Kaesten.
  // Die Kachelkollision aus js/world.js bleibt bestehen; diese Eintraege ergaenzen
  // sie fuer Spieler, Kamera und bewegliche Objekte im 3D-Stil.
  let colliderSig = '';
  function registerColliders() {
    const C = SW.Collide3D, Wd = W();
    if (!C || !C.addBox || !Wd || !Wd.S) return false;
    const last = Wd.S.length ? (Wd.S[Wd.S.length - 1].projectId || '') : '';
    const A3 = window.SW && SW.Assets3D;
    // GLB-Modelle koennen nach dem ersten Aufbau nachgeladen werden. Ihre Namen
    // gehoeren in die Signatur, sonst bliebe die alte 2D-Box fuer immer stehen.
    const loaded = A3 && A3.glbInfo ? A3.glbInfo().loaded.map(x => x.kind).join(',') : '';
    const sig = Wd.S.length + '|' + last + '|' + loaded;
    if (sig === colliderSig) return true;
    if (C.clear) { C.clear('world'); C.clear('world-roof'); }
    let n = 0;
    for (let i = 0; i < Wd.S.length; i++) {
      const s = Wd.S[i];
      if (!s || !s.solid || !(s.w >= 1) || !(s.h >= 1) || SKIP_3D[s.type]) continue;
      const v = Math.floor((s.v || 0) * 3.99), kind = buildingKind(s, v);
      if (kind === 'torii') continue;                       // Tor bleibt begehbar
      // Die 2D-Box bleibt als Fallback fuer Gebaeude ohne GLB-Klon (GLB_CAP).
      // Eigene GLB-Collider kommen zusaetzlich aus flushGlb und liefern die
      // feineren Waende, Treppen und Boeden.
      const spec = modelSpec(kind, s);
      // 0.99.64: Baukastenmodelle werden auf ihre sichtbare Flaeche skaliert; die
      // 3D-Collider muessen dieselbe Flaeche nutzen (sonst unsichtbare Wand im Norden).
      const br = (s.btype && SW.World && SW.World.modelRect3D) ? SW.World.modelRect3D(s) : null;
      const cx = br ? (br.x0 + br.x1) / 2 : s.x + s.w / 2, cz = br ? (br.y0 + br.y1) / 2 : s.y + s.h / 2;
      // Mit eigenem GLB steht das Gebaeude auf dem hoechsten Punkt (groundTop).
      // Die 2D-Waende bleiben trotzdem ab dem tiefsten Punkt stehen: sonst koennte
      // der Spieler unter dem angehobenen Haus durchlaufen. Das Dach kommt aus dem GLB.
      const useGlb = !!(A3 && A3.glb && A3.glb(kind));
      // Der Holz-Zaun ist rund 1,35 Einheiten hoch; der Collider muss dazu passen.
      const y0 = groundUnder(s) - .3, y1 = y0 + (kind === 'palisade' ? 1.62 : Math.max(1.2, spec.sy));
      const hx = br ? br.w / 2 : Math.max(.6, s.w * .96) / 2, hz = br ? br.d / 2 : Math.max(.6, s.h * .96) / 2;
      if (kind === 'pillar') { C.addBox(cx, cz, .8, .8, 0, y0, y1, 'world'); n++; continue; }
      if (!s.door) {
        C.addBox(cx, cz, hx * 2, hz * 2, 0, y0, y1, 'world'); n++;
        C.addBox(cx, cz, hx * 2, hz * 2, 0, y0 + Math.max(.4, spec.sy * .74), y1, 'world-roof'); n++;
        continue;
      }
      const t = .22, gap0 = s.x + s.d0, gap1 = s.x + s.d1 + 1, fz = cz + hz - t / 2;
      C.addBox(cx, cz - hz + t / 2, hx * 2, t, 0, y0, y1, 'world'); n++;                 // hinten
      C.addBox(cx - hx + t / 2, cz, t, hz * 2, 0, y0, y1, 'world'); n++;                 // links
      C.addBox(cx + hx - t / 2, cz, t, hz * 2, 0, y0, y1, 'world'); n++;                 // rechts
      const lw = gap0 - (cx - hx), rw = (cx + hx) - gap1;
      if (lw > .05) { C.addBox(cx - hx + lw / 2, fz, lw, t, 0, y0, y1, 'world'); n++; }   // vorne links
      if (rw > .05) { C.addBox(gap1 + rw / 2, fz, rw, t, 0, y0, y1, 'world'); n++; }     // vorne rechts
      if (useGlb) { // Dach auf der angehobenen Basis des Editor-Gebaeudes
        const top = groundTop(s);
        C.addBox(cx, cz, hx * 2, hz * 2, 0, top + Math.max(.4, spec.sy * .74), top + Math.max(1.2, spec.sy), 'world-roof'); n++;
      } else {
        C.addBox(cx, cz, hx * 2, hz * 2, 0, y0 + Math.max(.4, spec.sy * .74), y1, 'world-roof'); n++;
      }
    }
    // Windmuehle der Reisanlage (js/ricefields.js): eigener fester Koerper.
    if (SW.Rice && SW.Rice.solids) for (const s of SW.Rice.solids) {
      const y0 = heightAt(s.x, s.z) - .3;
      C.addBox(s.x, s.z, s.w, s.d, 0, y0, y0 + s.h, 'world'); n++;
    }
    colliderSig = sig; V.colliders = n;
    return true;
  }

  function buildProps(x0, x1, y0, y1) {
    const Wd = W(), T = Wd.T, glowList = [];
    registerColliders();
    // Chunk-Neuaufbau: alte Baukasten-Meshes entfernen. Die Geometrie kommt aus dem
    // Cache von SW.Buildings und bleibt gueltig, darum hier nicht entsorgen.
    if (bldGrp) while (bldGrp.children.length) bldGrp.remove(bldGrp.children[0]);
    const lists = { pine: [], broad: [], sakura: [], dead: [], bamboo: [], rock: [], pillar: [], birch: [], maple: [], grass: [], flower: [], snowcap: [], blossom: [], petal: [], snowpatch: [],
      paddy: [], canal: [], terrace: [], farmpath: [], windmill: [], jizo: [], teahouse: [], sekisho: [], matsuri: [], onsen: [], palisade: [] };
    const sk = (SW.Seasons && SW.Seasons.key) ? SW.Seasons.key() : '';
    const winter = sk === 'winter', spring = sk === 'spring';
    const near2 = (x, y) => (x + .5 - px) * (x + .5 - px) + (y + .5 - py) * (y + .5 - py);
    for (let y = Math.max(0, y0); y <= Math.min(Wd.HEIGHT - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(Wd.WIDTH - 1, x1); x++) {
        const o = Wd.o(x, y);
        const h = Wd.h(x, y, 7), xf = x + .5, zf = y + .5;
        const sf = surf(xf, zf), y0h = sf.h;
        if (!o) {
          // Im Turmgrundriss waechst kein Bodendekor. heightAt liefert dort die
          // Etagenhoehe; ohne diese Sperre standen Gras und Blumen auf der Plattform.
          if (SW.Towers && SW.Towers.towerAt && SW.Towers.towerAt(xf, zf)) continue;
          // Reisflaechen bleiben frei von Gras und Blumen (js/ricefields.js).
          if (SW.Rice && SW.Rice.inside && SW.Rice.inside(xf, zf)) continue;
          const tt = Wd.t(x, y);
          // 0.91: Reisfeld als Plot mit Zulauf, nur flach und in Wassernaehe (0.92: 6x6).
          if ((x % PADDY) === 0 && (y % PADDY) === 0 && paddyAt(x, y)) {
            const ph = heightAt(x + 3, y + 3) - .07, c = PADDY / 2;
            lists.paddy.push({ x: x + c, y: ph, z: y + c, sx: PADDY, sy: 1, sz: PADDY, r: 0, d: near2(x, y) });
            lists.canal.push({ x: x + (Wd.h(x, y, 87) > .5 ? -.6 : PADDY + .6), y: ph + .08, z: y + c, sx: PADDY + .2, sy: 1, sz: 1, r: Math.PI / 2, d: near2(x, y) + .4 });
          }
          // 0.92: Onsen (heisse Quelle) selten auf flacher Wiese im Hoehenland.
          if ((x & 1) === 0 && (y & 1) === 0 && tt === Wd.T.GRASS && !paddyOrigin(x, y)) {
            const oh = heightAt(x + 2, y + 2);
            if (oh > 18 && oh < 95 && Wd.h(x >> 2, y >> 2, 137) > .985
                && Math.abs(heightAt(x + 4, y + 2) - oh) < .5 && Math.abs(heightAt(x + 2, y + 4) - oh) < .5
                && !Wd.solid(x + 4, y + 2) && !Wd.solid(x + 2, y + 4))
              lists.onsen.push({ x: x + 2, y: oh - .04, z: y + 2, r: Wd.h(x, y, 139) * 6.28, d: near2(x, y) });
          }

          if (paddyOrigin(x, y)) continue;                 // im Feld waechst kein Gras
          // Bodendekor: Gras und Blueten fuellen die leeren Wiesen- und Waldflaechen.
          if (tt === Wd.T.GRASS || tt === Wd.T.FOREST) {
            // 0.91: Wegrand - Jizo-Statue, Teehaus und Grenzposten (Sekisho).
            const dr = Wd.roadDist ? Wd.roadDist(xf, zf) : 99;
            if (tt === Wd.T.GRASS && dr > 1.2 && dr < 2.7 && Wd.h(x, y, 71) > .5) {
              const rv = Wd.h(x, y, 91);
              if (rv < .015) lists.jizo.push({ x: xf, y: y0h, z: zf, r: Wd.h(x, y, 97) * 6.28, d: near2(x, y) });
              else if (rv > .9975) lists.teahouse.push({ x: xf, y: y0h - .06, z: zf, r: (Wd.h(x, y, 99) - .5) * 1.4, d: near2(x, y) });
              else if (rv > .9992) lists.sekisho.push({ x: xf, y: y0h - .06, z: zf, r: (Wd.h(x, y, 101) - .5) * 1.2, d: near2(x, y) });
            }
            const q = Wd.h(x, y, 21);
            if (q < .3) {
              lists.grass.push({ x: xf, y: y0h, z: zf, r: h * 6.28, sx: .8 + h * .6, sy: .7 + Wd.h(x, y, 23) * .8, sz: .8 + h * .6, d: near2(x, y), n: [sf.nx, sf.ny, sf.nz] });
              // Winter: Schneeflecken zwischen dem Gras.
              if (winter && Wd.h(x, y, 41) > .45) lists.snowpatch.push({ x: xf, y: y0h + .03, z: zf, r: h * 6.28, sx: 1 + h * 1.1, sy: 1, sz: 1 + h * 1.1, d: near2(x, y) + .2, n: [sf.nx, sf.ny, sf.nz] });
            }
            else if (q > .945) lists.flower.push({ x: xf, y: y0h, z: zf, r: h * 6.28, sx: .8 + h * .5, sy: .8 + h * .5, sz: .8 + h * .5, d: near2(x, y), n: [sf.nx, sf.ny, sf.nz] });
          }
          continue;
        }
        if (o === Wd.O.TREE) {
          const k = treeKind(x, y, Wd.t(x, y)), s = .82 + h * .5, syv = .85 + Wd.h(x, y, 9) * .55;
          // 0.99.1: Baeume sind 2-3x so hoch wie die Spielfigur (1,7 Einheiten), also
          // 3,4-5,1 Einheiten. Vorher waren die Modelle 7-14 Einheiten hoch und wirkten
          // neben dem Spieler wie tuermhohe schwarze Saeulen ("Lichtstrahlen").
          const big = Wd.h(x, y, 61) < .08 ? 1.12 : 1;
          const mh = SW.Models.propHeight ? SW.Models.propHeight(k, Math.floor(h * 6.99)) : 8.5;
          const want = (4.0 + Wd.h(x, y, 9) * 1.4) * big;      // Zielhoehe in Welt-Einheiten
          const f = Math.max(.18, Math.min(1.2, want / Math.max(.5, mh * syv)));
          lists[k].push({ x: xf, y: y0h - .05, z: zf, r: h * 6.28, sx: s * f, sy: syv * f, sz: s * f, d: near2(x, y) });
          const giant = big; // Blueten und Schatten rechnen mit derselben Groesse
          // Fruehling: feste rosa Blueten am Baumkopf (nicht nur Wetterpartikel).
          const th = want;
          if (spring && h > .42) lists.blossom.push({ x: xf, y: y0h + th * .52, z: zf, r: h * 6.28, sx: s * giant * .8, sy: s * giant * .6, sz: s * giant * .8, d: near2(x, y) });
          // Fruehling: Bluetenteppich auf dem Boden unterm Baum.
          if (spring && h > .35) lists.petal.push({ x: xf + (Wd.h(x, y, 31) - .5) * 1.2, y: heightAt(xf, zf) + .03, z: zf + (Wd.h(x, y, 37) - .5) * 1.2, r: h * 6.28, sx: 1 + h * .9, sy: 1, sz: 1 + h * .9, d: near2(x, y) + .3, n: [sf.nx, sf.ny, sf.nz] });
        } else if (o === Wd.O.BAMBOO) {
          // 0.99.1: Bambusgroves als normales Laub zeichnen (keine duennen Halme).
          lists.broad.push({ x: xf, y: y0h - .05, z: zf, r: h * 6.28, sx: .9, sy: .9, sz: .9, d: near2(x, y) });
        } else if (o === Wd.O.BOULDER) {
          const rsy = .7 + Wd.h(x, y, 5) * .6;
          lists.rock.push({ x: xf, y: y0h, z: zf, r: h * 6.28, sx: .8 + h * .7, sy: rsy, sz: .8 + h * .7, d: near2(x, y), n: [sf.nx * .6, sf.ny, sf.nz * .6] });
          // Winter: weisse Kappe auf dem Findling.
          if (winter) lists.snowpatch.push({ x: xf, y: y0h + rsy * .74, z: zf, r: h * 6.28, sx: .7 + h * .55, sy: 1, sz: .7 + h * .55, d: near2(x, y) + .1 });
        } else if (o === Wd.O.PILLAR) {
          // Karst-Saeulen (models.js propPillar: Radius 1, Hoehe 1): sy = Hoehe in Einheiten.
          // Nur im Hochgebirge riesig, sonst kleine Felsnadel.
          const big = ampAt(x, y) > 120;
          lists.pillar.push({ x: xf, y: y0h - .2, z: zf, r: h * 6.28, d: near2(x, y),
            sx: (big ? 1.6 + h * 2.2 : .8 + h * .5) * 1.05, sz: (big ? 1.6 + Wd.h(x, y, 43) * 2.2 : .8 + h * .5) * 1.05,
            sy: big ? 150 + Wd.h(x, y, 47) * 230 : 30 + h * 55 });
        }
      }
    }
    // Reisanlagen (js/ricefields.js): Felder, Terrassen, Kanaele, Wege, Windmuehle.
    if (SW.Rice && SW.Rice.props) {
      const rp = SW.Rice.props(x0, x1, y0, y1);
      for (let i = 0; i < rp.length; i++) {
        const p = rp[i], l = lists[p.k];
        if (l) l.push({ x: p.x, y: p.y, z: p.z, sx: p.sx, sy: p.sy, sz: p.sz, r: p.r, d: near2(p.x, p.z) });
      }
    }
    // Heisse Quellen merken: ihr Dampf kommt aus dem Partikelvorrat (updateParticles).
    if (lists.onsen.length) { onsenPts.length = 0; for (const o of lists.onsen) onsenPts.push(o); }
    // Budget reicht nicht fuer den ganzen Ring: die naechsten Bäume gewinnen, nicht die
    // ersten in Leserichtung. So steht jede blockierende Kachel auch als Modell in Sicht.
    for (const k in lists) {
      const l = lists[k], cap = capFor(k);
      if (l.length > cap) { l.sort((a, b) => a.d - b.d); l.length = cap; }
      for (const it of l) pushProp(k, k, it);
    }
    // Gebaeude: Modell je Typ, Grundflaeche w x h, Hoehe je Typ.
    if (Wd.S) for (let i = 0; i < Wd.S.length; i++) {
      const s = Wd.S[i];
      if (s.x + s.w < x0 || s.x > x1 || s.y + s.h < y0 || s.y > y1) continue;
      const v = Math.floor((s.v || 0) * 3.99);
      if (SKIP_3D[s.type]) continue;
      const kind = buildingKind(s, v), spec = modelSpec(kind, s);
      const cx = s.x + s.w / 2, cz = s.y + s.h / 2;
      const sy = spec.sy;
      // Phase 4 (0.99.30): neuer Gebaeudetyp aus dem modularen Baukasten. Ein Mesh,
      // ein Material, Grundriss und Tuer kommen weiter aus js/world.js.
      if (s.btype && window.SW && SW.Buildings && window.THREE) {
        try {
          const b = SW.Buildings.build(s.btype, s.v || 0);
          if (b && b.geometry && bldGrp) {
            const k = Math.min((s.w - .5) / Math.max(.1, b.w), (s.h - .5) / Math.max(.1, b.d));
            const mesh = new (window.THREE.Mesh)(b.geometry, SW.Models.material());
            mesh.scale.set(k, k, k);
            // Tuer liegt auf +z (Sueden). Das Modell bis an die Suedwand schieben,
            // damit der sichtbare Eingang und die Kollisionsluecke dieselbe Stelle haben.
            mesh.position.set(cx, groundUnder(s) - .12, cz + Math.max(0, (s.h - b.d * k) / 2));
            mesh.rotation.y = 0;
            mesh.castShadow = true; mesh.receiveShadow = true;
            mesh.userData.kind = 'landmark';
            mesh.userData.room = s;
            mesh.userData.meta = { k: k, w: b.w, d: b.d, doorW: b.door.w };
            bldGrp.add(mesh);
            // Tuerbreite: sichtbare Oeffnung und Kollisionsluecke angleichen.
            const gap = Math.max(1, Math.min(s.w - 2, Math.round(b.door.w * k)));
            const d0 = Math.floor((s.w - gap) / 2);
            if (s.d0 !== d0 || s.d1 !== d0 + gap - 1) { s.d0 = d0; s.d1 = d0 + gap - 1; }
            continue;
          }
        } catch (e) { /* Baukasten-Fehler: Standardmodell unten */ }
      }
      if (!/palisade|torii|pillar/.test(kind)) lastHouseSy = sy;
      // Fuss in die tiefste Stelle unter dem Modell: kein Schweben am Hang, kein Spalt.
      // Zelte stehen auf ihrer Bodenschuerze, nicht 18 cm im Boden.
      const by = groundUnder(s) - (kind === 'tent' ? 0 : .18);
      const A3 = window.SW && SW.Assets3D;
      const useGlb = !!(A3 && A3.glb && A3.glb(kind));
      // Zaeune liegen laengs: senkrechte Abschnitte werden gedreht und auf die lange Seite skaliert.
      const pal = kind === 'palisade';
      const long = Math.max(s.w, s.h);
      pushProp(kind, kind, { x: cx, y: by, z: cz, sx: pal ? Math.max(1, long / 3.2) : spec.sx, sy, sz: spec.sz, r: pal && s.h > s.w ? Math.PI / 2 : 0, slope: useGlb, doorW: s.door ? s.d1 + 1 - s.d0 : 0 }, v);
      // Winter: weisse Schneehaube auf dem Dach (nur echte Gebaeude).
      if (winter && kind !== 'cave' && kind !== 'tent' && !/palisade|torii|pillar/.test(kind))
        pushProp('snowcap', 'snowcap', { x: cx, y: by + sy * .68, z: cz, sx: Math.max(1.1, s.w) * 1.04, sy: sy * .5, sz: Math.max(1.1, s.h) * 1.04, r: 0 });
      // Warme Fenster: mittig in der vorderen Fassade, Hoehe nach Gebaeude.
      if (/^(house|hall|temple|warehouse|ruinhouse)/.test(kind)) glowList.push({ x: cx, y: by + sy * .42, z: cz + s.h * .47 });
      // 0.92: Bambus-Palisade an der Seite mancher Gehoefte (Dorfrand).
      if ((s.type === 'house' || s.type === 'hut') && Wd.h(Math.floor(cx), Math.floor(cz), 141) > .45) {
        const fx = cx - s.w / 2 - .85;
        pushProp('palisade', 'palisade', { x: fx, y: heightAt(fx, cz) - .05, z: cz, r: Math.PI / 2, d: near2(fx, cz) }, Math.floor((s.v || 0) * 1.99));
      }
      // 0.92.1: Matsuri-Buehne an jedem Schrein/Tempel (Festplatz).
      if (s.type === 'shrine' || s.type === 'hall') {
        const mx = cx + s.w * .9 + 4, mz = cz + 1;
        pushProp('matsuri', 'matsuri', { x: mx, y: heightAt(mx, mz) - .05, z: mz, r: (s.v || 0) * 1.4 + Math.PI, d: near2(mx, mz) }, Math.floor((s.v || 0) * 3.99));
      }
      // 0.91: Schrein-Eingang - Komainu-Paar davor, Chozuya (Waschbecken) seitlich.
      if (s.type === 'shrine' || s.type === 'hall') {
        const fz = cz + s.h / 2 + 1.1;
        for (const sd of [-1, 1]) {
          const kx = cx + sd * Math.max(1.4, s.w * .3);
          pushProp('komainu', 'komainu', { x: kx, y: heightAt(kx, fz), z: fz, r: sd > 0 ? -.55 : .55, sx: 1.45, sy: 1.45, sz: 1.45, d: near2(kx, fz) }, v);
        }
        const chx = cx - s.w / 2 - 1.2, chz = cz + s.h * .15;
        pushProp('chozuya', 'chozuya', { x: chx, y: heightAt(chx, chz), z: chz, r: (s.v || 0) * 1.2, sx: 1.25, sy: 1.25, sz: 1.25, d: near2(chx, chz) }, 0);
      }
    }
    // Phase 7 (0.99.33): Tiere einmal an die Szene haengen; sie bewegen sich selbst.
    if (SW.Wildlife && SW.Wildlife.attach3d && scene && !V._wildAttached) {
      V._wildAttached = 1;
      try { SW.Wildlife.attach3d(scene, heightAt); } catch (e) { V._wildAttached = 0; }
    }
    // Dorf-Dekoration (Kisten, Faesser, Baenke, Markt, Brunnen) im selben Durchlauf.
    addDecor(x0, x1, y0, y1);
    flushProps();
    // Beim Chunk-Neuaufbau wurden die Instanzmatrizen neu geschrieben: das ausgeblendete
    // Haus erneut ausblenden, sonst blitzt es fuer ein Bild auf.
    if (roomGrp && roomGrp.userData && roomGrp.userData.room) hideOuter(roomGrp.userData.room);
    applyPropSeason();
    // Warme Fenster: nur nachts sichtbar.
    let n = 0;
    for (const g of glowList) {
      if (n >= glow.instanceMatrix.count) break;
      dummy.o.position.set(g.x, g.y, g.z); dummy.o.rotation.set(0, 0, 0); dummy.o.scale.set(1, 1, 1);
      dummy.o.updateMatrix(); glow.setMatrixAt(n++, dummy.o.matrix);
    }
    glow.count = n; glow.instanceMatrix.needsUpdate = true;
  }

  // ---- Figuren und Dinge (S4) ------------------------------------------
  // Pool je Sorte: Koerper werden einmal gebaut, pro Frame nur gesetzt/versteckt.
  const pool = {}, t0 = { v: 0 };
  function put(key, factory, x, z, y, ry) {
    let p = pool[key] || (pool[key] = { arr: [], n: 0, make: factory });
    let m = p.arr[p.n];
    if (!m) {
      m = p.make();
      // Truhen, Schreine, Altar, Tor: Schatten einmal setzen, nicht je Bild.
      if (m.traverse) m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      p.arr.push(m); thingGrp.add(m);
    }
    m.visible = true; m.position.set(x, y, z); m.rotation.y = ry || 0;
    p.n++;
    return m;
  }
  function recycle() { for (const k in pool) { const p = pool[k]; for (let i = p.n; i < p.arr.length; i++) p.arr[i].visible = false; p.n = 0; } }
  const faceTo = (dx, dz) => Math.atan2(-dx, -dz);
  // Dieselbe Zuordnung wie SW.Models.figure: eine Quelle fuer Welt und Modell.
  // So bekommt boss_oni den Oni-Koerper, boss_warden bleibt der Waechter.
  function enemyKey(t) {
    const M = SW.Models;
    return 'enemy:' + (M && M.figureKind ? M.figureKind(t) : 'bandit');
  }
  // Quest-Marker in 3D (0.99.0): dieselbe Regel wie in js/render.js (Q.mark), nur als
  // Sprite ueber dem Kopf. Zwei Texturen (! neu, ? abgeben), kein Light, keine Saeule.
  const qmMat = {};
  function questMarker(kind) {
    const T = window.THREE;
    let m = qmMat[kind];
    if (!m) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g2 = c.getContext('2d');
      g2.fillStyle = kind === 2 ? '#6fd36f' : '#f2c14e';
      g2.beginPath(); g2.moveTo(32, 2); g2.lineTo(62, 32); g2.lineTo(32, 62); g2.lineTo(2, 32); g2.closePath(); g2.fill();
      g2.fillStyle = '#1a1208'; g2.font = '700 34px sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillText(kind === 2 ? '?' : '!', 32, 34);
      const tx = new T.CanvasTexture(c); tx.needsUpdate = true;
      m = qmMat[kind] = new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false });
    }
    const sp = new T.Sprite(m); sp.scale.set(.48, .48, .48); return sp;
  }
  function updateThings(t) {
    if (!SW.Player) return;
    const p = SW.Player, R = THING_R, near = (x, y) => Math.abs(x - p.x) < R && Math.abs(y - p.y) < R;
    const H = (x, y) => heightAt(x, y);
    const C = SW.Combat, I = SW.Inv, S = SW.Shop, Sh = SW.Shrines, Ga = SW.Gather, Se = SW.Seals, In = SW.Inscriptions;
    try {
      if (C && C.spots) for (const e of C.spots) {
        // Tote Gegner bleiben 1,4 s als Leiche stehen; danach raeumt recycle() sie weg.
        const dying = e.dead && (!deadAt.has(e) || t - deadAt.get(e) < 1.4);
        if (e.dead && !deadAt.has(e)) deadAt.set(e, t);
        if (!near(e.x, e.y) || (C.on && !C.on(e) && !dying)) continue;
        const fk = enemyKey(e.type).slice(6);
        // Animations-Pilot: nur NPC, Bandit und Oni haben geriggte Pilotmodelle.
        const rk = (SW.Rig3D && SW.Rig3D.has) ? (SW.Rig3D.has(fk) ? fk : '') : '';
        const key = enemyKey(e.type) + (rk ? ':rig' : '');
        // Trefferfunken und der letzte Atemzug eines Gegners: nur Anzeige, kein Spielwert.
        const fl = e.w ? (e.w.flash || 0) : 0, lastFl = flashSeen.get(e) || 0;
        if (fl > .08 && lastFl <= .08 && !e.dead) emit('spark', e.x, H(e.x, e.y) + 1.05, e.y, { n: 9 });
        flashSeen.set(e, fl);
        if (e.dead && !deadSeen.has(e)) {
          deadSeen.add(e);
          emit('smoke', e.x, H(e.x, e.y) + .7, e.y, { n: 8, size: 1.2 });
          emit('glow', e.x, H(e.x, e.y) + 1, e.y, { n: 12 });
          if (SW.Phys3D && SW.Phys3D.debris) SW.Phys3D.debris(e.x, H(e.x, e.y) + .9, e.y, 4, { color: 0x8a3a2a, size: .10, life: 1.6 });
        }
        const m = put(key, () => (rk ? SW.Rig3D.figure(rk) : null) || SW.Models.figure(e.type === 'shadow' ? 'shadow' : e.type), e.x, e.y, H(e.x, e.y), faceTo(p.x - e.x, p.y - e.y));
        if (SW.RigVariants && m.userData && !m.userData.variant) {
          m.userData.variant = 1;
          try { SW.RigVariants.apply(m, SW.RigVariants.style(e.type, Math.floor((e.x || 0) * 7 + (e.y || 0)))); } catch (err) { /* Fallback bleibt */ }
        }
        const rig = m.userData && m.userData.rig;
        if (rig) {
          // Tod und Treffer sind einmalige Clips; Idle laeuft als Grundlage weiter.
          if (e.dead) rig.play('Death', { once: true, clamp: true });
          else if (rig.state() === 'Death') rig.revive();
          else if (fl > .08 && lastFl <= .08) rig.play('Hit', { once: true });
          else if (rig.state() === '') rig.play('Idle');
        } else if (m.userData.legs && m.userData.legs.length) { const s = Math.sin(t * 3 + e.x) * .18; m.userData.legs[0].rotation.x = s; m.userData.legs[1].rotation.x = -s; }
        if (!rig && m.userData.idle) m.userData.idle(t, 0);
      }
      if (I && I.chests) for (const e of I.chests) {
        if (!near(e.x, e.y)) continue;
        put('chest', () => SW.Models.thing('chest'), e.x, e.y, H(e.x, e.y), (W().h(Math.floor(e.x), Math.floor(e.y), 4) || 0) * 6.28);
      }
      if (S && S.npcs) for (const e of S.npcs) {
        if (!near(e.x, e.y) || (S.on && !S.on(e))) continue;
        const v = Math.floor((W().h(Math.floor(e.x), Math.floor(e.y), 5) || 0) * 6);
        // Im Haus steht der NPC auf der sichtbaren Bodenplatte, nicht auf dem Gelaende
        // darunter (sonst verschwindet er bei Hanglage im Boden).
        const rf = V.roomFloorAt(e.x, e.y);
        const ny = rf === null ? H(e.x, e.y) : Math.max(H(e.x, e.y), rf + .1);
        const nrig = !!(SW.Rig3D && SW.Rig3D.has && SW.Rig3D.has('npc'));
        const nm = put('npc' + v + (nrig ? ':rig' : ''), () => (nrig ? SW.Rig3D.figure('npc', { v: v }) : null) || SW.Models.figure('npc', { v }), e.x, e.y, ny, (W().h(Math.floor(e.x), Math.floor(e.y), 6) || 0) * 6.28);
        // Phase 5 (0.99.31): Kleidung, Hut und Accessoire je Rolle und Saat.
        if (SW.RigVariants && nm.userData && !nm.userData.variant) {
          nm.userData.variant = 1;
          try { SW.RigVariants.apply(nm, SW.RigVariants.style(e.role || 'npc', v)); } catch (err) { /* Fallback bleibt */ }
        }
        if (nm.userData && nm.userData.rig && nm.userData.rig.state() !== 'Idle') nm.userData.rig.play('Idle');
        // Questmarker ueber dem Kopf (2D: js/render.js). Innen nur, wenn der Raum offen ist.
        const mk = SW.Quests && SW.Quests.mark ? SW.Quests.mark(e.id) : 0;
        if (mk && (!e.in || rf !== null)) put('qmark' + mk, () => questMarker(mk), e.x, e.y, ny + 2.0, 0);
      }
      // Schreinplaetze (0.99.26): das neue Nagare-/Kasuga-Modell aus models.js.
      if (Sh && Sh.list) for (const e of Sh.list) if (near(e.x, e.y)) {
        const sv = Math.floor((W().h(Math.floor(e.x), Math.floor(e.y), 5) || 0) * 1.99);
        const A3 = window.SW && SW.Assets3D, proto = A3 && A3.glb && A3.glb('shrine');
        const key = 'shrine' + (proto ? 'glb' : sv);
        put(key, () => proto ? proto.clone(true) : new (window.THREE.Mesh)(SW.Models.prop('shrine', { v: sv }), SW.Models.material()), e.x, e.y, H(e.x, e.y) - .03, ((e.x * 7.31 + e.y * 3.17) % 3.14) * .8);
      }
      if (Se) {
        if (Se.altarVisible && Se.altarVisible() && !Se.isDeposited() && near(Se.altar.x, Se.altar.y)) put('altar', () => SW.Models.thing('altar'), Se.altar.x, Se.altar.y, H(Se.altar.x, Se.altar.y), 0);
        if (Se.isOpen && Se.isOpen() && near(Se.portal.x, Se.portal.y)) put('portal', () => SW.Models.thing('portal'), Se.portal.x, Se.portal.y, H(Se.portal.x, Se.portal.y), 0);
      }
      if (In) {
        if (In.list) for (const e of In.list) if (!In.isFound(e.id) && near(e.x, e.y)) put('inscription', () => SW.Models.thing('inscription'), e.x, e.y, H(e.x, e.y), 0);
        if (In.gateVisible && In.gateVisible() && near(In.gate.x, In.gate.y)) put('gate', () => SW.Models.thing('gate'), In.gate.x, In.gate.y, H(In.gate.x, In.gate.y), 0);
      }
      if (Ga && Ga.pickups) {
        const list = Ga.pickups(p.x - R, p.x + R, p.y - R, p.y + R) || [];
        for (const e of list) {
          if (!loaded(e.x, e.y)) continue; // Boden noch nicht geladen: nichts anzeigen
          const pk = e.kind || 'coin';
          const m = put('pickup-' + pk, () => (SW.Models.pickup ? SW.Models.pickup(pk) : SW.Models.thing('pickup')), e.x + .5, e.y + .5, H(e.x + .5, e.y + .5) + Math.sin(t * 2 + e.y) * .06, t * 1.2);
          if (m) m.rotation.y = t * 1.4;
        }
      }
    } catch (err) { /* fehlende Modullisten duerfen das Bild nicht stoppen */ }
  }

  // ---- Tag und Nacht (S5) ----------------------------------------------
  // z = Zenitfarbe der Himmelskuppel (oben), s = Horizont/Nebel. Ohne eigene Zenitfarbe
  // wurde der Himmel grau, weil die Hemisphaerenfarbe fast weiss ist.
  const SKY = [
    // 0.97.0: Nacht deutlich heller (Mondlicht statt fast schwarzem Boden), Tag wie vorher.
    { h: 0, s: 0x5a7098, z: 0x1e2c50, sun: 0xdae6ff, si: 1.18, hi: 1.85, hs: 0x7c92ba, hg: 0x424a38 },
    { h: 5, s: 0x647aa0, z: 0x243358, sun: 0xdce8ff, si: 1.18, hi: 1.85, hs: 0x8096bc, hg: 0x454d3a },
    { h: 7, s: 0xd8a888, z: 0x3d5a8c, sun: 0xffd0a0, si: .80, hi: .85, hs: 0xd8c4b0, hg: 0x40412f },
    { h: 12, s: 0xbcd0e2, z: 0x2f6ab0, sun: 0xfff0d8, si: 1.15, hi: 1.05, hs: 0xd8e6f2, hg: 0x40412f },
    { h: 17, s: 0xe0ab74, z: 0x2f4d80, sun: 0xffc890, si: 1.00, hi: .95, hs: 0xe0c8b0, hg: 0x3a3a2a },
    { h: 19, s: 0x7a5a6c, z: 0x2b2548, sun: 0xd88a70, si: .55, hi: .82, hs: 0x80687a, hg: 0x24241c },
    { h: 21, s: 0x5c729a, z: 0x203054, sun: 0xd8e4ff, si: 1.18, hi: 1.85, hs: 0x7a90b8, hg: 0x404836 },
    { h: 24, s: 0x5a7098, z: 0x1e2c50, sun: 0xdae6ff, si: 1.18, hi: 1.85, hs: 0x7c92ba, hg: 0x424a38 }
  ];
  const cA = { s: null, z: null, sun: null, hs: null, hg: null }, cB = { s: null, z: null, sun: null, hs: null, hg: null };
  function applySky() {
    if (!scene) return;
    const T = window.THREE, h = (SW.Time && Number.isFinite(SW.Time.h) ? SW.Time.h : 12);
    let i = 0; while (i < SKY.length - 1 && SKY[i + 1].h <= h) i++;
    const a = SKY[i], b = SKY[Math.min(i + 1, SKY.length - 1)];
    const f = b.h === a.h ? 0 : clamp((h - a.h) / (b.h - a.h), 0, 1);
    for (const k in cA) { if (!cA[k]) cA[k] = new T.Color(); if (!cB[k]) cB[k] = new T.Color(); cA[k].setHex(a[k]); cB[k].setHex(b[k]); cA[k].lerp(cB[k], f); }
    scene.background.copy(cA.s); scene.fog.color.copy(cA.s); rd.setClearColor(cA.s, 1);
    hemi.color.copy(cA.hs); hemi.groundColor.copy(cA.hg);
    sun.color.copy(cA.sun);
    const ang = (h - 6) / 12 * Math.PI; // Sonne von Ost nach West
    // Richtung merken: die Lampe selbst stellt frame() jeden Bild ueber den Spieler
    // (sonst wandert der Schattenkasten aus dem Bild).
    if (!sunDirV) sunDirV = new T.Vector3();
    // Mindestens 34 hoch: bei ganz flacher Sonne lag der Boden fast im Dunkeln.
    sunDirV.set(Math.cos(ang) * 55, Math.max(34, Math.sin(ang) * 70), 24).normalize();
    sun.position.set(sunDirV.x * 70, sunDirV.y * 70, sunDirV.z * 70);
    // Nacht: Fenster glaenzen, Wasser dunkler.
    // Nacht aus der echten Sonnenhoehe (sin), nicht aus cos: cos war am Abend am groessten.
    // Mittag ergibt damit 0 (keine Fenster, kein Mond, keine Sterne am Tag).
    const night = clamp(.5 - Math.sin(ang) * .8, 0, 1);
    nightAmt = night;
    // Wetter (js/weather.js): Nebel, Licht und Wolken greifen in Himmel und Nebel ein.
    let wm = null;
    try { wm = SW.Weather && SW.Weather.mod ? SW.Weather.mod() : null; } catch (e) { wm = null; }
    const fogMul = wm && wm.fogMul > 0 ? wm.fogMul : 1, lightMul = wm && wm.lightMul > 0 ? wm.lightMul : 1;
    // Jahreszeit faerbt das Terrain-Material (Gras/Wald); Wasser und Stein nehmen es mit.
    if (matTerrain) {
      const st = (SW.Seasons && SW.Seasons.tint) ? SW.Seasons.tint() : [1, 1, 1], k2 = .55;
      matTerrain.color.setRGB(1 + (st[0] - 1) * k2, 1 + (st[1] - 1) * k2, 1 + (st[2] - 1) * k2);
    }
    hemi.intensity = (a.hi + (b.hi - a.hi) * f) * lightMul;
    sun.intensity = (a.si + (b.si - a.si) * f) * lightMul;
    if (scene.fog) {
      const far = (mapMode ? MAP_FAR : FOG_FAR) * fogMul;
      scene.fog.far = far; scene.fog.near = mapMode ? 90 : Math.min(FOG_NEAR, far * .52);
    }
    if (skyMat) {
      skyMat.uniforms.top.value.copy(cA.z);
      skyMat.uniforms.bottom.value.copy(cA.s);
      skyMat.uniforms.sunDir.value.copy(sunDirV);
      skyMat.uniforms.sunCol.value.copy(cA.sun);
      skyMat.uniforms.sunAmt.value = clamp(sun.intensity * .9, 0, 1) * (wm && wm.clouds > .6 ? .25 : 1);
    }
    // Mond gegenueber der Sonne, immer ueber dem Horizont.
    if (moon && moonMat && sunDirV) {
      const m = skyDome ? skyDome.position : cam.position;
      moon.position.set(m.x - sunDirV.x * 190, m.y + Math.max(30, -sunDirV.y * 190), m.z - sunDirV.z * 190);
      moonMat.opacity = clamp((night - .2) * 1.35, 0, .92);
    }
    if (stars) stars.material.opacity = Math.max(0, night - .52) * 1.6 * (wm && wm.clouds > .5 ? .25 : 1);
    if (cloudMat) cloudMat.opacity = .22 + (1 - night) * .3; // nachts fast unsichtbar
    if (glow) { glow.visible = night > .35; glowMat.opacity = night * .9; }
    if (waterMat) waterMat.opacity = .62 + (1 - night) * .12;
    if (hemi.intensity < 0) hemi.intensity = 0;
    if (sun.intensity < 0) sun.intensity = 0;
  }

  // ---- Aufbau ----------------------------------------------------------
  // Boden-Detailtextur: feines Korn, das nur die Kachelfarbe multipliziert. Ohne sie wirkte
  // jede Wiese wie eine einfarbige Platte (genau der "gruene Ebene"-Eindruck).
  function groundTexture(T) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const n = .80 + Math.random() * .2 + Math.sin(x * .7) * Math.cos(y * .55) * .05;
      const v = Math.round(clamp(n, 0, 1) * 255);
      g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      g.fillRect(x, y, 1, 1);
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    tx.magFilter = T.LinearFilter;
    return tx;
  }
  let matTerrain, matSkirt;
  // Ganze-Karte-Flaeche: eigener Werkstoff mit einem Loch um den Spieler. Die grobe
  // Karte (48 Kacheln Abstand) liegt in Taelern oft ueber dem genauen Boden und
  // verdeckte dort Spieler und Haeuser. Bis 40 Kacheln zeichnen die Chunks.
  let mapMat = null, mapCut = null;
  // Weiche Wolkenscheibe: ein paar verwaschene Kreise auf transparentem Grund.
  function cloudTexture(T) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 12; i++) {
      const x = 20 + Math.random() * 88, y = 34 + Math.random() * 60, r = 16 + Math.random() * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
    }
    const tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.ClampToEdgeWrapping;
    return tx;
  }
  function setup() {
    const T = window.THREE;
    if (!T) { V.error = 'kein THREE'; return false; }
    if (!SW.Models) { V.error = 'kein Models'; return false; }
    tier = mobile() ? 'low' : 'high';
    dprCap = tier === 'high' ? 1.5 : 1.1;
    cv = document.createElement('canvas');
    cv.id = 'webglworld';
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none;pointer-events:none;touch-action:none';
    document.body.insertBefore(cv, document.body.firstChild); // unter #game (HUD bleibt oben)
    rd = new T.WebGLRenderer({ canvas: cv, antialias: tier === 'high', alpha: false, powerPreference: 'high-performance' });
    // Kontextverlust (iOS-Speicherdruck): Schleife anhalten, Canvas beim Wiederaufbau neu setzen.
    V._onContextLost = e => {
      e.preventDefault(); V.contextLost = true; V.ready = false;
      if (raf) cancelAnimationFrame(raf); raf = 0;
      if (SW.Engine) SW.Engine.error('world3d.contextlost', 'WebGL-Kontext verloren');
    };
    V._onContextRestored = () => {
      V.contextLost = false;
      setTimeout(() => { try { V.dispose(); } catch (e) { /* schon weg */ } V.ready = false; V.show(); }, 0);
    };
    cv.addEventListener('webglcontextlost', V._onContextLost, false);
    cv.addEventListener('webglcontextrestored', V._onContextRestored, false);
    rd.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    rd.setClearColor(0x9fb4c8, 1);
    // Weiches Tonemapping: Sonne/Himmel brennen nicht aus, Farben bleiben satt.
    if (T.ACESFilmicToneMapping) { rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 1.06; }
    if ('outputColorSpace' in rd && T.SRGBColorSpace) rd.outputColorSpace = T.SRGBColorSpace;

    scene = new T.Scene();
    scene.background = new T.Color(0x9fb4c8);
    scene.fog = new T.Fog(0x9fb4c8, 42, 74); // Nebel endet vor der Geländekante
    cam = new T.PerspectiveCamera(FOV, 1, .1, mapMode ? 9000 : 320);

    hemi = new T.HemisphereLight(0xd8e6f2, 0x40412f, 1.05);
    scene.add(hemi);
    sun = new T.DirectionalLight(0xfff0d8, 1.05);
    sun.position.set(30, 60, 20);
    // Schatten nur auf grossen Geraeten: ein zweiter Zeichenzug kostet auf dem Handy zu viel.
    // Der Schattenkasten ist klein (68 Welteinheiten) und wandert mit dem Spieler mit.
    if (tier === 'high' && T.PCFSoftShadowMap) {
      rd.shadowMap.enabled = true;
      rd.shadowMap.type = T.PCFSoftShadowMap;
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      const sc = sun.shadow.camera;
      sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 200;
      sc.updateProjectionMatrix();
      sun.shadow.bias = -.0012;
      sun.shadow.normalBias = .05;
    }
    scene.add(sun);
    scene.add(sun.target);

    // Himmelskuppel mit Farbverlauf und Sonnenscheibe. Die Kuppel haengt an der Kamera,
    // darum sieht man nie ihren Rand; Sterne werden nachts eingeblendet.
    skyMat = new T.ShaderMaterial({
      uniforms: { top: { value: new T.Color(0x2f6ab0) }, bottom: { value: new T.Color(0xbcd0e2) }, sunDir: { value: new T.Vector3(0, 1, 0) }, sunCol: { value: new T.Color(0xfff0d0) }, sunAmt: { value: 1 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt; varying vec3 vDir;\n' +
        'void main(){ vec3 d = normalize(vDir); float h = clamp(d.y * 1.6 + 0.16, 0.0, 1.0); vec3 c = mix(bottom, top, pow(h, 0.85));\n' +
        ' float s = max(0.0, dot(d, normalize(sunDir))); c += sunCol * pow(s, 300.0) * 2.6 * sunAmt; c += sunCol * pow(s, 9.0) * 0.18 * sunAmt;\n' +
        ' gl_FragColor = vec4(c, 1.0); }',
      side: T.BackSide, depthWrite: false, fog: false
    });
    skyDome = new T.Mesh(new T.SphereGeometry(240, 24, 16), skyMat);
    skyDome.frustumCulled = false; scene.add(skyDome);
    // Mond: eine blasse Scheibe gegenueber der Sonne. Bei Tag unsichtbar (Deckkraft 0),
    // damit die Nacht nicht nur "dunkler Tag" ist.
    moonMat = new T.MeshBasicMaterial({ color: 0xe8eefc, transparent: true, opacity: 0, fog: false, depthWrite: false });
    moon = new T.Mesh(new T.SphereGeometry(8, 16, 12), moonMat);
    moon.frustumCulled = false; scene.add(moon);
    const sp = [];
    for (let i = 0; i < 420; i++) {
      const a = Math.random() * Math.PI * 2, y = .12 + Math.random() * .88, r = Math.sqrt(1 - y * y);
      sp.push(Math.cos(a) * r * 220, y * 220, Math.sin(a) * r * 220);
    }
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(new Float32Array(sp), 3));
    stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    stars.frustumCulled = false; scene.add(stars);

    // Wolken: ein InstancedMesh aus weichen Scheiben hoch ueber der Welt (1 Draw-Call).
    // Der Ring haengt an der Kamera und dreht langsam, damit sich der Himmel bewegt.
    cloudMat = new T.MeshBasicMaterial({ map: cloudTexture(T), transparent: true, opacity: .5, depthWrite: false, fog: false });
    clouds = new T.InstancedMesh(new T.PlaneGeometry(1, 1), cloudMat, 26);
    const cd = new T.Object3D();
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * TAU + Math.random() * .4, r = 260 + Math.random() * 520;
      cd.position.set(Math.cos(a) * r, 170 + Math.random() * 90, Math.sin(a) * r);
      cd.rotation.set(-Math.PI / 2, 0, Math.random() * TAU);
      cd.scale.set(150 + Math.random() * 260, 90 + Math.random() * 160, 1);
      cd.updateMatrix(); clouds.setMatrixAt(i, cd.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
    clouds.frustumCulled = false; scene.add(clouds);

    // DoubleSide: von unten/aus einer Bodensenke sieht man nie durch die Flaeche.
    matTerrain = new T.MeshLambertMaterial({ vertexColors: true, map: groundTexture(T), side: T.DoubleSide });
    matSkirt = new T.MeshLambertMaterial({ color: 0x5f584a, side: T.DoubleSide });
    // Phong statt Lambert: die Sonne spiegelt auf den Wellen (billiger Fresnel-Ersatz),
    // Vertexfarben tragen Tiefe und Uferschaum.
    waterMat = new T.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: .78, shininess: 90, specular: 0x9fc4d8, side: T.DoubleSide });
    glowMat = new T.MeshBasicMaterial({ color: 0xffc86a, transparent: true, opacity: .9 });
    // Material der groben Karte frueh anlegen: mapDebug().cut ist damit schon vor dem
    // (gestaffelten) Aufbau der Kartenflaeche 100 und nicht 0.
    mapTerrainMaterial(T);

    chunkGrp = new T.Group(); scene.add(chunkGrp);
    waterGrp = new T.Group(); scene.add(waterGrp);
    propGrp = new T.Group(); scene.add(propGrp);
    // Baukasten-Gebaeude (s.btype) stehen dauerhaft in der Szene. Sie duerfen nicht
    // ueber den Frame-Pool laufen: recycle() versteckt sie sonst nach einem Bild.
    bldGrp = new T.Group(); bldGrp.name = 'builder'; propGrp.add(bldGrp);
    initBossPads();
    glbGrp = new T.Group(); glbGrp.name = 'glb'; propGrp.add(glbGrp);
    glbBaseGrp = new T.Group(); glbBaseGrp.name = 'glb-foundation'; propGrp.add(glbBaseGrp);
    thingGrp = new T.Group(); scene.add(thingGrp);

    dummy.o = new T.Object3D();
    const glowGeo = new T.BoxGeometry(.42, .26, .08);
    glow = new T.InstancedMesh(glowGeo, glowMat, HOUSE_LIM);
    glow.count = 0; glow.frustumCulled = false; glow.visible = false;
    scene.add(glow);

    // Animations-Pilot (0.99.20): Spielerfigur geriggt, sonst prozedural.
    player = (SW.Rig3D && SW.Rig3D.figure('player')) || SW.Models.figure('player');
    // Phase 5 (0.99.31): Ruestungsset faerbt die Spielfigur und setzt Helm/Schultern.
    if (SW.RigVariants && SW.RigVariants.playerLook) {
      try { SW.RigVariants.apply(player, SW.RigVariants.playerLook(SW.Inv && SW.Inv.eq)); } catch (e) { /* prozedurale Figur bleibt */ }
    }
    player.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(player);
    // Klingenfeger: ein transparenter Bogen am Schwertarm, Farbe nach ausgeruesteter Waffe.
    const pu = player.userData;
    if (pu && pu.armPivot) {
      slashMat = new T.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false });
      slash = new T.Mesh(new T.RingGeometry(.45, 1.45, 18, 1, -.55, 1.9), slashMat);
      slash.position.set(0, -.45, 0);
      slash.rotation.set(Math.PI / 2, 0, 0);
      slash.visible = false;
      pu.armPivot.add(slash);
    }
    arrow = makeArrow(T);
    scene.add(arrow);

    // Partikel (eigener Vorrat, zwei Draw-Calls) und Jolt-Truemmer haengen an dieser Szene.
    if (SW.Particles3D) SW.Particles3D.ensure(scene, T);
    if (SW.Phys3D && SW.Phys3D.debrisAttach) SW.Phys3D.debrisAttach(scene);
    hookGather();
    initFx(T);
    if (SW.Weather && SW.Weather.attach) SW.Weather.attach(scene, T);
    // Turmplatzierung braucht die Gelaendehoehe: erst setzen, dann den Suchlauf anstossen.
    // Ohne diese Reihenfolge blieb TW.ready false (step wartet auf die Hoehe) und der
    // Turm wurde nie gebaut.
    if (SW.Towers && SW.Towers.setHeight) SW.Towers.setHeight(heightAt);
    if (SW.Towers && SW.Towers.step) SW.Towers.step(4); // Platzierung anstossen
    applySky();
    applyDist();
    bindInput();
    if (!V._resizeBound) { V._resizeBound = true; window.addEventListener('resize', resize); }
    V.propColor = k => { const m = insts.get(k); return m && m.material ? m.material.color.getHex() : null; }; // Jahreszeitfarbe je Baumart (Tests, Debug)
    // Spieler-Rig fuer Tests: Zustand und Clip, ohne Spiellogik zu aendern.
    V.playerState = () => {
      const u = player && player.userData, r = u && u.rig;
      return { rig: !!r, clip: r ? r.state() : '', rate: r ? +r.rate().toFixed(2) : 0, visible: !!(player && player.visible), x: player ? player.position.x : 0 };
    };
    // Kam das Spieler-Rig erst nach dem Weltaufbau (Zeitlimit), wird die prozedurale
    // Figur hier ersetzt. Position und Drehung bleiben, der Klingenfeger entfaellt.
    V.upgradePlayer = function () {
      if (!scene || !player) return false;
      if (player.userData && player.userData.rig) return false;
      if (!(SW.Rig3D && SW.Rig3D.has && SW.Rig3D.has('player'))) return false;
      const g = SW.Rig3D.figure('player');
      if (!g) return false;
      const pos = player.position.clone(), rot = player.rotation.clone();
      g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      scene.remove(player);
      try {
        player.traverse(o => { if (o.isMesh && o.geometry && o.geometry.dispose) o.geometry.dispose(); });
        if (slash) { if (slash.parent) slash.parent.remove(slash); if (slash.geometry) slash.geometry.dispose(); }
        if (slashMat) slashMat.dispose();
      } catch (e) { /* alte Figur ist optional */ }
      slash = null; slashMat = null;
      g.position.copy(pos); g.rotation.copy(rot);
      player = g; scene.add(player);
      return true;
    };
    V.propCount = k => { const m = insts.get(k), f = farInsts.get(k); return (m ? m.count : 0) + (f ? f.count : 0); }; // Instanzen je Sorte inkl. Ferngruppe (Tests, Debug)
    V.paddyAt = (x, y) => paddyAt(x & ~3, y & ~3); // Reisfeld an dieser Stelle? (Tests, Debug)
    V.ready = true;
    return true;
  }

  // Kamera-Drehen: Ziehen auf der rechten Bildhaelfte (links gehoert dem Joystick),
  // Tasten Q/E am Rechner. Volle 360 Grad ohne Anschlag; die Blickrichtung bleibt stehen.
  // Laufen richtet sich nach der Kamera (js/input.js dreht den Eingabevektor mit).
  function bindInput() {
    const el = document.getElementById('game');
    if (el && !el.__w3bind) {
      el.__w3bind = true;
      el.addEventListener('pointerdown', e => {
        if (!V.active() || SW.paused) return;
        // 0.99.2: Senkrecht drehen geht ueberall ausser im Joystick-Bereich (unten links).
        // Waagerecht drehen bleibt auf der rechten Haelfte, damit der Joystick frei bleibt.
        const right = e.clientX >= window.innerWidth * .55;
        const top = e.clientY <= window.innerHeight * .5;
        if (!right && !top) return;
        dragYaw = right;
        dragId = e.pointerId; dragX = e.clientX; dragY = e.clientY;
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
      });
      el.addEventListener('pointermove', e => {
        if (dragId !== e.pointerId) return;
        if (dragYaw) camOff = wrap(camOff - (e.clientX - dragX) * .007);
        // Senkrecht ziehen kippt die Kamera: nach unten = von oben schauen, nach oben = flacher.
        camPitch = clamp(camPitch + (e.clientY - dragY) * .006, PITCH[1], PITCH[2]);
        dragX = e.clientX; dragY = e.clientY;
      });
      const end = e => { if (dragId === e.pointerId) dragId = -1; };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    }
        if (!V._keysBound) {
      V._keysBound = true;
      window.addEventListener('keydown', e => {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        keys[k] = true;
        if (V.active() && (k === 'q' || k === 'e')) camOff = wrap(camOff + (k === 'q' ? .12 : -.12));
        if (V.active() && (k === 'PageUp' || k === 'PageDown')) camPitch = clamp(camPitch + (k === 'PageDown' ? .08 : -.08), PITCH[1], PITCH[2]);
        if (V.active() && k === 'v') V.toggleCam();
      });
      window.addEventListener('keyup', e => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
    }
  }

  function resize() {
    if (!rd) return;
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    rd.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }

  // Kampf am 3D-Modell: Schwertarm (Schlag, Block, Schuss), Rolle und Pfeil.
  function makeArrow(T) {
    const g = new T.Group();
    const shaft = new T.Mesh(new T.BoxGeometry(.035, .035, .62), new T.MeshLambertMaterial({ color: 0xd9c9a6 }));
    const tip = new T.Mesh(new T.ConeGeometry(.05, .16, 4), new T.MeshLambertMaterial({ color: 0xd6dde4 }));
    tip.rotation.x = -Math.PI / 2; tip.position.z = -.37;
    const feather = new T.Mesh(new T.BoxGeometry(.09, .015, .12), new T.MeshLambertMaterial({ color: 0xe8e0d0 }));
    feather.position.z = .27;
    g.add(shaft, tip, feather); g.visible = false;
    return g;
  }
  function animateCombat(dt) {
    const X = SW.WCombat, u = player && player.userData;
    const P = (X && X.active && X.pose) ? X.pose() : null;
    const piv = u && u.armPivot;
    if (piv) {
      let rx = .1, ry = 0, rz = .18; // Ruhe: Arm haengt, Schwert leicht schraeg
      if (P) {
        if (P.block) { rx = -1.15; rz = .42; }
        if (P.pm) {
          const m = P.pm.m || {}, q = clamp(P.pm.t / Math.max(.15, (m.wind || .1) + .18), 0, 1);
          if (m.ranged) { rx = -1.38; ry = -.2; rz = .1; }
          else { rx = -.45 - Math.sin(q * Math.PI) * .85; ry = -1.5 + q * 2.7; rz = .3; }
        }
        if (P.hurt > 0) { rx = .5; rz = -.2; }
      }
      const k = Math.min(1, dt * 22);
      piv.rotation.x += (rx - piv.rotation.x) * k;
      piv.rotation.y += (ry - piv.rotation.y) * k;
      piv.rotation.z += (rz - piv.rotation.z) * k;
    }
    // Klingenfeger beim Schlag (Waffen-Effekt): Bogen folgt dem Schwertarm, Farbe je Waffe.
    if (slash) {
      const swinging = !!(P && P.pm && !(P.pm.m && P.pm.m.ranged));
      const q = swinging ? clamp(P.pm.t / Math.max(.15, (P.pm.m.wind || .1) + .3), 0, 1) : 0;
      slash.visible = swinging;
      if (swinging) {
        const id = String((SW.Inv && SW.Inv.eq && SW.Inv.eq.main) || '');
        if (id !== slashWeapon) {
          slashWeapon = id;
          slashMat.color.setHex(/heaven|celestial/i.test(id) ? 0xffd873 : /shadow/i.test(id) ? 0xb98bff : 0xdfe8ff);
        }
        slashMat.opacity = (1 - q) * .55;
        slash.scale.setScalar(.8 + q * .45);
      }
    }
    // Rolle nach vorn waehrend des Ausweichens, sonst wieder aufrecht.
    const roll = P && P.dodgeT > 0 ? clamp(1 - P.dodgeT / .38, 0, 1) : -1;
    player.rotation.x = roll >= 0 ? -roll * Math.PI * .55 : 0;
    // Bogen: Pfeil fliegt kurz nach vorn, nur waehrend des Schusses sichtbar.
    if (arrow) {
      const shooting = !!(P && P.pm && P.pm.m && P.pm.m.ranged);
      arrow.visible = shooting;
      if (shooting) {
        const a = P.fa, d = 1.1 + P.pm.t * 18;
        arrow.position.set(px + Math.cos(a) * d, heightAt(px, py) + 1.05, py + Math.sin(a) * d);
        arrow.rotation.y = -a - Math.PI / 2;
        arrow.rotation.z = Math.sin(P.pm.t * 20) * .04;
      }
    }
    // Partikel: Hieb/Schuss vorn am Spieler, Paraden-Ring am Koerper, Staub beim Landen.
    // Nur Anzeige - die Effekte lesen Spielwerte, sie schreiben keine.
    // 0.99.3: Effekseer im 3D-Bild abgeschaltet. Auf iPhone-GPUs konnten die
    // Effekte als breite Lichtbalken erscheinen; die eigenen Partikel reichen.
    if (P) {
      const gy = heightAt(px, py), a = (P && P.fa) || face;
      const rot = Math.atan2(Math.cos(a), Math.sin(a)); // Kartenwinkel -> Drehung um die Hochachse
      const ranged = !!(P && P.pm && P.pm.m && P.pm.m.ranged);
      // 0.99: Kein Effekseer-Laser mehr in der offenen Welt. Die Effekte 'swing' und
      // 'shot' laden vendor/effekseer/Resources/Laser01.efk - einen Lichtstrahl aus
      // mehreren Farblagen. Im Weltbild erschien er als vertikale, mehrfarbige
      // Lichtsaeule (die Kamera steht quer zur Strahlachse). Der Hieb bleibt als
      // Funkenbogen aus dem eigenen Partikelvorrat sichtbar; Paraden-Ring und
      // Landestaub (Ring/Sprite, keine Strahlen) bleiben unveraendert.
      if (P && P.pm && P.pm !== fxPm) {
        const dx = Math.cos(a), dz = Math.sin(a);
        emit(ranged ? 'spark' : 'dust', px + dx * .85, gy + (ranged ? 1.15 : 1.0), py + dz * .85,
          { n: ranged ? 5 : 7, dir: [dx, dz], arc: 1.6, up: 1.4 });
        if (!ranged) emit('spark', px + dx * 1.15, gy + 1.05, py + dz * 1.15, { n: 5, dir: [dx, dz], arc: 1.2, up: 1.1 });
      }
      fxPm = P && P.pm ? P.pm : null;
      if (P && P.spark > 0 && fxSpark <= 0) {
        emit('spark', px, gy + 1.0, py, { n: 16, up: 2.6 });
        emit('glow', px, gy + 1.0, py, { n: 6 });
      }
      fxSpark = P ? P.spark : 0;
      // Getroffen: ein kurzer roter Funke am Koerper (kein Bildschirm-Rot).
      if (P && P.hurt > .2 && fxHurt <= .2) emit('spark', px, gy + 1.0, py, { n: 6, color: 0xff6a5a, up: 1.6 });
      fxHurt = P ? P.hurt : 0;
      const lf = (SW.Player && SW.Player.landFx) || 0;
      fxLand = lf;
    }
  }

  // ---- Koerperanimation: Laufen, Springen, Klettern, Landen ---------------
  // Den Sprung hebt p.jumpY schon an; hier kommen die Glieder dazu: Beine angezogen,
  // Arme hoch, beim Aufkommen ein kurzes Abfedern. Klettern greift abwechselnd.
  let landT = 0, wasAir = false;
  // Spieler-Rig: Grundgang aus Tempo, Attack/Hit als kurze Overlays. Kein Clip fuer
  // Sprung oder Klettern; dort bleibt Idle, bis eigene Clips existieren.
  let rigPm = null, rigHurt = 0;
  function animatePlayerRig(p, moving, spd) {
    const rig = player && player.userData && player.userData.rig;
    if (!rig) return false;
    const X = SW.WCombat, P = (X && X.pose) ? X.pose() : null;
    if (P && P.deadT > 0) { rig.play('Death', { once: true, clamp: true }); return true; }
    if (rig.state() === 'Death') rig.revive();
    const pm = P && P.pm, hurt = P ? (P.hurt || 0) : 0;
    const air = (p.jumpT || 0) > 0 || p.climbing;
    const mode = air ? 'Idle' : (moving > .06 ? (p.sprinting ? 'Run' : 'Walk') : 'Idle');
    rig.setBase(mode);
    // Gemessene Fussgeschwindigkeit je Modellskala: Walk ~3,5 u/s, Run ~8,95 u/s.
    // Bei Spieltempo 5 bzw. 8,25 laeuft der Clip sonst zu langsam (Fussrutschen).
    if (!air && (mode === 'Walk' || mode === 'Run')) {
      const nominal = (mode === 'Run' ? 8.95 : 3.5) * (player.userData.rigScale || 1);
      rig.tempo((spd || 0) / nominal);
    }
    if (pm && pm !== rigPm) rig.play('Attack', { once: true, fade: .1 });
    else if (hurt > .2 && rigHurt <= .2) rig.play('Hit', { once: true, fade: .08 });
    rigPm = pm || null; rigHurt = hurt;
    return true;
  }
  // Kurzer Tod-Clip im 3D-Bild. Rueckgabe false: kein Rig, alter Sofort-Respawn.
  V.playerDeath = function () {
    const P = SW.WCombat && SW.WCombat.pose ? SW.WCombat.pose() : null;
    if (!V.active || !V.active()) return false;   // 2D bleibt beim Sofort-Respawn
    if (!P || !(P.deadT > 0) || !(player && player.userData && player.userData.rig)) return false;
    animatePlayerRig(SW.Player || {}, 0);
    return true;
  };

  function animateBody(p, u, dt, phase) {
    if (!u) return;
    const air = (p.jumpT || 0) > 0;
    if (wasAir && !air) landT = .24;                   // gerade aufgekommen
    wasAir = air;
    if (landT > 0) landT = Math.max(0, landT - dt);
    const land = landT / .24;                          // 1 direkt nach der Landung, dann 0
    const lift = clamp((p.jumpY || 0) / 2.4, 0, 1);    // 0 am Boden, 1 am Gipfel des Bogens
    const climb = p.climbing ? 1 : 0;
    // SW.WCombat.active ist ein Schalter (Boolean), keine Funktion - beides erlauben.
    const X = SW.WCombat, fighting = !!(X && (typeof X.active === 'function' ? X.active() : X.active));
    const f = 1 - Math.exp(-dt * 16);                  // weich nachziehen statt umspringen
    const swing = Math.sin(phase) * .55 * moving;
    const grab = Math.sin(phase * 2.1);
    let l0 = air ? -.9 - lift * .35 : climb ? grab * .5 - .3 : swing;
    let l1 = air ? .5 + lift * .3 : climb ? -grab * .5 - .3 : -swing;
    if (!air && land > 0) { l0 = -.45 * land; l1 = .28 * land; } // Knie beugen beim Aufkommen
    if (u.legs && u.legs.length > 1) {
      u.legs[0].rotation.x += (l0 - u.legs[0].rotation.x) * f;
      u.legs[1].rotation.x += (l1 - u.legs[1].rotation.x) * f;
    }
    if (u.arms && u.arms.length > 1) {
      const a0 = fighting ? 0 : air ? -2.35 : climb ? -2.4 + grab * .45 : -.05;
      const a1 = fighting ? 0 : air ? -2.35 : climb ? -2.4 - grab * .45 : -.05;
      u.arms[0].rotation.x += (a0 - u.arms[0].rotation.x) * f;
      u.arms[1].rotation.x += (a1 - u.arms[1].rotation.x) * f;
    }
    if (u.body) {
      const lean = air ? -.2 : climb ? -.3 : p.sprinting ? -.12 : 0;
      u.body.rotation.x += (lean - u.body.rotation.x) * f;
      if (land > 0) u.body.position.y -= .07 * land;   // Absacken beim Landen
    }
  }

  // ---- Tuerme (js/towers.js) und Sprung-Effekte -------------------------
  // Ein Wachturm je Region, aesthetisch wie in BOTW: er wird einmal gebaut und bleibt stehen.
  // Die Platzierung laeuft in kleinen Schritten, damit der erste Frame nicht haengt.
  function ensureTowers() {
    const TW = SW.Towers;
    if (!TW || !TW.build || !TW.ready || !TW.list || !TW.list.length) return;
    try {
      if (TW.setHeight) TW.setHeight(heightAt);
      const g = TW.build(window.THREE, heightAt);
      if (!g) return;
      towerGrp = g; scene.add(g);
      towerLights = (g.userData && g.userData.lanterns) || [];
    } catch (e) { towerGrp = null; }
  }
  function updateTowers(dt, t) {
    const TW = SW.Towers;
    if (!TW || !TW.step) return;
    TW.step(4);                      // hoechstens ein Turm je Aufruf
    if (!towerGrp) { ensureTowers(); return; }
    const night = !!(sun && sun.intensity < .55);
    for (let i = 0; i < towerLights.length; i++) {
      const l = towerLights[i];
      if (!l) continue;
      l.visible = night;
      l.scale.setScalar(1 + Math.sin(t * 2.1 + i) * .14);
    }
    // Entdeckung: naeher als 16 Kacheln an einem Turm -> Banner und Kartenmarke.
    if (TW.near && TW.found && TW.isFound) {
      const q = TW.near(px, py, 16);
      if (q && !TW.isFound(q.id)) TW.found(q.id);
    }
  }
  function initFx(T) {
    const geo = new T.RingGeometry(.4, .62, 22);
    for (let i = 0; i < 10; i++) {
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xdfe8f0, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.visible = false;
      scene.add(m); fxPool.push({ m, t: 1, life: 1, grow: 3 });
    }
  }
  function burst(x, y, z, col, life, grow) {
    if (!fxPool.length) return;
    const f = fxPool[fxN++ % fxPool.length];
    f.m.position.set(x, y + .07, z); f.m.material.color.setHex(col);
    f.m.scale.setScalar(1); f.m.visible = true;
    f.t = 0; f.life = life || .5; f.grow = grow || 3.4;
  }
  // Landestaub und Luftringe der Doppel-/Dreifachspruenge.
  function updateFx(dt) {
    for (let i = 0; i < fxPool.length; i++) {
      const f = fxPool[i];
      if (f.t >= f.life) { if (f.m.visible) f.m.visible = false; continue; }
      f.t += dt;
      const q = Math.min(1, f.t / f.life);
      f.m.scale.setScalar(1 + q * f.grow);
      f.m.material.opacity = (1 - q) * .78;
    }
    const p = SW.Player; if (!p) return;
    const gy = p.z === null ? heightAt(p.x, p.y) : p.z;
    if (p.jumpFx) {
      burst(p.x, gy, p.y, p.jumpFx > 1 ? 0xc9b8ff : 0xf2e8c8, .5, p.jumpFx > 1 ? 4 : 2.6);
      // Doppel-/Dreifachsprung: helle Funken statt nur Staub.
      if (p.jumpFx > 1) emit('glow', p.x, gy + .3, p.y, { n: 8 });
      else emit('dust', p.x, gy + .08, p.y, { n: 8, up: 1.2 });
      p.jumpFx = 0;
    }
    if (p.landFx > .08) {
      burst(p.x, gy, p.y, 0xcbb894, .55, 1.4 + p.landFx * 3);
      emit('dust', p.x, gy + .08, p.y, { n: 12, up: 1.6 });
      p.landFx = 0;
    }
  }

  // ---- Partikel an Ereignissen (3d/js/particles3d.js) -------------------
  // Alle Effekte lesen nur Spielwerte und schreiben keine. Der Vorrat ist fest, ein
  // voller Speicher kostet also nie ein Bild: es kommen dann einfach weniger Punkte.
  let stepAcc = 0, climbAcc = 0, ambT = 0, steamT = 0, wetT = 0;
  const flashSeen = new WeakMap(), deadSeen = new WeakSet(), deadAt = new WeakMap();
  const onsenPts = [];
  function emit(kind, x, y, z, o) { if (SW.Particles3D) SW.Particles3D.emit(kind, x, y, z, o); }
  // Holzhacken und Aufsammeln haengen sich einmal an die echten Funktionen; kein
  // Eingriff in gather.js selbst, damit die 2D-Ansicht unveraendert bleibt.
  function hookGather() {
    const G = SW.Gather;
    if (!G || G.__fx) return;
    G.__fx = true;
    const pick = G.pick, chop = G.chop;
    if (typeof pick === 'function') G.pick = function () {
      const r = pick.apply(G, arguments);
      if (r && r.x !== undefined) {
        const x = r.x + .5, z = r.y + .5;
        emit('glow', x, heightAt(x, z) + .45, z, { n: 8, size: .9 });
      }
      return r;
    };
    if (typeof chop === 'function') G.chop = function (node) {
      const tx = node && node.x !== undefined ? node.x : null, ty = node && node.y !== undefined ? node.y : null;
      const r = chop.apply(G, arguments);
      if (r && tx !== null) {
        const x = tx + .5, z = ty + .5, h = heightAt(x, z) + .8;
        emit('chip', x, h, z, { n: r.hits ? 7 : 18, up: 2.2 });
        if (SW.Phys3D && SW.Phys3D.debris) SW.Phys3D.debris(x, h, z, r.hits ? 2 : 6, { color: 0x8a6a3a, size: .11, life: 2.4, spread: .55 });
      }
      return r;
    };
  }
  // Laufender Schmuck: Schrittstaub, Klettern, Regen-Spritzer, Gluehwürmchen, Onsen-Dampf.
  function updateParticles(dt, t, p, feet) {
    const P3 = SW.Particles3D;
    if (!P3) return;
    // Reihenfolge der Skripte ist nicht garantiert: war das Partikelmodul beim Aufbau noch
    // nicht da, wird es hier nachgeholt (und danach nie wieder angefasst).
    if (!P3.ready) { if (!scene || !P3.ensure(scene, window.THREE)) return; }
    const spd = Math.hypot(px - lastPx, py - lastPy) / Math.max(.0001, dt);
    const wk = (SW.Weather && SW.Weather.kind) ? SW.Weather.kind() : 'clear';
    const wet = wk === 'rain' || wk === 'storm';
    // Regen: kleine Spritzer am Boden dort, wo der Spieler steht. Ohne sie fiel der Regen
    // nur durchs Bild, ohne den Boden zu beruehren.
    if (wet) {
      wetT += dt;
      if (wetT > .12) {
        wetT = 0;
        const a = Math.random() * TAU, r = .4 + Math.random() * 5;
        emit('splash', px + Math.cos(a) * r, heightAt(px + Math.cos(a) * r, py + Math.sin(a) * r) + .06, py + Math.sin(a) * r, { n: 2, up: .7, size: .8 });
      }
    }
    const fx = Math.cos(face), fz = Math.sin(face);
    if (p.moving && !p.climbing && (p.jumpY || 0) < .05 && spd > .5) {
      stepAcc += spd * dt;
      if (stepAcc >= (p.sprinting ? .42 : .62)) {
        stepAcc = 0;
        emit(p.sprinting ? 'sprint' : 'dust', px - fx * .28, feet + .06, py - fz * .28, { dir: [-fx, -fz], arc: 1, n: p.sprinting ? 5 : 3, size: .8 });
        if (wet) emit('splash', px, feet + .05, py, { n: 3, up: .9 });
      }
    } else stepAcc = 0;
    if (p.climbing) {
      climbAcc += dt;
      if (climbAcc > .28) { climbAcc = 0; emit('climb', px - fx * .2, feet + .55, py - fz * .2, { n: 3, dir: [-fx, -fz] }); }
    }
    // Gluehwürmchen ueber Wiese, nur nachts und nur dort, wo Gras waechst.
    ambT += dt;
    if (nightAmt > .35 && ambT > .22) {
      ambT = 0;
      const ax = Math.floor(px + (Math.random() - .5) * 18), ay = Math.floor(py + (Math.random() - .5) * 18);
      if (W().h(ax, ay, 21) < .34) {
        const a = Math.random() * TAU, r = 2 + Math.random() * 9;
        emit('firefly', px + Math.cos(a) * r, feet + .5 + Math.random() * 1.5, py + Math.sin(a) * r, { n: 1 });
      }
    }
    // Dampf ueber heissen Quellen; die Liste kommt aus buildProps.
    steamT += dt;
    if (steamT > .5 && onsenPts.length) {
      steamT = 0;
      for (let i = 0; i < onsenPts.length; i++) {
        const o = onsenPts[i];
        if (Math.abs(o.x - px) < 34 && Math.abs(o.z - py) < 34) emit('smoke', o.x, o.y + .12, o.z, { n: 2, size: 1.3, a0: .5 });
      }
    }
  }

  // ---- Innenraeume (Auftrag 2/13) --------------------------------------
  // Jedes betretbare Gebaeude hat im 3D-Bild einen echten Innenraum: Boden, Waende,
  // Decke, Fenster, Tuer und die Moebel aus roomItems. Die Aussenwaende des Modells
  // sind von innen weggecullt (FrontSide) - die Innenhuelle schliesst das Bild also
  // sauber, ohne dass das Gebaeude von aussen anders aussieht. Position und Zustand
  // (s.entered) kommen unveraendert aus js/world.js, 2D und 3D bleiben gleich.
  let roomGrp = null, roomId = '', roomMats = [], roomLight = null, outerHidden = [];
  // Das Aussenmodell des Hauses, in dem der Spieler steht, wird ausgeblendet (Instanz auf
  // Nullskalierung). Sonst steht die Kamera im geschlossenen Modellkoerper und das Bild
  // bleibt schwarz. Beim Verlassen wird die Matrix exakt zurueckgesetzt.
  function hideOuter(s) {
    restoreOuter();
    if (!s) return;
    const cx = s.x + s.w / 2, cz = s.y + s.h / 2;
    // Eigene GLB-Klone im Raum ebenfalls ausblenden (sonst steht die Aussenwand im Bild).
    if (glbGrp) for (const o of glbGrp.children) {
      o.visible = !(o.position.x > s.x - .3 && o.position.x < s.x + s.w + .3
        && o.position.z > s.y - .3 && o.position.z < s.y + s.h + .3);
    }
    // Baukasten-Modell des offenen Raums ausblenden.
    if (bldGrp) for (const o of bldGrp.children) {
      if (o.userData && o.userData.room === s) o.visible = false;
    }
    // 0.99.2: Auch die Ferngruppe ausblenden. Stand das Gebaeude beim Betreten noch
    // in farInsts, blieb die rote Aussenwand im Innenraumbild stehen.
    for (const [key, m] of [...insts, ...farInsts]) {
      if (!m || !m.instanceMatrix) continue;
      const a = m.instanceMatrix.array;
      for (let i = 0; i < m.count; i++) {
        const o = i * 16;
        // Alles ausblenden, was im Raum steht: das Gebaeude selbst UND Requisiten,
        // die in die Innenflaeche ragen (rote Pfosten, Baeume, Laternen).
        const ix = a[o + 12], iz = a[o + 14];
        const inside = ix > s.x - .3 && ix < s.x + s.w + .3 && iz > s.y - .3 && iz < s.y + s.h + .3;
        if (!inside && (Math.abs(ix - cx) > .02 || Math.abs(iz - cz) > .02)) continue;
        outerHidden.push({ m: m, o: o, save: a.slice(o, o + 16) });
        a[o] = a[o + 1] = a[o + 2] = 0;
        a[o + 4] = a[o + 5] = a[o + 6] = 0;
        a[o + 8] = a[o + 9] = a[o + 10] = 0;
        m.instanceMatrix.needsUpdate = true;
      }
    }
  }
  function restoreOuter() {
    // Eigene GLB-Klone wieder zeigen (hideOuter hatte sie ausgeblendet).
    if (glbGrp) for (const o of glbGrp.children) o.visible = true;
    if (bldGrp) for (const o of bldGrp.children) o.visible = true;
    for (const h of outerHidden) {
      if (h.m && h.m.instanceMatrix) { h.m.instanceMatrix.array.set(h.save, h.o); h.m.instanceMatrix.needsUpdate = true; }
    }
    outerHidden = [];
  }
  function disposeRoom() {
    restoreOuter();
    if (!roomGrp) return;
    if (roomGrp.parent) roomGrp.parent.remove(roomGrp);
    roomGrp.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    for (const m of roomMats) { if (m && m.dispose) m.dispose(); }
    roomGrp = null; roomMats = []; roomId = ''; roomLight = null;
    if (SW.Scenes && SW.Scenes.is && SW.Scenes.is('interior')) SW.Scenes.set('world');
  }
  function roomMaterial(color, glow) {
    const T = window.THREE;
    // 0.99.1: Eigenhelligkeit kommt aus der eigenen Farbe, nicht aus einem festen
    // dunklen Braun. Vorher waren Moebel, Decke und Fenster fast schwarz.
    const m = new T.MeshLambertMaterial({ color: color, emissive: new T.Color(glow != null ? glow : color).multiplyScalar(glow != null ? 1 : .3), side: T.DoubleSide });
    roomMats.push(m); return m;
  }
  function buildInterior(s) {
    const T = window.THREE; if (!T) return;
    disposeRoom();
    const v = Math.floor((s.v || 0) * 3.99), kind = buildingKind(s, v), spec = modelSpec(kind, s);
    // 0.99.64: Bei Baukasten-Gebaeuden (Landmarken, Boss-Hallen) ist das sichtbare Mesh
    // kleiner als der Welt-Grundriss (world3d.js skaliert auf min((w-.5)/b.w, (h-.5)/b.d)
    // und richtet es an der Suedwand aus). Der offene Innenraum liegt vollstaendig in
    // dieser sichtbaren Flaeche; Moebel werden mit abgebildet.
    const br = (s.btype && SW.World && SW.World.modelRect3D) ? SW.World.modelRect3D(s) : null;
    const roomW = br ? br.w : s.w, roomD = br ? br.d : s.h;
    const cx = br ? (br.x0 + br.x1) / 2 : s.x + s.w / 2, cz = br ? (br.y0 + br.y1) / 2 : s.y + s.h / 2;
    // Fussboden ueber den HOECHSTEN Gelaendepunkt unter dem Raum legen: sonst sticht am
    // Hang die Wiese durch den Boden (und der tiefste Punkt lag sogar unter der Erde).
    let by = Math.max(groundUnder(s), heightAt(cx, cz));
    for (const q of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4], [0, .45], [0, -.45]])
      by = Math.max(by, heightAt(cx + q[0] * roomW, cz + q[1] * roomD));
    // Nur knapp innerhalb der Aussenwand: so bleiben die Ecken geschlossen (Aussenwaende
    // sind von innen weggecullt, Luecken wuerden sonst den Hof durchscheinen lassen).
    const bw = Math.max(1, roomW * .96 - .12), bd = Math.max(1, roomD * .96 - .12);
    // Editor-Gebaeude: Die sichtbare Bodenplatte des GLB kann ueber dem Gelaende liegen.
    // Dann richtet sich der Innenraum nach ihr, sonst stehen Moebel und Fueße darunter.
    const C3 = SW.Collide3D;
    if (C3 && C3.ground) {
      const g = C3.ground(cx, cz, by + .5, .2);
      if (typeof g === 'number' && isFinite(g) && g > by + .1) by = g;
    }
    const ISC = (SW.SCALE && SW.SCALE.interior) || {};
    const wh = Math.min(Math.max(ISC.ceilingMin || 2.6, spec.sy * .46), ISC.ceilingMax || 3.6); // Wand knapp unter dem Dach
    const stone = /temple|hall|shrine|warehouse/.test(kind);
    const isCave = kind === 'cave', isTent = kind === 'tent';
    // 0.99.2: Jeder Raumtyp hat eigene Waende. Hoehle = Fels, Zelt = Stoff,
    // Halle/Schrein = Stein, Haus/Huette = helle Lehmwand.
    const wall = roomMaterial(isCave ? 0x6f665a : isTent ? 0xc9b48a : stone ? 0x9a9384 : 0xe0d3b8);
    const floorM = roomMaterial(isCave ? 0x5b5348 : isTent ? 0x8a6a44 : stone ? 0x807a6c : 0x9a7a52);
    const beam = roomMaterial(isCave ? 0x5a5248 : isTent ? 0x8a6a44 : 0x6a4a30);
    const paper = roomMaterial(0xefe6c8, 0xb0a68c);
    const g = new T.Group(); g.name = 'interior';
    // Boden ueber der Modellplatte (sonst liegt die dunkle Sockelflaeche im Bild).
    const fy = by + .1;
    const fl = new T.Mesh(new T.BoxGeometry(bw, .12, bd), floorM); fl.position.set(cx, fy, cz); fl.receiveShadow = true; g.add(fl);
    const ce = new T.Mesh(new T.BoxGeometry(bw, .12, bd), beam); ce.position.set(cx, by + wh, cz); g.add(ce);
    const t = .18;
    for (const sd of [-1, 1]) {
      const m = new T.Mesh(new T.BoxGeometry(t, wh, bd), wall);
      m.position.set(cx + sd * (bw / 2 - t / 2), by + wh / 2, cz); g.add(m);
    }
    const back = new T.Mesh(new T.BoxGeometry(bw, wh, t), wall);
    back.position.set(cx, by + wh / 2, cz - bd / 2 + t / 2); g.add(back);
    const frontZ = cz + bd / 2 - t / 2, gap0 = s.x + s.d0, gap1 = s.x + s.d1 + 1;
    const lw = Math.max(0, gap0 - (cx - bw / 2)), rw = Math.max(0, (cx + bw / 2) - gap1);
    if (lw > .02) { const m = new T.Mesh(new T.BoxGeometry(lw, wh, t), wall); m.position.set(cx - bw / 2 + lw / 2, by + wh / 2, frontZ); g.add(m); }
    if (rw > .02) { const m = new T.Mesh(new T.BoxGeometry(rw, wh, t), wall); m.position.set(gap1 + rw / 2, by + wh / 2, frontZ); g.add(m); }
    // Fenster mit Papier und Holzrahmen an beiden Laengswaenden. Hoehle und Zelt
    // haben keine Fenster (Fels bzw. Stoff).
    if (!isCave && !isTent) for (const sd of [-1, 1]) for (const o of [-.24, .24]) {
      const x = cx + sd * (bw / 2 - t - .02), z = cz + o * bd;
      const p = new T.Mesh(new T.BoxGeometry(.05, wh * .4, bd * .14), paper); p.position.set(x, by + wh * .58, z); g.add(p);
      // 0.99.1: Rahmen duenn AUSSEN auf das Papier legen. Vorher war der Rahmen ein
      // massiver Kasten und deckte das Fenster ganz ab (schwarze Rechtecke).
      const f = new T.Mesh(new T.BoxGeometry(.02, wh * .46, bd * .16), beam); f.position.set(x + sd * .045, by + wh * .58, z); g.add(f);
      // Fensterkreuz wie in der 2D-Ansicht.
      const cr = new T.Mesh(new T.BoxGeometry(.08, wh * .42, .05), beam); cr.position.set(x - sd * .01, by + wh * .58, z); g.add(cr);
    }
    // Tuergang: zwei Pfosten, Sturz, Schwelle.
    for (const sd of [-1, 1]) {
      const m = new T.Mesh(new T.BoxGeometry(.14, wh, t + .1), beam);
      m.position.set(sd < 0 ? gap0 - .07 : gap1 + .07, by + wh / 2, frontZ); g.add(m);
    }
    const lint = new T.Mesh(new T.BoxGeometry(gap1 - gap0 + .3, .22, t + .12), beam);
    lint.position.set((gap0 + gap1) / 2, by + wh - .11, frontZ); g.add(lint);
    const sill = new T.Mesh(new T.BoxGeometry(gap1 - gap0, .1, t + .2), floorM);
    sill.position.set((gap0 + gap1) / 2, by + .05, frontZ); g.add(sill);
    // Tuerblatt (Phase 4): haengt am linken Pfosten und schwingt beim Betreten
    // nach innen auf. Reine Anzeige; Kollision und Tuerkanal bleiben unveraendert.
    const doorPivot = new T.Group();
    doorPivot.position.set(gap0 + .04, by + .02, frontZ);
    doorPivot.userData.a = 0;
    const leafW = Math.max(.4, gap1 - gap0 - .08);
    const leafM = new T.Mesh(new T.BoxGeometry(leafW, wh * .9, .06), roomMaterial(0x6a4a2e));
    leafM.position.set(leafW / 2, wh * .45, 0);
    const leafBar = new T.Mesh(new T.BoxGeometry(leafW * .94, .05, .07), roomMaterial(0x4a3220));
    leafBar.position.set(0, wh * .2, 0); leafM.add(leafBar);
    doorPivot.add(leafM); g.add(doorPivot); g.userData.doorLeaf = doorPivot;
    // Moebel: eigene Formen je Art statt brauner Kisten (0.99.2).
    const items = Array.isArray(s.roomItems) ? s.roomItems : [];
    const wood = roomMaterial(0x7a5334), dark = roomMaterial(0x5a3f28);
    const pale = roomMaterial(0xe8dcc0, 0x8a8272), cloth = roomMaterial(0x9a4a3e);
    const FH = (SW.SCALE && SW.SCALE.furniture) || {};
    const fh = (k, fb) => (+FH[k] > 0 ? +FH[k] : fb);
    const stoneM = roomMaterial(0x8a8578), glowM = new T.MeshBasicMaterial({ color: 0xffd08a });
    roomMats.push(glowM);
    const boxAt = (mat, w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    const cylAt = (mat, r, h, x, y, z) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 10), mat); m.position.set(x, y, z); g.add(m); return m; };
    for (const raw of items) {
      if (!raw || !(raw.w > 0) || !(raw.h > 0)) continue;
      // Bei Baukastenmodellen dieselbe Flaeche wie Aussenmodell und Innenraumwaende.
      const it = br ? Object.assign({}, raw, {
        x: raw.x * br.w / s.w, y: raw.y * br.d / s.h,
        w: raw.w * br.w / s.w, h: raw.h * br.d / s.h
      }) : raw;
      const x = (br ? br.x0 : s.x) + it.x + it.w / 2, z = (br ? br.y0 : s.y) + it.y + it.h / 2;
      const w = Math.max(.2, it.w * .7), d = Math.max(.2, it.h * .7);
      switch (it.kind) {
        case 'rug': case 'runner':
          boxAt(roomMaterial(0x9a5a46), Math.max(.3, it.w * .8), .03, Math.max(.3, it.h * .8), x, fy + .07, z); break;
        case 'bed': case 'bedroll': {
          const bh = fh(it.kind, it.kind === 'bed' ? .56 : .2), bw = Math.max(.7, w * 1.15), bd = Math.max(.5, d * 1.2);
          boxAt(dark, bw, bh * .34, bd, x, fy + bh * .17, z);
          boxAt(pale, bw * .92, bh * .26, bd * .9, x, fy + bh * .47, z);
          boxAt(cloth, bw * .92, .07, bd * .55, x, fy + bh * .78, z + bd * .18);
          boxAt(pale, bw * .5, .1, bd * .22, x, fy + bh * .82, z - bd * .32);
          break;
        }
        case 'table': {
          const th = fh('table', .82);
          boxAt(wood, w, .07, d, x, fy + th - .035, z);
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxAt(dark, .06, th - .07, .06, x + sx * (w / 2 - .06), fy + (th - .07) / 2, z + sz * (d / 2 - .06));
          break;
        }
        case 'bench': {
          const bh = fh('bench', .46);
          boxAt(wood, w, .07, d, x, fy + bh - .035, z);
          for (const sx of [-1, 1]) boxAt(dark, .06, bh - .07, d * .8, x + sx * (w / 2 - .08), fy + (bh - .07) / 2, z);
          break;
        }
        case 'cabinet': {
          const ch = fh('cabinet', 1.12);
          boxAt(wood, w, ch - .05, d, x, fy + ch / 2, z);
          for (const sx of [-1, 1]) boxAt(dark, w * .42, ch * .8, .03, x + sx * w * .23, fy + ch * .54, z + d / 2 + .01);
          for (const sx of [-1, 1]) boxAt(glowM, .03, .05, .03, x + sx * .05, fy + ch * .54, z + d / 2 + .04);
          break;
        }
        case 'crate': {
          const ch = fh('crate', .62);
          boxAt(wood, w, ch, d, x, fy + ch / 2, z);
          boxAt(dark, w * 1.02, .05, d * .18, x, fy + ch / 2, z + d / 2 + .01);
          boxAt(dark, w * .18, .05, d * 1.02, x, fy + ch / 2, z);
          break;
        }
        case 'barrel': {
          const bh = fh('barrel', .78), br = Math.min(w * .42, bh * .24);
          cylAt(wood, Math.max(.16, br), bh, x, fy + bh / 2, z);
          for (const yy of [bh * .27, bh * .76]) cylAt(dark, Math.max(.17, br * 1.04), .04, x, fy + yy, z);
          break;
        }
        case 'pot':
          cylAt(roomMaterial(0x8a5a3a), Math.max(.12, w * .34), fh('pot', .42), x, fy + fh('pot', .42) / 2, z);
          break;
        case 'lantern': {
          const lh = fh('lantern', 1.35);
          boxAt(dark, .07, lh * .72, .07, x, fy + lh * .36, z);
          boxAt(glowM, .18, .2, .18, x, fy + lh * .78, z);
          break;
        }
        case 'altar': {
          const ah = fh('altar', .86);
          boxAt(stoneM, w, .12, d, x, fy + ah - .06, z);
          for (const sx of [-1, 1]) boxAt(stoneM, .12, ah - .15, d * .8, x + sx * (w / 2 - .1), fy + (ah - .15) / 2, z);
          boxAt(glowM, .05, .12, .05, x - w * .2, fy + ah + .06, z);
          boxAt(glowM, .05, .12, .05, x + w * .2, fy + ah + .06, z);
          break;
        }
        case 'incense': case 'offering': {
          const oh = fh(it.kind, .62);
          boxAt(wood, w, .06, d, x, fy + oh - .06, z);
          for (const sx of [-1, 1]) boxAt(dark, .05, oh - .12, .05, x + sx * (w / 2 - .06), fy + (oh - .12) / 2, z);
          cylAt(roomMaterial(0x6a6258), Math.max(.08, w * .2), .12, x, fy + oh, z);
          break;
        }
        case 'scroll': case 'painting':
          boxAt(pale, Math.max(.4, it.w * .9), Math.max(.3, it.h * .9), .03, x, fy + 1.25, cz - bd / 2 + t + .03);
          boxAt(dark, Math.max(.44, it.w * .94), .04, .05, x, fy + 1.25 + Math.max(.15, it.h * .45), cz - bd / 2 + t + .04);
          break;
        case 'window': break; // Fenster sitzen schon in der Wand
        default:
          boxAt(wood, w, it.solid ? .6 : .4, d, x, fy + .06 + (it.solid ? .3 : .2), z);
      }
    }
    // Warmes Licht im Raum: nachts heller, am Tag schwach (das Dach nimmt der Sonne das Licht).
    roomLight = new T.PointLight(0xffc27a, nightAmt > .35 ? 2.2 : 1.5, Math.max(12, bw * 2.2), 2);
    roomLight.position.set(cx, by + wh * .82, cz); g.add(roomLight);
    // Sichtbare Lampe an der Decke (kleine Kugel, keine Lichtsaeule).
    const lamp = new T.Mesh(new T.SphereGeometry(.11, 8, 6), new T.MeshBasicMaterial({ color: 0xffd08a }));
    lamp.position.set(cx, by + wh * .88, cz); g.add(lamp); roomMats.push(lamp.material);
    g.userData.room = s;
    g.userData.floorY = fy;   // Bodenhoehe des offenen Innenraums (Spieler/NPC/Marker)
    g.userData.ceilY = by + wh; // Decke: Kamera bleibt darunter
    scene.add(g); roomGrp = g; roomId = s.x + ',' + s.y + ',' + s.w;
    if (SW.Scenes) SW.Scenes.set('interior', { id: roomId });
    hideOuter(s);
    roomFade();
  }
  // Boden des offenen Innenraums (null: kein Raum offen oder Punkt davor). js/player.js
  // hebt damit die Fuesse auf die sichtbare Bodenplatte statt auf das Gelaende darunter.
  V.roomFloorAt = function (x, y) {
    const s = roomGrp && roomGrp.userData && roomGrp.userData.room;
    if (!s) return null;
    const br = (s.btype && SW.World && SW.World.modelRect3D) ? SW.World.modelRect3D(s) : null;
    if (br ? (x < br.x0 || x > br.x1 || y < br.y0 || y > br.y1) : (x < s.x || x > s.x + s.w || y < s.y || y > s.y + s.h)) return null;
    return typeof roomGrp.userData.floorY === 'number' ? roomGrp.userData.floorY : null;
  };
  // Weicher Uebergang: kurzer dunkler Schleier deckt den Wechsel zwischen
  // Aussenwelt und Innenraum. Beim Verlassen laeuft derselbe Ablauf rueckwaerts.
  let fadeEl = null, fadeT = 0;
  function roomFade() {
    if (!fadeEl) fadeEl = document.getElementById('room-fade');
    if (!fadeEl) return;
    fadeEl.classList.add('on');
    clearTimeout(fadeT);
    fadeT = setTimeout(() => { fadeEl.classList.remove('on'); }, 110);
  }
  function updateRoom() {
    const Wd = W(), p = SW.Player;
    if (!scene || !Wd || !Wd.S || !p) return;
    // (Rueckgabe: ist ein Innenraum offen? Die Kamera rueckt dann in den Raum.)
    let inside = null;
    for (let i = 0; i < Wd.S.length; i++) {
      const s = Wd.S[i];
      if (!s.entered || !s.door) continue;
      if (p.x > s.x + .1 && p.x < s.x + s.w - .1 && p.y > s.y + .1 && p.y < s.y + s.h - .1) { inside = s; break; }
    }
    if (!inside) { if (roomGrp) { roomFade(); disposeRoom(); } return; }
    // Tuerblatt oeffnet sich nach innen, sobald der Innenraum steht.
    if (roomGrp && roomGrp.userData.doorLeaf) {
      const d = roomGrp.userData.doorLeaf, a = d.userData.a || 0;
      if (a < 1.35) { d.userData.a = Math.min(1.35, a + (lastDt || .016) * 2.6); d.rotation.y = d.userData.a; }
    }
    const id = inside.x + ',' + inside.y + ',' + inside.w;
    let rebuild = id !== roomId || !roomGrp;
    // Ein GLB kann erst nach dem Betreten fertig laden. Liegt seine Bodenplatte
    // hoeher als der offene Innenraum, wird dieser einmal neu gebaut.
    if (!rebuild && roomGrp && roomGrp.userData && typeof roomGrp.userData.floorY === 'number' && SW.Collide3D && SW.Collide3D.ground) {
      const g = SW.Collide3D.ground(inside.x + inside.w / 2, inside.y + inside.h / 2, roomGrp.userData.floorY + .5, .2);
      if (typeof g === 'number' && isFinite(g) && g > roomGrp.userData.floorY + .05) rebuild = true;
    }
    if (rebuild) buildInterior(inside);
    else if (roomLight) roomLight.visible = nightAmt > .35;
  }

  // ---- Bild ------------------------------------------------------------
  // drawFrame ist die reine Bildarbeit. Sie laeuft entweder in der eigenen RAF
  // (Fallback) oder aus der Hauptschleife ueber V.tick(). Keine zweite Schleife.
  function drawFrame(now) {
    if (!V.active()) { V.hide(); return false; } // Kampf/Menue: 3D-Welt aus, Arena bzw. 2D uebernimmt
    // Skript-Reihenfolge: das Partikelmodul kann beim Aufbau noch gefehlt haben -> hier nachholen.
    if (SW.Particles3D && !SW.Particles3D.ready && scene) SW.Particles3D.ensure(scene, window.THREE);
    const t = now / 1000, dt = last ? Math.min(.1, t - last) : 0; last = t;
    lastDt = dt || .016;
    const p = SW.Player;
    if (!p) return;
    lastPx = px; lastPy = py;
    // Weiches Nachziehen, bildratenunabhaengig: kein Ruckeln am Anfang/Ende einer Bewegung.
    const k = 1 - Math.exp(-dt * 20);
    px += (p.x - px) * k; py += (p.y - py) * k;
    face = p.face || 0;
    const spd = Math.hypot(px - lastPx, py - lastPy) / Math.max(.0001, dt);
    moving = Math.min(1, spd / 4);
    walkPhase += dt * (3.4 + spd * 1.9); // Schrittphase laeuft mit dem Tempo, springt nicht zurueck
    const cxp = Math.floor(p.x / CS), cyp = Math.floor(p.y / CS);
    // Gleicher Ring wie die Chunks: keine Bäume eine Ebene ausserhalb des Sichtfelds zeichnen.
    // Chunks gestaffelt: ein neuer Chunk je Frame statt 49 auf einmal (keine 25-ms-Spitze).
    if (cxp !== lastCx || cyp !== lastCy) {
      lastCx = cxp; lastCy = cyp;
      ensureChunks(cxp, cyp);
      const sp = CS * VIEW;
      buildProps(cxp * CS - sp, cxp * CS + sp + CS - 1, cyp * CS - sp, cyp * CS + sp + CS - 1);
    } else if (chunkLeft > 0) ensureChunks(cxp, cyp);
    if (mapMode) stepMapBuild();
    // Loch in der groben Karte mit dem Spieler mitfuehren (feiner Boden bleibt sichtbar).
    if (mapCut) { mapCut.value.x = px; mapCut.value.y = py; }
    // Spieler: Fuesse auf der gefallenen Hoehe (p.z), Sprungbogen darueber.
    const feet = p.z === null ? heightAt(px, py) : p.z;
    const bob = (player.userData && player.userData.rig) ? 0 : moving * Math.abs(Math.sin(walkPhase)) * .045;
    player.position.set(px, feet + (p.jumpY || 0) + bob, py);
    // Drehung weich nachziehen (kuerzester Weg), sonst schnappt die Figur bei jeder Richtungsaenderung.
    const wantYaw = -face - Math.PI / 2; // Modell schaut nach -z; face 0 = Osten
    let dyaw = ((wantYaw - player.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
    player.rotation.y += dyaw * (1 - Math.exp(-dt * 14));
    const u = player.userData;
    if (u && u.idle) u.idle(t, moving);
    animateBody(p, u, dt, walkPhase);
    animatePlayerRig(p, moving, spd);
    animateCombat(dt);
    // Innenraum zuerst bestimmen: die Kamera muss in die Naehe ruecken, sonst haengt sie
    // im 3D-Bild hinter der Aussenwand und der Spieler sieht nur Dunkelheit.
    updateRoom();
    const inRoom = !!roomGrp;
    const fp = camMode === 'first';
    // 0.99.3: Die Figur bleibt auch im Haus sichtbar. Vorher war der Innenraum nur eine
    // Kameraansicht ohne Spieler; jetzt laeuft die Figur wirklich durch die Tuer.
    // In der Ego-Ansicht waere der eigene Koerper nur im Bild; dann bleibt er unsichtbar.
    if (player) player.visible = !fp;
    // Kamera auf einer Kugel um den Spieler: camOff dreht, camPitch kippt nach oben/unten.
    // Steht ein Hang im Ruecken, rueckt der Boom naeher heran, statt die Kamera nach oben zu
    // schieben: sonst wird aus jedem flachen Blick im Tal ein Blick von oben.
    // Im Raum fast waagerecht schauen: die Standardneigung (0,5) zeigte nur den Boden
    // und die naechste Wand.
    if (fp) {
      // Ego: Auge auf Kopfhoehe, Blick entlang camOff; camPitch kippt den Blick.
      face = Math.atan2(-Math.cos(camOff), -Math.sin(camOff));
      // Die Standardneigung der dritten Person (Kamera oben) bedeutet in der Ego-Ansicht
      // waagerechten Blick. Ziehen nach unten senkt danach den Blick.
      const eye = feet + camJumpY + CH * .92, cp0 = Math.cos(camPitch), sp0 = Math.sin(camPitch - PITCH[0]), reach0 = 8;
      cam.position.set(px, eye, py);
      cam.lookAt(px - Math.sin(camOff) * cp0 * reach0, eye - sp0 * reach0, py - Math.cos(camOff) * cp0 * reach0);
    } else {
    const pitchUse = inRoom ? Math.max(-.12, Math.min(.5, camPitch)) : camPitch;
    const cp = Math.cos(pitchUse), spp = Math.sin(pitchUse);
    const boom = inRoom ? 3.2 : BACK;
    // Sprunghoehe weich nachziehen (exp-Lerp, dt*8): kein Ruck beim Abspringen oder Landen.
    // Der Kamera-Sonde bleibt die Fusshoehe - sie prueft Boden, nicht den Sprungbogen.
    camJumpY += ((p.jumpY || 0) - camJumpY) * (1 - Math.exp(-dt * 8));
    const gy = feet + camJumpY;
    const TW = SW.Towers;
    let camYp = gy + CH + spp * boom;
    let dist = boom, cxw = px, czw = py, camH = feet;
    for (let i = 0; i < 7; i++) {
      cxw = px + Math.sin(camOff) * cp * dist;
      czw = py + Math.cos(camOff) * cp * dist;
      camH = heightAt(cxw, czw);
      // Turmwand im Ruecken: Boom verkuerzen wie bei einem Hang (nicht durch die Wand).
      if (TW && TW.wallHit && TW.wallHit(cxw, czw, camYp)) { dist *= .78; continue; }
      // Gebaeude und andere 3D-Koerper: Kamera nicht durch die Wand schieben.
      if (SW.Collide3D && SW.Collide3D.block && SW.Collide3D.block(cxw, czw, camYp, .3)) { dist *= .78; continue; }
      const k = dist / boom;
      for (const q of CAM_PROBE) camH = Math.max(camH, heightAt(cxw + q[0] * k, czw + q[1] * k));
      if (camYp >= camH + 1 || dist < 1.8) break;
      dist *= .78;
    }
    // Letzte Sicherung: Steht die Kamera nach dem Verkuerzen noch in einem Koerper
    // (Spieler direkt an der Wand), schiebt resolve sie aus der Wand heraus.
    if (SW.Collide3D && SW.Collide3D.resolve) {
      const rr = SW.Collide3D.resolve(cxw, czw, camYp, .3);
      if (rr && rr.hit) { cxw = rr.x; czw = rr.z; }
    }
    // 0.99.2: Im Raum bleibt die Kamera INNERHALB der Waende. Vorher stand sie beim
    // Betreten hinter der Tuer im Mauerwerk (braune/rote Vollflaeche im Bild).
    let roomBase = null;
    if (inRoom && roomGrp && roomGrp.userData.room) {
      const ceil = roomGrp.userData.ceilY || (camYp + 2);
      // 0.99.2: Kamera auf die INNEN-Bodenplatte beziehen. Am Hang liegt die Platte
      // hoeher als die Fuesse an der Tuer; sonst schaute die Kamera unter dem Teppich durch.
      roomBase = typeof roomGrp.userData.floorY === 'number' ? roomGrp.userData.floorY : feet;
      camYp = Math.max(roomBase + 1.45, Math.min(camYp, ceil - .28));
    }
    cam.position.set(cxw, Math.max(camYp, camH + 1, feet + .7), czw);
    // Blickpunkt wandert mit der Neigung: flach = weit voraus, steil = naeher am Spieler.
    const look = LOOK * (.5 + cp * .5);
    // 0.99.2: Nach oben schauen. Bei negativer Neigung liegt die Kamera tief; der
    // Blickpunkt wandert dann ueber den Kopf, sonst blieb der Himmel unsichtbar.
    const lookY = (roomBase != null ? roomBase : gy) + CH + Math.max(0, -spp) * boom * 1.25;
    cam.lookAt(px - Math.sin(camOff) * look, lookY, py - Math.cos(camOff) * look);
    }
    if (lodPending && SW.Lod3D && SW.Lod3D.ready()) refreshFar();
    recycle(); updateThings(t);
    if (SW.Rig3D && SW.Rig3D.tick) SW.Rig3D.tick(dt);
    updateTowers(dt, t); updateFx(dt);
    if (SW.Weather) {
      SW.Weather.update(dt);
      if (SW.Weather.frame3D) SW.Weather.frame3D(dt, cam, px, py, heightAt);
    }
    if (skyDome) skyDome.position.copy(cam.position);
    if (stars) stars.position.copy(cam.position);
    if (clouds) { clouds.position.set(cam.position.x, 0, cam.position.z); clouds.rotation.y = t * .006; }
    skyT += dt;
    if (skyT > .4) { skyT = 0; applySky(); if (SW.Seasons && SW.Seasons.key() !== propSeason) applyPropSeason(); }
    waterGrp.position.y = Math.sin(t * .9) * .04;
    // Wind, Schatten-Lampe und Partikel vor dem Zeichnen nachziehen.
    const wnd = (SW.Weather && SW.Weather.wind) ? SW.Weather.wind() : 0;
    windU.value = t;
    if (SW.Particles3D) { SW.Particles3D.setWind(wnd); updateParticles(dt, t, p, feet); SW.Particles3D.frame(dt); }
    if (sun && sunDirV) {
      sun.position.set(px + sunDirV.x * 90, feet + sunDirV.y * 90, py + sunDirV.z * 90);
      sun.target.position.set(px, feet, py);
      sun.target.updateMatrixWorld();
    }
    // Sprint: ein paar Grad mehr Bildwinkel. Kein Zoomen, nur ein Gefuehl von Tempo.
    const wantFov = FOV + (p.sprinting ? 3.5 : 0);
    if (Math.abs(cam.fov - wantFov) > .03) { cam.fov += (wantFov - cam.fov) * (1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix(); }
    rd.render(scene, cam);
    // Detailstufe: anhaltend langsam -> Aufloesung senken (einmal), nie wieder hoch.
    if (dt > .045) slow++; else slow = Math.max(0, slow - 2);
    if (slow > 60 && dprCap > .85) { dprCap = .85; rd.setPixelRatio(.85); slow = 0; }
    const perf = SW.View3D && SW.View3D.perf;
    if (perf) perf.sample(dt, rd.info.render);
    return true;
  }
  function frame(now) {
    if (!V.active()) { V.hide(); return; }
    raf = requestAnimationFrame(frame);
    if (SW.paused) return; // Menue offen: Schleife bleibt, aber kein Bild
    drawFrame(now);
  }
  // Wird von js/main.js aufgerufen, wenn die Engine laeuft. Dann gibt es keine 3D-RAF.
  V.tick = function (now) {
    if (!V.ready) return false;
    // Menue, Dialog, Shop oder Titel: kein 3D-Bild und keine Animationen. Das
    // Canvas bleibt stehen; beim Fortsetzen zeichnet der naechste Tick weiter.
    if (SW.paused) return false;
    return drawFrame(now || performance.now());
  };

  // ---- Oeffentlich ------------------------------------------------------
  V.active = function () {
    return !V.contextLost && !!(SW.Visual && SW.Visual.isThree && SW.Visual.isThree() && !(SW.Combat && SW.Combat.active) && !(SW.Trials && SW.Trials.active));
  };
  V.show = function () {
    // Erster Aufbau: px/py standen noch auf 0, sonst gilt jedes Objekt als "fern" (LOD).
    if (SW.Player && lastCx === 1e9) { px = SW.Player.x; py = SW.Player.y; }
    if (!V.ready) V.contextLost = false;
    if (!V.ready && !setup()) return false;
    if (mapMode) startMapBuild();
    applyDist();
    if (cv.style.display !== 'block') { cv.style.display = 'block'; resize(); }
    const perf = SW.View3D && SW.View3D.perf;
    if (perf && !perf.visible()) perf.show(); // FPS-Box oben rechts
    if (SW.Fx3D) SW.Fx3D.hide(); // 0.99.3: Effekseer bleibt im 3D-Bild aus
    if (SW.Particles3D && !SW.Particles3D.ready && scene) SW.Particles3D.ensure(scene, window.THREE);
    if (SW.Phys3D && SW.Phys3D.debrisAttach && scene) SW.Phys3D.debrisAttach(scene); // Truemmer-Mesh nachholen
    registerColliders();
    // Laeuft die Engine, treibt sie das Bild ueber V.tick(); sonst eigene RAF als Fallback.
    const driven = !!(SW.Engine && SW.Engine.state === 'running');
    if (!raf && !driven) { last = 0; raf = requestAnimationFrame(frame); }
    return true;
  };
  V.hide = function () {
    disposeRoom(); // Aussenmodell wieder einblenden (hideOuter rueckgaengig)
    if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) cv.style.display = 'none';
    if (SW.Fx3D) SW.Fx3D.hide();
    // Die Messbox gehoert jetzt der Engine und bleibt auch im 2D-Stil sichtbar.
  };
  // HUD/Joystick auf #game, waehrend der 3D-Boden darunter liegt.
  V.drawOverlay = function (c, cw, ch) {
    c.clearRect(0, 0, cw, ch);
    // Wetter ueber dem 3D-Bild: Regen, Schnee, Blueten und Asche als leichte 2D-Schicht.
    if (SW.Weather && SW.Weather.draw2D) { try { SW.Weather.draw2D(c, cw, ch, lastDt); } catch (e) { /* Effekt optional */ } }
    // 0.99.58: Bodenbeute (Waffen/Ruestung) auch im 3D-Stil sichtbar.
    if (SW.Loot && SW.Loot.draw3dOverlay) { try { SW.Loot.draw3dOverlay(c, cw, ch, cam, heightAt, SW.dpr || 1); } catch (e) { /* Beute-Marker optional */ } }
    const j = SW.Input && SW.Input.joy, dpr = (SW.dpr || 1);
    if (j && j.active) {
      c.strokeStyle = 'rgba(232,224,208,.5)'; c.lineWidth = 3 * dpr; c.beginPath(); c.arc(j.bx * dpr, j.by * dpr, SW.Input.RAD * dpr, 0, 6.2832); c.stroke();
      c.fillStyle = 'rgba(232,224,208,.35)'; c.beginPath(); c.arc(j.cx * dpr, j.cy * dpr, 26 * dpr, 0, 6.2832); c.fill();
    }
    // Schadenszahlen des Weltkampfs an die 3D-Position haengen (2D zeichnet sie hier nicht).
    const X = SW.WCombat;
    if (X && X.active && X.floats && cam && window.THREE) {
      const list = X.floats(), v = new window.THREE.Vector3();
      c.save(); c.textAlign = 'center'; c.font = '700 ' + Math.round(15 * dpr) + 'px sans-serif';
      c.lineWidth = 3 * dpr; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineJoin = 'round';
      for (const f of list) {
        v.set(f.x, heightAt(f.x, f.y) + 1.6 + f.t * 1.1, f.y).project(cam);
        if (v.z > 1) continue;
        const sx = (v.x * .5 + .5) * cw, sy = (-v.y * .5 + .5) * ch;
        c.globalAlpha = Math.max(0, 1 - f.t);
        c.strokeText(f.txt, sx, sy); c.fillStyle = f.col; c.fillText(f.txt, sx, sy);
      }
      c.restore();
    }
  };
  V.heightAt = heightAt;
  // Diagnose/Tests: gemeldete Kollisionen, aktiver Innenraum und Gebaeudehoehen.
  V.colliderDebug = function () { return { count: V.colliders || 0, sig: colliderSig, collide3d: SW.Collide3D ? SW.Collide3D.count() : null, glb: SW.GLBCollide3D ? SW.GLBCollide3D.debug() : null }; };
  V.roomDebug = function () {
    const T = window.THREE, out = { open: !!roomGrp, id: roomId, mats: roomMats.length, light: !!roomLight };
    if (roomGrp && roomGrp.userData.doorLeaf) out.door = +(roomGrp.userData.doorLeaf.userData.a || 0).toFixed(2);
    if (roomGrp && T && T.Box3) {
      const b = new T.Box3().setFromObject(roomGrp);
      out.box = [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map(v => Math.round(v * 100) / 100);
    }
    return out;
  };
  V.buildingHeight = buildingHeight;
  V.scene = function () { return scene; }; // Szene fuer Physik-Truemmer und Tests (nur lesen)
  V.fxDebug = function () { return SW.Fx3D ? SW.Fx3D.debug() : null; }; // Partikel-Zustand (Tests)
  // Gesamter Effekt-Zustand: Vorrat, Truemmer, Schatten (Tests, Diagnose).
  V.fxInfo = function () {
    return {
      particles: SW.Particles3D ? SW.Particles3D.debug() : null,
      debris: (SW.Phys3D && SW.Phys3D.debrisDebug) ? SW.Phys3D.debrisDebug() : null,
      shadows: !!(rd && rd.shadowMap && rd.shadowMap.enabled),
      night: Math.round(nightAmt * 100) / 100, moon: moonMat ? Math.round(moonMat.opacity * 100) / 100 : null,
      wind: windU.value, onsen: onsenPts.length,
      // Licht und Groessen (0.96.0, Tests): Sonne, Himmelslicht, Belichtung sowie
      // Gebaeude-, Baum- und Turmhoehe in Welteinheiten.
      light: (sun && hemi && rd) ? { sun: Math.round(sun.intensity * 100) / 100, hemi: Math.round(hemi.intensity * 100) / 100, exposure: Math.round(rd.toneMappingExposure * 100) / 100 } : null,
      size: { house: lastHouseSy,
        tree: (SW.Models && SW.Models.treeHeight) ? SW.Models.treeHeight('pine') : 0,
        tower: (SW.Towers && SW.Towers.list && SW.Towers.list.length) ? Math.max.apply(null, SW.Towers.list.map(t => t.h || 0)) : 0 }
    };
  };
  // Groesster Instanz-Massstab je Baumart (Tests: kein Riesenbaum mehr, Punkt 6).
  V.treeDebug = function () {
    const out = {};
    for (const [key, m] of insts) {
      const md = propMeta.get(key);
      if (!md || !SW.SCALE || !SW.SCALE.tree || !SW.SCALE.tree[md.geomKey]) continue;
      let mx = 0; const a = m.instanceMatrix.array;
      for (let i = 0; i < m.count; i++) {
        const o = i * 16, s = Math.sqrt(a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2]);
        if (s > mx) mx = s;
      }
      out[md.geomKey] = Math.round(mx * 100) / 100;
    }
    return out;
  };
  // Wo teilt flushProps nah/fern? (Tests, Debug: Abstand des Splits und der Bezugspunkt)
  V.lodDebug = function () { return { px: px, py: py, player: SW.Player ? [SW.Player.x, SW.Player.y] : null, dist: LOD_DIST, pending: lodPending }; };
  // Spaet geladene GLBs: naechster Frame baut die sichtbaren Chunks neu und
  // meldet die Collider nach. Nur ein Neubau, keine dauerhafte Last.
  V.refreshGlb = function () {
    if (!V.ready) return false;
    lastCx = lastCy = 1e9;
    return true;
  };
  // Eigene Modelle (Tests, Debug): was geladen wurde und wie viele Klone stehen.
  V.glbDebug = function () {
    const out = SW.Assets3D && SW.Assets3D.glbInfo ? SW.Assets3D.glbInfo() : { loaded: [] };
    out.clones = glbGrp ? glbGrp.children.length : 0;
    out.cap = GLB_CAP;
    // Automatische Fundamente unter Editor-Gebaeuden (Hangausgleich).
    out.foundations = glbBaseGrp ? glbBaseGrp.children.map(o => ({ x: o.position.x, y: o.position.y, z: o.position.z,
      size: o.geometry && o.geometry.parameters ? [o.geometry.parameters.width, o.geometry.parameters.height, o.geometry.parameters.depth] : null })) : [];
    return out;
  };
  // Kleine Diagnose fuer Tests: sind Tuerme, Sprung-Effekte und Wetter wirklich in der Szene?
  V.sceneDebug = function () {
    let meshes = 0; if (towerGrp) towerGrp.traverse(o => { if (o.isMesh) meshes++; });
    const inst = [], far = [];
    for (const [key, m] of insts) inst.push(key + ':' + m.count);
    for (const [key, m] of farInsts) far.push(key + ':' + m.count);
    return { towers: !!towerGrp, towerMeshes: meshes, lanterns: towerLights.length, fx: fxPool.length,
             props: propGrp ? propGrp.children.length : 0, instances: inst, far: far, lod: SW.Lod3D ? SW.Lod3D.debug() : null, sky: !!skyDome, stars: !!stars,
             clouds: !!clouds, cloudsN: clouds ? clouds.count : 0, water: !!waterMat,
             fog: scene ? [Math.round(scene.fog.near), Math.round(scene.fog.far)] : null };
  };
  V.camDebug = function () { return cam ? { x: cam.position.x, y: cam.position.y, z: cam.position.z, far: cam.far, py: py, px: px, h: heightAt(px, py), pitch: camPitch, mode: camMode, playerVisible: !!(player && player.visible) } : null; };
  V.camMode = function () { return camMode; };
  V.setCamMode = function (m) {
    camMode = m === 'first' ? 'first' : 'third';
    try { localStorage.setItem('sw_3d_cam', camMode); } catch (e) { /* egal */ }
    return camMode;
  };
  V.toggleCam = function () { return V.setCamMode(camMode === 'first' ? 'third' : 'first'); };
  // Draw-Calls/Dreiecke des letzten Bildes (Budget-Check, Tests).
  V.renderInfo = function () { return rd ? { draw: rd.info.render.calls, tri: rd.info.render.triangles, heap: (performance.memory && performance.memory.usedJSHeapSize) || 0 } : null; };
  // Eigene 3D-Stufe und Pixelverhaeltnis fuer den Messmodus.
  V.qualityDebug = function () {
    return { tier: tier, dprCap: dprCap, dpr: rd ? rd.getPixelRatio() : null, shadows: !!(rd && rd.shadowMap && rd.shadowMap.enabled) };
  };
  // cover = kleinster Radius (Kacheln), bis zu dem rundum geladene Chunks liegen.
  // Direkt nach dem Wechsel auf "map" ist der Wert kleiner, weil gestaffelt gebaut wird.
  V.chunkDebug = function () {
    const P = SW.Player; let cover = 0;
    if (P) for (let a = 0; a < 16; a++) {
      const ca = Math.cos(a / 16 * TAU), sa = Math.sin(a / 16 * TAU); let d = 0;
      for (; d <= CS * 13; d += 1) if (!loaded(P.x + ca * d, P.y + sa * d)) break;
      if (a === 0 || d < cover) cover = d;
    }
    return { loaded: chunks.size, left: chunkLeft, view: VIEW, map: mapMode, cut: MAP_CUT, cover };
  };
  V.bossPads = function () { return bossPads; };
  V.cameraYaw = function () { return camOff; };
  V.cameraPitch = function () { return camPitch; };
  // Sichtweite: Chunk-Radius 3–8 (7x7 ... 17x17) oder 'map' (ganze Welt als grobe Flaeche).
  V.STEPS = STEPS;
  V.dist = function () { return mapMode ? 'map' : VIEW; };
  V.mapDebug = function () { return { job: !!mapJob, row: mapJob ? mapJob.row : -1, rows: mapJob ? mapJob.ny : -1, built: !!mapMesh, visible: !!(mapMesh && mapMesh.visible), step: MAP_STEP, cut: mapCut ? mapCut.value.z : 0 }; };
  // Nur fuer Tests: Radius des Lochs in der groben Karte (0 = kein Loch).
  V.setMapCut = function (r) { if (mapCut) mapCut.value.z = Math.max(0, +r || 0); return mapCut ? mapCut.value.z : -1; };
  V.setDist = function (v) {
    if (v === 'map') mapMode = true;
    else if (STEPS.indexOf(+v) >= 0) { VIEW = +v; mapMode = false; }
    else return false;
    try { localStorage.setItem('sw_3d_dist', String(V.dist())); } catch (e) { /* egal */ }
    if (V.ready) { if (mapMode) startMapBuild(); applyDist(); lastCx = lastCy = 1e9; }
    return true;
  };

  // ---- Lebenszyklus -----------------------------------------------------
  // Verlaesst der Spieler den 3D-Stil, wird der grosse Renderer samt Chunks,
  // Karte, Himmel, Wolken, Partikeln und GLB-Klonen freigegeben. Der Canvas
  // verschwindet; ein spaeterer Wechsel baut alles ueber setup() neu auf.
  // Geteilte Geometrie aus models.js/GLB wird NICHT freigegeben: sie gehoert
  // dem Modell-Cache und wird beim naechsten Aufbau weiterverwendet.
  function dropGeometry(o) {
    if (o && o.geometry && o.geometry.dispose) o.geometry.dispose();
  }
  function dropObject(o) {
    if (!o) return;
    if (o.traverse) {
      o.traverse(x => {
        if (x.geometry && x.geometry.dispose) x.geometry.dispose();
        if (x.material) {
          const list = Array.isArray(x.material) ? x.material : [x.material];
          for (const m of list) {
            if (!m) continue;
            if (m.map && m.map.dispose) m.map.dispose();
            if (m.dispose) m.dispose();
          }
        }
      });
    } else {
      dropGeometry(o);
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) { if (m) { if (m.map && m.map.dispose) m.map.dispose(); if (m.dispose) m.dispose(); } }
      }
    }
  }
  function clearGroup(g) { if (g) while (g.children.length) g.remove(g.children[g.children.length - 1]); }

  V.dispose = function () {
    const had = !!(rd || cv || scene);
    try {
      if (raf) cancelAnimationFrame(raf); raf = 0;
      if (mapTimer) { clearTimeout(mapTimer); mapTimer = 0; }
      mapJob = null;
      try { disposeRoom(); } catch (e) { /* Raum ist optional */ }
      try { if (SW.Weather && SW.Weather.detach) SW.Weather.detach(); } catch (e) { /* Wetter optional */ }
      try {
        if (SW.Phys3D) {
          if (SW.Phys3D.debrisClear) SW.Phys3D.debrisClear();
          if (SW.Phys3D.debrisDetach) SW.Phys3D.debrisDetach();
        }
      } catch (e) { /* Truemmer optional */ }
      try { if (SW.Particles3D && SW.Particles3D.dispose) SW.Particles3D.dispose(); } catch (e) { /* Partikel optional */ }
      try { if (SW.Rig3D && SW.Rig3D.dispose) SW.Rig3D.dispose(); } catch (e) { /* Rigs optional */ }
      try { if (SW.Wildlife && SW.Wildlife.detach3d) SW.Wildlife.detach3d(); } catch (e) { /* Tiere optional */ }
      V._wildAttached = 0;
      try { if (SW.Towers && SW.Towers.dispose) SW.Towers.dispose(); } catch (e) { /* Tuerme optional */ }

      if (chunkGrp) chunkGrp.traverse(dropGeometry);
      if (waterGrp) waterGrp.traverse(dropGeometry);
      if (glbBaseGrp) glbBaseGrp.traverse(dropGeometry);
      clearGroup(chunkGrp); clearGroup(waterGrp);
      clearGroup(propGrp); clearGroup(thingGrp); clearGroup(glbGrp); clearGroup(glbBaseGrp);

      // Diese Objekte sind lokal und duerfen ihre Geometrie/Materialien abgeben.
      if (slash) dropObject(slash);
      if (arrow) dropObject(arrow);
      if (glow) dropObject(glow);
      if (mapMesh) { dropObject(mapMesh); mapMesh = null; }
      if (skyDome) { dropObject(skyDome); skyDome = null; }
      if (moon) { dropObject(moon); moon = null; }
      if (stars) { dropObject(stars); stars = null; }
      if (clouds) { dropObject(clouds); clouds = null; }
      if (matTerrain) { if (matTerrain.map) matTerrain.map.dispose(); matTerrain.dispose(); matTerrain = null; }
      if (matSkirt) { matSkirt.dispose(); matSkirt = null; }
      if (waterMat) { waterMat.dispose(); waterMat = null; }
      if (glowMat) { glowMat.dispose(); glowMat = null; }
      if (skyMat) { skyMat.dispose(); skyMat = null; }
      if (moonMat) { moonMat.dispose(); moonMat = null; }
      if (cloudMat) { if (cloudMat.map) cloudMat.map.dispose(); cloudMat.dispose(); cloudMat = null; }
      if (mapMat) { if (mapMat.map) mapMat.map.dispose(); mapMat.dispose(); mapMat = null; }
      mapCut = null;

      if (cv) {
        if (V._onContextLost) cv.removeEventListener('webglcontextlost', V._onContextLost);
        if (V._onContextRestored) cv.removeEventListener('webglcontextrestored', V._onContextRestored);
      }
      V._onContextLost = V._onContextRestored = null;
      if (rd) {
        try { rd.dispose(); } catch (e) { /* Renderer schon weg */ }
        try { if (rd.forceContextLoss) rd.forceContextLoss(); } catch (e) { /* optional */ }
      }
      if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
      try { window.removeEventListener('resize', resize); } catch (e) { /* egal */ }
    } catch (e) {
      V.error = String((e && e.message) || e);
    }

    chunks.clear(); insts.clear(); buckets.clear(); farInsts.clear(); propMeta.clear();
    cv = rd = scene = cam = hemi = sun = null;
    player = arrow = slash = glow = null;
    chunkGrp = waterGrp = propGrp = thingGrp = bldGrp = glbGrp = glbBaseGrp = towerGrp = null;
    skyDome = skyMat = stars = clouds = cloudMat = moon = moonMat = null;
    matTerrain = matSkirt = waterMat = glowMat = null;
    mapMesh = null; mapJob = null; mapTimer = 0; mapMat = null; mapCut = null;
    roomGrp = null; roomId = ''; roomMats = []; roomLight = null; outerHidden = [];
    towerLights = []; fxPool = []; fxN = 0; fxPm = null; fxSpark = 0; fxLand = 0; fxHurt = 0;
    px = py = 0; face = 0; lastPx = lastPy = 0; moving = 0; walkPhase = 0;
    camOff = 0; camPitch = PITCH[0]; dragId = -1; keys = {};
    skyT = 0; nightAmt = 0; slow = 0; fast = 0; lastDt = .016; camJumpY = 0;
    lastCx = lastCy = 1e9; chunkLeft = 0; last = 0; colliderSig = '';
    V.ready = false; V.error = null; V.colliders = 0; V._resizeBound = false; V.contextLost = false;
    V._disposedAt = Date.now();
    return had;
  };

  return V;
})();
