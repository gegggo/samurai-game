"""UI screenshots for the loader/UI task. Uses a static server on port 3023."""
import sys, json
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/ui.png"
W, H = 852, 393

with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": W, "height": H})
    errs = []
    pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.goto("http://127.0.0.1:3023/index.html", wait_until="load")
    pg.wait_for_timeout(1200)
    pg.screenshot(path=OUT.replace(".png", "-load.png"))
    pg.wait_for_timeout(6000)
    pg.screenshot(path=OUT.replace(".png", "-title.png"))
    st = pg.evaluate("""() => ({
      boot: (document.getElementById('boot')||{}).className || null,
      loading: (document.getElementById('loading')||{}).className || null,
      title: document.getElementById('title').classList.contains('open'),
      paused: SW.paused, hasLoader: !!SW.Loader
    })""")
    pg.evaluate("""() => { const t = document.getElementById('title'); t.classList.remove('open'); SW.paused = false; SW.Input.reset(); }""")
    pg.wait_for_timeout(1500)
    pg.screenshot(path=OUT.replace(".png", "-hud.png"))
    print(json.dumps({"state": st, "errors": errs[:10]}, ensure_ascii=False))
    b.close()
