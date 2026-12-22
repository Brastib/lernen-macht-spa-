// Games: Spieler, Duelle (Tic-Tac-Toe, Windflug, Papierflieger) und Turnier „jeder gegen jeden“.
import { frageGeraet } from './geraet.js';
import { isJoel, openJoel } from './joel.js';
import { openGrubenfest } from './grubenfest.js';
import { M, gameLang, switchLang } from './gamelang.js';
import { $, h, icon, sheet, menu, toast, confirmSheet } from './ui.js';
import { enhanceGames, whoPlays } from './nav.js';
import { listProfiles, pickPlayers, pickerGrid, editProfile, profileSheet, avatar, totals, recordDuel, recordCpu, recordScore, clearStats, registerGames, statsOf } from './profiles.js';

const COLORS = ['#4f7cff', '#ff6b5a', '#2fbf71', '#f2b632', '#a46bff', '#ff7ac8', '#21b8c9', '#8a8f98'];
const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};
export const GAMES = {
  ttt: { name: 'Tic-Tac-Toe', icon: 'ttt', sub: 'Drei in einer Reihe gewinnt', run: ticTacToe },
  wind: { name: 'Windflug', icon: 'wind', sub: 'Flieg durch Stifte und Bücher', run: windflug },
  plane: { name: 'Papierflieger', icon: 'plane', sub: 'Wer wirft am weitesten?', run: planeDuel },
  arena: { name: 'Strichkampf', icon: 'sword', sub: 'Figur und Waffe malen, dann kämpfen', run: (...a) => import('./arena.js').then((m) => m.arena(...a)) },
  run: { name: 'Kritzelsprint', icon: 'run', sub: 'Rennen und springen, wer kommt weiter?', run: (...a) => import('./runner.js').then((m) => m.runDuel(...a)) },
  react: { name: 'Reaktionstest', icon: 'bolt', sub: 'Wer tippt zuerst, wenn der Stern kommt?', run: (...a) => import('./pgames.js').then((m) => m.reaction(...a)) },
  four: { name: 'Vier in einer Reihe', icon: 'four', sub: 'Steine einwerfen, vier in eine Reihe', run: (...a) => import('./pgames.js').then((m) => m.four(...a)) },
  boxes: { name: 'Kästchen erobern', icon: 'boxes', sub: 'Linien ziehen, Kästchen schließen', run: (...a) => import('./pgames.js').then((m) => m.boxes(...a)) },
  pong: { name: 'Tischtennis', icon: 'paddle', sub: 'Ball hin und her, jeder auf seiner Hälfte', run: (...a) => import('./rtgames.js').then((m) => m.pingpong(...a)) },
  hockey: { name: 'Lufthockey', icon: 'hockey', sub: 'Puck ins andere Tor schießen', run: (...a) => import('./rtgames.js').then((m) => m.hockey(...a)) },
  snake: { name: 'Schlangenduell', icon: 'snake', sub: 'Äpfel fressen, nirgends anstoßen', run: (...a) => import('./rtgames.js').then((m) => m.snakeDuel(...a)) },
  trail: { name: 'Leuchtspur', icon: 'trail', sub: 'Mit dem Textmarker den anderen einkesseln', run: (...a) => import('./rtgames.js').then((m) => m.trail(...a)) },
  double: { name: 'Verdoppler', icon: 'double', sub: 'Gleiche Zahlen schieben, verdoppeln, Punkte sammeln', run: (...a) => import('./hsgames.js').then((m) => m.doublerGame(...a)) },
  blocks: { name: 'Klötzchenregen', icon: 'blocks', sub: 'Fallende Klötzchen zu vollen Reihen stapeln', run: (...a) => import('./hsgames.js').then((m) => m.blocksGame(...a)) },
  brick: { name: 'Blockknacker', icon: 'brick', sub: 'Mit dem Ball alle Kästchen wegknacken', run: (...a) => import('./hsgames.js').then((m) => m.breakerGame(...a)) },
  golf: { name: 'Kritzelgolf', icon: 'golfflag', sub: 'Bahn selbst malen, dann einlochen', run: (...a) => import('./p4b.js').then((m) => m.golf(...a)) },
  tanks: { name: 'Pixel Panzer', icon: 'tank', sub: 'Fahren, zielen, Kisten sammeln, Gelände geht kaputt', run: (...a) => import('./tanks.js').then((m) => m.tanks(...a)) },
  paint: { name: 'Malraten', icon: 'pen', sub: 'Einer malt, der andere rät', run: (...a) => import('./p4b.js').then((m) => m.paintGuess(...a)) },
  ships: { name: 'Schiffe versenken', icon: 'ship', sub: 'Flotte verstecken, Treffer landen', run: (...a) => import('./p4a.js').then((m) => m.ships(...a)) },
  pool: { name: 'Karo-Billard', icon: 'pool', sub: 'Kugeln einlochen, wer holt mehr Punkte?', run: (...a) => import('./p5.js').then((m) => m.pool(...a)) },
  inkpath: { name: 'Tintenbahn', icon: 'inkpath', sub: 'Linien malen, Tinte ins Glas – 100 % schaffen', run: (...a) => import('./tinte.js').then((m) => m.inkpath(...a)) },
  memo: { name: 'Pärchenjagd', icon: 'memo', sub: 'Karten aufdecken, Paare finden', run: (...a) => import('./p9.js').then((m) => m.pairs(...a)) },
  bin: { name: 'Korbwurf', icon: 'bin', sub: 'Papierkugel in den Papierkorb werfen', run: (...a) => import('./p9.js').then((m) => m.binToss(...a)) },
  pick: { name: 'Stiftezupfen', icon: 'pick', sub: 'Nur Stifte nehmen, auf denen keiner liegt', run: (...a) => import('./p9.js').then((m) => m.pickup(...a)) },
  kick: { name: 'Kritzelkick', icon: 'ball', sub: 'Fußball mit zwei Strichfiguren', run: (...a) => import('./p5.js').then((m) => m.kick(...a)) },
  race: { name: 'Papierrennen', icon: 'car', sub: 'Strecke malen, 3 Runden, Tastatur', kbd: true, run: (...a) => import('./p6a.js').then((m) => m.race(...a)) },
  sumo: { name: 'Kissenschlacht', icon: 'pillow', sub: 'Den anderen aus dem Ring hauen, Tastatur', kbd: true, run: (...a) => import('./p6a.js').then((m) => m.sumo(...a)) },
  archery: { name: 'Windbogen', icon: 'bow', sub: 'Bogenschießen mit Wind, abwechselnd', run: (...a) => import('./p6a.js').then((m) => m.archery(...a)) },
  space: { name: 'Sternenduell', icon: 'rocket', sub: 'Raumschiffe um einen Planeten', run: (...a) => import('./p6a.js').then((m) => m.space(...a)) },
  tower: { name: 'Burgwache', icon: 'castle', sub: 'Weg malen, Türme bauen, Gegner aufhalten', run: (...a) => import('./p6c.js').then((m) => m.tower(...a)) },
  dame: { name: 'Dame', icon: 'checkers', sub: 'Schräg ziehen, schlagen, Dame werden', run: (...a) => import('./p6b.js').then((m) => m.dame(...a)) },
  muehle: { name: 'Mühle', icon: 'mill', sub: 'Drei in einer Reihe, dann Stein wegnehmen', run: (...a) => import('./p6b.js').then((m) => m.muehle(...a)) },
  flipper: { name: 'Kritzelflipper', icon: 'pinball', sub: 'Flipper auf Papier, wer holt mehr Punkte?', run: (...a) => import('./p6c.js').then((m) => m.flipper(...a)) },
  bombs: { name: 'Bombenlabyrinth', icon: 'bomb', sub: 'Kisten sprengen, den anderen erwischen', run: (...a) => import('./p5.js').then((m) => m.bombs(...a)) },
  stack: { name: 'Hochstapler', icon: 'stack', sub: 'Blöcke stapeln, wer baut höher?', run: (...a) => import('./stack.js').then((m) => m.stackDuel(...a)) },
  chess: { name: 'Schach', icon: 'chess', sub: 'Mit allen Regeln, zu zweit', run: (...a) => import('./chess.js').then((m) => m.chessDuel(...a)) },
  wall: { name: 'Mauerlauf', icon: 'wall', sub: 'Schritt oder Mauer: wer kommt zuerst rüber?', run: (...a) => import('./wall.js').then((m) => m.wallGame(...a)) },
  tauziehen: { name: 'Tauziehen', icon: 'rope', sub: 'Tippen, ziehen, Volltreffer im Takt', run: (...a) => import('./duo1.js').then((m) => m.tauziehen(...a)) },
  armdruecken: { name: 'Armdrücken', icon: 'arm', sub: 'Im grünen Bereich tippen und drücken', run: (...a) => import('./duo1.js').then((m) => m.armdruecken(...a)) },
  dart: { name: 'Dart-Duell', icon: 'target', sub: 'Echte Scheibe, 5 Runden je 3 Pfeile', run: (...a) => import('./duo1.js').then((m) => m.dartduell(...a)) },
  curling: { name: 'Mini-Curling', icon: 'curling', sub: 'Steine ins Haus, wischen hilft', run: (...a) => import('./duo2.js').then((m) => m.curling(...a)) },
  kartoffel: { name: 'Heiße Kartoffel', icon: 'potato', sub: 'Fangen, werfen – bloß nicht halten, wenn sie platzt', run: (...a) => import('./duo2.js').then((m) => m.kartoffel(...a)) },
  maulwurf: { name: 'Maulwurf hauen', icon: 'mole', sub: 'Hauen, Gold holen, Bomben meiden', run: (...a) => import('./duo2.js').then((m) => m.maulwurf(...a)) },
  voelkerball: { name: 'Völkerball', icon: 'dodge', sub: 'Laufen, ausweichen, treffen – 3 Leben', run: (...a) => import('./duo3.js').then((m) => m.voelkerball(...a)) },
  ballon: { name: 'Ballon-Lanzen', icon: 'balloon', sub: 'Flattern, höher sein, Ballons zerstechen', run: (...a) => import('./duo3.js').then((m) => m.ballonLanzen(...a)) },
  lava: { name: 'Lava steigt', icon: 'lava', sub: 'Hüpfen, steuern, schneller als die Lava', run: (...a) => import('./duo3.js').then((m) => m.lavaSteigt(...a)) },
  tinteteam: { name: 'Tintenbahn im Team', icon: 'inkpath', sub: 'Zusammen: zwei Tinten, ein Glas', run: (...a) => import('./tinte.js').then((m) => m.inkTeam(...a)) },
  kueche: { name: 'Küchenchaos', icon: 'pot', sub: 'Zusammen: schneiden, kochen, servieren', run: (...a) => import('./koop.js').then((m) => m.kuechenchaos(...a)) },
  huerden: { name: 'Hürdenlauf', icon: 'hurdle', sub: 'Laufen tippen, rechtzeitig springen', run: (...a) => import('./duo4.js').then((m) => m.huerdenlauf(...a)) },
  farbe: { name: 'Farbe erobern', icon: 'paint', sub: 'Mit der Rolle das Feld einfärben', run: (...a) => import('./duo4.js').then((m) => m.farbeErobern(...a)) },
  kniffel: { name: 'Kniffel', icon: 'dice', sub: '5 Würfel, 3 Würfe, 13 Felder', run: (...a) => import('./duo4.js').then((m) => m.kniffel(...a)) },
  volley: { name: 'Mini-Volleyball', icon: 'volley', sub: 'Ball über das Netz, bis 7', run: (...a) => import('./duo5.js').then((m) => m.volleyball(...a)) },
  laser: { name: 'Laser-Arena', icon: 'laser', sub: 'Laser über drehende Spiegel', run: (...a) => import('./duo5.js').then((m) => m.laserArena(...a)) },
  schwerkraft: { name: 'Schwerkraft-Wechsel', icon: 'gravity', sub: 'Tippen dreht die Schwerkraft um', run: (...a) => import('./duo5.js').then((m) => m.schwerkraft(...a)) },
  wizard: { name: 'Wizard Wars', icon: 'wand', sub: 'Zeichen malen = Zauber wirken', run: (...a) => import('./duo6.js').then((m) => m.wizardWars(...a)) },
  knights: { name: 'Pixel Knights', icon: 'knight', sub: 'Geheim wählen: Schlag, Block, Ausweichen', run: (...a) => import('./duo6.js').then((m) => m.pixelKnights(...a)) },
  shadow: { name: 'Shadow Master', icon: 'lantern', sub: 'Verstecken in der dunklen Schule', run: (...a) => import('./duo6.js').then((m) => m.shadowMaster(...a)) },
  notenwurf: { name: 'Notenwürfel', icon: 'dice', sub: 'Zeugnis würfeln – wer hat den besseren Schnitt?', run: (...a) => import('./notenwurf.js').then((m) => m.notenwurf(...a)) },
  groesse: { name: 'Größen-Duell', icon: 'ruler', sub: 'Wer schätzt die Höhe von Eiffelturm & Co. besser?', run: (...a) => import('./groesse.js').then((m) => m.groesse(...a)) },
  wortjagd: { name: 'Wortjagd', icon: 'wordle', sub: 'Wort mit 5 Buchstaben in 5 Versuchen', run: (...a) => import('./wortjagd.js').then((m) => m.wortjagd(...a)) },
  hang: { name: 'Galgenmännchen', icon: 'gallows', sub: 'Wörter raten, auch eigene Vokabeln', run: (...a) => import('./p7a.js').then((m) => m.hangman(...a)) },
  parkour: { name: 'Kritzel-Parkour', icon: 'parkour', sub: 'Hindernis-Kurs auf Zeit', run: (...a) => import('./p7b.js').then((m) => m.parkour(...a)) },
  erasers: { name: 'Radierer-Rabatz', icon: 'eraser', sub: 'Teams auf der Papier-Insel, reihum zielen', run: (...a) => import('./p7c.js').then((m) => m.eraserWar(...a)) },
  kart: { name: 'Kritzel-Kart', icon: 'golfcart', sub: 'Golfwagen-Rennen, Hindernisse malen', run: (...a) => import('./p7d.js').then((m) => m.kart(...a)) },
  quiz: { name: 'Quiz', icon: 'cards', sub: 'Wer kann den Stoff? Fragen aus euren Lernkarten', run: (...a) => import('./quiz.js').then((m) => m.quizDuel(...a)) },
};
const MIX = ['ttt', 'wind', 'stack', 'four', 'pong', 'run', 'react', 'snake', 'plane', 'boxes', 'hockey', 'wall', 'trail', 'double', 'blocks', 'brick', 'golf', 'tanks', 'paint', 'ships', 'pool', 'kick', 'bombs', 'race', 'sumo', 'archery', 'space', 'tower', 'dame', 'muehle', 'flipper', 'hang', 'parkour', 'erasers', 'kart', 'inkpath', 'memo', 'bin', 'pick', 'arena'];

// Spieler kommen aus den festen Profilen (js/profiles.js)
const players = () => listProfiles();
const addStat = (key, A, B, res) => recordDuel(key, A, B, res);
const openHubFor = (p) => { const fx = openFx(`Skin-Hub: ${p.name}`, 'Skins und eigene Karten'); import('./hub.js').then((m) => m.openHub(fx, p, { skinEditor, windSkin: skinOf })); };

// ---------- eigene Skins (Windflug) ----------
const skins = () => store.get('gSkins', {});
const skinOf = (name) => skins()[name.toLowerCase()] || null;
function setSkin(name, url) {
  const all = skins();
  if (url) all[name.toLowerCase()] = url; else delete all[name.toLowerCase()];
  try { localStorage.setItem('gSkins', JSON.stringify(all)); return true; } catch (e) { toast('Kein Platz mehr für Skins. Lösch einen alten Skin.'); return false; }
}
const skinImgs = new Map();
function skinImage(name) {
  const url = skinOf(name);
  if (!url) return null;
  let im = skinImgs.get(url);
  if (!im) { im = new Image(); im.src = url; skinImgs.set(url, im); }
  return im;
}
const SKIN_MIN = 0.5;   // Zeichnung muss mindestens die Hälfte der Malfläche überspannen
// Skin malen. Ergebnis: true, wenn gespeichert oder gelöscht
export async function skinEditor(p) {
  const { paintSheet } = await import('./gpaint.js');
  const r = await paintSheet({ title: `Skin für ${p.name}`, color: p.color, old: skinOf(p.name), min: SKIN_MIN, saveLabel: 'Skin sichern', removeLabel: 'Standard-Flieger',
    text: 'Mal deine Spielfigur. Sie fliegt nach rechts. Die Zeichnung muss mindestens bis zur gestrichelten Linie reichen.' });
  if (r === 'remove') { setSkin(p.name, null); toast('Skin entfernt'); return true; }
  if (r && setSkin(p.name, r.url)) { toast('Skin gesichert'); return true; }
  return false;
}

// ---------- Übersicht ----------
export async function renderGames(ctx) {
  const again = () => renderGames(ctx);
  const tour = store.get('gTour', null);
  ctx.setHeader({
    back: { label: M('Bibliothek'), go: () => ctx.go({ view: 'library' }) },
    eyebrow: M('Pause'), title: M('Spiele'),
    meta: tour && !tour.done ? M`Turnier läuft · ${tour.matches.filter((m) => m.res).length} von ${tour.matches.length} Duellen` : M('Allein, zu zweit oder als Gruppe'),
    actions: [ctx.iconBtn('more', M('Mehr'), (e) => menu(e.currentTarget, [
      { label: M('Neues Profil'), icon: 'plus', onClick: async () => { if (await editProfile()) again(); } },
      tour ? { label: 'Turnier beenden', icon: 'trash', onClick: async () => { if (await confirmSheet('Turnier beenden?', 'Tabelle und Ergebnisse dieses Turniers werden gelöscht.', 'Beenden')) { store.set('gTour', null); again(); } } } : null,
      { label: 'Bestenliste leeren', icon: 'trash', onClick: async () => { if (await confirmSheet('Bestenliste leeren?', 'Alle Siege, Unentschieden, Niederlagen und Profil-Rekorde werden auf null gesetzt.', 'Leeren')) { clearStats(); store.set('gStats', {}); again(); } } },
      { label: gameLang === 'en' ? 'Sprache: Deutsch' : 'Language: English', icon: 'abc', onClick: () => switchLang(gameLang === 'en' ? 'de' : 'en') },
    ].filter(Boolean)))],
  });
  const view = $('view');
  view.textContent = '';

  // Online-Spielezentrale
  view.append(h('div.ghero.zhero', null,
    h('span.gheroic', null, icon('user')),
    h('div.gherotx', null, h('b', { text: 'Spielezentrale online' }), h('small', { text: 'Dein Profil, Freunde, Spielersuche und Rangliste. Freunde spielen am Handy oder PC mit.' })),
    h('button.btn.primary', { text: 'Öffnen', on: { click: () => ctx.go({ view: 'zentrale' }) } })));

  // Spielerprofile: feste Spieler, die man in jedem Spiel auswählt
  {
    const ps = players();
    view.append(h('h2.section', { text: 'Spieler' }));
    view.append(h('div.pfrow', null, ...ps.map((p) => {
      const t = totals(p.id);
      return h('button.pfcard', { style: { '--pc': p.color }, on: { click: async () => { const r = await profileSheet(p.id, { onHub: openHubFor }); if (r !== 'hub') again(); } } },
        avatar(p), h('b', { text: p.name }), h('small', { text: t.n ? `${t.w} ${t.w === 1 ? 'Sieg' : 'Siege'} · ${t.n} ${t.n === 1 ? 'Duell' : 'Duelle'}` : 'Noch keine Duelle' }));
    }), h('button.pfcard.add', { on: { click: async () => { if (await editProfile()) again(); } } }, h('span.pfav.plus', null, icon('plus')), h('b', { text: 'Neues Profil' }), h('small', { text: ps.length ? 'Noch jemand spielt mit' : 'Name, Farbe, Bild' }))));
    if (!ps.length) view.append(h('p.calm', { text: 'Leg für jeden, der mitspielt, ein Profil an. Vor jedem Spiel tippst du dann nur noch an, wer spielt.' }));
  }

  // Turnier
  view.append(h('h2.section', { text: 'Turnier', 'data-min': '2', 'data-max': '8' }));
  if (tour) view.append(tourPanel(tour, again));
  else view.append(h('div.ghero', null,
    h('span.gheroic', null, icon('trophy')),
    h('div.gherotx', null, h('b', { text: 'Turnier starten' }), h('small', { text: 'Jeder gegen jeden, mit Tabelle. Sieg 3 Punkte, Unentschieden 1 Punkt.' })),
    h('button.btn.primary', { text: 'Neues Turnier', on: { click: async () => { if (await newTournament()) again(); } } })));

  // Papierpanzer: großer eigener Bereich
  view.append(h('h2.section', { text: 'Grubenfest', 'data-min': '1', 'data-max': '6' }), h('div.ghero', null,
    h('span.gheroic', null, icon('dice')),
    h('div.gherotx', null, h('b', { text: 'Grubenfest' }), h('small', { text: M('Spieleabend mit 17 Spielen: Brettspiel, Königsweg, Casino, Turnier') })),
    h('button.btn.primary', { text: M('Öffnen'), on: { click: () => openGrubenfest() } })));
  view.append(h('h2.section', { text: 'Pixel Panzer', 'data-min': '1', 'data-max': '8' }), h('div.ghero.tkhero', null,
    h('span.gheroic', null, icon('tank')),
    h('div.gherotx', null, h('b', { text: 'Pixel-Panzer-Arena' }), h('small', { text: '12 Modi, 12 Karten mit Wetter, 36 Waffen, bis zu 8 Panzer. Liga mit Tabelle und Rangverlauf, Garage mit Upgrades. Neu: Kartenkrieg in Echtzeit mit 100 Karten.' })),
    h('button.btn.primary', { text: 'Öffnen', on: { click: () => openTankHub() } })));

  // Quiz allein
  view.append(h('h2.section', { text: 'Für eine Arbeit üben', 'data-min': '1', 'data-max': '1' }), h('div.ghero.qhero', null,
    h('span.gheroic', null, icon('cards')),
    h('div.gherotx', null, h('b', { text: 'Quiz allein' }), h('small', { text: 'Fragen aus deinen Lernkarten, mit Zeit und Punkten. Falsche Karten kommen beim Lernen gleich wieder dran.' })),
    h('button.btn.primary', { text: 'Quiz starten', on: { click: () => import('./quiz.js').then((m) => m.quizSolo()) } })));

  // Allein spielen
  const best = (k) => store.get(k, 0);
  const soloTile = (ic, name, sub, go, kbd) => h('button.ptile' + (kbd ? '.kbtile' : ''), { 'data-min': '1', 'data-max': '1', on: { click: go } }, h('span.ptileic', null, icon(ic)), kbdLock(kbd), h('b', { text: name }), h('small', { text: sub }));
  view.append(h('h2.section', { text: 'Allein spielen' }), h('div.ptiles.gtiles', null,
    soloTile('rook', 'Chessforge', M('Schach als Abenteuer: Kämpfe, Laden, Bosse'), () => openForge()),
    soloTile('wind', 'Windflug', best('gWindBest') ? `Dein Rekord: ${best('gWindBest')} Punkte` : 'So weit fliegen, wie du kannst', () => soloScore('wind')),
    soloTile('plane', 'Papierflieger', best(SOLO.plane.key) ? `Dein Rekord: ${String(best(SOLO.plane.key)).replace('.', ',')} m` : 'Wie weit fliegt dein Flieger? 5 Welten', () => soloScore('plane')),
    soloTile('run', 'Kritzelsprint', best('gRunBest') ? `Dein Rekord: ${best('gRunBest')} m` : 'Rennen und springen, so weit es geht', () => soloScore('run')),
    soloTile('stack', 'Hochstapler', best('gStackBest') ? `Dein Rekord: ${best('gStackBest')} Blöcke` : 'So hoch stapeln, wie du kannst', () => soloStack()),
    soloTile('ttt', 'Tic-Tac-Toe', 'Gegen den Computer', () => vsCpu('ttt')),
    soloTile('sword', 'Strichkampf', 'Dein Kämpfer gegen den Computer', () => vsCpu('arena')),
    soloTile('chess', 'Schach', 'Gegen den Computer: Leicht, Mittel, Schwer', () => soloChess()),
    soloTile('wall', 'Mauerlauf', 'Gegen den Computer', () => vsCpu('wall')),
    soloTile('bolt', 'Reaktionstest', best('gReactBest') ? `Dein Rekord: Ø ${best('gReactBest')} ms` : 'Wie schnell bist du?', () => soloScore('react')),
    soloTile('four', 'Vier in einer Reihe', 'Gegen den Computer', () => vsCpu('four')),
    soloTile('boxes', 'Kästchen erobern', 'Gegen den Computer', () => vsCpu('boxes')),
    soloTile('paddle', 'Tischtennis', 'Gegen den Computer', () => vsCpu('pong')),
    soloTile('hockey', 'Lufthockey', 'Gegen den Computer', () => vsCpu('hockey')),
    soloTile('snake', 'Schlangenduell', best('gSnakeBest') ? `Dein Rekord: ${best('gSnakeBest')} Äpfel` : 'So viele Äpfel wie möglich', () => soloScore('snake')),
    soloTile('trail', 'Leuchtspur', 'Gegen den Computer', () => vsCpu('trail')),
    soloTile('double', 'Verdoppler', best('gDoubleBest') ? `Dein Rekord: ${best('gDoubleBest')} Punkte` : 'Zahlen verdoppeln, Punkte sammeln', () => soloScore('double')),
    soloTile('blocks', 'Klötzchenregen', best('gBlocksBest') ? `Dein Rekord: ${best('gBlocksBest')} Punkte` : 'Volle Reihen bauen', () => soloScore('blocks')),
    soloTile('brick', 'Blockknacker', best('gBrickBest') ? `Dein Rekord: ${best('gBrickBest')} Punkte` : 'Alle Kästchen wegknacken', () => soloScore('brick')),
    soloTile('golfflag', 'Kritzelgolf', best('gGolfBest') ? `Dein Rekord: ${best('gGolfBest')} Schläge` : '3 Löcher, so wenig Schläge wie möglich', () => soloScore('golf')),
    soloTile('tank', 'Pixel Panzer', 'Modi, Karten, Liga, Garage', () => openTankHub()),
    soloTile('pen', 'Malraten', best('gGuessBest') ? `Dein Rekord: ${best('gGuessBest')} Punkte` : 'Gespeicherte Bilder erraten', () => soloScore('paint')),
    soloTile('ship', 'Schiffe versenken', 'Gegen den Computer', () => vsCpu('ships')),
    soloTile('pool', 'Karo-Billard', best('gPoolBest') ? `Dein Rekord: ${best('gPoolBest')} Stöße` : 'Tisch mit wenig Stößen abräumen', () => soloScore('pool')),
    soloTile('ball', 'Kritzelkick', 'Gegen den Computer', () => vsCpu('kick')),
    soloTile('bomb', 'Bombenlabyrinth', 'Gegen den Computer', () => vsCpu('bombs')),
    soloTile('car', 'Papierrennen', best('gRaceBest') ? `Dein Rekord: ${String(best('gRaceBest')).replace('.', ',')} s` : '3 Runden so schnell wie möglich', () => soloScore('race'), true),
    soloTile('pillow', 'Kissenschlacht', 'Gegen den Computer', () => vsCpu('sumo'), true),
    soloTile('bow', 'Windbogen', best('gArchBest') ? `Dein Rekord: ${best('gArchBest')} Punkte` : '8 Pfeile, so viele Punkte wie möglich', () => soloScore('archery')),
    soloTile('rocket', 'Sternenduell', 'Gegen den Computer', () => vsCpu('space')),
    soloTile('castle', 'Burgwache', best('gTowerBest') ? `Dein Rekord: ${best('gTowerBest')} Punkte` : '12 Wellen, halte deine Burg', () => soloScore('tower')),
    soloTile('checkers', 'Dame', 'Gegen den Computer', () => vsCpu('dame')),
    soloTile('mill', 'Mühle', 'Gegen den Computer', () => vsCpu('muehle')),
    soloTile('pinball', 'Kritzelflipper', best('gFlipBest') ? `Dein Rekord: ${best('gFlipBest')} Punkte` : '3 Kugeln, so viele Punkte wie möglich', () => soloScore('flipper')),
    soloTile('dice', 'Notenwürfel', best('gNoteBest') ? `Dein Rekord: Schnitt ${((600 - best('gNoteBest') * 5) / 100).toFixed(2).replace('.', ',')}` : 'Würfel dir ein Zeugnis – 3 Joker', () => soloScore('notenwurf')),
    soloTile('cookie', 'Krümelreich', 'Keks-Clicker: Omas, Öfen, Raketen – bau dein Keks-Imperium', () => { const fx = openFx('Krümelreich', 'Speichert automatisch · backt auch, wenn du weg bist'); import('./keks.js').then((m) => m.keksGame(fx)); }),
    soloTile('ruler', 'Größen-Show', 'Von der Katze bis zur Sonne: rein- und rauszoomen', () => { const fx = openFx('Größen-Show', 'Zoomen mit Regler, Mausrad oder zwei Fingern'); import('./groesse.js').then((m) => m.groesseShow(fx)); }),
    soloTile('ruler', 'Größer oder kleiner?', best('gHLBest') ? `Dein Rekord: ${best('gHLBest')} am Stück` : 'Eiffelturm, Erde, Sternenkreuzer: was ist größer?', () => soloScore('groesse')),
    soloTile('ruler', 'Höhen schätzen', best('gEstBest') ? `Dein Rekord: ${best('gEstBest')} Punkte` : '8 Bauwerke und Berge in Metern schätzen', () => soloScore('gschaetz')),
    soloTile('ore', 'Erzbomber', best('gErzBest') ? M`Schon verdient: ${best('gErzBest').toLocaleString(gameLang === 'en' ? 'en-US' : 'de-DE')} Münzen` : M('Voxel-Insel sprengen, Erze sammeln, Shop & Minen'), async () => { const p = await me(M('Erzbomber')); if (!p) return; if (isJoel(p.name)) { openJoel(); return; } const fx = openFx(M('Erzbomber'), M`${p.name} · Bomben werfen · Erze sammeln`); const m = await import('./erzbomber.js'); await frageGeraet(); const r = await m.erzbomber(fx, p); if (r && r.score) recordScore('erzbomber', p, r.score); }),
    soloTile('wordle', 'Wortjagd', best('gWortBest') ? `Dein Rekord: ${best('gWortBest')} Wörter am Stück` : '5 Buchstaben, 5 Versuche', () => soloScore('wortjagd')),
    soloTile('gallows', 'Galgenmännchen', best('gHangBest') ? `Dein Rekord: ${best('gHangBest')} Wörter am Stück` : 'Wörter raten, auch eigene Vokabeln', () => soloScore('hang')),
    soloTile('parkour', 'Kritzel-Parkour', best('gParkBest') ? `Dein Rekord: ${String(best('gParkBest')).replace('.', ',')} s` : 'Hindernis-Kurs so schnell wie möglich', () => soloScore('parkour')),
    soloTile('eraser', 'Radierer-Rabatz', 'Dein Team gegen den Computer', () => vsCpu('erasers')),
    soloTile('golfcart', 'Kritzel-Kart', 'Golfwagen-Rennen gegen den Computer', () => vsCpu('kart')),
    soloTile('inkpath', 'Tintenbahn', best('gInk2Best') ? `Dein Rekord: ${best('gInk2Best')} Punkte` : 'Endlos viele Bahnen, Tinte ins Glas', () => soloScore('inkpath')),
    soloTile('memo', 'Pärchenjagd', best('gPairBest') ? `Dein Rekord: ${best('gPairBest')} Züge` : 'Alle Paare mit wenig Zügen', () => soloScore('memo')),
    soloTile('memo', 'Pärchenjagd', 'Gegen den Computer', () => vsCpu('memo')),
    soloTile('bin', 'Korbwurf', best('gBinBest') ? `Dein Rekord: ${best('gBinBest')} Punkte` : '10 Würfe, so viele Punkte wie möglich', () => soloScore('bin')),
    soloTile('pick', 'Stiftezupfen', best('gPickBest') ? `Dein Rekord: ${best('gPickBest')} Punkte` : 'Stifte sammeln, 3 Wackler erlaubt', () => soloScore('pick')),
    soloTile('pick', 'Stiftezupfen', 'Gegen den Computer', () => vsCpu('pick'))));

  // Partyspiele reihum
  view.append(h('h2.section', { text: 'Zu dritt', 'data-min': '1', 'data-max': '3' }), h('div.ptiles.gtiles', null,
    h('button.ptile', { 'data-min': '1', 'data-max': '3', on: { click: () => import('./chess3.js').then((m) => m.chess3Start(openFx, pickPlayers)) } }, h('span.ptileic', null, icon('chess')), h('b', { text: 'Schach zu dritt' }), h('small', { text: 'Sechseck-Brett, drei Seiten wie ein Dreieck · 1–3 Spieler, Rest Computer' }))));
  view.append(h('h2.section', { text: 'Partyspiele (reihum, 2 bis 8)' }), h('div.ptiles.gtiles', null,
    ...[['stirn', 'party', 'Stirnraten', 'Wer bin ich? iPad an die Stirn', 2], ['verbot', 'mute', 'Wort-Verbot', 'Erklären ohne verbotene Wörter', 3], ['wuerfel', 'dice', 'Kritzel-Würfel', 'Malen, erklären oder vormachen', 3], ['post', 'pen', 'Kritzel-Stille-Post', 'Malen und raten im Kreis', 3]].map(([k, ic, name, sub, min]) =>
      h('button.ptile', { 'data-min': String(min), 'data-max': '8', on: { click: () => { presetParty(); import('./p8.js').then((m) => m.party(k, openFx, players())); } } }, h('span.ptileic', null, icon(ic)), h('b', { text: name }), h('small', { text: sub })))));

  // Duelle
  view.append(h('h2.section', { text: 'Duell zu zweit' }), h('div.ptiles.gtiles', null,
    ...Object.entries(GAMES).map(([k, g]) => h('button.ptile', { 'data-min': '2', 'data-max': '2', on: { click: () => freeDuel(k, again) } },
      h('span.ptileic', null, icon(g.icon)), kbdLock(g.kbd), h('b', { text: g.name }), h('small', { text: g.sub })))));

  // Zu dritt und mehr: jedes Duell-Spiel als Turnier (nur sichtbar, wenn oben „Wer spielt?“ 3 bis 8 sagt)
  view.append(h('h2.section', { text: 'Als Turnier (jeder gegen jeden)' }), h('div.ptiles.gtiles', null,
    ...Object.entries(GAMES).map(([k, g]) => h('button.ptile', { 'data-min': '3', 'data-max': '8', 'data-onlywho': '1', on: { click: async () => { if (await tourFor(k)) again(); } } },
      h('span.ptileic', null, icon(g.icon)), kbdLock(g.kbd), h('b', { text: g.name }), h('small', { text: 'Reihum zu zweit, mit Tabelle' })))));

  // Skin-Hub: pro Spieler Skins und eigene Karten
  {
    const hp = players();
    view.append(h('h2.section', { text: 'Skin-Hub' }));
    if (!hp.length) view.append(h('p.calm', { text: 'Leg oben erst Profile an. Dann bekommt jeder hier eigene Skins, Strecken und Bahnen.' }));
    else view.append(h('div.ptiles.gtiles.hubtiles', null, ...hp.map((p) => h('button.ptile.hubtile', { style: { '--pc': p.color }, on: { click: () => openHubFor(p) } },
      avatar(p, 'hubav'), h('b', { text: p.name }), h('small', { text: 'Skins, Strecken, Bahnen' })))));
  }

  // Bestenliste aller Profile
  const ps = players();
  if (ps.length) {
    view.append(h('h2.section', { text: 'Bestenliste' }));
    const rows = ps.map((p) => ({ p, s: totals(p.id) })).sort((a, b) => b.s.w - a.s.w || b.s.d - a.s.d || a.s.l - b.s.l);
    view.append(h('div.glist', null, ...rows.map(({ p, s }, i) => h('div.grow', null,
      h('span.grank', { text: String(i + 1) }), avatar(p, 'small'), h('b.gname', { text: p.name }),
      h('span.gnums', null, num(s.w, 'Siege'), num(s.d, 'Unent.'), num(s.l, 'Nied.')),
      h('button.gskinbtn', { title: 'Skin für Windflug malen', 'aria-label': `Skin für ${p.name} malen`, on: { click: async () => { if (await skinEditor(p)) again(); } } },
        skinOf(p.name) ? h('img', { src: skinOf(p.name), alt: '' }) : icon('pen'), h('span', { text: 'Skin' }))))));
  }
  enhanceGames(view, ctx.launch);
  ctx.launch = null;
}
const dot = (p) => h('span.gdot', { style: { background: p.color } });
const num = (n, l) => h('span.gnum', null, h('b', { text: String(n) }), h('small', { text: l }));

// ---------- Turnier: Profile und Spiel wählen ----------
function playerSheet(title, { okLabel = 'Turnier starten', game: game0 = 'ttt' } = {}) {
  const guests = presetWho('tour', 8);
  return sheet(title, (body, close) => {
    let game = game0, power = store.get('gPower', true);
    const ok = h('button.btn.primary', { text: okLabel, on: { click: () => {
      if (grid.count() < 2) { toast('Mindestens 2 Spieler antippen.'); return; }
      grid.remember();
      store.set('gPower', power);
      close({ players: grid.result(), game, power });
    } } });
    const lab = h('p.glabel');
    const grid = pickerGrid({ min: 2, max: 8, key: 'tour', guests, onChange: (n) => { lab.textContent = `Wer spielt mit? ${n} von 2 bis 8 gewählt`; ok.disabled = n < 2; } });
    const seg = h('div.gseg.gseg6');
      const opts = [['ttt', 'Tic-Tac-Toe'], ['wind', 'Windflug'], ['plane', 'Flieger'], ['arena', 'Strichkampf'], ['stack', 'Hochstapler'], ['run', 'Kritzelsprint'], ['react', 'Reaktion'], ['four', 'Vier in Reihe'], ['boxes', 'Kästchen'], ['pong', 'Tischtennis'], ['hockey', 'Lufthockey'], ['snake', 'Schlangen'], ['trail', 'Leuchtspur'], ['double', 'Verdoppler'], ['blocks', 'Klötzchen'], ['brick', 'Blockknacker'], ['golf', 'Kritzelgolf'], ['tanks', 'Panzer'], ['paint', 'Malraten'], ['ships', 'Schiffe'], ['pool', 'Billard'], ['kick', 'Kritzelkick'], ['bombs', 'Bomben'], ['race', 'Rennen'], ['sumo', 'Kissenschlacht'], ['archery', 'Windbogen'], ['space', 'Sternenduell'], ['tower', 'Burgwache'], ['dame', 'Dame'], ['muehle', 'Mühle'], ['flipper', 'Flipper'], ['wortjagd', 'Wortjagd'], ['tauziehen', 'Tauziehen'], ['armdruecken', 'Armdrücken'], ['dart', 'Dart-Duell'], ['curling', 'Mini-Curling'], ['kartoffel', 'Heiße Kartoffel'], ['maulwurf', 'Maulwurf hauen'], ['voelkerball', 'Völkerball'], ['ballon', 'Ballon-Lanzen'], ['lava', 'Lava steigt'], ['huerden', 'Hürdenlauf'], ['farbe', 'Farbe erobern'], ['kniffel', 'Kniffel'], ['volley', 'Mini-Volleyball'], ['laser', 'Laser-Arena'], ['schwerkraft', 'Schwerkraft-Wechsel'], ['wizard', 'Wizard Wars'], ['knights', 'Pixel Knights'], ['shadow', 'Shadow Master'], ['hang', 'Galgenmännchen'], ['parkour', 'Parkour'], ['erasers', 'Radierer'], ['kart', 'Kritzel-Kart'], ['inkpath', 'Tintenbahn'], ['memo', 'Pärchenjagd'], ['bin', 'Korbwurf'], ['pick', 'Stiftezupfen'], ['chess', 'Schach'], ['wall', 'Mauerlauf'], ['quiz', 'Quiz'], ['mix', 'Gemischt']];
    const drawSeg = () => seg.replaceChildren(...opts.map(([k, l]) => h('button' + (k === game ? '.on' : ''), { text: l, on: { click: () => { game = k; drawSeg(); } } })));
    drawSeg();
    const pw = h('label.gswitch', null, h('span', null, h('b', { text: 'Power-ups beim Papierflieger' }), h('small', { text: 'Vor jedem Wurf eins aus drei wählen, dazu Kugeln in der Luft' })),
      h('input', { type: 'checkbox', checked: power, on: { change: (e) => { power = e.target.checked; } } }));
    body.append(lab, grid.el, h('p.glabel', { text: 'Welches Spiel?' }), seg, pw,
      h('div.dlgactions', null, h('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }), ok));
  }, { wide: true });
}

async function newTournament(game) {
  const r = await playerSheet(game ? `Turnier: ${GAMES[game].name}` : 'Neues Turnier', game ? { game } : {});
  if (!r) return false;
  const n = r.players.length;
  const pairs = roundRobin(n);
  store.set('gTour', {
    game: r.game, power: r.power !== false, players: r.players, done: false, started: Date.now(),
    matches: pairs.map(([a, b], i) => ({ a, b, game: r.game === 'mix' ? MIX[i % MIX.length] : r.game, res: null })),
  });
  return true;
}
// Turnier mit einem bestimmten Spiel (aus „Als Turnier“). Ein laufendes Turnier wird nur nach Nachfrage ersetzt.
async function tourFor(k) {
  const t = store.get('gTour', null);
  if (t && !t.done && !(await confirmSheet('Laufendes Turnier ersetzen?', 'Es läuft schon ein Turnier. Wenn du ein neues startest, werden Tabelle und Ergebnisse gelöscht.', 'Neues Turnier'))) return false;
  return newTournament(k);
}
// „Wer spielt?“ von der Spiele-Seite in die Auswahl übernehmen: Profile vorwählen, Gäste zurückgeben
function presetWho(key, max) {
  const w = whoPlays();
  if (!w.n) return 0;
  store.set('gPick_' + key, w.ids.slice(0, max));
  return Math.max(0, Math.min(w.guests, max - w.ids.length));
}
function presetParty() {
  const w = whoPlays();
  if (!w.ids.length) return;
  const names = w.ids.map((id) => listProfiles().find((p) => p.id === id)?.name).filter(Boolean);
  store.set('gPartySet', { ...store.get('gPartySet', {}), names });
}
// Jeder gegen jeden (Kreis-Verfahren), damit niemand zweimal direkt hintereinander spielt
function roundRobin(n) {
  const ids = Array.from({ length: n }, (_, i) => i);
  if (n % 2) ids.push(-1);
  const m = ids.length, out = [];
  for (let r = 0; r < m - 1; r++) {
    for (let i = 0; i < m / 2; i++) {
      const a = ids[i], b = ids[m - 1 - i];
      if (a >= 0 && b >= 0) out.push(r % 2 ? [b, a] : [a, b]);
    }
    ids.splice(1, 0, ids.pop());
  }
  return out;
}
function table(t) {
  const rows = t.players.map((p, i) => ({ i, p, sp: 0, w: 0, d: 0, l: 0, pts: 0 }));
  for (const m of t.matches) {
    if (!m.res) continue;
    const A = rows[m.a], B = rows[m.b];
    A.sp++; B.sp++;
    if (m.res.w == null) { A.d++; B.d++; A.pts++; B.pts++; }
    else { const W = m.res.w ? B : A, L = m.res.w ? A : B; W.w++; W.pts += 3; L.l++; }
  }
  return rows.sort((a, b) => b.pts - a.pts || b.w - a.w || a.l - b.l || a.i - b.i);
}

function tourPanel(t, again) {
  const rows = table(t);
  const next = t.matches.find((m) => !m.res);
  const played = t.matches.filter((m) => m.res).length;
  const box = h('div.gtour');
  if (next) {
    const A = t.players[next.a], B = t.players[next.b], g = GAMES[next.game];
    box.append(h('div.gnext', null,
      h('div.gnexthead', null, h('small', { text: `Duell ${played + 1} von ${t.matches.length}` }), h('span.gtag', null, icon(g.icon), g.name)),
      h('div.gnextvs', null, h('span.gpl', null, dot(A), h('b', { text: A.name })), h('span.gvs', { text: 'gegen' }), h('span.gpl', null, dot(B), h('b', { text: B.name }))),
      h('button.btn.primary.gstart', { on: { click: async () => {
        const res = await runDuel(next.game, A, B, { tour: true, power: t.power !== false });
        if (!res) return;
        const t2 = store.get('gTour', null);
        if (!t2) return;
        const m2 = t2.matches.find((m) => !m.res && m.a === next.a && m.b === next.b);
        if (m2) m2.res = res;
        if (t2.matches.every((m) => m.res)) t2.done = true;
        store.set('gTour', t2);
        again();
      } } }, icon('play'), 'Duell starten')));
  } else {
    const top = rows[0], shared = rows.filter((r) => r.pts === top.pts && r.w === top.w && r.l === top.l);
    box.append(h('div.gchamp', null,
      h('span.gchampic', { style: { color: top.p.color } }, icon('trophy')),
      h('b', { text: shared.length > 1 ? `Geteilter Sieg: ${shared.map((r) => r.p.name).join(' und ')}` : `${top.p.name} gewinnt das Turnier!` }),
      h('small', { text: `${top.pts} Punkte aus ${top.sp} Duellen` }),
      h('div.gchampbtns', null,
        h('button.btn', { text: 'Turnier schließen', on: { click: () => { store.set('gTour', null); again(); } } }),
        h('button.btn.primary', { text: 'Neues Turnier', on: { click: async () => { if (await newTournament()) again(); } } }))));
  }
  // Tabelle
  box.append(h('div.gtable', null,
    h('div.gtr.gth', null, h('span', { text: '#' }), h('span.gtn', { text: 'Name' }), h('span', { text: 'Sp' }), h('span', { text: 'S' }), h('span', { text: 'U' }), h('span', { text: 'N' }), h('span.gtp', { text: 'Pkt' })),
    ...rows.map((r, k) => h('div.gtr' + (k === 0 && played ? '.lead' : ''), null,
      h('span', { text: String(k + 1) }), h('span.gtn', null, dot(r.p), h('b', { text: r.p.name })),
      h('span', { text: String(r.sp) }), h('span', { text: String(r.w) }), h('span', { text: String(r.d) }), h('span', { text: String(r.l) }), h('span.gtp', { text: String(r.pts) })))));
  // Duelle
  box.append(h('details.gmatches', null, h('summary', { text: `Alle Duelle (${played} von ${t.matches.length} gespielt)` }),
    h('div', null, ...t.matches.map((m) => {
      const A = t.players[m.a], B = t.players[m.b];
      const res = m.res ? (m.res.w == null ? 'Unentschieden' : `${(m.res.w ? B : A).name} gewinnt`) : 'offen';
      return h('div.gmatch' + (m.res ? '.done' : ''), null, icon(GAMES[m.game].icon), h('span.gmn', { text: `${A.name} gegen ${B.name}` }), h('small', { text: m.res && m.res.detail ? `${res} · ${m.res.detail}` : res }));
    }))));
  return box;
}

// ---------- freies Duell ----------
async function freeDuel(key, after) {
  const guests = presetWho('duel', 2);
  const pick = await pickPlayers({ title: M`${GAMES[key].name}: Wer spielt?`, min: 2, max: 2, key: 'duel', guests });
  if (!pick || pick.length !== 2) return;
  await runDuel(key, pick[0], pick[1], { tour: false });
  after();
}

// Tastatur-Schloss: Spiele mit kbd zeigen ein Schloss, bis einmal eine Taste gedrückt wurde.
const kbdSeen = () => { try { return sessionStorage.getItem('gKbd') === '1'; } catch (e) { return !!window.__gKbd; } };
function noteKbd(e) { if (!e.key || e.key === 'Unidentified' || kbdSeen()) return; window.__gKbd = true; try { sessionStorage.setItem('gKbd', '1'); } catch (er) { /* egal */ } document.querySelectorAll('.kbbadge').forEach((b) => b.remove()); }
document.addEventListener('keydown', noteKbd);
function kbdLock(kbd) { return kbd && !kbdSeen() ? h('span.kbbadge', { title: 'Braucht eine Tastatur' }, icon('lock')) : null; }

// ---------- Allein spielen ----------
// Wer spielt allein? Bei nur einem Profil direkt los, sonst kurz antippen.
async function me(title) {
  const ps = players();
  if (ps.length === 1) return { id: ps[0].id, name: ps[0].name, color: ps[0].color, av: ps[0].av || '' };
  const w = whoPlays(), only = w.n === 1 && w.ids.length === 1 && ps.find((p) => p.id === w.ids[0]);
  if (only) return { id: only.id, name: only.name, color: only.color, av: only.av || '' };
  const r = await pickPlayers({ title: M`${title}: Wer spielt?`, min: 1, max: 1, key: 'solo' });
  return r && r[0];
}
const CPU0 = { name: 'Computer', color: '#8a8f98' };
// Rekord-Spiele: Windflug und Papierflieger allein
const SOLO = {
  wind: { title: 'Windflug', key: 'gWindBest', run: (fx, p) => windflug(fx, p, null), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  react: { title: 'Reaktionstest', key: 'gReactBest', low: true, run: (fx, p) => import('./pgames.js').then((m) => m.reaction(fx, p, null)), fmt: (x) => `Ø ${x} ms` },
  run: { title: 'Kritzelsprint', key: 'gRunBest', run: (fx, p) => import('./runner.js').then((m) => m.runSolo(fx, p)), fmt: (x) => `${x} m` },
  snake: { title: 'Schlangenduell', key: 'gSnakeBest', run: (fx, p) => import('./rtgames.js').then((m) => m.snakeSolo(fx, p)), fmt: (x) => `${x} ${x === 1 ? 'Apfel' : 'Äpfel'}` },
  double: { title: 'Verdoppler', key: 'gDoubleBest', run: (fx, p) => import('./hsgames.js').then((m) => m.doublerGame(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  blocks: { title: 'Klötzchenregen', key: 'gBlocksBest', run: (fx, p) => import('./hsgames.js').then((m) => m.blocksGame(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  brick: { title: 'Blockknacker', key: 'gBrickBest', run: (fx, p) => import('./hsgames.js').then((m) => m.breakerGame(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  golf: { title: 'Kritzelgolf', key: 'gGolfBest', low: true, run: (fx, p) => import('./p4b.js').then((m) => m.golf(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Schlag' : 'Schläge'}` },
  paint: { title: 'Malraten', key: 'gGuessBest', run: (fx, p) => import('./p4b.js').then((m) => m.paintGuess(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  pool: { title: 'Karo-Billard', key: 'gPoolBest', low: true, run: (fx, p) => import('./p5.js').then((m) => m.pool(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Stoß' : 'Stöße'}` },
  race: { title: 'Papierrennen', key: 'gRaceBest', low: true, run: (fx, p) => import('./p6a.js').then((m) => m.race(fx, p, null)), fmt: (x) => `${String(x).replace('.', ',')} s` },
  archery: { title: 'Windbogen', key: 'gArchBest', run: (fx, p) => import('./p6a.js').then((m) => m.archery(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  tower: { title: 'Burgwache', key: 'gTowerBest', run: (fx, p) => import('./p6c.js').then((m) => m.tower(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  flipper: { title: 'Kritzelflipper', key: 'gFlipBest', run: (fx, p) => import('./p6c.js').then((m) => m.flipper(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  notenwurf: { title: 'Notenwürfel', key: 'gNoteBest', run: (fx, p) => import('./notenwurf.js').then((m) => m.notenwurf(fx, p, null)), fmt: (x) => `Schnitt ${((600 - x * 5) / 100).toFixed(2).replace('.', ',')}` },
  groesse: { title: 'Größer oder kleiner?', key: 'gHLBest', run: (fx) => import('./groesse.js').then((m) => m.groesseHL(fx)), fmt: (x) => `${x} am Stück` },
  gschaetz: { title: 'Höhen schätzen', key: 'gEstBest', run: (fx) => import('./groesse.js').then((m) => m.groesseEst(fx)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  wortjagd: { title: 'Wortjagd', key: 'gWortBest', run: (fx, p) => import('./wortjagd.js').then((m) => m.wortjagd(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Wort' : 'Wörter'} am Stück` },
  hang: { title: 'Galgenmännchen', key: 'gHangBest', run: (fx, p) => import('./p7a.js').then((m) => m.hangman(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Wort' : 'Wörter'}` },
  parkour: { title: 'Kritzel-Parkour', key: 'gParkBest', low: true, run: (fx, p) => import('./p7b.js').then((m) => m.parkour(fx, p, null)), fmt: (x) => `${String(x).replace('.', ',')} s` },
  inkpath: { title: 'Tintenbahn', key: 'gInk2Best', run: (fx, p) => import('./tinte.js').then((m) => m.inkpath(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  memo: { title: 'Pärchenjagd', key: 'gPairBest', low: true, run: (fx, p) => import('./p9.js').then((m) => m.pairs(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Zug' : 'Züge'}` },
  bin: { title: 'Korbwurf', key: 'gBinBest', run: (fx, p) => import('./p9.js').then((m) => m.binToss(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  pick: { title: 'Stiftezupfen', key: 'gPickBest', run: (fx, p) => import('./p9.js').then((m) => m.pickup(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
  plane: { title: 'Papierflieger', get key() { const w = store.get('gPlaneWorld', 'desk'); return w === 'free' ? 'gPlaneBest' : 'gPlaneBest_' + w; }, run: (fx, p) => planeDuel(fx, p, null), fmt: (x) => x.toFixed(1).replace('.', ',') + ' m' },
};
async function soloScore(k, p0) {
  const g = SOLO[k], p = p0 || await me(g.title);
  if (!p) return;
  const fx = openFx(g.title, `${p.name} · allein`);
  for (;;) {
    fx.stage.replaceChildren();
    const r = await g.run(fx, p);
    if (!r || fx.signal.aborted) return;
    const old = store.get(g.key, 0), rec = g.low ? r.score > 0 && (!old || r.score < old) : r.score > old;
    if (rec) store.set(g.key, r.score);
    const mine = recordScore(k, p, r.score, g.low);   // Rekord pro Profil
    const pre = !p.guest && mine ? (mine.rec && mine.old != null && !rec ? `Neuer Rekord für ${p.name}! ` : !mine.rec && mine.old != null ? `Bester von ${p.name}: ${g.fmt(mine.old)}. ` : '') : '';
    const again = await new Promise((res) => {
      fx.stage.querySelectorAll('.gres').forEach((el) => el.remove());
      fx.stage.append(h('div.gres', null, h('div.grescard', null,
        h('span.gresic', { style: { color: rec ? '#e0a106' : p.color } }, icon(rec ? 'trophy' : (GAMES[k] ? GAMES[k].icon : k))),
        h('b', { text: g.fmt(r.score) }),
        h('small', { text: pre + (rec ? (old ? `Neuer Rekord! Vorher ${g.fmt(old)}.` : 'Dein erster Rekord.') : old ? `Rekord von allen: ${g.fmt(old)}` : 'Noch kein Rekord. Versuch es nochmal!') }),
        h('div.gresbtns', null, h('button.btn', { text: 'Fertig', on: { click: () => res(false) } }), h('button.btn.primary', { text: 'Nochmal', on: { click: () => res(true) } })))));
    });
    if (!again) { fx.close(); return; }
  }
}
// Gegen den Computer (Tic-Tac-Toe, Strichkampf, Mauerlauf)
// Chessforge: eigenständiges 3D-Spiel (Ordner chessforge/, eigener Spielstand). Technik: docs/chessforge.md
export function openForge() {
  const fx = openFx('Chessforge', M('Speichert automatisch'));
  const f = h('iframe', { src: 'chessforge/index.html', title: 'Chessforge', allow: 'autoplay; fullscreen', style: 'flex:1;width:100%;height:100%;min-width:0;border:0;display:block;background:#0b0d10' });
  f.addEventListener('load', () => f.focus());
  fx.stage.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)'; fx.stage.style.background = '#0b0d10';
  fx.stage.append(f);
}
function openTankHub() { import('./tankhub.js').then((m) => m.tankHub(openFx, players(), { name: 'Du', color: '#4f7cff' })); }
export function openTankHubWith(auto) { return import('./tankhub.js').then((m) => m.tankHub(openFx, players(), { name: 'Du', color: '#4f7cff' }, auto)); }
async function vsCpu(k, p0, cpu0) {
  const g = GAMES[k], p = p0 || await me(g.name), CPU = cpu0 || CPU0;
  if (!p) return;
  const fx = openFx(g.name, `${p.name} gegen ${cpu0 ? cpu0.name : 'den Computer'}`);
  if (k === 'arena') {   // Computer bekommt jedes Mal eine zufällige fertige Waffe, man kann sie in der Vorbereitung ändern
    const { PRESET_IDS } = await import('./weapons.js');
    try { const all = JSON.parse(localStorage.getItem('gFighters') || '{}'); const c = all.computer || {}; c.weap = { preset: PRESET_IDS[(Math.random() * PRESET_IDS.length) | 0] }; all.computer = c; localStorage.setItem('gFighters', JSON.stringify(all)); } catch (e) { /* egal */ }
  }
  const aborted = new Promise((r) => { fx.onClose = () => r(null); });
  for (;;) {
    fx.stage.replaceChildren();
    const res = await Promise.race([g.run(fx, p, CPU, { cpu: 1 }), aborted]);
    if (!res || fx.signal.aborted) return;
    recordCpu(k, p, res, false);
    const next = await Promise.race([resultCard(fx, res, p, CPU, false), aborted]);
    if (next !== 'again') { fx.close(); return; }
  }
}
async function soloStack(p0) {
  const p = p0 || await me('Hochstapler');
  if (!p) return;
  const fx = openFx('Hochstapler', `${p.name} · so hoch wie möglich`);
  const m = await import('./stack.js');
  await m.stackSolo(fx, p, (score) => recordScore('stack', p, score));
}
async function soloChess(p0) {
  const p = p0 || await me('Schach');
  if (!p) return;
  const lv = await sheet('Schach gegen Computer', (body, close) => {
    let level = store.get('gChessLv', 2), color = 'w';
    const seg = h('div.gseg.chlvseg'), seg2 = h('div.gseg.chlvseg');
    const draw = () => {
      seg.replaceChildren(...[[1, 'Leicht'], [2, 'Mittel'], [3, 'Schwer']].map(([k, l]) => h('button' + (k === level ? '.on' : ''), { text: l, on: { click: () => { level = k; draw(); } } })));
      seg2.replaceChildren(...[['w', 'Weiß (fängt an)'], ['b', 'Schwarz']].map(([k, l]) => h('button' + (k === color ? '.on' : ''), { text: l, on: { click: () => { color = k; draw(); } } })));
    };
    draw();
    body.append(h('p.glabel', { text: 'Wie stark?' }), seg, h('p.glabel', { text: 'Du spielst' }), seg2,
      h('div.dlgactions', null, h('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }),
        h('button.btn.primary', { text: 'Los geht’s', on: { click: () => { store.set('gChessLv', level); close({ level, color }); } } })));
  });
  if (!lv) return;
  const fx = openFx('Schach', `gegen Computer · ${['', 'Leicht', 'Mittel', 'Schwer'][lv.level]}`);
  const m = await import('./chess.js');
  const cpu = { name: 'Computer', color: '#8a8f98' };
  for (let white = lv.color;;) {
    fx.stage.replaceChildren();
    const A = white === 'w' ? p : cpu, B = white === 'w' ? cpu : p;
    const aborted = new Promise((r) => { fx.onClose = () => r(null); });
    const res = await Promise.race([m.chessGame(fx, A, B, { ai: white === 'w' ? 'b' : 'w', level: lv.level }), aborted]);
    if (!res || fx.signal.aborted) return;
    recordCpu('chess', p, res, white !== 'w');
    const next = await resultCard(fx, res, A, B, false);
    if (next !== 'again') { fx.close(); return; }
  }
}

// ---------- Spielfenster ----------
export function openFx(title, sub) {
  const ac = new AbortController();
  let onClose = null;
  const stage = h('div.gstage');
  const close = () => { if (ac.signal.aborted) return; ac.abort(); if (document.querySelectorAll('.gamefx').length <= 1) document.documentElement.classList.remove('fxopen'); root.classList.remove('in'); setTimeout(() => root.remove(), 220); document.removeEventListener('keydown', onKey); if (onClose) onClose(); };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.planefx')) close(); };
  const root = h('div.gamefx', null,
    h('div.gtop', null, h('div.gtitle', null, h('b', { text: title }), h('small', { text: sub })),
      h('button.btn.round.gclose', { 'aria-label': M('Schließen'), title: M('Schließen'), on: { click: close } }, icon('close'))),
    stage);
  document.body.append(root);
  document.documentElement.classList.add('fxopen');   // Seite dahinter festhalten, damit oben nichts durchscheint
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => root.classList.add('in'));
  return { root, stage, signal: ac.signal, close, set onClose(f) { onClose = f; } };
}

// Spielt ein Duell. Ergebnis {w: 0|1|null, detail} oder null, wenn abgebrochen.
async function runDuel(key, A, B, { tour, power }) {
  const g = GAMES[key];
  const fx = openFx(g.name, `${A.name} gegen ${B.name}`);
  let round = 0, last = null;
  const aborted = new Promise((r) => { fx.onClose = () => r(null); });
  for (;;) {
    fx.stage.replaceChildren();
    const res = await Promise.race([g.run(fx, round % 2 ? B : A, round % 2 ? A : B, { power: tour ? power : null }), aborted]);
    if (!res || fx.signal.aborted) return last;
    // Ergebnis auf A/B zurückrechnen, falls getauscht wurde
    const r = round % 2 && res.w != null ? { ...res, w: 1 - res.w } : res;
    addStat(key, A, B, r);
    last = r;
    const next = await Promise.race([resultCard(fx, r, A, B, tour), aborted]);
    if (next !== 'again') { fx.close(); return r; }
    round++;
  }
}

function resultCard(fx, res, A, B, tour) {
  return new Promise((resolve) => {
    const W = res.w == null ? null : (res.w ? B : A);
    fx.stage.querySelectorAll('.gres').forEach((el) => el.remove());
    fx.stage.append(h('div.gres', null, h('div.grescard', null,
      h('span.gresic', { style: { color: W ? W.color : 'var(--muted)' } }, icon(W ? 'trophy' : 'pairs')),
      h('b', { text: W ? `${W.name} gewinnt!` : 'Unentschieden' }),
      res.detail ? h('small', { text: res.detail }) : null,
      h('div.gresbtns', null,
        tour ? null : h('button.btn', { text: 'Fertig', on: { click: () => resolve('done') } }),
        h('button.btn.primary', { text: tour ? 'Zurück zur Tabelle' : 'Nochmal', on: { click: () => resolve(tour ? 'done' : 'again') } })))));
  });
}

// ---------- Tic-Tac-Toe ----------
// Computer: meistens der beste Zug (Minimax), manchmal ein zufälliger, damit man auch gewinnen kann
function tttMove(cells, me) {
  const free = cells.map((c, i) => (c == null ? i : -1)).filter((i) => i >= 0);
  if (Math.random() < 0.22) return free[(Math.random() * free.length) | 0];
  const win = (b, w) => LINES.some((l) => l.every((k) => b[k] === w));
  const mm = (b, t) => {
    if (win(b, me)) return 1; if (win(b, 1 - me)) return -1;
    const f = b.map((c, i) => (c == null ? i : -1)).filter((i) => i >= 0);
    if (!f.length) return 0;
    const vals = f.map((i) => { b[i] = t; const v = mm(b, 1 - t); b[i] = null; return v; });
    return t === me ? Math.max(...vals) : Math.min(...vals);
  };
  let best = free[0], bv = -2;
  for (const i of free.sort(() => Math.random() - 0.5)) { const b = cells.slice(); b[i] = me; const v = mm(b, 1 - me); if (v > bv) { bv = v; best = i; } }
  return best;
}
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
function ticTacToe(fx, A, B, o = {}) {
  return new Promise((resolve) => {
    const cpu = o.cpu ? 1 : null;
    const cells = Array(9).fill(null);
    let turn = 0, over = false;
    const pa = h('span.gturn', null, dot(A), h('b', { text: A.name }), h('small', { text: '✕' }));
    const pb = h('span.gturn', null, dot(B), h('b', { text: B.name }), h('small', { text: '◯' }));
    const msg = h('p.gmsg');
    const board = h('div.tttboard');
    const btns = cells.map((_, i) => h('button.tttcell', { 'aria-label': `Feld ${i + 1}`, on: { click: () => { if (turn !== cpu) play(i); } } }));
    board.append(...btns);
    fx.stage.append(h('div.tttwrap', null, h('div.gturns', null, pa, pb), board, msg));
    const svg = (p, who) => {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('viewBox', '0 0 100 100');
      s.setAttribute('class', 'tttmark');
      s.style.color = p.color;
      s.innerHTML = who ? '<circle cx="50" cy="50" r="28" pathLength="1"/>' : '<path d="M27 27L73 73" pathLength="1"/><path d="M73 27L27 73" pathLength="1" style="animation-delay:.12s"/>';
      return s;
    };
    const show = () => {
      pa.classList.toggle('on', !over && turn === 0); pb.classList.toggle('on', !over && turn === 1);
      if (!over) msg.textContent = `${turn ? B.name : A.name} ist dran`;
    };
    function play(i) {
      if (over || cells[i] != null || fx.signal.aborted) return;
      cells[i] = turn;
      btns[i].append(svg(turn ? B : A, turn));
      btns[i].disabled = true;
      const line = LINES.find((l) => l.every((k) => cells[k] === turn));
      if (line) return end(turn, line);
      if (cells.every((c) => c != null)) return end(null);
      turn = 1 - turn; show();
      if (turn === cpu) setTimeout(() => { if (!over && !fx.signal.aborted) play(tttMove(cells, cpu)); }, 450);
    }
    function end(w, line) {
      over = true; show();
      btns.forEach((b) => { b.disabled = true; });
      if (line) {
        line.forEach((k) => btns[k].classList.add('win'));
        const c = (k) => [(k % 3) * 100 + 50, Math.floor(k / 3) * 100 + 50];
        const [x1, y1] = c(line[0]), [x2, y2] = c(line[2]);
        const dx = Math.sign(x2 - x1) * 30, dy = Math.sign(y2 - y1) * 30;
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('viewBox', '0 0 300 300'); s.setAttribute('class', 'tttline');
        s.style.color = (w ? B : A).color;
        s.innerHTML = `<path d="M${x1 - dx} ${y1 - dy}L${x2 + dx} ${y2 + dy}" pathLength="1"/>`;
        board.append(s);
      }
      msg.textContent = w == null ? 'Alle Felder voll.' : `${(w ? B : A).name} hat drei in einer Reihe.`;
      setTimeout(() => resolve({ w, detail: w == null ? 'Alle Felder voll' : 'Drei in einer Reihe' }), 900);
    }
    show();
  });
}

// ---------- Windflug ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const PENCILS = [['#f4c430', '#d9a90f'], ['#3f7be0', '#2b5fb8'], ['#e25645', '#b93a2c'], ['#2fa56a', '#1f7f4f'], ['#8f63d8', '#6d45b6']];
const BOOKS = ['#2f4a7a', '#8b2e3c', '#2c6b57', '#b8772a', '#4b3f72', '#6a7383', '#a5462b', '#1f5f7a'];

function windflug(fx, A, B) {
  return new Promise((resolve) => {
    const seed = (Math.random() * 1e9) | 0;      // beide bekommen dieselbe Strecke
    const dark = document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    const cv = h('canvas.wfcv');
    const score = h('div.wfscore', { hidden: true });
    const card = h('div.gres');
    const wrap = h('div.wfwrap', null, cv, score, card);
    fx.stage.append(wrap);
    const ctx = cv.getContext('2d');
    const scores = [];
    let who = 0, st = null, raf = 0, last = 0, cw = 0, ch = 0, U = 1, W = 800;

    const size = () => {
      const r = wrap.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      cw = r.width; ch = r.height;
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      U = ch / 600; W = cw / U;
      ctx.setTransform(dpr * U, 0, 0, dpr * U, 0, 0);
      if (st) draw();
    };
    const ro = new ResizeObserver(size); ro.observe(wrap);

    function reset() {
      const R = rng(seed);
      st = { R, y: 280, vy: 0, t: 0, run: false, dead: false, pts: 0, dist: 0, obs: [], next: 520, idx: 0, shake: 0, flapT: 1 };
      spawnTo(W + 400);
    }
    function spawnTo(xmax) {
      while (st.next < st.dist + xmax) {
        const R = st.R, i = st.idx++;
        const gs = Math.max(150, 220 - i * 4);
        const prev = st.obs.length ? st.obs[st.obs.length - 1].gy : 300;
        let gy = 110 + gs / 2 + R() * (600 - 150 - gs);
        gy = Math.max(prev - 170, Math.min(prev + 170, gy));
        const books = []; let y = 600;
        while (y > gy + gs / 2 + 4) {
          let hh = 26 + R() * 22; if (y - hh < gy + gs / 2 + 18) hh = y - (gy + gs / 2);
          books.push({ y: y - hh, h: hh, w: 60 + R() * 14, off: (R() - 0.5) * 10, c: BOOKS[(R() * BOOKS.length) | 0] });
          y -= hh;
        }
        st.obs.push({ x: st.next, gy, gs, pc: PENCILS[(R() * PENCILS.length) | 0], books, passed: false });
        st.next += 270 + R() * 40;
      }
      st.obs = st.obs.filter((o) => o.x - st.dist > -120);
    }
    const PX = () => Math.min(W * 0.3, 260);

    function turnCard() {
      const p = who ? B : A;
      score.hidden = true;
      card.hidden = false;
      card.replaceChildren(h('div.grescard', null,
        h('span.gresic', { style: { color: p.color } }, icon('wind')),
        h('b', { text: `${p.name} ist dran` }),
        h('small', { text: !B && store.get('gWindBest', 0) ? `Dein Rekord: ${store.get('gWindBest', 0)} Punkte. Tippe oder drücke die Leertaste, damit der Flieger steigt.` : who ? `Zu schlagen: ${scores[0]} ${scores[0] === 1 ? 'Punkt' : 'Punkte'}` : 'Tippe auf den Bildschirm oder drücke die Leertaste, damit der Flieger steigt. Weich den Stiften und Büchern aus.' }),
        h('div.gresbtns', null,
          h('button.btn', { on: { click: async (e) => { e.stopPropagation(); if (await skinEditor(p)) turnCard(); } } }, skinOf(p.name) ? 'Skin ändern' : 'Skin malen'),
          h('button.btn.primary', { text: 'Start', on: { click: (e) => { e.stopPropagation(); begin(); } } }))));
      const im = skinImage(p.name);
      if (im && !im.complete) im.onload = () => { if (st && !st.run) draw(); };
      reset(); draw();
    }
    function begin() {
      card.hidden = true; score.hidden = false; score.textContent = '0';
      st.run = true; flap();
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    function flap() { if (!st || !st.run || st.dead) return; st.vy = -440; st.flapT = 0; }
    function crash() {
      st.dead = true; st.shake = 1;
      scores.push(st.pts);
      setTimeout(() => {
        if (fx.signal.aborted) return;
        if (!B) { cleanup(); resolve({ score: scores[0] }); return; }
        if (who === 0) { who = 1; turnCard(); return; }
        cleanup();
        const [a, b] = scores;
        resolve({ w: a > b ? 0 : b > a ? 1 : null, detail: `${a} : ${b} Punkte` });
      }, 1100);
    }
    function loop(now) {
      if (fx.signal.aborted) return;
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      step(dt); draw();
      if (st.run || st.shake > 0) raf = requestAnimationFrame(loop);
    }
    function step(dt) {
      st.t += dt; st.flapT += dt;
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 2.2);
      if (!st.run) return;
      st.vy = Math.min(720, st.vy + 1650 * dt);
      st.y += st.vy * dt;
      if (st.dead) { if (st.y > 590) { st.y = 590; st.run = false; } return; }
      const speed = 190 + Math.min(80, st.pts * 3);
      st.dist += speed * dt;
      spawnTo(W + 400);
      if (st.y < 12) { st.y = 12; st.vy = Math.max(0, st.vy); }
      if (st.y > 588) return crash();
      const px = PX();
      for (const o of st.obs) {
        const x = o.x - st.dist;
        if (!o.passed && x + 56 < px - 14) { o.passed = true; st.pts++; score.textContent = String(st.pts); score.classList.remove('pop'); void score.offsetWidth; score.classList.add('pop'); }
        if (hit(o, x, px, st.y)) return crash();
      }
    }
    function hit(o, x, px, py) {
      const r = 11, top = o.gy - o.gs / 2, bot = o.gy + o.gs / 2;
      if (px + r < x - 8 || px - r > x + 72) return false;
      // Stift: Körper und spitz zulaufende Spitze
      if (px + r > x && px - r < x + 56) {
        if (py - r < top - 46) return true;
        if (py - r < top) { const half = 28 * Math.max(0, (top - (py - r)) / 46); if (Math.abs(px - (x + 28)) < half + r * 0.6) return true; }
      }
      // Bücher
      for (const b of o.books) if (py + r > b.y + 2 && px + r > x + 28 - b.w / 2 + b.off && px - r < x + 28 + b.w / 2 + b.off) return true;
      return false;
    }

    // Zeichnen
    function draw() {
      const shx = st.shake ? (Math.sin(st.t * 70) * 6 * st.shake) : 0;
      ctx.save(); ctx.translate(shx, 0);
      ctx.fillStyle = dark ? '#1b1f28' : '#fbfaf5'; ctx.fillRect(-10, 0, W + 20, 600);
      ctx.strokeStyle = dark ? 'rgba(140,170,255,.14)' : 'rgba(70,120,210,.20)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); for (let y = 66; y < 600; y += 30) { ctx.moveTo(-10, y); ctx.lineTo(W + 10, y); } ctx.stroke();
      // Heftrand und Lochung scrollen mit
      const page = 760, off = -(st.dist * 0.6 % page);
      for (let x = off; x < W + page; x += page) {
        ctx.strokeStyle = dark ? 'rgba(255,120,120,.22)' : 'rgba(225,80,80,.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x + 90, 0); ctx.lineTo(x + 90, 600); ctx.stroke();
        ctx.fillStyle = dark ? '#12151c' : '#ebe8df';
        for (const hy of [150, 300, 450]) { ctx.beginPath(); ctx.arc(x + 40, hy, 9, 0, Math.PI * 2); ctx.fill(); }
      }
      for (const o of st.obs) { const x = o.x - st.dist; if (x > -100 && x < W + 100) { drawBooks(o, x); drawPencil(o, x); } }
      drawPlane(PX(), st.y, who ? B : A);
      ctx.restore();
    }
    function drawPencil(o, x) {
      const top = o.gy - o.gs / 2, [c1, c2] = o.pc, cone = 46;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 8; ctx.shadowOffsetX = 3;
      ctx.fillStyle = c1; ctx.fillRect(x, -10, 56, top - cone + 10);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x + 4, -10, 12, top - cone + 10);
      ctx.fillStyle = c2; ctx.fillRect(x + 38, -10, 18, top - cone + 10);
      ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(x + 18, -10, 2, top - cone + 10); ctx.fillRect(x + 36, -10, 2, top - cone + 10);
      // Holz
      ctx.fillStyle = dark ? '#d9b37c' : '#ecc994';
      ctx.beginPath(); ctx.moveTo(x, top - cone);
      for (let i = 0; i <= 4; i++) ctx.quadraticCurveTo(x + i * 14 - 7, top - cone + 7, x + i * 14, top - cone);
      ctx.lineTo(x + 28, top); ctx.closePath(); ctx.fill();
      // Mine
      ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(x + 28 - 9, top - 15); ctx.lineTo(x + 28 + 9, top - 15); ctx.lineTo(x + 28, top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(x + 28 - 9, top - 15); ctx.lineTo(x + 28 + 9, top - 15); ctx.lineTo(x + 28, top); ctx.closePath(); ctx.fill();
    }
    function drawBooks(o, x) {
      for (const b of o.books) {
        const bx = x + 28 - b.w / 2 + b.off;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
        ctx.fillStyle = b.c; rr(bx, b.y, b.w, b.h, 4); ctx.fill(); ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(bx + 2, b.y + 2, b.w - 4, 3);
        ctx.fillStyle = 'rgba(255,214,130,.75)'; ctx.fillRect(bx + 8, b.y + 3, 3, b.h - 6); ctx.fillRect(bx + b.w - 11, b.y + 3, 3, b.h - 6);
        if (b.h > 30) { ctx.fillStyle = 'rgba(255,255,255,.78)'; rr(bx + b.w / 2 - 13, b.y + b.h / 2 - 5, 26, 10, 2); ctx.fill(); }
      }
    }
    function rr(x, y, w, hh, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function drawPlane(px, py, p) {
      const col = p.color;
      const ang = st.dead ? Math.min(1.2, 0.2 + st.vy / 600) : Math.max(-0.45, Math.min(0.8, st.vy / 900));
      const flapK = Math.max(0, 1 - st.flapT * 5);
      ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
      const im = skinImage(p.name);
      if (im && im.complete && im.naturalWidth) {
        const k = 60 / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * k, hh = im.naturalHeight * k;
        ctx.scale(1 + flapK * 0.08, 1 - flapK * 0.1);
        ctx.shadowColor = dark ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.22)'; ctx.shadowBlur = dark ? 4 : 6; ctx.shadowOffsetY = dark ? 0 : 3;
        ctx.drawImage(im, -w / 2, -hh / 2, w, hh);
        ctx.restore(); return;
      }
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(2, 14, 18, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineJoin = 'round'; ctx.lineWidth = 1.4; ctx.strokeStyle = dark ? '#cdd6e6' : '#334';
      // unterer Flügel (Farbe des Spielers)
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-17, 4); ctx.lineTo(-11, 11 - flapK * 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      // oberer Flügel (Papier)
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-18, -13 + flapK * 5); ctx.lineTo(-11, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-11, 2); ctx.stroke();
      ctx.restore();
    }
    const onDown = (e) => { if (card.hidden && !e.target.closest('button')) { e.preventDefault(); flap(); } };
    const onKey = (e) => { if ((e.code === 'Space' || e.key === 'ArrowUp') && card.hidden) { e.preventDefault(); flap(); } };
    wrap.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    function cleanup() { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('keydown', onKey); }
    fx.signal.addEventListener('abort', cleanup);
    size(); turnCard();
  });
}

// ---------- Papierflieger-Duell ----------
function noteCanvas(p, i) {
  const c = document.createElement('canvas'); c.width = 840; c.height = 1188;
  const x = c.getContext('2d');
  x.fillStyle = '#fffdf7'; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = 'rgba(70,120,210,.25)'; x.lineWidth = 2;
  for (let y = 160; y < c.height; y += 48) { x.beginPath(); x.moveTo(0, y); x.lineTo(c.width, y); x.stroke(); }
  x.strokeStyle = 'rgba(225,80,80,.4)'; x.beginPath(); x.moveTo(110, 0); x.lineTo(110, c.height); x.stroke();
  x.fillStyle = p.color; x.fillRect(0, 0, c.width, 26);
  x.fillStyle = '#1d1d1f'; x.font = '600 44px -apple-system, "Segoe UI", Roboto, sans-serif'; x.fillText('Turnier-Flieger', 150, 140);
  x.fillStyle = p.color; x.font = '700 120px -apple-system, "Segoe UI", Roboto, sans-serif'; x.fillText(p.name, 150, 400, 640);
  x.fillStyle = '#6e6e76'; x.font = '400 40px -apple-system, "Segoe UI", Roboto, sans-serif'; x.fillText(i ? 'wirft als Zweites' : 'wirft als Erstes', 150, 488);
  return c;
}
async function planeDuel(fx, A, B, o = {}) {
  const { paperPlane, POWERS, powersFor, WORLDS, sizeText } = await import('./plane.js');
  const fmt = (m) => m.toFixed(1).replace('.', ',') + ' m';
  const dist = [];
  let power = o.power != null ? o.power : store.get('gPower', true);
  const free = o.power == null;
  let world = store.get('gPlaneWorld', 'desk');
  if (!WORLDS.some((w) => w.id === world)) world = 'desk';
  for (const [i, p] of [A, B].filter(Boolean).entries()) {
    let offer = [...powersFor(world)].sort(() => Math.random() - 0.5).slice(0, 3);
    let pick = offer[0];
    const r0 = await new Promise((r) => {
      const card = h('div.grescard.pdcard');
      const draw = () => card.replaceChildren(
        h('span.gresic', { style: { color: p.color } }, icon('plane')),
        h('b', { text: `${p.name} wirft` }),
        h('small', { text: i ? `Zu schlagen: ${fmt(dist[0])} · Welt: ${WORLDS.find((w) => w.id === world).name}` : !B ? (store.get(SOLO.plane.key, 0) ? `Dein Rekord hier: ${fmt(store.get(SOLO.plane.key, 0))}` : 'Ein Wurf, so weit wie möglich. Sterne, Ringe und Papierkörbe geben Bonus-Meter.') : 'Jeder hat einen Wurf. Der weiteste Flieger gewinnt. Sterne und Ringe geben Bonus-Meter.' }),
        i ? null : h('p.glabel', { text: 'Welt' }),
        i ? null : h('div.pdworlds', null, ...WORLDS.map((w) => h('button.pdworld' + (w.id === world ? '.on' : ''), { title: w.desc, on: { click: () => { world = w.id; store.set('gPlaneWorld', world); offer = [...powersFor(world)].sort(() => Math.random() - 0.5).slice(0, 3); if (!offer.includes(pick)) pick = offer[0]; draw(); } } },
          h('span.pdwsw', { style: { background: w.color } }), h('b', { text: w.name }), h('small', { text: sizeText(w) })))),
        free ? h('label.gswitch.small', null, h('span', null, h('b', { text: 'Power-ups' })), h('input', { type: 'checkbox', checked: power, on: { change: (e) => { power = e.target.checked; store.set('gPower', power); draw(); } } })) : null,
        power ? h('p.glabel', { text: 'Such dir ein Power-up aus' }) : null,
        power ? h('div.pdpicks', null, ...offer.map((id) => h('button.pdpick' + (id === pick ? '.on' : ''), { style: { '--pc': POWERS[id].color }, on: { click: () => { pick = id; draw(); } } },
          h('span.pdpickic', null, icon(POWERS[id].icon)), h('b', { text: POWERS[id].name }), h('small', { text: POWERS[id].desc })))) : null,
        h('div.gresbtns', null, h('button.btn.primary', { text: 'Falten und werfen', on: { click: () => r(true) } })));
      draw();
      fx.stage.replaceChildren(h('div.gres', null, card));
      fx.signal.addEventListener('abort', () => r(false));
    });
    if (!r0) return null;
    const m = await paperPlane(noteCanvas(p, i), { power, world, pick: power ? pick : null, duel: { name: p.name, note: i ? `Zu schlagen: ${fmt(dist[0])}` : 'Ein Wurf, so weit wie möglich' } });
    if (m == null || fx.signal.aborted) return null;
    dist.push(Math.round(m * 10) / 10);
  }
  const [a, b] = dist;
  if (!B) return { score: a };
  return { w: a > b ? 0 : b > a ? 1 : null, detail: `${fmt(a)} : ${fmt(b)}` };
}

// Namen, Icons und Rekord-Formate für die Profil-Ansicht
registerGames({
  names: Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [k, { name: g.name, icon: g.icon }])),
  fmt: { ...Object.fromEntries(Object.entries(SOLO).map(([k, g]) => [k, g.fmt])), stack: (x) => `${x} ${x === 1 ? 'Block' : 'Blöcke'}` },
});

// ---------- für die Online-Spielezentrale (js/zentrale.js) ----------
export const CPU_GAMES = ['ttt', 'arena', 'wall', 'four', 'boxes', 'pong', 'hockey', 'trail', 'ships', 'kick', 'bombs', 'sumo', 'space', 'dame', 'muehle', 'erasers', 'kart', 'memo', 'pick', 'chess'];
export const zentraleApi = {
  duel: (k, A, B) => runDuel(k, A, B, {}),
  cpu: (k, p, bot) => (k === 'chess' ? soloChess(p) : vsCpu(k, p, bot)),
  solo: (k, p) => (k === 'stack' ? soloStack(p) : soloScore(k, p)),
  hasSolo: (k) => k === 'stack' || !!SOLO[k],
  tanks: () => openTankHub(),
};
