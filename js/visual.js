'use strict';
// Grafikprofile für Samurai Wanderer: Pixel-Art ist der Standard, Lite erhält den bisherigen Renderer.
SW.Visual = (function () {
  const KEY = 'sw_visual_mode';
  let mode = 'pixel';
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'lite' || saved === 'pixel') mode = saved;
  } catch (e) { /* Profil bleibt optional */ }

  function apply() {
    document.body.classList.toggle('style-pixel', mode === 'pixel');
    document.body.classList.toggle('style-lite', mode === 'lite');
    document.documentElement.dataset.visualStyle = mode;
  }
  function setMode(next) {
    if (next !== 'pixel' && next !== 'lite') return false;
    mode = next;
    try { localStorage.setItem(KEY, mode); } catch (e) { /* Profil bleibt nur für diese Sitzung aktiv */ }
    apply();
    return true;
  }
  const V = {
    get mode() { return mode; },
    isPixel() { return mode === 'pixel'; },
    setMode,
    apply,
    renderScale: 2.5
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, { once: true });
  else apply();
  return V;
})();
