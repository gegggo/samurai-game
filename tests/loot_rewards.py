#!/usr/bin/env python3
"""Loot und Belohnungen (0.99.58).

Normale Belohnungen laufen automatisch. Waffen und Ruestung erscheinen als
sichtbare Bodenbeute, werden genau einmal aufgehoben und bleiben bei vollem
Inventar liegen. Geprueft werden Welt, Boss-Inszenierung, Speichern/Laden und
der begehbare Dungeon.
"""
import json, os, subprocess, sys, time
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


def start(pg):
    pg.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='networkidle', timeout=90000)
    pg.wait_for_timeout(900)
    pg.get_by_text('New game').click()
    pg.wait_for_timeout(800)
    ev(pg, 'SW.Dialog.has = () => false')


try:
    time.sleep(.8)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        start(pg)

        ok(ev(pg, "typeof SW.Loot === 'object' && typeof SW.Loot.spawn === 'function'"), 'Loot-Modul geladen')
        ok(ev(pg, "!!document.querySelector('script[src*=\"loot.js\"]')"), 'Loot-Skript in index.html')
        ok(ev(pg, "typeof SW.Inv.canAdd === 'function'"), 'Inventar meldet Platz')
        ok(ev(pg, "SW.version >= '0.99.58'"), 'Version 0.99.58+')

        # 1. Normale Belohnung bleibt automatisch.
        normal = ev(pg, '''() => {
          const old = Math.random; Math.random = () => 1;
          const s = SW.Combat.spots.find(q => q.type === 'bandit' && !q.dead);
          const pre = { coins: SW.Inv.coins, xp: SW.Char.xp, bag: Object.assign({}, SW.Inv.bag) };
          const out = SW.Combat.grant(s, {});
          Math.random = old;
          return { pre, out: { xp: out.xp, coins: out.coins, ground: out.ground, items: out.items }, coins: SW.Inv.coins, xp: SW.Char.xp, bag: SW.Inv.bag };
        }''')
        ok(normal['out']['xp'] > 0 and normal['out']['coins'] > 0, 'Bandit: XP und Muenzen automatisch', str(normal['out']))
        ok(normal['out']['ground'] == [], 'Bandit: keine Bodenbeute', str(normal['out']['ground']))
        ok(normal['coins'] > normal['pre']['coins'] and normal['out']['xp'] > 0, 'Bandit: Werte gutgeschrieben', str(normal))

        # 2. Weltboss-Waffe liegt am Boden, nicht im Beutel.
        boss = ev(pg, '''() => {
          const s = SW.Combat.spots.find(q => q.type === 'boss' && !q.dead);
          const pre = SW.Inv.bag.katana_counter || 0;
          const out = SW.Combat.grant(s, {});
          const drops = SW.Loot.list('world').filter(d => d.item === 'katana_counter');
          const out2 = SW.Combat.grant(s, {});
          return { pre, post: SW.Inv.bag.katana_counter || 0, ground: out.ground, items: out.items,
            drops: drops.map(d => ({ id: d.id, boss: d.boss, x: d.x, y: d.y })), drops2: SW.Loot.list('world').filter(d => d.item === 'katana_counter').length,
            ground2: out2.ground };
        }''')
        ok(boss['pre'] == 0 and boss['post'] == 0, 'Boss-Waffe nicht automatisch im Beutel', str(boss))
        ok('Counterfang' in boss['ground'], 'Boss-Beute wird angekuendigt', str(boss['ground']))
        ok(len(boss['drops']) == 1 and boss['drops'][0]['boss'] is True, 'Boss-Waffe liegt sichtbar am Boden', str(boss['drops']))
        ok(boss['drops2'] == 1 and boss['ground2'] == [], 'Keine zweite Boss-Waffe', str(boss))
        drop = boss['drops'][0]
        picked = ev(pg, '''(d) => { const r = SW.Loot.pickup(d); return { ok: r.ok, bag: SW.Inv.bag.katana_counter || 0, drops: SW.Loot.list('world').filter(x => x.item === 'katana_counter').length }; }''', drop)
        ok(picked['ok'] and picked['bag'] == 1 and picked['drops'] == 0, 'Boss-Waffe genau einmal aufgehoben', str(picked))
        # Aufheben-Knopf an einer normalen Waffe in der Naehe testen.
        ev(pg, '''() => { const p = SW.Player; SW.Loot.spawn('katana_steel', p.x + 1.1, p.y, { boss: false }); }''')
        pg.wait_for_timeout(350)
        act = ev(pg, "(() => { const b = document.getElementById('act-btn'); return b ? { text: b.textContent, display: getComputedStyle(b).display } : null; })()")
        ok(act and act['text'] == 'Pick up' and act['display'] != 'none', 'Aufheben-Knopf erscheint', str(act))
        shot(pg, 'loot-boss-world.png')
        ev(pg, "document.getElementById('act-btn').click()")
        pg.wait_for_timeout(250)
        picked2 = ev(pg, "({ bag: SW.Inv.bag.katana_steel || 0, drops: SW.Loot.list('world').filter(d => d.item === 'katana_steel').length })")
        ok(picked2['bag'] == 1 and picked2['drops'] == 0, 'Waffe per Knopf aufgehoben', str(picked2))

        # 3. Speichern/Laden: Bodenbeute bleibt liegen, Aufheben bleibt erhalten.
        ev(pg, '''() => {
          const p = SW.Player;
          SW.Loot.spawn('armor_light', p.x + 1.1, p.y, { boss: false });
          SW.Save.save();
        }''')
        pg.reload(wait_until='networkidle', timeout=90000)
        pg.wait_for_timeout(900)
        pg.get_by_text('Continue').click()
        pg.wait_for_timeout(900)
        ev(pg, 'SW.Dialog.has = () => false')
        saved = ev(pg, "({ drops: SW.Loot.list('world').filter(d => d.item === 'armor_light').length, bag: SW.Inv.bag.armor_light || 0, loot: Array.isArray(SW.Save.data().loot) })")
        ok(saved['drops'] == 1 and saved['bag'] == 0 and saved['loot'], 'Bodenbeute nach Laden vorhanden', str(saved))
        ev(pg, '''() => { const d = SW.Loot.list('world').find(x => x.item === 'armor_light'); SW.Loot.pickup(d); SW.Save.save(); }''')
        pg.reload(wait_until='networkidle', timeout=90000)
        pg.wait_for_timeout(900)
        pg.get_by_text('Continue').click()
        pg.wait_for_timeout(900)
        ev(pg, 'SW.Dialog.has = () => false')
        after = ev(pg, "({ drops: SW.Loot.list('world').filter(d => d.item === 'armor_light').length, bag: SW.Inv.bag.armor_light || 0 })")
        ok(after['drops'] == 0 and after['bag'] == 1, 'Aufheben bleibt nach Laden erhalten', str(after))

        # 4. Volles Inventar: Gegenstand bleibt liegen.
        full = ev(pg, '''() => {
          const p = SW.Player;
          SW.Inv.bag.armor_heavy = 999;
          const d = SW.Loot.spawn('armor_heavy', p.x + 1.1, p.y, { boss: false });
          const res = SW.Loot.pickup(d);
          const left = SW.Loot.list('world').filter(x => x.item === 'armor_heavy').length;
          SW.Inv.bag.armor_heavy = 0;
          const res2 = SW.Loot.pickup(d);
          return { res: { ok: res.ok, reason: res.reason }, left, bag: SW.Inv.bag.armor_heavy || 0, res2: { ok: res2.ok }, left2: SW.Loot.list('world').filter(x => x.item === 'armor_heavy').length };
        }''')
        ok(full['res']['ok'] is False and full['res']['reason'] == 'full', 'Volles Inventar verhindert Aufheben', str(full))
        ok(full['left'] == 1, 'Gegenstand bleibt bei vollem Inventar liegen', str(full))
        ok(full['res2']['ok'] is True and full['bag'] == 1 and full['left2'] == 0, 'Nach Platz aufhebbar', str(full))

        # 5. Einzigartige Waffe nicht doppelt.
        dup = ev(pg, '''() => {
          SW.Inv.bag.katana_steel = 1;
          const d = SW.Loot.spawn('katana_steel', SW.Player.x + 1, SW.Player.y, {});
          return { drop: d, count: SW.Loot.list('world').filter(x => x.item === 'katana_steel').length };
        }''')
        ok(dup['drop'] is None and dup['count'] == 0, 'Einzigartige Waffe nicht doppelt', str(dup))

        # 6. Boss-Inszenierung in der Welt.
        stage = ev(pg, '''() => {
          const p = SW.Player;
          const d = SW.Loot.spawn('katana_moon', p.x + 1.2, p.y, { boss: true });
          return { id: d && d.id, boss: d && d.boss, banner: document.getElementById('banner').textContent };
        }''')
        ok(stage['id'] and stage['boss'] is True, 'Boss-Beute inszeniert', str(stage))
        pg.wait_for_timeout(250)
        shot(pg, 'loot-boss-stage.png')

        # 7. Begehbarer Dungeon: Boss-Beute im Raum aufheben.
        dg = ev(pg, '''() => {
          const okEnter = SW.DungeonWorld.enter('sunken_shrine');
          const st = SW.DungeonWorld.state();
          const boss = st.layout && st.layout.boss;
          if (boss == null) return { okEnter, error: 'no boss room', st: st.room };
          SW.DungeonWorld.debug.gotoRoom(boss);
          SW.DungeonWorld.debug.damageBoss(9999);
          const s = SW.DungeonWorld.state();
          return { okEnter, boss, loot: s.loot, bag: SW.Inv.bag.tanto_warden || 0, room: s.roomName };
        }''')
        ok(dg.get('okEnter') and dg.get('loot') and len(dg['loot']) == 1, 'Dungeon-Boss legt Beute im Raum ab', str(dg))
        if dg.get('loot'):
            item = dg['loot'][0]
            ok(item['item'] == 'tanto_warden' and item['boss'] is True and dg['bag'] == 0, 'Dungeon-Boss-Beute nicht automatisch', str(item))
            shot(pg, 'loot-dungeon-boss.png')
            got = ev(pg, '''(d) => {
              SW.DungeonWorld.debug.setPos(d.x, d.y);
              SW.DungeonWorld.debug.attack();
              return { bag: SW.Inv.bag.tanto_warden || 0, loot: SW.DungeonWorld.state().loot.length };
            }''', item)
            ok(got['bag'] == 1 and got['loot'] == 0, 'Dungeon-Beute aufgehoben', str(got))
            shot(pg, 'loot-dungeon-picked.png')

        # 8. Alte/defekte Lootdaten laden ohne Fehler.
        old = ev(pg, '''() => {
          SW.Loot.load(undefined); const a = SW.Loot.list('world').length;
          SW.Loot.load([{ id: 'bad', item: 'nope', x: 1, y: 1 }, { id: 'ok', item: 'armor_light', x: 2, y: 2, scope: 'world' }]);
          return { a, b: SW.Loot.list('world').length };
        }''')
        ok(old['a'] == 0 and old['b'] == 1, 'Alte/defekte Lootdaten werden bereinigt', str(old))

        ok(not errs, 'Keine Seitenfehler', str(errs))
        b.close()
except Exception as e:
    fails += 1
    print('ERROR', repr(e), flush=True)
finally:
    srv.terminate(); srv.wait()

print('%d/%d Checks bestanden' % (checks - fails, checks))
sys.exit(1 if fails else 0)
