# iPhone-14-Pro-Testliste – Endstand 0.99.59 (`main`)

Stand: 15.12.2026. Ziel: manueller Test auf einem echten iPhone 14 Pro
(Safari, iOS). Alle automatisierten Tests liefen in Chromium headless
(852×393) auf einem Linux-Rechner. Ein echtes iPhone oder Safari wurde
**nicht** getestet. Diese Liste ist deshalb die offene Geräteprüfung.

## Vorbereitung

- [ ] `https://gegggo.github.io/samurai-game/` auf dem iPhone 14 Pro in
      Safari öffnen; im Querformat testen (852×393 CSS-Pixel, Dynamic Island
      links/rechts beachten).
- [ ] Prüfen, dass die Live-Seite Version 0.99.59 ausliefert (Cache leeren
      bzw. Safari-Webspeicher zurücksetzen oder privates Fenster nutzen).
- [ ] Konsole/Web Inspector falls verfügbar öffnen; rote JS-Fehler notieren.
- [ ] Alten Spielstand vorher exportieren/sichern, damit ein Import getestet
      werden kann. Bildschirmsperre aus, Helligkeit mittel, Ton an.

## Start und Ladebildschirm

- [ ] Start im Pixel-Stil: Ladebildschirm erscheint, endet nach etwa
      4,5 Sekunden, Dorf und HUD sind sichtbar.
- [ ] Kein schwarzer Balken, keine abgeschnittenen Bedienelemente neben
      Dynamic Island oder Home-Indikator.
- [ ] Drehen auf Hochformat und zurück: Layout und HUD bleiben benutzbar.

## Grafikwechsel (Lite / Pixel / 3D)

- [ ] Einstellungen öffnen: alle drei Stil-Knöpfe vorhanden und bedienbar.
- [ ] Lite wählen: Ladebildschirm min. 4,5 s; alle drei Knöpfe bleiben
      gesperrt, bis der Ladebildschirm verschwindet.
- [ ] Während des Ladens zweiten Stiltipp versuchen: kein zweiter Wechsel,
      keine Doppelbelastung, Knöpfe bleiben gesperrt.
- [ ] Nach Lite: Welt in Lite, keine 3D-Renderer-Fehler in der Konsole.
- [ ] Pixel wählen: Rückweg klappt, gleiche Sperre, danach Pixel-Welt.
- [ ] 3D wählen: Ladebildschirm, danach 3D-Welt mit einer Spielfigur und
      genau einer sichtbaren 3D-Ansicht; zurück zu Pixel: 3D wird sauber
      freigegeben, keine stehengebliebenen Canvas-Fehler.
- [ ] Mehrfach zwischen Lite, Pixel und 3D wechseln (mind. 3 Runden);
      keine hängenden Ladebildschirme, keine doppelten Touch-Listener.
- [ ] 3D-Fehlerfall testen (z. B. WebGL blockieren oder Netzwerk trennen):
      Rückfall auf Pixel, Meldung sichtbar, Stil-Knöpfe werden wieder frei.
- [ ] Bekannter Darstellungsrest: Im geöffneten 3D-Einstellungsmenü kann die
      FPS-Box Text überlagern. Notieren, ob es auf dem iPhone 14 Pro auch
      auftritt; es blockiert die Bedienung nicht.

## Welt, Gebäude und Innenräume

- [ ] Hinode und Umgebung: Gebäude, Türen, Möbel und Spieler wirken im
      Größenverhältnis stimmig; Dächer und Eingänge sind lesbar.
- [ ] Mindestens drei Gebäude betreten und verlassen; NPC im Innenraum
      ansprechen; keine Figur und kein Möbelstück steckt in einer Wand oder
      steht außerhalb des Raums.
- [ ] Pagode betreten: 360-Grad-Wendeltreppe bis zur oberen Plattform
      begehen, an der Wand und am Geländer Gegenkollision prüfen; wieder
      heruntergehen, kein Durchfallen durch Decken.
- [ ] Dungeon-Eingang 24 Kacheln nördlich von Hinode (verfallenes
      Heiligtum): Torii, Steinbogen, Laternen, Ruinen und Kartenmarker
      sichtbar; Held kann den Bogen betreten, Pfeiler blockieren.
- [ ] Öffnen der Dungeon-Liste über den Eingang funktioniert; Knopf
      „In der Welt erkunden“ startet den Dungeon.

## Begehbarer Dungeon

- [ ] Vier Dungeons prüfen (Sunken Shrine, Bandit Warren, Oni Depths,
      Frost Vault), mindestens zwei vollständig:
      - [ ] Räume sind wirklich miteinander verbunden; Türen sichtbar,
            Hauptweg und Nebenraum erreichbar.
      - [ ] Regionale Gestaltung unterscheidet sich (Boden, Wände, Deko,
            Aufgaben).
      - [ ] Rätsel in der Welt bedienen: Platten, Schalter, Spiegel oder
            Blöcke (je nach Dungeon); Lösung öffnet den Weg.
      - [ ] Gegner stehen im Raum, bewegen sich und lassen sich mit echten
            Angriffen besiegen.
      - [ ] Schlüssel im Nebenraum holen; Boss-Tür bleibt bis dahin zu.
      - [ ] Bossraum: echter Arenakampf mit Vorwarnungen, HP/Phasen, kein
            Klick-Panel-Sieg; Boss genau einmal, keine Doppelspawns.
      - [ ] Boss wird besiegt; Abschlussbelohnung genau einmal; Beute liegt
            sichtbar im Bossraum.
      - [ ] Dungeon verlassen: Spieler landet sicher am Tor, Liste zeigt
            „Fortsetzen“; Fortschritt (Räume, Rätsel, Schlüssel, Beute)
            bleibt erhalten.
      - [ ] „Abbrechen“ ist zweistufig und löscht nur den Lauf.
      - [ ] Tod im Bossraum: Todbildschirm, Respawn; Boss bleibt offen mit
            vollen HP, kein Belohnungsverlust; „Fortsetzen“ führt in den
            Bossraum und spawnt den Boss genau einmal.
- [ ] Fünfter Dungeon (Cloudsteppe) ist noch nicht umgesetzt; kein Fehler,
      nur bekannte Lücke.

## Loot und Inventar

- [ ] Normale Belohnungen (XP, Münzen, Materialien) landen automatisch und
      genau einmal im Inventar.
- [ ] Waffen/Rüstung erscheinen als sichtbare Bodenbeute (Lichtstrahl,
      Name, ggf. `BOSS LOOT`); Aufheben über den Interaktionsknopf.
- [ ] Inventar fast füllen, dann Waffe aufheben: Bei vollem Inventar bleibt
      die Beute liegen und kann später aufgehoben werden.
- [ ] Aufgehobene Beute nach Neuladen nicht doppelt vorhanden; einzigartige
      Waffen nur einmal.
- [ ] Sieg zeigt nur eine kurze Meldung, keine lange Belohnungsliste.
- [ ] Bekannter Rest: 3D-Beute ist ein Overlay-Marker, kein eigenes
      3D-Modell. Sichtbarkeit notieren.

## Kampf-HUD und Steuerung

- [ ] Arena-/Duellkampf: Spielerpanel mit HP/KI und Zahlen, Schadensrest,
      Trefferblitz, Bossbalken mit Phasenmarken, kritischer Zustand.
- [ ] Schmaler Bildschirm im Querformat: Bossbalken rutscht unter das
      Spielerpanel und bleibt lesbar.
- [ ] Weltkampf: HP/Ausdauer mit Zahlen, Angriff/Blocken/Ausweichen per
      Touch erreichbar; FPS-Box verdeckt im Kampf keine Kampfknöpfe.
- [ ] Touch-Steuerung allgemein: Bewegung, Sprung, Klettern, Angriff,
      Interaktion; keine hängenden Eingaben nach Menü-/Kampfwechsel.
- [ ] Stamina wird im Weltkampf verbraucht und regeneriert korrekt.

## Speichern und Laden

- [ ] Neuen Spielstand anlegen, Fortschritt ändern, Seite neu laden:
      Position, Inventar, Ausrüstung, Quests und Grafikstil bleiben.
- [ ] Alten Spielstand (ohne `loot`/`dungeonWorld`/neue Felder) importieren
      oder laden: lädt ohne Fehler, Werte werden sinnvoll ergänzt.
- [ ] Mitten im Dungeon speichern/neu laden: Dungeonfortschritt, Bosszustand,
      Bodenbeute und Timer/offene Räume bleiben erhalten.
- [ ] Nach Grafikwechsel (Lite → Pixel → 3D → Pixel) speichern/neu laden:
      kein Datenverlust, keine doppelten Gegenstände.
- [ ] Export/Import auf dem iPhone: Datei kommt zurück, Spielstand lädt,
      keine roten Fehlermeldungen.

## Abschluss und Dauerlauf

- [ ] Mindestens 10 Minuten spielen, mehrfach Dungeon betreten/verlassen
      und Stil wechseln; kein Speicherleck-Absturz, keine hängende Schleife.
- [ ] Querformat nach Screenshot/Tabwechsel prüfen: kein schwarzer Balken.
- [ ] Offline/Home-Bildschirm (PWA) prüfen, falls installiert: Start und
      Laden verhalten sich wie im Browser.

## Ergebnis notieren

- [ ] Geraet: iPhone 14 Pro, iOS-Version, Safari-Version.
- [ ] Getesteter Commit/Version: `main` @ 0.99.59 (Merge-Commit PR #88 im
      GitHub-Verlauf).
- [ ] Uhrzeit, Testpunkt-Nummer, Fehlerbeschreibung, Bildschirmfoto.
- [ ] Keine Rohdaten oder Zugangsdaten in den Chat; nur die Zusammenfassung
      der Fehler und offenen Punkte.
