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
  let VIEW = 3, mapMode = false;           // Standard 7x7; mapMode = eine grobe Flaeche der ganzen Welt
  try {
    const s = localStorage.getItem('sw_3d_dist');
    if (s === 'map') mapMode = true;
    else if (STEPS.indexOf(+s) >= 0) VIEW = +s;
  } catch (e) { /* Einstellung optional */ }
  // Spieler ist jetzt 0,75-mal so gross (models.js): Kamera rueckt mit, sonst wirkt er winzig.
  const EYE = 4.2, BACK = 5.0, LOOK = 2.3, CH = .95, FOV = 58; // CH = Kamerahoehe ueber den Fuessen
  const PITCH = [.5, -.22, 1.3];           // Kamera-Neigung: Standard, flachster und steilster Blick
  const CAM_PROBE = [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4], [2.8, 0], [0, 2.8]];
  const PROP_LIM = 420, HOUSE_LIM = 90, THING_R = 70;
  // Platz je Sorte. Gezeichnet wird nach Naehe zum Spieler, damit keine Kollisionsflaeche
  // ohne sichtbares Modell in der Naehe steht (sonst unsichtbare Waende im Wald).
  const CAP = { pine: 520, broad: 520, sakura: 400, dead: 300, bamboo: 320, rock: 340, pillar: 200, birch: 260, maple: 260, grass: 900, flower: 420, snowcap: 160, blossom: 320, petal: 420, snowpatch: 520,
    paddy: 60, canal: 60, jizo: 70, teahouse: 4, sekisho: 2, komainu: 90, chozuya: 50,
    matsuri: 3, onsen: 3, palisade: 60 };
  const capFor = k => CAP[k] || PROP_LIM;
  let cv, rd, scene, cam, hemi, sun, player, arrow, chunkGrp, waterGrp, propGrp, thingGrp, glow, glowMat, waterMat, raf = 0;
  // Himmel, Türme (js/towers.js), Wetter (js/weather.js) und Sprung-Effekte.
  let skyDome, skyMat, stars, clouds = null, cloudMat = null, towerGrp = null, towerLights = [], fxPool = [], fxN = 0, towerT = 0;
  let slash = null, slashMat = null, slashWeapon = '';
  let last = 0, lastCx = 1e9, lastCy = 1e9, tier = 'low';
  let px = 0, py = 0, face = 0, lastPx = 0, lastPy = 0, moving = 0, walkPhase = 0;
  let camOff = 0, camPitch = PITCH[0], dragId = -1, dragX = 0, dragY = 0, keys = {};
  let skyT = 0, dprCap = 1, slow = 0, fast = 0, lastDt = .016, camJumpY = 0;

  const mobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '') || Math.min(screen.width, screen.height) < 500;
  const TAU = 6.283185307;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => { a = a % TAU; return a < 0 ? a + TAU : a; }; // volle 360 Grad, kein Anschlag

  // ---- Berge: grosse, weiche Hoehen, je Biom anders -----------------------
  // Zwei weiche Rausch-Ebenen (bilinear interpoliert) ergeben breite Haenge statt
  // Zinnen pro Kachel; die Amplitude kommt aus der Region (Drachenwall hoch, Dorf flach).
  // Hochgebirge: Gipfel 200-300 Kacheln. Laufen reicht nicht mehr, Klettern ist Pflicht.
  const AMP = { 0: 7, 1: 6, 2: 10, 3: 14, 6: 8, 9: 10, 12: 240, 13: 150, 14: 12, 16: 230, 17: 12, 18: 58, 19: 120, 20: 260, 21: 100, 22: 250, 23: 205, 24: 210, 25: 215 };
  // Nebel weiter hinten: die hohen Gipfel muessen von Weitem stehen bleiben (Kamera-Far 320).
  const FOG_NEAR = 62, FOG_FAR = 150, MAP_FAR = 5200; // Grundnebel; Wetter (js/weather.js) skaliert ihn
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
  function mountain(x, y) {
    const m = .62 * sn(x, y, 54, 701) + .38 * sn(x, y, 21, 702);
    // Schwelle tiefer als frueher: sonst kippte die Haelfte der Karte auf genau 0 und lag
    // als gruene Platte auf einer Hoehe. Jetzt traegt fast jede Kachel eine kleine Neigung.
    const k = clamp((m - .30) / .70, 0, 1);
    let h = Math.pow(k, 1.5); // steiler als k*k: Haenge kommen ueber 45 Grad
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
  function valleyAt(x, y) {
    return (sn(x, y, 150, 705) - .5) * 3.4 + (sn(x, y, 46, 706) - .5) * .7 + (sn(x, y, 17, 707) - .5) * .30;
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
  // Eckenhoehe: Mittel der bis zu vier angrenzenden Kacheln (glatte Kanten).
  function cornerH(x, y) {
    let s = 0, k = 0;
    for (let j = -1; j <= 0; j++) for (let i = -1; i <= 0; i++) {
      const tx = x + i, ty = y + j;
      if (tx < 0 || ty < 0 || tx >= W().WIDTH || ty >= W().HEIGHT) continue;
      s += tileH(W().t(tx, ty), tx, ty); k++;
    }
    return k ? s / k : 0;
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
    for (let j = -VIEW; j <= VIEW; j++) for (let i = -VIEW; i <= VIEW; i++) {
      const key = (cxp + i) + ',' + (cyp + j);
      want.add(key);
      if (!chunks.has(key)) need.push([cxp + i, cyp + j, Math.max(Math.abs(i), Math.abs(j))]);
    }
    need.sort((a, b) => a[2] - b[2]);
    const limit = lastCx === 1e9 ? Math.min(9, need.length) : Math.min(1, need.length);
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
  const MAP_STEP = 64;                     // eine Karte-Probe alle 64 Kacheln (grobe Form, viele Berge/Taeler)
  let mapMesh = null, mapJob = null;
  function startMapBuild() {
    if (mapMesh || mapJob || !scene) return;
    const Wd = W().WIDTH, Ht = W().HEIGHT, nx = Math.ceil(Wd / MAP_STEP) + 1, ny = Math.ceil(Ht / MAP_STEP) + 1;
    const idx = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    mapJob = { nx, ny, row: 0, pos: new Float32Array(nx * ny * 3), col: new Float32Array(nx * ny * 3), uv: new Float32Array(nx * ny * 2), idx, rgb: [0, 0, 0] };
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
        j0.pos[o] = wx; j0.pos[o + 1] = tileH(ty, wx, wy) - .35; j0.pos[o + 2] = wy;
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
    mapMesh = new T.Mesh(g, matTerrain);
    mapMesh.frustumCulled = false; mapMesh.visible = mapMode; mapMesh.matrixAutoUpdate = false;
    scene.add(mapMesh);
    mapJob = null;
  }
  function applyDist() {
    if (!scene) return;
    scene.fog.near = mapMode ? 90 : FOG_NEAR;
    scene.fog.far = mapMode ? MAP_FAR : FOG_FAR;
    if (cam) { cam.far = mapMode ? 9000 : 340; cam.updateProjectionMatrix(); }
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
  function pushProp(key, geomKey, item, vs) {
    bucket(key).push(item);
    if (!insts.has(key)) {
      const T = window.THREE, geo = SW.Models.prop(geomKey, { v: vs || 0 });
      // Eigene Materialkopie je Sorte: nur so laesst sich eine Baumart allein umfaerben.
      const mat = SW.Models.material().clone();
      const m = new T.InstancedMesh(geo, mat, /house|hut|hall|shrine|tent|cave/.test(geomKey) ? HOUSE_LIM : capFor(geomKey));
      m.count = 0; m.frustumCulled = false;
      insts.set(key, m); propGrp.add(m);
    }
  }
  function flushProps() {
    for (const [key, m] of insts) {
      const list = buckets.get(key) || [];
      const n = Math.min(list.length, m.instanceMatrix.count);
      for (let i = 0; i < n; i++) {
        const it = list[i];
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
      }
      m.count = n; m.instanceMatrix.needsUpdate = true;
    }
    for (const b of buckets.values()) b.length = 0;
  }

  function treeKind(x, y, t) {
    const T = W().T, reg = W().regionAt(x, y);
    if (reg === 17) return 'sakura';
    if (t === T.BAMBOO) return 'bamboo';
    if (t === T.ASH || t === T.LAVA) return 'dead';
    if (t === T.SNOW) return 'pine';
    if (reg === 3 || reg === 9) return W().h(x, y, 12) > .45 ? 'maple' : 'pine'; // Westwaelder: roter Ahorn
    if (W().h(x, y, 11) > .82) return 'birch';                                    // helle Birken dazwischen
    return W().h(x, y, 3) < .55 ? 'pine' : 'broad';
  }
  const S_KIND = { house: 'house', hut: 'hut', hall: 'hall', shrine: 'shrine', tent: 'tent', cave: 'cave' };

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

  function buildProps(x0, x1, y0, y1) {
    const Wd = W(), T = Wd.T, glowList = [];
    const lists = { pine: [], broad: [], sakura: [], dead: [], bamboo: [], rock: [], pillar: [], birch: [], maple: [], grass: [], flower: [], snowcap: [], blossom: [], petal: [], snowpatch: [],
      paddy: [], canal: [], jizo: [], teahouse: [], sekisho: [], matsuri: [], onsen: [], palisade: [] };
    const sk = (SW.Seasons && SW.Seasons.key) ? SW.Seasons.key() : '';
    const winter = sk === 'winter', spring = sk === 'spring';
    const near2 = (x, y) => (x + .5 - px) * (x + .5 - px) + (y + .5 - py) * (y + .5 - py);
    for (let y = Math.max(0, y0); y <= Math.min(Wd.HEIGHT - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(Wd.WIDTH - 1, x1); x++) {
        const o = Wd.o(x, y);
        const h = Wd.h(x, y, 7), xf = x + .5, zf = y + .5;
        const sf = surf(xf, zf), y0h = sf.h;
        if (!o) {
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
          // 5 % Riesenbaeume (3-4x): im Wald wirkt der Spieler dann wirklich klein.
          const giant = Wd.h(x, y, 61) < .05 ? 3 + Wd.h(x, y, 63) : 1;
          lists[k].push({ x: xf, y: y0h - .05, z: zf, r: h * 6.28, sx: s * giant, sy: syv * giant, sz: s * giant, d: near2(x, y) });
          // Fruehling: feste rosa Blueten am Baumkopf (nicht nur Wetterpartikel).
          const th = (SW.Models.propHeight ? SW.Models.propHeight(k, Math.floor(h * 6.99)) : 2.4) * syv * giant;
          if (spring && h > .42) lists.blossom.push({ x: xf, y: y0h + th * .52, z: zf, r: h * 6.28, sx: s * giant * .8, sy: s * giant * .6, sz: s * giant * .8, d: near2(x, y) });
          // Fruehling: Bluetenteppich auf dem Boden unterm Baum.
          if (spring && h > .35) lists.petal.push({ x: xf + (Wd.h(x, y, 31) - .5) * 1.2, y: heightAt(xf, zf) + .03, z: zf + (Wd.h(x, y, 37) - .5) * 1.2, r: h * 6.28, sx: 1 + h * .9, sy: 1, sz: 1 + h * .9, d: near2(x, y) + .3, n: [sf.nx, sf.ny, sf.nz] });
        } else if (o === Wd.O.BAMBOO) {
          lists.bamboo.push({ x: xf, y: y0h - .05, z: zf, r: h * 6.28, d: near2(x, y) });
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
      const kind = S_KIND[s.type] || 'house';
      const cx = s.x + s.w / 2, cz = s.y + s.h / 2;
      const sy = kind === 'hall' ? 3.4 : kind === 'shrine' ? 3.0 : kind === 'hut' ? 1.9 : kind === 'tent' ? 2.2 : kind === 'cave' ? 2.6 : 2.5;
      const v = Math.floor((s.v || 0) * 3.99);
      const by = heightAt(cx, cz) - .12;
      pushProp(kind, kind, { x: cx, y: by, z: cz, sx: Math.max(1.1, s.w * .96), sy, sz: Math.max(1.1, s.h * .96), r: 0 }, v);
      // Winter: weisse Schneehaube auf dem Dach.
      if (winter && kind !== 'cave') pushProp('snowcap', 'snowcap', { x: cx, y: by + sy * .68, z: cz, sx: Math.max(1.1, s.w) * 1.04, sy: sy * .5, sz: Math.max(1.1, s.h) * 1.04, r: 0 });
      if (s.type === 'house' || s.type === 'hut' || s.type === 'hall') glowList.push({ x: cx, y: heightAt(cx, cz) + sy * .3, z: cz + s.h * .47 });
      // 0.92: Bambus-Palisade an der Seite mancher Gehoefte (Dorfrand).
      if ((s.type === 'house' || s.type === 'hut') && Wd.h(Math.floor(cx), Math.floor(cz), 141) > .45) {
        const fx = cx - s.w / 2 - .85;
        pushProp('palisade', 'palisade', { x: fx, y: heightAt(fx, cz) - .05, z: cz, r: Math.PI / 2, d: near2(fx, cz) }, Math.floor((s.v || 0) * 1.99));
      }
      // 0.92: Matsuri-Buehne vor manchen Schreinen (Festplatz).
      if ((s.type === 'shrine' || s.type === 'hall') && Wd.h(Math.floor(cx), Math.floor(cz), 151) > .45) {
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
    flushProps();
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
    if (!m) { m = p.make(); p.arr.push(m); thingGrp.add(m); }
    m.visible = true; m.position.set(x, y, z); m.rotation.y = ry || 0;
    p.n++;
    return m;
  }
  function recycle() { for (const k in pool) { const p = pool[k]; for (let i = p.n; i < p.arr.length; i++) p.arr[i].visible = false; p.n = 0; } }
  const faceTo = (dx, dz) => Math.atan2(-dx, -dz);
  function enemyKey(t) {
    const s = String(t || '');
    if (/wolf|beast|dog/i.test(s)) return 'enemy:wolf';
    if (/warden|boss/i.test(s)) return 'enemy:warden';
    if (/oni/i.test(s)) return 'enemy:oni';
    if (/monk|templ/i.test(s)) return 'enemy:monk';
    if (/shadow|ninja|assassin/i.test(s)) return 'enemy:shadow';
    return 'enemy:bandit';
  }
  function updateThings(t) {
    if (!SW.Player) return;
    const p = SW.Player, R = THING_R, near = (x, y) => Math.abs(x - p.x) < R && Math.abs(y - p.y) < R;
    const H = (x, y) => heightAt(x, y);
    const C = SW.Combat, I = SW.Inv, S = SW.Shop, Sh = SW.Shrines, Ga = SW.Gather, Se = SW.Seals, In = SW.Inscriptions;
    try {
      if (C && C.spots) for (const e of C.spots) {
        if (!near(e.x, e.y) || (C.on && !C.on(e))) continue;
        const key = enemyKey(e.type);
        const m = put(key, () => SW.Models.figure(e.type === 'shadow' ? 'shadow' : e.type), e.x, e.y, H(e.x, e.y), faceTo(p.x - e.x, p.y - e.y));
        if (m.userData.legs && m.userData.legs.length) { const s = Math.sin(t * 3 + e.x) * .18; m.userData.legs[0].rotation.x = s; m.userData.legs[1].rotation.x = -s; }
        if (m.userData.idle) m.userData.idle(t, 0);
      }
      if (I && I.chests) for (const e of I.chests) {
        if (!near(e.x, e.y)) continue;
        put('chest', () => SW.Models.thing('chest'), e.x, e.y, H(e.x, e.y), (W().h(Math.floor(e.x), Math.floor(e.y), 4) || 0) * 6.28);
      }
      if (S && S.npcs) for (const e of S.npcs) {
        if (!near(e.x, e.y) || (S.on && !S.on(e))) continue;
        const v = Math.floor((W().h(Math.floor(e.x), Math.floor(e.y), 5) || 0) * 6);
        put('npc' + v, () => SW.Models.figure('npc', { v }), e.x, e.y, H(e.x, e.y), (W().h(Math.floor(e.x), Math.floor(e.y), 6) || 0) * 6.28);
      }
      if (Sh && Sh.list) for (const e of Sh.list) if (near(e.x, e.y)) put('shrine', () => SW.Models.thing('shrine'), e.x, e.y, H(e.x, e.y), 0);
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
          const m = put('pickup', () => SW.Models.thing('pickup'), e.x + .5, e.y + .5, H(e.x + .5, e.y + .5) + Math.sin(t * 2 + e.y) * .06, t * 1.2);
          if (m) m.rotation.y = t * 1.4;
        }
      }
    } catch (err) { /* fehlende Modullisten duerfen das Bild nicht stoppen */ }
  }

  // ---- Tag und Nacht (S5) ----------------------------------------------
  // z = Zenitfarbe der Himmelskuppel (oben), s = Horizont/Nebel. Ohne eigene Zenitfarbe
  // wurde der Himmel grau, weil die Hemisphaerenfarbe fast weiss ist.
  const SKY = [
    { h: 0, s: 0x33456a, z: 0x101a33, sun: 0xb9c8e8, si: .78, hi: 1.12, hs: 0x46567a, hg: 0x232a20 },
    { h: 5, s: 0x45567a, z: 0x162240, sun: 0xc2d0ea, si: .8, hi: 1.12, hs: 0x4a5c80, hg: 0x252c22 },
    { h: 7, s: 0xd8a888, z: 0x3d5a8c, sun: 0xffd0a0, si: .80, hi: .85, hs: 0xd8c4b0, hg: 0x40412f },
    { h: 12, s: 0xbcd0e2, z: 0x2f6ab0, sun: 0xfff0d8, si: 1.15, hi: 1.05, hs: 0xd8e6f2, hg: 0x40412f },
    { h: 17, s: 0xe0ab74, z: 0x2f4d80, sun: 0xffc890, si: 1.00, hi: .95, hs: 0xe0c8b0, hg: 0x3a3a2a },
    { h: 19, s: 0x7a5a6c, z: 0x2b2548, sun: 0xd88a70, si: .55, hi: .82, hs: 0x80687a, hg: 0x24241c },
    { h: 21, s: 0x3d4c6c, z: 0x121c34, sun: 0xbfcdec, si: .78, hi: 1.1, hs: 0x485a7e, hg: 0x222a20 },
    { h: 24, s: 0x33456a, z: 0x101a33, sun: 0xb9c8e8, si: .78, hi: 1.12, hs: 0x46567a, hg: 0x232a20 }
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
    sun.position.set(Math.cos(ang) * 55, Math.max(8, Math.sin(ang) * 70), 24);
    // Nacht: Fenster glaenzen, Wasser dunkler.
    const night = clamp((Math.cos(ang) * -.5 + .55), 0, 1);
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
      skyMat.uniforms.sunDir.value.copy(sun.position).normalize();
      skyMat.uniforms.sunCol.value.copy(cA.sun);
      skyMat.uniforms.sunAmt.value = clamp(sun.intensity * .9, 0, 1) * (wm && wm.clouds > .6 ? .25 : 1);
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
    scene.add(sun);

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

    chunkGrp = new T.Group(); scene.add(chunkGrp);
    waterGrp = new T.Group(); scene.add(waterGrp);
    propGrp = new T.Group(); scene.add(propGrp);
    thingGrp = new T.Group(); scene.add(thingGrp);

    dummy.o = new T.Object3D();
    const glowGeo = new T.BoxGeometry(.42, .26, .08);
    glow = new T.InstancedMesh(glowGeo, glowMat, HOUSE_LIM);
    glow.count = 0; glow.frustumCulled = false; glow.visible = false;
    scene.add(glow);

    player = SW.Models.figure('player');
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

    initFx(T);
    if (SW.Weather && SW.Weather.attach) SW.Weather.attach(scene, T);
    if (SW.Towers && SW.Towers.step) SW.Towers.step(4); // Platzierung anstossen
    applySky();
    applyDist();
    bindInput();
    window.addEventListener('resize', resize);
    V.propColor = k => { const m = insts.get(k); return m && m.material ? m.material.color.getHex() : null; }; // Jahreszeitfarbe je Baumart (Tests, Debug)
    V.propCount = k => { const m = insts.get(k); return m ? m.count : 0; }; // gesetzte Instanzen je Sorte (Tests, Debug)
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
        if (!V.active() || SW.paused || e.clientX < window.innerWidth * .55) return;
        dragId = e.pointerId; dragX = e.clientX; dragY = e.clientY;
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
      });
      el.addEventListener('pointermove', e => {
        if (dragId !== e.pointerId) return;
        camOff = wrap(camOff - (e.clientX - dragX) * .007);
        // Senkrecht ziehen kippt die Kamera: nach unten = von oben schauen, nach oben = flacher.
        camPitch = clamp(camPitch + (e.clientY - dragY) * .005, PITCH[1], PITCH[2]);
        dragX = e.clientX; dragY = e.clientY;
      });
      const end = e => { if (dragId === e.pointerId) dragId = -1; };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    }
    window.addEventListener('keydown', e => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      keys[k] = true;
      if (V.active() && (k === 'q' || k === 'e')) camOff = wrap(camOff + (k === 'q' ? .12 : -.12));
      if (V.active() && (k === 'PageUp' || k === 'PageDown')) camPitch = clamp(camPitch + (k === 'PageDown' ? .08 : -.08), PITCH[1], PITCH[2]);
    });
    window.addEventListener('keyup', e => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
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
  }

  // ---- Koerperanimation: Laufen, Springen, Klettern, Landen ---------------
  // Den Sprung hebt p.jumpY schon an; hier kommen die Glieder dazu: Beine angezogen,
  // Arme hoch, beim Aufkommen ein kurzes Abfedern. Klettern greift abwechselnd.
  let landT = 0, wasAir = false;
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
    if (p.jumpFx) { burst(p.x, gy, p.y, p.jumpFx > 1 ? 0xc9b8ff : 0xf2e8c8, .5, p.jumpFx > 1 ? 4 : 2.6); p.jumpFx = 0; }
    if (p.landFx > .08) { burst(p.x, gy, p.y, 0xcbb894, .55, 1.4 + p.landFx * 3); p.landFx = 0; }
  }

  // ---- Bild ------------------------------------------------------------
  function frame(now) {
    if (!V.active()) { V.hide(); return; } // Kampf/Menue: 3D-Welt aus, Arena bzw. 2D uebernimmt
    raf = requestAnimationFrame(frame);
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
    // Spieler: Fuesse auf der gefallenen Hoehe (p.z), Sprungbogen darueber.
    const feet = p.z === null ? heightAt(px, py) : p.z;
    player.position.set(px, feet + (p.jumpY || 0) + moving * Math.abs(Math.sin(walkPhase)) * .045, py);
    // Drehung weich nachziehen (kuerzester Weg), sonst schnappt die Figur bei jeder Richtungsaenderung.
    const wantYaw = -face - Math.PI / 2; // Modell schaut nach -z; face 0 = Osten
    let dyaw = ((wantYaw - player.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI;
    player.rotation.y += dyaw * (1 - Math.exp(-dt * 14));
    const u = player.userData;
    if (u && u.idle) u.idle(t, moving);
    animateBody(p, u, dt, walkPhase);
    animateCombat(dt);
    // Kamera auf einer Kugel um den Spieler: camOff dreht, camPitch kippt nach oben/unten.
    // Steht ein Hang im Ruecken, rueckt der Boom naeher heran, statt die Kamera nach oben zu
    // schieben: sonst wird aus jedem flachen Blick im Tal ein Blick von oben.
    const cp = Math.cos(camPitch), spp = Math.sin(camPitch);
    // Sprunghoehe weich nachziehen (exp-Lerp, dt*8): kein Ruck beim Abspringen oder Landen.
    // Der Kamera-Sonde bleibt die Fusshoehe - sie prueft Boden, nicht den Sprungbogen.
    camJumpY += ((p.jumpY || 0) - camJumpY) * (1 - Math.exp(-dt * 8));
    const gy = feet + camJumpY;
    const TW = SW.Towers;
    const camYp = gy + CH + spp * BACK;
    let dist = BACK, cxw = px, czw = py, camH = feet;
    for (let i = 0; i < 7; i++) {
      cxw = px + Math.sin(camOff) * cp * dist;
      czw = py + Math.cos(camOff) * cp * dist;
      camH = heightAt(cxw, czw);
      // Turmwand im Ruecken: Boom verkuerzen wie bei einem Hang (nicht durch die Wand).
      if (TW && TW.wallHit && TW.wallHit(cxw, czw, camYp)) { dist *= .78; continue; }
      const k = dist / BACK;
      for (const q of CAM_PROBE) camH = Math.max(camH, heightAt(cxw + q[0] * k, czw + q[1] * k));
      if (camYp >= camH + 1 || dist < 1.8) break;
      dist *= .78;
    }
    cam.position.set(cxw, Math.max(camYp, camH + 1, feet + .7), czw);
    // Blickpunkt wandert mit der Neigung: flach = weit voraus, steil = naeher am Spieler.
    const look = LOOK * (.5 + cp * .5);
    cam.lookAt(px - Math.sin(camOff) * look, gy + CH, py - Math.cos(camOff) * look);
    recycle(); updateThings(t);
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
    rd.render(scene, cam);
    // Detailstufe: anhaltend langsam -> Aufloesung senken (einmal), nie wieder hoch.
    if (dt > .045) slow++; else slow = Math.max(0, slow - 2);
    if (slow > 60 && dprCap > .85) { dprCap = .85; rd.setPixelRatio(.85); slow = 0; }
    const perf = SW.View3D && SW.View3D.perf;
    if (perf) perf.sample(dt, rd.info.render);
  }

  // ---- Oeffentlich ------------------------------------------------------
  V.active = function () {
    return !!(SW.Visual && SW.Visual.isThree && SW.Visual.isThree() && !(SW.Combat && SW.Combat.active) && !(SW.Trials && SW.Trials.active));
  };
  V.show = function () {
    if (!V.ready && !setup()) return false;
    if (mapMode) startMapBuild();
    applyDist();
    if (cv.style.display !== 'block') { cv.style.display = 'block'; resize(); }
    const perf = SW.View3D && SW.View3D.perf;
    if (perf && !perf.visible()) perf.show(); // FPS-Box oben rechts
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    return true;
  };
  V.hide = function () {
    if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) cv.style.display = 'none';
    // Die Arena blendet die FPS-Box selbst ein; nicht wegnehmen, waehrend sie laeuft.
    const perf = SW.View3D && SW.View3D.perf;
    if (perf && !(SW.Combat && SW.Combat.active) && !(SW.Trials && SW.Trials.active)) perf.hide();
  };
  // HUD/Joystick auf #game, waehrend der 3D-Boden darunter liegt.
  V.drawOverlay = function (c, cw, ch) {
    c.clearRect(0, 0, cw, ch);
    // Wetter ueber dem 3D-Bild: Regen, Schnee, Blueten und Asche als leichte 2D-Schicht.
    if (SW.Weather && SW.Weather.draw2D) { try { SW.Weather.draw2D(c, cw, ch, lastDt); } catch (e) { /* Effekt optional */ } }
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
  // Kleine Diagnose fuer Tests: sind Tuerme, Sprung-Effekte und Wetter wirklich in der Szene?
  V.sceneDebug = function () {
    let meshes = 0; if (towerGrp) towerGrp.traverse(o => { if (o.isMesh) meshes++; });
    const inst = [];
    for (const [key, m] of insts) inst.push(key + ':' + m.count);
    return { towers: !!towerGrp, towerMeshes: meshes, lanterns: towerLights.length, fx: fxPool.length,
             props: propGrp ? propGrp.children.length : 0, instances: inst, sky: !!skyDome, stars: !!stars,
             clouds: !!clouds, cloudsN: clouds ? clouds.count : 0, water: !!waterMat,
             fog: scene ? [Math.round(scene.fog.near), Math.round(scene.fog.far)] : null };
  };
  V.camDebug = function () { return cam ? { x: cam.position.x, y: cam.position.y, z: cam.position.z, far: cam.far, py: py, px: px, h: heightAt(px, py), pitch: camPitch } : null; };
  // Draw-Calls/Dreiecke des letzten Bildes (Budget-Check, Tests).
  V.renderInfo = function () { return rd ? { draw: rd.info.render.calls, tri: rd.info.render.triangles, heap: (performance.memory && performance.memory.usedJSHeapSize) || 0 } : null; };
  V.chunkDebug = function () { return { loaded: chunks.size, left: chunkLeft, view: VIEW, map: mapMode }; };
  V.cameraYaw = function () { return camOff; };
  V.cameraPitch = function () { return camPitch; };
  // Sichtweite: Chunk-Radius 3–8 (7x7 ... 17x17) oder 'map' (ganze Welt als grobe Flaeche).
  V.STEPS = STEPS;
  V.dist = function () { return mapMode ? 'map' : VIEW; };
  V.mapDebug = function () { return { job: !!mapJob, row: mapJob ? mapJob.row : -1, rows: mapJob ? mapJob.ny : -1, built: !!mapMesh, visible: !!(mapMesh && mapMesh.visible), step: MAP_STEP }; };
  V.setDist = function (v) {
    if (v === 'map') mapMode = true;
    else if (STEPS.indexOf(+v) >= 0) { VIEW = +v; mapMode = false; }
    else return false;
    try { localStorage.setItem('sw_3d_dist', String(V.dist())); } catch (e) { /* egal */ }
    if (V.ready) { if (mapMode) startMapBuild(); applyDist(); lastCx = lastCy = 1e9; }
    return true;
  };
  return V;
})();
