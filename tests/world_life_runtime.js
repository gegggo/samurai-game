'use strict';
// Node-Harness fuer Phase 7 (Tiere, Ereignisse, Wetter). Kein Browser, kein Playwright:
// laedt die echten Welt- und Layoutdateien in einer VM und prueft Verhalten und Daten.
// Aufruf: node tests/world_life_runtime.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.dirname(__dirname);
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const j = p => JSON.parse(read(p));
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
const run = (f) => vm.runInContext(read(f), ctx, { filename: f });
const get = (e) => vm.runInContext(e, ctx);

for (const f of ['js/config.js', 'js/layout.js', 'js/layout-sakura.js', 'js/layout-fortress.js', 'js/layout-mist.js',
  'js/layout-landmass.js', 'js/layout-frontier.js', 'js/layout-interstice.js', 'js/layout-gap-temples.js',
  'js/layout-coastline.js', 'js/layout-sunset.js', 'js/layout-amber.js', 'js/layout-petal.js',
  'js/layout-tide.js', 'js/layout-saltwind.js', 'js/layout-emberfall.js', 'js/world.js']) run(f);

const world = get('SW.World'), wildlifeData = j('data/wildlife.json'), eventsData = j('data/events.json'), items = j('data/items.json');
const worldData = j('data/world.json');
ctx.SW = get('SW');
ctx.SW.Data = { wildlife: wildlifeData.wildlife, events: eventsData.events, world: worldData, npcs: worldData.npcs, items: items };
ctx.SW.Time = { h: 12, day: 1, period: () => 'noon' };
ctx.SW.Inv = { coins: 0, add() { return true; } };
ctx.SW.Player = { x: 0, y: 0 };
run('js/seasons.js'); run('js/weather.js'); run('3d/js/animals3d.js'); run('js/wildlife.js'); run('js/events.js');

const Wild = get('SW.Wildlife'), Ev = get('SW.Events'), Wea = get('SW.Weather');

// ---- Daten -------------------------------------------------------------
const species = wildlifeData.wildlife.species, kinds = eventsData.events.kinds;
check('Daten: 6 Tierarten', species.length === 6, species.length);
check('Daten: alle Arten mit Regionen', species.every(s => s.regions.length && s.regions.every(r => r >= 0 && r < 32)));
check('Daten: alle Arten mit Farbe und Groesse', species.every(s => /^#[0-9a-f]{6}$/i.test(s.body) && s.size > 0));
const ids = kinds.map(k => k.id), kindNames = kinds.map(k => k.kind);
check('Daten: Ereignis-IDs eindeutig', new Set(ids).size === ids.length);
check('Daten: Ereignis-Arten eindeutig', new Set(kindNames).size === kindNames.length);
check('Daten: Ereignisse mit Text', kinds.every(k => typeof k.textKey === 'string'));
check('Daten: Ereignis-Regionen gueltig', kinds.every(k => k.regions.every(r => r >= 0 && r < 32)));
check('Daten: Ereignis-Stunden gueltig', kinds.every(k => k.hours[0] >= 0 && k.hours[1] <= 24 && k.hours[0] < k.hours[1]));
check('Daten: Belohnungsitem existiert', kinds.every(k => !k.reward || !k.reward.item || items.items.some(i => i.id === k.reward.item)));
check('Daten: Texte DE/EN vorhanden', kinds.every(k => {
  const en = ctx.SW.TEXT.en[k.textKey], de = ctx.SW.TEXT.de && ctx.SW.TEXT.de[k.textKey];
  return !!en && !!de && en !== k.textKey && de !== k.textKey;
}));

// ---- Tiere -------------------------------------------------------------
const n = Wild.reset();
check('Tiere: erzeugt', n > 30, n);
check('Tiere: alle Positionen endlich', Wild.list.every(a => isFinite(a.x) && isFinite(a.y)));
check('Tiere: alle auf Land', Wild.list.every(a => {
  const T = world.T, t = world.t(Math.floor(a.x), Math.floor(a.y));
  return t !== T.WATER && t !== T.DEEP && t !== T.SEA && t !== T.LAVA && t !== T.ROCK && t !== T.WALL && t !== T.BRIDGE && !world.solid(Math.floor(a.x), Math.floor(a.y));
}));
const first = Wild.list.map(a => [a.id, a.x.toFixed(3), a.y.toFixed(3)].join(':'));
Wild.reset();
const second = Wild.list.map(a => [a.id, a.x.toFixed(3), a.y.toFixed(3)].join(':'));
check('Tiere: deterministisch', first.join('|') === second.join('|'));

ctx.SW.Time.h = 12;
let deer = Wild.list.filter(a => a.kind === 'deer')[0];
ctx.SW.Player = { x: deer.x + 1.2, y: deer.y };
Wild.tick(0.2, ctx.SW.Player);
check('Tiere: Flucht bei Naehe', deer.state === 'flee', deer.state);
const d0 = Math.hypot(deer.x - ctx.SW.Player.x, deer.y - ctx.SW.Player.y);
for (let i = 0; i < 12; i++) Wild.tick(0.2, ctx.SW.Player);
const d1 = Math.hypot(deer.x - ctx.SW.Player.x, deer.y - ctx.SW.Player.y);
check('Tiere: Flucht entfernt sich', d1 > d0, d0.toFixed(2) + ' -> ' + d1.toFixed(2));
const states = { rest: 1, wander: 1, flee: 1 };
let nan = false, outside = false;
for (let hh = 0; hh < 24; hh++) {
  ctx.SW.Time.h = hh;
  ctx.SW.Player = { x: deer.hx, y: deer.hy };
  for (let s = 0; s < 5; s++) Wild.tick(0.25, ctx.SW.Player);
  for (const a of Wild.list) {
    if (!isFinite(a.x) || !isFinite(a.y) || !isFinite(a.dir) || !isFinite(a.phase)) nan = true;
    if (!states[a.state]) outside = true;
    if (Math.hypot(a.x - a.hx, a.y - a.hy) > 40) outside = true;
  }
}
check('Tiere: 24 Stunden ohne NaN', !nan);
check('Tiere: Zustaende und Heimradius', !outside);
const awakeNight = Wild.list.filter(a => a.awake && a.kind !== 'fox' && a.kind !== 'rabbit' && a.kind !== 'boar').length;
check('Tiere: Tagtiere nachts inaktiv', awakeNight === 0, awakeNight);
check('Tiere: near() findet Tiere', Wild.near(deer.hx, deer.hy, 100).length > 0);
const wsave = Wild.dump(), wa = Wild.list[0], wax = wa.x;
check('Tiere: Spielstand enthaelt alle Tiere', wsave.list.length === Wild.list.length);
wa.x = -50; wa.y = -50;
check('Tiere: Laden stellt Position wieder her', Wild.load(wsave) && Math.abs(wa.x - wax) < .02, wa.x);

// ---- Ereignisse --------------------------------------------------------
Ev.reset();
const c0 = world.CEN[0];
ctx.SW.Time.day = 1; ctx.SW.Time.h = 19;
let e = Ev.trigger('ambush', c0[0] + 2, c0[1] + 2);
check('Ereignis: ausgeloest', !!e && e.kind === 'bandit_ambush', e && e.kind);
check('Ereignis: Text uebersetzt', !!e && ctx.SW.t(e.textKey) !== e.textKey);
check('Ereignis: npcIds ist Liste', !!e && Array.isArray(e.npcIds));
check('Ereignis: gleiche Art am selben Tag gesperrt', Ev.trigger('ambush', c0[0], c0[1]) === null);
const coins0 = ctx.SW.Inv.coins;
const res = Ev.resolve(e.id);
check('Ereignis: aufloesen mit Belohnung', res.ok && ctx.SW.Inv.coins === coins0 + 16, JSON.stringify(res));
check('Ereignis: nach Aufloesen leer', Ev.active() === null && Ev.resolve(e.id).ok === false);
ctx.SW.Time.day = 2;
const e2 = Ev.trigger('ambush', c0[0], c0[1]);
check('Ereignis: neuer Tag, wieder erlaubt', !!e2);
Ev.resolve(e2.id);
ctx.SW.Time.h = 12; ctx.SW.Time.day = 3;
check('Ereignis: Stundenfenster beachtet', Ev.trigger('ambush', c0[0], c0[1]) === null);
// Automatischer Lauf: nach Ablauf verschwindet das Ereignis.
Ev.reset(); ctx.SW.Time.h = 12;
const camp = Ev.trigger('camp', world.CEN[7][0], world.CEN[7][1]);
check('Ereignis: Camp rund um die Uhr', !!camp);
for (let i = 0; i < 400 && Ev.active(); i++) Ev.tick(0.25, { x: world.CEN[7][0], y: world.CEN[7][1] });
check('Ereignis: laeuft nach ttl ab', Ev.active() === null);
check('Ereignis: debug() liefert Zahlen', typeof Ev.debug().kinds === 'number');
Ev.reset(); ctx.SW.Time.day = 5; ctx.SW.Time.h = 19;
const es = Ev.trigger('ambush', world.CEN[7][0], world.CEN[7][1]), esave = Ev.dump();
check('Ereignis: Spielstand enthaelt das Ereignis', !!es && esave.cur && esave.cur.id === es.id);
Ev.resolve(es.id);
check('Ereignis: Laden stellt das Ereignis wieder her', Ev.load(esave) && !!Ev.active() && Ev.active().kind === 'bandit_ambush');
Ev.resolve(Ev.active().id);

// ---- Wetter ------------------------------------------------------------
ctx.SW.Player = { x: 870, y: 1170 };
let wnan = false, kindsOk = true;
for (let d = 0; d < 9; d++) {
  ctx.SW.Time.day = d;
  for (let hh = 0; hh < 24; hh += 4) {
    ctx.SW.Time.h = hh;
    Wea.update(0.2);
    const s = Wea.state();
    if (!isFinite(s.intensity) || !isFinite(s.wind) || !isFinite(s.wet) || !isFinite(s.lightning)) wnan = true;
    if (s.intensity < 0 || s.intensity > 1 || s.wet < 0 || s.wet > 1) kindsOk = false;
    if (Wea.KINDS.indexOf(s.kind) < 0) kindsOk = false;
  }
}
check('Wetter: Zustand endlich', !wnan);
check('Wetter: Werte im Bereich', kindsOk);
Wea.update(0.2);
ctx.SW.Time.day = 9; ctx.SW.Time.h = 22;
Wea.update(0.2); // Region/Tag setzen, sonst wuerfelt der naechste Schritt das Wetter neu
Wea.load({ kind: 'storm', int: 1, wind: .6, day: ctx.SW.Time.day });
let flash = 0, coverSnow = 0;
for (let i = 0; i < 80; i++) { Wea.update(0.1); flash = Math.max(flash, Wea.lightning()); }
check('Wetter: Sturm erzeugt Blitze', flash > 0, flash);
Wea.load({ kind: 'snow', int: 1, wind: 0, day: ctx.SW.Time.day, cover: 0 });
for (let i = 0; i < 120; i++) Wea.update(0.1);
coverSnow = Wea.snowCover();
check('Wetter: Schneedecke waechst', coverSnow > 0 && coverSnow <= 1, coverSnow);
const sv = Wea.save();
check('Wetter: Speicherwerte vollstaendig', Number.isFinite(sv.cover) && Number.isFinite(sv.int));

// ---- 3D-Geometrie (Three.js lokal, ohne Browser) ---------------------
const c3 = {
  console, Math, Date, JSON, Object, Array, Number, String, Boolean, isFinite, Float32Array, Uint8Array,
  Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, ArrayBuffer, DataView, Map, Set, WeakMap,
  Promise, Error, TypeError, RangeError, Symbol, Reflect, Proxy,
  window: {}, self: {}, document: { createElementNS: () => ({ getContext: () => null, style: {} }), createElement: () => ({ getContext: () => null, style: {} }) },
  navigator: { userAgent: 'node' }, addEventListener() {}, performance: { now: () => 0 }
};
c3.window = c3; c3.self = c3; c3.globalThis = c3; c3.SW = {};
vm.createContext(c3);
const run3 = (f) => vm.runInContext(read(f), c3, { filename: f });
run3('3d/vendor/three.min.js');
c3.window.THREE = vm.runInContext('THREE', c3);
run3('3d/js/animals3d.js');
vm.runInContext('var SP=' + JSON.stringify(species), c3);
const geo = vm.runInContext(`(function () {
  var out = [];
  for (var i = 0; i < SP.length; i++) {
    var p = SW.Animals3D.build(SP[i]);
    var tris = 0, nan = false;
    if (p) [p.body, p.head].forEach(function (g) {
      var a = g.attributes.position.array; tris += a.length / 9;
      for (var k = 0; k < a.length; k++) if (!isFinite(a[k])) nan = true;
      if (!g.attributes.color || !g.attributes.normal) nan = true;
    });
    out.push({ id: SP[i].id, tris: Math.round(tris), nan: nan, height: p ? p.height : 0 });
  }
  return out;
})()`, c3);
check('3D: alle sechs Arten gebaut', geo.length === 6 && geo.every(g => g.tris > 60));
check('3D: keine NaN in der Geometrie', geo.every(g => !g.nan));
check('3D: Groesse passt zu den Daten', geo.every((g, i) => Math.abs(g.height - species[i].size) < 1e-6));
check('3D: niedrige Dreieckszahl (je unter 400)', geo.every(g => g.tris < 400), JSON.stringify(geo.map(g => g.tris)));

console.log('\n' + ok + ' / ' + (ok + bad) + ' Checks bestanden');
if (bad) process.exit(1);
