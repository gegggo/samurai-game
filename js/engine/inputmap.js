'use strict';
// Eingabe-Zuordnung (Phase 4): Namen fuer Aktionen, Tasten kommen aus SW.Input.
// Das vorhandene Touch-/Tastatur-System bleibt die einzige Quelle der Bewegung.
(function () {
  const M = { version: '0.1.0' };
  const MAP = {
    up: ['w', 'ArrowUp'], down: ['s', 'ArrowDown'], left: ['a', 'ArrowLeft'], right: ['d', 'ArrowRight'],
    sprint: ['Shift'], climb: ['c'], jump: ['f'], attack: [' '], block: ['q'], dodge: ['e']
  };

  M.bind = function (action, keys) {
    if (!action) return false;
    MAP[String(action)] = (Array.isArray(keys) ? keys : [keys]).map(String);
    return true;
  };
  M.keys = function (action) { return (MAP[String(action)] || []).slice(); };
  M.actions = function () { return Object.keys(MAP); };
  M.down = function (action) {
    const list = MAP[String(action)] || [];
    for (let i = 0; i < list.length; i++) {
      if (SW.Input && SW.Input.keyDown && SW.Input.keyDown(list[i])) return true;
    }
    return false;
  };
  M.vec = function () { return SW.Input && SW.Input.vec ? SW.Input.vec : { x: 0, y: 0 }; };
  M.jump = function () { return !!(SW.Player && SW.Player.jump && SW.Player.jump()); };
  M.snapshot = function () {
    const out = {};
    M.actions().forEach(a => { out[a] = M.down(a); });
    return { down: out, vec: M.vec(), sprint: !!(SW.Input && SW.Input.sprint) };
  };

  SW.InputMap = M;
})();
