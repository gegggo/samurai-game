#!/usr/bin/env python3
"""Animations-Pilot im Spiel: geriggte NPC/Gegner in 3D, mehrere Figuren, 2D-Fallback."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name + ((" " + str(info)) if info and not ok else ""))
    if not ok:
        fails.append(name)

server = subprocess.Popen([sys.executable, "-m", "http.server", "8133"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 844, "height": 390}, device_scale_factor=2)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8133/index.html", wait_until="networkidle")
        page.get_by_text("New game").click()
        page.wait_for_timeout(800)
        started = page.evaluate("""async () => {
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); SW.World3D.show(); return 'ok'; }
          catch (e) { return String(e); }
        }""")
        check("3D-Start", started == "ok", started)
        page.wait_for_function("() => window.SW && SW.Rig3D && SW.Rig3D.info().live > 0", timeout=45000)
        page.wait_for_timeout(1200)
        info = page.evaluate("() => ({ rig: SW.Rig3D.info(), active: SW.World3D.active(), err: window.__e || [] })")
        check("vier Pilotmodelle im Spiel geladen", len(info["rig"]["loaded"]) == 4, info["rig"])
        check("animierte Figuren in der Welt", info["rig"]["live"] > 0, info["rig"]["live"])
        check("Figuren laufen im Zustand Idle", info["rig"].get("states", {}).get("Idle", 0) > 0, info["rig"].get("states"))
        check("3D aktiv", info["active"] is True)
        page.wait_for_function("() => window.SW && SW.World3D && SW.World3D.playerState().rig === true", timeout=15000)
        p0 = page.evaluate("SW.World3D.playerState()")
        check("Spieler nutzt das Rig", p0["rig"] is True and p0["visible"] is True, p0)
        check("Spieler startet mit Idle", p0["clip"] == "Idle", p0)
        page.keyboard.down("w")
        page.wait_for_timeout(700)
        walk = page.evaluate("SW.World3D.playerState()")
        page.keyboard.up("w")
        page.wait_for_timeout(700)
        idle = page.evaluate("SW.World3D.playerState()")
        check("Spieler wechselt beim Laufen auf Walk/Run", walk["clip"] in ("Walk", "Run"), walk)
        check("Spieler kehrt zu Idle zurueck", idle["clip"] == "Idle", idle)
        fps = page.evaluate("""() => new Promise(res => {
          let n = 0; const t0 = performance.now();
          function f(){ n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(n); }
          requestAnimationFrame(f);
        })""")
        print("FPS (headless, 1 s):", fps)
        page.evaluate("SW.Visual.set('pixel')")
        page.wait_for_timeout(700)
        fb = page.evaluate("() => ({ active: SW.World3D.active(), live: SW.Rig3D.info().live })")
        check("2D-Fallback schaltet 3D ab", fb["active"] is False, fb)
        page.evaluate("SW.Visual.set('3d')")
        page.wait_for_timeout(1200)
        back = page.evaluate("() => ({ active: SW.World3D.active(), rig: SW.Rig3D.info(), player: SW.World3D.playerState() })")
        check("Rueckkehr in 3D", back["active"] is True)
        check("Rigs ueberleben 3D -> 2D -> 3D", len(back["rig"]["loaded"]) == 4 and back["rig"]["live"] > 0 and back["player"]["rig"] is True, back)
        check("keine JS-Fehler", not errors and not info["err"], (errors[:3], info["err"][:3]))
        browser.close()
finally:
    server.terminate()
sys.exit(1 if fails else 0)
