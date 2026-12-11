'use strict';
// 3D-Prototyp: laedt Three.js und die Ansicht nur, wenn der Grafikstil '3d' gewaehlt wird.
// Fehlt WebGL oder eine Datei, bleibt das Spiel im Pixel-Stil. Dieser Ordner ist optional.
(function () {
  const V = SW.View3D = SW.View3D || {};
  if (V.ensure) return;
  const SELF = document.currentScript && document.currentScript.src;
  const BASE = SELF ? SELF.replace(/[^/]*$/, '') : '3d/', Q = SELF ? new URL(SELF).search : '';
  // Kein ?v= mehr (0.98.0): der Service Worker benennt seinen Cache nach der Version in
  // js/config.js. Der Abfrageteil des eigenen Skript-Tags (Q) wird weiter angehaengt.
  // 0.99.0: assets3d.js vor models.js (zentrale Asset-Pipeline), collide3d.js vor world3d.js/player (Kollision).
  const FILES = ['vendor/three.min.js', 'js/placeholders.js', 'js/perf-overlay.js', 'js/glb3d.js', 'js/assets3d.js', 'js/models.js', 'js/lod3d.js',
    'js/collide3d.js', 'js/glbcollide3d.js', 'js/scene.js', 'js/world3d.js', 'js/fx3d.js', 'js/nav3d.js', 'js/phys3d.js', 'js/particles3d.js']; // 0.98.0: placeholders.js nur noch Rueckfall fuer die Boss-Figur (scene.js nimmt SW.Models.figure)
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
        // 0.99.8: eigene GLB-Modelle vor dem ersten Weltaufbau holen. Zeitlimit in
        // preloadGLB; fehlt eine Datei, bleibt das prozedurale Modell.
        if (SW.Assets3D && SW.Assets3D.preloadGLB) return SW.Assets3D.preloadGLB({ ms: 9000 });
      })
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
