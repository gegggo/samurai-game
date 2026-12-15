#!/usr/bin/env python3
"""Smoke checks for the optional pixel-art atlas renderer and Lite fallback."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WORLD = ROOT / "assets/images/world"
EXPECTED = {
    "world-tiles-full.png": (512, 512),
    "world-props.png": (288, 216),
    "world-actors.png": (128, 384),
    "world-biome-overlays.png": (256, 192),
    "world-water-cliffs.png": (512, 256),
    "world-extra-tiles.png": (256, 192),
    "world-pickups.png": (64, 16),
}
for name, dimensions in EXPECTED.items():
    path = WORLD / name
    assert path.is_file() and path.stat().st_size > 0, f"Missing/empty atlas: {name}"
    with Image.open(path) as image:
        assert image.format == "PNG", f"Invalid PNG: {name}"
        assert image.size == dimensions, f"{name}: expected {dimensions}, got {image.size}"
        image.verify()

berry_icon = ROOT / "assets/images/items/icons/berry.png"
assert berry_icon.is_file() and berry_icon.stat().st_size > 0, "Missing berry inventory icon"
with Image.open(berry_icon) as image:
    assert image.format == "PNG", "Invalid berry icon PNG"
    assert image.size == (256, 256), "Berry icon must be 256x256"
    image.verify()

index = (ROOT / "index.html").read_text()
render = (ROOT / "js/render.js").read_text()
menus = (ROOT / "js/menus.js").read_text()
visual = (ROOT / "js/visual.js").read_text()
worker = (ROOT / "sw.js").read_text()
seals = (ROOT / "js/seals.js").read_text()
for filename in ("final-portal.svg", "gem-altar.svg"):
    svg_path = ROOT / "assets/images/sprites" / filename
    assert svg_path.is_file() and svg_path.stat().st_size > 0, f"Missing seal sprite: {filename}"
    svg = svg_path.read_text(encoding="utf-8")
    assert 'shape-rendering="crispEdges"' in svg and 'viewBox="0 0 512 512"' in svg, f"{filename} must be a crisp 512px SVG"
    assert filename in seals and filename in worker, f"{filename} is not wired and precached"
assert 'js/visual.js?v=' in index, "Versioned visual.js script missing"
assert index.index('js/visual.js') < index.index('js/render.js')
for name in EXPECTED:
    assert name in render, f"Renderer does not reference {name}"
    assert name in worker, f"Service worker does not precache {name}"
assert "['pixel', 'lite', '3d']" in menus, "Visual mode selector missing"
assert "SW.Visual.isSwitching()" in menus and "SW.Loader.switchTo(m, refresh)" in menus, "Guarded visual switch path missing"
assert "b.dataset.visual = m" in menus and "SW.Visual.beginSwitch(m)" in menus and "SW.Visual.endSwitch" in menus, "Visual switch lock and fallback missing"
assert "SW.Visual.set(m)" not in menus, "Direct visual mode change must not bypass the switch lock"
assert "mode: 'pixel'" in visual and "V.set" in visual and "beginSwitch" in visual and "isSwitching" in visual
assert "SW.Visual.isPixel()" in render, "Pixel renderer path missing"
assert "ART.pickups.src" in render and "drawImage(ART.pickups" in render, "Collectible pickup sprites are not wired into the renderer"
assert "drawRegionTransitionHalf" in render and "regionTransitionInfo" in render, "Region-transition renderer path missing"
assert "regionTransitionPairs: 4" in render, "Expected four material-pair transitions"
assert "EXTRA_TILE_VARIANTS" in render and "[T.GRASS, [0, 1, 2]]" in render, "Grass and extra terrain tile mappings missing"
assert "TRANSFORMABLE_TILES" in render and "renderedTileVariants: 12" in render, "Mirrored terrain variants missing"
assert "REGION_TILE_FILTERS" in render and "terrainRegionAt" in render, "Region-aware tile variants missing"
assert "roomItem(c, d, s, sx, sy, u)" in render and "s.roomItems" in render, "Decorated interiors missing"
assert "drawExtraTransitionEdge" in render, "Extra shoreline/cliff renderer missing"
assert "solidAt(x, y)" in (ROOT / "js/world.js").read_text(), "Precise room collision path missing"
assert "structSolidAt(x, y)" in (ROOT / "js/world.js").read_text(), "Room furniture collision path missing"
assert "extra: inspect(ART.extra)" in render, "Extra atlas status missing"
assert "!SW.Visual || !SW.Visual.isPixel()" in render, "Lite fallback path missing"
print(f"PASS: {len(EXPECTED)} PNG atlases, seal SVGs, mode selector, renderer paths and offline precache")

# The hand-authored region transition atlas is SVG so it remains crisp at every zoom.
_region_svg = ROOT / "assets/images/world/world-region-transitions.svg"
_region_text = _region_svg.read_text(encoding="utf-8")
assert 'viewBox="0 0 256 256"' in _region_text, "Region-transition SVG must use a 256x256 atlas"
assert _region_text.count('<g transform="translate(') >= 16, "Region-transition SVG must contain 16 cells"
