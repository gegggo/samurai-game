# 3D (Samurai Wanderer)

Hier liegt **alles** für die 3D-Ansicht. Spiel-Logik, 2D- und Pixel-Renderer bleiben
in `js/`. Der Ordner ist austauschbar: löschen = Spiel läuft weiter, Stil fällt auf
Pixel zurück.

## Dateien

```
3d/
  README.md               Zweck, Schnittstelle, Regeln
  view3d.js               Szene, Kamera, Licht, Boden/Wand, Boss-Platzhalter, Render  (aktiv)
  vendor/three.min.js     Three.js r149 (MIT), lokal – kein CDN, offline/PWA
  vendor/THREE-LICENSE.txt
  # Archiv, wird NICHT geladen:
  loader.js               alter Lader (lädt js/scene.js)
  js/scene.js             alter Prototyp-Renderer
  js/placeholders.js      Kapsel-Figuren des Prototyps
  js/perf-overlay.js      FPS-Overlay des Prototyps (P4)
  test.html               Entwicklerseite des Prototyps
  tests/scene_smoke.py    Headless-Test des Prototyps
```

**Nur `view3d.js` ist aktiv.** Die Archiv-Dateien stehen in `index.html` in keinem
Script-Tag und in `sw.js` in keiner Cache-Liste. Würde `loader.js` wieder geladen,
überschriebe `js/scene.js` die Funktionen von `3d/view3d.js` und die Arena fröre ein
(Fehler 0.72.1) – deshalb bleibt der Lader aus.

Der Prototyp (P1–P5, iPhone-Messung 60 fps) ist die Vorlage für die fehlenden
Punkte im neuen Renderer: Kampf lesbar (P3: Boss-Waffe, Treffersektor, Deckung,
Ausweich-Kippen) und FPS-/Frame-Overlay (P4).

## Schnittstelle

`js/arena3d.js` rechnet die Simulation und gibt eine Kopie an `SW.View3D`:

```js
SW.View3D.ensure()        // Three.js laden, Szene bauen (einmal)
SW.View3D.isReady()
SW.View3D.setView(v)      // {x, y, yaw, lockOn, boss:{x,y,st,guarding,flash}, gnd, sky, state}
SW.View3D.show() / hide()
SW.View3D.lockDist        // Abstand, den die Kamera bei Lock-on hält
SW.View3D.setTier('auto'|'low'|'high')
```

Regeln:

- Keine Spiellogik in `3d/`. Die Ansicht liest nur, sie schreibt nie Spielwerte.
- Vorwärtsrichtung ist `(cos yaw, sin yaw)` – genau wie Bewegung und Lock-on in
  `js/arena3d.js`. Wer hier `sin`/`cos` tauscht, steht 90° quer (Fehler 0.72.3).
- `#view3d` liegt mit `pointer-events:none` über `#game` und **unter** dem HUD
  (`z-index` 0; HUD ohne `z-index` liegt darüber).
- WebGL fehlt oder Start scheitert: Meldung, Stil fällt auf Pixel zurück.
- Bei jeder Änderung: `?v=` in `index.html` erhöhen, Version in `js/config.js`,
  `PROJECT_STATUS.md` nachziehen.

## Stand

- **Aktiv (0.72.4):** `3d/view3d.js` – echte 3D-Boss-Arena (three.js) – runder Boden, Wand, vier Pfosten,
  Boss als Kapsel-Platzhalter mit Zustandsfarben, Schatten-Blob, zwei
  Qualitätsstufen (`low` Handy: 0,75×, keine Schatten; `high` PC: Schatten,
  Fackellicht), HUD/Kampftasten unverändert in 2D.
- Testeinstieg: `index.html?demo3d=1` startet direkt einen Demo-Kampf.
- Als Nächstes: Welt-Boden (S2) in 3D, dann Objekte (S3), dann Modelle (S4) –
  siehe 3D-Plan.

## Rückbau

1. Script-Tag `3d/view3d.js` in `index.html` entfernen.
2. `3d/`-Einträge aus der Vorab-Cache-Liste in `sw.js` entfernen.
3. Ordner `3d/` löschen.
