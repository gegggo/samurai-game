"""Grafikwechsel (0.99.59): zentraler Zustand, Sperre, sauberer Rueckfall.

Prueft im echten Browser (852x393):
- Buttons sind waehrend des Wechsels gesperrt.
- Ein zweiter Wechsel und direkte Visual.set-Aufrufe werden abgewiesen.
- Pixel -> Lite -> 3D -> Pixel hinterlaesst keinen parallelen Renderer/Canvas.
- Ein 3D-Fehler faellt auf den vorherigen Stil zurueck und entsperrt die Buttons.
"""
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

PORT = 8173
SHOTS = os.environ.get('SHOTS_DIR', '/tmp/sw_visual_shots')
checks = []


def ok(cond, name, detail=''):
    checks.append(bool(cond))
    print(('PASS ' if cond else 'FAIL ') + name + ((' ' + str(detail)) if detail and not cond else ''))


def ev(pg, js, arg=None):
    return pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)


def wait_for(pg, js, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        try:
            if ev(pg, js):
                return True
        except Exception:
            pass
        pg.wait_for_timeout(150)
    return False


def state(pg):
    return ev(pg, "() => SW.Visual.state()")


def buttons(pg):
    return ev(pg, "() => Array.from(document.querySelectorAll('[data-visual]')).map(b => ({m: b.dataset.visual, disabled: b.disabled, aria: b.getAttribute('aria-disabled')}))")


def shot(pg, name):
    os.makedirs(SHOTS, exist_ok=True)
    pg.screenshot(path=os.path.join(SHOTS, name))


def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
            pg = b.new_page(viewport={'width': 852, 'height': 393})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='networkidle', timeout=90000)
            pg.wait_for_timeout(900)
            pg.get_by_text('New game').click()
            pg.wait_for_timeout(700)
            ev(pg, "SW.Dialog.has = () => false")
            ev(pg, "SW.UI.open('settings')")
            pg.wait_for_timeout(350)
            bs = buttons(pg)
            ok(len(bs) == 3 and {x['m'] for x in bs} == {'pixel', 'lite', '3d'}, 'Drei Stil-Buttons vorhanden', bs)
            ok(all(not x['disabled'] for x in bs), 'Buttons starten entsperrt', bs)
            ok(state(pg)['mode'] == 'pixel' and not state(pg)['switching'], 'Start im Pixel-Stil', state(pg))
            ok(ev(pg, "() => !SW.World3D || !SW.World3D.ready"), 'Kein 3D-Renderer im Pixel-Stil', ev(pg, "() => !!(SW.World3D && SW.World3D.ready)"))

            # Lite: Wechsel startet, Buttons sperren, zweiter Wechsel wird abgewiesen.
            ev(pg, '''document.querySelector(`[data-visual="lite"]`).click()''')
            st = state(pg)
            ok(st['switching'] and st['target'] == 'lite', 'Wechselstatus Lite aktiv', st)
            bs = buttons(pg)
            ok(bs and all(x['disabled'] and x['aria'] == 'true' for x in bs), 'Buttons waehrend Lite gesperrt', bs)
            ok(ev(pg, "() => SW.Loader.switchTo('pixel')") is False, 'Zweiter Wechsel waehrend Lite abgewiesen')
            ok(ev(pg, "() => SW.Visual.set('3d')") is False, 'Direktes set waehrend Lite abgewiesen')
            ok(wait_for(pg, "() => !SW.Visual.state().switching && SW.Visual.state().mode === 'lite'", 20), 'Lite-Wechsel abgeschlossen', state(pg))
            bs = buttons(pg)
            ok(bs and all(not x['disabled'] for x in bs), 'Buttons nach Lite entsperrt', bs)
            ok(ev(pg, "() => !SW.World3D || !SW.World3D.ready"), 'Lite ohne 3D-Renderer', ev(pg, "() => !!(SW.World3D && SW.World3D.ready)"))
            pg.wait_for_timeout(5000)
            shot(pg, 'visual-settings-lite.png')

            # 3D: echte Dateien, ein Canvas, ein Loop.
            ev(pg, '''document.querySelector(`[data-visual="3d"]`).click()''')
            st = state(pg)
            ok(st['switching'] and st['target'] == '3d', 'Wechselstatus 3D aktiv', st)
            bs = buttons(pg)
            ok(bs and all(x['disabled'] for x in bs), 'Buttons waehrend 3D gesperrt', bs)
            ok(wait_for(pg, "() => !SW.Visual.state().switching && SW.Visual.state().mode === '3d'", 35), '3D-Wechsel abgeschlossen', state(pg))
            ok(ev(pg, "() => !!(SW.World3D && SW.World3D.ready)"), '3D-Renderer bereit', ev(pg, "() => SW.World3D && {ready: SW.World3D.ready, active: SW.World3D.active && SW.World3D.active()}"))
            ok(ev(pg, "() => document.querySelectorAll('#webgl3d').length === 1"), 'Genau ein 3D-Canvas')
            ok(ev(pg, "() => SW.Engine.list().filter(x => x.name === 'game').length === 1"), 'Genau eine Spielschleife', ev(pg, "() => SW.Engine.list()"))
            bs = buttons(pg)
            ok(bs and all(not x['disabled'] for x in bs), 'Buttons nach 3D entsperrt', bs)
            pg.wait_for_timeout(5000)
            shot(pg, 'visual-settings-3d.png')

            # Zurueck zu Pixel: 3D-Renderer und Canvas verschwinden.
            ev(pg, '''document.querySelector(`[data-visual="pixel"]`).click()''')
            ok(wait_for(pg, "() => !SW.Visual.state().switching && SW.Visual.state().mode === 'pixel'", 20), 'Pixel-Wechsel abgeschlossen', state(pg))
            ok(ev(pg, "() => !SW.World3D || !SW.World3D.ready"), '3D-Renderer nach Pixel freigegeben', ev(pg, "() => !!(SW.World3D && SW.World3D.ready)"))
            ok(ev(pg, "() => !document.querySelector('#webglworld') && (!document.querySelector('#webgl3d') || getComputedStyle(document.querySelector('#webgl3d')).display === 'none')"), 'Kein aktives 3D-Canvas nach Pixel')
            ok(ev(pg, "() => SW.Engine.list().filter(x => x.name === 'game').length === 1"), 'Weiterhin eine Spielschleife', ev(pg, "() => SW.Engine.list()"))

            # Fehlerpfad: 3D-Ensure scheitert, Stil bleibt Pixel, Buttons frei.
            ev(pg, "() => { window.__ensure = SW.View3D.ensure; SW.View3D.ensure = () => Promise.reject('test-fail'); }")
            ev(pg, '''document.querySelector(`[data-visual="3d"]`).click()''')
            ok(wait_for(pg, "() => !SW.Visual.state().switching", 20), 'Fehlerwechsel beendet', state(pg))
            st = state(pg)
            ok(st['mode'] == 'pixel' and st['error'] and 'test-fail' in st['error'], '3D-Fehler faellt auf Pixel zurueck', st)
            bs = buttons(pg)
            ok(bs and all(not x['disabled'] for x in bs), 'Buttons nach Fehler entsperrt', bs)
            ok(ev(pg, "() => !SW.World3D || !SW.World3D.ready"), 'Kein halber 3D-Zustand nach Fehler', ev(pg, "() => !!(SW.World3D && SW.World3D.ready)"))
            ev(pg, "() => { SW.View3D.ensure = window.__ensure; }")
            pg.wait_for_timeout(5000)
            shot(pg, 'visual-settings-error.png')
            ok(not errs, 'Keine Laufzeitfehler', errs)
            b.close()
    finally:
        srv.terminate()
        srv.wait()
    print('%d/%d Checks bestanden' % (sum(checks), len(checks)))
    return 0 if all(checks) else 1


if __name__ == '__main__':
    sys.exit(main())
