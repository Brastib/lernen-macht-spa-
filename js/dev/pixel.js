// Pixel-Bilder für Roboter-Mine, Bosse und Spiele-Studio. Ein Bild = { g: Größe, f: [Einzelbild, …] };
// jedes Einzelbild ist ein Text mit g*g Zeichen: „.“ = durchsichtig, sonst eine Farbe aus FARBEN (0–9, a–v).
export const FARBEN = ['#12131c', '#2b2f44', '#4a5170', '#7d87a8', '#b4bdd6', '#ffffff', '#5a2f1e', '#8a4f2b', '#c08043', '#e8bf86', '#f7dfc0', '#7a1f2b', '#d33a3a', '#ff7a5c', '#c4571b', '#f7902d',
  '#ffce4a', '#fff1a0', '#1d5a3a', '#35a04e', '#8ddc5c', '#125a66', '#1fa3a0', '#7ceadb', '#1e3a8a', '#3a74e0', '#7cc0ff', '#4a2478', '#8b46c9', '#d59af5', '#b83280', '#ff92c2'];
export const ZEICHEN = '0123456789abcdefghijklmnopqrstuv';
export const leer = (g) => '.'.repeat(g * g);
const RGB = Object.fromEntries(FARBEN.map((f, i) => [ZEICHEN[i], [1, 3, 5].map((n) => parseInt(f.slice(n, n + 2), 16))]));

const speicher = new Map();
// Einzelbild → Canvas in Originalgröße (gemerkt)
export function leinwand(text, g) {
  let c = speicher.get(text); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = g;
  const x = c.getContext('2d'), d = x.createImageData(g, g);
  for (let i = 0; i < g * g; i++) { const f = RGB[text[i]]; if (f) { d.data[i * 4] = f[0]; d.data[i * 4 + 1] = f[1]; d.data[i * 4 + 2] = f[2]; d.data[i * 4 + 3] = 255; } }
  x.putImageData(d, 0, 0);
  if (speicher.size > 600) speicher.clear();
  speicher.set(text, c); return c;
}
// Einzelbild als scharfes <canvas> in CSS-Pixeln
export function zeigeBild(bild, px, nr = 0) {
  const c = document.createElement('canvas'), k = Math.max(1, Math.round((px * Math.min(3, devicePixelRatio || 1)) / bild.g)); c.width = c.height = bild.g * k; c.style.width = c.style.height = px + 'px'; c.setAttribute('aria-hidden', 'true');
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(leinwand(bild.f[nr], bild.g), 0, 0, c.width, c.height); return c;
}
// Belegter Bereich in Pixeln: [links, oben, breit, hoch]; daraus wird die Kollisionsgröße
export function umriss(text, g) {
  let l = g, o = g, r = -1, u = -1;
  for (let i = 0; i < g * g; i++) if (text[i] !== '.') { const x = i % g, y = (i / g) | 0; l = Math.min(l, x); r = Math.max(r, x); o = Math.min(o, y); u = Math.max(u, y); }
  return r < 0 ? [0, 0, g, g] : [l, o, r - l + 1, u - o + 1];
}

const G = 16, mitte = (s) => { const z = s.trim().split(/\s+/); return z.map((h) => h + [...h].reverse().join('')).join(''); }, ganz = (s) => s.trim().split(/\s+/).join('');
const tausch = (t, von, nach) => [...t].map((c) => { const i = von.indexOf(c); return i < 0 ? c : nach[i]; }).join('');
const b = (...f) => ({ g: G, f });
// Flächen mit etwas Unregelmäßigkeit, immer gleich (kein Zufall bei jedem Start)
const flaeche = (fn) => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; let t = ''; for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) t += fn(x, y, r()); return t; };
const auf = (grund, oben) => [...grund].map((c, i) => (oben[i] === '.' ? c : oben[i])).join('');

const ROBO = mitte('........ .......g .......2 ...11111 ..144444 ..14nnnn ..14n0nn ..14nnnn ..144444 ...11111 .1.13333 131133gg 13113333 .1.11111 ...122.. ...111..');
const ROBO2 = mitte('.......g .......2 ...11111 ..144444 ..14nnnn ..14n0nn ..14nnnn ..144444 ...11111 .1.13333 131133gg 13113333 .1.11111 ...122.. ...122.. ...111..');
const HELD = ganz('................ .....66666...... ....6777776..... ....67aaaa6..... ....6a0aa0...... ....aaaaaa...... .....aaaa....... ....pppppp...... ...pppppppp..... ...appggppa..... ...a.pppp.a..... .....oooo....... .....o..o....... .....o..o....... ....66..66...... ................');
const HELD2 = ganz('................ .....66666...... ....6777776..... ....67aaaa6..... ....6a0aa0...... ....aaaaaa...... .....aaaa....... ....pppppp...... ...pppppppp..... ...appggpp.a.... ....appppa...... .....oooo....... ....oo..oo...... ...6o....o6..... ...6......66.... ................');
const SCHLEIM = mitte('........ ........ ........ ........ ........ ......ii ....iijj ...ijjjk ..ijjkkj ..ijjjjj .ijj55jj .ijj50jj .ijj55jj .ijjjjjj ..iiiiii ........');
const SCHLEIM2 = mitte('........ ........ ........ ........ ........ ........ ........ .....iii ...iijjk ..ijjkkj .ijj55jj ijjj50jj ijjj55jj ijjjjjjj .iiiiiii ........');
const FELS = flaeche((x, y, r) => (x === 0 || y === 0 ? '3' : x === 15 || y === 15 ? '1' : r < 0.12 ? '3' : r > 0.86 ? '1' : '2'));
const WAND = flaeche((x, y, r) => { const z = y >> 2, v = (x + (z % 2 ? 4 : 0)) % 8; return y % 4 === 3 || v === 7 ? '0' : y % 4 === 0 ? '2' : r > 0.9 ? '2' : '1'; });
const BODEN = flaeche((x, y, r) => (r < 0.06 ? '7' : r > 0.95 ? '0' : '6'));
const ERDE = flaeche((x, y, r) => (r < 0.1 ? '8' : r > 0.9 ? '6' : '7')), adern = (a, n) => ganz(`................ ...${n}${a}........... ..${n}${a}${a}........... ...${a}.......${n}${a}... .........${n}${a}${a}${a}... ..........${a}${a}.... ................ .....${n}${a}......... ....${n}${a}${a}${a}........ .....${a}${a}....${a}.... ...........${a}${a}... ..${a}.........${a}... ..${a}${a}....${n}${a}...... .......${n}${a}${a}...... ........${a}....... ................`);
const GRAS = flaeche((x, y, r) => (y < 3 ? (y === 0 ? 'k' : 'j') : y < 5 && r > (y === 3 ? 0.3 : 0.7) ? 'j' : r < 0.1 ? '8' : r > 0.9 ? '6' : '7'));
const LAVA = flaeche((x, y, r) => { const w = Math.sin(x * 0.8 + y * 0.5) + Math.sin(y * 0.9); return w > 0.9 ? 'g' : w > 0 ? 'f' : r > 0.85 ? 'c' : 'e'; }), LAVA2 = flaeche((x, y, r) => { const w = Math.sin(x * 0.8 + y * 0.5 + 1.6) + Math.sin(y * 0.9 + 0.8); return w > 0.9 ? 'g' : w > 0 ? 'f' : r > 0.85 ? 'c' : 'e'; });

export const BILDER = {
  robo: b(ROBO, ROBO2), held: b(HELD, HELD2), schleim: b(SCHLEIM, SCHLEIM2),
  fels: b(FELS), wand: b(WAND), boden: b(BODEN), erde: b(ERDE), gras: b(GRAS), lava: b(LAVA, LAVA2),
  erz: b(auf(FELS, adern('f', 'g'))), gold: b(auf(FELS, adern('g', 'h'))), diamant: b(auf(FELS, adern('n', '5'))),
  muenze: b(mitte('........ ........ ........ .....eee ....effg ...efggg ..efgghh ..efghhf ..efghhf ..efghhf ..efgghh ...efggg ....effg .....eee ........ ........'), mitte('........ ........ ........ ......ee .....eff .....efg ....efgh ....efgh ....efgh ....efgh ....efgh .....efg .....eff ......ee ........ ........')),
  stern: b(mitte('........ .......e .......g ......eg ......gg .....egg eeeeeggh .egggghh ..eggg0g ...egg0g ...egggg ...eggge ..eggge. ..egee.. ..ee.... ........')),
  herz: b(mitte('........ ........ ........ ...bbb.. ..bcccb. .bcddccb .bcdcccc .bcccccc .bcccccc ..bccccc ...bcccc ....bccc .....bcc ......bc .......b ........')),
  ziel: b(ganz('................ ...3............ ...3ccccc....... ...3ccccccc..... ...3cccccccc.... ...3ccccccc..... ...3ccccc....... ...3cc.......... ...3............ ...3............ ...3............ ...3............ ...3............ ...3............ .1111111........ ................')),
  lager: b(mitte('........ ........ ........ ...66666 ..677777 ..678888 .6666666 .678888g .67888gg .678888g .6788888 .6777777 .6666666 ........ ........ ........')),
  kiste: b(ganz('6666666666666666 6888888888888886 6877777777777786 6876888888886786 6877688888867786 6887768888677886 6888776886778886 6888877667788886 6888877667788886 6888776886778886 6887768888677886 6877688888867786 6876888888886786 6877777777777786 6888888888888886 6666666666666666')),
  schiff: b(mitte('.......4 .......5 ......45 ......45 ......4q ......4p .....44p .....445 .....445 ...c4445 ..cc4444 .ccc4443 .cc.4433 .c...333 ......ff .......g')),
  schuss: b(mitte('........ ........ ........ ........ ........ ......hh ......gh ......gh ......gh ......gh ......fg .......f ........ ........ ........ ........')),
  stachel: b(ganz('................ ................ ................ ................ ................ ................ ................ ..4....4....4... ..4....4....4... ..54...54...54.. .454..454..454.. .454..454..454.. .4543.4543.4543. 4554345543455433 4554345543455433 2222222222222222')),
  brocken: b(ganz('................ .....2222....... ...22333322..... ..2333443322.... ..2334443332.... .23333433312.... .23133333332.... .233333133321... .2333333333321.. ..233333331331.. ..133313333321.. ...13333333321.. ....1133332211.. ......111111.... ................ ................')),
  schluessel: b(ganz('................ ................ ................ ...eee.......... ..egfge......... .egf.fge........ .eg...geeeeeeee. .eg...ggggggggge .egf.fgeeegegee. ..egfge...e.e... ...eee.......... ................ ................ ................ ................ ................')),
  tuer: b(mitte('...66666 ..677777 .6778888 .6788888 .6788888 .6788888 .6788888 .6777777 .6777777 .6788888 .6788888 .67888gg .67888gg .6788888 .6788888 .6666666')),
  baum: b(mitte('........ .....iii ....ijjj ...ijjkk ..ijjkkj ..ijkkjj .ijjkjjj .ijjjjjj .ijjjjjk .iijjjjj ..iijjji ...iiii6 ......67 ......67 ......67 .....667')),
  wolke: b(ganz('................ ................ ................ .......444...... .....445554..... ....45555554.... ..4445555555444. .455555555555554 4555555555555555 4555555555555554 .44444444444444. ................ ................ ................ ................ ................')),
};
// ---------- Bosse: 7 Grundformen mal Farben, für jedes Kapitel einer ----------
const FORM = [
  '........ .1....11 .13..133 ..131333 ..133333 .1333344 .1355334 .1350333 .1355333 .1333333 .1333000 ..130505 ..133000 ...13333 ..133.13 ..11..11',
  '.....111 ...11333 ..133344 .1333444 .1335533 13355033 13355533 13333333 13330000 13305050 .1330000 .1333333 ..133333 .1331133 .131..13 .11...11',
  '1....... 13.....1 133...13 .1331133 .1333333 ..133344 ..135534 ..150534 ..135533 ...13333 ...13300 ....1305 .1111330 13333333 13311333 111..111',
  '........ ...11111 ..133344 .1334444 .1344444 13355544 13355043 13355543 13333333 .1333050 .1333000 ..133333 .1313131 13.13.13 1..13.13 ...1..1.',
  '......11 .....133 ..1.1334 .1311344 .1333333 ..135533 ..135033 .1133333 13313300 1331.130 .1313333 ..113333 ...13333 ..133113 ..131..1 ..111...',
  '11.....1 131...13 .1331133 ..133334 .1333444 .1355344 .1350334 .1355333 .1333333 ..130050 ..135000 ...13333 ....1333 .11..133 13311331 .1331111',
  '........ .1111111 .1333333 .1344444 .1355533 .1350033 .1355533 .1333333 .1300000 .1350505 .1300000 .1333333 .1111111 ..133.13 ..133.13 ..111.11'];
const BFARBE = ['ijk', 'opq', 'bcd', 'rst', 'lmn', '6eg', 'buv', '123'];
export const bossBild = (n) => { const F = FORM[n % FORM.length], c = BFARBE[(n * 3 + (n / 7 | 0)) % BFARBE.length]; return b(tausch(mitte(F), '134', c)); };
