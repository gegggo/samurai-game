#!/usr/bin/env python3
"""Phase 3/4: Fassaden, Szenen, Qualitaet, Performance und ECS-Grundlage.

Prueft im headless Chromium, dass die neuen Schnittstellen vorhanden sind und die
vorhandenen Systeme nur weiterreichen. Kein Geraetetest.
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8134
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
        pg.wait_for_timeout(700)
        r = pg.evaluate("""() => {
          const P = SW.Player, out = {};
          out.mods = ['Quality','Scenes','WorldQuery','Physics','Renderer','InputMap','Assets','AudioBus','Animation','Perf','ECS']
            .every(k => !!SW[k]);
          out.quality = SW.Quality.profile();
          out.scene = SW.Scenes.current().name;
          let changed = 0;
          const off = SW.Scenes.onChange(() => changed++);
          SW.Scenes.set('test'); const testScene = SW.Scenes.is('test');
          SW.Scenes.set('world'); SW.Scenes.offChange(off);
          out.scenes = testScene && changed >= 2 && SW.Scenes.is('world');
          out.renderer = SW.Renderer.stats();
          out.rendererOk = out.renderer.mode === 'pixel' && out.renderer.tile > 0 && out.renderer.quality === SW.Quality.tier;
          out.querySolid = SW.WorldQuery.solidAt(P.x, P.y) === SW.World.solidAt(P.x, P.y);
          out.queryRegion = SW.WorldQuery.regionAt(P.x, P.y) === SW.World.regionAt(P.x, P.y);
          out.query2D = !SW.WorldQuery.active3D() && SW.WorldQuery.heightAt(P.x, P.y) === 0;
          out.physics = SW.Physics.solidAt(P.x, P.y) === SW.World.solidAt(P.x, P.y) && !!SW.Physics.debug();
          out.input = SW.InputMap.keys('up').length === 2 && SW.InputMap.vec() === SW.Input.vec &&
            SW.InputMap.actions().indexOf('jump') >= 0;
          const as = SW.Assets.stats();
          out.assets = ['models','textures','materials','errors'].every(k => Number.isFinite(as[k]));
          const au = SW.AudioBus.stats();
          out.audio = typeof au.volume === 'number' && typeof au.sfx === 'boolean' && typeof au.mood === 'string';
          SW.Animation.add('qa', { duration: 999, loop: false });
          out.anim = SW.Animation.play('qa') && SW.Animation.update(.1) && SW.Animation.current().name === 'qa';
          SW.Animation.stop();
          const e1 = SW.ECS.create({ pos: { x: 1, y: 2 }, vel: { x: 3, y: 4 } });
          const e2 = SW.ECS.create({ pos: { x: 0, y: 0 } });
          const found = SW.ECS.query('pos', 'vel');
          SW.ECS.system('move', (dt) => {
            SW.ECS.query('pos', 'vel').forEach(id => {
              const pos = SW.ECS.get(id, 'pos'), vel = SW.ECS.get(id, 'vel');
              pos.x += vel.x * dt; pos.y += vel.y * dt;
            });
          });
          SW.ECS.update(.5, 0);
          const moved = SW.ECS.get(e1, 'pos').x === 2.5;
          SW.ECS.destroy(e1);
          out.ecs = found.length === 1 && found[0] === e1 && moved && !SW.ECS.has(e1, 'pos') && SW.ECS.query('pos').length === 1;
          SW.ECS.destroy(e2);
          SW.Perf.reset();
          const pf = SW.Perf.frame(.016, out.renderer);
          const h = SW.Engine.health();
          out.perf = pf.fps > 0 && !!pf.quality && h.scene.name === 'world' && !!h.quality && !!h.perf && !!h.assets && !!h.physics && !!h.audio && !!h.ecs;
          out.systems = SW.Engine.list().map(s => s.name);
          return out;
        }""")
        pg.wait_for_timeout(200)
        b.close()
        checks = {
            'alle Fassaden geladen': r['mods'],
            'Qualitaet: Stufe, DPR, Budget': r['quality']['tier'] in ('low','mid','high') and r['quality']['dprCap'] > 0 and r['quality']['budget']['draw'] > 0,
            'Szene: Titel -> Welt und Listener': r['scene'] == 'world' and r['scenes'],
            'Renderer: Modus, Kachel, Qualitaet': r['rendererOk'],
            'WorldQuery: 2D-Kollision und Region': r['querySolid'] and r['queryRegion'] and r['query2D'],
            'Physics: Kollision und Debug': r['physics'],
            'InputMap: Aktionen und Vektor': r['input'],
            'Assets: Statistik': r['assets'],
            'AudioBus: Statistik': r['audio'],
            'Animation: Clip starten und ticken': r['anim'],
            'ECS: Entity, Query, System, Destroy': r['ecs'],
            'Perf und Engine.health': r['perf'],
            'Animation als System registriert': 'animation' in r['systems'],
            'keine Laufzeitfehler': not errs,
        }
        for n, ok in checks.items():
            print(('PASS ' if ok else 'FAIL ') + n)
        if not all(checks.values()):
            print(r, errs)
            raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
