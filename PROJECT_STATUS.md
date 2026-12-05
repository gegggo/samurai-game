Erste Schritte, Lauf-Protokoll, Screenshot-Set (0.71.6, 05.12.2026)
- Lauf-Protokoll (7): `SW.Save` führt `log {deaths, wins, coins}` mit und speichert es im Spielstand (Feld `log`). Zähler: Niederlagen in `combat.js`/`worldcombat.js` (`die()`), Siege in `combat.js` (`reward()`) und `worldcombat.js` (`kill()`), verdiente Münzen in `Inv.addCoins`. Anzeige in den Einstellungen (Spielzeit, Siege, Niederlagen, Ryō). `Save.bump(k,n)` und `Save.info()`.
- Erste Schritte (4): Karte oben im Quests-Tab mit drei Zielen, die live abgehakt werden: Ältester ansprechen (Dialog-Journal), Holz schlagen (`Inv.bag.wood`), einen Schrein aktivieren (`SW.Shrines`). Karte verschwindet, wenn alles erledigt ist; kein Extra-Spielstandfeld.
- Screenshot-/Sichtset (1): `tests/ui_screens.py` (Playwright, 852x393@2x) legt sechs PNGs in `tests/screens/` ab: Welt, Tagebuch-Suche, Quests/Erste Schritte, Einstellungen/Lauf-Protokoll, Höhle innen, Höhle an der Truhe. Prüft dabei JS-Fehler, Suchfeld ≥16px und `box-sizing: border-box` (der iOS-Zoom-Bug), seitliches Überlaufen, Karte/Log vorhanden, Höhle + Truhe, leere Bilder (Pillow). Bewusst **nicht** in der CI eingetragen.
- Version 0.71.6 (js/config.js); `?v=` für progress, combat, worldcombat, menus, inventory, quests, config in index.html erhöht.
- Geprüft: `node --check` über alle geänderten JS-Dateien; `py_compile` für das neue Testskript; Node-Harness für das Lauf-Protokoll (Start 0, bump zählt, unbekannter Schlüssel ignoriert, Speichern schreibt `log`, Laden stellt es wieder her) – 6 Checks PASS. **Nicht geprüft:** Screenshot-Set nicht ausgeführt (Chromium startet in dieser Sandbox nicht: fehlende Systembibliotheken, kein root) und Optik/iPhone nicht gesehen; Erste-Schritte-Karte und Einstellungs-Anzeige nur syntaktisch, nicht im DOM.

Musik 0.71.5 – acht Regionen-Stimmungen, weicher Übergang (05.12.2026)
- js/audio.js: Stimmungen von 5 auf 8 erweitert: village, forest, bamboo (Region 1, hell und schnell), shrine, peaks (Eis/Karst/Drachenwall, kalt und hoch), water, ruins (Wildnis/Lager/Festung), cave (Höhlenregion, tief und langsam).
- Zuordnung: 0 Dorf; 1 Bambus; 2 Schrein; 3/9/10/17/24 Wald; 4/11/15/23/25 Wasser; 5/12/16/22 Gipfel; 8 Höhle; Rest Ruinen.
- Übergang: Regionswechsel wird erst am Taktende (jede 8. Note) umgeschaltet, nie mitten in der Phrase; dabei senkt `dip()` die Musikbus-Lautstärke kurz auf 30 % (260 ms) und blendet sie über ~0,5 s zurück. Musik aus/an und Hintergrund-Stopp räumen Timer und Fade auf.
- Version 0.71.5 (js/config.js); `?v=` für config.js (149) und audio.js (5) in index.html erhöht.
- Geprüft: `node --check`; Headless-Lauf mit Web-Audio-Attrappe – alle 8 Regionen (Mood + Taktzeit), Umschalten erst am Taktende, Absenken/Zurückblenden der Lautstärke, genau ein Timer, aus/an – 14 Checks PASS. **Klang nicht gehört** (kein Audio-Ausgang in der Sandbox).

Höhle 0.71.4 – Innenraum sieht aus wie Fels, nicht wie ein Haus (05.12.2026)
- js/render.js: neues `caveRoom()`; `interior()` springt für `type === 'cave'` dorthin. Statt Holzwand, Dielung, Tatami-Bändern und Türblatt: unregelmäßiger Felsrand (7er-Polygon mit Hash-Versatz), Kies-/Muldenboden (`#4d473d`), Moosflecken, 7 Stalaktiten an der Decke, drei violette Kristalllichter, dunkle Felslippe als Kontur und ein Durchgang als Lücke im Fels (keine Tür, nur Schwelle).
- Fläche und Türkoordinaten bleiben exakt wie beim Haus (`roomWallThickness`, `d0/d1`), Kollision und Eintritt unverändert. Möbel (Schlafmatte, Kiste, Fass, Topf, zwei Laternen) werden wie bisher im Innenraum gezeichnet.
- js/world.js: Teppich aus der Höhlen-Einrichtung entfernt (Felsboden).
- Version 0.71.4 (js/config.js); `?v=` für config.js (148), world.js (132), render.js (157) in index.html erhöht.
- Geprüft: `node --check` render/world/config; `caveRoom()` isoliert mit Attrappen-Canvas gezeichnet – 9 Checks PASS (kein Fehler, Felsboden, keine Holzfarbe, Möbel, Durchgang exakt bei d0/d1, Kristalllicht, Stalaktiten, Felslippe). **Optik nicht gesehen** (kein Chromium in der Sandbox) – Browser/iPhone-Sichtprüfung offen.

Höhle 0.71.3 – Innenraum mit Truhe, Marker auf der Höhle (05.12.2026)
- Höhle war schon betretbar (Typ `cave` mit Tür, Innenraum, Test `tests/cave_entry_regression.py`). Neu ist der Inhalt: eine feste epische Truhe im Innenraum (`chest_cave_temple`, 3 Essence), gesetzt in `js/inventory.js` vor der Rückwand.
- Die Truhe liegt in der Gebäudefläche: außen wird sie vom Haus überdeckt, drinnen (Innenraum aktiv) nach dem Boden gezeichnet und beim Näherkommen geöffnet (`SW.Inv.check`, 1.3). Offen-Zustand liegt wie bei allen Truhen im Spielstand.
- `js/world.js`: Kartenmarker `cave` sitzt jetzt auf der Höhlenmitte (vorher ~8 Kacheln daneben); Höhlen-Struktur wird als `cave` gehalten und für den Marker genutzt.
- Version 0.71.3 (js/config.js); `?v=` für config.js (147), world.js (131), inventory.js (122) in index.html erhöht.
- Geprüft (ohne Browser, Node mit vm + echten Daten/Layouts): genau eine Höhle mit Tür, Marker in der Höhle, Truhe im Innenraum, vor der Tür bleibt sie zu, drinnen öffnet sie und gibt 3 Essence, Banner, Offen-Zustand im Dump, Laden hält sie offen – alle 11 Checks PASS. Sichtprüfung im Browser/iPhone offen (kein Chromium in der Sandbox).
- Offen: der Höhle fehlt noch ein eigener Zweck über die Truhe hinaus (Oni-Prüfung/Quest-Bezug).

Region-Musik 0.71.2 – eigene Stimmung je Region (05.12.2026)
- js/audio.js: Fünf Musik-Stimmungen statt einer Schleife: Dorf (warm, 680 ms), Wald (ruhig, 900 ms), Schrein/Berg (sparsam, tief, 1150 ms), Wasser (luftig, 800 ms), Wildnis/Ruinen (dunkel, 760 ms) – je eigene Tonleiter, Bass und Klangfarbe.
- Zuordnung über `SW.World.regionAt` beim Spieler, pro Musik-Takt geprüft: Region 0 Dorf; 1/3/9/10/24 Wald; 2/5/12/16/20/22 Schrein; 4/11/15/23 Wasser; Rest Wildnis. Titelbild ohne Welt = Dorf.
- Regionswechsel setzt die Melodie neu an und stellt das Tempo um; Musik an/aus und Hintergrund-Stopp bleiben wie bisher (ein Timer).
- Version 0.71.2 (js/config.js); `?v=` für audio.js (4) und config.js (146) in index.html erhöht.
- Geprüft: `node --check` audio.js/config.js; Headless-Lauf mit Web-Audio-Attrappe über alle fünf Stimmungen (Mood, Taktzeit, Tonhöhen), Musik aus/an, genau ein Timer – alles PASS. Klang selbst nicht gehört (kein Audio-Ausgang in der Sandbox).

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
