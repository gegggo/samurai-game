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
            const pixelScale = SW.Visual.renderScale === 2.5;
            const pixelTileZoom = SW.Render.pixelTileDivisor === 7.5;
            const treeSpriteScale = SW.Render.treeSpriteScale === 1.7;
            const tileAtlas64 = status.assets.tiles.naturalWidth === 512 && status.assets.tiles.naturalHeight === 512;
            const biomeAtlas64 = status.assets.biomes.naturalWidth === 256 && status.assets.biomes.naturalHeight === 192;
            const detailAtlas64 = status.assets.details.naturalWidth === 512 && status.assets.details.naturalHeight === 256;
            const stats = canvas => {
              const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
              let alpha = 0;
              const colors = new Set();
              for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] > 0) {
                  alpha++;
                  colors.add(data[i] + ',' + data[i + 1] + ',' + data[i + 2]);
                }
              }
              return { alpha, colors: colors.size };
            };
            const makeCanvas = (w, h) => {
              const c = document.createElement('canvas');
              c.width = w; c.height = h;
              return c;
            };

            // Alle 57 Terrainzellen muessen einzeln zeichnbar und sichtbar sein.
            const tileCanvas = makeCanvas(64, 64);
            const tileCells = [];
            for (let type = 0; type < 19; type++) {
              for (let variant = 0; variant < 3; variant++) {
                const ctx = tileCanvas.getContext('2d');
                ctx.clearRect(0, 0, 64, 64);
                const drawn = SW.Render.drawTile(ctx, type, 0, 0, 64, variant);
                const pixels = stats(tileCanvas);
                tileCells.push({ type, variant, drawn, alpha: pixels.alpha, colors: pixels.colors });
              }
            }
            const emptyTileCells = tileCells.filter(q => !q.drawn || q.alpha < 80 || q.colors < 2);
            const underfilledTileCells = tileCells.filter(q => q.alpha < Math.ceil(64 * 64 * .8));

            // Screenshot-Referenzposition: Region 6 nahe den Ruinen (Terrain-Zelle muss vollflächig sein).
            const sampleX = 710, sampleY = 2286;
            const sampleType = SW.World.t(sampleX, sampleY);
            const sampleCanvas = makeCanvas(64, 64);
            const sampleDrawn = SW.Render.drawTile(sampleCanvas.getContext('2d'), sampleType, 0, 0, 64, 1);
            const samplePixels = stats(sampleCanvas);
            const sampleTypeName = Object.keys(SW.World.T).find(k => SW.World.T[k] === sampleType) || 'unknown';
            const worldSample = {
              x: sampleX, y: sampleY, region: SW.World.regionAt(sampleX, sampleY),
              terrain: sampleTypeName, drawn: sampleDrawn, opaquePixels: samplePixels.alpha
            };

            // Biome-Overlay, Props und Actor-Einzelzellen separat pruefen.
            const biomeCanvas = makeCanvas(96, 96);
            const biomeDrawn = SW.Render.drawBiomeOverlay(biomeCanvas.getContext('2d'), 17, 0, 0, 96, 1);
            const biomeStats = stats(biomeCanvas);

            const propCanvas = makeCanvas(128, 128);
            const propDrawn = SW.Render.drawProp(propCanvas.getContext('2d'), 0, 64, 110, 12, 4.8, 4.8);
            const propStats = stats(propCanvas);

            const actorCanvas = makeCanvas(128, 128);
            const actorKinds = ['samurai', 'bandit', 'ronin', 'armored', 'oni', 'monk', 'elder', 'merchant'];
            const actorCells = [];
            for (const kind of actorKinds) {
              for (let frame = 0; frame < 4; frame++) {
                const ctx = actorCanvas.getContext('2d');
                ctx.clearRect(0, 0, 128, 128);
                const drawn = SW.Render.drawActor(ctx, 64, 120, 70, kind, frame, 1, 1);
                const pixels = stats(actorCanvas);
                actorCells.push({ kind, frame, drawn, alpha: pixels.alpha, colors: pixels.colors });
              }
            }
            const emptyActorCells = actorCells.filter(q => !q.drawn || q.alpha < 40 || q.colors < 2);

            // Echte Uferkante am vorhandenen Mirror Lake suchen (nicht an einer festen, ungueltigen Koordinate).
            const isWater = t => t === SW.World.T.WATER || t === SW.World.T.DEEP || t === SW.World.T.SEA;
            const dirs = [[0,-1],[1,0],[0,1],[-1,0]];
            const lake = SW.World.CEN[4] || [1887,1430];
            let shore = null;
            for (let radius = 0; radius <= 180 && !shore; radius += 20) {
              for (let y = Math.floor(lake[1]-radius); y <= Math.ceil(lake[1]+radius) && !shore; y += 2) {
                for (let x = Math.floor(lake[0]-radius); x <= Math.ceil(lake[0]+radius); x += 2) {
                  const type = SW.World.t(x, y);
                  if (isWater(type)) continue;
                  if (dirs.some(d => isWater(SW.World.t(x+d[0], y+d[1])))) { shore = [x,y]; break; }
                }
              }
            }
            const detailCanvas = makeCanvas(96, 96);
            const detailDrawn = shore ? SW.Render.drawWaterCliffDetail(
              detailCanvas.getContext('2d'), shore[0], shore[1], 0, 0, 96, 2
            ) : false;
            const detailStats = stats(detailCanvas);

            const transition = SW.Render.transitionMask;
            const terrainTransitions = !!transition &&
              transition(0,0,1,0,0) === 2 &&
              transition(4,4,4,5,4) === 4 &&
              transition(7,6,7,8,7) === 5;
            return {
              tileAtlas64, biomeAtlas64, detailAtlas64, pixelScale, pixelTileZoom, treeSpriteScale,
              tilesLoaded: status.tiles, propsLoaded: status.props, actorsLoaded: status.actors,
              biomesLoaded: status.biomes, detailsLoaded: status.details, fullAtlasReady: status.ready,
              assetDimensions: Object.fromEntries(Object.entries(status.assets).map(([k,v]) => [k,[v.naturalWidth,v.naturalHeight]])),
              terrainTypes: status.tileTypes, terrainVariants: status.tileVariants,
              propCount: status.propCount, actorRows: status.actorRows, actorFrames: status.actorFrames,
              tileCellCount: tileCells.length, emptyTileCells, underfilledTileCells, tileMinAlpha: Math.min(...tileCells.map(q=>q.alpha)),
              tileMinCoveragePct: Math.round(Math.min(...tileCells.map(q=>q.alpha)) / 4096 * 100),
              worldSample,
              tileMinColors: Math.min(...tileCells.map(q=>q.colors)),
              biomeDrawn, biomePixels: biomeStats.alpha, propDrawn, propPixels: propStats.alpha,
              actorCellCount: actorCells.length, emptyActorCells,
              oniDrawn: actorCells.some(q=>q.kind==='oni' && q.drawn),
              monkDrawn: actorCells.some(q=>q.kind==='monk' && q.drawn),
              actorMinAlpha: Math.min(...actorCells.map(q=>q.alpha)),
              detailFoundShore: !!shore, detailDrawn, detailPixels: detailStats.alpha,
              detailDrawCell: shore, pixelProfile: SW.Visual.mode === 'pixel', terrainTransitions
            };
          })()
        """)
        expected = [
            "tilesLoaded", "propsLoaded", "actorsLoaded", "biomesLoaded", "detailsLoaded", "fullAtlasReady",
            "biomeDrawn", "propDrawn", "oniDrawn", "monkDrawn", "detailFoundShore", "detailDrawn",
            "pixelProfile", "terrainTransitions", "tileAtlas64", "biomeAtlas64", "detailAtlas64", "pixelScale", "pixelTileZoom", "treeSpriteScale"
        ]
        failed = [key for key in expected if result.get(key) is not True]
        if result.get("tileCellCount") != 57 or result.get("emptyTileCells"):
            failed.append("all_57_terrain_cells")
        if result.get("underfilledTileCells"):
            failed.append("all_57_terrain_cells_at_least_80_percent_opaque")
        if result.get("actorCellCount") != 32 or result.get("emptyActorCells"):
            failed.append("all_32_actor_cells")
        for key in ["biomePixels", "propPixels", "detailPixels"]:
            if not isinstance(result.get(key), int) or result[key] < 40:
                failed.append(key)
        for key, value in [("terrainTypes", 19), ("terrainVariants", 3),
                           ("propCount", 10), ("actorRows", 8), ("actorFrames", 4)]:
            if result.get(key) != value:
                failed.append(key)
        if errors or failed:
            print("FAIL Phase 32 Pixel Art:", {
                "checks": result, "failed": failed,
                "pageErrors": errors, "failedRequests": failed_requests, "badResponses": bad_responses
            })
            sys.exit(1)
        print("PASS Phase 32 Pixel Art:", result)
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
