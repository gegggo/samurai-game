#!/usr/bin/env python3
"""Screenshots des 3D-Bildes fuer die Sichtpruefung (0.97.0: hellere Nacht, groessere Objekte).

Aufruf (Repo-Root, Python mit Playwright, Chromium-Libs via tests/chromium_deps.sh):
  python3 tools/shot_096.py
Schreibt artifacts/day-097.png, artifacts/night-097.png und artifacts/village-097.png.
"""
import subprocess, sys, time, pathlib
from playwright.sync_api import sync_playwright

PORT = 8126
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
OUT = pathlib.Path('artifacts'); OUT.mkdir(exist_ok=True)
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_timeout(1200)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(600)
        pg.evaluate("SW.Dialog.has = () => false")
        r = pg.evaluate("""async () => {
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); } catch (e) { return 'err ' + e; }
          SW.paused = false;
          const t = document.getElementById('title'); if (t) t.classList.remove('open');
          SW.World3D.show();
          const c = SW.World.CEN[0];
          if (SW.Player && c) { SW.Player.x = c[0]; SW.Player.y = c[1] - 6; }
          for (let i = 0; i < 80; i++) { const ri = SW.World3D.renderInfo(); if (ri && ri.draw > 0) break; await new Promise(s => setTimeout(s, 300)); }
          return { h: SW.Time.h, info: SW.World3D.fxInfo() };
        }""")
        print('start', r)
        pg.evaluate("SW.Time.h = 12")
        pg.wait_for_timeout(3500)
        pg.screenshot(path=str(OUT / 'day-097.png'))
        pg.evaluate("SW.Time.h = 22")
        pg.wait_for_timeout(2500)
        pg.screenshot(path=str(OUT / 'night-097.png'))
        pg.evaluate("""() => { SW.Time.h = 12; const V = SW.Towers.list[0]; if (V) { SW.Player.x = V.x; SW.Player.y = V.y + 12; } }""")
        pg.wait_for_timeout(3500)
        pg.screenshot(path=str(OUT / 'village-097.png'))
        print('info', pg.evaluate("SW.World3D.fxInfo()"))
        b.close()
finally:
    srv.kill()
print('errors', errs[:3])
