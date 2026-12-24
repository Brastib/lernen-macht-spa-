// Katalog aller Spiele: ein Eintrag pro Spiel. Daraus entstehen Spiele-Seite, Suche, Turnierauswahl und Rekorde.
// Neues Spiel: 1. in GAMES (Duell) und/oder SOLO (Rekord) eintragen, 2. Zeile in SPIELE ergänzen, 3. Datei in sw.js.
const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } } };

// ---------- Duelle (zu zweit, gegen den Computer, Turnier) ----------
export const GAMES = {
  ttt: { name: 'Tic-Tac-Toe', icon: 'ttt', sub: 'Drei in einer Reihe gewinnt', run: (...a) => import('./games.js').then((m) => m.ticTacToe(...a)) },
  wind: { name: 'Windflug', icon: 'wind', sub: 'Flieg durch Stifte und Bücher', run: (...a) => import('./games.js').then((m) => m.windflug(...a)) },
  plane: { name: 'Papierflieger', icon: 'plane', sub: 'Wer wirft am weitesten?', run: (...a) => import('./games.js').then((m) => m.planeDuel(...a)) },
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
  chess: { name: 'Schach', icon: 'chess', sub: 'Mit allen Regeln', run: (...a) => import('./chess.js').then((m) => m.chessDuel(...a)) },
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
// ---------- Allein auf Rekord ----------
// key = Rekord in localStorage, low = kleiner ist besser
export const SOLO = {
  wind: { title: 'Windflug', key: 'gWindBest', run: (fx, p) => import('./games.js').then((m) => m.windflug(fx, p, null)), fmt: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}` },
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
  plane: { title: 'Papierflieger', get key() { const w = store.get('gPlaneWorld', 'desk'); return w === 'free' ? 'gPlaneBest' : 'gPlaneBest_' + w; }, run: (fx, p) => import('./games.js').then((m) => m.planeDuel(fx, p, null)), fmt: (x) => x.toFixed(1).replace('.', ',') + ' m' },
};

// ---------- Spiele-Seite ----------
export const KATEGORIEN = [
  ['brett', 'Brett & Köpfchen', 'chess'],
  ['tempo', 'Rennen & Fliegen', 'plane'],
  ['geschick', 'Geschick', 'target'],
  ['kampf', 'Kampf & Abenteuer', 'sword'],
  ['sport', 'Sport', 'ball'],
  ['party', 'Malen & Party', 'party'],
];
// [Kennung, Kategorie, Arten]. Arten: s = allein auf Rekord, c = gegen den Computer, d = zu zweit (damit auch als Turnier), t = zu zweit im Team.
// Name, Symbol und Untertitel kommen aus GAMES, außer sie stehen als viertes Feld dabei.
const LISTE = [
  ['chess', 'brett', 'cd'], ['dame', 'brett', 'cd'], ['muehle', 'brett', 'cd'], ['four', 'brett', 'cd'], ['ttt', 'brett', 'cd'], ['boxes', 'brett', 'cd'], ['wall', 'brett', 'cd'], ['ships', 'brett', 'cd'],
  ['memo', 'brett', 'scd'], ['wortjagd', 'brett', 'sd'], ['hang', 'brett', 'sd'], ['double', 'brett', 'sd'], ['kniffel', 'brett', 'd'], ['notenwurf', 'brett', 'sd'], ['quiz', 'brett', 'd'],
  ['groesse', 'brett', 'd', { name: 'Größen vergleichen', sub: 'Eiffelturm, Erde, Raumkreuzer: was ist größer?' }],
  ['wind', 'tempo', 'sd'], ['plane', 'tempo', 'sd'], ['run', 'tempo', 'sd'], ['race', 'tempo', 'sd'], ['kart', 'tempo', 'cd'], ['parkour', 'tempo', 'sd'], ['snake', 'tempo', 'sd'], ['trail', 'tempo', 'cd'], ['lava', 'tempo', 'd'], ['schwerkraft', 'tempo', 'd'],
  ['stack', 'geschick', 'sd'], ['blocks', 'geschick', 'sd'], ['brick', 'geschick', 'sd'], ['flipper', 'geschick', 'sd'], ['pool', 'geschick', 'sd'], ['golf', 'geschick', 'sd'], ['archery', 'geschick', 'sd'], ['bin', 'geschick', 'sd'], ['pick', 'geschick', 'scd'], ['inkpath', 'geschick', 'sd'], ['react', 'geschick', 'sd'], ['maulwurf', 'geschick', 'd'], ['kartoffel', 'geschick', 'd'],
  ['arena', 'kampf', 'cd'], ['bombs', 'kampf', 'cd'], ['tower', 'kampf', 'sd'], ['space', 'kampf', 'cd'], ['erasers', 'kampf', 'cd'], ['sumo', 'kampf', 'cd'], ['wizard', 'kampf', 'd'], ['knights', 'kampf', 'd'], ['shadow', 'kampf', 'd'], ['laser', 'kampf', 'd'], ['ballon', 'kampf', 'd'],
  ['pong', 'sport', 'cd'], ['hockey', 'sport', 'cd'], ['kick', 'sport', 'cd'], ['volley', 'sport', 'd'], ['voelkerball', 'sport', 'd'], ['dart', 'sport', 'd'], ['curling', 'sport', 'd'], ['huerden', 'sport', 'd'], ['tauziehen', 'sport', 'd'], ['armdruecken', 'sport', 'd'],
  ['paint', 'party', 'sd'], ['farbe', 'party', 'd'], ['kueche', 'party', 't'],
];
// Zusätzliche Arten, die keinen eigenen Eintrag brauchen: Spiel → [Art, Beschriftung, Untertitel, Symbol, min, max]
const EXTRA = {
  chess: [['chess3', 'Zu dritt', 'Sechseck-Brett, freie Plätze spielt der Computer', 'chess', 1, 3]],
  inkpath: [['duell:tinteteam', 'Zu zweit im Team', 'Zwei Tinten, ein Glas', 'inkpath', 2, 2]],
  quiz: [['quizsolo', 'Allein üben', 'Fragen aus deinen Lernkarten, auf Zeit', 'user', 1, 1]],
  groesse: [
    ['rekord:groesse', 'Größer oder kleiner?', 'So viele wie möglich am Stück', 'ruler', 1, 1],
    ['rekord:gschaetz', 'Höhen schätzen', '8 Bauwerke und Berge in Metern', 'ruler', 1, 1],
    ['show', 'Größen-Show', 'Von der Katze bis zur Sonne zoomen', 'full', 1, 1]],
};
const PARTY = [
  ['stirn', 'party', 'Stirnraten', 'Wer bin ich? iPad an die Stirn', 2], ['verbot', 'mute', 'Wort-Verbot', 'Erklären ohne verbotene Wörter', 3],
  ['wuerfel', 'dice', 'Kritzel-Würfel', 'Malen, erklären oder vormachen', 3], ['post', 'pen', 'Kritzel-Stille-Post', 'Malen und raten im Kreis', 3],
];
// Große Spiele mit eigenem Menü und Bild
export const GROSSE = [
  { id: 'ore', name: 'Erzbomber', icon: 'ore', bild: 'erzbomber', sub: 'Insel sprengen, Erze verkaufen, Stadt erleben', min: 1, max: 1, key: 'gErzBest', fmt: (x) => `${x.toLocaleString('de-DE')} Münzen verdient` },
  { id: 'city', name: 'Voxel City', icon: 'castle', bild: 'voxelcity', sub: 'Stadt bauen, vermieten, Leute beobachten', min: 1, max: 1, key: 'gCityBest', fmt: (x) => `${x.toLocaleString('de-DE')} $ Vermögen` },
  { id: 'tanks', name: 'Pixel Panzer', icon: 'tank', bild: 'panzer', sub: 'Modi, Karten, Liga, Garage und Kartenkrieg', min: 1, max: 8 },
  { id: 'forge', name: 'Chessforge', icon: 'rook', bild: 'chessforge', sub: 'Schach als Abenteuer: Kämpfe, Laden, Bosse', min: 1, max: 1 },
  { id: 'fest', name: 'Grubenfest', icon: 'dice', bild: 'grubenfest', sub: 'Spieleabend mit 17 Spielen und Turnier', min: 1, max: 6 },
  { id: 'keks', name: 'Krümelreich', icon: 'cookie', bild: 'kruemelreich', sub: 'Keks-Clicker, backt weiter, wenn du weg bist', min: 1, max: 1 },
];
const ART = {
  s: (k) => ({ art: 'rekord:' + k, label: 'Allein', sub: 'Auf Rekord spielen', icon: 'trophy', min: 1, max: 1 }),
  c: (k) => ({ art: 'computer:' + k, label: 'Gegen den Computer', sub: 'Du gegen die App', icon: 'bot', min: 1, max: 1 }),
  d: (k) => ({ art: 'duell:' + k, label: 'Zu zweit', sub: 'Duell an einem Gerät', icon: 'sword', min: 2, max: 2 }),
  t: (k) => ({ art: 'duell:' + k, label: 'Zu zweit im Team', sub: 'Zusammen, nicht gegeneinander', icon: 'user', min: 2, max: 2 }),
};
export const SPIELE = [
  ...GROSSE.map((g) => ({ ...g, kat: 'gross', arten: [{ art: g.id, label: 'Spielen', sub: '', icon: 'play', min: g.min, max: g.max }] })),
  ...LISTE.map(([k, kat, arten, mehr]) => {
    const g = GAMES[k], liste = [...arten].map((a) => ART[a](k));
    for (const [art, label, sub, icon, min, max] of EXTRA[k] || []) liste.push({ art, label, sub, icon, min, max });
    if (arten.includes('d')) liste.push({ art: 'turnier:' + k, label: 'Als Turnier', sub: 'Jeder gegen jeden, mit Tabelle', icon: 'list', min: 3, max: 8 });
    return { id: k, name: g.name, icon: g.icon, sub: g.sub, kbd: g.kbd, kat, arten: liste, ...mehr };
  }),
  ...PARTY.map(([k, icon, name, sub, min]) => ({ id: k, name, icon, sub, kat: 'party', arten: [{ art: 'party:' + k, label: 'Reihum spielen', sub: `${min} bis 8 Spieler`, icon: 'party', min, max: 8 }] })),
];
// Spiele in Grubenfest, für die Spielezentrale: [Kennung dort, Name, Untertitel, Symbol, min, max, Modi [Einstellungen, Name, Untertitel]].
// Quelle ist SPIELE im Grubenfest-Quellcode; kommt dort etwas dazu, hier ergänzen (Prüfung: docs/grubenfest.md).
export const FEST = [
  ['brett', 'Block & Bargeld', 'Das Straßenspiel mitten in der Stadt', 'castle', 2, 6, [
    [{ art: 'klassisch' }, 'Klassisch', 'Kaufen, bauen, Miete kassieren'], [{ art: 'speed' }, 'Turbowürfel', 'Dritter Würfel mit Rakete und Bus'], [{ art: 'schnell' }, 'Schnellziel', 'Wer das Siegziel zuerst schafft'],
    [{ art: 'boerse' }, 'Börsenfieber', 'Preise steigen und fallen'], [{ art: 'team' }, 'Zwei gegen Zwei', 'Gemeinsame Kasse, genau 4 Spieler'], [{ art: 'chaos' }, 'Zufallschaos', 'Jede Runde fünf Chaoswürfel'],
    [{ art: 'industrie' }, 'Industriestadt', 'Minen, Fabriken, Waren'], [{ art: 'unter' }, 'Untergrund', 'Heimlich betrügen, andere erwischen']]],
  ['bid', 'Bieterkrieg', 'Verdeckt bieten, bluffen, Farben sammeln', 'cards', 2, 6],
  ['schach', 'Stadtschach', 'Schach in 3D, auch im Team', 'chess', 1, 6, [[{ art: 'klassisch' }, 'Schach', 'Normale Regeln, 2 bis 6 Spieler'], [{ art: 'rogue' }, 'Königsweg', 'Roguelike, jeder Lauf ist anders']]],
  ['leben', 'Stadtleben', 'Vom Schulabschluss bis zur Rente', 'car', 2, 6, [[{ laenge: 'normal' }, 'Ganzes Leben', ''], [{ laenge: 'kurz' }, 'Schnelles Leben', '']]],
  ['kniffel', 'Würfelkönig', 'Kniffel mit Riesenwürfeln', 'dice', 2, 6, [[{ art: 'klassisch' }, 'Klassisch', '5 Würfel, 13 Felder'], [{ art: 'gross' }, 'Riesenspiel', '6 Würfel, 19 Felder'], [{ art: 'schnell' }, 'Schnell', '5 Würfel, 7 Felder']]],
  ['arena', 'Rift Runners', 'Laufen, rammen, Bomben werfen', 'bomb', 2, 6, [[{ mode: 'kristall' }, 'Kristalljagd', 'Sammeln und heimbringen'], [{ mode: 'krone' }, 'Kronenlauf', 'Krone tragen bringt Punkte'], [{ mode: 'ueber' }, 'Letzter im Schacht', 'Jeder hat 3 Leben']]],
  ['lunte', 'Kurze Lunte', 'Wer drückt zuerst bei JETZT?', 'bolt', 2, 6],
  ['stollen', 'Stollenfieber', 'Weiter graben oder Beute sichern?', 'ore', 2, 6],
  ['insel', 'Schiffbruch', 'Überlebt auf der Insel', 'ship', 2, 6],
  ['casino', 'Casinoabend', 'Mit Spielgeld', 'cards', 2, 6, [[{ tisch: 'abend' }, 'Casinoabend', 'Alle Tische gemischt'], [{ tisch: 'poker' }, 'Nur Poker', ''], [{ tisch: 'blackjack' }, 'Nur Blackjack', ''], [{ tisch: 'roulette' }, 'Nur Roulette', ''], [{ tisch: 'wuerfel' }, 'Nur Würfeltisch', '']]],
  ['reich', 'Königreich', 'Steuern, Schlachten, Verrat', 'castle', 2, 6],
  ['moerder', 'Mörder unter uns', 'Einer von euch war es', 'lantern', 4, 6],
  ['cham', 'Das Chamäleon', 'Alle kennen das Wort, nur einer nicht', 'mute', 3, 6, [[{ tippen: 'tippen' }, 'Hinweise eintippen', ''], [{ tippen: 'laut' }, 'Hinweise laut sagen', '']]],
  ['wer', 'Wer bin ich?', 'Begriffe erraten', 'party', 2, 6, [[{ art: 'stirn' }, 'Stirnraten', 'Einer schaut weg, die anderen erklären'], [{ art: 'fragen' }, 'Ja oder Nein', 'Frag dich an deine Figur heran'], [{ art: 'hinweis' }, 'Hinweise', 'Früh raten bringt viele Punkte']]],
  ['post', 'Stille Post', 'Malen, raten, weitergeben', 'pen', 2, 6],
  ['lol', 'Wer zuletzt lacht', 'Andere zum Lachen bringen', 'party', 2, 6],
  ['mut', 'Mach oder verliere', 'Aufgaben oder Punkte weg', 'bolt', 2, 6, [[{ stufe: 'harmlos' }, 'Harmlos', ''], [{ stufe: 'peinlich' }, 'Peinlich', ''], [{ stufe: 'wild' }, 'Wild', '']]],
  ['rad', 'Glücksrad-Challenge', 'Aufgaben, Flüche, Jackpot', 'target', 2, 6, [[{ stufe: 'normal' }, 'Normal', ''], [{ stufe: 'wild' }, 'Auch wilde Aufgaben', '']]],
];
// Rekord als Text, oder '' ohne Rekord
export function rekordText(sp) {
  if (sp.key) { const v = store.get(sp.key, 0); return v ? sp.fmt(v) : ''; }
  if (sp.id === 'stack') { const v = store.get('gStackBest', 0); return v ? `${v} Blöcke` : ''; }
  const g = SOLO[sp.id]; if (!g) return '';
  const v = store.get(g.key, 0);
  return v ? g.fmt(v) : '';
}
// Hinweis auf der Kachel: nur wenn die Spielerzahl von „allein oder zu zweit“ abweicht
export function spielerText(sp) {
  const arten = sp.arten.filter((a) => !a.art.startsWith('turnier:'));
  const min = Math.min(...arten.map((a) => a.min)), max = Math.max(...arten.map((a) => a.max));
  if (min === 1 && max === 2) return '';
  return min === max ? (min === 1 ? 'Allein' : arten[0].label) : `${min} bis ${max} Spieler`;
}
