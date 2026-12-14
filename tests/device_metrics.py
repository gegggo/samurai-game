#!/usr/bin/env python3
"""PR 1: Messmodus fuer echte Geraete.

Prueft den zentralen Snapshot, echte Frame-Zeiten (nicht das 1/30-Limit),
klare n/a-Werte, Ladezeiten, Touch-Proxy, 2D/3D-Werte, sichtbare Box und
den JSON-Export. Headless Chromium, 852x393, Cloud-VM. Kein Geraetetest.
"""
import json
import re
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

VER = re.search(r"version:\s*'([^']+)'", open('js/config.js', encoding='utf-8').read()).group(1)
PORT = 8141
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        ctx = b.new_context(viewport={'width': 852, 'height': 393}, accept_downloads=True)
        pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html?metrics=1' % PORT, timeout=90000)
        pg.wait_for_timeout(1600)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(5200)

        r = pg.evaluate("""() => {
          const s = SW.Perf.snapshot();
          return {
            version: SW.version, perf: SW.Perf.version, visible: SW.Perf.visible(),
            box: !!document.getElementById('perf3d'), button: !!document.getElementById('perf-export'),
            text: SW.Perf.text(), sw: s.sw, schema: s.v,
            fps: s.fps, frames: s.frames, frameMs: s.frameMs, worst: s.worstMs,
            p95: s.p95Ms, long: s.longFrames, stalls: s.stalls,
            heap: s.heap, heapNull: SW.Perf.heapInfo(null),
            render: s.render, chunks: s.chunks, quality: s.quality,
            load: s.load, touch: s.touch, json: SW.Perf.exportJSON()
          };
        }""")

        # Ein absichtlich langer Block muss groesser als der 1/30-Deckel erscheinen.
        pg.evaluate("() => { const t = performance.now(); while (performance.now() - t < 140) {} }")
        pg.wait_for_timeout(1200)
        after = pg.evaluate("""() => {
          const s = SW.Perf.snapshot();
          return { worst: s.worstMs, long: s.longFrames, frameMs: s.frameMs, p95: s.p95Ms };
        }""")

        # Die eigene Anzeige darf nicht als Spielbild zaehlen: eine kuenstlich
        # teure Box (140 ms) wird vom naechsten Intervall abgezogen.
        self = pg.evaluate("""() => {
          const P = SW.Perf;
          P.reset();
          P.show();
          const sleep = ms => { const t = performance.now(); while (performance.now() - t < ms) {} };
          P.frame(0.016);
          sleep(20);
          P.frame(0.016);
          const before = P.worstMs;
          const orig = P.snapshot;
          P._boxAt = 0;
          P.snapshot = function () { sleep(140); return orig.call(P); };
          try {
            P.frame(0.016);
            P.snapshot = orig;
            sleep(30);
            P.frame(0.016);
            return { before: before, worst: P.worstMs };
          } finally { P.snapshot = orig; }
        }""")

        # Touch: Pointer-Ereignis bis zum naechsten Spielschritt.
        pg.mouse.click(430, 300)
        pg.wait_for_timeout(500)
        touch = pg.evaluate("() => SW.Perf.snapshot().touch")

        # 3D: dieselbe Messung muss Draw-Calls, Chunks und die 3D-Stufe liefern.
        r3 = pg.evaluate("""async () => {
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); } catch (e) { return { err: String(e) }; }
          SW.World3D.show();
          for (let i = 0; i < 50; i++) {
            const ri = SW.World3D.renderInfo();
            if (ri && ri.draw > 0) break;
            await new Promise(res => setTimeout(res, 200));
          }
          const s = SW.Perf.snapshot();
          return { mode: SW.Visual.mode, draw: s.render.draw, tri: s.render.tri,
                   chunks: s.chunks, three: s.quality.three, text: SW.Perf.text(),
                   load: s.load.three };
        }""")
        pg.wait_for_timeout(300)

        # Der Ladebildschirm erscheint beim 3D-Wechsel erneut. Die erste
        # Ladezeit und world.afterLoaderMs duerfen sich dadurch nicht aendern.
        reload = pg.evaluate("""() => {
          const s1 = SW.Perf.snapshot().load;
          SW.Perf.mark('loader:start');
          SW.Perf.mark('loader:ready');
          SW.Perf.mark('loader:hidden');
          const s2 = SW.Perf.snapshot().load;
          return { before: s1.world.afterLoaderMs, after: s2.world.afterLoaderMs,
                   durBefore: s1.loader.durationMs, durAfter: s2.loader.durationMs };
        }""")

        # Export ueber den Knopf in der Box.
        with pg.expect_download(timeout=8000) as info:
            pg.locator('#perf-export').click()
        dl = info.value
        path = dl.path()
        exported = json.load(open(path, encoding='utf-8')) if path else {}

        b.close()

        heap_ok = ((r['heap'].get('available') is True and isinstance(r['heap'].get('usedMB'), (int, float)))
                   or (r['heap'].get('available') is False and bool(r['heap'].get('reason'))))
        checks = {
            'Version und Schema %s / 0.2.0' % VER: r['version'] == VER and r['perf'] == '0.2.0' and r['sw'] == 'metrics' and r['schema'] == 1,
            'Box und JSON-Knopf sichtbar': r['visible'] and r['box'] and r['button'] and 'FPS' in r['text'] and 'heap' in r['text'],
            'FPS, Bildzeit und echte Spitze': r['fps'] >= 0 and r['frames'] > 0 and r['frameMs'] > 0 and r['worst'] > 0 and r['p95'] >= 0,
            'Messbox zaehlt ihre Anzeige nicht als Spielbild': self['worst'] < 100,
            'Langer Block erscheint nicht als 33 ms': after['worst'] >= 100 and after['long'] > 0,
            'Heap echt oder klar nicht verfuegbar': heap_ok and r['heapNull']['available'] is False and bool(r['heapNull'].get('reason')),
            '2D: Draw/Tri und Chunks als n/a mit Grund': r['render']['draw'] is None and bool(r['render']['reason']) and r['chunks']['available'] is False and bool(r['chunks']['reason']),
            'Qualitaet, Ladezeiten und Navigation': r['quality']['tier'] in ('low', 'mid', 'high') and r['load']['firstFrameMs'] and r['load']['loader']['durationMs'] is not None and r['load']['three']['available'] is False and bool(r['load']['three']['reason']),
            'Touch-Messung liefert Probe': touch['samples'] > 0 and touch['avgMs'] >= 0 and 'event to next game step' in touch['note'],
            '3D liefert Draw/Tri, Chunks und Qualitaet': 'err' not in r3 and r3['mode'] == '3d' and r3['draw'] > 0 and r3['tri'] > 0 and r3['chunks']['available'] and r3['three']['available'] and r3['three']['dpr'] > 0,
            '3D-Ladezeit ist messbar': r3['load']['available'] and r3['load']['durationMs'] is not None,
            'Zweiter Ladevorgang aendert die erste Ladezeit nicht': reload['before'] is not None and reload['after'] == reload['before'] and reload['after'] >= 0 and reload['durAfter'] == reload['durBefore'],
            'JSON-Export ist gueltig und vollstaendig': exported.get('sw') == 'metrics' and exported.get('v') == 1 and exported.get('version') == VER and 'fps' in exported and 'load' in exported and 'touch' in exported,
            'keine Laufzeitfehler': not errs,
        }
        for n, ok in checks.items():
            print(('PASS ' if ok else 'FAIL ') + n)
        if not all(checks.values()):
            print(json.dumps({'2d': r, 'after': after, 'touch': touch, '3d': r3, 'reload': reload, 'export': exported}, ensure_ascii=False)[:3000])
            print('errors:', errs[:5])
            raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
