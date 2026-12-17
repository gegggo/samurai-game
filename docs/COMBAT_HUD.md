# Kampf-HUD (0.99.57)

Das Kampf-HUD macht Leben und Ausdauer im Kampfmodus jederzeit klar lesbar.
Es gilt fuer Arena- und Dungeon-Bosskaempfe (`js/arena3d.js`), den
Duell-Fallback (`js/combat.js`) und den Weltkampf (`js/ui.js` + `css/main.css`).

## Gemeinsames Canvas-HUD (Arena/Duell)

`js/combat-hud.js` zeichnet beide Panels auf dem vorhandenen Kampf-Canvas.
Es kommen keine neuen DOM-Elemente oder 3D-Ressourcen hinzu; Lite und Pixel
funktionieren unveraendert, 3D nutzt dasselbe Overlay.

**Spielerpanel links oben**
- Leben und Ausdauer mit klaren Zahlen (`HP 18 / 100`, `Stamina 56 / 100`).
- Lebensbalken mit kurz stehenbleibendem Schadensrest (0,55 s), damit ein
  Treffer sofort verstaendlich ist.
- Trefferblitz im Panel, heller Blitz beim Ausdauerverbrauch und ein
  pulsierender Balken plus `+` bei der Regeneration.
- Kritisch ab 25 % Leben: roter Panelrand, pulsierender Rand am Bildschirm,
  rote Zahlen und die Meldung `CRITICAL` / `KRITISCH`. Kein Vollbildblitz.

**Gegner-/Bosspanel rechts oben**
- Name, Phasenanzeige (`Phase 1/3`), Bossbalken mit Phasenmarken und
  HP-Zahlen unter dem Balken. Lange Namen werden mit `…` gekuerzt, damit sie
  nicht in die Phasenanzeige laufen.
- Bei Platzmangel (schmale Displays) rutscht der Bossbalken unter das
  Spielerpanel statt es zu ueberlagern.

**Layout**
`SW.CombatHud.layout(cw, ch, hasBoss)` liefert die Rechtecke in Canvas-Pixeln;
`draw()` nutzt dieselbe Rechnung. Gepruefte Groessen: 852×393, 1704×786
(2x DPR), 568×320, 320×568 und 750×1334. Die FPS-Box (`SW.Perf`) wird waehrend
Arena/Duell ausgeblendet und danach wieder freigegeben, damit sie den
Bossbalken nicht verdeckt.

## Weltkampf-HUD

`#hud-vitals` (Herzen + Ausdauerring) wird waehrend `body.wcombat` zum Panel:
- Zahlen zweizeilig: `HP 18/100` und `Stamina 56 · CRITICAL`.
- Der Ausdauerring zeigt im Kampf die **Kampf-Ausdauer** aus
  `SW.WCombat.ki()` (Angriffe, Ausweichen, Blocken), ausserhalb die
  Lauf-Ausdauer. Regeneration und Verbrauch sind als Puls/Blitz sichtbar.
- Kritisch unter 25 %: roter Rand, pulsierende Hervorhebung, rote Zahlen.
- Banner (`#banner`) und linke Leiste (Minikarte, Kompass, Position, Jahreszeit)
  ruecken im Weltkampf nach unten, damit nichts ueberlappt. Bei 360 px Breite
  bleibt das Panel vollstaendig im Bild.

## Integration

- `js/arena3d.js`: `A.start` ruft `SW.CombatHud.reset()` und
  `SW.Perf.suppress(true)`; `finish()` gibt die FPS-Box wieder frei.
  Der alte HUD-Block wurde durch `SW.CombatHud.draw(...)` ersetzt; Ladebalken,
  Meldungen, Schadenszahlen, Intro und Sieg/Niederlage bleiben unveraendert.
- `js/combat.js`: derselbe Austausch im Duell-Fallback.
- `js/ui.js`: `U.setVitals` erweitert die bestehende Anzeige um Zahlen,
  Kritisch-Zustand, Treffer-/Ausdauer-Feedback und die Kampf-Ausdauer.
- `js/worldcombat.js`: `X.ki()` meldet `{ ki, max }` fuer das HUD.
- Texte: `hud_hp`, `hud_ki`, `hud_low` in `js/config.js` und `js/lang-de.js`.

## Tests

`tests/combat_hud.py` (61 Checks): Laden und Skriptreihenfolge, Layout in fuenf
Groessen ohne Ueberlappung/Randabstand, gezeichnete EN/DE-Texte, Schadensrest,
Ausdauerverbrauch, Regen-Puls, kritischer Zustand, langer Bossname, echter
Arena-Bosskampf mit FPS-Ausblendung und Wiederfreigabe, Weltkampf mit Zahlen,
Kritisch-Zustand, nicht ueberlappender Minikarte und 360-px-Breite.

Grenzen: Canvas-Texte werden im Test ueber einen `fillText`-Mitschnitt geprueft,
nicht per OCR. Ein echtes iPhone/Safari wurde nicht getestet; die Werte sind
auf dem Desktop-Chromium mit den genannten Viewportgroessen geprueft.


## Nachtrag 0.99.59

Die FPS-Box wird jetzt auch im Weltkampf ausgeblendet (`SW.WCombat.sync` -> `SW.Perf.suppress`), damit sie die Blocken-/Spezial-Knoepfe nicht verdeckt. Sie erscheint nach dem Kampf wieder, sofern die Anzeige nicht manuell versteckt wurde.


## Nachtrag 0.99.63: gleiche Herz- und Ausdauerzeichen

Das Kampf-HUD zeichnet im Spielerpanel dieselbe 10-Herzen-Reihe wie das Welt-HUD (volle,
halbe und leere Herzen aus `hp/maxHp`) und einen Ausdauerring um das Ausdauerzeichen; die
Zahlenzeilen `HP` und `Stamina` bleiben fuer bestehende Tests und Lesbarkeit erhalten. Die
Panelhoehe ist `fs * 8.2`, damit Herzreihe, Ring und Texte nicht ueberlappen; das Layout
bleibt in allen getesteten Groessen (bis 360 px Breite) im Bild. Keine Neugestaltung, keine
neuen Menues. Geprueft durch `tests/combat_hud.py` (61/61) und `tests/phase_09963.py`.
