'use strict';
// Node-Harness (0.99.62, Phase 4): Automatisches Klettern ohne Knopf/Taste.
// Laedt echtes js/config.js und js/player.js; die 3D-Welt liefert nur eine Hoehenfunktion.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('PASS ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + ': ' + (e && e.message ? e.message : e)); }
}
function ok(v, msg) { if (!v) throw new Error(msg || 'not true'); }

const uiSrc = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8');
const plSrc = fs.readFileSync(path.join(root, 'js/player.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/main.css'), 'utf8');

let mode = 'steep';
const heightAt = (x, y) => mode === 'steep' ? (x >= 10.5 ? 1.2 : 0) : Math.max(0, (x - 10) * 0.4);
const SW = {
  World: { spawn: { x: 10, y: 10 }, solidAt: () => false, trackRooms() {} },
  Input: { sprint: false, climbHeld: false },
  World3D: { active: () => true, heightAt: heightAt },
  CFG: { SPEED: 5 }
};
const sandbox = {
  console, Math, JSON, Set, Map, Object, Array, Number, String, Boolean, Error,
  parseInt, parseFloat, isFinite, isNaN, setTimeout, clearTimeout,
  document: { getElementById: () => null },
  localStorage: { getItem: () => null, setItem() {} },
  window: { addEventListener() {} }
};
sandbox.window.SW = SW; sandbox.SW = SW; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(plSrc, sandbox, { filename: 'js/player.js' });
const p = SW.Player;
ok(p && p.update, 'SW.Player geladen');

function place(x, y) { p.x = x; p.y = y; p.z = null; p.vz = 0; p.hopY = 0; p.hopV = 0; p.jumps = 0; p.jumpT = 0; p.climbing = false; }

check('Steiler Hang startet automatisches Klettern ohne climbHeld', () => {
  mode = 'steep'; SW.Input.climbHeld = false; place(10, 10); p.stamina = 100;
  p.update(.1, { x: 1, y: 0 });
  ok(p.x > 10, 'nicht bewegt: ' + p.x);
  ok(p.climbing === true, 'nicht im Klettermodus');
  ok(p.stamina < 99 && p.stamina > 90, 'Ausdauerkosten fehlen: ' + p.stamina);
});
check('Klettern geht von der aktuellen Hangposition weiter', () => {
  mode = 'steep'; SW.Input.climbHeld = false; place(10.25, 10); p.stamina = 100;
  p.update(.1, { x: 1, y: 0 });
  ok(p.x > 10.25 && p.climbing === true, 'kein Weiterklettern: ' + p.x + ' ' + p.climbing);
});
check('Ohne Ausdauer stoppt das Klettern', () => {
  mode = 'steep'; place(10, 10); p.stamina = 0;
  p.update(.1, { x: 1, y: 0 });
  ok(Math.abs(p.x - 10) < 1e-9 && !p.climbing, 'bewegt trotz 0 Ausdauer: ' + p.x);
});
check('Kleiner Huegel (unter 0,5 Hoehe auf 0,7) loest kein Klettern aus', () => {
  mode = 'hill'; place(10, 10); p.stamina = 100;
  p.update(.1, { x: 1, y: 0 });
  ok(p.x > 10.1 && p.climbing === false, 'faelschlich Klettern: ' + p.x + ' ' + p.climbing);
  ok(p.stamina === 100, 'Ausdauer verbraucht: ' + p.stamina);
});
check('Kein Kletterknopf und keine Klettertaste im Code', () => {
  ok(!/world-climb/.test(uiSrc), 'ui.js enthaelt world-climb');
  ok(!/world-climb/.test(plSrc), 'player.js enthaelt world-climb');
  ok(!/world-climb/.test(html), 'index.html enthaelt world-climb');
  ok(!/world-climb/.test(css), 'main.css enthaelt world-climb');
  ok(!/climbHeld/.test(plSrc), 'player.js verlangt noch climbHeld');
  ok(/Ich klettere|Automatisches Klettern/.test(plSrc), 'Hinweis auf Auto-Klettern fehlt');
});

console.log(pass + '/' + (pass + fail) + ' gruen');
process.exit(fail ? 1 : 0);
