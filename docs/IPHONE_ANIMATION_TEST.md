# Manueller iPhone-Test — Animations-Pilot

Status: **nicht getestet.** Es war kein iPhone verfügbar. Diese Liste ist der
Testplan; sie enthält keine simulierten Ergebnisse.

## Vorbereitung

- URL: https://gegggo.github.io/samurai-game/ (Pages zeigt seit 0.99.40 auf `main`; der Branch `feat/animation-pilot` war nur die alte Testquelle).
- Neues Spiel starten, dann 3D-Modus wählen.
- Safari-Web-Inspektor auf dem Mac anschließen, falls möglich.
- Konsole auf Fehler beobachten.
- Vor dem Test: voller Akku oder Netzteil, nicht im Energiesparmodus.

## 1. Start und WebGL

- [ ] Seite lädt ohne weiße Fläche.
- [ ] 3D-Modus startet; Version 0.99.20 unten links.
- [ ] Kein „WebGL nicht verfügbar“-Fallback.
- [ ] Konsole: keine Fehler, kein Kontextverlust.

## 2. Spieler

- [ ] Stillstand: Idle, Füße auf dem Boden.
- [ ] Laufen: Walk; kein starkes Fußrutschen sichtbar.
- [ ] Sprint: Run; Beine und Arme schwingen, kein Zittern.
- [ ] Sprung: Idle (bekannt, kein Sprung-Clip), keine verrenkte Pose.
- [ ] Klettern an einer steilen Wand: Idle, Figur bleibt am Hang.
- [ ] Angriff: Attack, Waffe schwingt, danach zurück zu Idle/Walk.
- [ ] Treffer: Hit, danach zurück.
- [ ] Tod: Figur fällt, „Defeated“, nach ca. 1,5 s Respawn mit vollen HP.
- [ ] Kein Hängenbleiben in Death, keine Kamera unter dem Boden.

## 3. NPCs und Gegner

- [ ] Mehrere Dorf-NPCs sichtbar; Idle ruhig.
- [ ] Gegner in Sichtweite: Idle, Hit, Tod fällt um und bleibt kurz liegen.
- [ ] Leiche verschwindet nach ca. 1,4 s.
- [ ] Mindestens 6 Figuren gleichzeitig im Bild, keine falschen Skelette
      (eine Figur darf nicht die Pose einer anderen kopieren).

## 4. Wechsel und Dauer

- [ ] 2D → 3D: Figuren laden, kein schwarzer Bildschirm.
- [ ] 3D → 2D → 3D: Rigs wieder sichtbar, keine doppelten Figuren.
- [ ] Safari neu laden: Spielstand bleibt, 3D startet erneut.
- [ ] 10 Minuten spielen, mehrere Kämpfe: keine Ruckel-Spirale, kein Absturz.
- [ ] Danach 2D/3D wechseln: weiterhin flüssig.

## 5. Speicher und Performance

- [ ] Web-Inspector: Speicher wächst über 10 Minuten nicht dauerhaft.
- [ ] Nach 20 Gegner-Toden keine steigende Texture-Zahl (Bone-Texturen).
- [ ] Kein Thermal-Drosseln in den ersten 5 Minuten.
- [ ] Notiere: iPhone-Modell, iOS-Version, gefühlte FPS, Akku-Prozent.

## 6. Ergebnis melden

Bitte notieren:

- iPhone-Modell und iOS-Version
- Datum und URL
- FPS-Gefühl (ruhig / ruckelig / unspielbar)
- Alle fehlgeschlagenen Punkte mit Screenshot
- Konsole: ganze Fehlermeldung

Diese Werte gehören in `3d/VALIDATION_2_1.md`; sie ersetzen keine automatischen
Tests, ergänzen sie aber um echte Gerätedaten.
