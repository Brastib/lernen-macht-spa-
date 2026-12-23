# Erzbomber – technische Notizen

Voxel-Bombenspiel in `js/erzbomber.js` (Bomben-Modelle: `js/erzbomben.js`; eigener WebGL2-Renderer, kein Framework).
Diese Datei hält fest, wie die Systeme aus dem Gameplay-Overhaul (Punkte 1–19) gebaut sind.

## Speicherstand
- Pro Profil: `localStorage` über `store` mit eigenem Schlüssel je Spieler (alter Schlüssel `gErzSave` wird einmalig übernommen).
- Alte Stände werden beim Laden ergänzt (Migration in `loadSave`): neue Felder bekommen Standardwerte, nichts wird gelöscht.
- Je Mine `S.mines[i] = { seed, w, holes, by, done, gold }`
  - `holes`: gesprengte Blöcke als Delta-Läufe (Base36), dadurch bleibt eine Mine auch nach Neustart exakt so, wie man sie verlassen hat.
  - `by`: abgebaute Erze je Bombenart (für goldene Skins).
  - `done`: Mine zu 100 % abgebaut (Bonus nur einmal).
  - `gold`: Blöcke, die der Gold-Krater (Midas) in Golderz verwandelt hat.
- Handy-Modus: gerätebezogen unter `gErzHandy` (`auto` | `on` | `off`).

## Explosionen (Punkte 18, 19)
- Alle Explosionen laufen über die Warteschlange `R.xq` mit Zeitbudget pro Bild (`runExplosions`).
- Nur Explosionen der Generation 0 dürfen Kettenreaktionen/Echos auslösen → keine Vervielfachung mehr.
- Obergrenzen: `XQ_MAX` Explosionen in der Schlange, `PARTMAX` Partikel; Effekte werden bei Last reduziert, Schaden nicht.

## Systeme
- Power-up-Abklingzeiten: `S.pwcd` (Zeitstempel), Anzeige als Ring auf dem Knopf.
- Kunden statt Aufträgen: höchstens 3, neue alle 100–180 s, annehmen/ablehnen, Lieferung nur einmal buchbar.
- Zonen-Reset: Kosten nach Fortschritt und Mine, erster Reset der ersten Mine gratis, Bestätigung, keine Doppelabbuchung.
- Zonen-Upgrades: Einträge in `UPS` mit Feld `mine`.
- 30 Erfolge (`ACH`) mit Bonusgeld, Fortschritt im Shop-Reiter „Erfolge“.
- Goldene Skins: eine Mine zu 100 % abbauen, davon mind. 90 % mit einer Bombenart → Skin dieser Art (nicht kaufbar, nur Optik, abschaltbar). Der erste Wurf danach verwandelt einmalig alles rund um den Krater in Golderz.
- Autoverkauf: Upgrade, danach Schalter neben „Verkaufen“ (`S.autoOn`, gespeichert).

## Handy-Modus (Android)
- Aktiv bei groben Zeigern und kleinem Bildschirm oder per Hilfe → „Handy-Modus“.
- Eigene Klasse `.eb.mobile`: Menü-Knopf statt Kamera/Hilfe/Ton, größere Tippflächen (≥ 40 px), Shop als Vollbild, eigene Hoch- und Querformat-Anordnung.
- Weniger Last: kein Antialiasing, Pixeldichte max. 1,5, weniger Partikel; kurze Vibration bei Explosionen.
- iPad und PC sind davon nicht betroffen (kein `.mobile`, gleiche Werte wie vorher).

## Tests (lokal mit Playwright + Chrome/SwiftShader)
- Stresstest Streubombe Stufe 5 + Kettenreaktion: Explosionen enden, max. ~6 ms pro Bild.
- Abklingzeiten, Minen-Speicherung über Reisen und Neustart, alle 8 Minen laden.
- Kunden (1 h simuliert), Doppelklick bei Lieferung/Reset, Gratis-Reset.
- Erfolge, 100 %-Mine, goldener Skin, Midas, Autoverkauf-Schalter, Neustart.
- Handy hoch/quer und iPad: keine überlappenden Bedienelemente, Tippen wirft Bombe, keine Fehler.
- Nicht getestet: echte Android-Geräte und echtes iPad (nur Emulation im Browser).

## Balancing-Update 2.90
- **Ursache Streubombe:** Jeder der 7 Splitter war eine eigene „echte“ Explosion und würfelte Volltreffer, Kettenreaktion und Nachbeben → auf Stufe 5 ein Vielfaches anderer Bomben. Jetzt löst nur ein Splitter solche Boni aus (Teilbomben: Generation 0,5), Splitter etwas schwächer.
- **Upgrades je Bombe:** `S.bup[k] = { dmg, rad }`, dazu die Bombenstufe `S.bombs[k]` (jetzt auch für die Standardbombe). Bombenlager und Nachladen gehören zur Standardbombe. Der Reiter „Upgrades“ zeigt oben die ausgerüstete Bombe (`upgradeItems()`), darunter „Allgemein“ und Zonen-Upgrades. Spätere Bomben starten mit Grund-Sprengkraft = Mine × 4 und sind je Bombenart 15 % teurer aufzuwerten. Alte Stände: jede vorhandene Bombe übernimmt einmalig die alten gemeinsamen Stufen.
- **Kostenkurven:** `curve(c0, cMitte, cEnde, max)` – erste Stufen günstig, die Hälfte etwa ab Mitte Sonnenwüste, die letzten Stufen erst in tiefen Minen. Rucksack wächst langsamer (×1,38 statt ×1,45 je Stufe).
- **Geldquellen:** Erfolge geheim und ≈ 1 % der alten Belohnung; Truhen ≈ 2 % des nächsten Minenpreises; 100 %-Bonus 10 % statt 30 % des Minenpreises; Händler/Glück/Kette/Midas etwas schwächer; Kunden zahlen 25–45 % mehr als der Händler (inkl. Händler-Upgrade).
- **Ebenen:** Beim Ebenenwechsel werden die betroffenen Chunks sofort neu gebaut, sonst reihum (keine „verhungernden“ Chunks mehr). Jede Bombe merkt sich die Ebene beim Abwurf (`b.cut`), ein Wechsel danach ändert ihr Ziel nicht.
- **Stammkunden** (`NPCS`): Bastian (will Münzen, zahlt mit 2 Power-ups), Joel (Zwerg, viel vom häufigsten Erz), Bartosz (will Gold, sonst das wertvollste Erz; abweisen/ablaufen → klaut 5 % der Münzen, höchstens seinen Auftragswert), Ben (zwei Erzsorten für eine Anschaffung, mehr Zeit). Wechselnde Sprüche. Aufträge jetzt als Liste `c.items` oder Münzwunsch `c.coin`.
- **Spielstand zurücksetzen:** Statistik-Reiter → „Zurücksetzen …“ mit Bestätigung (`wipe()`), Rekord gErzBest bleibt.
- **Bot-Messung (Chromium, sehr fleißiger Bot):** Mitte Sonnenwüste ≈ Rucksack 6–7/15, Nachladen 6–7/14. Ein echter Spieler ist langsamer.

## Story bis 6.17 (Box, Schulden, Steuersturz)
Ersetzt durch die Kampagne, siehe Abschnitt 6.18.

## Umbau 2.92: Bomben, Ausrüstung, Power-ups, Skins, Aufgaben
- **5 Bomben** statt 9: Standard, Streubombe (nimmt Splitterbombe auf), Bohrbombe (nimmt Erzsucher auf), Feuerbombe, Große Bombe (nimmt Dynamit, Megabombe und Atombombe auf). `OLDB` ordnet alte Bomben ihren Nachfolgern zu.
- **Eine Bombe ausgerüstet** (`S.sel`), nur sie wird geworfen und lädt nach. Jede Bombe hat Ladungen (`mag`) und Nachladezeit (`rel`), `R.ammo[k]` je Bombe, `equip(k)` wechselt.
- **Upgrades je Bombe** in `S.bup[k] = { dmg, rad, rel, mag, sp }`; `sp` = eigenes Spezial-Upgrade (Zündverstärker, Teilbomben, Bohrtiefe, Brenndauer, Felsbrecher). Upgrade-Reiter zeigt nur die ausgerüstete Bombe, allgemeine und Zonen-Upgrades stehen im neuen Reiter **Werkstatt**.
- Radius-Upgrades addieren sich zum Grundkrater (`R0 * bd.r + Upgrade`), damit große Bomben nicht doppelt profitieren. Mehr Teilbomben → jede schwächer (`(7/n)^0.6`).
- **Power-ups**: Bombenhagel (6 Kopien der ausgerüsteten Bombe, ohne Volltreffer/Kette), Erz-Radar (ganze Mine, 20 s), Erzrausch. Sofort-Nachladen entfernt (wird erstattet).
- **Goldene Skins**: Meisterschaft `S.mast[k]` = Erze mit dieser Bombe, Ziel `MAST` (2.000); Aufgaben geben +150/+200. Goldener Skin: dezenter Goldstaub bei der Explosion (Partikel `k: 5`).
- **Aufgaben** statt Erz-Aufträgen: höchstens 2, von den Stammkunden; Typen ore/hit/deep/burst/chest (`chal()` zählt mit). Belohnung nur Power-ups + Meisterschaft, kein Geld.
- **Migration** (`saved.bv !== 2`): alte Bombenstufen → Sprengkraft/Nachladen, altes Lager/Nachladen → Standardbombe, doppelte alte Bomben werden mit 60 % ihres Preises erstattet, Skins wandern zum Nachfolger, Meisterschaft aus den gespeicherten `ms.by`.
- **Tests**: Bot-Simulation (`sim6.py`): alle 8 Minen nach ~4 Std. bei einem Bot, der zur Hälfte direkt auf Erze zielt; Bombenvergleich (`bcmp.py`); Migration (`mig6.py`); Belastung 8 Streubomben × 10 Teilbomben + Bombenhagel (max. 9 ms/Bild).

## Bomben-Update 2.93: Seismik, Laser, Recycling, Black Hole
- Neue Bomben mit `mech: true` und eigenem Upgrade-Baum `ups` (je 4 Upgrades + Nachladen + Lager, gespeichert in `S.bup[k]`). Kraft gegen hartes Gestein: `mechPow(k)` (steigt mit jeder Upgrade-Stufe und der Mine).
- Ablauf ohne Explosion in `R.fx` (`mechStart` → `mechStep` → `mechEnd`, Zeichnen in `mechDraw`). Abbau nur über `mechHit`/`removeBlock` → jedes Erz zählt genau einmal. In der Ebenen-Ansicht wird nichts oberhalb der gewählten Ebene abgebaut (`yMax`).
  - **Seismische Bombe** (Mine 4): waagerechte Welle (Ring wächst mit `speed`), trägt `width` Ebenen ab, bis `range` oder `cap` erreicht ist; ohne Ebenen-Ansicht folgt sie dem Gelände (±4).
  - **Laserschneidbombe** (Mine 5): Laser schneiden Reihen/Spalten (2 Blöcke hoch) nacheinander, `extra` = weitere Schnitte zwei Ebenen tiefer.
  - **Recyclingbombe** (Mine 6): markiert bis `cnt` Blöcke im Radius (Erze zuerst, nur was die Kapazität schafft), Nanopartikel zerlegen sie mit `speed` pro Sekunde.
  - **Black Hole** (Mine 7): wächst, dehnt sich aus, sinkt langsam ein und zieht sich zusammen; saugt Blöcke an (als fliegende Voxel, max. 650 sichtbar), Kollaps mit Lichtblitz. Bildschirm-Linse `.eb-bh` (runder Ereignishorizont, Lichtring, `backdrop-filter`-Verzerrung) folgt per `project()`. Goldener Skin = **White Hole** (`f.white`): stößt alle Blöcke nach außen weg.
- Bombenhagel nutzt `bd.hagel` Kopien (Spezialbomben 2–3 statt 6).
- **Update-Ankündigungen**: `UPDATES` (neuestes zuerst). Einmal pro Profil (`S.updSeen`) erscheint eine Karte „Update ansehen“, danach jederzeit über den Geschenk-Knopf oben rechts bzw. das Handy-Menü. Neues Update = neuer Eintrag oben in `UPDATES`.
- Tests: `e7.py` (Ebenen-Grenze + Erz-Zählung je Bombe), `bcmp7.py` (Geld in 3 Min., späte Mine: Große Bombe ≈ 630k, Seismik ≈ 640k, Laser ≈ 690k, Recycling ≈ 660k, Black Hole ≈ 790k), `bhperf.py` (3 Black Holes: Spiel-Schritt ≤ 6 ms), `w7.py` (White Hole).

## Handy-Überarbeitung 2.94
- Erfolgs-Meldung als kompakte Pille (`.eb.mobile .eb-ban2`), Erfolgskarten kompakt (`.eb-achc`: Name, Beschreibung, Belohnung in einer Zeile, überall).
- Hochformat: Bombe mittig unten, Rucksack/Verkaufen links, Power-ups rechts – alles in einer Höhe. Meldungen gestaffelt (Erfolg 104 px, Hinweise 150 px, Update-Karte 196 px).
- Querformat: Shop zweispaltig ohne Erklärzeile, Update-Karte oben zwischen Münzen und Knöpfen, Update-Übersicht dreispaltig.

## Großes Update 2.95 – Stadt, Mr. X, neue Werkzeuge
- **Stadt um das Grundstück** (nur Kulisse, Spiel unverändert): Straßenring mit Autos, Gehwege mit Passanten, Häuserreihen, Laden neben dem Grundstück, Ecken-Parks, Hinterhöfe, Umland. Modelle werden mit Blender gebaut: `tools/city_blend.py` (Blender als Python-Modul, `pip install bpy`) → `python3 tools/city_blend.py /tmp/stadt.bin && gzip -9 -c /tmp/stadt.bin > img/erz/stadt.bin.gz`. Format: `ERZM` + JSON-Index + Vertices (int16-Position, int8-Normale, RGBA; Alpha 1–4 = einfärbbare Teile, 254 = leuchtend).
- **Mr. X / Joel** laufen sichtbar über den Gehweg zum Laden; Meldung erst bei Ankunft. Box steht danach im Schaufenster.
- **Truhenspürer** (Taste R): ungefährer Hinweis auf die nächste Truhe, eigener Cooldown.
- **X-Ray-Radar**: Passanten/Autos als grüne Umrisse durch Blöcke, Truhen mit eigener Markierung.
- **Balancing**: Gold-Midas begrenzt (max. 70 Blöcke), Bomben 2/3 und Spezialbomben stärker, Bohrer überarbeitet (Schacht + Seitengänge), Preise moderat höher, goldene Skins mit kleinen Boni.
- **Grafik**: Blockkanten und leichte Farbvariation im Block-Shader, Bodenschatten, Bäume nur noch auf ebenem Boden.

## 2.96 – Stadt im Low-Poly-Stil
- Bunte Flachdachhäuser (farbiger Dachrand, Klimageräte), Klinik mit Landeplatz, Burger- und Pommesladen, Apotheke, Baustelle mit Kran, Brunnenparks, Basketballplatz, Parkplatz mit geparkten Autos, äußere Straße, Waldgürtel, Windräder (Rotor dreht sich).
- Fix: Die Umland-Bodenplatte lag auch unter dem Grundstück und schaute als glatte grüne Fläche durch tiefe Mulden. Jetzt nur noch außerhalb.

## 2.97 – Stadt sauber + gemeinsames Licht
- Zonen um das Grundstück (Abstand zum Rand): Gehweg innen 0,45–3 · Straße 3–11 · Gehweg außen 11–15,5 (Laufspur 11,35–13,65, dahinter Möbelstreifen) · Vorgarten bis 18,5 · Häuserreihe · Hinterhof · 2. Reihe ab 34,5 · Gehweg/Straße 47–56 · Wald ab 58.
- Deko nur über `placeFree()`: wird weggelassen, wenn sie in Fahrbahn/Laufspur liegt oder ein Haus berührt. `CITY.foot` speichert alle Grundflächen (Prüfskript: test/foot.py + fana.py, Ergebnis 0 Überschneidungen in Mine 1 und 4).
- Passanten gehen beim Ladenbesuch immer zur Ladenseite bis zur Tür; Mr. X/Joel laufen über den Vorgartenweg bis zur Tür.
- Erdreich unter der Stadt (Fels + Erde): kein Blick ins Leere mehr beim Sprengen am Rand oder in der Ebenen-Ansicht.
- Sonnenschatten (Schattenkarte 2048, Handy 1024), nur neu bei Änderungen; gleiche Licht-/Farbstimmung (`GLSL_SH`/`grade`) für Blöcke, Stadt und Effekte.
- Fix: Stadt-Shader hielt jede Fläche für „leuchtend“ (Alpha 255 statt nur 254) → Stadt war unbeleuchtet. Bodenabdunklung nur noch an Wänden.

## 2.98 – Pixel-Bomben, 10-Stufen-Upgrades, Bohrrausch
- **Pixel-Bomben**: `js/erzbomben.js` baut jede Bombe als Voxel-Modell (`BUILD`). Daraus entstehen das 3D-Netz (`bombMeshes`) und das Shop-Bild (`bombIcon`). Farben je Bombe/Gold-Skin in `bombTint`. Kein Download, keine Blender-Modelle mehr.
- **Upgrades**: höchstens 10 Stufen, Preis ×2,9 je Stufe, Sprengkraft/Radius/Cooldown für jede Bombe; alte Stände werden umgerechnet (`S.uv = 3`), Kauf über das Maximum ist gesperrt.
- **Bohrrausch**: Bohrer sammelt Energie (`DRILL_NEED` 1.200 Blöcke), Blitz-Knopf/Taste F, eigene Upgrades `DRILLX`.
- **Erze**: Mine 1 oben, ab Mine 2 vor allem in der Mitte. Goldene Skins ab 5.000 Punkten.

## 2.99 – Voxel-Update
- **Stadt**: alle 77 Modelle neu als Würfel-Bauten. `python3 tools/city_voxel.py /tmp/stadt.bin && gzip -9 -n -c /tmp/stadt.bin > img/erz/stadt.bin.gz` (nur numpy, kein Blender). Format `ERZM` unverändert, Namen der alten Modelle bleiben gültig.
- Alles in der Stadt sitzt im 0,25-Raster; Pflanzen nur in Vierteldrehungen und ohne Skalierung (Größe = eigenes Modell).
- **Pixel-Texturen** (8×8 je Block) rechnet der Block-Shader `FS_C`; Art je Block in `TEXK`. Erze sind jetzt eine Fläche mit Nestern im Shader (vorher 9 Flächen).
- `mixH` ist nur für die Helligkeit je Block. `hsh` nie ändern: daran hängen die gespeicherten Welten.
- Fix: Der Weg am Erzhandel führte zum Schaufenster, jetzt zur Tür. Die Box von Mr. X steht rechts im Schaufenster.
- Last: Stadt ca. 470.000 Dreiecke (vorher 152.000), im Handy-Modus ca. 250.000. Auf echten Geräten noch nicht gemessen.

## 3.0 – Bohrer, Voxel-HUD, ruhigere Grafik
- **Bohrer**: Schacht → `huntStart`/`huntStep` steuert von Erzader zu Erzader (`findOre`, `drillEat`, `drillMagnet`), ohne Erz in der Nähe Seitenstollen wie vorher. Upgrades `dhunt` (Erzjagd), `dmag` (Erzmagnet). Kopf-Stufen `HEADS` nach Summe aller Bohrer-Upgrades (+1 Ader, +8 % Tempo). `drawDrill` zeichnet Motorblock + drehenden Kopf, unter der Erde als Umriss (`xr`). Live-Anzeige `ui.tele`/`R.tele`. Bohrrausch braucht jetzt 1.500 Blöcke, weil jede Bohrung mehr abbaut.
- **Bohr-Schwarm** (Power-up `moles`, Taste T): 5 Mini-Bohrer, zählen für die ausgerüstete Bombe.
- **Preise**: `LATE` – ab der 5. Stufe halber Preis (Bomben + Werkstatt, Spieler-Feedback). Bei Zonen-Upgrades ist Stufe 5 dadurch etwas günstiger als Stufe 4.
- **Icons**: `js/erzicons.js` (14×14-Raster, Umriss automatisch), dazu Erz-Bilder, Minen-Landschaften und Gesichter. Schrift: Jersey 15 (OFL, `vendor/fonts`), lange Texte bleiben in der normalen Schrift.
- **HUD-Stil**: CSS-Block „3.0 – Voxel-HUD“ am Ende von `css()`; Pixel-Kanten über `--pix`/`--u`.
- **Bomben**: Grundform `block()` = Design der ersten Version 2.80. **Grafik-Schalter** (Hilfe): Ruhig (Standard) / Viele Details, `gErzDetail`, Uniform `uDet`.

## Lern-App 1.0 (23.12.2026) – nur noch Deutsch
- Englisch, `erzlang.js` und `gamelang.js` sind weg (Wunsch 23.12.2026). Neue Texte einfach auf Deutsch in den Code schreiben, ohne `$t`.

## 3.2 – Stadtleben, Ämter, Ruhig-Modus
- **`js/erzstadt.js`** (neu): `createLife` = Bewohner, Autos, Sprechblasen; `createAmt` = Bauamt und Finanzamt. `erzbomber.js` zeichnet nur (`drawPerson` liest `p.pose`/`p.re.k`, `p.tilt`, `p.look`).
- **Tagesabläufe**: Rollen `std`, `work`, `gaff`, `jog`, `dog`, `old`. Ablauf: `next()` wählt ein Ziel aus `CITY.poi` → Gehweg (`ring`) → Abstecher (`leg`) → Tätigkeit (`act`) → zurück. Straße nur am Zebrastreifen und nur bei Grün (`CITY.net.mayWalk`).
- **Reaktionen**: `incoming(b)` beim Fallen, `alarm()` beim Knall; Charakter `temp` 0 ängstlich, 1 neugierig, 2 cool, 3 grummelig; Gewöhnung über `hab`. Höchstens 3 Sprechblasen (Handy 2), Schalter `gErzTalk`.
- **Ämter** (`S.amt`): laufen über Spielzeit, nutzen die Story-Gespräche (`S.story.q`, Kennungen `bau_*`/`fin_*`). Genehmigung je Mine = 3 % des Minenpreises (mind. 120), danach +5 % Verkaufspreis dort (`PERMIT`). Steuern 8 % der Verkäufe, höchstens 20 % des Geldes; pünktlich = 1 Power-up. Nichts sperrt das Spiel.
- **Grafik** `gErzDetail`: `ruhig` = nur die Insel im Aussehen von 2.80 (`ISLE`, Shader `uOld`, Stadt wird nicht geladen), `stadt` = Standard, `voll`.
- **Umland**: Felder in festem Raster (vorher zufällig, überlappten auf gleicher Höhe → Flackern), Wäldchen, Heuballen, Stufen-Berge.
- **Balance**: Bohrer schwächer, Black Hole viel stärker, Bomben im Flug kleiner. **Fix**: `.stage svg { position:absolute }` aus `style.css` verschob in der App die Symbole im HUD → `.eb svg { position:static }`. Update-Log scrollt auf dem Handy.
- **Straßennetz** `js/erzstrassen.js`: Raster in Form „#“ (4 Straßen ums Grundstück laufen bis zur äußeren Ringstraße). `surf(W, D, x, z)` sagt für jeden Punkt, was dort liegt (Straße, Gehweg, Wiese); der Boden wird daraus zellenweise gebaut, deshalb liegt nichts doppelt. `buildRoads` = Knoten, Fahrspuren, Kurven, Zebrastreifen, Ampelphasen; `stepRoads` = Verkehr (Rechtsverkehr, Kurven werden an der Kreuzung reserviert, abbiegende Autos warten auf Fußgänger). 4 Ampelkreuzungen mit je 4 Zebrastreifen, dazu einer vor dem Laden.
- Gehwege: `ringBox(o)` – 12,5 außen, 1,5 innen, ab 1000 rund um einen Häuserblock. `zoneOk` prüft jede Deko gegen `surf`.
- Prüfskripte (nicht im Repo): town.py (7 Min Stadtleben: niemand neben dem Zebrastreifen, keine Unfälle, keine Überschneidungen), walk.py (Beamte, Mr. X, Joel), city4.py (Ämter).

## 3.9 – Tag und Nacht (World-Update, Etappe 1)
- **`js/erztag.js`** (neu): `clockP(S.st.play)` = Uhr 0…1 (ein Tag = `DAY_LEN` 600 s Spielzeit, kein neues Speicherfeld), `dayState` = Sonne, Mond, Lichtfarben, Himmel, Laternen, Fenster. In `erzbomber.js` heißt der aktuelle Zustand `DS`. Schalter `gErzTag` (`an`/`aus`); aus und Ruhig-Modus = genau das Licht bis 3.8. Test: `__eb.R.tod = 0…1` hält die Uhr an.
- **Licht**: `GLSL_DAY` (`grade`, `lightOf`) steckt über `GLSL_SH` in allen Shadern, Werte setzt `shadowUniforms`. Schattenkarte wird neu gerechnet, sobald die Sonne 0,3° (Handy 0,5°) weiter ist. `NIGHTB` = Nachtlicht je Mine.
- **Schatten von Menschen, Hunden, Autos**: `flatDraw` drückt das echte Modell entlang der Sonne flach auf den Boden (Stencil, keine doppelte Abdunklung, im Hausschatten kein zweiter Schatten).
- **Lichter**: Fenster haben eine Nummer im Alpha-Wert (10–249), 251 = Laternenglas an, 254 = immer leuchtend. Laternenlicht kommt aus einer vorberechneten Lichtkarte (`LM`, Texturplatz 2), Scheinwerfer und Lichthöfe aus `glowDraw` (ein Aufruf).
- **Kamera** darf in der Stadt flach bis −0,2 (`PMIN()`), `cam.tg` = tatsächlicher Blickpunkt (nicht `camT` benutzen).
- **Leistung**: `cityStatic` zeichnet nur Felder (40 × 40) im Bild; `cast` = Schattenwerfer liegen vorn im Puffer (`st.ns`). `fpsStep` misst die Bildrate (Anzeige in der Hilfe) und senkt unter 40 Bildern/s die Auflösung stufenweise.
- **Besucher** (`VIS`, `cityArrive`, `cityLeave`, `visCheck`): immer nur eine Story-Figur; Gespräche erst, wenn `visiting(wer)`.
- **Haltungen**: `drawPerson` blendet jede Haltung über (`p.an`). Reaktionen nach Nähe und Stärke, Sitzende bleiben sitzen.
- **Straßenmöbel**: `street()` in `tools/city_voxel.py`, Raster 1/16 Block; Mensch = 2 Blöcke hoch.
- **Update-Hinweis** (`updTeaser`) bleibt stehen und kommt wieder, bis man ihn öffnet oder schließt (`updDone`). Parkwege: `parkWay` (reserviert den Platz als Eintrag `weg` in `CITY.foot`).
- Weiterer Plan: `docs/erz-world-update.md`.

## 4.0 – Stadtbetrieb, Häuser, Innenräume (World-Update, Etappe 2–6)
- **`js/erzbetrieb.js`** (neu): alle Figuren mit festem Ablauf als Generator-Drehbuch (`actor(…, function* (p) {…})`, `yield` = ein Bild). Rollen: `gast` (Bus), `reisend` (Bahn), `esser`, `bedienung`, `kunde`/`schalter` (Post), `bote`, `reiniger`, `haendler`, `bewohner`, `fahrer`, Basketballspieler (`spiel`). Figur in Bus/Zug: `p.veh` (Koordinaten im Fahrzeug).
- **Bus**: `addBus` in `erzstrassen.js` fährt nur `e.linie` (innere Runde); `busHook` hält an `CITY.stops`. Autos haben `c.hl` = halbe Länge, `c.hook(c, dt)` = freie Strecke (auch Postauto).
- **Bahn**: `zugAt(R.time)` = Fahrplan, `CITY.bhf` = Bahnsteig und Unterführung.
- **Innenräume** `ROOMK` (Modelle `x`, `x_d` Dach, `x_f` Vorderwand, `tuer_…`): Dach bleibt drauf. Tippen auf den Laden = Kamera vor die Scheibe (`R.look`), Tippen auf eine Person = Zuschauen (`R.fol`). Raumlicht: Alpha-Kanal der Lichtkarte (`CITY.innen`). Jedes dieser Häuser darf je Mine nur einmal stehen (`used`). `EINB` = Häuser mit eingerichtetem Schaufenster (Python `einblick`).
- **Burger-Tafeln**: Bild `img/erz/burgertafel.webp`, gezeichnet von `tafelDraw` (eigene Textur, drei Flächen).
- **Müll**: `S.muell[mine]` = Liste `[x, z, Modell, Drehung, Höhe]`, höchstens 46, bleibt über Neustart. `entsorgen` = Eimer (58 %) oder fallen lassen, `reiniger` hebt ihn frühestens nach 14 s auf.
- **Haltungen**: `p.pose` = ganze Haltung, `p.sub` = Nebenbei (tel, tel2, lesen, trinken, talk, essen, lenk). Mund (`p_mund`) und Lider (`p_lid`) nur näher als 30 Blöcke.
- **Häuser**: Python `haus(…)`, 16 Stück; Farbe `a:` (Alpha 252) wird je Standort aus `PUTZ` eingefärbt. `l:` = leuchtet nur nachts.
- **Fahrzeuge**: Python `auto(…)`, Räder einzeln (`rad`, `rad_sport`, `rad_gross`). Postauto: `_t` Fahrertür, `_h` Hecktür.
- **Gras** `js/erzgras.js`: ein Zeichenaufruf, Wind und Ausweichen im Shader (12 nächste Figuren).
- **Update-Log**: Eintrag darf `stages` haben (aufklappbar, `.eb-stg`).
- Syntax prüfen mit `node --check` auf einer `.mjs`-Kopie; bei `.js` meldet Node Fehler in Modulen nicht.
- Noch nie auf echten Handys gemessen (Bildrate steht in der Hilfe).

## 4.2 – Joels Blöcke (nur Ruhig-Modus)
- `uFein` in `FS_C`: 16×16 Pixel je Block (Funktion `fein`), nur wenn `ISLE`. Stadt und „Viele Details“ unverändert.
- Tests nie mit mehr als ~40 `go()`-Bildern am Stück in der Stadt: SwiftShader verliert sonst den Kontext (Testfehler, kein Spielfehler).

## 5.0 – Operation Steuersturz (`js/erzsturz.js`)
- **Zustand** `S.sturz` = `{ st, t, box, wusste, nein, dikt, gesehen, gabe }`. Ablauf: `warten → forderung → gemahnt → frage → plan → jagd (oder ruhig) → diktatur → weihe → widerstand`, bei Nein `bedenk → nochmal` (beliebig oft). `t` = Spielzeit, ab der es weitergeht; ein Ingame-Tag = 600 s.
- **Start**: wenn die Mister-X-Box-Geschichte erzählt ist (`fertig()`). Dialoge heißen `st_…` und laufen über `S.story.q`. `WART` reiht ein verlorenes Gespräch neu ein (kein Softlock).
- **Jagd**: `jagdStart` + Drehbuch `regie`, Fahrzeuge in `CITY.jagd` auf der Straßenmitte (`bahn`, `rund`). `CITY.net.alarm` = Verkehr fährt rechts ran und hält, Fußgänger warten. Neuladen mitten in der Jagd startet sie neu; im Ruhig-Modus gibt es sie als Gespräch.
- **Diktatur** (`dikt`, dauerhaft): 1 = direkt nach der Forderung (`aufmarsch`), 2 = nach der Jagd (`machtwechsel`, dazu Suchscheinwerfer, Ausgangssperre, düstere Nächte, mehr Trupps). `bau()` hängt Banner (Stelle je Haus: `ban` aus `fassade()` in `tools/city_voxel.py`), Plakate, Wachhäuser, Sperren, Funkmasten, Scheinwerfer auf; `carKind` mischt Behördenwagen ein; `dayNow` macht Nächte düsterer; `life.heim` schickt Bewohner nachts nach Hause.
- **Reaktionen**: `ruf` = Megafon-Durchsage, `volkSim` = Antworten der Leute nach Wesen (`p.temp`), auch auf vorbeigehende Trupps und Plakate (`CITY.plakate`); Haltungen salut, haende, kopf.
- **Patrouillen** `trupp(art, n, gehweg, i)`, Aussehen `TRUPP`. **Spion** `leben()`: `aufDach`, `inGasse`, `anWand`, `mitAuto`; `orte` und Gullydeckel (`CITY.loch`) werden beim Stadtbau gesucht. Er ist nie gleichzeitig Besucher und Spion.
- Haltungen neu: mega, wache, schleich, wand, spaeh, klettern, liegt; Ausrüstung `p.fern`, `p.lampe`, `p.schild`, `p.megafon`.
- Zuschauen-Kamera: `freiBis`/`freiWinkel` halten sie aus Häusern und Bäumen heraus.
- Grenzen: keine eigene Spielfigur (der Spieler steuert Kamera und Bomben), Widerstandsteam bleibt bewusst geheim (nichts davon im Shop oder Update-Log zeigen), Modelle in Voxel statt Blender (Entscheidung ab 2.99).
- **Straßendetails** (beim Bodenaufbau in `cityBuild`): `fl` = flache Fläche mit 2 Dreiecken, Zufall `zf` fest je Mine; Kanaldeckel = Modell `kanal`, Mister X' Verstecke = `deckel`. Höhen 0,004–0,027 über dem Asphalt, Markierungen liegen bei 0,03 darüber.
- **Fassaden**: `patina()` in `tools/city_voxel.py` (Regenfahnen, Sockelschmutz, Moos, Putzflecken, Risse).
- **Ausweichen**: `weich()` in `erzstadt.js`, seitlicher Versatz auf dem Gehweg, Ampelmasten zählen als Hindernis.


## 6.18 – Großes Winter-Update
**Entfernt:** Aufgaben der Stammkunden, Steuern, Bauamt-Gebühren, Feuerwerk alle 100 Bomben, alte Erfolge, alte Mister-X-Geschichte. Finanzamt und Bauamt gibt es nur noch als Gebäude und Story-Figuren.

**Bomben** (`BOMBS`): alle ab der ersten Mine kaufbar, Preise 0/75/125/150/250/200/300/175/500. Upgrade-Preise hängen an `UPB`, nicht am Kaufpreis. Alle starten mit Grundkraft 0 (mal `dm`), `oldBase` dient nur der Umrechnung (`S.uv = 4`). Radius-Wachstum `rg`.
- Bohrer: `drillCut` macht Schaden je Block (`DRILL_POW`), zu hartes Gestein = Hindernis → `drillStuck`, Explosion. Große Bombe: Lunte `MEGA_FUSE`, `core` = starker Kern. Feuer: `R.burnAt` verhindert Stapeln. Seismik: `QUAKE_CRACK` macht tiefere Schichten brüchig, Bäume kippen. Laser: 1 Strahl in Blickrichtung. Recycling: `matVal` × Anteil 15–25 %, Auszahlung genau einmal in `recyPay`. Black Hole: Kollaps in `mechEnd`.

**Kampagne** (`js/erzkampagne.js`): `S.kamp = { ch, ph, t, o, fl, rel }`, Ablauf warten → auftakt → mission → ende. Kapitel n spielt in Mine n. Bauwerke sind echte Blöcke (ids 41–49), was fehlt steht in `S.kamp.o.p[i].weg`. Texte in `text()`, danach folgende Gespräche in `WEITER`/`answer`. Relikte = `RL(i)` in erzbomber.js. `erzsturz.js` zeigt nur noch die Stadt (`macht(0/1/2)`, Jagd).

**Prestige** (`js/erzprestige.js`): `S.prest = { lv, pts, all, up, looks, look }`, `S.run` = Verdienst im Durchgang. Anforderung `pReq` = 120.000 × (1 + 0,8·lv)². Zurückgesetzt wird nur in `neuerDurchgang()`. Jede Einnahme läuft über `verdient()`.

**Meilensteine** (`js/erzziele.js`): eine Liste, geprüft in `zielCheck()`, gemerkt in `S.ziel`.

**Cheat-Menü** (`js/erzdev.js`): Strg+Umschalt+D oder 7× auf die Versionszeile in der Hilfe. `DEV = false` schaltet es ab. Vor dem ersten Cheat sichert `testmodus()` den Stand unter `…_echt`, im Testmodus gibt es keine Meilensteine und keinen Rekord.

**Winter** (`js/erzwinter.js`, Modelle `tools/winter_voxel.py` → `img/erz/winter.bin.gz`): Deko 1.12.–6.1., Schnee Dezember–Februar nach echtem Kalender. `S.winter.m` = Schneehöhe. Schnee liegt im Shader (`GLSL_WINTER`), Dächer bekommen echte Schichten (`dachschnee`, Alpha 253/252), Spuren in Textur 4. Silvester: echter 31.12./1.1., Mitternacht der Spieluhr (p = 0,75), einmal je Jahr (`S.winter.silv`).

**Messung (Bot, Chromium):** alle Bomben nach ~9 min, Mine 2 nach ~19 min, Prestige 1 nach ~40 min, Prestige 2 nach weiteren ~105 min. Bombenvergleich bei gleichen Stufen: vorher Black Hole bis 25×, Bohrer bis 5,5× der Starterbombe, jetzt 0,4×–3,5× je nach Mine und Tiefe.
**Nicht getestet:** echte Handys und iPads, Ton nach Gehör.

## 6.19 – Weihnachten und Stadtleben

### Geschenkbombe, HUD und Spuren (6.19)
- `js/erzgeschenk.js`: Bombe `gift`. Phasen `wackel` → `auf` → `lauf` → `ende`. Alle Zeiten, Mengen und Tempi stehen in `GCFG`, Wichtelzahl und Radien in den Upgrades (`BOMBS`). Wichtel sind Figuren mit Stoß-Abfrage gegen die Blöcke (`solidC`), Plänen (renn, zick, jagd, fang, tanz, guck, panik) und eigenem Zünder. Schaden läuft über `explode` (gen 0,5 = Wichtel ohne Ketten, 0 = Finale). `geschenk.clear()` hängt an `mechClear`. Es gibt keinen Mehrspieler-Modus, also auch keinen Abgleich.
- „Ho ho ho“ wird mit Formanten berechnet (`stimme`), keine Aufnahme.
- HUD: ein CSS-Block „HUD kompakt“ mit `.eb.eb.eb` überschreibt die alten Maße. Kurz-Hinweise über `puls()`.
- Spuren: `linie()` in `js/erzwinter.js`, Radmaße je Auto in `raeder()` (gleich wie `wheels` beim Zeichnen). Autoschnee: `schneeAuto` in Modell-Koordinaten.
- Salz: Rolle `streuer` in `js/erzraeumen.js`.
**Musik** (`js/erzmusik.js`): keine Aufnahmen. Noten in `LIEDER` (gemeinfreie Lieder bis 1857 plus drei eigene Stücke), einmal per `OfflineAudioContext` berechnet, höchstens 5 (Handy 3) im Speicher. Quellen kommen aus `orte()` in erzbomber.js (Laden, Café, Post, Märkte, Akkordeonspieler, Silvester). Höchstens zwei gleichzeitig, die zweite nur, wenn sie über 34 Blöcke entfernt ist. `S.musikAus` = Schalter in Hilfe und Handy-Menü. `noten(id)` prüft, ob Takte und Akkorde zusammenpassen.

**Winterdienst** (`js/erzraeumen.js`): Schipper, Schieber, Räumfahrzeug (`car_truck` mit Pflug). Räumen = `winter.raeum(x, z, r)` stempelt in die Spurkarte, Neuschnee deckt das langsam wieder zu. Haufen in `haufen`, tauen von selbst. Dazu Deko-Trupp, Musikant, Schneeballschlacht, Atemwolken.

**Deko nach und nach:** Byte 11 jedes Stadt-Vertex ist die Aufbaustufe (1–120, nach Winkel um die Stadt). Der Shader blendet alles über `uDk` aus. Fortschritt `S.winter.dk` (0…1), 9 Minuten Spielzeit; `nachKalender()` holt nach, was in der Abwesenheit passiert wäre. Es gibt keinen Neuaufbau der Stadt beim Abbau.

**Gespräche** (`js/erzklatsch.js`): `merke(art, daten)` sammelt Ereignisse, `lage()` liefert Dauerzustände. `gespraech(p, q)` wägt Themen ab (Aktualität, Gedächtnis `p.hoerte`) und baut Rede und Gegenrede aus Meinungen (`p.mein`, abhängig vom Wesen). `wahl()` entscheidet nach Bedürfnissen, wohin jemand geht. Neues Thema = ein Eintrag in `THEMEN`.

**Demos** (`js/erzdemo.js`): `mehr(anlass, wert)` erhöht den Unmut, ab 1 startet tagsüber eine Demo, danach 25–40 min Pause. Nicht während Verfolgungsjagd, Besuch oder Silvester. Schilder: `x_pl_…` in `tools/winter_voxel.py`.

**U-Bahn** (`js/erzbahn.js`, Ansicht `js/erzbahnkarte.js`, Modelle `tools/bahn_voxel.py` → `img/erz/bahn.bin.gz`): zwei geschlossene Schleifen. `schleife()` liefert zu jedem Weg s Ort und Richtung, `u2.y(s)` die Höhe (Rampe 11,5 %, Tunnelmund bei `PORTAL`). Daraus entstehen Gleise, Tunnel, Züge und Türen. Die alten Tunnelberge gibt es nicht mehr.
- Fahrplan fest über die Zeit (`zugSim`), je Linie zwei Züge im halben Abstand, sanftes Anfahren und Bremsen in `fahrt()`.
- Bauteile örtlich in (u, o, y): u am Grundstück entlang in Fahrtrichtung, o nach außen, y ab Straße. `lok()` rechnet in die Welt um. Höhen: Halle `MF`, Bahnsteig `P`, Gleis `-TIEF`.
- Löcher im Boden: Schablonenpuffer in `oberwelt()`. Erst die Öffnung markieren, dort die Tiefe zurücksetzen, dann das Innere zeichnen. Der Boden der Stadt bleibt unverändert.
- Ansicht unten: `R.unten` oder ein verfolgter Fahrgast unter der Erde → `untenDraw()`. Wände sind einseitig, dadurch schaut man von außen hinein.
- Fahrgäste: `fahrgast()` = Haustür, Treppe, Automat, Sperre, Bahnsteig, Fahrt, Umstieg, Ausgang. Verbindungen in `wege()`. Namen der Stationen stehen in `STATIONEN` und als Schilder in `tools/bahn_voxel.py`.
- Test: 20 Minuten Betrieb in Chromium, 92 Fahrten, 21 mit Umstieg, kein Sprung, niemand hängen geblieben.

**Passendes Verhalten** (`js/erzverhalten.js`): `geste()` wählt nach Regeln mit Grund (Kälte, Wartezeit, Müdigkeit, Musik, Knall, Arbeit), jede Geste hat eine Pause je Person, sonst steht die Figur ruhig. `warte()` beim Warten jede Runde aufrufen, `fertig()` beendet, `pflege()` räumt vergessene Gesten auf. `sitzen()` = feste Gewohnheit je Person. `sprich()`/`hoer()` geben beim Reden Haltung für Sprecher und Zuhörer. `p.warum` nennt den Grund. Neue Haltungen: Winkel in `drawPerson`, Handpunkte in `HAENDE`. Neue Regel statt `pick([...])` für Haltungen verwenden.

## 6.21 Schnee und Schatten
- Zwei Schattenkarten: `SH` (Welt, nur bei Sonnenwechsel neu) und `SD` (`dynPass`, jedes Bild: Leute, Tiere, Autos, Bomben, Wichtel). `shadowAt` multipliziert beide. `flatDraw` und die Platte `under` gibt es nicht mehr, unter Autos liegt `kontakt()`.
- Spurkarte (`erzwinter.js`): 0–115 festgetretener Schnee, 116–243 freier Boden, 244–255 Salz. `winter.am(x, z)` liest sie, daran hängt das Ausrutschen (`rutschSim`).
- `go()` in `erzbetrieb.js` bricht ab, wenn der Platz besetzt ist (vorher endloses Kreisen).
- Wichtel: Beine mit zwei Gelenken (`fuss`, `knie`), der Zyklus `e.ph` folgt dem wirklich gelaufenen Weg.
- Offen aus dem Winter-Auftrag (Etappen 2–5): Winterkleidung und kahle Bäume, Laternen- und Baumdeko, Rauch und Fenster, Fahrzeug-Innenräume, U-Bahn-Ausbau, Umland, Dörfer, Höfe, zweite Stadt, Häuservielfalt.

## 7.0 Spielfigur (`js/erzspieler.js`)
- `createSpieler(X)`; aktiv, solange `R.ich` gesetzt ist. Dann kommt die Kamera aus `spieler.kamera` (früher Ausstieg in `camUpdate`), Tasten und Zeiger gehen zuerst an das Modul, `.eb.ich` blendet die Bomben-Anzeigen aus.
- Kollision: `cityBuild` legt jedes Bauteil in `CITY.teile` ab. Daraus werden je 8×8 Blöcke bei Bedarf Wände (Seitenflächen) und Böden (Oberseiten). Stufe bis 0,56, in der Mine gilt `solid`. Neue Gebäude brauchen nichts Eigenes, nur echte Öffnungen im Modell.
- Eigene Autos stehen in `CITY.eigen` und laufen in allen Schleifen neben `cars` und `jagd` mit. Geparkte Autos wandern beim Einsteigen dorthin. `c.mit` = Mitfahrt im Verkehrsauto.
- Bus: Figur in Buskoordinaten (`P.lx`, `P.lz`), solange `P.bus` gesetzt ist.
- Schnee im Auto: `uSnI` ist der Innenraum (aus dem Glasmodell `_g`), dort liegt keiner. Kränze hängen am Türblatt (`t.kranz`).
- Offen aus dem Auftrag: Finanzamt, Bauamt (je 3 Etagen), Klinik (4 Etagen, Dach, Hubschrauber), Kran, Häuser von innen, Treppen und Aufzüge, Autotüren die aufgehen, Armaturenbrett.

## Feinschliff (Version 705)

- **Schnee:** Beim Liegenbleiben und Tauen entstehen zusammenhängende Flecken (`schnee()` in `js/erzwinter.js`), kein Würfelrauschen mehr.
- **Dächer:** Satellitenschüsseln statt Stabantennen (`antenna` in `tools/city_voxel.py`).
- **Laternen:** stehen am Bordstein (Abstand 11,5 vom Grundstücksrand), mit Abstand zu Zebrastreifen und Haltestellen. Fußgänger weichen ihnen über `CITY.pfosten` aus.
- **U-Bahn-Eingänge:** Steinpflaster rundherum (`js/erzbahn.js`); die Grundfläche `pflaster` in `CITY.foot` verhindert, dass dort Pflanzen wachsen.
- **Kisten:** offene Erzkisten als Paar, nicht bei den Stehplätzen der Imbisse.
- **Balancing:** Recyclingbombe markiert mehr Blöcke (75 + 65 je Stufe) und zahlt mehr sofort aus (30 % + 3 % je Stufe).

## Laufen, Kamera, Schnee (Version 706)

- **Autos:** keine durchgehenden Kästen mehr. `dach()` in `js/erzspieler.js` liest je Stelle die Höhe aus dem Modell; man kann auf Haube und Dach springen und auf fahrenden Autos mitfahren (`P.auf`).
- **Third Person:** Die Kamera bleibt vor hohen Autos stehen (`vorAuto`) und geht an Wänden etwas nach oben.
- **Tasten:** Strg- und Alt-Kürzel des Browsers werden beim Laufen abgefangen. Strg+W kann eine Seite nicht sperren: im Vollbild hilft die Tastensperre (Chrome/Edge), sonst fragt der Browser vor dem Schließen nach. Die Windows-Einrastfunktion (mehrfach Umschalt) lässt sich nur in Windows abschalten.
- **Schnee:** Die Fahrbahn ist grauer Matsch (`fahrbahn()` in `js/erzwinter.js`), Markierungen schimmern durch.

## U-Bahn zu Fuß, Bäume (Version 707)

- **U-Bahn:** `begehbar()` in `js/erzbahn.js` beschreibt Treppen, Halle, Bahnsteige und den Gang zu Station b als Flächen in Seitenkoordinaten; `flaeche`, `frei`, `eingangBei`, `decke`, `zugTuer` nutzen sie. In `js/erzspieler.js` gilt `P.u` (zu Fuß unten) oder `P.zug` (im Wagen).
- **Bäume:** `tree_*` und `wi_baum*` blockieren nur am Stamm; die Kamera nutzt weiter die Krone.
- **Offen:** Züge der Oberfläche als Fahrgast. Haltestangen in den U-Bahn-Wagen haben keine Kollision. Am Stadtrand kann man aus der Welt hinauslaufen.

## 7.1 Fahndung in Erzstadt (`js/erzfahndung.js`)
Nur beim Selbstlaufen (`R.ich`), in Ich-Sicht und von hinten. Beim Verlassen des Modus setzt `aus()` alles zurück. Der Bomben-Modus ist unberührt.
- **Rohbombe** (B oder Knopf „💣 Rohbombe“): Schäden nur durch Umschreiben der betroffenen Dreiecke im Stadt-Puffer (Fenster, kleine Fassadenteile, umkippende Kleinteile), höchstens 10 Schadensorte. Jedes Teil merkt sich `T.o`/`T.n`; die Reparatur schreibt die Originalbytes zurück.
- **Stufen** ab 2/4/6 Knallern: Polizei → Militär, Hubschrauber, Sperren → Panzer. Alle Einheiten teilen sich einen Funk (`F.funk`). Panzer schießen nur Blendgranaten auf den Spieler bei freier Bahn und rufen nie `kaputt()` auf.
- **Flucht**: Passanten tragen `p.flieht` (andere Systeme müssen das wie `p.fest` überspringen). U-Bahn (System aus 707): unten (`P.u`) und im Wagen (`P.zug`) sieht dich niemand, in der fahrenden Bahn sinkt die Stufe nicht.
- **Danach**: höchstens zwei Bautrupps, je Schaden einer. Briefkästen: Finanzamt (Selbstanzeige: eine Stufe weniger), Bauamt (Schaden melden), Post, Klinik.
- Testzugang: `__eb.fahndung.test`.

## 7.2 Bauamt mit drei Etagen
- Modell: `amt_huelle()` in `tools/city_voxel.py` baut Hülle, Decken, Treppenhaus, Schacht, Vorderwand (`_f`) und Dach (`_d`). `bauamt()` richtet ein. Das Finanzamt kann dieselbe Hülle nehmen. Böden bei 0,25 / 3,25 / 6,25.
- `ROOMK.b_bau`: `gl` = weitere Scheiben [x0, x1, y, Höhe], `etagen`, `namen`, `lift` = Mitte des Schachts, `sitze` [x, y, z, Vierteldrehung], `tafeln` [x, y, z, Aufschrift, Titel, Absätze].
- Aufzug: `lifteSim` in `erzspieler.js`, Zustand über `spieler.lift(k)`. Türen gehen nur auf der Etage auf, auf der die Kabine steht.
- Mitarbeiter: Tabelle `AMT` in `erzbetrieb.js`.
- `CITY.innen` hat für Häuser mit `etagen` ein fünftes Feld (hoch). Lichtkarte: Alpha 170 = ein Stockwerk, 255 = bis 9,3 Blöcke Höhe. Ohne das liegt oben Schnee.

### 7.3 Jagd, Bruch, Verletzte
- **Jagd:** Jede Polizei der Stadt jagt den Spieler, auch ohne Stufe (5 s Schonfrist). Streifenwagen werden aus dem Verkehr „geliehen“ und später zurückgesetzt, Figuren mit `uni:'pol'` versteckt und als Verfolger nachgebildet. Lebensbalken `p.hp`.
- **Bruch** (`js/erzbruch.js`): getroffene Flächen werden im Stadt-Puffer auf Größe null gesetzt und als 0,25-Raster mit Loch in einen eigenen Puffer gebaut; Zustand = Originalbytes + Treffer, `heile()` stellt exakt her.
- **Verletzte:** Bein/Arm über `p.ab` in `drawPerson` ausgeblendet, kein Blut. Danach Stufe 3 und alle Uniformierten. Helfer: Zivilisten 5 %, Beamte 90 %, höchstens zwei je Person; nach 60 s holt der Rettungsdienst ab.
- **Rüstung:** Soldaten (`panzer`, 100 Punkte) verlieren kein Glied, Bombe 20–60, Kugel 17; Polizisten Kugel 34.
- **Sturmgewehr:** ausgeschaltete Soldaten lassen es liegen (90 s), +30 Schuss, höchstens 120; Knopf oder Taste G. Trifft nur Uniformierte, nie Zivilisten. Weg nach Festnahme oder Verlassen.
- **Wumms:** `wirf`/`flieg` (Figuren fliegen, `plat` + `gy`), `zeug` (Helme, Ausrüstung), `einschlag` (Radius 0,45, höchstens alle 0,25 s, Teil der normalen Reparatur).

## 7.4 Finanzamt
- `finanzamt()` in `tools/city_voxel.py`, gleiche Hülle wie das Bauamt. `ROOMK.b_fin` erbt Aufzug, Scheiben und Etagen vom Bauamt, eigene `sitze` und `tafeln`. Grüße der Beamten: `GRUSS` in `erzbetrieb.js`.
- Offen: Klinik (4 Etagen, Dach, Hubschrauber), Kran.

## 7.5 Faire Polizei, echte Töne
- **Anlass:** `F.schuld` (Zeitpunkt der letzten Tat). Ohne Tat in den letzten 75 s und ohne Stufe gibt es keine Jagd. Vorher (7.3) jagte jede Polizei immer; auf Wunsch vom 23.12. („nicht fair“) geändert.
- **Sehen:** `kann()` = Reichweite (nachts 35 % kürzer), Sichtfeld, freie Sicht, Auffälligkeit (rennen, langsam gehen, Gruppe). `erkennt()` füllt `q.merk` 0…1. Erst bei 1 gilt er als gesehen (`F.sichtT`), der Ort erreicht die anderen 0,7 s später (`F.post`).
- **Denken:** `planen()` verteilt Aufgaben (zwei jagen, Rest schneidet ab), ohne Sicht bekommt jeder eine eigene Suchstelle (`neueSuche`), nach dem Betreten eines Hauses wird der Eingang bewacht (`F.tor`). `pfad()` = A* auf 1-Block-Raster (`zelle`), höchstens ein Weg je Takt.
- **Zugriff:** stehen bleiben = Festnahme ohne Schaden nach 2 s. Sonst ein Griff alle 1,6 s für alle zusammen, Taser mit 0,65 s Vorwarnung auf die alte Stelle. Streifenwagen bremsen vor Fußgängern. Suche endet nach `SUCHE` = 16 s ohne Sicht.
- **Töne:** `js/erzklang.js`, Dateien und Herkunft (alles CC0) in `snd/erz/`. `klang.spiel(name, {v, rate, x, z, weit})`, `klang.dauer(id, name, laut, tempo, x, z)`. Gilt nur für das Herumlaufen, der Bomben-Modus hat seine alten Töne.

## Bomben-Balance je Mine (Version 760)

- **Freischalten:** jede Bombe hat `mine` (Index in `MINES`); kaufbar erst, wenn diese Mine offen ist (`bOpen`). Gekaufte Bomben bleiben.
- **Sprengkraft:** `bDmg(k, l) = 5 · kraft · (1 + 0,15 · l)`. `kraft` steigt mit der Mine, dadurch verliert die Standardbombe in tiefen Minen.
- **Upgrade-Preise:** `max(20, 4 % vom Kaufpreis) · Spur-Faktor · 1,4^l`.
- **Messung:** headless in Chromium, je Bombe ~50 Würfe auf feste Stellen, Stufe 0 und 5, Erzwert je Wurf. Die neue Bombe einer Mine liegt vor den älteren; in Mine 7 liegen Recycling, Laser und Geschenk auf Stufe 5 nah beieinander. Werte schwanken um grob ±30 %. Nicht mit echten Spielern oder auf Geräten geprüft.

