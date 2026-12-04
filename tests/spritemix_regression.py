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
          const M = SW.Mix, man = SW.Render.sprites.man.sprites, out = {man: !!man};
          const blocked = ["s13_001","s13_002","s13_003","s13_004","s13_005","s13_006","s13_007","s13_011","s13_012","s13_015","s13_018","s13_019","s13_021","s13_025","s13_026","s06_093","s05_090","s06_089","s06_095","s06_146","s06_149","s11_005","s10_181","s10_183","s08_140","s08_156","s12_153","s12_167","s12_132","s01_016","s02_207","s07_106","s06_150","s13_079"];
          M.pick('tree', '', 17, 0, 0, 520); // M.lists vor dem direkten Listencheck initialisieren
          const treeIds = Object.keys(M.lists).filter(k => k.indexOf('tree|') === 0).reduce((a, k) => a.concat(M.lists[k]), []);
          out.blockedTreeIds = blocked.filter(id => treeIds.indexOf(id) >= 0);
          out.blockedKnown = blocked.filter(id => man[id] && man[id].cat === 'tree').length;
          const cnt = {}; for (let i = 0; i < 4000; i++) { const id = M.pick('tree', '', 17, i, i * 7, 503 + 17); const g = man[id].grp; cnt[g] = (cnt[g] || 0) + 1; }
          out.sakura = cnt; const a = M.pick('tree', '', 3, 5, 9, 506), b = M.pick('tree', '', 3, 5, 9, 506); out.det = a === b;
          out.seam = ['grass','dirt','sand','snow','stone'].map(k => { const id = M.pick('ground', k, 0, 5, 9, 401); return id && man[id].grp; }); out.snowForce = man[M.tree(0, 3, 3, true)].grp; out.houseHut = man[M.house({type: 'hut', x: 1, y: 2}, 3)].grp;
          return out; }""")
        print(r); page.screenshot(path="/home/claude/mix.png")
        ok = r["man"] and r["det"] and r["snowForce"] == "snow" and r["houseHut"] == "thatch" and r["seam"] == ["seam_grass","seam_dirt","seam_sand","seam_snow","seam_stone"] and 0.74 < r["sakura"].get("sakura", 0) / 4000 < 0.86 and not r["blockedTreeIds"] and r["blockedKnown"] == 34 and not errs
        print("errors:", errs); print("PASS" if ok else "FAIL"); b.close(); sys.exit(0 if ok else 1)
finally: server.terminate()
