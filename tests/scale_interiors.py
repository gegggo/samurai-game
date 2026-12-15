#!/usr/bin/env python3
"""Groessenverhaeltnisse, Modellskalierung, Kollisionen und Innenraum-Pruefung (0.99.53)."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen([sys.executable, "-m", "http.server", "8131"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8131/index.html", wait_until="networkidle")
        page.wait_for_timeout(500)
        page.get_by_text("New game").click()
        page.wait_for_timeout(400)
        r = page.evaluate("""async () => {
          if (SW.View3D && SW.View3D.ensure) { try { await SW.View3D.ensure(); } catch (e) { /* Modellpruefung unten meldet Fehler */ } }
          const S = SW.SCALE, M = SW.Models, W = SW.World, R = SW.Render;
          const heights = ['house_a','house_b','hall_big','temple_hall','pagoda_tower','warehouse','gate_arch','watchtower_small'];
          const hs = {}; heights.forEach(k => hs[k] = M.buildingHeight(k));
          const expected = ['pine','broad','sakura','bamboo'];
          const trees = {}; expected.forEach(k => trees[k] = M.treeHeight(k));
          const player = M.figure('player').scale.x;
          const npc = M.figure('npc').scale.x;
          const oni = M.figure('oni').scale.x;
          const warden = M.figure('warden').scale.x;
          const wolf = M.figure('wolf').scale.x;
          const tables = ['table','bench','cabinet','crate','barrel','pot','lantern','altar','bed'];
          const fh = {}; tables.forEach(k => fh[k] = S.furniture[k]);
          const b2d = {}; ['house','hall','shrine','hut','tower','cave'].forEach(k => b2d[k] = R.building2dTiles(k));
          const audit = W.interiorAudit();
          const rooms = W.S.filter(s => s.door && Array.isArray(s.roomItems));
          const margin = S.interior.wallMargin, lane = S.interior.doorLane;
          let furnitureInside = true, doorClear = true;
          for (const s of rooms) for (const it of s.roomItems) {
            if (['rug','runner','painting','scroll','window'].includes(it.kind)) continue;
            if (it.x < margin - .001 || it.y < margin - .001 || it.x + it.w > s.w - margin + .001 || it.y + it.h > s.h - margin + .001) furnitureInside = false;
            if (it.solid) {
              const x0 = (s.d0 == null ? s.w/2-.5 : s.d0) - .35, x1 = (s.d1 == null ? s.w/2 : s.d1+1) + .35;
              if (it.x + it.w > x0 && it.x < x1 && it.y + it.h > s.h - lane) doorClear = false;
            }
          }
          return { S, hs, trees, player, npc, oni, warden, wolf, fh, b2d, audit, roomCount: rooms.length,
                   furnitureInside, doorClear, glb: SW.GLB3D ? SW.GLB3D.version : null,
                   hasAudit: typeof W.interiorAudit === 'function',
                   collisionBody: !!W.roomBody, gate: W.dungeonGate };
        }""")
        browser.close()
        checks = {
            "zentrale Referenz vorhanden": r["S"]["ref"]["player"] == 1 and r["S"]["charU"] == 1.5 and r["S"]["charTiles"] == 1.3,
            "Gebaeudehoehen zentral und gross genug": all(v >= 5.0 for k, v in r["hs"].items() if k not in ("warehouse",))
                and r["hs"]["temple_hall"] > r["hs"]["hall_big"] > r["hs"]["house_b"] > r["hs"]["house_a"],
            "Pagode imposanter als Tempel": r["hs"]["pagoda_tower"] >= r["hs"]["temple_hall"] * 1.2,
            "Baeume bleiben groesser als Haeuser (Kiefer > Haus)": r["trees"]["pine"] > r["hs"]["house_a"] and r["trees"]["pine"] == 9.0,
            "Spieler ist Referenz, Bosse groesser, Wolf kleiner": r["player"] == .75 and r["npc"] == .75 and r["oni"] > r["player"] * 1.4 and r["warden"] > r["oni"] and r["wolf"] < r["player"],
            "Moebelhoehen aus zentraler Tabelle": r["fh"]["table"] > r["fh"]["bench"] > r["fh"]["pot"] and r["fh"]["cabinet"] > r["fh"]["table"] and r["fh"]["lantern"] > r["fh"]["cabinet"],
            "2D-Gebaeudehoehen sichtbar groesser als Spieler": r["b2d"]["house"] > 2.5 and r["b2d"]["shrine"] > r["b2d"]["house"] and r["b2d"]["tower"] > r["b2d"]["hut"],
            "Innenraum-Audit sauber": r["hasAudit"] and r["audit"] == [] and r["roomCount"] >= 20,
            "Moebel innerhalb der Waende": r["furnitureInside"] is True,
            "Tuerkorridor bleibt frei": r["doorClear"] is True,
            "GLB-Normalisierung vorhanden": r["glb"] is not None,
            "Kollisionskoerper vorhanden": r["collisionBody"] is True,
            "keine Laufzeitfehler": not errors,
        }
        for name, ok in checks.items():
            print(("PASS " if ok else "FAIL ") + name)
        if errors: print("Runtime errors:", errors)
        if not all(checks.values()):
            print("Details:", r); raise SystemExit(1)
finally:
    server.terminate(); server.wait()
