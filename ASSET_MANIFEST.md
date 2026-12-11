# Asset Manifest – Samurai Wanderer Phase 0.67

## Zweck dieser Aufteilung

Dieses Projektarchiv wurde für die Weitergabe in zwei ZIP-Dateien getrennt:

- `samurai-game-phase-0_67-code.zip`: HTML-, CSS-, JavaScript-, Daten-, Test-, Workflow- und Dokumentationsdateien. Diese ZIP-Datei enthält zusätzlich diese Manifest-Datei.
- `samurai-game-phase-0_67-assets.zip`: Bild- und sonstige visuelle Laufzeitdateien. Die ursprünglichen Verzeichnis-Pfade bleiben erhalten.

Die Trennung dient nur der einfacheren Bearbeitung und Weitergabe. **Sie ist keine Änderung an der Spielstruktur.** Beim Zusammenführen müssen die Inhalte beider ZIP-Dateien wieder in denselben Projektordner entpackt werden. Dateien aus dem Asset-ZIP müssen dabei ihre ursprünglichen Pfade behalten.

## Regeln für Claude / Code-Arbeit

- Für normale Logik-, UI-, Quest-, Kampf-, Daten- und Fehlerkorrekturen reicht normalerweise `samurai-game-phase-0_67-code.zip` zusammen mit dieser Datei.
- Das Asset-ZIP ist zusätzlich erforderlich, wenn Grafiken, Sprite-Animationen, Bildausschnitte, Texturen, Icons oder die visuelle Darstellung selbst bearbeitet oder geprüft werden.
- Bei visuellen Fehlern (z. B. falsche Grafik, fehlendes Sprite, falscher Atlas-Ausschnitt) müssen die betroffenen Bilddateien aus dem Asset-ZIP mitgegeben werden.
- Keine Asset-Datei verschieben, umbenennen oder konvertieren, ohne alle Code- und Manifest-Verweise entsprechend anzupassen.
- Bestehende relative Pfade und Dateinamen sind beizubehalten. Keine Grafiken durch Platzhalter ersetzen.
- PNG-Dateien mit Pixel-Art nicht verlustbehaftet konvertieren. SVG-Dateien bleiben Vektorgrafiken.
- Die ZIP-Aufteilung darf nicht als Aufforderung verstanden werden, Assets aus dem eigentlichen Spielprojekt zu entfernen.

## Asset-Struktur und Formate

Im Asset-ZIP liegen 2433 Dateien mit insgesamt 43,412,356 Byte (ca. 41.40 MiB), darunter 2431 Bilddateien.

| Pfad | Inhalt / Verwendung | Enthaltene Dateien |
|---|---|---:|
| `assets/images/icons/` | App-/PWA-Symbole (z. B. 192 px, 512 px, Apple Touch Icon) | 4 PNG |
| `assets/images/items/icons/` | Gegenstands- und Ausrüstungsicons; dazugehörige `manifest.json` | 40 PNG + 1 JSON |
| `assets/images/sprites/` | Sprite-Bilder, nach Unterordnern wie `s11/` organisiert; dazugehörige Sprite-Metadaten | 2.377 PNG + 1 JSON |
| `assets/images/ui/` | Benutzeroberfläche, u. a. Ladebild | 1 JPG |
| `assets/images/world/` | Welt-/Atlasgrafiken für Props, Figuren, Tiles, Wasser/Klippen, Übergänge, Pickups und Biome | 7 PNG + 1 SVG |
| `pickup.png` | Einzelgrafik im Projektstamm; Pfad muss beim Zusammenführen im Stamm bleiben. Im Repo liegt nur der Test-Screenshot unter `extra/exports/` | 1 PNG |

## Exakte Ordner im Asset-ZIP

- `./` — 1 Datei(en): 1 .png\n- `assets/images/icons/` — 4 Datei(en): 4 .png\n- `assets/images/items/icons/` — 41 Datei(en): 1 .json, 40 .png\n- `assets/images/sprites/` — 1 Datei(en): 1 .json\n- `assets/images/sprites/deco/` — 22 Datei(en): 22 .png\n- `assets/images/sprites/props/` — 19 Datei(en): 19 .png\n- `assets/images/sprites/s01/` — 102 Datei(en): 102 .png\n- `assets/images/sprites/s02/` — 239 Datei(en): 239 .png\n- `assets/images/sprites/s03/` — 217 Datei(en): 217 .png\n- `assets/images/sprites/s04/` — 258 Datei(en): 258 .png\n- `assets/images/sprites/s05/` — 181 Datei(en): 181 .png\n- `assets/images/sprites/s06/` — 174 Datei(en): 174 .png\n- `assets/images/sprites/s07/` — 193 Datei(en): 193 .png\n- `assets/images/sprites/s08/` — 203 Datei(en): 203 .png\n- `assets/images/sprites/s09/` — 24 Datei(en): 24 .png\n- `assets/images/sprites/s10/` — 228 Datei(en): 228 .png\n- `assets/images/sprites/s11/` — 173 Datei(en): 173 .png\n- `assets/images/sprites/s12/` — 227 Datei(en): 227 .png\n- `assets/images/sprites/s13/` — 97 Datei(en): 97 .png\n- `assets/images/sprites/seam/` — 20 Datei(en): 20 .png\n- `assets/images/ui/` — 1 Datei(en): 1 .jpg\n- `assets/images/world/` — 8 Datei(en): 7 .png, 1 .svg\n
## Wichtige Pfadregel beim Zusammenführen

Das Asset-ZIP enthält `assets/...` und `pickup.png` mit den ursprünglichen Pfaden. Beide ZIP-Dateien müssen in denselben Zielordner entpackt werden. Danach entspricht die Verzeichnisstruktur wieder dem ursprünglichen Projektarchiv.

## Hinweis zur Laufzeit

Diese Aufteilung ist für die Übergabe an ein Coding-Tool gedacht. Für GitHub Pages oder einen vollständigen Spiel-Build müssen Code und Assets gemeinsam vorliegen. Die Dateien werden nicht automatisch aus dem getrennten ZIP nachgeladen.
