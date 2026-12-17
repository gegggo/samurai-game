#!/usr/bin/env python3
"""3D- und Modellpruefung des Dungeon-Bosses (0.99.52).

Prueft mit WebGL (Stil 3d) den Oni-Rig (Idle, Walk, Attack, Hit, Death),
Bodenkontakt, Arenagrenzen, lock-on und freie Kamera, 3D<->2D-Wechsel
ohne Bosszustandsverlust sowie den wiederverwendeten Rig fuer den Waechter (ohne neues GLB).
"""
import os, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = 8161
ROOT = Path(__file__).resolve().parent.parent
SHOTS = os.environ.get('SHOTS_DIR', '')
if SHOTS:
    Path(SHOTS).mkdir(parents=True, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = fails = 0
errs = []
T0 = time.time()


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


def trace(label):
    if os.environ.get('DUNGEON_TEST_TRACE'):
        print('[%6.1fs] %s' % (time.time() - T0, label), flush=True)


def wait_for(pg, js, timeout=8.0, arg=None):
    end = time.time() + timeout
    while time.time() < end:
        if ev(pg, js, arg) if arg is not None else ev(pg, js):
            return True
        pg.wait_for_timeout(110)
    return False


def finite(v):
    return isinstance(v, (int, float)) and v == v and abs(v) < 1e6


try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_timeout(1300)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(900)
        trace('booted')

        # ---- 3D-Modul und Rig-Ressourcen laden --------------------------------------
        started = ev(pg, """async () => {
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
          return { ready: SW.View3D.isReady(), style: SW.Visual.mode };
        }""")
        ok('err' not in started and started.get('ready') is True, '3D-Ansicht startet', started)
        ok(started.get('style') == '3d', 'Grafikstil 3d aktiv', started.get('style'))
        # Rigs laden asynchron mit Zeitlimit im Boot. Auf langsamen Runnern kann das
        # Limit greifen, waehrend die Ladejobs weiterlaufen; deshalb auf das Ende warten.
        rig_ready = wait_for(pg, "() => SW.Rig3D.has('oni') && SW.Rig3D.clipNames('oni').length === 6 && SW.Rig3D.has('player') && SW.Rig3D.has('npc') && SW.Rig3D.has('bandit')", 20)
        init = ev(pg, """() => {
          const rig = SW.Rig3D.info();
          return { ready: SW.View3D.isReady(), style: SW.Visual.mode, rig: rig, kinds: SW.Rig3D.kinds(), oniClips: SW.Rig3D.clipNames('oni'),
            hasOni: SW.Rig3D.has('oni'), hasWarden: SW.Rig3D.has('warden') };
        }""")
        ok(rig_ready and init.get('hasOni') is True, 'Oni-Rig (pilot_oni.glb) geladen', init.get('kinds'))
        ok(init.get('hasWarden') is False, 'kein eigenes Waechter-GLB; Waechter nutzt wiederverwendbares Rig', init.get('kinds'))
        ok(init.get('oniClips') == ['Idle', 'Walk', 'Run', 'Attack', 'Hit', 'Death'], 'Oni-Clips Idle/Walk/Run/Attack/Hit/Death vorhanden', init.get('oniClips'))
        ok(not init['rig'].get('failed'), 'keine Rig-Ladefehler', init['rig'].get('failed'))
        trace('3d ready')

        # ---- Oni-Dungeon bis zum Bossraum (Logikabkuerzung, UI-Kampfstart echt) ----
        ev(pg, """() => { const D = SW.Dungeons; D.start('oni_depths');
          for (let k = 0; k < 10; k++) { const s = D.state(); if (!s.room || s.room.type === 'boss') break;
            if (!s.room.cleared) { if (s.room.type === 'puzzle') D.solvePuzzle(s.room.id); else if (s.room.type === 'combat') D.hit(99); else if (s.room.type === 'secret') D.search(); else if (s.room.type === 'reward') D.take(); }
            if (D.state().room.cleared) D.next(); } }""")
        ok(wait_for(pg, "() => !!document.querySelector('#dg.open') && SW.Dungeons.state().room.type === 'boss'", 5), 'Bossraum-Panel offen')
        click(pg, '#dg button[data-act="boss"]')
        ok(wait_for(pg, "() => !!(SW.Arena.debug() && SW.View3D.state().bossVisible)", 10), '3D-Bosskampf gestartet')
        wait_for(pg, "() => SW.View3D.state().bossAnim === 'Idle'", 3)
        v = ev(pg, "() => SW.View3D.state()")
        sim = ev(pg, "() => { const s = SW.Arena.debug(); return { active: !!SW.Arena.active, combat: !!SW.Combat.active, scene: SW.Scenes.current().name, open: !!document.querySelector('#dg.open'), state: s && s.state, type: s && s.spot.type, title: s && s.spot.title, hp: s && s.hp, max: s && s.max, phases: s && s.def.phases.length, canvas: SW.View3D.canvas() ? SW.View3D.canvas().style.display : '' }; }")
        ok(sim['active'] and sim['combat'] and sim['scene'] == 'arena' and not sim['open'], 'Bosskampf laeuft in der 3D-Arena', sim)
        ok(sim['type'] == 'boss_oni' and sim['title'] == 'Cave Oni' and sim['hp'] == 420 and sim['max'] == 420 and sim['phases'] == 4, 'Oni mit eigenen HP und 4 Phasen', sim)
        ok(sim['canvas'] == 'block', 'WebGL-Bild sichtbar', sim.get('canvas'))
        ok(v['bossModel'] == 'rig' and v['bossRig'] is True and v['bossKind'] == 'oni', 'Boss nutzt das geladene Oni-Rig', v)
        ok(v['bossVisible'] and v['bossInView'] and v['bossLockOn'], 'Boss in Lock-on-Ansicht sichtbar', v)
        ok(v['bossAnim'] == 'Idle', 'Rig startet mit Idle', v.get('bossAnim'))
        ok(finite(v['bossFootY']) and -.12 <= v['bossFootY'] <= .12, 'Boss steht auf dem Boden (Fusshoehe ~0)', v.get('bossFootY'))
        ok(0 <= v['bossY'] <= .03, 'Boss-Y bleibt auf Bodenhoehe', v.get('bossY'))
        ok(finite(v['bossX']) and finite(v['bossZ']) and (v['bossX'] ** 2 + v['bossZ'] ** 2) ** .5 <= v['arenaRadius'] - .7, 'Boss innerhalb der Arenawand', (v['bossX'], v['bossZ'], v['arenaRadius']))
        ok(abs(v['camY'] - 1.5) < .15 and (v['camX'] ** 2 + v['camZ'] ** 2) ** .5 <= v['arenaRadius'], 'Kamera in Augengrenze und innerhalb der Arena', (v['camX'], v['camY'], v['camZ']))
        shot(pg, '07_boss_3d_oni_intro.png')

        # ---- Echter Kampf: Bewegen (Walk), Ausholen (Attack), Angriff mit Schaden --
        ok(wait_for(pg, "() => SW.Arena.debug() && SW.Arena.debug().state === 'fight'", 15), 'Kampf beginnt nach Intro')
        anims = []
        sts = []
        bx0 = None
        moved = 0.0
        in_view_live = True
        foot_ok = True
        bounds_ok = True
        collide_ok = True
        for _ in range(160):
            smp = ev(pg, """() => { const A = SW.Arena, s = A.debug(); if (!s) return null;
              if (s.state === 'fight') s.php = s.pmax; // Testheld bleibt stehen, Bewegung/Animation bleiben echt
              const v = SW.View3D.state();
              return { anim: v.bossAnim, vis: v.bossVisible, inView: v.bossInView, foot: v.bossFootY, animY: v.bossY,
                vx: v.bossX, vz: v.bossZ, camX: v.camX, camZ: v.camZ, ra: v.arenaRadius,
                st: s.boss.st, state: s.state, bx: s.boss.x, by: s.boss.y, px: s.px, py: s.py, fswing: s.fswing, dist: v.bossDist }; }""")
            if not smp:
                break
            if bx0 is None:
                bx0 = (smp['vx'], smp['vz'])
            if smp['anim'] not in anims:
                anims.append(smp['anim'])
            if smp['st'] not in sts:
                sts.append(smp['st'])
            moved = max(moved, ((smp['vx'] - bx0[0]) ** 2 + (smp['vz'] - bx0[1]) ** 2) ** .5)
            in_view_live = in_view_live and smp['inView'] and smp['vis']
            foot_ok = foot_ok and finite(smp['foot']) and -.12 <= smp['foot'] <= .12 and 0 <= smp['animY'] <= .03
            bounds_ok = bounds_ok and (smp['vx'] ** 2 + smp['vz'] ** 2) ** .5 <= smp['ra'] - .7 and (smp['camX'] ** 2 + smp['camZ'] ** 2) ** .5 <= smp['ra']
            simd = ((smp['px'] - smp['bx']) ** 2 + (smp['py'] - smp['by']) ** 2) ** .5
            collide_ok = collide_ok and simd >= 1.55
            if 'Walk' in anims and 'Attack' in anims and moved > .3:
                break
            pg.wait_for_timeout(70)
        ok(moved > .3, 'Boss bewegt sich im 3D-Raum', moved)
        ok('Walk' in anims, 'Rig spielt Walk bei Bewegung', anims)
        ok('Attack' in anims, 'Rig spielt Attack beim Ausholen', (anims, sts))
        ok(('wind' in sts) or ('rec' in sts), 'Boss-Angriff mit Vorwarnung lief', sts)
        ok(in_view_live, 'Boss bleibt in der Lock-on-Ansicht sichtbar', anims)
        ok(foot_ok, 'Boss bleibt waehrend der Bewegung auf dem Boden')
        ok(bounds_ok, 'Boss und Kamera bleiben in der Arena')
        ok(collide_ok, 'Spieler und Boss bleiben getrennt (Kollision)')
        trace('live fight sampled: ' + str(anims))

        # ---- Beide Kameraperspektiven: Lock-on und freie Kamera --------------------
        free = ev(pg, """() => { const A = SW.Arena, s = A.debug(); if (s.lockOn) A.toggleLock(); s.yaw = Math.atan2(s.boss.y - s.py, s.boss.x - s.px); return { lock: s.lockOn, yaw: s.yaw }; }""")
        ok(free['lock'] is False, 'Freie Kamera aktiviert')
        wait_for(pg, "() => { const s = SW.Arena.debug(); if (s) s.php = s.pmax; const v = SW.View3D.state(); return !!(s && !s.lockOn && v.bossVisible && v.bossInView && v.bossLockOn === false); }", 4)
        vf = ev(pg, "() => { const s = SW.Arena.debug(); if (s) s.php = s.pmax; return SW.View3D.state(); }")
        ok(vf['bossLockOn'] is False and vf['bossVisible'] and vf['bossInView'], 'Boss in freier Kamera sichtbar', {'inView': vf.get('bossInView'), 'lock': vf.get('bossLockOn'), 'vis': vf.get('bossVisible')})
        shot(pg, '08_boss_3d_free_camera.png')
        ev(pg, "() => { const s = SW.Arena.debug(); if (s && !s.lockOn) SW.Arena.toggleLock(); }")
        wait_for(pg, "() => { const s = SW.Arena.debug(); if (s) s.php = s.pmax; const v = SW.View3D.state(); return !!(s && s.lockOn && v.bossVisible && v.bossInView && v.bossLockOn === true); }", 4)
        vl = ev(pg, "() => { const s = SW.Arena.debug(); if (s) s.php = s.pmax; return SW.View3D.state(); }")
        ok(vl['bossLockOn'] is True and vl['bossVisible'] and vl['bossInView'], 'Boss wieder in Lock-on-Ansicht sichtbar', {'inView': vl.get('bossInView'), 'lock': vl.get('bossLockOn')})

        # ---- Treffer in 3D: Lock-on-Reichweite 4.0 trifft auf 3,8 ------------------
        tail = ev(pg, """() => {
          const A = SW.Arena, s = A.debug(); if (!s || s.state !== 'fight') return { error: 'not fighting', state: s && s.state };
          let hits = 0, first = null, guard = 0;
          while (s.hp > 370 && guard++ < 40) {
            s.px = s.boss.x - 3.8; s.py = s.boss.y; s.php = s.pmax;
            const h0 = s.hp; A.press('attack');
            for (let i = 0; i < 16 && s.state === 'fight'; i++) { s.php = s.pmax; A.update(.05); if (s.hp < h0) break; }
            if (s.hp < h0) { hits++; if (!first) first = { dist: 3.8, dmg: h0 - s.hp, flash: s.boss.flash }; }
            if (s.hp <= 315) break;
          }
          return { hits: hits, first: first, hp: s.hp, max: s.max, phase: s.phase, state: s.state, lockDist: SW.View3D.lockDist, px: s.px, py: s.py, bx: s.boss.x, by: s.boss.y };
        }""")
        ok(tail.get('state') == 'fight' and tail.get('hits', 0) >= 1 and tail.get('hp', 420) < 420, 'Spieler erreicht und trifft den Boss in 3D', tail)
        ok(tail.get('lockDist') == 4.0 and tail.get('first', {}).get('dist') == 3.8, '3D-Lock-on-Reichweite treibt die Treffererkennung', tail.get('first'))
        ok(tail.get('phase') == 0 and 315 < tail.get('hp', 0) < 420, 'Boss noch in Phase 1 mit reduzierten HP', (tail.get('hp'), tail.get('phase')))

        # ---- Wechsel 3D -> 2D -> 3D mitten im Kampf erhaelt den Bosszustand --------
        before = ev(pg, "() => { const s = SW.Arena.debug(); window.__bossRef = s; return { hp: s.hp, max: s.max, phase: s.phase, state: s.state }; }")
        ev(pg, "() => SW.Visual.set('pixel')")
        pg.wait_for_timeout(350)
        pix = ev(pg, "() => { const s = SW.Arena.debug(); return { style: SW.Visual.mode, active: !!SW.Arena.active, combat: !!SW.Combat.active, same: s === window.__bossRef, hp: s && s.hp, max: s && s.max, phase: s && s.phase, state: s && s.state, canvas: SW.View3D.canvas() ? SW.View3D.canvas().style.display : '', dactive: SW.Dungeons.active, bossHp: SW.Dungeons.state().room.bossHp }; }")
        ok(pix['style'] == 'pixel' and pix['active'] and pix['combat'], '2D-Fallback im Bosskampf aktiv', pix)
        ok(pix['same'] and pix['hp'] == before['hp'] and pix['phase'] == before['phase'] and pix['state'] == 'fight', '3D->2D zerstört Bosszustand nicht', (before, pix))
        ok(pix['dactive'] and pix['bossHp'] == 420, 'Dungeonlauf bleibt im 2D-Modus aktiv', pix)
        ok(pix['canvas'] == 'none', '3D-Bild im 2D-Modus ausgeblendet', pix.get('canvas'))
        ev(pg, "async () => { SW.Visual.set('3d'); try { await SW.View3D.ensure(); } catch (e) {} }")
        wait_for(pg, "() => { const s = SW.Arena.debug(); if (s) s.php = s.pmax; const v = SW.View3D.state(); return !!(s && s.state === 'fight' && v.bossModel === 'rig' && v.bossVisible && v.bossInView && SW.View3D.canvas() && SW.View3D.canvas().style.display === 'block'); }", 8)
        back = ev(pg, "() => { const s = SW.Arena.debug(), v = SW.View3D.state(); if (s) s.php = s.pmax; return { style: SW.Visual.mode, ready: SW.View3D.isReady(), active: !!SW.Arena.active, combat: !!SW.Combat.active, same: s === window.__bossRef, hp: s && s.hp, max: s && s.max, phase: s && s.phase, v: v, canvas: SW.View3D.canvas() ? SW.View3D.canvas().style.display : '' }; }")
        ok(back['style'] == '3d' and back['ready'] and back['active'] and back['combat'] and back['same'], '3D-Rueckwechsel im Bosskampf', back)
        ok(back['hp'] == before['hp'] and back['phase'] == before['phase'], '2D->3D zerstört Bosszustand nicht', (before, back.get('hp'), back.get('phase')))
        ok(back['v']['bossModel'] == 'rig' and back['v']['bossRig'] and back['v']['bossVisible'] and back['v']['bossInView'] and back['canvas'] == 'block', 'Boss nach Rueckwechsel wieder als Rig sichtbar', back.get('v'))
        trace('switch 3d/2d ok')

        # ---- Phase 2: echtes Stagger -> Hit-Animation ------------------------------
        ph = ev(pg, """() => {
          const A = SW.Arena, s = A.debug(); if (!s || s.state !== 'fight') return { error: 'not fighting', state: s && s.state };
          s.php = s.pmax; let guard = 0;
          while (s.state === 'fight' && s.phase < 1 && guard++ < 400) {
            s.px = s.boss.x - 3.8; s.py = s.boss.y; s.php = s.pmax;
            A.press('attack');
            for (let i = 0; i < 16 && s.state === 'fight'; i++) { s.php = s.pmax; A.update(.05); if (s.phase >= 1) break; }
          }
          const def = s.def; return { phase: s.phase, hp: s.hp, max: s.max, state: s.state, bossSt: s.boss.st, dur: s.boss.dur,
            speeds: def.phases.map(p => p.speed), atkNow: def.phases[s.phase] ? def.phases[s.phase].atk : null, atk0: def.phases[0].atk };
        }""")
        ok(ph.get('state') == 'fight' and ph.get('phase') == 1, 'Boss wechselt im 3D-Kampf in Phase 2', ph)
        ok(ph.get('hp', 420) <= 315 and ph.get('speeds', [0, 0])[1] > ph['speeds'][0], 'Phase 2 senkt HP und erhoeht das Tempo', ph)
        ok(ph.get('bossSt') == 'stagger' and ph.get('atkNow') != ph.get('atk0'), 'Phasenwechsel nutzt echtes Stagger und neue Angriffsliste', (ph.get('bossSt'), ph.get('atkNow')))
        saw_hit = wait_for(pg, "() => SW.View3D.state().bossAnim === 'Hit'", 4.0)
        vh = ev(pg, "() => { const s = SW.Arena.debug(); return { anim: SW.View3D.state().bossAnim, inView: SW.View3D.state().bossInView, vis: SW.View3D.state().bossVisible, st: s && s.boss.st, phase: s && s.phase, dmg: s && s.boss.flash }; }")
        ok(saw_hit and vh['anim'] == 'Hit', 'Rig spielt Hit beim Stagger', vh)
        shot(pg, '09_boss_3d_phase2_hit.png')
        ok(vh['inView'] and vh['vis'], 'Boss in Phase 2 sichtbar', vh)

        # ---- Sieg: Death-Animation, Belohnung, Panel kehrt zurueck -----------------
        win = ev(pg, """() => {
          const A = SW.Arena, s = A.debug(); if (!s || s.state !== 'fight') return { error: 'not fighting', state: s && s.state };
          s.php = s.pmax; let guard = 0;
          while (s.state === 'fight' && guard++ < 900) {
            s.px = s.boss.x - 3.8; s.py = s.boss.y; s.php = s.pmax;
            A.press('attack');
            for (let i = 0; i < 16 && s.state === 'fight'; i++) { s.php = s.pmax; A.update(.05); if (s.hp <= 0) break; }
          }
          return { state: s.state, hp: s.hp, phase: s.phase, rew: s.rew ? { xp: s.rew.xp, coins: s.rew.coins, items: s.rew.items } : null,
            room: SW.Dungeons.state().room, complete: SW.Dungeons.state().complete, done: !!SW.Dungeons.done.oni_depths,
            bossGranted: !!SW.Dungeons.granted['boss:cave_oni'], bag: SW.Inv.dump().bag, loot: SW.Loot.list('world').filter(d => d.item === 'armor_oni').map(d => ({ item: d.item, boss: d.boss })) };
        }""")
        ok(win.get('state') == 'win' and win.get('hp') == 0, 'Oni in 3D besiegt', win)
        ok(win.get('phase') == 3, 'Oni durchlaeuft alle 4 Phasen', win.get('phase'))
        ok(win.get('rew') and win['rew']['xp'] == 500 and win['rew']['coins'] == 400 and len(win['rew']['items']) == 1, 'Oni-Belohnung angezeigt', win.get('rew'))
        ok(win.get('room', {}).get('cleared') and win.get('room', {}).get('bossHp') == 0 and win.get('complete') and win.get('done'), 'Bossraum und Dungeon geschafft', win.get('room'))
        ok(win.get('bossGranted') and win['bag'].get('armor_oni', 0) == 0 and len(win.get('loot') or []) == 1 and win['loot'][0]['boss'], 'Oni-Bossbelohnung einmalig als Bodenbeute', (win.get('bag'), win.get('loot')))
        saw_death = wait_for(pg, "() => SW.View3D.state().bossAnim === 'Death'", 4.0)
        vd = ev(pg, "() => SW.View3D.state()")
        ok(saw_death and vd['bossAnim'] == 'Death', 'Rig spielt Death beim Sieg', vd.get('bossAnim'))
        shot(pg, '10_boss_3d_death.png')
        ev(pg, "() => { const s = SW.Arena.debug(); if (s) { s.t = 99; SW.Arena.update(.01); } }")
        pg.wait_for_timeout(600)
        end = ev(pg, "() => ({ arena: !!SW.Arena.active, combat: !!SW.Combat.active, scene: SW.Scenes.current().name, open: !!document.querySelector('#dg.open'), room: SW.Dungeons.state().room, canvas: SW.View3D.canvas() ? SW.View3D.canvas().style.display : '', active: SW.Dungeons.active })")
        ok(not end['arena'] and not end['combat'] and end['scene'] == 'world', 'Arena nach 3D-Sieg verlassen', end)
        ok(end['open'] and end['room']['cleared'] and end['active'], 'Panel kehrt nach 3D-Sieg zurueck', end)
        ok(end['canvas'] == 'none', 'WebGL-Bild nach Kampfende ausgeblendet', end.get('canvas'))
        shot(pg, '11_boss_3d_cleared_panel.png')
        trace('oni 3d done')

        # ---- Waechter mit wiederverwendetem Rig (kein eigenes Warden-GLB) ----------
        click(pg, '#dg button[data-act="leave"]')
        pg.wait_for_timeout(300)
        ev(pg, "() => { SW.Arena.start({ id: 'test_warden_3d', type: 'boss_warden', title: 'Ruin Warden', arena: 'ruins', hp: 320 }); }")
        wait_for(pg, "() => { const s = SW.Arena.debug(); const v = SW.View3D.state(); if (s) s.php = s.pmax; return !!(s && SW.Arena.active && SW.Combat.active && v.bossModel === 'rig' && v.bossKind === 'warden' && v.bossVisible && v.bossInView); }", 8)
        w = ev(pg, """() => {
          const s = SW.Arena.debug(), v = SW.View3D.state();
          if (s) s.php = s.pmax;
          return { active: !!SW.Arena.active, combat: !!SW.Combat.active, state: s && s.state, hp: s && s.hp, max: s && s.max,
            v: v, canvas: SW.View3D.canvas() ? SW.View3D.canvas().style.display : '' };
        }""")
        wv = w.get('v') or {}
        ok(w.get('active') and w.get('combat') and w.get('max') == 320, 'Waechter-Kampf in 3D gestartet', w)
        ok(wv.get('bossModel') == 'rig', 'Waechter nutzt wiederverwendeten Rig (Bandit-Rig, kein neues GLB)', wv.get('bossModel'))
        ok(wv.get('bossKind') == 'warden' and wv.get('bossRig') is True, 'Waechter-Modellart mit Rig', (wv.get('bossKind'), wv.get('bossRig')))
        ok(wv.get('bossVisible') and wv.get('bossInView') and w.get('canvas') == 'block', 'Waechter in 3D sichtbar', {'inView': wv.get('bossInView'), 'vis': wv.get('bossVisible')})
        ok(finite(wv.get('bossFootY')) and -.12 <= wv.get('bossFootY') <= .12 and 0 <= wv.get('bossY') <= .03, 'Waechter steht auf dem Boden', (wv.get('bossFootY'), wv.get('bossY')))
        ok(finite(wv.get('bossX')) and (wv.get('bossX') ** 2 + wv.get('bossZ') ** 2) ** .5 <= wv.get('arenaRadius', 12) - .7, 'Waechter innerhalb der Arenawand', (wv.get('bossX'), wv.get('bossZ')))
        shot(pg, '12_boss_3d_warden_rig.png')
        trace('warden checked')

        ok(not errs, 'keine Laufzeitfehler in 3D', errs[:5])
        b.close()
finally:
    srv.terminate()
print('%d/%d checks passed' % (checks - fails, checks))
if fails:
    sys.exit(1)
