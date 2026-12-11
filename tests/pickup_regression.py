#!/usr/bin/env python3
"""Bodenobjekte (Stein, Eisen, Muenze, Beeren): Platzierung, Aufheben, Speichern, Heilen ausserhalb des Kampfs."""
import os, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen([sys.executable, "-m", "http.server", "8127"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8127/index.html", wait_until="networkidle")
        page.wait_for_timeout(500)
        page.get_by_text("New game").click()
        page.wait_for_timeout(600)
        r = page.evaluate("""() => {
          const G = SW.Gather, I = SW.Inv, P = SW.Player, W = SW.World, out = {};
          const all = G.pickups(P.x - 150, P.x + 150, P.y - 150, P.y + 150);
          const kinds = new Set(all.map(e => e.kind));
          out.kinds = G.KINDS.every(k => kinds.has(k));
          out.walkable = all.every(e => !W.solid(e.x, e.y));
          const take = k => {
            const e = G.pickups(P.x - 150, P.x + 150, P.y - 150, P.y + 150).find(q => q.kind === k);
            P.x = e.x + .5; P.y = e.y + .5;
            const b = (I.bag[k] || 0), c = I.coins, r = G.pick(P);
            return { e, r, gain: k === 'coin' ? I.coins - c : (I.bag[k] || 0) - b };
          };
          out.take = G.KINDS.map(k => { const t = take(k); return !!t.r && t.r.kind === k && t.gain > 0 && G.pick(P) === null; });
          // Speichern: aufgesammelte bleiben weg
          const dump = JSON.parse(JSON.stringify(G.dump())); out.dumped = Object.keys(dump.pick).length === 4;
          G.load({}); const B = [P.x - 600, P.x + 600, P.y - 600, P.y + 600], again = G.pickups(...B).length;
          G.load(dump); out.persist = G.pickups(...B).length === again - 4;
          // Heilen
          const wc = SW.WCombat; wc.update(.1); const ps = wc.pose();
          I.add('berry', 3); ps.php = ps.pmax * .5; const n0 = I.bag.berry;
          const h = I.use('berry');
          out.heal = h > 0 && Math.abs(ps.php - (ps.pmax * .5 + h)) < 1e-6 && I.bag.berry === n0 - 1 && h === Math.round(ps.pmax * .2);
          ps.php = ps.pmax; const n1 = I.bag.berry;
          out.full = I.use('berry') === 0 && I.bag.berry === n1;
          // Sprite sichtbar (Kamera auf Objekt)
          const e = G.pickups(P.x - 150, P.x + 150, P.y - 150, P.y + 150)[0]; P.x = e.x + 2; P.y = e.y + 2;
          return out;
        }""")
        page.wait_for_timeout(400)
        page.screenshot(path=os.path.join(tempfile.gettempdir(), "pickup.png"))
        browser.close()
        checks = {"all 4 kinds placed": r["kinds"], "on walkable ground": r["walkable"],
                  "pick up each kind once": all(r["take"]), "save keeps taken": r["dumped"] and r["persist"],
                  "berry heals 20%, consumed": r["heal"], "full HP: berry kept": r["full"], "no runtime errors": not errors}
        for n, ok in checks.items(): print(("PASS " if ok else "FAIL ") + n)
        if not all(checks.values()): print(r, errors); raise SystemExit(1)
finally:
    server.terminate(); server.wait()
