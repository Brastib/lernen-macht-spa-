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
  if c.startswith('e:'): c = c[2:]; a = 254
  return (int(c[:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)
def mul(c, f):
  if c.startswith('e:') or c[0] in 'tw': return c
  return ''.join('%02x' % max(0, min(255, round(int(c[i:i + 2], 16) * f))) for i in (0, 2, 4))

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
            f = 1 if al == 254 else AOV[A[t]]; pts.append((*[round(z * u) for z in c], round(r_ * f), round(g_ * f), round(b_ * f)))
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
 'T': '11111 00100 00100 00100 00100', 'U': '10001 10001 10001 10001 01110', 'Z': '11111 00010 00100 01000 11111', 'É': '11111 10000 11110 10000 11111', 'Ä': '10001 01110 10001 11111 10001', 'Ü': '10001 00000 10001 10001 01110', ' ': '00 00 00 00 00'}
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
        P(i, j, -2, frame if cr else (LIT2 if (i + j) % 7 == 0 else LIT) if lit else g_ + (GL2 if (i + j) % (n + 2) in (1, 2) else GL))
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
  else: v.box(x - w / 2 + .25, h - .75, z - .5, x + w / 2 - .25, h, z - .25, LIT); v.box(x - w / 2 + .25, .75, z - .5, x + w / 2 - .25, 1.25, z - .25, mul(c, .8))
  v.box(x + w / 2 - .5, 1.25, z - .25, x + w / 2 - .25, 1.5, z, 'ffd25a')
  if step: v.box(x - w / 2 - .25, 0, z, x + w / 2 + .25, .25, z + .75, 'b9b6ae')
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
def antenna(v, x, z, y, h=2.5):
  v.box(x, y, z, x + .25, y + h, z + .25, 'c9ced4')
  for k in (.5, 1): v.box(x - .5, y + h - k, z, x + .75, y + h - k + .25, z + .25, 'c9ced4')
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
    y = 3 * R.randrange(1, 9) + .5; i = R.randrange(0, 5) * 2 + 1; c = LIT if R.random() < .55 else wn() + ('7fb4d8' if R.random() < .5 else g2); s = R.randrange(4)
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
  for x in (-5, 5): win(v, x, .75, 3, 1.5, frame='b9c4ce', cross=False, lit=True)
  door(v, 0, 2.5, 2.25, glass=True, frame='b9c4ce'); v.box(-3, 2.75, 0, 3, 3.25, 3.5, 'e0463c'); v.box(-3, 2.75, 3.25, 3, 3, 3.5, 'ffffff')
  for x in (-3, 2.75): v.box(x, 0, 3.25, x + .25, 2.75, 3.5, 'dfe5ea')
  v.box(-1.5, 9.75, 0, 1.5, 11.75, .25, 'ffffff'); v.box(-.25, 10, .25, .25, 11.5, .5, 'e:ff3b3b'); v.box(-.75, 10.5, .25, .75, 11, .5, 'e:ff3b3b')
  sides(v, W, D, fl, fh, 1, 3, frame='b9c4ce'); v.box(-W / 2 - .25, H, -D - .25, W / 2 + .25, H + .5, .25, 'e0463c'); v.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .5, -.25, None); v.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, -.25, 'c4c9ce')
  v.fn(-.5, H, -9.5, 7, H + .25, -1.5, lambda x, y, z: (lambda r: '6d747d' if r < 3.4 and not (r > 2.7) and not (abs(abs(x - 3.25) - 1) < .25 and abs(z + 5.5) < 1.5 or abs(z + 5.5) < .25 and abs(x - 3.25) < 1) else 'ffffff' if r < 3.4 else None)(math.hypot(x - 3.25, z + 5.5)))
  ac(v, -5, -5, H); ac(v, -5, -7.5, H); put('b_hosp', v, text('KLINIK', -4.75, 9.75, 0, 'e:ffffff', 'e0463c', u=.125))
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
  # Briefkasten: gelber Kasten auf zwei Füßen, Einwurfschlitz, Leerungsschild
  v = V(U, -.5, 0, -.5, .5, 1.75, .5); g(-5, 0, -2, -3, 8, 0, '6b727b'); g(3, 0, -2, 5, 8, 0, '6b727b'); g(-6, 8, -4, 6, 23, 4, 'f5bf1e'); g(-5, 23, -3, 5, 24, 3, 'f5bf1e'); g(-6, 8, -4, 6, 9, 4, 'd9a312'); g(-4, 19, 4, 4, 20, 5, '1d2026'); g(-5, 20, 4, 5, 21, 5, 'd9a312'); g(-3, 11, 4, 3, 16, 5, 'f7f5ee'); g(-2, 14, 4, 2, 15, 5, '4a5058'); g(-2, 12, 4, 1, 13, 5, '4a5058'); put('briefkasten', v, bottom=True); U = .125
  v = V(U, -.375, 0, -.375, .375, 1, .375); v.box(-.25, 0, -.25, .25, .125, .25, 'f2762e'); v.box(-.125, .125, -.125, .125, .75, .125, 'f2762e'); v.box(-.125, .375, -.125, .125, .5, .125, 'ffffff'); put('huetchen', v)
  v = V(U, -.75, 0, -.75, .75, 1.125, .75); v.box(-.5, 0, -.5, .5, 1, .5, 'b0703e'); [v.box(a, 0, b, a + U, 1, b + U, '7a4a28') for a in (-.5, .375) for b in (-.5, .375)]; [v.box(-.5, y, z, .5, y + U, z + U, '7a4a28') for y in (0, .875) for z in (-.5, .375)]; [v.box(x, y, -.5, x + U, y + U, .5, '7a4a28') for y in (0, .875) for x in (-.5, .375)]; put('kiste', v)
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

flat('f_blue', '4a86e0', 'ffd046', deco=0); flat('f_yel', 'f6cb48', '3565c4', fl=5, deco=2); flat('f_ora', 'f0954a', 'f6f2ea', W=10, fl=3, deco=1, accent='8a4a2c'); flat('f_red', 'd8584a', 'f6f2ea', W=8, fl=4, deco=3); flat('f_mint', '86d8b8', 'ee5a4c', W=11, fl=3, deco=3); flat('f_pink', 'f2a0b8', 'ffffff', W=9, fl=4, deco=1, accent='b8567a'); flat('f_pur', '9a80d8', 'ffd046', W=9, fl=6, deco=2)
town('b_town1', 'f2e8d2', '6a4630', 'b8503a'); town('b_town2', 'cfdcc0', '4f5a44', '4f6f8a'); apart('b_apart1', 'e4dccb', 'e0793a'); apart('b_apart2', 'b8cbe0', '3f8f7a'); brick('b_brick1', 'BÄCKER', '3f8f5a'); brick('b_brick2', 'BÜCHER', '3565c4', '8f5a48')
cafe(); tower(); small('b_small1', 'f2ead8', '5f7f9e'); small('b_small2', 'f6d79a', 'a84a36'); shop(); hosp(); food('b_burger', 'burger'); food('b_fries', 'fries'); food('b_drug', 'drug'); props(); details()
car('car_hatch', 4, 2, 1.625, 'hatch'); car('car_sedan', 4.5, 2, 1.5, 'sedan'); car('car_van', 5, 2, 2.125, 'van'); car('car_taxi', 4.5, 2, 1.5, 'taxi'); car('car_police', 4.5, 2, 1.5, 'police'); car('car_truck', 5.25, 2, 2.25, 'truck'); people()

# ---------- 3.1: Ämter und Zubehör für das Stadtleben ----------
def office(name, sign, wall, trim, kind):   # Amt mit Säulen, Treppe und großem Zeichen auf dem Dach
  W, D, fl, fh = 13, 9, 3, 3; H = fl * fh + .5; v = V(.25, -W / 2 - 1, 0, -D - 1, W / 2 + 1, H + 6, 2.5); v.box(-W / 2, 0, -D, W / 2, H, 0, wall); v.speck(wall, .05, mul(wall, .93), mul(wall, 1.05)); v.box(-W / 2, 0, -D, W / 2, .5, .25, mul(trim, .7))
  for f in range(1, fl):
    v.box(-W / 2, f * fh + .25, -D, W / 2, f * fh + .5, .25, trim)
    for k in range(5): win(v, -5 + k * 2.5, f * fh + 1, 1.25, 1.5, sill=trim, frame=trim)
  for x in (-4.5, 4.5): win(v, x, .75, 2.25, 1.75, frame=trim, cross=False, lit=True)
  door(v, 0, 2, 2.25, glass=True, frame='2b2e36'); v.box(-3, 0, 0, 3, .25, 1.5, 'c9c4b8')
  for x in (-2.75, -1.5, 1.25, 2.5): v.box(x, .25, 1, x + .5, 2.75, 1.5, 'f4f1ea')
  v.box(-3.25, 2.75, 0, 3.25, 3.25, 1.75, trim); sides(v, W, D, fl, fh, 1, 3, frame=trim)
  v.box(-W / 2 - .25, H - .25, -D - .25, W / 2 + .25, H + .5, .5, trim); v.box(-W / 2 + .25, H, -D + .25, W / 2 - .25, H + .5, 0, None); v.box(-W / 2 + .25, H - .25, -D + .25, W / 2 - .25, H, 0, '9a9ca2'); ac(v, 4.5, -7, H)
  if kind == 'bau':   # großer Bauhelm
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
  put(name, v, text(sign, 0, 3.6, .25, 'e:ffffff', '26304a', frame=trim))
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
office('b_bau', 'BAUAMT', 'e9dcc0', 'c98a3a', 'bau'); office('b_fin', 'FINANZAMT', 'c9ced6', '46546e', 'fin'); life()

index, blob_, off = {}, bytearray(), 0
for k, vs in ASSETS.items():
  a = np.array([v[:3] for v in vs]) / 64; index[k] = {'o': off, 'n': len(vs), 'b': [round(float(q), 3) for q in (*a.min(0), *a.max(0))]}
  if k[:2] in ('b_', 'f_') or k == 'shop': index[k]['d'] = round(float(DOORS[k]), 2)
  off += len(vs)
  for x, y, z, nx, ny, nz, r, g, b, al in vs: blob_ += struct.pack('<hhhhbbbBBBBB', x, y, z, 0, nx, ny, nz, 0, r, g, b, al)
js = json.dumps(index, separators=(',', ':')).encode(); pad = (4 - (8 + len(js)) % 4) % 4
open(sys.argv[-1], 'wb').write(b'ERZM' + struct.pack('<I', len(js) + pad) + js + b' ' * pad + blob_)
print(len(index), 'Modelle', off // 3, 'Dreiecke', len(blob_) >> 10, 'KB')
for k, v in index.items(): print(' ', k, v['n'] // 3, v['b'])
