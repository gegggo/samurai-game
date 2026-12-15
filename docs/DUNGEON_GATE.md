# Dungeon-Eingang: Vergessenes Heiligtum (0.99.55)

Der Dungeon-Eingang steht nicht mehr im Dorf. Er liegt auf einem Nordhügel vor Hinode
(Region 0), rund 24 Kacheln nördlich der Dorfmitte und damit außerhalb von Häusern,
Straßen und NPC-Routen.

## Aufbau

- `dungeon_gate`: eigener, begehbarer Steinbogen mit dunklem Durchgang, Stufen und
  rotem Torii-Rahmen. Kein Menüobjekt, keine solide Wand.
- `ruinhouse`: verfallenes Heiligtum hinter dem Bogen.
- zwei `ruinwall`-Reste, zwei steinerne `pillar`-Laternen, ein Torii-Paar mit `lintel`
  als Vorplatz.
- Der Bereich wird mit `clearRect` von Bäumen und Felsen freigehalten.
- Der Kartenmarker heißt `poi_dungeongate` (EN: Forgotten Shrine Gate, DE: Vergessenes
  Schrein-Tor).

## Kollision und Erreichbarkeit

Der Bogen selbst ist nicht solide; der Vorplatz und der Durchgang sind begehbar. Die
Ruine und die Pfeiler sind solide, umrahmen den Platz aber so, dass der Weg zum Bogen
frei bleibt. Der Auslöser `SW.World.dungeonGate` liegt direkt vor dem Durchgang.

## Darstellung

- Lite: eigener 2D-Steinbogen mit Schatten, Stufen, Torii-Rahmen und dunklem Portal.
- Pixel: derselbe Vektoraufbau, damit der Ort in beiden Browser-Stilen lesbar ist.
- 3D: `dungeon_gate` wird über `S_KIND` als `gate_arch`-Modell gebaut (Höhe aus
  `SW.SCALE.house.gate_arch`).

## Test

`tests/dungeon_gate.py` prüft Abstand zum Dorf, Land/Straße, Umgebung, Begehbarkeit,
Kartenmarker und das 3D-Bogenmodell.
