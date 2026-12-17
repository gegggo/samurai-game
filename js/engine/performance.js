'use strict';
// Performance-Fassade (Phase 4/5, Messmodus 0.99.18): eine Stelle fuer Frame-Zeit,
// FPS, Speicher, Ladezeiten, Chunks, Qualitaet und Touch. Die vorhandene 3D-Box
// (3d/js/perf-overlay.js) ist nur noch eine duenne Bruecke hierher; es gibt keine
// zweite Messung und keine erfundenen Werte. Fehlt eine Browser-Angabe, steht dort
// null mit einem Grund. Die eigene Anzeige wird von der Bildzeit abgezogen.
(function () {
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const round1 = v => Math.round(v * 10) / 10;
  const finite = v => Number.isFinite(v) ? v : null;
  const P = {
    version: '0.2.0', fps: 0, frameMs: 0, worstMs: 0, frames: 0, lastStats: null,
    longFrames: 0, stalls: 0, firstFrameMs: null, heapMB: null,
    _last: 0, _samples: [], _t0: nowMs(), _marks: {}, _first: {}, _touch: [], _touchMax: 0, _touchType: '', _skipMs: 0,
    _box: null, _lines: null, _btn: null, _visible: false, _auto: false, _boxAt: 0
  };

  // ---------- Zeitmarken fuer Ladezeiten ---------------------------------
  // Die erste Marke je Name bleibt erhalten: der Ladebildschirm erscheint beim
  // 3D-Wechsel erneut und darf die erste Ladezeit nicht ueberschreiben.
  P.mark = function (name) {
    if (!name) return null;
    const k = String(name), t = nowMs();
    P._marks[k] = t;
    if (P._first[k] === undefined) P._first[k] = t;
    return t;
  };
  P.markOnce = function (name) {
    if (!name || P._marks[String(name)] !== undefined) return P._marks[String(name)] || null;
    return P.mark(name);
  };

  // ---------- Touch: Ereignis bis zum naechsten Spielschritt -------------
  // Das ist ein Browser-Proxy, keine Betriebssystem-/Display-Latenz. Der Wert
  // wird deshalb im Export ausdruecklich so benannt.
  P.touch = function (ms, type) {
    if (!Number.isFinite(ms) || ms < 0 || ms > 2000) return false;
    const v = round1(ms);
    P._touch.push(v);
    if (P._touch.length > 30) P._touch.shift();
    P._touchMax = Math.max(P._touchMax, v);
    P._touchType = type || 'unknown';
    return true;
  };

  // ---------- Frame-Messung ---------------------------------------------
  function p95() {
    if (!P._samples.length) return 0;
    const a = P._samples.slice().sort((x, y) => x - y);
    return round1(a[Math.min(a.length - 1, Math.floor(a.length * .95))]);
  }

  P.frame = function (dt, stats) {
    const now = nowMs();
    // Die Box zeichnet am Ende dieses Aufrufs. Ihre Dauer wird vom naechsten
    // Intervall abgezogen, damit sie nicht als Spielbild zaehlt.
    const elapsed = P._last ? Math.max(0, now - P._last) : 0;
    const skip = P._skipMs || 0;
    P._skipMs = 0;
    const raw = Math.max(0, elapsed - skip);
    if (P.firstFrameMs === null) P.firstFrameMs = now;
    P._last = now;
    if (stats) P.lastStats = stats;
    // Ohne vorherigen Aufruf: dt als Rueckfall (Tests rufen frame() ohne Uhr auf).
    const ms = elapsed > 0 ? raw : Math.max(0, (dt || 0) * 1000);
    if (ms > 0 && ms <= 1000) {
      P.frames++;
      P.frameMs = P.frameMs ? P.frameMs * .9 + ms * .1 : ms;
      P.worstMs = Math.max(P.worstMs, ms);
      if (ms > 33.4) P.longFrames++;
      P._samples.push(ms);
      if (P._samples.length > 120) P._samples.shift();
      P.fps = P.fps ? P.fps * .9 + (1000 / ms) * .1 : 1000 / ms;
    } else if (ms > 1000) {
      // Tabwechsel/Standbild: kein Frame-Wert, aber als Unterbrechung zaehlen.
      P.stalls++;
      P._samples.length = 0;
    }
    maybeAuto();
    if (P._visible && now - P._boxAt >= 500) { try { paint(); } catch (e) { P.hide(); } }
    return P.light();
  };

  function maybeAuto() {
    if (P._suppress) { if (P._visible) P.hide(); return; }
    if (P._auto) { if (!P._visible) P.show(); return; }
    let name = '';
    try { name = SW.Scenes && SW.Scenes.current ? (SW.Scenes.current().name || '') : ''; } catch (e) { /* egal */ }
    if (name && name !== 'title') { P._auto = true; P.show(); }
  }

  // ---------- Werte einsammeln ------------------------------------------
  P.heapInfo = function (mem) {
    const m = arguments.length ? mem : (typeof performance !== 'undefined' ? performance.memory : null);
    if (!m) return { available: false, reason: 'performance.memory is not available in this browser' };
    const used = Number(m.usedJSHeapSize), limit = Number(m.jsHeapSizeLimit);
    if (!Number.isFinite(used)) return { available: false, reason: 'usedJSHeapSize is not finite' };
    return {
      available: true,
      usedMB: round1(used / 1048576),
      limitMB: Number.isFinite(limit) ? round1(limit / 1048576) : null,
      totalMB: Number.isFinite(limit) ? round1(limit / 1048576) : null
    };
  };

  P.navInfo = function () {
    try {
      const n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (!n) return { available: false, reason: 'navigation timing is not available' };
      const v = k => Number.isFinite(n[k]) && n[k] > 0 ? round1(n[k]) : null;
      return { available: true, type: n.type || null, responseEndMs: v('responseEnd'), domContentLoadedMs: v('domContentLoadedEventEnd'), loadMs: v('loadEventEnd') };
    } catch (e) { return { available: false, reason: 'navigation timing failed' }; }
  };

  // Ladezeiten gelten fuer die erste Ladung. Spaetere Anzeigen des
  // Ladebildschirms (3D-Wechsel) ersetzen die erste Marke nicht.
  function duration(a, b) {
    return P._first[a] !== undefined && P._first[b] !== undefined ? round1(P._first[b] - P._first[a]) : null;
  }

  function loadInfo() {
    const m = P._marks, f = P._first, threeErr = SW.View3D && SW.View3D.error ? String(SW.View3D.error) : null;
    const loader = {
      available: f['loader:start'] !== undefined && f['loader:ready'] !== undefined,
      durationMs: duration('loader:start', 'loader:ready'),
      hiddenAfterMs: duration('loader:ready', 'loader:hidden'),
      startMs: finite(f['loader:start']), readyMs: finite(f['loader:ready']), hiddenMs: finite(f['loader:hidden'])
    };
    if (!loader.available) loader.reason = m['loader:start'] === undefined ? 'loader did not start' : 'loader is still running';
    const three = {
      available: m['three:start'] !== undefined && m['three:ready'] !== undefined,
      durationMs: duration('three:start', 'three:ready'),
      failed: m['three:fail'] !== undefined,
      error: threeErr,
      startMs: finite(f['three:start']), readyMs: finite(f['three:ready'])
    };
    if (!three.available) three.reason = threeErr || (m['three:start'] === undefined ? '3d not requested' : (three.failed ? '3d load failed' : '3d still loading'));
    const world = { available: f['world:first'] !== undefined, firstFrameMs: finite(f['world:first']), afterLoaderMs: duration('loader:ready', 'world:first') };
    if (!world.available) world.reason = 'world not entered';
    return { firstFrameMs: P.firstFrameMs === null ? null : round1(P.firstFrameMs), loader, three, world, navigation: P.navInfo() };
  }

  function chunkInfo() {
    const W3 = SW.World3D;
    if (!W3 || !W3.ready) return { available: false, reason: W3 ? '3d not ready' : '3d is off' };
    try {
      const c = W3.chunkDebug ? W3.chunkDebug() : null;
      if (!c) return { available: false, reason: 'chunkDebug is not available' };
      return { available: true, loaded: c.loaded, left: c.left, view: c.view, map: c.map, cut: c.cut, cover: c.cover };
    } catch (e) { return { available: false, reason: 'chunkDebug failed' }; }
  }

  function threeQuality() {
    const W3 = SW.World3D;
    if (!W3) return { available: false, reason: '3d is off' };
    if (!W3.ready) return { available: false, reason: '3d not ready' };
    try {
      const q = W3.qualityDebug ? W3.qualityDebug() : null;
      return q ? Object.assign({ available: true }, q) : { available: false, reason: 'qualityDebug is not available' };
    } catch (e) { return { available: false, reason: 'qualityDebug failed' }; }
  }

  function renderInfo() {
    const s = P.lastStats || (SW.Renderer && SW.Renderer.stats ? SW.Renderer.stats() : null) || {};
    const mode = s.mode || (SW.Visual ? SW.Visual.mode : null);
    const draw = Number.isFinite(s.draw) ? s.draw : null;
    const tri = Number.isFinite(s.tri) ? s.tri : null;
    const reason = draw !== null ? null : (s.drawReason || (mode === '2d' || mode === 'pixel' ? 'canvas-2d has no draw-call counter' : 'no WebGL renderer stats'));
    return {
      mode, draw, tri, reason,
      drawCalls: draw, triangles: tri,
      canvas: s.canvas || null, ready3d: !!s.ready3d,
      colliders: Number.isFinite(s.colliders) ? s.colliders : null
    };
  }

  function qualityInfo() {
    const q = SW.Quality ? SW.Quality.profile() : null;
    if (!q) return null;
    return Object.assign({}, q, { dpr: finite(SW.dpr), three: threeQuality() });
  }

  function touchInfo() {
    const n = P._touch.length;
    return {
      available: n > 0,
      samples: n,
      avgMs: n ? round1(P._touch.reduce((a, b) => a + b, 0) / n) : null,
      maxMs: n ? P._touchMax : null,
      lastType: P._touchType || null,
      note: 'event to next game step; OS and display latency cannot be measured in the browser'
    };
  }

  function deviceInfo() {
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    const scr = typeof screen !== 'undefined' ? screen : {};
    return {
      userAgent: nav.userAgent || null,
      hardwareConcurrency: finite(nav.hardwareConcurrency),
      deviceMemoryGB: finite(nav.deviceMemory),
      maxTouchPoints: finite(nav.maxTouchPoints),
      standalone: typeof nav.standalone === 'boolean' ? nav.standalone : null,
      dpr: finite(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : null),
      screen: { w: finite(scr.width), h: finite(scr.height) },
      viewport: { w: finite(typeof innerWidth !== 'undefined' ? innerWidth : null), h: finite(typeof innerHeight !== 'undefined' ? innerHeight : null) }
    };
  }

  // Leichtes Ergebnis fuer die Hauptschleife: keine Sortierung und keine
  // Weltabfrage pro Bild. Volle Werte liefern snapshot() und die Anzeige.
  P.light = function () {
    return {
      fps: Math.round(P.fps), frameMs: round1(P.frameMs), worstMs: round1(P.worstMs),
      p95Ms: P.p95Ms || 0, frames: P.frames, longFrames: P.longFrames, stalls: P.stalls,
      heapMB: P.heapMB, renderer: P.lastStats,
      quality: SW.Quality ? SW.Quality.profile() : null,
      engine: SW.Engine && SW.Engine.metrics ? SW.Engine.metrics() : null
    };
  };
  P.p95Ms = 0;
  P.brief = function () { return P.light(); };

  P.snapshot = function () {
    const heap = P.heapInfo();
    const render = renderInfo();
    P.heapMB = heap.available ? heap.usedMB : null;
    P.p95Ms = p95();
    return {
      sw: 'metrics', v: 1, ts: new Date().toISOString(), version: SW.version || null,
      fps: Math.round(P.fps), frameMs: round1(P.frameMs), worstMs: round1(P.worstMs), p95Ms: P.p95Ms,
      frames: P.frames, longFrames: P.longFrames, stalls: P.stalls,
      heapMB: heap.available ? heap.usedMB : null,
      heap,
      render,
      renderer: render,
      chunks: chunkInfo(),
      quality: qualityInfo(),
      load: loadInfo(),
      touch: touchInfo(),
      device: deviceInfo(),
      engine: SW.Engine && SW.Engine.metrics ? SW.Engine.metrics() : null
    };
  };

  // ---------- Export -----------------------------------------------------
  P.exportJSON = function () { return JSON.stringify(P.snapshot(), null, 2); };
  P.exportName = function () {
    const d = new Date(), z = n => String(n).padStart(2, '0');
    return 'samurai-metrics-' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + '.json';
  };
  P.download = function () {
    try {
      const blob = new Blob([P.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = P.exportName(); a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { /* egal */ } }, 1500);
      return true;
    } catch (e) { return false; }
  };

  // ---------- Anzeige ----------------------------------------------------
  // 0.99.61: Die Box startet zusammengeklappt (eine Zeile) und belegt nur einen
  // schmalen Streifen. Die Pfeil-Schaltflaeche klappt alle Werte auf,
  // der JSON-Knopf bleibt erreichbar. Kein neues UI-System.
  function ensureBox() {
    if (P._box) return;
    const box = document.createElement('div');
    box.id = 'perf3d';
    box.style.cssText = 'position:fixed;right:8px;top:calc(72px + env(safe-area-inset-top,0px));z-index:6;' +
      'pointer-events:none;font:10px/1.3 ui-monospace,Menlo,monospace;color:#e8f4ff;' +
      'background:rgba(8,10,14,.62);border:1px solid rgba(160,200,255,.22);border-radius:5px;' +
      'padding:3px 4px;text-shadow:0 1px 2px #000;display:none;max-width:calc(100vw - 16px)';
    const lines = document.createElement('div');
    lines.id = 'perf-lines';
    lines.style.cssText = 'white-space:pre;pointer-events:none;overflow:hidden;max-height:1.35em';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:3px;margin-top:3px;justify-content:flex-end';
    const more = document.createElement('button');
    more.id = 'perf-more'; more.type = 'button'; more.textContent = '\u25be';
    more.setAttribute('aria-label', 'Show all metrics'); more.setAttribute('aria-expanded', 'false');
    more.style.cssText = 'pointer-events:auto;height:22px;min-width:26px;padding:0 6px;' +
      'border:1px solid rgba(160,200,255,.3);border-radius:4px;background:rgba(14,20,28,.8);' +
      'color:#e8f4ff;font:10px ui-monospace,Menlo,monospace;touch-action:manipulation';
    const btn = document.createElement('button');
    btn.id = 'perf-export'; btn.type = 'button'; btn.textContent = 'JSON';
    btn.setAttribute('aria-label', 'Export metrics as JSON');
    btn.style.cssText = 'height:22px;padding:0 6px;pointer-events:auto;' +
      'border:1px solid rgba(160,200,255,.3);border-radius:4px;background:rgba(14,20,28,.8);' +
      'color:#e8f4ff;font:10px ui-monospace,Menlo,monospace;touch-action:manipulation';
    const stop = e => { e.stopPropagation(); };
    btn.addEventListener('pointerdown', stop);
    btn.addEventListener('click', e => { e.preventDefault(); stop(e); P.download(); });
    more.addEventListener('pointerdown', stop);
    more.addEventListener('click', e => { e.preventDefault(); stop(e); P.setOpen(!P._open); });
    row.appendChild(more); row.appendChild(btn);
    box.appendChild(lines); box.appendChild(row);
    document.body.appendChild(box);
    P._box = box; P._lines = lines; P._btn = btn; P._more = more;
  }

  P._open = false;
  P.setOpen = function (on) {
    P._open = !!on;
    if (P._lines) P._lines.style.maxHeight = P._open ? 'none' : '1.35em';
    if (P._more) {
      P._more.textContent = P._open ? '\u25b4' : '\u25be';
      P._more.setAttribute('aria-expanded', P._open ? 'true' : 'false');
      P._more.setAttribute('aria-label', P._open ? 'Collapse metrics' : 'Show all metrics');
    }
    return P._open;
  };

  function paint() {
    if (!P._box) return;
    const t0 = nowMs();
    try {
      const s = P.snapshot();
      const h = s.heap, r = s.render, c = s.chunks, q = s.quality;
      const heap = h.available ? (h.usedMB + (h.limitMB !== null ? '/' + h.limitMB : '') + ' MB') : 'n/a';
      const draw = r.draw === null ? 'draw n/a (' + (/^canvas-2d/.test(r.reason || '') ? '2D' : (r.reason || '?')) + ')' : 'draw ' + r.draw;
      const tri = r.tri === null ? 'tri n/a' : 'tri ' + (r.tri > 999 ? (r.tri / 1000).toFixed(1) + 'k' : r.tri);
      const chunks = c.available ? 'chunks ' + c.loaded + '/' + c.left : 'chunks n/a';
      const three = q && q.three ? (q.three.available ? '3D dpr ' + q.three.dpr + ' sh ' + (q.three.shadows ? 'on' : 'off') : '3D ' + (q.three.reason === '3d is off' ? 'off' : (q.three.reason || 'n/a'))) : '3D n/a';
      const load = s.load.loader.durationMs === null ? 'load ?' : 'load ' + (s.load.loader.durationMs / 1000).toFixed(1) + 's';
      const load3 = s.load.three.durationMs === null ? '' : ' 3D ' + (s.load.three.durationMs / 1000).toFixed(1) + 's';
      const touch = s.touch.available ? 'touch ' + s.touch.avgMs + 'ms' : 'touch n/a';
      // Erste Zeile bewusst kurz: sie ist die eingeklappte Anzeige.
      P._lines.textContent = 'FPS ' + s.fps + ' \u00b7 ' + s.frameMs.toFixed(1) + ' ms \u00b7 max ' + s.worstMs.toFixed(0) + '\n' +
        'p95 ' + s.p95Ms.toFixed(0) + ' \u00b7 ' + draw + ' \u00b7 ' + tri + ' \u00b7 heap ' + heap + '\n' +
        '2D dpr ' + (q ? q.dpr : '?') + ' \u00b7 tier ' + (q ? q.tier : '?') + ' \u00b7 ' + three + '\n' +
        chunks + ' \u00b7 ' + load + load3 + ' \u00b7 ' + touch;
      P._boxAt = nowMs();
    } finally {
      const d = nowMs() - t0;
      if (d > 0) P._skipMs = Math.min(2000, (P._skipMs || 0) + d);
    }
  }

  P.show = function () {
    try {
      ensureBox();
      P._visible = true;
      if (P._box) P._box.style.display = 'block';
      paint();
    } catch (e) { P.hide(); }
  };
  P.hide = function () { P._visible = false; if (P._box) P._box.style.display = 'none'; };
  // 0.99.56: Der begehbare Dungeon hat eine eigene HUD; die Welt-FPS-Box bleibt aus.
  P.suppress = function (on) { P._suppress = !!on; if (on) P.hide(); };
  P.toggle = function () { if (P._visible) P.hide(); else P.show(); };
  P.visible = function () { return P._visible; };
  P.text = function () { return P._lines ? P._lines.textContent : ''; };

  P.reset = function () {
    P.fps = 0; P.frameMs = 0; P.worstMs = 0; P.frames = 0; P.lastStats = null;
    P.longFrames = 0; P.stalls = 0; P.firstFrameMs = null; P.heapMB = null; P.p95Ms = 0;
    P._last = 0; P._skipMs = 0; P._samples.length = 0; P._touch.length = 0; P._touchMax = 0; P._touchType = '';
  };
  P.overBudget = function () {
    if (!SW.Quality) return { ok: true, over: [] };
    const s = P.lastStats || {};
    return SW.Quality.within({ draw: s.draw, tri: s.tri, heapMB: P.heapInfo().available ? P.heapInfo().usedMB : null });
  };

  // Welt-Uhr startet spaeter als dieses Modul; die Marke bleibt der Seitenstart.
  // ?metrics=1 zeigt die Box sofort, auch auf dem Titelbildschirm.
  if (typeof location !== 'undefined' && /(?:^|[?&])metrics=1(?:&|$)/.test(location.search)) P._auto = true;

  SW.Perf = P;
})();
