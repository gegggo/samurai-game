#!/usr/bin/env python3
"""Dungeon-Finalisierung (0.99.50+): echter Bosskampf, Ausstieg, Tod/Wiederaufnahme,
UI, alte und kaputte Spielstaende. Browser-Regression mit Playwright.

Ablauf: 18 Pflichtstationen plus alte Staende, kaputte Zustaende, wiederholtes
Betreten/Verlassen, mehrfaches Laden, doppelte Boss-Spawns und Belohnungen.
iPhone-Format 852x393 (Landscape). Screenshots nur mit SHOTS_DIR=<ordner>.
"""
import json, os, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = 8156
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


def click(pg, sel):
    pg.locator(sel).first.click()
    pg.wait_for_timeout(90)


def shot(pg, name):
    if SHOTS:
        pg.screenshot(path=str(Path(SHOTS) / name))


T0 = time.time()


def trace(label):
    if os.environ.get('DUNGEON_TEST_TRACE'):
        print('[%6.1fs] %s' % (time.time() - T0, label), flush=True)


def wait_for(pg, js, timeout=8.0, arg=None):
    end = time.time() + timeout
    while time.time() < end:
        if ev(pg, js, arg) if arg is not None else ev(pg, js):
            return True
        pg.wait_for_timeout(120)
    return False


def open_list(pg):
    ev(pg, "() => SW.DungeonRun.openList()")
    pg.wait_for_timeout(150)
    ok(ev(pg, "() => !!document.querySelector('#dg.open')"), 'Dungeon-Liste geoeffnet')


def boot(pg):
    pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
    pg.wait_for_timeout(1400)


def new_game(pg):
    boot(pg)
    pg.get_by_text('New game').click()
    pg.wait_for_timeout(900)


def reload_continue(pg):
    pg.reload()
    pg.wait_for_timeout(1500)
    title_open = ev(pg, "() => document.body.classList.contains('title-open')")
    panel_open = ev(pg, "() => !!document.querySelector('#dg.open')")
    ok(title_open, 'Titel nach Neuladen offen')
    ok(not panel_open, 'Dungeon-Panel nicht ueber dem Titel')
    pg.get_by_text('Continue').click()
    pg.wait_for_timeout(600)


def open_via_hint(pg, wait=True):
    ev(pg, "() => { const g = SW.World.dungeonGate; SW.Player.x = g.x; SW.Player.y = g.y + 1.2; SW.cam.x = SW.Player.x; SW.cam.y = SW.Player.y; }")
    if wait:
        wait_for(pg, "() => !!document.querySelector('.dg-hint.on')", 6)
    else:
        # Nach dem Verlassen bleibt der Hinweis absichtlich 1,5 s aus.
        wait_for(pg, "() => !!document.querySelector('.dg-hint.on')", 6)
    ok(ev(pg, "() => !!document.querySelector('.dg-hint.on')"), 'Eingangshinweis sichtbar am Tor')
    click(pg, '.dg-hint.on')


def layout(pg):
    return ev(pg, """() => {
      const b = document.querySelector('#dg .dg-box'); if (!b) return null;
      const r = b.getBoundingClientRect(), f = document.querySelector('#dg .dg-foot');
      const fr = f ? f.getBoundingClientRect() : null;
      const btn = [...document.querySelectorAll('#dg button')].map(x => x.getBoundingClientRect());
      const body = document.querySelector('#dg .dg-body');
      return { vw: innerWidth, vh: innerHeight, top: r.top, left: r.left, right: r.right, bottom: r.bottom, w: r.width, h: r.height,
        footTop: fr ? fr.top : null, footBottom: fr ? fr.bottom : null,
        minBtnH: btn.length ? Math.min(...btn.map(x => x.height)) : 0, minBtnW: btn.length ? Math.min(...btn.map(x => x.width)) : 0,
        boxScrollW: b.scrollWidth, boxClientW: b.clientWidth, bodyScroll: body ? body.scrollHeight : 0, bodyClient: body ? body.clientHeight : 0 }; }""")


def layout_ok(pg, label):
    L = layout(pg)
    ok(L is not None, label + ': Panel vorhanden', L)
    if not L:
        return
    ok(L['top'] >= -0.5 and L['left'] >= -0.5 and L['right'] <= L['vw'] + 0.5 and L['bottom'] <= L['vh'] + 0.5, label + ': Panel passt ins Querformat', L)
    ok(L['footTop'] is not None and L['footBottom'] <= L['vh'] + 0.5 and L['footBottom'] > L['footTop'], label + ': Fussleiste sichtbar', L)
    ok(L['minBtnH'] >= 43.5 and L['minBtnW'] >= 43.5, label + ': Knoepfe mindestens 44px', L)
    ok(L['boxScrollW'] <= L['boxClientW'] + 1, label + ': kein waagerechter Ueberlauf', L)


def safe_after_exit(pg, label):
    info = ev(pg, """() => {
      const P = SW.Player, W = SW.World, g = W.dungeonGate;
      let t = null; try { t = W.t(Math.floor(P.x), Math.floor(P.y)); } catch (e) {}
      return { active: SW.Dungeons.active, open: !!document.querySelector('#dg.open'), hint: !!document.querySelector('.dg-hint.on'),
        combat: !!SW.Combat.active, arena: !!(SW.Arena && SW.Arena.active), scene: SW.Scenes ? SW.Scenes.current().name : '',
        paused: !!SW.paused, dist: Math.hypot(P.x - g.x, P.y - g.y), solid: !!(W.solidAt && W.solidAt(P.x, P.y)), terrain: t,
        water: W.T ? [W.T.WATER, W.T.DEEP, W.T.SEA, W.T.LAVA] : [],
        camdx: Math.abs(SW.cam.x - P.x), camdy: Math.abs(SW.cam.y - P.y), body: document.body.className,
        ui: !!document.querySelector('#menu.open, #shop.open, #dlg.open, #title.open') }; }""")
    ok(not info['active'], label + ': Lauf pausiert', info)
    ok(not info['open'] and not info['hint'], label + ': Dungeon-UI vollstaendig weg', info)
    ok(not info['combat'] and not info['arena'], label + ': Kampf beendet', info)
    ok(info['scene'] in ('world', ''), label + ': Weltansicht aktiv', info)
    ok(not info['paused'], label + ': Engine nicht mehr pausiert', info)
    ok(not info['solid'] and info['terrain'] not in info['water'], label + ': Position frei (keine Wand, kein Wasser)', info)
    ok(info['dist'] <= 4.5, label + ': Position am Dungeon-Tor', info)
    ok(info['camdx'] < 1.5 and info['camdy'] < 1.5, label + ': Kamera beim Spieler', info)
    ok(not info['ui'] and 'combat' not in info['body'], label + ': UI und Kampfzustand zurueckgesetzt', info)


def total_xp(pg):
    return ev(pg, "() => { const c = SW.Char.dump(); let t = c.xp; for (let l = 1; l < c.level; l++) t += SW.Char.need(l); return t; }")


def snapshot_assets(pg):
    return ev(pg, "() => ({ coins: SW.Inv.coins, bag: Object.assign({}, SW.Inv.dump().bag), loot: SW.Loot.list('world').map(d => d.item), xp: (() => { const c = SW.Char.dump(); let t = c.xp; for (let l = 1; l < c.level; l++) t += SW.Char.need(l); return t; })() })")


FIGHT_WIN_JS = """() => {
  const A = SW.Arena, s = A.debug(); if (!s) return { error: 'no arena' };
  if (s.state === 'intro') { s.t = 2; A.update(.01); }
  if (s.state !== 'fight') return { error: 'not fighting', state: s.state };
  s.php = s.pmax;
  let hit = false, flashSeen = false, phases = [s.phase], phaseSteps = [], guard = 0;
  while (s.state === 'fight' && guard++ < 900) {
    s.px = s.boss.x - 1.2; s.py = s.boss.y; s.yaw = 0; s.php = s.pmax;
    const hb = s.hp;
    A.press('attack');
    for (let i = 0; i < 12 && s.state === 'fight'; i++) {
      A.update(.05);
      if (s.boss.flash > 0) flashSeen = true;
      if (s.hp < hb) hit = true;
      if (s.phase !== phases[phases.length - 1]) {
        phases.push(s.phase);
        phaseSteps.push({ phase: s.phase, hp: s.hp, max: s.max, speed: (s.def.phases[s.phase] || {}).speed, atk: (s.def.phases[s.phase] || {}).atk });
      }
    }
    if (s.hp <= 0) break;
  }
  const res = { state: s.state, hp: s.hp, max: s.max, hit, flashSeen, phases, phaseSteps, guard,
    rew: s.rew ? { xp: s.rew.xp, coins: s.rew.coins, items: s.rew.items, lv: s.rew.lv } : null,
    spot: { dungeon: !!s.spot.dungeon, dungeonId: s.spot.dungeonId, roomId: s.spot.roomId, title: s.spot.title, type: s.spot.type } };
  return res;
}"""


try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        pg.on('pageerror', lambda e: errs.append(str(e)))

        # ================= A. Sunken Shrine: kompletter Lauf mit echtem Boss =================
        new_game(pg)
        trace('booted')
        open_via_hint(pg)
        ok(ev(pg, "() => !!document.querySelector('#dg.open')"), '1. Dungeon-Liste ueber Eingangshinweis geoeffnet')
        layout_ok(pg, 'Liste')
        shot(pg, '01_dungeon_list.png')
        click(pg, '#dg button[data-act="close"]')
        ok(ev(pg, "() => !document.querySelector('#dg.open') && !SW.paused"), 'Liste schliesst, Pause geloest')
        click(pg, '.dg-hint.on')
        ok(ev(pg, "() => !!document.querySelector('#dg.open')"), 'Liste erneut offen')
        click(pg, '#dg button[data-act="enter"][data-id="sunken_shrine"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['active'] and st['id'] == 'sunken_shrine' and st['index'] == 0, '1. Dungeon betreten', st)
        ok(ev(pg, "() => !!document.querySelector('#dg.open')"), 'Panel nach Betreten offen')
        title = ev(pg, "() => document.querySelector('#dg .dg-title').textContent")
        room = ev(pg, "() => SW.Dungeons.state().room.name")
        sub = ev(pg, "() => document.querySelector('#dg .dg-sub').textContent")
        ok(title == 'Sunken Shrine', 'Dungeonname angezeigt', title)
        ok(room in sub, 'Raumname angezeigt', (room, sub))
        ok(ev(pg, "() => document.querySelectorAll('#dg .dg-dot').length === 6"), 'Fortschritt zeigt alle Raeume')
        ok(ev(pg, "() => !!document.querySelector('#dg .dg-dot.boss') && document.querySelector('#dg .dg-dot.boss').textContent === 'B'"), 'Bossraum eindeutig markiert (B)')
        ok(ev(pg, "() => document.querySelector('#dg .dg-badge').textContent.length > 0 && document.querySelector('#dg .dg-obj').textContent.length > 0"), 'Raumart und Ziel angezeigt')
        layout_ok(pg, 'Eingang')

        # 2. Raum betreten + 3. Raetsel ueber echte Buttons (inkl. Fehlversuch).
        click(pg, '#dg button[data-act="next"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 's1' and st['room']['type'] == 'puzzle', '2. Raum betreten (s1)', st['room'])
        pztext = ev(pg, "() => document.querySelector('#dg .dg-puzzle').textContent").lower()
        ok('platt' in pztext or 'plate' in pztext, 'Raetselanzeige sichtbar', pztext)
        click(pg, '#dg button[data-act="pz"][data-kind="plate"][data-i="0"]')
        ok(ev(pg, "() => SW.Dungeons.state().puzzle.failed === true"), 'Falsche Platte zeigt Fehlversuch')
        ok(ev(pg, "() => !SW.Dungeons.state().room.cleared"), 'Fehlversuch schliesst Raum nicht')
        ok(wait_for(pg, "() => SW.Dungeons.state().puzzle.failed === false", 10), 'Fehlversuch setzt sich zurueck')
        for i in (2, 0, 3, 1):
            click(pg, '#dg button[data-act="pz"][data-kind="plate"][data-i="%d"]' % i)
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['puzzle']['solved'] and st['room']['cleared'], '3. Raetsel ueber UI geloest', st['puzzle'])
        ok(ev(pg, "() => !document.querySelector('#dg-next').disabled"), 'Naechster Raum nach Loesung frei')
        click(pg, '#dg button[data-act="next"]')

        # 4. Gegner bekämpfen (3 echte Fight-Klicks).
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 's2' and st['room']['type'] == 'combat', 'Raum s2 Kampfraum', st['room'])
        for _ in range(3):
            click(pg, '#dg button[data-act="fight"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['cleared'] and st['room']['enemiesLeft'] == 0, '4. Gegner ueber UI bekaempft', st['room'])
        click(pg, '#dg button[data-act="next"]')

        # Spiegel-Raetsel ueber UI.
        ok(ev(pg, "() => SW.Dungeons.state().room.id === 's3' && SW.Dungeons.state().room.type === 'puzzle'"), 'Raum s3 Raetsel')
        click(pg, '#dg button[data-act="pz"][data-kind="rotate"][data-i="0"]')
        for _ in range(3):
            click(pg, '#dg button[data-act="pz"][data-kind="rotate"][data-i="1"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['puzzle']['solved'] and st['room']['cleared'], 'Spiegelraetsel geloest', st['puzzle'])
        click(pg, '#dg button[data-act="next"]')

        # Geheimraum: Belohnung genau einmal.
        ok(ev(pg, "() => SW.Dungeons.state().room.id === 's4' && SW.Dungeons.state().room.type === 'secret'"), 'Raum s4 Geheimraum')
        s0 = snapshot_assets(pg)
        click(pg, '#dg button[data-act="search"]')
        s1 = snapshot_assets(pg)
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['cleared'] and s1['coins'] == s0['coins'] + 40 and s1['bag'].get('herb', 0) == s0['bag'].get('herb', 0) + 1, 'Geheimraum-Beute ausgezahlt', (s0, s1))
        ok(ev(pg, "() => !document.querySelector('#dg button[data-act=\"search\"]')"), 'Geheimraum nicht nochmal durchsuchbar')
        click(pg, '#dg button[data-act="next"]')

        # 5. Bossraum: Boss erscheint erst im echten Kampf.
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 's5' and st['room']['type'] == 'boss' and not st['room']['cleared'], '5. Bossraum offen (Panel besiegt nicht)', st['room'])
        ok(st['room']['bossName'] == 'Ruin Warden' and st['room']['bossHp'] == 320 and st['room']['bossMax'] == 320, 'Bossname und eigene HP im Panel', st['room'])
        ok(ev(pg, "() => !!document.querySelector('#dg .dg-bossbar') && document.querySelector('#dg .dg-hp').textContent.includes('Ruin Warden')"), 'Bossbalken im Panel sichtbar')
        ok(ev(pg, "() => !!document.querySelector('#dg .dg-dot.boss.cur')"), 'Bossraum als aktueller Raum markiert')
        layout_ok(pg, 'Bossraum')
        shot(pg, '02_boss_room_panel.png')
        ok(ev(pg, "() => !SW.Arena.active && !SW.Combat.active"), 'Kein Boss vor dem Kampfstart')
        click(pg, '#dg button[data-act="boss"]')
        arena = ev(pg, """() => { const s = SW.Arena.debug(); return { active: !!SW.Arena.active, combat: !!SW.Combat.active, open: !!document.querySelector('#dg.open'), body: document.body.className,
          s: s ? { type: s.spot.type, title: s.spot.title, arena: s.spot.arena, hp: s.hp, max: s.max, phase: s.phase, phases: s.def.phases.length, dungeon: !!s.spot.dungeon, id: s.spot.id } : null }; }""")
        ok(arena['active'] and arena['combat'], '5. Boss erscheint als echter Arenagegner', arena)
        ok(not arena['open'] and 'combat' in arena['body'], 'Dungeon-Panel waehrend Bosskampf zu', arena)
        ok(arena['s'] and arena['s']['type'] == 'boss_warden' and arena['s']['title'] == 'Ruin Warden' and arena['s']['arena'] == 'ruins', 'Boss nutzt Gegner- und Arenadaten', arena.get('s'))
        ok(arena['s'] and arena['s']['hp'] == 320 and arena['s']['max'] == 320 and arena['s']['phases'] == 3, 'Bosskampf mit eigenen HP und 3 Phasen', arena.get('s'))
        ok(arena['s'] and arena['s']['dungeon'] and arena['s']['id'] == 'dg:sunken_shrine:s5', 'Bosskampf ist als Dungeon-Boss markiert', arena.get('s'))
        # Doppel-Spawn-Schutz.
        dbl = ev(pg, "() => { const s0 = SW.Arena.debug(); const r = SW.DungeonRun.startBossFight(); return { r: r, same: s0 === SW.Arena.debug(), active: !!SW.Arena.active, combat: !!SW.Combat.active, open: !!document.querySelector('#dg.open') }; }")
        ok(dbl['r'] is False and dbl['same'] and dbl['active'] and dbl['combat'] and not dbl['open'], 'Doppelter Boss-Spawn abgefangen', dbl)

        # 6. Boss greift an (Bewegung, Telegraph, Schaden) - ueber echte Arena-Schritte.
        atk = ev(pg, """() => {
          const A = SW.Arena, s = A.debug(); if (!s) return { error: 'no arena' };
          s.t = 2; A.update(.01); // Intro beenden
          s.php = s.pmax; s.px = s.boss.x - 5; s.py = s.boss.y; s.yaw = 0;
          const hp0 = s.php, bx = s.boss.x, by = s.boss.y;
          const states = []; let moved = 0, guard = 0;
          for (let i = 0; i < 700 && s.state === 'fight' && s.php >= hp0; i++) {
            A.update(.05);
            if (!states.includes(s.boss.st)) states.push(s.boss.st);
            moved = Math.max(moved, Math.hypot(s.boss.x - bx, s.boss.y - by));
          }
          return { state: s.state, hp0: hp0, php: s.php, damaged: s.php < hp0, states: states, moved: moved, dist: Math.hypot(s.px - s.boss.x, s.py - s.boss.y), guard: guard };
        }""")
        ok(atk.get('state') == 'fight' and atk.get('damaged') and atk.get('php', 99) < atk.get('hp0', 0), '6. Boss greift an und verursacht Schaden', atk)
        ok(atk.get('moved', 0) > .2, 'Boss bewegt sich im Raum', atk)
        ok('wind' in atk.get('states', []) or 'rec' in atk.get('states', []), 'Boss nutzt Ausholen/Erholung als Vorwarnung', atk)

        # 7.-9. Spieler trifft, Phasen wechseln im Kampf, Boss wird besiegt.
        pre = snapshot_assets(pg)
        win = ev(pg, FIGHT_WIN_JS)
        ok(win.get('state') == 'win' and win.get('hp') == 0, '9. Boss mit echten Treffern besiegt', win)
        ok(win.get('hit') and win.get('flashSeen'), '7. Spieler trifft Boss (Schaden + Trefferblitz)', win)
        ok(len(win.get('phases', [])) >= 2 and win.get('phases', [0])[-1] >= 1, '8. Boss wechselt Phase im Kampf', win.get('phases'))
        psteps = win.get('phaseSteps') or []
        ok(len(psteps) >= 1 and all(p['atk'] for p in psteps), 'Phasen nutzen echte Angriffsmuster', psteps)
        if len(psteps) >= 2:
            ok(psteps[-1]['speed'] > psteps[0]['speed'] or psteps[-1]['atk'] != psteps[0]['atk'], 'Spaetere Phase ist staerker/schneller', psteps)
        ok(win.get('rew') and win['rew']['xp'] == 300 and win['rew']['coins'] == 220 and len(win['rew']['items']) == 1, '10. Bossbelohnung in der Arena angezeigt', win.get('rew'))
        post = snapshot_assets(pg)
        ok(post['coins'] == pre['coins'] + 220, '10. Bossmuenzen gutgeschrieben', (pre['coins'], post['coins']))
        ok(post['bag'].get('tanto_warden', 0) == pre['bag'].get('tanto_warden', 0) and 'tanto_warden' in post['loot'], '10. Bossitem liegt als Bodenbeute bereit', (pre['bag'], post['bag'], post['loot']))
        ok(post['xp'] == pre['xp'] + 300, '10. Boss-XP gutgeschrieben', (pre['xp'], post['xp']))
        st = ev(pg, "() => ({ room: SW.Dungeons.state().room, complete: SW.Dungeons.state().complete, done: !!SW.Dungeons.done.sunken_shrine, granted: !!SW.Dungeons.granted.sunken_shrine, bossGranted: !!SW.Dungeons.granted['boss:ruin_warden'] })")
        ok(st['room']['cleared'] and st['room']['bossHp'] == 0 and st['complete'], 'Bossraum nach Sieg geschafft', st)
        ok(st['done'] and not st['granted'] and st['bossGranted'], 'Fortschritt gespeichert, Abschlussbelohnung noch offen', st)
        ev(pg, "() => { const s = SW.Arena.debug(); if (s && s.state === 'win') s.t = 0.9; }")
        pg.wait_for_timeout(80)
        shot(pg, '03_boss_victory.png')

        # Siegbild schliessen -> zurueck in die Welt, Panel kehrt zurueck.
        ev(pg, "() => { const s = SW.Arena.debug(); if (s) { s.t = 99; SW.Arena.update(.01); } }")
        pg.wait_for_timeout(500)
        ok(ev(pg, "() => !SW.Arena.active && !SW.Combat.active && SW.Scenes.current().name === 'world'"), 'Arena nach Sieg verlassen')
        ok(ev(pg, "() => !!document.querySelector('#dg.open')"), 'Dungeon-Panel kehrt nach dem Sieg zurueck')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['type'] == 'boss' and st['room']['cleared'] and st['active'], 'Panel zeigt Bossraum geschafft', st['room'])
        shot(pg, '04_boss_cleared_panel.png')
        layout_ok(pg, 'Bossraum geschafft')

        # 11. Bossbelohnung nicht doppelt abholbar (direkter Zweitaufruf + Zustand).
        s0 = snapshot_assets(pg)
        dup = ev(pg, "() => { const o = SW.DungeonRun.bossWon({ dungeon: true, dungeonId: 'sunken_shrine', roomId: 's5' }); return { xp: o.xp, coins: o.coins, items: o.items.length }; }")
        s1 = snapshot_assets(pg)
        ok(dup == {'xp': 0, 'coins': 0, 'items': 0}, '11. Zweiter Boss-Sieg gibt nichts', dup)
        ok(s1['coins'] == s0['coins'] and s1['xp'] == s0['xp'] and s1['bag'] == s0['bag'], 'Bossbelohnung nicht doppelt vergeben', (s0, s1))
        ok(ev(pg, "() => SW.Dungeons.bossReward('ruin_warden') === null"), 'Bossbelohnung gesperrt')

        # 15. Speichern/Laden nach Boss-Sieg, vor Abschlussbelohnung: Panel und Raum bleiben.
        reload_continue(pg)
        pg.wait_for_timeout(300)
        ok(ev(pg, "() => !!document.querySelector('#dg.open')"), 'Panel nach Laden mit aktivem Lauf offen')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['active'] and st['id'] == 'sunken_shrine' and st['room']['id'] == 's5' and st['room']['cleared'] and st['room']['bossHp'] == 0, '15. Bossfortschritt nach Laden erhalten', st)
        ok(st['rooms'][:5] == [{'id': 's0', 'type': 'entrance', 'name': 'Flooded Steps', 'cleared': True, 'locked': False},
                               {'id': 's1', 'type': 'puzzle', 'name': 'Tide Plates', 'cleared': True, 'locked': False},
                               {'id': 's2', 'type': 'combat', 'name': 'Drowned Hall', 'cleared': True, 'locked': False},
                               {'id': 's3', 'type': 'puzzle', 'name': 'Mirror Currents', 'cleared': True, 'locked': False},
                               {'id': 's4', 'type': 'secret', 'name': 'Reliquary', 'cleared': True, 'locked': False}], '18. Alle Raeume bleiben abgeschlossen', st['rooms'])
        s0 = snapshot_assets(pg)
        ok(ev(pg, "() => !!SW.Dungeons.done.sunken_shrine && !SW.Dungeons.granted.sunken_shrine"), 'Abschluss offen, Belohnung wartet')
        click(pg, '#dg button[data-act="finish"]')
        pg.wait_for_timeout(350)
        safe_after_exit(pg, 'Abschluss')
        s1 = snapshot_assets(pg)
        ok(s1['coins'] == s0['coins'] + 180 and s1['xp'] == s0['xp'] + 260 and s1['bag'].get('herb', 0) == s0['bag'].get('herb', 0) + 1, 'Abschlussbelohnung genau einmal ausgezahlt', (s0, s1))
        ok(ev(pg, "() => SW.Dungeons.list().find(x => x.id === 'sunken_shrine').cleared && SW.Dungeons.list().find(x => x.id === 'sunken_shrine').rewarded && SW.Dungeons.granted.sunken_shrine"), 'Liste zeigt Sunken Shrine als abgeschlossen')

        # Mehrfaches Laden (direkt nacheinander): keine doppelte Belohnung, Boss bleibt besiegt.
        coins_after = ev(pg, "() => SW.Inv.coins")
        for i in range(2):
            if i == 0:
                reload_continue(pg)
            else:
                # zweites Laden im selben Seitenaufruf wie ein Neustart
                ev(pg, "() => { SW.Save.save(); SW.Dungeons.load(JSON.parse(JSON.stringify(SW.Dungeons.dump()))); }")
                pg.wait_for_timeout(150)
            ok(not ev(pg, "() => !!document.querySelector('#dg.open')"), 'Kein Dungeon-Panel nach Laden ohne Lauf %d' % i)
            assets = ev(pg, "() => ({ coins: SW.Inv.coins, cleared: SW.Dungeons.list().find(x => x.id === 'sunken_shrine').cleared, rewarded: SW.Dungeons.list().find(x => x.id === 'sunken_shrine').rewarded, boss: SW.Dungeons.bossReward('ruin_warden') })")
            ok(assets['coins'] == coins_after, 'Mehrfaches Laden zahlt nichts doppelt %d' % i, assets)
            ok(assets['cleared'] and assets['rewarded'] and assets['boss'] is None, 'Mehrfaches Laden: Boss besiegt, Belohnung gesperrt %d' % i, assets)

        # ================= B. Bandit Warren: Zeitraetsel, Tod im Bosskampf, Rueckkehr =================
        trace('A done')
        open_via_hint(pg)
        ok(ev(pg, "() => SW.Dungeons.list().find(x => x.id === 'sunken_shrine').inProgress === false"), 'Abgeschlossener Dungeon nicht mehr aktiv')
        click(pg, '#dg button[data-act="enter"][data-id="bandit_warren"]')
        ok(ev(pg, "() => SW.Dungeons.state().active && SW.Dungeons.state().id === 'bandit_warren'"), 'Bandit Warren betreten')
        click(pg, '#dg button[data-act="next"]')
        for _ in range(3):
            click(pg, '#dg button[data-act="fight"]')
        ok(ev(pg, "() => SW.Dungeons.state().room.cleared"), 'Bandit Warren: Kampfraum geschafft')
        click(pg, '#dg button[data-act="next"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 'b2' and st['room']['type'] == 'puzzle' and st['puzzle']['limit'] == 4, 'Zeitraetsel mit Limit 4s', st['puzzle'])
        t0 = ev(pg, "() => ({ left: SW.Dungeons.state().puzzle.left, txt: document.querySelector('#dg .dg-timer') ? document.querySelector('#dg .dg-timer').textContent : '', bar: document.querySelector('#dg .dg-tbar i') ? document.querySelector('#dg .dg-tbar i').style.width : '' })")
        ok(t0['txt'].strip() != '' and t0['left'] is not None and t0['left'] > 0 and t0['left'] <= 4, 'Timer-Anzeige vorhanden', t0)
        shot(pg, '05_timed_puzzle.png')
        layout_ok(pg, 'Zeitraetsel')
        ok(wait_for(pg, "(l) => SW.Dungeons.state().puzzle.left < l", 8, t0['left'] - .3), 'Timer laeuft im Panel', t0)
        t1 = ev(pg, "() => ({ left: SW.Dungeons.state().puzzle.left, txt: document.querySelector('#dg .dg-timer') ? document.querySelector('#dg .dg-timer').textContent : '', bar: document.querySelector('#dg .dg-tbar i') ? document.querySelector('#dg .dg-tbar i').style.width : '' })")
        ok(t1['left'] < t0['left'] - .2, 'Timer links sinkt', (t0, t1))
        ok(t1['txt'] != t0['txt'] and t1['bar'] != t0['bar'], 'Timer-Anzeige und Balken aktualisieren sich', (t0, t1))
        for sid in ('drum', 'bell', 'flute'):
            click(pg, '#dg button[data-act="pz"][data-id="%s"]' % sid)
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 'b2' and st['room']['cleared'] and st['puzzle']['solved'], 'Zeitraetsel geloest', st['puzzle'])
        ok(ev(pg, "() => !document.querySelector('#dg .dg-timer')"), 'Timer nach Loesung entfernt')
        click(pg, '#dg button[data-act="next"]')
        for _ in range(2):
            click(pg, '#dg button[data-act="pz"][data-id="b1"][data-dy="-1"]')
        for _ in range(2):
            click(pg, '#dg button[data-act="pz"][data-id="b1"][data-dx="1"]')
        ok(ev(pg, "() => SW.Dungeons.state().room.id === 'b3' && SW.Dungeons.state().room.cleared"), 'Blockraetsel geloest')
        click(pg, '#dg button[data-act="next"]')
        s0 = snapshot_assets(pg)
        click(pg, '#dg button[data-act="search"]')
        s1 = snapshot_assets(pg)
        ok(s1['coins'] == s0['coins'] + 60 and s1['bag'].get('iron', 0) == s0['bag'].get('iron', 0) + 1, 'Bandit-Geheimraum-Beute einmalig', (s0, s1))
        click(pg, '#dg button[data-act="next"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['room']['id'] == 'b5' and st['room']['type'] == 'boss' and st['room']['bossName'] == 'Bandit Chief' and st['room']['bossMax'] == 220, 'Bandit-Bossraum mit eigenen HP', st['room'])
        click(pg, '#dg button[data-act="boss"]')
        arena = ev(pg, "() => { const s = SW.Arena.debug(); return s ? { active: !!SW.Arena.active, type: s.spot.type, title: s.spot.title, arena: s.spot.arena, hp: s.hp, max: s.max, phases: s.def.phases.length } : null; }")
        ok(arena and arena['active'] and arena['type'] == 'boss' and arena['title'] == 'Bandit Chief' and arena['arena'] == 'clearing' and arena['hp'] == 220 and arena['max'] == 220 and arena['phases'] == 3, 'Bandit-Boss erscheint in der Arena', arena)
        dbl = ev(pg, "() => ({ r: SW.DungeonRun.startBossFight(), active: !!SW.Arena.active, same: !!SW.Arena.debug() })")
        ok(dbl['r'] is False and dbl['active'], 'Zweiter Bandit-Boss-Spawn abgefangen', dbl)

        # 16. Spieler stirbt im Bosskampf (echter Bossangriff).
        died = ev(pg, """() => {
          const A = SW.Arena, s = A.debug(); if (!s) return { error: 'no arena' };
          s.t = 2; A.update(.01);
          s.php = 4; s.px = s.boss.x - 4; s.py = s.boss.y; s.yaw = 0;
          let guard = 0;
          while (s.state === 'fight' && guard++ < 900) A.update(.05);
          for (let i = 0; i < 6 && s.state === 'lose' && !s.deadUI; i++) A.update(.01);
          return { state: s.state, php: s.php, guard: guard, deadUI: !!s.deadUI, deathOpen: !!document.querySelector('#death-screen.open'), room: SW.Dungeons.state().room, active: SW.Dungeons.active };
        }""")
        ok(died.get('state') == 'lose' and died.get('php') == 0, '16. Spieler stirbt im Bosskampf', died)
        ok(died.get('deathOpen'), 'Todbildschirm mit Auswahl offen', died)
        ok(died.get('room', {}).get('cleared') is False and died.get('active') is True, 'Boss nach Tod nicht besiegt', died.get('room'))
        shot(pg, '06_death_screen.png')
        ok(ev(pg, "() => !!document.querySelector('#death-screen.open .death-btn.primary') && !!document.querySelector('#death-screen.open .death-btn:not(.primary)')"), 'Todbildschirm bietet Respawn und Menue')
        click(pg, '#death-screen.open .death-btn.primary')
        pg.wait_for_timeout(400)
        ok(ev(pg, "() => !SW.Arena.active && !SW.Combat.active && SW.Scenes.current().name === 'world' && !document.querySelector('#death-screen.open') && !document.body.classList.contains('dead')"), 'Nach Tod zurueck in der Welt, Todbild zu')
        st = ev(pg, "() => ({ dactive: SW.Dungeons.active, run: !!SW.Dungeons.runs.bandit_warren, bossCleared: SW.Dungeons.runs.bandit_warren ? SW.Dungeons.runs.bandit_warren.rooms[5].cleared : null, bossHp: SW.Dungeons.runs.bandit_warren ? SW.Dungeons.runs.bandit_warren.rooms[5].bossHp : null, open: !!document.querySelector('#dg.open'), paused: !!SW.paused, list: SW.Dungeons.list().find(x => x.id === 'bandit_warren') })")
        ok(not st['dactive'] and st['run'] and st['bossCleared'] is False and st['bossHp'] == 220, 'Tod pausiert Lauf, Boss bleibt offen', st)
        ok(not st['open'] and not st['paused'], 'Nach Tod kein Panel, keine Pause', st)
        ok(st['list']['inProgress'] and st['list']['resumable'], 'Lauf nach Tod fortsetzbar', st['list'])
        ok(ev(pg, "() => SW.Dungeons.granted['boss:bandit_chief'] !== true"), 'Tod verbraucht die Bossbelohnung nicht')

        # 17./13./14. Spieler kehrt zurueck: Fortschritt bleibt, Raeume bleiben zu.
        open_via_hint(pg)
        text = ev(pg, "() => document.querySelector('#dg .dg-box').textContent")
        ok('Bandit Warren' in text and ('Fortsetzen' in text or 'Continue' in text), 'Liste bietet Fortsetzen an')
        click(pg, '#dg button[data-act="enter"][data-id="bandit_warren"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['active'] and st['id'] == 'bandit_warren' and st['index'] == 5 and st['room']['id'] == 'b5', '17. Rueckkehr fuehrt zum Bossraum', st['room'])
        ok(st['room']['cleared'] is False and st['room']['bossHp'] == 220 and st['room']['bossMax'] == 220, 'Boss nach Rueckkehr unbesiegt mit vollen HP', st['room'])
        ok(st['rooms'][0:5] == [
            {'id': 'b0', 'type': 'entrance', 'name': 'Wire Gate', 'cleared': True, 'locked': False},
            {'id': 'b1', 'type': 'combat', 'name': 'Guard Post', 'cleared': True, 'locked': False},
            {'id': 'b2', 'type': 'puzzle', 'name': 'Alarm Bells', 'cleared': True, 'locked': False},
            {'id': 'b3', 'type': 'puzzle', 'name': 'Collapsed Tunnel', 'cleared': True, 'locked': False},
            {'id': 'b4', 'type': 'secret', 'name': 'Loot Cellar', 'cleared': True, 'locked': False}], '14. Fortschritt bleibt erhalten, alte Raeume zu', st['rooms'])
        click(pg, '#dg button[data-act="boss"]')
        arena = ev(pg, "() => { const s = SW.Arena.debug(); return s ? { active: !!SW.Arena.active, hp: s.hp, max: s.max, title: s.spot.title, phases: s.def.phases.length } : null; }")
        ok(arena and arena['active'] and arena['hp'] == 220 and arena['title'] == 'Bandit Chief', 'Boss erscheint nach Rueckkehr genau einmal neu', arena)
        pre = snapshot_assets(pg)
        win = ev(pg, FIGHT_WIN_JS)
        ok(win.get('state') == 'win' and win.get('hp') == 0 and win.get('hit') and win.get('flashSeen'), 'Bandit-Boss nach Rueckkehr besiegt', win)
        ok(len(win.get('phases', [])) >= 2, 'Bandit-Boss wechselt Phase', win.get('phases'))
        post = snapshot_assets(pg)
        ok(post['coins'] == pre['coins'] + 180 and post['xp'] == pre['xp'] + 260 and post['bag'].get('nodachi_reaper', 0) == pre['bag'].get('nodachi_reaper', 0) and 'nodachi_reaper' in post['loot'], 'Bandit-Bossbelohnung einmalig als Bodenbeute', (pre, post))
        ev(pg, "() => { const s = SW.Arena.debug(); if (s) { s.t = 99; SW.Arena.update(.01); } }")
        pg.wait_for_timeout(500)
        ok(ev(pg, "() => !!document.querySelector('#dg.open') && SW.Dungeons.state().room.cleared"), 'Panel nach Bandit-Sieg zurueck')
        s0 = snapshot_assets(pg)
        dup = ev(pg, "() => { const o = SW.DungeonRun.bossWon({ dungeon: true, dungeonId: 'bandit_warren', roomId: 'b5' }); return { xp: o.xp, coins: o.coins, items: o.items.length }; }")
        s1 = snapshot_assets(pg)
        ok(dup == {'xp': 0, 'coins': 0, 'items': 0} and s1['coins'] == s0['coins'] and s1['bag'] == s0['bag'], 'Bandit-Bossbelohnung nicht doppelt', (dup, s0, s1))
        # Abschluss abholen.
        click(pg, '#dg button[data-act="finish"]')
        pg.wait_for_timeout(350)
        safe_after_exit(pg, 'Bandit-Abschluss')
        s2 = snapshot_assets(pg)
        ok(s2['coins'] == s1['coins'] + 200 and s2['xp'] == s1['xp'] + 280 and s2['bag'].get('iron', 0) == s1['bag'].get('iron', 0) + 1, 'Bandit-Abschlussbelohnung einmalig', (s1, s2))
        ok(ev(pg, "() => SW.Dungeons.list().find(x => x.id === 'bandit_warren').cleared && !SW.Dungeons.active"), 'Bandit Warren abgeschlossen')
        # Hinweis erscheint nach kurzer Sperre wieder, UI bleibt sauber.
        ok(wait_for(pg, "() => !!document.querySelector('.dg-hint.on')", 6), 'Eingangshinweis kommt nach Sperre zurueck')
        ok(ev(pg, "() => !document.querySelector('#dg.open')"), 'Dungeon-Panel bleibt zu')

        # ================= C. Replay ohne Doppelbelohnung + Verlassen/Abbrechen =================
        trace('B done')
        open_via_hint(pg, wait=False)
        text = ev(pg, "() => document.querySelector('#dg .dg-box').textContent")
        ok('Bandit Warren' in text and ('Nochmal' in text or 'Replay' in text), 'Abgeschlossener Dungeon bietet Replay ohne Belohnung')
        click(pg, '#dg button[data-act="enter"][data-id="bandit_warren"]')
        coins_r = ev(pg, "() => SW.Inv.coins")
        ok(ev(pg, "() => SW.Dungeons.state().index === 0 && SW.Dungeons.grantReward() === null && SW.Dungeons.bossReward('bandit_chief') === null"), 'Replay startet frisch, Belohnungen gesperrt')
        # 12. Verlassen + 13. wieder betreten + wiederholtes Betreten/Verlassen.
        click(pg, '#dg button[data-act="leave"]')
        pg.wait_for_timeout(200)
        safe_after_exit(pg, 'Replay-Verlassen')
        # Sofort kein Hinweis (Sperre), aber kein Panel.
        ok(ev(pg, "() => !document.querySelector('.dg-hint.on')"), 'Nach Verlassen zunaechst kein Hinweis')
        open_via_hint(pg)
        click(pg, '#dg button[data-act="enter"][data-id="sunken_shrine"]')
        ok(ev(pg, "() => SW.Dungeons.state().id === 'sunken_shrine' && SW.Dungeons.state().index === 0"), 'Replay Sunken Shrine startet im Eingang')
        click(pg, '#dg button[data-act="leave"]')
        pg.wait_for_timeout(200)
        safe_after_exit(pg, 'Sunken-Replay-Verlassen')
        open_list(pg)
        click(pg, '#dg button[data-act="enter"][data-id="sunken_shrine"]')
        click(pg, '#dg button[data-act="leave"]')
        pg.wait_for_timeout(200)
        safe_after_exit(pg, 'Wiederholtes Verlassen')
        ok(ev(pg, "() => SW.Inv.coins") == coins_r, 'Replay-Verlassen zahlt nichts')

        # Abbrechen ist getrennt: zwei Schritte, löscht nur den neuen Lauf.
        open_list(pg)
        click(pg, '#dg button[data-act="enter"][data-id="frost_vault"]')
        click(pg, '#dg button[data-act="next"]')
        click(pg, '#dg button[data-act="pz"][data-kind="rotate"][data-i="0"]')
        click(pg, '#dg button[data-act="leave"]')
        pg.wait_for_timeout(200)
        safe_after_exit(pg, 'Frost-Verlassen')
        open_list(pg)
        li = ev(pg, "() => SW.Dungeons.list().find(x => x.id === 'frost_vault')")
        ok(li['inProgress'] and not li['cleared'], 'Frost Vault laeuft nach Verlassen weiter', li)
        ok(ev(pg, "() => !!document.querySelector('#dg button[data-act=\"abandon\"][data-id=\"frost_vault\"]')"), 'Abbrechen separat angeboten')
        click(pg, '#dg button[data-act="abandon"][data-id="frost_vault"]')
        li = ev(pg, "() => ({ d: SW.Dungeons.list().find(x => x.id === 'frost_vault'), run: !!SW.Dungeons.runs.frost_vault, open: !!document.querySelector('#dg.open') })")
        ok(li['d']['inProgress'] and li['run'] and li['open'], 'Erster Klick bricht noch nicht ab')
        click(pg, '#dg button[data-act="abandon"][data-id="frost_vault"]')
        li = ev(pg, "() => ({ d: SW.Dungeons.list().find(x => x.id === 'frost_vault'), run: !!SW.Dungeons.runs.frost_vault, done: !!SW.Dungeons.done.frost_vault, granted: !!SW.Dungeons.granted.frost_vault })")
        ok(not li['d']['inProgress'] and not li['run'] and not li['done'] and not li['granted'], 'Abbrechen loescht nur den Lauf', li)
        click(pg, '#dg button[data-act="close"]')
        ok(ev(pg, "() => !document.querySelector('#dg.open')"), 'Liste schliesst nach Abbrechen')

        # ================= D. Alte Spielstaende (Browser, altes dungeons-Format) =================
        trace('C done')
        raw = ev(pg, "() => { SW.Save.save(); return SW.Store.getItem('sw_progress_v1'); }")
        wrapper = json.loads(raw)
        save = json.loads(wrapper['d'])
        ok('dungeons' in save and isinstance(save['dungeons'], dict), 'Aktueller Stand enthaelt Dungeon-Daten')
        old_save = json.loads(json.dumps(save))
        old_save['dungeons'] = {
            'id': 'frost_vault', 'index': 1, 'complete': False, 'rewarded': False,
            'rooms': [{'id': 'f0', 'cleared': True}, {'id': 'f1', 'cleared': True, 'enemiesLeft': 0}],
            'puzzles': {'f1': {'solved': True, 'data': {'angles': [1, 2]}}}, 'done': {}, 'granted': {}
        }
        old_save.pop('runs', None)
        ev(pg, "(s) => { SW.Save.hold = true; localStorage.setItem('sw_progress_v1', JSON.stringify(s)); }", old_save)
        pg.reload()
        pg.wait_for_timeout(1500)
        ok(ev(pg, "() => document.body.classList.contains('title-open') && !document.querySelector('#dg.open')"), 'Alter Stand: Titel offen, kein Panel')
        pg.get_by_text('Continue').click()
        pg.wait_for_timeout(700)
        st = ev(pg, "() => ({ active: SW.Dungeons.active, s: SW.Dungeons.state(), open: !!document.querySelector('#dg.open'), run: SW.Dungeons.runs.frost_vault ? true : false })")
        ok(st['active'] and st['s']['id'] == 'frost_vault' and st['s']['index'] == 1 and st['s']['room']['id'] == 'f1' and st['s']['room']['cleared'], 'Alter Stand laedt und setzt fort', st['s']['room'])
        ok(st['s']['rooms'][0]['cleared'] and st['s']['rooms'][1]['cleared'], 'Alte abgeschlossene Raeume bleiben zu')
        ok('Frost Vault' in ev(pg, "() => document.querySelector('#dg .dg-box').textContent") and 'Frozen Mirrors' in ev(pg, "() => document.querySelector('#dg .dg-box').textContent"), 'Panel zeigt alten Lauf')
        click(pg, '#dg button[data-act="leave"]')
        pg.wait_for_timeout(250)
        safe_after_exit(pg, 'Alter-Stand-Verlassen')
        ok(ev(pg, "() => !!SW.Dungeons.runs.frost_vault"), 'Alter Stand wird im neuen Format gespeichert')
        # gleich nach Verlassen neu laden: Fortschritt bleibt.
        reload_continue(pg)
        pg.wait_for_timeout(300)
        li = ev(pg, "() => SW.Dungeons.list().find(x => x.id === 'frost_vault')")
        ok(li['inProgress'] and li['resumable'], 'Alter Stand nach Neustart fortsetzbar', li)
        open_list(pg)
        click(pg, '#dg button[data-act="enter"][data-id="frost_vault"]')
        st = ev(pg, "() => SW.Dungeons.state()")
        ok(st['active'] and st['index'] == 1 and st['room']['cleared'], 'Alter Stand nach Neustart am gleichen Raum')
        click(pg, '#dg button[data-act="leave"]')
        pg.wait_for_timeout(250)

        # ================= E. Kaputte Dungeon-Zustaende (Browser) =================
        trace('D done')
        raw = ev(pg, "() => { SW.Save.save(); return SW.Store.getItem('sw_progress_v1'); }")
        save2 = json.loads(json.loads(raw)['d'])
        bad = json.loads(json.dumps(save2))
        bad['dungeons'] = {'id': 'sunken_shrine', 'index': 999, 'rooms': 'kaputt', 'puzzles': 7, 'runs': 'x', 'done': [], 'granted': 3}
        ev(pg, "(s) => { SW.Save.hold = true; localStorage.setItem('sw_progress_v1', JSON.stringify(s)); }", bad)
        pg.reload()
        pg.wait_for_timeout(1500)
        pg.get_by_text('Continue').click()
        pg.wait_for_timeout(700)
        st = ev(pg, "() => ({ active: SW.Dungeons.active, s: SW.Dungeons.state(), open: !!document.querySelector('#dg.open'), list: SW.Dungeons.list().length })")
        ok(st['active'] and st['s']['id'] == 'sunken_shrine' and st['s']['index'] <= st['s']['total'] - 1, 'Kaputter Index wird begrenzt', st['s']['index'])
        ok(st['list'] == 5 and st['open'], 'Kaputter Stand: Liste bleibt benutzbar', st)
        click(pg, '#dg button[data-act="leave"]')
        pg.wait_for_timeout(250)
        safe_after_exit(pg, 'Kaputte-Daten-Verlassen')

        trace('E done')
        ok(not errs, 'keine Laufzeitfehler', errs[:5])
        b.close()
finally:
    srv.terminate()
print('%d/%d checks passed' % (checks - fails, checks))
if fails:
    sys.exit(1)
