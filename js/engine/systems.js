'use strict';
// Systemregister (Phase 2). Die Reihenfolge ist die Update-Reihenfolge.
// Jeder Aufruf ist einzeln abgesichert; ein Fehler stoppt nicht die Schleife.
(function () {
  const E = SW.Engine;
  E.systems = E.systems || [];

  E.register = function (name, system, order) {
    if (!name || !system) return null;
    const old = E.systems.find(s => s.name === name);
    if (old) {
      old.system = system;
      old.order = Number(order) || 0;
      old.enabled = true;
      E.systems.sort((a, b) => a.order - b.order);
      return old;
    }
    const entry = { name: String(name), system: system, order: Number(order) || 0, enabled: true };
    E.systems.push(entry);
    E.systems.sort((a, b) => a.order - b.order);
    return entry;
  };

  E.unregister = function (name) {
    const i = E.systems.findIndex(s => s.name === name);
    if (i < 0) return false;
    E.systems.splice(i, 1);
    return true;
  };

  E.get = function (name) {
    const s = E.systems.find(x => x.name === name);
    if (s) return s.system;
    return SW[name] || null;
  };

  E.enable = function (name, on) {
    const s = E.systems.find(x => x.name === name);
    if (!s) return false;
    s.enabled = on !== false;
    return true;
  };

  E.list = function () {
    return E.systems.map(s => ({ name: s.name, order: s.order, enabled: s.enabled }));
  };

  E.update = function (dt, now, time) {
    for (let i = 0; i < E.systems.length; i++) {
      const s = E.systems[i];
      if (!s.enabled || !s.system || typeof s.system.update !== 'function') continue;
      try {
        s.system.update(dt, now, time);
      } catch (e) {
        E.error('system:' + s.name, e);
      }
    }
  };

  E.render = function (ctx, w, h, time) {
    for (let i = 0; i < E.systems.length; i++) {
      const s = E.systems[i];
      if (!s.enabled || !s.system || typeof s.system.render !== 'function') continue;
      try {
        s.system.render(ctx, w, h, time);
      } catch (e) {
        E.error('render:' + s.name, e);
      }
    }
  };

  // Alle registrierten Systeme freigeben. Wird beim Verlassen der Seite oder
  // in Tests benutzt; der normale Stilwechsel ruft E.dispose('World3D').
  E.disposeAll = function () {
    for (let i = E.systems.length - 1; i >= 0; i--) {
      const s = E.systems[i];
      if (s.system && typeof s.system.dispose === 'function') {
        try { s.system.dispose(); } catch (e) { E.error('dispose:' + s.name, e); }
      }
    }
    return true;
  };
})();
