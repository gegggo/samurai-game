'use strict';
// 3D-Bruecke zum zentralen Messmodus (0.99.18). Die Anzeige und alle Werte liegen
// in js/engine/performance.js, damit 2D und 3D dieselbe Messung nutzen. Diese Datei
// bleibt nur fuer die vorhandene API SW.View3D.perf und aeltere Tests.
(function () {
  const P = SW.Perf;
  const V = SW.View3D = SW.View3D || {};
  if (!P) return;
  V.perf = {
    sample: function () { /* Perf.frame misst das Bild bereits */ },
    show: function () { P.show(); },
    hide: function () { P.hide(); },
    toggle: function () { P.toggle(); },
    visible: function () { return P.visible(); },
    text: function () { return P.text(); }
  };
})();
