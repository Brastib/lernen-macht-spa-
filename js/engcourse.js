// Englisch-Kurs (Mittelstufe): unregelmäßige Verben, Zeiten mit Signalwörtern, Grammatik, Wörter und Sätze.
// Dazu „Meine Vokabeln“: Fragen aus deinen eigenen Englisch-Lernkarten (Fach mit „Englisch“ im Namen).
import { openCourse } from './course.js';
import * as db from './db.js';
import { pick } from './coursekit.js';

// Infinitiv, Simple Past, Past Participle, Deutsch
const IRR = [
  ['be', 'was/were', 'been', 'sein'], ['have', 'had', 'had', 'haben'], ['do', 'did', 'done', 'tun, machen'], ['go', 'went', 'gone', 'gehen'],
  ['get', 'got', 'got', 'bekommen'], ['make', 'made', 'made', 'machen'], ['say', 'said', 'said', 'sagen'], ['see', 'saw', 'seen', 'sehen'],
  ['come', 'came', 'come', 'kommen'], ['take', 'took', 'taken', 'nehmen'], ['know', 'knew', 'known', 'wissen, kennen'], ['think', 'thought', 'thought', 'denken'],
  ['give', 'gave', 'given', 'geben'], ['find', 'found', 'found', 'finden'], ['tell', 'told', 'told', 'erzählen'], ['become', 'became', 'become', 'werden'],
  ['leave', 'left', 'left', 'verlassen'], ['feel', 'felt', 'felt', 'fühlen'], ['bring', 'brought', 'brought', 'bringen'], ['begin', 'began', 'begun', 'beginnen'],
  ['keep', 'kept', 'kept', 'behalten'], ['write', 'wrote', 'written', 'schreiben'], ['stand', 'stood', 'stood', 'stehen'], ['hear', 'heard', 'heard', 'hören'],
  ['let', 'let', 'let', 'lassen'], ['meet', 'met', 'met', 'treffen'], ['run', 'ran', 'run', 'rennen'], ['pay', 'paid', 'paid', 'bezahlen'],
  ['sit', 'sat', 'sat', 'sitzen'], ['speak', 'spoke', 'spoken', 'sprechen'], ['lie', 'lay', 'lain', 'liegen'], ['lead', 'led', 'led', 'führen'],
  ['read', 'read', 'read', 'lesen'], ['grow', 'grew', 'grown', 'wachsen'], ['lose', 'lost', 'lost', 'verlieren'], ['fall', 'fell', 'fallen', 'fallen'],
  ['send', 'sent', 'sent', 'schicken'], ['build', 'built', 'built', 'bauen'], ['understand', 'understood', 'understood', 'verstehen'], ['draw', 'drew', 'drawn', 'zeichnen'],
  ['break', 'broke', 'broken', 'brechen'], ['spend', 'spent', 'spent', 'ausgeben, verbringen'], ['cut', 'cut', 'cut', 'schneiden'], ['rise', 'rose', 'risen', 'steigen'],
  ['drive', 'drove', 'driven', 'fahren'], ['buy', 'bought', 'bought', 'kaufen'], ['wear', 'wore', 'worn', 'tragen'], ['choose', 'chose', 'chosen', 'wählen'],
  ['eat', 'ate', 'eaten', 'essen'], ['drink', 'drank', 'drunk', 'trinken'], ['swim', 'swam', 'swum', 'schwimmen'], ['sing', 'sang', 'sung', 'singen'],
  ['fly', 'flew', 'flown', 'fliegen'], ['forget', 'forgot', 'forgotten', 'vergessen'], ['teach', 'taught', 'taught', 'unterrichten'], ['catch', 'caught', 'caught', 'fangen'],
  ['sleep', 'slept', 'slept', 'schlafen'], ['win', 'won', 'won', 'gewinnen'], ['put', 'put', 'put', 'legen, stellen'], ['hit', 'hit', 'hit', 'schlagen, treffen'],
];
const pastOk = (v) => v[1].split('/');
// Verb-Aufgabe aus einem Teil der Liste
const verbGen = (from, to) => () => {
  const v = IRR[from + Math.floor(Math.random() * (to - from))];
  const kind = pick(['past', 'pp', 'mc']);
  if (kind === 'past') return { t: 'type', q: `Simple Past von „${v[0]}“ (${v[3]})?`, ans: pastOk(v), w: `${v[0]} – ${v[1]} – ${v[2]}` };
  if (kind === 'pp') return { t: 'type', q: `Past Participle (3. Form) von „${v[0]}“ (${v[3]})?`, ans: [v[2]], w: `${v[0]} – ${v[1]} – ${v[2]}` };
  const wrong = [v[0] + 'ed', v[2] === v[1] ? v[0] + 'en' : v[2], IRR[(IRR.indexOf(v) + 7) % IRR.length][1]];
  return { q: `Welche Formen von „${v[0]}“ sind richtig?`, a: [`${v[0]} – ${v[1]} – ${v[2]}`, ...wrong.filter((x) => x !== v[1]).slice(0, 2).map((x) => `${v[0]} – ${x} – ${v[2]}`)], w: `${v[0]} – ${v[1]} – ${v[2]}` };
};
const verbTable = (from, to) => '<b>' + IRR.slice(from, to).map((v) => `${v[0]} – ${v[1]} – ${v[2]}`).join('</b><br><b>') + '</b>';

const UNITS = [
  { name: 'Irregular Verbs', short: 'Irregular Verbs', color: '#2f9e8f', lessons: [
    { id: 'en-irr1', t: 'Die wichtigsten Verben', learn: [
      'Unregelmäßige Verben bekommen <b>kein -ed</b>. Man lernt drei Formen: <b>Infinitiv – Simple Past – Past Participle</b>.',
      verbTable(0, 8), verbTable(8, 16)],
      qs: [{ t: 'match', q: 'Ordne die Simple-Past-Form zu:', pairs: [['go', 'went'], ['see', 'saw'], ['make', 'made'], ['take', 'took'], ['come', 'came']] }],
      gen: [verbGen(0, 16)] },
    { id: 'en-irr2', t: 'Häufige Verben, Teil 2', learn: [verbTable(16, 24), verbTable(24, 32)],
      qs: [{ t: 'match', q: 'Ordne die 3. Form zu:', pairs: [['write', 'written'], ['speak', 'spoken'], ['begin', 'begun'], ['bring', 'brought'], ['feel', 'felt']] }],
      gen: [verbGen(16, 32)] },
    { id: 'en-irr3', t: 'Häufige Verben, Teil 3', learn: [verbTable(32, 40), verbTable(40, 48)],
      qs: [{ t: 'match', q: 'Ordne die Simple-Past-Form zu:', pairs: [['buy', 'bought'], ['drive', 'drove'], ['break', 'broke'], ['wear', 'wore'], ['fall', 'fell']] }],
      gen: [verbGen(32, 48)] },
    { id: 'en-irr4', t: 'Muster erkennen', learn: [
      'Viele Verben folgen einem <b>Muster</b>:<br><b>i – a – u</b>: drink – drank – drunk, swim – swam – swum, sing – sang – sung, begin – began – begun',
      '<b>Alle drei gleich</b>: put – put – put, cut – cut – cut, let – let – let, hit – hit – hit',
      '<b>-ought / -aught</b>: buy – bought, bring – brought, think – thought, teach – taught, catch – caught'],
      qs: [
        { q: 'Welches Verb passt ins Muster i – a – u?', a: ['drink', 'think', 'bring'], w: 'drink – drank – drunk.' },
        { q: 'Welches Verb hat dreimal dieselbe Form?', a: ['cut', 'run', 'get'], w: 'cut – cut – cut.' }],
      gen: [verbGen(48, IRR.length)] },
  ] },
  { name: 'Zeiten und Signalwörter', short: 'Tenses', color: '#3b6fd8', lessons: [
    { id: 'en-pres', t: 'Simple Present oder Progressive', learn: [
      '<b>Simple Present</b>: Gewohnheiten und Fakten. Signalwörter: <b>always, usually, often, every day, never</b>. Bei he/she/it: <b>-s</b>!',
      '<b>Present Progressive</b> (am/is/are + -ing): passiert <b>gerade jetzt</b>. Signalwörter: <b>now, at the moment, look!, listen!</b>'],
      qs: [
        { q: 'She ___ to school every day.', a: ['walks', 'walk', 'is walking'], w: 'every day + he/she/it → -s.' },
        { q: 'Look! The dog ___ the ball.', a: ['is chasing', 'chases', 'chase'], w: 'Look! → passiert gerade.' },
        { q: 'They ___ football at the moment.', a: ['are playing', 'play', 'plays'], w: 'at the moment → Progressive.' },
        { q: 'Water ___ at 100 °C.', a: ['boils', 'is boiling', 'boil'], w: 'Fakt → Simple Present.' },
        { t: 'order', q: 'Bilde den Satz: Er spielt gerade Gitarre.', seq: ['He', 'is', 'playing', 'the', 'guitar'], extra: ['plays'] }] },
    { id: 'en-past', t: 'Simple Past oder Present Perfect', learn: [
      '<b>Simple Past</b>: abgeschlossen, <b>Zeitpunkt in der Vergangenheit</b> ist genannt. Signalwörter: <b>yesterday, last week, ago, in 2020</b>.',
      '<b>Present Perfect</b> (have/has + 3. Form): Ergebnis zählt <b>jetzt</b>, Zeitpunkt egal. Signalwörter: <b>ever, never, already, just, yet, since, for</b>.',
      '<b>since</b> + Zeitpunkt (since 2019), <b>for</b> + Zeitraum (for three years).'],
      qs: [
        { q: 'I ___ him yesterday.', a: ['saw', 'have seen', 'see'], w: 'yesterday → Simple Past.' },
        { q: 'Have you ___ been to London?', a: ['ever', 'yesterday', 'ago'], w: 'ever → Present Perfect.' },
        { q: 'She has lived here ___ 2019.', a: ['since', 'for', 'ago'], w: 'Zeitpunkt → since.' },
        { q: 'We have known each other ___ ten years.', a: ['for', 'since', 'ago'], w: 'Zeitraum → for.' },
        { q: 'I ___ my homework. Now I can play.', a: ['have already done', 'did already', 'do already'], w: 'Ergebnis zählt jetzt.' }] },
    { id: 'en-fut', t: 'Zukunft: will oder going to', learn: [
      '<b>will</b>: Vorhersage, spontane Entscheidung, Versprechen. „I think it <b>will</b> rain.“',
      '<b>going to</b>: <b>Plan</b> oder etwas, das man schon kommen <b>sieht</b>. „Look at the clouds – it <b>is going to</b> rain.“',
      'Fester Termin (Fahrplan, Stundenplan): <b>Simple Present</b>. „The train <b>leaves</b> at 8.“'],
      qs: [
        { q: 'The phone is ringing. – I ___ answer it!', a: ['will', 'am going to', 'answer'], w: 'Spontane Entscheidung → will.' },
        { q: 'We ___ visit Grandma next weekend. We booked the tickets.', a: ['are going to', 'will', 'visit'], w: 'Plan → going to.' },
        { q: 'The film ___ at 8 pm.', a: ['starts', 'is starting', 'will to start'], w: 'Fahrplan/Programm → Simple Present.' }] },
    { id: 'en-pprog', t: 'Past Progressive', learn: [
      '<b>Past Progressive</b> (was/were + -ing): Handlung war <b>gerade im Gange</b>.',
      'Oft zusammen mit Simple Past: Eine Handlung läuft, eine andere <b>kommt dazwischen</b>.<br>„I <b>was reading</b> when the phone <b>rang</b>.“',
      'Signalwörter: <b>while, when, at 8 o’clock yesterday</b>.'],
      qs: [
        { q: 'I ___ TV when you called.', a: ['was watching', 'watched', 'am watching'], w: 'lief gerade → Past Progressive.' },
        { q: 'While they were playing, it ___ to rain.', a: ['started', 'was starting', 'starts'], w: 'Unterbrechung → Simple Past.' }] },
  ] },
  { name: 'Grammatik', short: 'Grammatik', color: '#e0812a', lessons: [
    { id: 'en-if', t: 'If-Sätze', learn: [
      '<b>Typ 1</b> (möglich): <b>If + Simple Present, will + Infinitiv</b>.<br>„If it rains, we <b>will</b> stay at home.“',
      '<b>Typ 2</b> (unwahrscheinlich): <b>If + Simple Past, would + Infinitiv</b>.<br>„If I <b>had</b> a million, I <b>would</b> buy a boat.“',
      'Merke: <b>Kein will und kein would im If-Teil!</b>'],
      qs: [
        { q: 'If it ___ tomorrow, we will stay inside.', a: ['rains', 'will rain', 'would rain'], w: 'Typ 1: If + Simple Present.' },
        { q: 'If I were rich, I ___ travel the world.', a: ['would', 'will', 'am'], w: 'Typ 2: would.' },
        { q: 'If she ___ harder, she would pass.', a: ['studied', 'studies', 'would study'], w: 'Typ 2: If + Simple Past.' }] },
    { id: 'en-pass', t: 'Passiv', learn: [
      '<b>Passiv</b>: Wichtig ist, <b>was passiert</b>, nicht wer es tut. Form: <b>be + 3. Form</b>.',
      'Present: The car <b>is washed</b>. · Past: The car <b>was washed</b>. · Perfect: The car <b>has been washed</b>.',
      'Wer es macht, kommt mit <b>by</b>: „The book was written <b>by</b> J. K. Rowling.“'],
      qs: [
        { q: 'English ___ all over the world.', a: ['is spoken', 'speaks', 'is speak'], w: 'be + 3. Form.' },
        { q: 'The bridge ___ in 1990.', a: ['was built', 'is built', 'built'], w: '1990 → Past Passiv.' },
        { q: 'The letter was written ___ my sister.', a: ['by', 'from', 'of'], w: 'Der Handelnde mit by.' }] },
    { id: 'en-some', t: 'some/any, much/many', learn: [
      '<b>some</b> in bejahten Sätzen und Angeboten, <b>any</b> in Fragen und verneinten Sätzen.',
      '<b>many</b> + zählbar (many books), <b>much</b> + nicht zählbar (much water). <b>a lot of</b> geht für beides.',
      '<b>few</b> = wenige (zählbar), <b>little</b> = wenig (nicht zählbar).'],
      qs: [
        { q: 'Have you got ___ brothers?', a: ['any', 'some', 'much'], w: 'Frage → any.' },
        { q: 'There isn’t ___ milk left.', a: ['much', 'many', 'few'], w: 'Milk ist nicht zählbar.' },
        { q: 'How ___ apples do you need?', a: ['many', 'much', 'little'], w: 'Äpfel kann man zählen.' },
        { q: 'Would you like ___ tea?', a: ['some', 'any', 'many'], w: 'Angebot → some.' }] },
    { id: 'en-adj', t: 'Steigerung und Adverbien', learn: [
      'Kurze Adjektive: <b>-er / -est</b> (tall – taller – tallest). Lange: <b>more / most</b> (interesting – more interesting).',
      'Unregelmäßig: <b>good – better – best</b>, <b>bad – worse – worst</b>.',
      '<b>Adverb</b> beschreibt ein Verb: Adjektiv + <b>-ly</b> (quick → quickly). Aber: good → <b>well</b>.'],
      qs: [
        { q: 'This is the ___ day of my life!', a: ['best', 'goodest', 'most good'], w: 'good – better – best.' },
        { q: 'She sings very ___.', a: ['well', 'good', 'goodly'], w: 'Verb beschreiben → Adverb well.' },
        { q: 'This book is ___ than the film.', a: ['more interesting', 'interestinger', 'most interesting'], w: 'Langes Adjektiv → more.' },
        { q: 'He drives ___.', a: ['carefully', 'careful', 'more careful'], w: 'Adverb mit -ly.' }] },
  ] },
  { name: 'Wörter und Sätze', short: 'Wörter & Sätze', color: '#c2417f', lessons: [
    { id: 'en-ff', t: 'False Friends', learn: [
      '<b>False Friends</b> sehen aus wie deutsche Wörter, bedeuten aber etwas anderes:',
      '<b>become</b> = werden (nicht bekommen!) · <b>get</b> = bekommen · <b>chef</b> = Koch · <b>boss</b> = Chef',
      '<b>gift</b> = Geschenk · <b>handy</b> = praktisch (Handy = mobile phone) · <b>also</b> = auch (also = so) · <b>actual</b> = tatsächlich (aktuell = current)'],
      qs: [
        { q: 'Was heißt „I become a present“?', a: ['Ich werde ein Geschenk.', 'Ich bekomme ein Geschenk.', 'Ich kaufe ein Geschenk.'], w: 'bekommen = get.' },
        { q: 'Handy auf Englisch?', a: ['mobile phone', 'handy', 'hand phone'], w: 'handy heißt praktisch.' },
        { q: 'Was ist ein „chef“?', a: ['ein Koch', 'ein Chef', 'ein Lehrer'], w: 'Chef = boss.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['become', 'werden'], ['get', 'bekommen'], ['gift', 'Geschenk'], ['current', 'aktuell'], ['handy', 'praktisch']] }] },
    { id: 'en-opin', t: 'Meinung sagen', learn: [
      'Meinung: <b>In my opinion, …</b> · <b>I think / I believe that …</b> · <b>From my point of view, …</b>',
      'Zustimmen: <b>I agree with you.</b> · Widersprechen: <b>I don’t agree.</b> / <b>I see your point, but …</b>',
      'Gliedern: <b>First of all, … Secondly, … Finally, … In conclusion, …</b>'],
      qs: [
        { q: 'Wie sagst du höflich, dass du anderer Meinung bist?', a: ['I see your point, but …', 'You are wrong.', 'No.'], w: 'Höflich widersprechen.' },
        { q: 'Was passt zum Schluss eines Textes?', a: ['In conclusion, …', 'First of all, …', 'Secondly, …'], w: 'Schluss = In conclusion.' },
        { t: 'order', q: 'Bilde den Satz: Meiner Meinung nach ist Sport wichtig.', seq: ['In', 'my', 'opinion', 'sport', 'is', 'important'], extra: ['meaning'] }] },
    { id: 'en-praes', t: 'Präsentieren', learn: [
      'Start: <b>Today I’m going to talk about …</b> · <b>My presentation is divided into three parts.</b>',
      'Überleitung: <b>Let’s move on to …</b> · <b>Now I’d like to show you …</b>',
      'Ende: <b>To sum up, …</b> · <b>Thank you for listening.</b> · <b>Do you have any questions?</b>'],
      qs: [
        { q: 'Womit beginnst du eine Präsentation?', a: ['Today I’m going to talk about …', 'To sum up, …', 'Any questions?'], w: 'Thema ankündigen.' },
        { q: 'Wie leitest du zum nächsten Teil über?', a: ['Let’s move on to …', 'Thank you for listening.', 'In my opinion …'], w: 'move on = weitergehen.' },
        { t: 'type', q: 'Ergänze: Thank you for …', ans: ['listening'], w: 'Thank you for listening.' }] },
    { id: 'en-words', t: 'Kleine Wörter, große Fehler', learn: [
      '<b>there</b> (dort) · <b>their</b> (ihr/ihre) · <b>they’re</b> (= they are)',
      '<b>its</b> (sein/ihr, Besitz) · <b>it’s</b> (= it is) · <b>then</b> (dann) · <b>than</b> (als, beim Vergleich)',
      '<b>make</b> = herstellen (make a cake) · <b>do</b> = tun, erledigen (do homework)'],
      qs: [
        { q: 'They forgot ___ bags.', a: ['their', 'there', 'they’re'], w: 'Besitz → their.' },
        { q: 'He is taller ___ me.', a: ['than', 'then', 'that'], w: 'Vergleich → than.' },
        { q: 'I have to ___ my homework.', a: ['do', 'make', 'build'], w: 'Hausaufgaben → do.' },
        { q: 'The dog wags ___ tail.', a: ['its', 'it’s', 'it is'], w: 'Besitz → its (ohne Apostroph).' }] },
  ] },
];

// Eigene Vokabeln aus den Lernkarten im Fach Englisch
async function myVocab() {
  const [subs, decks, cards] = await Promise.all([db.listSubjects(), db.listDecks(), db.listCards()]);
  const sid = new Set(subs.filter((s) => /engl/i.test(s.name || '')).map((s) => s.id));
  const did = new Set(decks.filter((d) => sid.has(d.subjectId) || /engl/i.test(d.title || '')).map((d) => d.id));
  const list = cards.filter((c) => did.has(c.deckId) && c.front && c.back);
  if (list.length < 4) return { qs: [], train: [] };
  const src = { id: 'my', t: 'Meine Vokabeln', learn: ['Deine eigenen Vokabeln aus den Lernkarten.'] };
  const qs = list.map((c) => {
    const others = list.filter((o) => o !== c && o.back !== c.back);
    const wrong = [...new Set(others.sort(() => Math.random() - 0.5).map((o) => o.back))].slice(0, 2);
    return { k: 'voc:' + c.id, src, q: `Was heißt „${c.front}“?`, a: [c.back, ...wrong], w: `${c.front} = ${c.back}` };
  });
  const typed = list.map((c) => ({ k: 'voct:' + c.id, src, t: 'type', q: `Auf Englisch: ${c.back}`, ans: c.front.split(/\s*[,;/]\s*/).filter(Boolean), w: `${c.back} = ${c.front}` }));
  const all = [...qs, ...typed];
  const mix = () => { const a = all.slice().sort(() => Math.random() - 0.5); return a.slice(0, 15); };
  return { qs: all, train: [{ id: 't-myvoc', t: `Meine Vokabeln (${list.length})`, color: '#2f9e8f', learn: ['15 Fragen aus deinen eigenen Englisch-Lernkarten: mal antippen, mal selbst schreiben.'], pick: mix }] };
}

export const ENGLISCH = { key: 'engCourse', title: 'Englisch-Kurs', units: UNITS, subj: /engl/i, extra: myVocab,
  typeHint: 'Klein schreiben ist okay. Ein kleiner Tippfehler bei langen Wörtern wird verziehen.' };
export function openEngCourse() { return openCourse(ENGLISCH); }
