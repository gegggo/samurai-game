'use strict';
// Node-Harness (0.99.35): Save-Migration v3 -> v4, Umgebungs-Audio ohne WebAudio,
// Audio-Cues und CSS-Grundregeln. Kein Browser, kein Netz.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('PASS ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + ': ' + (e && e.message ? e.message : e)); }
}
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || '') + ' ' + JSON.stringify(a) + ' != ' + JSON.stringify(b)); }
function ok(v, msg) { if (!v) throw new Error(msg || 'not true'); }

const store = {};
const sandbox = {
  console, JSON, Math, Date, Number, Object, Array, String, Boolean, Error,
  parseInt, parseFloat, isFinite, isNaN,
  setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  document: { hidden: false, addEventListener() {} },
  window: { addEventListener() {} }
};
sandbox.globalThis = sandbox;
sandbox.SW = {
  version: '0.99.99', TEXT: { en: {} }, t: k => k,
  Data: { balance: { edition: 'lite', xpMul: 36, editions: { lite: { cap: 50 } } } }
};
sandbox.window.SW = sandbox.SW;
vm.createContext(sandbox);
for (const f of ['js/progress.js', 'js/audio.js', 'js/ambience.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
}
const SW = sandbox.SW;

// ---- 1) Migration v3 -> v4 ------------------------------------------------
const v3 = {
  v: 3, char: { level: 7, xp: 3, pts: { hp: 2 } }, inv: { coins: 321, bag: { herb: 2 } },
  q: { main_seals: 'done' }, skills: { un: ['a'], ess: 4 }, shr: { on: [1, 2] },
  pos: { x: 100.5, y: 200.25 }, defeated: ['e1'], pt: 99, custom: { keep: true }
};
const before = JSON.parse(JSON.stringify(v3));
let m4 = null;
check('Save.migrate: v3 -> v4 mit allen alten Feldern', () => {
  m4 = SW.Save.migrate(v3);
  ok(m4, 'null');
  eq(m4.v, 4, 'v');
  eq(m4.char, before.char, 'char'); eq(m4.inv, before.inv, 'inv');
  eq(m4.q, before.q, 'q'); eq(m4.skills, before.skills, 'skills');
  eq(m4.shr, before.shr, 'shr'); eq(m4.pos, before.pos, 'pos');
  eq(m4.defeated, before.defeated, 'defeated'); eq(m4.pt, 99, 'pt');
  eq(m4.custom, { keep: true }, 'custom');
});
check('Save.migrate: neue Felder als leere Objekte', () => {
  for (const k of ['dungeons', 'events', 'wildlife', 'characters']) ok(m4[k] && typeof m4[k] === 'object' && !Array.isArray(m4[k]), k);
});
check('Save.migrate: Original bleibt unverändert', () => eq(v3, before, 'input'));
check('Save.migrate: v4 bleibt v4, Felder bleiben', () => {
  const x = SW.Save.migrate({ v: 4, dungeons: { d1: 1 }, events: { e: 2 }, wildlife: { w: [1] }, characters: { c: 'x' } });
  eq(x.v, 4, 'v'); eq(x.dungeons, { d1: 1 }, 'dungeons'); eq(x.characters, { c: 'x' }, 'characters');
});
check('Save.migrate: v1/v2 laufen bis v4 durch', () => {
  const a = SW.Save.migrate({ v: 1 }), b = SW.Save.migrate({ v: 2, pos: { x: 1, y: 2 } });
  eq(a.v, 4, 'v1'); eq(b.v, 4, 'v2'); eq(b.pos, { x: 1, y: 2 }, 'pos');
});
check('Save.migrate: leer, Garbage, zu neu -> null', () => {
  for (const v of [null, undefined, 0, '', 'x', {}, { v: 'x' }, { v: 99 }, [1, 2]]) ok(SW.Save.migrate(v) === null, JSON.stringify(v));
});
check('Save.migrate: JSON-Roundtrip verlustfrei und stabil', () => {
  const out = SW.Save.migrate(JSON.parse(JSON.stringify(m4)));
  eq(out, m4, 'roundtrip'); eq(SW.Save.migrate(out), out, 'stable');
});

// ---- 2) Audio ohne WebAudio ----------------------------------------------
check('Audio: kein AudioContext -> unlock false, kein Wurf', () => {
  ok(SW.Audio.unlock() === false, 'unlock');
  eq(SW.Audio.play('door'), false, 'door'); eq(SW.Audio.play('step'), false, 'step');
  eq(SW.Audio.play('thunder'), false, 'thunder'); eq(SW.Audio.texture('wind'), false, 'wind');
});
check('Audio: Cues vorhanden, unbekannter Cue false', () => {
  for (const k of ['door', 'interact', 'parry', 'thunder', 'step']) eq(SW.Audio.play(k), false, k);
  eq(SW.Audio.play('gibtsnicht'), false, 'unknown');
});
check('Audio: Lautstärke und Schalter bleiben funktionsfähig', () => {
  SW.Audio.setVolume(0.4); eq(Math.round(SW.Audio.volume * 10) / 10, 0.4, 'volume');
  SW.Audio.setSfx(false); eq(SW.Audio.sfxEnabled, false, 'sfx off'); SW.Audio.setSfx(true); eq(SW.Audio.sfxEnabled, true, 'sfx on');
  ok(SW.Audio.ambienceEnabled === true, 'ambience flag');
});

// ---- 3) Ambience ---------------------------------------------------------
check('Ambience: Bett fuer alle 32 Regionen und 4 Tageszeiten', () => {
  for (let r = 0; r < 32; r++) for (const h of [0, 6, 12, 21]) {
    const b = SW.Ambience.bedFor(r, h, '');
    ok(typeof b === 'string' && b.length > 2, r + '@' + h);
  }
});
check('Ambience: Wetter ueberlagert, Hoehle bleibt Hoehle', () => {
  eq(SW.Ambience.bedFor(8, 12, 'storm'), 'cave', 'cave');
  eq(SW.Ambience.bedFor(0, 12, 'snow'), 'snow', 'snow');
  eq(SW.Ambience.bedFor(0, 12, 'storm'), 'peaks', 'storm');
});
check('Ambience: state liefert sinnvolle Werte ohne Welt', () => {
  const s = SW.Ambience.state();
  ok(['bed', 'region', 'hour', 'night', 'weather', 'muted', 'playing'].every(k => k in s), 'keys');
  ok(typeof s.bed === 'string' && s.bed.length > 2, 'bed');
});
check('Ambience: tick ohne Audio und ohne Welt wirft nicht', () => {
  for (let i = 0; i < 40; i++) SW.Ambience.tick(0.25);
  SW.Ambience.setMuted(true); SW.Ambience.tick(1);
  const s = SW.Ambience.state(); ok(s.muted === true, 'muted');
  SW.Ambience.setMuted(false); SW.Ambience.tick(1); SW.Ambience.stop(); ok(SW.Ambience.state().playing === false, 'stopped');
});
check('Ambience: muted -> kein Wurf, kein Zustandsverlust', () => {
  SW.Ambience.setMuted(true);
  for (let i = 0; i < 10; i++) SW.Ambience.tick(2);
  ok(SW.Ambience.state().muted === true, 'muted');
  SW.Ambience.setMuted(false);
});

// ---- 4) CSS-Grundregeln --------------------------------------------------
const css = fs.readFileSync(path.join(root, 'css/main.css'), 'utf8');
const tail = css.slice(css.indexOf('0.99.35: Querformat'));
check('CSS: neuer Block ohne !important', () => ok(tail.length > 100 && !tail.includes('!important'), 'important'));
check('CSS: Safe-Area vorhanden', () => ok(css.includes('env(safe-area-inset'), 'safe-area'));
function bodiesFor(sel) {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(esc + '\\s*\\{([^}]*)\\}', 'g'), out = [];
  let m; while ((m = re.exec(css))) out.push(m[1]);
  return out;
}
function ruleFor(sel) { return bodiesFor(sel).join('\n'); }
check('CSS: feste Bedienelemente beachten die Safe-Area', () => {
  const ids = ['#mini', '#menu-btn', '#banner', '#menu', '#menu-close', '#act-btn', '#compass', '#death-screen', '#world-jump', '#cb-block', '#cb-attack', '#cb-heavy', '#cb-special', '#cb-dodge', '#cb-ranged', '#cb-lock'];
  const bad = ids.filter(id => !/safe-area/.test(ruleFor(id)) && !/inset:\s*0/.test(ruleFor(id)));
  ok(bad.length === 0, 'ohne safe-area: ' + bad.join(' '));
});
check('CSS: Touch-Mindestgroessen', () => {
  ok(/\.btn\s*{[^}]*min-height:\s*44px/.test(css), '.btn');
  ok(/\.cell\s*{[^}]*min-height:\s*56px/.test(css), '.cell');
  for (const id of ['#cb-block', '#cb-attack', '#cb-heavy', '#cb-special', '#cb-dodge', '#cb-ranged', '#cb-lock', '#menu-btn', '#menu-close']) {
    const r = ruleFor(id);
    const w = /width:\s*(\d+)px/.exec(r), h = /height:\s*(\d+)px/.exec(r);
    if (w) ok(+w[1] >= 44, id + ' width ' + w[1]);
    if (h) ok(+h[1] >= 44, id + ' height ' + h[1]);
  }
});
check('CSS: Dialogtext lesbar und umbrechbar', () => {
  ok(/\.dlgtext\s*{[^}]*font-size:\s*17px/.test(css), 'font'); ok(/overflow-wrap:\s*anywhere/.test(css), 'wrap');
});

console.log('\n' + pass + ' pass, ' + fail + ' fail');
process.exit(fail ? 1 : 0);
