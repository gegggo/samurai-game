#!/usr/bin/env python3
"""Sichtprüfung: legt sechs Screenshots in tests/screens/ ab und prüft die wichtigsten Layout-Werte.

Ziel: Layout-Fehler wie der iOS-Zoom im Tagebuch fallen auf, ohne jedes Mal ein Gerät in die Hand zu nehmen.
Läuft headless im Handy-Querformat 852x393 (iPhone). Nicht in der CI eingetragen – bewusst, damit ein
kaputter Selektor nicht die ganze Pipeline rot macht. Aufruf: python tests/ui_screens.py
"""
import subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).parent / "screens"
PORT = 8137


def shoot(page, name):
    path = OUT / (name + ".png")
    page.screenshot(path=str(path))
    return path


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 852, "height": 393}, device_scale_factor=2)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
            page.wait_for_timeout(600)
            page.get_by_text("New game").click()
            page.wait_for_timeout(900)
            made = [shoot(page, "01-welt")]

            page.click("#menu-btn")
            page.wait_for_timeout(300)
            page.click('#menu-tabs button[data-k="journal"]')
            page.wait_for_timeout(300)
            page.fill(".jsearch", "a")
            page.wait_for_timeout(300)
            made.append(shoot(page, "02-tagebuch-suche"))
            journal = page.evaluate("""() => {
              const q = document.querySelector('.jsearch');
              if (!q) return { err: 'kein Suchfeld' };
              const s = getComputedStyle(q), r = q.getBoundingClientRect();
              return { font: parseFloat(s.fontSize), box: s.boxSizing, width: Math.round(r.width),
                       overflowX: Math.round(document.querySelector('#menu-panel').scrollWidth - document.querySelector('#menu-panel').clientWidth) };
            }""")

            page.click('#menu-tabs button[data-k="quests"]')
            page.wait_for_timeout(300)
            made.append(shoot(page, "03-quests-erste-schritte"))
            quests = page.evaluate("""() => ({ card: !!document.querySelector('#menu-panel .card'),
              steps: [...document.querySelectorAll('#menu-panel .card div')].map(d => d.textContent).filter(t => /start|Sprich|Schlage|Aktiviere|Talk|Chop|Activate/.test(t)) })""")

            page.click('#menu-tabs button[data-k="settings"]')
            page.wait_for_timeout(300)
            made.append(shoot(page, "04-einstellungen-lauf-protokoll"))
            settings = page.evaluate("""() => ({ log: (document.querySelector('#menu-panel').textContent || '').includes('Run log') || (document.querySelector('#menu-panel').textContent || '').includes('Lauf-Protokoll') })""")

            page.click("#menu-close")
            page.wait_for_timeout(300)
            cave = page.evaluate("""() => {
              const c = SW.World.S.find(s => s.type === 'cave' && s.door);
              if (!c) return { err: 'keine Höhle' };
              SW.Player.x = c.x + c.w / 2; SW.Player.y = c.y + c.h - .8;
              SW.cam.x = SW.Player.x; SW.cam.y = SW.Player.y;
              return { x: SW.Player.x, y: SW.Player.y, chest: SW.Inv.chests.some(ch => ch.id === 'chest_cave_temple') };
            }""")
            page.wait_for_timeout(500)
            made.append(shoot(page, "05-hoehle-innen"))
            page.evaluate("""() => { const c = SW.World.S.find(s => s.type === 'cave' && s.door);
              SW.Player.x = c.x + c.w / 2; SW.Player.y = c.y + 1.9; }""")
            page.wait_for_timeout(500)
            made.append(shoot(page, "06-hoehle-truhe"))

            browser.close()
        blank = []
        try:
            from PIL import Image
            for f in made:
                im = Image.open(f).convert("RGB")
                if len(im.getcolors(maxcolors=1 << 20) or []) < 60:
                    blank.append(f.name)
        except ImportError:
            print("Hinweis: Pillow fehlt, Leerbild-Prüfung übersprungen.")
        checks = {
            "keine JS-Fehler": not errors,
            "Suchfeld 16px gegen iOS-Zoom": journal.get("font", 0) >= 16,
            "Suchfeld box-sizing border-box": journal.get("box") == "border-box",
            "Tagebuch läuft nicht seitlich über": journal.get("overflowX", 99) <= 0,
            "Erste-Schritte-Karte sichtbar": bool(quests.get("steps")),
            "Lauf-Protokoll sichtbar": settings.get("log") is True,
            "Höhle gefunden": "err" not in cave,
            "Höhlentruhe vorhanden": cave.get("chest") is True,
            "Screenshots nicht leer": not blank,
        }
        for name, ok in checks.items():
            print(("PASS " if ok else "FAIL ") + name)
        if errors:
            print("JS-Fehler:", errors)
        print("Screenshots:", ", ".join(f.name for f in made))
        if not all(checks.values()):
            raise SystemExit(1)
    finally:
        server.terminate()
        server.wait()


if __name__ == "__main__":
    main()
