# Erzbomber – Winter-Modelle (Weihnachten, Schnee). Nutzt die Bausteine aus city_voxel.py, baut aber eine eigene kleine Datei:
#   python3 tools/winter_voxel.py /tmp/winter.bin && gzip -9 -n -c /tmp/winter.bin > img/erz/winter.bin.gz
# x_… hängt an etwas dran (frei gesetzt, keine Grundfläche), wi_… steht am Boden. 'l:' leuchtet nur nachts, 'e:' immer.
import os, sys, struct, json
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'city_voxel.py'), encoding='utf8').read()
exec(src[:src.index('# ---------- Häuser ----------')].replace('DOORS[name] = DOORX[0]', 'pass'))
U = 1 / 16; WEISS, WS, GRUEN, GR2, ROT, ROT2, GOLD = 'f4f8ff', 'dfe8f6', '2f7a3f', '23633a', 'c8323a', '9c2430', 'e8b63a'
LICHT = ['l:ffd98a', 'l:ff6a5a', 'l:6ad0ff', 'l:8af08a', 'l:ff9ae0']
def M(name, box, f, u=U, **kw): v = V(u, *box); f(v); put(name, v, **kw)
def kugel(v, cx, cy, cz, r, c):
  v.fn(cx - r - v.u, cy - r - v.u, cz - r - v.u, cx + r + v.u, cy + r + v.u, cz + r + v.u, lambda x, y, z: c if (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < r * r else None)
def baum(name, h, r, u, n, stern=True, topf=False):
  v = V(u, -r - .5, 0, -r - .5, r + .5, h + 1.2, r + .5); y0 = h * .12; rs = random.Random(len(name) * 7 + n)
  if topf: v.box(-.35, 0, -.35, .35, y0 + .1, .35, 'a8523c')
  else: v.box(-.2 * h / 5, 0, -.2 * h / 5, .2 * h / 5, y0 + .5, .2 * h / 5, '6b4a30')
  def rad(y): t = (y - y0) / (h - y0); s = (t * 5) % 1; return max(u, r * (1 - t) * (1.02 - .3 * s) + u * .6)
  v.fn(-r - .3, y0, -r - .3, r + .3, h, r + .3, lambda x, y, z: (GRUEN if int((y - y0) / (h - y0) * 15) % 3 else GR2) if x * x + z * z < rad(y) ** 2 else None)
  for i in range(n):   # Lichter in einer Spirale, dazwischen Kugeln
    t = (i + .5) / n; y = y0 + .2 + t * (h - y0 - .5); a = i * 2.4; q = rad(y) + u * .5; x, z = math.cos(a) * q, math.sin(a) * q; k = 1 if u > .1 else 2
    c = LICHT[0] if i % 2 else [ROT, GOLD, 'l:ff6a5a', '4f8fd0'][i // 2 % 4]
    for dx in range(k):
      for dy in range(k):
        for dz in range(k): v.px(int(math.floor(x / u)) + dx, int(math.floor(y / u)) + dy, int(math.floor(z / u)) + dz, c)
  if stern:
    s = max(u, h * .035)
    for a, b in ((3, 1), (1, 3), (2, 2)): v.box(-s * a, h + s * 3 - s * b, -s, s * a, h + s * 3 + s * b, s, 'e:ffe27a')
  put(name, v)
baum('wi_baum', 9.0, 2.9, .125, 120); baum('wi_baum_m', 4.2, 1.4, .125, 44); baum('wi_baum_s', 2.4, .8, .125, 22, topf=True); baum('x_baum_auto', 1.5, .5, .125, 0, stern=False)
def kranz(name, c, schl):
  def f(v):
    for i in range(48):
      a = i / 48 * 2 * math.pi
      for q in (.34, .4, .46): v.box(math.cos(a) * q - .035, math.sin(a) * q - .035, 0, math.cos(a) * q + .06, math.sin(a) * q + .06, .125 if q == .4 else .0625, GRUEN if (i + int(q * 50)) % 3 else GR2)
    for i in range(8): a = i / 8 * 6.283 + .3; v.box(math.cos(a) * .4 - .03, math.sin(a) * .4 - .03, .06, math.cos(a) * .4 + .04, math.sin(a) * .4 + .04, .19, c[i % len(c)])
    v.box(-.16, -.5, .06, .16, -.36, .19, schl); v.box(-.14, -.66, .06, -.04, -.48, .125, schl); v.box(.04, -.66, .06, .14, -.48, .125, schl)
  M(name, (-.6, -.75, 0, .6, .6, .25), f)
kranz('x_kranz_a', [ROT], ROT); kranz('x_kranz_b', [GOLD, 'l:ffd98a'], GOLD); kranz('x_kranz_c', ['4f8fd0', WEISS], '4f8fd0')
def kette(name, cs, zapfen=0):   # 1 Block Lichterkette, Kabel hängt leicht durch
  def f(v):
    for i in range(16): x = -.5 + i * U; y = -.12 * math.sin((i + .5) / 16 * math.pi); v.box(x, y, 0, x + U, y + U, U, '2b3a30')
    for i in range(4):
      x = -.44 + i * .25; y = -.12 * math.sin((i * 4 + 1.5) / 16 * math.pi); n = [1, 4, 2, 6][i] if zapfen else 1
      for k in range(n): v.box(x, y - .125 - k * .11, 0, x + .125 * (1 if not zapfen else .5), y - k * .11, .125 if not zapfen else U, cs[(i + k) % len(cs)])
  M(name, (-.5, -.95, 0, .5, .2, .2), f)
kette('x_kette_w', ['l:ffd98a']); kette('x_kette_b', LICHT); kette('x_kette_e', ['l:cfeaff', 'l:a9d8ff'], 1); kette('x_kette_r', ['l:ff6a5a', 'l:fff0d0'])
def sternf(v):
  for a, b in ((.5, .09), (.09, .5), (.28, .28), (.38, .18), (.18, .38)): v.box(-a, -b, 0, a, b, .125, 'l:ffd060')
  v.box(-.12, -.12, .1, .12, .12, .2, 'l:fff4c8')
M('x_stern', (-.6, -.6, 0, .6, .6, .25), sternf)
def bogen(v):   # Schwibbogen
  v.box(-.8, 0, 0, .8, .09, .25, '8a5a32')
  for i in range(60): a = i / 59 * math.pi; v.box(math.cos(a) * .72 - .03, math.sin(a) * .62 + .06, .06, math.cos(a) * .72 + .05, math.sin(a) * .62 + .14, .19, '9c6a3c')
  for i in range(7): a = (i + .5) / 7 * math.pi; x, y = math.cos(a) * .72, math.sin(a) * .62 + .12; v.box(x - .03, y, .09, x + .04, y + .16, .16, WEISS); v.box(x - .03, y + .16, .09, x + .04, y + .26, .16, 'l:ffc860')
  v.box(-.12, .09, .06, .12, .4, .19, GRUEN)
M('x_bogen', (-.9, 0, 0, .9, 1.2, .3), bogen)
def girl(name, c1, c2):
  def f(v):
    for i in range(32): x = -1 + i * U; y = -.28 * math.sin((i + .5) / 32 * math.pi); v.box(x, y - .1, 0, x + U, y + .1, .19, GRUEN if i % 3 else GR2)
    for i in range(6): x = -.9 + i * .34; y = -.28 * math.sin((x + 1) / 2 * math.pi); v.box(x, y - .16, .1, x + .13, y - .02, .25, c1 if i % 2 else c2)
    for sx in (-1, .88): v.box(sx, -.22, .06, sx + .125, .14, .25, ROT)
  M(name, (-1.05, -.6, 0, 1.05, .25, .3), f)
girl('x_girl_a', ROT, 'l:ffd98a'); girl('x_girl_b', GOLD, 'l:ff6a5a'); girl('x_girl_c', '4f8fd0', 'l:cfeaff')
def lampe(name, art):
  def f(v):
    if art == 0: sternf2(v, 0, .7)
    if art == 1:   # Zuckerstange
      for i in range(18): v.box(.2, -.8 + i * U, -.06, .33, -.8 + (i + 1) * U, .06, ROT if i // 3 % 2 else WEISS)
      for i in range(14): a = i / 13 * math.pi; v.box(.46 - math.cos(a) * .2 - .06, .32 + math.sin(a) * .2, -.06, .46 - math.cos(a) * .2 + .07, .32 + math.sin(a) * .2 + .12, .06, ROT if i // 3 % 2 else WEISS)
    if art == 2:   # Glocken mit Schleife
      for sx in (.2, .55): v.box(sx, -.3, -.12, sx + .25, .05, .12, 'l:ffd060'); v.box(sx - .05, -.36, -.17, sx + .3, -.28, .17, GOLD); v.box(sx + .08, -.45, -.05, sx + .17, -.36, .05, ROT2)
      v.box(.3, .05, -.1, .7, .2, .1, ROT)
    for i in range(20): v.box(-.13, -1.6 + i * .11, -.13, .13, -1.54 + i * .11, .13, GRUEN if i % 4 else 'l:ffd98a')
  def sternf2(v, cx, cy):
    for a, b in ((.42, .08), (.08, .42), (.24, .24)): v.box(cx + .4 - a, cy - .5 - b, -.06, cx + .4 + a, cy - .5 + b, .06, 'l:ffd060')
  M(name, (-.3, -1.7, -.25, 1.0, .8, .25), f)
for i in range(3): lampe('x_lampe_%d' % i, i)
def schneemann(v):
  kugel(v, 0, .45, 0, .52, WEISS); kugel(v, 0, 1.15, 0, .38, WEISS); kugel(v, 0, 1.7, 0, .28, WEISS)
  v.box(-.34, 1.9, -.34, .34, 1.98, .34, '22252e'); v.box(-.21, 1.98, -.21, .21, 2.3, .21, '22252e'); v.box(-.22, 1.98, -.22, .22, 2.06, .22, ROT)
  v.box(-.04, 1.66, .26, .04, 1.74, .5, 'f08a2e')
  for x in (-.13, .07): v.box(x, 1.78, .22, x + .07, 1.85, .31, '1b1e26')
  for y in (1.0, 1.2): v.box(-.04, y, .34, .04, y + .07, .41, '1b1e26')
  v.box(-.32, 1.42, -.32, .32, 1.54, .32, '2f7fd0'); v.box(.1, 1.0, .3, .24, 1.45, .4, '2f7fd0')
  for s_ in (-1, 1): v.box(min(s_ * .35, s_ * .95), 1.25, -.04, max(s_ * .35, s_ * .95), 1.31, .04, '6b4a30')
M('wi_schneemann', (-1, 0, -.6, 1, 2.4, .6), schneemann)
def geschenke(v):
  for x, z, w, h, c, b in ((-.6, 0, .55, .5, ROT, GOLD), (0, .15, .45, .7, '2f7fd0', WEISS), (.5, -.1, .5, .38, '3f9a4f', ROT), (-.1, -.4, .6, .4, '8a4fc0', GOLD)):
    v.box(x, 0, z - w / 2, x + w, h, z + w / 2, c); v.box(x + w / 2 - .05, 0, z - w / 2 - U, x + w / 2 + .05, h + U, z + w / 2 + U, b); v.box(x - U, 0, z - .05, x + w + U, h + U, z + .05, b); v.box(x + w / 2 - .12, h, z - .06, x + w / 2 + .12, h + .14, z + .06, b)
M('wi_geschenke', (-.8, 0, -.8, 1.1, .95, .6), geschenke)
def stand(name, c1, wn):   # Marktbude
  u = .125; v = V(u, -2, 0, -1.4, 2, 3.7, 1.5)
  v.box(-1.75, 0, -1.25, 1.75, 2.5, -1, '8a5d38'); v.box(-1.75, 0, -1.25, -1.5, 2.5, .75, '7a5030'); v.box(1.5, 0, -1.25, 1.75, 2.5, .75, '7a5030'); v.box(-1.75, 0, .5, 1.75, 1, .75, '9a6b42'); v.box(-1.875, 1, .375, 1.875, 1.125, 1, 'b98252')
  for i in range(7): z = -1.375 + i * .375; h = 2.5 + (1.05 - abs(i - 3) * .33); [v.box(-2 + q * .5, h - .25, z, -1.5 + q * .5, h + .125, z + .375, c1 if q % 2 else 'f6f2ea') for q in range(8)]; [v.box(sx, 2.375, z, sx + .25, h - .125, z + .375, '7a5030') for sx in (-1.75, 1.5)] if -1.25 <= z < .9 else 0
  for i in range(16): v.box(-2 + i * .25, 2.25, 1.0, -1.75 + i * .25, 2.5, 1.125, c1 if i % 2 else 'f6f2ea')
  for i in range(8): v.box(-1.75 + i * .5, 2.125, 1.125, -1.625 + i * .5, 2.25, 1.25, LICHT[i % 5] if wn else LICHT[0])
  for i in range(9): v.box(-1.5 + i * .34, 1.125, .5, -1.27 + i * .34, 1.34 + (i % 3) * .12, .75, [ROT, GOLD, 'a86a3a', '4f8fd0', GRUEN][(i + wn) % 5])
  v.box(-1.4, 1.2, -1, 1.4, 2.2, -.95, 'l:ffcf8a'); put(name, v)
stand('wi_stand_a', ROT, 0); stand('wi_stand_b', '2f7a3f', 1); stand('wi_stand_c', '2f6fc0', 2)
def schlitten(v):   # Schlitten mit zwei Rentieren, fürs Dach
  v.box(-.6, .35, -1.9, .6, 1.0, -.5, ROT); v.box(-.6, 1.0, -1.9, .6, 1.5, -1.65, ROT); v.box(-.48, .5, -1.65, .48, 1.05, -.62, None); v.box(-.62, .9, -1.9, .62, 1.0, -.5, GOLD)
  for x in (-.55, .43): v.box(x, .06, -2.0, x + .12, .16, -.2, GOLD); v.box(x, .16, -1.6, x + .12, .35, -1.5, GOLD); v.box(x, .16, -.8, x + .12, .35, -.7, GOLD)
  v.box(-.4, .9, -1.5, .4, 1.6, -.95, '8a4a2a'); v.box(-.25, 1.6, -1.4, .25, 1.8, -1.0, 'b88a4a')
  for x in (-.55, .15):
    v.box(x, .55, .5, x + .4, 1.0, 1.6, '8a5a34'); v.box(x + .08, .95, 1.45, x + .32, 1.45, 1.75, '8a5a34'); v.box(x + .08, 1.35, 1.6, x + .32, 1.6, 2.05, '9c6a40'); v.box(x + .14, 1.42, 2.05, x + .26, 1.54, 2.15, 'e:ff3a2e' if x < 0 else '2a1c14')
    for lx in (x + .02, x + .27): v.box(lx, 0, .55, lx + .1, .55, .68, '6b4426'); v.box(lx, 0, 1.4, lx + .1, .55, 1.53, '6b4426')
    for s_ in (0, .22): v.box(x + .06 + s_, 1.6, 1.62, x + .12 + s_, 2.0, 1.68, 'd8c49a'); v.box(x + .0 + s_, 1.82, 1.62, x + .18 + s_, 1.88, 1.68, 'd8c49a')
  v.box(-.2, .85, -.5, -.14, .9, .6, '4a3020'); v.box(.14, .85, -.5, .2, .9, .6, '4a3020')
  for i in range(9): v.box(-.62, .62, -1.85 + i * .15, -.6 + .02, .7, -1.78 + i * .15, 'l:ffd98a'); v.box(.6, .62, -1.85 + i * .15, .66, .7, -1.78 + i * .15, 'l:ffd98a')
M('x_schlitten', (-.7, 0, -2.1, .7, 2.1, 2.2), schlitten, bottom=True)
def schild(name, t, bg, c, u=U * 1.0):
  a = V(.125, -.2, 0, -.1, .2, 1.4, .1); w = sum(len(FONT[ch].split()[0]) + 1 for ch in t) * u / 2 + .2
  a = V(U, -w, 0, -.1, w, 2.0, .1); a.box(-w + .1, 0, -.06, -w + .2, 1.3, .06, '6b4a30'); a.box(w - .2, 0, -.06, w - .1, 1.3, .06, '6b4a30'); a.box(-w, 1.05, -.06, w, 1.75, .03, bg); a.box(-w, 1.75, -.1, w, 1.85, .08, WEISS)
  put(name, a, text(t, 0, 1.25, .03, c, u=u))
schild('wi_schild_a', 'FROHES FEST', ROT2, 'l:ffe9b0'); schild('wi_schild_b', 'WINTERMARKT', '23633a', 'l:ffe9b0'); schild('wi_schild_c', 'HEISSER KAKAO', '4a2f20', 'l:ffd98a')
def geweih(v):
  for s_ in (-1, 1):
    q = lambda x0, x1: (min(s_ * x0, s_ * x1), max(s_ * x0, s_ * x1)); a, b = q(.62, .74); v.box(a, 0, -.06, b, .7, .06, '9c6a3c'); a, b = q(.62, 1.0); v.box(a, .34, -.06, b, .44, .06, '9c6a3c'); a, b = q(.92, 1.0); v.box(a, .34, -.06, b, .62, .06, '9c6a3c'); a, b = q(.4, .74); v.box(a, .56, -.06, b, .66, .06, '9c6a3c')
M('x_geweih', (-1.1, 0, -.1, 1.1, .8, .1), geweih); M('x_nase', (-.16, -.16, 0, .16, .16, .3), lambda v: kugel(v, 0, 0, .1, .15, 'e:ff3a2e'))
def muetze(v):   # Zipfelmütze (gleicher Bezug wie p_cap)
  v.box(-.36, .47, -.36, .36, .6, .36, WEISS); v.box(-.31, .6, -.31, .31, .76, .31, ROT); v.box(-.22, .76, -.25, .25, .9, .22, ROT); v.box(-.08, .9, -.2, .3, 1.0, .1, ROT); v.box(.24, .82, -.14, .4, .98, .04, WEISS)
M('x_muetze', (-.5, .3, -.5, .5, 1.1, .5), muetze, bottom=True)
def rakete(v): v.box(-.03, 0, -.03, .03, .8, .03, 'b98252'); v.box(-.07, .45, -.07, .07, .85, .07, ROT); v.box(-.07, .6, -.07, .07, .66, .07, GOLD); v.box(-.04, .85, -.04, .04, .95, .04, GOLD)
M('x_rakete', (-.1, 0, -.1, .1, 1, .1), rakete); M('wi_kiste', (-.4, 0, -.3, .4, 1.0, .3), lambda v: [v.box(-.35, 0, -.25, .35, .4, .25, '8a5d38'), v.box(-.3, .1, -.2, .3, .42, .2, '3a2618')] + [v.box(x, .3, z, x + .06, .95, z + .06, c) for x, z, c in ((-.2, -.1, ROT), (0, .05, '2f7fd0'), (.16, -.08, GOLD))])
# ---------- 6.19: Schneeräumen und Stimmung ----------
def schippe(v):   # Bezug wie p_schaufel: Griff oben, Blatt unten
  v.box(-.03, -.98, 0, .03, .16, .06, 'b98252'); v.box(-.12, .12, 0, .12, .2, .06, '3a4149'); v.box(-.28, -1.42, 0, .28, -.98, .06, 'e06a2a'); v.box(-.28, -1.42, .06, .28, -1.36, .14, 'aab2bc'); v.box(-.28, -1.4, .06, -.22, -1.0, .14, 'c4571e'); v.box(.22, -1.4, .06, .28, -1.0, .14, 'c4571e')
M('x_schippe', (-.35, -1.5, -.1, .35, .25, .2), schippe, bottom=True)
def schieber(v):   # Bezug: Boden zwischen den Füßen, Blatt vorn (+z)
  for x in (-.3, .24): [v.box(x, .3 + k * .095, 1.12 - k * .072, x + .06, .42 + k * .095, 1.24 - k * .072, '3a4149') for k in range(10)]
  v.box(-.3, 1.22, .36, .3, 1.3, .44, '3a4149'); v.box(-.62, .02, 1.16, .62, .5, 1.24, '2f6fb0'); v.box(-.62, .02, 1.24, .62, .1, 1.34, 'aab2bc'); v.box(-.62, .42, 1.24, .62, .5, 1.3, '27598c')
M('x_schieber', (-.7, 0, .3, .7, 1.4, 1.4), schieber, bottom=True)
def haufen(name, B, seed):   # geschobener Schnee: mehrere weiche Kuppen, am Rand flach auslaufend, ein paar Brocken
  rs = random.Random(seed); u = 1 / 16; R = 1.25; v = V(u, -R, 0, -R, R, .8, R); K = [(rs.uniform(-1, 1), rs.uniform(-1, 1)) for _ in range(6)]
  def hoehe(x, z):
    h = 0
    for cx, cz, r, hh in B: d = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r); h = max(h, hh * max(0, 1 - d) ** 1.35) + (.25 * min(h, hh * max(0, 1 - d) ** 1.35))
    return h + (.035 * math.sin(x * 11 + seed) * math.sin(z * 9 + seed * 2) if h > .08 else 0)
  v.fn(-R, 0, -R, R, .8, R, lambda x, y, z: (WEISS if (int(x * 5 + 40) * 7 + int(z * 5 + 40) * 3 + int(y * 9)) % 6 else WS) if y < hoehe(x, z) else None)
  for kx, kz in K: x, z = kx * .8, kz * .8; y = max(0, hoehe(x, z) - .03); s_ = rs.choice((.06, .09, .12)); v.box(x, y, z, x + s_, y + s_, z + s_, WEISS)
  put(name, v)
haufen('x_haufen_a', [(0, 0, .85, .42), (.45, .15, .55, .26)], 1); haufen('x_haufen_b', [(-.35, 0, .75, .36), (.4, .1, .7, .44), (.05, -.3, .6, .2)], 2)
haufen('x_haufen_c', [(0, 0, 1.05, .3), (-.3, .25, .5, .34)], 3); haufen('x_haufen_d', [(-.55, .05, .55, .3), (0, -.05, .6, .38), (.6, .05, .5, .26)], 4)
def ball(v): v.fn(-1, -1, -1, 1, 1, 1, lambda x, y, z: (WEISS if (int((x + 2) * 6) * 7 + int((y + 2) * 6) * 5 + int((z + 2) * 6) * 3) % 7 else WS) if x * x + y * y + z * z < .97 else None)
M('x_ball', (-1.1, -1.1, -1.1, 1.1, 1.1, 1.1), ball, u=1 / 8, bottom=True)
def mann(v):   # Gesicht, Knöpfe, Schal, Arme (Kugeln: 0,40 / 1,02 / 1,50 hoch)
  for x in (-.11, .05): v.box(x, 1.55, .19, x + .06, 1.61, .25, '1c1e24')
  for k in range(4): v.box(-.03, 1.46, .22 + k * .06, .03 if k < 3 else 0, 1.52 if k < 2 else 1.5, .28 + k * .06, 'e8792a')
  for y in (1.18, 1.02, .86): v.box(-.03, y, .3 if y != 1.02 else .32, .03, y + .06, .36 if y != 1.02 else .38, '1c1e24')
  v.fn(-.26, 1.27, -.26, .26, 1.37, .26, lambda x, y, z: (ROT if int((x + 1) * 8) % 2 else ROT2) if .02 < x * x + z * z < .066 else None); v.box(.08, 1.02, .22, .19, 1.3, .32, ROT)
  for s_ in (-1, 1):
    for k in range(7): x = s_ * (.3 + k * .06); v.box(min(x, x + s_ * .06), 1.06 + k * .045, -.03, max(x, x + s_ * .06), 1.11 + k * .045, .03, '6b4a30')
    x = s_ * .6; v.box(min(x, x + s_ * .06), 1.36, .03, max(x, x + s_ * .06), 1.42, .1, '6b4a30')
M('x_mann', (-.9, .7, -.4, .9, 1.8, .6), mann, bottom=True); M('x_zyl', (-.3, 0, -.3, .3, .5, .3), lambda v: [v.box(-.25, 0, -.25, .25, .06, .25, '22252b'), v.box(-.16, .06, -.16, .16, .36, .16, '22252b'), v.box(-.17, .06, -.17, .17, .12, .17, ROT)], bottom=True)
def streuer(v):   # Streuwagen: Griff wie beim Schieber, gelber Behälter mit Salz, zwei Räder, Streuteller
  for x in (-.3, .24): [v.box(x, .62 + k * .085, .86 - k * .066, x + .06, .74 + k * .085, .96 - k * .066, '3a4149') for k in range(8)]
  v.box(-.3, 1.22, .36, .3, 1.3, .44, '2a2d33')
  for k in range(7): w = .2 + k * .028; v.box(-w, .36 + k * .07, .86 - w, w, .43 + k * .07, .86 + w, 'f2b01e' if k != 5 else 'd8921a')
  v.box(-.32, .84, .54, .32, .88, 1.18, '3a4149'); v.box(-.29, .84, .57, .29, .93, 1.15, 'f4f8ff'); v.box(-.16, .9, .7, .14, .97, 1.0, 'ffffff')
  v.box(-.34, .17, .83, .34, .22, .89, '3a4149'); v.box(-.05, .2, .8, .05, .4, .92, '3a4149'); v.box(-.16, .12, .98, .16, .16, 1.26, 'aab2bc')
  for x in (-.4, .32): v.fn(x, 0, .62, x + .08, .4, 1.1, lambda X, Y, Z: ('aab2bc' if (Y - .19) ** 2 + (Z - .86) ** 2 < .008 else '22252b') if (Y - .19) ** 2 + (Z - .86) ** 2 < .036 else None)
M('x_streuer', (-.5, 0, .3, .5, 1.4, 1.4), streuer, bottom=True)
def pflug(v):   # Schneepflug vor dem Lkw, leicht nach rechts gestellt
  for k in range(20): x = -1.25 + k * .125; z = .55 - k * .025; v.box(x, .06, z, x + .125, .95, z + .125, 'f2a51e' if (k // 3) % 2 else 'd8432e'); v.box(x, .06, z + .125, x + .125, .2, z + .25, 'aab2bc'); v.box(x, .82, z + .125, x + .125, .95, z + .25, 'e8e2d2')
  for x in (-.5, .375): v.box(x, .3, -.2, x + .125, .5, .5, '3a4149')
M('x_pflug', (-1.4, 0, -.3, 1.4, 1.1, .9), pflug, u=1 / 16, bottom=True)
M('x_rundum', (-.2, 0, -.2, .2, .3, .2), lambda v: [v.box(-.12, 0, -.12, .12, .06, .12, '30343c'), v.box(-.09, .06, -.09, .09, .22, .09, 'e:ffb02e')])
for n_, a_, b_ in (('a', ROT, WEISS), ('b', GRUEN, GOLD), ('c', '2f6fb0', WEISS)):   # Schal und Bommelmütze (Bezug: Kopf)
  M('x_schal_' + n_, (-.4, -.5, -.4, .4, .2, .5), lambda v: [v.box(-.3125, -.0625, -.296875, .3125, .078125, .296875, a_), v.box(.06, -.4, .28, .2, .02, .36, a_), v.box(.06, -.4, .28, .2, -.34, .36, b_), v.box(.06, -.2, .28, .2, -.14, .36, b_)], bottom=True)
  M('x_bommel_' + n_, (-.5, .3, -.5, .5, 1.1, .5), lambda v: [v.box(-.33, .44, -.33, .33, .56, .33, b_), v.box(-.31, .56, -.31, .31, .74, .31, a_), v.box(-.24, .74, -.24, .24, .82, .24, a_), v.box(-.09, .82, -.09, .09, 1.0, .09, WEISS)], bottom=True)
def akk(v):
  v.box(-.36, 0, 0, -.14, .42, .2, 'a8262e'); v.box(.14, 0, 0, .36, .42, .2, 'a8262e'); [v.box(-.14 + k * .07, .02, .02, -.1 + k * .07, .4, .18, '22252b' if k % 2 else 'ece6d8') for k in range(4)]; v.box(.3, .04, .2, .36, .38, .24, 'f4f1ea'); [v.box(-.3, .06 + k * .08, .2, -.2, .1 + k * .08, .22, GOLD) for k in range(4)]
M('x_akkordeon', (-.4, -.1, -.1, .4, .5, .3), akk, bottom=True)
def box_(v): v.box(-.2, 0, -.16, .2, .62, .16, '2a2d33'); v.box(-.14, .32, .16, .14, .56, .18, '4a5058'); v.box(-.1, .08, .16, .1, .26, .18, '4a5058'); v.box(-.2, .62, -.16, .2, .68, .16, WEISS)
M('wi_box', (-.3, 0, -.2, .3, .8, .2), box_)
M('wi_hut', (-.3, 0, -.3, .3, .3, .3), lambda v: [v.box(-.24, 0, -.24, .24, .04, .24, '3a2f28'), v.box(-.16, .04, -.16, .16, .2, .16, '3a2f28'), v.box(-.1, .16, -.1, .1, .22, .1, GOLD)])
# 7.0: kurze Haare unter der Mütze (Spielfigur)
M('x_haar_kurz', (-.45, .1, -.45, .45, .6, .45), lambda v: [v.box(-5 * U, 3 * U, -5 * U, 5 * U, 7 * U, -4 * U, 't4'), v.box(-5 * U, 4 * U, -4 * U, -4 * U, 7 * U, -1 * U, 't4'), v.box(4 * U, 4 * U, -4 * U, 5 * U, 7 * U, -1 * U, 't4'), v.box(-4 * U, 2 * U, -5 * U, 4 * U, 3 * U, -4 * U, 't4:d8')], bottom=True)
M('x_haar_lang', (-.45, -.4, -.45, .45, .6, .45), lambda v: [v.box(-5 * U, -3 * U, -5 * U, 5 * U, 7 * U, -4 * U, 't4'), v.box(-5 * U, -2 * U, -4 * U, -4 * U, 7 * U, 1 * U, 't4'), v.box(4 * U, -2 * U, -4 * U, 5 * U, 7 * U, 1 * U, 't4'), v.box(-3 * U, -4 * U, -5 * U, 3 * U, -3 * U, -4 * U, 't4:d0')], bottom=True)
# ---------- 6.19: Demo-Schilder (Bezug: Hand) ----------
FONT.setdefault('Ö', '10001 01110 10001 10001 01110'); FONT.setdefault('!', '1 1 1 0 1'); FONT.setdefault('?', '01110 10001 00110 00000 00100'); FONT.setdefault('0', '01110 10011 10101 11001 01110')
for n_, t_, bg_, c_ in (('ruhe', 'RUHE!', 'f4f1ea', 'c8323a'), ('leiser', 'LEISER!', 'ffd25a', '2a2d33'), ('schlaf', 'GÄHN', '2f4f86', 'f4f1ea'), ('busse', 'MEHR BUS', 'f4f1ea', '2f6fb0'), ('zufuss', 'PLATZ DA', '4f9a50', 'f4f1ea'), ('platz', 'STAU? NEIN', 'ffd25a', 'a8262e'), ('park', 'MEHR PARK', '4f9a50', 'f4f1ea'), ('pause', 'PAUSE!', 'f4f1ea', '2a2d33'), ('baum', 'BAUM BLEIB', 'f4f1ea', '2f7a3f'), ('gras', 'MEHR GRÜN', '2f7a3f', 'ffd25a'), ('papier', 'ZU VIEL A4', 'f4f1ea', 'c8323a')):
  w_ = max(.62, len(t_) * 6 / 34 / 2 + .06)
  st_ = V(1 / 16, -.1, -.5, -.1, .1, .9, .1); st_.box(0, -.45, -.0625, .0625, .85, 0, 'b98252'); br_ = V(1 / 34, -w_ - .1, .6, -.02, w_ + .1, 1.25, .1); br_.box(-w_, .66, 0, w_, 1.12, .03, bg_); put('x_pl_' + n_, st_, br_, text(t_, 0, .82, .03, c_, u=1 / 34), bottom=True)
index, blob_, off = {}, bytearray(), 0
for k, vs in ASSETS.items():
  a = np.array([v[:3] for v in vs]) / 64; index[k] = {'o': off, 'n': len(vs), 'b': [round(float(q), 3) for q in (*a.min(0), *a.max(0))]}; off += len(vs)
  for x, y, z, nx, ny, nz, r, g, b, al in vs: blob_ += struct.pack('<hhhhbbbBBBBB', x, y, z, 0, nx, ny, nz, 0, r, g, b, al)
js = json.dumps(index, separators=(',', ':')).encode(); pad = (4 - (8 + len(js)) % 4) % 4
open(sys.argv[-1], 'wb').write(b'ERZM' + struct.pack('<I', len(js) + pad) + js + b' ' * pad + blob_)
print(len(index), 'Modelle', off // 3, 'Dreiecke', len(blob_) >> 10, 'KB'); print({k: (v['n'] // 3, v['b']) for k, v in index.items()})
