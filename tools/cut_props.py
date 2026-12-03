#!/usr/bin/env python3
"""Schneidet Truhen (5 Seltenheiten x zu/offen), Lagerfeuer (4 Frames), Höhleneingänge (5) aus Sheet 1536x1024.
python tools/cut_props.py <sheet.png>  -> assets/images/sprites/props/*.png + Manifest-Einträge prop_<name>."""
import sys, json, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
OUT = 'assets/images/sprites'
RAR = ['common', 'uncommon', 'rare', 'epic', 'legendary']
CX = [203, 358, 517, 674, 829]
BOX = {}  # name -> (x0,y0,x1,y1) grobe Suchfläche
for r, cx in zip(RAR, CX):
    BOX[f'chest_{r}_closed'] = (cx - 62, 112, cx + 62, 222); BOX[f'chest_{r}_open'] = (cx - 62, 228, cx + 62, 352)
for i, cx in enumerate([1056, 1185, 1313, 1441]): BOX[f'campfire_{i}'] = (cx - 66, 95, cx + 66, 280)
for n, (a, b) in zip(['cave_a', 'cave_b', 'cave_c', 'cave_door', 'cave_grate'], [(10, 215), (222, 410), (420, 590), (615, 790), (795, 960)]): BOX[n] = (a, 435, b, 695)
im = Image.open(sys.argv[1]).convert('RGB'); a = np.array(im).astype(int)
man = json.load(open(f'{OUT}/manifest.json')); os.makedirs(f'{OUT}/props', exist_ok=True)
for name, (x0, y0, x1, y1) in BOX.items():
    c = a[y0:y1, x0:x1]; mx, mn = c.max(2), c.min(2); sat = (mx - mn) / np.maximum(mx, 1)
    m = (sat > .22) | (mx > 150)
    m = ndi.binary_closing(m, iterations=3); m = ndi.binary_fill_holes(m)
    lab, n = ndi.label(m)
    if n == 0: print('leer', name); continue
    big = np.argmax(ndi.sum(m, lab, range(1, n + 1))) + 1; m = ndi.binary_dilation(lab == big, iterations=3)  # dunkle Kontur mitnehmen
    rgba = np.dstack([c, np.where(m, 255, 0)]).astype(np.uint8); t = Image.fromarray(rgba, 'RGBA'); t = t.crop(t.getchannel('A').getbbox())
    t.save(f'{OUT}/props/{name}.png'); man['prop_' + name] = {'f': f'props/{name}.png', 'w': t.width, 'h': t.height, 'sheet': 15}
json.dump(man, open(f'{OUT}/manifest.json', 'w'), separators=(',', ':')); print('ok')
