#!/usr/bin/env python3
"""Schneidet Einzel-Sprites aus KI-Sheets. python tools/cut_sprites.py <sheet1.png> ... (Reihenfolge = sheet01..)
Ausgabe: assets/images/sprites/sNN/NNN.png + assets/images/sprites/manifest.json (Name -> Datei, Größe)."""
import sys, os, json
import numpy as np
from scipy import ndimage as ndi
from PIL import Image
OUT = 'assets/images/sprites'; man = {}
def split(mask, x0, y0, depth=0):
    # große Blöcke (Tile-Raster) an Zeilen/Spalten ohne Inhalt teilen; Rückgabe: Boxen (x0,y0,x1,y1)
    h, w = mask.shape; ys = np.where(mask.mean(1) > .04)[0]; xs = np.where(mask.mean(0) > .04)[0]
    if len(ys) == 0 or len(xs) == 0: return []
    mask = mask[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]; x0 += xs[0]; y0 += ys[0]; h, w = mask.shape
    if (w <= 260 and h <= 260) or depth > 6: return [(x0, y0, x0 + w, y0 + h)]
    for ax in (0, 1):  # erst Zeilen, dann Spalten
        prof = mask.mean(1 - ax); gap = prof < .04; runs = np.split(np.arange(len(gap)), np.where(np.diff(gap.astype(int)) != 0)[0] + 1)
        cuts = [r for r in runs if gap[r[0]] and 0 < r[0] and r[-1] < len(gap) - 1]
        if cuts:
            out = []; start = 0
            for r in cuts + [np.array([len(gap)])]:
                end = r[0]
                part = mask[start:end] if ax == 0 else mask[:, start:end]
                if part.size: out += split(part, x0 + (start if ax else 0), y0 + (start if not ax else 0), depth + 1)
                start = r[-1] + 1
            return out
    # kein Spalt: gleichmäßig in ~64px-Kacheln (Terrain-Raster mit dunklen Rändern)
    n = max(1, round(w / 75)); m = max(1, round(h / 75)); return [(x0 + i * w // n, y0 + j * h // m, x0 + (i + 1) * w // n, y0 + (j + 1) * h // m) for j in range(m) for i in range(n)]
for si, path in enumerate(sys.argv[1:], 1):
    raw = Image.open(path); alpha = np.array(raw.convert('RGBA'))[..., 3] if raw.mode == 'RGBA' else None
    im = raw.convert('RGB'); a = np.array(im).astype(int); h, w, _ = a.shape
    sd = f'{OUT}/s{si:02d}'; os.makedirs(sd, exist_ok=True)
    if w == h:  # Tile-Raster 6x4 ohne Rand: einfach gleichmäßig schneiden
        tw, th = w // 6, h // 4
        for k in range(24):
            r, c = divmod(k, 6); name = f's{si:02d}/{k+1:03d}.png'
            im.crop((c * tw, r * th, c * tw + tw, r * th + th)).convert('RGBA').save(f'{OUT}/{name}')
            man[f's{si:02d}_{k+1:03d}'] = {'f': name, 'w': tw, 'h': th, 'sheet': si}
        print(si, 24); continue
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]); bg = np.median(border, 0)
    d = np.abs(a - bg).max(2); diff = (alpha > 190) if alpha is not None else d > 22
    # Hintergrund = Flut vom Rand; Label-Banner (beige) werden unten per Farbe verworfen
    fg = ndi.binary_dilation(diff, iterations=2 if alpha is not None else 3)
    lab, n = ndi.label(fg)
    sl = ndi.find_objects(lab); k = 0
    for i, s in enumerate(sl, 1):
        y0, y1, x0, x1 = s[0].start, s[0].stop, s[1].start, s[1].stop; bw, bh = x1 - x0, y1 - y0
        if bw < 8 or bh < 8: continue
        if bw > 300 or bh > 300:  # Raster: in Zellen teilen, jede Zelle ist Rechteck-Sprite (Tile)
            for bx0, by0, bx1, by1 in split(diff[s] & (lab[s] == i), x0, y0):
                if bx1 - bx0 < 24 or by1 - by0 < 24: continue
                k += 1; name = f's{si:02d}/{k:03d}.png'; im.crop((bx0, by0, bx1, by1)).convert('RGBA').save(f'{OUT}/{name}')
                man[f's{si:02d}_{k:03d}'] = {'f': name, 'w': int(bx1 - bx0), 'h': int(by1 - by0), 'sheet': si}
            continue
        m = (lab[s] == i) & diff[s]
        m = ndi.binary_fill_holes(ndi.binary_closing(m, iterations=1))
        if m.sum() < 40: continue
        cell = a[s]; mean = cell[m].mean(0)
        if abs(mean[0] - 215) < 25 and abs(mean[1] - 180) < 25 and abs(mean[2] - 130) < 30 and bh < 60 and bw > bh * 2: continue  # Beschriftungsbanner
        if alpha is None:  # dunkler Zellhintergrund, der mit dem Rand verbunden ist, wird transparent
            c0 = a[s]; dark = (c0.max(2) < 58) & ~m | (np.abs(c0 - bg).max(2) < 14)
            lb, _ = ndi.label(dark); edge = set(np.unique(np.concatenate([lb[0], lb[-1], lb[:, 0], lb[:, -1]]))) - {0}
            m = m | ~np.isin(lb, list(edge)) if False else ~np.isin(lb, list(edge))
            m = ndi.binary_fill_holes(m) & (lab[s] == i) if m.sum() > 40 else m
        rgba = np.dstack([im.crop((x0, y0, x1, y1)), (m * 255).astype('uint8')])
        k += 1; name = f's{si:02d}/{k:03d}.png'
        Image.fromarray(rgba.astype('uint8'), 'RGBA').save(f'{OUT}/{name}')
        man[f's{si:02d}_{k:03d}'] = {'f': name, 'w': bw, 'h': bh, 'sheet': si}
    print(si, k)
json.dump(man, open(f'{OUT}/manifest.json', 'w'), separators=(',', ':'))
print(len(man))
