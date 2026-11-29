#!/usr/bin/env python3
"""Phase 31: Pixel-Art/Lite-Profile, Upscaling und weltgebundene Nachtlichter."""
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = subprocess.Popen(
    [sys.executable, "-m", "http.server", "8127"],
    cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
)
errors = []
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8127/index.html", wait_until="load")
        page.wait_for_function("typeof SW !== 'undefined' && SW.Visual && SW.Render && SW.UI")
        result = page.evaluate("""
          (() => {
            const canvas = document.createElement('canvas');
            canvas.width = 852; canvas.height = 393;
            const ctx = canvas.getContext('2d');
            const initialMode = SW.Visual.mode;
            const oldHour = SW.Time.h;
            SW.Time.h = 22;
            SW.Visual.setMode('lite');
            const liteNightTint = SW.Time.tint().css;
            SW.Visual.setMode('pixel');
            const pixelNightTint = SW.Time.tint().css;
            SW.Time.h = oldHour;
            let pixelSize = [];
            SW.Render.pixelPass(ctx, 852, 393, (target, w, h) => {
              pixelSize = [w, h];
              target.fillStyle = '#d3ad68'; target.fillRect(0, 0, 8, 8);
            });
            SW.Visual.setMode('lite');
            let liteSize = [];
            SW.Render.pixelPass(ctx, 852, 393, (target, w, h) => { liteSize = [w, h]; });
            const liteClass = document.body.classList.contains('style-lite');
            SW.Visual.setMode('pixel');
            const pixelClass = document.body.classList.contains('style-pixel');
            const savedMode = localStorage.getItem('sw_visual_mode');
            const left = SW.Render.fireflyPoints(0, -12, 12, -12, 12, 19.5);
            const shifted = SW.Render.fireflyPoints(0, -8, 16, -12, 12, 19.5);
            const byCell = new Map(shifted.map(q => [q.cellX + ':' + q.cellY, q]));
            const overlap = left.filter(q => byCell.has(q.cellX + ':' + q.cellY));
            const stable = overlap.length > 0 && overlap.every(q => {
              const other = byCell.get(q.cellX + ':' + q.cellY);
              return Math.abs(q.x - other.x) < 1e-9 && Math.abs(q.y - other.y) < 1e-9;
            });
            SW.UI.open('settings');
            const pixelPanel = getComputedStyle(document.getElementById('menu-panel')).backgroundImage.includes('repeating-linear-gradient');
            return {
              defaultPixel: initialMode === 'pixel',
              pixelClass, liteClass,
              pixelScale: pixelSize[0] === 426 && pixelSize[1] === 197,
              liteNativeSize: liteSize[0] === 852 && liteSize[1] === 393,
              modePersisted: savedMode === 'pixel',
              firefliesWorldAnchored: stable,
              fireflyOverlap: overlap.length,
              darkPixelMenu: pixelPanel,
              pixelNightTintReadable: pixelNightTint === 'rgb(150,165,205)',
              liteNightTintUnchanged: liteNightTint === 'rgb(72,84,150)'
            };
          })()
        """)
        page.reload(wait_until="load")
        page.wait_for_function("typeof SW !== 'undefined' && SW.Visual")
        result["modeRestoredAfterReload"] = page.evaluate("SW.Visual.mode === 'pixel'")
        expected = [
            "defaultPixel", "pixelClass", "liteClass", "pixelScale", "liteNativeSize",
            "modePersisted", "firefliesWorldAnchored", "modeRestoredAfterReload", "darkPixelMenu",
            "pixelNightTintReadable", "liteNightTintUnchanged"
        ]
        failed = [key for key in expected if result.get(key) is not True]
        if errors or failed:
            print("FAIL Phase 31 Pixel Art/Lite:", {"checks": result, "failed": failed, "pageErrors": errors})
            sys.exit(1)
        print("PASS Phase 31 Pixel Art/Lite:", result)
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
