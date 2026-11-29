# Samurai Wanderer – Art Direction

## Verbindlicher Grafikstil

- Detaillierte, Terraria-inspirierte 16-/32-Bit-Pixel-Art.
- Leicht schräge Top-down-Perspektive passend zur bestehenden Weltkamera.
- Hoher Detailgrad mit klaren Pixelkonturen, lesbaren Silhouetten und konsistenter Pixelgröße.
- Farbpalette abhängig vom Gebiet/Biom; keine einheitliche globale Farbgebung.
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

## Integration und Qualitätssicherung

Die vorhandene Pixel-Renderer-Architektur und die Atlas-Schnittstellen aus Phase 32 bleiben die technische Grundlage. Neue Atlanten müssen die im Renderer erwarteten Maße und Zellbelegungen exakt erfüllen oder zusammen mit Renderer und Regressionstest angepasst werden. Konzepttafeln und Präsentationsbilder sind keine produktiven Sprite-Sheets und dürfen nicht direkt als Laufzeit-Atlas eingebunden werden.

Die bestehenden Gameplay-Systeme und das Lite-Profil dürfen durch Grafikänderungen nicht beeinträchtigt werden.
