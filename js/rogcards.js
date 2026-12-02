// Kartenkrieg (Echtzeit-Roguelike der Papierpanzer): Grundwerte und Karten-Pool.
// Jede Karte ändert die Werte des Panzers (s) oder schaltet eine eigene Mechanik frei. Karten stapeln sich.
// Kategorien: move = Bewegung, gun = Waffe, shot = Geschoss, boom = Explosion, def = Schutz, odd = Spezial

export const BASE = () => ({
  hp: 100, speed: 230, jumps: 1, jumpV: 560, size: 1,
  dmg: 20, shotGap: 0.28, mag: 3, reload: 1.5, bspeed: 950, grav: 1, brad: 5, exR: 34, knock: 1,
  pellets: 1, spread: 0, bounce: 0, homing: 0, drill: 0, accel: 0, split: 0, after: 0,
  life: 0, poison: 0, freeze: 0, chain: 0, tele: 0, revive: 0, deathBlast: 0, rage: 0, phase: 0,
  mines: 0, jet: 0, magnet: 0, shield: 0, regen: 0,
});

export const CATS = {
  move: { name: 'Bewegung', col: '#2fbf71' },
  gun: { name: 'Waffe', col: '#4f7cff' },
  shot: { name: 'Geschoss', col: '#9b6bff' },
  boom: { name: 'Explosion', col: '#ff7a2f' },
  def: { name: 'Schutz', col: '#2bb3c9' },
  odd: { name: 'Spezial', col: '#e0483e' },
};
export const RARE = { c: { name: 'Normal', w: 60 }, r: { name: 'Selten', w: 30 }, e: { name: 'Episch', w: 12 } };

// up = Vorteile (grün), down = Nachteile (rot)
export const CARDS = [
  { id: 'turbo', name: 'Turbokette', cat: 'move', rar: 'c', d: 'Ketten laufen heiß: du fährst viel schneller.', up: ['+40 % Tempo'], down: [], f: (s) => { s.speed *= 1.4; } },
  { id: 'feder', name: 'Sprungfedern', cat: 'move', rar: 'c', d: 'Springe noch einmal mitten in der Luft.', up: ['+1 Luftsprung', '+10 % Sprunghöhe'], down: [], f: (s) => { s.jumps += 1; s.jumpV *= 1.1; } },
  { id: 'duese', name: 'Düsenschub', cat: 'move', rar: 'r', d: 'Sprungtaste in der Luft gedrückt halten: du fliegst, bis der Tank leer ist.', up: ['Fliegen mit Treibstoff'], down: [], f: (s) => { s.jet += 1.1; } },
  { id: 'winz', name: 'Winzling', cat: 'move', rar: 'c', d: 'Kleiner Panzer, schwer zu treffen und flink.', up: ['28 % kleiner', '+15 % Tempo'], down: ['−15 % Leben'], f: (s) => { s.size *= 0.72; s.speed *= 1.15; s.hp *= 0.85; } },
  { id: 'stahl', name: 'Stahlplatten', cat: 'def', rar: 'c', d: 'Dicke Panzerung aus gefaltetem Blech.', up: ['+60 % Leben'], down: ['−10 % Tempo'], f: (s) => { s.hp *= 1.6; s.speed *= 0.9; } },
  { id: 'kaliber', name: 'Großkaliber', cat: 'gun', rar: 'c', d: 'Riesige Kugeln, die richtig wehtun.', up: ['+60 % Schaden', 'größere Kugeln'], down: ['−25 % Feuerrate'], f: (s) => { s.dmg *= 1.6; s.brad *= 1.6; s.exR *= 1.2; s.shotGap *= 1.35; } },
  { id: 'schnell', name: 'Schnellfeuer', cat: 'gun', rar: 'c', d: 'Der Abzug klemmt auf Dauerfeuer.', up: ['Feuerrate verdoppelt', 'schneller nachladen'], down: ['−30 % Schaden'], f: (s) => { s.shotGap *= 0.5; s.reload *= 0.8; s.dmg *= 0.7; } },
  { id: 'schrot', name: 'Schrotladung', cat: 'gun', rar: 'r', d: 'Jeder Schuss wird ein Fächer aus fünf Kugeln.', up: ['+4 Kugeln pro Schuss'], down: ['−55 % Schaden pro Kugel'], f: (s) => { s.pellets += 4; s.spread += 0.28; s.dmg *= 0.45; } },
  { id: 'gummi', name: 'Gummigeschosse', cat: 'shot', rar: 'c', d: 'Kugeln prallen dreimal vom Boden und von den Wänden ab.', up: ['+3 Abpraller'], down: [], f: (s) => { s.bounce += 3; } },
  { id: 'sucher', name: 'Zielsucher', cat: 'shot', rar: 'e', d: 'Kugeln lenken von selbst zum nächsten Gegner.', up: ['Kugeln suchen Ziele'], down: ['−15 % Schaden'], f: (s) => { s.homing += 1; s.dmg *= 0.85; } },
  { id: 'knall', name: 'Riesenknall', cat: 'boom', rar: 'c', d: 'Explosionen werden doppelt so groß.', up: ['Explosion ×2', '+15 % Schaden'], down: [], f: (s) => { s.exR *= 2; s.dmg *= 1.15; s.knock *= 1.3; } },
  { id: 'licht', name: 'Lichtlauf', cat: 'shot', rar: 'r', d: 'Kugeln spüren keine Schwerkraft und fliegen schnurgerade.', up: ['keine Schwerkraft', '+30 % Kugeltempo'], down: ['−10 % Schaden'], f: (s) => { s.grav = 0; s.bspeed *= 1.3; s.dmg *= 0.9; } },
  { id: 'splitter', name: 'Splitterbombe', cat: 'boom', rar: 'e', d: 'Beim Einschlag platzen vier kleine Bomben heraus.', up: ['+4 Bomben pro Einschlag'], down: [], f: (s) => { s.split += 4; } },
  { id: 'vampir', name: 'Vampirtinte', cat: 'def', rar: 'r', d: 'Ein Drittel deines Schadens heilt dich.', up: ['35 % Lebensraub'], down: [], f: (s) => { s.life += 0.35; } },
  { id: 'notschild', name: 'Notschild', cat: 'def', rar: 'r', d: 'Eine Kuppel fängt einen Treffer ab und lädt in 6 Sekunden neu.', up: ['Schild gegen 1 Treffer'], down: [], f: (s) => { s.shield += 1; } },
  { id: 'rakete', name: 'Raketenantrieb', cat: 'shot', rar: 'r', d: 'Kugeln starten langsam und werden immer schneller.', up: ['+25 % Schaden', 'Beschleunigung'], down: ['langsamer Start'], f: (s) => { s.accel += 1; s.dmg *= 1.25; } },
  { id: 'trommel', name: 'Trommelmagazin', cat: 'gun', rar: 'c', d: 'Mehr Schuss, bevor du nachladen musst.', up: ['+4 Schuss im Magazin'], down: ['+15 % Nachladezeit'], f: (s) => { s.mag += 4; s.reload *= 1.15; } },
  { id: 'blitzlade', name: 'Blitzladen', cat: 'gun', rar: 'c', d: 'Nachladen in Rekordzeit.', up: ['Nachladen 55 % schneller'], down: [], f: (s) => { s.reload *= 0.45; } },
  { id: 'kette', name: 'Kettenblitz', cat: 'odd', rar: 'e', d: 'Jeder Treffer springt als Blitz auf einen weiteren Gegner.', up: ['Blitz auf 2. Gegner (60 %)'], down: [], f: (s) => { s.chain += 1; } },
  { id: 'gift', name: 'Gifttinte', cat: 'shot', rar: 'c', d: 'Treffer vergiften: 3 Sekunden lang Schaden.', up: ['+14 Giftschaden'], down: [], f: (s) => { s.poison += 1; } },
  { id: 'eis', name: 'Eiskugeln', cat: 'shot', rar: 'c', d: 'Getroffene Gegner frieren an und werden halb so schnell.', up: ['Gegner 2 s verlangsamt'], down: [], f: (s) => { s.freeze += 1; } },
  { id: 'bohrer', name: 'Bohrkopf', cat: 'shot', rar: 'r', d: 'Kugeln bohren sich durch den Boden und graben Tunnel.', up: ['fliegt durch Gelände'], down: ['−10 % Schaden'], f: (s) => { s.drill += 1; s.dmg *= 0.9; } },
  { id: 'tele', name: 'Sprungschuss', cat: 'odd', rar: 'e', d: 'Jeder dritte Schuss teleportiert dich zum Einschlag.', up: ['Teleport alle 3 Schüsse'], down: [], f: (s) => { s.tele += 1; } },
  { id: 'phoenix', name: 'Phönixfeder', cat: 'def', rar: 'e', d: 'Einmal pro Runde stehst du wieder auf – mit einer Feuerexplosion.', up: ['+1 Leben pro Runde'], down: ['−20 % Leben'], f: (s) => { s.revive += 1; s.hp *= 0.8; } },
  { id: 'wucht', name: 'Druckwelle', cat: 'boom', rar: 'c', d: 'Explosionen schleudern Gegner quer durch die Arena.', up: ['Rückstoß ×3'], down: [], f: (s) => { s.knock *= 3; s.exR *= 1.15; } },
  { id: 'minen', name: 'Minenleger', cat: 'odd', rar: 'r', d: 'Beim Fahren legst du Minen hinter dir ab.', up: ['bis zu 3 Minen'], down: [], f: (s) => { s.mines += 1; } },
  { id: 'sprengkern', name: 'Sprengkern', cat: 'boom', rar: 'r', d: 'Wenn du zerstört wirst, gibt es eine gewaltige Explosion.', up: ['Riesen-Explosion beim Tod'], down: [], f: (s) => { s.deathBlast += 1; } },
  { id: 'wut', name: 'Wutmodus', cat: 'odd', rar: 'r', d: 'Je weniger Leben, desto härter und schneller schießt du.', up: ['bis +100 % Schaden', 'bis +60 % Feuerrate'], down: [], f: (s) => { s.rage += 1; } },
  { id: 'nachbeben', name: 'Nachbeben', cat: 'boom', rar: 'r', d: 'Jede Explosion knallt kurz danach ein zweites Mal.', up: ['zweite Explosion'], down: [], f: (s) => { s.after += 1; } },
  { id: 'ablenk', name: 'Ablenkfeld', cat: 'def', rar: 'r', d: 'Gegnerische Kugeln werden um dich herum weggedrückt.', up: ['Magnetfeld'], down: [], f: (s) => { s.magnet += 1; } },
  { id: 'phase', name: 'Phasenpanzer', cat: 'def', rar: 'c', d: 'Nach jedem Treffer bist du kurz unverwundbar.', up: ['1,2 s unverwundbar'], down: [], f: (s) => { s.phase += 1; } },
  { id: 'drohne', name: 'Reparaturdrohne', cat: 'def', rar: 'c', d: 'Eine kleine Drohne flickt dich, wenn du 2 Sekunden nicht getroffen wirst.', up: ['+5 Leben pro Sekunde'], down: [], f: (s) => { s.regen += 5; } },
];
export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function statsFor(ids) { const s = BASE(); for (const id of ids) if (CARD[id]) CARD[id].f(s); return s; }

// 5 verschiedene Karten ziehen, gewichtet nach Seltenheit
export function drawHand(rand, n = 5) {
  const pool = CARDS.slice(), out = [];
  while (out.length < n && pool.length) {
    const tot = pool.reduce((a, c) => a + RARE[c.rar].w, 0);
    let r = rand() * tot, k = 0;
    for (; k < pool.length - 1; k++) { r -= RARE[pool[k].rar].w; if (r <= 0) break; }
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}
