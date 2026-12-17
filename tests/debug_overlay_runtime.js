'use strict';
// Node-Harness (0.99.61): Die Debug-Box startet eingeklappt (eine Zeile), bleibt
// ueber die Pfeil-Schaltflaeche aufklappbar und exportiert weiter per JSON.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('PASS ' + name); }
  catch (e) { fail++; console.log('FAIL ' + name + ': ' + (e && e.message ? e.message : e)); }
}
function ok(v, msg) { if (!v) throw new Error(msg || 'not true'); }

function el(tag) {
  return {
    tag: tag || '', id: '', type: '', textContent: '', children: [], _ev: {}, _attrs: {},
    style: {
      _css: '', display: '', maxHeight: '',
      get cssText() { return this._css; },
      set cssText(v) { this._css = String(v); const m = /max-height:([^;]+)/.exec(this._css); if (m) this.maxHeight = m[1].trim(); const d = /display:([^;]+)/.exec(this._css); if (d) this.display = d[1].trim(); }
    },
    setAttribute(k, v) { this._attrs[k] = String(v); },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(t, fn) { this._ev[t] = fn; },
    click(e) { if (this._ev.click) this._ev.click(e || { preventDefault() {}, stopPropagation() {} }); }
  };
}
const body = el('body');
const find = (node, id) => {
  if (!node) return null;
  if (node.id === id) return node;
  for (const c of node.children || []) { const f = find(c, id); if (f) return f; }
  return null;
};
const document = {
  createElement: tag => el(tag),
  body,
  getElementById: id => find(body, id)
};
const sandbox = {
  console, Math, JSON, Date, Number, Object, Array, String, Boolean, Error, isFinite, isNaN, parseInt, parseFloat,
  setTimeout, clearTimeout, document, location: { search: '' }, navigator: {}, screen: {},
  performance: { now: () => Date.now() },
  SW: { version: 'test', t: k => k }
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/engine/performance.js'), 'utf8'), sandbox, { filename: 'js/engine/performance.js' });
const P = sandbox.SW.Perf;
const src = fs.readFileSync(path.join(root, 'js/engine/performance.js'), 'utf8');

check('Perf geladen', () => { ok(P && typeof P.show === 'function' && typeof P.setOpen === 'function', 'fehlt'); });
check('Box startet eingeklappt, kompakt und einzeilig', () => {
  P.show();
  ok(P.visible(), 'nicht sichtbar');
  const box = document.getElementById('perf3d');
  ok(box, 'Box fehlt');
  ok(/font:10px/.test(box.style.cssText), 'Schriftgroesse: ' + box.style.cssText);
  ok(!/min-width:210px/.test(box.style.cssText), 'alte Mindestbreite: ' + box.style.cssText);
  ok(/max-width:calc\(100vw - 16px\)/.test(box.style.cssText), 'Breitenbegrenzung');
  ok(P._lines.style.maxHeight === '1.35em', 'Standard: ' + P._lines.style.maxHeight);
  ok(P._more && P._more.textContent === '\u25be' && P._more._attrs['aria-expanded'] === 'false', 'Pfeil zu');
  const first = (P.text() || '').split('\n')[0];
  ok(/^FPS \d+ \u00b7 [\d.]+ ms \u00b7 max \d+$/.test(first), 'erste Zeile: ' + first);
});
check('Alle Werte weiter im Text und per Knopf erreichbar', () => {
  const t = P.text();
  ok(t.includes('FPS') && t.includes('heap') && t.includes('chunks'), 'Text unvollstaendig: ' + t.slice(0, 120));
  ok(document.getElementById('perf-export'), 'JSON-Knopf fehlt');
  ok(document.getElementById('perf-more'), 'Aufklapp-Knopf fehlt');
});
check('Aufklappen und Zuklappen per Pfeil', () => {
  const more = document.getElementById('perf-more');
  more.click();
  ok(P._open === true && P._lines.style.maxHeight === 'none' && more._attrs['aria-expanded'] === 'true' && more.textContent === '\u25b4', 'aufgeklappt');
  more.click();
  ok(P._open === false && P._lines.style.maxHeight === '1.35em' && more._attrs['aria-expanded'] === 'false', 'zugeklappt');
});
check('Hide/Show behalten den Zustand', () => {
  P.hide();
  ok(!P.visible(), 'versteckt');
  P.show();
  ok(P.visible() && P._lines.style.maxHeight === '1.35em', 'wieder da');
});
check('Quelle: keine feste Mindestbreite, keine zweite Messung', () => {
  ok(!src.includes('min-width:210px'), 'alte Breite');
  ok(src.includes('P.setOpen = function'), 'setOpen');
  ok((src.match(/P\.frame = /g) || []).length === 1, 'eine frame-Messung');
});

console.log('\n' + pass + ' pass, ' + fail + ' fail');
if (fail) process.exit(1);
