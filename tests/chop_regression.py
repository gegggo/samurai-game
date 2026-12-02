#!/usr/bin/env python3
"""Baeume hacken: vier Schlaege, Haltbarkeit und stabiler Fokus bei nahen Baeumen."""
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
          const W = SW.World, G = SW.Gather, I = SW.Inv, P = SW.Player, out = {};
          let pair = null;
          for (let y = 850; y < 1500 && !pair; y++) {
            for (let x = 650; x < 1450 && !pair; x++) {
              if (W.o(x, y) !== W.O.TREE) continue;
              for (let dy = -2; dy <= 2 && !pair; dy++) {
                for (let dx = -2; dx <= 2; dx++) {
                  if (!dx && !dy) continue;
                  const xx = x + dx, yy = y + dy;
                  if (W.o(xx, yy) === W.O.TREE && Math.hypot(dx, dy) <= 2.5) {
                    pair = [{x, y, type: W.O.TREE}, {x: xx, y: yy, type: W.O.TREE}];
                    break;
                  }
                }
              }
            }
          }
          out.pairFound = !!pair;
          if (!pair) return out;
          const [a, b] = pair, x0 = P.x, y0 = P.y;
          const maxDur = I.DUR[SW.Data.itemMap[I.eq.main].rar];
          I.edur.main = maxDur;
          const wood0 = I.bag.wood || 0;
          const tap = target => {
            P.x = target.x + .5; P.y = target.y + .5;
            const node = G.near(P);
            return { node, result: node && G.chop(node) };
          };
          const first = tap(a), second = tap(b), third = tap(a), fourth = tap(b);
          out.sameTarget = [first, second, third, fourth].every(t => t.node && t.node.x === a.x && t.node.y === a.y);
          out.progress = [first.result && first.result.hits, second.result && second.result.hits, third.result && third.result.hits].join(',') === '1,2,3';
          out.felled = !!fourth.result && fourth.result.rewards && fourth.result.rewards.wood === 3 && G.isDepleted(a.x, a.y);
          out.wear = I.edur.main === maxDur - 4;
          const next = G.near(P);
          out.nextTreeSelectable = !!next && !(next.x === a.x && next.y === a.y);
          P.x = x0; P.y = y0;
          return out;
        }""")
        browser.close()
        checks = {"adjacent trees found": r.get("pairFound") is True,
                  "target remains locked while player position shifts": r.get("sameTarget") is True,
                  "4 taps count 1/2/3/4": r.get("progress") is True and r.get("felled") is True,
                  "1 durability per hit": r.get("wear") is True,
                  "next tree becomes selectable": r.get("nextTreeSelectable") is True,
                  "no runtime errors": not errors}
        for name, ok in checks.items():
            print(("PASS " if ok else "FAIL ") + name)
        if not all(checks.values()):
            print(r, errors)
            raise SystemExit(1)
finally:
    server.terminate()
    server.wait()
