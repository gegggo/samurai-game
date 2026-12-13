# Animations-Pilot – technische Prüfung (Phase 2)

Stand: 13.12.2026, Branch `feat/animation-pilot`, Basis `feat/completion-phase1`
(Phase 1, PR #52). **Umsetzung 0.99.20:** Der Pilot laeuft mit drei Testfiguren und
sechs Clips; auch der Spieler ist seit 0.99.20 geriggt. Abschnitt 1–4 beschreiben den geprueften
Ausgangsstand, Abschnitt 6–7 die freigegebenen Entscheidungen und das Ergebnis.

## 1. Ist-Stand (geprüft im Code)

| Baustein | Stand | Quelle |
|---|---|---|
| GLB-Leser | eigener Leser, nur statische Meshes | `3d/js/glb3d.js:5-9` |
| Unterstützt | POSITION, NORMAL, TEXCOORD_0, COLOR_0, Indizes, Knoten, PBR, Texturen | `glb3d.js:5-8` |
| Nicht unterstützt | Skinning, Animation, Draco, Meshopt | `glb3d.js:8` |
| Ablehnung | nur Draco/Meshopt über `extensionsRequired` | `glb3d.js:parse` |
| Figuren | prozedural, 5 verschmolzene Teile, Beine/Arme als Gruppen | `3d/js/models.js:figure` |
| Bewegung | prozedurale Pose (Beine, Arme, Atmen), keine Clips | `models.js:idle`, `world3d.js:1104` |
| Spieler | prozedurale Figur, Kamera folgt | `world3d.js:1372` |
| Boss | `SW.Models.figure`, sonst Kapsel | `3d/js/scene.js:113-120` |
| Mixer | **kein `AnimationMixer` im Spielcode** | Suche `AnimationMixer`: 0 Treffer in `js/`, `3d/` |
| GLB-Klone | `proto.clone(true)`, max. 40 je Sorte | `world3d.js:453,585` |
| Editor-Import | GLTFLoader, Texturen begrenzt, Hilfslichter entfernt | `editor/js/io/import-gltf.js` |
| Editor-Export | GLTFExporter ohne `animations`, Auswahl über `clone(true)` | `editor/js/io/export-gltf.js` |
| Editor-Norm | kein Skelett, keine Animation | `editor/README.md` (Grenzen) |
| Reimport-Test | 8 Punkte: Datei, Hierarchie, Tris, Knoten, TRS, Material, Collider, Bauteile | `editor/js/io/validate-export.js` |
| GLB-Regression | prüft nur `torii` (statisch, 124 Tris) | `tools/verify_glb0998.py` |

**Ergebnis:** Ein geriggtes GLB wird vom Spiel **nicht abgelehnt**, aber falsch gelesen.
`JOINTS_0`/`WEIGHTS_0` und `skins` werden ignoriert; das Mesh erscheint in Bind-Pose,
ohne Animation. Das ist still falsch, nicht laut. Der Leser muss vor dem ersten
Charakter-GLB erweitert werden.

## 2. Kann die Werkstatt Rigs importieren, bearbeiten, exportieren?

| Schritt | Ergebnis | Grund |
|---|---|---|
| Import | teilweise | GLTFLoader liest `skins`; Anzeige nur in Bind-Pose, keine Clip-Auswahl |
| Bearbeiten | nein | keine Knochen-, Gewichts- oder Clip-Werkzeuge |
| Export | nein | GLTFExporter bekommt keine `animations`; `clone(true)` verliert die Skelettbindung |
| Prüfen | nein | 8 Punkte prüfen weder `skins` noch Clips noch Bone-Hierarchie |

**Folge:** Animationen werden **außerhalb** der Werkstatt gebaut (z. B. Blender) und als
fertige GLB angeliefert. Die Werkstatt bleibt Prüf- und Collider-Werkzeug für statische
Gebäude und Requisiten. Das ist der kleinste Eingriff; ein Animationseditor wäre ein
eigenes Projekt.

## 3. Minimaler Eingriff (Vorschlag A, empfohlen)

Keine neue Bibliothek, kein GLTFLoader im Spiel (er ist ein ES-Modul und würde eine
zweite Three-Instanz laden). Der eigene Leser wird erweitert:

1. **`3d/js/glb3d.js`** (ca. 180–250 Zeilen):
   - `skins`: `joints`, `inverseBindMatrices`, Wurzel; `Bone`-Hierarchie aus den Knoten.
   - `JOINTS_0` (u8/u16) und `WEIGHTS_0` (float oder normalisiert) als Attribute.
   - `SkinnedMesh` mit `bindMatrix`/`bindMatrixInverse`; Grenze 24 Bones, sonst Ablehnung mit Grund.
   - `animations`: Channels (`translation`/`rotation`/`scale`), Sampler (`LINEAR`, `STEP`),
     `AnimationClip` mit Namen; fehlende Clips sind kein Fehler.
   - Weiter ablehnen: Draco, Meshopt, Sparse-Accessors, mehr als 4 Gewichte je Vertex.
2. **`3d/js/rig3d.js`** (neu, ca. 120 Zeilen):
   - Prototyp je Sorte, **skelettfeste Kopie** (Bones neu binden; `Object3D.clone` reicht nicht).
   - Ein `AnimationMixer` je sichtbarer Figur, nur für Figuren im Umkreis (heute 70 Kacheln).
   - Zustandsmaschine: Idle ↔ Walk ↔ Run, Overlays Attack/Hit, Death mit Clamp.
   - Crossfade 0,15 s; Overlays einmalig; bei fehlendem Clip bleibt die prozedurale Pose.
3. **Anschlussstellen:** `world3d.js` Figurenaufbau (ca. Zeile 1104), Spielerfigur
   (ca. 1372), `scene.js` Boss (113), `js/player.js` nur lesend (Tempo, Zustand).
4. **Editor:** für geriggte Dateien **nur ansehen**, nie neu exportieren (ein Hinweis im
   Import). Kein Umbau des Exporters. Der 8-Punkte-Test bleibt für statische Assets.
5. **Neuer Prüfer** `tools/verify_rig_glb.py`: liest den GLB-JSON-Teil und prüft
   Skin, Bone-Anzahl, Clip-Namen, kein Draco/Meshopt, Fuß auf y=0, Budget. Er läuft in
   der CI und braucht keinen Browser.

**Nicht nötig:** neues Three, GLTFLoader im Spiel, ECS-Umbau, Änderung an 2D/Pixel,
Save-Format, Netzwerk.

## 4. Prototyp-Plan (nach Freigabe)

Ein gemeinsames humanoides Rig, drei Körper, sechs Clips.

| Punkt | Festlegung |
|---|---|
| Figuren | Spieler, menschlicher NPC, Gegner (Bandit) |
| Rig | ≤ 24 Bones: Root, Hüfte, Wirbelsäule, Brust, Hals, Kopf, 2× Schulter/Oberarm/Unterarm/Hand, 2× Oberschenkel/Unterschenkel/Fuß |
| Höhe | 1,5 Welteinheiten (Spieler heute 1,5; Figurenskala 0,75 × 2 = 1,5) |
| Ausrichtung | +Z vorne, Ursprung Fußmitte, Fuß auf y=0, kein Root Motion |
| Clips | Idle 2,0 s Loop; Walk 0,9 s Loop; Run 0,6 s Loop; Attack 0,7 s einmalig; Hit 0,35 s; Death 1,4 s Clamp |
| Budget je Figur | ≤ 8.000 Tris, ≤ 24 Bones, 1 Atlas 1024 px, ≤ 3 MB |
| Zeichnen | ein `SkinnedMesh` je Figur = 1 Draw-Call (heute 5 Teile) |
| Fallback | fehlt GLB/Clip: prozedurale Figur wie heute, ohne Fehlermeldung |

**Prüfungen am Prototyp:**

1. `verify_rig_glb.py`: Skin, Bones, 6 Clip-Namen, Budget, Fuß auf y=0.
2. Browser: Laden, Skinning sichtbar, Mixer läuft, Crossfade ohne T-Pose.
3. Bewegung: Walk/Run bei Spieltempo, Fußrutschen ≤ 0,05 Einheiten je Zyklus.
4. Schneller Richtungswechsel: kein Springen, keine 180°-Drehung im Clip.
5. Kampf: Attack/Hit/Death unterbrechen Idle; danach Rückkehr zu Idle.
6. 2D/Pixel und Lite: unverändert, Figuren bleiben dort prozedural.
7. iPhone 14 Pro: FPS, Wärme, Draw-Calls, Dreiecke; Ziel 60 fps ohne neuen Einbruch.
8. Arena und offene Welt: gleiche Figur, gleiche Clip-Auswahl.

## 5. Risiken

- **iPhone:** Skinning kostet Vertex-Zeit, keine zusätzlichen Draw-Calls. Ohne Messung
  keine Zusage. Die 61 fps aus 0.99.x gelten für prozedurale Figuren.
- **Klonen:** Ohne skelettfeste Kopie teilen Instanzen ein Skelett; eine Drehung bewegt
  alle. Das ist der häufigste stille Fehler und braucht einen eigenen Test.
- **Editor:** Ein Re-Export eines geriggten Modells zerstört die Bindung. Deshalb
  „nur ansehen“ und ein Warnhinweis.
- **2D-Fallback:** darf keine neuen Pflichtfelder im Save bekommen. Animation ist reine
  Anzeige, kein Spielwert.
- **Daten:** `models.json` bleibt statisch; Figuren werden nicht über `models.json`
  registriert, sondern über eine eigene Figurenliste (Typ → Datei).

## 6. Entscheidungen (freigegeben 13.12.2026)

1. **Leser:** Der eigene Leser bleibt fuer statische Modelle. Geriggte GLBs nutzen den
   vorhandenen GLTFLoader r160. Die Importmap zeigt `three` auf
   `3d/js/three-global.js`; damit bleibt es bei einer Three-Instanz. Kein CDN, kein neues Three.
2. **Werkstatt:** Import, Skelett, Materialien und Clip-Vorschau ja. Keine Knochen-
   bearbeitung, kein Rig-Export. Der Export ist fuer Rigs gesperrt; statische Modelle
   behalten den 8-Punkte-Weg.
3. **Reihenfolge:** NPC und Gegner zuerst, Spieler danach. Der Pilot war stabil; seit
   0.99.20 nutzt auch der Spieler das Rig.

## 7. Umsetzung 0.99.20

| Punkt | Ergebnis |
|---|---|
| Ladeweg | `3d/js/rig3d.js` importiert `editor/vendor/addons/loaders/GLTFLoader.js` dynamisch; `three-global.js` reicht die 67 benoetigten Namen aus `window.THREE` weiter |
| Statisch | `glb3d.js` unveraendert; `torii.glb` bleibt ohne Skin und Clips |
| Figuren | `pilot_npc.glb`, `pilot_bandit.glb`, `pilot_oni.glb`, `pilot_player.glb`: je 20 Knochen, 216/240/264/264 Tris, 6 Clips, eine 64x64-Textur |
| Klone | eigene Knochen und eigenes Skelett je Figur; Geometrie, Material und Textur geteilt |
| Mixer | einer je Figur, nur bei sichtbaren Figuren geupdated; Crossfade 0,15 s; Death clamp |
| Welt | NPC und menschliche Gegner geriggt; Idle, Hit, Death; Fallback prozedural |
| Spieler | geriggt; Idle/Walk/Run aus dem Tempo, Attack/Hit als Overlays; kein Sprung-/Kletterclip |
| Arena | Oni-Boss geriggt; Idle, Attack, Hit, Death; Materialien kopiert, Geometrie geteilt |
| Werkstatt | Clip-Liste, Play/Pause/Stop, Wechsel; Export fuer Rigs gesperrt |
| Tests | `verify_rig_glb.py` alle gruen; `rig_runtime.py` 15/15; `rig_world.py` 12/12; `rig_visual.py` 72 Posen + Uebergaenge + 1–12 Figuren; `rig_game_validation.py` alle Zustaende inkl. Death; `workshop_rig_validation.py` 109/109; `world099_regression` 26/26; Regression Teil 8 16/16 |
| Phase 2.1 | Bericht `3d/VALIDATION_2_1.md`, iPhone-Plan `docs/IPHONE_ANIMATION_TEST.md`; Bilder `docs/validation/` |
| Messung | 1 SkinnedMesh = 1 Draw-Call, 12 Figuren = 12 Draw-Calls, < 5.000 Tris; 9 Figuren gleichzeitig in der Welt; Headless-FPS 4 (Software, **kein** iPhone-Wert) |

**Behoben in 0.99.20:** Spieler- und NPC-Death, Fussrutschen (Tempo-Kopplung),
Bone-Textur-Freigabe, Werkstatt-Nullfehler bei statischem Import.

**Offen:** 16 Clips, Sprung/Klettern fuer den Spieler, Walk/Run fuer NPCs,
Death-Bodenkontakt (Hand/Waffe bis 18 cm unter Boden), iPhone-Messung,
Sonne/Schatten auf SkinnedMesh.
**Grenze:** Die Werkstatt zeigt nur die zuletzt importierte Figur steuerbar; frueher
importierte Rigs bleiben in Bind-Pose. WebGL-Kontextverlust verwirft die geladenen
Prototypen bis zum Neuladen (Fallback prozedural).
