# Dungeon-Finalisierung (0.99.50–0.99.52)

Stand: 15.12.2026, Version **0.99.52**. Basis: `main` @ 0.99.49 (`31ced4c`).
Branches (gestapelt, am 15.12.2026 ueber PRs #80, #76, #79, #77, #78 auf `main` integriert):

| PR | Branch | Inhalt | Version |
|----|--------|--------|---------|
| 1 | `fix/dungeon-boss-combat` | Echter Bosskampf, persistente Laeufe, Ausstieg, Tod/Wiederaufnahme, Kern-UI | 0.99.50 |
| 2 | `fix/dungeon-ui-iphone` | Panel-Layout (Kopf/Rumpf/Fuss), Timer, Raumbuchstaben, Safe Areas, iPhone quer | 0.99.51 |
| 3 | `test/dungeon-regression` | Node- und Browser-Regression, CI-Eintraege, alte/kaputte Staende | 0.99.52 (Testbasis) |
| 4 | `test/dungeon-boss-3d` | 3D-Rig-/Kamera-Pruefung, 3D/2D-Wechsel, Modell-Fallback | 0.99.52 |
| 5 | `docs/dungeon-finalization` | Diese Doku, Status, Roadmap, iPhone-Liste, Graphify, Screenshots | – |

Die Arbeitspakete PR 1–4 (Bosskampf, Ausstieg, Tod/Resume, UI) sind fachlich eng
gekoppelt und deshalb in einem gemeinsamen Code-PR umgesetzt; Tests, 3D-Pruefung
und Doku folgen als eigene PRs.

## 1. Was geaendert wurde

### Geaenderte Dateien (Code)
- `js/dungeons.js`: Spielstand v2 mit `runs` je Dungeon, wiederaufnehmbare Laeufe, `D.abandon`, `D.bossDefeated`, `D.bossReward`, `D.bossInfo`, `D.bossPhaseAt`, robusteres `D.load` (alte v1/v4-Staende, kaputte Felder), `D.state` mit Bossname, Raetsel-Timer und `bossName`.
- `js/arena3d.js`: Dungeon-Bosse starten mit eigenen HP (`spot.hp` aus dem Dungeonraum) und eigener Arena (`bosses.json`); Bossname in HUD/Intro; Sieg belohnt ueber `SW.DungeonRun.bossWon`; Niederlage meldet `SW.DungeonRun.bossLost`; `A.view()` liefert Bossname, Phaseanzahl und HP fuer die 3D-Ansicht.
- `js/dungeon-run.js`: Bossknopf startet den echten Arenakampf statt `D.hitBoss`; Panel mit Kopf/Rumpf/Fuss, Timeranzeige, Raumbuchstaben inkl. Bossmarke; Verlassen pausiert den Lauf und setzt den Spieler sicher ans Tor; getrenntes zweistufiges Abbrechen; Doppel-Spawn-Schutz; Bruecken `bossWon`/`bossLost`/`onDeath`; Hinweissperre von 1,5 s nach dem Verlassen.
- `js/worldcombat.js`: Tod in der Welt mit aktivem Dungeonlauf pausiert den Lauf (`DungeonRun.onDeath`).
- `3d/js/scene.js`: Rig-Animationen nur einmal je Zustandswechsel (Attack/Hit/Death), `Walk` bei Bewegung, Lock-on-Darstellung bleibt in der Arenawand, `V.state()` um `bossInView`, `bossLockOn`, `bossFootY`, `camY`, `arenaRadius` erweitert.
- `css/main.css`: Dungeon-Panel mit festem Kopf/Fuss, scrollendem Rumpf, Timer-Balken, Raumbuchstaben, Boss-Badge, 44-px-Knoepfen, `env(safe-area-inset-*)` und Querformat-Medienabfrage (max. Hoehe 430 px).
- `js/config.js`, `index.html`: Version 0.99.50 → 0.99.51 → 0.99.52, alle `?v=`-Parameter mitgezogen. `sw.js` liest den Cache-Namen weiter aus `js/config.js`.

### Tests und CI
- `tests/dungeon_boss_runtime.js` (neu): 211 Pruefungen reine Logik.
- `tests/dungeon_boss_fight.py` (neu): 238 Pruefungen im echten Browser (852×393, iPhone-Landscape-Format).
- `tests/dungeon_boss_3d.py` (neu): 61 Pruefungen in 3D/WebGL.
- `tests/dungeon_lifecycle.py`: Bossablauf auf echten Arenakampf umgestellt, 26/26.
- `tests/dungeons_runtime.js`: unveraendert, 240/240.
- `.github/workflows/regression.yml`: neuer Node-Test im Node-Schritt, zwei neue Browser-Schritte.

### Doku und Bilder
- `docs/DUNGEON_FINALIZATION.md` (diese Datei), `PROJECT_STATUS.md`, `GAME_COMPLETION_ROADMAP.md`, `docs/NIGHT_MISSION_IPHONE_TEST.md`.
- `docs/screenshots/01_dungeon_list.png` bis `12_boss_3d_warden_fallback.png` (mit `SHOTS_DIR=docs/screenshots python3 tests/dungeon_boss_fight.py` bzw. `tests/dungeon_boss_3d.py` erzeugt).
- `graphify-out/` per `bash tools/graphify_update.sh` aktualisiert.

## 2. Neuer Bosskampf

Ein Bossraum ist kein Panel-Kampf mehr. Der Knopf **Boss herausfordern** baut aus
`data/bosses.json` und `data/combat.json` einen Dungeon-Spot und startet den
vorhandenen Arenakampf (`SW.Arena` / `SW.Combat`, in 3D mit `3d/js/scene.js`):

```
spot = { id: 'dg:<dungeonId>:<roomId>', type: enemy, title, arena,
         dungeon: true, dungeonId, roomId, hp: room.bossMax }
```

| Dungeon | Bossraum | Boss | Gegner in combat.json | Arena | HP | Phasen | Bossitem |
|---------|----------|------|------------------------|-------|----|--------|----------|
| `bandit_warren` | `b5` Chief's Hall | Bandit Chief | `boss` | `clearing` | 220 | 3 (1 / 0,66 / 0,33) | `nodachi_reaper` |
| `sunken_shrine` | `s5` Hall of the Warden | Ruin Warden | `boss_warden` | `ruins` | 320 | 3 (1 / 0,6 / 0,3) | `tanto_warden` |
| `oni_depths` | `o5` Oni Throne | Cave Oni | `boss_oni` | `oni` | 420 | 4 (1 / 0,75 / 0,5 / 0,25) | `armor_oni` |
| `frost_vault` | `f5` Mist Chamber | Mist Guardian | `boss_mist` | `temple` | 380 | 3 (1 / 0,6 / 0,3) | `katana_moon` |

**Funktionsweise**
- **Eigene HP:** `spot.hp` ist die Raum-HP aus `data/dungeons.json` (kein 1,5-facher Weltboss-Malus). Der Balken im Arenabild zeigt Name, HP und Phasenmarken; im Dungeon-Panel steht derselbe Stand als Text und Balken.
- **Echte Phasen:** Die Phasen sind die Kampfphasen aus `combat.json`. Der Wechsel passiert im echten Kampf bei den HP-Schwellen (`playerHit` in `js/arena3d.js`); jede Phase hat eigene Angriffslisten und hoehere Geschwindigkeit (`phases[].speed`, `.atk`, `.combo`). Der Wechsel setzt den Boss kurz in Stagger (sichtbar, fair) und nutzt danach die neuen Muster. Der Oni hat in den Daten vier Phasen; die vierte ist die staerkste Stufe. Die Phasennamen `charge`/`slam`/`shadowwave` aus `bosses.json` existieren nicht in `combat.json` und werden nicht verwendet.
- **Angriffe und Vorwarnung:** Es gelten die vorhandenen Arenaregeln: Ausholen (`wind`), Trefferfenster, Erholung (`rec`), Blocken, Ausweichen, Guard-Break, Telegraphensektor am Boden, Trefferblitz, Stagger, faire Trefferabstaende (`gap`) und Mindestabstand (1,6). Der Boss bewegt sich, verfolgt den Spieler und verursacht Schaden.
- **Besiegen:** Nur echte Treffer des Spielers senken `hp`. Panel oeffnen, Liste ansehen oder Raum betreten besiegt den Boss nicht.
- **Doppel-Spawn-Schutz:** `DungeonRun.startBossFight()` bricht ab, solange Arena, Combat oder Trials aktiv sind; ein zweiter Aufruf startet keinen zweiten Boss.
- **Belohnung:** Genau einmal je Boss global ueber `D.granted['boss:<bossId>']`: XP, Muenzen und Item aus `bosses.json`, ausgezahlt beim Sieg und in der Arena angezeigt. Seit 0.99.58 liegt die Waffe/Ruestung als sichtbare Bodenbeute im Bossraum und wird erst durch Aufheben ins Inventar gelegt (`docs/LOOT_REWARDS.md`). Abschlussbelohnung des Dungeons kommt weiter aus `dungeons.json` und ist je Dungeon ueber `D.granted[<dungeonId>]` gesperrt. Replay, Neuladen, Tod und mehrfaches Laden zahlen nichts doppelt.
- **Speichern nach dem Sieg:** `bossWon` setzt den Bossraum auf geschafft (`bossHp = 0`, `cleared`) und speichert sofort. Das Panel kehrt nach dem Siegbild zurueck; mit **Dungeon abschliessen** wird die Abschlussbelohnung abgeholt.
- **Lite/Pixel/3D:** Im Stil `lite`/`pixel` laeuft die 2D-Arena, im Stil `3d` die WebGL-Arena mit demselben Simulationszustand. Der Wechsel mitten im Kampf aendert weder HP noch Phase.

### 3D-Modelle und Animationen
- **Cave Oni:** geriggtes `pilot_oni.glb` ueber `SW.Rig3D` mit `Idle`, `Walk`, `Run`, `Attack`, `Hit`, `Death`. `Walk` laeuft bei Bewegung, `Attack` beim Ausholen/Schlag, `Hit` beim Stagger (auch beim Phasenwechsel), `Death` beim Sieg. Einmal-Clips starten nur beim Zustandswechsel (nicht jedes Bild), sonst wuerden sie einfrieren.
- **Ruin Warden / Bandit Chief:** prozedurales Waechter-Modell aus `3d/js/models.js` (`figureKind` → `warden`), kein Rig. Animation ueber Idle-Wippen, Arm-Pivot, Trefferblitz und Sieg-Ausblenden.
- **Mist Guardian:** prozedurales Schattenmodell (`modelKind` → `shadow`, `figureKind` → `shadow`), kein Rig.
- **Fallback-Kette:** Rig (`SW.Rig3D.has(figureKind)`) → prozedurales Modell (`SW.Models.figure`) → Kapsel (`SW.View3D.placeholders.fighter`). Fehlende Ressourcen: kein eigenes Rig fuer Warden/Chief/Mist, kein eigener Oni-Rig fuer andere Bosse; alles dokumentiert und getestet (Waechter-Fallback in `tests/dungeon_boss_3d.py`).
- **Boden/Kollision/Kamera:** Boss-Y bleibt zwischen 0 und 0,03 (Fusshoehe ~0), Boss wird in der Arena geklemmt (`RA - 0,8`), Spieler-Boss-Mindestabstand 1,6, Lock-on-Darstellung bleibt innerhalb `RA - 0,6`, Kamera innerhalb der Arena und auf Augenhoehe 1,5. Die 3D-Lock-on-Reichweite 4,0 ist an die Treffererkennung gekoppelt (Treffer auf 3,8 getestet). Lock-on und freie Kamera zeigen den Boss sichtbar; `V.state().bossInView` prueft die Bildschirmprojektion.

## 3. Dungeon-Ausstieg

Drei klar getrennte Aktionen:

| Aktion | Wirkung | Belohnung | Lauf |
|--------|---------|-----------|------|
| **Dungeon verlassen** | Lauf pausieren, Panel/UI schliessen, Spieler ans Tor | keine | bleibt in `D.runs[id]`, Liste bietet **Fortsetzen** |
| **Dungeon abschliessen** | nur im geschafften letzten Raum, zahlt Abschlussbelohnung einmal, dann wie Verlassen | ja, einmal je Dungeon | `D.done[id]`, `D.granted[id]`; Replay ohne Belohnung |
| **Abbrechen** | zweistufige Rueckfrage in der Liste bei laufendem Lauf, loescht nur `D.runs[id]` | keine | weg; Dungeon nicht als geschafft markiert |

Ablauf **Verlassen**:
1. `D.stop()` sichert den aktuellen Stand in `D.runs[id]` und beendet den aktiven Lauf.
2. Panel schliesst, Engine-Pause `dungeon` wird geloest, Eingabe wird zurueckgesetzt.
3. Spieler wird an einen freien Platz am Dungeon-Tor gesetzt: Kandidaten rund um `World.dungeonGate`, geprueft gegen `World.solidAt`, Terrain (Wasser/Tiefwasser/Meer/Lava) und Kartenrand; Fallback `World.spawn`. Kamera folgt dem Spieler.
4. Der Eingangshinweis bleibt 1,5 s aus, damit nach dem Verlassen keine Dungeon-UI sichtbar ist; danach erscheint er wieder, wenn der Spieler am Tor steht.
5. `SW.Save.save()` schreibt den Stand sofort; nach Neustart zeigt die Liste **Fortsetzen**. Bereits geschaffte Raeume bleiben zu, geloeste Raetsel geloest, eingesammelte Beute nicht erneut abholbar.

## 4. Speichern, Tod und Wiederaufnahme

- **Spielstand v2:** `D.dump()` schreibt `{ v: 2, id, index, complete, rewarded, rooms, puzzles, done, granted, runs }`. `runs` haelt je Dungeon einen Snapshot (Index, Raeume, Raetsel inkl. Timerstand, Boss-HP). Der aktive Lauf wird zusaetzlich unter `runs[id]` gesichert; `id` ist nur bei aktivem Lauf gesetzt.
- **Laden:** `D.load()` akzeptiert alte Staende ohne `runs` (v1/v4-Format mit `id`, `rooms`, `puzzles`, `done`, `granted`), Staende mit `rewarded` ohne `granted` (Belohnung bleibt gesperrt), abgeschlossene Staende ohne Abschlussbelohnung (Liste bietet **Abschluss abholen**, Start synthetisiert den Bossraum als geschafft) und kaputte Felder (Index geklemmt, unbekannte Laeufe verworfen, falsche Typen ignoriert, kein Wurf). Mehrfaches Laden zahlt nichts doppelt.
- **Tod im Bosskampf:** Arena-Niederlage (`state = 'lose'`) zeigt den vorhandenen Todbildschirm mit **Respawn** und **Zurueck zum Menue**. Nach Respawn ruft `Arena.finish()` `DungeonRun.bossLost()` → `D.stop()`; der Boss bleibt unbesiegt mit vollen HP im gespeicherten Lauf, der Raum bleibt offen, bereits geschaffte Raeume und geloeste Raetsel bleiben erhalten. Der Spieler steht am Spawn, Panel und Kampf-UI sind zu, die Engine ist nicht mehr pausiert. Ueber die Liste (**Fortsetzen**) geht es im Bossraum weiter; ein neuer Kampf startet den Boss genau einmal mit vollen HP. Die Bossbelohnung wurde beim Tod nicht verbraucht.
- **Tod in normalen Dungeonraeumen:** Kampf-, Raetsel-, Geheim- und Belohnungsraeume sind weiterhin Panel-Aktionen ohne Spielerschaden; dort kann der Spieler nicht sterben. Ein Tod in der offenen Welt waehrend eines aktiven Dungeonlaufs wird ueber `SW.WCombat.finishDeath` → `DungeonRun.onDeath()` abgefangen und pausiert den Lauf ebenfalls; der Fortschritt bleibt in `runs` erhalten (dokumentierte Grenze, siehe offene Punkte).

## 5. Dungeon-UI

- **Panel:** fester Kopf (Dungeonname, Raum `n/total`, Raumname, Raumart-Badge), scrollender Rumpf, fester Fuss mit **Naechster Raum** / **Dungeon abschliessen** und **Dungeon verlassen**. Hinweis: „Verlassen behaelt den Fortschritt. Belohnungen gibt es nicht doppelt.“
- **Fortschritt:** Raumbuchstaben `E` (Eingang), `K` (Kampf), `?` (Raetsel), `S` (Geheim), `R` (Belohnung), `B` (Boss). Bossmarke rot umrandet, aktueller Raum gelb umrandet, geschaffte Raeume gruen.
- **Raetsel/Timer:** Raetselart, Fortschritt und Fehlversuch werden angezeigt; Zeitraetsel haben Text `Zeit: x.y / limit s` und einen sinkenden Balken (rot unter 34 %). Nach Loesung verschwindet der Timer.
- **Bossraum:** Bossname, `HP/Max`, Phase `n/m`, Bossbalken und Kampfhinweis; Panel zeigt nach dem Sieg `Boss besiegt`.
- **Touch/iPhone quer:** Knoepfe mindestens 44×44 px, `safe-area-inset`-Raender, kompakte Querformat-Regeln (max. Hoehe 430 px), kein horizontaler Ueberlauf; im automatisierten Test bei 852×393 (iPhone-14-Pro-Querformat) geprueft. Panel oeffnet nie ueber dem Titel (Guard auf `title-open`, Szene `world`, offene Dialoge/Menue/Todbildschirm). Schliessen loest die Pause; nach Verlassen ist das Panel zu und der Hinweis kurz aus.

## 6. Tests

Lokal (Node 24, Chromium headless via Playwright 1.66, Python 3.12):

| Test | Ergebnis | Inhalt |
|------|----------|--------|
| `node tests/dungeons_runtime.js` | 240/240 | bestehende Dungeon-Logik, Replay, Timer, kaputte Felder |
| `node tests/dungeon_boss_runtime.js` | 211/211 | Bossdaten/Phasen, Runs, Ausstieg/Abbrechen, Timer, Belohnungen, Tod, alte/kaputte Staende, Mehrfachladen, Replay |
| `node tests/dungeon_boss_runtime.js` + `dungeons_runtime` + `characters_persist` | gruen | siehe CI-Node-Schritt |
| `python3 tests/dungeon_lifecycle.py` | 26/26 | Panel, Betreten, echte Boss-Arena, Sieg, Abschluss, Replay, Neuladen, Verlassen |
| `python3 tests/dungeon_boss_fight.py` | 238/238 | 18 Pflichtablaeufe, echte Klicks, echte Bosskaempfe, Tod/Respawn, Verlassen, Replay, alte/kaputte Staende, Mehrfachladen, Layout 852×393 |
| `python3 tests/dungeon_boss_3d.py` | 61/61 | Oni-Rig (Idle/Walk/Attack/Hit/Death), Boden, Kollision, Kamera, Lock-on/frei, 3D↔2D, Waechter-Fallback |
| `python3 tests/gameplay_e2e.py` | siehe CI/Lauf | bestehende Gameplay-E2E |
| `tests/camera_modes.py`, `tests/rig_world.py` | siehe CI/Lauf | 3D-Kamera und Rigs unveraendert gruen |
| uebrige Node-Suite (`dataload_namespaces`, `characters_persist`, `characters_runtime`, `landmarks_runtime`, `polish_runtime`, `skilltree_runtime_phase24`, `world_life_runtime`, `progression_runtime`, `special_skills_runtime`, `enemy_model_map`) | siehe CI | Teil der GitHub-Actions-Regression |

**18 Pflichtablaeufe in `dungeon_boss_fight.py`:** 1 Betreten, 2 Raum betreten, 3 Raetsel loesen (inkl. Fehlversuch), 4 Gegner bekaempfen, 5 Boss erscheint, 6 Boss greift an (Bewegung, Vorwarnung, Schaden), 7 Spieler trifft Boss, 8 Boss wechselt Phase (echte Schadensschwelle, neue Angriffsliste/Tempo), 9 Boss besiegt, 10 Belohnung vergeben, 11 Bossbelohnung nicht doppelt, 12 Dungeon verlassen, 13 erneut betreten, 14 Fortschritt erhalten, 15 Speichern/Laden, 16 Tod im Bosskampf, 17 Rueckkehr nach Tod, 18 abgeschlossene Raeume bleiben abgeschlossen. Zusaetzlich: alter `dungeons`-Stand im Browser, kaputter Stand (Index 999, falsche Typen), wiederholtes Betreten/Verlassen, mehrfaches Laden, Doppel-Spawn, Doppelbelohnung, Abbrechen zweistufig, Timer-Anzeige.

**Screenshots** (headless Chromium, 852×393): `docs/screenshots/01_dungeon_list.png`, `02_boss_room_panel.png`, `03_boss_victory.png`, `04_boss_cleared_panel.png`, `05_timed_puzzle.png`, `06_death_screen.png`, `07_boss_3d_oni_intro.png`, `08_boss_3d_free_camera.png`, `09_boss_3d_phase2_hit.png`, `10_boss_3d_death.png`, `11_boss_3d_cleared_panel.png`, `12_boss_3d_warden_fallback.png`.

**Nicht geprueft / ehrliche Grenzen:** kein echtes iPhone 14 Pro, kein Safari, keine echte GPU-/Akkulaufzeit; keine echte Geraetedrehung; GitHub-Actions-Volllauf erst nach dem Push (Ergebnis im PR); Headless-Chromium ist kein iOS-Safari.

## 7. Offene Punkte und Entscheidungen

### Entscheidungen
- Boss-HP kommt aus dem Dungeonraum (`room.hp`), nicht aus der 1,5-fachen Weltboss-Skalierung; die Boss-Arena bevorzugt `bosses.json` vor `combat.json`, damit die Dungeon-Arenen passen.
- Bossbelohnung ist global je Boss-ID gesperrt (`boss:<id>`), Abschlussbelohnung je Dungeon-ID (`<id>`); Raumbeute (Geheimraum/Truhe) bleibt Teil des jeweiligen Laufs.
- Abbrechen ist eine eigene zweistufige Aktion in der Liste, nicht Teil von „Verlassen“.
- Der Oni hat vier echte Phasen aus `combat.json` (die vierte ist die staerkste); die uebrigen drei Bosse haben drei.
- `D.hitBoss` bleibt als alte Logikfunktion fuer bestehende Node-Tests erhalten, wird von der UI aber nicht mehr benutzt.
- 3D/2D-Wechsel im Test ueber `SW.Visual.set` (direkter Stilwechsel ohne Ladebildschirm), weil der Bosskampf in beiden Ansichten dieselbe Simulation nutzt.
- Eingangshinweis nach Verlassen 1,5 s gesperrt, damit die Dungeon-UI sofort vollstaendig verschwunden ist.

### Offene Punkte
- **Echtes iPhone 14 Pro / Safari:** nicht geprueft; manuelle Liste in `docs/NIGHT_MISSION_IPHONE_TEST.md` Abschnitt 12/17 und unten.
- **Normale Dungeonraeume:** bleiben Panel-Simulation ohne Spielerschaden; ein Tod dort ist nicht moeglich. Ein Welt-Tod mit aktivem Lauf pausiert ueber den Hook, ist aber kein eigener Dungeon-Kampf.
- **3D-Modelle:** Nur der Oni hat ein Rig. Warden/Chief nutzen das prozedurale Waechtermodell, Mist das Schattenmodell; eigene Rig-Clips fuer diese drei fehlen (Fallback getestet und dokumentiert).
- **Arena-Kamera:** In der Arena gibt es Lock-on und freie Ego-Kamera; die dritte Person der offenen 3D-Welt wird in der Arena nicht angeboten.
- **GitHub-CI/Integration:** Die PRs wurden am 15.12.2026 auf `main` integriert; die `main`-CI-Laeufe waren gruen. Aktueller Stand und Live-Pages-Pruefung: `docs/FINAL_REPORT_09959.md`.
- **Alte Spielstaende:** im Browser als injizierter alter `dungeons`-Block und in Node getestet, nicht mit einem echten Altgeraet-Speicherstand.
- **Audio/Musik:** nicht Teil dieser Aenderung und nicht auf Geraet geprueft.

## 8. Kurze manuelle iPhone-14-Pro-Testliste (Safari, Querformat 852×393)

1. Spielstand mit Version 0.99.52 laden, am Dungeontor den Hinweis antippen: Liste mit 4 Dungeons und Status erscheint; Knoepfe nicht unter Notch/Home-Leiste.
2. Sunken Shrine betreten, Platten falsch und richtig loesen; zwischendurch schliessen und neu laden: geloeste Raeume bleiben zu.
3. Bandit Warren: Zeitraetsel beobachten (Timer sinkt, Balken laeuft) und loesen; Blockraetsel schieben.
4. Bossroom: **Boss herausfordern** antippen; im echten Kampf Angriff/Block/Ausweichen nutzen; pruefen, dass der Boss angreift, HP verliert und die Phase sichtbar wechselt.
5. Boss besiegen: Belohnung erscheint, Panel kehrt zurueck, **Dungeon abschliessen** zahlt die Abschlussbelohnung genau einmal.
6. **Nochmal (ohne Belohnung)** starten und pruefen, dass weder Boss- noch Abschlussbelohnung erneut kommen; neu laden, Liste zeigt „geschafft“.
7. Mitten im Lauf **Dungeon verlassen**: keine Dungeon-UI, Spieler steht frei am Tor, Kamera/Steuerung normal; neu laden, **Fortsetzen** setzt am gleichen Raum mit geschafften Raeumen fort.
8. Im Bosskampf absichtlich sterben: **Respawn** antippen, zurueck in die Welt, Liste **Fortsetzen** → Boss bleibt offen mit vollen HP, alte Raeume zu; Sieg gibt Belohnung nur einmal.
9. In der Liste bei laufendem Lauf **Abbrechen** zweimal antippen: Lauf verschwindet, Dungeon nicht als geschafft markiert.
10. In 3D wechseln und Cave Oni kaempfen: Rig-Animationen (Walk/Attack/Hit/Death), Bodenkontakt, Lock-on und freie Kamera pruefen; im Kampf nach 2D und zurueck nach 3D wechseln, Boss-HP/Phase bleiben.
11. Geraet im offenen Panel drehen (hoch/quer): keine abgeschnittenen Knoepfe, sichere Raender, Dialoge schliessen, nach Verlassen UI weg.
12. Notieren: iPhone-Modell, iOS-/Safari-Version, Datum, Version unten links, alle Fehler mit Screenshot/Konsole.
