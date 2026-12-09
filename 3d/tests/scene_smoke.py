#!/usr/bin/env python3
"""3D-Ansicht (P1/P2) im headless Chromium: Geruest, Arena, Uebergabe der Simulationsdaten.
Aufruf im Repo-Root: python3 3d/tests/scene_smoke.py [--shot PFAD]. Kein Geraetetest."""
import subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = str(Path(__file__).resolve().parents[2])
shot = sys.argv[sys.argv.index('--shot') + 1] if '--shot' in sys.argv else ''
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8127'], cwd=ROOT,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
R = []
def rec(name, ok, msg=''):
    R.append(ok); print(('PASS ' if ok else 'FAIL ') + name + (' - ' + str(msg) if msg else ''))

try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        # 1) Geruest ohne Spielstand
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8127/3d/test.html', timeout=60000)
        pg.wait_for_function("() => typeof SW !== 'undefined' && !!(SW.View3D && SW.View3D.isReady && SW.View3D.isReady())", timeout=30000)
        pg.wait_for_timeout(400)
        rec('Geruest: Three.js laedt, WebGL-Kontext steht', pg.evaluate("SW.View3D.hasContext()"))
        rec('Geruest: keine JS-Fehler', not errs, errs[:3])

        # 1b) Kampf-Transforms: Deckung, Ausweichen, Ausholen und Aufladen wirken auf die Ansicht
        baseFov = pg.evaluate("SW.View3D.state().fov")
        pg.evaluate("""() => SW.View3D.setView({ x: -4, y: 0, yaw: 0, lockOn: true, state: 'fight', bl: 1, dodge: 0, charge: 1.2,
          fswing: 0, boss: { x: 3, y: 0, st: 'wind', t: .6, dur: 1, guarding: false, flash: 0, unblock: false } })""")
        pg.wait_for_timeout(300)
        st = pg.evaluate("SW.View3D.state()")
        rec('Ansicht: Deckung hebt die Waffe und zieht das Bild zusammen',
            st['weaponY'] > -.5 and st['fov'] < baseFov - 1, dict(st, base=round(baseFov, 2)))
        rec('Ansicht: Ausholen hebt die Keule und zeigt den Trefferbereich',
            st['bossSwing'] < -.7 and st['telegraph'], st)
        pg.evaluate("""() => SW.View3D.setView({ bl: 0, dodge: .3, charge: 0, fswing: 0 })""")
        pg.wait_for_timeout(250)
        st1 = pg.evaluate("SW.View3D.state()")
        rec('Ansicht: Ausweichen kippt die Kamera und weitet das Bild',
            st1['roll'] < -.05 and st1['fov'] > baseFov + 1, dict(st1, base=round(baseFov, 2)))
        pg.evaluate("""() => SW.View3D.setView({ bl: 0, dodge: 0, charge: 0, fswing: .09, boss: { x: 3, y: 0, st: 'rec', t: 0, dur: .3, guarding: false, flash: 0, unblock: false } })""")
        pg.wait_for_timeout(250)
        st2 = pg.evaluate("SW.View3D.state()")
        rec('Ansicht: Trefferbereich verschwindet beim Zuschlagen', not st2['telegraph'], st2)
        pg.evaluate("""() => SW.View3D.setView({ state: 'win', boss: { x: 2, y: 0, st: 'idle', t: 0, dur: 1, guarding: false, flash: .1, unblock: false } })""")
        pg.wait_for_timeout(1400)
        stw = pg.evaluate("SW.View3D.state()")
        rec('Ansicht: Boss blendet nach dem Sieg aus, kein Trefferrot bleibt',
            (not stw['bossVisible']) and stw['bossGlow'] < .01, stw)
        pg.evaluate("() => SW.View3D.setView({ state: 'fight', boss: { x: 2, y: 0, st: 'idle', t: 0, dur: 1, guarding: false, flash: 0, unblock: false } })")
        pg.wait_for_timeout(200)
        stf = pg.evaluate("SW.View3D.state()")
        rec('Ansicht: naechster Kampf zeigt den Boss wieder', stf['bossVisible'], stf)
        pg.evaluate("""() => SW.View3D.setView({ x: -4, y: 0, yaw: 0, lockOn: true,
          boss: { x: -3, y: 0, st: 'idle', t: 0, dur: 1, guarding: false, flash: 0, unblock: false } })""")
        pg.wait_for_timeout(200)
        near = pg.evaluate("SW.View3D.state().bossDist")
        pg.evaluate("() => SW.View3D.setView({ lockOn: false })")
        pg.wait_for_timeout(200)
        free = pg.evaluate("SW.View3D.state().bossDist")
        rec('Lock-on haelt den Boss auf Abstand, freie Kamera zeigt die echte Position',
            near > 3.8 and near < 4.2 and .9 < free < 1.1, {'lock': round(near, 2), 'free': round(free, 2)})

        # 2) Arena im Spiel: Stil 3d, Bosskampf startet, 3D liegt unter dem 2D-Overlay
        pg2 = b.new_page(viewport={'width': 852, 'height': 393})
        e2 = []
        pg2.on('pageerror', lambda e: e2.append(str(e)))
        pg2.goto('http://localhost:8127/index.html', timeout=90000)
        pg2.wait_for_timeout(1200)
        pg2.get_by_text('New game').click(); pg2.wait_for_timeout(500)
        r = pg2.evaluate("""async () => {
          SW.Dialog.has = () => false;
          SW.Visual.set('3d');
          await SW.View3D.ensure();
          const spot = SW.Combat.spot('e_boss');
          SW.Arena.start(spot);
          const s = SW.Arena.debug(); s.state = 'fight'; s.t = 0; s.boss.wait = 99;
          SW.Arena.update(.05);
          return { active: SW.Arena.active, ready: SW.View3D.isReady(), mode: SW.Visual.mode };
        }""")
        pg2.wait_for_timeout(700)
        state = pg2.evaluate("""() => {
          const cv = document.getElementById('webgl3d'), g = document.getElementById('game');
          const px = g.getContext('2d').getImageData(3, 3, 1, 1).data;
          const v = SW.Arena.view();
          return { canvas: !!cv, shown: !!cv && cv.style.display === 'block',
            overlayClear: px[3] === 0, view: !!v && v.boss.st !== undefined,
            sameCamera: !!v && Math.abs(v.yaw - SW.Arena.debug().yaw) < .001 };
        }""")
        rec('Spiel: Stil 3d laedt die Ansicht', r['mode'] == '3d' and r['ready'], r)
        rec('Spiel: Arena im Stil 3d zeigt die 3D-Flaeche', state['shown'], state)
        rec('Spiel: #game bleibt ueber der 3D-Flaeche durchsichtig (nur Overlay)', state['overlayClear'])
        rec('Spiel: Ansicht liest Kamera und Boss aus der Simulation', state['view'] and state['sameCamera'])
        # Punkt 7: der Boss kommt aus js/models.js, die Kapsel nur als Rueckfall.
        mdl = pg2.evaluate("() => { const s = SW.View3D.state(); return { model: s.bossModel, kind: s.bossKind, viewKind: (SW.Arena.view() || {}).kind, hasFigure: !!(SW.Models && SW.Models.figure) }; }")
        rec('Spiel: Boss-Figur aus den echten Modellen (nicht Kapsel)',
            mdl['model'] == ('models' if mdl['hasFigure'] else 'placeholder') and mdl['kind'] in ('boss', 'warden', 'oni', 'monk', 'shadow', 'wolf'), mdl)
        rec('Spiel: Ansichtsdaten nennen die Boss-Art', mdl['viewKind'] == mdl['kind'], mdl)
        rec('Spiel: keine JS-Fehler', not e2, e2[:3])
        # Deterministisch in festen Schritten (der Headless-Loop laeuft nur mit wenigen FPS).
        blk = pg2.evaluate("""() => {
          const A = SW.Arena, s = A.debug();
          SW.Combat.active = false;
          s.state = 'fight'; s.hurt = 0; s.pm = null; s.dodgeT = 0; s.bl = 0; s.lockOn = true; s.yaw = 0;
          s.boss.st = 'rec'; s.boss.dur = 999; s.boss.t = 0; s.boss.x = 8; s.boss.y = 0;
          A.release('block'); A.press('block');
          for (let i = 0; i < 10; i++) A.update(.05);
          const bl = A.view().bl; A.release('block'); SW.Combat.active = true;
          return { bl: +bl.toFixed(2) };
        }""")
        rec('Spiel: Deckung aus dem Kampf kommt in den Ansichtsdaten an', blk['bl'] > .8, blk)
        drag = pg2.evaluate("""() => {
          const A = SW.Arena, s = A.debug(); s.state = 'fight'; s.lockOn = false;
          const y0 = s.yaw, c = document.getElementById('game');
          const ev = (t, x) => new PointerEvent(t, { clientX: x, clientY: 200, pointerId: 1, bubbles: true });
          c.dispatchEvent(ev('pointerdown', 700)); c.dispatchEvent(ev('pointermove', 760)); c.dispatchEvent(ev('pointerup', 760));
          return { dy: s.yaw - y0 };
        }""")
        rec('Freie Kamera: Ziehen nach rechts dreht nach rechts', drag['dy'] > .1, drag)
        # Tempo: freie Kamera laeuft schneller als Lock-on (gleiche 0,45 s, vorwaerts)
        # Simuliert 0,5 s in festen Schritten, weil der Headless-Loop stark gedrosselt ist.
        run = pg2.evaluate("""() => {
          const A = SW.Arena, s = A.debug();
          SW.Combat.active = false; // Hauptschleife uebernimmt die Simulation nicht mehr
          s.state = 'fight'; s.hurt = 0; s.pm = null; s.dodgeT = 0; s.bl = 0; A.release('block');
          s.boss.st = 'rec'; s.boss.dur = 999; s.boss.t = 0; s.boss.x = 8; s.boss.y = 0;
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }));
          const go = lock => { s.lockOn = lock; s.yaw = 0; s.px = 0; s.py = 0; for (let i = 0; i < 10; i++) A.update(.05); return s.px; };
          const free = go(false), locked = go(true);
          window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }));
          SW.Combat.active = true;
          return { free: +free.toFixed(2), locked: +locked.toFixed(2) };
        }""")
        rec('Freie Kamera laeuft schneller als Lock-on',
            run['free'] > run['locked'] * 1.1 and 3.2 < run['free'] < 3.9, run)
        pg2.wait_for_function("() => SW.View3D.perf.text().indexOf('FPS') === 0", timeout=10000)
        perf = pg2.evaluate("() => ({ on: SW.View3D.perf.visible(), box: !!document.getElementById('perf3d'), text: SW.View3D.perf.text() })")
        rec('Messung: FPS-Box laeuft im 3D-Kampf', perf['on'] and perf['box'] and 'FPS' in perf['text'], perf)
        if shot:
            pg2.screenshot(path=shot)
            print('Screenshot: ' + shot)
        pg2.evaluate("() => SW.View3D.perf.hide()")
        rec('Messung: Box laesst sich ausblenden', not pg2.evaluate("SW.View3D.perf.visible()"))

        # 3) Rueckfall: ohne WebGL bleibt Pixel
        pg3 = b.new_page(viewport={'width': 852, 'height': 393})
        pg3.add_init_script("window.WebGLRenderingContext = undefined; HTMLCanvasElement.prototype.getContext = function(){ return null; };")
        pg3.goto('http://localhost:8127/3d/test.html', timeout=60000)
        pg3.wait_for_timeout(1200)
        rec('Fallback: ohne WebGL meldet der Lader nogl', pg3.text_content('#state').find('nogl') >= 0)
        b.close()
finally:
    srv.terminate()

print('\nERGEBNIS: %d bestanden, %d fehlgeschlagen' % (sum(R), len(R) - sum(R)))
sys.exit(0 if all(R) else 1)
