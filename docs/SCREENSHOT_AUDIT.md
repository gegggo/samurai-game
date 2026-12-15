# Screenshot-Audit (0.99.59, PR H)

Geprueft wurden die 25 Bilder in `docs/screenshots/`. Alle stammen aus
Chromium-Testlaeufen (852x393 bzw. 3D-Testfenster), nicht von einem iPhone.
Die 20 iPhone-Bilder aus `Pictures.zip` lagen nicht vor.

| Bild | Inhalt | Bewertung |
|---|---|---|
| `01_dungeon_list.png` – `06_death_screen.png` | Dungeon-Liste, Bossraum-Panel, Sieg, Abschluss, Zeitraetsel, Tod | lesbar; alte 0.99.50–52-Testbasis, nicht neu aufgenommen |
| `07_boss_3d_oni_intro.png` – `12_boss_3d_warden_fallback.png` | 3D-Boss, Kamera, Phase, Tod, Abschluss, Waechter-Fallback | lesbar; 3D-Rig/Fallback sichtbar |
| `boss3d-overview.jpg` | 3D-Uebersicht | nur Referenzbild |
| `dungeon-world-entrance.png` | Sunken Shrine, Eingangsraum, HUD | Raum, Tueren, Spieler und HUD sichtbar |
| `dungeon-world-puzzle.png` | Tide Plates mit Platten und Saeulen | Raetsel und Raum sichtbar |
| `dungeon-world-boss.png` | Hall of the Warden mit Bossbalken | Boss, Phasenbalken und HP sichtbar |
| `combat-hud-arena.png` | Bandit Chief, Spielerpanel, Knoepfe | neu aufgenommen; Zahlen, Phasenmarken und kritischer Zustand lesbar |
| `combat-hud-world.png` | Weltkampf mit HUD | **Befund:** FPS-Box ueberdeckte „Block“; in 0.99.59 behoben (`SW.WCombat.sync` -> `SW.Perf.suppress`), Bild neu aufgenommen; FPS-Box ist aus |
| `loot-boss-stage.png` | Boss-Beute mit Lichtstrahl und `BOSS LOOT` | lesbar; Beute, Label und Ringe sichtbar |
| `loot-boss-world.png` | Aufheben per `Pick up` | lesbar; Knopf, Label und Banner sichtbar |
| `loot-dungeon-boss.png` | Dungeon-Boss-Beute vor dem Aufheben | **Befund:** bisheriges Bild zeigte nur die Aufheb-Meldung; neu aufgenommen mit `BOSS LOOT`, Lichtstrahl und Name |
| `loot-dungeon-picked.png` | Dungeon nach dem Aufheben | ergaenzt; zeigt die Aufheb-Meldung |
| `visual-settings-lite.png` | Einstellungen mit aktivem Lite | lesbar |
| `visual-settings-3d.png` | Einstellungen mit aktivem 3D | **Befund:** FPS-Box ueberlagert im 3D-Modus teilweise den Hinweistext. Offener Darstellungsrest, nicht funktional blockierend |
| `visual-settings-error.png` | Einstellungen nach 3D-Fehler, Pixel aktiv | lesbar; kein halber 3D-Zustand |

## Behobene Bildfehler

1. **FPS-Box im Weltkampf:** verdeckte den Blocken-Knopf. Jetzt im Weltkampf
   ausgeblendet und nach dem Kampf wieder verfuegbar; Screenshot ersetzt.
2. **Dungeon-Boss-Beute nicht im Bild:** Der Test fotografierte erst nach dem
   Aufheben. Jetzt entsteht `loot-dungeon-boss.png` vor dem Aufheben und
   `loot-dungeon-picked.png` danach.

## Offen

- FPS-Box ueber dem 3D-Einstellungsmenue (nur Darstellung).
- Kein Vergleich mit den fehlenden iPhone-Originalbildern.
