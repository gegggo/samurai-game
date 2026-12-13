---
name: samurai-wanderer
description: Arbeit am Repo gegggo/samurai-game (Samurai Wanderer), einem Vanilla-JS-Open-World-RPG. Nutze diese Skill bei Code, Daten, Tests, 3D, Editor und PRs in diesem Projekt.
---

# Samurai Wanderer

## Zuerst lesen

1. `GAME_COMPLETION_ROADMAP.md` – Audit, Prioritäten, erstes Projekt.
2. `PROJECT_STATUS.md` – Stand, Tests, offene Punkte.
3. `ENGINE_ARCHITECTURE.md`, `3d/README.md`, `editor/README.md` – Technik.
4. `3d/ANIMATION_PILOT.md` – Animations-Entscheidungen (offen).
5. `3d/assets/models/STANDARDS.md` – Modellnorm für Gebäude.
6. `WORLD_CONTENT_GAPS.md` – Regions- und Questlücken.

Code, Daten und Tests schlagen die Dokumentation.

## Harte Regeln

- Kein Commit auf `main`. Eigenen Branch nutzen und PR stellen.
- Keine neuen Bibliotheken oder CDNs. Alles lokal, offline, GitHub Pages.
- Pixel-, Lite- und 3D-Modus müssen weiter laufen. Den 2D-Fallback nie brechen.
- Alte Spielstände bleiben ladbar. Format v3, Migration und Test bei neuen Feldern.
- iPhone und Querformat bleiben Zielbedingungen.
- Kein Engine-Neubau, kein ECS-Umbau, keine Massenmodelle ohne Pilot.
- PR #49 nicht anfassen, nicht mergen, nicht schließen.
- Bei sichtbarer Änderung: Version in `js/config.js`, `?v=` in `index.html`, Cache-Name in `sw.js`.
- Erst prüfen, dann behaupten. Keine "fertig"-Meldung ohne Lauf oder Test.

## Datenwahrheit (Stand 0.99.16, 12.12.2026)

- 47 Items: 20 Waffen, 17 Rüstung, 10 Ressourcen.
- 83 Skillknoten in 4 Zweigen: 63 passiv, 20 aktiv. Dazu 10 Spezial, 4 Geheim, 2 Schriftrollen.
- 252 Dialogszenen, 85 Quests, 64 NPCs, 257 Gegnerpunkte, 39 Schreine, 32 Regionen.
- `PROJECT_STATUS.md` nennt 61 Items, 108 Skills in 7 Zweigen und 196 Dialoge. Diese Zahlen sind veraltet.
- **Spezialskills (0.99.17):** `sm_s3`, `sw_s2`, `km_s3` hängen an den Quests `sm_will`, `sw_escape`, `km_enlightenment`. Abschluss setzt das Flag in `SW.Skills`. Die Effekte selbst sind noch Platzhalter.

## Checks

- `python3 tests/<name>.py` – braucht Playwright.
- `python3 tools/validate_data.py` – Datenkonsistenz.
- `node --check <datei>` – Syntax.
- CI: `.github/workflows/regression.yml`.
- `tests/ui_screens.py` ist vorhanden, aber nicht in der CI.

## Graphify-Karte

- Im Repo: `graphify-out/graph.json`, `GRAPH_REPORT.md`, `GRAPH_TREE.html`, `graph.html`.
- Aktualisieren: `bash tools/graphify_update.sh`.
- Abfragen: `graphify query "..." --graph graphify-out/graph.json`,
  `graphify god-nodes --graph graphify-out/graph.json`,
  `graphify path "A" "B" --graph graphify-out/graph.json`.
- Die CI baut die Karte bei jedem Code-PR und scheitert, wenn sie veraltet ist. Der PR-Job schreibt nichts.
- Lokal nach Codeänderungen: Skript laufen lassen und `graphify-out/` committen. Das ist Pflicht, sonst wird der PR rot.
- `workflow_dispatch` auf einem Branch (nicht `main`) committet die Karte.
- `graph.html` ist sortiert, damit zwei Läufe byte-gleich sind. Nicht von Hand bearbeiten.
- Die Karte ist eine Code-Karte, keine Spielprüfung.

## 3D und Modelle

- `models.json` registriert eigene statische GLBs. Ohne Eintrag bleibt das prozedurale Modell.
- Statische GLB: kein Skelett, keine Animation, kein Draco/Meshopt. 8-Punkte-Reimport ist Pflicht.
- Animations-Pilot (0.99.20): `3d/js/rig3d.js` nutzt den lokalen GLTFLoader r160 über
  `3d/js/three-global.js` und die Importmap. Drei Testfiguren, 20 Knochen, sechs Clips.
  NPCs, Gegner, Oni-Arena und Spieler geriggt. Phase 2.1 geprüft: `rig_visual`,
  `rig_game_validation`, `workshop_rig_validation`; Bericht `3d/VALIDATION_2_1.md`.
  Death, Tempo-Kopplung und Bone-Textur-Freigabe sind nachgerüstet.
- Die Werkstatt zeigt Rigs mit Clips an (Play/Pause/Stop), sperrt aber Bearbeitung und Export.
  Statische Modelle behalten den 8-Punkte-Weg.
- `M.figureKind` ist die eine Gegner-zu-Körper-Zuordnung (Oni vor Wächter).
- GLTFLoader r160 liegt lokal unter `editor/vendor/addons/loaders/`.

## Stil

- Kurz, deutsch, konkret.
- Ein Schritt pro Satz. Keine Werbeflosken.
- Unsicherheit nennen, nicht überspielen.
