// Religion-Kurs (ev. Religion, Lernkontrolle Dezember 2026): Inhalt für den Kurs-Baukasten (js/course.js).
// Themen nach dem Fragenblatt: Name Jesus Christus, menschlicher/göttlicher Jesus, Hildegard von Bingen,
// Bekennende Kirche / Deutsche Christen, Bonhoeffer und der Mordanschlag (Gründe dafür/dagegen).
// Buch-Aufgaben (S. 70 Nr. 1, S. 77 E) fehlen, weil das Buch nicht vorliegt.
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
        { t: 'match', q: 'Ordne zu:', pairs: [['Jesus', 'Gott rettet'], ['Christus', 'der Gesalbte'], ['Messias', 'hebräisch für Gesalbter'], ['Jesus Christus', 'Bekenntnis: Jesus ist der Retter']] }] },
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
        { t: 'order', q: 'Bring den Lebenslauf in die richtige Reihenfolge:', seq: ['1098 Geburt in Bermersheim', 'als Kind ins Kloster Disibodenberg', '1136 Leiterin der Frauen', '1141 Beginn von „Scivias“', 'um 1150 Kloster Rupertsberg', '1179 Tod'] }] },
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
];

export const RELI = { key: 'reliCourse', title: 'Religion-Kurs', units: UNITS, subj: /reli/i,
  typeHint: 'Antwort eintippen – Groß- und Kleinschreibung ist egal.' };
export function openReliCourse() { return openCourse(RELI); }
