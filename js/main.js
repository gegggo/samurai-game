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
// Ladebildschirm (0.98.0): echter Fortschritt statt festem Timeout.
// Zeigt beim Start und bei jedem Stilwechsel einen Fullscreen-Bildschirm, mindestens 4,5 s,
// laenger bis Bilder, 3D-Dateien und die erste Welt fertig sind. Sicherung nach 30 s.
SW.Loader = (function () {
  const el = () => document.getElementById('boot'), q = id => document.getElementById(id);
  const TIPS = {
    en: ['Hold to gather wood and herbs.', 'A found shrine is a fast travel point.', 'Nights are dark — stay on the road.', 'In the 3D style you can climb steep slopes.', 'The map fills in as you walk.', 'Jump once in 2D, three times in 3D.'],
    de: ['Halte gedrückt, um Holz und Kräuter zu sammeln.', 'Ein gefundener Schrein ist ein Reisepunkt.', 'Die Nacht ist dunkel — bleib auf dem Weg.', 'Im 3D-Stil kannst du steile Hänge klettern.', 'Die Karte füllt sich beim Laufen.', 'Im 2D-Stil ein Sprung, im 3D-Stil drei.']
  };
  const IMGS = ['assets/images/ui/loading.jpg', 'assets/images/world/world-tiles-full.png', 'assets/images/world/world-plain-tiles.png',
    'assets/images/world/world-props.png', 'assets/images/world/world-actors.png', 'assets/images/world/world-biome-overlays.png',
    'assets/images/world/world-water-cliffs.png', 'assets/images/world/world-extra-tiles.png', 'assets/images/world/world-pickups.png',
    'assets/images/sprites/props-atlas-1.webp', 'assets/images/sprites/props-atlas-2.webp', 'assets/images/sprites/props-atlas-3.webp',
    'assets/images/sprites/props-atlas-4.webp', 'assets/images/sprites/props-atlas-5.webp'];
  const MIN = 4500, SAFETY = 30000;
  let on = false, t0 = 0, tipT = 0, safety = 0, busy = false, loadGen = 0;
  const de = () => SW.lang === 'de';
  const msgFor = (en, ger) => (de() ? ger : en);

  function show(msg) {
    const b = el(); if (!b) return;
    on = true; loadGen++; t0 = performance.now();
    if (SW.Perf) SW.Perf.mark('loader:start');
    if (SW.Engine && SW.Engine.pause) SW.Engine.pause('loader');
    b.classList.remove('stuck'); b.classList.add('on');
    const f = q('boot-fill'), p = q('boot-pct'), m = q('boot-msg'), t = q('boot-tip');
    if (f) f.style.width = '0%'; if (p) p.textContent = '0%';
    if (m) m.textContent = msg || msgFor('Loading the land', 'Landschaft wird geladen.');
    const tips = TIPS[de() ? 'de' : 'en']; let i = Math.floor(Math.random() * tips.length);
    if (t) t.textContent = tips[i % tips.length];
    clearInterval(tipT);
    tipT = setInterval(() => { i++; if (t) t.textContent = tips[i % tips.length]; }, 1900);
    clearTimeout(safety);
    safety = setTimeout(() => { // Sicherung: nie endlos laden
      if (!on) return;
      b.classList.add('stuck');
      const m2 = q('boot-msg');
      if (m2) m2.textContent = msgFor('Taking too long — tap to continue', 'Lädt zu lange — zum Fortsetzen tippen');
    }, SAFETY);
  }
  function set(p, msg) {
    const f = q('boot-fill'), pc = q('boot-pct'), m = q('boot-msg');
    const v = Math.max(0, Math.min(1, p || 0));
    if (v >= 1 && SW.Perf) SW.Perf.mark('loader:ready');
    if (f) f.style.width = Math.round(v * 100) + '%';
    if (pc) pc.textContent = Math.round(v * 100) + '%';
    if (msg && m) m.textContent = msg;
  }
  function hide(now, done) {
    const b = el(); if (!b) return;
    const wait = now ? 0 : Math.max(0, MIN - (performance.now() - t0));
    const myTip = tipT, mySafe = safety, myGen = loadGen;
    tipT = 0; safety = 0;
    setTimeout(() => {
      if (myGen !== loadGen) return; // ein neuer Ladevorgang laeuft schon
      on = false; clearInterval(myTip); clearTimeout(mySafe);
      b.classList.remove('on');
      if (SW.Perf) SW.Perf.mark('loader:hidden');
      if (SW.Engine && SW.Engine.resume) SW.Engine.resume('loader'); // Menue/Titel bleiben offen
      if (typeof done === 'function') { try { done(); } catch (e) { /* Wechsel darf nicht haengen */ } }
    }, wait);
  }
  function frames(n) { return new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }); }
  // Bilder laden und Fortschritt zwischen from und to melden; ein Fehler zählt als fertig.
  function preload(from, to) {
    return new Promise(resolve => {
      let done = 0; const total = IMGS.length;
      const tick = () => { done++; set(from + (to - from) * done / total); if (done >= total) resolve(); };
      IMGS.forEach(src => { const im = new Image(); im.onload = im.onerror = tick; im.src = src; });
      setTimeout(resolve, 8000); // Sicherung: Netz haengt
    });
  }
  function boot() {
    show();
    const legacy = document.getElementById('loading'); if (legacy) legacy.classList.add('done');
    (async () => {
      try {
        set(.06, msgFor('Reading world data', 'Weltdaten werden gelesen'));
        await frames(1);
        if (SW.dataOk === false) set(.1, msgFor('World data missing — starting cached world', 'Weltdaten fehlen — Start mit Zwischenspeicher'));
        else set(.12);
        set(.14, msgFor('Loading images', 'Bilder werden geladen'));
        await preload(.14, .62);
        set(.7); await frames(2); set(.76);
        if (SW.Visual && SW.Visual.isThree() && SW.View3D && SW.View3D.ensure) {
          set(.8, msgFor('Loading the 3D world', '3D-Welt wird geladen'));
          try { await SW.View3D.ensure(); } catch (e) { /* optionale Stufe: Spiel laeuft auch ohne */ }
        }
        set(.94); await frames(2);
        set(1, msgFor('Ready', 'Fertig'));
      } catch (e) { /* Ladebildschirm darf den Start nie stoppen */ }
      setTimeout(() => hide(), 260);
    })();
  }
  // Stilwechsel: gleicher Bildschirm, wartet auf die 3D-Dateien. Faellt 3D aus, bleibt Pixel.
  // 0.99.59: Der Wechsel ist zentral gesperrt. Buttons werden deaktiviert, der
  // alte Renderer wird vor dem neuen freigegeben, und endSwitch() laeuft immer.
  function switchTo(mode, after) {
    // Waehrend Kampf/Arena nicht den Renderer unter dem laufenden Kampf tauschen.
    if ((SW.Combat && SW.Combat.active) || (SW.Arena && SW.Arena.active)) return false;
    if (busy || !SW.Visual || !SW.Visual.beginSwitch(mode)) return false;
    busy = true;
    const prev = SW.Visual.mode;
    const lock = on => Array.from(document.querySelectorAll('[data-visual]')).forEach(b => {
      b.disabled = on; b.setAttribute('aria-disabled', on ? 'true' : 'false');
      b.classList.toggle('busy', on);
    });
    lock(true);
    show(mode === '3d' ? msgFor('Loading the 3D world', '3D-Welt wird geladen') : msgFor('Switching style', 'Stil wird gewechselt'));
    const myGen = loadGen;
    set(.08);
    let ok = true, err = null;
    try {
      SW.Visual.set(mode, { force: true });
      lock(true); // Visual.set informiert die UI; die neu gebauten Buttons wieder sperren.
      if (SW.Scenes) SW.Scenes.set('world', { mode: mode });
      // 3D verlassen: Renderer, Chunks und Canvas freigeben. Der Modell-Cache bleibt.
      if (mode !== '3d') {
        if (SW.Engine && SW.Engine.dispose) SW.Engine.dispose('World3D');
        if (SW.View3D && SW.View3D.hide) SW.View3D.hide(); // Arena-Renderer anhalten, nicht neu laden muessen
      }
      set(.3);
      (async () => {
        if (mode === '3d' && SW.View3D && SW.View3D.ensure) {
          try { await SW.View3D.ensure(); } catch (e) { ok = false; err = e; }
        }
        // Erst wenn die Welt wirklich aufgebaut ist, gilt der Wechsel als fertig.
        if (ok && mode === '3d' && SW.World3D && SW.World3D.show) {
          try { if (!SW.World3D.show()) { ok = false; err = 'world3d-show'; } }
          catch (e) { ok = false; err = e; }
        }
        if (!ok) {
          // Kein halber 3D-Zustand: Modus zurueck, Renderer freigeben, Meldung.
          if (SW.Visual.mode === '3d') SW.Visual.set(prev, { force: true });
          if (SW.Engine && SW.Engine.dispose) SW.Engine.dispose('World3D');
          if (SW.UI && SW.UI.banner) SW.UI.banner(SW.t('visual_3d_fail'));
        }
        set(.85); await frames(3); set(1, msgFor('Ready', 'Fertig'));
        let finished = false;
        const finish = () => {
          if (finished) return; finished = true;
          if (myGen === loadGen) busy = false;
          SW.Visual.endSwitch(ok, err); // Wechselstatus und Buttons erst nach dem Ladebildschirm freigeben
          lock(false);
          if (typeof after === 'function') { try { after(); } catch (e) { /* Menue darf nicht haengen */ } }
        };
        setTimeout(() => { hide(false, finish); }, 200);
      })();
    } catch (e) {
      ok = false; err = e;
      if (SW.Visual.mode === '3d') SW.Visual.set(prev, { force: true });
      if (SW.Engine && SW.Engine.dispose) SW.Engine.dispose('World3D');
      if (SW.UI && SW.UI.banner) SW.UI.banner(SW.t('visual_3d_fail'));
      hide(false, () => {
        if (myGen === loadGen) busy = false;
        SW.Visual.endSwitch(false, e);
        lock(false);
        if (typeof after === 'function') { try { after(); } catch (e2) { /* egal */ } }
      });
    }
    return true;
  }
  const root = document.getElementById('boot');
  if (root) root.addEventListener('pointerdown', () => { if (on) hide(true); }); // Tippen nach der Sicherung
  return { boot, switchTo, show, set, hide, isOn: () => on };
})();
// Start und Hauptschleife.
(function () {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  // State used by lifecycle callbacks must exist before listeners can fire.
  let gapTicks = 0;
  SW.cam = { x: SW.Player.x, y: SW.Player.y };
  function resize() {
    SW.dpr = Math.min((SW.Quality && SW.Quality.dprCap) || 2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width || canvas.clientWidth || document.documentElement.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.round(r.height || canvas.clientHeight || document.documentElement.clientHeight || window.innerHeight));
    const cw = Math.max(1, Math.round(w * SW.dpr)), ch = Math.max(1, Math.round(h * SW.dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw; canvas.height = ch;
      if (SW.Renderer && SW.Renderer.resize) SW.Renderer.resize(canvas.width, canvas.height);
      else SW.Render.resize(canvas.width, canvas.height);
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
    if (SW.Engine && SW.Engine.resetClock) SW.Engine.resetClock();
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
  // Nur auf iOS-Geraeten: ein Desktop-Fenster, das schmal gezogen wurde (oder die Vorschau im Chat),
  // ist kein Fehler. Vorher hat sich die Seite dort nach ein paar Sekunden selbst neu geladen -
  // im schmalen Fenster endlos, das sah wie ein Aufhaenger aus.
  const iosDevice = () => typeof window.orientation === 'number'
    || (navigator.maxTouchPoints > 0 && /iPhone|iPad|iPod/.test(navigator.userAgent || ''));
  const landscapeBroken = () => iosDevice() && isLandscape() && window.innerWidth < longSide() * .8 && document.documentElement.clientWidth < longSide() * .8;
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
  if (SW.Renderer) SW.Renderer.init(canvas, ctx);
  SW.Engine.init({ onError: (scope, msg) => showErr(scope + ': ' + msg) });
  if (!SW.Engine.boot.ok) showErr('Startpruefung: fehlt ' + SW.Engine.boot.missing.join(', '));
  SW.Title.show();
  SW.Loader.boot(); // Ladebildschirm: echter Fortschritt, mindestens 4,5 s, Sicherung nach 30 s
  // Schutz: ist css/main.css veraltet oder fehlt, erscheint eine Warnung im Spiel
  const cssOk = () => getComputedStyle(document.getElementById('mini')).position === 'fixed';
  let lastFrameAt = performance.now();
  // Touch-Messung: Zeit vom Pointer-Ereignis bis zum naechsten Spielschritt.
  // Das ist ein Browser-Proxy; die Betriebssystem-/Display-Latenz ist nicht lesbar.
  let touchAt = 0, touchType = '';
  const noteTouch = e => { if (!touchAt) { touchAt = performance.now(); touchType = e.pointerType || 'unknown'; } };
  document.addEventListener('pointerdown', noteTouch, { passive: true, capture: true });
  document.addEventListener('pointermove', e => { if (e.buttons || (SW.Input.joy && SW.Input.joy.active)) noteTouch(e); }, { passive: true, capture: true });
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
  function step(dt, now, time) {
    if (touchAt) { if (SW.Perf) SW.Perf.touch(performance.now() - touchAt, touchType); touchAt = 0; }
    if (SW.Perf && SW.Scenes && SW.Scenes.current && SW.Scenes.current().name === 'world') SW.Perf.markOnce('world:first');
    lastFrameAt = performance.now();
    try {
      // dt kommt aus SW.Engine (eine Uhr, ein Limit). Die Bewegung rechnet
      // darunter in Teilschritten von hoechstens 1/120 (stabil bei Einbruechen).
      if (!isFinite(dt) || dt < 0) dt = 0;
      if (Math.abs(canvas.clientWidth * SW.dpr - canvas.width) > 2 || Math.abs(canvas.clientHeight * SW.dpr - canvas.height) > 2) resize();
      if (SW.DungeonWorld && SW.DungeonWorld.active()) {
        // 0.99.56: Begehbarer Dungeon. Eigener Update-/Draw-Zweig, damit weder
        // Weltkollision noch 3D-Renderer parallel laufen. Lite/Pixel zeichnen direkt.
        if (SW.Particles2D) SW.Particles2D.hide();
        SW.Input.update();
        SW.DungeonWorld.update(dt, SW.Input.vec);
        SW.DungeonWorld.draw(ctx, canvas.width, canvas.height, time);
        SW.UI.update(dt);
      } else if (SW.Trials && SW.Trials.active) {
        if (SW.Particles2D) SW.Particles2D.hide();
        SW.Input.update(); SW.Trials.update(dt, SW.Input.vec); SW.Renderer.pixelPass(ctx, canvas.width, canvas.height, (target, w, h) => SW.Trials.draw(target, w, h, time));
      } else if (SW.Combat.active) {
        if (SW.Particles2D) SW.Particles2D.hide();
        SW.Combat.update(dt); SW.Renderer.pixelPass(ctx, canvas.width, canvas.height, (target, w, h) => SW.Combat.draw(target, w, h, time));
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
          // Phase 7 (0.99.33): Tiere und Weltereignisse laufen in der Spielschleife.
          if (SW.Wildlife) SW.Wildlife.tick(dt, SW.Player);
          if (SW.Events) SW.Events.tick(dt, SW.Player);
          if (SW.Ambience) SW.Ambience.tick(dt);
          SW.Save.tick(dt);
        }
        SW.WCombat.sync();
        SW.Shop.update(SW.Player);
        if (SW.DungeonRun) SW.DungeonRun.update(dt); // 0.99.36: Dungeon-Eingang und Lauf
        // Hinter offenem Menü steht die Welt still: nur einmal je Fenstergröße zeichnen (spart viel Rechenzeit, Menü reagiert schneller)
        const dk = canvas.width + 'x' + canvas.height;
        if (!(SW.UI.isOpen() && frozenKey === dk && now - frozenAt < 1000)) { SW.Renderer.draw(ctx, canvas.width, canvas.height, time, SW.WCombat.draw); frozenKey = SW.UI.isOpen() ? dk : ''; frozenAt = now; } // im Menü: höchstens 1 Bild pro Sekunde als Sicherheit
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
      if (SW.World3D && SW.World3D.tick && SW.World3D.ready) SW.World3D.tick(now);
      if (SW.Perf) SW.Perf.frame(dt, SW.Renderer.stats());
    } catch (e) {
      showErr('Frame-Fehler: ' + (e && e.message ? e.message : e));
    }
  }
  // Eine Schleife: SW.Engine besitzt RAF und Uhr. Der Spielschritt bleibt hier.
  SW.Engine.register('game', { update: step }, 0);
  SW.Engine.register('animation', { update: (dt) => SW.Animation.update(dt) }, 10);
  if (!SW.Engine.start()) showErr('Engine: Schleife konnte nicht starten.');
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
    if (stalled) SW.Engine.restart();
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
