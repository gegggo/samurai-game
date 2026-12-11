#!/usr/bin/env python3
"""Phase 2: Pause ueber Gruende (Menue, Laden, Shop) statt eines Schalters.

Prueft: Menue oeffnen/schliessen, doppeltes Oeffnen, Shop oeffnen/schliessen,
und dass ein alter SW.paused=false-Aufruf einen benannten Grund nicht loescht.
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8132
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
        r = pg.evaluate("""() => {
          const E = SW.Engine, out = {};
          out.start = !SW.paused && E.pauseReasons().length === 0;
          document.getElementById('menu-btn').click();
          out.menu = SW.paused && E.pauseReasons().join(',') === 'menu';
          out.menuOpen = SW.UI.isOpen();
          document.getElementById('menu-close').click();
          out.menuClosed = !SW.paused && E.pauseReasons().length === 0 && !SW.UI.isOpen();
          const npc = SW.Shop.npcs.find(n => !n.q);
          out.shopOpen = !!npc && SW.Shop.open(npc, true) === true && SW.paused && E.pauseReasons().includes('shop');
          SW.Shop.close();
          out.shopClosed = !SW.paused && E.pauseReasons().length === 0;
          E.pause('storm'); SW.paused = false;
          out.namedKept = SW.paused && E.pauseReasons().join(',') === 'storm';
          E.resume('storm');
          out.clean = !SW.paused;
          return out;
        }""")
        pg.wait_for_timeout(200)
        b.close()
        checks = {
            'Start: nicht pausiert': r['start'],
            'Menue pausiert mit Grund menu': r['menu'] and r['menuOpen'],
            'Menue schliessen: laeuft': r['menuClosed'],
            'Shop pausiert mit Grund shop': r['shopOpen'],
            'Shop schliessen: laeuft': r['shopClosed'],
            'SW.paused=false loescht keinen Grund': r['namedKept'],
            'Grund entfernen: laeuft': r['clean'],
            'keine Laufzeitfehler': not errs,
        }
        for n, ok in checks.items():
            print(('PASS ' if ok else 'FAIL ') + n)
        if not all(checks.values()):
            print(r, errs)
            raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
