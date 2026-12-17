'use strict';
// Node-Harness (0.99.63, Phase 4): Sprung auf Baumast und Fels, Stehen dort, Fallen,
// und Stamm/Fels blockieren weiter, solange man am Boden laeuft.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('PASS ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + ': ' + (e && e.message ? e.message : e)); }
}
function ok(v, msg) { if (!v) throw new Error(msg || 'not true'); }

let treeX = 10, treeY = 10, boulderX = 20, boulderY = 10, ground = 0;
const SW = {
  World: {
    spawn: { x: 1, y: 1 },
    O: { TREE: 1, BAMBOO: 2, BOULDER: 3 },
    o: (x, y) => (x === treeX && y === treeY) ? 1 : (x === boulderX && y === boulderY) ? 3 : 0,
    // Stamm bzw. Fels blockieren die ganze Kachel am Boden; auf der Platte nicht.
    solidAt: (x, y) => {
      const tx = Math.floor(x), ty = Math.floor(y);
      return (tx === treeX && ty === treeY) || (tx === boulderX && ty === boulderY);
    },
    trackRooms() {}
  },
  Input: { sprint: false },
  World3D: { active: () => true, heightAt: () => ground },
  CFG: { SPEED: 5 },
  SCALE: { platforms: { branch: 2.15, boulder: 1.0, radius: .62 } }
};
const sandbox = {
  console, Math, JSON, Set, Map, Object, Array, Number, String, Boolean, Error,
  parseInt, parseFloat, isFinite, isNaN, setTimeout, clearTimeout,
  document: { getElementById: () => null }, localStorage: { getItem: () => null, setItem() {} },
  window: { addEventListener() {} }
};
sandbox.window.SW = SW; sandbox.SW = SW; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/player.js'), 'utf8'), sandbox, { filename: 'js/player.js' });
const p = SW.Player;
ok(p && p.update && p.jump, 'SW.Player geladen');

function place(x, y) {
  p.x = x; p.y = y; p.z = ground; p.vz = 0; p.hopY = 0; p.hopV = 0; p.jumps = 0; p.jumpT = 0;
  p.stamina = 100; p.sprintLocked = false; p.climbing = false; p.hopY = 0;
}
function run(n, dt, v) { for (let i = 0; i < n; i++) p.update(dt, v); }
function jumpOnto(tx, ty) {
  p.jump();
  for (let i = 0; i < 30 && p.y < ty - .02; i++) p.update(.05, { x: Math.sign(tx - p.x), y: Math.sign(ty - p.y) });
  for (let i = 0; i < 30; i++) p.update(.05, { x: 0, y: 0 });
}

check('Baumstamm blockiert am Boden', () => {
  ground = 0; place(10.5, 9.2);
  run(25, .05, { x: 0, y: 1 });
  ok(p.y < 9.75 && p.z < .1, 'durch Stamm gelaufen: y=' + p.y + ' z=' + p.z);
});

check('Sprung auf den Baumast: landen und oben stehen', () => {
  ground = 0; place(10.5, 9.4); jumpOnto(10.5, 10.5); // reinspringen und landen
  ok(p.x === 10.5 && Math.abs(p.y - 10.5) < .6, 'nicht auf dem Baum gelandet: ' + p.x + ',' + p.y);
  ok(Math.abs(p.z - 2.15) < .12, 'nicht auf Asthoehe: z=' + p.z);
  // Auf dem Ast stehen bleiben (auch wenn der Stamm darunter liegt).
  run(10, .05, { x: 0, y: 0 });
  ok(Math.abs(p.z - 2.15) < .12, 'von Ast gefallen: z=' + p.z);
});

check('Vom Ast laufen: seitlich weg und fallen', () => {
  ground = 0; place(10.5, 10.5); p.z = 2.15;
  run(25, .05, { x: 1, y: 0 });
  ok(p.x > 11.2, 'nicht vom Ast gelaufen: x=' + p.x);
  ok(p.z < .05, 'nicht auf den Boden gefallen: z=' + p.z);
});

check('Sprung auf Fels (niedrige Platte) und stehen', () => {
  ground = 0; place(20.5, 9.4); jumpOnto(20.5, 10.5);
  ok(Math.abs(p.y - 10.5) < .6 && Math.abs(p.z - 1.0) < .15, 'nicht auf Fels: y=' + p.y + ' z=' + p.z);
});

check('Hang + Ast: Bodenhoehe kommt aus dem Gelaende', () => {
  ground = 3.4; place(10.5, 9.4); jumpOnto(10.5, 10.5);
  ok(Math.abs(p.z - (3.4 + 2.15)) < .35, 'Ast nicht mit Gelaende: z=' + p.z);
  ground = 0;
});

console.log(pass + '/' + (pass + fail) + ' gruen');
process.exit(fail ? 1 : 0);
