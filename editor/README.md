# Samurai Werkstatt – 3D-Editor

Leichter 3D-Editor für **Samurai Wanderer**. Läuft im Browser, auf GitHub Pages und nach dem ersten Laden offline. Das Spiel bleibt unverändert; der Editor liegt vollständig in `/editor/`.

## Starten

- GitHub Pages: `https://<name>.github.io/samurai-game/editor/`
- Lokal: im Projektordner `python3 -m http.server 3007` starten und `http://localhost:3007/editor/` öffnen.
- `file://` funktioniert nicht, weil ES-Module und der Service Worker einen HTTP-Server brauchen.

## Bedienung

| Aktion | iPhone | Maus |
|---|---|---|
| Ansicht drehen | ein Finger ziehen | linke Taste ziehen |
| Zoom | zwei Finger auseinander/zusammen | Mausrad |
| Ansicht verschieben | zwei Finger ziehen | rechte oder mittlere Taste |
| Auswählen | tippen | klicken |
| Fokus | Doppeltipp | `F` |
| Objekt bewegen/drehen/skalieren | Werkzeug wählen, Objekt ziehen | Werkzeug wählen, ziehen |
| Undo/Redo | Werkzeugleiste | `Ctrl/⌘ Z`, `Ctrl/⌘ Shift Z` |
| Löschen | Werkzeugleiste/Eigenschaften | `Entf` |
| Platzierung drehen | „Drehen“ in der Leiste | `R` |
| Platzierung anheben | „+“ / „−“ in der Leiste | `+` / `−` in der Leiste |

Die Werkzeugleiste ist auf schmalen Geräten waagerecht scrollbar. Die Panels „Hierarchie“ und „Eigenschaften“ öffnen sich über die beiden Knöpfe oben links und rechts.

## Funktionen

- **Import:** GLB, glTF, OBJ, FBX. GLB/glTF mit Texturen und Hierarchie. Texturen werden auf 256–2048 px begrenzt.
- **Bearbeiten:** Auswahl, Mehrfachauswahl, Verschieben, Drehen, Skalieren, Duplizieren, Löschen, Spiegeln, Gruppieren, Gruppe lösen, Zentrieren, Ursprung zurücksetzen, Pivot.
- **Trennen:** lose Teile, Materialgruppen, Ebene X/Y/Z, einzelne Flächen antippen und abtrennen.
- **Bauen:** 10 Bauteile und 14 Möbel, Platzierung am 0,5-m-Raster mit Ghost. Die Höhe lässt sich in 0,5-m-Schritten einstellen, damit Wände auf Böden und Dächer auf Wänden sitzen.
- **Bibliothek:** eigene GLB-Dateien dauerhaft in IndexedDB speichern, einfügen und löschen.
- **Material:** Farbe, Metall, Rauheit, Deckkraft, Transparenz, Textur, Vorschau, Duplikat.
- **Collider:** Box und Mesh als Kind-Nodes `COL_box_*` / `COL_mesh_*` mit `collider`, `walkable`, `blocks`.
- **Export:** GLB, ganze Szene oder Auswahl. Jeder Export wird sofort wieder eingelesen und geprüft.

## Export-Prüfung

Ein Export gilt nur als bestanden, wenn das zurückgelesene GLB alle acht Prüfungen besteht:

1. Datei lesbar
2. Hierarchie und Namen
3. Dreiecke
4. Knoten und Meshes
5. Position, Rotation, Skalierung
6. Materialien und Texturen
7. Collider und Metadaten
8. Bauteile einzeln erhalten

Bei einem Fehler zeigt der Bericht die Abweichung. Die Datei wird dann nicht automatisch als Erfolg heruntergeladen.

## Grenzen

- Kein Draco, Meshopt, KTX2, keine Animation, kein Skelett.
- Automatische Trennung ist eine Heuristik. Ergebnisse prüfen und von Hand korrigieren.
- Ebenenschnitt erzeugt keine Kappen; die Schnittfläche bleibt offen.
- Collider sind Daten. Die Spiel-Physik (Jolt/Recast) muss sie noch lesen.
- Kein Autosave der Szene. Nur Bibliotheks-Assets sind dauerhaft.
- iPhone/Safari ist noch nicht auf echter Hardware geprüft.

## Entwicklung

- Kein Build-Schritt. ES-Module, Import-Map in `index.html`.
- Three.js r160 und Addons liegen unter `vendor/` (MIT).
- Schwere Module werden dynamisch geladen: Export, Prüfung, Bauteile, Bibliothek, Trennen, Collider, OBJ, FBX.
- Nach Änderungen an Dateien im Service-Worker-Cache die Cache-Version in `sw.js` erhöhen.
- Keine Datei außerhalb von `/editor/` ändern. Das Spiel hat eigene Regeln für `?v=` und Skriptreihenfolge.

Mehr Hintergrund: [ANALYSIS.md](ANALYSIS.md) · Stand und Tests: [Project_Status.md](Project_Status.md)
