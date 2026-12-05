# 3D-Prototyp (Beta)

WebGL-Ansicht für die Boss-Arenen. Eigener Ordner, eigene Tests, eigenes Tempo.
Der 2D-Renderer (`js/render.js`, `js/arena3d.js`) bleibt die Grundlage: hier entsteht
nur eine austauschbare Ansicht auf dieselbe Simulation.

## Status

- **P1 fertig:** Gerüst (Szene, Kamera, Licht, Resize, Context-Loss, Lade-Fallback).
- P2 offen: runde Arena mit Wand, Boden, Ringen, Schatten und Platzhalter-Boss.
- P3 offen: Kampfansicht (Angriff, Block, Ausweichen, Treffer) und Lock-on-Kamera.
- P4 offen: FPS-Messung auf dem iPhone.
- P5 offen: Go/No-Go in `PROJECT_STATUS.md`.

Im Spiel ändert der Stil `3d` in P1 noch **nichts** an der Arena: die Szene ist ein
Gerüst und wird erst in P2 eingeblendet. Die offene Welt zeichnet im Stil `3d` mit dem
Lite-Renderer.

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
  assets/models/         spaeter GLB (noch leer)
  tests/                3D-Tests
```

`js/arena3d-view.js` folgt in P2: sie verbindet `SW.Arena.view()` mit dieser Szene.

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

## Rückbau

1. Knopf `3d` aus `js/menus.js` und die Texte `visual_3d*` entfernen.
2. `3d/`-Einträge aus `sw.js` und `index.html` entfernen.
3. Ordner `3d/` löschen.
