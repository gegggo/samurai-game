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
  const FILES = ['vendor/three.min.js', 'js/placeholders.js', 'js/perf-overlay.js', 'js/glb3d.js', 'js/assets3d.js', 'js/rig3d.js', 'js/rigvariants.js', 'js/animals3d.js', 'js/models.js', 'js/lod3d.js',
    'js/collide3d.js', 'js/glbcollide3d.js', 'js/scene.js', 'js/world3d.js', 'js/fx3d.js', 'js/nav3d.js', 'js/phys3d.js', 'js/particles3d.js']; // 0.98.0: placeholders.js nur noch Rueckfall fuer die Boss-Figur (scene.js nimmt SW.Models.figure)
  let pending = null, ready = false;

  // Nach dem Laden pruefen: eine Datei kann ohne Fehler ankommen und trotzdem
  // ihr Modul nicht anlegen. Dann ist 3D nicht bereit und der Stil faellt zurueck.
  const NEED = [['World3D', 'show'], ['World3D', 'dispose'], ['Models', 'prop'], ['Collide3D', 'addBox'], ['Assets3D', 'preloadGLB']];
  function missingModules() {
    const bad = [];
    if (!V.init) bad.push('View3D.init');
    NEED.forEach(n => {
      const m = SW[n[0]];
      if (!m || typeof m[n[1]] !== 'function') bad.push(n[0] + '.' + n[1]);
    });
    return bad;
  }
  V.modules = function () {
    return { missing: missingModules(), required: NEED.map(n => n[0] + '.' + n[1]) };
  };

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
    if (!webgl()) { V.error = 'nogl'; if (SW.Perf) SW.Perf.mark('three:fail'); return Promise.reject('nogl'); }
    if (SW.Perf) SW.Perf.mark('three:start');
    pending = FILES.reduce((q, f) => q.then(() => script(BASE + f + Q)), Promise.resolve())
      .then(() => {
        // 0.99.8: eigene GLB-Modelle vor dem ersten Weltaufbau holen. Zeitlimit in
        // preloadGLB; fehlt eine Datei, bleibt das prozedurale Modell.
        if (SW.Assets3D && SW.Assets3D.preloadGLB) return SW.Assets3D.preloadGLB({ ms: 9000 });
      })
      .then(() => {
        // Animations-Pilot: geriggte Figuren vor dem Weltaufbau holen. Fehler und
        // Zeitlimit sind erlaubt, dann bleibt die prozedurale Figur.
        if (SW.Rig3D && SW.Rig3D.preload) return SW.Rig3D.preload({ ms: 6000 });
      })
      .then(() => {
        // Welt stand schon, als die Rigs kamen: Spielerfigur einmal ersetzen.
        if (SW.World3D && SW.World3D.upgradePlayer) SW.World3D.upgradePlayer();
      })
      .then(() => {
        const missing = missingModules();
        if (missing.length) throw 'module:' + missing.join(',');
        V.init(); ready = true; pending = null; V.error = null;
        if (SW.Perf) SW.Perf.mark('three:ready');
        return V;
      })
      .catch(err => { V.error = err; pending = null; if (SW.Perf) SW.Perf.mark('three:fail'); throw err; });
    return pending;
  };

  // Gespeicherter Stil '3d' auf einem Geraet ohne WebGL oder mit fehlender Datei: still auf Pixel zurueck.
  window.addEventListener('DOMContentLoaded', () => {
    if (!SW.Visual || !SW.Visual.isThree()) return;
    V.ensure().catch(() => {
      if (SW.Visual.isThree()) SW.Visual.set('pixel', { force: true });
      if (SW.UI && SW.UI.banner) SW.UI.banner(SW.t('visual_3d_fail'));
    });
  });
})();
