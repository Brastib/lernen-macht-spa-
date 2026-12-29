# Dev-Schule – zuerst lesen

C#-Ausbildung von null bis fortgeschritten: 19 Kapitel, 104 Lektionen, 468 Aufgaben. Zu finden unter Lernen → Ausbildung. Unabhängig von den Fach-Kursen.

## Dateien
- `js/dev/schule.js` Seiten und Runden · `js/dev/aufgaben.js` Aufgaben, Schritt-Ansicht, Editor · `js/dev/stand.js` Rechnung (Wiederholung, Wochenziele) · `js/dev/dev.css`
- `tools/dev/inhalt/NN.txt` Lehrstoff, `plus.txt` Vergleiche, Fehler und Merksätze zu Kapitel 1–6 → `python3 tools/dev/bauen.py` → `js/dev/kurs.json` (nie von Hand ändern)
- `bauen.py` lässt jedes Beispiel und jede Aufgabe mit dem echten Compiler laufen (`tools/dev/pruefer`), rechnet die Antworten selbst aus und bricht bei Fehlern ab.
- Lernstand: Datenbank `meta`, id `devschule` (steht in der Sicherung).

## Regeln
- Falsch beantwortete Aufgaben kommen am Ende der Runde nochmal. Jede Lektion mischt bis zu 3 ältere Fragen ein.
- Wiederholung je Thema: Stufe 0–6 mit 1, 2, 5, 12, 25, 50, 90 Tagen Abstand. Fehler: morgen wieder.
- Wochenplan (montags neu): Zeit pro Woche, letzte Woche, Trefferquote, fällige Themen, schwächstes Thema.
- Kapitel endet mit Test (ab 70 %). Überspringen per Test (ab 80 %), Übersprungenes wird später nachgeprüft.
- Lektions-ids nie ändern, daran hängt der Fortschritt. Aufgaben nur hinten anhängen.

## Fehler gezielt üben (`js/dev/fehler.js`, Test `tests/dev/test_fehler.mjs`, `test_gezielt.py`)
- 22 Schwächen (ARTEN). Erkannt aus Compiler-Nummer, Absturz, Endlosschleife oder dem Vergleich der Ausgabe, sonst aus dem Thema der Aufgabe (`w` in kurs.json, vergeben in `tools/dev/themen.py`).
- Ab 2 Fehlern einer Art in einer Runde (auch Fehlversuche in einer Programmier-Aufgabe) übt die nächste Aufgabe genau das. Ab 3 kommt davor eine kurze Erklärung. Höchstens 3 je Art, 6 je Runde.
- Quelle: passende Aufgabe der Runde vorziehen → ungesehene aus gelernten Lektionen → frisch erzeugte (NEU, 30 Erzeuger mit Zufallswerten).
- Über Runden hinweg: `st.w`, Punkte halbieren sich in 10 Tagen. Ab 2 „Stolperstein“ auf der Startseite, ab 3 Aufwärm-Aufgabe vor der nächsten Lektion; Werkstatt bevorzugt passende Aufgaben.

## Buch
„Schrödinger programmiert C#“, 4. Auflage (Regler oben rechts → „Ich habe das Buch“, `st.buch`). Buch-Aufgaben (`js/dev/buch.js`, Test `tests/dev/test_buch.mjs`): lesen, dann Fragen zum Abschnitt. Die Stufe (`st.b.stufe`, 0–6) bestimmt 2 bis 12 Seiten und 3 bis 10 Fragen: ab 80 % richtig eine Stufe länger, unter 60 % kürzer, unter 40 % dieselbe Stelle einmal nochmal. Obergrenze nach eingestellter Zeit. Sie wechseln sich mit den Lektionen ab und sind ein Wochenziel. Knopf „15 Min. keine Buch-Aufgaben“: solange kommen keine von selbst, danach automatisch wieder. In `themen.py` stehen nur Kapitel- und Seitenzahlen und eigene Kurznamen, keine Texte aus dem Buch.

## Sandbox und Spicker (`js/dev/spicker.js`)
Sandbox = freies C#-Projekt im Code-Bereich (`sandbox: true`). Der Knopf „Spicker“ steht in jedem C#-Projekt des freien Editors, nie in Aufgaben oder Tests. Er zeigt nur gelernte Lektionen, oben „Passt gerade“ (letzter Fehler, aktuelle Zeile). Muster in `tools/dev/inhalt/spick.txt`: `@lektion`, dann Code (wird geprüft) oder `@lektion !` für reinen Text. „Einfügen“ setzt using nach oben und Klassen ans Ende.

## Format der Inhalte
`# Kapitel | Untertitel` · `## id | Lektion` (Projekte: id mit `p-`) · `---` neue Karte · ``` Code · `i ` Stell dir vor · `x ` Typischer Fehler · `k ` Merksatz
- `? ` Auswahl: `+ ` richtig, zweimal `- ` falsch
- `> ` Ausgabe eintippen (Antwort wird berechnet)
- `_ ` Lücke `[[richtig|auch richtig]]`, `~ a, b, c` drei falsche (oder mit ` ¦ ` getrennt)
- `= ` Zeilen ordnen, höchstens 5
- `* ` Zeile mit Schreibfehler, `*r ` Absturz, `*l ` Denkfehler: Zeile mit `//!` markieren
- `% ` Programmieren: Startcode, Lösung, `< a ; b` Eingaben je Test, `m Regex | Hinweis` Pflicht im Code
- `! ` Erklärung oder Tipp (immer nötig)

## Tests
`node tests/dev/test_stand.mjs` (simuliert Lernende über 60 Wochen) · `python3 tests/dev/test_dev.py` (Browser)

## Offen
iPad/Safari ungetestet. Ideen: Zeichenfläche für eigene Spiele, eigene Projekte in den Weg einbauen, weitere Kapitel (Web, Unity vertieft).
