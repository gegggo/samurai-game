'use strict';
// Grafikstil-Schalter (Phase 0.61): 'pixel' = 16-Bit-Pixel-Art (Standard), 'lite' = bisheriger Renderer, '3d' = WebGL-Prototyp (3d/).
// render.js, combat.js und daynight.js fragen nur SW.Visual.isPixel() und SW.Visual.renderScale ab.
// '3d' zeichnet die offene Welt wie 'lite'; die Boss-Arena bekommt spaeter die WebGL-Ansicht aus 3d/.
// 0.99.59: Ein Wechsel hat einen zentralen Zustand. Waehrend des Wechsels sind
// weitere Wechsel gesperrt; Loader und Menue fragen diesen Zustand ab.
SW.Visual = (function () {
  const KEY = 'sw_visual', MODES = ['pixel', 'lite', '3d'];
  const V = { mode: 'pixel', renderScale: 2, listeners: [], switching: false, target: null, error: null, generation: 0, switchStartedAt: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && MODES.indexOf(s.mode) >= 0) V.mode = s.mode;
  } catch (e) { /* Einstellung optional, Standard bleibt Pixel */ }
  V.isPixel = () => V.mode === 'pixel';
  V.isThree = () => V.mode === '3d';
  V.isSwitching = () => V.switching;
  V.onChange = fn => { if (typeof fn === 'function') V.listeners.push(fn); };
  V.state = () => ({
    mode: V.mode, switching: V.switching, target: V.target,
    error: V.error, generation: V.generation, switchStartedAt: V.switchStartedAt
  });
  function notify() {
    const st = V.state();
    V.listeners.forEach(fn => { try { fn(V.mode, st); } catch (e) { /* Listener darf Wechsel nicht stoppen */ } });
  }
  // Ein Wechsel beginnt genau einmal. Der Aufrufer muss endSwitch() in jedem
  // Fall ausfuehren (Erfolg oder Fehler), damit die Sperre nicht haengen bleibt.
  V.beginSwitch = function (mode) {
    if (V.switching || MODES.indexOf(mode) < 0 || mode === V.mode) return false;
    V.switching = true; V.target = mode; V.error = null;
    V.generation++; V.switchStartedAt = Date.now();
    notify();
    return true;
  };
  V.endSwitch = function (ok, err) {
    if (!V.switching) return false;
    V.switching = false; V.target = null;
    V.error = ok ? null : String(err || 'switch-failed');
    V.generation++;
    notify();
    return true;
  };
  // Direkter Moduswechsel (Boot, Rueckfall, Tests). Waehrend eines Wechsels nur
  // mit force; der Loader setzt den Modus bewusst selbst.
  V.set = function (mode, opts) {
    if (V.switching && !(opts && opts.force)) return false;
    if (MODES.indexOf(mode) < 0 || mode === V.mode) return false;
    V.mode = mode;
    try { localStorage.setItem(KEY, JSON.stringify({ mode })); } catch (e) { /* Speicher kann gesperrt sein */ }
    notify();
    return true;
  };
  return V;
})();
