'use strict';
// Node-Harness fuer Phase 4: die neuen Gebaeude muessen in der echten Welt landen.
// Laedt Layout, Baukasten und Welt in einer VM. Kein Browser, kein Playwright.
// Aufruf: node tests/landmarks_runtime.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.dirname(__dirname);
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let ok = 0, bad = 0;
function check(name, cond, extra) {
  if (cond) { ok++; return true; }
  bad++; console.log('FAIL ' + name + (extra === undefined ? '' : ' -> ' + extra));
  return false;
}
const ctx = {
  console, Math, Date, JSON, Object, Array, Number, String, Boolean, isFinite, isNaN,
  parseInt, parseFloat, Float32Array, Uint8Array, setTimeout, clearTimeout,
  window: {}, document: { documentElement: {}, getElementById: () => null, createElement: () => ({ getContext: () => null }) },
  localStorage: { getItem() { return null; }, setItem() {} },
  addEventListener() {}, removeEventListener() {}, requestAnimationFrame() { return 0; }, cancelAnimationFrame() {},
  performance: { now: () => 0 }
};
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
const run = f => vm.runInContext(read(f), ctx, { filename: f });
const get = e => vm.runInContext(e, ctx);

const files = fs.readdirSync(path.join(ROOT, 'js')).filter(f => /^layout(-|\.js)/.test(f)).sort();
for (const f of ['js/config.js', ...files.map(f => 'js/' + f), '3d/js/buildings.js']) run(f);
// Der echte Lader legt buildings.json als Bereich SW.Data.buildings ab.
// Hier dieselbe Form setzen, damit die Welt nicht auf FALLBACK zurueckfaellt.
const data = JSON.parse(read('data/buildings.json'));
ctx.SW.Data = ctx.SW.Data || {}; ctx.SW.Data.buildings = data;
run('js/world.js');

const W = get('SW.World'), B = get('SW.Buildings');
const sites = B.sites();
// Boss-Hallen sind eigene 3D-Gebaeude; die Landmarkenpruefung zaehlt nur data/buildings.json.
const placed = W.S.filter(s => s.btype && !s.bossHall);

check('Daten: 40+ Standorte', data.sites.length >= 40, data.sites.length);
check('Daten: alle 14 Typen', new Set(data.sites.map(s => s.type)).size === 14, [...new Set(data.sites.map(s => s.type))].join(','));
check('Modul: sites() liefert Daten ohne Bundle', sites.length === data.sites.length, sites.length);
check('Modul: Standort-IDs bleiben erhalten', sites.every(s => typeof s.id === 'string' && s.id.length > 0), sites.filter(s => !s.id).length);
check('Welt: Landmarken tragen ihre Daten-ID', placed.length === 0 || placed.every(s => typeof s.landmark === 'string' && /^b\d+$/.test(s.landmark)), placed.filter(s => !s.landmark).length);
check('Welt: mindestens 20 Gebaeude platziert', placed.length >= 20, placed.length);
check('Welt: hoechstens 44 platziert', placed.length <= 44, placed.length);
check('Welt: alle mit Tuer und Innenraum', placed.every(s => s.door && Array.isArray(s.roomItems)), placed.filter(s => !s.door).length);
check('Welt: kein Gebaeude im Wasser/Fels', placed.every(s => W.t(s.x, s.y) !== W.T.WATER && W.t(s.x, s.y) !== W.T.SEA));
const byType = {};
for (const s of placed) byType[s.btype] = (byType[s.btype] || 0) + 1;
check('Welt: mindestens 8 verschiedene Typen platziert', Object.keys(byType).length >= 8, Object.keys(byType).length);
console.log('platziert:', placed.length, JSON.stringify(byType));
console.log((bad ? 'FAIL ' : 'PASS ') + ok + ' Checks, ' + bad + ' Fehler');
if (bad) process.exit(1);
