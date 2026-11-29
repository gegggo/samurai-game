# Paket 1 – Welt und Gelände

Status: Grundflächen, Terrain-Übergänge und regionale Overlays vorhanden. Wasser-/Ufer- und Fels-/Klippen-Details ergänzt; automatisierte und visuelle Prüfung stehen noch aus.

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
Der Pixel-Renderer nutzt einen kombinierten 57-Zellen-Atlas aus zwei Dateien: `world-tiles.png` enthält 48 Zellen für Terrain-Typen 0–15 (je 3 Varianten, 8 Spalten); `world-tiles-extra.svg` enthält 9 Zellen für Terrain-Typen 16–18 (3 Spalten × 3 Reihen). Alle Zellen sind 32×32 Pixel. Der Renderer verwendet abhängig vom Terrain-Typ den passenden Atlas und zeichnet bei einem fehlenden Atlas zusätzlich eine sichere Palette-Farbfläche, damit keine transparenten Leerflächen entstehen. Die Phase-32-Regression prüft alle 57 Zellen, alle Figuren-Frames, Props, regionale Overlays und eine echte Uferkante.

Die Konzepttafel ist ein 4×4-Bild mit illustrativen Texturflächen. Sie ist nicht nahtlos kachelbar und entspricht nicht der 57-Zellen-Belegung. Sie darf daher nicht unverändert als `world-tiles.png` eingesetzt werden: Das würde falsche Terrain-Zuordnungen und sichtbare Kachelränder riskieren.

## Schritt 1.2 – Terrain-Übergänge
Der Pixel-Renderer zeichnet nach den Grundflächen einen zusätzlichen, deterministischen Übergangspass. Unterschiedliche Nachbar-Terrain-Typen erhalten unregelmäßige, pixelgestufte Kanten statt harter, gerader Atlas-Grenzen. Die Kantenfarbe orientiert sich am angrenzenden Terrain; kleine gebrochene Lichtakzente halten die Kontur lesbar. Die Übergänge werden ausschließlich im Pixel-Profil gezeichnet. Das Lite-Profil bleibt unverändert.

Die Übergangserkennung verwendet eine 4-Bit-Nachbarmaske (Nord/Ost/Süd/West). Der bestehende 32×32-Atlas und seine 57 Zellen werden nicht verändert. `tests/pixel_art_phase32.py` prüft die Maskenlogik zusätzlich zum Laden und Zeichnen der Atlanten.

## Schritt 1.3 – Regionale Terrain-Overlays
Ein zusätzlicher transparenter 4×3-Atlas ergänzt regionale Oberflächendetails, ohne die 57 Grundkacheln zu ersetzen: Sakura-Blüten/Petalen (Region 17), Schnee- und Eisakzente (Regionen 12 und 22), Bambuslaub (Region 1) sowie Moos-/Fugenakzente für die Festungsregion (Region 18). Jede Gruppe besitzt drei deterministische Varianten. Die Overlays werden ausschließlich im Pixel-Profil über die Grundkacheln gelegt; das Lite-Profil bleibt unverändert. Die SVG-Atlasdatei ist 128×96 px mit 12 Zellen à 32×32 px und transparentem Hintergrund.

## Schritt 1.4 – Wasser und Ufer
Ein zusätzlicher transparenter 32-Zellen-Atlas (`world-water-cliffs.svg`, 256×128 px, 8 Spalten × 4 Reihen) ergänzt 16 Wasser-/Ufer- und 16 Fels-/Klippen-Detailzellen. Der Renderer erkennt im Pixel-Profil angrenzende Wasserflächen (WATER/DEEP/SEA) und zeichnet pixelgestufte Uferakzente auf Landkacheln. Das Lite-Profil bleibt unverändert.

## Schritt 1.5 – Felsen und Klippen
Der gleiche Atlas enthält Kanten- und Höhenakzente für Felskacheln. Der Pixel-Renderer setzt diese abhängig von den benachbarten ROCK-Kacheln ein. Die vorhandenen Grundtexturen bleiben erhalten; die Ergänzung ist ein transparenter Detailpass und ersetzt keine Terrain-Typen.

## Schritt 1.6 – Atlas-Vollständigkeit und Regression
Die automatisierte Regression wurde gegen Version 0.61.0 ausgeführt. Gameplay (118 Prüfungen), Phase 29, Phase 30, Phase 31 inklusive Lite-Isolation und Phase 32 sind erfolgreich. Die Phase-32-Prüfung kontrolliert alle 57 Terrain-Zellen, 32 Figuren-Frames, Props, Overlays und einen echten Wasser-/Uferübergang. Die ursprüngliche PNG-Figurenatlas-Datei wurde durch einen gültigen SVG-Atlas ersetzt; die neun zuvor transparenten Zellen für Treppe, Mauer und Meer liegen jetzt in `world-tiles-extra.svg`. Die iPhone-Sichtprüfung nach Aktualisierung von GitHub Pages bleibt noch erforderlich.

## Unverändert
- Lite-Profil und bisherige Fallback-Darstellung
- Weltkoordinaten, Kollisionen, Struktur-Footprints und Save-Daten
- Bestehende Props- und Actor-Atlanten
