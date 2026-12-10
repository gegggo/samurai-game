#!/usr/bin/env python3
"""Sichtpruefung 0.99.0: 2D-Uebergaenge, 3D-Dorf, Turm, Innenraum, Wald bei Tag/Nacht.

Schreibt artifacts/099-*.png. Headless-Chromium (SwiftShader) ist kein iPhone-Test.
Aufruf: python3 tools/shot_099.py
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8139
OUT = 'artifacts/'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 1280, 'height': 720})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_timeout(1500)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(1200)
        pg.evaluate('SW.Dialog.has = () => false')

        # 2D: Kachelgrenze Gras/Boden suchen und beide Stile aufnehmen
        at = pg.evaluate("""() => {
          const W = SW.World, T = W.T, c = W.CEN[0];
          // Rund um das Startdorf suchen: Gras neben Boden, beide auf Land, nicht im Wasser.
          const land = (x, y) => { const t = W.t(x, y); return t !== T.WATER && t !== T.DEEP && t !== T.SEA && t !== T.LAVA && t !== T.WALL; };
          for (let r = 6; r < 260; r += 2)
            for (let a = 0; a < 48; a++) {
              const x = Math.round(c[0] + Math.cos(a / 48 * 6.2832) * r), y = Math.round(c[1] + Math.sin(a / 48 * 6.2832) * r);
              if (W.t(x, y) === T.GRASS && (W.t(x + 1, y) === T.DIRT || W.t(x, y + 1) === T.DIRT)
                  && land(x + 2, y) && land(x - 2, y) && land(x, y + 2) && land(x, y - 2)) {
                SW.Player.x = x + .5; SW.Player.y = y + .5; return [x, y];
              }
            }
          return null;
        }""")
        pg.wait_for_timeout(900)
        pg.screenshot(path=OUT + '099-2d-pixel-uebergang.png')
        pg.evaluate("() => SW.Visual.set('lite')")
        pg.wait_for_timeout(900)
        pg.screenshot(path=OUT + '099-2d-lite-uebergang.png')

        # 3D: Dorf, Turm, Innenraum, Wald
        r = pg.evaluate("""async () => {
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
          SW.World3D.show();
          for (let i = 0; i < 80; i++) { const ri = SW.World3D.renderInfo(); if (ri && ri.draw > 0) break; await new Promise(s => setTimeout(s, 250)); }
          SW.Time.h = 11;
          const c = SW.World.CEN[0];
          SW.Player.x = c[0] + 6; SW.Player.y = c[1] + 14; SW.Player.z = null;
          await new Promise(s => setTimeout(s, 2500));
          return { draw: SW.World3D.renderInfo(), colliders: SW.Collide3D ? SW.Collide3D.count() : 0 };
        }""")
        print('3d', r)
        pg.screenshot(path=OUT + '099-3d-dorf.png')

        pg.evaluate("""async () => {
          const t = SW.Towers.list.find(t => t.region === 0) || SW.Towers.list[0];
          SW.Player.x = t.x + 9; SW.Player.y = t.y + 9; SW.Player.z = null;
          await new Promise(s => setTimeout(s, 2200));
        }""")
        pg.screenshot(path=OUT + '099-3d-turm.png')

        pg.evaluate("""async () => {
          const W = SW.World, s = W.S.find(s => s.door && s.type === 'house');
          const dx = s.x + (s.d0 + s.d1 + 1) / 2;
          SW.Player.x = dx; SW.Player.y = s.y + s.h - 1.2; SW.Player.z = null;
          s.entered = true; W.trackRooms(SW.Player.x, SW.Player.y);
          await new Promise(r => setTimeout(r, 2500));
        }""")
        pg.screenshot(path=OUT + '099-3d-innenraum.png')

        pg.evaluate("""async () => {
          const W = SW.World;
          let best = null;
          for (let y = 40; y < W.HEIGHT - 40 && !best; y += 5)
            for (let x = 40; x < W.WIDTH - 40 && !best; x += 5)
              if (W.regionAt(x, y) === 3 && W.o(x, y) === W.O.TREE) best = [x, y];
          if (best) { SW.Player.x = best[0] + 3; SW.Player.y = best[1] + 3; SW.Player.z = null; }
          SW.Time.h = 11;
          await new Promise(r => setTimeout(r, 2500));
        }""")
        pg.screenshot(path=OUT + '099-3d-wald-tag.png')
        pg.evaluate("""async () => { SW.Time.h = 22; await new Promise(r => setTimeout(r, 2200)); }""")
        pg.screenshot(path=OUT + '099-3d-wald-nacht.png')

        print('errors', errs[:5])
        b.close()
finally:
    srv.terminate()
    try:
        srv.wait(timeout=5)
    except Exception:
        pass
