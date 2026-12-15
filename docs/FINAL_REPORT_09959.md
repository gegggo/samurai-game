# Abschlussbericht 0.99.59

Stand: 15.12.2026. Basis: `docs/dungeon-finalization` @ 0.99.52. Alle
Aenderungen liegen in gestapelten, offenen PRs; `main` wurde nicht geaendert
und nichts gemergt.

## PR-Stapel

| PR | Branch | Inhalt | Version |
|---|---|---|---|
| #81 | `feat/09953-scale-interiors` | Groessentabelle, Innenraum-Audit, Gebaeude/Moebel/Gegner | 0.99.53 |
| #82 | `feat/09954-spiral-tower` | begehbare 360-Grad-Wendeltreppe | 0.99.54 |
| #83 | `feat/09955-dungeon-gate` | Dungeon-Tor ausserhalb von Hinode | 0.99.55 |
| #84 | `feat/09956-dungeon-world` | begehbarer Dungeon-Komplex | 0.99.56 |
| #85 | `feat/09957-combat-hud` | Kampf-HUD Arena/Duell/Welt | 0.99.57 |
| #86 | `feat/09958-loot-rewards` | physische Bodenbeute, kurze Siegesmeldung | 0.99.58 |
| #87 | `feat/09959-visual-switch` | zentrale Grafikwechsel-Sperre, 3D-Rueckfall | 0.99.59 |
| folgt | `feat/09960-audit-docs` | Screenshot-Audit, Rueckmeldungs-Abgleich, Testliste, dieser Bericht | 0.99.59 |

## Geaenderte Dateien (Schwerpunkt)

- **Loot (0.99.58):** `js/loot.js` (neu), `js/inventory.js` (`canAdd`),
  `js/progress.js` (`loot` im Spielstand), `js/combat.js`,
  `js/arena3d.js`, `js/dungeon-run.js`, `js/dungeon-world.js`, `js/shops.js`,
  `js/render.js`, `3d/js/world3d.js`, `js/lang-de.js`.
- **Grafikwechsel (0.99.59):** `js/visual.js` (`beginSwitch`/`endSwitch`/
  `state`), `js/main.js` (Loader-Ablauf, Buttonsperre, `World3D.show`,
  Fehlerpfad), `js/menus.js` (`data-visual`), `3d/loader.js`,
  `js/worldcombat.js` (FPS-Box im Weltkampf aus).
- **Dungeon/Welt (0.99.53–0.99.56):** `js/dungeon-world.js`, `js/towers.js`,
  `js/world.js`, `data/dungeons.json`, `3d/js/world3d.js`, `js/render.js`,
  `js/dungeon-run.js`.
- **HUD (0.99.57):** `js/combat-hud.js`, `js/arena3d.js`, `js/combat.js`,
  `js/ui.js`, `css/main.css`.
- **Version/Cache:** `js/config.js`, `index.html` (alle `?v=` auf 0.99.59).
- **Doku:** `docs/SCALE_GUIDE.md`, `docs/TOWER_SPIRAL.md`,
  `docs/DUNGEON_GATE.md`, `docs/DUNGEON_WORLD.md`, `docs/COMBAT_HUD.md`,
  `docs/LOOT_REWARDS.md`, `docs/VISUAL_SWITCH.md`,
  `docs/IPHONE_09952_FEEDBACK.md`, `docs/SCREENSHOT_AUDIT.md`,
  `docs/IPHONE_TEST_CHECKLIST.md`, `PROJECT_STATUS.md`,
  `GAME_COMPLETION_ROADMAP.md`, `graphify-out/`.
- **Tests/CI:** `tests/scale_interiors.py`, `tests/tower_spiral.py`,
  `tests/dungeon_gate.py`, `tests/dungeon_world.py`,
  `tests/dungeon_boss_fight.py`, `tests/dungeon_boss_3d.py`,
  `tests/combat_hud.py`, `tests/loot_rewards.py`,
  `tests/visual_switch.py`, `.github/workflows/regression.yml`.

## Behobene Probleme

- Dungeon war nicht begehbar; jetzt Raumgraph, Tueren, Schluessel, Platten,
  Schalter, Spiegel, Bloecke, Gegner, Bossarena, Speicherung und Lite/Pixel.
- Dungeon-Eingang lag unklar; jetzt eigenes Tor mit Hinweis und Liste.
- Wendeltreppe war Kulisse; jetzt echte 360-Grad-Stufen mit Kollision.
- Kampfwerte waren klein; jetzt Zahlen, Schadensrest, Trefferblitz,
  Bossbalken/Phasen und Weltkampf-Ausdauer.
- Waffen/Ruestung wurden automatisch eingelagert; jetzt sichtbare Bodenbeute,
  genau einmal aufhebbar, Inventar-voll-Schutz, Boss-Inszenierung.
- Siegesbildschirm war zu voll; jetzt kurze Meldung.
- Grafikwechsel konnten parallel laufen; jetzt zentraler Status, Buttonsperre,
  Abbruch, sauberer Rueckfall.
- FPS-Box verdeckte im Weltkampf den Blocken-Knopf; jetzt im Kampf aus.
- Dungeon-Boss-Screenshot zeigte die Beute nicht; neues Bild vor dem Aufheben.

## Offene Probleme

- Kein echtes iPhone/Safari getestet; alle Aussagen stammen aus Chromium-Tests.
- `Pictures.zip` mit 20 iPhone-Screenshots fehlt; kein direkter Vergleich.
- Fuenfter Cloudsteppe-Dungeon nicht umgesetzt.
- FPS-Box kann im geoeffneten 3D-Einstellungsmenue Text ueberlagern.
- CI-Volllauf der gestapelten PRs war hier nicht abgeschlossen.
- 3D-Beute ist ein Overlay-Marker, kein eigenes 3D-Modell.

## Tests (lokal gesehen)

| Test | Ergebnis |
|---|---|
| `tests/scale_interiors.py` | 13/13 |
| `tests/tower_spiral.py` | 10/10 |
| `tests/dungeon_gate.py` | 9/9 |
| `tests/dungeon_world.py` | 20/20 (nach 0.99.58 erneut) |
| `tests/dungeon_boss_3d.py` | 61/61 |
| `tests/dungeon_boss_fight.py` | 238/238 |
| `tests/combat_hud.py` | 61/61 |
| `tests/loot_rewards.py` | 26/26 |
| `tests/visual_switch.py` | 27/27 |

Nicht in diesem Lauf: komplette `regression.yml`, `dungeon_lifecycle.py`,
Node-Suiten und 3D-Browser-Volllauf; die frueheren Ergebnisse stehen in den
jeweiligen PRs.

## Screenshots

- Dungeon-Panel/Boss/3D: `01_dungeon_list.png` bis `12_boss_3d_warden_fallback.png`
- Begehbarer Dungeon: `dungeon-world-entrance.png`, `dungeon-world-puzzle.png`,
  `dungeon-world-boss.png`
- Kampf-HUD: `combat-hud-arena.png`, `combat-hud-world.png`
- Loot: `loot-boss-stage.png`, `loot-boss-world.png`, `loot-dungeon-boss.png`,
  `loot-dungeon-picked.png`
- Grafikwechsel: `visual-settings-lite.png`, `visual-settings-3d.png`,
  `visual-settings-error.png`

## Dungeon-Bericht

- Vier regionale Dungeons ueber `SW.DungeonWorld`: Sun Coast (Wasser/Flut),
  Abandoned Fortress (Kasernen), Jade Highlands (Bergtempel), Mirror Lake
  (Spiegel). Jeder hat Hauptweg, Nebenraum, Raetsel, Bossraum, Ausgang.
- Raetsel sind in der Welt bedienbar (Platten, Schalter, Spiegel, Bloecke);
  Loesungen stehen in `data/dungeons.json` und sind getestet.
- Boss-Tuer bleibt bis zum Schluessel verschlossen; der Boss startet als
  eigener Arenagegner; die Beute liegt sichtbar im Bossraum.
- Fortschritt und Bodenbeute stehen im Spielstand (`dungeonWorld`, `loot`);
  alte Staende laden ohne diese Felder.
- Der Dungeon zeichnet in Lite/Pixel direkt auf Canvas; 3D wird waehrend des
  Dungeons ausgeblendet. Kein Three.js-Zwang.

## Browser-/3D-Trennung

- Pixel und Lite laden keine Three.js-Dateien. `3d/loader.js` wird erst beim
  Wechsel auf 3D aktiv.
- 3D nutzt `webglworld` (Welt) und `webgl3d` (Arena); beim Verlassen wird die
  Welt entfernt, der Arena-Renderer angehalten/versteckt.
- Eine Spielschleife (`SW.Engine`, System `game`); `World3D` startet keine
  eigene RAF, solange die Engine laeuft.
- 3D-Modelle und -Code bleiben modular in `3d/` und werden nur bei Bedarf
  geladen.

## Einfache iPhone-Testliste

Siehe `docs/IPHONE_TEST_CHECKLIST.md`. Kurz: Start im Pixel-Stil, Lite/3D/
Pixel wechseln (Buttons gesperrt, kein Doppelwechsel, Fehler-Rueckfall),
Haus betreten, Wendeltreppe, Dungeon-Tor, Dungeon mit Raetsel/Boss/Beute,
Kampf-HUD, Loot aufheben/Neuladen, Speicherstand, Querformat nach Screenshot.
