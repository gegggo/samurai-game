#!/usr/bin/env python3
"""Begehbarer Dungeon-Komplex: Raeume, Tueren, Schluessel, Raetsel, Gegner, Boss, Speichern (0.99.56)."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

srv = subprocess.Popen([sys.executable, "-m", "http.server", "8136"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        pg = b.new_page(viewport={"width": 852, "height": 393})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8136/index.html", wait_until="networkidle", timeout=90000)
        pg.wait_for_timeout(900)
        pg.get_by_text("New game").click()
        pg.wait_for_timeout(700)
        pg.evaluate("SW.Dialog.has = () => false")

        r = pg.evaluate("""() => {
          const W = SW.DungeonWorld, out = {};
          out.loaded = !!W && !!SW.Dungeons;
          out.enter = W.enter('sunken_shrine');
          // Die Hauptschleife pausieren, damit die Testschritte deterministisch sind.
          if (SW.Engine && SW.Engine.pause) SW.Engine.pause('dungeon-test');
          let s = W.state();
          out.startRoom = s.room;
          out.layout = s.layout;
          out.theme = s.theme;
          out.links = s.links;
          // Echte Tuer: vom Eingang nach Osten laufen.
          W.debug.setPos(6.4, 2.5);
          W.debug.update(.1, { x: 1, y: 0 });
          s = W.state();
          out.doorRoom = s.room;
          out.doorName = s.roomName;
          out.plates = s.props.filter(p => p.kind === 'plate').map(p => ({ i: p.i, x: p.x, y: p.y }));
          // Raetsel in der Welt: Platten in der dokumentierten Reihenfolge betreten.
          const order = (SW.Dungeons.currentPuzzle() || {}).order || [];
          out.order = order;
          for (const i of order) {
            const q = s.props.find(p => p.kind === 'plate' && p.i === i);
            if (!q) continue;
            W.debug.setPos(q.x, q.y); W.debug.update(.05, { x: 0, y: 0 });
            W.debug.setPos(2, 2); W.debug.update(.05, { x: 0, y: 0 });
          }
          s = W.state();
          out.puzzleCleared = s.cleared;
          // Kampfraum: Gegner sind wirklich da und werden im Raum besiegt.
          W.debug.gotoRoom(2);
          s = W.state();
          out.enemies = s.enemies.length;
          for (let k = 0; k < 60 && W.state().enemies.length; k++) { W.debug.attack(); W.debug.update(.4, { x: 0, y: 0 }); }
          s = W.state();
          out.combatCleared = s.cleared;
          out.enemiesLeft = s.enemies.length;
          // Zweites Raetsel (Spiegel) ueber die echte Weltmechanik drehen.
          W.debug.gotoRoom(3);
          s = W.state();
          const mirrors = s.props.filter(p => p.kind === 'mirror');
          out.mirrors = mirrors.length;
          // Jeden Spiegel einzeln bis zu seinem Zielwinkel drehen.
          for (let i = 0; i < mirrors.length; i++) {
            for (let t = 0; t < 4; t++) {
              const cp = SW.Dungeons.currentPuzzle();
              const mm = cp && cp.mirrors && cp.mirrors[i];
              if (!mm || mm.angle === mm.target) break;
              const m = mirrors[i];
              W.debug.setPos(m.x + .52, m.y); W.debug.update(.05, { x: 0, y: 0 });
              W.debug.setPos(2, 2); W.debug.update(.05, { x: 0, y: 0 });
            }
          }
          s = W.state();
          out.mirrorCleared = s.cleared;
          // Geheimraum: Schluessel liegt am Sockel.
          W.debug.gotoRoom(4);
          s = W.state();
          const ped = s.props.find(p => p.kind === 'secret');
          out.pedestal = !!ped;
          if (ped) { W.debug.setPos(ped.x, ped.y + .6); W.debug.attack(); }
          s = W.state();
          out.keys = s.keys;
          out.secretCleared = s.cleared;
          // Boss-Tuer ist vor dem Schluessel verschlossen, danach offen.
          W.debug.gotoRoom(3);
          out.bossDoor = W.debug.door('east');
          W.debug.setPos(6.4, 3.5); W.debug.update(.1, { x: 1, y: 0 });
          s = W.state();
          out.bossRoom = s.room;
          out.boss = s.boss;
          out.unlocked = s.unlocked;
          // Boss im Raum besiegen.
          for (let k = 0; k < 400 && W.state().boss; k++) { W.debug.attack(); W.debug.update(.4, { x: 0, y: 0 }); }
          s = W.state();
          out.bossCleared = s.cleared;
          out.bossGone = !s.boss;
          out.exit = !!s.props.find(p => p.kind === 'exit');
          // Speichern/Laden: Zwischenstand bleibt erhalten.
          SW.Save.save();
          out.saved = !!localStorage.getItem('sw_progress_v1');
          return out;
        }""")
        pg.wait_for_timeout(300)
        pg.reload(wait_until="networkidle")
        pg.wait_for_timeout(1000)
        r2 = pg.evaluate("""() => {
          const W = SW.DungeonWorld, s = W.state();
          return { active: W.active(), room: s.room, roomName: s.roomName, bossCleared: s.cleared,
            keys: s.keys, dactive: SW.Dungeons.active, done: SW.Dungeons.list().find(d => d.id === 'sunken_shrine') };
        }""")
        # Lite und Pixel zeichnen ohne Laufzeitfehler.
        pg.evaluate("SW.Visual.set('lite')")
        pg.wait_for_timeout(350)
        lite = pg.evaluate("({pixel: SW.Visual.isPixel(), active: SW.DungeonWorld.active()})")
        pg.evaluate("SW.Visual.set('pixel')")
        pg.wait_for_timeout(350)
        pixel = pg.evaluate("({pixel: SW.Visual.isPixel(), active: SW.DungeonWorld.active()})")
        b.close()

        checks = {
            "Modul und Dungeon-Daten geladen": r.get("loaded") is True and r.get("enter") is True,
            "Start im Eingangsraum": r.get("startRoom") == 0,
            "Raumgraph mit Haupt- und Nebenraum": bool(r.get("layout")) and len(r.get("layout", {}).get("main", [])) >= 4 and len(r.get("layout", {}).get("side", [])) >= 1,
            "Regionaler Name (Sun Coast)": r.get("theme") == "Sun Coast",
            "Echte Tuer fuehrt in den naechsten Raum": r.get("doorRoom") == 1 and r.get("doorName") == "Tide Plates",
            "Raetselplatten liegen im Raum": len(r.get("plates", [])) >= 3,
            "Plattenraetsel in der Welt geloest": r.get("puzzleCleared") is True,
            "Gegner stehen im Kampfraum": r.get("enemies", 0) >= 2,
            "Kampfraum durch echte Angriffe geschafft": r.get("combatCleared") is True and r.get("enemiesLeft") == 0,
            "Spiegelraetsel in der Welt geloest": r.get("mirrors", 0) >= 2 and r.get("mirrorCleared") is True,
            "Geheimraum mit Sockel und Schluessel": r.get("pedestal") is True and r.get("keys", 0) >= 1 and r.get("secretCleared") is True,
            "Boss-Tuer ist verschlossen": bool(r.get("bossDoor")) and r.get("bossDoor", {}).get("locked") is True,
            "Schluessel oeffnet die Boss-Tuer": r.get("bossRoom") == 5 and r.get("unlocked", {}).get("boss") is True,
            "Boss erscheint als eigener Arenagegner": bool(r.get("boss")),
            "Boss besiegt und Ausgang offen": r.get("bossCleared") is True and r.get("bossGone") is True and r.get("exit") is True,
            "Spielstand gespeichert": r.get("saved") is True,
            "Nach Laden im Bossraum, Fortschritt erhalten": r2.get("active") is True and r2.get("room") == 5 and r2.get("bossCleared") is True and r2.get("dactive") is True,
            "Lite-Modus aktiv ohne Dungeon-Abbruch": lite.get("pixel") is False and lite.get("active") is True,
            "Pixel-Modus aktiv ohne Dungeon-Abbruch": pixel.get("pixel") is True and pixel.get("active") is True,
            "keine Laufzeitfehler": not errs,
        }
        for n, ok in checks.items():
            print(("PASS " if ok else "FAIL ") + n)
        if errs:
            print("Runtime errors:", errs)
        if not all(checks.values()):
            print("Details:", r)
            print("Nach Laden:", r2)
            raise SystemExit(1)
finally:
    srv.terminate()
    srv.wait()
