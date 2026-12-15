#!/usr/bin/env python3
"""Dungeon-Eingang ausserhalb des Dorfes: Ort, Umgebung, Kollision, 2D/3D (0.99.55)."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

srv = subprocess.Popen([sys.executable, "-m", "http.server", "8135"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        pg = b.new_page(viewport={"width": 852, "height": 393})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8135/index.html", wait_until="networkidle", timeout=90000)
        pg.wait_for_timeout(900)
        pg.get_by_text("New game").click()
        pg.wait_for_timeout(500)
        pg.evaluate("SW.Dialog.has = () => false")
        r = pg.evaluate("""async () => {
          const W = SW.World, g = W.dungeonGate, c = W.CEN[0];
          const gate = W.S.find(s => s.type === 'dungeon_gate');
          const ruin = W.S.find(s => s.type === 'ruinhouse' && Math.hypot(s.x + s.w/2 - g.x, s.y + s.h/2 - g.y) < 20);
          const env = W.S.filter(s => Math.hypot(s.x + s.w/2 - g.x, s.y + s.h/2 - g.y) < 20).map(s => s.type);
          const nearHouse = W.S.filter(s => (s.type === 'house' || s.type === 'hall') && Math.hypot(s.x + s.w/2 - g.x, s.y + s.h/2 - g.y) < 12).length;
          const out = {
            gate: g, gateStruct: !!gate, ruin: !!ruin, env,
            distVillage: Math.hypot(g.x - c[0], g.y - c[1]),
            terrain: W.terrain(Math.floor(g.x), Math.floor(g.y)),
            solidGate: W.solidAt(g.x, g.y), solidApproach: W.solidAt(g.x, g.y + 1.2),
            road: W.roadDist ? W.roadDist(g.x, g.y) : 99,
            nearHouse, poi: (W.POI || []).some(p => p.id === 'dungeongate'),
            gateWalkable: !W.solidAt(g.x, g.y) && !W.solidAt(g.x, g.y + 1.2),
            pixel: !!(SW.Visual && SW.Visual.isPixel()),
            lite: !!(SW.Visual && SW.Visual.isLite)
          };
          // 3D-Modell fuer den Bogen vorhanden und Weltaufbau ohne Fehler
          try { await SW.View3D.ensure(); SW.Visual.set('3d'); await new Promise(r => setTimeout(r, 900)); } catch (e) { out.threeErr = String(e); }
          out.hasGateModel = !!(SW.Models && SW.Models.has && SW.Models.has('gate_arch'));
          out.threeActive = !!(SW.World3D && SW.World3D.active && SW.World3D.active());
          return out;
        }""")
        b.close()
        checks = {
            "Eingang liegt ausserhalb des Dorfes": r.get("distVillage", 0) >= 20,
            "Eingang steht auf Land, nicht auf einer Strasse": r.get("terrain") not in (4, 5, 14, 18) and r.get("road", 0) >= 8,
            "kein Haus direkt am Eingang": r.get("nearHouse") == 0,
            "eigener Tor-Bau und verfallenes Heiligtum vorhanden": r.get("gateStruct") and r.get("ruin"),
            "Umgebung mit Torii/Ruine/Laternen": all(k in r.get("env", []) for k in ("dungeon_gate", "ruinhouse", "toriipost", "lintel", "pillar")),
            "Eingang und Vorplatz begehbar": r.get("gateWalkable") is True,
            "Kartenmarker vorhanden": r.get("poi") is True,
            "3D-Bogenmodell vorhanden und 3D aktiv": r.get("hasGateModel") is True and r.get("threeActive") is True and "threeErr" not in r,
            "keine Laufzeitfehler": not errs,
        }
        for n, ok in checks.items(): print(("PASS " if ok else "FAIL ") + n)
        if errs: print("Runtime errors:", errs)
        if not all(checks.values()): print("Details:", r); raise SystemExit(1)
finally:
    srv.terminate(); srv.wait()
