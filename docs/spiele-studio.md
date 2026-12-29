# Spiele-Studio – zuerst lesen

Kleine 2D-Engine in der Dev-Schule. Malen, Level bauen, Dingen Funktionen geben, C#-Skripte schreiben, spielen. Befehle heißen wie in Unity 6.

## Dateien (`js/dev/`)
- `studio.js` Oberfläche (Übersicht, Szene, Malen, Code, Spielen) · `studio.css`
- `studiolauf.js` macht aus dem Projekt C#-Code, startet ihn, zeichnet die Bilder, schickt Tasten
- `cs/engine.cs` Nachbildung von Unity: GameObject, MonoBehaviour, Rigidbody2D, Kollision mit Rechtecken, Coroutinen, Input, Camera, TMP_Text, SceneManager, PlayerPrefs …
- `bausteine.js` fertige Funktionen. Jede ist ein normales Skript; `public`-Felder werden zu Reglern
- `spielvorlagen.js` Beispielspiele · `pixel.js` Farben und Bilder (auch für Mine und Bosse)

## So läuft es
Eigene Skripte stehen im erzeugten Code ganz vorn, darum stimmen die Zeilennummern in Fehlern. Danach kommen Bausteine, Szene, Engine. Die Engine schreibt jedes Bild als Text mit Farbe 99 (`csharp.js` → `ui.roh`) und liest Tasten über `liveCsharp`. Dafür war kein neuer Bau von `vendor/csharp` nötig.
Dinge ohne Funktionen sind Kacheln: einmal gezeichnet, Kollision über ein Gitter. So laufen auch Level mit 600 Kacheln flüssig.
Kommt 4 Sekunden kein Bild, gilt das als Endlosschleife.

## Anders als in Unity
Kollision nur mit Rechtecken · Auslöser melden sich auch ohne Rigidbody2D · `Destroy` wirkt sofort · `Input.mousePosition` erst mit `ScreenToWorldPoint` benutzen · nur eine Szene · `Ton` und `Nachricht` gibt es nur hier.

## Gespeichert
Datenbank `meta`, id `devstudio`: `{ projekte: [...] }` (steht in der Sicherung).

## Offen
iPad/Safari ungetestet. Ideen: mehrere Szenen, eigene Töne, Spiel mit Freunden teilen, Export für Unity.

## Aufträge der Dev-Schule
`js/dev/auftraege.js`: `p.auftrag` = Lektions-id, `p.lief` = lief seit der letzten Änderung mindestens 2 Sekunden ohne Fehler. `pruefe(p)` gibt `[[Schritt, geschafft?], …]`. Test: `python3 tests/dev/test_auftraege.py`.
