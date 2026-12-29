# Aufbau der App (seit dem Neubau 1.0, 23.12.2026) – zuerst lesen

- **Leiste** `#nav` (index.html), gebaut in `js/nav.js` (`AREAS`, `drawNav`, `navBadge`, `viewArea`): links mit Text (ab 1000 px), schmal (700–999 px), unten (Handy). Unterseiten ordnet `VIEW_AREA` einem Bereich zu; „Zurück“ führt dorthin.
- **Bereiche** in `js/app.js`, `renderLibrary(nr)`: heute, faecher („Lernen“ mit Fächern und Kursen), planer, werkzeuge, spiele. Seite wird fertig gebaut und dann auf einmal gezeigt; `renderNr` verhindert Durcheinander bei schnellem Tippen. **Einstellungen**: `renderSettings()`.
- **Gestaltung** `app.css` (zuletzt geladen): Farben, Schrift, Leiste, Karten, Spiele. Schrift Atkinson Hyperlegible Next (gut unterscheidbare Buchstaben, wegen LRS). Ältere Stile für Unterseiten: `style.css`, `design.css`, `ordnung.css`.
- **Spiele**: `js/katalog.js` ist die einzige Liste (GAMES = Duelle, SOLO = Rekorde, LISTE = Kategorie und Arten: s allein, c Computer, d zu zweit, t Team). `js/spiele.js` = Seite, `js/spieler.js` = „Wer spielt?“, `js/games.js` = Ablauf (`starte(art)`), Turnier, Tic-Tac-Toe, Windflug, Papierflieger. Titelbilder: `img/spiele/`.
- **Voxel City** (`js/city/`, Doku `docs/city/README.md`): Stadtbau-Spiel mit eigener Voxel-Engine, geladen erst beim Öffnen. Tests in `tests/city/`.
- **C#** (Code-Bereich, `js/code.js`): `js/csharp.js` (Anzeige, Tipps), `js/csharp-worker.js` (läuft abgetrennt), `vendor/csharp` (.NET 10 + Compiler, 27 MB, erst beim ersten Start geladen, eigener Speicher `CSHARP` in `sw.js`). Quelle und Bau: `tools/csharp/bauen.sh`, danach `CSHARP` hochzählen. `Console` ist eine eigene Klasse (`Konsole.cs`); `ReadLine` wartet über `csharp-eingabe` in `sw.js`. Tests: `tests/csharp/test_csharp.py`.
- **Dev-Schule** (`js/dev/`, Doku `docs/dev-schule.md`): eigene C#-Ausbildung mit Wochenzielen, unabhängig von `js/course.js`. Inhalt in `tools/dev/inhalt/*.txt`, danach `tools/dev/bauen.py`.
- **Neues Spiel**: Eintrag in GAMES und/oder SOLO, Zeile in LISTE, Datei in `sw.js`.
- **Tests und Stand**: `tests/app/test_app.py`, `docs/testbereit.md` (zuerst lesen). Einführung, Feedback, Rechtliches: `js/info.js`.
- **Version**: `APP_VERSION` in `js/app.js` und `VERSION` in `sw.js` gleich hochzählen. Intern zählt es ab 600 weiter, angezeigt wird 1.0 (601 = 1.1).
- Alles nur auf Deutsch.
- **Spielezentrale** (`js/zentrale.js`): zeigt alle Spiele aus `SPIELE` und `FEST` (`js/katalog.js`) mit jedem Modus; Panzer-Modi kommen aus `js/tankdata.js`. Neues Spiel im Katalog = automatisch drin. Neuer Modus in Grubenfest = Zeile in `FEST` ergänzen.
- **Profilbilder**: `js/avatare.js` (24 eigene SVGs, gespeichert als ein Zeichen ab U+E100; alte Emojis gehen weiter). Neue nur hinten anhängen.
- **Grubenfest online**: `js/festnetz.js`, `js/festhost.js`, `js/festgast.js`, `fest.css`, `worker/relay`, siehe `docs/grubenfest.md`.
- **Online**: `js/zentrale.js` (Lobby), `js/online.js` (Freunde, Räume, Suche), `js/ice.js` (TURN), `js/mirror.js` (Gast sieht das Spiel des Gastgebers). „Verbindung prüfen“ im Menü testet Vermittlung, Server und TURN wirklich. Auf localhost wird nie in die echte Weltrangliste geschrieben. Test mit eigenem Vermittler: localStorage `ppPeerHost` = `localhost:9000`.
