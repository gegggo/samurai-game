#!/usr/bin/env python3
"""PR 3: Hooks fuer Progression im echten Spiel pruefen (Set-Boni, Parade, Werkstatt, Kombos)."""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

server = subprocess.Popen([sys.executable, "-m", "http.server", "8131"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = fails = 0


def ok(cond, msg, info=""):
    global checks, fails
    checks += 1
    if not cond:
        fails += 1
        print("FAIL", msg, info)


try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8131/index.html", wait_until="networkidle")
        page.wait_for_timeout(600)
        page.get_by_text("New game").click()
        page.wait_for_timeout(800)

        base = page.evaluate("""() => {
          const P = SW.Progression, I = SW.Inv, D = SW.Data;
          I.bag = {}; I.eq = {}; I.edur = {};
          ['ronin_blade', 'ronin_kabuto', 'ronin_kote', 'ronin_hakama'].forEach(id => I.add(id, 1));
          const eq = ['ronin_blade', 'ronin_kabuto', 'ronin_kote', 'ronin_hakama'].map(id => I.equip(id));
          const fx = {};
          Object.keys(I.eq).forEach(slot => {
            const d = D.itemMap[I.eq[slot]] || {};
            for (const k in (d.fx || {})) fx[k] = (fx[k] || 0) + d.fx[k];
          });
          const sb = P.setBonus(Object.keys(I.eq).map(s => I.eq[s]));
          const b = I.bonus();
          const setsOk = Object.keys(sb.fx).every(k => Math.abs(b[k] - (fx[k] || 0) - sb.fx[k]) < 1e-9);
          return { eq: eq, pieces: sb.counts.ronin, setsOk: setsOk, atk: b.atk, crit: b.crit,
            smithy: P.recipesFor('smithy').length, armorer: P.recipesFor('armorer').length,
            herbalist: P.recipesFor('herbalist').length, recipes: D.recipes.length,
            hasPhase: P.hasPhase('bandit') && !P.hasPhase('wolf'), phase2: P.phaseFor('bandit', .5).name,
            combo: (P.comboFor(['normal', 'normal', 'heavy']) || {}).name };
        }""")
        ok(all(base["eq"]), "Ronin-Teile ausgeruestet", base)
        ok(base["pieces"] == 4, "4 Ronin-Teile erkannt", base)
        ok(base["setsOk"], "Set-Boni stecken in SW.Inv.bonus()", base)
        ok(base["smithy"] + base["armorer"] + base["herbalist"] == base["recipes"], "Jedes Rezept hat eine Station", base)
        ok(base["smithy"] >= 4 and base["armorer"] >= 1 and base["herbalist"] >= 1, "Rezepte je Station", base)
        ok(base["hasPhase"] and base["phase2"] == "angry", "Gegnerphasen-Daten erreichbar", base)
        ok(base["combo"] == "combo_breaker", "Kombo-Erkennung erreichbar", base)

        parry = page.evaluate("""() => {
          const P = SW.Progression, C = SW.Char, f = SW.Skills.fx();
          SW.Inv.eq = {}; SW.Inv.edur = {};
          const want = P.parry().window + f.parry;
          return { got: C.combat().parry, want: want, window: P.parry().window };
        }""")
        ok(abs(parry["got"] - parry["want"]) < 1e-9 and abs(parry["window"] - .22) < 1e-9,
           "Parade-Fenster kommt aus P.parry()", parry)

        # Werkstatt-UI: Schmied und Ruestungsschmied zeigen nur ihre Rezepte.
        page.evaluate("""() => {
          const S = SW.Shop, smith = S.npcs.find(n => n.role === 'smith');
          S.open(smith, true);
        }""")
        page.locator("#shop .shop-t button").filter(has_text="Craft").click()
        page.wait_for_timeout(200)
        smith_rows = page.locator("#shop-body .shop-item-row").count()
        smith_station = page.locator("#shop-body").inner_text()
        page.locator("#shop .shop-h button").click()
        page.evaluate("""() => {
          const S = SW.Shop, armor = S.npcs.find(n => n.role === 'armor');
          S.open(armor, true);
        }""")
        page.locator("#shop .shop-t button").filter(has_text="Craft").click()
        page.wait_for_timeout(200)
        armor_rows = page.locator("#shop-body .shop-item-row").count()
        page.locator("#shop .shop-h button").click()
        ok(smith_rows == base["smithy"], "Schmied zeigt nur Schmiede-Rezepte", (smith_rows, base["smithy"]))
        ok(armor_rows == base["armorer"] and armor_rows >= 1, "Ruestungsschmied zeigt nur Ruestungs-Rezepte", (armor_rows, base["armorer"]))
        ok("Smithy" in smith_station, "Stationsname im Craft-Tab", smith_station[:120])

        # Kombos im echten Weltkampf: normal + heavy = combo_rise.
        seen = []
        page.evaluate("""() => {
          const K = SW.Combat, p = SW.Player;
          const s = K.spots.find(s => s.type === 'bandit' && !s.dead && !s.trial);
          window.__swComboSpot = s;
          if (s) { p.x = s.x - 1.1; p.y = s.y; SW.cam.x = p.x; SW.cam.y = p.y; }
          window.__swFloatRef = SW.WCombat.floats();
        }""")
        page.wait_for_timeout(500)
        page.evaluate("""() => {
          const s = window.__swComboSpot, p = SW.Player;
          if (s) { s.w.hp = s.w.max; p.x = s.x - 1.1; p.y = s.y; SW.WCombat.press('attack'); }
        }""")
        for _ in range(40):
            page.wait_for_timeout(100)
            if page.evaluate("() => !SW.WCombat.debug().pm"):
                break
        page.evaluate("""() => {
          const s = window.__swComboSpot, p = SW.Player;
          if (s) { s.x = p.x + 1; s.y = p.y; SW.WCombat.press('heavy'); }
        }""")
        for _ in range(40):
            page.wait_for_timeout(150)
            txt = page.evaluate("() => (window.__swFloatRef || []).map(f => f.txt)")
            for t in txt:
                if t not in seen:
                    seen.append(t)
            if any("Rising" in t or "Aufsteigender" in t for t in seen):
                break
        ok(any("Rising" in t or "Aufsteigender" in t for t in seen), "Kombo normal+heavy zeigt Text und Schaden", seen[:12])

        # Keine Laufzeitfehler und alte Spielpfade weiter nutzbar.
        ok(not errors, "Keine JS-Fehler", errors[:3])
        browser.close()
except Exception as e:
    fails += 1
    print("FAIL Exception", e)
    raise
finally:
    server.terminate()
    print(f"{checks - fails}/{checks} checks passed")
    if fails:
        sys.exit(1)
