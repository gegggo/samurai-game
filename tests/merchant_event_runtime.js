'use strict';
// Node-Harness (0.99.62, Phase 8): Der Haendler auf der Strasse ist ein echter NPC.
// Hinweis nur mit NPC, Spawn am Ereignisort, Entfernen beim Aufloesen, Laden stellt ihn wieder her.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('PASS ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + ': ' + (e && e.message ? e.message : e)); }
}
function ok(v, msg) { if (!v) throw new Error(msg || 'not true'); }

const evFile = JSON.parse(fs.readFileSync(path.join(root, 'data/events.json'), 'utf8'));
const T = { SEA: 0, DEEP: 1, WATER: 2, LAVA: 3, SAND: 4, PATH: 5, BRIDGE: 6, ROCK: 7, WALL: 8, GRASS: 9 };
const banners = [], noted = [];
const SW = {
  Data: { events: evFile.events }, TEXT: { en: {}, de: {} }, lang: 'en', t: k => k,
  Time: { day: 1, h: 12 }, World: { T: T, t: () => T.GRASS, o: () => 0, solid: () => false, regionAt: () => 0 },
  Shop: { npcs: [] }, UI: { banner: t => banners.push(t) },
  Quests: { noteEvent: id => { noted.push(id); return true; } }
};
const sandbox = {
  console, Math, JSON, Set, Map, Object, Array, Number, String, Boolean, Error,
  parseInt, parseFloat, isFinite, isNaN, setTimeout, clearTimeout, document: {}, window: {}
};
sandbox.window.SW = SW; sandbox.SW = SW; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/events.js'), 'utf8'), sandbox, { filename: 'js/events.js' });
const E = SW.Events;

check('Haendler-Ereignis setzt echten NPC am Ereignisort und zeigt Hinweis', () => {
  const c = E.trigger('merchant', 50, 50);
  ok(c && c.kind === 'merchant_travel', 'Ereignis fehlt');
  const m = SW.Shop.npcs.find(n => n.id === 'ev_merchant');
  ok(!!m, 'kein Haendler-NPC');
  ok(m.role === 'general' && m.x === c.x && m.y === c.y && m.ev === true, 'NPC nicht am Ereignisort');
  ok(banners.length === 1, 'kein Hinweis');
  ok(noted.indexOf('merchant') >= 0, 'Ereignis nicht fuer Quests notiert');
});
check('Aufloesen entfernt den Ereignis-NPC', () => {
  const id = E.active().id;
  const r = E.resolve(id);
  ok(r.ok && !E.active(), 'Ereignis nicht aufgeloest');
  ok(!SW.Shop.npcs.some(n => n.id === 'ev_merchant'), 'NPC blieb stehen');
});
check('Laden stellt den Haendler wieder her', () => {
  SW.Time.day = 2; E.timer = 0;
  const c = E.trigger('merchant', 70, 70);
  ok(c, 'zweites Ereignis fehlt');
  const d = E.dump();
  E.reset();
  ok(!SW.Shop.npcs.some(n => n.id === 'ev_merchant'), 'reset liess NPC stehen');
  ok(E.load(JSON.parse(JSON.stringify(d))), 'load fehlgeschlagen');
  const m = SW.Shop.npcs.find(n => n.id === 'ev_merchant');
  ok(m && m.x === c.x && m.y === c.y, 'NPC nach Laden nicht am Ort');
  E.resolve(E.active().id);
});
check('Ohne NPC-Liste erscheint kein Haendler-Hinweis', () => {
  const saved = SW.Shop; SW.Shop = null; SW.Time.day = 3;
  const before = banners.length;
  const r = E.trigger('merchant', 80, 80);
  ok(r === null && !E.active(), 'Ereignis ohne NPC-Liste gestartet');
  ok(banners.length === before, 'Hinweis ohne NPC');
  SW.Shop = saved;
});

console.log(pass + '/' + (pass + fail) + ' gruen');
process.exit(fail ? 1 : 0);
