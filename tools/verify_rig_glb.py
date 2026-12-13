#!/usr/bin/env python3
"""Prueft geriggte GLB-Pilotmodelle und die statische GLB-Regression.

Aufruf:  python3 tools/verify_rig_glb.py
Exit 0 = alles gruen, 1 = mindestens eine Pruefung rot.
"""
import json
import os
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, '3d', 'assets', 'models')
RIGS = ['pilot_npc.glb', 'pilot_bandit.glb', 'pilot_oni.glb', 'pilot_player.glb']
CLIPS = {'Idle': 2.0, 'Walk': 0.9, 'Run': 0.6, 'Attack': 0.7, 'Hit': 0.35, 'Death': 1.4}
STATIC = 'torii.glb'
FMT = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}

fails = []


def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + ((' ' + str(info)) if info and not ok else ''))
    if not ok:
        fails.append(name)


def parse(path):
    raw = open(path, 'rb').read()
    if len(raw) < 20:
        raise ValueError('zu kurz')
    magic, ver, total = struct.unpack_from('<III', raw, 0)
    if magic != 0x46546C67 or ver != 2:
        raise ValueError('kein GLB 2.0')
    if total != len(raw):
        raise ValueError('Laenge im Kopf passt nicht (%d != %d)' % (total, len(raw)))
    doc, binbuf, off = None, b'', 12
    while off + 8 <= len(raw):
        clen, ctype = struct.unpack_from('<II', raw, off)
        data = raw[off + 8:off + 8 + clen]
        if len(data) != clen:
            raise ValueError('Chunk abgeschnitten')
        if ctype == 0x4E4F534A:
            doc = json.loads(data.decode('utf-8'))
        elif ctype == 0x004E4942:
            binbuf = data
        off += 8 + clen
    if doc is None:
        raise ValueError('kein JSON-Chunk')
    return raw, doc, binbuf


def accessor(doc, binbuf, ix):
    a = doc['accessors'][ix]
    bv = doc['bufferViews'][a['bufferView']]
    comp, size = FMT[a['componentType']]
    n = NCOMP[a['type']]
    count = a['count']
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride') or (size * n)
    out = []
    for i in range(count):
        vals = struct.unpack_from('<' + comp * n, binbuf, start + i * stride)
        out.append(vals[0] if n == 1 else vals)
    return out


def png_size(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
        return None
    return struct.unpack('>II', data[16:24])


def check_rig(fname):
    path = os.path.join(MODELS, fname)
    print('--- ' + fname)
    try:
        raw, doc, binbuf = parse(path)
    except Exception as ex:
        check(fname + ': GLB lesbar', False, ex)
        return
    check('GLB 2.0, Chunks, Laenge', True)

    ext = set(doc.get('extensionsUsed', [])) | set(doc.get('extensionsRequired', []))
    check('keine Draco-/Meshopt-Extensions', not ({'KHR_draco_mesh_compression', 'EXT_meshopt_compression'} & ext), sorted(ext))

    meshes = doc.get('meshes', [])
    prims = meshes[0].get('primitives', []) if meshes else []
    check('genau ein Mesh mit einem Primitive', len(meshes) == 1 and len(prims) == 1, (len(meshes), len(prims)))
    if not prims:
        return
    prim = prims[0]
    attrs = prim.get('attributes', {})
    need = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0']
    check('Attribute POSITION/NORMAL/UV/JOINTS_0/WEIGHTS_0', all(k in attrs for k in need), [k for k in need if k not in attrs])

    skins = doc.get('skins', [])
    check('genau ein Skin', len(skins) == 1)
    if not skins:
        return
    skin = skins[0]
    joints = skin.get('joints', [])
    check('17-24 Joints', 17 <= len(joints) <= 24, len(joints))
    ibm = skin.get('inverseBindMatrices')
    ibm_count = doc['accessors'][ibm]['count'] if ibm is not None else 0
    check('inverseBindMatrices fuer jeden Joint', ibm is not None and ibm_count == len(joints), (ibm, ibm_count))

    # Hierarchie: jeder Joint hat hoechstens einen Elternknoten, alle vom Skeleton erreichbar.
    nodes = doc.get('nodes', [])
    parent = {}
    for i, nd in enumerate(nodes):
        for c in nd.get('children', []):
            parent.setdefault(c, []).append(i)
    multi = [c for c, p in parent.items() if len(p) > 1]
    skel = skin.get('skeleton', joints[0] if joints else 0)
    seen, stack, cycle = set(), [skel], False
    while stack:
        n = stack.pop()
        if n in seen:
            cycle = True
            break
        seen.add(n)
        stack.extend(nodes[n].get('children', []))
    unreach = [j for j in joints if j not in seen]
    check('Bone-Hierarchie verbunden und zyklenfrei', not multi and not cycle and not unreach, (multi[:3], cycle, unreach[:3]))

    # Skinning-Daten
    if 'JOINTS_0' in attrs and 'WEIGHTS_0' in attrs:
        ja = doc['accessors'][attrs['JOINTS_0']]
        wa = doc['accessors'][attrs['WEIGHTS_0']]
        pa = doc['accessors'][attrs['POSITION']]
        same = ja['count'] == wa['count'] == pa['count']
        check('JOINTS_0/WEIGHTS_0 gleiche Vertexzahl wie POSITION', same, (ja['count'], wa['count'], pa['count']))
        check('JOINTS_0 als Byte/Short, WEIGHTS_0 als Float', ja['componentType'] in (5121, 5123) and wa['componentType'] == 5126)
        jv = accessor(doc, binbuf, attrs['JOINTS_0'])
        wv = accessor(doc, binbuf, attrs['WEIGHTS_0'])
        bad_w = sum(1 for w in wv if abs(sum(w) - 1.0) > 1e-3 or min(w) < 0 or max(w) > 1.0)
        bad_j = sum(1 for j in jv if max(j) >= len(joints))
        check('Gewichte normiert, Joint-Indizes gueltig', bad_w == 0 and bad_j == 0, (bad_w, bad_j))

    # Animationen
    anims = doc.get('animations', [])
    names = [a.get('name') for a in anims]
    check('genau sechs Clips mit den erwarteten Namen', sorted(names) == sorted(CLIPS), names)
    for a in anims:
        nm = a.get('name')
        chans = a.get('channels', [])
        samps = a.get('samplers', [])
        ok = bool(chans) and all(c.get('sampler', -1) < len(samps) for c in chans)
        dur = 0.0
        for s in samps:
            inp = accessor(doc, binbuf, s['input'])
            out = accessor(doc, binbuf, s['output'])
            if len(inp) != len(out):
                ok = False
            if inp:
                dur = max(dur, inp[-1][0] if isinstance(inp[-1], tuple) else inp[-1])
        target_ok = all(c['target']['node'] in joints and c['target']['path'] in ('rotation', 'translation', 'scale') for c in chans)
        dur_ok = abs(dur - CLIPS.get(nm, -1)) <= 0.02
        check('Clip %s: Kanaele, Sampler, Ziel-Joints, Dauer %.2fs' % (nm, CLIPS.get(nm, -1)), bool(ok and target_ok and dur_ok), (len(chans), dur, target_ok))

    # Material, Textur, Bild
    mats = doc.get('materials', [])
    tex_ok = False
    if mats:
        pbr = mats[0].get('pbrMetallicRoughness', {})
        bt = pbr.get('baseColorTexture')
        if bt and doc.get('textures') and doc.get('images'):
            img = doc['images'][doc['textures'][bt['index']].get('source', 0)]
            if 'bufferView' in img:
                bv = doc['bufferViews'][img['bufferView']]
                data = binbuf[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
                tex_ok = png_size(data) == (64, 64)
    check('Material mit eingebetteter 64x64-PNG-Textur', tex_ok)

    # Masse
    pa = doc['accessors'][prim['attributes']['POSITION']]
    minv, maxv = pa.get('min'), pa.get('max')
    feet = minv[1] if minv else None
    height = (maxv[1] - minv[1]) if minv and maxv else 0
    check('Fuss auf y=0', feet is not None and -0.001 <= feet <= 0.02, feet)
    check('Hoehe 1.2-1.8', 1.2 <= height <= 1.8, height)
    tri = doc['accessors'][prim['indices']]['count'] // 3 if prim.get('indices') is not None else 0
    check('Dreiecke unter 8000', 0 < tri <= 8000, tri)
    check('Datei unter 400 KB', os.path.getsize(path) <= 400 * 1024, os.path.getsize(path))


def check_static():
    print('--- ' + STATIC)
    path = os.path.join(MODELS, STATIC)
    try:
        raw, doc, binbuf = parse(path)
    except Exception as ex:
        check('statisches Torii lesbar', False, ex)
        return
    check('Torii unveraendert statisch (kein Skin, keine Animation)',
          not doc.get('skins') and not doc.get('animations') and bool(doc.get('meshes')),
          (bool(doc.get('skins')), bool(doc.get('animations')), len(doc.get('meshes', []))))
    prim = doc['meshes'][0]['primitives'][0]
    check('Torii ohne JOINTS_0/WEIGHTS_0', 'JOINTS_0' not in prim.get('attributes', {}) and 'WEIGHTS_0' not in prim.get('attributes', {}))


def main():
    for f in RIGS:
        if not os.path.exists(os.path.join(MODELS, f)):
            check(f + ': Datei vorhanden', False)
            continue
        check_rig(f)
    check_static()
    print('---')
    print('%d rot' % len(fails) if fails else 'alle Pruefungen gruen')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
