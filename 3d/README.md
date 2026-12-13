# 3D (Samurai Wanderer)

Hier liegt **alles** für die 3D-Ansicht. Spiel-Logik, 2D- und Pixel-Renderer bleiben
in `js/`. Der Ordner ist austauschbar: löschen = Spiel läuft weiter, Stil fällt auf
Pixel zurück.

## Dateien

```
3d/
  README.md               Zweck, Schnittstelle, Regeln
  loader.js               lädt Three.js + Module erst bei Stil „3D“ (ohne ?v=, Cache über js/config.js)
  js/scene.js             aktiver Renderer: Arena, Kamera, Boss, Waffe, Treffersektor
  js/glb3d.js             eigener GLB-Leser (glTF 2.0), lokal, ohne GLTFLoader (0.99.9)
  js/rig3d.js             Animations-Pilot: GLTFLoader, Skelett, Klone, Mixer, 6 Clips (0.99.20)
  js/three-global.js      ES-Bruecke fuer GLTFLoader auf die globale Three-Instanz (0.99.20)
  js/collide3d.js         zentrale 3D-Kollision: Boxen, Zylinder, Mesh-Dreiecke
  js/glbcollide3d.js      liest COL_*-Collider und Extras aus GLBs (0.99.9)
  js/models.js            Modelle aus Primitiven: Bäume, Häuser, Figuren, Truhen, Schrein (S3/S4)
  assets/models/          eigene Modelle als .glb + models.json + README
  js/world3d.js           offene Welt 3D (S2–S6): Terrain, Objekte, Figuren, Wasser, Tag/Nacht
  js/placeholders.js      Kapsel-Figuren: nur noch Rückfall, wenn `SW.Models.figure` fehlt
  js/perf-overlay.js      FPS/Frame/draw/tri/heap (P4, an während 3D läuft)
  js/lod3d.js             LOD mit meshoptimizer: ferne Objekte mit weniger Dreiecken
  js/fx3d.js              Effekseer-Partikel auf eigener Ebene #fx3d (Hieb, Parade, Staub)
  js/nav3d.js             Recast-NavMesh für Gegnerwege im 3D-Stil
  js/phys3d.js            Jolt-Höhenfläche als Boden des Spielers + dynamische Trümmer
  js/particles3d.js       Partikelvorrat der Welt (Staub, Funken, Glut, Glühwürmchen, Dampf)
  vendor/three.min.js     Three.js r160 (MIT), lokal – kein CDN, offline/PWA
  vendor/THREE-LICENSE.txt
  (Archiv)                alter Prototyp-Test liegt unter extra/tests/ (nicht im Betrieb)
```

Die Fassung aus 0.72.0–0.72.4 (`view3d.js`) ist mit 0.72.5 verworfen. Sie war
ärmer als der Prototyp (keine Waffe, kein Treffersektor, kein Overlay) und hatte
die Blickrichtung mit `sin`/`cos` vertauscht. `view3d.js` steht nur noch in der
Git-Historie.

## Animationen (ab 0.99.20)

Geriggte Figuren nutzen den vorhandenen GLTFLoader r160 aus
`editor/vendor/addons/loaders/`. Er importiert `three`; die Importmap in
`index.html` zeigt auf `js/three-global.js`. Damit gibt es **eine** Three-Instanz.
`3d/js/rig3d.js` laedt die vier Pilotdateien, klont Skelette sicher, spielt
Idle/Walk/Run/Attack/Hit/Death und gibt Mixer wieder frei. Fehlt eine Datei oder
ein Clip, bleibt die prozedurale Figur. Statische Modelle laufen unveraendert
ueber `glb3d.js`. Figuren stehen nicht in `models.json`.

## Effekte (ab 0.95.0)

Vier Aufgaben, vier Engines, alle lokal und alle optional – fällt eine aus, bleibt
das alte Verhalten:

| Engine | Wo | Was |
|---|---|---|
| Effekseer | `js/fx3d.js` | Schwert-Hieb, Schuss, Parade-Ring, Landestaub (eigene Ebene `#fx3d`) |
| Recast | `js/nav3d.js` | Wege der Gegner um Hindernisse (NavMesh 40×40) |
| Jolt | `js/phys3d.js` | Boden des Spielers (Höhenfeld) und bis zu 48 fliegende Trümmer |
| meshoptimizer | `js/lod3d.js` | ferne Bäume/Felsen mit ~55 % Dreiecken |

`js/particles3d.js` ist der allgemeine Partikelvorrat: zwei `Points`-Systeme
(Alpha und additiv), 2600 Plätze, zwei Draw-Calls. Er zeichnet Schrittstaub,
Klettern, Sprung/Landung, Treffer, Paraden, Gegnertod, Holzhacken, Aufsammeln,
Regenspritzer, Glühwürmchen bei Nacht und Onsen-Dampf. `emit(art, x, y, z, o)`
startet Partikel, `frame(dt)` rechnet sie weiter, `setWind(w)` zieht Staub und
Blüten mit dem Wetter.

Optik der Welt: Schattenkarte (nur große Geräte, `tier === 'high'`), Wind im
Vertex-Shader der Pflanzen (nur Blätter/Halme wiegen sich), eigene Helligkeit je
Instanz (kein Klonwald), Mond bei Nacht, leichtes Weitwinkel beim Sprint.

## Licht und Größen (ab 0.97.0)

Die Nacht ist heller: Sonne 1,18 und Himmelslicht 1,85 (vorher 0,78/1,12), hellere
Nachtfarben für Himmel und Boden, und die Sonne steht nie tiefer als 34 über dem
Horizont. Der Tag bleibt wie vorher (Sonne 1,15, Himmelslicht 1,05, Belichtung
1,06). Die Nachtstufe in `applySky()` kommt aus der Sonnenhöhe (`sin` des
Sonnenwinkels), nicht mehr aus `cos`: um 12 Uhr ist sie 0, darum gibt es am Mittag
kein Fensterglühen, keine Sterne und keinen Mond.

Größen stehen seit 0.98.0 in **einer** Tabelle: `SW.SCALE` in `js/config.js`. Der
Charakter ist die Referenz (1), `charU` = 1,5 Welteinheiten, `charTiles` = 1,3
Kacheln. `SW.SCALE.tree` (Höhe in Charakterhöhen) wird in `3d/js/models.js` zu
`TREE_H`: Kiefer 6,0 → 9,0 Einheiten, Laubbaum 8,4, Sakura 7,2, dürr 6,0, Bambus
6,9, Birke 8,4, Ahorn 7,2. `buildProps` nimmt `sy` aus `SW.SCALE.house` (Haus 3,8,
Halle 5,0, Schrein 4,4, Hütte 2,8, Zelt 3,2, Höhle 3,8). `js/render.js` liest
`SW.SCALE.tree2d`/`rock2d` für die 2D-Sprites, damit beide Stile dasselbe
Verhältnis zeigen. Türme (`js/towers.js`): Höhe je Region ×1,22 (27–41), Radius
`R0` 3,6. `SW.World3D.fxInfo()` meldet die Werte als `light` und `size`;
Regression Teil 10 prüft sie.

## Sculta als Build-Tool (ab 0.98.0)

`assets/models/torii.glb` ist ein Testmodell, gebaut mit [Sculta](https://github.com/wrong-nebula/sculta)
(reines Rust/WASM-Build-Tool, **GPL-3.0**). Sculta läuft **nur beim Bauen**, nie im
Spiel: ausgeliefert wird allein die `.glb`. Quelle: `extra/models/torii.sculta`
(`npx -y sculta-3d eval --strict --scene --out torii.glb extra/models/torii.sculta`). Ergebnis:
**124 Dreiecke, 5,5 KB, zwei Materialien** (Holz rot, Kranz dunkel) – weit unter dem
Budget von 2.000 Dreiecken. Seit 0.99.8 lädt `3d/js/glb3d.js` die Datei ohne
`GLTFLoader`; `models.json` nennt sie als `torii`. Fehlt sie, bleibt das prozedurale
Torii. Anleitung: `3d/assets/models/README.md`.

## Aufbau

- `index.html` lädt nur `3d/loader.js`. Erst wenn der Stil `3D` gewählt ist,
  lädt `SW.View3D.ensure()` Three.js und die Module nachher.
- Reihenfolge: `loader.js` → `placeholders.js` → `perf-overlay.js` → `scene.js`
  (`scene.js` baut die Szene in `SW.View3D.init()`).
- Der WebGL-Canvas `#webgl3d` liegt **unter** `#game`. `#game` wird im 3D-Kampf
  durchsichtig geschrieben (`clearRect`) und zeichnet nur HUD, Texte und
  Trefferzahlen. Deshalb ist das HUD immer sichtbar.
- Arena-Radius kommt aus der Simulation: `SW.Arena.RADIUS` (zurzeit 12). Boden,
  Wand, Pfosten, Ringe und Schattenkamera richten sich danach.

## Schnittstelle

`js/arena3d.js` rechnet die Simulation und gibt eine Kopie an `SW.View3D`:

```js
SW.View3D.ensure()        // Three.js + Module laden, Szene bauen (einmal)
SW.View3D.isReady()
SW.View3D.setView(v)      // {x, y, yaw, lockOn, boss, pm, bl, bob, dodge, charge, sky, gnd, state}
SW.View3D.show() / hide()
SW.View3D.lockDist        // 4,0 – Abstand, den die Kamera bei Lock-on hält
SW.View3D.state()         // Messwerte für Tests (nur lesen)
SW.View3D.perf            // FPS-Overlay: show/hide/toggle/visible
```

Regeln:

- Keine Spiellogik in `3d/`. Die Ansicht liest nur, sie schreibt nie Spielwerte.
- Vorwärtsrichtung ist `(cos yaw, sin yaw)` – genau wie Bewegung und Lock-on in
  `js/arena3d.js`. Wer hier `sin`/`cos` tauscht, steht 90° quer (Fehler 0.72.3).
- WebGL fehlt oder Start scheitert: Meldung, Stil fällt auf Pixel zurück.
- Die Engines (Effekseer, Recast, Jolt, meshoptimizer) sind optional und still: fehlt WASM oder
  eine Datei, tut die jeweilige Engine nichts und das Spiel rechnet wie vorher. Sie lesen nur
  (Kacheln, Höhen, Spielerpose); geschrieben wird nur Anzeige (Partikel, LOD, Wege).
- Bei jeder Änderung: `?v=` in `index.html` erhöhen, Version in `js/config.js`,
  `PROJECT_STATUS.md` nachziehen.

## Stufen

- **S1** Gerüst: Three.js lokal, Canvas unter `#game`, Laden nur bei Stil „3D“.
- **S2** Weltboden: Terrain-Chunks, Höhen aus Kacheltyp, Wege/Wasser, HUD bleibt 2D.
- **S3** Objekte: Bäume (Kiefer/Laub/Sakura/Dürr), Bambus, Fels, Säule, Häuser/Hütten/Halle/Schrein/Zelt/Höhle als Modelle, instanziert je Sorte; warme Fenster nachts.
- **S4** Figuren: Spieler, NPCs, Gegner (Bandit, Wolf, Mönch, Schatten, Oni, Wächter) als Körper aus Primitiven, Lauf-Animation.
- **S5** Atmosphäre: Tag/Nacht aus `SW.Time.h` (Himmel, Nebel, Sonne, Hemisphäre), Kamera-Drehen per Ziehen rechts / Q/E, volle 360° ohne Anschlag; senkrechtes Ziehen oder PageUp/PageDown kippt die Kamera zwischen flach und steil (`cameraPitch()`). Die Blickrichtung bleibt stehen und Laufen folgt ihr.
- **Berge (0.75.0):** Höhen aus zwei weichen Rausch-Ebenen, Amplitude je Biom (bis ~80 Kacheln).
  Fels ist begehbar; steile Hänge brauchen Klettern (Knopf/Taste C, kostet Ausdauer), Springen
  (Knopf/Taste F) hilft kurz über Steilstücke. Berg-Wachen stehen auf Fels über 25 Kacheln.
- **S6** Wasser, Chunk-Streaming (baut/entlädt einzeln, Nebel endet vor der Kante), Bodenfunde nur auf geladenem Boden, adaptive Auflösung bei Dauerruckeln.
  Sichtweite in Stufen (7×7, 9×9, 11×11, 13×13, 17×17 Chunks à 16 Kacheln) bis „Ganze Karte“:
  dann kommt eine grobe Fläche der ganzen Welt (Abtastung alle 64 Kacheln, zeilenweise über Frames
  gebaut, 0,35 unter dem Boden), die Höhen und Täler bis zum Rand zeigt. Einstellungen → Sichtweite (3D).
  Berge (Kacheltyp ROCK) sind 2–7 Kacheln hoch statt 0,8–3.
- **S7** Doku, Prüfung, Rückbau (dieses README, `PROJECT_STATUS.md`, Version, `?v=`).

Neue Objekte: in `js/models.js` einen Zweig in `buildProp`/`buildHouse` ergänzen und in
`world3d.js` (`buildProps` bzw. `updateThings`) eintragen. Figuren: `M.figure(kind)`.
Alternativ eine eigene `.glb` nach `3d/assets/models/` legen und in `models.json`
eintragen – dann ersetzt sie das prozedurale Modell dieser Sorte (max. 40 Klone,
Figuren bleiben vorerst prozedural).

## Modell-Plan A → B → C

Ausgangslage: alle Körper entstehen in `3d/js/models.js` aus Primitiven (Box, Zylinder, Kegel,
Kugel), per Backfarbe (`paint`) zu **einem** Geometriestück verschmolzen, flach schattiert,
instanziert gezeichnet. Das ist klein, offline- und PWA-tauglich und bleibt die Rückfallebene.

**Stufe A – Primitive ausbauen (sofort, kein neues Tooling).** Mehr Teile je Modell:
Rüstungsplatten, Hut, Schwertscheide, Haare, Gesicht, Gürtel und Bänder; pro Instanz leichte
Farbvarianz (Vertex- oder Instanzfarbe); Kanten-AO als dunklere Vertex-Farbe unten/innen.
Budget: weiterhin < 1.500 Tris je Baum/Figur, keine Texturen, keine neuen Abhängigkeiten.

**Stufe B – glTF/GLB für Figuren.** `GLTFLoader` lokal unter `3d/vendor/` (kein CDN),
Modelle unter `3d/assets/models/` als `.glb`, je Modell < 2k Tris und **ein** Atlas-Material,
Skelett-Animationen für Idle, Walk, Run, Jump, Climb, Chop, Attack. `M.figure()` lädt und
ersetzt das Primitiv-Modell; schlägt das Laden fehl (Datei kaputt, WebGL-Slot knapp), bleibt
das primitive Modell stehen. Assets werden über `sw.js` vorab zwischengespeichert.

**Stufe C – Props als GLB und LOD.** Bäume, Fels, Säulen, Häuser, Türme als GLB mit Atlas;
Zeichnen weiter über `InstancedMesh` je Sorte. Zwei Stufen: nah (voller Satz) und fern
(≤ 300 Tris, ohne Kleinteile) mit Umschalten nach Kameradistanz.

**Budgets (iPhone, 60 FPS):** Assets gesamt < 5 MB (komprimiert, ohne Three.js);
Szene tri < 600k und draw < 120 (heute ~550k tri, ~92 draw – Ziel: nicht mehr, besser weniger);
Frame ≤ 16,7 ms, Spitzen beim Chunk-Laden ≤ 27 ms. Jede Stufe einzeln messen
(FPS-Box oben rechts: fps, frame, draw, tri), erst dann die nächste beginnen.

## Stand

- **Arena fertig:** runde Arena (Radius aus der Simulation), Wand, Pfosten,
  Bodenringe und Speichen, Licht/Schatten, Boss als Kapsel-Platzhalter mit
  Zustandsfarben, Keule, Treffersektor am Boden, Schwert in Ego-Ansicht,
  Deckung/Ausweichen/Laden sichtbar, Lock-on zielt auf die Brust.
- **P4 fertig:** FPS-/Frame-Overlay (`js/perf-overlay.js`), sichtbar während 3D läuft.
- **P5:** iPhone 14 Pro / iOS 18.6.2 maß 60 fps (16,7 ms) – mit dem Prototyp;
  nach Umbau auf Radius 12 noch nicht neu gemessen.
- **S2–S6 fertig (0.74.0):** `js/world3d.js` zeichnet die offene Welt als Terrain-Chunks
  (Höhe automatisch aus dem Kacheltyp, Farbe aus `SW.World.PAL`), Wasser als bewegte
  Fläche, Objekte und Häuser als instanzierte Modelle, Figuren an ihren echten
  Positionen (Umkreis 70 Kacheln), Tag/Nacht aus `SW.Time`, Kamera-Drehen per Ziehen
  auf der rechten Bildhälfte (links gehört dem Joystick) oder Q/E; die Drehung bleibt
  stehen. FPS-Box (`js/perf-overlay.js`) läuft oben rechts, solange die Welt 3D ist.
- **Kampf in 3D:** Schwerthiebe, Blocken, Ausweichrolle und Bogenschuss laufen als Posen am
  Modell (`animateCombat` in `world3d.js`: Schwertarm, Rolle, Pfeil); Schadenszahlen werden
  an die 3D-Position projiziert. Die 2D-Bögen aus `js/worldcombat.js` bleiben im 3D-Stil aus.
  `js/render.js` lässt die 2D-Welt weg, solange diese Ansicht läuft; HUD/Menüs bleiben.
  Chunks werden einzeln gebaut und entladen; bei Dauerruckeln senkt sich einmalig die
  Renderauflösung.
- **Modelle (0.75.1) ausgearbeitet, aber weiter nur Primitive:** Bäume mit Wurzeln, Zweigen
  und Blüten, Fels/Säule/Torii/Laterne mit Sockel und Moos, Häuser mit Dachlagen, Balken und
  Fenstern, Figuren mit Rüstung, Helm, Gürtel und Waffe, Wolf mit Schnauze und Schwanz.
  Figuren sind je fünf verschmolzene Teile (weniger Draw-Calls) plus dezente Idle-Animation.
  Keine Texturen; echte Modelle (glTF) bleiben der nächste Ausbauschritt, `M.figure`/`M.prop`
  sind die einzigen Stellen dafür.
- **Engines im Spiel (0.94.0):** Effekseer-Partikel (`js/fx3d.js`, eigene Ebene `#fx3d`),
  Recast-Wege für Gegner (`js/nav3d.js`, `js/worldcombat.js`), Jolt-Boden für den Spieler
  (`js/phys3d.js`, `js/player.js`) und meshopt-LOD für ferne Objekte (`js/lod3d.js`,
  `world3d.js` ab 30 Kacheln). Alles optional: fehlt WASM oder eine Datei, bleibt das alte
  Verhalten.
- **Eigene Modelle (0.99.8):** `3d/js/glb3d.js` liest GLB ohne `GLTFLoader`, sortenweise
  über `3d/assets/models/models.json`. `SW.Assets3D.preloadGLB()` lädt vor dem Weltaufbau
  (9 s Zeitlimit), `SW.World3D.glbDebug()` meldet Stand und Klone. Gerüstet für Positionen,
  Normalen, UVs, Vertexfarben, Indizes, Knoten, Grundfarbe und eingebettete Texturen;
  keine Animation, kein Skelett, kein Draco/Meshopt.
- **GLB-Collider (0.99.9):** `3d/js/glbcollide3d.js` liest Kind-Nodes `COL_box_*` und
  `COL_mesh_*` aus einem geladenen GLB. Extras: `collider`, `walkable`, `blocks`,
  `editorOnly`. Boxen werden zu `SW.Collide3D.addBox`, Meshes zu `addMesh`
  (Dreiecke in X/Z, eine Höhenspanne). Begehbare Collider bekommen den Tag `glb-floor`
  und tragen den Spieler; blockierende `glb`. Ein begehbares Mesh mit `blocks:'none'`
  bleibt aktiv und trägt, blockt aber nicht. Steckt der Spieler in einem Mesh, wird er
  aus dessen AABB geschoben; innere Dreieckskanten halten ihn so nicht fest. Über
  2.000 Dreiecke pro Mesh-Collider wird die AABB-Box genutzt. Die 2D-Gebäudebox bleibt
  als Fallback, damit Häuser über dem GLB-Klon-Limit (40 je Sorte) nicht durchlässig werden.
- **Offen:** iPhone-Messung nach dem Umbau (fps, Wärme), Wetter, GLB für Figuren.
- Testeinstieg Arena: `index.html?demo3d=1`. Welt: Einstellungen → Grafikstil → 3D.

## Rückbau

1. Script-Tag `3d/loader.js` in `index.html` entfernen.
2. `3d/`-Einträge aus der Vorab-Cache-Liste in `sw.js` entfernen.
3. Ordner `3d/` löschen.
