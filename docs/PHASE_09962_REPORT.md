# 0.99.62 – Gameplay-Fortsetzung ab 0.99.61

Stand: 16.12.2026. Basis: Branch `fix/09960-09961-minimap-compass-debug`, Commit
`91b8728` (0.99.61, Phase 1 + Debug-Anzeige). Die Arbeit aus 0.99.60/0.99.61
wurde nicht ueberschrieben, sondern geprueft und fortgesetzt.

## Material und Ausgangsstand

- `pictures(1).zip` (35 Screenshots) und `IMG_6875.jpeg` liegen im Chat und im
  Arbeitsordner weiterhin **nicht** vor. Eine Bildanalyse wurde nicht erstellt.
  Die Teehaeuser/Laternen (`IMG_6853`) und die Dungeon-Referenz (`IMG_6875`)
  konnten daher nicht ausgewertet werden.
- Git: Branch `fix/09960-09961-minimap-compass-debug`, Commit `91b8728`
  vorhanden, Arbeitsbaum vor dieser Runde sauber. `main` @ `879b1d6` (0.99.59).
- Phase 1 (Minimap/Kompass/Koordinaten) und Debug-Box sind vorhanden; die
  zugehoerigen Tests liefen erneut gruen (`minimap_compass_runtime.js` 11/11,
  `minimap_compass.py` 28/28, `debug_overlay_runtime.js` 6/6).
- Vorhandene Tests decken ab: Minimap/Debug, Gebaeudemassstab
  (`scale_interiors.py`), Innenraum-Audit, Boss-Hallen, Wendeltreppe
  (`tower_spiral.py`), Dungeon-Welt/Lebenszyklus/Boss, Kampf-HUD, Grafikwechsel
  (`visual_switch.py`), Spielstand, NPC-Persistenz, Gameplay-E2E. Es fehlten
  Tests fuer automatisches Klettern, Quest-Freischaltung, Strassenhaendler und
  den neuen HUD-Stand.

## Umgesetzt in 0.99.62

### Phase 9 (Teil): Boss-HP nur als Balken (Punkt 25)

- **Problem:** `js/combat-hud.js` zeichnete unter dem Bossbalken zusaetzlich
  `HP 780 / 780`. Auf schmalen Displays nahm die Zeile Platz weg.
- **Ursache:** Eigene Textzeile `txt(c, SW.t('hud_hp') + ...)` unter dem Balken;
  das Bosspanel war mit `fs * 4.35` hoch fuer diese Zeile.
- **Loesung:** Textzeile entfernt, Panelhoehe auf `fs * 3.0` reduziert. Der
  Bossname wird nun konservativ nach Breite gekuerzt (auch bei schmaler
  Systemschrift, mindestens `0.56 * fs` je Zeichen), damit lange Namen sicher
  mit `…` enden.
- **Tests:** `tests/combat_hud.py` angepasst (Boss-HP-Zahl muss fehlen) –
  **61/61** lokal in Chromium 852x393.

### Phase 4 (Teil): Automatisches Klettern, kein Kletterknopf

- **Problem:** Fester Knopf `#world-climb` und Taste `C` (`climbHeld`) waren
  noetig; an steilen Haengen stoppte die Figur ohne Taste.
- **Ursache:** `js/player.js` pruefte `SW.Input.climbHeld` bei `dh > .5`;
  `js/ui.js` erzeugte und zeigte `#world-climb`, `css/main.css` hatte drei
  Regeln dafuer.
- **Loesung:** Klettern startet automatisch bei `dh > .5` (auf 0,7 Kacheln),
  solange Ausdauer fuer den Schritt da ist (`CLIMB_COST * dt`); es kostet
  weiter Ausdauer und laeuft von der aktuellen Position am Hang weiter.
  Kleine Huegel (`dh <= .5`) und Turmtreppen loesen kein Klettern aus. Knopf
  `#world-climb`, seine Logik und CSS-Regeln sind entfernt; `dungeon-world.js`
  blendet ihn nicht mehr aus. Die 3D-Kletteranimation nutzt weiter `p.climbing`.
- **Tests:** neu `tests/climb_runtime.js` **5/5** (Steilhang ohne `climbHeld`,
  Weiterklettern, Stopp ohne Ausdauer, kleiner Huegel, kein Knopf/Tastenzwang
  im Code). `tests/regression.py` Teil 8 auf Auto-Klettern umgestellt; Teil 8
  wurde lokal nicht komplett ausgefuehrt (langlaufender 3D-Teil).

### Phase 8 (Teil): Haendler auf der Strasse ist ein echter NPC

- **Problem:** Ereignis `merchant_travel` zeigte nur Hinweis und Markierung;
  es gab keinen Haendler-NPC. Hinweis und NPC konnten auseinanderfallen.
- **Ursache:** `js/events.js` erzeugte nur `E.cur` und rief ein Banner; NPCs
  werden ausschliesslich aus `SW.Shop.npcs` gezeichnet und angesprochen.
- **Loesung:** Beim Ereignis wird `ev_merchant` (Rolle `general`, fest am
  Ereignisort, Terrainhoehe kommt aus der bestehenden 2D/3D-Zeichnung) in
  `SW.Shop.npcs` gesetzt. Ohne NPC-Liste oder ohne freien Platz erscheint kein
  Hinweis. Beim Aufloesen/Ablauf/Reset wird der NPC entfernt, beim Laden aus
  dem Spielstand wieder gesetzt. `js/shops.js` bewegt Ereignis-NPCs nicht mit
  dem Tagesablauf. Das Ereignis notiert `merchant` fuer Quest-Freischaltungen.
- **Tests:** neu `tests/merchant_event_runtime.js` **4/4** und in
  `tests/phase_09962.py` im echten Browser geprueft.

### Phase 11: Quests werden freigeschaltet

- **Problem:** `Q.status()` lieferte `avail` fuer jede Quest ohne `req`;
  `SW.Menus.quests` listete fast alle 89 Quests sofort, Marker erschienen
  ueberall.
- **Ursache:** Kein Freischaltungszustand; die Questliste filterte nur nach
  Status, nicht nach Bekanntheit.
- **Loesung (`js/quests.js`):**
  - Neue Zustaende `Q.seen` (gesprochene Geber) und `Q.ev` (gesehene
    Ereignisse), gespeichert in `Q.dump()` und geladen in `Q.load()`.
  - `Q.talk(npcId)` wird bei `Q.open` aufgerufen und schaltet die Quests dieses
    Gebers frei. `Q.unlocked(q)` prueft zusaetzlich optionale Datenfelder
    `unlock.talk`, `unlock.region` (gegen `SW.UI.seen`, besuchte Regionen) und
    `unlock.event` (gegen `Q.ev`); Voraussetzungen `req` bleiben unveraendert.
  - `Q.visible(q)` steuert die normale Questliste: laufende, abschliessbare und
    erledigte Quests plus freigeschaltete Angebote. Versteckte Quests
    (`hidden: true`) erscheinen erst nach Abschluss in der Liste.
  - `Q.mark(npcId)` setzt Marker nur noch fuer freigeschaltete, nicht
    versteckte Angebote.
  - Alte Spielstaende ohne `seen`-Feld werden als `legacy` voll freigeschaltet
    geladen; `legacy` wird mitgespeichert, damit er nach erneutem Laden bleibt.
    Neue Spielstaende starten gesperrt.
- **Tests:** neu `tests/quest_unlock_runtime.js` **9/9**, neu
  `tests/phase_09962.py` **14/14** (echter Browser: leere Liste, Freischaltung
  durch Gespraech, Menue, versteckte Quest, Speichern/Laden, alter Spielstand,
  Haendler-NPC), `tests/gameplay_e2e.py` **11/11**.

### Phase 10, Punkte 1 und 2: Grafikwechsel und Ladeanzeige

- Bereits in 0.99.59 umgesetzt (`SW.Visual.beginSwitch/endSwitch`, Buttonsperre,
  Ladeanzeige bis zum Ende, Rueckfall auf den alten Stil). In dieser Runde
  lokal erneut geprueft: `tests/visual_switch.py` **27/27** in Chromium
  852x393. Keine neuen Aenderungen noetig.

### Geprueft, nicht geaendert

- `tests/scale_interiors.py` (Massstab, Moebel in Waenden, Tuerkorridor,
  GLB-Normalisierung, Kollisionskoerper): gruen (Ausgabe endet mit „keine
  Laufzeitfehler“).
- `tests/tower_spiral.py` (Wendeltreppe sichtbar, keine Laufzeitfehler): gruen.
- Node-Suite erneut gruen: `polish_runtime.js` 20/20, `world_life_runtime.js`
  44/44, `minimap_compass_runtime.js` 11/11, `debug_overlay_runtime.js` 6/6.
- `node --check` fuer alle `js/*.js`, `js/engine/*.js`, `3d/js/*.js`: ok;
  `py_compile` fuer geaenderte Tests: ok.

## Offene Aufgaben und tatsaechliche Ursachen

- **Phase 2 (einheitlicher Massstab):** `SW.SCALE` und `docs/SCALE_GUIDE.md`
  existieren; ohne Screenshots keine neue Pruefung der sichtbaren Groessen.
  Neue Gebaeude nutzen bereits `SW.SCALE`, eine zusaetzliche automatische
  Pruefung fehlt.
- **Phase 3 (Gebaeude-/Innenraumkollisionen):** `interiorAudit` und
  Tuerkorridor sind gruen; keine neue Pruefung aller 64 Standorte auf
  Einsinken/Terrainhoehe oder Durchgaenge durch Dacher.
- **Phase 4 (Rest):** Auf Baeume/Felsen/Mauern springen und dort stehen fehlt
  (Kollision blockiert nur, es gibt keine begehbare Oberkante). Baumkollider
  sind laut vorhandenem Regressionstest nur am Stamm; Teil 8 wurde lokal nicht
  komplett ausgefuehrt.
- **Phase 5 (Tuerme):** Wendeltreppe und Sichtbarkeit sind getestet; kein neuer
  Umbau von Turmeingang oder Zwischenebenen in dieser Runde.
- **Phase 6 (Dungeons):** `js/dungeon-world.js` ist eine begehbare 2D-Canvas-
  Welt mit Raumgraph, Tueren, Schluesseln, Raetseln, Gegnern und Boss, aber
  keine 3D-Raumarchitektur mit hohen Decken/Saeulen. Fuenfter
  Cloudsteppe-Dungeon fehlt weiter; `IMG_6875.jpeg` fehlte fuer die Referenz.
- **Phase 7 (Lite/Pixel):** Beide Stile zeichnen den Dungeon ueber denselben
  Canvas-Pfad; getrennter Geraetetest steht aus.
- **Phase 8 (Rest):** Haendler ist umgesetzt; Teehaeuser/Laternen aus
  `IMG_6853`, organische Dorfanordnung und regionsabhaengige Gestaltung sind
  offen (Bild fehlte).
- **Phase 9 (Rest):** Boss-HUD ist umgesetzt. Eigene Rigs/Animationen fuer
  Bandit Chief, Ruin Warden und Mist Guardian fehlen weiter (nur Oni hat ein
  Rig; die anderen nutzen prozedurale Figuren). HUD-Vereinheitlichung von
  Herzen/Ausdauerring zwischen normalem und Kampf-HUD ist nicht neu gestaltet
  (UI-Redesign zurueckgestellt).
- **Phase 10 (Rest):** Punkt 30 (weitere Screenshot-Fehler) ohne Bilder offen.
- **Phase 12:** Volle Python-Regression lief nicht komplett lokal
  (`regression.py` Teil 8 und die uebrigen Teile nicht in dieser Runde);
  kein echtes iPhone/Safari; Graphify/Doku werden nach dieser Runde
  aktualisiert.

## Testuebersicht (lokal, 16.12.2026)

| Test | Ergebnis |
|---|---|
| `node tests/climb_runtime.js` | 5/5 gruen |
| `node tests/quest_unlock_runtime.js` | 9/9 gruen |
| `node tests/merchant_event_runtime.js` | 4/4 gruen |
| `node tests/minimap_compass_runtime.js` | 11/11 gruen |
| `node tests/debug_overlay_runtime.js` | 6/6 gruen |
| `node tests/polish_runtime.js` | 20/20 gruen |
| `node tests/world_life_runtime.js` | 44/44 gruen |
| `python tests/phase_09962.py` (Chromium 852x393) | 14/14 gruen |
| `python tests/combat_hud.py` (Chromium 852x393) | 61/61 gruen |
| `python tests/visual_switch.py` (Chromium 852x393) | 27/27 gruen |
| `python tests/minimap_compass.py` (Chromium 852x393) | 28/28 gruen |
| `python tests/gameplay_e2e.py` (Chromium 852x393) | 11/11 gruen |
| `python tests/scale_interiors.py` | gruen (ohne Laufzeitfehler) |
| `python tests/tower_spiral.py` | gruen (ohne Laufzeitfehler) |
| `tests/regression.py` Teil 8 | nicht lokal komplett gelaufen (geaendert, in CI) |

## Versionsstand und PR-Status

- Version **0.99.62** in `js/config.js`, `?v=0.99.62` in allen 96 Skript-Tags
  in `index.html`; Cache-Name in `sw.js` kommt aus `js/config.js`.
- Kein Push und kein PR: In der Arbeitsumgebung fehlt ein Schreibzugriff auf
  GitHub. Die Aenderungen liegen lokal auf dem Branch
  `fix/09960-09961-minimap-compass-debug` (Commit folgt auf `91b8728`).
- Keine erledigte Phase als gemergt oder als PR bezeichnet; `main` bleibt
  unveraendert.
