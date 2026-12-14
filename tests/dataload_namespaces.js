'use strict';
// PR 1 (0.99.37): Prueft den echten Lader (js/dataload.js) mit dem echten Buendel
// und mit dem XHR-Pfad. Die Testumgebung erzeugt keine Daten selbst: sie liest
// data/bundle.js und data/*.json von der Platte.
// Aufruf: node tests/dataload_namespaces.js
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const json = f => JSON.parse(read(f));

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('ok  ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

const INDEX = json('data/index.json').files;
const DLG = Object.keys(json('data/dialogs.json').dialogs).length;
const CONFIG = read('js/config.js');
const BUNDLE = read('data/bundle.js');
const LOADER = read('js/dataload.js');

function makeCtx() {
  const ctx = { console: console, Math: Math, JSON: JSON, isFinite: isFinite, window: {}, localStorage: { getItem: () => null } };
  ctx.window = ctx;
  ctx.XMLHttpRequest = function () { };
  ctx.XMLHttpRequest.prototype.open = function (m, u) { this.u = String(u).split('?')[0]; };
  ctx.XMLHttpRequest.prototype.send = function () {
    if (this.u === 'data/index.json') {
      this.status = 200;
      this.responseText = JSON.stringify({ files: ctx.__INDEX || INDEX });
      return;
    }
    if (this.u.indexOf('data/') === 0) {
      try {
        this.responseText = read(this.u);
        this.status = 200;
      } catch (e) { this.status = 404; }
      return;
    }
    this.status = 404;
  };
  vm.createContext(ctx);
  vm.runInContext(CONFIG, ctx, { filename: 'js/config.js' });
  return ctx;
}

function runBundle(reverse) {
  const ctx = makeCtx();
  vm.runInContext(BUNDLE, ctx, { filename: 'data/bundle.js' });
  if (reverse) {
    const src = ctx.SW.BUNDLE, rev = {};
    Object.keys(src).reverse().forEach(k => { rev[k] = src[k]; });
    ctx.SW.BUNDLE = rev;
  }
  vm.runInContext(LOADER, ctx, { filename: 'js/dataload.js' });
  return ctx.SW;
}

function runXhr(reverse) {
  const ctx = makeCtx();
  if (reverse) ctx.__INDEX = INDEX.slice().reverse();
  vm.runInContext(LOADER, ctx, { filename: 'js/dataload.js' });
  return ctx.SW;
}

function check(label, SW) {
  const D = SW.Data;
  ok(label + ': dataOk', SW.dataOk === true);

  // Dateisicht
  ok(label + ': files vorhanden', !!D.files && typeof D.files === 'object');
  ok(label + ': alle Dateien', INDEX.every(f => !!D.files[f]), INDEX.filter(f => !D.files[f]));
  ok(label + ': Datei unveraendert (characters)', same(D.files['characters.json'], json('data/characters.json')));
  ok(label + ': Datei unveraendert (combat)', same(D.files['combat.json'], json('data/combat.json')));

  // Aliasse
  ok(label + ': characters vorhanden', !!D.characters);
  ok(label + ': characters.roles', D.characters && Object.keys(D.characters.roles).length === 33);
  ok(label + ': characters.enemies', D.characters && Object.keys(D.characters.enemies).length === 9);
  ok(label + ': schedules vorhanden', !!D.schedules && !!D.schedules.roles && Object.keys(D.schedules.roles).length === 43);
  ok(label + ': progression vorhanden', !!D.progression && Array.isArray(D.progression.sets) && D.progression.sets.length === 2);
  ok(label + ': progression.stations', D.progression && Object.keys(D.progression.stations).length === 4);
  ok(label + ': buildings.sites vorhanden', !!(D.buildings && Array.isArray(D.buildings.sites) && D.buildings.sites.length === 64));
  ok(label + ': buildings-IDs erhalten', !!(D.buildings && D.buildings.sites[0] && D.buildings.sites[0].id === 'b1'));
  ok(label + ': Datei unveraendert (buildings)', same(D.files['buildings.json'], json('data/buildings.json')));

  // Gegner: Kampf aus combat, Aussehen aus characters, unabhaengig von der Reihenfolge
  const cEn = json('data/combat.json').enemies, vEn = json('data/characters.json').enemies;
  ok(label + ': enemies = combat', same(D.enemies, cEn));
  ok(label + ': enemies.bandit Kampfwerte', Array.isArray(D.enemies.bandit.gap) && D.enemies.bandit.gap.length === 2 && typeof D.enemies.bandit.dmg === 'number');
  ok(label + ': characters.enemies.bandit Aussehen', D.characters.enemies.bandit.tint === vEn.bandit.tint && Array.isArray(D.characters.enemies.bandit.parts));
  ok(label + ': roles = schedules', same(D.roles, json('data/schedules.json').roles));

  // Bestehende Daten unveraendert
  ok(label + ': spots', Array.isArray(D.spots) && D.spots.length === 257);
  ok(label + ': items', D.items.length === 56);
  ok(label + ': skills', D.skills.length === 90);
  ok(label + ': quests', D.quests.length === 89);
  ok(label + ': dialogs', D.dialogs && typeof D.dialogs === 'object' && Object.keys(D.dialogs).length === DLG);
  ok(label + ': bosses', Array.isArray(D.bosses) && D.bosses.length === 5);
  ok(label + ': dungeons', Array.isArray(D.dungeons) && D.dungeons.length === 4);
  ok(label + ': wildlife ausgepackt', !!(D.wildlife && D.wildlife.species));
  ok(label + ': events ausgepackt', !!(D.events && D.events.kinds && typeof D.events.kinds === 'object'));

  // Konflikte dokumentiert
  const conf = SW.dataConflicts || [];
  const anyConf = k => conf.some(x => String(x).slice(-(k.length + 1)) === '.' + k);
  ok(label + ': Konflikt enemies dokumentiert', anyConf('enemies'), conf);
  ok(label + ': Konflikt roles dokumentiert', anyConf('roles'), conf);
  ok(label + ': Konflikt version dokumentiert', anyConf('version'), conf);
}

console.log('== Buendel, index.json-Reihenfolge ==');
check('bundle', runBundle(false));
console.log('\n== Buendel, umgekehrte Reihenfolge ==');
check('bundle-rev', runBundle(true));
console.log('\n== XHR, index.json-Reihenfolge ==');
check('xhr', runXhr(false));
console.log('\n== XHR, umgekehrte Reihenfolge ==');
check('xhr-rev', runXhr(true));

console.log('\n' + pass + ' ok, ' + fail + ' fehlgeschlagen');
if (fail) process.exit(1);
