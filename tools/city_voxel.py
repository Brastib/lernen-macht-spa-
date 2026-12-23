# Erzbomber – Voxel-Stadt (ab 2.99). Reines Python + numpy, kein Blender nötig.
#   python3 tools/city_voxel.py /tmp/stadt.bin && gzip -9 -n -c /tmp/stadt.bin > img/erz/stadt.bin.gz
# Jedes Modell besteht aus Würfel-Gittern (Kantenlänge u: Häuser 0,25 · Autos/Möbel 0,125 · Menschen 0,0625 Blöcke).
# Gleiche Farben werden zu großen Flächen verbunden (greedy meshing), Ecken-Schatten (AO) sind eingerechnet.
# Fenster 'wN:rrggbb' (N 0–239) stehen als 10+N im Alpha-Wert: das Spiel schaltet sie nachts einzeln an (js/erztag.js).
# Koordinaten = Spiel: x rechts, y oben, z nach vorn (Front bei z = 0, Haus nach -z). Format ERZM wie bisher.
import numpy as np, struct, json, math, random, sys
R = random.Random(11)
COL = ['']; CI = {}
def ci(c):   # 'rrggbb' normal · 'e:rrggbb' leuchtend · 't1'…'t4' Färbung im Spiel, 't1:cc' dunkler
  if c not in CI: CI[c] = len(COL); COL.append(c)
  return CI[c]
def dec(c):
  if c[0] == 't' and c[1].isdigit(): g = int(c[3:], 16) if len(c) > 2 else 255; return (g, g, g, int(c[1]))
  a = 255
  if c[0] == 'w': n, c = c[1:].split(':'); a = 10 + int(n)
  if c.startswith('l:'): c = c[2:]; a = 251   # leuchtet nur nachts
  if c.startswith('a:'): c = c[2:]; a = 252   # Wandfarbe: das Spiel färbt jedes Haus anders ein
  if c.startswith('e:'): c = c[2:]; a = 254
  return (int(c[:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)
def mul(c, f):
  if c.startswith('a:'): return 'a:' + mul(c[2:], f)
  if c[:2] in ('e:', 'l:') or c[0] == 't' or ':' in c: return c
  return ''.join('%02x' % max(0, min(255, round(int(c[i:i + 2], 16) * f))) for i in (0, 2, 4))

def draht(v, x0, x1, y, r_=.14, gang=.25, c='aeb6be'):   # durchgehende Stacheldraht-Rolle entlang x
  n = int((x1 - x0) / gang * 2 * math.pi * r_ / v.u * 3 + (x1 - x0) / v.u)
  for i in range(n): t = i / n; a = t * (x1 - x0) / gang * 2 * math.pi; v.px(int(math.floor((x0 + t * (x1 - x0)) / v.u)), int(math.floor((y + math.sin(a) * r_) / v.u)), int(math.floor(math.cos(a) * r_ / v.u)), c if i % 9 else 'eef2f6')
class V:   # ein Gitter; Angaben in Blöcken, werden auf Würfel gerundet
  def __init__(s, u, x0, y0, z0, x1, y1, z1):
    s.u = u; s.o = [round(q / u) for q in (x0, y0, z0)]; s.g = np.zeros([round(b / u) - round(a / u) + 2 for a, b in ((x0, x1), (y0, y1), (z0, z1))], np.uint16)
  def rng(s, a, b, i):
    lo, hi = round(a / s.u) - s.o[i] + 1, round(b / s.u) - s.o[i] + 1
    return max(1, lo), min(s.g.shape[i] - 1, hi)
  def box(s, x0, y0, z0, x1, y1, z1, c):
    a, b = s.rng(x0, x1, 0); d, e = s.rng(y0, y1, 1); f, g = s.rng(z0, z1, 2); s.g[a:b, d:e, f:g] = ci(c) if c else 0; return s
  def px(s, x, y, z, c):   # einzelner Würfel (Gitterindex relativ zum Nullpunkt)
    i, j, k = x - s.o[0] + 1, y - s.o[1] + 1, z - s.o[2] + 1
    if 0 < i < s.g.shape[0] - 1 and 0 < j < s.g.shape[1] - 1 and 0 < k < s.g.shape[2] - 1: s.g[i, j, k] = ci(c) if c else 0
  def fn(s, x0, y0, z0, x1, y1, z1, f):   # f(x,y,z) mit Würfelmitten in Blöcken → Farbe / None
    u = s.u
    for x in range(round(x0 / u), round(x1 / u)):
      for y in range(round(y0 / u), round(y1 / u)):
        for z in range(round(z0 / u), round(z1 / u)):
          c = f((x + .5) * u, (y + .5) * u, (z + .5) * u)
          if c: s.px(x, y, z, c)
    return s
  def speck(s, c, n, *cs):   # vereinzelte andersfarbige Steine
    pos = np.argwhere(s.g == ci(c)); rs = np.random.RandomState(len(pos)); sel = pos[rs.rand(len(pos)) < n]
    for i, p in enumerate(sel):
      s.g[tuple(p)] = ci(cs[i % len(cs)])
      if p[0] + 1 < s.g.shape[0] and s.g[p[0] + 1, p[1], p[2]] == ci(c): s.g[p[0] + 1, p[1], p[2]] = ci(cs[i % len(cs)])
    return s

AOV = [1.0, .86, .75, .66]
def mesh(v, ao=True, bottom=False):
  g = v.g; occ = g > 0; out = []; u = v.u * 64
  for d in range(3):
    a, b = (d + 1) % 3, (d + 2) % 3
    for sg in (1, -1):
      if d == 1 and sg < 0 and not bottom: under = True
      else: under = False
      nb = np.roll(occ, -sg, d); face = occ & ~nb
      def sh(i, j): return np.roll(np.roll(nb, -i, a), -j, b)
      cor = []
      for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        s1, s2, c = sh(i, 0), sh(0, j), sh(i, j); cor.append(np.where(s1 & s2, 3, s1.astype(int) + s2 + c) if ao else np.zeros(g.shape, int))
      key = np.where(face, g.astype(np.int64) * 256 + cor[0] + cor[1] * 4 + cor[2] * 16 + cor[3] * 64, 0)
      key = np.moveaxis(key, (d, a, b), (0, 1, 2))
      for s in range(key.shape[0]):
        if under and s == 1 and v.o[1] <= 0: continue   # Unterseite am Boden sieht niemand
        m = key[s]
        if not m.any(): continue
        m = m.copy(); nz = np.argwhere(m)
        for p, q in nz:
          k = m[p, q]
          if not k: continue
          A = [int(k >> (2 * t)) & 3 for t in range(4)]
          w = h = 1
          if A[0] == A[1] and A[3] == A[2]:
            while p + w < m.shape[0] and m[p + w, q] == k: w += 1
          if A[0] == A[3] and A[1] == A[2]:
            while q + h < m.shape[1] and (m[p:p + w, q + h] == k).all(): h += 1
          m[p:p + w, q:q + h] = 0
          r_, g_, b_, al = dec(COL[int(k) >> 8]); pts = []
          for t, (i, j) in enumerate(((0, 0), (w, 0), (w, h), (0, h))):
            c = [0, 0, 0]; c[d] = s - 1 + (1 if sg > 0 else 0) + v.o[d]; c[a] = p - 1 + i + v.o[a]; c[b] = q - 1 + j + v.o[b]
            f = 1 if al in (251, 254) else AOV[A[t]]; pts.append((*[round(z * u) for z in c], round(r_ * f), round(g_ * f), round(b_ * f)))
          n = [0, 0, 0]; n[d] = 127 * sg; o = (0, 1, 2, 0, 2, 3) if A[0] + A[2] <= A[1] + A[3] else (1, 2, 3, 1, 3, 0)
          if sg < 0: o = o[::-1]
          for t in o: x, y, z, cr, cg, cb = pts[t]; out.append((x, y, z, *n, cr, cg, cb, al))
  return out
ASSETS = {}
def put(name, *vs, **kw): ASSETS[name] = sum((mesh(v, **kw) for v in vs), []); DOORS[name] = DOORX[0]

# ---------- Pixel-Schrift ----------
FONT = {'A': '01110 10001 11111 10001 10001', 'B': '11110 10001 11110 10001 11110', 'C': '01111 10000 10000 10000 01111', 'D': '11110 10001 10001 10001 11110', 'E': '11111 10000 11110 10000 11111',
 'F': '11111 10000 11110 10000 10000', 'G': '01111 10000 10011 10001 01111', 'H': '10001 10001 11111 10001 10001', 'I': '111 010 010 010 111', 'K': '10001 10010 11100 10010 10001', 'L': '10000 10000 10000 10000 11111',
 'M': '10001 11011 10101 10001 10001', 'N': '10001 11001 10101 10011 10001', 'O': '01110 10001 10001 10001 01110', 'P': '11110 10001 11110 10000 10000', 'R': '11110 10001 11110 10010 10001', 'S': '01111 10000 01110 00001 11110',
 'T': '11111 00100 00100 00100 00100', 'U': '10001 10001 10001 10001 01110', 'Z': '11111 00010 00100 01000 11111', 'É': '11111 10000 11110 10000 11111', 'Ä': '10001 01110 10001 11111 10001', 'Ü': '10001 00000 10001 10001 01110', ' ': '00 00 00 00 00', 'V': '10001 10001 10001 01010 00100', 'W': '10001 10001 10101 11011 10001', 'Ö': '10001 01110 10001 10001 01110', '-': '000 000 111 000 000',
 '0': '111 101 101 101 111', '1': '010 110 010 010 111', '2': '111 001 111 100 111', '3': '111 001 111 001 111', '4': '101 101 111 001 001', '5': '111 100 111 001 111', '6': '111 100 111 101 111', '7': '111 001 010 010 010', '8': '111 101 111 101 111', '9': '111 101 111 001 111'}
def text(s, cx, y, z, c, bg=None, u=.125, pad=2, frame=None):   # Schild: eigenes feines Gitter vor der Wand (z = Vorderkante Wand)
  gl = [FONT[ch].split() for ch in s]; w = sum(len(q[0]) + 1 for q in gl) - 1; x0 = round(cx / u) - w // 2; Y = round(y / u); Z0 = round(z / u)
  v = V(u, (x0 - pad - 1) * u, (Y - pad - 1) * u, z, (x0 + w + pad + 1) * u, (Y + 5 + pad + 1) * u, z + 3 * u)
  if bg:
    if frame: v.box((x0 - pad - 1) * u, (Y - pad - 1) * u, z, (x0 + w + pad + 1) * u, (Y + 6 + pad) * u, z + u, frame)
    v.box((x0 - pad) * u, (Y - pad) * u, z, (x0 + w + pad) * u, (Y + 5 + pad) * u, z + u, bg)
  x = x0
  for q in gl:
    for j, row in enumerate(q):
      for i, b in enumerate(row):
        if b == '1': v.px(x + i, Y + 4 - j, Z0 + (1 if bg else 0), c)
    x += len(q[0]) + 1
  return v

# ---------- Häuser ----------
GL, GL2, LIT, LIT2 = '3b5f80', '6f9cc0', 'e:ffdf96', 'e:fff0c4'
WN = [0]
def wn(): WN[0] = (WN[0] + 1) % 240; return 'w%d:' % WN[0]   # jedes Fenster bekommt eine eigene Nummer
def win(v, x, y, w, h, side='f', X=0, frame='f4f1ea', lit=None, sill=None, depth=1, cross=True, box=None, shutter=None):
  # Fenster: Scheibe eine Würfeltiefe eingelassen, Rahmen, Glanz-Diagonale, Fensterbank, evtl. Läden/Blumenkasten. side f = Front, b = hinten, l/r = Seiten; X = Wandlage
  u = v.u; n, m = round(w / u), round(h / u); lit = R.random() < .2 if lit is None else lit; g_ = wn()
  x0, y0 = round((x - w / 2) / u), round(y / u); W0 = round(X / u)
  def P(i, j, d, c):   # d = Würfel vor (+) / in (-) der Wand
    a = x0 + i
    if side == 'f': v.px(a, y0 + j, W0 + d, c)
    elif side == 'b': v.px(a, y0 + j, W0 - 1 - d, c)
    elif side == 'r': v.px(W0 + d, y0 + j, a, c)
    else: v.px(W0 - 1 - d, y0 + j, a, c)
  for i in range(-1, n + 1):
    for j in range(-1, m + 1):
      if i in (-1, n) or j in (-1, m): P(i, j, -1, frame)
      else:
        P(i, j, -1, None)
        cr = cross and (i == n // 2 and n % 2 == 1 and n >= 5 or j == m - 3 and m >= 6)
        P(i, j, -2, frame if cr else g_ + ('f1ecdf' if (i + 2 * j) % 5 == 0 else 'ddd6c6') if lit else g_ + (GL2 if (i + j) % (n + 2) in (1, 2) else GL))
  if sill:
    for i in range(-1, n + 1): P(i, -1, 0, sill)
  if shutter:
    for j in range(m):
      for i in (-3, -2, n + 1, n + 2): P(i, j, 0, shutter if j % 2 else mul(shutter, .85))
  if box:
    for i in range(-1, n + 1): P(i, -1, 0, '8a5a36'); P(i, -1, 1, '8a5a36'); P(i, 0, 1, R.choice(['e8485c', 'ffd84a', 'ff8fc0', '58a83c', '58a83c'])); P(i, 0, 0, '4b9434')
DOORX = [0]; DOORS = {}
def door(v, x, w=1.5, h=2.5, c='7a4c2c', frame='f4f1ea', glass=False, z=0, step=True):
  DOORX[0] = x
  v.box(x - w / 2 - .25, .25, z - .25, x + w / 2 + .25, h + .5, z, frame); v.box(x - w / 2, .25, z - .25, x + w / 2, h + .25, z, None); v.box(x - w / 2, .25, z - .5, x + w / 2, h + .25, z - .25, GL if glass else c)
  if glass:
    v.box(x - .125, .25, z - .5, x + .125, h + .25, z - .25, frame) if w >= 2 else None
    v.box(x - w / 2, h - .25, z - .5, x + w / 2, h, z - .25, GL2)
  else: v.box(x - w / 2 + .25, h - .75, z - .5, x + w / 2 - .25, h, z - .25, wn() + 'a9bcc6'); v.box(x - w / 2 + .25, .75, z - .5, x + w / 2 - .25, 1.25, z - .25, mul(c, .8))
  v.box(x + w / 2 - .5, 1.25, z - .25, x + w / 2 - .25, 1.5, z, 'ffd25a')
  if step: v.box(x - w / 2 - .25, 0, z, x + w / 2 + .25, .25, z + .75, 'b9b6ae')
def einblick(v, x0, x1, y0, y1, T, art, dx=None, dw=0, frame='2f343c'):   # hinter dem Schaufenster aushöhlen und einrichten
  v.box(x0, .5, -T, x1, y1 + .25, -.25, None); v.box(x0, .25, -T, x1, .5, -.25, {'BLUMEN': 'b9a98c', 'KINO': '7a2436', 'BÄCKEREI': 'b98a5a'}.get(art, 'b9bdc2')); v.box(x0, .5, -T - .25, x1, y1 + .5, -T, {'KINO': '3a2030', 'BÄCKEREI': 'f0e0c0', 'BLUMEN': 'dfe8d8'}.get(art, 'e6e8ea'))
  seg = [(x0, x1)] if dx is None else [(x0, dx - dw / 2 - .25), (dx + dw / 2 + .25, x1)]
  for a, b in seg:
    if b - a < .75: continue
    v.box(a - .25, y0 - .25, -.25, b + .25, y1 + .25, .25, frame); v.box(a, y0, -.5, b, y1, .25, None); n = max(1, round((b - a) / 3)); [v.box(round((a + k * (b - a) / n) * 4) / 4, y0, -.25, round((a + k * (b - a) / n) * 4) / 4 + .25, y1, 0, frame) for k in range(1, n)]
  q = V(.125, x0, .5, -T, x1, y1 + .5, -.25); rs = random.Random(len(art) * 3); w = x1 - x0
  q.box(x0 + .5, y1 + .125, -T + 1, x1 - .5, y1 + .25, -T + 1.25, 'e:fff3d2')
  if art == 'BÄCKEREI':
    q.box(x0 + .5, .5, -2.25, x1 - .5, 1.25, -1.625, 'a8703f'); q.box(x0 + .5, 1.25, -2.25, x1 - .5, 1.375, -1.5, 'f4ead4')
    for y in (1.0, 1.625, 2.25): q.box(x0 + .5, y, -T, x1 - .5, y + .125, -T + .625, '8a5a36')
    for y in (1.125, 1.75, 2.375):
      x = x0 + .625
      while x < x1 - 1: l = rs.choice([.25, .375, .5]); q.box(x, y, -T + .125, x + l, y + rs.choice([.125, .25]), -T + .5, rs.choice(['c98a45', 'b87434', 'dba75c', '9a5f2c'])); x += l + .125
    x = x0 + .75
    while x < x1 - 1: q.box(x, 1.375, -2.125, x + .25, 1.5, -1.75, rs.choice(['dba75c', 'f2b8c6', '7a4a2c', 'f7e6b0', 'c98a45'])); x += .375
  elif art == 'BLUMEN':
    for row, (z, y) in enumerate(((-1.125, .5), (-1.875, .875), (-2.75, 1.25))):
      q.box(x0 + .375, .5, z - .25, x1 - .375, y + .001, z + .375, '8a5a36') if row else None; x = x0 + .5
      while x < x1 - .75: c = rs.choice(['ff6b7d', 'ffd84a', 'ffffff', 'c78bff', 'ff9a4a', 'f05aa0']); h = rs.choice([.25, .375, .5]); q.box(x, y, z - .125, x + .25, y + .25, z + .125, 'b0593a'); q.box(x, y + .25, z - .125, x + .25, y + .25 + h, z + .125, '4f9a30'); q.box(x - .0625, y + .25 + h, z - .125, x + .3125, y + .5 + h, z + .25, c); x += .5
  elif art == 'KINO':
    q.box(x0 + w / 2 - 1.5, .5, -2.5, x0 + w / 2 + 1.5, 1.375, -1.875, '8c2f3a'); q.box(x0 + w / 2 - 1.625, 1.375, -2.625, x0 + w / 2 + 1.625, 1.5, -1.75, 'ffcf5a')
    for i, c in enumerate(('e:ff9a4a', 'e:5ac8ff', 'e:c78bff', 'e:7fe08a')): x = x0 + .625 + i * (w - 1.75) / 3; q.box(x - .125, .875, -T, x + 1.0, 2.5, -T + .125, 'ffcf5a'); q.box(x, 1, -T + .125, x + .875, 2.375, -T + .25, c); q.box(x + .125, 1.125, -T + .25, x + .75, 1.375, -T + .375, 'ffffff'); q.box(x + .25, 1.625, -T + .25, x + .625, 2.125, -T + .375, '2a2030')
    q.box(x1 - 1.5, .5, -1.75, x1 - .75, 1.75, -1.125, 'e0463c'); q.box(x1 - 1.375, 1.0, -1.125, x1 - .875, 1.625, -1.0, 'e:ffe27a')   # Popcorn
  else:   # Amt und Klinik: Schalter, Schreibtische, Pflanzen, Aktenschränke
    q.box(x0 + .25, .5, -T, x0 + 1.75, 2.25, -T + .5, '8d949c'); [q.box(x0 + .375 + i * .5, .75 + k * .5, -T + .5, x0 + .75 + i * .5, 1.125 + k * .5, -T + .5625 + .0625, 'c9ced4') for i in range(3) for k in range(3)]
    x = x0 + 2.25
    while x < x1 - 1.5:
      q.box(x, 1.125, -2.25, x + 1.5, 1.25, -1.375, 'a8703f'); [q.box(x + a, .5, -2.125, x + a + .125, 1.125, -1.5, '6b727b') for a in (0, 1.375)]; q.box(x + .5, 1.25, -1.75, x + 1.125, 1.75, -1.625, '2b3037'); q.box(x + .5625 - .0625, 1.375, -1.875, x + 1.0, 1.625, -1.75, 'e:8fd0ff'); q.box(x + .125, 1.25, -2, x + .375, 1.375, -1.625, 'f7f5ee'); q.box(x + .5, .5, -2.875, x + 1, 1, -2.5, '3f5f9c'); q.box(x + .5, 1, -3, x + 1, 1.75, -2.875, '3f5f9c'); x += 2.75
    q.box(x1 - .75, .5, -1.25, x1 - .375, .875, -.875, 'b0593a'); q.box(x1 - .875, .875, -1.375, x1 - .25, 1.75, -.75, '4f9a30')
  return q
def awning(v, x0, x1, y, c1, c2='f6f2ea', d=1.25, z=0):
  n = round(d / .25); u = .25
  for i in range(round((x1 - x0) / u)):
    c = c1 if (i // 2) % 2 == 0 else c2
    for k in range(n): v.px(round(x0 / u) + i, round(y / u) - (k + 1) // 2, round(z / u) + k, c)
    v.px(round(x0 / u) + i, round(y / u) - (n + 1) // 2 - ((i // 2) % 2 == 0), round(z / u) + n - 1, c); v.px(round(x0 / u) + i, round(y / u) - (n + 1) // 2, round(z / u) + n - 1, c)
def ac(v, x, z, y):
  v.box(x - .75, y, z - .5, x + .75, y + 1, z + .5, 'd5dade'); v.box(x - .5, y + 1, z - .25, x + .25, y + 1.25, z + .25, '3f444c'); v.box(x - .5, y + .25, z + .25, x + .5, y + .75, z + .5, '8d949c')
def tank(v, x, z, y):
  for a in (-.75, .5):
    for b in (-.75, .5): v.box(x + a, y, z + b, x + a + .25, y + 1.25, z + b + .25, '4a3a2e')
  v.fn(x - 1, y + 1.25, z - 1, x + 1, y + 3, z + 1, lambda a, b, c: ('6b4a30' if round((b - y) * 4) % 4 == 1 else '9a6a42') if (a - x) ** 2 + (c - z) ** 2 < 1.05 else None)
  for k in range(4): r = 1.05 - k * .27; v.fn(x - 1, y + 3 + k * .25, z - 1, x + 1, y + 3.25 + k * .25, z + 1, lambda a, b, c: 'b0452f' if (a - x) ** 2 + (c - z) ** 2 < r * r + .05 else None)
def garden(v, x0, x1, z0, z1, y):
  v.box(x0, y, z0, x1, y + .5, z1, '8a5a36'); v.box(x0 + .25, y + .25, z0 + .25, x1 - .25, y + .75, z1 - .25, '5cab3e')
  for _ in range(int((x1 - x0) * (z1 - z0) * 1.6)): a, b = R.uniform(x0 + .3, x1 - .5), R.uniform(z0 + .3, z1 - .5); v.box(a, y + .75, b, a + .25, y + (1 if R.random() < .7 else 1.25), b + .25, R.choice(['ff6b7d', 'ffd84a', '76c94e', '4b9434', 'c78bff']))
def flue(v, x, z, y0, y1):   # Schornstein: gemauert, mit Kranz, oben offen (innen hohl und rußig)
  v.box(x, y0, z, x + 1, y1, z + 1, '8f4a38')
  for k in range(round((y1 - y0) / .25)):   # Mauerfugen
    if k % 2: v.px(round(x / .25) + k // 2 % 4, round(y0 / .25) + k, round(z / .25) + 3, '7a3d2e'); v.px(round(x / .25) + 3, round(y0 / .25) + k, round(z / .25) + k // 2 % 4, '7a3d2e')
  v.box(x - .25, y1 - .25, z - .25, x + 1.25, y1, z + 1.25, 'a9a39a'); v.box(x + .25, y1 - 1.25, z + .25, x + .75, y1, z + .75, None); v.box(x + .25, y1 - 1.5, z + .25, x + .75, y1 - 1.25, z + .75, '17161a')
def antenna(v, x, z, y, h=2.5):   # Satellitenschüssel: kurzer Mast, runde Schale nach vorn, Arm mit Empfänger (die alte Stabantenne sah aus wie ein Grabkreuz)
  v.box(x, y, z, x + .25, y + 1, z + .25, '6b727b'); v.box(x - .25, y, z - .25, x + .5, y + .25, z + .5, '6b727b')
  for j, (a, b) in enumerate(((-.25, .5), (-.5, .75), (-.5, .75), (-.5, .75), (-.25, .5))): v.box(x + a, y + .75 + j * .25, z + .25, x + b, y + 1 + j * .25, z + .5, 'e4e8ec' if j else 'c9ced4')
  v.box(x - .25, y + 1.25, z + .25, x + .5, y + 1.75, z + .5, 'c9ced4'); v.box(x, y + 1.25, z + .5, x + .25, y + 1.5, z + 1, '6b727b'); v.box(x, y + 1.25, z + .75, x + .25, y + 1.75, z + 1, '3a4049')
def gable(v, x0, x1, z0, z1, y, c, c2, wall, over=.5):   # Stufendach, First entlang x
  n = 0; a, b = z0 - over, z1 + over; mid = (a + b) / 2
  while a < mid - .01:
    v.box(x0 - over, y + n * .25, a, x1 + over, y + n * .25 + .25, a + .5, c if n % 3 else c2); v.box(x0 - over, y + n * .25, b - .5, x1 + over, y + n * .25 + .25, b, c if n % 3 else c2)
    if b - a > 1: v.box(x0, y + n * .25, a + .5, x1, y + n * .25 + .25, b - .5, wall)
    a += .25; b -= .25; n += 1
  v.box(x0 - over, y + n * .25, mid - .25, x1 + over, y + n * .25 + .25, mid + .25, c2); return y + n * .25
def shell(W, D, H, wall, front=1.5, top=4, base='8f8b84'):   # Grundkörper mit Sockel
  v = V(.25, -W / 2 - .75, 0, -D - .75, W / 2 + .75, H + top, front); v.box(-W / 2, 0, -D, W / 2, H, 0, wall); v.box(-W / 2, 0, -D, W / 2, .5, 0, base); return v
def sides(v, W, D, floors, fh, y0=.75, n=2, w=1.25, h=1.5, back=True, **kw):
  for f in range(floors):
    for k in range(n):
      z = -D + (k + .5) * D / n; z = round(z * 4) / 4 + .125
      win(v, z, f * fh + y0, w, h, 'l', -W / 2, **kw); win(v, z, f * fh + y0, w, h, 'r', W / 2, **kw)
    if back:
      for k in range(3): win(v, round((-W / 2 + (k + .5) * W / 3) * 4) / 4 + .125, f * fh + y0, w, h, 'b', -D, **kw)

def flat(name, wall, rim, W=9, D=8, fl=4, fh=3, deco=0, awn=None, accent=None):   # bunte Flachdachhäuser
  H = fl * fh + .5; v = shell(W, D, H, wall, 1.5, 4.5); ac2 = accent or mul(wall, .82)
  v.speck(wall, .03, mul(wall, .92), mul(wall, 1.07))
  for f in range(1, fl): v.box(-W / 2 - .0, f * fh, -D, W / 2, f * fh + .25, .0, ac2); v.box(-W / 2, f * fh, 0, W / 2, f * fh + .25, .25, mul(wall, 1.12))
  for sx in (-1, 1): v.box(min(sx * W / 2, sx * (W / 2 - .5)), .5, -.25, max(sx * W / 2, sx * (W / 2 - .5)), H, 0, ac2)   # Eck-Lisenen
  n = 4 if W >= 11 else 3
  for f in range(fl):
    for c in range(n):
      x = round((-W / 2 + (c + .5) * W / n) * 4) / 4 + .125
      if f == 0:
        if c == n // 2: continue
        win(v, x, .75 + .25, 1.75, 1.5, sill='e6e2d8', lit=c == 0)
      else: win(v, x, f * fh + .85, 1.25, 1.5, sill='e6e2d8', box=(f + c + deco) % 3 == 0, shutter=ac2 if deco == 1 else None)
  dx = round((-W / 2 + (n // 2 + .5) * W / n) * 4) / 4; door(v, dx, 1.5, 2.25, R.choice(['7a4c2c', '2f6a8c', '8c2f36', '2f7a52'])); awning(v, dx - 1.25, dx + 1.25, 3.0 if fh >= 3 else 2.75, awn or rim)
  if deco != 1:   # Balkon
    y = 2 * fh; bx = round((-W / 2 + .5 * W / n) * 4) / 4; v.box(bx - 1.25, y, 0, bx + 1.25, y + .25, 1.25, 'cfcbc2')
    for i in range(11):
      if i % 2 == 0: v.box(bx - 1.25 + i * .25, y + .25, 1, bx - 1 + i * .25, y + 1, 1.25, '3a3f48')
    v.box(bx - 1.25, y + 1, 1, bx + 1.25, y + 1.25, 1.25, '3a3f48')
    for sx in (-1.25, 1): v.box(bx + sx, y + 1, 0, bx + sx + .25, y + 1.25, 1.25, '3a3f48')
    v.box(bx - 1, y + .25, .5, bx - .5, y + .75, 1, 'b0593a'); v.box(bx - 1, y + .75, .5, bx - .5, y + 1.25, 1, '55a53c')
  sides(v, W, D, fl, fh, 1)
  v.box(-W / 2 - .25, H - .25, -D - .25, W / 2 + .25, H + .75, .25, rim); v.box(-W / 2 - .25, H + .5, -D - .25, W / 2 + .25, H + .75, .25, mul(rim, 1.12)); v.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .75, -.25, None); v.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, -.25, 'a9adb2')
  if deco == 0: ac(v, -W / 4, -D * .6, H); antenna(v, W / 4, -D * .7, H)
  if deco == 1: garden(v, -W / 2 + 1, W / 2 - 3, -D + 1, -D / 2, H); ac(v, W / 2 - 1.5, -2, H)
  if deco == 2: tank(v, W / 4, -D * .6, H); ac(v, -W / 4, -D * .3, H)
  if deco == 3: v.box(-W / 2 + 1, H, -D + 1, -W / 2 + 3.5, H + 2.25, -D + 3.5, mul(wall, .9)); v.box(-W / 2 + .75, H + 2.25, -D + .75, -W / 2 + 3.75, H + 2.5, -D + 3.75, rim); v.box(-W / 2 + 1.75, H, -D + 3.25, -W / 2 + 2.75, H + 1.75, -D + 3.5, '5b4030'); garden(v, .5, W / 2 - 1, -3, -1, H)
  put(name, v)
def town(name, wall, beam, roof):   # Fachwerk-/Stadthaus mit Stufendach
  W, D, fl, fh = 9, 8.5, 3, 3; H = fl * fh; v = shell(W, D, H, wall, 1.5, 6)
  for f in range(1, fl + 1): v.box(-W / 2, f * fh - .25, -D, W / 2, f * fh, 0, beam); v.box(-W / 2, f * fh - .25, 0, W / 2, f * fh, .25, beam)
  for x in (-4.5, -1.75, 1.5, 4.25): v.box(x, .5, -.25, x + .25, H, 0, beam)
  for f in range(1, fl):   # Schrägbalken
    for i in range(4):
      for sx in (-1, 1): v.px(round(sx * 4.0 / .25) + (0 if sx < 0 else -1) + (i if sx < 0 else -i) * 0, round((f * fh + .25 + i * .5) / .25), -1, beam)
  for f in range(fl):
    for x in (-3.0, .125, 3.25):
      if f == 0 and x == .125: continue
      win(v, x, f * fh + .75 + (.25 if f == 0 else 0), 1.25, 1.5, shutter=None if f == 0 else beam, box=f > 0, sill='e6e2d8')
  door(v, 0, 1.5, 2.25, '5a3a24'); v.box(-1.25, 2.75, 0, 1.25, 3, 1, roof)
  sides(v, W, D, fl, fh, 1); t = gable(v, -W / 2, W / 2, -D, 0, H, roof, mul(roof, .86), wall)
  flue(v, 2, round(-D * .7 * 4) / 4, H + 1, t + 1.25)
  v.box(-1.25, H + .5, -2.5, 1.25, H + 2.25, -.0, wall); win(v, .125, H + .75, 1.25, 1, X=0, lit=True)
  for k in range(6): v.box(-1.75 + k * .25, H + 2.25 + k * .25, -3.5, 1.75 - k * .25, H + 2.5 + k * .25, .25, roof if k % 2 else mul(roof, .86))
  for sx in (-1, 1):   # Giebelfenster
    win(v, -D / 2 + .125, H + 1, 1.25, 1.25, 'r' if sx > 0 else 'l', sx * W / 2, lit=False)
  put(name, v)
def apart(name, wall, a2):
  W, D, fl, fh = 12, 9.5, 5, 3; H = fl * fh + .5; v = shell(W, D, H, wall, 1.5, 4, '4a4f58'); v.box(-W / 2, 0, -D, W / 2, 3, 0, '4a4f58')
  for f in range(1, fl + 1): v.box(-W / 2, f * fh, -D, W / 2, f * fh + .25, 0, 'f2efe8'); v.box(-W / 2, f * fh, 0, W / 2, f * fh + .25, .25, 'f2efe8')
  for x in (-4, 4): win(v, x + .0, .75, 3, 1.75, frame='2b2e36', cross=False, lit=x > 0)
  door(v, 0, 2, 2.25, glass=True, frame='2b2e36'); v.box(-1.75, 2.75, 0, 1.75, 3, 1.25, a2)
  for f in range(1, fl):
    v.box(-.75, f * fh + .25, -.25, .75, f * fh + 3, 0, a2); win(v, .125, f * fh + 1, .75, 1.5, frame=a2, cross=False)
    for x in (-3.5, 3.5):
      win(v, x + .125, f * fh + .75, 2.75, 1.75, frame='2b2e36', cross=False)
      if (f + (x > 0)) % 2: v.box(x - 1.75, f * fh, 0, x + 1.75, f * fh + .25, 1.25, 'dad6cc'); v.box(x - 1.75, f * fh + .25, 1, x + 1.75, f * fh + 1, 1.25, a2); v.box(x + 1, f * fh + .25, .25, x + 1.5, f * fh + 1.25, .75, '55a53c')
  sides(v, W, D, fl, fh, 1, 3, frame='2b2e36'); v.box(-W / 2 - .25, H, -D - .25, W / 2 + .25, H + .75, .25, '3d424c'); v.box(-W / 2 + .25, H + .25, -D + .25, W / 2 - .25, H + .75, -.25, None)
  ac(v, -4, -4, H + .25); ac(v, 4, -7, H + .25); garden(v, -1.5, 5, -4, -1, H + .25); antenna(v, -1, -7, H + .25, 3); put(name, v)
def brick(name, sign, awn, wall='a8523c'):
  W, D, fl, fh = 10, 8.5, 4, 3; H = fl * fh + .25; v = shell(W, D, H, wall, 1.5, 4.5); v.speck(wall, .09, mul(wall, .85), mul(wall, 1.12), mul(wall, .93))
  v.box(-W / 2, 0, -.25, W / 2, 3.25, 0, '2f3640'); v.box(-W / 2, 3.25, -.25, W / 2, 3.5, .25, 'e8dfcc')
  for x in (-3, 3): win(v, x, .75, 3, 1.75, frame='d9c08a', cross=False, lit=True)
  door(v, 0, 1.5, 2.25, '7a4c2c', 'd9c08a'); awning(v, -4.75, 4.75, 3.0, awn)
  for f in range(1, fl):
    for x in ((-3.5, 3.75) if f == 1 else (-3.25, .125, 3.5)): win(v, x - .0, f * fh + 1, 1.25, 1.5, sill='e8dfcc', frame='e8dfcc'); v.box(x - 1, f * fh + 2.75, 0, x + .75, f * fh + 3, .25, 'e8dfcc')
  sides(v, W, D, fl, fh, 1, frame='e8dfcc'); v.box(-W / 2 - .25, H - .5, -D - .25, W / 2 + .25, H + .25, .5, 'e8dfcc')
  for i in range(20): v.box(-W / 2 + i * .5, H - .75, 0, -W / 2 + i * .5 + .25, H - .5, .25, 'e8dfcc')
  v.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .5, 0, None); v.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, 0, '8d8f94'); tank(v, 2.5, -5, H); ac(v, -2.5, -3, H)
  for k in range(3):   # Feuertreppe rechts
    y = (k + 1) * 3 + .25; v.box(W / 2, y, -5, W / 2 + .75, y + .25, -1, '30343c'); v.box(W / 2 + .5, y + .75, -5, W / 2 + .75, y + 1, -1, '30343c')
    for i in range(12): v.box(W / 2 + .25, y - 3 + i * .25, -4.5 + i * .25, W / 2 + .75, y - 2.75 + i * .25, -4.25 + i * .25, '4a505a')
  put(name, v, text(sign, 0, 4, .0, 'e:ffe6a0', '232a34', frame='d9c08a'))
def cafe():
  W, D = 10, 8; wall = 'e0a860'; v = shell(W, D, 6, wall, 3.25, 5); v.speck(wall, .03, mul(wall, .92))
  v.box(-W / 2, 0, -.25, W / 2, 3.25, 0, '6a4630')
  for x in (-3, 1): win(v, x, .75, 3 if x < 0 else 2.5, 2, frame='f2e4c4', cross=False, lit=True)
  door(v, 3.75, 1.5, 2.25, '3f7a5a', 'f2e4c4'); awning(v, -4.75, 2.75, 3.5, 'c8483c', d=1.5); v.box(-W / 2, 3.25, -D, W / 2, 3.5, .25, 'f2e4c4')
  for x in (-3.25, .125, 3.5): win(v, x, 4, 1.25, 1.25, box=True, sill='f2e4c4', shutter='3f7a5a')
  sides(v, W, D, 2, 3, 1); gable(v, -W / 2, W / 2, -D, 0, 6, '8f3f30', '7a3326', wall); v.box(-3.5, 7, -6, -2.5, 10.5, -5, '8f4a38')
  for x in (-3.5, -.5):   # Tische mit Sonnenschirm
    v.box(x, 0, 2.75, x + .25, 2.5, 3, 'e8e4da'); v.box(x - .5, .75, 2.25, x + .75, 1, 3.5, 'f6f2ea')   # 3.7: Abstand zur Markise
    for k, r in enumerate((1, .75, .25)): v.box(x - r, 2.5 + k * .25, 2.75 - r, x + r + .25, 2.75 + k * .25, 3 + r, 'c8483c' if k % 2 == 0 else 'f6f2ea')
    for q in (-1, 1): v.box(x + q, 0, 2.5, x + q + .5, .5, 3, '8a5a36')
  put('b_cafe', v, text('CAFÉ', 0, 5.65, .5, 'e:ffe9b0', '4a3022', frame='f2e4c4'))
def tower():
  W, D, H = 11, 11, 28; g1, g2 = '4d7fa8', '3f6c92'; v = V(.25, -W / 2 - .25, 0, -D - .25, W / 2 + .25, H + 5, 2.5); v.box(-W / 2, 0, -D, W / 2, H, 0, g1)
  for y in range(3, H, 3): v.box(-W / 2, y, -D, W / 2, y + .5, 0, 'dfe5ea')
  for i in range(0, 11, 2):
    x = -W / 2 + i; v.box(x + .75, 3, -.25, x + 1, H, 0, 'b7c1ca'); v.box(x + .75, 3, -D, x + 1, H, -D + .25, 'b7c1ca')
    v.box(-W / 2, 3, -D + i + .75, -W / 2 + .25, H, -D + i + 1, 'b7c1ca'); v.box(W / 2 - .25, 3, -D + i + .75, W / 2, H, -D + i + 1, 'b7c1ca')
  for _ in range(46):   # erleuchtete und spiegelnde Büros
    y = 3 * R.randrange(1, 9) + .5; i = R.randrange(0, 5) * 2 + 1; c = wn() + 'ddd6c6' if R.random() < .3 else wn() + ('7fb4d8' if R.random() < .5 else g2); s = R.randrange(4)
    if s == 0: v.box(-W / 2 + i, y, -.25, -W / 2 + i + 1.75, y + 2.5, 0, c)
    if s == 1: v.box(-W / 2 + i, y, -D, -W / 2 + i + 1.75, y + 2.5, -D + .25, c)
    if s == 2: v.box(-W / 2, y, -D + i, -W / 2 + .25, y + 2.5, -D + i + 1.75, c)
    if s == 3: v.box(W / 2 - .25, y, -D + i, W / 2, y + 2.5, -D + i + 1.75, c)
  v.box(-W / 2, 0, -D, W / 2, 3, 0, '565d68'); door(v, 0, 3, 2.25, glass=True, frame='dfe5ea'); v.box(-3, 2.75, 0, 3, 3.25, 2.25, '2f3640'); v.box(-3, 2.75, 2, 3, 3, 2.25, 'e:9fe4ff')
  for x in (-4, 4): win(v, x, .75, 2, 1.75, frame='dfe5ea', cross=False, lit=True)
  v.box(-W / 2 - .25, H, -D - .25, W / 2 + .25, H + .75, .25, 'dfe5ea'); v.box(-W / 2 + .25, H + .25, -D + .25, W / 2 - .25, H + .75, -.25, None); v.box(-2.5, H + .25, -8, 2.5, H + 2.5, -4, 'aab4bd'); ac(v, 3.75, -3, H + .25); v.box(0, H + 2.5, -6, .25, H + 4.75, -5.75, 'e0e4e8'); v.box(0, H + 4.75, -6, .25, H + 5, -5.75, 'e:ff4a3a')
  put('b_tower', v)
def small(name, wall, roof):
  W, D = 8, 7; v = shell(W, D, 3, wall, 2.25, 4.5); v.speck(wall, .03, mul(wall, .93))
  for x in (-2.5, 2.75): win(v, x, 1, 1.25, 1.25, box=True, shutter=roof, sill='f4f1ea')
  door(v, 0, 1.5, 2, 'b0452f'); sides(v, W, D, 1, 3, 1); gable(v, -W / 2, W / 2, -D, 0, 3, roof, mul(roof, .85), wall)
  for x in (-1.5, 1.25): v.box(x, 0, 1.25, x + .25, 2.75, 1.5, 'f4f1ea')
  v.box(-1.75, 2.75, 0, 1.75, 3, 1.75, roof); v.box(-1.5, 3, 0, 1.5, 3.25, 1.5, mul(roof, .85)); v.box(-1.75, 0, 0, 1.75, .25, 1.75, 'b9b6ae'); flue(v, 2, -5, 4, 7.25)
  for i in range(33):   # Gartenzaun
    x = -4 + i * .25
    if abs(x) < 1.25: continue
    if i % 2 == 0: v.box(x, 0, 2, x + .25, 1, 2.25, 'f6f2ea')
    v.box(x, .5, 2, x + .25, .75, 2.25, 'f6f2ea')
  put(name, v)
def shop():   # ERZHANDEL: Tür links (dort endet der Weg), großes Schaufenster rechts
  W, D = 12, 9; wall = '5f7fa6'; v = shell(W, D, 7, wall, 1.75, 4); v.speck(wall, .03, mul(wall, .92)); v.box(-W / 2, 0, -.5, W / 2, 3.5, 0, '2b3240'); v.box(-W / 2, 0, -.25, W / 2, .5, 0, '4a5262')
  door(v, -4, 1.75, 2.5, '9a3d2c', 'ffcf5a'); v.box(-5.25, 3, 0, -2.75, 3.25, 1, 'ffcf5a')
  x0, x1 = -2.0, 5.5; v.box(x0 - .25, .25, -.25, x1 + .25, 3.25, 0, 'ffcf5a'); v.box(x0, .5, -2.5, x1, 3, 0, None); v.box(x0, .5, -2.75, x1, 3, -2.5, 'e:ffe9bd'); v.box(x0, .25, -2.5, x1, .5, 0, '7a5638')
  for y in (1.25, 2.25):   # Regale mit leuchtenden Erzen
    v.box(x0, y, -2.5, 3.0, y + .25, -1.75, '7a5638')
    for i in range(6): c = ['5ad1ff', 'ff4a6a', 'ffd23a', '2ee68a', 'cf86ff', 'ff9a4a'][(i + int(y)) % 6]; xx = x0 + .25 + i * .75; v.box(xx, y + .25, -2.25, xx + .5, y + .5, -1.75, 'e:' + c); v.box(xx, y + .5, -2, xx + .25, y + .75, -1.75, 'e:' + c)
  v.box(x0, .5, -1.0, 2.5, .75, -.5, '9b6b43')
  for i in range(4): v.box(x0 + .25 + i * 1.1, .75, -1.0, x0 + .75 + i * 1.1, 1, -.5, ['a8b0ba', 'e0793a', 'ffd23a', '86f3ff'][i])
  awning(v, x0 - .25, x1 + .25, 3.75, 'c8483c', d=1.5)
  for x in (-4, 0, 4): win(v, x + .125, 5.375, 1.75, 1.0, lit=True)
  sides(v, W, D, 2, 3.5, 1.25); v.box(-W / 2 - .25, 6.75, -D - .25, W / 2 + .25, 7.75, .25, 'f4f1ea'); v.box(-W / 2 + .25, 7, -D + .25, W / 2 - .25, 7.75, -.25, None)
  ac(v, -3.5, -5, 7); v.box(1, 7, -4, 4.5, 7.5, -3.5, '3a3f48')
  gm = V(.25, 1, 7, -4.5, 5, 11, -2.5)   # großer Kristall auf dem Dach
  gm.fn(1, 7.25, -4.5, 5, 11, -2.5, lambda x, y, z: (('e:8fe8ff' if x < 2.6 else 'e:4fc3f0') if y > 8.8 else ('e:6fd8fa' if x < 2.9 else 'e:37a8dc')) if abs(x - 2.75) * (1.0 if y < 9 else 1.25) + abs(z + 3.5) < (1.5 if y > 8.2 else .4 + (y - 7.25) * 1.1) - max(0, y - 9.4) * 1.0 else None)
  put('shop', v, gm, text('ERZHANDEL', 1, 4.1, .25, 'e:ffd35a', '1c2230', frame='ffcf5a'))
def hosp():
  W, D, fl, fh = 15, 10, 4, 3; H = fl * fh + .5; v = shell(W, D, H, 'eef1f4', 3.75, 2)
  for f in range(1, fl + 1): v.box(-W / 2, f * fh - .25, -D, W / 2, f * fh + .25, 0, 'e0463c')
  for f in range(1, fl):
    for k in range(5):
      if f == 3 and k < 3: continue
      win(v, -6 + k * 3 + .125, f * fh + .75, 2, 1.5, frame='b9c4ce', cross=False)
  door(v, 0, 2.5, 2.25, glass=True, frame='b9c4ce'); v.box(-3, 2.75, 0, 3, 3.25, 3.5, 'e0463c'); v.box(-3, 2.75, 3.25, 3, 3, 3.5, 'ffffff')
  for x in (-3, 2.75): v.box(x, 0, 3.25, x + .25, 2.75, 3.5, 'dfe5ea')
  v.box(-1.5, 9.75, 0, 1.5, 11.75, .25, 'ffffff'); v.box(-.25, 10, .25, .25, 11.5, .5, 'e:ff3b3b'); v.box(-.75, 10.5, .25, .75, 11, .5, 'e:ff3b3b')
  sides(v, W, D, fl, fh, 1, 3, frame='b9c4ce'); v.box(-W / 2 - .25, H, -D - .25, W / 2 + .25, H + .5, .25, 'e0463c'); v.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .5, -.25, None); v.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, -.25, 'c4c9ce')
  v.fn(-.5, H, -9.5, 7, H + .25, -1.5, lambda x, y, z: (lambda r: '6d747d' if r < 3.4 and not (r > 2.7) and not (abs(abs(x - 3.25) - 1) < .25 and abs(z + 5.5) < 1.5 or abs(z + 5.5) < .25 and abs(x - 3.25) < 1) else 'ffffff' if r < 3.4 else None)(math.hypot(x - 3.25, z + 5.5)))
  ac(v, -5, -5, H); ac(v, -5, -7.5, H); E1, E2 = einblick(v, -7, -2, .75, 2.5, 3.5, 'KLINIK', frame='b9c4ce'), einblick(v, 2, 7, .75, 2.5, 3.5, 'KLINIK', frame='b9c4ce'); put('b_hosp', v, E1, E2, text('KLINIK', -4.75, 9.75, 0, 'e:ffffff', 'e0463c', u=.125))
def food(name, kind):
  W, D, H = 10, 8, 4; c1, c2, sg = {'burger': ('e8452e', 'fff3dc', 'BURGER'), 'fries': ('ffc62e', 'e03a2c', 'POMMES'), 'drug': ('46b45a', 'f4f7f4', 'APOTHEKE')}[kind]
  v = shell(W, D, H, c2 if kind != 'fries' else 'fff3dc', 1.5, 5); v.box(-W / 2, 0, -D, W / 2, .5, 0, mul(c1, .8))
  win(v, -2.75, .75, 3.75, 2, frame=c1, cross=False, lit=True); win(v, 3.5, .75, 2, 2, frame=c1, cross=False, lit=True); door(v, 1, 1.5, 2.25, glass=True, frame=c1)
  awning(v, -4.75, 4.75, 3.25, c1, 'ffffff'); sides(v, W, D, 1, 3, 1, 3, frame=c1); v.box(-W / 2 - .25, H - .25, -D - .25, W / 2 + .25, H + .5, .25, c1); v.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .5, -.25, None); v.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, -.25, 'dadcde'); ac(v, 3, -6, H)
  cx, cz = -2, -3; extra = []
  if kind == 'burger':
    v.box(cx - .25, H, cz - .25, cx + .25, H + .75, cz + .25, '5b616a')
    def bg(x, y, z):
      r = math.hypot(x - cx, z - cz); q = y - H - .75
      if q < .5: return 'd99a45' if r < 1.8 else None
      if q < .75: return '6cc43a' if r < 2.1 + .15 * math.sin(math.atan2(z - cz, x - cx) * 7) else None
      if q < 1.25: return '6a3a24' if r < 1.9 else None
      if q < 1.5: return 'ffc936' if abs(x - cx) < 1.8 and abs(z - cz) < 1.8 else None
      if q < 1.75: return 'e0463c' if r < 1.7 else None
      if r * r / 3.7 + ((q - 1.75) / 1.4) ** 2 < 1: return 'fff0c8' if (round(x * 4) * 7 + round(z * 4) * 13 + round(y * 4) * 5) % 17 == 0 else 'e2a34e'
    v.fn(cx - 2.5, H + .75, cz - 2.5, cx + 2.5, H + 4.25, cz + 2.5, bg)
  elif kind == 'fries':
    for i in range(6):
      for j in range(3): h = R.choice([2.75, 3.25, 3.5, 3.75, 4]); v.box(cx - 1.5 + i * .5, H + .5, cz - .75 + j * .5, cx - 1.25 + i * .5, H + h, cz - .5 + j * .5, 'ffd95a' if (i + j) % 2 else 'f5c23c')
    for k in range(9): w = 1.25 + k * .05; v.box(cx - w, H + k * .25, cz - 1, cx + w, H + .25 + k * .25, cz + 1, None if k > 7 else 'e03a2c')
    v.box(cx - .5, H + .75, cz + 1, cx + .5, H + 1.5, cz + 1.25, 'ffc62e')
  else:
    v.box(cx - .5, H, cz - .25, cx + .5, H + 3.5, cz + .25, 'e:4fe06a'); v.box(cx - 1.75, H + 1.25, cz - .25, cx + 1.75, H + 2.25, cz + .25, 'e:4fe06a')
  put(name, v, text(sg, 0 if kind != 'drug' else 1.5, 3.65, .25, 'e:fff6d8', mul(c1, .55)))

# ---------- Stadtmöbel, Bäume ----------
def blob(v, cx, cy, cz, rx, ry, rz, cols, rough=.16, seed=1):
  rs = np.random.RandomState(seed); n = rs.rand(64, 64, 64); u = v.u
  def f(x, y, z):
    a, b, c = int(x / u + 99), int(y / u + 99), int(z / u + 99); d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2
    if d > 1 + (n[a % 64, b % 64, c % 64] - .6) * rough * 2: return None
    t = (y - cy) / ry * .75 + (n[a // 2 % 64, b // 2 % 64, c // 2 % 64] - .5) * 1.1
    return cols[0] if t > .45 else cols[1] if t > -.25 else cols[2]
  v.fn(cx - rx - u, max(0, cy - ry - u), cz - rz - u, cx + rx + u, cy + ry + u, cz + rz + u, f)
LEAF = {'l': ('8fd84e', '6fc03c', '4f9a30'), 'm': ('6cbf45', '4fa036', '3a7f2a'), 'k': ('ffc3dc', 'f79cc2', 'dd76a6'), 'o': ('ffbe4a', 'f0963a', 'cf6f2a')}
def tree(name, u, th, crown, lc, seed, tw=None):
  tw = tw or u; r = max(c[3] for c in crown) + .75; v = V(u, -r, 0, -r, r, max(c[1] + c[4] for c in crown) + .75, r)
  v.box(-tw / 2 if tw > u else 0, 0, -tw / 2 if tw > u else 0, tw / 2 if tw > u else u, th, tw / 2 if tw > u else u, '7a5232')
  if u < .5: v.speck('7a5232', .2, '684427')
  for i, (x, y, z, a, b) in enumerate(crown): blob(v, x, y, z, a, b, a, LEAF[lc], seed=seed + i)
  put(name, v)
def street():   # 3.9: Straßenmöbel im feinen Raster (1/16 Block) und in echten Maßen – ein Mensch ist 2 Blöcke groß
  U = 1 / 16; ST, SD, SL = '3b4149', '2b3037', '596069'
  def G(x0, y0, z0, x1, y1, z1): return V(U, x0 * U, y0 * U, z0 * U, x1 * U, y1 * U, z1 * U)
  def b(v, x0, y0, z0, x1, y1, z1, c): v.box(x0 * U, y0 * U, z0 * U, x1 * U, y1 * U, z1 * U, c)
  def tube(v, cx, cz, y0, y1, r, c, r1=None):   # rund, Angaben in Pixeln; r1 = Radius oben
    for y in range(y0, y1):
      q = r + ((r if r1 is None else r1) - r) * (y - y0) / max(1, y1 - y0 - 1)
      for x in range(int(cx - r - 2), int(cx + r + 3)):
        for z in range(int(cz - r - 2), int(cz + r + 3)):
          if (x + .5 - cx) ** 2 + (z + .5 - cz) ** 2 <= q * q: v.px(x, y, z, c(x, y, z) if callable(c) else c)
  # Straßenlaterne: Sockel mit Klappe, schlanker Mast, gebogener Ausleger, flacher Leuchtenkopf
  v = G(-6, 0, -6, 6, 98, 28); tube(v, 0, 0, 0, 2, 4.2, SD); tube(v, 0, 0, 2, 18, 3.2, ST); tube(v, 0, 0, 18, 20, 3.7, SL); tube(v, 0, 0, 20, 50, 2.1, ST); tube(v, 0, 0, 50, 88, 1.5, ST); b(v, -1, 6, 3, 1, 14, 4, SL)
  for k in range(15): t = k / 14; y = 87 + round(7 * math.sin(t * 1.57)); z = round(t * 15); b(v, -1, y - 1, z - 1, 1, y + 1, z + 1, ST)
  b(v, -3, 92, 13, 3, 95, 26, SL); b(v, -2, 95, 14, 2, 96, 25, ST); b(v, -2, 91, 15, 2, 92, 25, 'e:fff1c4'); put('lamp', v, bottom=True)
  # Parklaterne: Gusseisen mit Glaskopf und Haube
  v = G(-7, 0, -7, 7, 66, 7); tube(v, 0, 0, 0, 3, 5.2, SD); tube(v, 0, 0, 3, 6, 3.7, ST); tube(v, 0, 0, 6, 9, 2.6, ST); tube(v, 0, 0, 9, 46, 1.6, ST); tube(v, 0, 0, 14, 16, 2.6, SL); tube(v, 0, 0, 38, 40, 2.6, SL); tube(v, 0, 0, 46, 48, 4.2, SD); b(v, -3, 48, -3, 3, 56, 3, 'e:fff1c4')
  for x in (-4, 3):
    for z in (-4, 3): b(v, x, 48, z, x + 1, 56, z + 1, SD)
  tube(v, 0, 0, 56, 58, 6.2, SD); tube(v, 0, 0, 58, 60, 4.2, ST); tube(v, 0, 0, 60, 62, 2.2, ST); tube(v, 0, 0, 62, 65, .9, SL); put('lamp2', v, bottom=True)
  # Bank: fünf Sitzlatten, geneigte Lehne aus drei Latten, Gussfüße mit Armlehnen
  v = G(-18, 0, -9, 18, 20, 8); W1, W2 = 'a8703f', '946035'
  for i, z in enumerate((-5, -3, -1, 1, 3)): b(v, -16, 9 + (z == -5), z, 16, 10 + (z == -5), z + 1, W1 if i % 2 else W2); b(v, -16, 9, z, 16, 10, z + 1, W1 if i % 2 else W2)
  for i, (y, z) in enumerate(((12, -6), (15, -7), (18, -8))): b(v, -16, y, z, 16, y + 2, z + 1, W2 if i % 2 else W1)
  for x in (-14, 12):
    b(v, x, 0, 3, x + 2, 9, 4, SD); b(v, x, 0, -6, x + 2, 9, -5, SD); b(v, x, 7, -6, x + 2, 9, 5, SD); b(v, x, 0, -7, x + 2, 1, -4, SD); b(v, x, 0, 2, x + 2, 1, 5, SD)
    for y in range(9, 20): b(v, x, y, -7 - (y - 9) // 4, x + 2, y + 1, -6 - (y - 9) // 4, SD)
    b(v, x, 14, -7, x + 2, 15, 4, SD); b(v, x, 9, 3, x + 2, 14, 4, SD)
  put('bench', v, bottom=True)
  # Mülleimer: runder Stahlbehälter am Pfosten, Einwurf unter der Haube
  v = G(-6, 0, -7, 6, 22, 6); tube(v, 0, -5, 0, 20, 1.1, SL); tube(v, 0, 0, 5, 15, 4.4, lambda x, y, z: '3d4a45' if y in (5, 14) else '587068' if (x + z) % 3 else '4c625b'); tube(v, 0, 0, 14, 15, 3.4, '15181b')
  for x, z in ((-4, -1), (3, -1), (-1, -4)): b(v, x, 15, z, x + 1, 18, z + 1, SD)
  tube(v, 0, 0, 18, 19, 4.8, '3d4a45'); tube(v, 0, 0, 19, 20, 3.2, '4c625b'); put('bin', v, bottom=True)
  # Verkehrsschild: dünner Mast, runde Tafel mit rotem Rand
  v = G(-7, 0, -2, 8, 52, 3); tube(v, 0, 0, 0, 50, 1.1, 'aeb4bc')
  for x in range(-6, 7):
    for y in range(38, 51):
      q = math.hypot(x + .0, y - 44)
      if q < 6.4: v.px(x, y, 1, 'd8332b' if q > 4.4 else 'f7f7f4'); v.px(x, y, 0, '9aa0a8') if abs(x) > 1 else None
  put('sign', v, bottom=True)
  # Hydrant: Säule mit Flansch, Haube und zwei Abgängen
  v = G(-6, 0, -5, 6, 19, 5); tube(v, 0, 0, 0, 1, 4, '7a1f1a'); tube(v, 0, 0, 1, 12, 2.4, 'c92f27'); tube(v, 0, 0, 7, 8, 3, 'a3251f'); tube(v, 0, 0, 12, 13, 3.2, 'a3251f'); tube(v, 0, 0, 13, 16, 2.6, 'c92f27', 1.4); tube(v, 0, 0, 16, 17, 1, 'aeb4bc')
  for x0, x1 in ((-5, -2), (2, 5)): b(v, x0, 9, -1, x1, 11, 1, 'aeb4bc')
  put('hydrant', v, bottom=True)
  # Pflanzkübel: Betontrog mit Rand und Sockelfuge, Erde, niedrige Büsche und kleine Blüten
  v = G(-17, 0, -7, 17, 20, 7); b(v, -14, 0, -4, 14, 1, 4, '8e8a80'); b(v, -15, 1, -5, 15, 8, 5, 'bdb8ac'); b(v, -16, 7, -6, 16, 9, 6, 'cbc6ba'); b(v, -14, 8, -4, 14, 9, 4, '4f3a2a')
  for cx, rr in ((-9, 4.2), (0, 4.8), (9, 4.2)):
    for x in range(-15, 15):
      for z in range(-5, 5):
        for y in range(8, 15):
          q = ((x + .5 - cx) / rr) ** 2 + ((z + .5) / 4.4) ** 2 + ((y - 8) / 5.2) ** 2
          if q < 1 and R.random() < .93: v.px(x, y, z, R.choice(['3f8a34', '4b9a3c', '58a846']) if q < .72 or R.random() < .86 else R.choice(['f07a8c', 'f5cf55', 'f4f1ea', 'b98ae0']))
  put('planter', v, bottom=True)
def props():
  U = .125
  street()
  for nm, u, th, cr, lc, sd, tw in [('tree_s', .25, 2, [(0, 3, 0, 1.15, 1.25)], 'l', 3, .5), ('tree_s2', .25, 2, [(0, 3.2, 0, 1.0, 1.5)], 'm', 9, .5), ('tree_k', .25, 2, [(0, 3, 0, 1.25, 1.1), (.4, 3.7, .2, .7, .6)], 'k', 5, .5),
      ('tree_b', .25, 2.75, [(0, 4, 0, 1.8, 1.4), (-.7, 4.9, .4, 1.1, .9), (.9, 3.6, -.5, 1.0, .8)], 'l', 21, .5), ('tree_o2', .25, 2.75, [(0, 4, 0, 1.6, 1.6), (.5, 5.2, 0, .9, .8)], 'o', 31, .5),
      ('tree_r', .5, 2.5, [(0, 4, 0, 1.9, 1.7)], 'l', 41, 1), ('tree_o', .5, 2.5, [(0, 4.5, 0, 1.6, 2.2)], 'm', 47, 1), ('tree_g', .5, 3, [(0, 5, 0, 2.4, 2.1), (1, 6, .5, 1.4, 1.2)], 'm', 53, 1), ('tree_a', .5, 2.5, [(0, 4.2, 0, 1.8, 1.8)], 'o', 59, 1)]: tree(nm, u, th, cr, lc, sd, tw)
  v = V(.5, -2.5, 0, -2.5, 2.5, 8, 2.5); v.box(-.5, 0, -.5, .5, 1.5, .5, '6a4629')   # Tanne in Etagen
  for y, r, c in ((1.5, 2, '2c6e3a'), (2, 2, '2f7a3f'), (2.5, 1.5, '2f7a3f'), (3, 1.5, '37884a'), (3.5, 1.5, '2f7a3f'), (4, 1, '37884a'), (4.5, 1, '409a54'), (5, .5, '409a54'), (5.5, .5, '4cab60')): v.fn(-r, y, -r, r, y + .5, r, lambda a, b, q: c if abs(a) + abs(q) < r * 1.55 else None)
  put('tree_p', v)
  v = V(.25, -1, 0, -1, 1.25, 1.5, 1); blob(v, 0, .4, 0, .75, .7, .7, LEAF['m'], seed=71); blob(v, .5, .3, .2, .55, .5, .5, LEAF['l'], seed=72); put('bush', v)
  v = V(U, -.5, 0, -.5, .5, .75, .5)   # Blumenbüschel
  for x, z, h, c in ((-.25, 0, 3, 'ff6b7d'), (.125, .25, 4, 'ffd84a'), (.25, -.25, 3, 'ffffff'), (-.125, -.375, 2, 'c78bff')): v.box(x, 0, z, x + U, h * U, z + U, '4f9a30'); v.box(x, h * U, z, x + U, (h + 1) * U, z + U, c); v.box(x + U, 0, z, x + 2 * U, U, z + U, '6fc03c')
  put('flower', v)
  v = V(.25, -.5, 0, -.5, .5, .25, .5); v.box(-.5, 0, -.5, .5, .25, .5, '34363b'); ASSETS['shadow'] = [(x, 0 if y <= 0 else 1, z, *q) for x, y, z, *q in mesh(v, ao=False) if q[1] == 127]
  # Baustelle
  v = V(.25, -6, 0, -8.25, 6, 7.5, .5); C = 'bdb9b0'
  for f in range(2): v.box(-5.5, 3 * f + 3, -7.5, 5.5, 3 * f + 3.25, -.5, C)
  v.box(-5.75, 0, -7.75, 5.75, .25, -.25, '9d9990')
  for x in (-5.5, -2, 1.5, 5):
    for z in (-7.5, -4, -1): v.box(x, 0, z, x + .5, 6.25 if z < -1 else 3.25, z + .5, C)
    for z in (-7.5, -4): v.box(x + .25, 6.25, z + .25, x + .5, 7, z + .5, 'a4552f')
  v.box(-5.5, .25, -7.5, -1.5, 3, -7.25, 'b0593a'); v.box(-5.5, .25, -7.5, -5.25, 2, -1, 'b0593a'); v.speck('b0593a', .15, '96482e', 'c46a48')
  for y in (0, 3): v.box(-5.75, y + 2, 0, 5.75, y + 2.25, .5, 'c99a5a')
  for x in (-5.75, -2, 1.75, 5.5): v.box(x, 0, .25, x + .25, 6, .5, 'd9b23a')
  v.box(2.5, .25, -3, 4, 1, -2, 'c99a5a'); v.box(2.5, 3.25, -5, 4, 4, -4, 'b0593a'); v.box(-3.5, 3.25, -3, -3, 5, -2.75, 'f2762e'); put('site', v, bottom=True)
  Y, Y2 = 'f6c62e', 'd9a51e'; v = V(.25, -7, 0, -1.25, 12.5, 24.5, 1.25); v.box(-1.25, 0, -1.25, 1.25, .5, 1.25, '9d9990')
  for sx in (-.75, .5):
    for sz in (-.75, .5): v.box(sx, .5, sz, sx + .25, 20, sz + .25, Y)
  for k in range(78):
    t = k % 10; q = t if t < 5 else 9 - t; y = .5 + k * .25; p = -.5 + q * .25
    for sz in (-.75, .5): v.box(p, y, sz, p + .25, y + .25, sz + .25, Y2)
    for sx in (-.75, .5): v.box(sx, y, p, sx + .25, y + .25, p + .25, Y2)
  v.box(-1, 19.5, -1, 1, 20, 1, Y); v.box(.75, 20, -.75, 2, 21.5, .5, 'f4f1ea'); v.box(1.75, 20.5, -.5, 2, 21.25, .25, GL)
  for z in (-.5, .25): v.box(-6.5, 21.5, z, 12.25, 21.75, z + .25, Y)
  v.box(-6, 22.5, -.25, 11, 22.75, .25, Y); v.box(-.25, 20, -.25, .25, 24.25, .25, Y); v.box(-.25, 24.25, -.25, .25, 24.5, .25, 'e:ff4a3a')
  for k in range(70): x = -6.25 + k * .25; t = k % 6; v.box(x, 21.75 + (t if t < 3 else 5 - t) * .25, -.25, x + .25, 22 + (t if t < 3 else 5 - t) * .25, .25, Y2)
  v.box(-6.5, 20, -.75, -4.75, 21.5, .75, '8d949c'); v.box(8, 14, 0, 8.25, 21.5, .25, '30343c'); v.box(7.25, 13, -.75, 9.25, 14, 1, 'b0593a'); put('crane', v, bottom=True)
  v = V(.25, -5, 0, -.25, 5, 1.75, .25)
  for i in range(40): v.box(-5 + i * .25, .5, 0, -4.75 + i * .25, 1.5, .25, 'e0463c' if (i // 3) % 2 else 'ffffff')
  for x in (-4.75, -.25, 4.5): v.box(x, 0, -.25, x + .25, 1.75, .25, '5b616a')
  put('fence', v, bottom=True)
  def cyl(r0, r1, c): return lambda x, y, z: c if r0 <= math.hypot(x, z) < r1 else None
  v = V(.25, -3.25, 0, -3.25, 3.25, 4, 3.25); v.fn(-3.25, 0, -3.25, 3.25, .75, 3.25, cyl(2.6, 3.2, 'd8d2c4')); v.fn(-3, 0, -3, 3, .5, 3, lambda x, y, z: ('e:8fdcff' if (round(x * 4) * 5 + round(z * 4) * 3) % 11 == 0 else 'e:58bff0') if math.hypot(x, z) < 2.6 else None)
  v.box(-.5, 0, -.5, .5, 2, .5, 'c4bdad'); v.fn(-1.5, 1.75, -1.5, 1.5, 2.25, 1.5, cyl(0, 1.45, 'd8d2c4')); v.fn(-1.25, 2, -1.25, 1.25, 2.25, 1.25, cyl(0, 1.1, 'e:8fdcff')); v.box(-.25, 2.25, -.25, .25, 3.5, .25, 'e:c4efff')
  for a, b in ((.5, 0), (-.75, 0), (0, .5), (0, -.75)): v.box(a, 3, b if b else -.125, a + .25, 3.25, (b if b else -.125) + .25, 'e:c4efff'); v.box(a * 2.2, .5, b * 2.2, a * 2.2 + .25, 1.75, b * 2.2 + .25, 'e:aee6ff')
  put('fountain', v)
  v = V(U, -1, 0, -.75, 1, 4.25, 1); v.box(-.125, 0, -.5, .125, 3, -.25, '5b616a'); v.box(-.875, 2.75, -.25, .875, 4, -.125, 'ffffff'); v.box(-.375, 2.875, -.125, .375, 3.5, 0, 'e0463c'); v.box(-.25, 3, -.125, .25, 3.375, 0, 'ffffff')
  for a in range(-3, 3):
    for b in range(0, 6):
      if a in (-3, 2) or b in (0, 5): v.px(a, 23, b, 'f2762e'); v.px(a, 22 - (a + b) % 2, b, 'ffffff'); v.px(a, 20 + (a + b) % 2, b, 'ffffff')
  put('hoop', v, bottom=True)
  v = V(.25, -1.25, 0, -2, 1.25, 29.5, 1.5)
  for y in range(0, 28): r = .9 - y * .02; v.fn(-1, y, -1, 1, y + 1, 1, cyl(0, r, 'f2f5f7' if y % 7 else 'dfe5ea'))
  v.box(-.75, 27.5, -1.75, .75, 29, 1, 'f2f5f7'); v.box(-.5, 27.75, 1, .5, 28.75, 1.5, 'e0463c'); put('turbine', v)
  v = V(.25, -1.5, 0, -2.5, 1.5, 29.5, 1.5)   # zweite Bauart: Gittermast unten, runde Gondel, blaue Streifen
  for y in range(0, 28): r = 1.1 - y * .025; v.fn(-1.25, y, -1.25, 1.25, y + 1, 1.25, cyl(0, r, '3f7fb8' if y in (4, 5) else 'eceff2' if y % 5 else 'd5dade'))
  v.fn(-1, 27.25, -2.25, 1, 29.25, 1, lambda x, y, z: 'e6eaee' if math.hypot(x, y - 28.25) < 1 - max(0, -z - 1.2) * .5 else None); v.box(-.25, 29, -1.5, .25, 29.5, -1, 'e0463c'); v.box(-.5, 27.75, 1, .5, 28.75, 1.5, 'c3ccd4'); put('turbine2', v)
  v = V(.25, -10.5, -10.5, -.5, 10.5, 10.5, .5); v.box(-.5, -.5, -.5, .5, .5, .5, 'e0463c')
  for k in range(3):
    a = k * 2 * math.pi / 3
    for i in range(2, 80): r = i * .125; w = .55 - r * .035; [v.box(math.cos(a) * r - math.sin(a) * q * w - .125, math.sin(a) * r + math.cos(a) * q * w - .125, 0, math.cos(a) * r - math.sin(a) * q * w + .125, math.sin(a) * r + math.cos(a) * q * w + .125, .25, 'e0463c' if r > 9 else 'f6f8fa') for q in (-.8, -.4, 0, .4)]
  put('rotor', v, bottom=True)
  for n, bl in enumerate(([(0, 0, 0, 7, 2, 4), (4, 1, 1, 5, 2.5, 3), (-5, .5, -1, 4, 1.5, 3)], [(0, 0, 0, 5, 1.6, 3), (-3, 1, 0, 4, 2, 3)], [(0, 0, 0, 9, 2, 4), (-3, 1.6, 1, 5, 2.4, 3), (5, 1, -1, 4, 2, 3)])):
    v = V(1, -13, -2, -7, 13, 7, 7)
    for x, y, z, a, b, c in bl: v.fn(-13, 0, -7, 13, 7, 7, lambda p, q, r: ('t1' if q > 1 else 't1:e4') if ((p - x) / a) ** 2 + ((q - y - .5) / b) ** 2 + ((r - z) / c) ** 2 < 1 else None)
    put('cloud%d' % (n + 1), v, bottom=True)

def details():   # 3.0: mehr Stadtleben (Würfel 1/8 Block)
  U = .125; K = '2b2f38'
  U = 1 / 16; K = '2b3037'
  v = V(U, -.5, 0, -.5, .5, 4.5, .625); g = lambda x0, y0, z0, x1, y1, z1, c: v.box(x0 * U, y0 * U, z0 * U, x1 * U, y1 * U, z1 * U, c)
  g(-4, 0, -4, 4, 2, 4, K); g(-2, 2, -2, 2, 14, 2, '4a5058'); g(-1, 14, -1, 1, 64, 1, '4a5058'); g(-2, 38, -1, 2, 40, 2, '4a5058'); g(-3, 38, 0, 3, 60, 3, '1d2026'); g(-4, 37, -1, 4, 61, 0, '1d2026')
  for y, c in ((52, '4a1c19'), (46, '4d3f1c'), (40, '1c4128')):
    g(-2, y, 3, 2, y + 4, 4, c); g(-3, y + 4, 3, 3, y + 5, 7, '1d2026'); g(-3, y + 1, 3, -2, y + 4, 6, '1d2026'); g(2, y + 1, 3, 3, y + 4, 6, '1d2026')
  g(-2, 19, -4, 2, 26, -1, 'e8b820'); g(-1, 21, -5, 1, 23, -4, '30343c'); g(-1, 24, -5, 1, 25, -4, 'f7f5ee'); put('ampel', v, bottom=True)
  # 5.7: Fußgängerampel (Kopf allein für den Mast der Autoampel, oder mit eigenem Mast) und Zebrastreifen-Schild
  for n, mast in (('fg_kopf', 0), ('fg_ampel', 1)):
    v = V(U, -.5, 0, -.5, .5, 3, .5)
    if mast: g(-3, 0, -3, 3, 2, 3, K); g(-2, 2, -2, 2, 12, 2, '4a5058'); g(-1, 12, -1, 1, 40, 1, '4a5058'); g(-2, 19, -4, 2, 26, -1, 'e8b820'); g(-1, 21, -5, 1, 23, -4, '30343c')
    g(-3, 28, 1, 3, 39, 4, '1d2026'); g(-2, 34, 4, 2, 38, 5, '4a1c19'); g(-2, 29, 4, 2, 33, 5, '1c4128'); g(-3, 38, 4, 3, 39, 6, '1d2026'); g(-3, 33, 4, 3, 34, 6, '1d2026'); put(n, v, bottom=True)
  v = V(U, -.75, 0, -.25, .75, 4.25, .25); g(-1, 0, -1, 1, 64, 1, 'aeb4bc')
  for z0, z1, d in ((1, 2, 1), (-2, -1, -1)):
    g(-9, 46, z0, 9, 64, z1, '1f56b0'); g(-8, 63, z0, 8, 64, z1, 'f7f5ee'); g(-8, 46, z0, 8, 47, z1, 'f7f5ee')
    for r in range(13): h = (13 - r) * .5; g(-round(h), 48 + r, z0, round(h) or 1, 49 + r, z1, 'f7f5ee')
    for x0, y0, x1, y1 in ((0, 56, 1, 58), (-1, 53, 1, 56), (-2, 54, -1, 55), (1, 54, 2, 55), (-2, 50, -1, 53), (1, 50, 2, 53), (-4, 48, -2, 49), (0, 48, 2, 49), (4, 48, 5, 49)): g(x0, y0, z0, x1, y1, z1, '1d2026')
  put('schild_fgu', v, bottom=True)
  # Briefkasten: gelber Kasten auf zwei Füßen, Einwurfschlitz, Leerungsschild
  v = V(U, -.5, 0, -.5, .5, 1.75, .5); g(-5, 0, -2, -3, 8, 0, '6b727b'); g(3, 0, -2, 5, 8, 0, '6b727b'); g(-6, 8, -4, 6, 23, 4, 'f5bf1e'); g(-5, 23, -3, 5, 24, 3, 'f5bf1e'); g(-6, 8, -4, 6, 9, 4, 'd9a312'); g(-4, 19, 4, 4, 20, 5, '1d2026'); g(-5, 20, 4, 5, 21, 5, 'd9a312'); g(-3, 11, 4, 3, 16, 5, 'f7f5ee'); g(-2, 14, 4, 2, 15, 5, '4a5058'); g(-2, 12, 4, 1, 13, 5, '4a5058'); put('briefkasten', v, bottom=True); U = .125
  v = V(U, -.375, 0, -.375, .375, 1, .375); v.box(-.25, 0, -.25, .25, .125, .25, 'f2762e'); v.box(-.125, .125, -.125, .125, .75, .125, 'f2762e'); v.box(-.125, .375, -.125, .125, .5, .125, 'ffffff'); put('huetchen', v)
  v = V(U, -.75, 0, -.75, .75, 1.125, .75); v.box(-.5, 0, -.5, .5, 1, .5, 'b0703e'); [v.box(a, 0, b, a + U, 1, b + U, '7a4a28') for a in (-.5, .375) for b in (-.5, .375)]; [v.box(-.5, y, z, .5, y + U, z + U, '7a4a28') for y in (0, .875) for z in (-.5, .375)]; [v.box(x, y, -.5, x + U, y + U, .5, '7a4a28') for y in (0, .875) for x in (-.5, .375)]; v.box(-.375, .625, -.375, .375, 1, .375, None); v.box(-.375, .5, -.375, .375, .625, .375, '3a2618'); [v.box(-.375 + i * .25, .625, -.375 + j * .25, -.125 + i * .25, .75 + ((i * 2 + j) % 3) * U, -.125 + j * .25, ['ffd23a', '5ad1ff', 'ff4a6a', '2ee68a'][(i + j * 3) % 4]) for i in range(3) for j in range(3)]; put('kiste', v)
  v = V(U, -1, 0, -1.25, 1, 1.75, 1.25)   # Lore mit Erzen
  for x in (-.5, .375): v.box(x, 0, -1.25, x + U, .125, 1.25, '8d949c')
  for z in (-1, 0, .875): v.box(-.75, 0, z, .75, .0625 + U / 2, z + .25, '6b4629')
  v.box(-.625, .375, -.75, .625, 1.125, .75, '5b616a'); v.box(-.5, .5, -.625, .5, 1.125, .625, None); v.box(-.5, .5, -.625, .5, 1, .625, '6d7482'); v.box(-.625, 1.125, -.75, .625, 1.25, -.625, '3a404b'); v.box(-.625, 1.125, .625, .625, 1.25, .75, '3a404b')
  for x in (-.625, .5):
    for z in (-.5, .25): v.box(x, .125, z, x + U, .5, z + .375, '1d1f25')
  for i, c in enumerate(['5ad1ff', 'ffd23a', 'ff4a6a', '2ee68a', 'cf86ff', 'ff9a4a', 'ffd23a', '5ad1ff']): x, z = -.5 + (i % 4) * .25, -.5 + (i // 4) * .5; v.box(x, 1, z, x + .25, 1.125 + (i * 5 % 3) * U, z + .25, 'e:' + c)
  put('lore', v, bottom=True)
  for n, (a, b) in enumerate(((1, 0), (-1, 0))):   # Vogel, zwei Flügelstellungen
    v = V(U, -.875, -.375, -.5, .875, .5, .5); v.box(-.125, -.125, -.375, .125, .125, .25, 'f4f7fb'); v.box(-.125, 0, .25, .125, .125, .375, 'ff9a2e'); v.box(-.125, 0, -.5, .125, .125, -.375, 'c3ccd8')
    for s_ in (-1, 1): v.box(min(s_ * .125, s_ * .5), 0, -.125, max(s_ * .125, s_ * .5), .125, .125, 'f4f7fb'); v.box(min(s_ * .5, s_ * .75), U * a, -.125, max(s_ * .5, s_ * .75), U * a + U, .125, '8591a3')
    put('vogel%d' % (n + 1), v, bottom=True)


# ---------- Autos (Front +z) ----------
def car(name, L, W, H, kind):
  U = .125; l, w = L / 2, W / 2; T, TD = 't1', 't1:c8'; v = V(U, -w - .125, 0, -l - .125, w + .125, H + .5, l + .125); g, gh = '2c4660', '5f8cb0'; by = .875 if kind != 'van' else 1.0
  v.box(-w, .25, -l, w, by, l, T); v.box(-w, .25, -l, w, .375, l, '2b2e36'); v.box(-w, by - .125, -l, w, by, l, TD); v.box(-w + U, by - .125, -l + U, w - U, by, l - U, T)
  if kind == 'bus' or kind == 'truck': pass
  z0, z1 = {'hatch': (-l + .125, .75), 'sedan': (-l + 1, .875), 'taxi': (-l + 1, .875), 'police': (-l + 1, .875), 'van': (-l + .125, l - .75), 'truck': (.625, l - .25)}[kind]
  v.box(-w + U, by, z0, w - U, H, z1, g)   # Kabine: Glas, Dach, Säulen
  v.box(-w + U, H - .125, z0, w - U, H, z1, T)
  for z in (z0, (z0 + z1) / 2 - .0, z1 - U):
    for x in (-w + U, w - 2 * U): v.box(x, by, z, x + U, H, z + U, T)
  for x in (-w + U, w - 2 * U): v.box(x, by + .25, z0 + .375, x + U, by + .375, z0 + .625, gh); v.box(x, by + .125, z0 + .25, x + U, by + .25, z0 + .5, gh)
  v.box(-w + .5, by + .125, z1 - U, -w + .75, H - .25, z1, gh); v.box(-w + .75, by, z1 - U, -w + .875, H - .375, z1, gh)
  if kind in ('hatch', 'sedan', 'taxi', 'police'): v.box(-w + .125, by, z1, w - .125, by + .125, z1 + .25, TD)
  if kind == 'van': v.box(-w + U, by, z0 + U, w - U, H - U, .75, T); v.box(-w, by + .125, -1.5, w, by + .25, .5, 'ffffff')
  if kind == 'truck': v.box(-w, by, -l, w, H + .375, .5, 'f4f1ea'); v.box(-w, by + .5, -l, w, by + .75, .5, T); v.box(-w, by, -l, w, by + .125, .5, '8d949c')
  for x in (-w + .125, w - .5): v.box(x, .5, l - U, x + .375, .75, l, 'e:fff7d6'); v.box(x, .5, -l, x + .375, .75, -l + U, 'e:ff3b30')
  v.box(-w + .5, .375, l - U, w - .5, .625, l, '30343c'); v.box(-w, .25, l - U, w, .375, l + U, 'c9ced4'); v.box(-w, .25, -l - U, w, .375, -l + U, 'c9ced4'); v.box(-.25, .5, -l, .25, .625, -l + U, 'ffffff')
  for sx in (-1, 1): a = w if sx > 0 else -w - U; v.box(a, by, z1 - .375, a + U, by + .125, z1 - .125, TD)
  for z in (-l + .75, l - .75):   # Räder: rund aus Würfeln, Felge
    for sx in (-1, 1):
      a0, a1 = (w - .25, w) if sx > 0 else (-w, -w + .25)
      v.box(a0, .25, z - .5, a1, .875, z + .5, '1d1f25')
      f = lambda x, y, q: (lambda r: 'c9ced4' if r < .18 else '17181c' if r < .42 else None)(math.hypot(y - .375, q - z)); v.fn(a0 + (U if sx > 0 else -U), 0, z - .5, a1 + (U if sx > 0 else -U), .875, z + .5, f)
  if kind == 'taxi': v.box(-.375, H, -.25, .375, H + .25, 0, 'e:ffe27a'); [v.box(sx if sx < 0 else sx - .0, .625, -l + .25 + i * .25, sx + U, .75, -l + .375 + i * .25, '1d1f25') for sx in (-w - 0, w - U) for i in range(int((L - .5) / .25))]
  if kind == 'police': v.box(-w, .375, -1, w, by, .75, 'ffffff'); v.box(-.5, H, -.25, 0, H + .25, 0, 'e:ff3b30'); v.box(0, H, -.25, .5, H + .25, 0, 'e:3b7bff')
  put(name, v, bottom=True)

# ---------- Menschen (Würfel 1/16 Block): großer Kopf, klare Pixel-Gesichter ----------
def people():
  U = 1 / 16
  def P(name, x0, y0, z0, x1, y1, z1, f, bottom=True):   # Angaben in Pixeln
    v = V(U, (x0 - 1) * U, (y0 - 1) * U, (z0 - 1) * U, (x1 + 1) * U, (y1 + 1) * U, (z1 + 1) * U); f(lambda a, b, c, d, e, g, col: v.box(a * U, b * U, c * U, d * U, e * U, g * U, col)); put(name, v, bottom=bottom)
  def head(b):
    b(-4, 0, -4, 4, 8, 4, 't3'); b(-1, -2, -1, 1, 0, 1, 't3:d8')
    for x in (-3, 1): b(x, 3, 3, x + 2, 5, 4, 'fbfbf8'); b(x + (1 if x < 0 else 0), 3, 3, x + (2 if x < 0 else 1), 5, 4, '20222a')
    for x in (-3, 1): b(x, 6, 3, x + 2, 7, 4, 't4')
    b(-1, 1, 3, 1, 2, 4, 'a8524a'); b(-1, 2, 4, 1, 3, 5, 't3:e8'); b(-5, 3, -1, -4, 5, 1, 't3:e0'); b(4, 3, -1, 5, 5, 1, 't3:e0')
  P('p_head', -5, -2, -4, 5, 8, 5, head)
  def short(b): b(-5, 7, -5, 5, 10, 4, 't4'); b(-5, 4, -5, 5, 8, -3, 't4'); b(-5, 5, -4, -4, 8, 1, 't4'); b(4, 5, -4, 5, 8, 1, 't4'); b(-4, 7, 4, 2, 9, 5, 't4'); b(-3, 10, -3, 2, 11, 3, 't4:d8')
  P('p_hair_short', -5, 4, -5, 5, 11, 5, short)
  def longh(b): b(-5, 7, -5, 5, 10, 4, 't4'); b(-5, -3, -5, 5, 8, -3, 't4'); b(-5, -2, -4, -4, 8, 2, 't4'); b(4, -2, -4, 5, 8, 2, 't4'); b(-4, 7, 4, 4, 9, 5, 't4'); b(-3, -4, -5, 3, -3, -4, 't4:d0')
  P('p_hair_long', -5, -4, -5, 5, 10, 5, longh)
  def bun(b): b(-5, 7, -5, 5, 10, 4, 't4'); b(-5, 4, -5, 5, 8, -3, 't4'); b(-5, 4, -4, -4, 8, 1, 't4'); b(4, 4, -4, 5, 8, 1, 't4'); b(-2, 9, -7, 2, 13, -3, 't4:d8'); b(-4, 7, 4, 4, 9, 5, 't4')
  P('p_hair_bun', -5, 4, -7, 5, 13, 5, bun)
  def cap(b): b(-5, 7, -5, 5, 11, 5, 'd8443a'); b(-5, 7, 5, 5, 8, 8, 'a83229'); b(-2, 8, 5, 2, 10, 6, 'ffffff'); b(-5, 4, -5, 5, 7, -4, 't4'); b(-1, 11, -1, 1, 12, 1, 'a83229')
  P('p_cap', -5, 4, -5, 5, 12, 8, cap)
  def fed(b): b(-8, 8, -8, 8, 9, 8, '15161b'); b(-5, 9, -5, 5, 13, 5, '1d1f26'); b(-5, 9, -5, 5, 10, 5, '8a1020'); b(-4, 13, -4, 4, 14, 4, '1d1f26')
  P('p_fedora', -8, 8, -8, 8, 14, 8, fed)
  def hood(b): b(-5, 7, -5, 5, 10, 5, '2f8a42'); b(-5, 0, -5, 5, 8, -3, '2f8a42'); b(-5, 0, -4, -4, 8, 3, '2f8a42'); b(4, 0, -4, 5, 8, 3, '2f8a42'); b(-4, 10, -4, 4, 12, 4, '37a04d'); b(-3, 12, -4, 3, 15, 1, '37a04d'); b(-2, 15, -5, 2, 18, -1, '2f8a42'); b(-1, 18, -6, 1, 20, -3, 'ffd25a')
  P('p_hood', -5, 0, -6, 5, 20, 5, hood)
  def beard(b): b(-4, -1, 3, 4, 2, 5, 'c2702c'); b(-3, -5, 3, 3, -1, 5, 'c2702c'); b(-2, -7, 3, 2, -5, 5, 'a85c22'); b(-3, 2, 4, 3, 3, 5, 'd98a40')
  P('p_beard', -4, -7, 3, 4, 3, 5, beard)
  def gls(b):
    for x in (-4, 1): b(x, 2, 4, x + 3, 6, 5, '1d1f26'); b(x + 1, 3, 4, x + 2, 5, 5, 'bfe2f5')
    b(-1, 4, 4, 1, 5, 5, '1d1f26')
  P('p_glasses', -4, 2, 4, 4, 6, 5, gls)
  def tor(w):
    def f(b): b(-w, 1, -2, w, 11, 2, 't1'); b(-w, 0, -2, w, 1, 2, '3a2c22'); b(-1, 0, 2, 1, 1, 3, 'ffd25a'); b(-2, 10, -2, 2, 11, 2, 't3'); b(-w, 4, 1, w, 6, 2, 't1:d8'); b(-w, 1, -2, -w + 1, 11, 2, 't1:e0'); b(w - 1, 1, -2, w, 11, 2, 't1:e0')
    return f
  P('p_torso_slim', -4, 0, -2, 4, 11, 3, tor(4)); P('p_torso_broad', -5, 0, -2, 5, 11, 3, tor(5))
  def dress(b): b(-4, 2, -2, 4, 11, 2, 't1'); b(-2, 10, -2, 2, 11, 2, 't3'); b(-4, 2, -2, 4, 3, 3, 'ffffff'); b(-4, 0, -3, 4, 2, 3, 't1'); b(-5, -4, -4, 5, 0, 4, 't1'); b(-6, -7, -4, 6, -4, 4, 't1:e8'); b(-6, -7, -4, 6, -6, 4, 'ffffff')
  P('p_torso_dress', -6, -7, -4, 6, 11, 4, dress)
  def suit(b): b(-4, 0, -2, 4, 11, 2, '20232c'); b(-2, 5, 1, 2, 11, 2, 'f4f4f2'); b(-1, 5, 2, 1, 10, 3, 'a8142a'); b(-3, 7, 2, -2, 11, 3, '2c303c'); b(2, 7, 2, 3, 11, 3, '2c303c'); b(0, 2, 2, 1, 3, 3, 'ffd25a'); b(2, 7, 2, 4, 8, 3, 'f4f4f2')
  P('p_suit', -4, 0, -2, 4, 11, 3, suit)
  def arm(b): b(-1, -5, -2, 2, 1, 1, 't1'); b(-1, -9, -2, 2, -5, 1, 't3'); b(-1, -5, -2, 2, -4, 1, 't1:c8')
  P('p_arm', -1, -9, -2, 2, 1, 1, arm)
  def arms(b): b(-1, -8, -2, 2, 1, 1, '20232c'); b(-1, -9, -2, 2, -8, 1, 'f4f4f2'); b(-1, -11, -2, 2, -9, 1, '14151a')
  P('p_arm_suit', -1, -11, -2, 2, 1, 1, arms)
  def leg(c, sh):
    def f(b): b(-2, -12, -2, 2, 0, 2, c); b(-2, -14, -2, 2, -12, 3, sh); b(-2, -14, -2, 2, -13, 4, 'ffffff' if sh != '101115' else sh); b(-2, -12, -2, 2, -11, 2, mul(c, .8) if c[0] != 't' else 't2:c8')
    return f
  P('p_leg', -2, -14, -2, 2, 0, 4, leg('t2', 'd8443a')); P('p_leg_suit', -2, -14, -2, 2, 0, 4, leg('20232c', '101115'))
  def pack(b): b(-3, 2, -5, 3, 10, -2, 'e0793a'); b(-3, 7, -5, 3, 10, -2, 'c4602a'); b(-2, 3, -6, 2, 6, -5, 'f29a5a'); b(-3, 2, 2, -2, 10, 3, '8a3f1a'); b(2, 2, 2, 3, 10, 3, '8a3f1a')
  P('p_backpack', -3, 2, -6, 3, 10, 3, pack)
  def bag(b): b(-1, -16, -4, 1, -10, 4, 'd9a866'); b(-1, -13, -4, 1, -12, 4, 'c8483c'); b(0, -10, -2, 1, -9, 2, '7a5638')
  P('p_bag', -1, -16, -4, 1, -9, 4, bag)
  def bx(b): b(-4, 0, -4, 4, 7, 4, '4a3226'); b(-4, 0, -1, 4, 7, 1, 'c79a3e'); b(-1, 0, -4, 1, 7, 4, 'c79a3e'); b(-4, 5, -4, 4, 6, 4, '33221a'); b(-1, 3, 4, 1, 5, 5, 'e:b26bff')
  P('p_box', -4, 0, -4, 4, 7, 5, bx)

# (alte Flachdachhäuser ersetzt durch haus(), siehe unten)
# (Stadthäuser ersetzt durch haus())
tower(); hosp(); props(); details()
people()

# ---------- 3.1: Ämter und Zubehör für das Stadtleben ----------
def office(name, sign, wall, trim, kind):   # Amt mit Säulen, Treppe und großem Zeichen auf dem Dach
  W, D, fl, fh = 13, 9, 3, 3; H = fl * fh + .5; v = V(.25, -W / 2 - 1, 0, -D - 1, W / 2 + 1, H + 6, 2.5); v.box(-W / 2, 0, -D, W / 2, H, 0, wall); v.speck(wall, .05, mul(wall, .93), mul(wall, 1.05)); v.box(-W / 2, 0, -D, W / 2, .5, .25, mul(trim, .7))
  for f in range(1, fl):
    v.box(-W / 2, f * fh + .25, -D, W / 2, f * fh + .5, .25, trim)
    for k in range(5): win(v, -5 + k * 2.5, f * fh + 1, 1.25, 1.5, sill=trim, frame=trim)
  door(v, 0, 2, 2.25, glass=True, frame='2b2e36'); v.box(-3, 0, 0, 3, .25, 1.5, 'c9c4b8')
  for x in (-2.75, -1.5, 1.25, 2.5): v.box(x, .25, 1, x + .5, 2.75, 1.5, 'f4f1ea')
  v.box(-3.25, 2.75, 0, 3.25, 3.25, 1.75, trim); sides(v, W, D, fl, fh, 1, 3, frame=trim)
  v.box(-W / 2 - .25, H - .25, -D - .25, W / 2 + .25, H + .5, .5, trim); v.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .5, 0, None); v.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, 0, '9a9ca2'); ac(v, 4.5, -7, H)
  if kind == 'bau':   # großer Bauhelm (jetzt in bauamt())
    f = lambda x, y, z: (lambda r, q: ('ffffff' if abs(x) < .3 and r > .8 else 'ffb81f') if r < 1 and q > .3 else 'f0a010' if q <= .3 and q >= 0 and (x / 3) ** 2 + ((z + 3.6) / 3.6) ** 2 < 1 else None)((x / 2.4) ** 2 + ((y - H - .5) / 2.6) ** 2 + ((z + 4) / 2.6) ** 2, y - H - .5)
    v.box(-.5, H, -4.5, .5, H + .5, -3.5, '5b616a'); v.fn(-3, H + .5, -7.25, 3, H + 3.5, 0, f)
  else:   # große Münze
    v.box(-.5, H, -2.75, .5, H + .75, -1.75, '5b616a')
    def coin(x, y, z):
      r = math.hypot(x, y - H - 3); e = abs(z + 2.25) > .25
      if r > 2.3: return None
      if r > 1.9: return 'ffd35a'
      if abs(z + 2.25) > .5: return None
      return 'fff0b0' if e and (abs(y - H - 3.3) < .13 or abs(y - H - 2.7) < .13) and -1.2 < x < .4 or e and abs(math.hypot(x - .2, y - H - 3) - 1.1) < .2 and x < .8 else 'e2a024'
    v.fn(-2.5, H + .5, -3, 2.5, H + 5.5, -1.5, coin)
  E1, E2 = einblick(v, -6, -3, .75, 2.5, 3.5, 'AMT', frame=trim), einblick(v, 3.25, 6, .75, 2.5, 3.5, 'AMT', frame=trim); put(name, v, E1, E2, text(sign, 0, 3.6, .25, 'e:ffffff', '26304a', frame=trim))
def life():
  U = 1 / 16
  def P(name, x0, y0, z0, x1, y1, z1, f):
    v = V(U, (x0 - 1) * U, (y0 - 1) * U, (z0 - 1) * U, (x1 + 1) * U, (y1 + 1) * U, (z1 + 1) * U); f(lambda a, b, c, d, e, g, col: v.box(a * U, b * U, c * U, d * U, e * U, g * U, col)); put(name, v, bottom=True)
  P('p_helm', -6, 5, -6, 6, 13, 8, lambda b: [b(-5, 7, -5, 5, 11, 5, 'ffb81f'), b(-4, 11, -4, 4, 12, 4, 'ffb81f'), b(-1, 7, -5, 1, 13, 5, 'ffd870'), b(-6, 6, -6, 6, 7, 6, 'f0a010'), b(-4, 6, 6, 4, 7, 8, 'f0a010')])
  P('p_weste', -5, 1, -3, 5, 11, 3, lambda b: [b(-5, 1, -3, 5, 11, 3, 'ff7a1a'), b(-1, 1, 2, 1, 11, 3, '3a404b'), b(-5, 4, -3, 5, 5, 3, 'f4f7c0'), b(-4, 5, 2, -3, 11, 3, 'f4f7c0'), b(3, 5, 2, 4, 11, 3, 'f4f7c0'), b(-4, 5, -3, -3, 11, -2, 'f4f7c0'), b(3, 5, -3, 4, 11, -2, 'f4f7c0')])
  P('p_klemm', -4, -1, 0, 4, 10, 2, lambda b: [b(-4, -1, 0, 4, 9, 1, '8a5a36'), b(-3, 0, 0, 3, 8, 1, 'fbfaf4'), b(-3, 0, 1, 3, 8, 2, None), b(-1, 8, 0, 2, 10, 1, 'aab2bc')] + [b(-2, y, 0, 2 - (y == 2), y + 1, 1, '7b8aa0') for y in (2, 4, 6)])
  P('p_koffer', -2, -16, -5, 2, -8, 5, lambda b: [b(-2, -16, -5, 2, -10, 5, '6a3d22'), b(-2, -13, -5, 2, -12, 5, '4c2a16'), b(-1, -10, -2, 1, -8, -1, '2b2f38'), b(-1, -10, 1, 1, -8, 2, '2b2f38'), b(-1, -9, -2, 1, -8, 2, '2b2f38'), b(1, -13, -1, 2, -11, 1, 'ffd25a')])
  P('p_handy', -1, -13, -1, 2, -8, 1, lambda b: [b(-1, -13, -1, 2, -8, 0, '1d1f26'), b(-1, -12, 0, 2, -9, 1, 'e:9fd8ff')])
  P('p_hotdog', -2, -11, -2, 3, -8, 3, lambda b: [b(-2, -11, -1, 3, -9, 2, 'e2a34e'), b(-2, -9, 0, 3, -8, 1, 'c8452e'), b(-1, -8, 0, 0, -7, 1, 'ffd23a'), b(1, -8, 0, 2, -7, 1, 'ffd23a')])
  P('p_hammer', -1, -11, 0, 2, -6, 8, lambda b: [b(0, -9, -1, 1, -8, 6, '8a5a36'), b(-1, -10, 5, 2, -7, 8, '8d949c')])
  for n in (0, 1):   # Hund, zwei Laufbilder (Front +z)
    def dog(b):
      b(-2, 4, -5, 3, 8, 5, 't1'); b(-2, 7, 4, 3, 12, 9, 't1'); b(-1, 7, 9, 2, 9, 11, 'f2e2c8'); b(0, 9, 10, 1, 10, 11, '1d1f26'); b(-1, 10, 8, 0, 11, 10, '1d1f26'); b(1, 10, 8, 2, 11, 10, '1d1f26')
      b(-3, 9, 5, -2, 13, 7, 't1:b0'); b(3, 9, 5, 4, 13, 7, 't1:b0'); b(-2, 6, 4, 3, 7, 5, 'd8443a'); b(0, 7, -8, 1, 11, -5, 't1:c8')
      for k, (x, z) in enumerate(((-2, 3), (1, 3), (-2, -5), (1, -5))): d = (1 if (k in (0, 3)) == bool(n) else -1); b(x, 0, z + d, x + 2, 4, z + d + 2, 't1:d8')
    P('hund%d' % (n + 1), -4, 0, -9, 4, 13, 12, dog)
life()

# ---------- 4.0: Häuser mit eigenem Gesicht ----------
# Jedes Haus ist einzeln beschrieben (Baustil, Achsen, Dach, Anbauten). Putzwände sind 'a:' und bekommen im Spiel je Standort eine eigene Farbe.
# Maße: Mensch 2 Blöcke, Tür 2,5, Stockwerk 3,25, Erdgeschoss 3,75.
HN = [0]; TUERC = {}
def patina(v, c, seed, x0, x1, D, H, klinker=False):   # Alterung auf allen vier Wänden: Regenfahnen unter Bänken, Schmutz und Moos am Sockel, Risse, Putzflecken
  rs = random.Random(seed); w = ci(c); u = 4; k = lambda f: mul(c, f); X0, X1, Dz, Y1 = round(x0 * u), round(x1 * u), round(D * u), round(H * u)
  def at(s_, a, y):   # Wandpunkt → Würfel (nur wo wirklich Wandfarbe frei liegt)
    p = {'v': (a, y, -1), 'b': (a, y, -Dz), 'l': (X0, y, a), 'r': (X1 - 1, y, a)}[s_]; i = (p[0] - v.o[0] + 1, p[1] - v.o[1] + 1, p[2] - v.o[2] + 1); return p, i
  def frei(s_, a, y): i = at(s_, a, y)[1]; return all(0 < q < g - 1 for q, g in zip(i, v.g.shape)) and v.g[i] == w
  def mal(s_, a, y, f):
    if frei(s_, a, y): v.px(*at(s_, a, y)[0], f)
  for s_ in 'vblr':
    A = range(X0 + 1, X1 - 1) if s_ in 'vb' else range(-Dz + 1, -1); aus = {}
    for a in A:
      for y in range(5, Y1 - 1):
        if frei(s_, a, y) and not frei(s_, a, y + 1) and rs.random() < (.2 if s_ == 'v' else .13): aus[a, y] = rs.randrange(2, 8)   # Wasser läuft unter Fensterbänken und Simsen herunter
    for (a, y), n in aus.items():
      for q in range(n): mal(s_, a, y - q, k(.86 + .1 * q / n))
    h = 2   # Spritzwasser und Moos am Sockel, unregelmäßig hoch
    for a in A:
      h = max(0, min(5, h + rs.choice((-1, -1, 0, 0, 1, 1)))); grn = rs.random() < .3
      for q in range(h): mal(s_, a, 3 + q, k(.8 + .035 * q) if not grn or q > 1 else ('8f9a78' if not klinker else '5f6a4a'))
    for _ in range(2 if s_ == 'v' else 3):   # ausgebesserte Stelle
      a0, y0, w_, h_ = rs.choice(A), rs.randrange(8, max(9, Y1 - 8)), rs.randrange(2, 5), rs.randrange(2, 4); f = k(rs.choice((.94, 1.05, 1.07)))
      for a in range(a0, a0 + w_):
        for y in range(y0, y0 + h_):
          if a in A and (rs.random() < .85): mal(s_, a, y, f)
    if not klinker:   # feiner Riss
      a, y = rs.choice(A), rs.randrange(10, max(11, Y1 - 6))
      for _ in range(rs.randrange(4, 9)): mal(s_, a, y, k(.76)); y -= 1; a += rs.choice((-1, 0, 0, 1))
def haus(name, W, D, fl, style, roof, rc, frame, axes, bal=(), wallc='a:f1ece2', trim='e9e3d6', dcol='6a3f28', shut=None, erker=None, laden=None, x=()):
  rc = rc or trim; E, F = 3.75, 3.25; H = E + (fl - 1) * F + .25; v = V(.25, -W / 2 - 1, 0, -D - 1, W / 2 + 1, H + 7, 2.5); q = lambda a: round(a * 4) / 4
  v.box(-W / 2, 0, -D, W / 2, H, 0, wallc); w2 = mul(wallc, .93)
  if style == 'klinker':
    v.speck(wallc, .16, mul(wallc, .86), mul(wallc, 1.1), mul(wallc, .93))
  else:
    v.speck(wallc, .02, mul(wallc, .96)); rs = random.Random(len(name) * 7 + W)
    for i in range(round(W / .25)):   # dezente Alterung: Spritzwasser am Sockel
      for y in range(rs.randrange(0, 3)): v.px(round(-W / 2 / .25) + i, 3 + y, -1, mul(wallc, .87))
  v.box(-W / 2, 0, -D, W / 2, .75, 0, '8b877f'); v.box(-W / 2, .5, -D, W / 2, .75, 0, 'a29d93')
  fy = lambda f: 0 if f == 0 else E + (f - 1) * F
  if style == 'fach':
    for f in range(1, fl + 1):
      y = fy(f) if f < fl else H - .25; v.box(-W / 2, y - .25, -.25, W / 2, y, .25, trim); v.box(W / 2 - .25, y - .25, -D, W / 2, y, 0, trim); v.box(-W / 2, y - .25, -D, -W / 2 + .25, y, 0, trim)
    ps = [-W / 2] + [q(-W / 2 + (i + 1) * W / len(axes)) for i in range(len(axes) - 1)] + [W / 2 - .25]
    for f in range(1, fl):
      for p in ps: v.box(p, fy(f), -.25, p + .25, fy(f) + F - .25, 0, trim)
      for sx, p in ((1, ps[0]), (-1, ps[-1])):
        for i in range(8): v.px(round(p / .25) + sx * (1 + i // 2), round(fy(f) / .25) + i, -1, trim)
  elif style in ('alt', 'klinker'):
    v.box(-W / 2, E - .25, 0, W / 2, E, .25, trim); v.box(-W / 2, H - .5, 0, W / 2, H - .25, .25, trim)
    if style == 'alt':
      for sx in (-1, 1):   # Eckquader
        for k in range(int(H / .75)): a = .75 if k % 2 else .5; v.box(min(sx * W / 2, sx * (W / 2 - a)), .75 + k * .75, -.25, max(sx * W / 2, sx * (W / 2 - a)), min(H - .5, 1.25 + k * .75), 0, trim)
      for i in range(int(W / .5)): v.box(-W / 2 + i * .5, H - .75, 0, -W / 2 + i * .5 + .25, H - .5, .25, trim)
  elif style == 'modern':
    v.box(-W / 2, 0, -.25, W / 2, E - .25, 0, '6a6f76'); v.speck('6a6f76', .06, '747a82')
  n = len(axes); di = [i for i, a in enumerate(axes) if a == 'D'][0]; dx = q(-W / 2 + (di + .5) * W / n)
  for f in range(fl):
    for i, a in enumerate(axes):
      cx = q(-W / 2 + (i + .5) * W / n) + .125; y = fy(f)
      if f == 0:
        if a == 'D': continue
        if laden: win(v, cx, .75, min(3, W / n - .75), 2, frame=laden[1], cross=False, lit=True); continue
        win(v, cx, 1.25, 1.75 if a == 'b' else 1.25, 1.5, frame=frame, sill=trim); continue
      if erker and i in erker and f >= 1: continue
      if a == 'b' or style == 'modern' and a != 's': win(v, cx, y + 1, 2.25, 1.5, frame=frame, sill=trim, cross=style != 'modern')
      else:
        tall = f == 1 and style == 'alt'; win(v, cx, y + (.75 if tall else 1), 1.25, 1.75 if tall else 1.5, frame=frame, sill=trim, shutter=shut)
        if tall: v.box(cx - 1.125, y + 2.75, 0, cx + .875, y + 3, .5, trim)   # Fensterverdachung
        elif style == 'klinker': v.box(cx - .875, y + 2.75, 0, cx + .625, y + 3, .25, mul(wallc, .72))
  for f, i in bal:   # Balkon mit Tür, Geländer, Pflanzen
    bx, y = q(-W / 2 + (i + .5) * W / n), fy(f); v.box(bx - .75, y + .25, -.25, bx + .75, y + 2.75, 0, frame); v.box(bx - .5, y + .5, -.5, bx - .0, y + 2.5, 0, None); v.box(bx - .5, y + .5, -.5, bx + .5, y + 2.5, -.25, wn() + GL); v.box(bx - .0, y + .5, -.25, bx + .25, y + 2.5, 0, frame)
    v.box(bx - 1.5, y, 0, bx + 1.5, y + .25, 1.5, 'c4beb2'); rl = '3a3f48' if style != 'modern' else 'dfe6ea'
    if style == 'modern': v.box(bx - 1.5, y + .25, 1.25, bx + 1.5, y + 1.25, 1.5, rl)
    else:
      for k in range(12):
        if k % 2 == 0: v.box(bx - 1.5 + k * .25, y + .25, 1.25, bx - 1.25 + k * .25, y + 1, 1.5, rl)
      v.box(bx - 1.5, y + 1, 1.25, bx + 1.5, y + 1.25, 1.5, rl)
    for sx in (-1.5, 1.25): v.box(bx + sx, y + 1, 0, bx + sx + .25, y + 1.25, 1.5, rl); v.box(bx + sx, y + .25, .5, bx + sx + .25, y + 1, .75, rl)
    if (f + i) % 2: v.box(bx - 1.25, y + .25, .75, bx - .75, y + .75, 1.25, 'b0593a'); v.box(bx - 1.25, y + .75, .75, bx - .75, y + 1.25, 1.25, '4f9a30')
    else: v.box(bx + .5, y + .25, .5, bx + 1.25, y + .75, 1, 'd9d4c8'); v.box(bx + .5, y + .75, .5, bx + 1.25, y + 1, .75, 'd9d4c8')   # Stuhl
  if erker:   # Erker über zwei oder mehr Stockwerke
    for i in erker:
      cx = q(-W / 2 + (i + .5) * W / n); y0, y1 = E, H - .75; v.box(cx - 1.25, y0, 0, cx + 1.25, y1, .75, mul(wallc, .97)); v.box(cx - 1, y0 - .25, 0, cx + 1, y0, .5, trim); v.box(cx - 1.5, y1, 0, cx + 1.5, y1 + .25, 1, trim)
      for f in range(1, fl): win(v, cx + .125, fy(f) + 1, 1.25, 1.5, frame=frame, X=.75)
  # Eingang: Stufe, Rahmen, Vordach, Türlampe (nachts an), Klingel
  gl = bool(laden); dw = 1.75 if gl else 1.5; door(v, dx, dw, 2.5, dcol, frame=trim, glass=gl); v.box(dx - 1.25, 3.25, 0, dx + 1.25, 3.5, 1, rc if roof != 'flach' else trim) if not laden else None
  v.box(dx + dw / 2 + .5, 2.25, 0, dx + dw / 2 + .75, 2.75, .25, 'l:ffe2a0'); v.box(dx - dw / 2 - .75, 1.5, 0, dx - dw / 2 - .5, 1.75, .25, '8d949c')
  for sx, f0 in (('l', 0), ('r', 0)):   # Seiten und Rückseite
    for f in range(fl):
      for k in range(2): z = q(-D + (k + .5) * D / 2) + .125; win(v, z, fy(f) + 1.25 - (.25 if f else 0), 1.25, 1.5, sx, -W / 2 if sx == 'l' else W / 2, frame=frame, sill=None)
  for f in range(fl):
    for k in range(n): win(v, q(-W / 2 + (k + .5) * W / n) + .125, fy(f) + 1, 1.25, 1.5, 'b', -D, frame=frame)
  # Dach
  c2 = mul(rc, .86); top = H; tile = lambda x, y, z: c2 if round(y * 4 - .5) % 3 == 2 or (round(x * 4 - .5) * 7 + round(y * 4 - .5) * 13 + round(z * 4 - .5) * 5) % 37 == 0 else rc
  if roof in ('sattel', 'walm', 'mansard'):
    a, b, l, rr, y = -D - .5, .5, -W / 2 - .5, W / 2 + .5, H; k = 0
    while b - a > .4 and rr - l > .4:
      steep = roof == 'mansard' and y < H + 2
      v.fn(l, y, a, rr, y + .25, b, tile)
      if roof == 'sattel' and k: v.box(-W / 2, y, a + .5, W / 2, y + .25, b - .5, wallc)
      if steep:
        if k % 3 == 2: a += .25; b -= .25; l += .25; rr -= .25
      elif roof == 'mansard' and y >= H + 2.75: break
      else:
        s_ = .25 if roof == 'sattel' else .5 if roof == 'mansard' else .25; a += s_; b -= s_
        if roof != 'sattel': l += s_; rr -= s_
      y += .25; k += 1
    top = y; m = (a + b) / 2
    if roof == 'sattel':
      v.box(-W / 2 - .5, y - .25, q(m) - .25, W / 2 + .5, y + .25, q(m) + .25, c2)
      for sx in 'lr': win(v, q(-D / 2) + .125, H + .75, 1.25, 1.25, sx, -W / 2 if sx == 'l' else W / 2, frame=frame)
    if roof == 'mansard':
      for i in range(n): cx = q(-W / 2 + (i + .5) * W / n); v.box(cx - .75, H + .25, -.75, cx + .75, H + 2.25, .5, trim); win(v, cx + .125, H + .5, 1, 1.25, frame=frame, X=.5); v.box(cx - 1, H + 2.25, -1, cx + 1, H + 2.5, .75, c2)
    elif 'gaube' in x:
      for gx in ((-W / 4, W / 4) if W >= 9 else (0,)):
        gx = q(gx); v.box(gx - 1, H + .5, -3, gx + 1, H + 2.25, -.5, wallc); win(v, gx + .125, H + .75, 1.25, 1.25, frame=frame, X=-.5)
        for k in range(5): v.box(gx - 1.25 + k * .25, H + 2.25 + k * .25, -3.5, gx + 1.25 - k * .25, H + 2.5 + k * .25, -.25, rc if k % 2 else c2)
    v.box(-W / 2 - .5, H - .25, .5, W / 2 + .5, H, .75, '9aa1a8'); v.box(-W / 2 - .5, H - .25, -D - .75, W / 2 + .5, H, -D - .5, '9aa1a8')   # Dachrinnen
    flue(v, q(W / 4), q(-D * .62), H + .5, top + (.75 if roof != 'mansard' else 1.25)); chim = [q(W / 4) + .5, top + 1, q(-D * .62) + .5]
    if 'schuessel' in x: v.fn(-W / 4 - 1, H + 2, -2.5, -W / 4 + 1, H + 4, -1.5, lambda a_, b_, c_: 'c9ced4' if (a_ + W / 4) ** 2 + (b_ - H - 3) ** 2 < .7 and -2 < c_ < -1.6 else None)
    antenna(v, q(-W / 4), q(-D / 2), top, 2)
  else:
    cp = trim; v.box(-W / 2 - .25, H - .25, -D - .25, W / 2 + .25, H + .75, .25, cp); v.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .75, -.25, None); v.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, -.25, '96999d'); v.speck('96999d', .05, '8a8d92')
    ac(v, q(W / 4), -2.5, H); v.box(-W / 2 + 1, H, -D + 1.25, -W / 2 + 2, H + 1, -D + 2.25, 'b9bfc6'); v.box(-W / 2 + 1.25, H + .25, -D + 2, -W / 2 + 1.75, H + .75, -D + 2.25, '3f444c')   # Lüftung
    if 'garten' in x: garden(v, -W / 2 + 1, q(W / 4) - 1.5, -D + 3, -1.5, H)
    if 'haus' in x: v.box(0, H, -D + 1, 2.5, H + 2.25, -D + 3.5, mul(wallc, .9)); v.box(-.25, H + 2.25, -D + .75, 2.75, H + 2.5, -D + 3.75, cp); v.box(.75, H, -D + 3.25, 1.75, H + 1.75, -D + 3.5, '5b4030')
    if 'solar' in x:
      for k in range(3): v.box(-W / 2 + 1 + k * 2, H + .25, -4, -W / 2 + 2.75 + k * 2, H + .5, -2, '23406e'); v.box(-W / 2 + 1 + k * 2, H + .5, -4, -W / 2 + 2.75 + k * 2, H + .75, -3, '2c4f86')
    antenna(v, q(-W / 4), -D + 1.5, H, 2.5); chim = None
  # Fallrohr mit Schellen, Hausnummer
  px = W / 2 - .25; v.box(px, .25, 0, px + .25, H, .25, '9aa1a8'); [v.box(px, y, 0, px + .25, y + .25, .25, '6d747c') for y in (2, 5, 8, 11, 14) if y < H]
  patina(v, wallc, name, -W / 2, W / 2, D, H, style == 'klinker'); vs = [v]; TUERC[name] = [dcol, dw, bool(laden)]
  if laden:
    vs.append(einblick(v, -W / 2 + .75, W / 2 - .75, .75, 2.75, 3.5, laden[0], dx, dw, laden[1]))
    awning(v, -W / 2 + .5, W / 2 - .5, 3.5, laden[2], 'f6f2ea'); vs.append(text(laden[0], -1.25 if erker else 0, E + .1, .0 if style == 'modern' else .25, 'e:ffe9b0', laden[3], frame=laden[1]))
  put(name, *vs)
haus('f_h01', 9, 8.5, 4, 'alt', 'mansard', '4d5a68', 'f4f1ea', 'sDs', bal=((2, 1),), shut=None)
haus('f_h02', 8, 8, 3, 'alt', 'sattel', 'a5482f', 'f4f1ea', 'sDs', shut='3f6f58', dcol='2f5f4a', x=('gaube',))
haus('f_h03', 11, 8.5, 4, 'modern', 'flach', '', '2f343c', 'bsDb', bal=((1, 0), (2, 0), (3, 0), (1, 3), (2, 3), (3, 3)), trim='d5d9dc', x=('solar',), dcol='2f343c')
haus('f_h04', 9, 8.5, 5, 'klinker', 'flach', '', 'efe8da', 'sDs', wallc='9c4f3a', trim='d8cdb8', bal=((2, 1), (3, 1)), x=('haus',))
haus('f_h05', 10, 8.5, 3, 'fach', 'sattel', '8f3f2c', 'f4f1ea', 'ssDs', trim='5a3b28', shut=None, x=('gaube', 'schuessel'))
haus('f_h06', 8.5, 8.5, 4, 'putz', 'walm', '5b4a44', 'f4f1ea', 'Dbs', bal=((1, 1), (2, 1), (3, 1)), dcol='7c2f36')
haus('f_h07', 11, 8.5, 4, 'alt', 'mansard', '7b4236', 'f4f1ea', 'ssDss'[:5], erker=(1, 3), dcol='3b4f7c')
haus('f_h08', 9, 8.5, 5, 'modern', 'flach', '', '3a3f48', 'bDb', bal=((1, 0), (2, 2), (3, 0), (4, 2)), trim='e6e8ea', x=('garten',), dcol='39424d')
haus('f_h09', 10, 8, 4, 'klinker', 'sattel', '4a4f58', 'f0eadc', 'ssDs', wallc='b46a48', trim='e2d6bf', laden=('BÄCKEREI', 'd9c08a', 'b8573c', '3a2618'))
haus('f_h10', 9.5, 8.5, 4, 'putz', 'mansard', '3f5568', 'f4f1ea', 'bDb', erker=(2,), laden=('BLUMEN', 'f4f1ea', '4f9a5a', '2c4a34'))
haus('f_h11', 10, 8.5, 3, 'alt', 'walm', '9a4630', 'f4f1ea', 'sDss', shut='7a4a3a', bal=((2, 1),), dcol='4a5f3a')
haus('f_h12', 8, 8.5, 5, 'putz', 'flach', '', 'f4f1ea', 'sDs', bal=((2, 0), (3, 0), (4, 0)), x=('haus',), dcol='2f6a8c')
haus('f_h13', 10.5, 8.5, 4, 'modern', 'flach', '', '4a525c', 'bDbb', wallc='a:e4e2dc', trim='c9cfd4', bal=((1, 3), (2, 3), (3, 3)), laden=('KINO', '2f343c', '8c2f5a', '20182c'), x=('solar', 'garten'))
haus('f_h14', 9, 8, 3, 'fach', 'sattel', '6b4636', 'f4f1ea', 'sDs', trim='3f4a3a', wallc='a:f6f0e2', bal=((2, 1),), dcol='3f4a3a', x=('gaube',))
haus('f_h15', 9, 8.5, 5, 'alt', 'walm', '4f5a52', 'f4f1ea', 'sDb', erker=(2,), bal=((3, 0),), dcol='5b2f4a')
haus('f_h16', 11, 8.5, 5, 'klinker', 'mansard', '39424d', 'efe8da', 'bsDsb', wallc='7e4638', trim='cfc4ae', bal=((2, 0), (3, 0), (2, 4), (3, 4)))

# ---------- 4.0: Häuser mit Innenraum: Grundkörper (steht fest) · _d Dach und Obergeschoss · _f Vorderwand (beides blendet das Spiel beim Hineinschauen aus) ----------
def raum(name, W, D, h, wall, inn, floor, dx, x0, x1, frame, U=.125, dw=1.75):   # leerer Raum: Boden, drei Wände; dazu die Vorderwand mit Türloch und Schaufenster x0…x1
  v = V(U, -W / 2 - .25, 0, -D - .25, W / 2 + .25, h, .5); v.box(-W / 2, 0, -D, W / 2, .25, 0, floor)
  for i in range(round(W / .5)): v.box(-W / 2 + i * .5, .125, -D, -W / 2 + i * .5 + U, .25, 0, mul(floor, .84))
  for a, b, c, d in ((-W / 2, -D, W / 2, -D + .25), (-W / 2, -D, -W / 2 + .25, 0), (W / 2 - .25, -D, W / 2, 0)): v.box(a, 0, b, c, h, d, wall)
  v.box(-W / 2 + .25, .25, -D + .25, W / 2 - .25, h, -D + .375, inn); v.box(-W / 2 + .25, .25, -D + .25, -W / 2 + .375, h, -.25, inn); v.box(W / 2 - .375, .25, -D + .25, W / 2 - .25, h, -.25, inn)
  for a, b, c, d in ((-W / 2 + .25, -D + .375, W / 2 - .25, -D + .5), (-W / 2 + .375, -D + .25, -W / 2 + .5, -.25), (W / 2 - .5, -D + .25, W / 2 - .375, -.25)): v.box(a, .25, b, c, .5, d, mul(inn, .7))
  v.box(-W / 2, 0, -.25, W / 2, .25, 0, '8b877f'); v.box(dx - dw / 2 - .25, 0, 0, dx + dw / 2 + .25, .125, .5, 'b9b6ae')
  f = V(U, -W / 2 - .25, 0, -.5, W / 2 + .25, h, .25); f.box(-W / 2, .25, -.25, W / 2, h, 0, wall); f.box(-W / 2 + .25, .25, -.375, W / 2 - .25, h, -.25, inn)
  f.box(dx - dw / 2 - .125, .25, -.375, dx + dw / 2 + .125, 2.875, .125, frame); f.box(dx - dw / 2, .25, -.375, dx + dw / 2, 2.75, .125, None)
  f.box(x0 - .125, .625, -.375, x1 + .125, 3, .125, frame); f.box(x0, .75, -.375, x1, 2.875, .125, None)
  for k in range(1, max(2, round((x1 - x0) / 2.5))): xx = x0 + k * (x1 - x0) / max(2, round((x1 - x0) / 2.5)); f.box(xx, .75, -.25, xx + U, 2.875, 0, frame)
  return v, f
def tuer(name, w, c, glass=True):   # Türblatt, Angel bei x = 0
  U = 1 / 16; v = V(U, 0, 0, -.125, w, 2.5, .125); v.box(0, 0, -U, w, 2.5, U, c)
  if glass: v.box(.25, .75, -U, w - .25, 2.25, U, None); v.box(.25, 1.5, -U, w - .25, 1.5625, U, c)
  v.box(w - .25, 1.125, -.125, w - .125, 1.3125, .125, 'ffd25a'); put(name, v, bottom=True)
ERZ = ['3b3f46', 'd07a3e', 'c9ced6', 'ffd23a', 'ff4a6a', '2ee68a', '5ad1ff', 'cf86ff']
def kiste_erz(v, x, y, z, c, w=.75, d=.5):   # offene Holzkiste mit Erzbrocken
  v.box(x, y, z, x + w, y + .375, z + d, '8a5a36'); v.box(x + .125, y + .125, z + .125, x + w - .125, y + .375, z + d - .125, '3a2618')
  for i in range(round((w - .25) / .125)):
    for j in range(round((d - .25) / .125)):
      hh = (i * 5 + j * 3) % 4
      if hh: v.box(x + .125 + i * .125, y + .25, z + .125 + j * .125, x + .25 + i * .125, y + .25 + hh * .0834 + .05, z + .25 + j * .125, c if (i + j) % 3 else mul(c, .8))
def regal(v, x0, x1, z, d, ys, h, c='7a5638'):
  for x in (x0, x1 - .125): v.box(x, .25, z, x + .125, h, z + d, mul(c, .8))
  for y in ys: v.box(x0, y, z, x1, y + .125, z + d, c)
def person_kasse(v, x, z):   # Kasse
  v.box(x, 1.5, z, x + .625, 1.75, z + .5, '3a4049'); v.box(x + .125, 1.75, z + .25, x + .5, 2, z + .375, '2b3037'); v.box(x + .1875, 1.8, z + .375, x + .4375, 1.95, z + .5, 'e:8fe8a8')
def erzladen():
  W, D, h = 12.5, 9.25, 3.5; wall, inn, fl = '5f7fa6', 'd9cdb6', '9a6f48'
  v, f = raum('shop', W, D, h, wall, inn, fl, -4, -2, 5.5, 'ffcf5a')
  # Theke (L-Form) mit Waage, Kasse und Glasvitrine
  v.box(-1.5, .25, -5.5, 3.25, 1.375, -4.75, '6b4629'); v.box(-1.625, 1.375, -5.625, 3.375, 1.5, -4.625, 'a87a4c'); v.box(-1.5, .25, -7.25, -.75, 1.375, -5.5, '6b4629'); v.box(-1.625, 1.375, -7.25, -.625, 1.5, -5.5, 'a87a4c')
  for k in range(5): v.box(-1.375 + k * .95, .5, -4.75, -.625 + k * .95, 1.25, -4.6875, '7d5432')
  person_kasse(v, 2.25, -5.375); v.box(.25, 1.5, -5.25, 1, 1.5625, -4.875, '8d949c'); v.box(.5625, 1.5, -5.125, .6875, 2, -5, 'c9a24a'); v.box(.125, 1.9375, -5.125, 1.125, 2, -5, 'c9a24a')   # Waage
  for sx in (.0625, .9375): v.box(sx, 1.6875, -5.1875, sx + .25, 1.75, -4.9375, 'c9a24a')
  # Wandregal hinter der Theke: Erze sortiert, oben Barren
  regal(v, -2.75, 3.25, -8.875, .75, (1, 1.875, 2.75), 3.375)
  for i in range(7): kiste_erz(v, -2.5 + i * .82, 1.125, -8.8, ERZ[i % 8], .69); kiste_erz(v, -2.5 + i * .82, 2, -8.8, ERZ[(i + 3) % 8], .69)
  for i in range(6):
    for k in range(3 - i % 2): v.box(-2.375 + i * .95, 2.875 + k * .125, -8.625 + k * .06, -1.75 + i * .95, 3 + k * .125, -8.25, ['ffd23a', 'd9dee4', 'd07a3e'][i % 3])
  # Verkaufstisch in der Mitte mit Schaukisten
  v.box(-.5, .25, -2.875, 3, 1, -1.75, '7a5638'); v.box(-.625, 1, -3, 3.125, 1.125, -1.625, 'a87a4c')
  for i in range(4): kiste_erz(v, -.4 + i * .88, 1.125, -2.7, ERZ[(i * 2 + 3) % 8], .75, .75)
  # linke Wand: Werkzeug und Helme
  v.box(-5.875, 1, -7.5, -5.75, 3, -3, '8a5f3d')
  for i in range(4): z = -7.1 + i * 1.05; v.box(-5.75, 1.25, z, -5.625, 2.625, z + .125, '7a4c2c'); v.box(-5.75, 2.5, z - .3125, -5.625, 2.6875, z + .4375, 'aab2bc')   # Spitzhacken
  regal(v, -5.875, -5.0, -8.75, 1, (.75, 1.5, 2.25), 2.75)
  for y in (.875, 1.625, 2.375): v.box(-5.625, y, -8.5, -5.25, y + .3125, -8.0625, 'ffb81f'); v.box(-5.6875, y, -8.5625, -5.1875, y + .0625, -7.9375, 'f0a010')
  # Lager hinten rechts, durch eine Bretterwand mit Durchgang getrennt
  v.box(3.75, .25, -9, 3.875, 3.25, -7.25, '8a5f3d'); v.box(3.75, 2.75, -7.25, 3.875, 3.25, -5.875, '8a5f3d'); v.box(3.75, .25, -5.875, 3.875, 3.25, -4.625, '8a5f3d'); v.box(3.875, .25, -4.75, 6, 3.25, -4.625, '8a5f3d')
  for x, y, z, a in ((4.75, .25, -8.75, 1), (4.75, 1.25, -8.75, .875), (4.875, .25, -7.625, .875), (5.125, .25, -6.5, .75)): v.box(x, y, z, x + a, y + a, z + a, 'b0703e'); v.box(x, y + a / 2 - .0625, z - .0001, x + a, y + a / 2 + .0625, z + a, '7a4a28')
  for x, z in ((4.0, -8.75), (4.125, -5.5)): v.fn(x, .25, z, x + .625, 1, z + .625, lambda a, b, c, x=x, z=z: 'c9a877' if (a - x - .3125) ** 2 + (c - z - .3125) ** 2 < .1 - max(0, b - .8) * .25 else None)   # Säcke
  # Schaufenster: Podest mit Prachtstücken
  v.box(3.5, .25, -1.5, 5.75, .75, -.5, '7a5638'); v.box(3.5, .75, -1.5, 5.75, .875, -.5, '8c2f3a')
  for i, c in enumerate(('5ad1ff', 'ffd23a', 'ff4a6a')):
    for a, b in ((.25, .75), (.375, .5), (.125, .25)): v.box(3.875 + i * .65 + (.375 - a) / 2, .875, -1.2 + (.375 - a) / 2, 3.875 + i * .65 + (.375 + a) / 2, .875 + b, -1.2 + (.375 + a) / 2, 'e:' + c if b < .6 else c)
  v.box(-5, .25, -4.5, -3, .3125, -.75, '8c2f3a'); v.box(-4.875, .25, -4.375, -3.125, .328, -.875, 'a83c46')   # Läufer
  v.box(-5.75, .25, -2, -5.25, 1, -1.5, '8a5a36'); v.box(-5.875, 1, -2.125, -5.125, 1.75, -1.375, '4f9a30')   # Pflanze
  put('shop', v, bottom=False)
  aw = V(.25, -3, 2.5, 0, 6.5, 4, 1.75); awning(aw, -2.25, 5.75, 3.5, 'c8483c', d=1.25); glanz(f, -2, 5.5); put('shop_f', f, aw, bottom=True)
  # Dach und Obergeschoss
  d = V(.25, -W / 2 - .5, h, -D - .5, W / 2 + .5, h + 7.5, 1); d.box(-W / 2, h, -D, W / 2, h + 3.5, 0, wall); d.speck(wall, .03, mul(wall, .92)); d.box(-W / 2 + .25, h, -D + .25, W / 2 - .25, h + .25, -.25, 'cbbfa8')
  for x in (-4, 0, 4): win(d, x + .125, h + 1.5, 1.75, 1.25)
  for sx in 'lr':
    for z in (-6.5, -2.5): win(d, z + .125, h + 1.25, 1.25, 1.5, sx, -W / 2 if sx == 'l' else W / 2)
  t = h + 3.5; d.box(-W / 2 - .25, t - .25, -D - .25, W / 2 + .25, t + .75, .25, 'f4f1ea'); d.box(-W / 2 + .25, t, -D + .25, W / 2 - .25, t + .75, -.25, None); d.box(-W / 2 + .25, t - .25, -D + .25, W / 2 - .25, t, -.25, '96999d'); ac(d, -3.5, -5, t); d.box(1, t, -4, 4.5, t + .5, -3.5, '3a3f48')
  gm = V(.25, 1, t, -4.5, 5, t + 4, -2.5); k = t - 7
  gm.fn(1, t + .25, -4.5, 5, t + 4, -2.5, lambda x, y, z: (('e:8fe8ff' if x < 2.6 else 'e:4fc3f0') if y - k > 8.8 else ('e:6fd8fa' if x < 2.9 else 'e:37a8dc')) if abs(x - 2.75) * (1.0 if y - k < 9 else 1.25) + abs(z + 3.5) < (1.5 if y - k > 8.2 else .4 + (y - k - 7.25) * 1.1) - max(0, y - k - 9.4) * 1.0 else None)
  lp = V(.125, -5, 2.5, -8, 5, h + .125, -1)
  for x, z in ((-4, -3), (1, -2.25), (1, -6.25), (4.75, -6.5)): lp.box(x, 3.0, z, x + .0625 + .0625, h, z + .125, '3a4049'); lp.box(x - .25, 2.875, z - .25, x + .375, 3.0, z + .375, '3a4049'); lp.box(x - .125, 2.75, z - .125, x + .25, 2.875, z + .25, 'e:fff1c4')
  DOORX[0] = -4; put('shop_d', d, gm, lp, text('ERZHANDEL', 1, h + .5, .0, 'e:ffd35a', '1c2230', frame='ffcf5a'), bottom=True); DOORS['shop'] = -4; tuer('tuer_shop', 1.75, '9a3d2c')
def postamt():   # Postfiliale: Schalter, Paketregale, Wartebank, Schließfächer
  W, D, h = 12, 9, 3.5; wall, inn, fl = 'd9d3c4', 'f2ecd8', 'b9b2a2'
  v, f = raum('b_post', W, D, h, wall, inn, fl, -3.5, -1.5, 5.25, '3a4049')
  v.box(-2.5, .25, -5.75, 4.5, 1.375, -5, 'f5c31e'); v.box(-2.625, 1.375, -5.875, 4.625, 1.5, -4.875, 'f7f3e6')
  for x in (-.25, 2.125): v.box(x, 1.5, -5.5, x + .125, 2.375, -4.95, 'c9d6dc')
  for x in (-1.75, .75, 3): person_kasse(v, x, -5.7)
  regal(v, -2.75, 5.5, -8.625, .875, (.75, 1.5, 2.25), 3.125, '8d949c'); rs = random.Random(5)
  for y in (.875, 1.625, 2.375):
    x = -2.5
    while x < 5: w = rs.choice([.375, .5, .625, .75]); hh = rs.choice([.375, .5]); v.box(x, y, -8.5, x + w, y + hh, -8, rs.choice(['c79a62', 'b98a52', 'd2a870'])); v.box(x + w / 2 - .0625, y, -8.5, x + w / 2, y + hh, -7.99, 'e8dcc0'); x += w + rs.choice([.125, .25])
  for i in range(5):   # Schließfächer links
    for j in range(5): v.box(-5.625, .5 + j * .5, -7.5 + i * .625, -5.5, .9375 + j * .5, -6.9375 + i * .625, 'f5c31e'); v.box(-5.5, .6875 + j * .5, -7.0625 + i * .625, -5.4375, .75 + j * .5, -7 + i * .625, '3a4049')
  for x in (4.5,): v.box(x, .625, -3.75, x + .75, .75, -1.5, 'a8703f'); v.box(x + .625, .75, -3.75, x + .75, 1.375, -1.5, 'a8703f'); [v.box(x + .125, .25, z, x + .625, .625, z + .125, '3a4049') for z in (-3.5, -1.875)]
  v.box(1, .25, -2.5, 2.5, 1.125, -1.75, '8d949c'); v.box(.9375, 1.125, -2.5625, 2.5625, 1.1875, -1.6875, 'f7f3e6'); v.box(1.25, 1.1875, -2.375, 1.625, 1.21875, -2, 'ffffff')   # Schreibpult
  for x in (-1.5, 1): v.box(x, .25, -4.25, x + .0625, 1, -4.1875, 'c9ced4'); v.box(x + 1.5, .25, -4.25, x + 1.5625, 1, -4.1875, 'c9ced4'); v.box(x, .9375, -4.25, x + 1.5625, 1, -4.1875, '2f5fa8')
  put('b_post', v); glanz(f, -1.5, 5.25); put('b_post_f', f, bottom=True)
  d = V(.25, -W / 2 - .5, h, -D - .5, W / 2 + .5, h + 7, 1); d.box(-W / 2, h, -D, W / 2, h + 3.25, 0, wall); d.speck(wall, .03, mul(wall, .94)); d.box(-W / 2 + .25, h, -D + .25, W / 2 - .25, h + .25, -.25, 'e8e2d2'); d.box(-W / 2, h, 0, W / 2, h + 1.25, .25, 'f5c31e')
  for x in (-4.5, -1.5, 1.5, 4.5): win(d, x + .125, h + 1.5, 1.25, 1.25, frame='3a4049')
  for sx in 'lr':
    for z in (-6.5, -2.5): win(d, z + .125, h + 1.25, 1.25, 1.5, sx, -W / 2 if sx == 'l' else W / 2, frame='3a4049')
  a, b, y, k = -D - .5, .5, h + 3.25, 0
  while b - a > .4: d.box(-W / 2 - .5, y, a, W / 2 + .5, y + .25, b, '6a4238' if k % 2 else '7b4e42'); a += .5; b -= .5; y += .25; k += 1
  flue(d, 3, -5.5, h + 4, y + 1); lp = V(.125, -5, 2.5, -8, 5, h + .125, -1)
  for x in (-3.5, 0, 3.5):
    for z in (-3, -6.75): lp.box(x - .75, 3.25, z, x + .75, 3.375, z + .25, 'e:fdfbe8')
  DOORX[0] = -3.5; put('b_post_d', d, lp, text('POST', 1.75, h + .3, .25, '1d2026', 'f5c31e', u=.125, frame='1d2026'), bottom=True); DOORS['b_post'] = -3.5; tuer('tuer_post', 1.75, '3a4049')
def wohnhaus():   # Wohnhaus: unten Küche und Wohnzimmer
  W, D, h = 10, 8.5, 3.25; wall, inn, fl = 'e8c98a', 'e9dcc6', 'a87a50'
  v, f = raum('b_wohn', W, D, h, wall, inn, fl, -3, -.75, 3.75, 'f4f1ea', dw=1.5)
  v.box(-4.625, .25, -8.125, -.5, 1.25, -7.375, 'dfe5ea'); v.box(-4.625, 1.25, -8.125, -.5, 1.375, -7.3125, '6b4629'); v.box(-3.5, 1.375, -8, -2.5, 1.4375, -7.5, '1d2026'); v.box(-2, 1.3125, -8, -1.25, 1.4375, -7.5, '8d949c'); v.box(-4.625, 2, -8.125, -2, 2.875, -7.75, 'c9d6cf')   # Küchenzeile
  v.box(-4.625, .25, -7.25, -3.875, 2.5, -6.5, 'eef1f3'); v.box(-3.875, 1.5, -6.6875, -3.8125, 2.125, -6.625, '8d949c')   # Kühlschrank
  v.box(-3.5, 1, -5.5, -1.75, 1.125, -4.25, 'a8703f'); [v.box(x, .25, z, x + .125, 1, z + .125, '7a4c2c') for x in (-3.375, -2) for z in (-5.375, -4.5)]
  for x, z in ((-4.0, -5.125), (-1.625, -5.125)): v.box(x, .625, z, x + .5, .75, z + .5, '7a4c2c'); [v.box(x + a, .25, z + b, x + a + .125, .625, z + b + .125, '7a4c2c') for a in (0, .375) for b in (0, .375)]; v.box(x if x < -3 else x + .375, .75, z, (x if x < -3 else x + .375) + .125, 1.5, z + .5, '7a4c2c')
  v.box(.75, .25, -4, 4.25, .3125, -1.25, '7c8fb5'); v.box(1, .3125, -3.75, 4, .33, -1.5, 'a9b7d1')   # Teppich
  v.box(3.625, .25, -4.25, 4.5, .75, -1.25, 'c4574a'); v.box(4.25, .75, -4.25, 4.5, 1.375, -1.25, 'b34c40'); v.box(3.625, .75, -4.25, 4.5, 1, -3.9375, 'b34c40'); v.box(3.625, .75, -1.5625, 4.5, 1, -1.25, 'b34c40')   # Sofa
  v.box(1.875, .25, -3.25, 2.75, .625, -2.125, '8a5a36'); v.box(.625, .25, -4.25, .75, .3, -1.25, inn); v.box(2, .625, -2.875, 2.375, .6875, -2.5, 'f7f3e6')
  regal(v, .75, 3.25, -8.125, .625, (.25, 1, 1.75, 2.5), 3); rs = random.Random(3)
  for y in (.375, 1.125, 1.875):
    x = .9375
    while x < 3.0: hh = rs.choice([.375, .4375, .5]); v.box(x, y, -8, x + .125, y + hh, -7.6875, rs.choice(['b0453a', '3f6f9c', '4f8a5a', 'd9a83a', '7a5a8c', 'e8e0cc'])); x += .125 + (rs.random() < .15) * .25
  v.box(3.625, .25, -7.875, 4.375, .75, -7.125, 'b0593a'); v.box(3.5, .75, -8, 4.5, 2, -7, '4f9a30')
  put('b_wohn', v); glanz(f, -.75, 3.75); put('b_wohn_f', f, bottom=True)
  d = V(.25, -W / 2 - .75, h, -D - .75, W / 2 + .75, h + 9, 1); d.box(-W / 2, h, -D, W / 2, h + 3.25, 0, wall); d.box(-W / 2 + .25, h, -D + .25, W / 2 - .25, h + .25, -.25, 'e8e2d2'); d.box(-W / 2, h, 0, W / 2, h + .25, .25, 'f4f1ea')
  for x in (-3, 0, 3): win(d, x + .125, h + 1, 1.25, 1.5, sill='f4f1ea', shutter='4f6f8a', box=x == 0)
  for sx in 'lr':
    for z in (-6, -2.5): win(d, z + .125, h + 1, 1.25, 1.5, sx, -W / 2 if sx == 'l' else W / 2)
  t = gable(d, -W / 2, W / 2, -D, 0, h + 3.25, 'a24a34', '8b3f2c', wall); flue(d, 2.5, -5.75, h + 4, t + 1.25); lp = V(.125, -4, 2.5, -7, 4, h + .125, -1)
  for x, z in ((-2.625, -4.875), (2.25, -2.75)): lp.box(x, 2.75, z, x + .125, h, z + .125, '3a4049'); lp.box(x - .25, 2.5, z - .25, x + .375, 2.75, z + .375, 'e:ffe2a8')
  DOORX[0] = -3; put('b_wohn_d', d, lp, bottom=True); DOORS['b_wohn'] = -3; tuer('tuer_wohn', 1.5, '4f6f8a')
def tisch(v, x, z, c, st):   # Bistrotisch mit zwei Stühlen
  v.box(x - .5, 1.125, z - .5, x + .5, 1.25, z + .5, c); v.box(x - .125, .375, z - .125, x + .125, 1.125, z + .125, '3a4049'); v.box(x - .25, .25, z - .25, x + .25, .375, z + .25, '3a4049')
  for sx in (-1, 1): a = x + sx * 1.0; v.box(a - .25, .75, z - .25, a + .25, .875, z + .25, st); [v.box(a + p, .25, z + q, a + p + .125, .75, z + q + .125, '3a4049') for p in (-.25, .125) for q in (-.25, .125)]; b = a + sx * .25; v.box(min(b, b - sx * .125), .875, z - .25, max(b, b - sx * .125), 1.5, z + .25, st)
def glanz(f, x0, x1):   # zwei feine Lichtstreifen, damit man die Scheibe ahnt
  for x in (x0 + .5, x1 - 1.0):
    for k in range(5): f.box(x + k * .125, 2.125 + k * .125 - .0, -.125, x + .125 + k * .125, 2.25 + k * .125, 0, 'dcecf4')
def dachlampen(xs, zs, h, c='fff1c4'):
  lp = V(.125, -6, 2.5, -9, 6, h + .125, -.5)
  for x in xs:
    for z in zs: lp.box(x, 3.0, z, x + .125, h, z + .125, '3a4049'); lp.box(x - .25, 2.875, z - .25, x + .375, 3.0, z + .375, '3a4049'); lp.box(x - .125, 2.75, z - .125, x + .25, 2.875, z + .25, 'e:' + c)
  return lp
def imbiss(name, kind):   # Burger, Pommes, Apotheke: ein Raum, große Scheibe, Flachdach mit Wahrzeichen
  W, D, h = 10.5, 8.5, 3.5; c1, c2, sg = {'burger': ('e8452e', 'fff3dc', 'BURGER'), 'fries': ('f08a2a', 'fff3dc', 'DÖNER'), 'drug': ('46b45a', 'f4f7f4', 'APOTHEKE')}[kind]; inn, fl = {'burger': ('f6e2c0', 'b5533c'), 'fries': ('f6e6c8', 'b9865a'), 'drug': ('eef4ee', 'c4cfc6')}[kind]
  v, f = raum(name, W, D, h, c2, inn, fl, -3.5, -1.5, 4.5, c1); glanz(f, -1.5, 4.5); f.box(-W / 2, .25, 0, -4.75, h, .125, c1); f.box(W / 2 - .5, .25, 0, W / 2, h, .125, c1)
  if kind != 'drug':
    cc = '8c2f28' if kind == 'burger' else 'd9402f'; v.box(-1.75, .25, -5.75, 4.5, 1.375, -5, cc); v.box(-1.875, 1.375, -5.875, 4.625, 1.5, -4.875, 'f4f1ea'); [v.box(-1.625 + k * .75, .5, -5, -1.125 + k * .75, 1.125, -4.9375 + .0625, 'ffd84a' if kind == 'fries' else 'f4c04a') for k in range(8)]
    person_kasse(v, -1, -5.7); person_kasse(v, 2.5, -5.7)
    for i in range(3): x = -1.5 + i * 2; v.box(x, 2.125, -8.125, x + 1.75, 3.25, -8.0, '23262c');
    for i in range(3 if kind != 'burger' else 0): x = -1.5 + i * 2; v.box(x + .125, 2.25, -8.0, x + 1.625, 3.125, -7.9375 + .0625, 'e:' + ('ffe6a0', 'ffd0b0', 'fff0c0')[i]); v.box(x + .25, 2.75, -7.875, x + .75, 3, -7.8125 + .0625, 'd9402f'); v.box(x + 1, 2.375, -7.875, x + 1.5, 2.5, -7.8125 + .0625, '6a3a24')   # Leuchttafeln (Burger: Bild img/erz/burgertafel.webp, tafelDraw)
    v.box(-1.5, .25, -8.125, 4.5, 1.25, -7.25, 'c4c9ce'); v.box(-1.5, 1.25, -8.125, 4.5, 1.375, -7.25, 'e4e7ea')
    if kind == 'fries': pass   # Dönerladen: Grill und Vitrine kommen in laeden() dazu
    else:   # Grillplatte mit Bratlingen
      v.box(-1.25, 1.375, -8, 1.75, 1.5, -7.375, '3a3f46'); [v.box(-1.125 + i * .5, 1.5, -7.875 + (i % 2) * .125, -.875 + i * .5, 1.5625 + .0625, -7.625 + (i % 2) * .125, '6a3a24') for i in range(6)]
    v.box(3.25, 1.375, -8, 4.25, 2.0, -7.5, 'aab2bc'); [v.box(3.375 + i * .25, 1.625, -7.5, 3.5 + i * .25, 1.75, -7.375, ('e0463c', '3f7fd0', 'f0b429')[i]) for i in range(3)]   # Getränke
    for x in (.25, 3.25): tisch(v, x, -2.25, 'f4f1ea', cc)
    v.box(-4.875, .25, -4.75, -4.375, 1.25, -4.25, '4a525c'); v.box(-4.875, 1.25, -4.75, -4.375, 1.375, -4.25, '2b3037')   # Mülleimer
    for i in range(3): v.box(-4.9375 + .0625, 1.5 + .25, -7.5 + i * 1.0, -4.75, 2.625, -6.75 + i * 1.0, ('e8452e', 'f0b429', '3f8f6a')[i])   # Bilder
  else:
    v.box(-1.5, .25, -5.5, 4.25, 1.375, -4.75, 'f7f7f4'); v.box(-1.625, 1.375, -5.625, 4.375, 1.5, -4.625, 'dfe5e8'); v.box(-1.5, .75, -4.75, 4.25, 1.0, -4.6875 + .0625, '46b45a'); person_kasse(v, 1.0, -5.4); rs = random.Random(8)
    regal(v, -4.75, 4.75, -8.125, .75, (.875, 1.5, 2.125, 2.75), 3.25, 'dfe5e8')
    for y in (1.0, 1.625, 2.25, 2.875):
      x = -4.5
      while x < 4.4: w = rs.choice([.125, .25, .25]); v.box(x, y, -8, x + w, y + rs.choice([.25, .375]) * (0.6 if y > 2.8 else 1) + .05, -7.625, rs.choice(['ffffff', 'e0463c', '3f7fd0', 'f0b429', '46b45a', 'c78bff', 'f2a0b8'])); x += w + .0625 + .0625
    for z in (-2.25,):
      for x in (-.25, 2.25): v.box(x, .25, z - .375, x + 1.75, 1.625, z + .25, 'e8edf0'); [v.box(x + .125 + i * .375, .5 + k * .5, z + .25, x + .375 + i * .375, .8125 + k * .5, z + .375, rs.choice(['e0463c', '3f7fd0', 'f0b429', '46b45a', 'f2a0b8'])) for i in range(4) for k in range(3)]
    v.box(-4.875, .25, -2, -4.25, 1.0, -1.375, 'b0593a'); v.box(-5, 1, -2.125, -4.125, 2, -1.25, '4f9a30')
  put(name, v); aw = V(.25, -6, 2.5, 0, 6, 4, 1.75); awning(aw, -1.75, 4.75, 3.5, c1, 'ffffff', d=1.0); put(name + '_f', f, aw, bottom=True)
  H = h + .75; d = V(.25, -W / 2 - .5, h, -D - .5, W / 2 + .5, h + 6, 1); d.box(-W / 2, h, -D, W / 2, H, 0, c1); d.box(-W / 2 - .25, H - .25, -D - .25, W / 2 + .25, H + .5, .25, c1); d.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .5, -.25, None); d.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, -.25, 'b4b8bc'); ac(d, 3, -6, H); cx, cz = -2, -3
  if kind == 'burger':
    d.box(cx - .25, H, cz - .25, cx + .25, H + .75, cz + .25, '5b616a')
    def bg(x, y, z):
      r_ = math.hypot(x - cx, z - cz); q = y - H - .75
      if q < .5: return 'd99a45' if r_ < 1.8 else None
      if q < .75: return '6cc43a' if r_ < 2.1 + .15 * math.sin(math.atan2(z - cz, x - cx) * 7) else None
      if q < 1.25: return '6a3a24' if r_ < 1.9 else None
      if q < 1.5: return 'ffc936' if abs(x - cx) < 1.8 and abs(z - cz) < 1.8 else None
      if q < 1.75: return 'e0463c' if r_ < 1.7 else None
      if r_ * r_ / 3.7 + ((q - 1.75) / 1.4) ** 2 < 1: return 'fff0c8' if (round(x * 4) * 7 + round(z * 4) * 13 + round(y * 4) * 5) % 17 == 0 else 'e2a34e'
    d.fn(cx - 2.5, H + .75, cz - 2.5, cx + 2.5, H + 4.25, cz + 2.5, bg)
  elif kind == 'fries':
    rs = random.Random(4); d.box(cx - 1.5, H, cz - 1.5, cx + 1.5, H + .25, cz + 1.5, 'c9ced4'); d.box(cx - .25, H, cz - .25, cx + .25, H + 5.25, cz + .25, 'c9ced4'); d.box(cx - .5, H + 4.75, cz - .5, cx + .5, H + 5.25, cz + .5, 'e0463c')   # Riesen-Drehspieß
    d.fn(cx - 2, H + .5, cz - 2, cx + 2, H + 4.75, cz + 2, lambda x, y, z: rs.choice(('8a4a28', 'a8602f', '7a3d20', 'c07a3c')) if math.hypot(x - cx, z - cz) < .75 + min(1, (y - H - .5) / 3.2) * .85 + (.15 if int((y - H) * 4) % 3 == 0 else 0) - max(0, y - H - 4.0) * .8 else None)
  else: d.box(cx - .5, H, cz - .25, cx + .5, H + 3.5, cz + .25, 'e:4fe06a'); d.box(cx - 1.75, H + 1.25, cz - .25, cx + 1.75, H + 2.25, cz + .25, 'e:4fe06a')
  DOORX[0] = -3.5; put(name + '_d', d, dachlampen((-3.5, .25, 3.25), (-2.25,) if kind == 'burger' else (-2.25, -6), h), text(sg, 1.5, h + .15, .25, 'e:fff6d8', mul(c1, .55)), bottom=True); DOORS[name] = -3.5; tuer('tuer_' + kind, 1.75, c1 if kind != 'fries' else 'c2382c')
def cafe_neu():
  W, D, h = 11, 8.5, 3.5; wall, inn, fl = 'e0a860', 'f0dfc0', '8a5a38'; v, f = raum('b_cafe', W, D, h, wall, inn, fl, 3.75, -4.75, 2.25, 'f2e4c4', dw=1.5); glanz(f, -4.75, 2.25); [f.box(a_, .25, 0, b_, .75, .0625 + .0625, '6a4630') for a_, b_ in ((-W / 2, 3.0), (4.5, W / 2))]
  v.box(-4.5, .25, -5.75, 1.75, 1.25, -5, '6a4630'); v.box(-4.625, 1.25, -5.875, 1.875, 1.375, -4.875, 'd9c08a'); v.box(-4.25, 1.375, -5.625, -1.5, 2, -5.0, 'dfeaf0'); v.box(-4.125, 1.5, -5.5, -1.625, 1.9375 + .0625, -4.99, None)
  for i, c in enumerate(('f2b8c6', '7a4a2c', 'f7e6b0', 'c4574a', 'dba75c', '8c5a9c')): v.box(-4.0 + i * .42, 1.375, -5.5, -3.75 + i * .42, 1.75, -5.25, c)   # Torten
  v.box(-.5, 1.375, -5.625, .75, 2.125, -5.125, 'aab2bc'); v.box(-.375, 1.5, -5.125, .625, 1.75, -5.0, '3a4049'); person_kasse(v, 1.0, -5.6); regal(v, -4.5, 2, -8.125, .625, (1.0, 1.75, 2.5), 3.125, '8a5a36'); rs = random.Random(12)
  for y in (1.125, 1.875, 2.625): [v.box(-4.25 + i * .5, y, -8, -4 + i * .5, y + rs.choice([.25, .375]), -7.75, rs.choice(['f4f1ea', 'c4574a', '3f7a5a', '4a3022', 'd9c08a'])) for i in range(12)]
  for x in (-3.25, .5): tisch(v, x, -2.25, 'f4ead4', '3f7a5a'); v.box(x - .0625, 1.25, -2.3125, x + .0625, 1.4375 + .0625, -2.1875, 'ffffff'); v.box(x - .125, 1.5, -2.375, x + .125, 1.6875, -2.125, 'f05aa0')
  v.box(4.75, .25, -6.5, 5.125, 1.5, -5.5, '4a525c'); [v.box(5.0, 1.75, -4.5 + i * 1.25, 5.125, 2.625, -3.5 + i * 1.25, ('3f7a5a', 'c8483c', 'd9a83a')[i]) for i in range(3)]
  put('b_cafe', v); aw = V(.25, -6, 2.5, 0, 6, 4, 2); awning(aw, -5, 2.5, 3.5, 'c8483c', d=1.25); q = V(.25, -5, 0, 1.5, 1, 3.5, 4.5)
  for x in (-3.5, -.5):   # Tische mit Sonnenschirm vor dem Haus
    q.box(x, 0, 2.75, x + .25, 2.5, 3, 'e8e4da'); q.box(x - .5, .75, 2.25, x + .75, 1, 3.5, 'f6f2ea')
    for k, r_ in enumerate((1, .75, .25)): q.box(x - r_, 2.5 + k * .25, 2.75 - r_, x + r_ + .25, 2.75 + k * .25, 3 + r_, 'c8483c' if k % 2 == 0 else 'f6f2ea')
    for a in (-1, 1): q.box(x + a, 0, 2.5, x + a + .5, .5, 3, '8a5a36')
  put('b_cafe_f', f, aw, q, bottom=True)
  d = V(.25, -W / 2 - .75, h, -D - .75, W / 2 + .75, h + 9, 1.25); d.box(-W / 2, h, -D, W / 2, h + 3, 0, wall); d.speck(wall, .03, mul(wall, .92)); d.box(-W / 2 + .25, h, -D + .25, W / 2 - .25, h + .25, -.25, 'e8e2d2'); d.box(-W / 2, h, 0, W / 2, h + .25, .25, 'f2e4c4')
  for x in (-3.5, .125, 3.75): win(d, x, h + .75, 1.25, 1.5, box=True, sill='f2e4c4', shutter='3f7a5a')
  for sx in 'lr':
    for z in (-6, -2.5): win(d, z + .125, h + .75, 1.25, 1.5, sx, -W / 2 if sx == 'l' else W / 2)
  t = gable(d, -W / 2, W / 2, -D, 0, h + 3, '8f3f30', '7a3326', wall); flue(d, -3.5, -5.75, h + 3.75, t + 1.25)
  DOORX[0] = 3.75; put('b_cafe_d', d, dachlampen((-3.25, .5, 3.75), (-2.25, -6), h, 'ffe2a8'), text('CAFÉ', 0, h + 2.55, .5, 'e:ffe9b0', '4a3022', frame='f2e4c4'), bottom=True); DOORS['b_cafe'] = 3.75; tuer('tuer_cafe', 1.5, '3f7a5a')
erzladen(); postamt(); wohnhaus(); imbiss('b_burger', 'burger'); imbiss('b_fries', 'fries'); imbiss('b_drug', 'drug'); cafe_neu()

# ---------- 4.0: Fahrzeuge (1/16 Block), Räder einzeln, damit sie rollen und einlenken ----------
def details51(v, b, kind, l, hw, belt, H, zr, zf, sz, ci, T, TD, K):   # 5.1: Türfugen, Zierleisten, Tagfahrlicht, Nebellampen, Armaturenbrett, Antenne …
  gap = 't1:78' if T == 't1' else mul(T, .55); WZ = l - 13; lkw = kind in ('van', 'post', 'lkw')
  fug = {'van': (sz + 11, sz - 5), 'post': (), 'lkw': (l - 3, 9), 'pickup': (12, -3), 'sport': (10, -9)}.get(kind, (13, -5, -14)); y0 = 7
  for sx in (-hw, hw - 1):
    for z in fug:
      for y in range(y0, belt): b(sx, y, z, sx + 1, y + 1, z + 1, gap) if abs(z + .5 - WZ) ** 2 + (y - 5) ** 2 > 60 and abs(z + .5 + WZ) ** 2 + (y - 5) ** 2 > 60 else None
    if fug: b(sx, y0 - 1, max(-WZ + 8, fug[-1]), sx + 1, y0, min(WZ - 8, fug[0]), gap)   # Türunterkante
    if kind in ('limo', 'suv', 'kombi', 'hatch'): b(sx, belt - 1, zr + 3, sx + 1, belt, zf - 1, 'c9ced4')   # Chromleiste
    b(sx, 4, -WZ + 8, sx + 1, 5, WZ - 8, '30343c')
    b(sx, belt - 3, WZ - 1, sx + 1, belt - 2, WZ + 2, 'f0982a')   # Seitenblinker
  if kind == 'van': [b(sx, belt + 2, -l + 4, sx + 1, belt + 3, sz - 6, K) for sx in (-hw, hw - 1)]   # Schiene der Schiebetür
  if not lkw:   # Motorhaube mit Sicken und Fuge, Düsen
    for x in (-8, 7): b(x, belt - 1, zf + 2, x + 1, belt, l - 2, TD)
    b(-hw + 2, belt - 1, l - 3, hw - 2, belt, l - 2, gap)
    if kind != 'pickup' and kind != 'hatch' and kind != 'suv' and kind != 'kombi': b(-hw + 3, belt - 1, zr - 2, hw - 3, belt, zr - 1, gap)   # Kofferraum
  for sx in (-1, 1):   # Tagfahrlicht, Nebellampen, Rückstrahler, Spiegelglas
    q = lambda a, e: (min(sx * a, sx * e), max(sx * a, sx * e))
    x0, x1 = q(hw - 7, hw - 1); b(x0, belt - 6, l, x1, belt - 5, l + 1, '14171c'); b(x0, belt - 2, l, x1, belt - 1, l + 1, 'e:ffffff'); x0, x1 = q(hw - 4, hw - 3); b(x0, belt - 5, l, x1, belt - 2, l + 1, '9fb4c2')
    x0, x1 = q(hw - 5, hw - 2); b(x0, 5, l + 1, x1, 6, l + 2, 'l:fff3c4'); b(x0, 5, -l - 2, x1, 6, -l - 1, 'c2382c')
    x0, x1 = q(ci + 1, hw + 2); b(x0, belt + 2, zf - 5, x1, belt + 4, zf - 4, 'a9c4d2')
  b(-1, belt - 4, l + 1, 1, belt - 2, l + 2, 'dfe4ea'); b(-1, belt - 3, -l - 2, 1, belt - 2, -l - 1, 'dfe4ea')   # Emblem
  if kind not in ('lkw',): b(-8, 4, l + 1, -6, 5, l + 2, K); b(6, 4, l + 1, 8, 5, l + 2, K)
  # innen: Armaturenbrett mit Bildschirm, Kopfstützen hinten
  zd = min(zf - 5, sz + 13); b(-ci + 1, belt, zd, ci - 1, belt + 1, zd + 3, '2b2f36'); b(-1, belt + 1, zd + 1, 3, belt + 3, zd + 2, 'e:5ac8ff')
  if kind in ('hatch', 'limo', 'kombi', 'suv'): [b(x, belt + 3, -9, x + 4, belt + 5, -7, '4a505a') for x in (-8, -2, 4)]
  # Dach
  if kind in ('kombi', 'suv'): [b(x, H, -8, x + 1, H + 1, zf - sf_(kind) - 3, '8d949c') for x in (-ci + 1, ci - 2)]
  if kind in ('limo', 'suv', 'hatch'): b(-7, H - 1, -3, 7, H, 5, '1b2836'); b(-6, H - 1, 1, 6, H, 2, '30465a')   # Schiebedach
  if kind in ('hatch', 'limo', 'kombi', 'suv'): b(-1, H, -9, 1, H + 1, -6, K); b(-1, H + 1, -9, 1, H + 2, -8, K)   # Antenne
  if kind == 'hatch': b(-ci + 1, H - 1, zr + 1, ci - 1, H, zr + 3, K)
  if kind == 'sport': b(-hw + 2, belt, -l + 1, hw - 2, belt + 1, -l + 3, K); [b(x, belt - 1, l - 14, x + 3, belt, l - 7, '14161b') for x in (-9, 6)]; b(hw - 5, 3, -l - 1, hw - 3, 4, -l + 2, '8d949c')
  if kind == 'pickup': [b(-hw + 2, H - 1, -5, hw - 2, H + 1, -4, '8d949c')]; [b(x, belt, -6, x + 1, H, -5, '8d949c') for x in (-hw + 2, hw - 3)]
  if kind == 'lkw': [b(x, H, l - 9, x + 2, H + 1, l - 7, 'l:ffb52e') for x in (-9, -1, 7)]; [b(sx, 5, -8, sx + 1, 9, 8, '8d949c') for sx in (-hw - 1, hw)]
def sf_(kind): return {'kombi': 9, 'suv': 6}[kind]
def schrift(b, s_, sx, y, z, c, hw, k=1):   # Schrift auf einer Fahrzeugseite: b = Quader-Funktion, z = Mitte
  gl = [FONT[ch].split() for ch in s_]; w = sum(len(q[0]) + 1 for q in gl) - 1; a = z + (w // 2 if sx > 0 else -(w // 2)); st = -1 if sx > 0 else 1
  for q in gl:
    for j, row in enumerate(q):
      for i, e in enumerate(row):
        if e == '1': zz = a + st * i; b(hw - 1 if sx > 0 else -hw, y + 4 - j, zz, hw if sx > 0 else -hw + 1, y + 5 - j, zz + 1, c)
    a += st * (len(q[0]) + 1)
def auto(name, L, kind, H=24, hw=15, col='t1'):
  U = 1 / 16; l = L // 2; v = V(U, -(hw + 3) * U, 0, -(l + 2) * U, (hw + 3) * U, (H + 5) * U, (l + 2) * U); T, TD, K, GS, G2 = col, 't1:cc' if col == 't1' else mul(col, .82), '20242a', '2a3f52', '5f86a4'
  b = lambda x0, y0, z0, x1, y1, z1, c: v.box(x0 * U, y0 * U, z0 * U, x1 * U, y1 * U, z1 * U, c); belt = {'van': 16, 'post': 16, 'lkw': 15, 'pickup': 15, 'suv': 16}.get(kind, 14)
  b(-hw, 4, -l, hw, belt, l, T); b(-hw + 1, 3, -l + 1, hw - 1, 4, l - 1, K); b(-hw, 4, -l, hw, 5, l, K); b(-hw, belt - 5, -l + 2, hw, belt - 4, l - 2, TD)   # Schweller, Sicke
  for sx in (-hw, hw - 1):
    for z in (-l, l - 2): b(sx, 5, z, sx + 1, belt, z + 2, None)   # abgerundete Ecken
  WZ = l - 13
  for z in (-WZ, WZ):   # Radkästen
    for y in range(0, 12):
      for q in range(-7, 7):
        if (q + .5) ** 2 + (y - 5) ** 2 < 49:
          for x in (-hw, -hw + 1, -hw + 2, -hw + 3, -hw + 4, hw - 5, hw - 4, hw - 3, hw - 2, hw - 1): v.px(x, y, z + q, None)
  # Kabine: Boden dunkel, Säulen, Dach; Front- und Heckscheibe Glas, Seiten offen mit Sitzen und Lenkrad
  zr, zf, sr, sf = {'hatch': (-l + 2, 13, 3, 9), 'limo': (-l + 12, 13, 7, 9), 'kombi': (-l + 1, 13, 2, 9), 'suv': (-l + 1, 15, 2, 6), 'sport': (-l + 10, 9, 10, 11), 'van': (-l + 1, l - 8, 1, 7), 'post': (4, l - 7, 0, 6), 'lkw': (8, l - 2, 0, 3), 'pickup': (-3, 15, 1, 7)}[kind]
  if kind in ('post', 'van'): b(-hw + 1, belt, zf, hw - 1, belt + 1, l - 1, T)
  hc = H - belt; ci = hw - 2; b(-ci, belt - 3, zr + 2, ci, belt, zf - 1, '1a1d22')
  gv = V(U, -(hw + 3) * U, 0, -(l + 2) * U, (hw + 3) * U, (H + 5) * U, (l + 2) * U); gb = lambda x0, y0, z0, x1, y1, z1: gv.box(x0 * U, y0 * U, z0 * U, x1 * U, y1 * U, z1 * U, '9fc4d4')
  for y in range(hc):
    t = y / max(1, hc - 1); a, e = round(zr + sr * t), round(zf - sf * t); w = ci - (1 if t > .55 else 0); Y = belt + y
    if y >= hc - 2: b(-w, Y, a, w, Y + 1, e, T if y == hc - 1 else TD); continue
    b(-w, Y, a, w, Y + 1, a + 1, T) if kind in ('post', 'lkw') else gb(-w + 1, Y, a, w - 1, Y + 1, a + 1); gb(-w + 1, Y, e - 1, w - 1, Y + 1, e)
    if not (kind == 'post' and y > hc): [gb(sx, Y, a + 2, sx + 1, Y + 1, e - 2) for sx in ((-w, w - 1) if kind != 'post' else (-w,))]
    for sx in (-w, w - 1): b(sx, Y, a, sx + 1, Y + 1, a + 2, T); b(sx, Y, e - 2, sx + 1, Y + 1, e, T); m = -5 if kind not in ('van', 'post', 'lkw', 'pickup') else (a + e) // 2 - 2; b(sx, Y, m, sx + 1, Y + 1, m + 2, K) if kind != 'sport' else None
  if kind in ('van', 'post'):   # Kastenaufbau
    back = {'van': (-l + 1, 2), 'post': (-l, 6)}[kind]; b(-hw, belt, back[0], hw, H + (3 if kind == 'post' else 0), back[1], T); b(-hw, belt + 4, back[0] + 1, -hw + 1, belt + 5, back[1] - 1, TD); b(hw - 1, belt + 4, back[0] + 1, hw, belt + 5, back[1] - 1, TD)
    b(-1, 6, back[0], 0, H - 1, back[0] + 1, TD); b(-3, belt - 2, back[0] - 1, 2, belt - 1, back[0], K)
  if kind == 'lkw':
    b(-hw - 1, belt - 4, -l, hw + 1, H + 7, 6, 'eef0f2'); b(-hw - 1, belt - 4, -l, hw + 1, belt - 3, 6, '8d949c'); b(-hw - 1, H + 6, -l, hw + 1, H + 7, 6, 'd5dade'); b(-hw - 1, belt + 3, -l + 4, -hw, belt + 7, 2, T); b(hw, belt + 3, -l + 4, hw + 1, belt + 7, 2, T); b(-hw + 1, belt, 6, hw - 1, H, 8, T)
  if kind == 'pickup': b(-hw + 2, belt - 5, -l + 2, hw - 2, belt, -5, None); b(-hw + 2, belt - 6, -l + 2, hw - 2, belt - 5, -5, '30343c'); b(-7, belt - 5, -l + 4, -1, belt - 1, -l + 10, '8a5a36')
  if kind != 'sport' and kind not in ('van', 'post', 'lkw', 'pickup'):
    for z in (-6,): b(-10, belt - 2, z - 3, 10, belt + 3, z - 1, '3a3f48')
  sz = {'van': l - 24, 'post': l - 20, 'lkw': l - 14, 'pickup': 2, 'sport': -1}.get(kind, 2)
  for x in (-10, 3): b(x, belt - 3, sz - 1, x + 7, belt, sz + 4, '3a3f48'); b(x, belt, sz - 2, x + 7, belt + 5, sz, '3a3f48'); b(x + 2, belt + 5, sz - 2, x + 5, belt + 7, sz, '4a505a')
  b(4, belt, sz + 7, 9, belt + 1, sz + 8, K); b(4, belt + 3, sz + 7, 9, belt + 4, sz + 8, K); b(4, belt, sz + 7, 5, belt + 4, sz + 8, K); b(8, belt, sz + 7, 9, belt + 4, sz + 8, K)
  # Anbauteile: Scheinwerfer, Blinker, Rückleuchten, Grill, Kennzeichen, Spiegel, Wischer, Griffe, Auspuff
  for sx in (-1, 1):
    X = lambda a, e: (min(sx * a, sx * e), max(sx * a, sx * e)); x0, x1 = X(hw - 6, hw - 1); b(x0, belt - 5, l - 1, x1, belt - 2, l + 1, 'l:f6f6ea'); x0, x1 = X(hw - 1, hw); b(x0, belt - 5, l - 4, x1, belt - 3, l - 2, 'f0982a')
    x0, x1 = X(hw - 5, hw - 1); b(x0, belt - 5, -l - 1, x1, belt - 1, -l + 1, 'l:b3261e'); x0, x1 = X(hw - 7, hw - 5); b(x0, belt - 4, -l - 1, x1, belt - 2, -l + 1, 'f4f1ea')
    x0, x1 = X(ci - 1, hw + 2); b(x0, belt + 1, zf - 5, x1, belt + 4, zf - 3, TD)
    for z in ((-2, 8) if kind in ('hatch', 'limo', 'kombi', 'suv') else (sz + 2,)): x0, x1 = X(hw - 1, hw + 1); b(x0, belt - 3, z - 4, x1, belt - 2, z - 1, 'c9ced4' if kind != 'sport' else K)
  b(-hw, 4, l - 1, hw, 7, l + 1, 'b9bfc6' if kind in ('suv', 'lkw') else TD); b(-hw, 4, -l - 1, hw, 7, -l + 1, 'b9bfc6' if kind in ('suv', 'lkw') else TD); b(-6, belt - 5, l, 6, belt - 2, l + 1, K); [b(x, belt - 5, l, x + 1, belt - 2, l + 1, '6b727b') for x in (-5, -2, 1, 4)]
  for z in (l + 1, -l - 2): b(-5, 4, z, 5, 6, z + 1, 'f7f7f2'); b(-5, 4, z, -4, 6, z + 1, '2f5fc0'); [b(x, 5, z, x + 1, 6, z + 1, '30343c') for x in (-3, -2, 0, 2, 3)]
  for x in (-8, 1): b(x, belt, zf - 1, x + 6, belt + 1, zf + 1, K)
  b(-hw + 3, 3, -l - 1, -hw + 5, 4, -l + 2, '8d949c')
  ASSETS[name + '_g'] = mesh(gv, ao=False, bottom=True); DOORS[name + '_g'] = 0
  details51(v, b, kind, l, hw, belt, H, zr, zf, sz, ci, T, TD, K)
  return v, b, belt, l
def autos():
  for n, L, kind, H, hw in (('car_hatch', 62, 'hatch', 24, 14), ('car_sedan', 74, 'limo', 23, 15), ('car_kombi', 74, 'kombi', 24, 15), ('car_suv', 72, 'suv', 28, 16), ('car_sport', 68, 'sport', 19, 15), ('car_van', 80, 'van', 34, 16), ('car_pickup', 80, 'pickup', 27, 16), ('car_truck', 88, 'lkw', 33, 16)): v, *_ = auto(n, L, kind, H, hw); put(n, v, bottom=False)
  v, b, belt, l = auto('car_taxi', 74, 'limo', 23, 15); b(-5, 23, -3, 5, 26, 1, 'l:ffe27a'); b(-6, 22, -4, 6, 23, 2, '20242a'); put('car_taxi', v)
  v, b, belt, l = auto('car_police', 74, 'kombi', 24, 15, 'dfe4ea'); [b(sx, belt - 6, -l + 3, sx + 1, belt - 1, l - 4, '1f5fc4') for sx in (-15, 14)]; b(-8, belt, l - 14, 8, belt + 1, l - 4, '1f5fc4'); b(-9, 24, 0, 9, 25, 4, '30343c'); b(-9, 25, 0, -1, 28, 4, '2f6fe0'); b(1, 25, 0, 9, 28, 4, '2f6fe0'); [b(sx, 6, -20, sx + 1, belt, 20, '1f5fc4') for sx in (-15, 14)]; [b(x0, 9, -19, x0 + 1, 13, 19, None) for x0 in (-16, 15)]; [schrift(b, 'POLIZEI', sx, 7, 0, 'ffffff', 15) for sx in (-1, 1)]; [b(sx, 5, z0, sx + 1, 6, z1, 'dfe4ea') for sx in (-15, 14) for z0, z1 in ((-16, 16),)]; b(-3, 25, 1, 3, 26, 3, 'c9ced4')
  put('car_police', v)
  for n, L, H, hw in (('car_post', 72, 32, 15), ('car_post2', 92, 38, 17)):
    v, b, belt, l = auto(n, L, 'post', H, hw, 'f5c31e')
    for sx in (-hw - 1, hw):   # Briefumschlag als Zeichen
      b(sx, belt + 6, -l + 8, sx + 1, belt + 13, -l + 20, 'fbf8ee'); [b(sx, belt + 12 - k, -l + 8 + k, sx + 1, belt + 13 - k, -l + 9 + k, '1d2026') for k in range(6)]; [b(sx, belt + 12 - k, -l + 19 - k, sx + 1, belt + 13 - k, -l + 20 - k, '1d2026') for k in range(6)]
    b(-hw + 1, belt - 6, -l, hw - 1, H + 2, 5, None); b(-hw + 1, belt - 7, -l, hw - 1, belt - 6, 5, '6b727b'); b(-hw + 1, belt - 6, 4, hw - 1, H + 2, 5, 'd9dde0'); b(-3, H + 1, -l + 4, 3, H + 2, 0, 'e:fff6dc'); rs = random.Random(n)
    for sx in (-1, 1):   # Regale links und rechts, volle Pakete
      a0, a1 = (-hw + 1, -hw + 7) if sx < 0 else (hw - 7, hw - 1)
      for y in (belt - 6, belt + 1, belt + 8):
        if y > belt - 6: b(a0, y - 1, -l + 2, a1, y, 4, '8d949c')
        z = -l + 3
        while z < 1: w = rs.choice([4, 5, 7]); hh = rs.choice([3, 4, 5]); b(a0 + rs.choice([0, 1]), y, z, a1 - (1 if sx < 0 else 0), y + hh, min(4, z + w), rs.choice(['c79a62', 'b98a52', 'd2a870', 'e8e2d2'])); z += w + 1
    zs = l - 20; b(hw - 1, 6, zs - 3, hw, H - 3, zs + 10, None); b(hw - 2, 6, zs - 3, hw - 1, belt - 3, zs + 10, None); put(n, v)
    U = 1 / 16; t = V(U, -.125, 0, -1, .125, 3, .125); t.box(-U, 6 * U, -13 * U, 0, (belt + 1) * U, 0, 'f5c31e'); t.box(-U, (belt + 1) * U, -13 * U, 0, (H - 3) * U, 0, 'f5c31e'); t.box(-U, (belt + 2) * U, -11 * U, 0, (H - 5) * U, -2 * U, None); t.box(-U, (belt - 2) * U, -12 * U, U, (belt - 1) * U, -9 * U, '20242a'); [t.box(-U, y * U, z * U, 0, (y + 1) * U, (z + 1) * U, None) for y in range(6, 14) for z in range(-13, 0) if (y - 4.5) ** 2 + (z + 3.5) ** 2 < 62]; put(n + '_t', t, bottom=True)
    t = V(U, 0, 0, -.125, 1.25, 3, .125); t.box(0, (belt - 6) * U, -U, hw * U, (H + 2) * U, 0, 'f5c31e'); t.box(2 * U, (belt + 6) * U, -U, (hw - 2) * U, (H - 2) * U, 0, '2a3f52'); t.box((hw - 3) * U, belt * U, -U, (hw - 2) * U, (belt + 4) * U, U, '20242a'); t.box(0, (belt - 5) * U, -U, 3 * U, (belt - 2) * U, U, 'b3261e'); put(n + '_h', t, bottom=True)
  for n, r_, c in (('rad', 6, 'c9ced4'), ('rad_sport', 6, 'e8b83a'), ('rad_gross', 7, 'aab2bc')):   # Rad: Achse = x, Mitte = Nullpunkt, Speichen sichtbar
    U = 1 / 16; v = V(U, -3 * U, -8 * U, -8 * U, 3 * U, 8 * U, 8 * U)
    for x in range(-2, 2):
      for y in range(-8, 8):
        for z in range(-8, 8):
          q = math.hypot(y + .5, z + .5); a = math.atan2(z + .5, y + .5)
          if q > r_: continue
          out = x in (-2, 1); k = '1b1d21' if q > r_ - 2.2 else (c if q < 1.4 or (a / (2 * math.pi) * 5) % 1 < .5 else '2b2f36') if out else '1b1d21'
          v.px(x, y, z, k)
    put(n, v, bottom=True)
autos()
def raeder_fein():
  for n, r_, c, sp in (('rad', 12, 'c9ced4', 5), ('rad_sport', 12, 'e8b83a', 7), ('rad_gross', 14, 'aab2bc', 8)):
    U = 1 / 32; v = V(U, -5 * U, -15 * U, -15 * U, 5 * U, 15 * U, 15 * U)
    for x in range(-4, 4):
      for y in range(-15, 15):
        for z in range(-15, 15):
          q = math.hypot(y + .5, z + .5); a = math.atan2(z + .5, y + .5)
          if q > r_: continue
          aus = x in (-4, 3); fel = x in (-3, 2)
          if q > r_ - 3.6:
            if aus and q > r_ - .8 and int(a * 7 + 40) % 2: continue   # Profil
            v.px(x, y, z, '26282d' if aus and r_ - 2.6 < q < r_ - 1.8 else '1b1d21')
          elif aus: v.px(x, y, z, mul(c, .8) if q > r_ - 4.6 else None)
          elif fel: v.px(x, y, z, 'f0f2f4' if q < 1.2 else mul(c, .7) if q < 2.6 else c if (a / (2 * math.pi) * sp) % 1 < .42 or q > r_ - 4.6 else ('6b7078' if q < 7 else None))
          elif q < 7: v.px(x, y, z, '7d838c' if -2 < x < 1 else '6b7078')
          elif x in (-1, 0): v.px(x, y, z, '15171a')
    put(n + '_f', v, bottom=True)
raeder_fein()
def bus():   # Stadtbus: Türen rechts (lokal -x), Sitze, Haltestangen; Fensterflächen offen, damit man Fahrgäste sieht
  U = .125; L, W, H = 9.5, 2.5, 3.0; l, w = L / 2, W / 2; C, C2 = 'c93f35', 'f2eee4'; v = V(U, -w - .375, 0, -l - .25, w + .375, H + .5, l + .25)
  v.box(-w, .375, -l, w, H, l, C2); v.box(-w, .375, -l, w, 1.25, l, C); v.box(-w, .25, -l, w, .375, l, '20242a'); v.box(-w + .125, .5, -l + .125, w - .125, H - .125, l - .125, None); v.box(-w + .125, .5, -l + .125, w - .125, .625, l - .125, '5b616a')
  v.box(-w, 1.375, -l + .5, w, 2.625, l - .25, None)
  for z in (-4.25, -2.875, -1.5, .125, 1.5, 3.125, 4.5): [v.box(sx, 1.25, z, sx + .125, H, z + .125, '30343c') for sx in (-w, w - .125)]
  v.box(-w + .125, 1.25, l - .125, w - .125, 2.625, l, None); v.box(-w + .25, 1.5, -l, w - .25, 2.5, -l + .125, None); g = V(U, -w - .25, 0, -l - .25, w + .25, H, l + .25); g.box(-w + .125, 1.25, l - .125, w - .125, 2.625, l, '9fc4d4'); g.box(-w + .25, 1.5, -l, w - .25, 2.5, -l + .125, '9fc4d4'); [g.box(sx, 1.375, -l + .5, sx + .125, 2.625, l - .25, '9fc4d4') for sx in (-w, w - .125)]; [g.box(-w, 1, z, -w + .125, 2.75, z + 1.25, None) for z in (-2.75, 3.25)]; put('bus_g', g, ao=False); v.box(-w, 2.625, -l, w, H, l, C); v.box(-w + .125, H - .125, -l + .125, w - .125, H, l - .125, 'e9e6dd'); v.box(-w + .125, 2.625, -l + .125, w - .125, H - .25, l - .125, None)
  for z in (-2.75, 3.25): v.box(-w, .375, z, -w + .125, 2.625, z + 1.25, None); v.box(-w, .375, z, -w + .5, .5, z + 1.25, '8d949c')   # Türöffnungen
  for z in (-3.375, 2.0):   # Radkästen: außen offen, innen verkleidet
    for sx in (-1, 1):
      a, b = (-w, -w + .5) if sx < 0 else (w - .5, w); v.box(a, .5, z - .625, b, 1.25, z + .625, '4a505a'); v.box(a if sx < 0 else a + .125, .25, z - .5, b - .125 if sx < 0 else b, 1.0, z + .5, None)
  for i, z in enumerate((-4.25, -3.25, -1.0, 0, 1.0)):
    v.box(.375, .625, z, 1.125, 1, z + .5, '3f5f9c'); v.box(.375, 1, z, 1.125, 1.75, z + .125, '3f5f9c')
    if i in (0, 2, 3): v.box(-1.125, .625, z, -.375, 1, z + .5, '3f5f9c'); v.box(-1.125, 1, z, -.375, 1.75, z + .125, '3f5f9c')
  v.box(.25, .625, 3.375, 1, 1, 3.875, '3a3f48'); v.box(.25, 1, 3.375, 1, 1.875, 3.5, '3a3f48'); v.box(.375, 1.25, 4.25, .875, 1.375, 4.5, '20242a')
  for x, z in ((.375, -2.75), (.375, 1.5), (-.5, -.5)): v.box(x, .625, z, x + .125, H - .125, z + .125, 'f0b429')
  for z in (-1.125, -.4, .325, 1.05): [v.box(x, 2.375, z, x + .125, 2.75, z + .125, '3a4149') for x in (-.5, .375)]
  for x in (-.5, .375): v.box(x, 2.6875, -4.25, x + .125, 2.8125, 3, 'f0b429')
  v.box(-1.0, 2.625, l, 1.0, H - .0625, l + .125, '14171c'); v.box(-1, .5, -l - .125, 1, .75, -l, C)
  for sx in (-1, .625): v.box(sx, .625, l, sx + .375, .875, l + .125, 'l:f6f6ea'); v.box(sx, .75, -l - .125, sx + .375, 1.125, -l, 'l:b3261e')
  for sx in (-w - .375, w + .125): v.box(sx, 1.75, l - .25, sx + .25, 2.375, l - .125, '20242a')
  v.box(-.375, .5, l, .375, .625, l + .125, 'f7f7f2'); v.box(-.75, H, -3, .75, H + .25, 1, 'd5dade'); put('bus', v, text('1 BAHN', 0, 2.7, l + .0625, 'e:ffb52e', u=1 / 16), bottom=True)
  t = V(1 / 16, -1 / 8, 0, 0, 1 / 8, 2.125, .625); t.box(-1 / 16, 0, 0, 1 / 16, 2.125, .625, '30343c'); t.box(-1 / 16, .25, .125, 1 / 16, 2, .5, None); put('bus_tuer', t, bottom=True)
  # Haltestelle: Dach, Glas mit Rahmen, Bank, Schild
  U = .125; v = V(U, -2.25, 0, -.75, 2.25, 3, 1); K = '3a4149'
  for x in (-2, 1.875): v.box(x, 0, -.5, x + .125, 2.75, -.375, K)
  v.box(-2.125, 2.75, -.625, 2.125, 2.875, .75, K); v.box(-2, .5, -.5, 2, .5625 + .0625, -.375, K); v.box(-2, 2.5, -.5, 2, 2.625, -.375, K); v.box(-.0625, .5, -.5, .0625, 2.625, -.375, K); v.box(-1.5, .625, -.25, 1.0, .75, .25, 'a8703f'); [v.box(x, 0, -.125, x + .125, .625, .125, K) for x in (-1.25, .75)]
  v.box(1.25, 1, -.375, 1.875, 2.125, -.3125, 'f7f5ee'); put('halte', v, bottom=True)
  v = V(1 / 16, -.5, 0, -.125, .5, 3.5, .125); v.box(-1 / 16, 0, -1 / 16, 1 / 16, 2.75, 1 / 16, 'aeb4bc'); v.fn(-.5, 2.5, -1 / 16, .5, 3.5, 1 / 16, lambda x, y, z: (lambda q: '2f8f4a' if .36 < q < .46 or (q < .36 and (abs(abs(x) - .16) < .05 and abs(y - 3) < .22 or abs(y - 3) < .05 and abs(x) < .16)) else 'ffd84a' if q <= .36 else None)(math.hypot(x, y - 3))); put('halt_schild', v, bottom=True)
bus()
def bahn():   # Triebwagen, Gleis, Bahnsteig, Treppenabgang
  U = .125; L, W, H = 15, 2.75, 3.75; l, w = L / 2, W / 2
  for n, kopf in (('zug_kopf', 1), ('zug_mitte', 0)):
    v = V(U, -w - .25, 0, -l - .25, w + .25, H + .75, l + .25); v.box(-w, .75, -l, w, H, l, 'eef0f2'); v.box(-w, .75, -l, w, 1.0, l, '3a4149'); v.box(-w, 1.125, -l, w, 1.625, l, '2f6fb0'); v.box(-w, H - .25, -l, w, H, l, '8d949c'); v.box(-w + .125, 1, -l + .125, w - .125, H - .25, l - .125, None); v.box(-w + .125, 1, -l + .125, w - .125, 1.125, l - .125, '6b727b')
    v.box(-w, 1.875, -l + 1, w, 3.0, l - 1, None)
    for k in range(9): z = -l + 1 + k * 1.625; [v.box(sx, 1.625, z, sx + .125, H, z + .25, 'eef0f2') for sx in (-w, w - .125)]
    for z in (-4.5, 3.25): [v.box(sx, 1, z, sx + .125, 3.125, z + 1.25, None) for sx in (-w, w - .125)]
    for z in (-6.5, -2.5, -1, .5, 2, 5.5):
      for sx in (-1.125, .375): v.box(sx, 1.125, z, sx + .75, 1.5, z + .5, 'b8463c'); v.box(sx, 1.5, z, sx + .75, 2.25, z + .125, 'b8463c')
    v.box(-w + .25, .25, -5.75, w - .25, .75, -3.25, '30343c'); v.box(-w + .25, .25, 3.25, w - .25, .75, 5.75, '30343c'); [v.box(sx, .125, z, sx + .25, .75, z + .75, '4a5058') for z in (-5.5, -4.25, 3.5, 4.75) for sx in (-.875, .625)]
    v.box(-.75, H, -4, .75, H + .375, 1, 'aab2bc')
    if kopf:
      for k in range(6): v.box(-w, 1.75 + k * .25, l - k * .125, w, 2 + k * .25, l + .25, None)
      v.box(-w + .125, 1.875, l - .75, w - .125, 3.0, l - .625, '2a3f52'); v.box(-w, .75, l, w, 1.625, l + .125, '2f6fb0'); [v.box(sx, 1.25, l + .0, sx + .375, 1.5, l + .25, 'l:f6f6ea') for sx in (-1.125, .75)]; v.box(-.75, 3.125, l - .75, .75, 3.375, l - .5, '14171c')
    put(n, v, bottom=True)
  v = V(1 / 16, -.125, 0, 0, .125, 2.125, .625); v.box(-.0625, 0, 0, .0625, 2.125, .625, '2f6fb0'); v.box(-.0625, .75, .125, .0625, 1.75, .5, '2a3f52'); put('zug_tuer', v, bottom=True)
  v = V(U, -4, 0, -1.5, 4, .5, 1.5); v.box(-4, 0, -1.5, 4, .125, 1.5, '8a8378'); v.speck('8a8378', .3, '7a7369', '9a9388')
  for k in range(8): v.box(-3.875 + k, .125, -1.125, -3.5 + k, .1875 + .0625, 1.125, '6b5644')
  for z in (-.75, .625): v.box(-4, .25, z, 4, .375, z + .125, 'a5abb2')
  put('gleis', v)
  v = V(U, -.75, 0, -.75, .75, 3.75, .75); [v.box(-.125, 0, -.125, .125, 3.5, .125, '3a4149')]; v.box(-.75, 3.375, -.0625, .75, 3.5, .0625, '3a4149'); put('dach_stuetze', v, bottom=True)
  v = V(U, -2.25, -.125, -1.0, 2.25, 3.25, 1.0); K = '3a4149'   # Treppenabgang „Bahn“: man geht am offenen Ende (+x) hinein
  v.box(-2, 0, -.875, 2, .125, .875, 'b9b6ae'); v.box(-1.875, 0, -.625, 1.75, .13, .625, '17191d')
  for k in range(5): v.box(1.25 - k * .5, 0, -.625, 1.75 - k * .5, .125, .625, ['a8a49a', '86837a', '64625b', '45443f', '2b2a28'][k])
  for z in (-.875, .75): v.box(-2, .125, z, 2, .375, z + .125, 'a29d93'); v.box(-2, 1, z, 2, 1.125, z + .125, K); [v.box(x, .375, z, x + .125, 1, z + .125, K) for x in (-2, -1, 0, 1, 1.875)]
  v.box(-2, .125, -.875, -1.875, 1, .875, K); v.box(-2, 1, -.0625, -1.875, 3, .0625, K); v.box(-2.125, 2.25, -.75, -1.75, 3.0, .75, '2f6fb0')
  put('abgang', v, bottom=True); put('schild_bahn', text('BAHN', 0, .25, -.0625, 'ffffff', '2f6fb0', u=.0625), bottom=True); put('schild_bhf', text('ERZSTADT', 0, .25, -.0625, 'ffffff', '2f6fb0', u=.0625), bottom=True)
bahn()
def zubehoer():
  U = 1 / 16
  def P(name, x0, y0, z0, x1, y1, z1, f):
    v = V(U, (x0 - 1) * U, (y0 - 1) * U, (z0 - 1) * U, (x1 + 1) * U, (y1 + 1) * U, (z1 + 1) * U); f(lambda a, b, c, d, e, g, col: v.box(a * U, b * U, c * U, d * U, e * U, g * U, col)); put(name, v, bottom=True)
  P('p_zeitung', -8, 0, 0, 8, 10, 2, lambda b: [b(-8, 0, 0, 0, 10, 1, 'efece2'), b(0, 0, 0, 8, 10, 1, 'e4e0d4')] + [b(x, y, 0, x + 6, y + 1, 1, 'a9a69c') for x in (-7, 1) for y in (1, 3, 5)] + [b(-7, 7, 0, -1, 9, 1, '4a4a48'), b(2, 7, 0, 6, 9, 1, '6b7f94')])
  P('p_becher', -1, -13, 0, 2, -8, 3, lambda b: [b(-1, -13, 0, 2, -9, 3, 'f4f1ea'), b(-1, -12, 0, 2, -11, 3, 'a8703f'), b(-1, -9, 0, 2, -8, 3, '5b3b28')])
  P('p_paket', -4, 0, -3, 4, 6, 3, lambda b: [b(-4, 0, -3, 4, 6, 3, 'c79a62'), b(-1, 0, -3, 1, 6, 3, 'e8dcc0'), b(-3, 4, 2, -1, 5, 3, 'f7f5ee')])
  P('p_pommes', -2, -13, -1, 2, -6, 3, lambda b: [b(-1, -13, 0, 2, -9, 3, 'd9402f'), b(-1, -12, 3, 2, -11, 4, 'ffd84a')] + [b(x, -9, z, x + 1, -7 - (x + z) % 2, z + 1, 'ffd95a' if (x + z) % 2 else 'f0b93c') for x in (-1, 0, 1) for z in (0, 1, 2)])
  P('p_pommes2', -2, -13, -1, 2, -6, 3, lambda b: [b(-1, -13, 0, 2, -9, 3, 'd9402f'), b(-1, -12, 3, 2, -11, 4, 'ffd84a'), b(0, -9, 1, 1, -8, 2, 'f0b93c')])
  P('p_burger', -2, -12, -1, 3, -8, 3, lambda b: [b(-2, -12, -1, 3, -11, 3, 'd99a45'), b(-2, -11, -1, 3, -10, 3, '6a3a24'), b(-2, -10, -1, 3, -9, 3, '6cc43a'), b(-1, -9, 0, 2, -8, 2, 'e2a34e')])
  P('p_pommes_stk', 0, -10, 1, 1, -8, 2, lambda b: [b(0, -10, 1, 1, -7, 2, 'ffd95a')])
  P('p_tablett', -5, 0, -4, 5, 5, 4, lambda b: [b(-5, 0, -4, 5, 1, 4, '7a4a2c'), b(-4, 1, -2, -1, 4, 1, 'd9402f'), b(-4, 4, -2, -3, 6, -1, 'ffd95a'), b(-2, 4, -1, -1, 5, 0, 'f0b93c'), b(-3, 4, 0, -2, 6, 1, 'ffd95a'), b(1, 1, 0, 4, 2, 3, 'd99a45'), b(1, 2, 0, 4, 3, 3, '6a3a24'), b(1, 3, 0, 4, 4, 3, 'e2a34e'), b(2, 1, -3, 4, 5, -1, 'f4f1ea')])
  P('p_tablett2', -5, 0, -4, 5, 5, 4, lambda b: [b(-5, 0, -4, 5, 1, 4, '7a4a2c'), b(-4, 1, -2, -1, 3, 1, 'd9402f'), b(2, 1, -3, 4, 5, -1, 'f4f1ea'), b(0, 1, 1, 2, 2, 2, 'f7f5ee')])
  P('p_mund', -1, 0, 3, 1, 2, 4, lambda b: [b(-1, 0, 3, 1, 2, 4, '3a1210')]); P('p_lid', -3, 3, 3, 3, 5, 4, lambda b: [b(-3, 3, 3, -1, 5, 4, 't3:e8'), b(1, 3, 3, 3, 5, 4, 't3:e8')])
  P('p_zange', -1, -26, -1, 2, -8, 2, lambda b: [b(0, -22, 0, 1, -8, 1, 'aab2bc'), b(-1, -9, 0, 2, -8, 1, 'e0463c'), b(-1, -26, 0, 0, -22, 1, '5b616a'), b(1, -26, 0, 2, -22, 1, '5b616a')])
  P('p_sack', -3, -20, -3, 3, -8, 3, lambda b: [b(-2, -20, -2, 3, -12, 3, '2f5f9c'), b(-1, -12, -1, 2, -10, 2, '3a70b0'), b(0, -10, 0, 1, -8, 1, '2f5f9c')])
  P('m_tuete', -2, 0, -2, 2, 3, 2, lambda b: [b(-2, 0, -1, 2, 1, 2, 'd9402f'), b(-1, 1, -1, 1, 2, 1, 'c0352a'), b(1, 0, -2, 2, 1, -1, 'ffd84a')]); P('m_becher', -3, 0, -1, 3, 2, 1, lambda b: [b(-2, 0, -1, 2, 2, 1, 'f4f1ea'), b(-1, 0, -1, 0, 2, 1, 'a8703f'), b(2, 0, -1, 3, 2, 1, '5b3b28')])
  P('m_papier', -2, 0, -2, 2, 2, 2, lambda b: [b(-2, 0, -1, 1, 1, 2, 'f7f5ee'), b(-1, 1, 0, 1, 2, 1, 'e4e0d4'), b(1, 0, -2, 2, 1, 0, 'efece2')]); P('m_schachtel', -3, 0, -2, 3, 2, 3, lambda b: [b(-3, 0, -2, 2, 1, 2, 'e2a34e'), b(-3, 1, -2, -2, 2, 2, 'd99a45'), b(1, 1, -2, 2, 2, 2, 'd99a45'), b(-1, 1, 0, 0, 2, 1, '6cc43a')])
  P('ball', -3, -3, -3, 3, 3, 3, lambda b: None); v = V(U, -.25, -.25, -.25, .25, .25, .25); v.fn(-.1875, -.1875, -.1875, .1875, .1875, .1875, lambda x, y, z: ('3a2418' if abs(x) < .035 or abs(y) < .035 else 'e07a2c') if x * x + y * y + z * z < .042 else None); put('ball', v, bottom=True)
  P('p_muetze_post', -5, 6, -5, 5, 11, 8, lambda b: [b(-5, 7, -5, 5, 10, 5, 'f5c31e'), b(-5, 6, -5, 5, 7, 5, '1d2026'), b(-4, 6, 5, 4, 7, 8, '1d2026')])
  P('p_schuerze', -4, -4, 2, 4, 9, 3, lambda b: [b(-4, -4, 2, 4, 5, 3, '7a4a2c'), b(-3, 5, 2, 3, 9, 3, '7a4a2c'), b(-2, 0, 3, 2, 2, 3, '5b3620')])
  # Fernes Dorf und Landschaft (grob, 1/2 Block): Kirche, Hof, Scheune
  v = V(.5, -5, 0, -5, 6, 20, 5); v.box(-1.5, 0, -3, 5, 5, 3, 'ece6d8')
  for k in range(7): v.box(-1.5, 5 + k * .5, -3.5 + k * .5, 5.5, 5.5 + k * .5, 3.5 - k * .5, 'a04a34')
  v.box(-4.5, 0, -1.5, -1.5, 11, 1.5, 'e4ddcc'); v.box(-3.5, 8, 1, -2.5, 9.5, 2, '3a3f48')
  for k in range(8): v.box(-5 + k * .25, 11 + k, -2 + k * .25, -1 - k * .25, 12 + k, 2 - k * .25, '4d5a68')
  for x in (0, 2, 4): v.box(x, 1.5, 2.5, x + 1, 3.5, 3.5, '4a6078')
  put('fern_kirche', v)
  for n, wc, dc in (('fern_hof', 'efe4cc', 'a5482f'), ('fern_haus', 'e8d2b0', '7b4236'), ('fern_scheune', '9a4a38', '5b616a')):
    v = V(.5, -4, 0, -3.5, 4, 8, 3.5); v.box(-3.5, 0, -2.5, 3.5, 3, 2.5, wc)
    for k in range(6): v.box(-4, 3 + k * .5, -3 + k * .5, 4, 3.5 + k * .5, 3 - k * .5, dc); v.box(-3.5, 3 + k * .5, -2.5 + k * .5, 3.5, 3.5 + k * .5, 2.5 - k * .5, wc)
    for x in (-2.5, 1.5): v.box(x, 1, 2, x + 1, 2, 3, wn() + GL) if n != 'fern_scheune' else None
    v.box(-.5, 0, 2, .5, 2, 3, '5a3a24'); put(n, v)
  v = V(.25, -.5, 0, -2, .5, 1.25, 2); v.box(-.25, 0, -2, .25, 1, 2, '4b8a38'); v.speck('4b8a38', .3, '5a9a42', '3f7a30'); put('hecke', v)
zubehoer()

# ---------- 5.0: Operation Steuersturz ----------
DOLLAR = ('0011100', '0101010', '1001001', '1001000', '0111110', '0001001', '1001001', '0101010', '0011100', '0001000')
def dollar(v, cx, cy, z, c, u, k=1):   # Dollarzeichen aus Pixeln, k = Pixelgröße in Würfeln
  for j, row in enumerate(DOLLAR):
    for i, b in enumerate(row):
      if b == '1':
        for p in range(k):
          for q in range(k): v.px(round(cx / u) + (i - 3) * k + p, round(cy / u) + (4 - j) * k + q, round(z / u), c)
def steuersturz():
  U = 1 / 16; GR, GR2, GO = '1f5a3c', '184630', 'ffd25a'
  # Fahrzeuge
  v, b, belt, l = auto('car_x', 72, 'sport', 19, 15, '17191f'); b(-15, belt - 1, -l + 4, -14, belt, l - 4, '3a3f4a'); b(14, belt - 1, -l + 4, 15, belt, l - 4, '3a3f4a')
  b(-2, belt, l - 17, 2, belt + 1, l - 1, '2a2d36'); b(-13, belt + 3, -l, 13, belt + 4, -l + 5, '101217'); b(-11, belt, -l + 1, -9, belt + 3, -l + 3, '101217'); b(9, belt, -l + 1, 11, belt + 3, -l + 3, '101217'); b(-8, 4, l, 8, 6, l + 1, 'c9ced4'); put('car_x', v)
  v, b, belt, l = auto('car_fin', 78, 'limo', 24, 15, GR)
  for sx in (-15, 14):   # goldener Streifen und Dollarzeichen auf den Türen
    b(sx, belt - 2, -l + 3, sx + 1, belt - 1, l - 4, GO)
    for j, row in enumerate(DOLLAR):
      for i, q in enumerate(row):
        if q == '1' and 4 <= belt - 3 - j: v.px(sx, belt - 3 - j, 4 + (i if sx > 0 else 6 - i) - 3, 'fff0b0')
  b(-7, 24, 0, 7, 25, 5, '20242a'); b(-7, 25, 0, -1, 27, 5, 'l:ffb52e'); b(1, 25, 0, 7, 27, 5, 'l:ffb52e'); b(-3, 24, -10, 3, 27, -5, 'c9ced4'); b(-4, 24, -5, 4, 28, -4, 'e8ecef'); put('car_fin', v)
  v, b, belt, l = auto('car_swat', 92, 'van', 36, 17, '262b35')
  for sx in (-17, 16):
    for z in range(-l + 3, l - 10): b(sx, belt - 6, z, sx + 1, belt - 3, z + 1, 'ff8a1e' if (z // 4) % 2 else '20242a')
    z = -l + 5 if sx < 0 else -l + 5 + 35
    for ch in 'BAUAMT':
      for j, row in enumerate(FONT[ch].split()):
        for i, q in enumerate(row):
          if q == '1': b(sx, belt + 13 - j, z + (i if sx < 0 else -i), sx + 1, belt + 14 - j, z + (i if sx < 0 else -i) + 1, 'ffffff')
      z += 6 if sx < 0 else -6
  b(-10, 39, l - 28, 10, 40, l - 22, '20242a'); b(-10, 40, l - 28, -2, 43, l - 22, 'l:ffb52e'); b(2, 40, l - 28, 10, 43, l - 22, 'l:ffb52e'); b(-15, 4, l, 15, 10, l + 2, '8d949c'); [b(x, 10, l, x + 1, 14, l + 1, '8d949c') for x in (-12, -4, 3, 11)]; put('car_swat', v)
  def P(name, x0, y0, z0, x1, y1, z1, f):
    v = V(U, (x0 - 1) * U, (y0 - 1) * U, (z0 - 1) * U, (x1 + 1) * U, (y1 + 1) * U, (z1 + 1) * U); f(lambda a, b, c, d, e, g, col: v.box(a * U, b * U, c * U, d * U, e * U, g * U, col)); put(name, v, bottom=True)
  # Ausrüstung
  P('p_helm_swat', -6, 0, -6, 6, 13, 7, lambda b: [b(-5, 6, -5, 5, 12, 5, '2a2f39'), b(-5, 1, -5, 5, 6, -2, '2a2f39'), b(-6, 2, -4, -5, 8, 3, '20242c'), b(5, 2, -4, 6, 8, 3, '20242c'), b(-5, 9, -5, 5, 10, 5, 'ff8a1e'), b(-4, 12, -4, 4, 13, 3, '353b47'), b(-5, 2, 5, 5, 7, 6, '4f7f9c'), b(-4, 5, 5, 0, 6, 6, 'a9d3ea'), b(-5, 7, 5, 5, 8, 6, '20242c')])
  P('p_swat', -6, 0, -4, 6, 12, 5, lambda b: [b(-5, 0, -3, 5, 11, 3, '2a2f39'), b(-6, 9, -2, -5, 12, 2, '353b47'), b(5, 9, -2, 6, 12, 2, '353b47'), b(-4, 1, 3, -1, 4, 4, '20242c'), b(1, 1, 3, 4, 4, 4, '20242c'), b(-4, 7, 3, 4, 9, 4, 'f4f7f2'), b(-3, 7, 3, -2, 8, 4, '2a2f39'), b(0, 7, 3, 1, 8, 4, '2a2f39'), b(2, 7, 3, 3, 8, 4, '2a2f39'), b(-5, 5, -4, 5, 9, -3, 'ff8a1e'), b(-4, 6, -4, 4, 8, -3, 'f4f7f2'), b(-5, -1, -3, 5, 1, 3, '101319')])
  P('p_schild', -7, -10, 0, 7, 12, 2, lambda b: [b(-6, -9, 0, 6, 11, 1, '39414f'), b(-6, -9, 1, 6, -8, 2, 'ff8a1e'), b(-6, 10, 1, 6, 11, 2, 'ff8a1e'), b(-4, 4, 0, 4, 8, 1, '7fb0c8'), b(-4, -4, 1, 4, 1, 2, 'f4f7f2'), b(-3, -3, 1, 3, 0, 2, 'd8443a'), b(-2, -2, 1, 2, -1, 2, 'f4f7f2')])
  P('p_megafon', -4, -22, -4, 5, -8, 4, lambda b: [b(-1, -12, -1, 2, -8, 1, '30343c'), b(-1, -15, -1, 2, -12, 2, 'f4f1ea'), b(-2, -18, -2, 3, -15, 3, 'f4f1ea'), b(-3, -20, -3, 4, -18, 4, 'e8e2d2'), b(-4, -21, -4, 5, -20, 5, 'd8443a'), b(-2, -21, -2, 3, -20, 3, '30343c')])
  P('p_lampe', -1, -17, -1, 2, -8, 2, lambda b: [b(-1, -14, -1, 1, -8, 1, '2a2d34'), b(-2, -16, -2, 2, -14, 2, '3a3f48'), b(-1, -17, -1, 1, -16, 1, 'l:fff3c4')])
  P('p_fernglas', -4, 2, 4, 4, 6, 10, lambda b: [b(-4, 2, 4, -1, 6, 8, '20242a'), b(1, 2, 4, 4, 6, 8, '20242a'), b(-4, 1, 8, 0, 6, 10, '30343c'), b(0, 1, 8, 4, 6, 10, '2a2e36'), b(-3, 2, 10, -1, 5, 11, '6fb6dc'), b(1, 2, 10, 3, 5, 11, '6fb6dc'), b(-1, 3, 5, 1, 5, 7, 'c79a3e')])
  P('p_sonne', -5, 3, -1, 5, 6, 5, lambda b: [b(-4, 3, 4, -1, 5, 5, '101217'), b(1, 3, 4, 4, 5, 5, '101217'), b(-4, 5, 4, 4, 6, 5, '101217'), b(-5, 5, -1, -4, 6, 4, '101217'), b(4, 5, -1, 5, 6, 4, '101217')])
  P('p_anzug_fin', -5, 0, -2, 5, 11, 3, lambda b: [b(-5, 0, -2, 5, 11, 2, '3c4a44'), b(-2, 5, 1, 2, 11, 2, 'f4f4f2'), b(-1, 4, 2, 1, 10, 3, GO), b(-3, 6, 2, -2, 11, 3, '2c3833'), b(2, 6, 2, 3, 11, 3, '2c3833'), b(3, 7, 2, 5, 9, 3, GR), b(3, 8, 2, 4, 9, 3, GO), b(-5, 0, -2, 5, 1, 2, '20262a')])
  P('p_muetze_fin', -6, 5, -6, 6, 12, 8, lambda b: [b(-5, 6, -5, 5, 9, 5, GR2), b(-6, 9, -6, 6, 11, 6, GR), b(-5, 11, -5, 5, 12, 4, GR), b(-5, 6, 5, 5, 7, 8, '14161b'), b(-5, 7, -5, 5, 8, 6, GO), b(-1, 8, 6, 1, 11, 7, 'fff0b0'), b(-5, 4, -5, 5, 6, -4, 't4')])
  P('p_muetze_pol', -6, 5, -6, 6, 12, 8, lambda b: [b(-5, 6, -5, 5, 9, 5, '1c3156'), b(-6, 9, -6, 6, 11, 6, '24406e'), b(-5, 11, -5, 5, 12, 4, '24406e'), b(-5, 6, 5, 5, 7, 8, '14161b'), b(-1, 8, 6, 1, 10, 7, 'e8ecef'), b(-5, 4, -5, 5, 6, -4, 't4')])
  P('p_polizei', -6, 0, -3, 6, 12, 4, lambda b: [b(-5, 0, -3, 5, 10, 3, '24406e'), b(-4, 6, 3, 4, 8, 4, 'e8ecef'), b(-5, 5, -4, 5, 8, -3, 'e8ecef'), b(-5, -1, -3, 5, 1, 3, '14161b'), b(3, -2, 1, 5, 1, 4, '14161b')])
  # Propaganda und Absperrungen
  def fahne(name, w, h):
    v = V(U, -w / 2 - .25, -h - .25, 0, w / 2 + .25, .375, .5); v.box(-w / 2 - .125, 0, .125, w / 2 + .125, .125, .25, '8d949c')
    for sx in (-1, 1): v.box(sx * (w / 2) - .0625, 0, 0, sx * (w / 2) + .0625, .125, .25, '5b616a')
    v.box(-w / 2, -h, .125, w / 2, 0, .1875, GR); v.box(-w / 2, -h, .125, -w / 2 + .125, 0, .25, GO); v.box(w / 2 - .125, -h, .125, w / 2, 0, .25, GO); v.box(-w / 2, -h, .125, w / 2, -h + .125, .25, GO)
    for k in range(int(w / .25)): v.box(-w / 2 + k * .25, -h, .125, -w / 2 + k * .25 + .125, -h + .1875, .25, None)
    dollar(v, 0, -h * .42, .1875, 'l:ffd25a', U, 3 if h > 4 else 2); put(name, v, bottom=True)
  fahne('fahne_gross', 1.75, 5.0); fahne('fahne_klein', 1.25, 2.75)
  for n, rows in (('plakat_a', ('STEUERN', 'SIND', 'LIEBE')), ('plakat_b', ('WIR', 'WISSEN', 'ALLES')), ('plakat_c', ('ZAHL', 'DICH', 'FREI')), ('plakat_d', ('PFENNIG', 'HILFT', 'DIR'))):
    v = V(U, -1.75, 0, -.375, 1.75, 3.5, .375); [v.box(x, 0, -.125, x + .125, 3.25, 0, '5b616a') for x in (-1.25, 1.125)]; v.box(-1.5, 1, -.0625, 1.5, 3.25, .0625, '2b2f36'); v.box(-1.375, 1.125, .0625, 1.375, 3.125, .125, GR if n != 'plakat_b' else 'b3261e')
    parts = [text(t, 0, 2.6 - i * .55, .125, 'l:fff0b0', u=U) for i, t in enumerate(rows)]; v.box(-1, 1.25, .125, 1, 1.3125, .1875, GO); put(n, v, *parts, bottom=True)
  AUGE = ('00111111100', '01000000010', '10001110001', '10011011001', '10001110001', '01000000010', '00111111100')
  for n in ('mast_a', 'mast_b'):   # Doppelschild am Laternenmast
    v = V(U, -.75, 2.25, -.375, .75, 4.25, .375); bg = GR if n == 'mast_a' else 'b3261e'
    for y in (2.5, 3.875): v.box(-.1875, y, -.1875, .1875, y + .0625, .1875, '5b616a')
    for sg in (-1, 1):
      z0, z1 = sorted((sg * .1875, sg * .25)); v.box(-.5625, 2.4375, z0, .5625, 4, z1, GO); v.box(-.5, 2.5, *sorted((sg * .1875, sg * .3125))[:1], .5, 3.9375, max(sg * .1875, sg * .3125), bg); z = sg * .3125 if sg > 0 else -.375
      if n == 'mast_a': dollar(v, 0, 3.22, z, 'l:ffe9a0', U, 1)
      else:
        for j, row in enumerate(AUGE):
          for i, q in enumerate(row):
            if q == '1': v.px(i - 5, round(3.5 / U) - j, round(z / U), 'l:fff0d8')
        for i in range(-5, 6): v.px(i, round(2.75 / U), round(z / U), 'fff0d8')
    put(n, v, bottom=True)
  v = V(U, -1.75, 0, -.5, 1.75, 1.5, .5)
  for x in (-1.25, 1.125): v.box(x, 0, -.375, x + .125, .125, .375, '30343c'); v.box(x, .125, -.0625, x + .125, 1, .0625, '5b616a')
  for k in range(12): v.box(-1.5 + k * .25, .75, .0625, -1.25 + k * .25, 1, .125, 'd8443a' if k % 2 else 'f7f7f2')
  for x in (-1.5, 1.375): v.box(x, 1, 0, x + .125, 1.1875, .125, 'l:ffb52e')
  put('sperre', v, bottom=True)
  v = V(U, -.625, 0, -.625, .625, .125, .625); v.fn(-.5, 0, -.5, .5, .0625, .5, lambda x, y, z: None if math.hypot(x, z) > .44 else '3a3e46' if math.hypot(x, z) > .36 or (round(x * 16) + round(z * 16)) % 4 < 1 else '5b616a'); put('deckel', v)
  v = V(U, -.6, 0, -.6, .6, .0625, .6); v.fn(-.4375, 0, -.4375, .4375, .0625, .4375, lambda x, y, z: None if math.hypot(x, z) > .36 else '33363c' if math.hypot(x, z) > .29 or abs(x) < .07 or abs(z) < .07 or (abs(x) > .2 and abs(z) > .2 and False) else '6a6f77'); put('kanal', v)
  v = V(.125, -1, 0, -1, 1, 3.5, 1); v.box(-.75, 0, -.75, .75, 2.5, .75, GR); v.box(-.5, .125, -.5, .5, 2.375, .5, '2a2f36'); v.box(-.5, 1, .5, .5, 2, .75, None); v.box(.5, 1, -.375, .75, 2, .375, None); v.box(-.75, 1, -.375, -.5, 2, .375, None)
  v.box(-.875, 2.5, -.875, .875, 2.625, .875, GO); v.box(-.75, 2.625, -.75, .75, 2.75, .75, GR2); v.box(-.625, .875, .5, .625, 1, .875, '7a5638'); v.box(-.125, 2.75, -.125, .125, 3, .125, 'l:ffb52e'); put('wachhaus', v)
  v = V(.125, -.75, 0, -.75, .75, 6, .75); v.box(-.25, 0, -.25, .25, .25, .25, '5b616a'); v.box(-.125, .25, -.125, .125, 5.25, .125, '5b616a')
  for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
    for k in range(3): r_ = .125 + (k // 2) * .125; q = .125 + k * .125; x0, x1 = sorted((dx * q, dx * (q + .125))) if dx else (-r_, r_); z0, z1 = sorted((dz * q, dz * (q + .125))) if dz else (-r_, r_); v.box(x0, 4.75 - r_, z0, x1, 4.75 + r_, z1, 'e8e2d2' if k < 2 else 'd8443a')
  v.box(-.125, 5.25, -.125, .125, 5.5, .125, 'l:ff4a3a'); put('funkmast', v, bottom=True)
  v = V(U, -.75, 0, -.75, .75, 2.5, .75); [v.box(sx * .4375 - .0625, 0, sz * .4375 - .0625, sx * .4375 + .0625, 1.5, sz * .4375 + .0625, '5b616a') for sx in (-1, 1) for sz in (-1, 1)]; v.box(-.5, 1.4375, -.5, .5, 1.5625, .5, '3a3f48'); v.box(-.4375, 1.5625, -.375, .4375, 2.25, .375, '2a2e36'); v.box(-.375, 1.625, .375, .375, 2.1875, .4375, 'l:fff6d0'); put('scheinwerfer', v, bottom=True)
steuersturz()

# ---------- 5.1: Finanzamt-Basis, Läden, Essen, Bäume, Laub, Rasenmäher, Dörfer, Tunnel ----------
FONT.setdefault('Ö', '10001 01110 10001 10001 01110')
def PX(name, x0, y0, z0, x1, y1, z1, f, U=1 / 16, **kw):
  v = V(U, (x0 - 1) * U, (y0 - 1) * U, (z0 - 1) * U, (x1 + 1) * U, (y1 + 1) * U, (z1 + 1) * U); f(lambda a, b, c, d, e, g, col: v.box(a * U, b * U, c * U, d * U, e * U, g * U, col), v); put(name, v, bottom=True, **kw)
FG, FG2, FG3, FGO, FW, FK = '1f5a3c', '2f7a54', '153f2a', 'ffd25a', 'eef2ee', '23282c'
def dollar_b(b, x, y, z, c, dz=1, flip=False):
  for j, row in enumerate(DOLLAR):
    for i, q in enumerate(row):
      if q == '1': xx = x + (6 - i if flip else i); b(xx, y - j, z, xx + 1, y - j + 1, z + dz, c)
def ausruestung():
  # Einsatzweste, Helm, Beine und Arme der Finanz-Einsatzkräfte
  def weste(b, v):
    b(-5, 0, -3, 5, 11, 3, FG3); b(-5, 1, -2, 5, 10, 3, FG); b(-4, 5, 3, 4, 10, 4, FG2); b(-4, 5, 3, 4, 6, 4, FG3); b(-1, 5, 3, 1, 10, 4, FG3); b(-4, 1, 3, -1, 4, 4, FK); b(1, 1, 3, 4, 4, 4, FK); b(-4, 3, 3, -1, 4, 5, '39414a'); b(1, 3, 3, 4, 4, 5, '39414a')
    b(2, 7, 4, 4, 9, 5, FGO); b(-4, 7, 4, -2, 8, 5, FW); b(-5, -1, -3, 5, 1, 3, FK); b(-1, -1, 3, 1, 1, 4, FGO); b(-5, 10, -2, -2, 12, 2, FG2); b(2, 10, -2, 5, 12, 2, FG2)
    for sx in (-1, 1): x0, x1 = sorted((sx * 5, sx * 8)); b(x0, 9, -3, x1, 12, 3, FG2); b(x0, 9, -3, x1, 10, 3, FGO)
    b(-4, 2, -5, 4, 10, -3, FG2); b(-4, 2, -6, 4, 3, -3, FK); dollar_b(b, -3, 10, -6, FGO, flip=True)
  PX('p_einsatz', -8, -1, -7, 8, 12, 5, weste)
  def helm(b, v):
    b(-5, 4, -5, 5, 11, 5, FG); b(-4, 11, -4, 4, 13, 4, FG2); b(-5, 0, -5, 5, 5, -3, FG3); b(-6, 1, -3, -5, 8, 3, FK); b(5, 1, -3, 6, 8, 3, FK); b(-1, 6, -6, 1, 13, 6, FGO); b(-1, 12, -5, 1, 14, 4, FGO); b(-6, 8, -6, 6, 9, 6, FG3)
    b(-5, 3, 5, 5, 7, 6, '1d4a48'); b(-4, 4, 6, 4, 6, 7, 'e:7ff0d8'); b(-3, 5, 6, 0, 6, 7, 'e:e8fff8'); b(5, 8, -4, 6, 16, -3, FK); b(5, 16, -4, 6, 17, -3, 'l:ff5a4a'); b(-6, 3, 1, -5, 4, 6, FK)
  PX('p_helm_fin', -6, 0, -6, 6, 17, 7, helm)
  def bein(b, v): b(-2, -9, -2, 2, 0, 2, 't2'); b(-2, -14, -2, 2, -9, 2, '1a1d20'); b(-2, -14, 2, 2, -11, 4, '1a1d20'); b(-2, -14, -2, 2, -13, 4, '0f1113'); b(-2, -8, 2, 2, -5, 3, '39414a'); b(-2, -10, -2, 2, -9, 3, '39414a'); b(-2, -4, -2, 2, -3, 2, 't2:c8')
  PX('p_leg_trupp', -2, -14, -2, 2, 0, 4, bein)
  def arm(b, v): b(-1, -6, -2, 2, 1, 1, 't1'); b(-1, -9, -2, 2, -6, 1, '1a1d20'); b(-1, -7, -2, 2, -6, 1, '39414a'); b(-1, -3, -2, 2, -2, 1, FGO); b(-1, -5, 1, 2, -3, 2, '39414a')
  PX('p_arm_trupp', -1, -9, -2, 2, 1, 2, arm)
  # Stempel-Blaster: verschießt Zahlungserinnerungen. Lauf zeigt nach +z, Nullpunkt am Griff
  def blaster(b, v):
    b(-1, -2, -12, 1, 3, -9, FK); b(-1, 0, -9, 1, 2, -4, '39414a'); b(-2, -1, -4, 2, 4, 8, FW); b(-2, 1, -3, 2, 2, 8, FG2); b(-1, 4, -4, 1, 5, 9, '39414a'); b(-2, 2, 1, 2, 3, 6, 'e:7ff0d8'); b(-1, -6, -2, 1, -1, 1, FK); b(-1, -2, 1, 1, -1, 4, FK); b(-1, -6, 4, 1, -1, 7, FG); b(-1, -5, 5, 1, -4, 6, FGO)
    b(-1, 0, 8, 1, 3, 15, '39414a'); b(-2, 0, 9, 2, 1, 14, FW); b(-1, 1, 15, 1, 2, 18, '8d949c'); b(-2, -1, 18, 2, 4, 20, FGO); b(-2, -1, 20, 2, 4, 21, 'c2382c'); b(-1, 5, -1, 1, 6, 0, '39414a'); b(-1, 5, 5, 1, 6, 6, '39414a'); b(-2, 6, -2, 2, 9, 7, FK); b(-1, 7, 7, 1, 8, 8, 'e:ffd25a'); b(-1, 7, -3, 1, 8, -2, 'e:7ff0d8')
  PX('w_stempel', -2, -6, -12, 2, 9, 21, blaster, U=1 / 22)
  def werfer(b, v):
    for z in range(-14, 20):
      for x in range(-4, 4):
        for y in range(0, 8):
          q = math.hypot(x + .5, y - 3.5)
          if q < 4.1 and (q > 2.7 or z < 12): b(x, y, z, x + 1, y + 1, z + 1, FGO if z in (-14, 11, 19) else FK if z in (-13, 10) else FG if (z // 6) % 2 else FG2)
    b(-2, 2, 12, 2, 6, 14, '39414a'); b(-1, 3, 14, 1, 5, 15, 'e:7ff0d8'); b(-1, -5, 0, 1, 0, 3, FK); b(-1, -4, 9, 1, 0, 11, FK); b(-3, -1, -9, 3, 0, -3, '39414a'); b(4, 4, 0, 6, 8, 6, FK); b(4, 5, 6, 6, 7, 7, 'e:ffd25a'); b(4, 5, -1, 6, 7, 0, 'e:7ff0d8'); b(-4, 3, -2, -3, 4, 8, 'e:7ff0d8')
  PX('w_werfer', -4, -5, -14, 6, 8, 20, werfer, U=1 / 20)
  PX('w_brief', -2, -1, -3, 2, 1, 3, lambda b, v: [b(-2, 0, -3, 2, 1, 3, 'e:fffbe8'), b(-1, 1, -1, 1, 2, 1, 'e:ff5a4a')], U=1 / 20)
ausruestung()
def basis():
  U = .125
  # Mauersegment (4 Blöcke), Beton mit grünem Band und Drahtkrone
  v = V(U, -2.25, 0, -.375, 2.25, 3.5, .375); v.box(-2, 0, -.25, 2, .375, .25, '7e848a'); v.box(-2, .375, -.125, 2, 2.5, .125, 'b9bec2'); v.box(-2, 1.75, -.25, 2, 2, .25, FG); v.box(-2, 2, -.25, 2, 2.0625 + .0625, .25, FGO); v.box(-2, 2.5, -.25, 2, 2.625, .25, '8d949c')
  for x in (-2, 0): v.box(x, .375, -.25, x + .25, 2.5, .25, 'a4aaaf')
  for x in (-1.875, 0): v.box(x, 2.625, 0, x + .125, 3.25, .125, '5b616a')
  d = V(1 / 16, -2.25, 2.5, -.375, 2.25, 3.75, .375); draht(d, -2, 2, 3.0, .22, .5); d.box(-2, 2.9375, 0, 2, 3, .0625, '7e868e')
  put('fb_mauer', v, d, bottom=False)
  # Wachturm: vier Beine mit Kreuzstreben, Leiter, Kanzel mit Rundumfenster und Dach
  v = V(U, -2.5, 0, -2.5, 2.5, 11, 2.5)
  for sx in (-1, 1):
    for sz in (-1, 1): v.box(sx * 1.5 - .125, 0, sz * 1.5 - .125, sx * 1.5 + .125, 6, sz * 1.5 + .125, '5b616a'); v.box(sx * 1.5 - .375, 0, sz * 1.5 - .375, sx * 1.5 + .375, .25, sz * 1.5 + .375, '8d949c')
  for k in range(24):
    for y0 in (0, 3):
      a = -1.5 + k * .125; y = y0 + k * .125
      for sg in (-1, 1): v.box(a, y, sg * 1.5 - .0625, a + .125, y + .125, sg * 1.5 + .0625, '737a82'); v.box(-a - .125, y, sg * 1.5 - .0625, -a, y + .125, sg * 1.5 + .0625, '737a82'); v.box(sg * 1.5 - .0625, y, a, sg * 1.5 + .0625, y + .125, a + .125, '737a82')
  for y in range(1, 24): v.box(-.375, y * .25, 1.75, .375, y * .25 + .125, 1.875, 'c9ced4')
  for x in (-.5, .375): v.box(x, 0, 1.75, x + .125, 7, 1.875, 'c9ced4')
  v.box(-2, 6, -2, 2, 6.25, 2, '3a4149'); v.box(-2, 6.25, -2, 2, 7.25, 2, FG); v.box(-1.875, 6.25, -1.875, 1.875, 9, 1.875, None); v.box(-2, 7.125, -2, 2, 7.25, 2, FGO); v.box(-1.875, 7.125, -1.875, 1.875, 7.25, 1.875, None)
  for sx in (-1, 1):
    for sz in (-1, 1): x0, z0 = (-2 if sx < 0 else 1.75), (-2 if sz < 0 else 1.75); v.box(x0, 6.25, z0, x0 + .25, 9, z0 + .25, FG3)
  v.box(-.5, 6.25, 1.875, .5, 7.25, 2, None); v.box(-2.25, 9, -2.25, 2.25, 9.25, 2.25, FG3); v.box(-1.75, 9.25, -1.75, 1.75, 9.5, 1.75, FG); v.box(-1.125, 9.5, -1.125, 1.125, 9.75, 1.125, FG2); v.box(-.125, 9.75, -.125, .125, 10.75, .125, '8d949c'); v.box(-.125, 10.75, -.125, .125, 11, .125, 'l:ff4a3a'); v.box(-.25, 8.875, -.25, .25, 9, .25, 'l:fff1c4')
  put('fb_turm', v, bottom=True)
  # Tor: zwei Pfeiler, Balken mit Schrift
  v = V(U, -6.5, 0, -1, 6.5, 8, 1)
  for sx in (-1, 1): x0 = -6 if sx < 0 else 4.75; v.box(x0, 0, -.625, x0 + 1.25, 5, .625, 'b9bec2'); v.box(x0 - .125, 0, -.75, x0 + 1.375, .5, .75, '7e848a'); v.box(x0, 1.75, -.75, x0 + 1.25, 2.25, .75, FG); v.box(x0, 5, -.75, x0 + 1.25, 5.25, .75, FGO); v.box(x0 + .375, 3, .625, x0 + .875, 3.75, .75, 'l:fff1c4')
  v.box(-6, 5.25, -.5, 6, 6.75, .5, FG); v.box(-6.125, 5.125, -.625, 6.125, 5.25, .625, FGO); v.box(-6.125, 6.75, -.625, 6.125, 6.875, .625, FGO); v.box(-1, 6.875, -.25, 1, 7.75, .25, FG3)
  t = [text('FINANZAMT BASIS', 0, 5.75, .5, 'e:fff4d0', u=.125)]; put('fb_tor', v, *t, bottom=True)
  v = V(U, -.5, 0, -.375, 4.75, 1.75, .375); v.box(-.25, 0, -.25, .25, 1.25, .25, '39414a')
  put('fb_schranke_f', v, bottom=True); v = V(U, -.75, -.25, -.25, 8.5, .25, .25); [v.box(-.5 + k * .5, -.125, -.0625, k * .5, .0625, .0625, 'd8443a' if k % 2 else 'f7f7f2') for k in range(17)]; v.box(-.625, -.1875, -.125, -.25, .125, .125, '39414a'); v.box(7.75, -.1875, -.125, 8, .125, .125, 'l:ff4a3a'); put('fb_schranke', v, bottom=True)
  # Hauptgebäude
  v = V(.25, -9, 0, -9, 9, 12, 2); v.box(-8, 0, -8, 8, 6.5, 0, 'a:c9cfc6'); v.box(-8, 0, -8, 8, .75, 0, '7e848a'); v.box(-8.25, 6.25, -8.25, 8.25, 6.75, .25, FG); v.box(-7.75, 6.5, -7.75, 7.75, 7, -.25, None); v.box(-8.25, 6.75, -8.25, 8.25, 7, .25, FGO); v.box(-7.75, 6.5, -7.75, 7.75, 7, -.25, None); v.box(-7.75, 6.25, -7.75, 7.75, 6.5, -.25, '8d9296')
  v.box(-3, 0, 0, 3, 8.5, .5, FG); v.box(-3, 8.5, 0, 3, 8.75, .75, FGO); v.box(-3, 0, 0, -2.5, 8.5, .75, FG3); v.box(2.5, 0, 0, 3, 8.5, .75, FG3); v.box(-1.25, 0, 0, 1.25, 2.75, .5, None); v.box(-1.25, 0, -.25, 1.25, 2.75, 0, '2a3f52'); v.box(-.125, 0, -.25, .125, 2.75, .25, 'c9ced4'); v.box(-2, 2.75, 0, 2, 3, 1.5, '39414a'); [v.box(x, 0, 1.25, x + .25, 2.75, 1.5, '8d949c') for x in (-2, 1.75)]
  for y in (1.25, 4):
    for x in (-6.75, -4.75, 4.75, 6.75): win(v, x, y, 1.25, 1.5, frame='39414a', sill='8d949c')
    for sd in 'lr':
      for z in (-6, -4, -2): win(v, z, y, 1.25, 1.5, sd, -8 if sd == 'l' else 8, frame='39414a')
  for y in (1.25, 4): [win(v, x, y, 1.25, 1.5, 'b', -8, frame='39414a') for x in (-5.75, -2.75, 0, 2.75, 5.75)]
  v.box(-8.25, 3.25, -8.25, 8.25, 3.5, -8, FG2); ac(v, -5, -5, 6.5); ac(v, 5, -3, 6.5); v.box(3, 6.5, -6.5, 6, 8.5, -4.5, 'b9bec2'); d = V(.125, -2, 3, .25, 2, 8.5, 1); dollar(d, 0, 5.75, .5, 'e:ffd25a', .125, 4)
  put('fb_haupt', v, d, text('ZENTRALE', -5.5, 5.75, 0, 'e:fff4d0', FG3, u=.0625), bottom=False)
  v = V(U, -2.25, 0, -1, 2.25, 2.5, 1.25); v.box(-.125, 0, -.125, .125, 1, .125, '5b616a')
  for x in range(-16, 16):
    for y in range(-7, 8):
      z = round((x * x / 60 + y * y / 26)); v.px(x, 12 + y, z - 2, 'eef2ee' if (x + y) % 5 else 'c9ced4') if (x / 16) ** 2 + (y / 8) ** 2 < 1 else None
  v.box(-.0625, 1.4375, 0, .0625, 1.5625, 1, '5b616a'); v.box(-.125, 1.375, 1, .125, 1.625, 1.125, 'l:ff4a3a'); put('fb_radar', v, bottom=True)
  # Fahrzeughalle: Rundbogen, vorn offen
  v = V(.25, -7, 0, -12, 7, 7.5, .75)
  def halle(x, y, z):
    q = math.hypot(x / 6.5, y / 6.6)
    if q > 1: return None
    if z < -11.5: return 'b4bab2'
    if q > .93: return FG if int(z * 4) % 12 in (0, 1) or z > -.5 else 'aab2a6'
    if z > -.25 and q > .8: return FGO if q > .87 else FG3
  v.fn(-6.75, 0, -11.75, 6.75, 7, .25, halle); lp = V(U, -4, 4, -11, 4, 6.5, 0); [lp.box(x - .75, 5, z, x + .75, 5.125, z + .25, 'e:fdfbe8') for x in (-2.5, 2.5) for z in (-3, -7.5)]; v.box(-5.5, 0, -11.25, -4, 1.25, -9, '8a5a36'); v.box(4, 0, -11, 5.25, 2, -9.5, 'c2382c')
  put('fb_halle', v, lp, text('FUHRPARK', 0, 5.25, -.5 + .75, 'e:fff4d0', FG3, u=.0625 * 1.5), bottom=True)
  # Zelt, Sandsäcke, Kisten, Ziel, Flutlicht, Kletterwand, Reifen
  v = V(U, -2.5, 0, -2.25, 2.5, 3.5, 2.25)
  def zelt(x, y, z):
    h = 2.75 - abs(x) * 1.05
    if y < h and (y > h - .3 or abs(z) > 1.85) and abs(x) < 2.25 and abs(z) < 2: return None if z > 0 and abs(x) < .5 + (1.8 - y) * .15 and y < 1.9 and abs(z) > 1.8 else (FG2 if int((z + 4) * 2) % 4 else FG)
  v.fn(-2.375, 0, -2, 2.375, 3, 2, zelt); v.box(-.0625, 2.625, -2.125, .0625, 2.75, 2.125, '8a5a36'); v.box(-1.5, 0, -1.5, -.5, .5, 1, 'b89a6a'); v.box(.5, 0, -1.5, 1.5, .5, 1, 'b89a6a'); v.box(-1.5, .5, -1.5, -.5, .625, -1, FW); v.box(.5, .5, -1.5, 1.5, .625, -1, FW); put('fb_zelt', v, bottom=True)
  v = V(U, -1.75, 0, -.5, 1.75, 1.25, .5)
  for j in range(4):
    for i in range(5 + j % 2): x = -1.5 + i * .625 - (j % 2) * .3125; v.box(max(-1.625, x), j * .25, -.375, min(1.625, x + .5625), j * .25 + .1875 + .0625, .375, ('c9b58a', 'bca67a', 'd3c199')[(i + j) % 3]); v.box(max(-1.625, x), j * .25, -.25, min(1.625, x + .5625), j * .25 + .125, .375, 'ad986c')
  put('fb_sack', v, bottom=False)
  v = V(U, -1.5, 0, -1, 1.5, 2.25, 1)
  for x, y, w, c in ((-1.25, 0, 1.125, FG), (0, 0, 1.125, FG2), (-.625, .875, 1.125, FG)): v.box(x, y, -.5, x + w, y + .75, .5, c); v.box(x, y + .375, -.5, x + w, y + .5, .5, FGO); v.box(x + .375, y + .125, .5, x + .75, y + .375, .625, FW)
  for i in range(4): v.box(-.25 + (i % 2) * .125, 1.625 + i * .0625, -.25, .25 + (i % 2) * .125, 1.6875 + i * .0625 + .0625, .25, FW if i % 2 else 'e4e0d4')
  put('fb_kisten', v, bottom=False)
  v = V(1 / 16, -1, 0, -.375, 1, 2.75, .375); [v.box(x, 0, -.125, x + .125, 2.25, 0, '8a5a36') for x in (-.75, .625)]; v.box(-.875, .625, 0, .875, 2.375, .0625, 'f4f1ea')
  v.fn(-.875, .625, .0625, .875, 2.375, .125, lambda x, y, z: (lambda q: 'c2382c' if q < .14 else FW if q < .3 else 'c2382c' if q < .46 else FW if q < .62 else 'c2382c' if q < .76 else None)(math.hypot(x, y - 1.5))); v.box(-.625, 2.375, 0, .625, 2.5625, .0625, FG); put('fb_ziel', v, text('ZAHL', 0, 2.42, .0625, 'fff4d0', u=1 / 32), bottom=True)
  v = V(U, -.75, 0, -.75, .75, 7, .75); v.box(-.375, 0, -.375, .375, .25, .375, '8d949c'); v.box(-.125, .25, -.125, .125, 6, .125, '8d949c'); v.box(-.625, 6, -.125, .625, 6.625, .25, '39414a'); [v.box(x, 6.125, .25, x + .375, 6.5, .375, 'l:fff6d8') for x in (-.5, .125)]; put('fb_licht', v, bottom=True)
  v = V(U, -2, 0, -.5, 2, 3, .5); v.box(-1.75, 0, -.125, 1.75, 2.5, .125, 'a8703f'); [v.box(-1.75, y, .125, 1.75, y + .0625 + .0625, .1875 + .0625, '7a5232') for y in (.5, 1, 1.5, 2)]; [v.box(x, 0, -.375, x + .25, 2.625, .375, '7a5232') for x in (-1.875, 1.625)]; [v.box(-1.25 + i * .75, .75 + (i % 2) * .75, .125, -1 + i * .75, 1 + (i % 2) * .75, .25, ('c2382c', 'ffd25a', '3f7fd0', '4f9a30')[i]) for i in range(4)]; put('fb_wand', v, bottom=False)
  v = V(U, -.75, 0, -.75, .75, .375, .75); v.fn(-.625, 0, -.625, .625, .25, .625, lambda x, y, z: '1f2226' if .3 < math.hypot(x, z) < .62 else None); put('fb_reifen', v, bottom=False)
  # Geldspeicher: Glaswürfel voller Münzen
  v = V(.25, -4, 0, -4, 4, 7, 4); v.box(-3.5, 0, -3.5, 3.5, .5, 3.5, '7e848a'); rs = np.random.RandomState(5); hh = rs.rand(28, 28)
  v.fn(-3, .5, -3, 3, 5, 3, lambda x, y, z: ('ffd24a', 'ffe27a', 'e8b030')[int(hh[int(x * 4 + 12), int(z * 4 + 12)] * 3)] if y < 4.2 - math.hypot(x, z) * .62 + hh[int(x * 4 + 12), int(z * 4 + 12)] * .5 else None)
  for sx in (-3.5, 3.25):
    for sz in (-3.5, 3.25): v.box(sx, .5, sz, sx + .25, 5.5, sz + .25, FG)
  v.box(-3.5, 5.5, -3.5, 3.5, 6, 3.5, FG); v.box(-3.25, 5.5, -3.25, 3.25, 5.75, 3.25, None); v.box(-3.75, 5.75, -3.75, 3.75, 6, 3.75, FGO); v.box(-3, 5.75, -3, 3, 6.25, 3, FG2); v.box(-3.5, 2.75, 3.25, 3.5, 3, 3.5, FG); v.box(-3.5, 2.75, -3.5, 3.5, 3, -3.25, FG); v.box(-3.5, 2.75, -3.5, -3.25, 3, 3.5, FG); v.box(3.25, 2.75, -3.5, 3.5, 3, 3.5, FG)
  put('fb_geld', v, text('EURE STEUERN', 0, 5.12, 3.5, 'e:fff4d0', FG3, u=1 / 12), bottom=False)
  # Fahne in Streifen (weht im Spiel) und Mast
  v = V(U, -.5, 0, -.5, .5, 12.5, .5); v.box(-.375, 0, -.375, .375, .5, .375, '8d949c'); v.box(-.0625, .5, -.0625, .0625, 12, .0625, 'dfe4ea'); v.box(-.125, 12, -.125, .125, 12.25, .125, FGO); put('fb_mast', v, bottom=False)
  for i in range(10):
    v = V(U, -.125, 0, -.125, .5, 2.75, .125); v.box(0, 0, 0, .375, 2.5, .0625 + .0625, FG); v.box(0, 0, 0, .375, .125, .125, FGO); v.box(0, 2.375, 0, .375, 2.5, .125, FGO)
    for k in range(3):
      q = i * 3 + k - 11
      if 0 <= q < 7:
        for j, row in enumerate(DOLLAR):
          if row[q] == '1': v.px(k, 15 - j, 0, 'ffe07a')
    put('fb_fahne%d' % i, v, bottom=True)
  # Steuerpanzer: Kettenfahrwerk, Wanne, Turm mit Stempelrohr
  v = V(U, -2, 0, -3.25, 2, 2.25, 3.25)
  for sx in (-1, 1):
    x0, x1 = sorted((sx * 1, sx * 1.75))
    for z in np.arange(-3, 3, .125):
      e = max(0, abs(z + .0625) - 2.25); v.box(x0, .0 + e * .75, z, x1, 1.125 - e * .35, z + .125, '2a2d31' if int((z + 4) * 8) % 3 else '1a1c1f')
    for z in (-2.125, -1.25, -.375, .5, 1.375, 2.25): v.fn(x0 if sx < 0 else x1 - .125, 0, z - .375, (x0 if sx < 0 else x1 - .125) + .125, .875, z + .375, lambda x, y, zz, z=z: (FG2 if math.hypot(y - .45, zz - z) < .2 else '5b616a') if math.hypot(y - .45, zz - z) < .36 else None)
    v.box(x0, 1.125, -2.875, x1, 1.25, 2.875, FG); v.box(sx * 1.625 if sx > 0 else -1.75, 1, -2.5, sx * 1.625 + .125 if sx > 0 else -1.625, 1.125, 2.5, FGO)
  v.box(-1, .375, -2.75, 1, 1.5, 2.5, FG); v.box(-1, .75, 2.5, 1, 1.25, 2.875, FG2); v.box(-1.5, 1.25, -2.625, 1.5, 1.625, 2, FG); v.box(-1.25, 1.625, -2.5, 1.25, 1.75, -1.5, FG3); [v.box(-1 + i * .375, 1.75, -2.375, -.75 + i * .375, 1.8125 + .0625, -1.625, '14171a') for i in range(6)]
  for x in (-.875, .5): v.box(x, .875, 2.875, x + .375, 1.125, 3, 'l:fff6d8'); v.box(x, .875, -2.875, x + .375, 1.125, -2.75, 'l:c2382c')
  put('panzer', v, bottom=True)
  v = V(U, -1.5, 0, -1.75, 1.5, 2.25, 4.5); v.fn(-1.25, 0, -1.5, 1.25, 1, 1.25, lambda x, y, z: (FG2 if y < .9 else FG) if abs(x) < 1.25 - max(0, y - .4) * .5 and abs(z + .125) < 1.35 - max(0, y - .4) * .6 else None); v.box(-1, .3, -1.625, 1, .75, -1.375, FG3)
  v.box(-.375, .25, 1.125, .375, .75, 1.625, FK); v.box(-.1875, .375, 1.5, .1875, .6875, 3.625, '4a5258'); v.box(-.25, .3125, 2.25, .25, .75, 2.5, FGO); v.box(-.3125, .25, 3.5, .3125, .8125, 4.125, '2a2f34'); v.box(-.375, .375, 3.6875, .375, .6875, 3.9375, '39414a'); v.box(-.125, .4375, 4.0625, .125, .625, 4.1875, '0f1113'); v.box(-.75, 1, -.75, 0, 1.25, 0, FG3); v.box(.375, 1, -.25, .75, 1.375, .25, 'e:7ff0d8'); v.box(.75, 1, -1.25, .8125 + .0625, 2.125, -1.125, '8d949c')
  d = V(1 / 16, -1.375, 0, -1, 1.375, 1, 1)
  for sx in (-1, 1):
    for j, row in enumerate(DOLLAR):
      for i, q in enumerate(row):
        if q == '1': d.px(19 if sx > 0 else -20, 13 - j, (i if sx < 0 else 6 - i) - 5, 'fff0b0')
  put('panzer_turm', v, d, bottom=True)
  # Hubschrauber
  v = V(U, -1.75, 0, -6, 1.75, 3.5, 2.75)
  def rumpf(x, y, z):
    q = (x / 1.1) ** 2 + ((y - 1.45) / 1.0) ** 2 + ((z - .4) / 2.1) ** 2
    if q < 1:
      if z > .9 and y > 1.2: return '5fa8c0' if abs(x) > .12 and (z > 1.5 or abs(x) > .5) else FG3
      if abs(x) > .8 and -.6 < z < .5 and y > 1.45: return '2f5566'
      return FGO if .95 < y < 1.1 else FG if y > .95 else FG3
  v.fn(-1.25, .375, -1.75, 1.25, 2.5, 2.625, rumpf)
  for z in np.arange(-5.5, -1.25, .125): r_ = .12 + (z + 5.5) * .085; v.box(-r_, 1.55 - r_ * .6, z, r_ + .001, 1.75 + r_, z + .125, FG if int(z * 8) % 12 else FGO)
  v.box(-.0625, 1.5, -5.75, .0625, 2.875, -5.125, FG2); v.box(-.75, 1.75, -5.25, .75, 1.875, -4.875, FG2); v.box(-.5, 2.375, -.75, .5, 2.75, .75, FG3); v.box(-.125, 2.75, -.125, .125, 3.125, .125, '8d949c'); v.box(-.0625, 1, 2.25, .0625, 1.1875, 2.5, 'l:fff6d8'); v.box(-.0625, 2.875, -5.5, .0625, 3, -5.375, 'l:ff4a3a')
  for sx in (-1, 1): x = sx * .875; v.box(x - .0625, 0, -1.25, x + .0625, .125, 2, '39414a'); [v.box(x - .0625, .125, z, x + .0625, .75, z + .125, '39414a') for z in (-.75, 1.125)]
  put('heli', v, text('FINANZ', 0, 1.5, 9, 'ffffff'), bottom=True) if False else put('heli', v, bottom=True)
  v = V(U, -4.5, 0, -4.5, 4.5, .25, 4.5); v.box(-4.25, 0, -.125, 4.25, .0625 + .0625, .125, '2a2d31'); v.box(-.125, 0, -4.25, .125, .125, 4.25, '2a2d31'); [v.box(a, 0, c, b_, .125, d_, FGO) for a, b_, c, d_ in ((-4.25, -3.75, -.125, .125), (3.75, 4.25, -.125, .125), (-.125, .125, -4.25, -3.75), (-.125, .125, 3.75, 4.25))]; v.box(-.25, 0, -.25, .25, .25, .25, '5b616a'); put('heli_rotor', v, bottom=True)
  v = V(1 / 16, -.75, -.75, 0, .75, .75, .125); v.box(-.6875, -.0625, 0, .6875, .0625, .0625, '2a2d31'); v.box(-.0625, -.6875, 0, .0625, .6875, .0625, '2a2d31'); put('heli_heck', v, bottom=True)
basis()

def laeden():
  U = 1 / 16
  # --- Essen in drei Größen: jeder Bissen macht es kleiner ---
  def burger(n):
    def f(b, v):
      w = (7, 5, 3)[n]; x0, x1, z0, z1 = -3, -3 + w, -1, 5
      b(x0, -14, z0, x1, -12, z1, 'd99a45'); b(x0, -12, z0, x1, -11, z1, 'e8c070'); b(x0, -11, z0, x1, -10, z1 + (n == 0), '6cc43a'); b(x0, -10, z0, x1, -8, z1, '6a3a24'); b(x0, -8, z0, x1, -7, z1, 'ffc936'); b(x0, -7, z0, x1, -6, z1, 'e0463c'); b(x0, -6, z0, x1, -4, z1, 'e2a34e'); b(x0 + 1, -4, z0 + 1, x1 - (n == 0), -3, z1 - 1, 'e8b060')
      for x, z in ((-2, 0), (0, 3), (2, 1), (-1, 2), (1, 0)): b(x, -3, z, x + 1, -2, z + 1, 'fff4d8') if x < x1 - 1 else None
      if n: b(x1 - 1, -11, z0 + 2, x1, -9, z1 - 2, None); b(x1 - 1, -5, z0 + 1, x1, -4, z1 - 1, None)
    return f
  for n, k in enumerate(('p_burger', 'p_burger_b', 'p_burger_c')): PX(k, -4, -14, -2, 5, -2, 6, burger(n), U=1 / 22)
  def doener(n):   # Fladenbrottasche in Papier, oben Fleisch, Salat, Tomate, Zwiebel, Soße
    def f(b, v):
      t = (0, 4, 8)[n]; top = 2 - t
      for y in range(-16, top):
        w = 2 + (y + 16) * 5 // 18
        b(-w, y, -1, w, y + 1, 4, 'f4f1ea' if y < -6 else 'd9a45c'); b(-w + 1, y, 0, w - 1, y + 1, 3, 'c98a45') if y >= -6 else None
      if -6 < top: b(-6, -7, -1, 6, -6, 4, 'c2382c')
      rs = random.Random(3 + n); w = 2 + (top + 16) * 5 // 18
      for x in range(-w + 1, w - 1):
        for z in range(0, 3): h = rs.choice((1, 2, 2, 3)); b(x, top, z, x + 1, top + h, z + 1, rs.choice(('8a4a28', 'a35a30', '7a3d20', '6cc43a', '8fd84e', 'e0463c', 'f4eef4', 'b98ae0')))
      for x in (-3, 0, 2): b(x, top + 2, 1, x + 1, top + 3, 3, 'fffaf0') if abs(x) < w - 1 else None
    return f
  for n, k in enumerate(('p_doener', 'p_doener_b', 'p_doener_c')): PX(k, -8, -17, -2, 8, 7, 5, doener(n), U=1 / 24)
  PX('p_pommes_stk', 0, -11, 1, 2, -7, 3, lambda b, v: b(0, -11, 1, 1, -5, 2, 'ffd95a'), U=1 / 18)
  PX('m_alu', -3, 0, -3, 3, 3, 3, lambda b, v: [b(-3, 0, -2, 2, 1, 2, 'cfd5da'), b(-2, 1, -1, 1, 2, 2, 'eef1f3'), b(1, 0, -3, 3, 1, 0, 'b3bac0'), b(-1, 2, 0, 0, 3, 1, 'cfd5da')])
  PX('p_tablett_d', -5, 0, -4, 5, 7, 4, lambda b, v: [b(-5, 0, -4, 5, 1, 4, 'c2382c'), b(-4, 1, -2, 1, 2, 3, 'f4f1ea'), b(-4, 2, -1, 1, 4, 2, 'd9a45c'), b(-3, 4, -1, 0, 5, 2, '8a4a28'), b(-3, 5, 0, -2, 6, 1, '6cc43a'), b(-1, 5, -1, 0, 6, 0, 'e0463c'), b(-2, 5, 1, -1, 6, 2, 'f4eef4'), b(2, 1, -2, 4, 6, 0, 'f4f1ea'), b(2, 5, -2, 4, 7, 0, 'eef4f8'), b(2, 3, 1, 4, 2, 3, FW)])
  # --- Drehspieß: dreht sich im Spiel ---
  v = V(U, -.75, 0, -.75, .75, 2, .75); rs = np.random.RandomState(11); sp = rs.rand(40, 40)
  def spiess(x, y, z):
    r_ = .2 + min(1, y / 1.2) * .3 + (.05 if int(y * 16) % 3 == 0 else 0) - max(0, y - 1.3) * .9; a = int((math.atan2(z, x) + 3.15) * 4) % 40
    if math.hypot(x, z) < r_: return ('8a4a28', 'a8602f', '6f381c', 'bd7638')[int(sp[a, int(y * 16) % 40] * 4)]
  v.fn(-.6, .125, -.6, .6, 1.5, .6, spiess); v.box(-.0625, 0, -.0625, .0625, 1.75, .0625, 'c9ced4'); v.box(-.25, .0625, -.25, .25, .125, .25, 'c9ced4'); v.box(-.125, 1.5, -.125, .125, 1.75, .125, 'e0463c'); put('spiess', v, bottom=True)
  # --- Dönerladen innen, Burgerladen innen: feine Einrichtung zusätzlich zum Raum ---
  def extra(kind):
    q = V(U, -5.25, .25, -8.5, 5.25, 3.5, -.25); rs = random.Random(5); A = lambda *a: q.box(*a)
    if kind == 'doener':
      for i in range(24):   # Mosaikfliesen hinter der Theke
        for k in range(6): A(-1.5 + i * .25, 1.5 + k * .1875 - .0625, -8.125, -1.5 + i * .25 + .1875, 1.625 + k * .1875 - .0625, -8.0625, ('e8f0ee', '3f9aa8', 'e8f0ee', 'e08a2e')[(i + k * 2) % 4])
      # Grill mit Glut und Auffangwanne
      for x in (-.75, 1.25): A(x - .5, 1.375, -8, x + .5, 3.0, -7.875, '9aa2aa'); A(x - .4375, 1.5625, -7.875, x + .4375, 2.875, -7.8125, 'e:ff6a24'); [A(x - .4375, 1.5625 + k * .25, -7.8125, x + .4375, 1.625 + k * .25, -7.75, '5b616a') for k in range(6)]; A(x - .5625, 1.3125, -8, x + .5625, 1.4375, -6.9375, 'c9ced4'); A(x - .5, 3.0, -8, x + .5, 3.125, -7.0, '9aa2aa')
      # Vitrine mit Salaten auf der Theke
      A(-1.625, 1.5, -5.8125, 2, 1.5625, -5.0, 'c9ced4'); A(-1.625, 2.0625, -5.75, 2, 2.125, -5.25, 'dfeaf0'); [A(x, 1.5625, -5.0625, x + .0625, 2.125, -5.0, 'c9ced4') for x in (-1.625, .1875, 1.9375)]
      for i, cs in enumerate((('6cc43a', '8fd84e'), ('e0463c', 'f0705c'), ('f4eef4', 'c9a0dc'), ('7a2f5a', '9a4a7a'), ('8fd84e', 'dff0b8'), ('ffd95a', 'f0b429'), ('8a4a28', 'a8602f'))):
        x = -1.5 + i * .5; A(x, 1.5625, -5.6875, x + .4375, 1.6875, -5.125, 'aab2bc')
        for a in range(6):
          for c in range(8): h = rs.choice((0, .0625, .0625, .125)); A(x + .03125 + a * .0625, 1.6875, -5.6875 + .03 + c * .0625, x + .09375 + a * .0625, 1.75 + h, -5.6875 + .0925 + c * .0625, cs[(a + c) % 2 if rs.random() < .7 else 0])
      for i, c in enumerate(('f4f1ea', 'c2382c', '8fbf4a')): A(3 + i * .1875, 1.5, -5.25, 3.125 + i * .1875, 1.875, -5.125, c); A(3.03125 + i * .1875, 1.875, -5.21875, 3.09375 + i * .1875, 2, -5.15625, c)   # Soßen
      for i in range(5): A(3.0, 1.5 + i * .0625, -5.75, 3.5, 1.5625 + i * .0625, -5.4375, ('d9a45c', 'c98a45')[i % 2])   # Brotstapel
      A(-1.5, 1.4375, -7.4375, -1.3125, 1.5, -7.0, 'dfe4ea')
      boards = (('p_d', 'c2382c'), ('p_t', '1f7a6a'), ('p_b', 'c9822a'))
      for i, (_, c) in enumerate(boards): x = -1.5 + i * 2; A(x, 3.0 - .6875, -8.0, x, 3, -7.9, c)
    else:
      for i in range(12):   # Schachbrettfliesen
        for k in range(5): A(-1.5 + i * .5, 1.5 + k * .1875, -8.125, -1.0 + i * .5, 1.6875 + k * .1875, -8.0625, 'f4f1ea' if (i + k) % 2 else 'c2382c')
      for i in range(4): x = -1 + i * .5; A(x, 1.5625, -7.8125, x + .375, 1.625, -7.4375, '6a3a24'); A(x, 1.625, -7.8125, x + .375, 1.6875, -7.4375, 'ffc936' if i % 2 else '7a4630')
      A(2.0, 1.375, -8, 3.125, 1.875, -7.5, 'c9ced4'); [A(2.0625 + i * .1875, 1.875, -7.9375 + (i % 2) * .125, 2.125 + i * .1875, 2.0625, -7.875 + (i % 2) * .125, 'ffd95a') for i in range(6)]   # Fritteuse
      A(-1.5, 1.5, -5.75, -.625, 1.5625, -5.0, 'c9ced4'); [A(-1.4375 + i * .3125, 1.5625, -5.6875 + k * .3125, -1.1875 + i * .3125, 1.75, -5.4375 + k * .3125, ('e2a34e', 'f4f1ea')[(i + k) % 2]) for i in range(3) for k in range(2)]
      A(3.6875, 1.5, -5.75, 4.4375, 2.4375, -5.25, 'c2382c'); [A(3.75 + i * .1875, 1.8125, -5.25, 3.875 + i * .1875, 1.9375, -5.1875, ('5b3b28', 'f0982a', 'eef4f8')[i]) for i in range(3)]; A(3.75, 2.125, -5.25, 4.375, 2.375, -5.1875, 'e:fff4d0')
    # Kühlschrank mit Getränken rechts
    A(4.4375, .25, -7.25, 5, 2.5, -6.0, 'c2382c' if kind == 'burger' else 'e08a2e'); A(4.4375, .4375, -7.125, 4.5, 2.25, -6.125, 'e:dff2ff')
    for k in range(4):
      for i in range(7): A(4.375, .5 + k * .4375, -7.0625 + i * .125, 4.4375, .75 + k * .4375, -7.0 + i * .125, rs.choice(('c2382c', '3f7fd0', 'f0982a', '4f9a30', 'f4f1ea', '5b3b28')))
      A(4.375, .4375 + k * .4375, -7.125, 4.4375, .5 + k * .4375, -6.125, '8d949c')
    # Boden, Sockelleiste, Läufer, Pflanze, Tischschmuck
    f1, f2 = ('c9a06a', 'b98a52') if kind == 'doener' else ('f4f1ea', '3a3f46')
    for i in range(20):
      for k in range(-7, 9): A(-5 + i * .5, .25, -4.75 + k * .5, -4.5 + i * .5, .3125, -4.25 + k * .5, f1 if (i + k) % 2 else f2) if k >= 0 or i < 7 else None
    for x in (.25, 3.25): A(x - .125, 1.25, -2.625, x + .125, 1.5, -2.5, 'c9ced4'); A(x - .3125, 1.25, -2.625, x - .1875, 1.5625, -2.5, 'c2382c'); A(x + .1875, 1.25, -2.625, x + .3125, 1.5625, -2.5, 'ffd25a' if kind == 'burger' else 'f4f1ea')
    A(4.4375, .25, -1.125, 4.9375, .75, -.625, 'b0593a'); [A(4.6875 - w, .75 + y, -.875 - w, 4.6875 + w, 1.0 + y, -.875 + w, c) for w, y, c in ((.375, 0, '3f8a34'), (.3125, .25, '4f9a30'), (.1875, .5, '6fc03c'))]
    for i in range(3):   # gerahmte Bilder mit Motiv
      z = -7.375 + i; A(-4.9375, 1.75, z, -4.875, 2.75, z + .8125, '3a2c22'); A(-4.875, 1.8125, z + .0625, -4.8125, 2.6875, z + .75, ('ffe2a8', 'cfe8f0', 'ffd0c0')[i]); A(-4.8125, 2.0, z + .1875, -4.75, 2.1875, z + .625, 'c98a45'); A(-4.8125, 2.1875, z + .1875, -4.75, 2.3125, z + .625, '6cc43a' if i else '8a4a28'); A(-4.8125, 2.3125, z + .25, -4.75, 2.5, z + .5625, 'e2a34e')
    return q
  # Speisekarte als Leuchttafeln (eigene Ebene vor der Rückwand)
  def karte(kind):
    out = []
    if kind != 'doener': return out   # im Burgerladen hängen die echten Bildtafeln
    for i, (t, c) in enumerate((('DÖNER', 'c2382c'), ('DÜRÜM', '1f7a6a'), ('TELLER', 'c9822a')) if kind == 'doener' else (('BURGER', 'c2382c'), ('POMMES', 'e0a020'), ('SHAKE', '8c4a9a'))):
      out.append(text(t, -.6 + i * 1.85, 3.25, -6.95, 'e:ffffff', 'e:' + c, u=1 / 20))
    return out
  global imbiss_extra; imbiss_extra = lambda kind: [extra(kind), *karte(kind)]
  for n, kind in (('b_burger', 'burger'), ('b_fries', 'doener')):
    for w in imbiss_extra(kind): ASSETS[n] += mesh(w)
  # Café: Tafel, Lichterkette, Bücher, Tassen, Kuchen
  q = V(U, -5.5, .25, -8.5, 5.5, 3.5, -.25); A = lambda *a: q.box(*a); rs = random.Random(8)
  A(2.25, 1.625, -8.125, 4.5, 3.0, -8.0625, '6a4630'); A(2.3125, 1.6875, -8.0625, 4.4375, 2.9375, -8.0, '23302a')
  for k in range(6): A(2.5, 2.75 - k * .1875, -8.0, 2.5 + rs.choice((.75, 1, 1.25)), 2.8125 - k * .1875, -7.9375, 'f4f1ea'); A(3.9375, 2.75 - k * .1875, -8.0, 4.1875, 2.8125 - k * .1875, -7.9375, 'ffd25a')
  for i in range(14): A(-5.1875, 3.0625 + (i % 2) * .125, -7.75 + i * .5, -5.125, 3.1875 + (i % 2) * .125, -7.6875 + i * .5, 'e:ffe2a0')
  for x in (-3.25, .5):
    for sx in (-1, 1): A(x + sx * .3 - .125, 1.25, -2.4375, x + sx * .3 + .125, 1.3125, -2.1875, 'ffffff'); A(x + sx * .3 - .0625, 1.3125, -2.375, x + sx * .3 + .0625, 1.4375, -2.25, 'f4f1ea'); A(x + sx * .3 - .0625, 1.375, -2.375, x + sx * .3 + .0625, 1.4375, -2.25, '5b3b28')
  for i in range(22):
    for k in range(9): A(-5.25 + i * .5, .25, -4.75 + k * .5, -4.75 + i * .5, .3125, -4.25 + k * .5, '9a6a44' if (i + k) % 2 else '8a5a38')
  A(2.625, .25, -7.875, 4.375, .9375, -7.25, '6a4630'); [A(2.6875 + i * .125, .9375, -7.8125, 2.8125 + i * .125, 1.25 + (i % 3) * .0625, -7.4375, rs.choice(('b0453a', '3f6f9c', '4f8a5a', 'd9a83a', '7a5a8c'))) for i in range(13)]
  ASSETS['b_cafe'] += mesh(q)
  # --- Wahrzeichen draußen: man erkennt jeden Laden von weitem ---
  q = V(U, -5.5, 0, 0, 5.5, 6.5, 2.75); A = lambda *a: q.box(*a)   # Bäckerei: große Brezel am Ausleger, Aufsteller, Brotkorb
  A(4.0, 5.3125, 0, 4.125, 5.4375, 2.125, '30343c'); [A(4.0, 5.0625, z, 4.125, 5.3125, z + .0625, '30343c') for z in (.6875, 1.6875)]
  for a in np.arange(0, 6.283, .05):
    for r_ in (0, .06): y, z = 4.4 + math.sin(a) * (.62 - r_), 1.2 + math.cos(a) * (.72 - r_); A(3.9375, y - .06, z - .06, 4.1875, y + .06, z + .06, 'b06a2c' if math.sin(a) > .2 else 'c98240')
  for t in np.arange(0, 1, .03):
    for sg in (-1, 1): y, z = 3.85 + t * .75, 1.2 + sg * (.35 - t * .72); A(3.9375, y - .06, z - .06, 4.1875, y + .06, z + .06, 'c98240')
  for y, z in ((4.95, 1.0), (4.9, 1.45), (4.4, .55), (4.4, 1.85)): A(3.875, y, z, 4.25, y + .0625, z + .0625, 'fff8e8')
  A(-4.25, 0, 1.0, -3.5, 1.375, 1.0625 + .0625, '6a4630'); A(-4.1875, .25, 1.125, -3.5625, 1.3125, 1.1875, '23302a'); [A(-4.0625, .5 + k * .25, 1.1875, -3.6875 - (k % 2) * .125, .5625 + k * .25, 1.25, 'f4f1ea') for k in range(3)]
  A(2.25, 0, .5, 3.5, .5, 1.125, 'a8703f'); [A(2.3125 + i * .28, .5, .5625, 2.5 + i * .28, .875 + (i % 2) * .125, 1.0, ('c98a45', 'b87434', 'dba75c')[i % 3]) for i in range(4)]; ASSETS['f_h09'] += mesh(q)
  q = V(U, -5.5, 0, 0, 5.5, 6.5, 2.75); rs = random.Random(21)   # Blumenladen: Riesenblüte und Blumentreppen vor dem Fenster
  A(-4.125, 5.3125, 0, -4.0, 5.4375, 2.0, '30343c')
  for y in range(-14, 15):
    for z in range(-14, 15):
      r_, a = math.hypot(y, z), math.atan2(y, z)
      if r_ < 4.2: A(-4.25, 4.4 + y * U, 1.15 + z * U, -3.875, 4.4 + (y + 1) * U, 1.15 + (z + 1) * U, 'ffd24a')
      elif r_ < 9 + 4 * abs(math.cos(a * 3)): A(-4.1875, 4.4 + y * U, 1.15 + z * U, -3.9375, 4.4 + (y + 1) * U, 1.15 + (z + 1) * U, 'ff6b9d' if r_ > 7 else 'ff9abf')
  for x0, x1 in ((-4.375, -1.5), (1.75, 4.25)):
    for s_ in range(2):
      z0 = 1.125 - s_ * .5; A(x0, 0, z0 - .25, x1, .375 + s_ * .375, z0 + .1875, 'a8703f'); x = x0 + .0625
      while x < x1 - .25:
        y = .375 + s_ * .375; c = rs.choice(('ff6b7d', 'ffd84a', 'ffffff', 'c78bff', 'ff9a4a', 'f05aa0', '5a9aff')); A(x, y, z0 - .125, x + .25, y + .25, z0 + .125, rs.choice(('b0593a', '8d949c', '5a7a8c'))); A(x, y + .25, z0 - .125, x + .25, y + .4375, z0 + .125, '4f9a30')
        for a in range(4):
          for d in range(4):
            if rs.random() < .55: h = rs.choice((0, .0625, .125)); A(x + a * U, y + .4375 + h, z0 - .125 + d * U, x + (a + 1) * U, y + .5 + h, z0 - .125 + (d + 1) * U, c)
        x += .3125
  ASSETS['f_h10'] += mesh(q)
  q = V(U, -5.5, 0, 0, 5.5, 8, 2.75)   # Kino: Vordach mit Lichterkranz, Filmklappe und Filmrolle
  A(-4.25, 3.375, 0, 4.25, 3.5, 1.75, '20182c'); A(-4.25, 3.5, 0, 4.25, 4.4375, 1.75, '8c2f5a'); A(-4.0, 3.5, .125, 4.0, 4.4375, 1.625, None); A(-4.25, 4.4375, 0, 4.25, 4.5, 1.75, 'ffcf5a')
  for i in range(35): x = -4.1875 + i * .25; A(x, 3.5, 1.75, x + .125, 3.625, 1.8125, 'e:fff0a8' if i % 2 else 'e:ffb84a'); A(x, 4.3125, 1.75, x + .125, 4.4375, 1.8125, 'e:ffb84a' if i % 2 else 'e:fff0a8')
  for i in range(17): A(-4 + i * .5, 3.3125, .75, -3.875 + i * .5, 3.375, .875, 'e:fff0a8')
  for y in range(-13, 14):
    for x in range(-13, 14):
      r_ = math.hypot(x, y)
      if r_ < 13 and not any(math.hypot(x - 7.5 * math.cos(k * 1.2566), y - 7.5 * math.sin(k * 1.2566)) < 3 for k in range(5)) and r_ > 1.6: A(x * U, 5.4375 + y * U, .8125, (x + 1) * U, 5.4375 + (y + 1) * U, 1.0, 'd9dee4' if r_ < 11.5 else '39414a')
  A(-.0625, 4.5, .875, .0625, 4.75, .9375, '39414a'); ASSETS['f_h13'] += mesh(q); ASSETS['f_h13'] += mesh(text('HEUTE: DAS LOCH'.replace(':', ''), 0, 3.8125, 1.75, 'e:fff4d0', u=1 / 14))
  # Döner-Dach: großer Drehspieß als Wahrzeichen, Post: Umschlag, Apotheke bleibt Kreuz
  # Rollladen (1 × 1 Block, wird im Spiel gestreckt) und Türschild
  v = V(U, -.5, 0, -.0625, .5, 1, .125)
  for k in range(8): v.box(-.5, k * .125, 0, .5, k * .125 + .0625, .0625, 'b4bbc1'); v.box(-.5, k * .125 + .0625, 0, .5, k * .125 + .125, .0625, '8d949c')
  put('rollo', v, ao=False); put('schild_zu', text('ZU', 0, .2, 0, 'ffffff', 'c2382c', u=1 / 24), bottom=True); put('schild_auf', text('AUF', 0, .2, 0, 'ffffff', '2f8a4a', u=1 / 24), bottom=True)
laeden()

def natur():
  # Laub: einzelne Blätter, Häufchen in drei Größen
  for n, m in (('laub1', 14), ('laub2', 46), ('laub3', 110)):
    U = 1 / 16 if n == 'laub1' else .125; rs = random.Random(m); m = m if n == 'laub1' else m // 2; r_ = {'laub1': .7, 'laub2': .8, 'laub3': .8}[n]; v = V(U, -1, 0, -1, 1, .625, 1)
    for _ in range(m):
      a, q = rs.random() * 6.283, rs.random() ** .6 * r_; x, z = math.cos(a) * q, math.sin(a) * q; h = 0 if n == 'laub1' else rs.random() * max(0, .34 - q * .42) * (1 if n == 'laub3' else .5); c = rs.choice(('e8a02e', 'd9762a', 'c2502a', 'e8c04a', '9ab84a', 'b8642c')); y = round(h / U); X, Z = round(x / U), round(z / U)
      for dx, dz in ((0, 0), (1, 0), (0, 1)) if rs.random() < .7 else ((0, 0), (1, 0), (-1, 0), (0, 1)):
        for yy in range(y + 1): v.px(X + dx, yy, Z + dz, c)
    put(n, v)
  PX('p_rechen', -5, -30, -2, 5, -2, 3, lambda b, v: [b(0, -28, 0, 1, -3, 1, 'a8703f'), b(-4, -29, 0, 5, -28, 1, '4f9a30')] + [b(x, -30, 0, x + 1, -29, 2, '4f9a30') for x in range(-4, 5, 2)])
  # Rasenmäher: Griff zeigt nach -z, geschoben wird nach +z
  v = V(1 / 16, -.625, 0, -1.5, .625, 1.375, 1); A = lambda *a: v.box(*a); A(-.5, .1875, -.5, .5, .4375, .625, 'c2382c'); A(-.4375, .125, -.4375, .4375, .1875, .5625, '20242a'); A(-.5, .4375, .5, .5, .5, .625, '9a2a22'); A(-.25, .4375, -.1875, .25, .75, .3125, '30343c'); A(-.1875, .75, -.125, .1875, .875, .25, '4a525c'); A(-.125, .875, 0, .125, .9375, .125, 'ffd25a')
  for sx in (-.5625, .5):
    for z in (-.375, .5): v.fn(sx, 0, z - .1875, sx + .0625, .375, z + .1875, lambda x, y, zz, z=z: 'c9ced4' if math.hypot(y - .19, zz - z) < .08 else '1b1d21' if math.hypot(y - .19, zz - z) < .19 else None)
  for k in range(14):
    for sx in (-.375, .3125): A(sx, .4375 + k * .0625, -.5 - k * .0625, sx + .0625, .5625 + k * .0625, -.4375 - k * .0625, 'aab2bc')
  A(-.375, 1.25, -1.4375, .375, 1.3125, -1.3125, '20242a'); A(-.3125, .3125, -1.0, .3125, .75, -.5, '3f7a4a'); A(-.25, .75, -.9375, .25, .8125, -.5625, '6fc03c'); put('maeher', v, bottom=True)
  # Bäume neu: Wurzelansatz, Äste, mehrere Laubballen mit Licht oben und Schatten unten
  LF = {'linde': ('a6dc5a', '84c843', '62ac34', '478c28'), 'birke': ('c4e66a', 'a3d450', '7fbb3e', '5f9a30'), 'kirsche': ('ffdcea', 'ffbdd6', 'f294bc', 'd8709c'), 'eiche': ('86c84a', '66ae3a', '4c9230', '387626'), 'ahorn': ('ffd05a', 'fca53c', 'ea7a30', 'c4552a'), 'buche': ('8ed052', '6cb840', '509c34', '3a7e2a')}
  def baum(name, art, u, th, ballen, seed, tw, rinde, rinde2):
    r_ = max(math.hypot(a[0], a[2]) + a[3] for a in ballen) + .5; top = max(a[1] + a[4] for a in ballen) + .5; v = V(u, -r_, 0, -r_, r_, top, r_); C = LF[art]; rs = np.random.RandomState(seed); n = rs.rand(48, 48, 48); lo, hi = min(a[1] - a[4] for a in ballen), top - .5
    for k in range(round((th + 1.2) / u)):
      y = k * u; w = tw / 2 + (u if y < u * 1.01 and u < .4 else 0); v.box(-w, y, -w, w, y + u, w, rinde)
    if u < .4:
      v.speck(rinde, .22, rinde2)
      for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)): v.box(min(0, sx * (tw / 2 + u)), 0, min(0, sz * (tw / 2 + u)), max(u, sx * (tw / 2 + u)), u, max(u, sz * (tw / 2 + u)), rinde2)
    for x, y, z, a, b in ballen[1:]:   # Ast vom Stamm zum Ballen
      for t in np.arange(0, 1, .08): v.box(x * t - u / 2, th * .75 + (y - th * .75) * t, z * t - u / 2, x * t + u / 2, th * .75 + (y - th * .75) * t + u, z * t + u / 2, rinde)
    for x in np.arange(-r_ + u, r_ - u, u):
      for z in np.arange(-r_ + u, r_ - u, u):
        for y in np.arange(max(0, lo - u), top, u):
          px, py, pz = x + u / 2, y + u / 2, z + u / 2; i, j, k = int(px / u + 200) % 48, int(py / u + 200) % 48, int(pz / u + 200) % 48; best = None
          for cx, cy, cz, a, b in ballen:
            d = ((px - cx) / a) ** 2 + ((py - cy) / b) ** 2 + ((pz - cz) / a) ** 2
            if d < 1 + (n[i // 2, j // 2, k // 2] - .55) * .42: L = (py - cy) / b * .55 + (py - lo) / (hi - lo) * .55 + (px - cx) / a * .18; best = L if best is None else max(best, L)
          if best is None: continue
          L = best + (n[i, j, k] - .5) * .35; v.px(round(x / u), round(y / u), round(z / u), C[0] if L > .72 else C[1] if L > .36 else C[2] if L > .0 else C[3])
    put(name, v)
  B1, B2, BI = '7a5232', '5f3e26', 'eae6dc'
  baum('tree_s', 'linde', .25, 2.0, [(0, 3.3, 0, 1.05, 1.0), (.45, 2.75, .35, .75, .6), (-.5, 2.9, -.3, .75, .65), (0, 4.0, 0, .7, .6)], 3, .5, B1, B2)
  baum('tree_s2', 'birke', .25, 2.5, [(0, 3.7, 0, .8, 1.1), (.4, 3.0, -.3, .6, .55), (-.4, 3.3, .35, .6, .6), (.1, 4.6, 0, .5, .6)], 9, .5, BI, '4a4a48')
  baum('tree_k', 'kirsche', .25, 1.75, [(0, 3.1, 0, 1.0, .8), (.65, 2.8, .3, .7, .55), (-.65, 2.9, -.3, .7, .6), (.1, 3.8, -.1, .7, .5)], 5, .5, '6a4034', '4f2e26')
  baum('tree_b', 'eiche', .25, 2.5, [(0, 4.1, 0, 1.4, 1.1), (1.0, 3.5, .5, .95, .75), (-1.0, 3.7, -.5, .95, .8), (.4, 3.6, -1.0, .8, .65), (-.4, 3.5, 1.0, .85, .65), (.1, 5.1, .1, .95, .75)], 21, .75, '6a4a30', '523822')
  baum('tree_o2', 'ahorn', .25, 2.5, [(0, 4.0, 0, 1.3, 1.1), (.85, 3.5, -.4, .85, .7), (-.85, 3.7, .4, .85, .75), (0, 5.1, 0, .85, .8), (-.1, 3.4, -.9, .7, .55)], 31, .5, B1, B2)
  baum('tree_r', 'buche', .5, 2.5, [(0, 4, 0, 1.9, 1.5), (.8, 3.4, .8, 1.1, .9), (-.8, 4.8, -.5, 1.2, 1.1)], 41, 1, B1, B2)
  baum('tree_o', 'birke', .5, 3, [(0, 4.8, 0, 1.4, 1.9), (.6, 3.8, .4, 1.0, .9), (-.3, 6.2, 0, .9, 1.0)], 47, 1, BI, '4a4a48')
  baum('tree_g', 'eiche', .5, 3, [(0, 4.9, 0, 2.1, 1.6), (1.3, 4.2, .6, 1.3, 1.0), (-1.2, 4.6, -.7, 1.4, 1.2), (.2, 6.3, .1, 1.4, 1.2)], 53, 1, '6a4a30', '523822')
  baum('tree_a', 'ahorn', .5, 2.5, [(0, 4.1, 0, 1.8, 1.4), (-.8, 3.6, .7, 1.1, .9), (.5, 5.4, -.3, 1.1, 1.0)], 59, 1, B1, B2)
natur()

def ferne():
  def dach(v, w, z0, z1, y, c, wall=None, steil=1):
    for k in range(int((z1 - z0) / 2 / .5) + 1):
      a, b = z0 - .5 + k * .5, z1 + .5 - k * .5
      if b - a < .4: break
      v.box(-w - .5, y + k * .5 * steil, a, w + .5, y + (k + 1) * .5 * steil, b, c)
      if wall and b - a > 1.5: v.box(-w, y + k * .5 * steil, a + .5, w, y + (k + 1) * .5 * steil, b - .5, wall)
  # Fachwerkhaus
  v = V(.25, -4, 0, -3.5, 4, 8.5, 3.5); v.box(-3, 0, -2.5, 3, 4, 2.5, 'f4ecd8'); v.box(-3, 0, -2.5, 3, .5, 2.5, '9a9488')
  for y in (.5, 2.25, 3.75): v.box(-3, y, -2.5, 3, y + .25, 2.5, '6a4028')
  for x in (-3, -1.5, 0, 1.25, 2.75): v.box(x, .5, -2.5, x + .25, 4, 2.5, '6a4028'); v.box(x, .75, -2.25, x + .25, 3.75, 2.25, 'f4ecd8') if abs(x) < 2.7 else None
  for k in range(6): v.px(-11 + k, 9 + k, 9, '6a4028'); v.px(10 - k, 9 + k, 9, '6a4028')
  for x in (-2.25, .5): v.box(x, 2.75, 2.25, x + .75, 3.5, 2.5, wn() + GL)
  v.box(-2.25, 1, 2.25, -1.75, 1.75, 2.5, wn() + GL); v.box(.375, .25, 2.25, 1.25, 2, 2.5, '5a3a24'); dach(v, 3, -2.5, 2.5, 4, 'a5482f', 'f4ecd8', 1.4); v.box(1.5, 6, -1, 2.25, 8.25, -.25, '8a6a58'); put('fern_fachwerk', v)
  # Windmühle
  v = V(.25, -4.5, 0, -2.5, 4.5, 14, 4)
  v.fn(-2.25, 0, -2.25, 2.25, 8, 2.25, lambda x, y, z: ('efe6d2' if y > 1 else '9a9488') if math.hypot(x, z) < 2.1 - y * .08 else None); v.fn(-2, 8, -2, 2, 10, 2, lambda x, y, z: '7b4236' if math.hypot(x, z) < 1.75 - (y - 8) * .75 else None); v.box(-.5, 0, 1.75, .5, 2, 2.25, '5a3a24'); [v.box(-.375, y, 1.5, .375, y + .75, 2, wn() + GL) for y in (3, 5.25)]; v.box(-.25, 8, 1.25, .25, 8.5, 3, '5a3a24')
  for a in (.5, 2.07, 3.64, 5.21):
    for t in np.arange(.3, 4.2, .12): x, y = math.cos(a) * t, 8.25 + math.sin(a) * t; v.box(x - .125, y - .125, 2.75, x + .125, y + .125, 3, '6a4028'); (v.box(x - math.sin(a) * .5 - .25, y + math.cos(a) * .5 - .25, 2.75, x - math.sin(a) * .5 + .25, y + math.cos(a) * .5 + .25, 3, 'f4f1ea') if t > 1 else None)
  put('fern_muehle', v)
  v = V(.5, -4, 0, -2.5, 4, 9, 2.5); [v.fn(cx - 1.5, 0, -1.5, cx + 1.5, h, 1.5, lambda x, y, z, cx=cx, h=h: ('c9ced4' if int(y * 2) % 3 else 'aab2bc') if math.hypot(x - cx, z) < (1.4 if y < h - 1 else 1.4 - (y - h + 1) * 1.1) else None) for cx, h in ((-2, 8), (1, 6.5))]; v.box(-.75, 6, -.25, .5, 6.5, .25, '5b616a'); put('fern_silo', v)
  v = V(.5, -3, 0, -3, 3, 13, 3); [v.box(sx * 1.25 - .25, 0, sz * 1.25 - .25, sx * 1.25 + .25, 7, sz * 1.25 + .25, '8d949c') for sx in (-1, 1) for sz in (-1, 1)]; v.box(-.25, 0, -.25, .25, 7, .25, '6b737c'); v.fn(-2.5, 7, -2.5, 2.5, 12, 2.5, lambda x, y, z: ('b9d4e4' if y < 10.5 else '7f98aa') if math.hypot(x, z) < (2.3 if y < 10.5 else 2.3 - (y - 10.5) * 1.5) else None); v.box(-1.5, 3.25, -1.5, 1.5, 3.5, 1.5, '6b737c'); put('fern_wasser', v)
  v = V(.25, -4, 0, -2.5, 4, 4, 2.5); v.box(-3.5, 0, -2, 3.5, .5, 2, 'd5dade'); v.fn(-3.5, .5, -2, 3.5, 3.5, 2, lambda x, y, z: ('eef4f4' if int(x * 4 + 40) % 6 == 0 else 'a8d8d0') if abs(z) < 2 - max(0, y - 2) * 1.2 and (y > 1.75 - 0 and abs(z) > 1.6 - max(0, y - 2) * 1.2 or abs(z) > 1.75 or abs(x) > 3.25) else '6fc03c' if y < 1.2 and abs(z) < 1.4 else None); put('fern_glas', v)
  v = V(.25, -5, 0, -3, 5, 7, 3); v.box(-4, 0, -2.5, 4, 3.25, 2.5, 'dcd2bc'); v.box(-4, 0, -2.5, 4, .5, 2.5, '8f887c'); [v.box(x, 1, 2.25, x + 1, 2.25, 2.5, wn() + GL) for x in (-3.25, -1.5, 1.75)]; v.box(.25, 0, 2.25, 1.25, 2.25, 2.5, '3f6f4a'); v.box(-3.5, 2.5, 2.5, 3.5, 2.75, 3, 'c8483c'); dach(v, 4, -2.5, 2.5, 3.25, '5b6f80', 'dcd2bc'); put('fern_laden', v, text('MARKT', -.5, 2.875, 2.5, 'ffffff', '3f6f4a', u=.0625))
  v = V(.5, -7, 0, -7, 7, 14, 7)   # Burgruine
  for sx in (-5, 5):
    for sz in (-5, 5): h = 8 if sx * sz > 0 else 6 if sx < 0 else 11; v.fn(sx - 1.5, 0, sz - 1.5, sx + 1.5, h, sz + 1.5, lambda x, y, z, sx=sx, sz=sz, h=h: ('a8a49a' if (int(x * 2) + int(y * 2) * 3 + int(z * 2)) % 5 else '918d84') if math.hypot(x - sx, z - sz) < 1.6 and not (y > h - .6 and int((math.atan2(z - sz, x - sx) + 3.2) * 2) % 2) else None)
  for a, b, c, d in ((-4, 4, -5.5, -4.5), (-4, 4, 4.5, 5.5)): v.box(a, 0, c, b, 4.5, d, 'a8a49a')
  v.box(-5.5, 0, -4, -4.5, 4.5, 4, '9d998f'); v.box(4.5, 0, -4, 5.5, 3, 4, '9d998f'); v.box(-1, 0, 4.5, 1, 3, 5.5, None); v.speck('a8a49a', .1, '8f8b82', 'b8b4aa'); put('fern_burg', v)
  # Tunnelberg: Gleis läuft in z-Richtung, Öffnung bei z = 0, Berg nach hinten
  rs = np.random.RandomState(17); n = rs.rand(40, 40)
  def ns(x, z):
    x, z = x / 6 + 15, z / 6 + 25; i, j = int(x), int(z); a, b = x - i, z - j; return (n[i, j] * (1 - a) + n[i + 1, j] * a) * (1 - b) + (n[i, j + 1] * (1 - a) + n[i + 1, j + 1] * a) * b
  v = V(1, -34, 0, -68, 34, 34, 1); H = {}
  for x in range(-34, 34):
    for z in range(-68, 0):
      X, Z = x + .5, z + .5; r_ = math.hypot(X / 33, (Z + 35) / 33); h = 27 * max(0, 1 - r_ ** 2.2) ** .8 + (ns(X, Z) - .5) * 7 * max(0, 1 - r_)
      if Z > -20: h = max(h, 9.5 - max(0, abs(X) - 4.5) * 1.1 + (ns(X, Z) - .5) * 2 * (Z < -2))
      H[x, z] = h = int(round(h))
      for y in range(0, h):
        if abs(X) < 3 and y < 7 and z > -24: continue
        v.px(x, y, z, ('e8edf2' if y > 23 else '8f9498' if y > 17 else '6f9a58' if y > 11 else '5f9c46') if y == h - 1 else ('8f9498' if y > 14 else '8a7458'))
  for x in range(-30, 30, 3):   # Tannen am Hang
    for z in range(-62, -6, 4):
      h = H[x, z]
      if 6 < h < 18 and rs.rand() < .5 and not (abs(x) < 7 and z > -8): c = ('2c6e3a', '37884a', '2f7a3f')[rs.randint(3)]; v.box(x, h, z, x + 1, h + 1, z + 1, '6a4629'); v.box(x - 1, h + 1, z - 1, x + 2, h + 2, z + 2, c); v.box(x, h + 2, z, x + 1, h + 4, z + 1, c); [v.box(x + a, h + 2, z + b, x + a + 1, h + 3, z + b + 1, c) for a, b in ((-1, 0), (1, 0), (0, 1), (0, -1))]
  hill = mesh(v, ao=False); p = V(.25, -9, 0, -22, 9, 11.5, 2)
  bogen = lambda x, y: math.hypot(x, max(0, y - 3.6)) < 2.75
  p.fn(-7.5, 0, -1, 7.5, 9.5, .75, lambda x, y, z: None if bogen(x, y) or y > 9.5 - max(0, abs(x) - 4.5) * .9 else ('d8d0be' if (int(math.atan2(max(0, y - 3.6), x) * 5) % 2) else 'c4bba6') if math.hypot(x, max(0, y - 3.6)) < 3.5 else ('a8a090' if (int(y * 2) + int(x * 1.0 + (int(y * 2) % 2) * .5 + 20)) % 3 else '979080'))
  for x in np.arange(-7.5, 7.5, .25): y = 9.5 - max(0, abs(x + .125) - 4.5) * .9; p.box(x, y, -1.25, x + .25, y + .5, 1, 'd8d0be')
  p.fn(-3, 0, -21, 3, 7, -1, lambda x, y, z: '17181c' if (not bogen(x, y)) or z < -20.5 else None); p.box(-.75, 7.25, .75, .75, 8.75, 1, '6a6458'); [p.box(sx * 3.4 - .125, 4.5, .75, sx * 3.4 + .125, 5, 1, 'l:ffb52e') for sx in (-1, 1)]
  put('tunnel', p); ASSETS['tunnel'] += hill
ferne()

# ---------- 5.2: Gelenke, Rock, Megafon, Blaster, Glas, Schilder, Apotheke, Baumscheibe, Hecken, Hügel, Basis-Ausbau ----------
for ch_, g_ in (('X', '10001 01010 00100 01010 10001'), ('Y', '10001 01010 00100 00100 00100'), ('W', '10001 10001 10101 11011 10001'), ('J', '00111 00001 00001 10001 01110')): FONT.setdefault(ch_, g_)
def halb(name, f, oben, sch=1.0):   # Bein oder Arm am Gelenk teilen; Drehpunkt des unteren Teils liegt bei y = 0
  U = 1 / 16; v = V(U, -6 * U, -16 * U, -5 * U, 6 * U, 3 * U, 6 * U); f(lambda a, b, c, d, e, g, col: v.box(a * U, b * U, c * U, d * U, e * U, g * U, col)); G, K_ = v.g, 16 + 1
  k = K_ - oben
  a = V(U, -6 * U, -16 * U, -5 * U, 6 * U, 3 * U, 6 * U); a.g = G.copy(); a.g[:, :k - 1] = 0; put(name + '_o', a, bottom=True)
  b = V(U, -6 * U, -16 * U, -5 * U, 6 * U, 3 * U, 6 * U); b.g = G.copy(); b.g[:, k:] = 0; b.o = [b.o[0], b.o[1] + oben, b.o[2]]; put(name + '_u', b, bottom=True)
def bein52(c, sh, s2, knie=None):
  def f(b):
    b(-2, -12, -2, 2, 0, 2, c); b(-2, -14, -2, 2, -11, 2, sh); b(-2, -14, 2, 2, -12, 4, sh); b(-2, -14, -2, 2, -13, 4, s2)
    b(-2, -11, -2, 2, -10, 2, mul(c, .8) if c[0] != 't' else 't2:c8')
    if knie: b(-2, -8, 2, 2, -5, 3, knie); b(-2, -14, -2, 2, -9, 2, sh)
  return f
halb('p_leg', bein52('t2', '3a3f48', 'e8e4da'), 7); halb('p_leg_suit', bein52('20232c', '101115', '08090b'), 7); halb('p_leg_trupp', bein52('t2', '1a1d20', '0f1113', '39414a'), 7); halb('p_leg_haut', bein52('t3', 'c2485a', 'e8e4da'), 7)
halb('p_arm', lambda b: [b(-1, -5, -2, 2, 1, 1, 't1'), b(-1, -9, -2, 2, -5, 1, 't3'), b(-1, -5, -2, 2, -4, 1, 't1:c8')], 4)
halb('p_arm_suit', lambda b: [b(-1, -8, -2, 2, 1, 1, '20232c'), b(-1, -9, -2, 2, -8, 1, 'f4f4f2'), b(-1, -11, -2, 2, -9, 1, '14151a')], 4)
halb('p_arm_trupp', lambda b: [b(-1, -6, -2, 2, 1, 1, 't1'), b(-1, -9, -2, 2, -6, 1, '1a1d20'), b(-1, -7, -2, 2, -6, 1, '39414a'), b(-1, -3, -2, 2, -2, 1, 'ffd25a'), b(-1, -5, 1, 2, -3, 2, '39414a')], 4)
def kleidung52():
  # Kleid: Oberteil und Rock getrennt, der Rock schwingt mit den Beinen
  PX('p_torso_dress', -4, 0, -2, 4, 11, 3, lambda b, v: [b(-4, 0, -2, 4, 11, 2, 't1'), b(-2, 10, -2, 2, 11, 2, 't3'), b(-4, 1, -2, 4, 2, 2, 'ffffff'), b(-1, 3, 2, 1, 9, 3, 't1:d0'), b(-1, 8, 2, 1, 9, 3, 'ffffff')])
  def rock(b, v): b(-4, -1, -3, 4, 1, 3, 't1'); b(-5, -3, -3, 5, -1, 3, 't1'); b(-5, -5, -4, 5, -3, 4, 't1:e8'); b(-6, -7, -4, 6, -5, 4, 't1:d8'); b(-6, -7, -4, 6, -6, 4, 'ffffff'); [b(x, -6, 3, x + 1, -1, 4, 't1:c8') for x in (-4, 0, 3)]
  PX('p_rock', -6, -7, -4, 6, 1, 4, rock)
  # Megafon: Trichter rund, Griff, Riemen; Mundstück bei z = 0, zeigt nach +z
  def mega(b, v):
    for z in range(0, 30):
      zq = z // 3 * 3; r_ = 1.6 if z < 3 else 2.4 if z < 12 else 2.8 + (zq - 12) * .42 if z < 24 else 7.6   # Trichter in ruhigen Stufen statt vieler kleiner Zacken
      for x in range(-9, 9):
        for y in range(-9, 9):
          q = math.hypot(x // 2 * 2 + 1, y // 2 * 2 + 1) if z >= 12 else math.hypot(x + .5, y + .5)
          if q < r_ and (z < 20 or q > r_ - 2.2): b(x, y, z, x + 1, y + 1, z + 1, '1c1f24' if z < 3 else 'c2382c' if z >= 27 or z in (12, 13) else 'f2efe8' if q > r_ - 2.2 else '15171a')
    b(-3, -4, 4, 3, 3, 11, '2c3138'); b(-1, -11, 6, 1, -3, 9, '1c1f24'); b(-1, -7, 9, 1, -5, 10, 'c2382c'); b(-2, 3, 5, 2, 4, 9, '39414a'); b(-1, 4, 6, 0, 5, 7, 'e:ff5a4a'); b(1, 4, 6, 2, 5, 7, 'e:7dff9a')
    b(-2, -12, 6, 2, -11, 7, '1c1f24'); b(-2, -12, 6, -1, -4, 7, '1c1f24'); b(1, -12, 6, 2, -4, 7, '1c1f24')   # Trageriemen aus einem Stück
  PX('p_megafon', -9, -12, 0, 9, 9, 30, mega, U=1 / 34)
  def schall(b, v):
    for x in range(-12, 12):
      for y in range(-12, 12):
        if 10.6 < math.hypot(x + .5, y + .5) < 12 and abs(math.atan2(y + .5, abs(x + .5))) < .95: b(x, y, 0, x + 1, y + 1, 1, 'e:fff0c0')
  PX('p_schall', -12, -12, 0, 12, 12, 1, schall, U=1 / 16)
  # Stempel-Blaster 2: Schulterstütze mit Dämpfer, Lüftungsschlitze, Kabel, Tintentank, Zielfernrohr, Schienen, Stempelkopf
  def blaster(b, v):
    W_, G1, G2_, D1, D2_, Y = 'e9edf0', '1f5a3c', '2f8a5c', '1b1f24', '3b434c', 'ffd25a'
    b(-2, -4, -22, 2, 5, -19, D1); b(-2, -3, -19, 2, 0, -17, D2_); b(-1, 0, -19, 1, 3, -8, '8d949c'); b(-2, 1, -15, 2, 2, -11, D1); b(-1, -4, -17, 1, -2, -9, D2_)
    b(-3, -2, -8, 3, 6, 10, W_); b(-3, 4, -8, 3, 6, 10, 'f8fafb'); b(-4, 0, -6, 4, 3, 8, G1); b(-4, 1, -5, 4, 2, 7, G2_); b(-3, -2, -8, 3, -1, 10, D2_)
    for z in (-6, -4, -2): b(-3, 4, z, 3, 5, z + 1, D1)
    b(-4, 1, 1, 4, 2, 6, 'e:6dffcf'); b(-3, 6, -7, 3, 7, 14, D1); [b(-2, 7, z, 2, 8, z + 1, D2_) for z in range(-7, 14, 2)]
    b(-1, -11, -5, 1, -2, -1, D1); b(-1, -10, -4, 1, -8, -2, D2_); b(-1, -5, -1, 1, -4, 4, D1); b(-1, -4, 2, 1, -2, 3, Y)
    b(-2, -11, 5, 2, -2, 9, G1); b(-2, -9, 5, 2, -4, 6, 'e:6dffcf'); b(-2, -11, 5, 2, -10, 9, Y); b(-1, -12, 6, 1, -11, 8, D1)
    b(-2, -1, 10, 2, 5, 24, D2_); b(-3, 0, 11, 3, 4, 22, W_); [b(-3, 1, z, 3, 3, z + 1, D1) for z in range(12, 22, 2)]; b(-1, -3, 12, 1, -1, 18, D1); b(-1, -7, 13, 1, -3, 16, D1)
    b(-1, 1, 24, 1, 3, 31, '9aa2aa'); [b(-2, 0, z, 2, 4, z + 1, Y) for z in (24, 27)]; b(-2, 0, 30, 2, 4, 36, D1); [b(-2, 0, z, 2, 4, z + 1, D2_) for z in (31, 33)]; b(-3, 1, 32, 3, 3, 35, D2_); b(-1, 1, 35, 1, 3, 36, 'e:6dffcf')
    b(-1, 8, -4, 1, 9, -2, D2_); b(-1, 8, 4, 1, 9, 6, D2_); b(-2, 9, -6, 2, 13, 8, D1); b(-3, 8, 8, 3, 14, 11, D1); b(-2, 9, 11, 2, 13, 12, 'e:ffb52e'); b(-1, 10, -7, 1, 12, -6, 'e:6dffcf'); b(-1, 13, 0, 1, 15, 2, D2_)
    b(3, 5, 10, 4, 6, 16, '39414a'); b(3, 5, 16, 4, 8, 17, D1); b(4, 4, 6, 6, 6, 11, D1); b(4, 4, 11, 6, 6, 12, 'e:ff3a2a')
    for i, z in enumerate(range(-9, 5)): b(-4, 5 + (1 if 3 < i < 10 else 0), z, -3, 6 + (1 if 3 < i < 10 else 0), z + 1, 'c2382c')
  PX('w_stempel', -4, -12, -22, 6, 15, 36, blaster, U=1 / 38)
  PX('w_blitz', -5, -5, 0, 5, 5, 6, lambda b, v: [b(-1, -1, 0, 1, 1, 6, 'e:ffffff'), b(-5, -1, 1, 5, 1, 2, 'e:8dffd8'), b(-1, -5, 1, 1, 5, 2, 'e:8dffd8'), b(-3, -3, 2, 3, 3, 3, 'e:d8fff0')], U=1 / 26)
  # Visier im Dunkeln rot: Helm neu (kantiger, Atemmaske)
  def helm(b, v):
    b(-5, 5, -5, 5, 11, 5, FG3); b(-4, 11, -4, 4, 13, 4, FG); b(-5, 0, -5, 5, 5, -3, FG3); b(-6, 1, -3, -5, 8, 3, FK); b(5, 1, -3, 6, 8, 3, FK); b(-1, 6, -6, 1, 13, 5, FK); b(-6, 8, -6, 6, 9, 6, FK); b(-1, 9, 5, 1, 12, 6, FGO)
    b(-5, 3, 5, 5, 7, 6, '14181b'); b(-4, 4, 6, 4, 6, 7, 'e:ff4a2e'); b(-3, 5, 6, -1, 6, 7, 'e:ffc0a0'); b(-3, -1, 4, 3, 3, 6, '1d2226'); b(-2, 0, 6, 2, 2, 7, '39414a'); b(-1, 0, 7, 0, 2, 8, FK); b(1, 0, 7, 2, 2, 8, FK); b(5, 8, -4, 6, 15, -3, FK); b(5, 15, -4, 6, 16, -3, 'l:ff5a4a')
  PX('p_helm_fin', -6, -1, -6, 6, 16, 8, helm)
kleidung52()
def schilder52():
  def mast(b, h): [b(x, 0, z, x + 1, h, z + 1, 'aeb4bc') for x in (-1, 0) for z in (-1, 0)]
  def rund(b, f, cy=44, r_=6.6):
    for x in range(-7, 8):
      for y in range(-7, 8):
        q = math.hypot(x, y)
        if q < r_: b(x, cy + y, 1, x + 1, cy + y + 1, 2, f(x, y, q)); b(x, cy + y, 0, x + 1, cy + y + 1, 1, '9aa0a8') if abs(x) > 1 else None
  def eck(b, f, w=6, h=6, cy=44):
    for x in range(-w, w + 1):
      for y in range(-h, h + 1): b(x, cy + y, 1, x + 1, cy + y + 1, 2, f(x, y)); b(x, cy + y, 0, x + 1, cy + y + 1, 1, '9aa0a8') if abs(x) > 1 else None
  D3 = {'3': ('111', '001', '011', '001', '111'), '0': ('111', '101', '101', '101', '111')}
  def tempo(x, y, q):
    if q > 4.8: return 'd8332b'
    for k, c in enumerate('30'):
      i, j = x + 3 - k * 4, 2 - y
      if 0 <= i < 3 and 0 <= j < 5 and D3[c][j][i] == '1': return '15171a'
    return 'f7f7f4'
  S = {'sign_30': lambda b, v: (mast(b, 50), rund(b, tempo)), 'sign_halt': lambda b, v: (mast(b, 50), rund(b, lambda x, y, q: 'd8332b' if q > 5 or abs(x + y) < 2 or abs(x - y) < 2 else '2b5fc0')),
    'sign_ein': lambda b, v: (mast(b, 50), rund(b, lambda x, y, q: 'f7f7f4' if abs(y) < 2 and abs(x) < 5 else 'd8332b')),
    'sign_p': lambda b, v: (mast(b, 50), eck(b, lambda x, y: 'f7f7f4' if max(abs(x), abs(y)) == 6 or (x in (-3, -2) and abs(y) < 5) or (y in (4, 3, 0, -1) and -3 <= x < 3) or (x in (2, 3) and 0 <= y < 4) else '2b5fc0')),
    'sign_vor': lambda b, v: (mast(b, 50), [b(x, 44 + y, 1, x + 1, 45 + y, 2, 'f5c53a' if abs(x) + abs(y) < 5 else 'f7f7f4') for x in range(-8, 9) for y in range(-8, 9) if abs(x) + abs(y) < 8]),
    'sign_acht': lambda b, v: (mast(b, 46), [b(x, 38 + y, 1, x + 1, 39 + y, 2, 'd8332b' if y < 2 or abs(x) > (12 - y) * .62 - 1.6 else '15171a' if x == 0 and y not in (4,) and y < 9 else 'f7f7f4') for y in range(0, 13) for x in range(-8, 9) if abs(x) <= (12 - y) * .62]),
    'sign_fuss': lambda b, v: (mast(b, 50), eck(b, lambda x, y: '2b5fc0' if abs(x) > (7 - y) * .55 else '15171a' if (x == 0 and -1 < y < 3) or (y == 3 and x == 0) or (y in (-2, -3) and abs(x) in (1, 2)) or (y == 1 and abs(x) == 1) else 'f7f7f4')),
    'sign_weg': lambda b, v: (mast(b, 56), [(b(x0, y, 1, x1, y + 5, 2, c), b(x0 + 2, y + 2, 2, x1 - 2, y + 3, 3, 'f7f7f4')) for x0, x1, y, c in ((-1, 15, 49, 'e0a020'), (-15, 1, 42, '2f8f4a'), (-1, 13, 35, '2b5fc0'))])}
  for k, f in S.items(): PX(k, -16, 0, -2, 16, 57, 3, f)
  # Hausnummern: Emailschild und Ziffern einzeln
  v = V(1 / 32, -.4, -.25, 0, .4, .3, .1); v.box(-11 / 32, -7 / 32, 0, 11 / 32, 7 / 32, 1 / 32, '1b3a78'); v.box(-10 / 32, -6 / 32, 1 / 32, 10 / 32, 6 / 32, 2 / 32, 'f7f5ee'); v.box(-9 / 32, -5 / 32, 1 / 32, 9 / 32, 5 / 32, 2 / 32, '23478f'); [v.box(sx / 32, 0, 2 / 32, (sx + 1) / 32, 1 / 32, 3 / 32, 'ffd25a') for sx in (-10, 9)]; put('nr_platte', v)
  for d in '0123456789':
    v = V(1 / 32, -.125, -.125, 0, .125, .125, .1); G = FONT[d].split()
    for j, row in enumerate(G):
      for i, c in enumerate(row):
        if c == '1': [v.px(i * 2 - len(row) + a, 3 - j * 2 + (1 if j < 0 else 0) + b_, 2, 'fffdf2') for a in (0, 1) for b_ in (0, 1)]
    put('nr_' + d, v)
  # Dynamische Haustür (Angel links, t1 = Farbe) und dunkler Flur dahinter
  v = V(1 / 16, 0, 0, -.125, 1.75, 2.625, .1875); A = lambda *a: v.box(*a); A(0, 0, 0, 1.5, 2.5, .0625, 't1'); A(.125, .125, .0625, 1.375, 1.0, .125, 't1:d0'); A(.25, .25, .0625, 1.25, .875, .125, 't1'); A(.25, 1.375, 0, 1.25, 2.25, .0625, '3b5f80'); A(.25, 1.375, .0625, .3125, 2.25, .125, 't1:c0'); A(.6875, 1.375, .0625, .8125, 2.25, .125, 't1:c0'); A(1.25, 1.125, .0625, 1.375, 1.25, .1875, 'ffd25a'); put('tuer_haus', v, bottom=True)
  v = V(1 / 16, -.875, 0, 0, .875, 2.625, .125); v.box(-.75, 0, 0, .75, 2.5, .0625, '8a7358'); v.box(-.75, 0, 0, .75, .375, .0625, '5b4332'); v.box(-.5, .125, 0, .5, .375, .0625, '6d5140'); v.box(-.4375, .375, 0, .4375, 2.125, .0625, 'c9b18c'); v.box(-.4375, .375, 0, .4375, 1.0, .0625, '7c9a86'); v.box(-.1875, .375, 0, .25, 1.625, .0625, '6e4a30'); v.box(.125, .9375, .0625, .1875, 1.0, .125, 'ffd25a'); v.box(-.75, 2.125, 0, .75, 2.5, .0625, 'b9a98f'); v.box(-.1875, 2.1875, .0625, .1875, 2.3125, .125, 'l:ffe2ae'); put('flur', v)
  v = V(1 / 8, -.5, 0, -.125, .5, 1, .125); v.box(-.5, 0, 0, .5, 1, .125, 'bfe0ee'); put('glas', v, ao=False, bottom=True)
  # Baumscheibe: Gusseisen-Gitter im Rahmen, Schutzbügel
  def scheibe(b, v):
    b(-14, 0, -14, 14, 1, 14, '3a2c20')
    for k in range(-13, 13, 2): b(k, 1, -13, k + 1, 2, 13, '3b4149')
    for z in (-13, -7, 6, 12): b(-13, 1, z, 13, 2, z + 1, '4a525b')
    for x0, z0, x1, z1 in ((-14, -14, 14, -13), (-14, 13, 14, 14), (-14, -14, -13, 14), (13, -14, 14, 14)): b(x0, 0, z0, x1, 2, z1, '8d949c')
    b(-6, 1, -6, 6, 2, 6, None); b(-6, 0, -6, 6, 1, 6, '4a3626')
    for x in (-9, 8):
      for z in (-9, 8): b(x, 1, z, x + 1, 16, z + 1, '2f353c')
    for y in (8, 15): b(-9, y, -9, 9, y + 1, -8, '2f353c'); b(-9, y, 8, 9, y + 1, 9, '2f353c'); b(-9, y, -9, -8, y + 1, 9, '2f353c'); b(8, y, -9, 9, y + 1, 9, '2f353c')
  PX('baumscheibe', -14, 0, -14, 14, 17, 14, scheibe)
  # Hecke für Vorgärten, blühender Strauch, Hügel
  v = V(.125, -1.5, 0, -.5, 1.5, 1.25, .5); v.box(-1.375, 0, -.375, 1.375, 1, .375, '3f8a34'); v.speck('3f8a34', .35, '4f9a3c', '347a2c', '5aa844'); rs = random.Random(6); [v.px(rs.randrange(-11, 11), 8, rs.randrange(-3, 3), rs.choice(('4f9a3c', '5aa844'))) for _ in range(40)]; put('hecke52', v)
  for n, c in (('strauch_a', 'f07ab0'), ('strauch_b', 'f5d04a'), ('strauch_c', 'eef2f8')):
    v = V(.125, -1, 0, -1, 1, 1.5, 1); rs = random.Random(n); blob(v, 0, .55, 0, .8, .7, .75, ('6fb848', '4f9a38', '3a7a2c'), seed=len(n) + ord(n[-1]))
    for x, y, z in np.argwhere(v.g > 0): 
      if rs.random() < .1 and (v.g[x, min(y + 1, v.g.shape[1] - 1), z] == 0): v.g[x, y, z] = ci(c)
    put(n, v)
  for n, w, d, h, sd in (('huegel_a', 9, 7, 2.5, 3), ('huegel_b', 13, 9, 3.5, 5), ('huegel_c', 6, 5, 1.5, 8)):
    v = V(.5, -w - 1, 0, -d - 1, w + 1, h + 1, d + 1); rs = np.random.RandomState(sd); nn = rs.rand(12, 12)
    for x in np.arange(-w, w, .5):
      for z in np.arange(-d, d, .5):
        a = nn[int((x + w) / 3) % 12, int((z + d) / 3) % 12]; q = (x / w) ** 2 + (z / d) ** 2; y = h * max(0, 1 - q) ** 1.4 * (.85 + a * .3)
        for k in range(int(round(y / .5))): v.px(round(x * 2), k, round(z * 2), ('78c24e', '6ab444', '84cc58')[(int(x * .7 + 40) + int(z * .6 + 40)) % 3] if k == int(round(y / .5)) - 1 else '6aa844')
    put(n, v, ao=False)
schilder52()
def apotheke52():
  q = V(1 / 16, -5.25, .25, -8.5, 5.25, 3.5, -.25); rs = random.Random(12); A = lambda *a: q.box(*a); G, W_ = '2f9a58', 'f7faf8'
  for i in range(20):
    for k in range(16): A(-5 + i * .5, .25, -8.25 + k * .5, -4.5 + i * .5, .3125, -7.75 + k * .5, 'eef3f0' if (i + k) % 2 else 'd3e2da')
  A(-4.9375, .3125, -4.0, -4.875, 3.25, -1.0, W_); A(-4.875, 2.75, -3.9375, -4.8125, 3.0, -1.0625, G)
  for y in (.5, 1.125, 1.75, 2.375):   # Wandregal links: Tiegel, Tuben, Flaschen
    A(-4.875, y - .0625, -4.0, -4.375, y, -1.0, 'dfe8e4'); z = -3.9375
    while z < -1.2: w = rs.choice((.125, .1875, .25)); h = rs.choice((.1875, .25, .3125, .4375)); c = rs.choice(('ffffff', '7fc8e8', 'f2a0b8', 'ffd95a', G, 'c78bff', 'f0982a')); A(-4.8125, y, z, -4.5, y + h, z + w, c); A(-4.5, y + .0625, z, -4.4375, y + h - .0625, z + w, 'ffffff') if h > .2 else None; z += w + .0625
  for i in range(9):   # Schubladenschrank hinter der Theke mit Etiketten
    for k in range(3): A(-1.4 + i * .625, .375 + k * .3125, -8.0, -.85 + i * .625, .625 + k * .3125, -7.4375, 'a8703f'); A(-1.2 + i * .625, .4375 + k * .3125, -7.4375, -1.05 + i * .625, .5625 + k * .3125, -7.375, 'fff8e0')
  A(-1.5, .3125, -5.55, 4.25, .375, -4.7, G); A(-1.625, 1.5, -5.0, 4.375, 1.5625, -4.625, G)
  A(-1.25, 1.5, -5.4375, -.5, 2.0, -5.0, 'c9e4ee'); [A(-1.1875 + i * .1875, 1.5625, -5.375, -1.0625 + i * .1875, 1.8125, -5.0625, c) for i, c in enumerate(('f2a0b8', 'ffd95a', '7fc8e8'))]
  A(2.5, 1.5, -5.375, 3.0, 1.625, -5.0, '8d949c'); A(2.6875, 1.625, -5.25, 2.8125, 2.125, -5.125, 'c9a24a'); A(2.375, 2.0625, -5.25, 3.125, 2.125, -5.125, 'c9a24a'); [A(x, 1.875, -5.3125, x + .1875, 1.9375, -5.0625, 'c9a24a') for x in (2.3125, 3.0)]   # Waage
  A(3.375, 1.5, -5.375, 3.75, 1.8125, -5.0, 'f4f1ea'); A(3.5, 1.8125, -5.25, 3.625, 2.0625, -5.125, 'e8e2d2')   # Mörser
  for sx in (-3.3125, 0): pass
  A(-1.5, 3.0625, -5.25, 4.25, 3.3125, -5.125, G); [A(x, 3.125, -5.125, x + .0625, 3.25, -5.0625, 'e:ffffff') for x in (.5, 1.5)]
  # leuchtendes Kreuz an der Rückwand, Beratungsecke mit Stühlen, Blutdruck-Automat, Pflanze
  A(1.25, 2.9375, -7.625, 1.5, 3.4375, -7.5625, 'e:4fe06a'); A(1.125, 3.0625, -7.625, 1.625, 3.3125, -7.5625, 'e:4fe06a')
  A(-4.75, .3125, -7.75, -3.875, 1.8125, -7.0, 'dfe8e4'); A(-4.625, 1.125, -7.0, -4.0, 1.625, -6.9375, 'e:8fe0ff'); A(-4.5, 1.3125, -6.9375, -4.125, 1.375, -6.875, 'e:ff5a5a'); A(-4.6875, .75, -7.0, -3.9375, .8125, -6.5, '8d949c')
  for z in (-6.0, -5.25): A(-4.8125, .3125, z, -4.25, .75, z + .5, G); A(-4.8125, .75, z, -4.6875, 1.375, z + .5, '3fb06a')
  A(4.25, .3125, -1.25, 4.75, .8125, -.75, 'f4f1ea'); [A(4.5 - w, .8125 + y, -1 - w, 4.5 + w, 1.0625 + y, -1 + w, c) for w, y, c in ((.4375, 0, '3f8a34'), (.375, .25, '4f9a30'), (.25, .5, '6fc03c'), (.125, .75, '8fd84e'))]
  for i, c in enumerate(('ff8aa0', '7fc8e8', 'ffd95a')): A(-3.875 + i * .0, 0, 0, -3.875, 0, 0, c)
  A(.375, 1.625, -2.625, .4375, 2.5, -2.5625, '8d949c'); A(-.1875, 2.125, -2.625, 1.0, 2.5625, -2.5625, W_); A(-.125, 2.1875, -2.5625, .9375, 2.5, -2.5, 'c2382c'); [A(0 + i * .25, 2.3125, -2.5, .125 + i * .25, 2.375, -2.4375, 'ffffff') for i in range(4)]   # Angebot
  ASSETS['b_drug'] += mesh(q)
apotheke52()
def basis52():
  U = .125
  v = V(1 / 16, -2.25, 0, -.375, 2.25, 3.875, .375)   # Drahtzaun für den hinteren Teil: Betonsockel, Pfosten, durchgehende Drähte, Stacheldraht-Rolle
  v.box(-2, 0, -.125, 2, .4375, .125, 'a4aaaf'); v.box(-2, .4375, -.0625, 2, .5, .0625, '8d949c')
  for x in (-2, 0): v.box(x, 0, -.125, x + .125, 3.125, .0625, '5b616a')
  for x in np.arange(-1.75, 2, .25): v.box(x, .5, -.0625, x + .0625, 2.875, 0, '8d949c')
  for y in (1.125, 1.75, 2.375, 2.8125): v.box(-2, y, -.0625, 2, y + .0625, 0, 'aab2bc')
  draht(v, -2, 2, 3.25, .2, .5)
  put('fb_zaun', v)
  v = V(.25, -6, 0, -6, 6, 5.5, 1); v.box(-5.5, 0, -5.5, 5.5, 4, 0, 'b4bab2'); v.box(-5.5, 4, -5.75, 5.5, 4.5, .25, FG); v.box(-4.75, 0, -5, 4.75, 3.5, 0, None); v.box(-4.75, 0, -5.25, 4.75, .01, 0, '6b7078'); v.box(-5.5, 3.5, 0, 5.5, 3.75, .25, FGO); v.box(-.25, 0, -5, .25, 3.5, 0, '9aa19a'); [v.box(x, 3.25, -3.5, x + 1.5, 3.5, -3, 'e:fdfbe8') for x in (-3.25, 1.75)]; put('fb_garage', v, bottom=True)
  v = V(.25, -4.5, 0, -4.5, 4.5, 4, 4.5); v.fn(-4, 0, -4, 4, 2.5, 4, lambda x, y, z: ('6aa844' if y > 2 else '7a8a6a') if (x / 4) ** 2 + (z / 4) ** 2 + (y / 2.6) ** 2 < 1 else None); v.box(-1, 0, 2, 1, 2, 4.25, '9aa19a'); v.box(-.75, 0, 3, .75, 1.75, 4.5, None); v.box(-.75, 0, 2.75, .75, 1.75, 3, FG); v.box(-.125, .75, 3, .125, 1, 3.25, FGO); put('fb_bunker', v)
  v = V(.25, -1.5, 0, -1.5, 1.5, 6, 1.5); v.box(-1, 0, -1, 1, .5, 1, '8d949c'); v.box(-.5, .5, -.5, .5, 1.5, .5, FG); put('fb_flak_f', v)
  v = V(U, -1.5, -.5, -1.5, 1.5, 1.75, 3.5); v.box(-1, 0, -1, 1, .75, 1, FG2); [v.box(x, .75, -1.25, x + .5, 1.25, 3, '4a5258') for x in (-.875, .375)]; [v.box(x - .0625, .6875, 2.75, x + .5625, 1.3125, 3.25, FGO) for x in (-.875, .375)]; v.box(-.25, .75, -.5, .25, 1.25, 0, 'e:ff4a2e'); put('fb_flak', v, bottom=True)
  v = V(.5, -4, 0, -3, 4, 3, 3); v.fn(-4, 0, -3, 4, 2, 3, lambda x, y, z: '9a8258' if y < 2 - abs(x) * .55 and abs(z) < 2.6 else None); v.speck('9a8258', .2, '8a744c', 'a89066'); put('fb_rampe', v)
  # Fahnen in drei Entwürfen, dazu neue Plakate
  UU = 1 / 16
  for n, w, h, bg, mo in (('fahne_rot', 1.5, 4.0, '8a1f1a', 'auge'), ('fahne_lang', 1.0, 5.0, FG3, 'dollar'), ('fahne_bau', 1.75, 3.0, 'c46a14', 'helm')):
    v = V(UU, -w / 2 - .25, -h - .25, 0, w / 2 + .25, .375, .5); v.box(-w / 2 - .125, 0, .125, w / 2 + .125, .125, .25, '8d949c'); v.box(-w / 2, -h, .125, w / 2, 0, .1875, bg); [v.box(a, -h, .125, a + .0625, 0, .25, FGO) for a in (-w / 2, w / 2 - .0625)]
    for k in range(int(w / .125)): x = -w / 2 + k * .125; v.box(x, -h, .125, x + .125, -h + abs(x + .0625) * .8, .25, None)
    if mo == 'dollar': dollar(v, 0, -h * .3, .1875, 'l:ffd25a', UU, 1); dollar(v, 0, -h * .5, .1875, 'l:ffd25a', UU, 1); dollar(v, 0, -h * .7, .1875, 'l:ffd25a', UU, 1)
    elif mo == 'auge':
      for j, row in enumerate(('00111111100', '01000000010', '10001110001', '10011011001', '10001110001', '01000000010', '00111111100')):
        for i, q in enumerate(row):
          if q == '1': [v.px((i - 5) * 2 + a, round(-h * .4 / UU) - j * 2 + b_, 3, 'l:ffe9c0') for a in (0, 1) for b_ in (0, 1)]
    else: v.box(-.5, -1.5, .1875, .5, -1.375, .25, 'fff6e0'); v.fn(-.4375, -1.375, .1875, .4375, -.9, .25, lambda x, y, z: 'fff6e0' if math.hypot(x, y + 1.375) < .42 else None); v.box(-.0625, -1.4, .1875, .0625, -.85, .3125, 'c46a14')
    put(n, v, bottom=True)
  for n, bg, rows in (('plakat_e', '8a1f1a', ('NACHTS', 'GILT', 'RUHE')), ('plakat_f', 'c46a14', ('OHNE', 'HELM', 'HAFT')), ('plakat_g', '23292f', ('WIR', 'HOLEN', 'DICH')), ('plakat_h', '1f5a3c', ('BELEG', 'DABEI', '')), ('plakat_i', '2f4a6e', ('MELDE', 'DEINEN', 'ONKEL')), ('plakat_j', '5a1f3c', ('LACHEN', 'KOSTET', 'EXTRA'))):
    v = V(UU, -1.75, 0, -.375, 1.75, 3.5, .375); [v.box(x, 0, -.125, x + .125, 3.25, 0, '5b616a') for x in (-1.25, 1.125)]; v.box(-1.5, 1, -.0625, 1.5, 3.25, .0625, '2b2f36'); v.box(-1.375, 1.125, .0625, 1.375, 3.125, .125, bg)
    put(n, v, *[text(t, 0, 2.6 - i * .55, .125, 'l:fff0b0', u=UU) for i, t in enumerate(rows) if t], bottom=True)
basis52()

# ---------- 5.3: Baustelle wächst, Kran in Teilen, Bauzaun, Kontrollposten, Schlagstock ----------
def bauhaus(st):   # Rohbau-Stufen 0 (Fundament) bis 9 (fertig); gleiche Grundfläche wie früher
  B1, B2, B3, C, CD, HO, HD = 'b0593a', '96482e', 'c46a48', 'bdb9b0', '9d9990', 'c99a5a', 'a87a42'; fertig = st >= 9; P1, P2 = 'e9dcc0', 'd8c8a4'
  v = V(.25, -6, 0, -8.25, 6, 13.75, .5); v.box(-5.75, 0, -7.75, 5.75, .25, -.25, CD)
  F = [((-4.5, -3), (-2.25, -.75), (.75, 2.25), (3, 4.5)) for _ in range(3)]; W = P1 if fertig else B1
  for f in range(3):
    y = .25 + 3 * f; h = 0 if st < 2 * f + 1 else 1.5 if st == 2 * f + 1 else 2.75
    if not h:
      if st == 2 * f:   # Bewehrung schaut aus der Decke
        for x in (-5.25, -2.75, 0, 2.5, 5): [v.box(x, y, z, x + .25, y + .75, z + .25, 'a4552f') for z in (-7.25, -.75)]
      break
    for x0, z0, x1, z1 in ((-5.5, -7.5, 5.5, -7), (-5.5, -1, 5.5, -.5), (-5.5, -7.5, -5, -.5), (5, -7.5, 5.5, -.5)): v.box(x0, y, z0, x1, y + h, z1, W)
    for x in (-2.75, 0, 2.5): v.box(x, y, -4.25, x + .5, y + h, -3.75, C)
    for a, b in F[f]:
      for z in (-7.5, -1): v.box(a, y + (.75 if h < 2 or f else .75), z, b, y + min(h, 2.25), z + .5, None); h > 2 and not fertig and v.box(a - .25, y + 2.25, z, b + .25, y + 2.5, z + .5, C)
    for a, b in ((-6, -4.75), (-3.25, -2)):
      for x in (-5.5, 5): v.box(x, y + .75, a, x + .5, y + min(h, 2.25), b, None)
    if f == 0: v.box(-.5, y, -1, .5, y + min(h, 2.25), -.5, None); h > 2 and not fertig and v.box(-.75, y + 2.25, -1, .75, y + 2.5, -.5, C)
    if h > 2: v.box(-5.5, y + 2.75, -7.5, 5.5, y + 3, -.5, C if not fertig else P2)
    if h < 2:
      for x in (-4.75, -1, 3.25): v.box(x, y, -3, x + 1, y + .75, -2, B3)   # Ziegelstapel
    if st >= 8:   # Fenster und Türen
      for a, b in F[f]:
        for z, zi in ((-7.25, -7.5), (-1, -.75)): v.box(a, y + .75, z, b, y + 2.25, z + .25, '5f86a4'); v.box((a + b) / 2 - .125, y + .75, z, (a + b) / 2 + .125, y + 2.25, z + .25, 'f7f5ee'); v.box(a, y + 1.5, z, b, y + 1.75, z + .25, 'f7f5ee')
      for a, b in ((-6, -4.75), (-3.25, -2)):
        for x in (-5.25, 5): v.box(x, y + .75, a, x + .25, y + 2.25, b, '5f86a4')
      if f == 0: v.box(-.5, y, -1, .5, y + 2.25, -.75, '2f6b52'); v.box(-.25, y + 1.25, -.75, .25, y + 2, -.75 + .25, None)
      if fertig:
        for a, b in F[f]: v.box(a - .25, y + .5, -.5, b + .25, y + .75, -.25, 'ffffff'); f and v.box(a, y + .75, -.5, b, y + 1, -.25, 'e0567a' if f == 1 else 'ffd84a')
  if fertig: v.box(-5.5, .25, -7.5, 5.5, .75, -7.25, '8d8478'); v.box(-5.75, .25, -.5, -.75, .75, -.25, '8d8478'); v.box(.75, .25, -.5, 5.75, .75, -.25, '8d8478'); v.box(-1, 2.75, -.5, 1, 3, .25, '2f6b52')
  if st >= 7:
    for z in np.arange(-7.75, 0, .25):
      h = 9.25 + (3.75 - abs(z + .125 + 4)) * .85; dachz = st >= 8
      if dachz: v.box(-6, max(9.25, h - .5), z, 6, h + .25, z + .25, ('a8402f' if int((z + 8) * 4) % 3 else '8c3325'))
      else: [v.box(x, max(9.25, h - .25), z, x + .25, h + .25, z + .25, HO) for x in np.arange(-5.5, 5.6, 1.25)]
      if dachz or st > 7: v.box(-5.5, 9.25, z, -5.25, max(9.25, h - .25), z + .25, W); v.box(5.25, 9.25, z, 5.5, max(9.25, h - .25), z + .25, W)
    if st == 7: v.box(-5.5, 12.25, -4.25, 5.75, 12.5, -3.75, HD); v.box(-5.5, 9.25, -7.5, 5.75, 9.5, -7.25, HD); v.box(-5.5, 9.25, -.75, 5.75, 9.5, -.5, HD); v.box(-.25, 12.5, -4.25, .25, 13.5, -3.75, '4f9a30')   # Richtkranz
    else: v.box(3, 11, -6, 4, 13.25, -5.25, B2)
  if not fertig: v.speck(B1, .15, B2, B3)
  put('rohbau_%d' % st, v, bottom=False)
for _s in range(10): bauhaus(_s)
def geruest():   # eine Etage Gerüst: Rohre, Bohlen, Geländer, Leiter
  v = V(.125, -6, 0, -.25, 6, 3.25, 1.25); R = '9aa3ac'
  for x in np.arange(-5.75, 5.8, 2.875): [v.box(x, 0, z, x + .125, 3, z + .125, R) for z in (0, .875)]
  v.box(-5.75, 2, 0, 5.875, 2.125, 1, 'c99a5a'); [v.box(x, 2, 0, x + .125, 2.125, 1, 'a87a42') for x in np.arange(-4.5, 5.5, 1.5)]
  for y in (2.5, 3): v.box(-5.75, y, .875, 5.875, y + .125, 1, 'e8b030')
  for k in range(8): v.box(-4.25 + k * .125, k * .25, .375, -3.875 + k * .125, k * .25 + .125, .625, R)
  for i in range(14): v.box(1 + i * .125, i * .125 + .125, .9375, 1.125 + i * .125, i * .125 + .25, 1.0, R); 
  put('geruest', v, bottom=True)
geruest()
def kran():
  Y, Y2, G = 'f6c62e', 'd9a51e', '8d949c'; v = V(.25, -1.5, 0, -1.5, 1.5, 20.5, 1.5); v.box(-1.25, 0, -1.25, 1.25, .5, 1.25, '9d9990'); [v.box(x, .5, z, x + .5, 1, z + .5, '7e848a') for x in (-1.25, .75) for z in (-1.25, .75)]
  for sx in (-.75, .5): [v.box(sx, .5, sz, sx + .25, 19.5, sz + .25, Y) for sz in (-.75, .5)]
  for k in range(76):
    t = k % 10; q = t if t < 5 else 9 - t; y = .5 + k * .25; p = -.5 + q * .25
    for sz in (-.75, .5): v.box(p, y, sz, p + .25, y + .25, sz + .25, Y2)
    for sx in (-.75, .5): v.box(sx, y, p, sx + .25, y + .25, p + .25, Y2)
  v.box(-1, 19.25, -1, 1, 19.75, 1, G); put('kran_mast', v, bottom=False)
  v = V(.25, -7, 0, -1.25, 12.75, 5, 1.25); v.box(-1, 0, -1, 1, .5, 1, Y); v.box(.5, 0, .75, 2, 1.75, 2, None)   # dreht sich um die Mastachse
  for x, y, z, a, b, c, q in ((.75, .25, -1.25, 2.25, .5, .25, 'c9ced4'), (.75, .5, -1.25, 2.25, 1.75, .25, 'f4f1ea'), (.75, 1.75, -1.25, 2.25, 2, .25, Y)): v.box(x, y, z, a, b, c, q)
  v.box(2, .75, -1, 2.25, 1.5, 0, GL); v.box(1, .75, -1.25, 1.75, 1.5, -1, GL)
  for z in (-.5, .25): v.box(-6.5, 2, z, 12.25, 2.25, z + .25, Y)
  v.box(-6, 3, -.25, 11, 3.25, .25, Y); v.box(-.25, .5, -.25, .25, 4.75, .25, Y); v.box(-.25, 4.75, -.25, .25, 5, .25, 'l:ff4a3a'); v.box(12, 2.25, -.25, 12.25, 2.5, .25, 'l:ff4a3a')
  for k in range(70): x = -6.25 + k * .25; t = k % 6; v.box(x, 2.25 + (t if t < 3 else 5 - t) * .25, -.25, x + .25, 2.5 + (t if t < 3 else 5 - t) * .25, .25, Y2)
  v.box(-6.5, .5, -.75, -4.75, 2, .75, G); v.box(-6.5, 1, -.75, -4.75, 1.25, .75, 'd8443a'); put('kran_arm', v, bottom=True)
  v = V(.125, -.75, -.5, -.75, .75, .25, .75); v.box(-.5, -.25, -.5, .5, 0, .5, '39414a'); [v.box(x, -.125, z, x + .25, .125, z + .125, '1c1f24') for x in (-.5, .25) for z in (-.625, .5)]; put('kran_katze', v, bottom=True)
  v = V(.0625, -.0625, 0, -.0625, .0625, 1, .0625); v.box(-.0625, 0, 0, 0, 1, .0625, '30343c'); put('kran_seil', v, ao=False, bottom=True)
  v = V(.0625, -.375, -1, -.375, .375, .25, .375); v.box(-.25, -.375, -.125, .25, 0, .125, Y); v.box(-.0625, -.5, -.0625, .0625, -.375, .0625, G); v.box(-.0625, -.8125, -.0625, .0625, -.5, .0625, G); v.box(-.25, -.875, -.0625, .0625, -.75, .0625, G); v.box(-.25, -.75, -.0625, -.125, -.625, .0625, G); put('kran_haken', v, bottom=True)
  def last(n, f, w, d):   # Last hängt an vier Ketten, Nullpunkt = Haken
    v = V(.125, -w - .25, -3, -d - .25, w + .25, 0, d + .25); H = 1.25
    for k in range(int(H * 8)):
      t = (k + 1) / (H * 8)
      for sx in (-1, 1): [v.box(sx * w * t - .0625, -(k + 1) * .125, sz * d * t - .0625, sx * w * t + .0625, -k * .125, sz * d * t + .0625, '4a5058') for sz in (-1, 1)]
    f(v, -H); put(n, v, bottom=True)
  last('last_ziegel', lambda v, y: [v.box(-.75, y - .125, -.5, .75, y, .5, 'a87a42'), v.fn(-.625, y, -.375, .625, y + .875, .375, lambda a, b, c: ('b0593a', 'c46a48', '96482e')[(int((a + 9) * 4) + int((b + 9) * 8) * 2 + int((c + 9) * 4)) % 3])], .75, .5)
  last('last_platte', lambda v, y: [v.box(-1.5, y - .25, -1, 1.5, y, 1, 'c6c2b8'), v.box(-1.5, y - .125, .875, 1.5, y, 1.125, '9d9990')], 1.375, .875)
  last('last_balken', lambda v, y: [v.box(-1.75, y - .5 + .25 * j, -.375 + .25 * i, 1.75, y - .25 + .25 * j, -.25 + .25 * i, 'c99a5a' if (i + j) % 2 else 'a87a42') for i in range(3) for j in range(2)], 1.25, .25)
  last('last_dach', lambda v, y: [v.box(-.75, y - .125, -.5, .75, y, .5, 'a87a42'), v.fn(-.625, y, -.375, .625, y + .625, .375, lambda a, b, c: 'a8402f' if int((a + 9) * 8) % 2 else '8c3325')], .75, .5)
kran()
def bauplatz():
  U = 1 / 16
  v = V(U, -1.625, 0, -.375, 1.625, 2.5, .375); R, D = 'aeb6be', '7e868e'   # Bauzaun: Gitterfeld in Betonfüßen
  for x in (-1.5625, 1.5): v.box(x, .125, -.0625, x + .0625, 2.25, 0, R)
  for y in (.25, 2.1875): v.box(-1.5625, y, -.0625, 1.5625, y + .0625, 0, R)
  for x in np.arange(-1.375, 1.5, .1875): v.box(x, .3125, -.0625, x + U, 2.1875, 0, D)
  for y in (.75, 1.25, 1.75): v.box(-1.5, y, -.0625, 1.5, y + U, 0, D)
  for x in (-1.5625, 1.3125): v.box(x, 0, -.3125, x + .25, .1875, .3125, '9d9990')
  put('bauzaun', v, bottom=False)
  v = V(U, -1.625, 0, -.375, 1.625, 2.75, .375)   # Zaunfeld mit Warnbrett, Lampe und Schild
  for x in (-1.5625, 1.5): v.box(x, .125, -.0625, x + .0625, 2.25, 0, R)
  for y in (.25, 2.1875): v.box(-1.5625, y, -.0625, 1.5625, y + .0625, 0, R)
  for x in np.arange(-1.375, 1.5, .1875): v.box(x, .3125, -.0625, x + U, 2.1875, 0, D)
  for x in (-1.5625, 1.3125): v.box(x, 0, -.3125, x + .25, .1875, .3125, '9d9990')
  v.fn(-1.5, .5, 0, 1.5, .8125, .0625, lambda x, y, z: 'd8443a' if ((x + y + 9) % .5) < .25 else 'f7f7f2'); v.box(-1.5, 2.25, -.125, -1.25, 2.5, .0625, 'ffb52e'); v.box(-1.4375, 2.3125, .0625, -1.3125, 2.4375, .125, 'l:ffd98a')
  put('bauzaun_s', v, text('BETRETEN', 0, 1.625, .0625, '1c1f24', 'ffd25a', u=1 / 26, pad=2), text('VERBOTEN', 0, 1.3125, .0625, '1c1f24', 'ffd25a', u=1 / 26, pad=2), bottom=False)
  v = V(U, -.25, 0, -.25, .25, 1.25, .25); v.box(-.25, 0, -.25, .25, .0625, .25, '30343c')   # Leitkegel
  for k in range(14): r = .1875 - k * .011; v.fn(-.25, .0625 + k * U, -.25, .25, .125 + k * U, .25, lambda x, y, z, r=r, k=k: ('ffffff' if k in (5, 6, 10, 11) else 'f2662e') if math.hypot(x, z) < r + .02 else None)
  put('kegel', v, bottom=False)
  v = V(U, -.5, 0, -.25, .5, 1.75, .25); v.box(-.375, 0, -.1875, .375, .125, .1875, '30343c'); v.fn(-.1875, .125, -.0625, .1875, 1.375, .0625, lambda x, y, z: 'd8443a' if ((x + y + 9) % .4375) < .22 else 'f7f7f2'); v.box(-.125, 1.375, -.125, .125, 1.625, .125, 'l:ffb52e'); put('bake', v, bottom=False)   # Warnbake
  v = V(.125, -1.5, 0, -1.5, 1.5, 1.75, 1.5); v.box(-1.125, 0, -1.25, .875, .125, -.25, 'a87a42'); v.fn(-1, .125, -1.125, .75, 1.125, -.375, lambda a, b, c: ('b0593a', 'c46a48', '96482e')[(int((a + 9) * 4) + int((b + 9) * 8) * 2 + int((c + 9) * 4)) % 3])
  for i in range(4): [v.box(-1.25, .25 * j, .125 + .25 * i, 1.25, .25 * j + .125 + .125, .25 + .25 * i, 'c99a5a' if (i + j) % 2 else 'b98a4c') for j in range(3)]
  put('bau_lager', v, bottom=False)
  v = V(U, -.75, 0, -.75, .75, 1.5, .75)   # Mischer: Gestell und Trommel (dreht sich)
  for x in (-.5, .4375): v.box(x, 0, -.4375, x + .0625, .75, -.375, 'd9632e'); v.box(x, 0, .375, x + .0625, .75, .4375, 'd9632e'); v.box(x, .6875, -.4375, x + .0625, .75, .4375, 'd9632e')
  v.box(-.5, .1875, -.4375, .5, .25, -.375, 'd9632e'); v.box(.4375, .5, -.1875, .6875, .9375, .1875, 'f2762e'); v.fn(-.625, 0, .25, -.5, .375, .6875, lambda x, y, z: '1c1f24' if math.hypot(y - .1875, z - .46875) < .19 else None); v.fn(.5, 0, .25, .625, .375, .6875, lambda x, y, z: '1c1f24' if math.hypot(y - .1875, z - .46875) < .19 else None); put('mischer', v, bottom=False)
  v = V(U, -.5, -.5, -.5, .5, .5, .625); v.fn(-.5, -.5, -.4375, .5, .5, .5625, lambda x, y, z: (lambda q, R0: ('ffd25a' if int((math.atan2(y, x) + 3.2) * 3 / math.pi) % 3 == 0 else 'f2762e') if R0 - .13 < q < R0 or (z < -.375 and q < R0) else None)(math.hypot(x, y), .375 if z < 0 else .42 - z * .3)); put('mischer_t', v, bottom=True)
  v = V(.125, -.75, 0, -.75, .75, 2.75, .75); v.box(-.5, 0, -.5, .5, 2.25, .5, '3f8fd0'); v.box(-.625, 2.25, -.625, .625, 2.5, .625, 'eef2f6'); v.box(-.375, .125, .5, .375, 2, .625, '5fa8e0'); v.box(.125, 1, .625, .25, 1.125, .75, '30343c'); v.box(-.125, 1.625, .625, .125, 1.875, .75, 'ffffff'); put('dixi', v, bottom=False)
  # Kontrollposten: Betonblöcke, Schlagbaum, Stacheldraht, Blinklampen
  v = V(U, -1.75, 0, -.5, 1.75, 2.0, .5)
  for x0 in (-1.6875, .5625):
    for y in np.arange(0, .8125, U): w = .4375 if y < .1875 else .4375 - (y - .1875) * .55 if y < .5 else .22; v.box(x0, y, -w, x0 + 1.125, y + U, w, 'c2c0b8' if y < .625 else 'b2b0a8')
    v.fn(x0, .25, -.5, x0 + 1.125, .4375, .5, lambda x, y, z: None); v.box(x0 + .25, .8125, -.0625, x0 + .375, 1.0, .0625, '5b616a'); v.box(x0 + .75, .8125, -.0625, x0 + .875, 1.0, .0625, '5b616a')
    draht(v, x0, x0 + 1.125, 1.1, .16, .375)
  for k in range(9): v.box(-.5625 + k * .125, .6875, -.0625, -.4375 + k * .125, .8125, .0625, 'd8443a' if k % 2 else 'f7f7f2')
  for x in (-1.6875, 1.5): v.box(x, .8125, -.125, x + .1875, 1.0625, .125, '30343c'); v.box(x, 1.0625, -.125, x + .1875, 1.25, .125, 'l:ffb52e')
  v.box(-.0625, .8125, -.0625, .0625, 1.1875, 0, '5b616a'); v.fn(-.4375, 1.0625, -.0625, .4375, 1.9375, .0625, lambda x, y, z: (lambda q: 'c2382c' if q < .36 else 'f7f7f2' if q < .42 else None)(max(abs(x), abs(y - 1.5), (abs(x) + abs(y - 1.5)) * .72)))
  put('sperre', v, text('HALT', 0, 1.42, .0625, 'ffffff', u=1 / 30, pad=0), bottom=False)
  v = V(U, -.75, 0, -.75, .75, 1.375, .75)   # Panzerigel
  for t in np.arange(-1, 1.01, .04):
    for dx, dy, dz in ((1, 1, .1), (-1, 1, .35), (.1, 1, -1)): n = math.sqrt(dx * dx + dy * dy + dz * dz); x, y, z = dx * t / n * .85, .55 + dy * t / n * .75, dz * t / n * .85; v.box(x - .0625, max(0, y - .0625), z - .0625, x + .0625, max(.0625, y + .0625), z + .0625, '6a5148' if int((t + 2) * 9) % 5 else '8a6a58')
  put('igel', v, bottom=False)
  # Schlagstock und Helm mit Visier für die Greiftrupps
  PX('p_knueppel', -2, -18, -2, 2, 4, 5, lambda b, v: [b(-1, -17, -1, 1, 3, 1, '1c2024'), b(-1, -4, -1, 1, 0, 1, '3b434c'), b(-1, -4, 1, 1, -3, 4, '1c2024'), b(-1, -17, -1, 1, -16, 1, 'ffd25a')], U=1 / 22)
  def helm(b, v): b(-5, 3, -5, 5, 11, 5, '23282c'); b(-4, 11, -4, 4, 12, 4, '2e353b'); b(-5, 0, -5, 5, 3, -3, '1a1e22'); b(-6, 1, -3, -5, 6, 1, '1a1e22'); b(5, 1, -3, 6, 6, 1, '1a1e22'); b(-6, 7, -6, 6, 8, 6, FGO); b(-5, 2, 5, 5, 7, 6, '3f6f78'); b(-4, 5, 6, 0, 6, 7, 'a8dfe8'); b(-1, 9, 5, 1, 11, 6, FGO)
  PX('p_helm_greif', -6, 0, -6, 6, 12, 7, helm)
bauplatz()

# ---------- 5.4: Hund in Teilen (Rumpf, Kopf, Bein, Rute), Schaufel ----------
def hund54():
  PX('hund_k', -3, 3, -6, 4, 9, 6, lambda b, v: [b(-2, 4, -5, 3, 8, 5, 't1'), b(-2, 4, -5, 3, 5, 5, 't1:d8'), b(-1, 8, -4, 2, 9, 4, 't1:e8'), b(-2, 5, 4, 3, 9, 5, 'd8443a'), b(0, 4, 5, 1, 5, 6, 'ffd25a')])
  PX('hund_kopf', -4, -2, -1, 4, 7, 8, lambda b, v: [b(-3, -1, -1, 2, 4, 4, 't1'), b(-2, -1, 4, 1, 1, 6, 'f2e2c8'), b(-1, 1, 5, 0, 2, 6, '1d1f26'), b(-2, 2, 3, -1, 3, 5, '1d1f26'), b(0, 2, 3, 1, 3, 5, '1d1f26'), b(-4, 1, 0, -3, 5, 2, 't1:b0'), b(2, 1, 0, 3, 5, 2, 't1:b0'), b(-1, -2, 4, 0, -1, 6, 'e8707a')])
  PX('hund_bein', -1, -4, -1, 1, 1, 2, lambda b, v: [b(-1, -4, -1, 1, 1, 1, 't1:d8'), b(-1, -4, -1, 1, -3, 2, 'f2e2c8')])
  PX('hund_rute', -1, 0, -4, 1, 5, 1, lambda b, v: [b(-1, 0, -2, 0, 2, 0, 't1:c8'), b(-1, 1, -3, 0, 4, -2, 't1:c8'), b(-1, 4, -3, 0, 5, -2, 'f2e2c8')])
  PX('p_schaufel', -3, -26, -2, 3, 4, 2, lambda b, v: [b(-1, -18, 0, 0, 3, 1, '8a5a36'), b(-2, 2, 0, 1, 3, 1, '6a4326'), b(-3, -25, 0, 2, -18, 1, '8d949c'), b(-2, -26, 0, 1, -25, 1, 'aab2bc')], U=1 / 18)
hund54()

# ---------- 5.4: Rock in A-Form: Vorder- und Rückenbahn schwingen mit den Beinen, darunter ein Unterrock (Bund = y 0) ----------
def rock54():
  def teil(name, innen, zv):   # innen: so viele Pixel schmaler; zv: 0 ganz, 1 vorn, -1 hinten
    def f(b, v):
      for y in range(-15, 1):
        h = min(14, max(0, -y)); w = 9 + round(h * .28) - innen; t = 5 + round(h * .25) - innen
        for x in range(-w, w):
          for z in range(-t, t):
            e = x in (-w, w - 1) or z in (-t, t - 1)
            if not e and y < -1 or (x in (-w, w - 1) and z in (-t, t - 1)): continue   # Ecken abgerundet
            if zv > 0 and z < -2 or zv < 0 and z > 1: continue
            falte = (x if z in (-t, t - 1) else z) % 5 == 0
            b(x, y, z, x + 1, y + 1, z + 1, ('ffffff' if y == -14 and not innen else 't1:b8' if innen else 't1:c4' if falte and y < -2 else 't1:e8' if y > -2 else 't1') if y > -15 else ('t1:c8'))
    PX(name, -14, -15, -10, 14, 1, 10, f, U=1 / 32, ao=False)
  teil('p_rock_v', 0, 1); teil('p_rock_h', 0, -1); teil('p_rock', 1, 0)
rock54()

# ---------- 5.5: Tierwelt (Rumpf _k, Kopf _h mit Gelenk, Bein _b, Schwanz _s; _f = alles in einem für die Ferne) ----------
def tiere55():
  def rund(b, x0, y0, z0, x1, y1, z1, c, r=1):   # Quader mit gebrochenen Kanten
    b(x0 + r, y0, z0 + r, x1 - r, y1, z1 - r, c); b(x0, y0 + r, z0 + r, x1, y1 - r, z1 - r, c); b(x0 + r, y0 + r, z0, x1 - r, y1 - r, z1, c)
  def tier(name, U, rumpf, kopf, kp, bein, beine, bh, rute, rp):
    B = 22
    PX(name + '_k', -B, 0, -B, B, B * 2, B, lambda b, v: rumpf(b), U=U); PX(name + '_h', -B, -B, -B, B, B, B, lambda b, v: kopf(b), U=U); PX(name + '_b', -4, -B, -4, 4, 2, 4, lambda b, v: bein(b), U=U)
    if rute: PX(name + '_s', -4, -B, -B, 4, B, 4, lambda b, v: rute(b), U=U)
    def ganz(b, v):
      o = lambda dx, dy, dz: (lambda a, c, d, e, g, h, q: b(a + dx, c + dy, d + dz, e + dx, g + dy, h + dz, q)); rumpf(b); kopf(o(0, *kp)); [bein(o(x, bh, z)) for x, z in beine]
      if rute: rute(o(0, *rp))
    PX(name + '_f', -B, 0, -B, B, B * 2 + 6, B * 2, ganz, U=U)
  U = 1 / 16
  # Kuh: t1 Fell, t2 Flecken
  def kuh_k(b, kalb=False):
    rund(b, -5, 11, -13, 5, 22, 12, 't1'); b(-4, 21, -11, 4, 23, 8, 't1'); rund(b, -5, 10, -6, 5, 13, 6, 't1:e8')
    for x0, x1 in ((-5, -4), (4, 5)): b(x0, 14, -10, x1, 20, -3, 't2'); b(x0, 12, -8, x1, 15, -5, 't2'); b(x0, 16, 3, x1, 21, 9, 't2'); b(x0, 14, 5, x1, 17, 8, 't2')
    b(-4, 22, -8, 4, 23, -2, 't2'); b(-2, 22, 3, 4, 23, 7, 't2'); b(-4, 21, -10, 4, 22, -3, 't2')
    if kalb: return   # Kälber haben noch kein Euter
    b(-3, 9, -8, 3, 11, -3, 'f0a8a8'); [b(x, 8, z, x + 1, 9, z + 1, 'e08c8c') for x in (-2, 1) for z in (-7, -5)]
  def kuh_h(b, kalb=False):
    b(-3, -5, -3, 3, 4, 3, 't1'); b(-2, -4, 2, 2, 3, 6, 't1'); rund(b, -3, -2, 5, 3, 5, 13, 't1'); b(-1, 0, 13, 1, 5, 14, 'ffffff') if False else None
    b(-3, 1, 5, -1, 5, 10, 't2'); b(1, 1, 5, 3, 5, 10, 't2'); b(-1, 4, 6, 1, 5, 12, 'f4efe6'); b(-3, -2, 12, 3, 2, 15, 'f0b4a8'); b(-2, 0, 15, -1, 1, 16, '7a4a44'); b(1, 0, 15, 2, 1, 16, '7a4a44'); b(-2, -2, 14, 2, -1, 15, 'c98a80')
    for sx in (-4, 3): b(sx, 2, 8, sx + 1, 4, 10, '1d1f26'); b(sx, 3, 9, sx + 1, 4, 10, 'ffffff')
    b(-7, 3, 5, -3, 5, 7, 't2'); b(3, 3, 5, 7, 5, 7, 't2'); b(-6, 3, 7, -4, 4, 8, 'f0b4a8'); b(4, 3, 7, 6, 4, 8, 'f0b4a8')
    if kalb: return   # … und keine Hörner und keine Glocke
    for q in (-1, 1): x = -4 if q < 0 else 3; b(x, 5, 6, x + 1, 7, 7, 'efe6cc'); b(x + q, 7, 6, x + q + 1, 9, 7, 'd8caa4')
    b(-3, -6, 0, 3, -5, 3, '8a4a2a'); b(-1, -9, 1, 1, -6, 3, 'f2c23a'); b(-1, -10, 1, 1, -9, 3, 'c99a20')
  def kuh_b(b): b(-1, -9, -1, 2, 1, 2, 't1:e0'); b(-1, -11, -1, 2, -9, 2, '4a4038'); b(-1, -6, -2, 2, -4, 2, 't1:d0')
  def kuh_s(b): b(0, -9, -1, 1, 1, 0, 't1:e0'); b(-1, -12, -2, 2, -9, 1, 't2')
  tier('kuh', U, kuh_k, kuh_h, (20, 11), kuh_b, ((-4, 8), (2, 8), (-4, -11), (2, -11)), 11, kuh_s, (21, -13))
  tier('kalb', U, lambda b: kuh_k(b, True), lambda b: kuh_h(b, True), (20, 11), kuh_b, ((-4, 8), (2, 8), (-4, -11), (2, -11)), 11, kuh_s, (21, -13))
  # Schaf: Wolle in Büscheln, dunkles Gesicht (t2)
  rs = random.Random(55); W1, W2, W3 = 'f6f2e8', 'e6dfd0', 'fffdf6'
  locken = [(rs.randrange(-5, 4), rs.randrange(7, 15), rs.randrange(-8, 7)) for _ in range(90)]
  def schaf_k(b):
    rund(b, -5, 6, -8, 5, 16, 8, 't1', 2); b(-4, 15, -6, 4, 17, 6, 't1')
    for i, (x, y, z) in enumerate(locken):
      c = 't1:ec' if i % 3 else 't1:dc'
      if i % 3 == 0: b(-6, y, z, -5, y + 2, z + 2, c) if abs(z) < 6 and 8 < y < 14 else None; b(5, y - 1, z, 6, y + 1, z + 2, c) if abs(z) < 6 and 8 < y < 14 else None
      elif i % 3 == 1: b(x, 17, z, x + 2, 18, z + 2, 't1') if abs(z) < 5 and -4 <= x < 3 else None
      else: b(x, y, -9, x + 2, y + 2, -8, c) if -3 <= x < 2 and 8 < y < 13 else None
    b(-1, 11, -11, 2, 14, -8, 't1:ec')
  def schaf_h(b):
    b(-3, -2, -2, 3, 4, 2, 't1'); rund(b, -2, -2, 1, 3, 4, 8, 't2'); b(-3, 3, 0, 4, 6, 5, 't1'); b(-2, 5, 1, 3, 7, 4, 't1:f4'); b(-1, -2, 7, 2, 0, 9, 't2:c8'); b(-1, -1, 9, 0, 0, 10, '14100e') if False else None
    for sx in (-3, 3): b(sx, 1, 4, sx + 1, 3, 6, 'ffffff'); b(sx, 1, 5, sx + 1, 2, 6, '14100e')
    b(-6, 1, 1, -2, 3, 3, 't2'); b(3, 1, 1, 7, 3, 3, 't2')
  def schaf_b(b): b(-1, -5, -1, 1, 1, 1, 't2'); b(-1, -6, -1, 1, -5, 1, '1a1614')
  tier('schaf', U, schaf_k, schaf_h, (12, 7), schaf_b, ((-3, 5), (3, 5), (-3, -5), (3, -5)), 6, None, None)
  # Pferd: t1 Fell, t2 Mähne und Schweif, t3 Socken/Blesse
  def pferd_k(b): rund(b, -4, 14, -12, 4, 24, 11, 't1'); rund(b, -4, 15, 5, 4, 26, 11, 't1'); rund(b, -4, 15, -13, 4, 25, -5, 't1'); b(-3, 13, -7, 3, 15, 6, 't1:dc'); b(-1, 25, 5, 1, 26, 10, 't2')
  def pferd_h(b):
    for i in range(11): b(-2, -4 + i, -2 + i // 2, 2, -2 + i, 5 + i // 2 - i // 5, 't1'); b(-1, -2 + i, -4 + i // 2, 1, 1 + i, -1 + i // 2, 't2')
    rund(b, -3, 6, 3, 3, 12, 10, 't1'); b(-2, 5, 9, 2, 10, 17, 't1'); b(-2, 5, 14, 2, 9, 18, 't1:c8'); b(-1, 10, 8, 1, 11, 15, 't3'); b(-1, 9, 15, 1, 10, 17, 't3'); b(-1, 11, 2, 1, 14, 9, 't2')
    for sx in (-3, 1): b(sx, 12, 4, sx + 2, 15, 6, 't1:e0')
    for sx in (-4, 3): b(sx, 9, 7, sx + 1, 11, 9, '17130f'); b(sx, 10, 8, sx + 1, 11, 9, 'ffffff')
    for sx in (-3, 2): b(sx, 7, 17, sx + 1, 8, 18, '2a1c16'); b(sx, 6, 5, sx + 1, 7, 13, '8a3a24')
    b(-3, 6, 12, 3, 7, 13, '8a3a24')
  def pferd_b(b): b(-1, -11, -1, 2, 1, 2, 't1:e4'); b(-1, -5, -2, 2, 1, 2, 't1'); b(-1, -13, -1, 2, -9, 2, 't3'); b(-1, -14, -1, 2, -12, 3, '3a302a')
  def pferd_s(b): b(-1, -3, -3, 1, 1, 0, 't2'); b(-1, -11, -4, 2, -2, -1, 't2'); b(0, -13, -4, 1, -11, -2, 't2:d0')
  tier('pferd', U, pferd_k, pferd_h, (22, 9), pferd_b, ((-3, 7), (2, 7), (-3, -10), (2, -10)), 14, pferd_s, (24, -12))
  # Reh: t1 Fell
  def kitz_k(b): reh_k(b); [b(x, y, z, x + 1, y + 1, z + 1, 'f4e4c4') for x in (-3, 2) for y, o in ((15, 0), (13, 1)) for z in (-5 + o, -2 + o, 1 + o, 4)]; [b(x, 16, z, x + 1, 17, z + 1, 'f4e4c4') for x in (-2, 1) for z in (-4, -1, 2)]   # nur Kitze sind gepunktet
  def reh_k(b): rund(b, -3, 10, -8, 3, 17, 7, 't1'); b(-2, 9, -5, 2, 11, 5, 'e2c39a'); b(-2, 11, -9, 2, 16, -8, 'f7f0e2')
  def reh_h(b, bock=False):
    b(-1, -4, -1, 2, 6, 3, 't1'); b(-1, 1, 0, 2, 7, 4, 't1'); b(-2, 5, 1, 3, 10, 6, 't1'); b(-1, 5, 6, 2, 8, 10, 't1:e8'); b(-1, 5, 9, 2, 7, 11, 'f0e4cc'); b(0, 6, 11, 1, 7, 12, '17130f')
    for sx in (-3, 3): b(sx, 7, 4, sx + 1, 9, 6, '17130f'); b(sx, 8, 5, sx + 1, 9, 6, 'ffffff')
    b(-5, 9, 1, -2, 12, 3, 't1:d8'); b(3, 9, 1, 6, 12, 3, 't1:d8'); b(-4, 9, 3, -2, 11, 4, 'f0dcc4'); b(3, 9, 3, 5, 11, 4, 'f0dcc4')
    if bock:
      for q, x in ((-1, -2), (1, 2)): b(x, 10, 3, x + 1, 17, 4, 'cdb68a'); b(x + q, 13, 3, x + q + 1, 15, 4, 'cdb68a'); b(x + q, 16, 3, x + q + 1, 19, 4, 'e2d2ac'); b(x, 14, 4, x + 1, 15, 6, 'e2d2ac')
  def reh_b(b): b(-1, -4, -1, 1, 1, 2, 't1'); b(-1, -9, 0, 1, -3, 1, 't1:d8'); b(-1, -10, -1, 1, -9, 1, '2a211b')
  tier('reh', U, reh_k, reh_h, (14, 5), reh_b, ((-2, 4), (2, 4), (-2, -7), (2, -7)), 10, None, None); tier('kitz', U, kitz_k, reh_h, (14, 5), reh_b, ((-2, 4), (2, 4), (-2, -7), (2, -7)), 10, None, None); PX('reh_h2', -22, -22, -22, 22, 22, 22, lambda b, v: reh_h(b, True), U=U)
  # Katze: t1 Fell, t2 Streifen
  def katze_k(b): rund(b, -3, 4, -7, 3, 10, 6, 't1'); [b(-3, 7, z, 3, 10, z + 1, 't2') or b(-2, 9, z, 2, 10, z + 1, 't2') for z in (-5, -2, 1)]; b(-2, 4, -4, 2, 5, 4, 'f4ece0'); b(-1, 5, 6, 1, 8, 7, 'f4ece0')
  def katze_h(b):
    rund(b, -4, -3, 0, 4, 4, 6, 't1'); b(-2, -3, 6, 2, 0, 7, 'f4ece0'); b(-1, -1, 7, 1, 0, 8, 'e8787a')
    for q, x in ((-1, -4), (1, 2)): b(x, 4, 1, x + 2, 6, 3, 't1'); b(x + (q > 0), 6, 1, x + 1 + (q > 0), 7, 2, 't1'); b(x, 4, 3, x + 2, 5, 4, 'f0a8a8')
    for x in (-3, 1): b(x, 0, 6, x + 2, 2, 7, '8fdc5a'); b(x + (x < 0), 0, 6, x + 1 + (x < 0), 2, 7, '14160f')
    [b(x, 3, 2, x + 1, 4, 6, 't2') for x in (-2, 0)]
  def katze_b(b): b(-1, -4, -1, 1, 1, 1, 't1'); b(-1, -4, -1, 1, -3, 2, 'f4ece0')
  def katze_s(b): b(-1, 0, -5, 1, 2, 0, 't1'); b(-1, 1, -7, 1, 8, -5, 't1'); b(-1, 6, -7, 1, 8, -5, 't2'); b(-1, 8, -6, 1, 10, -4, 't1'); b(-1, 3, -7, 1, 4, -5, 't2')
  tier('katze', 1 / 22, katze_k, katze_h, (9, 5), katze_b, ((-2, 4), (2, 4), (-2, -5), (2, -5)), 4, katze_s, (8, -6))
  PX('ratte', -4, 0, -8, 4, 8, 10, lambda b, v: [rund(b, -3, 1, -6, 3, 6, 3, 't1'), b(-2, 1, 3, 2, 5, 6, 't1'), b(-1, 1, 6, 1, 3, 8, 't1:e0'), b(-1, 2, 8, 1, 3, 9, 'f08a8a'), b(-4, 4, 2, -2, 7, 3, 'f0a8a0'), b(2, 4, 2, 4, 7, 3, 'f0a8a0'), b(-3, 3, 4, -2, 4, 5, '120e0c'), b(2, 3, 4, 3, 4, 5, '120e0c'), b(-1, 1, 7, 1, 2, 8, 'fffef4')] + [b(x, 0, z, x + 1, 1, z + 2, 'f0a8a0') for x in (-3, 2) for z in (-5, 1)], U=1 / 26)
  PX('ratte_s', -2, 0, -12, 2, 5, 1, lambda b, v: [b(0, 0, -5, 1, 1, 0, 'e89a92'), b(0, 0, -9, 1, 1, -5, 'e08c84'), b(0, 1, -12, 1, 2, -9, 'd87e78')], U=1 / 26)
  def fluegel(q):
    def f(b, v):
      P = ('0012222', '0112332', '1122332', '1123322', '0112211', '0011220', '0012321', '0012221', '0001110')   # Muster eines Flügels, Zeile = z
      for j, row in enumerate(P):
        for i, c in enumerate(row):
          if c != '0': x = i if q > 0 else -i - 1; b(x, 0, 4 - j, x + 1, 1, 5 - j, {'1': '1c1814', '2': 't1', '3': 't2'}[c])
      if q > 0: b(-1, -1, -3, 1, 1, 4, '1c1814'); b(-1, 1, 4, 0, 2, 6, '1c1814'); b(0, 1, 4, 1, 2, 6, '1c1814')
    return f
  PX('falter_r', -8, -1, -5, 8, 3, 7, fluegel(1), U=1 / 24); PX('falter_l', -8, -1, -5, 8, 3, 7, fluegel(-1), U=1 / 24)
  # Weide: Zaun (3 Blöcke), Tor, Tränke, Heuraufe, Unterstand, Heu zum Tragen, Eimer, Bürste
  H1, H2, H3 = '9a6b42', '80552f', 'b5844f'
  def zaun(b, v): b(-25, 0, -2, -22, 19, 1, H2); b(-25, 19, -2, -22, 20, 1, H1); b(-1, 0, -2, 2, 18, 1, H2); b(-24, 13, 0, 24, 16, 2, H1); b(-24, 6, 0, 24, 9, 2, H3); b(-24, 15, 0, 24, 16, 2, H3)
  PX('wz_zaun', -26, 0, -3, 25, 21, 3, zaun)
  def tor(b, v):
    for x in (-24, 21): b(x, 0, -2, x + 3, 40, 1, H2)
    b(-26, 38, -2, 26, 42, 1, H1); b(-20, 5, -1, 20, 8, 1, 'c9ced4'); b(-20, 15, -1, 20, 18, 1, 'c9ced4'); [b(x, 5, -1, x + 2, 18, 1, 'aab2bc') for x in (-20, -7, 5, 18)]; [b(-19 + i * 3, 8 + i * 7 // 12, 0, -15 + i * 3, 9 + i * 7 // 12, 1, 'aab2bc') for i in range(12)]
  PX('wz_tor', -27, 0, -3, 27, 43, 3, tor)
  PX('wz_trog', -18, 0, -7, 18, 12, 7, lambda b, v: [b(-17, 2, -6, 17, 11, 6, '8d949c'), b(-16, 4, -5, 16, 11, 5, None), b(-16, 4, -5, 16, 9, 5, '6fc3ea'), b(-12, 9, -2, -6, 10, 0, 'c8ecfa'), b(4, 9, 1, 11, 10, 3, 'c8ecfa')] + [b(x, 0, z, x + 3, 2, z + 3, '6b727b') for x in (-15, 12) for z in (-5, 2)])
  hr = random.Random(9)
  def heu(b, x0, y0, z0, x1, y1, z1, n):
    b(x0, y0, z0, x1, y1, z1, 'd9b64e')
    for _ in range(n): x, z, y = hr.randrange(x0 - 1, x1), hr.randrange(z0 - 1, z1), hr.randrange(y0, y1 + 1); b(x, y, z, x + hr.choice((1, 3)), y + 1, z + 1, hr.choice(('f0d272', 'c49c36', 'e6c45c', 'a8b45a')))
  PX('wz_raufe', -20, 0, -9, 20, 24, 9, lambda b, v: [b(-18, 0, -7, -16, 18, -5, H2), b(16, 0, -7, 18, 18, -5, H2), b(-18, 0, 5, -16, 18, 7, H2), b(16, 0, 5, 18, 18, 7, H2), b(-18, 8, -7, 18, 9, 7, H1), b(-18, 16, -7, 18, 18, -6, H3), b(-18, 16, 6, 18, 18, 7, H3)] + [b(x, 9, z, x + 1, 16, z + 1, H2) for x in range(-14, 16, 5) for z in (-7, 6)])
  PX('wz_heu', -17, 0, -7, 17, 14, 7, lambda b, v: heu(b, -15, 0, -5, 15, 9, 5, 170) or heu(b, -9, 9, -3, 9, 12, 3, 50))
  PX('p_heu', -8, 0, -6, 8, 9, 6, lambda b, v: heu(b, -5, 0, -4, 5, 6, 4, 60))
  PX('p_eimer', -4, -12, -4, 4, 1, 4, lambda b, v: [b(-3, -11, -3, 3, -4, 3, 'aab2bc'), b(-2, -10, -2, 2, -4, 2, None), b(-2, -10, -2, 2, -5, 2, '6fc3ea'), b(-3, -4, 0, -2, 0, 1, '5b616a'), b(2, -4, 0, 3, 0, 1, '5b616a'), b(-3, -1, 0, 3, 0, 1, '5b616a')])
  PX('p_buerste', -2, -11, -1, 3, -8, 5, lambda b, v: [b(-1, -10, -1, 2, -9, 4, H1), b(-1, -11, -1, 2, -10, 4, '3a302a')])
  PX('p_strohhut', -8, 5, -8, 8, 13, 8, lambda b, v: [b(-8, 7, -8, 8, 8, 8, 'e6c86a'), rund(b, -5, 7, -5, 5, 12, 5, 'f0d47a'), b(-5, 8, -5, 5, 9, 5, 'b8412e'), b(-8, 7, -8, -7, 8, -7, None), b(7, 7, 7, 8, 8, 8, None), b(-8, 7, 7, -7, 8, 8, None), b(7, 7, -8, 8, 8, -7, None)])
  U2 = .125; v = V(U2, -4, 0, -3, 4, 4.5, 3)   # Unterstand: hinten und an den Seiten zu, vorn (+z) offen
  v.box(-3.75, 0, -2.25, 3.75, 3, -2, '9a6b42'); v.box(-3.75, 0, -2.25, -3.5, 3, 1, '8a5d38'); v.box(3.5, 0, -2.25, 3.75, 3, 1, '8a5d38')
  for x in np.arange(-3.75, 3.75, .5): v.box(x, 0, -2.375, x + .125, 3, -2.25, '80552f')
  for x in (-3.75, -.125, 3.5): v.box(x, 0, 1.5, x + .25, 3.25, 1.75, '6e4726')
  for i in range(18): z = -2.625 + i * .25; h = 3 + i * .0625; v.box(-4, h, z, 4, h + .25, z + .25, '7b3b30' if i % 4 else '6a3028')
  v.box(-3.5, 0, -2, 3.5, .125, 1, 'd9b64e'); put('wz_stall', v, bottom=True)
tiere55()

# ---------- 7.1: Ämter mit drei begehbaren Etagen, Treppenhaus und Aufzug ----------
# Böden liegen bei .25 / 3.25 / 6.25. Treppenhaus hinten rechts (x 3.5…6.125, z −8.625…−5.25), Aufzugschacht daneben (x 1.75…3.375, z −8.625…−7.125).
ETAGE = (.25, 3.25, 6.25)
def amt_huelle(name, wall, trim, inn, boden, sign, sbg):   # Außenwände, Decken, Treppen, Schacht; Vorderwand (_f) und Dach (_d) getrennt
  W, D, H = 13, 9, 9.5; tw = 'f4f1ea'
  v = V(.25, -W / 2 - 1, 0, -D - 1, W / 2 + 1, H + 1, 2.5)
  for a, b, c, d in ((-W / 2, -D, W / 2, -D + .25), (-W / 2, -D, -W / 2 + .25, 0), (W / 2 - .25, -D, W / 2, 0)): v.box(a, 0, b, c, H, d, wall)
  v.speck(wall, .05, mul(wall, .93), mul(wall, 1.05))
  for a, b, c, d in ((-W / 2, -D, W / 2, -D + .25), (-W / 2, -D, -W / 2 + .25, 0), (W / 2 - .25, -D, W / 2, 0)): v.box(a, 0, b, c, .5, d, mul(trim, .7))
  for f in (1, 2):
    for a, b, c, d in ((-W / 2, -D, W / 2, -D + .25), (-W / 2, -D, -W / 2 + .25, 0), (W / 2 - .25, -D, W / 2, 0)): v.box(a, f * 3 + .25, b, c, f * 3 + .5, d, trim)
  sides(v, W, D, 3, 3, 1, 3, frame=trim); v.box(-5.25, 6.5, -D, -3, 9, -D + .25, wall); v.box(-5.25, 6.5, -D + .25, -3, 9, -D + 1, None)   # hinter der Leinwand kein Fenster
  v.box(-3, 0, .25, 3, .25, 1.5, 'c9c4b8'); v.box(-W / 2, 0, -.25, W / 2, .25, .25, '8b877f')
  for x in (-2.75, -1.5, 1.25, 2.5): v.box(x, .25, 1, x + .5, 2.75, 1.5, 'f4f1ea')
  v.box(-3.25, 2.75, .25, 3.25, 3.25, 1.75, trim)
  # innen: feines Gitter
  i = V(.125, -W / 2, 0, -D, W / 2, H, 0); X0, X1, Z0, Z1 = -6.25, 6.25, -8.75, -.25
  for f, y in enumerate(ETAGE):
    i.box(X0, y - .25, Z0, X1, y - .125, Z1, 'f1efe8' if f else '8b877f'); i.box(X0, y - .125, Z0, X1, y, Z1, boden[f])
    if f != 1:
      for q in range(25): i.box(X0 + q * .5, y - .125, Z0, X0 + q * .5 + .125, y, Z1, mul(boden[f], .9))
  for a, b, c, d in ((X0, Z0, X1, Z0 + .125), (X0, Z0, X0 + .125, Z1), (X1 - .125, Z0, X1, Z1)):
    for f, y in enumerate(ETAGE): i.box(a, y, b, c, y + 2.75, d, inn[f]); i.box(a, y, b, c, y + .25, d, mul(inn[f], .72))
  # Treppenhaus
  for y in ETAGE[1:]: i.box(3.5, y - .25, -8.625, 6.125, y, -5.25, None)
  for y in ETAGE: i.box(3.375, y - .25, -8.625, 3.5, y + 2.75, -5.25, 'e8e4da')
  for f in (0, 1):
    y = ETAGE[f]
    for k in range(6):
      t = y + .25 * (k + 1); z = -5.25 - .375 * k; i.box(3.5, y if f == 0 else t - .5, z - .375, 4.75, t, z, 'b9b2a4'); i.box(3.5, t - .125, z - .375, 4.75, t, z, 'd8d2c4'); i.box(4.75, t - .25, z - .375, 4.875, t + .875, z, '5b616a'); i.box(4.75, t + .75, z - .375, 4.875, t + .875, z, 'c98a3a')
      t = y + 1.5 + .25 * (k + 1); z = -7.5 + .375 * k; i.box(4.875, y if f == 0 else t - .5, z, 6.125, t, z + .375, 'b9b2a4'); i.box(4.875, t - .125, z, 6.125, t, z + .375, 'd8d2c4')
      i.box(4.75, max(t - .5, y), z, 4.875, t + .875, z + .375, '5b616a'); i.box(4.75, t + .75, z, 4.875, t + .875, z + .375, 'c98a3a')
    i.box(3.5, y if f == 0 else y + 1.25, -8.625, 6.125, y + 1.5, -7.5, 'd8d2c4')
  y = ETAGE[2]; i.box(3.5, y, -5.375, 4.75, y + 1, -5.25, '5b616a'); i.box(3.5, y + .875, -5.375, 4.75, y + 1, -5.25, 'c98a3a'); i.box(4.75, y - .25, -5.375, 4.875, y + 1, -5.25, '5b616a')
  # Aufzugschacht
  for y in ETAGE[1:]: i.box(1.75, y - .25, -8.625, 3.375, y, -7.125, None)
  for f, y in enumerate(ETAGE):
    i.box(1.625, y - .25, -8.625, 1.75, y + 2.75, -7, 'c3c8ce'); i.box(1.625, y - .25, -7.125, 3.5, y + 2.75, -7, 'c3c8ce'); i.box(1.875, y, -7.125, 3.25, y + 2.375, -6.875, '7b838c'); i.box(2, y, -7.25, 3.125, y + 2.25, -6.75, None)
    i.box(3.25, y + 1, -7, 3.375, y + 1.25, -6.875, 'e:ffc24a')
    i.box(2.25, y + 2.45, -7, 2.875, y + 2.7, -6.875, '20242c'); i.box(2.375 + f * .125, y + 2.5, -6.875, 2.5 + f * .125, y + 2.625, -6.75, 'e:ffc24a')
  # Vorderwand
  o = V(.25, -W / 2 - .25, 0, -.5, W / 2 + .25, H, .5); o.box(-W / 2, .25, -.25, W / 2, H, 0, wall); o.speck(wall, .05, mul(wall, .93), mul(wall, 1.05)); q = V(.125, -W / 2, 0, -.5, W / 2, H, .375)
  o.box(-W / 2, .25, -.25, W / 2, .5, .25, mul(trim, .7))
  for f, y in enumerate(ETAGE): q.box(X0 + .125, y, -.375, X1 - .125, y + 2.75, -.25, inn[f]); q.box(X0 + .125, y, -.375, X1 - .125, y + .25, -.25, mul(inn[f], .72))
  for f in (1, 2):
    o.box(-W / 2, f * 3 + .25, 0, W / 2, f * 3 + .5, .25, trim); q.box(X0, f * 3, -.375, X1, f * 3 + .25, -.25, boden[f])
    for k in range(5):
      x = -5 + k * 2.5; y = f * 3 + 1; o.box(x - .875, y - .25, -.25, x + .875, y + 1.75, .25, trim); o.box(x - .625, y, -.5, x + .625, y + 1.5, .5, None); q.box(x - .625, y, -.375, x + .625, y + 1.5, -.25, None)
      q.box(x - .0625, y, -.125, x + .0625, y + 1.5, 0, tw); q.box(x - .625, y + 1, -.125, x + .625, y + 1.125, 0, tw)
  for a, b in ((-6, -3), (3.25, 6)):
    o.box(a - .25, .75, -.25, b + .25, 3, .25, trim); o.box(a, .75, -.5, b, 2.75, .5, None); q.box(a, .75, -.375, b, 2.75, -.25, None); q.box((a + b) / 2 - .0625, .75, -.125, (a + b) / 2 + .0625, 2.75, 0, '2b2e36')
  o.box(-1.25, .25, -.25, 1.25, 3, .25, '2b2e36'); o.box(-.875, .25, -.5, .875, 2.75, .5, None); q.box(-1, .25, -.375, 1, 2.875, -.25, '2b2e36'); q.box(-.875, .25, -.5, .875, 2.75, .375, None); q.box(-1, .25, -.25, -.875, 2.75, .25, '2b2e36'); q.box(.875, .25, -.25, 1, 2.75, .25, '2b2e36'); q.box(-.875, 2.75, -.375, .875, 2.875, .25, '2b2e36')
  # Dach
  d = V(.25, -W / 2 - 1, H - .5, -D - 1, W / 2 + 1, H + 6, 2.5); d.box(-W / 2 - .25, H - .25, -D - .25, W / 2 + .25, H + .5, .5, trim); d.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .5, 0, None); d.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, 0, '9a9ca2'); ac(d, 4.5, -7, H)
  lp = V(.125, -W / 2, 0, -D, W / 2, H, 0); lp.box(X0 + .125, 9.125, Z0 + .125, X1 - .125, 9.25, Z1, 'f1efe8')
  for y in ETAGE:   # Deckenleuchten
    for x in (-4.5, -1.5, 1.5, 4.5):
      for z in (-2.25, -6): 
        if x == 4.5 and z == -6 and y < 6 or x == 1.5 and z == -6 and False: continue
        lp.box(x - .5, y + 2.625, z - .125, x + .5, y + 2.75, z + .125, 'e:fff3d2')
  lp.box(3.75, 9, -7.75, 5.75, 9.125, -7.5, 'e:fff3d2')
  return v, i, o, q, d, lp, text(sign, 0, 3.6, .25, 'e:ffffff', sbg, frame=trim)
def plan(v, a, b, y0, y1, wand, t, n=0, c='2f5f9e'):   # Bauplan an der Wand. wand 'b': hinten (x a…b, z = t), 'l'/'r': Seiten (z a…b, x = t)
  def P(p0, q0, p1, q1, e, col):
    if wand == 'b': v.box(p0, q0, t + e, p1, q1, t + e + .125, col)
    elif wand == 'l': v.box(t + e, q0, p0, t + e + .125, q1, p1, col)
    else: v.box(t - e - .125, q0, p0, t - e, q1, p1, col)
  P(a, y0, b, y1, 0, c); w, h = b - a, y1 - y0; L = 'dfeaf6'; u = .125; f = lambda q: round(q / u) * u
  if n % 3 == 0:   # Hausansicht
    x0, x1, yb = f(a + w * .2), f(b - w * .2), y0 + .25; P(x0, yb, x1, yb + u, 0, L); P(x0, yb, x0 + u, f(y0 + h * .6), 0, L); P(x1 - u, yb, x1, f(y0 + h * .6), 0, L); m = (x1 - x0) / 2
    for k in range(int(m / u)): P(x0 + k * u, f(y0 + h * .6 + k * u * .6), x0 + (k + 1) * u, f(y0 + h * .6 + k * u * .6) + u, 0, L); P(x1 - (k + 1) * u, f(y0 + h * .6 + k * u * .6), x1 - k * u, f(y0 + h * .6 + k * u * .6) + u, 0, L)
    P(f(a + w * .5), yb, f(a + w * .5) + .25, yb + .5, 0, L)
  elif n % 3 == 1:   # Grundriss
    P(a + .25, y0 + .25, b - .25, y0 + .375, 0, L); P(a + .25, y1 - .375, b - .25, y1 - .25, 0, L); P(a + .25, y0 + .25, a + .375, y1 - .25, 0, L); P(b - .375, y0 + .25, b - .25, y1 - .25, 0, L); P(f(a + w * .45), y0 + .25, f(a + w * .45) + u, f(y0 + h * .7), 0, L); P(f(a + w * .45), f(y0 + h * .5), b - .5, f(y0 + h * .5) + u, 0, L)
  else:   # Stadtplan
    for k in range(1, 4): P(a + .125, f(y0 + h * k / 4), b - .125, f(y0 + h * k / 4) + u, 0, L)
    for k in range(1, 5): P(f(a + w * k / 5), y0 + .125, f(a + w * k / 5) + u, y1 - .125, 0, L)
    P(f(a + w * .5), f(y0 + h * .5), f(a + w * .5) + .25, f(y0 + h * .5) + .25, 0, 'e0463c')
def stuhl(v, x, y, z, r, c='3a4a66'):   # r: Blickrichtung 0 = +z, 1 = +x, 2 = −z, 3 = −x
  v.box(x - .25, y + .375, z - .25, x + .25, y + .5, z + .25, c)
  for p in (-.25, .125):
    for q in (-.25, .125): v.box(x + p, y, z + q, x + p + .125, y + .375, z + q + .125, '3a4049')
  a = {0: (-.25, -.25, .25, -.125), 1: (-.25, -.25, -.125, .25), 2: (-.25, .125, .25, .25), 3: (.125, -.25, .25, .25)}[r]; v.box(x + a[0], y + .5, z + a[1], x + a[2], y + 1.125, z + a[3], c)
def arbeitsplatz(v, x, y, z, s=1, c='b98a5a', w=1.75):   # Schreibtisch mit Rechner. Der Platz ist bei z + s·.75, der Bildschirm zeigt dorthin
  a, b = x - w / 2, x + w / 2; v.box(a, y + .75, z - .375, b, y + .875, z + .375, c); v.box(a, y, z - .375, a + .125, y + .75, z + .375, mul(c, .75)); v.box(b - .5, y, z - .375, b, y + .75, z + .375, mul(c, .85))
  for k in range(3): e = z + s * .375; v.box(b - .375, y + .125 + k * .25, min(e, e + s * .125) , b - .125, y + .1875 + k * .25, max(e, e + s * .125), None)
  m = z - s * .25; v.box(x - .375, y + 1, m - .0625, x + .375, y + 1.5, m + .0625, '20242c'); g = m + s * .0625
  v.box(x - .3125, y + 1.0625, m if s > 0 else m - .125, x + .3125, y + 1.4375, m + .125 if s > 0 else m, 'e:8fc8ff'); v.box(x - .125, y + .875, m - .0625, x + .125, y + 1, m + .0625, '3a4049')
  v.box(x - .25, y + .875, z + (0 if s > 0 else -.25), x + .25, y + .9375, z + (.25 if s > 0 else 0), '4a525c'); v.box(a + .125, y + .875, z - .25, a + .4, y + 1, z + .125, 'fbfaf4'); v.box(b - .25, y + .875, z - .125, b - .125, y + 1.05, z, 'c8483c'); stuhl(v, x, y, z + s * .75, 2 if s > 0 else 0)
def akten(v, x0, x1, y, z, t=.5, h=2, vorn=1):   # Aktenschrank mit bunten Ordnern
  rs = random.Random(int((x0 + y) * 8)); v.box(x0, y, z, x1, y + h, z + t, '8a5a36'); zf = z + t if vorn > 0 else z
  for k in range(int(h / .5)):
    v.box(x0 + .125, y + .125 + k * .5, zf - .25 if vorn > 0 else zf, x1 - .125, y + .5 + k * .5, zf if vorn > 0 else zf + .25, None); x = x0 + .125
    while x < x1 - .13: v.box(x, y + .125 + k * .5, zf - .25 if vorn > 0 else zf + .125, x + .125, y + .125 + k * .5 + rs.choice((.25, .375)), zf - .125 if vorn > 0 else zf + .25, rs.choice(('c8483c', '2f5f9e', '3f7a5a', 'd9a83a', 'f4f1ea', '5b616a'))); x += .125
def topf(v, x, y, z):
  v.box(x - .25, y, z - .25, x + .25, y + .5, z + .25, 'b0593a')
  for dx, dz, h in ((0, 0, 1.0), (-.25, 0, .75), (.125, .125, .875), (0, -.25, .625)): v.box(x + dx, y + .5, z + dz, x + dx + .125, y + .5 + h, z + dz + .125, '4f9a30'); v.box(x + dx - .125, y + .25 + h, z + dz - .125, x + dx + .25, y + .5 + h, z + dz + .25, '5fb03a')
def modell(v, x, y, z, w, d):   # Stadtmodell auf einem Tisch
  v.box(x, y + .75, z, x + w, y + .875, z + d, 'f4f1ea'); v.box(x + .25, y, z + .25, x + w - .25, y + .75, z + d - .25, 'b98a5a'); rs = random.Random(int(x * 8 + z * 3 + y))
  for a in range(int(w / .5)):
    for b in range(int(d / .5)):
      if a == int(w / .5) // 2: v.box(x + a * .5, y + .875, z + b * .5, x + a * .5 + .5, y + .9375, z + b * .5 + .5, '5b616a'); continue
      if rs.random() < .25: v.box(x + a * .5 + .125, y + .875, z + b * .5 + .125, x + a * .5 + .375, y + 1.125, z + b * .5 + .375, '5fb03a'); continue
      h = rs.choice((.25, .375, .5, .75)); v.box(x + a * .5 + .0, y + .875, z + b * .5 + .125, x + a * .5 + .375, y + .875 + h, z + b * .5 + .5, rs.choice(('e9dcc0', 'c98a3a', 'd98a6a', '9fb4c8', 'f4f1ea'))); v.box(x + a * .5, y + .875 + h, z + b * .5 + .125, x + a * .5 + .375, y + 1 + h, z + b * .5 + .5, 'a84a34')
def zeichentisch(v, x, y, z):   # Architektenplatz: schräge Platte mit Plan, dahinter ein Hocker; gezeichnet wird von −z aus
  for sx in (-.625, .5): v.box(x + sx, y, z - .125, x + sx + .125, y + .875, z + .125, '3a4049')
  for k in range(6): v.box(x - .75, y + .75 + k * .125, z - .375 + k * .125, x + .75, y + .875 + k * .125, z - .25 + k * .125, 'b98a5a'); v.box(x - .625, y + .875 + k * .125, z - .375 + k * .125, x + .625, y + .9375 + .0625 + k * .125, z - .25 + k * .125, '2f5f9e' if k % 2 else 'dfeaf6')
  v.box(x + .75, y + .875, z + .25, x + .875, y + 1.75, z + .375, '20242c'); v.box(x + .25, y + 1.75, z + .125, x + .875, y + 1.875, z + .375, 'e:fff3d2')
def bauamt():
  inn = ('f3e6cc', 'dfe8ec', 'e6e2d2'); v, i, o, q, d, lp, sch = amt_huelle('b_bau', 'e9dcc0', 'c98a3a', inn, ('c9b08a', '8fa0ac', 'a9754a'), 'BAUAMT', '26304a'); H = 9.5
  f = lambda x, y, z: (lambda r, q: ('ffffff' if abs(x) < .3 and r > .8 else 'ffb81f') if r < 1 and q > .3 else 'f0a010' if q <= .3 and q >= 0 and (x / 3) ** 2 + ((z + 3.6) / 3.6) ** 2 < 1 else None)((x / 2.4) ** 2 + ((y - H - .5) / 2.6) ** 2 + ((z + 4) / 2.6) ** 2, y - H - .5)
  d.box(-.5, H, -4.5, .5, H + .5, -3.5, '5b616a'); d.fn(-3, H + .5, -7.25, 3, H + 3.5, 0, f)
  e = V(.0625, -6.5, 0, -9, 6.5, H, 0)   # feine Einrichtung
  # Erdgeschoss: Empfang und Wartebereich
  y = .25; i.box(-1, y - .125, -2.5, 1, y, -.25, '7a2f2a')
  i.box(-1.75, y, -4.5, 1.25, y + 1, -3.875, 'b98a5a'); i.box(-1.875, y + 1, -4.625, 1.375, y + 1.125, -3.75, 'f4f1ea'); [i.box(-1.625 + k * .75, y + .25, -3.875, -1.125 + k * .75, y + .875, -3.75, 'c98a3a') for k in range(4)]
  e.box(-.625, y + 1.125, -4.4375, .125, y + 1.625, -4.3125, '20242c'); e.box(-.5625, y + 1.1875, -4.5, .0625, y + 1.5625, -4.4375, 'e:8fc8ff'); e.box(.625, y + 1.125, -4.25, .875, y + 1.25, -4.0, 'ffd25a'); e.box(-1.5, y + 1.125, -4.375, -1.0625, y + 1.25, -4.0, 'fbfaf4')
  akten(i, -6, -3.25, y, -8.625, h=.5); akten(i, -3.125, -1, y, -8.625, h=2.5); akten(i, -.875, 1.375, y, -8.625, h=.5); topf(e, 1.0, y + .5, -8.375)
  for z in (-7, -6, -5, -4, -3): stuhl(e, -5.75, y, z, 1, 'c98a3a')
  i.box(-4.75, y + .375, -5, -4, y + .5, -3.75, 'b98a5a'); i.box(-4.5, y, -4.5, -4.25, y + .375, -4.25, '3a4049'); e.box(-4.625, y + .5, -4.75, -4.25, y + .5625, -4.5, 'c8483c'); e.box(-4.5, y + .5, -4.25, -4.125, y + .5625, -3.9375, '2f5f9e')
  topf(e, -5.7, y, -1.9); topf(e, 5.7, y, -4.7); modell(e, 3.5, y, -3.5, 2, 1.75)
  plan(i, -3.375, -2.375, y + 1, y + 2.25, 'r', 6.125, 2); plan(i, -6.375, -5.375, y + 1.25, y + 2.375, 'l', -6.125, 1); plan(i, -3.375, -2.375, y + 1.25, y + 2.375, 'l', -6.125, 0)
  i.box(-3.0, y, -2.25, -2.875, y + 1.875, -2.125, '5b616a'); i.box(-2.0, y, -2.25, -1.875, y + 1.875, -2.125, '5b616a'); i.box(-3.125, y + .75, -2.25, -1.75, y + 1.875, -2.125, 'f4f1ea'); [i.box(-3, y + 1.0 + k * .25, -2.125, -2.125 - (k % 2) * .25, y + 1.125 + k * .25, -2, 'c98a3a' if k == 3 else '7b8aa0') for k in range(4)]   # Infotafel
  # 1. Etage: Büros und Zeichensaal
  y = 3.25; w2 = 'f4f1ea'
  i.box(-6.125, y, -5.125, -1, y + 2.75, -5, w2); i.box(-1.125, y, -8.625, -1, y + 2.75, -5, w2); i.box(-2.5, y, -5.25, -1.375, y + 2.25, -4.875, None); i.box(-5.5, y + 1, -5.25, -3, y + 2.25, -4.875, None); i.box(-5.5, y + .875, -5.125, -3, y + 1, -4.875, 'c98a3a')
  i.box(-6.125, y - .125, -8.625, -1.125, y, -5.125, '6f8a7a')
  arbeitsplatz(e, -4.75, y, -7.1, 1); arbeitsplatz(e, -2.4, y, -7.1, 1); akten(i, -6.125, -5.125, y, -8.625, .375, 2.5); plan(i, -3.125, -1.25, y + 1.125, y + 2.375, 'b', -8.625, 1); topf(e, -5.75, y, -5.5)
  for x in (-5, -2.5, 0): zeichentisch(e, x, y, -1.5)
  arbeitsplatz(e, 3, y, -2.9, 1); arbeitsplatz(e, 5.1, y, -2.9, 1); plan(i, -3.375, -2.375, y + 1, y + 2.25, 'r', 6.125, 0); plan(i, -3.375, -2.375, y + 1.125, y + 2.375, 'l', -6.125, 2); akten(i, -.875, 1.375, y, -8.625, .5, .5)
  e.box(-.75, y, -6, -.125, y + 1, -5.4, 'dfe3e8'); e.box(-.75, y + 1, -6, -.125, y + 1.125, -5.4, '4a525c'); e.box(-.625, y + .625, -5.4, -.25, y + .75, -5.25, 'fbfaf4')   # Kopierer
  # 2. Etage: Besprechung, Amtsleitung, Archiv mit Modellen
  y = 6.25; i.box(-6.125, y, -5.125, -1, y + 2.75, -5, 'c98a3a'); i.box(-1.125, y, -8.625, -1, y + 2.75, -5, 'c98a3a'); i.box(-5.75, y + .75, -5.25, -2.75, y + 2.375, -4.875, None); i.box(-2.5, y, -5.25, -1.375, y + 2.25, -4.875, None)
  for x in (-4.75, -3.75): i.box(x, y + .75, -5.125, x + .125, y + 2.375, -5, 'c98a3a')
  i.box(-6.125, y - .125, -8.625, -1.125, y, -5.125, '7a2f2a'); i.box(-5.25, y + .75, -7.375, -2.25, y + .875, -6.375, '6b4629'); i.box(-4.75, y, -7, -4.5, y + .75, -6.75, '3a4049'); i.box(-3, y, -7, -2.75, y + .75, -6.75, '3a4049')
  for x in (-4.75, -3.75, -2.75): stuhl(e, x, y, -7.7, 0); stuhl(e, x, y, -6.05, 2)
  e.box(-4.4, y + .875, -7.1, -3.2, y + .9375, -6.6, 'dfeaf6'); e.box(-4.2, y + .9375, -7.0, -3.9, y + 1.25, -6.75, 'e9dcc0'); e.box(-3.75, y + .9375, -6.95, -3.4, y + 1.125, -6.7, 'c98a3a')
  i.box(-5.125, y + 1.125, -8.625, -2.375, y + 2.5, -8.5, '20242c'); plan(i, -5, -2.5, y + 1.25, y + 2.375, 'b', -8.5, 0, 'e:3f78c0')
  i.box(-6.125, y, -3.625, -2, y + 2.75, -3.5, w2); i.box(-2.125, y, -3.625, -2, y + 2.75, -.375, w2); i.box(-2.25, y, -2.375, -1.875, y + 2.25, -1.25, None)   # Amtsleitung
  arbeitsplatz(e, -4.4, y, -1.75, -1, '6b4629', 2.25); akten(i, -6, -5.25, y, -.9, .5, 1.5, -1); topf(e, -2.6, y, -3.1); plan(i, -3.375, -2.375, y + 1.125, y + 2.375, 'l', -6.125, 0)
  akten(i, -.875, 1.375, y, -8.625, .5, .5); akten(i, -4.5, -2.5, y, -4.0, .375, 2, -1)
  modell(e, 2.5, y, -3.25, 1.5, 1.5); modell(e, 4.5, y, -3.25, 1.5, 1.5); regal_y = y
  for yy in (1, 1.75): i.box(5.625, y + yy, -3.375, 6.125, y + yy + .125, -2.375, '8a5a36'); [e.box(5.75, y + yy + .125, -3.3125 + k * .5, 6.0, y + yy + .125 + h, -3.0 + k * .5, c) for k, (h, c) in enumerate(((.375, 'e9dcc0'), (.5, 'd98a6a')) if yy == 1 else ((.25, '9fb4c8'), (.5, 'c98a3a')))]
  put('b_bau', v, i, e); put('b_bau_f', o, q, sch, bottom=True); put('b_bau_d', d, lp, bottom=True); DOORS['b_bau'] = 0
bauamt(); tuer('tuer_bau', 1.75, '2b2e36')
def tuerloch(i, a, b, t, y, quer=False, c='6b4629'):   # Durchgang mit Zarge in einer Innenwand; quer = Wand entlang z
  if quer: i.box(t - .125, y, a - .125, t + .25, y + 2.375, b + .125, c); i.box(t - .25, y, a, t + .375, y + 2.25, b, None)
  else: i.box(a - .125, y, t - .125, b + .125, y + 2.375, t + .25, c); i.box(a, y, t - .25, b, y + 2.25, t + .375, None)
def finanzamt():
  inn = ('e4e6dc', 'dfe6da', 'e9e2d0'); v, i, o, q, d, lp, sch = amt_huelle('b_fin', 'c9ced6', '46546e', inn, ('a9aa9c', '7f9486', '8a5f3e'), 'FINANZAMT', '26304a'); H = 9.5
  d.box(-.5, H, -2.75, .5, H + .75, -1.75, '5b616a')   # große Münze
  def coin(x, y, z):
    r = math.hypot(x, y - H - 3); e = abs(z + 2.25) > .25
    if r > 2.3: return None
    if r > 1.9: return 'ffd35a'
    if abs(z + 2.25) > .5: return None
    return 'fff0b0' if e and (abs(y - H - 3.3) < .13 or abs(y - H - 2.7) < .13) and -1.2 < x < .4 or e and abs(math.hypot(x - .2, y - H - 3) - 1.1) < .2 and x < .8 else 'e2a024'
  d.fn(-2.5, H + .5, -3, 2.5, H + 5.5, -1.5, coin)
  e = V(.0625, -6.5, 0, -9, 6.5, H, 0); T = []; holz, gruen = '8a5f3e', '3f6b5a'
  schild = lambda s, x, y, z, bg='26304a', c='f4f1ea', u=.0625: T.append(text(s, x, y, z, c, bg, u=u, pad=1))
  # Erdgeschoss: Schalterhalle
  y = .25; i.box(-1, y - .125, -2.5, 1, y, -.25, '46546e')
  i.box(-6.125, y, -5.25, .5, y + 1, -4.75, holz); i.box(-6.125, y + 1, -5.375, .625, y + 1.125, -4.625, 'f4f1ea'); [i.box(-5.875 + k * 1.125, y + .25, -4.75, -5.0 + k * 1.125, y + .875, -4.625, gruen) for k in range(6)]
  for x in (-4, -1.75): i.box(x, y + 1.125, -5.25, x + .125, y + 1.875, -4.75, 'b9c4cc')
  for k, x in enumerate((-5.1, -2.9, -.6)):
    e.box(x - .5, y + 1.125, -5.1875, x + .0625, y + 1.5625, -5.0625, '20242c'); e.box(x - .4375, y + 1.1875, -5.25, x, y + 1.5, -5.1875, 'e:8fc8ff'); e.box(x + .25, y + 1.125, -5.125, x + .5, y + 1.1875, -4.75, 'fbfaf4'); schild(str(k + 1), x, y + 2.2, -4.75, 'c8483c')
    e.box(x - .0625, y + 2.4375, -4.8125, x, y + 2.75, -4.75, '3a4049')
  schild('INFORMATION', -2.9, y + 1.8, -8.625, u=.09375); akten(i, -6, -1.25, y, -8.625, h=1); akten(i, -.875, 1.375, y, -8.625, h=.5); topf(e, 1.0, y + .5, -8.375)
  for z in (-3.75, -2.95, -2.15): stuhl(e, -5.75, y, z, 1, gruen)
  for x in (-4.6, -3.8, -3.0, -2.2): stuhl(e, x, y, -.85, 2, gruen)
  topf(e, -5.7, y, -.9); topf(e, 5.7, y, -4.8)
  e.box(1.25, y, -2.25, 1.75, y + 1.125, -1.875, 'c8483c'); e.box(1.3125, y + .75, -1.875, 1.6875, y + 1.0, -1.8125, '20242c'); e.box(1.4375, y + .8125, -1.8125, 1.5625, y + .9375, -1.75, 'e:8fe8a8'); e.box(1.375, y + .5, -1.875, 1.625, y + .5625, -1.75, 'fbfaf4')   # Nummernautomat
  i.box(5.625, y, -3.5, 6.125, y + 1.875, -2.25, holz); [i.box(5.5, y + .25 + a * .5, -3.375 + b * .375, 5.75, y + .625 + a * .5, -3.125 + b * .375, c) for a in range(3) for b, c in enumerate((('f4f1ea', 'dfeaf6', 'f6e7b0'), ('dfeaf6', 'f6e7b0', 'f4d0c8'), ('f4d0c8', 'f4f1ea', 'dfeaf6'))[a])]   # Formularregal
  e.box(3.5, y + 1, -3.25, 4.75, y + 1.0625, -2.5, holz); e.box(4.0625, y, -2.9375, 4.1875, y + 1, -2.8125, '3a4049'); e.box(3.875, y, -3.125, 4.375, y + .0625, -2.625, '3a4049'); e.box(3.75, y + 1.0625, -3.0, 4.125, y + 1.125, -2.625, 'fbfaf4'); e.box(4.3125, y + 1.0625, -2.9375, 4.375, y + 1.25, -2.875, '2f5f9e')   # Stehtisch
  for k, c in enumerate(('e2b52e', 'c8323a', '20242c')): i.box(-6.125 + .25, y + .875 + k * .375, -4.375, -5.0, y + 1.25 + k * .375, -4.25, None); e.box(2.625, y + 1 + k * .3125, -.625, 3.0625, y + 1.3125 + k * .3125, -.5625, c)
  e.box(2.5625, y, -.625, 2.625, y + 2.0625, -.5625, 'c9ced4'); e.box(2.4375, y, -.75, 2.75, y + .0625, -.4375, '3a4049')   # Fahne
  # 1. Etage: Flur, zwei Büros, Besprechung
  y = 3.25; w2 = 'eef0ea'
  for a, b, c, f in ((-6.125, -5.125, -1, -5), (-1.125, -8.625, -1, -5), (-6.125, -4, -1, -3.875), (-1.125, -4, -1, -.375), (1.5, -4, 6.125, -3.875), (1.5, -4, 1.625, -.375)): i.box(a, y, b, c, y + 2.75, f, w2)
  tuerloch(i, -2.5, -1.375, -5.125, y); tuerloch(i, -2.5, -1.375, -4, y); tuerloch(i, -2.25, -1.125, 1.5, y, True); schild('101', -3.2, y + 1.7, -5, 'f4f1ea', '26304a'); i.box(-6.125, y - .125, -8.625, -1.125, y, -5.125, '9a8f78'); i.box(1.625, y - .125, -3.875, 6.125, y, -.375, '9a8f78')
  for x in (-4.9, -2.3): arbeitsplatz(e, x, y, -6.9, -1, 'c9a878', 1.9); stuhl(e, x, y, -6.05, 2, gruen)
  akten(i, -3.125, -.875 - .25, y, -8.625, .375, 2.5); akten(i, -6.125, -5.125, y, -8.625, .375, 2.5)
  i.box(-5.25, y + .75, -2.5, -2.25, y + .875, -1.75, 'c9a878'); [i.box(x, y, -2.25, x + .25, y + .75, -2, '3a4049') for x in (-4.75, -3)]
  for x in (-4.75, -3.75, -2.75): stuhl(e, x, y, -2.95, 0, gruen); stuhl(e, x, y, -1.3, 2, gruen); e.box(x - .1875, y + .875, -2.375, x + .125, y + .9375, -2.125, 'fbfaf4')
  i.box(-1.25, y + 1, -2.75, -1.125, y + 2.375, -1.125, 'fbfaf4'); [i.box(-1.375, y + 1.125, -2.5 + k * .375, -1.25, y + 1.375 + k * .25, -2.25 + k * .375, c) for k, c in enumerate(('3f7a5a', '2f5f9e', 'd9a83a', 'c8483c'))]   # Einnahmen steigen
  arbeitsplatz(e, 3.4, y, -2.9, 1, 'c9a878'); arbeitsplatz(e, 5.2, y, -2.9, 1, 'c9a878', 1.7); akten(i, 5.75 - .5, 6.125, y, -.875, .5, 1, -1)
  topf(e, .9, y, -.8); [stuhl(e, x, y, -.85, 2, gruen) for x in (-.55, .15)]; akten(i, -.875, 1.375, y, -8.625, .5, .5); e.box(-.8, y, -6.6, -.175, y + 1, -6.0, 'dfe3e8'); e.box(-.8, y + 1, -6.6, -.175, y + 1.125, -6.0, '4a525c')
  # 2. Etage: Archiv, zwei Einzelbüros, großes Besprechungszimmer
  y = 6.25
  for a, b, c, f in ((-6.125, -5.125, -1, -5), (-1.125, -8.625, -1, -5), (-6.125, -4, -1, -3.875), (-1.125, -4, -1, -.375), (-3.75, -4, -3.625, -.375), (1.5, -4, 6.125, -3.875), (1.5, -4, 1.625, -.375)): i.box(a, y, b, c, y + 2.75, f, 'efe6d2')
  for a, b, c, f in ((-6.125, -5, -1, -4.875), (-6.125, -4.125, -1, -4)): i.box(a, y, b, c, y + 1, f, holz)
  tuerloch(i, -2.5, -1.375, -5.125, y); i.box(-2.5, y, -5.25, -1.375, y + 1, -4.75, None); i.box(-2.5, y, -4.25, -1.375, y + 1, -3.75, None); i.box(-5.5, y, -4.25, -4.375, y + 1, -3.75, None); tuerloch(i, -2.5, -1.375, -4, y); tuerloch(i, -5.5, -4.375, -4, y); tuerloch(i, -2.25, -1.125, 1.5, y, True); schild('ARCHIV', -3.9, y + 1.7, -5)
  akten(i, -6.125, -2.75, y, -8.625, .5, 2.5); akten(i, -6.125, -3.25, y, -7.0, .375, 2.5); akten(i, -6.125, -3.25, y, -6.625, .375, 2.5, -1); akten(i, -2.5, -1.125, y, -8.625, .5, 2.5)
  for k in range(3): e.box(-2.6, y + k * .3125, -6.9 + k * .03, -1.9, y + .3125 + k * .3125, -6.4, ('b98a5a', 'a87a4c', 'c79a66')[k]); e.box(-2.35, y + .125 + k * .3125, -6.4, -2.15, y + .1875 + k * .3125, -6.35, 'fbfaf4')
  i.box(-6.125, y - .125, -3.875, -3.75, y, -.375, '7a2f2a'); arbeitsplatz(e, -4.95, y, -1.8, 1, '5a3a24', 2.0); akten(i, -6, -5.25, y, -3.75 + .0, .375, 1.5) if False else None   # Amtsleitung
  i.box(-4.5, y, -.875, -3.875, y + .875, -.375, '4a525c'); i.box(-4.25, y + .375, -1, -4.125, y + .5, -.875, 'ffd25a')   # Tresor
  arbeitsplatz(e, -2.35, y, -1.8, 1, 'c9a878', 1.7); topf(e, -3.3, y, -.7)
  i.box(2.75, y + .75, -2.5, 5.25, y + .875, -1.625, '6b4629'); [i.box(x, y, -2.25, x + .25, y + .75, -1.875, '3a4049') for x in (3.125, 4.625)]
  for x in (3.25, 4, 4.75): stuhl(e, x, y, -2.95, 0, '7a2f2a'); stuhl(e, x, y, -1.15, 2, '7a2f2a'); e.box(x - .1875, y + .875, -2.375, x + .125, y + .9375, -2.125, 'fbfaf4')
  i.box(6.0, y + 1, -3.375, 6.125, y + 2.25, -2.375, '26304a'); [i.box(5.875, y + 1.125, -3.25 + k * .25, 6.0, y + 1.25 + k * .25, -3.125 + k * .25, 'e:8fe8a8') for k in range(4)]
  akten(i, -.875, 1.375, y, -8.625, .5, .5); topf(e, .9, y, -.8); topf(e, -.6, y, -.8); [stuhl(e, .15, y, -.85, 2, '7a2f2a')]
  put('b_fin', v, i, e, *T); put('b_fin_f', o, q, sch, bottom=True); put('b_fin_d', d, lp, bottom=True); DOORS['b_fin'] = 0
finanzamt(); tuer('tuer_fin', 1.75, '46546e')
def aufzug():
  k = V(.125, -.75, -.25, -.75, .75, 2.75, .75); k.box(-.75, -.125, -.75, .75, 0, .75, '5b616a'); k.box(-.75, 0, -.75, .75, 2.375, -.625, 'b98a5a'); k.box(-.75, 0, -.75, -.625, 2.375, .625, 'c3a070'); k.box(.625, 0, -.75, .75, 2.375, .625, 'c3a070'); k.box(-.75, 2.375, -.75, .75, 2.5, .75, 'dfe3e8'); k.box(-.375, 2.25, -.375, .375, 2.375, .375, 'e:fff3d2'); k.box(-.625, .875, -.625, .625, 1, -.5, 'dfe3e8'); k.box(.5, 1, .125, .625, 1.625, .375, 'dfe3e8')
  for n in range(3): k.box(.375, 1.0 + n * .25, .125, .5, 1.125 + n * .25, .25, 'e:ffc24a')
  put('aufz_kab', k, bottom=True); t = V(1 / 16, 0, 0, -.0625, .5625, 2.25, .0625); t.box(0, 0, -.0625, .5625, 2.25, .0625, 'aab2bc'); t.box(.0625, .25, 0, .4375, 2, .0625, 'c3c8ce'); put('aufz_tuer', t, bottom=True)
aufzug()
def fassade(k):   # freie Stelle für ein Banner (Mitte x, Oberkante y, Tiefe z) und flacher Platz am Dachrand mit freiem Weg nach hinten
  Q = np.array(ASSETS[k] + (ASSETS.get(k + '_d', []) + ASSETS.get(k + '_f', []) if k + '_d' in ASSETS else []), float); P3 = Q[:, :3] / 64; N3 = Q[:, 3:6]; u = .25
  x0, y1, z0 = P3[:, 0].min(), P3[:, 1].max(), P3[:, 2].min(); nx = int((P3[:, 0].max() - x0) / u) + 1; ny = int(y1 / u) + 1; nz = int(-z0 / u) + 1; F = np.full((nx, ny), -9.0); T_ = np.full((nx, nz), 0.0); r = lambda q, o: int(round((q - o) / u))
  for t in range(0, len(P3), 3):
    p = P3[t:t + 3]; n = N3[t]; a, b = p.min(0), p.max(0)
    if n[2] > 60: s_ = F[max(0, r(a[0], x0)):r(b[0], x0), max(0, r(a[1], 0)):r(b[1], 0)]; np.maximum(s_, a[2], out=s_)
    if n[1] > 60: s_ = T_[max(0, r(a[0], x0)):r(b[0], x0), max(0, r(a[2], z0)):max(0, r(b[2], z0))]; np.maximum(s_, a[1], out=s_)
  best = None
  for w, h, nm in ((1.75, 5.0, 'g'), (1.25, 2.75, 'k')):
    for i in range(2, nx - int(w / u) - 2):
      for j in range(int(3.75 / u), ny - int(h / u) - 2):
        s_ = F[i:i + int(w / u), j:j + int(h / u)]; m = s_.max()
        if s_.min() < -1.2 or m > .6: continue
        c = abs(m) * 6 + abs(j * u - 4.5) * .5 + abs(abs(x0 + i * u + w / 2) - 3) * .6
        if best is None or c < best[0]: best = (c, [round(x0 + i * u + w / 2, 2), round(j * u + h, 2), round(float(max(m, 0)), 2), nm])
    if best: break
  dach = None
  for i in range(1, nx - 5):
    for j in range(nz - 9, nz // 2, -1):   # j = hinteres Ende des 2 Blöcke langen Liegeplatzes
      s_ = T_[i:i + 4, j:j + 8]; y = s_.max()
      if y < 5 or y - s_.min() > .01: continue
      back = T_[i:i + 4, 0:j]; front = T_[i:i + 4, j + 8:]
      if back.max() > y + .8 or front.max(initial=0) > y + .6: continue
      c = (nz - j - 8) * u * 2 + (back.max() - y) * 2
      if dach is None or c < dach[0]: dach = (c, [round(x0 + (i + 2) * u, 2), round(float(y), 2), round(z0 + (j + 4) * u, 2), round(z0, 2)])
  return best and best[1], dach and dach[1]
FASS = {k: fassade(k) for k in ASSETS if k[:3] == 'f_h' or k in ('b_fin', 'b_bau', 'b_hosp', 'b_wohn', 'b_burger', 'b_fries', 'b_drug', 'shop', 'b_post', 'b_cafe')}

index, blob_, off = {}, bytearray(), 0
for k in [k for k, q in ASSETS.items() if not q]: print('LEER', k); del ASSETS[k]
for k, vs in ASSETS.items():
  a = np.array([v[:3] for v in vs]) / 64; index[k] = {'o': off, 'n': len(vs), 'b': [round(float(q), 3) for q in (*a.min(0), *a.max(0))]}
  if k[:2] in ('b_', 'f_') or k == 'shop': index[k]['d'] = round(float(DOORS[k]), 2)
  if k in TUERC: index[k]['tc'] = [round(int(TUERC[k][0][i:i + 2], 16) / 255, 3) for i in (0, 2, 4)]; index[k]['tw'] = TUERC[k][1]
  if k in FASS:
    if FASS[k][0]: index[k]['ban'] = FASS[k][0]
    if FASS[k][1]: index[k]['dach'] = FASS[k][1]
  off += len(vs)
  for x, y, z, nx, ny, nz, r, g, b, al in vs: blob_ += struct.pack('<hhhhbbbBBBBB', x, y, z, 0, nx, ny, nz, 0, r, g, b, al)
js = json.dumps(index, separators=(',', ':')).encode(); pad = (4 - (8 + len(js)) % 4) % 4
open(sys.argv[-1], 'wb').write(b'ERZM' + struct.pack('<I', len(js) + pad) + js + b' ' * pad + blob_)
print(len(index), 'Modelle', off // 3, 'Dreiecke', len(blob_) >> 10, 'KB')
for k, v in index.items(): print(' ', k, v['n'] // 3, v['b'])
