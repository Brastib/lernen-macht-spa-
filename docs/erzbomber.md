# Erzbomber – technische Notizen

Voxel-Bombenspiel in `js/erzbomber.js` (eigener WebGL2-Renderer, kein Framework).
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
