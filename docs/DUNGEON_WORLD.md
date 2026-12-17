# Begehbarer Dungeon-Komplex (0.99.56)

Der Dungeon ist jetzt ein tatsaechlich begehbares Level. Das Panel (`#dg`) ist nur
noch Liste, Statusanzeige und Fortschrittskontrolle; das eigentliche Spiel findet in
den Raeumen statt. Die Logik bleibt in `SW.Dungeons` (Fortschritt, Raetsel, Belohnungen,
Speicherung), `js/dungeon-world.js` baut den begehbaren Raumgraphen und zeichnet ihn.

## Aufbau

- `js/dungeon-world.js`: eigener Update-/Draw-Zweig in `js/main.js`, kein Three.js.
- Jeder Dungeon hat einen Raumgraphen aus Hauptweg und Nebenraum:
  - `entrance -> ... -> boss` als Hauptweg
  - `secret` oder `reward` als Nebenraum am ersten Raetselraum
  - die Boss-Tuer ist verschlossen, bis der Schluessel aus dem Nebenraum benutzt wird
- Tueren sind an den Raumwaenden sichtbar. Ein Raum gibt seine Tueren erst frei, wenn
  seine Aufgabe gelost ist (Kampf, Raetsel, Sockel/Truhe).
- Der Spieler startet im Eingang, laeuft mit Joystick oder WASD, greift mit `J`, `E`,
  Leertaste oder dem Angriffsknopf an und benutzt denselben Knopf zum Durchsuchen,
  Oeffnen und fuer den Ausgang.
- Der Verlassen-Knopf oben rechts pausiert den Lauf; der Fortschritt bleibt erhalten.

## Regionale Identitaeten

Jeder vorhandene Dungeon hat eine eigene Architektur, Farbwelt, Dekoration und
Aufgabenmischung. Die Daten bleiben in `data/dungeons.json`; die Weltdarstellung kommt
aus `THEMES` in `js/dungeon-world.js`.

| Dungeon | Region | Architektur und Atmosphaere | Aufgaben | Gegner | Geheimnis | Boss | Belohnung |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Sunken Shrine | Sun Coast | Versunkener Kuestentempel, Wasserkaesten, Korallen, dunkle Gruenblau-Toene | Platten in Reihenfolge, Spiegel ausrichten | Banditen, Ronin | Reliquar-Sockel mit Schluessel | Ruin Warden | 180 Muenzen, 260 XP, Heilkraut |
| Bandit Warren | Abandoned Fortress | Alte Kaserne, Banner, vergitterte Zellen, Braun- und Ockertoene | Zeitliche Schalterfolge, Bloecke schieben | Banditen | Versteckter Schluessel im Nebenraum | Bandit Chief | 200 Muenzen, 280 XP, Eisen |
| Oni Depths | Jade Highlands | Bergtempel, Jadestatuen, Lavarisse, Rot- und Jadetoene | Platten, Kombinationsraetsel | Oni, Schatten | Schatzkammer mit Schluessel | Cave Oni | 240 Muenzen, 320 XP, Stein |
| Frost Vault | Mirror Lake | Gefrorene Spiegel, Eispools, blaue Kristalle, kalte Blautoene | Spiegel, Bloecke schieben | Gepanzerte, Speertraeger | Vereister Sockel mit Schluessel | Mist Guardian | 260 Muenzen, 340 XP, Eisen |
| Skybound Sanctum | Cloudsteppe | Wolkenband, Windspiele, helle Steinplattformen, Saeulen mit Feuerbecken | Platten, kombiniertes Zeit-/Spiegelraetsel | Ronin, Speertraeger | Geheimraum Cloud Cache mit Schluessel | Mist Guardian | 300 Muenzen, 380 XP, Heilkraut |

Damit sind fuenf Dungeons in `data/dungeons.json` umgesetzt.

## Aufgaben in der Welt

Die vorhandenen fuenf Raetselarten aus `SW.Dungeons` werden raeumlich dargestellt:

- **Platten:** Der Spieler betritt die Platten in der Reihenfolge aus den Daten.
  Falsche Reihenfolge setzt das Raetsel zurueck.
- **Schalter:** Schalter tragen ihre Kennung; die Folge muss im Zeitfenster betreten
  werden.
- **Spiegel:** Jeder Spiegel wird durch Betreten gedreht, bis alle Zielwinkel erreicht
  sind.
- **Bloecke:** Der Spieler schiebt einen Block, indem er in ihn hineinlaeuft. Waende,
  andere Bloecke und der Raumrand blockieren.
- **Kombination:** Die aktuelle Stufe wird als eigener Mechanismus im Raum aufgebaut;
  nach dem Loesen erscheint die naechste Stufe.

Kampf findet im Raum statt: Gegner verfolgen den Spieler, greifen im Nahbereich an und
muessen mit echten Angriffen besiegt werden. Der Bossraum ist eine eigene Arena mit
Bossbalken, Phasen und einem Ausgangsportal nach dem Sieg.

## Fortschritt und Speicherung

- `SW.Dungeons` bleibt die einzige Quelle fuer Raumzustand, Raetsel, Schluessel,
  Bossstatus und Belohnungen. `D.goto()` setzt den aktuellen Raum fuer den Graphen.
- `SW.DungeonWorld.dump()` speichert zusaetzlich Raum, Schluessel, geoeffnete Tueren,
  besuchte Raeume und HP im Feld `dungeonWorld` des Spielstands.
- Alte Spielstaende ohne `dungeonWorld` laden weiter; `SW.Save.load` ruft den Teil nur
  auf, wenn er vorhanden ist.
- Verlassen oder Tod speichern den Lauf (`D.stop()`), loeschen keinen Fortschritt und
  setzen den Spieler an den sicheren Platz am Eingang zurueck.
- Wiederbetreten setzt den Lauf am gespeicherten Raum fort; bereits besiegte Gegner,
  geloeste Raetsel und benutzte Schluessel bleiben erhalten.
- Belohnungen werden nur einmal vergeben: Raumbeute ueber `D.search()`/`D.take()`,
  Bossbeute ueber `D.bossReward()`, Abschluss ueber `D.grantReward()`.

## Browser- und 3D-Trennung

Der Dungeon ist zuerst fuer die Browser-Stile Lite und Pixel gebaut:

- `js/dungeon-world.js` nutzt nur Canvas 2D und `SW.Renderer.pixelPass`.
- Beim Betreten wird `SW.World3D.hide()` gerufen; der normale 3D-Renderer laeuft nicht
  parallel. Der Hauptzweig in `js/main.js` ueberspringt Welt-, Kampf- und 3D-Update.
- Die Welt-HUD (`hud-vitals`, `mini`, `pos`, `season`, `world-sprint`, `perf3d` usw.) wird
  waehrend des Dungeons ausgeblendet und beim Verlassen wiederhergestellt.
- 3D-Code und Modelle bleiben unveraendert erhalten. Der Dungeon nutzt keine
  GLB-Dateien und laedt keine 3D-Ressourcen nach.

## Tests

`tests/dungeon_world.py` prueft im echten Browser:

- Laden, Betreten, Raumgraph mit Haupt- und Nebenraum
- Tuerwechsel vom Eingang in den ersten Raum
- Plattenraetsel durch Betreten in der richtigen Reihenfolge
- Kampfraum mit echten Gegnern und Angriffen
- Spiegelraetsel durch Drehen in der Welt
- Geheimraum, Schluessel und verschlossene Boss-Tuer
- Bosskampf, Ausgangsportal
- Speichern und Laden mit erhaltenem Fortschritt
- Lite- und Pixel-Modus ohne Laufzeitfehler

Die bestehenden Panel-Tests (`tests/dungeon_lifecycle.py`, `tests/dungeon_boss_fight.py`,
`tests/dungeons_runtime.js`) bleiben gueltig, weil das Panel und `SW.Dungeons`
kompatibel geblieben sind.

## Bedienung

- Laufen: Joystick (links unten) oder WASD/Pfeiltasten
- Angreifen / Benutzen: `J`, `E`, Leertaste oder der runde Angriffsknopf rechts unten
- Dungeon verlassen: `Esc` oder der Knopf oben rechts
- Tueren: in den sichtbaren Durchgang laufen; verschlossene Tueren zeigen ihre Sperre


## Nachtrag 0.99.63: Cloudsteppe und Architektur

- **Fuenfter Dungeon `skybound_sanctum`** (Cloudsteppe, Region 23): sechs Raeume vom
  Eingang (`Cloud Gate`) ueber Plattenraetsel, zwei Kampfraeume, ein kombiniertes
  Zeit-/Spiegelraetsel und einen Geheimraum bis zum Bossraum (`Throne of Clouds`,
  Boss `mist_guardian`, danach Ausgang). Daten in `data/dungeons.json`, Bundle neu gebaut.
- **Regionales Thema `Cloudsteppe`:** `js/dungeon-world.js` zeichnet Wolkenband, Windspiele,
  helle Steinplattformen und Saeulen mit Feuerbecken; bestehende Themen (Sun Coast, Jade
  Highlands, Abandoned Fortress, Mirror Lake) bleiben unveraendert.
- **Architektur:** grosse Raeume erhalten Saeulenreihen (`column`, begehbar umlaufend) und
  Feuerbecken (`brazier`, nicht blockierend); Schatz-, Geheim- und Bossraum haben Plateaus.
  Die Darstellung bleibt 2D-Canvas mit isometrischer Architektur; ein echtes 3D-Dungeon-Mesh
  ist damit nicht umgesetzt (Grenze).
- **Boss-Rigs:** `3d/js/rig3d.js` akzeptiert `opt.scale`; `3d/js/scene.js` mappt alle Bosse auf
  vorhandene Rigs (Bandit/Ronin/Spearman/Warden/Oni) mit Idle, Walk, Turn, Attack, Heavy,
  Hit, Knockback, Block, Phase und Death ueber `3d/js/rigvariants.js`. Die vier Pilot-GLB
  bleiben unveraendert; kein neues Asset noetig.
- **Pruefung:** `node tests/dungeon_cloudsteppe.js` 26/26, `node tests/dungeons_runtime.js`,
  `node tests/dungeon_boss_runtime.js`, `tests/phase_09963.py` (Browser) und die bestehenden
  Dungeon-Browser-Tests.

## Nachtrag 0.99.64: Stabilisierung, 2D bleibt, 3D-Plan

- Die fuenf 2D-Dungeons bleiben unveraendert in Betrieb und wurden im
  Browser-Audit erneut geprueft: alle fuenf startbar, mit Raeumen, Props und Boss,
  Daten mit Eingang, Raetsel, Boss, Schatz/Geheimraum; `Skybound Sanctum` ist
  vollstaendig erreichbar (`dungeon_cloudsteppe.js` 26/26, `dungeon_world.py`,
  `dungeon_lifecycle.py`, `dungeon_boss_fight.py`, `dungeon_boss_3d.py`).
- Der technische Umsetzungsplan fuer echte begehbare 3D-Dungeons steht in
  `GAME_COMPLETION_ROADMAP.md` (Abschnitt „3D-Dungeons – technischer
  Umsetzungsplan“). In 0.99.64 ist kein 3D-Dungeon implementiert.
- Bautyp-Gebaeude (auch Dungeon-Tempel und Boss-Hallen) halten Innenraum, Moebel
  und Collider jetzt innerhalb der sichtbaren Modellflaeche; Einzelheiten im
  Stabilisierungsbericht `docs/PHASE_09963_STABILIZATION_REPORT.md`.
