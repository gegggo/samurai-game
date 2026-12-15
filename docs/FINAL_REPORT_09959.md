# Abschlussbericht 0.99.59 – PR-Integration auf `main`

Stand: 15.12.2026. Alle offenen PRs #80, #76, #79, #77, #78 und #81–#88
wurden nacheinander auf `main` integriert. Endversion: **0.99.59**
(`js/config.js`, `index.html` Cache-Parameter). Keine direkten Commits auf
`main`; alle Änderungen kamen über PRs bzw. Reparatur-Commits in den
PR-Branches.

## Merge-Reihenfolge und Merge-Commits

Die PRs waren gestapelt (jeder Branch enthielt den vorherigen Branch als
Vorfahr). Deshalb wurden bewusst Merge-Commits statt Squash verwendet;
Squash hätte die Abstammung der Folge-PRs zerstört. Nach jedem Merge wurde
der nächste PR auf Basis `main` umgestellt und erst nach grüner `main`-CI
integriert.

| Reihenfolge | PR | Branch | Inhalt | Version | Merge-Commit (`main`) |
|---:|---:|---|---|---|---|
| 1 | #80 | `fix/dungeon-boss-combat` | Echter Dungeon-Bosskampf, Ausstieg/Tod/Resume, Speichern | 0.99.50 | `e2a4ceb66d91bf48b65c17fee09f4f5e4a65b4e5` |
| 2 | #76 | `fix/dungeon-ui-iphone` | Dungeon-Panel für iPhone-Querformat, Raumbuchstaben | 0.99.51 | `a1b6d242de0d51adfbb7362033507f70daef1816` |
| 3 | #79 | `test/dungeon-regression` | Dungeon-Regressionstests, alte/kaputte Spielstände | 0.99.51 | `70e2444dce236e5a951a6fce5959a11f2b6ebc4c` |
| 4 | #77 | `test/dungeon-boss-3d` | 3D-Bossprüfung, Rig-Animationen, Kamera, Fallback | 0.99.52 | `5aa80932069eb412b740c4c3e14b1ea2addfa3df` |
| 5 | #78 | `docs/dungeon-finalization` | Dungeon-Doku, Screenshots, Graphify | 0.99.52 | `3a2a97054731d24b4303ebf81d1c3a14d150acdd` |
| 6 | #81 | `feat/09953-scale-interiors` | Zentrale Größenverhältnisse, Innenraum-Audit | 0.99.53 | `861022b39593dd914f124b95a219d330332f8a86` |
| 7 | #82 | `feat/09954-spiral-tower` | Echte 360-Grad-Wendeltreppe | 0.99.54 | `9f09389f46aa0ddcf2ff5347a79ab0cfa4f59372` |
| 8 | #83 | `feat/09955-dungeon-gate` | Dungeon-Eingang als verfallenes Heiligtum | 0.99.55 | `bd3856addd765cd1358a7a57fa840eaa6e0cf07f` |
| 9 | #84 | `feat/09956-dungeon-world` | Begehbarer Dungeon-Komplex, regionale Themen | 0.99.56 | `b9fa58132114c2a7e7da6bf9675d274c75c5b2c0` |
| 10 | #85 | `feat/09957-combat-hud` | Kampf-HUD, Bossbalken, Weltkampf-Ausdauer | 0.99.57 | `495a1697df5565dba48fc50de1c80e8280f9e035` |
| 11 | #86 | `feat/09958-loot-rewards` | Physische Bodenbeute, Loot-Speicherung, Boss-Beute | 0.99.58 | `e7bcc693b3edd0bec404d7c2c75c9fccafb5da55` |
| 12 | #87 | `feat/09959-visual-switch` | Grafikwechsel-Sperre, Ladeüberlagerung, 3D-Rückfall | 0.99.59 | `5425faf3b2f3adc2a251bc7b8b331ead873a1669` |
| 13 | #88 | `feat/09960-audit-docs` | Screenshot-Audit, iPhone-Abgleich, Testliste, Bericht | 0.99.59 | wird beim Merge erstellt (letzter Commit auf `main`; Hash im Chat-Abschlussbericht) |

## Behobene CI-Fehler (PR #85–#88)

- **Regression Teil 6 / Phase 0.52 (PR #85/#86):** Der alte Test erwartete
  die frühere separate Boss-HP-Leiste in `arena3d.js`. PR #85 hat sie
  korrekt in das zentrale `SW.CombatHud` verschoben. Test auf die neue
  Architektur umgestellt (`tests/regression.py`): genau ein zentraler
  `SW.CombatHud.draw(..., boss)`-Aufruf, alte getrennte HP-Leiste entfernt.
  Lokal 33/33 in Teil 6; CI von #85 und #86 grün.
- **Pixel-Art-Smoke-Test (PR #87/#88):** `tests/visual_assets_smoke.py`
  erwartete direktes `SW.Visual.set(m)` in Menüs. Das war durch die neue
  zentrale Sperre ersetzt. Test prüft jetzt `SW.Visual.isSwitching()`,
  `SW.Loader.switchTo`, `data-visual`, `beginSwitch`/`endSwitch` und stellt
  sicher, dass `SW.Visual.set(m)` nicht mehr in Menüs vorkommt.
- **Shop-UI-Regression (versteckter Fehler in #87/#88):**
  `tests/shop_ui_regression.py` prüfte die alte 2,5-s-Overlay-Logik auf
  `#loading` und direkte `Visual.set`-Wechsel. Auf den echten `SW.Loader`-
  Pfad umgestellt: Mindestdauer 4,5 s, Buttons gesperrt, zweiter Wechsel
  und direktes `set` abgewiesen, danach Pixel aktiv und Buttons frei.
- **Echter Verhaltensfehler im Grafikwechsel (PR #87):** Der Loader beendete
  den Wechselstatus und entsperrte die Buttons nach ca. 200 ms, obwohl die
  Ladeüberlagerung noch bis zur Mindestdauer 4,5 s sichtbar blieb. Jetzt
  werden `endSwitch`, Button-Freigabe und `after()` erst nach dem Ausblenden
  der Überlagerung ausgeführt; Fehlerpfad identisch. `js/main.js`,
  `docs/VISUAL_SWITCH.md`, Test und Graphify aktualisiert. `visual_switch.py`
  27/27, `shop_ui_regression.py` 13/13.
- **Graphify:** nach Codeänderungen mit `bash tools/graphify_update.sh`
  aktualisiert; CI-Graphify-Prüfung grün.

## Vollständige Testergebnisse

CI: Der Workflow `Regression Tests` lief auf `main` nach jedem Merge und war
grün (Python-/Chromium-Volllauf inklusive Datenlader, Gebäude, Innenräume,
Turm, Dungeon, Boss, 3D-Rigs, HUD, Loot, Grafikwechsel, Speichern, Gameplay-
E2E, Graphify und Node-Suiten). CI des PR #88 mit identischem Spielcode war
grün. Der letzte `main`-Lauf nach Merge #88 wird im Chat-Abschlussbericht
genannt.

Lokal auf dem Integrationsstand (`feat/09960-audit-docs`, Chromium headless
852×393, Software-Rendering) gesehen:

| Test | Ergebnis |
|---|---|
| `tests/scale_interiors.py` | 13/13 (exit 0) |
| `tests/tower_spiral.py` | 10/10 (exit 0) |
| `tests/dungeon_gate.py` | 9/9 (exit 0) |
| `tests/dungeon_world.py` | 20/20 (exit 0) |
| `tests/dungeon_boss_3d.py` | 61/61 |
| `tests/dungeon_boss_fight.py` | 238/238 |
| `tests/dungeon_lifecycle.py` | 26/26 |
| `tests/combat_hud.py` | 61/61 |
| `tests/loot_rewards.py` | 26/26 |
| `tests/visual_switch.py` | 27/27 |
| `tests/shop_ui_regression.py` | 13/13 |
| `tests/visual_assets_smoke.py` | PASS |
| `tests/regression.py` Teile 6/7/8 | 33/33, 9/9, 16/16 |
| `tests/presentation_phase29.py`, `tests/exploit_regression.py` | PASS, 6/6 |
| `tests/world099_regression.py`, `camera_modes.py`, `gameplay_e2e.py` | 26/26, 13/13, 11/11 |
| `tests/boss_halls.py`, `boss_halls_3d.py` | 11/11, 108/108 |
| `tests/workshop_rig_validation.py` | 109/109 |
| `tests/rig_runtime.py`, `rig_world.py`, `rig_visual.py`, `rig_game_validation.py` | PASS (exit 0) |
| `tests/style_switch.py`, `engine_layers.py`, `context_loss.py`, `house_entry_regression.py`, `room_tiles_regression.py`, `sprite_assets_smoke.py`, `spritemix_regression.py`, `cave_entry_regression.py`, `device_metrics.py`, `decor_regression.py`, `props_regression.py`, `dialog_regression.py`, `chop_regression.py`, `pickup_regression.py` | PASS (exit 0) |
| `tools/make_region_layout.py --check` | OK |

Hinweis: Es gab keinen echten iPhone-/Safari-Lauf und keinen Lauf mit
`Pictures.zip` (fehlte weiterhin). Alle Browseraussagen stammen aus
Chromium headless.

## Offene Probleme

- **Fünfter Dungeon (Cloudsteppe)** ist nicht umgesetzt; die vier
  regionalen Dungeons sind vollständig.
- **FPS-Box** kann im geöffneten 3D-Einstellungsmenü Text überlagern
  (reiner Darstellungsrest, im Weltkampf ausgeblendet).
- **3D-Beute** ist ein Overlay-Marker, kein eigenes 3D-Modell.
- **Kein echtes iPhone 14 Pro/Safari getestet**; die neue Testliste steht
  in `docs/IPHONE_TEST_CHECKLIST.md`.
- **`Pictures.zip`** mit den 20 iPhone-Originalbildern fehlt; kein direkter
  Bildvergleich möglich.
- Warden/Chief/Mist haben weiterhin kein eigenes Rig; Fallback-Kette
  Rig → `Models.figure` → Kapsel ist dokumentiert.
- Die Spielstände sind abwärtskompatibel getestet; ein echter Import eines
  älteren iPhone-Spielstands auf Hardware steht in der manuellen Liste.

## GitHub Pages

- Quelle: Branch `main`, Root-Verzeichnis, `.nojekyll` vorhanden;
  Live-URL: `https://gegggo.github.io/samurai-game/`.
- Cache-Parameter in `index.html` und `js/config.js` stehen auf 0.99.59;
  Service Worker/Cache-Referenzen wurden geprüft.
- Nach dem Merge #88 wird die Live-Seite auf Version 0.99.59 und
  JavaScript-Fehler geprüft; das Ergebnis steht im Chat-Abschlussbericht.

## Neue iPhone-14-Pro-Testliste

Vollständige Liste: `docs/IPHONE_TEST_CHECKLIST.md` (Stand 0.99.59).
Kurzfassung:

1. Live-Seite auf dem iPhone 14 Pro in Safari im Querformat öffnen
   (852×393, Dynamic Island, Home-Indikator); Version 0.99.59 prüfen.
2. Start im Pixel-Stil: Ladebildschirm ca. 4,5 s, danach Dorf und HUD.
3. Lite, Pixel und 3D wechseln: alle drei Knöpfe sind während der ganzen
   Ladeüberlagerung gesperrt; Doppeltipp startet keinen zweiten Wechsel;
   3D-Fehler fällt auf Pixel zurück und entsperrt die Knöpfe.
4. Gebäude und Innenräume: Größenverhältnisse, Türen, NPCs und Möbel;
   mindestens drei Häuser betreten/verlassen.
5. Pagode: Wendeltreppe bis oben und zurück begehen, Wandkollision prüfen.
6. Dungeon-Tor nördlich von Hinode; Dungeon-Liste und „In der Welt
   erkunden“; zwei der vier regionalen Dungeons vollständig spielen
   (Rätsel, Gegner, Schlüssel, Boss-Tür, echter Bosskampf, Beute).
7. Boss-Tod und „Fortsetzen“, „Dungeon verlassen“ und „Abbrechen“ prüfen;
   Fortschritt und Beute bleiben erhalten, keine doppelten Belohnungen.
8. Inventar fast füllen: Waffe bleibt bei vollem Inventar liegen; Aufheben
   und Neuladen ohne Duplikate.
9. Kampf-HUD: HP/KI-Zahlen, Bossbalken mit Phasenmarken, kritischer
   Zustand, Weltkampf-Ausdauer; FPS-Box verdeckt keine Kampfknöpfe.
10. Speichern/Laden: neuer Stand, alter Stand ohne `loot`/`dungeonWorld`,
    Speichern mitten im Dungeon, Export/Import, Moduswechsel ohne
    Datenverlust.
11. Rotation Hoch/Quer, 10-Minuten-Dauerlauf, PWA/Offline und
    Safari-Konsole auf Fehler prüfen; Ergebnis mit Geräte-/iOS-Version
    notieren.
