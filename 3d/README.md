# 3D (Samurai Wanderer)

Hier liegt **alles** für die 3D-Ansicht. Spiel-Logik, 2D- und Pixel-Renderer bleiben
in `js/`. Der Ordner ist austauschbar: löschen = Spiel läuft weiter, Stil fällt auf
Pixel zurück.

## Dateien

```
3d/
  README.md               Zweck, Schnittstelle, Regeln
  loader.js               lädt Three.js + Module erst bei Stil „3D“ (?v= in index.html)
  js/scene.js             aktiver Renderer: Arena, Kamera, Boss, Waffe, Treffersektor
  js/world3d.js           Weltboden 3D (S2): Terrain-Chunks, Wege, Wasser, Platzhalter
  js/placeholders.js      Kapsel-Figuren (Platzhalter bis echte Modelle)
  js/perf-overlay.js      FPS/Frame/draw/tri/heap (P4, an während 3D läuft)
  vendor/three.min.js     Three.js r160 (MIT), lokal – kein CDN, offline/PWA
  vendor/THREE-LICENSE.txt
  test.html               Entwicklerseite: Szene ohne Spielstand ansehen
  tests/scene_smoke.py    Headless-Test (Gerüst, Arena, Overlay, Fallback)
```

Die Fassung aus 0.72.0–0.72.4 (`view3d.js`) ist mit 0.72.5 verworfen. Sie war
ärmer als der Prototyp (keine Waffe, kein Treffersektor, kein Overlay) und hatte
die Blickrichtung mit `sin`/`cos` vertauscht. `view3d.js` steht nur noch in der
Git-Historie.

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
- Bei jeder Änderung: `?v=` in `index.html` erhöhen, Version in `js/config.js`,
  `PROJECT_STATUS.md` nachziehen.

## Stand

- **Arena fertig:** runde Arena (Radius aus der Simulation), Wand, Pfosten,
  Bodenringe und Speichen, Licht/Schatten, Boss als Kapsel-Platzhalter mit
  Zustandsfarben, Keule, Treffersektor am Boden, Schwert in Ego-Ansicht,
  Deckung/Ausweichen/Laden sichtbar, Lock-on zielt auf die Brust.
- **P4 fertig:** FPS-/Frame-Overlay (`js/perf-overlay.js`), sichtbar während 3D läuft.
- **P5:** iPhone 14 Pro / iOS 18.6.2 maß 60 fps (16,7 ms) – mit dem Prototyp;
  nach Umbau auf Radius 12 noch nicht neu gemessen.
- **S2 erst angefangen:** `js/world3d.js` zeichnet den Weltboden als Terrain-Chunks
  (Höhe automatisch aus dem Kacheltyp, Farbe aus `SW.World.PAL`): Wege flach und
  braun, Wasser/Meer tiefer, Fels hoch. Bäume/Bambus/Felsen/Häuser als Platzhalter
  (Kegel, Klumpen, Kästen), Spieler als Kapsel. Kamera hinter dem Spieler, Norden oben.
  `js/render.js` lässt die 2D-Welt weg, solange diese Ansicht läuft; HUD/Menüs bleiben.
- **Figuren/Dinge (Platzhalter):** NPCs (Kapsel + Kopf), Gegner (Kapsel, Farbe nach Typ),
  Truhen, Schreine (Säule + Goldring), Altar, Portal, Inschriften, Tor und Pickups
  stehen als einfache Körper an ihren echten Positionen. Pool wird pro Frame neu
  gesetzt, nur im Umkreis von 70 Kacheln.
- **S2 fehlt noch:** Tag/Nacht-Tönung, Kamera-Drehen, Dorf-Details, eigene Formen
  je Gegnertyp (S4: Modelle).
- Als Nächstes: S2 fertigstellen, dann Objekte (S3), dann Modelle (S4) – siehe 3D-Plan.
- Testeinstieg Arena: `index.html?demo3d=1`. Welt: Einstellungen → Grafikstil → 3D.

## Rückbau

1. Script-Tag `3d/loader.js` in `index.html` entfernen.
2. `3d/`-Einträge aus der Vorab-Cache-Liste in `sw.js` entfernen.
3. Ordner `3d/` löschen.
