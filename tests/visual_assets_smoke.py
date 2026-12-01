#!/usr/bin/env python3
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
    "world-extra-tiles.png": (256, 192),
    "world-pickups.png": (64, 16),
}
for name, dimensions in EXPECTED.items():
    path = WORLD / name
    assert path.is_file() and path.stat().st_size > 1000, f"Missing/empty atlas: {name}"
    with path.open("rb") as image:
        header = image.read(24)
    assert header[:8] == b"\x89PNG\r\n\x1a\n", f"Invalid PNG: {name}"
    actual = struct.unpack(">II", header[16:24])
    assert actual == dimensions, f"{name}: expected {dimensions}, got {actual}"

berry_icon = ROOT / "assets/images/items/icons/berry.png"
assert berry_icon.is_file() and berry_icon.stat().st_size > 1000, "Missing berry inventory icon"
with berry_icon.open("rb") as image:
    header = image.read(24)
assert header[:8] == b"\\x89PNG\\r\\n\\x1a\\n", "Invalid berry icon PNG"
assert struct.unpack(">II", header[16:24]) == (256, 256), "Berry icon must be 256x256"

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
print(f"PASS: {len(EXPECTED)} PNG atlases, mode selector, renderer paths and offline precache")

# The hand-authored region transition atlas is SVG so it remains crisp at every zoom.
from pathlib import Path as _RegionPath
_region_svg = _RegionPath(__file__).resolve().parents[1] / "assets/images/world/world-region-transitions.svg"
_region_text = _region_svg.read_text(encoding="utf-8")
assert 'viewBox="0 0 256 256"' in _region_text, "Region-transition SVG must use a 256x256 atlas"
assert _region_text.count('<g transform="translate(') >= 16, "Region-transition SVG must contain 16 cells"
