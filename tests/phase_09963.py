#!/usr/bin/env python3
"""0.99.63: funktionale Pruefung im echten Browser (Chromium headless).

Deckt ab: fuenfter Cloudsteppe-Dungeon in der begehbaren Welt (Thema, Architektur,
Bossraum), einheitliche Herz-/Ausdauerzeichen im Kampf-HUD, organische Dorfstellen
und Sprungflaechen-Konfiguration. Kein Ersatz fuer einen echten iPhone-Test.
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8193
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
        pg.evaluate('SW.Dialog.has = () => false')
        r = pg.evaluate("""() => {
          const out = {}, D = SW.Dungeons, W = SW.DungeonWorld;
          out.ids = D.list().map(d => d.id);
          out.cloud = D.list().find(d => d.id === 'skybound_sanctum') || null;
          out.enter = W.enter('skybound_sanctum');
          if (SW.Engine && SW.Engine.pause) SW.Engine.pause('phase09963');
          let s = W.state();
          out.theme = s.theme; out.start = s.roomName;
          out.entranceProps = s.props.map(p => p.kind);
          W.debug.gotoRoom(2); s = W.state();
          out.combatProps = s.props.map(p => p.kind); out.enemies = s.enemies.length;
          W.debug.gotoRoom(5); s = W.state();
          out.bossRoom = s.roomName; out.boss = s.boss && s.boss.name; out.bossProps = s.props.map(p => p.kind);
          out.bossLinks = s.links;
          W.debug.leave(false);
          // HUD: Layout mit groesserem Spielerpanel (Herz-Reihe + Ring) bleibt im Bild.
          const L = SW.CombatHud.layout(852, 393, true);
          const pl = L.player, bo = L.boss;
          out.hud = { ph: pl.h, fs: L.fs,
            inFrame: pl.x >= 0 && pl.y >= 0 && pl.x + pl.w <= 852.01 && pl.y + pl.h <= 393.01 && bo.x >= 0 && bo.y >= 0 && bo.x + bo.w <= 852.01 && bo.y + bo.h <= 393.01,
            overlap: !(pl.x + pl.w <= bo.x || bo.x + bo.w <= pl.x || pl.y + pl.h <= bo.y || bo.y + bo.h <= pl.y) };
          // HUD zeichnen: Herz- und Ringbogen-Aufrufe muessen kommen.
          let arcs = 0, seen = [];
          const oc = CanvasRenderingContext2D.prototype.arc;
          const ot = CanvasRenderingContext2D.prototype.fillText;
          CanvasRenderingContext2D.prototype.arc = function () { arcs++; return oc.apply(this, arguments); };
          CanvasRenderingContext2D.prototype.fillText = function (t) { seen.push(String(t)); return ot.apply(this, arguments); };
          const cv = document.createElement('canvas'); cv.width = 852; cv.height = 393;
          SW.CombatHud.reset(); SW.lang = 'en';
          SW.CombatHud.draw(cv.getContext('2d'), 852, 393, 1, { hp: 60, maxHp: 100, ki: 50, maxKi: 100,
            boss: { name: 'Bandit Chief', hp: 500, max: 780, phase: 1, phaseMax: 3, phases: [{at:.66},{at:.33}] } });
          CanvasRenderingContext2D.prototype.arc = oc; CanvasRenderingContext2D.prototype.fillText = ot;
          out.hudDraw = { arcs: arcs, hasHp: seen.indexOf('HP') >= 0, hasKi: seen.indexOf('Stamina') >= 0, hasBoss: seen.indexOf('Bandit Chief') >= 0 };
          // Doerfer: unregelmaessige, nicht ueberlappende Haeuser, gleiche Anzahl.
          const groups = { hinode: 8, sunsetvillage: 6, ambervillage: 6, sakuratown: 12, peak: 4 }, vs = {};
          for (const g in groups) {
            const hs = SW.World.S.filter(s => s.grp === g && s.type === 'house');
            const ys = Array.from(new Set(hs.map(s => s.y)));
            let overlap = 0;
            for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
              const a = hs[i], c = hs[j];
              if (a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y) overlap++;
            }
            vs[g] = { n: hs.length, ys: ys.length, sizes: Array.from(new Set(hs.map(s => s.w + 'x' + s.h))).length, overlap: overlap };
          }
          out.villages = vs;
          out.platforms = SW.SCALE.platforms;
          return out;
        }""")
        pg.wait_for_timeout(300)
        b.close()
        ok_theme = r.get('theme') == 'Cloudsteppe'
        checks = {
            'fuenfter Dungeon in der Liste': len(r.get('ids', [])) == 5 and 'skybound_sanctum' in r.get('ids', []),
            'Cloudsteppe-Dungeon startet': r.get('enter') is True and r.get('start') == 'Cloud Gate',
            'Regionales Thema Cloudsteppe': ok_theme,
            'Architektur im Eingang (Saeulen)': 'column' in r.get('entranceProps', []),
            'Architektur im Kampfraum (Saeulen, Feuerbecken)': 'column' in r.get('combatProps', []) and 'brazier' in r.get('combatProps', []) and r.get('enemies', 0) >= 2,
            'Himmels-Dekoration (Wolken, Windspiel)': 'cloud' in r.get('entranceProps', []) and 'windchime' in r.get('entranceProps', []),
            'Grosser Bossraum mit Saeulen und Boss': r.get('bossRoom') == 'Throne of Clouds' and bool(r.get('boss')) and r.get('bossProps', []).count('pillar') >= 4 and 'column' in r.get('bossProps', []),
            'Kampf-HUD: Spielerpanel mit Herz-Reihe im Bild, kein Ueberlapp': r.get('hud', {}).get('inFrame') and not r.get('hud', {}).get('overlap') and r.get('hud', {}).get('ph', 0) >= r.get('hud', {}).get('fs', 0) * 8,
            'Kampf-HUD zeichnet Herzen, Ausdauerring und Texte': r.get('hudDraw', {}).get('arcs', 0) >= 2 and r.get('hudDraw', {}).get('hasHp') and r.get('hudDraw', {}).get('hasKi') and r.get('hudDraw', {}).get('hasBoss'),
            'Sprungflaechen konfiguriert': bool(r.get('platforms')) and r['platforms'].get('branch', 0) >= 2 and r['platforms'].get('boulder', 0) >= .8,
            'Dorf Hinode: 8 Haeuser, unregelmaessig, keine Ueberlappung': r['villages']['hinode']['n'] == 8 and r['villages']['hinode']['ys'] >= 3 and r['villages']['hinode']['sizes'] >= 2 and r['villages']['hinode']['overlap'] == 0,
            'Doerfer Sunset/Amber: je 6 Haeuser, unregelmaessig': all(r['villages'][g]['n'] == 6 and r['villages'][g]['ys'] >= 3 and r['villages'][g]['overlap'] == 0 for g in ('sunsetvillage', 'ambervillage')),
            'Sakura-Stadt: 12 Haeuser, versetzte Reihen, keine Ueberlappung': r['villages']['sakuratown']['n'] == 12 and r['villages']['sakuratown']['ys'] >= 4 and r['villages']['sakuratown']['overlap'] == 0,
            'Bergdorf: 4 Haeuser, unregelmaessig': r['villages']['peak']['n'] == 4 and r['villages']['peak']['ys'] >= 3 and r['villages']['peak']['overlap'] == 0,
            'keine Laufzeitfehler': not errs,
        }
        for n, v in checks.items(): print(('PASS ' if v else 'FAIL ') + n)
        if errs: print('Runtime errors:', errs[:5])
        if not all(checks.values()):
            print('Details:', r)
            raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
