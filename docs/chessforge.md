# Chessforge in der Lern-App (5.94, 23.12.2026)

Schach-Roguelike in 3D. Liegt fertig gebaut als eine Datei in `chessforge/index.html` und läuft im Spielfenster als iframe (`openForge` in `js/games.js`). Einstieg: Startseite, Reiter Games, große Kachel „Chessforge“, oder Alle Spiele, „Allein spielen“. Geht auch allein unter `/chessforge/`.

- **Quellcode:** nicht hier, sondern im eigenen Projekt (TypeScript, Three.js). `chessforge/index.html` nie von Hand ändern.
- **Aktualisieren:** im Quellprojekt `npm run build`, `Chessforge.html` hierher als `chessforge/index.html` kopieren, Version hochzählen (`js/app.js` und `sw.js`).
- **Offline:** eigener Speicher `lernapp-chessforge` in `sw.js`, bleibt über App-Updates erhalten. Wird beim ersten Öffnen gespeichert (knapp 6 MB). Steht mit Absicht nicht in `FILES`.
- **Spielstand:** localStorage `chessforge.…`, pro Gerät und Browser. Nicht in der Sicherung der Lern-App enthalten.
- **Lizenzen:** three.js (MIT), Grenze Gotisch und Alegreya Sans (SIL OFL 1.1). Die Texte stehen am Ende der Datei. Modelle, Klänge und Musik sind selbst gemacht.
