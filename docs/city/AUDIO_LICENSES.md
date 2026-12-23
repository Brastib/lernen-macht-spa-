# Voxel City: Herkunft aller Klänge

Das Spiel enthält **keine fremden Klangdateien**. Alle Geräusche werden in `js/city/klang.js` berechnet, alle Musikstücke stehen als Noten in `js/city/musik.js` und wurden für dieses Spiel geschrieben. Es gibt also keine fremden Lizenzen.

Kommt später eine Datei dazu (nur CC0 erlaubt), gehört sie hier in eine Zeile: Datei, Quelle, Lizenz, Adresse. `tests/city/klang.test.mjs` schlägt sonst fehl.

| Datei | Quelle | Lizenz | Adresse |
|---|---|---|---|
| (keine) | | | |

## Geräusche: 101 Klänge, 213 Fassungen

| Gruppe | Klänge (Zahl der Fassungen) |
|---|---|
| Ui | `klick` (3), `waehlen` (2), `auf` (1), `zu` (1), `ja` (2), `nein` (1), `kauf` (2), `einnahme` (2), `platzieren` (2), `ziel` (1), `hinweis` (1), `warnung` (1), `monat` (1), `verlust` (1), `speichern` (1), `einzug` (1), `rang` (1) |
| Bau | `hammer` (4), `nagler` (2), `saege` (2), `handsaege` (2), `bohrer` (2), `presslufthammer` (2), `bagger` (2), `schaufel` (3), `kran` (2), `mischer` (2), `geruest` (4), `stahl` (2), `ziegel` (4), `kelle` (2), `schweissen` (2), `glas` (2), `farbe` (2), `kies` (2), `fertig` (1), `abriss` (2), `rueck` (1) |
| Leute | `schritt` (8), `schrittnass` (4), `schrittschnee` (5), `tuer` (2), `ladenglocke` (2), `kasse` (2), `piep` (2), `aufzug` (1), `aufzugfahrt` (1), `telefon` (2), `rede` (8), `hallo` (6), `lachen` (3), `tasten` (3), `geschirr` (3), `maschine` (2), `schulgong` (1), `kinder` (3), `hund` (3), `katze` (2), `fahrradklingel` (1), `jubel` (2) |
| Straße | `autoS` (1), `lkwS` (1), `reifenS` (1), `nassS` (1), `hupe` (4), `lkwhupe` (1), `bremse` (3), `druckluft` (2), `blinker` (1), `anlassen` (2), `autotuer` (2), `palette` (2) |
| Rettung | `sireneS` (1), `brandS` (1), `wasserS` (1), `alarm` (1), `zischen` (2), `glasbruch` (2), `gerettet` (1), `funk` (3) |
| Umgebung | `regenS` (1), `gussS` (1), `dachS` (1), `windS` (1), `boeS` (1), `blaetterS` (1), `stadtS` (1), `stimmenS` (1), `grillenS` (1), `feuerwerk` (4), `donner` (3), `donnerfern` (3), `amsel` (4), `meise` (3), `spatz` (4), `taube` (2), `kraehe` (2), `eule` (2), `glocke` (1), `flugzeug` (1), `traufe` (5) |

Ein S am Ende heißt: Dauerklang, läuft als nahtlose Schleife.

## Musik: 10 Stücke

| Lage | Stücke |
|---|---|
| Tag | Morgenkaffee, Skyline, Boulevard |
| Abend | Feierabend |
| Nacht | Lichter der Stadt, Letzte Bahn |
| Regen | Unterm Regenschirm |
| Baustelle | Richtfest |
| Schnee | Schneeflocken |
| Krise | Blaulicht |
