# Voxel City – Technik und Übergabe

Stadtbau-Spiel in der Lern-App. Vorlage: Erzbomber (Bedienung, Farben, Symbole). Inhalt: MASTER.md V6.1, aus C#/Burst nach JavaScript und WebGL2 übertragen. Prüfstand: `PROGRESS.md`.

## Dateien (`js/city/`)
| Datei | Aufgabe |
|---|---|
| `spiel.js`, `stadt.css` | Oberfläche, Fingergesten, Hauptschleife, Aufruf `city(fx, player)` |
| `sicht.js` | Grafik-Ablauf: Schatten, Szene in HDR-Puffer, Leuchten, fertiges Bild; Leute, Fahrzeuge, Gras, Fahnen, Blick ins Haus |
| `shader.js` | alle Shader (Muster je Material, Fensterräume, Pfützen, Schnee, Wasser, Himmel, Niederschlag, Nachbearbeitung) |
| `wetter.js` | Farben von Sonne, Mond und Himmel, Wind, Blitze, Regenbogen, Jahreszeiten fürs Bild |
| `welt.js` | Chunks 32³, Nachladen, zwei Detailstufen, Strahl zum Antippen, Trümmer |
| `netz.js`, `netz-worker.js` | Flächen zusammenfassen (Greedy Meshing) im Hintergrund |
| `dag.js` | Verdichtung ruhender Chunks (SVO-DAG), Lauflängen für Spielstände |
| `raster.js` | Straßenraster, Grundstücke, Ampeln, Wege |
| `bauplan.js`, `material.js` | Gebäudearten, Bauphasen, Voxel-Baupläne, Farben |
| `sim.js` | Spielkern: Bau, Material, Lieferkette, Immobilien, Kredit, Feuer, Wetter, Zeit |
| `bewohner.js`, `verkehr.js`, `aufzug.js` | Leute, Fahrzeuge, Aufzüge |
| `geld.js`, `kommando.js`, `speicher.js` | ganze Cent, geprüfte Befehle, Spielstände mit Sicherungskopie |
| `ton.js` | alle Geräusche und Musik live berechnet |

## Regeln
- `sim.js` und alles darunter kennt keine Grafik und läuft auch in Node. Alles Gespeicherte liegt in `Stadt.S`.
- Jede Spieleraktion geht durch `Zentrale.sende`. Nie `S` aus der Oberfläche ändern (Ausnahme: Technik-Knöpfe).
- Schritte höchstens 0,05 s. Zufall nur über `Stadt.zufall()`.
- Neue Datei: in `sw.js` eintragen. Spielstand-Format ändern: `VERSION` in `sim.js` hoch, `migriere` ergänzen.
- Neues Gebäude: Eintrag in `ARTEN` und Form in `bauplan.js`, Karte in `KAT` (`spiel.js`).

## Licht, Wetter, Wind
- `S.wx`: `regen`, `schnee`, `nebel`, `wind`, `wolken`, `nass`, `decke` (liegender Schnee), alle 0 bis 1 und immer weich. `Stadt.jahr` 0 bis 4 (Frühling, Sommer, Herbst, Winter), je `JAHRTAGE` Spieltage. Schnee fällt nur im Winter.
- Jeder sichtbare Blitz meldet `Z.melde('blitz', { x, z })`.
- Materialien haben eine Art (`material.js`, Kopfzeile). Die Art bestimmt Muster und Verhalten im Shader. Neue Materialien nur hinten anhängen.
- Laternen rechnet der Shader aus dem Straßenraster (`laterne`). Wer die Masten in `fest_` verschiebt, muss die vier Punkte dort anpassen.
- Mischpuffer `blend`: Deckkraft über 1 heißt weicher Lichtkegel am Boden.
- Grafik-Schalter (Mehr): Automatisch, Schön, Sparsam. `Sicht.regle` senkt erst Schärfe, dann Effekte (`STUFEN`), und nimmt das zurück, wenn es nichts bringt.
- Ohne HDR-Puffer läuft alles mit 8 Bit weiter (`hdr`), nur mit schwächerem Leuchten.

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
- **Grenzen:** 560 Einwohner, 324 Grundstücke, etwa 70 Fahrzeuge.
