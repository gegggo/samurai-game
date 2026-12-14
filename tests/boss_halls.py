#!/usr/bin/env python3
"""PR 6: Bossgebaeude. Der Oni steht in einer begehbaren Halle."""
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
          const W = SW.World, spots = SW.Data.spots || [];
          const oni = spots.filter(s => s.type === 'boss_oni' && s.seal !== 'final');
          const halls = W.S.filter(s => s.bossHall === 'oni');
          const info = halls.map(h => {
            const inside = oni.filter(s => s.x > h.x + .5 && s.x < h.x + h.w - .5 && s.y > h.y + .5 && s.y < h.y + h.h - .5);
            return { x: h.x, y: h.y, w: h.w, h: h.h, door: !!h.door, btype: h.btype, items: (h.roomItems || []).length, inside: inside.map(s => s.id) };
          });
          let active = false;
          const h = halls[0], boss = oni[0];
          if (h && boss) {
            SW.Player.x = boss.x; SW.Player.y = boss.y;
            W.trackRooms(boss.x, boss.y);
            active = W.roomInteriorActive(h, boss.x, boss.y);
          }
          return { totalSpots: spots.length, oni: oni.map(s => s.id), halls: info, active: active };
        }""")
        ok(r['totalSpots'] > 200, 'Gegnerpunkte vorhanden', r['totalSpots'])
        ok(len(r['oni']) >= 1 and len(r['halls']) == len(r['oni']), 'jeder offene Oni hat eine Halle', r)
        ok(all(h['door'] and h['btype'] == 'temple' and h['items'] == 0 for h in r['halls']), 'Halle hat Tuer, Modell und freien Innenraum', r['halls'])
        ok(all(h['inside'] for h in r['halls']), 'Boss steht in seiner Halle', r['halls'])
        ok(r['active'] is True, 'Innenraum wird beim Betreten aktiv', r)
        ok(not errs, 'keine Laufzeitfehler', errs[:3])
        b.close()
finally:
    srv.terminate(); srv.wait()
print(f'{checks - fails}/{checks} checks passed')
if fails:
    sys.exit(1)
