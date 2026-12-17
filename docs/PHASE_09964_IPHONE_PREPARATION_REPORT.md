# 0.99.64 – iPhone-Testvorbereitung und PR-Bereitstellung (17.12.2026)

Stand: 17.12.2026. Basis: Version **0.99.64** auf Branch
`fix/09960-09961-minimap-compass-debug` (lokaler Ausgangs-Commit `015df30`,
Basis `df08a2d` = 0.99.63; `main` = `879b1d6`, Endstand 0.99.59).
Kein Commit auf `main`, kein Merge, keine UI-Neugestaltung, keine
3D-Dungeon-Implementierung.

## 1. Ausgangszustand (Phase 1)

- Branch: `fix/09960-09961-minimap-compass-debug`.
- Commit `015df30` war der aktuelle HEAD; Arbeitsbaum sauber, keine
  uncommitteten oder untracked Aenderungen.
- Vergleich mit `origin/main` (`879b1d6`): 4 Commits voraus, 0 dahinter;
  keine fremden Commits, nichts aus `main` fehlt.
- Version 0.99.64 in `js/config.js`, 96-mal `?v=0.99.64` in `index.html`;
  `tests/phase_09962.py` erwartet 0.99.64.
- `main` und `origin/main` unveraendert bei
  `879b1d62a8b55f367eb1e221561eb774dcbea25e`.
- Inhalt 0.99.64 vollstaendig vorhanden: Bautyp-Fix
  (`js/world.js`, `js/shops.js`, `3d/js/world3d.js`), Testfixes
  (`tests/regression.py`, `tests/shop_ui_regression.py`,
  `tests/phase_09962.py`, `tests/minimap_compass.py`), CI-Ergaenzungen,
  Graphify, Doku und alle Aenderungen 0.99.60–0.99.63.
- `PROJECT_STATUS.md`, `GAME_COMPLETION_ROADMAP.md` und
  `docs/PHASE_09963_STABILIZATION_REPORT.md` geprueft; sie beschrieben den
  lokalen Stand 0.99.64 mit 80/80 gruenen Testlaeufen.
- Kein Git-HTTPS-Passwort und kein `gh` in der Umgebung (`git push --dry-run`
  scheitert an fehlenden Zugangsdaten). Die verbundene GitHub-App
  (`github_bingo-herero`, Konto `gegggo`) hat Schreibrechte auf das Repo
  (`push`, `admin`).

## 2. GitHub Pages und Testbereitstellung (Phase 2)

### Bestandsaufnahme

- Die Produktionsseite https://gegggo.github.io/samurai-game/ wird aus dem
  Branch `main` (Root) veroeffentlicht; `.nojekyll` haelt Jekyll heraus.
  Das ist im Projekt so dokumentiert (`README.md`, `PROJECT_STATUS.md`);
  es gibt keinen GitHub-Pages-Deployment-Workflow in `.github/workflows/`.
- Die Live-Seite lieferte vor und nach dieser Arbeit
  `version: '0.99.59'` (HTTP 200). Sie wurde **nicht** ueberschrieben.
- `sw.js` nimmt den Cache-Namen `sw-app-<version>` aus `js/config.js` und
  loescht alte `sw-app-`-Caches; alle Skripte in `index.html` nutzen
  relative Pfade ohne fuehrendes `/`. Das Spiel ist damit unter jedem
  Unterpfad und unter einer eigenen Domain lauffaehig.
- GitHub Pages kann ohne Aenderung der Pages-Quelle auf `main` keinen
  zweiten Branch ausliefern. Eine Aenderung der Pages-Konfiguration oder
  ein Push auf `main` waere noetig, um 0.99.64 unter der Produktions-URL
  zu zeigen; beides ist laut Auftrag unzulaessig. Deshalb wurde die
  Produktionskonfiguration nicht angefasst.

### Getrennte Preview (gewaehlte Loesung)

- Eigene Freebuff-Sites-Instanz **„Samurai Wanderer Preview 0.99.64“**
  (Site-ID `6b1e2d4a-7c3f-4a58-9e21-3c5d7f8a9b10`, ausserhalb des Repos in
  `samurai-preview-site-id.txt` im Chat-Arbeitsordner vermerkt).
- Verwendete **Test-URL:** https://samurai-wanderer-preview-0-99-64-niotn8-preview.freebuff.site/
- Nur die **Preview-Umgebung** der Site ist veroeffentlicht; die
  Produktionsumgebung derselben Site bleibt unveroeffentlicht. Die Seite
  ist oeffentlich per HTTPS erreichbar (kein Login), wie fuer ein iPhone
  ohne Zusatz-Account noetig.
- Inhalt der Preview: nur die zum Spielen noetigen Dateien aus 0.99.64
  (`index.html`, `css/`, `js/`, `3d/`, `data/`, `assets/`, `vendor/`,
  `editor/` fuer den GLTFLoader, `manifest.webmanifest`, `sw.js`). Keine
  Tests, keine Doku, keine Git-Daten.
- Eigene Domain = eigener Origin: eigener Service Worker, eigener Cache und
  eigener `localStorage`. Keine Vermischung mit der Produktionsseite
  (`gegggo.github.io`), umgekehrt ebenso. Relative Pfade funktionieren;
  `sw.js` liegt im Root der Preview.
- Hinweis: `sw.js` arbeitet netz-zuerst; bei alten Resten im Safari-Cache
  hilft ein privates Tab oder das Loeschen der Websitedaten fuer
  `*.freebuff.site`. Die Preview ist oeffentlich und voruebergehend; sie
  kann in der Freebuff-Sites-Verwaltung jederzeit unveroeffentlicht werden.
- Das Prinzip „Freebuff-Sites-Preview“ ist kein GitHub-Pages-Ersatz fuer
  die Produktion. Nach erfolgreichem iPhone-Test und Freigabe entscheidet
  der Merge von PR #89 auf `main`, wann die Produktionsseite 0.99.64 zeigt.

### Verifikation der Preview

- HTTP-Abruf 17.12.2026: `/` = 200, `/js/config.js` liefert
  `version: '0.99.64'`, `/css/main.css`, `/data/bundle.js`, `/sw.js`,
  `/3d/loader.js`, `/3d/vendor/three.min.js`,
  `/editor/vendor/addons/loaders/GLTFLoader.js` und
  `/3d/assets/models/pilot_player.glb` = 200. `/index.html` leitet mit 307
  auf `/` weiter (normal; relativer Pfad bleibt korrekt).
- Browser-Smoke-Test ueber den Cloud-Browser (Chromium, **kein iPhone**):
  Titel „Samurai Wanderer“, `SW.version` = `0.99.64`, Titelbildschirm mit
  New game/Load save/Backup/Sprache, Ladebildschirm beendet, Service
  Worker aktiv, 101 Skripte geladen, `window.__e` leer, keine
  Konsolenfehler, keine roten Netzwerkfehler.
- Kein echtes iPhone/Safari getestet; der Cloud-Browser ist kein
  Geraetenachweis.

## 3. Aenderungen in diesem Schritt

- **Kein Spielcode, keine Daten, keine Assets geaendert.** Einzige
  Codeanpassung ist der CI-Testfix in `tests/rig_game_validation.py`
  (Ursache und Details in Abschnitt 6): Der Sprint-Test laeuft jetzt an
  einem Ort ausserhalb von Gegnernaehe und wartet auf den
  Animationszustand statt auf feste Wartezeiten; die Erwartungen an Clip
  und Tempo bleiben unveraendert, kein Test wurde entfernt oder
  abgeschwaecht. Fuer den unveraenderten Spielcode gilt die vollstaendige
  lokale Regression vom 16.12.2026 (80/80 Laeufe gruen) weiter; der
  betroffene Test war am 17.12.2026 lokal erneut gruen.
- `graphify-out/`: Karte nach dem Testfix mit Graphify 0.9.129 neu gebaut
  (`tools/graphify_update.sh`; 2399 Knoten, 4931 Kanten, 168 Gruppen),
  damit die Graphify-Pruefung in CI nicht an einer veralteten Karte
  scheitert.
- `docs/IPHONE_TEST_CHECKLIST.md`: fuer iPhone 14 Pro mit Safari und
  iOS 18.6.2 neu gegliedert; Testadresse und Trennung zur Produktion,
  Vorbereitung, Start/Grafik, Steuerung/Kamera, Welt/Gebaeude
  (inkl. Sprungflaechen, Treppen, NPCs, Doerfer), Kampf/HUD, alle fuenf
  Dungeons mit klarem Hinweis **2D-Canvas**, Spielstand/Dauerlauf,
  Ergebnistabelle und Trennung geprueft/offen.
- `PROJECT_STATUS.md`: Stand 17.12.2026, Preview-URL, Abschnitt
  „iPhone-Testvorbereitung, getrennte Preview und PR“.
- `GAME_COMPLETION_ROADMAP.md`: Stand 17.12.2026, Runde 24.
- `docs/PHASE_09964_IPHONE_PREPARATION_REPORT.md`: dieser Bericht.
- GitHub: Feature-Branch veroeffentlicht, Draft-PR #89 gegen `main`
  geoeffnet; `main` unveraendert. Details in Abschnitt 5.

## 4. Phase 5 – Ergebnisuebersicht (automatisiert / Chromium / iPhone)

Die Spalte „Ergebnis“ nennt die Testart ausdruecklich. **Es gibt kein
echtes iPhone-Safari-Ergebnis**; diese Spalte ist durchgehend offen.
Prioritaet bezieht sich auf den offenen Geraetetest bzw. technische
Grenzen, nicht auf einen bekannten Absturz.

| Bereich | Ergebnis | Fehlerbeschreibung | Prioritaet |
| --- | --- | --- | --- |
| Start und Grafik | **Automatisiert:** `visual_switch` 27/27, `phase_09963` 15/15, `phase_09962` 14/14, weitere Node/Python-Tests gruen (Gesamtlauf 80/80). **Chromium headless 852x393:** Audit 29/29 (Pixel/Lite/3D-Wechsel mit Ladeanzeige und Knopfsperre); Preview-Smoke 17.12.2026 gruen (0.99.64, Titel, Service Worker, keine Konsolenfehler). **Echtes iPhone Safari:** offen, nicht getestet. | Kein bekannter Fehler in der Preview. Auf dem iPhone sind Ladeanzeige, Doppel-Ausloesung und Layout (Dynamic Island/Safe Area) noch zu pruefen. | Mittel (Geraetetest offen) |
| Steuerung und Kamera | **Automatisiert:** `minimap_compass_runtime.js` 11/11, `minimap_compass.py` 28/28, `camera_modes.py`, `climb_runtime.js` 5/5, `debug_overlay_runtime.js` 6/6. **Chromium headless:** Bewegung/Kamera, Minimap-Drehung, Himmelsrichtungen, Koordinaten im Audit 29/29. **Echtes iPhone Safari:** offen (Joystick, Rueckwaertsbewegung, Touch-Praezision nicht am Geraet geprueft). | Kein bekannter Logikfehler; echte Touch-Hardware und Safari-Eingaben ungeprueft. | Mittel (Geraetetest offen) |
| Welt und Gebaeude | **Automatisiert:** `scale_interiors` 13/13, `house_entry_regression` 12/12, `room_tiles_regression` 10/10, `boss_halls` 11/11, `boss_halls_3d` 108/108, `tower_spiral` 10/10, `platform_runtime.js` 5/5, `phase_09963` 15/15. **Chromium headless:** Gebaeude betreten/verlassen, B-Typ-Innenraeume im Modell, Sprung, Klettern im Audit 29/29. **Echtes iPhone Safari:** offen. | Kein bekannter Fehler; bekannte Grenze: echte Hausdrehung fehlt (Haeuser achsparallel). Darstellung und Kollisionen auf dem iPhone ungeprueft. | Mittel (Geraetetest offen); Hausdrehung separat offen |
| Kampf und HUD | **Automatisiert:** `combat_hud.py` 61/61, `dungeon_boss_fight.py` 238/238, `dungeon_boss_runtime.js` 226/226, `dungeon_boss_3d.py` 61/61, `rig_*` gruen. **Chromium headless:** fuenf Hauptbosse mit Attack/Hit/Death, Boss-HP nur Balken, Herzreihe/Ausdauerring im Audit 29/29. **Echtes iPhone Safari:** offen. | Kein bekannter Fehler. Bekannter Rest: FPS-Box kann im geoeffneten 3D-Einstellungsmenue Text ueberlagern; 3D-Beute ist Overlay-Marker. | Mittel (Geraetetest offen); Restdarstellung niedrig |
| Dungeons | **Automatisiert:** `dungeon_world.py` 20/20, `dungeon_lifecycle.py` 26/26, `dungeon_cloudsteppe.js` 26/26, `phase_09963` 15/15, `dungeons_runtime.js` 277/277, `dungeon_boss_fight.py` 238/238. **Chromium headless:** fuenf Dungeons mit Raeumen/Props/Boss und Daten im Audit 29/29. **Echtes iPhone Safari:** offen. | Kein bekannter Fehler. **Wichtig:** Dungeons sind weiterhin 2D-Canvas, keine 3D-Dungeons; 3D-Dungeons sind nur geplant. | Mittel (Geraetetest offen) |
| Speichern und Laden | **Automatisiert:** `gameplay_e2e.py` 11/11, `polish_runtime.js` 20/20 (Migration v1–v3/v4), `regression.py` Teile 1/3/6, `dungeon_lifecycle.py` (Neuladen im Dungeon). **Chromium headless:** Speichern/Reload im Audit 29/29. **Echtes iPhone Safari:** offen (inkl. Export/Import und alte Staende auf dem Geraet). | Kein bekannter Fehler; Safari-Neuladungen, Speicherlimits und PWA-Verhalten auf iOS 18.6.2 ungeprueft. | Mittel (Geraetetest offen) |
| Stabilitaet | **Automatisiert:** lokale Gesamtsuite 16.12.2026 **80/80 Laeufe gruen**, 0 rot, 0 uebersprungen, alle 68 Testdateien (20 Node, 48 Python inkl. `regression.py` in 10 Teilen) + 3 Werkzeuge; Summe 4127 s. **CI nach Testfix:** vollstaendiger Push-Lauf `50016965727` (Commit `9043f74`) **success** in ca. 52 Minuten (alle Schritte inkl. 10 Regressionsteilen; `rig_game_validation.py` gruen); lokaler Sprint-Test-Fix erneut gruen. **Chromium headless:** Audit 29/29 ohne JS-Fehler. **Echtes iPhone Safari:** offen; laengere Sitzung (>= 10 min), Speicher und Performance auf dem Geraet nicht gemessen. | Kein bekannter Fehler. Geraeteleistung, RAM und Safari-Neuladungen bei laengerer Sitzung sind nicht nachgewiesen. | Mittel (Geraetetest offen) |

## 5. Git- und PR-Status

- **Lokaler Branch:** `fix/09960-09961-minimap-compass-debug`; Commits
  `4619897` (Doku iPhone-Vorbereitung), `78b282e` (CI-Testfix und
  Statusdoku), `6de1c74` (Graphify-Karte neu), danach der Doku-Commit mit
  diesem Bericht (Basis 0.99.64 `015df30`).
- **Remote-Branch:** veroeffentlicht als
  `fix/09960-09961-minimap-compass-debug` auf
  `origin` (https://github.com/gegggo/samurai-game). Stand vor diesem
  Bericht: `9043f74` (Testfix `7158b37`, temporaerer Sync-Commit
  `5fac325`, Entfernen des temporaeren Sync-Workflows `9043f74`); alle
  temporaeren Diagnose- und Sync-Workflows sind entfernt. Der finale
  Remote-Stand mit diesem Bericht und der neuen Graphify-Karte wird ueber
  die GitHub-App eingespielt und entspricht inhaltlich dem lokalen Stand;
  die Commit-Hashes auf GitHub unterscheiden sich von den lokalen Hashes,
  weil die GitHub-App eigene Commits erzeugt.
- **Veroeffentlichungsweg (Annahme/Transparenz):** In der Umgebung gibt es
  kein Git-HTTPS-Passwort; `git push` ist ohne Zugangsdaten nicht moeglich.
  Die verbundene GitHub-App hat Schreibrecht. Der Branch wurde deshalb
  ueber die GitHub-App angelegt; temporaere GitHub-Actions-Laeufe haben den
  geprueften Dateistand aus dem Chat-Arbeitsordner in den Branch uebernommen
  und sich nicht selbst aendern koennende Workflow-Dateien wurden ueber die
  App entfernt. `regression.yml` wurde ueber die GitHub-App aktualisiert.
- **Pull Request:** **#89** (Draft) gegen `main`:
  https://github.com/gegggo/samurai-game/pull/89
  Titel: „Samurai Wanderer 0.99.64: iPhone-Testvorbereitung, Stabilisierung
  und getrennte Preview“. Enthaelt 0.99.60–0.99.64, den CI-Testfix, diesen
  Bericht und die aktualisierte Graphify-Karte; nicht gemergt, kein
  Auto-Merge. Draft, weil der echte iPhone-Test und die Freigabe fehlen.
- **`main`:** unveraendert
  `879b1d62a8b55f367eb1e221561eb774dcbea25e`; kein Commit auf `main`.
- **Produktionsseite:** https://gegggo.github.io/samurai-game/ liefert
  weiterhin 0.99.59.

## 6. CI-Ergebnisse

- Der PR loest bei jedem Push die Workflows „Regression Tests“ und
  „Graphify Map“ aus. Regression laeuft auf `ubuntu-latest` (ein Job mit
  allen Node-, Python- und Chromium-Schritten); Graphify prueft, ob
  `graphify-out/` zur Arbeitskopie passt.

### Erster Lauf (Commit `685c364`): rot wegen falscher Testannahme

- Regression Tests, Pull-Request-Lauf `50009511909`: **failure** am
  Schritt „Verify rig game states and multi-figure performance“
  (`tests/rig_game_validation.py`, Job `154155264798`); alle anderen
  Schritte dieses Laufs waren gruen.
- Regression Tests, Push-Lauf `50009451731`: **failure** im selben
  Schritt.
- Graphify Map, Pull-Request-Lauf `50009511951`: **success**.
- Fehlerstelle aus dem Job-Log (per temporaerem Diagnose-Workflow
  ausgelesen und danach entfernt):
  `FAIL Spieler Run beim Sprinten {'rig': True, 'clip': 'Walk', 'rate': 0.64, 'visible': True, 'x': 884.5}`,
  `ERGEBNIS: FAIL 1: Spieler Run beim Sprinten`.
- Ursache, lokal mit Playwright/Chromium reproduziert: Der Test drueckte
  am Startpunkt `w` und danach `Shift`. Ein Ronin steht bei
  (879.5, 1168.5), der Startpunkt bei (884.5, 1175.5). Beim Laufen nach
  Norden kommt der Spieler in die Aggro-Reichweite (5.5 Kacheln),
  `SW.WCombat.active` wird wahr. `js/player.js` sperrt Sprint im
  Weltkampf absichtlich (`!SW.WCombat.active`), daher blieb der Clip
  `Walk`. Zusaetzlich wartete der Test nur feste 650 ms. Das ist kein
  Fehler im Spielcode, sondern eine falsche Testvoraussetzung.
- Fix in `tests/rig_game_validation.py` (keine Aenderung an `js/`):
  1. Der Sprint-/Lauf-Test springt vorher an einen freien Ort mit
     mindestens 12 Kacheln Abstand zu allen Gegnern und Trainingspuppen
     und prueft das (`Sprint-Testort ausserhalb von Gegnernaehe`).
  2. `wait_clip(...)` wartet bis 4 s auf den Animationszustand statt auf
     feste 650/700/900 ms; die Pruefungen auf Clip (`Walk`, `Run`,
     `Idle`) und Tempo (`0 < rate <= 2.4`) bleiben unveraendert.
  3. Kein Test wurde entfernt, uebersprungen oder abgeschwaecht.
- Betroffener Test lokal am 17.12.2026: `ERGEBNIS: alle gruen`
  (`PASS Spieler Walk ...`, `PASS Spieler Run beim Sprinten`,
  `PASS Run-Tempo wird gesetzt`, `PASS Spieler nach Sprint wieder Idle`).
- Graphify-Befund zu Commit `9043f74`: Lauf `50016977929` schlug am
  Schritt „Fail if the committed map is stale“ fehl, weil die
  Aenderung in `tests/rig_game_validation.py` die Karte veraendert.
  `tools/graphify_update.sh` lokal ausgefuehrt; die Karte ist jetzt
  aktuell (2399 Knoten, 4931 Kanten, 168 Gruppen) und ein zweiter Lauf
  erzeugte lokal keinen weiteren Diff.

### Folgelauf nach Testfix (Commit `9043f74`, ohne diesen Bericht)

- Regression Tests, Pull-Request-Lauf `50016977482`: **cancelled**
  (60-Minuten-Job-Timeout um 10:07:37 UTC, weil der parallele Push-Lauf
  denselben Runner belastete; kein Testfehler – alle ausgefuehrten
  Schritte inklusive `rig_game_validation.py` und Regression Teil 9
  waren gruen).
- Regression Tests, Push-Lauf `50016965727`: **success** (vollstaendiger
  Job in ca. 52 Minuten, alle Schritte gruen, inklusive
  `Verify rig game states and multi-figure performance` und aller zehn
  Regressionsteile).
- Graphify Map, Pull-Request-Lauf `50016977929`: **failure** (veraltete
  Karte, Ursache/Fix siehe oben; die aktuelle Karte ist im finalen
  Commit enthalten).
- Lokal ausgefuehrt und gruen (unabhaengig von CI): vollstaendige Suite
  vom 16.12.2026, 80/80 Laeufe (siehe
  `docs/PHASE_09963_STABILIZATION_REPORT.md`), betroffener Test am
  17.12.2026 erneut, sowie der Preview-Smoke-Test vom 17.12.2026.

### Finaler Stand mit Bericht und aktueller Graphify-Karte

- Der finale Commit enthaelt nur Doku (`PROJECT_STATUS.md`,
  `GAME_COMPLETION_ROADMAP.md`, diesen Bericht) und die aktualisierte
  Graphify-Karte; Spielcode und Tests sind gegenueber `78b282e`
  unveraendert.
- Er loest „Regression Tests“ (Pull Request und Push) sowie „Graphify
  Map“ erneut aus. Der doppelte Push-Lauf wird beendet, damit der
  PR-Lauf das volle Zeitfenster hat. Das Ergebnis wird vor der Uebergabe
  im PR #89 unter „Checks“ geprueft; der vollstaendige
  Regressionsnachweis fuer den unveraenderten Code bleibt Lauf
  `50016965727` (**success**).
- **Timeout-Anpassung (17.12.2026):** `.github/workflows/regression.yml`
  setzt `timeout-minutes` von 60 auf 90. Grund: Der PR-Lauf
  `50029229569` mit dem finalen Doku-/Graphify-Commit lief allein und
  erreichte in 60 Minuten nur Regression Teil 4 (alle Schritte gruen);
  der 60-Minuten-Timeout brach ihn um 11:15 UTC ab. Die Erhoehung ist
  nur ein Zeitfenster fuer den langsamen Software-Renderer; kein Test
  wurde geaendert, entfernt oder abgeschwaecht.

## 7. Offene Probleme

1. **Echter iPhone-Test fehlt:** Kein iPhone 14 Pro, kein Safari, kein
   iOS 18.6.2 in dieser Umgebung. Chromium/Cloud-Browser und
   Software-Rendering sind kein Geraetenachweis. Alle Punkte in
   `docs/IPHONE_TEST_CHECKLIST.md` sind offen.
2. **3D-Dungeons nicht implementiert:** Dungeons bleiben 2D-Canvas; der
   technische Plan steht in `GAME_COMPLETION_ROADMAP.md`. Keine
   3D-Dungeon-Arbeit in 0.99.64.
3. **Echte Hausdrehung fehlt:** Haeuser bleiben achsparallel; keine
   optische Drehung ohne passende Kollision.
4. **Bilddateien fehlen weiterhin:** `pictures(1).zip`, `IMG_6875.jpeg`,
   `IMG_6853` nicht vorhanden; keine Bildanalyse, keine erfundenen
   Ergebnisse.
5. **Bekannte Restdarstellungen:** 3D-Beute als Overlay-Marker; FPS-Box
   kann im geoeffneten 3D-Einstellungsmenue Text ueberlagern.
6. **Preview ist oeffentlich und voruebergehend:** Sie ist keine
   Produktions-URL; nach dem Geraetetest kann sie unveroeffentlicht oder
   durch einen neuen Stand ersetzt werden. Die Produktionsseite zeigt
   0.99.64 erst nach Merge und Freigabe.
7. **CI-Dauer:** Die vollstaendige Regression ist lang (lokal Summe
   4127 s, in CI ca. 52–65 Minuten je nach Runner-Last). Parallele
   Push- und PR-Laeufe auf demselben Commit koennen das Zeitlimit
   reissen (Lauf `50016977482` brach im 60-Minuten-Timeout ab, ohne
   Testfehler; Lauf `50029229569` erreichte allein in 60 Minuten nur
   Regression Teil 4). Deshalb steht `timeout-minutes` jetzt auf 90;
   fuer den finalen Commit wird der doppelte Push-Lauf beendet; das
   Ergebnis steht im PR #89 unter Checks.

## 8. Anleitung: Testversion auf dem iPhone 14 Pro oeffnen

1. iPhone 14 Pro (iOS 18.6.2) mit WLAN verbinden, Safari oeffnen.
2. **Testadresse** eingeben:
   https://samurai-wanderer-preview-0-99-64-niotn8-preview.freebuff.site/
3. Fuer einen sauberen Start ein **privates Tab** verwenden oder unter
   Einstellungen → Safari → Erweitert → Websitedaten die Daten fuer
   `*.freebuff.site` loeschen (der Service Worker arbeitet netz-zuerst und
   holt die Dateien neu; alte Caches koennen sonst kurz nachwirken).
4. Geraet quer halten (Hochformat nur fuer den Drehtest).
5. Unten links muss **`v0.99.64`** stehen. Die Produktionsseite
   `https://gegggo.github.io/samurai-game/` zeigt weiterhin 0.99.59 und
   ist **nicht** die Testadresse.
6. Punkte aus `docs/IPHONE_TEST_CHECKLIST.md` der Reihe nach abhaken.
   Pro Bereich Testart nennen: automatisiert, Chromium headless oder
   echtes iPhone-Safari. Chromium-Ergebnisse nicht als iPhone-Ergebnis
   eintragen.
7. Fehler mit Uhrzeit, Testpunkt, Beschreibung und ggf. Bildschirmfoto
   notieren. Keine Zugangsdaten oder Rohdaten in den Chat geben.
8. Nach dem Test die Tabelle aus Abschnitt 7 der Checkliste ausfuellen
   und zurueckmelden. Erst danach entscheidet der Nutzer ueber die
   Freigabe und einen Merge von PR #89; kein Merge ohne Geraetetest.

## 9. Klare Trennung: geprueft und ungeprueft

**Erfolgreich geprueft (automatisiert / Chromium headless / HTTP):**
- Vollstaendige lokale Regression 16.12.2026: 80/80 Laeufe gruen, alle
  68 Testdateien plus 3 Werkzeuge, 0 uebersprungen.
- Betroffener Test `tests/rig_game_validation.py` nach dem CI-Fix am
  17.12.2026 lokal gruen (`ERGEBNIS: alle gruen`), inklusive `Spieler
  Run beim Sprinten` und `Run-Tempo wird gesetzt`.
- CI nach dem Testfix: vollstaendiger Push-Lauf `50016965727` (Commit
  `9043f74`) **success** in ca. 52 Minuten; Pull-Request-Lauf
  `50016977482` wurde wegen Parallelbetrieb im 60-Minuten-Timeout
  abgebrochen (alle ausgefuehrten Schritte gruen, kein Testfehler).
  Lauf `50029229569` (finaler Doku-/Graphify-Commit) wurde im
  60-Minuten-Timeout bei Regression Teil 4 abgebrochen (alle Schritte
  gruen); `timeout-minutes` in `regression.yml` steht jetzt auf 90.
  Graphify-Karte lokal mit Graphify 0.9.129 reproduzierbar neu gebaut.
- Chromium-headless-Audit 852x393: 29/29 gruen, keine JS-Fehler
  (Start, Grafikwechsel, Bewegung/Kamera, Sprung, Klettern, Haus
  betreten/verlassen, B-Typ-Innenraeume, fuenf Bosse, fuenf Dungeons,
  Speichern/Reload).
- Preview-Smoke-Test 17.12.2026: HTTP 200, Version 0.99.64,
  Titelbildschirm, Service Worker aktiv, keine Konsolenfehler.
- Produktionsseite weiterhin 0.99.59 (nicht ueberschrieben).

**Noch nicht geprueft (echtes iPhone 14 Pro / Safari / iOS 18.6.2):**
- Start, Hauptmenue, Lite/Pixel-Wechsel inkl. Ladeanzeige und
  Mehrfach-Ausloesungssperre auf dem Geraet.
- Joystick, Rueckwaertsbewegung, Kamera, Minimap/Kompass/Koordinaten auf
  dem Geraet.
- Gebaeudemassstab, Innenraeume, Kollisionen, Treppen/Tuerme,
  Sprungflaechen, NPC-Positionen, organische Doerfer auf dem Geraet.
- Gegnerangriffe, Bossanimationen, HUD (Herzen/Ausdauerring, kein
  Ueberdecken), Tod/Respawn auf dem Geraet.
- Alle fuenf Dungeons (weiterhin 2D-Canvas), Eingaenge/Wechsel, Raeume,
  Tueren, Gegner, Raetsel, Bosse, Fortschritt nach Neuladen, Belohnungen
  auf dem Geraet.
- Quest-Freischaltung, Inventar, Speichern/Laden, Export/Import, keine
  Safari-Neuladungen, laengere Sitzung/Speicher/Performance auf dem
  Geraet.
- PWA-/Offline-Start und Verhalten nach Sperrbildschirm/Tabwechsel.

**Bekannte technische Grenzen (kein Fehler):**
- Dungeons 2D-Canvas, keine 3D-Dungeons; echte Hausdrehung nicht
  umgesetzt; 3D-Beute Overlay-Marker; FPS-Box kann im 3D-Menue Text
  ueberlagern; Referenzbilder fehlen.
