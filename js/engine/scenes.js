'use strict';
// Szenen-Zustand (Phase 3): Titel, Welt, Innenraum, Kampf und Arena an einer Stelle.
// Der Zustand ist nur Diagnose/Steuerung; Pause und Rendering bleiben bei ihren Systemen.
(function () {
  const S = { version: '0.1.0', name: 'boot', data: null, at: 0, history: [] };
  let listeners = [];

  S.set = function (name, data) {
    const n = String(name || '');
    if (!n) return false;
    if (n === S.name) { S.data = data === undefined ? S.data : data; return false; }
    S.name = n; S.data = data === undefined ? null : data; S.at = Date.now();
    S.history.push({ name: n, at: S.at });
    if (S.history.length > 20) S.history.shift();
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](n, S.data); } catch (e) { if (SW.Engine) SW.Engine.error('scene-listener', e); }
    }
    return true;
  };
  S.current = function () { return { name: S.name, data: S.data, at: S.at }; };
  S.is = function (name) { return S.name === String(name); };
  S.onChange = function (fn) { if (typeof fn === 'function') listeners.push(fn); return fn; };
  S.offChange = function (fn) { listeners = listeners.filter(x => x !== fn); };
  S.stats = function () { return { name: S.name, data: S.data, history: S.history.slice(-5) }; };
  SW.Scenes = S;
})();
