#!/usr/bin/env python3
"""Schneidet Kleinteile/Deko (Block unten links im Boden-Sheet, Bild 1 1536x1024) frei und schreibt assets/images/sprites/deco/*.png
+ Manifest-Einträge deco_<name> (ohne cat/grp). python tools/cut_deco.py <sheet.png>   Nach classify_sprites.py erneut ausführen."""
import sys, json, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
OUT = 'assets/images/sprites'; X0, Y0, X1, Y1 = 10, 755, 555, 1000
NAMES = [None, None, None, 'campfire', 'lantern', 'sign', 'banner_hang', 'banner_pole', 'grave_a', 'grave_b', 'well', 'pot', 'barrel', 'barrel_big', 'jar', 'flower_small',
         None, 'flower_pink', 'flower_yellow', 'flower_orange', 'cart', 'lantern_b', 'rock_flowers', 'rock_a', 'rock_b', 'urn']  # None = Truhen/Höhle: andere Systeme
im = Image.open(sys.argv[1]).convert('RGB'); a = np.array(im).astype(int)[Y0:Y1, X0:X1]
bg = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), 0); m = np.abs(a - bg).max(2) > 38
lab, n = ndi.label(ndi.binary_dilation(m, iterations=4)); boxes = []
for i, sl in enumerate(ndi.find_objects(lab), 1):
    if (m[sl] & (lab[sl] == i)).sum() > 150: boxes.append((sl[0].start, sl[1].start, sl[0].stop, sl[1].stop))
boxes.sort(key=lambda b: (round(b[0] / 70), b[1])); assert len(boxes) == len(NAMES), len(boxes)
man = json.load(open(f'{OUT}/manifest.json')); os.makedirs(f'{OUT}/deco', exist_ok=True)
for name, (y0, x0, y1, x1) in zip(NAMES, boxes):
    if not name: continue
    c = a[y0:y1, x0:x1]; far = np.abs(c - bg).max(2) <= 30  # Hintergrund = zusammenhängend mit dem Rand und nahe der Hintergrundfarbe
    l2, _ = ndi.label(far); edge = set(l2[0]) | set(l2[-1]) | set(l2[:, 0]) | set(l2[:, -1]); edge.discard(0)
    bgm = np.isin(l2, list(edge)); rgba = np.dstack([c, np.where(bgm, 0, 255)]).astype(np.uint8)
    t = Image.fromarray(rgba, 'RGBA'); bb = t.getchannel('A').getbbox(); t = t.crop(bb)
    t.save(f'{OUT}/deco/{name}.png'); man['deco_' + name] = {'f': f'deco/{name}.png', 'w': t.width, 'h': t.height, 'sheet': 14}
json.dump(man, open(f'{OUT}/manifest.json', 'w'), separators=(',', ':')); print('ok')
