// Spiele-Studio: fertige Spiele zum Umbauen. Level sind Texte, ein Zeichen = ein Feld.
import { BILDER } from './pixel.js';
const NAMEN = { robo: 'Roboter', held: 'Held', schleim: 'Schleim', fels: 'Fels', wand: 'Mauer', erde: 'Erde', gras: 'Gras', lava: 'Lava', muenze: 'Münze', stern: 'Stern', herz: 'Herz', ziel: 'Fahne', kiste: 'Kiste', schiff: 'Raumschiff', schuss: 'Schuss', stachel: 'Stacheln', brocken: 'Brocken', schluessel: 'Schlüssel', tuer: 'Tür', baum: 'Baum', wolke: 'Wolke', diamant: 'Diamant', gold: 'Gold', lager: 'Truhe' };
export const KISTE = Object.keys(NAMEN).map((k) => ({ k, name: NAMEN[k] }));
export const ausKiste = (k) => ({ id: 'b-' + k, name: NAMEN[k], g: BILDER[k].g, f: BILDER[k].f.slice() });
const f = (s, w = {}) => ({ s, w });
const ding = (id, name, bild, r = {}) => ({ id, name, bild: bild && 'b-' + bild, tag: 'Untagged', gr: 1, koerper: 0, schwer: 1, schicht: 0, fn: [], ...r });
const level = (karte, zeichen, x0, y0) => karte.replace(/^\n/, '').split('\n').flatMap((z, j) => [...z].map((c, i) => (zeichen[c] ? [zeichen[c], x0 + i, y0 - j] : null)).filter(Boolean));
const spiel = (titel, himmel, bilder, dinge, orte) => ({ titel, himmel, bilder: bilder.map(ausKiste), dinge, orte, skripte: [], merk: {} });

export const VORLAGEN = [
  { id: 'huepf', titel: 'Hüpfspiel', info: 'Laufen, springen, Münzen sammeln, Schleimen ausweichen', bild: 'held', neu: () => spiel('Mein Hüpfspiel', '#7cc0ff', ['held', 'gras', 'erde', 'muenze', 'schleim', 'stachel', 'ziel', 'baum', 'wolke', 'kiste'], [
    ding('held', 'Held', 'held', { tag: 'Player', koerper: 2, schwer: 2.4, schicht: 5, fn: [f('Laufen', { tempo: 5 }), f('Springen', { kraft: 11 }), f('Leben', { leben: 3 }), f('KameraFolgt')] }),
    ding('gras', 'Gras', 'gras', { tag: 'Boden', koerper: 1 }), ding('erde', 'Erde', 'erde', { tag: 'Boden', koerper: 1 }), ding('kiste', 'Kiste', 'kiste', { tag: 'Boden', koerper: 1 }),
    ding('muenze', 'Münze', 'muenze', { koerper: 3, gr: 0.8, schicht: 3, fn: [f('Einsammeln', { punkte: 1 }), f('Schweben')] }),
    ding('schleim', 'Schleim', 'schleim', { tag: 'Gegner', koerper: 3, schicht: 4, fn: [f('Patrouille', { tempo: 2, strecke: 2 }), f('Gefaehrlich')] }),
    ding('stachel', 'Stacheln', 'stachel', { tag: 'Gefahr', koerper: 3, schicht: 1, fn: [f('Gefaehrlich')] }),
    ding('ziel', 'Fahne', 'ziel', { koerper: 3, schicht: 1, fn: [f('Ziel', { text: 'Geschafft!' })] }),
    ding('baum', 'Baum', 'baum', { gr: 2, schicht: -2 }), ding('wolke', 'Wolke', 'wolke', { gr: 2, schicht: -5 }),
    ding('punkte', 'Punkte-Text', null, { text: 'Punkte: 0', farbe: '#ffffff', fest: true, schicht: 20, fn: [f('Punkte', { davor: 'Münzen: ' })] }),
  ], [...level(`

..............................mm..............
.........................m....kk..............
.......................kkkk........m..........
..............mm..................kkk.........
........m....kkkk....................m........
.......kkk...........S....................m...
.H..............m...^..m...S..m..kkk....S...Z.
ggggggggggg..ggggggggggggggggggg..ggggggggggggg
eeeeeeeeeee..eeeeeeeeeeeeeeeeeee..eeeeeeeeeeeee
eeeeeeeeeee..eeeeeeeeeeeeeeeeeee..eeeeeeeeeeeee
eeeeeeeeeee..eeeeeeeeeeeeeeeeeee..eeeeeeeeeeeee`, { H: 'held', g: 'gras', e: 'erde', k: 'kiste', m: 'muenze', S: 'schleim', '^': 'stachel', Z: 'ziel' }, -8, 5),
    ['baum', -3, -0.5], ['baum', 9, -0.5], ['baum', 28, -0.5], ['wolke', -5, 3], ['wolke', 6, 3.6], ['wolke', 16, 2.8], ['wolke', 27, 3.5], ['punkte', -5.6, 4.3]]) },
  { id: 'all', titel: 'Weltraum-Abwehr', info: 'Fliegen, schießen, Brocken zerstören', bild: 'schiff', neu: () => spiel('Mein Weltraumspiel', '#12131c', ['schiff', 'schuss', 'brocken', 'stern'], [
    ding('schiff', 'Raumschiff', 'schiff', { tag: 'Player', koerper: 2, schwer: 0, schicht: 5, fn: [f('Laufen', { tempo: 7, auchHoch: true }), f('Schiessen', { vorlage: 'schuss', tempo: 12, pause: 0.25, nachOben: true }), f('ImBild'), f('Leben', { leben: 3 })] }),
    ding('schuss', 'Schuss', 'schuss', { tag: 'Schuss', koerper: 2, schwer: 0, schicht: 4 }),
    ding('brocken', 'Brocken', 'brocken', { tag: 'Gegner', koerper: 3, schicht: 3, fn: [f('Fliegen', { nachOben: -3, lebenszeit: 6 }), f('Drehen', { grad: 60 }), f('Zerstoerbar', { treffer: 1, punkte: 10 }), f('Gefaehrlich')] }),
    ding('macher', 'Brocken-Macher', null, { fn: [f('Erzeuger', { vorlage: 'brocken', pause: 0.8, breite: 7 })] }),
    ding('stern', 'Stern', 'stern', { gr: 0.2, schicht: -5 }),
    ding('punkte', 'Punkte-Text', null, { text: 'Punkte: 0', farbe: '#ffce4a', fest: true, schicht: 20, fn: [f('Punkte')] }),
  ], [['schiff', 0, -3], ['macher', 0, 6], ['punkte', -5.6, 4.3], ...[[-7, 3], [-5, -1], [-3, 2], [-1, 4], [1, -2], [2, 1], [4, 3], [6, -3], [7, 1], [-6, -4], [5, -1], [-2, -3.5]].map(([x, y]) => ['stern', x, y])]) },
  { id: 'tipp', titel: 'Sterne fangen', info: 'Antippen, bevor sie weg sind', bild: 'stern', neu: () => spiel('Sterne fangen', '#1e3a8a', ['stern'], [
    ding('stern', 'Stern', 'stern', { koerper: 3, schicht: 3, gr: 1.4, fn: [f('Antippen', { punkte: 1 }), f('Fliegen', { nachOben: -2.5, lebenszeit: 6 }), f('Drehen', { grad: 90 })] }),
    ding('macher', 'Sternen-Macher', null, { fn: [f('Erzeuger', { vorlage: 'stern', pause: 0.9, breite: 6 })] }),
    ding('punkte', 'Punkte-Text', null, { text: 'Punkte: 0', farbe: '#ffffff', fest: true, schicht: 20, fn: [f('Punkte')] }),
  ], [['macher', 0, 6], ['punkte', -5.6, 4.3]]) },
  { id: 'leer', titel: 'Leeres Spiel', info: 'Alles selbst machen', bild: 'kiste', neu: () => spiel('Mein Spiel', '#7cc0ff', [], [], []) },
];
