// Deutsch-Kurs (Arbeitsblatt 15.12.2026): Stilmittel, Sachtexte vs. literarische Texte, 5-Schritt-Lesemethode,
// Argumentieren, dialektische Erörterung (Einleitung/Hauptteil/Fazit), Sanduhr-Prinzip. Inhalt für js/course.js.
import { openCourse } from './course.js';

const OL = (li) => '<b>Mögliche Lösung</b><ol>' + li.map((x) => `<li>${x}</li>`).join('') + '</ol>';

// ---------- Erzeuger: viele verschiedene Beispielsätze, damit beim Wiederholen nicht immer dasselbe kommt ----------
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuf = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const STIL = {
  'Metapher': { d: 'bildlich, ohne „wie“', wk: 'anschaulich, macht etwas vorstellbar', ex: ['„Er hat ein Herz aus Stein.“', '„Das Leben ist eine Achterbahn.“', '„Sie ist die Sonne meines Lebens.“', '„Mir liegt ein Stein im Magen.“', '„Die Klasse war ein Bienenstock.“', '„Er ist ein Fuchs.“ (= schlau)'] },
  'Vergleich': { d: 'mit „wie“ oder „als“', wk: 'anschaulich, verdeutlicht eine Eigenschaft', ex: ['„Er ist stark wie ein Bär.“', '„Sie rennt schnell wie der Wind.“', '„Das Zimmer war kalt wie ein Kühlschrank.“', '„Er schläft wie ein Stein.“', '„Ihre Augen glänzten wie Sterne.“', '„Er ist größer als ein Baum.“'] },
  'Personifikation': { d: 'Dinge/Natur handeln wie Menschen', wk: 'lebendig, Dinge wirken wie Lebewesen', ex: ['„Die Sonne lacht.“', '„Der Wind flüstert.“', '„Die Zeit rennt davon.“', '„Der Wecker schreit mich an.“', '„Die Bäume tanzen im Sturm.“', '„Das Handy ruft nach mir.“'] },
  'Ellipse': { d: 'Auslassung: Satz unvollständig', wk: 'knapp, lebendig, wie gesprochen', ex: ['„Je früher, desto besser.“', '„Ende gut, alles gut.“', '„Na und?“', '„Mehr Geld, mehr Probleme.“', '„Erst die Arbeit, dann das Vergnügen.“', '„Gut gemacht!“'] },
  'Alliteration': { d: 'gleicher Anfangslaut', wk: 'klangvoll, einprägsam', ex: ['„Milch macht müde Männer munter.“', '„Kühn kämpfen kleine Krieger.“', '„Bei Wind und Wetter.“', '„Haus und Hof.“', '„Mit Kind und Kegel.“', '„Fischers Fritz fischt frische Fische.“'] },
  'Anapher': { d: 'gleiches Wort am Satz-/Versanfang', wk: 'eindringlich, betont', ex: ['„Wir wollen Frieden. Wir wollen Freiheit.“', '„Ich kam. Ich sah. Ich lernte.“', '„Jeder kann es. Jeder schafft es.“', '„Nie wieder Krieg! Nie wieder Hass!“', '„Das Wasser rauscht, das Wasser schwoll.“'] },
  'Hyperbel': { d: 'starke Übertreibung', wk: 'verstärkt, macht Gefühle deutlich', ex: ['„Ich habe dir das schon tausendmal gesagt.“', '„Ich bin so hungrig, ich könnte ein Pferd essen.“', '„Ich warte hier schon eine Ewigkeit.“', '„Die Tasche wiegt eine Tonne.“'] },
  'rhetorische Frage': { d: 'Frage ohne erwartete Antwort', wk: 'bezieht den Leser ein, betont die Aussage', ex: ['„Wer will schon verlieren?“', '„Ist das etwa gerecht?“', '„Bin ich dein Diener?“', '„Hast du keine Augen im Kopf?“', '„Wer hätte das gedacht?“'] },
  'Antithese': { d: 'Gegensatz', wk: 'Kontrast wird deutlich, Spannung', ex: ['„Heiß ist der Tag, kalt ist die Nacht.“', '„Arm sind die einen, reich die anderen.“', '„Gestern noch Freunde, heute Feinde.“', '„Außen hart, innen weich.“', '„Der Geist ist willig, das Fleisch ist schwach.“'] },
  'Klimax': { d: 'Steigerung', wk: 'Spannung steigt, Höhepunkt wird betont', ex: ['„Ich kam, sah und siegte.“', '„Er war müde, erschöpft, völlig am Ende.“', '„Gut, besser, am besten.“', '„Es tropfte, regnete, schüttete.“', '„Ein Tag, eine Woche, ein ganzes Jahr.“'] },
  'Ironie': { d: 'Gegenteil gemeint', wk: 'Kritik, Spott, Humor', ex: ['„Na toll, schon wieder Regen.“', '„Super, jetzt ist mein Handy kaputt.“', '„Das hast du ja wieder prima hingekriegt.“ (nach einem Fehler)', '„Wie schön, eine Mathearbeit am Montag.“'] },
  'Lautmalerei': { d: 'Wort ahmt ein Geräusch nach', wk: 'man hört es fast, lebendig', ex: ['„Bumm! Die Tür knallte zu.“', '„Die Schlange zischt.“', '„Kikeriki!“', '„Tick, tack, machte die Uhr.“'] },
  'Aufzählung': { d: 'mehrere Begriffe hintereinander', wk: 'Fülle und Vielfalt', ex: ['„Bilder, Tabellen, Diagramme und Grafiken.“', '„Äpfel, Birnen, Bananen, Kirschen.“', '„Hefte, Stifte, Bücher – alles lag am Boden.“'] },
  'Neologismus': { d: 'neu erfundenes Wort', wk: 'originell, macht aufmerksam', ex: ['„Handyzombie“', '„Smombie“', '„Schnellmerker“', '„Couchkartoffel“'] },
};
const SN = Object.keys(STIL);
const NEAR = { Klimax: ['Aufzählung'], 'Aufzählung': ['Klimax'], Hyperbel: ['Metapher'], Metapher: ['Hyperbel'], Lautmalerei: ['Alliteration'], Alliteration: ['Lautmalerei'], Personifikation: ['Hyperbel', 'Metapher'] };   // nicht als falsche Antwort anbieten (könnte auch passen)
const other = (n) => SN.filter((x) => x !== n && !(NEAR[n] || []).includes(x));
const art = (n) => (['Vergleich', 'Neologismus'].includes(n) ? 'ein' : 'eine');
const stilFrom = (names) => () => {   // Welches Stilmittel steckt in diesem Satz?
  const n = pick(names), e = pick(STIL[n].ex), wrong = shuf(other(n)).slice(0, 2);
  return { q: `${e} – Welches Stilmittel?`, a: [n, ...wrong], w: `${n}: ${STIL[n].d}.` };
};
const stilType = (names) => () => { const n = pick(names); return { t: 'type', q: `Tippe den Namen des Stilmittels: ${pick(STIL[n].ex)}`, ans: [n], w: `${n}: ${STIL[n].d}. (Kleine Rechtschreibfehler sind ok.)` }; };
const wirkGen = (names) => () => {   // Welche Wirkung passt?
  const n = pick(names), wrong = shuf(other(n).filter((x) => STIL[x].wk !== STIL[n].wk)).slice(0, 2).map((x) => STIL[x].wk);
  return { q: `Welche Wirkung hat ${art(n)} ${n} meistens? Beispiel: ${pick(STIL[n].ex)}`, a: [STIL[n].wk, ...wrong], w: `${n} → ${STIL[n].wk}.` };
};
const erklGen = (names) => () => { const n = pick(names), wrong = shuf(other(n)).slice(0, 2).map((x) => STIL[x].d); return { q: `Was ist ${art(n)} ${n}?`, a: [STIL[n].d, ...wrong], w: `${n}: ${STIL[n].d}.` }; };
// Auswendig lernen: Eselsbrücken + Zuordnen/Eintippen
const ESEL = { Metapher: 'Bild <b>ohne</b> „wie“', Vergleich: 'Vergleich = mit „<b>wie</b>“', Personifikation: 'steckt „<b>Person</b>“ drin → Dinge werden wie Personen', Ellipse: 'E-<b>LL</b>-ipse → da fehlt was (Lücke)',
  Alliteration: '<b>All</b>e Anfänge gleich', Anapher: '<b>A</b>napher = <b>A</b>m <b>A</b>nfang', Hyperbel: '„<b>hyper</b>“ = über → <b>über</b>trieben', 'rhetorische Frage': 'Frage, auf die <b>keiner antwortet</b>', Antithese: '„<b>anti</b>“ = gegen → <b>Gegen</b>satz',
  Klimax: 'Klimax ≈ <b>Kl</b>ettern → Steigerung nach oben', Ironie: 'meint das <b>Gegenteil</b> (Augenzwinkern)', Lautmalerei: 'den <b>Laut</b> „<b>malen</b>“ → Bumm!', 'Aufzählung': 'mehrere Dinge <b>auf</b>zählen', Neologismus: '„<b>neo</b>“ = neu → <b>neues Wort</b>' };
const matchGen = () => { const ns = shuf(SN).slice(0, 4); return { t: 'match', q: 'Ordne das Stilmittel seiner Erklärung zu:', pairs: ns.map((n) => [n, STIL[n].d]) }; };
const matchEx = () => { const ns = shuf(SN).slice(0, 4); return { t: 'match', q: 'Ordne das Beispiel dem Stilmittel zu:', pairs: ns.map((n) => [n, pick(STIL[n].ex)]) }; };
const defType = () => { const n = pick(SN); return { t: 'type', q: `Wie heißt das Stilmittel? → ${STIL[n].d}`, ans: [n], w: `${n}. Eselsbrücke: ${ESEL[n].replace(/<[^>]+>/g, '')}` }; };
const eselGen = () => { const n = pick(SN), wrong = shuf(other(n)).slice(0, 2); return { q: `Eselsbrücke: ${ESEL[n].replace(/<[^>]+>/g, '')} – welches Stilmittel?`, a: [n, ...wrong], w: `${n}: ${STIL[n].d}.` }; };
const MERK = (names) => names.map((n) => `<b>${n}</b> – ${STIL[n].d}<br><span style="opacity:.75">Merke: ${ESEL[n]} · z. B. ${STIL[n].ex[0]}</span>`).join('<br><br>');
const ANAL = () => { const n = pick(SN), e = pick(STIL[n].ex), z = 2 + Math.floor(Math.random() * 12);
  return { t: 'self', q: `Schreib einen Analyse-Satz (Name – Zitat mit Zeile – Wirkung) zu: ${e} (Zeile ${z})`, solTxt: `${n}, Wirkung: ${STIL[n].wk}`,
    sol: OL([`In Zeile ${z} verwendet der Autor ${art(n) === 'ein' ? 'einen' : 'eine'} <b>${n}</b> (${e}).`, `Erklärung: ${STIL[n].d}.`, `Dadurch wirkt der Text <b>${STIL[n].wk}</b>.`]),
    steps: ['Welches Stilmittel ist es?', `Zitieren: (${e}, Z. ${z})`, 'Wirkung: „Dadurch wird deutlich …“ / „Das wirkt …“'] }; };
// Sachtext oder literarisch?
const TEXTE = [['ein Lexikonartikel über Vulkane', 'Sachtext'], ['ein Zeitungsbericht über einen Unfall', 'Sachtext'], ['eine Anleitung zum Aufbauen eines Regals', 'Sachtext'], ['ein Artikel mit Diagramm über Handynutzung', 'Sachtext'], ['ein Schulbuchtext über die Verdauung', 'Sachtext'],
  ['ein Song über Liebeskummer', 'Lyrik'], ['ein Gedicht über den Herbst', 'Lyrik'], ['ein Rap-Text', 'Lyrik'], ['ein Roman über einen Detektiv', 'Prosa'], ['eine Kurzgeschichte über einen Jungen, der wegläuft', 'Prosa'], ['ein Märchen', 'Prosa']];
const textGen = () => { const [t, r] = pick(TEXTE); return { q: `Was ist ${t}?`, a: [r === 'Sachtext' ? 'Sachtext' : `literarischer Text (${r})`, ...(r === 'Sachtext' ? ['literarischer Text (Lyrik)', 'literarischer Text (Prosa)'] : r === 'Lyrik' ? ['Sachtext', 'literarischer Text (Prosa)'] : ['Sachtext', 'literarischer Text (Lyrik)'])], w: r === 'Sachtext' ? 'Er informiert sachlich über Fakten.' : r === 'Lyrik' ? 'Gedichte und Songs sind Lyrik.' : 'Romane, Kurzgeschichten, Märchen sind Prosa.' }; };
const OBJ = [['„Der Ätna ist etwa 3300 Meter hoch.“', true], ['„Ich finde, der Ätna ist der schönste Vulkan.“', false], ['„In Deutschland leben etwa 84 Millionen Menschen.“', true], ['„Leider ist Mathe total langweilig.“', false], ['„Die Elbe fließt in die Nordsee.“', true], ['„Zum Glück gibt es endlich Ferien!“', false], ['„Wasser kocht bei 100 °C.“', true], ['„Das neue Handy ist viel zu teuer.“', false]];
const objGen = () => { const [t, ok] = pick(OBJ); return { q: `Passt dieser Satz in einen Sachtext? ${t}`, a: ok ? ['Ja – sachlich, objektiv', 'Nein – eigene Meinung'] : ['Nein – eigene Meinung/Wertung', 'Ja – sachlich, objektiv'], w: ok ? 'Fakt ohne Wertung → objektiv.' : 'Wertung/Meinung gehört nicht in einen Sachtext.' }; };
// Lesemethode
const LS = [['Überfliegen', 'Überschrift, Bilder und Absätze ansehen'], ['Fragen stellen', 'überlegen, was man wissen will'], ['Gründlich lesen', 'Schlüsselwörter markieren, Wörter klären'], ['Zusammenfassen', 'zu jedem Abschnitt eine Notiz/Zwischenüberschrift'], ['Wiederholen', 'das Wichtigste in eigenen Worten wiedergeben']];
const lesGen = () => { const i = Math.floor(Math.random() * 5), [n, d] = LS[i]; return Math.random() < 0.5
  ? { q: `Was machst du beim Schritt „${n}“?`, a: [d, ...shuf(LS.filter((x) => x[0] !== n)).slice(0, 2).map((x) => x[1])], w: `${i + 1}. ${n}: ${d}.` }
  : { q: `Welcher Schritt ist Nummer ${i + 1}?`, a: [n, ...shuf(LS.filter((x) => x[0] !== n)).slice(0, 2).map((x) => x[0])], w: 'Ü – F – G – Z – W.' }; };
// Erörterung: Wohin gehört dieser Satz?
const TEILE = [['„Wie in einem Zeitungsartikel zu lesen war, wird über ein Handyverbot diskutiert.“', 'Einleitung', 'Anlass und Quelle → Einleitung'], ['„Im Folgenden soll erörtert werden, ob …“', 'Einleitung', 'Überleitung zum Hauptteil'],
  ['„Ein wichtiges Argument dafür ist, dass …, weil … Zum Beispiel …“', 'Hauptteil', 'Argument mit Begründung und Beispiel'], ['„Gegen ein Verbot spricht jedoch, dass …“', 'Hauptteil', 'Gegenargument → Hauptteil'],
  ['„Nach Abwägung der Argumente bin ich der Meinung, dass …“', 'Fazit', 'Eigene Meinung → Fazit'], ['„Abschließend lässt sich sagen …“', 'Fazit', 'Schluss'], ['„Ein Kompromiss könnten handyfreie Zonen sein.“', 'Fazit', 'Ausblick/Kompromiss am Schluss']];
const teilGen = () => { const [t, r, w] = pick(TEILE); return { q: `Wohin gehört dieser Satz in der Erörterung? ${t}`, a: [r, ...['Einleitung', 'Hauptteil', 'Fazit'].filter((x) => x !== r)], w }; };
const EINL = [['Thema', 'Worum geht es? Welche Frage?'], ['Anlass', 'Warum ist das gerade aktuell?'], ['Quelle', 'Woher habe ich die Info?'], ['Zusatzinformationen', 'nähere Infos zum Thema']];
const einlGen = () => { const [n, d] = pick(EINL); return { q: `Einleitung: Was bedeutet „${n}“?`, a: [d, ...shuf(EINL.filter((x) => x[0] !== n)).slice(0, 2).map((x) => x[1])], w: `${n}: ${d}.` }; };

const UNITS = [
  { name: 'Deutsch: Texte untersuchen & Erörtern', short: 'Deutsch-Arbeit', color: '#b3261e', lessons: [
    { id: 'd-blatt', t: 'Dein Arbeitsblatt im Überblick', learn: [
      '<b>Das kommt dran (dein Arbeitsblatt):</b><br>1. <b>Stilmittel</b> (Ellipse, Metapher, …)<br>2. <b>Sachtexte</b><br>3. <b>Argumentation</b> – dialektische Erörterung, Sanduhr-Prinzip<br>4. Wo Stilmittel vorkommen: Lyrik und Prosa<br>5. <b>5-Schritt-Lesemethode</b>',
      '<b>Stilmittel</b> = besondere Sprachmittel. Sie stehen <b>oft in lyrischen Texten</b> (Gedicht/Song) <b>oder Prosa</b> (Romane, Kurzgeschichten) – also <b>nicht in Sachtexten</b>.<br>Wichtig in der Arbeit: <b>Name + Textstelle + Wirkung</b>.',
      '<b>Sachtexte</b> geben <b>Informationen</b>.<br>Sie sind oft <b>unterbrochen durch Zusatzinformationen</b>: Bilder, Abbildungen, schematische Darstellungen, Diagramme.<br>Sie sind <b>objektiv</b>: <b>ohne Einordnung, ohne eigene Meinung</b>.',
      '<b>Argumentation</b>: <b>pro/contra</b> mit <b>Gewichtung</b> (welches Argument ist stärker?). Die <b>eigene Meinung</b> kommt <b>erst im Fazit</b>.<br>Form: <b>dialektische Erörterung</b>, Reihenfolge nach dem <b>Sanduhr-Prinzip</b>.',
      '<b>Aufbau der Erörterung</b><br><b>Einleitung:</b> Thema – Quelle (Wo habe ich die Info her?) – Anlass („anlassbezogen“) – nähere Zusatzinformationen<br><b>Hauptteil:</b> Argumente im Sinne des <b>dialektischen Prinzips</b> (pro und contra abwägen)<br><b>Fazit:</b> eigene Meinung',
      '<b>5-Schritt-Lesemethode:</b> 1. Überfliegen – 2. Fragen stellen – 3. Gründlich lesen – 4. Zusammenfassen – 5. Wiederholen.<br><br>Jetzt kommen Fragen zu allem. Danach lernst du jedes Thema genauer.'],
      qs: [
        { q: 'Wo kommen Stilmittel laut deinem Blatt oft vor?', a: ['in lyrischen Texten (Gedicht/Song) und Prosa (Romane, Kurzgeschichten)', 'vor allem in Sachtexten', 'nur in Diagrammen'], w: 'Lyrik und Prosa – kein Sachtext.' },
        { q: 'Was gehört NICHT in einen Sachtext?', a: ['die eigene Meinung', 'Informationen', 'Diagramme'], w: 'Sachtexte sind objektiv.' },
        { q: 'Wodurch werden Sachtexte oft unterbrochen?', a: ['Zusatzinformationen wie Bilder, Abbildungen, Diagramme', 'Reime', 'Dialoge'], w: 'So steht es auf deinem Blatt.' },
        { q: 'Wo steht bei der Argumentation die eigene Meinung?', a: ['im Fazit', 'in der Einleitung', 'überall'], w: 'Im Fazit (eigene Meinung).' },
        { q: 'Was bedeutet „Gewichtung“ bei pro/contra?', a: ['Argumente nach ihrer Stärke ordnen', 'Argumente zählen', 'Argumente wiegen'], w: 'Stärkere Argumente wiegen mehr.' },
        { t: 'match', q: 'Ordne zu (Einleitung):', pairs: [['Thema', 'Worum geht es?'], ['Quelle', 'Wo habe ich die Info her?'], ['Anlass', 'Warum gerade aktuell?'], ['Zusatzinformationen', 'nähere Infos']] },
        { t: 'order', q: 'Bring die Teile der Erörterung in die richtige Reihenfolge:', seq: ['Einleitung', 'Hauptteil', 'Fazit'], w: 'Einleitung – Hauptteil – Fazit.' },
        { t: 'order', q: 'Die 5-Schritt-Lesemethode:', seq: ['Überfliegen', 'Fragen stellen', 'Gründlich lesen', 'Zusammenfassen', 'Wiederholen'], w: 'Ü – F – G – Z – W.' }] },
    { id: 'd-merk', t: 'Stilmittel auswendig lernen', learn: [
      '<b>14 Stilmittel zum Auswendiglernen.</b> Lies dir jede Karte laut vor. Danach kommen viele kurze Fragen – immer wieder gemischt, bis es sitzt. Am Ende „Nochmal“ drücken!',
      MERK(['Metapher', 'Vergleich', 'Personifikation', 'Ellipse', 'Alliteration']),
      MERK(['Anapher', 'Hyperbel', 'rhetorische Frage', 'Antithese', 'Klimax']),
      MERK(['Ironie', 'Lautmalerei', 'Aufzählung', 'Neologismus'])],
      gen: [matchGen, matchGen, matchEx, defType, defType, eselGen, erklGen(SN), stilFrom(SN)],
      qs: [] },
    { id: 'd-stil1', t: 'Stilmittel 1: Sprachbilder', learn: [
      '<b>Stilmittel</b> sind besondere Mittel der Sprache. Sie stehen vor allem in <b>literarischen Texten</b>: <b>Lyrik</b> (Gedicht, Song) und <b>Prosa</b> (Roman, Kurzgeschichte) – aber auch in Reden und Werbung.',
      '<b>Metapher</b>: ein Wort wird <b>bildlich</b> (übertragen) gebraucht – <b>ohne „wie“</b>.<br>„Er hat ein <b>Herz aus Stein</b>.“ → Er ist gefühllos.<br><b>Wirkung:</b> anschaulich, macht Abstraktes vorstellbar.',
      '<b>Vergleich</b>: zwei Dinge werden <b>mit „wie“ oder „als“</b> verbunden.<br>„Er ist stark <b>wie</b> ein Bär.“<br><b>Achtung:</b> Mit „wie“ = Vergleich, ohne „wie“ = Metapher!',
      '<b>Personifikation</b>: Dinge, Tiere oder Natur bekommen <b>menschliche</b> Eigenschaften.<br>„Die Sonne <b>lacht</b>.“ – „Der Wind <b>flüstert</b>.“<br><b>Wirkung:</b> lebendig, die Dinge wirken wie Lebewesen.'],
      gen: [stilFrom(['Metapher', 'Vergleich', 'Personifikation']), stilFrom(['Metapher', 'Vergleich', 'Personifikation']), stilType(['Metapher', 'Vergleich', 'Personifikation']), erklGen(['Metapher', 'Vergleich', 'Personifikation'])],
      qs: [
        { q: '„Die Bäume tanzen im Wind.“ – Welches Stilmittel?', a: ['Personifikation', 'Vergleich', 'Ellipse'], w: 'Bäume können nicht wirklich tanzen – sie bekommen eine menschliche Tätigkeit.' },
        { q: '„Sie ist schnell wie der Blitz.“ – Welches Stilmittel?', a: ['Vergleich', 'Metapher', 'Personifikation'], w: 'Mit „wie“ → Vergleich.' },
        { q: '„Seine Worte waren ein Messer in ihrem Herzen.“', a: ['Metapher', 'Vergleich', 'Alliteration'], w: 'Bildlich, aber ohne „wie“ → Metapher.' },
        { q: 'Woran erkennst du den Unterschied zwischen Metapher und Vergleich?', a: ['Der Vergleich hat „wie“ oder „als“, die Metapher nicht.', 'Die Metapher hat immer ein Tier.', 'Der Vergleich steht nur in Gedichten.'], w: 'Das ist der wichtigste Unterschied.' },
        { q: '„Der Mond schaut traurig auf die Stadt.“', a: ['Personifikation', 'Hyperbel', 'Anapher'], w: 'Der Mond kann nicht schauen und traurig sein.' },
        { q: '„Das Leben ist eine Achterbahn.“ – Was wird damit gesagt?', a: ['Das Leben hat Höhen und Tiefen.', 'Das Leben findet im Freizeitpark statt.', 'Das Leben ist langweilig.'], w: 'Metapher: das Bild Achterbahn wird auf das Leben übertragen.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Metapher', 'bildlich, ohne „wie“'], ['Vergleich', 'mit „wie“ oder „als“'], ['Personifikation', 'Dinge handeln wie Menschen']] },
        { q: 'Welche Wirkung hat eine Personifikation meistens?', a: ['Sie macht den Text lebendig.', 'Sie macht den Text sachlich.', 'Sie kürzt den Satz ab.'], w: 'Dinge wirken wie Lebewesen.' },
        { t: 'type', q: 'Wie heißt das Stilmittel: „Die Zeit rennt davon.“?', ans: ['Personifikation'], w: 'Die Zeit kann nicht rennen.' }] },
    { id: 'd-stil2', t: 'Stilmittel 2: Klang & Satzbau', learn: [
      '<b>Ellipse</b> = <b>Auslassung</b>: Im Satz fehlen Wörter, er ist unvollständig.<br>„Je früher, desto besser.“ – „Na und?“<br><b>Wirkung:</b> knapp, lebendig, wie gesprochen.',
      '<b>Alliteration</b>: Wörter direkt hintereinander beginnen mit dem <b>gleichen Laut</b>.<br>„<b>M</b>ilch <b>m</b>acht <b>m</b>üde <b>M</b>änner <b>m</b>unter.“<br><b>Wirkung:</b> klangvoll, einprägsam (oft in Werbung).',
      '<b>Anapher</b>: das gleiche Wort steht am <b>Anfang</b> mehrerer Sätze oder Verse.<br>„<b>Wir</b> wollen Frieden. <b>Wir</b> wollen Freiheit.“<br><b>Wirkung:</b> eindringlich, betont.',
      '<b>Parallelismus</b>: gleicher <b>Satzbau</b> hintereinander („Das Haus ist alt, der Garten ist groß.“).<br><b>Wiederholung</b>: ein Wort mehrmals („Nein, nein, nein!“).<br><b>Aufzählung</b>: mehrere Begriffe hintereinander.<br><b>Lautmalerei</b>: Wort ahmt ein Geräusch nach („Bumm!“, „zischen“).'],
      gen: [stilFrom(['Ellipse', 'Alliteration', 'Anapher', 'Lautmalerei', 'Aufzählung']), stilFrom(['Ellipse', 'Alliteration', 'Anapher', 'Lautmalerei', 'Aufzählung']), stilType(['Ellipse', 'Alliteration', 'Anapher']), erklGen(['Ellipse', 'Alliteration', 'Anapher', 'Lautmalerei'])],
      qs: [
        { q: '„Ende gut, alles gut.“ – Welches Stilmittel?', a: ['Ellipse', 'Metapher', 'Klimax'], w: 'Es fehlt das Verb („ist“) → Auslassung.' },
        { q: 'Was bedeutet „Ellipse“?', a: ['Auslassung – der Satz ist unvollständig', 'Übertreibung', 'Gegensatz'], w: 'Ellipse = Auslassung.' },
        { q: '„Kühn kämpfen kleine Krieger.“', a: ['Alliteration', 'Anapher', 'Ellipse'], w: 'Gleicher Anfangslaut k-k-k-k.' },
        { q: '„Ich will lernen. Ich will bestehen. Ich will feiern.“', a: ['Anapher', 'Alliteration', 'Ironie'], w: '„Ich will“ am Satzanfang wiederholt.' },
        { q: '„Es klirrte und krachte.“ – Welches Stilmittel steckt in „klirrte“ und „krachte“?', a: ['Lautmalerei', 'Metapher', 'rhetorische Frage'], w: 'Die Wörter klingen wie das Geräusch.' },
        { q: 'Wo steht bei der Anapher das wiederholte Wort?', a: ['am Anfang', 'am Ende', 'in der Mitte'], w: 'Ana = am Anfang.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Ellipse', 'Auslassung'], ['Alliteration', 'gleicher Anfangslaut'], ['Anapher', 'gleiches Wort am Satzanfang'], ['Lautmalerei', 'ahmt Geräusch nach']] },
        { q: 'Welche Wirkung hat eine Alliteration oft?', a: ['Sie ist einprägsam und klangvoll.', 'Sie macht den Text objektiv.', 'Sie stellt Gegensätze dar.'], w: 'Deshalb wird sie oft in Werbung benutzt.' },
        { t: 'type', q: 'Wie heißt das Stilmittel für eine Auslassung im Satz?', ans: ['Ellipse'], w: 'Ellipse.' }] },
    { id: 'd-stil3', t: 'Stilmittel 3: Wirkung & Analyse', learn: [
      '<b>Hyperbel</b> = starke <b>Übertreibung</b> („Ich habe dir das schon tausendmal gesagt.“).<br><b>Rhetorische Frage</b> = Frage ohne erwartete Antwort („Wer will schon verlieren?“).<br><b>Ironie</b> = man sagt das <b>Gegenteil</b> von dem, was man meint („Na toll, schon wieder Regen.“).',
      '<b>Antithese</b> = <b>Gegensatz</b> („Heiß ist der Tag, kalt ist die Nacht.“).<br><b>Klimax</b> = <b>Steigerung</b> („Ich kam, sah und siegte.“).<br><b>Neologismus</b> = neu erfundenes Wort („Handyzombie“).<br><b>Enjambement</b> = Zeilensprung im Gedicht: der Satz geht in der nächsten Zeile weiter.',
      '<b>So schreibst du in der Arbeit über ein Stilmittel – immer 3 Schritte:</b><br>1. <b>Name</b> des Stilmittels<br>2. <b>Textstelle</b> zitieren (mit Zeile)<br>3. <b>Wirkung</b> erklären<br><br>„In Zeile 5 verwendet der Autor eine Metapher („Herz aus Stein“). <b>Dadurch wird deutlich</b>, dass die Figur gefühllos ist.“',
      '<b>Achtung:</b> Nur das Stilmittel zu nennen reicht nicht! Die meisten Punkte gibt es für die <b>Wirkung</b>. Nützliche Wörter: <i>betont, verdeutlicht, veranschaulicht, macht lebendig, steigert die Spannung, zeigt den Gegensatz</i>.'],
      gen: [stilFrom(['Hyperbel', 'rhetorische Frage', 'Antithese', 'Klimax', 'Ironie', 'Neologismus']), stilFrom(SN), wirkGen(SN), wirkGen(SN), ANAL],
      qs: [
        { q: '„Ich bin so hungrig, ich könnte einen Elefanten essen.“', a: ['Hyperbel', 'Ironie', 'Vergleich'], w: 'Starke Übertreibung.' },
        { q: '„Ist das etwa gerecht?“ (Der Sprecher meint: Nein.)', a: ['rhetorische Frage', 'Ellipse', 'Anapher'], w: 'Es wird keine Antwort erwartet.' },
        { q: '„Super, jetzt ist mein Handy auch noch kaputt.“', a: ['Ironie', 'Klimax', 'Personifikation'], w: '„Super“ meint das Gegenteil.' },
        { q: '„Arm sind die einen, reich die anderen.“', a: ['Antithese', 'Hyperbel', 'Lautmalerei'], w: 'arm ↔ reich: Gegensatz.' },
        { q: '„Er war müde, erschöpft, völlig am Ende.“', a: ['Klimax', 'Antithese', 'Ellipse'], w: 'Es wird gesteigert.' },
        { q: 'Was gehört bei der Analyse eines Stilmittels unbedingt dazu?', a: ['Name, Textstelle und Wirkung', 'nur der Name', 'nur die Zeilenangabe'], w: 'Ohne Wirkung gibt es kaum Punkte.' },
        { q: 'Welcher Satz erklärt eine Wirkung?', a: ['„Dadurch wird verdeutlicht, wie wütend die Figur ist.“', '„In Zeile 3 steht eine Hyperbel.“', '„Das Gedicht hat vier Strophen.“'], w: 'Wirkung = was das Stilmittel beim Leser auslöst/zeigt.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Hyperbel', 'Übertreibung'], ['Antithese', 'Gegensatz'], ['Klimax', 'Steigerung'], ['Ironie', 'Gegenteil gemeint']] },
        { q: 'In welchen Texten findest du Stilmittel vor allem?', a: ['in Lyrik (Gedicht, Song) und Prosa (Roman, Kurzgeschichte)', 'nur in Lexikonartikeln', 'nur in Gebrauchsanleitungen'], w: 'Literarische Texte – aber auch Reden und Werbung.' },
        { t: 'self', q: 'Schreib einen Analyse-Satz zu: „Der Wind heulte um das Haus.“ (Zeile 2) – mit Name, Zitat und Wirkung.', solTxt: 'Personifikation, „heulte“, wirkt bedrohlich/lebendig',
          sol: OL(['In Zeile 2 verwendet der Autor eine <b>Personifikation</b> („Der Wind heulte“).', 'Der Wind bekommt eine menschliche/tierische Eigenschaft.', 'Dadurch wirkt die Stimmung <b>bedrohlich und unheimlich</b> und die Szene wird lebendig.']),
          steps: ['Welches Stilmittel? Kann Wind wirklich heulen?', 'Zitieren: („Der Wind heulte“, Z. 2)', 'Wirkung: Wie fühlt sich die Szene an?'] }] },
    { id: 'd-texte', t: 'Sachtext oder literarischer Text?', learn: [
      '<b>Sachtexte</b> wollen <b>informieren</b> – über die Wirklichkeit, mit Fakten.<br>Sie sind <b>objektiv</b>: <b>ohne Einordnung, ohne eigene Meinung</b>. Beispiele: Lexikonartikel, Bericht, Zeitungsartikel, Anleitung.',
      'Sachtexte werden oft durch <b>Zusatzinformationen unterbrochen</b>: <b>Bilder, Abbildungen, schematische Darstellungen, Diagramme</b>, Tabellen.',
      '<b>Literarische Texte</b> sind erfunden (Fiktion) und wollen unterhalten oder zum Nachdenken bringen.<br>• <b>Lyrik</b>: Gedicht, Song<br>• <b>Prosa</b> (kein Sachtext): Roman, Kurzgeschichte<br>Hier findest du viele <b>Stilmittel</b>.',
      '<b>Achtung, Falle:</b> Ein Satz wie „Ich finde, das ist toll“ ist eine <b>Meinung</b> – die gehört <b>nicht</b> in einen Sachtext.'],
      gen: [textGen, textGen, objGen, objGen],
      qs: [
        { q: 'Was ist das Ziel eines Sachtextes?', a: ['informieren', 'unterhalten mit erfundener Geschichte', 'reimen'], w: 'Sachtexte informieren über Fakten.' },
        { q: 'Was bedeutet „objektiv“?', a: ['sachlich, ohne eigene Meinung', 'mit vielen Gefühlen', 'erfunden'], w: 'Ohne Einordnung, ohne eigene Meinung.' },
        { q: 'Welcher Satz passt NICHT in einen Sachtext über den Ätna?', a: ['„Ich finde, er ist der schönste Vulkan der Welt.“', '„Der Ätna liegt auf Sizilien.“', '„Er ist etwa 3300 Meter hoch.“'], w: 'Eigene Meinung = nicht objektiv.' },
        { q: 'Womit wird ein Sachtext oft unterbrochen?', a: ['Bildern, Diagrammen, schematischen Darstellungen', 'Reimen und Strophen', 'Dialogen zwischen Figuren'], w: 'Zusatzinformationen.' },
        { q: 'Ein Song über Liebeskummer ist …', a: ['ein literarischer Text (Lyrik)', 'ein Sachtext', 'ein Bericht'], w: 'Song = Lyrik.' },
        { q: 'Ein Roman gehört zur …', a: ['Prosa', 'Lyrik', 'Sachtext-Gruppe'], w: 'Roman, Kurzgeschichte = Prosa.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Lexikonartikel', 'Sachtext'], ['Gedicht', 'Lyrik'], ['Kurzgeschichte', 'Prosa'], ['Diagramm im Text', 'Zusatzinformation']] },
        { q: 'Wo findest du die meisten Stilmittel?', a: ['in literarischen Texten', 'in Sachtexten', 'in Tabellen'], w: 'Lyrik und Prosa.' }] },
    { id: 'd-lesen', t: 'Die 5-Schritt-Lesemethode', learn: [
      'Mit der <b>5-Schritt-Lesemethode</b> verstehst du schwierige Texte (vor allem Sachtexte):',
      '<b>1. Überfliegen</b> – Überschrift, Bilder, Absätze ansehen: Worum geht es grob?<br><b>2. Fragen stellen</b> – Was will ich wissen? Was könnte drinstehen?',
      '<b>3. Gründlich lesen</b> – Schlüsselwörter markieren, unbekannte Wörter klären.<br><b>4. Zusammenfassen</b> – zu jedem Abschnitt eine Zwischenüberschrift oder kurze Notiz.<br><b>5. Wiederholen</b> – das Wichtigste in eigenen Worten wiedergeben.',
      '<b>Merkhilfe:</b> Ü – F – G – Z – W<br>„<b>Ü</b>ber <b>F</b>elder <b>G</b>ehen <b>Z</b>wei <b>W</b>anderer.“<br><small>(Falls ihr im Unterricht andere Namen für die Schritte hattet, nimm die aus dem Heft.)</small>'],
      gen: [lesGen, lesGen, lesGen],
      qs: [
        { t: 'order', q: 'Bring die 5 Schritte in die richtige Reihenfolge:', seq: ['Überfliegen', 'Fragen stellen', 'Gründlich lesen', 'Zusammenfassen', 'Wiederholen'], w: 'Ü – F – G – Z – W.' },
        { q: 'Was machst du beim 1. Schritt?', a: ['Text überfliegen: Überschrift, Bilder, Absätze', 'Schlüsselwörter markieren', 'Zusammenfassung schreiben'], w: 'Erst einen Überblick verschaffen.' },
        { q: 'In welchem Schritt markierst du Schlüsselwörter?', a: ['3. Gründlich lesen', '1. Überfliegen', '5. Wiederholen'], w: 'Beim gründlichen Lesen.' },
        { q: 'Was machst du beim Schritt „Zusammenfassen“?', a: ['Zu jedem Abschnitt eine Zwischenüberschrift/Notiz', 'Fragen an den Text stellen', 'Nur die Überschrift lesen'], w: 'Abschnitt für Abschnitt.' },
        { q: 'Welcher Schritt kommt nach „Fragen stellen“?', a: ['Gründlich lesen', 'Wiederholen', 'Überfliegen'], w: 'Ü – F – G – Z – W.' },
        { t: 'type', q: 'Wie heißt der letzte (5.) Schritt?', ans: ['Wiederholen', 'wiederholen'], w: 'Wiederholen.' }] },
    { id: 'd-arg', t: 'Argumentieren', learn: [
      '<b>Argumentation</b>: Du überzeugst mit Gründen. Es gibt <b>pro</b> (dafür) und <b>contra</b> (dagegen).',
      'Ein gutes Argument hat <b>3 Teile</b>:<br>1. <b>Behauptung</b> (These): „Handys sollten im Unterricht erlaubt sein,“<br>2. <b>Begründung</b>: „<b>weil</b> man schnell etwas nachschlagen kann.“<br>3. <b>Beispiel</b>: „<b>Zum Beispiel</b> kann man unbekannte Wörter suchen.“',
      '<b>Gewichtung</b>: Nicht jedes Argument ist gleich stark. Starke Argumente betreffen viele Menschen, sind wichtig (Gesundheit, Sicherheit, Lernen) und gut belegt. Schwache betreffen wenige oder sind Kleinigkeiten.'],
      qs: [
        { t: 'order', q: 'Bring die Teile eines Arguments in die richtige Reihenfolge:', seq: ['Behauptung', 'Begründung', 'Beispiel'], w: 'These – weil – zum Beispiel.' },
        { q: '„… weil man sich nach Bewegung besser konzentrieren kann.“ – Welcher Teil ist das?', a: ['Begründung', 'Behauptung', 'Beispiel'], w: 'Erkennbar am „weil“.' },
        { q: '„Zum Beispiel sind wir nach der Sportstunde oft aufmerksamer.“', a: ['Beispiel', 'Behauptung', 'Fazit'], w: '„Zum Beispiel“.' },
        { q: 'Was bedeutet „pro“?', a: ['dafür', 'dagegen', 'egal'], w: 'pro = dafür, contra = dagegen.' },
        { q: 'Welches Argument gegen Hausaufgaben ist am stärksten?', a: ['Sie nehmen viel Freizeit, Erholung und Familienzeit weg.', 'Manchmal ist das Heft schwer.', 'Der Stift kann leer werden.'], w: 'Betrifft alle und ist wichtig → stark.' },
        { q: 'Was heißt „Gewichtung“?', a: ['Argumente nach ihrer Stärke ordnen', 'Argumente nach dem Alphabet ordnen', 'nur ein Argument nennen'], w: 'Stärke abwägen.' },
        { t: 'self', q: 'Schreib ein vollständiges Argument (Behauptung – Begründung – Beispiel) zum Thema: „Die Schule sollte später anfangen.“', solTxt: 'Behauptung + weil + zum Beispiel',
          sol: OL(['<b>Behauptung:</b> Die Schule sollte später anfangen,', '<b>Begründung:</b> weil Jugendliche morgens oft noch sehr müde sind und sich schlecht konzentrieren können.', '<b>Beispiel:</b> Zum Beispiel schlafen in der ersten Stunde viele fast ein und merken sich wenig.']),
          steps: ['Behauptung: Was meinst du?', 'Begründung: „weil …“', 'Beispiel: „Zum Beispiel …“'] }] },
    { id: 'd-eroert', t: 'Die dialektische Erörterung', learn: [
      'Eine <b>dialektische Erörterung</b> betrachtet <b>pro und contra</b>, wägt ab und endet mit deiner <b>Meinung im Fazit</b>. Aufbau: <b>Einleitung – Hauptteil – Schluss (Fazit)</b>.',
      '<b>Einleitung</b> – führt zum Thema hin:<br>• <b>Thema</b> / die Frage nennen<br>• <b>Anlass</b> („anlassbezogen“): Warum ist das gerade wichtig? (z. B. ein Zeitungsartikel)<br>• <b>Quelle</b>: Woher hast du die Info?<br>• <b>nähere Zusatzinformationen</b><br>• Überleitung zum Hauptteil',
      '<b>Hauptteil</b> – die Argumente <b>pro und contra</b>, nach <b>Gewichtung</b> geordnet (im Sinne des <b>dialektischen Prinzips</b>: These und Gegenthese werden abgewogen).<br><b>Achtung:</b> Im Hauptteil noch <b>keine eigene Meinung</b>!',
      '<b>Schluss / Fazit</b>: kurz abwägen und <b>erst hier deine eigene Meinung</b> nennen – mit dem wichtigsten Grund. Evtl. Ausblick oder Kompromiss.<br>Satzanfänge: „Abschließend lässt sich sagen …“, „Nach Abwägung der Argumente bin ich der Meinung, dass …“'],
      gen: [teilGen, teilGen, einlGen, einlGen],
      qs: [
        { t: 'order', q: 'Bring den Aufbau in die richtige Reihenfolge:', seq: ['Einleitung', 'Hauptteil', 'Fazit'], w: 'Einleitung – Hauptteil – Schluss/Fazit.' },
        { q: 'Wo steht in der dialektischen Erörterung deine eigene Meinung?', a: ['im Fazit (Schluss)', 'in der Einleitung', 'im ersten Argument'], w: 'Erst am Ende.' },
        { q: 'Was gehört NICHT in die Einleitung?', a: ['deine eigene Meinung', 'das Thema', 'der Anlass'], w: 'Meinung erst im Fazit.' },
        { q: 'Was bedeutet „anlassbezogen“ in der Einleitung?', a: ['Man nennt, warum das Thema gerade aktuell ist.', 'Man nennt sein stärkstes Argument.', 'Man fasst alles zusammen.'], w: 'z. B. ein aktueller Zeitungsartikel.' },
        { q: 'Warum nennt man in der Einleitung die Quelle?', a: ['Damit klar ist, woher die Information stammt.', 'Damit der Text länger wird.', 'Weil es ein Stilmittel ist.'], w: 'Quelle = Wo habe ich die Info her?' },
        { q: 'Was bedeutet „dialektisch“?', a: ['Pro und Contra werden gegenübergestellt und abgewogen.', 'Es gibt nur Argumente dafür.', 'Der Text ist ein Gedicht.'], w: 'These und Gegenthese.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Einleitung', 'Thema, Anlass, Quelle'], ['Hauptteil', 'Argumente pro und contra'], ['Fazit', 'eigene Meinung']] },
        { t: 'self', q: 'Schreib eine Einleitung zum Thema „Sollen Handys an Schulen in der Pause verboten werden?“ (Anlass: Zeitungsartikel über Handyverbote in einigen Bundesländern).', solTxt: 'Thema + Anlass + Quelle + Zusatzinfo + Überleitung',
          sol: OL(['<b>Hinführung:</b> „Kaum ein Schüler verbringt den Tag ohne sein Smartphone.“', '<b>Anlass + Quelle:</b> „Wie in einem Zeitungsartikel zu lesen war, diskutieren derzeit mehrere Bundesländer über ein Handyverbot an Schulen.“', '<b>Zusatzinfo:</b> „Befürworter hoffen auf mehr Gemeinschaft in den Pausen, Kritiker sehen darin eine Bevormundung.“', '<b>Überleitung/Thema:</b> „Im Folgenden soll erörtert werden, ob Handys in der Pause verboten werden sollten.“', 'Prüfe: Keine eigene Meinung in der Einleitung!']),
          steps: ['Fang allgemein an: Welche Rolle spielen Handys im Alltag?', 'Anlass + Quelle: Wo hast du davon gelesen?', 'Leite zur Frage über: „Im Folgenden …“'] },
        { t: 'self', q: 'Schreib ein Fazit (du bist gegen ein Handyverbot).', solTxt: 'abwägen + eigene Meinung + Grund + Ausblick',
          sol: OL(['„Abschließend lässt sich sagen, dass es gute Gründe für und gegen ein Handyverbot gibt.“', '„Nach Abwägung der Argumente bin ich gegen ein Verbot, <b>weil</b> Schüler lernen sollten, selbst verantwortungsvoll mit dem Handy umzugehen.“', '„Ein Kompromiss könnten handyfreie Zonen auf dem Schulhof sein.“']),
          steps: ['Kurz abwägen: Es gibt Gründe für beide Seiten.', 'Deine Meinung + wichtigster Grund', 'Ausblick oder Kompromiss'] }] },
    { id: 'd-sand', t: 'Das Sanduhr-Prinzip', learn: [
      'Das <b>Sanduhr-Prinzip</b> sagt dir, in welcher <b>Reihenfolge</b> die Argumente im Hauptteil stehen.',
      '<b>Zuerst die Seite, die du NICHT vertrittst</b>: vom <b>stärksten zum schwächsten</b> Argument.<br><b>Dann deine Seite</b>: vom <b>schwächsten zum stärksten</b> Argument.',
      'Wie eine Sanduhr: oben breit (stark), in der Mitte schmal (schwach), unten wieder breit (stark).<br>So steht <b>dein stärkstes Argument ganz am Ende</b> – direkt vor dem Fazit. Das bleibt dem Leser im Kopf.',
      '<b>Andere Möglichkeit:</b> <b>Pingpong-Prinzip</b> (Reißverschluss) – ein Pro, ein Contra, abwechselnd.<br><small>(Falls ihr im Unterricht eine andere Reihenfolge hattet, gilt die aus dem Unterricht.)</small>'],
      qs: [
        { q: 'Womit beginnt der Hauptteil beim Sanduhr-Prinzip?', a: ['mit dem stärksten Argument der Gegenseite', 'mit deinem stärksten Argument', 'mit deiner Meinung'], w: 'Gegenseite: stark → schwach.' },
        { q: 'Wo steht dein stärkstes Argument?', a: ['ganz am Ende des Hauptteils', 'ganz am Anfang', 'in der Einleitung'], w: 'Direkt vor dem Fazit – das bleibt im Kopf.' },
        { q: 'Wie ordnest du die Argumente deiner eigenen Seite?', a: ['vom schwächsten zum stärksten', 'vom stärksten zum schwächsten', 'zufällig'], w: 'Steigerung bis zum Schluss.' },
        { q: 'Warum heißt es „Sanduhr“?', a: ['Oben und unten breit (stark), in der Mitte schmal (schwach).', 'Weil man nur eine Stunde Zeit hat.', 'Weil es um Sand geht.'], w: 'Form einer Sanduhr.' },
        { t: 'order', q: 'Du bist FÜR Hausaufgaben. Bring die Argumente nach dem Sanduhr-Prinzip in Reihenfolge:', seq: ['contra stark: nehmen Freizeit weg', 'contra schwach: manche schreiben ab', 'pro schwach: man merkt, was man nicht kann', 'pro stark: man behält den Stoff für Arbeiten'], w: 'Gegenseite stark → schwach, eigene Seite schwach → stark.' },
        { q: 'Was ist das Pingpong-Prinzip?', a: ['Pro und Contra abwechselnd', 'erst alle Pro, dann alle Contra', 'nur Pro-Argumente'], w: 'Hin und her wie beim Tischtennis.' }] },
    { id: 'd-mix', t: 'Alles gemischt', learn: ['<b>Alles gemischt</b> – wie in der Arbeit. Achte auf: Metapher ohne „wie“, Wirkung immer erklären, Sachtext ohne Meinung, Meinung erst im Fazit, Sanduhr: eigenes stärkstes Argument zum Schluss.'],
      gen: [stilFrom(SN), stilFrom(SN), stilType(SN), wirkGen(SN), textGen, objGen, lesGen, teilGen, einlGen, ANAL],
      qs: [
        { q: '„Die Blumen sind wie bunte Sterne.“', a: ['Vergleich', 'Metapher', 'Personifikation'], w: 'Mit „wie“.' },
        { q: '„Die Blumen sind bunte Sterne.“', a: ['Metapher', 'Vergleich', 'Ellipse'], w: 'Ohne „wie“.' },
        { q: '„Mehr Geld, mehr Probleme.“', a: ['Ellipse', 'Hyperbel', 'Lautmalerei'], w: 'Verb fehlt.' },
        { q: 'Ein Zeitungsbericht mit Diagramm ist …', a: ['ein Sachtext', 'Lyrik', 'Prosa'], w: 'Informiert, Diagramm = Zusatzinformation.' },
        { q: 'Was ist der 2. Schritt der Lesemethode?', a: ['Fragen stellen', 'Überfliegen', 'Zusammenfassen'], w: 'Ü – F – G – Z – W.' },
        { q: 'Wo nennst du in der Erörterung den Anlass?', a: ['in der Einleitung', 'im Fazit', 'gar nicht'], w: 'Einleitung: Thema, Anlass, Quelle.' },
        { q: '„Hast du etwa keine Augen im Kopf?“', a: ['rhetorische Frage', 'Antithese', 'Anapher'], w: 'Keine echte Frage.' },
        { q: 'Welcher Analyse-Satz ist am besten?', a: ['„Die Anapher („Wir …“, Z. 3–5) wirkt eindringlich und betont den Zusammenhalt.“', '„In Zeile 3 ist eine Anapher.“', '„Der Text ist gut geschrieben.“'], w: 'Name + Zitat + Wirkung.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['Sanduhr', 'eigenes stärkstes Argument zuletzt'], ['Fazit', 'eigene Meinung'], ['Sachtext', 'objektiv'], ['Lyrik', 'Gedicht, Song']] },
        { t: 'type', q: 'Wie heißt das Stilmittel für eine starke Übertreibung?', ans: ['Hyperbel'], w: 'Hyperbel.' }] },
  ] },
];

export const DEUTSCH = { key: 'deutschCourse', title: 'Deutsch-Kurs', units: UNITS, subj: /deutsch/i,
  typeHint: 'Antwort eintippen – Groß- und Kleinschreibung ist egal.' };
export function openDeutschCourse() { return openCourse(DEUTSCH); }
