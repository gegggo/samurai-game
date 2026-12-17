#!/usr/bin/env node
'use strict';
// Node-Harness fuer den Dungeon-Lebenszyklus (0.99.50): persistente Laeufe,
// Bossphasen, einmalige Belohnungen, Speichern/Laden, alte und kaputte Staende.
// Aufruf: node tests/dungeon_boss_runtime.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.dirname(__dirname);
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const dungeons = read('data/dungeons.json'), bosses = read('data/bosses.json');
const combat = read('data/combat.json'), items = read('data/items.json');
const itemIds = new Set((items.items || []).map(i => i.id));
let pass = 0, fail = 0; const errs = [];
const ok = (c, m) => { if (c) pass++; else { fail++; errs.push(m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (erwartet ' + JSON.stringify(b) + ', war ' + JSON.stringify(a) + ')');
function loadModule() {
  const SW = { Data: { dungeons, bosses, combat, items } };
  const ctx = { SW, window: { SW }, console, Math, JSON, Number, Object, Array, String, Boolean, Date, isFinite };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/dungeons.js'), 'utf8'), ctx, { filename: 'js/dungeons.js' });
  return ctx.SW.Dungeons;
}
const D = loadModule();
const dlist = dungeons.dungeons;
const bossOfDungeon = d => d.rooms[d.rooms.length - 1].boss;

// ---- 1. Bossdaten und echte Phasen ---------------------------------------
eq(dlist.length, 5, 'fuenf Dungeon-Dungeons inkl. Cloudsteppe');
for (const d of dlist) {
  const bid = bossOfDungeon(d), info = D.bossInfo(bid), b = D.boss(bid), enemy = combat.enemies[b.enemy || bid];
  ok(!!info, d.id + ': Bossinfo vorhanden');
  ok(!!enemy, d.id + ': Gegnerdefinition in combat.json');
  ok(Array.isArray(info.phases) && info.phases.length >= 3, d.id + ': mindestens drei echte Kampfphasen');
  ok(!!combat.arenas[info.arena], d.id + ': Arena ' + info.arena + ' existiert');
  ok(itemIds.has(info.rewards.item), d.id + ': Bossitem ' + info.rewards.item + ' existiert');
  ok(info.rewards.xp > 0 && info.rewards.coins > 0, d.id + ': Bossbelohnung positiv');
  // Phasen muessen sich im Kampf unterscheiden (Tempo und/oder Angriffsliste).
  const sig = info.phases.map(p => JSON.stringify([p.speed, p.atk, p.combo]));
  ok(new Set(sig).size >= 3, d.id + ': Phasen haben unterschiedliche Muster');
  const speeds = info.phases.map(p => Number(p.speed) || 0);
  ok(speeds.every((s, i) => i === 0 || s > speeds[i - 1]), d.id + ': Tempo steigt je Phase');
  // Schwellen muessen im echten Kampfcode liegen (combat.js liest def.phases[].at).
  const ats = info.phases.map(p => Number(p.at));
  ok(ats[0] === 1 && ats.every((a, i) => i === 0 || a < ats[i - 1]), d.id + ': Phasenschwellen fallen');
  eq(D.bossPhaseAt(bid, 1), 0, d.id + ': volle HP = Phase 1');
  eq(D.bossPhaseAt(bid, ats[1]), 1, d.id + ': Schwelle 2 = Phase 2');
  eq(D.bossPhaseAt(bid, Math.max(0, ats[1] - 0.001)), 1, d.id + ': knapp unter Schwelle 2 = Phase 2');
  eq(D.bossPhaseAt(bid, ats[ats.length - 1]), ats.length - 1, d.id + ': letzte Schwelle = letzte Phase');
  eq(D.bossPhaseAt(bid, 0), ats.length - 1, d.id + ': 0 HP = letzte Phase');
  eq(D.bossPhaseAt('gibt_es_nicht', 0.5), 0, 'unbekannter Boss: Phase 0');
}
eq(D.bossInfo('cave_oni').phases.length, 4, 'Oni hat 4 Phasen in combat.json');
eq(D.bossInfo('cave_oni').enemy, 'boss_oni', 'Oni nutzt Gegner boss_oni');
eq(D.bossInfo('cave_oni').arena, 'oni', 'Oni-Arena aus bosses.json');
eq(D.bossInfo('ruin_warden').enemy, 'boss_warden', 'Warden nutzt Gegner boss_warden');
for (const b of bosses.bosses) ok(combat.enemies[b.enemy] !== undefined, 'Boss ' + b.id + ': Gegner existiert');

// ---- 2. Lauf verlassen, fortsetzen, Raeume bleiben geschafft -------------
const id = 'bandit_warren';
ok(D.start(id), 'Dungeon starten');
let st = D.state();
eq(st.index, 0, 'Start im Eingang'); ok(st.rooms[0].cleared, 'Eingang offen');
ok(D.next().ok, 'weiter in Raum 1'); D.hit(99);
st = D.state(); eq(st.room.id, 'b1', 'Raum b1 aktuell'); ok(st.room.cleared, 'b1 geschafft');
const before = JSON.stringify(st.rooms.map(r => r.cleared));
D.stop();
ok(!D.active, 'stop pausiert den Lauf');
let li = D.list().find(x => x.id === id);
ok(li.inProgress && li.resumable && !li.cleared, 'Liste zeigt laufenden Lauf');
const dump1 = D.dump();
eq(dump1.v, 2, 'Spielstand v2'); eq(dump1.id, '', 'pausierter Lauf hat keine aktive id');
ok(!!dump1.runs[id], 'Lauf liegt in runs');
// Neustart simulieren: frisches Modul, gleicher Dump.
const D2 = loadModule();
ok(D2.load(JSON.parse(JSON.stringify(dump1))), 'Dump v2 laden');
ok(!D2.active, 'Laden setzt aktiven Lauf nicht automatisch fort');
ok(D2.runs[id] && D2.runs[id].rooms.length === 6, 'Laufdaten vollstaendig geladen');
ok(D2.start(id), 'Lauf nach Laden fortsetzen');
st = D2.state(); eq(st.index, 1, 'Fortsetzen im gleichen Raum'); ok(st.rooms[1].cleared, 'b1 bleibt geschafft');
eq(JSON.stringify(st.rooms.map(r => r.cleared)), before, 'Raumstatus unveraendert');
ok(!D2.list().find(x => x.id === id).cleared, 'Dungeon nicht vorzeitig abgeschlossen');
// Mehrfach verlassen und fortsetzen.
for (let i = 0; i < 5; i++) { D2.stop(); ok(!D2.active, 'stop ' + i); ok(D2.start(id), 'resume ' + i); const s = D2.state(); ok(s.index === 1 && s.rooms[1].cleared && !s.rooms[1].locked, 'Fortschritt nach Runde ' + i); }
// Abbrechen ist getrennt und loescht nur den laufenden Lauf.
D2.abandon(id);
li = D2.list().find(x => x.id === id);
ok(!li.inProgress && !li.resumable, 'Abbrechen entfernt Lauf');
ok(!D2.runs[id], 'Abbrechen loescht runs-Eintrag');
ok(!D2.done[id] && !D2.granted[id], 'Abbrechen setzt Dungeon nicht auf geschafft');
ok(D2.start(id), 'Neustart nach Abbrechen');
eq(D2.state().index, 0, 'Neustart beginnt im Eingang'); ok(!D2.state().rooms[1].cleared, 'Raum b1 wieder offen');
D2.stop();

// ---- 3. Raetsel, Timer, Belohnungen nicht doppelt ------------------------
ok(D2.start(id), 'Dungeon erneut starten');
D2.next(); D2.hit(99); D2.next(); // b2 Raetsel
st = D2.state(); eq(st.room.type, 'puzzle', 'b2 ist Raetselraum');
const pz = st.puzzle; ok(pz && pz.kind, 'Raetselanzeige hat Typ');
if (pz && typeof pz.left === 'number') { ok(pz.limit > 0, 'Timer hat Limit'); ok(pz.left <= pz.limit, 'Timer links <= Limit'); D2.tick(0.25); ok(D2.state().puzzle.left < pz.left, 'Timer laeuft'); }
ok(D2.solvePuzzle('b2').solved, 'b2 geloest');
st = D2.state(); ok(st.room.cleared, 'b2 geschafft nach Loesung');
D2.stop(); D2.start(id); st = D2.state();
ok(st.room.id === 'b2' && st.room.cleared && st.puzzle.solved, 'geloestes Raetsel bleibt geloest');
eq(D2.state().index, 2, 'gleicher Raum nach Resume');
// b3 Raetsel, b4 Geheimraum, b5 Boss offen.
ok(D2.next().ok, 'weiter in b3');
if (D2.state().puzzle && !D2.state().room.cleared) ok(D2.solvePuzzle('b3').solved, 'b3 geloest');
ok(D2.next().ok, 'weiter in b4');
const sec = D2.search(); ok(sec && sec.item, 'Geheimraum gibt Beute');
ok(D2.search() === null, 'Geheimraum gibt keine zweite Beute');
ok(D2.next().ok, 'weiter in b5 Boss');
st = D2.state();
ok(st.room.type === 'boss' && !st.room.cleared, 'Bossraum offen, nicht durch Panel besiegt');
ok(st.room.bossHp === st.room.bossMax && st.room.bossMax > 0, 'Boss startet mit vollen eigenen HP');
ok(st.room.bossName && st.room.bossName.length > 0, 'Bossname in state');
const bossId = st.room.boss;
// Speichern mitten im Bossraum: Boss bleibt offen.
const dumpBoss = D2.dump(); D2.stop();
const D3 = loadModule(); D3.load(JSON.parse(JSON.stringify(dumpBoss))); D3.start(id);
st = D3.state(); ok(st.room.type === 'boss' && !st.room.cleared && st.room.bossHp === st.room.bossMax, 'Boss nach Laden unbesiegt');
// Boss besiegt: Raum zu, Bossbelohnung genau einmal, Dungeon-Abschluss einmal.
const bRew = D3.bossReward(bossId); ok(bRew && bRew.xp > 0 && bRew.coins > 0 && bRew.item, 'Bossbelohnung vorhanden');
ok(D3.bossDefeated(id, 'b5'), 'Boss besiegt markiert Raum');
ok(D3.bossDefeated(id, 'b5'), 'zweiter Aufruf ist idempotent');
st = D3.state(); ok(st.room.cleared && st.room.bossHp === 0 && st.complete, 'Bossraum geschafft, Dungeon komplett');
ok(D3.bossReward(bossId) === null, 'Bossbelohnung nicht doppelt');
const cRew = D3.grantReward(); ok(cRew && cRew.coins > 0 && cRew.item, 'Abschlussbelohnung vorhanden');
ok(D3.grantReward() === null, 'Abschlussbelohnung nicht doppelt');
ok(D3.done[id] && D3.granted[id], 'Dungeon als abgeschlossen und belohnt vermerkt');
const dumpDone = D3.dump();
D3.stop();
li = D3.list().find(x => x.id === id);
ok(li.cleared && li.rewarded && !li.inProgress && !li.claimable, 'Liste zeigt abgeschlossen');
// Laden mehrfach: keine doppelten Belohnungen, Boss bleibt besiegt.
for (let i = 0; i < 3; i++) { const Dx = loadModule(); ok(Dx.load(JSON.parse(JSON.stringify(dumpDone))), 'Dump mehrfach laden ' + i); ok(Dx.bossReward(bossId) === null, 'Bossbelohnung nach Laden ' + i + ' gesperrt'); ok(Dx.grantReward() === null, 'Abschlussbelohnung nach Laden ' + i + ' gesperrt'); }
// Replay: Dungeon neu spielbar, aber keine Boss- oder Abschlussbelohnung erneut.
ok(D3.start(id), 'Replay starten');
st = D3.state(); eq(st.index, 0, 'Replay startet im Eingang'); ok(!st.rooms[5].cleared, 'Replay: Boss wieder offen');
ok(D3.done[id] && D3.granted[id], 'Replay laesst Abschlussstatus stehen');
ok(D3.bossReward(bossId) === null, 'Replay: Bossbelohnung bleibt gesperrt');
// Bossraum im Replay ueber echten Bossweg (nur Markierung, kein hitBoss) erreichen.
for (let k = 0; k < 10; k++) { const s = D3.state(); if (!s.room || s.room.type === 'boss') break; if (!s.room.cleared) { if (s.room.type === 'puzzle') D3.solvePuzzle(s.room.id); else if (s.room.type === 'combat') D3.hit(99); else if (s.room.type === 'secret') D3.search(); else if (s.room.type === 'reward') D3.take(); } if (D3.state().room.cleared) D3.next(); }
st = D3.state(); eq(st.room.type, 'boss', 'Replay erreicht den Bossraum'); D3.bossDefeated(id, st.room.id);
st = D3.state(); ok(st.room.type === 'boss' && st.room.cleared && st.complete, 'Replay-Boss besiegt');
ok(D3.bossReward(bossId) === null, 'Replay: Bossbelohnung weiter gesperrt');
ok(D3.grantReward() === null, 'Replay: Abschlussbelohnung gesperrt');
D3.stop();

// ---- 4. Tod im Bosskampf: Lauf pausiert, Boss bleibt offen ---------------
const D4 = loadModule();
D4.start('sunken_shrine');
// Bis zum Bossraum vorspielen (sunken_shrine: entrance, puzzle, combat, puzzle, secret, boss).
for (let k = 0; k < 12; k++) {
  const s = D4.state(); if (!s.room || s.room.type === 'boss') break;
  if (!s.room.cleared) {
    if (s.room.type === 'puzzle') D4.solvePuzzle(s.room.id);
    else if (s.room.type === 'combat') D4.hit(99);
    else if (s.room.type === 'secret') D4.search();
    else if (s.room.type === 'reward') D4.take();
  }
  if (s.room.cleared && D4.state().room.type !== 'boss') D4.next();
}
st = D4.state(); eq(st.room.id, 's5', 'Shrine: im Bossraum'); ok(!st.room.cleared, 'Shrine-Boss offen');
const shrineBoss = st.room.boss;
ok(D4.state().rooms.slice(0, 5).every(r => r.cleared), 'Shrine: alle fuenf Raeume vor dem Boss geschafft');
// "Tod": Arena-Abbruch ruft bossLost -> D.stop(); Boss nicht besiegt.
D4.stop();
li = D4.list().find(x => x.id === 'sunken_shrine');
ok(li.inProgress && li.resumable, 'Tod: Lauf bleibt fortsetzbar');
const D5 = loadModule(); D5.load(JSON.parse(JSON.stringify(D4.dump())));
ok(D5.start('sunken_shrine'), 'Tod: Wiedereintritt');
st = D5.state(); eq(st.room.id, 's5', 'Tod: Wiedereintritt am Bossraum');
ok(!st.room.cleared && st.room.bossHp === st.room.bossMax, 'Tod: Boss weder besiegt noch doppelt geschaedigt');
ok(st.rooms.slice(0, 5).every(r => r.cleared), 'Tod: abgeschlossene Raeume bleiben abgeschlossen');
ok(st.puzzle === null || st.puzzle.solved, 'Tod: kein offenes Raetsel im Bossraum');
// Boss schlagen, Belohnung einmal, dann Boss nochmal versucht -> gesperrt.
const rb = D5.bossReward(shrineBoss); ok(rb && rb.item, 'Shrine-Bossbelohnung');
D5.bossDefeated('sunken_shrine', 's5');
ok(D5.bossReward(shrineBoss) === null, 'Shrine-Bossbelohnung einmalig');
ok(D5.grantReward() && D5.grantReward() === null, 'Shrine-Abschluss einmalig');
D5.stop();

// ---- 5. Alte Spielstaende und kaputte Zustaende ---------------------------
// Alter v1-aehnlicher Stand: aktiver Lauf im Bossraum, kein runs, kein granted.
{
  const Dx = loadModule();
  const old = { id: 'frost_vault', index: 5, complete: false, rewarded: false,
    rooms: [{ id: 'f0', cleared: true }, { id: 'f1', cleared: true, enemiesLeft: 0 }, { id: 'f2', cleared: true, enemiesLeft: 0 }, { id: 'f3', cleared: true }, { id: 'f4', cleared: true, searched: true }, { id: 'f5', cleared: false, bossHp: 200 }],
    puzzles: {}, done: {}, granted: {} };
  ok(Dx.load(old), 'alter Stand ohne runs laedt');
  const s = Dx.state(); ok(s.active && s.id === 'frost_vault', 'alter Stand aktiv'); eq(s.index, 5, 'alter Stand Index'); ok(s.rooms.slice(0, 5).every(r => r.cleared), 'alte Raeume geschafft'); ok(!s.room.cleared && s.room.bossHp === 200, 'alter Bossstand erhalten');
  Dx.stop();
  ok(Dx.list().find(x => x.id === 'frost_vault').inProgress, 'alter Stand jetzt in runs');
}
// Alter Stand: abgeschlossen, aber Abschlussbelohnung nie abgeholt.
{
  const Dx = loadModule();
  ok(Dx.load({ id: '', index: 0, complete: true, rewarded: false, rooms: [], puzzles: {}, done: { oni_depths: true }, granted: {} }), 'alter Abschluss ohne granted laedt');
  const li2 = Dx.list().find(x => x.id === 'oni_depths');
  ok(li2.cleared && li2.claimable && !li2.rewarded, 'Nachhol-Belohnung wird angeboten');
  ok(Dx.start('oni_depths'), 'Nachhol-Lauf startet');
  ok(Dx.state().room.type === 'boss' && Dx.state().room.cleared && Dx.state().complete, 'Nachhol-Lauf steht im geschafften Bossraum');
  ok(Dx.grantReward() && Dx.grantReward() === null, 'Nachhol-Belohnung genau einmal');
  Dx.stop();
}
// Alter Stand rewarded ohne granted: Abschluss bleibt einmalig.
{
  const Dx = loadModule();
  ok(Dx.load({ id: 'bandit_warren', index: 5, complete: true, rewarded: true, rooms: [], puzzles: {}, done: { bandit_warren: true } }), 'alter Stand rewarded ohne granted laedt');
  ok(Dx.list().find(x => x.id === 'bandit_warren').rewarded, 'rewarded sperrt Abschlussbelohnung');
  ok(Dx.grantReward() === null, 'keine doppelte Abschlussbelohnung aus altem Stand');
}
// Kaputte Daten: kein Wurf, sichere Werte.
for (const bad of [null, undefined, 'x', [], { id: 'nope' }, { runs: [] }, { runs: { nope: {} } }]) {
  const Dx = loadModule();
  let threw = false; try { Dx.load(bad); } catch (e) { threw = true; }
  ok(!threw, 'kaputter Stand wirft nicht: ' + JSON.stringify(bad));
  ok(!Dx.active, 'kaputter Stand bleibt inaktiv: ' + JSON.stringify(bad));
}
{
  const Dx = loadModule();
  ok(Dx.load({ runs: { bandit_warren: 'kaputt', sunken_shrine: { index: 999, rooms: 'x', puzzles: { kaputt: { solved: true }, s1: { solved: true, data: { i: 999 } } } } } }), 'teils kaputte runs laden');
  ok(!!Dx.runs.sunken_shrine && !Dx.runs.bandit_warren, 'kaputter Lauf wird verworfen, brauchbarer bleibt');
  ok(Dx.start('sunken_shrine'), 'teils kaputter Lauf startbar');
  const s = Dx.state(); ok(s.index <= s.total - 1, 'Index wird geklemmt'); ok(s.room && s.room.id === 's5', 'Index landet im letzten Raum');
  ok(s.active, 'Lauf aktiv trotz kaputter Felder');
  Dx.stop();
}
{
  const Dx = loadModule();
  ok(Dx.load({ id: 'oni_depths', index: 1, rooms: [{ id: 'o1', cleared: 'ja', enemiesLeft: -50 }, { id: 'o5', bossHp: 9999999, cleared: false }], puzzles: { o1: { solved: false, data: null } }, done: {}, granted: {} }), 'kaputte Raumwerte laden');
  const s = Dx.state(); ok(s.room && s.room.id === 'o1', 'Raum o1 aktiv');
  ok(Number.isFinite(s.room.enemiesLeft) && s.room.enemiesLeft >= 0, 'Gegnerzahl geklemmt');
  Dx.stop();
}
// Falsche Paesse fuer Boss-Funktionen.
ok(D.bossReward('') === null && D.bossReward('gibt_es_nicht') === null, 'unbekannter Boss: keine Belohnung');
ok(D.bossDefeated('nope ', 's5') === false, 'bossDefeated ohne aktiven Lauf false');
ok(D.abandon('nope') === true, 'abandon unbekannter id ist harmlos');
ok(D.grantReward() === null, 'grantReward ohne Lauf null');
ok(D.state().active === false && D.state().room === null, 'Zustand nach Ende leer');

console.log((fail ? 'FAIL ' : 'PASS ') + pass + ' Prüfungen, ' + fail + ' Fehler');
if (fail) { for (const e of errs) console.log(' - ' + e); process.exit(1); }
