# Terrassen am Hang: Vorschlag zur Terrain-Anbindung

Stand 13.12.2026, Version 0.99.27. Betrifft Reisanlage B in `js/ricefields.js` und
`propTerrace` in `3d/js/models.js`.

## Ist-Stand

- Die Becken sind fertige Modelle (6 × 6 Einheiten) mit eigenem Fundament.
- Die Höhe einer Stufe kommt aus dem höchsten Geländepunkt unter dem Grundriss,
  plus mindestens 0,7 Einheiten zur vorigen Stufe.
- Das Gelände selbst wird nicht verändert. Auf einer ebenen Fläche entsteht so
  eine **gebaute** Terrasse, kein in den Hang geschnittener Acker.
- Die Stützmauer ist 0,9 Einheiten hoch (vorher 4,0). Sie deckt genau eine Stufe.
  Treppen und Wege verbinden die Ebenen sichtbar.

## Was für einen echten Hang-Acker fehlt

1. **Geländedaten je Terrasse.** Ein Eintrag in den Layout-Daten (Mittelpunkt,
   Breite, Tiefe, Stufenzahl, Stufenhoehe) muss vor der Generierung bekannt sein.
2. **Eine Geländekorrektur.** `js/world.js` muss die Fläche einebnen und die
   Böschung schneiden. Das ist ein Eingriff in die Höhenfunktion, keine neue
   Terrain-Engine. Ohne ihn schneiden die Becken den Hang oder schweben darüber.
3. **Boden und Kollision je Stufe.** Der Spieler braucht eine begehbare Fläche
   (Collider oder `groundAt`-Eintrag) und Treppen mit Kollision. Heute sind die
   Becken reine Modelle; der Spieler läuft auf dem Gelände darunter.
4. **Mauerhöhe aus dem Gelände.** Die Mauer muss vom tiefsten Punkt der Stufe bis
   zur Oberkante reichen. Das geht mit einem eigenen Wand-Prop, dessen `sy` die
   gemessene Differenz ist.

## Empfehlung

- Kurzfristig: gebaute Terrasse mit niedrigen Stufen, Treppen und Wegen. So ist
  die Anlage lesbar und stabil (Stand 0.99.27).
- Danach als eigener Schritt: Layout-Feld `terrace`, Geländekorrektur in
  `world.js`, Kollisionsfläche je Stufe. Aufwand: rund vier Module
  (`world.js`, `ricefields.js`, `models.js`, `collide3d.js`), plus Test.
- Keine neue Engine. Die vorhandene Höhenfunktion und der Chunk-Aufbau bleiben.

## Grenzen

- Ein Wechsel der Anlage B auf einen anderen Hang braucht neue Koordinaten für
  Becken, Wege, Häuser, Reis-Pickups und die Freihaltezone.
- Ohne Kollisionsfläche darf der Spieler nicht auf die Stufen steigen. Ein
  sichtbarer Aufgang ohne Kollision wäre eine Attrappe.
