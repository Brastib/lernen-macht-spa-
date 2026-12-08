// Religion-Kurs (ev. Religion, Lernkontrolle Dezember 2026): Inhalt für den Kurs-Baukasten (js/course.js).
// Themen nach dem Fragenblatt: Name Jesus Christus, menschlicher/göttlicher Jesus, Hildegard von Bingen,
// Bekennende Kirche / Deutsche Christen, Bonhoeffer und der Mordanschlag (Gründe dafür/dagegen).
// Ergänzt nach Buchseiten S. 68 (Jesus-Bilder, Name), S. 70 (Kreuzweg), S. 131 (Hildegard-Bilder), S. 132–133 (Bonhoeffer, Steuerrad).
import { openCourse } from './course.js';

const UNITS = [
  { name: 'Jesus Christus', short: 'Jesus', color: '#3b6fd8', lessons: [
    { id: 'r-name', t: 'Der Name Jesus Christus', learn: [
      '<b>Jesus</b> kommt vom hebräischen <b>Jeschua</b> (Jehoschua) und bedeutet <b>„Gott rettet“</b> bzw. „Gott hilft“. Das war damals ein häufiger Vorname.',
      '<b>Christus</b> ist <b>kein Nachname</b>, sondern ein <b>Titel</b>. Er kommt vom griechischen <b>Christos</b> und heißt <b>„der Gesalbte“</b>. Auf Hebräisch heißt das <b>Maschiach → Messias</b>.',
      'Im alten Israel wurden <b>Könige (und Priester) gesalbt</b>. „Jesus Christus“ ist also ein Bekenntnis: <b>Jesus ist der von Gott gesandte Retter/Messias</b>.'],
      qs: [
        { q: 'Was bedeutet der Name „Jesus“?', a: ['Gott rettet', 'der Gesalbte', 'Sohn Davids'], w: 'Jeschua = Gott rettet/hilft.' },
        { q: 'Was bedeutet „Christus“?', a: ['der Gesalbte', 'Gott rettet', 'der Zimmermann'], w: 'Griechisch Christos = der Gesalbte.' },
        { q: 'Ist „Christus“ ein Nachname?', a: ['Nein, ein Titel', 'Ja, Familienname', 'Ja, Name des Vaters'], w: 'Er ist ein Titel und ein Bekenntnis.' },
        { q: 'Welches hebräische Wort steckt hinter „Christus“?', a: ['Messias', 'Halleluja', 'Amen'], w: 'Maschiach = Messias = der Gesalbte.' },
        { q: 'Wer wurde im alten Israel gesalbt?', a: ['Könige und Priester', 'alle Kinder', 'Händler'], w: 'Die Salbung zeigt: von Gott eingesetzt.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Jesus', 'Gott rettet'], ['Christus', 'der Gesalbte'], ['Messias', 'hebräisch für Gesalbter'], ['Jesus Christus', 'Bekenntnis: Jesus ist der Retter']] },
        { q: 'Was verbindet der Name „Jesus Christus“ laut Buch?', a: ['Vorname und Titel', 'Vorname und Nachname', 'zwei Vornamen'], w: 'Jesus = Vorname, Christus = Titel.' },
        { q: 'Wie muss man „Jesus Christus“ eigentlich verstehen?', a: ['Jesus, der der Christus ist', 'Jesus, Sohn von Christus', 'Jesus aus Christus'], w: 'So steht es im Buch (S. 68).' },
        { q: 'Was ist der Name „Jesus Christus“ deshalb schon?', a: ['ein urchristliches Glaubensbekenntnis', 'ein Gebet aus dem Mittelalter', 'ein Ortsname'], w: 'Wer ihn ausspricht, bekennt: Jesus ist der Gesalbte.' },
        { t: 'match', q: 'Was steckt im Namen? Ordne zu:', pairs: [['Jesus', 'das Menschliche (historischer Jesus von Nazareth)'], ['Christus', 'das Göttliche']] },
        { t: 'type', q: 'Christus bedeutet „der …“?', ans: ['Gesalbte', 'gesalbte'], w: 'Christus = der Gesalbte.' }] },
    { id: 'r-kreuzweg', t: 'Kreuzweg – Geteiltes Leid ist halbes Leid (S. 70)', learn: [
      'In vielen <b>katholischen Kirchen</b> gibt es einen <b>Kreuzweg</b>: An mehreren Orten im Kirchenraum hängen Bilder der <b>Leidensgeschichte Jesu</b> (Stationen). In der <b>Passionszeit</b> (vor Ostern) geht man sie nacheinander ab.',
      'Dabei denkt man an das <b>Leiden Jesu</b> und an das <b>Leid der Menschen heute</b>. Weil Jesus als <b>Mensch</b> gelitten hat, kann er unseren Schmerz <b>verstehen</b>. Weil er zugleich <b>Gott</b> ist, kann man sich an ihn wenden und um <b>Beistand</b> bitten.',
      'Die Bilder im Buch zeigen Jesus neben Menschen von heute: <b>Trauer am Grab</b> (A), <b>Gefängnis</b> (B), <b>Krankheit im Krankenhaus</b> (C), <b>Leben im Rollstuhl</b> (D), <b>Mobbing/Ausgrenzung</b> (E). Botschaft: <b>Geteiltes Leid ist halbes Leid</b> – niemand ist mit seinem Leid allein.',
      '<b>Reihenfolge der Leidensgeschichte</b>: Einzug in Jerusalem → letztes Abendmahl → Verhaftung in Gethsemane → Verhör beim Hohepriester → Urteil durch Pilatus → verspottet und geschlagen → Kreuz tragen nach Golgatha, Zusammenbruch → Simon von Kyrene trägt das Kreuz → ans Kreuz genagelt → Soldaten losen um die Kleider → Jesus stirbt → Grablegung im Felsengrab → das Grab ist leer → der Auferstandene begegnet Menschen. (Verspottet wurde Jesus schon beim Hohepriester und noch einmal von den Soldaten nach dem Urteil.)'],
      qs: [
        { q: 'Was ist ein Kreuzweg?', a: ['Bilder der Leidensgeschichte Jesu, die man nacheinander abgeht', 'ein Wanderweg zu einem Kloster', 'ein Gebet zu Weihnachten'], w: 'Stationen im Kirchenraum.' },
        { q: 'Wann geht man den Kreuzweg meistens?', a: ['in der Passionszeit vor Ostern', 'im Advent', 'an Pfingsten'], w: 'Passion = Leiden.' },
        { q: 'Warum kann Jesus unser Leid verstehen?', a: ['Weil er als Mensch selbst sehr gelitten hat', 'Weil er nie gelitten hat', 'Weil er Priester war'], w: 'So steht es im Text S. 70.' },
        { q: 'Warum darf man sich mit seinem Leid an Jesus wenden?', a: ['Weil er zugleich auch Gott ist', 'Weil er reich war', 'Weil er in Rom lebte'], w: 'Man kann ihn um Beistand bitten.' },
        { q: 'Was bedeutet „Geteiltes Leid ist halbes Leid“?', a: ['Wer Leid mit jemandem teilt, trägt leichter daran', 'Leid wird halbiert, wenn man es verschweigt', 'Nur die Hälfte der Menschen leidet'], w: 'Nicht allein sein macht es leichter.' },
        { q: 'Wo wurde Jesus verhaftet?', a: ['im Garten Gethsemane', 'in Nazareth', 'auf Golgatha'], w: 'Station M.' },
        { q: 'Wer verurteilte Jesus zum Tod?', a: ['Pontius Pilatus', 'der Hohepriester', 'Herodes'], w: 'Der römische Statthalter.' },
        { q: 'Wer half Jesus, das Kreuz zu tragen?', a: ['Simon von Kyrene', 'Petrus', 'Johannes'], w: 'Station L.' },
        { q: 'Wie heißt der Hügel der Kreuzigung?', a: ['Golgatha', 'Sinai', 'Ölberg'], w: 'Station G.' },
        { t: 'order', sep: ' → ', q: 'Ordne den Anfang der Leidensgeschichte:', seq: ['Jesus zieht mit seinen Jüngern in Jerusalem ein (K)', 'Jesus feiert das letzte Abendmahl (F)', 'Jesus wird im Garten Gethsemane verhaftet (M)', 'Jesus wird im Haus des Hohepriesters verhört (J)', 'Pontius Pilatus verurteilt Jesus zum Tode (H)', 'Jesus wird verspottet und geschlagen (D)', 'Jesus trägt sein Kreuz nach Golgatha und bricht zusammen (G)'] },
        { t: 'order', sep: ' → ', q: 'Ordne das Ende der Leidensgeschichte:', seq: ['Simon von Kyrene trägt für Jesus das Kreuz (L)', 'Jesus wird ans Kreuz genagelt (I)', 'Die Soldaten losen um seine Kleider (A)', 'Jesus stirbt am Kreuz (C)', 'Der Leichnam wird ins Felsengrab gelegt (N)', 'Das Grab ist leer (B)', 'Der Auferstandene begegnet Menschen (E)'] },
        { t: 'type', q: 'Wie heißt der Garten, in dem Jesus verhaftet wurde?', ans: ['Gethsemane', 'Getsemani', 'Gethsemani'], w: 'Garten Gethsemane am Ölberg.' }] },
    { id: 'r-mensch', t: 'Menschlicher und göttlicher Jesus', learn: [
      '<b>Menschlicher (historischer) Jesus</b>: lebte etwa <b>4 v. Chr. bis 30 n. Chr.</b>, war <b>Jude</b>, wuchs in <b>Nazareth</b> auf, Mutter <b>Maria</b>, Beruf wie Josef Bauhandwerker/Zimmermann. Er zog als <b>Wanderprediger</b> durch Galiläa, hatte Jünger und wurde unter <b>Pontius Pilatus gekreuzigt</b>. Auch nichtchristliche Schreiber (z. B. <b>Tacitus, Flavius Josephus</b>) erwähnen ihn.',
      '<b>Göttlicher Jesus</b> (Glaube): Christen bekennen Jesus als <b>Sohn Gottes</b>. Dazu gehören <b>Wunder</b>, die <b>Auferstehung</b> an Ostern, Vergebung der Sünden und die Lehre vom <b>Reich Gottes</b>.',
      'Die Kirche sagt: Jesus ist <b>„wahrer Mensch und wahrer Gott“</b> zugleich (Konzil von Chalcedon 451). Den menschlichen Jesus kann man <b>historisch</b> untersuchen, den göttlichen nur <b>glauben</b>.'],
      qs: [
        { q: 'Was gehört zum MENSCHLICHEN Jesus?', a: ['Er wurde gekreuzigt', 'Er ist auferstanden', 'Er ist Gottes Sohn'], w: 'Die Kreuzigung ist historisch belegt.' },
        { q: 'Was gehört zum GÖTTLICHEN Jesus?', a: ['die Auferstehung', 'seine Herkunft aus Nazareth', 'seine Mutter Maria'], w: 'Die Auferstehung ist Glaubensinhalt.' },
        { q: 'Welcher Religion gehörte Jesus an?', a: ['dem Judentum', 'dem Christentum', 'dem Islam'], w: 'Jesus war Jude.' },
        { q: 'Unter wem wurde Jesus gekreuzigt?', a: ['Pontius Pilatus', 'Kaiser Nero', 'König David'], w: 'Römischer Statthalter.' },
        { q: 'Was sagt die Kirche über Jesus?', a: ['wahrer Mensch und wahrer Gott', 'nur Mensch', 'nur Gott, kein Mensch'], w: 'Beides zugleich.' },
        { q: 'Welcher NICHT-christliche Schreiber erwähnt Jesus?', a: ['Tacitus', 'Paulus', 'Lukas'], w: 'Römischer Geschichtsschreiber.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Wanderprediger in Galiläa', 'menschlicher Jesus'], ['Auferstehung', 'göttlicher Jesus (Glaube)'], ['Tacitus', 'nichtchristliche Quelle'], ['Chalcedon 451', 'wahrer Mensch und wahrer Gott']] }] },
  ] },
  { name: 'Hildegard von Bingen', short: 'Hildegard', color: '#16a37f', lessons: [
    { id: 'r-hild', t: 'Lebenslauf Hildegard', learn: [
      '<b>1098</b> geboren in <b>Bermersheim</b> (Rheinhessen), als 10. Kind einer Adelsfamilie. Schon als Kind hat sie <b>Visionen</b>.',
      'Mit etwa <b>8 Jahren</b> kommt sie zu <b>Jutta von Sponheim</b> ins Kloster <b>Disibodenberg</b>. <b>1136</b> wird sie nach Juttas Tod <b>Leiterin (Magistra)</b> der Frauen.',
      '<b>1141</b> beginnt sie ihr Visionsbuch <b>„Scivias“ (Wisse die Wege)</b>. Um <b>1150</b> gründet sie das Kloster <b>Rupertsberg bei Bingen</b>, <b>1165</b> das Kloster <b>Eibingen</b>.',
      'Sie schreibt über <b>Heilkunde und Natur</b>, komponiert <b>Musik</b>, hält <b>Predigtreisen</b> und schreibt Briefe an Papst und <b>Kaiser Barbarossa</b>. Sie stirbt am <b>17. September 1179</b>. <b>2012</b> wird sie heiliggesprochen und zur <b>Kirchenlehrerin</b> erhoben.'],
      qs: [
        { q: 'Wann wurde Hildegard geboren?', a: ['1098', '1179', '1517'], w: '1098 in Bermersheim.' },
        { q: 'Wann starb Hildegard?', a: ['1179', '1098', '1250'], w: '17. September 1179.' },
        { q: 'In welches Kloster kam sie als Kind?', a: ['Disibodenberg', 'Rupertsberg', 'Wittenberg'], w: 'Mit etwa 8 Jahren zu Jutta von Sponheim.' },
        { q: 'Welches Kloster gründete sie bei Bingen?', a: ['Rupertsberg', 'Disibodenberg', 'Maria Laach'], w: 'Um 1150.' },
        { q: 'Wie heißt ihr bekanntes Visionsbuch?', a: ['Scivias', 'Bibel', 'Confessiones'], w: '„Wisse die Wege“.' },
        { q: 'Was hatte Hildegard schon als Kind?', a: ['Visionen', 'eine eigene Schule', 'ein Kloster'], w: 'Sie sah Bilder von Gott.' },
        { q: 'Wofür ist sie außerdem bekannt?', a: ['Heilkunde, Musik, Naturkunde', 'Erfindung des Buchdrucks', 'Reformation'], w: 'Sie war sehr vielseitig.' },
        { t: 'order', sep: ' → ', q: 'Bring den Lebenslauf in die richtige Reihenfolge:', seq: ['1098 Geburt in Bermersheim', 'als Kind ins Kloster Disibodenberg', '1136 Leiterin der Frauen', '1141 Beginn von „Scivias“', 'um 1150 Kloster Rupertsberg', '1179 Tod'] }] },
    { id: 'r-hildbild', t: 'Bilder und Texte zu Hildegard (S. 131)', learn: [
      'Lösung zu S. 131 Nr. 1 (Bild → Text): <b>1 → d</b> Eltern bringen die <b>Achtjährige</b> ins Kloster · <b>2 → h</b> als 12-Jährige mit <b>Jutta von Sponheim</b> · <b>3 → a</b> pflanzt <b>Heilkräuter</b> · <b>4 → g</b> schreibt <b>Briefe</b>.',
      '<b>5 → c</b> singt mit Mitschwestern ihre <b>Kompositionen</b> · <b>6 → j</b> empfängt <b>Visionen</b> (das große runde Bild) · <b>7 → e</b> <b>Papst Eugen III.</b> erlaubt die Verbreitung ihrer Visionen · <b>8 → i</b> trifft <b>Kaiser Friedrich Barbarossa</b>.',
      '<b>9 → f</b> Abschied von ihrer Freundin <b>Richardis</b> (reitet weg) · <b>10 → l</b> baut ein eigenes Kloster auf dem <b>Rupertsberg</b> · <b>11 → b</b> <b>predigt</b> in Kirchen · <b>12 → k</b> auf dem <b>Sterbebett</b>.',
      '<b>Spiritualität und Zähneputzen</b> (Nr. 2): Für Hildegard gehören <b>Körper und Seele zusammen</b>. Wer gut für seinen Körper sorgt (Gesundheit, Heilkräuter, Ernährung), sorgt auch für seine Seele. Und wie Zähneputzen braucht der Glaube <b>tägliche Pflege</b> – Gebet und Stille als feste Gewohnheit, nicht nur ab und zu.'],
      qs: [
        { t: 'match', q: 'Bild → Text (Teil 1):', pairs: [['Bild 1: Eltern mit Kind an der Klostertür', 'd: als Achtjährige ins Kloster gebracht'], ['Bild 2: Mädchen liest mit einer Nonne', 'h: als 12-Jährige mit Jutta von Sponheim'], ['Bild 3: Nonne pflanzt im Garten', 'a: pflanzt Heilkräuter an'], ['Bild 4: Nonne am Schreibpult mit Schriftrollen', 'g: schreibt Briefe']] },
        { t: 'match', q: 'Bild → Text (Teil 2):', pairs: [['Bild 5: drei Nonnen mit Notenblättern', 'c: singt ihre Kompositionen'], ['Bild 6: Nonne vor großem runden Bild', 'j: empfängt Visionen'], ['Bild 7: Mann auf Thron mit Kreuz', 'e: Papst Eugen III. erlaubt die Visionen'], ['Bild 8: Mann mit Krone', 'i: trifft Kaiser Barbarossa']] },
        { t: 'match', q: 'Bild → Text (Teil 3):', pairs: [['Bild 9: Reiterin zieht weg, Nonnen winken', 'f: Abschied von Richardis'], ['Bild 10: Klostergebäude mit zwei Türmen', 'l: Kloster auf dem Rupertsberg'], ['Bild 11: Nonne spricht von der Kanzel', 'b: verkündet das Wort Gottes'], ['Bild 12: Nonne im Bett, andere beten', 'k: auf dem Sterbebett']] },
        { q: 'Wie hieß Hildegards Mentorin im Kloster?', a: ['Jutta von Sponheim', 'Richardis', 'Maria von Wedemeyer'], w: 'Bild 2 / Text h.' },
        { q: 'Welcher Papst erlaubte die Verbreitung ihrer Visionen?', a: ['Eugen III.', 'Gregor I.', 'Leo X.'], w: 'Bild 7 / Text e.' },
        { q: 'Welchen Kaiser traf Hildegard?', a: ['Friedrich Barbarossa', 'Karl den Großen', 'Otto den Großen'], w: 'Bild 8 / Text i.' },
        { q: 'Von wem musste sich Hildegard verabschieden?', a: ['von ihrer Freundin Richardis', 'von Jutta von Sponheim', 'vom Papst'], w: 'Bild 9 / Text f.' },
        { q: 'Was hat Spiritualität mit Zähneputzen zu tun – im Sinne Hildegards?', a: ['Körper und Seele gehören zusammen und brauchen tägliche Pflege', 'Gar nichts, das eine ist Glaube, das andere Hygiene', 'Man soll beim Zähneputzen beten, sonst gilt es nicht'], w: 'Ganzheitlich: Leib und Seele, jeden Tag.' },
        { t: 'type', q: 'Wie heißt der Berg bei Bingen, auf dem Hildegard ihr eigenes Kloster baute?', ans: ['Rupertsberg'], w: 'Text l.' }] },
  ] },
  { name: 'Kirche im Nationalsozialismus', short: 'Kirche im NS', color: '#c2417f', lessons: [
    { id: 'r-dc', t: 'Deutsche Christen', learn: [
      'Die <b>Deutschen Christen</b> (gegründet <b>1932</b>) waren eine Gruppe in der evangelischen Kirche, die den <b>Nationalsozialismus unterstützte</b>.',
      'Sie wollten eine <b>Reichskirche</b> mit <b>Führerprinzip</b> (Reichsbischof <b>Ludwig Müller</b>, 1933) und den <b>„Arierparagraphen“</b>: Christen jüdischer Herkunft sollten <b>keine Pfarrer</b> sein dürfen.',
      'Sie wollten das <b>Alte Testament abschaffen</b>, weil es jüdisch ist, und stellten Jesus als „arischen Kämpfer“ dar. Bei den Kirchenwahlen <b>1933</b> gewannen sie etwa zwei Drittel.'],
      qs: [
        { q: 'Wie standen die Deutschen Christen zum NS?', a: ['Sie unterstützten ihn', 'Sie bekämpften ihn', 'Sie waren neutral'], w: 'Sie wollten Kirche und NS verbinden.' },
        { q: 'Was wollten die Deutschen Christen abschaffen?', a: ['das Alte Testament', 'das Neue Testament', 'Weihnachten'], w: 'Weil es jüdisch ist.' },
        { q: 'Was bedeutete der Arierparagraph in der Kirche?', a: ['Christen jüdischer Herkunft durften keine Pfarrer sein', 'Alle Pfarrer mussten Soldat werden', 'Frauen durften Pfarrerin werden'], w: 'Ausgrenzung nach „Rasse“.' },
        { q: 'Wer wurde 1933 Reichsbischof?', a: ['Ludwig Müller', 'Martin Niemöller', 'Karl Barth'], w: 'Er gehörte zu den Deutschen Christen.' }] },
    { id: 'r-bk', t: 'Bekennende Kirche', learn: [
      '<b>1933</b> gründete Pfarrer <b>Martin Niemöller</b> den <b>Pfarrernotbund</b> gegen den Arierparagraphen. Daraus wurde die <b>Bekennende Kirche</b>.',
      '<b>Mai 1934</b>: <b>Barmer Theologische Erklärung</b> (Hauptautor <b>Karl Barth</b>). Kern: <b>Allein Jesus Christus</b> ist das Wort Gottes. Der Staat darf der Kirche <b>nicht vorschreiben</b>, was sie glaubt.',
      'Bekannte Mitglieder: <b>Niemöller</b> (1938–1945 im KZ) und <b>Dietrich Bonhoeffer</b>. Viele Mitglieder wurden verfolgt. Aber: Die Bekennende Kirche wehrte sich vor allem für die <b>Kirche</b>, nur wenige auch offen für die verfolgten <b>Juden</b>.'],
      qs: [
        { q: 'Wogegen wehrte sich die Bekennende Kirche?', a: ['gegen Einmischung des NS-Staats in die Kirche', 'gegen die Bibel', 'gegen Kirchensteuer'], w: 'Glaube bestimmt die Kirche, nicht der Staat.' },
        { q: 'Wie heißt die wichtige Erklärung von 1934?', a: ['Barmer Theologische Erklärung', 'Wittenberger Thesen', 'Augsburger Bekenntnis'], w: 'Synode in Barmen (Wuppertal).' },
        { q: 'Wer gründete den Pfarrernotbund?', a: ['Martin Niemöller', 'Ludwig Müller', 'Adolf Hitler'], w: '1933, gegen den Arierparagraphen.' },
        { q: 'Was ist der Kern der Barmer Erklärung?', a: ['Allein Jesus Christus ist Gottes Wort', 'Der Führer ist Gottes Wort', 'Die Kirche gehört dem Staat'], w: 'Nicht Staat oder Führer.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Arierparagraph', 'keine Pfarrer jüdischer Herkunft'], ['Barmer Erklärung', '1934, Karl Barth'], ['Ludwig Müller', 'Reichsbischof'], ['Martin Niemöller', 'Pfarrernotbund']] }] },
    { id: 'r-bonhleben', t: 'Lebenslauf Dietrich Bonhoeffer (S. 132)', learn: [
      '<b>1906</b> (4. Februar) geboren in <b>Breslau</b> · <b>1912</b> Umzug nach <b>Berlin</b> · <b>1923</b> Abitur, Theologiestudium in <b>Tübingen</b> · <b>1924–1930</b> Studium und Arbeit in <b>Rom, Barcelona, New York und Berlin</b>, wird <b>Doktor und Professor</b> der Theologie.',
      '<b>1931</b> Dozent und Hilfsprediger in Berlin · <b>1933</b> nach Hitlers Machtantritt: Aufbau einer <b>kirchlichen Opposition</b>; ab <b>Oktober 1933</b> Pfarrer in <b>London</b> · <b>1935</b> zurück, Leiter des <b>illegalen Predigerseminars der Bekennenden Kirche</b> in <b>Finkenwalde</b> bei Stettin.',
      '<b>1936</b> Lehrerlaubnis an der Universität entzogen · <b>1937</b> Gestapo schließt das Seminar → Arbeit im <b>Untergrund</b> · <b>Sommer 1939</b> Reise nach <b>New York</b>, nach <b>sechs Wochen</b> zurück: In Sicherheit leben, während Familie und Freunde in Gefahr sind, war ihm <b>unerträglich</b>.',
      '<b>1940</b> im <b>Widerstand</b>, <b>Redeverbot</b> · <b>1941</b> Verbot zu drucken und zu veröffentlichen – er hält sich nicht daran und arbeitet mit dem Ziel, <b>Hitler zu ermorden</b> · <b>Januar 1943</b> Verlobung mit <b>Maria von Wedemeyer</b> (Briefe aus der Haft), <b>April 1943</b> von der <b>Gestapo verhaftet</b> · <b>9. April 1945</b> im <b>KZ Flossenbürg</b> erhängt, wenige Tage vor Kriegsende.',
      '<b>Bekennende Kirche</b> (Infokasten): Oppositionsbewegung in der evangelischen Kirche gegen die <b>„Deutschen Christen“</b>, die mit den Nationalsozialisten sympathisierten. Trotz Drohungen und Verfolgung blieb sie im Widerstand. Führende Vertreter: <b>Bonhoeffer, Martin Niemöller, Karl Barth</b>.'],
      qs: [
        { q: 'Wo wurde Bonhoeffer geboren?', a: ['in Breslau', 'in Berlin', 'in Tübingen'], w: 'Am 4. Februar 1906.' },
        { q: 'Was studierte Bonhoeffer?', a: ['Theologie', 'Medizin', 'Jura'], w: 'Ab 1923 in Tübingen.' },
        { q: 'Wo war Bonhoeffer ab Oktober 1933 Pfarrer?', a: ['in London', 'in New York', 'in Rom'], w: 'Danach 1935 zurück nach Deutschland.' },
        { q: 'Was leitete Bonhoeffer ab 1935 in Finkenwalde?', a: ['das illegale Predigerseminar der Bekennenden Kirche', 'ein Gefängnis', 'eine Zeitung der Deutschen Christen'], w: '1937 von der Gestapo geschlossen.' },
        { q: 'Warum kam Bonhoeffer 1939 schon nach sechs Wochen aus New York zurück?', a: ['Er wollte nicht in Sicherheit leben, während Familie und Freunde in Gefahr waren', 'Er bekam kein Visum mehr', 'Er wurde ausgewiesen'], w: 'Das war ihm „unerträglich“.' },
        { q: 'Was wurde Bonhoeffer 1940 und 1941 verboten?', a: ['öffentlich zu reden und etwas zu veröffentlichen', 'zu heiraten', 'Deutschland zu verlassen'], w: '1940 Redeverbot, 1941 Druckverbot.' },
        { q: 'Mit wem verlobte sich Bonhoeffer 1943?', a: ['Maria von Wedemeyer', 'Jutta von Sponheim', 'Richardis'], w: 'Er schrieb ihr viele Briefe aus der Haft.' },
        { q: 'Wann wurde Bonhoeffer verhaftet?', a: ['April 1943', 'Januar 1933', 'Mai 1945'], w: 'Von der Gestapo.' },
        { q: 'Wo wurde Bonhoeffer erhängt?', a: ['im KZ Flossenbürg', 'in Berlin-Tegel', 'in Auschwitz'], w: 'Am 9. April 1945.' },
        { q: 'Gegen wen richtete sich die Bekennende Kirche innerhalb der evangelischen Kirche?', a: ['gegen die „Deutschen Christen“', 'gegen die katholische Kirche', 'gegen Karl Barth'], w: 'Die Deutschen Christen sympathisierten mit dem NS.' },
        { t: 'order', sep: ' → ', q: 'Bring Bonhoeffers Leben in die richtige Reihenfolge:', seq: ['1906 Geburt in Breslau', '1912 Umzug nach Berlin', '1923 Abitur, Theologiestudium', '1933 Pfarrer in London', '1935 Predigerseminar Finkenwalde', '1939 sechs Wochen in New York', '1943 Verlobung und Verhaftung', '1945 im KZ Flossenbürg erhängt'] },
        { t: 'match', q: 'Jahr → Ereignis:', pairs: [['1936', 'Lehrerlaubnis entzogen'], ['1937', 'Gestapo schließt das Seminar'], ['1940', 'Redeverbot'], ['1941', 'Druckverbot']] },
        { t: 'type', q: 'In welchem KZ wurde Bonhoeffer ermordet?', ans: ['Flossenbürg', 'Flossenburg', 'KZ Flossenbürg'], w: '9. April 1945.' }] },
    { id: 'r-steuer', t: 'Das Bild vom Steuerrad (S. 133)', learn: [
      'Im Gefängnishof <b>Berlin-Tegel</b> fragte ein Mitgefangener, wie Bonhoeffer als <b>Christ und Theologe</b> am Widerstand und sogar an der Planung von Hitlers Ermordung teilnehmen kann. Bonhoeffer antwortete mit einem <b>Bild</b>:',
      '„Wenn ein <b>betrunkener Autofahrer</b> mit hoher Geschwindigkeit den Kurfürstendamm hinunterrast, kann es nicht die einzige und wichtigste Aufgabe eines Pfarrers sein, die Opfer zu beerdigen und die Angehörigen zu trösten. Viel wichtiger ist es, dem Betrunkenen <b>das Steuerrad zu entreißen</b>.“',
      '<b>Übersetzung (Tabelle)</b>: betrunkener Autofahrer = <b>Adolf Hitler</b> · rast den Kurfürstendamm hinunter, Unfall mit vielen Opfern = Hitler führt Deutschland in <b>Krieg und Völkermord</b>, Millionen Menschen sterben · nicht die wichtigste Aufgabe des Pfarrers, Opfer zu beerdigen und Angehörige zu trösten = die Kirche darf <b>nicht nur hinterher helfen und trösten</b> · dem Betrunkenen das Steuerrad entreißen = <b>Hitler stoppen und entmachten</b>, notfalls durch ein <b>Attentat</b>.',
      '<b>Warum Widerstand?</b> (Nr. 2): Er wollte weitere Opfer verhindern – Nächstenliebe heißt für ihn, Unschuldige zu <b>schützen</b>, nicht nur zu trösten. Wer zuschaut, macht sich <b>mitschuldig</b>. <b>Heute</b> (Nr. 3): z. B. jemanden betrunken nicht Auto fahren lassen, bei <b>Mobbing</b> eingreifen statt nur danach zu trösten, Gewalt melden/stoppen, sich gegen <b>Diktaturen und Unrecht</b> einsetzen.'],
      qs: [
        { t: 'match', q: '„Übersetze“ das Bild:', pairs: [['betrunkener Autofahrer', 'Adolf Hitler'], ['rast los, Unfall mit vielen Opfern', 'Krieg und Völkermord, Millionen Tote'], ['Opfer beerdigen, Angehörige trösten', 'Kirche hilft nur hinterher'], ['Steuerrad entreißen', 'Hitler stoppen, notfalls töten']] },
        { q: 'Wo erzählte Bonhoeffer das Bild vom Steuerrad?', a: ['im Gefängnishof Berlin-Tegel', 'in einer Predigt in London', 'im KZ Flossenbürg'], w: 'Bei einem Rundgang, ein Mitgefangener fragte ihn.' },
        { q: 'Für wen steht der betrunkene Autofahrer?', a: ['Adolf Hitler', 'die Kirche', 'die Opfer'], w: 'Er „fährt“ Deutschland in den Abgrund.' },
        { q: 'Was meint „das Steuerrad entreißen“?', a: ['Hitler aufhalten und entmachten', 'selbst Auto fahren lernen', 'die Opfer trösten'], w: 'Das Unrecht stoppen, bevor es weitere Opfer gibt.' },
        { q: 'Was ist laut Bonhoeffer NICHT die wichtigste Aufgabe?', a: ['nur die Opfer beerdigen und Angehörige trösten', 'Unrecht verhindern', 'Leben retten'], w: 'Trösten ist gut, aber nicht genug.' },
        { q: 'Warum beteiligt sich Bonhoeffer am aktiven Widerstand?', a: ['um weitere Opfer zu verhindern', 'um selbst an die Macht zu kommen', 'weil er Krieg wollte'], w: 'Nächstenliebe: Unschuldige schützen.' },
        { q: 'Welches Beispiel von heute passt zum „Steuerrad entreißen“?', a: ['bei Mobbing eingreifen, statt nur danach zu trösten', 'wegschauen, damit man keinen Ärger bekommt', 'erst helfen, wenn alles vorbei ist'], w: 'Rechtzeitig eingreifen.' },
        { t: 'type', q: 'Welche Straße in Berlin kommt im Bild vor?', ans: ['Kurfürstendamm', 'Ku’damm', "Ku'damm", 'Kudamm'], w: 'Der betrunkene Fahrer rast den Kurfürstendamm hinunter.' }] },
    { id: 'r-bonh', t: 'Bonhoeffer und der Mordanschlag', learn: [
      '<b>Dietrich Bonhoeffer</b> (1906–1945), Pfarrer der Bekennenden Kirche, ging in den <b>Widerstand</b> und unterstützte Pläne, <b>Hitler zu töten</b>. Bekanntes Bild: Man muss <b>„dem Rad in die Speichen fallen“</b>, nicht nur die Opfer verbinden.',
      '<b>1943</b> verhaftet. Nach dem gescheiterten Anschlag vom <b>20. Juli 1944</b> (Stauffenberg) wurde er am <b>9. April 1945</b> im KZ <b>Flossenbürg</b> hingerichtet.',
      '<b>Gründe DAFÜR</b>: 1. Hitler ermordet Millionen – Nächstenliebe heißt, <b>Unschuldige zu schützen</b>. 2. Es gibt <b>keinen anderen Weg</b>, das Morden zu stoppen. 3. Wer nichts tut, wird <b>mitschuldig</b>; Bonhoeffer nahm die Schuld <b>aus Verantwortung</b> auf sich.',
      '<b>Gründe DAGEGEN</b>: 1. Das Gebot <b>„Du sollst nicht töten“</b>. 2. Jesus lehrt <b>Gewaltlosigkeit</b> und Feindesliebe (Bergpredigt). 3. Bei einem Anschlag können <b>Unbeteiligte sterben</b>, und Gewalt kann neue Gewalt auslösen.'],
      qs: [
        { q: 'Wann wurde Bonhoeffer hingerichtet?', a: ['9. April 1945', '20. Juli 1944', '30. Januar 1933'], w: 'Im KZ Flossenbürg, kurz vor Kriegsende.' },
        { q: 'Was meint „dem Rad in die Speichen fallen“?', a: ['das Unrecht selbst stoppen', 'nur Opfern helfen', 'sich raushalten'], w: 'Nicht nur verbinden, sondern aufhalten.' },
        { q: 'Welcher Grund spricht DAGEGEN?', a: ['Du sollst nicht töten', 'Unschuldige schützen', 'Nichtstun macht mitschuldig'], w: '5. (bzw. 6.) Gebot.' },
        { q: 'Welcher Grund spricht DAFÜR?', a: ['Millionen Unschuldige schützen', 'Feindesliebe', 'Unbeteiligte könnten sterben'], w: 'Nächstenliebe für die Opfer.' },
        { q: 'Wer verübte den Anschlag am 20. Juli 1944?', a: ['Claus von Stauffenberg', 'Bonhoeffer selbst', 'Niemöller'], w: 'Bonhoeffer war da schon in Haft.' },
        { t: 'match', q: 'Ordne das Argument zu:', pairs: [['Gebot (dagegen)', 'Du sollst nicht töten'], ['Nächstenliebe (dafür)', 'Unschuldige schützen'], ['Bergpredigt (dagegen)', 'Gewaltlosigkeit'], ['Verantwortung (dafür)', 'Schuld auf sich nehmen']] }] },
  ] },
  { name: 'Buch-Aufgaben', short: 'Aufgaben', color: '#d97a1f', lessons: [
    { id: 'a-68', t: 'Aufgabe S. 68: Der Name Jesus Christus', learn: [
      '<b>Nr. 3 Name in eigenen Worten</b>: „Jesus ist der Vorname. Christus ist kein Nachname, sondern ein Titel und heißt ‚der Gesalbte‘. Wer ‚Jesus Christus‘ sagt, bekennt also: Dieser Mensch Jesus aus Nazareth ist der von Gott gesandte Retter. Im Namen steckt das Menschliche (Jesus) und das Göttliche (Christus).“'],
      qs: [
        { q: 'Nr. 3: Welche Antwort gibt die Bedeutung am besten in eigenen Worten wieder?', a: ['Jesus ist der Vorname, Christus ein Titel („der Gesalbte“) – der Name bekennt, dass Jesus der Retter von Gott ist.', 'Jesus und Christus sind Vater und Sohn.', 'Christus war der Nachname von Josef.'], w: 'Vorname + Titel = Bekenntnis.' },
        { t: 'type', q: 'Nr. 3: Ergänze: Christus ist kein Nachname, sondern ein …', ans: ['Titel'], w: 'Christus = Titel („der Gesalbte“).' },
        { t: 'type', q: 'Christus bedeutet „der …“', ans: ['Gesalbte'], w: 'Christus = der Gesalbte.' },
        { t: 'type', q: 'Der Name Jesus (Jeschua) bedeutet „Gott …“', ans: ['rettet', 'hilft'], w: 'Jeschua = Gott rettet/hilft.' },
        { t: 'type', q: 'Wie heißt das hebräische Wort für „der Gesalbte“?', ans: ['Messias', 'Maschiach'], w: 'Messias = Christus.' },
        { t: 'type', q: 'Der historische Jesus stammt aus …', ans: ['Nazareth', 'Nazaret'], w: 'Jesus von Nazareth.' },
        { t: 'match', q: 'Was steckt im Namen?', pairs: [['Jesus', 'das Menschliche (Jesus von Nazareth)'], ['Christus', 'das Göttliche'], ['Jesus Christus', 'urchristliches Glaubensbekenntnis']] }] },
    { id: 'a-70', t: 'Aufgaben S. 70: Kreuzweg', learn: [
      '<b>Nr. 1 Reihenfolge</b> (Buchstaben): <b>K – F – M – J – H – D – G – L – I – A – C – N – B – E</b>. Merke in Blöcken: <b>Einzug, Abendmahl, Verhaftung</b> (K F M) · <b>Verhör, Urteil, Spott</b> (J H D) · <b>Kreuzweg</b> (G L) · <b>Kreuzigung, Kleider, Tod</b> (I A C) · <b>Grab, leeres Grab, Begegnung</b> (N B E).',
      '<b>Bilder A–E</b>: Jesus steht bei Menschen, die heute leiden. A Trauer am Grab, B Gefängnis, C Krankheit, D Rollstuhl, E Mobbing. Aussage: Jesus hat selbst gelitten, er versteht unser Leid und lässt niemanden allein.'],
      qs: [
        { t: 'order', sep: ' → ', q: 'Nr. 1: Bring die Buchstaben in die richtige Reihenfolge (Teil 1):', seq: ['K', 'F', 'M', 'J', 'H', 'D', 'G'] },
        { t: 'order', sep: ' → ', q: 'Nr. 1: Bring die Buchstaben in die richtige Reihenfolge (Teil 2):', seq: ['L', 'I', 'A', 'C', 'N', 'B', 'E'] },
        { t: 'match', q: 'Buchstabe → Station:', pairs: [['K', 'Einzug in Jerusalem'], ['F', 'letztes Abendmahl'], ['M', 'Verhaftung in Gethsemane'], ['H', 'Urteil durch Pilatus']] },
        { t: 'match', q: 'Buchstabe → Station:', pairs: [['G', 'trägt das Kreuz, bricht zusammen'], ['L', 'Simon von Kyrene hilft'], ['A', 'Soldaten losen um die Kleider'], ['N', 'Grablegung im Felsengrab']] },
        { q: 'Was kommt direkt NACH „Jesus stirbt am Kreuz“ (C)?', a: ['N: Der Leichnam wird ins Felsengrab gelegt', 'B: Das Grab ist leer', 'A: Die Soldaten losen um die Kleider'], w: 'Erst Grablegung, dann leeres Grab.' },
        { q: 'Was kommt direkt VOR „Jesus wird ans Kreuz genagelt“ (I)?', a: ['L: Simon von Kyrene trägt das Kreuz', 'C: Jesus stirbt', 'F: Abendmahl'], w: 'Auf dem Weg nach Golgatha.' },
        { t: 'match', q: 'Bild → Leid von heute:', pairs: [['A', 'Trauer am Grab'], ['B', 'Gefängnis'], ['C', 'Krankheit'], ['D', 'Rollstuhl'], ['E', 'Mobbing']] },
        { q: 'Warum steht Jesus auf den Bildern A–E neben den Menschen?', a: ['Er hat selbst gelitten und steht Leidenden bei', 'Er ist ein Arzt', 'Er will sie bestrafen'], w: 'Geteiltes Leid ist halbes Leid.' },
        { t: 'type', q: 'Welcher Buchstabe ist die allererste Station (Einzug in Jerusalem)?', ans: ['K'], w: 'K: Jesus zieht in Jerusalem ein.' }] },
    { id: 'a-131', t: 'Aufgaben S. 131: Hildegard', learn: [
      '<b>Nr. 1</b>: 1d · 2h · 3a · 4g · 5c · 6j · 7e · 8i · 9f · 10l · 11b · 12k.',
      '<b>Nr. 2 Spiritualität und Zähneputzen</b> – Beispielantwort: „Für Hildegard gehören Körper und Seele zusammen. Wer auf seinen Körper achtet, tut auch seiner Seele gut. Spiritualität ist wie Zähneputzen: Man muss sie jeden Tag pflegen, zum Beispiel durch Gebet oder Stille, sonst ‚verkümmert‘ der Glaube.“'],
      qs: [
        { t: 'type', q: 'Nr. 1: Zu Bild 1 (Eltern bringen ein Kind ins Kloster) gehört Text …', ans: ['d'], w: '1 → d.' },
        { t: 'type', q: 'In welchem Jahr wurde Hildegard geboren?', ans: ['1098'], w: '1098.' },
        { t: 'type', q: 'In welchem Jahr starb Hildegard?', ans: ['1179'], w: '17. September 1179.' },
        { t: 'type', q: 'Wie hieß Hildegards Lehrerin (Mentorin) im Kloster? Jutta von …', ans: ['Sponheim'], w: 'Jutta von Sponheim.' },
        { t: 'type', q: 'Nr. 1: Zu Bild 6 (große runde Vision) gehört Text …', ans: ['j'], w: '6 → j.' },
        { t: 'type', q: 'Nr. 1: Zu Bild 12 (Sterbebett) gehört Text …', ans: ['k'], w: '12 → k.' },
        { t: 'type', q: 'Nr. 1: Zu Bild 7 (Papst auf dem Thron) gehört Text …', ans: ['e'], w: '7 → e.' },
        { t: 'match', q: 'Nr. 1: Bildnummer → Buchstabe:', pairs: [['2', 'h'], ['3', 'a'], ['4', 'g'], ['5', 'c']] },
        { t: 'match', q: 'Nr. 1: Bildnummer → Buchstabe:', pairs: [['8', 'i'], ['9', 'f'], ['10', 'l'], ['11', 'b']] },
        { q: 'Nr. 2: Welche Antwort passt „im Sinne Hildegards“?', a: ['Körper und Seele gehören zusammen und brauchen tägliche Pflege – wie Zähneputzen.', 'Zähneputzen ist wichtiger als Beten.', 'Spiritualität hat nichts mit dem Körper zu tun.'], w: 'Hildegard dachte ganzheitlich.' },
        { q: 'Warum passt der Vergleich mit dem Zähneputzen?', a: ['Beides tut man am besten jeden Tag, als Gewohnheit', 'Beides macht man nur beim Arzt', 'Beides ist verboten'], w: 'Regelmäßige Pflege.' }] },
    { id: 'a-132', t: 'Aufgaben S. 132–133: Bonhoeffer', learn: [
      '<b>S. 132 Nr. 1 Lebenslauf</b> (so ins Heft): 1906 geboren in Breslau (4.2.) · 1912 Umzug nach Berlin · 1923 Abitur, Theologie in Tübingen · 1924–1930 Rom, Barcelona, New York, Berlin; Doktor und Professor · 1931 Dozent und Hilfsprediger in Berlin · 1933 kirchliche Opposition; Okt. Pfarrer in London · 1935 Leiter des illegalen Predigerseminars in Finkenwalde · 1936 Lehrerlaubnis entzogen · 1937 Seminar geschlossen, Untergrund · 1939 sechs Wochen New York · 1940 Widerstand, Redeverbot · 1941 Druckverbot · 1943 Verlobung (Jan.), Verhaftung (April) · 9.4.1945 im KZ Flossenbürg erhängt.',
      '<b>S. 133 Nr. 1 Tabelle</b>: Hitler · Krieg und Völkermord mit Millionen Opfern · Kirche darf nicht nur trösten und beerdigen · Hitler stoppen/entmachten (Attentat). <b>Nr. 2</b>: um weitere Opfer zu verhindern – Nächstenliebe heißt Unschuldige schützen; Zuschauen macht mitschuldig. <b>Nr. 3</b>: z. B. Betrunkene nicht fahren lassen, bei Mobbing eingreifen, Gewalt stoppen, gegen Unrecht und Diktaturen aufstehen.'],
      qs: [
        { t: 'type', q: 'Lebenslauf: In welchem Jahr wurde Bonhoeffer geboren?', ans: ['1906'], w: '4. Februar 1906 in Breslau.' },
        { t: 'type', q: 'Wie hieß die Gruppe in der evangelischen Kirche, die mit den Nationalsozialisten sympathisierte?', ans: ['Deutsche Christen', 'die Deutschen Christen', 'Deutschen Christen'], w: 'Gegen sie stand die Bekennende Kirche.' },
        { t: 'type', q: 'Wie hieß die Oppositionsbewegung in der evangelischen Kirche gegen die Deutschen Christen?', ans: ['Bekennende Kirche', 'die Bekennende Kirche'], w: 'Vertreter: Bonhoeffer, Niemöller, Barth.' },
        { t: 'type', q: 'Grund dagegen: Das Gebot sagt „Du sollst nicht …“', ans: ['töten', 'toeten'], w: 'Das 5. Gebot (ev. Zählung).' },
        { t: 'type', q: 'Bonhoeffers Bild: Man muss dem Betrunkenen das … entreißen.', ans: ['Steuerrad', 'Lenkrad'], w: 'Hitler stoppen, nicht nur Opfer trösten.' },
        { t: 'type', q: 'Lebenslauf: 1912 zog die Familie nach …', ans: ['Berlin'], w: 'Umzug nach Berlin.' },
        { t: 'type', q: 'Lebenslauf: 1923 begann er in … Theologie zu studieren.', ans: ['Tübingen', 'Tubingen'], w: 'Nach dem Abitur.' },
        { t: 'type', q: 'Lebenslauf: Ab Oktober 1933 war er Pfarrer in …', ans: ['London'], w: 'Bis 1935.' },
        { t: 'type', q: 'Lebenslauf: 1935 leitete er das illegale Predigerseminar in …', ans: ['Finkenwalde'], w: 'Bei Stettin.' },
        { t: 'type', q: 'Lebenslauf: In welchem Jahr wurde er verhaftet?', ans: ['1943'], w: 'Im April 1943 von der Gestapo.' },
        { t: 'type', q: 'Lebenslauf: In welchem Jahr wurde er ermordet?', ans: ['1945'], w: '9. April 1945, KZ Flossenbürg.' },
        { t: 'match', q: 'S. 133 Nr. 1: Fülle die Tabelle aus:', pairs: [['Ein betrunkener Autofahrer', 'Adolf Hitler'], ['… wird einen Unfall mit vielen Opfern verursachen', 'Hitler führt Krieg und ermordet Millionen'], ['Nicht wichtigste Aufgabe: Opfer beerdigen, trösten', 'Die Kirche darf nicht nur hinterher helfen'], ['Dem Betrunkenen das Steuerrad entreißen', 'Hitler entmachten, notfalls töten']] },
        { q: 'S. 133 Nr. 2: Warum beteiligt sich Bonhoeffer am aktiven Widerstand?', a: ['Um weitere Opfer zu verhindern – Nächstenliebe heißt für ihn, Unschuldige zu schützen.', 'Weil er Rache wollte.', 'Weil die Kirche es ihm befohlen hat.'], w: 'Nicht nur trösten, sondern stoppen.' },
        { q: 'S. 133 Nr. 3: Welche Situation von heute passt zum „Steuerrad entreißen“?', a: ['Einem betrunkenen Freund den Autoschlüssel wegnehmen', 'Nach einem Unfall Blumen bringen', 'Wegschauen, wenn jemand gemobbt wird'], w: 'Vorher eingreifen, bevor etwas passiert.' },
        { q: 'S. 133 Nr. 3: Noch ein Beispiel von heute?', a: ['Bei Mobbing eingreifen und Hilfe holen', 'Mitlachen, damit man dazugehört', 'Erst reagieren, wenn es in der Zeitung steht'], w: 'Zivilcourage.' }] }
  ] },
];

export const RELI = { key: 'reliCourse', title: 'Religion-Kurs', units: UNITS, subj: /reli/i,
  typeHint: 'Antwort eintippen – Groß- und Kleinschreibung ist egal.' };
export function openReliCourse() { return openCourse(RELI); }
