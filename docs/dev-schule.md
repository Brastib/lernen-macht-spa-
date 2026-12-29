# Dev-Schule – zuerst lesen

C#-Ausbildung von null bis zum Profi: 32 Kapitel, 245 Lektionen, 907 Aufgaben, davon 356 zum Selberprogrammieren. Kapitel 1–19 sind die Grundausbildung (der Reihe nach), 20–32 die Vertiefungen (öffnen mit ihren Voraussetzungen). Zu finden unter Lernen → Ausbildung. Unabhängig von den Fach-Kursen.

## Dateien
- `js/dev/schule.js` Seiten und Runden · `js/dev/aufgaben.js` Aufgaben, Schritt-Ansicht, Editor · `js/dev/stand.js` Rechnung (Wiederholung, Wochenziele) · `js/dev/dev.css`
- `tools/dev/inhalt/NN.txt` Lehrstoff, `plus.txt` Vergleiche, Fehler und Merksätze zu Kapitel 1–6 → `python3 tools/dev/bauen.py` → `js/dev/kurs.json` (nie von Hand ändern)
- `bauen.py` lässt jedes Beispiel und jede Aufgabe mit dem echten Compiler laufen (`tools/dev/pruefer`), rechnet die Antworten selbst aus und bricht bei Fehlern ab.
- Lernstand: Datenbank `meta`, id `devschule` (steht in der Sicherung).

## Vertiefungen, Themenkarte, Labor (seit v758)
- **193 Themen** stehen in `tools/dev/themen.py` (`KARTE`). `bauen.py` bricht ab, wenn ein Thema keine Lektion mit eigenem Programmieren hat. In der App: Themenkarte (Startseite), Stufen: kommt noch → gelernt → Wissen → Verständnis → Anwendung → Meisterschaft.
- Kapitelkopf `# Titel | Untertitel | Pfad | 11,13` = braucht Kapitel 11 und 13 (`k.p`, `k.v` in kurs.json, dort ab 0 gezählt). „Hier weitermachen“ setzt `st.kap`.
- **Meistern**: Ohne eigenes Programm bleibt eine Lektion höchstens „gut“ (`OHNE_CODE`, Vermerk `st.g`), auf dem Weg steht dann „Code offen“.
- **Weniger Ankreuzen**: höchstens eine Ankreuz-Frage je Lektion, in der Wiederholung zuletzt. Jede Wiederholung endet mit einem Programm, jeder Kapitel-Test enthält eins (Vertiefungen zwei, je 3 Versuche).
- Eigene Lösungen: `meta` id `devloesungen`, zu sehen im Blatt der Lektion.
- **Labor** `js/dev/labor.js` + `tools/csharp/Labor.cs`: Schritte für eigenen Code, Code-Reviewer (feste Regeln), Wörter/Baum/Zwischencode, Vergleich zweier Lösungen (Zeit, Speicher).
- **Studio-Aufträge** `js/dev/auftraege.js`: 20 Aufträge, je einer pro Lektion mit Kasten „Im Studio“ (`u `). Die App prüft sie selbst, geschafft steht in `st.au`. Neue Lektion mit `u ` braucht einen Auftrag und eine Lösung in `tests/dev/auftrag_loesungen.mjs`.

## Messen und Wissensprofil (seit v759, Phase 1 des Lerntrainers)
- **Protokoll**: `meta` id `devprotokoll`, eine Zeile je Antwort (`eintrag` in `js/dev/wissen.js`): Minute, Lektion, Art, Ergebnis, Versuche, Hilfe, Sekunden, Sicherheit, Ort, Fehlerart, Aufgabe. Ab 4000 Zeilen werden die ältesten 1000 je Lektion zusammengezählt (`P.alt`). Alter Fortschritt aus `st.q` wird einmal übernommen (`ausAltem`).
- **Profil** wird immer aus dem Protokoll gerechnet, nie extra gespeichert. Prozente sind gemessen, „sicher/teilweise/unsicher“ ist geschätzt (`schaetze`: letzte Ergebnisse, ab 80 % sicher, ab 50 % teilweise, unter 3 Antworten keine Aussage). Erkannt, selbst erinnert und programmiert zählen getrennt. Transfer wird noch nicht geprüft und steht auch so da.
- **„Wie sicher bist du dir?“**: etwa jede dritte Aufgabe, vor dem Ergebnis, abschaltbar (`st.sicherAus`). Ändert nichts an Stufen und Punkten.
- **Start- und Standortprüfung**: 12 Aufgaben, die Hälfte Programme, alle 28 Tage. Aufgaben nur in `tools/dev/inhalt/pruefung.txt` → `python3 tools/dev/pruefung.py` → `js/dev/pruefung.json`. Sie kommen nie zum Üben, zeigen keine Lösung und ändern weder Stufen noch Stolpersteine. Jede hat 3 Fassungen.
- Format `pruefung.txt`: `@lektion`, dann `> ` (Ausgabe eintippen) oder `% ` (Programmieren), Platzhalter `§name§`, `m ` Pflicht, `< ` Eingaben, danach drei Zeilen `= a=… ; b=…`.
- **Seite „Mein Wissen“** `js/dev/diagnose.js`, erreichbar über die Startseite.

## Planer, Gedächtnis, vier Stufen (seit v760, Phase 2 des Lerntrainers)
- **Voraussetzungen**: `tools/dev/voraus.py` sagt für jede Lektion, worauf sie direkt aufbaut (`l.v` in kurs.json). `bauen.py` bricht ab, wenn eine Voraussetzung fehlt oder auf dem Weg noch nicht sicher dran war. Neue Lektion = neue Zeile dort.
- **Planer** `js/dev/planer.js`: Nutzen je Aufgabe = Vergessen + zuletzt falsch + fehlender Nachweis + Stolperstein + Bedeutung für die nächsten Lektionen (`GEWICHT`), minus Eintönigkeit. Baut Wiederholung (`runde`, `themen`), die Fragen in neuen Lektionen (`vorLektion`) und den Vorschlag auf der Startseite (`naechster`). Jede Aufgabe trägt ihren Grund (`grund`), „Andere Aufgabe“ tauscht sie, „Etwas anderes“ zeigt alle Möglichkeiten.
- Wackelt eine Voraussetzung, kommt sie vor der neuen Lektion (`voraus`). Höchstens einmal am Tag, „Trotzdem weiter“ geht immer (`st.vorab`).
- **Gedächtnis** `js/dev/gedaechtnis.js` (`st.gd`): Haltbarkeit je Lektion. Die feste Tabelle plant, das eigene Modell rechnet mit. Es übernimmt ab 40 Abrufen mit Pause, wenn es klar besser vorhersagt (3 Standardfehler, mindestens 2 %), und gibt wieder ab, wenn nicht mehr. In der Simulation spart es kaum Wiederholungen, es ist also eine Feinheit, kein Wundermittel.
- **Vier Stufen** (`stufe` in wissen.js): 1 Wissen (3-mal richtig, 2 Tage, einmal ohne Vorgaben), 2 Verständnis (2 Lese-Aufgaben ohne Hilfe), 3 Anwendung (2 Programme ohne Hilfe, 7 Tage Abstand; gibt es nur eins, dann dasselbe nochmal), 4 Meisterschaft (Standortprüfung, fremder Fehler, 21 Tage, Begründung; das Letzte kommt mit Phase 5, bis dahin ist 3 das Höchste). Ein Fehler senkt keine Stufe, 3 von 4 falsch schon. Grenzwerte sind ein Vorschlag, keine Studie.
- **Vorhersage-Aufgaben** (`vorhersagen` in varianten.js): „Was gibt das Programm aus?“ aus Beispielen und aus schon gelösten Aufgaben. Die Ausgabe hat der Compiler beim Bauen berechnet. Ungelöste Aufgaben werden nie verraten.

## Fehler-DNA (seit v761, Phase 3 des Lerntrainers)
- **Drei Ebenen**: Symptom (die falsche Antwort) → Fehlerart (`fehler.js`) → Denkfehler (52 Stück). Rechnung in `js/dev/dna.js`, Stand in `st.dna[id]` = `z` (leer = nur Spuren, frage, ja, weg), `s` Spuren, `p` Schritt, `bel` Belege.
- **Vom Verdacht zum Beweis**: Eine Antwort, die genau zu einem Denkfehler passt, oder Hinweise aus 2 verschiedenen Aufgaben ergeben nur einen Verdacht. Dann kommt „Drei kleine Fragen“, ohne den Verdacht zu nennen und mit Auflösung erst am Ende. Erst zwei passende Antworten bestätigen ihn.
- **Trainingspfad**: Verstehen → nach 1 Tag selbst anwenden → nach 3 Tagen Kontrolle mit neuen Werten. Alle drei richtig = überwunden. Kommt er wieder, beginnt der Verdacht neu.
- **Flüchtigkeit** (`st.fl`): Fehler in einem sicheren Thema, im zweiten Versuch und binnen 90 Sekunden selbst behoben. Zählt nicht als Schwäche.
- Geplante Runden streuen höchstens zwei Denkfehler-Aufgaben ein (`denkExtra`), damit auch Denkfehler auffallen, die sonst keine Aufgabe zeigt.
- **`tools/dev/inhalt/denkfehler.txt`** → `python3 tools/dev/denkfehler.py` → `js/dev/denkfehler.json`: `@id | Satz | Lektion | Fehlerarten | Spuren`, `d ` warum man so denkt, `r ` wie es ist, `b ` Merkhilfe, dann 3 Aufgaben: `: Namen`, Code mit `§name§`, `f ` Antwort des Denkfehlers (`{{…}}` wird gerechnet), `e ` Erklärung, drei Zeilen `= Werte` (Nachfrage, Training, Kontrolle). Der Compiler rechnet die richtige Antwort aus. Das Skript bricht ab, wenn der Denkfehler auch richtig wäre.
- **`tools/dev/inhalt/gruende.txt`**: Grund für jede falsche Antwort beim Ankreuzen (`id | Grund | Grund #denkfehler`). `bauen.py` bricht ab, wenn einer fehlt. Neue `? `-Aufgabe = neue Zeile dort.
- `q.g` in kurs.json: falsche Ausgabe → Zeile, die dafür anders aussehen müsste („Deine Antwort käme heraus, wenn Zeile 3 so aussähe“).
- Simulation (`test_dna.mjs`, erdachte Lernende, keine echten): 58 von 60 Denkfehlern gefunden, im Mittel nach 6 Runden. Ohne Denkfehler, aber mit 20 % Zufallsfehlern: 3 falsche Funde bei 40 Lernenden.

## Verstehen (seit v762, Phase 4 des Lerntrainers)
Rechnung `js/dev/verstehen.js`, Zeichnung `js/dev/speicher.js`, Inhalte `js/dev/verstehen.json`. Keine eigene Lernwelt: Alles läuft durch dieselbe Runde, dasselbe Protokoll und denselben Planer.
- **Was wäre, wenn?** (`wenn`): eine geänderte Zeile, vorhersagen, was passiert. Daten `q.wn` in kurs.json = `[Zeile, neue Zeile, Art, Wirkung, neue Ausgabe]`, Wirkung `x` anders, `g` gleich, `a` Absturz, `c` startet nicht. `bauen.py` hat beide Fassungen laufen lassen. Zu ungelösten Programmier-Aufgaben kommt nie eine Frage (würde die Lösung verraten).
- **Speicherbild** (`bild`): Stack, Heap und Pfeile. `Spur.Bild` in `tools/csharp/Schritte.cs` schreibt je Schritt `[Stapel, Heap]` mit, eine Zahl als Wert ist die Nummer eines Objekts. Die Fragen leitet `bildFragen` aus dem Unterschied zweier Schritte ab. Für eigenen Code: Labor oder „Schritt für Schritt“, Umschalter „Speicherbild“. Texte stehen zur Übersicht direkt in der Variable, obwohl sie Objekte sind. Wartende Methoden zeigen den Stand beim Aufruf.
- **Warum-Kette**: 3 bis 5 Fragen, jede tiefer, am Ende eigene Worte mit Checkliste (`st.worte`, wird nicht bewertet).
- **Begriffs-Duell** (`zuordnen`): 6 Fälle zuordnen, danach ein Programm mit der richtigen Wahl.
- **Aus dem Kopf**: eine gelöste Aufgabe nochmal, ohne Tipp und Lösung. Der Startcode fällt weg, außer er enthält Werte, die nicht im Auftrag stehen, oder ist ein ganzes Gerüst (`kopfStart`).
- **Erklär deinen Code** (`mein`): Fragen zum eigenen Programm aus der Schritt-Ansicht, auch über „Fragen dazu“ nach einer gelösten Aufgabe.
- **Stufe 2** braucht jetzt zusätzlich eine vorhergesagte Änderung, ein Speicherbild, ein Duell oder erklärten eigenen Code. Wer die alte Stufe 2 hatte, behält sie (`P.vx`).
- **Inhalte ändern**: `tools/dev/inhalt/warum.txt`, `duell.txt`, `bild.txt` (Format oben in `tools/dev/verstehen.py`) → `python3 tools/dev/verstehen.py -v`. Der Test achtet darauf, dass die richtige Antwort nicht die längste ist.
- **C#-Laufzeit neu gebaut**: `CSHARP` in sw.js hochzählen. Unveränderte Dateien übernimmt `csharpUebernehmen`, neu geladen wird nur der Rest (dieses Mal 1,2 von 27 MB).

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

## Aufgaben-Fabrik (Phase 5, ab 2.63)
Rechnung `js/dev/fabrik.js`, Inhalte `js/dev/fabrik.json` (aus `tools/dev/inhalt/blind.txt` und `entscheiden.txt`, gebaut mit `python3 tools/dev/fabrik.py`).
- **Neue Aufgabe** (`kombi`): Quelle + Filter + Umbau + Ergebnis, gewürfelt nur aus Gelerntem. Jeder Baustein hat C# und dieselbe Rechnung in JavaScript. `guete()` verwirft Aufgaben, bei denen ein Baustein oder eine Grenze keinen Unterschied macht. `fabrik.py` vergleicht bei jedem Bauen 600 Stück mit dem echten Compiler.
- **Blind Coding** (`blind`): 22 ausgearbeitete Aufträge, danach auch gewürfelte. Nur das erste Beispiel ist zu sehen, von den anderen Tests nur der Name. „Test zeigen“ zählt als Hilfe.
- **Rückwärts** (`rueck`): 3 bis 4 Beispiele, die Regel findet man selbst. Passt sie bei einem geheimen Test nicht, kommt der als Beispiel dazu. Falsch raten zählt nicht als Stolperstein.
- **Begründen**: 38 ausgearbeitete Entscheidungen (`begruenden`: wählen, dann 2 gute Gründe von 4), sonst aus den Ankreuz-Fragen (`widerlegen`: zu jeder falschen Antwort der passende Einwand). Zu allen 193 Themen gibt es etwas.
- **Hilfe ausblenden**: `hilfe()` gibt 0, 1 oder 2. Ab dem ersten eigenen Programm kommt der Tipp erst nach einem Versuch, ab Stufe 3 ist der Editor leer (Gerüste bleiben). Ging es zuletzt schief, ist alles wieder da. „Hilfe dazuholen“ geht immer und zählt wie ein Tipp.
- **Stufe 4**: neue Aufgabe ohne Hilfe, fremder Fehler, eins davon frühestens 21 Tage nach dem ersten Mal, eine Entscheidung begründet. Bei 134 Themen (z. B. SQL, Shader) kann die Fabrik nichts Neues würfeln. Dort zählt ein Programm aus dem Kopf (`kopf`). Das zeigt weniger als eine wirklich neue Aufgabe.
- „Aufgabe unklar?“ sortiert die Bauart aus (`st.unklar`). `st.fab` merkt sich die letzten 60 Bauarten, `st.vs['blind.…']` und `st.vs['warumwahl.…']`, was wann dran war. Kennzeichen neuer Aufgaben: `q.frisch` (nicht `neu`, das ist bei `wenn` die geänderte Zeile).
- **Güte der Tests**: `python3 tools/dev/guete.py` baut Fehler in alle Musterlösungen ein und zeigt, welche kein Test bemerkt. Durchgesehene Ausnahmen stehen in `inhalt/harmlos.txt`.

## Üben mit Spaß (Startseite)
- **Knobel-Aufgaben** `js/dev/varianten.js`: macht aus vorhandenen Aufgaben drei neue Arten. `puzzle` (Zeilen ordnen, falsche bleiben übrig; andere richtige Reihenfolgen zählen, weil das Programm wirklich läuft), `werte` („Sei der Computer“, aus der Schritt-Ansicht `q.p` oder frisch erzeugt), `detektiv` (ein eingebauter Fehler, `q.b`).
- `q.b` entsteht beim Bauen: `tools/dev/mutanten.py` baut Fehler in richtige Programme ein, der Compiler prüft, ob wirklich etwas schiefgeht.
- Sie kommen in jeder Lektion (eine), in der Wiederholung (bis zu 2), beim gezielten Üben (`gezielt()` in fehler.js, etwa 40 %) und einzeln über die Startseite. `st.va` merkt sich, was wann dran war.
- **Bosse** `js/dev/boss.js`: ein Boss je Kapitel, offen, sobald alle Lektionen gemacht sind (vor oder nach dem Test). 12 Kraft, 3 Herzen; Schaden 1 bis 3 je nach Aufgabe. Freiwillig, `st.boss = { Kapitel: Tag }`.
- **Extra-Lektionen**: Ab 3,5 Punkten bei einer Schwäche kommt eine eigene Lektion auf den Weg (`st.extra`, höchstens 2 offen, frühestens 3 Tage nach der letzten). Ab 60 % richtig gilt sie als geschafft.
- **Roboter-Mine** `js/dev/roboter.js`, Level in `roboterlevel.js`, Roboter in C# `cs/roboter.cs`. 8 Techniken, 31 Level, Trainings-Stollen aus der größten Schwäche (`TRAINING`), Freie Mine. Fehler dort zählen mit (`st.w`). Stand in `st.m`.
- **Spiele-Studio**: siehe `docs/spiele-studio.md`. Schreibfehler und Abstürze in eigenen Skripten zählen ebenfalls mit.

## Sandbox und Spicker (`js/dev/spicker.js`)
Sandbox = freies C#-Projekt im Code-Bereich (`sandbox: true`). Der Knopf „Spicker“ steht in jedem C#-Projekt des freien Editors, nie in Aufgaben oder Tests. Er zeigt nur gelernte Lektionen, oben „Passt gerade“ (letzter Fehler, aktuelle Zeile). Muster in `tools/dev/inhalt/spick.txt`: `@lektion`, dann Code (wird geprüft) oder `@lektion !` für reinen Text. „Einfügen“ setzt using nach oben und Klassen ans Ende.

## Format der Inhalte
`# Kapitel | Untertitel` · `## id | Lektion` (Projekte: id mit `p-`) · `---` neue Karte · ``` Code · `i ` Stell dir vor · `x ` Typischer Fehler · `k ` Merksatz · `w ` Am PC · `u ` Im Studio (braucht einen Studio-Auftrag) · „```text“ Block ohne Prüfung · „```s“ Muster für den Spicker
- `mehr.txt`: `@lektion` + weitere Aufgaben für ältere Lektionen
- `bauen.py --teil --nur=20,21` prüft nur diese Kapitel und schreibt nichts
- `? ` Auswahl: `+ ` richtig, zweimal `- ` falsch
- `> ` Ausgabe eintippen (Antwort wird berechnet)
- `_ ` Lücke `[[richtig|auch richtig]]`, `~ a, b, c` drei falsche (oder mit ` ¦ ` getrennt)
- `= ` Zeilen ordnen, höchstens 5
- `* ` Zeile mit Schreibfehler, `*r ` Absturz, `*l ` Denkfehler: Zeile mit `//!` markieren
- `% ` Programmieren: Startcode, Lösung, `< a ; b` Eingaben je Test, `m Regex | Hinweis` Pflicht im Code
- `! ` Erklärung oder Tipp (immer nötig)

## Tests
`python3 tests/dev/test_academy.py` (Vertiefungen, Themenkarte, Labor, Tests mit Programmieren) · `test_auftraege.py` (Lösung zu jedem Studio-Auftrag) · `test_inhalt_app.py` (jedes Beispiel und jede Lösung in der App, ca. 10 Min.). Einzeln laufen lassen, gleichzeitig werden sie zu langsam.
`python3 tests/dev/test_varianten.py` (Knobel-Aufgaben, Bosse, Extra-Lektion) · `test_roboter.py` (jede Musterlösung in jedem Stollen) · `test_studio.py` (Engine und Oberfläche)
`node tests/dev/test_planer.mjs` (Gedächtnis, Voraussetzungen, Stufen, Planer, Simulationen) · `python3 tests/dev/test_planer.py` (in der App)
`node tests/dev/test_fabrik.mjs` (Würfeln, Stufe 4, Hilfe) · `python3 tests/dev/test_fabrik.py` (in der App, spielt jede Begründung durch)
`node tests/dev/test_verstehen.mjs` (Vorhersagen, Speicherbild, Ketten, Duelle) · `python3 tests/dev/test_verstehen.py` (in der App) · `python3 tests/csharp/test_uebernahme.py` (Offline-Speicher der Laufzeit)
`node tests/dev/test_dna.mjs` (Denkfehler, Gründe, Simulation) · `python3 tests/dev/test_dna.py` (Nachfrage bis Kontrolle in der App)
`node tests/dev/test_wissen.mjs` (Protokoll, Profil, Prüfungswahl) · `python3 tests/dev/test_diagnose.py` (Mein Wissen, Startprüfung, Sicherheits-Frage)
`node tests/dev/test_stand.mjs` (simuliert Lernende über 60 Wochen) · `python3 tests/dev/test_dev.py` (Browser)

## Offen
iPad/Safari ungetestet. Ideen aus dem Ausbauplan, noch nicht gebaut: Code-Golf, automatische Tests bei GitHub.
