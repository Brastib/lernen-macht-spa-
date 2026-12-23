// Pixel-Icons für den Erzbomber (ab 3.0): alle Symbole als 16×16-Pixelbilder, ein Stil mit den Voxel-Bomben und der Stadt.
// Jedes Icon ist ein 14×14-Raster (unten); der dunkle Umriss kommt automatisch dazu. Erz-Bilder und Gesichter entstehen aus Farben.
const PAL = { k: '#1b1f2a', w: '#ffffff', g: '#c3ccd8', G: '#8591a3', d: '#4d5768', r: '#ff5148', R: '#b8283a', o: '#ff9a2e', O: '#c9611a', y: '#ffd84a', Y: '#d99a1c', l: '#fff3b0', n: '#4fd672', N: '#259650',
  b: '#4fb3ff', B: '#2563c9', c: '#8ff0ff', C: '#2bb8c9', p: '#c39bff', P: '#7a4fd0', m: '#b0703e', M: '#6f4425', t: '#efcf9a', q: '#ff8fc0' };
const A = {
  bahn: '..rrrrrrrrrr..|.rrrrrrrrrrrr.|.rkkkkkkkkkkr.|.rkbbbkkbbbkr.|.rkbcbkkbcbkr.|.rkbbbkkbbbkr.|.rkkkkkkkkkkr.|.rrrrrrrrrrrr.|.ryyrrwwrryyr.|.rrrrrrrrrrrr.|.RRRRRRRRRRRR.|..GG......GG..|.GGGGGGGGGGGG.|GG..........GG',
  crown: '......yy......|......yy......|.yy..yyyy..yy.|.yy..ylly..yy.|..y..yyyy..y..|..yy.yyyy.yy..|..yyyylyyyyy..|..ylyyyyyyyY..|..ylyyrryyyY..|..ylyrrRRyyY..|..yyyyrRyyyY..|..YYYYYYYYYY..|..yyyyyyyyyy..|..YYYYYYYYYY..',
  sun: '......y.......|......y....y..|..y.......y...|...y.yyyy.....|....yllllY....|...yllllllY...|...yllllllYyy.|.yyyllllllY...|...yllllllY...|....yllllY....|.....YYYY.y...|...y.......y..|..y....y......|.......y......',
  moon: '....gwww......|..gwwwg.......|.gwwwg........|.wwwg.....y...|gwwwg....yly..|wwwwg.....y...|wwgwg.........|wwwwwg........|wwwwwwg.....g.|gwwgwwwgggwww.|.wwwwwwwwwwwg.|.gwwwwgwwwwg..|..gwwwwwwwg...|....gwwwg.....',
  flame: '......o.......|......oo......|.....ooo..o...|.....oooo.oo..|..o.oooooooo..|..oooooyoooo..|.ooooyyyyooo..|.oooyyyyyyooo.|.oooyylyyyooo.|.ooyylllyyyoo.|.ooyyllllyyoo.|..ooyllllyoo..|..Oooyllyooo..|....OOooOO....',
  news: '...rr....rr...|..r..r..r..r..|...rrr.rrr....|....rrrr......|.rrrrryyrrrrr.|.rRRRRyyRRRRr.|.rrrrryyrrrrr.|..bbbbyybbbb..|..bBBByyBBBb..|..bBBByyBBBb..|..bBBByyBBBb..|..bBBByyBBBb..|..bbbbyybbbb..|..............',
  wrench: '..gg....gg....|.gg......gg...|.gg......gg...|.ggg....ggg...|..gggggggg....|...gGGGGg.....|.....GG.......|.....rr.......|.....rr.......|.....rR.......|.....rR.......|.....rR.......|.....rR.......|.....RR.......',
  help: '....bbbbbb....|..bbbbbbbbbb..|.bbbbwwwwbbbb.|.bbbwwbbwwbbb.|bbbbwwbbwwbbbb|bbbbbbbbwwbbbb|bbbbbbbwwbbbbb|bbbbbbwwbbbbbb|bbbbbbwwbbbbbb|BbbbbbbbbbbbbB|.BbbbbwwbbbbB.|.BBbbbwwbbbBB.|..BBBBBBBBBB..|....BBBBBB....',
  snd: '..............|.....gg....b..|....ggg.....b.|...gggg..b..b.|gggggwg...b..b|gggggwg...b..b|gGGggwg.b.b..b|gGGggwg.b.b..b|gGGggwg...b..b|gggggwg...b..b|...gggg..b..b.|....ggg.....b.|.....gg....b..|..............',
  mute: '..............|.....GG.......|....GGG.......|...GGGG.......|GGGGGgG.rr..rr|GGGGGgG.rrrrrr|GddGGgG..rrrr.|GddGGgG...rr..|GddGGgG..rrrr.|GGGGGgG.rrrrrr|...GGGG.rr..rr|....GGG.......|.....GG.......|..............',
  cart: 'ww............|.ww...yy......|..w..yyyy.oo..|..wwwwyyyoooo.|..wrrrrrrrrrr.|..wrrwrrwrrwr.|...rrwrrwrrwr.|...rrrrrrrrrr.|...RRRRRRRRR..|...w..........|...wwwwwwwwww.|....kk....kk..|...kggk..kggk.|....kk....kk..',
  bag: '....MMMMMM....|...MM....MM...|..mmmmmmmmmm..|.mmmmmmmmmmmm.|.mmttttttttmm.|.mmmmmyymmmmm.|.MMMMMyyMMMMM.|.mmmmmmmmmmmm.|mmmmmmmmmmmmmm|mMmttttttttmMm|mMmtMMMMMMtmMm|mMmttttttttmMm|.mmmmmmmmmmmm.|..MMMMMMMMMM..',
  lock: '....gggggg....|...gg....gg...|...gG....Gg...|...gG....Gg...|...gG....Gg...|..yyyyyyyyyy..|.yylyyyyyyyyy.|.yyyyykkyyyyy.|.yyyykkkkyyyy.|.yyyyykkyyyyy.|.yyyyykkyyyyy.|.Yyyyykkyyyyy.|.YYYYYYYYYYYY.|..............',
  regen: '....ggggg.....|...ggwwgggg...|.ggggggggggg..|.gggggggggggg.|.GGGGGGGGGGGG.|..............|..o.....o..o..|..k..o..k..k..|.kkk.k.kkkkkk.|.krkkkkkrkkrk.|.kkkkrkkkkkkk.|....kkk..k.k..|.....k........|..............',
  bolt: '.......yyyy...|......yyyy....|.....yyyy.....|....yyly......|...yyyyyyyy...|..yyyylyyy....|......yyy.....|.....yyy......|.....yyyyyy...|....yyyyyy....|.......yy.....|......yy......|.....yy.......|....Yy........',
  find: '....YYYYYY....|..YYttttttYY..|.YttttRRttttY.|.YtttttrttttY.|YttttttrrttttY|YttttttrrttttY|YtRttttyttttRY|YttttggyttttRY|YttttggttttttY|YtttgtttttttttY|.YttgttttttttY.|.YttttRRttttY.|..YYttttttYY..|....YYYYYY....',
  radar: '....dddddd....|..ddNNNNNNdd..|.dNNNNNNNNnNd.|.dNNnnnnNnlNd.|dNNnNNNNnnNNNd|dNnNNNNnnNnNNd|dNnNNNnnNNnNNd|dNnNNNnNNNnNNd|dNnNNNNNNNnNNd|dNNnNNrNNnNNNd|.dNNnnnnnNNNd.|.dNNNNNNNNNNd.|..ddNNNNNNdd..|....dddddd....',
  rush: '......yy......|......yy......|.....yyyy.....|.....ylyy.....|yyyyyylyyyyyyy|.yyyylllyyyyy.|..yyylllyyyy..|...yyylyyyy...|...yyyyyyyy...|..yyyyyyyyyy..|..yyyyYYyyyy..|.yyyYY..YYyyy.|.yYY......YYy.|..............',
  reload: '.....bbbb..b..|...bbbbbbbbb..|..bbb....bbb..|.bb.....bbbb..|.bb...........|bbb...........|bb............|............BB|...........BBB|...........BB.|..BBBB.....BB.|..BBB....BBB..|..BBBBBBBBB...|..B..BBBB.....',
  pick: '....gggg......|..gggggggg....|.gg.....Ggg...|........mmgg..|.......mmm.gg.|......mmm..gg.|.....mmm....gg|....mmm.....gg|...mmm......gG|..mmm.......G.|.mmm..........|mmM...........|MM............|..............',
  gem: '..............|..cccwwccccc..|.ccwwwcccccCc.|cccwwccccccCCc|CCCCCCCCCCCCCC|.ccwccbbbbCCb.|.ccwccbbbbCCB.|..ccwcbbbbCB..|..ccwcbbbCCB..|...ccwbbbCB...|....ccbbCB....|.....cbbB.....|......bB......|..............',
  ok: '..............|............nn|...........nnn|..........nnn.|.........nnn..|nn......nnn...|nnn....nnn....|.nnn..nnn.....|..nnnnnn......|...nnnn.......|....NN........|..............|..............|..............',
  trophy: '..yyyyyyyyyy..|yyylyyyyyyyyyy|y.ylyyyyyyyY.y|y.ylyyyyyyyY.y|yyylyyyyyyyYyy|..ylyyyyyyyY..|...yyyyyyyY...|....yyyyyY....|.....yyYY.....|......yY......|......yY......|....mmmmmm....|...mMMMMMMm...|...mmmmmmmm...',
  blast: '......o.......|..o..oo..o....|..oo.oo.oo..o.|...oooooooooo.|...ooyyyyooo..|oooooylyyyooo.|.oooylllyyoooo|..ooylwllyooo.|.oooyllllyoo..|oooooyllyyooo.|..oooyyyyoooo.|.ooooooooo..o.|.o..oo.oo.....|.....o..o.....',
  ring: '....oooooo....|..oo......oo..|.o..........o.|.o...yyyy...o.|o...y....y...o|o..y......y..o|o..y..rr..y..o|o..y..rr..y..o|o..y......y..o|o...y....y...o|.o...yyyy...o.|.o..........o.|..oo......oo..|....oooooo....',
  stack: '..............|.....dd.......|....dddd..o...|...drrrrd.....|...dddddd.....|....dddd......|..dd....dd....|.dddd..dddd...|drrrrddrrrrd..|dddddddddddd..|.dddd..dddd...|mmmmmmmmmmmmm.|MMMMMMMMMMMMM.|..............',
  tag: '.......nnnnnn.|......nnnnwnn.|.....nnnnw.wn.|....nnnnnnwnn.|...nnnnnnnnnn.|..nnnllnnnnnn.|.nnnlnnlnnnn..|.nnnnllnnnnn..|nnnnlnnlnnn...|nnnnnllnnn....|.Nnnnnnnn.....|..NNnnnn......|....NNn.......|..............',
  clover: '...nnn..nnn...|..nnnnnnnnnn..|..nnlnnnnlnn..|..nnnnNNnnnn..|...nnnNNnnn...|.nnnnnnnnnnnn.|nnnnNNnnNNnnnn|nnlnnnnnnnnlnn|nnnnnnNNnnnnnn|.nnnnnNNnnnnn.|....nnNNnn....|.......NN.....|........NN....|.........NN...',
  chain: '..............|.pppppp.......|pp....pp......|p..pppppppp...|p..pp..p..pp..|pp.pp.pp...p..|.pppppp....p..|..p....PPPPPP.|..p...PP.PP.PP|..pp..P..PP..P|...PPPPPPPP..P|......PP....PP|.......PPPPPP.|..............',
  bot: '......yy......|......GG......|..gggggggggg..|.gggggggggggg.|.gkkkkkkkkkkg.|.gkcckkkkcckg.|bgkcckkkkcckgb|bgkkkkkkkkkkgb|.gkkccccccckg.|.ggggggggggGG.|..GGGGGGGGGG..|...dd....dd...|...dd....dd...|..............',
  user: '....mmmmmm....|...mmmmmmmm...|...mttttttm...|...ttttttt t..|...tkttttkt...|...tttttttt...|...tttRRttt...|....tttttt....|..bbbbttbbbb..|.bbbbbbbbbbbb.|.bbBbbbbbbBbb.|.bbBbbbbbbBbb.|.bbBbbbbbbBbb.|..............',
  swap: '..............|.........bb...|.........bbb..|.bbbbbbbbbbbb.|.bbbbbbbbbbbbb|.bbbbbbbbbbbb.|.........bbb..|...oo....bb...|..ooo.........|.oooooooooooo.|ooooooooooooo.|.oooooooooooo.|..ooo.........|...oo.........',
  chart: '..............|..........rr..|..........rr..|..........rR..|......yy..rR..|......yy..rR..|......yY..rR..|..nn..yY..rR..|..nn..yY..rR..|..nN..yY..rR..|..nN..yY..rR..|gggggggggggggg|GGGGGGGGGGGGGG|..............',
  coin: '....yyyyyy....|..yyllllyyyy..|.yylyyyyyyyYy.|.ylyyyYYyyyYy.|yylyyYYYYyyyYy|ylyyyYyyyyyyYy|ylyyyYyyyyyyYy|ylyyyYyyyyyyYy|ylyyyYyyyyyyYy|yylyyYYYYyyyYy|.yyyyyYYyyyYy.|.yyyyyyyyyyYy.|..YYyyyyyyYY..|....YYYYYY....',
  up: '..............|..............|......ww......|.....wwww.....|....wwwwww....|...wwwwwwww...|..wwww..wwww..|.wwww....wwww.|.gww......wwg.|.gg........gg.|..............|..............|..............|..............',
  down: '..............|..............|..............|.gg........gg.|.gww......wwg.|.wwww....wwww.|..wwww..wwww..|...wwwwwwww...|....wwwwww....|.....wwww.....|......ww......|..............|..............|..............',
  plus: '..............|.....wwww.....|.....wwww.....|.....wwww.....|.....wwww.....|.wwwwwwwwwwww.|.wwwwwwwwwwww.|.wwwwwwwwwwww.|.ggggwwwwgggg.|.....wwww.....|.....wwww.....|.....wwww.....|.....gggg.....|..............',
  minus: '..............|..............|..............|..............|..............|.wwwwwwwwwwww.|.wwwwwwwwwwww.|.wwwwwwwwwwww.|.gggggggggggg.|..............|..............|..............|..............|..............',
  x: '..............|.ww........ww.|.www......www.|..www....www..|...www..www...|....wwwwww....|.....wwww.....|.....wwww.....|....wwwwww....|...www..www...|..www....www..|.www......www.|.gg........gg.|..............',
  layers: '......nn......|....nnnnnn....|..nnnnnnnnnn..|nnnnnnnnnnnnnn|mmnnnnnnnnnnmm|.mmmmnnnnmmmm.|MMmmmmmmmmmmMM|.MMmmmmmmmmMM.|ggMMmmmmmmMMgg|.gggMMmmMMggg.|GGgggggggggGGG|.GGGgggggGGGG.|...GGGggGGG...|.....GGGG.....',
  target: '......rr......|....rrrrrr....|..rrr.rr.rrr..|..r...rr...r..|.rr...rr...rr.|.r..........r.|rrrrr..w.rrrrr|rrrrr.w..rrrrr|.r..........r.|.rr...rr...rr.|..r...rr...r..|..rrr.rr.rrr..|....rrrrrr....|......rr......',
  wave: '..............|..............|......o.......|......o....o..|..o..ooo...o..|..o..o.o..oo..|.oo..o.o..o.o.|oo.ooo.oo.o.oo|.........oo...|mmmmmmmmmmmmmm|mmMmmmmMmmmMmm|MmmmMMmmmMmmmM|MMMMMMMMMMMMMM|..............',
  bell: '......yy......|.....yyyy.....|....ylyyyy....|...ylyyyyyy...|...ylyyyyyy...|...ylyyyyYy...|...ylyyyyYy...|...yyyyyyYy...|..yyyyyyyyYy..|.yyyyyyyyyyYy.|yyyyyyyyyyyyyy|YYYYYYYYYYYYYY|.....oooo.....|......OO......',
  cam: '..............|....gggg......|...gggggg.....|gggggggggggggg|ggrgGkkkkGgggg|ggggkkbbkkgggg|gGGkkbbcbkkGGg|gGGkbbcwbbkGGg|gGGkbbbbbbkGGg|gGGkkbbbbkkGGg|ggggkkbbkkgggg|ggggGkkkkGgggg|GGGGGGGGGGGGGG|..............',
  menu: '..............|..............|..............|..............|..............|.www.www..www.|.www.www..www.|.www.www..www.|.ggg.ggg..ggg.|..............|..............|..............|..............|..............',
  drill: '....rrrrrr....|...rRRRRRRr...|...yykkyyky...|...kyykkyyk...|..gggggggggg..|..GGGGGGGGGG..|...gwgggGGG...|...GGGwggGG...|....gGGGwg....|....gwgGGG....|.....GGwg.....|.....gwGG.....|......Gg......|......w.......',
  hunt: 'cc............|cccc..........|.cwc......yy..|.cccmm...yyyy.|...mmmm..yYyy.|....mmmm..yy..|.....mMmm.....|......mmmm....|..pp...mMmm...|.pppp...mmmm..|.pPpp....mgGg.|..pp.....ggGGg|..........gGGg|...........gg..',
  magnet: '.rrrr....bbbb.|.rrrr....bbbb.|.gggg....gggg.|.wwww....wwww.|.rrrr....bbbb.|.rrrr....bbbb.|.rrrr....bbbb.|.rrrr....bbbb.|.rrrrr..bbbbb.|.RrrrrrbbbbbB.|..RrrrrbbbbB..|...RRrrbbBB...|.....RRBB.....|..............',
  moles: '.rr........rr.|rrrr......rrrr|gwgG......gwgG|gwgG..rr..gwgG|.gG..rrrr..gG.|.gG..gwgG..gG.|..g..gwgG...g.|......gG......|......gG......|.......g......|..m....m...m..|.mMmmmmmMmmmm.|mmmmMmmmmmmMmm|MMMMMMMMMMMMMM',
  depth: '..nnnnnnnnnn..|..mmmmmmmmmm..|..mmm....mmm..|..mmm.ww.mmm..|..mMm.ww.mMm..|..mmm.ww.mmm..|..GGG.ww.GGG..|..GGGwwwwGGG..|..GdGwwwwGdG..|..GGG.ww.GGG..|..ddd....ddd..|..ddddccdddd..|..dddcwccddd..|..ddddccdddd..',
  heat: '.....gggg.....|.....gwkg.....|.....gwkg.....|.....gwkgr....|.....gwkg.....|.....gwrgrr...|.....gwrg.....|.....gwrgr....|.....gwrg.....|....ggrrgg....|...gwrrrrgg...|...grrrrrrg...|...grrrrrrg...|....gggggg....',
  box: '..............|..MMMMMMMMMM..|.MmmmmYYmmmmM.|.MmmmmYYmmmmM.|.MmmmmYYmmmmM.|.MMMMMYYMMMMM.|.YYYYYyyYYYYY.|.MmmmmpymmmmM.|.MmmmmYYmmmmM.|.MmmmmYYmmmmM.|.MmmmmYYmmmmM.|.MmmmmYYmmmmM.|.MMMMMMMMMMMM.|..............',
};
const cache = {};
const hx = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
// Raster (Farben je Pixel) → PNG-Adresse, mit automatischem Umriss
function bake(px, w, hgt, outline = '#0d1018') {
  const cv = document.createElement('canvas'); cv.width = w + 2; cv.height = hgt + 2; const g = cv.getContext('2d');
  if (outline) { g.fillStyle = outline; for (const k in px) { const [x, y] = k.split(',').map(Number); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!px[(x + a) + ',' + (y + b)]) g.fillRect(x + 1 + a, y + 1 + b, 1, 1); } }
  for (const k in px) { const [x, y] = k.split(',').map(Number); g.fillStyle = px[k]; g.fillRect(x + 1, y + 1, 1, 1); }
  return cv.toDataURL();
}
function rows(str, pal = PAL) { const px = {}; str.split('|').forEach((r, y) => [...r].slice(0, 14).forEach((c, x) => { if (pal[c]) px[x + ',' + y] = pal[c]; })); return px; }
export const iconURL = (k) => cache[k] || (cache[k] = bake(rows(A[k] || A.gem), 14, 14));
const wrap = (url, cls) => `<svg viewBox="0 0 16 16" class="${cls}"><image width="16" height="16" style="image-rendering:pixelated" href="${url}"/></svg>`;
export const pixIcon = (k, cls = 'eb-ui') => wrap(iconURL(k), cls);
export const hasIcon = (k) => !!A[k];
const mix = (c, t, f) => '#' + hx(c).map((q, i) => Math.round(q + (hx(t)[i] - q) * f).toString(16).padStart(2, '0')).join('');
// Erz-Brocken in der Farbe des Erzes: Gestein mit Kristallen
const ORE = '..............|.....hh.......|....hccc..hh..|....cccs.hccs.|..hhcccs.cccs.|.hccscss.cccs.|.cccscsshcssG.|.cccsGGccsGGG.|.GcsGGGGcGGGd.|GGGGhhGGGGGGdd|GGGhccsGGGGddd|dGGcccsGGddddd|.dddcsddddddd.|..dddddddddd..';
export function oreURL(c) { const id = 'ore' + c; return cache[id] || (cache[id] = bake(rows(ORE, { G: '#7d8492', d: '#555c6a', c, h: mix(c, '#ffffff', 0.55), s: mix(c, '#000000', 0.32) }), 14, 14)); }
// Gesichter der Figuren: gleiche Pixel-Köpfe wie in der Stadt. o: { skin, hair, shirt, bg, cap, glasses, beard, hood, fedora, mean }
export function faceSvg(o) {
  const px = {}, R = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px[i + ',' + j] = c; };
  R(0, 0, 14, 14, o.bg); R(0, 0, 14, 1, mix(o.bg, '#ffffff', 0.12));
  R(2, 11, 10, 3, o.shirt); R(2, 11, 1, 3, mix(o.shirt, '#000000', 0.2)); R(11, 11, 1, 3, mix(o.shirt, '#000000', 0.2)); R(5, 10, 4, 2, mix(o.skin, '#000000', 0.18));
  R(3, 3, 8, 8, o.skin); R(2, 6, 1, 2, o.skin); R(11, 6, 1, 2, o.skin); R(3, 10, 8, 1, mix(o.skin, '#000000', 0.12));
  R(3, 2, 8, 2, o.hair); R(3, 4, 1, 2, o.hair); R(10, 4, 1, 2, o.hair);
  for (const x of [4, 8]) { R(x, 6, 2, 2, '#ffffff'); R(x + (x < 6 ? 1 : 0), 6, 1, 2, '#20222a'); R(x, 5, 2, 1, mix(o.hair, '#000000', 0.2)); }
  if (o.mean) { R(4, 5, 1, 1, o.skin); R(9, 5, 1, 1, o.skin); R(5, 6, 1, 1, mix(o.hair, '#000000', 0.2)); R(8, 6, 1, 1, mix(o.hair, '#000000', 0.2)); R(5, 9, 4, 1, '#8a3a34'); } else { R(5, 8, 4, 1, '#a8524a'); R(5, 9, 4, 1, mix(o.skin, '#000000', 0.06)); }
  if (o.cap) { R(3, 1, 8, 3, '#e0483c'); R(3, 4, 9, 1, '#a83229'); R(6, 2, 2, 1, '#ffffff'); }
  if (o.glasses) { R(3, 5, 4, 1, '#1d1f26'); R(7, 5, 4, 1, '#1d1f26'); R(3, 8, 4, 1, '#1d1f26'); R(7, 8, 4, 1, '#1d1f26'); R(3, 6, 1, 2, '#1d1f26'); R(6, 6, 2, 1, '#1d1f26'); R(10, 6, 1, 2, '#1d1f26'); if (o.dark) { R(4, 6, 2, 2, '#30343f'); R(8, 6, 2, 2, '#30343f'); } }
  if (o.beard) { R(3, 8, 8, 3, o.beard); R(4, 11, 6, 2, o.beard); R(5, 13, 4, 1, mix(o.beard, '#000000', 0.2)); R(6, 9, 2, 1, '#8a3a34'); }
  if (o.hood) { R(3, 1, 8, 3, o.hood); R(4, 0, 5, 1, mix(o.hood, '#ffffff', 0.15)); R(2, 3, 1, 5, o.hood); R(11, 3, 1, 5, o.hood); }
  if (o.helm) { R(3, 1, 8, 3, '#ffb81f'); R(4, 0, 6, 1, '#ffb81f'); R(6, 0, 2, 3, '#ffe08a'); R(2, 3, 10, 1, '#e09a10'); }
  if (o.fedora) { R(4, 0, 6, 3, '#23252e'); R(1, 3, 12, 1, '#15161b'); R(4, 2, 6, 1, '#8a1020'); }
  if (o.suit) { R(5, 11, 4, 3, '#f4f4f2'); R(6, 11, 2, 3, '#a8142a'); }
  return wrap(bake(px, 14, 14), 'eb-av');
}

const css = (c, f) => mix(c, f < 0 ? '#000000' : '#ffffff', Math.abs(f));
// Block-Bild einer Mine (Oberfläche + Seite) für das HUD
export function blockURL(top, side) { const id = 'bl' + top + side; if (cache[id]) return cache[id]; const px = {}; for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) { const n = ((x * 7 ^ y * 13) * 31 >>> 2) % 5, c = y < 5 || (y === 5 && n > 1) ? top : side; px[x + ',' + y] = css(c, (n - 2) * 0.06 + (x === 0 || y === 0 ? 0.14 : 0) - (x === 13 || y === 13 ? 0.18 : 0)); } return (cache[id] = bake(px, 14, 14)); }
// Pixel-Landschaft für die Minen-Karten im Shop
export function mineURL(id0, sky, top, side, stone, ores) {
  const id = 'mine' + id0; if (cache[id]) return cache[id]; const W = 72, H = 26, px = {}, h = (x) => Math.round(13 + Math.sin(x * 0.13 + id0 * 1.7) * 2.6 + Math.sin(x * 0.31 + id0) * 1.6), rnd = (x, y) => { const q = Math.sin(x * 12.98 + y * 78.23 + id0 * 3.1) * 43758.5; return q - Math.floor(q); };
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const g = h(x), n = rnd(x, y); let c;
    if (y < g) { c = mix(sky[0], sky[1], Math.floor(y / g * 5) / 5); const f = Math.round(8 + Math.sin(x * 0.09 + id0 * 2) * 3); if (y >= f) c = mix(c, stone, 0.28); if (Math.hypot(x - 58, y - 5) < 3.2) c = mix(sky[1], '#ffffff', 0.7); }
    else { const d = y - g; c = d < 2 ? top : d < 5 ? side : stone; c = css(c, (n - 0.5) * 0.18); if (d > 4 && rnd(x >> 1, y >> 1) > 0.9) c = css(ores[(x >> 1) % ores.length], (n - 0.4) * 0.3); }
    px[x + ',' + y] = c;
  }
  return (cache[id] = bake(px, W, H, null));
}
