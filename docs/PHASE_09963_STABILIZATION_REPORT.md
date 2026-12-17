# 0.99.64 – Stabilisierung und vollstaendige Regression (Basis 0.99.63)

Stand: 16.12.2026. Basis: Branch `fix/09960-09961-minimap-compass-debug`,
Commit `df08a2d` (0.99.63). Alle Aenderungen aus 0.99.60–0.99.63 bleiben
erhalten. Die UI wurde nicht neu gestaltet; das UI-Redesign bleibt gesperrt.
Alles liegt lokal auf dem Feature-Branch, kein Commit auf `main`, kein Push,
kein PR, kein Remote-CI-Lauf.

## Material und Grenzen

- `pictures(1).zip`, `IMG_6875.jpeg` und `IMG_6853` liegen weiterhin nicht im
  Chat und nicht im Arbeitsordner. Es gab keine Bildanalyse; die fehlende
  Bildpruefung wird hier ausdruecklich dokumentiert, es wurden keine
  visuellen Ergebnisse erfunden.
- Kein echtes iPhone und kein Safari: Alle Browserpruefungen liefen in
  **Chromium headless 852x393 mit Software-Rendering** auf Linux. Das ist kein
  Geraete- oder Safari-Nachweis. Die iPhone-Testliste bleibt die offene
  Geraetepruefung.
- Kein GitHub-Schreibzugriff (kein `gh`, kein Push): kein PR und kein
  Remote-CI-Lauf. Alle Aenderungen sind lokal auf dem bestehenden Branch.
- Dungeons bleiben 2D-Canvas; echte 3D-Dungeons sind nur als technischer Plan
  in `GAME_COMPLETION_ROADMAP.md` beschrieben, nicht implementiert.
- Echte Hausdrehung ist nicht umgesetzt. Haeuser stehen weiterhin
  achsparallel; es gibt keine rein optische Drehung ohne passende
  Kollisionsgeometrie. Das bleibt als technische Grenze dokumentiert.

## Phase 1 – Vollstaendige Regression

### Aufbau der Suite (alle Testdateien, 80 ausfuehrbare Laeufe)

- 20 Node-Tests (`tests/*.js`)
- 47 einzelne Python-Tests (`tests/*.py` ohne `regression.py`,
  einschliesslich `ui_screens.py`)
- 10 Teile von `tests/regression.py` (Teile 1–10; `regression.py` hat keinen
  Einzelmodus und wird immer ueber diese Teile ausgefuehrt)
- 3 Werkzeuge: `tools/verify_rig_glb.py`,
  `tools/make_region_layout.py --check`, `tools/validate_data.py`

Das sind 20 + 47 + 10 + 3 = **80 ausfuehrbare Laeufe** und deckt alle 68
Testdateien ab (20 JS + 48 Python inklusive `regression.py`). Die im Auftrag
genannte Zahl 81 entsteht, wenn `regression.py` zusaetzlich als eigener
Skriptlauf gezaehlt wird; sie wurde nicht durch einen erfundenen oder
uebersprungenen Test ergaenzt. Alle vorhandenen Tests liefen in einem
gemeinsamen, sequenziellen Lauf mit `timeout 900` je Lauf. Kein Test wurde
uebersprungen, entfernt oder in seinen Erwartungen abgeschwaecht.

### Basislauf (vor den Korrekturen)

- **78 von 80 Laeufen gruen**, 2 rot, 0 uebersprungen (alle 68 Testdateien
  und 3 Werkzeuge waren vertreten).
- Summe der Einzellaufzeiten: 3968 s; Ende des Laufs:
  `Wed Dec 16 20:35:01 UTC 2026`.
- Fehlgeschlagen:
  - `shop_ui_regression` (`rc=1`, 32 s): `Page.goto: Timeout 30000ms
    exceeded` bei `wait_until="networkidle"` (Initial-Navigation). Solo sofort
    gruen **13/13**.
  - `regression_10` (`rc=1`, 57 s, 13/14): FAIL `Tag (0.97)` mit
    `{"sun":0.87,"hemi":0.89,"exp":1.06,"night":0.09,"moon":0,"stars":true}`.
    Ursache: Der Ladebildschirm pausiert die Engine
    (`SW.Engine.pause('loader')`, mindestens 4,5 s). Der Test setzte
    `SW.Time.h = 12` und wartete fest 1,2 s, bevor Loader und Pause vorbei
    waren; der Himmel blieb auf dem Startwert 8 Uhr. Reproduzierbar auch solo.

### Korrekturen an den Tests (Erwartungen unveraendert)

1. `tests/regression.py`, Teil 10:
   - Vor der Tag- und der Nachtpruefung wartet der Test, bis
     `!SW.Loader.isOn() && !SW.paused` (maximal 10 s).
   - Nach `SW.Time.h = 12` bzw. `22` wartet er in 100-ms-Schritten auf den
     tatsaechlichen Himmelswert (`light.sun >= 1.1 && night <= .05` bzw.
     `night > .6 && moon > .4`, maximal 8 s), statt eine feste Wartezeit von
     1,2 s anzunehmen. Software-Rendering braucht bis zum naechsten Bild
     nachweislich mehr als 1,2 s.
   - Die pruefenden Schwellen (`sun 1.1–1.25`, `hemi >= 1`, `night <= .05`,
     `night > .6`, `moon > .4`, `sun >= 1.1`, `hemi >= 1.7`) sind unveraendert.
   - Zwischenstand: Nach der ersten Anpassung (nur Loader-Warten) war Tag
     gruen, Nacht rot (`night: 0, moon: 0, sun: 1.15, hemi: 1.05`), weil
     1,2 s im Software-Rendering nicht fuer ein Bild reichten. Mit dem
     Zustands-Warten danach: **14/14**.
2. `tests/shop_ui_regression.py`: `page.goto(..., timeout=90000)` wie in
   `tests/regression.py` statt des Standard-Timeouts 30 s. Die Pruefungen
   blieben unveraendert; **13/13**.
3. `tests/phase_09962.py`: Versionserwartung auf `0.99.64` aktualisiert
   (Projektkonvention: der Versions-Test prueft die aktuelle Version);
   **14/14**.
4. `tests/minimap_compass.py`: Im ersten Abschlusslauf schlug der Test an zwei
   Stellen fehl (`Norden oben und aktiv` mit `N x=37.43` statt mittig;
   `Norden links` mit `N y=35.27` statt mittig). Ursache: Die weiche
   Karten-Drehung braucht im Software-Rendering mehrere Schritte; der Test
   wartete nur auf `N.y < 0.25 h` bzw. `O.y < 0.25 h` und las die Zeichen
   mitten in der Drehung. Jetzt wartet er auf die volle Zielgeometrie aller
   vier Himmelsrichtungen mit Sicherheitsrand sowie beim Pin-Wechsel auf die
   Ankunft oben (`O.x < 0.24 w`, `N.y` mittig usw.); die Erwartungen sind
   unveraendert. Danach **28/28**.

### Abschliessender gemeinsamer Lauf (nach allen Code- und Testaenderungen)

Hinweis zu wiederholten Laeufen: Ein erster Abschlusslauf (Start 21:05:45 UTC)
wurde nach 47 von 80 Laeufen abgebrochen, weil `minimap_compass` den oben
beschriebenen Timing-Fehler zeigte (46 gruen, 1 rot; u. a. `boss_halls_3d`
108/108, `dungeon_boss_fight` 238/238, `dungeon_boss_3d` 61/61,
`phase_09963` 15/15). Nach der Testkorrektur wurde die komplette Suite am
16.12.2026 um 21:39:14 UTC neu gestartet; dieser Lauf wurde nach 29 gruenen
Laeufen durch einen Neustart der Cloud-Umgebung (Runner-Restart) unterbrochen.
Der abschliessende vollstaendige Lauf startete am 16.12.2026 um 21:51:58 UTC
und endete am 16.12.2026 um 23:00:46 UTC (Summe der Einzellaufzeiten 4127 s):

**Ergebnis: 80 von 80 Laeufen gruen, 0 rot, 0 uebersprungen** (alle 68
Testdateien inkl. `regression.py` in 10 Teilen und 3 Werkzeuge). Die im
Auftrag genannte Zahl 81 ist die Zaehlung mit `regression.py` als zusaetzlichem
eigenem Skript; alle 81 Testskripte im Projekt (20 Node, 48 Python-Dateien,
10 Regressionsteile, 3 Tools) sind vollstaendig abgedeckt.

| # | Skript | Basislauf | Abschlusslauf | Laufzeit | Ergebnis Abschlusslauf |
| ---: | --- | --- | --- | ---: | --- |
| 1 | `node_buildings_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | buildings_runtime: 1304 bestanden, 0 fehlgeschlagen |
| 2 | `node_characters_persist.js` | 0 / 0 s | 0 / 0 s | 0 s | 25 ok, 0 fehlgeschlagen |
| 3 | `node_characters_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | 30 ok, 0 fehlgeschlagen |
| 4 | `node_climb_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | 5/5 gruen |
| 5 | `node_dataload_namespaces.js` | 0 / 0 s | 0 / 0 s | 0 s | 120 ok, 0 fehlgeschlagen |
| 6 | `node_debug_overlay_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | 6 pass, 0 fail |
| 7 | `node_dungeon_boss_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | PASS 226 Pruefungen, 0 Fehler |
| 8 | `node_dungeon_cloudsteppe.js` | 0 / 0 s | 0 / 0 s | 0 s | PASS 26 Pruefungen, 0 Fehler |
| 9 | `node_dungeons_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | PASS 277 Pruefungen, 0 Fehler |
| 10 | `node_enemy_model_map.js` | 0 / 1 s | 0 / 0 s | 0 s | PASS Gegnermodell: boss_oni -> oni, Waechter bleibt Waechter, Welt und Modell nutzen figureKind. |
| 11 | `node_landmarks_runtime.js` | 0 / 1 s | 0 / 1 s | 1 s | PASS 10 Checks, 0 Fehler |
| 12 | `node_merchant_event_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | 4/4 gruen |
| 13 | `node_minimap_compass_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | 11 pass, 0 fail |
| 14 | `node_platform_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | 5/5 gruen |
| 15 | `node_polish_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | 20 pass, 0 fail |
| 16 | `node_progression_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | PASS Phase 6: 171/171 Checks. |
| 17 | `node_quest_unlock_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | 9/9 gruen |
| 18 | `node_skilltree_runtime_phase24.js` | 0 / 0 s | 0 / 0 s | 0 s | PASS Skilltree runtime: learning, prerequisites, special unlock, quest flag, save/load and two slots. |
| 19 | `node_special_skills_runtime.js` | 0 / 0 s | 0 / 0 s | 0 s | PASS Speichern/Laden: Quest-Flag und Freischaltung bleiben erhalten. |
| 20 | `node_world_life_runtime.js` | 0 / 1 s | 0 / 2 s | 2 s | 44 / 44 Checks bestanden |
| 21 | `boss_halls` | 0 / 31 s | 0 / 30 s | 30 s | 11/11 checks passed |
| 22 | `boss_halls_3d` | 0 / 307 s | 0 / 323 s | 323 s | 108/108 checks passed; Screenshots: /tmp/boss_halls_3d |
| 23 | `camera_modes` | 0 / 80 s | 0 / 79 s | 79 s | 13/13 checks passed |
| 24 | `cave_entry_regression` | 0 / 32 s | 0 / 30 s | 30 s | PASS no runtime errors |
| 25 | `chop_regression` | 0 / 31 s | 0 / 29 s | 29 s | PASS no runtime errors |
| 26 | `combat_hud` | 0 / 34 s | 0 / 34 s | 34 s | 61/61 Checks bestanden |
| 27 | `context_loss` | 0 / 53 s | 0 / 47 s | 47 s | PASS keine Laufzeitfehler |
| 28 | `decor_regression` | 0 / 34 s | 0 / 33 s | 33 s | PASS |
| 29 | `device_metrics` | 0 / 58 s | 0 / 56 s | 56 s | PASS keine Laufzeitfehler |
| 30 | `dialog_regression` | 0 / 54 s | 0 / 54 s | 54 s | PASS keine JS-Fehler |
| 31 | `dungeon_boss_3d` | 0 / 59 s | 0 / 54 s | 54 s | 61/61 checks passed |
| 32 | `dungeon_boss_fight` | 0 / 306 s | 0 / 293 s | 293 s | 238/238 checks passed |
| 33 | `dungeon_gate` | 0 / 39 s | 0 / 42 s | 42 s | PASS keine Laufzeitfehler |
| 34 | `dungeon_lifecycle` | 0 / 88 s | 0 / 93 s | 93 s | 26/26 checks passed |
| 35 | `dungeon_world` | 0 / 52 s | 0 / 52 s | 52 s | PASS keine Laufzeitfehler |
| 36 | `engine_contract` | 0 / 30 s | 0 / 30 s | 30 s | PASS keine Laufzeitfehler |
| 37 | `engine_layers` | 0 / 27 s | 0 / 28 s | 28 s | PASS keine Laufzeitfehler |
| 38 | `exploit_regression` | 0 / 30 s | 0 / 32 s | 32 s | ERGEBNIS: 6 bestanden, 0 fehlgeschlagen |
| 39 | `gameplay_e2e` | 0 / 32 s | 0 / 31 s | 31 s | 11/11 checks passed |
| 40 | `house_entry_regression` | 0 / 28 s | 0 / 30 s | 30 s | PASS no runtime errors |
| 41 | `loot_rewards` | 0 / 95 s | 0 / 91 s | 91 s | 26/26 Checks bestanden |
| 42 | `minimap_compass` | 0 / 37 s | 0 / 43 s | 43 s | 28 checks, 0 fails |
| 43 | `pause_stack` | 0 / 29 s | 0 / 36 s | 36 s | PASS keine Laufzeitfehler |
| 44 | `phase_09962` | 0 / 30 s | 0 / 33 s | 33 s | 14/14 checks passed |
| 45 | `phase_09963` | 0 / 29 s | 0 / 31 s | 31 s | PASS keine Laufzeitfehler |
| 46 | `pickup_regression` | 0 / 32 s | 0 / 33 s | 33 s | PASS no runtime errors |
| 47 | `presentation_phase29` | 0 / 49 s | 0 / 49 s | 49 s | PASS Phase 29 presentation/audio: Audio, Mute, Settings, Render ok |
| 48 | `progression_hooks` | 0 / 46 s | 0 / 46 s | 46 s | 13/13 checks passed |
| 49 | `props_regression` | 0 / 37 s | 0 / 35 s | 35 s | PASS |
| 50 | `rig_game_validation` | 0 / 193 s | 0 / 205 s | 205 s | ERGEBNIS: alle gruen |
| 51 | `rig_runtime` | 0 / 2 s | 0 / 2 s | 2 s | PASS keine JS-Fehler |
| 52 | `rig_visual` | 0 / 23 s | 0 / 23 s | 23 s | ERGEBNIS: alle Pruefungen gruen |
| 53 | `rig_world` | 0 / 68 s | 0 / 72 s | 72 s | PASS keine JS-Fehler |
| 54 | `room_tiles_regression` | 0 / 32 s | 0 / 32 s | 32 s | PASS no runtime errors |
| 55 | `scale_interiors` | 0 / 43 s | 0 / 47 s | 47 s | PASS keine Laufzeitfehler |
| 56 | `shop_ui_regression` | 1 / 32 s | 0 / 49 s | 49 s | PASS no runtime errors |
| 57 | `skilltree_phase24` | 0 / 0 s | 0 / 0 s | 0 s | PASS Total costs: 208 SP / 228 Essence (special skills free to unlock). |
| 58 | `special_skills_regression` | 0 / 1 s | 0 / 0 s | 0 s | PASS Abschluss-Hook: js/quests.js meldet diese drei Quests an SW.Skills.markSpecialQuest. |
| 59 | `sprite_assets_smoke` | 0 / 0 s | 0 / 1 s | 1 s | PASS: 299 sprites, 5 WebP atlases, renderer, decor and offline precache |
| 60 | `spritemix_regression` | 0 / 39 s | 0 / 34 s | 34 s | PASS |
| 61 | `style_switch` | 0 / 56 s | 0 / 51 s | 51 s | PASS keine Laufzeitfehler |
| 62 | `tower_spiral` | 0 / 45 s | 0 / 41 s | 41 s | PASS keine Laufzeitfehler |
| 63 | `ui_screens` | 0 / 83 s | 0 / 62 s | 62 s | Screenshots: 01-welt.png bis 06-... (9 Screens) |
| 64 | `visual_assets_smoke` | 0 / 1 s | 0 / 0 s | 0 s | PASS: 7 PNG atlases, seal SVGs, mode selector, renderer paths and offline precache |
| 65 | `visual_switch` | 0 / 67 s | 0 / 65 s | 65 s | 27/27 Checks bestanden |
| 66 | `workshop_rig_validation` | 0 / 47 s | 0 / 57 s | 57 s | ERGEBNIS: alle gruen |
| 67 | `world099_regression` | 0 / 104 s | 0 / 111 s | 111 s | 26/26 checks passed |
| 68 | `regression_1` | 0 / 451 s | 0 / 456 s | 456 s | ERGEBNIS: 38 bestanden, 0 fehlgeschlagen |
| 69 | `regression_2` | 0 / 35 s | 0 / 37 s | 37 s | ERGEBNIS: 19 bestanden, 0 fehlgeschlagen |
| 70 | `regression_3` | 0 / 351 s | 0 / 415 s | 415 s | ERGEBNIS: 26 bestanden, 0 fehlgeschlagen |
| 71 | `regression_4` | 0 / 110 s | 0 / 137 s | 137 s | ERGEBNIS: 19 bestanden, 0 fehlgeschlagen |
| 72 | `regression_5` | 0 / 31 s | 0 / 34 s | 34 s | ERGEBNIS: 25 bestanden, 0 fehlgeschlagen |
| 73 | `regression_6` | 0 / 29 s | 0 / 31 s | 31 s | ERGEBNIS: 33 bestanden, 0 fehlgeschlagen |
| 74 | `regression_7` | 0 / 4 s | 0 / 4 s | 4 s | ERGEBNIS: 9 bestanden, 0 fehlgeschlagen |
| 75 | `regression_8` | 0 / 72 s | 0 / 84 s | 84 s | ERGEBNIS: 16 bestanden, 0 fehlgeschlagen |
| 76 | `regression_9` | 0 / 176 s | 0 / 188 s | 188 s | ERGEBNIS: 22 bestanden, 0 fehlgeschlagen |
| 77 | `regression_10` | 1 / 57 s | 0 / 63 s | 63 s | ERGEBNIS: 14 bestanden, 0 fehlgeschlagen |
| 78 | `verify_rig_glb` | 0 / 0 s | 0 / 0 s | 0 s | alle Pruefungen gruen |
| 79 | `make_region_layout` | 0 / 0 s | 0 / 0 s | 0 s | OK    js/layout-tide.js |
| 80 | `validate_data` | 0 / 24 s | 0 / 26 s | 26 s | ERGEBNIS: 0 Fehler |

### Fehlgeschlagene und wiederholte Tests

- **Basislauf:** `shop_ui_regression` (Timeout) und `regression_10` (Tag-Wert)
  rot; beide einzeln wiederholt (shop_ui 13/13; regression_10 nach erster
  Loader-Anpassung 13/14, nach Zustands-Warten 14/14).
- **Erster Abschlusslauf (abgebrochen):** `minimap_compass` 2 Timing-Checks rot
  (Karte mitten in der Drehung gelesen); nach Testkorrektur solo **28/28**.
  Dieser Lauf wurde nach 47 Laeufen beendet; ein zweiter Anlauf wurde nach 29
  gruenen Laeufen durch Runner-Restart unterbrochen; der dritte Anlauf lief
  vollstaendig (80/80).
- **Gezielte Nachtests nach dem Bautyp-Fix:** `boss_halls` 11/11,
  `boss_halls_3d` 108/108, `scale_interiors` 13/13,
  `room_tiles_regression` 10/10, `house_entry_regression` 12/12,
  `phase_09963` 15/15, `world099_regression` 26/26,
  `shop_ui_regression` 13/13, `tower_spiral` 10/10, `visual_switch` 27/27,
  `minimap_compass` 28/28, `regression.py 10` 14/14, `landmarks_runtime`
  10/10, `buildings_runtime` 1304/1304, `climb_runtime` 5/5,
  `platform_runtime` 5/5, `minimap_compass_runtime` 11/11,
  `debug_overlay_runtime` 6/6, `quest_unlock_runtime` 9/9.
- **Nicht durchgefuehrte Tests:** Kein automatisiertes Testskript wurde
  uebersprungen oder ausgelassen. Nicht durchgefuehrt wurden: echter
  iPhone-14-Pro-/Safari-Test, Live-Pages-Test der Version 0.99.64,
  Remote-CI/PR-Lauf (kein Schreibzugriff) und manuelle Bildanalyse der
  fehlenden Dateien `pictures(1).zip`/`IMG_6875.jpeg`/`IMG_6853`.

## Phase 2 – Offene technische Punkte

### Behobener Darstellungs-/Kollisionsfehler: Bautyp-Gebaeude

**Ursache:** Baukasten-Gebaeude (Landmarken und Boss-Hallen mit `btype`)
werden in 3D auf die sichtbare Modellflaeche skaliert
(`min((w-.5)/b.w, (h-.5)/b.d)` in `3d/js/world3d.js`). Innenraum,
Innenraum-Box, Moebelabbildung, 3D-Collider und Spielerkollision nutzten
vorher aber den vollen Welt-Grundriss `s.w × s.h`. Dadurch ragten
Innenraumwaende, Boeden und Collider ueber die sichtbare Aussenwand hinaus
und konnten im Boden oder neben dem Modell liegen; umgekehrt passten
Tuerbreite und Moebel nicht zur sichtbaren Flaeche.

**Aenderung (nur Verhalten der Bautyp-Gebaeude, keine UI-Aenderung):**

- `js/world.js`:
  - `bmodelRect(s)`: rechnet die sichtbare Modellflaeche
    (`x0/x1/y0/y1/w/d/k/doorW`) mit derselben Skalierung wie das Mesh.
  - `syncBModelDoor(s)`: setzt die Tuerbreite `d0/d1` aus dem Modell schon
    beim Weltaufbau; wird in `addLandmarks` und in beiden Boss-Hallen-Zweigen
    aufgerufen.
  - `roomInsideBox`: prueft im 3D-Modus bei `s.btype` die Modellflaeche.
  - `roomFootprint3D`: liefert fuer `s.btype` `bmodelRect`.
  - `structSolidAt`: nutzt bei `s.btype` im 3D-Modus die Modellflaeche,
    lokale Waende, Tuerkanal und abgebildete Moebel statt des vollen
    Grundrisses; ausserhalb der Modellflaeche blockiert das Gebaeude nicht
    unsichtbar weiter.
  - `roomBounds(s)` und `roomItemRect(s, it)`: Innenraum-/Moebel-Rechteck in
    Weltkoordinaten (im 2D-Modus unveraendert voller Grundriss).
- `js/shops.js`: `roomFree` nutzt `SW.World.roomBounds` und
  `SW.World.roomItemRect`, damit NPC-/Deko-Platzierung im 3D-Baukastenmodell
  nicht aus der sichtbaren Wand ragt.
- `3d/js/world3d.js`:
  - `registerColliders` nutzt `SW.World.modelRect3D(s)` fuer Zentrum und
    Halbmasse der 3D-Collider.
  - `buildInterior` nutzt das Modellrechteck fuer Zentrum, Boden-Sampling
    (`heightAt`), Raumbreite/-tiefe (`bw`/`bd`) und Moebel-Mapping; die
    sichtbare Geometrie bleibt unveraendert.
  - `roomFloorAt` prueft die Modellflaeche.
  - Variablenbereinigung: neu `roomW`/`roomD` statt Kollision mit `rw`/`rd`.

**Belege:** Browser-Audit: alle vermessenen B-Typ-Innenraeume liegen
vollstaendig innerhalb ihres Modellrechtecks (u. a. `chinese_block`,
`merchant_herb`, `temple`, `ruin_fort`). `boss_halls` **11/11** (Maße
11×9, 9×7, Endboss 13×11, Tuer, 0 Items), `boss_halls_3d` **108/108**,
`scale_interiors` gruen, `house_entry_regression` **12/12**,
`room_tiles_regression` **10/10**, `world099_regression` **26/26**,
`phase_09963` **15/15**.

### Stand der uebrigen Punkte (geprueft, keine weiteren Codeaenderungen)

| Punkt | Stand 0.99.64 | Belege |
| --- | --- | --- |
| 1. Hausdrehung | **Offen, nicht umgesetzt.** Haeuser stehen achsparallel; keine optische Drehung ohne korrekte Kollision. Eine echte Drehung braucht OBB-Kollision, gedrehte Innenraeume/Tueren/Moebel und neue Tests. | Code `js/world.js`; `phase_09963` 15/15 |
| 2. Gebaeude und Maßstab | Innenraeume der Bautyp-Gebaeude jetzt innerhalb der sichtbaren Aussenwaende; Tueren/Moebel/Collider passen zur Modellflaeche; keine UI-Aenderung. | Audit, `boss_halls`, `boss_halls_3d`, `scale_interiors`, `house_entry_regression`, `room_tiles_regression` |
| 3. Klettern und Sprungflaechen | Baumast/Fels als begehbare Sprungflaechen, Landung von oben, kein Klettern an kleinen Huegeln, Auto-Klettern nur an steilen Haengen mit Ausdauerkosten; keine unendlich hohen Waende durch den Bautyp-Fix. | `platform_runtime` 5/5, `climb_runtime` 5/5, Browser-Audit (Steilhang klettern/gesperrt, kleiner Huegel) |
| 4. Tuerme | Wendeltreppe 360 Grad mit Etagenring/Plattform, Auf- und Abstieg, Kollision mit Kern/Wand/Gelaender, keine begehbare Zwischenetage. | `tower_spiral` 10/10 |
| 5. NPCs und Doerfer | Strassenhaendler als echter NPC am Ereignisort; Dorfstellen organisch versetzt (Hinode 8, Bergdorf 4, Sakura-Stadt 12, Sunset 6, Amber 6), keine Ueberlappung; NPCs in Innenraeumen nutzen jetzt die Modellflaeche. | `merchant_event_runtime` 4/4, `phase_09963` 15/15, `validate_data` 0 Fehler, Audit |
| 6. Kampf | Alle fuenf Hauptbosse nutzen Rigs mit Idle/Attack/Hit/Death; Boss-HP nur Balken; Kampf-HUD mit derselben 10-Herzen-Reihe und Ausdauerring wie im Weltmodus; Browser-Audit prueft Layout. | `dungeon_boss_3d` 61/61, `combat_hud` 61/61, `dungeon_boss_fight` 238/238, `phase_09963` 15/15, Audit: 5/5 Bosse mit Attack/Hit/Death |
| 7. Quest- und Dungeon-System | Quest-Freischaltung und Altstand-Migration unveraendert; fuenf Dungeons inkl. `skybound_sanctum` vorhanden, startbar, mit Raeumen/Props/Boss, Daten mit Eingang/Raetsel/Boss/Schatz/Geheim; Speichern/Laden erhalten. | `quest_unlock_runtime` 9/9, `dungeons_runtime` 277/277, `dungeon_cloudsteppe` 26/26, `dungeon_world` 20/20, `dungeon_lifecycle` 26/26, Audit: 5/5 Dungeons |

## Phase 3 – 3D-Dungeon-Konzept

Der konkrete technische Umsetzungsplan steht als eigener Abschnitt
„3D-Dungeons – technischer Umsetzungsplan“ in `GAME_COMPLETION_ROADMAP.md`.
Er enthaelt: modulare Raeume/Korridore mit Anschlussbuchsen, mehrere Ebenen,
Treppen/Plattformen/Hoehenfunktionen, Tueren/Schluessel/Mechanismen,
Raetsel/Fallen, Gegner/Navigation/Bossraeume, Schatzkammern/Geheimraeume,
Speichern/Migration 2D↔3D, Kollision/Navigation, regionale Themen, Asset-
Wiederverwendung, Umsetzungsreihenfolge D0–D6 sowie Risiken. Die 2D-Dungeons
bleiben bis zur vollstaendigen Abloesung erhalten. In 0.99.64 ist kein
3D-Dungeon implementiert.

## Phase 4 – Screenshots und visuelle Pruefung

- `pictures(1).zip`, `IMG_6875.jpeg`, `IMG_6853`: **weiterhin fehlend**.
  Keine Bildanalyse, keine daraus abgeleitete Zuordnung von Problemen.
- Stattdessen codebasierte Suche nach wahrscheinlichen Darstellungsfehlern:
  Der Bautyp-Innenraum-Overhang (siehe Phase 2) wurde gefunden, behoben und
  vermessen. Weitere bekannte Restpunkte aus dem Code: 3D-Beute ist ein
  Overlay-Marker (kein 3D-Modell), die FPS-Box kann im geoeffneten
  3D-Einstellungsmenue Text ueberlagern (blockiert die Bedienung nicht),
  Haeuser sind achsparallel, 3D-Dungeons fehlen.
- Browser-Audit-Screenshots (Chromium, 852x393) wurden gesichtet:
  `01_pixel_world.png` (Pixel-Welt mit Herzen, gruenem Ausdauerring,
  Minimap mit Himmelsrichtungen, Koordinaten, FPS-Box, Dorf und NPCs),
  `02_menu_pixel.png` (Einstellungsmenue, Stil-Knoepfe, Backup-Bereich),
  `03_switch_lite_loader.png` (Ladeanzeige mit gesperrten Stil-Knoepfen),
  `04_lite_world.png` (Lite-Welt mit Figuren, HUD und sichtbarer
  Versionsanzeige `v0.99.64`), `05_switch_3d_loader.png` (3D-Ladeanzeige,
  gesperrte Stil- und Render-Knoepfe), `06_3d_world.png` (3D-Dorf mit
  Haeusern, Spieler, NPCs, Vegetation, HUD, Minimap `v0.99.64`).
  Beobachtungen: HUD-Elemente ueberlappen nicht; im Einstellungsmenue
  reicht der Inhalt bei 393 px Hoehe unten ueber den Rand und ist ueber
  `#menu-panel` (`overflow-y: auto`) scrollbar (kein Fehler, auf dem iPhone
  pruefen). In `06_3d_world.png` ist am Spielerfuss ein heller
  Partikel-/Staubfleck sichtbar (vermutlich Lauf-/Staubeffekt, nicht als
  Fehler gewertet; auf dem Geraet beobachten).
  Ablage der Screenshots: `/tmp/phase5_audit/` (nicht im Repo).

## Phase 5 – Browser- und Geraetepruefung

**Chromium headless 852x393 (Software-Rendering), kein iPhone/Safari.**
Zusaetzlich zu den 80 Suitelaeufen (alle 68 Testdateien + 3 Werkzeuge) lief
ein Ad-hoc-Browser-Audit (Skript ausserhalb des Repos, nicht committet):
**29/29 Pruefungen gruen**, keine JS-Fehler.

- Pixel-Modus startet; HUD sichtbar und im Bild; Menue-Tabs oeffnen;
  Bewegung/Kamera folgen; Sprung funktioniert.
- Lite-Wechsel zeigt Ladeanzeige und sperrt Knoepfe; endet in Lite; 2D-Welt
  rendert.
- 3D-Wechsel zeigt Ladeanzeige; endet in 3D mit genau einem Canvas,
  geladenen Rigs, Collidern und Dreiecken; Bewegung/Kamera folgen; Sprung;
  Kamera-Umschaltung per `V`.
- Auto-Klettern am Steilhang klappt mit Ausdauer und ist ohne Ausdauer
  gesperrt; ein kleiner Huegel loest kein Klettern aus.
- Haus betreten und verlassen im 3D-Innenraum; B-Typ-Innenraeume vollstaendig
  im Modell.
- Fuenf Hauptbosse gefunden, alle mit Rigs im 3D-Kampf, alle mit
  Attack/Hit/Death, Rig-Clips vollstaendig.
- Alle fuenf Dungeons in der begehbaren Welt startbar, mit Raeumen, Props und
  Boss; Daten mit Eingang, Raetsel, Boss, Schatz/Geheim.
- Spielstand ueberlebt Reload (Continue vorhanden) und laedt konsistent.

**Nicht geprueft:** echtes iPhone 14 Pro, Safari/iOS, echte Touch-Hardware,
Geraeteleistung, PWA-Installation auf dem Geraet. Chromium-Ergebnisse werden
hier ausdruecklich nicht als iPhone-Test ausgegeben; die offenen Punkte stehen
in `docs/IPHONE_TEST_CHECKLIST.md`.

## Phase 6 – Version, Doku, Graphify

- Version **0.99.64** in `js/config.js`; **96** `?v=0.99.64` in `index.html`;
  keine `0.99.63`-Versionsparameter mehr in `index.html`.
- `sw.js` liest den Cache-Namen `sw-app-<version>` aus `js/config.js` und
  loescht alte `sw-app-`-Caches; damit folgt der Cache automatisch 0.99.64.
- `.github/workflows/regression.yml`: `tools/validate_data.py` sowie
  Regression Teil 9 und Teil 10 ergaenzt (fehlten in der CI).
- Graphify mit `.venv/bin/graphify` (0.9.129) vollstaendig neu gebaut:
  **269 Code-Dateien, 2.397 Knoten, 4.929 Kanten, 170 Gruppen**, 97 %
  `EXTRACTED`, 3 % `INFERRED`; `graphify-out/graph.json`,
  `GRAPH_REPORT.md`, `GRAPH_TREE.html`, `graph.html` aktualisiert.
- `GAME_COMPLETION_ROADMAP.md`: Stand 0.99.64, Runde 23, neuer Abschnitt zum
  3D-Dungeon-Plan, Graphify-Zahl aktualisiert.
- `PROJECT_STATUS.md`: 0.99.64-Abschnitt oben, Stand/Version aktualisiert.
- `docs/IPHONE_TEST_CHECKLIST.md`: Titel/Stand 0.99.64, Live-Version,
  fuenf Dungeons inkl. Skybound Sanctum (veraltete Luecke entfernt),
  Nachtrag 0.99.64 mit klarer Trennung Chromium/iPhone.
- `docs/DUNGEON_WORLD.md`: veraltete Cloudsteppe-Luecke entfernt, fuenfter
  Dungeon in der Tabelle, HUD-Liste ohne entfernten Kompass, Nachtrag 0.99.64.
- `docs/PHASE_09963_STABILIZATION_REPORT.md`: dieser Bericht.

## Geaenderte Dateien (Code, Tests, CI, Doku, Karte)

- Code: `js/config.js`, `index.html`, `js/world.js`, `js/shops.js`,
  `3d/js/world3d.js`
- Tests: `tests/regression.py`, `tests/shop_ui_regression.py`,
  `tests/phase_09962.py`, `tests/minimap_compass.py`
- CI: `.github/workflows/regression.yml`
- Doku: `GAME_COMPLETION_ROADMAP.md`, `PROJECT_STATUS.md`,
  `docs/IPHONE_TEST_CHECKLIST.md`, `docs/DUNGEON_WORLD.md`,
  `docs/PHASE_09963_STABILIZATION_REPORT.md`
- Karte: `graphify-out/graph.json`, `graphify-out/GRAPH_REPORT.md`,
  `graphify-out/GRAPH_TREE.html`, `graphify-out/graph.html`

Nicht committet: lokale Testartefakte (`tests/screens/`), `.venv/`,
Graphify-Cache. Keine Aenderung an `data/` oder Assets; die Aenderungen aus
0.99.60–0.99.63 bleiben unberuehrt.

## Offene Probleme

1. Echte Hausdrehung fehlt (achsparallele Footprints; keine halbe Loesung).
2. 3D-Dungeons sind nur geplant, nicht implementiert; Dungeons bleiben
   2D-Canvas.
3. Bilddateien `pictures(1).zip`, `IMG_6875.jpeg`, `IMG_6853` fehlen:
   keine Bildanalyse, keine Pruefung von Teehaeusern/Laternen/Dungeon-Referenz.
4. Kein echtes iPhone/Safari; Chromium headless 852x393 (Software-Rendering)
   ist kein Geraetenachweis.
5. Kein Push/PR/Remote-CI (kein GitHub-Schreibzugriff); die Live-Seite zeigt
   0.99.64 erst nach Integration/Deployment.
6. Bekannte Restdarstellung: 3D-Beute als Overlay-Marker; FPS-Box kann im
   geoeffneten 3D-Einstellungsmenue Text ueberlagern.
7. Testumgebung: Software-Rendering ist langsam; zeitkritische Tests wurden
   auf Zustands-Warten umgestellt (ohne Erwartungen zu aendern).

## Phase 7 – Git und Abschluss

- Branch: `fix/09960-09961-minimap-compass-debug` (Basis `df08a2d`).
- Alle Aenderungen lokal auf diesem Branch committet; kein Commit auf `main`,
  kein Push, kein PR, keine Zusammenfuehrung. Ein PR kann erst mit
  GitHub-Schreibzugriff erstellt werden; die noetigen Schritte sind:
  Branch pushen, PR gegen `main` oeffnen, CI abwarten.

- Lokaler Commit auf `fix/09960-09961-minimap-compass-debug` mit allen
  Code-, Test-, CI-, Doku- und Graphify-Aenderungen (Basis `df08a2d`).
  Kein Commit auf `main`, kein Push, kein PR, keine Zusammenfuehrung.
  Naechster Schritt fuer eine Integration: Branch pushen, PR gegen `main`
  oeffnen, CI abwarten und erst dann zusammenfuehren.

## Abschlusskriterien

1. **Alle Tests erneut gemeinsam gelaufen:** ja, alle 68 Testdateien und 3
   Werkzeuge = 80 ausfuehrbare Laeufe (vollstaendige Suite; siehe Zaehlinfo
   oben). Kein Test uebersprungen.
2. **Fehler behoben oder dokumentiert:** `regression_10`, `shop_ui_regression`
   und `minimap_compass` im Test robust gemacht; Bautyp-Innenraeume in
   `js/world.js`/`js/shops.js`/`3d/js/world3d.js` korrigiert. Offene Punkte
   (Hausdrehung, 3D-Dungeons, Bilddateien, iPhone, Push/PR) sind konkret
   dokumentiert.
3. **Abschliessender vollstaendiger Lauf gruen:** ja, 80/80 (0 rot) im Lauf
   vom 16.12.2026 21:51:58–23:00:46 UTC nach den letzten Code- und
   Testaenderungen.
4. **Keine Funktionalitaet aus 0.99.63 verloren:** alle bisherigen Tests
   gruen, zusaetzlich Phase-2-Fix und Audit 29/29; UI nicht umgestaltet.
5. **Doku und Graphify aktuell:** Version 0.99.64, `?v=` 96/96, Cache folgt
   `js/config.js`, CI ergaenzt, Graphify 269 Dateien / 2.397 Knoten /
   4.929 Kanten / 170 Gruppen, Roadmap/Status/Checkliste/Dungeon-Doku und
   dieser Bericht aktualisiert.
6. **Vollstaendiger Abschlussbericht:** liegt vor (diese Datei).
