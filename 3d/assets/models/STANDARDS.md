# Modellstandard – Gebäude (Phase 3, Stand 13.12.2026)

Gilt für eigene statische GLB-Modelle unter `3d/assets/models/`. Keine Massenproduktion.
Figuren-Rigs und Animationen: siehe `3d/ANIMATION_PILOT.md`; sie laufen nicht über
`models.json`, sondern über `3d/js/rig3d.js` und den GLTFLoader.
Quellen: `3d/README.md`, `3d/assets/models/README.md`, `3d/js/models.js`,
`3d/js/world3d.js`, `3d/js/glbcollide3d.js`, `3d/js/assets3d.js`, `js/config.js`,
`js/world.js`, `editor/README.md`, `GAME_COMPLETION_ROADMAP.md` (P3-01, P3-02).
Wo eine Angabe im Code fehlt, steht **nicht vorhanden**.

## 1. Einheiten und Raster

| Größe | Wert | Quelle |
|---|---:|---|
| 1 Welteinheit im Spiel | 1 Kachel | `js/world.js`, Kollision in Kacheln |
| Spielerhöhe | 1,5 Einheiten | `js/config.js` `SCALE.charU` |
| Editor-Einheit | 1 m | `editor/README.md`, P3-01 |
| Editor-Raster | 0,5 m | `editor/README.md` |
| Spieler-Kollisionsfläche | ca. 0,56 × 0,56 | `tests/house_entry_regression.py` prüft ±0,28 |
| Wandstärke im Innenraum | 0,18 | `js/world.js:7` `ROOM_WALL_THICKNESS` |
| Türschwelle (Tiefe) | 0,75 | `js/world.js:583` `ROOM_DOOR_DEPTH` |
| Eintrittsrand | 0,42 | `js/world.js:7` `ROOM_ENTRY_MARGIN` |
| Freie Türspur innen | 2,6 m | `tests/house_entry_regression.py` |

Vorhandene Grundrisse (Kacheln, aus `js/world.js`):

| Typ | Grundriss | Beispiel |
|---|---:|---|
| `hut` | 4 × 4 | `add('hut', …, 4, 4)` |
| `house` | 6 × 5 | `add('house', …, 6, 5)` |
| `hall` | 10–12 × 6–7 | `add('hall', …, 12, 7)` |
| `shrine` | 10 × 6 | `add('shrine', …, 10, 6)` |
| `cave` | 5 × 5 | `add('cave', …, 5, 5)` |

Türlage: `d0 = floor((w−1)/2)`, `d1 = floor(w/2)` (`js/world.js:404`). Damit ist die
Türspur 1 Kachel breit bei ungerader Breite, 2 Kacheln bei gerader Breite. Bei 6 Breite:
2 Kacheln = 2,0 m, mittig. Bei 5 Breite: 1 Kachel = 1,0 m.

## 2. Ursprung, Ausrichtung, Maßstab

| Regel | Wert |
|---|---|
| Ursprung | Mitte der Grundfläche, Fuß auf y = 0 |
| Vorne | +Z; Tür in der +Z-Wand, mittig auf x = 0 |
| Rechts | +X, oben +Y |
| Eingebaute Drehung | keine; `models.json` `rotate` nur für Ausnahmen |
| Sichtbarer Körper | 0,90 × Grundriss, mittig (`roomFootprint3D`, `js/world.js:603`) |
| Welt-Skalierung | X/Z auf 0,96 × Grundriss, Y auf `buildingHeight` (`modelSpec`, `world3d.js:744`) |

Höhen aus `M.buildingHeight` (`3d/js/models.js:1004`), danach Faktor in
`world3d.js:703`: `/house|warehouse|hut/` × 1,35, `/hall|temple|pagoda|gate|watchtower/` × 1,2.

| Sorte | Höhe (Einheiten) | Welt-Höhe |
|---|---:|---:|
| `house_a` | 4,2 | 5,67 |
| `house_b` | 4,8 | 6,48 |
| `hall_big` | 5,4 | 6,48 |
| `temple_hall` | 5,8 | 6,96 |
| `warehouse` | 3,8 | 5,13 |
| `pagoda_tower` | 7,6 | 9,12 |
| `gate_arch` | 4,6 | 5,52 |
| `market_stall` | 2,6 | 3,12 |

**Maßregel:** Verhältnis Grundriss : Höhe bauen, nicht absolute Meter. Der Leser
normiert auf die prozedurale Höhe, die Welt skaliert danach X/Z und Y
(`glb3d.js:prepare`, `world3d.js:592-614`). Weicht das Verhältnis ab, verzerrt das Modell.
`house_a` wird für 6×5-Häuser **und** 4×4-Hütten benutzt (`M.buildingKind`,
`models.js:1014`); eine GLB-Sorte kann nicht beide Grundrisse unverzerrt bedienen.

## 3. Benennung

| Element | Muster | Beispiel |
|---|---|---|
| Sorte | `snake_case`, aus `M.kinds()` | `house_a` |
| Datei | `<sorte>.glb` | `house_a.glb` |
| Eintrag | `models.json` | `"house_a": {}` |
| Knoten | `<sorte>_<bauteil>_<variante>` | `house_a_wall_front_01` |
| Mesh | wie Knoten, ohne Leerzeichen/Umlaute | `house_a_beam_top` |
| Material | `M_<name>` | `M_wood_dark` |
| Collider | `COL_box_<teil>` / `COL_mesh_<teil>` | `COL_box_wall_left` |

Sortenliste: `3d/js/models.js:853` `BUILDING_KINDS` und `M.kinds()`. Ein Eintrag in
`models.json` ersetzt genau diese Sorte; fehlt die Datei, bleibt das prozedurale Modell
(`assets3d.js:preloadGLB`).

Collider-Extras (`glbcollide3d.js:5-8`):

| Extra | Werte | Wirkung |
|---|---|---|
| `collider` | `box` / `mesh` | Bauart |
| `walkable` | `true` | trägt den Spieler (`glb-floor`) |
| `blocks` | `player` / `false` / `none` | blockt oder nur tragen |
| `editorOnly` | `true` | wird im Spiel ignoriert |

Türen und Durchgänge: **kein Collider** in der Öffnung. Die Spiel-Lichtweite kommt aus
der 2D-Struktur (`d0..d1`, `js/world.js:404`), nicht aus dem GLB. Die GLB-Öffnung muss
die 2D-Spur vollständig abdecken, sonst steht ein GLB-Wandcollider im Durchgang.

## 4. Budgets (aus P3-01 und README, nicht geschätzt)

| Modell | Dreiecke | GLB-Größe | Textur |
|---|---:|---:|---|
| Requisite | < 2.000 | < 500 KB | 1 Atlas, 512–1024 px |
| Gebäude | 2.000–15.000 | < 2 MB | 1 Atlas, 512–1024 px |
| Charakter | 3.000–8.000 | < 3 MB | 1 Atlas |
| Boss | 10.000–20.000 | < 3 MB | 1 Atlas |

LOD: L0 100 %, L1 ca. 55 %, L2 ca. 25 %, gleiche Silhouette (P3-01).

| Grenze | Wert | Quelle |
|---|---:|---|
| Klone je GLB-Sorte | 40 | `world3d.js:453` `GLB_CAP` |
| Draw-Calls je Mesh | 1 | `3d/README.md` (GLB-Klon) |
| Unterstützt | POSITION, NORMAL, UV, COLOR, Indizes, PBR-Grundfarbe, Textur | `glb3d.js:5-9` |
| Nicht unterstützt | Skelett, Animation, Draco, Meshopt | `glb3d.js:8` |

LOD für GLB ist **nicht vorhanden**; `Lod3D` gilt nur für prozedurale Instanzen.
Materialvarianten je Instanz sind für Gebäude **nicht vorhanden** (`TINT_PROP` schließt
Häuser aus, `world3d.js:481`).

## 5. Wiederverwendbare Bauteile

Rechteck = 12 Dreiecke (Box, 6 Flächen × 2). Werte sind Maße in Metern.

| Bauteil | Maße (B × H × T) | Raster | Tris | Collider |
|---|---|---|---|---|
| Fundament | 6,0 × 0,3 × 5,0 | 0,5 | 12 | `COL_box_foundation`, walkable |
| Bodenplatte innen | 5,4 × 0,1 × 4,5 | 0,5 | 12 | walkable |
| Pfosten | 0,22 × 2,6 × 0,22 | 0,5 | 12 | `COL_box_post_*` |
| Balken | 6,0 × 0,22 × 0,22 | 0,5 | 12 | nein |
| Wandfeld | 1,4 × 2,4 × 0,12 | 0,5 | 12 + Rahmen 36 | `COL_box_wall_*` |
| Fenster | 0,9 × 0,8 × 0,06 | 0,5 | 24 | nein |
| Türrahmen | 1,44 × 2,2 × 0,14 | 0,5 | 36 | nein |
| Türblatt (offen) | 1,15 × 2,1 × 0,06 | – | 12 | nein |
| Dachfeld | 3,4 × 0,18 × 3,0 | 0,5 | 12–48 | optional `COL_box_roof` |
| First | 6,4 × 0,18 × 0,18 | 0,5 | 12 | nein |
| Traufe | 6,8 × 0,12 × 0,12 | 0,5 | 12 | nein |
| Veranda | 6,0 × 0,12 × 1,0 | 0,5 | 12 + Pfosten 24 | walkable |
| Innenwand | 2,2 × 2,4 × 0,12 | 0,5 | 12 | `COL_box_wall_inner` |
| Treppe | 1,2 × 0,6 × 0,8, 3 Stufen | 0,3 | 36 | `COL_box_step_*` |
| Möbel (Tisch, Regal, Bett) | je < 1,5 × 1,0 × 1,0 | 0,5 | 40–120 | `COL_box_*` |

Anschluss: Pfosten auf Raster 0,5; Wandfelder zwischen Pfosten; Dachfelder ab First
und Traufe; Treppe vor der Tür, lichte Breite ≥ Türöffnung.

## 6. Prototyp `house_a_kit` (Bauplan, noch nicht gebaut)

Grundriss 6 × 5, Welt-Höhe 5,67, Tür 2,0 m breit (2 Kacheln) und 2,2 m hoch.
Ursprung (0,0,0) = Mitte der Grundfläche, Fuß Boden. +Z = Türseite.

| # | Bauteil | Position x,y,z | Drehung | Tris | Collider |
|---:|---|---|---|---:|---|
| 1 | Fundament 6,0 × 0,3 × 5,0 | 0, 0,15, 0 | 0 | 12 | walkable |
| 2 | Boden 5,4 × 0,1 × 4,5 | 0, 0,35, 0 | 0 | 12 | walkable |
| 3 | Pfosten 4× 0,22 × 2,6 | ±2,7, 1,65, ±2,25 | 0 | 48 | 4× box |
| 4 | Schwelle vorn/hinten 6,0 × 0,22 | 0, 0,45, ±2,25 | 0 | 24 | nein |
| 5 | Schwelle Seiten 4,5 × 0,22 | ±2,7, 0,45, 0 | 90° | 24 | nein |
| 6 | Wandfeld vorn 2× 1,4 × 2,4 | ±1,75, 1,75, 2,25 | 0 | 96 | box |
| 7 | Wandfeld hinten 3× 1,4 × 2,4 | −1,8 / 0 / 1,8, 1,75, −2,25 | 0 | 144 | box |
| 8 | Wandfeld Seite 2× je Seite | ±2,7, 1,75, ±1,1 | 90° | 192 | box |
| 9 | Türrahmen | 0, ±1, 1,1 / 2,3, 2,25 | 0 | 36 | nein |
| 10 | Türblatt offen | 0, 1,1, 2,3 | 100° innen | 12 | nein |
| 11 | Fenster 4× 0,9 × 0,8 | ±1,9, 1,4, ±2,28 | 0 / 180° | 96 | nein |
| 12 | Dachfeld 2× 3,4 × 0,18 × 3,0 | ±1,65, 4,55, 0 | ±22° um X | 24 | box, blocks |
| 13 | First 6,4 × 0,18 | 0, 5,62, 0 | 0 | 12 | nein |
| 14 | Traufe 2× 6,8 × 0,12 | 0, 3,95, ±2,6 | 0 | 24 | nein |
| 15 | Veranda 6,0 × 0,12 × 1,0 | 0, 0,3, 2,75 | 0 | 12 | walkable |
| 16 | Verandapfosten 2× | ±2,6, 1,1, 3,2 | 0 | 24 | box |
| 17 | Innenwand 2,2 × 2,4 × 0,12 | 1,2, 1,55, −0,6 | 90° | 12 | box |
| 18 | Treppe 3 Stufen | 0, 0,15, 3,35 | 0 | 36 | 3× box |
| 19 | Tisch 1,2 × 0,75 × 0,7 | −1,4, 0,4, −0,8 | 0 | 60 | box |
| 20 | Regal 1,0 × 1,8 × 0,35 | 2,55, 0,9, −1,4 | 0 | 48 | box |

Summe: ca. 900 Dreiecke, 2 Materialien (Holz, Putz), 1 Atlas 1024 px.
Innen nutzbar: 5,4 × 4,5; Türspur 2,0 × 2,6 m frei. Möbel stehen seitlich, nicht in
der Spur. Die Engine baut den Innenraum selbst (`world3d.js:1809` `buildInterior`);
das GLB ist die Hülle. Eigene Innenwände im GLB würden **doppelt** stehen.

Verwitterte Variante: gleiche Geometrie, zweites Material mit dunklerem Holz und
Putzflecken (Vertex-Farbe oder 2. Textur im selben Atlas). Keine zusätzlichen Meshes.

## 7. Verwendung in mehreren Regionen

| Variante | Umsetzung | Status |
|---|---|---|
| Dachfarbe (Grau/Rot/Stroh) | eigenes GLB je Region oder Materialwechsel | pro Instanz **nicht vorhanden** |
| Putz/Lehm | zweites Material im Atlas | möglich |
| Verwitterung | dunklere Vertex-Farbe, Decals im Atlas | möglich |
| Anbau (Schuppen, Veranda) | eigenes Bauteil im Kit, gleiche Sorte | möglich |
| Beschädigung (Bretter fehlen) | zweite Geometrie-Variante | nur als eigene Sorte |

Regel: höchstens 3 GLB-Sorten je Gebäudetyp (heil, verwittert, Region). Jede weitere
Variante nur über Material/Atlas, nicht über neue Geometrie. Regionale Dachsprache:
chinesisch = breitere Traufe, gebogene Firstenden; japanisch = steilere Dachneigung,
längere Traufe, Holzrahmen sichtbar. Beides ist Geometrie der Dachfelder, kein neues Modell.

## 8. Prüfplan

| Prüfung | Werkzeug | Deckt ab |
|---|---|---|
| 8-Punkte-Reimport | Editor-Export, `editor/README.md` | Hierarchie, Tris, Knoten, TRS, Material, Collider, Bauteile |
| GLB-Struktur | `tools/verify_glb0998.py` | Mesh, Material, Maße, Collider |
| Tür und Begehbarkeit | `tests/house_entry_regression.py` | Durchgang, Spur 2,6 m, Möbel solide |
| 3D-Größen | `tests/world099_regression.py` | Haushöhe, Platzierung, Kollision |
| Requisiten | `tests/props_regression.py`, `tests/decor_regression.py` | Deko, Dichte |
| Innenraum | `tests/room_tiles_regression.py` | Wände, Boden, Türen |
| Sichtprüfung | Browser, 3D-Modus | Silhouette, Dach, Veranda |
| Registry/CI | **nicht vorhanden** (P3-06) | jede registrierte Datei, Normfelder |
| LOD/Normale | **nicht vorhanden** | L1/L2, Fuß auf y=0 im Export |

## 9. Offene Fragen

1. `house_a` bedient 6×5-Häuser und 4×4-Hütten. Eigene Sorte `hut_a` einführen oder
   Verzerrung akzeptieren?
2. Regionsvarianten brauchen je Sorte ein eigenes GLB, weil Gebäude keine
   Instanzfarbe haben. Reicht das, oder soll die Engine Gebäude-Tint bekommen?
3. Dieses Dokument liegt am Roadmap-Pfad `3d/assets/models/STANDARDS.md`. Soll
   `3d/assets/models/README.md` darauf verlinken?
