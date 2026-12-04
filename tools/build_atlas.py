#!/usr/bin/env python3
"""Packt die vom Mix genutzten Einzel-Sprites (cat ground|tree|house mit grp) in verlustfreie WebP-Sheets.
python tools/build_atlas.py <sprites-quellordner mit manifest.json>
Hängt Sheets 5.. und Einträge (k=1, cat, grp) an assets/images/sprites/props-atlas.json an; die 4 Props-Sheets bleiben."""
import sys, json, os
from PIL import Image
SRC = sys.argv[1]; OUT = 'assets/images/sprites'; JS = f'{OUT}/props-atlas.json'; W = 2048; PAD = 2
atlas = json.load(open(JS))
atlas['sprites'] = {k: v for k, v in atlas['sprites'].items() if 'k' not in v}
atlas['sheets'] = atlas['sheets'][:4]
man = json.load(open(f'{SRC}/manifest.json'))
use = sorted((k, e) for k, e in man.items() if e.get('cat') in ('ground', 'tree', 'house') and e.get('grp'))
use.sort(key=lambda t: -t[1]['h'])  # Shelf-Packing nach Höhe
sheets, x, y, rowh = [Image.new('RGBA', (W, W))], 0, 0, 0
def edge(im):  # Rand-Pixel in den Padding kopieren: kein Durchschimmern bei Nearest-Skalierung
    w, h = im.size; o = Image.new('RGBA', (w + 2 * PAD, h + 2 * PAD)); o.paste(im, (PAD, PAD))
    for i in range(PAD):
        o.paste(im.crop((0, 0, 1, h)).resize((1, h)), (i, PAD)); o.paste(im.crop((w - 1, 0, w, h)), (w + PAD + i, PAD))
    for i in range(PAD):
        o.paste(o.crop((0, PAD, w + 2 * PAD, PAD + 1)), (0, i)); o.paste(o.crop((0, h + PAD - 1, w + 2 * PAD, h + PAD)), (0, h + PAD + i))
    return o
for k, e in use:
    im = Image.open(f"{SRC}/{e['f']}").convert('RGBA'); t = edge(im); tw, th = t.size
    if x + tw > W: x, y, rowh = 0, y + rowh, 0
    if y + th > W: sheets.append(Image.new('RGBA', (W, W))); x = y = rowh = 0
    sheets[-1].paste(t, (x, y)); atlas['sprites'][k] = {'sheet': 3 + len(sheets), 'x': x + PAD, 'y': y + PAD, 'w': im.width, 'h': im.height, 'k': 1, 'cat': e['cat'], 'grp': e['grp']}
    x += tw; rowh = max(rowh, th)
for i, s in enumerate(sheets):
    s = s.crop((0, 0, W, W if i < len(sheets) - 1 else min(W, y + rowh))); n = f'props-atlas-{5 + i}.webp'
    s.save(f'{OUT}/{n}', lossless=True, quality=100, method=6); atlas['sheets'].append(f'{OUT}/{n}')
    print(n, s.size, os.path.getsize(f'{OUT}/{n}') // 1024, 'KB')
json.dump(atlas, open(JS, 'w'), separators=(',', ':')); print(len(use), 'Sprites ->', len(sheets), 'Sheets')
