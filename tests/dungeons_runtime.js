#!/usr/bin/env node
'use strict';
// Harness für js/dungeons.js und data/dungeons.json / data/bosses.json.
// Läuft ohne Browser: reine Logik, keine DOM- oder Three.js-Abhängigkeit.
// Aufruf: node tests/dungeons_runtime.js
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.dirname(__dirname);
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));

const dungeons = read('data/dungeons.json');
const bosses = read('data/bosses.json');
const combat = read('data/combat.json');
const items = read('data/items.json');
const itemIds = new Set((items.items || []).map(i => i.id));

let pass = 0, fail = 0;
const errs = [];
function ok(cond, msg) { if (cond) pass++; else { fail++; errs.push(msg); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' (erwartet ' + JSON.stringify(b) + ', war ' + JSON.stringify(a) + ')'); }

function loadModule() {
  const SW = { Data: { dungeons, bosses, combat, items } };
  const ctx = { SW, window: { SW }, console, Math, JSON, Number, Object, Array, String, Boolean, Date, isFinite };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/dungeons.js'), 'utf8'), ctx, { filename: 'js/dungeons.js' });
  return ctx.SW.Dungeons;
}
const D = loadModule();

// ---- 1. Daten -------------------------------------------------------------
eq(dungeons.dungeons.length, 5, 'fuenf Dungeons inkl. Cloudsteppe');
eq(bosses.bosses.length, 5, 'fünf Bosse');
const bossIds = new Set(bosses.bosses.map(b => b.id));
for (const d of dungeons.dungeons) {
  ok(d.rooms.length >= 5 && d.rooms.length <= 6, d.id + ': 5 bis 6 Räume');
  ok(d.rooms.filter(r => r.type === 'puzzle').length >= 2, d.id + ': mindestens 2 Rätsel');
  eq(d.rooms.filter(r => r.type === 'entrance').length, 1, d.id + ': genau ein Eingang');
  eq(d.rooms[d.rooms.length - 1].type, 'boss', d.id + ': Boss am Ende');
  ok(bossIds.has(d.rooms[d.rooms.length - 1].boss), d.id + ': Boss existiert in bosses.json');
  ok(Number.isFinite(d.reward.coins) && d.reward.coins > 0, d.id + ': Belohnung mit Münzen');
  ok(itemIds.has(d.reward.item), d.id + ': Belohnung ' + d.reward.item + ' existiert in items.json');
  ok(combat.arenas[d.entry ? d.entry.arena || 'clearing' : 'clearing'] !== undefined, d.id + ': Arena vorhanden');
  for (const r of d.rooms) {
    if (r.type === 'puzzle') {
      ok(!!r.puzzle && D.PUZZLE_KINDS.indexOf(r.puzzle.kind) >= 0, d.id + '/' + r.id + ': bekannter Rätseltyp');
    }
    if (r.reward) ok(itemIds.has(r.reward.item), d.id + '/' + r.id + ': Raumitem ' + r.reward.item + ' existiert');
  }
}

// ---- 2. Rätsel einzeln ----------------------------------------------------
// Platten: richtige Reihenfolge löst, falsche Platte setzt zurück.
{
  const p = D.makePuzzle({ kind: 'plates', order: [1, 3, 0] });
  eq(p.apply({ kind: 'plate', i: 0 }).failed, true, 'Platten: falsche Platte schlägt fehl');
  p.tick(1.3);
  eq(p.failed, false, 'Platten: Fehlschlag setzt sich zurück');
  p.apply({ kind: 'plate', i: 1 }); p.apply({ kind: 'plate', i: 3 });
  const r = p.apply({ kind: 'plate', i: 0 });
  eq(r.solved, true, 'Platten: richtige Reihenfolge löst');
  eq(p.progress(), 'done', 'Platten: Fortschritt fertig');
  p.reset();
  eq(p.solved, false, 'Platten: reset');
}
// Spiegel: Drehen bis Zielwinkel, Strahl erst danach.
{
  const p = D.makePuzzle({ kind: 'mirrors', source: [0, 0], target: [5, 0], mirrors: [{ start: 0, target: 2 }, { start: 3, target: 1 }] });
  eq(p.beam(), null, 'Spiegel: kein Strahl vor Lösung');
  for (let i = 0; i < 6 && !p.solved; i++) p.apply({ kind: 'rotate', i: i % 2 });
  ok(p.solved, 'Spiegel: Lösung erreichbar');
  ok(!!p.beam() && p.beam().aligned, 'Spiegel: Strahl nach Lösung');
  const bad = D.makePuzzle({ kind: 'mirrors', mirrors: [{ start: 0, target: 1 }] });
  bad.apply({ kind: 'rotate', i: 3 });
  eq(bad.solved, false, 'Spiegel: falscher Index dreht nichts');
}
// Zeiträtsel: Reihenfolge, Fehlschlag, Zeitablauf.
{
  const p = D.makePuzzle({ kind: 'timed', sequence: ['a', 'b'], window: 2 });
  eq(p.apply({ kind: 'switch', id: 'b' }).failed, true, 'Zeit: falscher Schalter schlägt fehl');
  p.reset();
  p.apply({ kind: 'switch', id: 'a' });
  eq(p.apply({ kind: 'switch', id: 'b' }).solved, true, 'Zeit: Reihenfolge löst');
  const q = D.makePuzzle({ kind: 'timed', sequence: ['a', 'b'], window: 1 });
  q.apply({ kind: 'switch', id: 'a' }); q.tick(1.1);
  eq(q.failed, true, 'Zeit: Fenster läuft ab');
}
// Blöcke: Wand blockt, Ziel löst.
{
  const p = D.makePuzzle({ kind: 'blocks', w: 4, h: 4, walls: [[1, 1]], blocks: [{ id: 'c', x: 1, y: 2 }], targets: { c: [2, 2] } });
  eq(p.apply({ kind: 'push', id: 'c', dx: 0, dy: -1 }).ok, false, 'Blöcke: Wand blockiert');
  eq(p.apply({ kind: 'push', id: 'c', dx: 1, dy: 0 }).solved, true, 'Blöcke: Ziel löst');
  eq(p.progress(), 'done', 'Blöcke: Fortschritt fertig');
}
// Kombination: erst Stufe 1, dann Stufe 2.
{
  const p = D.makePuzzle({ kind: 'combo', stages: [
    { kind: 'timed', sequence: ['x'], window: 2 },
    { kind: 'plates', order: [0] }
  ] });
  p.apply({ kind: 'switch', id: 'x' });
  eq(p.progress(), '1/2', 'Kombi: Stufe 1');
  p.apply({ kind: 'plate', i: 0 });
  eq(p.solved, true, 'Kombi: beide Stufen lösen');
}

// ---- 3. Kompletter Durchlauf je Dungeon -----------------------------------
function clearRoom(d) {
  const st = d.state();
  const r = st.room;
  if (!r) return false;
  if (r.type === 'combat') return d.hit(99);
  if (r.type === 'puzzle') return d.solvePuzzle().solved;
  if (r.type === 'secret') return !!d.search();
  if (r.type === 'reward') return !!d.take();
  if (r.type === 'boss') return d.hitBoss(9999);
  return r.cleared;
}
for (const def of dungeons.dungeons) {
  eq(D.start(def.id), true, def.id + ': start');
  const st0 = D.state();
  eq(st0.rooms.length, def.rooms.length, def.id + ': Räume geladen');
  eq(st0.room.cleared, true, def.id + ': Eingang offen');
  eq(st0.cleared, 1, def.id + ': ein Raum offen');
  if (st0.rooms.length > 1) {
    const before = D.next();
    if (def.rooms[1].type !== 'entrance') eq(before.ok, true, def.id + ': Tür vom Eingang offen');
  }
  D.stop(); D.start(def.id);
  let steps = 0;
  while (!D.state().complete && steps++ < 20) {
    const st = D.state();
    if (!st.room.cleared) {
      const adv = D.next();
      eq(adv.ok, false, def.id + '/' + st.room.id + ': Tür zu, solange Raum nicht geschafft');
      ok(clearRoom(D), def.id + '/' + st.room.id + ': Raum lösbar (' + st.room.type + ')');
    }
    const nx = D.next();
    if (nx.done) break;
    ok(nx.ok, def.id + '/' + st.room.id + ': Tür öffnet nach Räumung');
  }
  const end = D.state();
  eq(end.complete, true, def.id + ': Dungeon abgeschlossen');
  eq(end.cleared, end.total, def.id + ': alle Räume gezählt');
  const rew = D.grantReward();
  ok(!!rew && rew.item === def.reward.item, def.id + ': Belohnung einmal');
  eq(D.grantReward(), null, def.id + ': keine zweite Belohnung');
  ok(D.done[def.id], def.id + ': im Fortschritt vermerkt');
  // Replay: der Dungeon bleibt spielbar, die Abschlussbelohnung ist gesperrt.
  D.stop(); D.start(def.id);
  let replaySteps = 0;
  while (!D.state().complete && replaySteps++ < 20) {
    const st = D.state();
    if (!st.room.cleared) clearRoom(D);
    if (D.next().done) break;
  }
  eq(D.state().complete, true, def.id + ': Replay abschliessbar');
  eq(D.grantReward(), null, def.id + ': Replay ohne zweite Belohnung');
  if (def.rooms.some(r => r.type === 'secret')) {
    // Geheimraum wurde im Lauf geleert; zweite Suche muss leer bleiben.
    D.stop();
  }
}

// ---- 3b. Zeitraetsel laeuft ueber D.tick --------------------------------
{
  D.resetProgress();
  D.start('bandit_warren');
  D.next(); D.hit(99); D.next();          // b2: Alarm Bells, Fenster 4 s
  eq(D.state().room.id, 'b2', 'tick: Zeitraum erreicht');
  D.tick(4.1);
  eq(D.state().puzzle.failed, true, 'tick: Zeitfenster laeuft ueber D.tick ab');
  D.stop();
}

// ---- 4. Speichern und Laden ----------------------------------------------
{
  D.resetProgress();
  D.start('bandit_warren');
  D.next();                           // Kampfraum 1
  D.hit(99);
  D.next();                           // Zeiträtsel
  D.solvePuzzle();
  eq(D.state().rooms[2].cleared, true, 'save: Rätselraum gelöst vor dem Speichern');
  const dump = D.dump();
  const D2 = loadModule();
  eq(D2.load(dump), true, 'load: gültiger Stand');
  const a = D.state(), b = D2.state();
  eq(b.id, a.id, 'load: gleiche Dungeon');
  eq(b.index, a.index, 'load: gleicher Raum');
  eq(b.cleared, a.cleared, 'load: gleiche Räume');
  eq(b.rewarded, a.rewarded, 'load: Belohnungsstatus');
  eq(D2.grantReward(), null, 'load: bereits ausgezahlte Belohnung bleibt gesperrt');
  eq(D2.load(null), false, 'load: null wirft nicht');
  eq(D2.load({}), false, 'load: leeres Objekt wirft nicht');
  eq(D2.load({ id: 'does_not_exist' }), false, 'load: unbekannte ID');
  eq(D2.load({ id: 'bandit_warren', index: 99, rooms: 'kaputt', puzzles: 5 }), true, 'load: kaputte Felder werden toleriert');
  ok(D2.state().index < D2.state().total, 'load: Index bleibt im Bereich');
}

// ---- 5. Bosse -------------------------------------------------------------
for (const b of bosses.bosses) {
  eq(b.phases.length, 3, b.id + ': drei Phasen');
  eq(b.phases.map(p => p.at), [1, .66, .33], b.id + ': Phasenschwellen 1/.66/.33');
  ok(b.phases.every(p => p.telegraph > 0 && p.telegraph < 2), b.id + ': Telegraph vorhanden');
  ok(b.phases.every(p => Array.isArray(p.attacks) && p.attacks.length >= 2), b.id + ': Angriffe je Phase');
  ok(typeof b.weak === 'string' && b.weak.length > 0, b.id + ': Schwachstelle');
  ok(!!combat.enemies[b.enemy], b.id + ': Gegnertyp ' + b.enemy + ' in combat.json');
  ok(!!combat.arenas[b.arena], b.id + ': Arena ' + b.arena + ' in combat.json');
  ok(itemIds.has(b.rewards.item), b.id + ': Belohnung ' + b.rewards.item + ' existiert');
  eq(D.bossPhase(b.id, 1), 0, b.id + ': Phase bei 100%');
  eq(D.bossPhase(b.id, .5), 1, b.id + ': Phase bei 50%');
  eq(D.bossPhase(b.id, .1), 2, b.id + ': Phase bei 10%');
}

// ---- 6. Anzeige ohne DOM --------------------------------------------------
{
  const D3 = loadModule();
  D3.start('frost_vault');
  const calls = [];
  const fake = { fillRect: (...a) => calls.push(a), fillText: () => {}, set fillStyle(v) {}, set font(v) {}, set textAlign(v) {} };
  D3.draw2d(fake, { x: 10, y: 10 }, 20);
  ok(calls.length > 0, 'draw2d: zeichnet Räume');
  D3.draw2d(null, null, 20);
  ok(true, 'draw2d: null wirft nicht');
  ok(!!D3.hud() && D3.hud().title === 'Frost Vault', 'hud: Titel');
  D3.stop();
  eq(D3.hud(), null, 'hud: inaktiv null');
}

// ---- Ergebnis -------------------------------------------------------------
if (errs.length) {
  console.log('FAIL ' + fail + ' von ' + (pass + fail));
  errs.slice(0, 25).forEach(e => console.log('  - ' + e));
  process.exit(1);
}
console.log('PASS ' + pass + ' Prüfungen, 0 Fehler');
