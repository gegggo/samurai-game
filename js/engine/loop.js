'use strict';
// Eine Uhr und eine Bildschleife fuer das Spiel (Phase 2).
// Die 3D-Ansicht hat vorerst noch ihre eigene Schleife; sie wird in Phase 3
// an diese Uhr angebunden. Der Hauptloop hier besitzt die Spielschritte.
(function () {
  const E = SW.Engine;
  const C = E.clock = { last: 0, time: 0, dt: 0, frames: 0, fps: 0, worst: 0 };
  let raf = 0, running = false, fpsAt = 0, fpsN = 0;

  function tick(now) {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    try {
      if (!C.last) C.last = now;
      let raw = (now - C.last) / 1000;
      C.last = now;
      if (!isFinite(raw) || raw < 0) raw = 0;
      const dt = Math.min(1 / 30, raw);   // gleiches Limit wie vorher
      C.dt = dt;
      C.time += dt;
      C.frames++;
      if (dt > C.worst) C.worst = dt;
      E.time = C.time;
      E.update(dt, now, C.time);
      fpsN++;
      if (!fpsAt) fpsAt = now;
      if (now - fpsAt >= 500) {
        C.fps = Math.round(fpsN * 1000 / Math.max(1, now - fpsAt));
        fpsN = 0; fpsAt = now;
      }
    } catch (e) {
      E.error('loop', e);
    }
  }

  E.start = function () {
    if (running) return false;
    running = true;
    E.state = 'running';
    E.startedAt = Date.now();
    C.last = 0;
    raf = requestAnimationFrame(tick);
    return true;
  };

  E.stop = function () {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    E.state = 'stopped';
    return true;
  };

  E.restart = function () {
    E.stop();
    return E.start();
  };

  // Nach Tabwechsel/Screenshot: keine grosse dt-Spitze.
  E.resetClock = function () {
    C.last = performance.now();
    C.dt = 0;
    return true;
  };

  E.metrics = function () {
    return { dt: C.dt, time: C.time, frames: C.frames, fps: C.fps, worst: C.worst, running: running, raf: raf };
  };
})();
