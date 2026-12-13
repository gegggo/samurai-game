#!/usr/bin/env python3
"""Animations-Pilot zur Laufzeit: GLTFLoader, Skelett, sechs Clips, Wechsel, Kopien, Freigabe."""
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright

fails = []
def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name + ((" " + str(info)) if info and not ok else ""))
    if not ok:
        fails.append(name)

server = subprocess.Popen([sys.executable, "-m", "http.server", "8131"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 844, "height": 390})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:8131/tests/rig_harness.html", wait_until="networkidle")
        page.wait_for_function("() => !!window.SW && !!SW.Rig3D", timeout=15000)
        info = page.evaluate("""async () => {
          const out = {};
          out.pre = await SW.Rig3D.preload({ ms: 15000, dir: '../3d/assets/models/' });
          out.info = SW.Rig3D.info();
          const g = SW.Rig3D.figure('npc');
          out.figure = !!g;
          out.clips = g && g.userData.rig ? g.userData.rig.clips.slice() : [];
          const rig = g && g.userData.rig;
          out.states = [];
          if (rig) {
            for (const name of ['Idle','Walk','Run','Attack','Hit','Death']) {
              rig.play(name, { restart: true });
              rig.mixer.update(0.05);
              out.states.push([name, rig.state(), +rig.time().toFixed(3)]);
            }
            rig.revive();
            out.revived = rig.state();
          }
          // Sechs Figuren gleichzeitig: jede braucht ein eigenes Skelett.
          const figs = [];
          for (let i = 0; i < 6; i++) figs.push(SW.Rig3D.figure(i % 2 ? 'bandit' : 'oni'));
          out.multi = figs.filter(Boolean).length;
          const boneLists = figs.map(f => {
            let b = null; f.traverse(o => { if (!b && o.isSkinnedMesh) b = o.skeleton.bones; }); return b;
          });
          out.shared = boneLists.some((b, i) => b && boneLists.some((c, j) => i !== j && c && b[0] === c[0]));
          out.bones = boneLists.map(b => b ? b.length : 0);
          out.drawcalls = figs.map(f => { let n = 0; f.traverse(o => { if (o.isMesh) n++; }); return n; });
          const snap = () => boneLists[0] ? boneLists[0].map(b => b.quaternion.toArray().join(',')).join('|') : '';
          const before = snap();
          figs[0].userData.rig.play('Run', { restart: true });
          figs[0].userData.rig.mixer.update(0.3);
          out.moved = !!before && before !== snap();
          out.liveBefore = SW.Rig3D.info().live;
          // Zeichnen zaehlen: 1 SkinnedMesh je Figur, keine zusaetzlichen Draw-Calls.
          const T = window.THREE;
          const rd = new T.WebGLRenderer({ antialias: false });
          rd.setSize(320, 180);
          const sc = new T.Scene(), cam = new T.PerspectiveCamera(45, 320 / 180, .1, 50);
          cam.position.set(0, 1, 4);
          sc.add(new T.HemisphereLight(0xffffff, 0x444444, 2));
          const clear = () => {
            while (sc.children.length > 1) {
              const o = sc.children[1]; sc.remove(o);
              if (o.userData && o.userData.rig) o.userData.rig.dispose();
            }
          };
          const measure = n => {
            clear();
            for (let i = 0; i < n; i++) {
              const f = SW.Rig3D.figure(i % 2 ? 'bandit' : 'oni');
              f.position.x = (i - n / 2) * 1.2; sc.add(f);
            }
            rd.render(sc, cam);
            return { calls: rd.info.render.calls, tris: rd.info.render.triangles };
          };
          out.render1 = measure(1);
          out.render12 = measure(12);
          clear();
          rd.dispose();
          // 20-mal laden und freigeben: kein Mixer darf uebrig bleiben.
          for (let i = 0; i < 20; i++) { const f = SW.Rig3D.figure('npc'); f.userData.rig.dispose(); }
          out.liveAfterLoads = SW.Rig3D.info().live;
          const again = SW.Rig3D.figure('npc');
          out.stillWorks = !!again;
          if (again) again.userData.rig.dispose();
          for (const f of figs) if (f && f.userData.rig) f.userData.rig.dispose();
          if (rig) rig.dispose();
          out.liveAfter = SW.Rig3D.info().live;
          return out;
        }""")
        check("drei Figuren vorgeladen", len(info["pre"]["loaded"]) == 3, info["pre"])
        check("sechs Clips je Figur", info["clips"] == ["Idle", "Walk", "Run", "Attack", "Hit", "Death"], info["clips"])
        check("Zustandswechsel Idle/Walk/Run/Attack/Hit/Death", [s[1] for s in info["states"]] == ["Idle", "Walk", "Run", "Attack", "Hit", "Death"], info["states"])
        check("Death setzt sich zurueck (revive)", info["revived"] == "Idle", info["revived"])
        check("sechs Figuren gleichzeitig", info["multi"] == 6, info["multi"])
        check("eigenes Skelett je Figur", info["shared"] is False, info["bones"])
        check("je ein SkinnedMesh (1 Draw-Call)", all(n == 1 for n in info["drawcalls"]), info["drawcalls"])
        check("1 Figur = 1 Draw-Call", info["render1"]["calls"] == 1, info["render1"])
        check("12 Figuren = 12 Draw-Calls", info["render12"]["calls"] == 12, info["render12"])
        check("12 Figuren unter 5000 Dreiecken", 2000 < info["render12"]["tris"] < 5000, info["render12"])
        check("20x laden/freigeben ohne Rest", info["liveAfterLoads"] == info["liveBefore"], (info["liveBefore"], info["liveAfterLoads"]))
        check("Figuren danach weiter nutzbar", info["stillWorks"] is True)
        check("Skelett bewegt sich", info["moved"] is True)
        check("Freigabe raeumt alle Mixer", info["liveBefore"] >= 6 and info["liveAfter"] == 0, (info["liveBefore"], info["liveAfter"]))
        check("keine JS-Fehler", not errors, errors[:3])
        browser.close()
finally:
    server.terminate()
sys.exit(1 if fails else 0)
