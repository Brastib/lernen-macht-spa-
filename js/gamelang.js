// Sprache für Spiele-Menü und Erzbomber (Ore Bomber): Englisch ist Standard, umschaltbar auf Deutsch.
// Der Rest der App (Schule, Kurse, andere Spiele) bleibt Deutsch. Umschalten lädt die App neu, weil viele Texte beim Laden feststehen.
// Im Code stehen weiter die deutschen Texte. translator(tabelle) liefert T: T('Deutsch') oder T`Deutsch ${x}` ({0}, {1} in der Tabelle).
export const gameLang = (() => { try { return JSON.parse(localStorage.getItem('gLang')) === 'de' ? 'de' : 'en'; } catch (e) { return 'en'; } })();
export function switchLang(l) {
  try { localStorage.setItem('gLang', JSON.stringify(l)); } catch (e) { return; }
  location.reload();
}
export function translator(table) {
  const en = gameLang === 'en', has = (k) => Object.prototype.hasOwnProperty.call(table, k), keys = new WeakMap();
  return (s, ...v) => {
    if (typeof s === 'string') return en && has(s) ? table[s] : s;
    if (!en) return s.reduce((a, q, i) => a + String(v[i - 1]) + q);
    let k = keys.get(s);
    if (k === undefined) { k = s.reduce((a, q, i) => a + `{${i - 1}}` + q); keys.set(s, k); }
    return (has(k) ? table[k] : k).replace(/\{(\d+)\}/g, (_, i) => String(v[i]));
  };
}

const MENU = {
  'Erzbomber': 'Ore Bomber',
  'Spiele': 'Games', 'Alle Spiele': 'All games', 'Bibliothek': 'Library', 'Pause': 'Break', 'Mehr': 'More',
  'Allein, zu zweit oder als Gruppe': 'Solo, for two or as a group',
  'Spieleabend mit 17 Spielen: Brettspiel, Königsweg, Casino, Turnier': 'Party night with 17 games (in German): board game, roguelike chess, casino, tournament',
  'Speichert automatisch': 'Saves automatically',
  'Schach als Abenteuer: Kämpfe, Laden, Bosse': 'Chess as an adventure (in German): battles, shop, bosses',
  'Allein, zu zweit, Party, Turnier, Quiz': 'Solo, for two, party, tournament, quiz',
  'Turnier läuft · {0} von {1} Duellen': 'Tournament running · {0} of {1} duels',
  'Spielezentrale online': 'Online game center', 'Profil, Freunde, Spielersuche, Rangliste': 'Profile, friends, player search, rankings',
  'Profil, Freunde, Spielersuche und Rangliste': 'Profile, friends, player search and rankings',
  'Öffnen': 'Open', 'Schließen': 'Close', 'Fertig': 'Done', 'Abbrechen': 'Cancel', 'Sichern': 'Save',
  'Spieler': 'Players', '{0} Spieler': '{0} players', 'Turnier': 'Tournament', 'Turnier starten': 'Start a tournament', 'Neues Turnier': 'New tournament',
  'Jeder gegen jeden, mit Tabelle': 'Everyone against everyone, with a table',
  'Pixel-Panzer-Arena': 'Pixel tank arena', 'Modi, Karten, Waffen, Liga und Garage': 'Modes, maps, weapons, league and garage',
  'Für eine Arbeit üben': 'Practice for a test', 'Quiz allein': 'Solo quiz', 'Quiz starten': 'Start quiz', 'Fragen aus deinen Lernkarten, auf Zeit': 'Questions from your flashcards, against the clock',
  'Allein spielen': 'Play solo', 'Zu dritt': 'For three', 'Partyspiele (reihum, 2 bis 8)': 'Party games (take turns, 2 to 8)', 'Partyspiele': 'Party games', 'Duell zu zweit': 'Duel for two',
  'Als Turnier (jeder gegen jeden)': 'As a tournament (everyone against everyone)', 'Als Turnier': 'As a tournament', 'Bestenliste': 'Leaderboard', 'Spieler, Skins und Bestenliste': 'Players, skins and leaderboard',
  'Skin-Hub': 'Skin hub', 'Neues Profil': 'New profile', 'Noch jemand spielt mit': 'Someone else is joining', 'Name, Farbe, Bild': 'Name, color, picture', 'Noch keine Duelle': 'No duels yet',
  'Leg für jeden, der mitspielt, ein Profil an. Vor jedem Spiel tippst du dann nur noch an, wer spielt.': 'Create a profile for everyone who plays. Before each game you then just tap who is playing.',
  'Leg oben erst Profile an. Dann bekommt jeder hier eigene Skins, Strecken und Bahnen.': 'Create profiles first. Then everyone gets their own skins, tracks and courses here.',
  'Skins, Strecken, Bahnen': 'Skins, tracks, courses', 'Siege': 'Wins', 'Unent.': 'Draws', 'Nied.': 'Losses',
  'Allein': 'Solo', 'Gegen den Computer oder auf Rekord': 'Against the computer or for a high score', 'Zu zweit': 'For two', 'Duelle an einem iPad': 'Duels on one iPad',
  'Gruppe (3–8)': 'Group (3–8)', 'Partyspiele und Turniere': 'Party games and tournaments', 'Spielart': 'Game type',
  'Alle': 'All', 'Zuletzt': 'Recent', 'Fliegen & Rennen': 'Flying & racing', 'Denken & Brett': 'Brain & board', 'Geschick': 'Skill', 'Kampf & Sport': 'Fighting & sports', 'Malen & Raten': 'Drawing & guessing',
  'Flieger, Rennen, Parkour': 'Planes, races, parkour', 'Schach, Dame, Mühle, Rätsel': 'Chess, checkers, mill, puzzles', 'Zielen, stapeln, reagieren': 'Aim, stack, react', 'Duelle, Hockey, Fußball': 'Duels, hockey, soccer', 'Malraten und Partyspiele': 'Drawing and party games',
  '{0} Spiele · {1}': '{0} games · {1}', 'Kategorien': 'Categories', 'Zuletzt gespielt': 'Recently played',
  'Spiel suchen …': 'Search games …', 'Spiel suchen': 'Search games', 'Kein Spiel passt dazu.': 'No game matches.', 'Für {0} Spieler gibt es hier kein Spiel.': 'No game here for {0} players.',
  'Große Kacheln': 'Large tiles', 'Kompakt': 'Compact', 'Alle Spiele zeigen': 'Show all games', 'vs. Computer': 'vs. computer',
  'Wer spielt?': 'Who is playing?', '{0}: Wer spielt?': '{0}: who is playing?', 'Ein Gast weniger': 'One guest fewer', 'Ein Gast mehr': 'One more guest',
  '{0} Spieler: Es werden nur Spiele gezeigt, die genau so viele spielen können.': '{0} players: only games for exactly that many are shown.',
  'Tippe an, wer mitspielt, oder wähle nur die Anzahl. Dann siehst du nur Spiele, die mit so vielen gehen.': 'Tap who is playing, or just pick a number. Then you only see games that work with that many.',
  'Profile': 'Profiles', 'Gäste ohne Profil': 'Guests without a profile', 'Spielen mit, werden aber nicht gespeichert': 'They can play, but nothing is saved', 'Anzahl': 'Number',
  'Gast': 'Guest', 'Gast {0}': 'Guest {0}', 'Los geht’s': 'Let’s go', 'Tippe an, wer spielt.': 'Tap who is playing.', 'Tippe {0} Spieler an. Nummer 1 fängt an.': 'Tap {0} players. Number 1 starts.', 'Tippe {0} bis {1} Spieler an.': 'Tap {0} to {1} players.',
  'Profil bearbeiten': 'Edit profile', 'Farbe': 'Color', 'Bild': 'Picture', 'Profil anlegen': 'Create profile',
  'Voxel-Insel sprengen, Erze sammeln, Shop & Minen': 'Blast a voxel island, collect ores, shop & mines', 'Schon verdient: {0} Münzen': 'Earned so far: {0} coins', '{0} · Bomben werfen · Erze sammeln': '{0} · Throw bombs · Collect ores',
};
export const M = translator(MENU);

// Fertig gebaute Menü-Seite übersetzen. Der deutsche Text bleibt in data-de stehen: Filter, „Zuletzt gespielt“ und Starten arbeiten damit weiter.
export const deText = (el) => (el ? (el.dataset.de || el.textContent || '').trim() : '');
export function trMenu(root) {
  if (gameLang !== 'en') return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) list.push(w.currentNode);
  for (const n of list) {
    const p = n.parentElement, t = n.nodeValue.trim();
    if (!p || p.closest('.pfcard:not(.add) b, .hubtile b, .gname')) continue;   // Namen von Spielern nie übersetzen
    const e = M(t);
    if (e !== t) { p.dataset.de = t; n.nodeValue = e; }
  }
}
