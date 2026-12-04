#!/usr/bin/env python3
"""Static integrity check for the sprite atlases and renderer wiring in PR 37."""
from pathlib import Path
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SPRITES = ROOT / "assets/images/sprites"
manifest = json.loads((SPRITES / "props-atlas.json").read_text(encoding="utf-8"))
assert manifest.get("version") == 1
assert len(manifest.get("sheets", [])) == 5
assert len(manifest.get("sprites", {})) == 299
scale = float(manifest.get("scale", 1))
assert scale == 0.5
dimensions = []
for sheet in manifest["sheets"]:
    path = ROOT / sheet
    assert path.is_file() and path.stat().st_size > 0, f"Missing or empty atlas: {sheet}"
    with Image.open(path) as im:
        assert im.format == "WEBP", f"Unexpected image format: {sheet}"
        dimensions.append(im.size)
        im.verify()
for sprite_id, entry in manifest["sprites"].items():
    assert isinstance(entry.get("sheet"), int) and 0 <= entry["sheet"] < len(dimensions), sprite_id
    assert all(isinstance(entry.get(k), (int, float)) for k in ("x", "y", "w", "h")), sprite_id
    assert entry["w"] > 0 and entry["h"] > 0, sprite_id
    width, height = dimensions[entry["sheet"]]
    assert entry["x"] >= 0 and entry["y"] >= 0, sprite_id
    assert (entry["x"] + entry["w"]) * entry.get("k", scale) <= width, sprite_id
    assert (entry["y"] + entry["h"]) * entry.get("k", scale) <= height, sprite_id
for rarity in ("common", "uncommon", "rare", "epic", "legendary"):
    for state in ("closed", "open"):
        assert f"prop_chest_{rarity}_{state}" in manifest["sprites"]
for frame in range(4):
    assert f"prop_campfire_{frame}" in manifest["sprites"]
for variant in ("a", "b", "c", "door", "grate"):
    assert f"prop_cave_{variant}" in manifest["sprites"]
for name in ("deco_target", "deco_training_dummy", "deco_crate", "deco_sack", "deco_torii_small"):
    assert name in manifest["sprites"]

render = (ROOT / "js/render.js").read_text(encoding="utf-8")
index = (ROOT / "index.html").read_text(encoding="utf-8")
worker = (ROOT / "sw.js").read_text(encoding="utf-8")
decor = (ROOT / "js/decor.js").read_text(encoding="utf-8")
assert "props-atlas.json?v=2" in render and "R.drawSprite" in render
assert "prop_chest_' + (s.rar" in render and "prop_campfire_' + frame" in render
assert 'js/decor.js?v=4' in index
assert "props-atlas-4.webp" in worker
assert "deco_target" in decor and "torii_small" in decor
print("PASS: 299 sprites, 5 WebP atlases, renderer, decor and offline precache")
