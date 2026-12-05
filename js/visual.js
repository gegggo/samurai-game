'use strict';
// Grafikstil-Schalter (Phase 0.61): 'pixel' = 16-Bit-Pixel-Art (Standard), 'lite' = bisheriger Renderer, '3d' = WebGL-Prototyp (3d/).
// render.js, combat.js und daynight.js fragen nur SW.Visual.isPixel() und SW.Visual.renderScale ab.
// '3d' zeichnet die offene Welt wie 'lite'; die Boss-Arena bekommt spaeter die WebGL-Ansicht aus 3d/.
SW.Visual = (function () {
  const KEY = 'sw_visual', MODES = ['pixel', 'lite', '3d'], V = { mode: 'pixel', renderScale: 2, listeners: [] };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && MODES.indexOf(s.mode) >= 0) V.mode = s.mode;
  } catch (e) { /* Einstellung optional, Standard bleibt Pixel */ }
  V.isPixel = () => V.mode === 'pixel';
  V.isThree = () => V.mode === '3d';
  V.onChange = fn => { if (typeof fn === 'function') V.listeners.push(fn); };
  let transitionTimer = 0, transitionLoading = null, transitionHideAfter = false;
  V.set = function (mode) {
    if (MODES.indexOf(mode) < 0 || mode === V.mode) return false;
    if (transitionTimer) {
      clearTimeout(transitionTimer); transitionTimer = 0;
      if (transitionLoading && transitionHideAfter) transitionLoading.classList.add('done');
      transitionLoading = null; transitionHideAfter = false;
    }
    if (V.mode === 'lite' && mode === 'pixel') {
      const loading = document.getElementById('loading');
      const hideAfter = !!(loading && loading.classList.contains('done'));
      transitionLoading = loading; transitionHideAfter = hideAfter;
      if (loading) loading.classList.remove('done');
      transitionTimer = setTimeout(() => {
        if (loading && hideAfter) loading.classList.add('done');
        transitionTimer = 0; transitionLoading = null; transitionHideAfter = false;
      }, 2500);
    }
    V.mode = mode;
    try { localStorage.setItem(KEY, JSON.stringify({ mode })); } catch (e) { /* Speicher kann gesperrt sein */ }
    V.listeners.forEach(fn => { try { fn(mode); } catch (e) { /* Listener darf Wechsel nicht stoppen */ } });
    return true;
  };
  return V;
})();
