'use strict';
// Zentraler Pausen-Stapel (Phase 2). Jede Oberflaeche nennt ihren Grund.
// Das Spiel laeuft erst, wenn kein Grund mehr offen ist. SW.paused bleibt
// als Getter/Setter fuer alten Code und fuer Tests erhalten.
(function () {
  const E = SW.Engine;
  const reasons = new Set();
  let listeners = [];

  function changed() {
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](E.isPaused(), E.pauseReasons()); } catch (e) { E.error('pause-listener', e); }
    }
  }

  E.pause = function (reason) {
    const r = String(reason || 'unknown');
    const before = reasons.size;
    reasons.add(r);
    if (reasons.size !== before) changed();
    return true;
  };

  E.resume = function (reason) {
    const r = String(reason || 'unknown');
    const had = reasons.delete(r);
    if (had) changed();
    return had;
  };

  // Nur fuer Tests/Notfall: alle Gruende loeschen. Nicht im normalen UI benutzen.
  E.clearPause = function () {
    if (!reasons.size) return false;
    reasons.clear();
    changed();
    return true;
  };

  E.isPaused = function () { return reasons.size > 0; };
  E.pauseReasons = function () { return Array.from(reasons); };
  E.onPause = function (fn) { if (typeof fn === 'function') listeners.push(fn); return fn; };
  E.offPause = function (fn) { listeners = listeners.filter(x => x !== fn); };

  // Kompatibilitaet: alter Code setzt SW.paused = true/false.
  // true  -> Grund 'legacy'
  // false -> nur 'legacy' entfernen, andere Gruende bleiben stehen.
  try {
    Object.defineProperty(SW, 'paused', {
      configurable: true,
      enumerable: true,
      get: function () { return E.isPaused(); },
      set: function (v) {
        if (v) E.pause('legacy');
        else E.resume('legacy');
      }
    });
  } catch (e) {
    E.error('pause-accessor', e);
  }
})();
