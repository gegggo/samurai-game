#!/usr/bin/env python3
"""Phase 2: Engine-Vertrag (Lebenszyklus, eine Schleife, Pausen-Stapel).

Prueft im headless Chromium: Startpruefung, laufende Hauptschleife, stop/start,
Pausen mit Gruenden, alten SW.paused-Schalter und Dispose ohne Registrierung.
Kein Ersatz fuer einen echten iPhone-/Safari-Test.
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8131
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
        r = pg.evaluate("""async () => {
          const E = SW.Engine, out = {};
          out.boot = E.boot.ok && E.boot.missing.length === 0;
          out.running = E.state === 'running' && E.metrics().running && E.metrics().raf > 0;
          out.systems = E.list().map(s => s.name);
          out.game = !!E.get('game');
          const f0 = E.metrics().frames;
          await new Promise(done => setTimeout(done, 250));
          out.ticks = E.metrics().frames > f0;
          E.pause('a'); E.pause('b');
          out.stack2 = SW.paused && E.pauseReasons().join(',') === 'a,b';
          E.resume('a'); out.stack1 = SW.paused && E.pauseReasons().join(',') === 'b';
          E.resume('b'); out.stack0 = !SW.paused && E.pauseReasons().length === 0;
          SW.paused = true; out.legacyOn = SW.paused && E.pauseReasons().includes('legacy');
          SW.paused = false; out.legacyOff = !SW.paused && E.pauseReasons().length === 0;
          E.pause('keep'); SW.paused = false;
          out.legacyKeepsNamed = SW.paused && E.pauseReasons().join(',') === 'keep';
          E.clearPause(); out.clear = !SW.paused;
          E.stop(); out.stopped = E.state === 'stopped' && E.metrics().raf === 0;
          const f1 = E.metrics().frames;
          await new Promise(done => setTimeout(done, 200));
          out.stoppedNoTicks = E.metrics().frames === f1;
          E.start(); out.started = E.state === 'running' && E.metrics().raf > 0;
          out.disposeUnknown = E.dispose('doesNotExist') === false;
          return out;
        }""")
        pg.wait_for_timeout(300)
        b.close()
        checks = {
            'Startpruefung: alle Pflichtmodule da': r['boot'],
            'eine Schleife laeuft': r['running'],
            'Spielsystem game registriert': r['game'] and 'game' in r['systems'],
            'Schleife zaehlt Bilder': r['ticks'],
            'Pausen-Stapel: zwei Gruende': r['stack2'],
            'Pausen-Stapel: einer bleibt': r['stack1'],
            'Pausen-Stapel: leer = laeuft': r['stack0'],
            'SW.paused=true setzt legacy': r['legacyOn'],
            'SW.paused=false raeumt legacy': r['legacyOff'],
            'SW.paused=false loescht keine benannten Gruende': r['legacyKeepsNamed'],
            'clearPause raeumt alles': r['clear'],
            'stop haelt die Schleife an': r['stopped'] and r['stoppedNoTicks'],
            'start startet die Schleife': r['started'],
            'dispose ohne Modul meldet false': r['disposeUnknown'],
            'keine Laufzeitfehler': not errs,
        }
        for n, ok in checks.items():
            print(('PASS ' if ok else 'FAIL ') + n)
        if not all(checks.values()):
            print(r, errs)
            raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
