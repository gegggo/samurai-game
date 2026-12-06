"""Baut flache Basiskacheln fuer Gras und Wald (je 3 Varianten).

Idee: world-tiles-full.png hat 3 Varianten je Kachel, jede mit gebackenen Blumen,
Steinchen und Buescheln. Fuer den Test "flaechiger Look" brauchen wir eine ruhige
Basis. Statt neu zu malen nehmen wir pro Pixel den Median ueber alle Varianten
(inkl. der gespiegelten Fassungen): Blumen liegen in jeder Variante woanders,
das Gras nicht, also bleibt Gras mit Textur uebrig.

Damit der Boden nicht einfarbig wirkt, gibt es pro Biom drei Fassungen:
  0 ruhige Basis, 1 aufgehellt mit Flecken, 2 mit Erd-/Grasflecken gemischt.

Ergebnis: assets/images/world/world-plain-tiles.png
  Zellen 0-2 = Gras, 3-5 = Wald (T.GRASS = 0, T.FOREST = 1), je 64x64.

Aufruf: /tmp/venv/bin/python tools/build_plain_tiles.py
"""
from pathlib import Path

from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "assets/images/world/world-tiles-full.png"
OUT = ROOT / "assets/images/world/world-plain-tiles.png"
CELL = 64
TYPES = [(0, "grass"), (1, "forest")]
DIRT = 11  # T.DIRT als Farbspender fuer gemischten Boden


def cell(sheet, index):
    return sheet.crop(((index % 8) * CELL, (index // 8) * CELL,
                       (index % 8) * CELL + CELL, (index // 8) * CELL + CELL))


def flipped(img, transform):
    if transform & 1:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    if transform & 2:
        img = img.transpose(Image.FLIP_TOP_BOTTOM)
    return img


def plain(sheet, tile_type):
    """Median ueber alle 12 Fassungen: gebackene Deko faellt weg, Textur bleibt."""
    variants = []
    for v in range(12):
        variants.append(flipped(cell(sheet, tile_type * 3 + v % 3), v // 3))
    px = [img.load() for img in variants]
    out = Image.new("RGBA", (CELL, CELL))
    op = out.load()
    for y in range(CELL):
        for x in range(CELL):
            op[x, y] = (sorted(p[x, y][0] for p in px)[6],
                        sorted(p[x, y][1] for p in px)[6],
                        sorted(p[x, y][2] for p in px)[6], 255)
    return out


def patches(seed):
    """Weiche, unregelmaessige Flecken als Maske (64x64, L-Mode)."""
    import random
    rnd = random.Random(seed)
    mask = Image.new("L", (CELL, CELL), 0)
    mp = mask.load()
    for _ in range(9):
        cx, cy = rnd.randrange(CELL), rnd.randrange(CELL)
        rx, ry = rnd.randint(6, 20), rnd.randint(6, 20)
        for y in range(CELL):
            for x in range(CELL):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if d < 1:
                    mp[x, y] = max(mp[x, y], int(255 * (1 - d)))
    return mask


def main():
    sheet = Image.open(SHEET).convert("RGBA")
    bases = {t: plain(sheet, t) for t, _ in TYPES}
    dirt = plain(sheet, DIRT)

    grass, forest = bases[0], bases[1]

    def soft(seed, strength):
        """Flecken mit gedaempfter Deckkraft: Farbunterschied ohne harte Loecher."""
        return patches(seed).point(lambda v: int(v * strength))

    def tinted(img, rgb, amount):
        return Image.blend(img, Image.new(img.mode, img.size, rgb + (255,)), amount)

    def mixed(base, rgb, amount, seed, strength):
        return Image.composite(tinted(base, rgb, amount), base, soft(seed, strength))

    variants = {
        # Gras: gelb-gruen aufgehellt, daneben eine erdigere Fassung.
        0: [grass,
            mixed(ImageEnhance.Brightness(grass).enhance(1.10), (196, 210, 92), .40, 11, .85),
            mixed(ImageEnhance.Brightness(grass).enhance(.94), (104, 132, 70), .38, 23, .8)],
        # Wald: helles Grasgruen durchsetzt, zweite Fassung dunkler mit Laubton.
        1: [forest,
            mixed(ImageEnhance.Brightness(forest).enhance(1.14), (126, 184, 92), .40, 31, .85),
            mixed(ImageEnhance.Brightness(forest).enhance(.94), (108, 88, 52), .26, 47, .7)],
    }

    out = Image.new("RGBA", (CELL * 6, CELL))
    for tile_type, name in TYPES:
        for i, img in enumerate(variants[tile_type]):
            out.paste(img, ((tile_type * 3 + i) * CELL, 0))
        print("plain", name, "x3")
    out.save(OUT)
    print("geschrieben:", OUT.relative_to(ROOT), out.size)


if __name__ == "__main__":
    main()
