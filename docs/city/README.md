# Voxel City – Technik und Übergabe

Stadtbau-Spiel in der Lern-App. Vorlage: Erzbomber (Bedienung, Farben, Symbole). Inhalt: MASTER.md V6.1, aus C#/Burst nach JavaScript und WebGL2 übertragen. Prüfstand: `PROGRESS.md`.

## Dateien (`js/city/`)
| Datei | Aufgabe |
|---|---|
| `spiel.js`, `stadt.css` | Oberfläche, Fingergesten, Hauptschleife, Aufruf `city(fx, player)` |
| `sicht.js` | Grafik-Ablauf: Schatten, Szene in HDR-Puffer, Leuchten, fertiges Bild; Gras, Fahnen, Blick ins Haus |
| `szene.js` | Alles Bewegliche je Bild: Wege, Sitz- und Arbeitsplätze, Baustellen, Windrad, Rauch, Feuer; `statisch` wird nur bei Änderungen neu gefüllt |
| `figuren.js` | Modelle: Bewohner (Haltungen, Berufe), Hund, Autos, Laster, Rettung, Kran, Bagger |
| `ausstattung.js` | Feine Teile an Häusern, Schilder, Parks, Straßenmöbel, Baustellen, Möbel und Einrichtung je Stockwerk |
| `shader.js` | alle Shader (Muster je Material, Fensterräume, Pfützen, Schnee, Wasser, Himmel, Niederschlag, Nachbearbeitung) |
| `wetter.js` | Farben von Sonne, Mond und Himmel, Wind, Blitze, Regenbogen, Jahreszeiten fürs Bild |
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
| `klang.js` | Klang-Werkstatt: berechnet jedes Geräusch als fertige Aufnahme, in mehreren Fassungen |
| `musik.js` | ein eigenes Lied als Noten, sieben Fassungen (Gewänder), Instrumente, Aufbau in Teilen von 8 Takten |
| `klang-worker.js` | rechnet Geräusche und Musik im Hintergrund |
| `ton.js` | Mischpult: Busse, 32 Stimmen, Raumklang, Schleifen, Überblendung |
| `regie.js` | entscheidet, was wann klingt (Verkehr, Wetter, Leute, Baustellen, Musiklage) |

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

## Spielgefühl (Stadtplanung)
- **Kreislauf:** Gebiet malen, Häuser entstehen von selbst (kostenlos, ohne Material), Leute ziehen ein, zahlen Steuern, brauchen Strom, Wasser, Arbeit, Läden und Dienste. Zufriedene Häuser wachsen: Einfamilienhaus, Mietshaus, Hochhaus und Laden, Supermarkt, Bürohaus. Bei schlechter Laune ziehen alle aus.
- **Zeit:** Ein Monat (Abrechnung) = 60 s Spielzeit (`MONAT`), ein Tag bleibt 600 s. Bauzeit mal 0,55. Fehlt Material länger als 10 s, kommt es per Eilkauf.
- **Stellschrauben:** `RAENGE`, `RANGGELD`, `DIENSTE`, `LEITER`, `REGELN` und die Formel in `rechne()`. Ziel ist ein neuer Rang nach etwa 2, 4, 8 und 20 Minuten bei 1-fachem Tempo.
- Alles Gespeicherte liegt in `S.plan`. Alte Stände bekommen es beim Laden, Gebäude der Stadt werden dabei zu Gebieten.
- **Fehlt gegenüber Cities: Skylines:** Straßen selbst legen, Buslinien mit Haltestellen, Müll, Bezirke, mehr als 324 Grundstücke.

## Klang
- **Grundsatz (Vorbild Erzbomber):** alles aus einem Guss. Eine Tonart (D-Dur, Töne D E F# A H), ein Tempo (92), ein Lied, ein Raum, eine Höhengrenze. Es klingt nur, was man sieht oder selbst getan hat. Lieber ein Geräusch weniger.
- Neues Geräusch: Eintrag in `K` (`klang.js`), nur aus `ton_`, `bumm`, `staub`, `holz` und `folge` gebaut, in `regie.js` benutzen, in `AUDIO_LICENSES.md` nennen. Der Zielpegel im Eintrag gleicht die Lautstärke an.
- Neue Musiklage: kein neues Stück, sondern ein Gewand in `LAGEN` (`musik.js`). Alle Gewänder laufen auf derselben Uhr (`T0` in `ton.js`), der Wechsel blendet an derselben Stelle des Lieds über.
- Antwort auf den Spieler: `ton.sfx(id)`, sofort. Geschehen in der Stadt: `regie.stadt(id, x, z)`, höchstens eines je halbe Sekunde, rastet auf Sechzehntel der Musik ein. Dauerklang: `ton.dauer(name, id, laut)`.
- Die Regie liest `wx.wind`, `wx.schnee`, `Z.jahr` und das Ereignis `blitz`.

## Prüfen
`node --test tests/city/klang.test.mjs` · Klang in der App messen: `node tests/city/klang-browser.mjs`

`node --test tests/city/city.test.mjs` · in der App: `python3 -m http.server 8123`, dann `node tests/city/browser.mjs` · Bericht: `node tests/city/bericht.mjs`

## Was gegenüber der MASTER.md fehlt oder anders ist
- **Bilder je Sekunde auf echtem iPhone:** noch nicht gemessen. Die Schärfe passt sich selbst an.
- **Online zu zweit:** noch nicht gebaut. Fertig ist nur der Kern, der Befehle prüft und getrennt speichert.
- **Grafikkarten-Meshing (20 µs):** geht in WebGL2 nicht. Ersatz: Hintergrund-Worker.
- **Mikro-Voxel (2,5 cm):** nicht gebaut.
- **110+ Tondateien (CC0):** bewusst ersetzt durch 44 berechnete Klänge in 80 Fassungen und ein eigenes Lied in sieben Fassungen (der Nutzer fand die über 100 Klänge zusammengewürfelt), daher keine fremden Lizenzen (`AUDIO_LICENSES.md`). Echte Aufnahmen klingen bei Stimmen und Tieren natürlicher.
- **Weiche Überblendung der Detailstufen:** fehlt, Nebel verdeckt den Wechsel.
- **Agenten, Wellen, Sperrdateien (K1 bis K13):** nicht als Dateien angelegt. Ein Worker hat alles gebaut, nie mehr als zwei.
- **Grenzen:** etwa 1.100 Einwohner, 324 Grundstücke, etwa 70 Fahrzeuge.

## Modelle ansehen

`node tests/city/schau.mjs <Ordner> [haeuser hinten innen leute autos bau deko] [stunde=22]` legt jedes Modell einzeln auf Bilderbögen (Server auf 8123 nötig). Nach jeder Änderung an Modellen bei Tag und Nacht ansehen. Weiße Schrift nachts höchstens Leuchtwert 1,3, sonst überstrahlt sie.

## Stadtleben (Vorbild: Erzbomber)
- **`stadtleben.js`** (ohne Grafik, `S.leben`, einmal je Sekunde `sekunde()`): Buslinien, Müllabfuhr, Streife und Ladendiebe, Reaktionen, Sprüche, Bürgerpost. **`wagen.js`** zeichnet Bus, Müllwagen, Haltestelle, Müllsäcke.
- **Gehen ohne Ineinanderlaufen** (`bewohner.js`): Jeder hält sich rechts (`spur` = seitlicher Versatz zur Gehwegmitte), geht um Stehende herum und überholt Langsame. `enge()` kennt Laternen, Bänke und Eimer (Tabelle `ENG`, gehört zu `strasse()` in `ausstattung.js`: beide zusammen ändern). `trenne()` schiebt Berührungen auseinander, nie auf die Fahrbahn. Nach 3 s Gedränge höchstens 1 s durchlässig (ERR-INT-02). Durch eine Haustür geht alle 0,4 s nur einer. Im Park und in Räumen hat jeder seinen festen Platz (`szene.js`).
- Gemessen mit 611 Leuten über einen Spieltag: Anteil der Leute draußen, die näher als 0,5 Voxel an jemandem stehen, vorher 31,8 %, jetzt unter 0,6 %.
- **Tätigkeiten** `N.akt`: 1 reden (mit `N.mit`), 2 zuschauen, 4 jubeln, 5 auf den Bus warten. `N.wo` 6 = im Bus. `spruch(i)` richtet sich nach Wesen, Tätigkeit und echter Lage der Stadt.
- **Busse**: ein Busbahnhof trägt 2 Linien, je Linie 2 bis 10 Haltestellen und bis zu 5 Busse. `fahrplan()` entscheidet, ob sich der Bus lohnt. **Müll**: `b.muell` 0 bis 100, ab 60 sinkt die Laune; bis zum Rang „Kleinstadt“ hilft die Nachbarstadt. **Bürgerpost**: `FRAGEN`, jede mit Folgen für Geld und Laune.
- Fehlt noch: Straßen selbst legen, Bezirke, größere Karte.
