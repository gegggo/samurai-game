'use strict';
// Messung fuer den 3D-Prototyp (P4): FPS, mittlere und schlechteste Frame-Zeit, Draw-Calls,
// Dreiecke und JS-Heap. Nur Anzeige, keine Spiellogik. Die Box erscheint nur waehrend eines
// 3D-Arenakampfs und laesst sich per SW.View3D.perf.hide() abschalten.
(function () {
  const V = SW.View3D, P = V.perf = {};
  const WINDOW = 500; // Messfenster in ms
  let box = null, on = false, t0 = 0, n = 0, sum = 0, worst = 0, last = 0, calls = 0, tris = 0;

  function make() {
    box = document.createElement('div');
    box.id = 'perf3d';
    // oben rechts unter dem Menue-Knopf: unten links liegt der Bewegungs-Joystick,
    // oben links die Karte.
    box.style.cssText = 'position:fixed;right:8px;top:78px;z-index:6;pointer-events:none;' +
      'font:10px/1.3 ui-monospace,Menlo,monospace;color:#e8f4ff;background:rgba(8,10,14,.72);' +
      'border:1px solid rgba(160,200,255,.25);border-radius:4px;padding:4px 6px;white-space:pre;text-shadow:0 1px 2px #000';
    box.style.display = 'none';
    document.body.appendChild(box);
  }

  P.sample = function (dt, info) {
    if (!on) return;
    const now = performance.now();
    if (!t0) { t0 = last = now; return; }
    n++; sum += dt * 1000; worst = Math.max(worst, dt * 1000);
    if (info) { calls = info.calls || 0; tris = info.triangles || 0; }
    if (now - last < WINDOW) return;
    const fps = n / ((now - t0) / 1000), avg = sum / n;
    const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '–';
    const cv = V.canvas(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    box.textContent = 'FPS ' + Math.round(fps) + '  ' + avg.toFixed(1) + ' ms  max ' + worst.toFixed(0) + '\n' +
      'draw ' + calls + '  tri ' + (tris > 999 ? (tris / 1000).toFixed(1) + 'k' : tris) + '\n' +
      'heap ' + mem + '  ' + (cv ? cv.clientWidth + '×' + cv.clientHeight : '–') + ' @' + dpr.toFixed(1);
    t0 = last = now; n = 0; sum = 0; worst = 0;
  };

  P.show = function () {
    if (on) return;
    if (!box) make();
    box.style.display = 'block'; on = true; t0 = last = 0; n = 0; sum = 0; worst = 0;
  };
  P.hide = function () { on = false; if (box) box.style.display = 'none'; };
  P.toggle = function () { if (on) P.hide(); else P.show(); };
  P.visible = function () { return on; };
  P.text = function () { return box ? box.textContent : ''; };
})();
