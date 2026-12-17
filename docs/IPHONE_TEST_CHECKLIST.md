# iPhone-14-Pro-Testliste – Version 0.99.64

Stand: 17.12.2026. Zielgerät: **iPhone 14 Pro mit Safari und iOS 18.6.2**.
Diese Liste ist die Anleitung für den echten Gerätetest. Automatisierte Tests
(Node/Python) und Chromium-Tests ersetzen diesen Test **nicht**.

## Testadresse und Trennung von der Produktion

- **Testversion 0.99.64 (diese URL verwenden):**
  https://samurai-wanderer-preview-0-99-64-niotn8-preview.freebuff.site/
- **Produktionsseite (nicht überschrieben, bleibt auf 0.99.59):**
  https://gegggo.github.io/samurai-game/
- Die Preview läuft unter einer eigenen Domain (`*.freebuff.site`). Sie hat
  einen eigenen Service Worker, Cache und `localStorage` und kann die
  Produktionsseite nicht beeinflussen. Umgekehrt gilt dasselbe.
- Die Preview ist öffentlich erreichbar (kein Login). Sie enthält nur
  Spieldateien, keine Tests, keine Doku und keine Git-Daten.
- Auf der Preview muss unten links `v0.99.64` sichtbar sein. Nicht mit der
  Produktionsseite verwechseln: Dort steht noch `v0.99.59`.

## Vorbereitung

- [ ] iPhone 14 Pro (iOS 18.6.2) im WLAN verbinden; Safari öffnen.
- [ ] Zum sauberen Start **privates Tab** öffnen oder unter
      Einstellungen → Safari → Erweitert → Websitedaten alle Daten für
      `*.freebuff.site` löschen. Das verhindert alte Cache-Dienstarbeiter.
- [ ] Testadresse öffnen und quer halten (Hochformat nur für den Drehtest).
      Dynamic Island und Home-Indikator beachten.
- [ ] Prüfen: Unten links steht `v0.99.64`; keine rote Fehlermeldung.
- [ ] Alten Spielstand vorher über „Backup“ exportieren/sichern, falls
      Import getestet werden soll. Bildschirmsperre aus, Helligkeit mittel,
      Ton an.
- [ ] Optional: Web Inspector (Mac) öffnen und rote JS-Fehler mitnotieren.

## 1. Start und Grafik

- [ ] Spiel lädt vollständig: Boot-Anzeige läuft bis 100 %, danach erscheint
      der Startbildschirm (New game, Load save, Backup, Sprache) ohne
      schwarzen Balken oder abgeschnittene Knöpfe.
- [ ] Hauptmenü funktioniert: „New game“ startet; „Deutsch/English“ wechselt;
      „Backup“ öffnet; Menü und Untermenüs lassen sich mit Touch bedienen.
- [ ] Pixel-Modus startet: Ladeanzeige min. 4,5 s sichtbar, danach
      Pixel-Welt mit Dorf, HUD und Spielfigur; unten links `v0.99.64`.
- [ ] Lite-Modus startet: Einstellungen → Grafikstil → „Lite – current
      style“; Ladeanzeige bis zum Abschluss sichtbar, danach Lite-Welt.
- [ ] Wechsel Lite → Pixel und Pixel → Lite funktioniert in beide
      Richtungen, jeweils mit Ladeanzeige und ohne hängenden Bildschirm.
- [ ] Während der Ladeanzeige ein zweites Mal auf einen Stil-Knopf tippen:
      kein zweiter Wechsel, keine doppelte Last, alle drei Stil-Knöpfe
      bleiben bis zum Ende gesperrt.
- [ ] 3D (Beta) startet und endet in der 3D-Welt (ein Canvas, Figur,
      Welt); Rückwechsel zu Pixel/Lite gibt 3D sauber frei, keine
      stehengebliebenen Canvas- oder WebGL-Fehler.
- [ ] Mehrfach zwischen Lite, Pixel und 3D wechseln (mind. 3 Runden):
      keine doppelten Touch-Listener, keine hängenden Ladebildschirme.
- [ ] 3D-Fehlerfall (z. B. WebGL blockieren oder Netz trennen): Rückfall
      auf Pixel, Meldung sichtbar, Stil-Knöpfe wieder frei.
- [ ] Hochformat/Querformat drehen und zurück: Layout bleibt benutzbar,
      nichts liegt unter Dynamic Island oder Home-Indikator.

## 2. Steuerung und Kamera

- [ ] Joystick links reagiert präzise; leichte Berührungen und Loslassen
      werden korrekt erkannt, kein Hängenbleiben oder Weitergleiten.
- [ ] Spieler bewegt sich in alle Richtungen: vorwärts, rückwärts, links,
      rechts und diagonal; Rückwärtsbewegung funktioniert und dreht die
      Figur passend.
- [ ] Kamera folgt dem Spieler korrekt, ohne starkes Ruckeln oder
      Durchdringen von Wänden; in 3D Dritte Person und Erste Person (`V` bzw.
      Einstellungen) prüfen.
- [ ] Minimap dreht sich mit der Blickrichtung (nach Norden, Osten, Süden,
      Westen laufen): weiche Drehung, Spielerpfeil bleibt mittig und zeigt
      nach oben.
- [ ] Kompass/Himmelsrichtungen am Kartenrand zeigen N/O/S/W (bzw. N/E/S/W)
      korrekt an und drehen mit; die Richtung oben ist gold markiert.
- [ ] Koordinaten unter der Minimap sind lesbar (weiße Schrift mit
      Schatten, kein dunkler Kasten, kein Rahmen) und werden nicht von der
      Karte verdeckt, auch im Weltkampf nicht.
- [ ] Debug-Box oben rechts startet eingeklappt (eine Zeile mit Pfeil und
      `JSON`), lässt sich aufklappen und wieder einklappen; `JSON` lädt
      weiter die Datei.
- [ ] Lite und Pixel getrennt prüfen: Joystick, Kamera, Minimap, Kompass,
      Koordinaten und Debug-Box sehen in beiden Stilen gleich aus.
- [ ] Touch-Steuerung allgemein: Sprung, automatisches Klettern am
      Steilhang, Angriff, Blocken, Ausweichen und Interaktion reagieren;
      keine hängenden Eingaben nach Menü- oder Kampfwechsel.

## 3. Welt und Gebäude

- [ ] Gebäude haben einen passenden Maßstab zu Spieler, Türen und Wegen;
      Dächer und Eingänge sind lesbar, nichts wirkt zu groß oder zu klein.
- [ ] Häuser und Innenräume sind korrekt ausgerichtet: mindestens drei
      Gebäude betreten und verlassen; Wände, Türen und Möbel passen zur
      sichtbaren Außenfläche.
- [ ] Möbel und Gegenstände ragen nicht aus Gebäuden oder durch Wände;
      NPC und Spieler passen in jeden Raum.
- [ ] Kollisionen funktionieren: Wände, Möbel, Felsen und Bäume blockieren
      sinnvoll; keine unsichtbaren Kollisionswände auf freiem Weg.
- [ ] Treppen und Türme sind begehbar: Pagode betreten, 360-Grad-
      Wendeltreppe bis zur oberen Plattform gehen (Geländer und Wand
      blockieren), wieder heruntergehen, nicht durchfallen.
- [ ] Bäume und Felsen besitzen funktionierende Sprungflächen: auf einen
      Baumast und einen niedrigen Fels springen, stehen bleiben; seitlich
      weggehen lässt die Figur fallen; am Boden blockiert der Stamm weiter;
      unter dem Ast gilt die Geländehöhe.
- [ ] Dungeon-Eingang 24 Kacheln nördlich von Hinode (verfallenes
      Heiligtum): Torii, Steinbogen, Laternen, Ruinen und Kartenmarker
      sichtbar; Bogen begehbar, Pfeiler blockieren.
- [ ] NPCs stehen an den richtigen Positionen (Dorf, Wege, Läden,
      Innenräume, Straßenhändler am Ereignisort) und laufen nicht in Wasser,
      Wände oder Möbel; in Nähe bleiben Dialog und Reden-Knopf ruhig.
- [ ] Dörfer (Hinode, Bergdorf, Sakura-Stadt, Sunset, Amber) wirken
      natürlich und nicht streng symmetrisch; keine überlappenden Häuser,
      Türen begehbar, keine Möbel draußen.
- [ ] Landmarken und Boss-Hallen wirken von außen nicht zu groß für ihr
      Modell; Innenraum bleibt innerhalb der Außenwand.
- [ ] Hinweis: Echte Hausdrehung ist nicht umgesetzt (Häuser stehen
      achsparallel). Das ist Stand, kein Testfehler.

## 4. Kampf und HUD

- [ ] Gegner greifen korrekt an: Vorwarnung sichtbar, Treffer zählt,
      Ausweichen/Blocken wirkt, Gegner bleiben nicht in Wänden hängen.
- [ ] Bossanimationen funktionieren bei allen fünf Hauptbossen (Bandit
      Chief, Ruin Warden, Iron Peak Monk, Cave Oni, Mist Guardian): Idle,
      Attack, Hit, Phasenwechsel und Death sichtbar, keine T-Pose, kein
      Durchrutschen durch den Boden.
- [ ] Boss-HP wird nur als Balken dargestellt (Name, Phase, Balken); keine
      zusätzliche HP-Zahl unter dem Balken; lange Namen enden mit „…“.
- [ ] Herzen und Ausdauerring werden korrekt angezeigt: Herzreihe wie im
      Welt-HUD (10 Herzen, halbe Herzen möglich), Ausdauerring korrekt,
      kritischer Zustand erkennbar.
- [ ] HUD verdeckt keine wichtigen Spielinhalte: Minimap/Kompass,
      Menüknopf, Kampfknöpfe und Bossbalken überlagern nichts Wichtiges;
      auf schmalem Querformat rutscht der Bossbalken unter das
      Spielerpanel.
- [ ] Weltkampf: HP/Ausdauer mit Zahlen, Angriff/Blocken/Ausweichen per
      Touch erreichbar; FPS-Box verdeckt im Kampf keine Kampfknöpfe;
      Stamina wird verbraucht und regeneriert.
- [ ] Tod und Respawn funktionieren: Todbildschirm erscheint, Respawn führt
      an einen sicheren Ort; kein hängender Zustand.
- [ ] Bekannter Rest: Im geöffneten 3D-Einstellungsmenü kann die FPS-Box
      Text überlagern (Blockierung? notieren). 3D-Beute bleibt ein
      Overlay-Marker, kein eigenes 3D-Modell.

## 5. Dungeons

**Wichtig:** Die Dungeons sind in 0.99.64 weiterhin **2D-Canvas**, keine
3D-Dungeons. Das ist kein Fehler, sondern der aktuelle Stand.

- [ ] Alle fünf Dungeons sind auffindbar und in der Dungeon-Liste sichtbar:
      Sunken Shrine, Bandit Warren, Oni Depths, Frost Vault, Skybound
      Sanctum (Cloudsteppe).
- [ ] Eingänge und Dungeon-Wechsel funktionieren: Dungeon-Liste über den
      Eingang öffnen, „In der Welt erkunden“ startet den Dungeon, Welt-HUD
      und 3D werden währenddessen ausgeblendet; nach Verlassen ist die UI
      vollständig zurück.
- [ ] Räume, Türen, Gegner und Rätsel funktionieren: Räume sind verbunden,
      Hauptweg und Nebenraum erreichbar; Platten, Schalter, Spiegel oder
      Blöcke lassen sich in der Welt bedienen; Lösung öffnet den Weg;
      Schlüssel im Nebenraum holen; Boss-Tür bleibt bis dahin zu.
- [ ] Regionale Gestaltung unterscheidet sich (Boden, Wände, Deko,
      Aufgaben); mindestens zwei Dungeons vollständig spielen, alle fünf
      starten.
- [ ] Bosse lassen sich besiegen: echter Arenakampf mit Vorwarnungen,
      HP/Phasen, kein Panel-Klick-Sieg, Boss erscheint genau einmal, keine
      Doppelspawns; Sieg zeigt nur eine kurze Meldung.
- [ ] Fortschritt bleibt nach erneutem Laden erhalten: Räume, Rätsel,
      Schlüssel, Bosszustand, Bodenbeute und Timer/offene Räume; „Verlassen“
      setzt den Spieler sicher ans Tor und die Liste zeigt „Fortsetzen“;
      „Abbrechen“ ist zweistufig und löscht nur den Lauf.
- [ ] Belohnungen werden korrekt vergeben: Abschlussbelohnung und
      Bossbelohnung genau einmal, auch bei Replay/Neuladen/Tod; Beute liegt
      sichtbar im Bossraum; Waffen/Rüstung werden per Interaktionsknopf
      aufgehoben, bei vollem Inventar bleibt die Beute liegen.
- [ ] Tod im Bossraum: Todbildschirm, Respawn; Boss bleibt mit vollen HP
      offen, keine Belohnung verbraucht; „Fortsetzen“ führt in den
      Bossraum, Boss spawnt genau einmal.
- [ ] Skybound Sanctum: Wolken/Windspiele, Säulen und Feuerbecken sichtbar;
      Platten-, Kampf- und Bossraum spielbar; Boss Mist Guardian erscheint
      mit Rig und Animationen; Ausgang nach dem Sieg offen.

## 6. Spielstand und längere Sitzung

- [ ] Quests werden korrekt freigeschaltet: bei neuem Spielstand noch keine
      fremden Quests in der Liste; Geber ansprechen → Quest erscheint in
      Liste und als Marker; weitere Geber ebenso; alter Spielstand ohne
      `seen` bleibt voll freigeschaltet.
- [ ] Inventar funktioniert: Gegenstände ansehen, ausrüsten, benutzen,
      ablegen; Waffen/Rüstung bleiben beim Aufheben und Ausrüsten erhalten;
      einzigartige Waffen nie doppelt.
- [ ] Gegenstände und Ausrüstung bleiben nach Speichern und Neuladen
      erhalten; Set-Boni, Fähigkeiten und Fortschritt stimmen weiter.
- [ ] Speichern und Laden funktioniert: Position, Inventar, Ausrüstung,
      Quests, Dungeonfortschritt, Bodenbeute und Grafikstil bleiben; „Continue“
      lädt einen konsistenten Zustand; „Load save“ zeigt den Spielstand.
- [ ] Alten Spielstand (ohne `loot`/`dungeonWorld`/neue Felder) laden oder
      importieren: lädt ohne Fehler, Werte werden sinnvoll ergänzt;
      Export → Import auf dem iPhone lädt den Stand ohne rote Fehlermeldung.
- [ ] Nach Grafikwechsel (Lite → Pixel → 3D → Pixel) speichern/neu laden:
      kein Datenverlust, keine doppelten Gegenstände.
- [ ] Keine unerwarteten Safari-Neuladungen während des Spielens (kein
      „This webpage was reloaded“), auch nach Tabwechsel, Sperrbildschirm
      und Zurückkehren nicht.
- [ ] Keine auffälligen Speicher- oder Performanceprobleme während einer
      längeren Sitzung (mind. 10 Minuten): kein Speicherleck-Absturz, keine
      hängende Schleife, flüssige Bewegung; ruhig bleiben bei kurzer
      Aufwärmphase.
- [ ] Offline/Home-Bildschirm (PWA) optional: nach Installation Start und
      Laden wie im Browser; keine falschen Cache-Inhalte aus Produktion.

## 7. Ergebnis notieren

Bitte je Bereich eintragen; Testart immer nennen:

| Bereich | Ergebnis | Fehlerbeschreibung | Priorität |
| --- | --- | --- | --- |
| Start und Grafik | | | |
| Steuerung und Kamera | | | |
| Welt und Gebäude | | | |
| Kampf und HUD | | | |
| Dungeons | | | |
| Speichern und Laden | | | |
| Stabilität | | | |

- Testart: **Automatisiert** (Node/Python), **Chromium headless** (Linux,
  852×393 Software-Rendering) oder **echtes iPhone-Safari** (dieser Test).
  Chromium-Ergebnisse niemals als iPhone-Ergebnis eintragen.
- [ ] Gerät: iPhone 14 Pro, iOS-Version, Safari-Version, Testzeit.
- [ ] Getesteter Stand: Version 0.99.64, Branch
      `fix/09960-09961-minimap-compass-debug`, Preview-URL oben.
- [ ] Uhrzeit, Testpunkt, Fehlerbeschreibung, Bildschirmfoto (falls möglich).
- [ ] Keine Rohdaten oder Zugangsdaten in den Chat; nur Zusammenfassung der
      Fehler und offenen Punkte.

## Trennung: bereits geprüft und noch offen

**Automatisiert / Chromium headless (nicht iPhone):**
- Vollständige lokale Suite 16.12.2026: 80/80 Läufe grün (20 Node-Tests,
  47 einzelne Python-Tests, 10 Teile `regression.py`, 3 Werkzeuge; deckt
  alle 68 Testdateien ab).
- Chromium-Audit 852×393: 29/29 grün (Start, Grafikwechsel mit Ladeanzeige,
  Bewegung/Kamera, Sprung, Auto-Klettern, Haus betreten/verlassen,
  B-Typ-Innenräume, fünf Bosse, fünf Dungeons, Speichern/Neu laden, keine
  JS-Fehler).
- Preview-Smoke-Test 17.12.2026 auf der öffentlichen Preview-URL: Version
  0.99.64, Titelbildschirm, Service Worker aktiv, keine Konsolenfehler,
  zentrale Dateien mit HTTP 200 (siehe
  `docs/PHASE_09964_IPHONE_PREPARATION_REPORT.md`).

**Echtes iPhone 14 Pro / Safari / iOS 18.6.2:** siehe Checkliste oben;
dieser Test ist **noch offen und nicht durchgeführt**. Es gibt dafür kein
Ergebnis.

**Bekannte technische Grenzen (Stand 0.99.64):**
- Echte Hausdrehung nicht umgesetzt (Häuser achsparallel).
- 3D-Dungeons nur geplant, nicht implementiert; Dungeons bleiben 2D-Canvas.
- 3D-Beute als Overlay-Marker.
- FPS-Box kann im geöffneten 3D-Einstellungsmenü Text überlagern.
- Referenzbilder `pictures(1).zip`, `IMG_6875.jpeg`, `IMG_6853` fehlen
  weiterhin; keine Bildanalyse.
- UI-Redesign bleibt gesperrt; keine neuen Funktionen in 0.99.64 ergänzt.
