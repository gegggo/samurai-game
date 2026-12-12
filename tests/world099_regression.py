#!/usr/bin/env python3
"""Regression 0.99.0: Weltueberarbeitung (Punkte 1-16).

Prueft im headless Chromium (852x393): NPC-Standorte und Wohnsitze, Quest- und
Bauprojekt-Reihenfolge beim Dorfaeeltesten, 3D-Kollisionen, Innenraeume, Turm-Fuss,
Baumgroessen, Lichtsaeulen, Sichtweite-Einstellung und 2D-Regionsuebergaenge.

Aufruf (im Repo-Root):  python3 tests/world099_regression.py
Kein Ersatz fuer einen echten iPhone-/Safari-Test.
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8129
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
R = []


def rec(name, ok, msg=''):
    R.append((name, ok, msg))
    print(('PASS ' if ok else 'FAIL ') + name + (' - ' + str(msg) if msg else ''))


try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        ctx = b.new_context(viewport={'width': 852, 'height': 393})
        pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_timeout(1200)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(800)
        pg.evaluate('SW.Dialog.has = () => false')

        # 1 NPCs: kein Startplatz in Wand, Wasser, Baum, Gebaeude oder anderem NPC
        r = pg.evaluate("""() => {
          const bad = SW.Shop.auditSpawns();
          const q = (SW.Data.quests || []).map(q => q.giver).filter(Boolean);
          const npcs = SW.Shop.npcs;
          const missing = q.filter(id => !npcs.some(n => n.id === id));
          return { bad, count: npcs.length, missing, homed: SW.Shop.homed().length };
        }""")
        rec('NPCs: 42 Standorte frei (keine Wand/Wasser/Baum/Gebaeude/NPC)',
            r['bad'] == [] and r['count'] >= 35, r)
        rec('NPCs: jeder Questgeber ist vorhanden', r['missing'] == [], r['missing'])
        rec('NPCs: Wohnsitze zugewiesen', r['homed'] >= 8, r['homed'])

        # 2 Tagesablauf: nachts sind die Bewohner im Haus, Wege durch die Tuer frei
        r = pg.evaluate("""() => {
          SW.Time.h = 23;
          const t0 = performance.now();
          for (let i = 0; i < 1500; i++) SW.Shop.tick(t0 + i * 120);
          const homed = SW.Shop.npcs.filter(n => n.home);
          const inside = homed.filter(n => n.in);
          const noDoor = [];
          homed.forEach(n => {
            const s = n.home.s, dx = s.x + (s.d0 + s.d1 + 1) / 2;
            if (SW.World.solidAt(dx, s.y + s.h - 1.0)) noDoor.push(n.id);
            if (!(n.x > s.x && n.x < s.x + s.w && n.y > s.y && n.y < s.y + s.h) && n.in) noDoor.push(n.id + ':bounds');
          });
          return { homed: homed.length, inside: inside.length, bad: SW.Shop.validate(), noDoor };
        }""")
        rec('NPCs: nachts im Haus (mind. 6 Bewohner innen)', r['inside'] >= 6, r)
        rec('NPCs: kein NPC in Wand/Moebel, Tuerkanal frei', r['bad'] == [] and r['noDoor'] == [], r)

        # 3 Dorfaeeltester: Quests vor Bauprojekten, gesperrte Projekte unsichtbar,
        #   gebaute Projekte als abgeschlossen
        r = pg.evaluate("""() => {
          const elder = SW.Shop.npcs.find(n => n.id === 'n_elder');
          const V = SW.Village, oldStage = V.stage, oldBuilt = Object.assign({}, V.built);
          const read = () => { const el = document.getElementById('dlg-body'); return el ? (el.textContent || '') : 'FEHLT'; };
          V.stage = 0; V.built = {};
          SW.Quests.open(elder, true);
          const t0 = read();
          SW.Quests.close();
          V.stage = 5; V.built = { storehouse: 1 };
          SW.Quests.open(elder, true);
          const t1 = read();
          SW.Quests.close();
          V.stage = oldStage; V.built = oldBuilt;
          const at = (s, k) => s.indexOf(SW.t(k));
          return {
            raw: [t0.slice(0, 120), t1.slice(0, 160)],
            lockedHidden: at(t0, 'vp_title') < 0 && at(t0, 'vp_storehouse') < 0,
            questText: at(t1, 'q_offer'),
            projectText: at(t1, 'vp_title'),
            projectBeforeQuest: at(t1, 'q_offer') < 0 ? false : at(t1, 'vp_title') > at(t1, 'q_offer'),
            doneShown: t1.indexOf(SW.t('vp_done')) >= 0
          };
        }""")
        rec('Dorfaeeltester: gesperrte Bauprojekte werden nicht angezeigt', r['lockedHidden'], r)
        rec('Dorfaeeltester: Questangebote stehen vor den Bauprojekten', r['projectBeforeQuest'], r)
        rec('Dorfaeeltester: gebautes Projekt erscheint als abgeschlossen', r['doneShown'], r)

        # 4 Sichtweite nur im 3D-Modus
        def settings_text():
            # Direkter UI-Weg (derselbe wie der Tab-Klick): Menue oeffnen, Einstellungen waehlen.
            pg.evaluate("() => SW.UI.open('settings')"); pg.wait_for_timeout(300)
            txt = pg.evaluate("() => document.getElementById('menu-panel').textContent")
            pg.evaluate("() => document.getElementById('menu-close').click()"); pg.wait_for_timeout(200)
            return txt
        t_pixel = settings_text()
        dist_label = pg.evaluate("() => SW.t('dist_title')")
        rec('Sichtweite: im Pixel-Modus nicht sichtbar', dist_label not in t_pixel and 'Visual style' in t_pixel, t_pixel[:120])

        r = pg.evaluate("""async () => {
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
          SW.World3D.show();
          for (let i = 0; i < 80; i++) {
            const ri = SW.World3D.renderInfo();
            if (ri && ri.draw > 0) break;
            await new Promise(s => setTimeout(s, 250));
          }
          return { mode: SW.Visual.mode, draw: SW.World3D.renderInfo() };
        }""")
        rec('3D-Modus startet ohne Fehler', 'err' not in r and r.get('mode') == '3d', r)

        # 4b Baseplate: die grobe Kartenflaeche beginnt erst 100 Kacheln vom Spieler.
        # Vorher lag sie ab 40 Kacheln ueber dem Gelaende. Der feine Boden muss das Loch
        # rundum decken, sonst zeigt der Ring Himmel („Loch“ statt Boden).
        r = pg.evaluate("""async () => {
          const V = SW.World3D;
          V.setDist('map');
          const t0 = performance.now();
          let c = V.chunkDebug();
          while (performance.now() - t0 < 90000 && (c.left > 0 || c.cover < c.cut)) {
            await new Promise(res => setTimeout(res, 250));
            c = V.chunkDebug();
          }
          return { map: V.mapDebug(), chunks: c };
        }""")
        rec('3D-Karte: grobe Flaeche beginnt erst bei 100 Kacheln',
            r['map']['cut'] == 100 and r['chunks']['cut'] == 100, r['map'])
        rec('3D-Karte: feiner Boden deckt das 100-Kachel-Loch rundum (kein Himmel-Ring)',
            r['chunks']['left'] == 0 and r['chunks']['cover'] >= 100, r['chunks'])
        # 0.99.17: die Rand-Schuerze steckt in der Terrain-Geometrie, also genau ein Mesh je Chunk.
        rec('3D: ein Mesh je Chunk, keine eigene Schuerze',
            r['chunks']['meshes'] == r['chunks']['loaded'] and r['chunks']['loaded'] > 0, r['chunks'])
        t3d = settings_text()
        rec('Sichtweite: im 3D-Modus sichtbar', dist_label in t3d, {'label': dist_label, 'text': t3d[:160]})

        # 5 Zentrales 3D-Kollisionssystem: Hauswaende blockieren, Tuer bleibt offen
        r = pg.evaluate("""() => {
          const W = SW.World, C = SW.Collide3D;
          if (!C) return { err: 'kein Collide3D' };
          const s = W.S.find(s => s.type === 'house' && s.door);
          const y = SW.World3D.heightAt(s.x + s.w / 2, s.y + s.h / 2) + 1.0;
          const doorX = s.x + (s.d0 + s.d1 + 1) / 2;
          const wallS = C.block(s.x + .8, s.y + s.h - .35, y, .28);
          const wallE = C.block(s.x + s.w - .35, s.y + s.h / 2, y, .28);
          const doorGap = C.block(doorX, s.y + s.h - .35, y, .28);
          const terr = SW.World3D.heightAt(s.x + s.w / 2, s.y + s.h / 2);
          const roofAbove = C.block(s.x + s.w / 2, s.y + s.h / 2, terr + 4.2, .28);
          return { count: C.count(), wallS, wallE, doorGap, roofAbove };
        }""")
        rec('3D-Kollision: Kollisionskoerper vorhanden', r.get('count', 0) > 100, r.get('count'))
        rec('3D-Kollision: Waende blockieren, Tuer ist begehbar, Dach blockiert oben',
            r.get('wallS') and r.get('wallE') and not r.get('doorGap') and r.get('roofAbove'), r)

        # 6 Spieler laeuft in 3D nicht durch die Aussenwand
        r = pg.evaluate("""() => {
          const W = SW.World, P = SW.Player, s = W.S.find(s => s.type === 'house' && s.door);
          const old = { x: P.x, y: P.y, z: P.z };
          P.x = s.x + .9; P.y = s.y + s.h + 1.4; P.z = null; P.vz = 0; s.entered = false;
          W.trackRooms(P.x, P.y);
          for (let i = 0; i < 80; i++) P.update(.05, { x: 0, y: -1 });
          const stayedOut = P.y > s.y + s.h - .25 && !s.entered;
          P.x = old.x; P.y = old.y; P.z = old.z; s.entered = false;
          return { stayedOut, y: P.y, wall: s.y + s.h };
        }""")
        rec('3D: Spieler bleibt an der Aussenwand (kein Durchlaufen)', r['stayedOut'], r)

        # 7 Turm steht auf dem Gelaende (kein Spalt, kein Schweben)
        r = pg.evaluate("""() => {
          SW.Towers.ensure();
          const bad = [];
          for (const t of SW.Towers.list) {
            const rad = SW.Towers.radiusOf(t);
            let mn = Infinity;
            for (let a = 0; a < 12; a++) for (const k of [0, .55, 1]) {
              const x = t.x + Math.cos(a / 12 * 6.2832) * rad * k, y = t.y + Math.sin(a / 12 * 6.2832) * rad * k;
              mn = Math.min(mn, SW.World3D.heightAt(x, y));
            }
            if (t.base == null) bad.push({ id: t.id, why: 'kein Fuss' });
            else if (t.base > mn + .05) bad.push({ id: t.id, gap: Math.round((t.base - mn) * 100) / 100 });
            else if (t.base < mn - 15) bad.push({ id: t.id, deep: Math.round((mn - t.base) * 100) / 100 });
          }
          return { n: SW.Towers.list.length, bad };
        }""")
        rec('Tuerme: Sockel im Gelaende, kein sichtbarer Spalt', r['n'] >= 20 and r['bad'] == [], r)

        # 8 Baeume: kein Riesenbaum, Arten bleiben unterschiedlich
        r = pg.evaluate("""() => ({ scale: SW.World3D.treeDebug(), model: SW.Models.treeHeight('pine') })""")
        rec('Baeume: kein Riesenbaum (max. Instanz-Massstab <= 1.5)',
            r['scale'] and all(v <= 1.5 for v in r['scale'].values()) and len(r['scale']) >= 3, r)

        # 9 Lichtsaeulen: die Laser-Effekte sind entfernt
        r = pg.evaluate("""() => ({ fx: SW.Fx3D ? SW.Fx3D.debug().effects : null,
                                    info: SW.World3D.fxInfo().particles })""")
        rec('Lichtsaeulen: keine Laser-Effekte mehr geladen',
            r['fx'] is not None and 'swing' not in r['fx'] and 'shot' not in r['fx'], r['fx'])

        # 10 Innenraum: Bodenplatte ueber dem Gelaende, Spieler steht darauf
        r = pg.evaluate("""async () => {
          const W = SW.World, P = SW.Player;
          const s = W.S.find(s => s.door && s.type === 'house');
          const dx = s.x + (s.d0 + s.d1 + 1) / 2, yIn = s.y + s.h - 1.1;
          const old = { x: P.x, y: P.y, z: P.z };
          P.x = dx; P.y = yIn; P.z = null; s.entered = true; W.trackRooms(P.x, P.y);
          for (let i = 0; i < 30; i++) { P.update(.05, { x: 0, y: 0 }); await new Promise(r => setTimeout(r, 30)); }
          const rf = SW.World3D.roomFloorAt(dx, yIn);
          const terr = SW.World3D.heightAt(dx, yIn);
          const standing = P.z == null ? null : P.z;
          const items = Array.isArray(s.roomItems) ? s.roomItems.length : 0;
          s.entered = false; P.x = old.x; P.y = old.y; P.z = old.z;
          return { rf, terr, standing, items };
        }""")
        rec('Innenraum: Bodenplatte existiert und liegt ueber dem Gelaende',
            isinstance(r['rf'], (int, float)) and r['rf'] >= r['terr'] - .01 and r['items'] >= 5, r)
        rec('Innenraum: Spieler steht auf der Bodenplatte',
            r['standing'] is None or r['standing'] >= r['rf'] - .05, r)

        # 11 Asset-Pipeline und Modellbibliothek
        r = pg.evaluate("""() => {
          const M = SW.Models, A = SW.Assets3D;
          const kinds = ['house_a', 'house_b', 'hall_big', 'temple_hall', 'pagoda_tower', 'warehouse',
                         'gate_arch', 'bridge_wood', 'fence_stone', 'lantern_stone', 'well_stone',
                         'market_stall', 'crate_stack', 'barrel', 'bench', 'woodpile'];
          const missing = kinds.filter(k => !M.has || !M.has(k));
          const big = ['house_a', 'house_b', 'hall_big', 'temple_hall', 'pagoda_tower', 'warehouse', 'gate_arch'];
          const small = ['bridge_wood', 'fence_stone', 'lantern_stone', 'well_stone', 'market_stall', 'crate_stack', 'barrel', 'bench', 'woodpile'];
          const hb = big.map(k => M.buildingHeight ? M.buildingHeight(k) : 0);
          const hs = small.map(k => M.propHeight ? M.propHeight(k, 0) : 0);
          return { missing, big: hb, small: hs, assets: A ? A.debug() : null, tree: M.treeHeight('pine') };
        }""")
        rec('Modelle: chinesische Modellbibliothek vorhanden (16 Sorten)',
            r['missing'] == [] and all(v >= 3.5 for v in r['big']) and all(v > .2 for v in r['small']), r)
        rec('Assets: zentrale Pipeline meldet Modelle', bool(r['assets']) and r['assets'].get('models', 0) > 0, r['assets'])

        # 12 2D-Regionsuebergaenge: Atlas-Zellen fuer alle vier Richtungen,
        #    genau eine Seite eines Paars zeichnet das Band
        r = pg.evaluate("""() => {
          const R = SW.Render, T = SW.World.T, cells = [];
          for (let d = 0; d < 4; d++) cells.push(R.regionTransitionCell(T.GRASS, T.DIRT, d));
          const back = [];
          for (let d = 0; d < 4; d++) back.push(R.regionTransitionCell(T.DIRT, T.GRASS, d));
          const pairOk = cells.every(c => c && typeof c.row === 'number') && back.every(c => c && typeof c.row === 'number');
          const distinct = new Set(cells.map(c => c.col)).size === 4;
          const mirror = cells.every((c, i) => c.col !== back[i].col);
          const own = R.ownsEdge(T.GRASS, 0, T.DIRT, 0), ownBack = R.ownsEdge(T.DIRT, 0, T.GRASS, 0);
          const reg = R.tileRegion ? R.tileRegion(100, 100) : null;
          return { pairOk, distinct, mirror, own, ownBack, reg };
        }""")
        rec('2D-Uebergaenge: Atlas-Zellen fuer N/O/S/W, gespiegeltes Paar korrekt',
            r['pairOk'] and r['distinct'] and r['mirror'], r)
        rec('2D-Uebergaenge: genau eine Seite zeichnet das Band', r['own'] and not r['ownBack'], r)

        # 13 Kein Laufzeitfehler
        rec('Keine Laufzeitfehler', not errs, errs[:3])
        b.close()
finally:
    srv.terminate()
    try:
        srv.wait(timeout=5)
    except Exception:
        pass

failed = [n for n, ok, _ in R if not ok]
print('\n%d/%d checks passed' % (len(R) - len(failed), len(R)))
if failed:
    print('FAILED: ' + ', '.join(failed))
    raise SystemExit(1)
