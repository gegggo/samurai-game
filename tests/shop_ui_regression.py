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
        # Software-Rendering in der VM kann den ersten Seitenaufbau ueber 30 s ziehen;
        # 90 s wie in tests/regression.py, alle Pruefungen bleiben unveraendert.
        page.goto("http://127.0.0.1:8129/index.html", wait_until="networkidle", timeout=90000)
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
        craft = page.evaluate("""() => {
          const S = SW.Shop, I = SW.Inv, out = {};
          const general = S.npcs.find(n => n.role === 'general');
          const smith = S.npcs.find(n => n.role === 'smith');
          const r = SW.Data.recipes.find(x => x.id === 'yamabushi_wraps');
          out.recipe = !!r;
          S.open(general, true);
          out.craftTab = [...document.querySelectorAll('#shop .shop-t button')].some(b => /Craft|Herstellen/.test(b.textContent));
          I.coins = 10000; I.bag.herb = 10; I.bag.wood = 10; delete I.bag.yamabushi_wraps;
          const before = { coins: I.coins, herb: I.bag.herb, wood: I.bag.wood };
          out.crafted = S.craft(r, 1) === true && (I.bag.yamabushi_wraps || 0) === 1;
          out.cost = I.coins === before.coins - S.recipePrice(r) && I.bag.herb === before.herb - 5 && I.bag.wood === before.wood - 2;
          S.cur = smith;
          out.wrongStation = S.craft(r, 1) === false && (I.bag.yamabushi_wraps || 0) === 1;
          S.cur = null;
          out.noStation = S.craft(r, 1) === false && (I.bag.yamabushi_wraps || 0) === 1;
          // Fehlschlag beim Einlagern darf Muenzen und Rohstoffe nicht verbrauchen.
          S.cur = general; I.coins = 10000; I.bag.herb = 10; I.bag.wood = 10; delete I.bag.yamabushi_wraps;
          const add = I.add;
          I.add = (id, n, d) => id === 'yamabushi_wraps' ? false : add(id, n, d);
          out.atomic = S.craft(r, 1) === false && I.coins === 10000 && I.bag.herb === 10 && I.bag.wood === 10 && !I.bag.yamabushi_wraps;
          I.add = add;
          S.close();
          const sage = S.npcs.find(n => n.id === 'n_sage');
          SW.Time.h = 12; SW.Karma.v = 0;
          out.sageReachable = !!sage && S.on(sage) === true;
          out.sageQuest = !!SW.Quests && SW.Quests.status('sage1') === 'avail';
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
        page.wait_for_function("() => !SW.Loader.isOn()", timeout=10000)
        tabs = page.evaluate("""() => {
          if (SW.Visual.mode !== 'lite') SW.Visual.set('lite');
          SW.UI.open('settings');
          const lite = [...document.querySelectorAll('#menu-tabs button')].map(b => b.dataset.k);
          const started = SW.Loader.switchTo('pixel');
          const pixel = [...document.querySelectorAll('#menu-tabs button')].map(b => b.dataset.k);
          const boot = document.getElementById('boot');
          const buttons = [...document.querySelectorAll('[data-visual]')];
          const loaderShown = SW.Loader.isOn() && boot.classList.contains('on');
          const buttonsLocked = buttons.length === 3 && buttons.every(b => b.disabled && b.getAttribute('aria-disabled') === 'true');
          const switching = SW.Visual.isSwitching() && SW.Visual.state().target === 'pixel';
          const blocked = SW.Loader.switchTo('lite') === false && SW.Visual.set('lite') === false;
          const stillShown = SW.Loader.isOn() && SW.Visual.isSwitching() && SW.Visual.mode === 'pixel';
          return {
            liteHasExtra: lite.includes('character') || lite.includes('karma'),
            pixelHasCharacter: pixel.includes('character'),
            pixelHasKarma: pixel.includes('karma'),
            pixelHasSkilltree: pixel.includes('skilltree'),
            started, loaderShown, buttonsLocked, switching, blocked, stillShown
          };
        }""")
        page.wait_for_timeout(2500)
        mid_switch = page.evaluate("""() => {
          const buttons = [...document.querySelectorAll('[data-visual]')];
          return {
            on: SW.Loader.isOn(),
            bootOn: document.getElementById('boot').classList.contains('on'),
            switching: SW.Visual.isSwitching(),
            mode: SW.Visual.mode,
            locked: buttons.length === 3 && buttons.every(b => b.disabled)
          };
        }""")
        page.wait_for_timeout(2300)
        loader_hidden = page.evaluate("""() => {
          const buttons = [...document.querySelectorAll('[data-visual]')];
          return !SW.Loader.isOn() && !document.getElementById('boot').classList.contains('on') &&
            SW.Visual.mode === 'pixel' && !SW.Visual.isSwitching() &&
            buttons.length === 3 && buttons.every(b => !b.disabled && b.getAttribute('aria-disabled') === 'false');
        }""")
        browser.close()
        checks = {
          "single general trader sells herbs and goods": result.get("herbMerchantRemoved") and result.get("goodsAndHerbsCombined"),
          "armor can only be purchased once": result.get("uniqueArmorPurchase"),
          "general trader crafts herbalist recipes (Yamabushi wraps)": craft.get("recipe") and craft.get("craftTab") and craft.get("crafted") and craft.get("cost"),
          "crafting needs the matching station": craft.get("wrongStation") and craft.get("noStation"),
          "failed craft refunds coins and resources": craft.get("atomic"),
          "sage is reachable without a karma gate": craft.get("sageReachable") and craft.get("sageQuest"),
          "buy item has icon and fixed multi-line layout": armor_ui["row"] and armor_ui["icon"] and armor_ui["noQuantity"] and armor_ui["grid"] and armor_ui["wrapped"],
          "sell rows show item icons": sell_icon,
          "repair rows show item icons": repair_icon,
          "Character and Karma live inside the Skilltree tab (no own tabs)": not tabs["liteHasExtra"] and not tabs["pixelHasCharacter"] and not tabs["pixelHasKarma"] and tabs["pixelHasSkilltree"],
          "Lite-to-Pixel switch shows the loading overlay for the minimum duration": tabs["started"] and tabs["loaderShown"] and tabs["buttonsLocked"] and tabs["switching"] and tabs["blocked"] and tabs["stillShown"] and mid_switch["on"] and mid_switch["bootOn"] and mid_switch["switching"] and mid_switch["locked"] and mid_switch["mode"] == "pixel" and loader_hidden,
          "second mode switch during the loading overlay is rejected": tabs["blocked"] and tabs["stillShown"] and (not tabs["loaderShown"] or tabs["buttonsLocked"]),
          "no runtime errors": not errors
        }
        for name, ok in checks.items():
            print(("PASS " if ok else "FAIL ") + name)
        if not all(checks.values()):
            print(result, armor_ui, tabs, mid_switch, errors)
            raise SystemExit(1)
finally:
    server.terminate()
    server.wait()
