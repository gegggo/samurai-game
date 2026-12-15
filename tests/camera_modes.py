#!/usr/bin/env python3
"""PR 5: Kamera-Modi in der 3D-Welt pruefen (dritte und erste Person, Umschalten, Speichern)."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8135
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = fails = 0


def ok(cond, msg, info=''):
    global checks, fails
    checks += 1
    if not cond:
        fails += 1
        print('FAIL', msg, info)


def boot(pg):
    pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
    pg.wait_for_timeout(1100)
    pg.get_by_text('New game').click()
    pg.wait_for_timeout(700)


def show3d(pg):
    return pg.evaluate("""async () => {
      SW.Visual.set('3d');
      try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
      SW.World3D.show();
      await new Promise(d => setTimeout(d, 700));
      return { ready: SW.World3D.ready, debug: SW.World3D.camDebug() };
    }""")


try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        boot(pg)
        third = show3d(pg)
        ok('err' not in third and third.get('ready'), '3D-Welt startet', third)
        d3 = third.get('debug') or {}
        ok(d3.get('mode') == 'third' and d3.get('playerVisible') is True, 'Standard ist dritte Person mit Figur', d3)
        hdist = ((d3.get('x', 0) - d3.get('px', 0)) ** 2 + (d3.get('z', 0) - d3.get('py', 0)) ** 2) ** .5
        ok(hdist > 2, 'dritte Person steht hinter der Figur', (hdist, d3))

        # Kamera nicht durch ein Gebaeude: Spieler noerdlich vom Haus, Kamera im Sueden.
        wall = pg.evaluate("""() => new Promise(res => {
          const W = SW.World, P = SW.Player, V = SW.World3D, C = SW.Collide3D;
          const s = W.S.find(s => s.type === 'house' && s.door);
          P.x = s.x + s.w / 2; P.y = s.y - 1.2; P.z = null;
          V.setCamMode('third');
          setTimeout(() => {
            const d = V.camDebug();
            res({ blocked: C.block(d.x, d.z, d.y, .2), d: d, house: { x: s.x, y: s.y, w: s.w, h: s.h } });
          }, 500);
        })""")
        ok(not wall['blocked'], 'Kamera bleibt vor der Hauswand', wall)

        pause = pg.evaluate("""() => {
          SW.Engine.pause('test');
          const paused = SW.paused, tick = SW.World3D.tick(performance.now());
          SW.Engine.resume('test');
          return { paused: paused, tick: tick, after: SW.World3D.tick(performance.now()) };
        }""")
        ok(pause['paused'] and pause['tick'] is False and pause['after'] is True, '3D pausiert bei offenem Menue', pause)

        first = pg.evaluate("""async () => {
          SW.World3D.setCamMode('first');
          await new Promise(d => setTimeout(d, 450));
          return { dbg: SW.World3D.camDebug(), stored: localStorage.getItem('sw_3d_cam') };
        }""")
        d1 = first['dbg']
        hd1 = ((d1['x'] - d1['px']) ** 2 + (d1['z'] - d1['py']) ** 2) ** .5
        ok(d1['mode'] == 'first' and d1['playerVisible'] is False, 'erste Person blendet die Figur aus', d1)
        ok(hd1 < .4, 'erste Person steht am Kopf des Spielers', (hd1, d1))
        ok(d1['y'] > d1['h'] + .7 and d1['y'] < d1['h'] + 1.4, 'erste Person liegt auf Augenhoehe', (d1['y'], d1['h']))
        ok(first['stored'] == 'first', 'Modus lokal gespeichert', first)

        pg.keyboard.press('v')
        pg.wait_for_timeout(250)
        key_mode = pg.evaluate("() => SW.World3D.camMode()")
        ok(key_mode == 'third', 'Taste V schaltet zurueck', key_mode)

        pg.evaluate("() => SW.World3D.setCamMode('first')")
        pg.wait_for_timeout(150)
        ui = pg.evaluate("""() => {
          SW.UI.open('settings');
          const txt = document.body.innerText;
          const btn = [...document.querySelectorAll('button')].find(b => /Dritte Person|Third person/.test(b.textContent));
          return { hasTitle: /Kamera \\(3D\\)|Camera \\(3D\\)/.test(txt), hasThird: !!btn, hasFirst: /Erste Person|First person/.test(txt) };
        }""")
        ok(ui['hasTitle'] and ui['hasThird'] and ui['hasFirst'], 'Einstellungen zeigen die Kamera-Wahl', ui)
        # Neuladen: die Wahl kommt aus localStorage zurueck.
        boot(pg)
        again = show3d(pg)
        ok(again.get('ready') and again.get('debug', {}).get('mode') == 'first', 'Wahl ueberlebt das Neuladen', again.get('debug'))
        pg.evaluate("() => SW.World3D.setCamMode('third')")
        ok(not errs, 'keine Laufzeitfehler', errs[:3])
        b.close()
finally:
    srv.terminate(); srv.wait()
print(f'{checks - fails}/{checks} checks passed')
if fails:
    sys.exit(1)
