'use strict';
// Node-Harness (0.99.63, Phase 5): fuenfter Dungeon Cloudsteppe, Daten, Loesbarkeit,
// Thema und Architektur in der begehbaren Dungeon-Welt.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const dungeons = read('data/dungeons.json'), bosses = read('data/bosses.json');
const combat = read('data/combat.json'), items = read('data/items.json');
let pass = 0, fail = 0;
const errs = [];
function ok(c, m) { if (c) pass++; else { fail++; errs.push(m); } }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), m + ' (erwartet ' + JSON.stringify(b) + ', war ' + JSON.stringify(a) + ')'); }

const def = dungeons.dungeons.find(d => d.id === 'skybound_sanctum');
ok(!!def, 'Cloudsteppe-Dungeon skybound_sanctum vorhanden');
eq(def.region, 23, 'Region Cloudsteppe (23)');
eq(def.entry.poi, 'cloudspire', 'Eingang am Cloudspire');
ok(combat.arenas[def.entry.arena || 'clearing'] !== undefined, 'Arena vorhanden');
const bossIds = new Set(bosses.bosses.map(b => b.id));
ok(bossIds.has(def.rooms[def.rooms.length - 1].boss), 'Boss existiert');
const itemIds = new Set(items.items.map(i => i.id));
ok(itemIds.has(def.reward.item), 'Belohnung existiert');
ok(def.rooms.length >= 6, 'mindestens 6 Raeume');
eq(def.rooms[0].type, 'entrance', 'Eingang zuerst');
eq(def.rooms[def.rooms.length - 1].type, 'boss', 'Boss zuletzt');
ok(def.rooms.filter(r => r.type === 'puzzle').length >= 2, 'mindestens 2 Raetsel');
ok(def.rooms.filter(r => r.type === 'combat').length >= 1, 'Kampfraum');
ok(def.rooms.some(r => r.type === 'secret' || r.type === 'reward'), 'Geheim-/Schatzraum');
ok(def.rooms.some(r => r.puzzle && r.puzzle.kind === 'combo'), 'Kombinationsraetsel');
ok(def.rooms.some(r => r.w >= 11 && r.h >= 9), 'grosser Bossraum');
for (const r of def.rooms) if (r.reward) ok(itemIds.has(r.reward.item), r.id + ': Raumitem existiert');
for (const e of def.rooms.flatMap(r => r.enemies || [])) ok(!!combat.enemies[e.type], 'Gegner ' + e.type + ' existiert');

// Kompletter Durchlauf ueber die vorhandene Dungeon-Logik.
const SW = { Data: { dungeons, bosses, combat, items } };
const ctx = { SW, window: { SW }, console, Math, JSON, Number, Object, Array, String, Boolean, Date, isFinite };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/dungeons.js'), 'utf8'), ctx, { filename: 'js/dungeons.js' });
const D = ctx.SW.Dungeons;
eq(D.start('skybound_sanctum'), true, 'Dungeon startet');
let guard = 0, steps = 0;
while (D.state() && !D.state().complete && guard++ < 20) {
  const r = D.state().room;
  if (!r) break;
  if (r.type === 'combat') D.hit(99);
  else if (r.type === 'puzzle') D.solvePuzzle();
  else if (r.type === 'secret') D.search();
  else if (r.type === 'reward') D.take();
  else if (r.type === 'boss') D.hitBoss(9999);
  steps++;
  if (!D.next().ok && D.state().complete) break;
}
ok(D.state().complete === true || !!D.done.skybound_sanctum, 'Dungeon komplett loesbar (Schritte ' + steps + ')');
ok(!!D.granted.skybound_sanctum || D.grantReward() !== undefined, 'Abschlussbelohnung erreichbar');
D.stop();

// Thema und Architektur in js/dungeon-world.js.
const src = fs.readFileSync(path.join(root, 'js/dungeon-world.js'), 'utf8');
ok(/skybound_sanctum\s*:\s*{/.test(src), 'Thema skybound_sanctum vorhanden');
ok(/region:\s*'Cloudsteppe'/.test(src), 'Themen-Region Cloudsteppe');
ok(/decor:\s*'sky'/.test(src), 'Himmel-Dekoration');
ok(/kind:\s*'column'/.test(src) && /kind:\s*'brazier'/.test(src), 'Architektur: Saeulen und Feuerbecken');
ok(/kind:\s*'windchime'/.test(src) && /kind:\s*'cloud'/.test(src), 'Windspiele und Wolken');
ok(/p\.kind === 'windchime'/.test(src) && /p\.kind === 'column'/.test(src), 'Zeichenzweige vorhanden');

if (errs.length) { console.log('FAIL ' + fail + ' von ' + (pass + fail)); errs.slice(0, 20).forEach(e => console.log('  - ' + e)); process.exit(1); }
console.log('PASS ' + pass + ' Pruefungen, 0 Fehler');
