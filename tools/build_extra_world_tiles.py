#!/usr/bin/env python3
"""Build the 256x192 extra-world atlas from the supplied 768x512 source sheet."""
import argparse
from pathlib import Path
from PIL import Image

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True, help="768x512 source atlas")
    parser.add_argument("--out", default="assets/images/world/world-extra-tiles.png")
    args = parser.parse_args()
    source = Image.open(args.source).convert("RGB")
    if source.size != (768, 512):
        raise SystemExit(f"Expected 768x512 source atlas, got {source.size}")
    atlas = Image.new("RGB", (256, 192))
    for row in range(6):
        y0, y1 = round(row * 512 / 6), round((row + 1) * 512 / 6)
        for col in range(8):
            x0, x1 = round(col * 768 / 8), round((col + 1) * 768 / 8)
            tile = source.crop((x0, y0, x1, y1)).resize((32, 32), Image.Resampling.LANCZOS)
            atlas.paste(tile, (col * 32, row * 32))
    atlas = atlas.quantize(colors=32, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    output = Path(args.out)
    output.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output, optimize=True)
    print(f"Built {output} ({output.stat().st_size} bytes)")

if __name__ == "__main__":
    main()
