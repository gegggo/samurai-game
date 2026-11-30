## Grafikrevision – Bodencluster und größere Bäume (30.11.2026)
- Terrainatlas `world-tiles-full.svg` visuell neu aufgebaut: 57 deckende 64×64-Zellen für 19 Terrainarten × 3 Varianten. Gras, Wald, Bambus, Fels, Erde, Sand, Schnee, Pflaster, Wasser und weitere Materialien verwenden größere zusammenhängende Pixelcluster mit klaren Konturen und Highlights statt verstreuter gleichförmiger Pixelpunkte.
- Pixel-Profil zeichnet Sakura- und Nadelbäume mit 1,7-facher Breite/Höhe gegenüber der bisherigen Pixel-Spritegröße. Der Weltobjekt-Sichtbereich ist erweitert, damit größere Baumkronen am Bildschirmrand nicht abgeschnitten werden.
- Terrain-Zuordnung, Zellindex, Weltkoordinaten, Kollisionen und Lite-Profil bleiben unverändert.
- Phase-32-Regression prüft die Baum-Skalierung zusätzlich zu 64×64-Atlasdimensionen. CI-Lauf 348 steht aus; iPhone-Sichtprüfung bleibt erforderlich.

## Grafikrevision – besser lesbar, größerer Bildausschnitt (30.11.2026)
- Pixel-Profil rendert die Welt mit 2,5-facher interner Pixel-Skalierung statt 2-fach; dadurch werden Pixelcluster sichtbar größer.
- Weltkacheln werden im Pixel-Profil mit Faktor 1/7,5 statt 1/9,5 der internen Canvas-Höhe berechnet. Das vergrößert die Kacheln und zeigt ungefähr 20 % weniger Weltfläche auf einmal. Lite behält den bisherigen Zoom.
- Pixel-Terrain, Biome, Wasser-/Felsdetails, Props und Figuren werden mit brightness 1.14 / saturation 1.08 etwas heller und klarer gezeichnet.
- Pixel-Nachtpalette wurde angehoben; die Randabdunklung sinkt von 20 % auf 8 %. Tag-/Nachtmechanik bleibt erhalten. Lite-Farbpalette und Vignette bleiben unverändert.
- Cache-Versionen in index.html aktualisiert. Phase-32-Regression prüft Pixel-Skalierung und Zoomparameter. GitHub-Actions-Prüfung steht noch aus; iPhone-Sichttest bleibt erforderlich.

## Grafikrevision – 64×64-Weltatlanten (30.11.2026)
- Grundterrain-Atlas auf 512×512 Pixel mit 8×8 Raster und 64×64 Pixel großen Quellzellen umgestellt; 57 belegte Zellen für 19 Geländetypen × 3 Varianten.
- Biome-Overlays auf 256×192 Pixel mit 4×3 Zellen à 64×64 Pixel umgestellt.
- Wasser-/Ufer-/Felsdetail-Atlas auf 512×256 Pixel mit 8×4 Zellen à 64×64 Pixel umgestellt.
- Renderer-Quellrechtecke und Cache-Versionen angepasst. Welt-Sprites werden im Pixel-Profil leicht aufgehellt (brightness 1.08, saturation 1.04); Lite bleibt unverändert. Figurenframes (32×48) und Props (72×72) behalten ihre spezialisierten Zellformate.
- Phase-32-Test prüft die drei Atlas-Dimensionen sowie 64×64-Terrainzellen. CI-Lauf 337 läuft; visuelle iPhone-Prüfung steht noch aus.

## Paket 1 – Terrain und Wasser (29.11.2026)
- Die erste Atlas-Prüfung fand vollständig transparente Zellen für Treppe, Mauer und Meer. Danach zeigte die Deckungsmessung auch bei weiteren Kacheln zu viele transparente Pixel (Minimum 384/1024); der vorherige Test hatte nur auf „nicht leer“ geprüft.
- Der Pixel-Renderer nutzt nun `assets/images/world/world-tiles-full.svg`: ein 256×256-Pixel-Atlas mit 57 vollständig ausgefüllten 32×32-Terrain-Zellen (19 Terrain-Typen × 3 Varianten).
- Die ungültige PNG-Figurenatlas-Datei wurde durch `assets/images/world/world-actors.svg` ersetzt (128×384 px, 8 Figurenreihen × 4 Frames). Der Renderer lädt die SVG-Datei; `index.html` erhielt neue Cache-Versionen.
- `drawTileSprite` besitzt einen sicheren Palette-Fallback, wenn das Terrain-Atlasbild nicht geladen werden kann. Die Lite-Renderstrecke wurde nicht verändert.
- Phase-32-Regression prüft alle 57 Terrain-Zellen auf mindestens 80 % Deckung, alle 32 Figuren-Frames, Props, regionale Overlays, einen echten Uferübergang und die Gras-Zelle an X710/Y2286.
- CI gegen Version 0.61.0: 118 Gameplay-Prüfungen bestanden; Phase 29, 30, 31, 32 und fokussierte Exploit-Regression erfolgreich. Lite-Profil ist in Phase 31 weiterhin bestanden.
- Noch offen: visuelle Bestätigung auf GitHub Pages/iPhone im Landscape-Modus nach Neuladen der aktuellen Branch-Version. Paket 2 beginnt erst danach.

## Paket 1.3 – Regionale Terrain-Overlays (29.11.2026)
- Neuer transparenter 128×96-Pixel-Atlas mit zwölf 32×32-Zellen: drei Varianten für Sakura, Schnee/Eis, Bambus und Tempel-/Festungsdetails.
- Der Pixel-Renderer legt passende Overlays anhand der bestehenden Regions-ID über die Grundkacheln. Die 57 Grundkacheln bleiben unverändert.
- Lite-Profil, Weltgenerierung, Kollisionen und Save-Daten bleiben unverändert.
- Phase-32-Regression erweitert: Overlay-Atlas laden und eine Sakura-Overlay-Zelle zeichnen.
- Sichtprüfung im iPhone-Landscape-Modus bleibt erforderlich.

## Paket 1.2 – Pixelgestufte Terrain-Übergänge (29.11.2026)
- Der Pixel-Renderer ergänzt nach den Grundflächen einen deterministischen Übergangspass für benachbarte, unterschiedliche Terrain-Typen.
- Kanten werden mit unregelmäßigen Pixelstufen und dezenten Lichtakzenten gezeichnet; die Farben orientieren sich am angrenzenden Terrain.
- Die Übergänge werden nur im Pixel-Profil aktiviert. Lite-Profil, Terrain-Atlas (57 Zellen), Weltgenerierung, Kollisionen und Save-Daten bleiben unverändert.
- `tests/pixel_art_phase32.py` prüft zusätzlich die 4-Bit-Nachbarmaskenlogik. Eine visuelle Prüfung im iPhone-Landscape-Modus bleibt erforderlich.

## Phase 32 – Echte Pixel-Art-Sprites und Terrain-Texturen (29.11.2026)
- Der Pixel-Renderer nutzt einen vollständig deckenden 256×256-Pixel-SVG-Terrainatlas mit 57 Kacheln: 19 Terrainarten und je drei Varianten. Die Deckungsprüfung verlangt mindestens 80 % sichtbare Pixel pro Kachel.
- Ein Sprite-Atlas verwendet sechs Props aus dem früheren Samurai-Wanderer-Asset-Sheet: Sakura-Baum, Nadelbaum, Steinlaterne, Torii, Schrein und Statue. Bambus, Felsen, Haus und Hütte ergänzen die Weltgrafiken.
- Acht unterschiedliche 32×48-Figuren mit je vier Frames: Samurai, Bandit, Ronin, gepanzerter Gegner, Oni, Mönch, Ältester und Händler. Der gültige Figurenatlas liegt als 128×384-SVG vor.
- Fehlende oder nicht geladene Terrain-Atlanten lassen keine transparenten Flächen zurück: Der Renderer zeichnet eine sichere Terrain-Farbfläche als Fallback.
- Die alte Vektordarstellung bleibt als Lite-Profil erhalten. Keine Änderung an Weltkoordinaten, Kollisionen, Struktur-Footprints, Quests, Save-Daten oder Kampfwerten.
- CI erfolgreich: 118 Gameplay-Prüfungen sowie Phase 29–32 und Exploit-Regression bestanden. Ein abschließender Sichttest auf dem iPhone bleibt erforderlich.
## Phase 31 – 16-Bit-Pixel-Art und Lite-Grafikprofil (29.11.2026)
- Die normale Handy-Spielvariante verwendet standardmäßig einen internen Pixel-Art-Renderpass: Die Welt wird in niedrigerer Auflösung gezeichnet und mit deaktivierter Bildglättung hochskaliert.
- Erkundung, Weltkampf, Duell und Prüfungsarena nutzen denselben Pixel-Renderpass. Die Spielfigur erhält eine eigens gezeichnete, pixelbasierte Samurai-Figur.
- Die Oberfläche des normalen Profils ist dunkler und orientiert sich am historischen Japan: dunkles Holz und Lack, Eisen, Bronze, gedämpftes Indigo und warme Goldakzente.
- Der bisherige Darstellungsstil bleibt als auswählbares Lite-Profil erhalten. Er verwendet weiterhin die native Auflösung und die bisherige Oberfläche, deren Pergamentfarben leicht abgedunkelt wurden.
- Der Grafikstil lässt sich in den Einstellungen umschalten. Die Auswahl wird lokal gespeichert; Pixel-Art ist bei neuen Installationen der Standard.
- Nacht-Glühwürmchen werden an festen Weltkoordinaten erzeugt und bewegen sich nur leicht um diese Punkte. Sie bleiben dadurch in der Umgebung und folgen nicht mehr der Bildschirmmitte bzw. dem Spieler.
- Neue Phase-31-Regression prüft Standardprofil, Umschaltung und Speicherung, Renderauflösung sowie ortsfeste Weltkoordinaten der Glühwürmchen.
- Stand Phase 31: Terrain und Kernobjekte nutzten noch die prozedurale Canvas-Zwischenstufe; Phase 32 ersetzt diese Darstellung im Pixel-Profil durch Sprite-Atlanten.
- Keine Änderung an Spielfortschritt, Quests oder Save-Daten. 3D-Version bleibt außerhalb dieser Phase.

## Phase 30 – Visuelles Redesign (29.11.2026)
- Der Lade- und Startbereich erhält eine neue, eigens erstellte 16:9-Pixel-Art-Szene mit japanischem Bergdorf, Sakura, Tempeln und Torii.
- Die Oberfläche verwendet ein zusammenhängendes Designsystem aus dunklem Holz, Tinte, warmem Pergament, Goldrahmen und roten Fokus-Akzenten.
- Überarbeitet werden Hauptmenü, Tabs, Inventar- und Ausrüstungskarten, Item-Details, Skilltree, Quests, Händler- und Dialogfenster, Karten-Schnellreise sowie HUD, Minikarte und Touch-Kampfsteuerung.
- Die vorhandenen Item-Bilder, Menünavigation, Eingaben, Speicherdaten und Gameplay-Funktionen bleiben erhalten; die Änderung betrifft ausschließlich Darstellung und Oberflächenstil.
- Neue Phase-30-Regression prüft, ob die Bilddatei geladen wird, Titel-/Menüflächen die neuen Styles erhalten und die Darstellung im Landscape-Viewport initialisiert.
- Ein abschließender Sichttest auf dem iPhone bleibt erforderlich.

## Phase 29 – Präsentation, Animationen und Audio (29.11.2026)
- Startbildschirm erhält eine neue, responsive Sakura-inspirierte Gestaltung mit animiertem Hintergrundlicht und klarer Button-Hierarchie.
- Bäume und Bambus bewegen sich leicht im Wind. In der Sakura-Region treiben Blütenblätter, in Schneegebieten fallen Schneeflocken und nachts erscheinen dezente Glühwürmchen.
- Kampfaktionen erhalten prozedurale Soundeffekte für Schläge, Treffer, gegnerische Angriffe, Blocken, Parieren und Ausweichen. Sammeln, Truhen und Schreine haben eigene Rückmeldungen; Schritte werden dezent vertont.
- Eine ruhige, eigens erzeugte Pentatonik bildet die optionale Hintergrundmusik. Soundeffekte, Musik und Gesamtlautstärke sind in den Einstellungen separat steuerbar.
- Audio wird erst nach der ersten Nutzergeste aktiviert und benötigt keine externen Audio-Dateien. Einstellungen werden lokal gespeichert.
- Automatisierte Phase-29-Regression prüft Audio-Steuerung, Startbildschirm-Styling und einen Renderdurchlauf.
- iPhone-Gerätetest für Klang, Lautstärke und Darstellung bleibt erforderlich.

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
