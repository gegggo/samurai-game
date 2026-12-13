# Welt- und Questlücken – Phase 4

Stand: 13.12.2026, Branch `feat/completion-phase1`, Grundlage `main` (`cd9cf06`) plus die drei
Spezialquests aus Phase 1. Keine Spielinhalte geändert.

## Methode

- Regionen exakt aus dem Code: `js/world.js` in Node geladen (`vm`), mit den 15
  Layout-Dateien in der Reihenfolge aus `index.html`. `W.regionAt` nutzt dieselbe
  verzerrte Grenze wie im Spiel (`js/world.js:37-46`), keine Schätzung.
- Zählung: Schrein = `data/world.json → shrines[x,y]`; POI = `W.POI` (`js/world.js:419-531`);
  Raum = Struktur mit `door` und `roomItems` (`js/world.js:402-405`); NPC/Gegner/Quest
  über die Koordinaten in `data/world.json` bzw. `data/quests.json` (Geber-Region).
- Ergebnis der Prüfung: 85 Quests (82 + `sm_will`, `sw_escape`, `km_enlightenment`),
  64 NPCs, 257 Gegnerpunkte, 39 Schreine, 38 POIs, 394 Strukturen, **52 Räume**, 12 Inschriften.
- Befehle: `node`-Skript (nur lesen) für Regionen und Quests, Exit 0. Kein Browser,
  keine Sichtprüfung.

## Regionsmatrix (gemessen)

`Sch` = Schreine, `POI` = Marker, `Rä` = Räume, `NPC`, `Geg` = Gegnerpunkte, `Q` = Quests mit Geber in der Region.

| # | Region | Sch | POI | Rä | NPC | Geg | Q |
|---:|---|---:|---:|---:|---:|---:|---:|
| 0 | Hinode Village | 2 | 1 | 8 | 7 | 15 | 10 |
| 1 | Bamboo Forest | 1 | 1 | 0 | 1 | 6 | 2 |
| 2 | Mountain Shrine | 1 | 1 | 1 | 1 | 4 | 2 |
| 3 | Western Woods | 2 | 2 | 1 | 4 | 11 | 4 |
| 4 | Mirror Lake | 4 | 2 | 0 | 1 | 20 | 1 |
| 5 | Iron Peaks | 2 | 1 | 0 | 1 | 13 | 2 |
| 6 | Forgotten Ruins | 2 | 1 | 0 | 1 | 18 | 2 |
| 7 | Bandit Camp | 0 | 0 | 0 | 1 | 8 | 3 |
| 8 | Hollow Caves | 2 | 1 | 2 | 1 | 20 | 2 |
| 9 | Moonlit Grove | 1 | 1 | 0 | 1 | 4 | 2 |
| 10 | Stone Garden | 1 | 2 | 1 | 1 | 3 | 9 |
| 11 | Reed Marsh | 2 | 1 | 0 | 1 | 12 | 2 |
| 12 | Frostpeaks | 2 | 1 | 0 | 1 | 10 | 2 |
| 13 | Ember Crater | 1 | 1 | 0 | 1 | 4 | 2 |
| 14 | Dust Dunes | 1 | 1 | 0 | 1 | 4 | 2 |
| 15 | Sun Coast | 5 | 1 | 0 | 1 | 39 | 2 |
| 16 | Karst Spires | 4 | 5 | 6 | 7 | 8 | 3 |
| 17 | Sakura Grove | 1 | 2 | 16 | 6 | 4 | 2 |
| 18 | Abandoned Fortress | 1 | 2 | 1 | 1 | 5 | 2 |
| 19 | Whispering Vale | 1 | 3 | 1 | 1 | 5 | 4 |
| 20 | Dragonwall | 0 | 1 | 0 | 1 | 5 | 2 |
| 21 | Spirit Valley | 0 | 1 | 0 | 1 | 4 | 3 |
| 22 | Frostwall | 0 | 1 | 0 | 1 | 4 | 2 |
| 23 | Cloudsteppe | 0 | 1 | 0 | 1 | 4 | 2 |
| 24 | Jade Highlands | 0 | 1 | 0 | 1 | 5 | 2 |
| 25 | Verdant Basin | 1 | 1 | 1 | 1 | 4 | 2 |
| 26 | Sunset Reach | 0 | 1 | 7 | 3 | 3 | 2 |
| 27 | Amber Downs | 0 | 1 | 7 | 3 | 3 | 2 |
| 28 | Petalfall Terrace | 0 | 0 | 0 | 3 | 3 | 2 |
| 29 | Tidefall Cove | 0 | 0 | 0 | 3 | 3 | 2 |
| 30 | Saltwind Shore | 1 | 0 | 0 | 3 | 3 | 2 |
| 31 | Emberfall Coast | 1 | 0 | 0 | 3 | 3 | 2 |

Summen: 39 / 38 / 52 / 64 / 257 / 85.

## Prüfung der behaupteten Lücken

### 1. Fünf Regionen ohne Schrein (20–24)

- **Für 20–24 bestätigt:** alle fünf haben 0 Schreine (`data/world.json`, `W.regionAt`).
- **Als Gesamtzahl falsch:** 10 Regionen haben keinen Schrein – zusätzlich 7, 26, 27, 28, 29.
- Nächster Schrein ab Regionsmitte: 20 = 1068 Kacheln, 21 = 1347, 22 = 629, 23 = 599,
  24 = 1134. Region 7 = 403, 26 = 679, 27 = 756, 28 = 757, 29 = 1025.
- **Bewertung:** echte Lücke für 20–24. Jede Region hat einen Questgeber und zwei Quests,
  aber keinen Speicher-/Segen-/Schnellreiseanker. 26/27 sind Dörfer mit 7 Räumen ohne
  Schrein (Komfortlücke). 28/29 haben drei NPCs und zwei Quests, aber weder Schrein noch POI.

### 2. Vier Regionen ohne POI (28–31)

- **Für 28–31 bestätigt:** alle vier haben 0 POI-Marker.
- **Korrigiert:** es sind **fünf** – Region 7 hat ebenfalls keinen POI.
- Zusätzlich: `poi_saltwind` und `poi_emberfall` sind in `js/region-saltwind.js` und
  `js/region-emberfall.js` übersetzt, werden aber nie in `W.POI` eingetragen
  (`js/world.js:513-530`). Das ist eine **Integrationslücke**, kein fehlender Inhalt.
- **Bewertung:** 28/29 = echte Lücke (Inhalt ohne Kartenanker); 30/31 = Marker fehlt nur;
  7 = Teil der Namenslücke unten.

### 3. 20 von 32 Regionen ohne Innenraum

- **Bestätigt:** 20 Regionen ohne Struktur mit `door`: 1, 4, 5, 6, 7, 9, 11, 12, 13, 14,
  15, 20, 21, 22, 23, 24, 28, 29, 30, 31.
- **Ursache:** In 18 dieser Regionen gibt es **gar keine** Strukturen. Region 6 hat 46
  Mauer-/Ruinenstücke ohne Tür; 18 und 19 haben je einen Raum. Es fehlen also nicht
  Innenräume, sondern Gebäude.
- **Bewertung:** überwiegend **absichtlich**. Wildnis, See, Schlucht, Ruinen und Küsten
  brauchen keine Häuser. Echte Lücke nur Region 7 (versprochenes Lager, kein Gebäude) und
  die frontier-Regionen 20–24 (POI und Questgeber, aber kein einziger Bau).
- Zusatz: 52 Räume aus 5 Vorlagen (36 Haus, 7 Halle, 6 Schrein, 2 Hütte, 1 Höhle);
  ein Raum je Gebäude, keine Flure. Das ist P6/P2, nicht diese Zählung.

### 4. Region 7 „Bandit Camp“ ohne Lager

- **Bestätigt.** Region 7 hat 0 Strukturen, 0 POI, 0 Schreine, 1 NPC (`n_campscout`)
  und 8 Gegnerpunkte. Das Lager liegt bei (600,1500) in **Region 3** (Western Woods);
  der POI `camp` zeigt ebenfalls auf Region 3 (`js/world.js:37,419-531`).
- `camp1`, `camp2` und `sw_escape` kommen von `n_campscout` in der leeren Region 7.
  Der Spieler wird in ein „Bandit Camp“ geschickt, in dem nichts steht.
- **Bewertung:** echte Inhalts- und Namenslücke. Zwei Auswege: Lager nach Region 7
  verlegen oder Region 7 umbenennen. Das ist eine Designentscheidung, keine Testfrage.

## Questketten

Geprüft gegen `data/quests.json`, `data/world.json`, `data/items.json`:

- 85 Quests, 36 ohne Vorbedingung, 49 mit `req.done`. Alle `req.done`-Ziele existieren,
  kein Selbstbezug, kein Zyklus, alle Quests von einer Wurzel erreichbar.
- Alle Geber existieren; alle Kill-Ziele (`43`), Schrein-Ziele (`7`), `have`-Items (`31`)
  und Belohnungsitems existieren. Keine doppelten Item-Belohnungen, keine zwei Quests
  mit demselben Kill- oder Schreinziel.
- Belohnungen: keine Quest gibt dasselbe einzigartige Item zweimal; `Q.complete` lehnt
  den zweiten Abschluss ab (`js/quests.js:60-83`).
- **Risiko 1:** `n_pris2` (Geber von `pris2`) steht bei (684.5,1464.5) auf einem Baum
  (`W.o` = 1, `W.solid` = wahr). Reden ist aus 1 Kachel Entfernung möglich
  (`SW.Shop.RANGE` = 2,3, `js/shops.js:6`), die Figur steckt aber sichtbar im Baum.
  Einziger NPC auf einem Objektfeld. Kein Test deckt das ab.
- **Risiko 2:** die drei neuen Spezialquests sind Nebenquests ohne `category: "main"`.
  Bei Karma ≤ −30 verweigert der Geber sie (`js/quests.js:22,48`). Für „alle drei Skills
  regulär freischaltbar“ ist das eine bewusste Entscheidung nötig, kein Fehler.
- **Risiko 3:** alle 43 Kill-Quests werden sofort „bereit“, wenn der Zielpunkt vor der
  Annahme schon tot ist (`Q.met` liest `spot.dead`). Bestehendes Verhalten, keine
  Doppelbelohnung; bei neuen Quests Zielpunkte prüfen.
- Ketten mit Leveltor: `elder3` (3), `sm_will` (35, nach `main_final`), `sw_escape` (30,
  nach `camp1`), `km_enlightenment` (40, nach `spirit1`). Sonst keine Leveltore.

## Bewertung: absichtlich oder Lücke

| Befund | Urteil | Begründung |
|---|---|---|
| 20–24 ohne Schrein | echte Lücke | je 1 Geber + 2 Quests, nächster Schrein 599–1347 Kacheln |
| 26/27 ohne Schrein | echte Komfortlücke | Dörfer mit 7 Räumen, nächster Schrein 679/756 |
| 28/29 ohne Schrein und POI | echte Lücke | 3 NPCs + 2 Quests, kein Kartenanker |
| 30/31 ohne POI | Integrationslücke | Texte `poi_saltwind`/`poi_emberfall` existieren, Marker fehlt |
| 7 ohne Lager/POI/Schrein | echte Lücke | Name verspricht Lager; Lager liegt in Region 3 |
| 18 von 20 Regionen ohne Raum | absichtlich | keine Gebäude in Wildnis, See, Ruinen, Küste |
| 6/18/19 ohne Raum trotz Strukturen | absichtlich | Ruinen, Mauern, Zeltlager ohne Türen |
| ein Raum je Gebäude | bekannte Grenze | P6/P2, nicht Teil der Regionszählung |
| Questketten | in Ordnung | keine toten Verweise, Zyklen oder Doppelbelohnungen |

## Bestätigt

- 5 Regionen 20–24 ohne Schrein, 4 Regionen 28–31 ohne POI, 20 Regionen ohne Raum,
  Region 7 ohne Lager, 52 Räume, 38 POIs, 39 Schreine, 64 NPCs, 257 Gegnerpunkte.
- Questketten sind strukturell fehlerfrei und vollständig erreichbar.

## Korrigiert

- „5 Regionen ohne Schrein“ gilt nur für den Block 20–24; insgesamt sind es 10.
- „4 Regionen ohne POI“ → 5, weil Region 7 dazukommt. 30/31 haben zudem POI-Texte ohne Marker.
- „20 Regionen ohne Innenraum“ ist als Zahl richtig, als Aussage irreführend: dort stehen
  fast überall keine Gebäude. Echte Innenraumlücke ist Region 7.

## Offen (nicht prüfbar)

- Sichtprüfung der Platzierung (Baum bei `n_pris2`, leere Region 7) ohne Browser.
- iPhone/Safari, Ladezeit und Wegezeiten zu fernen Schreinen.
- Ob Regions Identität (P2-01) ohne Schrein/POI ausreicht, ist eine Designfrage, kein Test.
