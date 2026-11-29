# Samurai Wanderer – Art Direction

## Verbindlicher Grafikstil

- Eigenständige, detailreiche 16-/32-Bit-Pixel-Art als Mittelweg zwischen klassischer Pixel-Art und leicht realistischer, handgemalter Spielgrafik. Nicht an einen einzelnen Titel oder Stil kopieren.
- Leicht schräge Top-down-Perspektive passend zur bestehenden Weltkamera.
- Ausgeprägte Pixelcluster, natürliche unregelmäßige Texturen, klare dunkle Konturen, räumliches Volumen sowie nachvollziehbares Licht und Schatten.
- Satt-natürliche, biomeigene Farbpaletten; sichtbare Unterschiede zwischen Grasland, Wald, Sakura, Schnee/Eis, Bambus, Wüste, Felsgebirge sowie Klippen/Küste.
- Japanisch-feudale Bildsprache und dieselbe Detaildichte über Terrain, Vegetation, Architektur, Figuren und UI hinweg.
- Japanisch-feudale Bildsprache: Sakura, Bambus, Felsen, Schreine, Tempel, Pagoden, Torii, Holz- und Steinarchitektur.
- Menüs: warmes Pergament, Schriftrollen und dunkles Holz; Gold nur als Akzent und für wichtige Zustände.

## Asset-Regeln

1. Weltobjekte, Figuren, Gegenstände und UI-Elemente werden als getrennte Assets gepflegt.
2. Spielobjekte benötigen transparente Hintergründe; keine dunklen Präsentationsflächen in produktiven Sprites.
3. Sprite-Sheets müssen feste Zellgrößen, dokumentierte Reihen/Spalten und transparente Zwischenräume verwenden.
4. Animationen werden mit identischer Figurensilhouette und identischem Maßstab pro Frame erstellt.
5. Terrain-Varianten müssen nahtlos kachelbar sein.
6. Assets müssen auf dem mobilen Landscape-Bildschirm auch in kleiner Darstellung erkennbar bleiben.
7. Keine Gameplay-, Kollisions-, Weltkoordinaten- oder Save-System-Änderungen für reine Grafikarbeiten.
8. Das Lite-Grafikprofil bleibt unverändert funktionsfähig.

## Geplante Asset-Gruppen

- Terrain: Gras, Erde, Wege, Wasser, Felsen, Klippen und Übergänge.
- Vegetation: Sakura, Bambus, Nadelbäume, Büsche, Blumen und weitere regionale Pflanzen.
- Gebäude: Häuser, Dörfer, Tempel, Schreine, Schmiede, Händlerstände und Ruinen.
- Figuren: Spieler, Meister, NPCs, Banditen, Ronin und Bosse.
- Ausrüstung: Katanas, Bögen, Rüstungen, Helme und Schilde.
- Gegenstände: Truhen, Schriftrollen, Tränke, Ressourcen und Edelsteine.
- UI: Hauptmenü, HUD, Inventar, Skillbaum, Questlog, Dialoge, Händlerfenster und Einstellungen.
- Effekte: Angriffe, Treffer, Magie, Feuer, Wasserbewegung, Blütenblätter und Glühwürmchen.

## Visuelle Referenzen

Die vom Nutzer bereitgestellten Referenztafeln für Gras, Waldboden, Sand, Sakura, Schnee/Eis, Bambus, Felsen, Wasser, Ufer, Klippen, Tempelwege und Festungsmauern sind die maßgebliche Stilreferenz. Bereits erstellte Spielgrafiken werden bevorzugt wiederverwendet. Kleine deterministische Varianten dürfen durch Pixelverschiebungen, Detailakzente und Farbnuancen entstehen; sie dürfen nicht wie bloße Farbfilter oder zufälliges Rauschen wirken.

Die zuletzt generierte Gesamtübersicht ist eine Konzepttafel zur Orientierung über Asset-Gruppen und Biome, kein direkt verwendbarer Laufzeit-Atlas. Laufzeit-Atlanten benötigen saubere Einzelzellen, transparente Hintergründe für Props und Figuren sowie dokumentierte Zellmaße.

## Integration und Qualitätssicherung

Die vorhandene Pixel-Renderer-Architektur und die Atlas-Schnittstellen aus Phase 32 bleiben die technische Grundlage. Neue Atlanten müssen die im Renderer erwarteten Maße und Zellbelegungen exakt erfüllen oder zusammen mit Renderer und Regressionstest angepasst werden. Konzepttafeln und Präsentationsbilder sind keine produktiven Sprite-Sheets und dürfen nicht direkt als Laufzeit-Atlas eingebunden werden.

Die bestehenden Gameplay-Systeme und das Lite-Profil dürfen durch Grafikänderungen nicht beeinträchtigt werden.
