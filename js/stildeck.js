// Fertige Lernkarten für Deutsch (Arbeitsblatt 15.12.2026): Stilmittel zum Auswendiglernen + Erörterung/Sachtexte.
// Legt im aktuellen Fach mehrere Stapel an; vorhandene Stapel mit gleichem Titel werden übersprungen.
import * as db from './db.js';

const S = [
  ['Metapher', 'Bildlicher Ausdruck OHNE „wie“', '„Er hat ein Herz aus Stein.“', 'anschaulich, macht etwas vorstellbar'],
  ['Vergleich', 'Zwei Dinge MIT „wie“ oder „als“ verbunden', '„Er ist stark wie ein Bär.“', 'anschaulich, verdeutlicht eine Eigenschaft'],
  ['Personifikation', 'Dinge/Natur handeln wie Menschen', '„Die Sonne lacht.“', 'lebendig, Dinge wirken wie Lebewesen'],
  ['Ellipse', 'Auslassung: Satz ist unvollständig', '„Je früher, desto besser.“', 'knapp, lebendig, wie gesprochen'],
  ['Alliteration', 'Gleicher Anfangslaut bei Wörtern hintereinander', '„Milch macht müde Männer munter.“', 'klangvoll, einprägsam'],
  ['Anapher', 'Gleiches Wort am Anfang mehrerer Sätze/Verse', '„Wir wollen Frieden. Wir wollen Freiheit.“', 'eindringlich, betont'],
  ['Hyperbel', 'Starke Übertreibung', '„Ich habe dir das schon tausendmal gesagt.“', 'verstärkt, macht Gefühle deutlich'],
  ['rhetorische Frage', 'Frage, auf die man keine Antwort erwartet', '„Wer will schon verlieren?“', 'bezieht den Leser ein, betont die Aussage'],
  ['Antithese', 'Gegensatz', '„Heiß ist der Tag, kalt ist die Nacht.“', 'Kontrast wird deutlich'],
  ['Klimax', 'Steigerung (meist 3 Stufen)', '„Ich kam, sah und siegte.“', 'Spannung steigt, Höhepunkt betont'],
  ['Ironie', 'Man sagt das Gegenteil von dem, was man meint', '„Na toll, schon wieder Regen.“', 'Kritik, Spott, Humor'],
  ['Lautmalerei (Onomatopoesie)', 'Wort ahmt ein Geräusch nach', '„Bumm!“, „zischen“', 'man hört es fast, lebendig'],
  ['Aufzählung', 'Mehrere Begriffe hintereinander', '„Bilder, Tabellen, Diagramme“', 'Fülle und Vielfalt'],
  ['Neologismus', 'Neu erfundenes Wort', '„Handyzombie“', 'originell, macht aufmerksam'],
  ['Parallelismus', 'Gleicher Satzbau hintereinander', '„Das Haus ist alt, der Garten ist groß.“', 'Rhythmus, Ordnung'],
  ['Enjambement', 'Zeilensprung im Gedicht: Satz geht in der nächsten Zeile weiter', '„Ich warte auf / den nächsten Tag“', 'Spannung, Lesefluss'],
];

export const STIL_SETS = [
  { title: 'Deutsch: Stilmittel (Name → Erklärung)', cards: S.map(([n, d, e, w]) => [n, `${d} · Beispiel: ${e} · Wirkung: ${w}`]) },
  { title: 'Deutsch: Stilmittel (Beispiel → Name)', cards: S.map(([n, , e]) => [e, n]) },
  { title: 'Deutsch: Stilmittel (Erklärung → Name)', cards: S.map(([n, d]) => [d, n]) },
  { title: 'Deutsch: Sachtext, Lesen, Erörterung', cards: [
    ['Sachtext – Ziel?', 'Informieren (Fakten über die Wirklichkeit)'],
    ['Sachtext – Sprache?', 'Objektiv: ohne Einordnung, ohne eigene Meinung'],
    ['Womit wird ein Sachtext oft unterbrochen?', 'Zusatzinformationen: Bilder, Abbildungen, schematische Darstellungen, Diagramme'],
    ['Wo kommen Stilmittel oft vor?', 'In lyrischen Texten (Gedicht/Song) oder Prosa (Romane, Kurzgeschichten) – kein Sachtext'],
    ['Lyrik', 'Gedicht, Song'],
    ['Prosa', 'Roman, Kurzgeschichte (erzählender Text, kein Sachtext)'],
    ['5-Schritt-Lesemethode', '1. Überfliegen 2. Fragen stellen 3. Gründlich lesen 4. Zusammenfassen 5. Wiederholen'],
    ['Argument – 3 Teile', 'Behauptung – Begründung (weil …) – Beispiel (zum Beispiel …)'],
    ['pro / contra', 'dafür / dagegen'],
    ['Gewichtung', 'Argumente nach ihrer Stärke ordnen'],
    ['Dialektische Erörterung', 'Pro und contra werden gegenübergestellt und abgewogen; Meinung erst im Fazit'],
    ['Einleitung der Erörterung', 'Thema, Quelle (Wo habe ich die Info her?), Anlass (warum aktuell), nähere Zusatzinformationen, Überleitung'],
    ['Hauptteil der Erörterung', 'Argumente pro und contra nach Gewichtung (dialektisches Prinzip)'],
    ['Fazit / Schluss', 'Abwägen und eigene Meinung, evtl. Ausblick'],
    ['Sanduhr-Prinzip', 'Erst Gegenseite: stärkstes → schwächstes Argument; dann eigene Seite: schwächstes → stärkstes'],
    ['Pingpong-Prinzip', 'Pro und contra immer abwechselnd'],
    ['Stilmittel analysieren – 3 Schritte', 'Name nennen – Textstelle zitieren – Wirkung erklären'],
  ] },
];

export async function installStilSets(subject) {
  const have = new Set((await db.listDecks(subject.id)).map((d) => d.title));
  let decks = 0, cards = 0;
  for (const set of STIL_SETS) {
    if (have.has(set.title)) continue;
    const [deck] = await db.putItems('decks', [{ subjectId: subject.id, title: set.title, lang: 'de-DE' }]);
    await db.putItems('cards', set.cards.map(([front, back]) => ({ deckId: deck.id, front, back, box: 0, due: 0, right: 0, wrong: 0 })));
    decks++; cards += set.cards.length;
  }
  return { decks, cards };
}
