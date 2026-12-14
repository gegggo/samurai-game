'use strict';
// PR 2 (0.99.38): Charakter-Persistenz mit echten NPC-Daten.
// Prueft SW.Characters: dump, load, ungueltige Punkte, altes Format.
// Die NPC-Liste kommt aus data/world.json; nur die Weltkollision ist ein Stub,
// weil das Modul ohne 3D/2D-Renderer laeuft.
// Aufruf: node tests/characters_persist.js
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const world = JSON.parse(read('data/world.json'));

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('ok  ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); }
}
const near = (a, b) => Math.abs(a - b) < 1e-9;

const ctx = { console: console, Math: Math, JSON: JSON, isFinite: isFinite, window: {}, localStorage: { getItem: () => null } };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(read('js/config.js'), ctx, { filename: 'js/config.js' });
const SW = ctx.SW;

// Echte NPC-Liste, wie sie SW.Shop beim Start baut (Position, Rolle, ID).
SW.Shop = { npcs: world.npcs.map(n => ({ id: n.id, role: n.role, x: n.x, y: n.y, hx: n.x, hy: n.y, in: false, mode: 'out', path: null })) };
// Volle Standortpruefung wie im Spiel: Wasser/Objekte/Hauskoerper und Moebel.
SW.Shop.spotOk = (x, y) => !((x === 999 && y === 999) || (x === 777 && y === 777));
SW.Shop.roomFree = (s, x, y) => !(x > s.x + 1 && x < s.x + 2 && y > s.y + 1 && y < s.y + 2);
SW.World = { solidAt: (x, y) => x === 999 && y === 999 };
vm.runInContext(read('js/characters.js'), ctx, { filename: 'js/characters.js' });
const C = SW.Characters;
const N = SW.Shop.npcs;
const first = N[0];

ok('Modul vorhanden', !!C && typeof C.dump === 'function' && typeof C.load === 'function');

// ---- dump -----------------------------------------------------------------
const d0 = C.dump();
ok('dump: Format v1', d0 && d0.v === 1 && Array.isArray(d0.npc));
ok('dump: alle NPCs', d0.npc.length === world.npcs.length, [d0.npc.length, world.npcs.length]);
ok('dump: Felder endlich', d0.npc.every(e => typeof e.id === 'string' && isFinite(e.x) && isFinite(e.y) && (e.in === 0 || e.in === 1)));
ok('dump: klein', JSON.stringify(d0).length < 20000, JSON.stringify(d0).length);

// ---- Rundlauf -------------------------------------------------------------
const ox = first.x, oy = first.y;
first.x = ox + 2.25; first.y = oy - 1.5;
const d1 = JSON.parse(JSON.stringify(C.dump()));
first.x = ox; first.y = oy;
const used = C.load(d1);
ok('load: Treffer', used === true);
ok('load: Position wieder da', near(first.x, ox + 2.25) && near(first.y, oy - 1.5), [first.x, first.y]);
ok('load: Modus draussen', first.in === false && first.mode === 'out' && first.path === null);

// ---- Altes/leeres Format -------------------------------------------------
const before = { x: first.x, y: first.y };
ok('alt: null', C.load(null) === false);
ok('alt: undefined', C.load(undefined) === false);
ok('alt: leer', C.load({}) === false);
ok('alt: falscher Typ', C.load({ npc: 'x' }) === false);
ok('alt: unbekannte ID', C.load({ npc: [{ id: 'nope', x: 5, y: 5 }] }) === false);
ok('alt: keine Aenderung', near(first.x, before.x) && near(first.y, before.y));

// ---- Ungueltige Punkte ----------------------------------------------------
ok('ungueltig: NaN', C.load({ npc: [{ id: first.id, x: NaN, y: 5 }] }) === false);
ok('ungueltig: ausserhalb', C.load({ npc: [{ id: first.id, x: -5, y: 5 }] }) === false);
ok('ungueltig: fest', C.load({ npc: [{ id: first.id, x: 999, y: 999 }] }) === false);
ok('ungueltig: Wasser/Objekt', C.load({ npc: [{ id: first.id, x: 777, y: 777 }] }) === false);
ok('ungueltig: drinnen ohne Haus', C.load({ npc: [{ id: first.id, x: before.x, y: before.y, in: 1 }] }) === false);
ok('ungueltig: Position bleibt', near(first.x, before.x) && near(first.y, before.y));

// ---- Drinnen mit Haus -----------------------------------------------------
first.home = { s: { x: before.x - 2, y: before.y - 2, w: 4, h: 4 }, inside: { x: before.x, y: before.y }, outside: { x: before.x, y: before.y } };
ok('drinnen: Haus angenommen', C.load({ npc: [{ id: first.id, x: before.x + .5, y: before.y + .5, in: 1 }] }) === true);
ok('drinnen: Modus', first.in === true && first.mode === 'in' && first.path === null);
ok('drinnen: ausserhalb des Hauses abgelehnt', C.load({ npc: [{ id: first.id, x: before.x + 9, y: before.y + 9, in: 1 }] }) === false);
ok('drinnen: Moebel abgelehnt', C.load({ npc: [{ id: first.id, x: before.x - .5, y: before.y - .5, in: 1 }] }) === false);

// ---- Robustheit -----------------------------------------------------------
let threw = false;
try { C.load({ npc: [null, 3, { id: 7 }, { id: first.id, x: 'a' }, { id: first.id, x: 1e9, y: 1e9 }] }); } catch (e) { threw = true; }
ok('kaputter Stand wirft nicht', threw === false);

console.log('\n' + pass + ' ok, ' + fail + ' fehlgeschlagen');
if (fail) process.exit(1);
