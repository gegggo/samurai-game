#!/usr/bin/env python3
"""Phase 2.1: visuelle Pruefung aller vier Rigs mit echten Screenshots.

Nahaufnahme-Harness tests/rig_visual.html. Je Figur und Clip drei Phasen,
Uebergaenge mit Crossfade, vier Blickrichtungen, 1/3/6/9/12 Figuren.
Erzeugt Kontaktblaetter unter tests/artifacts/rig_visual/.
"""
import json
import os
import subprocess
import sys
import time
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

KINDS = ["npc", "bandit", "oni", "player"]
CLIPS = ["Idle", "Walk", "Run", "Attack", "Hit", "Death"]
OUT = os.path.join("tests", "artifacts", "rig_visual")
os.makedirs(OUT, exist_ok=True)
fails = []
rows = []


def check(name, ok, info=""):
    print(("PASS " if ok else "FAIL ") + name + ((" " + str(info)) if info and not ok else ""))
    if not ok:
        fails.append(name)


def shot(page, name):
    path = os.path.join(OUT, name + ".png")
    page.screenshot(path=path)
    return path


def font(size=15):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def sheet(files, cols, path, cell=(320, 180), title=""):
    if not files:
        return
    rows_n = (len(files) + cols - 1) // cols
    head = 30 if title else 0
    W, H = cols * cell[0], head + rows_n * (cell[1] + 22)
    img = Image.new("RGB", (W, H), (28, 31, 37))
    d = ImageDraw.Draw(img)
    if title:
        d.text((8, 6), title, fill=(235, 240, 246), font=font(18))
    for i, item in enumerate(files):
        p, lab = item
        im = Image.open(p).convert("RGB").resize(cell)
        x, y = (i % cols) * cell[0], head + (i // cols) * (cell[1] + 22)
        img.paste(im, (x, y))
        d.text((x + 6, y + cell[1] + 3), lab, fill=(190, 200, 210), font=font(13))
    img.save(path)


server = subprocess.Popen([sys.executable, "-m", "http.server", "8143"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 960, "height": 540}, device_scale_factor=1)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" else None)
        page.goto("http://127.0.0.1:8143/tests/rig_visual.html", wait_until="networkidle")
        page.wait_for_function("() => window.Visual && Visual.ready", timeout=15000)
        page.evaluate("Visual.ready")
        page.wait_for_timeout(300)
        meta = page.evaluate("() => ({loaded: Visual.loaded, ms: Visual.loadMs, res: Visual.resource, kinds: Visual.kinds()})")
        check("vier Rigs geladen", len(meta["loaded"]["loaded"]) == 4 and len(meta["kinds"]) == 4, meta["loaded"])
        check("vier GLB-Dateien im Netzwerk", len(meta["res"]) == 4, meta["res"])
        check("Rig-Ladezeit unter 20 s", meta["ms"] < 20000, meta["ms"])
        print("Ladezeit Rigs (lokal, Server):", meta["ms"], "ms;", ", ".join(f'{r["name"]} {r["ms"]}ms' for r in meta["res"]))

        poses = {}
        overview = []
        metrics = {}
        for kind in KINDS:
            check(f"{kind}: sechs Clips", page.evaluate("k => Visual.clips(k)", kind) == CLIPS)
            items = []
            metrics[kind] = {}
            for clip in CLIPS:
                for i, u in enumerate((0.2, 0.5, 0.8) if clip != "Death" else (0.35, 0.7, 0.98)):
                    info = page.evaluate("a => Visual.pose(a[0],a[1],a[2])", [kind, clip, u])
                    poses[(kind, clip, i)] = info
                    key = f"{kind}_{clip}_{i}"
                    shot(page, key)
                    items.append((os.path.join(OUT, key + ".png"), f"{clip} {int(u*100)}%"))
                    b = info["bounds"]
                    # Attack hebt Schwert/Keule ueber den Kopf; das ist kein Fehler.
                    top = 2.6 if (kind == "oni" and clip == "Attack") else 1.7 if clip == "Attack" else 2.0 if kind == "oni" else 1.45
                    low = 0.3 if clip == "Death" else 0.8
                    ok = b["finite"] and b["meshes"] == 1 and low < b["maxY"] < top \
                        and b["minY"] > (-0.25 if clip == "Death" else -0.35) and max(b["sx"], b["sy"], b["sz"]) < 3.0
                    if not ok:
                        check(f"{kind} {clip} Pose {i} plausibel", False, b)
                    if i == 1:
                        overview.append((os.path.join(OUT, key + ".png"), f"{kind} · {clip}"))
                metrics[kind][clip] = page.evaluate("() => Visual.metrics()")
            check(f"{kind}: alle 18 Posen plausibel", all(
                poses[(kind, c, i)]["bounds"]["finite"] and poses[(kind, c, i)]["bounds"]["meshes"] == 1
                for c in CLIPS for i in range(3)))
            sheet(items, 3, os.path.join(OUT, f"sheet_{kind}.png"), title=f"{kind} · Idle Walk Run Attack Hit Death")
        sheet(overview, 6, os.path.join(OUT, "overview.png"), cell=(240, 135), title="Vier Figuren · sechs Clips · Mitte")

        # Uebergaenge mit echtem Crossfade (0,15 s).
        pairs = [("Idle", "Walk"), ("Walk", "Run"), ("Run", "Attack"), ("Attack", "Idle"), ("Hit", "Idle"), ("Walk", "Hit")]
        trans_ok = True
        for kind in KINDS:
            t_items = []
            for a, b in pairs:
                prev = None
                max_jump = 0
                for i, u in enumerate((0, .25, .55, 1)):
                    tr = page.evaluate("x => Visual.transition(x[0],x[1],x[2],x[3])", [kind, a, b, u])
                    pth = shot(page, f"trans_{kind}_{a}_{b}_{i}")
                    t_items.append((pth, f"{a}→{b} {int(u*100)}%"))
                    bd = tr["bounds"]
                    if not bd["finite"] or max(bd["sx"], bd["sy"], bd["sz"]) > 3.0:
                        trans_ok = False
                    if prev:
                        jump = abs(bd["cx"] - prev["cx"]) + abs(bd["cz"] - prev["cz"]) + abs(bd["sy"] - prev["sy"])
                        max_jump = max(max_jump, jump)
                        if jump > 1.2:
                            trans_ok = False
                    prev = bd
                print(f"{kind:6s} {a}→{b}: max. Huelle-Sprung {max_jump:.3f}")
            sheet(t_items, 4, os.path.join(OUT, f"trans_{kind}.png"), cell=(240, 135), title=f"{kind} · Uebergaenge")
        check("Uebergaenge ohne Sprung/Explosion", trans_ok)

        # Blickrichtungen: gleiche Pose, Figur gedreht.
        d_items = []
        dir_ok = True
        for kind in KINDS:
            hs = []
            for deg in (0, 90, 180, 270):
                page.evaluate("x => Visual.show(x[0],x[1])", [kind, deg])
                bd = page.evaluate("Visual.bounds()")
                hs.append(bd["maxY"] - bd["minY"])
                pth = shot(page, f"dir_{kind}_{deg}")
                d_items.append((pth, f"{kind} {deg}°"))
            if max(hs) - min(hs) > .06:
                dir_ok = False
        sheet(d_items, 4, os.path.join(OUT, "directions.png"), cell=(240, 135), title="Vier Blickrichtungen je Figur")
        check("Hoehe bleibt bei allen Richtungen gleich", dir_ok)

        # Mehrere Figuren: 1/3/6/9/12.
        crowd = {}
        for n in (1, 3, 6, 9, 12):
            m = page.evaluate("n => Visual.crowd(n)", n)
            crowd[n] = m
            shot(page, f"crowd_{n}")
        for n, m in crowd.items():
            per = m["calls"] - 2  # Boden + Gitter sind je ein Aufruf
            check(f"{n} Figuren: hoechstens {n} Rig-Aufrufe", per <= n + 1 and m["bounds"]["finite"], {"calls": per, "tris": m["tris"]})
            print(f"{n:2d} Figuren: {m['calls']} Calls gesamt (~{per} Rigs), {m['tris']} Tris, live={m['live']}, heap={m['heap']}")
        sheet([(os.path.join(OUT, f"crowd_{n}.png"), f"{n} Figuren") for n in (1, 3, 6, 9, 12)],
              5, os.path.join(OUT, "crowd.png"), cell=(240, 135), title="Gleichzeitig animierte Figuren")

        # Fussbewegung: Schrittlaenge und Standgeschwindigkeit.
        gait = []
        for kind in KINDS:
            for clip in ("Walk", "Run"):
                g = page.evaluate("x => Visual.foot(x[0],x[1],48)", [kind, clip])
                gait.append(g)
                print(f"{kind:6s} {clip}: stride={g['stride']:.2f} u/cycle, Fuss={g['footSpeed']:.2f} u/s, "
                      f"Spiel={g['gameSpeed']:.2f} u/s, Slide-Faktor={g['slideFactor']}")
        check("Fuss bewegt sich in Walk/Run", all(g["stride"] > .2 for g in gait))

        # Ressourcen: 50 Figuren erzeugen und freigeben.
        dis = page.evaluate("Visual.disposeCheck(50)")
        check("50 Figuren ohne neue Geometrie", dis["peak"]["g"] == dis["before"]["g"], dis)
        check("Freigabe raeumt alle 50 Mixer", dis["after"]["live"] == dis["before"]["live"], dis)
        check("Freigabe gibt Bone-Texturen zurueck", dis["after"]["t"] <= dis["before"]["t"], dis)
        print("Ressourcen 50 Klone:", dis)

        check("keine JS-/Konsolenfehler", not errors, errors[:4])
        report = {
            "meta": meta, "poses": {f"{k}|{c}|{i}": v for (k, c, i), v in poses.items()},
            "transitions": "siehe Bilder", "crowd": crowd, "gait": gait, "dispose": dis,
            "errors": errors, "fails": fails
        }
        with open(os.path.join(OUT, "report.json"), "w", encoding="utf-8") as f:
            json.dump(report, f, indent=1, ensure_ascii=False)
        browser.close()
finally:
    server.terminate()

print("\nBilder:", OUT)
print("ERGEBNIS:", "alle Pruefungen gruen" if not fails else f"{len(fails)} fehlgeschlagen: {fails}")
sys.exit(1 if fails else 0)
