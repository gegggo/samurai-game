#!/usr/bin/env python3
"""Phase 2: 3D verlassen gibt Renderer/Canvas frei, erneuter Start baut auf.

Prueft direkt (ohne Ladebildschirm-Wartezeit): 3D aufbauen, auf Pixel wechseln,
World3D.dispose ueber SW.Engine.dispose, Canvas weg, Hauptschleife laeuft weiter,
danach 3D erneut aufbauen und Kollisionen wieder da.
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8133
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_timeout(1200)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(700)
        r = pg.evaluate("""async () => {
          const out = {}, E = SW.Engine;
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
          const W = SW.World3D;
          if (!W) return { err: 'World3D fehlt nach ensure' };
          out.shown = W.show() === true;
          await new Promise(done => setTimeout(done, 700));
          out.before = { ready: W.ready, colliders: W.colliders, canvas: !!document.getElementById('webglworld') };
          SW.Visual.set('pixel');
          out.disposed = E.dispose('World3D');
          await new Promise(done => setTimeout(done, 300));
          out.after = { ready: W.ready, canvas: !!document.getElementById('webglworld'), error: W.error };
          const f = E.metrics().frames;
          await new Promise(done => setTimeout(done, 250));
          out.loopAlive = E.metrics().frames > f && E.metrics().running;
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
          out.againShown = SW.World3D.show() === true;
          const W2 = SW.World3D;
          await new Promise(done => setTimeout(done, 900));
          out.again = { ready: W2.ready, colliders: W2.colliders, canvas: !!document.getElementById('webglworld') };
          return out;
        }""")
        pg.wait_for_timeout(300)
        b.close()
        if 'err' in r:
            print('FAIL Aufbau: ' + r['err']); raise SystemExit(1)
        checks = {
            '3D aufgebaut, Canvas da': r['shown'] and r['before']['ready'] and r['before']['canvas'],
            '3D hat Kollisionen': r['before']['colliders'] > 0,
            'Dispose ueber Engine': r['disposed'] is True,
            'nach Dispose: bereit aus, Canvas weg': not r['after']['ready'] and not r['after']['canvas'],
            'Hauptschleife laeuft nach 3D weiter': r['loopAlive'],
            '3D erneut aufgebaut': r['againShown'] and r['again']['ready'] and r['again']['canvas'],
            'Kollisionen nach Neuaufbau': r['again']['colliders'] > 0,
            'keine Laufzeitfehler': not errs,
        }
        for n, ok in checks.items():
            print(('PASS ' if ok else 'FAIL ') + n)
        if not all(checks.values()):
            print(r, errs)
            raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
