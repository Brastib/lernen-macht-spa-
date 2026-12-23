# Voxel City: Herkunft aller Klänge

Das Spiel enthält **keine fremden Klangdateien**. Alle Geräusche werden in `js/city/klang.js` berechnet, das Lied steht als Noten in `js/city/musik.js` und wurde für dieses Spiel geschrieben. Es gibt also keine fremden Lizenzen.

Kommt später eine Datei dazu (nur CC0 erlaubt), gehört sie hier in eine Zeile: Datei, Quelle, Lizenz, Adresse. `tests/city/klang.test.mjs` schlägt sonst fehl.

| Datei | Quelle | Lizenz | Adresse |
|---|---|---|---|
| (keine) | | | |

## Geräusche: 44 Klänge, 80 Fassungen

| Gruppe | Klänge (Zahl der Fassungen) |
|---|---|
| Ui | `klick` (2), `waehlen` (1), `zu` (1), `ja` (1), `nein` (1), `kauf` (2), `einnahme` (3), `platzieren` (2), `hinweis` (1), `warnung` (1), `monat` (1), `verlust` (1), `einzug` (1), `fertig` (1), `ziel` (1), `rang` (1), `hallo` (6) |
| Bau | `hammer` (3), `bagger` (2), `mischer` (2), `stahl` (3), `ziegel` (3), `saege` (2), `abriss` (2) |
| Leute | `schritt` (5), `tuer` (1), `aufzug` (1), `kasse` (3) |
| Straße | `autoS` (1), `lkwS` (1), `reifenS` (1), `hupe` (2) |
| Rettung | `sireneS` (1), `brandS` (1), `wasserS` (1), `alarm` (1), `gerettet` (1) |
| Umgebung | `regenS` (1), `windS` (1), `stadtS` (1), `grillenS` (1), `donner` (3), `vogel` (6), `feuerwerk` (3) |

Ein S am Ende heißt: Dauerklang, läuft als nahtlose Schleife.

## Musik

Ein eigenes Lied in sieben Fassungen: Tag, Baustelle, Abend, Nacht, Regen, Schnee, Krise.
