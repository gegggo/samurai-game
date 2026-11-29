#!/usr/bin/env python3
"""Phase 30: visuelle UI-Regression für Titel, Menü, Touch-Flächen und Hintergrundgrafik."""
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = subprocess.Popen(
    [sys.executable, "-m", "http.server", "8126"],
    cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
)
errors = []
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393}, device_scale_factor=2)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8126/index.html", wait_until="load")
        page.wait_for_function("typeof SW !== 'undefined' && SW.UI && SW.Title && SW.Audio")
        page.wait_for_timeout(700)
        page.evaluate("SW.Title.show()")
        page.wait_for_function("document.getElementById('title')?.classList.contains('open')")
        title_result = page.evaluate("""
          (() => {
            const title = document.getElementById('title');
            const card = title && title.querySelector('.pn');
            const button = title && title.querySelector('.btn');
            return {
              titleVisible: !!title && title.classList.contains('open'),
              titleUsesArtwork: getComputedStyle(title).backgroundImage.includes('title-landscape.webp'),
              titleFrame: !!card && parseFloat(getComputedStyle(card).borderTopWidth) >= 2,
              titleButtonUsable: !!button && button.getBoundingClientRect().height >= 40
            };
          })()
        """)
        page.evaluate("document.getElementById('title').classList.remove('open')")
        page.evaluate("SW.UI.open('settings')")
        page.wait_for_function("document.getElementById('menu')?.classList.contains('open')")
        asset_loaded = page.evaluate("""
          () => new Promise(resolve => {
            const img = new Image();
            img.onload = () => resolve(img.naturalWidth >= 320 && img.naturalHeight >= 180);
            img.onerror = () => resolve(false);
            img.src = 'assets/images/ui/title-landscape.webp?phase30';
          })
        """)
        result = page.evaluate("""
          (() => {
            const menu = document.getElementById('menu');
            const panel = document.getElementById('menu-panel');
            const tab = document.querySelector('#menu-tabs button');
            const menuButton = document.getElementById('menu-btn');
            const panelStyle = getComputedStyle(panel);
            const tabStyle = tab ? getComputedStyle(tab) : null;
            const menuButtonStyle = getComputedStyle(menuButton);
            return {
              menuOpen: !!menu && menu.classList.contains('open'),
              menuPanelStyled: panelStyle.backgroundImage.includes('linear-gradient'),
              tabFrame: !!tabStyle && parseFloat(tabStyle.borderTopWidth) >= 2,
              tabTouchSize: !!tab && tab.getBoundingClientRect().height >= 44,
              menuButtonTouchSize: parseFloat(menuButtonStyle.width) >= 52 && parseFloat(menuButtonStyle.height) >= 52,
              landscapeHintHidden: getComputedStyle(document.getElementById('rotate-hint')).display === 'none'
            };
          })()
        """)
        checks = {"backgroundArtworkLoaded": asset_loaded, **title_result, **result}
        failed = [key for key, value in checks.items() if value is not True]
        if errors or failed:
            print("FAIL Phase 30 visual:", {"checks": checks, "failed": failed, "pageErrors": errors})
            sys.exit(1)
        print("PASS Phase 30 visual:", checks)
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
