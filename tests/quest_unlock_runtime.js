'use strict';
// Node-Harness (0.99.62, Phase 11): Quest-Freischaltung ueber Gespraeche, Regionen,
// Ereignisse und Voraussetzungen; versteckte Quests; alte Spielstaende bleiben erhalten.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('PASS ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + ': ' + (e && e.message ? e.message : e)); }
}
function ok(v, msg) { if (!v) throw new Error(msg || 'not true'); }

const quests = [
  { id: 'q1', giver: 'n_a', obj: { type: 'have', item: 'wood', n: 1 }, ed: 'lite', tier: 1, rew: { coins: 10 } },
  { id: 'q2', giver: 'n_a', obj: { type: 'have', item: 'wood', n: 2 }, req: { done: 'q1' }, ed: 'lite', tier: 1, rew: { coins: 20 } },
  { id: 'q3', giver: 'n_b', obj: { type: 'have', item: 'herb', n: 1 }, ed: 'lite', tier: 1, rew: { coins: 5 } },
  { id: 'q4', giver: 'n_c', obj: { type: 'have', item: 'iron', n: 1 }, ed: 'lite', tier: 1, rew: { coins: 5 }, hidden: true },
  { id: 'q5', giver: 'n_d', obj: { type: 'have', item: 'rice', n: 1 }, ed: 'lite', tier: 1, rew: { coins: 5 }, unlock: { region: 5 } },
  { id: 'q6', giver: 'n_e', obj: { type: 'have', item: 'rice', n: 2 }, ed: 'lite', tier: 1, rew: { coins: 5 }, unlock: { event: 'merchant' } }
];
const SW = {
  Data: { quests: quests }, TEXT: { en: {}, de: {} }, lang: 'en',
  t: k => k, Karma: { v: 0 }, Shop: { npcs: [] }, Combat: { spot: () => null },
  Inv: { bag: {} }, Save: { touch() {} }, UI: { seen: new Set() },
  Menus: { h: { el: () => ({ appendChild() {}, onclick: null }), add(a, b) { return b || a; }, btn: () => ({}) } }
};
const sandbox = {
  console, Math, JSON, Set, Map, Object, Array, Number, String, Boolean, Error,
  parseInt, parseFloat, isFinite, isNaN, setTimeout, clearTimeout, document: {}, window: {}
};
sandbox.window.SW = SW; sandbox.SW = SW; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/quests.js'), 'utf8'), sandbox, { filename: 'js/quests.js' });
const Q = SW.Quests;
const q = id => quests.find(x => x.id === id);

check('Neue Quests sind ohne Gespraech nicht sichtbar, aber weiter annehmbar', () => {
  ok(Q.visible(q('q1')) === false, 'q1 sichtbar vor Gespraech');
  ok(Q.mark('n_a') === 0, 'Marker vor Freischaltung');
  ok(Q.status('q1') === 'avail', 'Status muss avail bleiben');
});
check('Gespraech mit dem Geber schaltet dessen Quests frei', () => {
  ok(Q.talk('n_a') === true, 'talk ohne Wirkung');
  ok(Q.visible(q('q1')) === true, 'q1 nach Gespraech nicht sichtbar');
  ok(Q.visible(q('q2')) === false, 'q2 Voraussetzung nicht erfuellt, darf noch nicht erscheinen');
  ok(Q.mark('n_a') === 1, 'Marker fehlt nach Freischaltung');
  ok(Q.visible(q('q3')) === false, 'fremde Quest sichtbar');
});
check('Voraussetzung schaltet Folgequest frei', () => {
  Q.st.q1 = 'done';
  ok(Q.visible(q('q2')) === true, 'q2 nach q1 nicht sichtbar');
});
check('Region schaltet Quest mit unlock.region frei', () => {
  ok(Q.visible(q('q5')) === false, 'q5 vor Regionsbesuch sichtbar');
  SW.UI.seen.add(5);
  ok(Q.visible(q('q5')) === true, 'q5 nach Regionsbesuch nicht sichtbar');
});
check('Ereignis schaltet Quest mit unlock.event frei', () => {
  ok(Q.visible(q('q6')) === false, 'q6 vor Ereignis sichtbar');
  Q.noteEvent('merchant');
  ok(Q.visible(q('q6')) === true, 'q6 nach Ereignis nicht sichtbar');
});
check('Versteckte Quest erscheint nicht in der normalen Liste', () => {
  Q.talk('n_c');
  ok(Q.visible(q('q4')) === false, 'versteckte Quest sichtbar');
  Q.st.q4 = 'active';
  ok(Q.visible(q('q4')) === false, 'versteckte Quest aktiv sichtbar');
  Q.st.q4 = 'done';
  ok(Q.visible(q('q4')) === true, 'erledigte versteckte Quest fehlt');
});
check('Speichern und Laden erhaelt die Freischaltung', () => {
  const d = Q.dump();
  Q.seen = {}; Q.ev = {}; Q.st = {}; Q.legacy = false;
  ok(Q.visible(q('q1')) === false, 'Reset wirkungslos');
  Q.load(JSON.parse(JSON.stringify(d)));
  ok(Q.visible(q('q1')) === true, 'Gespraech nach Laden verloren');
  ok(Q.visible(q('q6')) === true, 'Ereignis nach Laden verloren');
  const d2 = Q.dump();
  ok(d2.seen && d2.seen.n_a === 1 && d2.ev && d2.ev.merchant === 1, 'dump enthaelt seen/ev nicht');
});
check('Alter Spielstand ohne seen-Feld bleibt voll freigeschaltet', () => {
  Q.load({ st: { q1: 'done' }, ch: {} });
  ok(Q.visible(q('q3')) === true, 'alte Quests nach Migration nicht sichtbar');
  const d = Q.dump();
  Q.load(JSON.parse(JSON.stringify(d)));
  ok(Q.visible(q('q3')) === true, 'Alt-Freischaltung nach erneutem Laden verloren');
});
check('Neuer Spielstand mit leerem seen startet wieder gesperrt', () => {
  Q.st = {}; Q.ch = {}; Q.legacy = false;
  Q.load({ st: {}, ch: {}, seen: {}, ev: {}, legacy: false });
  ok(Q.visible(q('q1')) === false && Q.visible(q('q3')) === false, 'leerer neuer Stand schaltet frei');
});

console.log(pass + '/' + (pass + fail) + ' gruen');
process.exit(fail ? 1 : 0);
