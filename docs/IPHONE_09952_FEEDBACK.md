# iPhone-Test 0.99.52 – Rueckmeldungen und Stand

Quelle: Rueckmeldung zum iPhone-Test der Version 0.99.52. Die 20
Original-Screenshots (`Pictures.zip`) lagen im Arbeitsordner nicht vor; eine
Dateisuche fand keine Datei. Deshalb stammen alle Vergleichsbilder in
`docs/screenshots/` aus eigenen Browser- bzw. 3D-Testlaeufen. Es gab keinen
echten iPhone-/Safari-Lauf.

| Rueckmeldung | Umsetzung | Stand | Nachweis |
|---|---|---|---|
| Objekte zu gross/klein, Innenraeume unpassend | Zentrale Groessentabelle `SW.SCALE`, Gebaeude-/Moebel-/Gegnerhoehen, `SW.World.interiorAudit()` | erledigt (0.99.53, PR #81) | `docs/SCALE_GUIDE.md`, `tests/scale_interiors.py` 13/13 |
| Wendeltreppe nicht begehbar | Echte 360-Grad-Wendeltreppe mit Kollision in `js/towers.js` | erledigt (0.99.54, PR #82) | `docs/TOWER_SPIRAL.md`, `tests/tower_spiral.py` 10/10 |
| Dungeon-Eingang zu nah/unklar | Eingang 24 Kacheln noerdlich von Hinode, Ruine, Torii, Laternen, 3D-Bogen | erledigt (0.99.55, PR #83) | `docs/DUNGEON_GATE.md`, `tests/dungeon_gate.py` 9/9 |
| Dungeon war nur Panel | Begehbarer Dungeon-Komplex mit 4 regionalen Themen, Tueren/Schluesseln/Platten/Schaltern/Spiegeln/Bloecken, Gegnern, Bossarena, Speicherung, Lite/Pixel-Zweig | erledigt (0.99.56, PR #84) | `docs/DUNGEON_WORLD.md`, `tests/dungeon_world.py` 20/20 |
| Kampfwerte schwer lesbar | Arena-/Duell-HUD mit HP/KI-Zahlen, Schadensrest, Trefferblitz, Bossbalken/Phasen; Weltkampf-HUD mit Ausdauer | erledigt (0.99.57, PR #85); FPS-Box im Weltkampf seit 0.99.59 aus | `docs/COMBAT_HUD.md`, `tests/combat_hud.py` 61/61 |
| Loot landete automatisch im Beutel, Sieg zu voll | Normale Belohnungen automatisch; Waffen/Ruestung als sichtbare Bodenbeute, genau einmal aufhebbar, Inventar-voll-Schutz, Speicherung, Boss-Inszenierung | erledigt (0.99.58, PR #86) | `docs/LOOT_REWARDS.md`, `tests/loot_rewards.py` 26/26 |
| Grafikwechsel konnte doppelt/parallel laufen | Zentraler Wechselstatus, Buttonsperre, Abbruch paralleler Wechsel, sauberer 3D-Rueckfall | erledigt (0.99.59, PR #87) | `docs/VISUAL_SWITCH.md`, `tests/visual_switch.py` 27/27 |
| Screenshot-Audit fehlte | Eigene Screenshots geprueft, zwei Bildfehler korrigiert/neu aufgenommen | erledigt (PR H) | `docs/SCREENSHOT_AUDIT.md`, `docs/screenshots/` |

## Offene Punkte

- Kein echtes iPhone/Safari getestet; die Testliste steht in
  `docs/IPHONE_TEST_CHECKLIST.md`.
- `Pictures.zip` mit den 20 Originalbildern fehlt weiterhin. Ein direkter
  Bildvergleich mit dem iPhone-Test ist daher nicht moeglich.
- Der fuenfte Dungeon (Cloudsteppe) ist nicht umgesetzt.
- Die FPS-Box kann im geoeffneten 3D-Einstellungsmenue Text ueberlagern
  (siehe Screenshot-Audit); funktional, aber ein bekannter Darstellungsrest.
- CI-Volllauf der PRs #80–#87 war auf `main` grün; PR #88 wurde zuletzt separat mit grüner CI gemergt (siehe `docs/FINAL_REPORT_09959.md`).
