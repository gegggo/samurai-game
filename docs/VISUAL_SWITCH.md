# Grafikwechsel (0.99.59)

Der Wechsel zwischen Pixel, Lite und 3D hat einen zentralen Zustand in
`js/visual.js`. `js/main.js` (Loader) fuehrt ihn aus; `js/menus.js` sperrt die
Buttons und zeigt den aktuellen Stil.

## Zentraler Zustand

`SW.Visual.state()` liefert:

```js
{ mode: 'pixel' | 'lite' | '3d', switching: false, target: null,
  error: null, generation: 0, switchStartedAt: 0 }
```

- `SW.Visual.beginSwitch(mode)` startet genau einen Wechsel. Ein zweiter Aufruf
  und `SW.Visual.set()` ohne `{ force: true }` werden abgewiesen.
- `SW.Visual.endSwitch(ok, err)` beendet den Wechsel immer, auch nach einem
  Fehler. `error` bleibt fuer die Diagnose gesetzt.
- `SW.Visual.set(mode, { force: true })` setzt den Modus nur innerhalb des
  Loaders oder beim Rueckfall. Es speichert die Wahl in `localStorage`.

## Ablauf

1. `SW.Loader.switchTo(mode, after)` prueft Kampf/Arena und `beginSwitch`.
2. Alle Buttons mit `data-visual` werden deaktiviert (`disabled`,
   `aria-disabled="true"`), der Ladebildschirm startet.
3. Der Modus wird gesetzt. Beim Verlassen von 3D werden `World3D` und der
   Arena-Renderer angehalten/freigegeben; der Modell-Cache bleibt.
4. Bei 3D werden Three.js und die 3D-Module geladen, dann `World3D.show()`
   aufgerufen. Erst danach gilt der Wechsel als fertig.
5. Fehler (kein WebGL, Datei fehlt, `World3D.show()` scheitert): zurueck zum
   vorherigen Stil, 3D-Renderer freigeben, Meldung `visual_3d_fail`, Buttons
   entsperren. Kein halber 3D-Zustand.
6. `endSwitch()` und `after()` laufen in jedem Fall, aber erst nachdem der
   Ladebildschirm seine Mindestdauer erreicht hat und ausgeblendet ist. Erst
   dann werden die Buttons wieder aktiviert; ein zweiter Wechsel bleibt bis
   dahin gesperrt.

## Trennung der Plattformen

- Pixel/Lite laden keine Three.js-Dateien. `3d/loader.js` wird nur beim Wechsel
  auf 3D aktiv; `SW.World3D` bleibt dann undefiniert.
- 3D nutzt `webglworld` (Welt) und `webgl3d` (Arena). Beim Verlassen wird
  `webglworld` entfernt und `webgl3d` angehalten/versteckt.
- Es gibt eine Spielschleife (`SW.Engine`, System `game`). `World3D` startet
  keine eigene RAF, solange die Engine laeuft.
- Der begehbare Dungeon (`js/dungeon-world.js`) zeichnet in Lite/Pixel direkt
  auf Canvas und laedt kein Three.js.

## Tests

`tests/visual_switch.py` (27 Checks, 852x393):

- drei Buttons, Start entsperrt, Start im Pixel-Stil
- Lite-Wechsel: Status, gesperrte Buttons, zweiter Wechsel und direktes `set`
  abgewiesen, danach entsperrt
- 3D-Wechsel: Status, gesperrte Buttons, `World3D.ready`, genau ein Canvas,
  genau eine Spielschleife
- Rueckkehr zu Pixel: 3D-Renderer frei, kein aktives 3D-Canvas
- Fehlerpfad: `View3D.ensure` schlaegt fehl, Stil bleibt Pixel, Fehler im
  Zustand, Buttons frei, keine Laufzeitfehler

Screenshots: `docs/screenshots/visual-settings-lite.png`,
`visual-settings-3d.png`, `visual-settings-error.png`.

Grenzen: kein echtes iPhone/Safari getestet. Der Test nutzt Chromium mit
WebGL/Software-Renderer; ein Geraet ohne WebGL wird ueber den Fehlerpfad
abgedeckt, nicht auf echter Hardware.
