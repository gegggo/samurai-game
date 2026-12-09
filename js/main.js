'use strict';
// Zoom sperren (iOS Safari ignoriert user-scalable=no): Doppeltipp, Pinch und Gesten abfangen
(function () {
  const st = document.createElement('style'); st.textContent = '*{touch-action:manipulation}html,body,#game,.cb{touch-action:none}#menu-panel,#menu-tabs{touch-action:pan-y}'; document.head.appendChild(st);
  ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
  let lt = 0;
  document.addEventListener('touchend', e => { const n = Date.now(); if (n - lt < 320 && !(e.target.closest && e.target.closest('button'))) e.preventDefault(); lt = n; }, { passive: false });
})();
// Diagnose-Protokoll: letzte Ereignisse (Sichtbarkeit, Größe, Ausrichtung) in localStorage, damit ein Schwarzbild nach Neustart auswertbar ist
SW.Diag = (function () {
  const K = 'sw_diag', KB = 'sw_diag_bad'; let a = [], prev = [];
  const ld = k => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } };
  const last = ld(K); // Sitzung davor: nur archivieren, wenn BAD/STALL enthalten (kurze Normal-Sitzungen überschreiben nichts)
  prev = ld(KB);
  if (last.some(x => / (BAD|STALL) /.test(x))) { prev = prev.concat(['--- Sitzung ---'], last.slice(-26)).slice(-60); sv(KB, prev); }
  sv(K, []);
  function snap() { const vv = window.visualViewport, c = document.getElementById('game'); return 'iw' + window.innerWidth + 'x' + window.innerHeight + ' cw' + document.documentElement.clientWidth + 'x' + document.documentElement.clientHeight + ' cv' + (c ? c.clientWidth + 'x' + c.clientHeight : '-') + ' vv' + (vv ? Math.round(vv.width) + '@' + vv.scale.toFixed(2) : '-') + ' sc' + screen.width + 'x' + screen.height + ' o' + window.orientation + ' h' + (document.hidden ? 1 : 0) + ' sa' + (navigator.standalone ? 1 : 0); }
  function log(ev) { a.push(new Date().toTimeString().slice(0, 8) + ' ' + ev + ' ' + snap()); if (a.length > 40) a.shift(); sv(K, a); }
  function clear() { prev.length = 0; try { localStorage.removeItem(KB); } catch (e) { /* egal */ } }
  return { log, prev, snap, clear };
})();
// Fehleranzeige: zeigt JS-Fehler direkt auf dem Bildschirm (Test auf dem Handy)
function showErr(t) {
  let d = document.getElementById('errbox');
  if (!d) { d = document.createElement('div'); d.id = 'errbox'; d.onclick = () => d.remove(); d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;background:#800;color:#fff;font:12px monospace;padding:6px;white-space:pre-wrap;max-height:40%;overflow:auto'; document.body.appendChild(d); }
  d.textContent += t + '\n';
}
window.addEventListener('error', e => { if (e.target && e.target.tagName) return; showErr((e.filename || '').split('/').pop() + ':' + e.lineno + ' ' + e.message); });
(window.__e || []).forEach(showErr); // Fehler beim Laden der Skripte (fehlende Datei / Fehler beim Start)
// Start und Hauptschleife.
(function () {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  // State used by lifecycle callbacks must exist before listeners can fire.
  let last = performance.now(), time = 0, gapTicks = 0;
  SW.cam = { x: SW.Player.x, y: SW.Player.y };
  function resize() {
    SW.dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width || canvas.clientWidth || document.documentElement.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.round(r.height || canvas.clientHeight || document.documentElement.clientHeight || window.innerHeight));
    const cw = Math.max(1, Math.round(w * SW.dpr)), ch = Math.max(1, Math.round(h * SW.dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw; canvas.height = ch;
      SW.Render.resize(canvas.width, canvas.height);
    }
  }
  let resizeFrame = 0;
  function queueResize() {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; resize(); });
  }
  let frozenKey = '', frozenAt = 0;
  const later = () => {
    gapTicks = 0; setTimeout(vpFix, 150); setTimeout(vpFix, 600);
    ['UI', 'Render', 'Combat'].forEach(m => { try { SW[m] && SW[m].resume && SW[m].resume(); } catch (e) { /* egal */ } });
    frozenKey = ''; // Standbild hinter dem Menü neu zeichnen (iOS leert die Zeichenfläche beim Tabwechsel/Screenshot)
    last = performance.now();
    SW.Input.reset();
    resize();
    const rs = () => {
      queueResize();
      requestAnimationFrame(() => { try { SW.UI.resume(); } catch (e) { /* egal */ } });
    };
    setTimeout(rs, 120);
    setTimeout(rs, 350);
    setTimeout(rs, 800);
    setTimeout(rs, 1500);
  };
  // iOS-Fehler: nach Screenshot bleibt die Seitenbreite auf Hochformat (z. B. 393 statt 852) haengen -> halber schwarzer Bildschirm.
  // Erkennung: Gerät liegt quer (window.orientation +-90), Fensterbreite aber kleiner als die lange Seite. Behebung: Viewport-Meta neu setzen, sonst Neuladen (Spielstand wird vorher gespeichert).
  let vpTry = 0, vpForced = false;
  const longSide = () => Math.max(screen.width, screen.height);
  const shortSide = () => Math.min(screen.width, screen.height);
  const isLandscape = () => (typeof window.orientation === 'number' && Math.abs(window.orientation) === 90) || (screen.orientation && /landscape/.test(screen.orientation.type || '')) || window.innerWidth > window.innerHeight;
  // Wichtig: Auch ein noch hochkant gemeldetes Browserfenster ist fehlerhaft, wenn das Gerät bereits quer liegt.
  const landscapeBroken = () => isLandscape() && window.innerWidth < longSide() * .8 && document.documentElement.clientWidth < longSide() * .8;
  let badTicks = 0;
  const vpMeta = () => document.querySelector('meta[name=viewport]');
  let vpOrig = null;
  function vpRestore() { const m = vpMeta(); if (m && vpOrig) { m.setAttribute('content', vpOrig); } vpForced = false; frozenKey = ''; resize(); }
  function vpFix() {
    const m = vpMeta(); if (!m) return;
    if (vpOrig === null) vpOrig = m.getAttribute('content');
    if (!landscapeBroken()) { vpTry = 0; badTicks = 0; if (vpForced && isLandscape()) { /* Zwangsbreite bleibt, solange Querformat */ } else if (vpForced) vpRestore(); return; }
    if (++badTicks < 3) return; // erst nach ca. 1,2 s Dauerzustand eingreifen (Start-Drehung ist kurz)
    vpTry++; SW.Diag.log('fix' + vpTry);
    if (vpTry === 1) { // Stufe 1: Skalierung minimal ändern
      m.setAttribute('content', 'width=device-width, initial-scale=1.0001, viewport-fit=cover');
      setTimeout(() => { m.setAttribute('content', vpOrig); frozenKey = ''; resize(); SW.Diag.log('fix1res'); }, 80);
    } else if (vpTry === 2 || vpTry === 3) { // Stufe 2: Breite fest auf lange Seite setzen
      vpForced = true; m.setAttribute('content', 'width=' + longSide() + ', height=' + shortSide() + ', initial-scale=1, viewport-fit=cover, user-scalable=no');
      setTimeout(() => { frozenKey = ''; resize(); SW.Diag.log('fix2res'); }, 80);
    } else if (vpTry > 5) { // Stufe 3: Neuladen (Spielstand vorher speichern), nicht in Schleife
      let n = 0; try { n = +sessionStorage.getItem('sw_vp') || 0; } catch (e) { /* egal */ }
      if (Date.now() - n < 8000) return;
      try { sessionStorage.setItem('sw_vp', Date.now()); } catch (e) { /* egal */ }
      try { SW.Save.save(); } catch (e) { /* egal */ }
      SW.Diag.log('reload');
      location.reload();
    }
  }
  // iOS-Fehler: Layout-Höhe bleibt kleiner als der Bildschirm (schwarzer Balken unten, z. B. nach Leiste/Screenshot/Tabwechsel).
  // Erkennung nur auf iOS (window.orientation ist eine Zahl), Querformat, Höhe dauerhaft (3 Prüfungen) kleiner als die kurze Seite: Höhe der Vollbild-Ebenen fest setzen.
  const FITIDS = ['game', 'cbt', 'menu', 'shop', 'dlg', 'title'];
  let fitted = 0;
  function fitH() {
    if (typeof window.orientation !== 'number') return;
    const vv = window.visualViewport, ih = Math.max(window.innerHeight, vv ? vv.height : 0, document.documentElement.clientHeight), sh = Math.min(screen.width, screen.height);
    const cv = document.getElementById('game'), chh = cv ? cv.clientHeight : sh; // 0.12.2: auch die echte Zeichenflächenhöhe prüfen (iOS meldet innerHeight manchmal richtig, Layout aber zu kurz)
    const gap = isLandscape() && ((ih < sh - 6 && ih > sh * .6) || (!fitted && chh < sh - 6 && chh > sh * .6));
    gapTicks = gap ? gapTicks + 1 : 0;
    const want = gapTicks >= 3 || (fitted && isLandscape()) ? sh : 0; // einmal gesetzt, bleibt die Höhe im Querformat (kein Hin und Her)
    if (want === fitted) return;
    fitted = want;
    FITIDS.forEach(id => { const e = document.getElementById(id); if (e) e.style.height = want ? want + 'px' : ''; });
    frozenKey = ''; resize(); SW.Diag.log(want ? 'fitH' : 'fitH0');
  }
  setInterval(() => { if (!document.hidden) { vpFix(); fitH(); } }, 400);
  const viewportChanged = () => {
    frozenKey = '';
    queueResize();
    setTimeout(vpFix, 150);
    setTimeout(fitH, 350);
  };
  window.addEventListener('resize', viewportChanged);
  window.addEventListener('focus', () => { frozenKey = ''; queueResize(); });
  window.addEventListener('orientationchange', () => { later(); setTimeout(later, 350); setTimeout(later, 900); });
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', later);
  window.addEventListener('pageshow', () => { vpTry = 0; later(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { vpTry = 0; later(); } });
  canvas.addEventListener('contextlost', e => { e.preventDefault(); showErr('Canvas-Kontext verloren; warte auf Wiederherstellung.'); });
  canvas.addEventListener('contextrestored', later);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', viewportChanged);
    window.visualViewport.addEventListener('scroll', queueResize);
  }
  resize();
  SW.Input.init(canvas);
  SW.UI.init();
  SW.Combat.init();
  SW.Save.load();
  SW.Skills.check();
  SW.Title.show();
  setTimeout(() => document.getElementById('loading').classList.add('done'), Math.max(0, 4000 - performance.now())); // Ladebildschirm: mindestens 4 s sichtbar
  // Schutz: ist css/main.css veraltet oder fehlt, erscheint eine Warnung im Spiel
  const cssOk = () => getComputedStyle(document.getElementById('mini')).position === 'fixed';
  let lastFrameAt = performance.now();
  // ---- 2D-Partikel (js/particles2d.js) ---------------------------------
  // Projektion Welt -> Bild wie in HUD und Weltkampf: Kachelgroesse mal Position plus
  // Versatz aus der Kamera. Nur der Pixel-/Lite-Stil zeichnet diese Schicht; im 3D-Stil
  // machen das die Partikel der 3D-Ansicht.
  let p2dLx = null, p2dLy = null, p2dStep = 0, p2dSpark = 0;
  function p2dAt(x, y) {
    const u = SW.Render.tile || 40, cw = canvas.width / (SW.dpr || 1), ch = canvas.height / (SW.dpr || 1);
    return [x * u + (cw / 2 - SW.cam.x * u), (y + .3) * u + (ch / 2 - SW.cam.y * u)];
  }
  function p2dEvents() {
    const p = SW.Player;
    if (!p) return;
    const u = SW.Render.tile || 40;
    if (p2dLx === null) { p2dLx = p.x; p2dLy = p.y; }
    // Staub: alle ~0,55 Kacheln ein kleiner Schwung unter den Fuessen.
    if (p.moving && !SW.paused && !(SW.Combat && SW.Combat.active)) {
      p2dStep += Math.hypot(p.x - p2dLx, p.y - p2dLy);
      if (p2dStep > .55) {
        p2dStep = 0;
        const q = p2dAt(p.x, p.y);
        SW.Particles2D.emit('dust', q[0], q[1] + u * .32, { n: 2, color: p.sprinting ? '#d8cbb0' : '#cbbd9e', size: u * .05 });
      }
    } else p2dStep = 0;
    p2dLx = p.x; p2dLy = p.y;
    // Paraden-Funken aus dem Weltkampf.
    const X = SW.WCombat, P = (X && X.pose) ? X.pose() : null, sp = P ? P.spark : 0;
    if (sp > 0 && p2dSpark <= 0) { const q = p2dAt(p.x, p.y); SW.Particles2D.emit('spark', q[0], q[1], { n: 8, color: '#ffe27a', size: u * .05 }); }
    p2dSpark = sp;
  }
  // Aufsammeln und Hacken: Glitzer und Spaene auch im 2D-Stil (der 3D-Stil haengt sich
  // selbst an diese Funktionen, die Kette bleibt also erhalten).
  (function hook2D() {
    const G = SW.Gather;
    if (!G || G.__fx2) return;
    G.__fx2 = true;
    const pick = G.pick, chop = G.chop, u = () => SW.Render.tile || 40;
    if (typeof pick === 'function') G.pick = function () {
      const r = pick.apply(G, arguments);
      if (r && r.x !== undefined && SW.Particles2D && !SW.Visual.isThree()) { const q = p2dAt(r.x + .5, r.y + .5); SW.Particles2D.emit('sparkle', q[0], q[1], { n: 6, color: '#ffe9a8', size: u() * .05 }); }
      return r;
    };
    if (typeof chop === 'function') G.chop = function (node) {
      const r = chop.apply(G, arguments);
      if (r && node && node.x !== undefined && SW.Particles2D && !SW.Visual.isThree()) { const q = p2dAt(node.x + .5, node.y + .5); SW.Particles2D.emit('chip', q[0], q[1], { n: 5, color: '#8a6a3a', size: u() * .04 }); }
      return r;
    };
  })();
  function step(now) {
    lastFrameAt = performance.now();
    try {
      // Fester Zeitschritt: dt nie ueber 1/30 klemmen, die Bewegung darunter in
      // Teilschritten von hoechstens 1/120 rechnen (stabil bei Frameeinbruechen).
      const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000)); last = now; time += dt;
      if (Math.abs(canvas.clientWidth * SW.dpr - canvas.width) > 2 || Math.abs(canvas.clientHeight * SW.dpr - canvas.height) > 2) resize();
      if (SW.Trials && SW.Trials.active) {
        if (SW.Particles2D) SW.Particles2D.hide();
        SW.Input.update(); SW.Trials.update(dt, SW.Input.vec); SW.Render.pixelPass(ctx, canvas.width, canvas.height, (target, w, h) => SW.Trials.draw(target, w, h, time));
      } else if (SW.Combat.active) {
        if (SW.Particles2D) SW.Particles2D.hide();
        SW.Combat.update(dt); SW.Render.pixelPass(ctx, canvas.width, canvas.height, (target, w, h) => SW.Combat.draw(target, w, h, time));
      } else {
        if (!SW.paused) {
          SW.Input.update();
          const steps = Math.max(1, Math.min(4, Math.ceil(dt / (1 / 120))));
          for (let i = 0; i < steps; i++) SW.Player.update(dt / steps, SW.Input.vec);
          SW.WCombat.update(dt);
          const k = 1 - Math.exp(-dt * 8);
          SW.cam.x += (SW.Player.x - SW.cam.x) * k; SW.cam.y += (SW.Player.y - SW.cam.y) * k;
          SW.Combat.check(SW.Player);
          SW.Inv.check(SW.Player);
          SW.Shrines.check(SW.Player);
          SW.Time.update(dt);
          SW.Save.tick(dt);
        }
        SW.WCombat.sync();
        SW.Shop.update(SW.Player);
        // Hinter offenem Menü steht die Welt still: nur einmal je Fenstergröße zeichnen (spart viel Rechenzeit, Menü reagiert schneller)
        const dk = canvas.width + 'x' + canvas.height;
        if (!(SW.UI.isOpen() && frozenKey === dk && now - frozenAt < 1000)) { SW.Render.draw(ctx, canvas.width, canvas.height, time, SW.WCombat.draw); frozenKey = SW.UI.isOpen() ? dk : ''; frozenAt = now; } // im Menü: höchstens 1 Bild pro Sekunde als Sicherheit
        // 2D-Partikel liegen auf einer eigenen Schicht ueber dem Weltbild, unter dem HUD.
        if (SW.Particles2D) {
          if (SW.Visual.isThree()) SW.Particles2D.hide();
          else { SW.Particles2D.show(); p2dEvents(); SW.Particles2D.frame(dt, { leaves: true }); }
        }
        SW.UI.update(dt);
        ctx.fillStyle = 'rgba(244,236,216,.55)'; ctx.font = Math.round(canvas.height / 40) + 'px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('v' + SW.version, 56 * SW.dpr, canvas.height - 10 * SW.dpr);
        if (!cssOk()) { ctx.fillStyle = '#e0452f'; ctx.font = '700 ' + Math.round(canvas.height / 22) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('css/main.css veraltet - komplett ersetzen', canvas.width / 2, canvas.height / 8); }
      }
    } catch (e) {
      showErr('Frame-Fehler: ' + (e && e.message ? e.message : e));
    }
  }
  // Zeichenschleife mit Watchdog: bleibt sie nach Screenshot/Tabwechsel stehen, wird sie neu gestartet
  let gen = 0;
  function startLoop() { const g = ++gen; const f = now => { if (g !== gen) return; try { step(now); } finally { requestAnimationFrame(f); } }; requestAnimationFrame(f); }
  startLoop();
  // Diagnose: bei Auffälligkeit (Viewport schmal, Schleife steht) erscheint eine kleine Textzeile oben links
  let dg = null, dgUntil = 0;
  ['visibilitychange', 'pagehide', 'pageshow', 'resize', 'orientationchange', 'focus', 'blur'].forEach(n => window.addEventListener(n, () => SW.Diag.log(n)));
  ['freeze', 'resume'].forEach(n => document.addEventListener(n, () => SW.Diag.log(n)));
  let tLast = 0; document.addEventListener('touchstart', () => { const n = Date.now(); if (n - tLast > 3000) SW.Diag.log('touch'); tLast = n; }, { passive: true, capture: true });
  let hbLast = '';
  setInterval(() => { const s = SW.Diag.snap(); if (s !== hbLast) { hbLast = s; SW.Diag.log('hb'); } }, 2000);
  // 0.12.2: rotes Diagnosefeld der letzten Sitzung entfernt (Protokoll bleibt in localStorage sw_diag_bad)
  let badLog = 0;
  setInterval(() => {
    const stalled = !document.hidden && performance.now() - lastFrameAt > 1500;
    if (stalled) startLoop();
    if ((landscapeBroken() || stalled) && Date.now() - badLog > 3000) { badLog = Date.now(); SW.Diag.log(stalled ? 'STALL' : 'BAD'); }
    const bad = landscapeBroken() || stalled;
    const now = Date.now();
    if (bad) dgUntil = now + 6000;
    if (false && now < dgUntil) { // 0.12.2: blaues Diagnosefeld aus
      if (!dg) { dg = document.createElement('div'); dg.style.cssText = 'position:fixed;left:0;top:0;z-index:98;background:#036;color:#fff;font:11px monospace;padding:3px;white-space:pre-wrap;pointer-events:none'; document.body.appendChild(dg); }
      const vv = window.visualViewport;
      dg.textContent = 'VP iw=' + window.innerWidth + ' cw=' + document.documentElement.clientWidth + ' vv=' + (vv ? Math.round(vv.width) + '@' + vv.scale.toFixed(2) : '-') + ' ow=' + window.orientation + ' sw=' + screen.width + 'x' + screen.height + ' try=' + vpTry + ' forced=' + vpForced + ' stalled=' + stalled + ' cv=' + canvas.clientWidth + 'x' + canvas.clientHeight;
    } else if (dg) { dg.remove(); dg = null; }
  }, 500);
})();
