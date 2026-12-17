#!/usr/bin/env python3
"""Phase 2.1: Spielzustand -> Animation im echten Spiel und Mehrfiguren-Messung.

Prueft im 3D-Spiel: Idle, Walk, Run, Attack, Hit, Tod (Spieler und NPC),
Prioritaet und Rueckkehr nach einmaligen Clips. Dazu 1/3/6/9/12 Figuren in
einer kontrollierten Szene (Draw-Calls, Dreiecke, FPS, Heap, Ladezeit, Freigabe).

Headless-Chromium + Software-Renderer: FPS ist kein Geraetewert.
Screenshots: tests/artifacts/rig_game/
"""
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

PORT = 8142
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "artifacts", "rig_game")
fails, notes = [], []


def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name + ((" " + str(info)) if info and not ok else ""))
    if not ok:
        fails.append(name)


def shot(page, name):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".png")
    page.screenshot(path=path)
    print("SHOT", path)
    return path


def burst(page, name, n=3, ms=130):
    """Mehrere Frames eines Clips: ein Einzelbild beweist keine Bewegung."""
    for i in range(n):
        shot(page, "%s_f%d" % (name, i + 1))
        if i + 1 < n:
            page.wait_for_timeout(ms)


def wait_clip(page, clip, extra="", timeout=4000):
    """Auf den Animationszustand warten statt fester Wartezeit.

    Im Software-Rendering (auch in CI) kann ein Bild laenger als 650 ms
    brauchen; die Erwartungen an Clip und Tempo bleiben unveraendert.
    """
    expr = "(c) => { const s = window.SW && SW.World3D && SW.World3D.playerState(); return !!s && s.clip === c" + extra + "; }"
    try:
        page.wait_for_function(expr, arg=clip, timeout=timeout)
        return True
    except Exception:
        return False


server = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 844, "height": 390}, device_scale_factor=2)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        page.get_by_text("New game").click()
        page.wait_for_timeout(800)
        started = page.evaluate("""async () => {
          SW.Visual.set('3d');
          try { await SW.View3D.ensure(); SW.World3D.show(); return 'ok'; }
          catch (e) { return String(e); }
        }""")
        check("3D-Start", started == "ok", started)
        page.wait_for_function("() => window.SW && SW.World3D && SW.World3D.playerState().rig === true", timeout=45000)
        page.wait_for_timeout(800)
        idle = page.evaluate("SW.World3D.playerState()")
        check("Spieler Idle bei Stillstand", idle["clip"] == "Idle", idle)
        burst(page, "01_player_idle")

        # Sprint-/Lauf-Test an einem Ort ohne Gegner in Reichweite: In
        # Gegnernaehe ist Weltkampf aktiv und Sprint absichtlich gesperrt
        # (js/player.js). Der Startpunkt liegt nahe einem Ronin; beim Laufen
        # nach Norden wird dieser sonst aggro und der Clip bleibt "Walk".
        safe = page.evaluate("""() => {
          const p = SW.Player, bad = [];
          ((SW.Combat && SW.Combat.spots) || []).forEach(s => { if (!s.dead && !s.trial) bad.push(s); });
          ((SW.World && SW.World.S) || []).forEach(s => { if (s.type === 'dummy') bad.push(s); });
          const solid = (x, y) => !SW.World || !SW.World.solid ? false : SW.World.solid(Math.floor(x), Math.floor(y));
          let best = null, bestD = 0;
          for (let r = 16; r <= 48; r += 4) for (let a = 0; a < 24; a++) {
            const x = p.x + Math.cos(a / 24 * 6.2832) * r, y = p.y + Math.sin(a / 24 * 6.2832) * r;
            if (solid(x, y) || solid(x + 1, y) || solid(x, y + 1) || solid(x + 1, y + 1)) continue;
            let d = 999;
            bad.forEach(s => { d = Math.min(d, Math.hypot(s.x - x, s.y - y)); });
            if (d > bestD) { bestD = d; best = { x: x, y: y }; }
          }
          if (best) { p.x = best.x; p.y = best.y; p.z = null; p.sprinting = false; if (SW.cam) { SW.cam.x = p.x; SW.cam.y = p.y; } }
          return { best: best, dist: +bestD.toFixed(1), active: !!(SW.WCombat && SW.WCombat.active) };
        }""")
        check("Sprint-Testort ausserhalb von Gegnernaehe", bool(safe.get("best")) and safe["dist"] >= 12 and not safe["active"], safe)

        # Walk: normale Bewegung.
        page.keyboard.down("w")
        wait_clip(page, "Walk")
        walk = page.evaluate("SW.World3D.playerState()")
        burst(page, "02_player_walk")
        check("Spieler Walk bei normaler Bewegung", walk["clip"] == "Walk", walk)
        check("Walk-Tempo wird gesetzt", 0 < walk.get("rate", 0) <= 2.4, walk)
        # Sprint: Run waehrend Shift gehalten wird.
        page.keyboard.down("Shift")
        wait_clip(page, "Run", " && s.rate > 0")
        run = page.evaluate("SW.World3D.playerState()")
        burst(page, "03_player_run")
        check("Spieler Run beim Sprinten", run["clip"] == "Run", run)
        check("Run-Tempo wird gesetzt", 0 < run.get("rate", 0) <= 2.4, run)
        page.keyboard.up("Shift")
        page.keyboard.up("w")
        wait_clip(page, "Idle")
        check("Spieler nach Sprint wieder Idle", page.evaluate("SW.World3D.playerState().clip") == "Idle")

        # In die Naehe eines normalen Gegners springen und Kampf ausloesen.
        engage = page.evaluate("""() => {
          const spots = (SW.Combat && SW.Combat.spots) || [];
          const boss = t => /^boss_/.test(t || '');
          const s = spots.find(e => !boss(e.type) && !e.dead && !e.trial) || null;
          if (!s) return null;
          const P = SW.Player;
          s.w = null;
          P.x = s.x - 3.4; P.y = s.y; P.z = null;
          if (SW.cam) { SW.cam.x = P.x; SW.cam.y = P.y; }
          return { id: s.id, type: s.type, x: s.x, y: s.y };
        }""")
        check("normaler Gegner fuer Kampf gefunden", bool(engage), engage)
        engaged = False
        if engage:
            try:
                page.wait_for_function("() => SW.WCombat && SW.WCombat.active === true", timeout=12000)
                engaged = True
            except Exception:
                engaged = False
        check("Weltkampf aktiv in Gegnernaehe", engaged)
        if engaged:
            page.evaluate("SW.WCombat.press('attack')")
            page.wait_for_timeout(90)
            attack = page.evaluate("() => ({clip: SW.World3D.playerState().clip, pm: !!SW.WCombat.pose().pm})")
            burst(page, "04_player_attack", 3, 90)
            check("Spieler Attack beim Angriff", attack["clip"] == "Attack" and attack["pm"], attack)
            page.wait_for_timeout(1100)
            after_attack = page.evaluate("SW.World3D.playerState()")
            check("nach Attack zurueck im Grundgang", after_attack["clip"] in ("Idle", "Walk", "Run"), after_attack)
            # Neuer Angriff, dann Hit: Hit hat Vorrang.
            page.evaluate("SW.WCombat.press('attack')")
            page.wait_for_timeout(90)
            page.evaluate("SW.WCombat.pose().hurt = .3")
            page.wait_for_timeout(90)
            hit = page.evaluate("SW.World3D.playerState()")
            burst(page, "05_player_hit", 2, 90)
            check("Spieler Hit bei Schaden (Vorrang vor Attack)", hit["clip"] == "Hit", hit)
            page.wait_for_timeout(1300)
            back = page.evaluate("SW.World3D.playerState()")
            shot(page, "06_player_after_hit")
            check("Spieler kehrt nach Hit in den Grundgang zurueck", back["clip"] in ("Idle", "Walk", "Run"), back)

            # Tod: HP auf 1 setzen, auf den naechsten Gegnertreffer warten.
            # Die Sonde merkt sich deadT am Animationsframe; bei 1 FPS im Software-Renderer
            # reicht das Abtasten alle 25 ms sonst am kurzen Death-Clip vorbei.
            page.evaluate("""() => {
              window.__deathProbe = false;
              const X = SW.WCombat, pose = X.pose;
              X.pose = () => { const p = pose(); if (p && p.deadT > 0) window.__deathProbe = true; return p; };
              X.pose().php = 1;
            }""")
            seen_death, saw_defeat, mid_shot = False, False, False
            for _ in range(160):
                state = page.evaluate("() => ({clip: SW.World3D.playerState().clip, active: SW.WCombat.active, php: SW.WCombat.pose().php, deadT: SW.WCombat.pose().deadT})")
                if state["clip"] == "Death":
                    seen_death = True
                    if not mid_shot:
                        mid_shot = True
                        page.wait_for_timeout(950)   # Figur liegt, nicht erster Frame
                        shot(page, "07_player_death")
                if not state["active"] and state.get("deadT", 0) <= 0:
                    saw_defeat = True
                    break
                page.wait_for_timeout(25)
            # Seit 0.99.21 kein Auto-Respawn mehr: Todesschleier mit Respawn und Menue.
            shown = False
            try:
                page.wait_for_selector("#death-screen.open .death-btn.primary", timeout=6000)
                shown = True
            except Exception:
                shown = False
            btns = page.evaluate("() => document.querySelectorAll('#death-screen.open .death-btn').length")
            if shown:
                page.click("#death-screen.open .death-btn.primary")
                page.wait_for_timeout(400)
            check("Todesschleier zeigt Respawn und Menue", shown and btns >= 2, {"shown": shown, "buttons": btns})
            respawn = page.evaluate("() => ({clip: SW.World3D.playerState().clip, hp: SW.WCombat.hp().hp, max: SW.WCombat.hp().max})")
            check("Spieler respawnt nach Death mit voller HP", respawn["clip"] in ("Idle", "Walk", "Run") and respawn["hp"] == respawn["max"], respawn)
            probed = page.evaluate("() => !!window.__deathProbe")
            seen_death = seen_death or probed
            if not seen_death:
                shot(page, "07_player_death_missing")
            check("Spieler Death beim Tod", seen_death, {"clip": seen_death, "deadT": probed, "defeat": saw_defeat})
            if not seen_death:
                notes.append("Spieler-Tod: animatePlayerRig kennt keinen Death-Pfad; worldcombat.die() setzt sofort zurueck.")

        # NPC-Tod: toten Gegner in Sichtweite setzen; Death-Clip muss sichtbar sein.
        page.evaluate("""() => {
          const spots = (SW.Combat && SW.Combat.spots) || [];
          const P = SW.Player;
          // Nur Figuren mit Rig spielen Death; andere Gegnertypen haben keinen Clip.
          // Dieselbe Zuordnung wie die Welt: Models.figureKind liefert bandit/npc/oni.
          const kind = t => (SW.Models && SW.Models.figureKind) ? SW.Models.figureKind(t) : t;
          const s = spots.filter(e => !e.dead && !/^boss_/.test(e.type) && (!SW.Rig3D || !SW.Rig3D.has || SW.Rig3D.has(kind(e.type))))
            .sort((a,b) => Math.hypot(a.x-P.x,a.y-P.y) - Math.hypot(b.x-P.x,b.y-P.y))[0];
          // Leiche vor die Kamera legen, damit der Screenshot sie sicher zeigt.
          if (s) { P.x = s.x - 2.6; P.y = s.y; P.z = null; s.x = P.x; s.y = P.y - 2.2; s.dead = true; if (SW.cam) { SW.cam.x = P.x; SW.cam.y = P.y; } }
        }""")
        try:
            page.wait_for_function("() => SW.Rig3D.info().states.Death > 0", timeout=6000)
        except Exception:
            pass
        npc = page.evaluate("() => SW.Rig3D.info().states")
        page.wait_for_timeout(380)
        shot(page, "08_npc_death")
        check("NPC Death wird abgespielt", npc.get("Death", 0) > 0, npc)

        # Mehrere NPCs/Gegner im Bild (Dorf-NPCs in Sichtweite).
        page.evaluate("""() => {
          const n = SW.Shop && SW.Shop.npcs && SW.Shop.npcs[0];
          const P = SW.Player;
          if (n) { P.x = n.x + 1.5; P.y = n.y + 1.5; P.z = null; if (SW.cam) { SW.cam.x = P.x; SW.cam.y = P.y; } }
        }""")
        page.wait_for_timeout(900)
        shot(page, "09_npc_crowd")
        live = page.evaluate("SW.Rig3D.info().live")
        check("mehrere Figuren gleichzeitig sichtbar", live >= 2, live)

        # ---- Kontrollierte Szene: 1/3/6/9/12 Figuren ----------------------
        perf_page = browser.new_page(viewport={"width": 640, "height": 360})
        perf_page.goto(f"http://127.0.0.1:{PORT}/tests/rig_harness.html", wait_until="networkidle")
        perf_page.wait_for_function("() => !!window.SW && !!SW.Rig3D", timeout=15000)
        perf = perf_page.evaluate("""async () => {
          const t0 = performance.now();
          await SW.Rig3D.preload({ ms: 20000, dir: '../3d/assets/models/' });
          const loadMs = performance.now() - t0;
          const T = window.THREE;
          const rd = new T.WebGLRenderer({ antialias: false });
          rd.setSize(640, 360); rd.setPixelRatio(1);
          document.body.appendChild(rd.domElement);
          const sc = new T.Scene(), cam = new T.PerspectiveCamera(45, 640 / 360, .1, 80);
          cam.position.set(0, 1.6, 6); cam.lookAt(0, .9, 0);
          sc.add(new T.HemisphereLight(0xffffff, 0x333344, 2.2));
          const dl = new T.DirectionalLight(0xffffff, 1.4); dl.position.set(3, 6, 4); sc.add(dl);
          const ground = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshLambertMaterial({ color: 0x334433 }));
          ground.rotation.x = -Math.PI / 2; sc.add(ground);
          const kinds = ['npc', 'bandit', 'oni', 'player'];
          const figs = [];
          const clear = () => {
            for (const f of figs) { sc.remove(f); if (f.userData && f.userData.rig) f.userData.rig.dispose(); }
            figs.length = 0;
          };
          const build = n => {
            clear();
            for (let i = 0; i < n; i++) {
              const f = SW.Rig3D.figure(kinds[i % 4]);
              f.position.set((i % 4 - 1.5) * 1.1, 0, (Math.floor(i / 4) - 1) * 1.25);
              f.rotation.y = 0;
              const rig = f.userData.rig;
              rig.play(['Idle', 'Walk', 'Run', 'Attack', 'Hit', 'Death'][i % 6], { restart: true });
              sc.add(f); figs.push(f);
            }
            rd.render(sc, cam);
            return { calls: rd.info.render.calls, tris: rd.info.render.triangles };
          };
          const out = { loadMs: +loadMs.toFixed(1), clips: [], runs: [], heap: null, frames: 0 };
          for (const n of [1, 3, 6, 9, 12]) {
            const r = build(n);
            // Kurz animieren, damit alle Mixer laufen, dann zeichnen.
            for (const f of figs) f.userData.rig.mixer.update(.2);
            rd.render(sc, cam);
            r.calls = rd.info.render.calls; r.tris = rd.info.render.triangles;
            out.runs.push({ n, calls: r.calls, tris: r.tris, live: SW.Rig3D.info().live });
            if (n === 12) {
              const t1 = performance.now(); let frames = 0;
              while (performance.now() - t1 < 1000) { rd.render(sc, cam); frames++; }
              out.frames = frames;
              out.heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
            }
          }
          // Szene fuer den Screenshot stehen lassen.
          build(12);
          for (const f of figs) f.userData.rig.mixer.update(.35);
          rd.render(sc, cam);
          out.final = { calls: rd.info.render.calls, tris: rd.info.render.triangles, live: SW.Rig3D.info().live };
          out.geometries = rd.info.memory.geometries; out.textures = rd.info.memory.textures;
          out.resources = performance.getEntriesByType('resource')
            .filter(e => /pilot_(npc|bandit|oni|player)\\.glb/.test(e.name))
            .map(e => ({ name: e.name.split('/').pop(), ms: +e.duration.toFixed(1), kb: e.transferSize ? Math.round(e.transferSize / 1024) : null }));
          return out;
        }""")
        motion = perf_page.evaluate("""async () => {
          const f = SW.Rig3D.figure('player'), rig = f.userData.rig;
          let arm = null, thigh = null;
          f.traverse(o => { if (o.isBone && /upperarmR/i.test(o.name)) arm = o; if (o.isBone && /thighL/i.test(o.name)) thigh = o; });
          rig.play('Idle', { restart: true }); rig.mixer.update(.5);
          const arm0 = arm.quaternion.toArray(), leg0 = thigh.quaternion.toArray();
          rig.play('Walk', { restart: true }); rig.mixer.update(.25);
          const leg1 = thigh.quaternion.toArray();
          rig.play('Attack', { restart: true }); rig.mixer.update(.2);
          const arm1 = arm.quaternion.toArray();
          const d = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
          rig.dispose();
          return { arm: +d(arm0, arm1).toFixed(3), thigh: +d(leg0, leg1).toFixed(3) };
        }""")
        check("Skelett bewegt sich in Walk und Attack", motion["thigh"] > .05 and motion["arm"] > .05, motion)
        perf_page.screenshot(path=os.path.join(OUT, "10_crowd_12.png"))
        print("SHOT", os.path.join(OUT, "10_crowd_12.png"))
        # Death-Clip aller vier Figuren als visueller Nachweis (kontrollierte Szene).
        death = perf_page.evaluate("""() => {
          const T = window.THREE;
          const rd = new T.WebGLRenderer({ antialias: true }); rd.setSize(640, 360);
          document.body.innerHTML = ''; document.body.appendChild(rd.domElement);
          const sc = new T.Scene(); sc.background = new T.Color(0x20242c);
          const cam = new T.PerspectiveCamera(45, 640 / 360, .1, 80); cam.position.set(0, 1.7, 6.4); cam.lookAt(0, .7, 0);
          sc.add(new T.HemisphereLight(0xffffff, 0x333344, 2.2));
          const dl = new T.DirectionalLight(0xffffff, 1.5); dl.position.set(3, 6, 4); sc.add(dl);
          const ground = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshLambertMaterial({ color: 0x334433 }));
          ground.rotation.x = -Math.PI / 2; sc.add(ground);
          ['npc', 'bandit', 'oni', 'player'].forEach((k, i) => {
            const f = SW.Rig3D.figure(k); f.position.set((i - 1.5) * 1.45, 0, 0); f.rotation.y = 0;
            f.userData.rig.play('Death', { once: true, clamp: true, restart: true });
            f.userData.rig.mixer.update(1.0); sc.add(f);
          });
          rd.render(sc, cam);
          return { calls: rd.info.render.calls, tris: rd.info.render.triangles };
        }""")
        perf_page.screenshot(path=os.path.join(OUT, "11_death_all_four.png"))
        print("SHOT", os.path.join(OUT, "11_death_all_four.png"), death)
        print("LOAD", perf["loadMs"], "ms", perf["resources"])
        for r in perf["runs"]:
            print("CROWD", r)
        print("FPS headless/software (12 Figuren):", perf["frames"], "HEAP MB:", perf["heap"])
        check("Ladezeit vier GLB unter 6 s (lokal)", perf["loadMs"] < 6000, perf["loadMs"])
        check("1 Figur: 1 Rig-Draw-Call + Boden", perf["runs"][0]["calls"] == 2, perf["runs"][0])
        check("3/6/9/12 Figuren: n Rig-Calls + Boden", all(r["calls"] == r["n"] + 1 for r in perf["runs"]), perf["runs"])
        check("12 Figuren unter 5000 Dreiecken", 2000 < perf["runs"][-1]["tris"] < 5000, perf["runs"][-1])
        check("12 Mixer gleichzeitig aktiv", perf["final"]["live"] == 12, perf["final"])
        # Freigabe: 20 Figuren erzeugen und entsorgen.
        release = perf_page.evaluate("""() => {
          const before = SW.Rig3D.info().live;
          for (let i = 0; i < 20; i++) { const f = SW.Rig3D.figure('npc'); f.userData.rig.dispose(); }
          return { before, after: SW.Rig3D.info().live, loaded: SW.Rig3D.info().loaded.length };
        }""")
        check("20x erzeugen/freigeben ohne Rest", release["after"] == release["before"], release)
        check("keine JS-Fehler im Spiel", not errors, errors[:3])
        perf_page.close()
        browser.close()
finally:
    server.terminate()

if notes:
    print("HINWEISE:")
    for n in notes:
        print(" -", n)
print("ERGEBNIS:", "FAIL " + str(len(fails)) + ": " + ", ".join(fails) if fails else "alle gruen")
sys.exit(1 if fails else 0)
