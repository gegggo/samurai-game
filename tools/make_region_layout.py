#!/usr/bin/env python3
"""Schreibt alle additiven Region-Layouts (js/layout-*.js) aus tools/layout_specs.py.

Aufruf im Repository-Root:
  python3 tools/make_region_layout.py                # alle Layouts neu schreiben
  python3 tools/make_region_layout.py --check        # nur pruefen (Exit 1 bei Abweichung)
  python3 tools/make_region_layout.py --list         # Specs mit Kennzahlen zeigen
  python3 tools/make_region_layout.py fortress       # nur eine Region (id oder Dateiname)

Die Spec-Tabelle ist die einzige Quelle: Aenderungen an Wegen, Mittelpunkten, Groesse oder
Rasterzeilen dort machen und danach dieses Skript laufen lassen. Frueher gab es pro Region ein
eigenes Kopie-Skript (make_layout_fortress/sakura/coastline/interstice/gap_temple.py); die sind
damit ersetzt.

js/layout.js (Basiskarte, 16 Regionen) bleibt aussen vor: die entsteht aus dem Draft-Bild ueber
tools/make_layout.py (opencv/scikit-image). Ueberlappende Layouts (coastline, gap-temples) sind
hier eingefrorene Ergebnisse dieser Durchlaeufe, damit die Karte sich nicht unbemerkt verschiebt.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from layout_specs import SPECS  # noqa: E402

B36 = '0123456789abcdefghijklmnopqrstuvwxyz'


def js(value):
    """JS-Literal fuer die handformatierte Ausgabe (mist-transition)."""
    if isinstance(value, str):
        return "'%s'" % value
    return json.dumps(value, separators=(',', ':'))


def compact(meta, keys=None):
    data = meta if keys is None else {k: meta[k] for k in keys}
    return json.dumps(data, separators=(',', ':'), ensure_ascii=False)


def render_meta(meta, fmt):
    if fmt == 'json':
        return compact(meta)
    if fmt == 'pretty-roads':
        # Wege stehen zeilenweise untereinander, alles andere kompakt (wie layout-frontier.js).
        head = compact(meta, [k for k in meta if k not in ('roads', 'rivers')])
        roads = meta['roads']
        if roads:
            body = ',\n'.join(json.dumps(r, separators=(',', ':')) for r in roads)
            text = head[:-1] + ',"roads":[\n' + body + '\n]'
        else:
            text = head[:-1] + ',"roads":[]'
        return text + ',"rivers":' + json.dumps(meta['rivers'], separators=(',', ':')) + '}'
    if fmt == 'literal':
        first = ', '.join('%s: %s' % (k, js(meta[k])) for k in ('id', 'x0', 'y0', 'x1', 'y1'))
        second = ', '.join('%s: %s' % (k, js(meta[k])) for k in ('cell', 'w', 'h', 'centers', 'roads', 'rivers'))
        return '{\n  ' + first + ',\n  ' + second + '\n}'
    raise ValueError('Unbekanntes Format %r' % fmt)


def render(spec):
    head = ["'use strict';"] + list(spec['header']) + ['SW.Layouts = SW.Layouts || [];']
    push = "SW.Layouts.push(Object.assign(%s, { rows: '%s' }));" % (
        render_meta(spec['meta'], spec['fmt']), spec['rows'])
    text = '\n'.join(head + [push])
    if spec['trailing']:
        text += '\n'
    return text


def check_grid(spec):
    """Prueft die RLE-Zeilen gegen w/h und die Kachelgroesse gegen die Bounding-Box."""
    meta = spec['meta']
    rows = spec['rows'].split('|')
    if len(rows) != meta['h']:
        raise SystemExit('%s: %d Zeilen, erwartet %d' % (spec['file'], len(rows), meta['h']))
    for n, row in enumerate(rows):
        width = 0
        for token in row.split(','):
            parts = token.split('*')
            value = int(parts[0], 36)
            count = int(parts[1]) if len(parts) > 1 else 1
            if value > 255 or count < 1:
                raise SystemExit('%s Zeile %d: ungueltiges Token %r' % (spec['file'], n, token))
            width += count
        if width != meta['w']:
            raise SystemExit('%s Zeile %d: %d Zellen, erwartet %d' % (spec['file'], n, width, meta['w']))
    cell = meta['cell']
    if (meta['x1'] - meta['x0']) // cell != meta['w'] or (meta['y1'] - meta['y0']) // cell != meta['h']:
        raise SystemExit('%s: Bounding-Box passt nicht zu w/h (cell %d)' % (spec['file'], cell))


def describe(spec):
    meta = spec['meta']
    return '%-28s id=%-18s %4dx%-4d Zellen  %5.0fx%5.0f Kacheln  Wege %d' % (
        spec['file'], meta['id'], meta['w'], meta['h'],
        meta['x1'] - meta['x0'], meta['y1'] - meta['y0'], len(meta['roads']))


def main(argv):
    check = '--check' in argv
    listing = '--list' in argv
    names = [a for a in argv if not a.startswith('-')]
    specs = SPECS
    if names:
        wanted = set()
        for name in names:
            wanted.add(name if name.endswith('.js') else 'js/layout-%s.js' % name)
        specs = [s for s in specs if s['file'] in wanted or s['meta']['id'] in names]
        if not specs:
            raise SystemExit('Keine Spec zu %s' % ', '.join(names))

    failures = 0
    for spec in specs:
        check_grid(spec)
        text = render(spec)
        path = Path(spec['file'])
        old = path.read_text(encoding='utf-8') if path.exists() else None
        if listing:
            print(describe(spec))
            continue
        if check:
            if old == text:
                print('OK    %s' % spec['file'])
            else:
                failures += 1
                where = 'fehlt' if old is None else next(
                    ('Zeile %d' % (i + 1) for i, (a, b) in enumerate(zip(old.split('\n'), text.split('\n'))) if a != b),
                    'Laenge')
                print('ABW   %s (%s)' % (spec['file'], where))
            continue
        if old == text:
            print('unveraendert %s' % spec['file'])
            continue
        path.write_text(text, encoding='utf-8')
        print('geschrieben  %s' % spec['file'])
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
