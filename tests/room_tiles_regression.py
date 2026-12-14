#!/usr/bin/env python3
"""Runtime checks for house doors, interior furniture collision and regional tile variation."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen([sys.executable, "-m", "http.server", "8124"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8124/index.html", wait_until="networkidle")
        page.wait_for_timeout(500)
        page.get_by_text("New game").click()
        page.wait_for_timeout(400)
        result = page.evaluate("""() => {
          const W = SW.World, P = SW.Player, R = SW.Render;
          const rooms = W.S.filter(s => s.door && Array.isArray(s.roomItems));
          const room = rooms.find(s => s.type === 'house' && s.roomItems.some(d => d.solid));
          if (!room) return {error:'No furnished house'};
          const obstacle = room.roomItems.find(d => d.solid);
          const target = {x:room.x + obstacle.x + obstacle.w/2, y:room.y + obstacle.y + obstacle.h/2};
          const old = {x:P.x,y:P.y};
          room.entered = true; // Innenraum nur nach Betreten durch die Tür aktiv
          P.x = room.x + room.w/2; P.y = room.y + room.h/2;
          const furnitureBlocksInside = W.solidAt(target.x,target.y);
          const centerLaneClear = !W.solidAt(room.x + room.w/2, room.y + room.h - 1.5);
          const doorClear = !W.solidAt(room.x + (room.d0+room.d1+1)/2, room.y + room.h - .05);
          room.entered = false;
          P.x = room.x - 1; P.y = room.y + room.h/2;
          const furnitureDoesNotBlockOutside = !W.solidAt(target.x,target.y);
          const outsideFootprintWalkable = !W.solidAt(room.x + room.w/2, room.y + .3) && W.solidAt(room.x + 1, room.y + room.h - .5);
          const outsideSideWalkable = !W.solidAt(room.x + .28, room.y + room.h/2);
          room.entered = true; const wallBlocks = W.solidAt(room.x + .05, room.y + room.h/2); room.entered = false;
          const edgeBandOutside = !W.roomInteriorActive(room, room.x + room.w - .1, room.y + room.h/2);
          room.entered = true; const roomViewInside = W.roomInteriorActive(room, room.x + room.w/2, room.y + room.h/2); room.entered = false;
          const thinWall = W.roomWallThickness <= .2 && W.roomWallThickness > .1;
          P.x = room.x + room.w + .32; P.y = room.y + room.h + .2;
          const beforeCornerWalk = {x:P.x,y:P.y};
          P.update(.1,{x:0,y:-1});
          const outsideCornerWalks = P.y < beforeCornerWalk.y - .2 && Math.abs(P.x-beforeCornerWalk.x)<.001;
          P.x=old.x; P.y=old.y;
          // Boss-Hallen bleiben absichtlich leer (Kampfraum). Alle anderen Raeume sind moebliert.
          const everyRoomDecorated = rooms.length > 0 && rooms.filter(s => !s.bossHall).every(s => s.roomItems.length >= 5);
          return {
            roomCount:rooms.length, everyRoomDecorated, furnitureBlocksInside,
            furnitureDoesNotBlockOutside, outsideFootprintWalkable, outsideSideWalkable,
            centerLaneClear, doorClear, wallBlocks,
            edgeBandOutside, roomViewInside, thinWall, outsideCornerWalks,
            roomWallThickness:W.roomWallThickness, roomEntryMargin:W.roomEntryMargin,
            grassVariants:R.tileVariantCount(W.T.GRASS), forestVariants:R.tileVariantCount(W.T.FOREST),
            regionFilters:Object.keys(R.regionTileFilters).length
          };
        }""")
        browser.close()
        checks = {
          "rooms have furniture": result.get("everyRoomDecorated") is True,
          "furniture blocks only inside": result.get("furnitureBlocksInside") is True and result.get("furnitureDoesNotBlockOutside") is True,
          "outside house footprint remains walkable": result.get("outsideFootprintWalkable") is True and result.get("outsideSideWalkable") is True,
          "central route and door stay open": result.get("centerLaneClear") is True and result.get("doorClear") is True,
          "visible house wall blocks": result.get("wallBlocks") is True,
          "outside edge does not trigger interior": result.get("edgeBandOutside") is True and result.get("roomViewInside") is True,
          "interior wall matches collision thickness": result.get("thinWall") is True,
          "player can round an exterior house corner": result.get("outsideCornerWalks") is True,
          "regional tile variants": result.get("grassVariants") >= 12 and result.get("forestVariants") >= 12 and result.get("regionFilters") >= 8,
          "no runtime errors": not errors,
        }
        for name, ok in checks.items():
            print(("PASS " if ok else "FAIL ") + name)
        if errors: print("Runtime errors:", errors)
        if not all(checks.values()):
            print("Details:", result)
            raise SystemExit(1)
finally:
    server.terminate()
    server.wait()
