Phase 0.68 / PR 37 – Händler-UI, Baumfäll-Fokus und Pixel-Menü (02.12.2026)
- Rüstungshändler: Ausrüstungskäufe sind Einzelkäufe; vorhandene Bestände sperren weitere Käufe. Schmied-Upgrades, Reparaturen und Crafting bleiben separat.
- Händler: Kräuter- und Allgemeinwaren werden an einem Händler angeboten. Separate Kräuterhändler-Interaktionen werden ausgeblendet; NPC-Daten und Spielstandschema bleiben erhalten.
- Shop-Oberfläche: Item-Icons in Kaufen, Verkaufen, Reparieren, Aufwerten und Crafting; Beschreibungen umbrechen mehrzeilig. Aktionen bleiben in einer eigenen, stabilen Spalte.
- Baumfällen: Zielbaum bleibt über alle vier Schläge fixiert, solange er in Reichweite ist; bei vier Treffern wird das Ziel freigegeben.
- Pixel-Menü: Charakter- und Karma/Yin-Yang-Seiten werden als zusätzliche Tabs nur im Pixel-Modus angeboten.
- Grafikwechsel: Lite -> Pixel zeigt 2,5 Sekunden den vorhandenen Ladebildschirm.
- Tests: Baumfälltest mit zwei nahen Bäumen und Shop-/Pixel-UI-Regression ergänzt.
- Validierung: geänderte JavaScript-Dateien syntaktisch geprüft; Händler-, Baumfäll- und Grafikwechsel-Logik isoliert ausgeführt. Vollständiger Browser-/iPhone-Test auf dem aktuellen Commit bleibt offen.
- Version: 0.68.0.

Phase 0.67 / PR 37 – Sprite-Atlas und Weltdekoration (02.12.2026)
- Neu: 46 Sprite-Assets in vier kompakten WebP-Atlanten mit Manifest: fünf Truhen-Seltenheiten je offen/geschlossen, vier Lagerfeuer-Frames, fünf Höhlen-/Gittervarianten, 22 Deko-Sprites sowie fünf Ergänzungen aus dem neuen Sheet (Zielscheibe, Trainingspuppe, Kiste, Sack, kleines Torii).
- Renderer: Lazy-Loading der Atlanten; Truhen zeichnen abhängig vom gespeicherten open-Status die passende Variante. Lagerfeuer nutzt vier Animationsframes und einen weichen Lichtschein. Trainingspuppen und dekorative Zielscheiben werden am Trainingsplatz gezeigt.
- Weltdekoration: deterministische Deko pro 8x8-Chunk; Wild-Deko bleibt auf passierbarem Gelände, Dorfobjekte erscheinen bei Gebäuden. Nur Pixel-Modus; Lite-Modus behält die bisherige Vektorzeichnung. Keine Änderung an Truhen-Inhalten, Save-Format oder Kollisionen.
- Offline: Service Worker lädt Manifest und Atlanten mit vor.
- Cave-Varianten mit Tür/Gitter sind als Assets enthalten, werden aber bis zur Prüfung der tatsächlichen Höhlen-/Tempel-Zugangslogik nicht zusätzlich als interaktive Weltobjekte platziert.
- Tests: Atlas-Smoke-Test und JS-Syntaxprüfungen; Browser-/iPhone-Regression ist separat noch erforderlich.
- Dateien: js/render.js, js/world.js, js/decor.js, index.html, sw.js, assets/images/sprites/props-atlas*.webp, props-atlas.json, tests/sprite_assets_smoke.py.

Phase 0.63c – Schritt 3b: Bodenobjekte zum Sammeln (01.12.2026)
- Neue Bodenobjekte: Stein, Eisenklumpen, alte Münze (Ryō), Beeren. Eigene Sprites (assets/images/world/world-pickups.png, 4x16px; Beeren-Icon berry.png). Erzeugt mit tools/build_pickups.py.
- Platzierung: pro 16x16-Chunk max. 1 Objekt aus Hash (kein Weltdatenumbau), nur begehbar, nicht im Wasser/Lava. Aufheben automatisch beim Drüberlaufen (Radius 0,9), Banner zeigt Gewinn. Respawn nächster Ingame-Tag; Status im Spielstand (gather.pick). Voller Stapel: bleibt liegen.
- Heilsystem außerhalb Kampf: Beeren (items.json „heal": 0.2) → Inventar > Ressourcen > „Benutzen" heilt 20 % LP (WCombat.heal). Bei vollen LP kein Verbrauch.
- Dateien: js/gather.js (v4), shops.js (v125), inventory.js, worldcombat.js, render.js (v150), items-data.js, lang-de.js, index.html, sw.js, data/items.json, tests/pickup_regression.py (neu).
- Getestet (Headless-Chromium): pickup_regression 7/7, chop_regression 5/5, house_entry_regression 8/8, validate_data 0 Fehler. Screenshot Stein sichtbar. Volle regression.py NICHT gelaufen. iPhone-Test offen.
- Offen: Münz-/Beeren-Sprite nur im Spiel-Screenshot von Stein geprüft; Balance (Dichte 55 %/Chunk, Heilung 20 %) Platzhalter; Herb heilt noch nicht. Nächstes: Nr. 4 Regionsübergänge.

Phase 0.63b – Schritt 3a: Bäume hacken (01.12.2026)
- Bäume/Bambus: Knopf heißt jetzt „Hacken". 4 Schläge fällen den Baum (+3 Holz wie bisher), jeder Schlag kostet 1 Haltbarkeit der Hauptwaffe. Ohne Waffe: Hinweis, kein Schlag.
- Felsen bleiben „Sammeln". Schlagzähler pro Baum nur im Speicher (nicht gespeichert).
- Dateien: js/gather.js (v3), js/shops.js (v124), js/shops-data.js (v117), js/lang-de.js (v129), index.html, tests/chop_regression.py (neu).
- Getestet: chop_regression 4/4; regression.py bis Abbruch (Zeitlimit) 45 PASS, 0 FAIL. iPhone-Test offen.
- Offen (3b): Sammeln für Kleinkram (Steine, Eisenklumpen, alte Münzen, Beeren zum Heilen) als neue Bodenobjekte.

Phase 0.63 – Schritt 1: Türschwelle (01.12.2026)
- Spieler im Türkanal war hinter dem Gebäudesprite verdeckt. Jetzt wird das Gebäude dort hinter dem Spieler gezeichnet (world.js roomInDoorway, render.js Sortierung).
- Dateien: js/world.js (v125), js/render.js (v149), index.html, tests/house_entry_regression.py.
- Getestet: house_entry_regression 8/8. iPhone-Test offen.

Phase 0.62 – Hauseingang, Türflügel, Außenkollision (30.11.2026)
- Status: Dateien gesendet – Prüfung auf iPhone ausstehend.
- Türflügel-Balken behoben (render.js: Breite war Pixel×Pixel statt Tiles).
- Eingang sichtbar: Boden läuft durch die Türöffnung, Schwelle markiert (render.js interior()).
- Unsichtbare Wand weg (world.js): von außen nur sichtbarer Gebäudekörper solide, Türkanal frei, restlicher Grundriss begehbar. Innenraum erst nach Betreten durch die Tür (s.entered), Verlassen schließt ihn. Neue API: W.trackRoom/W.trackRooms.
- Dateien: js/world.js (v124), js/player.js (v123), js/render.js (v148), index.html, tests/room_tiles_regression.py (angepasst), tests/house_entry_regression.py (neu), .github/workflows/regression.yml.
- Getestet (Headless-Chromium): house_entry_regression 7/7 PASS, room_tiles_regression 10/10 PASS, Sichtprüfung Screenshots. Volle regression.py NICHT gelaufen. Nicht auf iPhone getestet.
- Hinweis: Altes SW-Cache kann alte Dateien liefern (Screenshot 3 zeigte dicke Wände); Home-Screen-App einmal komplett schließen/neu laden.
- Offen: Körperform-Konstanten ROOM_BODY_TOP=.62 und Kanaltiefe sind Platzhalter, per Gerät feinjustieren. Option "Innenräume als Subplace" nicht umgesetzt.

Phase 0.59 – Ressourcen, Dorfprojekte, NPC-Beziehungen und Speicherintegration (29.11.2026)
- Yin und Yang bleiben dauerhafte Freischaltvoraussetzungen; Skilllernen und Schriftrollen verbrauchen sie nicht.
- Bäume, Bambus und Felsen können direkt in der Welt geerntet werden. Es gibt Holz, Stein sowie mit geringerer Chance Kräuter und Eisen. Geerntete Knoten regenerieren nach einem vollständigen Ingame-Tag.
- Drei optionale Projekte erweitern Hinode: Lagerhaus, Wachturm und verstärkter Nordzaun. Jedes Projekt hat eine Freischaltstufe, echte Materialkosten und eine sichtbare Weltstruktur.
- Individuelle NPC-Beziehungen werden durch Questentscheidungen und Dorfhilfe verändert. Sie beeinflussen Gesprächston, Händlerpreise und mögliche Ablehnung und werden im Karma-Menü angezeigt.
- Der vorhandene Spielstand speichert Erntezustände, Ingame-Tag, Dorfprojekte und NPC-Beziehungen. Beschädigte Hauptstände werden automatisch aus einer gültigen Sicherung wiederhergestellt; eine vorhandene Sicherung bleibt auch bei Neu-Spiel/Import als Wiederherstellungsquelle erhalten.
- Regression erweitert um Ernten, Regeneration, Projektkosten, doppelte Bauverhinderung, persönliche Händlerreaktionen, Save-Roundtrip und vollständige Questdaten-Referenzen.
- iPhone-Gerätetest bleibt nach erfolgreicher automatisierter Browser-Regression erforderlich.

## Phase 0.58 – Yin/Yang als dauerhafte Voraussetzungen (29.11.2026)
- Yin und Yang werden beim Lernen von Skilltree-Knoten und beim Entziffern von Schriftrollen nicht mehr abgezogen.
- Werte für Yin/Yang bleiben dauerhaft erhalten und dienen ausschließlich als Voraussetzungen bzw. Gleichgewichtsprüfung für Freischaltungen.
- Anzeige und Meisterdialog wurden angepasst: Yin/Yang werden als erforderliche Werte dargestellt, nicht als Kosten.
- Regression prüft die unveränderten Werte beim Freischalten von Spezialtechniken und Schriftrollen sowie die Abwesenheit einer Ausgabefunktion.

## Phase 0.57 – Balance-Audit und Schwierigkeitskurve (29.11.2026)
- Die bestehenden Gegner-Tiers wurden geprüft: HP und Schaden steigen von Tier 1 bis Tier 3; XP- und Münzbelohnungen fallen nicht mit höheren Tiers.
- Der Weltkampf verwendet die Tier-Multiplikatoren sowohl für Gegner-HP als auch für eingehenden Schaden.
- Die Bossdaten wurden automatisiert auf vollständige Angriffsreferenzen, Mindest-Vorwarnzeiten und eine nachvollziehbare Steigerung von Tempo und Angriffsdichte über die Phasen geprüft.
- Bestehende hohe Bosswerte und die anspruchsvolle Grundausrichtung bleiben erhalten; diese Phase nimmt keine pauschalen Nerfs oder unbegründeten Buffs vor.
- Neue Regressionstests sichern die geprüfte Balance-Struktur gegen spätere unbeabsichtigte Änderungen ab.
- Browser- und iPhone-Gerätetest stehen nach CI noch aus.

## Phase 0.56 – Drei skalierte Postgame-Prüfungen (29.11.2026)
- Die Wiederholungskämpfe gegen Ruinenwächter, Eisengipfel-Mönch und Höhlen-Oni erhalten nur während ihrer jeweiligen aktiven Postgame-Quest ein eigenes Bossprofil; normale Begegnungen bleiben unverändert.
- Die Schwierigkeit steigt pro Prüfung: Wächter 1,4× HP / 1,15× Schaden / 1,08× Phasentempo; Mönch 1,5× / 1,22× / 1,12×; Oni 1,65× / 1,30× / 1,16×. Zusätzlich werden Angriffslücken verkürzt, Guard-Wahrscheinlichkeit und Guard-Break-Sperre erhöht.
- Die Werte werden auf eine Kopie der Bossdefinition angewendet. Die globalen Gegnerdaten und normale Bosskämpfe werden nicht verändert.
- Regression prüft alle drei Profile, ihre progressive Steigerung und unveränderte Basisdaten. Bestehende einmalige Questbelohnungen und Save-/Load-Tests aus Phase 0.55 bleiben erhalten.
- iPhone-Touchtest bleibt erforderlich.

## Phase 0.53.1 – Portal-Reichweite korrigiert (29.11.2026)
- Die Portal-Interaktion ist jetzt auf 2,3 Tiles begrenzt – derselbe Nahbereich wie bei Schreinen.
- Aus 2,4 Tiles Entfernung und insbesondere aus 10 Tiles Entfernung erscheint keine Portal-Interaktion mehr.
- Regressionstest prüft direkte Nähe, Randbereich und blockierte Ferninteraktion.
- Spielversion 0.53.1. CI muss den Patch noch bestätigen.

## Phase 0.53 – Endgame-Questkette und Oni-Zugang abgesichert (29.11.2026)
- Erweiterte Browser-Regression simuliert die vollständige Endgame-Kette: fünf Miniboss-Siege und je ein Edelstein, Schutz vor doppelten Belohnungen, Abschluss der Siegel-Quest, Altar-Interaktion und Verbrauch der Edelsteine.
- Prüft, dass ein geschlossenes Portal nicht betreten werden kann und dass das geöffnete Portal den Endboss-Queststatus, den Questmarker und den gespeicherten Zustand korrekt wiederherstellt.
- Der Test führt die echte Portal-Interaktion aus und bestätigt, dass dadurch die Oni-Arena mit dem richtigen Endboss gestartet wird.
- Spielversion auf 0.53.0 erhöht. CI und Pages-Veröffentlichung müssen die Änderungen noch bestätigen; ein realer iPhone-Spieltest bleibt erforderlich.

## Version 0.52.5 – Geöffnetes Schriftzeichen-Tor wirklich passierbar (28.11.2026)
- Ursache des Regressionfehlers: Nach dem Öffnen wurde nur die spezielle Tor-Kollision entfernt; ein darunterliegendes Karten-/Strukturobjekt blockierte denselben Tile weiterhin.
- Die Weltkollision gibt den Tor-Korridor jetzt explizit frei, sobald das Tor geöffnet ist.
- Der bestehende Phase-0.39.1-Test prüft weiterhin, dass das Tor vor dem Öffnen blockiert und unmittelbar danach passierbar ist.
- GitHub Actions muss die Korrektur noch bestätigen.

## Version 0.52.4 – Portal und Siegelaltar am geöffneten Tor (28.11.2026)
- Der Fünf-Siegel-Altar wurde direkt neben den Eingang des Vergessenen Tores verlegt; der Endportal-Punkt liegt nun exakt auf der tatsächlich platzierten Torposition.
- Nach der Abgabe der fünf Edelsteine ersetzt das violette Endportal die alte Tor-Grafik an derselben Stelle. Der Altar verschwindet nach der Abgabe.
- Die Interaktionsaktion prüft Portal und Altar vor NPCs, Glyphen und anderen Zielen. Der Portalradius wurde auf 14 Welteinheiten erweitert.
- Regression prüft die Portal-/Gate-Ausrichtung, den Abstand von Altar und Portal, Priorität des Interaktionsbuttons sowie den Austausch der Tor-Grafik.
- GitHub Actions und iPhone-Test stehen noch aus.

## Version 0.52.3 – Endportal-Interaktion (28.11.2026)
- Die Portal-Interaktion funktioniert wie bei Schreinen über den normalen Interaktionsbutton.
- Der Zugang hängt nur noch davon ab, dass alle fünf Edelsteine am Altar eingesetzt wurden; ein inkonsistenter Queststatus `main_final` blockiert das bereits geöffnete Portal nicht mehr.
- Der Interaktionsradius wurde auf 8,5 Welteinheiten erweitert. Beim Betreten wird `main_final` bei Bedarf wieder aktiviert und der Oni-Kampf gestartet.
- Regression prüft die Interaktion auch bei fehlendem `main_final`-Status. GitHub Actions und iPhone-Test stehen noch aus.

## Version 0.52.2 – Edelstein-Inventar und Endportal-Zugang (28.11.2026)
- Die fünf Miniboss-Edelsteine werden als eigene Quest-Gegenstände im Ressourcen-Inventar angezeigt, mit farbigen Symbolen und deutschen Namen.
- Alte Spielstände werden beim Laden abgeglichen: bereits gefundene, noch nicht abgegebene Edelsteine erscheinen nachträglich im Inventar; nach der Abgabe werden sie daraus entfernt.
- Nach dem Einsetzen am Altar erscheint am Portal eine eigene Interaktion „Portal betreten“ und startet den finalen Bosskampf direkt.
- Der Questmarker der finalen Hauptquest zeigt auf die Portalöffnung statt auf den dahinterliegenden Boss-Spawnpunkt. Der Altar-Interaktionsradius wurde leicht vergrößert.
- Regression und GitHub Actions stehen noch aus; ein iPhone-Gerätetest ist erforderlich.

## Version 0.52.1 – Portal- und Skilltree-Korrektur (28.11.2026)
- Skilltree-DOM-Fix: verschachtelte Namens- und Beschreibungselemente werden korrekt als DOM-Knoten eingesetzt; behebt sichtbare `[object HTMLSpanElement]`-Texte.
- Endboss-Tor erneut überarbeitet: deutlich größerer Torii-Rahmen, breite Dachbalken, fünf große Edelsteine, Runen und klar unterscheidbare geschlossene/offene Zustände. Der offene Zustand zeigt den violetten Energieriss.
- Regressionstest ergänzt. CI und anschließender Gerätetest stehen noch aus.

## Version 0.52.0 – Endboss-Portal, Boss-HUD und Lebensfluss (28.11.2026)
- Das Tor zum Endboss wurde als monumentales Fuenf-Siegel-Tor neu gestaltet: Basaltpfeiler, Torii-Dach, Runen, Bodensiegel und animierter violetter Energieriss mit den fuenf Edelsteinfarben.
- Die separate Lebensleiste ueber dem Bossmodell ist in der Boss-Arena entfernt; die zentrale Boss-Leiste oben bleibt bestehen. Weltgegner behalten ihre eigenen Lebensbalken.
- Im Verteidiger-Zweig des Skilltrees gibt es drei passive Lebensfluss-Stufen (0,2 / 0,3 / 0,4 % der maximalen Lebenspunkte pro Sekunde). Regeneration wirkt nur im Kampf und setzt erst nach fuenf Sekunden ohne Treffer ein; jeder Treffer startet die Wartezeit neu.
- Skilltree-Ansicht um die sechste passive Reihe erweitert.
- Regressionstests fuer Portal-Rendering, Boss-HP-Anzeige und Regenerationslogik ergaenzt. Geraetetest auf iPhone steht nach erfolgreicher CI aus.

## Phase 0.51 – Kartenübersicht und Lesbarkeit (28.11.2026)
- Kartenbeschriftungen verwenden eine gemeinsame Kollisionsprüfung und werden außerhalb des sichtbaren Kartenbereichs nicht gezeichnet.
- Der ausgewählte Schrein reserviert sein Label vor Regions- und Ortsnamen und wird farblich hervorgehoben.
- Bei hoher Zoomstufe werden Schreinlabels nach Nähe zur Kartenmitte priorisiert; überlappende Namen werden ausgelassen. Bei mittlerem Zoom erscheinen nur Labels im zentralen Kartenbereich.
- Markierungen bleiben unabhängig von der Beschriftung sichtbar; die Schnellreise-Symbole bleiben auf halber Größe.
- Schnellreise-Auswahl bleibt auf den nächstgelegenen entdeckten Schrein innerhalb des Tippbereichs ausgerichtet.
- Regression erweitert um Priorität, Kollisionsprüfung, sichtbare Grenzen, Zoomlogik und Markergröße. iPhone-Gerätetest folgt nach CI.

## Version 0.39.1 – Hauptquest: Vergessene Schriftzeichen und verborgenes Tor (28.11.2026)
- Die Hauptquest startet nach dem Sieg über den Banditenanführer. Der Meister im Steingarten gibt die Spur zu einer alten Schrift frei.
- Zwölf erfundene Zeichen aus Stein liegen in zwölf Regionen. Sie sind eigens gezeichnet und keine echten chinesischen oder japanischen Schriftzeichen. Jedes Zeichen wird beim Lesen einem lateinischen Buchstaben zugeordnet und im Wörterbuch gespeichert.
- Das Wörterbuch ist über das Quest-Menü erreichbar. Die geordnete Zeichenfolge ergibt den Hinweis „THE GATE OPENS“ bzw. „Das Tor öffnet sich“.
- Erst nach allen zwölf Funden und der Rückkehr zum Meister erscheint ein zuvor verborgenes Tor in den Vergessenen Ruinen auf der Weltkarte. Die nächste Hauptquest verlangt, das Tor vor Ort zu öffnen.
- Keine Sammelbelohnungen. Die Zeichen dienen ausschließlich als Fortschritts- und Zugangsschlüssel der Hauptgeschichte.
- Das Tor blockiert den Weg bis zur Interaktion und wird danach passierbar. Der dahinterliegende Endbereich und Endboss sind der nächste Hauptquest-Ausbauschritt.
- Der Meister-Dialog bietet zusätzlich einen eigenen Einstieg in die Schriftrollen-Lehre. Die Hauptquest sperrt seine bisherige Meister-Funktion nicht mehr.
- Regression erweitert: prüft jetzt auch die 12 Zeichen, ihre Regionen, das Tor mit Kollision und Öffnung, Speicherdaten sowie den Zugang zu den Schriftrollen beim Meister.
- Speicherstand enthält gefundene Zeichen und Torstatus. Regression prüft Zeichenpositionen, Regionszuordnung, Quest-Voraussetzungen, Freischaltung, Tor-Sperre und Speichern/Laden. Gerätetest steht noch aus.


## Phase 0.46 – Fünf Siegel und Endboss-Freischaltung (28.11.2026)
- Nach dem Öffnen des vergessenen Tores erhält der Spieler beim Meister die Hauptquest „Die fünf Siegel“.
- Fünf einzigartige Minibosse erscheinen an festen Orten in fünf verschiedenen Regionen der Weltkarte: Rubin-Bergwächter, Smaragd-Schlangendämon, Onyx-Schattenkrieger, Saphir-Eisbestie und Amethyst-Drachenwächter.
- Jeder Miniboss nutzt eine eigene Boss-Arena-Konfiguration, drei Kampfphasen, eigene Angriffskombinationen und ein eigenes Erscheinungsbild. Die vorhandene Arena- und Kampftechnik wird wiederverwendet.
- Jeder Miniboss hinterlässt genau einen nicht verkaufbaren Quest-Edelstein. Die Edelsteine werden separat vom normalen Inventar gespeichert.
- Nach Rückkehr zum Meister wird die Altar-Quest freigeschaltet. Am Altar hinter dem vergessenen Tor werden alle fünf Edelsteine eingesetzt; dadurch öffnet sich das letzte Tor.
- Dahinter wartet der uralte Oni als Endboss. Der finale Kampf nutzt die vorhandene Boss-Arena; nach dem Sieg wird die Hauptquest beim Meister abgeschlossen.
- Miniboss-Standorte werden während der aktiven Sammelquest als Karten-/Questziele markiert. Vor Annahme der Quest sind sie nicht aktiv und können nicht versehentlich ausgelöst werden.
- Speicherstand enthält gefundene Edelsteine und den Status des letzten Tores. Regression und CI stehen noch aus; iPhone-Gerätetest bleibt offen.


## Phase 0.48 – Anspruchsvollere Kampf-KI und Boss-Kombinationen (28.11.2026)
- Elitegegner nutzen eine feste, lesbare Angriffskette statt einer vollständig zufälligen Auswahl einzelner Angriffe.
- Boss-, Miniboss- und Schreinwächterphasen verwenden ihre definierten Angriffsmuster als Abfolgen. Dadurch entstehen erkennbare Kombinationen, die Spieler lernen und kontern können.
- Spätere Bossphasen erhalten eine längere Guard-Break-Sperre. Wiederholtes Erzwingen von Betäubungen funktioniert dadurch weniger zuverlässig; Parieren und Ausweichen bleiben wichtige Gegenmittel.
- Angriffs-Vorzeichen, Wind-up-Zeiten und bestehende Ausweich-/Parierfenster bleiben erhalten.
- Heilung, Ausdauer und Belohnungsformeln werden in dieser Phase nicht verändert, um keine ungetesteten Nebenwirkungen in Progression und Kampfökonomie einzuführen.
- Regression prüft die Angriffsketten und die steigende Guard-Break-Sperre.


## Phase 0.49 – Boss-Balancing und Arena-Schadensprüfung (28.11.2026)
- Der Oni besitzt auf Tier 3 effektiv 15.300 HP (9.000 Basis × 1,7 Tier). Die vorherige Annahme eines zusätzlichen Arena-Faktors von 1,5 war falsch und wurde in der Regression korrigiert.
- Die Regression prüft die tatsächliche Arena-HP, den Schaden und die Vorwarnzeit der Oni-Endphasen-Angriffe sowie die Gültigkeit aller Boss-Kombos.
- Guard-Breaks und schwere Treffer verwenden jetzt dieselbe phasenabhängige Guard-Lock-Dauer. Damit können schwere Treffer die längere Sperre späterer Bossphasen nicht versehentlich auf 2,2 Sekunden zurücksetzen.
- Keine Abschwächung des Endbosses: Rage bleibt ein angekündigter, unblockbarer Hochrisikoangriff; Storm bleibt eine Mehrfachtreffer-Kombo. Ausweichen und gutes Timing sind entscheidend.
- GitHub-Regression und iPhone-Gerätetest stehen nach dem Commit noch aus.


## Phase 0.55 – Postgame nach dem Oni (29.11.2026)
- Der Endboss bleibt dauerhaft besiegt. Nach dem Melden von `main_final` beim Meister wird kein Neustart ausgelöst; stattdessen beginnt eine Postgame-Prüfungsreihe.
- Drei bereits bekannte Bossgegner werden für die Prüfungen erneut freigeschaltet: Ruinenwächter, Eisengipfel-Mönch und Höhlen-Oni. Die Endboss-Portalquest bleibt abgeschlossen und das Oni-Endportal bleibt gesperrt.
- Die Himmelsklinge wird nach der ersten Prüfung vergeben; die himmlische Rüstung nach der letzten. Beide Gegenstände sind legendär und werden als Questbelohnungen nur einmal vergeben.
- Das Quest-Menü zeigt eine Fortschrittsübersicht für Quests, Schreine, Schriftrollen, Bosse und die beiden Postgame-Ausrüstungsteile.
- Save-/Load-Verhalten und doppelte Belohnungen werden durch Regression geprüft. iPhone-Gerätetest bleibt erforderlich.


## Grafik-Atlas-Integration (0.61)
- Fünf PNG-Atlanten für Terrain, Props, Figuren, Biome und Wasser/Felskanten eingebunden.
- Pixel-Art ist über Einstellungen auswählbar; Lite bleibt als bisheriger Renderer verfügbar.
- Atlanten werden beim Service-Worker-Install vorab in den Offline-Cache aufgenommen.
- Technische Asset-Prüfung: `python tests/visual_assets_smoke.py`.


## Regionale Übergänge (Phase 0.61)
- Neuer 4×4-Atlas mit 16 handgearbeiteten 64×64-Zellen für Gras↔Erde, Gras↔Sand, Gras↔Fels und Erde↔Schnee.
- Der Pixel-Renderer verwendet die Übergangstexturen an angrenzenden Terrain-Zonen; nicht abgedeckte Terrain-Paare behalten den bisherigen prozeduralen Rand.
- Lite bleibt unverändert. Der neue Atlas wird auch im Service-Worker-Offline-Cache vorgemerkt.
- Reproduzierbarer Atlas-Build: `python tools/build_region_transitions.py --source <1254x1254-Quellbild>`.
- Asset-Smoke-Test prüft Abmessungen, Referenzen, Renderer-Pfad und Offline-Caching.


## Zusatz-Atlas für Gelände und Küsten (Phase 0.61)
- Neuer 8×6-Atlas mit 32×32-Kacheln für Wald, Tiefwasser, Meer, Höhle, Asche, Lava, Düne und Treppen.
- Acht Küsten-/Felskanten-Zellen werden an angrenzenden Wasser- und Felskacheln verwendet; der bisherige Kanten-Atlas bleibt Fallback.
- Die Zuordnung nutzt bestehende Terrain-IDs; Weltlayout und Gameplay bleiben unverändert.
- Der Zusatzatlas wird im Service-Worker-Offline-Cache vorgeladen. Lite bleibt beim bisherigen Renderer.
- Build-Script: tools/build_extra_world_tiles.py --source 768x512-Quellatlas.
- Asset-Smoke-Test prüft Abmessungen, Referenzen, Renderer-Pfade und Offline-Cache.


## Haus-Innenräume und regionale Tile-Variation
- Hauswände verwenden für den Spieler präzise Kollisionsstreifen statt ganzer leerer Rand-Tiles; Türöffnung und Mittelgang bleiben frei.
- Möbel blockieren nur dann, wenn der Spieler tatsächlich im jeweiligen Raum steht. Außerhalb des Hauses gibt es keine unsichtbaren Möbel-Kollisionen.
- Häuser, Hütten, Hallen und Schreine erhalten individuelle Innenraum-Dekorationen: Betten, Tische, Teppiche, Bilder/Schriftrollen, Fenster, Laternen, Fässer, Schränke und Altäre.
- Der Pixel-Renderer verwendet bis zu 12 Varianten pro nicht richtungsgebundenem Tile (3 Quellvarianten × 4 Spiegelungen) und regionale Farbprofile. Gerichtetet Tiles behalten ihre Ausrichtung.
- Neue Laufzeitprüfung: `python tests/room_tiles_regression.py`; Asset-Smoke-Test und vollständige Regression bleiben aktiv.


## Haus-Ecken und Innenraum-Geometrie (Folgefix)
- Innenansicht und Möbelkollision aktivieren erst nach sicherem Eintritt in die Raumfläche (0,42 Tile Abstand zum Außenrand); beim Vorbeigehen an einer Hausecke bleibt die Außenansicht aktiv.
- Innenwand-Visualisierung nutzt dieselbe Wandstärke wie die Kollisionsgeometrie (0,18 Tile) statt eines ganzen Tiles. Die Bodenfläche nutzt dadurch fast die komplette Hausgrundfläche.
- Spieler-Kollisionskörper verwendet einen runden 8-Punkt-Rand plus Mittelpunkt statt einer quadratischen 4-Ecken-Box, damit Hausecken leichter umrundet werden können.
- Erweiterter Laufzeittest prüft Cutaway-Aktivierung, Wandstärke und tatsächliche Bewegung um die äußere Hausecke.


## Außenkollision und sichtbare Innentür (Folgefix)
- Ursache der blockierten Außenfläche: `solidAt()` rief über `terrainSolid()` zusätzlich die grobe ganzzahlige Strukturkollision auf. Dadurch wurde das komplette Haus-Tile-Footprint blockiert, obwohl die präzise Wandkollision bereits vorhanden war.
- Strukturkollision und Terrainkollision sind jetzt getrennt: `solidAt()` verwendet die sub-tile-genaue Wand-/Möbelprüfung. Das freie Gelände innerhalb der alten Rechteckgrenzen bleibt von außen begehbar; nur tatsächliche Wände und Möbel im betretenen Raum blockieren.
- Im Innenraum wird am unteren Ausgang wieder ein sichtbares, seitlich geöffnetes Türblatt mit Rahmen und Griff gezeichnet. Der Türdurchgang bleibt kollisionsfrei.
- Laufzeittest ergänzt: prüft begehbare Außenfläche innerhalb des alten Haus-Rechtecks sowie die bestehenden Wand-, Möbel- und Türdurchgangsprüfungen.

- CI: GitHub Actions enthält Regressionen für Händler, Baumfäll-Fokus und Pixel-Menü.
