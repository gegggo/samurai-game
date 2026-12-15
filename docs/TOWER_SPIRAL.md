# Turm und Wendeltreppe (0.99.54)

Die Pagoden in `js/towers.js` haben jetzt eine echte, begehbare Wendeltreppe statt einer
geraden Mittelrampe.

## Geometrie

| Maß | Wert (Baueinheiten, vor Turmskalierung) |
|---|---:|
| Grundfläche | 7,0 × 7,0 (halbe Breite 3,5) |
| Etagen | 5 (Japan) / 4 (China) |
| Etagenhöhe | 3,6 |
| Zentraler Turmkörper | Radius 0,58 (nicht begehbar) |
| Treppenring | Radius 0,58 bis 1,75 |
| Stufen je Etage | 18 (eine volle Windung, 360°) |
| Landebereich | ±0,55 rad um die Türseite (+z) |
| Plattform | Ring außerhalb der Treppenöffnung + Landebrücke |

Jede Etage windet gleichsinnig von der Türseite (+z, Winkel 0) einmal um den Kern bis
zur nächsten Etage. Die Steigung ist stetig; die Treppe hat keine Naht und keine
schwebenden Stufen. Der zentrale Körper ist sichtbar und blockiert.

## Laufen und Kollision

- `SW.Towers.groundAt(x, z)` liefert den Boden der Etage, die der aktuellen
  Spielerhöhe am nächsten liegt: Treppenring, Etagenring oder Aussichtsplattform.
- `SW.Towers.wallHit(x, z, y)` blockiert Außenwände, den Kern, das Treppengeländer,
  Etagendecken außerhalb der runden Öffnung und die Plattform.
- Der Landebereich an der Türseite ist die einzige Öffnung im Treppengeländer. So kann
  man nicht mitten in der Etage auf die Treppe steigen oder seitlich hinausfallen.
- Die Plattform ist ein Ring mit Treppenöffnung. Die Landebrücke verbindet Treppe und
  Plattform; der Abstieg führt über dieselbe Wendel zurück.
- Die Tür im Erdgeschoss bleibt offen. Die Decken sind nur außerhalb der Treppenöffnung
  sperrend, damit der Kopf beim Aufstieg nicht an einer unsichtbaren Fläche hängt.

## Tests

`tests/tower_spiral.py` prüft:

- Eingang, Tür und Erdgeschossboden,
- blockierte Außenwand, Kern und Geländer,
- Decken außerhalb der Öffnung und freien Treppenschacht,
- 360°-Aufstieg über alle Etagen (5 × 72 Stichproben) ohne Kollision,
- Sprunghöhen im Treppenschacht,
- Plattform, Geländer und Landebrücke,
- Rückweg über alle Etagen bis zum Erdgeschoss,
- sichtbaren Aufbau der Wendelgeometrie.

Der Test ersetzt keinen echten iPhone-/Safari-Test.
