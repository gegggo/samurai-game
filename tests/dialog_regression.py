#!/usr/bin/env python3
"""Dialogsystem (Daten, Ablauf, Antworten, einmalig/wiederholbar, Speichern) und Ninja-Wellen (kein Karma-Zwang, 1-3, 20-Min-Pause)."""
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright

fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name + (" " + str(info) if info and not ok else ""))
    if not ok: fails.append(name)

# 1 Daten: Quest-/NPC-IDs, Sprachen, Sprungziele, Zeilenlaenge, kein Karma bei Wahlquests
D = json.load(open("data/dialogs.json", encoding="utf-8"))["dialogs"]
qs = {q["id"]: q for q in json.load(open("data/quests.json", encoding="utf-8"))["quests"]}
npcs = {n["id"] for n in json.load(open("data/world.json", encoding="utf-8"))["npcs"]}
# Talk scenes may target either one NPC id or a shared NPC role.
roles = {n.get("role") for n in json.load(open("data/world.json", encoding="utf-8"))["npcs"] if n.get("role")}
bad = []
for k, sc in D.items():
    if ":" in k:
        q = k.split(":")[0]
        if q not in qs: bad.append(("quest", k))
        elif qs[q].get("choice") and any("karma" in c for l in sc["lines"] for c in l.get("ch", [])): bad.append(("choice+karma", k))
    trigger = sc.get("trigger") or {}
    if trigger:
        if trigger.get("npc"):
            if trigger["npc"] not in npcs: bad.append(("npc", k))
        elif trigger.get("role"):
            if trigger["role"] not in roles:
                bad.append(("role", k))
        else:
            bad.append(("trigger", k))
    n = len(sc["lines"])
    for i, l in enumerate(sc["lines"]):
        if not (l.get("en") and l.get("de")) or len(l["en"]) > 150 or len(l["de"]) > 150: bad.append(("text", k, i))
        for t in [l.get("to")] + [c.get("to") for c in l.get("ch", [])]:
            if t is not None and not (-1 <= t < n): bad.append(("to", k, i, t))
check("dialogs.json gueltig", not bad, bad[:5])
check("jede Quest hat Szene", all(q + ":accept" in D or q + ":done" in D for q in qs), [q for q in qs if q + ":accept" not in D and q + ":done" not in D])

server = subprocess.Popen([sys.executable, "-m", "http.server", "8130"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 852, "height": 393})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8130/index.html", wait_until="networkidle")
        page.wait_for_timeout(500)
        page.get_by_text("New game").click()
        page.wait_for_timeout(600)
        ev = page.evaluate
        choices = "document.querySelectorAll('#dch button').length>0"
        # Dynamisch bis zur gewuenschten Dialogbedingung weiterschalten.
        def adv(cond, n=30):
            for _ in range(n):
                if ev(cond):
                    return
                page.wait_for_function(
                    "() => document.getElementById('dhint').style.visibility === 'visible' "
                    "|| document.querySelectorAll('#dch button').length > 0",
                    timeout=15000
                )
                ev("document.getElementById('dbox').dispatchEvent(new PointerEvent('pointerdown'))")
                page.wait_for_timeout(150)
            check("Dialogbedingung erreicht", ev(cond))
        # 2 Szene mit Antwort: Beziehung, einmalig, gespeichert, danach Menue
        ev("SW.Quests.open(SW.Shop.npcs.find(n=>n.id==='n_elder'))"); page.wait_for_timeout(300)
        check("Szene startet, pausiert, Zoom", ev("SW.Dialog.active && SW.paused"))
        adv(choices)
        check("Antworten sichtbar", ev("document.querySelectorAll('#dch button').length") == 2)
        rel0 = ev("SW.Relations.get('n_elder')")
        page.click("#dch button:first-child"); page.wait_for_timeout(300)
        adv("!SW.Dialog.active")
        check("Beziehung +2", ev("SW.Relations.get('n_elder')") == rel0 + 2)
        check("Szene endet, Menue offen, gespeichert", ev("!SW.Dialog.active && document.getElementById('dlg').classList.contains('open') && SW.Dialog.dump().includes('talk_elder_intro')"))
        check("einmalig (kein 2. Start)", ev("!SW.Dialog.has('talk_elder_intro')"))
        ev("SW.Quests.close()")
        # 3 wiederholbar ohne Endlosschleife
        ev("SW.Quests.st.elder3='done'; SW.Quests.st.main_glyphs='done'; SW.Dialog.seen.talk_master_intro=1")
        for r in range(2):
            ev("SW.Quests.open(SW.Shop.npcs.find(n=>n.id==='n_master'))"); page.wait_for_timeout(400)
            started = ev("SW.Dialog.active")
            adv(choices)
            page.click("#dch button:last-child"); page.wait_for_timeout(300)
            adv("!SW.Dialog.active")
            check(f"wiederholbare Szene Runde {r+1} ohne Schleife", started and ev("!SW.Dialog.active && document.getElementById('dlg').classList.contains('open')"))
            ev("SW.Quests.close()")
        # 3b Reihenfolge: nach dem Oni zuerst einmalige Reaktion, danach wiederholbare Fragen-Szene
        ev("SW.Quests.st.main_final='done'")
        f1 = ev("SW.Dialog.find(SW.Shop.npcs.find(n=>n.id==='n_master'))"); ev("SW.Dialog.seen.talk_master_after_oni=1")
        f2 = ev("SW.Dialog.find(SW.Shop.npcs.find(n=>n.id==='n_master'))")
        check("Talk-Reihenfolge Meister (after_oni, dann Fragen)", f1 == "talk_master_after_oni" and f2 == "talk_master_questions_expanded", (f1, f2))
        # 4 Ninja-Wellen: Karma egal, 1-3, 20-Min-Pause (Zeit per performance.now verschoben)
        ev("SW.Karma.add && SW.Karma.add('t', 60); window.__off=0; const o=performance.now.bind(performance); performance.now=()=>o()+window.__off")
        cnt = "SW.Combat.spots ? 0 : 0"
        n_amb = lambda: ev("SW.Combat.spotsList ? 0 : 0") if False else ev("(()=>{const K=SW.Combat; return (K.spots||[]).filter(s=>s.amb).length})()")
        check("keine Welle vor 20 Min", n_amb() == 0)
        ev("window.__off=21*60000"); page.wait_for_timeout(700)
        n1 = n_amb()
        check("Welle 1-3 bei Karma +", 1 <= n1 <= 3, n1)
        ev("window.__off=30*60000"); page.wait_for_timeout(400)
        check("keine zweite Welle solange welche leben", n_amb() == n1, n_amb())
        ev("SW.Combat.spots.filter(s=>s.amb).forEach(s=>s.dead=true)"); page.wait_for_timeout(500)
        ev("window.__off=45*60000"); page.wait_for_timeout(400)
        check("nach Tod 20 Min Pause", n_amb() == 0, n_amb())
        ev("window.__off=75*60000"); page.wait_for_timeout(700)
        check("naechste Welle nach Pause", 1 <= n_amb() <= 3, n_amb())
        j = ev("""(()=>{const p=document.createElement('div');SW.Dialog.seen={'main_glyphs:accept':1,'talk_elder_good':1};SW.Menus.journal(p);
          const n=p.querySelectorAll('details').length,t=[...p.querySelectorAll('summary')].map(x=>x.textContent).join('|');const i=p.querySelector('input');i.value='zzzz';i.oninput();
          return [n,t,p.querySelectorAll('details').length]})()""")
        check("Tagebuch: 2 Szenen, Questtitel, Suche filtert", j[0] == 2 and j[2] == 0 and " – " in j[1] and "main_glyphs" not in j[1], j)
        f = ev("""(()=>{SW.Dialog.seen={talk_sailor:1};SW.Karma.v=40;const a=SW.Dialog.find({id:'n_sailor',role:'sailor'});SW.Karma.v=-40;const b=SW.Dialog.find({id:'n_climber',role:'climber'});
          SW.Karma.v=0;SW.Quests.ch.pris1='sell';const c=SW.Dialog.find({id:'n_pris1',role:'prisoner'});SW.Quests.ch.pris1='free';const e=SW.Dialog.find({id:'n_pris1',role:'prisoner'});delete SW.Quests.ch.pris1;return [a,b,c,e]})()""")
        check("Karma-Szenen + Entscheidungs-Szenen greifen", f == ["talk_sailor_good", "talk_climber_bad", "talk_pris1_sell", "talk_pris1_free"], f)
        check("keine JS-Fehler", not errors, errors[:3])
        browser.close()
finally:
    server.terminate()
sys.exit(1 if fails else 0)
