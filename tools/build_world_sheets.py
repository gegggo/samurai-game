#!/usr/bin/env python3
"""Baut die 5 Welt-Sheets (Layout wie js/render.js erwartet) aus den KI-Quellbildern.
  python tools/build_world_sheets.py --sprites <Asset-Sheet 1536x1024 RGBA> --scenes <3x3 Biome-Bild 1254x1254> [--out assets/images/world]
Ausgabe (PNG): world-tiles-full / world-props / world-actors / world-biome-overlays / world-water-cliffs
Abgeleitet/prozedural (kein Original-Art): Wald, Tiefwasser, Meer, Höhle, Asche, Lava, Düne, Treppe, Biome-Overlays, Wasser-/Felskanten.
Braucht: Pillow, numpy, scipy."""
import argparse, os, random
import numpy as np
from scipy import ndimage as ndi
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--sprites', required=True); ap.add_argument('--scenes', required=True)
ap.add_argument('--out', default='assets/images/world')
a = ap.parse_args()
S6 = Image.open(a.sprites).convert('RGBA'); S4 = Image.open(a.scenes).convert('RGB')
os.makedirs(a.out, exist_ok=True)
rnd = random.Random(7)

# ---------- Tiles: 64x64, Index = Typ*3 + Variante, 8 Spalten ----------
def mini(c, r):  # Mini-Tile aus Sprite-Sheet (oben links)
    x = round(6 + 71.7 * c) + 6; y = [9, 71, 137][r] + 4
    return S6.crop((x, y, x + 57, y + 50)).convert('RGB').resize((64, 64), Image.LANCZOS)
def scene(r, c, ox, oy, size=288):  # Ausschnitt aus 3x3-Bild
    x = c * 418 + ox; y = r * 418 + oy
    return S4.crop((x, y, x + size, y + size)).resize((64, 64), Image.BOX)
def seamless(img):  # kachelbar machen: Rand aus verschobener Kopie, harte Dither-Maske (Pixel bleiben scharf)
    p = np.array(img.convert('RGB')); h, w, _ = p.shape; sh = np.roll(p, (h // 2, w // 2), (0, 1))
    yy, xx = np.mgrid[0:h, 0:w]
    m = np.clip((1 - np.maximum(abs(yy - (h - 1) / 2) / ((h - 1) / 2), abs(xx - (w - 1) / 2) / ((w - 1) / 2))) * 2.4, 0, 1)
    noise = np.random.RandomState(3).rand(h, w)
    return Image.fromarray(np.where((m > noise)[..., None], p, sh).astype('uint8'))
def roll(img, dx, dy): return Image.fromarray(np.roll(np.array(img), (dy, dx), (0, 1)))
def mul(img, k): return Image.fromarray(np.clip(np.array(img).astype(float) * np.array(k), 0, 255).astype('uint8'))
def variants(base_list):  # genau 3 Varianten, ggf. per Verschiebung/Spiegelung ergaenzt
    v = list(base_list)
    while len(v) < 3:
        b = v[len(v) % len(base_list)]; n = len(v)
        v.append(roll(b, 21 * n, 37 * n).transpose(Image.FLIP_LEFT_RIGHT if n % 2 else Image.FLIP_TOP_BOTTOM))
    return v[:3]
def lava_from(img):
    l = np.array(img.convert('L')).astype(float); l = (l - l.min()) / max(1, np.ptp(l))
    stops = np.array([[90, 10, 5], [220, 70, 10], [255, 200, 60]]); pos = l * 2
    i = np.clip(pos.astype(int), 0, 1); f = (pos - i)[..., None]
    return Image.fromarray((stops[i] * (1 - f) + stops[i + 1] * f).astype('uint8'))
def stairs(base):
    p = np.array(base).astype(float)
    for y in range(0, 64, 16):
        p[y:y + 2] *= .45; p[y + 2:y + 4] *= 1.25; p[y + 4:y + 16] *= 1 - .06 * ((np.arange(12) / 12)[:, None, None])
    return Image.fromarray(np.clip(p, 0, 255).astype('uint8'))

grass = [seamless(scene(0, 0, 20, 20, 260)), seamless(scene(0, 0, 130, 30, 260)), seamless(scene(0, 0, 60, 130, 260))]
dirt = [seamless(scene(0, 1, 150, 150, 200)), seamless(scene(0, 1, 60, 60)), seamless(scene(0, 1, 100, 120))]
sand = [seamless(mini(1, 0)), seamless(mini(3, 0)), seamless(scene(0, 2, 160, 80, 120))]
def wcrop(c, y):
    x = round(6 + 71.7 * c) + 6; return S6.crop((x, y, x + 57, y + 50)).convert('RGB').resize((64, 64), Image.LANCZOS)
water = [seamless(wcrop(6, 90)), seamless(wcrop(7, 100)), seamless(wcrop(6, 140))]
stone = [mini(2, 1), mini(4, 0), scene(2, 2, 150, 110, 200)]
dark_rubble = [mini(2, 0), roll(mini(2, 0), 32, 16), mini(2, 0).transpose(Image.FLIP_LEFT_RIGHT)]
T = {
    0: grass,
    1: [mul(g, (.62, .82, .66)) for g in grass],
    2: [seamless(scene(1, 2, 40, 40)), seamless(scene(1, 2, 120, 90)), seamless(scene(1, 2, 60, 120))],
    3: [mini(4, 0), scene(2, 0, 60, 80), mini(4, 0).transpose(Image.FLIP_LEFT_RIGHT)],
    4: water,
    5: [mul(w, (.55, .62, .85)) for w in water],
    6: [seamless(mini(4, 1)), seamless(mini(3, 0)), seamless(scene(0, 1, 120, 20))],
    7: [mini(5, 1), roll(mini(5, 1), 0, 21), mini(5, 0)],
    8: sand,
    9: stone,
    10: [mul(d, (.55, .55, .65)) for d in dark_rubble],
    11: dirt,
    12: [seamless(scene(1, 1, 122, 32, 100)), seamless(scene(1, 1, 22, 122, 100)), seamless(scene(1, 1, 232, 290, 100))],
    13: [mul(Image.fromarray(np.repeat(np.array(d.convert('L'))[..., None], 3, 2)), (.55, .5, .5)) for d in dirt],
    14: [lava_from(w) for w in water],
    15: [seamless(scene(0, 2, 160, 80, 110)), seamless(scene(0, 2, 20, 230, 110)), seamless(scene(0, 2, 250, 120, 110))],
    16: [stairs(s) for s in stone],
    17: [mini(2, 1), mul(mini(2, 1), (.82, .82, .9)), mini(4, 0)],
    18: [mul(w, (.7, .8, 1.0)) for w in water],
}
sheet = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
for t in range(19):
    for v, im in enumerate(variants(T[t])):
        i = t * 3 + v; sheet.paste(im.convert('RGBA'), ((i % 8) * 64, (i // 8) * 64))
sheet.save(f'{a.out}/world-tiles-full.png')

# ---------- Props: 72x72, 4 Spalten, id 0..9 ----------
def clean(im):  # harte Alpha-Kante, Reste benachbarter Sprites (kleinere Teile) entfernen
    p = np.array(im); m = p[..., 3] >= 40; lab, n = ndi.label(ndi.binary_dilation(m, iterations=2))
    if n > 1: m &= lab == 1 + int(np.argmax(ndi.sum(m, lab, range(1, n + 1))))
    p[..., 3] = np.where(m, 255, 0); return Image.fromarray(p)
def fit(im, W, H, anchor='bottom'):
    im = clean(im); s = min(W / im.width, H / im.height); n = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    c = Image.new('RGBA', (W, H), (0, 0, 0, 0)); c.paste(n, ((W - n.width) // 2, H - n.height if anchor == 'bottom' else (H - n.height) // 2), n); return c
B = lambda b: S6.crop(b)
torii = B((482, 223, 630, 382)); torii_top = torii.crop((0, 0, torii.width, int(torii.height * .45)))
props = [B((770, 8, 959, 217)), B((1117, 6, 1257, 195)), B((838, 234, 905, 382)), None, B((625, 221, 836, 384)),
         B((838, 234, 905, 382)), B((1350, 6, 1446, 204)), B((1229, 207, 1292, 252)), B((5, 206, 247, 382)), B((922, 262, 1021, 374))]
P = Image.new('RGBA', (288, 216), (0, 0, 0, 0))
for i, im in enumerate(props):
    cell = clean(torii_top).resize((72, 72), Image.LANCZOS) if im is None else fit(im, 72, 72)
    P.paste(cell, ((i % 4) * 72, (i // 4) * 72))
P.save(f'{a.out}/world-props.png')

# ---------- Actors: 32x48, 4 Frames x 8 Zeilen ----------
CH = [(8,393,63,526),(73,394,120,529),(127,394,174,528),(180,394,226,529),(234,394,283,526),(291,394,343,529),(348,401,402,480),(404,397,454,481),(456,397,505,480),
      (507,398,556,531),(562,399,609,531),(615,397,663,530),(666,396,707,530),(717,399,756,530),(766,398,807,530),(819,397,864,531),(872,397,918,531),(925,389,998,529),(996,395,1059,530),(1062,388,1137,527)]
def front(i):
    x0, y0, x1, y1 = CH[i]; im = S6.crop((x0, y0, x1, y1)); al = np.array(im)[..., 3] > 40; rows = al.any(1); h = len(rows)
    if h > 100 and i not in (17, 19):  # Vorderansicht + Rueckansicht: am Leerraum trennen, sonst bei 52 %
        gap = [y for y in range(int(h * .35), int(h * .8)) if not rows[y]]
        cut = gap[0] if gap else int(h * .52); im = im.crop((0, 0, im.width, cut))
    return im
rows = [[0, 1, 2, 3], 16, 15, 17, 19, 9, 6, 8]  # samurai, bandit, ronin, armored, oni, monk, elder, merchant
A = Image.new('RGBA', (128, 384), (0, 0, 0, 0))
for r, spec in enumerate(rows):
    for f in range(4):
        cell = fit(front(spec[f] if isinstance(spec, list) else spec), 32, 48)
        if not isinstance(spec, list):  # Einzelpose: leichtes Wippen als Laufanimation
            c2 = Image.new('RGBA', (32, 48), (0, 0, 0, 0)); c2.paste(cell, (0, -1 if f % 2 else 0), cell); cell = c2
        A.paste(cell, (f * 32, r * 48))
A.save(f'{a.out}/world-actors.png')

# ---------- Biome-Overlays: 64x64, Spalten 0 Sakura, 1 Frost, 2 Bambus, 3 Festung; 3 Varianten (prozedural, transparent) ----------
def px(im, x, y, col):
    if 0 <= x < 64 and 0 <= y < 64: im.putpixel((x, y), col)
def overlay(col, v):
    im = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); r = random.Random(col * 10 + v)
    if col == 0:    # Sakura-Blueten
        for _ in range(11):
            x, y = r.randrange(62), r.randrange(62); c = r.choice([(255, 175, 200, 215), (240, 125, 165, 215), (255, 225, 235, 200)])
            for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)): px(im, x + dx, y + dy, c)
    elif col == 1:  # Frost: Glitzern + milchige Flecken
        for _ in range(4):
            cx, cy, rad = r.randrange(64), r.randrange(64), r.randrange(6, 12)
            for y in range(cy - rad, cy + rad):
                for x in range(cx - rad, cx + rad):
                    if (x - cx) ** 2 + (y - cy) ** 2 < rad * rad and r.random() < .6: px(im, x % 64, y % 64, (225, 238, 255, 40))
        for _ in range(7): px(im, r.randrange(64), r.randrange(64), (255, 255, 255, 235))
    elif col == 2:  # Bambus: Blattschatten + Blaetter
        for _ in range(5):
            cx, cy = r.randrange(64), r.randrange(64)
            for k in range(7): px(im, (cx + k) % 64, (cy + k // 2) % 64, (25, 80, 35, 90)); px(im, (cx + k) % 64, (cy + k // 2 + 1) % 64, (25, 80, 35, 90))
        for _ in range(8):
            x, y = r.randrange(60), r.randrange(60)
            for k in range(3): px(im, x + k, y + (k > 1), (110, 190, 70, 210))
    else:           # Festung: Staub + Moos
        for _ in range(26): px(im, r.randrange(64), r.randrange(64), (70, 66, 62, 95))
        for _ in range(9):
            x, y = r.randrange(62), r.randrange(62); px(im, x, y, (95, 140, 60, 190)); px(im, x + 1, y, (95, 140, 60, 190))
    return im
Bm = Image.new('RGBA', (256, 192), (0, 0, 0, 0))
for c in range(4):
    for v in range(3): Bm.paste(overlay(c, v), (c * 64, v * 64))
Bm.save(f'{a.out}/world-biome-overlays.png')

# ---------- Wasser-/Felskanten: 64x64, 8 Spalten; Zelle d*4+v (Wasser, d=N,O,S,W), 16+d*4+v (Fels) ----------
def edge(kind, d, v):
    r = random.Random(kind * 100 + d * 10 + v); im = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    for i in range(64):
        depth = r.randrange(3, 7) if kind == 0 else r.randrange(5, 9)
        for k in range(depth):
            if kind == 0: col = (255, 255, 255, 235) if k < 2 else (205, 182, 128, 215) if k < 4 else (110, 95, 70, 120)
            else: col = (150, 148, 152, 235) if k < 1 else (62, 60, 68, 235) if k < depth - 1 else (35, 34, 40, 200)
            x, y = {0: (i, k), 1: (63 - k, i), 2: (i, 63 - k), 3: (k, i)}[d]; im.putpixel((x, y), col)
    return im
Dm = Image.new('RGBA', (512, 256), (0, 0, 0, 0))
for kind in range(2):
    for d in range(4):
        for v in range(4):
            n = kind * 16 + d * 4 + v; Dm.paste(edge(kind, d, v), ((n % 8) * 64, (n // 8) * 64))
Dm.save(f'{a.out}/world-water-cliffs.png')
print('fertig:', os.listdir(a.out))
