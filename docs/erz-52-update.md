# Erzbomber 5.2 – Wunschliste vom 22.12.2026, 10:59 (Stand hier pflegen, zuerst lesen)
- [x] 1 Menschen laufen durch Menschen und Busse
- [x] 2 Animationen stocken teils; überall mehr Animation
- [x] 3 Megafon besser
- [x] 4 Blaster cooler und detaillierter
- [x] 5 Kleidung glitcht in der Körpermitte ineinander (alle Menschen)
- [x] 6 Apotheke besser eingerichtet
- [x] 7 Unterschiedliche Schilder, nicht dreimal dasselbe
- [x] 8 Bäume auf dem Gehweg ordentlich (Baumscheibe, Gitter)
- [x] 9 Gullideckel überall, auch an Häusern
- [x] 10 Abläufe und andere Straßendinge flackern im Boden
- [x] 11 Röcke angepasst, Beine beim Sitzen runter und bei allen gleich
- [x] 12 Bus heißt nicht „1 BAHN“, Scheiben durchsichtig, überall echte Scheiben
- [x] 13 Finanzamt und Bauamt als gruselige Autorität, gehen Leute hart an
- [x] 14 Hubschrauber nachts mit Scheinwerfer über der Stadt, ohne den Spieler zu stören
- [x] 15 Hausnummern je Haus einmalig, schöner
- [x] 16 Haustüren gehen auf, wenn jemand hineingeht
- [x] 17 LED-Schilder wechseln
- [x] 18 Banner passend statt Copy-and-paste
- [x] 19 Hecken, Büsche, kleine Hügel
- [x] 20 Mehr Panzer, Basis größer bis zu den Hügeln
- [x] 21 Berge weniger eckig, als Gebirge im Spielstil
- [x] 22 Handy laggt: Lern-App fragt nach dem Gerät (Handy / iPad / PC), eigenes Sparprofil je Gerät (Nachricht 11:06)

## Stand 22.12.2026
- Neue Dateien: `js/erzberge.js` (Gebirge), `js/erzled.js` (Leuchtschriften), `js/geraet.js` (Frage „Handy, iPad oder PC?“, Speicher `gGeraet`).
- Leistung: Profil `PRO` in `erzbomber.js` je Gerät; Sparstufen `FPS.st` 0–2 und Auflösung `FPS.k` werden je Gerät gemerkt (`gErzStufe`, `gErzLeist`). Kleinkram liegt in eigenen Feldern (`cells.fein`) und wird nur in der Nähe gezeichnet.
- Abstand: `alltag.trennen` verschiebt nur die gezeichnete Position (`p.ox/oz`), nie die echte.
- Amtsübergriffe (`uebergriff`, `opferSim` in `erzsturz.js`): erst ab Diktatur-Stufe, nicht im Update-Fenster verraten.
- Offen: auf einem echten Handy ist die Bildrate noch nicht gemessen (hier nur Zeichenmenge).

## 5.3 (22.12.2026)
- Handy-HUD etwa 13 % kleiner, Meldungen kleiner (überall), Update-Hinweis = Schildchen „Neu in …“ (`updTeaser`, geht nach 9 s weg, danach unter „Neuigkeiten“).
- Nachtrag 11:37 (alles in PR 252): Hubschrauber verschwand ab 190 Blöcken Abstand zur Basis (erzbasis.js draw) – behoben; `box()` in cityDraw wurde nie gezeichnet, weil icount danach auf 0 ging – behoben.
- `js/erzbaustelle.js`: Kran (kran_mast/arm/katze/seil/haken), Haus rohbau_0…9, Stand in `S.bau`; echter Schatten über shadowPass.
- Greiftrupp `greif` in erzsturz.js (`pruegel`, `umstell`, Staubwolke G.wolke), nur in der Diktatur-Phase; nicht im Update-Text.
- Gangbild in drawPerson: Standbein bleibt am Boden (dy aus Beinwinkeln), weiches Tempo p.vs, Oberkörperdrehung `dreh`. Prüfwerkzeug: test/pose.py (nicht im Repo).

## 5.4 (22.12.2026, 12:02)
- Bug aus 5.3: `p.lat` fehlte bei Passanten → NaN in der Kopfdrehung → kein Kopf. Neue Felder in drawPerson immer auch bei `makePed`, `newLook`-Figuren und CITY.walk prüfen (test/nan.py).
- `alltag.bewegung(dt)`: p.vm/p.phv/p.yv aus der sichtbaren Bewegung; drawPerson benutzt nur diese. `trennen` schiebt Gehende nur seitlich.
- Trupps: `aufSpur` (fester Abstand auf der Spur des Anführers).
- Gespräche: js/erzgespraech.js (Texte), `rede`/`redeSim`/`thema` in erzstadt.js, Haltungen talkfrag/talkruf/hoert/lacht/winkt, p.rd = Rolle im Gespräch.
- Aufstehen/Hinsetzen: A.sitz und p.sz in drawPerson. Besucher: `visHol` holt jemanden sofort an die Theke.

### 5.4, zweite Runde (12:24–12:45)
- Hände: drawPerson rechnet Griffpunkte `g1/g2` (Oberkörper-Koordinaten) per Kosinussatz in Schulter, Ellbogen und Armdrehung um (`greif`). Gegenstände hängen an `HA2` (Arm-Koordinaten der Hand) oder `auf(seite, nick)` (aufrecht in der Hand). Neue Gegenstände immer so anbinden, nie an `A2` direkt.
- Neue Haltungen: streck, kratz, schuh, gaehn, wippt (`geste` in erzstadt.js, `idle` in erzbetrieb.js), liegestuetz, kniebeuge, schaufel.
- Hund in Teilen (hund_k/kopf/bein/rute, `g.si` = sitzt), Leine endet an `p.hand`. Autofederung `c.KM` (Glas nutzt dieselbe Matrix). Brunnen `CITY.brunnen`. Panzer-Übung `granaten` in erzbasis.js.
- Überschneidungen: `wald()` prüft Bäume, `dinge` in `trennen` lässt Leute um Laternen/Ampeln ausweichen.
- Rock: `rock54()` = Vorderbahn p_rock_v, Rückenbahn p_rock_h, Unterrock p_rock (weit weg nur dieser); Winkel p.rv/p.rh folgen den Beinen.

## 5.5 Tierwelt (22.12.2026, 12:54)
- `js/erztiere.js` (`createTiere`): Weiden (`feld`, k = kuh/schaf/pferd; Handy ohne Pferde), Rehe auf der Lichtung `rotte`, Bauern/Gäste als betrieb-Akteure (role bauer/besuch), Katzen/Ratten auf dem Rasenstreifen (`ort`, `stadtFrei`), Falter an `blumen`. `schreck(x,z,r)` kommt aus cityAlarm.
- Modelle: `tiere55()` in city_voxel.py; je Tier _k/_h/_b/_s und _f (alles in einem, für die Ferne). Maße in `ART` müssen dazu passen.
- Neue Haltungen: putzt, lockt, hockt, giesst; Gegenstände p.eimer, p.buerste. Sprechblasenhöhe `p.bh`.

### Realitäts-Check (22.12., 17:33) – gehört zu 5.6
- Geprüft gegen Deutschland (1 Block ≈ 0,85 m): Rechtsverkehr, Lenkrad links, Geschosshöhe, Laternen, Bänke, Zäune, Kennzeichen, H-Schild, Warnbaken passten.
- Geändert: Furt statt Zebra an Ampeln, Fußgängerampeln (`CITY.fgl`, Modelle fg_kopf/fg_ampel), Rot-Gelb, Schild 350 (`schild_fgu`) am Zebrastreifen, Taxi elfenbein ohne Schachbrett, Gardinen statt dauernd leuchtender Fenster, Kalb ohne Hörner/Euter, nur Kitze gepunktet, Rehe weiter draußen, Ratten eher nachts.
- Bewusst nicht echt: Mine mitten in der Stadt, Herbstbäume neben Blumen und Schmetterlingen, zu kleine Windräder, langsame Autos (18–27 km/h).
