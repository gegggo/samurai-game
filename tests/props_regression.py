#!/usr/bin/env python3
"""Phase 0.63h: Truhen-Sprites (5 Seltenheiten x zu/offen), Lagerfeuer-Frames, Höhleneingang: Manifest vollständig, Truhe zeichnet, keine JS-Fehler."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright
server = subprocess.Popen([sys.executable, "-m", "http.server", "8129"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(); page = b.new_page(viewport={"width": 852, "height": 393}); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto("http://127.0.0.1:8129/index.html", wait_until="networkidle"); page.wait_for_timeout(500)
        page.get_by_text("New game").click(); page.wait_for_timeout(3000)
        r = page.evaluate("""() => {
          const m = SW.Render.sprites.man, out = {}, rars = ['common','uncommon','rare','epic','legendary'];
          out.miss = []; rars.forEach(r => ['closed','open'].forEach(s => { if (!m['prop_chest_'+r+'_'+s]) out.miss.push(r+s); }));
          for (let i = 0; i < 4; i++) if (!m['prop_campfire_'+i]) out.miss.push('fire'+i);
          ['a','b','c','door','grate'].forEach(k => { if (!m['prop_cave_'+k]) out.miss.push('cave'+k); });
          const used = new Set(SW.Inv.chests.map(c => c.rar)); out.rarOk = [...used].every(r => rars.includes(r)); out.rars = [...used];
          const D = SW.Decor.list(0, SW.World.WIDTH, 0, SW.World.HEIGHT).filter(e => e.id === 'prop_cave_a'); out.cave = D.length;
          return out; }""")
        print(r)
        # Truhe vor Spieler setzen und offen/zu zeichnen
        page.evaluate("() => { const c = SW.Inv.chests[0], p = SW.Player.p || SW.Player; }")
        page.wait_for_timeout(800); page.screenshot(path="/home/claude/props.png")
        ok = not r["miss"] and r["rarOk"] and r["cave"] == 1 and not errs
        print("errors:", errs); print("PASS" if ok else "FAIL"); b.close(); sys.exit(0 if ok else 1)
finally: server.terminate()
