'use strict';
// Grafikstil-Schalter (Phase 0.61): 'pixel' = 16-Bit-Pixel-Art (Standard), 'lite' = bisheriger Renderer.
// render.js, combat.js und daynight.js fragen nur SW.Visual.isPixel() und SW.Visual.renderScale ab.
SW.Visual = (function () {
  const KEY = 'sw_visual', MODES = ['pixel', 'lite'], V = { mode: 'pixel', renderScale: 2, listeners: [] };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && MODES.indexOf(s.mode) >= 0) V.mode = s.mode;
  } catch (e) { /* Einstellung optional, Standard bleibt Pixel */ }
  V.isPixel = () => V.mode === 'pixel';
  V.onChange = fn => { if (typeof fn === 'function') V.listeners.push(fn); };
  V.set = function (mode) {
    if (MODES.indexOf(mode) < 0 || mode === V.mode) return false;
    V.mode = mode;
    try { localStorage.setItem(KEY, JSON.stringify({ mode })); } catch (e) { /* Speicher kann gesperrt sein */ }
    V.listeners.forEach(fn => { try { fn(mode); } catch (e) { /* Listener darf Wechsel nicht stoppen */ } });
    return true;
  };
  return V;
})();
