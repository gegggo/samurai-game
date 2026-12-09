'use strict';
// 2D-Partikel fuer Pixel- und Lite-Stil (0.95.0).
// Die 3D-Welt hat ihre eigenen Systeme (3d/js/fx3d.js, 3d/js/particles3d.js); im Pixel-Stil
// gab es bisher nur Wetter und die paar Funken im Kampf. Diese Schicht zeichnet Staub,
// Splitter, Funken, Glitzer und Blaetter auf ein eigenes Canvas ueber #game - ohne eigenen
// rAF (die Hauptschleife ruft frame), ohne Allokation im Bild und ohne Abhaengigkeiten.
// Fester Vorrat: ist er voll, wird der aelteste Partikel ueberschrieben (kein Wachsen).
SW.Particles2D = (function () {
  const CAP = 320;
  const KINDS = { dust: 0, spark: 1, chip: 2, sparkle: 3, leaf: 4, splash: 5 };
  // Farbe je Art (Pixel-Look: volle Deckkraft, Alphawert kommt aus dem Leben).
  const COL = ['#cbb894', '#ffe27a', '#8a6532', '#f2c14e', '#8fae5e', '#bcd0e2'];
  const LEAF = ['#8fae5e', '#c9d86a', '#ffb9cd', '#b98a3a']; // Jahreszeit/Region austauschbar
  const x = new Float32Array(CAP), y = new Float32Array(CAP);
  const vx = new Float32Array(CAP), vy = new Float32Array(CAP);
  const life = new Float32Array(CAP), ttl = new Float32Array(CAP);
  const size = new Float32Array(CAP), grav = new Float32Array(CAP);
  const sway = new Float32Array(CAP), phase = new Float32Array(CAP);
  const kind = new Uint8Array(CAP), col = new Uint8Array(CAP);
  let head = 0, alive = 0, emitted = 0;
  let cv = null, c = null, dpr = 1, cw = 0, ch = 0, shown = false;
  let ambT = 0, wind = 0;

  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function canvas() {
    if (cv) return cv;
    if (!document.body) return null;
    cv = document.createElement('canvas');
    cv.id = 'p2d';
    // Ueber #game (Canvas ohne z-index), unter dem HUD (z-index 5+).
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:none;pointer-events:none;touch-action:none;z-index:2';
    const g = document.getElementById('game');
    if (g && g.parentNode) g.parentNode.insertBefore(cv, g.nextSibling);
    else document.body.appendChild(cv);
    c = cv.getContext('2d');
    return cv;
  }
  // Groesse nur bei echter Aenderung setzen; Zeichnen dann in CSS-Pixeln (dpr als Transform).
  function fit() {
    if (!cv || !c) return;
    const g = document.getElementById('game');
    const w = Math.max(1, Math.round((g && g.clientWidth) || window.innerWidth));
    const h = Math.max(1, Math.round((g && g.clientHeight) || window.innerHeight));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
    if (pw !== cv.width || ph !== cv.height) {
      cv.width = pw; cv.height = ph;
      cw = w; ch = h;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.imageSmoothingEnabled = false; // Pixel-Stil: keine weichen Kanten
    } else if (!cw) { cw = w; ch = h; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingEnabled = false; }
  }

  // Einen Partikel in den Vorrat legen (Ringpuffer: aeltester wird ersetzt).
  function put(k, px, py, pvx, pvy, t, s, gv, sw, ci) {
    const i = head; head = (head + 1) % CAP;
    if (life[i] <= 0 && alive < CAP) alive++;
    x[i] = px; y[i] = py; vx[i] = pvx; vy[i] = pvy;
    life[i] = t; ttl[i] = t; size[i] = s; grav[i] = gv;
    sway[i] = sw; phase[i] = Math.random() * 6.2832;
    kind[i] = k; col[i] = ci | 0;
    emitted++;
    return i;
  }
  function cidx(k, o) {
    if (typeof o.color === 'number') return o.color | 0;
    return k === KINDS.leaf ? (Math.random() * LEAF.length) | 0 : 0;
  }

  const V = {};
  V.show = function () {
    if (!canvas()) return;
    fit();
    if (!shown) { shown = true; cv.style.display = 'block'; }
  };
  V.hide = function () {
    shown = false;
    if (cv) { cv.style.display = 'none'; if (c) c.clearRect(0, 0, cw || 1, ch || 1); }
    for (let i = 0; i < CAP; i++) life[i] = 0;
    alive = 0;
  };
  // Art an Bildschirmposition (CSS-Pixel). o: { n, color, size, dir:[dx,dy], spread, life }
  V.emit = function (k, sx, sy, o) {
    if (!shown || !c) return 0;
    const kk = KINDS[String(k)];
    if (kk === undefined) return 0;
    const op = o || {};
    sx = num(sx, 0); sy = num(sy, 0);
    let n = Math.round(num(op.n, 0));
    if (!n) n = kk === KINDS.splash ? 1 : kk === KINDS.sparkle ? 4 : kk === KINDS.spark ? 5 : 4;
    n = Math.max(1, Math.min(24, n));
    const dir = op.dir && op.dir.length === 2 ? op.dir : [0, 0];
    const spread = num(op.spread, 1);
    const base = num(op.size, 1);
    const t = num(op.life, 0);
    let made = 0;
    for (let j = 0; j < n; j++) {
      const a = kk === KINDS.spark ? rnd(-.45, .45) : rnd(0, 6.2832);
      const sp = kk === KINDS.spark ? rnd(90, 240) : kk === KINDS.chip ? rnd(60, 170) : rnd(8, 42);
      let dx = Math.cos(a) * sp * spread, dy = Math.sin(a) * sp * spread;
      if (dir[0] || dir[1]) { dx += dir[0] * sp * .9; dy += dir[1] * sp * .9; }
      let lt = t, gv, sz;
      if (kk === KINDS.dust) { lt = t || rnd(.35, .75); gv = -14; sz = base * rnd(1.2, 2.6); }
      else if (kk === KINDS.chip) { lt = t || rnd(.4, .8); gv = 620; sz = base * rnd(1.4, 2.4); }
      else if (kk === KINDS.spark) { lt = t || rnd(.16, .34); gv = 240; sz = base * rnd(1, 1.8); dy -= 40; }
      else if (kk === KINDS.sparkle) { lt = t || rnd(.45, .9); gv = -30; sz = base * rnd(1.2, 2.2); }
      else if (kk === KINDS.leaf) { lt = t || rnd(1.4, 3); gv = 22; sz = base * rnd(1.6, 2.6); }
      else { lt = t || rnd(.35, .55); gv = 0; sz = base; }
      put(kk, sx, sy, dx, dy, lt, sz, gv, kk === KINDS.leaf ? rnd(12, 26) : 0, cidx(kk, op));
      made++;
    }
    return made;
  };
  V.wind = function (w) { wind = num(w, 0); };

  // Ein Bild: bewegen, altern, zeichnen. Nach dem Weltbild aufrufen.
  V.frame = function (dt, cam) {
    if (!shown || !c) return;
    try {
      const d = Math.min(.1, Math.max(0, num(dt, 0)));
      fit();
      c.clearRect(0, 0, cw, ch);
      let live = 0;
      for (let i = 0; i < CAP; i++) {
        if (life[i] <= 0) continue;
        life[i] -= d;
        if (life[i] <= 0) continue;
        live++;
        const k = kind[i];
        // Blaetter pendeln, alles andere faellt mit seiner Schwerkraft.
        if (sway[i]) {
          phase[i] += d * 2.6;
          x[i] += (vx[i] + Math.sin(phase[i]) * sway[i] + wind * 6) * d;
          y[i] += (vy[i] + Math.cos(phase[i] * .7) * 4) * d;
        } else {
          x[i] += vx[i] * d;
          y[i] += vy[i] * d;
        }
        vy[i] += grav[i] * d;
        if (k === KINDS.dust) { vx[i] *= (1 - d * 5); vy[i] *= (1 - d * 5); }
        if (x[i] < -24 || x[i] > cw + 24 || y[i] > ch + 40) { life[i] = 0; continue; }
        const q = life[i] / ttl[i];          // 1 = frisch, 0 = weg
        const a = q > .7 ? .9 : q * 1.2;     // schnell sichtbar, weich ausblenden
        const s = size[i] * (k === KINDS.dust ? (.7 + q * .8) : 1);
        c.globalAlpha = Math.min(1, a);
        if (k === KINDS.splash) {
          const r = (1 - q) * 22 + s;
          c.strokeStyle = COL[5]; c.lineWidth = 1.5;
          c.beginPath(); c.arc(Math.round(x[i]), Math.round(y[i]), r, 0, 6.2832); c.stroke();
        } else if (k === KINDS.spark) {
          c.strokeStyle = COL[1]; c.lineWidth = Math.max(1, s * .7);
          c.beginPath();
          c.moveTo(Math.round(x[i]), Math.round(y[i]));
          c.lineTo(Math.round(x[i] - vx[i] * .012), Math.round(y[i] - vy[i] * .012));
          c.stroke();
        } else if (k === KINDS.sparkle) {
          // Kreuz aus zwei Rechtecken: liest sich als Stern, kostet nichts.
          const w = Math.max(1, Math.round(s)), hh = Math.max(3, Math.round(s * 3));
          c.fillStyle = COL[3];
          c.fillRect(Math.round(x[i]) - w, Math.round(y[i]) - hh, w * 2 + 1, hh * 2 + 1);
          c.fillRect(Math.round(x[i]) - hh, Math.round(y[i]) - w, hh * 2 + 1, w * 2 + 1);
        } else if (k === KINDS.leaf) {
          c.fillStyle = LEAF[col[i] % LEAF.length];
          c.fillRect(Math.round(x[i]), Math.round(y[i]), Math.max(2, Math.round(s)), Math.max(1, Math.round(s * .6)));
        } else if (k === KINDS.chip) {
          c.fillStyle = COL[2];
          c.fillRect(Math.round(x[i]), Math.round(y[i]), Math.max(1, Math.round(s)), Math.max(1, Math.round(s * .8)));
        } else {
          c.fillStyle = COL[0];
          c.fillRect(Math.round(x[i]), Math.round(y[i]), Math.max(1, Math.round(s)), Math.max(1, Math.round(s)));
        }
      }
      c.globalAlpha = 1;
      alive = live;
      // Umgebung: einzelne Blaetter treiben durchs Bild, wenn die Szene es meldet (Wald,
      // Sakura, Bambus). Nur alle ~0.9 s einer - kein Dauerregen auf dem Bildschirm.
      if (cam && cam.leaves && live < CAP * .6) {
        ambT -= d;
        if (ambT <= 0) {
          ambT = rnd(.7, 1.5);
          V.emit('leaf', rnd(-8, cw), -6, { n: 1, dir: [.35, .55], size: .8, life: rnd(2.2, 3.6) });
        }
      }
    } catch (e) { /* Partikel sind Beiwerk, nie ein Grund fuer ein schwarzes Bild */ }
  };
  V.debug = function () { return { shown: shown, alive: alive, cap: CAP, emitted: emitted }; };
  return V;
})();
