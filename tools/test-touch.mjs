#!/usr/bin/env node
// Touch-/Joystick-Test fuer Samurai Wanderer ueber CDP, ohne Chromium.
//
//   OBSCURA=/pfad/zu/obscura node tools/test-touch.mjs
//
// Startet Server + `obscura serve`, oeffnet das Spiel, klickt "New game",
// legt einen synthetischen Touch-Pointer auf den Joystick und prueft, ob sich
// die Spielfigur bewegt. Screenshot: artifacts/test/touch.png
//
// Hintergrund: Obscura kann kein CDP-Input.dispatchTouchEvent. Das Spiel hoert
// auf Pointer Events, also speisen wir PointerEvent(pointerType:'touch') ein -
// der komplette Joystick-Pfad des Spiels laeuft dabei durch.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.PORT || 8124;
const CDP_PORT = process.env.CDP_PORT || 9222;
const OBSCURA = process.env.OBSCURA || 'obscura';
const OUT = process.env.OUT || resolve(ROOT, 'artifacts/test');
const ORIGIN = `http://127.0.0.1:${PORT}`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const kids = [];
function spawnLogged(cmd, args, name) {
  const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  p.stderr.on('data', d => process.env.DEBUG && process.stderr.write(`[${name}] ${d}`));
  p.on('error', e => { console.error(`${name} startet nicht: ${e.message}`); process.exit(2); });
  kids.push(p);
  return p;
}
const stopAll = () => kids.forEach(k => { try { k.kill(); } catch {} });
process.on('exit', stopAll);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stopAll(); process.exit(130); });

class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else this.events.push(msg);
    };
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  close() { try { this.ws.close(); } catch {} }
}

async function evalJs(cdp, sessionId, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.text || 'exception') + ' ' + (r.result?.description || ''));
  return r.result?.value;
}

const playerState = `JSON.stringify({x:Math.round(SW.Player&&SW.Player.x||0),y:Math.round(SW.Player&&SW.Player.y||0),paused:!!SW.paused,err:(window.__e||[]).slice(0,3),dataOk:!!SW.dataOk})`;

const touch = `(function(){
  var c=document.getElementById('game'), r=c.getBoundingClientRect();
  var x=r.left+r.width*0.12, y=r.top+r.height*0.72, id=7;
  function ev(type,cx,cy){return new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,clientX:cx,clientY:cy,bubbles:true,cancelable:true})}
  c.dispatchEvent(ev('pointerdown',x,y));
  c.dispatchEvent(ev('pointermove',x+70,y));
  return JSON.stringify({joy:SW.Input.joy.active,vec:SW.Input.vec});
})()`;

const touchEnd = `(function(){
  var c=document.getElementById('game');
  c.dispatchEvent(new PointerEvent('pointerup',{pointerId:7,pointerType:'touch',isPrimary:true,bubbles:true}));
  return JSON.stringify({joy:SW.Input.joy.active});
})()`;

(async () => {
  mkdirSync(OUT, { recursive: true });
  spawnLogged('python3', ['-m', 'http.server', String(PORT), '--directory', ROOT], 'http');
  spawnLogged(OBSCURA, ['serve', '--port', String(CDP_PORT), '--allow-private-network'], 'obscura');

  // warten bis beide stehen
  let wsUrl;
  for (let i = 0; i < 40 && !wsUrl; i++) {
    await sleep(250);
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      wsUrl = (await r.json()).webSocketDebuggerUrl;
    } catch {}
  }
  if (!wsUrl) { console.error(`obscura serve antwortet nicht auf Port ${CDP_PORT}`); process.exit(2); }

  const cdp = new CDP(wsUrl);
  await cdp.ready;
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Page.navigate', { url: ORIGIN + '/' }, sessionId);

  let state;
  let lastErr;
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    try { state = JSON.parse(await evalJs(cdp, sessionId, playerState)); } catch (e) { lastErr = e; continue; }
    if (state.dataOk) break;
  }
  if (!state?.dataOk) {
    console.error('Daten laden nicht:', state || lastErr?.message);
    for (const expr of ['location.href', 'document.readyState', 'typeof SW']) {
      try { console.error('  ' + expr + ' =', await evalJs(cdp, sessionId, expr)); } catch (e) { console.error('  ' + expr + ' -> ' + e.message); }
    }
    process.exit(1);
  }

  await evalJs(cdp, sessionId, `(function(){var b=[].slice.call(document.querySelectorAll('button')).find(function(x){return /New game|Neues Spiel/.test(x.textContent)});if(b)b.click();return !!b})()`);
  await sleep(1500);
  await evalJs(cdp, sessionId, `(function(){window.__f=0;(function f(){window.__f++;requestAnimationFrame(f)})();return 1})()`);
  await sleep(1000);
  console.log('Frames/s:', await evalJs(cdp, sessionId, '(function(){var n=window.__f;window.__f=0;return n})()'));
  const before = JSON.parse(await evalJs(cdp, sessionId, playerState));

  const joy = JSON.parse(await evalJs(cdp, sessionId, touch));
  await sleep(600);
  const diag = JSON.parse(await evalJs(cdp, sessionId,
    `JSON.stringify({vec:SW.Input.vec,joy:SW.Input.joy,active:SW.Input.joy.active,fps:(function(){if(!window.__f)return -1;var n=window.__f;window.__f=0;return n})()})`));
  console.log('Joystick aktiv:', joy.joy, 'Vektor:', JSON.stringify(diag.vec), 'Joy:', JSON.stringify(diag.joy));
  await sleep(2400);
  const after = JSON.parse(await evalJs(cdp, sessionId, playerState));
  const end = JSON.parse(await evalJs(cdp, sessionId, touchEnd));

  const dist = Math.hypot(after.x - before.x, after.y - before.y);
  console.log(`Spieler: ${before.x},${before.y} -> ${after.x},${after.y} (${dist.toFixed(1)} px)`);
  console.log('Joystick losgelassen:', end.joy === false);

  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(resolve(OUT, 'touch.png'), Buffer.from(shot.data, 'base64'));

  const fail = [];
  if (!joy.joy) fail.push('Joystick reagiert nicht auf PointerEvent');
  if (dist < 2 || !(diag.vec.x > .5)) fail.push(`Figur bewegt sich nicht (${dist.toFixed(1)} px, vec ${JSON.stringify(diag.vec)})`);
  if (end.joy !== false) fail.push('Joystick bleibt nach pointerup haengen');
  if (after.err.length) fail.push('JS-Fehler: ' + after.err.join(' | '));
  if (fail.length) { fail.forEach(f => console.error('FAIL: ' + f)); process.exit(1); }
  console.log('TOUCH OK - Screenshot: ' + resolve(OUT, 'touch.png'));
  cdp.close();
  stopAll();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
