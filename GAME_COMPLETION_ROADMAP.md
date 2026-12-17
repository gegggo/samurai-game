# Samurai Wanderer – Game-Completion-Audit und Roadmap

**Stand:** 17.12.2026
**Spielversion:** 0.99.64 (`js/config.js`)
**Basis-Commit:** `main` (Endstand 0.99.59, PR #88) plus Aenderungen 0.99.60–0.99.64
**Branch:** `main` (alle PRs #80–#88 integriert); Feature-Branch `fix/09960-09961-minimap-compass-debug` (0.99.64, auf GitHub veroeffentlicht, PR gegen `main` offen, nicht gemergt)
**Art:** Analyse und Planung. Kein Spielcode, keine Daten und keine Assets geändert.
**Runde 24 (17.12.2026, 0.99.64, iPhone-Testvorbereitung):** Getrennte, oeffentliche Preview fuer 0.99.64 unter https://samurai-wanderer-preview-0-99-64-niotn8-preview.freebuff.site/ eingerichtet (eigene Domain, eigener Service Worker/Cache, Produktionsumgebung unveroeffentlicht, keine Aenderung an GitHub Pages). Produktionsseite https://gegggo.github.io/samurai-game/ liefert unveraendert 0.99.59. Feature-Branch ueber die verbundene GitHub-App veroeffentlicht und PR gegen `main` geoeffnet, nicht gemergt; `main` unveraendert. `docs/IPHONE_TEST_CHECKLIST.md` fuer iPhone 14 Pro/Safari/iOS 18.6.2 ueberarbeitet, `docs/PHASE_09964_IPHONE_PREPARATION_REPORT.md` neu. Kein Spielcode, Daten oder Assets geaendert; einzige Codeanpassung ist der CI-Fix in `tests/rig_game_validation.py` (Sprint-Testort ausserhalb von Gegnernaehe, Warten auf Animationszustand; gleiche Erwartungen), da der erste CI-Lauf am Sprint-Check rot war; Graphify-Karte `graphify-out/` neu gebaut (2399 Knoten, 4931 Kanten, 168 Gruppen); CI-Timeout in `.github/workflows/regression.yml` von 60 auf 90 Minuten erhoeht (nur Zeitfenster fuer den langsamen Software-Renderer, keine Testaenderung). UI-Redesign und 3D-Dungeons bleiben unberuehrt. Echter iPhone-Test offen, CI-Status im PR/Bericht. Details: `docs/PHASE_09964_IPHONE_PREPARATION_REPORT.md`.
**Runde 23 (16.12.2026, 0.99.64, Stabilisierung):** Vollstaendige Suite erneut ausgefuehrt (alle 68 Testdateien + 3 Werkzeuge = 80 ausfuehrbare Laeufe, inkl. `regression.py` Teile 1–10; die Zaehlung 81 entsteht mit `regression.py` als zusaetzlichem Skript); Basislauf 78/80, Abschlusslauf **80/80 gruen**. Ursachen geklaert und in den Tests behoben, ohne Erwartungen zu aendern (`regression_10`: Himmel-Pruefung wartete nicht auf Loader-Ende/naechstes Bild; `shop_ui_regression`: `goto`-Timeout 30 s im Software-Rendering; `minimap_compass`: las die Karte mitten in der weichen Drehung). Technischer Fix fuer Bautyp-Gebaeude: Innenraum, 3D-Collider, Moebel und 3D-Kollision folgen jetzt der sichtbaren Modellflaeche statt dem vollen Welt-Grundriss (`js/world.js`, `js/shops.js`, `3d/js/world3d.js`); Pruefung mit `boss_halls`, `boss_halls_3d` 108/108, `scale_interiors`, `house_entry_regression`, `room_tiles_regression`, `world099_regression` 26/26 und Browser-Audit 29/29. Version 0.99.64, `?v=` synchronisiert, CI um `validate_data` und Regression Teil 9/10 ergaenzt, Graphify neu gebaut. 3D-Dungeon-Umsetzungsplan als eigener Abschnitt unten. Offen: echte Hausdrehung (weiterhin achsparallel), 3D-Dungeons (nur Plan), Bilddateien fehlen, kein echtes iPhone/Safari, kein Push/PR/Remote-CI. Details: `docs/PHASE_09963_STABILIZATION_REPORT.md`.
**Runde 22 (16.12.2026, 0.99.63, Teilumsetzung):** Fuenfter Cloudsteppe-Dungeon `skybound_sanctum` mit regionalem Thema, Saeulen/Feuerbecken/Plateaus in der 2D-Dungeon-Welt (`data/dungeons.json`, `data/bundle.js`, `js/dungeon-world.js`); begehbare Baumast-/Felsplattformen aus `SW.SCALE.platforms` (`js/player.js`, `js/config.js`); organisch versetzte Dorfstellen (`js/world.js`); alle Bosse auf vorhandenen Rigs mit Skalierung/Animationszustand (`3d/js/rig3d.js`, `3d/js/scene.js`, `js/arena3d.js`); Kampf-HUD mit 10-Herzen-Reihe und Ausdauerring (`js/combat-hud.js`); Eingangshinweis-Sperre zeitbasiert (`js/dungeon-run.js`). Tests: `platform_runtime.js` 5/5, `dungeon_cloudsteppe.js` 26/26, `phase_09963.py` 15/15, `combat_hud.py` 61/61, `dungeon_world.py` 20/20, `dungeon_boss_fight.py` 238/238, `dungeon_lifecycle.py` 26/26, `dungeon_boss_3d.py` 61/61, `rig_world.py`, `rig_visual.py`, `rig_game_validation.py`, `world099_regression.py` 26/26; volle Suite siehe `docs/PHASE_09963_REPORT.md`. Offen: 3D-Dungeon-Mesh, echte Hausdrehung, Bilddateien (Screenshots/IMG_6875/IMG_6853), getrennte Lite/Pixel-Geraetetests, echtes iPhone, Remote-CI/PR. Details: `docs/PHASE_09963_REPORT.md`.
**Runde 21 (16.12.2026, 0.99.62, Teilumsetzung):** Automatisches Klettern ohne Knopf/Taste (`js/player.js`, `js/ui.js`, `css/main.css`), Boss-HP nur als Balken mit robuster Namenskürzung (`js/combat-hud.js`), Quest-Freischaltung ueber Gespraeche/Region/Ereignis mit `hidden` und Altstand-Migration (`js/quests.js`), Strassenhaendler als echter NPC (`js/events.js`, `js/shops.js`). Tests: `climb_runtime.js` 5/5, `quest_unlock_runtime.js` 9/9, `merchant_event_runtime.js` 4/4, `phase_09962.py` 14/14, `combat_hud.py` 61/61, `visual_switch.py` 27/27 (Punkte 1/2 erneut geprueft), `minimap_compass.py` 28/28, `gameplay_e2e.py` 11/11. Offen: Phasen 2, 3, 4 (Sprung auf Objekte), 5, 6 (3D-Dungeons, Cloudsteppe), 7 (Gerätetest), 8 (Dorf/Teehaeuser), 9 (Boss-Rigs, HUD-Vereinheitlichung), 10 (Punkt 30), 12; Screenshots/Referenzbild fehlten; kein PR, kein iPhone-Test. Details: `docs/PHASE_09962_REPORT.md`.
**Runde 20 (16.12.2026, 0.99.60–0.99.61, Teilumsetzung):** Phase 1 des grossen Auftrags umgesetzt: Minimap dreht mit der Blickrichtung, Himmelsrichtungen am Kartenrand (aktueller Richtung oben, gold), separates Richtungsquadrat `#compass` entfernt, Koordinatenanzeige ohne Hintergrund (weiss, Schatten, unter der Minimap). Punkt 29: Debug-Box startet eingeklappt und ist per Pfeil aufklappbar. Tests: `minimap_compass_runtime.js` 11/11, `minimap_compass.py` 28/28, `debug_overlay_runtime.js` 6/6, `polish_runtime.js` 20/20. Offen: Phasen 2–9, 10 (Punkte 28, 30), 12; Screenshots und Referenzbild fehlten; kein PR und kein iPhone-Test. Details: `docs/PHASE_09960_09961_REPORT.md`.
**Runde 19 (15.12.2026, 0.99.59, PR-Integration):** PRs #80, #76, #79, #77, #78 und #81–#88 wurden in Abhaengigkeitsreihenfolge auf `main` integriert (Merge-Commits statt Squash wegen gestapelter Branches, keine direkten `main`-Commits). Behobene CI-Probleme: veralteter Boss-HUD-Test in Regression Teil 6 (Phase 0.52), veralteter Pixel-Art-Smoke-Test fuer direkte `Visual.set`-Aufrufe, veralteter Shop-UI-Overlay-Test (2,5 s/`#loading`) und ein echter Loader-Fehler (Wechselstatus/Buttons wurden bereits nach ca. 200 ms freigegeben, obwohl die Ladeueberlagerung 4,5 s sichtbar blieb). Endstand: `main`-CI gruen, `shop_ui_regression` 13/13, `visual_switch` 27/27, `regression` Teil 6 33/33. Details: `docs/FINAL_REPORT_09959.md`; neue iPhone-14-Pro-Testliste: `docs/IPHONE_TEST_CHECKLIST.md`. Offen: fuenfter Cloudsteppe-Dungeon, FPS-Box ueber 3D-Einstellungsmenue, 3D-Beute als Overlay-Marker, kein echtes iPhone/Safari, `Pictures.zip` fehlt.

**Runde 18 (15.12.2026, 0.99.53–0.99.59):** Grosse Welt- und Gameplay-Ueberarbeitung in gestapelten PRs: zentrale Groessentabelle und Innenraum-Audit (0.99.53), echte Wendeltreppe (0.99.54), Dungeon-Tor ausserhalb des Dorfes (0.99.55), begehbarer Dungeon-Komplex mit regionalen Themen, Tueren/Schluesseln, Raetseln in der Welt, Gegnern, Bossarena, Speicherung und Lite/Pixel-Zweig (0.99.56, `docs/DUNGEON_WORLD.md`), Kampf-HUD mit Zahlen, Schadensrest, Bossbalken und Weltkampf-Ausdauer (0.99.57, `docs/COMBAT_HUD.md`), physische Waffen-/Ruestungsbeute mit Aufheben, Speicherung und Boss-Inszenierung (0.99.58, `docs/LOOT_REWARDS.md`), zentraler Grafikwechsel mit Buttonsperre und sauberem 3D-Rueckfall (0.99.59, `docs/VISUAL_SWITCH.md`). Screenshot-Audit, Rueckmeldungs-Abgleich, iPhone-Testliste und Abschlussbericht (PR H: `docs/SCREENSHOT_AUDIT.md`, `docs/IPHONE_09952_FEEDBACK.md`, `docs/IPHONE_TEST_CHECKLIST.md`, `docs/FINAL_REPORT_09959.md`). Am 15.12.2026 auf `main` integriert (Runde 19); offen bleiben Live-Pages-Test und manueller iPhone-Test.

**Runde 17 (15.12.2026, 0.99.50–0.99.52):** Dungeon-Finalisierung in gestapelten PRs (am 15.12.2026 auf `main` integriert): echter Bosskampf ueber die vorhandene Arena mit eigenen HP, echten Phasen aus `combat.json`, einmaligen Boss- und Abschlussbelohnungen; persistente Laeufe in `D.runs` (Spielstand v2), „Verlassen“ pausiert und setzt den Spieler sicher ans Tor, getrenntes zweistufiges „Abbrechen“; Tod im Bosskampf pausiert den Lauf, Boss bleibt offen, Fortsetzen fuehrt in den Bossraum; alte und kaputte Staende laden weiter; Panel mit Kopf/Rumpf/Fuss, Timer, Raumbuchstaben und iPhone-Querformat-Safe-Areas; 3D-Oni-Rig mit Idle/Walk/Attack/Hit/Death, Lock-on/freie Kamera, 3D↔2D-Wechsel ohne Zustandsverlust, prozeduraler Waechter-Fallback. Tests: `dungeon_boss_runtime` 211/211, `dungeon_boss_fight` 238/238, `dungeon_boss_3d` 61/61, `dungeon_lifecycle` 26/26, `dungeons_runtime` 240/240; Screenshots 01–12; Doku `docs/DUNGEON_FINALIZATION.md`. Am 15.12.2026 auf `main` integriert; manuelle iPhone-14-Pro-Liste jetzt in `docs/IPHONE_TEST_CHECKLIST.md`.

**Runde 16 (14.12.2026, 0.99.49):** PR 13: Gameplay-E2E und breitere CI. `tests/gameplay_e2e.py` 11/11 deckt NPC-Dialog, Quest, Belohnung, Handel, Handwerk, Ausruestung/Set-Bonus, Faehigkeit und Speichern/Laden ab. Fuenf vorhandene Node-Tests laufen jetzt in CI. `buildings_runtime` laeuft seit PR 9 in CI. Alle fuenf Nacht-PRs #70–#74 sind mit gruener CI gemergt. Naechster Schritt: iPhone-Testliste und offene Punkte.

**Runde 15 (14.12.2026, 0.99.48):** PR 12: 3D-Rigs ueberleben den Wechsel 3D → 2D → 3D, weil `Rig3D.dispose()` nur noch laufende Figuren freigibt und die vier Prototypen behaelt. Die Kamera prueft Gebaeude ueber `Collide3D.block` und wird mit `resolve` aus Waenden geschoben. `World3D.tick` und die eigene RAF zeichnen bei offenem Menue nicht mehr. Tests: `camera_modes` 13/13, `rig_world` 14/14. Naechster Schritt: E2E-Gameplay-Test und CI-Node-Suite.

**Runde 14 (14.12.2026, 0.99.47):** PR 11: NPC-, Quest- und Handwerksfehler behoben. Der allgemeine Haendler uebernimmt die Kräuterkundigen-Rezepte, damit Yamabushi-Robe und -Wickel wieder erreichbar sind. Die Karma-Sperre des Tempelweisen ist entfernt; `sage1` ist nicht mehr blockiert. `S.craft` prueft die Werkstatt und erstattet bei einem Fehlschlag Muenzen und Rohstoffe. `SW.Characters.load` nutzt die volle Standortpruefung fuer draussen und drinnen. Tests: `characters_persist` 25/25, `shop_ui_regression` 13/13, `progression_runtime` 171/171, `dataload_namespaces` 108/108. Naechster Schritt: Rig-, Kamera- und Menue-Fixes.

**Runde 13 (14.12.2026, 0.99.46):** PR 10: Der Dungeon-Lebenszyklus ist geschlossen. `DungeonRun.update()` ruft `D.tick(dt)` auf, damit Zeitraetsel wirklich ablaufen; die Abschlussbelohnung ist je Dungeon-ID gesperrt und wird mitgespeichert; das Panel oeffnet nicht mehr ueber dem Titel; ein zu grosser Tick laesst den Zeitfehlschlag sichtbar. `tests/dungeons_runtime.js` 244/244, neu `tests/dungeon_lifecycle.py` 17/17 mit echter UI (Betreten, Raetsel, Boss, Belohnung, Replay, Speichern/Neuladen, Verlassen). Naechster Schritt: NPC-, Quest- und Craft-Fixes.

**Runde 12b (14.12.2026, 0.99.45):** PR 9: `data/buildings.json` bekommt einen Alias auf `SW.Data.buildings`; 64 Standorte mit IDs `b1`–`b64`, 44 echte Landmarken. `tests/dataload_namespaces.js` 120/120, `tests/buildings_runtime.js` 1304/1304, `tests/landmarks_runtime.js` 10/10. CI ruft die Gebaeudetests auf.

**Runde 12 (14.12.2026, 0.99.44):** PR 8: Alle elf Bossgebaeude sind im 3D-Modus sichtbar. Die Modelle haengen jetzt dauerhaft in `bldGrp` statt im Frame-Pool; jedes Haus steht auf einem flachen Podest mit 12 Kacheln Vorplatz, hat eine Tuer in Kollisionsbreite und wird beim Betreten aus- und beim Verlassen wieder eingeblendet. Die Platzsuche prueft jede Kachel (Wasser, Lava und Waende ungueltig, Fels erlaubt), `bossHallMisses` meldet Fehlstellen ohne Fallback. Neuer Test `tests/boss_halls_3d.py` 108/108 mit elf Aussenscreenshots (`docs/screenshots/boss3d-overview.jpg`); bestehende Tests gruen. Naechster Schritt: Sichtpruefung auf echtem iPhone und Live-Pages.

**Runde 11 (14.12.2026, 0.99.43):** PR 7: Alle fuenf Bosse, fuenf Minibosse und der Endboss stehen jetzt in begehbaren Hallen an ihrem Ort (11×9, 9×7, Endboss 13×11 im Kloster). `addBossHalls()` sucht einen freien Platz rings um den Bossort; Tuer im Sueden, leerer Innenraum. `tests/boss_halls.py` 11/11; CI ruft ihn auf. Damit sind alle sieben geplanten PRs fertig.

**Runde 10 (14.12.2026, 0.99.42):** PR 6: Der Oni steht in einer begehbaren Halle auf seinem Bossort (`addBossHalls()`, `btype:'temple'`, Tuer im Sueden, leerer Innenraum). Neuer Test `tests/boss_halls.py` 6/6; CI ruft ihn auf. Naechster Schritt: PR 7 (alle Boss- und Miniboss-Gebaeude).

**Runde 9 (14.12.2026, 0.99.41):** PR 5: Die 3D-Welt hat eine Ego-Ansicht auf Augenhoehe und die bisherige dritte Person. Taste V und die Einstellungszeile „Kamera (3D)“ schalten um; die Wahl bleibt lokal gespeichert. Neuer Test `tests/camera_modes.py` 11/11, Screenshots beider Modi geprueft. Naechster Schritt: PR 6 (Oni-Bossgebaeude).

**Runde 8 (14.12.2026, 0.99.40):** PR 4: GitHub Pages wird auf `main` (Root) umgestellt, `.nojekyll` verhindert Jekyll, die Live-URL und die Quelle stehen in `README.md`. Cache-Name kommt weiter aus der Version. Naechster Schritt: PR 5 (Ego-/Third-Person-Kamera).

**Runde 7 (14.12.2026, 0.99.39):** PR 3: Set-Boni stecken in `SW.Inv.bonus()`, das Parade-Fenster kommt aus `SW.Progression.parry()`, der Craft-Tab filtert nach Station (Schmied/Ruestungsschmied/Kraeuterkundiger), Kombos und Gegnerphasen wirken im Weltkampf und in der Arena. Neuer Browsertest `tests/progression_hooks.py` 13/13, `progression_runtime` 171/171; CI ruft die neuen Tests auf. Naechster Schritt: PR 4 (GitHub Pages).

**Runde 6 (14.12.2026, 0.99.38):** PR 2: NPCs folgen ihrem Zeitplan auch ohne Haus (kleiner Weg zum Anker, Stillstand in Spielernähe), `SW.Characters` speichert Position und Aufenthalt je NPC im vorhandenen Feld `characters`. Neuer Test `tests/characters_persist.js` 23/23; Browser: 47/62 bewegt, 17 nachts im Haus, keine ungültigen Positionen. Naechster Schritt: PR 3 (Progression).

**Runde 5 (14.12.2026, 0.99.37):** PR 1: Datenlader mit Dateisicht. Jede JSON-Datei liegt unter `SW.Data.files['<name>.json']`; `characters`, `schedules` und `progression` sind wieder echte Bereiche. Gegnerwerte kommen fest aus `combat.json`, Aussehen aus `characters.json`; die Reihenfolge in `data/index.json` aendert das nicht mehr. Neuer Test `tests/dataload_namespaces.js` 108/108 mit echtem Buendel und XHR, auch in umgekehrter Reihenfolge. Naechster Schritt: PR 2 (NPC-Zeitplaene, Bewegung, `SW.Characters`).

**Runde 4 (14.12.2026, 0.99.36):** Main-CI-Ursache gefunden: `data/characters.json` ueberschrieb beim Buendeln die Kampftabelle `enemies` aus `data/combat.json`, deshalb griffen Gegner nie an und der Rig-Test scheiterte am Spielertod. `js/dataload.js` setzt Schluessel jetzt nur einmal. Zusaetzlich ist Phase 8 angeschlossen: Dungeon-Tor beim Startdorf, Panel mit HUD, Raetselsteuerung, Raumwechsel, Belohnungen, Bossraum, Rueckkehr und Speicherung (`js/dungeon-run.js`). Offen bleiben `SW.Progression` ohne Aufrufer, NPC-Tagesablaeufe ohne Bewegung (`Schedules.step`) und das leere Speicherfeld `characters`.

**Runde 3 (13.12.2026):** Phase 3, Runde 1 auf `feat/iphone-phase3` (Basis PR #53): Sprung ueber Zaeune, Waffenanzeige, Tod/Respawn, Touch-Layout, Zelte, Holz-Zaun, Sammelobjekte, Rueckwaerts. Runde 2 brachte eigene Schrein-Modelle, Runde 3 quadratische, begehbare Pagoden mit zentraler Treppe. Details in `PROJECT_STATUS.md`, Abschnitte 0.99.21 bis 0.99.23.
**Runde 4 (13.12.2026, 0.99.26):** Phase 3.1 auf `feat/iphone-phase3` (PR #54): Pagodentreppe im Browser bis zur Plattform begangen, Turm-Freihaltung und Kletterausnahme, Schrein-GLB an allen Plaetzen, Reisanlage A (6 Becken, Kanaele, Windmuehle, Bauernhaus, Bauer), Terrassen B (5 Stufen am Bergfuss), Quest `rice1` mit Speicherung und ohne Doppelbelohnung, Tueroeffnung mit Fade, GLB-Export/Reimport von `shrine` und `windmill`. Volle Python-Regression und echtes iPhone offen (Playwright-Systemlibs fehlen in der Sandbox).
**Runde 11 (14.12.2026, 0.99.35):** Phase 9 auf `feat/phase9-polish`: Klangbett je Region und Zeit, neue Audio-Cues, iPhone-Layout, Speicherformat v4 mit Migration.
**Runde 10 (14.12.2026, 0.99.34):** Phase 8 auf `feat/phase8-dungeons`: vier Dungeons mit sechs Raumtypen, fuenf Raetselarten und fuenf Bosse mit drei Phasen als Daten und Logik.
**Runde 9 (14.12.2026, 0.99.33):** Phase 7 auf `feat/phase7-world`: 62 Tiere mit Flucht und Ruhe, sieben Weltereignisse, Gewitter, Nebel und Schneedecke.
**Runde 8 (14.12.2026, 0.99.32):** Phase 6 auf `feat/phase6-rpg`: 90 Skillknoten, 56 Items mit zwei Sets, 14 Rezepte, Questkette `ronin1-3`, Kombos und Gegnerphasen als Daten.
**Runde 7 (14.12.2026, 0.99.31):** Phase 5 auf `feat/phase5-characters`: Tagesablaeufe steuern drinnen/draussen, Figuren tragen Rollen- und Gegnervarianten, Spielerfarbe aus dem Ruestungsset.
**Runde 6 (14.12.2026, 0.99.30):** Phase 4 auf `feat/phase4-buildings`: modulares Gebaeudesystem mit 14 Typen, 64 Standorten und 44 platzierten Gebaeuden inklusive Tuer, Innenraum und Kollision. 2D-Fallback unveraendert. Details in `PROJECT_STATUS.md`, Abschnitt 0.99.30.
**Runde 5 (13.12.2026, 0.99.27):** CI-Fehler auf PR #54 behoben: `world099_regression.py` Schritt 19 scheiterte, weil `flat()` nur bis Radius 6 pruefte und der Pagodensockel bis rund 8 reicht (`tower_24` 20,78 tief im Fels). Jetzt echter Sockelradius, `world099` 26/26, 31 Tuerme. Terrassen B neu gebaut: niedrige Mauern (0,9 statt 4,0), Hoehe aus dem Gelaende je Reihe, Treppen und Wege; 20 Becken. Reisfelder mit Saatreihen, Buescheln und helleren Wasserflaechen. Hang-Vorschlag in `docs/TERRACE_TERRAIN_PROPOSAL.md`. Playwright laeuft jetzt lokal mit entpackten Chromium-Libs; echte Geraete- und iPhone-Tests bleiben offen.

**Zweite Runde (12.12.2026):** Graphify-CI auf PR #50 geprüft; drei unabhängige Read-only-Audits (Modelle, Weltdaten, Systeme); jede Kernaussage am Code nachgeprüft. Zwei Agentenaussagen waren falsch und sind korrigiert: Das Duell in `js/combat.js` ist ein bewusster Rückfall, kein toter Code; HP und Ki gelten je Kampf und werden deshalb nicht gespeichert.

---

## 0. Auftrag, Methode und Grenzen

Ziel ist ein vollständiges Open-World-Action-RPG auf Basis des bestehenden Spiels. Die vorhandenen Systeme bleiben. Es gibt keinen Engine-Neubau, keine neuen Bibliotheken und keine Änderung an `main`.

### Methode

1. Dokumente gelesen: `README.md`, `PROJECT_STATUS.md`, `ENGINE_ARCHITECTURE.md`, `3d/README.md`, `3d/assets/models/README.md`, `editor/README.md`, `editor/Project_Status.md`, `.github/workflows/regression.yml`.
2. Daten und Code direkt geprüft: Zählungen aus `data/*.json`, Referenzprüfung über Quests, NPCs, Gegnerpunkte, Items, Skills und Dialoge, Sichtung der Kampf- und Speichermodule.
3. **Graphify** (Graphify-Labs, Apache-2.0, PyPI `graphifyy` 0.9.129) lokal über das Repo laufen lassen:
   - `bash tools/graphify_update.sh` → **197 geprüfte Code-Dateien (186 mit Knoten), 1.448 Knoten, 3.310 Kanten, 125 Gruppen**.
   - Die Karte liegt im Repo: `graphify-out/graph.json`, `GRAPH_REPORT.md`, `GRAPH_TREE.html`, `graph.html`.
   - `.graphifyignore` hält Fremdcode (`3d/vendor`, `editor/vendor`, `extra`, `data/bundle.js`) aus der Karte.
   - Graphify liefert eine Code-Karte und Belege für Abhängigkeiten. Es erzeugt **keine** Roadmap und keine Inhaltsbewertung.
   - Ohne LLM-Schlüssel bleiben die Gruppen als `Community N` benannt. Das ist für den Audit ausreichend.
   - Die CI baut die Karte bei jedem Code-PR neu und scheitert, wenn die committete Karte veraltet ist. Der PR-Job schreibt nichts. `workflow_dispatch` auf einem Branch (nicht `main`) committet die Karte. `main` wird nie automatisch beschrieben.
4. **Nicht ausgeführt:** Browser- und Gerätetests. Playwright ist in dieser Umgebung nicht installiert. Aussagen zu Laufzeitverhalten stammen aus `PROJECT_STATUS.md`, aus der CI-Konfiguration oder aus dem Code. Sie sind entsprechend markiert.

### Grenzen dieser Analyse

- Die Datenprüfung deckt References ab, nicht Spielbarkeit. Ein Quest kann technisch gültig und trotzdem unerreichbar oder langweilig sein.
- Regionen wurden nicht im Browser begangen. Aussagen zu "leer" oder "eintönig" sind hier nur aus Datenlage und Dokumentation abgeleitet.
- Grafik, Audio und Touch-Verhalten wurden nicht auf echter Hardware geprüft.
- Es wurden keine bestehenden Statusdokumente korrigiert. Widersprüche stehen in Abschnitt 3.

---

## Phase 0 – Vollständige Bestandsaufnahme

### 0.1 Kennzahlen

| Größe | Wert | Beleg |
|---|---:|---|
| Spielversion | 0.99.16 | `js/config.js` |
| Weltgröße | 8000 × 5200 | `PROJECT_STATUS.md` |
| Regionen | 32 (Index 0–31) | `js/towers.js`, `REGIONS` |
| Wege / Flüsse | 26 / 3 | `PROJECT_STATUS.md` |
| Quests | 86 | `data/quests.json` |
| NPCs | 65 | `data/world.json` |
| Gegnerpunkte | 257 | `data/world.json` |
| Schreine | 39 | `data/world.json` |
| Truhen | 78 | `data/world.json` |
| Inschriften | 12 | `data/world.json` |
| Items | 48 (20 Waffen, 17 Rüstung, 11 Ressourcen) | `data/items.json` |
| Ausrüstungsslots | 8, Seltenheiten 5 | `data/items.json` |
| Rezepte | 8, Aufwertung max. 3 (Lite) | `data/shops.json`, `data/balance.json` |
| Skillknoten | 83 (63 passiv, 20 aktiv) in 4 Zweigen | `data/skills.json`, `tests/skilltree_phase24.py` |
| Spezial / Geheim / Schriftrolle | 10 / 4 / 2 | `data/skills.json` |
| Dialoge | 252 Szenen, DE/EN | `data/dialogs.json` |
| Getrackte Dateien | 334 | `git ls-files` |
| JS im Spiel | 82 Dateien, 12.359 Zeilen | `js/`, ohne `3d/` und `editor/` |
| Tests | 27 Dateien, davon 24 `.py`; CI ruft 30 Testläufe | `tests/`, `.github/workflows/regression.yml` |

### 0.2 Systemstatus

Legende: **Belegt** = durch Datei, Zählung oder CI-Konfiguration gedeckt. **Nicht geprüft** = in dieser Sitzung nicht ausgeführt.

| System | Status | Belege | Offene Lücke |
|---|---|---|---|
| 2D-Welt, Chunks, Wege, Regionston | vollständig, getestet | `js/world.js`, `js/render.js`, `world099_regression` | keine bekannte |
| 3D-Welt, Terrain, Props, Wasser, Tag/Nacht | vollständig, getestet | `3d/js/world3d.js`, `world099_regression` | Figuren ohne Skelett |
| Spieler: Laufen, Sprint, Ausdauer, Springen, Klettern | vollständig, getestet | `js/player.js`, `tests/regression.py` Teil 8 | keine bekannte |
| Kamera, Touch, Querformat, Safe-Area | implementiert, teilweise getestet | `js/input.js`, `css/main.css`, `tests/ui_screens.py` | `ui_screens.py` nicht in CI; nur ein echtes iPhone getestet |
| Weltkampf | vollständig, getestet | `js/worldcombat.js`, `tests/regression.py` Teil 6 | Balance, Feedback |
| Arena-Duell (2D/Pseudo-3D) | vollständig, getestet | `js/combat.js` | eigene Schleife, getrennte Datenpflege |
| Boss-Arena 3D | vollständig, getestet | `js/arena3d.js`, `3d/js/scene.js` | Simulation in der Hauptuhr, Ansicht mit eigener RAF, eigene Kampfregeln |
| Inventar, Ausrüstung, Haltbarkeit | vollständig, getestet | `js/inventory.js`, `tests/regression.py` Teil 1/4 | 17 Items ohne Quest-/Shop-Referenz (kann gewollt sein) |
| Schmiede, Händler, Rezepte | vollständig, getestet | `js/shops.js`, `data/shops.json` | Wirtschaftsbalance offen |
| Quests, Karma, Yin/Yang, Tagebuch | vollständig, getestet | `js/quests.js`, `data/quests.json` | Hauptquest-Ende laut Doku offen; Marker nicht geprüft |
| Dialoge | vollständig, getestet | `js/dialog.js`, `tests/dialog_regression.py` | vollständige DE/EN-Abdeckung nicht geprüft |
| Skilltree | implementiert, 3 Spezialskills gesperrt | `js/skills.js`, `data/skills.json`, `tests/skilltree_phase24.py` | P1-13; Wirkung jedes `fx` nicht automatisch geprüft |
| Dorf, Bauprojekte, Wohnsitze | vollständig, getestet | `js/village.js`, `js/shops.js`, `world099_regression` | Tagesabläufe nur Wegpunkte |
| Schreine, 5 Siegel, Prüfungen, Portal, Oni | vollständig, getestet | `js/shrines.js`, `js/seals.js`, `js/trials.js`, `tests/regression.py` Teil 6 | Endgame-Balance |
| Postgame-Prüfungen | implementiert | `js/arena3d.js` (`POSTGAME_TRIALS`), `data/quests.json` | Belohnungen/Balance ungeprüft |
| Speichern, Backup, Migration | vollständig, getestet | `js/progress.js` (Format v3, 4 Wiederherstellungspunkte), `tests/regression.py` Teil 3 | neue Inhalte brauchen Migrationsfälle |
| PWA / Offline | implementiert | `sw.js`, `manifest.webmanifest` | Offline-Vorladen nicht neu geprüft |
| Audio, Musik je Region | implementiert | `js/audio.js`, 32 Stimmungen | iOS-Freigabe und Lautstärke nicht auf Gerät geprüft |
| Eigene GLB-Modelle | teilweise | `3d/js/glb3d.js`, `models.json` (nur `torii`) | keine Animation, kein Skelett, max. 40 Klone |
| Werkstatt (Editor) | teilweise | `editor/`, Export 8/8 | keine Animation, kein Autosave, FBX ungeprüft |
| ECS | Gerüst | `js/engine/ecs.js` | keine Migration, keine Spielobjekte |
| NPC-Navigation | Wegpunkte | `js/shops.js`, `js/nav3d.js` | kein freies Pathfinding |
| Innenräume | 52 Räume, 5 Vorlagen, 1 Raum je Gebäude | `js/world.js`, `data/world.json` | 20 von 32 Regionen ohne Innenraum; keine Flure, Treppen, zweiten Stockwerke |
| Engine-Fassaden | vollständig | `js/engine/*.js`, `tests/engine_layers.py` | Arena und 3D-Uhr teilweise getrennt |
| Performance | ein Gerät gemessen | iPhone 14 Pro: 61 fps 2D/3D | 3D über Budget: 212 Draw-Calls / 333.712 Dreiecke |

### 0.3 Datenbestände und Dokumentationswidersprüche

Die drei auffälligen Zahlen sind **keine fehlenden Inhalte**, sondern veraltete Angaben. Zusätzlich gibt es weitere Widersprüche.

| Behauptung | Tatsächlicher Stand | Beleg | Auflösung |
|---|---|---|---|
| 61 Items | **47** Items: 20 Waffen, 17 Rüstung, 10 Ressourcen | `data/items.json` | Doku veraltet. 61 ist durch keine Datenquelle gedeckt. |
| 108 Skills in 7 Zweigen | **83** Knoten in **4** Zweigen (63 passiv, 20 aktiv), dazu 10 Spezial, 4 Geheim, 2 Schriftrollen = **99** | `data/skills.json`; `tests/skilltree_phase24.py` prüft `len == 83` und 4 Zweige | Weder 108 noch 7 sind gedeckt. Die 7 könnte 4 Zweige + 3 Sonderkategorien meinen; die Summe ist trotzdem 99. |
| 196 Dialogszenen | **252** Szenen | `data/dialogs.json` | Doku veraltet. |
| iPhone-Test offen | Ein Test auf iPhone 14 Pro, iOS 18.6.2, Safari ist dokumentiert (61 fps, 2D und 3D) | `PROJECT_STATUS.md` Abschnitt 3 gegen Abschnitt 5/6 | Interner Widerspruch. Auflösung: **ein** Gerät getestet, weitere Geräte offen. |
| `props_regression.py` erwartet `/home/claude/props.png` | Test startet lokalen Server und nutzt relative Pfade | `tests/props_regression.py` | Doku veraltet. |
| `docs/` existiert | Kein `docs/`-Ordner im Repo | `README.md` gegen Verzeichnisbaum | README veraltet. |
| Asset-Manifest: 2.433 Dateien, 41,4 MiB | 66 getrackte Dateien unter `assets/`, 7,0 MB | `ASSET_MANIFEST.md` gegen `git ls-files assets/` und `du` | Manifest beschreibt vermutlich ein externes ZIP. Als Aussage über das Repo falsch. |
| `data/` erst später anlegen | `data/` ist vorhanden und wird geladen | `README.md`, `data/index.json` | README veraltet. |

**Regel für die Korrektur:** Diese Zahlen werden erst geändert, wenn Phase 0 abgeschlossen ist und die Angaben gegen Code und Tests geprüft sind. Bis dahin bleiben die Widersprüche hier dokumentiert.

### 0.4 Referenzprüfung der Daten

Geprüft mit einem Node-Skript gegen `data/world.json`, `data/quests.json`, `data/skills.json`, `data/dialogs.json`, `data/items.json`, `data/shops.json`:

| Prüfung | Ergebnis |
|---|---|
| Questgeber existiert als NPC | 0 Fehler bei 82 Quests |
| Quest-Voraussetzung `req.done` existiert | 0 Fehler |
| Quest-Zielpunkt `obj.spot` existiert | 0 Fehler |
| Quest-Zielitem / Belohnungsitem existiert | 0 Fehler |
| Skill-Voraussetzung existiert | 0 Fehler bei 83 Knoten + 10 Spezial |
| Dialog verweist auf existierende Quest / NPC | 0 Fehler bei 252 Szenen |
| Items ohne Referenz in Quests oder Shops | 17 von 47 |
| NPCs ohne Questgeber-Rolle | 27 von 64 |

Die 17 Items sind **kein Fehlerbeweis**. Startwaffe, Crafting, Drops, Truhen, Siegel und Aufwertungen können sie vergeben. Die 27 NPCs sind überwiegend Händler, Schmiede, Trainer und Bewohner. Beides gehört in die Prüfliste aus 0.6, nicht in die Fehlerliste.

### 0.5 Testabdeckung

Die CI (`.github/workflows/regression.yml`) startet 30 Python-Läufe, darunter:

| Test | Deckt ab | In CI |
|---|---|---|
| `regression.py` 1–8 | Speichern, Inventar, Quests, Skilltree, Karte, Schreine, Migration, Shops, Balance, Exploits, Boss, Portal, Endgame, Questdaten, 3D | ja |
| `engine_contract.py`, `engine_layers.py` | Engine-Lebenszyklus, Fassaden, Pausen | ja |
| `style_switch.py`, `context_loss.py` | 3D aus/an, WebGL-Verlust | ja |
| `device_metrics.py` | Messmodus, JSON-Export | ja |
| `world099_regression.py` | 3D-Welt, Kollision, NPCs, Karte, Innenraum | ja |
| `house_entry_regression.py`, `cave_entry_regression.py` | Türen, Höhle | ja |
| `room_tiles_regression.py` | Innenräume, Möbel | ja |
| `dialog_regression.py`, `shop_ui_regression.py` | Dialog, Shop, Pause | ja |
| `chop_regression.py`, `pickup_regression.py` | Holzfällen, Aufsammeln | ja |
| `decor_regression.py`, `props_regression.py` | Deko, Truhen, Lagerfeuer, Höhleneingang | ja |
| `visual_assets_smoke.py`, `sprite_assets_smoke.py` | Atlanten, Sprites, Offline-Liste | ja |
| `skilltree_phase24.py` | 83 Knoten, Zweige, Kosten | ja, statisch |
| `exploit_regression.py` | Dupes, negative Werte | ja |
| `presentation_phase29.py` | Präsentationsrunde | ja |
| `ui_screens.py` | Screenshots 852×393, iOS-Zoom, Überlauf, Höhle, Truhe | **nein** |

**Wichtigste Testlücke:** `tests/ui_screens.py` ist vorhanden, aber nicht in der CI. Damit gibt es keinen automatischen Nachweis für Menüs, Safe-Area und Querformat nach UI-Änderungen.

### 0.6 Nicht verifiziert (Prüfliste für Phase 0)

Diese Punkte brauchen Browser, Gerät oder Sichtprüfung. Sie sind **keine** bestätigten Fehler.

1. Questmarker verdeckt Truhen, Türen, NPCs oder Interaktionspunkte.
2. Questmarker am Bildschirmrand bei Zielen außerhalb des Sichtfelds.
3. Jedes der 47 Items hat mindestens einen Weg in das Inventar und einen sinnvollen Zweck.
4. Jeder der 83 Skill-Knoten wirkt genau einmal; keine doppelten Boni.
5. DE/EN-Vollständigkeit aller 252 Dialoge und aller UI-Texte.
6. Alle 32 Regionen haben eine eigene Note, nicht nur einen Farbfilter.
7. Regionen ohne Questgeber (laut `PROJECT_STATUS.md` bekamen in 0.99.7 nur 12 Regionen je zwei Quests).
8. Musikwechsel und Lautstärke auf iOS nach Entsperren.
9. Offline-Vorladen aller Laufzeitdateien nach dem ersten Laden.
10. Speichern/Laden nach jedem neuen Inhalt (neue Flags, neue Items).
11. Trefferfeedback und Animationsübergänge im 3D-Kampf.
12. Leere oder wiederholte Gegner- und NPC-Platzierungen in der Welt.

### 0.7 Technische Grenzen (bestätigt)

- **GLB ohne Skelett:** `3d/js/glb3d.js` liest Positionen, Normalen, UVs, Farben, Indizes, Knoten, PBR, Texturen. Animation und Skin werden nicht gelesen. `3d/assets/models/README.md` nennt das ausdrücklich.
- **Nur ein eigenes Modell:** `3d/assets/models/models.json` enthält ausschließlich `torii`. Alle anderen Modelle sind prozedural.
- **Max. 40 Klone je GLB-Sorte:** dokumentierte Grenze in `3d/assets/models/README.md`.
- **Collider:** Mesh-Collider sind 2,5D; über 2.000 Dreiecke wird die AABB genutzt. Gedrehte Box-Collider folgen der Drehung im GLB nicht.
- **Innenraum:** ein Raum je Gebäude, keine Unterteilung.
- **NPC-Navigation:** Wegpunkte statt freiem Pathfinding.
- **Arena:** Simulation in der Hauptuhr (`js/main.js:348` → `Combat.update` → `Arena.update`); nur die 3D-Ansicht (`3d/js/scene.js:353`) hat eine eigene `requestAnimationFrame`-Schleife.
- **ECS:** nur Ablage (`create/add/get/query/system`), keine Spielobjekte migriert.
- **Werkstatt:** kein Autosave der Szene; FBX ohne Testdatei; keine Animation.
- **Dokumentation:** mehrere veraltete Zahlen und Pfade (Abschnitt 0.3).

### 0.8 Fazit Phase 0

Das Spiel ist **deutlich weiter als ein Gerüst**. Welt, Quests, Kampf, Inventar, Skills, Schreine, Dorf, Speichern und Tests sind vorhanden. Die größten Lücken für ein "vollständiges" Spiel sind:

1. **Charaktere und Animationen** – alle Figuren sind prozedurale Platzhalter.
2. **3D-Modellbibliothek** – fast keine eigenen Gebäude- und Requisitenmodelle.
3. **Regionale Tiefe** – 32 Regionen, aber nicht jede mit eigener Aufgabe und eigener Handschrift.
4. **Nachweise auf Gerät und in der UI** – `ui_screens.py` nicht in CI, nur ein iPhone getestet.
5. **Dokumentationswahrheit** – mehrere falsche Zahlen und Pfade.

Die Reihenfolge der Roadmap folgt dem größten sichtbaren Fortschritt, nicht der technisch interessantesten Arbeit.

### 0.9 Reifegrade der Systeme

**Vollständig implementiert und getestet**

2D-Welt mit Chunks und Wegen; Spielerbewegung, Sprint, Ausdauer, Springen, Klettern; Weltkampf; Inventar, Ausrüstung, Haltbarkeit; 47 Items; Crafting, Schmied, Händler; Quests; Dialoge; Karma; Yin/Yang; Schreine; Siegel, Prüfungen, Portal, Oni; Speichern und Laden v1–v3; Dorf und Bauprojekte; Türen, Höhlen, Innenräume; Karte und Tagebuch; Audio-Logik.

**Implementiert, aber unvollständig**

Skilltree (3 Spezialskills gesperrt); NPC-Tagesabläufe (20 von 64); Innenräume (52 Räume, eine Vorlage je Gebäudetyp); Postgame (3 Rematches, keine neue Region); UI-Prüfung (Test vorhanden, nicht in der CI); Audio auf iOS (nicht auf Gerät geprüft); Offline-Vorladen (nicht neu geprüft).

**Vorhanden, aber nicht richtig integriert**

Engine-Fassaden `InputMap`, `AudioBus`, `Animation`, `ECS` (geladen, ohne Aufrufer); Rückfall-Duell in `js/combat.js` (kein Test); Region 7 „Bandit Camp“ ohne Lager; fünf Modellsorten ohne Platzierung; Bambus als Baumart nicht ausgewählt.

**Nur Platzhalter oder Gerüst**

Alle Figuren (Spieler, NPCs, Gegner, Bosse) als prozedurale Primitive; alle Gebäude und Requisiten prozedural; keine Animation, kein Rig; Editor ohne Animation und ohne Szenen-Autosave; ECS ohne Spielobjekte.

**Nicht vorhanden**

Skelettierte Charaktermodelle und Clips; Epilog oder Abspann; wiederholbare oder tägliche Quests; Innenräume mit Flur oder zweitem Raum; freies NPC-Pathfinding; LOD für Figuren und GLB-Requisiten; Texturen für Gebäude.

**Fehlerhaft oder veraltet**

`boss_oni` erscheint in der Welt als Wächter (`3d/js/models.js:1208` prüft `/warden|boss/i` vor `/oni/i`); drei Spezialskills ohne Quest; `PROJECT_STATUS.md` (61 Items, 108 Skills, 196 Dialoge) und `ASSET_MANIFEST.md` (2.433 Dateien) passen nicht zum Repo; `README.md` nennt ein fehlendes `docs/`.

---

## Legende

**Priorität**

- **P0:** Release-blockierend oder Datenverlust-Risiko.
- **P1:** Größter Fortschritt zum vollständigen Spiel.
- **P2:** Wichtig für Qualität, aber nach P1.
- **P3:** Optional oder später.

**Klasse**

- **Jetzt notwendig**
- **Als Nächstes sinnvoll**
- **Später sinnvoll**
- **Optional**
- **Nicht empfehlenswert**

**Aufwand** (eine Person, KI-unterstützt): **S** ≤ 1 Tag, **M** 2–5 Tage, **L** 1–3 Wochen, **XL** > 3 Wochen.

**Risiko:** niedrig / mittel / hoch.

---

## Die 10 Arbeitsbereiche

Die Auftragsliste und die Arbeitspakete darunter. Die Paket-IDs bleiben stabil, auch wenn ein Paket in einen anderen Bereich zählt.

| # | Arbeitsbereich | Pakete | Stand am 12.12.2026 |
|---|---|---|---|
| 1 | Spielsysteme vervollständigen | P1-03 bis P1-10, P1-13, P1-14 | Kern steht; 3 Spezialskills gesperrt |
| 2 | Welt und Regionen ausarbeiten | P2-01 bis P2-09 | 32 Regionen, sehr ungleiche Dichte |
| 3 | Quests, NPCs und Dialoge | P1-01, P1-02, P1-07, P1-11, P1-12, P2-04, P2-06 | 85 Quests gültig; 44 NPCs statisch |
| 4 | 3D-Modellbibliothek erweitern | P3-01 bis P3-08 | 50 prozedurale Sorten, 1 GLB |
| 5 | Animationspipeline entwickeln | P4-01 bis P4-09 | keine Animation, kein Rig |
| 6 | Gebäude und Innenräume erweitern | P3-02 bis P3-05, P6-03 | 52 Räume, 5 Vorlagen |
| 7 | UI, Audio und Präsentation | P5-01 bis P5-03, P5-06, P5-07 | UI-Test nicht in der CI |
| 8 | Balancing und Spieltests | P1-10, P5-04, P5-05, P7-02 | Balance offen, ein Gerät getestet |
| 9 | Engine und Performance | P6-01 bis P6-09 | Fassaden stehen, wenig genutzt |
| 10 | Release-Vorbereitung | P7-01 bis P7-05 | Checkliste fehlt |

---

## Phase 1 – Spielsysteme vervollständigen

### P1-01 – Hauptquest und Questketten Ende-zu-Ende schließen

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** 82 Quests, alle Referenzen gültig. `PROJECT_STATUS.md` nennt eine Hauptquest "mit offenem Ende". Das ist Absicht oder Lücke – die Entscheidung fehlt.
- **Änderung:** Gewünschtes Ende festlegen; jede Hauptquest-Stufe von Start bis Oni/Portal prüfen; Abschlusszustand und Epilog definieren; keinen Queststatus ohne Ausgang lassen.
- **Pfade:** `data/quests.json`, `data/dialogs.json`, `js/quests.js`, `js/seals.js`, `js/trials.js`, `js/arena3d.js`.
- **Abhängigkeiten:** P1-06 (Endgame), P1-11 (Dialoge).
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Ein neuer Spielstand erreicht die Hauptquest von der ersten Szene bis zum Endboss ohne toten Zustand. Jede Hauptquest hat `avail → active → done`. Speichern/Laden an jeder Stufe funktioniert.
- **Tests:** `tests/regression.py` 1/6/7, neuer `tests/quest_state.py` (Erreichbarkeit aller Hauptquests).

### P1-02 – Questmarker und Minikarte eindeutig machen

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** Marker in `js/ui.js` und `3d/js/world3d.js`. Ob sie Gegenstände, Türen oder NPCs verdecken, ist nicht geprüft. Es gibt keine Kantenanzeige für Ziele außerhalb des Bildes.
- **Änderung:** Marker mit Priorität und Mindestabstand; Ausblenden oder Transparenz vor Geometrie; Randpfeil für Off-Screen-Ziele; gleiche Logik in 2D, Lite und 3D.
- **Pfade:** `js/ui.js`, `js/quests.js`, `3d/js/world3d.js`, `css/main.css`.
- **Abhängigkeiten:** keine.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Bei 20 geprüften Quests verdeckt kein Marker eine Truhe, eine Tür oder einen Questgeber. Jedes Off-Screen-Ziel zeigt einen Randpfeil. In 2D und 3D zeigt der Marker dieselbe Position.
- **Tests:** `tests/ui_screens.py` erweitern, neuer Marker-Screenshot-Test; `world099_regression`.

### P1-03 – Item- und Wirtschaftsaudit

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** 47 Items, 8 Rezepte, 3 Aufwertungsstufen. 17 Items werden von Quests und Shops nicht referenziert; ihre Herkunft ist unklar. Preise und Fundorte sind teils Platzhalter.
- **Änderung:** Matrix je Item: Quelle (Start, Truhe, Drop, Shop, Rezept, Quest, Siegel) und Senke (Ausrüstung, Verbrauch, Verkauf, Aufwertung). Jedes Item bekommt mindestens einen Weg. Keine unendliche Geldquelle.
- **Pfade:** `data/items.json`, `data/shops.json`, `data/world.json`, `js/shops.js`, `js/inventory.js`.
- **Abhängigkeiten:** P1-10 (Balance).
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Kein Item ohne Quelle. Kein Rezept mit fehlender Ressource. Kein Kauf-Verkauf-Gewinn. Jedes Item hat Icon, DE/EN-Name und Beschreibung.
- **Tests:** `tools/validate_data.py` erweitern, `tests/exploit_regression.py`, `tests/regression.py` Teil 4.

### P1-04 – Skillwirkungen automatisch prüfen

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** 83 Knoten, 10 Spezial, 4 Geheim, 2 Schriftrollen. Der Statiktest prüft IDs, Zweige und Kosten. Ob jeder `fx`-Wert im Kampf ankommt, prüft kein Test.
- **Änderung:** Tabelle `fx` → verbrauchende Stelle; fehlende und doppelt angewendete Werte finden; passive Ränge dürfen nicht doppelt stapeln; aktive Techniken brauchen korrekte Ausdauerkosten.
- **Pfade:** `data/skills.json`, `data/combat.json`, `js/skills.js`, `js/combat.js`, `js/worldcombat.js`, `js/arena3d.js`.
- **Abhängigkeiten:** P1-05.
- **Aufwand:** L · **Risiko:** mittel
- **Akzeptanz:** Jeder `fx`-Schlüssel wird genau einmal gelesen. Kein Knoten ohne Wirkung. Kein Knoten wirkt doppelt. Ein Test meldet neue, unbekannte `fx`-Schlüssel.
- **Tests:** neuer `tests/skill_effects.py`; `tests/regression.py` Teil 4.

### P1-05 – Drei Kampfsysteme: Daten vereinheitlichen, Systeme nicht zusammenwerfen

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** Drei bewusst getrennte Umsetzungen:
  1. `js/worldcombat.js` – normale Gegner in der Welt.
  2. `js/combat.js` – Arena-Duell (Bosse, Schrein-Duell), Pseudoperspektive.
  3. `js/arena3d.js` – freie Boss-Arena mit eigener Schleife.
  Laut Code sind die Unterschiede Absicht. Ein Zusammenlegen wäre ein Umbau ohne Nutzennachweis.
- **Änderung:** Gemeinsame Tuning-Tabelle für Trefferfenster, Reichweite, Block, Parade, Ausweichen und Gegnerwerte. Abweichungen je Modus dokumentieren. Kein Verhaltensumbau.
- **Pfade:** `data/combat.json`, `js/combat.js`, `js/worldcombat.js`, `js/arena3d.js`.
- **Abhängigkeiten:** P1-04.
- **Aufwand:** M · **Risiko:** hoch (Kampfgefühl)
- **Akzeptanz:** Gleiche Gegner haben in Welt und Arena dieselben Grundwerte, außer an dokumentierten Stellen. Kein Duell ist durch die Vereinheitlichung leichter oder schwerer, ohne dass es beabsichtigt ist.
- **Tests:** `tests/regression.py` Teil 6, `tests/presentation_phase29.py`, Vergleichslauf alter/neuer Werte.

### P1-06 – Endgame: Siegel, Portal, Oni, Postgame

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** Fünf Siegel, Altar, Portal, Oni und drei Postgame-Prüfungen sind implementiert. Sperr-Reihenfolge, Belohnungen und Softlock-Schutz sind nicht durchgängig getestet.
- **Änderung:** Klare Kette: 5 Siegel → Altar → Portal → Oni → Postgame. Jede Stufe hat Anforderung, Anzeige, Belohnung und Speicherflag. Kein Zustand, der ohne Siegel weitergeht oder dauerhaft blockiert.
- **Pfade:** `js/seals.js`, `js/shrines.js`, `js/trials.js`, `js/arena3d.js`, `data/world.json`, `data/quests.json`.
- **Abhängigkeiten:** P1-01.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Testspielstand mit 0–5 Siegeln: Portal öffnet nur bei 5. Oni ist nur nach Portal erreichbar. Postgame-Prüfungen sind nach dem Oni freigeschaltet. Kein Flag geht beim Laden verloren.
- **Tests:** `tests/regression.py` Teil 6 + neuer Endgame-Zustandstest.

### P1-07 – NPC-Tagesabläufe und Wohnsitze absichern

- **Priorität:** P1 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** 64 NPCs, 17 Wohnsitze, Wegpunkt-Navigation. `world099_regression` prüft 39 freie Startplätze und 17/17 NPCs im Haus bei Nacht.
- **Änderung:** Jeder NPC braucht Wohnsitz oder festen Nachtplatz, freien Weg und Rückweg. Händler/Schmied müssen zur richtigen Zeit erreichbar sein.
- **Pfade:** `js/shops.js`, `js/village.js`, `js/world.js`, `data/world.json`.
- **Abhängigkeiten:** P2-06.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** 64/64 NPCs haben einen gültigen Tagesplatz. Kein NPC steht in Wand, Wasser oder einem anderen NPC. Nach 3 Tageswechseln steht jeder NPC wieder an seinem Startplatz.
- **Tests:** `tests/world099_regression.py` erweitern.

### P1-08 – Speicherstände für neue Inhalte absichern

- **Priorität:** P0 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** Format v3, Prüfsumme, Backup, 4 Wiederherstellungspunkte, Zukunftsslot für neuere Versionen. Bestehende Migration v1→v2→v3 ist getestet.
- **Änderung:** Jede neue Phase, die Speicherfelder ergänzt, bekommt eine Migration und einen Test mit echtem altem Stand. Kein Feld löschen. Keine Bedeutung still ändern.
- **Pfade:** `js/progress.js`, `js/store.js`, `tests/regression.py` Teil 3.
- **Abhängigkeiten:** jede Phase mit neuen Flags.
- **Aufwand:** S pro Änderung · **Risiko:** hoch bei Fehler
- **Akzeptanz:** Ein v1-, v2- und v3-Stand lädt ohne Datenverlust. Beschädigter Hauptstand fällt auf Backup zurück. Ein neuerer Stand wird nicht überschrieben.
- **Tests:** `tests/regression.py` Teil 3 + je Phase ein Migrationsfall.

### P1-09 – Tutorial und erste Schritte auf Gerät prüfen

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** Erste-Schritte-Karte mit Ältester, Holz und Schrein ist implementiert. Laut `PROJECT_STATUS.md` wurde das DOM nicht geprüft.
- **Änderung:** Ablauf auf 852×393 und 393×852 prüfen; Karte überspringbar; kein Overlap mit Joystick, Menü und HUD; Zieltext klar.
- **Pfade:** `js/ui.js`, `js/quests.js`, `js/lang-de.js`, `css/main.css`.
- **Abhängigkeiten:** P5-02.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Neue Spieler erreichen in unter 10 Minuten den ersten Schrein, ohne die Karte zu verlassen. Kein Element überlappt.
- **Tests:** `tests/ui_screens.py`.

### P1-10 – Wirtschaft und Fortschrittskurve 1–50

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** `data/balance.json` mit Lite-Cap 50, XP-Faktor 36, Tier-Multiplikatoren, Preis- und Aufwertungsgrenzen. Balancing ist laut Status offen.
- **Änderung:** Einnahmen/Ausgaben je Stufe; Aufwertungskosten; Essence-Bedarf; keine Wand, kein Grind-Loch; keine Geldquelle ohne Zeitkosten.
- **Pfade:** `data/balance.json`, `data/shops.json`, `data/quests.json`, `js/progress.js`, `js/skills.js`.
- **Abhängigkeiten:** P1-03, P1-04.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Simulation Stufe 1–50: Ausrüstung und 20 Skillpunkte erreichbar, ohne 3 Stunden zu farmen. Kein Item ist nach 30 Minuten nutzlos.
- **Tests:** neuer Balance-Simulationslauf; `tests/exploit_regression.py`.

### P1-11 – Dialogabdeckung und Übersetzungen prüfen

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** 252 Szenen mit DE/EN, Karma- und Beziehungswirkung. Vollständigkeit ist nicht automatisch geprüft.
- **Änderung:** Prüfskript: jede Quest hat Annahme- und Abschlusstext; jede Szene hat DE und EN; keine leeren Sprecher; keine Platzhalter.
- **Pfade:** `data/dialogs.json`, `js/dialog.js`, `js/lang-de.js`, `js/region-questfill.js`.
- **Abhängigkeiten:** P1-01.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** 0 fehlende Texte, 0 leere Antworten, jede der 82 Quests hat `:accept` und `:done`.
- **Tests:** neuer `tests/dialog_coverage.py`; `dialog_regression`.

### P1-12 – Questbelohnungen und wiederholbare Aufgaben

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Belohnungen in `data/quests.json`; wiederholbare Gegnerpunkte in `world.json`. Ob jede Quest eine sinnvolle Belohnung hat, ist nicht geprüft.
- **Änderung:** Belohnung je Tier und Aufwand; keine Quest ohne Belohnung; Wiederholbarkeit klar kennzeichnen.
- **Pfade:** `data/quests.json`, `js/quests.js`, `data/balance.json`.
- **Abhängigkeiten:** P1-10.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Jede Quest hat mindestens eine Belohnung. Wiederholbare Aufgaben sind als solche sichtbar und missbrauchen keine Einmal-Flags.
- **Tests:** `tests/regression.py` Teil 7.

### P1-13 – Drei Spezialskills freischalten

- **Priorität:** P0 · **Klasse:** Jetzt notwendig
- **Erledigt (0.99.17):** Drei Quests in `data/quests.json`: `sm_will` (n_master, nach `main_final`, Stufe 35, besiegt `e_temple2`), `sw_escape` (n_campscout, nach `camp1`, Stufe 30, besiegt `e_east3`), `km_enlightenment` (n_spiritguide, nach `spirit1`, Stufe 40, erweckt Schrein `gaptemple`). `Q.complete` ruft `SW.Skills.markSpecialQuest` nur beim einmaligen Abschluss. Die Skillanzeige nennt die Quest beim Namen (`req_special_quest`). EN/DE-Texte vorhanden.
- **Offen:** Die Spezialeffekte selbst sind weiter Platzhalter; `js/menus.js` sagt das im Detail. Das war nicht Teil von P1-13.
- **Pfade:** `data/skills.json`, `data/quests.json`, `js/skills.js`, `js/quests.js`, `js/config.js`, `js/lang-de.js`, `tools/validate_data.py`.
- **Abhängigkeiten:** P1-11.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Erfüllt für die Freischaltung: 3/3 Quests, Freischaltung und Speichern/Laden getestet, keine Doppelbelohnung.
- **Tests:** `tests/special_skills_regression.py`, `tests/special_skills_runtime.js` (beide in der CI); `tools/validate_data.py` prüft jedes `quest`-Feld.

### P1-14 – Bosskörper im Weltkampf korrigieren

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Erledigt (0.99.17):** `SW.Models.figureKind` ist die eine Zuordnung; Oni steht vor Wächter/Boss. `3d/js/world3d.js:enemyKey` nutzt sie statt einer zweiten Regex-Kette. `M.figure` und `M.colorOf` prüfen Oni zuerst. `boss_oni` erhält in Welt und Arena den Oni, `boss_warden` bleibt der Wächter.
- **Offen (bewusst unverändert):** `boss_monk` und `boss_mist` bekommen in der Welt weiter den Wächterkörper, in der Arena Mönch/Schatten. Eine volle Typentabelle ist ein eigener Schritt.
- **Pfade:** `3d/js/models.js`, `3d/js/world3d.js`, `js/arena3d.js`.
- **Abhängigkeiten:** keine.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Für Oni und Wächter erfüllt: Welt und Arena zeigen denselben Körper. Der Test deckt die Boss- und Gegner-IDs ab.
- **Tests:** `tests/enemy_model_map.js` (CI); `tests/regression.py` Teil 6.

---

## Phase 2 – Welt und Inhalte vervollständigen

### P2-01 – Regionsmatrix: 32 Regionen mit eigener Identität

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** 32 Regionen, 15 Layout-Dateien, Regionston und Deko. In 0.99.7 bekamen nur 12 Regionen je einen Questgeber mit zwei Quests.
- **Änderung:** Eine Tabelle je Region: Architektur, Vegetation, Gegner, Ressourcen, Musik, Wetter, 3 Sehenswürdigkeiten, 1 Aufgabe. Fehlende Zellen werden zur Arbeitsliste.
- **Pfade:** `js/layout-*.js`, `js/region-*.js`, `js/decor.js`, `js/towers.js`, `data/world.json`, `js/region-questfill.js`.
- **Abhängigkeiten:** keine.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Keine Region unterscheidet sich nur durch Bodenfarbe. Jede Region hat mindestens drei eigene Orte und eine eigene Aufgabe oder einen klaren Grund, warum nicht.
- **Tests:** Sichtprüfung + Matrixdokument; `world099_regression`.

### P2-02 – Leere Gebiete füllen

- **Priorität:** P1 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** 257 Gegnerpunkte, 78 Truhen, 39 Schreine auf 8000×5200. Die Verteilung ist nicht bewertet.
- **Änderung:** Pro Region Dichte prüfen: mindestens ein Lager, eine Truhe, eine Begegnung, ein Sammelpunkt je Bildschirmweg. Keine Reihen von gleichen Lagern.
- **Pfade:** `data/world.json`, `js/world.js`, `js/decor.js`, `js/layout-*.js`.
- **Abhängigkeiten:** P2-01.
- **Aufwand:** L · **Risiko:** niedrig
- **Akzeptanz:** Kein 30-Sekunden-Weg ohne Inhalt. Keine zwei gleichen Lager in Sichtweite. Jede Truhe ist erreichbar.
- **Tests:** Dichte-Report aus `data/world.json`; Sichtprüfung.

### P2-03 – Einzigartige Orte statt Wiederholung

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** Gebäude und Props kommen meist aus prozeduralen Modellen. Ruinen, Banditenlager und Schreine wiederholen Muster.
- **Änderung:** Je Region ein Hauptort mit eigener Silhouette: Festung, Pagode, Höhle, Hafen, Tempelhof. Wiederholte Modelle nur als Hintergrund.
- **Pfade:** `3d/js/models.js`, `3d/js/world3d.js`, `data/world.json`.
- **Abhängigkeiten:** Phase 3.
- **Aufwand:** L · **Risiko:** mittel
- **Akzeptanz:** Jede Region hat einen Ort, den man auf einer Silhouette erkennt.
- **Tests:** Sichtprüfung, Modell-Registry.

### P2-04 – Regionale Questketten ausbauen

- **Priorität:** P1 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** `js/region-questfill.js` ergänzt 12 Regionen um je zwei Quests. Die übrigen Regionen haben keine eigene Kette.
- **Änderung:** Für jede Region ohne Kette eine kurze 2–3-stufige Aufgabe mit eigenem NPC, Ort und Belohnung. Keine neuen Systeme.
- **Pfade:** `js/region-questfill.js`, `data/quests.json`, `data/dialogs.json`, `data/world.json`.
- **Abhängigkeiten:** P2-01, P1-11.
- **Aufwand:** L · **Risiko:** niedrig
- **Akzeptanz:** Jede Region hat mindestens eine Aufgabe mit lokalem Bezug. Alle Referenzen bleiben gültig.
- **Tests:** `tests/regression.py` Teil 7, Referenzskript, Dialogabdeckung.

### P2-05 – Wege, Übergänge und Wegführung

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** 26 Wege aus Vektorlinien, 3 Flüsse, Übergänge in alle Richtungen, Kachelmaske 4-fach zusammenhängend. Weglesbarkeit wurde headless geprüft.
- **Änderung:** Hauptwege klarer als Nebenwege; Übergänge an Regionsgrenzen sichtbar; keine Sackgassen ohne Ziel.
- **Pfade:** `js/world.js`, `js/layout-*.js`, `js/render.js`, `assets/images/world/world-region-transitions.svg`.
- **Abhängigkeiten:** P2-02.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Vom Dorf zu jedem Schrein führt ein durchgehender Weg. Kein Übergang wirkt wie eine Wand.
- **Tests:** Wegzusammenhang im Node-Harness; `world099_regression`.

### P2-06 – NPC-Verteilung und lokale Rollen

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** 64 NPCs, 27 ohne Questgeber-Rolle. Rollen sind Händler, Schmied, Trainer, Bewohner.
- **Änderung:** Jede Region mit Siedlung braucht mindestens einen Händler und einen Bewohner mit lokaler Information; keine NPCs ohne Platz.
- **Pfade:** `data/world.json`, `js/shops.js`, `js/village.js`, `data/dialogs.json`.
- **Abhängigkeiten:** P2-01, P1-07.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Kein NPC steht funktionslos in der Landschaft. Jede Siedlung hat Ansprechpartner.
- **Tests:** `world099_regression`, Spawn-Audit.

### P2-07 – Musik, Wetter und Atmosphäre je Region

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** 32 Stimmungen, Wechsel am Taktende mit Lautstärke-Dip; Tag/Nacht und Wetter vorhanden. Klang wurde nicht gehört.
- **Änderung:** Regionsmatrix mit Stimmung, Wetterhäufigkeit und Tageszeit; kein harter Stilbruch an Grenzen.
- **Pfade:** `js/audio.js`, `js/weather.js`, `js/daynight.js`, `js/render.js`.
- **Abhängigkeiten:** P2-01.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Jede Region hat eine eindeutige Stimmung. Kein Wechsel mitten im Satz. Keine stumme Region.
- **Tests:** Node-Harness für Stimmungszuordnung; Hörtest.

### P2-08 – Truhen, Verstecke und Sammelobjekte

- **Priorität:** P3 · **Klasse:** Optional
- **Ist-Stand:** 78 Truhen mit 5 Seltenheiten und offenen/geschlossenen Sprites.
- **Änderung:** Verstecke an besonderen Orten statt Zufallsverteilung; keine Truhe in Geometrie; Belohnung passt zur Region.
- **Pfade:** `data/world.json`, `js/inventory.js`, `js/decor.js`.
- **Abhängigkeiten:** P2-02.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Jede Truhe ist erreichbar und sichtbar, ohne Marker zu verdecken.
- **Tests:** `pickup_regression`, `props_regression`, Sichtprüfung.

### P2-09 – Regionslücken schließen (Lager, Schreine, Wahrzeichen)

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand (aus Daten gezählt):** Region 7 heißt „Bandit Camp“, enthält aber kein Lager; das Lager liegt in Western Woods (`js/world.js:452-456`, `CAMP=[600,1500]`). Vier Regionen (28–31 Petalfall, Tidefall, Saltwind, Emberfall) haben kein POI und kein Gebäude. Fünf Regionen (20–24 Dragonwall, Spirit Valley, Frostwall, Cloudsteppe, Jade Highlands) haben keinen Schrein. 20 von 32 Regionen haben keinen Innenraum.
- **Änderung:** Pro Region mindestens ein Wahrzeichen, ein Schrein oder ein dokumentierter Ersatz und ein Anlaufpunkt. Region 7 umbenennen oder mit einem echten Lager füllen. Zahlen in `data/world.json` nachziehen.
- **Pfade:** `data/world.json`, `js/world.js`, `js/regions-content.js`, `js/layout-*.js`, `3d/js/world3d.js`.
- **Abhängigkeiten:** P2-01, P2-03.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Keine Region ohne Wahrzeichen. Name und Inhalt von Region 7 passen zusammen. Jede Region hat einen Schrein oder einen dokumentierten Grund dagegen.
- **Tests:** Regionsmatrix-Skript, `world099_regression`, Sichtprüfung.

---

## Phase 3 – 3D-Modellbibliothek

### P3-01 – Verbindliche Modellstandards

- **Erledigt (0.99.17):** `3d/assets/models/STANDARDS.md` – Einheiten, Raster, Ursprung, +Z, Benennung, Collider, Budgets, Bauteilkatalog, Bauplan `house_a_kit`, Variantenregeln, Prüfplan.
- **Priorität:** P0 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** Es gibt Regeln in `3d/assets/models/README.md` (GLB, kein Skelett, unter 2.000 Dreiecke, Fuß auf y=0), aber keine vollständige Norm für Maßstab, Blickrichtung, Benennung, Collider und LOD.
- **Änderung:** Neues Dokument `3d/assets/models/STANDARDS.md` mit:
  - Einheit: 1 Einheit = 1 m im Editor; das Spiel skaliert über `height`.
  - Ursprung: Fußmitte auf y=0, Pivot in der Mitte der Grundfläche.
  - Blickrichtung: +Z; Godot/Three-Konventionen nicht mischen.
  - Benennung: `<sorte>_<bauteil>_<variante>`, Meshes ohne Umlaute.
  - Material: PBR-Grundfarbe, eine Textur 512–1024 px, keine externen Dateien.
  - Budget: Requisite < 2.000, Gebäude 2.000–15.000, Charakter 3.000–8.000, Boss 10.000–20.000 Dreiecke.
  - Collider: `COL_box_*` / `COL_mesh_*`, `walkable`, `blocks`, Türen als Durchgang ohne Collider.
  - GLB-Größe: Requisite < 500 KB, Gebäude < 2 MB, Charakter < 3 MB.
  - LOD: L0 100 %, L1 ~55 %, L2 ~25 %, gleiche Silhouette.
- **Pfade:** `3d/assets/models/STANDARDS.md` (neu), `3d/assets/models/README.md`, `editor/README.md`.
- **Abhängigkeiten:** keine.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Jedes neue Modell erfüllt die Norm und besteht den 8-Punke-Reimport.
- **Tests:** Erweiterung der Exportprüfung um Normfelder; `tools/verify_glb0998.py`.

### P3-02 – Gebäude, Welle 1 (Wohnen und Handwerk)

- **Priorität:** P1 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** `models.json` enthält nur `torii`. Häuser, Hütten, Halle, Schmiede und Markt sind prozedural.
- **Änderung:** Fünf Modelle mit klarer chinesisch/japanischer Dachsprache: Blockhaus, kleines Wohnhaus, großes Wohnhaus, Schmiede, Händlerhaus.
- **Pfade:** `3d/assets/models/*.glb`, `models.json`, `3d/js/models.js`, `3d/js/world3d.js`.
- **Abhängigkeiten:** P3-01.
- **Aufwand:** L · **Risiko:** mittel
- **Akzeptanz:** Jedes Modell steht mit Fuß auf y=0, passt auf den vorhandenen Grundriss, hat Collider und besteht 8/8.
- **Tests:** Reimport 8/8, `world099_regression`, `house_entry_regression`.

### P3-03 – Gebäude, Welle 2 (öffentlich und religiös)

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Tempel, Schrein, Pagode, Wachturm und Lagerhaus prozedural.
- **Änderung:** Fünf Modelle mit regionalen Dach- und Wandvarianten; Schrein mit Torii-Achse und Opferbereich.
- **Pfade:** wie P3-02.
- **Abhängigkeiten:** P3-02.
- **Aufwand:** L · **Risiko:** mittel
- **Akzeptanz:** Silhouette je Region erkennbar; Innenraum weiter begehbar.
- **Tests:** `house_entry_regression`, `room_tiles_regression`.

### P3-04 – Ruinen, Festung, Brücken, Tore, Höhlen

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Ruinen und Lager bestehen aus wiederverwendeten Teilen. Höhle hat einen Innenraum.
- **Änderung:** Je ein Set: verfallene Mauer, zerstörtes Tor, Holzbrücke, Steinbrücke, Festungstor, Höhlenportal. Verwitterte Varianten.
- **Pfade:** `3d/assets/models/`, `3d/js/models.js`, `data/world.json`.
- **Abhängigkeiten:** P3-01.
- **Aufwand:** L · **Risiko:** mittel
- **Akzeptanz:** Jedes Set hat mindestens zwei Zustände (heil/beschädigt) und begehbare Collider.
- **Tests:** `cave_entry_regression`, Reimport.

### P3-05 – Requisiten und Umgebung

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** Laternen, Fässer, Kisten, Brunnen, Zäune, Felsen und Vegetation sind primitiv.
- **Änderung:** Priorität: Truhe (5 Zustände), Steinlaterne, Papierlaterne, Torii-Variante, Marktstand, Brunnen, Zaun, Fels, Lagerfeuer, Sammelobjekt, Möbel-Set (Bett, Tisch, Schrank, Regal, Ofen, Amboss).
- **Pfade:** `3d/assets/models/`, `3d/js/models.js`, `js/decor.js`.
- **Abhängigkeiten:** P3-01.
- **Aufwand:** L · **Risiko:** niedrig
- **Akzeptanz:** Requisiten unter 2.000 Dreiecken, unter 500 KB, Collider nur wo nötig.
- **Tests:** `decor_regression`, `props_regression`, Atlas-Smoke.

### P3-06 – Asset-Registry und Prüfung in der CI

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** `models.json` ist eine kurze Liste. Es gibt keinen CI-Test, der alle registrierten GLBs lädt und prüft.
- **Änderung:** Registry mit `file`, `height`, `scale`, `rotate`, `collider`, `lod`, `region`; CI prüft jede Datei: lesbar, Dreiecke, Materialien, Collider, Größe, Fuß auf y=0.
- **Pfade:** `3d/assets/models/models.json`, `3d/js/assets3d.js`, `3d/js/glb3d.js`, `.github/workflows/regression.yml`, neuer Test.
- **Abhängigkeiten:** P3-01.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Eine fehlerhafte GLB lässt die CI scheitern, nicht das Spiel. Jede registrierte Datei ist geprüft.
- **Tests:** neuer `tests/models_registry.py`.

### P3-07 – Offline- und Größenbudget

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** 7,0 MB Assets im Repo; GLBs werden über `SW.Assets3D` vorgeladen. Ein Gesamtbudget fehlt.
- **Änderung:** Budget für GLB-Gesamtgröße und Vorladeliste; keine Textur über 1024 px; keine unnötigen Varianten.
- **Pfade:** `sw.js`, `3d/js/assets3d.js`, `3d/assets/models/`.
- **Abhängigkeiten:** P3-02 bis P3-05.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Erstes Laden bleibt unter dem vereinbarten Budget; Offline-Start funktioniert ohne Netz.
- **Tests:** Offline-Smoke, `visual_assets_smoke`.

### P3-08 – Tote Modellsorten nutzen oder entfernen

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** `pagoda_tower` (2.128 Dreiecke), `gate_arch` (504), `bridge_wood` (516) und `fence_stone` (132) werden gebaut, aber nirgends platziert. `bamboo` (550) wird nie gewählt, weil `treeKind` Bambus auf `broad` abbildet (`3d/js/world3d.js:668-670`).
- **Änderung:** Entweder platzieren (Pagode als Regionswahrzeichen, Brücke an Flüssen, Tor an Festungen, Steinzaun an Schreinen) oder aus `models.js` entfernen. Bambus als eigene Baumart einhängen.
- **Pfade:** `3d/js/models.js`, `3d/js/world3d.js`, `data/world.json`.
- **Abhängigkeiten:** P3-06.
- **Aufwand:** S–M · **Risiko:** niedrig
- **Akzeptanz:** Jede gebaute Sorte wird mindestens einmal platziert oder ist gelöscht. Kein toter Zweig in `M.kinds()`.
- **Tests:** Registry-Test (jede Sorte hat Platzierungen), `world099_regression`.

---

## Phase 4 – Charaktere und Animationen

### P4-01 – Animations-Pilot: Spieler, NPC, Gegner (erstes Projekt)

- **Stand 0.99.20 (Pilot validiert, Phase 2.1):** Vier geriggte Testfiguren (NPC, Bandit, Oni, Spieler), je 20 Knochen und sechs Clips. `3d/js/rig3d.js` nutzt den vorhandenen GLTFLoader r160 ueber eine ES-Bruecke zum globalen Three; `glb3d.js` bleibt fuer statische Modelle. Geriggte NPCs/Gegner in der Welt, Oni in der Arena, Vorschau in der Werkstatt. Spieler mit Idle/Walk/Run aus dem Tempo, Attack/Hit/Death; NPCs mit Death-Leiche. Behoben: Todesclips, Fussrutschen (Tempo-Kopplung), Bone-Textur-Freigabe, Werkstatt-Nullfehler. Tests: `verify_rig_glb.py`, `rig_runtime.py`, `rig_world.py`, `rig_visual.py`, `rig_game_validation.py`, `workshop_rig_validation.py`; Bericht `3d/VALIDATION_2_1.md`. Offen: 16 Clips, Sprung/Klettern, NPC-Walk, Death-Bodenkontakt, iPhone-Messung.
- **Naechster Schritt:** iPhone-Test nach `docs/IPHONE_ANIMATION_TEST.md`; danach Sichtfreigabe und Merge von PR #53.
- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** Der GLB-Leser `3d/js/glb3d.js` kann kein Skelett und keine Animation. Figuren sind prozedurale Körper. Die Werkstatt kann animierte Modelle weder importieren noch exportieren.
- **Änderung:** Technischen Prototyp bauen, **bevor** hunderte Modelle entstehen:
  1. Ein Spieler-, ein NPC- und ein Gegnermodell mit einem gemeinsamen humanoiden Rig.
  2. 16 Clips: Idle, Walk, Run, Sprint, Jump, Climb, Gather, Chop, Attack, Heavy Attack, Block, Parry, Dodge, Hit, Death, Talk.
  3. Ladeweg: lokaler `GLTFLoader` aus `editor/vendor/addons/loaders/GLTFLoader.js` (Three.js r160, gleiche Version, kein CDN) **oder** Erweiterung von `glb3d.js`. Entscheidung nach Messung, nicht vorher.
  4. `AnimationMixer` mit Zustandsmaschine: Idle ↔ Walk ↔ Run, Angriff/Block/Parry/Dodge als kurze Overlays, Hit/Death unterbrechend.
  5. Fallback: fehlt das Modell oder die Animation, bleibt die prozedurale Figur.
- **Pfade:** `3d/js/glb3d.js`, `3d/js/assets3d.js`, `3d/js/models.js`, `3d/js/world3d.js`, `3d/vendor/`, `editor/vendor/addons/loaders/GLTFLoader.js`, `js/player.js`.
- **Abhängigkeiten:** P3-01.
- **Aufwand:** L · **Risiko:** hoch
- **Akzeptanz (Gate):**
  - 3 Modelle, 16 Clips, 1 Rig laufen in 2D-, Lite- und 3D-Modus.
  - Keine JS-Fehler, kein WebGL-Kontextverlust.
  - Figuren stehen auf dem Boden, keine T-Pose, keine Rutschbewegung bei Walk/Run.
  - Draw-Calls und Dreiecke bleiben im 3D-Budget oder die Qualitätsstufe senkt sichtbar.
  - iPhone 14 Pro: keine neuen Lags im Vergleich zu 0.99.16.
  - 2D-Fallback unverändert.
- **Tests:** neuer `tests/animation_pilot.py`, `world099_regression`, `style_switch`, `device_metrics`.
- **Stop-Regel:** Wenn der Pilot das Budget oder die Bildrate bricht, wird **nicht** produziert. Dann erst LOD/Skinning optimieren oder bei prozeduralen Figuren bleiben.

### P4-02 – Ladeentscheidung: GLTFLoader oder eigener Leser

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** Der Editor nutzt bereits den lokalen GLTFLoader r160; das Spiel nutzt einen eigenen Leser ohne Animation. Zwei Leser sind doppelte Pflege.
- **Entscheidung 0.99.20:** Der eigene Leser bleibt fuer statische Modelle. Fuer geriggte/animierte GLBs nutzt das Spiel denselben GLTFLoader r160, angebunden ueber `3d/js/three-global.js` (Importmap) an die eine globale Three-Instanz. Kein zweites Three, kein CDN.
- **Änderung:** Messvergleich: Ladezeit, Speicher, Funktionsumfang, Fehlerverhalten. Danach **ein** Pfad für animierte Modelle, der andere bleibt Fallback für statische GLBs.
- **Pfade:** `3d/js/glb3d.js`, `3d/vendor/`, `editor/vendor/addons/loaders/GLTFLoader.js`, `sw.js`.
- **Abhängigkeiten:** P4-01.
- **Aufwand:** S · **Risiko:** mittel
- **Akzeptanz:** Ein dokumentierter Entscheid mit Messwerten. Kein doppelter Ladeweg für dieselbe Datei.
- **Tests:** Ladezeit- und Speichermessung im Pilot.

### P4-03 – Charakterstandards und gemeinsames Rig

- **Priorität:** P1 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** Figuren sind primitive Körper mit Backfarbe. Es gibt keine Knochen, keine Namen, keine Kleidungsvarianten.
- **Änderung:** Ein humanoides Basisrig für Menschen (Spieler, NPC, Bandit, Ronin, Samurai, Speerkämpfer, Schatten, Wächter, Mönch), ein schwereres Rig für Oni/Bosse. Modular: Kopf, Haare, Hut, Rüstung, Rock, Waffe. Ein Satz Animationen für alle humanoiden Figuren.
- **Pfade:** `3d/assets/models/`, `3d/js/models.js`, `3d/js/world3d.js`.
- **Abhängigkeiten:** P4-01.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** 10 Figuren teilen ein Rig. Kein Modell braucht eigene Clips für Idle/Walk/Run.
- **Tests:** Rig-Validierung im Registry-Test.

### P4-04 – Spielermodell und Basisclips

- **Priorität:** P1 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** Spieler ist prozedural, Lauf- und Kampfpose aus Primitiven.
- **Änderung:** Spielermodell im Spielstil, 16 Clips, Waffenwechsel sichtbar (Katana/Nodachi/Speer), Rüstungsteile austauschbar.
- **Pfade:** `3d/assets/models/player.glb`, `models.json`, `3d/js/models.js`, `js/player.js`.
- **Abhängigkeiten:** P4-01, P4-03.
- **Aufwand:** L · **Risiko:** mittel
- **Akzeptanz:** Bewegung, Sprint, Sprung, Klettern, Holzfällen, Sammeln und Kampf sind ohne Pose-Fehler sichtbar. 2D bleibt unverändert.
- **Tests:** Animation-Pilot-Test, `chop_regression`, `pickup_regression`.

### P4-05 – NPC-Modellbaukasten

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** 64 NPCs, Rollen über Farbe und Form.
- **Änderung:** Ein Basismodell, Varianten für Ältester, Meister, Händler, Schmied, Priester/Mönch, Bewohner. Gesichter und Kleidung als Materialvarianten, nicht als neue Rigs.
- **Pfade:** `3d/assets/models/npc_*.glb`, `3d/js/models.js`, `data/world.json`.
- **Abhängigkeiten:** P4-03.
- **Aufwand:** L · **Risiko:** niedrig
- **Akzeptanz:** Jede Rolle ist auf 20 m erkennbar. Kein NPC braucht eigenes Rig.
- **Tests:** Sichtprüfung, `world099_regression`.

### P4-06 – Gegnermodelle

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Bandit, Ronin, Samurai, Speerkämpfer, Schatten, Elite, Wächter als prozedurale Körper.
- **Änderung:** Sieben Varianten auf dem humanoiden Rig, klare Waffen und Silhouetten.
- **Pfade:** `3d/assets/models/enemy_*.glb`, `3d/js/models.js`, `js/worldcombat.js`.
- **Abhängigkeiten:** P4-03, P4-04.
- **Aufwand:** L · **Risiko:** mittel
- **Akzeptanz:** Jeder Gegnertyp ist an Waffe und Rüstung erkennbar; Trefferreaktion und Tod laufen mit Clips.
- **Tests:** `tests/regression.py` Teil 6, Animation-Pilot.

### P4-07 – Bosse und Oni

- **Priorität:** P3 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Vier Bosse plus Oni, prozedural.
- **Änderung:** Eigene Modelle mit schwererem Rig, Phasenpose, Wut-/Verletzungsvariante.
- **Pfade:** `3d/assets/models/boss_*.glb`, `js/arena3d.js`, `3d/js/scene.js`.
- **Abhängigkeiten:** P4-06.
- **Aufwand:** L · **Risiko:** mittel
- **Akzeptanz:** Jeder Boss hat eigene Silhouette und mindestens zwei sichtbare Phasenposen.
- **Tests:** `tests/regression.py` Teil 6.

### P4-08 – Werkstatt: Animation importieren und prüfen

- **Priorität:** P3 · **Klasse:** Optional
- **Ist-Stand:** Editor kann GLB/glTF, OBJ, FBX; keine Animation, kein Skelett, kein Autosave.
- **Änderung:** Animation im Import erkennen, Clip-Liste anzeigen, Rig prüfen, Export mit Animation und Reimport-Test.
- **Pfade:** `editor/js/io/`, `editor/js/tools/`, `editor/README.md`.
- **Abhängigkeiten:** P4-01.
- **Aufwand:** XL · **Risiko:** hoch
- **Akzeptanz:** Ein animiertes GLB wird importiert, angezeigt und ohne Verlust exportiert.
- **Tests:** neuer Editor-Test mit einer Animationsdatei.

### P4-09 – Skinning-Performance auf Gerät

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** 3D auf iPhone 14 Pro bei 61 fps, aber 212 Draw-Calls und 333.712 Dreiecke über Budget.
- **Änderung:** Nach dem Pilot messen: Skinning-Kosten, Draw-Calls, Heap. Erst danach Figurenanzahl oder LOD anpassen.
- **Pfade:** `js/engine/performance.js`, `3d/js/lod3d.js`, `3d/js/world3d.js`.
- **Abhängigkeiten:** P4-01.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Mit 10 animierten Figuren bleibt der iPhone-14-Pro-Wert bei 60 fps ohne sichtbares Ruckeln.
- **Tests:** `device_metrics`, `world099_regression`.

---

## Phase 5 – Visueller und spielerischer Feinschliff

### P5-01 – Kampffeedback und Animationen im Takt

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Treffer, Parade, Ausweichen und Partikel vorhanden. Figuren sind ohne Gliedmaßenanimation.
- **Änderung:** Trefferpose, Waffenweg, kurze Trefferpause, Funken und Sound an denselben Zeitpunkt binden.
- **Pfade:** `js/worldcombat.js`, `js/arena3d.js`, `3d/js/particles3d.js`, `js/audio.js`.
- **Abhängigkeiten:** P4-04, P4-06.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Kein Treffer ohne sichtbare und hörbare Rückmeldung. Kein Effekt läuft vor der Waffe.
- **Tests:** `presentation_phase29`, Sichtprüfung.

### P5-02 – UI-, Touch- und Querformat-Audit mit CI

- **Priorität:** P1 · **Klasse:** Jetzt notwendig
- **Ist-Stand:** `tests/ui_screens.py` prüft Screenshots bei 852×393, ist aber nicht in der CI. Safe-Area und Rotation sind implementiert.
- **Änderung:** `ui_screens.py` stabil in die CI aufnehmen; zusätzlich 393×852 und 1600×748; Prüfungen für Überlauf, Zoom, Menü, Dialog, Karte, Inventar, Skilltree.
- **Pfade:** `tests/ui_screens.py`, `.github/workflows/regression.yml`, `css/main.css`.
- **Abhängigkeiten:** keine.
- **Aufwand:** M · **Risiko:** mittel (Screenshot-Flakiness)
- **Akzeptanz:** Der Test läuft in der CI stabil (3 Läufe hintereinander grün). Kein Element liegt außerhalb des sicheren Bereichs.
- **Tests:** `ui_screens.py` selbst; `tests/regression.py` Teil 5.

### P5-03 – Audio auf iOS und Musikwechsel

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** Audiofreigabe über Nutzeraktion, Lautstärke und 32 Stimmungen sind implementiert. Auf iOS nicht auf Gerät geprüft.
- **Änderung:** Freigabe nach erster Berührung, Lautstärke getrennt für Musik/SFX, kein Aussetzer beim Regionswechsel, kein Ton vor der Freigabe.
- **Pfade:** `js/audio.js`, `js/config.js`, `js/ui.js`.
- **Abhängigkeiten:** P2-07.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Auf iPhone startet Musik nach dem ersten Tippen, bleibt beim Regionswechsel hörbar und lässt sich auf 0 regeln.
- **Tests:** Gerätetest + `device_metrics`.

### P5-04 – Balance und Schwierigkeitskurve

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Tier-Multiplikatoren, XP-Faktor, Cap 50. "Balance-Feinschliff" ist offen.
- **Änderung:** Kurve für Level, Ausrüstung, Gegner, Bosse und Postgame; keine Sprünge; kein Gegner, der ohne Blocken unmöglich ist.
- **Pfade:** `data/balance.json`, `data/combat.json`, `js/progress.js`.
- **Abhängigkeiten:** P1-10.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Ein normaler Spieler besiegt den ersten Boss mit Startausrüstung und 3 Tränken. Postgame ist fordernd, nicht unfair.
- **Tests:** Balance-Simulation + Spieltest.

### P5-05 – Tutorial und Führung

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Erste-Schritte-Karte, Meister erklärt Skilltree, Trainerbereich.
- **Änderung:** Kurze, überspringbare Einführung in Bewegung, Kampf, Blocken, Ausdauer, Inventar und Speichern; keine Textwüste.
- **Pfade:** `js/ui.js`, `js/quests.js`, `data/dialogs.json`.
- **Abhängigkeiten:** P1-09.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Neuer Spieler kommt ohne externe Hilfe bis zum ersten Schrein und ersten Boss.
- **Tests:** `ui_screens`, Dialogabdeckung.

### P5-06 – Atmosphäre: Wetter, Licht, Partikel

- **Priorität:** P3 · **Klasse:** Optional
- **Ist-Stand:** Tag/Nacht, Wetter, Partikel, Regionston, Musik vorhanden.
- **Änderung:** Wetter je Region und Jahreszeit, Lichtstimmung an Schreinen, ruhigere Übergänge.
- **Pfade:** `js/weather.js`, `js/daynight.js`, `js/seasons.js`, `3d/js/particles3d.js`.
- **Abhängigkeiten:** P2-07.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Jede Region hat eine wiedererkennbare Licht- und Wetterstimmung.
- **Tests:** Sichtprüfung, Performance-Messung.

### P5-07 – Text- und Übersetzungs-QA

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** DE/EN in Dialogen und UI; Vollständigkeit nicht automatisch geprüft.
- **Änderung:** Prüfskript für fehlende Schlüssel, leere Texte, zu lange Zeilen; UI-Screenshots in beiden Sprachen.
- **Pfade:** `js/lang-de.js`, `data/dialogs.json`, `js/*.js`.
- **Abhängigkeiten:** P1-11.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** 0 fehlende Schlüssel in DE und EN; kein Text abgeschnitten.
- **Tests:** neuer `tests/text_coverage.py`, `ui_screens`.

---

## Phase 6 – Spätere technische Optimierung

### P6-01 – ECS-Migration

- **Priorität:** P3 · **Klasse:** Nicht empfehlenswert (jetzt)
- **Ist-Stand:** `js/engine/ecs.js` ist eine Ablage ohne Spielobjekte.
- **Änderung:** Erst nach Phase 4 und nur für neue Objekte. Keine Migration von Spieler, NPCs und Gegnern ohne messbaren Nutzen.
- **Pfade:** `js/engine/ecs.js`.
- **Abhängigkeiten:** P4 abgeschlossen.
- **Aufwand:** XL · **Risiko:** hoch
- **Akzeptanz:** Neue Objekte laufen über ECS, alte bleiben unverändert; keine Regression.
- **Tests:** `engine_layers`, vollständige Regression.

### P6-02 – Arena-Ansicht in die Hauptuhr

- **Priorität:** P3 · **Klasse:** Optional
- **Ist-Stand:** Die Arena-Simulation läuft bereits in der Hauptuhr (`js/main.js:348` → `Combat.update` → `Arena.update`). Nur die WebGL-Ansicht (`3d/js/scene.js:353`) rendert in einer eigenen `requestAnimationFrame`-Schleife. `ENGINE_ARCHITECTURE.md` nennt zwei Schleifen; für die Simulation stimmt das nicht.
- **Änderung:** Ansicht nur dann an die Hauptschleife hängen, wenn zwei Uhren nachweislich Probleme machen. Sonst lassen.
- **Pfade:** `3d/js/scene.js`, `js/engine/loop.js`, `js/main.js`.
- **Abhängigkeiten:** keine.
- **Aufwand:** S · **Risiko:** mittel
- **Akzeptanz:** Eine Uhr, gleiches Kampfverhalten, keine Doppelschritte.
- **Tests:** `engine_contract`, `regression.py` Teil 6.

### P6-03 – Mehrere Räume je Gebäude

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Ein Raum je Gebäude, keine Flure oder Treppen.
- **Änderung:** Raumgraph mit Türen statt eines Rechtecks; nur für ausgewählte große Gebäude.
- **Pfade:** `js/world.js`, `js/player.js`, `3d/js/world3d.js`.
- **Abhängigkeiten:** P3-03.
- **Aufwand:** L · **Risiko:** hoch
- **Akzeptanz:** Ein großes Haus hat zwei Räume und eine begehbare Treppe; 2D-Fallback bleibt.
- **Tests:** `room_tiles_regression`, `house_entry_regression`.

### P6-04 – Freies Pathfinding für NPCs

- **Priorität:** P3 · **Klasse:** Optional
- **Ist-Stand:** `js/nav3d.js` hat Recast-NavMesh für Gegner; NPCs nutzen Wegpunkte.
- **Änderung:** Nur wenn NPCs sichtbar hängen bleiben. Sonst Wegpunkte behalten.
- **Pfade:** `js/nav3d.js`, `js/shops.js`.
- **Abhängigkeiten:** keine.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Kein NPC bleibt hängen; keine Kostenexplosion.
- **Tests:** `world099_regression`.

### P6-05 – LOD, Qualität und Budget

- **Priorität:** P3 · **Klasse:** Später sinnvoll
- **Ist-Stand:** LOD für Vegetation, Qualitätsstufen, DPR-Grenze. 3D auf iPhone über Budget, aber ohne gemeldete Lags.
- **Änderung:** Erst nach echtem Ruckeln: Gebäude-LOD, Chunk-Reduktion, Schattenregel. Keine pauschale Vegetationsentfernung.
- **Pfade:** `js/engine/quality.js`, `3d/js/lod3d.js`, `3d/js/world3d.js`.
- **Abhängigkeiten:** Messwerte.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Budget eingehalten, ohne sichtbaren Qualitätsverlust; mindestens 60 fps auf dem Referenzgerät.
- **Tests:** `device_metrics`, `world099`.

### P6-06 – Werkstatt-Autosave

- **Priorität:** P2 · **Klasse:** Später sinnvoll
- **Ist-Stand:** Nur Bibliotheks-Assets sind dauerhaft; die Szene nicht.
- **Änderung:** Szene in IndexedDB sichern, Wiederherstellen nach Neuladen, klare Anzeige.
- **Pfade:** `editor/js/`, `editor/sw.js`.
- **Abhängigkeiten:** keine.
- **Aufwand:** M · **Risiko:** niedrig
- **Akzeptanz:** Ein Neuladen verliert keine ungespeicherte Szene.
- **Tests:** Editor-Test.

### P6-07 – Draco/Meshopt und große Meshy-Modelle

- **Priorität:** P3 · **Klasse:** Optional
- **Ist-Stand:** Draco/Meshopt werden abgelehnt. Große Modelle funktionieren, sind aber teuer.
- **Änderung:** Erst wenn echte Modelle das Budget sprengen: Decoder lokal bündeln oder Modelle vor dem Export vereinfachen.
- **Pfade:** `3d/js/glb3d.js`, `editor/vendor/addons/`.
- **Abhängigkeiten:** P4-02.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Große GLB lädt unter 2 s und bleibt unter dem Dreiecksbudget.
- **Tests:** Ladezeitmessung, Registry-Test.

### P6-08 – Rückfall-Duell abdecken

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** `js/combat.js` enthält ein zweites, älteres Duell. Es ist kein toter Code: `K.start` nutzt es als Rückfall, wenn `SW.Arena` fehlt (`js/combat.js:152`). Kein Test lädt die Seite ohne `arena3d.js`.
- **Änderung:** Entweder einen Test mit deaktivierter Arena bauen und den Rückfall dauerhaft prüfen, oder den Zweig entfernen und den Fehler klar melden. Nicht beides halb.
- **Pfade:** `js/combat.js`, `index.html`, `tests/`.
- **Abhängigkeiten:** keine.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Der Rückfall ist getestet oder entfernt. Kein zweiter ungeprüfter Kampfpfad.
- **Tests:** neuer `tests/combat_fallback.py`.

### P6-09 – Ungenutzte Engine-Fassaden

- **Priorität:** P2 · **Klasse:** Als Nächstes sinnvoll
- **Ist-Stand:** `SW.Engine.InputMap` und `SW.AudioBus` haben keinen Spielaufrufer; `SW.Animation.add` wird nie aufgerufen, obwohl `update` jedes Bild läuft; `SW.ECS` wird nur für `stats()` gelesen.
- **Änderung:** Entweder anbinden (Audio über die Fassade, Animation für die ersten Clips, InputMap für Tasten) oder als geplant markieren und aus dem Startpfad nehmen. Keine dritte Kopie eines Systems.
- **Pfade:** `js/engine/inputmap.js`, `js/engine/audio.js`, `js/engine/animation.js`, `js/engine/ecs.js`, `js/main.js`.
- **Abhängigkeiten:** P4-01.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Jede geladene Fassade hat einen Aufrufer und einen Test, oder sie ist nicht geladen.
- **Tests:** `tests/engine_layers.py` erweitern.

---

## Phase 7 – Release-Vorbereitung

### P7-01 – Vollständige Regression

- **Priorität:** P0 · **Klasse:** Jetzt notwendig (vor Release)
- **Ist-Stand:** 30 CI-Läufe, aber `ui_screens.py` fehlt; Gerätetests sind manuell.
- **Änderung:** Alle Tests in CI, inklusive UI und Modell-Registry; ein Sammellauf mit klarer Abbruchregel.
- **Pfade:** `.github/workflows/regression.yml`, `tests/`.
- **Abhängigkeiten:** P5-02, P3-06.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** CI grün auf `main` und auf dem Release-Branch; kein Test wird wegen Timeout übersprungen.
- **Tests:** alle.

### P7-02 – Gerätematrix

- **Priorität:** P0 · **Klasse:** Jetzt notwendig (vor Release)
- **Ist-Stand:** iPhone 14 Pro (iOS 18.6.2) dokumentiert; ältere iPhones, Android und Desktop offen.
- **Änderung:** Mindestens: iPhone 14 Pro, ein älteres iPhone, ein Android-Gerät, Desktop-Chrome. Immer 2D, Lite, 3D, Querformat, Touch, Speichern, Audio.
- **Pfade:** keine (Testmatrix).
- **Abhängigkeiten:** P7-01.
- **Aufwand:** M · **Risiko:** mittel
- **Akzeptanz:** Tabelle mit fps, Ladezeit, Speicher, Fehlern je Gerät; keine blockierenden Fehler.
- **Tests:** `device_metrics`-Export je Gerät.

### P7-03 – Offline und GitHub Pages

- **Priorität:** P0 · **Klasse:** Jetzt notwendig (vor Release)
- **Ist-Stand:** Service Worker und Manifest vorhanden; Offline-Vorladen nicht neu geprüft.
- **Änderung:** Frischer Cache, Flugmodus, Neustart, Spielstand laden; prüfen, dass keine Datei aus dem CDN kommt.
- **Pfade:** `sw.js`, `manifest.webmanifest`, `index.html`.
- **Abhängigkeiten:** P3-07.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Spiel startet nach erstem Laden ohne Netz vollständig; Speichern bleibt lokal.
- **Tests:** Offline-Smoke auf GitHub Pages.

### P7-04 – Speicherstände einfrieren und migrieren

- **Priorität:** P0 · **Klasse:** Jetzt notwendig (vor Release)
- **Ist-Stand:** v3 mit Backup und Zukunftsslot.
- **Änderung:** Keine Feldumbenennung ohne Migration. Release-Kandidat mit altem Stand testen.
- **Pfade:** `js/progress.js`.
- **Abhängigkeiten:** alle Phasen mit Save-Feldern.
- **Aufwand:** S · **Risiko:** hoch
- **Akzeptanz:** Ein 0.99.16-Stand lädt im Release ohne Verlust; ein Release-Stand wird von 0.99.16 nicht überschrieben.
- **Tests:** `regression.py` Teil 3, manueller Migrationstest.

### P7-05 – Release-Checkliste

- **Priorität:** P1 · **Klasse:** Jetzt notwendig (vor Release)
- **Ist-Stand:** Version, Cache-Name und `?v=` werden je Änderung gepflegt.
- **Änderung:** Checkliste: Version, `?v=`, Cache, Statusdokumente, Screenshots, bekannte Fehler, Rollback.
- **Pfade:** `js/config.js`, `index.html`, `sw.js`, `PROJECT_STATUS.md`.
- **Abhängigkeiten:** P7-01 bis P7-04.
- **Aufwand:** S · **Risiko:** niedrig
- **Akzeptanz:** Ein Durchlauf der Liste ist vollständig abgehakt; Tag und Rollback stehen.
- **Tests:** Smoke-Test auf Pages.

---

## Modell- und Asset-Prioritätenliste

### Ist-Bestand 3D (gemessen, 12.12.2026)

Gezählt mit einem Node-Harness, der `3d/vendor/three.min.js` und `3d/js/models.js` lädt und je Sorte `geometry.position` liest. Keine Schätzung.

| Gruppe | Anzahl | Dreiecke je Modell | Quelle |
|---|---:|---:|---|
| Sorten in `M.kinds()` | 50 | 24–2.128 | prozedural (`3d/js/models.js`) |
| Figuren (`M.figure`) | 8 | 258–998 | prozedural |
| Dinge (`M.thing`) | 7 | 80–288 | prozedural |
| Eigenes GLB | 1 (`torii`) | 124 | `3d/assets/models/torii.glb` |

- Fünf Sorten werden gebaut, aber nie platziert: `pagoda_tower`, `gate_arch`, `bridge_wood`, `fence_stone`, `bamboo` (P3-08).
- Alle regulären Gegnerpunkte teilen den Banditenkörper. Eigene Körper haben nur Wolf, Mönch, Schatten, Oni und Wächter.
- `models.json` registriert nur `torii`. Jede andere Sorte bleibt prozedural.
- Keine Figur hat Knochen, Clips oder `AnimationMixer`. Bewegung ist prozedural.
- Prozedurale Modelle haben keinen eigenen Collider. Gebäude nutzen den Grundriss, Bäume und Felsen die Kachelkollision.

### Gebäude

| Priorität | Modell | Ersetzt Sorte | Besonderheit |
|---|---|---|---|
| P1 | Chinesisches Blockhaus | `house_a` | Holzrahmen, auskragendes Dach |
| P1 | Kleines Wohnhaus | `house` | Hof, Fensterläden |
| P1 | Großes Wohnhaus | `house_b` | zwei Dachgeschosse, Innenraum begehbar |
| P1 | Schmiede | `smithy`/Halle | Esse, Amboss, offene Seite |
| P1 | Händlerhaus | Marktstand + Haus | Auslage, Schild |
| P2 | Gasthaus / Teehaus | `teahouse` | Veranda, Vorhang, Laternen |
| P2 | Tempelhaus | `temple_hall` | erhöhter Boden, Säulen |
| P2 | Schrein | `shrine` | Torii-Achse, Opferbereich |
| P2 | Pagode | `pagoda_tower` | 3–5 Dächer, LOD nötig |
| P2 | Wachturm | `watchtower_small` | Sichtplattform |
| P2 | Lagerhaus | `warehouse` | große Türen, Kisten |
| P2 | Ruine / verfallene Mauer | `ruinwall` | heil/beschädigt |
| P2 | Verlassene Festung | `fortress` | Tor, Mauerring |
| P2 | Holz- und Steinbrücke | `bridge_wood` | begehbar, Geländer |
| P2 | Tor / Durchgang | `gate_arch` | Kollision nur an Pfosten |
| P3 | Höhleninnenraum | `cave` | Fels, Stalaktiten, Kristalllicht |
| P3 | Marktstand, Brunnen, Zaun | `market_stall`, `well_stone`, `fence_stone` | Requisiten-Set |
| P3 | Innenmöbel | `furniture` | Bett, Tisch, Schrank, Ofen, Regal |

### Charaktere

| Priorität | Figur | Rig | Wiederverwendung |
|---|---|---|---|
| P1 | Spieler | Humanoid A | Referenz für alle Menschen |
| P1 | Ältester | Humanoid A | Robe, Stock |
| P1 | Meister | Humanoid A | Trainingsgewand |
| P1 | Händler | Humanoid A | Tasche, Hut |
| P1 | Schmied | Humanoid A | Schürze, Hammer |
| P2 | Priester / Mönch | Humanoid A | Robe, Perlen |
| P2 | Bandit | Humanoid A | Maske, Speer/Schwert |
| P2 | Ronin | Humanoid A | zerrissene Rüstung |
| P2 | Samurai | Humanoid A | Rüstungsplatten |
| P2 | Speerkämpfer | Humanoid A | Yari |
| P2 | Schattenkrieger | Humanoid A | dunkle Kleidung, Maske |
| P2 | Elitegegner | Humanoid A | größere Rüstung |
| P3 | Wächter | Humanoid B (schwer) | Turm/Schrein |
| P3 | Miniboss | Humanoid B | eigene Waffe |
| P3 | Hauptboss / Oni | Boss-Rig | Hörner, Keule, Phase 2 |

### Requisiten und Umgebung

| Priorität | Set | Varianten |
|---|---|---|
| P1 | Truhe | 5 Seltenheiten × zu/offen |
| P1 | Laterne | Stein, Papier, hängend |
| P1 | Torii | groß, klein, beschädigt |
| P2 | Lagerfeuer | 4 Frames, Rauch |
| P2 | Sammelobjekte | Holz, Erz, Kraut, Beere |
| P2 | Felsen und Vegetation | 3 Größen je Region |
| P2 | Markt | Stand, Kisten, Fässer, Tuch |
| P2 | Innenraum | Bett, Tisch, Stuhl, Schrank, Regal, Ofen, Amboss |
| P2 | Schrein-Deko | Opfergabe, Glocke, Steinlaterne |
| P3 | Edelstein-Altar, Portal | 5 Siegel, Oni-Portal |
| P3 | Brunnen, Zäune, Wege | Dorf und Außenposten |

### Animationsliste (Minimum)

Idle, Walk, Run, Sprint, Jump, Climb, Gather, Chop, Attack, Heavy Attack, Block, Parry, Dodge, Hit, Death, Talk.

Regeln:

- Alle Clips im gleichen Rig und gleichen Maßstab.
- Loop-Clips ohne Fußrutschen (Geschwindigkeit an Schrittlänge koppeln).
- Angriff, Block, Parry, Dodge und Hit als kurze Overlays mit Rückkehr zu Idle/Walk.
- Death nicht loopen.
- Talk mit Oberkörper und Kopf, Beine bleiben ruhig.
- Clips unter 2 s, außer Idle und Death.

### Modellstandards (Kurzfassung)

1. Einheit: 1 m im Editor; Spiel skaliert über `height`.
2. Ursprung: Fußmitte auf y=0.
3. Blickrichtung: +Z.
4. Benennung: `<sorte>_<bauteil>_<variante>`.
5. Material: eine PBR-Grundfarbe, eine Textur 512–1024 px, keine externen Dateien.
6. Budget: Requisite < 2.000, Gebäude 2.000–15.000, Charakter 3.000–8.000, Boss 10.000–20.000 Dreiecke.
7. Collider: `COL_box_*` / `COL_mesh_*`; Türen bleiben frei.
8. Pivot: Grundflächenmitte; keine negativen Skalen.
9. GLB-Größe: Requisite < 500 KB, Gebäude < 2 MB, Charakter < 3 MB.
10. LOD: L0 100 %, L1 ~55 %, L2 ~25 %; gleiche Silhouette.
11. Jedes Modell besteht den 8-Punkte-Reimport.
12. Prozedurale Modelle bleiben Fallback.

---

## Unvollständige Spielsysteme (Liste)

**Sofortfehler (P0):** Drei Spezialskills sind gesperrt – `sm_will`, `sw_escape`, `km_enlightenment` fehlen als Quests (P1-13).

1. **Charakteranimation** – kein Skelett, keine Clips, keine AnimationMixer-Nutzung.
2. **3D-Modellbibliothek** – ein eigenes GLB (`torii`).
3. **Regionsidentität** – 32 Regionen, aber nicht jede mit eigener Aufgabe und eigenen Orten.
4. **Questmarker** – Sichtbarkeit und Verdeckung nicht geprüft.
5. **Item-Herkunft** – 17 Items ohne Referenz in Quests/Shops; Herkunft zu klären.
6. **Skillwirkungen** – kein automatischer Nachweis, dass jeder `fx`-Wert ankommt.
7. **Hauptquest-Ende** – laut Doku offen; Abschluss und Epilog fehlen als Entscheidung.
8. **UI-Automation** – `tests/ui_screens.py` nicht in der CI.
9. **Mehrraum-Innenräume** – ein Raum je Gebäude.
10. **NPC-Pathfinding** – Wegpunkte statt freier Navigation.
11. **Werkstatt** – kein Szenen-Autosave, keine Animation, FBX ungeprüft.
12. **Dokumentation** – mehrere falsche Zahlen und Pfade.
13. **Audio auf iOS** – nicht auf Gerät geprüft.
14. **Offline-Vorladen** – nicht neu geprüft.
15. **Postgame-Balance** – implementiert, nicht balanciert.
16. **NPC-Tagesabläufe** – nur 20 von 64 NPCs haben Wohnsitz und Routine; 44 stehen fest.
17. **Region 7** – heißt „Bandit Camp“, hat aber kein Lager; das Lager liegt in Western Woods.
18. **Regionslücken** – 4 Regionen ohne POI, 5 ohne Schrein, 20 ohne Innenraum.
19. **Innenräume** – 52 Räume aus 5 Vorlagen; ein Raum je Gebäude.
20. **Tote Modellsorten** – fünf Sorten ohne Platzierung (P3-08).
21. **Bosskörper** – `boss_oni` erscheint in der Welt als Wächter (P1-14).
22. **Rückfall-Duell** – vorhanden, aber kein Test lädt ohne Arena (P6-08).

---

## Wichtigste Regressionstests

| Test | Warum wichtig | Status |
|---|---|---|
| `tests/regression.py` 1–8 | Kern: Speichern, Quests, Skills, Shops, Boss, 3D | in CI |
| `tests/world099_regression.py` | 3D-Welt, Kollision, NPCs, Karte, Innenraum | in CI |
| `tests/house_entry_regression.py` | Türen, Fundament, Stufen, 2D-Fallback | in CI |
| `tests/cave_entry_regression.py` | Höhle betreten/verlassen | in CI |
| `tests/room_tiles_regression.py` | Innenräume und Möbel | in CI |
| `tests/dialog_regression.py` | Dialog, Pause, Ende | in CI |
| `tests/shop_ui_regression.py` | Shop, Stilwechsel | in CI |
| `tests/chop_regression.py` | Holzfällen | in CI |
| `tests/pickup_regression.py` | Aufsammeln, Heilung | in CI |
| `tests/exploit_regression.py` | Dupes, negative Werte | in CI |
| `tests/engine_contract.py` | Lebenszyklus, Pausen | in CI |
| `tests/engine_layers.py` | Fassaden | in CI |
| `tests/style_switch.py` | 3D aus/an, Dispose | in CI |
| `tests/context_loss.py` | WebGL-Verlust | in CI |
| `tests/device_metrics.py` | FPS, Draw, Tri, Export | in CI |
| `tests/skilltree_phase24.py` | 83 Knoten, Zweige, Kosten | in CI, statisch |
| `tests/presentation_phase29.py` | Präsentation | in CI |
| `tests/ui_screens.py` | Menüs, Safe-Area, Querformat | **nicht in CI** |
| `tests/props_regression.py` | Truhen, Feuer, Höhle | in CI |
| `tests/visual_assets_smoke.py` | Atlanten, Offline-Liste | in CI |
| neuer `tests/quest_state.py` | Hauptquest erreichbar | geplant |
| neuer `tests/skill_effects.py` | jeder `fx` wirkt | geplant |
| neuer `tests/models_registry.py` | jede GLB gültig | geplant |
| neuer `tests/animation_pilot.py` | 3 Figuren, 16 Clips, Fallback | geplant |
| neuer `tests/dialog_coverage.py` | DE/EN, accept/done | geplant |
| neuer `tests/skill_gates.py` | jedes Spezialskill-Gate existiert | geplant |
| neuer `tests/model_kind.py` | Bosskörper in Welt und Arena gleich | geplant |
| neuer `tests/combat_fallback.py` | Duell ohne Arena | geplant |

---

## Empfehlung: erstes Umsetzungsprojekt

**P4-01 – Animations-Pilot mit drei Figuren.**

Warum dieses Projekt:

- Es ist die größte sichtbare Lücke. Alle Figuren sind heute Platzhalter.
- Es entscheidet über die gesamte Modellproduktion. Ohne Pilot würden hunderte Modelle ohne Lade- und Animationsweg entstehen.
- Es ist klar abgrenzbar und messbar: 3 Modelle, 1 Rig, 16 Clips, 2D-Fallback, iPhone-Wert.
- Es erzwingt keine Engine-Änderung. Der lokale GLTFLoader r160 liegt bereits im Editor; der eigene Leser bleibt Fallback.
- Es liefert eine Stop-Regel: Bricht die Bildrate oder das Budget, wird nicht produziert.

Konkreter Ablauf:

1. **Woche 1:** Standards (P3-01), drei Modelle mit Rig, Export 8/8.
2. **Woche 2:** Ladeentscheidung (P4-02), AnimationMixer, Zustandsmaschine, Fallback.
3. **Woche 3:** 16 Clips, Bewegung im Spiel, Treffer und Tod, 2D/3D-Umschaltung.
4. **Woche 4:** Messung auf iPhone 14 Pro, LOD, Dokumentation, Entscheid.

Gate-Kriterien: 60 fps ohne neue Lags, keine JS-Fehler, keine T-Pose, kein Rutschen, 2D unverändert, alle bestehenden Tests grün.

**Vorher, in einem kleinen PR:** P1-13 (drei gesperrte Spezialskills, S) und P1-14 (Bosskörper, S). Beide sind klein, blockieren aber sichtbaren Fortschritt.

**Danach:** P3-02 (Gebäude, Welle 1) und P2-01/P2-04 (Regionsmatrix und Questketten) parallel, weil sie verschiedene Dateien nutzen.

**Nicht jetzt:** ECS-Migration, Arena-Umbau, Zusammenlegen der drei Kampfsysteme, Massenproduktion von Modellen, Dreiecksoptimierung ohne Messung.

---

## Offene Entscheidungen

Diese Punkte brauchen eine Nutzerentscheidung, bevor die jeweilige Phase beginnt:

1. **Hauptquest-Ende:** offener Ausgang, Sieg über den Oni oder Epilog mit Rückkehr ins Dorf?
2. **Stil:** japanisch (Samurai) mit chinesischen Dachformen oder klar getrennte Regionalstile?
3. **Animationen:** eigene Clips, Mixamo, Meshy oder Werkstatt-eigene Pipeline?
4. **Figurenumfang:** reichen 10 Basisfiguren mit Varianten, oder braucht jede Rolle ein eigenes Modell?
5. **Regionen:** zuerst alle 32 gleich tief ausbauen oder 12 Regionen vertiefen und Rest als Wildnis?
6. **Postgame:** drei Prüfungen reichen, oder eigene Endgame-Region?

---

## 3D-Dungeons – technischer Umsetzungsplan (Stand 0.99.64, nicht implementiert)

Die Dungeons bleiben vorerst 2D-Canvas (`js/dungeon-world.js`, `SW.Dungeons`).
Dieser Plan beschreibt, wie echte begehbare 3D-Dungeons spaeter gebaut werden,
ohne die laufenden 2D-Dungeons zu beschaedigen. **In 0.99.64 ist nichts davon
implementiert**; die 2D-Dungeons bleiben bis zur vollstaendigen Abloesung
spielbar und sind der Rueckfallpfad fuer Lite/Pixel und schwache Geraete.

### Leitplanken und Abloesung

- **Eine Quelle fuer den Fortschritt:** `SW.Dungeons` (`js/dungeons.js`) bleibt
  fuer Raumzustand, Raetsel, Schluessel, Boss, Belohnungen und Speicherung
  zustaendig. Die 3D-Darstellung ist eine zweite Ansicht auf denselben Zustand,
  keine zweite Dungeon-Logik.
- **Feature-Schalter je Dungeon:** neues optionales Feld `render3d: true` in
  `data/dungeons.json` (oder Einstellung „Dungeon-Darstellung: 2D/3D“). Solange
  ein Dungeon nicht umgestellt ist, laeuft er unveraendert in 2D. Lite und Pixel
  behalten 2D fest; im 3D-Modus kann der Spieler auf 2D zurueckfallen.
- **Paritaetsregel:** Ein Dungeon wird erst auf 3D umgeschaltet, wenn alle seine
  Raeume, Tueren, Raetsel, Gegner, Beute, Speicher- und Rueckkehrwege in 3D
  getestet sind. Die bestehenden Browser-Tests (`dungeon_world.py`,
  `dungeon_lifecycle.py`, `dungeon_boss_fight.py`, `dungeon_boss_3d.py`,
  `dungeon_cloudsteppe.js`, `dungeons_runtime.js`) bleiben als Regressionsnetz
  erhalten; 3D bekommt eigene Tests, die dieselben Zustaende pruefen.
- **Schrittweise Einfuehrung:** zuerst ein Pilot-Dungeon (Vorschlag:
  `bandit_warren`, klare Raumformen), dann `sunken_shrine`, danach die uebrigen
  drei; jeder Schritt einzeln abschaltbar.

### Bausteine und Datenmodell

- **Neues Modul `3d/js/dungeon3d.js`:** baut und aktualisiert die 3D-Szene eines
  Dungeons (Three.js ueber `THREE`-Global wie `3d/js/world3d.js`), nutzt
  `SW.Collide3D` fuer Kollision und `SW.Rig3D`/`3d/js/scene.js` fuer Figuren.
  Keine neue Engine, keine neue Bibliothek.
- **Neues Modul `js/dungeon3d-state.js` (oder Erweiterung von
  `js/dungeon-run.js`):** uebersetzt den 2D-Raumgraphen in 3D-Raumdaten und
  verwaltet Ebene, Tuerzustaende und laufende Mechanismen. `SW.Dungeons` bleibt
  die Autoritaet; das Modul liest/schreibt nur ueber dessen API.
- **Modulare Raumdaten:** `data/dungeons.json` erhaelt pro Raum optionale
  `size3d` (z. B. 12×10×4 m), `level` (Etage), `doors3d` (Seite, Position,
  Typ, Schluessel-ID), `props3d` (Boden, Waende, Architektur, Beleuchtung) und
  `theme`. Fehlen sie, werden Standardwerte aus `rooms`, `type` und Region
  abgeleitet. Die 2D-Daten bleiben unveraendert gueltig.
- **Raum-/Korridor-Baukasten:** Raummodule werden an ein Raster von 4×4 m
  gebunden (Wandsegmente, Ecken, Tuerrahmen, Boden- und Deckplatten).
  Korridore sind gerade, L-, T- und Kreuzstuecke sowie Treppenmodule mit
  passenden Anschlussbuchsen (Nord/Ost/Sued/West, Hoehe 0). Jede Buchse hat
  einen Typ (`open`, `door`, `locked`, `boss_gate`, `secret`) und eine ID;
  beim Verbinden werden Position und Ausrichtung der Module exakt gesetzt.
- **Wiederverwendung:** `buildInterior` aus `3d/js/world3d.js` liefert bereits
  Wände, Tueren, Bodenplatte und Moebelabbildung; `bmodelRect`, `roomBounds`
  und `roomItemRect` aus `js/world.js` halten Innenraeume innerhalb der
  sichtbaren Gebaeudeflaeche. Fuer Dungeons werden dieselben Wand-/Tuer-/
  Moebelbausteine und Materialien zu Modulen verallgemeinert. Vorhandene
  Gebaeude-GLB aus `3d/js/models.js`/`3d/assets/models` (z. B. Tempel, Torii,
  Steinbogen, Saeulen, Feuerschalen) werden als Raumdekoration und Eingaenge
  eingesetzt, ebenso die vier Figuren-GLB ueber `SW.Rig3D`.

### Raeume, Korridore und Etagen

- **Raumgraph:** Jeder Dungeon ist ein Graph aus Raumknoten und Korridor-/Tuer-
  kanten. Tueren verbinden zwei Buchsen; der Graph wird beim Betreten aus
  `data/dungeons.json` und dem gespeicherten Raumzustand gebaut.
- **Mehrere Ebenen:** Jeder Raum/Korridor hat ein Hoehenniveau `y = Etage ×
  Geschosshoehe` (z. B. 4 m). Treppen, Rampen, Leitern und Aufzugsplattformen
  verbinden Ebenen. Der Spieler wird beim Uebergang an die Zielhoehe gesetzt,
  ohne zu springen oder durch den Boden zu fallen. Raeume anderer Ebenen
  werden nur geladen, wenn sie sichtbar sind; die Decke der Ebene darueber
  dient als harte Kollisionsgrenze.
- **Sicht und Streaming:** Nur der aktuelle Raum plus direkt verbundene Raeume
  (und sichtbare Nachbarn) sind als Meshes aktiv. Beim Tuerwechsel wird der
  alte Raum ausgeblendet, der neue aufgebaut; `requestAnimationFrame` bleibt
  der einzige Renderloop. Das haelt Draw-Calls und Speicher auf dem iPhone
  tragbar (Ziel: unter den Werten der offenen 3D-Welt).
- **Kamera:** Die vorhandene 3D-Kamera mit Kollisionsabstand bleibt; in engen
  Raeumen wird die Distanz an Waende/Decke geklemmt, damit die Kamera nicht
  hinter Wandmeshes schaut. Innenraum-Erkennung nutzt die Raumgrenzen statt
  eines globalen Strahl-Tests.

### Treppen, Plattformen und Hoehenunterschiede

- **Treppen als Funktion:** Wie die Wendeltreppe in `js/towers.js` liefert jede
  Treppe eine analytische Bodenhoehe `y(x,z)` entlang der Stufen (gerade Rampe,
  Wendelstufe, Podest). Der Spieler folgt ihr mit einer maximalen Steig-/
  Fallgeschwindigkeit; ein Absatz > 0,45 m blockiert, kleine Stufen nicht.
- **Plattformen:** Bewegliche Plattformen (Zeit-/Gewichtsmechanik) laufen ueber
  eine feste Tick-Funktion mit deterministischem Zeitstempel; der Spieler wird
  mitbewegt und faellt an der Kante herunter. Schmale Balken, Vorspruenge und
  Luecken sind echte Sprungstellen mit Landung von oben (dieselbe Logik wie
  `platformTop`/`onPlatformSurface` aus `js/player.js`).
- **Kanten und Gelaender:** Waende/Raender sind endliche Collider mit realer
  Hoehe; keine unendlich hohen Waende. Decken sind eigene Collider nach oben,
  damit die Kamera und Sprunge nicht durch das Mesh schlagen. Fallen in den
  Abgrund (Cloudsteppe) setzt auf den letzten sicheren Boden zurueck und kostet
  nur die vorgesehene Strafe.

### Tueren, Schluessel und Mechanismen

- **Tuerzustaende:** `open`, `closed`, `locked`, `boss_gate`, `secret` liegen in
  `SW.Dungeons`/`dungeonWorld`. Ein geschlossener Tuerrahmen ist ein Collider;
  beim Oeffnen wird nur dieser Collider entfernt und das Tuerblatt animiert.
  Doppeltes Oeffnen oder Entfernen ist idempotent.
- **Schluessel:** Der Schluessel aus dem Nebenraum ist ein sichtbares Objekt im
  Raum; Aufnehmen ueber den Interaktionsknopf (`SW.Input`/`E`). Er oeffnet nur
  die passende Tuer (ID-Vergleich), wird genau einmal verbraucht und bleibt
  nach Verlassen/Neuladen erhalten. Die Boss-Tuer prueft weiterhin
  `D.hasKey()`.
- **Mechanismen:** Schalter, Druckplatten, Hebel, Spiegel, bewegliche Bloecke
  und Zeitfenster werden als 3D-Objekte mit Interaktions-/Kollisionsflaeche
  gebaut. Ihre Logik bleibt in den bestehenden Raetsel-Zustandsautomaten aus
  `SW.Dungeons`; die 3D-Ansicht liest nur Zustaende und zeigt Rueckmeldung
  (Leuchten, Klick, Tuerbewegung). Deterministisch, kein Zufall.

### Raetsel und Fallen

- **Raetsel:** Die fuenf vorhandenen Arten (Plattenfolge, Zeitschalter,
  Spiegel, Bloecke schieben, Kombination) werden 1:1 auf 3D-Objekte abgebildet.
  Die Platten sind begehbare Bodenplatten mit sichtbarem Zustand; Spiegel
  drehen sich beim Benutzen; Bloecke lassen sich mit `SW.Collide3D` schieben,
  blockieren aber Waende und andere Bloecke. Reset bei Fehlfolge sichtbar und
  ohne Softlock.
- **Fallen:** Neue optionale Datenfelder `traps` pro Raum (Typ, Position,
  Zeitmuster, Schaden, Ausloeser). Typen: Stacheln (Bodenplatten), Feuerstoss
  (Saeulen), Pfeile (Wand), einstuerzende Platten, Dampf/Eis (verlangsamt).
  Jede Falle hat eine sichtbare Vorwarnung und ein festes Zeitmuster; Schaden
  laeuft ueber die bestehende Spielerschaden-/Ausdauerlogik, Tod ueber die
  vorhandene Respawn-Logik. Fallen sind nicht in Raetsel gebaut, die nur durch
  Zwangs-Tod loesbar waeren; ein Raetsel muss ohne Treffer loesbar sein.

### Gegner und Bossraeume

- **Gegner:** Raumgegner werden aus `rooms[].enemies` gespawnt, sobald der
  Spieler den Raum betritt (Tuer schliesst/verriegelt optional). Sie nutzen
  `SW.Rig3D` mit den vorhandenen Rig-Varianten und Skalierung aus
  `SW.SCALE.enemies`; Animationen Idle/Walk/Attack/Hit/Death wie im Weltkampf.
  Ein einmal besiegter Gegner bleibt ueber Speichern/Neuladen besiegt.
- **Navigation:** `3d/js/nav3d.js` wird um Dungeon-Innenraeume erweitert: ein
  Raster der begehbaren Zellen pro Raum mit Links fuer Tueren, Treppen und
  Plattformen. Dynamische Blocker (geschlossene Tueren, verschobene Bloecke)
  aktualisieren das Raster; Gegner nutzen Pfadfindung/Flow-Feld und bleiben
  innerhalb der Raumkollision. Kein Schwimmen durch Waende, kein Spawn in
  Props.
- **Bossraum:** Der Bossraum ist eine eigene Arena mit geschlossener Tuer,
  `SW.Arena`/`3d/js/arena3d.js`-Kampflogik, Phasen aus `combat.json`, Rig,
  Treffer-/Ausweichlogik und dem bestehenden Boss-HUD (Balken ohne Zahl,
  Herzen/Ausdauerring wie im Weltkampf). Der Boss spawnt genau einmal pro
  Versuch; Tod setzt den Lauf auf den Bossraum-Eingang zurueck, Boss volle HP,
  kein Belohnungsverlust. Nach dem Sieg oeffnet sich das Ausgangsportal.
- **Kollision:** Statische Collider (Waende, Pfeiler, Props, geschlossene Tueren,
  Deckel), dynamische Collider (Spieler, Gegner, bewegte Bloecke/Plattformen)
  und Bodenabfragen (Raycast nach unten gegen Boden-/Treppenmodule) liegen in
  `SW.Collide3D`/`3d/js/dungeon3d.js`. Der Spieler bleibt eine Kapsel/ein
  Zylinder wie in der Welt; die Trefferpruefung nutzt die vorhandene
  Kampf-/Schadenslogik, und Trefferflaechen sind nicht groesser als ihre
  Collider.

### Schatzkammern und optionale Geheimraeume

- **Schatzkammern:** Belohnungsraeume (`reward`/`secret`) liegen wie in 2D als
  Nebenraum am Hauptweg. Truhen und Reliquarsockel sind echte 3D-Objekte mit
  Interaktionsflaeche; Inhalt und Einmalvergabe kommen aus `SW.Dungeons`
  (`D.search`/`D.take`/`D.bossReward`), damit doppelte Belohnungen ausgeschlossen
  bleiben. Optionale Geheimraeume sind ueber einen versteckten Schalter, eine
  einsturzgefaehrdete Wand oder ein Raetsel erreichbar; sie sind nie Pflicht
  fuer den Bossweg.
- **Beute:** Die vorhandene physische Beute (`SW.Loot`) bleibt die Quelle; im
  3D-Dungeon wird sie als Marker/Overlay oder spaeter als kleines 3D-Objekt
  dargestellt. Das Aufheben, Inventar und die Einzigartigkeit bleiben wie im
  Weltspiel.

### Speichern und Wiederaufnehmen

- **Speicherfelder:** Der vorhandene Lauf in `dungeonWorld` wird additiv
  erweitert: `version`, `room`, Ebene `level`, Spielerposition/-blickrichtung,
  besuchte Raeume, Tueren/Schluessel, geloeste Raetsel, besiegte Gegner,
  geoeffnete Truhen, Bosszustand, `done`/`rewarded`. Die 2D-Felder bleiben
  gueltig und werden von alten Spielstaenden weiter gelesen.
- **Migration:** Beim Laden eines 2D-Laufs in 3D wird der Spieler auf den
  Eingang des gespeicherten Raums gesetzt; Raumzustand, Schluessel und bereits
  erhaltene Belohnungen bleiben. Unbekannte/fehlende 3D-Positionen blockieren
  das Laden nicht. Ein 3D-Lauf, der in 2D geoeffnet wird, setzt analog am
  Raumeingang fort.
- **Sicherungspunkte:** Speichern automatisch beim Raumwechsel, beim Verlassen,
  beim Tod und nach Bossen; zusaetzlich normales Speichern wie in der Welt.
  Raeume ohne Raetselfortschritt sind beim Neuladen sauber neu aufgebaut;
  einmalige Belohnungen werden nie doppelt vergeben.

### Regionale Architektur und Themen

| Dungeon | Region | 3D-Thema und Bausteine |
| --- | --- | --- |
| Sunken Shrine | Sun Coast | Versunkener Steintempel, gruenblaue Waende, Korallen, Wasserbecken als Deko, niedrige Gewoelbe |
| Bandit Warren | Abandoned Fortress | Holz/Stein-Kasernen, Banner, Zellengitter, Fackeln, enge Korridore |
| Oni Depths | Jade Highlands | Bergtempel, Jadestatuen, Lavakanaele mit Gluhen, rote Saeulen |
| Frost Vault | Mirror Lake | Eisblaue Kristalle, gefrorene Spiegel, kalte Lichtquellen, glatte Steinboeden |
| Skybound Sanctum | Cloudsteppe | Helle Marmorplattformen, Wolkenabgrund, Windspiele, Saeulen mit Feuerbecken |

- Jedes Thema hat einen eigenen Material-/Farb- und Lichtsatz, ein
  Raum-Baukasten-Set und eigene Deko-Listen (wiederverwendete GLB/Prozedural-
  Modelle). Die Raumformen und Aufgaben bleiben deterministisch; Themen
  aendern nur Architektur, Beleuchtung und Atmosphaere.
- Performance-Ziel: pro Raum wenige materially zusammengefasste Meshes,
  Instancing fuer Saeulen/Feuerschalen, Schatten nur fuer die Hauptlichtquelle
  und eine niedrige Sichtweite (Fog/Deckenblende). LOD fuer grosse Raeume.

### Umsetzungsreihenfolge (Vorschlag)

1. **D0 – Daten und Plan:** Datenfelder (`size3d`, `level`, `doors3d`,
   `traps`, `render3d`) spezifizieren, Validator/Tests dafuer ergaenzen; 2D
   bleibt unveraendert.
2. **D1 – Raum-Baukasten:** `3d/js/dungeon3d.js` mit Raum-/Korridor-Modulen,
   Wand-/Tuer-/Boden-Collidern und Platzhalter-Theme; ein Testraum im Browser.
3. **D2 – Kollision und Steuerung:** Spieler im Raum, Treppen/Plattformen,
   Sprung/Landung, Kamera-Innenraumkollision, Tueren und Raumwechsel.
4. **D3 – Raetsel, Fallen, Schluessel:** Bestehende Raetsel-Zustandsautomaten
   visualisieren, Schluessel/Tueren, Truhen/Beute, Fallen.
5. **D4 – Gegner und Boss:** Nav-Raster, Rig-Gegner, Bossarena mit
   `Arena3D`, Phasen, Tod/Respawn.
6. **D5 – Speichern und Migration:** `dungeonWorld`-Erweiterung, Altstand-,
   2D↔3D-Wechsel, automatische Sicherung, Tests.
7. **D6 – Themen und Rollout:** fuenf Themen-Baukasten-Sets, Pilot
   `bandit_warren`, dann die uebrigen vier; 2D bleibt als Fallback und wird
   erst nach vollstaendiger Paritaet und Geraetetest abgeloest.

### Risiken und offene Entscheidungen

- **Aufwand/Performance auf dem iPhone:** 3D-Dungeons sind der teuerste
  Ausbauschritt; Software-Rendering in Chromium ist kein Massstab. Vor dem
  Rollout ist ein echter Geraetetest notwendig.
- **Kollisionstreue:** Tueren, Treppen und bewegliche Bloecke muessen dieselbe
  Logik wie 2D nutzen (`SW.Dungeons`), sonst entstehen Softlocks. Jeder
  Mechanismus braucht einen Reset-/Rettungsweg.
- **Kamera in engen Raeumen:** Wandabstand, Deckenhoehe und Untergrund muessen
  pro Raum getestet werden; Notfallsicht von oben ist eine Option.
- **Offene Entscheidung:** Soll die Steuerung im 3D-Dungeon dieselbe Kamera/
  Touch-Belegung wie die Welt nutzen (empfohlen), oder eine feste
  Raumkamera? Soll der Pilot `bandit_warren` sein?

---

## Anhang: Graphify-Karte

Einmal installieren:

```bash
pipx install graphifyy==0.9.129
```

Karte neu bauen:

```bash
bash tools/graphify_update.sh
```

Abfragen gegen die committete Karte:

```bash
graphify query "where is combat handled" --graph graphify-out/graph.json
graphify god-nodes --graph graphify-out/graph.json --top 15
graphify path "World3D" "Collide3D" --graph graphify-out/graph.json
```

Ergebnis (0.99.64): 269 Code-Dateien gescannt, 2.397 Knoten, 4.929 Kanten, 170 Gruppen, 97 % `EXTRACTED`, 3 % `INFERRED`.

Gepflegt:

- `graphify-out/graph.json`, `GRAPH_REPORT.md`, `GRAPH_TREE.html` und `graph.html` werden committet.
- `graphify-out/cache/`, `manifest.json` und `.graphify_*` bleiben lokal (siehe `.gitignore`).
- `.github/workflows/graphify.yml` baut die Karte bei jedem Code-PR neu und **scheitert**, wenn die committete Karte veraltet ist. Der PR-Job hat nur Leserechte und schreibt nichts.
- `workflow_dispatch` auf einem Branch (nicht `main`) baut und committet die Karte.
- Die CI committet nie auf `main`.
- Grund für Prüfen statt Pushen: Ein Commit per `GITHUB_TOKEN` löst Folge-Läufe aus, die als `action_required` ohne Jobs hängen bleiben (Sender `github-actions[bot]`). Der PR hätte dann keine grünen Prüfungen.
- `graph.html` wird sortiert (Knoten nach `id`, Kanten nach `from`/`to`/`label`), weil die Extraktion die Reihenfolge nicht festhält.
- Die Karte ist eine Code-Karte. Sie ersetzt keine Spielprüfung.

---

## Anhang: Prüfbefehle für Phase 0

```bash
node -e 'const i=require("./data/items.json").items; console.log(i.length)'
node -e 'const s=require("./data/skills.json"); console.log(s.skills.length, s.branches, s.specials.length, s.secrets.length, s.scrolls.length)'
node -e 'const d=require("./data/dialogs.json").dialogs; console.log(Object.keys(d).length)'
node -e 'const q=require("./data/quests.json").quests; console.log(q.length)'
python3 tools/validate_data.py   # braucht Playwright in dieser Umgebung
```
