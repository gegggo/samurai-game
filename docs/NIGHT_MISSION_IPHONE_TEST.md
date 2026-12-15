# Nachtmission 14.12.2026 – Ergebnis und iPhone-Testliste

Status: **automatisch geprüft, auf echtem iPhone nicht geprüft.** Es war kein
iPhone und kein Safari auf einem Gerät verfügbar. Diese Datei trennt klar
zwischen automatischen Ergebnissen und manuellen Punkten.

Version nach dem Merge aller Nacht-PRs: **0.99.49**.
Live: https://gegggo.github.io/samurai-game/

## 1. Kurzübersicht der Änderungen

| PR | Branch | Was geändert wurde |
|---|---|---|
| #70 | `fix/world-data-links` | `buildings.json` bekommt einen Daten-Alias. 64 Gebäude haben IDs `b1`–`b64`, 44 Landmarken sind wieder gebunden. |
| #71 | `fix/dungeon-lifecycle` | Dungeon-Timer läuft, Abschlussbelohnung nur einmal, Panel nicht über dem Titel, Zeiträtsel-Fehler bleibt sichtbar, Replay ohne zweite Belohnung. |
| #72 | `fix/npc-quest-craft` | Allgemeiner Händler führt die Kräuterkundigen-Rezepte, Sage ohne Karma-Sperre, Handwerk nur an der richtigen Station und mit Rückerstattung, NPC-Ladeort voll geprüft. |
| #73 | `fix/rig-camera-menu` | Rigs überleben 3D → 2D → 3D, Kamera bleibt aus Hauswänden, 3D-Welt pausiert bei offenem Menü. |
| #74 | `test/gameplay-e2e` | Gameplay-E2E-Test und fünf weitere Node-Tests in der CI. |

Unverändert erhalten: 2D-Fallback, Lite- und Pixel-Renderer,alte Spielstände
(Format v4 mit Migration v1–v3), Dungeon-Panel und Weltkampf.

## 2. Behobene Fehler

1. **44 Gebäude ohne Datenbindung:** Der Lader legte `buildings.json` nur als
   `SW.Data.sites` ab, das 3D-Modul las `SW.Data.buildings.sites`. Dadurch
   fehlten alle Gebäude-IDs und alle `landmark`-Werte waren `null`.
2. **Dungeon-Timer lief nie:** `DungeonRun.update()` rief `D.tick(dt)` nicht
   auf. Zeiträtsel konnten nicht ablaufen.
3. **Dungeon-Belohnung mehrfach:** Die Abschlussbelohnung war nicht je
   Dungeon-ID gesperrt. Replay und erneutes Laden zahlten erneut.
4. **Dungeon-Panel über dem Startbildschirm:** Ein gespeicherter Lauf öffnete
   sich über dem Titel.
5. **Zeiträtsel setzte sich sofort zurück:** Ein Frame größer als das
   Zeitfenster löschte den Fehlschlag im selben Tick.
6. **Yamabushi-Robe und -Wickel unerreichbar:** Der allgemeine Händler hatte
   keinen Craft-Tab und keine Kräuterkundigen-Rezepte.
7. **Sage blockiert:** `n_sage` verlangte 30 Karma, obwohl die Quest ohne diese
   Sperre erreichbar sein soll.
8. **Handwerk an falscher Station / Materialverlust:** `S.craft` prüfte die
   Station nicht und erstattete bei Fehlschlag nichts. Jetzt stationsgebunden,
   atomar, mit Rollback.
9. **NPCs an ungültigen Orten nach dem Laden:** `Characters.load` prüfte nur
   grob. Jetzt volle Prüfung für draußen, drinnen, Wasser, Möbel und Objekte.
10. **Rigs nach 3D → 2D → 3D verschwunden:** `Rig3D.dispose` löschte die
    Prototypen. Jetzt bleiben sie erhalten.
11. **Kamera durch Hauswände:** Die 3D-Kamera prüft jetzt `Collide3D.block` und
    zieht sich per `resolve` aus der Wand.
12. **Welt lief bei offenem Menü weiter:** `World3D.tick` und die RAF-Schleife
    pausieren bei `SW.paused`.

## 3. Automatisierte Tests (tatsächlich gelaufen)

| Test | Ergebnis | Art |
|---|---|---|
| `tests/dataload_namespaces.js` | 120/120 | Node, echter Lader und echtes Bündel |
| `tests/buildings_runtime.js` | 1304/1304 | Node, 16 Gebäudetypen, Boss-Türen |
| `tests/landmarks_runtime.js` | 10/10 | Node, echte Daten vor `world.js` |
| `tests/dungeons_runtime.js` | 244/244 | Node, alle vier Dungeons, Speichern/Laden |
| `tests/dungeon_lifecycle.py` | 17/17 | echter Chromium, echte UI: Betreten, Rätsel, Boss, Belohnung, Replay, Verlassen |
| `tests/characters_persist.js` | 25/25 | Node, NPC-Rundlauf und ungültige Punkte |
| `tests/shop_ui_regression.py` | 13/13 | echter Chromium: Händler, Handwerk, Rollback, Sage |
| `tests/progression_runtime.js` | 171/171 | Node, Sets, Rezepte, Kombos, Phasen |
| `tests/camera_modes.py` | 13/13 | echter Chromium: dritte/erste Person, Wand, Pause |
| `tests/rig_world.py` | 14/14 | echter Chromium: Rigs, 2D-Fallback, Rückkehr |
| `tests/gameplay_e2e.py` | 11/11 | echter Chromium: NPC, Quest, Belohnung, Handel, Handwerk, Set-Bonus, Skill, Speichern/Laden |

Zusätzlich in der CI: `characters_runtime`, `polish_runtime`,
`skilltree_runtime_phase24`, `world_life_runtime`, `buildings_runtime`,
`landmarks_runtime` und die bestehenden Python-Regressionen.

**Wichtig:** Die Zahlen oben sind lokale Läufe. Alle fünf PRs #70–#74 wurden
mit grüner CI gemergt; die CI-Läufe enthielten die vollständige Python- und
Chromium-Regression.

## 4. Noch offene Probleme

1. **Dungeon-Boss ist eine Panel-Simulation.** Der Bosskampf im Dungeon läuft
   über „Angreifen“ im Panel, nicht in der 3D-Arena. Ein echter Arena-Kampf ist
   ein separater Umbau.
2. **„Verlassen“ bricht den Lauf ab.** Das ist bewusst so: kein Auto-Reopen,
   kein Fortschritt über den Ausgang hinaus. Wer den Lauf behalten will, darf
   nicht „Verlassen“ drücken.
3. **Kein echtes iPhone/Safari getestet.** Headless-Chromium mit SwiftShader
   ersetzt weder GPU noch Touch noch Safari-Speicherverhalten.
4. **Live-Pages sind kein automatischer Test.** Nach dem Merge muss die URL
   auf 0.99.49 geprüft werden (Version unten links und keine 404-Fehler).
5. **Headless-FPS sind nicht aussagekräftig.** Im Software-Renderer wurden
   3 FPS gemessen; das ist kein iPhone-Wert.
6. **Alter Performance-PR #49 offen.** Er senkt Draw-Calls im 3D-Modus, hat
   aber keinen iPhone-Test und wurde in der Nachtmission nicht gemergt; inzwischen am
   15.12.2026 auf `main` integriert (siehe `docs/FINAL_REPORT_09959.md`).
7. **Boss-Arena allgemein:** Weltbosse in Hallen sind begehbar, aber der
   eigentliche Arenakampf bleibt der vorhandene Pseudo-3D-Pfad.

## 5. Manuelle Testliste – iPhone 14 Pro, Safari

Diese Reihenfolge prüft zuerst die Basics, dann die in der Nacht geänderten
Systeme. Immer im **Querformat** testen, außer Punkt 12 sagt etwas anderes.

### Vorbereitung

- [ ] Safari öffnen, alle anderen Tabs schließen.
- [ ] URL `https://gegggo.github.io/samurai-game/` öffnen.
- [ ] Energiesparmodus aus, Akku über 50 % oder Netzteil.
- [ ] Falls vorhanden: Mac mit Safari Web Inspector verbinden und Konsole
      offen lassen.
- [ ] Unten links muss **0.99.49** stehen. Steht eine ältere Version: Seite
      neu laden und 10 Sekunden warten.

**Bestanden:** Version 0.99.49, kein weißer Bildschirm, keine roten
Konsolenfehler.

### 1. Start und Fortsetzen

- [ ] Titelbild erscheint, „Fortsetzen“ ist antippbar.
- [ ] „Neues Spiel“ antippen, Warnung bestätigen.
- [ ] Nach dem Laden steht die Spielfigur im Startdorf, Joystick und Menü sind
      sichtbar.

**Bestanden:** Spiel beginnt, Figur bewegt sich mit dem Joystick, kein
Hängenbleiben.

### 2. Speichern und Laden

- [ ] 30 Sekunden spielen, ein paar Schritte laufen, Menü öffnen und schließen.
- [ ] Safari neu laden (Seite nach unten ziehen).
- [ ] „Fortsetzen“ antippen.
- [ ] Prüfen: gleiche Position, gleiches Inventar, gleiche Quests.

**Bestanden:** Kein Fortschritt verloren, keine doppelte Figur, keine
doppelten Gegenstände.

- [ ] Menü → Einstellungen → Spielstand → „Spielstand exportieren“.
- [ ] Datei in „Dateien“ sichern.
- [ ] „Spielstand importieren“ und die Datei wählen.
- [ ] Warnung bestätigen und Fortschritt prüfen.

**Bestanden:** Export und Import funktionieren, der Stand bleibt erhalten.

### 3. Grafikstile und Moduswechsel

- [ ] Menü → Einstellungen → Grafikstil → **Lite**. Ladebildschirm abwarten.
- [ ] Position, Inventar und Queststand notieren.
- [ ] Zurück zu **16-Bit-Pixel-Art** wechseln.
- [ ] Dann **3D (Beta)** wählen.
- [ ] Prüfen: gleiche Position, gleiches Inventar, gleiche Quests.
- [ ] 3D → Pixel → 3D wechseln.

**Bestanden:** Kein Fortschritt zurückgesetzt, keine doppelten NPCs, Rigs
bleiben nach der Rückkehr sichtbar, kein schwarzer Bildschirm.

**Fehlerbild:** Figur verschwindet nach der Rückkehr, Inventar leer, oder
Ladebildschirm bleibt hängen.

### 4. Touch-Steuerung

- [ ] Joystick unten links: Figur läuft in alle Richtungen.
- [ ] Rechte Bildschirmhälfte: Kamera dreht sich.
- [ ] Sprungknopf: Figur springt, landet auf dem Boden.
- [ ] Angriffsknopf: Waffe schwingt, Treffer wird angezeigt.
- [ ] Menüknopf oben: Menü öffnet und schließt ohne Hänger.
- [ ] Alle Knöpfe mindestens 44 px groß und nicht unter der Home-Leiste.

**Bestanden:** Keine toten Zonen, keine versehentlichen Menüöffnungen beim
Kameradrehen.

### 5. NPC, Dialog und Quest

- [ ] Im Startdorf einen NPC mit Markierung antippen.
- [ ] Dialog öffnet, Text ist lesbar, Porträt sichtbar.
- [ ] Quest annehmen.
- [ ] Menü → Quests: Quest steht mit Ziel und Fortschritt da.
- [ ] Ziel erfüllen (sammeln oder Gegner besiegen).
- [ ] Zum Questgeber zurück, Quest abschließen.
- [ ] Belohnung notieren (Münzen, Gegenstand, XP).
- [ ] Noch einmal mit dem NPC sprechen.

**Bestanden:** Quest wechselt auf „bereit“ und dann auf „erledigt“, Belohnung
genau einmal, kein zweiter Abschluss möglich.

### 6. Händler, Kaufen und Verkaufen

- [ ] Allgemeinen Händler öffnen.
- [ ] Einen Gegenstand kaufen: Münzen sinken, Gegenstand im Inventar.
- [ ] Denselben Gegenstand noch einmal kaufen, falls er einmalig ist:
      Kauf muss verweigert werden.
- [ ] Einen Gegenstand verkaufen: Münzen steigen, Gegenstand verschwindet.
- [ ] Zeilen haben Icons und brechen auf dem schmalen Display sauber um.

**Bestanden:** Preise stimmen, kein Doppelkauf, kein Geldverlust ohne Ware.

### 7. Handwerk an der richtigen Station

- [ ] Schmiede öffnen, Craft-Tab prüfen.
- [ ] Rezept für eine Klinge herstellen: Materialien und Münzen werden
      abgezogen, Gegenstand landet im Inventar.
- [ ] Beim Kräuterkundigen ein Kräuter-Rezept herstellen.
- [ ] Beim allgemeinen Händler prüfen: Yamabushi-Robe oder -Wickel ist
      herstellbar (Kräuterkundigen-Rezepte).
- [ ] Ein Rezept an der falschen Station versuchen: muss verweigert werden.

**Bestanden:** Nur passende Rezepte, korrekter Abzug, kein verschwundener
Gegenstand. Bei Fehlschlag müssen Münzen und Material zurückkommen.

### 8. Ausrüstung und Set-Bonus

- [ ] Inventar → Ausrüstung: Waffe und Rüstung anlegen.
- [ ] Zwei Teile eines Sets tragen: Set-Bonus erscheint.
- [ ] Vier Teile tragen: stärkerer Bonus erscheint.
- [ ] Werte im Character-Tab vergleichen.

**Bestanden:** Bonus ändert sich sichtbar bei 2 und 4 Teilen, Werte bleiben
nach Speichern/Laden erhalten.

### 9. Fähigkeit freischalten und benutzen

- [ ] Skilltree öffnen, einen aktiven Knoten lernen.
- [ ] Skill einem der zwei Auto-Slots zuweisen.
- [ ] In einen Kampf gehen und den Skill auslösen.
- [ ] Speichern, neu laden, Skilltree erneut öffnen.

**Bestanden:** Skill bleibt gelernt und zugewiesen, Wirkung im Kampf sichtbar,
keine doppelte Kostenbuchung.

### 10. Kampf, Tod und Respawn

- [ ] Einen Gegner angreifen: Treffer, Gegentreffer, Parade und Ausweichen
      testen.
- [ ] Gegnerphase auslösen (unter 66 % / 33 % Leben): Meldung erscheint.
- [ ] Absichtlich sterben.
- [ ] „Respawn“ antippen.

**Bestanden:** Todesschleier, Respawn mit vollen HP, verlorene Münzen werden
abgezogen, kein doppelter Tod, keine hängende Kamera.

### 11. Bosshalle und 3D-Kamera

- [ ] Eine Bosshalle im 3D-Modus suchen (großes Tempel- oder Klostergebäude).
- [ ] Tür von außen sehen, hineingehen.
- [ ] Innenraum: Boss sichtbar, Kamera nicht in der Wand.
- [ ] Mit `V` oder Einstellungen → „Kamera (3D)“ zwischen dritter und erster
      Person wechseln.
- [ ] Halle verlassen.

**Bestanden:** Halle sichtbar, Tür begehbar, Kamera zieht sich aus Wänden
zurück, Bodenhöhe stimmt, keine schwebende Figur.

### 12. Dungeon komplett

- [ ] Zum Dungeon-Eingang beim Startdorf gehen.
- [ ] „Dungeon-Eingang“ antippen, Liste öffnen.
- [ ] Einen Dungeon **betreten**.
- [ ] Kampfraum: „Kämpfen“ bis Raum frei.
- [ ] Rätselraum: Platten, Spiegel, Schalter oder Blöcke nach Anzeige lösen; Timer und Fehlversuch beobachten.
- [ ] Geheimraum: „Durchsuchen“.
- [ ] Belohnungsraum: „Öffnen“, Belohnung notieren.
- [ ] Bossraum: **„Boss herausfordern“** antippen und den Boss im echten Kampf mit Angriff, Block und Ausweichen besiegen; Angriffe, HP-Balken und Phasen beobachten.
- [ ] Nach dem Sieg kehrt das Panel zurück; letzten Raum mit „Dungeon abschliessen“ beenden.
- [ ] Boss- und Abschlussbelohnung notieren.
- [ ] Denselben Dungeon über „Nochmal (ohne Belohnung)“ erneut starten und sofort beenden.
- [ ] Prüfen: keine zweite Boss- oder Abschlussbelohnung.
- [ ] Seite neu laden und Dungeon-Liste öffnen: „geschafft“ bleibt.
- [ ] Einen laufenden Dungeon über **„Dungeon verlassen“** verlassen: Panel/UI weg, Spieler frei am Tor, keine Wand/Wasser; Liste bietet „Fortsetzen“.
- [ ] **„Abbrechen“** zweimal antippen: nur der Lauf verschwindet, Dungeon nicht als geschafft markiert.

**Bestanden:** Timer läuft, Rätsel reagieren, Türen öffnen erst nach Erfolg,
Bosskampf läuft in der echten Arena (kein Panel-Sieg), Belohnungen genau einmal,
Replay ohne zweite Belohnung, Verlassen behält den Fortschritt,
Abbrechen löscht nur den Lauf.

**Fehlerbild (alt, behoben in 0.99.50):** Panel öffnet über dem Titel, Belohnung
kommt doppelt, Timer steht still, Zeiträtsel springt sofort zurück, Boss stirbt
durch Panel-Klicks, Verlassen löscht den Fortschritt.

### 13. Speichern mitten im Dungeon

- [ ] Dungeon betreten, ersten Raum schaffen.
- [ ] Seite neu laden.
- [ ] „Fortsetzen“ antippen.
- [ ] Im Bosskampf absichtlich sterben, „Respawn“ antippen, Liste öffnen und „Fortsetzen“.

**Bestanden:** Dungeon-Panel öffnet sich mit demselben Raum und Fortschritt,
keine doppelte Belohnung; nach Tod im Bosskampf ist der Boss offen mit vollen HP,
alte Räume und Rätsel bleiben geschafft, kein doppelter Boss-Spawn.

### 14. Bildschirmrotation und Safe Areas

- [ ] Gerät ins Hochformat drehen.
- [ ] Menü, Dialog und Dungeon-Panel prüfen.
- [ ] Zurück ins Querformat drehen.

**Bestanden:** Keine abgeschnittenen Knöpfe, keine Inhalte unter Notch oder
Home-Leiste, Layout bleibt bedienbar. Kein Fortschrittsverlust.

### 15. Dauerlauf und Speicher

- [ ] 10 Minuten spielen: laufen, kämpfen, Menü 20× öffnen/schließen.
- [ ] 5× zwischen 2D und 3D wechseln.
- [ ] Mehrere Dungeons betreten und verlassen.
- [ ] Safari Web Inspector: Speicher über die Zeit beobachten.
- [ ] Danach Seite neu laden und Fortschritt prüfen.

**Bestanden:** Keine Ruckel-Spirale, kein Absturz, kein immer weiter
wachsender Speicher, Fortschritt erhalten.

### 16. Home-Bildschirm und offline

- [ ] Teilen → „Zum Home-Bildschirm“ → öffnen.
- [ ] Einmal vollständig laden.
- [ ] Flugmodus einschalten, App neu öffnen.

**Bestanden:** App startet aus dem Cache, Spielstand bleibt, keine weiße
Fläche. Wenn offline nicht startet: notieren, ob der Service Worker installiert
ist.

### 17. Dungeon-Finalisierung 0.99.52 – kurze iPhone-14-Pro-Testliste (historisch; aktuelle Liste für 0.99.59: `docs/IPHONE_TEST_CHECKLIST.md`)

Safari, Querformat (852×393). Automatisiert geprüft wurde nur Headless-Chromium,
kein echtes iPhone.

- [ ] Version 0.99.52 unten links; Dungeontor-Hinweis antippen: Liste mit 4 Dungeons, Knöpfe frei von Notch/Home-Leiste.
- [ ] Sunken Shrine: Platten falsch/richtig lösen; Bandit Warren: Timer sinkt sichtbar, Schalter und Blockrätsel lösen.
- [ ] Bossraum: „Boss herausfordern“ → echter Kampf; Boss greift an, verliert HP, Phasen wechseln sichtbar (schnellere/stärkere Muster).
- [ ] Sieg: Belohnung erscheint, Panel kehrt zurück, „Dungeon abschliessen“ zahlt genau einmal.
- [ ] „Nochmal (ohne Belohnung)“, neu laden: keine Doppelbelohnung, Liste zeigt „geschafft“.
- [ ] „Dungeon verlassen“ mitten im Lauf: keine Dungeon-UI, Spieler steht frei am Tor; neu laden, „Fortsetzen“ setzt mit geschafften Räumen fort.
- [ ] Tod im Bosskampf: „Respawn“, „Fortsetzen“ → Boss offen mit vollen HP; Sieg zahlt Bossbelohnung nur einmal.
- [ ] „Abbrechen“ zweimal: Lauf weg, Dungeon nicht geschafft.
- [ ] 3D: Cave Oni mit Rig-Animationen (Walk/Attack/Hit/Death), Bodenkontakt, Lock-on und freie Kamera; im Kampf 3D→2D→3D: Boss-HP/Phase unverändert.
- [ ] Gerät im offenen Panel drehen: nichts abgeschnitten, Dialoge schließen, nach Verlassen UI weg.
- [ ] Notieren: iPhone-Modell, iOS/Safari-Version, Datum, Fehler mit Screenshot/Konsole.

## 6. Was ich nicht prüfen konnte

- echtes iPhone 14 Pro, Safari, Touch, Notch und Home-Leiste
- echte GPU-FPS, Thermal-Drosselung, Akkuverbrauch
- Safari-Speicherverbrauch und Speicherlecks über 10 Minuten
- Verhalten bei Bildschirmrotation auf echter Hardware
- Live-GitHub-Pages nach dem Merge
- Klang und Musik auf dem Gerät
- volle CI für alle fünf PRs (Stand beim Schreiben: offen)

## 7. Ergebnis bitte notieren

- iPhone-Modell, iOS-Version, Safari-Version
- Datum, Uhrzeit, Version unten links
- FPS-Gefühl: ruhig / ruckelig / unspielbar
- Alle fehlgeschlagenen Punkte mit Screenshot
- Konsole: vollständige Fehlermeldung
- Speicherverbrauch nach 1, 5 und 10 Minuten (falls Inspector vorhanden)
