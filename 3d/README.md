# 3D (Samurai Wanderer)

Hier liegt **alles** für die 3D-Ansicht. Spiel-Logik, 2D- und Pixel-Renderer bleiben
in `js/`. Der Ordner ist austauschbar: löschen = Spiel läuft weiter, Stil fällt auf
Pixel zurück.

## Dateien

```
3d/
  README.md               Zweck, Schnittstelle, Regeln
  view3d.js               Szene, Kamera, Licht, Boden/Wand, Boss-Platzhalter, Render
  vendor/three.min.js     Three.js r149 (MIT), lokal – kein CDN, offline/PWA
  vendor/THREE-LICENSE.txt
```

Der frühere Prototyp (`loader.js`, `js/scene.js`, `js/placeholders.js`,
`js/perf-overlay.js`, `test.html`, `tests/scene_smoke.py`) ist mit 0.72.4
entfernt. Er lief parallel zum jetzigen Renderer, überschrieb beim Laden dessen
Funktionen und ließ die Arena einfrieren (0.72.1). Der Code steht in der
Git-Historie (vor Commit „World 0.72.4“).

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

- **P1 fertig:** echte 3D-Boss-Arena (three.js) – runder Boden, Wand, vier Pfosten,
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
