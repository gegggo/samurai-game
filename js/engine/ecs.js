'use strict';
// ECS-Grundlage (Phase 6, noch keine Migration): Entities, Komponenten und Systeme.
// Spieler, NPCs und Gegner bleiben in ihren vorhandenen Modulen. Diese Datei ist die
// gemeinsame Ablage fuer neue Objekte; sie veraendert kein bestehendes Verhalten.
(function () {
  const E = { version: '0.1.0', next: 1, ents: new Map(), systems: [] };

  E.create = function (init) {
    const id = E.next++;
    const e = { id: id, comps: new Map(), alive: true };
    E.ents.set(id, e);
    if (init && typeof init === 'object') Object.keys(init).forEach(k => e.comps.set(k, init[k]));
    return id;
  };
  E.add = function (id, name, data) {
    const e = E.ents.get(id);
    if (!e || !e.alive || !name) return false;
    e.comps.set(String(name), data === undefined ? true : data);
    return true;
  };
  E.remove = function (id, name) {
    const e = E.ents.get(id);
    return !!(e && e.alive && e.comps.delete(String(name)));
  };
  E.get = function (id, name) {
    const e = E.ents.get(id);
    return e && e.alive ? e.comps.get(String(name)) : undefined;
  };
  E.has = function (id, name) {
    const e = E.ents.get(id);
    return !!(e && e.alive && e.comps.has(String(name)));
  };
  E.destroy = function (id) {
    const e = E.ents.get(id);
    if (!e || !e.alive) return false;
    e.alive = false; E.ents.delete(id);
    return true;
  };
  E.query = function () {
    const names = Array.prototype.slice.call(arguments).map(String);
    const out = [];
    E.ents.forEach(e => {
      if (!e.alive) return;
      for (let i = 0; i < names.length; i++) if (!e.comps.has(names[i])) return;
      out.push(e.id);
    });
    return out;
  };
  E.system = function (name, fn) {
    if (!name || typeof fn !== 'function') return false;
    const old = E.systems.find(s => s.name === String(name));
    if (old) old.fn = fn; else E.systems.push({ name: String(name), fn: fn });
    return true;
  };
  E.update = function (dt, now) {
    for (let i = 0; i < E.systems.length; i++) {
      try { E.systems[i].fn(dt || 0, now || 0); } catch (e) { if (SW.Engine) SW.Engine.error('ecs:' + E.systems[i].name, e); }
    }
    return true;
  };
  E.stats = function () {
    return { entities: E.ents.size, systems: E.systems.map(s => s.name), next: E.next };
  };
  E.clear = function () { E.ents.clear(); E.systems.length = 0; E.next = 1; };

  SW.ECS = E;
})();
