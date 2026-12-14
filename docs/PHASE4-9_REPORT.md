# Phasen 4–9: Bestandsaufnahme, Umsetzung und offene Punkte

**Stand:** 14.12.2026  
**Version:** 0.99.35 (`js/config.js`)  
**Basis:** `main` nach PR #54 (`d028873`), Version 0.99.27  
**Branch-Kette:** `feat/phase4-buildings` → `feat/phase5-characters` → `feat/phase6-rpg` → `feat/phase7-world` → `feat/phase8-dungeons` → `feat/phase9-polish`  
**Art:** Sechs aufeinander aufbauende PRs. Jeder Branch enthält alle vorherigen Phasen.

Dieser Bericht trennt drei Dinge sauber:

- **Verdrahtet:** im laufenden Spiel erreichbar, in der Spielschleife oder im Zeichnen angeschlossen.
- **Getestet:** ein tatsächlich ausgeführter Node- oder Daten-Test.
- **Offen:** gebaut, aber noch nicht angeschlossen oder nicht im Browser gesehen.

---

## 1. Repository- und GitHub-Zustand

| Punkt | Zustand |
|---|---|
| `main` | `d028873`, Phase 3 gemergt (PR #54, squash) |
| Version auf `main` | 0.99.27 |
| Version dieser Kette | 0.99.35 |
| Offene PRs vor dieser Arbeit | #54 (jetzt gemergt), #49 (3D-Schuerze, unberuehrt) |
| Remote-Branches | 47, viele davon gemergt |
| CI | `.github/workflows/regression.yml`, 42 Schritte, Node 20 und Chromium |
| Graphify | Karte im Repo; Neubau am Ende dieser Kette noetig, wenn CI sie prueft |
| GitHub Pages | lieferte zuletzt 0.99.20 aus altem Deployment |

Die Angaben aus dem Auftrag (0.99.27, `e2135dc`, PR #54 offen) waren korrekt. PR #54 wurde vor Beginn der Kette gemergt, damit alle Phasen auf `main` aufsetzen.

---

## 2. Gebaeude (Phase 4, 0.99.30)

### 2.1 Vorher vorhanden

- Fuenf Innenraum-Vorlagen in `js/world.js` (`roomFurnishings`): klein, Haus, Halle, Schrein, Hoehle. 52 Raeume in 32 Regionen.
- Prozedurale 3D-Koerper in `3d/js/models.js` (Haus, Halle, Schrein, Huette, Zelt, Hoehle) mit `buildingKind`/`modelSpec`.
- Eigene GLB: `torii`, `shrine`, `windmill`; Registrierung in `models.json`.
- Werkstatt `editor/` mit Export und Reimport.

### 2.2 Neu

- `3d/js/buildings.js`: modularer Baukasten, 14 Typen, ein verschmolzenes Mesh je Gebaeude (Vertexfarben, ein Draw-Call), 820–3344 Dreiecke.
  - Wohnhaus klein, mittel, hoch, chinesisches Blockhaus (2–3 Etagen, Wehrplattform, aussenliegende Treppe), Schmiede (Esse, Amboss, Werkzeugwand), vier Haendlerhaeuser, Tempel, Kloster, Ruinenhaus, Ruinenfestung, Ruinenort, Bergfried.
  - Module: Fundament, Wandfeld mit Fachwerk, Ecke, Fenster, Tuerblatt, Balken, Pfeiler, Boden, Treppe, Gelaender, Sattel-/Walm-/Pagodendach, Innenausstattung.
  - Verwitterung und Verfall deterministisch aus der Saat.
- `data/buildings.json`: 64 Standorte ueber alle 32 Regionen.
- `js/world.js` setzt 44 davon als normale Struktur: Grundriss, Tuer, Innenraum mit Moebeln, Kollision, 2D-Sprite. Alle 14 Typen sind vertreten. Nicht passende Standorte (Wasser, Fels, Weg, anderes Gebaeude) werden uebersprungen.
- 3D zeichnet den Baukasten (`s.btype`), 2D behaelt seine Sprites (house/hall/hut). Damit laufen Pixel, Lite und 3D weiter.

### 2.3 Offen

- Tuerblatt der neuen Gebaeude oeffnet nicht animiert; der Durchgang ist offen, das Blatt bleibt stehen.
- Innenausstattung der neuen Typen nutzt die alten Vorlagen (Haus/Halle/Huette), keine eigenen Schmiede- oder Ladenmoebel.
- Keine Sichtpruefung im Browser. Kollisionshoehe kommt aus dem alten Modell (3,8), nicht aus der Baukastenhoehe.
- Kein GLB-Export der neuen Typen; der Reimport-Test ist deshalb nicht gelaufen.

---

## 3. Charaktere (Phase 5, 0.99.31)

### 3.1 Vorher

- Vier geriggte GLB (Spieler, NPC, Bandit, Oni) mit 20 Knochen und sechs Clips.
- Prozedurale Figuren als Rueckfall, `figureKind` fuer Zuordnung.

### 3.2 Neu

- `js/schedules.js` mit 40 Rollen in 6 Gruppen: Arbeit, Essen, Schlafen, Wandern, Reden, Wache; dazu Schutz bei Regen, Sturm und Schnee. Deterministisch je NPC, Tag und Stunde.
- `js/shops.js` nutzt den Tagesablauf: NPCs gehen zur Arbeitszeit hinein, zum Essen und Schlafen nach Hause, Wachen bleiben draussen. Die alte Zeitregel bleibt Rueckfall.
- `3d/js/rigvariants.js`: Farben und kleine Koerperteile (Kasa, Helm, Kapuze, Schaerpe, Schulterplatte, Scheide, Pack, Stab, Hoerner) an vorhandenen Knochen; 32 NPC-Rollen, 9 Gegnertypen, Spielerfarben aus dem Ruestungsset.
- `data/characters.json`, `data/schedules.json`.

### 3.3 Offen

- Keine neuen Skelett-Clips (Parade, Block, Ausweichen, Interaktion). Die GLB haben weiter sechs Clips.
- Varianten wurden nicht im Browser gesehen.
- NPCs bewegen sich weiter ueber die alten Wegpunkte in `js/shops.js`; die Ankerpunkte aus `schedules.json` werden nur fuer drinnen/draussen genutzt.

---

## 4. RPG-Systeme (Phase 6, 0.99.32)

| System | Vorher | Jetzt | Verdrahtet |
|---|---|---|---|
| Skilltree | 83 Knoten, 4 Zweige | **90** Knoten, 70 passiv / 20 aktiv | ja, datengetrieben |
| Items | 48 | **56**, 8 neue Set-Teile | ja, Inventar/Shop lesen die Daten |
| Setboni | keine | 2 Sets, Bonus bei 2 und 4 Teilen | **nein**, Helfer vorhanden |
| Rezepte | 8 | **14**, 3 Stationen | Daten ja, Stations-Gating **nein** |
| Quests | 86 | **89**, Kette `ronin1-3` | ja, mit Dialogen DE/EN |
| Kombos | keine | 4 Definitionen | **nein** |
| Parade-Fenster | fest im Code | Daten in `progression.json` | **nein** |
| Gegnerphasen | teilweise im Code | Daten fuer 6 Typen | **nein** |

Die neuen Skillknoten nutzen nur Effekte, die der Code schon anwendet. `tests/skilltree_phase24.py` und `tests/skilltree_runtime_phase24.js` wurden auf 90 angepasst. Spezialskills und ihre Questsperren sind unveraendert.

**Wichtigste Luecke:** Die Daten und Helfer fuer Sets, Kombos, Parade und Gegnerphasen sind fertig und getestet, aber Inventar, Kampf und Laden rufen sie noch nicht auf. Das ist der naechste konkrete Schritt in Phase 6.

---

## 5. Welt (Phase 7, 0.99.33)

- **Tiere:** 62 Stueck, sechs Arten, deterministisch je Region; wandern, ruhen, fliehen, Tag/Nacht. 3D-Koerper mit 99–231 Dreiecken, eigene 2D-Silhouetten. In Spielschleife, 2D-Zeichnung und 3D-Szene angeschlossen.
- **Ereignisse:** sieben Arten mit Regions-, Stunden- und Tagesfenster; hoechstens einmal je Art und Tag; Belohnung einmal. In der Spielschleife und 2D angeschlossen.
- **Wetter:** Gewitterblitze, nasse Bodenfarbe, Nebelanstieg, Schneedecke; `state()` fuer UI und Tests. 2D und 3D.
- **Regionen:** unveraendert 32 mit eigener Architektur, Vegetation, Gegnern, Ressourcen und Musik. Die neuen Tiere und Ereignisse sind regional gewichtet.
- **Offen:** keine Sichtpruefung; 3D-Tiere sind einfache Koerper ohne Animation.

---

## 6. Dungeons und Bosse (Phase 8, 0.99.34)

- `js/dungeons.js`: sechs Raumtypen, Tueren bis zur Raeumung zu, fuenf Raetselarten (Platten, Spiegel/Lichtstrahl, Zeitschalter, Schiebe bloecke, Kombination), Belohnung einmal, `dump`/`load` nachsichtig.
- Vier Dungeons mit je sechs Raeumen, zwei Raetseln, Geheim- und Belohnungsraum; nur vorhandene Item-IDs.
- Fuenf Bosse mit je drei Phasen (66 %, 33 %), Telegraph, Schwachstelle, Arena, Belohnung.
- **Nicht verdrahtet:** kein Einstieg in der Welt, keine HUD-Anzeige, keine Bossphasen in `js/arena3d.js`. Die Logik ist vollstaendig getestet, der Anschluss fehlt.

---

## 7. Politur (Phase 9, 0.99.35)

- `js/ambience.js`: 14 Klangbetten nach Region und Stunde, Wetter ueberlagert, stoppt bei Sichtbarkeitswechsel. Nur der vorhandene WebAudio-Synth.
- `js/audio.js`: neue Cues und Klangfarben, API und Stummschaltung unveraendert.
- `css/main.css`: Safe-Area unten, 44-px-Ziele, Banner mit Ellipse, groesserer Dialogtext, Stufe fuer flache Querformate.
- `js/progress.js`: Speicherformat **v4** mit optionalen Feldern `dungeons`, `events`, `wildlife`, `characters`; Migration von v1–v3, vier Wiederherstellungspunkte, `SW.Save.migrate`.
- **Offen:** Ton nicht gehoert, Layout nicht auf dem iPhone gesehen. Echte Geraetepruefung bleibt Pflicht.

---

## 8. Technische Schwachstellen

1. **Zwei Kampfregeln:** `js/worldcombat.js` und `js/arena3d.js` pflegen eigene Werte. Neue Kombos und Phasen muessen beide erreichen.
2. **Zwei Datenformen:** `js/dataload.js` packt Huelle-Dateien mit genau einem Schluessel aus. Weitere Daten muessen diese Regel kennen.
3. **Raumvorlagen sind alt:** neue Gebaeudetypen erben Haus/Halle/Huette. Eigene Moebel fehlen.
4. **Kollisionshoehe:** `registerColliders` nutzt die Hoehe des alten Modells, nicht die des Baukastens.
5. **Chunk-Neuaufbau:** der Baukasten baut je Chunkwechsel neue Geometrie; sie wird gepoolt, aber nicht beim Stilwechsel freigegeben.
6. **Dungeons ohne Einstieg:** Logik und Daten ohne Ort in der Welt sind noch kein Spielinhalt.
7. **Speicher v4:** alte Staende sind getestet, ein echtes Alt-Save aus dem Feld fehlt.
8. **iPhone:** weiterhin kein Geraetetest in dieser Umgebung.

---

## 9. Abhaengigkeiten und Prioritaet

| Schritt | Haengt ab von | Nutzen |
|---|---|---|
| Sets im Inventar anwenden | Phase 6 Daten | Ausruestung wirkt |
| Kombos/Parade im Weltkampf | Phase 6 Daten | Kampf wird tiefer |
| Bossphasen in der Arena | Phase 8 Daten | Bosse werden unterscheidbar |
| ~~Dungeon-Einstieg an Schrein/Hoehle~~ | Phase 8 Logik | erledigt in 0.99.36: Tor beim Startdorf, `js/dungeon-run.js` |
| Eigene Innenraeume fuer Schmiede/Laeden | Phase 4 Baukasten | Innenraeume passen zum Haus |
| Tueranimation der neuen Gebaeude | Phase 4 | Tueren wirken |
| Graphify und Doku | alle | CI gruen, Ueberblick |

Reihenfolge: 1, 4, 3, 2, 6, 5. Erst Wirkung im bestehenden Spiel, dann neue Einstiege, dann Optik.

---

## 10. Umfang und Pruefstand

| Phase | Umfang | Geprueft |
|---|---|---|
| 4 Gebaeude | 1 Modul, 1 Datensatz, 2 Hooks, 2 Tests | Node 1144 + 8 |
| 5 Charaktere | 2 Module, 2 Datensaetze, 2 Hooks | Node 30 |
| 6 RPG | 1 Modul, 6 Datensaetze, 3 Quests | Node 169, Skilltree- und Spezialtests |
| 7 Welt | 3 Module, 2 Datensaetze, 5 Hooks | Node 44 |
| 8 Dungeons | 1 Modul, 2 Datensaetze | Node 233 |
| 9 Politur | 1 Modul, 3 Dateien | Node 20 |

**Nicht gelaufen:** `tools/validate_data.py`, alle Playwright-Tests, Browser-Sichtpruefung, echter iPhone-Test und Graphify. Diese Umgebung hat kein Playwright und kein Geraet. Die CI muss das nachholen.

**Ehrliche Einordnung:** Phase 4 und 7 sind im Spiel sichtbar und angeschlossen. Phase 5 ist angeschlossen, aber nicht gesehen. Phase 6 ist datenseitig fertig, die Wirkung im Kampf fehlt. Phase 8 ist Logik ohne Einstieg. Phase 9 ist vorbereitet, aber nicht auf Hardware geprueft.

---

## 11. Nachtrag 0.99.36 (14.12.2026)

### Ursache der roten Main-CI

Der Schritt `rig_game_validation.py` scheiterte dreimal an derselben Stelle, weil der Spieler im Test nicht sterben konnte. Ursache war keine Zeitfrage, sondern ein Datenfehler beim Laden:

- `js/dataload.js` verschmolz alle 17 Buendeldateien mit `Object.assign(SW.Data, datei)`.
- `data/characters.json` (Phase 5) hat einen eigenen Schluessel `enemies` mit Aussehen (Farbe, Aufsaetze, Masstab). Er kam in `data/index.json` nach `combat.json` und ersetzte die Kampfwerte.
- Zur Laufzeit hatte `bandit` danach kein `atk`, `gap`, `hp`, `dmg`. `foeIdle()` warf bei `d.gap[0]`, also blieben alle Gegner im Zustand `idle` und griffen nie an.
- Ohne Gegnertreffer kein `die()`, kein Death-Clip, kein Todesschleier, kein Respawn: genau die drei roten Pruefungen.

**Behebung:** Jeder Schluessel wird nur einmal gesetzt (erste Datei in `data/index.json` gewinnt), Ueberschneidungen landen in `SW.dataConflicts`. `SW.Data.characters` bleibt als Ganzes lesbar, `SW.Data.enemies` sind wieder die Kampfdaten. Zusatz: `SW.Dungeons.load` stellt `done` auch ohne laufenden Run wieder her.

### Dungeon-Anschluss (Phase 2 des Auftrags)

- Eingang: zwei Torii-Pfosten und ein Balken beim Startdorf, nicht solide; `SW.World.dungeonGate` liegt daneben.
- Interaktion: Hinweis-Knopf in der Naehe, Liste aller vier Dungeons mit Fortschritt, Betreten per Knopf.
- Lauf: eigenes Panel mit Titel, Raum, Auftrag, Punktleiste, Raetselstand, Boss-HP und Bossphase. Die Welt steht still, die vorhandene Engine bleibt unveraendert.
- Raetsel: Knoepfe fuer Platten, Spiegel, Zeitschalter, Bloecke und Kombination; Fortschritt und Fehlschlag kommen direkt aus `js/dungeons.js`.
- Kampf/Geheimnis/Belohnung: Knoepfe fuer Kaempfen, Durchsuchen, Oeffnen; Belohnungen laufen ueber `SW.Inv` und `SW.Char`.
- Boss: Angriffsknopf mit Spielerangriff, HP-Leiste, Phasenanzeige aus `data/bosses.json`.
- Ende: letzter Raum -> Belohnung, zurueck zum Tor, `SW.Dungeons.done` gespeichert. Verlassen ist jederzeit moeglich; der Fortschritt bleibt.
- Speicherung: `SW.Save.touch()` nach jeder Aktion, `dungeons` steht schon im Speicherformat v4; ein Lauf wird nach dem Neuladen fortgesetzt.

### Noch nicht verbundene Systeme (Phase 3 des Auftrags)

| System | Zustand |
|---|---|
| `SW.Progression` (Phase 6) | exportiert, kein Aufrufer: Setboni, Ausruestungsvergleich, Rezepte und Kombos wirken nicht im Inventar, Laden oder Kampf |
| `SW.Schedules.step()` (Phase 5) | nie aufgerufen: NPCs halten keine Tagesablaeufe, nur `state()` wird vom Laden gelesen |
| Speicherfeld `characters` | bleibt leer: `SW.Characters` existiert nicht, `Schedules.dump/load` fehlen |
| `SW.RigVariants.palette2d` | definiert, kein Aufrufer: 2D-Figuren nutzen weiter die alten Farben |
| `SW.Dungeons.draw2d` | definiert, kein Aufrufer: die Anzeige ist jetzt das DOM-Panel |
| Innenraeume der neuen Gebaeudetypen | nutzen den Standard-Hausgrundriss, keine eigenen Moebel |
| Audio/UI (Phase 9) | angeschlossen, aber nur im Browser ohne echtes Geraet geprueft |

