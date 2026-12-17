#!/usr/bin/env python3
"""0.99.62/0.99.63 im echten Browser (852x393):
- Questliste startet leer (nicht mehr alle 89 Quests sichtbar).
- Gespraech mit dem Geber schaltet dessen Quest frei, Marker erscheint.
- Versteckte Quest bleibt aus der Liste; Speichern/Laden erhaelt die Freischaltung.
- Alter Spielstand ohne seen-Feld bleibt voll freigeschaltet.
- Haendler-Ereignis setzt einen echten NPC und entfernt ihn beim Aufloesen.
"""
import subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = 8186
ROOT = Path(__file__).resolve().parent.parent
os_env = None
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=str(ROOT),
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = fails = 0


def ok(cond, msg, info=''):
    global checks, fails
    checks += 1
    if not cond:
        fails += 1
        print('FAIL', msg, info)


def ev(pg, js):
    return pg.evaluate(js)


try:
    time.sleep(.8)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='networkidle', timeout=90000)
        pg.wait_for_timeout(900)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(800)
        ev(pg, 'SW.Dialog.has = () => false')

        ok(ev(pg, 'SW.version === "0.99.64"'), 'Version 0.99.64 geladen', ev(pg, 'SW.version'))

        # 1. Frischer Spielstand: keine Quest sichtbar, Liste leer.
        fresh = ev(pg, '''() => {
          const Q = SW.Quests, D = SW.Data;
          return { total: D.quests.length, visible: D.quests.filter(q => Q.visible(q)).length,
                   statusElder1: Q.status('elder1'), seen: Object.keys(Q.seen).length, legacy: Q.legacy };
        }''')
        ok(fresh['total'] == 89, '89 Quests in den Daten', fresh)
        ok(fresh['visible'] == 0, 'Frische Questliste ist leer', fresh)
        ok(fresh['statusElder1'] == 'avail' and fresh['legacy'] is False, 'Status bleibt avail, kein Altmodus', fresh)

        ev(pg, "SW.UI.open('quests')")
        pg.wait_for_timeout(300)
        rows = ev(pg, "document.querySelectorAll('#menu-panel .qrow').length")
        ok(rows == 0, 'Quest-Menue zeigt keine unentdeckten Quests', rows)
        ev(pg, "document.getElementById('menu-close').click()")
        pg.wait_for_timeout(150)

        # 2. Gespraech mit dem Geber schaltet frei, Marker erscheint.
        talk = ev(pg, '''() => {
          const Q = SW.Quests, n = SW.Shop.npcs.find(x => x.id === 'n_elder');
          const before = { vis: Q.visible(Q.get('elder1')), mark: Q.mark('n_elder') };
          Q.open(n, true); Q.close();
          const q = Q.get('elder1');
          return { before: before, vis: Q.visible(q), mark: Q.mark('n_elder'), seen: !!Q.seen.n_elder };
        }''')
        ok(not talk['before']['vis'] and talk['before']['mark'] == 0, 'Vor Gespraech gesperrt', talk)
        ok(talk['vis'] and talk['seen'] and talk['mark'] == 1, 'Nach Gespraech frei und Marker da', talk)

        ev(pg, "SW.UI.open('quests')")
        pg.wait_for_timeout(300)
        menu = ev(pg, '''() => {
          const Q = SW.Quests, D = SW.Data;
          const rows = Array.from(document.querySelectorAll('#menu-panel .qrow')).map(b => b.textContent);
          return { n: rows.length, vis: D.quests.filter(q => Q.visible(q)).length,
                   hasElder1: rows.some(t => t.indexOf(SW.t('qn_elder1')) >= 0) };
        }''')
        ok(menu['n'] == menu['vis'] and menu['n'] >= 1 and menu['hasElder1'], 'Menue zeigt nur freigeschaltete Quests', menu)
        ev(pg, "document.getElementById('menu-close').click()")
        pg.wait_for_timeout(150)

        # 3. Versteckte Quest bleibt aus der Liste und hat keinen Marker.
        hid = ev(pg, '''() => {
          const Q = SW.Quests, q = Q.get('elder1'); q.hidden = true;
          const vis = Q.visible(q), mark = Q.mark('n_elder');
          delete q.hidden;
          return { vis: vis, mark: mark, back: Q.visible(q) };
        }''')
        ok(hid['vis'] is False and hid['mark'] == 0 and hid['back'] is True, 'Versteckte Quest nicht sichtbar', hid)

        # 4. Speichern/Laden erhaelt die Freischaltung.
        save = ev(pg, '''() => {
          const Q = SW.Quests;
          SW.Save.save();
          Q.seen = {}; Q.legacy = false;
          const hidden = Q.visible(Q.get('elder1'));
          SW.Save.load();
          return { hidden: hidden, after: Q.visible(Q.get('elder1')), seen: !!Q.seen.n_elder };
        }''')
        ok(save['hidden'] is False and save['after'] is True and save['seen'], 'Freischaltung ueberlebt Speichern/Laden', save)

        # 5. Alter Spielstand ohne seen-Feld bleibt voll freigeschaltet.
        old = ev(pg, '''() => {
          const Q = SW.Quests, oldSt = { st: { elder1: 'done' }, ch: {} };
          Q.load(oldSt);
          const legacy = Q.legacy, vis = Q.visible(Q.get('elder2'));
          const d = Q.dump(); Q.load(JSON.parse(JSON.stringify(d)));
          return { legacy: legacy, vis: vis, after: Q.visible(Q.get('elder2')) };
        }''')
        ok(old['legacy'] and old['vis'] and old['after'], 'Alter Spielstand bleibt freigeschaltet', old)

        # 6. Haendler-Ereignis: echter NPC in der Welt, Hinweis nur mit NPC.
        mer = ev(pg, '''() => {
          const E = SW.Events, p = SW.Player;
          E.reset(); SW.Time.day = 5; SW.Time.h = 12;
          const c = E.trigger('merchant', p.x + 3, p.y);
          const m = SW.Shop.npcs.find(n => n.id === 'ev_merchant');
          const out = { cur: c ? c.kind : null, npc: !!m, same: !!(m && c && m.x === c.x && m.y === c.y),
                        role: m ? m.role : null, note: !!SW.Quests.ev.merchant };
          if (c) E.resolve(c.id);
          out.gone = !SW.Shop.npcs.some(n => n.id === 'ev_merchant');
          return out;
        }''')
        ok(mer['cur'] == 'merchant_travel' and mer['npc'] and mer['same'] and mer['role'] == 'general', 'Haendler-NPC am Ereignisort', mer)
        ok(mer['gone'] and mer['note'], 'NPC entfernt, Ereignis notiert', mer)

        ok(not errs, 'Keine Laufzeitfehler', errs[:3])
        b.close()
finally:
    srv.terminate(); srv.wait()
print('%d/%d checks passed' % (checks - fails, checks))
if fails:
    sys.exit(1)
