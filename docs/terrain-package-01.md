# Paket 1 – Welt und Gelände

Status: Stilrichtung freigegeben; Laufzeit-Tileset noch in Arbeit.

## Freigegebene visuelle Richtung
Die zuletzt geprüfte 4×4-Konzepttafel ist stilistisch freigegeben. Sie dient als verbindliche Referenz für:
- detaillierte, kontrastreiche 16-Bit-Pixel-Art
- leicht schräge Top-down-Anmutung
- klare, dunkle Konturen und gut lesbare Pixelcluster
- satte, natürliche Farben mit kleinen Pflanzen-, Stein- und Bodenakzenten
- zusammenhängende Beleuchtung und Detaildichte über alle Geländetypen

Die Tafel zeigt 16 Motive in vier Gruppen:
- Grasflächen und bewachsene Wiesen
- Erde, Waldboden und Pfade
- Wasserflächen, Ufer und steinige Bachränder
- Pflaster, Felsen und Klippen

## Regionale Erweiterung
Die Stilreferenz ist keine vollständige Biome-Liste. Für die spätere Terrain-Produktion müssen zusätzlich regionsspezifische Varianten berücksichtigt werden, insbesondere Sakura-/Kirschblütenboden, Schnee und Eis, Bambuswald sowie Tempel-/Festungsumgebungen. Die tatsächliche Zuordnung erfolgt anhand der im Spiel vorhandenen Regionen und Terrain-Typen; reine Ortsbereiche wie Dörfer, Lager oder einzelne Schreine sind nicht automatisch eigene Biome.

## Technische Zielstruktur
Der aktuelle Renderer in `js/render.js` erwartet `assets/images/world/world-tiles.png` als Atlas mit 32×32-Pixel-Zellen, 8 Spalten, 19 Terrain-Typen und 3 Varianten je Typ (57 Zellen). Die Phase-32-Regression prüft diese Struktur sowie das erfolgreiche Laden aller drei Atlanten.

Die Konzepttafel ist ein 4×4-Bild mit illustrativen Texturflächen. Sie ist nicht nahtlos kachelbar und entspricht nicht der 57-Zellen-Belegung. Sie darf daher nicht unverändert als `world-tiles.png` eingesetzt werden: Das würde falsche Terrain-Zuordnungen und sichtbare Kachelränder riskieren.

## Nächster Integrationsschritt
Jedes Motiv wird in passende 32×32-Terrain-Zellen überführt. Anschließend werden die 57 Zellen den tatsächlichen Terrain-Typen zugeordnet, regionale Varianten ergänzt, Übergänge und Wiederholungen geprüft und `tests/pixel_art_phase32.py` ausgeführt. Erst nach bestandener Regression wird der neue Atlas vom Pixel-Renderer verwendet.

## Unverändert
- Lite-Profil und bisherige Fallback-Darstellung
- Weltkoordinaten, Kollisionen, Struktur-Footprints und Save-Daten
- Bestehende Props- und Actor-Atlanten
