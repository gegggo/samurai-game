# Eigene 3D-Modelle (GLB)

Jede Datei hier ersetzt **ein** prozedurales Modell aus `3d/js/models.js`.
Der Name in `models.json` ist die Sorte, `torii` ersetzt also alle Torii.
Alles bleibt lokal: kein CDN, kein `GLTFLoader`, gelesen wird mit `3d/js/glb3d.js`.

## In drei Schritten

1. Datei hier ablegen, z. B. `haus.glb`.
2. In `models.json` eintragen:
   ```json
   {
     "torii": {},
     "house_a": { "file": "haus.glb" }
   }
   ```
3. Version in `js/config.js` erhöhen und `PROJECT_STATUS.md` nachziehen.
   Auf dem Gerät Cache leeren (oder neu laden).

Ohne `models.json` probiert das Spiel alle Sortennamen (`<sorte>.glb`) und meldet
im Konsolen-Log nur die gefundenen Dateien. Mit Liste wird nur die Liste geladen.

## Eintrag

| Feld | Standard | Bedeutung |
|---|---|---|
| `file` | `<sorte>.glb` | Dateiname oder Pfad ab Wurzel |
| `height` | Höhe des prozeduralen Modells | Höhe in Welteinheiten (1,5 = Spielerfigur) |
| `scale` | `1` | zusätzlicher Faktor auf `height` |
| `rotate` | `0` | Drehung um Y in Grad |

`false` statt Objekt schaltet eine Sorte ab. Fehlt die Datei, bleibt das
prozedurale Modell – das Spiel startet immer.

## Sorten (Auszug)

Bäume: `pine`, `broad`, `sakura`, `dead`, `birch`, `maple`, `bamboo`.
Gebäude: `house`, `house_a`, `house_b`, `hut`, `hall_big`, `temple_hall`,
`pagoda_tower`, `warehouse`, `tent`, `cave`, `gate_arch`, `bridge_wood`,
`fence_stone`, `lantern_stone`, `well_stone`, `market_stall`, `watchtower_small`.
Deko: `torii`, `lantern`, `rock`, `pillar`, `teahouse`, `sekisho`, `jizo`, `shrine`, `windmill`,
`komainu`, `chozuya`, `matsuri`, `onsen`, `palisade`, `paddy`, `canal`.
Die vollständige Liste steht in `SW.Models.kinds()`.

## Regeln

- **GLB** (glTF 2.0, JSON + BIN in einer Datei). Kein Draco, kein Meshopt,
  keine Animation, kein Skelett. Solche Dateien werden mit Grund im Log
  abgelehnt.
- Das Modell wird mittig auf die Fläche gesetzt und steht mit dem Fuß auf `y = 0`.
  Die Höhe kommt aus `height` (Standard: das prozedurale Modell), nicht aus der
  Datei – so passen fremde Einheiten automatisch.
- **Zeichnen:** je Objekt ein Klon, höchstens 40 je Sorte. Jedes Mesh kostet
  einen Draw-Call. Für Wälder (viele hundert Bäume) ist das zu teuer; für
  Häuser, Tore, Schreine und Deko ist es gedacht. Mehr Objekte nehmen wieder
  das instanzierte Modell.
- Texturen stecken in der GLB (PNG/JPEG). Keine externen Bilddateien nötig.
- Figuren (`player`, `npc`, `wolf` …) stehen **nicht** in `models.json`. Der
  Animations-Pilot nutzt eigene Dateien (`pilot_npc.glb`, `pilot_bandit.glb`,
  `pilot_oni.glb`, `pilot_player.glb`) ueber `GLTFLoader` und `3d/js/rig3d.js`.
  Auch der Spieler ist geriggt.
- Budget je Modell: unter 2.000 Dreiecken, eine Textur, kantig ist billig.

## Beispiel

`torii.glb` liegt bei (5,5 KB, 124 Dreiecke, 2 Materialien, gebaut mit
[Sculta](https://github.com/wrong-nebula/sculta), nur das Bau-Werkzeug, nicht im
Spiel). Der Eintrag `"torii": {}` zeigt: Datei reicht, mehr braucht es nicht.

`shrine.glb` (540 Dreiecke, 1,14×1,10×1,34) und `windmill.glb` (240 Dreiecke,
3,1×5,82×3,1) kommen aus den prozeduralen Modellen in `3d/js/models.js`.
`node tools/export_models.mjs` schreibt sie neu und prueft dabei 8 Punkte:
Gueltigkeit, 1 Node, 1 Mesh, 1 Material, keine Animation/Skins/Extensions,
Fuß auf y=0 und Dreiecke. Reimport im Browser ueber `SW.Assets3D.glbInfo()`:
`loaded` mit Dreiecken und Massen, `missing: 0`.
