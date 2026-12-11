# Analyse und Architektur – Samurai Werkstatt

Stand: 11.12.2026 · Editor-Version 0.1.2 · Spielstand im Repo: 0.99.9

## 1. Bestandsaufnahme des Repositories

**Technik**
- Reine statische Website: HTML, CSS, JavaScript. Kein `package.json`, kein Bundler, kein Build-Schritt.
- Einstieg `index.html` im Root, alle Spielskripte flach in `js/`, Styles in `css/main.css`.
- GitHub Pages als Hosting. Alle Pfade relativ, kein führendes `/`.
- Service Worker (`sw.js`) und Manifest sind vorhanden; Cache-Name kommt aus `js/config.js`.
- PWA, Offline-Vorladen und `?v=`-Cache-Parameter sind Teil der bestehenden Regeln.

**3D im Spiel**
- `3d/vendor/three.min.js`: Three.js r160 (UMD, 669 KB, MIT), lokal, kein CDN.
- `3d/js/glb3d.js`: eigener GLB-Leser ohne `GLTFLoader`. Liest Positionen, Normalen, UVs, Vertexfarben, Indizes, Knoten, Grundfarbe und eingebettete PNG/JPEG-Texturen. Kein Export, kein OBJ/FBX, kein Draco/Meshopt, keine Animation.
- `3d/js/models.js`: alle Spielmodelle prozedural aus Primitiven, gebackene Farben, instanziert.
- `3d/assets/models/torii.glb`: 5.456 Byte, 124 Dreiecke, 5 Meshes, 2 Materialien. Einziges eigenes GLB im Repo.
- Weitere 3D-Bibliotheken im Spiel: meshoptimizer (LOD), Effekseer (Effekte), Jolt (Boden/Trümmer), Recast (Gegnerwege). Alle nur für das Spiel, nicht für den Editor nötig.

**Assets**
- Laut `ASSET_MANIFEST.md`: 2.433 Dateien, ca. 41,4 MiB, überwiegend PNG-Sprites und 5 WebP-Atlanten.
- Formate: PNG, JPG, WebP, SVG, JSON. Keine OBJ- oder FBX-Dateien im Repo.
- 3D-Modelle liegen als GLB unter `3d/assets/models/`.

**Regeln des Projekts**
- Keine Umstrukturierung des Spiels, keine Änderung der Skriptreihenfolge in `index.html`.
- Keine neuen Abhängigkeiten ohne Not. Alles lokal, offline-fähig.
- iPhone/Safari ist die Zielhardware, aber im Repo bisher nicht auf echter Hardware geprüft.

**Folgerung**
Der Editor wird getrennt unter `/editor/` ergänzt. Er bringt seine eigenen Three.js-Dateien und Loader mit, damit er nicht von der UMD-Version des Spiels abhängt. Für die Collider-Integration wurde das Spiel in 0.99.9 minimal erweitert (`3d/js/glbcollide3d.js`, GLB-Extras, Mesh-Collider).

## 2. Technische Architektur

**Grundentscheidungen**
- ES-Module, kein Build-Schritt. Ein Import-Map-Eintrag verbindet `three` mit der lokalen Moduldatei.
- Three.js r160 als Modul (656 KB minifiziert) plus offizielle Addons: `GLTFLoader`, `OBJLoader`, `FBXLoader`, `GLTFExporter`, `BufferGeometryUtils`, `fflate`.
- Kein UI-Framework. HTML, CSS und kleine DOM-Helfer. Das hält Startzeit und Speicher klein.
- Ein Szenen-Root (`Szene`). Editor-Hilfen (Raster, Boden, Licht, Auswahlrahmen, Ghost) liegen außerhalb und werden nie exportiert.
- Undo/Redo als Befehlsmuster: nur geänderte Objekte werden gehalten, nie die ganze Szene.
- Rendern nur bei Bedarf (`invalidate()`), kein Dauer-Loop, keine Hintergrundprozesse.
- Schwere Module werden dynamisch geladen: Export, Prüfung, Bauteile, Bibliothek, Trennen, Collider, OBJ, FBX.

**Datenfluss**
```
Datei → import-gltf.js → Three-Szene → scene-state.js (Auswahl, Befehle)
                                      → viewport.js (nur bei Bedarf zeichnen)
                                      → properties.js / hierarchy.js (UI)
Export → export-gltf.js → GLB → validate-export.js → GLTFLoader → Vergleich
Spiel → glb3d.js (Extras) → glbcollide3d.js → collide3d.js (Box/Mesh)
```

**Meshy-Trennung**
- Lose Teile über einen räumlichen Hash mit Toleranz (Standard 0,0005 m). Das verbindet doppelte Vertices an UV- und Normalennähten.
- Zusätzlich: Teile zählen, Material + Teile, Höhengruppen nach der Mitte zusammenhängender Teile, Teile verbinden, Splitter löschen, isolieren.
- Alles arbeitet auf Kopien; das Original wird erst ersetzt, wenn ein Ergebnis vorliegt. Jede Aktion ist rückgängig-fähig.

**Export und Pflichtprüfung**
1. Exportquelle bestimmen (ganze Szene oder Auswahl).
2. Collider für den Export unsichtbar machen (eigenes Material, Deckkraft 0).
3. GLB mit `GLTFExporter` schreiben (`binary`, `onlyVisible:false`, `trs:true`).
4. GLB sofort mit `GLTFLoader` wieder einlesen.
5. Acht Prüfungen: Lesbarkeit, Hierarchie/Namen, Dreiecke, Knoten/Meshes, Weltmatrizen, Materialien/Texturen, Collider-Metadaten, Modularität.
6. Nur bei bestandener Prüfung wird die Datei automatisch heruntergeladen. Sonst zeigt der Bericht die Abweichung, und der Export gilt als fehlgeschlagen.

## 3. Bibliotheksauswahl

| Zweck | Wahl | Grund |
|---|---|---|
| 3D | Three.js r160, lokal | Bereits im Spiel erprobt, klein, MIT, keine Serverabhängigkeit |
| GLB/glTF | `GLTFLoader` + `GLTFExporter` | Vollständiges glTF 2.0, Extras, Texturen, Hierarchie |
| OBJ | `OBJLoader` | Nur Import, ohne MTL-Zwang |
| FBX | `FBXLoader` + `fflate` | Nur Import, wird erst bei Bedarf geladen |
| Geometrie | `BufferGeometryUtils.mergeGeometries` | Bauteile je Material zu einem Mesh verschmelzen |
| Speicher | IndexedDB (nativ) | Blobs statt Base64, dauerhaft auf dem Gerät |
| UI | kein Framework | Kleiner Start, volle Kontrolle über Touch und Layout |

**Nicht gewählt**
- Kein eigener GLB-Exporter: der Spiel-Leser kann nur lesen und deckt keine Materialien/Extras für den Export ab.
- Keine Physik-Engine im Editor: Collider sind Daten und Geometrie, keine Simulation.
- Kein React/Vue: für fünf Panels und eine Leinwand unnötig.
- Kein Draco/Meshopt im Editor: zusätzliche WASM-Dateien und Kompatibilitätsrisiko. Kompression bleibt ein späterer, optionaler Schritt.

## 4. Dateistruktur (tatsächlich)

```
/editor/
  index.html
  manifest.webmanifest
  sw.js
  README.md
  ANALYSIS.md
  Project_Status.md
  /css/
    base.css
    panels.css
  /js/
    main.js
    /core/
      viewport.js        Szene, Kamera, Licht, Raster, Rendern bei Bedarf
      touch.js           Ein-Finger-Orbit, Zwei-Finger-Zoom/Drehen, Tippen
      scene-state.js     Auswahl, Namen, Gruppieren, Duplizieren, Undo-Befehle
      history.js         Befehlsstapel, max. 40 Schritte
      dispose.js         Geometrie/Material/Textur freigeben, geteilte Ressourcen schonen
    /io/
      import-gltf.js     GLB/glTF, OBJ und FBX (letztere dynamisch)
      export-gltf.js     GLB schreiben, Collider unsichtbar machen
      validate-export.js Reimport und acht Prüfungen
    /tools/
      transform.js       Bewegen/Drehen/Skalieren per Finger, Weltmatrizen
      separate.js        Lose Teile, Materialgruppen, Ebene, Flächen
      group.js           Fassade für Gruppieren/Duplizieren
      grid-snap.js       0,25/0,5-m-Raster, 15°-Winkel
      collider.js        COL_box_*, COL_mesh_*, Metadaten
    /building/
      modules.js         Wand, Eckwand, Tür, Fenster, Dach, Boden, Treppe, Säule,
                         Fundament, Möbel; Platzierung mit Ghost
    /library/
      asset-db.js        IndexedDB: Assets als Blob, Projekte
      library-ui.js      Baukasten, eigene Assets, Speichern/Einfügen
    /materials/
      material-editor.js Farbe, Metall, Rauheit, Deckkraft, Textur, Duplikat
      palette.js         Samurai-Palette und geteilte Materialien
    /ui/
      panels.js          Dialoge, Meldungen, Schubladen
      toolbar.js         Werkzeugleiste, Undo/Redo, Wireframe, Raster
      hierarchy.js       Baum, Suche, Sichtbarkeit, Mehrfachauswahl
      properties.js      Transform, Aktionen, Statistik, Material, Collider, Licht
      export-flow.js     Export starten, Bericht anzeigen, Download
      tools-ui.js        Dialoge für Bauen, Trennen, Collider
  /vendor/
    three.module.min.js
    addons/…             GLTFLoader, OBJLoader, FBXLoader, GLTFExporter, Utils
    THREE-LICENSE.txt
```

Abweichung vom Vorschlag: OBJ und FBX liegen in `import-gltf.js`, weil sie denselben Importpfad und dieselbe Nachbereitung nutzen. `export-flow.js` und `tools-ui.js` sind zusätzliche UI-Dateien. Beides ist in `README.md` und hier dokumentiert.

## 5. Entwicklungsplan und Stand

| Phase | Inhalt | Stand |
|---|---|---|
| 1 | Repository-Analyse, Architektur, Bibliotheken | **fertig** (dieses Dokument) |
| 2 | Grundgerüst, Viewport, Touch, Raster, Licht | **fertig** |
| 3 | GLB/glTF-Import, Modellinfo, OBJ/FBX | **fertig** (FBX ungetestet) |
| 4 | Auswahl, Transform, Hierarchie, Duplizieren, Löschen, Spiegeln, Gruppen, Pivot | **fertig** |
| 5 | Bauteiltrennung: lose Teile, Material, Ebene, Flächen | **fertig** |
| 6 | Innenausbau, modulare Bauteile, Rasterplatzierung | **Grundfassung fertig** |
| 7 | Möbel- und Asset-Bibliothek, IndexedDB | **fertig** |
| 8 | Materialien, Farben, Texturen, Transparenz | **fertig** |
| 9 | Box- und Mesh-Collider, Metadaten | **fertig** (Daten, keine Physik) |
| 10 | GLB-Export mit Reimport-Prüfung | **fertig** |
| 11 | Performance, iPhone-Tests | **teilweise** (Cloud-Chromium, kein echtes iPhone) |
| 12 | Integrationstests mit echten Spiel-Assets | **offen** |

## 6. Performance-Konzept

- **Render on demand:** gerendert wird nur nach einer Änderung. Kein `requestAnimationFrame`-Dauerlauf.
- **Auflösung:** Pixelverhältnis auf 2 begrenzt, zusätzlich 50–150 % einstellbar. Auf kleinen Geräten standardmäßig 90 %.
- **Texturen:** beim Import und beim Texturladen auf 256/512/1024/2048 px begrenzt (Standard 1024).
- **Freigabe:** Geometrie, Material und Texturen werden beim Löschen freigegeben. Geteilte Geometrie (Duplikate) und Palettenmaterial werden erkannt und nicht doppelt entsorgt.
- **Lazy Loading:** Export, Prüfung, Bauteile, Bibliothek, Trennen, Collider, OBJ und FBX kommen erst bei Nutzung.
- **Frustum Culling:** Three.js-Standard, keine Abschaltung.
- **Wenige Draw-Calls:** Bauteile werden je Material zu einem Mesh verschmolzen. Duplikate teilen Geometrie und Material.
- **Warnungen:** große Dateien (> 40 MB) und viele Dreiecke (> 400.000) erzeugen einen Hinweis.
- **Kein Hintergrund:** keine Timer, keine Animation, keine Netzwerkabfragen nach dem Laden.
- **Nicht umgesetzt:** `InstancedMesh` für wiederholte Bauteile. Einzelne Bauteile müssen auswählbar und verschiebbar bleiben; echte Instanzen würden das erschweren. Stattdessen teilen Duplikate die Geometrie.
- **Nicht umgesetzt:** Autosave der ganzen Szene. Die Bibliothek ist dauerhaft, die Szene selbst noch nicht.

## 7. Export- und Reimport-Prüfung

Geprüft wird gegen die tatsächlich exportierte Datei, nicht gegen eine Kopie im Speicher:

1. **Lesbarkeit:** GLB lässt sich mit `GLTFLoader` wieder öffnen.
2. **Hierarchie:** jeder benannte Knoten ist wieder da, Elternbeziehungen stimmen.
3. **Geometrie:** Dreieckszahl ist gleich.
4. **Meshes/Gruppen:** Knotenzahl ist gleich.
5. **Transformationen:** Weltposition, Weltrotation und Skalierung stimmen (Toleranz 0,002).
6. **Materialien:** Name, Farbe, Rauheit, Metall, Deckkraft und Texturvorhandensein stimmen.
7. **Collider:** `COL_*`-Knoten, `collider`, `walkable`, `blocks` und unsichtbares Material sind erhalten.
8. **Modularität:** jedes benannte Mesh bleibt ein eigener Knoten mit gleicher Dreieckszahl.

Ergebnis: Ein Export gilt nur bei acht grünen Prüfungen als bestanden. Bei Abweichung wird die Datei nicht automatisch als Erfolg heruntergeladen.

## 8. Risiken und technische Grenzen

**Nicht oder nur teilweise geprüft**
- **iPhone/Safari:** nicht auf echter Hardware getestet. Geprüft wurde Cloud-Chromium mit 1280×800, 393×852 und 852×393. Touch wurde über echte Pointer-Events simuliert (Orbit, Pinch, Tippen).
- **FBX:** Loader ist eingebunden, aber es liegt keine FBX-Testdatei vor.
- **Große Meshy-Modelle:** nicht getestet. Speicher und Ladezeit auf dem iPhone sind offen.
- **Spielintegration:** geprüft mit einem Test-GLB (Box- und Mesh-Collider) und drei Häusern in der 3D-Welt. Kein echtes Spiellevel mit einem kompletten Editor-Gebäude getestet.

**Harte Grenzen**
- **Draco, Meshopt, KTX2:** werden nicht gelesen. Solche GLBs werden mit klarer Meldung abgelehnt.
- **Animation und Skelett:** werden nicht importiert oder exportiert. Meshy-Statikmodelle sind das Ziel.
- **Automatische Trennung:** lose Teile und Materialgruppen sind Heuristiken. Sie können falsch trennen. Deshalb gibt es Ebenenschnitt und manuelle Flächenauswahl.
- **Ebenenschnitt:** erzeugt keine Kappen. Die Schnittfläche bleibt offen.
- **Materialvergleich:** erfolgt über den Materialnamen. Gleichnamige Materialien in einer Datei können den Bericht verfälschen.
- **Multi-Material-Meshes:** der GLTFLoader kann beim Reimport eine Gruppe mit mehreren Primitiven erzeugen. Die Prüfung vergleicht deshalb Dreiecke je Teilbaum, nicht die Knotenart.
- **Collider:** sind im Editor nur Geometrie und Metadaten. Das Spiel liest sie seit 0.99.9 über `SW.GLBCollide3D` und meldet sie bei `SW.Collide3D` an. Mesh-Collider sind 2,5D: Dreiecke in X/Z und eine Höhenspanne; über 2.000 Dreiecke wird die AABB-Box genutzt.
- **Autosave:** die Szene wird nicht automatisch gespeichert. Nur Bibliotheks-Assets liegen dauerhaft in IndexedDB.
- **Instancing:** nicht umgesetzt, siehe Performance-Konzept.
- **GitHub Pages:** Der Editor nutzt ES-Module und ein Import-Map. Das funktioniert auf Pages, braucht aber einen Server (kein `file://`). Der Service Worker cached den Editorbereich getrennt vom Spiel.

## 9. Nächste Schritte

1. Test auf iPhone 14 Pro (Safari, Hoch- und Querformat, Touch, Speicher, fps).
2. Autosave der Szene in IndexedDB und Wiederherstellung nach dem Laden.
3. FBX-Testdatei und großer Meshy-GLB als Testfälle.
4. Echtes Editor-Gebäude als `house_b.glb` in die Welt legen und den Durchgang prüfen.
5. Optional: Draco/Meshopt-Import, LOD, echte Instanzen für Serienbauteile.
