#!/usr/bin/env python3
"""Erzeugt Bodenobjekt-Sprites (4x 16x16: Stein, Eisenklumpen, Muenze, Beeren) und das Beeren-Icon."""
from PIL import Image, ImageDraw
O = (28, 20, 16, 255)  # Umriss

def px(d, pts, col):
    for x, y in pts: d.point((x, y), fill=col)

def stone(d, ox):
    d.polygon([(ox+3,12),(ox+2,9),(ox+5,6),(ox+10,6),(ox+13,9),(ox+12,12)], fill=(122,126,134,255), outline=O)
    d.polygon([(ox+5,7),(ox+10,7),(ox+9,9),(ox+5,9)], fill=(166,170,178,255))
    d.line([(ox+4,12),(ox+11,12)], fill=(78,80,88,255))

def iron(d, ox):
    d.polygon([(ox+3,12),(ox+2,8),(ox+6,5),(ox+11,6),(ox+13,10),(ox+11,12)], fill=(88,92,104,255), outline=O)
    px(d, [(ox+5,7),(ox+6,7),(ox+9,8),(ox+4,10)], (196,120,64,255))  # Rostflecken
    px(d, [(ox+7,6),(ox+8,6),(ox+11,8)], (160,166,180,255))

def coin(d, ox):
    d.ellipse([ox+3,6,ox+12,13], fill=(214,168,52,255), outline=O)
    d.rectangle([ox+7,8,ox+8,11], fill=(120,88,24,255))  # Loch
    px(d, [(ox+5,8),(ox+5,9),(ox+6,7)], (250,222,120,255))

def berry(d, ox):
    d.line([(ox+8,3),(ox+8,7)], fill=(60,110,50,255))
    d.polygon([(ox+8,4),(ox+12,3),(ox+11,6)], fill=(80,150,64,255), outline=O)
    for cx, cy in ((5,10),(10,10),(8,12)):
        d.ellipse([ox+cx-2,cy-2,ox+cx+2,cy+2], fill=(196,40,72,255), outline=O)
        px(d, [(ox+cx-1,cy-1)], (255,150,170,255))

sheet = Image.new('RGBA', (64, 16), (0, 0, 0, 0)); d = ImageDraw.Draw(sheet)
for i, f in enumerate((stone, iron, coin, berry)): f(d, i * 16)
sheet.save('assets/images/world/world-pickups.png')
icon = Image.new('RGBA', (16, 16), (0, 0, 0, 0)); berry(ImageDraw.Draw(icon), 0)
icon.resize((256, 256), Image.NEAREST).save('assets/images/items/icons/berry.png')
