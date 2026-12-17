# 0.99.60–0.99.61 – Minimap, Kompass, Koordinaten und Debug-Anzeige

Stand: 16.12.2026. Basis: `main` @ 0.99.59. Ziel dieses Berichts: Phase 1
(Kamera/Minimap/Kompass/Koordinaten) und Punkt 29 (Debug-Anzeige) des grossen
Auftrags. Die uebrigen Phasen 2–9, 10 (Punkte 28, 30) und 12 bleiben offen.

## Verfuegbares Material

- `pictures(1).zip` (35 Screenshots) und `IMG_6875.jpeg` lagen dem Chat und
  dem Arbeitsordner **nicht** vor. Die Screenshot-Tabelle nach Dateiname
  konnte deshalb nicht erstellt werden. Alle Aussagen unten stammen aus Code
  und Tests, nicht aus den Bildern.
- Das Repository wurde von `https://github.com/gegggo/samurai-game` (Branch
  `main`, 0.99.59) gelesen.

## 0.99.60 – Phase 1: Minimap, Kompass, Koordinaten

### Problem
1. Minimap war fest nach Norden ausgerichtet und drehte sich nicht mit der
   Blickrichtung.
2. Die Himmelsrichtung stand in einem separaten kleinen Quadrat (`#compass`)
   unter der Minimap, nicht am Kartenrand.
3. Die Koordinatenanzeige (`#pos`) hatte einen dunklen Kasten mit Rahmen und
   einer zusaetzlichen Flaeche; auch im grossen Kartenbild lag ein dunkles
   Rechteck hinter `X/Y`.

### Ursache
- `drawMini()` in `js/ui.js` zeichnete das Uebersichtsbild ohne Rotation und
  drehte nur das Spielersymbol (`p.face + Math.PI / 2`).
- `js/ui.js` schrieb die 8-Wege-Richtung in `#compass`; `index.html` und
  `css/main.css` enthielten das Element und eigene Kastenregeln.
- `#pos` wurde von der gemeinsamen HUD-Regel (`#compass, #pos, #season,
  #banner`) mit Hintergrund, Rahmen und Schatten versehen.

### Loesung
- `U.miniRot(face) = -(face + PI/2)` dreht Karte, POI, Schreine, Tuerme,
  Tor, Questziele, Pins und Randpfeile; der Spieler bleibt in der Mitte.
  Das Spielersymbol zeigt immer nach oben (Karte dreht, nicht das Symbol).
- Weiches Nachziehen ueber `U.angleStep` (kuerzester Winkel, ueber ±PI) mit
  20 Bildern pro Sekunde (`mt = .05`), kein Sprung bei Richtungswechsel.
- Himmelsrichtungen N/O/S/W (Sprache ueber `dir_*`) sitzen am Kartenrand
  (Radius 0.385 der Kartenbreite), drehen mit der Karte; die Richtung, die
  oben liegt (`U.compassAt(face)`), ist gold und groesser. Der rote
  Nordpfeil und das separate `#compass`-Quadrat sind entfernt.
- `#pos`: `background: none`, `border: 0`, `box-shadow: none`, weisse Schrift
  mit Textkontur/Schatten, linksbuendig direkt unter der Minimap, mit
  Abstandsregeln fuer 520 px, 480 px und Weltkampf (`body.wcombat`).
- Karten-Koordinaten im grossen Kartenbild: dunkles Rechteck entfernt,
  weisse Schrift mit dunkler Kontur.

### Geaenderte Dateien
- `js/ui.js`, `index.html`, `css/main.css`, `js/config.js` (Version)
- `tests/minimap_compass_runtime.js` (neu), `tests/minimap_compass.py` (neu)
- `tests/regression.py` (HUD-Pruefung Teil 8 auf neuen Stand)
- `.github/workflows/regression.yml` (beide neue Tests)

### Tests und Ergebnisse
- `node tests/minimap_compass_runtime.js` – **11/11** (Drehmathematik,
  Himmelsrichtungen, echtes `drawMini` mit Canvas-Attrappe: Blick Nord ->
  N oben/O rechts/S unten/W links; Blick Ost -> O oben/N links/S rechts/W
  unten; Drehwinkel -90 Grad; alte Kompass-/Rechteckreste entfernt; CSS).
- `python tests/minimap_compass.py` (Chromium headless, 852×393) – **28/28**:
  `#compass` fehlt, `#pos` ohne Hintergrund/Rahmen, weiss mit Schatten,
  direkt unter der Minimap; Karte dreht mit Blickrichtung; alle vier
  Himmelsrichtungen am Rand, aktive Richtung oben und gold; gelber Pin
  oestlich des Spielers liegt bei Nordblick rechts und bei Ostblick oben;
  Spielerpfeil bleibt in der Mitte; keine JS-Fehler.
- `node tests/polish_runtime.js` – **20/20** (CSS-Safe-Area unveraendert).
- `node --check js/ui.js`, `python -m py_compile tests/minimap_compass.py
  tests/regression.py` – ok.
- `tests/regression.py` Teil 8 mit der geaenderten HUD-Pruefung wurde
  **nicht** komplett ausgefuehrt (langlaufender 3D-Teil, in CI).

### Bekannte Einschraenkungen
- Kein echtes iPhone/Safari; nur Chromium headless. Lite und Pixel nutzen
  dasselbe `js/ui.js` und dieselbe 2D-Zeichenlogik; ein getrennter Lauf in
  beiden Stilmodi auf einem Geraet steht aus.
- In 3D dreht die Karte mit `p.face` (Bewegungsrichtung der Figur), nicht
  mit der frei schwenkbaren Kamera. Der Auftrag verlangte die Drehung
  ausdruecklich fuer Lite und Pixel.
- Die grosse Karte bleibt nordorientiert; die alte Schnellreise- und
  Markierungslogik ist unveraendert und wurde nicht neu geprueft.

## 0.99.61 – Phase 10, Punkt 29: Debug-Anzeige

### Problem
Die Messbox `#perf3d` erschien beim Betreten der Welt automatisch, mit
mindestens 210 px Breite, 11-px-Schrift, 6 px Innenabstand, vier Zeilen und
einem 32 px hohen JSON-Knopf. Sie verdeckte auf dem iPhone einen grossen
Teil der oberen rechten Spielwelt.

### Ursache
`js/engine/performance.js` (`ensureBox`, `maybeAuto`) und
`3d/js/world3d.js` (`V.show`) zeigen die Box automatisch; die Styles setzten
`min-width:210px` und `width:100%` fuer den Knopf.

### Loesung
- Box startet eingeklappt: 10-px-Schrift, 3 px Innenabstand, keine
  Mindestbreite, erste Zeile kurz (`FPS 60 · 16.7 ms · max 33`).
- Neuer kleiner Pfeil-Knopf `#perf-more` klappt alle vier Zeilen auf/zu
  (`aria-expanded`, `SW.Perf.setOpen`). JSON-Knopf `#perf-export` bleibt.
- `SW.Perf.text()` und `snapshot()` liefern weiter alle Werte; keine zweite
  Messung.

### Geaenderte Dateien
- `js/engine/performance.js`, `js/config.js` (Version)
- `tests/debug_overlay_runtime.js` (neu)
- `.github/workflows/regression.yml`

### Tests und Ergebnisse
- `node tests/debug_overlay_runtime.js` – **6/6**: eingeklappt, kompakt,
  Text vollstaendig, Auf-/Zuklappen, Hide/Show, keine alte Mindestbreite.
- `node --check js/engine/performance.js` – ok.

### Bekannte Einschraenkungen
- Kein Sicht-/Geraetetest auf dem iPhone. `tests/device_metrics.py` wurde
  lokal nicht ausgefuehrt (nutzt `?metrics=1`, Box und JSON-Knopf bleiben
  vorhanden; der Text enthaelt weiter `FPS` und `heap`).

## Gesamtstand der Tests (lokal, 16.12.2026)

| Test | Ergebnis |
|---|---|
| `node tests/minimap_compass_runtime.js` | 11/11 gruen |
| `python tests/minimap_compass.py` (Chromium 852×393) | 28/28 gruen |
| `node tests/debug_overlay_runtime.js` | 6/6 gruen |
| `node tests/polish_runtime.js` | 20/20 gruen |
| `node --check` geaenderte JS-Dateien | gruen |

Nicht ausgefuehrt: volle CI, `tests/regression.py` (alle Teile), 3D-Tests,
`tools/validate_data.py` (Playwright-Import in System-Python fehlt; kein
Datenwert geaendert), echte Geraete.

## Offene Aufgaben aus dem grossen Auftrag (nicht umgesetzt)

- **Phase 2 (Gebaeude/Massstab):** vorhandene Tabelle `SW.SCALE` und
  `docs/SCALE_GUIDE.md` nicht ueberarbeitet; keine neue Massstabspruefung der
  35 Screenshots (Bilder fehlten).
- **Phase 3 (Innenraeume/Kollisionen/Boden):** `SW.World.interiorAudit()`
  unveraendert; Wandstärken, Collider-Formen und Terrainanpassung nicht neu
  gebaut.
- **Phase 4 (Klettern/Springen):** Der Kletterknopf `#world-climb` existiert
  weiter in `js/ui.js`, und `js/player.js` verlangt `SW.Input.climbHeld`
  (fester Schwellwert `dh > .5`). Automatisches Klettern mit Erkennung der
  Oberflaeche fehlt. Baum-/Objektkollision nicht angefasst.
- **Phase 5 (Aussichtstuerme):** vorhandene Wendeltreppe (0.99.54) nicht
  weiter geprueft oder umgebaut.
- **Phase 6 (Dungeons):** vorhandener begehbarer Dungeon-Komplex (0.99.56)
  nicht neu gestaltet; 5. Cloudsteppe-Dungeon weiter offen; keine neue
  Referenz-Auswertung von `IMG_6875.jpeg` (Datei fehlte).
- **Phase 7 (NPCs/Weltobjekte):** Haendler-Hinweis, kleine Objekte,
  Dorfanordnung nicht untersucht.
- **Phase 8 (Bosse/HUD):** Bossanimationen nicht angefasst. Gefundene Stelle
  fuer Punkt 25: `js/combat-hud.js` zeichnet unter dem Bossbalken weiter
  `HP x / y` (`txt(c, SW.t('hud_hp') + ...)`); Punkt 26 (HUD vereinheitlichen)
  offen.
- **Phase 9 (Quests):** Ursache gefunden: `Q.status()` in `js/quests.js`
  liefert `avail` fuer jede Quest ohne `req`; `SW.Menus.quests` listet alle
  Quests mit Status `avail/active/ready/done`. Ein Freischaltungssystem mit
  Gespraech/Region/Vorquest und Migration fuer alte Spielstaende fehlt.
- **Phase 10:** Punkt 28 (Grafikwechsel auf dem iPhone) nicht neu getestet;
  Punkt 30 (weitere Fehler aus Screenshots) ohne Bilder nicht bearbeitbar.
- **Phase 11/12:** neue Tests fuer die offenen Bereiche, volle Regression,
  Graphify-Update, PRs und iPhone-Test stehen aus.

## PR-Status

Kein Push und kein PR: In dieser Arbeitsumgebung fehlt ein Schreibzugriff
auf GitHub (das geklonte Repository ist nur lesbar; die GitHub-App-Werkzeuge
brauchen den kompletten Inhalt jeder geaenderten Datei und koennen die
grossen Dateien `js/ui.js`, `css/main.css`, `tests/regression.py` und die
Dokumente nicht wirtschaftlich uebertragen). Die Aenderungen liegen lokal
auf dem Branch `fix/09960-09961-minimap-compass-debug`.
