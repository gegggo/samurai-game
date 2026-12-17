# Project_Status – Samurai Wanderer

Pflichtabschnitte nach Spezifikation Kap. 33.7 (Samurai_Prompt v2.4). Der Changelog steht darunter.
Bericht und iPhone-Testliste der Nachtmission: `docs/NIGHT_MISSION_IPHONE_TEST.md`.
Stand: 17.12.2026, Version **0.99.64** (`js/config.js`), Welt 8000×5200, Branch `fix/09960-09961-minimap-compass-debug`, Preview: https://samurai-wanderer-preview-0-99-64-niotn8-preview.freebuff.site/ (getrennt von der Produktion).

## 0.99.64 – iPhone-Testvorbereitung, getrennte Preview und PR (17.12.2026)

- **Ausgangszustand geprueft:** Branch `fix/09960-09961-minimap-compass-debug` @ `015df30`, Arbeitsbaum sauber, 4 Commits vor `origin/main` (`879b1d6`), 0 Commits dahinter; Version 0.99.64 in `js/config.js`, 96-mal `?v=0.99.64` in `index.html`; `main` unveraendert. Spielcode, Daten und Assets in diesem Schritt unveraendert; UI-Redesign und 3D-Dungeon-Implementierung bleiben gesperrt.
- **GitHub Pages:** Die Produktionsseite wird aus `main` (Root, `.nojekyll`) veroeffentlicht; es gibt keinen Pages-Deployment-Workflow. Die Live-Seite liefert weiterhin 0.99.59 und wurde nicht ueberschrieben. Ein Preview-Branch wird von GitHub Pages nicht automatisch ausgeliefert; deshalb keine Aenderung an der Pages-Konfiguration.
- **Getrennte Preview:** Eigene Freebuff-Sites-Instanz „Samurai Wanderer Preview 0.99.64“ mit **nur** veroeffentlichter Preview-Umgebung (Produktionsumgebung der Site unveroeffentlicht): https://samurai-wanderer-preview-0-99-64-niotn8-preview.freebuff.site/ . Eigene Domain, eigener Service Worker/Cache und eigener `localStorage`, oeffentlich per HTTPS erreichbar, enthaelt nur Spieldateien (keine Tests/Doku/Git-Daten). Smoke-Test 17.12.2026: HTTP 200, Titelbildschirm, `SW.version` 0.99.64, Service Worker aktiv, keine Konsolenfehler, zentrale Dateien laden. Kein echtes iPhone/Safari getestet; Chromium/Cloud-Browser ist kein Geraetenachweis.
- **Git und PR:** Veroeffentlichung ueber die verbundene GitHub-App (kein Git-HTTPS-Passwort in der Umgebung), PR gegen `main` offen und nicht gemergt; `main` bleibt unveraendert. Branch-Kopf, PR-Link und CI-Ergebnisse stehen in `docs/PHASE_09964_IPHONE_PREPARATION_REPORT.md`.
- **CI und Testfix (17.12.2026):** Der erste CI-Lauf fuer Commit `685c364` war rot: `tests/rig_game_validation.py` scheiterte an „Spieler Run beim Sprinten“ (`clip` blieb `Walk`). Ursache: Der Test lief am Startpunkt nach Norden und geriet in die Aggro-Reichweite eines Ronin; Weltkampf sperrt Sprint absichtlich (`js/player.js`). Kein Spielcode geaendert; der Test setzt den Sprint-Test jetzt an einen gegnerfreien Ort und wartet auf den Animationszustand statt fester Wartezeiten (Erwartungen an Clip und Tempo unveraendert). Betroffener Test lokal gruen (`ERGEBNIS: alle gruen`); Graphify-Karte `graphify-out/` nach dem Testfix neu gebaut (2399 Knoten, 4931 Kanten, 168 Gruppen); CI-Timeout in `.github/workflows/regression.yml` von 60 auf 90 Minuten erhoeht, weil der vollstaendige PR-Lauf im Software-Rendering das 60-Minuten-Limit riss (keine Testaenderung, kein Test abgeschwaecht); vollstaendige Regression ueber CI neu gestartet; Ergebnisse im Bericht/PR.
- **Doku:** `docs/IPHONE_TEST_CHECKLIST.md` fuer iPhone 14 Pro mit Safari und iOS 18.6.2 ueberarbeitet (Testadresse, Trennung zur Produktion, alle Pruefbereiche inkl. Steuerung/Kamera, Welt/Gebaeude, Kampf/HUD, fuenf Dungeons als 2D-Canvas, Speichern/Dauerlauf, Ergebnistabelle, klare Trennung automatisierter/Chromium/iPhone-Tests). Neuer Bericht `docs/PHASE_09964_IPHONE_PREPARATION_REPORT.md`; `GAME_COMPLETION_ROADMAP.md` Runde 24.
- **Offen:** echter iPhone-14-Pro-/Safari-Test auf iOS 18.6.2, Merge erst nach erfolgreichem Geraetetest und Freigabe; bestehende offene Punkte (echte Hausdrehung, 3D-Dungeons nur Plan, fehlende Bilddateien, 3D-Beute als Overlay, FPS-Box im 3D-Einstellungsmenue).

## 0.99.64 – Stabilisierung, vollstaendige Regression, Innenraeume in Modellflaeche (16.12.2026)

- **Phase 1 – Regression:** Vollstaendige Suite erneut ausgefuehrt: alle 68 Testdateien (20 Node, 48 Python inkl. `ui_screens.py` und `regression.py` in 10 Teilen) plus 3 Tools = 80 ausfuehrbare Laeufe; die im Auftrag genannte Zahl 81 entsteht, wenn `regression.py` zusaetzlich als eigener Lauf gezaehlt wird. Basislauf **78/80** (2 rot); Ursachen in den Tests behoben, ohne Erwartungen zu aendern: `regression_10` wartet auf Loader-Ende und das naechste gerenderte Bild (Software-Rendering braucht dafuer mehr als 1,2 s), `shop_ui_regression` nutzt `goto`-Timeout 90 s statt 30 s, `minimap_compass` wartet auf die volle Zielgeometrie der Karte. Danach **80/80 gruen** im Abschlusslauf 21:51:58–23:00:46 UTC (Summe 4127 s). Details/Tabelle: `docs/PHASE_09963_STABILIZATION_REPORT.md`.
- **Phase 2 – Bautyp-Gebaeude:** Innenraum, Moebel und 3D-Collider von Landmarken/Boss-Hallen folgen jetzt der sichtbaren Modellflaeche (`bmodelRect`, `syncBModelDoor`, `roomBounds`, `roomItemRect` in `js/world.js`; `roomFree` in `js/shops.js`; `registerColliders`, `buildInterior`, `roomFloorAt` in `3d/js/world3d.js`). Vorher ragten Innenraeume bei kleineren Modellen ueber die Aussenwaende hinaus. Geprueft: `boss_halls` 11/11, `boss_halls_3d` 108/108, `scale_interiors`, `house_entry_regression` 12/12, `room_tiles_regression` 10/10, `world099_regression` 26/26; Browser-Audit: alle vermessenen B-Typ-Innenraeume liegen vollstaendig im Modell.
- **Phase 2 – gepruefte Bestandspunkte:** Auto-Klettern und kleiner Huegel (`climb_runtime` 5/5, Browser-Audit), Sprungflaechen (`platform_runtime` 5/5), Wendeltreppen (`tower_spiral` 10/10), NPCs/Dorf/Strassenhaendler (`phase_09963` 15/15, `merchant_event_runtime` 4/4), Boss-Rigs/Animationen (`dungeon_boss_3d`, Browser-Audit: alle fuenf Hauptbosse mit Attack/Hit/Death), Kampf-HUD (`combat_hud` 61/61), Quests/Altspeicher/fuenfter Dungeon (`quest_unlock_runtime` 9/9, `dungeon_world`, `dungeon_lifecycle`, `dungeon_cloudsteppe.js` 26/26, Browser-Audit: fuenf Dungeons mit Raeumen/Props/Boss und Daten). Echte Hausdrehung bleibt offen (Footprints achsparallel; keine optische Drehung ohne passende Kollision).
- **Phase 3 – 3D-Dungeon-Plan:** Eigener technischer Abschnitt in `GAME_COMPLETION_ROADMAP.md` (Module, Ebenen, Treppen, Tueren/Schluessel, Raetsel/Fallen, Gegner/Boss, Schatzkammern, Speichern/Migration, Kollision/Navigation, Themen, Asset-Wiederverwendung, Umsetzungsreihenfolge, Risiken). Nicht implementiert; 2D-Dungeons bleiben vollstaendig erhalten.
- **Phase 4/5 – Bilder und Browser:** `pictures(1).zip`, `IMG_6875.jpeg`, `IMG_6853` fehlen weiterhin; keine Bildanalyse. Chromium-headless-Audit 29/29 (Pixel/Lite/3D-Wechsel mit Ladeanzeige, HUD/Menue, Bewegung/Kamera, Sprung, Auto-Klettern, Haus betreten/verlassen, B-Typ-Innenraeume, fuenf Bosse, fuenf Dungeons, Save/Reload, keine JS-Fehler). Kein echtes iPhone/Safari getestet; Chromium ist kein Geraetenachweis.
- **Phase 6 – Version/Doku:** Version 0.99.64 in `js/config.js`, 96 `?v=0.99.64` in `index.html`, `tests/phase_09962.py` erwartet 0.99.64; `sw.js` leitet den Cache-Namen aus `js/config.js` ab. CI `.github/workflows/regression.yml` um `validate_data` und Regression Teil 9/10 ergaenzt. Graphify neu gebaut: 269 Code-Dateien, 2.397 Knoten, 4.929 Kanten, 170 Gruppen. Doku: `GAME_COMPLETION_ROADMAP.md`, `PROJECT_STATUS.md`, `docs/IPHONE_TEST_CHECKLIST.md`, `docs/DUNGEON_WORLD.md`, `docs/PHASE_09963_STABILIZATION_REPORT.md`.
- **Offen:** echte Hausdrehung, 3D-Dungeons (nur Plan), Bilddateien, getrennte Lite/Pixel-Geraetetests, echtes iPhone/Safari, Push/PR/Remote-CI (kein GitHub-Schreibzugriff). UI-Redesign blieb gesperrt.

## 0.99.63 – Cloudsteppe-Dungeon, Sprungflaechen, Boss-Rigs, HUD-Herzen, Doerfer (16.12.2026)

- **Phase 5/6 (Teil):** Fuenfter Dungeon `skybound_sanctum` (Cloudsteppe) mit sechs Raeumen (Eingang, Plattenraetsel, zwei Kampfraeume, kombiniertes Zeit-/Spiegelraetsel, Geheimraum, Bossraum) und regionalem Thema (Wolken, Windspiele, helle Steinplattformen). `js/dungeon-world.js` zeichnet in grossen Raeumen Saeulen und Feuerbecken, Schatz-/Geheim-/Bossraeume erhalten Plateaus. Daten/Bundle neu gebaut. Darstellung bleibt 2D-Canvas mit Architektur, kein 3D-Dungeon-Mesh. Tests: `dungeon_cloudsteppe.js` 26/26, `phase_09963.py` 15/15, `dungeons_runtime.js` 277/277, `dungeon_boss_runtime.js` 226/226, `dungeon_world.py` 20/20.
- **Phase 3 (Teil):** Begehbare Sprungflaechen auf Baumast und niedrigem Fels aus zentraler Tabelle `SW.SCALE.platforms` (Ast 2,15, Fels 1,0, Radius 0,62). `js/player.js` prueft nur Landung von oben; Stamm/Fels blockieren am Boden weiter, seitliches Weggehen laesst fallen, Gelaendehoehe bleibt unter dem Ast massgeblich. `tests/platform_runtime.js` 5/5, `climb_runtime.js` 5/5.
- **Phase 8 (Teil):** Dorfstellen organisch versetzt (Hinode 8, Bergdorf 4, Sakura-Stadt 12 in versetzten Reihen, Sunset 6, Amber 6 Haeuser) mit unterschiedlichen Groessen und ohne Ueberlappung; Hausanzahl fuer NPC-Wohnsitze gleich. Keine echte Gebaeudedrehung (Footprints bleiben achsparallel). `phase_09963.py` 15/15, `world099_regression.py` 26/26, `house_entry_regression.py` 12/12, `room_tiles_regression.py` 10/10.
- **Phase 9 (Teil):** Alle Bosse laufen ueber geladene Rigs; Bandit Chief, Ruin Warden, Mist Guardian und Monk nutzen das wiederverwendbare Bandit-Rig mit Skalierung aus `SW.SCALE.enemies`, der Oni sein eigenes GLB. Zustaende Idle, Walk/Run, Drehen, Attack, Heavy, Hit, Knockback, Block, Phase und Death sind gemappt; prozeduraler Fallback bleibt nur bei fehlendem Rig. Kampf-HUD zeichnet dieselbe 10-Herzen-Reihe wie das Welt-HUD und einen Ausdauerring; Boss-HP bleibt nur Balken. `combat_hud.py` 61/61, `dungeon_boss_3d.py` (Waechter-Erwartung auf Rig umgestellt), `rig_world.py` 13/13, `rig_visual.py` 23/23, `rig_game_validation.py` 26/26.
- **Phase 11/12:** Grafikwechsel (27/27), Debug-Box (6/6), Quest-Freischaltung (9/9, Altstand-Migration), Strassenhaendler (4/4) und iPhone-Liste erneut geprueft/ergaenzt. Fix unterwegs: Eingangshinweis-Sperre in `js/dungeon-run.js` nutzt echte Zeit statt Frame-dt, damit sie auch bei niedriger Bildrate 1,5 s bleibt (Boss-Test 238/238).
- **Offen:** 3D-Dungeon-Architektur (weiterhin 2D-Canvas), echte Geraetedrehung der Haeuser, Teehaeuser/Laternen und Dungeon-Referenz (Bilddateien fehlen weiter), getrennte Lite/Pixel-Geradetests, echtes iPhone/Safari, Remote-Push/PR/CI (kein GitHub-Schreibzugriff). Doku: `docs/PHASE_09963_REPORT.md`.

## 0.99.62 – Auto-Klettern, Quest-Freischaltung, Strassenhaendler, Boss-HP nur Balken (16.12.2026)

- **Phase 9 (Teil):** Boss-HP nur als Balken; die Zeile `HP x / y` unter dem Bossbalken ist entfernt, das Bosspanel ist niedriger, lange Bossnamen werden auch bei schmaler Systemschrift sicher mit `…` gekuerzt. `tests/combat_hud.py` 61/61.
- **Phase 4 (Teil):** Manueller Kletterknopf `#world-climb` (JS + CSS) entfernt. Klettern startet automatisch an steilen Haengen (`dh > .5` auf 0,7 Kacheln), kostet weiter Ausdauer und laeuft von der aktuellen Position weiter; kleine Huegel und Turmtreppen loesen es nicht aus. `tests/climb_runtime.js` 5/5; `tests/regression.py` Teil 8 umgestellt (lokal nicht komplett gelaufen).
- **Phase 11:** Quests werden ueber Gespraeche mit dem Geber freigeschaltet (`Q.seen`); optionale Datenfelder `unlock.region`, `unlock.event` und `hidden` werden unterstuetzt. Questliste zeigt nur sichtbare Quests, Marker nur nach Freischaltung; versteckte Quests erst nach Abschluss. Alte Spielstaende ohne `seen` bleiben voll freigeschaltet (`legacy`, mitgespeichert). `tests/quest_unlock_runtime.js` 9/9, `tests/phase_09962.py` 14/14, `tests/gameplay_e2e.py` 11/11.
- **Phase 8 (Teil):** Haendler auf der Strasse ist ein echter NPC (`ev_merchant`, Rolle `general`) in `SW.Shop.npcs` am Ereignisort; Hinweis nur mit NPC, Entfernen beim Aufloesen, Wiederherstellen beim Laden, kein Tagesablauf-Wandern. `tests/merchant_event_runtime.js` 4/4.
- **Phase 10, Punkte 1/2:** Grafikwechsel-Sperre und Ladeanzeige aus 0.99.59 erneut geprueft, `tests/visual_switch.py` 27/27.
- **Unveraendert geprueft:** `scale_interiors.py` und `tower_spiral.py` gruen. Bilddateien `pictures(1).zip` und `IMG_6875.jpeg` lagen weiterhin nicht vor.
- **Offen:** Phasen 2, 3, 4 (Auf Baeume/Felsen springen), 5, 6 (3D-Dungeon-Architektur, Cloudsteppe-Dungeon), 7 (Geraetetest), 8 (Dorfanordnung/Teehaeuser), 9 (Boss-Rigs/Animationen, HUD-Vereinheitlichung), 10 (Punkt 30), 12 (volle Regression, echtes iPhone, CI). Doku: `docs/PHASE_09962_REPORT.md`. Kein Push/PR (kein GitHub-Schreibzugriff).

## 0.99.60–0.99.61 – Minimap, Kompass, Koordinaten und Debug-Anzeige (16.12.2026)

- **0.99.60 (Phase 1):** Minimap dreht mit der Blickrichtung (Karte, Marker, Pins, Randpfeile; Spieler bleibt mittig; weiches Nachziehen `U.angleStep`). Himmelsrichtungen N/O/S/W stehen am Kartenrand und drehen mit; die aktuelle Richtung liegt oben und ist gold. Das separate Richtungsquadrat `#compass` ist entfernt. `#pos` hat keinen Hintergrund/Rahmen mehr, weisse Schrift mit Schatten, direkt unter der Minimap (Regeln fuer 520/480 px und Weltkampf); auch das dunkle Rechteck der Kartenkoordinaten im grossen Kartenbild ist weg. Tests: `tests/minimap_compass_runtime.js` 11/11, `tests/minimap_compass.py` 28/28 (Chromium 852×393), `tests/regression.py` HUD-Pruefung umgestellt. Doku: `docs/PHASE_09960_09961_REPORT.md`.
- **0.99.61 (Phase 10, Punkt 29):** Debug-Box `#perf3d` startet eingeklappt (eine Zeile, 10-px-Schrift, kleine Innenabstaende, keine Mindestbreite); `#perf-more` klappt alle Werte auf/zu, JSON-Export bleibt. Tests: `tests/debug_overlay_runtime.js` 6/6.
- **Offen:** der grosse Auftrag ist erst teilweise umgesetzt. Nicht bearbeitet: Phasen 2–9, 10 (Punkte 28, 30), 12. Die Dateien `pictures(1).zip` und `IMG_6875.jpeg` lagen nicht vor. Kein Push/PR (kein GitHub-Schreibzugriff in der Arbeitsumgebung). Einzelheiten und Ursachen: `docs/PHASE_09960_09961_REPORT.md`.

**PR-Integration (15.12.2026):** PRs #80, #76, #79, #77, #78 und #81–#88 wurden in Abhaengigkeitsreihenfolge auf `main` integriert (Merge-Commits, Endversion 0.99.59). Alle `main`-CI-Laeufe waren gruen. Details: `docs/FINAL_REPORT_09959.md`; neue iPhone-14-Pro-Testliste: `docs/IPHONE_TEST_CHECKLIST.md`.

**Phasen 4–9 (14.12.2026):** Sechs aufeinander aufbauende Branches von 0.99.30 bis 0.99.35. Gebaeude und Welt sind verdrahtet, RPG-Daten fertig, Dungeons ohne Einstieg, Politur ohne Geraetetest. Vollstaendige Bestandsaufnahme, Abhaengigkeiten und offene Punkte: `docs/PHASE4-9_REPORT.md`.

## 0.99.53–0.99.59 – Grosse Welt- und Gameplay-Ueberarbeitung (15.12.2026)

Uebersicht der PRs #81–#88 (alle am 15.12.2026 auf `main` integriert; Merge-Reihenfolge und Commits in `docs/FINAL_REPORT_09959.md`):

- **0.99.53 (PR A, #81):** Zentrale Groessentabelle `SW.SCALE`, `docs/SCALE_GUIDE.md`, Gebaeude- und Moebelhoehen, Gegnerfaktoren, `SW.World.interiorAudit()`, GLB-Metadaten, `tests/scale_interiors.py` 13/13.
- **0.99.54 (PR B, #82):** Echte 360-Grad-Wendeltreppe in `js/towers.js`, `tests/tower_spiral.py` 10/10, `docs/TOWER_SPIRAL.md`.
- **0.99.55 (PR C, #83):** Dungeon-Eingang 24 Kacheln noerdlich von Hinode, eigenes `dungeon_gate`, Ruine/Torii/Laternen, 3D-Bogen, `tests/dungeon_gate.py` 9/9, `docs/DUNGEON_GATE.md`.
- **0.99.56 (PR D):** Begehbarer Dungeon-Komplex. `js/dungeon-world.js` baut fuer jeden Dungeon einen Raumgraphen mit Hauptweg, Nebenraum, sichtbaren Tueren, verschlossener Boss-Tuer und regionalem Thema (Sun Coast, Abandoned Fortress, Jade Highlands, Mirror Lake). Platten, Schalter, Spiegel, Bloecke und Kombinationen werden in der Welt bedient; Gegner und Bosse stehen im Raum und werden mit echten Angriffen besiegt. `D.goto()` ergaenzt die lineare Panel-Reihenfolge; `SW.Dungeons` bleibt Fortschritts- und Speicherquelle. Neuer Spielstandsteil `dungeonWorld` (abwaertskompatibel), Welt-HUD und 3D werden waehrend des Dungeons ausgeblendet, Lite/Pixel zeichnen direkt. Panel bleibt Info/Liste mit neuem Knopf „In der Welt erkunden“. Tests: `tests/dungeon_world.py` 20/20, `tests/dungeon_lifecycle.py` 26/26; Doku `docs/DUNGEON_WORLD.md`. Offen: fuenfter Cloudsteppe-Dungeon, echte iPhone-/Safari-Pruefung; auf `main` integriert und CI gruen.
- **0.99.57 (PR E):** Kampf-HUD. `js/combat-hud.js` zeichnet Spielerpanel (HP/Ausdauer mit Zahlen, Schadensrest, Trefferblitz, Regen-Puls, kritischer Zustand) und Bossbalken mit Phasenmarken; bei schmalen Displays rutscht der Bossbalken unter das Spielerpanel. Arena (`js/arena3d.js`) und Duell-Fallback (`js/combat.js`) nutzen es, die FPS-Box wird im Kampf ausgeblendet. Weltkampf-HUD zeigt Zahlen und nutzt die Kampf-Ausdauer (`SW.WCombat.ki()`); Banner und linke Leiste ruecken im Kampf nach unten. Tests: `tests/combat_hud.py` 61/61; Doku `docs/COMBAT_HUD.md`, Screenshots `docs/screenshots/combat-hud-arena.png` und `-world.png`.
- **0.99.58 (PR F):** Loot und Belohnungen. Normale Belohnungen laufen automatisch; Waffen/Ruestung erscheinen als sichtbare Bodenbeute (`js/loot.js`), werden per Interaktionsknopf genau einmal aufgehoben und bleiben bei vollem Inventar liegen. Einzigartige Waffen nie doppelt. Boss-Beute mit Lichtstrahl und `BOSS LOOT`-Label; Welt, 3D-Overlay und begehbarer Dungeon. Siegesbildschirm nur noch kurze Meldung. Spielstandsfeld `loot` (abwaertskompatibel). Tests: `tests/loot_rewards.py` 26/26; Doku `docs/LOOT_REWARDS.md`; Screenshots `docs/screenshots/loot-boss-stage.png`, `loot-boss-world.png`, `loot-dungeon-boss.png`.
- **PR H / #88 (Doku, 0.99.59):** Screenshot-Audit `docs/SCREENSHOT_AUDIT.md`, Rueckmeldungs-Abgleich `docs/IPHONE_09952_FEEDBACK.md`, iPhone-Testliste `docs/IPHONE_TEST_CHECKLIST.md`, Abschlussbericht `docs/FINAL_REPORT_09959.md`. Zwei Bildfehler behoben: FPS-Box im Weltkampf aus, Dungeon-Boss-Beute vor dem Aufheben fotografiert. Kein echtes iPhone/Safari getestet; `Pictures.zip` fehlt.
- **0.99.59 (PR G):** Grafikwechsel-Sperre und Plattformtrennung. `SW.Visual` hat einen zentralen Wechselstatus (`beginSwitch`/`endSwitch`/`state`); der Loader sperrt alle Stil-Buttons, weist zweite Wechsel und direktes `set` ab, gibt den alten Renderer vor dem neuen frei und baut 3D erst mit `World3D.show()` fertig. Fehler fallen auf den vorherigen Stil zurueck, Buttons werden immer entsperrt. Pixel/Lite laden kein Three.js; eine Spielschleife. Tests: `tests/visual_switch.py` 27/27; Doku `docs/VISUAL_SWITCH.md`; Screenshots `docs/screenshots/visual-settings-lite.png`, `visual-settings-3d.png`, `visual-settings-error.png`.

## 0.99.50–0.99.52 – PR 1–5: Dungeon-Finalisierung (15.12.2026)

Volle Doku: `docs/DUNGEON_FINALIZATION.md`. Branches `fix/dungeon-boss-combat`, `fix/dungeon-ui-iphone`, `test/dungeon-regression`, `test/dungeon-boss-3d`, `docs/dungeon-finalization`; am 15.12.2026 ueber PRs #80, #76, #79, #77, #78 auf `main` integriert.

- **Echter Bosskampf (0.99.50):** Der Bossraum startet ueber `SW.DungeonRun.startBossFight()` den vorhandenen Arenakampf (`SW.Arena`/`SW.Combat`, in 3D `3d/js/scene.js`) mit einem synthetischen Dungeon-Spot (`dg:<dungeon>:<room>`, `hp = room.bossMax`, Arena aus `bosses.json`, Gegner/Phasen aus `combat.json`). Kein Panel-Klick besiegt den Boss mehr; Doppel-Spawn wird abgefangen. Boss-HP, HUD-Balken mit Phasenmarken, Angriffe mit Vorwarnung, Trefferblitz, Stagger beim Phasenwechsel und Sieg/Niederlage laufen ueber die bestehenden Arenaregeln. Bossbelohnung (XP, Muenzen, Item aus `bosses.json`) genau einmal je Boss (`granted['boss:<id>']`), Abschlussbelohnung genau einmal je Dungeon (`granted[<id>]`), auch bei Replay/Neuladen/Tod.
- **Bossphasen:** echte Phasen aus `combat.json` mit eigenen Angriffslisten und steigendem Tempo; Bandit Chief, Ruin Warden und Mist Guardian je 3 Phasen, Cave Oni 4 Phasen (1 / 0,75 / 0,5 / 0,25).
- **Ausstieg (0.99.50):** `DungeonRun` speichert Laeufe in `D.runs[id]` (Spielstand v2). „Dungeon verlassen“ pausiert den Lauf, schliesst Panel/UI, setzt den Spieler an einen geprueften freien Platz am Tor (kein Wasser, keine Wand, Kartenrand), setzt Kamera/Eingabe/Pause zurueck und speichert sofort; die Liste bietet „Fortsetzen“. Geschaffte Raeume, geloeste Raetsel und eingesammelte Beute bleiben erhalten. „Abbrechen“ ist eine eigene zweistufige Aktion und loescht nur den Lauf. Nach Verlassen bleibt der Eingangshinweis 1,5 s aus.
- **Tod/Wiederaufnahme (0.99.50):** Niederlage in der Arena zeigt den Todbildschirm; nach Respawn pausiert `Arena.finish()` → `DungeonRun.bossLost()` den Lauf, Boss bleibt mit vollen HP offen, alte Raeume zu, Belohnung nicht verbraucht. Fortsetzen fuehrt in den Bossraum; erneuter Kampf spawnt den Boss genau einmal. Welt-Tod mit aktivem Lauf pausiert ueber `DungeonRun.onDeath()`. Alte v1/v4-Staende, Staende mit `rewarded` ohne `granted` und kaputte Felder laden weiter (`D.load` toleriert und klemmt).
- **UI (0.99.51):** Panel mit festem Kopf/Rumpf/Fuss, Raumbuchstaben E/K/?/S/R/B (Bossmarke rot), Raumart-Badge, Bossbalken mit HP und Phase, Timertext + Balken fuer Zeitraetsel, 44-px-Knoepfe, `safe-area`-Raender und Querformat-Regeln (max. Hoehe 430 px). Kein Panel ueber Titel/Dialog/Menue; nach Verlassen UI komplett weg.
- **3D/Modelle (0.99.52):** Oni-Rig (`pilot_oni.glb`) mit Idle/Walk/Attack/Hit/Death, Einmal-Clips nur je Zustandswechsel, Lock-on in der Arenawand, `V.state()` mit `bossInView`, `bossFootY`, `bossLockOn`, `camY`. Warden/Chief nutzen das prozedurale Waechtermodell, Mist das Schattenmodell (Fallback-Kette Rig → `Models.figure` → Kapsel; fehlende Rigs dokumentiert). 3D↔2D-Wechsel mitten im Kampf erhaelt Boss-HP/Phase.
- **Tests:** `tests/dungeon_boss_runtime.js` 211/211, `tests/dungeon_boss_fight.py` 238/238 (18 Pflichtablaeufe + alte/kaputte Staende, Mehrfachladen, Doppel-Spawn/-Belohnung, Layout 852×393), `tests/dungeon_boss_3d.py` 61/61, `tests/dungeon_lifecycle.py` 26/26, `tests/dungeons_runtime.js` 240/240. CI (`regression.yml`) ruft die drei neuen Tests auf; Screenshots in `docs/screenshots/01`–`12`.
- **Entscheidungen:** Dungeon-Boss-HP = `room.hp` (keine 1,5-fache Weltboss-Skalierung); `bosses.json`-Angriffsnamen ohne `combat.json`-Gegenstueck nicht verwendet; `D.hitBoss` bleibt nur fuer alte Node-Tests; Abbrechen getrennt von Verlassen; Oni behaelt seine 4 Datenphasen.
- **Offen:** kein echtes iPhone 14 Pro/Safari, keine Geraetedrehung/GPU-Messung; normale Dungeonraeume bleiben Panel-Simulation ohne Spielerschaden; kein Rig fuer Warden/Chief/Mist, keine dritte Person in der Arena; am 15.12.2026 auf `main` integriert; CI gruen (Live-Pages-Pruefung nach Merge #88 siehe Abschlussbericht).

## 0.99.49 – PR 13: Gameplay-E2E und Node-Suite in CI (14.12.2026)

- **Gameplay-E2E:** Neu `tests/gameplay_e2e.py` 11/11 im echten Browser: neues Spiel, NPC ansprechen, Quest annehmen/abschliessen, Belohnung einmal, Kauf/Verkauf, Handwerk an der Schmiede, Ausruestung mit 4er-Set-Bonus, Faehigkeit lernen, Speichern/Laden mit erhaltenem Fortschritt.
- **CI-Node-Suite:** `characters_runtime`, `landmarks_runtime`, `polish_runtime`, `skilltree_runtime_phase24` und `world_life_runtime` liefen bisher nicht in CI. Sie sind jetzt im Node-Schritt; alle lokal gruen (30, 8, 20, 1 und 44 Checks).
- **CI vollstaendig:** `buildings_runtime` und `landmarks_runtime` laufen seit PR 9 in der CI und sind gruen.
- **Geprueft:** CI des PR gruen; alle fuenf Nacht-PRs #70-#74 sind mit gruener CI gemergt.
- **Nicht geprueft:** iPhone/Safari auf echtem Geraet, Live-Pages nach dem Merge.

## 0.99.48 – PR 12: Rigs, Kamera und Pause im 3D-Modus (14.12.2026)

- **Rigs nach 3D → 2D → 3D verloren:** `Rig3D.dispose()` gab auch die geladenen Prototypen frei und leerte den Cache. Beim naechsten 3D-Start waren alle Figuren prozedural. Jetzt werden nur die laufenden Figuren freigegeben; die vier Prototypen bleiben als Vorlage. `tests/rig_world.py` prueft die Rueckkehr mit vier geladenen Rigs und einer geriggten Spielerfigur.
- **Kamera durch Gebaeude:** Der Kamera-Boom prueft jetzt zusaetzlich `SW.Collide3D.block` und schiebt die Kamera mit `resolve` aus jedem Koerper. `tests/camera_modes.py` stellt den Spieler hinter ein Haus und prueft, dass die Kamera nicht in der Wand steht.
- **3D rendert bei offenem Menue:** `World3D.tick` und die eigene RAF zeichnen nicht mehr, solange `SW.paused` gilt. Das Canvas bleibt stehen; der naechste Tick nach dem Schliessen zeichnet weiter. Test in `camera_modes.py`.
- **Tests:** `tests/camera_modes.py` 13/13, `tests/rig_world.py` 14/14. CI ruft beide auf.
- **Nicht geprueft:** iPhone/Safari auf echtem Geraet, Live-Pages nach dem Merge, volle CI (laeuft nach dem Push).

## 0.99.47 – PR 11: NPC-Laden, Sage-Quest und Handwerk (14.12.2026)

- **Yamabushi-Wickel unerreichbar:** Eigene Kraeuterhaendler werden seit 0.99.x nicht mehr gespawnt; der allgemeine Haendler fuehrt Kraeuter, hatte aber keinen Handwerks-Tab. Er uebernimmt jetzt die Kräuterkundigen-Rezepte (`stationOf('general') = 'herbalist'`), damit Robe und Wickel wieder herstellbar sind. Der bestehende Test „keine eigenen Kraeuterhaendler“ bleibt unveraendert.
- **Sage-Softlock:** `n_sage` hatte `kmin:30`, obwohl die Quest selbst keine Karma-Voraussetzung hat. Bei niedrigem Karma war der Questgeber unsichtbar. Die Gate-Zeile ist entfernt; `sage1` ist wieder annehmbar.
- **Handwerk nicht atomar:** `S.craft` prueft jetzt die passende Werkstatt (ohne offenen Laden wird nichts hergestellt) und bucht bei einem Fehler Muenzen und Rohstoffe zurueck. Ein voller Beutel oder ein fehlgeschlagenes Einlagern verliert nichts mehr.
- **NPC-Laden zu schwach:** `SW.Characters.load` nutzt jetzt die volle Standortpruefung (`SW.Shop.spotOk`) fuer draussen und `roomFree` fuer drinnen. NPCs landen nicht mehr in Wasser, Hauskoerpern, Moebeln oder anderen NPCs.
- **Tests:** `tests/characters_persist.js` 25/25 (Wasser/Objekt, Moebel), `tests/shop_ui_regression.py` 13/13 (Wickel am allgemeinen Haendler, falsche/fehlende Werkstatt, Rueckerstattung, Sage erreichbar), `tests/progression_runtime.js` 171/171, `tests/dataload_namespaces.js` 108/108. CI ruft sie auf.
- **Nicht geprueft:** iPhone/Safari auf echtem Geraet, Live-Pages nach dem Merge, volle CI (laeuft nach dem Push).

## 0.99.46 – PR 10: Dungeon-Lebenszyklus und Belohnungssperre (14.12.2026)

- **Timer lief nie:** `DungeonRun.update()` rief `D.tick(dt)` nicht auf. Zeitraetsel konnten deshalb nicht ablaufen. Jetzt laeuft der Tick nur bei aktivem Lauf und offenem Panel oder pausiertem Spiel; im Titel und in der Welt ohne Panel bleibt er aus.
- **Belohnung mehrfach:** `D.grantReward()` prueft jetzt zusaetzlich eine `granted`-Map je Dungeon-ID. Ein abgeschlossenes Dungeon zahlt die Abschlussbelohnung genau einmal; Replay startet ohne zweite Belohnung. `dump`/`load` speichern die Sperre; alte Staende mit `rewarded` werden uebernommen. `resetProgress` leert beides.
- **Panel ueber dem Titel:** `show()` oeffnet nur in der Szene `world` und nicht bei gesetztem `title-open`. Ein gespeicherter Lauf oeffnet nach dem Fortsetzen wieder, aber nie ueber dem Startbildschirm.
- **Zeitraetsel-Fehler bei langen Frames:** Ein Tick groesser als das Zeitfenster setzte `failed` und loeschte es im selben Aufruf wieder. Jetzt bleibt der Fehlschlag mindestens einen Tick sichtbar.
- **Tests:** `tests/dungeons_runtime.js` 244/244 (Replay, Tick-Zeitfenster, gesperrte Belohnung nach Laden). Neu `tests/dungeon_lifecycle.py` 17/17 im echten Spiel: Panel, Betreten, Kampf, Zeit- und Blockraetsel, Geheimraum, Boss, Abschlussbelohnung, Replay, Speichern/Neuladen mit aktivem Lauf, Titel-Guard und Verlassen. CI ruft beide auf.
- **Nicht geprueft:** iPhone/Safari auf echtem Geraet, Live-Pages nach dem Merge, volle CI (lief nach dem Push).

## 0.99.45 – Weltdaten: Gebaeude-IDs und Landmarken (14.12.2026)

- **Ursache:** `js/dataload.js` flachte `data/buildings.json` nur als `SW.Data.sites` ab. `3d/js/buildings.js` liest aber `SW.Data.buildings.sites`, fand nichts und baute 64 Ersatzstandorte ohne `id`. In der Welt waren dadurch alle `landmark`-Werte `null`; 44 Gebaeude standen ohne Datenbindung.
- **Fix:** `buildings.json` bekommt wie `characters`, `schedules` und `progression` einen Alias auf `SW.Data.buildings`. Die Dateisicht bleibt unveraendert. `SW.Buildings.sites()` liefert jetzt 64 Standorte mit `b1`–`b64`; `addLandmarks()` setzt 44 echte Landmarken-IDs.
- **Tests:** `tests/dataload_namespaces.js` 120/120 mit neuen Gebaeude-Alias- und ID-Pruefungen; `tests/buildings_runtime.js` 1304/1304 (16 Typen, Boss-Tueren); `tests/landmarks_runtime.js` 10/10 (IDs in Modul und Welt). Beide Node-Tests laufen jetzt in der CI. Browser-Probe 0.99.45: 64 IDs, 44 Landmarken, 0 ohne ID, keine JS-Fehler.
- **Nicht geprueft:** iPhone/Safari auf echtem Geraet.

## 0.99.44 – PR 8: Bossgebaeude im 3D-Modus geprueft (14.12.2026)

- **Ursache der unsichtbaren 3D-Hallen:** Die Baukasten-Modelle liefen ueber den Frame-Pool (`put`/`thingGrp`). `recycle()` versteckte sie im naechsten Bild, weil Gebaeude nur beim Chunk-Aufbau gesetzt werden. Jetzt haengen sie dauerhaft in `bldGrp` unter `propGrp`; beim Chunk-Neuaufbau werden sie entfernt und neu gebaut. Beim Betreten blendet `hideOuter` das Aussenmodell aus, `restoreOuter` wieder ein.
- **Podeste:** Jede Halle steht auf einem flachen `bossPad`. Die Hoehe kommt von der Tuerseite; Terrain, `heightAt`, Kollision und Modellfuss nutzen denselben Wert. Der Vorplatz reicht 12 Kacheln nach Sueden, damit die Verfolgerkamera nicht unter dem Podest steht. Hang, Fels und Wasser werden nicht als Flaeche akzeptiert.
- **Platzierung:** `bossHallDef` prueft jede Kachel des Grundrisses auf Wasser, Lava und Waende; Fels ist erlaubt. Baeume und Felsen im Grundriss werden per `clearRect` entfernt. Ein stiller Fallback auf den Bossort gibt es nicht mehr: `BOSS_HALL_MISSES` und `SW.World.bossHallMisses` nennen jeden Ort ohne gueltige Flaeche. Fuer `e_boss` im Banditenlager wurde die vorhandene Lagerhalle auf 11×9 vergroessert; der Boss steht in ihrer Mitte.
- **Tueren:** Neue 3D-Varianten `temple_boss` (Tuer 0,8) und `monastery_boss` (Tuer 0,74). Mit dem Modellmassstab ergibt das rund eine Kachel, genau wie die Kollisionsluecke. Tuer zeigt nach Sueden, Modellkante liegt an der Hallenkante.
- **Tests:** Neu `tests/boss_halls_3d.py` mit echtem Spiel: elf Datensaetze, elf Meshes im Szenengraph, sichtbar, Podest, Masse, Position, Tuerbreite, Betreten und Verlassen, Ego-Kamera, 11 Aussenscreenshots. Ergebnis 108/108. `tests/boss_halls.py` 11/11, `room_tiles_regression` 10/10, `world099_regression` 26/26, `landmarks_runtime` 8/8. CI ruft den 3D-Test auf. Screenshot-Uebersicht: `docs/screenshots/boss3d-overview.jpg`.
- **Vielfalt:** Vorhandener Baukasten; zwei Familien (Tempel, Kloster) plus eigene Tuer- und Eingangsvarianten. Keine neuen Dekos, keine neuen Bossmechaniken.
- **Nicht geprueft:** iPhone/Safari auf echtem Geraet, Live-Pages nach dem Merge, volle CI (laeuft nach dem Push).

## 0.99.43 – PR 7: Alle Boss- und Miniboss-Gebaeude (14.12.2026)

- **Alle elf Orte:** `addBossHalls()` in `js/world.js` legt um jeden Boss- und Minibossort eine begehbare Halle: fuenf grosse Bosse (11×9), fuenf Minibosse (9×7) und den Endboss (13×11, Klostermodell). `bossHallDef()` waehlt Groesse und Modell, `bossSpot` verbindet Halle und Gegner.
- **Platzsuche:** Die Halle sucht einen freien Platz rings um den Bossort (bis 30 Kacheln), damit der Boss sicher im Raum steht. Fels ist erlaubt, Wasser, Lava und Waende nicht; andere Gebaeude werden nicht ueberlappt. Notfall: Halle direkt auf den Bossort.
- **Innenraum:** Jede Halle hat eine Tuer im Sueden und einen leeren Raum fuer den Kampf. Der Boss bleibt an seinem Datenort; der Innenraum wird beim Betreten aktiv, 2D und 3D.
- **Tests:** `tests/boss_halls.py` (erweitert) 11/11 mit echtem Spiel: elf Orte, je eine Halle, Boss im Raum, Tuer, leerer Raum, aktiver Innenraum, Modell, Groessen. `tests/world099_regression.py` bleibt gruen. CI ruft den Test auf.
- **Nicht geprueft:** iPhone, volle CI (laeuft nach dem Push), Sicht aller Hallen von aussen.

## 0.99.42 – PR 6: Oni-Bossgebaeude (14.12.2026)

- **Halle:** Der Oni (`e_oni`) steht jetzt in einer begehbaren Halle (11×9) auf seinem Bossort. `js/world.js` baut sie nach den Landmarken: `addBossHalls()` setzt `type:'hall'`, `btype:'temple'`, `bossHall:'oni'`, `bossSpot` und `landmark:'boss_e_oni'`. Der Endboss (`seal:'final'`) bleibt vorerst am Tor.
- **Innenraum:** Die Halle hat eine Tuer im Sueden, eine Kollision wie jedes Haus und einen leeren Innenraum (`roomItems: []`). Der Boss steht im Raum, der Innenraum wird beim Betreten aktiv. Felsboden ist erlaubt, damit die Halle in der Hoehlenregion stehen kann; Wasser, Lava und Waende nicht.
- **Test:** `tests/boss_halls.py` (neu) 6/6 mit echtem Spiel: Halle vorhanden, Tuer, Tempelmodell, leerer Raum, Boss im Raum, `roomInteriorActive` beim Betreten, keine JS-Fehler. CI ruft den Test auf.
- **Nicht geprueft:** iPhone, volle CI (laeuft nach dem Push), Sicht der 3D-Aussenseite (die Innenansicht im Pixel-Stil zeigt Boden, Boss und Spieler).

## 0.99.41 – PR 5: Kamera in dritter und erster Person (14.12.2026)

- **Zwei Modi:** Die 3D-Welt hat jetzt `third` (Standard) und `first`. In der Ego-Ansicht sitzt die Kamera auf Augenhoehe am Spieler, die eigene Figur ist ausgeblendet, und der Blick folgt der Kamera-Drehung. Die Standardneigung der dritten Person bedeutet in der Ego-Ansicht einen waagerechten Blick.
- **Bedienung:** Taste `V` schaltet beim Laufen um. In den Einstellungen gibt es bei 3D die Zeile „Kamera (3D)“ mit „Dritte Person“ und „Erste Person“. Die Wahl liegt unter `sw_3d_cam` im lokalen Speicher und gilt nach dem Neuladen weiter.
- **Technik:** `SW.World3D.camMode()`, `setCamMode()` und `toggleCam()`; `camDebug()` nennt Modus und Sichtbarkeit der Figur. Die dritte Person behaelt Boom, Hang- und Wandpruefung; die Ego-Ansicht braucht keinen Boom und rendert denselben Frame-Pfad.
- **Tests:** `tests/camera_modes.py` (neu) 11/11: Start in dritter Person, Umschalten, Augenhoehe, ausgeblendete Figur, Taste V, Einstellungszeile, Speichern ueber Neuladen, keine JS-Fehler. Sichtpruefung per Screenshot: dritte Person zeigt die Figur, erste Person zeigt die Welt ohne Figur und ohne Blick in den Boden. CI ruft den Test jetzt auf.
- **Nicht geprueft:** iPhone, volle CI (laeuft nach dem Push), Kamera in der Arena (dort bleibt die feste Arena-Kamera).

## 0.99.40 – PR 4: GitHub Pages auf `main` (14.12.2026)

- **Quelle:** GitHub Pages lieferte bisher den Branch `feat/animation-pilot` (0.99.35). Die Quelle wird nach dem Merge auf `main` (Root) gestellt. Damit zeigt die Live-Seite denselben Stand wie der Code.
- **Jekyll:** neue leere Datei `.nojekyll` im Root. GitHub baut die Dateien damit unveraendert aus (wichtig fuer `3d/`, `editor/` und Dateinamen mit Sonderzeichen).
- **Cache:** `sw.js` arbeitet netz-zuerst und nimmt den Cache-Namen aus `js/config.js`. Mit 0.99.40 entsteht ein neuer Cache, der alte wird geloescht. Alte Spielstaende bleiben in `localStorage`.
- **Doku:** `README.md` nennt die Live-URL und die Quelle `main`; `docs/IPHONE_ANIMATION_TEST.md` ist aktualisiert.
- **Nicht geprueft:** Der Umschaltvorgang braucht Admin-Rechte im Repo; er laeuft nach dem Merge. Die Live-Pruefung (HTTP 200, Version 0.99.40, keine 404 fuer `data/bundle.js`) folgt danach. iPhone bleibt offen.

## 0.99.39 – PR 3: Progression im Spiel (14.12.2026)

- **Set-Boni:** `SW.Inv.bonus()` zaehlt jetzt die getragenen Teile je Set und addiert die Stufen aus `data/progression.json` (Ronin 2/4, Yamabushi 2/4): Schaden, Kritische Chance, Konter-Schaden, Ki-Regeneration, Ki-Kosten und Parade-Fenster. `SW.Progression.statsOf` nutzt dieselbe Rechnung im Vergleich.
- **Werkstatt:** Der Craft-Tab filtert nach Station. Schmied = Klingen und kleine Ruestungsteile, Ruestungsschmied = Koerperruestung, Kraeuterkundiger = Ressourcen-Rezepte. `SW.Shop.craft` verweigert Rezepte der falschen Station, auch wenn sie von Hand aufgerufen werden. Die vier Bogengeschaefte bleiben unveraendert; Rollen ohne Rezepte bekommen wie bisher keinen Craft-Tab.
- **Parade:** `SW.Char.combat()` nimmt das Parade-Fenster aus `SW.Progression.parry().window` (0,22 s). Set- und Skill-Werte kommen wie bisher dazu.
- **Kombos:** Weltkampf und Arena zaehlen die Eingaben (`normal`, `normal`, `heavy`, `quick` usw.) in Spielzeit. Passt die Kette, verstaerkt der Treffer den Schaden, bricht bei `guardBreak` die Deckung und zeigt den Namen an. Ein Treffer mit der Kombo gilt nur einmal, danach folgt eine kurze Sperre.
- **Gegnerphasen:** Banditen, Ronin und Samurai wechseln im Weltkampf ihre Angriffsliste und Deckung nach Lebensanteil (Daten: `enemyPhases`). Die Meldung erscheint einmal je Schwelle. Bosse nutzen weiterhin die Phasen aus `combat.json` in der Arena.
- **Tests:** `tests/progression_hooks.py` (neu) 13/13 im echten Spiel: Set-Boni in `SW.Inv.bonus()`, Parade-Fenster, Stationsfilter in der Shop-UI, Kombo `normal+heavy` mit echtem Treffer und Text. `tests/progression_runtime.js` 171/171. Die CI ruft die drei neuen Node-Tests und diesen Browsertest jetzt auf. Lokal ausserdem: `shop_ui_regression` und `regression.py 6` 33/33 gruen, `validate_data` 0 Fehler, Bundle unveraendert.
- **Nicht geprueft:** iPhone, volle Python-Regression (laeuft in der CI), Sichtpruefung aller Kombos im 3D-Modus.

## 0.99.38 – PR 2: NPC-Zeitpläne, Bewegung und Charakter-Persistenz (14.12.2026)

- **Bewegung:** `js/shops.js` bewegt NPCs jetzt auch ohne Haus zum Anker ihres Zeitplans (Arbeit, Wache, Wanderung). Der Anker wird um den festen Heimatplatz gerechnet, nicht um die laufende Position. In Spielernähe (unter 4 Kacheln) steht der NPC still, damit Dialog und Reden-Knopf ruhig bleiben. Innenräume und der Weg durch die Tür bleiben unverändert.
- **Ein Speicherort:** 2D, 3D, Shops und Dialoge lesen weiterhin dieselbe Liste `SW.Shop.npcs`. 3D setzt die Figur jedes Bild auf die aktuelle Position.
- **Persistenz:** neu `js/characters.js` mit `SW.Characters.dump/load`. Gespeichert werden Position und drinnen/draußen je NPC. Alte Stände ohne Feld laden unverändert; ungültige Punkte (außerhalb, Wand, drinnen ohne Haus, NaN) werden übersprungen. Das Speicherformat v4 bleibt gleich, das Feld `characters` wird jetzt gefüllt.
- **Tests:** `tests/characters_persist.js` (neu) 23/23 mit echten NPC-Daten aus `data/world.json`: Rundlauf, altes Format, ungültige Punkte, drinnen mit Haus, kaputter Stand. Browser-Prüfung: 47 von 62 NPCs bewegt, 17 gehen um 23 Uhr ins Haus, keine Figur in Wand oder Wasser, keine JS-Fehler. Bestehende Node-Tests grün, `validate_data` 0 Fehler, Bundle unverändert.
- **Nicht geprüft:** iPhone, volle Python-Regression (läuft in der CI), Sichtprüfung der Bewegung über längere Zeit.

## 0.99.37 – PR 1: Datenlader mit Dateisicht und klaren Bereichen (14.12.2026)

- **Dateisicht:** `js/dataload.js` legt jede JSON-Datei zusaetzlich unveraendert unter ihrem Namen ab (`SW.Data.files['characters.json']`). Bisher wurde alles flach in `SW.Data` einsortiert. Dadurch fehlten `SW.Data.characters`, `SW.Data.schedules` und `SW.Data.progression` im Spiel vollstaendig; die Module liefen still auf Standardwerten.
- **Aliasse:** Die drei Bereiche werden aus den echten Dateien gesetzt, sofern der Schluessel nicht schon existiert. `SW.RigVariants` erhaelt damit die 33 Rollen und 9 Gegnervarianten, `SW.Schedules` die 43 Rollen mit Stundenfenstern, `SW.Progression` die zwei Sets, vier Stationen, vier Kombos und die Parade-Werte.
- **Gegner getrennt:** `SW.Data.enemies` kommt fest aus `combat.json` (Kampfwerte), `SW.Data.characters.enemies` aus `characters.json` (Farbe, Aufsaetze). Die Zuordnung haengt nicht mehr von der Reihenfolge in `data/index.json` ab; `SW.dataConflicts` nennt weiter jede Ueberschneidung.
- **Tests:** `tests/dataload_namespaces.js` (neu) prueft den echten Lader mit dem echten Buendel und dem XHR-Pfad, je in normaler und umgekehrter Dateireihenfolge: 108/108. Die bestehenden Node-Tests bleiben gruen (characters 30, progression 169, dungeons 233, polish 20, world_life 44, skilltree, special_skills, enemy_model_map, landmarks 8, buildings 1144). `data/bundle.js` bleibt unveraendert, `node --check` gruen.
- **Nicht geprueft:** Browserdarstellung der neuen Varianten, iPhone, volle Python-Regression (laufen in der CI).

## 0.99.36 – Stabilisierung: Rig-Regression und Dungeon-Einstieg (14.12.2026)

- **Ursache der roten CI auf `main`:** `js/dataload.js` hat alle Buendeldateien mit `Object.assign` verschmolzen. `data/characters.json` (Phase 5) fuehrt eine eigene Sicht-Tabelle `enemies` (Farbe, Aufsaetze, Masstab) und ueberschrieb damit die Kampfwerte aus `data/combat.json`. Zur Laufzeit fehlten `atk`, `gap`, `hp` und `dmg`; `foeIdle()` warf bei `d.gap[0]` eine Ausnahme, also griffen Gegner nie an. Der Rig-Test braucht einen echten Gegnertreffer fuer den Spielertod und scheiterte deshalb an drei Pruefungen (Todesschleier, Respawn, Death-Clip). Kein Timing-Fehler: derselbe Fehler trat an jeder Stelle reproduzierbar auf.
- **Behebung:** `js/dataload.js` setzt jeden Schluessel nur einmal (erste Datei in `data/index.json` gewinnt) und sammelt Ueberschneidungen in `SW.dataConflicts`. `SW.Data.characters` bleibt unveraendert erreichbar, `SW.Data.enemies` sind wieder die Kampfdaten. `SW.Dungeons.load` stellt die Liste geschaffter Dungeons auch ohne laufenden Run wieder her.
- **Dungeon-Anschluss:** `js/dungeon-run.js` (neu) bringt Eingang, Hinweis, Liste, HUD, Raetselsteuerung, Raumwechsel, Belohnungen, Bossraum, Rueckkehr und Speichern. Das Tor steht beim Startdorf (`SW.World.dungeonGate`, nicht solide).
- **Geprueft:** `node --check` aller JS-Dateien; `py_compile`; `tools/validate_data.py` 0 Fehler; Buendel unveraendert; `tests/dungeons_runtime.js` 233, `characters_runtime.js` 30, `enemy_model_map.js` PASS; `spritemix_regression.py` PASS; `cave_entry_regression.py` PASS; `rig_game_validation.py` 26/26 zweimal gruen (Laufzeit rund 2,5 Minuten im Software-Renderer). **Nicht geprueft:** ganze Regression lokal (Zeitlimit), iPhone, Ton.
- **Noch nicht verbunden:** `SW.Progression` (Phase 6) hat keinen Aufrufer, Setboni/Rezept-Gating wirken nicht im Spiel; `SW.Schedules.step()` bewegt keine NPCs, nur `state()` wird vom Laden gelesen; das Speicherfeld `characters` bleibt leer, weil `SW.Characters` fehlt.

## 0.99.35 – Phase 9: Audio, UI, Speicher und Stabilitaet (14.12.2026)

- **Klangbett:** `js/ambience.js` waehlt je Region und Stunde ein Bett (Dorf, Wald, Bambus, Schrein, Gipfel, Hoehle, Ruinen, Lager, Wasser, Garten, Marsch, Wueste, Asche, Schnee) und mischt Regen, Gewitter oder Schnee darueber. Nur der vorhandene WebAudio-Synth aus `js/audio.js`; keine Dateien, kein Netz; stoppt bei `visibilitychange`.
- **Klaenge:** `js/audio.js` hat neue Cues fuer Tuer, Interaktion und Donner sowie Klangfarben fuer Wind, Regen, Wellen, Voegel, Insekten, Tropfen, Glocke, Feuer, Kraehe, Trommel und Frosch. Oeffentliche API und Stummschaltung unveraendert.
- **iPhone-Layout:** `css/main.css` bekommt Safe-Area-Abstand unten fuer Menueleiste und Panel, mindestens 44 px Touchflaeche, gekuerzte Bannerzeile, groesseren Dialogtext mit Umbruch und eine Stufe fuer sehr flache Querformate (max-height 430 px).
- **Speicher:** Format **v4**. Neue optionale Felder `dungeons`, `events`, `wildlife`, `characters`; v1-v3 werden migriert, unbekannte Felder bleiben, vier Wiederherstellungspunkte unveraendert, `SW.Save.migrate(obj)` ist pruefbar.
- **Geprueft:** `node --check`; `tests/polish_runtime.js` 20/20 (Migration v1/v2/v3, leerer und kaputter Stand, Rundlauf, Audio ohne WebAudio, 32 Regionen x 4 Zeiten, CSS-Regeln). **Nicht geprueft:** Ton gehoert, Layout auf iPhone oder im Browser gesehen.

## 0.99.34 – Phase 8: Dungeons, Raetsel und Bossphasen (14.12.2026)

- **Dungeons:** `js/dungeons.js` fuehrt datagetriebene Runs aus sechs Raumtypen (Eingang, Kampf, Raetsel, Geheimnis, Belohnung, Boss). Tueren bleiben zu, bis der Raum geschafft ist; Belohnungen gibt es genau einmal; `dump()`/`load()` vertragen alte oder kaputte Speicherstaende.
- **Raetsel:** Druckplatten mit Reihenfolge, drehbare Spiegel fuer einen Lichtstrahl, Zeitschalter, schiebbare Bloecke und eine mehrstufige Kombination. Jedes Raetsel hat einen klaren Erfolgs- und Fehlerzustand und laeuft ohne DOM.
- **Inhalt:** `data/dungeons.json` mit vier Dungeons (Sunken Shrine, Bandit Warren, Oni Depths, Frost Vault), je sechs Raeume und zwei Raetsel; nur vorhandene Item-IDs als Belohnung. `data/bosses.json` mit fuenf Bossen und je drei Phasen (Schwelle 66 % und 33 %), Telegraph, Schwachstelle, Arena und Belohnung.
- **Geprueft:** `node --check`; `tests/dungeons_runtime.js` 233/233 (alle vier Dungeons loesbar, Tueren, Erfolg und Fehlschlag, Belohnung einmal, Speichern/Laden, Bossphasen, Item-Referenzen). **Nicht verdrahtet:** kein Einstieg in der Welt, keine HUD-Anzeige, keine Bossphasen in `js/arena3d.js`; die Logik ist fertig, der Anschluss an Schrein und Arena fehlt.

## 0.99.33 – Phase 7: Tiere, Ereignisse und Wettertiefe (14.12.2026)

- **Tiere:** `js/wildlife.js` verteilt 62 Tiere (Reh, Fuchs, Hase, Vogel, Kranich, Wildschwein) deterministisch nach Region. Sie wandern, ruhen, fliehen vor dem Spieler und sind tags oder nachts aktiv. `3d/js/animals3d.js` baut einfache Koerper mit 99–231 Dreiecken; 2D zeichnet eigene Silhouetten.
- **Ereignisse:** `js/events.js` kennt sieben Arten (Banditenueberfall, Patrouille, Haendlerreise, verirrter Reisender, Streit, verlassenes Lager, Zufallsbegegnung) mit Regions-, Stunden- und Tagesfenster. Jede Art hoechstens einmal je Tag; Belohnung nur einmal.
- **Wetter:** Gewitterblitze, nasse Bodenfarbe, dichterer Nebel und Schneedecke in `js/weather.js`; `state()` liefert Werte fuer UI und Tests.
- **Verdrahtung:** Spielschleife (`js/main.js`), 2D-Zeichnung (`js/render.js`), 3D-Anhang and die Szene und Freigabe (`3d/js/world3d.js`, `3d/js/animals3d.js`), Datenlader packt Huelle-Dateien aus (`js/dataload.js`).
- **Geprueft:** `node --check` aller geaenderten Dateien; `tests/world_life_runtime.js` 44/44 (Determinismus, Fluchtrichtung, 24 Stunden, Ereignis-Cooldown, Wetter fuer alle Biome); `data/bundle.js` neu (15 Dateien). **Nicht geprueft:** Tiere und Ereignisse im Browser gesehen, 3D-Optik, iPhone.

## 0.99.32 – Phase 6: RPG-Systeme (14.12.2026)

- **Skilltree:** 90 Knoten in 4 Zweigen (70 passiv, 20 aktiv). Sieben neue Knoten nutzen nur Effekte, die der Code schon anwendet (`dmg`, `crit`, `ambush`, `dodgeWindow`, `kiRegen`, `kiCost`, `kiDamage`); Voraussetzungen und Kosten sind geprueft. Die drei Spezialskills und ihre Questsperren bleiben.
- **Ausrüstung:** 56 Items statt 48, davon 8 neue Set-Teile. Zwei Sets (Ronin, Yamabushi) mit Bonus bei 2 und 4 Teilen; `js/progression.js` liefert `statsOf`, `setBonus`, `compare`, `score`, `canUpgrade`, `upgradeCost`, `stationFor`, `recipesFor`, `comboFor`, `phaseFor`, `parry`.
- **Handwerk:** 14 Rezepte statt 8, mit Station (Schmiede, Ruestungsschmied, Kraeuterkundiger). Alle Materialien existieren.
- **Quests:** 89 statt 86 mit der Kette `ronin1 -> ronin2 -> ronin3` (Geber `n_watch`, drei Gegnerziele, zwei Set-Teile als Belohnung) und sechs Dialogszenen (DE/EN).
- **Kampf- und Bossdaten:** `data/progression.json` beschreibt Kombos (leicht-leicht-schwer), Parade-Fenster, Gegnerangriffsphasen und Setboni.
- **Geprueft:** `node --check`; `tests/progression_runtime.js` 169/169; `skilltree_phase24.py` PASS; `skilltree_runtime_phase24.js` PASS; `special_skills_runtime.js` PASS; alle sechs JSON mit `json.tool` gueltig. **Nicht angewendet:** Setboni im Inventarwert, Kombos/Parade im Kampf, Rezept-Gating im Laden - Daten und Helfer liegen bereit, die Hooks in Kampf und Laden fehlen noch. `validate_data.py` und die Browserregression liefen lokal nicht (kein Playwright).

## 0.99.31 – Phase 5: Charaktervarianten und Tagesablaeufe (14.12.2026)

- **Tagesablauf:** `js/schedules.js` liefert je NPC-Rolle und Stunde `work`, `eat`, `sleep`, `wander`, `talk` oder `patrol` mit Ankerpunkt, Radius und drinnen/draussen. `js/shops.js` nutzt das jetzt: NPCs gehen zur Arbeitszeit, zum Essen und zum Schlafen hinein und wieder hinaus; bei Regen, Sturm und Schnee suchen sie Schutz. Feste Zeiten der alten Regel bleiben Rueckfall.
- **Varianten:** `3d/js/rigvariants.js` faerbt geriggte Figuren und setzt kleine Koerperteile (Kasa, Helm, Kapuze, Schaerpe, Schulterplatte, Schwertscheide, Pack, Stab, Hoerner) an vorhandene Knochen. 32 NPC-Rollen, 9 Gegnertypen und die Ruestungssets des Spielers sind in `data/characters.json` beschrieben. NPCs, Gegner und die Spielfigur erhalten ihre Variante beim Erscheinen.
- **Daten:** `data/schedules.json` (6 Gruppen, 40 Rollen), `data/characters.json` (32 Rollen, 9 Gegner, Spielersets).
- **Geprueft:** `node --check`; `tests/characters_runtime.js` 30/30 (alle Rollen ueber 24 Stunden, Schlafen nachts, Arbeiten tags, Determinismus, 10 Arten x 100 Saaten); `data/bundle.js` neu (12 Dateien). **Nicht geprueft:** Aussehen der Huete und Farben im Browser, echtes iPhone.

## 0.99.30 – Phase 4: modulare Gebaeudewelt (14.12.2026)

- **Baukasten:** `3d/js/buildings.js` baut 14 Typen aus Modulen (Fundament, Wandfelder, Ecken, Fenster, Tuerblatt, Balken, Pfeiler, Boeden, Treppen, Gelaender, Daecher, Innenausstattung): Wohnhaus klein/mittel/hoch, chinesisches Blockhaus mit zwei bis drei Etagen und Wehrplattform, Schmiede mit Esse und Amboss, vier Haendlerhaeuser, Tempel, Kloster, drei Ruinentypen und Bergfried. Jedes Gebaeude ist ein verschmolzenes Geometriestueck mit Vertexfarben (ein Draw-Call), verwittert je Saat und steht mit dem Fuss auf y=0.
- **Welt:** `js/world.js` setzt die Standorte aus `data/buildings.json` als normale Strukturen in die Welt: Grundriss, Tuer, Innenraum mit Moebeln, Kollision, 2D-Sprite. 44 von 64 Standorten passen (Land, kein Weg, kein anderes Gebaeude); alle 14 Typen sind vertreten. Das 3D-Modell kommt aus dem Baukasten (`s.btype`), der 2D-Stil behaelt seine Sprites (house/hall/hut).
- **Daten:** `data/buildings.json` mit 64 Standorten ueber alle 32 Regionen, je Typ Grundriss und Hoehe.
- **Behoben:** `window.SW` war im Browser leer, weil `js/config.js` den Namespace nur als `const SW` anlegte. `window.SW = SW` macht die in vielen Modulen benutzte Pruefung `window.SW && ...` wirksam.
- **Geprueft:** `node --check` der geaenderten Dateien; `tests/buildings_runtime.js` 1144/1144; `tests/landmarks_runtime.js` 8/8 (44 Gebaeude, alle mit Tuer und Innenraum, kein Wasser); `data/bundle.js` neu gebaut. Keine Sichtpruefung im Browser, kein iPhone.

## 0.99.27 – CI-Fehler behoben, Terrassen und Reisfelder verbessert (13.12.2026)

## 0.99.27 – CI-Fehler behoben, Terrassen und Reisfelder verbessert (13.12.2026)

- **CI rot auf PR #54:** Der Job "Python and Chromium regression tests" scheiterte in Schritt 19 (`tests/world099_regression.py`). Ursache: `flat()` in `js/towers.js` pruefte die Ebenheit nur bis Radius 6, der quadratische Pagodensockel reicht aber bis rund 8. `tower_24` stand auf einer Klippe; die Basis lag 20,78 Einheiten unter dem Gelaende. `flat()` prueft jetzt den echten Sockelradius. `world099_regression.py` **26/26**, 31 Tuerme, kein tiefer Sockel.
- **Terrassen B:** Das alte 4-m-Mauerwerk ist weg. Fuenf Reihen zu je fuenf 6×6-Becken steigen von Sued nach Nord; die Hoehe kommt aus dem hoechsten Gelaendepunkt der Reihe, mindestens +0,7 zur Vorreihe. 20 Becken, 14 Kanalstuecke am Suedrand, Treppen am Ostende, Weg auf jeder Stufe, Mauer 0,9 hoch. Eine Reihe entfaellt wegen Grundriss/Ebenheit (4 von 5 gebaut).
- **Reisfelder optisch:** geschlossene Saatreihen, Bueschel und Aehren statt nur Kegel; helles Wasser, helle Daemmkrone, Fundament. Anlage A behaelt Lage, Becken-, Kanal- und Pickup-Zahl.
- **Hang-Vorschlag:** `docs/TERRACE_TERRAIN_PROPOSAL.md` beschreibt, was ein echter in den Hang geschnittener Acker braucht (Layout-Eintrag, Gelaendekorrektur, Kollisionsboden, Mauerhoehe aus dem Gelaende). Kein Engine-Neubau.
- **Geprueft:** `node --check` der geaenderten Dateien; `world099_regression.py` 26/26; `regression.py 8` 16/16; `rig_runtime`, `rig_world`, `style_switch`, `context_loss`, `house_entry`, `room_tiles`, `spritemix`, `pickup`, `dialog`, `chop`, `shop_ui`, `engine_contract`, `pause_stack`, `engine_layers`, `decor`, `props`, `skilltree`, `special_skills`, `enemy_model_map`, `rig_glb`, `visual_assets`, `sprite_assets`, `layout_check` alle Exit 0; `device_metrics.py` 14/14 (der Test liest die Version jetzt aus `js/config.js` statt sie fest zu pinpen); `tools/validate_data.py` 0 Fehler (48 Items, 86 Quests, 65 NPCs); `data/bundle.js` neu gebaut (9 Dateien, 167 KB); Graphify 1656 Knoten, 3671 Kanten, 131 Gruppen; 3D-Sichtpruefung der Terrassen von Sued und der Anlage A bei Mittag (keine JS-Fehler, `Rice.debug` A 6/17, B 20 Becken/14 Kanaele).
- **Dabei gefunden und behoben:** Der neue Quest `rice1` hatte keine Dialogszenen; `tests/dialog_regression.py` verlangt fuer jede Quest `:accept` oder `:done`. `rice1:accept` und `rice1:done` ergaenzt (DE/EN).
- **Nicht geprueft:** echtes iPhone/Safari (kein Geraet); Pagodentueren und Kollisionsflaechen nur ueber Code/Node, keine neue Sichtpruefung; die uebrige Python-Suite lief nur als Teilmenge (Ergebnisse unten), nicht vollstaendig.

## 0.99.26 – Phase 3.1, Validierung und Reisanlagen (13.12.2026)

- **Pagode begehbar:** Mit synthetischen WASD-Tasten im Cloud-Chromium (SwiftShader, 2–3 FPS) von Etage 0 bis zur Plattform begangen; Ende bei z 28,74, `Towers.groundAt` 28,777. Die Berg-Kletter-Sperre hielt auf der Treppe an und ueberspringt jetzt Turmflaechen (`js/player.js`). Freihaltezone je Turm (`js/towers.js`, `js/world.js` `clearRect`), kein Baum im Grundriss, kein Gras auf der Plattform (`3d/js/world3d.js`). Dauer rund 110 s; das ist kein Fluessigkeitsurteil.
- **Schrein:** `buildShrine` war toter Code, weil `M.buildingKind('shrine')` auf `temple_hall` zeigt. Die 156 Schreinplaetze nutzen jetzt `SW.Models.prop('shrine')` bzw. den GLB-Klon. Im Browser an einem Platz gesehen: Steinsockel, Treppe, rote Pfosten, Papierwaende, geschwungenes Dach mit Chigi; steht auf dem Boden, kein Blockier-Collider (Andachtsort).
- **Reisanlage A (Fluss):** 6 erhöhte Becken (6×6, Sockel gegen Schweben), 17 Kanalstuecke am Suedrand und als Zulauf, Windmühle (GLB), zwei Bauernhäuser (`ricefarm`), Bauer `n_rice` bei 1687,5/1310,5. Im Browser bei Mittag gesehen; keine Baeume/Felsen in der Anlage, Gras bleibt aussen.
- **Terrassen B (Berg):** 5 Stufen à 6×6 auf einer ebenen Geländeterrasse am Bergfuss (3238–3268, 1518), feste Steigung 0,7, Stuetzmauer 4 m, Wasser und Reis in jeder Stufe. Im Browser von der Seite gesehen. **Einschraenkung:** Die Stufen folgen keinem Hang, weil die wellige Prozedurhanglage die Becken hinter dem Grat versteckte; die Anlage ist eine gebaute Terrasse am Bergfuss, kein in den Hang geschnittenes Feld.
- **Quest `rice1`:** Bauer gibt „Reis für Ryō sammeln“ (4 Reis, 70 Ryō). Im Browser: `avail` → `accept` → 4 Reis → `ready` → `complete` = 70 Ryō, Status `done`; zweite Abgabe `false`, kein zweites Geld; `done` bleibt nach Reload. Jedes Reisbuendel ist pro Tag einmal sammelbar (zweiter Aufruf `null`), Respawn ueber `SW.Time.day`. Texte DE/EN, Icon `rice.png`.
- **Türanimation:** Beim Betreten oeffnet das Tuerblatt (1,35 rad), `#room-fade` blendet ein/aus, Innenraum mit 14 Materialien und Licht; beim Verlassen schliesst alles. Im Browser ueber `roomDebug` und einen MutationObserver auf `#room-fade` geprueft (`on`, ``, `on`, ``), keine JS-Fehler.
- **GLB-Standard:** `tools/export_models.mjs` exportiert `shrine.glb` (540 Tris, 1,14×1,10×1,34) und `windmill.glb` (240 Tris, 3,1×5,82×3,1) aus den prozeduralen Modellen; je 1 Node/Mesh/Material, Fuß y=0, keine Animation/Skins/Extensions. Reimport im Browser: `loaded` shrine 540, windmill 240, `missing:0`; `models.json` registriert beide, 2D-Fallback unveraendert.
- **Geprueft:** `node --check` aller geaenderten JS-Dateien; 2D-Smoke im Browser (Lite, Haus betreten, Reis sammeln, Quest `done`, DE/EN-Texte); 3D-Browser (Pagode, Schrein, A/B, Tuer, GLB); `data/bundle.js` neu gebaut, unveraendert (9 Dateien, 166 KB).
- **Nicht geprueft:** `tools/validate_data.py` und die Python-Regressionen brauchen Playwright; im Sandbox fehlen die Chromium-Systembibliotheken (`libglib-2.0.so.0`) und Root-Rechte. Echtes iPhone/Safari weiter offen. Die volle 2D-/3D-Regression aus Phase 2 ist damit **nicht** gelaufen.

## 0.99.21 – Phase 3, Runde 1 (13.12.2026)

- **Sprung ueber Zaeune:** Zaun-Collider auf 1,35 Hoehe, Koerperpruefung auf Knie und Brust plus Sprunghoehe; Dorfzaun in 3D nicht mehr als volle 2D-Kachelsperre. Im Browser geprueft: Laufen stoppt am Zaun (Y 1486,33), Sprung kreuzt ihn (Y 1483,2, Peak 2,67).
- **Waffe:** 2D-Arena zeichnet ohne ausgeruestete Waffe keine Klinge; 3D-Arena blendet die Ego-Waffe ohne `SW.Inv.eq.main` aus. Ausruestung ist die einzige Quelle.
- **Tod/Respawn:** Todesschleier mit „Respawn“ und „Back to Menu“ fuer Weltkampf und Arena. Respawn setzt Position, HP, Ki, Gegner und Tasten zurueck. Der 3D-Death-Clip bleibt.
- **Touch:** Joystick nur im unteren linken Viertel, Kamera im Rest; Sprung und Chop getauscht; Knoepfe tiefer und in den Ecken, Safe-Area beachtet.
- **Welt:** Zelte ohne 18-cm-Absenkung, mit Bodenschuerze; Holz-Zaun (Pfosten, zwei Querbalken, drei Varianten) statt Bambus; senkrechte Zaunabschnitte gedreht und auf die lange Seite skaliert.
- **Sammelobjekte:** 2D und 3D je eigene Silhouette (Muenze, Beere, Stein, Eisen); keine goldene Pyramide mehr.
- **Rueckwaerts:** Lock-on/Free rueckwaerts 28 % schneller; Ausweichen unveraendert.
- **Daten:** Audit 0 Fehler; `data/bundle.js` aus den Quellen neu gebaut, keine Abweichung.
- **Geprueft:** `node --check` aller geaenderten Dateien; `special_skills_runtime.js` PASS; `enemy_model_map.js` PASS; Browser 3D (Cloud-Chromium, SwiftShader). 2D-Regression und echtes iPhone offen.
- **Pagoden (0.99.23):** die 32 Wachtuerme sind jetzt quadratisch: Steinsockel mit Treppe, vier bis fuenf zurueckgesetzte Etagen mit Roeckpfosten und Balken, weit auskragende Daecher mit hochgezogenen Ecken, offene Aussichtsplattform mit Gelaender, Pavillon und Goldspitze. Innen weiter begehbar: zentrale Treppe bis zur Plattform, Tuer auf der +z-Seite, Waende und Gelaender fest. Jede Etage hat Eck- und Mittelpfosten sowie dunkle Fensterfelder. Node-Harness: 32 Tuerme, Treppe endet exakt auf der Plattform (36,26 = 36,26), kein Rueckfall, Tuer offen, Seitenwand fest, keine NaN, alle 32 Laternen. **Sichtpruefung 0.99.25 im Browser:** Turm von aussen (fuenf Etagen, Daecher, Fenster) und Plattform von innen (Pavillon, Gelaender) gesehen, keine JS-Fehler. Nicht geprueft: echter iPhone-Lauf, Begehen der Treppe von Hand.
- **Schreine (0.99.22):** eigenes Modell nach Nagare-/Kasuga-Vorbild: Steinpodest, Treppe, sechs bis acht Holzpfosten, geschwungenes Dach mit Chigi und Katsuogi, zwei Groessen. Das alte Schrein-Haus entfaellt. Geometrie im Node-Harness geprueft (480/540 Tris, keine NaN, Masse 1,14 x 1,05 x 1,34). **Sichtpruefung im Browser steht aus.**
- **Offen:** begehbare Pagoden, Reisfeldanlagen, Tueranimation, Animationsfeinschliff; Draw/Tri ueber Budget (siehe 0.99.20).

## 1. Aktuelle Phase und Teilaufgabe

- **Abgeschlossen (0.99.20): Phase 2.1 validiert.** Animations-Pilot auf `feat/animation-pilot`: GLTFLoader fuer geriggte GLB, `3d/js/rig3d.js` mit Skelett, Mixer, sechs Clips und Tempo-Kopplung, geriggte NPCs/Gegner in der Welt, Oni in der Arena, Spieler-Rig, Vorschau in der Werkstatt.
- **Bearbeitungsstand:** Phase 1 und Phase 2 mit Node-, Python-, Browser- und CI-Tests geprueft. Phase 2.1: 72 Posen, Uebergaenge, Richtungen, Spielzustaende, Werkstatt und 1/3/6/9/12 Figuren. iPhone/Safari offen.
- **Gesamtstatus:** 85 Quests, drei Spezialskills freischaltbar, Oni in Welt und Arena korrekt; NPCs und menschliche Gegner tragen in 3D geriggte Pilotmodelle, statische Modelle nutzen weiter `GLB3D`.

## 2. Fertige Funktionen

„Geprüft“ = tatsächlich kontrolliert (Browser, Node oder CI). Ohne Vermerk: nur implementiert.

**Welt und Grafik**
- Weltgenerierung 8000×5200 aus 10 Layout-Dateien, 26 Wege, 3 Flüsse, Chunk-Cache, Regionsübergänge – geprüft (Node-Harness + Browser).
- Wege: Vektorlinien aus Layoutdaten, 5× Chaikin; sichtbar nur angedeutet: vier gestaffelte Streifen aus plattgetretenem Gras (2,0–5,2 Kacheln, aussen weich),  aus je drei versetzten Ellipsen, dazu Kiesel und Feldsteine als Pixel-Rock-Sprites (`deco_rock_a/b`, Fallback Polygon). Ecken als weite Boegen (Fillet-Radius bis 10 Kacheln). Gehbare Kachelmaske 1,7–2,2 Kacheln halbe Breite, Objekte bleiben 6,4 Kacheln vom Weg. Die Kachelmaske (Gehbarkeit, Objektabstand) ist 4-fach zusammenhängend – Node-Harness (Kreuzungs-Mulden 4 ≤ 10, Wegzusammenhang 100 %) und Sichtprüfung im Cloud-Browser.
- Boden: eine ruhige Basiskachel pro Region statt 12 Varianten/Spiegelungen; Regionston bleibt als leichter Filter. Wegkacheln zeigen den Boden darunter, die Wegfläche kommt allein aus dem Band. Deko je Region (Schnee: Fels/Grabstein, Sakura: Blüten/Laternen/Torii, Festung: Urnen/Kisten, Geistertal: Gräber/Lagerfeuer …), ~2 Deko-Teile pro 8×8-Chunk – im Cloud-Browser gesehen.
- Kartenansicht mit denselben Weglinien – geprüft.
- Canvas-Kachelrenderer, Lite- und Pixel-Modus (Umschalten mit Ladebildschirm), Tag/Nacht, Sprite-Atlas (WebP) mit Deko pro Chunk, animierte Truhen/Lagerfeuer – im Browser geprüft; Atlas-Ladevorgang geprüft.
- Dorf mit Gebäuden, Steinlaternen nur an Dörfern/Schreinen, keine freistehenden Säulen – geprüft.
- **Animations-Pilot (0.99.20):** Vier geriggte GLB (NPC, Bandit, Oni, Spieler) mit je 20 Knochen und sechs Clips (Idle, Walk, Run, Attack, Hit, Death). Der Spieler nutzt Idle/Walk/Run aus dem Tempo und Attack/Hit im Kampf. Das Spiel nutzt den vorhandenen GLTFLoader r160 ueber eine ES-Bruecke auf die eine globale Three-Instanz; `GLB3D` bleibt fuer statische Modelle. Geriggte Figuren in Welt und Oni-Arena, je ein SkinnedMesh (ein Draw-Call), eigenes Skelett pro Exemplar, Fallback prozedural. Geprueft: `tests/rig_runtime.py` 15/15, `tests/rig_world.py` 12/12, `tests/rig_visual.py` (72 Posen, Uebergaenge, Richtungen, 1–12 Figuren), `tests/rig_game_validation.py` (Zustaende, Death, Performance), `tests/workshop_rig_validation.py` 109/109, `tools/verify_rig_glb.py`; 9+ Figuren gleichzeitig in der Welt inkl. Spieler, 2D-Fallback unveraendert. Death fuer Spieler und NPC, Tempo-Kopplung gegen Fussrutschen und Bone-Textur-Freigabe nachgeruestet. Headless-FPS 4 (Software-Renderer, nicht iPhone); Mixer laufen nur bei sichtbaren Figuren. Bericht: `3d/VALIDATION_2_1.md`.

**Spielsysteme**
- Spieler, Touch- und Tastatursteuerung, Kamera/Zoom, Kampf in der Welt, Boss-Arena als Pseudo-3D (`js/arena3d.js`, Simulation und Ansicht getrennt) – implementiert, Arena im Browser gespielt.
- Dialoge: 196 Szenen, DE/EN, Porträt, Karma-/Beziehungswirkung, Tagebuch – implementiert; `dialog_regression` im CI.
- Quests: 82 inkl. Hauptquest mit offenem Ende; Karma und Yin-Yang; Skilltree 108 Skills in 7 Zweigen (SVG-Symbole) – implementiert; Skilltree-Sicht geprüft, Skilltree-Regression im CI.
- Inventar (61 Items), Crafting, Shops/Schmied, Sammeln, Baumfällen, Schreine + fünf Siegel, Prüfungen, Dorfbau-Projekte, Inschriften – implementiert; Teil-Regressionen im CI.
- PWA/Offline (Service Worker, Manifest), Audio, Sprachumschaltung – implementiert; Offline-Vorladen nicht neu geprüft.
- Musik je Region: acht Stimmungen (Dorf, Wald, Bambus, Schrein, Gipfel, Wasser, Ruinen, Höhle), Wechsel am Taktende mit kurzem Lautstärke-Dip – im Node-Harness geprüft, Klang nicht gehört.
- Höhle betretbar: Innenraum als Fels (Kiesboden, Stalaktiten, Kristalllicht, Durchgang ohne Türblatt) mit fester Truhe (3 Essence) – Logik im Node-Harness geprüft, Optik offen.
- Lauf-Protokoll: Spielzeit, Siege, Niederlagen, verdiente Ryō im Spielstand und in den Einstellungen – Node-Harness geprüft.
- Erste-Schritte-Karte im Quests-Tab (Ältester, Holz, Schrein) – implementiert, DOM nicht geprüft.
- `tests/ui_screens.py`: Screenshot-Set 852×393 mit Prüfungen für iOS-Zoom, Überlauf, Höhle und Truhe – implementiert, hier nicht ausgeführt.
- **Messmodus (0.99.16):** `js/engine/performance.js` 0.2.0 misst Wanduhr-Frames (die alte `dt` war auf 1/30 gedeckelt), p95, lange Bilder, Stalls, Heap mit Grenze, Lade- und 3D-Zeit, Chunks, Qualitaet und Touch bis zum naechsten Schritt. `3d/js/perf-overlay.js` ist nur noch die Bruecke; eine Box fuer 2D/3D, JSON-Export. Die eigene Anzeige wird von der Bildzeit abgezogen, damit sie nicht als Spielbild zaehlt. Fehlende Browserwerte stehen als `null` mit Grund. `tests/device_metrics.py` 14/14.

## 3. Noch offene Funktionen

- **iPhone-/Safari-Test** (2D, Lite, 3D, Touch, fps, Speicher) – offen, kein Geraet verfuegbar. Headless-Chromium ersetzt das nicht.
- **"Ganze Karte" auf schwachen Geraeten:** Die 100-Kachel-Baseplate laedt rund 150 Chunks (183–236 Draw-Calls, ~300k Dreiecke in der VM). Auf dem iPhone messen; bei Ruckeln die Chunk-Zahl oder den Kartenausschnitt senken.
- **Eigene GLB-Modelle:** Statische Modelle laufen unveraendert ueber `GLB3D` (`3d/js/glb3d.js`, `SW.Assets3D.preloadGLB`, `3d/assets/models/`). Geriggte Figuren laufen getrennt ueber `GLTFLoader` und `3d/js/rig3d.js`. Noch offen: 16 Clips statt sechs, Sprung/Klettern beim Spieler, Walk/Run fuer NPCs in der Welt, Death-Bodenkontakt, Waechter/Moench/Schatten mit eigenen Koerpern, Draco/Meshopt, iPhone-Messung.
- **Balance-Feinschliff** – offen.
- **Schmale Wege / weicher Bodenuebergang** – geplant, nicht umgesetzt.

## 4. Geänderte und neue Dateien (aktueller Stand)

Stand 0.99.20. Alle Script-Tags in `index.html` tragen `?v=0.99.20`; der Service Worker benennt seinen Cache nach der Version aus `js/config.js`.

| Pfad | Zweck |
|---|---|
| `js/config.js` | Version 0.99.17; EN-Texte fuer die drei Spezialquests |
| `data/quests.json` | **0.99.17**: `sm_will`, `sw_escape`, `km_enlightenment` |
| `js/quests.js` | **0.99.17**: Abschluss meldet die Spezialquest an `SW.Skills.markSpecialQuest` |
| `js/skills.js` | **0.99.17**: Anzeige nennt die Quest beim Namen (`req_special_quest`) |
| `js/lang-de.js` | **0.99.17**: DE-Texte fuer die drei Spezialquests |
| `tools/validate_data.py` | **0.99.17**: prueft jedes `quest`-Feld der Spezialskills |
| `3d/js/models.js` | **0.99.17**: `M.figureKind`, Oni vor Waechter, `colorOf` gleich |
| `3d/js/world3d.js` | **0.99.17**: `enemyKey` nutzt `figureKind` statt eigener Regex-Kette |
| `index.html` | **0.99.17**: `?v=0.99.17` |
| `tests/special_skills_runtime.js` | **neu 0.99.17**: drei Quests, Freischaltung, Save/Load, keine Doppelbelohnung |
| `tests/special_skills_regression.py` | **neu 0.99.17**: Geber, Ziele, Stufe, EN/DE, Hook |
| `tests/enemy_model_map.js` | **neu 0.99.17**: Oni/Waechter-Zuordnung |
| `3d/assets/models/STANDARDS.md` | **neu 0.99.17**: Modellstandard und Bauplan `house_a_kit` |
| `3d/ANIMATION_PILOT.md` | **neu 0.99.17**: technische Pruefung, Entscheidungen offen |
| `WORLD_CONTENT_GAPS.md` | **neu 0.99.17**: Regions- und Questluecken |
| `3d/js/rig3d.js` | **neu 0.99.20**: GLTFLoader-Pfad, Skelettklone, Mixer, Idle/Walk/Run/Attack/Hit/Death, Freigabe |
| `3d/js/three-global.js` | **neu 0.99.20**: ES-Bruecke `three` -> `window.THREE` fuer den GLTFLoader |
| `3d/js/world3d.js` | **0.99.20**: geriggte NPCs/Gegner, Hit/Death, `Rig3D.tick` und `dispose` |
| `3d/js/scene.js` | **0.99.20**: Oni-Arena mit Rig, Attack/Hit/Death, Materialschutz beim Bosswechsel |
| `3d/loader.js` | **0.99.20**: `rig3d.js` laden, Figuren vor dem Weltaufbau vorladen |
| `index.html` | **0.99.20**: Importmap `three` -> `3d/js/three-global.js`, `?v=0.99.20` |
| `sw.js` | **0.99.20**: Rig-Dateien und GLTFLoader offline vorladen |
| `3d/assets/models/pilot_npc.glb` | **neu 0.99.20**: 20 Knochen, 6 Clips, 216 Tris |
| `3d/assets/models/pilot_bandit.glb` | **neu 0.99.20**: 20 Knochen, 6 Clips, 240 Tris |
| `3d/assets/models/pilot_oni.glb` | **neu 0.99.20**: eigener Koerper, 20 Knochen, 6 Clips, 264 Tris |
| `tools/make_pilot_rigs.py` | **neu 0.99.20**: GLB-Generator fuer die vier Pilotfiguren, ohne Fremdbibliothek |
| `3d/assets/models/pilot_player.glb` | **neu 0.99.20**: Spieler, 20 Knochen, 6 Clips, 264 Tris |
| `tools/verify_rig_glb.py` | **neu 0.99.20**: Skelett, Weights, Clips, Material, Fuss, Budget, Statik-Regression |
| `tests/rig_runtime.py` | **neu 0.99.20**: 6 Clips, Wechsel, 6/12 Figuren, eigenes Skelett, 20x laden/freigeben |
| `tests/rig_world.py` | **neu 0.99.20**: Figuren in der Welt, Idle, 2D-Fallback, Rueckkehr |
| `tests/rig_visual.py` + `.html` | **neu 0.99.20**: 72 Posen, Uebergaenge, Richtungen, 1–12 Figuren, Kontaktblaetter |
| `tests/rig_game_validation.py` | **neu 0.99.20**: Spielzustaende inkl. Death, Prioritaet, Performance, Freigabe |
| `tests/workshop_rig_validation.py` | **neu 0.99.20**: Import, Clips, Export-Sperre, statischer Export, 109 Checks |
| `3d/VALIDATION_2_1.md` | **neu 0.99.20**: Abschlussbericht Phase 2.1 |
| `tests/rig_harness.html` | **neu 0.99.20**: Testseite fuer den Laufzeit-Test |
| `editor/js/anim-preview.js` | **neu 0.99.20**: Clip-Liste, Mixer, Play/Pause/Stop, Export-Sperre |
| `editor/js/io/import-gltf.js` | **0.99.20**: Animationen behalten und zurueckgeben |
| `editor/js/main.js` | **0.99.20**: Rig-Import, Knochennamen erhalten, Vorschau verdrahten |
| `editor/js/ui/export-flow.js` | **0.99.20**: Export fuer Riggs sperren, statisch unveraendert |
| `js/engine/core.js` | **neu 0.99.14**: Lebenszyklus, Startpruefung, zentrale Fehler, `dispose` |
| `js/engine/systems.js` | **neu 0.99.14**: Systemregister, Update/ Render je System abgesichert |
| `js/engine/pause.js` | **neu 0.99.14**: Pausen-Stapel, `SW.paused` als Getter/Setter |
| `js/engine/loop.js` | **neu 0.99.14**: eine RAF-Schleife, Uhr, `start/stop/restart`, Metriken |
| `js/main.js` | **0.99.14**: Engine-Start, `step` als System, Loader-Pause; **0.99.15**: Renderer/Perf/Scenes, `World3D.tick` in der Hauptuhr; **0.99.16**: Zeitmarken fuer Loader/3D, Touch-Messung |
| `js/ui.js` | **0.99.14**: Menue nutzt `pause('menu')`/`resume('menu')` |
| `js/combat.js` | **0.99.14**: Kampf nutzt `pause('combat')`/`resume('combat')` |
| `js/dialog.js` | **0.99.14**: Dialog nutzt `pause('dialog')`/`resume('dialog')` |
| `js/title.js` | **0.99.14**: Titel nutzt `pause('title')`/`resume('title')` |
| `js/quests.js` | **0.99.14**: Quests nutzen `pause('quests')`/`resume('quests')` |
| `js/shops.js` | **0.99.14**: Shop nutzt `pause('shop')`/`resume('shop')` |
| `js/inscriptions.js` | **0.99.14**: Inschriften nutzen `pause('inscription')`/`resume('inscription')` |
| `js/arena3d.js` | **0.99.14**: setzt `SW.paused` nicht mehr zwangsweise auf false |
| `3d/loader.js` | **0.99.14**: Pflichtmodule nach dem Laden pruefen (`World3D.dispose`, Modelle, Kollision); **0.99.16**: Zeitmarken fuer den 3D-Start |
| `3d/js/world3d.js` | **0.99.14**: `dispose()`; **0.99.15**: Hauptuhr (`tick`), WebGL-Kontextverlust und Wiederaufbau; **0.99.16**: `qualityDebug()` |
| `3d/js/particles3d.js` | **0.99.14**: `dispose()` fuer Punkte und Textur |
| `3d/js/phys3d.js` | **0.99.14**: `debrisDetach()` fuer Truemmer-Mesh |
| `js/weather.js` | **0.99.14**: `detach()` gibt Gruppe und Materialien frei |
| `tests/engine_contract.py` | **neu 0.99.14**: Lebenszyklus, Schleife, Pausen-Stapel |
| `tests/pause_stack.py` | **neu 0.99.14**: Menue und Shop pausieren mit Grund |
| `tests/style_switch.py` | **neu 0.99.14**: 3D aus, Canvas weg, 3D wieder auf |
| `js/engine/quality.js` | **neu 0.99.15**: Stufe, DPR-Grenze, Budget |
| `js/engine/scenes.js` | **neu 0.99.15**: Szene `title/world/interior/combat/arena` |
| `js/engine/worldquery.js` | **neu 0.99.15**: Hoehe, Boden, Kollision, Region, Nav |
| `js/engine/physics.js` | **neu 0.99.15**: Fassade vor Jolt und Collide3D |
| `js/engine/renderer.js` | **neu 0.99.15**: Fassade vor Render2D/World3D; **0.99.16**: Draw/Tri oder Grund fuer n/a |
| `js/engine/inputmap.js` | **neu 0.99.15**: Aktionen auf Tasten |
| `js/engine/assets.js` | **neu 0.99.15**: Fassade vor Assets3D |
| `js/engine/audio.js` | **neu 0.99.15**: Fassade vor Audio |
| `js/engine/animation.js` | **neu 0.99.15**: Clips und Uhr |
| `js/engine/performance.js` | **neu 0.99.15**: FPS, Frame-Zeit, Budget; **0.99.16**: echte Wanduhr-Frames, p95, Heap-Grenze, Ladezeiten, Chunks, Qualitaet, Touch, Box und JSON-Export |
| `js/engine/ecs.js` | **neu 0.99.15**: Entities, Komponenten, Systeme (keine Migration) |
| `tests/engine_layers.py` | **neu 0.99.15**: 14 Pruefungen fuer die Fassaden |
| `tests/context_loss.py` | **neu 0.99.15**: WebGL-Kontextverlust und Wiederaufbau |
| `3d/js/perf-overlay.js` | **0.99.16**: nur noch Bruecke auf `SW.Perf`; keine zweite Box |
| `tests/device_metrics.py` | **neu 0.99.16**: 13 Pruefungen fuer Messmodus, echte Spitze, Selbstanzeige, n/a-Werte, 2D/3D, Touch und Export |
| `css/main.css` | **0.99.13**: Zelda-UI, 65-%-Knoepfe, Kartenrahmen, HUD-Ausblendung |
| `js/ui.js` | **0.99.13**: Kartenfit, X-Knopf, Kartentitel, HUD-Klasse |
| `3d/js/world3d.js` | **0.99.13**: Baseplate 100, Chunk-Ring fuer "Ganze Karte" |
| `tests/regression.py` | **0.99.13**: Karten-, X-Knopf- und Deckkraftpruefungen |
| `extra/` | **0.99.13**: Archivdateien, werden vom Spiel nicht geladen |
| `js/world.js` | 3D-Kollisionsflaeche des Hauses, Tuerkanal, Raumzustand |
| `js/player.js` | 3D: zentrale Kollision, NPC-Koerper, Innenraumboden |
| `js/shops.js` | NPC-Standortpruefung, Wohnsitze, Tagesablauf, `auditSpawns`/`validate` |
| `js/quests.js` | Questangebote vor Bauprojekten, fehlende Questgeber abgesichert |
| `js/village.js` | nur freigeschaltete/gebaute Projekte anzeigen |
| `js/render.js` | 2D-Regionsuebergaenge in alle Richtungen, Pixel und Lite |
| `js/menus.js` | Sichtweite nur im 3D-Stil |
| `js/towers.js` | Turmsockel aus der tiefsten Gelaendestelle, Fundament |
| `3d/loader.js` | laedt `assets3d.js` und `collide3d.js` mit |
| `3d/js/world3d.js` | Modelle, Kollisionen, Innenraeume, Questmarker, Details, kein Laser; `refreshGlb` |
| `3d/js/models.js` | chinesische Modellbibliothek (16 neue Sorten) |
| `3d/js/assets3d.js` | zentrale Asset-Pipeline `SW.Assets3D`, GLB-Vorladen, Nachlade-Refresh |
| `3d/js/glb3d.js` | **neu 0.99.8**: eigener GLB-Leser `SW.GLB3D` ohne GLTFLoader |
| `3d/assets/models/models.json` | **neu 0.99.8**: Liste der eigenen Modelle je Sorte |
| `3d/assets/models/torii.glb` | Beispielmodell (124 Dreiecke, 2 Materialien) |
| `tools/verify_glb0998.py` | **neu**: Pruefung des GLB-Laders (13 Pruefungen) |
| `3d/js/collide3d.js` | **neu 0.99.9**: zentrale 3D-Kollision `SW.Collide3D`, jetzt mit Mesh-Collidern |
| `3d/js/glbcollide3d.js` | **neu 0.99.9**: liest `COL_*` und Extras aus GLBs |
| `3d/js/lod3d.js` | LOD-Cache und Freigabe |
| `3d/js/fx3d.js` | Laser-Effekte entfernt (Lichtsaeulen) |
| `assets/images/world/world-region-transitions.svg` | neu erzeugter Uebergangsatlas (256x256, 16 Zellen) |
| `tools/build_region_transitions.py` | `--svg`-Modus, korrigierte Zellgeometrie |
| `tools/shot_099.py` | **neu**: Sichtpruefung, schreibt `artifacts/099-*.png` |
| `tests/world099_regression.py` | **neu**: 24 Pruefungen fuer 0.99.0 |
| `editor/js/tools/separate.js` | Vertex-Wiederverwendung beim Trennen (Meshy-Speicher) |
| `editor/sw.js` | Cache `werkstatt-0.1.6` |
| `tests/regression.py` | Hausgroesse an die neue Modellbibliothek angepasst |
| `sw.js` | neue 3D-Dateien in der Vorabliste |

## 5. Lieferstatus

- **Implementiert:** ja (0.99.0).
- **Geprueft:** Headless-Chromium auf der Cloud-VM und iPhone am 12.12.2026 (iOS 18.6.2, Safari, 2D und 3D); Ergebnisse in Abschnitt 6.
- **Nicht geprueft:** echte GPU-Leistung auf anderen Geraeten, Speicher (Safari liefert keinen Heap), Display-Latenz.

## 6. Testergebnisse

**Phase 1 (0.99.17, 13.12.2026, Node/Python ohne Browser)**

| Pruefung | Ergebnis |
|---|---|
| `tests/special_skills_runtime.js` | **PASS**: 3/3 Quests, Freischaltung, Speichern/Laden, genau eine Belohnung |
| `tests/special_skills_regression.py` | **PASS**: Geber, Ziele, Stufe, EN/DE-Texte, Abschluss-Hook |
| `tests/skilltree_phase24.py` | **PASS**: 63 passiv, 20 aktiv, 10 spezial; Kosten unveraendert (182 SP / 202 Essence) |
| `tests/enemy_model_map.js` | **PASS**: `boss_oni` -> oni, Waechter bleibt Waechter, Welt nutzt `figureKind` |
| `node --check` (quests, skills, config, models, world3d) | OK |
| `data/bundle.js` neu gebaut | 9 Dateien, 165 KB |
| Offen | Browser-/CI-Lauf (Playwright fehlt lokal), iPhone, Sichtpruefung des Oni |

**Nachtest 0.99.16 – Messmodus (12.12.2026, Chromium headless, 852x393, Cloud-VM, SwiftShader, kein Geraetetest)**

| Pruefung | Ergebnis |
|---|---|
| `tests/device_metrics.py` (neu) | **14/14**: Schema, sichtbare Box, echte Spitze ueber dem 1/30-Deckel, Selbstanzeige der Box, Heap/n-a, 2D- und 3D-Werte, Touch-Proxy, Ladezeiten (auch nach dem 3D-Wechsel), JSON-Export |
| `tests/engine_layers.py` | **14/14** |
| `tests/engine_contract.py` | **15/15** |
| `tests/style_switch.py` | **8/8** |
| `tests/context_loss.py` | **5/5** |
| `tests/world099_regression.py` | **26/26** (3D, Karte, Kollision, Innenraum) |
| `node --check` alle geaenderten JS-Dateien | OK |
| Offen | echte GPU auf anderen Geraeten, Speicher, Display-Latenz |

**Geraetetest 0.99.16 – Messmodus (12.12.2026, iPhone 14 Pro, iOS 18.6.2, Safari, Standalone, 852x393, echtes Geraet)**

Beide Exporte stammen aus einer Sitzung: 2D nach dem Laden, 3D nach dem Umschalten ohne Neuladen.

| Wert | 2D (20:12) | 3D (20:13) |
|---|---|---|
| fps / frameMs | 61 / 16.8 ms | 61 / 16.9 ms |
| p95 / worst | 20 / 86 ms | 19 / 627 ms |
| frames / longFrames / stalls | 1807 / 30 / 1 | 3211 / 92 / 3 |
| heap | `null` (Safari) | `null` (Safari) |
| draw / tri | `null` (Canvas-2D) | 212 / 333712 |
| Budget draw / tri | — | 180 / 260000, beide ueberschritten |
| Qualitaet | tier mid, dpr 2, Schatten an | Three: tier low, dpr 1.1, Schatten aus |
| Chunks | `null` (3D aus) | 157 geladen, 0 offen, view 3 |
| Loader / 3D-Laden | 7.3 s / — | 5.5 s / 5.1 s |
| Touch, Ereignis bis Schritt | ø 1.8 ms, max 7 ms | ø 0.5 ms, max 45 ms |
| Kollisionskoerper | 0 | 962 |

**Selbstanzeige:** p95 bleibt bei 20 ms (2D) und 19 ms (3D), obwohl die Box in dieser Zeit rund 60- bis 100-mal zeichnet. Headless kostet eine Anzeige rund 140 ms. Waeren diese Anzeigen mitgezaehlt, laege p95 ueber 100 ms. In 2D gibt es 30 lange Bilder, weniger als die rund 60 Anzeigen. Die Box zaehlt sich also nicht mit. Der einzelne 627-ms-Wert in 3D faellt in die 3D-Ladezeit.

**Ausgefuehrt am 09.12.2026 (Chromium headless, 852x393, Cloud-VM, SwiftShader, kein Gerätetest)**

| Test | Ergebnis |
|---|---|
| `tests/visual_assets_smoke.py` | PASS (7 PNG-Atlanten, SVG, Modus, Offline-Liste) |
| `tests/sprite_assets_smoke.py` | PASS (299 Sprites, 5 WebP-Atlanten) |
| `tests/spritemix_regression.py` | PASS |
| `tests/room_tiles_regression.py` | PASS (Innenraeume, Moebel, Tueren unveraendert) |
| `tests/house_entry_regression.py` | PASS (Tuer, Schwelle, Seitenwand) |
| `tests/dialog_regression.py` | PASS (nach Zeitumbau der Schreibmaschine) |
| `tests/chop_regression.py` | PASS |
| `tests/shop_ui_regression.py` | PASS |
| `tests/pickup_regression.py` | PASS |
| `tests/world099_regression.py` (neu) | **24/24** |
| `tests/regression.py` Teil 1 | 34/34 |
| Teil 2 | 19/19 |
| Teil 3 | 26/26 (einzeln; im Sammellauf einmal Timeout des Daten-Validators unter Last) |
| Teil 4 | 19/19 |
| Teil 5 | 25/25 |
| Teil 6 | 33/33 |
| Teil 7 | 9/9 |
| Teil 8 | 16/16 |
| `tests/presentation_phase29.py` | 6/6 |
| `tests/exploit_regression.py` | PASS |
| `node --check` alle geaenderten JS-Dateien | OK |
| `python3 -m py_compile` Testdateien | OK |

**Nachkontrolle 0.99.3 (10.12.2026):** `world099_regression.py` 24/24, `regression.py 8` 16/16, `house_entry_regression.py`, `room_tiles_regression.py` und `dialog_regression.py` exit 0. Sichtpruefung: Regen (kleine Tropfen statt Balken), Haus, Hoehle und Halle mit sichtbarer Spielfigur (headless).

**Nachkontrolle 0.99.2 (10.12.2026):** `world099_regression.py` 24/24, `regression.py 8` 16/16 (Kamera-Grenzen auf -0,62 bis 1,35 angepasst), `house_entry_regression.py`, `room_tiles_regression.py` und `dialog_regression.py` exit 0. Sichtpruefung: Haus, Hoehle, Halle, Kamera hoch/runter (headless).

**Nachkontrolle 0.99.1 (10.12.2026):** `world099_regression.py` 24/24, `regression.py 8` 16/16, `house_entry_regression.py`, `room_tiles_regression.py` und `visual_assets_smoke.py` alle exit 0. Sichtpruefung: Wald bei Tag/Nacht, Dorf, Innenraum (headless, kein iPhone).

**Integrationstest 0.99.9 (11.12.2026, Chromium-Vorschau, Cloud-VM, SwiftShader)**

Getestet wurde ein vollständiges Editor-Haus (Fundament, Boden, drei Wände, Türrahmen, Dach) als `test-house.glb` im echten Spiellevel. Das Haus hatte 22 Meshes, 32 Knoten, 732 Dreiecke, 5 Materialien und 6 Collider (4 Box, 2 Mesh); Export/Reimport: **8/8**. Mit drei Klonen in der Welt: **18 GLB-Collider** (`glb:12`, `glb-floor:6`), **980 Collider** gesamt (vorher 962).

| Pruefung | Ergebnis |
|---|---|
| Boden begehbar | Boden oben `1.8876424`, Gelaende `1.5151678`; `snapGround()` = `1.8876424`; Schwelle `1.664758` |
| Tuer | Spieler passiert die Tuer; Hoehe steigt `1.35 → 1.65 → 1.89`; im Raum bis `y=1164.38` |
| Waende | Seite stoppt bei `x=896.95`; kein Durchlauf durch Aussenwand |
| Dach und Bauteile | Dach-Collider vorhanden; 22 benannte Meshes im GLB erhalten |
| 2D-Fallback | nach `GLBCollide3D.clear('glb')`: 962 Collider (`world:587`, `world-roof:375`), Waende blocken, Tuer frei; 2D-Boden `null` |
| Normale Welt | 962 Collider, keine GLB-Tags; 2D-Wand blockt, 2D-Tuer frei; keine JS-Fehler |
| Performance normal | 91–100 Draw-Calls, 249.688–256.022 Dreiecke, ca. 51–65 MB JS-Heap |
| Meshy-Pflanze | 43.546 Dreiecke, 41.704 Vertices, 13 lose Teile; Trennen 13 Teile, Hoehe 2 Teile; Export jeweils **8/8** |
| Gebaeude-Trennung | Hoehe: 11 Teile, 21 Meshes, 516 Dreiecke, **8/8**; Material: 2 Teile, **8/8** |

**Beim Integrationstest gefunden und behoben**
- `extractTriangles` in `editor/js/tools/separate.js` kopierte jeden Quell-Vertex bei jedem Dreieck. Nach dem Trennen der Meshy-Pflanze waren es 130.638 statt 41.704 Vertices (3×). Jetzt wird jeder Quell-Vertex einmal kopiert; danach exakt 41.704 Vertices, Export 8/8.
- Mesh-Collider hielten den Spieler an internen Dreieckskanten der AABB fest; der Ausgang wird jetzt aus der AABB geschoben. Begehbare Collider mit `blocks:'none'` blockieren nicht mehr.
- Wird eine GLB-Datei erst nach dem 9-s-Zeitlimit fertig, baut `refreshGlb` die sichtbaren Chunks einmal neu; sonst fehlten Klone und Collider bis zur naechsten Spielerbewegung.
- Keine neuen Funktionen; die 2D-Box bleibt zusätzlich als Fallback für Gebäude ohne GLB-Klon.

**Nachtest 0.99.15 – Engine-Fassaden und Kontextverlust (11.12.2026, Chromium headless 852x393, Cloud-VM, SwiftShader, kein Geraetetest)**

| Pruefung | Ergebnis |
|---|---|
| `tests/engine_layers.py` (neu) | **14/14**: Qualitaet, Szenen, Renderer, WorldQuery, Physics, InputMap, Assets, AudioBus, Animation, ECS, Perf, Engine.health |
| `tests/context_loss.py` (neu) | **5/5**: `WEBGL_lose_context` stoppt die Welt, Restore baut neu auf, 962 Collider |
| `tests/world099_regression.py` | **26/26** (3D, Innenraum, Karte, keine JS-Fehler) |
| `tests/style_switch.py` | **8/8** (3D aus, Dispose, 3D wieder auf) |
| `tests/regression.py` Teil 8 | **16/16** (3D, Kamera, Klettern, 2D/2,5D) |
| `tests/regression.py` Teil 1 | **38/38** (Speichern/Laden, Quests, Inschriften, Karte, UI) |
| `node --check` alle geaenderten JS-Dateien | OK |
| Offen | ECS-Migration, gemeinsame 3D-Uhr, iPhone/GPU, fuenf Stilwechsel mit Heap-Messung |

**Nachtest 0.99.14 – Engine-Kern (11.12.2026, Chromium headless 852x393, Cloud-VM, SwiftShader, kein Geraetetest)**

| Pruefung | Ergebnis |
|---|---|
| `tests/engine_contract.py` (neu) | **15/15**: Startpruefung, eine Schleife, stop/start, Pausen-Stapel, `SW.paused`-Kompatibilitaet, Dispose ohne Modul |
| `tests/pause_stack.py` (neu) | **8/8**: Menue und Shop oeffnen/schliessen, benannter Grund bleibt bei `SW.paused=false` |
| `tests/style_switch.py` (neu) | **8/8**: 3D auf, `dispose`, Canvas weg, Hauptschleife laeuft, 3D erneut auf, 962 Collider wieder da |
| `tests/world099_regression.py` | **26/26** (nach Einbindung der Engine; 3D, Kollisionen, Karte, keine JS-Fehler) |
| `tests/regression.py` Teil 1 | **38/38** (inkl. Speichern/Laden, Quests, Inschriften, Karte, UI) |
| `tests/regression.py` Teil 6 | **33/33** (Kampf, Bossphasen, Arena-Start, keine JS-Fehler) |
| `tests/regression.py` Teil 8 | **16/16** (3D, Stilwechsel, Kamera, Klettern, keine JS-Fehler) |
| `tests/dialog_regression.py` | **18/18** (Szene pausiert, Ende oeffnet Menue, keine JS-Fehler) |
| `tests/shop_ui_regression.py` | **9/9** (Shop, unterbrochener Stilwechsel) |
| `node --check` alle geaenderten JS-Dateien | OK |
| Offen | 3D hatte hier noch eine eigene RAF (in 0.99.15 geloest); fuenf Stilwechsel mit Heap-Messung nicht gelaufen; iPhone/GPU nicht geprueft. |

**Nachtest 0.99.13 – UI, Karte, Baseplate (11.12.2026, Chromium headless 852x393, kein Geraetetest)**

| Pruefung | Ergebnis |
|---|---|
| UI-Sicht | Startbildschirm, Menue, Inventar, Skills, Skilltree, Quests, Journal, Einstellungen, Shop und HUD in 852x393 und 1600x748 gesichtet; Dialoge unveraendert. |
| Karte | Canvas 667x297 in Panel 691x393 (852x393) und 1398x652 in 1422x748; vollstaendig im Rahmen, X 52/56 px, Trefferpunkt auf X. |
| Knoepfe | Inaktiver Tab: `rgba(26,35,45,0.65)`, Text `rgb(239,228,200)`, Serif. |
| Baseplate | `mapDebug().cut=100`; 152 Chunks, `cover=104`; Karte gebaut und sichtbar; keine JS-Fehler. |
| Tests | `world099` **26/26**; `regression.py` Teil 1 **38/38**, Teil 3 **26/26**, Teile 7+8 **19/19**, Teil 9 **22/22**, Teil 10 **14/14**; `pickup` **7/7**; `visual_assets_smoke` und `sprite_assets_smoke` PASS. |
| Offen | iPhone/Safari/GPU; "Ganze Karte" laedt ~150 Chunks (183–236 Draw-Calls, ~300k Dreiecke in der VM). |

**Nachtest 0.99.12 – Innenraum und Fundamente am Hang (11.12.2026, Chromium-Vorschau)**

Dasselbe Testhaus wurde im Editor neu gebaut (Fundament, Boden, drei Wände, Türrahmen, Dach): 32 Knoten, 22 Meshes, 732 Dreiecke, 5 Materialien, 6 Collider, 74.924 Byte; Export/Reimport **8/8**. Danach `house_b` auf das GLB gemappt, drei Klone in der Welt.

| Pruefung | Ergebnis |
|---|---|
| Tuer, alter Stopp | Weg frei. Beide Tuerraender laufen hinein: links bis `y=1163.28` (Bett, normale Moebelkollision), rechts bis `y=1161.62` (Rueckwand); Mitte bis `y=1161.67`. Kein Stopp mehr bei `y=1164.38`. |
| Moebelkollision | Barrel (`x=897.5, z=1164.4`) und Schrank (`x=901.65, z=1164.4`) blocken weiter; Mittelgang `x=900` frei. Seitenwand stoppt aussen bei `x=896.83`. |
| Laden im Raum | Spieler in der Raummitte, `entered=false`, 3D: `trackRooms()` setzt `entered=true`, `solidAt=false` – kein Festsitzen. |
| GLB-Boden und Innenraum | GLB-Bodenplatte `2.28`; Innenraum-Boden und Moebel folgen (`roomFloorAt=2.38`). |
| Fundamente | 3 Klone, 18 GLB-Collider (`glb:15`, `glb-floor:3`), 9 Trittstufen; 989 Collider gesamt (`world:587`, `world-roof:375`). |
| Starkes Gefaelle | Haus bei `x=5089, y=4433`: Gelaende `4.89..7.81` (2,92 m). Fundament 5,84 × 2,92 × 4,88, unten `4.81`, oben `7.73`; 5 Stufen `6.47..8.43`. Spieler laeuft von `z=6.04` ueber die Stufen auf `z=8.43` und bis `y=4433.67`; `entered=true`. |
| 2D-Fallback | `GLBCollide3D.clear('glb')` + Stufen entfernt: 962 Collider (`world:587`, `world-roof:375`), 2D-Boden `null`, Wand blockt, Tuer frei. |
| Normale Welt | 962 Collider, keine GLB-Tags, keine Fundamente/Stufen, keine JS-Fehler; Innenraum begehbar, Moebel blocken. |
| Skalierung | GLB-Gebaeude werden jetzt genau auf Grundriss und Hoehe der Struktur skaliert (vorher Breite/Tiefe doppelt). Waende bei `x=897.26/902.74` statt `895.46/904.54`. |

**Behoben in 0.99.12**
- `js/world.js`: Barrel und Schrank im Standardhaus stehen an der Seitenwand (`x=0.22` bzw. `s.w-1.66`), nicht mehr in der Tuerflucht. Moebelkollisionen bleiben.
- `js/world.js`: `trackRoom()` setzt `entered` im 3D-Stil, sobald der Spieler im Raumrechteck steht. Nach Laden/Teleport sitzt er nicht mehr im vollen 3D-Grundriss fest.
- `3d/js/world3d.js`: GLB-Gebaeude stehen auf dem hoechsten Gelaendepunkt unter dem Modell; ein automatisches Fundament fuellt bis zum tiefsten Punkt. Kein Schweben, kein versunkenes Fundament.
- `3d/js/world3d.js`: Bis zu 8 Trittstufen (0,55 m je Stufe, max. 4,4 m) vor der Tuer, wenn das Fundament hoeher als das Vorland ist.
- `3d/js/world3d.js`: GLB-Gebaeude werden auf den Strukturgrundriss skaliert (nicht mehr doppelt). Der Innenraum uebernimmt die GLB-Bodenplatte und wird nach spaetem GLB-Laden einmal neu gebaut.
- `3d/js/world3d.js`: Die 2D-Fallback-Daecher liegen auf der angehobenen GLB-Basis; die Fallback-Waende reichen weiter bis zum tiefsten Punkt.
- `tests/house_entry_regression.py` prueft jetzt die Tuerflucht auf den ersten 2,6 m an beiden Raendern und dass die Moebel weiterhin solide sind. Der Test laeuft jetzt mit Playwright 1.66 und Chromium 160: **12/12 PASS**, Exit 0. Dafuer waren die Chromium-Systemlibs aus `tests/chromium_deps.sh`, ein Fontconfig mit den Cache-Fonts und `HOME` mit `ms-playwright` noetig.

**Nachtest 0.99.12 – mehrere Gebäude (11.12.2026, Chromium-Vorschau)**

Drei verschiedene Editor-Modelle, je 516 Dreiecke, 14 Meshes, 8 Collider, rund 74,9 KB, Export ok:

| Struktur | Modell | Soll (B × H × T) | Gemessene Modell-AABB | Abweichung |
|---|---|---|---|---|
| `house_b`, 6 × 5 | 6 × 6 | 5,76 × 6,48 × 4,80 | 5,76 × 6,48 × 4,80 | 0 / 0 / 0 |
| `house_a` (Hütte), 4 × 4 | 4 × 4 | 3,84 × 5,67 × 3,84 | 3,84 × 5,67 × 3,84 | 0 / 0 / 0 |
| `hall_big`, 9 × 6 | 9 × 6 | 8,64 × 6,48 × 5,76 | 8,64 × 6,48 × 5,76 | 0 / 0 / 0 |

Die AABB wurde aus dem Klon in der Szene gemessen, nicht aus dem Collider. Die Skalierung passt also bei drei verschiedenen natürlichen Modellgrößen exakt auf den jeweiligen Grundriss und die Strukturhöhe. Die alte Formel hätte Breite und Tiefe verdoppelt.

Tueren: `house_b` begehbar (Start 1,2 m vor der Tuer), Hütte begehbar (Start 4,5 m vor der Tuer, also vor der Treppe), Halle begehbar (Start 1,5 m). Ein Start 4 m vor der Halle lag in einem Camp-Hindernis; das ist kein Fehler der Halle.

**Gefundene Grenze der Testmodelle:** Die gedrehten Seitenwaende hatten **Box-Collider**. Deren Kollisionsboxen liegen im GLB achsenparallel (lang in X) und folgen der 90°-Drehung nicht; die sichtbare Wand und die Skalierung sind korrekt. Für gedrehte Waende sind **Mesh-Collider** noetig (so gebaut wie beim alten Testhaus). Das ist eine Collider-Grenze, keine Skalierungsabweichung.

**Grenzen des Tests**
- Die automatische Anhebung und das Fundament gelten fuer Editor-GLBs. Prozedurale Haeuser behalten ihre bisherige Platzierung (tiefster Punkt) und ihren 2D-Innenraum; sie wurden nicht umgebaut.
- Stufen sind auf 8 begrenzt (4,4 m). Steilere Klippen brauchen eine manuelle Treppe; das Testhaus am starken Gefaelle (2,92 m) ist erreichbar.
- Die Treppe reicht 5 × 0,52 m = 2,6 m vor die Tuer. Wer naeher als 2,6 m vor der Tuer startet, steht im Bereich der Stufen; der Anlauf muss von ausserhalb der Treppe kommen. Die Huette auf der steilen Boeschung ist von 4,5 m vor der Tuer begehbar.
- Fundament und Stufen sind ein grauer Steinblock, kein im Editor gestaltetes Bauteil. Die Breite ist der Tuerdurchgang + 0,3 m.
- Die GLB-Skalierung passt Breite und Tiefe getrennt an den Grundriss an; bei stark abweichenden Modellproportionen kann das Modell leicht verzerrt wirken.
- Gedrehte **Box-Collider** in GLBs werden im Spiel achsenparallel gelesen; die Kollision folgt der Drehung nicht. Für gedrehte Waende Mesh-Collider verwenden. Die Skalierung des sichtbaren Modells ist davon nicht betroffen.
- Die Meshy-Pflanze ist kein Gebäude (1 Material, keine Wand/Dach-Gruppen). Wand/Dach/Boden-Trennung wurde am Editor-Haus separat geprüft.
- Kein echtes iPhone/Safari, keine echte GPU; der Headless-FPS-Wert (1 fps, 0×0-Canvas) ist kein Performance-Nachweis. `house_entry_regression.py` lief 12/12; die übrigen Python-Regressionen wurden in dieser Shell nicht erneut ausgeführt.

**Was `world099_regression.py` prueft:** 39 NPC-Startplaetze frei, alle Questgeber vorhanden, 17 Wohnsitze, nachts 17/17 im Haus, kein NPC in Wand/Moebel, Tuerkanal frei; Dorfaeeltester (gesperrte Projekte unsichtbar, Quests vor Projekten, gebautes Projekt "abgeschlossen"); Sichtweite nur im 3D-Stil; 962 Kollisionskoerper, Waende blockieren, Tuer offen, Dach blockiert; Spieler laeuft nicht durch die Aussenwand; 29 Tuerme ohne Spalt; kein Riesenbaum; keine Laser-Effekte; Innenraum-Bodenplatte und Spieler darauf; 16 Modellarten und Asset-Pipeline; Uebergangszellen in alle vier Richtungen; keine Laufzeitfehler.

**Beim Testlauf gefunden und behoben**
- Schreibmaschine im Dialog hing an der Timer-Rate: im Pixel-Stil (~8 fps im Software-Renderer) brauchte eine Zeile ueber 15 s und `dialog_regression` lief in einen Timeout. Jetzt kommen die Zeichen aus der verstrichenen Zeit (32 ms je Zeichen). Kein Test abgeschwaecht.
- Lite-Modus zeigte am Materialrand eine gerade 50/50-Linie; der Lite-Zweig nutzt jetzt dieselbe gezackte Kante wie Pixel.
- Hausgroesse im Regressionstest war auf 3,8 festgenagelt; die Pruefung akzeptiert jetzt die groessere Modellhoehe (5,0-8,0).

**Nicht ausgefuehrt / nicht gueltig als Nachweis**
- iPhone/Safari, echtes Touch, fps und Speicher auf Geraet – **nicht getestet**.
- `tests/props_regression.py` – erwartet `/home/claude/props.png`, nicht in der CI, nicht aussagekraeftig.
- Pixel-Stil lief in der VM mit ~8 fps (auch mit dem Stand 0.98.0 gemessen: 8 fps). Das ist der Software-Renderer, kein neuer Fehler; auf echter GPU nicht gemessen.
- `tools/shot_099.py` schreibt `artifacts/099-*.png`; die Bilder sind Sichtpruefung, kein automatisierter Test.

## 7. Code-Audit 0.99.0 (Teil 2)

Jede Zeile ist durch eine Codestelle oder einen Test belegt. Nichts erfunden.

**Bestaetigte Fehler (behoben)**
- `3d/js/world3d.js` (alt, `buildProps`): 5 % aller Baeume wurden mit Faktor 3–4 skaliert ("Riesenbaeume") – der eine extrem grosse Baum.
- `3d/js/world3d.js` (alt): `fence`, `ruinwall`, `palisade`, `toriipost`, `lintel`, `cage`, `dummy`, `pillar` fielen auf das Hausmodell zurueck und standen als kleine Haeuser in der Welt.
- `js/world.js` (alt): die Hauskollision ausserhalb des Raums nutzte den 2D-Spritekoerper (untere 62 % der Flaeche), das 3D-Modell ist aber 0,9 × 0,9 gross – daher lief man in 3D durch Waende.
- `js/render.js` (alt): Uebergaenge nur an Ost/Sued, Atlaszellen 2/3 falsch aufgebaut, Spaltenzuordnung nur nach Achse, Regionsgrenzen ohne Materialpaar, Zackenlinie je Kachel neu – harte 50/50-Kanten und Flecken.
- `js/village.js` (alt): alle Bauprojekte wurden angezeigt, gesperrte mit Text "gesperrt".
- `js/quests.js` (alt): Bauprojekte standen vor den Questangeboten.
- `js/towers.js` (alt): Sockelhoehe nur aus der Gelaendehoehe in der Mitte, bei Hanglage entstand ein Spalt.
- `js/menus.js` (alt): Sichtweite war in allen Grafikstilen sichtbar.
- `js/shops.js` (alt): `free()` pruefte nur vier Nachbarkacheln – NPCs konnten in Waenden, Wasser oder anderen NPCs stehen.
- `3d/js/fx3d.js`: `Laser01.efk` wurde als Hieb-/Schusseffekt geladen; einzige lange, farbige Strahlgeometrie der Welt. Entfernt.
- `3d/js/lod3d.js`: vereinfachte Geometrien wurden nie freigegeben (Speicher wuchs).

**Wahrscheinliche Fehler / technische Risiken (offen)**
- `3d/js/phys3d.js`: die Jolt-Hoehenflaeche wird beim Chunkwechsel neu gebaut; der alte Koerper wird entfernt, aber ein laufender Raycast in genau diesem Frame ist nicht abgesichert (Risiko, nicht reproduziert).
- 3D-Kollision deckt Gebaeude, Daecher und Tuerme ab; Fels und Baum bleiben ueber die 2D-Kachelkollision gesperrt. Sehr grosse Objekte mit kleiner Kachel sind dadurch grob, aber nicht durchlaessig.
- Innenraum: das Aussenmodell wird per Nullskalierung der Instanz ausgeblendet. Nach einem Teleport ohne Frame kann es einen Frame spaeter zurueckkommen (Risiko, im Test nicht aufgetreten).
- Pixel-Modus zeichnet gruene Streifen ueber manchen Wasserflaechen – bestand schon vor 0.99.0 (A/B-Screenshot), nicht behoben.
- `tests/props_regression.py` erwartet `/home/claude/props.png` und ist nicht in der CI; Aussagekraft null.

**Fehlende Funktionen**
- Eigene GLB-Modelle (0.99.8): eigener Leser und Fallback stehen, Beispiel `torii.glb` liegt bei. Grenzen: hoechstens 40 Klone je Sorte, keine Animation, kein Skelett, kein Draco/Meshopt; Figuren bleiben prozedural.
- GLB-Collider (0.99.9): Box und Mesh werden gelesen; begehbare Mesh-Boeden tragen den Spieler. Grenzen: Mesh-Collider sind 2,5D (eine Hoehenspanne), ueber 2.000 Dreiecke wird die AABB-Box genutzt. Die 2D-Box bleibt als Fallback, damit Gebaeude ueber dem GLB-Klon-Limit nicht durchlaessig werden.
- Mehrere Raeume/Stockwerke je Gebaeude: das Innenraumsystem ist ein Raum je Gebaeude (wiederverwendbar, aber nicht unterteilt).
- NPC-Navigation ist ein Wegpunkt-System (Tuer, Innenplatz, Aussenplatz), kein freies Pathfinding.

**Sinnvolle spaetere Verbesserungen**
- LOD auch fuer Gebaeude (nicht nur Vegetation), Chunk-Streaming der Kollisionen, Texturatlas fuer Hauswaende.
- iPhone-Messung von fps, Ladezeit und Speicher; danach Schatten und Pixelverhaeltnis je Geraet feinjustieren.

## 8. Bekannte Fehler und Risiken

- iPhone/Safari seit 0.62 nicht bestaetigt; Headless-Chromium mit SwiftShader ist kein Geraetetest.
- 3D lief in der VM ohne GPU; Bild, Hoehen, Kollision und Logik sind geprueft, fps nicht.
- Die Welt ist mit ~250k Dreiecken im Blick und 962 Kollisionskoerpern schwerer geworden; auf alten Handys kann die Bildrate sinken.
- Eigene GLB-Häuser bekommen seit 0.99.12 ein automatisches Fundament und bis zu 8 Trittstufen. Prozedurale Häuser behalten die bisherige Platzierung. Bei Klippen über 4,4 m fehlt eine Treppe, und die Stufen sind nicht im Editor gestaltbar.
- Statusdatei heisst `PROJECT_STATUS.md`, Kap. 33.7 verlangt `Project_Status.md`; es gibt nur diese eine Datei.
- Messmodus: Safari liefert `performance.memory` nicht; der Wert steht dann als `null` mit Grund. Touch ist nur "Ereignis bis naechster Spielschritt"; Betriebssystem- und Display-Latenz sind im Browser nicht messbar. Canvas-2D hat keine Draw-Call-Zaehlung, daher `null` mit Grund.
- Messmodus: Ladezeiten beziehen sich auf die erste Ladung. Der Ladebildschirm erscheint beim 3D-Wechsel erneut; die erste Marke bleibt erhalten und `world.afterLoaderMs` bleibt positiv. Die 3D-Ladezeit steht getrennt unter `three`.
- 3D auf dem iPhone liegt ueber dem Budget: 212 Draw-Calls (Grenze 180) und 333712 Dreiecke (Grenze 260000), trotz Three-Stufe low mit dpr 1.1 und ohne Schatten.

## 9. Naechster Schritt

1. PR 1 (`diag/device-metrics-pr`) pruefen und mergen; CI mit `device_metrics`.
2. iPhone-Test erledigt am 12.12.2026 (iPhone 14 Pro, iOS 18.6.2): Werte in Abschnitt 6. Offen bleiben Speicher (Safari liefert keinen Heap) und Display-Latenz.
3. Danach Messwerte auswerten und ueber Qualitaetsregelung und festen Schritt entscheiden.
4. Release-Tag erst nach dem Geraetetest setzen. Die ECS-Migration bleibt ein eigener Schritt.

## 10. Fortsetzungshinweise

- Einstieg: `js/main.js` → `js/world.js` (Welt), `js/render.js` (Zeichnen), `js/ui.js` (HUD/Karte), `js/menus.js` (Menüs).
- Wege ändern: `ROAD_LINES` in `js/world.js` und die `roads`-Polylinien in `js/layout-*.js`; danach `?v=` für `world.js`, `ui.js` und `index.html` erhöhen.
- Neue Datei immer mit `?v=`-Erhöhung in `index.html`; `*-data.js` bleiben JS, kein JSON.
- Prüfskripte: `tests/regression.py` (Teile 1–8), `tools/validate_data.py` für Datenkonsistenz; `tests/chromium_deps.sh` holt die Chromium-Systemlibs.
- Keine Umstrukturierung der Ordner; Version in `js/config.js` bei jedem sichtbaren Change erhöhen.

---

# Changelog (neueste oben)

World 0.99.17 – Spezialskills, Oni-Modell und Vorarbeit (13.12.2026)

- **P1-13:** Drei Quests `sm_will`, `sw_escape`, `km_enlightenment` schalten `sm_s3`, `sw_s2`
  und `km_s3` frei. Abschluss meldet sich genau einmal an `SW.Skills`; die Skillanzeige
  nennt die Quest beim Namen. Belohnungen und Ziele in `data/quests.json`.
- **P1-14:** `SW.Models.figureKind` ist die eine Zuordnung. `boss_oni` erhaelt den Oni,
  `boss_warden` bleibt der Waechter; die offene Welt nutzt dieselbe Funktion.
- **P3-01:** `3d/assets/models/STANDARDS.md` mit Einheiten, Rastern, Benennung, Collidern,
  Budgets, Bauteilkatalog und Bauplan `house_a_kit` (ca. 900 Tris).
- **P4-01:** `3d/ANIMATION_PILOT.md` beantwortet Leser, Werkstatt und minimalen Eingriff.
  Kein Animationscode; drei Entscheidungen warten auf Freigabe.
- **Phase 4:** `WORLD_CONTENT_GAPS.md` bestaetigt 20 Regionen ohne Raum, korrigiert
  „5 ohne Schrein“ auf 10 (Block 20–24 plus 7, 26–29) und „4 ohne POI“ auf 5.
- **Tests:** `special_skills_runtime` und `enemy_model_map` laufen in der CI;
  `special_skills_regression` prueft Daten und Texte. Browser und iPhone nicht geprueft.

World 0.99.16 – Messmodus fuer echte Geraete (12.12.2026)

- **Eine Messstelle:** `js/engine/performance.js` 0.2.0 sammelt FPS, echte Wanduhr-Bildzeit,
  p95, Worst, lange Bilder, Stalls, Heap mit Grenze, Lade- und 3D-Zeit, Chunks,
  Qualitaetsstufe und Touch. `Perf.frame` misst nicht mehr das auf 1/30 gedeckelte `dt`.
- **Anzeige:** `3d/js/perf-overlay.js` ist nur noch eine Bruecke; die Box erscheint in
  2D und 3D, mit JSON-Knopf. `?metrics=1` zeigt sie sofort.
- **Export:** Snapshot `sw:'metrics', v:1` als Datei. Fehlende Browserwerte stehen als
  `null` mit Grund; Safari-Heap und echte Touch-Latenz werden nicht erfunden.
- **Ladezeiten:** Die erste Ladezeit bleibt erhalten, wenn der 3D-Wechsel den
  Ladebildschirm erneut zeigt; `world.afterLoaderMs` bleibt positiv.
- **Tests:** `tests/device_metrics.py` **14/14** in der CI; `engine_layers` 14/14,
  `engine_contract` 15/15, `style_switch` 8/8, `context_loss` 5/5, `world099` 26/26.
- **Geraetetest 12.12.2026:** iPhone 14 Pro, iOS 18.6.2, Safari: 2D 61 fps, p95 20 ms;
  3D 61 fps, p95 19 ms, 212 Draw-Calls und 333712 Dreiecke (ueber Budget). Werte in Abschnitt 6.

World 0.99.15 – Engine-Fassaden, Szenen, Kontextverlust und ECS-Grundlage (11.12.2026)

- **Fassaden:** `SW.Renderer`, `SW.WorldQuery`, `SW.Physics`, `SW.Scenes`, `SW.Quality`,
  `SW.InputMap`, `SW.Assets`, `SW.AudioBus`, `SW.Animation`, `SW.Perf` und `SW.ECS`.
  Sie leiten an die vorhandenen Systeme weiter; es gibt keine zweite Welt, Physik oder
  Audio-Engine.
- **Anbindung:** `main.js` zeichnet ueber `SW.Renderer` und speist `SW.Perf`; `player.js`
  fragt `SW.Physics.groundAt` (Jolt, Collide3D, Hoehe in gleicher Reihenfolge); Titel,
  Loader, Innenraum, Kampf und Arena setzen `SW.Scenes`; `main.resize` nutzt die
  DPR-Grenze aus `SW.Quality`.
- **Hauptuhr:** `World3D.drawFrame` ist die reine Bildarbeit; `main.step` ruft nach dem
  Zeichnen `World3D.tick(now)`. Die eigene 3D-RAF startet nur, wenn die Engine nicht
  laeuft (Fallback). Die Arena behaelt ihre Schleife.
- **Kontextverlust:** `World3D` stoppt bei `webglcontextlost` und baut bei
  `webglcontextrestored` neu auf. Die alten Context-Listener werden vor
  `forceContextLoss()` entfernt; der neue Aufbau wird nicht mehr abgewuergt.
- **ECS:** `SW.ECS` kann Entities, Komponenten, Queries und Systeme. Spieler, NPCs,
  Gegner und Objekte bleiben unveraendert; die Migration ist Phase 6.
- **Version:** `js/config.js` und alle `?v=` in `index.html` auf 0.99.15.
- **Geprueft:** `engine_layers` **14/14**, `context_loss` **5/5**, `world099` **26/26**,
  `style_switch` **8/8**, `regression.py` Teil 8 **16/16**, Teil 1 **38/38**,
  `node --check` OK. Kein iPhone-/GPU-Test.
- **Offen:** vollstaendige ECS-Migration, Arena-Uhr, adaptive Chunk-Reduktion,
  iPhone-Messung.

World 0.99.14 – Engine-Kern, Pausen-Stapel, 3D-Dispose (11.12.2026)

- **Engine:** Vier neue Dateien `js/engine/core.js`, `systems.js`, `pause.js` und
  `loop.js`. `SW.Engine` prueft beim Start die Pflichtmodule, besitzt die einzige
  Haupt-RAF-Schleife (dt weiter auf 1/30 begrenzt), registriert das Spiel als System
  `game` und sammelt Fehler je System, ohne die Schleife zu stoppen.
- **Pause:** `SW.paused` ist jetzt ein Getter auf einen Stapel von Gruenden. Loader,
  Titel, Menue, Dialog, Quests, Shop, Inschriften und Kampf nennen ihren Grund;
  `SW.paused = true/false` bleibt als `legacy` kompatibel und loescht keine anderen
  Gruende. Ein alter `false`-Schreiber kann ein offenes Menue nicht mehr aufwecken.
- **3D:** `World3D.dispose()` entfernt Canvas und Zuhoerer, gibt Renderer, Chunks,
  Wasser, Karte, Himmel, Wolken, Partikel, Truemmer und Wetter frei. Geteilte
  Modellgeometrie bleibt im Cache. `3d/loader.js` prueft nach dem Laden die
  Pflichtmodule; ein zweiter 3D-Start baut die Welt wieder auf (962 Collider).
- **Nicht geaendert:** kein ECS, keine neuen Bibliotheken, keine Spielregeln, keine
  Dateiverschiebung. Die 3D-Welt laeuft in der Hauptuhr; die Arena hat ihre eigene RAF.
- **Geprueft:** `engine_contract` **15/15**, `pause_stack` **8/8**, `style_switch`
  **8/8**, `world099_regression` **26/26**, `regression.py` Teil 1 **38/38** und
  Teil 6 **33/33**, Teil 8 **16/16**, `dialog_regression` **18/18**,
  `shop_ui_regression` **9/9**, `node --check` OK. Kein iPhone-/GPU-Test.

World 0.99.13 – Zelda-UI, Kartenfenster und 100-Kachel-Baseplate (11.12.2026)

- **UI:** Menue, Inventar, Skills, Skilltree, Quests, Journal, Einstellungen,
  Startbildschirm, Shop und HUD tragen ein einheitliches dunkles Glas-Design mit
  Goldkante, Serif-Schrift und roten Aktivzustaenden. Dialoge (`#dbox`, `#dlg`)
  blieben unveraendert. Knoepfe liegen bei ca. 65 % Deckkraft; Text und Symbole
  bleiben deckend. HUD, Banner und Weltknoepfe werden im Menue ausgeblendet, damit
  nichts durch das Glas scheint.
- **Karte:** Die Karte sitzt in einem festen Innenrahmen (12 px seitlich, 70 px oben,
  26 px unten) und wird proportional in das Panel skaliert; das Fenster waechst nicht.
  Neuberechnung bei Rotation, Adressleiste und Resize (`visualViewport` +
  `ResizeObserver`). Der X-Knopf hat 52–56 px, `z-index: 60` und einen freien Platz
  oben rechts.
- **Baseplate:** Die grobe Kartenflaeche beginnt erst 100 statt 40 Kacheln vom Spieler.
  Damit kein Himmel-Ring entsteht, laedt "Ganze Karte" alle Chunks im 100-Kachel-Kreis
  (rund 150 statt 49). Gestaffelter Aufbau: 24 Chunks im ersten Bild, danach 3 je Bild.
- **Aufgeraeumt:** `extra/` mit `models/`, `exports/`, `tests/`, `old/`; verschoben:
  `pickup.png`, `gitignore.txt`, `js/engines.js`, `js/sw.js`, `3d/test.html`,
  `3d/tests/scene_smoke.py`, `3d/assets/models/torii.sculta`. Nichts geloescht;
  Laufzeitdateien unveraendert.
- **Version:** `js/config.js` und alle `?v=` in `index.html` auf 0.99.13.
- **Geprueft:** `tests/world099_regression.py` **26/26 PASS** (inkl. Baseplate 100 und
  geschlossenem Chunk-Ring). `tests/regression.py` Teil 1 **38/38 PASS** (inkl. Karte,
  X-Knopf, 65 % Deckkraft, 1600×748), Teil 3 **26/26**, Teile 7+8 **19/19**, Teil 9
  **22/22** (Draw-Budget 200), Teil 10 **14/14** (Draw-Budget 250).
  `tests/pickup_regression.py` **7/7 PASS**,
  `visual_assets_smoke` und `sprite_assets_smoke` PASS. Kein iPhone-/GPU-Test.

World 0.99.12 – Innenraum und Fundamente am Hang (11.12.2026)

- **Tuerflucht:** Im Standardhaus stehen Barrel und Schrank jetzt an der Seitenwand
  (`x=0.22` bzw. `sw-1.66`). Vorher lagen sie in der Tuerflucht; der Spieler blieb nach
  dem Durchgang bei `y=1164.38` an ihrer Flanke haengen. Die Kollisionen der Moebel
  bleiben erhalten.
- **Laden im Raum (3D):** `trackRoom()` setzt `entered`, sobald der Spieler im
  Raumrechteck steht. Nach Laden oder Teleport in ein Haus ist der volle
  3D-Grundriss nicht mehr solide; der Spieler sitzt nicht fest.
- **Fundament am Hang:** `3d/js/world3d.js` legt Editor-Gebaeude auf den hoechsten
  Gelaendepunkt unter dem Modell. Ein Steinblock fuellt bis zum tiefsten Punkt, damit
  nichts schwebt und keine Wand im Hang versinkt. Bis zu 8 Trittstufen (0,55 m je
  Stufe) fuehren vor der Tuer vom Vorland zum Boden.
- **GLB-Boden:** Der offene Innenraum und die Moebel uebernehmen die GLB-Bodenplatte,
  wenn sie hoeher liegt. Wird das GLB erst nach dem Betreten geladen, baut `updateRoom()`
  den Innenraum einmal neu.
- **Skalierung:** GLB-Gebaeude werden genau auf Grundriss und Hoehe der Struktur
  skaliert. Die vorherige Formel multiplizierte Breite und Tiefe ein zweites Mal
  (9,1 m statt 5,8 m); jetzt stehen die Waende auf dem 2D-Grundriss.
- **2D-Fallback:** Die Welt-Daecher liegen auf der angehobenen GLB-Basis, die Waende
  reichen bis zum tiefsten Punkt. Nach `GLBCollide3D.clear('glb')` bleiben 962 Collider,
  Wand blockt, Tuer frei.
- **Geprueft:** Editor-Haus neu gebaut: 732 Dreiecke, 22 Meshes, 6 Collider, 74.924 Byte,
  Export 8/8. Drei Klone: 989 Collider (`glb:15`, `glb-floor:3`, `foundation-stair:9`).
  Tuer beidseitig passierbar, Laden im Raum frei, starkes Gefaelle 4,89..7,81 m mit
  5 Stufen begehbar. Normale Welt 962 Collider, keine JS-Fehler. Kein iPhone/GPU-Test.
- **Nachtest:** `house_entry_regression.py` **12/12 PASS** (Playwright 1.66, Chromium 160).
  Drei Editor-Modelle (6×6, 4×4, 9×6) auf `house_b`, `house_a` und `hall_big`: die
  Modell-AABB ist exakt 5,76 × 6,48 × 4,80 / 3,84 × 5,67 × 3,84 / 8,64 × 6,48 × 5,76,
  Abweichung 0. Tueren von Haus, Huette und Halle begehbar. Testmodelle danach geloescht,
  `models.json` zurueckgesetzt.

World 0.99.9 – Collider aus Editor-GLBs (11.12.2026)

- **Neu: `3d/js/glbcollide3d.js`.** Liest Kind-Nodes `COL_box_*` / `COL_mesh_*` aus einem
  geladenen GLB, dazu `extras` mit `collider`, `walkable`, `blocks` und `editorOnly`.
  Meldet Boxen als `addBox`, Mesh-Collider als `addMesh` bei `SW.Collide3D`.
- **GLB-Leser:** `3d/js/glb3d.js` uebernimmt Knoten- und Mesh-`extras` in `userData`.
  Collider-Meshes werfen keinen Schatten.
- **Kollision:** `SW.Collide3D` kennt jetzt Mesh-Collider (Dreiecke in X/Z) mit Treffer,
  Aufloesen und begehbarem Boden. Begehbare Flaechen blockieren nicht mehr horizontal.
  Steckt der Spieler in einem Mesh, wird er aus dessen AABB geschoben; interne
  Dreieckskanten koennen ihn so nicht festhalten.
- **Welt:** `World3D.flushGlb()` meldet Collider je GLB-Klon an; die 2D-Box bleibt als
  Fallback fuer Gebaeude ohne Klon. `World3D.colliderDebug()` zeigt GLB-Tags. Kommt ein
  GLB erst nach dem 9-s-Ladezeitlimit, baut `World3D.refreshGlb()` die sichtbaren Chunks
  einmal neu, damit Klone und Collider nicht bis zur naechsten Bewegung fehlen.
- **Geprueft:** Editor-GLB mit Box- und Mesh-Collider (2 Collider, Mesh-Boden traegt,
  Box blockt, Clear entfernt beide). Blockierendes Mesh: blockt, Ausgang aus der AABB.
  Begehbares Mesh mit `blocks:'none'`: traegt, blockt nicht. Vollstaendiges Editor-Haus
  (732 Dreiecke, 22 Meshes, 6 Collider, Export 8/8): drei Klone, `glb:12`, `glb-floor:6`,
  980 Collider; Boden traegt, Tuer passierbar, Seitenwand blockt. `models.json` danach
  zurueckgesetzt; normale Welt: 962 Collider, keine GLB-Tags, keine JS-Fehler.
- **Meshy:** Pflanze mit 43.546 Dreiecken, 13 losen Teilen; Trennen 13 Teile, Hoehe
  2 Teile, Export jeweils 8/8. Vertex-Speicherfehler behoben (130.638 → 41.704 Vertices).
- **Grenzen:** Mesh-Collider sind 2,5D; grosse Meshes (> 2.000 Dreiecke) werden zur AABB.
  Kein Test auf echtem iPhone; kein echtes Meshy-Gebaeude. Im Custom-Haus stoppt der
  Spieler nach dem Tuerdurchgang an der bestehenden 2D-Innenraum-/Moebellogik.

World 0.99.8 – Eigene GLB-Modelle, lokal ohne CDN (10.12.2026)

- **Neu: `3d/js/glb3d.js`.** Eigener GLB-Leser (glTF 2.0) ohne `GLTFLoader` und ohne neue
  Abhaengigkeit. Liest Positionen, Normalen, UVs, Vertexfarben, Indizes, Knoten (TRS/Matrix),
  PBR-Grundfarbe, eingebettete PNG/JPEG-Texturen, Alpha-Maske und doppelseitige Flaechen.
  Draco und Meshopt werden mit Grund im Log abgelehnt; das Spiel nimmt dann das prozedurale
  Modell.
- **Dateien ersetzen Modelle:** `3d/assets/models/<sorte>.glb`, Liste in
  `3d/assets/models/models.json` (Felder `file`, `height`, `scale`, `rotate`). Das Modell
  kommt auf die Hoehe des prozeduralen Modells, mittig, Fuss auf y=0. Standard `torii`
  liegt als Beispiel bei.
- **Welt:** je Sorte bis 40 Klone (jedes Mesh ein Draw-Call); mehr Objekte bleiben
  instanziert. Im Raum werden Klone mit ausgeblendet und beim Verlassen wieder gezeigt.
- **Laden:** `preloadGLB` im 3D-Start mit 9 s Zeitlimit. Fehlt eine Datei, startet die Welt
  trotzdem. `SW.World3D.glbDebug()` meldet geladene Modelle und Klone.
- **Geprueft:** `tools/verify_glb0998.py` (GLB geladen, 124 Dreiecke, 5 Meshes,
  2 Materialien, Fuss auf y=0, Hoehe = prozedural, 2 Klone in der Welt, keine JS-Fehler).
  Sichtpruefung `artifacts/g0998-view.png` (Modell allein) und `g0998-glb.png` (Welt).
  NICHT geprueft: iPhone, grosse Modelle, Texturen aus einer echten GLB-Datei.

World 0.99.7 – Herzen und Ausdauer-Ring, Pergament, Inhalt in allen Regionen, Karte max (10.12.2026)
- **HUD oben links:** Leben als 10 Herzen (jedes Herz = 10 % des maximalen Lebens, halbe Herzen moeglich). Ausdauer als ein Ring mit fuenf Farbstufen: gruen, hellgruen, gelb, orange, rot. Die alte Balkenanzeige und die Balken im Weltkampf sind entfernt. Minikarte und Koordinaten sitzen kleiner darunter (92 px, 84 px auf schmalen Bildschirmen).
- **Regionsinhalt:** Regionen 1, 2, 5, 6, 7, 8, 9, 11, 26, 27, 28 und 29 haben je einen Questgeber mit zwei Quests (Siegen und Bringen). Regionen 26-29 bekamen je zwei Truhen und drei Gegnerpunkte, Region 7 zwei Truhen, 28/29 je zwei Dorfbewohner. Neue Quest-IDs: bamboo1/2, shrine1/2, peaks1/2, ruins1/2, camp1/2, cave1/2, grove1/2, marsh1/2, sunset1/2, amber1/2, petal1/2, tide1/2. EN/DE-Texte in `js/region-questfill.js`.
- **Pergament:** Menue, Dialog, Shop und HUD-Pillen nutzen tiefere Pergamenttoene mit Fasern, Stockflecken und dunklen Raendern statt hellem Papier.
- **Spiel-Knoepfe:** schwarzer Lack mit doppeltem Rand, feiner Maserung, staerkerem Schatten und Druck-Rueckmeldung; Symbole bleiben grau.
- **Menue:** Tab „Engines“ entfernt (js/engines.js wird nicht mehr geladen).
- **3D-Karte:** Standard-Sichtweite ist „Ganze Karte“; die Karte wird mit 48 statt 64 Kacheln Abstand gebaut (feiner), der Aufbau laeuft per Timer weiter und braucht keine Bildwiederholung. Nebel und Kamera reichen bis 11.000/12.000 Einheiten.
- **Musik und Ton:** jede der 32 Regionen hat eine Stimmung (30 Wasser, 31 Asche; 22 Schnee). Neue Effekte fuer Sprung, Landung, Questabschluss; Sprung nutzt nicht mehr den Schritt-Ton.
- **Getestet:** `tools/validate_data.py` 0 Fehler (64 NPCs, 82 Quests, 78 Truhen, 257 Gegnerpunkte), `world099_regression.py` 24/24 (42 NPC-Standorte frei, alle Questgeber), `regression.py 8` 16/16 inkl. 3D-Karte (mapDebug step 48, built+visible). Headless-Pruefung: alle 12 neuen NPCs in ihrer Region auf freiem Land, erste Quest `avail`, zweite `locked` hinter der ersten, alle 144 EN/DE-Textschluessel vorhanden. Sichtpruefung: Herzen (voll/halb/leer), Ausdauer-Ring orange, Pergament-Menue, schwarze Knoepfe. **Einschraenkung:** Headless-Chromium ohne Schriften, kein iPhone/Safari; Karte baut in der VM langsam (Software-Renderer).
- **Version:** 0.99.7 in `js/config.js`, `index.html` und Cache-Name.

World 0.99.6 – Schwarze Knoepfe, Inhalt fuer Salzwind und Glutfall (10.12.2026)
- **Spiel-Knoepfe:** Sprint, Springen, Klettern, Menue und Aktionsknopf sind schwarz; Symbole und Menue-Zeichen grau. Aktive Knoepfe bleiben schwarz mit hellerem Grau. Die Ausdauer-Leiste ist dunkel abgestimmt. Groesse und Touch-Flaeche bleiben.
- **Inhalt Region 30 Salzwind-Kueste:** Questgeber Salzwaechter (`n_saltwarden`) mit zwei Quests (Raeuberanfuehrer besiegen, 6 Holz fuer den Schreinzaun), zwei Dorfbewohner, zwei Truhen (180 Muenzen, 1 Essenz), drei Gegnerpunkte. Fuenf Schreine wie in jeder Region (1 fester + 4 erzeugte).
- **Inhalt Region 31 Glutfall-Kueste:** Questgeber Glutwaechter (`n_emberwarden`) mit zwei Quests (gepanzerter Ronin, 5 Stein fuer die Schrein-Treppe), zwei Dorfbewohner, zwei Truhen (180 Muenzen, 1 Essenz), drei Gegnerpunkte. Fuenf Schreine (1 fester + 4 erzeugte).
- **Texte:** EN/DE fuer beide NPCs, ihre drei Dialoglagen und alle acht Quests (Name, Beschreibung, Ziel, Abschluss).
- **Getestet:** `tools/validate_data.py` 0 Fehler (48 NPCs, 58 Quests, 68 Truhen, 237 Gegnerpunkte), `world099_regression.py` 24/24, `regression.py 8` 16/16. Eigener Inhaltstest: je Region 3 NPCs, 2 Truhen, 3 Gegnerpunkte und 5 Schreine; `saltwind1` laeuft von avail ueber active und ready bis done. Sichtpruefung `shots/0996-hud.png`: Knoepfe schwarz, Symbole grau. **Einschraenkung:** Headless-Browser, kein iPhone/Safari; Schriften fehlen in der VM.
- **Version:** 0.99.6 in `js/config.js`, `index.html` und Cache-Name.

World 0.99.5 – Durchsichtige Knoepfe, echte Schriftrolle, zwei neue Regionen (10.12.2026)
- **Spiel-Knoepfe:** Springen, Sprint, Klettern, Menue und Aktionsknopf nutzen Papier mit 62-70 % Deckkraft; die Welt scheint durch. Symbol und Rand bleiben kraeftig.
- **Schriftrolle:** Papierfaser (SVG-Rauschen, lokal), Stockflecken, dunkle gewoelbte Raender, Holzstaebe oben und unten, roter Pinselstrich unter Ueberschriften, rotes Siegel am aktiven Tab. Karte bekommt Papierrand und weiche Oval-Vignette. Dialog, Shop und Menue-Dialoge teilen die Faser.
- **Neue Regionen:** 30 Saltwind Shore / Salzwind-Kueste (Mitte 1850,4350; fuellt die Bucht zwischen Tidefall Cove und Dragonwall), 31 Emberfall Coast / Glutfall-Kueste (Mitte 5600,3850; fuellt die Bucht ueber Amber Downs). Beide mit Land, Strasse, Turm, Schrein und Kartenfarbe; keine Insel, keine eingeschlossene Wasserluecke.
- **Karte:** Landmasse reicht jetzt weiter nach unten und rechts, Umriss naeher am Oval (Oval-Score 0.9774); Kartenansicht rahmt sie mit Papier und Vignette.
- **Getestet:** `regression.py 8` 16/16 (Karte, eine Landmasse, keine Wasserluecken, Ovalrahmen), `world099_regression.py` 24/24 (31 Tuerme), `tools/validate_data.py` 0 Fehler. Sichtpruefung headless: Knoepfe durchsichtig, Papierfaser und Holzstaebe sichtbar, neue Lappen haengen am Land. **Einschraenkung:** VM-Browser hat keine Schriften; Text auf dem Papier ist im Bild nicht sichtbar.
- **Version:** 0.99.5 in `js/config.js`, `index.html` und Cache-Name.

World 0.99.4 – Schriftrollen-UI und Symbol-Knoepfe (10.12.2026)
- **Springen:** runder Knopf mit Pfeil-Symbol statt Text. Sprint (Doppelpfeil) und Klettern (Leiter) haben dieselbe runde Papierform; aria-label und Titel bleiben fuer Screenreader.
- **HUD:** Minimap-Ring, Kompass, Koordinaten, Jahreszeit, Banner und Ausdauer-Leiste in warmem Washi-Papier mit Tusche-Schrift und Goldkante. Lage und Groesse bleiben, Touch-Ziele weiter mindestens 44 px.
- **Menue:** Papierflaeche statt dunklem Glas, Tabs als Papierstreifen, aktiver Tab als rotes Siegel; Ueberschriften, Karten, Chips, Skill-Knoten, Eingabefelder und Knoepfe auf Papier abgestimmt. Karten-Tab bleibt dunkel, damit die Karte lesbar ist.
- **Dialog, Shop, Menue-Dialoge:** gleiche Papierflaeche, Tusche-Text, rote Siegel-Farbe fuer Namen und Hinweise.
- **Getestet:** `world099_regression.py` 24/24 und `regression.py 8` 16/16 (inkl. 3D: Sprungknopf sichtbar, Klettern weg; Stilwechsel ohne Fehler), `node --check js/ui.js`. Sichtpruefung headless: HUD-Knoepfe (Pfeil, Doppelpfeil, Leiter), Papierflaechen, Menue-Tabs. **Einschraenkung:** Der Headless-Browser der VM hat keine Schriften, alle Textboxen sind 0 px hoch. Schriftart, Groesse und Textfarbe auf dem Papier sind daher nicht im Bild geprueft - nur Flaechen und Symbole.
- **Version:** 0.99.4 in `js/config.js`, `index.html` und Cache-Name.

World 0.99.3 – Lichtbalken, Effekseer und sichtbare Figur im Raum (10.12.2026)
- **Lichtbalken:** Wetterpunkte hatten `sizeAttenuation:true`; Tropfen nahe der Kamera wurden zu riesigen senkrechten Balken. Jetzt feste Pixelgroesse (`sizeAttenuation:false`).
- **Effekseer:** im 3D-Bild abgeschaltet (`SW.Fx3D.hide()`); Ring und Sprite aus `particles3d.js` bleiben.
- **Innenraum:** Spielfigur bleibt sichtbar; Kamera steht mit Abstand 3,2 vor dem Eingang und schaut in den Raum.
- **Version:** 0.99.3 in `js/config.js`, `index.html` und Cache-Name.

World 0.99.2 – Kamera nach oben/unten, Innenraeume je Gebaeudetyp (10.12.2026)
- **Kamera:** Neigung von -0,62 bis +1,35 rad (vorher -0,22 bis 1,30). Ziehen auf der rechten Bildhaelfte oder PageUp/PageDown. Bei negativer Neigung wandert der Blickpunkt ueber den Kopf, damit der Himmel sichtbar wird. Im Raum ist die Neigung auf -0,12 bis 0,5 begrenzt.
- **Innenraeume:** Hoehle = Felswaende/-boden, kein Fenster; Zelt/Stoff analog; Halle/Schrein = Stein; Haus/Huette = Lehm. Fensterpapier jetzt sichtbar (Rahmen dahinter).
- **Moebel:** eigene Formen je Art - Bett mit Kissen/Decke, Tisch, Bank, Schrank mit Tueren, Kiste, Fass, Topf, Laterne mit Licht, Altar mit Kerzen, Weihrauch, Schriftrolle/Bild an der Rueckwand.
- **Kamera im Raum:** bleibt innerhalb der Waende und auf der Innen-Bodenplatte; Aussenhuelle und Requisiten im Raum werden ausgeblendet (auch in der Ferngruppe). Vorher stand die Kamera in der roten Aussenwand.
- **Bugfix:** `const camYp` -> `let` (Laufzeitfehler beim Betreten).
- **Version:** 0.99.2 in `js/config.js`, `index.html` und Cache-Name.

World 0.99.1 – Baumgroesse, Lichtsaeulen-Reste, Daecher und Innenraumlicht (10.12.2026)
- **Baeume:** 2-3x Spielerfigur (4,0-5,4 Einheiten bei 1,72 Figur). Vorher 7-14 Einheiten; nahe Staemme wirkten wie tuermhohe schwarze Saeulen ("Lichtstrahlen").
- **Bambus:** kein 3D-Modell mehr. Die fuenf duennen dunklen Halme je Busch sahen wie Lichtstrahlen aus. Bambuskacheln tragen jetzt Laub; Kollision und Karte unveraendert.
- **Daecher:** Dachlagen ueberlappen sich (keine schwebenden Platten mehr). Die grossen Golduntilien an den Ecken sind entfernt; nur kleine, flache Ecken bleiben. Dachfarben heller.
- **Innenraum:** Fensterpapier war vom massiven Holzrahmen verdeckt (schwarze Rechtecke) - Rahmen sitzt jetzt hinter dem Papier. Moebel, Decke und Fenster haben Eigenlicht aus ihrer Farbe statt fast schwarz zu sein.
- **Rinde:** heller (0x614b37), Staemme stehen nicht mehr als schwarze Balken im Bild.
- **Questmarker:** kleiner (0,48) und 2,0 Einheiten ueber dem Kopf.
- **Version:** 0.99.1 in `js/config.js`, `index.html` und Cache-Name.

World 0.99.0 – Weltueberarbeitung, Innenraeume, 3D-Kollision, chinesische Modelle (09.12.2026)
- **NPCs/Quests:** `js/shops.js` prueft Standorte (Wand, Wasser, Baum, Hauskoerper, 1,2 Kachel Abstand), 17 NPCs haben ein Wohnhaus mit Tuerweg und Tagesablauf; `auditSpawns()`/`validate()` fuer Tests. `js/quests.js` zeigt Questangebote vor den Bauprojekten; `js/village.js` blendet gesperrte Projekte aus und markiert gebaute als abgeschlossen. Questmarker in 3D als Sprite ueber dem Kopf.
- **Innenraeume:** 2D-System (`s.entered`, `trackRooms`) bleibt die Wahrheit. 3D baut fuer jedes betretbare Haus Boden, Waende, Decke, Fenster, Tuer und Moebel aus `roomItems`, blendet das Aussenmodell aus und stellt es beim Verlassen wieder her. Spieler und NPCs stehen auf der Bodenplatte (`roomFloorAt`).
- **3D-Kollision:** neu `3d/js/collide3d.js` (`addBox`, `addCyl`, `block`, `resolve`, `ground`, Tags). `world3d.js` meldet 962 Koerper fuer Gebaeude, Waende mit Tuerluecke und Daecher; `player.js` nutzt sie, blockt NPC-Koerper und laesst Tueren offen. Keine unsichtbaren oder uebergrossen Waende.
- **Modelle:** `3d/js/models.js` um 16 chinesische Sorten erweitert (house_a/b, hall_big, temple_hall, pagoda_tower, warehouse, gate_arch, bridge_wood, fence_stone, lantern_stone, well_stone, market_stall, watchtower_small, crate_stack, barrel, bench, woodpile): dunkles Holz, helle Waende, geschwungene Ziegendaecher, Stein-/Holzsockel, Gitterfenster. Haeuser 4,2–7,6 Einheiten hoch, Grundflaeche ~1,35x.
- **Turm/Baeume/Licht:** Turmsockel aus der tiefsten Gelaendestelle plus Fundament (kein Spalt); Riesenbaum-Faktor entfernt (max. +12 % je Art); `Laser01.efk` entfernt – keine Lichtsaeulen mehr.
- **2D-Uebergaenge:** `js/render.js` zeichnet Kantenbaender in alle vier Richtungen, weltstetige Zackenlinie, korrekte Atlasspalten, Regionsgrenzen mit Nachbarfilter, in Pixel **und** Lite; Atlas neu erzeugt (`tools/build_region_transitions.py --svg`).
- **Sichtweite:** nur im 3D-Stil sichtbar; gespeicherter Wert bleibt.
- **Asset-Pipeline:** neu `3d/js/assets3d.js` (`SW.Assets3D`): Registrierung, Varianten, fehlende Assets mit `console.warn`, GLB-Hook mit Fallback, Freigabe, `debug()`.
- **Tests:** neu `tests/world099_regression.py` (24 Pruefungen: NPC-Standorte/Wohnsitze, Dialogreihenfolge, Sichtweite, Kollision, Turm, Baeume, Laser, Innenraum, Modelle, Uebergaenge). `tests/regression.py` Hausgroesse auf die Modellbibliothek umgestellt. Sichtpruefung `tools/shot_099.py` → `artifacts/099-*.png`.
- **Offen:** iPhone/Safari und echte GPU (fps, Speicher), GLB fuer Figuren, mehrere Raeume je Haus.

World 0.98.0 – Sprung 2D, Skalen-Tabelle, Ladebildschirm, UI, Cache ohne ?v= (09.12.2026)
- **Sprung 2D:** `js/player.js` hat eigene 2D-Werte (`JUMP2D`: hopV 6,6, Kosten 8, `maxJumps` 1). Höhe 6,6²/44 = **0,99 Kachel** (40 px). Der 3D-Sprung bleibt exakt (hopV 10,2/9,0, GRAV 22, drei Sprünge). `SW.Player.jumpValues()` meldet die Werte des laufenden Stils (Test, Diagnose).
- **Skalen-Tabelle:** neu `SW.SCALE` in `js/config.js` – Charakter = 1, `charU` 1,5 Welteinheiten, `charTiles` 1,3 Kacheln. `3d/js/models.js` rechnet `TREE_H` daraus (Kiefer **9,0** statt 18), `buildProps` nimmt `sy` aus `SW.SCALE.house`, `js/render.js` liest `SPRITE_SCALE` aus `SW.SCALE.tree2d`/`rock2d`. Bäume sind im 3D jetzt halb so hoch und passen zu Häusern und Figur.
- **Boden 2D:** kein Schachbrett mehr – ein Ton je Landart, Pixel-Gras/Wald in 3×3-Blöcken mit weichem Naht-Mix, keine `strokeRect`-Gitter auf Stein. Weg, Wasserrand, Fels und Regionsübergänge bleiben (Agent).
- **Ladebildschirm:** echter `SW.Loader` in `js/main.js` (Balken 0–100 %, Tipp-Text, min. 4,5 s, 30 s Sicherung, Fade, Eingabe gesperrt, `SW.paused`), Stilwechsel über `SW.Loader.switchTo`; alte 10-s-Sperre in `index.html` ersetzt. Fällt eine Engine aus, lädt das Spiel trotzdem (Agent).
- **UI:** Minimap-Buchstaben weg (Kompass doppelt), Ring + Nordmarke; Koordinaten/Jahreszeit als lesbare Pillen mit Schatten; Jump/Climb/Sprint/Gather gleich groß (72×48), Touch-Ziele ≥ 44 px, Safe-Area, Menüknopf 54 px; Climb nur im 3D-Stil und nur am steilen Hang (Agent).
- **Platzhalter/Arena:** `3d/js/scene.js` zeichnet den Boss aus `SW.Models.figure` (Art je Gegner), Kapsel nur als Rückfall; `js/arena3d.js` gibt die Art mit. Bosskampf läuft weiter in der Arena (`SW.Arena.start`), die offene Welt zeigt nur normale Gegner – die Arena bleibt (Agent).
- **Cache:** `?v=` aus `index.html` (65 Stellen), aus der Vorab-Liste in `sw.js` und aus `3d/loader.js` entfernt. Cache-Name = `sw-app-<version aus js/config.js>` (dort geparst), alter Cache wird gelöscht; Fetch bleibt Netz zuerst, jetzt mit `{ cache: 'no-cache' }` für Safari.
- **Tests:** Teil 10 auf Größen (3,8 / 9,0 / 27–41) und Sprung (3D drei, 2D einer) umgestellt und zwei Prüfungen erweitert: **14/14**. Teil 9 **22/22**. `node --check` und `py_compile` grün.
- **Offen:** Lichtsäulen im Wald konnten im Headless-Chromium (SwiftShader) nicht nachgestellt werden – Werkzeug `tools/beams.py` schaltet Effekseer, Instanz-Tint, sway-Shader und Partikel einzeln ab. Dunkle Wände ohne Kollision: einziger Kandidat ist der Terrain-Skirt (6 Einheiten tief) an noch nicht geladenen Chunks; Kollision kommt aus Kachel-Sperre + `heightAt`, ein Berg-Mesh ohne Höhe wurde nicht gefunden. iPhone weiter ungeprüft.

World 0.97.0 – Hellere Nacht, größere Häuser und Bäume, höhere Türme (09.12.2026)
- **Nacht heller:** `3d/js/world3d.js` – Nachtwerte Sonne 1,18 und Himmelslicht 1,85 (vorher 0,78/1,12), hellere Nachtfarben am Himmel und am Boden, die Sonne steht nie tiefer als 34 über dem Horizont. Der Tag bleibt wie vorher (Sonne 1,15, Himmelslicht 1,05, Belichtung 1,06). Die Nachtstufe kommt jetzt aus der echten Sonnenhöhe (`sin` statt `cos`): um 12 Uhr ist sie 0, darum kein Fensterglühen, keine Sterne und kein Mond am Mittag.
- **Größen:** Häuser sind höher (`sy` in `buildProps`: Haus 2,5 → 3,8, Halle 3,4 → 5,0, Schrein 3,0 → 4,4, Hütte 1,9 → 2,8, Zelt 2,2 → 3,2, Höhle 2,6 → 3,8). Bäume sind größer (`3d/js/models.js` `TREE_H`: Kiefer 18, Laubbaum 17, Sakura 15, dürr 13, Bambus 14, Birke 17,5, Ahorn 14,5). Türme sind höher und schlanker (`js/towers.js`: Höhe je Region ×1,22, also 27–41; Radius `R0` 4,0 → 3,6, damit die Grundfläche gleich bleibt).
- **Tests:** `SW.World3D.fxInfo()` gibt zusätzlich `light` (Sonne, Himmel, Belichtung) und `size` (Haus, Baum, Turm). Regression Teil 10 hat zwei neue Prüfungen: der Tag bleibt normal hell (keine Nachtwerte), und die Nacht ist heller (Sonne und Himmelslicht stark). Teil 9 prüft den Turm jetzt über `SW.Towers.radiusOf()` statt über den alten festen Radius. Geprüft: Teil 9 **22/22**, Teil 10 **13/13**, keine JS-Fehler.
- **Sichtprüfung:** Headless-Chromium, `artifacts/day-097.png`, `night-097.png`, `village-097.png` (Skript `tools/shot_096.py`).
- Version 0.97.0; `?v=` für `models`, `world3d`, `loader`, `config` und `index.html` erhöht.
- **Noch offen:** Sichtprüfung von Nacht und Größen auf echter Hardware (iPhone). Die fps sind dort weiter nicht gemessen.

World 0.95.0 – Engines wirklich im Spiel: alle Partikel, Trümmer, Schatten, Wind (08.12.2026)
- **Partikel überall (3D):** neu `3d/js/particles3d.js` – fester Vorrat 2600 Punkte in zwei `Points`-Systemen (Alpha für Staub/Erde/Blüten, additiv für Funken/Glut/Glanz), ein Vertex-Shader mit Größe je Punkt, zwei Draw-Calls, keine Allokation pro Bild. Arten: `dust, sprint, chip, spark, splash, ember, firefly, petal, smoke, glow, heal, leaf, climb`. Angeschlossen in `3d/js/world3d.js`: Schrittstaub (Sprint stärker), Klettern, Sprung/Landung, Trefferfunken am Gegner, Paraden-Funken, Gegnertod (Rauch + Glut), Holzhacken (Späne), Aufsammeln (Glanz), Regenspritzer am Boden, Glühwürmchen über Wiesen bei Nacht, Dampf über heißen Quellen. Holzhacken/Aufsammeln hängen sich einmal an `SW.Gather` (`G.__fx`), ohne `gather.js` zu ändern.
- **Partikel 2D:** neu `js/particles2d.js` – eigene Schicht `#p2d` über dem Weltbild (unter dem HUD), 320 Plätze, harte Pixel (Staub, Funken, Späne, Glitzer, Blätter, Spritzer). `js/main.js` blendet sie im Pixel-/Lite-Stil ein, im 3D-Stil aus, und hängt Aufsammeln/Hacken an (`G.__fx2`).
- **Jolt für Trümmer:** `3d/js/phys3d.js` hat jetzt dynamische Körper (`debris(x,y,z,n,o)`, 48 Plätze, ein InstancedMesh): Holzspäne beim Hacken, Brocken beim Gegnertod, `debrisDebug/debrisClear/debrisAttach`. Sie fallen mit der Höhenfläche, prallen ab und verschwinden nach ihrer Lebenszeit (`RemoveBody`/`DestroyBody`, Formen je Größe gecacht).
- **Boden-Bug behoben:** `js/player.js` `ground3D()` nimmt jetzt den höheren Wert aus Jolt und `heightAt`. Vorher verdeckte die Jolt-Fläche die Turmböden – die Figur lief in der Pagode unter der Plattform (Regression Teil 9: „Rampe führt bis zur Plattform“ schlug fehl).
- **Optik:** Schattenkarte (PCFSoft, 1024, Kasten 68 Einheiten, wandert mit dem Spieler) nur auf großen Geräten; Wind im Vertex-Shader der Pflanzen (Blätter/Halme wiegen sich, Stämme stehen); eigene Helligkeit je Instanz für Bäume, Gras, Blumen und Fels; Mond bei Nacht; 3,5° mehr Bildwinkel beim Sprint; Regen berührt jetzt den Boden. `mobile()` erkennt Handys an Berührung **und** kleiner Fläche – ein kleines Desktop-Fenster behält Schatten und Auflösung.
- **Engine-Seite:** Text sagt jetzt, wo die vier Web-Engines wirklich laufen (Effekseer = Effekte, Recast = Gegnerwege, Jolt = Boden + Trümmer, meshoptimizer = LOD).
- **Tests:** `tests/regression.py` neuer **Teil 10** (11 Prüfungen: Vorrat/Triimmer bereit, Schatten an, Partikel und Trümmer entstehen wirklich, Wind + Instanzfarben, Mond bei Nacht, 2D-Schicht an/aus, keine JS-Fehler). `tests/run_regression_parts.sh` läuft 1–10. `tests/chromium_deps.sh` bricht jetzt mit klarer Meldung ab, wenn das gewählte Python kein Playwright hat (vorher fälschlich „keine fehlenden Pakete“).
- **Geprüft (08.12.2026, Chromium 159 headless, 852×393, SwiftShader):** Teil 8 16/16, Teil 9 22/22, Teil 10 11/11, keine JS-Fehler. Im Browser gesehen: 2600-Punkte-Vorrat mit 70 lebenden Partikeln, 6 Trümmer als InstancedMesh, Schatten an, Mond 0,81 bei Nacht, Wind-Uniform läuft, 2D-Schicht an/aus beim Stilwechsel. NICHT geprüft: echtes iPhone, fps auf Hardware, Wirkung der Schatten mit echter GPU.
- Version 0.95.0; `?v=` loader 35, `world3d` 18, `particles3d` 2, `phys3d` 2, `player` 131, `main` 120, `config` 190, `lang-de` 138.

World 0.75.2 – Täler sichtbar, keine unsichtbaren Bäume, Kamera kippbar, weichere Bewegung (07.12.2026)
- `3d/js/world3d.js`: Ebenen waren exakt flach, weil `mountain()` niedriges Rauschen auf 0 klemmt (keine Baseplate, das Gelände ist ein Netz). Jetzt liegen leichte Wellen und Mulden in `tileH`; die Steigung bleibt unter der Kletterschwelle, Wasser und Wege unverändert.
- Bäume, Bambus, Fels und Säulen kommen jetzt nach Nähe zum Spieler ins Instanz-Budget (vorher entschied die Leserichtung) und werden nur im gezeichneten Chunk-Ring gebaut. Der Extra-Ring außerhalb des Sichtfelds ist weg – dort standen Bäume, die blockierten, aber nie zu sehen waren.
- `js/world.js`: im 3D-Stil blockiert ein Baum nur den Stamm (Radius 0,42 um die Kachelmitte) statt der ganzen Kachel; 2D bleibt unverändert.
- Kamera: senkrechtes Ziehen (rechte Bildhälfte) oder PageUp/PageDown kippt die Kamera zwischen flach (0,02) und steil (1,3 rad); der Blickpunkt wandert mit und die Figur bleibt im Bild. `SW.World3D.cameraPitch()` für Tests.
- Bewegung: Nachziehen ist bildratenunabhängig (kein Nachziehen mehr bei niedriger fps), die Figur dreht weich statt zu schnappen, die Schrittphase läuft mit dem Tempo mit (kein Fuß-Schieben beim Sprint).
- Regression Teil 8: zwei neue Prüfungen (Kamera-Neigung, Wellen + Baumstamm) → **177 Prüfungen, 0 fehlgeschlagen**.

Regionen und Modelle 0.75.1 – ein Layout-Generator, ausgebautes 3D (07.12.2026)
- `tools/make_region_layout.py` + `tools/layout_specs.py` (neu): alle neun additiven Layouts (frontier, sakura, fortress, mist, mist-transition, interstice, landmass, coastline, gap-temples) entstehen aus einer Spec-Tabelle. `python3 tools/make_region_layout.py` schreibt sie, `--check` vergleicht ohne Schreiben, `<id>` schreibt nur eine Region. Ausgabe byte-identisch zu vorher (keine Weltänderung); bbox, Mittelpunkte, Wege, Flüsse und Kachelzeilen stehen je Region an einer Stelle in der Spec.
- Alte Kopie-Skripte `tools/make_layout_{fortress,sakura,coastline,interstice,gap_temple,frontier}.py` entfernt – sie reproduzierten die committeten Dateien nicht mehr. `tools/make_layout.py` (Basiskarte aus dem Draft-Bild) bleibt unverändert.
- `3d/js/models.js`: Modelle deutlich ausgebaut (weiter nur Primitive, kein glTF) – fünf Baumarten mit Wurzeln, Zweigen, Blüten; Fels, Säule, Torii und Steinlaterne mit Sockel und Moos; Häuser, Halle, Schrein, Zelt und Höhle mit Dachlagen, Balken, Fenstern, Stufe; Figuren mit Rüstung, Helm, Maske, Gürtel, Umhang, Schwertscheide, Katana mit Tsuba; Wolf mit Schnauze, Ohren und Schwanz. Figuren sind je fünf verschmolzene Teile statt rund zehn Meshes (weniger Draw-Calls), Beine hängen an der Hüfte; `3d/js/world3d.js` ruft eine dezente Idle-Animation auf.
- Geprüft: Generator `--check` 9× OK und nach dem Lauf `git status -- js/` leer; `node --check` auf `3d/js/models.js`/`world3d.js`; Regression Teil 1 33/33 (nach dem Layout-Umbau) und Teil 8 14/14, keine JS-Fehler. Modelle im Headless-Screenshot gesehen (`artifacts/models-*.png`).

Tests – Regressionssuite auf 0.75.0 gehoben, Teil 8 fuer 3D und 2D/2,5D (07.12.2026)
- `tests/regression.py`: neuer Teil 8 prueft die 3D-Welt (Three.js laedt, Canvas unter dem HUD, Berge/Wasser, Sichtweitenstufen inkl. ganzer Karte, Kamera 360°, Klettern/Sprung mit Ausdauer, Berg-Wachen) und den Rueckfall auf 2D/2,5D (Pixel und Lite zeichnen weiter, 3D-Boden aus, Kletter-/Sprungknopf verborgen, Steilhaenge dort ohne Klettern).
- `tests/regression.py` Teil 1: Wegzahl auf den jetzigen Stand (25 Linien, 22.752 Kacheln) angepasst; Chromium startet jetzt mit `--no-sandbox`, damit die Suite auch in Containern ohne Sandbox-Flag laeuft.
- `tests/run_regression_parts.sh` und `.github/workflows/regression.yml`: Teil 8 aufgenommen.
- Gelaufen am 07.12.2026: 8 Teile, **175 Pruefungen, 0 fehlgeschlagen** (Chromium 159 headless, 852×393, SwiftShader).
- `tests/chromium_deps.sh` (neu) holt die Chromium-Systemlibs auch ohne root: eigene apt-Listen und debs im Cache `~/.cache/samurai-chromium-libs`, entpackt und nur per `LD_LIBRARY_PATH` eingebunden (System unveraendert). `tests/run_regression_parts.sh` ruft das Skript selbst auf. Erstaufbau 16 s, zweiter Lauf 0,05 s; Teil 8 damit erneut 14/14 gruen.

World 0.75.0 – grosse Berge zum Erklimmen, Springen und Berg-Gegner (07.12.2026)
- `3d/js/world3d.js`: Berge aus zwei weichen Rausch-Ebenen, Amplitude je Biom (Drachenwall 185, Frostwall 160/150, Karst 130, Wolkensteppe 112, Flüsterklamm 80, Dorf/Wald 7–14) – Gipfel bis ~145 Kacheln hoch, ca. 15–20 % der Bergflaeche braucht Klettern, breite Haenge statt Zinnen; Gras/Schnee/Asche tragen die Haenge mit, Fels bekommt extra Grat. Neue Kamera-Abtastung (`CAM_PROBE`) hebt sie an Haengen an, damit sie nicht unter die Oberflaeche rutscht. Sprunghoehe am Modell (`p.jumpY`), Koerperanimation (`animateBody`): Sprungpose, Klettern, Landung.
- `js/world.js`: Fels (T.ROCK) ist begehbar – Berge sind keine Wand mehr. `js/player.js`: steile Haenge (Hoehendifferenz > 0,5 auf 0,7 Kacheln) brauchen Klettern; nur die Klettertaste bringt den Hang hoch (Springen zaehlt nicht mehr), Klettern laeuft mit 60 % Tempo und kostet 14 Ausdauer/s, ohne Ausdauer kein Schritt. `p.jump()` kostet 10 Ausdauer.
- `js/ui.js` + `css/main.css` + `js/input.js`: Knoepfe „Klettern“ (halten) und „Springen“ erscheinen nur im 3D-Stil; Tasten C (klettern) und F (springen).
- `js/combat.js`: Berg-Wachen – je Gebirgsregion bis zu zwei Gegner auf Fels ueber 25 Kacheln Hoehe (Samurai/Schatten/Ronin/Bandit je Biom), nachgeladen sobald die 3D-Hoehen bekannt sind.
- Version 0.75.0; `?v=` loader 26, `js/world.js` 147, `js/player.js` 125, `js/input.js` 117, `js/combat.js` 125, `js/worldcombat.js` 124, `js/ui.js` 127, `js/lang-de.js` 136, `js/config.js` 177, `css/main.css` 132.
- Geprueft (Cloud-Chromium): hoechste Stelle 73,6 Kacheln; ohne Klettern kein Schritt am Steilhang, mit Klettern Hoehe 12,3 → 32,7 bei Ausdauer 100 → 83; Sprung 1,7 hoch und 10 Ausdauer; Kletter-/Sprungknopf nur in 3D; keine JS-Fehler. NICHT geprueft: echtes iPhone, Kampf gegen Berg-Wachen, Klettern ueber lange Strecken.

World 0.74.5 – Sichtweite in Stufen bis zur ganzen Karte, hoehere Berge (07.12.2026)
- `js/menus.js` + `3d/js/world3d.js`: Einstellungen → Sichtweite (3D) mit Stufen 7×7, 9×9, 11×11, 13×13, 17×17 Chunks (Chunk = 16 Kacheln) und „Ganze Karte“; Auswahl bleibt in `localStorage` (`sw_3d_dist`). `V.STEPS`, `V.dist()`, `V.setDist()`.
- „Ganze Karte“: grobe Flaeche der ganzen Welt (eine Probe alle 64 Kacheln, ~10k Ecken, ein Mesh) zeigt Berge und Taeler bis zum Rand; wird zeilenweise ueber mehrere Frames gebaut (kein Standbild), liegt 0,35 unter dem Gelaende, Nebel 90–5200 und Kamera-Far 9000 nur in diesem Modus.
- Berge: Kacheltyp ROCK von 0,8–3,0 auf 2,0–7,0 Kacheln Hoehe angehoben (Hoehen/Taeler aus dem Rauschen).
- Version 0.74.5; `?v=` loader 23, `js/config.js` 176, `js/menus.js` 128, `js/lang-de.js` 135.
- Geprueft (Cloud-Chromium): Stufen 7×7 bis 17×17 schalten um und speichern (dist 6 nach Klick auf 13×13), „Ganze Karte“ baut das Mesh in ~2 s im Hintergrund und zeigt ferne Bergketten, Berghoehe an einer ROCK-Kachel 4,2 (vorher ~1,5), keine JS-Fehler. NICHT geprueft: echtes iPhone, FPS der Stufe 17×17 und der Karte auf Hardware.

World 0.74.4 – weitere 3D-Sicht, Bodenfunde nur auf geladenem Boden, Kampf-Posen in 3D (07.12.2026)
- `3d/js/world3d.js`: Chunk-Feld 5×5 -> 7×7 (weiter sichtbar), Nebel 42–74 statt 34–82, damit die Geländekante nicht im Bild steht. Bodenfunde (Beeren, Münzen, Stein, Eisen) erscheinen nur, wenn ihr Chunk geladen ist – nichts mehr im Himmel.
- Kampf in 3D: Schwertarm schwingt beim Hieb (Schulter-Achse in `3d/js/models.js`), Blocken hebt die Klinge, Ausweichen rollt das Modell, Bogenschuss zeigt einen fliegenden Pfeil. Schadenszahlen werden an die 3D-Position projiziert (`V.drawOverlay`).
- `js/worldcombat.js`: 2D-Schlagbogen, Blockbogen, Parade-Funken und Ausweich-Ellipse bleiben im 3D-Stil aus (sie klebten sonst neben der Figur); Lebens-/Ki-Leiste und Meldungen bleiben.
- Version 0.74.4; `?v=` loader 20, `js/worldcombat.js` 123.
- Geprueft (Cloud-Chromium): 3D-Welt ohne Geländekante im Bild, keine schwebenden Bodenfunde, Hieb/Block/Ausweichen aktiv, Schadenszahlen „10“ an der Gegnerposition, keine JS-Fehler. Pfeil nur mit kuenstlicher Schuss-Pose geprueft (Spieler hat aktuell keinen Bogen im Inventar). NICHT geprueft: echtes iPhone, Schuss mit echtem Bogen, Trefferbild im Kampf.

World 0.74.3 – Kamera naeher am Spieler (07.12.2026)
- `3d/js/world3d.js`: Kamera-Abstand 8,5 → 6,3 und Hoehe 5,4 → 4,2 (Blickpunkt 3,2 → 2,8); der Spieler steht groesser im Bild, Blick von schraeg oben wie in BOTW.
- Version 0.74.3; `?v=` loader 19.
- Geprueft (Cloud-Chromium, Dorf): Spieler deutlich groesser im unteren Bilddrittel, Haeuser/NPCs frei sichtbar, keine JS-Fehler. NICHT geprueft: echtes iPhone, Blick auf engen Wegen zwischen Baeumen.

World 0.74.2 – Kamera 360°, Laufen folgt der Kamera, Pickups leichter aufheben (07.12.2026)
- `3d/js/world3d.js`: Kamera-Drehen ohne Anschlag, volle 360 Grad (Ziehen rechts, Q/E); der Winkel wird umgerechnet statt begrenzt.
- `js/input.js`: In der 3D-Welt dreht sich der Eingabevektor mit der Kamera – oben laeuft immer dorthin, wo man hinschaut (Joystick und WASD).
- `js/gather.js`: Bodenfunde (Stein, Eisen, Muenze, Beeren) werden im Umkreis von 1,35 statt 0,9 Kacheln aufgehoben; `3d/js/world3d.js` setzt das Pickup-Modell auf die Kachelmitte (+0,5).
- Version 0.74.2; `?v=` loader 18, `js/input.js` 116, `js/gather.js` 6.
- Geprueft (Cloud-Chromium): Kamera dreht ueber 2,2 rad hinaus bis 360 Grad; bei Kamera 90 Grad laeuft „rechts“ nach Norden; Beere neben dem Spieler wird automatisch aufgehoben. NICHT geprueft: echtes iPhone, Gefuehl der Steuerung auf Touch.

World 0.74.1 – FPS-Box in der 3D-Welt, Kamera bleibt gedreht (07.12.2026)
- `3d/js/world3d.js`: FPS-/Frame-Box (`3d/js/perf-overlay.js`) erscheint wieder oben rechts (unter dem Menue-Knopf), solange die 3D-Welt laeuft, und verschwindet im Pixel-Stil; waehrend Arena/Kampf bleibt sie der Arena ueberlassen.
- Kamera-Drehen bleibt stehen: das langsame Zurueckdrehen beim Laufen ist entfernt; gezogene Blickrichtung bleibt, bis man erneut zieht oder Q/E drueckt.
- Version 0.74.1; `?v=` loader 17.
- Geprueft (Cloud-Chromium): FPS-Box oben rechts sichtbar, Kamera-Drehung bleibt nach dem Loslassen und beim Laufen erhalten, Umschalten 3D↔Pixel blendet die Box wieder aus, keine JS-Fehler/404. NICHT geprueft: echtes iPhone.

World 0.74.0 – 3D-Welt S2–S7: Modelle, Figuren, Tag/Nacht, Wasser, Kamera (07.12.2026)
- `3d/js/models.js` neu: Modelle aus Primitiven, als EIN Geometriestück mit Backfarben zusammengekopiert (eigener Merge, keine Addons). Objekte: Kiefer, Laubbaum, Sakura, dürrer Baum, Bambus, Fels, Steinsäule, Häuser/Hütte/Halle/Schrein/Zelt/Höhle. Figuren: Spieler (mit Katana), NPC (Kimono + Kasa), Bandit, Wolf, Mönch, Schatten, Oni, Wächter. Dinge: Truhe, Schrein, Altar, Portal, Inschrift, Tor, Pickup.
- S3 `3d/js/world3d.js`: Objekte und Gebäude als instanzierte Modelle je Sorte (ein Draw-Call pro Sorte), Baumart nach Region/Kacheltyp (Sakura in Region 17, dürr in Asche/Lava), Grundfläche/Höhe aus der Struktur, warme Fenster nachts.
- S4: Figuren an ihren echten Positionen als Modelle statt Kapseln; Gegner blicken zum Spieler, Lauf-Animation für Spieler und Gegner, Pickups drehen sich.
- S5: Tag/Nacht aus `SW.Time.h` – Himmel, Nebel, Sonnenstand, Hemisphärenlicht und Fensterlichter wandern durch Morgen/Mittag/Abend/Nacht. Kamera-Drehen per Ziehen auf der rechten Bildhälfte (links bleibt Joystick) oder Q/E; beim Laufen dreht sie sich zurück.
- S6: Wasser als eigene, leicht schwankende Fläche; Chunks werden einzeln gebaut und entladen (kein Voll-Neuaufbau mehr); bei dauerhaft langsamen Frames senkt sich die Renderauflösung einmalig.
- S7: `3d/README.md` mit Stufen, Modell-Anleitung und Stand; Version 0.74.0; `?v=` loader 13; `js/models.js` in der Vorab-Cache-Liste.
- Geprüft (Cloud-Chromium, ohne GPU): Dorf mit Modellhäusern/Bäumen/NPCs, Nacht mit Fensterlichtern, See mit Wasserfläche, Kamera-Ziehen (yaw −0,84), Umschalten 3D↔Pixel, keine JS-Fehler/404. NICHT geprüft: iPhone/fps, Wärme, Chunkwechsel-Ruckler auf Hardware.

World 0.73.1 – NPCs, Truhen, Schreine und Gegner im 3D-Boden (07.12.2026)
- `3d/js/world3d.js`: Figuren und Dinge als Platzhalter-Körper an den echten Positionen – NPCs (Kapsel + Kopf), Gegner (Kapsel, Farbe nach Typ), Truhen (Kasten + Golddeckel), Schreine (Säule + Goldring), Altar, Portal (Torus), Inschriften, Tor, Pickups. Pool je Sorte, pro Frame gesetzt, nur im Umkreis von 70 Kacheln; fehlende Modullisten werden abgefangen.
- Version 0.73.1; `?v=` loader 11.
- Geprüft (Cloud-Chromium, Dorf-Start): NPCs (blau + Kopf), Gegner (rot), Schrein (Säule + Goldring), Pickup (gelb) und Häuser stehen im 3D-Boden; keine JS-Fehler, keine 404; Umschalten 3D↔Pixel weiter in Ordnung. NICHT geprüft: echtes iPhone, fps mit vielen Figuren, Truhen/Schreine außerhalb des Dorfes im Bild.

World 0.73.0 – S2 Anfang: 3D-Weltboden in der offenen Welt (07.12.2026)
- `3d/js/world3d.js` (neu): Terrain-Chunks 16×16 Kacheln, 5×5 geladen, Höhe automatisch aus dem Kacheltyp (Wasser tief, Weg flach, Fels hoch), Farbe aus `SW.World.PAL`; Bäume/Bambus/Felsen/Häuser als Platzhalter (InstancedMesh), Spieler als Kapsel; Kamera hinter dem Spieler, Norden oben; Nebel, eine Sonne, keine Schatten.
- `js/render.js`: im Stil 3D zeichnet `world3d` den Boden (eigener Canvas `#webglworld` unter `#game`), `#game` behält nur Joystick; HUD, Menüs, Kampf unverändert 2D. Eigenes Canvas, weil die Arena ihren Renderer (`#webgl3d`) behält.
- `3d/loader.js` lädt `world3d.js` mit; `sw.js`-Cache und `?v=` (loader 10) nachgezogen. Version 0.73.0.
- Noch offen (S2-Rest): NPCs/Truhen/Schreine/Gegner/Pickups als Billboards, Tag/Nacht-Tönung, Kamera-Drehen, Dorf-Details.
- Geprüft (Cloud-Chromium): Stil 3D → `#webglworld` block, Weltboden mit Hügeln, Weg als braunes Band, Bäume/Häuser/Spieler sichtbar, HUD (Minimap, Kompass, Sprint) intakt; Umschalten 3D↔Pixel blendet den 3D-Boden korrekt aus/ein; Arena (`?demo3d=1`) unverändert; keine JS-Fehler, keine 404. NICHT geprüft: echtes iPhone, fps, Laden beim Chunkwechsel auf echter Hardware.

World 0.72.5 – alter 3D-Renderer wieder aktiv, Arena-Größe übernommen (07.12.2026)
- Entscheidung: der fertige Prototyp (`3d/js/scene.js`) bleibt der Renderer; `3d/view3d.js` ist verworfen (zu wenig: keine Waffe, kein Treffersektor, kein Overlay; dazu sin/cos-Fehler).
- `3d/js/scene.js`: Arena-Radius kommt jetzt aus `SW.Arena.RADIUS` (12) statt fest 9 – Boden, Wand, Pfosten, Ringe und Schattenkamera wachsen mit.
- `index.html` lädt `3d/loader.js?v=9` (nicht mehr den neuen Renderer); `sw.js`-Vorab-Cache wieder `loader.js`, `vendor/three.min.js`, `placeholders.js`, `perf-overlay.js`, `scene.js`; Three.js zurück auf r160.
- `css/main.css`: `#view3d`-Regel entfernt (Canvas heißt `#webgl3d` und liegt unter `#game`). Version 0.72.5, css `?v=` 130.
- Geprüft (Cloud-Chromium, `?demo3d=1`): lädt `loader.js`, `three.min.js` (r160), `placeholders.js`, `perf-overlay.js`, `scene.js` – keine 404, keine JS-Fehler; `#webgl3d` unter `#game`, HUD (Angriffs-Taste) klickbar; `SW.Arena.RADIUS` 12 und Boden/Wand sichtbar größer; Lock-off: S läuft exakt rückwärts (cos/sin, Richtung stimmt), Ziehen nach rechts dreht nach rechts (Boss wandert links raus); FPS-Overlay an. NICHT geprüft: echtes iPhone und fps nach Radius-Umbau.

World 0.72.4 – alles 3D wieder in `3d/` (07.12.2026)
- `js/view3d.js` → `3d/view3d.js`; Three.js nur noch einmal in `3d/vendor/three.min.js` (r149, MIT). `lib/three.min.js` entfällt, `SRC` in `view3d.js` und `index.html` zeigen auf `3d/`.
- Alter Prototyp (`3d/loader.js`, `3d/js/scene.js`, `placeholders.js`, `perf-overlay.js`, `3d/test.html`, `3d/tests/scene_smoke.py`) liegt wieder im Ordner, aber als **Archiv**: kein Script-Tag, kein Cache-Eintrag. Geladen wird nur `3d/view3d.js`; würde `loader.js` laden, überschreibt `scene.js` den neuen Renderer (Fehler 0.72.1).
- `sw.js`-Vorab-Cache: nur noch `3d/view3d.js` + `3d/vendor/three.min.js`. `3d/README.md` neu (Schnittstelle, Regeln, Stand, Rückbau).
- Version 0.72.4; `?v=` view3d 1 (neuer Pfad).
- Geprüft (Cloud-Chromium, `?demo3d=1`): Three.js r149 und `3d/view3d.js` laden aus `3d/`, keine 404, keine JS-Fehler, `SW.View3D.isReady()` true, Arena läuft, HUD (Angriffs-Taste) über dem Bild. NICHT geprüft: echtes iPhone, Offline-Cache nach SW-Update.

World 0.72.3 – freie Kamera stand quer zur Bewegung, Arena zu eng (07.12.2026)
- Ursache 1: `js/view3d.js` rechnete die Blickrichtung mit `(sin yaw, cos yaw)`, Simulation und Bewegung in `arena3d.js` aber mit `(cos yaw, sin yaw)`. Bei Lock-on fiel das nicht auf (Kamera zielt direkt auf den Boss), bei Lock-off stand die Kamera 90° quer: vor/zurück lief seitlich, gefühlt langsam, und Ziehen drehte in die falsche Richtung. Jetzt `cos`/`sin` wie in der Simulation.
- Ursache 2: Arena-Radius 9 – rückwärts waren ab Start nur ~2 Kacheln Platz, dann kam die Wand. `RA` jetzt 12 (`SW.Arena.RADIUS`), `view3d.js` baut Boden/Rand/Wand/Pfosten mit demselben Radius.
- Version 0.72.3; `?v=` arena3d 126, view3d 14.
- Geprüft (Cloud-Chromium, `?demo3d=1`): Lock-off, S gedrückt → Spieler läuft 4,2 Kacheln gerade nach hinten (vorher Wand nach 2), Boss bleibt mittig; Ziehen nach rechts dreht nach rechts (Boss wandert links aus dem Bild), W läuft genau in Blickrichtung (Richtungsfehler < 0,5°); Pixel-2D-Arena zeichnet mit Radius 12 sauber. NICHT geprüft: echtes iPhone 14 Pro.

World 0.72.2 – 3D-Bild verdeckte das HUD (07.12.2026)
- Ursache: `#view3d` hatte `z-index: 1`, alle HUD-Teile (`#mini`, `#compass`, `#pos`, `#menu-btn`, `#banner`, `#cbt`) aber kein `z-index`. Das 3D-Bild lag damit über Minimap, Kompass, Menü-Knopf und Kampftasten – Steuerung lief (Taps gingen durch `pointer-events:none`), man sah sie nur nicht.
- `css/main.css`: `#view3d` auf `z-index: 0` (über `#game`, unter allem HUD). `index.html`: `?v=` css 129. Version 0.72.2.
- Geprüft (Cloud-Chromium, `?demo3d=1`): HP-/Sta-Leiste, Boss-Leiste und Dodge/Block/Special/Heavy/Strike sind wieder sichtbar; `elementFromPoint` auf der Angriffs-Taste liefert `cb-attack` (vorher lag das 3D-Bild darüber). NICHT geprüft: echtes iPhone 14 Pro.

World 0.72.1 – 3D-Ansicht war eingefroren: alter Prototyp im Loader (07.12.2026)
- Ursache: `index.html` lud noch `3d/loader.js` (alter 3D-Prototyp). Bei gespeichertem Stil „3D“ hat dessen `3d/js/scene.js` die Funktionen von `SW.View3D` überschrieben und ein zweites WebGL-Bild gebaut: das Arena-Bild stand still (keine Bewegung, kein Kampf, keine Kamera), bzw. der Stil fiel still auf Pixel zurück.
- `index.html`: Script-Tag `3d/loader.js` entfernt; `js/view3d.js` und `js/config.js` mit neuer `?v=`.
- `js/view3d.js`: `#view3d` sperrt Zeiger/Touch auch inline (`pointer-events:none`, `touch-action:none`), damit das Bild nie Joystick oder Tasten abfängt.
- Version 0.72.1; `?v=` config 175, view3d 12.
- Geprüft (Cloud-Chromium): Neuladen mit gespeichertem Stil „3D“ bleibt 3D, nur ein Canvas `#view3d`, `lockDist` 4,2; Arena im 3D-Bild, Joystick-Drag bewegt den Spieler (`px` ändert sich), Tippen auf Angriff startet `normal`, Kamera-Drag dreht `yaw`; keine JS-Fehler. NICHT geprüft: echtes iPhone 14 Pro und fps (WebGL in der VM läuft ohne GPU-Beschleunigung, ~4 fps, daher keine Messung möglich).

World 0.72.0 – P1: echte 3D-Boss-Arena mit Three.js (06.12.2026)
- `lib/three.min.js` (Three.js r149, 608 KB) liegt im Repo und wird **erst** geladen, wenn der Stil „3D“ gewählt ist.
- `js/view3d.js` (neu): Szene, Kamera, Licht, Boden, Wand, Platzhalter-Gegner, Schatten-Blob, `ensure/setView/show/hide/isReady`. Qualitätsstufen `low` (Handy: 0,75×, keine Schatten) und `high` (PC: Schatten, 1,5×). Stilwechsel lädt automatisch nach; WebGL-Fehler fallen auf Pixel zurück.
- `js/arena3d.js` bleibt unverändert: die Simulation ruft weiter `SW.View3D.*`, die Darstellung kommt jetzt aus WebGL.
- `css/main.css`: Overlay `#view3d` (über `#game`, unter dem HUD). `index.html`: Script-Tag, `?v=` config 174, css 128, view3d 11.
- Testeinstieg: `index.html?demo3d=1` startet mit 3D direkt einen Demo-Kampf (Ruin Warden). Normal: Einstellungen → Grafikstil → 3D, dann in einen Boss laufen.
- Geprüft: Headless-Chromium (SwiftShader), iPhone-13-Viewport: `ensure()` lädt Three.js, Arena startet (`state intro`), Overlay sichtbar, Bild gerendert, keine JS-Fehler; Tier `low` erkannt. NICHT geprüft: echtes iPhone 14 Pro, fps.

World 0.71.29 – Dreiecksschleife an der Festung durch Ruinenturm ersetzt (06.12.2026)
- js/layout-fortress.js: die zwei kurzen Festungswege bildeten ein Dreieck mit drei scharfen Ecken. Jetzt bleibt ein Stich von (4180,2480) nach (4290,2510).
- js/world.js: an dessen Ende steht die „Alte Wacht“ – ein Ruinenturm (4298,2492) mit zwei Mauerresten (4291/4305,2504) und eigenem Kartenpunkt (4300,2503).
- js/config.js / js/lang-de.js: Name `poi_fortruin` = „Old Watch“ / „Alte Wacht“.
- Version 0.71.29; `?v=` config 173, world 146, layout-fortress 117, lang-de 134.
- Geprüft: Karte zeigt den Weg ohne Schleife und den neuen Diamanten, Name wird aufgelöst; Turm und Mauerreste liegen im Weltobjekt-Liste; keine JS-Fehler. NICHT geprüft: Weltansicht der Ruine (Screenshot traf die Stelle nicht) und iPhone.

World 0.71.28 – Stummel geschlossen, Meer auf der Karte dunkelblau (06.12.2026)
- js/layout.js: Weg nach Norden endete bei (1946,1632) im Nichts, jetzt weiter bis (1946,1380) an den Querweg (über den See = Brücke, wie beim bestehenden Weg).
- js/layout-sakura.js: Nebenweg endete bei (4250,1650), jetzt zurück bis (4246,1487) an den Hauptweg.
- js/layout-fortress.js: die zwei kurzen Festungswege endeten einzeln; sie treffen sich jetzt bei (4360,2430) und bilden einen kleinen Ring.
- js/layout-mist.js: Weg endete bei (5276,1900) 380 Kacheln vor Flüsterklamm, jetzt bis zum Ortsmittelpunkt (5600,2100).
- js/ui.js: Meer/unkartierte Fläche auf Karte und Minimap ist nicht mehr schwarz, sondern dunkelblau (18,57,79); nur die Kartenbilder, die Spielwelt bleibt unverändert.
- Version 0.71.28; `?v=` config 172, layout 119, layout-sakura 118, layout-fortress 116, layout-mist 116, ui 126.
- Geprüft: Doppel-/Enden-Prüfung über 26 Wege: keine Stummel mehr außer den vier Ortsenden (Wolkensteppe, Frostwall, Tal der Geister, Flüsterklamm); Karte an den vier Stellen und am Weltrand im Headless-Browser gesehen, keine JS-Fehler. NICHT geprüft: iPhone.

World 0.71.27 – Dunkler Rand um die Wege entfernt (06.12.2026)
- js/render.js: die Lage `#3a2b1e` (dunkler Rand, Breite 2,15) unter der braunen Wegfläche ist weg. Der Weg ist jetzt nur noch Gras-Saum + braune Basis + Erdtextur; an Gabelungen stoßen die Flächen ohne dunkle Naht zusammen.
- js/ui.js: Kartenlinie: Schatten von `rgba(18,14,8,.6)` auf `rgba(40,30,20,.3)` abgeschwächt, damit die Karte denselben weichen Rand zeigt.
- Version 0.71.27; `?v=` config 171, render 194, ui 123.
- Geprüft: Weltansicht bei (1900,2436) und Kartenausschnitt (1950,2400) im Headless-Browser, keine JS-Fehler. NICHT geprüft: iPhone.

World 0.71.26 – Doppelter Ost-West-Weg über dem Lager zusammengelegt (06.12.2026)
- js/layout.js: der Weg Lager → Hollow Caves lief ab Lager auf y 2370, der Weg Lager → Süden auf y 2436, beide 400 Kacheln nebeneinander. Der obere Weg liegt jetzt auf demselben Band (y 2436, Punkte 1716 / 1900 / 2132 geteilt) und zweigt erst bei (2132,2400) nach Norden ab.
- js/layout.js: der Weg nach Norden (Ende 1946,1632) beginnt jetzt an (1769,2436) statt (1769,2395), also auf dem gemeinsamen Band.
- Version 0.71.26; `?v=` config 170, layout 118.
- Geprüft: Kartenausschnitt um (1950,2400) im Headless-Browser: ein Band statt zwei, Abzweig sauber, keine JS-Fehler. NICHT geprüft: iPhone.

World 0.71.25 – Kreuzung Cloudsteppe ist jetzt ein echtes X (06.12.2026)
- js/layout-frontier.js: der Stich zum Ort (2132,3288 → 2284,3340) ist weg; er bildete mit dem Westweg nach Frostwall ein Viereck. Stattdessen trifft der Westweg den Nord-Süd-Weg jetzt an einem gemeinsamen Punkt (2132,3350), der Ort (2284,3340) liegt am Ostarm. Aus dem Viereck wird eine einfache Kreuzung (5 statt 6 Wege).
- Version 0.71.25; `?v=` config 169, layout-frontier 119.
- Geprüft: Kartenausschnitt um (2200,3330) im Headless-Browser: sauberes X, Wolkensteppe am Ostarm, keine JS-Fehler. NICHT geprüft: iPhone.

World 0.71.24 – Kreuzung westlich von Sun Coast zusammengelegt (06.12.2026)
- js/layout-frontier.js: der Weg Region 20 → Cloudsteppe lief ab Camp 64 Kacheln parallel neben dem Weg Camp → Region 20 (auf der Karte ein Rechteck aus zwei Leitungen). Er zweigt jetzt erst bei (2132,3288) ab und führt als kurzer Stich über (2252,3300) nach Cloudsteppe (2284,3340).
- Version 0.71.24; `?v=` config 168, layout-frontier 118.
- Geprüft: Kartenausschnitte (2100,2436) zeigt nur noch ein T statt des Rechtecks, (2220,3320) zeigt den Stich nach Cloudsteppe; beides Headless ohne JS-Fehler, Layout per Node geladen (6 Wege, keine offenen Enden). NICHT geprüft: iPhone.

World 0.71.23 – Doppelte Wegstrecken und Hinode-Haken entfernt (06.12.2026)
- js/layout.js: der Zulauf zum Dorf Hinode bog vor dem Knoten (797,1165) zurück ((947,1071) → (819,1180) → (797,1165)); auf der Karte stand dort ein Stummel. Jetzt glatt über (880,1136).
- js/layout.js: der Weg Camp → Norden (1946,1632) startete ab Camp auf demselben Band wie Camp → Hollow Caves (rund 70 Kacheln doppelt); er beginnt jetzt am gemeinsamen Punkt (1769,2395).
- js/layout-frontier.js: Camp → Region 23 lief rund 420 Kacheln auf dem Band von Camp → Region 20; er zweigt jetzt bei (2132,2436) ab.
- js/layout-frontier.js: Region 21 → Region 24 lief rund 410 Kacheln parallel zu Region 20 → Region 24; er endet jetzt an der Abzweigung (3700,4050).
- Version 0.71.23; `?v=` config 167, layout 117, layout-frontier 117.
- Geprüft: Prüfung über alle 27 Wege (Abstand < 3 Kacheln, Strecke > 30 Kacheln) findet keinen Doppelweg mehr (vorher drei: layout 7/11, frontier 0/1, frontier 3/4); Kartenausschnitte Hinode, Camp, Gezeitentempel, Cloudsteppe im Headless-Chromium ohne JS-Fehler gesehen. NICHT geprüft: iPhone.

World 0.71.22 – Wegstücke Sakura (Ost) und Region 25 (Nord) aus den gelieferten Kartendateien (06.12.2026)
- js/layout-sakura.js: Sakura-Weg ab (4350,1490) über (4540,1390) hinaus nach Osten verlängert bis (4780,1548) — neue Punkte (4662,1407), (4722,1502), (4780,1548).
- js/layout-interstice.js: Weg von Region 25 (3260,3050) über (3159,2653) hinaus nach Norden verlängert bis (3440,2300) — neue Punkte (3160,2480), (3190,2350), (3260,2300), (3440,2300).
- Nicht übernommen: js/layout.js der Lieferung hat den älteren Hinode-Verlauf ohne die 0.71.21-Korrektur, js/layout-frontier.js fehlt die direkte Straße Camp → Region 23. Beide bleiben auf dem Stand von main.
- Version 0.71.22; `?v=` config 166, layout-sakura 117, layout-interstice 117.
- Geprüft: Dateigrößen gleich den gelieferten Dateien (2344 / 2019 Bytes), `node --check`. NICHT geprüft: Karte/Spielsicht, iPhone.

World 0.71.21 – Weg-Lücke Iron Peaks → Sakura geschlossen, Haken bei Hinode weg (06.12.2026)
- js/layout.js: neue Straße vom Knoten Iron Peaks (3185,1566) nach Osten bis zum Sakura-Weg (3600,1500). Vorher endeten beide Wege mit ~415 Kacheln Lücke, auf der Karte war dort keine Verbindung.
- js/layout.js: der Weg Hinode → Grove startete mit einem Haken zurück über den eigenen Zulauf ((797,1165) → (822,1180) → (922,1099)); die ersten beiden Punkte liegen jetzt bei (860,1186)/(925,1190). Dadurch war der Zulauf doppelt gezeichnet (zwei Bänder) und bildete einen Knoten.
- Version 0.71.21; `?v=` config 165, layout 116.
- Geprüft: `node --check`; `SW.World.roads` = 27 Linien, neue Straße liegt 1,6 Kacheln vom Messpunkt (3400,1533); bei Hinode ist nur noch eine Linie innerhalb 2,4 Kacheln von (820,1180) (vorher zwei). NICHT geprüft: iPhone, Spielsicht an beiden Stellen (nur Kartenansicht im Überblick).

World 0.71.20 – Knick im verschmolzenen Weg weg (06.12.2026)
- js/world.js: `mergeParallel()` nahm vorher alle Nachbarn im Radius und setzte jeden Punkt hart auf deren Mittelwert. An der Reichweite-Grenze sprang die Kurve dadurch um bis zu 2,5 Kacheln → sichtbarer Zacken im Band.
- js/world.js: jetzt nur noch der **nächste** Partner, Anziehung mit Blende: im Kern (bis 2 Kacheln) voll, zwischen 2 und 5 Kacheln linear auf 0 (`FADE = 3`). Danach zwei glättende Durchläufe über jede Wegekurve (0,25 / 0,5 / 0,25, Enden fest).
- js/world.js: derselbe Weg verschmilzt mit seinem Rückweg nur bei Gegenrichtung (Dot < −0,8) und mindestens 6 Punkten Abstand; Nachbarpunkte bleiben, sonst würden Kurven plattgedrückt.
- Version 0.71.20; `?v=` config 164, world 145.
- Geprüft: `node --check`; headless X829/Y1170: glattes Band, kein Knick, keine JS-Fehler. NICHT geprüft: iPhone.
- Offen: bei X860/Y1147 laufen weiterhin drei schmale Wege nebeneinander (echte, getrennte Routen, ~3 Kacheln Abstand) – nicht verschmolzen.

World 0.71.19 – Nahe Wege verschmelzen, Kreuzungen ohne dunkle Kante (06.12.2026)
- js/world.js: neue Funktion für die Wegekurven (`ROAD_CURVES`) und `mergeParallel()`: Punkte zweier Wege, die näher als 5 Kacheln laufen und parallel sind (Richtungs-Dot > 0,9), werden auf die gemeinsame Mitte gezogen – 5 Durchläufe, volle Angleichung. Der Rückweg desselben Wegs (Schleife/Haarnadel) zählt mit, wenn er mindestens 12 Punkte entfernt liegt. Danach teilen sich die Wege ein Band und gabeln erst, wo sie wirklich auseinandergehen. Echte Querkreuzungen bleiben unberührt (Richtungsfilter).
- js/world.js: `lineIndex()` nimmt fertige Kurven entgegen, Maske (`RI`) und Zeichnen (`ROAD_LINES`) nutzen dieselben verschmolzenen Kurven – sonst läuft Deko neben dem Band.
- js/render.js: jeder Weg ist ein eigenes `Path2D`, gestrichen wird Lage für Lage (Saum alle → Rand alle → Erde alle). Damit deckt die Erdkante an einer Gabelung den Rand des anderen Wegs zu; vorher schnitt eine dunkle Kante als spitzer Keil in die Fläche.
- Version 0.71.19; `?v=` config 163, world 144, render 193.
- Geprüft: `node --check` alle `js/*.js`; headless X829/Y1170 (deine Stelle): ein geschlossenes Band statt Gras-Splitter mit dunklem Keil; keine JS-Fehler; Merge kostet ~63 ms beim Start (Messergebnis im Browser). NICHT geprüft: iPhone, ganze Karte abgelaufen. Wege können durch das Verschmelzen bis ~2 Kacheln wandern.

World 0.71.17 – Wege schmaler, Linien zu Zügen verkettet (06.12.2026)
- js/render.js: Wegband von 2,75 auf 1,9 Kacheln Kern verkleinert (Rand 2,15, Saum 3,0/2,4). Zwei nah parallele Wege wirkten vorher als eine breite Platte mit Grasnaht.
- js/render.js: Erdflecken, Grasbüschel, Blumen, Steine und Kiesel auf die neue Bandbreite gezogen (Abstände ×0,55–0,65).
- js/render.js: `roadChains()` verkettet Segmente, die punktgenau aneinander enden, zu einem Zug – ein Stroke, ein Rand, keine Doppelkante an der Naht.
- Version 0.71.17; `?v=` config 161, render 192.
- Geprüft: `node --check` alle `js/*.js`; Sichtprüfung headless bei X847/Y1158 und X860/Y1147: zwei getrennte schmale Wege statt einer breiten Fläche. NICHT geprüft: iPhone.

World 0.71.16 – Wege-Stand und flacher Boden zusammengeführt (06.12.2026)
- Merge von `main` (0.71.8: flache Gras-/Waldkacheln, `R.plainTiles`, `paintPlainSeams`, `p.rescue`, 3D-Ansicht) in den Wege-Stand (0.71.15: deckendes braunes Wegband, Mäandern, Grasbüschel/Blumen/Kiesel auf dem Weg).
- js/render.js: `drawTerrain` nimmt den Boden unter Wegkacheln (`groundUnder`), lässt im flachen Modus die Mix-Sprites weg und legt Naht-Glättung plus Wegband/Details darüber; `roundPathCorners` bleibt erhalten.
- js/decor.js: Deko-Listen je Region bleiben, dazu `OK_PLAIN`/`WOODS` für flächige Gras-/Waldkacheln; Sperre am Wegband (2,1 Kacheln) bleibt.
- Version 0.71.16; `?v=` für config 160, world 143, render 191, decor 13; player 124, 3d/loader.js unverändert.
- Geprüft: `node --check` alle `js/*.js` und `3d/js/*.js`; `3d/tests/scene_smoke.py` 20/20; Startseite headless geladen. NICHT geprüft: Sicht/Optik der Wege, iPhone.

UI 0.71.15 – Wege deckend braun mit Maandern (06.12.2026)
- `js/render.js`: kein halbtransparenter Trampelstreifen mehr. `drawRoadRibbon` zeichnet einen weichen Gras-Saum (Alpha 0,10/0,16), einen dunklen Rand `#3a2b1e` (3,05 Kacheln) und darauf Basis `#6b5138` plus Erdtextur (je 2,75 Kacheln), alles additiv gestrichen mit runden Enden/Ecken. `roadDetails` legt Grasbueschel (eigene `grassTuft`-Striche), Blumen-Sprites, Kiesel und kleine `deco_rock_a/b` auf den Weg, Erd-Flecken nur noch Alpha 0,22.
- `js/world.js`: `roadCurve` bekommt ein leichtes Maandern (zwei Sinuswellen, Amplitude ~1,9 Kacheln, an den Enden ausgeblendet), damit auch lange Geraden kurvig sind. Maske und Render nutzen dieselbe Kurve.
- Version 0.71.15; `?v=` fuer config, world und render in `index.html`.
- Geprueft: `node --check`; Node-Harness `roadcheck2` (Kreuzungs-Mulden 4, 26 Regionen angebunden, Wegkacheln 1173/1173 zusammenhaengend, Coverage 1,0); Sichtpruefung im Cloud-Browser (Bambuswald): braunes Band, runde Ecke, Blumen und Steine. **Offen:** iPhone, Frame-Zeit nicht neu gemessen.

UI 0.71.13 – Steine als Pixel-Sprites, Wege kräftiger (06.12.2026)
- `js/render.js`: Feldsteine nutzen jetzt `R.drawSprite` mit `deco_rock_a`/`deco_rock_b` (0,5–0,85 Kacheln breit) statt grauer Ellipsen; Fallback bleibt ein zweitonniges Polygon. Häufigkeit auf 5,5 % der Weg-Samples gesenkt.
- Weg kräftiger: Trampelstreifen Alpha 0,09–0,16 (vorher 0,07–0,13), Erdstreifen 0,24 bei 1,9 Kacheln Breite, Erd-Flicken 0,17–0,33.
- Version 0.71.13; `?v=` fuer config und render in `index.html`.
- Geprueft: `node --check`; Sichtpruefung im Cloud-Browser (Bambuswald, Dorfplatz): Weg deutlicher, Steine als Pixel-Rocks. **Offen:** iPhone.

UI 0.71.12 – Wege breiter und Ecken weiter (06.12.2026)
- `js/world.js`: `fillet()` rundet jeden Layout-Knick mit einer quadratischen Kurve ueber bis zu 10 Kacheln aus, danach 2× Chaikin. `roadHalf` 1,7–2,2 (vorher 0,92–1,2), Kreuzungsradius 4,6 statt 2,9, Objektabstand 6,4 statt 3,5, Fuell-Paesse 4 statt 2.
- `js/render.js`: Bandbreiten ×1,85 (5,2 / 4,1 / 3,0 / 1,95 Kacheln), Erdstreifen 1,75, Erd-Flicken und Steine groesser; Flicken bewusst kleiner als die Bandbreite, damit sie nicht als Sandpfuetzen wirken.
- `js/decor.js`: Deko-Abstand 2,1 Kacheln.
- Version 0.71.12; `?v=` fuer config, world, render und decor in `index.html`.
- Geprueft: `node --check`; Node-Harness (Kreuzungs-Mulden 2 ≤ 10, Regionen 20–25 angebunden); Sichtpruefung im Cloud-Browser (Bambuswald): Band ~7 Kacheln sichtbar, Boegen statt Knicke. **Offen:** iPhone.

UI 0.71.11 – Wege nur noch angedeutet (06.12.2026)
- `js/render.js`: Das volle Erdband ist weg. `drawRoadRibbon` zeichnet vier gestaffelte Streifen aus hellem, plattgetretenem Gras (Breiten 2,8 / 2,2 / 1,6 / 1,05 Kacheln, Alpha 0,07–0,13) und darin einen schwachen Erdstreifen (Alpha 0,17, 0,95 Kacheln).
- `roadDetails`: Erd-Flicken entstehen aus je drei versetzten, halbtransparenten Ellipsen (Alpha 0,12–0,24) mit Wegtextur — ausgefranster Rand, Gras scheint durch. Dazu Kiesel und seltene Feldsteine (grau, zweitonnig).
- Sackgassen-Auslaufen und Kreuzungs-Naht entfallen, weil es keine deckende Kante mehr gibt. `js/decor.js` laesst Deko bis 1,1 Kacheln an den Weg heran.
- Version 0.71.11; `?v=` fuer config, render und decor in `index.html`.
- Geprueft: `node --check`; Sichtpruefung im Cloud-Browser (Bambuswald). Drei Zwischenstaende verworfen (Insel-Flecken, zu grelle Ovale, harte Bandkante). **Offen:** iPhone.

UI 0.71.10 – Wege mit BOTW-Details (06.12.2026)
- `js/render.js`: `roadDetails()` zeichnet pro Weg-Sample (alle 0,5 Kacheln, deterministisch gehasht) flache, laengs gerichtete Erd-Flecken (Alpha 0,16–0,18), zwei winzige Kiesel, dreiteilige Grasbueschel knapp innerhalb der Kante und drei Erdkruemel knapp ausserhalb. Erdkruemel nur auf begehbarem Boden (kein Wasser, Lava, Fels, Bruecke, Wand, Treppe).
- Groessen an die Kachelgroesse gekoppelt (rund 4,5 % pro Pixelstein), damit es bei jedem Zoom gleich fein bleibt.
- Version 0.71.10; `?v=` fuer config und render in `index.html`.
- Geprueft: `node --check`; Sichtpruefung im Cloud-Browser (Dorf-Kreuzung, Bambuswald): Flecken/Kiesel/Grasbueschel sichtbar, keine Bloecke mehr. Erste Fassung hatte zu grosse, deckende Ellipsen (verworfen). **Offen:** Nahtlinie an rechtwinkligen Wegtreffpunkten, iPhone.

UI 0.71.9 – Wege als geschwungenes Band, keine Kacheltreppen (06.12.2026)
- `js/world.js`: `roadCurve` glättet Layout-Wege 5× (statt 3×) → langgezogene Kurven ohne kurze Ecken. `roadHalf` 0,92–1,2 Kacheln, `roadDist` exportiert.
- `js/render.js`: `groundUnder()` zeichnet unter Wegkacheln den Nachbarboden; die sichtbare Wegfläche ist ein Stroke mit Wegtextur-Pattern (`drawRoadRibbon`), Breite 2,05 Kacheln, runde Ecken, nur echte Hindernisse (Brücke, Wasser, Lava, Fels) unterbrechen. Sackgassen laufen in drei Stufen aus; an Kreuzungen entfällt das Auslaufen. Weg-Bounding-Boxen und Sichtbarkeitsprüfung vor `W.t()`, damit keine Chunks außerhalb des Blicks gebaut werden.
- `js/decor.js`: keine Deko im Wegband (`W.roadDist < 1.9`), weil das Band breiter ist als die Kachelmaske.
- Version 0.71.9; `?v=` für config, world und render in `index.html`.
- Geprüft: `node --check`; Node-Harness (Kreuzungs-Mulden 4 ≤ 10, Regionen 20–25 angebunden, alle Wegkacheln im Spawn-Umkreis in einer Komponente); Sichtprüfung im Cloud-Browser an Dorf-Kreuzung und Bambuswald (Band geschwungen, Enden laufen aus, 0,71 s/Frame wie ohne Wege → kein Performance-Regress). **Offen:** feine Nahtlinien an rechtwinkligen Wegtreffpunkten, iPhone.

UI 0.71.8 – Naturpfade und ruhiger Boden mit Deko je Region (06.12.2026)
- `js/world.js`: Wege sind Naturpfade. `roadHalf()` schwankt weich zwischen 0,9 und 1,55 Kacheln (Sinus + Chunk-Hash), `onRoad()` franst die Kante mit einem Hash-Sprenkel aus. Die Kreuzungsregel (zwei Wege ≤ 2,9 Kacheln) bleibt.
- `js/render.js`: `roundPathCorners()` entfernt, damit keine Viertelkreis-Ecken mehr entstehen; Wegkanten nutzen weiter Kachel 1/2, per Hash gemischt. Boden zeichnet nur noch eine Basiskachel (`variant = 0`) statt 12 Varianten/Spiegelungen; Regionston bleibt über `REGION_TILE_FILTERS`.
- `js/decor.js`: Deko-Listen je Region (Bambus, Schnee, Vulkan, Düne, Sun Coast, Karst, Sakura, Festung, Flüsterklamm, Drachenwall, Geistertal, Frostwall, Wolkensteppe, Jade, Verdant). Dichte von 3 auf 5 Versuche pro 8×8-Chunk; Blumen nur auf Gras/Waldboden. Dorf-Deko weiter nur an Gebäuden.
- Version 0.71.8; `?v=` für config, world, render und decor in `index.html`.
- Geprüft (Node-Harness): Wegbreite 0,25–4 Kacheln gemessen (Mittel 2,4), alle Wegkacheln im Spawn-Umkreis in einer Komponente, Kreuzungs-Mulden 5 (Grenze 10), Regionen 20–25 angebunden; Deko 424 Teile im Spawn-Bereich, 0 auf Hindernis/Weg/Wasser/Gebäude, deterministisch, alle Sprite-IDs im Atlas, Dorf-Deko nur an Gebäuden. `node --check` grün. **Nicht geprüft:** Sicht/Optik, Browser-Suite (kein Playwright/Chromium in der Sandbox), iPhone.

Sammelmerge 0.71.7 – Region-Musik, Höhlen-Innenraum mit Truhe, Lauf-Protokoll, Erste Schritte (05.12.2026)
- `js/audio.js`: acht Musik-Stimmungen je Region (Dorf, Wald, Bambus, Schrein, Gipfel, Wasser, Ruinen, Höhle). Regionswechsel erst am Taktende (jede 8. Note), dabei senkt `dip()` die Musikbus-Lautstärke kurz auf 30 % und blendet über ~0,5 s zurück.
- `js/world.js` + `js/inventory.js`: Kartenmarker `cave` sitzt auf der Höhlenmitte; feste epische Truhe im Höhlen-Innenraum (`chest_cave_temple`, 3 Essence, Offen-Zustand im Spielstand). Teppich aus der Höhlen-Einrichtung entfernt.
- `js/render.js`: `caveRoom()` zeichnet den Höhlen-Innenraum als Fels (unregelmäßiger Rand, Kies-/Muldenboden, Moos, Stalaktiten, Kristalllicht, Durchgang ohne Türblatt); Fläche und Türkoordinaten unverändert, Kollision bleibt gleich.
- `js/progress.js` + `js/combat.js` + `js/worldcombat.js` + `js/inventory.js`: Lauf-Protokoll (Spielzeit, Siege, Niederlagen, verdiente Ryō) im Spielstand und in den Einstellungen anzeigen.
- `js/quests.js`: Erste-Schritte-Karte im Quests-Tab (Ältester ansprechen, Holz schlagen, Schrein aktivieren), hakt sich selbst ab.
- `tests/ui_screens.py`: Screenshot-Set im Handy-Querformat (852×393@2x) mit Prüfungen für JS-Fehler, Suchfeld ≥16 px + `border-box`, Überlauf, Höhle/Truhe und leere Bilder. Bewusst nicht in der CI.
- Version 0.71.7; `?v=` für config, audio, world, render, menus, progress, combat, inventory, quests in `index.html`.
- Geprüft: `node --check` über alle `js/*.js`; Node-Harness für Musik (14 Checks), Höhle/Truhe (11), Höhlen-Zeichnung (9) und Lauf-Protokoll (6) – alle grün. **Nicht geprüft:** Sicht/Optik, iPhone, Screenshot-Set (Chromium startet in der Arbeitsumgebung nicht).

World 0.71.8 – Flacher Gras-/Waldboden, Steckenbleiben-Schutz (06.12.2026)
- Aus Commit `12dafc8` (Branch `3d-prototype`) herausgelöst: nur Welt-Änderungen, hier auf `main`. Der 3D-Teil (Lock-on-Reichweite in `js/arena3d.js`, `3d/js/scene.js`) bleibt im Branch `3d-prototype`.
- assets/images/world/world-plain-tiles.png + tools/build_plain_tiles.py: flache Gras-/Waldkacheln mit gemischten Farben, weichen Nähten und Wald-Deko; tools/dev_headless_fonts.sh für Headless-Tests.
- js/render.js: `R.plainTiles` zeichnet Gras/Wald mit den flachen Kacheln, `paintPlainSeams()` glättet Kanten; Raum-Innenrand `ROOM_INSIDE_MARGIN` (Spieler blieb am Türrand stecken).
- js/player.js: `p.rescue()` schiebt die Figur auf das nächste freie Plätzchen, wenn sie in einem Hindernis steht.
- js/world.js, js/decor.js: Anpassungen an die neuen Kacheln und Deko; sw.js: Kachelbild im Vorab-Cache.
- Version 0.71.8; `?v=` für config, render, decor, player, world erhöht; tests/sprite_assets_smoke.py prüft decor.js ohne feste Versionsnummer.
- Geprüft (Sandbox, Chromium ohne Gerät): `node --check` alle js; decor_, room_tiles_, house_entry_, cave_entry_, props_, pickup_regression, visual_ und sprite_assets_smoke bestanden. NICHT gelaufen: volle Regression (7 Teile), Gerätetest iPhone.

UI 0.71.4 – Bodenübergänge spiegeln richtig, kaputte Höhlenkacheln entfernt (05.12.2026)
- js/render.js: Der 50/50-Bodenblend (`paintTerrainTransitions`) hielt immer die Süd-/Ost­hälfte der Kachel. Bei Nord- und Westnachbarn landete die Nachbartextur darum um 180° verdreht auf der falschen Seite. Jetzt werden diese Kanten vor dem Zeichnen gespiegelt.
- js/render.js: `EXTRA_TILE_VARIANTS` nutzt für `T.CAVE` nicht mehr die Zellen 16–18 aus `world-extra-tiles.png`. Diese Zellen sind um einige Pixel verschoben und enthalten blaue Sprenkel und Mauerreste; Höhlenboden kommt jetzt wieder aus `world-tiles-full.png`.
- js/render.js: `T.ROCK` in die Blend-Liste aufgenommen, damit Fels-/Gras-Kanten nicht mehr die flachen Farbbalken (`EDGE_COLORS`) zeigen.
- Version 0.71.4 (js/config.js); `?v=` für config.js und render.js in index.html erhöht.
- Geprüft: `node --check`; Sichtprüfung Höhle, Karst-Plateau und Dorf; `visual_assets_smoke`, `sprite_assets_smoke`, `room_tiles_regression` und Regressionsteil 6 grün. Offen: iPhone.

UI 0.71.3 – Innenraum nur durch die Tür, Steinböden in Steinbauten, Joystick-Fix (05.12.2026)
- js/world.js: `trackRoom()` öffnet den Innenraum nur noch über den Türkanal (`roomInDoorway`) oder wenn der Spieler schon im Gebäudekörper steht (Laden/Teleport). Vorher genügte `y >= roomBody.y0`, darum ließ sich der Innenraum seitlich am Haus vorbeilaufen.
- js/render.js: `interior()` nutzt für `cave`, `shrine`, `hall` und `tower` eine Steinpalette (Wand-/Bodenfarbe, doppelt so große Quaderfugen, keine Holzstreifen). Häuser und Hütten bleiben mit Holzboden.
- js/trials.js: Joystick-Anzeige rechnete `clientX * dpr` in einem bereits herunterskalierten Puffer (Pixel-Modus mit `renderScale`); dadurch war der Kreis doppelt so groß und verschoben. Jetzt Skalierung `cw / window.innerWidth`.
- tests/regression.py: neue Prüfung „Innenraum nur durch den Türgang“ (Teil 1, jetzt 33 Prüfungen).
- Version 0.71.3 (js/config.js); `?v=` für config.js, world.js, render.js und trials.js in index.html erhöht.
- Geprüft: `node --check`, Browser-Probe (Tür betritt, Seite nicht), Sichtprüfung Steinboden im Schrein, `house_entry_`, `room_tiles_`, `cave_entry_` und Regressionsteile 1 und 6 grün. Offen: iPhone und die gemeldete Kachel-Teilung (Richtung unklar).

Testlauf 05.12.2026 – volle Regression grün, neue Wege-Prüfungen eingebaut
- `tests/regression.py` um sechs Prüfungen erweitert: Weglinien vollständig in der Welt, Regionen 20–25 ans Wegenetz angebunden, Kreuzungen gepflastert (max. 10 Gras-Mulden), keine freistehenden Stein-Säulen, Karte nutzt `W.roads`, Skilltree-Symbole als SVG ohne Emoji.
- Alle sieben Teile gelaufen: 160 Prüfungen, 0 Fehler; alle Einzeltests grün außer `props_regression.py` (erwartet `/home/claude/props.png`, nicht im Repo).
- `tools/validate_data.py`: Navigation-Timeout 30 s -> 90 s; unter Browserlast lief der Validator sonst in einen Timeout (Teil 3 war rot).

UI 0.71.2 – Wege durchgehend, Kreuzungen gepflastert, Laternen nur an Schreinen, echte Skill-Icons (04.12.2026)
- js/world.js: Wege werden als Vektorlinien aus den Layoutdaten gezeichnet (3x Chaikin-geglättet, `roads` exportiert), nicht mehr aus dem groben Übersichts-Scan; die Karte (`ui.js`) zeichnet dieselben Linien, damit beim Hineinzoomen keine Lücken entstehen. Neue Wege für die Regionen 20–25 in `layout-frontier.js` und `layout-interstice.js` (per BFS über Landkacheln, ohne Meeresüberquerung).
- js/world.js: `twoRoads()` (zwei verschiedene Weglinien in Reichweite = Kreuzung) plus Füll-Pass in `chunk()` schließt 1–2 Kachel breite Grasritzen zwischen Wegen; Kreuzungen sind damit durchgehend gepflastert.
- js/world.js: alle freistehenden Stein-Säulen (`add('pillar', ...)`) und `O.PILLAR` entfernt; `objAt` liefert dort nur noch Fels oder Baum. Laternen an Dörfern/Schreinen bleiben.
- js/render.js: `roundPathCorners()` rundet Außenecken (Radius .5 Kachel) und füllt Innenecken mit Weg auf, statt harter 90°-Kanten; `jaggedClip()` ersetzt die gerade Kachelmitte bei Regionsübergängen, flache Farbbalken (`EDGE_COLORS`) für Weg/Weg und Land/Land entfallen.
- js/render.js: Schrein zeichnet wieder die Steinlaterne (die Schrein-Halle wirkte wie ein Mini-Haus in der Welt); nur Dörfer haben Häuser.
- js/menus.js + css/main.css: Skilltree-Symbole als eigene Inline-SVG-Pfade (`GLYPH_PATHS`, `glyphIcon()`), keine Emoji-/Unicode-Glyphen mehr.
- Version 0.71.2 (js/config.js); `?v=` in index.html für main.css, layout-frontier, layout-interstice, world, render, ui und menus erhöht.
- Geprüft: `node --check` über alle js-Dateien; Node-Harness für den Weltgenerator (26 Wege, 0 Säulen, 0 `O.PILLAR`, keine Meer-Samples auf den neuen Wegen, Kreuzungs-Karte als ASCII vorher/nachher); Browser-Sichtprüfung im Cloud-Browser (Hinode Village, Sun Coast, Wolkensteppe, Ruinen, Karte Zoom 4/16, Skilltree). Kein Testsuite-Lauf (kein Chromium/Playwright in der Sandbox).
- Offen: iPhone-/Gerätetest.

UI 0.71.1 – Tagebuch-Suche ohne iOS-Zoom, Dekor-Laternen raus (04.12.2026)
- css/main.css: Neue Regel `.jsearch` mit 16px Schrift, Box-Sizing und eigener Optik; auf iOS zoomt die Seite beim Antippen eines Suchfelds unter 16px, darum sprang das Tagebuch-Layout. Native Such-Dekorationen ausgeblendet.
- js/decor.js: `lantern` und `lantern_b` aus der Dorf-Dekorliste entfernt (die großen Steinlaternen in der Welt).
- Version 0.71.1 (js/config.js); `?v=` für main.css und decor.js in index.html erhöht.

UI 0.71.0 – Sprite-Atlas + Skilltree gemergt: Deko-Hütten draußen, Dorfbau/Sakura/Altar ok, Skilltree untereinander (04.12.2026)
- Merge der zwei grünen Branches in main: `sprite-atlas` (PR #45, Hut-/Altar-Fix, Sprite-Mix) und `fix/skilltree-untereinander` (Karma kompakt oben, Skilltree Mitte, Charakter unten).
- Version 0.71.0 (js/config.js); `?v=` in index.html für alle geänderten Dateien (main.css, config.js, world.js, menus.js, seals.js) erhöht.

UI 0.70.2 – Skilltree-Tab untereinander: Karma kompakt oben, Charakter unten (04.12.2026)
- Version 0.70.2 (js/config.js); `?v=` in index.html für css/main.css, js/menus.js und js/config.js erhöht.
- Ursache: `#menu-panel` ist eine Flex-Zeile, deshalb standen die drei Seiten des Skilltree-Tabs (Charakter, Karma & Yin-Yang, Skilltree) nebeneinander und wurden je auf ~1/3 Breite gequetscht. Die Fähigkeiten-Seite löst das schon mit `.sk-wrap`; der Skilltree-Tab nutzt jetzt denselben Block.
- Reihenfolge neu (menus.js M.skilltree): Karma & Yin-Yang kompakt oben (`M.karma(p, true)` -> `.pn-compact`: 12px, flachere Balken, engere Zeilen), Skilltree in der Mitte in voller Breite, Charakterwerte unten (`M.character(p)` am Ende, auch im gesperrten Zustand ohne Meister).
- Geprüft: `node --check` über js/menus.js und js/config.js; jsdom-Lauf (DE, v0.70.2): ein `.sk-wrap` als einziges Panel-Kind, drei Abschnitte in der Reihenfolge Karma & Yin-Yang / Skilltree / Charakter, Karma mit pn-compact und 3 Balken, Skilltree-Viewport vorhanden, 6 Charakterwerte mit „+“, gesperrter Zustand zeigt Sperrtext plus Charakterblock, keine Ladefehler, keine jsdom-Fehler.
- Offen: Sichtprüfung im Browser/iPhone. Chromium startet in der Cloud-Sandbox nicht (fehlende Systembibliotheken, kein root); geprüft ist die DOM-/CSS-Kette, nicht das Schriftbild auf dem Gerät.

UI 0.70.6 – Deko-Hütten draußen, Dorfbau und Sakura-Gartenhütten wieder da, Altar wieder bei 3.4 (04.12.2026)
- js/world.js: Der Guard `if (type === 'hut') return s;` in `add()` hat jede Hütte verworfen, auch die Dorfprojekte (`addProjectStructure` -> `add('hut', ...)`), darum schlug `Phase 0.59 ... storehouse` fehl (Regression Teil 1).
- Jetzt verwirft `add()` Deko-Hütten nur ohne `keep`-Flag; `addProjectStructure` und die zwei Sakura-Gartenhütten (`grp = 'sakura'`) setzen `keep = true`. Dorfbau funktioniert wieder, Daten-Validator bleibt bei `Strukturgruppe sakura: 2`.
- spritemix_regression zählt nur noch Hütten ohne Gruppe (Deko-Hütten), damit die Sakura-Gartenhütten nicht als Deko gelten.
- js/seals.js: Altar-Abstand wieder 3.4 Einheiten (`portal.x + 3.4`). Der Branch hatte ihn für das größere Altar-Sprite auf 4.3 geschoben, Regression Teil 5/6 verlangen den Altar direkt neben dem Tor.
- Version 0.70.6 (js/config.js), `?v=` für config.js, world.js und seals.js in index.html erhöht.

Phase 0.70 (Version 0.70.0): Tab-Reihenfolge, Händler-Szenen, Karma-Varianten, Tagebuch (04.12.2026)
- Menü-Tabs (ui.js): Map, Inventory, Character, Skills, Skilltree, Karma & Yin-Yang, Quests, Tagebuch, Settings ganz unten. Character/Karma nur im Pixel-Modus.
- Dialog: trigger.role (nur Nicht-Quest-NPCs) und when.karma [min,max] (null = offen). Händler/Schmied (weapon, armor, general, smith): einmalige Szene vor dem Shop (shops.js S.open), danach Shop. Je Rolle Erstbegegnung + Karma gut (>=30) + Karma schlecht (<=-30). Elder/Hermit/Sage/Watch: je eine einmalige Karma-gut/schlecht-Szene. +20 Szenen (158 gesamt).
- Tagebuch (menus.js M.journal, Dialog.journal): gesehene Szenen als Textprotokoll zum Nachlesen, keine Folgen/Karma. Neue Texte tab_journal, journal_* (EN/DE).
- Tests: dialog_regression um Händler-Szene, Karma-Varianten, Tagebuch erweitert; Tippen per Skip-Taste (laufzeitunabhängig). shop_ui_regression markiert Szenen vorher als gesehen.
- Nicht gemacht: Höhle betretbar, schmale Wege, weicher Bodenübergang, Balance, Sprite-Verkleinerung (Sprites nicht im Zip), iPhone-Test.
- Deko aus Phase 0.67 (Torii, Laternen, Fässer, Kisten, Wagen) war schon eingebaut; nur Tür-/Gitter-Eingang der Höhle fehlt (ohne Höhlenzugang sinnlos).

Phase 0.69 (Version 0.69.0): Merge main -> PR 37 (03.12.2026)
- Version 0.69.0 (js/config.js). Regression: page.goto in start() mit 90 s Timeout + 1 Wiederholung (CI-Flake in Phase 19 danach).
- Waffen-Icons (assets/images/items/icons/<id>.png) in Arena, Duell, Welt-Schwung (R.drawWeapon, K.gfx.weaponId). Felsen: Rand=Crag, Innen=Cobble. Shop/Schmied-Icons geprüft (Headless: alle Zeilen mit Bild). Offen: iPhone-Sichtprüfung, Berg-Sprites (Seamless-Fills+Kanten+Ecken), seal_gem_* ohne Icon.
- main (Dialogsystem 0.68, Ninja-Wellen, Fels/Weg-Ordnung, 50/50-Übergang, Dialog-Test) in Branch fix/phase-0.63c-regression-pickups gemergt. Bei Doppelungen gewinnt der PR-Stand: Sprite-Atlas (props-atlas.json), decor.js, Truhen-/Lagerfeuer-Rendering.
- Erweiterte Talk-Szenen (dialogs_expanded_flavor) eingebaut: 138 Szenen; *_after_oni einmalig, danach wiederholbare Szenen; Dialog.find wählt erst ungesehene einmalige, sonst die zuletzt definierte wiederholbare.
- Item-Icons (berry, armor_oni, blade_heaven, armor_celestial) im PR.
- CI: decor_/spritemix_/props_regression NICHT in der CI: sie prüfen die alte Einzel-Sprite-Pipeline (assets/images/sprites/manifest.json, nicht im Repo). mix.js bleibt, greift ohne Einzel-Sprites auf Fallback.
- Offen: iPhone-Test; volle regression.py nach Merge siehe CI.

Phase 0.68 / PR 37 – Händler-UI, Baumfäll-Fokus und Pixel-Menü (02.12.2026)
- Rüstungshändler: Ausrüstungskäufe sind Einzelkäufe; vorhandene Bestände sperren weitere Käufe. Schmied-Upgrades, Reparaturen und Crafting bleiben separat.
- Händler: Kräuter- und Allgemeinwaren werden an einem Händler angeboten. Separate Kräuterhändler-Interaktionen werden ausgeblendet; NPC-Daten und Spielstandschema bleiben erhalten.
- Shop-Oberfläche: Item-Icons in Kaufen, Verkaufen, Reparieren, Aufwerten und Crafting; Beschreibungen umbrechen mehrzeilig. Aktionen bleiben in einer eigenen, stabilen Spalte.
- Baumfällen: Zielbaum bleibt über alle vier Schläge fixiert, solange er in Reichweite ist; bei vier Treffern wird das Ziel freigegeben.
- Pixel-Menü: Charakter- und Karma/Yin-Yang-Seiten werden als zusätzliche Tabs nur im Pixel-Modus angeboten.
- Grafikwechsel: Lite -> Pixel zeigt 2,5 Sekunden den vorhandenen Ladebildschirm.
- Tests: Baumfälltest mit zwei nahen Bäumen und Shop-/Pixel-UI-Regression ergänzt.
- Validierung: geänderte JavaScript-Dateien syntaktisch geprüft; Händler-, Baumfäll- und Grafikwechsel-Logik isoliert ausgeführt. Vollständiger Browser-/iPhone-Test auf dem aktuellen Commit bleibt offen.
- Version: 0.68.0.

Phase 0.67 / PR 37 – Sprite-Atlas und Weltdekoration (02.12.2026)
- Neu: 46 Sprite-Assets in vier kompakten WebP-Atlanten mit Manifest: fünf Truhen-Seltenheiten je offen/geschlossen, vier Lagerfeuer-Frames, fünf Höhlen-/Gittervarianten, 22 Deko-Sprites sowie fünf Ergänzungen aus dem neuen Sheet (Zielscheibe, Trainingspuppe, Kiste, Sack, kleines Torii).
- Renderer: Lazy-Loading der Atlanten; Truhen zeichnen abhängig vom gespeicherten open-Status die passende Variante. Lagerfeuer nutzt vier Animationsframes und einen weichen Lichtschein. Trainingspuppen und dekorative Zielscheiben werden am Trainingsplatz gezeigt.
- Weltdekoration: deterministische Deko pro 8x8-Chunk; Wild-Deko bleibt auf passierbarem Gelände, Dorfobjekte erscheinen bei Gebäuden. Nur Pixel-Modus; Lite-Modus behält die bisherige Vektorzeichnung. Keine Änderung an Truhen-Inhalten, Save-Format oder Kollisionen.
- Offline: Service Worker lädt Manifest und Atlanten mit vor.
- Cave-Varianten mit Tür/Gitter sind als Assets enthalten, werden aber bis zur Prüfung der tatsächlichen Höhlen-/Tempel-Zugangslogik nicht zusätzlich als interaktive Weltobjekte platziert.
- Tests: Atlas-Smoke-Test und JS-Syntaxprüfungen; Browser-/iPhone-Regression ist separat noch erforderlich.
- Dateien: js/render.js, js/world.js, js/decor.js, index.html, sw.js, assets/images/sprites/props-atlas*.webp, props-atlas.json, tests/sprite_assets_smoke.py.

Phase 0.69 – Dialogsystem + Ninja-Wellen + Boden-Ordnung (02.12.2026)
- Status: Dateien erstellt, Logik per Headless-Test geprüft (Szene, Auswahl, Beziehung, Speichern); iPhone offen. Porträt-Sprites nicht sichtbar getestet (assets fehlten).
- Neu: js/dialog.js (SW.Dialog): Textbox unten, Porträt (Actor-Sprite), Schreibmaschine + Sprechton (Audio 'talk'), Kamera-Zoom auf NPC (SW.zoom in render.js), Antwortwahl mit Karma/Beziehung, Szenen einmalig + gespeichert (progress.js dlg). Daten: data/dialogs.json (in data/index.json), Format: STORY_BRIEFING.md. Auslöser: <quest>:accept / <quest>:done (quests.js after()) und talk-Szenen beim ersten Ansprechen von Quest-NPCs (Q.open).
- Beispielszenen: talk_elder_intro, elder1:accept/done, main_glyphs:accept. Story-Texte schreibt Grok nach STORY_BRIEFING.md.
- Ninjas (combat.js): Schattenclan-Hinterhalt unabhängig vom Karma, alle 20 Min Echtzeit eine Welle 1-3, erste 20 Min nach Sitzungsstart, Timer nicht gespeichert.
- Boden (render.js): Fels/Weg: Mitte = Füllkachel, Rand = Kachel 1/2; 50/50-Übergang für Boden-Paare ohne Handübergang (BLEND). Optik ungeprüft.
- Bekannt: Dialoge nur bei Quest-NPCs (Händler/Schmied nicht); Zellzuordnung Fels/Weg geraten; Timer läuft auch in Menüs; volle regression.py nicht gelaufen.
- Dialoge: Grok-Szenen (Haupt- + Nebenquests, 92 Szenen) in data/dialogs.json; Zeilen-"to" unterstützt; once:false-Szenen laufen vor jedem Menü (Q.open skipScene gegen Schleife). Alle 54 Quests haben Szenen; offenes Ende (main_final:done mit 3 Schlussantworten, ohne Folgen), längere Hauptquest-Dialoge; Oni-Wendepunkt (gebrochener Eid) in main_altar:done/main_final.
- CI: tests/dialog_regression.py (15 Checks, lokal PASS) + chop/pickup/decor/spritemix/props-Tests in .github/workflows/regression.yml eingetragen (die 5 älteren dort nicht lokal geprüft, assets fehlten).
- Dateien: js/dialog.js, js/quests.js, js/progress.js, js/render.js, js/combat.js, js/audio.js, css/main.css, data/dialogs.json, data/index.json, index.html, STORY_BRIEFING.md.

Phase 0.63h – Truhen, Lagerfeuer, Höhleneingang (02.12.2026)
- Status: Dateien gesendet – Prüfung auf iPhone ausstehend.
- Neu: 19 freigestellte Sprites (assets/images/sprites/props/*.png, Manifest prop_*): Truhen 5 Seltenheiten x zu/offen (common/uncommon/rare/epic/legendary), Lagerfeuer 4 Frames, Höhle a/b/c, Tür-/Gitter-Eingang (cave_door/cave_grate, noch nicht platziert). Tool: tools/cut_props.py.
- Truhen: render.js chest() nutzt Sprite je Seltenheit + Zustand (offen/zu aus Spielstand wie bisher); Fallback = alte Zeichnung, solange Sprite lädt oder Pixelmodus aus. Truhenlogik unverändert.
- Lagerfeuer: Decor-Feuer animiert (4 Frames, ~7/s) + weiches Glühen. Kein Licht ins Tag/Nacht-System, kein Spielstand.
- Höhle: decor.js setzt prop_cave_a rein optisch am POI 'cave' (nächste freie Zelle). Keine Kollision, kein Zugang.
- Getestet (Headless): tests/props_regression.py PASS (Manifest vollständig, 1 Höhle, keine JS-Fehler); Screenshots Truhe zu/offen + Höhle ok; decor, spritemix, pickup, chop, house_entry PASS. Volle regression.py NICHT gelaufen. iPhone offen.
- Bekannt: Sprite-Kontur hat leichten dunklen Rand (KI-Sheet); Höhle ohne Funktion; Tür-/Gitter-Eingang, Fässer/Kisten/Wagen, Torii, Steinlaternen, Zielscheibe, Puppe, 2. Brunnen aus neuem Sheet NICHT eingebaut. Truhengröße (.95 Tile) Platzhalter.
- Dateien: js/render.js (v155), js/decor.js (v2), index.html, assets/images/sprites/props/**, assets/images/sprites/manifest.json (v4), tools/cut_props.py, tests/props_regression.py.

Phase 0.63g – Deko-Kleinteile (02.12.2026)
- Neu: 22 freigestellte Deko-Sprites (assets/images/sprites/deco/*.png, Manifest deco_*): Blumen x4, Steine x3, Lagerfeuer, Grabsteine x2, Laterne x2, Schild, Banner x2, Brunnen, Fässer x2, Krug, Urne, Topf, Karren. Tool: tools/cut_deco.py.
- js/decor.js (SW.Decor, neu): pro 8x8-Chunk deterministisch aus W.h, bis zu 3 Teile; Dorf-Teile (Fässer, Laternen, Schild, Banner, Karren, Brunnen) nur nahe Gebäuden (nearStruct 2,5), Wild-Teile (Blumen, Steine, selten Lagerfeuer/Grabsteine) nur abseits. Keine Kollision, kein Spielstand, nur Pixel-Optik. world.js exportiert nearStruct; render.js (v154) zeichnet sie y-sortiert.
- Nicht eingebaut: Truhen-Sprites (Truhenlogik hat eigenes Rendering), Höhleneingang (großes Objekt), Lagerfeuer ohne Flammen-Animation/Licht.
- Getestet (Headless): decor_regression PASS (228 Teile im Testbereich, deterministisch, nie auf Hindernis/Wasser/Weg/Gebäude, Dorf/Wild korrekt getrennt), spritemix/chop/pickup/house_entry PASS. Volle regression.py NICHT gelaufen. iPhone offen.
- Bekannt: Dichte (~50 % pro Versuch) und Größen sind Platzhalter; Teile können Türen/Wege nahe Gebäuden optisch verdecken (Weg-Tiles selbst bleiben frei); Grabsteine ohne Kontext (Ort/Region).
- Dateien: js/decor.js (neu), js/world.js (v126), js/render.js (v154), index.html, assets/images/sprites/deco/**, assets/images/sprites/manifest.json (v3), tools/cut_deco.py, tests/decor_regression.py.

Phase 0.63f – Nahtlose Boden-Tiles (02.12.2026)
- Neu: 20 nahtlose Boden-Tiles (Gras, Erde, Sand, Schnee, Stein je 4) aus Boden-Sheet, assets/images/sprites/seam/*.png, Manifest-Gruppen seam_*. Tool: tools/cut_seamless.py (nach classify_sprites.py erneut laufen lassen).
- spritemix.json: default ground nutzt seam_* für Gras/Erde/Sand/Schnee; mix.js: Stein (T.STONE) neu. Regionen 12/22: Gras -> Schnee-Boden; Region 17: Sakura 65 % + seam_grass 35 %. Prozente Platzhalter.
- Getestet (Headless): spritemix_regression PASS (inkl. seam-Gruppen), chop 4/4, pickup, house_entry PASS, validate_data 0 Fehler. Volle regression.py NICHT gelaufen. iPhone offen.
- Bekannt: KI-Tiles, leichte Wiederholung/feine Bandierung sichtbar; Nähte nur im Screenshot geprüft. Wege/Übergänge/Brücken/Figuren/Kleinteile/Häuser aus den neuen Sheets NICHT eingebunden.
- Entscheidung Wege: später schmale Wege (1 Tile) mit Auto-Verbindung, Look wie BOTW (teils mit Gras überwachsen, weicher Rand). Braucht Weltumbau (world.js Zeile 171, Breite jetzt ~3 Tiles) + echte Kurven-Tiles. Noch nicht begonnen.
- Dateien: assets/images/sprites/seam/**, assets/images/sprites/manifest.json, data/spritemix.json, js/mix.js (v2), js/render.js (v153), index.html, tools/cut_seamless.py, tests/spritemix_regression.py.

Phase 0.63e – Prozent-Mix Sprites pro Region (02.12.2026)
- Vorher: Tile-Varianten nur zufällig gleichverteilt, kein Prozent-System. Neu: data/spritemix.json (Region -> Gruppe -> %), js/mix.js (SW.Mix, deterministisch per W.h), Hooks in render.js (v152): Bäume, Häuser/Hütten (Hütte erzwingt Stroh, Schneetile erzwingt Schneebaum), Boden.
- Gruppen: Baum green/conifer/bamboo/sakura/autumn/snow; Haus tile/thatch; Boden grass/sakura/autumn/dirt/sand/stone/lava/water (Auto-Klassifizierung per Farbe/Form: tools/classify_sprites.py, schreibt cat/grp in manifest.json).
- Boden-Sprites nicht nahtlos -> default ground leer (alte Tiles); nur Region 17 mischt Sakura-Boden 65 %. Prozentwerte sind Platzhalter.
- Getestet (Headless): tests/spritemix_regression.py PASS (Sakura-Baum 82 % bei Soll 80, deterministisch, keine JS-Fehler), Screenshot Baumbereich ok. Volle regression.py NICHT gelaufen. iPhone offen.
- Bekannt: Klassifizierung unsauber (einige Haus-/Strauch-Sprites unter Baum; wenige Stroh-Häuser (2), Bambus 2, Nadel 6, Sand 2, Schnee-Boden 0). Sprites 42 MB.
- Dateien: js/mix.js (neu), js/render.js, index.html, data/spritemix.json (neu), data/index.json, assets/images/sprites/manifest.json (+sprites.zip), tools/classify_sprites.py, tests/spritemix_regression.py.

Phase 0.63d – Einzel-Sprites (02.12.2026)
- 13 KI-Sheets automatisch in 2316 Einzel-Sprites zerlegt: assets/images/sprites/sNN/NNN.png + manifest.json (Name sNN_NNN -> Datei, Größe). Tool: tools/cut_sprites.py.
- Spiel: SW.Render.drawSprite(ctx, id, cx, baseY, breiteInTiles, u) lädt Bilder erst bei Bedarf (nicht im SW-Cache, nicht vorgeladen). Noch KEINE Sprite im Weltlayout/Platzierung ersetzt – nur Schnittstelle + Material bereit.
- Dateien: js/render.js (v151), index.html, tools/cut_sprites.py, assets/images/sprites/**.
- Getestet: nur Kontaktbögen von Sheet 1,2,3,12 gesichtet. Spiel/Regression NICHT gelaufen. iPhone offen.
- Bekannt: einzelne Beschriftungs-/Banner-Reste und 2x2-Tilegruppen in Sheets 3–4; Sprites sind groß (42 MB gesamt) -> vor Release verkleinern/Atlas. Zuordnung Sprite->Spielobjekt offen (nächster Schritt).

Phase 0.63c – Schritt 3b: Bodenobjekte zum Sammeln (01.12.2026)
- Neue Bodenobjekte: Stein, Eisenklumpen, alte Münze (Ryō), Beeren. Eigene Sprites (assets/images/world/world-pickups.png, 4x16px; Beeren-Icon berry.png). Erzeugt mit tools/build_pickups.py.
- Platzierung: pro 16x16-Chunk max. 1 Objekt aus Hash (kein Weltdatenumbau), nur begehbar, nicht im Wasser/Lava. Aufheben automatisch beim Drüberlaufen (Radius 0,9), Banner zeigt Gewinn. Respawn nächster Ingame-Tag; Status im Spielstand (gather.pick). Voller Stapel: bleibt liegen.
- Heilsystem außerhalb Kampf: Beeren (items.json „heal": 0.2) → Inventar > Ressourcen > „Benutzen" heilt 20 % LP (WCombat.heal). Bei vollen LP kein Verbrauch.
- Dateien: js/gather.js (v4), shops.js (v125), inventory.js, worldcombat.js, render.js (v150), items-data.js, lang-de.js, index.html, sw.js, data/items.json, tests/pickup_regression.py (neu).
- Getestet (Headless-Chromium): pickup_regression 7/7, chop_regression 5/5, house_entry_regression 8/8, validate_data 0 Fehler. Screenshot Stein sichtbar. Volle regression.py NICHT gelaufen. iPhone-Test offen.
- Offen: Münz-/Beeren-Sprite nur im Spiel-Screenshot von Stein geprüft; Balance (Dichte 55 %/Chunk, Heilung 20 %) Platzhalter; Herb heilt noch nicht. Nächstes: Nr. 4 Regionsübergänge.

Phase 0.63b – Schritt 3a: Bäume hacken (01.12.2026)
- Bäume/Bambus: Knopf heißt jetzt „Hacken". 4 Schläge fällen den Baum (+3 Holz wie bisher), jeder Schlag kostet 1 Haltbarkeit der Hauptwaffe. Ohne Waffe: Hinweis, kein Schlag.
- Felsen bleiben „Sammeln". Schlagzähler pro Baum nur im Speicher (nicht gespeichert).
- Dateien: js/gather.js (v3), js/shops.js (v124), js/shops-data.js (v117), js/lang-de.js (v129), index.html, tests/chop_regression.py (neu).
- Getestet: chop_regression 4/4; regression.py bis Abbruch (Zeitlimit) 45 PASS, 0 FAIL. iPhone-Test offen.
- Offen (3b): Sammeln für Kleinkram (Steine, Eisenklumpen, alte Münzen, Beeren zum Heilen) als neue Bodenobjekte.

Phase 0.63 – Schritt 1: Türschwelle (01.12.2026)
- Spieler im Türkanal war hinter dem Gebäudesprite verdeckt. Jetzt wird das Gebäude dort hinter dem Spieler gezeichnet (world.js roomInDoorway, render.js Sortierung).
- Dateien: js/world.js (v125), js/render.js (v149), index.html, tests/house_entry_regression.py.
- Getestet: house_entry_regression 8/8. iPhone-Test offen.

Phase 0.62 – Hauseingang, Türflügel, Außenkollision (30.11.2026)
- Status: Dateien gesendet – Prüfung auf iPhone ausstehend.
- Türflügel-Balken behoben (render.js: Breite war Pixel×Pixel statt Tiles).
- Eingang sichtbar: Boden läuft durch die Türöffnung, Schwelle markiert (render.js interior()).
- Unsichtbare Wand weg (world.js): von außen nur sichtbarer Gebäudekörper solide, Türkanal frei, restlicher Grundriss begehbar. Innenraum erst nach Betreten durch die Tür (s.entered), Verlassen schließt ihn. Neue API: W.trackRoom/W.trackRooms.
- Dateien: js/world.js (v124), js/player.js (v123), js/render.js (v148), index.html, tests/room_tiles_regression.py (angepasst), tests/house_entry_regression.py (neu), .github/workflows/regression.yml.
- Getestet (Headless-Chromium): house_entry_regression 7/7 PASS, room_tiles_regression 10/10 PASS, Sichtprüfung Screenshots. Volle regression.py NICHT gelaufen. Nicht auf iPhone getestet.
- Hinweis: Altes SW-Cache kann alte Dateien liefern (Screenshot 3 zeigte dicke Wände); Home-Screen-App einmal komplett schließen/neu laden.
- Offen: Körperform-Konstanten ROOM_BODY_TOP=.62 und Kanaltiefe sind Platzhalter, per Gerät feinjustieren. Option "Innenräume als Subplace" nicht umgesetzt.

Phase 0.59 – Ressourcen, Dorfprojekte, NPC-Beziehungen und Speicherintegration (29.11.2026)
- Yin und Yang bleiben dauerhafte Freischaltvoraussetzungen; Skilllernen und Schriftrollen verbrauchen sie nicht.
- Bäume, Bambus und Felsen können direkt in der Welt geerntet werden. Es gibt Holz, Stein sowie mit geringerer Chance Kräuter und Eisen. Geerntete Knoten regenerieren nach einem vollständigen Ingame-Tag.
- Drei optionale Projekte erweitern Hinode: Lagerhaus, Wachturm und verstärkter Nordzaun. Jedes Projekt hat eine Freischaltstufe, echte Materialkosten und eine sichtbare Weltstruktur.
- Individuelle NPC-Beziehungen werden durch Questentscheidungen und Dorfhilfe verändert. Sie beeinflussen Gesprächston, Händlerpreise und mögliche Ablehnung und werden im Karma-Menü angezeigt.
- Der vorhandene Spielstand speichert Erntezustände, Ingame-Tag, Dorfprojekte und NPC-Beziehungen. Beschädigte Hauptstände werden automatisch aus einer gültigen Sicherung wiederhergestellt; eine vorhandene Sicherung bleibt auch bei Neu-Spiel/Import als Wiederherstellungsquelle erhalten.
- Regression erweitert um Ernten, Regeneration, Projektkosten, doppelte Bauverhinderung, persönliche Händlerreaktionen, Save-Roundtrip und vollständige Questdaten-Referenzen.
- iPhone-Gerätetest bleibt nach erfolgreicher automatisierter Browser-Regression erforderlich.

## Phase 0.58 – Yin/Yang als dauerhafte Voraussetzungen (29.11.2026)
- Yin und Yang werden beim Lernen von Skilltree-Knoten und beim Entziffern von Schriftrollen nicht mehr abgezogen.
- Werte für Yin/Yang bleiben dauerhaft erhalten und dienen ausschließlich als Voraussetzungen bzw. Gleichgewichtsprüfung für Freischaltungen.
- Anzeige und Meisterdialog wurden angepasst: Yin/Yang werden als erforderliche Werte dargestellt, nicht als Kosten.
- Regression prüft die unveränderten Werte beim Freischalten von Spezialtechniken und Schriftrollen sowie die Abwesenheit einer Ausgabefunktion.

## Phase 0.57 – Balance-Audit und Schwierigkeitskurve (29.11.2026)
- Die bestehenden Gegner-Tiers wurden geprüft: HP und Schaden steigen von Tier 1 bis Tier 3; XP- und Münzbelohnungen fallen nicht mit höheren Tiers.
- Der Weltkampf verwendet die Tier-Multiplikatoren sowohl für Gegner-HP als auch für eingehenden Schaden.
- Die Bossdaten wurden automatisiert auf vollständige Angriffsreferenzen, Mindest-Vorwarnzeiten und eine nachvollziehbare Steigerung von Tempo und Angriffsdichte über die Phasen geprüft.
- Bestehende hohe Bosswerte und die anspruchsvolle Grundausrichtung bleiben erhalten; diese Phase nimmt keine pauschalen Nerfs oder unbegründeten Buffs vor.
- Neue Regressionstests sichern die geprüfte Balance-Struktur gegen spätere unbeabsichtigte Änderungen ab.
- Browser- und iPhone-Gerätetest stehen nach CI noch aus.

## Phase 0.56 – Drei skalierte Postgame-Prüfungen (29.11.2026)
- Die Wiederholungskämpfe gegen Ruinenwächter, Eisengipfel-Mönch und Höhlen-Oni erhalten nur während ihrer jeweiligen aktiven Postgame-Quest ein eigenes Bossprofil; normale Begegnungen bleiben unverändert.
- Die Schwierigkeit steigt pro Prüfung: Wächter 1,4× HP / 1,15× Schaden / 1,08× Phasentempo; Mönch 1,5× / 1,22× / 1,12×; Oni 1,65× / 1,30× / 1,16×. Zusätzlich werden Angriffslücken verkürzt, Guard-Wahrscheinlichkeit und Guard-Break-Sperre erhöht.
- Die Werte werden auf eine Kopie der Bossdefinition angewendet. Die globalen Gegnerdaten und normale Bosskämpfe werden nicht verändert.
- Regression prüft alle drei Profile, ihre progressive Steigerung und unveränderte Basisdaten. Bestehende einmalige Questbelohnungen und Save-/Load-Tests aus Phase 0.55 bleiben erhalten.
- iPhone-Touchtest bleibt erforderlich.

## Phase 0.53.1 – Portal-Reichweite korrigiert (29.11.2026)
- Die Portal-Interaktion ist jetzt auf 2,3 Tiles begrenzt – derselbe Nahbereich wie bei Schreinen.
- Aus 2,4 Tiles Entfernung und insbesondere aus 10 Tiles Entfernung erscheint keine Portal-Interaktion mehr.
- Regressionstest prüft direkte Nähe, Randbereich und blockierte Ferninteraktion.
- Spielversion 0.53.1. CI muss den Patch noch bestätigen.

## Phase 0.53 – Endgame-Questkette und Oni-Zugang abgesichert (29.11.2026)
- Erweiterte Browser-Regression simuliert die vollständige Endgame-Kette: fünf Miniboss-Siege und je ein Edelstein, Schutz vor doppelten Belohnungen, Abschluss der Siegel-Quest, Altar-Interaktion und Verbrauch der Edelsteine.
- Prüft, dass ein geschlossenes Portal nicht betreten werden kann und dass das geöffnete Portal den Endboss-Queststatus, den Questmarker und den gespeicherten Zustand korrekt wiederherstellt.
- Der Test führt die echte Portal-Interaktion aus und bestätigt, dass dadurch die Oni-Arena mit dem richtigen Endboss gestartet wird.
- Spielversion auf 0.53.0 erhöht. CI und Pages-Veröffentlichung müssen die Änderungen noch bestätigen; ein realer iPhone-Spieltest bleibt erforderlich.

## Version 0.52.5 – Geöffnetes Schriftzeichen-Tor wirklich passierbar (28.11.2026)
- Ursache des Regressionfehlers: Nach dem Öffnen wurde nur die spezielle Tor-Kollision entfernt; ein darunterliegendes Karten-/Strukturobjekt blockierte denselben Tile weiterhin.
- Die Weltkollision gibt den Tor-Korridor jetzt explizit frei, sobald das Tor geöffnet ist.
- Der bestehende Phase-0.39.1-Test prüft weiterhin, dass das Tor vor dem Öffnen blockiert und unmittelbar danach passierbar ist.
- GitHub Actions muss die Korrektur noch bestätigen.

## Version 0.52.4 – Portal und Siegelaltar am geöffneten Tor (28.11.2026)
- Der Fünf-Siegel-Altar wurde direkt neben den Eingang des Vergessenen Tores verlegt; der Endportal-Punkt liegt nun exakt auf der tatsächlich platzierten Torposition.
- Nach der Abgabe der fünf Edelsteine ersetzt das violette Endportal die alte Tor-Grafik an derselben Stelle. Der Altar verschwindet nach der Abgabe.
- Die Interaktionsaktion prüft Portal und Altar vor NPCs, Glyphen und anderen Zielen. Der Portalradius wurde auf 14 Welteinheiten erweitert.
- Regression prüft die Portal-/Gate-Ausrichtung, den Abstand von Altar und Portal, Priorität des Interaktionsbuttons sowie den Austausch der Tor-Grafik.
- GitHub Actions und iPhone-Test stehen noch aus.

## Version 0.52.3 – Endportal-Interaktion (28.11.2026)
- Die Portal-Interaktion funktioniert wie bei Schreinen über den normalen Interaktionsbutton.
- Der Zugang hängt nur noch davon ab, dass alle fünf Edelsteine am Altar eingesetzt wurden; ein inkonsistenter Queststatus `main_final` blockiert das bereits geöffnete Portal nicht mehr.
- Der Interaktionsradius wurde auf 8,5 Welteinheiten erweitert. Beim Betreten wird `main_final` bei Bedarf wieder aktiviert und der Oni-Kampf gestartet.
- Regression prüft die Interaktion auch bei fehlendem `main_final`-Status. GitHub Actions und iPhone-Test stehen noch aus.

## Version 0.52.2 – Edelstein-Inventar und Endportal-Zugang (28.11.2026)
- Die fünf Miniboss-Edelsteine werden als eigene Quest-Gegenstände im Ressourcen-Inventar angezeigt, mit farbigen Symbolen und deutschen Namen.
- Alte Spielstände werden beim Laden abgeglichen: bereits gefundene, noch nicht abgegebene Edelsteine erscheinen nachträglich im Inventar; nach der Abgabe werden sie daraus entfernt.
- Nach dem Einsetzen am Altar erscheint am Portal eine eigene Interaktion „Portal betreten“ und startet den finalen Bosskampf direkt.
- Der Questmarker der finalen Hauptquest zeigt auf die Portalöffnung statt auf den dahinterliegenden Boss-Spawnpunkt. Der Altar-Interaktionsradius wurde leicht vergrößert.
- Regression und GitHub Actions stehen noch aus; ein iPhone-Gerätetest ist erforderlich.

## Version 0.52.1 – Portal- und Skilltree-Korrektur (28.11.2026)
- Skilltree-DOM-Fix: verschachtelte Namens- und Beschreibungselemente werden korrekt als DOM-Knoten eingesetzt; behebt sichtbare `[object HTMLSpanElement]`-Texte.
- Endboss-Tor erneut überarbeitet: deutlich größerer Torii-Rahmen, breite Dachbalken, fünf große Edelsteine, Runen und klar unterscheidbare geschlossene/offene Zustände. Der offene Zustand zeigt den violetten Energieriss.
- Regressionstest ergänzt. CI und anschließender Gerätetest stehen noch aus.

## Version 0.52.0 – Endboss-Portal, Boss-HUD und Lebensfluss (28.11.2026)
- Das Tor zum Endboss wurde als monumentales Fuenf-Siegel-Tor neu gestaltet: Basaltpfeiler, Torii-Dach, Runen, Bodensiegel und animierter violetter Energieriss mit den fuenf Edelsteinfarben.
- Die separate Lebensleiste ueber dem Bossmodell ist in der Boss-Arena entfernt; die zentrale Boss-Leiste oben bleibt bestehen. Weltgegner behalten ihre eigenen Lebensbalken.
- Im Verteidiger-Zweig des Skilltrees gibt es drei passive Lebensfluss-Stufen (0,2 / 0,3 / 0,4 % der maximalen Lebenspunkte pro Sekunde). Regeneration wirkt nur im Kampf und setzt erst nach fuenf Sekunden ohne Treffer ein; jeder Treffer startet die Wartezeit neu.
- Skilltree-Ansicht um die sechste passive Reihe erweitert.
- Regressionstests fuer Portal-Rendering, Boss-HP-Anzeige und Regenerationslogik ergaenzt. Geraetetest auf iPhone steht nach erfolgreicher CI aus.

## Phase 0.51 – Kartenübersicht und Lesbarkeit (28.11.2026)
- Kartenbeschriftungen verwenden eine gemeinsame Kollisionsprüfung und werden außerhalb des sichtbaren Kartenbereichs nicht gezeichnet.
- Der ausgewählte Schrein reserviert sein Label vor Regions- und Ortsnamen und wird farblich hervorgehoben.
- Bei hoher Zoomstufe werden Schreinlabels nach Nähe zur Kartenmitte priorisiert; überlappende Namen werden ausgelassen. Bei mittlerem Zoom erscheinen nur Labels im zentralen Kartenbereich.
- Markierungen bleiben unabhängig von der Beschriftung sichtbar; die Schnellreise-Symbole bleiben auf halber Größe.
- Schnellreise-Auswahl bleibt auf den nächstgelegenen entdeckten Schrein innerhalb des Tippbereichs ausgerichtet.
- Regression erweitert um Priorität, Kollisionsprüfung, sichtbare Grenzen, Zoomlogik und Markergröße. iPhone-Gerätetest folgt nach CI.

## Version 0.39.1 – Hauptquest: Vergessene Schriftzeichen und verborgenes Tor (28.11.2026)
- Die Hauptquest startet nach dem Sieg über den Banditenanführer. Der Meister im Steingarten gibt die Spur zu einer alten Schrift frei.
- Zwölf erfundene Zeichen aus Stein liegen in zwölf Regionen. Sie sind eigens gezeichnet und keine echten chinesischen oder japanischen Schriftzeichen. Jedes Zeichen wird beim Lesen einem lateinischen Buchstaben zugeordnet und im Wörterbuch gespeichert.
- Das Wörterbuch ist über das Quest-Menü erreichbar. Die geordnete Zeichenfolge ergibt den Hinweis „THE GATE OPENS“ bzw. „Das Tor öffnet sich“.
- Erst nach allen zwölf Funden und der Rückkehr zum Meister erscheint ein zuvor verborgenes Tor in den Vergessenen Ruinen auf der Weltkarte. Die nächste Hauptquest verlangt, das Tor vor Ort zu öffnen.
- Keine Sammelbelohnungen. Die Zeichen dienen ausschließlich als Fortschritts- und Zugangsschlüssel der Hauptgeschichte.
- Das Tor blockiert den Weg bis zur Interaktion und wird danach passierbar. Der dahinterliegende Endbereich und Endboss sind der nächste Hauptquest-Ausbauschritt.
- Der Meister-Dialog bietet zusätzlich einen eigenen Einstieg in die Schriftrollen-Lehre. Die Hauptquest sperrt seine bisherige Meister-Funktion nicht mehr.
- Regression erweitert: prüft jetzt auch die 12 Zeichen, ihre Regionen, das Tor mit Kollision und Öffnung, Speicherdaten sowie den Zugang zu den Schriftrollen beim Meister.
- Speicherstand enthält gefundene Zeichen und Torstatus. Regression prüft Zeichenpositionen, Regionszuordnung, Quest-Voraussetzungen, Freischaltung, Tor-Sperre und Speichern/Laden. Gerätetest steht noch aus.


## Phase 0.46 – Fünf Siegel und Endboss-Freischaltung (28.11.2026)
- Nach dem Öffnen des vergessenen Tores erhält der Spieler beim Meister die Hauptquest „Die fünf Siegel“.
- Fünf einzigartige Minibosse erscheinen an festen Orten in fünf verschiedenen Regionen der Weltkarte: Rubin-Bergwächter, Smaragd-Schlangendämon, Onyx-Schattenkrieger, Saphir-Eisbestie und Amethyst-Drachenwächter.
- Jeder Miniboss nutzt eine eigene Boss-Arena-Konfiguration, drei Kampfphasen, eigene Angriffskombinationen und ein eigenes Erscheinungsbild. Die vorhandene Arena- und Kampftechnik wird wiederverwendet.
- Jeder Miniboss hinterlässt genau einen nicht verkaufbaren Quest-Edelstein. Die Edelsteine werden separat vom normalen Inventar gespeichert.
- Nach Rückkehr zum Meister wird die Altar-Quest freigeschaltet. Am Altar hinter dem vergessenen Tor werden alle fünf Edelsteine eingesetzt; dadurch öffnet sich das letzte Tor.
- Dahinter wartet der uralte Oni als Endboss. Der finale Kampf nutzt die vorhandene Boss-Arena; nach dem Sieg wird die Hauptquest beim Meister abgeschlossen.
- Miniboss-Standorte werden während der aktiven Sammelquest als Karten-/Questziele markiert. Vor Annahme der Quest sind sie nicht aktiv und können nicht versehentlich ausgelöst werden.
- Speicherstand enthält gefundene Edelsteine und den Status des letzten Tores. Regression und CI stehen noch aus; iPhone-Gerätetest bleibt offen.


## Phase 0.48 – Anspruchsvollere Kampf-KI und Boss-Kombinationen (28.11.2026)
- Elitegegner nutzen eine feste, lesbare Angriffskette statt einer vollständig zufälligen Auswahl einzelner Angriffe.
- Boss-, Miniboss- und Schreinwächterphasen verwenden ihre definierten Angriffsmuster als Abfolgen. Dadurch entstehen erkennbare Kombinationen, die Spieler lernen und kontern können.
- Spätere Bossphasen erhalten eine längere Guard-Break-Sperre. Wiederholtes Erzwingen von Betäubungen funktioniert dadurch weniger zuverlässig; Parieren und Ausweichen bleiben wichtige Gegenmittel.
- Angriffs-Vorzeichen, Wind-up-Zeiten und bestehende Ausweich-/Parierfenster bleiben erhalten.
- Heilung, Ausdauer und Belohnungsformeln werden in dieser Phase nicht verändert, um keine ungetesteten Nebenwirkungen in Progression und Kampfökonomie einzuführen.
- Regression prüft die Angriffsketten und die steigende Guard-Break-Sperre.


## Phase 0.49 – Boss-Balancing und Arena-Schadensprüfung (28.11.2026)
- Der Oni besitzt auf Tier 3 effektiv 15.300 HP (9.000 Basis × 1,7 Tier). Die vorherige Annahme eines zusätzlichen Arena-Faktors von 1,5 war falsch und wurde in der Regression korrigiert.
- Die Regression prüft die tatsächliche Arena-HP, den Schaden und die Vorwarnzeit der Oni-Endphasen-Angriffe sowie die Gültigkeit aller Boss-Kombos.
- Guard-Breaks und schwere Treffer verwenden jetzt dieselbe phasenabhängige Guard-Lock-Dauer. Damit können schwere Treffer die längere Sperre späterer Bossphasen nicht versehentlich auf 2,2 Sekunden zurücksetzen.
- Keine Abschwächung des Endbosses: Rage bleibt ein angekündigter, unblockbarer Hochrisikoangriff; Storm bleibt eine Mehrfachtreffer-Kombo. Ausweichen und gutes Timing sind entscheidend.
- GitHub-Regression und iPhone-Gerätetest stehen nach dem Commit noch aus.


## Phase 0.55 – Postgame nach dem Oni (29.11.2026)
- Der Endboss bleibt dauerhaft besiegt. Nach dem Melden von `main_final` beim Meister wird kein Neustart ausgelöst; stattdessen beginnt eine Postgame-Prüfungsreihe.
- Drei bereits bekannte Bossgegner werden für die Prüfungen erneut freigeschaltet: Ruinenwächter, Eisengipfel-Mönch und Höhlen-Oni. Die Endboss-Portalquest bleibt abgeschlossen und das Oni-Endportal bleibt gesperrt.
- Die Himmelsklinge wird nach der ersten Prüfung vergeben; die himmlische Rüstung nach der letzten. Beide Gegenstände sind legendär und werden als Questbelohnungen nur einmal vergeben.
- Das Quest-Menü zeigt eine Fortschrittsübersicht für Quests, Schreine, Schriftrollen, Bosse und die beiden Postgame-Ausrüstungsteile.
- Save-/Load-Verhalten und doppelte Belohnungen werden durch Regression geprüft. iPhone-Gerätetest bleibt erforderlich.


## Grafik-Atlas-Integration (0.61)
- Fünf PNG-Atlanten für Terrain, Props, Figuren, Biome und Wasser/Felskanten eingebunden.
- Pixel-Art ist über Einstellungen auswählbar; Lite bleibt als bisheriger Renderer verfügbar.
- Atlanten werden beim Service-Worker-Install vorab in den Offline-Cache aufgenommen.
- Technische Asset-Prüfung: `python tests/visual_assets_smoke.py`.


## Regionale Übergänge (Phase 0.61)
- Neuer 4×4-Atlas mit 16 handgearbeiteten 64×64-Zellen für Gras↔Erde, Gras↔Sand, Gras↔Fels und Erde↔Schnee.
- Der Pixel-Renderer verwendet die Übergangstexturen an angrenzenden Terrain-Zonen; nicht abgedeckte Terrain-Paare behalten den bisherigen prozeduralen Rand.
- Lite bleibt unverändert. Der neue Atlas wird auch im Service-Worker-Offline-Cache vorgemerkt.
- Reproduzierbarer Atlas-Build: `python tools/build_region_transitions.py --source <1254x1254-Quellbild>`.
- Asset-Smoke-Test prüft Abmessungen, Referenzen, Renderer-Pfad und Offline-Caching.


## Zusatz-Atlas für Gelände und Küsten (Phase 0.61)
- Neuer 8×6-Atlas mit 32×32-Kacheln für Wald, Tiefwasser, Meer, Höhle, Asche, Lava, Düne und Treppen.
- Acht Küsten-/Felskanten-Zellen werden an angrenzenden Wasser- und Felskacheln verwendet; der bisherige Kanten-Atlas bleibt Fallback.
- Die Zuordnung nutzt bestehende Terrain-IDs; Weltlayout und Gameplay bleiben unverändert.
- Der Zusatzatlas wird im Service-Worker-Offline-Cache vorgeladen. Lite bleibt beim bisherigen Renderer.
- Build-Script: tools/build_extra_world_tiles.py --source 768x512-Quellatlas.
- Asset-Smoke-Test prüft Abmessungen, Referenzen, Renderer-Pfade und Offline-Cache.


## Haus-Innenräume und regionale Tile-Variation
- Hauswände verwenden für den Spieler präzise Kollisionsstreifen statt ganzer leerer Rand-Tiles; Türöffnung und Mittelgang bleiben frei.
- Möbel blockieren nur dann, wenn der Spieler tatsächlich im jeweiligen Raum steht. Außerhalb des Hauses gibt es keine unsichtbaren Möbel-Kollisionen.
- Häuser, Hütten, Hallen und Schreine erhalten individuelle Innenraum-Dekorationen: Betten, Tische, Teppiche, Bilder/Schriftrollen, Fenster, Laternen, Fässer, Schränke und Altäre.
- Der Pixel-Renderer verwendet bis zu 12 Varianten pro nicht richtungsgebundenem Tile (3 Quellvarianten × 4 Spiegelungen) und regionale Farbprofile. Gerichtetet Tiles behalten ihre Ausrichtung.
- Neue Laufzeitprüfung: `python tests/room_tiles_regression.py`; Asset-Smoke-Test und vollständige Regression bleiben aktiv.


## Haus-Ecken und Innenraum-Geometrie (Folgefix)
- Innenansicht und Möbelkollision aktivieren erst nach sicherem Eintritt in die Raumfläche (0,42 Tile Abstand zum Außenrand); beim Vorbeigehen an einer Hausecke bleibt die Außenansicht aktiv.
- Innenwand-Visualisierung nutzt dieselbe Wandstärke wie die Kollisionsgeometrie (0,18 Tile) statt eines ganzen Tiles. Die Bodenfläche nutzt dadurch fast die komplette Hausgrundfläche.
- Spieler-Kollisionskörper verwendet einen runden 8-Punkt-Rand plus Mittelpunkt statt einer quadratischen 4-Ecken-Box, damit Hausecken leichter umrundet werden können.
- Erweiterter Laufzeittest prüft Cutaway-Aktivierung, Wandstärke und tatsächliche Bewegung um die äußere Hausecke.


## Außenkollision und sichtbare Innentür (Folgefix)
- Ursache der blockierten Außenfläche: `solidAt()` rief über `terrainSolid()` zusätzlich die grobe ganzzahlige Strukturkollision auf. Dadurch wurde das komplette Haus-Tile-Footprint blockiert, obwohl die präzise Wandkollision bereits vorhanden war.
- Strukturkollision und Terrainkollision sind jetzt getrennt: `solidAt()` verwendet die sub-tile-genaue Wand-/Möbelprüfung. Das freie Gelände innerhalb der alten Rechteckgrenzen bleibt von außen begehbar; nur tatsächliche Wände und Möbel im betretenen Raum blockieren.
- Im Innenraum wird am unteren Ausgang wieder ein sichtbares, seitlich geöffnetes Türblatt mit Rahmen und Griff gezeichnet. Der Türdurchgang bleibt kollisionsfrei.
- Laufzeittest ergänzt: prüft begehbare Außenfläche innerhalb des alten Haus-Rechtecks sowie die bestehenden Wand-, Möbel- und Türdurchgangsprüfungen.

- CI: GitHub Actions enthält Regressionen für Händler, Baumfäll-Fokus und Pixel-Menü.

Atlas-Erweiterung (04.12.2026)
- `tools/build_atlas.py <sprites-quellordner>` packt die 253 vom Mix genutzten Sprites (ground/tree/house) verlustfrei in `props-atlas-5.webp` (3,8 MB statt ~43 MB Einzel-PNGs; Einträge mit `k:1`, `cat`, `grp`).
- Mix war seit PR 37 inaktiv (las das alte Manifest-Format); `mix.js` und die 3 Render-Stellen (Boden, Baum, Haus) lesen jetzt `man.sprites` und schneiden per `R.blit` aus dem Atlas.
- Die ~2100 `other`-Sprites ohne Gruppe sind im Spiel nicht verwendet und nicht im Atlas. Quell-PNGs bleiben außerhalb des Spielordners.
- Hinweis: Mix ist jetzt aktiv, d. h. Boden/Bäume/Häuser sehen im Pixel-Modus anders aus als vorher. Sichtprüfung auf Handy nötig.

Punkte 3-6 (04.12.2026)
- Tagebuch: `SW.Menus.journal` (menus.js) gruppiert Szenen nach NPC, Suche, Quest-Szenen (`id:accept/done`) mit Questname als Titel.
- Karma-Szenen: gut/schlecht fuer 14 weitere NPCs (Fischer, Fallensteller, Nomade, Seemann, Pilger, Kletterer, Veteran, Gaertner, 6 Frontier-NPCs). Neu: `when.choice: '<questId>:<choiceId>'` fuer Szenen nach Entscheidungen (Gefangene pris1-3 im Banditenlager, fisher1, dunes2: frei/verkauft).
- Hoehle: neuer Gebäudetyp `cave` (5x5, nahe Hoehlentempel) mit Tuer-Sprite `prop_cave_door`, Steinboden-Innenraum und Moebeln; nutzt das Haus-Raumsystem. Das rein optische `prop_cave_a` aus decor.js entfaellt. Gitter-Sprite (`prop_cave_grate`) noch ungenutzt. Test: tests/cave_entry_regression.py.
- Wege: Strassenradius 1.6 -> 1.05 (ca. 2 Tiles breit); Pixel-Renderer rundet aeussere Wegecken (`roundPathCorners`). Keine eigenen Kurven-Tiles, Innenecken bleiben eckig. Sichtpruefung auf Handy nötig.
- Tests auf neues Manifest-Format (`man.sprites`) angepasst: props_regression, decor_regression.


## 3D-Prototyp (Branch `3d-prototype`, P1-P5)

Ziel: Boss-Arenen in WebGL, ohne die 2D-Simulation anzutasten. Der Ordner `3d/` ist optional:
fehlt er oder fehlt WebGL, laeuft das Spiel unveraendert im Pixel-Stil.

- Neuer Grafikstil `3d` (`js/visual.js`, `SW.Visual.isThree()`), Knopf und Texte in `menus.js`, `lang-de.js`, `config.js`. Standard bleibt Pixel; die Auswahl wird wie bisher gespeichert.
- `3d/loader.js` laedt Three.js und die Ansicht **erst bei Auswahl** des Stils. Pixel- und Lite-Spieler laden nichts aus `3d/`.
- `3d/js/scene.js`: Geruest mit runder Arena (Radius 9), Wand, Bodenringen, Licht/Schatten, Kamera aus `{x, y, yaw}`, Resize und Context-Loss-Behandlung (verlorener WebGL-Kontext wird neu aufgebaut).
- `3d/js/placeholders.js`: Kapsel-Platzhalter fuer Figuren; spaeter GLB aus `3d/assets/models/`.
- Three.js r160 liegt lokal in `3d/vendor/` (MIT, Lizenzdatei dabei), kein CDN. Die Dateien sind im Vorab-Cache von `sw.js`.
- Entwicklerseite `3d/test.html` zeigt die Szene ohne Spielstand (ziehen = Kamera, WASD = bewegen).
- Fallback: `ensure()` meldet `nogl` bzw. Ladefehler; Menue und Start setzen den Stil auf Pixel zurueck und zeigen `visual_3d_fail`.

P2: Die WebGL-Arena ist im Stil `3d` sichtbar. `SW.Arena.draw` teilt sich in Szene (WebGL) und Overlay (`#game`, durchsichtig): HUD, Meldungen, Trefferzahlen, Konterrahmen und der Bildschirm-Fade bleiben 2D.
- `SW.Arena.view()` liefert der Ansicht nur Kopien: Kamera `{x, y, yaw}`, Boss-Position/-Zustand, Waffenphase, Arena-Palette aus `data/combat.json`. Die Simulation bleibt unberuehrbar.
- Die 3D-Flaeche (Canvas `#webgl3d`) liegt als erstes Body-Element unter `#game`; 2D-Overlay und DOM-Buttons bleiben oben. Nur waehrend eines Arenakampfs sichtbar, danach gestoppt.
- Arena: Wand mit 8 Pfosten, Bodenringe und Speichen wie 2D, Licht mit Schatten, Himmel/Boden in Arena-Farben. Boss ist ein Kapsel-Platzhalter mit Farben fuer Wache, Ausholen, Treffer und Stagger.
- Waffe: 3D-Klinge in Ego-Ansicht, folgt Ausholen/Schlag/Erholung und Block; im 3D-Stil wird die 2D-Klinge nicht zusaetzlich gezeichnet (Wurfgeschoss und Treffer-Spark bleiben).
- Test: `python3 3d/tests/scene_smoke.py` prueft Geruest, Arena, Overlay-Durchsicht, Uebergabe der Kamera und den Fallback ohne WebGL.

P3: Kampfzustande sind in der 3D-Ansicht ablesbar, ohne die 2D-Simulation zu duplizieren.
- Boss: Keule als Platzhalter. Ausholen hebt sie, der Schlag senkt sie; Treffersektor am Boden (Radius 2.4, wie `REACH`) erscheint nur beim Ausholen und ist bei unblockbaren Angriffen violett statt rot.
- Deckung: Waffe wird hochgenommen, Kamera zieht leicht zurueck, Bild enger (FOV -1.5).
- Ausweichen: Kamera kippt kurz (`dodgeT`/.38), FOV weitet (+5), Hoehe sinkt.
- Aufladen: Klinge glueht mit `chargeT` (0 bis 1,35 s).
- Treffer: bestehender Kamera-Shake aus `shake`; der rote Trefferrand bleibt 2D.
- Lock-on zielt auf die Brust des Bosses (1.05 Hoehe) statt auf den Horizont; ohne Sperre gilt die feste 2D-Neigung.
- `SW.Arena.view()` liefert zusaetzlich `dodge` und `charge`; `SW.View3D.state()` dient nur den Tests.
- Test: `python3 3d/tests/scene_smoke.py` prueft jetzt zusaetzlich Deckung, Ausweichen, Ausholen und das Ende der Trefferanzeige (13 Pruefungen).

P4: Messung fuer das Geraet.
- `3d/js/perf-overlay.js` zeigt unten links FPS (500-ms-Fenster), mittlere und schlechteste Frame-Zeit, Draw-Calls, Dreiecke, JS-Heap (wo der Browser `performance.memory` liefert), CSS-Groesse und Pixelverhaeltnis.
- Die Box erscheint nur waehrend eines 3D-Arenakampfs (`SW.View3D.show()`), verschwindet mit `hide()`; `SW.View3D.perf.toggle()` fuer Entwickler.
- Keine Aenderung an Simulation, HUD oder Render-Pfad; Pixel/Lite laden `3d/` weiterhin nicht.
- `sw.js` cacht `3d/js/perf-overlay.js` mit.

P5: Geraetemessung und Bewertung.
- Geraet: iPhone 14 Pro, iOS 18.6.2, Boss-Arena (Onyx Shadow Warrior) ueber GitHub Pages (Branch `3d-prototype`).
- Messung: **60 FPS**, mittlere Frame-Zeit **16,7 ms**, Maximum **17 ms**, 23 Draw-Calls, 1,7k Dreiecke, Zeichenflaeche 852x393 CSS bei DPR 2. Kein JS-Heap-Wert (Safari liefert `performance.memory` nicht).
- **Go fuer die Arena-Ansicht (P2-P4):** 60 FPS ohne Einbrueche im Messfenster. Die Arena ist damit als 3D-Ansicht tragfaehig.
- Nach der Messung behoben: Bei "Victory" blieb der Boss rot (Trefferrot lief ausserhalb von `fight()` nicht aus) und stand in Ego-Naehe vor dem Belohnungstext. Jetzt wird das Gluehen ausserhalb des Kampfes abgeschaltet und der Boss nach dem Sieg ausgeblendet.
- Nach dem Gerätetest behoben: Lock-on zeichnet den Boss mindestens 4,0 Einheiten entfernt (vorher 1,6, Bild gefuellt); die Kamera zielt dabei weiter auf ihn. Freie Kamera drehte beim Ziehen nach rechts nach links - Vorzeichen korrigiert, rechts ziehen dreht jetzt rechts.
- Freie Kamera laeuft jetzt mit 7,5 statt 5,2 Einheiten/s (`FREE_SPD` in `js/arena3d.js`); Lock-on bleibt bei 5,2. Test simuliert 0,5 s: 3,95 vs 2,6 Einheiten.
- Offen: Akku/Waerme ueber laengere Kaempfe, Test auf aelteren Geraeten, Abgleich der optischen Distanz mit der echten Trefferreichweite (2,7).
- Pages zeigt fuer den Test voruebergehend `3d-prototype`; `main` bleibt unveraendert und Standard ist weiter Pixel.
- 2D-/Lite-Pfad unveraendert; Regressionsteile 1-7 laufen weiter auf Pixel.

## World 0.92.1 – Matsuri an jedem Schrein (08.12.2026)

- Bühne steht jetzt an **jedem** Schrein und Tempel (vorher ~55 % Zufall), Kappe 60.
- `regression.py 9` 22/22, draw 77, tri 279k.

## World 0.92.0 – Matsuri-Bühne, Onsen, Palisade, größere Reisfelder (08.12.2026)

- **Reisfelder 6×6** statt 4×4 (325 Plots, Kappe 60 je Ring), Zulauf mitgewachsen.
- **Matsuri-Bühne:** Podest, rote Pfosten, Vorhang, Trommel, Lampions — vor ~55 % der
  Schreine/Tempel.
- **Onsen:** Steinrand, dampfendes Wasser, Bambuszaun, Eimer, Handtuch — selten auf
  flacher Wiese zwischen 18 und 95 Höhe.
- **Palisade:** angespitzte Bambusstangen mit Querriemen an der Seite mancher Häuser/Hütten.
- **Tests:** Teil 9 prüft alle zehn Modelle und die Feldverteilung; 22/22,
  `scene_smoke.py` 20/20, draw 77, tri 279k.

## World 0.91.0 – Reisfelder, Sekisho/Teehaus, Schrein-Deko (08.12.2026)

- **Reisfelder:** 4×4-Plots auf flacher Wiese in Wassernähe (`paddyAt`, 659 Felder über
  die Karte), zwei Becken mit Schlammdämmen, getrübtem Wasser und Setzlingen, dazu ein
  Holz-Zulauf (`canal`). Instanziert, Kappe 80 je Sorte.
- **Wege:** Jizō-Statuen am Wegrand, selten Teehaus (Bank, roter Sonnenschirm) und
  Sekisho (Tor mit Dach, Palisade, Wachhütten, Banner).
- **Schreine:** Komainu-Paar vor dem Eingang, Chōzuya (Waschbecken mit Dach) seitlich;
  `hall`/`shrine` aus `W.S`.
- Alles InstancedMesh/verschmolzene Geometrie, keine Einzelmeshes.
- **Tests:** Teil 9 hat eine neue Prüfung (Felder über die Karte, Maße aller sieben Modelle);
  Teil 9 22/22, `scene_smoke.py` 20/20, draw 76, tri 279k.

## World 0.90.0 – Wasser-Schaum, Wolken, höhere Karst-Säulen, Tests angepasst (08.12.2026)

- **Wasser:** MeshPhong statt Lambert (Sonnenglitzer = billiger Fresnel-Ersatz), vier Ecken je
  Kachel mit Wellenhöhe → echte Normalen; Vertexfarben nach Tiefe (tief dunkelblau) und
  Uferschaum (flach hell).
- **Wolken:** ein InstancedMesh mit 26 weichen Scheiben in 170–260 Höhe, Ring hängt an der
  Kamera, dreht langsam, nachts fast unsichtbar. 1 Draw-Call.
- **Karst:** Säulen höher (150–380 statt 90–250) und 1,05× dicker.
- **Tests:** Teil 8 erwartete im Pixel-Modus noch „kein Sprungknopf“ – auf 2D-Sprung angepasst.
  Teil 9 hat fünf neue Prüfungen: Pagode begehbar (Rampe→Plattform, Tür offen, Wand fest),
  Bäume > Spieler, Gipfel >180 + Fuß nie unter Fläche + keine Chunknaht, HUD mittig,
  Wasser/Wolken + Draw-Budget.
- **Ergebnis:** `tests/regression.py 8` 16/16, `9` 21/21 grün; draw 75, tri 279k.

## World 0.89.0 – Hohe Berge, exakter Boden, Pagoden, größere Bäume (08.12.2026)

Nur 3D-Welt (`3d/js/world3d.js`), Spiellogik nur wo nötig (`js/player.js`, `js/main.js`).

- **Berge 200–300:** AMP 240/230/260/250/215…, `mountain()` mit `k^1.5`, Klippen-Rauschen
  und 6 Terrassen. Messung: Gipfel 221–232, 59 % der Hochflächen steiler als 45°,
  22 % flache Absätze (Rasten). Nebel 62–150, Kamera-Far 340.
- **Boden exakt:** `heightAt()` interpoliert jetzt dasselbe Dreieck wie das Chunk-Mesh
  (vorher nur Eckhöhe). Chunk-Ränder mit 6 Einheiten tiefer Schürze + `DoubleSide`,
  Chunks gestaffelt (1 pro Frame), `snapGround()` in `Player.update`.
- **Kamera:** Sprunghöhe weich nachgezogen (exp-Lerp dt×8), Sonde bleibt auf Fußhöhe;
  Kamera weicht Turmwänden aus. Spieler 0,75 → Kamera näher (BACK 5,0 / CH 0,95).
- **Deko auf Hängen:** Schnee/Blüten/Gras/Blumen per Boden-Normale gekippt und auf
  `heightAt + 0.03` gesetzt; Bäume stehen auf der echten Fläche.
- **Türme:** Pagode (Japan 5 Etagen Holz, China 4 Etagen rot/grün) mit Treppenrampe,
  Plattform, Geländer, Laternen; `Towers.groundAt/wallHit` in Boden, Spieler und Kamera.
  Test: Rampe 14,1 → 26,7 = Plattform, Tür offen, Wand fest.
- **Bäume ×2,5:** Kiefer 14, Laub 13, Sakura 11,5 Einheiten, 5 % Riesen ×3–4;
  Spieler 1,07. Karst-Säulen bis ~250 hoch, nur im Hochgebirge.
- **HUD:** Kompass/Koordinaten/Jahreszeit mittig in einer Spalte unter der Minimap.
- **Animation:** Kamera-Lerps, Sprung-/Landeposen, fester Zeitschritt (`dt ≤ 1/30`,
  4×1/120 in `main.js`).
- **Optik:** ACES-Tonemapping, hellere Nächte, Höhen-/Steilheitsfarbe (Fels ab 105,
  Schnee ab 200), weicherer Nebel.
- **Budget (Headless, 7×7 Chunks):** draw 104, tri 289k, 49 Chunks – unter 120/600k.
- **Modelle:** Stufe A umgesetzt (Gesicht, Rüstung, Scheide, Hut), Plan A→B→C in `3d/README.md`.

Noch offen: Windwiegen, Wasser-Fresnel/Schaum, Wolken, Höhennebel, LOD, GLB (Stufe B).

## World 0.88.0 – Breitere Flüsse, Sprung im 2D-Modus (08.12.2026)

- **Flüsse breiter:** Schwelle in `terrain()` von 2,5 auf 3,4 Kacheln (`js/world.js?v=151`).
  Brücken an Wegen unverändert.
- **Sprung in 2D:** `js/player.js?v=128` lässt den Sprungbogen jetzt auch ohne 3D-Welt laufen
  (`hopY`/`jumpY`, `render.js` hebt die Figur bereits damit an). In 2D genau **ein** Sprung,
  in 3D weiter bis zu drei.
- **Knopf:** `world-jump` bleibt in beiden Modi sichtbar; `world-climb` nur in 3D
  (`js/ui.js?v=133`). Browserprobe 2D: Knopf sichtbar, erster `jump()` true, zweiter false,
  keine JS-Fehler.

## World 0.87.0 – Kein Meer im Wald, zwei Bergbäche (08.12.2026)

- **Meer nur außen:** `terrain()` ließ jede Lücke zwischen zwei Landsegmenten als Meer stehen –
  mitten im Wald wirkte das als graue Platte. Neu: Liegt 24 Kacheln in allen vier Richtungen
  Land, wird die Lücke mit der östlichen Nachbarregion gefüllt; offenes Meer bleibt Meer.
  Probe bei X 3725 / Y 4186: `FOREST` statt `SEA` (Umgebung ebenso), keine JS-Fehler.
- **Zwei Bergbäche:** `MOUNTAIN_STREAMS` in `js/world.js` – einer aus dem Frostgebirge
  (742,762) hinunter in den See (1790,1430), einer aus den Karstspitzen (2904,1986) in den
  Südfluss (2262,2402). Sie laufen als normale Flüsse (2,5 Kacheln, Brücken an Wegen),
  die drei Layout-Flüsse bleiben unverändert. Wasserproben auf den Bachläufen: `WATER`.
- See und Meer behalten die Wellen aus 0.86.0 (`3d/js/world3d.js?v=5`).

## World 0.86.0 – HUD-Überlappung, Wellen, Joystick-Zone (08.12.2026)

- **HUD:** `#pos` und `#season` lagen 14 px auseinander; bei langen Koordinaten lief die
  zweite Zeile in die Jahreszeit. Jetzt einzeilig (`white-space: nowrap`), 170 px breit,
  17 px Abstand, feste Zeilenhöhen (`css/main.css?v=136`).
- **Meer:** `tileH()` gab für SEA/DEEP exakt −1,1 zurück – die Fläche wirkte wie eine graue
  Platte. Neu: `waveAt()` (zwei weiche Rausch-Ebenen, ±0,16) auf Wasser/Meer, Ufer unverändert
  geglättet; `colorOf()` hellt Wellenkämme leicht auf. Gemessen über 436.970 Meeresproben:
  Höhen −1,252…−1,058 statt konstant (Welt `3d/js/world3d.js?v=5`).
- **Eingabe:** Der Joystick startete überall links (auch unter Karte und Koordinaten). Jetzt
  nur unten links (`x < 55 %`, `y > 45 %`); rechts bleibt Kamera-Drehen. Prüfung im Browser:
  Tipp oben links → kein Joystick, unten links → Joystick aktiv (`js/input.js?v=118`).

## World 0.85.0 – Obscura-kompatibel (Browser ohne Bild-/Pattern-Draw) (08.12.2026)

- **`js/render.js`:** zwei Engine-Proben beim Start.
  - `PATTERN_OK` (`SW.Render.patternOk`): Engine malt `createPattern` nicht → Terrain läuft
    flächig, Weg-Textur entfällt (`roadPattern` gibt `null` zurück).
  - `IMG_DRAW_OK` (`SW.Render.imgDrawOk`): Engine malt `<img>` nicht auf Canvas →
    alle Bild-Pfade (Kacheln, Biome, Props, Figuren, Sprites, Pickups, Übergänge) werden
    übersprungen, die prozeduralen Ersatzzeichnungen übernehmen. In Chrome/Firefox/Safari
    bleibt alles wie vorher.
- **`tools/test-game.sh`** (neu): Smoke-Test ohne Chromium — Server, Titel, `SW.dataOk`,
  `window.__e`, „New game“, Screenshots nach `artifacts/test/`. Prüft zusätzlich, dass die
  Engine-Proben vorhanden sind, und akzeptiert fallende Engines.
- **`tools/test-touch.mjs`** (neu): Joystick-/Touch-Test über CDP mit synthetischen
  Pointer-Events (Obscura kann kein `Input.dispatchTouchEvent`).
- `artifacts/test/` ist in `.gitignore`.
- **`tools/obscura.md`** (neu): wie man die zwei Tests fährt, welche Änderungen dafür
  drin sind, und die Grenzen (Binary nicht im Repo, kein echter Lauf in der VM).
- **Test:** Teil 3 prüft, dass beide Proben Boolean sind und in Chromium malen
  (Teil 3: 26 grün, Teil 1: 34 grün; gesamt **197 Prüfungen**).
  Zusätzlich lokal verifiziert: mit absichtlich lahmgelegtem `drawImage(<img>)`
  erkennt das Spiel `imgDrawOk = false` und malt trotzdem die ganze Szene (kein schwarzer
  Boden, keine JS-Fehler).

## Engines 0.94.0 – im 3D-Spiel verdrahtet (08.12.2026)

Die vier Web-Engines aus 0.93.0 laufen jetzt im 3D-Stil mit, nicht mehr nur als Probe im Menü.
Geladen werden sie weiter erst mit dem 3D-Stil (`3d/loader.js`), im Pixel-Stil kostet keine
Engine einen Ladevorgang.

- **Effekseer → Partikel** (`3d/js/fx3d.js`): eigene durchsichtige Ebene `#fx3d` zwischen
  `#webglworld` und `#game` (eigener WebGL-Kontext, keine Eingaben). Hieb und Schuss
  (`Resources/Laser01.efk`), Paraden-Ring (`Simple_Ring_Shape1.efk`), Landestaub
  (`Simple_Sprite_FixedYAxis.efk`). Ausgelöst in `animateCombat` (`3d/js/world3d.js`) beim
  neuen Hieb, beim neuen Funken der Parade und bei der Landung; Kamera und Projektion kommen
  aus der Three.js-Kamera. 5,2 MB Effekseer-WASM laden erst mit dem ersten 3D-Bild.
- **Recast → Gegnerwege** (`3d/js/nav3d.js`): NavMesh 40×40 Kacheln um den Spieler, Wasser und
  solide Kacheln sind Löcher, Höhen aus `SW.World3D.heightAt`. `js/worldcombat.js` fragt im
  3D-Stil zuerst das NavMesh (`w.nav = true`) und fällt sonst auf den alten A* zurück.
  Neu gebaut wird nur außerhalb von 8 Kacheln und höchstens einmal je 1,2 s.
- **Jolt → Boden des Spielers** (`3d/js/phys3d.js`): Höhenfläche 64×64 Kacheln als statischer
  Jolt-Körper, Standhöhe per Strahl nach unten. `js/player.js` nimmt sie als Boden, wenn sie
  einen Wert liefert; sonst rechnet weiter `SW.World3D.heightAt`. Sprung, Ausdauer, Klettern,
  Kollision und Rettungsnetz sind unverändert.
- **meshoptimizer → LOD** (`3d/js/lod3d.js`): Stufe 1 vereinfacht Baum-/Fels-/Hausgeometrie
  (gemessen 2334 → 1084 Dreiecke über 11 Sorten). `3d/js/world3d.js` teilt jede Sorte in nah
  (volle Geometrie) und fern (über 30 Kacheln, vereinfacht), Material geteilt, damit die
  Jahreszeit weiter färbt.
- **Rückfall überall**: fehlt WebGL, WASM oder eine Datei, tut jede Engine still nichts; Bild,
  Kampf und Wege laufen wie vor 0.94.0. Version 0.94.0, `3d/loader.js?v=33`, `models 7`,
  `lod3d 2`, `world3d 15`, `fx3d/nav3d/phys3d 1`, `player 130`, `worldcombat 126`.
- **Geprüft (Cloud-Chromium, 3D-Stil):** Welt baut (49 Chunks, 245k Dreiecke, 106 Draw-Calls);
  Effekseer lädt alle vier Effekte und wirft Partikel (`instances` 4000 → 3968 nach einem Hieb);
  meshopt baut Stufe 1 (Baum 228 → 56 Dreiecke), nah/fern getrennt (Kiefer 22 nah / 156 fern),
  Dreiecke gesamt 286k → 245k; Recast baut 1507 Kacheln / 3014 Dreiecke und der Gegner läuft
  mit `w.nav = true` über den NavMesh-Pfad; Jolt baut die Höhenfläche und liefert Boden
  1,167 gegen 1,123 aus der Handformel (4 cm Unterschied). Kein JS-Fehler, kein 404.
  NICHT geprüft: echtes iPhone, fps mit Partikeln, Partikel-Optik im Einzelnen,
  Verhalten der alten Testsuite (playwright fehlt in dieser VM).

## Engines 0.93.0 – Repos aus dem Reel im Spiel (08.12.2026)

- **Neuer Menü-Tab „Engines“** (`js/engines.js`, `js/menus.js`, `js/ui.js`): listet die zehn Repos aus dem Reel mit Zustand und Probier-Knopf.
- **Vier Repos laufen im Browser** und liegen lokal unter `vendor/` (Lizenz daneben): Jolt Physics (`jolt-physics` 1.1.2 WASM), Recast Navigation (`recast-navigation` 0.44 + `@recast-navigation/wasm`), Effekseer (WebGL 1.70e, `effekseer.core.wasm` + Beispiel-Effekt) und meshoptimizer 1.3 (`meshopt_decoder`).
- **Die Proben rechnen wirklich**: Jolt lässt eine Kugel fallen (10 m → 5,1 m nach 1 s), Recast baut aus einer Bodenfläche mit Hindernis ein NavMesh, Effekseer lädt `Simple_Ring_Shape1.efk` in WebGL und zeichnet einen Frame, meshoptimizer dekodiert einen Vertex-Buffer (49 → 96 B).
- **Sechs Repos gehen nicht im Browser**: Terrain3D, Voxel Tools und Material Maker sind Godot/C++, ozz-animation und The Forge sind reine C++-Bibliotheken, FastNoise2 hat nur einen WASM-Node-Editor ohne Bibliotheks-API. Sie stehen im Tab als „nur nativ“ mit Grund.
- **Kein Build, kein CDN**: geladen wird erst beim Klick auf „Test“ (dynamisches `import()`, Effekseer per Script-Tag). Spielmechanik bleibt unverändert.
- **Test:** Preview in Chromium: Tab vorhanden, 10 Zeilen, alle vier Web-Proben „bereit“, keine JS-Fehler (nur der bekannte 403 für `manifest.webmanifest` im Preview-Proxy).

## World 0.84.0 – Schnee auf Gras und Steinen, Blütenteppich (08.12.2026)

- **Winter:** weiße Schneeflecken (`propSnowpatch`) liegen zwischen dem Gras und als
  Kappe auf jedem Findling. Gras, Blumen und Steine werden zusätzlich leicht fahl getönt.
- **Frühling:** unter jedem Baum liegt ein rosa Blütenteppich (`propPetal`) auf dem Boden —
  passend zu den Blüten in der Krone.
- Beides hängt wie die Deko aus 0.82.0 am Jahreszeitenwechsel (Ring wird einmal neu gebaut).
- **Test:** Teil 9 prüft Frühling = Blüten > 0, Blütenteppich > 0, keine Schneeflecken;
  Winter = Schneeflecken > 0, keine Blüten und kein Teppich.

## World 0.82.0 – Schneehauben und Blüten als feste Deko (08.12.2026)

- **Winter:** jedes Haus, jede Hütte, Halle, Schrein und Zelt bekommt eine weiße
  Schneehaube (`propSnowcap` in `3d/js/models.js`), die auf dem Dachfirst sitzt.
- **Frühling:** Bäume tragen feste rosa Blütencluster (`propBlossom`) am Baumkopf —
  unabhängig vom Wetter, also auch bei klarem Himmel.
- Beides wird beim Ring-Aufbau der 3D-Welt erzeugt (eigene Instanz-Listen `snowcap`,
  `blossom`); ein Jahreszeitenwechsel baut den Ring einmal neu, damit die Deko
  verschwindet bzw. auftaucht.
- **Test:** Teil 9 prüft: Frühling = Blüten > 0 und keine Schneehauben, Winter
  = keine Blüten und (bei Häusern in Sicht) Schneehauben > 0 (`SW.World3D.propCount`).
  Alle 9 Teile grün: **196 Prüfungen** (34 / 19 / 25 / 19 / 25 / 33 / 9 / 16 / 16).

## World 0.81.0 – Datenbuendel statt zehn Einzeldateien (weniger RAM) (08.12.2026)

- **`data/bundle.js`:** alle `data/*.json` in einer Datei (kompakt, 147 KB statt 188 KB
  Quelltext). Erzeugt von `tools/build_data_bundle.py` (neu): `python3 tools/build_data_bundle.py`.
- **`js/dataload.js`:** liest das Buendel, ein Request statt elf; die Hülle `SW.BUNDLE`
  wird danach freigegeben (`SW.bundleOk`), die Daten leben nur noch in `SW.Data`.
  Kein `localStorage`-Spiegel der Rohdaten mehr (spart Speicherplatz und Quota-Ärger);
  ohne Buendel greift weiter der alte Weg Datei für Datei mit Cache-Fallback.
- **Service Worker:** `data/bundle.js` wird mit vorgeladen, Offline-Start bleibt getestet.
- **Messung (Chromium, Heap nach GC, je 3 Läufe, Median):** JS-Heap 8,8 → 8,0 MB,
  JSON-Requests 11 → 2, `localStorage`-Rohdaten 193.000 → 0 Zeichen.
- **Test:** Teil 3 prüft Buendel geladen, Hülle freigegeben, `SW.Data.items` als Array,
  keine `sw_data_cache_v1`-Einträge. Alle 9 Teile grün: **195 Prüfungen**
  (34 / 19 / 25 / 19 / 25 / 33 / 9 / 16 / 15).

## World 0.80.0 – Jahreszeit im HUD, Bäume wechseln die Farbe (08.12.2026)

- **HUD:** eigene Zeile `#season` unter den Koordinaten („Herbst · Abend“), zusammen mit
  der Tageszeit; verschwindet im Kampf, in Prüfungen und bei offenem Menü wie die Koordinaten.
- **Bäume:** jede Baumart hat ein eigenes Material (statt eines gemeinsamen), damit sich
  Laub, Ahorn, Birke, Kiefer, Sakura und Bambus einzeln umfärben lassen: Herbst warm
  (rot/gold), Winter fahl/kalt, Frühling frisch grün. Wechsel greift im Render-Loop.
- **Test:** Teil 9 prüft HUD-Text über drei Jahreszeiten und die geänderten Baumfarben
  (`SW.World3D.propColor`). Alle 9 Teile grün: **194 Prüfungen**
  (34 / 19 / 24 / 19 / 25 / 33 / 9 / 16 / 15).

## World 0.79.0 – Jahreszeiten, Dorfbewohner (08.12.2026)

- **Jahreszeiten (`js/seasons.js`):** Frühling, Sommer, Herbst, Winter, je 9 Spieltage,
  abgeleitet aus `SW.Time.day` (also im Spielstand enthalten). Banner und Autosave beim Wechsel.
- **Wirkung:** Gras, Wald und Bambus werden eingefärbt (2D-Palette in `render.js`,
  Terrain-Material in `3d/world3d.js`); die Wetterverteilung mischt die Jahreszeit mit
  (Winter → Schnee, Herbst → Regen, Frühling → Blüten) über `SW.Seasons.weatherOdds()`.
- **Dorfbewohner:** je zwei Bewohner in Fischerdorf Abendrot und Weiler Bernstein-Hügel
  (`data/world.json`, Rolle `villager`, `amb`), dazu zwei Netzhäuser am Strand.
- **Bestehendes geprüft:** Wetter existierte seit 0.76 (acht Arten je Tag und Biom),
  Häuser seit Phase 1 (Haus, Hütte, Halle, Ruinenhaus); neu sind nur Jahreszeiten und Bewohner.
- **Test:** Teil 9 prüft den Jahreszeitenwechsel, die Wetterneigung (Schnee/Regen/Blüten)
  und den Farbtint. Alle 9 Teile am 08.12.2026 erneut einzeln gelaufen: **193 Prüfungen grün,
  0 Fehler** (34 / 19 / 24 / 19 / 25 / 33 / 9 / 16 / 14).

## World 0.78.0 – Dörfer in den Aussenregionen, Wege bis zur Hauptkarte (08.12.2026)

- **Zwei Dörfer:** Fischerdorf Abendrot in Region 26 (5940,2540) und Weiler Bernstein-Hügel
  in Region 27 (5100,4440). Je sechs Häuser und eine Halle, Gruppe `sunsetvillage` /
  `ambervillage`, eigener Ort (`POI`) mit Text in DE und EN.
- **Wege angebunden:** die vier Aussenregionen hatten nur kurze Stichwege. Sie laufen jetzt
  durchgehend bis an vorhandene Straßen: Abendrot-Küste → Flüsterklamm (5600,2100),
  Bernstein-Hügel → Tal der Geister (4300,4200), Blütenfall-Terrasse → Sakura-Hain (4350,1490),
  Gezeitenbucht → Frostwall (1600,3550). Alle Strecken liegen auf Land (kein Weg über See).
- **Test:** Teil 2 prüft beide Dörfer (Häuser, Halle, Ort, Text DE/EN, kein Wasser unter den
  Gebäuden) und die Wegverbindung als Graphen bis zur Startregion Hinode.
- **Regression:** alle 9 Teile einzeln gelaufen, **192 Prüfungen grün, 0 Fehler** (08.12.2026,
  Chromium headless 852×393, Software-Rendering). Wartezeiten in den Testhelfern auf 90 s
  angehoben, weil der Weltaufbau in der VM 16–20 s braucht (auch ohne die neuen Regionen).

## World 0.77.0 – Türme auf der Karte, vier Aussenregionen, runde Welt (08.12.2026)

- **Wachtürme auf beiden Karten:** `drawMini()` zeichnet je Turm eine goldene Turmspitze
  (entdeckte kräftig, unbekannte gedämpft), `drawMap()` dasselbe Symbol mit Namen ab Zoom 2,2
  und einem Eintrag „Turm“ in der Legende. 30 Türme, 30 Kartenmarken.
- **Vier neue Aussenregionen:** 26 Abendrot-Küste (5956,2660), 27 Bernstein-Hügel (5250,4520),
  28 Blütenfall-Terrasse (4700,810), 29 Gezeitenbucht (828,4284). Je ein breiter Lappen an
  bestehendes Land angebaut (54–125 Kontaktzellen), Landzellen 267k → 314k; die Landmasse ist
  jetzt oval statt diagonal. Eigene Biome in `ground()`/`biome()`, Farbe in `RCOL`, fünf Schreine,
  je ein Wachturm, eigene Musikstimmung, Texte in `js/region-*.js`.
- **Baseplate:** es gibt keine Bodenplatte als Mesh; der Boden ist ein Chunk-Netz plus grobes
  Karten-Mesh. Die flache Fläche in älteren Screenshots war offenes Meer (Kachelhöhe −1,1) bzw.
  der Stand vor 0.76. Seit 0.76 liegen Wellen und Mulden in `tileH`, sichtbar in der 3D-Ansicht.
- **Tests:** Teil 8 Wartezeit für den Kartenaufbau an das Software-Rendering der VM angepasst
  (weiterhin Abbruch, wenn `built`/`visible` ausbleibt); Teil 1, 2, 8, 9: 62 grün, danach
  8+9 erneut grün.

## World 0.76.0 – Wetter, Wachtürme, Sprünge, Grafik (07.12.2026)

- **Boden:** `mountain()` klemmt erst ab 0,30 (vorher 0,38) und `valleyAt()` hat eine dritte Welle
  (Maßstab 17, ±0,15). Damit liegt keine große Fläche mehr auf einer Höhe („grüne Ebene“).
  Zusätzlich multipliziert eine prozedurale 64×64-Korn-Textur (`groundTexture`) die Kachelfarben;
  `colorOf()` variiert stärker pro Kachel und hellt mit der Höhe auf.
- **Neue Modelle:** Birke und Ahorn (`treeKind`), Grasbüschel und Blüten als Bodendekor in
  `buildProps` (CAP: grass 900, flower 420, birch/maple je 260).
- **Himmel:** Himmelskuppel als Shader-Mesh mit Zenitfarbe je Tageszeit (`SKY[].z`), Sonnenscheibe
  und Hof, Sterne bei Nacht; Kuppel folgt der Kamera. Nebel 56–118 (map 5200), Kamera-Far 340.
- **Wetter (`js/weather.js`):** acht Arten (clear, cloudy, rain, storm, fog, snow, ash, petals),
  deterministisch je Tag + Region, Biomzuordnung (Schnee, Asche, Sakura, Küste), `mod()` liefert
  Nebel-/Lichtfaktor für `applySky()`. 3D-Partikel (`attach`/`frame3D`) plus leichte 2D-Schicht
  (`draw2D`, auch über der 3D-Welt im HUD-Canvas).
- **Türme (`js/towers.js`):** 26 Wachtürme (einer je Region, „… Watch“), deterministisch auf
  begehbarem Land, Mindestabstand 4, instanziert gezeichnet, Laterne nachts; Entdeckung als Banner.
- **Bewegung:** echter senkrechter Fall (`p.z`, `p.vz`, 30 u/s²) statt Kachelstufen, Höhen-Cache
  für `heightAt` (Kamera-Sonde kostete vorher bis zu 50 Neuberechnungen je Frame). Doppel- und
  Dreifachsprung (Kosten 10/15/20, `p.maxJumps = 3`) mit Luftring; Landestaub; Kletterkosten 28/s,
  damit Klettern trotz 16/s Regeneration wirklich Ausdauer zieht.
- **HUD:** Höhe als `Z` zwischen `X` und `Y` (`X 884 · Z 1 · Y 1175`).
- **Menü:** dunkler Schriftrollen-Stil (Washi/Tusche, Goldkanten, Serifenschrift) nur über Farben,
  Kanten und Schriften – keine Größenänderung.
- **Musik:** eigene Stimmungen für Sakura, Wüste, Asche, Drachenwall, Dschungel; Sturm und Schnee
  überlagern die Regionsmusik.
- **Arena:** Nebel, acht Fackeln mit Flackerflamme, ein warmes Punktlicht und aufsteigende Glut.
- **Waffen-Effekt:** Klingenfeger am Schwertarm während des Schlags, Farbe nach Waffe
  (Stahl/Himmelsklinge gold/Schattenklinge violett).
- **Beeren:** Heilung außerhalb des Kampfes von 25 %/s auf 0,5 %/s gesenkt, Beeren heilen 20 %,
  bis zu drei auf einmal, Fundrate 40 %, Skill „Lebensfluss“ gibt +5/10/15 % Beerenheilung.
- **Schreine:** Stufen, vier Segen (`SW.Shrines.blessing()`), Opfergaben (+2 max. Ausdauer),
  Legendenzeilen; `Swift Wind` wirkt in `player.js` auf das Tempo.
- **Tests:** `tests/regression.py` Teil 9 (Wetter, Türme, Sprünge, Fall, Z-Anzeige, Menü) neu;
  Teile 8+9 laufen mit 23/23 PASS im headless Chromium.
