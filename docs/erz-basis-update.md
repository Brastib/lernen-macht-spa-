# Erzbomber 5.1 – Wunschliste vom 22.12.2026 (Stand hier pflegen, zuerst lesen)
Basis: „Soldatenbasis“, aber mit Finanzamt-Leuten.
- [x] B  Finanzamt-Basis: Zaun, Tor, Wachtürme, Kaserne, Antreteplatz, Fahrzeuge, Fahnen, Leute mit Tagesablauf
- [x] 1  Menschen stecken in Dingen (Köpfe in Autos, Arme in Bussen, Beine beim Basketball)
- [x] 2/6 Autos mit mehr Details
- [x] 3  Hintergrund: Zugtunnel steckt im Berg, Siedlungen stecken im Berg und sind Copy-and-paste
- [x] 4  Einsatzkräfte und Ausrüstung sauber und cool
- [x] 5  Tag/Nacht steuert Menschen: abends nach Hause, kein Basketball, weniger Essen gehen, Läden zu
- [x] 7  Häuser nicht nur zur Mitte gerichtet; keine 2–3 Bäckereien und Kinos
- [x] 8  Gullydeckel: normale Größe, weniger, nie mehrere beieinander
- [x] 9  Nichts steckt ineinander
- [x] 10 Gras wächst bis zu einer Grenze, Rasenmäher mähen
- [x] 11 Bäume schöner, verlieren Laub, Laub wird weggeräumt
- [x] 12 Autos mit Tätigkeit fahren rechts ran
- [x] 13 Raser und Rotfahrer, Polizei hält sie an
- [x] 14 Pommesladen wird Dönerladen
- [x] 15 Animationen besser, Läden groß ausbauen und gut erkennbar

## Stand 5.1 (Version 510)
- Neue Dateien: `js/erzbasis.js` (Basis, Hubschrauber, Schießstand), `js/erzalltag.js` (Laub, Gras/Mäher, Ladenschluss, Raser/Polizei, Taxi, Streife). Modelle in `tools/city_voxel.py` ab „5.1“.
- Straßen: `c.geparkt` = steht am Bordstein, `c.vorbei` = fährt daran vorbei, `c.sperr` = niemand darf vorbei, `c.eile`/`c.rot` = Raser/Rotfahrer, `c.blau` = Einsatzfahrt.
- Zeiten: `spaet()` 0 Tag, 1 Abend, 2 Nacht; Ladenschluss je Laden in `ZU`.
- Gras: Höhenkarte 160×160 (`GRAS.tex`), wächst in 7 Minuten bis 1, Mäher setzt auf 0. Wird nicht gespeichert.
- `b_fries` heißt intern weiter so, ist aber der Dönerladen.
- Noch offen: Bildrate auf echten Geräten; nur Post, Bus, Taxi und Polizeikontrollen halten am Rand (Laster nicht).
- Reset (`wipe`) muss jedes Feld neu setzen, das später dazukommt (S.sturz fehlte in 5.0 → Spiel fror ein). Test: neuer Stand gegen zurückgesetzten Stand vergleichen.
