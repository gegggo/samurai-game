#!/usr/bin/env python3
"""Build a 256x256 region-transition atlas from a 1254x1254, 4x4 source sheet.

Rows:
  0 grass <-> dirt
  1 grass <-> sand
  2 grass <-> stone
  3 dirt <-> snow

Columns per row:
  0 first material left, second right
  1 second left, first right
  2 first material top, second bottom
  3 second top, first bottom
"""
import argparse
from pathlib import Path
from PIL import Image

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True, help="1254x1254 4x4 transition sheet")
    parser.add_argument("--out", default="assets/images/world/world-region-transitions.png")
    args = parser.parse_args()

    source = Image.open(args.source).convert("RGB")
    if source.size != (1254, 1254):
        raise SystemExit(f"Expected 1254x1254 source sheet, got {source.size}")

    bounds = [round(i * 1254 / 4) for i in range(5)]
    atlas = Image.new("RGB", (256, 256))
    for row in range(4):
        for col in range(4):
            tile = source.crop((bounds[col], bounds[row], bounds[col + 1], bounds[row + 1]))
            tile = tile.resize((64, 64), Image.Resampling.LANCZOS)
            atlas.paste(tile, (col * 64, row * 64))

    atlas = atlas.quantize(colors=64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output, optimize=True)
    print(f"Built {output} ({output.stat().st_size} bytes)")

if __name__ == "__main__":
    main()
