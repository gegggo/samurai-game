# 3D-Prototyp (Beta)

WebGL-Ansicht für die Boss-Arenen. Eigener Ordner, eigene Tests, eigenes Tempo.
Der 2D-Renderer (`js/render.js`, `js/arena3d.js`) bleibt die Grundlage: hier entsteht
nur eine austauschbare Ansicht auf dieselbe Simulation.

## Status

- **P1 fertig:** Gerüst (Szene, Kamera, Licht, Resize, Context-Loss, Lade-Fallback).
- **P2 fertig:** runde Arena (Wand, Pfosten, Bodenringe, Speichen, Licht, Schatten),
  Platzhalter-Boss mit Zustandsfarben und Waffe in Ego-Ansicht. Die 3D-Fläche liegt
  unter `#game`; HUD, Texte und Treffereffekte zeichnet weiterhin `js/arena3d.js`.
- **P3 fertig:** Angriff, Deckung, Ausweichen und Treffer sind in der 3D-Ansicht lesbar
  (Keule des Bosses, Treffersektor am Boden, hochgehobene Waffe, Kamera-Kippen beim
  Ausweichen, Ladenglühen). Lock-on blickt auf die Brust des Bosses statt auf den Horizont.
- **P4 fertig:** `3d/js/perf-overlay.js` zeigt im 3D-Kampf FPS, mittlere und schlechteste
  Frame-Zeit, Draw-Calls, Dreiecke, JS-Heap und Zeichenflaeche. Geraetemessung (iPhone) offen.
- **P5 fertig:** iPhone 14 Pro / iOS 18.6.2 misst **60 FPS**, 16,7 ms (max 17).
  Ergebnis: **Go fuer die Arena-Ansicht**. Details in `PROJECT_STATUS.md`.

Im Stil `3d` bekommen nur Boss-Arenen die WebGL-Ansicht. Die offene Welt zeichnet mit
dem Lite-Renderer. Normale Gegner (`worldcombat.js`) bleiben unberührt.

## Regeln

- Nichts außerhalb von `3d/` darf diesen Ordner zwingend brauchen. Ordner löschen =
  Spiel läuft weiter (Stil fällt auf Pixel zurück).
- Keine Spiellogik hier. Die Ansicht liest nur Kamera `{x, y, yaw}` und
  Figurenpositionen; Treffer, KI und Zustände bleiben in `js/arena3d.js`.
- WebGL fehlt oder Start scheitert: Meldung, Auswahl wird auf Pixel zurückgesetzt.
- Three.js liegt lokal in `3d/vendor/` (feste Version, MIT). Kein CDN im Spiel.
- 3D ist ein Grafikstil, kein zweites Spiel: Speicherstand, Balancing und Tests der
  Simulation bleiben unverändert.

## Struktur

```
3d/
  README.md              Zweck, Status, Regeln
  test.html              Entwicklerseite: Szene ohne Spielstand ansehen
  loader.js              laedt Three.js + Module erst bei Auswahl des Stils
  vendor/three.min.js    Three.js r160 (MIT)
  vendor/THREE-LICENSE.txt
  js/scene.js            Szene, Kamera, Licht, Render-Loop, Resize, Context-Loss
  js/placeholders.js     Kapsel-Figuren als Platzhalter
  js/perf-overlay.js     FPS, Frame-Zeit, Draw-Calls, Heap (P4)
  assets/models/         spaeter GLB (noch leer)
  tests/scene_smoke.py   Headless-Pruefung: Geruest, Arena, Overlay, Fallback
```

Die Schnittstelle ist `SW.Arena.view()` in `js/arena3d.js`: eine Kopie von Kamera
`{x, y, yaw}`, Boss-Position/-Zustand, Waffenphase und Arena-Palette. Die Szene schreibt
nie in die Simulation.

## Laden

`index.html` lädt nur `3d/loader.js`. Erst wenn in den Einstellungen der Stil
`3D (Beta)` gewählt wird, lädt `SW.View3D.ensure()` Three.js und die Module nach.
Pixel- und Lite-Spieler zahlen keine Ladezeit.

Die Dateien stehen zusätzlich in der Vorab-Cache-Liste von `sw.js`, damit 3D auch
offline startet.

## Ansehen

```
python3 -m http.server 8080
# http://localhost:8080/3d/test.html
```

Ziehen dreht die Kamera, WASD/Pfeile bewegen. Die Seite braucht keinen Spielstand.
Im Spiel: Einstellungen → Grafikstil → `3D (Beta)`, dann eine Boss-Arena betreten.

Test:

```
python3 3d/tests/scene_smoke.py --shot artifacts/p2-arena-3d.png
```

## Rückbau

1. Knopf `3d` aus `js/menus.js` und die Texte `visual_3d*` entfernen.
2. `3d/`-Einträge aus `sw.js` und `index.html` entfernen.
3. Ordner `3d/` löschen.
