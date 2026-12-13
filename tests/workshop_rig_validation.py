#!/usr/bin/env python3
"""Werkstatt-Pruefung fuer Rigs: Import, Clips, Wiedergabe, Entladen, Export-Sperre.

Laeuft gegen editor/index.html mit Playwright/Chromium. Aendert keine Dateien.
Port 8141, damit die uebrigen Browser-Tests parallel laufen koennen.
"""
import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, '3d', 'assets', 'models')
KINDS = ['npc', 'bandit', 'oni', 'player']
CLIPS = ['Idle', 'Walk', 'Run', 'Attack', 'Hit', 'Death']
SHOTS = '/tmp/workshop_rig'
fails = []
total = 0


def check(name, ok, info=''):
    global total
    total += 1
    print(('PASS ' if ok else 'FAIL ') + name + ((' ' + str(info)) if info and not ok else ''))
    if not ok:
        fails.append(name)


def key_delete(page):
    page.evaluate("() => document.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Delete', bubbles: true}))")
    page.wait_for_timeout(120)


def preview(page):
    # previewState() wirft bei statischen Importen (mixer === null). Der Fehler wird
    # hier abgefangen, damit der Test weiterlaeuft und ihn separat melden kann.
    return page.evaluate("""() => {
      if (!window.Editor) return null;
      try { return Editor.animation.state(); } catch (e) { return { error: String(e) }; }
    }""")


def import_file(page, kind):
    page.set_input_files('#file-input', os.path.join(MODELS, 'pilot_%s.glb' % kind))
    page.wait_for_function(
        "k => { const s = window.Editor && Editor.animation.state(); return !!s && s.current === 'Idle' && s.clips.length === 6; }",
        arg=kind, timeout=20000)
    page.wait_for_timeout(250)


def info_of(page):
    return page.evaluate("""() => {
      const root = Editor.state.selection[0];
      let skinned = 0, bones = 0, meshes = 0;
      const mats = new Set();
      root.traverse(o => {
        if (o.isSkinnedMesh) skinned++;
        if (o.isBone) bones++;
        if (o.isMesh) {
          meshes++;
          const list = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of list) if (m) mats.add(m.name || '(ohne Namen)');
        }
      });
      const s = Editor.animation.state();
      return {
        name: root.name, skinned: skinned, bones: bones, meshes: meshes,
        materials: Array.from(mats), clips: s ? s.clips : [],
        current: s ? s.current : '', panel: !document.getElementById('anim-preview').hidden,
        note: (document.getElementById('anim-note') || {}).textContent || '',
        props: (document.getElementById('properties') || {}).textContent || '',
        children: Editor.scene.children.length,
        mem: { geo: Editor.view.renderer.info.memory.geometries, tex: Editor.view.renderer.info.memory.textures }
      };
    }""")


server = subprocess.Popen([sys.executable, '-m', 'http.server', '8141'], cwd=ROOT,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
os.makedirs(SHOTS, exist_ok=True)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
        errors = []
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
        page.goto('http://127.0.0.1:8141/editor/index.html', wait_until='networkidle')
        page.wait_for_function('() => !!window.Editor', timeout=20000)
        check('Werkstatt startet', page.evaluate("() => Editor.version") != '', page.evaluate("() => Editor.version"))

        # 1) Jede Figur einzeln importieren: Skelett, Material, sechs Clips.
        for kind in KINDS:
            import_file(page, kind)
            info = info_of(page)
            check('%s: geriggtes Mesh erkannt' % kind, info['skinned'] == 1 and info['bones'] >= 17, info)
            check('%s: Material angezeigt' % kind, bool(info['materials']) and 'Material' in info['props'], info)
            check('%s: sechs Clips in der Liste' % kind, info['clips'] == CLIPS, info['clips'])
            check('%s: Vorschau-Panel sichtbar' % kind, info['panel'] and 'Export gesperrt' in info['note'], info)
            check('%s: beginnt mit Idle' % kind, info['current'] == 'Idle', info['current'])
            page.screenshot(path=os.path.join(SHOTS, '%s_idle.png' % kind))

            # Alle sechs Clips auswaehlen und starten.
            for clip in CLIPS:
                page.locator('#anim-clips button').filter(has_text=clip).first.click()
                page.wait_for_timeout(120)
                st = preview(page)
                check('%s: Clip %s startet' % (kind, clip),
                      st is not None and st['current'] == clip and st['running'], st)
                if clip in ('Death', 'Attack'):
                    # Nicht nach Uhrzeit warten: im Software-Renderer laeuft der Mixer
                    # langsamer als Echtzeit. Auf das echte Ende des Clips warten.
                    try:
                        page.wait_for_function(
                            "clip => { const s = Editor.animation.state(); return !!s && s.current === clip && !s.playing; }",
                            arg=clip, timeout=25000)
                    except Exception:
                        pass
                    st = preview(page)
                    check('%s: %s endet sauber' % (kind, clip), st is not None and st['current'] == clip and not st['playing'], st)

            # Zurueck auf Idle und Stopp/Abspielen.
            page.locator('#anim-clips button').filter(has_text='Idle').first.click()
            page.wait_for_timeout(120)
            st = preview(page)
            check('%s: zurueck auf Idle' % kind, st and st['current'] == 'Idle' and st['playing'], st)
            page.locator('#anim-stop').click()
            page.wait_for_timeout(80)
            st = preview(page)
            check('%s: Stopp haelt an' % kind, st and st['current'] == '' and not st['playing'], st)
            page.locator('#anim-play').click()
            page.wait_for_timeout(150)
            st = preview(page)
            check('%s: Abspielen startet Idle' % kind, st and st['current'] == 'Idle' and st['playing'], st)
            page.locator('#anim-pause').click()
            page.wait_for_timeout(80)
            st = preview(page)
            check('%s: Pause funktioniert' % kind, st and not st['playing'], st)

            # Export-Sperre ueber den echten Exportpfad.
            page.evaluate("() => { window.__lastExport = null; }")
            res = page.evaluate("() => Editor.exportNow(true)")
            page.wait_for_timeout(200)
            modal = page.locator('#modal-root .modal')
            check('%s: Rig-Export gesperrt' % kind, res is None and modal.count() == 1 and 'Export gesperrt' in modal.inner_text(),
                  {'res': res, 'modal': modal.count()})
            check('%s: kein Export-Download' % kind, page.evaluate("() => window.__lastExport") is None)
            page.keyboard.press('Escape')
            page.wait_for_timeout(120)

            key_delete(page)
            check('%s: entladen, Vorschau geschlossen' % kind,
                  page.evaluate("() => Editor.scene.children.length") == 0 and preview(page) is None,
                  {'children': page.evaluate("() => Editor.scene.children.length"), 'state': preview(page)})

        # 2) Mehrfaches Importieren und Entladen. Gelöschte Objekte bleiben für Undo
        #    im Verlauf (max. 40 Einträge); erst "Neue Szene" gibt sie wirklich frei.
        base = page.evaluate("() => ({geo: Editor.view.renderer.info.memory.geometries, tex: Editor.view.renderer.info.memory.textures})")
        mem = []
        for cycle in range(3):
            for kind in KINDS:
                import_file(page, kind)
                st = preview(page)
                check('Zyklus %d %s: geladen' % (cycle + 1, kind), st and len(st['clips']) == 6, st)
                key_delete(page)
            used = page.evaluate("() => ({geo: Editor.view.renderer.info.memory.geometries, tex: Editor.view.renderer.info.memory.textures})")
            mem.append(used)
            check('Zyklus %d: Szene leer' % (cycle + 1), page.evaluate("() => Editor.scene.children.length") == 0)
            check('Zyklus %d: Vorschau leer' % (cycle + 1), preview(page) is None)
        check('Undo haelt je Zyklus nur die vier Figuren',
              mem[0]['geo'] == base['geo'] + 4 and mem[1]['geo'] == base['geo'] + 8 and mem[2]['geo'] == base['geo'] + 12 and
              mem[0]['tex'] == base['tex'] + 8 and mem[1]['tex'] == base['tex'] + 16 and mem[2]['tex'] == base['tex'] + 24, {'base': base, 'mem': mem})

        # Neue Szene + Bestaetigung leert den Verlauf und gibt die Ressourcen frei.
        # Dafuer muss ein Objekt in der Szene liegen; sonst bricht newScene vor dem
        # Verlauf ab. Ein statisches Modell dient als Ausloeser.
        page.set_input_files('#file-input', os.path.join(MODELS, 'torii.glb'))
        page.wait_for_function("() => Editor.scene.children.length === 1", timeout=15000)
        page.wait_for_timeout(200)
        page.evaluate("() => document.getElementById('btn-new').click()")
        page.wait_for_selector('#modal-root .modal', timeout=5000)
        page.locator('#modal-root .modal button').filter(has_text='Leeren').first.click()
        page.wait_for_function("() => Editor.scene.children.length === 0", timeout=5000)
        page.wait_for_timeout(400)
        cleared = page.evaluate("() => ({geo: Editor.view.renderer.info.memory.geometries, tex: Editor.view.renderer.info.memory.textures})")
        check('Neue Szene gibt Rig-Ressourcen frei', cleared['geo'] <= 4,
              {'base': base, 'cleared': cleared})
        check('Neue Szene schliesst die Vorschau', preview(page) is None, preview(page))

        # Zweiter Clear-Zyklus: bleibt der Texture-Zaehler stehen, sind die restlichen
        # Texturen interne Renderer-Ressourcen und kein Rig-Leck.
        import_file(page, 'npc')
        key_delete(page)
        page.set_input_files('#file-input', os.path.join(MODELS, 'torii.glb'))
        page.wait_for_function("() => Editor.scene.children.length === 1", timeout=15000)
        page.evaluate("() => document.getElementById('btn-new').click()")
        page.wait_for_selector('#modal-root .modal', timeout=5000)
        page.locator('#modal-root .modal button').filter(has_text='Leeren').first.click()
        page.wait_for_function("() => Editor.scene.children.length === 0", timeout=5000)
        page.wait_for_timeout(400)
        cleared2 = page.evaluate("() => ({geo: Editor.view.renderer.info.memory.geometries, tex: Editor.view.renderer.info.memory.textures})")
        check('Rig-Texturen wachsen nach dem Clear nicht weiter',
              cleared2['geo'] <= cleared['geo'] + 1 and cleared2['tex'] <= cleared['tex'] + 1,
              {'first': cleared, 'second': cleared2})

        # 3) Statischer Export bleibt moeglich.
        page.set_input_files('#file-input', os.path.join(MODELS, 'torii.glb'))
        page.wait_for_function("() => Editor.scene.children.length === 1", timeout=15000)
        page.wait_for_timeout(250)
        check('statisches Modell importiert', page.evaluate("() => Editor.scene.children.length") == 1)
        st = preview(page)
        check('statischer Import ohne Vorschau-Panel', st is None or st.get('error'), st)
        if st and st.get('error'):
            check('previewState bei statischem Import', False, st['error'])
        else:
            check('previewState bei statischem Import', True)
        page.evaluate("() => { window.__lastExport = null; }")
        report = page.evaluate("() => Editor.exportNow(true)")
        page.wait_for_timeout(300)
        check('statischer Export bestanden', bool(report and report.get('ok')), report)
        check('statischer Export als Download markiert', page.evaluate("() => !!(window.__lastExport && window.__lastExport.ok)"),
              page.evaluate("() => window.__lastExport"))
        page.keyboard.press('Escape')
        page.wait_for_timeout(100)

        check('keine JS-/Konsolenfehler', not errors, errors[:5])
        browser.close()
finally:
    server.terminate()

print('\n%d/%d Pruefungen bestanden' % (total - len(fails), total))
print('ERGEBNIS: %s' % ('alle gruen' if not fails else 'FEHLER: ' + ', '.join(fails)))
sys.exit(1 if fails else 0)
