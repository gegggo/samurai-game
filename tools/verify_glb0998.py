#!/usr/bin/env python3
"""Pruefung 0.99.8: eigener GLB-Lader (lokal, ohne GLTFLoader und ohne CDN).

  python3 tools/verify_glb0998.py

Prueft: 3d/assets/models/torii.glb wird gelesen, Netz, Materialien und Hoehe stehen,
Klone erscheinen in der 3D-Welt. Schreibt artifacts/g0998-glb.png.
"""
import subprocess, sys, time, pathlib
from playwright.sync_api import sync_playwright

PORT = 8132
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
OUT = pathlib.Path('artifacts'); OUT.mkdir(exist_ok=True)
errs = []
ok = True

def check(name, cond, value=''):
    global ok
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else ' -> ' + str(value)))
    ok = ok and bool(cond)

try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_selector('#boot', state='hidden', timeout=60000)

        r = pg.evaluate("""async () => {
          try { SW.Visual.set('3d'); await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
          const info = SW.Assets3D.glbInfo();
          const dbg = SW.GLB3D.debug();
          const proto = SW.Assets3D.glb('torii');
          let box = null, meshes = 0, mats = 0, tris = 0;
          if (proto) {
            const T = THREE; proto.updateMatrixWorld(true);
            const bb = new T.Box3().setFromObject(proto);
            box = [bb.min.toArray().map(v => +v.toFixed(2)), bb.max.toArray().map(v => +v.toFixed(2))];
            const seen = new Set();
            proto.traverse(o => { if (o.isMesh) { meshes++; seen.add(o.material); if (o.geometry.index) tris += o.geometry.index.count / 3; } });
            mats = seen.size;
          }
          return { info, dbg: { files: dbg.files, errors: dbg.errors }, propH: SW.Models.propHeight('torii'),
                   meshes, mats, tris, box, errs: window.__e };
        }""")
        print('load', r)
        check('kein Startfehler', not r.get('err'), r.get('err'))
        loaded = [x['kind'] for x in r['info']['loaded']]
        check('torii.glb geladen', 'torii' in loaded, loaded)
        t = next((x for x in r['info']['loaded'] if x['kind'] == 'torii'), {})
        check('124 Dreiecke', t.get('tris') == 124, t.get('tris'))
        check('5 Meshes', r['meshes'] == 5, r['meshes'])
        check('2 Materialien', r['mats'] == 2, r['mats'])
        check('keine Ladefehler', r['dbg']['errors'] == [], r['dbg']['errors'][:3])
        check('keine 404-Suche (models.json)', r['info']['missing'] == 0, r['info']['missing'])
        check('keine JS-Fehler', r['errs'] == [], r['errs'])
        if r['box']:
            h = r['box'][1][1] - r['box'][0][1]
            w = r['box'][1][0] - r['box'][0][0]
            check('Fuss auf y=0', abs(r['box'][0][1]) < .01, r['box'][0])
            check('Hoehe = prozedural', abs(h - r['propH']) < .05, (h, r['propH']))
            check('Breite plausibel (1,2-1,5 x Hoehe)', 1.1 < w / h < 1.6, round(w / h, 2))

        pg.get_by_text('New game').click()
        pg.wait_for_timeout(1500)
        pg.evaluate("SW.Dialog.has = () => false")
        w = pg.evaluate("""async () => {
          if (SW.World3D) SW.World3D.show();
          for (let i = 0; i < 80 && SW.World3D; i++) { const ri = SW.World3D.renderInfo(); if (ri && ri.draw > 0) break; await new Promise(s => setTimeout(s, 250)); }
          const S = (SW.World && SW.World.S) || [];
          const t = S.find(s => /torii|lintel/i.test(s.type || ''));
          let moved = false;
          if (t) {
            const px = t.x + t.w / 2, py = t.y + t.h / 2 + 5;
            SW.Player.x = px + 400; SW.Player.y = py + 400;   // erst weg: Chunk-Wechsel
            await new Promise(s => setTimeout(s, 400));
            SW.Player.x = px; SW.Player.y = py;               // dann hin: Ring neu bauen
            SW.Player.face = Math.atan2(py - t.y - t.h / 2, px - (t.x + t.w / 2)); // zum Tor schauen
            moved = true;
          }
          for (let i = 0; i < 40; i++) {
            const d = SW.World3D.glbDebug();
            if (d.clones > 0) break;
            await new Promise(s => setTimeout(s, 200));
          }
          return { toriiStruct: !!t, moved, glb: SW.World3D.glbDebug(), info: SW.World3D.renderInfo() };
        }""")
        print('world', w)
        check('Torii in der Welt gefunden', w['toriiStruct'], w)
        check('GLB-Klone stehen in der Szene', w['glb']['clones'] > 0, w['glb'])
        pg.wait_for_timeout(1500)
        pg.screenshot(path=str(OUT / 'g0998-glb.png'))
        b.close()
finally:
    srv.kill()
print('errors', errs[:5])
print('RESULT', 'OK' if ok else 'FAIL')
sys.exit(0 if ok else 1)
