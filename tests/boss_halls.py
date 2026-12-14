#!/usr/bin/env python3
"""PR 7: Jeder Boss und Miniboss hat eine begehbare Halle an seinem Ort."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8139
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = fails = 0


def ok(cond, msg, info=''):
    global checks, fails
    checks += 1
    if not cond:
        fails += 1
        print('FAIL', msg, info)


try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_timeout(1100)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(800)

        r = pg.evaluate("""() => {
          const W = SW.World, spots = (SW.Data.spots || []).filter(s => /^(boss|mini_)/.test(s.type));
          const halls = W.S.filter(s => s.bossHall);
          const rows = spots.map(spot => {
            const hs = halls.filter(h => h.bossSpot === spot.id);
            const h = hs[0];
            let inside = false, active = false;
            if (h) {
              inside = spot.x > h.x + .5 && spot.x < h.x + h.w - .5 && spot.y > h.y + .5 && spot.y < h.y + h.h - .5;
              W.trackRooms(spot.x, spot.y);
              active = W.roomInteriorActive(h, spot.x, spot.y);
            }
            return { id: spot.id, type: spot.type, seal: spot.seal || '', n: hs.length, inside: inside, active: active,
              door: !!(h && h.door), btype: h && h.btype, w: h && h.w, h: h && h.h,
              items: h ? (h.roomItems || []).length : -1, x: h && h.x, y: h && h.y };
          });
          return { spots: spots.length, halls: halls.length, rows: rows };
        }""")
        ok(r['spots'] == 11, 'elf Boss- und Minibossorte', r['spots'])
        ok(r['halls'] == r['spots'], 'eine Halle je Boss', r['halls'])
        ok(all(x['n'] == 1 for x in r['rows']), 'genau eine Halle je Ort', [x for x in r['rows'] if x['n'] != 1])
        ok(all(x['inside'] for x in r['rows']), 'Boss steht in seiner Halle', [x for x in r['rows'] if not x['inside']])
        ok(all(x['door'] and x['items'] == 0 for x in r['rows']), 'Tuer und leerer Innenraum', [x for x in r['rows'] if not (x['door'] and x['items'] == 0)])
        ok(all(x['active'] for x in r['rows']), 'Innenraum wird beim Betreten aktiv', [x for x in r['rows'] if not x['active']])
        ok(all(x['btype'] in ('temple_boss', 'monastery_boss') for x in r['rows']), '3D-Modell gesetzt', [x for x in r['rows'] if x['btype'] not in ('temple_boss', 'monastery_boss')])
        majors = [x for x in r['rows'] if x['type'] in ('boss', 'boss_warden', 'boss_monk', 'boss_mist', 'boss_oni') and x['seal'] != 'final']
        ok(all(x['w'] == 11 and x['h'] == 9 for x in majors), 'Boss-Hallen 11x9', majors)
        minis = [x for x in r['rows'] if x['type'].startswith('mini_')]
        ok(all(x['w'] == 9 and x['h'] == 7 for x in minis), 'Miniboss-Hallen 9x7', minis)
        fin = [x for x in r['rows'] if x['seal'] == 'final']
        ok(len(fin) == 1 and fin[0]['w'] == 13 and fin[0]['h'] == 11 and fin[0]['btype'] == 'monastery_boss', 'Endboss im Kloster 13x11', fin)
        ok(not errs, 'keine Laufzeitfehler', errs[:3])
        b.close()
finally:
    srv.terminate(); srv.wait()
print(f'{checks - fails}/{checks} checks passed')
if fails:
    sys.exit(1)
