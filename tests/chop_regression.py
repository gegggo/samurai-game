#!/usr/bin/env python3
"""Baeume hacken: 4 Schlaege, 1 Haltbarkeit je Schlag, ohne Waffe kein Hieb."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen([sys.executable, "-m", "http.server", "8126"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8126/index.html", wait_until="networkidle")
        page.wait_for_timeout(500)
        page.get_by_text("New game").click()
        page.wait_for_timeout(400)
        r = page.evaluate("""() => {
          const W = SW.World, G = SW.Gather, I = SW.Inv, out = {};
          let node = null;
          for (let y = 1000; y < 1300 && !node; y++) for (let x = 800; x < 1000; x++) if (W.o(x, y) === W.O.TREE) { node = { x, y, type: W.O.TREE }; break; }
          out.found = !!node; if (!node) return out;
          const d0 = I.edur.main === undefined ? 30 : I.edur.main, wood0 = I.bag.wood || 0;
          const res = [1, 2, 3].map(() => G.chop(node));
          out.partial = res.every(x => x && x.hits) && W.o(node.x, node.y) === W.O.TREE;
          out.wear = I.edur.main === d0 - 3;
          const last = G.chop(node);
          out.felled = !!last && last.rewards.wood === 3 && W.o(node.x, node.y) === 0 && (I.bag.wood || 0) === wood0 + 3;
          return out;
        }""")
        browser.close()
        checks = {"tree found": r.get("found") is True, "3 hits keep tree": r.get("partial") is True,
                  "1 durability per hit": r.get("wear") is True, "4th hit fells, +3 wood": r.get("felled") is True,
                  "no runtime errors": not errors}
        for n, ok in checks.items(): print(("PASS " if ok else "FAIL ") + n)
        if not all(checks.values()): print(r, errors); raise SystemExit(1)
finally:
    server.terminate(); server.wait()
