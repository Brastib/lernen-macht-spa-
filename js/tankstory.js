// Papierpanzer: Story-Kampagne „Der Tintenkaiser“ – 12 Missionen in 4 Kapiteln.
// Jede Mission nutzt einen vorhandenen Modus mit fester Karte, Wetter und Gegnern. Fortschritt in localStorage (tkStory).
export const CHAPTERS = [
  { id: 1, name: 'Das Wiesenland', d: 'Im Papierland ist es ruhig. Noch.' },
  { id: 2, name: 'Die Gipfel', d: 'Die Tintenbande hat sich in den Bergen verschanzt.' },
  { id: 3, name: 'Feuer und Eis', d: 'Der Tintenkaiser schickt seine besten Leute.' },
  { id: 4, name: 'Der Tintenkaiser', d: 'Jetzt geht es ums Ganze.' },
];
const F = (name, color, cpu, extra = {}) => ({ name, color, cpu, ...extra });
export const MISSIONS = [
  { ch: 1, title: 'Der erste Schuss', squads: [], talk: [["rost", "Hey, du da! Diese Wiese gehört ab heute der Tintenbande!"], ["du", "Das ist mein Briefkasten, den du da durchlöcherst!"], ["rost", "Dann komm doch her, wenn du dich traust!"]], mode: 'ffa', map: 'meadow', weather: 'clear', goal: 'Besiege Rost.',
    text: 'Eines Morgens rollt ein rostiger Panzer über deine Wiese und schießt auf deinen Briefkasten. Zeig ihm, wer hier wohnt!',
    foes: [F('Rost', '#c0392b', 1)] },
  { ch: 1, title: 'Zwei auf einmal', squads: [{ team: 1, n: 2 }], talk: [["krawall", "Rost hat erzählt, dass du gut zielst. Wir haben Verstärkung mitgebracht."], ["zbande", "Zwerge mit Raketenrohren! Hehe!"], ["du", "Zwerge? Die sind ja winzig. Aber die Raketen nicht ..."]], mode: 'ffa', map: 'twin', weather: 'clear', goal: 'Sei der letzte Panzer.',
    text: 'Rost hat seine Freunde geholt. Auf dem Doppelgipfel warten Krawall und Schrott. Sie gehören zur Tintenbande.',
    foes: [F('Krawall', '#8e44ad', 1), F('Schrott', '#d35400', 2)] },
  { ch: 1, title: 'Kistenregen', squads: [{ team: 1, n: 2 }], talk: [["du", "Da oben fliegt ein Versorgungsflieger! Der verliert seine Kisten!"], ["schrott", "Die gehören uns! Für den Tintenkaiser!"], ["du", "Tintenkaiser? Wer soll das sein?"]], mode: 'crates', map: 'steps', weather: 'rain', goal: 'Sammle die meisten Punkte.',
    text: 'Ein Versorgungsflieger verliert seine Ladung über dem Treppenland. Wer die meisten Kisten schnappt, rüstet sich für das, was kommt.',
    foes: [F('Brummer', '#7f8c8d', 2), F('Rabauke', '#a93226', 2)] },
  { ch: 2, title: 'Gipfelsturm', squads: [{ team: 1, n: 3 }], talk: [["krawall", "Vom Gipfel aus sehen wir alles. Du kommst hier nie hoch!"], ["du", "Der Hügel gehört allen. Und gleich mir."]], mode: 'hill', map: 'peaks', weather: 'snow', goal: 'Halte den Hügel und hol die meisten Punkte.',
    text: 'Die Tintenbande hat den höchsten Gipfel besetzt. Von dort sieht man das ganze Papierland. Hol ihn dir zurück!',
    foes: [F('Krawall', '#8e44ad', 2), F('Schrott', '#d35400', 2)] },
  { ch: 2, title: 'Endlich Verstärkung', squads: [{ team: 0, n: 3 }, { team: 1, n: 2 }], talk: [["kiesel", "Du bist also der, der die Tintenbande ärgert? Ich bin Kiesel."], ["kniep", "Und ich bin Hauptmann Kniep. Meine Zwerge haben Raketenrohre und schlechte Laune."], ["du", "Perfekt. Zusammen schaffen wir das."], ["kiesel", "Dann los, durch die Schlucht!"]], mode: 'teams', map: 'canyon', weather: 'clear', goal: 'Gewinnt als Team.',
    text: 'In der Schlucht triffst du Kiesel, eine Panzerfahrerin, die auch genug von der Tintenbande hat. Zu zweit seid ihr stärker.',
    allies: [F('Kiesel', '#2fbf71', 3)], foes: [F('Brummer', '#7f8c8d', 2), F('Rabauke', '#a93226', 2)] },
  { ch: 2, title: 'Die Burg im Nebel', squads: [{ team: 0, n: 3 }, { team: 1, n: 3 }], talk: [["kniep", "Die alte Papierburg! Wenn sie fällt, gehört das Gebirge dem Kaiser."], ["rost", "Ihr seht im Nebel nichts. Wir aber auch nicht. Egal, Feuer!"], ["kiesel", "Mauern halten, Zwerge auf die Zinnen!"]], mode: 'castle', map: 'mesa', weather: 'fog', goal: 'Verteidigt die Burg 10 Runden lang.',
    text: 'Im Nebel greift die Tintenbande die alte Papierburg an. Wenn sie fällt, ist das Gebirge verloren. Haltet die Mauern!',
    allies: [F('Kiesel', '#2fbf71', 3)], foes: [F('Rost', '#c0392b', 2), F('Krawall', '#8e44ad', 2), F('Schrott', '#d35400', 2)] },
  { ch: 3, title: 'Steigende Tinte', squads: [{ team: 1, n: 3 }], talk: [["kaiser", "Ihr kleinen Panzerchen. Ich ertränke euer Land in Tinte!"], ["du", "Das war seine Stimme? Woher kam die?"], ["kleckser", "Der Kaiser spricht zu allen. Und die Tinte steigt!"]], mode: 'ink', map: 'dunes', weather: 'storm', goal: 'Überlebe, während die Tinte steigt.',
    text: 'Der Tintenkaiser kippt ein riesiges Tintenfass über das Dünenmeer. Die Tinte steigt jede Runde. Bleib oben und schieß die anderen runter!',
    foes: [F('Kleckser', '#2a3b8f', 3), F('Spritzer', '#3d5aa8', 2)] },
  { ch: 3, title: 'Flaggen im Schnee', squads: [{ team: 0, n: 2 }, { team: 1, n: 3 }], talk: [["kniep", "Die Bande hat die Flagge des Gletscherdorfs. Das ist eine Beleidigung für jeden Zwerg!"], ["frost", "Kommt sie doch holen. Hier ist es glatt, hehe."], ["kiesel", "Ich fahr vor, du deckst mich."]], mode: 'ctf', map: 'glacier', weather: 'snow', goal: 'Holt 3 Flaggen oder habt nach 20 Runden mehr.',
    text: 'Die Bande hat die Flagge des Gletscherdorfs geklaut. Holt sie euch zurück und nehmt gleich ihre mit.',
    allies: [F('Kiesel', '#2fbf71', 3)], foes: [F('Frost', '#5dade2', 2), F('Hagel', '#85c1e9', 2)] },
  { ch: 3, title: 'Vulkanwellen', squads: [{ team: 0, n: 3 }], talk: [["kiesel", "Am Vulkan sammeln sie ihre ganze Armee."], ["kniep", "Wellen um Wellen. Und am Ende ihr Riesenpanzer."], ["du", "Dann graben wir uns ein und halten durch."]], mode: 'waves', map: 'volcano', weather: 'clear', goal: 'Überlebt alle 5 Wellen.',
    text: 'Am Vulkan kommen die Panzer der Tintenbande in Wellen. Am Ende wartet ihr Riesenpanzer. Baut euch ein, wenn es eng wird.',
    allies: [F('Kiesel', '#2fbf71', 3)], cpu: 2 },
  { ch: 4, title: 'Festung am Abgrund', squads: [{ team: 0, n: 3 }, { team: 1, n: 3 }], talk: [["waechter", "Niemand betritt das Reich des Kaisers."], ["kniep", "Festung bauen, Mörser kaufen, Zwerge auf Posten!"], ["du", "Wir bleiben, bis ihre Festung fällt."]], mode: 'fort', map: 'mesa', weather: 'clear', goal: 'Eure Festung muss stärker sein.',
    text: 'Ihr steht vor dem Reich des Tintenkaisers. Baut eine Festung, kauft Mörser und zerlegt die Festung seiner Wache.',
    allies: [F('Kiesel', '#2fbf71', 3)], foes: [F('Wächter', '#34495e', 3), F('Schatten', '#2c3e50', 3)] },
  { ch: 4, title: 'Die drei Könige', squads: [{ team: 0, n: 3 }], talk: [["kaiser", "Meine drei Könige werden euch zermalmen. Sand, Sturm und Lava!"], ["kiesel", "Drei Könige auf einmal?"], ["du", "Einer nach dem anderen. Dazwischen bauen wir."]], mode: 'rush', map: 'skyisles', weather: 'clear', goal: 'Besiegt Sand-, Sturm- und Lavakönig.',
    text: 'Die drei Könige dienen dem Tintenkaiser. Einer nach dem anderen kommt aus dem Himmel. Zwischen den Kämpfen könnt ihr bauen.',
    allies: [F('Kiesel', '#2fbf71', 3)], cpu: 2 },
  { ch: 4, title: 'Der Tintenkaiser', squads: [{ team: 0, n: 4 }], talk: [["kaiser", "Ihr habt meine Bande besiegt, meine Wache, meine Könige ..."], ["rost", "... und mich hast du sogar überredet. Ich kämpfe jetzt auf deiner Seite!"], ["kniep", "Alle Zwerge, Raketenrohre hoch!"], ["kaiser", "DANN KOMMT HER, IHR PAPIERSCHNIPSEL!"], ["du", "Für das Papierland!"]], mode: 'boss', map: 'city', weather: 'thunder', goal: 'Besiegt den Tintenkaiser.',
    text: 'Im Gewitter über der Stifte-Stadt steht er: der Tintenkaiser, größer als jedes Haus. Alle, die du getroffen hast, kämpfen jetzt an deiner Seite.',
    allies: [F('Kiesel', '#2fbf71', 3), F('Rost', '#c0392b', 3)], cpu: 3, boss: { name: 'Tintenkaiser', color: '#2a2f6b' } },
];
// Figuren für die Gespräche: side 0 = links (deine Seite), 1 = rechts
export const CAST = {
  du: { name: 'Du', color: '#4f7cff', kind: 'tank', side: 0 },
  kiesel: { name: 'Kiesel', color: '#2fbf71', kind: 'tank', side: 0 },
  kniep: { name: 'Hauptmann Kniep', color: '#2fbf71', kind: 'dwarf', side: 0 },
  rost: { name: 'Rost', color: '#c0392b', kind: 'tank', side: 1 },
  krawall: { name: 'Krawall', color: '#8e44ad', kind: 'tank', side: 1 },
  schrott: { name: 'Schrott', color: '#d35400', kind: 'tank', side: 1 },
  zbande: { name: 'Zwerg der Bande', color: '#c0392b', kind: 'dwarf', side: 1 },
  kleckser: { name: 'Kleckser', color: '#2a3b8f', kind: 'tank', side: 1 },
  frost: { name: 'Frost', color: '#5dade2', kind: 'tank', side: 1 },
  waechter: { name: 'Wächter', color: '#34495e', kind: 'tank', side: 1 },
  kaiser: { name: 'Tintenkaiser', color: '#2a2f6b', kind: 'boss', side: 1 },
};
export const loadStory = () => { try { const s = JSON.parse(localStorage.getItem('tkStory') || 'null'); if (s && Array.isArray(s.done)) return s; } catch (e) { /* egal */ } return { done: [] }; };
export const saveStory = (s) => { try { localStorage.setItem('tkStory', JSON.stringify(s)); } catch (e) { /* egal */ } };
// Mission k ist frei, wenn alle davor geschafft sind
export const unlocked = (s, k) => k === 0 || s.done.includes(k - 1);
