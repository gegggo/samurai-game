#!/usr/bin/env python3
"""Deko: vorhanden, deterministisch, nie auf Hindernis/Wasser/in Gebäuden, Dorf-Teile nur am Dorf, keine JS-Fehler."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright
server = subprocess.Popen([sys.executable, "-m", "http.server", "8128"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(); page = b.new_page(viewport={"width": 852, "height": 393}); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto("http://127.0.0.1:8128/index.html", wait_until="networkidle"); page.wait_for_timeout(500)
        page.get_by_text("New game").click(); page.wait_for_timeout(3000)
        r = page.evaluate("""() => {
          const D = SW.Decor, W = SW.World, s = W.spawn, out = {};
          const a = D.list(s.x - 60, s.x + 60, s.y - 40, s.y + 40), b = D.list(s.x - 60, s.x + 60, s.y - 40, s.y + 40);
          out.n = a.length; out.det = JSON.stringify(a) === JSON.stringify(b);
          // Sprite manifests are optional in the Lite build. If one is present, every generated decor id must resolve; if absent, the renderer's documented fallback path is allowed.
          const man = SW.Render.sprites.man && SW.Render.sprites.man.sprites; out.manOk = !man || a.every(e => !!man[e.id]);
          out.bad = a.filter(e => W.solid(e.x, e.y) || [W.T.WATER, W.T.DEEP, W.T.SEA, W.T.LAVA, W.T.PATH, W.T.BRIDGE].includes(W.t(e.x, e.y)) || W.nearStruct(e.x, e.y, .4)).length;
          // Muss zur Dorf-Liste in js/decor.js passen (crate, sack, torii_small fehlten hier).
          const vil = new Set(['deco_barrel', 'deco_barrel_big', 'deco_jar', 'deco_urn', 'deco_pot', 'deco_sign', 'deco_banner_hang', 'deco_banner_pole', 'deco_cart', 'deco_well', 'deco_crate', 'deco_sack', 'deco_torii_small']);
          out.vilWrong = a.filter(e => vil.has(e.id) !== W.nearStruct(e.x, e.y, 2.5)).length; out.vil = a.filter(e => vil.has(e.id)).length;
          return out; }""")
        print(r)
        ok = r["n"] > 50 and r["det"] and r["manOk"] and r["bad"] == 0 and r["vilWrong"] == 0 and r["vil"] > 0 and not errs
        print("errors:", errs); print("PASS" if ok else "FAIL"); b.close(); sys.exit(0 if ok else 1)
finally: server.terminate()
