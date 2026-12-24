# Stand Pre-Beta (Version 2.54, 24.12.2026) – Statusdatei

**Noch nicht testbereit für fremde Schüler.** Erst die roten Punkte klären.

## Geprüft (nur Chromium am Rechner, kein echtes iPad, iPhone oder Android)
`python3 tests/app/test_app.py`: 77 Prüfungen (iPad quer/hoch, Handy, PC): Einführung, Hauptbereiche ohne Querscrollen,
neue Fenster, Feedback-Datei, Sicherung und Wiederherstellen, kaputte Sicherungen, keine Weltrangliste ohne Ja.
Einmalig von Hand-Skript: 73 Spielkacheln öffnen ohne Programmfehler (nicht durchgespielt); App startet offline.

## Ampel
- GRÜN: Start, Navigation, Sicherung/Wiederherstellen (Fächer, Blätter, Textfelder), Offline-Start, Einführung, Feedback-Datei.
- GELB (nicht oder nur oberflächlich geprüft): Scannen, Pencil, PDF, Noten, Planer, Lernkarten, Kurse, Rechner, Spiele, Online/Mehrspieler, lokale KI, Teilen-Menü auf iPad.
- ROT: Datenschutz/Impressum/Zustimmung der Eltern unvollständig; Online spielen mit Fremden ohne Melden/Blockieren; Weltrangliste ohne Löschen.

## Offen vor dem Test mit Fremden
1. OFFEN-Angaben in `js/info.js` (Anbieter, Anschrift, Kontakt, Alter, Eltern-Zustimmung), Texte rechtlich prüfen lassen.
2. „Gegner suchen“ / Online für Minderjährige: abschalten oder Zustimmung davor?
3. Versteckte Troll-Funktionen (Kniffel, Karo-Billard: Taste ^ bzw. lange drücken) und der Profilname „Jöhl“: für Tester gewollt?
4. Worker: Löschen aus der Weltrangliste; `/score` und `/turn` haben keine Mengenbegrenzung, `/turn` gibt jedem Aufrufer TURN-Zugang (Kosten möglich).
5. Inhalte aus Schulbüchern und Arbeitsblättern in den Kursen (Reli, Deutsch): dürfen die weitergegeben werden?
6. Echte Geräte: `Einstellungen → Testliste` auf iPad, iPhone, Android durchgehen.
7. Vertretungsplan: Tester bräuchten eigenen Server mit eigenem Login. Nie deinen Schlüssel weitergeben.
8. Alte Sicherungsdateien (vor 2.54) enthalten den Schulportal-App-Schlüssel, falls eingerichtet: nicht weitergeben.

## Sicherheit, nur teilweise untersucht
Nicht vollständig geprüft: alle `innerHTML`-Stellen, Online-Spiegelung (Gast-Ansicht Grubenfest ist ein Fenster ohne sandbox, filtert aber Skripte), Worker `relay`.

## Veröffentlichen
1. `git fetch`, auf aktuellem `main` aufsetzen. 2. `APP_VERSION` (js/app.js) und `VERSION` (sw.js) gleich hochzählen.
3. `python3 tests/app/test_app.py`. 4. Pull Request nach `main`, mergen → GitHub Pages. 5. Auf dem iPad Version prüfen.
