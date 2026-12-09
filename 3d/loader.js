'use strict';
// 3D-Prototyp: laedt Three.js und die Ansicht nur, wenn der Grafikstil '3d' gewaehlt wird.
// Fehlt WebGL oder eine Datei, bleibt das Spiel im Pixel-Stil. Dieser Ordner ist optional.
(function () {
  const V = SW.View3D = SW.View3D || {};
  if (V.ensure) return;
  const SELF = document.currentScript && document.currentScript.src;
  const BASE = SELF ? SELF.replace(/[^/]*$/, '') : '3d/', Q = SELF ? new URL(SELF).search : '';
  const FILES = ['vendor/three.min.js', 'js/placeholders.js', 'js/perf-overlay.js', 'js/models.js?v=8', 'js/lod3d.js?v=2',
    'js/scene.js', 'js/world3d.js?v=20', 'js/fx3d.js?v=1', 'js/nav3d.js?v=1', 'js/phys3d.js?v=2', 'js/particles3d.js?v=2']; // 0.96.0: LOD, Partikel, NavMesh, Physik, Truemmer, hellerer Tag
  let pending = null, ready = false;

  function webgl() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (e) { return false; }
  }
  function script(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = false; s.onload = res; s.onerror = () => rej('load:' + src);
      document.head.appendChild(s);
    });
  }
  // Ergebnis: Promise auf SW.View3D; Fehler 'nogl' oder 'load:<datei>'.
  V.ensure = function () {
    if (ready) return Promise.resolve(V);
    if (pending) return pending;
    if (!webgl()) { V.error = 'nogl'; return Promise.reject('nogl'); }
    pending = FILES.reduce((q, f) => q.then(() => script(BASE + f + Q)), Promise.resolve())
      .then(() => {
        if (!V.init) throw 'load:scene';
        V.init(); ready = true; pending = null; V.error = null;
        return V;
      })
      .catch(err => { V.error = err; pending = null; throw err; });
    return pending;
  };

  // Gespeicherter Stil '3d' auf einem Geraet ohne WebGL oder mit fehlender Datei: still auf Pixel zurueck.
  window.addEventListener('DOMContentLoaded', () => {
    if (!SW.Visual || !SW.Visual.isThree()) return;
    V.ensure().catch(() => {
      if (SW.Visual.isThree()) SW.Visual.set('pixel');
      if (SW.UI && SW.UI.banner) SW.UI.banner(SW.t('visual_3d_fail'));
    });
  });
})();
