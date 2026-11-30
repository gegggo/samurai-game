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
Der Pixel-Renderer verwendet `assets/images/world/world-tiles-full.svg` als vollständigen 512×512-Pixel-Atlas (8×8 Felder, 64×64 Pixel pro Feld). Die ersten 57 Felder bilden 19 Terrain-Typen mit je drei Varianten ab. Jede verwendete Grundkachel ist vollständig deckend; die Phase-32-Regression verlangt mindestens 80 % Deckung pro Zelle. Bei einem fehlenden Atlas zeichnet der Renderer zusätzlich eine sichere Palette-Farbfläche. Der Test prüft außerdem alle Figuren-Frames, Props, regionale Overlays, eine echte Uferkante und die Gras-Kachel an der Screenshot-Referenzposition X710/Y2286.

Die Konzepttafel ist ein 4×4-Bild mit illustrativen Texturflächen. Sie ist nicht nahtlos kachelbar und entspricht nicht der 57-Zellen-Belegung. Sie darf daher nicht unverändert als Laufzeit-Atlas eingesetzt werden: Das würde falsche Terrain-Zuordnungen und sichtbare Kachelränder riskieren.

## Schritt 1.2 – Terrain-Übergänge
Der Pixel-Renderer zeichnet nach den Grundflächen einen zusätzlichen, deterministischen Übergangspass. Unterschiedliche Nachbar-Terrain-Typen erhalten unregelmäßige, pixelgestufte Kanten statt harter, gerader Atlas-Grenzen. Die Kantenfarbe orientiert sich am angrenzenden Terrain; kleine gebrochene Lichtakzente halten die Kontur lesbar. Die Übergänge werden ausschließlich im Pixel-Profil gezeichnet. Das Lite-Profil bleibt unverändert.

Die Übergangserkennung verwendet eine 4-Bit-Nachbarmaske (Nord/Ost/Süd/West). Der 64×64-Atlas und seine 57 Zellen bleiben über feste Zellindizes an die Welt-Terrain-Typen gebunden. `tests/pixel_art_phase32.py` prüft die Maskenlogik zusätzlich zum Laden und Zeichnen der Atlanten.

## Schritt 1.3 – Regionale Terrain-Overlays
Ein zusätzlicher transparenter 4×3-Atlas ergänzt regionale Oberflächendetails, ohne die 57 Grundkacheln zu ersetzen: Sakura-Blüten/Petalen (Region 17), Schnee- und Eisakzente (Regionen 12 und 22), Bambuslaub (Region 1) sowie Moos-/Fugenakzente für die Festungsregion (Region 18). Jede Gruppe besitzt drei deterministische Varianten. Die Overlays werden ausschließlich im Pixel-Profil über die Grundkacheln gelegt; das Lite-Profil bleibt unverändert. Die SVG-Atlasdatei ist 256×192 px mit 12 Zellen à 64×64 px und transparentem Hintergrund.

## Schritt 1.4 – Wasser und Ufer
Ein zusätzlicher transparenter 32-Zellen-Atlas (`world-water-cliffs.svg`, 512×256 px, 8 Spalten × 4 Reihen) ergänzt 16 Wasser-/Ufer- und 16 Fels-/Klippen-Detailzellen. Der Renderer erkennt im Pixel-Profil angrenzende Wasserflächen (WATER/DEEP/SEA) und zeichnet pixelgestufte Uferakzente auf Landkacheln. Das Lite-Profil bleibt unverändert.

## Schritt 1.5 – Felsen und Klippen
Der gleiche Atlas enthält Kanten- und Höhenakzente für Felskacheln. Der Pixel-Renderer setzt diese abhängig von den benachbarten ROCK-Kacheln ein. Die vorhandenen Grundtexturen bleiben erhalten; die Ergänzung ist ein transparenter Detailpass und ersetzt keine Terrain-Typen.

## Schritt 1.6 – Atlas-Vollständigkeit und Regression
Die automatisierte Regression wurde gegen Version 0.61.0 ausgeführt. Gameplay (118 Prüfungen), Phase 29, Phase 30, Phase 31 inklusive Lite-Isolation und Phase 32 sind erfolgreich. Die Phase-32-Prüfung kontrolliert alle 57 Terrain-Zellen, 32 Figuren-Frames, Props, Overlays und einen echten Wasser-/Uferübergang. Die ursprünglichen, teilweise transparenten Terrain-Zellen wurden durch einen vollständig deckenden 57-Zellen-SVG-Atlas ersetzt. Die ungültige PNG-Figurenatlas-Datei wurde ebenfalls durch einen gültigen SVG-Atlas ersetzt. Die Bäume werden im Pixel-Profil mit 1,7-facher Spritegröße gezeichnet; die Objektsichtprüfung berücksichtigt dafür größere Baumkronen. Die iPhone-Sichtprüfung nach Aktualisierung von GitHub Pages bleibt noch erforderlich.

## Unverändert
- Lite-Profil und bisherige Fallback-Darstellung
- Weltkoordinaten, Kollisionen, Struktur-Footprints und Save-Daten
- Bestehende Props- und Actor-Atlanten
