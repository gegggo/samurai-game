#!/usr/bin/env python3
"""Minimap, Kompass und Koordinaten (0.99.60).

Prueft im echten Browser (852x393): kein separates Richtungsquadrat, Koordinaten
ohne Hintergrund/heller Schrift, Minimap dreht mit der Blickrichtung, Himmels-
richtungen N/O/S/W liegen am Kartenrand und die aktuelle Richtung steht oben,
Marker und Spieler behalten ihre Position. Kein Geraetetest (Chromium headless).
"""
import json, os, re, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = 8168
ROOT = Path(__file__).resolve().parent.parent
SHOTS = os.environ.get('SHOTS_DIR', '')
if SHOTS:
    Path(SHOTS).mkdir(parents=True, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = fails = 0
errs = []


def ok(cond, msg, info=''):
    global checks, fails
    checks += 1
    if not cond:
        fails += 1
        print('FAIL', msg, info)


def ev(pg, js, arg=None):
    return pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)


def shot(pg, name):
    if SHOTS:
        pg.screenshot(path=str(Path(SHOTS) / name))


def mini_texts(pg):
    """Letzte Zeichen-Aufrufe der Minimap holen (seit dem letzten Leeren)."""
    return ev(pg, "() => window.__miniText.slice(-8)")


def wait_until(pg, cond, timeout=5.0):
    """Auf die weiche Karten-Drehung warten (headless ist oft langsam)."""
    end = time.time() + timeout
    while time.time() < end:
        if cond():
            return True
        pg.wait_for_timeout(120)
    return False


try:
    time.sleep(.8)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='networkidle', timeout=90000)
        pg.wait_for_timeout(900)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(800)
        ev(pg, 'SW.Dialog.has = () => false')

        # 1) Kein separates Richtungsquadrat mehr.
        removed = ev(pg, "() => ({ compass: document.getElementById('compass') === null, mini: !!document.getElementById('mini'), pos: !!document.getElementById('pos'), lang: SW.lang })")
        ok(removed['compass'], 'Kompass-Element #compass entfernt', str(removed))
        ok(removed['mini'] and removed['pos'], 'Minimap und Koordinaten vorhanden', str(removed))

        # 2) Koordinatenanzeige: kein Hintergrund, weisse Schrift, Schatten, unter der Minimap.
        st = ev(pg, """() => {
          const e = document.getElementById('pos'), s = getComputedStyle(e), b = e.getBoundingClientRect();
          const m = document.getElementById('mini').getBoundingClientRect();
          const se = document.getElementById('season').getBoundingClientRect();
          return { bg: s.backgroundColor, bgImg: s.backgroundImage, border: s.borderTopWidth, shadow: s.boxShadow,
                   color: s.color, tsh: s.textShadow, text: e.textContent, left: b.left, top: b.top,
                   miniLeft: m.left, miniBottom: m.bottom, seasonTop: se.top, vw: innerWidth };
        }""")
        ok(st['bg'] in ('rgba(0, 0, 0, 0)', 'transparent') and st['bgImg'] == 'none', 'kein Hintergrund der Koordinaten', str(st))
        ok(st['border'] == '0px' and (st['shadow'] in ('none', '')), 'kein Rahmen/Schattenkasten', str(st))
        ok(st['color'] == 'rgb(255, 255, 255)', 'weisse Schrift', st['color'])
        ok(st['tsh'] not in ('none', ''), 'Textkontur/Schatten vorhanden', st['tsh'])
        ok(st['top'] >= st['miniBottom'] - 4 and abs(st['top'] - st['miniBottom']) <= 12, 'Koordinaten direkt unter der Minimap', str(st))
        ok(abs(st['left'] - st['miniLeft']) <= 3, 'linksbuendig mit der Minimap', str(st))
        ok(st['seasonTop'] > st['top'], 'Jahreszeit unter den Koordinaten', str(st))
        ok(re.match(r'^X \d+ · Z -?\d+ · Y \d+$', st['text'] or '') is not None, 'Koordinatentext', st['text'])
        shot(pg, 'minimap_compass_default.png')

        # Hook: Zeichenaufrufe der Minimap mitschreiben (Text, Position, Farbe).
        ev(pg, """() => {
          window.__miniText = [];
          const proto = CanvasRenderingContext2D.prototype, orig = proto.fillText;
          if (!proto.__miniHook) {
            proto.__miniHook = true;
            proto.fillText = function (t, x, y) {
              if (this.canvas && this.canvas.id === 'mini') window.__miniText.push({ t: String(t), x: x, y: y, fill: String(this.fillStyle) });
              return orig.apply(this, arguments);
            };
          }
        }""")
        dims = ev(pg, "() => { const m = document.getElementById('mini'); return { w: m.width, h: m.height, lang: SW.lang }; }")
        w, h = dims['w'], dims['h']
        letters = ['N', 'E', 'S', 'W'] if dims['lang'] != 'de' else ['N', 'O', 'S', 'W']
        gold = '#ffd66b'

        def latest_letters(pg, letters):
            got = mini_texts(pg)
            out = {}
            for it in got:
                if it['t'] in letters:
                    out[it['t']] = it
            return out

        # 3) Blick nach Norden: N oben (gold), E rechts, S unten, W links.
        # 0.99.64: Die weiche Drehung braucht im Software-Rendering mehrere Schritte.
        # Auf die volle Zielgeometrie mit Sicherheitsrand warten, statt nur N.y zu pruefen;
        # sonst wird die Karte mitten in der Drehung gelesen (Flake).
        def north_ready():
            q = latest_letters(pg, letters)
            if len(q) != 4:
                return False
            return (q['N'].get('y', 999) < h * .2 and abs(q['N'].get('x', 0) - w / 2) < w * .05
                    and q[letters[1]].get('x', 0) > w * .76 and abs(q[letters[1]].get('y', 0) - h / 2) < h * .08
                    and q['S'].get('y', 0) > h * .76 and abs(q['S'].get('x', 0) - w / 2) < w * .08
                    and q['W'].get('x', 999) < w * .24 and abs(q['W'].get('y', 0) - h / 2) < h * .08)
        ev(pg, "() => { window.__miniText.length = 0; SW.Player.face = -Math.PI / 2; }")
        wait_until(pg, north_ready)
        L = latest_letters(pg, letters)
        ok(all(k in L for k in letters), 'alle vier Himmelsrichtungen am Rand', str(L))
        if all(k in L for k in letters):
            ok(L['N']['fill'] == gold and L['N']['y'] < h * .25 and abs(L['N']['x'] - w / 2) < w * .08, 'Norden oben und aktiv', json.dumps(L['N']))
            ok(L[letters[1]]['x'] > w * .72 and abs(L[letters[1]]['y'] - h / 2) < h * .1, 'Osten rechts', json.dumps(L[letters[1]]))
            ok(L['S']['y'] > h * .72, 'Sueden unten', json.dumps(L['S']))
            ok(L['W']['x'] < w * .28, 'Westen links', json.dumps(L['W']))
            ok(L['N']['fill'] == gold and L['S']['fill'] != gold and L['W']['fill'] != gold, 'nur aktuelle Richtung hervorgehoben')
        shot(pg, 'minimap_compass_north.png')

        # 4) Blick nach Osten: Karte dreht, Osten liegt oben (gold), Norden links.
        def east_ready():
            q = latest_letters(pg, letters)
            if len(q) != 4:
                return False
            return (q[letters[1]].get('y', 999) < h * .2 and abs(q[letters[1]].get('x', 0) - w / 2) < w * .05
                    and q['N'].get('x', 0) < w * .24 and abs(q['N'].get('y', 0) - h / 2) < h * .08
                    and q['S'].get('x', 0) > w * .76 and abs(q['S'].get('y', 0) - h / 2) < h * .08
                    and q['W'].get('y', 0) > h * .76 and abs(q['W'].get('x', 0) - w / 2) < w * .08)
        ev(pg, "() => { window.__miniText.length = 0; SW.Player.face = 0; }")
        wait_until(pg, east_ready)
        L = latest_letters(pg, letters)
        ok(all(k in L for k in letters), 'alle vier Himmelsrichtungen nach Drehung', str(L))
        if all(k in L for k in letters):
            ok(L[letters[1]]['fill'] == gold and L[letters[1]]['y'] < h * .25, 'Osten oben und aktiv', json.dumps(L[letters[1]]))
            ok(L['N']['x'] < w * .28 and abs(L['N']['y'] - h / 2) < h * .1, 'Norden links', json.dumps(L['N']))
            ok(L['S']['x'] > w * .72, 'Sueden rechts', json.dumps(L['S']))
            ok(L['W']['y'] > h * .72, 'Westen unten', json.dumps(L['W']))
        shot(pg, 'minimap_compass_east.png')

        # 5) Marker und Spieler behalten ihre Position: gelber Pin oestlich des Spielers
        #    liegt bei Blick nach Norden rechts, bei Blick nach Osten oben; Spieler mittig.
        def yellow_around(pg, dx, dy, rad=9):
            return ev(pg, """([dx, dy, rad]) => {
              const m = document.getElementById('mini'), c = m.getContext('2d'), w = m.width, h = m.height;
              const cx = Math.round(w / 2 + dx), cy = Math.round(h / 2 + dy);
              const x0 = Math.max(0, cx - rad), y0 = Math.max(0, cy - rad), x1 = Math.min(w, cx + rad + 1), y1 = Math.min(h, cy + rad + 1);
              const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
              let n = 0;
              for (let i = 0; i < d.length; i += 4) if (d[i] > 205 && d[i + 1] > 150 && d[i + 1] < 225 && d[i + 2] < 125) n++;
              return n;
            }""", [dx, dy, rad])

        def white_center(pg):
            return yellow_around(pg, 0, 0, 4)

        ev(pg, """() => { SW.UI.pins.length = 0; SW.UI.pins.push({ x: SW.Player.x + 120, y: SW.Player.y });
                        SW.Player.face = -Math.PI / 2; }""")
        off = round(120 / 8 * (w / 60))  # 120 Welteinheiten in Minimap-Pixeln
        wait_until(pg, lambda: yellow_around(pg, off, 0) > 5)
        right_n = yellow_around(pg, off, 0)
        up_n = yellow_around(pg, 0, -off)
        ok(right_n > 5, 'Pin oestlich liegt bei Nordblick rechts', str(right_n))
        ok(up_n < right_n, 'Pin nicht faelschlich oben bei Nordblick', str((right_n, up_n)))
        shot(pg, 'minimap_compass_pin_north.png')

        ev(pg, "() => { SW.Player.face = 0; }")
        wait_until(pg, lambda: yellow_around(pg, 0, -off) > 5 and yellow_around(pg, off, 0) < 3)
        right_e = yellow_around(pg, off, 0)
        up_e = yellow_around(pg, 0, -off)
        ok(up_e > 5, 'Pin oestlich liegt bei Ostblick oben (Karte gedreht)', str(up_e))
        ok(right_e < up_e, 'Pin nicht mehr rechts bei Ostblick', str((right_e, up_e)))
        # Spielerpfeil bleibt in der Mitte (weisse Pixel am Zentrum).
        ctr = ev(pg, """() => {
          const m = document.getElementById('mini'), c = m.getContext('2d'), d = c.getImageData(m.width / 2 - 3, m.height / 2 - 9, 7, 14).data;
          let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 230 && d[i + 2] > 230) n++;
          return n;
        }""")
        ok(ctr > 3, 'Spielersymbol bleibt in der Kartenmitte', str(ctr))
        shot(pg, 'minimap_compass_pin_east.png')

        # 6) Karte bleibt bei gerader Blickrichtung stabil (kein Flackern der Drehung).
        ev(pg, "() => { window.__miniText.length = 0; }")
        pg.wait_for_timeout(600)
        L = latest_letters(pg, letters)
        if all(k in L for k in letters):
            ok(abs(L[letters[1]]['y'] - min(q['y'] for q in L.values())) < 2, 'Richtung bleibt oben stehen', json.dumps(L))
        ev(pg, "() => { SW.UI.pins.length = 0; }")

        ok(not errs, 'keine Laufzeitfehler', str(errs[:3]))
        b.close()

        print('%d checks, %d fails' % (checks, fails))
        if fails:
            raise SystemExit(1)
finally:
    srv.terminate()
    srv.wait()
