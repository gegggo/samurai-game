#!/usr/bin/env python3
"""Händler-UI, Einzelkauf, Item-Icons, Pixel-Tabs und Grafikwechsel prüfen."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen([sys.executable, "-m", "http.server", "8129"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8129/index.html", wait_until="networkidle")
        page.wait_for_timeout(500)
        page.get_by_text("New game").click()
        page.wait_for_timeout(500)
        result = page.evaluate("""() => {
          const S = SW.Shop, I = SW.Inv, out = {};
          const armor = S.npcs.find(n => n.role === 'armor');
          const general = S.npcs.find(n => n.role === 'general');
          out.herbMerchantRemoved = S.npcs.filter(n => n.role === 'herb').length === 0;
          out.goodsAndHerbsCombined = !!general && S.list('general').includes('herb');
          out.uniqueArmorPurchase = false;
          if (armor) {
            S.cur = armor; I.coins = 999999; I.bag.hat_straw = 0;
            const first = S.buy('hat_straw', 1), amount = I.bag.hat_straw || 0;
            const second = S.buy('hat_straw', 1);
            out.uniqueArmorPurchase = first === true && amount === 1 && second === false && I.bag.hat_straw === 1;
            S.cur = null;
          }
          return out;
        }""")
        page.evaluate("""() => {
          SW.Dialog.load(Object.keys(SW.Data.dialogs));
          const npc = SW.Shop.npcs.find(n => n.role === 'armor');
          SW.Shop.open(npc);
        }""")
        armor_ui = page.evaluate("""() => {
          const row = [...document.querySelectorAll('#shop-body .shop-item-row')].find(e => e.textContent.includes('Straw Hat'));
          return {
            row: !!row,
            icon: !!(row && row.querySelector('.shop-item-icon, .shop-item-glyph')),
            noQuantity: !!(row && !row.querySelector('.shop-quantity')),
            grid: !!(row && getComputedStyle(row).display === 'grid'),
            wrapped: !!(row && [...row.querySelectorAll('.shop-item-description')].some(e => getComputedStyle(e).whiteSpace === 'normal'))
          };
        }""")
        page.locator("#shop .shop-t button").nth(1).click()
        sell_icon = page.locator("#shop-body .shop-item-row .shop-item-icon, #shop-body .shop-item-row .shop-item-glyph").count() > 0
        page.locator("#shop .shop-h button").click()
        page.evaluate("""() => {
          const I = SW.Inv, S = SW.Shop, smith = S.npcs.find(n => n.role === 'smith');
          I.eq.main = 'katana_steel';
          I.edur.main = 1;
          S.open(smith);
        }""")
        page.locator("#shop .shop-t button").filter(has_text="Repair").click()
        repair_icon = page.locator("#shop-body .shop-item-row .shop-item-icon, #shop-body .shop-item-row .shop-item-glyph").count() > 0
        page.locator("#shop .shop-h button").click()
        page.wait_for_timeout(4300)
        tabs = page.evaluate("""() => {
          if (SW.Visual.mode !== 'lite') SW.Visual.set('lite');
          SW.UI.open('settings');
          const lite = [...document.querySelectorAll('#menu-tabs button')].map(b => b.dataset.k);
          SW.Visual.set('pixel');
          const pixel = [...document.querySelectorAll('#menu-tabs button')].map(b => b.dataset.k);
          const loading = document.getElementById('loading');
          const loaderShown = !loading.classList.contains('done');
          SW.Visual.set('lite');
          const interruptedHidden = loading.classList.contains('done');
          SW.Visual.set('pixel');
          return {
            liteHasExtra: lite.includes('character') || lite.includes('karma'),
            pixelHasCharacter: pixel.includes('character'),
            pixelHasKarma: pixel.includes('karma'),
            pixelHasSkilltree: pixel.includes('skilltree'),
            loaderShown: loaderShown,
            interruptedTransitionResets: interruptedHidden,
            secondTransitionShown: !loading.classList.contains('done')
          };
        }""")
        page.wait_for_timeout(2700)
        loader_hidden = page.evaluate("() => document.getElementById('loading').classList.contains('done')")
        browser.close()
        checks = {
          "single general trader sells herbs and goods": result.get("herbMerchantRemoved") and result.get("goodsAndHerbsCombined"),
          "armor can only be purchased once": result.get("uniqueArmorPurchase"),
          "buy item has icon and fixed multi-line layout": armor_ui["row"] and armor_ui["icon"] and armor_ui["noQuantity"] and armor_ui["grid"] and armor_ui["wrapped"],
          "sell rows show item icons": sell_icon,
          "repair rows show item icons": repair_icon,
          "Character and Karma live inside the Skilltree tab (no own tabs)": not tabs["liteHasExtra"] and not tabs["pixelHasCharacter"] and not tabs["pixelHasKarma"] and tabs["pixelHasSkilltree"],
          "Lite-to-Pixel loading overlay lasts about 2.5s": tabs["loaderShown"] and loader_hidden,
          "interrupted mode switch restores the loading overlay state": tabs["interruptedTransitionResets"] and tabs["secondTransitionShown"],
          "no runtime errors": not errors
        }
        for name, ok in checks.items():
            print(("PASS " if ok else "FAIL ") + name)
        if not all(checks.values()):
            print(result, armor_ui, tabs, errors)
            raise SystemExit(1)
finally:
    server.terminate()
    server.wait()
