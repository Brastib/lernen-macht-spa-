# Erzbomber – U-Bahn-Modelle (Züge und Einrichtung der Stationen, ab 6.19). Nutzt die Bausteine aus city_voxel.py:
#   python3 tools/bahn_voxel.py /tmp/bahn.bin && gzip -9 -n -c /tmp/bahn.bin > img/erz/bahn.bin.gz
# Bauteile der Tunnel und Hallen (Wände, Treppen, Gleise) entstehen im Spiel selbst (js/erzbahn.js).
import os, sys, struct, json
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'city_voxel.py'), encoding='utf8').read()
exec(src[:src.index('# ---------- Häuser ----------')].replace('DOORS[name] = DOORX[0]', 'pass'))
FONT.setdefault('Ö', '10001 01110 10001 10001 01110'); FONT.setdefault('!', '1 1 1 0 1'); FONT.setdefault('0', '01110 10011 10101 11001 01110')
DU, GR, HG, WS, GELB = '2a2f36', '5c646e', 'aab2bc', 'eef0f2', 'ffd23a'; LIN = {'r': 'c8323a', 'b': '2f6fb0'}
_b0 = V.box
def _b1(s, a, b, c, d, e, f, col):   # dünne Teile sind immer mindestens einen Würfel dick
  u = s.u; q = lambda lo, hi: hi if round(hi / u) > round(lo / u) else (round(lo / u) + 1) * u
  return _b0(s, a, b, c, q(a, d), q(b, e), q(c, f), col)
V.box = _b1
def P(name, box, f, u=1 / 16, extra=(), **kw): v = V(u, *box); f(v); put(name, v, *extra, bottom=True, **kw)
def wagen():
  U = .125; L, W, H = 15, 2.75, 3.75; l, w = L / 2, W / 2
  for f, c in LIN.items():
    for kopf in (1, 0):
      v = V(U, -w - .25, 0, -l - .25, w + .25, H + .75, l + .25); v.box(-w, .75, -l, w, H, l, WS); v.box(-w, .75, -l, w, 1.0, l, '3a4149'); v.box(-w, 1.125, -l, w, 1.625, l, c); v.box(-w, H - .25, -l, w, H, l, '8d949c'); v.box(-w, H - .5, -l, w, H - .25, l, c)
      v.box(-w + .125, 1, -l + .125, w - .125, H - .25, l - .125, None); v.box(-w + .125, 1, -l + .125, w - .125, 1.125, l - .125, '4a525c'); v.box(-w + .125, H - .375, -l + .125, w - .125, H - .25, l - .125, 'f4f6f8')
      for z in range(-6, 7, 3): v.box(-.25, H - .5, z - .75, .25, H - .375, z + .75, 'e:fff3d6')   # Deckenlicht
      v.box(-w, 1.875, -l + 1, w, 3.0, l - 1, None)
      for k in range(9): z = -l + 1 + k * 1.625; [v.box(sx, 1.625, z, sx + .125, H - .25, z + .25, WS) for sx in (-w, w - .125)]
      for z in (-4.5, 3.25): [v.box(sx, 1, z, sx + .125, 3.125, z + 1.25, None) for sx in (-w, w - .125)]
      for z in (-6.5, -2.5, -1, .5, 2, 5.5):
        for sx in (-1.125, .375): v.box(sx, 1.125, z, sx + .75, 1.5, z + .5, c); v.box(sx, 1.5, z, sx + .75, 2.25, z + .125, c)
      for z in (-5, -2.875, 2.75, 5): v.box(-.0625, 1.125, z, .0625, H - .375, z + .125, GELB)   # Haltestangen
      for sx in (-.75, .625): v.box(sx, 2.875, -6.5, sx + .125, 3.0, 6.5, GELB)
      v.box(-w + .25, .25, -5.75, w - .25, .75, -3.25, '30343c'); v.box(-w + .25, .25, 3.25, w - .25, .75, 5.75, '30343c'); [v.box(sx, .125, z, sx + .25, .75, z + .75, '4a5058') for z in (-5.5, -4.25, 3.5, 4.75) for sx in (-.875, .625)]
      ex = []
      for s in (-1, 1): v.box(-w - .125 if s < 0 else w, 3.125, -.75, -w if s < 0 else w + .125, 3.375, 1.0, '14171c')
      if kopf:
        for k in range(6): v.box(-w, 1.75 + k * .25, l - k * .125, w, 2 + k * .25, l + .25, None)
        v.box(-w + .125, 1.875, l - .75, w - .125, 3.0, l - .625, '2a3f52'); v.box(-w, .75, l, w, 1.625, l + .125, c); [v.box(sx, 1.25, l, sx + .375, 1.5, l + .25, 'e:f6f6ea') for sx in (-1.125, .75)]; v.box(-.875, 3.0, l - .75, .875, 3.5, l - .5, '14171c')
        ex = [text('U1 RING' if f == 'r' else 'U2 BERG', 0, 3.14, l - .5, 'e:ffb52e', u=.04)]
      put(('u_kopf_' if kopf else 'u_mitte_') + f, v, *ex, bottom=True)
    v = V(1 / 16, -.125, 0, 0, .125, 2.125, .625); v.box(-.0625, 0, 0, .0625, 2.125, .625, c); v.box(-.0625, .75, .125, .0625, 1.75, .5, '2a3f52'); put('u_tuer_' + f, v, bottom=True)
wagen()
def name(n, t):   # Stationsschild, von vorn und hinten lesbar gebaut wird nur vorn
  w = len(t) * 6 / 24 / 2 + .25; v = V(1 / 24, -w - .1, -.1, -.05, w + .1, .75, .15); v.box(-w, 0, 0, w, .62, .06, '1c4f86'); v.box(-w, 0, .0, w, .06, .08, 'e:dfeaf6'); put('u_name_' + n, v, text(t, 0, .2, .06, 'e:ffffff', u=1 / 24), bottom=True)
for n, t in (('n', 'KLINIK'), ('s', 'ERZHANDEL'), ('w', 'APOTHEKE'), ('e', 'HOCHHAUS'), ('b', 'ERZSTADT SÜD')): name(n, t)
def u_schild(v): v.box(-.06, 0, -.06, .06, 2.6, .06, GR); v.box(-.45, 2.5, -.12, .45, 3.4, .12, '1f5fb0')
P('u_schild', (-.6, 0, -.3, .6, 3.6, .3), u_schild, extra=[text('U', 0, 2.68, .12, 'e:ffffff', u=.11)])
for f, c in LIN.items(): put('u_linie_' + f, text('U1' if f == 'r' else 'U2', 0, 0, 0, 'e:ffffff', c, u=.045), bottom=True)
put('u_ziel_r', text('U1 RING', 0, 0, 0, 'e:ffb52e', '14171c', u=.034), bottom=True); put('u_ziel_b', text('U2 BERG', 0, 0, 0, 'e:ffb52e', '14171c', u=.034), bottom=True); put('u_aus', text('AUSGANG', 0, 0, 0, 'e:ffffff', '2f8a4a', u=.045), bottom=True); put('u_not', text('NOTAUSGANG', 0, 0, 0, 'e:d8ffe0', '1f6b38', u=.035), bottom=True); put('u_gleise', text('ZU DEN ZÜGEN', 0, 0, 0, 'e:ffffff', '1c4f86', u=.04), bottom=True); put('u_um', text('U2 SÜD', 0, 0, 0, 'e:ffffff', LIN['b'], u=.045), bottom=True)
def automat(v): v.box(-.45, 0, -.35, .45, 1.95, .35, 'd8432e'); v.box(-.45, 1.75, -.35, .45, 1.95, .37, 'f4f1ea'); v.box(-.3, 1.05, .35, .3, 1.55, .38, 'e:9fe0ff'); v.box(-.3, .8, .35, -.05, .95, .38, DU); v.box(.05, .8, .35, .3, .95, .38, GELB); v.box(-.25, .35, .35, .25, .55, .38, DU)
P('u_automat', (-.5, 0, -.4, .5, 2, .45), automat)
P('u_sperre', (-.25, 0, -.8, .25, 1.2, .8), lambda v: [v.box(-.16, 0, -.7, .16, 1.02, .7, HG), v.box(-.16, 1.02, -.7, .16, 1.08, .7, DU), v.box(-.1, .7, .7, .1, .9, .72, 'e:7dff9a'), v.box(-.1, 1.08, .2, .1, 1.12, .5, 'e:9fe0ff')])
P('u_klappe', (0, 0, -.1, .7, 1.1, .1), lambda v: [v.box(0, .25, -.03, .55, .95, .03, 'e0584a'), v.box(0, .25, -.03, .06, 1, .03, DU)])
P('u_zaun', (-.6, 0, -.1, .6, 1.2, .1), lambda v: [v.box(-.5, .1, -.03, .5, 1.0, .03, '9fc4d4'), v.box(-.5, 1.0, -.06, .5, 1.08, .06, HG), v.box(-.06, 0, -.05, .06, 1.0, .05, GR)])
P('u_bank', (-1.1, 0, -.4, 1.1, 1.1, .4), lambda v: [v.box(x, .42, -.25, x + .46, .5, .25, c) for x, c in ((-1, 'd8432e'), (-.48, '2f6fb0'), (.04, 'd8432e'), (.54, '2f6fb0'))] + [v.box(x, .5, -.3, x + .46, .95, -.22, c) for x, c in ((-1, 'd8432e'), (-.48, '2f6fb0'), (.04, 'd8432e'), (.54, '2f6fb0'))] + [v.box(-1, .3, -.06, 1, .42, .06, GR), v.box(-.8, 0, -.2, -.7, .35, .2, GR), v.box(.7, 0, -.2, .8, .35, .2, GR)])
P('u_muell', (-.3, 0, -.3, .3, 1.1, .3), lambda v: [v.box(-.25, .1, -.2, .25, .95, .2, HG), v.box(-.25, .95, -.2, .25, 1.0, .2, DU), v.box(-.15, .7, .2, .15, .85, .22, DU), v.box(-.06, 0, -.06, .06, .1, .06, DU)])
P('u_kamera', (-.2, -.5, -.3, .2, .1, .4), lambda v: [v.box(-.04, -.2, -.04, .04, .06, .04, GR), v.box(-.1, -.38, -.16, .1, -.2, .24, 'eef0f2'), v.box(-.06, -.34, .24, .06, -.24, .28, DU), v.box(.02, -.38, .24, .06, -.36, .28, 'e:ff4a3a')])
P('u_lampe', (-1.6, -.2, -.2, 1.6, .1, .2), lambda v: [v.box(-1.5, -.06, -.14, 1.5, .06, .14, HG), v.box(-1.44, -.12, -.1, 1.44, -.06, .1, 'e:fff3d6')])
P('u_luft', (-.7, -.4, 0, .7, .4, .1), lambda v: [v.box(-.6, -.35, 0, .6, .35, .06, GR)] + [v.box(-.54, -.3 + k * .125, .06, .54, -.25 + k * .125, .08, DU) for k in range(5)])
P('u_feuer', (-.3, 0, 0, .3, .8, .3), lambda v: [v.box(-.22, 0, 0, .22, .7, .2, 'd8322a'), v.box(-.06, .15, .2, .06, .5, .24, 'f4f1ea')])
P('u_saeule', (-.4, 0, -.4, .4, 6, .4), lambda v: [v.box(-.25, 0, -.25, .25, 5.9, .25, 'd9dde2'), v.box(-.31, 0, -.31, .31, .35, .31, GR), v.box(-.27, 1.9, -.27, .27, 2.15, .27, 'c8323a'), v.box(-.31, 5.6, -.31, .31, 5.9, .31, HG)], u=1 / 16)
def karte(v):   # Netzplan: rote Ringlinie, blaue Berglinie, Umstieg weiß
  v.box(-1.1, 0, 0, 1.1, 1.5, .06, DU); v.box(-1.04, .06, .06, 1.04, 1.44, .08, 'e:f4f7fa'); q = lambda a, b, c, d, col, z=.1: v.box(a, b, .08, c, d, z, col)
  R_, B_ = 'e:d23a40', 'e:2f78c4'; q(-.42, .52, .42, .58, R_); q(-.42, 1.02, .42, 1.08, R_); q(-.42, .52, -.36, 1.08, R_); q(.36, .52, .42, 1.08, R_); q(-.8, .2, .8, .26, B_); q(-.8, 1.12, .8, 1.18, B_); q(-.8, .2, -.74, 1.18, B_); q(.74, .2, .8, 1.18, B_)
  for x, y in ((0, 1.1), (0, .55), (-.39, .8), (.39, .8), (0, .23)): q(x - .07, y - .07, x + .07, y + .07, 'e:20262e', .11); q(x - .04, y - .04, x + .04, y + .04, 'e:ffffff', .12)
P('u_karte', (-1.2, 0, 0, 1.2, 1.6, .2), karte, u=1 / 32)
for i, (t, bg, c, bild) in enumerate((('DÖNER 5', 'c8323a', 'ffe9b0', 'e8b63a'), ('ERZ KAUFEN', '2b3a55', 'ffd23a', '6ad0ff'), ('HELM AUF', 'ffb52e', '2a2f36', 'd8432e'), ('KAKAO HEISS', '5a3a28', 'fff3d6', 'f4f1ea'))):
  w = 1.5; v = V(1 / 20, -w - .1, -.1, 0, w + .1, 1.9, .2); v.box(-w, 0, 0, w, 1.8, .05, HG); v.box(-w + .08, .08, .05, w - .08, 1.72, .07, bg); v.box(-.35, .8, .07, .35, 1.45, .1, bild); v.box(-.25, .9, .1, .25, 1.35, .13, mul(bild, .85)); put('u_werb_%d' % i, v, text(t, 0, .3, .07, c, u=1 / 24), bottom=True)
index, blob_, off = {}, bytearray(), 0
for k, vs in ASSETS.items():
  a = np.array([v[:3] for v in vs]) / 64; index[k] = {'o': off, 'n': len(vs), 'b': [round(float(q), 3) for q in (*a.min(0), *a.max(0))]}; off += len(vs)
  for x, y, z, nx, ny, nz, r, g, b, al in vs: blob_ += struct.pack('<hhhhbbbBBBBB', x, y, z, 0, nx, ny, nz, 0, r, g, b, al)
js = json.dumps(index, separators=(',', ':')).encode(); pad = (4 - (8 + len(js)) % 4) % 4
open(sys.argv[-1], 'wb').write(b'ERZM' + struct.pack('<I', len(js) + pad) + js + b' ' * pad + blob_)
print(len(index), 'Modelle', off // 3, 'Dreiecke', len(blob_) >> 10, 'KB')
