# iPhone-Testliste (Stand 0.99.59)

Kurze Liste fuer einen echten iPhone-/Safari-Test. Die Punkte sind in dieser
Umgebung nicht auf einem iPhone geprueft worden.

## Vorbereitung
- [ ] Aktuellen PR-Stand auf dem Testgeraet oeffnen (nicht `main`).
- [ ] Safari-Webspeicher leer oder alten Spielstand sichern.
- [ ] Bildschirmsperre aus, Geraet im Querformat.

## Start und Darstellung
- [ ] Start im Pixel-Stil, Ladebildschirm endet, Dorf und HUD sichtbar.
- [ ] Lite in Einstellungen waehlen: Ladebildschirm, danach Lite-Welt.
- [ ] 3D waehlen: Ladebildschirm, danach 3D-Welt; zurueck zu Pixel.
- [ ] Waehrend eines Wechsels sind alle drei Stil-Knoepfe gesperrt.
- [ ] Doppeltipp auf einen Stil-Knopf startet keinen zweiten Wechsel.
- [ ] 3D auf einem Geraet ohne WebGL/bei Netzfehler: Rueckfall auf Pixel,
      Meldung sichtbar, Knoepfe wieder frei.

## Welt und Innenraeume
- [ ] Gebaeude, Tueren und Moebel wirken im Verhaeltnis zum Spieler stimmig.
- [ ] Wohnhaus betreten/verlassen, NPC im Raum ansprechen.
- [ ] Pagoden-Wendeltreppe bis oben begehen; Kollision an der Wand pruefen.
- [ ] Dungeon-Tor noerdlich von Hinode: Hinweis, Liste, „In der Welt erkunden“.

## Begehbarer Dungeon
- [ ] Sunken Shrine betreten, Raum 1, Tueren, Plattenraetsel.
- [ ] Schluessel im Geheimraum holen, Boss-Tuer oeffnen.
- [ ] Boss mit echten Angriffen besiegen; Beute liegt sichtbar im Raum.
- [ ] Beute per Knopf aufheben; Inventar voll: Beute bleibt liegen.
- [ ] Dungeon verlassen, neu laden: Fortschritt und Beute erhalten.
- [ ] Death/Resume im Bossraum: Boss bleibt offen, Lauf setzbar fort.

## Kampf-HUD und Loot
- [ ] Arena: HP/KI-Zahlen, Bossbalken, Phasenmarken, kritischer Zustand.
- [ ] Weltkampf: HP/Ausdauer lesbar, Knoepfe nicht von der FPS-Box verdeckt.
- [ ] Sieg: kurze Meldung, keine lange Belohnungsliste.
- [ ] Weltboss: Waffe liegt am Boden, `BOSS LOOT`, genau einmal aufhebbar.
- [ ] Waffe/Ruestung nach Neuladen nicht doppelt vorhanden.

## Speichern und Randfaelle
- [ ] Spielstand exportieren/importieren, alter Stand ohne `loot` laedt.
- [ ] Querformat nach Screenshot/Tabwechsel: kein schwarzer Balken.
- [ ] Keine roten Fehlermeldungen oder haengenden Ladebildschirme.

## Ergebnis notieren
- Geraet, iOS-Version, Safari-Version, PR/Commit, Uhrzeit.
- Fehler mit Bildschirmfoto und kurzer Beschreibung; keine Rohdaten in den Chat.
