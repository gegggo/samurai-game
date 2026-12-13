'use strict';
// Laufzeitpruefung der drei Spezialskills (P1-13): node tests/special_skills_runtime.js
// Laedt js/skills.js und js/quests.js mit Stubs, schliesst jede Quest ab und prueft
// Freischaltung, Speichern/Laden und einmalige Belohnung.
const fs = require('fs');
const vm = require('vm');

const world = JSON.parse(fs.readFileSync('data/world.json', 'utf8'));
const skillsData = JSON.parse(fs.readFileSync('data/skills.json', 'utf8'));
const questsData = JSON.parse(fs.readFileSync('data/quests.json', 'utf8'));
const Data = Object.assign({}, skillsData, {
  quests: questsData.quests, npcs: world.npcs, shrines: world.shrines, spots: world.spots
});

const on = {}, counts = { coins: 0, xp: 0, ess: 0, karma: 0 };
const TXT = {
  req_special_quest: 'Special quest: {n}',
  qn_sm_will: 'Trial of Will', qn_sw_escape: 'The Fastest Step', qn_km_enlightenment: 'Enlightenment at the Tide Temple'
};
const SW = {
  Data,
  TEXT: { en: {}, de: {} },
  t: (k, n) => String(TXT[k] || k).replace('{n}', n == null ? '' : n),
  Char: { level: 45, sp: 999, addXp() { counts.xp++; return []; } },
  Essence: { n: 99, has: () => true, spend: () => true, add() { counts.ess++; } },
  Karma: { v: 50, add() { counts.karma++; } },
  YinYang: { yin: 100, yang: 100, balanced: () => true },
  Save: { touch() {} },
  UI: { banner() {} },
  Inv: { bag: {}, addCoins() { counts.coins++; }, add() {}, owned: () => false, remove: () => true },
  Relations: { add() {}, get: () => 0 },
  Combat: { spot: id => Data.spots.find(s => s.id === id) || null },
  Shrines: { isOn: id => !!on[id] },
  Shop: { npcs: Data.npcs, on: () => true },
  Audio: { play() {} },
  Menus: { h: { el: () => ({ classList: { add() {}, remove() {} }, style: {}, appendChild() {}, remove() {} }), add() {}, btn: () => ({}) } }
};
const ctx = { SW, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('js/skills.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync('js/quests.js', 'utf8'), ctx);
const S = SW.Skills, Q = SW.Quests;
S.teach();

const PAIRS = [
  { q: 'sm_will', sp: 'sm_s3', before: 'main_final' },
  { q: 'sw_escape', sp: 'sw_s2', before: 'camp1' },
  { q: 'km_enlightenment', sp: 'km_s3', before: 'spirit1' }
];
for (const { q, sp, before } of PAIRS) {
  const quest = Q.get(q);
  if (!quest) throw new Error('quest missing ' + q);
  Q.st[before] = 'done';
  if (!Q.accept(q)) throw new Error('accept failed ' + q + ' (status ' + Q.status(q) + ')');
  if (quest.obj.type === 'kill') SW.Combat.spot(quest.obj.spot).dead = true;
  if (quest.obj.type === 'shrine') on[quest.obj.shrine] = true;
  if (Q.status(q) !== 'ready') throw new Error('not ready ' + q);
  const beforeCounts = Object.assign({}, counts);
  if (!Q.complete(q)) throw new Error('complete failed ' + q);
  if (Q.status(q) !== 'done') throw new Error('not done ' + q);
  if (S.specialQuest[q] !== 1) throw new Error('quest flag missing ' + q);
  const reqs = S.specialReqs(sp);
  if (!reqs.every(x => x.ok)) throw new Error('requirements not met ' + sp + ': ' + JSON.stringify(reqs));
  if (!reqs.some(x => /^Special quest: \S/.test(x.text))) throw new Error('quest requirement not shown ' + sp + ': ' + JSON.stringify(reqs));
  if (!S.canSpecial(sp)) throw new Error('special not unlockable ' + sp);
  if (!S.unlockSpecial(sp)) throw new Error('special unlock failed ' + sp);
  const delta = { coins: counts.coins - beforeCounts.coins, xp: counts.xp - beforeCounts.xp, ess: counts.ess - beforeCounts.ess, karma: counts.karma - beforeCounts.karma };
  const rew = quest.rew || {};
  if (delta.coins !== (rew.coins ? 1 : 0) || delta.xp !== (rew.xp ? 1 : 0) || delta.ess !== (rew.ess ? 1 : 0) || delta.karma !== (rew.karma ? 1 : 0)) {
    throw new Error('reward count wrong ' + q + ': ' + JSON.stringify(delta) + ' vs ' + JSON.stringify(rew));
  }
  const after = Object.assign({}, counts);
  if (Q.complete(q)) throw new Error('double completion allowed ' + q);
  if (JSON.stringify(after) !== JSON.stringify(counts)) throw new Error('second reward after double completion ' + q);
}

if (S.markSpecialQuest('pris1')) throw new Error('unknown quest accepted as special');
const dump = S.dump();
S.specialQuest = {}; S.specialLearned = {};
S.load(JSON.parse(JSON.stringify(dump)));
for (const { q, sp } of PAIRS) {
  if (S.specialQuest[q] !== 1) throw new Error('quest flag lost after load ' + q);
  if (S.specialLearned[sp] !== 1) throw new Error('special unlock lost after load ' + sp);
}
console.log('PASS Spezialskills: alle drei Quests freischalten ihren Skill, Anzeige zeigt die Quest, Rewards genau einmal.');
console.log('PASS Speichern/Laden: Quest-Flag und Freischaltung bleiben erhalten.');
