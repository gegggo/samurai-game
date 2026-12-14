'use strict';
// Node-Pruefung fuer Phase 5: Tagesablaeufe und Figuren-Varianten ohne Browser.
// Kein Three.js, kein DOM. Aufruf: node tests/characters_runtime.js
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const schedules = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/schedules.json'), 'utf8'));
const characters = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/characters.json'), 'utf8'));
const SW = { version: '0.99.30', Data: { schedules: schedules, characters: characters } };
const ctx = { window: {}, console: console, Math: Math, JSON: JSON, isFinite: isFinite, SW: SW };
ctx.window.SW = SW;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/schedules.js'), 'utf8'), ctx, { filename: 'js/schedules.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, '3d/js/rigvariants.js'), 'utf8'), ctx, { filename: '3d/js/rigvariants.js' });
const S = SW.Schedules, R = SW.RigVariants;

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('ok  ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); }
}
const near = (a, b, e) => Math.abs(a - b) <= e;
const finite = v => typeof v === 'number' && isFinite(v);

// ---- Daten -------------------------------------------------------------
ok('Daten: Standard, Gruppen, Rollen', !!(schedules.default && schedules.groups && schedules.roles));
const roleNames = Object.keys(schedules.roles);
ok('Daten: mindestens 30 Rollen', roleNames.length >= 30, roleNames.length);
ok('Daten: Charakterrollen und Gegner', Object.keys(characters.roles).length > 20 && Object.keys(characters.enemies).length >= 9);

// ---- Tagesablauf -------------------------------------------------------
const smith = { id: 'n_smith', role: 'smith', x: 100, y: 200 };
const at = (npc, h, d) => S.state(npc, h, d === undefined ? 3 : d);
ok('smither arbeitet um 9', at(smith, 9).activity === 'work', at(smith, 9));
ok('smith isst um 12.5', at(smith, 12.5).activity === 'eat');
ok('smith schlaeft um 2', at(smith, 2).activity === 'sleep');
ok('smith redet um 19.5', at(smith, 19.5).activity === 'talk');
ok('Rolle bleibt erhalten', at(smith, 9).role === 'smith');

let bad = [];
for (const role of roleNames) {
  for (let h = 0; h < 24; h++) {
    const st = S.state({ id: 'probe_' + role, role: role, x: 10, y: 10 }, h + .5, 1);
    if (S.activities().indexOf(st.activity) < 0) bad.push({ role: role, h: h, why: 'activity', v: st.activity });
    else if (!finite(st.anchor.x) || !finite(st.anchor.y)) bad.push({ role: role, h: h, why: 'anchor' });
    else if (!finite(st.radius) || st.radius <= 0) bad.push({ role: role, h: h, why: 'radius' });
    else if (!finite(st.speed) || st.speed < 0 || st.speed > 2) bad.push({ role: role, h: h, why: 'speed', v: st.speed });
  }
}
ok('alle Rollen, alle 24 Stunden gueltig', bad.length === 0, bad.slice(0, 4));

const a1 = JSON.stringify(at(smith, 9, 4)), a2 = JSON.stringify(at(smith, 9, 4));
ok('gleicher Tag = gleiche Entscheidung', a1 === a2);
ok('verschiedene NPCs streuen die Ankerpunkte', S.state({ id: 'n_smith2', role: 'smith', x: 100, y: 200 }, 15, 4).anchor.x !==
  S.state({ id: 'n_smith', role: 'smith', x: 100, y: 200 }, 15, 4).anchor.x);

const cov = S.coverage();
ok('Standardtag hat Arbeit, Essen, Schlafen', cov.counts.work > 0 && cov.counts.eat > 0 && cov.counts.sleep > 0, cov.counts);
ok('Standardtag deckt 24 Stunden', cov.hours.length === 24);

// ---- step --------------------------------------------------------------
const w1 = at(smith, 9).anchor.x, s1 = S.step(smith, .5, 9);
ok('step liefert Zahlen', finite(s1.dx) && finite(s1.dy) && finite(s1.speed));
ok('step bleibt unter Geschwindigkeit mal dt', Math.hypot(s1.dx, s1.dy) <= s1.speed * .25 + 1e-6, s1);
ok('step bewegt nicht im Schlaf', S.step(smith, .5, 2).moving === false);
ok('step-Ziel kommt aus dem Zustand', near(s1.anchor.x, S.state(smith, 9, 0).anchor.x, 1e-9), { step: s1.anchor.x, state: S.state(smith, 9, 0).anchor.x });

// ---- Wetter ------------------------------------------------------------
SW.Weather = { kind: 'storm' };
const withHome = { id: 'n_farmer', role: 'farmer', x: 0, y: 0, home: { inside: { x: 1, y: 1 } } };
ok('Sturm schickt den Bauern ins Haus', S.state(withHome, 9).inside === true);
const noHome = { id: 'n_farmer2', role: 'farmer', x: 0, y: 0 };
const shelter = S.state(noHome, 9);
ok('Sturm ohne Haus = Deckung, kein Laufen', shelter.covered === true && shelter.speed === 0 && shelter.activity === 'shelter', shelter);
SW.Weather = { kind: 'clear' };
ok('klares Wetter laesst arbeiten', S.state(noHome, 9).activity === 'work');

// ---- Varianten ---------------------------------------------------------
const kinds = ['npc', 'smith', 'bandit', 'ronin', 'samurai', 'shadow', 'elite', 'oni', 'player', 'unknown', 'n_weapon'];
let styleBad = [];
for (const k of kinds) {
  for (let s = 0; s < 100; s++) {
    const st = R.style(k, s);
    if (!/^#[0-9a-f]{6}$/i.test(st.tint)) styleBad.push({ k: k, s: s, why: 'tint', v: st.tint });
    else if (!Array.isArray(st.parts)) styleBad.push({ k: k, s: s, why: 'parts' });
    else if (!finite(st.scale) || st.scale < .8 || st.scale > 1.3) styleBad.push({ k: k, s: s, why: 'scale', v: st.scale });
    for (const p of st.parts) if (characters.partKinds.indexOf(p.kind) < 0 || !/^#[0-9a-f]{6}$/i.test(p.color)) styleBad.push({ k: k, s: s, why: 'part', v: p });
  }
}
ok('style: 10 Arten x 100 Saaten gueltig', styleBad.length === 0, styleBad.slice(0, 3));
ok('style ist deterministisch', JSON.stringify(R.style('bandit', 7)) === JSON.stringify(R.style('bandit', 7)));
ok('style variiert mit der Saat', JSON.stringify(R.style('bandit', 7)) !== JSON.stringify(R.style('bandit', 8)));

ok('apply(null) faellt still aus', R.apply(null, R.style('npc', 1)) === false);
ok('apply ohne THREE faellt still aus', R.apply({ traverse: function () { } }, R.style('npc', 1)) === false);
ok('clear(null) faellt still aus', R.clear(null) === false);

const plain = R.playerLook({});
ok('playerLook ohne Ausruestung = cloth', plain.key === 'cloth');
ok('playerLook mit Ruestung = armor', R.playerLook({ armor: 'armor_x' }).key === 'armor');
ok('playerLook mit Himmelsklinge = celestial', R.playerLook({ main: "blade_heaven" }).key === 'celestial');
const p2 = R.palette2d('ronin', 4);
ok('palette2d liefert drei Farben', /^#/.test(p2.robe) && /^#/.test(p2.hat) && /^#/.test(p2.trim), p2);

console.log('\n' + pass + ' ok, ' + fail + ' fehlgeschlagen');
if (fail) process.exit(1);
