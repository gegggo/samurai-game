#!/usr/bin/env python3
"""Phase 32: handgepixelte Terrain-, Objekt- und Figuren-Sprites pruefen."""
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = subprocess.Popen(
    [sys.executable, "-m", "http.server", "8128"],
    cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
)
errors = []
failed_requests = []
bad_responses = []
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("requestfailed", lambda req: failed_requests.append({
            "url": req.url, "failure": req.failure
        }))
        page.on("response", lambda res: bad_responses.append({
            "url": res.url, "status": res.status
        }) if res.status >= 400 else None)
        page.goto("http://127.0.0.1:8128/index.html", wait_until="load")
        page.wait_for_function(
            "typeof SW !== 'undefined' && SW.Render && SW.Render.artStatus",
            timeout=15000
        )
        page.wait_for_timeout(1500)
        asset_status = page.evaluate("SW.Render.artStatus()")
        if not asset_status["ready"]:
            print("FAIL Phase 32 asset loading:", {
                "assetStatus": asset_status,
                "failedRequests": failed_requests,
                "badResponses": bad_responses,
                "pageErrors": errors
            })
            sys.exit(1)
        result = page.evaluate("""
          (() => {
            const status = SW.Render.artStatus();
            const tile = document.createElement('canvas');
            tile.width = tile.height = 96;
            const tileDrawn = SW.Render.drawTile(tile.getContext('2d'), 0, 0, 0, 96, 1);
            const biome = document.createElement('canvas');
            biome.width = biome.height = 96;
            const biomeDrawn = SW.Render.drawBiomeOverlay(biome.getContext('2d'), 17, 0, 0, 96, 1);
            const prop = document.createElement('canvas');
            prop.width = prop.height = 128;
            const propDrawn = SW.Render.drawProp(prop.getContext('2d'), 0, 64, 110, 12, 4.8, 4.8);
            const actor = document.createElement('canvas');
            actor.width = actor.height = 128;
            const actorDrawn = SW.Render.drawActor(actor.getContext('2d'), 64, 120, 70, 'samurai', 2, 1, 1);
            const detailDrawn = SW.Render.drawWaterCliffDetail(tile.getContext('2d'), 0, 0, 0, 0, 96, 2);
            const alphaCount = canvas => {
              const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
              let n = 0;
              for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
              return n;
            };
            return {
              tilesLoaded: status.tiles, propsLoaded: status.props, actorsLoaded: status.actors, biomesLoaded: status.biomes, detailsLoaded: status.details,
              fullAtlasReady: status.ready, terrainTypes: status.tileTypes, terrainVariants: status.tileVariants,
              propCount: status.propCount, actorRows: status.actorRows, actorFrames: status.actorFrames,
              tileDrawn, biomeDrawn, propDrawn, actorDrawn,
              oniDrawn: SW.Render.drawActor(actor.getContext('2d'), 64, 120, 70, 'oni', 1, -1, 1),
              monkDrawn: SW.Render.drawActor(actor.getContext('2d'), 64, 120, 70, 'monk', 3, 1, 1),
              tilePixels: alphaCount(tile), biomePixels: alphaCount(biome), propPixels: alphaCount(prop), actorPixels: alphaCount(actor),
              pixelProfile: SW.Visual.mode === 'pixel'
            };
          })()
        """)
        transition_masks = page.evaluate("""
          (() => {
            const f = SW.Render.transitionMask;
            return !!f && f(0,0,1,0,0) === 2 && f(4,4,4,5,4) === 4 && f(7,6,7,8,7) === 5;
          })()
        """)
        result["terrainTransitions"] = transition_masks
        expected = ["tilesLoaded", "propsLoaded", "actorsLoaded", "biomesLoaded", "detailsLoaded", "fullAtlasReady",
                    "tileDrawn", "biomeDrawn", "propDrawn", "actorDrawn", "oniDrawn", "monkDrawn", "pixelProfile", "terrainTransitions"]
        failed = [key for key in expected if result.get(key) is not True]
        for key in ["tilePixels", "biomePixels", "propPixels", "actorPixels"]:
            if not isinstance(result.get(key), int) or result[key] < 80:
                failed.append(key)
        for key, value in [("terrainTypes", 19), ("terrainVariants", 3),
                           ("propCount", 10), ("actorRows", 8), ("actorFrames", 4)]:
            if result.get(key) != value:
                failed.append(key)
        if errors or failed:
            print("FAIL Phase 32 Pixel Art:", {"checks": result, "failed": failed, "pageErrors": errors})
            sys.exit(1)
        print("PASS Phase 32 Pixel Art:", result)
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
