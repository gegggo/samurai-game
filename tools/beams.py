#!/usr/bin/env python3
"""Lichtsaeulen im Wald eingrenzen (Punkt 2).

Nimmt Bilder in dieser Reihenfolge auf: Grundbild, Effekseer-Ebene aus,
Instanz-Tint aus, sway()-Shader aus, 3D-Partikel aus. Dazu Nacht und Regen.
Verschwinden die Saeulen nach einem Schritt, ist die Ursache gefunden.

  python3 tools/beams.py
Schreibt /tmp/beam-*.png
"""
import subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8126
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []
SETUP = """async () => {
  SW.Dialog.has = () => false;
  SW.Visual.set('3d');
  try { await SW.View3D.ensure(); } catch (e) { return 'err ' + e; }
  SW.paused = false;
  const t = document.getElementById('title'); if (t) t.classList.remove('open');
  SW.World3D.show();
  // Wald suchen: Region 3 (Westwaelder), begehbare Kachel.
  const W = SW.World; let best = null;
  const clear = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (W.o(x + i, y + j) || W.solid(x + i, y + j)) return false; return true; };
  for (let y = 20; y < W.HEIGHT - 20 && !best; y += 3)
    for (let x = 20; x < W.WIDTH - 20 && !best; x += 3) {
      if ((W.regionAt(x, y) === 3 || W.regionAt(x, y) === 9) && clear(x, y)) {
        const t2 = W.t(x, y);
        if (!W.solid(x, y) && t2 !== W.T.WATER && t2 !== W.T.SEA && t2 !== W.T.DEEP) best = [x, y];
      }
    }
  if (best) { SW.Player.x = best[0]; SW.Player.y = best[1]; }
  SW.Player.z = null;
  for (let i = 0; i < 80; i++) { const ri = SW.World3D.renderInfo(); if (ri && ri.draw > 0) break; await new Promise(s => setTimeout(s, 250)); }
  return { at: best, h: SW.Time.h };
}"""
OFF = {
  'fx': "() => { if (SW.Fx3D && SW.Fx3D.hide) SW.Fx3D.hide(); const c = document.getElementById('fx3d'); if (c) c.style.display = 'none'; return true; }",
  'tint': """() => { let n = 0; SW.World3D.scene().traverse(o => { if (o.isInstancedMesh && o.instanceColor) { o.instanceColor = null; o.material.needsUpdate = true; n++; } }); return n; }""",
  'sway': """() => { let n = 0; SW.World3D.scene().traverse(o => { if (o.isInstancedMesh && o.material) { o.material.onBeforeCompile = undefined; o.material.customProgramCacheKey = undefined; o.material.needsUpdate = true; n++; } }); return n; }""",
  'particles': """() => { let n = 0; SW.World3D.scene().traverse(o => { if (o.isPoints) { o.visible = false; n++; } }); if (SW.Particles3D && SW.Particles3D.debug) { } return n; }""",
}
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'])
        pg = b.new_page(viewport={'width': 852, 'height': 393})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/index.html' % PORT, timeout=90000)
        pg.wait_for_timeout(1500)
        pg.get_by_text('New game').click()
        pg.wait_for_timeout(600)
        print('setup', pg.evaluate(SETUP))
        pg.evaluate("SW.Time.h = 11")
        pg.wait_for_timeout(4000)
        pg.screenshot(path='/tmp/beam-0-base.png')
        for name, js in OFF.items():
            print(name, pg.evaluate(js))
            pg.wait_for_timeout(1200)
            pg.screenshot(path='/tmp/beam-%s-off.png' % name)
        # Regen und Nacht mit allem wieder an
        pg.reload(); pg.wait_for_timeout(1500)
        pg.get_by_text('New game').click(); pg.wait_for_timeout(600)
        print('setup2', pg.evaluate(SETUP))
        pg.evaluate("() => { if (SW.Weather && SW.Weather.set) SW.Weather.set('rain'); }")
        pg.wait_for_timeout(3000)
        pg.screenshot(path='/tmp/beam-rain.png')
        pg.evaluate("SW.Time.h = 22")
        pg.wait_for_timeout(2500)
        pg.screenshot(path='/tmp/beam-night.png')
        print('info', pg.evaluate("SW.World3D.fxInfo()"))
        b.close()
finally:
    srv.kill()
print('errors', errs[:5])
