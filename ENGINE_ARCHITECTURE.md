# Samurai Wanderer – Weg zur eigenen Engine

## 3D 0.99.17 – Schuerze im Chunk-Mesh (12.12.2026)

Die Rand-Schuerze eines Chunks ist Teil der Terrain-Geometrie. Jeder Chunk hat genau
ein Mesh und ein Material. Headless (1280x720, SwiftShader): Sichtweite 3
**135 → 117** Draw-Calls, Ganze Karte **214 → 162**. Die Dreiecke bleiben mit
274862 (Sichtweite 3) und 334252 (Karte) ueber dem Budget von 260000; als naechstes
sind Vegetation und Fern-LOD dran. `tests/world099_regression.py` **27/27**,
`tests/device_metrics.py` **14/14**. Kein Geraetetest.

## Messmodus 0.99.16 – echte Geraetewerte (12.12.2026)

**Branch:** `diag/device-metrics-pr` (Basis `engine/phase2-core` 0.99.15) · **Spielversion:** 0.99.16

`js/engine/performance.js` 0.2.0 ist die einzige Messstelle. `3d/js/perf-overlay.js` ist
nur noch eine Bruecke fuer `SW.View3D.perf`. Die Box erscheint in 2D und 3D und zeigt
FPS, Bildzeit, echte Spitze, p95, Draw-Calls, Dreiecke, Heap, Qualitaetsstufe,
Chunks, Ladezeiten und die Touch-Zeit. Der Knopf **JSON** laedt einen Snapshot
(`sw:'metrics', v:1`) mit Geräte-, Lade- und Messwerten herunter.

Echte Frame-Zeit: `Perf.frame` misst die Wanduhr zwischen zwei Bildern. Das alte
`dt` aus `loop.js` ist auf 1/30 gedeckelt und taugt nicht als Spitzenwert. Lange
Bilder ueber 33,4 ms werden gezaehlt; Unterbrechungen ueber 1000 ms (Tabwechsel)
zaehlen als Stall, nicht als Bildzeit. Die eigene Anzeige misst ihre Zeichenzeit
und zieht sie vom naechsten Bild ab; sie zaehlt nicht als Spielbild.

Nicht verfuegbare Werte stehen als `null` mit `reason` im Export. Das betrifft
`performance.memory` (Safari), Canvas-2D-Draw-Calls und die echte Touch-Latenz.
Gemessen wird nur die Zeit vom Pointer-Ereignis bis zum naechsten Spielschritt;
Betriebssystem- und Display-Latenz sind im Browser nicht lesbar.

### Tests

| Test | Ergebnis |
|---|---|
| `tests/device_metrics.py` (neu) | **14/14** |
| `tests/engine_layers.py` | **14/14** |
| `tests/engine_contract.py` | **15/15** |
| `tests/style_switch.py` | **8/8** |
| `tests/context_loss.py` | **5/5** |
| `tests/world099_regression.py` | **26/26** |

## Phase 3–5: Fassaden, Szenen und Stabilisierung – umgesetzt (Stand 0.99.15, 11.12.2026)

**Branch:** `engine/phase2-core` · **Spielversion:** 0.99.15 · **Keine neuen Bibliotheken.**

Phase 3, 4 und der technische Teil von Phase 5 sind auf demselben Branch aufgebaut. Die vorhandenen Systeme bleiben die Ausfuehrung; die neuen Dateien sind duenne Fassaden und ein ECS-Grundgeruest. Es wurden keine Spielobjekte migriert.

### Neue Module

| Modul | Datei | Aufgabe | Anbindung |
|---|---|---|---|
| Qualitaet | `js/engine/quality.js` | Stufe `low/mid/high`, DPR-Grenze, Schatten, Budget fuer Draw/Tri/Heap | `Engine.init` erkennt die Stufe; `main.resize` nutzt `dprCap` |
| Szenen | `js/engine/scenes.js` | `title`, `world`, `interior`, `combat`, `arena` mit Wechsel-Listenern | Titel, Loader, Innenraum, Kampf und Arena setzen den Zustand |
| Weltabfrage | `js/engine/worldquery.js` | `heightAt`, `roomFloorAt`, `solidAt`, `regionAt`, `groundAt`, `navPath` | `player.js` nutzt `active3D` und `groundAt` |
| Physik | `js/engine/physics.js` | Fassade vor Jolt, Collide3D und Kachelkollision | `player.ground3D` fragt `Physics.groundAt` |
| Renderer | `js/engine/renderer.js` | `resize`, `draw`, `pixelPass`, `setMode`, `stats`, `dispose` | `main.js` zeichnet ueber `Renderer`; `World3D.tick` laeuft in der Hauptschleife |
| Eingabe | `js/engine/inputmap.js` | Aktionen auf Tasten abbilden; `down`, `vec`, `snapshot` | `Input.keyDown` als einzige Tastenquelle |
| Assets | `js/engine/assets.js` | `load`, `preload`, `release`, `disposeUnused`, `stats` | Fassade vor `Assets3D`; keine zweite Kopie |
| Audio | `js/engine/audio.js` | `play`, `setVolume`, `setSfx`, `setMusic`, `mood`, `stats` | Fassade vor `SW.Audio` |
| Animation | `js/engine/animation.js` | benannte Clips, Uhr, Ende/Listener | als Engine-System `animation` registriert |
| Performance | `js/engine/performance.js`, `3d/js/perf-overlay.js` | FPS, echte Frame-Zeit, Draw, Tri, Heap, Ladezeiten, Touch; eine Box fuer 2D/3D, JSON-Export | `main.step` speist `Perf.frame`; `Engine.health` liest mit |
| ECS | `js/engine/ecs.js` | Entities, Komponenten, Query, Systeme, Destroy | Grundlage fuer Phase 6; **keine Migration** |

### Verhalten

- **Renderer:** `main.js` ruft nur noch `SW.Renderer.resize`, `draw` und `pixelPass`. Die Fassade leitet an `SW.Render` weiter. Der 3D-Canvas bleibt bei `World3D`.
- **Welt und Physik:** `player.ground3D` nutzt `SW.Physics.groundAt`; darunter liegen `WorldQuery`, Jolt, `Collide3D` und die sichtbare Hoehe. Faellt Jolt aus, bleibt die Hoehe aus `World3D` gueltig. Die Reihenfolge ist dieselbe wie vorher.
- **Szenen:** `Title` setzt `title`, `Loader.switchTo` setzt `world`, ein offener Innenraum `interior`, Kampf `combat`, Arena `arena`. Ein `disposeRoom` setzt nur dann auf `world` zurueck, wenn die Szene wirklich `interior` war.
- **Qualitaet:** Die Stufe wird beim Start erkannt. `dprCap` begrenzt die Canvas-Aufloesung; die 3D-Ansicht behaelt ihre eigene Stufe und Schattenregel. Es gibt keine automatische Umschaltung waehrend des Spiels.
- **Eine Uhr fuer 2D und 3D:** `World3D.drawFrame` ist die reine Bildarbeit. Laeuft `SW.Engine`, ruft `main.step` nach dem Zeichnen `World3D.tick(now)`; es gibt keine zweite Welt-RAF. Nur wenn die Engine nicht laeuft, startet `World3D.show` die eigene RAF als Fallback. Die Arena behaelt ihre eigene Schleife.
- **Kontextverlust:** `World3D` hoert auf `webglcontextlost` und `webglcontextrestored`. Verlust stoppt die Welt und setzt `ready=false`; Wiederherstellung disposed die alte Ansicht und baut sie neu auf. Die alten Context-Listener werden beim Dispose entfernt, damit `forceContextLoss()` nicht den neuen Aufbau abwuergt.
- **ECS:** `SW.ECS` kann Entities und Komponenten halten und Systeme ticken. Spieler, NPCs, Gegner und Objekte bleiben in ihren bestehenden Modulen. Eine Migration ist Phase 6.

### Tests (headless Chromium, 852×393, SwiftShader)

| Test | Ergebnis |
|---|---|
| `tests/engine_layers.py` (neu) | **14/14** – alle Fassaden, Szene, Query, Physik, Input, Assets, Audio, Animation, ECS, Perf |
| `tests/context_loss.py` (neu) | **5/5** – Kontextverlust, Canvas, Wiederaufbau, 962 Collider, keine Fehler |
| `tests/device_metrics.py` (neu 0.99.16) | **14/14** – echte Frame-Zeit, Selbstanzeige, n/a-Werte, 2D/3D, Touch, Ladezeit nach dem 3D-Wechsel, JSON |
| `tests/world099_regression.py` | **26/26** – 3D, Kollisionen, Karte, Innenraum |
| `tests/style_switch.py` | **8/8** – 3D → Dispose → 3D, 962 Collider |
| `tests/regression.py` Teil 8 | **16/16** – 3D, Stilwechsel, Kamera, Klettern |
| `tests/regression.py` Teil 1 | **38/38** – Speichern/Laden, Quests, Inschriften, Karte, UI |
| `node --check` | alle geaenderten JS-Dateien OK |

### Offen und Risiken

- **Keine vollstaendige ECS-Migration.** Das Grundgeruest ist da; die Umstellung von Spieler, NPCs, Gegnern und Objekten bleibt Phase 6 (E1–E7).
- **Die Arena hat weiter eine eigene RAF-Schleife.** Die Welt laeuft in der Hauptuhr; die Arena (`arena3d.js`) ist ein getrennter Modus und bleibt vorerst eigen.
- **Audio, Assets und Animation sind Fassaden.** Die vorhandenen Aufrufe in den Spielmodulen wurden nicht alle umgestellt; das ist Absicht, um Regressionen zu vermeiden.
- **Keine echte Mobile-Messung.** Qualitaetsstufe, DPR und Budget sind gesetzt, aber nicht auf iPhone 14 Pro oder Android gemessen.
- **Chunk-Streaming** bleibt beim vorhandenen Budget (`CAP`, `mapCut`, `chunkLeft`). Es gibt noch keinen adaptiven Abbau bei Ueberschreitung.
- **Fuenf Stilwechsel mit Heap-Messung** fehlen weiterhin; ein Wechsel 3D → 2D → 3D ist getestet.

**Naechster Schritt:** Review und Merge. Danach Phase 6 (ECS-Migration), beginnend mit statischen Objekten; die Arena-RAF kann spaeter folgen.

---

## Phase 2: Engine-Kern – umgesetzt (Stand 0.99.14, 11.12.2026)

**Branch:** `engine/phase2-core` · **Spielversion:** 0.99.14 · **Kein ECS, keine neuen Bibliotheken.**

Phase 1 bleibt als Analyse unveraendert. Dieser Abschnitt beschreibt, was von Phase 2 tatsaechlich im Code steht und was bewusst offen bleibt.

### Umgesetzt

| Baustein | Datei | Verhalten |
|---|---|---|
| Lebenszyklus | `js/engine/core.js` | `SW.Engine` mit `boot`, `ready`, `running`, `stopped`; `check()` prueft Pflichtmodule und meldet fehlende optionale 3D-Module; `error()` sammelt und meldet; `dispose(name)` ruft ein System oder ein gleichnamiges `SW`-Modul auf. |
| Systeme | `js/engine/systems.js` | Geordnetes Register; `game` ist das einzige Spielsystem (Reihenfolge 0). Jeder `update`/`render`-Aufruf hat eine eigene Fehlergrenze. `disposeAll()` fuer Tests/Notfall. |
| Schleife | `js/engine/loop.js` | Genau eine Haupt-RAF. `dt` bleibt auf 1/30 begrenzt, die Uhr zaehlt weiter, `start/stop/restart/resetClock/metrics` sind vorhanden. Der Watchdog ruft `Engine.restart()` statt eine zweite Schleife zu starten. |
| Pause | `js/engine/pause.js` | Stapel aus Gruenden (`loader`, `title`, `menu`, `dialog`, `quests`, `shop`, `inscription`, `combat`, `legacy`). `SW.paused` ist Getter/Setter; `false` entfernt nur `legacy`, nie einen benannten Grund. |
| Start | `js/main.js` | `Engine.init()` vor dem Titel, `Engine.register('game', step)` und `Engine.start()` nach der Definition von `step`. `step(dt, now, time)` bleibt der bestehende Spielschritt. |
| 3D-Dispose | `3d/js/world3d.js` | `dispose()` stoppt RAF, gibt Renderer und Canvas frei, entfernt Resize-/Pointer-Zuhoerer, gibt Chunks, Wasser, Karte, Himmel, Wolken, Partikel, Truemmer, Wetter und Tuerme frei. Geteilte Modellgeometrie aus `models.js`/GLB bleibt im Cache. |
| 3D-Pruefung | `3d/loader.js` | Nach dem Laden werden `World3D.show`, `World3D.dispose`, `Models.prop`, `Collide3D.addBox` und `Assets3D.preloadGLB` geprueft. Fehlt eines, faellt der Stil auf Pixel zurueck. |
| Stilwechsel | `js/main.js` (`Loader.switchTo`) | Beim Verlassen von 3D ruft `SW.Engine.dispose('World3D')`. Ein erneuter Wechsel baut die Welt ueber `setup()` wieder auf. |

**Bewusst nicht in Phase 2:** ECS, Renderer-Fassade, Weltabfrage, Szenenmanager, Audio-Fassade, Quality-Profil und die Zusammenlegung der 3D-RAF mit der Hauptuhr. Das ist Phase 3 bzw. spaeter. **In 0.99.15 sind die Fassaden, das ECS-Grundgeruest und die gemeinsame Uhr fuer 2D/3D dazugekommen; die Arena-RAF bleibt offen.** `js/menus.js` musste nicht angefasst werden, weil der Stilwechsel in `js/main.js` liegt. Eine eigene `errors.js` war nicht noetig; die Fehlergrenze sitzt in `core.js`/`systems.js`.

### Tests (headless Chromium, 852×393, SwiftShader, kein Geraetetest)

| Test | Ergebnis |
|---|---|
| `tests/engine_contract.py` (neu) | **15/15** – Startpruefung, laufende Schleife, stop/start, Pausen-Stapel, `SW.paused`-Kompatibilitaet, Dispose ohne Modul |
| `tests/pause_stack.py` (neu) | **8/8** – Menue und Shop oeffnen/schliessen, benannter Grund bleibt bei `SW.paused=false` |
| `tests/style_switch.py` (neu) | **8/8** – 3D auf, Dispose, Canvas weg, Hauptschleife laeuft, 3D erneut auf, 962 Collider wieder da |
| `tests/world099_regression.py` | **26/26** – 3D, Kollisionen, Karte, keine JS-Fehler |
| `tests/regression.py` Teil 1 | **38/38** – Speichern/Laden, Quests, Inschriften, Karte, UI |
| `tests/regression.py` Teil 6 | **33/33** – Kampf, Bossphasen, Arena-Start |
| `tests/regression.py` Teil 8 | **16/16** – 3D, Stilwechsel, Kamera, Klettern, keine JS-Fehler |
| `tests/dialog_regression.py` | **18/18** – Szene pausiert, Ende oeffnet Menue |
| `tests/shop_ui_regression.py` | **9/9** – Shop, unterbrochener Stilwechsel |
| `node --check` | alle geaenderten JS-Dateien OK |

### Offene Punkte und Risiken

- Die 3D-Welt hatte in Phase 2 eine eigene RAF-Schleife. In 0.99.15 treibt die Hauptschleife sie ueber `World3D.tick`; die Arena behaelt ihre eigene Schleife.
- Fuenf Stilwechsel mit Heap-Messung wurden nicht gelaufen. Ein Wechsel 3D → 2D → 3D ist getestet; ein dauerhaftes Speicherwachstum ist damit nicht bewiesen.
- `World3D.dispose()` gibt geteilte Modellgeometrie absichtlich nicht frei. Das ist richtig fuer den Cache, bedeutet aber, dass der Modell-Cache selbst weiter waechst, wenn neue GLBs nachgeladen werden.
- `forceContextLoss()` kann in manchen Browsern eine Konsolenwarnung erzeugen. Der Canvas wird entfernt; ein echter GPU-Speichertest auf dem iPhone fehlt.
- Kein iPhone-/Safari-Test, keine echte GPU, keine Touch-Pruefung auf Geraet.

**Naechster Schritt:** Phase 2 ist in 0.99.15 von den Fassaden aus Phase 3–5 umgeben. Die gemeinsame 2D/3D-Uhr ist umgesetzt; offen bleiben die ECS-Migration und die Arena-RAF.

---

## Phase 1: Bestandsaufnahme und Architekturplan

Stand: 11.12.2026 · Spielversion **0.99.13** (Phase 1) · Branch `freebuff/26b95f73f07daf1ac964b3e5`

**Grenze dieser Phase:** Nur Analyse. Kein Laufzeitcode geändert. Keine Datei aus `js/`, `3d/`, `editor/`, `css/` oder `data/` angefasst. Dieses Dokument ist neu. PR #46 (UI 0.99.13) bleibt unberührt.

**Methode:** Alle Angaben kommen aus dem Code und aus vorhandenen Messwerten. Wo geschätzt wird, steht „grob“. Die Datei- und Zeilenangaben sind Belege, keine Vermutungen.

---

## 1. Aktuelle Architektur

### 1.1 Kennzahlen

| Bereich | Wert |
|---|---|
| Externe Skripte in `index.html` | 68, feste Reihenfolge, alle `defer` |
| Spielcode `js/` | 11.216 Zeilen, 67 Dateien |
| 3D-Code `3d/` | 6.049 Zeilen, 16 Dateien |
| Editor `editor/js/` | 4.998 Zeilen, eigener Three.js-Baum |
| CSS | 1.305 Zeilen |
| Daten | 9 JSON-Dateien, `data/bundle.js` 168 KB |
| Assets | 66 Dateien, 7,0 MB |
| Vendor | 6,2 MB, alles lokal |
| Tests | 18 Python-Dateien, CI mit etwa 25 Suiten, 40 Minuten Limit |
| Welt | 8000 × 5200 Kacheln, 16-Kachel-Chunks |
| Kollision normal | 962 Körper (gemessen 0.99.12) |
| „Ganze Karte“ | rund 150 Chunks, 183–236 Draw-Calls, rund 300k Dreiecke (VM) |
| Normaler 3D-Blick | 91–100 Draw-Calls, rund 250k Dreiecke (VM) |
| Renderer | 2 Three.js-Renderer, bis zu 3 WebGL-Kontexte |
| Schleifen | 2 `requestAnimationFrame`-Schleifen (Welt + HUD, Arena + HUD) |

### 1.2 Start und Schichten

```
index.html (68 Skripte, feste Reihenfolge)
  config
  → data/bundle.js + dataload
  → 15 Layout-Dateien
  → world.js            baut die Welt schon beim Parsen (world.js:773)
  → player.js, seasons, weather, towers
  → input.js
  → progress, skills, combat, render
  → arena3d.js
  → 3d/loader.js        lädt 3D erst bei Bedarf
  → ui, menus, Inhalte
  → main.js

main.js
  Input.init → UI.init → Combat.init → Save.load → Skills.check
  → Title.show → Loader.boot → startLoop (main.js:362)

3D bei Bedarf
  loader.ensure()
  → 15 Dateien sequenziell
  → preloadGLB mit 9-s-Zeitlimit
  → scene.init()       Arena-Renderer
  → world3d.setup()    Welt-Renderer beim ersten show()
```

Die Skriptreihenfolge ist der einzige Abhängigkeitsvertrag. Es gibt keine Importe, keine Modulprüfung und keine Versionsprüfung zwischen den Teilen. Jedes Modul schreibt in den globalen Namespace `SW`.

### 1.3 Systeme und Aufgaben

| System | Dateien | Aufgabe | Zustand |
|---|---|---|---|
| Start und Schleife | `js/main.js` | Canvas, Resize, iOS-Fixes, Ladeprogramm, eine Hauptschleife | funktioniert, hart verdrahtet |
| Welt | `js/world.js`, `js/layout-*.js` | Terrain, Wege, Objekte, Strukturen, Innenräume, Kollisionsmasken | funktioniert, deterministisch |
| 2D-Renderer | `js/render.js`, `particles2d.js`, `decor.js` | Pixel/Lite, Terrain, Objekte, Figuren, HUD-Overlay | funktioniert, kennt viele Systeme |
| 3D-Welt | `3d/js/world3d.js` | Chunks, Terrain, Requisiten, Häuser, Kamera, Tag/Nacht, Innenraum | funktioniert, großer Hub |
| 3D-Modelle | `3d/js/models.js`, `assets3d.js`, `glb3d.js` | prozedurale Modelle, GLB-Leser, Cache, Varianten | funktioniert, Grenzen bei Animation |
| 3D-Kollision | `3d/js/collide3d.js`, `glbcollide3d.js` | Boxen, Zylinder, Mesh-Dreiecke, GLB-Collider | funktioniert, 2,5D-Grenze |
| Physik | `3d/js/phys3d.js` | Jolt-Höhenfeld, Trümmer | optional, Fallback vorhanden |
| Navigation | `3d/js/nav3d.js` | Recast-NavMesh für Gegner | optional, Fallback A* |
| LOD | `3d/js/lod3d.js` | meshoptimizer für ferne Requisiten | optional, nur Requisiten |
| Effekte | `3d/js/fx3d.js`, `particles3d.js` | Effekseer, Partikelvorrat | Partikel aktiv, Effekseer in der Welt aus |
| Arena | `js/arena3d.js`, `3d/js/scene.js` | Bosskampf-Simulation und WebGL-Ansicht | funktioniert, eigener Renderer |
| Spieler | `js/player.js` | Bewegung, Sprung, Klettern, Kollision | funktioniert, fragt 3D direkt |
| Kampf | `js/combat.js`, `worldcombat.js`, `arena3d.js` | Duell, Weltkampf, Arena | drei getrennte Umsetzungen |
| Eingabe | `js/input.js` plus Listener in 5 Dateien | Joystick, Tastatur, Kampfknöpfe | funktioniert, verteilt |
| UI | `js/ui.js`, `menus.js`, `inventory.js`, `shops.js` | HUD, Menüs, Tabs, Dialoge, Shop | funktioniert, greift in Systeme |
| Fortschritt | `js/progress.js`, `skills.js` | Speichern, Laden, Level, Skills | funktioniert, 15 Systeme |
| Speicher | `js/store.js` | localStorage mit Schutz und Zustand | funktioniert |
| Audio | `js/audio.js` | Musik und Effekte | funktioniert, ohne Busse |
| Daten | `data/*.json`, `bundle.js`, `dataload.js` | Inhalte, ein Bundle, Fallback XHR | funktioniert, Bundle ist Hauptweg |
| Editor | `editor/` | 3D-Editor, GLB-Export, Collider | unabhängig, eigene Three-Kopie |
| PWA | `sw.js`, `manifest.webmanifest` | Netz zuerst, Cache nach Version | funktioniert, Lücken bei Vendor |
| Tests | `tests/`, `tools/` | Regression, Daten, Assets, Layout | breit, Lücken bei 9/10 und Editor |

### 1.4 Abhängigkeiten

```
main.js
 ├─ Input, UI, Combat, Save, Skills, Title, Loader
 └─ Schleife
     ├─ Trials | Combat | offene Welt
     ├─ Player → World.solidAt, World3D.heightAt, Collide3D, Phys3D, Towers
     ├─ WCombat → Kampfdaten, Player
     ├─ Render → World, Player, Combat, Inv, Shop, Shrines, Seals,
     │           Inscriptions, Gather, Decor
     ├─ UI → WCombat, World3D, Seasons, Time
     └─ World3D → rund 20 SW-Module
```

Alles zeigt auf `SW`. Kein Modul deklariert seine Abhängigkeiten. `world3d.js` ist der größte Hub: Es liest Spieler, Welt, Kampf, Inventar, Shop, Schreine, Sammeln, Siegel, Inschriften, Quests, Türme, Wetter, Jahreszeiten, Zeit, Modelle, Assets, Kollision, Physik, Navigation, LOD und Partikel.

### 1.5 Die sieben Fragen

**1. Welche Systeme existieren?**
Die Tabelle in 1.3 nennt sie. Gruppiert: Start/Schleife, Welt, 2D-Renderer, 3D-Welt, 3D-Modelle/Assets, 3D-Kollision, Physik, Navigation, LOD, Effekte, Arena, Spieler, Kampf, Eingabe, UI, Fortschritt/Speichern, Audio, Daten, Editor, PWA, Tests.

**2. Welche Aufgaben übernehmen sie?**
Jede Zeile in 1.3 nennt die Aufgabe. Kurz: `world.js` ist die Wahrheit über die Welt. `player.js` ist die Wahrheit über die Figur. `render.js` und `world3d.js` sind Ansichten. `progress.js` sammelt den Spielstand. `main.js` koordiniert alles.

**3. Welche Systeme hängen voneinander ab?**
- `index.html` ist der Ladereihenfolge-Vertrag.
- `world.js` baut beim Parsen und braucht `config.js` sowie alle Layouts.
- `player.js` braucht `World`, `World3D`, `Collide3D`, `Phys3D`, `Towers`.
- `render.js` braucht 10+ Spielsysteme.
- `world3d.js` braucht fast alles.
- `ui.js` und `menus.js` greifen direkt auf `Loader`, `View3D`, `World3D` zu.
- `arena3d.js` braucht `World`, `Combat`, `Data`; `scene.js` braucht `Arena.RADIUS` schon beim Laden.
- Tests hängen an globalen `SW.*`-Funktionen.

**4. Welche Funktionen sind doppelt?**
| Doppelt | Wo | Bewertung |
|---|---|---|
| Kampf | `combat.js`, `worldcombat.js`, `arena3d.js` | drei Zustandsmaschinen, bewusst getrennt, aber teuer zu pflegen |
| Kamera | `SW.cam`, World3D-Kamera, Arena-Yaw | drei Modelle, keine gemeinsame Schnittstelle |
| Kollision | `World.solidAt`, `Collide3D`, Jolt, Turmwände | vier Boden-/Wandquellen, `player.js` fragt alle |
| Eingabe | `input.js` plus Listener in `combat.js`, `arena3d.js`, `worldcombat.js`, `dialog.js` | keine gemeinsame Aktionsliste |
| Laden | `SW.Loader`, altes `#loading`, Übergang in `visual.js` | drei Wege, ein sichtbarer Bildschirm |
| Partikel | `particles2d.js`, `particles3d.js` | getrennt, aber ähnliche Aufgabe |
| GLB | `glb3d.js` im Spiel, `GLTFLoader` im Editor | zwei Leser, ein Format |
| Modelle | `models.js` im Spiel, `editor/js/building/modules.js` | zwei Modellbibliotheken |
| Three.js | `3d/vendor/three.min.js`, `editor/vendor/three.module.min.js` | zwei Kopien, Editor ist absichtlich unabhängig |
| Daten | `data/*.json`, `bundle.js`, `js/*-data.js` | JSON ist Inhalt, JS sind Texte/Maps; keine echte Doppelquelle |

**5. Welche Systeme sind zu stark gekoppelt?**
- `world3d.js` liest und schreibt Spielzustand. `hookGather` ersetzt `Gather.pick/chop`; `updateFx` setzt `p.jumpFx`/`p.landFx` zurück. Die Ansicht ist damit kein reiner Leser.
- `player.js` entscheidet je nach `World3D.active()` über Sprung, Boden und Kollision. Der Spieler ist an den Grafikstil gekoppelt.
- `main.js` ruft alle Systeme namentlich und in fester Reihenfolge auf.
- `render.js` kennt Combat, Inv, Shop, Shrines, Seals, Inscriptions, Gather, Decor direkt.
- `ui.js` liest WCombat-HP, World3D-Höhe, Seasons und Time.
- `SW.paused` ist ein gemeinsames Boolean. Loader, Menü, Kampf, Quests, Dialog und Shop schreiben es. Es gibt keinen Besitzer und keinen Stapel.
- `models.json` zeigt im Branch auf `test-house-iphone.glb`. Testinhalt liegt im Laufzeitpfad.

**6. Wo gibt es Performance- oder Stabilitätsprobleme?**
- **Chunkwechsel:** `buildProps` scannt bei jedem 16-Kachel-Wechsel das Rechteck `(2 × VIEW × 16)²` synchron. Bei Sichtweite 12 sind das rund 148.000 Kacheln. Dazu kommen `registerColliders` (962 Boxen neu) und `flushGlb` (alle GLB-Klone neu). Das ist der teuerste Pfad.
- **Ganze Karte:** rund 150 Chunks, 183–236 Draw-Calls, rund 300k Dreiecke. Kein Terrain-LOD, keine Zusammenfassung.
- **GLB:** 40 Klone je Sorte, jedes Mesh ein Draw-Call. Ein Haus mit 22 Meshes ergibt 880 Draw-Calls bei voller Auslastung. Es gibt kein globales Budget.
- **Speicher:** `World3D.hide()` stoppt nur die Schleife. Es gibt kein `World3D.dispose()`. Renderer, Chunks, Wasser, Skirts, Texturen, GLB-Klone und Collider bleiben bis zum Neuladen. Der Wechsel 3D → 2D gibt keinen Grafikspeicher frei.
- **Kontexte:** Arena und Welt haben je einen Renderer; Effekseer hat einen dritten Kontext. Auf dem iPhone ist das ein Risiko.
- **Schleifen:** Welt und Arena haben eigene RAF-Schleifen. Die Hauptschleife läuft weiter. Zwei Uhren, zwei `dt`-Berechnungen.
- **Fehler:** `world3d.frame` und `scene.frame` haben kein `try` um den ganzen Frame. Ein Fehler in `buildChunk` oder `buildProps` stoppt die Schleife dauerhaft. `main.js` fängt seinen Frame, die 3D-Schleifen nicht.
- **Physik:** Jolt baut das 64×64-Höhenfeld synchron neu, 4.225 Abtastungen. Recast baut das NavMesh im Hauptthread, höchstens alle 1,2 s.
- **Assets:** `Assets3D.release` kann Geometrie freigeben, die `models.js` weiter aus seinem Cache liefert. Kein Aufrufer nutzt es, aber die Falle steht.
- **Datenstart:** `dataload.js` nutzt im Fallback synchrones XHR. Der Hauptweg über `bundle.js` ist gut; der Fallback blockiert.
- **DOM:** `player.js` und `ui.js` fragen im Frame DOM-Elemente ab. Die Minikarte zeichnet 10×/s, die Karte 3×/s, der POI-Scan läuft jedes Bild.
- **PWA:** `sw.js` sichert `torii.glb`, aber nicht `models.json`, das Testhaus und die Vendor-Dateien. Der erste Offline-3D-Start fällt auf Fallbacks zurück.
- **Editor:** Kein automatischer Test. Die Prüfung „8/8“ testet den Reimport im Editor, nicht die Spielgrenzen.

**7. Welche Komponenten fehlen für eine vollständige Engine-Architektur?**
1. Lebenszyklus und Besitzer für Start, Stopp und Dispose.
2. Eine Uhr und eine Schleife für alle Ansichten.
3. Ein Systemregister mit Reihenfolge und Fehlergrenze.
4. Ein Pausen-Stapel mit Besitzer und Gründen.
5. Ein Szenenmanager für Welt, Arena, Innenraum und Dungeon.
6. Eine Asset-Fassade mit Manifest, Cache, Referenzzählung und Freigabe.
7. Eine einheitliche Weltabfrage für Höhe, Kollision und Navigation.
8. Eine Eingabe-Aktionsliste statt verstreuter Listener.
9. Ein Audio-Bus-System.
10. Eine Animations-Zustandsmaschine.
11. Ein Performance-System mit Budgets und adaptiver Qualität.
12. Eine gemeinsame Qualitätsstufe für 2D, 3D und Arena.
13. Ein Entity-Component-System (ECS) für Spieler, NPCs, Gegner, Beute und Trigger. Kacheln, Terrain und Layoutdaten bleiben Daten.
14. Eine Versions- und Kompatibilitätsprüfung zwischen Editor-GLB und Spiel.
15. Eine Speicherung der Einstellungen im Spielstand.

---

## 2. Bereits vorhandene Engine-Komponenten

| Komponente | Datei | Was schon da ist | Urteil |
|---|---|---|---|
| Ladeprogramm | `js/main.js` `SW.Loader` | Fortschritt, Mindestzeit, Sicherung, Stilwechsel | behalten, vom Kern aufrufen |
| Stilzustand | `js/visual.js` | Pixel/Lite/3D, Listener, Speicherung | behalten, Qualität ergänzen |
| Eingabe | `js/input.js` | Joystick, Tastatur, Vektor | behalten, Aktionsliste ergänzen |
| Speichern | `js/progress.js` | Prüfsumme, Backup, 4 Punkte, Migration v3 | behalten, Einstellungen ergänzen |
| Speicher | `js/store.js` | localStorage mit Schutz | behalten |
| Assets 3D | `3d/js/assets3d.js` | Registrierung, Referenzen, GLB, Fehlerliste | behalten, Besitz klären |
| Kollision 3D | `3d/js/collide3d.js` | Box, Zylinder, Mesh, Raster | behalten, hinter Weltabfrage legen |
| Physik | `3d/js/phys3d.js` | Jolt-Höhenfeld, Trümmer, Fallback | behalten, asynchron entkoppeln |
| Navigation | `3d/js/nav3d.js` | Recast, Fallback A* | behalten, später Worker |
| LOD | `3d/js/lod3d.js` | meshoptimizer, Cache | behalten, auf Häuser erweitern |
| Partikel | `js/particles2d.js`, `3d/js/particles3d.js` | getrennte Vorräte | behalten, gemeinsame Fassade |
| Performance | `3d/js/perf-overlay.js` | FPS, Frame, Draw, Tri, Heap | behalten, für alle Modi öffnen |
| Welt 3D | `3d/js/world3d.js` | Chunks, Streaming, Requisiten, Innenraum | behalten, Lebenszyklus ergänzen |
| GLB-Leser | `3d/js/glb3d.js` | eigener Leser, lokale Dateien | behalten, Grenzen dokumentieren |
| Arena | `3d/js/scene.js` | eigener Renderer, Boss, Waffe | behalten, Renderer teilen prüfen |
| Daten | `js/dataload.js` | Bundle, Fallback, `SW.Data` | behalten |
| Diagnose | `js/main.js` `SW.Diag` | Ereignisprotokoll | behalten, für Engine-Fehler nutzen |
| Debug-Hooks | `mapDebug`, `chunkDebug`, `colliderDebug`, `glbDebug`, `renderInfo` | echte Messpunkte | behalten und ausbauen |

Das Spiel hat also schon viele Engine-Bausteine. Es fehlt nicht die Technik. Es fehlt der **Besitzer**: eine kleine Schicht, die diese Bausteine koordiniert, ohne ihre Aufgaben zu wiederholen.

---

## 3. Was bereits gut gelöst ist

1. **2D und 3D sind getrennt.** `js/` bleibt die Spiellogik, `3d/` ist eine optionale Ansicht. Löschen von `3d/` lässt das Spiel im Pixel-Stil weiterlaufen. Das ist eine gute Engine-Grenze.
2. **Fallbacks sind ernst gemeint.** Jolt, Recast, Effekseer, meshoptimizer und GLB haben Ausfallpfade. Das ist besser als in vielen kleinen Spielen.
3. **Die Welt ist deterministisch.** Layouts, Chunks und Kollision sind aus Daten berechenbar. Das macht Tests und Streaming einfach.
4. **Der Spielstand ist robust.** Prüfsumme, Backup, vier Wiederherstellungspunkte und Migration sind vorhanden.
5. **Die Datenpipeline ist geprüft.** `data/bundle.js` wird im CI neu gebaut; ein Diff bricht den Lauf ab.
6. **Die Tests sind breit.** 18 Python-Dateien, rund 25 CI-Suiten, dazu `world099`, Haus, Höhle, Dialog, Shop, Pickup, Assets und Layout.
7. **Alles ist lokal.** Kein CDN, keine Netzabhängigkeit für Bibliotheken. Das passt zu PWA und iPhone.
8. **Die Skalen sind zentral.** `SW.SCALE` in `js/config.js` ist eine gute Entscheidung.
9. **Der Editor ist unabhängig.** Er teilt nur GLB und `models.json` mit dem Spiel. Kein gemeinsamer Laufzeitcode.
10. **Die Debug-Hooks sind engine-nah.** `renderInfo()`, `chunkDebug()`, `mapDebug()` und `colliderDebug()` liefern echte Zahlen. Darauf lassen sich Budgets bauen.

---

## 4. Was verbessert werden muss

### P0 – vor jeder Engine-Phase

1. **Kein Lebenszyklus.** `World3D.hide()` stoppt nur die Schleife. Renderer, Szenen, Geometrien, Texturen und GLB-Klone bleiben. Das ist auf dem iPhone ein echtes Speicherrisiko.
2. **Pausen-Boolean ohne Besitzer.** `SW.paused` wird von sechs Stellen geschrieben. Ein Dialog, der `false` setzt, kann ein offenes Menü „fortsetzen“.
3. **3D-Start kann still halb fertig sein.** `loader.js` prüft nur, ob `V.init` existiert. Fehlt `world3d.js`, gilt 3D als bereit, die Welt bleibt 2D, der Stil bleibt 3D. Keine Meldung.
4. **Keine Fehlergrenze in den 3D-Schleifen.** Ein Fehler in `buildChunk` oder `buildProps` stoppt die RAF-Schleife dauerhaft.
5. **Testhaus im Laufzeitpfad.** `3d/assets/models/models.json` mappt `house_b` auf `test-house-iphone.glb`. Das muss vor einem Merge weg.

### P1 – Kern und Rendering

6. **Chunkwechsel ist zu teuer.** Voller `buildProps`-Scan, 962 Collider neu, alle GLB-Klone neu. Das braucht Budgets und schrittweise Arbeit.
7. **GLB-Draw-Calls sind unbegrenzt.** 40 Klone je Sorte, ein Draw-Call je Mesh. Auf Mobilgeräten muss ein globales Budget gelten.
8. **Zu viele WebGL-Kontexte.** Arena, Welt und Effekseer haben getrennte Kontexte. Langfristig einen Renderer-Besitzer prüfen; kurzfristig Kontextverlust sauber behandeln.
9. **Asset-Besitz ist unklar.** `Assets3D.release` darf keine Geometrie freigeben, die der Modell-Cache weiter liefert.
10. **Karte hat kein LOD.** 150 Chunks mit drei Meshes je Chunk. Später Terrain zusammenfassen oder grobe Karte und nahe Chunks strikt trennen.
11. **Synchrones XHR im Datenfallback.** Der Hauptweg ist gut; der Fallback sollte wenigstens asynchron oder nur offline genutzt werden.

### P2 – Systeme

12. **Drei Kampfsysteme.** Sie bleiben vorerst. Eine gemeinsame Fassade für Start/Stopp/Ergebnis reicht; keine Zusammenlegung in Phase 2.
13. **Drei Kameramodelle.** Eine Kamera-Fassade mit Modus `2d`, `world3d`, `arena` reicht. Die Berechnungen bleiben, wo sie sind.
14. **Eingabe ist verteilt.** Eine Aktionsliste (`move`, `jump`, `attack`, `menu`, …) und Quellen (Touch, Tastatur, später Gamepad) machen die Listener überflüssig.
15. **Einstellungen fehlen im Spielstand.** Grafik, Audio, Sprache und Sichtweite liegen in eigenen Schlüsseln. Ein Export enthält sie nicht.
16. **Kein Audio-Bus.** Musik, Effekte und Umgebung teilen sich eine Lautstärke. Busse und Fades fehlen.
17. **Keine Animations-Zustandsmaschine.** Figuren sind prozedural. GLB-Skelettanimation wird vom Leser nicht gelesen.
18. **Editor-Schema ist unversioniert.** GLB, `models.json` und Collider-Extras haben keine Versionsnummer und keinen Kompatibilitätstest.
19. **Doku driftet.** `README.md` nennt `config.js` im Root und `combat-data.js`; `3d/README.md` führt Effekseer als aktives Weltsystem; `ASSET_MANIFEST.md` beschreibt einen alten Stand.
20. **Tote Pfade.** Effekseer ist in der Welt seit 0.99.3 aus, das Modul und 2,2 MB Vendor bleiben. `js/layout-mist-transition.js` wird nicht geladen.

---

## 5. Zielarchitektur

### 5.0 Technologie-Check

Alle Bibliotheken liegen lokal. Keine wird ohne Grund getauscht. Die Tabelle sagt, was die Integration leistet und was Phase 2–6 ändern soll.

| Technologie | Version / Umfang | Einbindung | Beurteilung | Maßnahme |
|---|---|---|---|---|
| Three.js | r160, 2 Kopien (Spiel UMD, Editor ESM), je rund 656 KB | `3d/loader.js` lädt die Spielkopie bei Bedarf; Editor nutzt eigene Importmap | sinnvoll; klare Trennung, aber zwei Kopien | Version pinnen, nicht zusammenlegen; Qualitätsprofil für Arena und Welt teilen |
| Jolt Physics | ohne Versionsangabe, 0,95 MB mjs + 2,0 MB wasm | dynamischer Import in `phys3d.js`, Höhenfeld + Trümmer | funktioniert, guter Fallback; aber synchroner Neuaufbau und keine Versionsnotiz | hinter `SW.Physics` legen; Version dokumentieren; später Worker |
| Recast Navigation | 0.44, 0,34 MB wasm + 0,56 MB wasm.mjs | dynamischer Import in `nav3d.js`, 40×40-Feld | funktioniert, Fallback A*; Bau im Hauptthread | hinter `SW.Nav` legen; später Worker; Budget für Bauhäufigkeit |
| Effekseer | v1.70e, 2,2 MB mit Ressourcen | eigener WebGL-Kontext `#fx3d` | integriert, aber in der Welt seit 0.99.3 abgeschaltet; nur Arena (Parade, Staub) | Entscheidung: weiter nutzen oder aus dem Vorabcache nehmen; nicht ausbauen, solange die Welt es nicht zeigt |
| meshoptimizer | 1.3, 68 KB | dynamischer Import in `lod3d.js` | sinnvoll; 55 % Dreiecke für ferne Requisiten, guter Fallback | auf Häuser prüfen; Einsparung messen, nicht raten |
| Eigener GLB-Leser | `glb3d.js`, keine Abhängigkeit | `Assets3D.preloadGLB`, 9-s-Limit | sinnvoll für statische Modelle; keine Animation, kein Draco/Meshopt, 40 Klone, Collider-Grenze 2.000 Dreiecke | behalten; Schema versionieren; Skelettanimation später prüfen, nicht jetzt |

**Ergebnis:** Die Technologien sind passend gewählt. Das Problem ist nicht die Bibliothek, sondern die Nahtstelle: kein Besitzer, kein Budget, kein Lebenszyklus. Deshalb keine neue Bibliothek und kein Wechsel zu einer anderen Engine.

### 5.1 Grundsätze

1. **Kein Rewrite.** Der Spielcode bleibt die Wahrheit. Die Engine koordiniert ihn.
2. **Kein neues Framework.** Keine zusätzliche Bibliothek, kein Bundler, kein Build-Schritt.
3. **`SW` bleibt die öffentliche API.** Tests und Spielcode funktionieren weiter.
4. **Ein Besitzer je Aufgabe.** Uhr, Schleife, Pause, Assets, Eingabe, Audio, Qualität.
5. **Adapter statt Parallelsystem.** Neue Fassaden rufen die vorhandenen Funktionen auf.
6. **Optionale Systeme fallen still aus.** Ein Fehler in Physik, Navigation oder GLB stoppt nie das Spiel.
7. **Jede Phase ist lieferbar.** Nach jeder Phase sind alle Tests grün und das Spiel läuft.

### 5.2 Schichtenbild

```
┌─────────────────────────────────────────────────────────────┐
│ Plattform: iOS/Safari, Android, Desktop-Browser              │
├─────────────────────────────────────────────────────────────┤
│ Engine-Kern                                                 │
│ Uhr · Schleife · Systeme · Pause · Fehler · Qualität · Perf │
├─────────────────────────────────────────────────────────────┤
│ Dienste                                                     │
│ Assets · Eingabe · Audio · Speichern/Einstellungen          │
├─────────────────────────────────────────────────────────────┤
│ Welt                                                        │
│ Weltabfrage · Chunks · Szenen · Physik/Nav-Adapter          │
├─────────────────────────────────────────────────────────────┤
│ Spiel (bestehendes js/)                                     │
│ Spieler · Kampf · Quests · Inventar · NPC · Schreine …      │
├─────────────────────────────────────────────────────────────┤
│ Ansichten                                                   │
│ Render2D · World3D · Arena3D · HUD/Menüs (DOM + Canvas)     │
└─────────────────────────────────────────────────────────────┘
```

Der Kern kennt keine Spielregeln. Das Spiel kennt den Kern nur über `SW.Engine`, `SW.WorldQuery` und die Dienste. Die Ansichten lesen Spielzustand und schreiben ihn nicht.

### 5.3 Zentrale Schnittstellen

| Schnittstelle | Aufgabe | Verhältnis zum Bestand |
|---|---|---|
| `SW.Engine.init(opts)` | Systeme registrieren, Start vorbereiten | neu, dünn |
| `SW.Engine.start()` / `stop()` | Schleife starten/stoppen | ersetzt `startLoop` intern |
| `SW.Engine.update(dt)` | Simulationsschritt | ruft bestehende Updates |
| `SW.Engine.render(alpha)` | Zeichnen | ruft `Render.draw` / `World3D` |
| `SW.Engine.register(name, system, order)` | Systemliste | ersetzt feste Aufrufe |
| `SW.Engine.get(name)` | System holen | für Tests und UI |
| `SW.Engine.pause(reason)` / `resume(reason)` | Pausen-Stapel | ersetzt `SW.paused`-Schreiber |
| `SW.Engine.isPaused()` | Zustand lesen | `SW.paused` bleibt als Getter |
| `SW.Engine.loadScene(id)` | Szene wechseln | Phase 3, nutzt `Loader` |
| `SW.Assets.load(list)` / `progress()` | Assets laden | erweitert `Assets3D` |
| `SW.Assets.release(handle)` | Freigabe | klärt Besitz |
| `SW.WorldQuery.heightAt/solidAt/groundAt/navPath` | Weltabfrage | Adapter über 2D/3D |
| `SW.Input.action(name)` / `axis()` | Aktionen | erweitert `SW.Input` |
| `SW.Audio.bus(name)` / `volume()` | Audio-Mischung | erweitert `SW.Audio` |
| `SW.Save.settings` | Einstellungen im Stand | Erweiterung von `SW.Save` |

Wichtig: `Engine` ersetzt **nicht** `SW.Loader`, `SW.Save` oder `SW.Input`. Er ruft sie auf. Es entstehen keine zweiten Systeme mit derselben Aufgabe.

### 5.4 ECS: Entscheidung und Zielbild

**Entscheidung:** Volles ECS für dynamische Spielobjekte. Nicht in Phase 2. Es kommt als eigene Migration nach Phase 5.

**Umfang:**

- **Im ECS:** Spieler, NPCs, Gegner, Beute, Truhen, Projektile, Trigger, dynamische Requisiten, Spawnpunkte.
- **Kein ECS:** Kacheln, Chunks, Terrain, Layoutdaten, Quests, Inventar, UI. Das bleibt Daten und Spiellogik.
- **Statik:** Strukturen und Innenräume bekommen Entities mit `Static`, `Collider` und `Renderable`. Die Layoutdaten bleiben die Quelle für den Aufbau.

**Zielbild:**

```
SW.ECS
  createWorld()
  spawn(components) -> Entity
  despawn(e)
  add(e, name, data) / remove(e, name) / has(e, name) / get(e, name)
  query(...names) -> Iterator
  system(name, fn, order)
```

- Entity = Zahl + Generation. Kein Objekt je Entity.
- Components = kleine Datenobjekte in Maps. Start lesbar; Typed Arrays erst, wenn eine Messung es verlangt.
- Systems = Bewegung, Kollision, KI, Kampf, Animation, Rendering, Interaktion, Beute, Speichern.
- Feste Schrittfolge, stabile Iteration, deterministisch.
- `uid` bleibt stabil für Quests, Dialoge, Shop und Spielstand. Entity-IDs werden nicht gespeichert.
- `SW.ECS.legacy` bietet alten Systemen die gewohnten Arrays und Objekte, bis eine Domäne umgezogen ist.

**Migration in Stufen. Eine Stufe ist eine Wahrheit, keine zwei:**

| Stufe | Inhalt | Aufwand |
|---|---|---|
| E1 | ECS-Kernel ohne Spielnutzung, Vertragstests | 3–5 Tage |
| E2 | Schatten-Entities für NPCs und Gegner: ECS spiegelt, alte Logik bleibt Wahrheit, Vergleichsmodus | 5–7 Tage |
| E3 | Beute und Truhen: ECS wird Wahrheit, alte Arrays werden Adapter | 4–6 Tage |
| E4 | NPCs und Gegner: ECS wird Wahrheit; Dialog, Shop und Quests über `uid` | 8–12 Tage |
| E5 | Spieler: Bewegung, Kollision und Kampf im ECS | 6–10 Tage |
| E6 | Statik und Innenräume: Entities für Strukturen, Layout bleibt Quelle | 4–6 Tage |
| E7 | Aufräumen, Spielstand v5, alte Pfade entfernen | 4–6 Tage |
| **Gesamt** | | **34–52 Tage** |

**Regeln:**

- Eine Domäne pro PR. Keine Mischung.
- Nach jeder Stufe alle Regressionen plus ein Vergleichstest alte/neue Wahrheit.
- Kein ECS für Terrain. Kein Umbau der drei Kampfsysteme auf einmal.
- Performance messen: ECS darf nicht mehr Draw-Calls oder Allokationen erzeugen.
- Spielstand: Migration v5. Alte Stände lesen, neue schreiben, Export testen.
- Die Arena bleibt bis E5 eine eigene Simulation. Danach nutzt sie dieselben Komponenten, aber ihre Regeln bleiben getrennt.

**Risiko:** Das ist die größte Einzeländerung. Deshalb kommt sie nach Kern, Renderer, Weltabfrage und Assets. Sie läuft nicht parallel zu Phase 2.

### 5.5 Szenen

Heute entscheiden Flags, was läuft: `Visual.mode`, `World3D.active()`, `Combat.active`, `Trials.active`, `s.entered`. Das ist verstreut.

Ziel:

| Szene | Inhalt | Overlays |
|---|---|---|
| `title` | Startbildschirm | — |
| `world` | offene Welt, 2D oder 3D | Menü, Dialog, Shop, Karte |
| `arena` | Bosskampf | HUD, Kampfknöpfe |
| `trial` | Prüfung | HUD |
| `interior` | Innenraum als Unterzustand von `world` | Dialog, Menü |

Der `SceneManager` besitzt den Wechsel, den Ladebildschirm, die Pause und die Ansicht. Er speichert keinen Spielstand; das bleibt `SW.Save`.

### 5.6 Schleife, Pause, Fehler

- **Eine Uhr:** `performance.now()`, `dt` auf 0,25 s begrenzt, Simulation in festen Schritten von 1/60 s, maximal 4 Schritte. Rendering mit Interpolation.
- **Eine RAF-Schleife:** Der Kern besitzt sie. `World3D` und `Arena3D` liefern nur `update`/`render`, keine eigene Schleife.
- **Pausen-Stapel:** `pause('menu')`, `pause('dialog')`, `resume('dialog')`. Erst wenn der Stapel leer ist, läuft das Spiel. `SW.paused` bleibt als Getter für alten Code.
- **Fehlergrenze:** Jedes System wird einzeln aufgerufen. Ein Fehler wird in `SW.Diag` und `console.error` gemeldet, das System wird für diesen Frame übersprungen. Die Schleife läuft weiter.
- **Dispose:** Jede Ansicht hat `dispose()`. Der Kern ruft es beim Szenenwechsel und beim Stilwechsel.

### 5.7 2D und 3D

- Die Simulation bleibt in 2D-Weltkoordinaten. Das ist die Wahrheit für Position, Kollision und Spielstand.
- 3D ist eine Ansicht plus Kollisionsanbieter. Sie liest den Zustand und schreibt ihn nicht.
- Der Wechsel 2D ↔ 3D ändert nur die Ansicht. Spielerposition, Inventar, Quests und Zeit bleiben.
- Die Arena bleibt eine eigene Szene mit eigener Ansicht. Langfristig teilt sie sich einen Renderer-Besitzer mit der Welt; kurzfristig bleiben zwei Renderer, aber mit klarem Lebenszyklus.
- `SW.WorldQuery` entscheidet, welche Kollision gefragt wird: 2D-Kachel, `Collide3D`, Jolt oder Turm. `player.js` fragt nur noch die Fassade.

### 5.8 Assets

- **Ein Manifest** mit Einträgen für Modell, Textur, Audio und Animation. Felder: `id`, `type`, `url`, `optional`, `bytes`, `version`.
- **Ein Loader** mit Fortschritt und Zeitlimit. Er ruft `GLB3D`, `TextureLoader` und `Audio` auf.
- **Ein Besitzer:** Der Loader besitzt die Ressource. Verbraucher bekommen Handles und geben sie zurück. Niemand disposed fremde Geometrie.
- **Cache:** Modelle und kleine Texturen bleiben dauerhaft; große Texturen und seltene GLBs haben LRU und Freigabe.
- **Fehler:** Pflicht-Asset fehlt → Startfehler mit Meldung. Optionales Asset fehlt → Fallback und Warnung.
- **Editor:** `models.json` bleibt der Editor-Vertrag. Es bekommt eine `version` und einen Kompatibilitätstest.

### 5.9 Audio und Animation

- **Audio:** master, music, sfx, ambient. Fade beim Szenenwechsel. Spatial Audio später über `PannerNode`; keine neue Bibliothek.
- **Animation:** Zustandsmaschine je Figur: `idle`, `walk`, `run`, `attack`, `hit`, `dead`. Übergänge mit kurzer Überblendung. Prozedurale Figuren bleiben; GLB-Skelettanimation kommt erst, wenn der Leser sie unterstützt.

### 5.10 Performance und Qualität

- **Messung:** `SW.Perf` mit Ringpuffer: FPS, mittlere und 95-%-Frame-Zeit, Draw-Calls, Dreiecke, Heap, Chunk-Zahl.
- **Budgets (Ziel, auf iPhone 14 Pro zu prüfen):**

| Messgröße | Normal | Ganze Karte |
|---|---|---|
| Draw-Calls | ≤ 120 | ≤ 220 |
| Dreiecke | ≤ 300k | ≤ 350k |
| Frame-Zeit | ≤ 16,7 ms | ≤ 33 ms |
| JS-Heap | ≤ 200 MB | ≤ 250 MB |
| Chunks | Sichtweite | ≤ 160 |

- **Qualitätsprofil:** ein Profil für 2D, 3D und Arena. Es setzt Pixelverhältnis, Schatten, Partikel, Karten-Chunks und GLB-Budget. Gerätestufe einmal bestimmen, nicht in jedem Modul neu.
- **Adaptiv:** Bei 60 langsamen Frames wird zuerst das Pixelverhältnis gesenkt, dann Schatten aus, dann Karten-Chunks reduziert. Nie umgekehrt mitten im Kampf.
- **Map-Modus:** Chunk-Zahl und GLB-Klone deckeln. Die grobe Karte bleibt, die Detailmenge sinkt.

### 5.11 Mobil und offline

- Querformat bleibt das Hauptformat; Touch-Ziele ≥ 44 px; Safe-Area bleibt.
- Alle Bibliotheken bleiben lokal. Kein CDN.
- Der Service Worker sichert zusätzlich `vendor/` und die benutzten GLBs. Der erste Offline-3D-Start muss funktionieren.
- Nach dem Stilwechsel wird der alte Renderer freigegeben. Kein Kontext-Leak.
- `webglcontextlost` wird behandelt: Schleife stoppen, Kontext neu aufbauen, einmal neu zeichnen.
- Keine Desktop-Annahme. Tastatur ist ein Bonus, kein Pflichtweg.

---

## 6. Vorgeschlagene Ordnerstruktur

Die vorhandene Struktur bleibt. Es wird nichts verschoben. Neue Dateien kommen in einen kleinen Ordner `js/engine/`. Das hält `js/` flach und vermeidet eine zweite Parallelwelt.

```
js/
  engine/
    core.js          Namespace, Startvertrag, Konfiguration
    loop.js          Uhr, RAF, fester Schritt
    systems.js       Register, Reihenfolge, Fehlergrenze
    pause.js         Pausen-Stapel
    errors.js        Fehlermeldung, Diagnose
    quality.js       Gerätestufe, Budgets
    perf.js          Messung
    assets.js        Manifest, Cache, Freigabe (Fassade)
    input.js         Aktionsliste (Fassade über SW.Input)
    audio.js         Busse (Fassade über SW.Audio)
    save.js          Einstellungen im Spielstand
    world-query.js   Höhe, Kollision, Navigation
    render.js        Renderer-Fassade
    scenes.js        Szenen (Phase 3)
    adapters/
      render2d.js
      render3d.js
      arena.js
      physics.js
      nav.js
  *.js               Spiel und Inhalt, unverändert
3d/
  loader.js
  js/*               Ansicht, Physik, Navigation, unverändert
  assets/models/     GLB + models.json
editor/              eigenes Werkzeug, unverändert
data/                JSON + Bundle
vendor/              lokale Bibliotheken
tests/ tools/ extra/ unverändert
```

**Ladereihenfolge:** `core.js` nach `config.js`. Die Adapter nach ihren Zielsystemen, `main.js` bleibt zuletzt. Neue Dateien bekommen `?v=` wie alle anderen.

**Regeln für Dateien und Cache:**

- `extra/` bleibt Archiv. `index.html`, `sw.js`, `3d/loader.js` und der Editor laden nichts daraus.
- Jede neue Laufzeitdatei bekommt `?v=` in `index.html` und einen Eintrag in `sw.js`.
- `sw.js` sichert zusätzlich `vendor/`, `3d/assets/models/models.json` und die benutzten GLBs.
- Importpfade bleiben relativ. Kein führendes `/`, kein CDN.

**Nicht tun:**

- `js/` nach `engine/` verschieben.
- `3d/` in den Kern ziehen.
- Editor und Spiel zusammenlegen.
- Einen Bundler einführen.

---

## 7. Migrationsplan in Phasen

Jede Phase hat ein Ziel, kleine Schritte, Tests und eine Abbruchbedingung. Keine Phase ändert Spielregeln.

### Phase 2 – Engine-Kern

**Status (11.12.2026): umgesetzt in 0.99.14.** Abweichungen vom Plan: vier Dateien statt fuenf (`errors.js` entfiel), `menus.js` blieb unberuehrt (Dispose sitzt in `main.js`/`Loader.switchTo`). In 0.99.15 treibt die Hauptschleife die 3D-Welt ueber `World3D.tick`; nur die Arena hat noch eine eigene RAF. Details und Testergebnisse stehen am Anfang dieses Dokuments.

**Ziel:** Ein Besitzer für Start, Schleife, Pause, Systeme und Fehler. Ein Dispose für die 3D-Ansicht.

**Schritte:**

1. **2A – Startvertrag.** `js/engine/core.js` prüft nach `DOMContentLoaded`, ob die Pflichtmodule da sind. Fehlt ein optionales 3D-Modul, fällt der Stil auf Pixel zurück und zeigt eine Meldung. Keine Verhaltensänderung bei vollständigem Laden.
2. **2B – Uhr und Schleife.** `loop.js` übernimmt `requestAnimationFrame`, `dt` und die Teilschritte. `main.js` ruft zuerst nur `Engine.start()`; die bestehende `step()`-Funktion bleibt als System.
3. **2C – Pausen-Stapel.** `SW.paused` wird ein Getter auf `Engine.isPaused()`. Loader, Menü, Dialog, Shop, Kampf und Quests rufen `pause(reason)`/`resume(reason)`. `SW.paused = true` bleibt als Kompatibilitäts-Setter.
4. **2D – Systemregister.** Die festen Aufrufe in `main.js` werden in eine geordnete Liste verschoben. Reihenfolge und Verhalten bleiben gleich.
5. **2E – Fehlergrenze.** Jeder Systemaufruf bekommt `try/catch` und eine Meldung in `SW.Diag`. Die Schleife läuft weiter.
6. **2F – 3D-Dispose.** `World3D.dispose()` gibt Renderer, Chunks, Wasser, Skirts, Texturen, GLB-Klone, Collider, Listener und RAF frei. `menus.js` ruft es beim Stilwechsel.
7. **2G – Boot-Prüfung 3D.** `loader.js` prüft nach dem Laden jedes Pflichtmodul (`World3D`, `Models`, `Collide3D`). Fehlt eines, wird 3D nicht als bereit gemeldet.

**Dateien:** `js/engine/*` (neu), `js/main.js`, `3d/loader.js`, `3d/js/world3d.js`, `js/menus.js`, `js/progress.js` (nur falls Pause/Setting berührt), `index.html` (neue Skripte), `sw.js` (neue Dateien), Tests.

**Tests:**

- `tests/regression.py` Teile 1–10.
- `tests/world099_regression.py`, `house_entry`, `cave_entry`, `dialog`, `shop_ui`, `pickup`.
- Neu: `tests/engine_contract.py` – `Engine`, Register, eine Schleife, Pause-Stapel, Dispose, 3D-Fehlerpfad.
- Neu: `tests/pause_stack.py` – Menü + Dialog + Shop gleichzeitig; Schließen in falscher Reihenfolge lässt das Spiel pausiert.
- Neu: `tests/style_switch.py` – 2D → 3D → 2D, Position/Inventar/Quest bleiben, Heap wächst nicht dauerhaft.

**Fertig, wenn:** alle alten Tests grün, Pause-Test grün, 3D → 2D → 3D fünfmal ohne Speicherwachstum, fehlendes `world3d.js` führt zu Pixel + Banner, keine neuen Draw-Calls.

**Aufwand:** grob 4–6 Personentage.

### Phase 3 – Rendering und Welt

**Ziel:** Eine Renderer-Fassade, eine Weltabfrage, ein Szenenmanager, feste Budgets.

**Schritte:**

1. **Renderer-Fassade.** `SW.Renderer` mit `resize`, `draw`, `setQuality`, `dispose`. Backends: `Render2D`, `World3D`, `Arena3D`. Keine Zusammenlegung der Renderer.
2. **Weltabfrage.** `SW.WorldQuery` mit `heightAt`, `solidAt`, `groundAt`, `roomFloorAt`, `navPath`. `player.js` fragt nur noch die Fassade.
3. **Szenenmanager.** `title`, `world`, `arena`, `trial`, `interior` als Unterzustand. Wechsel über `Loader`; Pause und Ansicht gehören zur Szene.
4. **Qualitätsprofil.** `tier`, Pixelverhältnis, Schatten, Partikel, Karten-Chunks und GLB-Budget an einer Stelle. Welt und Arena teilen es.
5. **Chunk-Budget.** `buildProps` schrittweise oder auf einen Radius begrenzen; Collider nur bei Strukturänderung neu bauen; GLB-Klone deckeln.
6. **Karte.** Chunk-Zahl und Draw-Calls messen; bei Überschreitung den Ring oder die Detailstufe senken.
7. **Kontextverlust.** `webglcontextlost` in Welt und Arena: Schleife stoppen, einmal neu aufbauen, Meldung.

**Tests:** bestehende Suiten; neu `render_budget.py` (Draw/Tri/Heap), `scene_switch.py` (Welt/Arena/Innenraum), `quality_profile.py` (Stufen), `context_loss.py` (simuliert Verlust).

**Fertig, wenn:** normal ≤ 120 Draw-Calls, Karte ≤ 220, fünf Stilwechsel ohne Heap-Wachstum, Szenenwechsel ohne doppelte Schleife, alle alten Tests grün.

**Aufwand:** grob 7–10 Personentage.

### Phase 4 – Weitere Systeme

**Ziel:** Eingabe, Assets, Audio, Animation, Physik/Navigation und Performance hinter klaren Fassaden.

**Schritte:**

1. **Eingabe:** Aktionsliste und Quellen. `input.js` bleibt die Touch-/Tastaturquelle; Kampf- und Dialog-Listener werden zu Aktionen. Gamepad später.
2. **Assets:** Manifest, Fortschritt, Cache, Referenzzählung, Freigabe. `Assets3D` wird erweitert, nicht ersetzt. `release`-Falle beheben.
3. **Audio:** Busse, Fade, Lautstärke. Keine neue Bibliothek.
4. **Animation:** Zustandsmaschine für Spieler, NPC und Gegner. Prozedurale Figuren zuerst; GLB-Skelett später.
5. **Physik/Navigation:** Adapter `SW.Physics` und `SW.Nav`. Jolt/Recast bleiben optional. Langfristig Worker, kurzfristig Budgets.
6. **Performance:** `SW.Perf` für alle Modi, Budgets, adaptive Qualität, Overlay auch in 2D.
7. **Speichern:** Einstellungen in den Spielstand, Migration v4, Export enthält Grafik/Audio/Sprache.

**Tests:** je System ein Fallback-Test (Datei fehlt → Spiel läuft), ein Vertragstest und die alten Suiten. Neu: `asset_cache.py`, `input_actions.py`, `audio_bus.py`, `animation_state.py`, `save_settings.py`.

**Fertig, wenn:** jedes optionale System ohne Datei ausfällt, ohne das Spiel zu stoppen; Einstellungen überleben Export/Import; Asset-Cache hat keine Lecks.

**Aufwand:** grob 10–15 Personentage.

### Phase 5 – Stabilisierung

**Ziel:** Release-Reife, mobile Messung, Offline, Doku.

**Schritte:**

1. Alle Regressionen, inklusive Teil 9/10, im CI.
2. iPhone-/Safari-Test: 2D, Lite, 3D, Touch, Karte, Innenraum, Stilwechsel, Speichern, Offline.
3. Performance-Messung auf Gerät; Budgets anpassen.
4. Speicherleck-Test über 10 Stilwechsel und 10 Szenenwechsel.
5. Offline-Erststart im 3D-Stil.
6. Doku aktualisieren: `README.md`, `3d/README.md`, `PROJECT_STATUS.md`, `ASSET_MANIFEST.md`.
7. Testhaus und tote Pfade entfernen; Entscheidung zu Effekseer dokumentieren.

**Fertig, wenn:** iPhone-Test grün, Offline-Erststart grün, CI grün, Doku stimmt, keine Testdaten im Laufzeitpfad.

**Aufwand:** grob 4–6 Personentage.

### Phase 6 – Volles ECS

**Ziel:** Spieler, NPCs, Gegner, Beute und Trigger über ein ECS verwalten. Kein Rewrite des Terrains, keine Big-Bang-Migration.

**Schritte:**

1. **E1 – Kernel.** `SW.ECS` mit Entities, Components, Queries und Systems. Noch kein Spielsystem nutzt es. Vertragstests.
2. **E2 – Schatten.** NPCs und Gegner werden gespiegelt. Jede Änderung wird im Vergleichsmodus geprüft. Die alte Logik bleibt Wahrheit.
3. **E3 – Beute und Truhen.** Erste echte Domäne. Alte Arrays werden Adapter. Pickup-, Truhen- und Speichertests.
4. **E4 – NPCs und Gegner.** ECS wird Wahrheit. Dialog, Shop, Quests und Tagesablauf laufen über stabile `uid`s. Weltkampf bleibt in seiner Zustandsmaschine, liest aber ECS-Daten.
5. **E5 – Spieler.** Bewegung, Kollision und Kampf werden Komponenten und Systems. 2D und 3D bleiben Ansichten.
6. **E6 – Statik und Innenräume.** Strukturen werden Entities. Die Layoutdaten bleiben die Quelle für den Aufbau.
7. **E7 – Aufräumen.** Alte Pfade entfernen, Spielstand v5, Doku, alle Regressionen.

**Tests:** `ecs_contract`, `ecs_shadow_compare`, `ecs_pickup`, `ecs_npc_quest`, `ecs_player_move`, `ecs_save_v5`, dazu alle bestehenden Suiten nach jeder Stufe.

**Fertig, wenn:** jede Domäne genau eine Wahrheit hat, alle alten Tests grün sind, der Spielstand alte und neue Stände liest, und die Draw-Calls nicht steigen.

**Aufwand:** grob 34–52 Personentage.

**Gesamt:** grob 59–89 Personentage, etwa 12–18 Wochen für eine Person. Das ist eine Schätzung, keine Zusage.

---

## 8. Risiken und mögliche Regressionen

| Risiko | Wahrscheinlichkeit | Wirkung | Gegenmaßnahme | Prüfung |
|---|---|---|---|---|
| Skriptreihenfolge bricht | mittel | hoch | Startvertrag, keine Dateiverschiebung | `engine_contract` |
| Pause-Verhalten ändert sich | hoch | mittel | Stapel + Kompatibilitäts-Getter, Tests mit zwei Overlays | `pause_stack` |
| 3D-Optik ändert sich | mittel | mittel | A/B-Screenshots, keine Materialänderung in Phase 2 | Sichtprüfung + Tests |
| Speicherleck auf iPhone | hoch | hoch | `dispose`, Kontextverlust, 5×-Wechsel-Test | `style_switch` |
| Karte ruckelt weiter | mittel | hoch | Budgets, Chunk-Deckel, adaptive Qualität | `render_budget` |
| GLB-Draw-Calls explodieren | mittel | hoch | globales Budget, Klon-Deckel, Merge prüfen | `render_budget` |
| Asset-Freigabe zerstört Modell | niedrig | hoch | ein Besitzer, keine Fremd-Dispose | `asset_cache` |
| Spielstand bricht | niedrig | hoch | Migration v4/v5, alte Schlüssel behalten | `save_settings` + Teil 1 |
| ECS: doppelte Wahrheit | hoch | hoch | Schattenmodus, eine Domäne pro PR, Vergleichstest | `ecs_shadow_compare` |
| ECS: Quest-/NPC-Verknüpfung bricht | mittel | hoch | stabile `uid`, Migration v5, Dialog-/Quest-Tests | `ecs_npc_quest` |
| ECS: mehr Allokationen als vorher | mittel | mittel | einfache Maps, Messung, Budget | `ecs_contract` + Perf |
| Testhaus bleibt im Branch | sicher | hoch | vor Merge entfernen | PR-Checkliste |
| CI wird zu lang | mittel | mittel | Jobs teilen, Cache, nur geänderte Suiten | CI-Laufzeit |
| Editor und Spiel driften | mittel | mittel | `models.json` versionieren, Kompatibilitätstest | Editor-Test |
| Zwei Three-Kopien | sicher | niedrig | Version pinnen, nicht zusammenlegen | Doku |
| Effekseer bleibt tot | sicher | niedrig | nutzen oder aus dem Vorabcache nehmen | Entscheidung |
| iOS-Viewport-Hacks brechen | mittel | hoch | nicht anfassen; später in Plattformmodul | iPhone-Test |

---

## 9. Aufwand und Prioritäten

| Priorität | Aufgabe | Phase | Nutzen | Aufwand |
|---|---|---|---|---|
| P0 | Pausen-Stapel | 2 | verhindert „Spiel läuft hinter Menü“ | S |
| P0 | 3D-Dispose | 2 | Speicher auf iPhone | M |
| P0 | Startvertrag + 3D-Modulprüfung | 2 | kein stilles Halb-3D | S |
| P0 | Fehlergrenze | 2 | ein Fehler stoppt nicht das Spiel | S |
| P0 | Testhaus entfernen | vor Merge | kein Testinhalt live | S |
| P1 | eine Uhr / eine Schleife | 2 | stabiles `dt`, weniger Ruckeln | M |
| P1 | Renderer-Fassade | 3 | klare Ansichtsgrenze | M |
| P1 | Weltabfrage | 3 | Spieler nicht mehr an 3D gekoppelt | M |
| P1 | Qualitätsprofil + Budgets | 3 | mobile Stabilität | M |
| P1 | GLB-/Chunk-Budget | 3 | Draw-Calls senken | M |
| P2 | Szenenmanager | 3 | klare Zustände | L |
| P2 | Asset-Fassade | 4 | Cache, Freigabe, Offline | L |
| P2 | Eingabe-Aktionen | 4 | weniger Listener, Gamepad-fähig | M |
| P2 | Audio-Busse | 4 | Musik/SFX getrennt | S |
| P2 | Animation | 4 | Figuren vereinheitlichen | L |
| P2 | ECS-Kernel | 6 | Grundlage, noch ohne Spielnutzung | L |
| P2 | ECS-Schatten + Beute | 6 | Vergleich, dann erste Domäne | L |
| P3 | ECS NPC/Gegner/Spieler | 6 | einheitliche Verwaltung | XL |
| P3 | ECS-Statik + Aufräumen | 6 | alte Pfade raus | L |
| P3 | Skelettanimation | später | GLB-Figuren | L |
| P3 | Worker für Physik/Nav | später | weniger Ruckeln | L |
| P3 | Spatial Audio | später | Atmosphäre | M |

„S“ = 1–2 Tage, „M“ = 3–5 Tage, „L“ = 6–10 Tage, „XL“ = mehr. Grobe Werte.

---

## 10. Empfehlung

**Ja, beginnen – aber klein und in dieser Reihenfolge.**

1. **Zuerst PR #46 abschließen.** Der iPhone-Test steht aus. Das Testhaus muss raus. Erst danach ist `main` ein sauberer Ausgangspunkt.
2. **Dann einen eigenen Branch `engine/phase2-core` von `main`.** Nicht auf dem UI-Branch weiterbauen. Kein direkter Commit auf `main`.
3. **Phase 2A–2G in einem kleinen PR.** Kern, Pause, Dispose, Startvertrag, Fehlergrenze, Tests. Keine Dateiverschiebung, keine neuen Bibliotheken, keine Spielregeländerung.
4. **Nach grünen Tests und einem kurzen Review: Phase 3.** Erst dann Renderer-Fassade und Weltabfrage.
5. **Volles ECS ist entschieden – aber erst nach der Stabilisierung.** Phase 2–5 bleiben wie geplant. Danach Phase 6 mit E1–E7: Kernel, Schatten, Beute, NPCs/Gegner, Spieler, Statik, Aufräumen. Kein Big-Bang, eine Domäne pro PR, nach jeder Stufe alle Regressionen. Das kostet grob 34–52 Tage extra.
6. **Keine neuen Bibliotheken.** Three.js, Jolt, Recast, Effekseer, meshoptimizer und der eigene GLB-Leser bleiben. Die Aufgabe ist Integration, nicht Auswahl.
7. **2D bleibt der Referenzpfad.** 3D ist eine Ansicht mit eigenem Lebenszyklus. Fällt 3D aus, läuft das Spiel weiter.

**Erster konkreter PR (Phase 2):**

- `js/engine/core.js`, `loop.js`, `systems.js`, `pause.js`, `errors.js`
- Änderungen in `js/main.js` (Start, Schleife, Pause), `3d/loader.js` (Modulprüfung), `3d/js/world3d.js` (Dispose), `js/menus.js` (Dispose beim Wechsel)
- neue Tests: `engine_contract`, `pause_stack`, `style_switch`
- `index.html` und `sw.js` um die neuen Dateien ergänzen
- `PROJECT_STATUS.md` mit Phase, Tests und offenen Punkten

**Abbruchkriterium:** Wenn eine Phase die bestehenden Regressionen rot macht und der Fehler nicht innerhalb eines Tages behoben ist, wird die Phase zurückgerollt. Die alte Schleife bleibt bis dahin lauffähig.

---

## Anhang A – Messwerte, die als Budget gelten

| Messung | Quelle | Wert |
|---|---|---|
| Normaler 3D-Blick | `PROJECT_STATUS.md`, 0.99.9 | 91–100 Draw-Calls, 249.688–256.022 Dreiecke |
| Ganze Karte | `PROJECT_STATUS.md`, 0.99.13 | 183–236 Draw-Calls, rund 300k Dreiecke, 152 Chunks |
| Kollision normal | `PROJECT_STATUS.md`, 0.99.12 | 962 Körper (`world:587`, `world-roof:375`) |
| GLB-Haus | `PROJECT_STATUS.md`, 0.99.12 | 22 Meshes, 732 Dreiecke, 6 Collider |
| Karte | `PROJECT_STATUS.md`, 0.99.13 | Canvas 667×297 in Panel 691×393 (852×393) |
| Tests | `PROJECT_STATUS.md`, 0.99.13 | Teil 1 38/38, Teil 3 26/26, 7+8 19/19, 9 22/22, 10 14/14, world099 26/26 |
| CI | `.github/workflows/regression.yml` | rund 25 Suiten, 40 Minuten Limit |

## Anhang B – Dateien, die Phase 2 voraussichtlich berührt

| Datei | Änderung | Risiko |
|---|---|---|
| `js/main.js` | Start, Schleife, Pause, Fehlergrenze | mittel |
| `js/engine/*.js` | neu | niedrig |
| `3d/loader.js` | Modulprüfung, Fehlerzustand | niedrig |
| `3d/js/world3d.js` | `dispose()`, keine eigene Schleife | mittel |
| `js/menus.js` | Dispose beim Stilwechsel | niedrig |
| `index.html` | neue Skripte, `?v=` | niedrig |
| `sw.js` | neue Dateien vorab sichern | niedrig |
| `tests/engine_contract.py` | neu | niedrig |
| `tests/pause_stack.py` | neu | niedrig |
| `tests/style_switch.py` | neu | niedrig |
| `PROJECT_STATUS.md` | Phase, Tests, offene Punkte | niedrig |

**Nicht in Phase 2:** `js/world.js`, `js/render.js`, `js/player.js`, `js/combat.js`, `js/worldcombat.js`, `js/arena3d.js`, `3d/js/scene.js`, `3d/js/models.js`, `3d/js/glb3d.js`, `editor/`. Sie bleiben unangetastet.

**Nachtrag 0.99.14:** Umgesetzt wurden `js/engine/core.js`, `systems.js`, `pause.js`, `loop.js`; `js/main.js`, die Pause-Schreiber in `ui.js`, `combat.js`, `dialog.js`, `title.js`, `quests.js`, `shops.js`, `inscriptions.js`, `arena3d.js`; `3d/loader.js`, `3d/js/world3d.js`, `3d/js/particles3d.js`, `3d/js/phys3d.js`, `js/weather.js`; die drei neuen Tests. `js/menus.js` und `js/world.js` blieben unveraendert.

---

## Anhang C – Kurzantwort auf die sieben Fragen

1. **Systeme:** 22 Gruppen, von Welt und Renderer bis Editor und PWA.
2. **Aufgaben:** Weltdaten, Simulation, Ansicht, UI, Fortschritt, Assets, Tests.
3. **Abhängigkeiten:** feste Skriptreihenfolge, globales `SW`, `world3d` als Hub, `player` an 3D gekoppelt.
4. **Doppelt:** Kampf (3×), Kamera (3×), Kollision (4 Quellen), Eingabe (5 Orte), Laden (3 Wege), GLB-Pipeline (2×), Modelle (2×), Three (2×).
5. **Zu stark gekoppelt:** `world3d` schreibt Spielzustand, `player` fragt 3D direkt, `main` ruft alles fest auf, `SW.paused` ohne Besitzer.
6. **Performance/Stabilität:** Chunk-Neuaufbau, 150 Karten-Chunks, unbegrenzte GLB-Klone, fehlendes Dispose, zwei Schleifen, kein Fehlerfang in 3D, Hauptthread-Physik/Nav.
7. **Fehlend:** Lebenszyklus, eine Uhr, Systemregister, Pausen-Stapel, Szenenmanager, Asset-Fassade, Weltabfrage, Eingabe-Aktionen, Audio-Busse, Animation, Performance-Budgets, Qualitätsprofil, ECS (entschieden, Phase 6), Schema-Version, Einstellungen im Spielstand.
