# Grubenfest in der Lern-App (5.7, 22.12.2026)

Die Party- und Turnier-App „Grubenfest“ (17 Spiele, Turnier, Random Chaos) liegt fertig gebaut in `grubenfest/` und läuft im Vollbild-iframe (`js/grubenfest.js`). Einstieg: Spiele, große Kachel „Grubenfest“. Zurück: Hauptmenü von Grubenfest, „Zur Lern-App“. Geht auch allein unter `/grubenfest/`.

- **Quellcode:** nicht hier, sondern im Claude-Artefakt „Grubenfest“ (dort `STATUS.md` zuerst lesen). `grubenfest/grubenfest.js` nie von Hand ändern.
- **Aktualisieren:** im Quellprojekt `node tools/app.mjs <Lern-App>/grubenfest`, dann hier Version hochzählen (`js/app.js` und `sw.js`).
- **Offline:** eigener Speicher `lernapp-grubenfest` in `sw.js`, bleibt über App-Updates erhalten. Spiel, Aussehen und Schrift werden beim ersten Öffnen gespeichert, jedes Musikstück beim ersten Abspielen. Steht mit Absicht nicht in `FILES`, sonst lädt jeder beim Update 11 MB mehr.
- **Spielstand:** localStorage `grubenfest:…`, pro Gerät und Browser. Kein Abgleich zwischen Geräten; Sicherung in den Einstellungen von Grubenfest.
- **Touch:** Tippen geht überall. Spiele, in denen jeder ein eigenes Gerät braucht, zeigen Stick und A/B/X/Y (ein Mensch: ganzer Bildschirm, zwei Menschen: je eine Hälfte). Die Leiste unten ist antippbar, „Knöpfe“ blendet die Tasten ein und aus. Mehr als zwei Menschen brauchen dort Controller über Bluetooth.
- **Musik:** Kevin MacLeod, CC BY 4.0. Die Nennung in den Einstellungen („Musik und Lizenz“) ist Pflicht und muss drin bleiben.
