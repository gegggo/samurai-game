# Project_Status – Samurai Werkstatt

Stand: 11.12.2026 · Version **0.1.2** · Spiel im Repo: 0.99.12 (liest Editor-Collider)

## 1. Aktuelle Phase

- **Phase 1–10:** Grundfassung fertig.
- **Phase 11:** Performance und mobile Darstellung geprüft, **kein echtes iPhone**.
- **Phase 12:** Meshy-Werkzeuge erweitert; das Spiel liest Collider aus exportierten GLBs (0.99.12). Geprüft mit einem vollständigen Haus (6 Collider, 8/8) und drei Klonen in der Welt. Nachtest 0.99.12: Türflucht frei, Laden im Raum ohne Festsitzen, Fundament und 5 Stufen auf 2,92 m Gefälle, 2D-Fallback und normale Welt unverändert. `house_entry_regression.py` **12/12 PASS**; drei Modelle (6×6, 4×4, 9×6) exakt auf `house_b`, `house_a`/Hütte und `hall_big` skaliert.
- **Arbeitsbranch:** `freebuff/26b95f73f07daf1ac964b3e5` (nicht `main`).

## 2. Fertige Funktionen

**Geprüft** = in dieser Sitzung tatsächlich ausgeführt. Ohne Vermerk: nur implementiert.

**Ansicht und Bedienung**
- 3D-Viewport mit Raster, Boden, Licht, Auswahlrahmen, Render on Demand – geprüft.
- Ein Finger dreht die Ansicht, zwei Finger zoomen/drehen/verschieben – geprüft (echte Pointer-Events, CDP-Touch).
- Tippen wählt, Doppeltippen fokussiert, Mausrad zoomt – geprüft.
- Hoch- und Querformat, einklappbare Panels, Safe-Area, 44-px-Ziele – Layout geprüft (393×852, 852×393, 1280×800).

**Import**
- GLB/glTF mit Texturen, Materialien, Hierarchie – geprüft mit `torii.glb` (5 Meshes, 124 Dreiecke, 2 Materialien).
- OBJ – geprüft mit einem Dreieck.
- FBX – eingebunden, **nicht geprüft** (keine Testdatei).
- Texturgröße begrenzen, Kameras/Lichter entfernen, große Modelle warnen – implementiert.

**Bearbeitung**
- Auswahl, Mehrfachauswahl, Umbenennen, Sichtbarkeit – geprüft.
- Bewegen, Drehen, Skalieren per Finger und Zahlenfeld – geprüft (Kamera- und Objektmatrizen).
- Duplizieren, Löschen, Spiegeln, Gruppieren, Gruppe lösen, Zentrieren, Ursprung zurücksetzen, Pivot – geprüft (Gruppe erzeugt und wieder gelöst).
- Undo/Redo als Befehlsmuster – geprüft (Trennen rückgängig und wiederhergestellt).

**Bauteiltrennung**
- Lose Teile über gemeinsame Vertices – geprüft (4 Teile aus einem Wand-Mesh).
- Meshy-Toleranz: doppelte Naht-Vertices werden mit 0,0005 m verbunden; 0 = exakt – geprüft (Toleranz 0 → 2 Teile, 0,001 m → 1 Teil).
- Teile zählen vor dem Trennen – geprüft (2 Teile aus zwei Boxen).
- Material + lose Teile kombiniert – implementiert.
- Nach Höhe: zusammenhängende Teile werden nach ihrer Mitte in Bänder gelegt – geprüft (2 Boxen → 2 Teile).
- Teile verbinden: mehrere Meshes zu einem Mesh mit Materialgruppen – geprüft (2 → 1).
- Splitter löschen: kleine Inseln unter einer Mindest-Dreieckszahl entfernen – geprüft (12 Dreiecke entfernt).
- Nur Auswahl zeigen / alle zeigen – geprüft.
- Trennung nach Materialgruppen – implementiert.
- Ebenenschnitt X/Y/Z – geprüft (4 neue Teile, offene Schnittfläche).
- Manuelle Flächenauswahl per Tippen, Abtrennen – geprüft (1 Fläche, Meshes 7 → 8).

**Bauen und Bibliothek**
- 10 Bauteile (Wand, Eckwand, Türrahmen, Fenster, Dach, Balken, Boden, Treppe, Säule, Fundament) – geprüft.
- 14 Möbel (Bett, Tisch, Stuhl, Schrank, Truhe, Regal, Ofen, Amboss, Waffenständer, Lampe, Laterne, Pflanze, Fass, Kiste) – implementiert.
- Platzierung mit Ghost, 0,5-m-Raster, 90°-Drehung, Tippen auf den Boden – geprüft (Wand_2 gesetzt, Escape bricht ab).
- IndexedDB-Bibliothek: Speichern, Auflisten, Einfügen, Löschen – geprüft (2.760-Byte-GLB gespeichert und wieder eingefügt).
- Bibliotheks-Assets werden vor dem Speichern exportiert und geprüft – geprüft.

**Materialien**
- Farbe, Metall, Rauheit, Deckkraft, Transparenz, Textur laden/entfernen, Vorschau, Duplizieren – geprüft (Textur + Deckkraft 0,65 exportiert und geprüft).
- Samurai-Palette – implementiert.

**Collider**
- Box-Collider als Kind-Node `COL_box_*` – geprüft (Export mit `collider`, `walkable`, `blocks`, unsichtbar).
- Mesh-Collider als `COL_mesh_*` – geprüft (Export und Reimport).
- Sichtbarkeit, begehbar, blockiert, Größe ändern – implementiert.
- Das Spiel liest Box- und Mesh-Collider aus GLBs (0.99.9) – geprüft (Box blockt, begehbarer Mesh-Boden trägt).

**Export**
- GLB mit Texturen, Hierarchie, Gruppen, Collidern, Extras – geprüft.
- Einzelnes Bauteil exportieren – geprüft.
- Automatische Reimport-Prüfung mit acht Prüfungen – geprüft.
- Download nur bei bestandener Prüfung – implementiert.

## 3. Testergebnisse

**Umgebung:** Cloud-Chromium über die Vorschau, 1280×800, 393×852 und 852×393. Kein echtes iPhone, keine echte GPU-Messung. `node --input-type=module --check` für alle Editor-JS-Dateien: **0 Syntaxfehler**.

| Test | Ergebnis |
|---|---|
| Seite laden, keine JS-Fehler | bestanden |
| `torii.glb` importieren | 5 Meshes, 124 Dreiecke, 2 Materialien |
| Wand + Bodenplatte bauen | 9 Meshes, 292 Dreiecke, 5 Materialien |
| Box-Collider + ganzer Export | **8/8 Prüfungen bestanden**, 304 Dreiecke, 14 Knoten, 10 Meshes, 5 Materialien, 1 Collider |
| Auswahl exportieren (Wand) | **8/8 bestanden**, 84 Dreiecke, 4 Knoten, 3 Meshes, 2 Materialien, 1 Collider |
| Ebene schneiden | 4 neue Teile, 340 Dreiecke |
| Lose Teile trennen | 4 Teile |
| Export nach Trennungen | **8/8 bestanden**, 352 Dreiecke, 19 Knoten, 15 Meshes |
| Gruppe + Export | **8/8 bestanden**, 352 Dreiecke, 20 Knoten |
| Materialfarbe + Textur + Deckkraft + Export | **8/8 bestanden**, 340 Dreiecke, 16 Knoten, 11 Meshes, 4 Materialien |
| Mesh-Collider + Export | **8/8 bestanden**, 268 Dreiecke, 13 Knoten, 9 Meshes |
| OBJ importieren + Export | **8/8 bestanden**, 197 Dreiecke, 13 Knoten, 9 Meshes |
| Undo/Redo nach Trennen | Meshes 14 → 10 → 14, Dreiecke 340 → 308 → 340 |
| Flächenauswahl + Abtrennen | 1 Fläche, Meshes 7 → 8 |
| IndexedDB speichern/listen/löschen | bestanden |
| Bibliothek: Auswahl speichern + einfügen | bestanden (2.760 Byte) |
| Touch: Ein-Finger-Orbit | theta 0,80 → 0,44, phi 1,12 → 1,30 |
| Touch: Zwei-Finger-Pinch | Radius 7,0 → 3,89 |
| Mausrad-Zoom | Radius 8,18 → 3,13 |
| Mobile Layout | Panels zu, kein horizontaler Überlauf, Statusleiste über der Werkzeugleiste |
| Dialoge Bauen/Bibliothek/Trennen/Kollision | öffnen, Karten und Aktionen vorhanden |
| Kleines Haus aus 12 Modulen (Fundament, Boden, 3 Wände, 2 Ecken, Dach, Treppe, Säule, Laterne, Fass) | 1.136 Dreiecke, 40 Knoten, 27 Meshes, 8 Materialien, **8/8 Prüfungen bestanden** |
| Höhensteuerung bei der Platzierung | Fundament 0, Boden 0,3, Wände 0,42, Dach 3,12 – Haus steht ohne Überlappung |
| Einzel-Mesh exportieren + wieder importieren | Wurzel `Wand_plaster`, Typ `Mesh`, keine `AuxScene`-Hülle |
| Mobile Platzierungsleiste (393 px) | 253 px breit, kein horizontaler Überlauf, Höhensteuerung sichtbar |
| Offline nach erstem Laden | Editor startet ohne Netz, Service Worker aktiv |
| Meshy: zwei getrennte Boxen | 2 Teile gezählt, 2 getrennt, 2 verbunden → 1 Mesh |
| Meshy: Höhengruppen | 2 getrennte Boxen → 2 Höhen-Teile |
| Meshy: Splitter löschen | 12 kleine Dreiecke entfernt, 48 große bleiben |
| Meshy: Verbinden mit 2 Materialien + Export | 2 → 1 Mesh, **8/8 Prüfungen bestanden**, Multi-Material als Gruppe |
| Spiel: GLB mit Box + Mesh-Collider | 2 Collider; begehbarer Mesh-Boden blockt nicht, Boden 2 |
| Spiel: blockierendes Mesh | blockt; Ausgang aus der AABB, danach frei |
| Spiel: begehbar + `blocks:'none'` | trägt (Boden 2), blockt nicht |
| Spiel: vollständiges Haus als GLB | 732 Dreiecke, 22 Meshes, 6 Collider, **8/8**; drei Klone: `glb:15`, `glb-floor:3`, `foundation-stair:9`, 989 Collider |
| Spiel: Boden, Tür, Wand, 2D-Fallback | GLB-Boden `2.28`, Tür beidseitig passierbar (links bis `1163.28` am Bett, rechts bis `1161.62`), Seite stoppt `x=896.83`; ohne GLB 962 Collider, 2D-Boden `null`, Wand blockt, Tür frei |
| Spiel: Laden im Raum (3D) | `entered=true`, `solidAt=false` – kein Festsitzen |
| Spiel: Fundament am Gefälle | Gelände `4.89..7.81` (2,92 m); Fundament unten `4.81`, oben `7.73`; 5 Stufen `6.47..8.43`; Spieler läuft bis `y=4433.67` ins Haus |
| Spiel: normale Welt | 962 Collider, keine GLB-Tags, keine Fundamente/Stufen, keine JS-Fehler |
| Spiel: GLB-Skalierung | Wände `x=897.26/902.74` statt `895.46/904.54`; Grundriss 5,84 × 4,88 |
| Spiel: `house_entry_regression.py` | **12/12 PASS**, Exit 0 (Playwright 1.66, Chromium 160); inkl. Türflucht 2,6 m und Möbel solid |
| Spiel: drei GLB-Modelle (6×6, 4×4, 9×6) | `house_b` 5,76 × 6,48 × 4,80; `house_a`/Hütte 3,84 × 5,67 × 3,84; `hall_big` 8,64 × 6,48 × 5,76; Abweichung je 0 |
| Spiel: Türen der drei Gebäude | `house_b` ab 1,2 m, Hütte ab 4,5 m (vor der Treppe), Halle ab 1,5 m begehbar |
| Meshy-Pflanze: 43.546 Dreiecke | 41.704 Vertices, 13 lose Teile; Trennen 13 Teile, Höhe 2 Teile, Export jeweils **8/8** |
| Meshy: Vertex-Speicher | vor dem Fix 130.638 Vertices (3×), danach 41.704 |
| Haus: Trennung nach Höhe + Material | Höhe 11 Teile (21 Meshes, 516 Dreiecke), **8/8**; Material 2 Teile, **8/8** |

**Beim Testen gefunden und behoben**
- `render()` statt `renderHierarchy()` in der Hierarchie: Start brach ab.
- `view.updateSelectionBoxes` und `view.getCameraState` fehlten als Methoden.
- Validierung zählte das orange Editor-Material der Collider als fehlendes Exportmaterial.
- Bibliotheks-Tabs hatten keinen Klick-Handler.
- Import eines Ein-Knoten-GLB erzeugte die Hülle „AuxScene“ statt des Modellnamens.
- Mobile Panels überlappten nach Größenänderung; Statusleiste lag auf der Werkzeugleiste.
- Platzierungsmodus setzte den Ghost auf Touch nicht mit.
- `extractTriangles` kopierte jeden Quell-Vertex je Dreieck; nach dem Trennen der Meshy-Pflanze waren es 130.638 statt 41.704 Vertices. Jetzt wird jeder Quell-Vertex einmal kopiert; Export danach 8/8.
- Barrel und Schrank im Standardhaus standen in der Türflucht; der Spieler blieb nach dem Durchgang bei `y=1164.38` hängen. Jetzt stehen sie an der Seitenwand, die Möbelkollision bleibt.
- Im 3D-Stil setzte ein Laden im Haus `entered` nicht; der volle Grundriss war solide und der Spieler saß fest. `trackRoom()` setzt `entered` jetzt im Raumrechteck.
- GLB-Gebäude wurden auf Breite und Tiefe doppelt skaliert (9,1 m statt 5,8 m). Jetzt passen sie genau auf den Strukturgrundriss.
- GLB-Gebäude auf Gefälle standen auf dem tiefsten Punkt und versanken am Hang. Jetzt: höchster Punkt, automatisches Fundament, bis zu 8 Trittstufen.

## 4. Bekannte Grenzen und offene Punkte

- **iPhone/Safari:** nicht auf Hardware getestet. Keine fps-, Speicher- oder Wärmemessung.
- **FBX:** ungetestet.
- **Draco/Meshopt/KTX2:** nicht unterstützt.
- **Animation/Skelett:** nicht unterstützt.
- **Automatische Trennung:** Heuristik, keine Garantie. Ebenenschnitt lässt Flächen offen.
- **Materialvergleich:** über Namen; gleichnamige Materialien können den Bericht verfälschen.
- **Collider:** Das Spiel liest Box- und Mesh-Collider aus GLBs. Mesh-Collider sind 2,5D: Dreiecke in X/Z, eine Höhenspanne. Über 2.000 Dreiecke wird die AABB-Box genutzt. Die 2D-Box bleibt als Fallback.
- **Fundamente:** Nur Editor-GLBs bekommen das automatische Fundament und die Trittstufen. Prozedurale Häuser behalten ihre Platzierung. Über 4,4 m Gefälle (8 Stufen) fehlt eine Treppe; Fundament und Stufen sind graue Steinblöcke, kein Editor-Bauteil. Die Treppe reicht 2,6 m vor die Tür; der Anlauf muss außerhalb der Stufen beginnen.
- **Gedrehte Box-Collider:** Das Spiel liest die Box achsenparallel; die Kollision folgt einer 90°-Drehung nicht. Die sichtbare Wand und die Skalierung sind korrekt. Für gedrehte Wände Mesh-Collider verwenden.
- **Autosave:** nicht umgesetzt. Die Bibliothek ist dauerhaft, die Szene nicht.
- **Instancing:** nicht umgesetzt; Duplikate teilen Geometrie und Material.
- **Große Meshy-Modelle:** Pflanze mit 43.546 Dreiecken getestet; größere Gebäude und echte Meshy-Gebäude weiter offen. Das Modell hat keine Wand/Dach/Materialgruppen; Gebäudetrennung wurde am Editor-Haus geprüft.
- **GitHub Pages:** ES-Module und Import-Map brauchen einen HTTP-Server; `file://` funktioniert nicht.

## 5. Geänderte und neue Dateien

Der Editor liegt unter `editor/`. Für die Collider-Integration und den Nachtest 0.99.12 wurden zusätzlich `3d/js/glbcollide3d.js`, `3d/js/collide3d.js`, `3d/js/glb3d.js`, `3d/js/world3d.js`, `3d/loader.js`, `js/world.js`, `sw.js`, `index.html` und `js/config.js` geändert.

| Pfad | Zweck |
|---|---|
| `editor/index.html` | App-Gerüst, Import-Map, Panels, Werkzeugleiste |
| `editor/css/base.css` | Grundlayout, Touch-Ziele, Safe-Area, Statusleiste |
| `editor/css/panels.css` | Panels, Dialoge, Bibliothek, Platzierungsleiste |
| `editor/js/main.js` | Start, Import, Tastatur, Export, Editor-API |
| `editor/js/core/viewport.js` | Renderer, Kamera, Licht, Raster, Auswahlrahmen |
| `editor/js/core/touch.js` | Pointer-Gesten, Tippen, Platzierung, Flächenmodus |
| `editor/js/core/scene-state.js` | Auswahl, Befehle, Gruppen, Pivot, Statistik |
| `editor/js/core/history.js` | Undo/Redo |
| `editor/js/core/dispose.js` | Speicherfreigabe |
| `editor/js/io/import-gltf.js` | GLB/glTF, OBJ, FBX, Texturbegrenzung |
| `editor/js/io/export-gltf.js` | GLB-Export, Collider unsichtbar |
| `editor/js/io/validate-export.js` | Reimport und acht Prüfungen |
| `editor/js/tools/transform.js` | Finger-Transformation |
| `editor/js/tools/separate.js` | Lose Teile, Meshy-Toleranz, Höhe, Verbinden, Splitter, Ebene, Flächen |
| `editor/js/tools/group.js` | Gruppen-Fassade |
| `editor/js/tools/grid-snap.js` | Raster und Winkel |
| `editor/js/tools/collider.js` | Box-/Mesh-Collider und Metadaten |
| `editor/js/building/modules.js` | Bauteile, Möbel, Platzierung |
| `editor/js/library/asset-db.js` | IndexedDB |
| `editor/js/library/library-ui.js` | Baukasten und Bibliothek |
| `editor/js/materials/material-editor.js` | Materialbearbeitung |
| `editor/js/materials/palette.js` | Farben |
| `editor/js/ui/panels.js` | Dialoge und Meldungen |
| `editor/js/ui/toolbar.js` | Werkzeugleiste |
| `editor/js/ui/hierarchy.js` | Objektbaum |
| `editor/js/ui/properties.js` | Eigenschaften |
| `editor/js/ui/export-flow.js` | Exportbericht |
| `editor/js/ui/tools-ui.js` | Dialoge für Bauen/Trennen/Collider |
| `editor/vendor/…` | Three.js r160 und Addons (MIT) |
| `editor/manifest.webmanifest` | PWA |
| `editor/sw.js` | Offline-Cache nur für `/editor/` |
| `editor/ANALYSIS.md` | Analyse, Architektur, Plan, Risiken |
| `editor/README.md` | Kurzanleitung |
| `editor/Project_Status.md` | diese Datei |

## 6. Nächster Schritt

1. iPhone-14-Pro-Test: Laden, Import, Touch, Panels, Export, Speicher.
2. Autosave der Szene in IndexedDB.
3. Echte Meshy-Gebäude als Testfall (groß, mehrere Materialien).
4. Collider mit Jolt/Recast abgleichen; im Custom-Haus folgt der Innenraum jetzt der GLB-Bodenplatte, die Möbel bleiben die 2D-Raumlogik des Spiels.
