# Phase 2.1 — Validierung des Animations-Piloten (0.99.20)

Stand: 13.12.2026, Branch `feat/animation-pilot`, PR #53.
Umgebung: Headless-Chromium mit Software-Renderer (SwiftShader) auf Linux.
Das ist **keine** GPU- oder iPhone-Messung.

## Ergebnis in einem Satz

Die Technik ist für weitere Figuren bedingt freigegeben. Keine verdrehten
Glieder, keine Skin-Explosion, alle Clips und Zustände laufen. Offen bleiben
iPhone/Safari, der Bodenkontakt einzelner Death-Posen und der fehlende
Walk/Run-Gang bei NPCs in der Welt.

## 1. Analyse

Geprüft:

- `3d/js/rig3d.js` — GLTFLoader, Skelettklone, Mixer, Crossfade, Tempo, Freigabe.
- `3d/js/three-global.js` — eine globale Three-Instanz für Loader und Spiel.
- `pilot_npc.glb`, `pilot_bandit.glb`, `pilot_oni.glb`, `pilot_player.glb`.
- `editor/js/anim-preview.js` und Werkstatt-Import/Export.
- `3d/js/world3d.js` (Spieler, NPCs, Gegner), `3d/js/scene.js` (Oni-Arena).

Keine Architektur geändert. Drei kleine Fehler behoben (Abschnitt 7).

## 2. Visuelle Prüfung

Nahaufnahme-Harness: `tests/rig_visual.html`, Test: `tests/rig_visual.py`.
Je Figur × Clip drei Phasen (20/50/80 %, Death 35/70/98 %), echte Screenshots.
Die Hülle wird aus dem **verformten** SkinnedMesh gemessen (`computeBoundingBox`
mit Knochen), nicht aus der Bind-Pose.

| Figur | Idle | Walk | Run | Attack | Hit | Death |
|---|---|---|---|---|---|---|
| NPC (blau) | PASS | PASS | PASS | PASS | PASS | PASS |
| Bandit (braun) | PASS | PASS | PASS | PASS | PASS | PASS |
| Oni (rot, Keule) | PASS | PASS | PASS | PASS | PASS | PASS |
| Spieler (Hut, Katana) | PASS | PASS | PASS | PASS | PASS | PASS |

- 72 Posen geprüft: endliche Knochenmatrizen, genau 1 SkinnedMesh, plausible
  Höhe (0,49–2,49 m je nach Pose), keine Explosion (Hülle < 3 m).
- Keine verdrehten Gliedmaßen und keine falschen Bone-Gewichte sichtbar.
- Skalierung: NPC/Bandit/Spieler 0,75, Oni 1,05; Füße stehen auf y = 0.
- Ausrichtung: vier Blickrichtungen (0/90/180/270°), Höhe bleibt gleich.
- Übergänge (echter Crossfade 0,15 s): Idle→Walk, Walk→Run, Run→Attack,
  Attack→Idle, Hit→Idle, Walk→Hit. Kein Sprung über 0,87 m Hüllenmaß.
  Der größte Wert ist Oni Run→Attack (Keule hebt aus), sichtbar ein Bogen,
  kein Gelenksprung.
- Death endet und bleibt liegen (`clampWhenFinished`).

**Bekannte kleine Abweichung:** In der ersten Hälfte der Death-Clips tauchen
Hand/Waffe bis ca. 18 cm unter den Boden (Oni), sonst 7 cm. Am Ende liegt die
Figur korrekt. Das ist ein Clip-/Bodenkontakt-Thema, kein Skin-Fehler.

![Übersicht](../docs/validation/overview.png)
![Oni-Sechs](../docs/validation/sheet_oni.png)
![Übergänge Oni](../docs/validation/trans_oni.png)

## 3. Fußrutschen

Gemessen im Harness (Fußknochen, Standphase, Modell bei 1,0× Tempo):

| Figur | Clip | Schritt | Fußgeschwindigkeit | Spieltempo | Abweichung vor Fix |
|---|---|---|---|---|---|
| NPC/Bandit/Spieler | Walk | 0,62 u | 2,62 u/s | 5,00 u/s | +90 % |
| NPC/Bandit/Spieler | Run | 0,87 u | 6,71 u/s | 8,25 u/s | +23 % |
| Oni | Walk | 0,87 u | 3,68 u/s | 5,00 u/s | +36 % |
| Oni | Run | 1,22 u | 9,39 u/s | 8,25 u/s | −12 % |

**Fix:** `rig.tempo()` koppelt die Clip-Geschwindigkeit an das echte Spieltempo
(`Walk ≈ 3,5 × Skala`, `Run ≈ 8,95 × Skala`, Grenzen 0,4–2,4). Damit deckt sich
die Fußgeschwindigkeit rechnerisch mit dem Boden. Im echten Lauf wurde die
Fußposition nicht nachgemessen; der Zustandstest bestätigt nur, dass das Tempo
gesetzt wird.

## 4. Spielzustand und Kampf

`tests/rig_game_validation.py`, echtes Spiel, 3D:

| Zustand | Erwartung | Ergebnis |
|---|---|---|
| Stillstand | Idle | PASS |
| normale Bewegung | Walk | PASS |
| Sprint (Shift) | Run | PASS |
| Angriff | Attack + `pm` | PASS |
| Schaden während Attack | Hit hat Vorrang | PASS |
| Ende von Attack/Hit | Rückkehr in Idle/Walk/Run | PASS |
| Spieler-Tod | Death, danach Respawn voller HP | PASS (neu) |
| NPC-Tod | Death-Clip sichtbar | PASS (neu) |
| Skelettbewegung | Knochen ändern sich | PASS |

Vorher fehlten Spieler- und NPC-Death. Jetzt:

- Spieler: 1,5 s Death am Sterbeort, Bewegung gesperrt, dann Respawn.
- NPC: Leiche bleibt 1,4 s sichtbar, dann entfernt `recycle()` sie.

## 5. Mehrere Figuren und Performance

Kontrollierte Szene, 960×540, Headless/Software:

| Figuren | Draw-Calls gesamt | Rig-Calls | Dreiecke | Mixer |
|---|---|---|---|---|
| 1 | 3 | 1 | 218 | 1 |
| 3 | 5 | 3 | 722 | 3 |
| 6 | 8 | 6 | 1442 | 6 |
| 9 | 11 | 9 | 2186 | 9 |
| 12 | 14 | 12 | 2954 | 12 |

- 1 SkinnedMesh = 1 Draw-Call; 12 Figuren = 12 Rig-Calls und < 5.000 Tris.
- Ladezeit vier GLB lokal: 32–38 ms (Server, warm), 44–53 KB je Datei.
- Heap: Chrome meldet grob 10 MB (kein belastbarer Gerätewert).
- 50 Klone: keine neue Geometrie, Bone-Texturen 5 → 55 → 5 nach Freigabe.
- FPS headless: 530 bei 640×360 in der ruhigen Szene, 4–5 in der vollen Welt.
  Beides ist Software-Rendering und **kein** iPhone-Wert.

## 6. Werkstatt

`tests/workshop_rig_validation.py`: **109/109**.

- Alle vier Rigs importiert, 1 SkinnedMesh, 20 Knochen, Material sichtbar.
- Sechs Clips gelistet, startbar, Attack/Death enden sauber, Idle-Reset, Pause, Stopp.
- Rig-Export gesperrt (echter Exportpfad, kein Download).
- 3× alle vier importieren/entladen, keine Konsolenfehler.
- Statisches Torii-Modell weiter exportierbar; Vorschau-Panel bleibt aus.

## 7. Behobene Fehler

1. **Spieler-Tod ohne Death-Clip** — `js/worldcombat.js`, `js/player.js`,
   `3d/js/world3d.js`: 1,5-s-Todesphase im 3D-Bild, dann Respawn. 2D unverändert.
2. **NPC-Tod ohne Death-Clip** — `3d/js/world3d.js`: tote Gegner bleiben 1,4 s
   als Leiche stehen, statt im selben Frame zu verschwinden.
3. **Werkstatt-Debug-API stürzte bei statischem Import ab** —
   `editor/js/anim-preview.js`: `mixerTime` prüft `mixer`, `previewState` liefert
   für Modelle ohne Clips `null`.
4. **Bone-Textur-Leck** — `3d/js/rig3d.js`: `dispose()` gibt das Skeleton frei.
   50 Klone: Texturen 5 → 55 → 5.
5. **Fußrutschen** — `3d/js/rig3d.js`, `3d/js/world3d.js`: Tempo-Kopplung.

## 8. Offene Punkte

- **iPhone/Safari nicht getestet** (kein Gerät). Plan: `docs/IPHONE_ANIMATION_TEST.md`.
- Death-Posen tauchen mit Hand/Waffe kurz in den Boden (max. 18 cm).
- NPCs/Gegner in der Welt spielen nur Idle/Hit/Death, keinen Walk/Run-Gang.
- 6 statt 16 Clips; Sprung/Klettern bleiben Idle.
- Headless-FPS und Heap sind keine Gerätewerte.

## 9. Empfehlung

**Bedingt freigeben.** Die Technik (GLTFLoader, Skelettklone, Mixer, Crossfade,
Freigabe, Werkstatt) ist stabil und geprüft. Weitere Figuren können gebaut
werden. Vor einer großen Animationsserie:

1. echten iPhone-Test machen,
2. Death-Clips auf Bodenkontakt nachziehen,
3. Walk/Run auch für NPCs/Gegner anschließen.

PR #53 bleibt bis zum iPhone-Test und zur Sichtfreigabe offen.
