#!/usr/bin/env python3
"""Schneidet nahtlose Boden-Tiles (Gras/Erde/Sand/Schnee/Stein, je 4) aus dem Boden-Sheet (Bild 1, 1536x1024, Block links oben).
python tools/cut_seamless.py <sheet.png>  -> assets/images/sprites/seam/*.png + Einträge (cat ground, grp seam_*) in sprites/manifest.json
Nach classify_sprites.py erneut ausführen (das überschreibt cat/grp nicht für seam_*)."""
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
OUT = 'assets/images/sprites'; names = ['grass', 'dirt', 'sand', 'snow', 'stone']; INSET = 3
im = Image.open(sys.argv[1]).convert('RGB'); a = np.array(im).astype(int)
blk = a[45:450, 10:410]; mask = ndi.binary_opening(blk.max(2) > 60, iterations=2)  # heller als dunkler Sheet-Hintergrund
lab, n = ndi.label(mask); boxes = []
for i, sl in enumerate(ndi.find_objects(lab), 1):
    h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
    if 55 <= w <= 90 and 55 <= h <= 90: boxes.append((sl[0].start, sl[1].start, h, w))
boxes.sort(); assert len(boxes) == 20, f'{len(boxes)} Tiles gefunden, erwartet 20'
man = json.load(open(f'{OUT}/manifest.json')); import os; os.makedirs(f'{OUT}/seam', exist_ok=True)
for r in range(5):
    row = sorted(boxes[r * 4:r * 4 + 4], key=lambda b: b[1])
    for c, (y, x, h, w) in enumerate(row, 1):
        s = min(h, w) - 2 * INSET; t = im.crop((10 + x + INSET, 45 + y + INSET, 10 + x + INSET + s, 45 + y + INSET + s))
        f = f'seam/{names[r]}_{c}.png'; t.convert('RGBA').save(f'{OUT}/{f}')
        man[f'seam_{names[r]}_{c}'] = {'f': f, 'w': s, 'h': s, 'sheet': 14, 'cat': 'ground', 'grp': 'seam_' + names[r]}
json.dump(man, open(f'{OUT}/manifest.json', 'w'), separators=(',', ':'))
print('ok', len(boxes))
