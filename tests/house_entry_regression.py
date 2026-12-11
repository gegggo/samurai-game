#!/usr/bin/env python3
"""Haus: Eingang, Betreten/Verlassen, keine unsichtbare Wand, Grundriss aussen begehbar."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen([sys.executable, "-m", "http.server", "8125"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8125/index.html", wait_until="networkidle")
        page.wait_for_timeout(500)
        page.get_by_text("New game").click()
        page.wait_for_timeout(400)
        r = page.evaluate("""() => {
          const W = SW.World, P = SW.Player;
          const room = W.S.find(s => s.type === 'house' && s.door);
          const bot = room.y + room.h, dx = room.x + (room.d0 + room.d1 + 1) / 2;
          const old = {x:P.x, y:P.y};
          const out = {};
          // 1 Grundriss oben (ueber dem sichtbaren Koerper) und seitlich aussen begehbar
          out.yardWalkable = !W.solidAt(room.x + room.w/2, room.y + .3) && !W.solidAt(room.x + .1, room.y + room.h/2);
          // 2 Koerper ist von aussen solide, Tuerkanal frei
          out.bodySolid = W.solidAt(room.x + 1.2, bot - .5);
          out.channelFree = !W.solidAt(dx, bot - .3) && !W.solidAt(dx, bot - .9);
          // 3 Aussen nicht aktiv, auch nicht im Hof
          P.x = room.x + room.w/2; P.y = room.y + .6; W.trackRooms(P.x, P.y);
          out.yardNotInside = !W.roomInteriorActive(room, P.x, P.y) && !room.entered;
          // 4 durch die Tuer hinein laufen
          room.entered = false; P.x = dx; P.y = bot + .4; W.trackRooms(P.x, P.y);
          for (let i = 0; i < 60; i++) P.update(.05, {x:0, y:-1});
          out.enteredViaDoor = room.entered === true && W.roomInteriorActive(room, P.x, P.y) && P.y < bot - .42;
          // 5 wieder hinaus
          for (let i = 0; i < 80; i++) P.update(.05, {x:0, y:1});
          out.leftViaDoor = room.entered === false && P.y > bot;
          // 6 seitlich gegen den Koerper laufen: bleibt aussen
          P.x = room.x - .6; P.y = bot - .6; W.trackRooms(P.x, P.y);
          for (let i = 0; i < 80; i++) P.update(.05, {x:1, y:0});
          out.sideBlocked = room.entered === false && P.x < room.x + .6;
          // 7 Schwelle: Spieler im Tuerkanal wird vor dem Gebaeude gezeichnet
          P.x = dx; P.y = bot - .7; W.trackRooms(P.x, P.y);
          out.doorwayDrawn = W.roomInDoorway(room, P.x, P.y) === true && W.roomInDoorway(room, room.x + .5, bot - .7) === false;
          // 8 Tuerflucht: beide Raender der Tuer bleiben auf den ersten 2,6 m frei.
          // Vorher standen Barrel/Schrank dort und fingen den Spieler bei y=1164.38.
          room.entered = true; P.x = dx; P.y = bot - 1.4;
          const pts = [[0,0],[.28,0],[-.28,0],[0,.28],[0,-.28]];
          const laneFree = x => { for (let z = bot - .3; z >= bot - 2.6; z -= .2) for (const p of pts) if (W.solidAt(x + p[0], z + p[1])) return false; return true; };
          out.entryFree = laneFree(room.x + room.d0 + .05) && laneFree(room.x + room.d1 + .95);
          out.furnitureSolid = W.solidAt(room.x + room.w - 1.3, bot - 1.6);
          P.x = old.x; P.y = old.y; room.entered = false;
          return out;
        }""")
        edge = page.evaluate("""() => {
          const W = SW.World, P = SW.Player, room = W.S.find(s => s.type === 'house' && s.door), old = { x: P.x, y: P.y }, saved = room.roomItems, bot = room.y + room.h;
          room.roomItems = []; const out = { exit: true, enter: true };
          for (const ox of [room.d0 + .3, room.d1 + 1 - .3]) { // Koerper passt gerade durch die Tuer, nah an der Kante
            room.entered = true; P.x = room.x + ox; P.y = bot - 1.2; for (let i = 0; i < 80; i++) P.update(.05, { x: 0, y: 1 });
            if (P.y < bot + .3) out.exit = false;
            room.entered = false; P.x = room.x + ox; P.y = bot + 1.2; W.trackRooms(P.x, P.y); for (let i = 0; i < 80; i++) P.update(.05, { x: 0, y: -1 });
            if (P.y > bot - .8) out.enter = false;
          }
          room.roomItems = saved; room.entered = false; P.x = old.x; P.y = old.y; return out;
        }""")
        browser.close()
        checks = {
          "door edge: walk out without getting stuck": edge["exit"] is True,
          "door edge: walk in without getting stuck": edge["enter"] is True,
          "outside footprint (yard) walkable": r.get("yardWalkable") is True,
          "visible body solid, door channel free": r.get("bodySolid") is True and r.get("channelFree") is True,
          "yard does not open interior": r.get("yardNotInside") is True,
          "walk in through door opens interior": r.get("enteredViaDoor") is True,
          "walk out through door closes interior": r.get("leftViaDoor") is True,
          "side walls block without entering": r.get("sideBlocked") is True,
          "player drawn in front on threshold": r.get("doorwayDrawn") is True,
          "door lane clear on first 2.6 m": r.get("entryFree") is True,
          "furniture still solid": r.get("furnitureSolid") is True,
          "no runtime errors": not errors,
        }
        for n, ok in checks.items(): print(("PASS " if ok else "FAIL ") + n)
        if errors: print("Runtime errors:", errors)
        if not all(checks.values()):
            print("Details:", r); raise SystemExit(1)
finally:
    server.terminate(); server.wait()
