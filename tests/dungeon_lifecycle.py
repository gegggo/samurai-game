#!/usr/bin/env python3
"""Dungeon-Lebenszyklus im echten Spiel: Panel, Timer, Belohnung, Speichern, Verlassen."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8147
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = fails = 0


def ok(cond, msg, info=''):
    global checks, fails
    checks += 1
    if not cond:
        fails += 1
        print('FAIL', msg, info)


def ev(pg, js, arg=None):
    return pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)


def click(pg, sel):
    pg.locator(sel).first.click()
    pg.wait_for_timeout(80)


def boot(pg):
    pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
    pg.wait_for_timeout(1200)
    pg.get_by_text('New game').click()
    pg.wait_for_timeout(900)


try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        boot(pg)

        # Panel oeffnen und Dungeon ueber die echte UI betreten.
        ev(pg, "() => SW.DungeonRun.openList()")
        pg.wait_for_timeout(150)
        ok(ev(pg, "() => !!document.querySelector('#dg.open')"), 'Dungeon-Liste offen')
        click(pg, '#dg button[data-act="enter"][data-id="bandit_warren"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['active'] and st['id'] == 'bandit_warren', 'Dungeon betreten', st)
        ok(ev(pg, "() => !!document.querySelector('#dg.open')"), 'Panel bleibt offen')

        # Eingang -> Kampfraum: drei echte Fight-Klicks.
        click(pg, '#dg button[data-act="next"]')
        for _ in range(3):
            click(pg, '#dg button[data-act="fight"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 'b1' and st['room']['cleared'], 'Kampfraum ueber UI geraeumt', st['room'])
        click(pg, '#dg button[data-act="next"]')

        # Zeitraetsel: die drei Schalter in der richtigen Reihenfolge.
        for sid in ('drum', 'bell', 'flute'):
            click(pg, '#dg button[data-act="pz"][data-id="%s"]' % sid)
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 'b2' and st['puzzle']['solved'], 'Zeitraetsel ueber UI geloest', st['puzzle'])
        click(pg, '#dg button[data-act="next"]')

        # Blockraetsel: dokumentierte Loesung ueber die Pfeilbuttons.
        for _ in range(2):
            click(pg, '#dg button[data-act="pz"][data-id="b1"][data-dy="-1"]')
        for _ in range(2):
            click(pg, '#dg button[data-act="pz"][data-id="b1"][data-dx="1"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 'b3' and st['puzzle']['solved'], 'Blockraetsel ueber UI geloest', st['puzzle'])
        click(pg, '#dg button[data-act="next"]')

        # Geheimraum und Boss.
        click(pg, '#dg button[data-act="search"]')
        click(pg, '#dg button[data-act="next"]')
        for _ in range(40):
            if ev(pg, "() => SW.Dungeons.state().room.cleared"):
                break
            click(pg, '#dg button[data-act="boss"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['type'] == 'boss' and st['room']['cleared'], 'Boss ueber UI besiegt', st['room'])

        coins0 = ev(pg, "() => SW.Inv.coins")
        click(pg, '#dg button[data-act="finish"]')
        pg.wait_for_timeout(250)
        coins1 = ev(pg, "() => SW.Inv.coins")
        ok(coins1 >= coins0 + 200, 'Abschlussbelohnung ausgezahlt', (coins0, coins1))
        ok(ev(pg, "() => !SW.Dungeons.active && !document.querySelector('#dg.open')"), 'Dungeon nach Abschluss verlassen')
        ok(ev(pg, "() => !!SW.Dungeons.done.bandit_warren"), 'Fortschritt gespeichert')

        # Replay: Belohnung bleibt gesperrt.
        ev(pg, "() => SW.DungeonRun.openList()")
        pg.wait_for_timeout(120)
        click(pg, '#dg button[data-act="enter"][data-id="bandit_warren"]')
        ok(ev(pg, "() => SW.Dungeons.grantReward() === null"), 'Replay ohne zweite Abschlussbelohnung')
        click(pg, '#dg button[data-act="leave"]')

        # Speichern mit aktivem Lauf: nach Neuladen kein Panel ueber dem Titel.
        ev(pg, "() => { SW.Dungeons.start('bandit_warren'); SW.Dungeons.next(); SW.Dungeons.hit(99); SW.Dungeons.next(); SW.Save.save(); }")
        pg.reload()
        pg.wait_for_timeout(1500)
        ok(ev(pg, "() => document.body.classList.contains('title-open')"), 'Titel nach Neuladen offen')
        ok(ev(pg, "() => !document.querySelector('#dg.open')"), 'Dungeon-Panel nicht ueber dem Titel')
        pg.get_by_text('Continue').click()
        pg.wait_for_timeout(600)
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['active'] and st['index'] == 2, 'Dungeon-Fortschritt nach Neuladen erhalten', st)
        ok(ev(pg, "() => !!document.querySelector('#dg.open')"), 'Panel oeffnet nach dem Fortsetzen')

        # Verlassen fuehrt zurueck zum Tor.
        click(pg, '#dg button[data-act="leave"]')
        r = ev(pg, "() => ({active:SW.Dungeons.active, open:!!document.querySelector('#dg.open'), d:Math.hypot(SW.Player.x-SW.World.dungeonGate.x, SW.Player.y-SW.World.dungeonGate.y)})")
        ok(not r['active'] and not r['open'] and r['d'] < 3, 'Verlassen setzt Spieler ans Tor', r)
        ok(not errs, 'keine Laufzeitfehler', errs[:3])
        b.close()
finally:
    srv.terminate(); srv.wait()
print(f'{checks - fails}/{checks} checks passed')
if fails:
    sys.exit(1)
