# Maßstab und Objektgrößen (0.99.53)

Die zentrale Quelle ist `SW.SCALE` in `js/config.js`. 2D, 3D, Modelle und Kollisionen
lesen daraus dieselben Werte. Wenn ein Wert geändert wird, wird er an allen Stellen
gleichzeitig wirksam.

## Referenz

| Bezug | Wert |
|---|---|
| Spieler (Referenz) | 1,0 Charakterhöhe |
| 3D: 1 Charakterhöhe | 1,5 Welteinheiten (`charU`) |
| 2D: 1 Charakterhöhe | 1,3 Kacheln (`charTiles`) bei 40 px pro Kachel |
| Spielermodell 3D | `0,75` Grundskala, ca. 1,1 Welteinheiten hoch |

Alle Angaben unten in Charakterhöhen (CH) bzw. Welteinheiten (WE, 1 CH = 1,5 WE).

## Gebäude (Fuß bis First, WE)

| Objekt | Höhe | Verhältnis zum Spieler | 2D-Höhe (CH) |
|---|---:|---:|---:|
| Haus A | 5,4 | ca. 4,8× | 3,3 |
| Haus B | 6,2 | ca. 5,5× | 3,3 |
| Halle | 7,2 | ca. 6,4× | 3,8 |
| Tempel / Schrein | 8,6 | ca. 7,6× | 4,2 |
| Pagode | 11,5 | ca. 10,2× | 4,2 |
| Lagerhaus | 5,2 | ca. 4,6× | 3,3 |
| Tor / Torii-Bogen | 6,0 | ca. 5,3× | – |
| Wachturm | 8,2 | ca. 7,3× | 4,6 |
| Hütte | 4,4 | ca. 3,9× | 2,6 |
| Zelt | 4,2 | ca. 3,7× | 2,0 |
| Höhle | 5,0 | ca. 4,4× | 2,4 |
| Marktstand | 3,0 | ca. 2,7× | – |
| Steinlaterne | 3,0 | ca. 2,7× | – |
| Brunnen | 2,4 | ca. 2,1× | – |
| Steinmauer / Zaun | 1,35 | ca. 1,2× | – |
| Holzbrücke | 1,8 | ca. 1,6× | – |

Die Werte stehen in `SW.SCALE.house` (3D, WE) und `SW.SCALE.building2d` (2D, CH).
`SW.Models.buildingHeight()` und `World3D.buildingHeight()` liefern exakt diese Werte;
versteckte Multiplikatoren (früher ×1,35/×1,2) gibt es nicht mehr. Der 2D-Grundriss und
die Kollisionsfläche bleiben `s.w × s.h`; nur das sichtbare Dach ragt darüber.

## Vegetation und Felsen (CH)

| Objekt | Höhe 3D | 2D |
|---|---:|---:|
| Kiefer | 6,0 | 1,65 |
| Laubbaum | 5,6 | 1,50 |
| Sakura | 4,8 | 1,50 |
| Bambus | 4,6 | 1,50 |
| Toter Baum | 4,0 | 1,50 |
| Felsbrocken | 2D 0,7 | 0,70 |
| Steinsäule | 2D 1,15 | 1,15 |

## Möbel und Innenausstattung (3D-Höhe, WE)

| Möbel | Höhe | | Möbel | Höhe |
|---|---:|---|---|---:|
| Tisch | 0,82 | | Kiste | 0,62 |
| Bank | 0,46 | | Fass | 0,78 |
| Bett | 0,56 | | Topf | 0,42 |
| Schlafrolle | 0,20 | | Laterne | 1,35 |
| Schrank | 1,12 | | Truhe | 0,62 |
| Altar | 0,86 | | Opfergabe | 0,62 |
| Räuchergefäß | 0,56 | | | |

Innenräume: Wandstärke 0,18 Kacheln, Mindestabstand der Möbel zur Wand 0,18, freier
Türkorridor 1,35 Kacheln, Deckenhöhe 2,6–3,6 WE. `SW.World.interiorAudit()` prüft alle
Räume auf Möbel außerhalb der Wände und blockierte Türen.

## Gegner und NPCs (relativ zum Spieler)

| Figur | Faktor | | Figur | Faktor |
|---|---:|---|---|---:|
| Spieler / NPC / Bandit / Ronin / Samurai / Speerkämpfer | 1,00 | | Elite / Gepanzerter | 1,06–1,10 |
| Schatten-Assassine / Mönch | 1,00 | | Oni | 1,55 |
| Wolf | 0,58 | | Wächter | 1,70 |
| Banditenhauptmann | 1,45 | | Oni-Boss | 1,55 |

Die Faktoren stehen in `SW.SCALE.enemies`; `SW.Models.figure()` multipliziert sie mit der
Spieler-Grundskala 0,75.

## GLB-Importe

`GLB3D.prepare()` zentriert das Modell auf x/z, setzt den Fuß auf y = 0 und normiert die
Gruppe auf `opts.height`. Die Zielhöhe steht in `3d/assets/models/models.json` oder kommt
aus `SW.Models.propHeight(kind)`. `userData.glb` speichert Rohgröße (`size`), Faktor
(`scale`) und Zielhöhe (`normalizedY`).

In `World3D.flushGlb()` gilt:
- Gebäude mit fester Grundfläche (`slope`): `o.scale = Zielmaß / Rohmaß` → das Modell
  füllt exakt `sx/sy/sz`, unabhängig vom Koordinatensystem der Quelldatei.
- Alle anderen GLBs: normierte Proportion bleibt, Weltfaktor `sx/sy/sz` kommt darauf.

So kann eine Datei in Metern, Zentimetern oder beliebigen Einheiten gebaut sein, ohne
dass das Haus im Spiel unterschiedlich groß wird.

## Prüfung

`tests/scale_interiors.py` prüft die Tabelle, die Modellhöhen, die 2D-Gebäudehöhen, die
GLB-Normalisierung und die Innenraum-Prüfung.


## Sprungflaechen (0.99.63)

Baeume und Felsen haben begehbare Oberflaechen, die aus derselben Tabelle kommen wie ihre
Kollisionskoerper (`SW.SCALE.platforms` in `js/config.js`):

| Flaeche | Wert (2D-Kacheln) | Bedeutung |
|---|---:|---|
| `branch` | 2,15 | Hoehe der begehbare Astflaeche ueber dem Baumfuss |
| `boulder` | 1,0 | Hoehe der niedrigen Felsplatte |
| `radius` | 0,62 | seitlicher Radius der Plattform |

`js/player.js` (`platformTop`, `onPlatformSurface`) prueft die Plattform nur, wenn der Spieler
von oben kommt (Sprung); am Boden blockieren Stamm und Fels weiter wie bisher. `ground3D`
nimmt die hoehere aus Gelaende und Plattform. Hoehen kommen aus der zentralen Tabelle, nicht aus
festen Zahlen im Player.
