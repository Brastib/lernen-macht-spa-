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
  { ch: 1, title: 'Der erste Schuss', mode: 'ffa', map: 'meadow', weather: 'clear', goal: 'Besiege Rost.',
    text: 'Eines Morgens rollt ein rostiger Panzer über deine Wiese und schießt auf deinen Briefkasten. Zeig ihm, wer hier wohnt!',
    foes: [F('Rost', '#c0392b', 1)] },
  { ch: 1, title: 'Zwei auf einmal', mode: 'ffa', map: 'twin', weather: 'clear', goal: 'Sei der letzte Panzer.',
    text: 'Rost hat seine Freunde geholt. Auf dem Doppelgipfel warten Krawall und Schrott. Sie gehören zur Tintenbande.',
    foes: [F('Krawall', '#8e44ad', 1), F('Schrott', '#d35400', 2)] },
  { ch: 1, title: 'Kistenregen', mode: 'crates', map: 'steps', weather: 'rain', goal: 'Sammle die meisten Punkte.',
    text: 'Ein Versorgungsflieger verliert seine Ladung über dem Treppenland. Wer die meisten Kisten schnappt, rüstet sich für das, was kommt.',
    foes: [F('Brummer', '#7f8c8d', 2), F('Rabauke', '#a93226', 2)] },
  { ch: 2, title: 'Gipfelsturm', mode: 'hill', map: 'peaks', weather: 'snow', goal: 'Halte den Hügel und hol die meisten Punkte.',
    text: 'Die Tintenbande hat den höchsten Gipfel besetzt. Von dort sieht man das ganze Papierland. Hol ihn dir zurück!',
    foes: [F('Krawall', '#8e44ad', 2), F('Schrott', '#d35400', 2)] },
  { ch: 2, title: 'Endlich Verstärkung', mode: 'teams', map: 'canyon', weather: 'clear', goal: 'Gewinnt als Team.',
    text: 'In der Schlucht triffst du Kiesel, eine Panzerfahrerin, die auch genug von der Tintenbande hat. Zu zweit seid ihr stärker.',
    allies: [F('Kiesel', '#2fbf71', 3)], foes: [F('Brummer', '#7f8c8d', 2), F('Rabauke', '#a93226', 2)] },
  { ch: 2, title: 'Die Burg im Nebel', mode: 'castle', map: 'mesa', weather: 'fog', goal: 'Verteidigt die Burg 10 Runden lang.',
    text: 'Im Nebel greift die Tintenbande die alte Papierburg an. Wenn sie fällt, ist das Gebirge verloren. Haltet die Mauern!',
    allies: [F('Kiesel', '#2fbf71', 3)], foes: [F('Rost', '#c0392b', 2), F('Krawall', '#8e44ad', 2), F('Schrott', '#d35400', 2)] },
  { ch: 3, title: 'Steigende Tinte', mode: 'ink', map: 'dunes', weather: 'storm', goal: 'Überlebe, während die Tinte steigt.',
    text: 'Der Tintenkaiser kippt ein riesiges Tintenfass über das Dünenmeer. Die Tinte steigt jede Runde. Bleib oben und schieß die anderen runter!',
    foes: [F('Kleckser', '#2a3b8f', 3), F('Spritzer', '#3d5aa8', 2)] },
  { ch: 3, title: 'Flaggen im Schnee', mode: 'ctf', map: 'glacier', weather: 'snow', goal: 'Holt 3 Flaggen oder habt nach 20 Runden mehr.',
    text: 'Die Bande hat die Flagge des Gletscherdorfs geklaut. Holt sie euch zurück und nehmt gleich ihre mit.',
    allies: [F('Kiesel', '#2fbf71', 3)], foes: [F('Frost', '#5dade2', 2), F('Hagel', '#85c1e9', 2)] },
  { ch: 3, title: 'Vulkanwellen', mode: 'waves', map: 'volcano', weather: 'clear', goal: 'Überlebt alle 5 Wellen.',
    text: 'Am Vulkan kommen die Panzer der Tintenbande in Wellen. Am Ende wartet ihr Riesenpanzer. Baut euch ein, wenn es eng wird.',
    allies: [F('Kiesel', '#2fbf71', 3)], cpu: 2 },
  { ch: 4, title: 'Festung am Abgrund', mode: 'fort', map: 'mesa', weather: 'clear', goal: 'Eure Festung muss stärker sein.',
    text: 'Ihr steht vor dem Reich des Tintenkaisers. Baut eine Festung, kauft Mörser und zerlegt die Festung seiner Wache.',
    allies: [F('Kiesel', '#2fbf71', 3)], foes: [F('Wächter', '#34495e', 3), F('Schatten', '#2c3e50', 3)] },
  { ch: 4, title: 'Die drei Könige', mode: 'rush', map: 'skyisles', weather: 'clear', goal: 'Besiegt Sand-, Sturm- und Lavakönig.',
    text: 'Die drei Könige dienen dem Tintenkaiser. Einer nach dem anderen kommt aus dem Himmel. Zwischen den Kämpfen könnt ihr bauen.',
    allies: [F('Kiesel', '#2fbf71', 3)], cpu: 2 },
  { ch: 4, title: 'Der Tintenkaiser', mode: 'boss', map: 'city', weather: 'thunder', goal: 'Besiegt den Tintenkaiser.',
    text: 'Im Gewitter über der Stifte-Stadt steht er: der Tintenkaiser, größer als jedes Haus. Alle, die du getroffen hast, kämpfen jetzt an deiner Seite.',
    allies: [F('Kiesel', '#2fbf71', 3), F('Rost', '#c0392b', 3)], cpu: 3, boss: { name: 'Tintenkaiser', color: '#2a2f6b' } },
];
export const loadStory = () => { try { const s = JSON.parse(localStorage.getItem('tkStory') || 'null'); if (s && Array.isArray(s.done)) return s; } catch (e) { /* egal */ } return { done: [] }; };
export const saveStory = (s) => { try { localStorage.setItem('tkStory', JSON.stringify(s)); } catch (e) { /* egal */ } };
// Mission k ist frei, wenn alle davor geschafft sind
export const unlocked = (s, k) => k === 0 || s.done.includes(k - 1);
