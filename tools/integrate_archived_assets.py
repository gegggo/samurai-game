#!/usr/bin/env python3
"""Extract only the new art assets and wire them into the current project safely."""
from pathlib import Path
import shutil
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ADD = ROOT / "add"
GAME_ZIP = ADD / "samurai-game-phase-0.61.zip"
SHEETS_ZIP = ADD / "welt-sheets.zip"
if not GAME_ZIP.exists() and not SHEETS_ZIP.exists():
    print("Archive files are already integrated; nothing to extract.")
    raise SystemExit(0)

def safe_extract(archive: Path, target: Path) -> None:
    with zipfile.ZipFile(archive) as zf:
        for member in zf.infolist():
            dest = (target / member.filename).resolve()
            if not dest.is_relative_to(target.resolve()):
                raise ValueError(f"Unsafe archive path: {member.filename}")
        zf.extractall(target)

asset_names = [
    "world-tiles-full.png",
    "world-props.png",
    "world-actors.png",
    "world-biome-overlays.png",
    "world-water-cliffs.png",
]
with tempfile.TemporaryDirectory(prefix="samurai-assets-") as temp:
    temp_root = Path(temp)
    game_root = temp_root / "game"
    sheets_root = temp_root / "sheets"
    game_root.mkdir()
    sheets_root.mkdir()
    if GAME_ZIP.exists():
        safe_extract(GAME_ZIP, game_root)
    if SHEETS_ZIP.exists():
        safe_extract(SHEETS_ZIP, sheets_root)

    dst = ROOT / "assets/images/world"
    dst.mkdir(parents=True, exist_ok=True)
    for name in asset_names:
        sources = [
            game_root / "assets/images/world" / name,
            sheets_root / "assets/images/world" / name,
        ]
        available = [p for p in sources if p.is_file()]
        if not available:
            raise FileNotFoundError(f"Atlas missing from both archives: {name}")
        if len(available) == 2 and available[0].read_bytes() != available[1].read_bytes():
            raise ValueError(f"Conflicting copies of {name} in the two archives")
        shutil.copy2(available[0], dst / name)

    visual = game_root / "js/visual.js"
    builder = game_root / "tools/build_world_sheets.py"
    if not visual.is_file() or not builder.is_file():
        raise FileNotFoundError("The archive is missing js/visual.js or tools/build_world_sheets.py")
    (ROOT / "js").mkdir(exist_ok=True)
    (ROOT / "tools").mkdir(exist_ok=True)
    shutil.copy2(visual, ROOT / "js/visual.js")
    shutil.copy2(builder, ROOT / "tools/build_world_sheets.py")

# Activate the existing renderer's optional Pixel/Lite mode selector.
index_path = ROOT / "index.html"
index = index_path.read_text(encoding="utf-8")
audio_tag = '<script src="js/audio.js?v=1" defer></script>'
visual_tag = '<script src="js/visual.js?v=1" defer></script>'
if visual_tag not in index:
    if audio_tag not in index:
        raise RuntimeError("Could not find audio script insertion point in index.html")
    index = index.replace(audio_tag, audio_tag + "\n" + visual_tag, 1)
index = index.replace('js/render.js?v=141', 'js/render.js?v=142')
index = index.replace('js/menus.js?v=120', 'js/menus.js?v=121')
index_path.write_text(index, encoding="utf-8")

menus_path = ROOT / "js/menus.js"
menus = menus_path.read_text(encoding="utf-8")
if "T('visual_title')" not in menus:
    old = """    ['en', 'de'].forEach(l => add(row, btn(T('lang_' + l), SW.lang === l ? 'on' : '', () => { SW.setLang(l); SW.UI.relabel(); refresh(); })));
    add(root, row);
    add(root, el('b', '', T('set_save')));"""
    new = """    ['en', 'de'].forEach(l => add(row, btn(T('lang_' + l), SW.lang === l ? 'on' : '', () => { SW.setLang(l); SW.UI.relabel(); refresh(); })));
    add(root, row);
    add(root, el('b', '', T('visual_title')));
    const vrow = el('div', 'row');
    ['pixel', 'lite'].forEach(m => add(vrow, btn(T('visual_' + m), SW.Visual.mode === m ? 'on' : '', () => { SW.Visual.set(m); refresh(); })));
    add(root, vrow, el('small', '', T('visual_hint')));
    add(root, el('b', '', T('set_save')));"""
    if old not in menus:
        raise RuntimeError("Could not find settings insertion point in js/menus.js")
    menus = menus.replace(old, new, 1)
menus_path.write_text(menus, encoding="utf-8")

render_path = ROOT / "js/render.js"
render = render_path.read_text(encoding="utf-8")
replacements = {
    "assets/images/world/world-tiles-full.svg?v=2": "assets/images/world/world-tiles-full.png?v=3",
    "assets/images/world/world-props.png?v=32": "assets/images/world/world-props.png?v=33",
    "assets/images/world/world-actors.svg?v=1": "assets/images/world/world-actors.png?v=2",
    "assets/images/world/world-biome-overlays.svg?v=2": "assets/images/world/world-biome-overlays.png?v=3",
    "assets/images/world/world-water-cliffs.svg?v=2": "assets/images/world/world-water-cliffs.png?v=3",
}
for old, new in replacements.items():
    if old in render:
        render = render.replace(old, new)
    elif new not in render:
        raise RuntimeError(f"Missing renderer asset reference: {old}")
render_path.write_text(render, encoding="utf-8")

# Pre-cache the atlases during the first service-worker install.
sw_path = ROOT / "sw.js"
sw_lines = sw_path.read_text(encoding="utf-8").splitlines()
if "world-tiles-full.png" not in "\n".join(sw_lines):
    updated = []
    inserted = False
    for line in sw_lines:
        updated.append(line)
        if "for (const m of html.matchAll" in line and not inserted:
            updated.append("      ['assets/images/world/world-tiles-full.png','assets/images/world/world-props.png','assets/images/world/world-actors.png','assets/images/world/world-biome-overlays.png','assets/images/world/world-water-cliffs.png'].forEach(u => urls.add(u));")
            inserted = True
    if not inserted:
        raise RuntimeError("Could not find the service-worker asset discovery loop")
    sw_path.write_text("\n".join(updated) + "\n", encoding="utf-8")

smoke = ROOT / "tests/visual_assets_smoke.py"
smoke.parent.mkdir(exist_ok=True)
smoke.write_text('''#!/usr/bin/env python3
"""Smoke checks for the optional pixel-art atlas renderer and Lite fallback."""
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1]
WORLD = ROOT / "assets/images/world"
EXPECTED = {
    "world-tiles-full.png": (512, 512),
    "world-props.png": (288, 216),
    "world-actors.png": (128, 384),
    "world-biome-overlays.png": (256, 192),
    "world-water-cliffs.png": (512, 256),
}
for name, dimensions in EXPECTED.items():
    path = WORLD / name
    assert path.is_file() and path.stat().st_size > 1000, f"Missing/empty atlas: {name}"
    with path.open("rb") as image:
        header = image.read(24)
    assert header[:8] == b"\\x89PNG\\r\\n\\x1a\\n", f"Invalid PNG: {name}"
    actual = struct.unpack(">II", header[16:24])
    assert actual == dimensions, f"{name}: expected {dimensions}, got {actual}"

index = (ROOT / "index.html").read_text()
render = (ROOT / "js/render.js").read_text()
menus = (ROOT / "js/menus.js").read_text()
visual = (ROOT / "js/visual.js").read_text()
worker = (ROOT / "sw.js").read_text()
assert 'js/visual.js?v=1' in index
assert index.index('js/visual.js') < index.index('js/render.js')
for name in EXPECTED:
    assert name in render, f"Renderer does not reference {name}"
    assert name in worker, f"Service worker does not precache {name}"
assert "['pixel', 'lite']" in menus and "SW.Visual.set(m)" in menus
assert "mode: 'pixel'" in visual and "V.set" in visual
assert "SW.Visual.isPixel()" in render, "Pixel renderer path missing"
assert "!SW.Visual || !SW.Visual.isPixel()" in render, "Lite fallback path missing"
print(f"PASS: {len(EXPECTED)} PNG atlases, mode selector, renderer paths and offline precache")
''', encoding="utf-8")

# Include the asset smoke test in the existing regression workflow.
workflow_path = ROOT / ".github/workflows/regression.yml"
workflow = workflow_path.read_text(encoding="utf-8")
compile_line = "          python -m py_compile tests/presentation_phase29.py\n"
if "py_compile tests/visual_assets_smoke.py" not in workflow:
    if compile_line not in workflow:
        raise RuntimeError("Could not find regression Python compile section")
    workflow = workflow.replace(compile_line, compile_line + "          python -m py_compile tests/visual_assets_smoke.py\n          python -m py_compile tools/build_world_sheets.py\n", 1)
step = "      - name: Verify generated map overlays\n"
if "Verify pixel-art asset integration" not in workflow:
    if step not in workflow:
        raise RuntimeError("Could not find regression workflow test section")
    workflow = workflow.replace(step, "      - name: Verify pixel-art asset integration\n        run: python tests/visual_assets_smoke.py\n\n" + step, 1)
workflow_path.write_text(workflow, encoding="utf-8")

status_path = ROOT / "PROJECT_STATUS.md"
status = status_path.read_text(encoding="utf-8")
if "## Grafik-Atlas-Integration (0.61)" not in status:
    status += """

## Grafik-Atlas-Integration (0.61)
- Fünf PNG-Atlanten für Terrain, Props, Figuren, Biome und Wasser/Felskanten eingebunden.
- Pixel-Art ist über Einstellungen auswählbar; Lite bleibt als bisheriger Renderer verfügbar.
- Atlanten werden beim Service-Worker-Install vorab in den Offline-Cache aufgenommen.
- Technische Asset-Prüfung: `python tests/visual_assets_smoke.py`.
"""
    status_path.write_text(status, encoding="utf-8")

# Remove the archives only after all required files have been copied.
for name in ["samurai-game-phase-0.61.zip", "welt-sheets.zip", "these files"]:
    path = ADD / name
    if path.exists():
        path.unlink()
try:
    ADD.rmdir()
except OSError:
    pass

print("Integrated 5 world atlases, visual selector, build tool and regression smoke test.")
