# Erzbomber – Stadt-Assets in Blender (headless, bpy 5.x)
# Baut Gebäude, Laden, Autos, Menschen-Teile und Stadtmöbel als echte Meshes (Bevel, Fensterrahmen, Text),
# exportiert sie als Vertexfarben-Dreiecke in img/erz/stadt.bin (Format siehe export()).
# Koordinaten: Blender X = Spiel x, Blender -Y = Spiel z (Vorderseite schaut nach -Y), Blender Z = Spiel y. 1 Einheit = 1 Block.
import bpy, bmesh, math, json, struct, random, sys
from mathutils import Matrix, Vector

random.seed(7)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
SC = bpy.context.scene

# Palette: (Name, Farbe, Code)  Code: n = normal, e = leuchtend, t1..t4 = Färbung im Spiel (Kleidung oben/Lack, unten, Haut, Haare)
PAL = [
  ('wall_cream', 'e9dfc8', 'n'), ('wall_white', 'eeeeea', 'n'), ('wall_brick', 'a5503a', 'n'), ('wall_sage', 'a9bfa0', 'n'), ('wall_blue', '8aa6c4', 'n'),
  ('wall_ochre', 'd8a55a', 'n'), ('wall_gray', '9a9ea6', 'n'), ('wall_dark', '4a4f58', 'n'), ('trim', 'f6f3ec', 'n'), ('trim_dark', '3a3d44', 'n'),
  ('glass', '2f4a63', 'n'), ('glass_lit', 'ffd890', 'e'), ('glass_shop', '5f86a3', 'n'), ('roof_red', 'a1402e', 'n'), ('roof_gray', '575c66', 'n'),
  ('roof_flat', '7b7f86', 'n'), ('door', '6b4a32', 'n'), ('metal', 'b8bec6', 'n'), ('metal_dark', '30333a', 'n'), ('wood', '9b6b43', 'n'),
  ('green', '4e8c3a', 'n'), ('green_dark', '386b2b', 'n'), ('flower_r', 'e0475a', 'n'), ('flower_y', 'f2c94c', 'n'), ('awn_r', 'd2463d', 'n'),
  ('awn_w', 'f4efe6', 'n'), ('awn_g', '2f8f5b', 'n'), ('sign_bg', '20242c', 'n'), ('sign_gold', 'ffcf4a', 'e'), ('lamp', 'fff1c4', 'e'),
  ('concrete', 'b9b7b0', 'n'), ('black', '1b1c20', 'n'), ('rubber', '232428', 'n'), ('chrome', 'd6dbe0', 'n'), ('headl', 'fff7d6', 'e'),
  ('taill', 'e0302a', 'e'), ('paint', 'ffffff', 't1'), ('top', 'ffffff', 't1'), ('bottom', 'ffffff', 't2'), ('skin', 'ffffff', 't3'),
  ('skin_dark', 'cfcfcf', 't3'), ('hair', 'ffffff', 't4'), ('shoe', '2a2a2e', 'n'), ('eye', '17181c', 'n'), ('eye_w', 'f5f5f2', 'n'),
  ('mouth', '7a3b36', 'n'), ('suit', '1d1f26', 'n'), ('shirt_w', 'f2f2f0', 'n'), ('tie', '8a1020', 'n'), ('box', '3a2a20', 'n'),
  ('box_band', 'b08a3a', 'n'), ('beard', 'b06a2a', 'n'), ('hood', '2f7d3a', 'n'), ('bag', '6d4b2e', 'n'), ('cafe_sign', 'f6e7c8', 'e'),
  ('neon', '58e0ff', 'e'), ('v_blue', '3a78d6', 'n'), ('v_yel', 'f0c53a', 'n'), ('v_ora', 'ec8f2e', 'n'), ('v_red', 'cf4a3a', 'n'), ('v_mint', '7fd3b0', 'n'),
  ('rim_red', 'e0342c', 'n'), ('rim_green', '5cbf3a', 'n'), ('rim_yel', 'f6c232', 'n'), ('rim_blue', '2c5fb8', 'n'), ('roof_w', 'eceef0', 'n'),
  ('pad', 'b9bcc3', 'n'), ('court', 'd27a3c', 'n'), ('line_w', 'ffffff', 'n'), ('water', '5cc0ee', 'e'), ('crane', 'f2c230', 'n'),
  ('bun', 'd9963a', 'n'), ('meat', '5a3220', 'n'), ('lettuce', '6cc43a', 'n'), ('cheese', 'f6c232', 'n'), ('fries', 'f8d850', 'n'),
  ('turb', 'f2f4f6', 'n'), ('leaf_l', '74c44a', 'n'), ('leaf_m', '5aa83a', 'n'), ('pine', '2f7a3a', 'n'), ('shadow', '34363b', 'n'), ('bark', '6e4a2c', 'n'), ('ore_b', '5ad1ff', 'e'), ('shelf', '7a5638', 'n'), ('counter', '5a3f2a', 'n'),
]
PI = {n: i for i, (n, c, k) in enumerate(PAL)}
MATS = []
for n, c, k in PAL:
  m = bpy.data.materials.new(n); MATS.append(m)

def new_bm(): return bmesh.new()
def faces_of(verts): return {f for v in verts for f in v.link_faces}
def setmat(geom, mat):
  for f in faces_of(geom): f.material_index = PI[mat]

def box(bm, cx, cy, cz, sx, sy, sz, mat, rz=0.0):
  M = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1))
  r = bmesh.ops.create_cube(bm, size=1.0, matrix=M); setmat(r['verts'], mat); return r['verts']
def cyl(bm, cx, cy, cz, r, d, mat, seg=12, axis='Z', r2=None):
  rot = Matrix.Identity(4)
  if axis == 'X': rot = Matrix.Rotation(math.pi / 2, 4, 'Y')
  if axis == 'Y': rot = Matrix.Rotation(math.pi / 2, 4, 'X')
  M = Matrix.Translation((cx, cy, cz)) @ rot
  v = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=(r if r2 is None else r2), depth=d, matrix=M)['verts']
  setmat(v, mat); return v
def sphere(bm, cx, cy, cz, r, mat, u=12, v=8, sx=1, sy=1, sz=1):
  M = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1))
  vv = bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r, matrix=M)['verts']; setmat(vv, mat); return vv
def prism(bm, x0, x1, y0, y1, z0, h, mat, along='X'):   # Satteldach: First entlang X (oder Y)
  if along == 'X':
    pts = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, (y0 + y1) / 2, z0 + h), (x1, (y0 + y1) / 2, z0 + h)]
    fs = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
  else:
    pts = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), ((x0 + x1) / 2, y0, z0 + h), ((x0 + x1) / 2, y1, z0 + h)]
    fs = [(0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5), (0, 3, 2, 1)]
  vs = [bm.verts.new(p) for p in pts]
  for f in fs: bm.faces.new([vs[i] for i in f]).material_index = PI[mat]
  return vs
SMOOTH = ('bomb_', 'tree_', 'bush', 'p_head')
def obj(name, bm, bevel=0.03):
  if name.startswith(SMOOTH):   # glatte Schattierung, harte Kanten nur an echten Knicken (> 40°)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
      if not e.is_manifold or e.calc_face_angle(0) > math.radians(40): e.smooth = False
  me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
  for m in MATS: me.materials.append(m)
  o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
  if bevel:
    b = o.modifiers.new('bev', 'BEVEL'); b.width = bevel; b.segments = 1; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
  return o
def text(name, s, x, y, z, size, mat, depth=0.06, rx=math.pi / 2):
  c = bpy.data.curves.new(name, 'FONT'); c.body = s; c.size = size; c.extrude = depth; c.align_x = 'CENTER'; c.align_y = 'CENTER'
  o = bpy.data.objects.new(name, c); SC.collection.objects.link(o)
  o.location = (x, y, z); o.rotation_euler = (rx, 0, 0)
  c.materials.append(MATS[PI[mat]])
  return o

# ---------- Fassaden-Bausteine ----------
def window(bm, x, z, w, hgt, yf, lit=False, frame='trim', sill=True, cross=True, glass=None):
  g = glass or ('glass_lit' if lit else 'glass')
  box(bm, x, yf - 0.03, z, w, 0.06, hgt, g)                              # Scheibe (leicht vor der Wand)
  t = 0.12
  box(bm, x, yf - 0.08, z + hgt / 2, w + t * 2, 0.14, t, frame); box(bm, x, yf - 0.08, z - hgt / 2, w + t * 2, 0.14, t, frame)
  box(bm, x - w / 2, yf - 0.08, z, t, 0.14, hgt, frame); box(bm, x + w / 2, yf - 0.08, z, t, 0.14, hgt, frame)
  if cross: box(bm, x, yf - 0.07, z, 0.06, 0.1, hgt, frame); box(bm, x, yf - 0.07, z + hgt * 0.15, w, 0.1, 0.06, frame)
  if sill: box(bm, x, yf - 0.16, z - hgt / 2 - 0.08, w + 0.4, 0.3, 0.1, 'trim')
def facade(bm, x0, x1, yf, floors, fh, z0, cols, w=1.2, hgt=1.6, lit=0.18, skip_ground=False, **kw):
  for f in range(floors):
    if skip_ground and f == 0: continue
    for c in range(cols):
      x = x0 + (c + 0.5) * (x1 - x0) / cols
      window(bm, x, z0 + f * fh + fh * 0.55, w, hgt, yf, lit=random.random() < lit, **kw)
def side_windows(bm, xs, y0, y1, floors, fh, z0, cols, lit=0.15):   # Fenster an der Seitenwand (schauen nach ±X)
  for sgn, xw in xs:
    for f in range(floors):
      for c in range(cols):
        y = y0 + (c + 0.5) * (y1 - y0) / cols; z = z0 + f * fh + fh * 0.55
        g = 'glass_lit' if random.random() < lit else 'glass'
        box(bm, xw + sgn * 0.03, y, z, 0.06, 1.1, 1.5, g)
        box(bm, xw + sgn * 0.08, y, z + 0.8, 0.14, 1.34, 0.12, 'trim'); box(bm, xw + sgn * 0.08, y, z - 0.8, 0.14, 1.34, 0.12, 'trim')
        box(bm, xw + sgn * 0.08, y - 0.61, z, 0.14, 0.12, 1.5, 'trim'); box(bm, xw + sgn * 0.08, y + 0.61, z, 0.14, 0.12, 1.5, 'trim')
def door(bm, x, yf, w=1.4, h=2.4, mat='door'):
  box(bm, x, yf - 0.05, h / 2 + 0.25, w, 0.1, h, mat)
  box(bm, x, yf - 0.1, h + 0.35, w + 0.4, 0.2, 0.2, 'trim'); box(bm, x - w / 2 - 0.1, yf - 0.1, h / 2 + 0.25, 0.2, 0.2, h, 'trim'); box(bm, x + w / 2 + 0.1, yf - 0.1, h / 2 + 0.25, 0.2, 0.2, h, 'trim')
  box(bm, x + w * 0.3, yf - 0.14, 1.3, 0.08, 0.1, 0.25, 'metal')
  box(bm, x, yf - 0.4, 0.12, w + 1, 0.8, 0.24, 'concrete')                # Stufe
def flowerbox(bm, x, yf, z, w):
  box(bm, x, yf - 0.3, z, w, 0.35, 0.3, 'wood')
  for i in range(int(w * 3)): sphere(bm, x - w / 2 + 0.2 + i * 0.33, yf - 0.32, z + 0.28, 0.17, random.choice(['flower_r', 'flower_y', 'green']), u=6, v=4)
def balcony(bm, x, yf, z, w, rail='metal_dark', glassrail=False):
  box(bm, x, yf - 0.7, z, w, 1.4, 0.18, 'concrete')
  if glassrail: box(bm, x, yf - 1.38, z + 0.55, w, 0.06, 0.9, 'glass_shop'); box(bm, x, yf - 1.38, z + 1.02, w, 0.1, 0.08, 'metal')
  else:
    box(bm, x, yf - 1.38, z + 1.0, w, 0.08, 0.08, rail)
    for i in range(int(w / 0.3) + 1): box(bm, x - w / 2 + i * 0.3, yf - 1.38, z + 0.55, 0.05, 0.05, 0.9, rail)
    for sx in (-1, 1): box(bm, x + sx * w / 2, yf - 0.7, z + 1.0, 0.08, 1.4, 0.08, rail)
def awning(bm, x, yf, z, w, c1, c2, depth=1.6):
  n = max(4, int(w / 0.5))
  for i in range(n):
    m = c1 if i % 2 == 0 else c2
    v = box(bm, x - w / 2 + (i + 0.5) * w / n, yf - depth / 2, z, w / n, depth, 0.08, m)
    bmesh.ops.rotate(bm, verts=v, cent=(x, yf, z), matrix=Matrix.Rotation(-0.35, 3, 'X'))
  box(bm, x, yf - depth * 0.95, z - 0.62, w, 0.06, 0.35, c1)
def cornice(bm, x0, x1, yf, z, mat='trim'):
  box(bm, (x0 + x1) / 2, yf - 0.2, z, x1 - x0 + 0.4, 0.4, 0.25, mat); box(bm, (x0 + x1) / 2, yf - 0.12, z - 0.2, x1 - x0 + 0.2, 0.24, 0.15, mat)

# ---------- Gebäude ----------
def b_town(name, wall, roof):
  bm = new_bm(); W, Dp, fl, fh = 9.0, 9.0, 3, 3.1; H = fl * fh
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, wall); box(bm, 0, Dp / 2, 0.3, W + 0.2, Dp + 0.2, 0.6, 'concrete')
  prism(bm, -W / 2 - 0.35, W / 2 + 0.35, -0.45, Dp + 0.45, H, 3.6, roof)
  box(bm, 2.4, Dp * 0.6, H + 2.4, 0.9, 0.9, 2.6, 'wall_brick'); box(bm, 2.4, Dp * 0.6, H + 3.75, 1.1, 1.1, 0.2, 'trim_dark')
  facade(bm, -W / 2, W / 2, 0, fl, fh, 0, 3, skip_ground=True)
  window(bm, -2.6, 1.7, 1.3, 1.6, 0); window(bm, 2.6, 1.7, 1.3, 1.6, 0, lit=True); door(bm, 0, 0)
  for x in (-3, 0, 3): flowerbox(bm, x, 0, fh + 0.6, 1.4)
  balcony(bm, 0, 0, 2 * fh + 0.25, 3.2)
  for i in range(fl): cornice(bm, -W / 2, W / 2, 0, (i + 1) * fh - 0.1)
  box(bm, -1.6, -0.35, H + 1.5, 1.6, 1.4, 1.6, wall); prism(bm, -2.5, -0.7, -1.1, 0.4, H + 2.3, 0.9, roof, along='Y'); window(bm, -1.6, H + 1.45, 0.9, 0.9, -1.05, cross=False, sill=False)
  side_windows(bm, [(-1, -W / 2), (1, W / 2)], 1.5, Dp - 1.5, fl, fh, 0, 2)
  return obj(name, bm, 0)
def b_apart(name, wall):
  bm = new_bm(); W, Dp, fl, fh = 12.0, 10.0, 5, 3.0; H = fl * fh
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, wall); box(bm, 0, Dp / 2, H + 0.25, W + 0.3, Dp + 0.3, 0.5, 'trim_dark')
  for i in range(1, fl): box(bm, 0, -0.12, i * fh, W + 0.1, 0.26, 0.22, 'trim')
  box(bm, 0, -0.06, fh / 2, W, 0.14, fh, 'wall_dark')
  for x in (-4, 4): window(bm, x, 1.4, 3.0, 2.2, -0.14, frame='metal_dark', sill=False, cross=False, glass='glass_shop')
  door(bm, 0, -0.14, w=1.8, mat='glass_shop')
  for f in range(1, fl):
    for c in range(4):
      x = -W / 2 + (c + 0.5) * W / 4
      window(bm, x, f * fh + 1.6, 1.9, 1.9, 0, lit=random.random() < 0.2, frame='metal_dark', sill=False, cross=False)
    if f % 2 == 1:
      for x in (-3, 3): balcony(bm, x, 0, f * fh + 0.25, 3.6, glassrail=True)
  for x, y in ((-3, 4), (2.5, 6)): box(bm, x, y, H + 1, 1.6, 1.2, 1, 'metal'); cyl(bm, x + 0.3, y, H + 1.55, 0.4, 0.2, 'metal_dark', seg=10)
  box(bm, 4, 2, H + 1.7, 0.12, 0.12, 2.4, 'metal')
  side_windows(bm, [(-1, -W / 2), (1, W / 2)], 1.5, Dp - 1.5, fl, fh, 0, 3)
  return obj(name, bm, 0)
def b_brick(name, sign):
  bm = new_bm(); W, Dp, fl, fh = 10.0, 9.0, 4, 3.1; H = fl * fh
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, 'wall_brick')
  for z in range(1, int(H / 0.6)):   # Ziegelfugen-Andeutung
    if z % 2 == 0: box(bm, 0, -0.02, z * 0.6, W, 0.04, 0.04, 'wall_cream')
  box(bm, 0, -0.05, fh / 2, W, 0.12, fh, 'trim_dark')
  window(bm, -2.2, 1.6, 4.0, 2.0, -0.12, frame='trim_dark', sill=False, cross=False, glass='glass_lit'); door(bm, 2.8, -0.12, mat='door')
  box(bm, 0, -0.35, fh - 0.25, W - 0.6, 0.3, 0.7, 'sign_bg')
  text(name + '__t', sign, 0, -0.52, fh - 0.25, 0.55, 'sign_gold')
  awning(bm, -2.2, -0.1, fh - 0.75, 4.4, 'awn_g', 'awn_w', 1.4)
  facade(bm, -W / 2, W / 2, 0, fl, fh, 0, 3, skip_ground=True, lit=0.25)
  cornice(bm, -W / 2, W / 2, 0, H + 0.1, 'trim'); box(bm, 0, Dp / 2, H + 0.35, W + 0.6, Dp + 0.6, 0.3, 'trim')
  for x in (-W / 2 + 0.25, W / 2 - 0.25): box(bm, x, -0.15, H / 2, 0.5, 0.3, H, 'trim')
  side_windows(bm, [(-1, -W / 2), (1, W / 2)], 1.5, Dp - 1.5, fl, fh, 0, 2)
  return obj(name, bm, 0)
def b_cafe(name):
  bm = new_bm(); W, Dp, fl, fh = 10.0, 8.0, 2, 3.3; H = fl * fh
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, 'wall_ochre'); prism(bm, -W / 2 - 0.3, W / 2 + 0.3, -0.4, Dp + 0.4, H, 2.6, 'roof_red')
  window(bm, -1.5, 1.6, 5.2, 2.2, -0.05, frame='trim_dark', sill=False, cross=True, glass='glass_lit'); door(bm, 3.4, -0.05, w=1.3, mat='wood')
  awning(bm, -1, -0.1, fh - 0.4, 7.5, 'awn_r', 'awn_w', 1.8)
  box(bm, 0, -0.3, fh + 0.5, 4.2, 0.2, 0.8, 'trim_dark'); text(name + '__t', 'CAFÉ', 0, -0.42, fh + 0.5, 0.6, 'cafe_sign')
  facade(bm, -W / 2, W / 2, 0, fl, fh, 0, 3, skip_ground=True, lit=0.3)
  for x in (-3, 0): flowerbox(bm, x, 0, fh + 0.7, 1.4)
  for tx in (-3.0, 0.5):   # Tische und Stühle draußen
    cyl(bm, tx, -2.6, 0.38, 0.06, 0.76, 'metal_dark', seg=8); cyl(bm, tx, -2.6, 0.78, 0.5, 0.06, 'shirt_w', seg=14)
    for sx in (-0.75, 0.75): box(bm, tx + sx, -2.6, 0.24, 0.45, 0.45, 0.06, 'wood'); box(bm, tx + sx * 1.35, -2.6, 0.48, 0.06, 0.45, 0.55, 'wood')
  side_windows(bm, [(-1, -W / 2), (1, W / 2)], 1.5, Dp - 1.5, fl, fh, 0, 2)
  return obj(name, bm, 0)
def b_tower(name):
  bm = new_bm(); W, Dp, fl, fh = 11.0, 11.0, 8, 3.0; H = fl * fh
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, 'glass_shop'); box(bm, 0, Dp / 2, fh / 2, W + 0.2, Dp + 0.2, fh, 'wall_gray')
  for i in range(0, 12): x = -W / 2 + i * W / 11; box(bm, x, -0.06, H / 2 + fh / 2, 0.16, 0.16, H - fh, 'metal'); box(bm, x, Dp + 0.06, H / 2 + fh / 2, 0.16, 0.16, H - fh, 'metal')
  for i in range(0, 12): y = i * Dp / 11; box(bm, -W / 2 - 0.06, y, H / 2 + fh / 2, 0.16, 0.16, H - fh, 'metal'); box(bm, W / 2 + 0.06, y, H / 2 + fh / 2, 0.16, 0.16, H - fh, 'metal')
  for f in range(1, fl + 1): box(bm, 0, Dp / 2, f * fh, W + 0.25, Dp + 0.25, 0.18, 'metal')
  for f in range(1, fl):
    for c in range(5):
      if random.random() < 0.22: box(bm, -W / 2 + (c + 0.5) * W / 5, -0.02, f * fh + 1.5, 1.9, 0.04, 2.4, 'glass_lit')
  door(bm, 0, -0.1, w=2.4, mat='glass_shop'); box(bm, 0, -1.2, fh, 5, 2.4, 0.2, 'metal_dark')
  box(bm, 0, Dp / 2, H + 0.8, W - 2, Dp - 2, 1.6, 'wall_gray'); cyl(bm, 2, Dp / 2, H + 4, 0.1, 5, 'metal', seg=8); sphere(bm, 2, Dp / 2, H + 6.6, 0.22, 'taill', u=8, v=6)
  return obj(name, bm, 0)
def b_small(name, wall):
  bm = new_bm(); W, Dp, H = 8.0, 7.0, 3.2
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, wall); box(bm, 0, Dp / 2, 0.25, W + 0.2, Dp + 0.2, 0.5, 'concrete')
  prism(bm, -W / 2 - 0.4, W / 2 + 0.4, -0.5, Dp + 0.5, H, 2.8, 'roof_gray')
  window(bm, -2.3, 1.7, 1.4, 1.5, 0); window(bm, 2.3, 1.7, 1.4, 1.5, 0, lit=True); door(bm, 0, 0, w=1.2, mat='wood')
  for x in (-2.3, 2.3): flowerbox(bm, x, 0, 0.75, 1.5)
  for i in range(17): box(bm, -W / 2 + i * 0.5, -2.2, 0.45, 0.1, 0.1, 0.9, 'wood')   # Gartenzaun
  box(bm, 0, -2.2, 0.75, W, 0.08, 0.1, 'wood'); box(bm, 0, -2.2, 0.35, W, 0.08, 0.1, 'wood')
  side_windows(bm, [(-1, -W / 2), (1, W / 2)], 1.5, Dp - 1.5, 1, H, 0, 2)
  return obj(name, bm, 0)
def shop():
  bm = new_bm(); W, Dp, fl, fh = 12.0, 9.0, 2, 3.6; H = fl * fh
  box(bm, 0, Dp / 2, fh + (H - fh) / 2, W, Dp, H - fh, 'wall_blue'); box(bm, 0, Dp / 2, H + 0.3, W + 0.5, Dp + 0.5, 0.6, 'trim')
  box(bm, 0, 2.4 + (Dp - 2.4) / 2, fh / 2, W, Dp - 2.4, fh, 'wall_blue')          # Erdgeschoss hinten (massiv)
  box(bm, (-W / 2 - 5.1) / 2, 1.2, fh / 2, -5.1 + W / 2, 2.4, fh, 'wall_dark')     # Erdgeschoss vorne: links neben dem Fenster
  box(bm, (1.9 + W / 2) / 2, 1.2, fh / 2, W / 2 - 1.9, 2.4, fh, 'wall_dark')       # rechts (mit Tür)
  box(bm, -1.6, 1.2, (3.1 + fh) / 2, 7.0, 2.4, fh - 3.1, 'wall_dark')              # Sturz über dem Fenster
  box(bm, -1.6, 1.2, fh - 0.02, 7.0, 2.4, 0.04, 'wall_cream')                       # Decke innen
  # großes Schaufenster mit Blick ins Innere (Theke, Regale mit Erzen) – Platz für die Box links vorne
  box(bm, -1.6, 0.0, 2.95, 7.0, 0.05, 0.12, 'glass_shop'); box(bm, -1.6, 0.0, 0.42, 7.0, 0.05, 0.12, 'glass_shop')   # offenes Schaufenster (nur Rahmen)
  for x in (-3.9, -1.6, 0.7): box(bm, x, 0.0, 1.7, 0.08, 0.06, 2.6, 'trim_dark')
  cyl(bm, -2.4, 1.8, 2.9, 0.25, 0.1, 'lamp', seg=10); cyl(bm, 0.8, 1.8, 2.9, 0.25, 0.1, 'lamp', seg=10)
  for x in (-5.1, 1.9): box(bm, x, -0.12, 1.7, 0.2, 0.25, 2.8, 'trim_dark')
  box(bm, -1.6, -0.12, 3.05, 7.2, 0.25, 0.2, 'trim_dark'); box(bm, -1.6, -0.2, 0.35, 7.4, 0.4, 0.3, 'concrete')
  box(bm, -1.6, 2.36, 1.6, 7.0, 0.06, 3.0, 'wall_cream')        # Rückwand innen
  box(bm, -1.6, 1.25, 0.01, 6.8, 2.4, 0.02, 'wood')            # Boden innen
  box(bm, -0.6, 1.4, 0.55, 3.2, 0.8, 1.1, 'counter'); box(bm, -0.6, 1.4, 1.12, 3.4, 0.9, 0.06, 'wood')
  for sz in (0.9, 1.6, 2.3):
    box(bm, -1.6, 2.0, sz, 6.0, 0.35, 0.06, 'shelf')
    for i in range(7): sphere(bm, -4.2 + i * 0.85, 2.0, sz + 0.2, 0.15, random.choice(['ore_b', 'sign_gold', 'flower_r', 'metal']), u=6, v=4)
  door(bm, 3.9, -0.12, w=1.6, mat='glass_shop')
  awning(bm, -1.6, -0.15, fh - 0.2, 7.8, 'awn_r', 'awn_w', 1.6)
  box(bm, 0, -0.35, fh + 0.9, 8.6, 0.3, 1.2, 'sign_bg')
  text('shop__t', 'ERZHANDEL', 0.4, -0.52, fh + 0.9, 0.85, 'sign_gold')
  sphere(bm, -3.6, -0.55, fh + 0.9, 0.42, 'ore_b', u=8, v=6)
  facade(bm, -W / 2, W / 2, 0, fl, fh, 0, 3, skip_ground=True, lit=0.5)
  balcony(bm, 0, 0, fh + 0.2, 4)
  side_windows(bm, [(-1, -W / 2), (1, W / 2)], 1.5, Dp - 1.5, fl, fh, 0, 2)
  return obj('shop', bm, 0)

# ---------- Stadtmöbel ----------
def props():
  bm = new_bm()   # Laterne
  cyl(bm, 0, 0, 2.2, 0.09, 4.4, 'metal_dark', seg=8); cyl(bm, 0, 0, 0.15, 0.2, 0.3, 'metal_dark', seg=10)
  box(bm, 0, -0.45, 4.35, 0.08, 0.9, 0.08, 'metal_dark'); cyl(bm, 0, -0.85, 4.18, 0.24, 0.32, 'metal_dark', seg=10, r2=0.1); cyl(bm, 0, -0.85, 4.0, 0.18, 0.06, 'lamp', seg=10)
  obj('lamp', bm, 0.01)
  bm = new_bm()   # Bank
  for x in (-0.7, 0.7): box(bm, x, 0, 0.22, 0.08, 0.5, 0.44, 'metal_dark'); box(bm, x, 0.22, 0.6, 0.08, 0.08, 0.8, 'metal_dark')
  for i in range(3): box(bm, 0, -0.18 + i * 0.17, 0.46, 1.7, 0.14, 0.06, 'wood')
  for i in range(2): box(bm, 0, 0.25, 0.68 + i * 0.2, 1.7, 0.05, 0.14, 'wood')
  obj('bench', bm, 0.015)
  bm = new_bm(); cyl(bm, 0, 0, 0.45, 0.28, 0.9, 'awn_g', seg=12); cyl(bm, 0, 0, 0.93, 0.31, 0.08, 'metal_dark', seg=12); obj('bin', bm, 0.01)
  bm = new_bm(); cyl(bm, 0, 0, 1.3, 0.05, 2.6, 'metal', seg=8); cyl(bm, 0, -0.04, 2.55, 0.42, 0.05, 'awn_r', seg=8, axis='Y'); cyl(bm, 0, -0.07, 2.55, 0.32, 0.02, 'shirt_w', seg=8, axis='Y'); obj('sign', bm, 0.01)
  bm = new_bm(); cyl(bm, 0, 0, 0.35, 0.16, 0.7, 'awn_r', seg=10); sphere(bm, 0, 0, 0.72, 0.16, 'awn_r', u=10, v=6); cyl(bm, 0, 0, 0.45, 0.06, 0.5, 'metal', seg=6, axis='X'); obj('hydrant', bm, 0.01)
  for nm, h, s in (('tree', 4.6, 1.0), ('tree2', 3.6, 0.8)):
    bm = new_bm(); cyl(bm, 0, 0, h * 0.4, 0.16 * s, h * 0.8, 'bark', seg=8, r2=0.1 * s)
    for (dx, dy, dz, r) in ((0, 0, h * 0.85, 1.25), (0.6, 0.3, h * 0.7, 0.9), (-0.55, -0.35, h * 0.72, 0.95), (0.1, -0.5, h, 0.8), (-0.3, 0.5, h * 0.95, 0.85)):
      sphere(bm, dx * s, dy * s, dz, r * s, random.choice(['green', 'green_dark']), u=8, v=6)
    box(bm, 0, 0, 0.05, 1.2, 1.2, 0.1, 'concrete'); obj(nm, bm, 0)
  bm = new_bm(); box(bm, 0, 0, 0.3, 1.6, 0.6, 0.6, 'concrete')
  for i in range(5): sphere(bm, -0.6 + i * 0.3, 0, 0.7, 0.2, random.choice(['flower_r', 'flower_y', 'green', 'green_dark']), u=6, v=4)
  obj('planter', bm, 0.02)
  bm = new_bm(); cyl(bm, 0, 0, 0.005, 0.5, 0.01, 'shadow', seg=16); obj('shadow', bm, 0)

# ---------- Autos (Front schaut nach -Y; Lack = Färbung t1) ----------
def car(name, L, Wd, H, cabin, van=False):
  bm = new_bm()
  box(bm, 0, 0, 0.55, Wd, L, 0.6, 'paint')
  if van: box(bm, 0, 0.35, 1.35, Wd - 0.1, L - 0.9, 1.1, 'paint'); cab0, cab1 = -L / 2 + 0.55, L / 2 - 0.2
  else:
    v = box(bm, 0, cabin[0], 1.13, Wd - 0.25, cabin[1], 0.6, 'paint')
    top = [vv for vv in v if vv.co.z > 1.2]
    for vv in top: vv.co.y = vv.co.y * 0.72 + cabin[0] * 0.28   # schräge Front-/Heckscheibe
    cab0, cab1 = cabin[0] - cabin[1] / 2, cabin[0] + cabin[1] / 2
  zc = 1.35 if van else 1.13
  box(bm, 0, cab0 + (0.55 if van else 0.3), zc + 0.02, Wd - 0.35, 0.06, 0.45, 'glass')   # Frontscheibe
  for sx in (-1, 1):
    box(bm, sx * (Wd / 2 - 0.08), (cab0 + cab1) / 2, zc + 0.02, 0.06, (cab1 - cab0) * 0.8, 0.4, 'glass')
    for wy in (-L * 0.32, L * 0.32):
      cyl(bm, sx * (Wd / 2 - 0.12), wy, 0.36, 0.36, 0.28, 'rubber', seg=14, axis='X'); cyl(bm, sx * (Wd / 2 - 0.03), wy, 0.36, 0.2, 0.06, 'chrome', seg=10, axis='X')
    box(bm, sx * (Wd / 2 - 0.3), -L / 2 - 0.02, 0.62, 0.38, 0.06, 0.16, 'headl'); box(bm, sx * (Wd / 2 - 0.3), L / 2 + 0.02, 0.62, 0.36, 0.06, 0.14, 'taill')
    box(bm, sx * (Wd / 2 + 0.04), cab0 + 0.1, zc - 0.1, 0.12, 0.08, 0.1, 'black')    # Spiegel
  box(bm, 0, -L / 2 - 0.05, 0.36, Wd + 0.04, 0.12, 0.18, 'black'); box(bm, 0, L / 2 + 0.05, 0.36, Wd + 0.04, 0.12, 0.18, 'black')
  box(bm, 0, -L / 2 - 0.03, 0.58, 0.8, 0.05, 0.12, 'chrome')
  obj(name, bm, 0.05)

# ---------- Menschen (Teile mit Drehpunkt im Ursprung; Gesicht schaut nach -Y) ----------
def people():
  bm = new_bm()   # Kopf (Drehpunkt Hals)
  sphere(bm, 0, 0, 0.17, 0.15, 'skin', u=12, v=8, sz=1.12); cyl(bm, 0, 0, 0.0, 0.06, 0.12, 'skin', seg=8)
  for sx in (-1, 1):
    sphere(bm, sx * 0.055, -0.13, 0.2, 0.025, 'eye_w', u=6, v=4); sphere(bm, sx * 0.055, -0.15, 0.2, 0.014, 'eye', u=6, v=4)
    box(bm, sx * 0.055, -0.135, 0.245, 0.05, 0.02, 0.012, 'hair'); sphere(bm, sx * 0.15, 0, 0.17, 0.035, 'skin', u=6, v=4)
  box(bm, 0, -0.16, 0.16, 0.035, 0.04, 0.06, 'skin'); box(bm, 0, -0.14, 0.1, 0.06, 0.02, 0.015, 'mouth')
  obj('p_head', bm, 0)
  bm = new_bm(); sphere(bm, 0, 0.015, 0.22, 0.158, 'hair', u=12, v=8, sz=0.85); box(bm, 0, -0.08, 0.3, 0.24, 0.12, 0.05, 'hair'); obj('p_hair_short', bm, 0)
  bm = new_bm(); sphere(bm, 0, 0.02, 0.22, 0.162, 'hair', u=12, v=8, sz=0.9); box(bm, 0, 0.09, 0.05, 0.3, 0.1, 0.35, 'hair'); obj('p_hair_long', bm, 0)
  bm = new_bm(); sphere(bm, 0, 0.015, 0.22, 0.158, 'hair', u=12, v=8, sz=0.85); sphere(bm, 0, 0.13, 0.3, 0.08, 'hair', u=8, v=6); obj('p_hair_bun', bm, 0)
  bm = new_bm(); sphere(bm, 0, 0.01, 0.24, 0.16, 'top', u=12, v=6, sz=0.7); box(bm, 0, -0.17, 0.25, 0.22, 0.14, 0.03, 'top'); obj('p_cap', bm, 0)
  bm = new_bm(); cyl(bm, 0, 0, 0.3, 0.26, 0.02, 'suit', seg=16); cyl(bm, 0, 0, 0.38, 0.14, 0.17, 'suit', seg=14, r2=0.12); cyl(bm, 0, 0, 0.32, 0.145, 0.04, 'tie', seg=14); obj('p_fedora', bm, 0)
  bm = new_bm(); sphere(bm, 0, 0.01, 0.22, 0.175, 'hood', u=12, v=8, sz=1.05); cyl(bm, 0, 0.02, 0.42, 0.06, 0.18, 'hood', seg=8, r2=0.01); obj('p_hood', bm, 0)
  bm = new_bm(); sphere(bm, 0, -0.1, 0.06, 0.13, 'beard', u=10, v=6, sz=1.2); box(bm, 0, -0.15, 0.13, 0.16, 0.04, 0.03, 'beard'); obj('p_beard', bm, 0)
  bm = new_bm()
  for sx in (-1, 1): cyl(bm, sx * 0.055, -0.155, 0.2, 0.035, 0.01, 'metal_dark', seg=10, axis='Y')
  box(bm, 0, -0.155, 0.2, 0.04, 0.01, 0.01, 'metal_dark'); obj('p_glasses', bm, 0)
  # Oberkörper (Drehpunkt Hüfte, Höhe 0..0.62)
  for nm, w, d, mat, extra in (('p_torso_slim', 0.36, 0.2, 'top', None), ('p_torso_broad', 0.46, 0.26, 'top', None), ('p_torso_dress', 0.36, 0.2, 'top', 'dress'), ('p_suit', 0.42, 0.23, 'suit', 'suit')):
    bm = new_bm(); box(bm, 0, 0, 0.32, w, d, 0.6, mat); box(bm, 0, 0, 0.62, w * 0.85, d * 0.9, 0.06, mat); sphere(bm, 0, 0, 0.62, w * 0.25, 'skin', u=8, v=4)
    box(bm, 0, 0, 0.03, w * 0.95, d * 0.95, 0.08, 'bottom' if extra != 'suit' else 'suit')
    if extra == 'dress': cyl(bm, 0, 0, -0.25, 0.26, 0.55, 'top', seg=12, r2=0.17)
    if extra == 'suit':
      box(bm, 0, -d / 2 - 0.005, 0.42, 0.12, 0.02, 0.38, 'shirt_w'); box(bm, 0, -d / 2 - 0.015, 0.38, 0.05, 0.02, 0.32, 'tie')
      for sx in (-1, 1): box(bm, sx * 0.07, -d / 2 - 0.01, 0.43, 0.04, 0.02, 0.3, 'black')
    obj(nm, bm, 0.02)
  bm = new_bm(); cyl(bm, 0, 0, -0.26, 0.055, 0.52, 'top', seg=8); sphere(bm, 0, 0, -0.55, 0.06, 'skin', u=8, v=6); sphere(bm, 0, 0, 0, 0.07, 'top', u=8, v=6); obj('p_arm', bm, 0)
  bm = new_bm(); cyl(bm, 0, 0, -0.26, 0.06, 0.52, 'suit', seg=8); cyl(bm, 0, 0, -0.5, 0.055, 0.04, 'shirt_w', seg=8); sphere(bm, 0, 0, -0.56, 0.06, 'skin', u=8, v=6); obj('p_arm_suit', bm, 0)
  bm = new_bm(); cyl(bm, 0, 0, -0.4, 0.075, 0.8, 'bottom', seg=8); box(bm, 0, -0.05, -0.83, 0.12, 0.26, 0.1, 'shoe'); obj('p_leg', bm, 0)
  bm = new_bm(); cyl(bm, 0, 0, -0.4, 0.08, 0.8, 'suit', seg=8); box(bm, 0, -0.05, -0.83, 0.12, 0.27, 0.1, 'black'); obj('p_leg_suit', bm, 0)
  bm = new_bm(); box(bm, 0, 0.2, 0.36, 0.32, 0.18, 0.42, 'awn_g'); box(bm, 0, 0.3, 0.3, 0.24, 0.06, 0.18, 'awn_g'); obj('p_backpack', bm, 0.02)
  bm = new_bm(); box(bm, 0, 0, -0.62, 0.26, 0.1, 0.2, 'bag'); box(bm, 0, 0, -0.42, 0.02, 0.02, 0.3, 'bag'); obj('p_bag', bm, 0.01)
  bm = new_bm(); box(bm, 0, 0, 0.2, 0.42, 0.42, 0.4, 'box'); box(bm, 0, 0, 0.2, 0.44, 0.08, 0.42, 'box_band'); box(bm, 0, 0, 0.2, 0.08, 0.44, 0.42, 'box_band'); obj('p_box', bm, 0.02)

for nm, w, r in (('b_town1', 'wall_cream', 'roof_red'), ('b_town2', 'wall_sage', 'roof_gray')): b_town(nm, w, r)
b_apart('b_apart1', 'wall_white'); b_apart('b_apart2', 'wall_gray')
b_brick('b_brick1', 'BÄCKEREI'); b_brick('b_brick2', 'BUCHLADEN'); b_cafe('b_cafe'); b_tower('b_tower'); b_small('b_small1', 'wall_blue'); b_small('b_small2', 'wall_ochre')
shop(); props()
car('car_hatch', 3.9, 1.75, 1.4, (0.35, 2.0)); car('car_sedan', 4.5, 1.8, 1.4, (0.3, 2.3)); car('car_van', 4.9, 1.9, 2.0, None, van=True)
people()


# ---------- Stil 2.96: bunte Flachdach-Stadt (Vorlage: Low-Poly-Stadt) ----------
def roof_rim(bm, W, Dp, H, rim, ac=2):
  box(bm, 0, Dp / 2, H + 0.06, W - 0.2, Dp - 0.2, 0.12, 'roof_w')
  for (x, y, sx, sy) in ((0, 0, W + 0.3, 0.35), (0, Dp, W + 0.3, 0.35), (-W / 2, Dp / 2, 0.35, Dp + 0.3), (W / 2, Dp / 2, 0.35, Dp + 0.3)):
    box(bm, x, y, H + 0.35, sx, sy, 0.7, rim)
  for i in range(ac):
    x = -W / 4 + i * W / 2.6; y = Dp * (0.35 + 0.3 * (i % 2))
    box(bm, x, y, H + 0.6, 1.6, 1.2, 1.0, 'metal'); cyl(bm, x + 0.3, y - 0.61, H + 0.6, 0.35, 0.05, 'metal_dark', seg=10, axis='Y')
  box(bm, W / 2 - 1.2, Dp - 1.2, H + 0.9, 1.0, 1.0, 1.6, 'roof_w'); box(bm, W / 2 - 1.2, Dp - 1.2, H + 1.75, 1.2, 1.2, 0.12, 'metal')
def b_flat(name, wall, rim, W=9.0, Dp=8.0, fl=4, fh=2.9):
  bm = new_bm(); H = fl * fh
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, wall); box(bm, 0, Dp / 2, 0.15, W + 0.2, Dp + 0.2, 0.3, 'concrete')
  for f in range(fl):
    for c in range(3):
      x = -W / 2 + (c + 0.5) * W / 3
      if f == 0 and c == 1: door(bm, x, -0.14, w=1.5, mat='glass_shop'); box(bm, x, -0.7, 2.75, 2.4, 1.4, 0.15, rim); continue
      window(bm, x, f * fh + 1.5, 1.4, 1.5, 0, lit=random.random() < 0.15, frame='trim', sill=True, cross=False)
    if f and f % 2 == 0: balcony(bm, -W / 2 + W / 6, 0, f * fh + 0.2, 2.2)
  side_windows(bm, [(-1, -W / 2), (1, W / 2)], 1.5, Dp - 1.5, fl, fh, 0, 2)
  roof_rim(bm, W, Dp, H, rim); return obj(name, bm, 0)
def b_hosp():
  bm = new_bm(); W, Dp, fl, fh = 15.0, 10.0, 4, 3.0; H = fl * fh
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, 'wall_white'); box(bm, 0, Dp / 2, 0.15, W + 0.2, Dp + 0.2, 0.3, 'concrete')
  for f in range(fl):
    for c in range(5):
      x = -W / 2 + (c + 0.5) * W / 5
      if f == 0 and c == 2: continue
      window(bm, x, f * fh + 1.5, 1.6, 1.5, 0, lit=random.random() < 0.3, frame='trim', sill=False, cross=False)
    box(bm, 0, -0.1, f * fh + 0.05, W + 0.05, 0.2, 0.25, 'rim_red')
  door(bm, 0, -0.14, w=2.6, mat='glass_shop')
  box(bm, 0, -1.8, 3.0, 5.0, 3.6, 0.3, 'wall_white'); box(bm, 0, -1.8, 3.2, 5.2, 3.8, 0.12, 'rim_red')
  for x in (-2.3, 2.3): cyl(bm, x, -3.4, 1.5, 0.12, 3.0, 'metal', seg=8)
  box(bm, -5, -0.16, H - 1.3, 2.2, 0.1, 0.6, 'rim_red'); box(bm, -5, -0.16, H - 1.3, 0.6, 0.1, 2.2, 'rim_red')
  roof_rim(bm, W, Dp, H, 'rim_red', ac=1)
  cyl(bm, 1.5, Dp / 2, H + 0.16, 3.4, 0.08, 'pad', seg=24); cyl(bm, 1.5, Dp / 2, H + 0.18, 3.0, 0.06, 'rim_yel', seg=24); cyl(bm, 1.5, Dp / 2, H + 0.2, 2.75, 0.06, 'pad', seg=24)
  for dx in (-0.8, 0.8): box(bm, 1.5 + dx, Dp / 2, H + 0.25, 0.35, 2.6, 0.05, 'line_w')
  box(bm, 1.5, Dp / 2, H + 0.25, 1.6, 0.35, 0.05, 'line_w')
  o = obj('b_hosp', bm, 0); text('b_hosp__t', 'KLINIK', -0.5, -0.18, H - 0.6, 1.1, 'rim_red'); return o
def b_food(name, kind):
  bm = new_bm(); W, Dp, H = 10.0, 8.0, 3.6
  box(bm, 0, Dp / 2, H / 2, W, Dp, H, 'wall_white'); box(bm, 0, Dp / 2, 0.15, W + 0.2, Dp + 0.2, 0.3, 'concrete')
  for x in (-3, 3): window(bm, x, 1.7, 3.2, 2.3, -0.14, frame='metal_dark', sill=False, cross=False, glass='glass_shop')
  door(bm, 0, -0.14, w=1.6, mat='glass_shop'); awning(bm, 0, 0, 2.9, W - 0.5, 'awn_r', 'awn_w', depth=1.2)
  roof_rim(bm, W, Dp, H, 'rim_red' if kind != 'drug' else 'rim_green', ac=1)
  if kind == 'burger':
    cx, cy, z = -1.5, Dp / 2, H + 0.7
    cyl(bm, cx, cy, z - 0.3, 0.2, 0.8, 'metal_dark', seg=8)
    sphere(bm, cx, cy, z + 1.7, 1.6, 'bun', u=14, v=8, sz=0.55); cyl(bm, cx, cy, z + 1.15, 1.7, 0.35, 'meat', seg=16)
    cyl(bm, cx, cy, z + 1.4, 1.75, 0.12, 'cheese', seg=4); cyl(bm, cx, cy, z + 0.95, 1.75, 0.1, 'lettuce', seg=16)
    cyl(bm, cx, cy, z + 0.7, 1.6, 0.4, 'bun', seg=16)
  elif kind == 'fries':
    cx, cy, z = -1.5, Dp / 2, H + 0.6
    cyl(bm, cx, cy, z + 0.9, 1.1, 1.8, 'rim_red', seg=4, r2=1.4)
    for i in range(14): box(bm, cx - 0.9 + (i % 5) * 0.45, cy - 0.6 + (i // 5) * 0.55, z + 2.2 + random.random() * 0.6, 0.25, 0.25, 1.6, 'fries')
  else:
    cyl(bm, -2.5, -0.5, H - 0.3, 0.8, 0.2, 'rim_green', seg=16, axis='Y')
    box(bm, -2.5, -0.62, H - 0.3, 0.9, 0.05, 0.28, 'line_w'); box(bm, -2.5, -0.62, H - 0.3, 0.28, 0.05, 0.9, 'line_w')
  o = obj(name, bm, 0)
  text(name + '__t', {'burger': 'BURGER', 'fries': 'POMMES', 'drug': 'APOTHEKE'}[kind], 1.8, -0.2, 3.3, 0.6, 'rim_red' if kind != 'drug' else 'rim_green')
  return o
def misc():
  bm = new_bm()   # Turmkran
  for (x, y) in ((-0.6, -0.6), (0.6, -0.6), (-0.6, 0.6), (0.6, 0.6)): box(bm, x, y, 10, 0.18, 0.18, 20, 'crane')
  for z in range(1, 20, 2):
    box(bm, 0, -0.6, z, 1.3, 0.1, 0.1, 'crane'); box(bm, 0, 0.6, z, 1.3, 0.1, 0.1, 'crane'); box(bm, -0.6, 0, z + 1, 0.1, 1.3, 0.1, 'crane'); box(bm, 0.6, 0, z + 1, 0.1, 1.3, 0.1, 'crane')
  box(bm, 0, 0, 0.4, 3, 3, 0.8, 'concrete'); box(bm, 0, -0.3, 19.2, 2, 2, 1.6, 'crane'); box(bm, 0, -0.95, 19.3, 1.7, 0.05, 1.0, 'glass')
  box(bm, 5, 0, 20.4, 16, 0.9, 0.5, 'crane'); box(bm, -5, 0, 20.4, 6, 0.9, 0.5, 'crane'); box(bm, -6.5, 0, 19.6, 2.4, 1.6, 1.4, 'concrete')
  box(bm, 0, 0, 22.5, 0.4, 0.4, 4, 'crane'); box(bm, 10, 0, 14.5, 0.05, 0.05, 11.5, 'metal_dark'); box(bm, 10, 0, 8.6, 0.5, 0.5, 0.4, 'metal_dark')
  obj('crane', bm, 0)
  bm = new_bm()   # Rohbau
  for f in range(3): box(bm, 0, 4, f * 3 + 0.15, 12, 8, 0.3, 'concrete')
  for f in range(2):
    for x in (-5.8, -2, 2, 5.8):
      for y in (0.2, 4, 7.8): box(bm, x, y, f * 3 + 1.65, 0.4, 0.4, 2.7, 'concrete')
  box(bm, -3.9, 7.8, 1.65, 3.8, 0.3, 2.7, 'concrete'); box(bm, 3.9, 4, 4.65, 0.3, 7.6, 2.7, 'concrete')
  box(bm, 4, 0.5, 6.4, 3, 1.2, 0.5, 'wood'); obj('site', bm, 0)
  bm = new_bm()   # Bauzaun
  for x in range(5): box(bm, -4 + x * 2, 0, 0.9, 1.9, 0.06, 1.6, 'metal'); box(bm, -4 + x * 2, 0, 0.2, 0.4, 0.4, 0.4, 'rim_red')
  obj('fence', bm, 0)
  bm = new_bm()   # Brunnen
  cyl(bm, 0, 0, 0.35, 3.2, 0.7, 'concrete', seg=20); cyl(bm, 0, 0, 0.62, 2.85, 0.1, 'water', seg=20); cyl(bm, 0, 0, 1.2, 0.35, 1.8, 'concrete', seg=10)
  cyl(bm, 0, 0, 2.1, 1.1, 0.3, 'concrete', seg=14); cyl(bm, 0, 0, 2.28, 0.95, 0.06, 'water', seg=14); cyl(bm, 0, 0, 2.9, 0.12, 1.3, 'water', seg=8)
  obj('fountain', bm, 0)
  bm = new_bm()   # Basketballkorb
  cyl(bm, 0, 0.5, 1.6, 0.1, 3.2, 'metal_dark', seg=8); box(bm, 0, 0.1, 3.0, 0.1, 0.9, 0.1, 'metal_dark')
  box(bm, 0, -0.35, 3.3, 1.8, 0.08, 1.1, 'line_w'); box(bm, 0, -0.4, 3.2, 0.6, 0.05, 0.45, 'rim_red'); cyl(bm, 0, -0.65, 2.95, 0.25, 0.05, 'rim_red', seg=12)
  obj('hoop', bm, 0)
  bm = new_bm()   # Windrad (Mast)
  cyl(bm, 0, 0, 14, 0.7, 28, 'turb', seg=12, r2=0.4); box(bm, 0, 0.3, 28.4, 1.2, 3, 1.4, 'turb'); obj('turbine', bm, 0)
  bm = new_bm()   # Windrad-Rotor: Nabe im Ursprung, Blätter in der Blender-X/Z-Ebene (dreht im Spiel um die z-Achse)
  sphere(bm, 0, 0, 0, 0.6, 'turb', u=10, v=6, sy=1.4)
  for i in range(3):
    a = i * 2 * math.pi / 3
    M = Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((5.5, 0, 0)) @ Matrix.Diagonal((10.0, 0.15, 0.8, 1))
    r = bmesh.ops.create_cube(bm, size=1.0, matrix=M); setmat(r['verts'], 'turb')
  obj('rotor', bm, 0)
  bm = new_bm()   # runde Bäume und Tannen (wenig Polygone, für Wälder)
  cyl(bm, 0, 0, 1.0, 0.18, 2.0, 'bark', seg=6); sphere(bm, 0, 0, 2.9, 1.5, 'leaf_l', u=8, v=6); obj('tree_r', bm, 0)
  bm = new_bm(); cyl(bm, 0, 0, 1.0, 0.18, 2.0, 'bark', seg=6); sphere(bm, 0, 0, 2.6, 1.2, 'leaf_m', u=8, v=6, sz=1.25); obj('tree_o', bm, 0)
  bm = new_bm(); cyl(bm, 0, 0, 0.6, 0.18, 1.2, 'bark', seg=6); cyl(bm, 0, 0, 2.4, 1.4, 2.6, 'pine', seg=8, r2=0.6); cyl(bm, 0, 0, 4.2, 1.0, 2.2, 'pine', seg=8, r2=0.0); obj('tree_p', bm, 0)
  bm = new_bm(); sphere(bm, 0, 0, 0.5, 0.75, 'leaf_m', u=7, v=5, sz=0.8); sphere(bm, 0.6, 0.2, 0.4, 0.55, 'leaf_l', u=7, v=5); obj('bush', bm, 0)

b_flat('f_blue', 'v_blue', 'rim_yel'); b_flat('f_yel', 'v_yel', 'rim_blue', fl=5); b_flat('f_ora', 'v_ora', 'roof_w', W=10, fl=3); b_flat('f_red', 'v_red', 'roof_w', W=8, fl=4); b_flat('f_mint', 'v_mint', 'rim_red', W=11, fl=3)
b_hosp(); b_food('b_burger', 'burger'); b_food('b_fries', 'fries'); b_food('b_drug', 'drug'); misc()

# ---------- Bomben (2.98): echte runde 3D-Bomben. Färbung im Spiel: t1 = Körper, t2 = Akzent (Band/Typfarbe), t3 = Metall, t4 = Lunte ----------
def rivets(bm, r, z, n, mat='skin'):
  for i in range(n):
    a = i / n * 2 * math.pi; sphere(bm, math.cos(a) * r, math.sin(a) * r, z, 0.035 * (r / 0.55) + 0.01, mat, u=6, v=4)
def fuse_top(bm, r):   # Zünderkappe, Gewinde, gebogene Lunte
  cyl(bm, 0, 0, r * 0.93, r * 0.30, r * 0.20, 'skin', seg=16); cyl(bm, 0, 0, r * 1.06, r * 0.24, r * 0.08, 'skin', seg=16)
  for i in range(3): cyl(bm, 0, 0, r * (0.88 + i * 0.06), r * 0.315, r * 0.025, 'hair', seg=16)
  pts = [(0, 0, r * 1.08), (r * 0.04, 0, r * 1.2), (r * 0.12, 0, r * 1.3), (r * 0.24, 0, r * 1.36), (r * 0.34, 0, r * 1.36)]
  for (a, b) in zip(pts, pts[1:]):
    mx, my, mz = [(p + q) / 2 for p, q in zip(a, b)]; dx, dz = b[0] - a[0], b[2] - a[2]; L = math.hypot(dx, dz)
    M = Matrix.Translation((mx, my, mz)) @ Matrix.Rotation(math.atan2(dx, dz), 4, 'Y') @ Matrix.Diagonal((r * 0.07, r * 0.07, L * 1.15, 1))
    v = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=1, radius2=1, depth=1, matrix=M)['verts']; setmat(v, 'bottom')
def ball_bomb(name, r=0.55, band=True, mega=False):
  bm = new_bm(); sphere(bm, 0, 0, 0, r, 'top', u=24, v=16)
  if band: cyl(bm, 0, 0, 0, r * 1.015, r * 0.26, 'paint', seg=28); rivets(bm, r * 1.03, r * 0.09, 12); rivets(bm, r * 1.03, -r * 0.09, 12)
  if mega:
    for z in (r * 0.55, -r * 0.55): cyl(bm, 0, 0, z, r * 0.86, r * 0.1, 'skin', seg=28)
    for i in range(4):   # Leitwerk unten
      a = i * math.pi / 2; box(bm, math.cos(a) * r * 0.5, math.sin(a) * r * 0.5, -r * 0.95, r * 0.5 if i % 2 == 0 else 0.05, 0.05 if i % 2 == 0 else r * 0.5, r * 0.45, 'paint', rz=0)
  fuse_top(bm, r); return obj(name, bm, 0)
def scatter_bomb():
  bm = new_bm(); r = 0.5; sphere(bm, 0, 0, 0.05, r, 'top', u=22, v=14); cyl(bm, 0, 0, 0.05, r * 1.02, r * 0.18, 'skin', seg=24)
  for i in range(6):   # Teilbomben am Gürtel
    a = i / 6 * 2 * math.pi; cx, cy = math.cos(a) * r * 0.98, math.sin(a) * r * 0.98
    sphere(bm, cx, cy, -0.12, 0.17, 'paint', u=12, v=8); cyl(bm, cx, cy, -0.12, 0.175, 0.05, 'skin', seg=12)
  fuse_top(bm, r); obj('bomb_scatter', bm, 0)
def drill_bomb():
  bm = new_bm()
  cyl(bm, 0, 0, 0.32, 0.4, 0.7, 'top', seg=24); cyl(bm, 0, 0, 0.7, 0.43, 0.1, 'paint', seg=24); cyl(bm, 0, 0, -0.02, 0.43, 0.1, 'paint', seg=24)
  rivets(bm, 0.41, 0.6, 10); rivets(bm, 0.41, 0.06, 10)
  cyl(bm, 0, 0, -0.35, 0.38, 0.6, 'skin', seg=24, r2=0.04)   # Bohrkegel
  for k in range(14):   # Wendel um den Kegel
    t = k / 14; z = -0.08 - t * 0.56; rr = 0.37 * (1 - t) + 0.05; a = t * 4 * math.pi
    box(bm, math.cos(a) * rr, math.sin(a) * rr, z, 0.16, 0.06, 0.05, 'hair', rz=a + math.pi / 2)
  for i in range(3):   # Stabilisierungsflossen
    a = i / 3 * 2 * math.pi; box(bm, math.cos(a) * 0.48, math.sin(a) * 0.48, 0.5, 0.05 if i else 0.22, 0.22 if i else 0.05, 0.5, 'paint', rz=a)
  cyl(bm, 0, 0, 0.82, 0.2, 0.16, 'skin', seg=16); sphere(bm, 0, 0, 0.92, 0.1, 'paint', u=10, v=6)
  obj('bomb_drill', bm, 0)
def napalm_bomb():
  bm = new_bm()
  cyl(bm, 0, 0, 0, 0.36, 0.95, 'top', seg=24); sphere(bm, 0, 0, 0.47, 0.36, 'top', u=20, v=10, sz=0.35); sphere(bm, 0, 0, -0.47, 0.36, 'top', u=20, v=10, sz=0.35)
  for z in (0.3, -0.3): cyl(bm, 0, 0, z, 0.375, 0.09, 'hair', seg=24)
  box(bm, 0, -0.37, 0, 0.26, 0.03, 0.26, 'paint', rz=0)   # Warnschild
  cyl(bm, 0, 0, 0.62, 0.14, 0.12, 'skin', seg=12); cyl(bm, 0, 0, 0.7, 0.08, 0.08, 'skin', seg=10)
  obj('bomb_napalm', bm, 0)
def tech_bomb():   # Spezialbomben: Kugel mit leuchtendem Kern-Ring (Akzent leuchtet im Spiel), Kühlrippen
  bm = new_bm(); r = 0.6; sphere(bm, 0, 0, 0, r, 'top', u=24, v=16)
  cyl(bm, 0, 0, 0, r * 1.04, r * 0.16, 'paint', seg=32)
  for i in range(8): a = i / 8 * 2 * math.pi; box(bm, math.cos(a) * r * 0.86, math.sin(a) * r * 0.86, r * 0.42, 0.06, 0.06, r * 0.36, 'skin', rz=a)
  for z in (r * 0.55, -r * 0.55): cyl(bm, 0, 0, z, r * 0.84, r * 0.06, 'skin', seg=28)
  cyl(bm, 0, 0, r * 0.95, r * 0.3, r * 0.2, 'skin', seg=16); sphere(bm, 0, 0, r * 1.07, r * 0.16, 'paint', u=12, v=8)
  obj('bomb_tech', bm, 0)
ball_bomb('bomb_std'); ball_bomb('bomb_mega', r=1.0, mega=True); ball_bomb('bomb_small', r=0.32, band=True)
scatter_bomb(); drill_bomb(); napalm_bomb(); tech_bomb()

# ---------- Export ----------
def export(path):
  dg = bpy.context.evaluated_depsgraph_get(); assets = {}
  for o in SC.collection.objects:
    key = o.name.split('__')[0]
    ev = o.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
    mw = o.matrix_world; nm3 = mw.to_3x3().inverted().transposed()
    arr = assets.setdefault(key, [])
    for tri in me.loop_triangles:
      mi = me.polygons[tri.polygon_index].material_index
      mat = ev.material_slots[mi].material if mi < len(ev.material_slots) and ev.material_slots[mi].material else None
      pn = mat.name.split('.')[0] if mat else 'wall_white'
      name, col, code = PAL[PI.get(pn, 0)]
      r, g, b = int(col[0:2], 16), int(col[2:4], 16), int(col[4:6], 16)
      a = 255 if code == 'n' else 254 if code == 'e' else int(code[1])
      fn = tri.normal
      for li, vi in zip(tri.loops, tri.vertices):
        n = (nm3 @ (me.corner_normals[li].vector if hasattr(me, 'corner_normals') else fn)).normalized()
        p = mw @ me.vertices[vi].co
        arr.append((p.x, p.z, -p.y, n.x, n.z, -n.y, r, g, b, a))
    ev.to_mesh_clear()
  index, blob, off = {}, bytearray(), 0
  for key, vs in assets.items():
    xs = [v[0] for v in vs]; ys = [v[1] for v in vs]; zs = [v[2] for v in vs]
    index[key] = {'o': off, 'n': len(vs), 'b': [round(min(xs), 2), round(min(ys), 2), round(min(zs), 2), round(max(xs), 2), round(max(ys), 2), round(max(zs), 2)]}
    for v in vs:
      blob += struct.pack('<hhhhbbbBBBBB', *[max(-32767, min(32767, round(q * 64))) for q in v[:3]], 0, *[max(-127, min(127, round(q * 127))) for q in v[3:6]], 0, *v[6:10])
    off += len(vs)
  js = json.dumps(index, separators=(',', ':')).encode()
  pad = (4 - (8 + len(js)) % 4) % 4
  with open(path, 'wb') as f:
    f.write(b'ERZM'); f.write(struct.pack('<I', len(js) + pad)); f.write(js + b' ' * pad); f.write(blob)
  print('assets', len(index), 'verts', off, 'bytes', 8 + len(js) + pad + len(blob))
  for k, v in index.items(): print(' ', k, v['n'] // 3, 'tris')
export(sys.argv[-1])
