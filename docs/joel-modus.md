# Joel-Modus (5.8, 22.12.2026)

Joels eigenes Spiel „Blast Isle“ (`joel.html`, aus seiner Datei übernommen) läuft im Vollbild-iframe (`js/joel.js`).
Oberfläche und Look sind seine Version; nichts vom Erzbomber-HUD hineinmischen.

- **Start:** Profil „Jöhl“ (auch Joehl) → sofort nur dieser Modus: beim Tippen auf Erzbomber, nach dem Anlegen des Profils, und beim App-Start, wenn nur Jöhl ein Profil hat. Sonst Hilfe/Menü → „Joel-Modus“. Zurück: Menü → „Zurück zur App“.
- **Spielstand:** localStorage `blast`, pro Gerät und Browser, ohne Konto. Der Speichercode ist seit 5.8 weg (Wunsch). `clean()` rechnet alte Stände um (`v: 3`) und erstattet, was entfallen ist (`back`): Ödland 2.500, Weihnachtsinsel 8.000, gekürzte Upgrade-Stufen zum alten Preis.
- **Insel:** nur noch Weihnachten (Index 0, x1, von Anfang an). Wiese und Ödland sind gelöscht.
- **Erze (seit 5.84):** Kohle 2, Eisen 4, Gold 7, Diamant 17.
- **Balance:** `BOMBS[i].up` = Grundpreise, je Stufe ×1,7; `step` = Radius je Stufe, sonst `POW`. Gemessen, Blöcke je Wurf ohne/mit allen Upgrades (vorher): Bombe 6/17, Streu 28/54 (48/83), Flummi 50/152, Säure 42/208 (neu), Weihnacht etwa 100/385 (164/445; seit 5.84 Radius 3,27 statt 3,45).
- **Bomben:** 0 normal, 4 Streu (`pow` = Anzahl 3–5, `mini` = Radius der Teilbomben 1,1–1,45), 6 Flummi (`hops`), 7 Säure (`acid` = 4–8 Felder, `deep` = 1–4 Blöcke tief), 8 Weihnacht (`gifts`: 1 Mitte + bis zu 3 im Kreis, `GIFTR`).
- **Komet (seit 5.90, Index 9):** `comet()`/`cometStep()`, eigene Liste `comets` (nicht `live`). Kommt aus Kamerarichtung (`yaw`), schlägt an der Markierung ein; `rocks` = 0–4 Brocken mit Radius ×0,63 (= 1/4 Stärke) am Kraterrand. Kein Vorrat, voll aufgerüstet 3 s Ladezeit, voll etwa 1,5-mal die Weihnachtsbombe. Gold: Lava-Risse nur Optik, `star()` = 3 Glitzersterne nur beim Hauptkometen.
- **Komet-Kollision (seit 5.91):** `rockHit()` prüft Blöcke und Bäume als Kugel (`HITR`, seit 5.92 kleiner als das Modell), in kleinen Schritten. Explosion nur bei Treffer, Mitte = getroffener Block. Ohne Treffer fliegt er in gleicher Richtung weiter und verschwindet unter der Insel (kein Quest-Zähler).
- **Grundform stärker (seit 5.93), Maximum unverändert:** Streu `MINI` 1,25 (`MINIUP` .04), Flummi `r` 2,65 (`step` .07), Säure Grundtiefe 2 statt 1 (`deep` +2/3 je Stufe, je Säule zufällig gerundet, max 4), Weihnachten `GIFTB` = +0,35 Radius je Geschenk, fällt mit den Geschenk-Upgrades auf 0.
- **Seit 5.94:** Komet-Brocken fliegen als Schweif auf derselben Bahn hinterher (starten je 0,11 später) und fächern erst kurz vor dem Einschlag auf (r ×0,9, nie neben die Insel). Gold-Quests: 21000 / 5000 / 3200 / 63000 / 1100 / 850. Bomben- und Upgrade-Preise ×1,25 (Komet 15000).
- **Vorrat (seit 5.85):** `cap` in `BOMBS` = höchster Vorrat: normale Bombe 5, Streu 4, Flummi 3, Säure 3, Weihnacht 2; `maxOf()` rechnet daraus die Stufen. Spielstand `v: 4` erstattet zu viel gekaufte Stufen.
- **Säure:** `splash()` verteilt Felder, `puddle()`/`eat()`/`acidStep()` ätzen. Ein Feld = Kreuz aus 5 Säulen. Der gerade zersetzte Block hat `melt` und wird einzeln gezeichnet; `acidClear()` in `generate()`.
- **Gold:** keine Zufalls-Drops mehr. `QUESTS[i]` je Bombe, gezählt in `count()`, Stand in `S.q`, Shop-Reiter „Quests“ (nur Anzeige, an/aus nur über den Knopf links am Rand). Ziele seit 5.90 (halbiert): 25.000 Blöcke, 6.000 Erze, 3.750 Aufpraller, 75.000 Säureblöcke, 1.500 Geschenke, 1.000 Einschläge.
- **Icons:** Bomben-Bilder aus Version 1 (Wunsch 22.12., nicht neu zeichnen). `icon()` malt sie im 14×14-Raster samt Hintergrund als PNG (kein SVG, damit Handy-Browser im Dunkelmodus keine Farben umdrehen); nur in Vielfachen von 14 px zeigen (42, 56, 70). Golden nur bei freigeschaltetem bzw. aktivem Skin, sonst schwarz.
- Three.js r128 und Pixelify Sans liegen in `vendor/`, damit es offline geht.
- Tests (nicht im Repo): `/home/claude/test/jtest.py`, `jeco.py`, `japp.py`.
- **Sprache (seit Lern-App 1.0, 23.12.2026):** nur Deutsch, die Texte stehen direkt im Code (keine Tabelle mehr).
- **Eigenständige Version:** `blast-isle/index.html` ist die installierbare App und lädt immer die aktuelle `joel.html` (eigener Spielstand `blastisle`, offline aus dem Speicher). Ersetzt werden dabei: die Schlüssel `'blast'`, der Zurück-Knopf und `vendor/`-Pfade; diese Stellen in `joel.html` so lassen. Einzeldatei zum Verschicken: `python3 tools/blast-isle-bauen.py`.
