#!/usr/bin/env python3
"""Build the 256x256 region-transition atlas.

Two modes:

  --svg    write assets/images/world/world-region-transitions.svg (hand-drawn patterns,
           16 cells of 64x64). No source sheet needed.
  --source write a PNG atlas from a 1254x1254, 4x4 source sheet.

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

The boundary is a stepped line through the cell middle (32 px). It starts and ends
exactly on the middle of the cell edge, so stacked or side-by-side transition cells
join without a jump. js/render.js clips a band of 0.17-0.38 tiles along that edge;
the clipped area always holds the neighbour material only.
"""
import argparse
from pathlib import Path

# Palette and pixel speckles of the animated SVG atlas.
PATTERNS = {
    "grass": ("#347f2d", "#79bd42", "#d4c660"),
    "dirt": ("#80502f", "#b98b59", "#4a503d"),
    "sand": ("#d0b171", "#eedca6", "#ad8c55"),
    "rock": ("#59615f", "#899188", "#3e4847"),
    "snow": ("#e0e8e5", "#f9ffff", "#a9c1c5"),
}
DOTS = "M2 4h2v1H2zM9 8h3v1H9zM5 13h2v1H5zM13 2h1v3h-1z"
DOTS2 = "M4 10h2v1H4zM11 14h2v1h-2z"
# Stepped offsets along the boundary (every 8 px). First and last are 0 so the
# edge meets the cell border exactly in the middle.
JAG = [0, 3, -2, 5, -4, 2, 6, -3, 0]
ROWS = [("grass", "dirt"), ("grass", "sand"), ("grass", "rock"), ("dirt", "snow")]


def patterns_svg() -> str:
    out = []
    for name, (base, light, dark) in PATTERNS.items():
        out.append(
            f'<pattern id="{name}" width="16" height="16" patternUnits="userSpaceOnUse">'
            f'<rect width="16" height="16" fill="{base}"/>'
            f'<path d="{DOTS}" fill="{light}"/><path d="{DOTS2}" fill="{dark}"/></pattern>'
        )
    return "\n".join(out)


def vertical_jag() -> list[tuple[int, int]]:
    return [(32 + d, k * 8) for k, d in enumerate(JAG)]


def horizontal_jag() -> list[tuple[int, int]]:
    return [(k * 8, 32 + d) for k, d in enumerate(JAG)]


def pts(points: list[tuple[int, int]]) -> str:
    return " ".join(f"{x},{y}" for x, y in points)


def cell_svg(x: int, y: int, a: str, b: str, col: int) -> str:
    vj, hj = vertical_jag(), horizontal_jag()
    if col == 0:      # a left, b right
        base, poly = a, vj + [(64, 64), (64, 0)]
    elif col == 1:    # b left, a right
        base, poly = b, vj + [(0, 64), (0, 0)]
    elif col == 2:    # a top, b bottom
        base, poly = a, hj + [(64, 64), (0, 64)]
    else:             # b top, a bottom
        base, poly = b, hj + [(64, 0), (0, 0)]
    line = pts(vj if col < 2 else hj)
    return (
        f'<g transform="translate({x} {y})">'
        f'<rect width="64" height="64" fill="url(#{base})"/>'
        f'<polygon points="{pts(poly)}" fill="url(#{a if base == b else b})"/>'
        f'<polyline points="{line}" fill="none" stroke="#302a24" '
        f'stroke-opacity=".35" stroke-width="1"/></g>'
    )


def build_svg(out: Path) -> None:
    cells = []
    for row, (a, b) in enumerate(ROWS):
        for col in range(4):
            cells.append(cell_svg(col * 64, row * 64, a, b, col))
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" '
        'viewBox="0 0 256 256" shape-rendering="crispEdges"><defs>\n'
        + patterns_svg()
        + "\n</defs>"
        + "".join(cells)
        + "</svg>\n"
    )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(svg, encoding="utf-8")
    print(f"Built {out} ({out.stat().st_size} bytes)")


def build_png(source: Path, out: Path) -> None:
    from PIL import Image
    sheet = Image.open(source).convert("RGB")
    if sheet.size != (1254, 1254):
        raise SystemExit(f"Expected 1254x1254 source sheet, got {sheet.size}")

    bounds = [round(i * 1254 / 4) for i in range(5)]
    atlas = Image.new("RGB", (256, 256))
    for row in range(4):
        for col in range(4):
            tile = sheet.crop((bounds[col], bounds[row], bounds[col + 1], bounds[row + 1]))
            tile = tile.resize((64, 64), Image.Resampling.LANCZOS)
            atlas.paste(tile, (col * 64, row * 64))

    atlas = atlas.quantize(colors=64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    out.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(out, optimize=True)
    print(f"Built {out} ({out.stat().st_size} bytes)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", help="1254x1254 4x4 transition sheet (PNG mode)")
    parser.add_argument("--out", default=None, help="output file")
    parser.add_argument("--svg", action="store_true", help="write the 256x256 SVG atlas")
    args = parser.parse_args()

    if args.svg:
        build_svg(Path(args.out or "assets/images/world/world-region-transitions.svg"))
        return
    if not args.source:
        raise SystemExit("Need --source for a PNG atlas, or --svg for the SVG atlas.")
    build_png(Path(args.source), Path(args.out or "assets/images/world/world-region-transitions.png"))


if __name__ == "__main__":
    main()
