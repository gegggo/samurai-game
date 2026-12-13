'use strict';
// Zuordnung Gegnertyp -> 3D-Koerper (P1-14). Laeuft ohne Browser: node tests/enemy_model_map.js
const fs = require('fs');
const vm = require('vm');
const ctx = { window: {}, SW: {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('3d/js/models.js', 'utf8'), ctx);
const K = ctx.SW.Models.figureKind;
const cases = {
  boss_oni: 'oni', oni: 'oni', 'enemy:oni': 'oni',
  boss_warden: 'warden', warden: 'warden', boss: 'warden',
  boss_monk: 'warden', boss_mist: 'warden', // bewusst unveraendert (P1-14 spaeter)
  monk: 'monk', templar: 'monk',
  wolf: 'wolf', frost_beast: 'wolf',
  shadow: 'shadow', ninja: 'shadow',
  bandit: 'bandit', samurai: 'bandit'
};
for (const [k, want] of Object.entries(cases)) {
  const got = K(k);
  if (got !== want) throw new Error('figureKind(' + k + ') = ' + got + ', expected ' + want);
}
// Die offene Welt nutzt dieselbe Funktion statt einer zweiten Regex-Kette.
const world = fs.readFileSync('3d/js/world3d.js', 'utf8');
if (!/function enemyKey\(t\)[\s\S]{0,220}figureKind/.test(world)) {
  throw new Error('world3d.enemyKey does not use Models.figureKind');
}
if (/function enemyKey\(t\)[\s\S]{0,220}\/warden\|boss\//.test(world)) {
  throw new Error('world3d.enemyKey still has its own boss regex');
}
console.log('PASS Gegnermodell: boss_oni -> oni, Waechter bleibt Waechter, Welt und Modell nutzen figureKind.');
