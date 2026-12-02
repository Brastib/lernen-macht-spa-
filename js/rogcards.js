// Kartenkrieg (Echtzeit-Roguelike der Papierpanzer): Grundwerte und Karten-Pool.
// Jede Karte ändert die Werte des Panzers (s) oder schaltet eine eigene Mechanik frei. Karten stapeln sich.
// Kategorien: move = Bewegung, gun = Waffe, shot = Geschoss, boom = Explosion, def = Schutz, odd = Spezial

export const BASE = () => ({
  hp: 100, speed: 230, jumps: 1, jumpV: 560, size: 1,
  dmg: 20, shotGap: 0.28, mag: 3, reload: 1.5, bspeed: 950, grav: 1, brad: 5, exR: 34, knock: 1,
  pellets: 1, spread: 0, bounce: 0, homing: 0, drill: 0, accel: 0, split: 0, after: 0,
  life: 0, poison: 0, freeze: 0, chain: 0, tele: 0, revive: 0, deathBlast: 0, rage: 0, phase: 0,
  mines: 0, jet: 0, magnet: 0, shield: 0, regen: 0,
  // ab Etappe 2
  tgrav: 1, climb: 0, dash: 0, stomp: 0, bouncy: 0, recoil: 0, blink: 0, adren: 0, trail: 0,
  twin: 0, burst: 0, spin: 0, back: 0, lastShot: 0, firstShot: 0, belt: 0, reloadBlast: 0,
  wave: 0, pierce: 0, wrap: 0, boomer: 0, midsplit: 0, sticky: 0, swarm: 0, fuse: 0, comet: 0, weaken: 0, shred: 0, blind: 0, puddle: 0, pull: 0,
  firework: 0, lava: 0, quake: 0, hole: 0, mound: 0, chainKill: 0, storm: 0, frostBoom: 0, suck: 0, mega: 0,
  thorns: 0, armor: 0, dodge: 0, still: 0, wallUp: 0, healKill: 0, endure: 0, mirror: 0, anchor: 0, grow: 0,
  turret: 0, drone: 0, slowfield: 0, cloud: 0, aura: 0, crit: 0, cloak: 0, dropper: 0, ram: 0, orbs: 0, chaos: 0,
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

// ---------- Etappe 2: Karten 33–100 ----------
const C2 = [
  // Bewegung
  { id: 'kleb', name: 'Klebeketten', cat: 'move', rar: 'c', d: 'Deine Ketten haften: du fährst steile Wände hoch.', up: ['fährt Steilwände hoch'], down: [], f: (s) => { s.climb += 1; } },
  { id: 'schub', name: 'Seitenschub', cat: 'move', rar: 'c', d: 'Beim Springen schießt du in Fahrtrichtung nach vorne.', up: ['Sprung mit Seitwärts-Schub'], down: [], f: (s) => { s.dash += 1; } },
  { id: 'stampf', name: 'Stampfer', cat: 'move', rar: 'r', d: 'Landest du nach einem hohen Sprung, kracht der Boden in einer Explosion.', up: ['Explosion beim Landen'], down: [], f: (s) => { s.stomp += 1; } },
  { id: 'trampo', name: 'Trampolinketten', cat: 'move', rar: 'c', d: 'Nach jeder Landung federst du wieder hoch.', up: ['hüpft beim Landen', '+10 % Tempo'], down: [], f: (s) => { s.bouncy += 1; s.speed *= 1.1; } },
  { id: 'feder2', name: 'Federleicht', cat: 'move', rar: 'c', d: 'Dein Panzer spürt kaum Schwerkraft und schwebt lange.', up: ['−45 % Schwerkraft'], down: ['−10 % Leben'], f: (s) => { s.tgrav *= 0.55; s.hp *= 0.9; } },
  { id: 'rueck', name: 'Rückstoßfahrt', cat: 'move', rar: 'r', d: 'Jeder Schuss schleudert dich nach hinten. Schieß nach unten und du fliegst!', up: ['Schüsse geben Rückstoß', '+15 % Schaden'], down: [], f: (s) => { s.recoil += 1; s.dmg *= 1.15; } },
  { id: 'blinz', name: 'Blinzeln', cat: 'move', rar: 'e', d: 'In der Luft nochmal springen = du teleportierst dich ein Stück weiter (alle 3 s).', up: ['Kurz-Teleport'], down: [], f: (s) => { s.blink += 1; } },
  { id: 'adren', name: 'Adrenalin', cat: 'move', rar: 'r', d: 'Nach einem Abschuss bist du 4 Sekunden lang rasend schnell.', up: ['nach Abschuss: Tempo + Feuerrate'], down: [], f: (s) => { s.adren += 1; } },
  { id: 'riese', name: 'Riesenpanzer', cat: 'move', rar: 'r', d: 'Doppelt so viel Panzer, aber ein großes Ziel.', up: ['Leben ×2', '+20 % Schaden'], down: ['45 % größer', '−25 % Tempo'], f: (s) => { s.size *= 1.45; s.hp *= 2; s.dmg *= 1.2; s.speed *= 0.75; } },
  { id: 'feuerspur', name: 'Feuerspur', cat: 'move', rar: 'r', d: 'Hinter deinen Ketten brennt der Boden. Wer reinfährt, verbrennt.', up: ['brennende Spur'], down: [], f: (s) => { s.trail += 1; } },
  // Waffe
  { id: 'zwilling', name: 'Zwillingsrohr', cat: 'gun', rar: 'c', d: 'Zwei Kugeln fliegen nebeneinander aus dem Rohr.', up: ['+1 Kugel daneben'], down: ['−25 % Schaden pro Kugel'], f: (s) => { s.twin += 1; s.dmg *= 0.75; } },
  { id: 'salve', name: 'Dreiersalve', cat: 'gun', rar: 'r', d: 'Jeder Schuss feuert drei Kugeln kurz hintereinander.', up: ['+2 Kugeln pro Schuss'], down: ['−35 % Schaden', '−20 % Feuerrate'], f: (s) => { s.burst += 2; s.dmg *= 0.65; s.shotGap *= 1.2; } },
  { id: 'praezi', name: 'Präzisionslauf', cat: 'gun', rar: 'c', d: 'Pfeilschnelle Kugeln, die hart treffen.', up: ['+80 % Kugeltempo', '+40 % Schaden'], down: ['−1 Schuss im Magazin'], f: (s) => { s.bspeed *= 1.8; s.dmg *= 1.4; s.mag = Math.max(1, s.mag - 1); } },
  { id: 'kurbel', name: 'Kurbelkanone', cat: 'gun', rar: 'r', d: 'Je länger du den Abzug hältst, desto schneller schießt du.', up: ['Feuerrate steigt bis ×3', '+5 Schuss'], down: ['−20 % Schaden'], f: (s) => { s.spin += 1; s.mag += 5; s.dmg *= 0.8; } },
  { id: 'heck', name: 'Heckkanone', cat: 'gun', rar: 'c', d: 'Jeder Schuss feuert auch eine Kugel nach hinten.', up: ['+1 Kugel nach hinten'], down: [], f: (s) => { s.back += 1; } },
  { id: 'hochbogen', name: 'Mörserlauf', cat: 'gun', rar: 'c', d: 'Schwere Granaten in hohem Bogen, die mächtig einschlagen.', up: ['+50 % Schaden', 'größere Explosion'], down: ['mehr Schwerkraft', '−20 % Kugeltempo'], f: (s) => { s.grav *= 1.6; s.bspeed *= 0.8; s.dmg *= 1.5; s.exR *= 1.3; } },
  { id: 'letzte', name: 'Letzte Kugel', cat: 'gun', rar: 'c', d: 'Die letzte Kugel im Magazin macht dreifachen Schaden.', up: ['letzte Kugel ×3'], down: [], f: (s) => { s.lastShot += 1; } },
  { id: 'erst', name: 'Erstschlag', cat: 'gun', rar: 'c', d: 'Der erste Schuss nach dem Nachladen trifft fast doppelt so hart.', up: ['erster Schuss +80 %'], down: [], f: (s) => { s.firstShot += 1; } },
  { id: 'gurt', name: 'Endlosgurt', cat: 'gun', rar: 'r', d: 'Nie mehr nachladen. Dafür etwas langsamer feuern.', up: ['unendliche Munition'], down: ['−35 % Feuerrate'], f: (s) => { s.belt = 1; s.shotGap *= 1.5; } },
  { id: 'ladeknall', name: 'Nachladeknall', cat: 'gun', rar: 'r', d: 'Wenn dein Magazin voll ist, explodiert eine Druckwelle um dich herum.', up: ['Explosion beim Nachladen'], down: [], f: (s) => { s.reloadBlast += 1; } },
  // Geschoss
  { id: 'kugel', name: 'Kanonenkugel', cat: 'shot', rar: 'c', d: 'Riesige, langsame Eisenkugeln.', up: ['Kugeln ×3 so groß', '+40 % Schaden'], down: ['−30 % Kugeltempo'], f: (s) => { s.brad *= 3; s.dmg *= 1.4; s.bspeed *= 0.7; } },
  { id: 'zickzack', name: 'Zickzack', cat: 'shot', rar: 'c', d: 'Kugeln schlängeln sich durch die Luft und sind schwer auszuweichen.', up: ['Schlangenflug', '+10 % Schaden'], down: [], f: (s) => { s.wave += 1; s.dmg *= 1.1; } },
  { id: 'durch', name: 'Durchschuss', cat: 'shot', rar: 'r', d: 'Kugeln fliegen durch Panzer hindurch und treffen den nächsten.', up: ['durchschlägt 2 Panzer'], down: [], f: (s) => { s.pierce += 2; } },
  { id: 'wrap', name: 'Weltreise', cat: 'shot', rar: 'c', d: 'Kugeln, die links rausfliegen, kommen rechts wieder rein.', up: ['Kugeln wechseln die Seite'], down: [], f: (s) => { s.wrap += 2; } },
  { id: 'bumerang', name: 'Bumerang', cat: 'shot', rar: 'r', d: 'Kugeln kehren um und fliegen zu dir zurück. Sie treffen dich nie.', up: ['Kugeln kommen zurück'], down: [], f: (s) => { s.boomer += 1; } },
  { id: 'spalt', name: 'Spaltkugel', cat: 'shot', rar: 'r', d: 'Mitten im Flug teilt sich jede Kugel in drei.', up: ['teilt sich in 3'], down: ['−40 % Schaden pro Teil'], f: (s) => { s.midsplit += 1; } },
  { id: 'blei', name: 'Bleikugeln', cat: 'shot', rar: 'c', d: 'Schwere Kugeln fallen schnell, stoßen aber gewaltig.', up: ['+35 % Schaden', 'Rückstoß ×2'], down: ['Schwerkraft ×2,2'], f: (s) => { s.grav *= 2.2; s.knock *= 2; s.dmg *= 1.35; } },
  { id: 'haft', name: 'Haftbombe', cat: 'shot', rar: 'r', d: 'Kugeln kleben, wo sie treffen, und explodieren nach 1 Sekunde viel stärker.', up: ['klebt', '+60 % Schaden'], down: ['explodiert verzögert'], f: (s) => { s.sticky += 1; } },
  { id: 'schwarm', name: 'Schwarmgeschoss', cat: 'shot', rar: 'e', d: 'Jeder Schuss lässt drei kleine Suchpfeile frei.', up: ['+3 Suchpfeile'], down: [], f: (s) => { s.swarm += 1; } },
  { id: 'zeit', name: 'Zeitzünder', cat: 'shot', rar: 'c', d: 'Kugeln hüpfen über den Boden und explodieren nach 1,5 s viel größer.', up: ['+40 % Schaden', 'Explosion +60 %'], down: ['explodiert erst nach Zeit'], f: (s) => { s.fuse += 1; } },
  { id: 'komet', name: 'Kometenschweif', cat: 'shot', rar: 'r', d: 'Kugeln ziehen eine Feuerspur, die alles darunter verbrennt.', up: ['Feuerschweif'], down: [], f: (s) => { s.comet += 1; } },
  { id: 'schwaech', name: 'Schwächungstinte', cat: 'shot', rar: 'c', d: 'Getroffene Gegner machen 3 Sekunden lang weniger Schaden.', up: ['Gegner −35 % Schaden'], down: [], f: (s) => { s.weaken += 1; } },
  { id: 'saeure', name: 'Rostsäure', cat: 'shot', rar: 'c', d: 'Getroffene Gegner nehmen 3 Sekunden lang mehr Schaden.', up: ['Gegner +30 % Schaden erhalten'], down: [], f: (s) => { s.shred += 1; } },
  { id: 'blend', name: 'Blendkugel', cat: 'shot', rar: 'r', d: 'Getroffene Gegner sind geblendet: ihr Rohr zittert wild.', up: ['Gegner zielen schlecht'], down: [], f: (s) => { s.blind += 1; } },
  { id: 'klecks', name: 'Tintenklecks', cat: 'shot', rar: 'c', d: 'Einschläge hinterlassen klebrige Tinte, die Gegner bremst.', up: ['Tintenpfütze bremst'], down: [], f: (s) => { s.puddle += 1; } },
  { id: 'magnetkugel', name: 'Magnetkugel', cat: 'shot', rar: 'c', d: 'Getroffene Gegner werden zu dir hergezogen.', up: ['zieht Gegner heran'], down: [], f: (s) => { s.pull += 1; } },
  // Explosion
  { id: 'feuerwerk', name: 'Feuerwerk', cat: 'boom', rar: 'r', d: 'Explosionen sprühen bunte Raketen, die noch einmal knallen.', up: ['+6 Mini-Raketen'], down: [], f: (s) => { s.firework += 1; } },
  { id: 'lava', name: 'Lavaherz', cat: 'boom', rar: 'r', d: 'Einschläge hinterlassen einen brodelnden Lavasee.', up: ['Lava am Einschlag'], down: [], f: (s) => { s.lava += 1; } },
  { id: 'beben', name: 'Erdbeben', cat: 'boom', rar: 'r', d: 'Explosionen lassen den Boden beben und Gegner hochhüpfen.', up: ['Beben um den Einschlag'], down: [], f: (s) => { s.quake += 1; } },
  { id: 'loch', name: 'Schwarzes Loch', cat: 'boom', rar: 'e', d: 'Einschläge öffnen einen Sog, der alles anzieht, bevor er platzt.', up: ['Sog + zweite Explosion'], down: [], f: (s) => { s.hole += 1; } },
  { id: 'huegel', name: 'Erdwerfer', cat: 'boom', rar: 'c', d: 'Statt Krater wirft jeder Einschlag einen Erdhügel auf.', up: ['baut Hügel', '+10 % Schaden'], down: ['keine Krater'], f: (s) => { s.mound += 1; s.dmg *= 1.1; } },
  { id: 'kettenr', name: 'Kettenreaktion', cat: 'boom', rar: 'e', d: 'Wer durch dich zerstört wird, explodiert in einer gewaltigen Kettenreaktion.', up: ['Riesen-Explosion bei Abschuss'], down: [], f: (s) => { s.chainKill += 1; } },
  { id: 'gewitter', name: 'Gewitter', cat: 'boom', rar: 'r', d: 'Jede Explosion schickt einen Blitz zum nächsten Gegner.', up: ['Blitz aus jeder Explosion'], down: [], f: (s) => { s.storm += 1; } },
  { id: 'frost', name: 'Frostknall', cat: 'boom', rar: 'c', d: 'Alle in der Explosion frieren an und werden langsam.', up: ['Explosion verlangsamt'], down: [], f: (s) => { s.frostBoom += 1; } },
  { id: 'sog', name: 'Implosion', cat: 'boom', rar: 'c', d: 'Explosionen ziehen Gegner an, statt sie wegzuschleudern.', up: ['zieht in die Explosion'], down: [], f: (s) => { s.suck += 1; } },
  { id: 'mega', name: 'Megabombe', cat: 'boom', rar: 'e', d: 'Jeder fünfte Schuss ist eine riesige Bombe.', up: ['jeder 5. Schuss ×2,5 Schaden', 'Explosion ×3'], down: [], f: (s) => { s.mega += 1; } },
  // Schutz
  { id: 'dornen', name: 'Dornenpanzer', cat: 'def', rar: 'c', d: 'Wer dich trifft, bekommt einen Teil des Schadens zurück.', up: ['30 % Schaden zurück'], down: [], f: (s) => { s.thorns += 1; } },
  { id: 'ersatz', name: 'Ersatzpanzerung', cat: 'def', rar: 'c', d: 'Eine zusätzliche Panzerschicht fängt die ersten 40 Schaden ab.', up: ['+40 Panzerung'], down: [], f: (s) => { s.armor += 1; } },
  { id: 'wendig', name: 'Wendigkeit', cat: 'def', rar: 'r', d: 'Manche Treffer gehen einfach daneben.', up: ['20 % Ausweichen'], down: [], f: (s) => { s.dodge += 1; } },
  { id: 'still', name: 'Eingegraben', cat: 'def', rar: 'c', d: 'Wenn du stillstehst, nimmst du nur halben Schaden.', up: ['−50 % Schaden im Stand'], down: [], f: (s) => { s.still += 1; } },
  { id: 'wall', name: 'Schutzwall', cat: 'def', rar: 'r', d: 'Alle 7 Sekunden wächst ein Erdwall zwischen dir und dem nächsten Gegner.', up: ['automatischer Erdwall'], down: [], f: (s) => { s.wallUp += 1; } },
  { id: 'erstehilfe', name: 'Erste Hilfe', cat: 'def', rar: 'c', d: 'Jeder Abschuss heilt dich.', up: ['+35 Leben pro Abschuss'], down: [], f: (s) => { s.healKill += 1; } },
  { id: 'zaeh', name: 'Letzter Funke', cat: 'def', rar: 'r', d: 'Einmal pro Runde überlebst du einen tödlichen Treffer mit 1 Leben.', up: ['überlebt 1× mit 1 Leben'], down: [], f: (s) => { s.endure += 1; } },
  { id: 'spiegel', name: 'Spiegelschild', cat: 'def', rar: 'e', d: 'Alle 5 Sekunden prallt eine Kugel von dir ab und fliegt zurück.', up: ['wirft Kugeln zurück'], down: [], f: (s) => { s.mirror += 1; } },
  { id: 'anker', name: 'Ankerketten', cat: 'def', rar: 'c', d: 'Explosionen können dich kaum noch wegschleudern.', up: ['−70 % Rückstoß', '+20 % Leben'], down: [], f: (s) => { s.anchor += 1; s.hp *= 1.2; } },
  { id: 'wachstum', name: 'Wachstum', cat: 'def', rar: 'r', d: 'Jede Karte in deinem Deck gibt dir mehr Leben.', up: ['+10 Leben pro Karte'], down: [], f: (s) => { s.grow += 1; } },
  // Spezial
  { id: 'turm', name: 'Wachturm', cat: 'odd', rar: 'r', d: 'Zu Rundenbeginn baust du einen Turm, der auf Gegner schießt.', up: ['eigener Geschützturm'], down: [], f: (s) => { s.turret += 1; } },
  { id: 'drohne2', name: 'Kampfdrohne', cat: 'odd', rar: 'r', d: 'Eine kleine Drohne kreist um dich und schießt mit.', up: ['Drohne schießt mit'], down: [], f: (s) => { s.drone += 1; } },
  { id: 'zeitlupe', name: 'Zeitlupenfeld', cat: 'odd', rar: 'r', d: 'Gegnerische Kugeln werden in deiner Nähe ganz langsam.', up: ['bremst Kugeln um dich'], down: [], f: (s) => { s.slowfield += 1; } },
  { id: 'giftwolke', name: 'Giftwolke', cat: 'odd', rar: 'c', d: 'Wenn du getroffen wirst, steigt eine Giftwolke um dich auf.', up: ['Giftwolke bei Treffer'], down: [], f: (s) => { s.cloud += 1; } },
  { id: 'aura', name: 'Blutsauger-Aura', cat: 'odd', rar: 'e', d: 'Gegner in deiner Nähe verlieren ständig Leben, und du bekommst es.', up: ['saugt Leben in der Nähe'], down: [], f: (s) => { s.aura += 1; } },
  { id: 'krit', name: 'Glückstreffer', cat: 'odd', rar: 'c', d: 'Jede Kugel kann ein kritischer Treffer mit 2,5-fachem Schaden werden.', up: ['20 % kritische Treffer'], down: [], f: (s) => { s.crit += 1; } },
  { id: 'tarn', name: 'Tarnkappe', cat: 'odd', rar: 'r', d: 'Wenn du 1,5 Sekunden nicht schießt, wirst du fast unsichtbar.', up: ['unsichtbar ohne Schießen'], down: [], f: (s) => { s.cloak += 1; } },
  { id: 'abwurf', name: 'Bombenschacht', cat: 'odd', rar: 'r', d: 'In der Luft wirfst du ständig Bomben nach unten ab.', up: ['Bomben im Flug'], down: [], f: (s) => { s.dropper += 1; } },
  { id: 'ramm', name: 'Rammbock', cat: 'odd', rar: 'c', d: 'Fahr Gegner um: ein Zusammenstoß macht Schaden und schleudert sie weg.', up: ['Rammschaden', '+10 % Tempo'], down: [], f: (s) => { s.ram += 1; s.speed *= 1.1; } },
  { id: 'umkehr', name: 'Umkehrkugeln', cat: 'odd', rar: 'c', d: 'Deine Kugeln fallen nach oben statt nach unten.', up: ['Schwerkraft umgedreht', '+20 % Schaden'], down: [], f: (s) => { s.grav = -Math.abs(s.grav || 0.6) * 0.6; s.dmg *= 1.2; } },
  { id: 'kugelring', name: 'Kugelring', cat: 'odd', rar: 'e', d: 'Zwei Kugeln kreisen um dich, fangen Schüsse ab und rammen Gegner.', up: ['+2 Schutzkugeln'], down: [], f: (s) => { s.orbs += 2; } },
  { id: 'wunder', name: 'Wundertüte', cat: 'odd', rar: 'r', d: 'Jeder Schuss bekommt eine zufällige Überraschung.', up: ['Zufalls-Effekt pro Schuss'], down: [], f: (s) => { s.chaos += 1; } },
];
CARDS.push(...C2);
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
