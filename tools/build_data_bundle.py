#!/usr/bin/env python3
"""Alle data/*.json in eine Datei buendeln: data/bundle.js.

Warum: dataload.js holt sonst jede JSON einzeln per synchronem XHR und legt
jede Rohfassung zusaetzlich in localStorage ab. Ein Buendel = ein Request,
keine Rohkopien im Speicher, weniger RAM-Spitzen beim Start.

Aufruf:  python3 tools/build_data_bundle.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'bundle.js')


def main():
    index = json.load(open(os.path.join(DATA, 'index.json'), encoding='utf-8'))
    parts = []
    total = 0
    for name in index['files']:
        path = os.path.join(DATA, name)
        raw = open(path, encoding='utf-8').read()
        total += len(raw)
        key = os.path.splitext(name)[0]
        # Kompakt statt eingerueckt: kuerzere Quelle im Speicher, gleiches Objekt.
        data = json.loads(raw)
        parts.append('  %s: %s' % (json.dumps(key), json.dumps(data, separators=(',', ':'), ensure_ascii=False)))
    body = ',\n'.join(parts)
    src = ("'use strict';\n"
           "// Automatisch erzeugt von tools/build_data_bundle.py - nicht von Hand bearbeiten.\n"
           "// Alle data/*.json in einem Objekt; js/dataload.js liest daraus, wenn vorhanden.\n"
           "window.SW = window.SW || {};\n"
           "SW.BUNDLE = {\n%s\n};\n" % body)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(src)
    print('data/bundle.js: %d Dateien, %d KB (JSON roh %d KB)' % (
        len(index['files']), round(len(src) / 1024), round(total / 1024)))


if __name__ == '__main__':
    main()
