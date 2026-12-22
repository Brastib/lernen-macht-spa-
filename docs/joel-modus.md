# Joel-Modus (5.6, 22.12.2026)

Joels eigenes Spiel „Blast Isle“ (`joel.html`, aus seiner Datei übernommen) läuft im Vollbild-iframe (`js/joel.js`).
Oberfläche und Look sind seine Version; nichts vom Erzbomber-HUD hineinmischen.

- **Start:** Profil „Jöhl“ (auch Joehl) → sofort nur dieser Modus: beim Tippen auf Erzbomber, nach dem Anlegen des Profils, und beim App-Start, wenn nur Jöhl ein Profil hat. Sonst Hilfe/Menü → „Joel-Modus“. Zurück: Menu → „Back to the app“.
- **Spielstand:** localStorage `blast`, pro Gerät und Browser, ohne Konto. Gleiche Adresse (Domain) = gleicher Stand; andere Domain geht technisch nicht, dafür Speichercode in den Einstellungen. `clean()` rechnet alte Stände um (`v: 2`).
- **Balance:** `BOMBS[i].up` = Grundpreise, je Stufe ×1,7. Alle Upgrades: Bombe 904, Streu 2.045, Flummi 5.549, Weihnacht 18.643. Einnahmen gemessen mit `jeco.py`.
- **Bomben:** 0 normal, 4 Streu (Radius 1,8 = volle normale; `pow` = Anzahl), 6 Flummi (`hops`, `bounce()`), 8 Weihnacht (`gifts` = 4 Ecken, zusammen 9).
- **Gold:** ein Los je Wurf in `drop()` (1 zu 1000); trifft es, ist dieser Wurf golden und der Skin freigeschaltet.
- Three.js r128 und Pixelify Sans liegen in `vendor/`, damit es offline geht.
- Tests (nicht im Repo): `/home/claude/test/jtest.py`, `jeco.py`, `japp.py`.
