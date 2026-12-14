#!/usr/bin/env python3
"""Echter Spielablauf im Browser: NPC, Quest, Handel, Handwerk, Ausruestung, Skill, Speichern."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8149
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
        pg.wait_for_timeout(1200)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(900)

        # NPC ansprechen: Elder in Reichweite, Dialog oeffnen und schliessen.
        npc = pg.evaluate("""() => {
          const S = SW.Shop, P = SW.Player, n = S.npcs.find(x => x.id === 'n_elder');
          P.x = n.x; P.y = n.y + .8; P.z = null;
          const near = S.near(P);
          SW.Quests.open(n, true);
          const open = !!document.querySelector('#dlg.open');
          SW.Quests.close();
          return { near: near && near.id, open: open };
        }""")
        ok(npc['near'] == 'n_elder' and npc['open'], 'NPC ansprechen oeffnet den Dialog', npc)

        # Quest annehmen, Ziel erfuellen, abgeben.
        quest = pg.evaluate("""() => {
          const Q = SW.Quests, I = SW.Inv, spot = SW.Combat.spot('e_train');
          Q.st = {}; Q.ch = {};
          const accepted = Q.accept('elder1');
          const active = Q.status('elder1');
          spot.dead = true;
          const ready = Q.status('elder1');
          const before = I.coins;
          const done = Q.complete('elder1');
          return { accepted, active, ready, done, status: Q.status('elder1'), coins: I.coins - before };
        }""")
        ok(quest['accepted'] and quest['active'] == 'active', 'Quest angenommen', quest)
        ok(quest['ready'] == 'ready' and quest['done'] and quest['status'] == 'done', 'Quest abgeschlossen', quest)
        ok(quest['coins'] == 80, 'Questbelohnung einmal ausgezahlt', quest)

        # Kaufen und verkaufen beim allgemeinen Haendler.
        trade = pg.evaluate("""() => {
          const S = SW.Shop, I = SW.Inv, n = S.npcs.find(x => x.role === 'general');
          S.open(n, true); I.coins = 500; delete I.bag.herb;
          const bought = S.buy('herb', 1), have = I.bag.herb || 0;
          const coinsAfterBuy = I.coins;
          const sold = S.sell('herb', 1);
          S.close();
          return { bought, have, coinsAfterBuy, sold, left: I.bag.herb || 0, coins: I.coins };
        }""")
        ok(trade['bought'] and trade['have'] == 1 and trade['coinsAfterBuy'] < 500, 'Gegenstand gekauft', trade)
        ok(trade['sold'] and trade['left'] == 0 and trade['coins'] > trade['coinsAfterBuy'], 'Gegenstand verkauft', trade)

        # Handwerk an der Schmiede.
        craft = pg.evaluate("""() => {
          const S = SW.Shop, I = SW.Inv, n = S.npcs.find(x => x.role === 'smith');
          const r = SW.Data.recipes.find(x => x.id === 'naginata');
          S.open(n, true); I.coins = 10000; I.bag.iron = 10; I.bag.wood = 10; delete I.bag.naginata;
          const ok = S.craft(r, 1);
          const out = { ok: ok, item: I.bag.naginata || 0, coins: I.coins, iron: I.bag.iron, wood: I.bag.wood };
          S.close(); return out;
        }""")
        ok(craft['ok'] and craft['item'] == 1 and craft['coins'] == 10000 - 220 and craft['iron'] == 5 and craft['wood'] == 6, 'Handwerk zieht Kosten ab und legt Ware ab', craft)

        # Ausruestung wechseln und Set-Bonus aktivieren.
        gear = pg.evaluate("""() => {
          const I = SW.Inv, P = SW.Progression;
          ['ronin_blade', 'ronin_kabuto', 'ronin_kote', 'ronin_hakama'].forEach(id => I.add(id, 1));
          const eq = ['ronin_blade', 'ronin_kabuto', 'ronin_kote', 'ronin_hakama'].map(id => I.equip(id, 0));
          const set = P.setBonus(I.eq);
          return { eq: eq, counts: set.counts, atk: set.fx.atk, crit: set.fx.crit };
        }""")
        ok(all(gear['eq']) and gear['counts'].get('ronin') == 4 and gear['atk'] >= .06 and gear['crit'] == 4, 'Set-Bonus aktiv', gear)

        # Faehigkeit freischalten und anwenden.
        skill = pg.evaluate("""() => {
          const S = SW.Skills, C = SW.Char, E = SW.Essence;
          S.teach(); C.level = 10; C.sp = 10; E.n = 10;
          const learned = S.learn('sm_p1_1');
          return { learned: learned, known: !!S.learned['sm_p1_1'], fx: S.fx().dmg, sp: C.sp, ess: E.n };
        }""")
        ok(skill['learned'] and skill['known'] and skill['sp'] == 9 and skill['ess'] == 9, 'Faehigkeit freigeschaltet', skill)

        # Speichern, veraendern, laden: Fortschritt bleibt.
        saved = pg.evaluate("""() => {
          const I = SW.Inv, Q = SW.Quests, C = SW.Char;
          SW.Save.save();
          const before = { coins: I.coins, level: C.level, quest: Q.status('elder1'), skill: !!SW.Skills.learned['sm_p1_1'] };
          I.coins = 1; C.level = 1; Q.st.elder1 = 'active'; SW.Skills.learned = {};
          SW.Save.load();
          return { before: before, after: { coins: I.coins, level: C.level, quest: Q.status('elder1'), skill: !!SW.Skills.learned['sm_p1_1'] } };
        }""")
        ok(saved['after'] == saved['before'], 'Speichern und Laden erhaelt Fortschritt', saved)

        ok(not errs, 'keine Laufzeitfehler', errs[:3])
        b.close()
finally:
    srv.terminate(); srv.wait()
print(f'{checks - fails}/{checks} checks passed')
if fails:
    sys.exit(1)
