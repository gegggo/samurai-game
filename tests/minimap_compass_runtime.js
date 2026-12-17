'use strict';
// Node-Harness (0.99.60): Minimap dreht mit der Blickrichtung, Himmelsrichtungen
// liegen am Kartenrand, Koordinaten haben keinen Hintergrund. Kein Browser, kein Netz.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('PASS ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + ': ' + (e && e.message ? e.message : e)); }
}
function ok(v, msg) { if (!v) throw new Error(msg || 'not true'); }

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/main.css'), 'utf8');
const cfg = fs.readFileSync(path.join(root, 'js/config.js'), 'utf8');
const uiSrc = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8');
const ver = (/version:\s*'([^']+)'/.exec(cfg) || [])[1] || '';

// --- DOM- und Canvas-Attrappe: echtes ui.js zeichnen lassen -------------------
const els = {};
const calls = [];
function el(id) {
  const e = {
    id: id || '', style: { setProperty() {} }, dataset: {}, innerHTML: '', textContent: '',
    clientWidth: 104, clientHeight: 104, width: 0, height: 0, children: [],
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, v) { (v === undefined ? !this._s.has(c) : v) ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    appendChild(c) { this.children.push(c); if (c.id) els[c.id] = c; return c; },
    addEventListener() {}, setAttribute() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 104, height: 104 }; },
    remove() {}, querySelector() { return el(''); }, getContext() { return (typeof ctx !== 'undefined' ? ctx : null); }
  };
  return e;
}
['mini', 'menu', 'menu-panel', 'menu-close', 'menu-btn', 'menu-tabs', 'banner'].forEach(id => { els[id] = el(id); });
els.mini.clientWidth = 104;
const ctx = new Proxy({}, {
  get(t, k) {
    if (k === 'canvas') return els.mini;
    if (!(k in t)) t[k] = (...a) => {
      calls.push([k, ...a]);
      if (k === 'createImageData') return { data: new Uint8ClampedArray(a[0] * a[1] * 4) };
      if (k === 'getImageData') return { data: new Uint8ClampedArray(4) };
      return undefined;
    };
    return t[k];
  },
  set(t, k, v) { t[k] = v; return true; }
});
const document = { getElementById: id => els[id] || null, createElement: () => el(), createElementNS: () => el(), body: el('body') };
const T = { SEA: 0, DEEP: 1, WATER: 2, LAVA: 3, SAND: 4, PATH: 5, BRIDGE: 6 };
const W = { WIDTH: 8000, HEIGHT: 5200, POI: [], regionAt: () => 0, terrain: () => 0, T: T,
  PAL: [[1, 2, 3], [4, 5, 6], [7, 8, 9], [1, 1, 1], [2, 2, 2], [3, 3, 3], [4, 4, 4]], terrainRegionAt: () => 0, roads: [] };
const SW = {
  CFG: { OV: 8 }, World: W, t: k => k, dpr: 1, TEXT: { en: {}, de: {} }, Input: {}, Seasons: null,
  Save: { touch() {} }, Time: { period: () => '' },
  Shrines: { list: [], isFound: () => false, isOn: () => false },
  Player: { x: 1200, y: 1300, face: -Math.PI / 2, stamina: 100, maxStamina: 100 }
};
const sandbox = {
  console, Math, JSON, Set, Map, Object, Array, Number, String, Boolean, Error,
  parseInt, parseFloat, isFinite, isNaN, setTimeout, clearTimeout,
  document, window: { addEventListener() {}, visualViewport: null }, SW
};
sandbox.globalThis = sandbox;
sandbox.window.SW = SW;
vm.createContext(sandbox);
vm.runInContext(uiSrc, sandbox, { filename: 'js/ui.js' });
const U = SW.UI;
U.init();

const apply = (rot, vx, vy) => ({ x: vx * Math.cos(rot) - vy * Math.sin(rot), y: vx * Math.sin(rot) + vy * Math.cos(rot) });
const DIRS = ['dir_0', 'dir_2', 'dir_4', 'dir_6'];
function lastCompass() {
  const out = {};
  calls.filter(c => c[0] === 'fillText' && DIRS.includes(c[1])).forEach(c => { out[c[1]] = { x: Math.round(c[2]), y: Math.round(c[3]) }; });
  return out;
}

check('Helfer geladen: miniRot, angleStep, compassAt', () => {
  ok(typeof U.miniRot === 'function' && typeof U.angleStep === 'function' && typeof U.compassAt === 'function', 'fehlt');
});
check('Blickrichtung liegt nach der Drehung oben (N, O, S, W)', () => {
  for (const face of [-Math.PI / 2, 0, Math.PI / 2, Math.PI, -2.2, 1.1]) {
    const p = apply(U.miniRot(face), Math.cos(face), Math.sin(face));
    ok(Math.abs(p.x) < 1e-9 && Math.abs(p.y + 1) < 1e-9, 'face ' + face + ' -> ' + JSON.stringify(p));
  }
});
check('Karte dreht mit: Blick nach Osten legt Norden nach links', () => {
  const n = apply(U.miniRot(0), 0, -1);
  ok(Math.abs(n.x + 1) < 1e-9 && Math.abs(n.y) < 1e-9, JSON.stringify(n));
  const n2 = apply(U.miniRot(-Math.PI / 2), 0, -1);
  ok(Math.abs(n2.x) < 1e-9 && Math.abs(n2.y + 1) < 1e-9, JSON.stringify(n2));
});
check('Aktive Himmelsrichtung: compassAt ordnet N/O/S/W korrekt zu', () => {
  ok(U.compassAt(-Math.PI / 2) === 'dir_0', 'N');
  ok(U.compassAt(0) === 'dir_2', 'O');
  ok(U.compassAt(Math.PI / 2) === 'dir_4', 'S');
  ok(U.compassAt(Math.PI) === 'dir_6', 'W');
  ok(U.compassAt(-Math.PI / 2 + Math.PI * 2) === 'dir_0', 'N + 2PI');
  ok(U.compassAt(Math.PI + .2) === 'dir_6', 'W nahe');
});
check('Weiches Drehen: kuerzester Weg ueber die Naht bei +-PI', () => {
  const cur = Math.PI - .1, target = -Math.PI + .1;
  const mid = U.angleStep(cur, target, .5);
  ok(Math.abs(mid - Math.PI) < 1e-9, String(mid));
  let a = 0, target2 = Math.PI / 2;
  for (let i = 0; i < 200; i++) a = U.angleStep(a, target2, .2);
  ok(Math.abs(a - target2) < .01, String(a));
});
check('Minimap zeichnet gedreht (Blick Nord): N oben, O rechts, S unten, W links', () => {
  U.update(.05);
  const c = lastCompass();
  ok(c.dir_0 && c.dir_0.y < 20 && Math.abs(c.dir_0.x - 52) <= 2, 'N oben ' + JSON.stringify(c));
  ok(c.dir_2 && c.dir_2.x > 84 && Math.abs(c.dir_2.y - 52) <= 2, 'O rechts ' + JSON.stringify(c));
  ok(c.dir_4 && c.dir_4.y > 84, 'S unten ' + JSON.stringify(c));
  ok(c.dir_6 && c.dir_6.x < 20, 'W links ' + JSON.stringify(c));
  const rots = calls.filter(q => q[0] === 'rotate').map(q => q[1]);
  ok(rots.some(r => Math.abs(r) < 1e-9), 'keine Drehung bei Nordblick');
  const posText = document.body.children.filter(e => e.id === 'pos').map(e => e.textContent).join('');
  ok(/^X \d+ · Z \d+ · Y \d+$/.test(posText), 'Koordinatentext: ' + posText);
});
check('Minimap dreht (Blick Ost): Karte dreht -90 Grad, O oben, N links, S rechts, W unten', () => {
  calls.length = 0;
  SW.Player.face = 0;
  for (let i = 0; i < 30; i++) U.update(.05);
  const c = lastCompass();
  ok(c.dir_2 && c.dir_2.y < 20 && Math.abs(c.dir_2.x - 52) <= 2, 'O oben ' + JSON.stringify(c));
  ok(c.dir_0 && c.dir_0.x < 20 && Math.abs(c.dir_0.y - 52) <= 2, 'N links ' + JSON.stringify(c));
  ok(c.dir_4 && c.dir_4.x > 84, 'S rechts ' + JSON.stringify(c));
  ok(c.dir_6 && c.dir_6.y > 84, 'W unten ' + JSON.stringify(c));
  const rots = calls.filter(q => q[0] === 'rotate').map(q => q[1]);
  const lastRot = rots[rots.length - 1];
  ok(Math.abs(lastRot - U.miniRot(0)) < .05, 'Drehwinkel ' + lastRot);
});
check('Minimap zeichnet gedreht und nutzt compassAt', () => {
  ok(uiSrc.includes('mc.rotate(rot)'), 'rotate rot');
  ok(uiSrc.includes('U.compassAt(face)'), 'compassAt');
  ok(!uiSrc.includes('cmp.textContent'), 'alter Kompass-Text entfernt');
  ok(!uiSrc.includes('mc.fillRect(16 * d, 22 * d'), 'dunkles Rechteck der Kartenkoordinaten entfernt');
});
check('Kein separates Richtungsquadrat mehr in index.html', () => {
  ok(!html.includes('id="compass"'), 'compass-Element noch da');
  ok(html.includes('<canvas id="mini"></canvas>'), 'mini da');
  ok(!html.includes('id="pos"') && uiSrc.includes("posEl.id = 'pos'"), 'pos bleibt per JS');
});
check('Koordinatenanzeige ohne Hintergrund, weisse Schrift mit Schatten', () => {
  const at = css.indexOf('0.99.60: Himmelsrichtungen');
  ok(at > 0, 'Block fehlt');
  const block = css.slice(at);
  ok(/background:\s*none/.test(block), 'background none');
  ok(/color:\s*#fff/.test(block), 'color #fff');
  ok(/text-shadow:/.test(block), 'text-shadow');
  ok(/border:\s*0/.test(block), 'border 0');
  ok(!block.includes('!important'), 'kein !important');
  ok(block.includes('safe-area-inset-top'), 'iPhone-Abstand');
});
check('Version und Cache-Parameter sind einheitlich', () => {
  ok(ver.length > 0, 'version fehlt');
  const vs = [...html.matchAll(/\?v=([0-9.]+)/g)].map(m => m[1]);
  ok(vs.length > 50 && vs.every(v => v === ver), 'v-Parameter: ' + ver + ' / ' + [...new Set(vs)]);
});

console.log('\n' + pass + ' pass, ' + fail + ' fail');
if (fail) process.exit(1);
