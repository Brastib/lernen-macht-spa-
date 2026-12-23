# Voxel City – Technik und Übergabe

Stadtbau-Spiel in der Lern-App. Vorlage: Erzbomber (Bedienung, Farben, Symbole). Inhalt: MASTER.md V6.1, aus C#/Burst nach JavaScript und WebGL2 übertragen. Prüfstand: `PROGRESS.md`.

## Dateien (`js/city/`)
| Datei | Aufgabe |
|---|---|
| `spiel.js`, `stadt.css` | Oberfläche, Fingergesten, Hauptschleife, Aufruf `city(fx, player)` |
| `sicht.js` | Grafik: Voxel, Schatten, Licht, Regen, Nacht, Leute, Fahrzeuge, Blick ins Haus |
| `welt.js` | Chunks 32³, Nachladen, zwei Detailstufen, Strahl zum Antippen, Trümmer |
| `netz.js`, `netz-worker.js` | Flächen zusammenfassen (Greedy Meshing) im Hintergrund |
| `dag.js` | Verdichtung ruhender Chunks (SVO-DAG), Lauflängen für Spielstände |
| `raster.js` | Straßenraster, Grundstücke, Ampeln, Wege |
| `bauplan.js`, `material.js` | Gebäudearten, Bauphasen, Voxel-Baupläne, Farben |
| `sim.js` | Spielkern: Bau, Material, Lieferkette, Immobilien, Kredit, Feuer, Wetter, Zeit |
| `planung.js` | Stadtplanung: Gebiete, Nachfrage, Wachstum, Zufriedenheit, Strom, Wasser, Dienste, Steuern, Regeln, Ränge, Stadtfunk, farbige Karten |
| `planer.js` | Bedienung dazu: Gebiete malen, Karten, Steuern, Verlauf, Feuerwerk |
| `zusatzbau.js` | Windrad, Kraftwerk, Wasserturm, Polizeiwache |
| `bewohner.js`, `verkehr.js`, `aufzug.js` | Leute, Fahrzeuge, Aufzüge |
| `geld.js`, `kommando.js`, `speicher.js` | ganze Cent, geprüfte Befehle, Spielstände mit Sicherungskopie |
| `ton.js` | alle Geräusche und Musik live berechnet |

## Regeln
- `sim.js` und alles darunter kennt keine Grafik und läuft auch in Node. Alles Gespeicherte liegt in `Stadt.S`.
- Jede Spieleraktion geht durch `Zentrale.sende`. Nie `S` aus der Oberfläche ändern (Ausnahme: Technik-Knöpfe).
- Schritte höchstens 0,05 s. Zufall nur über `Stadt.zufall()`.
- Neue Datei: in `sw.js` eintragen. Spielstand-Format ändern: `VERSION` in `sim.js` hoch, `migriere` ergänzen.
- Neues Gebäude: Eintrag in `ARTEN` und Form in `bauplan.js`, Karte in `KAT` (`spiel.js`).

## Spielgefühl (Stadtplanung)
- **Kreislauf:** Gebiet malen, Häuser entstehen von selbst (kostenlos, ohne Material), Leute ziehen ein, zahlen Steuern, brauchen Strom, Wasser, Arbeit, Läden und Dienste. Zufriedene Häuser wachsen: Einfamilienhaus, Mietshaus, Hochhaus und Laden, Supermarkt, Bürohaus. Bei schlechter Laune ziehen alle aus.
- **Zeit:** Ein Monat (Abrechnung) = 60 s Spielzeit (`MONAT`), ein Tag bleibt 600 s. Bauzeit mal 0,55. Fehlt Material länger als 10 s, kommt es per Eilkauf.
- **Stellschrauben:** `RAENGE`, `RANGGELD`, `DIENSTE`, `LEITER`, `REGELN` und die Formel in `rechne()`. Ziel ist ein neuer Rang nach etwa 2, 4, 8 und 20 Minuten bei 1-fachem Tempo.
- Alles Gespeicherte liegt in `S.plan`. Alte Stände bekommen es beim Laden, Gebäude der Stadt werden dabei zu Gebieten.
- **Fehlt gegenüber Cities: Skylines:** Straßen selbst legen, Buslinien mit Haltestellen, Müll, Bezirke, mehr als 324 Grundstücke.

## Prüfen
`node --test tests/city/city.test.mjs` · in der App: `python3 -m http.server 8123`, dann `node tests/city/browser.mjs` · Bericht: `node tests/city/bericht.mjs`

## Was gegenüber der MASTER.md fehlt oder anders ist
- **Bilder je Sekunde auf echtem iPhone:** noch nicht gemessen. Die Schärfe passt sich selbst an.
- **Online zu zweit:** noch nicht gebaut. Fertig ist nur der Kern, der Befehle prüft und getrennt speichert.
- **Grafikkarten-Meshing (20 µs):** geht in WebGL2 nicht. Ersatz: Hintergrund-Worker.
- **Mikro-Voxel (2,5 cm):** nicht gebaut.
- **110+ Tondateien (CC0):** ersetzt durch berechnete Klänge, daher keine fremden Lizenzen.
- **Weiche Überblendung der Detailstufen:** fehlt, Nebel verdeckt den Wechsel.
- **Agenten, Wellen, Sperrdateien (K1 bis K13):** nicht als Dateien angelegt. Ein Worker hat alles gebaut, nie mehr als zwei.
- **Grenzen:** etwa 1.100 Einwohner, 324 Grundstücke, etwa 70 Fahrzeuge.
