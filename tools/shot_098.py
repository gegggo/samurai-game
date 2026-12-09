#!/usr/bin/env python3
"""Sichtpruefung 0.98.0: Ladebildschirm, 2D-Boden, 3D-Welt.

  python3 tools/shot_098.py
Schreibt artifacts/t098-load.png, t098-2d.png, t098-3d.png.
"""
import subprocess, sys, time, pathlib
from playwright.sync_api import sync_playwright

PORT = 8131
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
OUT = pathlib.Path('artifacts'); OUT.mkdir(exist_ok=True)
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console ' + m.text) if m.type == 'error' else None)
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_timeout(1500)
        pg.screenshot(path=str(OUT / 't098-load.png'))
        pg.wait_for_selector('#boot', state='hidden', timeout=60000)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(1500)
        pg.evaluate("SW.Dialog.has = () => false")
        pg.screenshot(path=str(OUT / 't098-2d.png'))
        r = pg.evaluate("""async () => {
          try { if (SW.Loader && SW.Loader.switchTo) await SW.Loader.switchTo('3d'); else SW.Visual.set('3d'); await SW.View3D.ensure(); } catch (e) { return 'err ' + e; }
          const t = document.getElementById('title'); if (t) t.classList.remove('open');
          SW.paused = false;
          if (SW.World3D) SW.World3D.show();
          for (let i = 0; i < 80 && SW.World3D; i++) { const ri = SW.World3D.renderInfo(); if (ri && ri.draw > 0) break; await new Promise(s => setTimeout(s, 250)); }
          return { world: !!SW.World3D, style: SW.Visual.isThree ? SW.Visual.isThree() : null, info: SW.World3D ? SW.World3D.fxInfo() : null };
        }""")
        print('3d', r)
        pg.wait_for_timeout(3000)
        pg.screenshot(path=str(OUT / 't098-3d.png'))
        b.close()
finally:
    srv.kill()
print('errors', errs[:5])
