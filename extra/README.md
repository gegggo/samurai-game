# extra/

Diese Dateien werden vom laufenden Spiel nicht geladen. Sie liegen hier, damit der
Spiel-Code und die ausgelieferten Assets übersichtlich bleiben. Nichts in diesem
Ordner ist Teil des Service-Worker-Caches, der Startseite oder der 3D-Welt.

- `models/` – Quell- und Testdateien, die nur beim Bauen gebraucht werden (`torii.sculta`).
- `exports/` – Test-Screenshots (`pickup.png`; entsteht bei `tests/pickup_regression.py`).
- `tests/` – alter 3D-Prototyp (`3d-test.html`, `scene_smoke.py`), ersetzt durch `3d/js/world3d.js` und `tests/world099_regression.py`.
- `old/` – nicht mehr geladene Altdateien (`js/engines.js`, `js/sw.js`, alte `gitignore.txt`).

Diese Dateien bleiben im Repo, damit frühere Arbeit und Tests nachvollziehbar
bleiben. Zurückholen: Datei mit `git mv extra/... <alter Pfad>` an ihren alten Ort legen.
