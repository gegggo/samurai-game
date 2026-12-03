#!/usr/bin/env python3
"""Ergänzt manifest.json um cat (ground|tree|house|other) und grp (Gruppe) per Farb-/Formheuristik. python tools/classify_sprites.py"""
import json, colorsys
import numpy as np
from PIL import Image
D = 'assets/images/sprites/'; man = json.load(open(D + 'manifest.json')); cnt = {}
def hsv(rgb): return colorsys.rgb_to_hsv(*(np.array(rgb) / 255))
for k, e in man.items():
    im = np.array(Image.open(D + e['f']).convert('RGBA')).astype(float); al = im[..., 3] > 128; w, h = e['w'], e['h']
    cov = al.mean(); px = im[..., :3][al]
    e['cat'] = 'other'; e.pop('grp', None)
    if len(px) < 50: continue
    m = px.mean(0); H, S, V = hsv(m)
    R, G, B = m
    beige = ((abs(im[..., 0] - 215) < 30) & (abs(im[..., 1] - 180) < 30) & (abs(im[..., 2] - 130) < 35) & al)
    if (im[..., :3].max(2) < 40)[al].mean() > .45: continue  # Beschriftung/Ränder/Schwarzreste
    navy = ((im[..., 2] > im[..., 0] + 12) & (im[..., 2] < 150) & (im[..., 1] < 110) & al).mean(); dark = (im[..., :3].max(2) < 45)[al].mean()
    lbl = ((abs(im[..., 0] - 215) < 30) & (abs(im[..., 1] - 180) < 30) & (abs(im[..., 2] - 130) < 35) & al)[:int(h * .3)].mean()
    if cov > .93 and .8 < w / h < 1.25 and w >= 40 and (w <= 130 or e['sheet'] == 9) and navy < .02 and dark < .05 and lbl < .12:  # Bodenfliese
        e['cat'] = 'ground'
        g = ('water' if B > R + 25 and B > G - 5 and H > .45 else 'snow' if V > .62 and S < .35 and B > R else 'lava' if ((im[..., 0] > 220) & (im[..., 1] > 90) & (im[..., 1] < 200) & (im[..., 2] < 80) & al).mean() > .03 and (im[..., :3].max(2) < 70)[al].mean() > .3
             else 'sand' if R > 150 and G > 120 and B < 140 and H < .16 else 'sakura' if R > G + 20 and B > 100 and H > .85 or (R > G + 10 and B > 90 and H < .05 and V > .6)
             else 'autumn' if R > G + 20 and S > .45 and V > .5 else 'dirt' if R > G + 5 and H < .12 and S > .2 else 'grass' if G > R and G > B and S > .3 else 'stone')
        e['grp'] = g
    elif .8 <= h / w <= 3.5 and h >= 85 and w >= 45 and cov < .85 and e['w'] < 300 and al[:h // 2].mean() > .55:  # Baum?
        top = im[:h // 2][al[:h // 2]]
        if len(top) < 30: continue
        T = top[:, :3].mean(0); Ht, St, Vt = hsv(T)
        green = T[1] > T[0] and T[1] > T[2]; brownbot = al[int(h * .7):].any()
        if not brownbot: continue
        if w / h < .55 and green: grp = 'bamboo'
        elif Vt > .72 and St < .3: grp = 'snow'
        elif green and T[1] < 110 and w / h < .75: grp = 'conifer'
        elif green: grp = 'green'
        elif T[0] > T[1] + 25 and T[2] > 90: grp = 'sakura'
        elif T[0] > T[1] + 25: grp = 'autumn'
        else: continue
        e['cat'] = 'tree'; e['grp'] = grp
    elif w >= 105 and h >= 85 and .7 <= w / h <= 2.3 and cov < .85:  # Haus: dunkles Blau (Ziegel) oder Stroh
        navy = ((im[..., 2] > im[..., 0] + 12) & (im[..., 2] < 150) & al).mean()
        thatch = ((im[..., 0] > 150) & (im[..., 1] > 110) & (im[..., 2] < 100) & al).mean()
        if navy > .12: e['cat'] = 'house'; e['grp'] = 'tile'
        elif thatch > .2: e['cat'] = 'house'; e['grp'] = 'thatch'
    cnt[(e['cat'], e.get('grp'))] = cnt.get((e['cat'], e.get('grp')), 0) + 1
json.dump(man, open(D + 'manifest.json', 'w'), separators=(',', ':'))
for k in sorted(cnt, key=str): print(k, cnt[k])
