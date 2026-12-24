# Vertretungsplan einrichten (Cloudflare Worker)

Die Lern-App holt den Vertretungsplan nicht direkt aus dem Schulportal (das blockt der Browser).
Sie fragt deinen eigenen kleinen Server bei Cloudflare. Der ist kostenlos.

Dauer: etwa 10 Minuten. Am besten am PC machen.

## 1. Konto anlegen

1. Öffne https://dash.cloudflare.com/sign-up
2. E-Mail und Passwort eingeben, dann die E-Mail bestätigen.
3. Wenn Cloudflare nach einer Website fragt: überspringen. Du brauchst keine.

## 2. Worker anlegen

1. Links im Menü auf **Workers & Pages** (manchmal heißt es **Compute (Workers)**).
2. **Erstellen** → **Worker erstellen** (oder „Mit Hello World beginnen“).
3. Name: `vertretung` → **Bereitstellen** (Deploy).
4. Dann **Code bearbeiten** (Edit code).
5. Den ganzen Beispiel-Code löschen.
6. Diesen Code öffnen, alles kopieren und einfügen:
   https://raw.githubusercontent.com/Brastib/lernen-macht-spa-/main/worker/vertretungsplan-worker.js
7. Oben rechts **Bereitstellen** (Deploy).

## 3. Geheimnisse eintragen

Dein Passwort kommt NICHT in den Code, sondern hier hinein. Cloudflare speichert es verschlüsselt.

1. Zurück zum Worker → **Einstellungen** (Settings) → **Variablen und Geheimnisse** (Variables and Secrets).
2. Viermal **Hinzufügen**. Typ jedes Mal: **Geheimnis** (Secret).

| Name | Was kommt rein |
| --- | --- |
| `SPH_SCHULE` | Die Schul-ID (eine Zahl). Du siehst sie beim Login im Schulportal oben in der Adresse: `...?i=1234` → `1234` |
| `SPH_NUTZER` | Dein Benutzername im Schulportal (z. B. `vorname.nachname`) |
| `SPH_PASSWORT` | Dein Passwort im Schulportal |
| `APP_SCHLUESSEL` | Ein langes Fantasie-Wort, mindestens 20 Zeichen, z. B. vier zufällige Wörter mit Zahlen. Nirgends sonst benutzen! |

3. **Bereitstellen** drücken.

## 4. Testen

1. Oben beim Worker steht die Adresse, z. B. `https://vertretung.deinname.workers.dev`. Kopieren.
2. Im Browser öffnen. Da sollte stehen: „Worker läuft. Ohne richtigen App-Schlüssel gibt es keine Daten.“
   Dann ist alles richtig. Ohne Schlüssel gibt er absichtlich nichts heraus.

## 5. In der App verbinden

1. Lern-App → **Stundenplan** → unten **Vertretungsplan verbinden** (oder oben **•••**).
2. Adresse des Workers und deinen `APP_SCHLUESSEL` eintragen.
3. **Testen**. Wenn „Klappt“ kommt: **Sichern**.

Danach siehst du im Stundenplan: rot = Entfall, orange = Vertretung oder Raumänderung.
Auch auf der Startseite bei „Jetzt / Als Nächstes“.

## Worker-Code aktualisieren (z. B. für Hausaufgaben, Arbeiten, Nachrichten)

1. https://dash.cloudflare.com → **Workers & Pages** → `vertretung` → **Code bearbeiten**.
2. Alles löschen, den Code von diesem Link neu einfügen:
   https://raw.githubusercontent.com/Brastib/lernen-macht-spa-/main/worker/vertretungsplan-worker.js?v=71
   (Die Zahl hinten immer erhöhen, sonst zeigt GitHub manchmal noch den alten Code.)
3. **Bereitstellen**. Die Geheimnisse bleiben, die musst du nicht neu eintragen.

## Wenn etwas nicht klappt

- **„Login abgelehnt“**: Schul-ID, Benutzername oder Passwort falsch. Bei Cloudflare unter Geheimnisse ändern.
  Achtung: Nach mehreren Fehlversuchen sperrt das Schulportal kurz.
- **„Falscher App-Schlüssel“**: In der App nicht genau dasselbe Wort wie bei `APP_SCHLUESSEL`.
- **„Worker nicht erreichbar“**: Adresse prüfen (muss mit `https://` anfangen).
- **Passwort im Schulportal geändert?** Dann auch `SPH_PASSWORT` bei Cloudflare ändern.

## Sicherheit (ehrlich)

- Dein Schulportal-Passwort liegt verschlüsselt bei Cloudflare als Geheimnis. Nicht auf GitHub, nicht in der App.
- Der Worker antwortet nur, wenn der richtige App-Schlüssel mitkommt. Und er nimmt nur Anfragen von deiner App-Seite an.
- Der App-Schlüssel steht in der App und in deinen App-Sicherungen. Wer ihn hat, kann deinen Vertretungsplan lesen (nicht dein Passwort).
  Wenn er mal weg ist: bei Cloudflare einen neuen eintragen und in der App neu verbinden.
- Der Worker liest. Nachrichten schickt er nur, wenn du in der App auf „Senden …“ tippst UND danach „Ja, senden“ bestätigst (dort steht, an wen es geht).
  Beim Lesen einer Nachricht kann das Schulportal sie als gelesen markieren. Er fragt höchstens alle 5 Minuten nach.
- Das ist kein offizielles Angebot des Schulportals. Es nutzt denselben Weg wie die Open-Source-Apps „Lanis-Mobile“ und „pylanis“.
  Wenn das Schulportal seinen Login ändert, kann es aufhören zu klappen.

# Spiele-Server: Weltrangliste und Verbindungshilfe (zweiter Worker)

**Stand 23.12.2026:** Der Worker läuft schon und heißt `lernen` (https://lernen.bastian-buchmann39.workers.dev). Teil A ist fertig.
Es fehlt nur noch **Teil B**, dort überall `lernen` statt `spiele` nehmen. Danach in der App: Spielezentrale → **•••** → **Verbindung prüfen**.

Der Worker macht zwei Dinge:
- **Weltrangliste** (Datenbank `spiele`, schon angelegt).
- **Verbindungshilfe (TURN)**: Wenn Geräte in verschiedenen Netzen sind (z. B. Handy im Mobilfunk, PC bei einem Freund),
  können sie sich oft nicht direkt erreichen. Dann reicht Cloudflare die Daten weiter. Ohne das finden sich Spieler an
  verschiedenen Orten oft nicht. Im selben WLAN geht es auch ohne.

Dauer: etwa 10 Minuten, am besten am PC.

**A. Worker anlegen**
1. https://dash.cloudflare.com → **Workers & Pages** → **Erstellen** → **Worker erstellen**.
2. Name: `spiele` → **Bereitstellen** (Deploy).
3. **Code bearbeiten**, alles löschen, diesen Code einfügen, **Bereitstellen**:
   https://raw.githubusercontent.com/Brastib/lernen-macht-spa-/main/worker/spiele-worker.js
4. Zurück zum Worker → **Einstellungen** (Settings) → **Bindungen** (Bindings) → **Hinzufügen** → **D1-Datenbank**.
   Variablenname: `DB`, Datenbank: `spiele` → **Bereitstellen**.

**B. Verbindungshilfe (TURN) einschalten**
5. Im Cloudflare-Dashboard links **Realtime** (früher „Calls“) → **TURN-Server** → **Erstellen** (Create TURN key). Name z. B. `spiele`.
6. Cloudflare zeigt jetzt zwei Werte: die **Turn Token ID** und den **API-Token**. Der API-Token wird nur einmal gezeigt, also gleich weitermachen.
7. Worker `spiele` → **Einstellungen** → **Variablen und Geheimnisse** → **Hinzufügen**, Typ **Geheimnis** (Secret):
   - Name `TURN_KEY_ID`, Wert = Turn Token ID
   - Name `TURN_KEY_TOKEN`, Wert = API-Token
   → **Bereitstellen**.
8. Testen: Die Adresse oben beim Worker mit `/ping` dahinter im Browser öffnen (z. B. `https://spiele.deinname.workers.dev/ping`).
   Da muss `{"ok":true,"turn":true}` stehen. Bei `"turn":false` fehlen die Geheimnisse aus Schritt 7.

Cloudflare hat für TURN ein kostenloses Kontingent; für ein paar Freunde reicht das normalerweise. Den aktuellen Stand zeigt das Dashboard unter Realtime.

**C. In der App**
Die App findet den Server von selbst, wenn der Vertretungsplan verbunden ist (gleicher Name vor `.workers.dev`).
Sonst: Spielezentrale → **•••** → **Server für Weltrangliste** → Adresse eintragen.
Freunde bekommen die Adresse über deinen Einladungslink (Spielezentrale → Freundescode teilen). Deshalb den Link neu schicken, nachdem der Server läuft.


# Weiterleiter für Grubenfest online (dritter Worker, `lernapp-relay`)

Macht, dass Grubenfest online auch zwischen Netzen geht, die Direktverbindungen sperren. Kostenloser Tarif reicht. Speichert nichts.

1. Diesen Link öffnen und bei Cloudflare anmelden:
   https://deploy.workers.cloudflare.com/?url=https://github.com/Brastib/lernen-macht-spa-/tree/main/worker/relay
2. GitHub-Konto auswählen. Den Namen **`lernapp-relay` nicht ändern**, sonst findet die App ihn nicht.
3. **Erstellen und bereitstellen** drücken und etwa eine Minute warten.
4. Test: https://lernapp-relay.bastian-buchmann39.workers.dev/ping muss `{"ok":true,"relay":1}` zeigen.

Grenzen im kostenlosen Tarif: 100.000 Anfragen am Tag, 20 Nachrichten zählen als eine. Ist das Limit erreicht, geht es am nächsten Tag weiter.
