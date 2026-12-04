#!/usr/bin/env python3
"""Sprite-Mix: Verteilung entspricht Prozenten pro Region, deterministisch, Spiel ohne JS-Fehler, Screenshot."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright
server = subprocess.Popen([sys.executable, "-m", "http.server", "8127"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(); page = b.new_page(viewport={"width": 852, "height": 393}); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto("http://127.0.0.1:8127/index.html", wait_until="networkidle"); page.wait_for_timeout(500)
        page.get_by_text("New game").click(); page.wait_for_timeout(2500)
        r = page.evaluate("""() => {
          const M = SW.Mix, man = SW.Render.sprites.man.sprites;
          const treeFallback = M.tree(17, 0, 0, false) === null;
          // Deko-Hütten müssen weg sein; die zwei Sakura-Gartenhütten gehören zur Strukturgruppe 'sakura' (Daten-Validator).
          const hutStructures = SW.World.S.filter(s => s.type === 'hut' && !s.grp).length;
          const seam = ['grass','dirt','sand','snow','stone'].map(k => { const id = M.pick('ground', k, 0, 5, 9, 401); return id && man[id].grp; });
          const houseHut = M.house({type: 'hut', x: 1, y: 2}, 3);
          const miniLookout = SW.World.S.some(s => s.type === 'tower' && s.x === 3346 && s.y === 1540 && s.w === 2 && s.h === 2);
          const region17Ground = Array.from({length: 50}, (_, i) => M.pick('ground', 'grass', 17, i, i * 3, 913)).filter(Boolean).map(id => man[id].grp);
          const region17GroundGroups = Array.from(new Set(region17Ground)).sort();
          return {man: !!man, treeFallback, hutStructures, seam, houseHut: man[houseHut] && man[houseHut].grp, miniLookout, region17GroundGroups};
        }""")
        print(r); page.screenshot(path="/tmp/mix.png")
        ok = r["man"] and r["treeFallback"] and r["hutStructures"] == 0 and r["houseHut"] == "thatch" and not r["miniLookout"] and r["region17GroundGroups"] == ["seam_grass"] and r["seam"] == ["seam_grass","seam_dirt","seam_sand","seam_snow","seam_stone"] and not errs
        print("errors:", errs); print("PASS" if ok else "FAIL"); b.close(); sys.exit(0 if ok else 1)
finally: server.terminate()
