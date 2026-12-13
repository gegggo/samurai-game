#!/usr/bin/env python3
"""Baut die vier geriggten Testmodelle fuer den Animations-Pilot (Phase 2).

Reine Standardbibliothek, kein Blender, kein pip. Erzeugt GLB 2.0 mit:
  - einem SkinnedMesh (Kaesten, ein Material, ein 64x64-PNG-Atlas)
  - 20 Knochen (im Dokument sind es 17 gezaehlt; die aufgezaehlte Hierarchie
    ergibt 6 Achse + 8 Arme + 6 Beine = 20, Grenze im Plan ist 24)
  - sechs Clips: Idle, Walk, Run, Attack, Hit, Death
  - Fuesse auf y = 0, Ursprung mittig, +Z vorn, Hoehe ~1,5 (Oni ~1,7)

Aufruf:  python3 tools/make_pilot_rigs.py
"""
import json
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, '3d', 'assets', 'models')

TAU = math.pi * 2

# ---------------------------------------------------------------------------
# Kleine Mathe-Hilfen (nur Quaternionen und Translation, keine Skalierung)
# ---------------------------------------------------------------------------


def q_mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    )


def q_euler(rx, ry, rz):
    qx = (math.sin(rx / 2), 0.0, 0.0, math.cos(rx / 2))
    qy = (0.0, math.sin(ry / 2), 0.0, math.cos(ry / 2))
    qz = (0.0, 0.0, math.sin(rz / 2), math.cos(rz / 2))
    return q_mul(q_mul(qx, qy), qz)


def q_axis(axis, ang):
    s = math.sin(ang / 2)
    if axis == 'x':
        return (s, 0.0, 0.0, math.cos(ang / 2))
    if axis == 'y':
        return (0.0, s, 0.0, math.cos(ang / 2))
    return (0.0, 0.0, s, math.cos(ang / 2))


# ---------------------------------------------------------------------------
# Skelett: Name -> (Elternname, globale Bind-Position)
# ---------------------------------------------------------------------------
BONES = [
    ('root', None, (0.0, 0.0, 0.0)),
    ('hips', 'root', (0.0, 0.80, 0.0)),
    ('spine', 'hips', (0.0, 1.02, 0.0)),
    ('chest', 'spine', (0.0, 1.22, 0.0)),
    ('neck', 'chest', (0.0, 1.35, 0.0)),
    ('head', 'neck', (0.0, 1.44, 0.0)),
    ('shoulder.L', 'chest', (0.16, 1.28, 0.0)),
    ('upperarm.L', 'shoulder.L', (0.30, 1.24, 0.0)),
    ('forearm.L', 'upperarm.L', (0.30, 1.00, 0.0)),
    ('hand.L', 'forearm.L', (0.30, 0.82, 0.0)),
    ('shoulder.R', 'chest', (-0.16, 1.28, 0.0)),
    ('upperarm.R', 'shoulder.R', (-0.30, 1.24, 0.0)),
    ('forearm.R', 'upperarm.R', (-0.30, 1.00, 0.0)),
    ('hand.R', 'forearm.R', (-0.30, 0.82, 0.0)),
    ('thigh.L', 'hips', (0.11, 0.80, 0.0)),
    ('shin.L', 'thigh.L', (0.11, 0.44, 0.0)),
    ('foot.L', 'shin.L', (0.11, 0.08, 0.0)),
    ('thigh.R', 'hips', (-0.11, 0.80, 0.0)),
    ('shin.R', 'thigh.R', (-0.11, 0.44, 0.0)),
    ('foot.R', 'shin.R', (-0.11, 0.08, 0.0)),
]
BONE_IX = {b[0]: i for i, b in enumerate(BONES)}

# ---------------------------------------------------------------------------
# Atlas: vier Felder (Kimono, Haut, Stoff dunkel, Akzent)
# ---------------------------------------------------------------------------
REGION = {
    'kimono': (0.02, 0.02, 0.48, 0.48),
    'skin': (0.52, 0.02, 0.98, 0.48),
    'dark': (0.02, 0.52, 0.48, 0.98),
    'accent': (0.52, 0.52, 0.98, 0.98),
}


def make_png(kimono, skin, dark, accent):
    """64x64-RGBA mit leichter Stoffstruktur, als PNG (zlib) verpackt."""
    w = h = 64
    px = bytearray()

    def color_at(x, y):
        cx, cy = x // 32, y // 32
        if cx == 0 and cy == 0:
            c = kimono
            if y % 4 == 0:
                c = tuple(max(0, v - 14) for v in c)
        elif cx == 1 and cy == 0:
            c = skin
        elif cx == 0 and cy == 1:
            c = dark
        else:
            c = accent
            if (x + y) % 7 == 0:
                c = tuple(max(0, v - 18) for v in c)
        return c

    for y in range(h):
        px.append(0)  # Filter: none
        for x in range(w):
            r, g, b = color_at(x, y)
            px += bytes((r, g, b, 255))

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    ihdr = struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(bytes(px), 9)) + chunk(b'IEND', b'')


# ---------------------------------------------------------------------------
# Geometrie
# ---------------------------------------------------------------------------
FACES = [
    ((1, 0, 0), [(1, 0, 1), (1, 0, 0), (1, 1, 0), (1, 1, 1)]),
    ((-1, 0, 0), [(0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0)]),
    ((0, 1, 0), [(0, 1, 1), (1, 1, 1), (1, 1, 0), (0, 1, 0)]),
    ((0, -1, 0), [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)]),
    ((0, 0, 1), [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)]),
    ((0, 0, -1), [(1, 0, 0), (0, 0, 0), (0, 1, 0), (1, 1, 0)]),
]


def add_box(geo, center, size, bone, region):
    """24 Eckpunkte (4 je Flaeche) mit flacher Normale, Gewicht 1 auf `bone`."""
    cx, cy, cz = center
    sx, sy, sz = size
    u0, v0, u1, v1 = REGION[region]
    bone_ix = BONE_IX[bone]
    for n, corners in FACES:
        # Flache Normale, UV-Feld je Flaeche voll ausnutzen.
        uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        for (ox, oy, oz), (uu, vv) in zip(corners, uvs):
            geo['pos'] += [cx + (ox - 0.5) * sx, cy + (oy - 0.5) * sy, cz + (oz - 0.5) * sz]
            geo['nrm'] += [n[0], n[1], n[2]]
            geo['uv'] += [uu, vv]
            geo['joint'] += [bone_ix, 0, 0, 0]
            geo['weight'] += [1.0, 0.0, 0.0, 0.0]
        # Die vier Punkte dieser Flaeche liegen direkt hintereinander.
        q = len(geo['pos']) // 3 - 4
        geo['idx'] += [q, q + 1, q + 2, q, q + 2, q + 3]


def human_geo(palette, kind):
    geo = {'pos': [], 'nrm': [], 'uv': [], 'joint': [], 'weight': [], 'idx': []}
    K, S, D, A = palette['kimono'], palette['skin'], palette['dark'], palette['accent']
    # Der Oni wird breiter, nicht groesser skaliert: sonst passt das Mesh nicht
    # mehr zu den Bind-Positionen der Knochen (Skalierung um den Ursprung).
    scale = 1.0
    thick = 1.35 if kind == 'oni' else 1.0

    def box(bone, c, s, reg):
        add_box(geo, (c[0] * thick, c[1] * scale, c[2]), (s[0] * thick, s[1] * scale, s[2] * thick), bone, reg)

    box('hips', (0, 0.82, 0), (0.30, 0.16, 0.20), 'dark')
    box('spine', (0, 1.02, 0), (0.36, 0.28, 0.22), 'kimono')
    box('chest', (0, 1.23, 0), (0.38, 0.20, 0.24), 'kimono')
    box('neck', (0, 1.34, 0), (0.10, 0.08, 0.10), 'skin')
    box('head', (0, 1.47, 0), (0.22, 0.22, 0.22), 'skin')
    if kind == 'oni':
        box('head', (0.10, 1.64, 0), (0.05, 0.18, 0.05), 'accent')
        box('head', (-0.10, 1.64, 0), (0.05, 0.18, 0.05), 'accent')
        box('head', (0, 1.40, 0.12), (0.10, 0.04, 0.04), 'accent')
    else:
        box('head', (0, 1.61, 0), (0.36, 0.06, 0.36), 'accent' if kind == 'npc' else 'kimono')
    for side, sx in (('L', 1), ('R', -1)):
        box('upperarm.' + side, (sx * 0.30, 1.12, 0), (0.10, 0.26, 0.12), 'kimono')
        box('forearm.' + side, (sx * 0.30, 0.92, 0), (0.09, 0.18, 0.10), 'kimono')
        box('hand.' + side, (sx * 0.30, 0.80, 0), (0.09, 0.10, 0.10), 'skin')
        box('thigh.' + side, (sx * 0.11, 0.62, 0), (0.13, 0.34, 0.15), 'dark')
        box('shin.' + side, (sx * 0.11, 0.28, 0), (0.11, 0.30, 0.13), 'dark')
        box('foot.' + side, (sx * 0.11, 0.04, 0.04), (0.12, 0.08, 0.24), 'accent')
    if kind in ('bandit', 'player'):
        # Katana am rechten Handknochen: Klinge nach unten, Griff in der Faust.
        box('hand.R', (-0.32, 0.55, 0.10), (0.035, 0.62, 0.035), 'accent')
        box('hand.R', (-0.32, 0.84, 0.10), (0.10, 0.035, 0.10), 'dark')
    if kind == 'player':
        # Reisstrohhut: breite Krempe, flache Krone.
        box('head', (0, 1.62, 0), (0.46, 0.04, 0.46), 'accent')
        box('head', (0, 1.67, 0), (0.20, 0.07, 0.20), 'accent')
    if kind == 'oni':
        # Keule am rechten Handknochen, dick und kurz.
        box('hand.R', (-0.40, 0.46, 0.08), (0.12, 0.62, 0.12), 'dark')
        box('hand.R', (-0.40, 0.10, 0.08), (0.16, 0.14, 0.16), 'accent')
    return geo


# ---------------------------------------------------------------------------
# Clips: Knochen -> [(t, (rx,ry,rz))]; Hips-Translation separat
# ---------------------------------------------------------------------------


def loop_tracks(dur, fn, bones):
    out = {}
    n = 8
    for b in bones:
        keys = []
        for i in range(n + 1):
            t = dur * i / n
            keys.append((t, fn(b, t)))
        out[b] = keys
    return out


def clip_defs(kind):
    clips = {}
    # Idle: ruhiges Atmen, leichte Armbewegung.
    def idle(b, t):
        p = math.sin(TAU * t / 2.0)
        if b == 'chest':
            return (0.02 * p, 0, 0)
        if b == 'head':
            return (0.0, 0.04 * p, 0)
        if b in ('upperarm.L', 'upperarm.R'):
            return (0.03 * p, 0, 0)
        if b == 'spine':
            return (0.01 * p, 0, 0)
        return (0, 0, 0)

    clips['Idle'] = {'dur': 2.0, 'loop': True, 'rot': loop_tracks(2.0, idle, ['spine', 'chest', 'head', 'upperarm.L', 'upperarm.R'])}

    def walk(b, t):
        p = math.sin(TAU * t / 0.9)
        if b == 'thigh.L':
            return (0.50 * p, 0, 0)
        if b == 'thigh.R':
            return (-0.50 * p, 0, 0)
        if b == 'shin.L':
            return (-0.55 * max(0.0, -p), 0, 0)
        if b == 'shin.R':
            return (-0.55 * max(0.0, p), 0, 0)
        if b == 'upperarm.L':
            return (-0.38 * p, 0, 0)
        if b == 'upperarm.R':
            return (0.38 * p, 0, 0)
        if b == 'chest':
            return (0.06, 0.04 * p, 0)
        if b == 'head':
            return (-0.04, -0.03 * p, 0)
        return (0, 0, 0)

    clips['Walk'] = {'dur': 0.9, 'loop': True, 'rot': loop_tracks(0.9, walk, ['thigh.L', 'thigh.R', 'shin.L', 'shin.R', 'upperarm.L', 'upperarm.R', 'chest', 'head'])}

    def run(b, t):
        p = math.sin(TAU * t / 0.6)
        if b == 'thigh.L':
            return (0.85 * p, 0, 0)
        if b == 'thigh.R':
            return (-0.85 * p, 0, 0)
        if b == 'shin.L':
            return (-0.95 * max(0.0, -p), 0, 0)
        if b == 'shin.R':
            return (-0.95 * max(0.0, p), 0, 0)
        if b == 'upperarm.L':
            return (-0.70 * p, 0, 0)
        if b == 'upperarm.R':
            return (0.70 * p, 0, 0)
        if b == 'forearm.L':
            return (-0.55, 0, 0)
        if b == 'forearm.R':
            return (-0.55, 0, 0)
        if b == 'chest':
            return (0.18, 0.10 * p, 0)
        if b == 'head':
            return (-0.12, -0.05 * p, 0)
        return (0, 0, 0)

    clips['Run'] = {'dur': 0.6, 'loop': True, 'rot': loop_tracks(0.6, run, ['thigh.L', 'thigh.R', 'shin.L', 'shin.R', 'upperarm.L', 'upperarm.R', 'forearm.L', 'forearm.R', 'chest', 'head'])}

    clips['Attack'] = {
        'dur': 0.7, 'loop': False,
        'rot': {
            'upperarm.R': [(0, (0, 0, 0)), (0.14, (-1.95, 0.3, 0)), (0.34, (0.95, -0.2, 0)), (0.52, (0.30, 0, 0)), (0.7, (0, 0, 0))],
            'forearm.R': [(0, (0, 0, 0)), (0.14, (-0.9, 0, 0)), (0.34, (-0.10, 0, 0)), (0.7, (0, 0, 0))],
            'chest': [(0, (0, 0, 0)), (0.14, (0, 0.38, 0)), (0.34, (0.10, -0.34, 0)), (0.7, (0, 0, 0))],
            'head': [(0, (0, 0, 0)), (0.14, (0, 0.18, 0)), (0.34, (0, -0.18, 0)), (0.7, (0, 0, 0))],
        },
    }
    clips['Hit'] = {
        'dur': 0.35, 'loop': False,
        'rot': {
            'chest': [(0, (0, 0, 0)), (0.08, (-0.36, 0.12, 0)), (0.35, (0, 0, 0))],
            'head': [(0, (0, 0, 0)), (0.08, (-0.42, 0, 0)), (0.35, (0, 0, 0))],
            'upperarm.L': [(0, (0, 0, 0)), (0.08, (0.28, 0, 0)), (0.35, (0, 0, 0))],
            'upperarm.R': [(0, (0, 0, 0)), (0.08, (0.28, 0, 0)), (0.35, (0, 0, 0))],
        },
    }
    clips['Death'] = {
        'dur': 1.4, 'loop': False,
        'rot': {
            'hips': [(0, (0, 0, 0)), (0.35, (-0.35, 0, 0.08)), (0.9, (-1.05, 0, 0.15)), (1.4, (-1.38, 0, 0.18))],
            'chest': [(0, (0, 0, 0)), (0.5, (0.18, 0, 0)), (1.4, (0.10, 0, 0))],
            'head': [(0, (0, 0, 0)), (0.6, (0.30, 0.2, 0)), (1.4, (0.20, 0.3, 0))],
            'upperarm.L': [(0, (0, 0, 0)), (0.7, (-0.5, 0, 0.5)), (1.4, (-0.2, 0, 0.9))],
            'upperarm.R': [(0, (0, 0, 0)), (0.7, (-0.5, 0, -0.5)), (1.4, (-0.2, 0, -0.9))],
            'thigh.L': [(0, (0, 0, 0)), (1.4, (-0.35, 0, 0))],
            'thigh.R': [(0, (0, 0, 0)), (1.4, (-0.28, 0, 0))],
            'shin.L': [(0, (0, 0, 0)), (1.4, (0.55, 0, 0))],
            'shin.R': [(0, (0, 0, 0)), (1.4, (0.45, 0, 0))],
        },
        'trans': {
            'hips': [(0, (0.0, 0.80, 0.0)), (0.35, (0.0, 0.66, -0.02)), (0.9, (0.0, 0.34, -0.05)), (1.4, (0.0, 0.20, -0.06))],
        },
    }
    return clips


# ---------------------------------------------------------------------------
# GLB-Schreiber
# ---------------------------------------------------------------------------
class Builder:
    def __init__(self):
        self.bin = bytearray()
        self.views = []
        self.accessors = []

    def view(self, data, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        off = len(self.bin)
        self.bin += data
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target:
            v['target'] = target
        self.views.append(v)
        return len(self.views) - 1

    def accessor(self, data, comp, typ, count, minv=None, maxv=None, target=None, normalized=False):
        v = self.view(data, target)
        a = {'bufferView': v, 'componentType': comp, 'count': count, 'type': typ}
        if normalized:
            a['normalized'] = True
        if minv is not None:
            a['min'] = minv
        if maxv is not None:
            a['max'] = maxv
        self.accessors.append(a)
        return len(self.accessors) - 1


def build_glb(name, geo, clips, png):
    b = Builder()
    n = len(geo['pos']) // 3
    pos = struct.pack('<%df' % len(geo['pos']), *geo['pos'])
    nrm = struct.pack('<%df' % len(geo['nrm']), *geo['nrm'])
    uv = struct.pack('<%df' % len(geo['uv']), *geo['uv'])
    joints = bytes(geo['joint'])
    wts = struct.pack('<%df' % len(geo['weight']), *geo['weight'])
    idx = struct.pack('<%dH' % len(geo['idx']), *geo['idx'])

    minp = [min(geo['pos'][i::3]) for i in range(3)]
    maxp = [max(geo['pos'][i::3]) for i in range(3)]
    a_pos = b.accessor(pos, 5126, 'VEC3', n, minp, maxp, 34962)
    a_nrm = b.accessor(nrm, 5126, 'VEC3', n, target=34962)
    a_uv = b.accessor(uv, 5126, 'VEC2', n, target=34962)
    a_j = b.accessor(joints, 5121, 'VEC4', n, target=34962)
    a_w = b.accessor(wts, 5126, 'VEC4', n, target=34962)
    a_i = b.accessor(idx, 5123, 'SCALAR', len(geo['idx']), target=34963)
    a_png = b.accessor(png, 5121, 'SCALAR', len(png))

    # Inverse Bind Matrices (nur Translation).
    ibm = []
    for _, _, p in BONES:
        ibm += [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1]
    ibm_b = struct.pack('<%df' % len(ibm), *ibm)
    a_ibm = b.accessor(ibm_b, 5126, 'MAT4', len(BONES))

    # Knoten: Knochen zuerst, dann Mesh-Knoten.
    nodes = []
    children = {i: [] for i in range(len(BONES))}
    for i, (nm, par, p) in enumerate(BONES):
        node = {'name': nm}
        if par is None:
            node['translation'] = [0.0, 0.0, 0.0]
        else:
            pp = dict((x[0], x[2]) for x in BONES)[par]
            node['translation'] = [p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]]
            children[BONE_IX[par]].append(i)
        nodes.append(node)
    for i, ch in children.items():
        if ch:
            nodes[i]['children'] = ch
    mesh_ix = len(nodes)
    nodes.append({'name': name + '_mesh', 'mesh': 0, 'skin': 0})

    animations = []
    for cname, cd in clips.items():
        samplers, channels = [], []
        for bone, keys in cd.get('rot', {}).items():
            times = [k[0] for k in keys]
            quats = []
            for _, e in keys:
                quats += list(q_euler(*e))
            ai = b.accessor(struct.pack('<%df' % len(times), *times), 5126, 'SCALAR', len(times), [min(times)], [max(times)])
            ao = b.accessor(struct.pack('<%df' % len(quats), *quats), 5126, 'VEC4', len(times))
            samplers.append({'input': ai, 'output': ao, 'interpolation': 'LINEAR'})
            channels.append({'sampler': len(samplers) - 1, 'target': {'node': BONE_IX[bone], 'path': 'rotation'}})
        for bone, keys in cd.get('trans', {}).items():
            times = [k[0] for k in keys]
            vals = []
            for _, v in keys:
                vals += list(v)
            ai = b.accessor(struct.pack('<%df' % len(times), *times), 5126, 'SCALAR', len(times), [min(times)], [max(times)])
            ao = b.accessor(struct.pack('<%df' % len(vals), *vals), 5126, 'VEC3', len(times))
            samplers.append({'input': ai, 'output': ao, 'interpolation': 'LINEAR'})
            channels.append({'sampler': len(samplers) - 1, 'target': {'node': BONE_IX[bone], 'path': 'translation'}})
        animations.append({'name': cname, 'channels': channels, 'samplers': samplers})

    doc = {
        'asset': {'version': '2.0', 'generator': 'samurai-wanderer pilot rig generator'},
        'scene': 0,
        'scenes': [{'nodes': [0, mesh_ix]}],
        'nodes': nodes,
        'meshes': [{
            'name': name,
            'primitives': [{
                'attributes': {'POSITION': a_pos, 'NORMAL': a_nrm, 'TEXCOORD_0': a_uv, 'JOINTS_0': a_j, 'WEIGHTS_0': a_w},
                'indices': a_i, 'material': 0, 'mode': 4,
            }],
        }],
        'skins': [{'name': name + '_skin', 'joints': list(range(len(BONES))), 'skeleton': 0, 'inverseBindMatrices': a_ibm}],
        'animations': animations,
        'materials': [{
            'name': 'M_pilot',
            'pbrMetallicRoughness': {
                'baseColorTexture': {'index': 0},
                'metallicFactor': 0.0,
                'roughnessFactor': 0.9,
            },
        }],
        'textures': [{'sampler': 0, 'source': 0}],
        'images': [{'name': 'pilot_atlas', 'mimeType': 'image/png', 'bufferView': a_png}],
        'samplers': [{'magFilter': 9728, 'minFilter': 9728, 'wrapS': 33071, 'wrapT': 33071}],
        'accessors': b.accessors,
        'bufferViews': b.views,
        'buffers': [{'byteLength': 0}],
    }
    # buffer.byteLength erst nach dem letzten View setzen.
    while len(b.bin) % 4:
        b.bin.append(0)
    doc['buffers'][0]['byteLength'] = len(b.bin)

    js = json.dumps(doc, separators=(',', ':'), ensure_ascii=True).encode('utf-8')
    while len(js) % 4:
        js += b' '
    total = 12 + 8 + len(js) + 8 + len(b.bin)
    out = bytearray()
    out += struct.pack('<III', 0x46546C67, 2, total)
    out += struct.pack('<II', len(js), 0x4E4F534A) + js
    out += struct.pack('<II', len(b.bin), 0x004E4942) + bytes(b.bin)
    return bytes(out), {'verts': n, 'tris': len(geo['idx']) // 3, 'bones': len(BONES), 'clips': list(clips)}


PALETTES = {
    'npc': {'kimono': (62, 104, 148), 'skin': (214, 178, 138), 'dark': (48, 50, 62), 'accent': (206, 186, 140)},
    'bandit': {'kimono': (124, 86, 54), 'skin': (198, 158, 118), 'dark': (58, 44, 36), 'accent': (168, 44, 36)},
    'oni': {'kimono': (122, 42, 38), 'skin': (172, 72, 48), 'dark': (56, 28, 26), 'accent': (222, 200, 150)},
    'player': {'kimono': (181, 53, 43), 'skin': (214, 178, 138), 'dark': (38, 38, 46), 'accent': (201, 177, 131)},
}
FILES = {'npc': 'pilot_npc.glb', 'bandit': 'pilot_bandit.glb', 'oni': 'pilot_oni.glb', 'player': 'pilot_player.glb'}


def main():
    os.makedirs(OUT, exist_ok=True)
    for kind, fname in FILES.items():
        pal = PALETTES[kind]
        png = make_png(pal['kimono'], pal['skin'], pal['dark'], pal['accent'])
        geo = human_geo(pal, kind)
        data, info = build_glb(kind, geo, clip_defs(kind), png)
        path = os.path.join(OUT, fname)
        with open(path, 'wb') as f:
            f.write(data)
        ys = geo['pos'][1::3]
        print('%-18s %6.1f KB  %4d verts  %4d tris  %2d bones  clips=%s  y=[%.3f, %.3f]' % (
            fname, len(data) / 1024.0, info['verts'], info['tris'], info['bones'],
            ','.join(info['clips']), min(ys), max(ys)))


if __name__ == '__main__':
    main()
