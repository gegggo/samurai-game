'use strict';
// Performance-Fassade (Phase 4/5): eine Stelle fuer Frame-Zeit, FPS, Speicher und
// Budget. Die vorhandenen Messboxen bleiben; diese Fassade sammelt nur Werte.
(function () {
  const P = { version: '0.1.0', fps: 0, frameMs: 0, worstMs: 0, frames: 0, lastStats: null };

  P.frame = function (dt, stats) {
    const ms = Math.max(0, (dt || 0) * 1000);
    P.frames++;
    if (ms > 0) P.fps = P.fps ? P.fps * .9 + (1000 / ms) * .1 : 1000 / ms;
    P.frameMs = P.frameMs ? P.frameMs * .9 + ms * .1 : ms;
    if (ms > P.worstMs) P.worstMs = ms;
    if (stats) P.lastStats = stats;
    return P.snapshot();
  };

  P.snapshot = function () {
    const mem = (typeof performance !== 'undefined' && performance.memory)
      ? performance.memory.usedJSHeapSize / 1048576 : null;
    const stats = P.lastStats || (SW.Renderer && SW.Renderer.stats ? SW.Renderer.stats() : null);
    const q = SW.Quality ? SW.Quality.profile() : null;
    return {
      fps: Math.round(P.fps), frameMs: Number(P.frameMs.toFixed(2)), worstMs: Number(P.worstMs.toFixed(1)),
      frames: P.frames, heapMB: mem === null ? null : Number(mem.toFixed(1)),
      renderer: stats, quality: q,
      engine: SW.Engine && SW.Engine.metrics ? SW.Engine.metrics() : null
    };
  };
  P.reset = function () { P.fps = 0; P.frameMs = 0; P.worstMs = 0; P.frames = 0; P.lastStats = null; };
  P.overBudget = function () {
    if (!SW.Quality) return { ok: true, over: [] };
    const s = P.lastStats || {};
    return SW.Quality.within({ draw: s.draw, tri: s.tri, heapMB: P.snapshot().heapMB });
  };

  SW.Perf = P;
})();
