# Obscura-Tests und Kompatibilität

Obscura ist ein schlanker Browser ohne die üblichen Canvas-Bildfunktionen:
`drawImage(<img>)` und `createPattern` liefern leere Flächen, CDP-Touch fehlt.
Das Spiel läuft dort weiter, weil die Engine das beim Start selbst erkennt.
Hier steht, wie man das prüft und was dafür geändert wurde.

## So testen

Obscura-Pfad setzen (Binary liegt nicht im Repo):

```sh
export OBSCURA=/pfad/zu/obscura
```

**1. Smoke-Test (Seite lädt, Daten da, „New game“ klickbar):**

```sh
tools/test-game.sh
VISUAL=lite tools/test-game.sh      # optional: Grafikstufe erzwingen
PORT=8123 WAIT=3 tools/test-game.sh # Port / Wartezeit
```

Prüft `SW.dataOk`, `window.__e` (JS-Fehler) und die Engine-Proben
`SW.Render.patternOk` / `SW.Render.imgDrawOk`. Exit 1 bei Daten- oder JS-Fehler.
Screenshots und Logs landen in `artifacts/test/` (gitignored).

**2. Touch-/Joystick-Test:**

```sh
node tools/test-touch.mjs
```

Startet Server und `obscura serve`, setzt einen synthetischen
`PointerEvent(pointerType:'touch')` auf den Joystick (weil
`Input.dispatchTouchEvent` fehlt) und prüft, ob sich die Figur bewegt.
Screenshot: `artifacts/test/touch.png`.

Fehlt das Binary, bricht das Skript mit Exit 2 und klarer Meldung ab.

## Änderungen dafür im Repo

- **`js/render.js` – zwei Engine-Proben beim Start:**
  - `PATTERN_OK` (`SW.Render.patternOk`): Engine malt `createPattern` nicht →
    Terrain flächig, Weg-Textur entfällt (`roadPattern` gibt `null` zurück).
  - `IMG_DRAW_OK` (`SW.Render.imgDrawOk`): Engine malt `<img>` nicht auf Canvas →
    alle Bild-Pfade (Kacheln, Biome, Props, Figuren, Sprites, Pickups, Übergänge)
    werden übersprungen, die prozedurale Ersatzzeichnung übernimmt.
  - In Chrome/Firefox/Safari bleibt beides `true`, Darstellung wie vorher.
- **`data/bundle.js` + `tools/build_data_bundle.py`:** alle Daten in einer Datei,
  geparste Objekte statt Rohtext. `js/dataload.js` nimmt das Bundle zuerst –
  dadurch **kein synchroner XHR** im Normalfall (Obscura meldet dort `status 0`
  und leere Antworten). Einzel-JSON per XHR nur als Notfall.
- **`tools/test-game.sh`**, **`tools/test-touch.mjs`:** die zwei Tests oben.
- **`tests/regression.py` (Teil 3):** Prüfung, dass beide Proben im Code sind.
- **`.gitignore`:** `artifacts/test/`, `.venv/`, `node_modules/`, `__pycache__/`.

## Grenzen

- Die Skripte brauchen Obscura **lokal**; in der Cloud-VM gibt es das Binary nicht.
  Dort sind nur `bash -n` / `node --check` gelaufen, kein echter Obscura-Lauf.
- Ohne Bild-Pfade ist die Optik flächiger (weniger Textur, keine Sprites) – gewollt.
- Der Fallback wurde in Chromium mit absichtlich lahmgelegtem `drawImage(<img>)`
  gegengeprüft: keine JS-Fehler, Szene bleibt hell und lesbar.
