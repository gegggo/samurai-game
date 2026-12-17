#!/usr/bin/env python3
"""Kampf-HUD (0.99.57): Arena, Duell und Weltkampf.

Prueft gemeinsame HUD-Anzeige in der Arena (Zahlen, Bossbalken, Phasen),
Nicht-Ueberlappung im Quer- und Hochformat, Schadensrest, Regen-Puls,
kritischen Zustand, deutsche/englische Beschriftung, Ausblendung der
FPS-Box im Kampf sowie das erweiterte Weltkampf-HUD.
"""
import json, os, re, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = 8166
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

        ok(ev(pg, "typeof SW.CombatHud === 'object' && typeof SW.CombatHud.draw === 'function'"), 'CombatHud geladen')
        ok(ev(pg, "!!document.querySelector('script[src*=\"combat-hud.js\"]')"), 'Skript in index.html')

        # --- Layout: Querformat, Hochformat, sehr schmal, 2x DPR ---
        lay = ev(pg, '''() => {
          const out = {};
          for (const [cw, ch, dpr] of [[852,393,1],[1704,786,2],[568,320,1],[320,568,1],[750,1334,2]]) {
            const old = SW.dpr; SW.dpr = dpr;
            const L = SW.CombatHud.layout(cw, ch, true);
            out[cw + 'x' + ch + '@' + dpr] = L;
            SW.dpr = old;
          }
          return out;
        }''')
        for k, L in lay.items():
            cw = int(k.split('x')[0]); ch = int(k.split('x')[1].split('@')[0])
            pl, bo = L['player'], L['boss']
            ok(pl['x'] >= 0 and pl['y'] >= 0 and pl['x'] + pl['w'] <= cw + .01 and pl['y'] + pl['h'] <= ch + .01, 'Spielerpanel im Bild ' + k, str(pl))
            ok(bo['x'] >= 0 and bo['y'] >= 0 and bo['x'] + bo['w'] <= cw + .01 and bo['y'] + bo['h'] <= ch + .01, 'Bosspanel im Bild ' + k, str(bo))
            overlap = not (pl['x'] + pl['w'] <= bo['x'] or bo['x'] + bo['w'] <= pl['x'] or pl['y'] + pl['h'] <= bo['y'] or bo['y'] + bo['h'] <= pl['y'])
            ok(not overlap, 'Panel ueberlappen nicht ' + k, json.dumps({'p': pl, 'b': bo}))
            ok(bo['w'] >= 150 * L['dpr'] - .01, 'Bossbalken lesbar breit ' + k, str(bo['w']))
        ok(lay['852x393@1']['boss']['x'] >= lay['852x393@1']['player']['x'] + lay['852x393@1']['player']['w'], 'Querformat: Boss rechts')
        ok(lay['320x568@1']['boss']['y'] >= lay['320x568@1']['player']['y'] + lay['320x568@1']['player']['h'], 'Schmal: Boss unter Spieler')

        # --- Gezeichnete Texte (EN/DE), Schadensrest, Regen, kritisch ---
        res = ev(pg, '''() => {
          const seen = [];
          const orig = CanvasRenderingContext2D.prototype.fillText;
          CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { seen.push(String(t)); return orig.apply(this, arguments); };
          const c = document.createElement('canvas'); c.width = 852; c.height = 393;
          const ctx = c.getContext('2d');
          const out = {};
          SW.lang = 'en'; SW.CombatHud.reset();
          SW.CombatHud.draw(ctx, 852, 393, 1, { hp: 100, maxHp: 100, ki: 100, maxKi: 100 });
          SW.CombatHud.draw(ctx, 852, 393, 1.1, { hp: 40, maxHp: 100, ki: 100, maxKi: 100 });
          const hit = SW.CombatHud.debug();
          SW.CombatHud.draw(ctx, 852, 393, 1.2, { hp: 40, maxHp: 100, ki: 100, maxKi: 100 });
          const lagging = SW.CombatHud.debug();
          SW.CombatHud.draw(ctx, 852, 393, 1.8, { hp: 40, maxHp: 100, ki: 50, maxKi: 100 });
          const kiHit = SW.CombatHud.debug();
          SW.CombatHud.draw(ctx, 852, 393, 2.0, { hp: 40, maxHp: 100, ki: 70, maxKi: 100 });
          const regen = SW.CombatHud.debug();
          SW.CombatHud.reset(); seen.length = 0;
          SW.CombatHud.draw(ctx, 852, 393, 2.5, { hp: 18, maxHp: 100, ki: 42, maxKi: 100,
            boss: { name: 'Bandit Chief', hp: 780, max: 780, phase: 1, phaseMax: 3, phases: [{at: .66}, {at: .33}] } });
          const crit = SW.CombatHud.debug();
          const en = seen.join('|');
          SW.CombatHud.reset(); seen.length = 0; SW.lang = 'de';
          SW.CombatHud.draw(ctx, 852, 393, 3, { hp: 18, maxHp: 100, ki: 42, maxKi: 100 });
          const de = seen.join('|');
          SW.CombatHud.reset(); seen.length = 0; SW.lang = 'en';
          SW.CombatHud.draw(ctx, 852, 393, 4, { hp: 50, maxHp: 100, ki: 80, maxKi: 100,
            boss: { name: 'The Extremely Long Ancient Guardian Of The Forgotten Jade Shrine', hp: 900, max: 1000, phase: 0, phaseMax: 1 } });
          const longName = seen.join('|');
          CanvasRenderingContext2D.prototype.fillText = orig;
          SW.lang = 'en';
          return { hit, lagging, kiHit, regen, crit, en, de, longName };
        }''')
        ok(res['hit']['lagHp'] == 100 and res['hit']['lagUntil'] > 1.1 and res['hit']['hitUntil'] > 1.1, 'Schadensrest und Trefferblitz gesetzt', str(res['hit']))
        ok(res['lagging']['lagHp'] == 100, 'Schadensrest bleibt kurz stehen', str(res['lagging']))
        ok(res['kiHit']['kiHitUntil'] > 1.8, 'Ausdauerverbrauch markiert', str(res['kiHit']))
        ok(abs(res['regen']['lagHp'] - 40) < .01 and res['regen']['regenUntil'] > 2.0, 'Schadensrest laeuft ab, Regen-Puls gesetzt', str(res['regen']))
        ok(res['crit']['crit'] is True and res['crit']['lagHp'] == 18, 'Kritischer Zustand erkannt', str(res['crit']))
        for s in ['HP', '18 / 100', 'Stamina', '42 / 100', 'CRITICAL', 'Bandit Chief', 'Phase 2/3']:
            ok(s in res['en'], 'EN-Text gezeichnet: ' + s, res['en'])
        # 0.99.62 (Punkt 25): Boss-HP steht nur noch als Balken da, keine Zahlen.
        ok('780' not in res['en'] and 'HP 780' not in res['en'], 'Boss-HP ohne Zahl im HUD', res['en'])
        for s in ['LP', 'Ausdauer', 'KRITISCH']:
            ok(s in res['de'], 'DE-Text gezeichnet: ' + s, res['de'])
        ok('…' in res['longName'], 'Langer Bossname wird gekuerzt', res['longName'])
        ok('Forgotten Jade Shrine' not in res['longName'], 'Kein ueberlanger Bossname')

        # --- Arena-Integration mit Bosskampf ---
        arena = ev(pg, '''() => {
          const s = SW.Combat.spots.find(q => q.type === 'boss');
          SW.Arena.start(s);
          const d = SW.Arena.debug();
          d.php = d.pmax * .18; d.ki = d.kmax * .42; d.hp = d.max * .55; d.state = 'fight'; d.t = 0; d.boss.wait = 99;
          SW.CombatHud.reset();
          return { active: SW.Arena.active, perf: SW.Perf.visible(), pmax: d.pmax };
        }''')
        ok(arena['active'], 'Arena gestartet')
        ok(arena['perf'] is False, 'FPS-Box in der Arena ausgeblendet')
        pg.wait_for_timeout(350)
        dbg = ev(pg, 'SW.CombatHud.debug()')
        ok(dbg and dbg['crit'] is True, 'Arena: kritischer Zustand aktiv', str(dbg))
        ok(dbg and abs(dbg['hp'] - arena['pmax'] * .18) < 1, 'Arena: Spieler-LP im HUD', str(dbg))
        ok(ev(pg, "document.body.classList.contains('combat')"), 'Arena: Kampfmodus aktiv')
        shot(pg, 'combat-hud-arena.png')
        # Boss bleibt rechts, Spieler links, keine Ueberlappung im echten Layout
        L = ev(pg, 'SW.CombatHud.layout(852, 393, true)')
        ok(L['boss']['x'] >= L['player']['x'] + L['player']['w'], 'Arena 852x393: Bossbalken rechts', str(L))
        # Treffer: Schadensrest
        ev(pg, '''() => { const d = SW.Arena.debug(); d.php = d.pmax * .08; }''')
        pg.wait_for_timeout(70)
        hit = ev(pg, 'SW.CombatHud.debug()')
        ok(hit and hit['lagHp'] > hit['hp'] + 1, 'Arena: Schadensrest nach Treffer', str(hit))
        # Arena beenden -> FPS-Box wieder erlaubt
        ev(pg, "(() => { const d = SW.Arena.debug(); d.state = 'win'; d.t = 99; })()")
        pg.wait_for_timeout(600)
        ok(ev(pg, 'SW.Arena.active') is False, 'Arena beendet')
        ok(ev(pg, 'SW.Perf.visible()') is True, 'FPS-Box nach Arena wieder verfuegbar')

        # --- Weltkampf-HUD ---
        ev(pg, "(() => { if (SW.UI && SW.UI.hideDeath) SW.UI.hideDeath(); })()")
        pos = ev(pg, '''() => {
          const s = SW.Combat.spots.find(q => !q.dead && q.type !== 'boss' && !q.dungeon && !q.amb && SW.Combat.on(q));
          SW.Player.x = s.x + .6; SW.Player.y = s.y + .2; SW.cam.x = s.x; SW.cam.y = s.y;
          return { x: s.x, y: s.y };
        }''')
        started = False
        for _ in range(30):
            pg.wait_for_timeout(100)
            if ev(pg, 'SW.WCombat.active && document.body.classList.contains("wcombat")'):
                started = True
                break
        ok(started, 'Weltkampf gestartet', str(pos))
        wc = ev(pg, '''() => {
          const P = SW.WCombat.pose();
          P.php = P.pmax * .18; P.ki = P.pmax * .5;
          return { pmax: P.pmax, php: P.php };
        }''')
        pg.wait_for_timeout(180)
        dom = ev(pg, '''() => {
          const n = document.getElementById('vitals-num'), v = document.getElementById('hud-vitals');
          const r = v.getBoundingClientRect(), nr = n.getBoundingClientRect();
          const mini = document.getElementById('mini').getBoundingClientRect();
          return { text: n.innerText, display: getComputedStyle(n).display, crit: v.classList.contains('crit'),
            panel: { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom },
            num: { x: nr.x, y: nr.y, w: nr.width, h: nr.height }, mini: { top: mini.top }, vw: innerWidth };
        }''')
        ok(dom['display'] != 'none', 'Weltkampf: Zahlen sichtbar')
        mk = re.search(r'Stamina (\d+)', dom['text'])
        ok('HP 18' in dom['text'] and mk and 50 <= int(mk.group(1)) <= 64, 'Weltkampf: HP- und Ausdauerzahlen', dom['text'])
        ok('CRITICAL' in dom['text'] and dom['crit'], 'Weltkampf: kritischer Zustand', dom['text'])
        ok(dom['panel']['x'] >= 0 and dom['panel']['right'] <= dom['vw'] and dom['panel']['y'] >= 0, 'Weltkampf-Panel im Bild', str(dom['panel']))
        ok(dom['num']['x'] >= dom['panel']['x'] and dom['num']['x'] + dom['num']['w'] <= dom['panel']['right'] + .01, 'Weltkampf-Zahlen im Panel', str(dom['num']))
        ok(dom['panel']['bottom'] <= dom['mini']['top'] + 1, 'Weltkampf-Panel ueberlappt Minikarte nicht', str(dom))
        shot(pg, 'combat-hud-world.png')
        # Normale Werte -> kein kritischer Zustand
        ev(pg, '''() => { const P = SW.WCombat.pose(); P.php = P.pmax; P.ki = P.pmax; }''')
        pg.wait_for_timeout(160)
        norm = ev(pg, '''() => ({ text: document.getElementById('vitals-num').innerText, crit: document.getElementById('hud-vitals').classList.contains('crit') })''')
        ok(('CRITICAL' not in norm['text']) and norm['crit'] is False, 'Weltkampf: normaler Zustand ohne Warnung', str(norm))
        # Schmale Breite: Panel bleibt im Bild
        pg.set_viewport_size({'width': 360, 'height': 640})
        pg.wait_for_timeout(250)
        narrow = ev(pg, '''() => { document.body.classList.add('wcombat'); const r = document.getElementById('hud-vitals').getBoundingClientRect(); return { x: r.x, right: r.right, vw: innerWidth }; }''')
        ok(narrow['x'] >= 0 and narrow['right'] <= narrow['vw'] + .5, 'Weltkampf-Panel bei 360 px im Bild', str(narrow))

        ok(not errs, 'Keine Seitenfehler', str(errs))
        b.close()
except Exception as e:
    fails += 1
    print('ERROR', repr(e), flush=True)
finally:
    srv.terminate(); srv.wait()

print('%d/%d Checks bestanden' % (checks - fails, checks))
sys.exit(1 if fails else 0)
