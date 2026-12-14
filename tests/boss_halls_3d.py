#!/usr/bin/env python3
"""3D-Pruefung aller elf Bossgebaeude: Mesh, Sichtbarkeit, Boden, Tuer, Betreten, Verlassen."""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8170
OUT = '/tmp/boss_halls_3d'
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = fails = 0


def ok(cond, msg, info=''):
    global checks, fails
    checks += 1
    if not cond:
        fails += 1
        print('FAIL', msg, info)


def finite(v):
    return isinstance(v, (int, float)) and v == v and abs(v) < 1e6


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
        pg.wait_for_timeout(800)

        w = pg.evaluate("""() => {
          const W = SW.World, spots = (SW.Data.spots || []).filter(s => /^(boss|mini_)/.test(s.type));
          const halls = W.S.filter(s => s.bossHall);
          const rows = halls.map(h => {
            const spot = spots.find(s => s.id === h.bossSpot) || {};
            return { id: h.bossSpot, type: spot.type || '', seal: spot.seal || '', x: h.x, y: h.y, w: h.w, h: h.h,
              d0: h.d0, d1: h.d1, btype: h.btype, items: (h.roomItems || []).length,
              inside: spot.x > h.x + .5 && spot.x < h.x + h.w - .5 && spot.y > h.y + .5 && spot.y < h.y + h.h - .5 };
          });
          return { spots: spots.length, halls: rows.length, rows: rows, misses: W.bossHallMisses };
        }""")
        ok(w['spots'] == 11 and w['halls'] == 11, 'elf Daten und elf Hallen', w)
        ok(not w['misses'], 'kein Platzierungs-Fallback', w['misses'])
        ok(all(r['inside'] for r in w['rows']), 'Boss im Grundriss', [r for r in w['rows'] if not r['inside']])
        ok(all(r['btype'] in ('temple_boss', 'monastery_boss') for r in w['rows']), 'gueltiger 3D-Typ', w['rows'])
        ok(all(r['items'] == 0 for r in w['rows']), 'Innenraum leer', [r for r in w['rows'] if r['items']])

        pg.evaluate("""async () => { SW.Visual.set('3d'); try { await SW.View3D.ensure(); } catch (e) {}
          SW.World3D.show(); await new Promise(d => setTimeout(d, 700)); }""")
        ok(pg.evaluate("() => !!(SW.World3D && SW.World3D.ready)") is True, '3D-Welt gestartet')
        pads = pg.evaluate("() => SW.World3D.bossPads()")
        ok(len(pads) == 11, 'elf flache Podeste', len(pads))

        rows = w['rows']
        for hall in rows:
            hid = hall['id']
            pg.evaluate("""(h) => { const p = SW.Player; p.x = h.x + h.w / 2; p.y = h.y + h.h + 3; }""", hall)
            mesh = None
            for _ in range(60):
                st = pg.evaluate("() => SW.World3D.chunkDebug ? SW.World3D.chunkDebug() : {}")
                if st.get('left', 0) == 0:
                    mesh = pg.evaluate("""(id) => {
                      const W = SW.World, s = W.S.find(x => x.bossSpot === id);
                      let m = null, n = 0;
                      SW.World3D.scene().traverse(o => { if (o.userData && o.userData.room === s) { m = o; n++; } });
                      if (!m) return null;
                      const p = m.position, k = m.scale.x;
                      const H = SW.World3D.heightAt;
                      return { n: n, vis: m.visible, parent: !!(m.parent && m.parent.parent), x: p.x, y: p.y, z: p.z, k: k,
                        sx: m.scale.x, sy: m.scale.y, sz: m.scale.z, meta: m.userData.meta,
                        ground: H(s.x + s.w / 2, s.y + s.h / 2), gap: s.d1 - s.d0 + 1,
                        spotX: (SW.Data.spots.find(q => q.id === id) || {}).x, spotY: (SW.Data.spots.find(q => q.id === id) || {}).y };
                    }""", hid)
                    if mesh:
                        break
                pg.wait_for_timeout(250)
            ok(mesh is not None, hid + ': Mesh in der Szene', mesh)
            if not mesh:
                continue
            ok(mesh['n'] == 1 and mesh['vis'] is True, hid + ': Mesh sichtbar', mesh)
            ok(mesh['parent'] is True, hid + ': Mesh im Szenengraph', mesh)
            ok(all(finite(mesh[k]) for k in ('x', 'y', 'z', 'sx', 'sy', 'sz')), hid + ': keine NaN-Transforms', mesh)
            ok(mesh['sx'] > .5 and abs(mesh['sx'] - mesh['sy']) < .001 and abs(mesh['sx'] - mesh['sz']) < .001, hid + ': Massstab gueltig', mesh)
            ok(abs(mesh['y'] + .12 - mesh['ground']) < .25, hid + ': Fuss auf dem Podest', mesh)
            k, meta = mesh['k'], mesh['meta']
            ok(meta and meta['doorW'] and abs(meta['doorW'] * k - mesh['gap']) <= .3, hid + ': Tuerbreite = Kollision', {'gap': mesh['gap'], 'meta': meta})
            expz = hall['y'] + hall['h'] / 2 + max(0, (hall['h'] - meta['d'] * k) / 2)
            ok(abs(mesh['z'] - expz) < .1 and abs(mesh['x'] - (hall['x'] + hall['w'] / 2)) < .1, hid + ': Position und Tuerausrichtung', {'mesh': [mesh['x'], mesh['z']], 'soll': [hall['x'] + hall['w'] / 2, expz]})
            # Foto aus der Ego-Ansicht: die Verfolgerkamera steht am Podestrand
            # sonst unter dem Gebaeude und zeigt nur die Untersicht.
            pg.evaluate("""(id) => {
              const s = SW.World.S.find(x => x.bossSpot === id), p = SW.Player;
              SW.World3D.setCamMode('first');
              p.x = s.x + s.w / 2; p.y = s.y + s.h + 8;
            }""", hid)
            pg.wait_for_timeout(900)
            pg.screenshot(path=os.path.join(OUT, hid + '.png'))
            pg.evaluate("() => SW.World3D.setCamMode('third')")

            walk = pg.evaluate("""(id) => {
              const W = SW.World, s = W.S.find(x => x.bossSpot === id), p = SW.Player;
              p.x = s.x + s.w / 2; p.y = s.y + s.h + 2;
              for (let i = 0; i < 40; i++) p.update(.05, { x: 0, y: -1 });
              W.trackRooms(p.x, p.y);
              const active = W.roomInteriorActive(s, p.x, p.y), entered = !!s.entered;
              for (let i = 0; i < 50; i++) p.update(.05, { x: 0, y: 1 });
              W.trackRooms(p.x, p.y);
              return { active: active, entered: entered, outside: !s.entered };
            }""", hid)
            ok(walk['active'] and walk['entered'] and walk['outside'], hid + ': betreten und verlassen', walk)

        # Beide Kameras: Innenraum in der Ego-Ansicht oeffnen, dann zurueck.
        first = pg.evaluate("""async () => {
          const s = SW.World.S.find(x => x.bossSpot === 'e_boss'), p = SW.Player;
          SW.World3D.setCamMode('first');
          p.x = s.x + s.w / 2; p.y = s.y + 1.5;
          SW.World.trackRooms(p.x, p.y);
          await new Promise(d => setTimeout(d, 400));
          const cam = SW.World3D.camDebug();
          const active = SW.World.roomInteriorActive(s, p.x, p.y);
          SW.World3D.setCamMode('third');
          return { mode: cam.mode, visible: cam.playerVisible, active: active };
        }""")
        ok(first['mode'] == 'first' and first['visible'] is False and first['active'], 'Ego-Kamera im Innenraum', first)
        pg.evaluate("""() => {
          const s = SW.World.S.find(x => x.bossSpot === 'e_boss'), p = SW.Player;
          SW.World3D.setCamMode('first');
          p.x = s.x + s.w / 2; p.y = s.y + s.h + 4;
        }""")
        pg.wait_for_timeout(700)
        pg.screenshot(path=os.path.join(OUT, '_entrance_first.png'))
        pg.evaluate("() => SW.World3D.setCamMode('third')")
        ok(not errs, 'keine Laufzeitfehler', errs[:3])
        b.close()
finally:
    srv.terminate(); srv.wait()
print(f'{checks - fails}/{checks} checks passed; Screenshots: {OUT}')
if fails:
    sys.exit(1)
