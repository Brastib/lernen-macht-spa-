# Grubenfest in der Lern-App (5.7, 22.12.2026)

Die Party- und Turnier-App „Grubenfest“ (17 Spiele, Turnier, Random Chaos) liegt fertig gebaut in `grubenfest/` und läuft im Vollbild-iframe (`js/grubenfest.js`). Einstieg: Spiele, große Kachel „Grubenfest“. Zurück: Hauptmenü von Grubenfest, „Zur Lern-App“. Geht auch allein unter `/grubenfest/`.

- **Quellcode:** nicht hier, sondern im Claude-Artefakt „Grubenfest“ (dort `STATUS.md` zuerst lesen). `grubenfest/grubenfest.js` nie von Hand ändern.
- **Aktualisieren:** im Quellprojekt `node tools/app.mjs <Lern-App>/grubenfest`, dann hier Version hochzählen (`js/app.js` und `sw.js`).
- **Offline:** eigener Speicher `lernapp-grubenfest` in `sw.js`, bleibt über App-Updates erhalten. Spiel, Aussehen und Schrift werden beim ersten Öffnen gespeichert, jedes Musikstück beim ersten Abspielen. Steht mit Absicht nicht in `FILES`, sonst lädt jeder beim Update 11 MB mehr.
- **Spielstand:** localStorage `grubenfest:…`, pro Gerät und Browser. Kein Abgleich zwischen Geräten; Sicherung in den Einstellungen von Grubenfest.
- **Touch:** Tippen geht überall. Spiele, in denen jeder ein eigenes Gerät braucht, zeigen Stick und A/B/X/Y (ein Mensch: ganzer Bildschirm, zwei Menschen: je eine Hälfte). Die Leiste unten ist antippbar, „Knöpfe“ blendet die Tasten ein und aus. Mehr als zwei Menschen brauchen dort Controller über Bluetooth.
- **Musik:** Kevin MacLeod, CC BY 4.0. Die Nennung in den Einstellungen („Musik und Lizenz“) ist Pflicht und muss drin bleiben.

## Online spielen (2.51, 24.12.2026)

Jeder spielt auf seinem eigenen Gerät, auch in verschiedenen Netzen. Das Bundle `grubenfest/grubenfest.js` bleibt unverändert, alles kommt von außen über `window.__gf`. Ein neuer Stand von Grubenfest geht also ohne Anpassung mit, solange `__gf` (SPIELE, U, I, store, V, lauf) gleich bleibt.

- **Einstieg:** Grubenfest-Menü „Online spielen“, Spielezentrale „Grubenfest online“, oder Link `#fest=CODE`. Bis zu 5 Gäste.
- `js/festnetz.js`: Verbindung. Erst direkt (PeerJS), sonst Weiterleiter (`worker/relay`, WebSocket auf Port 443). Beide Wege gleichzeitig möglich.
- `js/festhost.js`: Gastgeber. Jeder Gast ist ein Gerät `netz0` … in `I.devs` und ein Spieler in der Lobby. Schickt das 3D-Bild (WebCodecs VP8 oder H.264, sonst JPEG, passt sich der Leitung an) und die Oberfläche als HTML.
- `js/festgast.js`: Gast. Zeigt beides, schickt Tippen, Malen, Stick und Tasten. HTML wird gesäubert, Skripte laufen nie. Musik spielt der Gast selbst ab, Effekte hört nur der Gastgeber.
- **Geheimes:** `geheimnis()` und `sichtFuer()` in festhost.js. Wer etwas nicht sehen darf, bekommt es gar nicht geschickt; auch der Bildschirm des Gastgebers wird abgedeckt. Neue Spiele mit Geheimem müssen `geheim: true` (Party) oder einen Dialog mit „… schaut hin!“ / „Geheimakte …“ benutzen, sonst sehen es alle.
- **Weiterleiter einrichten:** `worker/ANLEITUNG.md`, letzter Teil. Ohne ihn geht nur die Direktverbindung.
- **Tests:** localStorage `ppPeerHost`, `zRelay` (Adresse), `festWeg` (`relay` oder `direkt` erzwingen).
- **Geprüft (nur Chromium, simulierte Geräte):** Beitritt über beide Wege, Wechsel auf den Weiterleiter ohne Vermittlung, 2 Gäste, Chamäleon, Stille Post mit Malen, Wer bin ich, Untergrund, Schach, Rift Runners, Würfelkönig, Wiederverbinden. **Nicht geprüft:** echte Geräte, Safari, echte verschiedene Netze, Bildrate mit echter Grafikkarte, ganze Partien.
- **Direkt zu einem Spiel (2.52):** `openGrubenfest({ online, ziel: { spiel, opts } })`, benutzt von der Spielezentrale. Liste der Spiele und Modi: `FEST` in `js/katalog.js`. Nach neuen Spielen oder Modi in Grubenfest dort ergänzen.
