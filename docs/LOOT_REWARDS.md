# Loot und Belohnungen (0.99.58)

Normale Belohnungen laufen automatisch. Waffen und Ruestung liegen sichtbar in
der Welt und kommen erst durch Aufheben ins Inventar.

## Normale Belohnungen (automatisch)

- XP, Levelaufstieg, Muenzen, Eisen, Essence, Karma, Geheimtechnik und
  Quest-/Siegelgegenstaende vergibt weiterhin `SW.Combat.grant` bzw. die
  Dungeon-Belohnung direkt.
- Der Siegesbildschirm zeigt nur noch eine kurze Meldung: `Victory`, XP,
  Muenzen, Levelaufstieg und den Hinweis auf Bodenbeute. Keine vollstaendige
  Belohnungsliste mehr.

## Waffen und Ruestung (physisch)

`js/loot.js` verwaltet Bodenbeute:

- `SW.Loot.spawn(item, x, y, opts)` legt eine Waffe/Ruestung ab. `opts.scope`
  ist `world` oder `dungeon:<dungeon>:<room>`, `opts.boss` inszeniert die Beute.
- Einzigartige Waffen erscheinen nie doppelt: weder als zweite Bodenbeute noch
  zusaetzlich im Inventar.
- `SW.Loot.near(player, scope)` findet die naechste Beute; der vorhandene
  Interaktionsknopf (`#act-btn`) zeigt `Pick up` / `Aufheben`.
- `SW.Loot.pickup(drop)` prueft `SW.Inv.canAdd` vor dem Aufheben. Bei vollem
  Stapel oder bereits besessener Einzelwaffe bleibt der Gegenstand liegen.
- Der Aufhebezustand wird im Spielstand (`loot`) gespeichert. Alte Staende ohne
  dieses Feld laden unveraendert; defekte Eintraege werden verworfen.

## Boss-Inszenierung

- Weltbosse legen ihre Waffe/Ruestung am Kampfort ab (`boss: true`).
- Im begehbaren Dungeon liegt die Boss-Beute im Bossraum; der Angriffs-/
  Benutzen-Knopf hebt sie auf.
- Der Arena-/Duell-Sieg legt die Beute beim Spieler ab, wenn der Boss keine
  Weltkoordinaten hat. Ein Lichtstrahl, ein groesserer Gegenstand, ein
  `BOSS LOOT`-Label und eine Meldung machen sie sichtbar.
- Die FPS-Box und das Kampf-HUD bleiben unveraendert; die Beute erscheint nach
  dem Kampf in der Welt.

## Darstellung

- 2D (Lite/Pixel): `js/render.js` zeichnet Bodenbeute mit Icon, Label,
  Seltenheitsfarbe und pulsierendem Ring; Boss-Beute zusaetzlich mit Lichtstrahl.
- 3D: `3d/js/world3d.js` projiziert denselben Marker in das vorhandene Overlay.
  Keine neuen Three.js-Ressourcen, keine parallele Szene.
- Dungeon: `js/dungeon-world.js` zeichnet die Beute im aktuellen Raum.

## Tests

`tests/loot_rewards.py` (26 Checks): normale Belohnung automatisch, Weltboss-
Waffe nicht im Beutel, Aufheben per Knopf, Speichern/Laden, volles Inventar,
einzigartige Waffe, Boss-Inszenierung, Dungeon-Boss-Beute und alte Lootdaten.

Bestehende Boss-Tests wurden auf die neue Regel umgestellt:
`tests/dungeon_boss_fight.py` und `tests/dungeon_boss_3d.py` pruefen jetzt
Bodenbeute statt automatischer Gutschrift.

Screenshots: `docs/screenshots/loot-boss-stage.png`, `loot-boss-world.png`, `loot-dungeon-boss.png`, `loot-dungeon-picked.png`.

Grenzen: kein echtes iPhone/Safari getestet. Die 3D-Darstellung ist ein
Overlay-Marker, kein eigenes 3D-Modell fuer jedes Beutestueck.
