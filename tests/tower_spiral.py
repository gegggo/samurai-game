#!/usr/bin/env python3
"""Echte Wendeltreppe in den Pagoden: Aufstieg, Abstieg, Kollision, Sprung, Decke (0.99.54)."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

srv = subprocess.Popen([sys.executable, "-m", "http.server", "8133"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        pg = b.new_page(viewport={"width": 852, "height": 393})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8133/index.html", wait_until="networkidle", timeout=90000)
        pg.wait_for_timeout(900)
        pg.get_by_text("New game").click()
        pg.wait_for_timeout(600)
        pg.evaluate("SW.Dialog.has = () => false")
        r = pg.evaluate("""async () => {
          try { await SW.View3D.ensure(); } catch (e) { return { ensureError: String(e) }; }
          SW.Visual.set('3d');
          await new Promise(r => setTimeout(r, 1200));
          SW.Towers.ensure();
          const Tw = SW.Towers, P = SW.Player, TAU = Math.PI * 2;
          if (!Tw.list.length) return { noTowers: true, mode: SW.Visual.mode ? SW.Visual.mode() : null };
          const t = Tw.list.find(q => q.style === 'japan') || Tw.list[0];
          const L = Tw.stairLayout(t);
          const c = Math.cos(t.yaw), s = Math.sin(t.yaw);
          const world = (lx, lz) => ({ x: t.x + lx * c + lz * s, y: t.y - lx * s + lz * c });
          const rMid = (L.core + L.stairR) / 2;
          const old = { x: P.x, y: P.y, z: P.z };
          const out = { tower: t.id, stories: L.stories, floorY: L.floorY, platformY: L.platformY };
          // Boden am Eingang (aussen am Tuerkanal) und erster Boden innen
          let w = world(0, L.stairR + .25);
          P.x = w.x; P.y = w.y; P.z = L.floorY;
          out.entryFloor = Tw.groundAt(w.x, w.y);
          out.doorOpen = !Tw.wallHit(w.x, w.y, L.floorY + .8);
          // Aussenwand seitlich blockiert, Kern blockiert, Gelaender blockiert
          w = world(L.r0 - .05, 0);
          out.sideWall = Tw.wallHit(w.x, w.y, L.floorY + .8);
          w = world(L.core * .4, 0);
          out.coreBlocked = Tw.wallHit(w.x, w.y, L.floorY + .8);
          w = world(Math.sin(Math.PI / 2) * (L.stairR + .015), Math.cos(Math.PI / 2) * (L.stairR + .015));
          out.railBlocked = Tw.wallHit(w.x, w.y, L.floorY + .8);
          // Decke zwischen Etagen ausserhalb der Oeffnung blockiert, in der Oeffnung frei
          w = world(L.stairR + .5, 0);
          out.slabBlocked = Tw.wallHit(w.x, w.y, L.floorY + L.storyH);
          w = world(rMid, 0);
          out.stairShaftOpen = !Tw.wallHit(w.x, w.y, L.floorY + L.storyH - .05);
          // Aufstieg ueber alle Etagen (360 Grad je Etage)
          let z = L.floorY, upBad = 0, upMaxErr = 0, upSteps = 0;
          for (let k = 0; k < L.stories; k++) for (let j = 1; j <= 72; j++) {
            const a = j / 72 * TAU, lx = Math.sin(a) * rMid, lz = Math.cos(a) * rMid;
            w = world(lx, lz); P.x = w.x; P.y = w.y; P.z = z;
            const want = L.floorY + k * L.storyH + a / TAU * L.storyH;
            const got = Tw.groundAt(w.x, w.y);
            if (got == null) { upBad++; continue; }
            const err = Math.abs(got - want);
            if (err > upMaxErr) upMaxErr = err;
            if (err > .02) upBad++;
            if (Tw.wallHit(w.x, w.y, got + .8)) upBad++;
            // Sprung: Kniehoehe steigt, Treppenschacht bleibt frei, Decke ausserhalb sperrt
            if (Tw.wallHit(w.x, w.y, got + .8 + 1.3) && a > .8 && a < TAU - .8) upBad++;
            z = got; upSteps++;
          }
          out.upBad = upBad; out.upMaxErr = upMaxErr; out.upSteps = upSteps; out.topZ = z;
          // Auf Plattform laufen (Landebereich +z, dann nach aussen)
          w = world(0, rMid); P.x = w.x; P.y = w.y; P.z = L.platformY;
          out.platformLanding = Tw.groundAt(w.x, w.y);
          w = world(0, Math.min(L.topR - .1, rMid + .7)); P.x = w.x; P.y = w.y; P.z = L.platformY;
          out.platformEdge = Tw.groundAt(w.x, w.y);
          out.platformRail = Tw.wallHit(world(L.topR - .02, 0).x, world(L.topR - .02, 0).y, L.platformY + .8);
          // Abstieg rueckwaerts ueber alle Etagen
          z = L.platformY; let dnBad = 0, dnSteps = 0; const dnFails = [];
          for (let k = L.stories - 1; k >= 0; k--) for (let j = 72; j >= 0; j--) {
            const a = j / 72 * TAU, lx = Math.sin(a) * rMid, lz = Math.cos(a) * rMid;
            w = world(lx, lz); P.x = w.x; P.y = w.y; P.z = z;
            const want = L.floorY + k * L.storyH + a / TAU * L.storyH;
            const got = Tw.groundAt(w.x, w.y);
            // Auf der obersten Etage liegt im Landebereich die Plattformbruecke auf
            // demselben Niveau; dort ist die Plattform der richtige Boden.
            const landingPlateau = k === L.stories - 1 && a > TAU - .56 && got != null && Math.abs(got - L.platformY) < .02;
            if (got == null || (!landingPlateau && Math.abs(got - want) > .02)) { dnBad++; if (dnFails.length < 8) dnFails.push({ k, j, want, got, z }); }
            if (got != null) { if (Tw.wallHit(w.x, w.y, got + .8)) dnBad++; z = got; }
            dnSteps++;
          }
          out.dnBad = dnBad; out.dnSteps = dnSteps; out.bottomZ = z; out.dnFails = dnFails;
          // Zurueck auf Erdgeschossboden
          w = world(0, L.stairR + .35); P.x = w.x; P.y = w.y; P.z = z;
          out.exitFloor = Tw.groundAt(w.x, w.y);
          // Sichtbare Wendelgeometrie gebaut
          try { const grp = Tw.build(window.THREE, SW.World3D.heightAt || (() => 0)); out.built = !!(grp && grp.children && grp.children.length); } catch (e) { out.buildErr = String(e); }
          P.x = old.x; P.y = old.y; P.z = old.z;
          return out;
        }""")
        b.close()
        ok = not errs and "ensureError" not in r and "buildErr" not in r
        checks = {
            "3D und Turm geladen": ok,
            "Eingangsboden vorhanden und Tuer offen": r.get("entryFloor") is not None and abs(r.get("entryFloor", 0) - r.get("floorY", 0)) < .02 and r.get("doorOpen") is True,
            "Aussenwand, Kern und Treppengelaender blockieren": r.get("sideWall") and r.get("coreBlocked") and r.get("railBlocked"),
            "Etagendecke ausserhalb der Oeffnung sperrt, Treppenschacht offen": r.get("slabBlocked") and r.get("stairShaftOpen"),
            "Aufstieg ueber alle Etagen stetig und kollisionsfrei": r.get("upBad") == 0 and r.get("upMaxErr", 9) <= .02 and r.get("upSteps", 0) >= 5 * 72,
            "Plattform im Landebereich erreichbar, Gelaender schuetzt": r.get("platformLanding") is not None and abs(r.get("platformLanding", 0) - r.get("platformY", 0)) < .02 and abs(r.get("platformEdge", 0) - r.get("platformY", 0)) < .02 and r.get("platformRail") is True,
            "Abstieg rueckwaerts bis zum Erdgeschoss": r.get("dnBad") == 0 and r.get("bottomZ") is not None and abs(r.get("bottomZ", 0) - r.get("floorY", 0)) < .03,
            "Ausgang auf Erdgeschoss wieder erreichbar": r.get("exitFloor") is not None and abs(r.get("exitFloor", 0) - r.get("floorY", 0)) < .02,
            "Sichtbare Wendeltreppe gebaut": r.get("built") is True,
            "keine Laufzeitfehler": not errs,
        }
        for n, v in checks.items(): print(("PASS " if v else "FAIL ") + n)
        if errs: print("Runtime errors:", errs)
        if not all(checks.values()): print("Details:", r); raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
