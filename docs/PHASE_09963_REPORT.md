# 0.99.63 – Fortsetzung ab 0.99.62

Stand: 16.12.2026. Basis: Branch `fix/09960-09961-minimap-compass-debug`, Commit
`b47d02e` (0.99.62). Die Funktionen aus 0.99.60–0.99.62 (Minimap/Kompass ohne
Hintergrund, Debug-Box, Auto-Klettern, Quest-Freischaltung, Strassenhaendler,
Boss-HP nur Balken, Grafikwechsel-Sperre) wurden nicht ueberschrieben, sondern
geprueft und erweitert. UI-Redesign blieb gesperrt.

## Material und Grenzen

- `pictures(1).zip` (35 Screenshots), `IMG_6875.jpeg` und `IMG_6853` liegen im
  Chat und im Arbeitsordner nicht vor. Es gab keine Bildanalyse; Teehaeuser/Laternen
  und die Dungeon-Referenz konnten nicht geprueft werden.
- Kein GitHub-Schreibzugriff: kein Push, kein PR, kein Remote-CI-Lauf. Alle
  Aenderungen sind lokal auf dem bestehenden Branch.
- Kein echtes iPhone/Safari. Alle Browserpruefungen liefen in Chromium headless
  852x393 (Software-Rendering); das ist kein Geraetetest.
- Dungeons bleiben 2D-Canvas mit isometrischer Architektur; ein echtes
  3D-Dungeon-Mesh und frei drehbare Haeuser wurden nicht gebaut.

## Umgesetzt in 0.99.63

### Phase 5/6 – Cloudsteppe-Dungeon und Architektur
- `data/dungeons.json`: fuenfter Dungeon `skybound_sanctum` (Cloudsteppe, Region 23),
  sechs Raeume: `Cloud Gate` (Eingang), Plattenraetsel, zwei Kampfraeume,
  kombiniertes Zeit-/Spiegelraetsel, Geheimraum, Bossraum `Throne of Clouds`
  (Boss `mist_guardian`) mit Ausgang. `data/bundle.js` neu gebaut (17 Dateien).
- `js/dungeon-world.js`: regionales Thema `Cloudsteppe` (Wolkenband, Windspiele,
  helle Steinplattformen, Saeulen, Feuerbecken); grosse Raeume erhalten
  Saeulenreihen und Feuerbecken, Schatz-/Geheim-/Bossraeume Plateaus. Bestehende
  Themen bleiben erhalten.
- Ursache der fehlenden Identitaet: `themes` kannte nur vier Regionen, und
  `buildProps` erzeugte nur funktionale Props. Jetzt erweitert um regionale Deko
  und Architektur, ohne Kollisionswege zu blockieren.
- Lite/Pixel nutzen weiter dieselbe Dungeon-Logik (`js/dungeon-world.js`,
  `js/dungeons.js`, `js/dungeon-run.js`); `dungeon_world.py` prueft beide Modi.

### Phase 2/8 – Organische Doerfer
- `js/world.js`: feste, unregelmaessige Offsets und Groessen statt gleicher
  Reihen fuer Hinode (8 Haeuser), Bergdorf (4), Sakura-Stadt (12 in versetzten
  Reihen), Sunsetvillage (6), Ambervillage (6). Anzahl bleibt fuer NPC-Wohnsitze
  gleich; keine Ueberlappung. Echte Drehung der Haeuser ist nicht umgesetzt
  (Footprints achsparallel).
- Bestehende Innenraum-/Tuerpruefungen (`house_entry_regression.py`,
  `room_tiles_regression.py`, `scale_interiors.py`, `world099_regression.py`)
  blieben gruen.

### Phase 3 – Sprungflaechen
- `js/config.js`: zentrale `SW.SCALE.platforms` (Ast 2,15; Fels 1,0; Radius 0,62).
- `js/player.js`: `platformTop`/`onPlatformSurface`; Landung von oben auf Ast/Fels,
  Stehen, seitliches Herunterfallen; Stamm/Fels blockieren am Boden weiter;
  `ground3D` nimmt das Maximum aus Gelaende und Plattform, am Hang unter dem Ast
  bleibt das Gelaende massgeblich. Auto-Klettern aus 0.99.62 bleibt unveraendert.
- `tests/platform_runtime.js`: 5/5 (Stamm blockiert, Ast landen/stehen,
  wegfallen, Fels landen/stehen, Hang+Gelaende).

### Phase 8/9 – Boss-Rigs und Animationen
- `3d/js/rig3d.js`: `figure(kind, opt)` akzeptiert `opt.scale`.
- `3d/js/scene.js`: `bossRigSpec` bildet alle Bosse auf vorhandene Rigs ab:
  Oni auf `oni`, Bandit Chief/Monk auf `bandit`, Ruin Warden/Mist Guardian auf
  `bandit` mit Skalierung aus `SW.SCALE.enemies`; Zustaende Idle, Walk/Run,
  Drehen, Attack, Heavy, Hit, Knockback, Block, Phase, Death werden gemappt.
  Prozeduraler Fallback nur noch bei fehlendem Rig. Die vier Pilot-GLB bleiben
  unveraendert (Tests erwarten genau vier).
- `js/arena3d.js`: `A.view` liefert `boss.heavy`.
- `tests/dungeon_boss_3d.py`: Waechter-Erwartung von prozeduralem Fallback auf
  wiederverwendeten Rig umgestellt (Anforderung Phase 8); restliche 3D-Pruefungen
  unveraendert.

### Phase 9 – Kampf-HUD
- `js/combat-hud.js`: Spielerpanel zeichnet dieselbe 10-Herzen-Reihe (voll/halb/leer)
  wie das Welt-HUD und einen Ausdauerring; Panelhoehe `fs * 8.2`, Texte HP/Ausdauer
  und Bossbalken bleiben. Kein neues Menue, keine Neugestaltung.
- `tests/combat_hud.py` 61/61; `phase_09963.py` prueft Herz-/Ringbogen und Layout.

### Phase 11 – Weitere Ursachen
- `js/dungeon-run.js`: Eingangshinweis-Sperre (1,5 s nach Verlassen) lief ueber
  Frame-`dt` und dauerte bei niedriger Bildrate (Software-Rendering) real mehrere
  Sekunden; `tests/dungeon_boss_fight.py` scheiterte daran (236/238). Jetzt echte
  Zeit (`performance.now()`), weiterhin 1,5 s; Test danach 238/238.
- Version 0.99.63 in `js/config.js`, `?v=0.99.63` an allen 96 Stellen in
  `index.html`; `sw.js` liest den Cache-Namen aus `js/config.js`.
- `tests/phase_09962.py`: Versionspruefung auf 0.99.63 aktualisiert.
- Testzahlen an fuenften Dungeon angepasst: `dungeons_runtime.js` 5,
  `dungeon_boss_runtime.js` 5, `dataload_namespaces.js` 5, `dungeon_boss_fight.py`
  `st['list'] == 5`.

## Geaenderte Dateien

Code/Daten: `js/config.js`, `js/player.js`, `js/world.js`, `js/combat-hud.js`,
`js/dungeon-world.js`, `js/dungeon-run.js`, `js/arena3d.js`, `3d/js/rig3d.js`,
`3d/js/scene.js`, `data/dungeons.json`, `data/bundle.js`, `index.html`.

Tests: `.github/workflows/regression.yml`, `tests/platform_runtime.js` (neu),
`tests/dungeon_cloudsteppe.js` (neu), `tests/phase_09963.py` (neu),
`tests/dungeons_runtime.js`, `tests/dungeon_boss_runtime.js`,
`tests/dataload_namespaces.js`, `tests/dungeon_boss_fight.py`,
`tests/dungeon_boss_3d.py`, `tests/phase_09962.py`.

Doku: `PROJECT_STATUS.md`, `GAME_COMPLETION_ROADMAP.md`,
`docs/IPHONE_TEST_CHECKLIST.md`, `docs/SCALE_GUIDE.md`, `docs/DUNGEON_WORLD.md`,
`docs/COMBAT_HUD.md`, `docs/PHASE_09963_REPORT.md`, Graphify-Karte.

## Tests und Ergebnisse

Vollstaendige lokale Suite in Chromium headless 852x393 (Software-Rendering):
**81 von 81 Testskripten gruen, 0 dauerhaft fehlgeschlagen, 0 uebersprungen.**
20 Node-Skripte, 48 Python-Tests, `tests/regression.py` Teile 1–10 und 3 Tools
(`verify_rig_glb.py`, `make_region_layout.py --check`, `validate_data.py`).
`node --check` fuer alle geaenderten JS-Dateien, `py_compile tests/*.py tools/*.py`
und `build_data_bundle.py` (Bundle aktuell) liefen ohne Fehler.

Erster Durchlauf: 73 Skripte sofort gruen, 8 rot. Ursachen und Nachtests:
- `phase_09962`: erwartete alte Version 0.99.62 (Test auf 0.99.63 aktualisiert) -> **14/14**.
- `dungeon_boss_3d`: erwartete prozeduralen Waechter-Fallback; Test auf neuen
  wiederverwendeten Rig umgestellt (Warten auf `bossKind=warden`) -> **61/61**.
- `minimap_compass`: 2 timingabhaengige Fehlschlaege (Karte noch nicht voll
  gedreht), im Nachlauf ohne Codeaenderung **28/28**.
- `device_metrics`: Download-Timeout im langsamen Software-Rendering -> Nachlauf gruen.
- `dialog_regression`: `goto`-Timeout `networkidle` -> Nachlauf gruen (4/4).
- `loot_rewards`: Klick von Boot-Overlay verdeckt (Timeout) -> Nachlauf **26/26**.
- `pickup_regression`: `goto`-Timeout `networkidle` -> Nachlauf gruen.
- `regression_9`: (a) Palisadenmodell war 1,28 hoch, Test verlangt >1,5 ->
  `3d/js/models.js` auf 1,58 (Variante 2: 1,64) und Collider in `3d/js/world3d.js`
  auf 1,62 angehoben; (b) Jahreszeit-Test stand nach vorherigem Test am Berg ohne
  Daecher, zaehlte aber ein `near`-Objekt -> Test setzt fuer die Schneehauben-Messung
  den Spieler ins Dorf und stellt die Position danach wieder her -> **22/22**.
- Unterwegs zusaetzlich: `dungeon_boss_fight` 236/238 (Eingangshinweis-Sperre
  bildratenabhaengig) -> echte Zeit in `js/dungeon-run.js` -> **238/238**.

Zusaetzlich nach den Fixes erneut gruen: `world099_regression` **26/26**,
`buildings_runtime` **1304/1304**. Ein zweiter kompletter Durchlauf aller 81
Skripte wurde nicht mehr gestartet; nach jeder Korrektur liefen die betroffenen
Tests erneut. Timing-Fehler im ersten Lauf sind Umgebungsfolgen des langsamen
Software-Renderers, kein iPhone-Nachweis.

Weitere wichtige Ergebnisse: `dungeon_lifecycle` 26/26, `dungeon_world` 20/20,
`combat_hud` 61/61, `phase_09963` 15/15, `tower_spiral` 10/10,
`scale_interiors` 13/13, `house_entry_regression` 12/12,
`room_tiles_regression` 10/10, `visual_switch` 27/27, `boss_halls` 11/11,
`boss_halls_3d` 108/108, `camera_modes` 13/13, `rig_world` 13/13,
`rig_visual` 23/23, `rig_game_validation` 26/26, `gameplay_e2e` 11/11,
`verify_rig_glb` 94/94, `dungeons_runtime` 277/277, `dungeon_boss_runtime` 226/226,
`dataload_namespaces` 120/120, `platform_runtime` 5/5, `dungeon_cloudsteppe` 26/26,
`climb_runtime` 5/5, `quest_unlock_runtime` 9/9, `merchant_event_runtime` 4/4,
`debug_overlay_runtime` 6/6, `validate_data` 0 Fehler.
Regression Teile: 1 38/38, 2 19/19, 3 26/26, 4 19/19, 5 25/25, 6 33/33, 7 9/9,
8 16/16, 9 22/22, 10 14/14.

## Offene Punkte

- Echte 3D-Dungeon-Architektur (bisher 2D-Canvas mit Saeulen/Plateaus/Deko).
- Echte Drehung der Dorfgebaeude (Footprints achsparallel).
- Bilddateien `pictures(1).zip`, `IMG_6875.jpeg`, `IMG_6853` fehlen: keine
  Screenshot-Auswertung, keine Pruefung von Teehaeusern/Laternen/Referenz.
- Getrennte Lite/Pixel-Geraetetests, echtes iPhone/Safari.
- Kein Push/PR/Remote-CI (kein GitHub-Schreibzugriff).

## Version, Branch, Graphify

- Version **0.99.63** in `js/config.js`, `?v=0.99.63` in `index.html`, Cache-Name
  in `sw.js` folgt aus `js/config.js`.
- Branch `fix/09960-09961-minimap-compass-debug`, Basis `b47d02e`; alles lokal
  auf diesem Branch, kein `main`-Commit, kein Push, kein PR.
- Graphify neu gebaut: 2.391 Knoten, 4.911 Kanten, 166 Gruppen (97 % extrahiert).
- iPhone: nur Chromium headless, kein Geraetetest; Checkliste ergaenzt.
