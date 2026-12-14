'use strict';
// Node-Harness fuer Phase 6 (RPG-Systeme). Kein Browser, kein Playwright:
// laedt die Datendateien direkt und prueft js/progression.js in einem VM-Kontext.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.resolve(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log('FAIL ' + msg); } };
const near = (a, b) => Math.abs(a - b) < 1e-9;

const items = read('data/items.json'), skills = read('data/skills.json'), quests = read('data/quests.json');
const shops = read('data/shops.json'), prog = read('data/progression.json'), balance = read('data/balance.json');
const dialogs = read('data/dialogs.json'), world = read('data/world.json');
const itemMap = {}; items.items.forEach(i => { itemMap[i.id] = i; });
const SW = {
  Data: { items: items.items, itemMap, skills: skills.skills, quests: quests.quests, recipes: shops.recipes,
    progression: prog, balance: balance.balance, slots: items.slots, upFx: shops.upFx },
  TEXT: { en: {}, de: {} }
};
const ctx = { window: { SW }, console };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/progression.js'), 'utf8'), ctx);
const P = SW.Progression;
ok(!!P, 'SW.Progression fehlt');
ok(P.version === 1, 'Version 1 erwartet');

// ---- Set-Boni ----
const set2 = P.setBonus(['ronin_blade', 'ronin_kabuto']);
ok(set2.counts.ronin === 2, 'Ronin 2 Teile gezaehlt');
ok(near(set2.fx.atk, 0.06), 'Ronin 2: atk 0.06, war ' + set2.fx.atk);
ok(set2.fx.crit === undefined, 'Ronin 2: noch kein 4er-Bonus');
const set4 = P.setBonus(['ronin_blade', 'ronin_kabuto', 'ronin_kote', 'ronin_hakama']);
ok(set4.counts.ronin === 4 && near(set4.fx.crit, 4) && near(set4.fx.counter, 0.1), 'Ronin 4: crit 4, counter 0.1');
ok(set4.tiers.length === 2, 'Ronin hat 2 Stufen');
const yama = P.setBonus({ helm: 'yamabushi_hood', armor: 'yamabushi_robe', gloves: 'yamabushi_wraps', mask: 'yamabushi_mask' });
ok(yama.counts.yamabushi === 4 && near(yama.fx.kiRegen, 0.15) && near(yama.fx.kiCost, 0.1) && near(yama.fx.parry, 0.03), 'Yamabushi 4er-Bonus');
ok(P.setBonus([]).tiers.length === 0, 'Leere Ausruestung: kein Set-Bonus');

// ---- Werte, Vergleich, Verbesserung ----
const st = P.statsOf({ main: 'ronin_blade', helm: 'ronin_kabuto' }, { ronin_blade: 2 });
ok(near(st.fx.atk, 0.2 + 0.06 + 0.1), 'statsOf: atk mit Set und +2, war ' + st.fx.atk);
ok(near(st.fx.def, 1.0), 'statsOf: def aus dem Helm');
const cmp = P.compare('katana_steel', 'ronin_blade');
ok(cmp.winner === 'b', 'Vergleich: Ronin-Klinge besser als Stahl-Katana');
ok(cmp.delta.atk > 0.09, 'Vergleich: atk-Delta positiv');
ok(P.compare('ronin_blade', 'ronin_blade').winner === 'equal', 'Vergleich gleicher Items');
ok(P.canUpgrade('ronin_blade', 2) && !P.canUpgrade('ronin_blade', 3), 'canUpgrade bis Stufe 3');
ok(!P.canUpgrade('wood', 0), 'Ressource nicht verbesserbar');
const cost = P.upgradeCost('ronin_blade', 1);
ok(cost && cost.coins > 0 && cost.iron === 2, 'upgradeCost Stufe 1 -> 2');
ok(P.upgradeCost('ronin_blade', 3) === null, 'upgradeCost ueber Maximum = null');

// ---- Werkstatt ----
ok(P.stationFor('ronin_blade') === 'smithy', 'Klinge -> Schmiede');
ok(P.stationFor({ id: 'yamabushi_robe' }) === 'armorer', 'Robe -> Ruestungsschmied');
ok(P.stationFor('yamabushi_wraps') === 'herbalist', 'Wickel -> Kraeuterkundiger');
ok(P.stationFor('wood') === 'herbalist', 'Ressource -> Kraeuterkundiger');
const stationCount = id => shops.recipes.filter(r => P.stationFor(r) === id).length;
ok(['ronin_blade', 'ronin_kabuto', 'ronin_kote', 'ronin_hakama'].every(id => P.stationFor(id) === 'smithy'), 'Neue Rezepte: 4 in der Schmiede');
ok(stationCount('armorer') >= 1 && stationCount('herbalist') >= 1 && stationCount('smithy') >= 4, 'Rezepte je Station');
ok(P.stationFor('does_not_exist') === null, 'Unbekanntes Rezept = null');

// ---- Kombos und Phasen ----
ok(P.comboFor(['normal', 'normal', 'heavy']).name === 'combo_breaker', 'Kombo normal-normal-heavy');
ok(P.comboFor('quick-quick-quick').name === 'combo_swift', 'Kombo aus String');
ok((P.comboFor(['light']) || {}).name === undefined, 'Keine Kombo bei unbekannter Kette');
ok(P.phaseFor('bandit', 1).name === 'opening', 'Bandit Phase 1');
ok(P.phaseFor('bandit', 0.5).name === 'angry', 'Bandit Phase 2');
ok(P.phaseFor('bandit', 0.2).name === 'desperate', 'Bandit Phase 3');
ok(P.phaseFor('boss_oni', 0.1).index === 3, 'Oni Endphase');
ok(P.phaseFor('unknown_kind', 0.4).name === 'pressed', 'Fallback-Phasen');
ok(P.hasPhase('bandit') && P.hasPhase('boss_oni') && !P.hasPhase('unknown_kind'), 'hasPhase nur fuer bekannte Arten');
ok(!!P.texts.en.combo_breaker && !!P.texts.de.combo_crush && !!P.texts.en.nothing_craft, 'Kombo- und Stations-Texte');
ok(P.parry().window === 0.22 && P.parry().counterMul === 1.6, 'Parade-Daten');

// ---- Daten und Texte ----
ok(skills.skills.length === 90, '90 Skillknoten, war ' + skills.skills.length);
ok(items.items.length === 56, '56 Items, war ' + items.items.length);
ok(quests.quests.length === 89, '89 Quests, war ' + quests.quests.length);
ok(shops.recipes.length === 14, '14 Rezepte, war ' + shops.recipes.length);
const newSkills = ['sm_p6_1', 'sm_p6_2', 'sm_p6_3', 'sw_p6_1', 'sw_p6_2', 'sw_p6_3', 'km_p6_1'];
const skillIds = new Set(skills.skills.map(s => s.id));
newSkills.forEach(id => ok(skillIds.has(id), 'Skill fehlt: ' + id));
const allowed = new Set(['dmg', 'rec', 'crit', 'dodgeCd', 'ambush', 'breath', 'hpFlat', 'kiFlat', 'kiRegen', 'kiCost', 'blockMul', 'parry', 'counter', 'range', 'move', 'healWin', 'kiDodge', 'dodgeWindow', 'knockback', 'damageReduction', 'kiDamage', 'hpRegen', 'berryHeal']);
skills.skills.filter(s => newSkills.indexOf(s.id) >= 0).forEach(s => {
  ok(Object.keys(s.fx).every(k => allowed.has(k)), 'Skill ' + s.id + ' nutzt eine nicht angewendete Wirkung');
  ok((s.req || []).every(r => skillIds.has(r)), 'Skill ' + s.id + ' Voraussetzung fehlt');
});
const newItems = ['ronin_blade', 'ronin_kabuto', 'ronin_kote', 'ronin_hakama', 'yamabushi_hood', 'yamabushi_robe', 'yamabushi_wraps', 'yamabushi_mask'];
newItems.forEach(id => ok(!!itemMap[id], 'Item fehlt: ' + id));
const setItems = prog.sets.reduce((a, s) => a.concat(s.items), []);
ok(setItems.every(id => !!itemMap[id]), 'Set verweist auf unbekanntes Item');
ok(new Set(setItems).size === setItems.length, 'Set-Items doppelt');
ok(prog.sets.every(s => Object.keys(s.bonus).every(k => Number(k) > 0)), 'Set-Stufen ungueltig');
const resIds = new Set(items.items.filter(i => i.type === 'res').map(i => i.id));
shops.recipes.forEach(r => {
  ok(items.items.some(i => i.id === r.id), 'Rezept ohne Item: ' + r.id);
  ok(Object.keys(r.res).every(k => resIds.has(k)), 'Rezept mit unbekannter Ressource: ' + r.id);
});
const npcIds = new Set(world.npcs.map(n => n.id)), spotIds = new Set(world.spots.map(s => s.id));
const chain = ['ronin1', 'ronin2', 'ronin3'];
chain.forEach((id, i) => {
  const q = quests.quests.find(x => x.id === id);
  ok(!!q, 'Quest fehlt: ' + id);
  ok(npcIds.has(q.giver), 'Quest-Geber fehlt: ' + id);
  if (q.obj.type === 'kill') ok(spotIds.has(q.obj.spot), 'Quest-Ziel fehlt: ' + id);
  if (i) ok(q.req && q.req.done === chain[i - 1], 'Quest-Kette falsch: ' + id);
});
ok(dialogs.dialogs['ronin1:accept'] && dialogs.dialogs['ronin1:done'] && dialogs.dialogs['ronin2:accept'] && dialogs.dialogs['ronin2:done'] && dialogs.dialogs['ronin3:accept'] && dialogs.dialogs['ronin3:done'], 'Quest-Dialoge fehlen');
['en', 'de'].forEach(lang => {
  newItems.forEach(id => ok(SW.TEXT[lang]['it_' + id] && SW.TEXT[lang]['itd_' + id], lang + ' Itemtext fehlt: ' + id));
  newSkills.forEach(id => ok(SW.TEXT[lang]['sk_' + id] && SW.TEXT[lang]['skd_' + id], lang + ' Skilltext fehlt: ' + id));
  chain.forEach(id => ['qn_', 'qd_', 'qo_', 'qdone_'].forEach(p => ok(SW.TEXT[lang][p + id], lang + ' ' + p + id + ' fehlt')));
  prog.sets.forEach(s => ok(SW.TEXT[lang]['set_' + s.id] && SW.TEXT[lang]['setd_' + s.id], lang + ' Settext fehlt: ' + s.id));
});
ok(P.snapshot().skills === 90 && P.snapshot().sets === 2, 'Snapshot');

console.log((fails ? 'FAIL' : 'PASS') + ' Phase 6: ' + (checks - fails) + '/' + checks + ' Checks.');
process.exit(fails ? 1 : 0);
