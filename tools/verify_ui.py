"""Prueft Ladebildschirm, HUD-Groessen und Stilwechsel ohne Fonts (Headless hat keine)."""
import json, time
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 852, "height": 393})
    miss, errs = [], []
    pg.on("response", lambda r: miss.append(r.status + " " + r.url) if r.status >= 400 else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:3023/index.html", wait_until="load")

    t0 = time.time()
    first = pg.evaluate("() => { const b = document.getElementById('boot'); return b ? b.className : 'missing'; }")
    pg.wait_for_timeout(1500)
    mid = pg.evaluate("""() => ({
      on: document.getElementById('boot').classList.contains('on'),
      pct: document.getElementById('boot-pct').textContent,
      msg: document.getElementById('boot-msg').textContent,
      tip: document.getElementById('boot-tip').textContent,
      fill: document.getElementById('boot-fill').style.width,
      paused: SW.paused,
      barH: document.querySelector('#boot .bbar').getBoundingClientRect().height,
      wrapH: document.querySelector('#boot .bwrap').getBoundingClientRect().height,
      covers: (r => r.top <= 0 && r.left <= 0 && r.width >= 850)(document.getElementById('boot').getBoundingClientRect())
    })""")
    pg.wait_for_function("() => !document.getElementById('boot').classList.contains('on')", timeout=15000)
    dur = round(time.time() - t0, 2)
    after = pg.evaluate("""() => ({
      paused: SW.paused, titleOpen: document.getElementById('title').classList.contains('open'),
      legacyLoadingDone: document.getElementById('loading').classList.contains('done')
    })""")

    # HUD: Knopf-Groessen, Klettern aus im 2D, kein Buchstabe auf der Minimap
    pg.evaluate("() => { document.getElementById('title').classList.remove('open'); SW.paused=false; SW.Input.reset(); }")
    pg.wait_for_timeout(900)
    hud = pg.evaluate("""() => {
      const g = id => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
        return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y), disp: s.display, radius: s.borderRadius, font: s.fontFamily, bg: s.backgroundColor }; };
      const ids = ['world-jump','world-climb','world-sprint','act-btn','menu-btn','compass','pos','season','mini'];
      const out = {}; ids.forEach(i => out[i] = g(i));
      return out;
    }""")

    # Stilwechsel auf 3D ueber den Ladebildschirm
    sw = pg.evaluate("""async () => {
      const t0 = performance.now();
      SW.Loader.switchTo('3d', () => {});
      await new Promise(r => setTimeout(r, 300));
      const on = document.getElementById('boot').classList.contains('on');
      const mode = SW.Visual.mode, paused = SW.paused;
      await new Promise(r => { const f = setInterval(() => { if (!document.getElementById('boot').classList.contains('on')) { clearInterval(f); r(); } }, 100); });
      return { showed: on, mode, paused, took: Math.round(performance.now() - t0), endMode: SW.Visual.mode,
               three: !!(SW.World3D && SW.World3D.active && SW.World3D.active()), err: SW.View3D && SW.View3D.error || null };
    }""")
    pg.wait_for_timeout(600)
    hud3 = pg.evaluate("() => { const e = document.getElementById('world-climb'); return { climbDisp: e.style.display, jumpDisp: document.getElementById('world-jump').style.display }; }")
    print(json.dumps({"bootStart": first, "mid": mid, "hideAfterSec": dur, "after": after, "hud": hud, "switch3d": sw, "hud3d": hud3,
                      "http4xx": miss[:6], "pageerrors": errs[:5]}, ensure_ascii=False))
    b.close()
