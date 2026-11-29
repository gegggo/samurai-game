# Paket 1 – Welt und Gelände

Status: Entwurf erstellt, noch nicht als Laufzeit-Tileset aktiviert.

## Inhalt des Entwurfs
Die Konzepttafel enthält 16 Motive in einem 4×4-Raster:
- Grasflächen: hell, dicht bewachsen, trocken und steinig
- Erde und Wege: Waldboden, Geröll, heller Pfad und dunkler Schlamm
- Wasser: Fluss, Teich mit Seerosen, flaches Ufer und steiniger Bach
- Steinflächen: Pflaster, überwachsene Ruinenmauer, bewachsene Klippe und Felswand

## Technische Zielstruktur
Der aktuelle Renderer in `js/render.js` erwartet `assets/images/world/world-tiles.png` als Atlas mit 32×32-Pixel-Zellen, 8 Spalten, 19 Terrain-Typen und 3 Varianten je Typ (57 Zellen). Die vorhandene Phase-32-Regression prüft diese Struktur sowie das erfolgreiche Laden aller drei Atlanten.

Die neue Konzepttafel ist ein 4×4-Bild mit illustrativen Texturflächen. Sie ist nicht nahtlos kachelbar und entspricht nicht der 57-Zellen-Belegung. Sie darf daher nicht unverändert als `world-tiles.png` eingesetzt werden: Das würde falsche Terrain-Zuordnungen und sichtbare Kachelränder riskieren.

## Nächster Integrationsschritt
Jedes Motiv muss in passende 32×32-Terrain-Zellen überführt werden. Anschließend werden die 57 Zellen den tatsächlichen Terrain-Typen zugeordnet, Übergänge und Wiederholungen geprüft und `tests/pixel_art_phase32.py` ausgeführt. Erst nach bestandener Regression wird der neue Atlas vom Pixel-Renderer verwendet.

## Unverändert
- Lite-Profil und bisherige Fallback-Darstellung
- Weltkoordinaten, Kollisionen, Struktur-Footprints und Save-Daten
- Bestehende Props- und Actor-Atlanten
