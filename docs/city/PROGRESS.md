# Voxel City: Stand der Prüfungen (2026-12-23)

Von `tests/city/bericht.mjs` aus echten Läufen geschrieben, nicht von Hand ändern.

**48 bestanden, 5 laufen, erreichen das Ziel der MASTER.md aber nicht ganz, 0 Fehler.**

| Fall | Was | Ergebnis | Messwert | Einschränkung |
|---|---|---|---|---|
| TC-CORE-01 | Stadt nach dem Laden Voxel für Voxel gleich | bestanden | 36 Grundstücke, Prüfsumme gleich |  |
| ERR-CORE-01 | Altes Gebäude ohne Unterlagen wird Deko statt Absturz | bestanden |  |  |
| ERR-CORE-02 | Fehlendes Material wird Magenta | bestanden |  |  |
| TC-BUILD-01 | Wohnhaus läuft durch Phase 0 bis 8 bei 4-fachem Tempo | bestanden | Phasen 0 1 2 3 4 5 6 7 8 |  |
| TC-BUILD-02 | Ohne Ziegel hält Phase 4 an und macht danach genau dort weiter | bestanden | Halt bei 41.4 % |  |
| ERR-BUILD-01 | Abbruch in Phase 5: Lieferungen storniert, 50 % zurück, Grundstück leer | bestanden |  |  |
| ERR-BUILD-02 | Zwei Bauten auf demselben Grundstück: genau einer gewinnt | bestanden |  |  |
| ERR-BUILD-03 | Speichern und Laden mitten in Phase 3 | bestanden |  |  |
| TC-INT-01 | Bürohaus hat Stockwerke mit freiem Innenraum zum Hineinschauen | bestanden | 5 Stockwerke. Dach und Decken blendet die Grafik aus, im Browser angesehen |  |
| TC-INT-02 | Aufzug: der Reihe nach, nie zu voll, Türen nur im Stand | bestanden |  |  |
| ERR-INT-01 | Abriss mit Leuten im Aufzug und oben: alle stehen sicher draußen | bestanden |  |  |
| ERR-INT-02 | Zwei Leute blockieren sich: nach 3 s kurz durchlässig | bestanden |  |  |
| ERR-INT-03 | Kamera kann nicht unter die Stadt | bestanden | Grenzen im Code. Mit echten Gesten im Browser geprüft: tests/city/browser.mjs |  |
| TC-RE-01 | Kaufen, renovieren, vermieten, ein Monat | bestanden | Wert 15.940,80 $ auf 25.647,84 $ |  |
| ERR-RE-01 | Kauf ohne Geld wird abgelehnt, kein Überlauf | bestanden |  |  |
| ERR-RE-02 | Mieter zahlt nicht: Mahnung, Räumung, wieder frei | bestanden |  |  |
| ERR-RE-03 | Doppelklick auf Kaufen bucht nur einmal ab | bestanden |  |  |
| TC-NPC-01 | 24-Stunden-Ablauf mit allen Stationen, Bedürfnisse im Rahmen | bestanden | Bedürfnisse zwischen 5 und 100 |  |
| ERR-NPC-01 | Wohnung und Arbeit abgerissen: suchen neu, kein Absturz | bestanden |  |  |
| ERR-NPC-02 | Kein Weg: drei Versuche, dann Haustür und Eintrag | bestanden |  |  |
| ERR-NPC-03 | 8-faches Tempo rechnet dieselben kleinen Schritte wie 1-fach | bestanden | 80 s Spielzeit, Prüfsumme gleich |  |
| TC-SAFE-01 | Brand: Notruf, Feuerwehr, Löschen, Schaden nach Formel | bestanden | gelöscht nach 14 s, Zustand 94 % |  |
| 14.6.1 | Brennbarkeit: Holz 1, Kunststoff 1,5, Beton 0, Metall 0,1 | bestanden |  |  |
| ERR-SAFE-01 | Zwei Brände, ein Fahrzeug: der erste Ruf zuerst | bestanden |  |  |
| ERR-SAFE-02 | Blaulicht steht 15 s im Stau und fährt dann vorbei | bestanden | stand 20 s, dann vorbei |  |
| 14.7.1 | Geld nur in ganzen Cent | bestanden |  |  |
| TC-ECO-01 | Lieferkette geht in jedem Schritt auf | bestanden | hergestellt 145, geliefert von außen 190, verkauft 239 |  |
| ERR-ECO-02 | Preis bleibt zwischen 1 und 5.000 $, überteuert kauft niemand | bestanden |  |  |
| ERR-ECO-03 | Kredit ohne Geld: Warnung, Zinsen, Versteigerung | bestanden |  |  |
| TC-TRAF-01 | 40 Fahrzeuge in der Stadt: kein Stillstand | bestanden | 250 Fahrten in 10 Minuten, längster Stand 43 s, neue Route nach 60 s: 0-mal |  |
| ERR-TRAF-01 | Zwei Laster, ein Ladeplatz: einer lädt, einer wartet mit Warnblinker | bestanden |  |  |
| ERR-TRAF-02 | Mehr als 5 s neben der Spur: zurückgesetzt | bestanden |  |  |
| TC-ENV-01 | Sonne zu Regen: Nässe braucht mindestens 2 s, Nacht kommt | bestanden | Regen voll nach 2.5 s, Straße nass nach 8.3 s |  |
| ERR-ENV-01 | 10 Wetterwechsel in 2 s: kein Springen | bestanden |  |  |
| ENV-WETTER | Schnee, Nebel und Wind: weich, im Rahmen, Schnee bleibt liegen und taut | bestanden | Schneedecke nach 80 s voll, im Regen nach 30 s weg |  |
| ENV-JAHR | Vier Jahreszeiten, Schnee nur im Winter, alter Spielstand bekommt die neuen Wetterfelder | bestanden |  |  |
| ENV-TEMPO | Grafik passt sich an: langsam wird einfacher, feste 30 Bilder bleiben schön | bestanden | Gerechnet mit gestellten Bildzeiten, nicht auf einem Handy gemessen |  |
| TC-SYS-01 | Speichern, schließen, laden: alles gleich und läuft gleich weiter | bestanden | 13 KB |  |
| ERR-SYS-01 | Kaputter Stand: Sicherungskopie. Alter Stand 3.0: umgewandelt, zweimal gleich | bestanden |  |  |
| TC-SYS-02 | Dauerlauf mit 500 Leuten, Nacht und Regen (nur Spielkern) | Ziel nicht ganz erreicht | 560 Leute, 66 Fahrzeuge, 10 Minuten Spielzeit: Mittel 0.45 ms, 99 % unter 1.20 ms je Schritt, Speicher 8 auf 9 MB | Nicht der volle Test: 10 statt 60 Minuten, höchstens 70 statt 150 Fahrzeuge, Bilder je Sekunde auf einem echten iPhone sind hier nicht messbar |
| TC-SYS-03 | Kommandos: 10 je Sekunde, alles geprüft, Protokoll | Ziel nicht ganz erreicht | Regeln, Grenze und Protokoll geprüft | Nur der prüfende Kern. Ein echtes Online-Spiel zu zweit gibt es noch nicht |
| 14.10.4 | Einzel- und Mehrspieler-Stände getrennt | bestanden |  |  |
| TC-CLEANUP-01 | Jede Ausfuhr wird irgendwo benutzt | bestanden |  |  |
| TC-CLEANUP-02 | Doppelter Code unter 3 % | bestanden | 1 von 1269 langen Zeilen doppelt |  |
| TC-CLEANUP-03 | Alle Dateien stehen in der Offline-Liste, keine fehlt | bestanden |  |  |
| TC-ENGINE-01 | Netz bauen: Zeit und Einsparung | Ziel nicht ganz erreicht | 228 µs je Chunk, 53 % weniger Flächen | Ziel 20 µs und 80 % ist für Grafikkarten-Rechenprogramme gedacht. Die gibt es in WebGL2 nicht, hier rechnet ein Hintergrund-Worker |
| TC-ENGINE-02 | 1000 Chunks in Bewegung nachladen (ohne Grafik) | bestanden | 1001 Chunks, 99 % unter 7.6 ms, längster Schritt 9.6 ms, alles auf einem Kern |  |
| TC-ENGINE-03 | SVO-DAG: verlustfrei und klein | Ziel nicht ganz erreicht | 94.5 % kleiner als roh (3607 Byte je Chunk, RLE 2951) | Ziel 95 % knapp verfehlt |
| TC-ENGINE-04 | 500 Leute: Rechenzeit je Schritt | bestanden | 0.156 ms je Schritt (Ziel 2 ms) |  |
| TC-ENGINE-05 | Grobe Stufe in der Ferne deckt dieselbe Fläche | Ziel nicht ganz erreicht | 20 % der Daten der feinen Stufe | Der Wechsel wird durch Nebel und Abstand verdeckt, aber nicht weich überblendet |
| TC-ENGINE-06 | 1000 Körper fallen und stoßen an | bestanden | 0.14 ms auf einem Kern, im Fallen gemessen |  |
| TC-ENGINE-07 | Eigenbau-Voxel speichern und laden | bestanden | 80 Voxel gleich |  |
| BROWSER | In der App mit echten Fingertipps: bauen, hineinschauen, Person, Gesten, speichern | bestanden | Chromium, 390 × 844, Software-Grafik |  |
