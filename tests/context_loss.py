#!/usr/bin/env python3
"""Phase 5: WebGL-Kontextverlust in der 3D-Welt.

Prueft: Schleife stoppt, Welt meldet den Verlust, nach restoreContext baut sie
sich neu auf. Wird uebersprungen, wenn der Browser die Test-Erweiterung nicht hat.
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8135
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
          const out = {};
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
          SW.World3D.show();
          await new Promise(done => setTimeout(done, 700));
          const c = document.getElementById('webglworld');
          if (!c) return { err: 'kein Canvas' };
          const gl = c.getContext('webgl2') || c.getContext('webgl');
          const ext = gl && gl.getExtension('WEBGL_lose_context');
          if (!ext) return { skip: true };
          ext.loseContext();
          await new Promise(done => setTimeout(done, 250));
          out.lost = SW.World3D.contextLost === true && SW.World3D.ready === false && SW.World3D.active() === false;
          out.canvas = !!document.getElementById('webglworld');
          ext.restoreContext();
          await new Promise(done => setTimeout(done, 1600));
          out.restored = SW.World3D.ready === true && SW.World3D.contextLost === false && !!document.getElementById('webglworld');
          out.colliders = SW.World3D.colliders;
          return out;
        }""")
        pg.wait_for_timeout(300)
        b.close()
        if r.get('skip'):
            print('SKIP WEBGL_lose_context nicht verfuegbar'); raise SystemExit(0)
        if 'err' in r:
            print('FAIL ' + r['err']); raise SystemExit(1)
        checks = {
            'Kontextverlust: Schleife und Welt aus': r['lost'],
            'Canvas bleibt waehrend Verlust da': r['canvas'],
            'nach restore: Welt wieder bereit': r['restored'],
            'nach restore: Kollisionen wieder da': r['colliders'] > 0,
            'keine Laufzeitfehler': not errs,
        }
        for n, ok in checks.items():
            print(('PASS ' if ok else 'FAIL ') + n)
        if not all(checks.values()):
            print(r, errs)
            raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
