'use strict';
// Engine-Kern (Phase 2): Lebenszyklus, Startpruefung und zentrale Fehler.
// Kein Spielsystem wird ersetzt. Die Datei legt nur SW.Engine an; Loop, Pause
// und Systeme kommen aus den Nachbardateien. Klassisches Skript, kein Modul.
(function () {
  const E = SW.Engine = SW.Engine || {};
  E.version = '0.3.0';
  E.state = 'boot';                 // boot | ready | running | stopped
  E.startedAt = 0;
  E.errors = [];
  E.hooks = {};
  E.boot = { ok: false, missing: [], optional: [], checkedAt: 0 };

  // Pflichtmodule: ohne sie laeuft das Spiel nicht. Die Liste ist eine Diagnose,
  // kein harter Abbruch; ein fehlendes Modul wird sichtbar gemeldet.
  E.required = ['Data', 'World', 'Player', 'Render', 'UI', 'Input', 'Combat', 'Save', 'Skills', 'Loader', 'Visual'];
  // Optionale 3D-Module. Fehlt eines, bleibt der Stil Pixel.
  E.optional3d = ['View3D', 'World3D', 'Models', 'Collide3D', 'Assets3D', 'GLB3D'];

  E.error = function (scope, err) {
    const msg = err && err.message ? err.message : String(err || 'unknown');
    const key = String(scope) + '|' + msg;
    const now = Date.now();
    E.errors.push({ scope: String(scope), message: msg, at: now });
    if (E.errors.length > 30) E.errors.shift();
    try { console.error('[Engine] ' + scope + ': ' + msg); } catch (e) { /* Konsole fehlt */ }
    // Gleiche Meldung hoechstens einmal je Sekunde an die Oberflaeche.
    if (E.hooks.onError && (!E._lastErr || E._lastErr.key !== key || now - E._lastErr.at > 1000)) {
      E._lastErr = { key: key, at: now };
      try { E.hooks.onError(String(scope), msg); } catch (e) { /* Anzeige darf nicht werfen */ }
    }
    return msg;
  };

  E.check = function () {
    const missing = E.required.filter(k => !SW[k]);
    const optional = E.optional3d.filter(k => !SW[k]);
    E.boot = { ok: missing.length === 0, missing: missing, optional: optional, checkedAt: Date.now() };
    if (missing.length) E.error('boot', 'fehlt: ' + missing.join(', '));
    return E.boot;
  };

  E.init = function (opts) {
    opts = opts || {};
    if (Array.isArray(opts.required)) E.required = opts.required.slice();
    if (Array.isArray(opts.optional3d)) E.optional3d = opts.optional3d.slice();
    if (typeof opts.onError === 'function') E.hooks.onError = opts.onError;
    E.check();
    if (SW.Quality && SW.Quality.detect) SW.Quality.detect();
    if (SW.Scenes) SW.Scenes.set('boot');
    E.state = 'ready';
    return E;
  };

  // Ein System freigeben. Auch ohne Registrierung wird ein gleichnamiges
  // SW-Modul mit dispose() aufgerufen (z. B. World3D).
  E.dispose = function (name) {
    const entry = E.systems ? E.systems.find(s => s.name === name) : null;
    if (entry && entry.system && typeof entry.system.dispose === 'function') {
      try { entry.system.dispose(); return true; }
      catch (e) { E.error('dispose:' + name, e); return false; }
    }
    const mod = SW[name];
    if (mod && typeof mod.dispose === 'function') {
      try { mod.dispose(); return true; }
      catch (e) { E.error('dispose:' + name, e); return false; }
    }
    return false;
  };

  E.health = function () {
    return {
      version: E.version, state: E.state, startedAt: E.startedAt,
      boot: E.boot, errors: E.errors.slice(-5),
      paused: !!(E.isPaused && E.isPaused()),
      reasons: E.pauseReasons ? E.pauseReasons() : [],
      systems: E.list ? E.list() : [],
      clock: E.clock ? { dt: E.clock.dt, time: E.clock.time, frames: E.clock.frames, fps: E.clock.fps } : null,
      quality: SW.Quality ? SW.Quality.profile() : null,
      scene: SW.Scenes ? SW.Scenes.current() : null,
      perf: SW.Perf ? SW.Perf.snapshot() : null,
      assets: SW.Assets ? SW.Assets.stats() : null,
      physics: SW.Physics ? SW.Physics.debug() : null,
      audio: SW.AudioBus ? SW.AudioBus.stats() : null,
      ecs: SW.ECS ? SW.ECS.stats() : null
    };
  };
})();
