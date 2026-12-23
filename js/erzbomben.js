// Pixel-Bomben für den Erzbomber (ab 2.98): Jede Bombe ist ein kleines Voxel-Modell aus Würfeln.
// Aus demselben Modell entstehen das 3D-Netz im Spiel (bombMesh) und das Pixel-Icon im Shop (bombIcon).
// Farb-Codes: b = Körper, a = Akzent (Farbe der Bombe, kann leuchten), m = Metall, f = Lunte, [r,g,b] = feste Farbe, e:[r,g,b] = leuchtend.
export const VOX = 0.125;   // Kantenlänge eines Pixels in Blöcken (vor der Vergrößerung im Spiel)

const DARK = [34, 36, 44], WHITE = [236, 240, 248], FIRE = [255, 132, 26], FIRE2 = [255, 218, 92];

function model(build) {
  const M = new Map(), key = (x, y, z) => (x + 64) + (y + 64) * 128 + (z + 64) * 16384;
  const o = {
    M, key, tip: null, icon: [],
    set(x, y, z, c, s = 1, e = false) { M.set(key(x, y, z), { x, y, z, c, s, e }); },
    get: (x, y, z) => M.get(key(x, y, z)),
    // Alle Pixel im Quader, für die f(x,y,z) eine Farbe liefert (null = leer)
    fill(x0, y0, z0, x1, y1, z1, f) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = f(x, y, z); if (c) this.set(x, y, z, c); } },
    ball(r, f) { const n = Math.ceil(r); this.fill(-n, -n, -n, n, n, n, (x, y, z) => (x * x + y * y + z * z <= r * r ? f(x, y, z) : null)); },
    disc(y, r, c) { const n = Math.ceil(r); this.fill(-n, y, -n, n, y, n, (x, _, z) => (x * x + z * z <= r * r ? (typeof c === 'function' ? c(x, y, z) : c) : null)); },
    // Zünderkappe + Stufen-Lunte ab Höhe y
    fuse(y, r = 1.5) { this.disc(y, r, 'm'); this.set(0, y + 1, 0, 'f'); this.set(0, y + 2, 0, 'f', 0.8); this.set(1, y + 3, 0, 'f'); this.set(2, y + 3, 0, 'f', 0.8); this.tip = [3, y + 4, 0]; },
    // Pixel-Muster auf alle vier Seiten legen: rows von oben nach unten, x = Akzent, o = hell, # = dunkel. Trifft jeweils den äußersten Pixel.
    face(rows, y0, col) {
      const w = rows[0].length, h = (w - 1) / 2;
      rows.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === '.') return; const c = col[ch], u = i - h, y = y0 - j;
        for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1]]) for (let d = 12; d >= 0; d--) {
          const p = ax ? [sg * d, y, -sg * u] : [sg * u, y, sg * d], v = this.get(...p);
          if (v) { this.set(p[0], y, p[2], c.c || c, 1, !!c.e); break; }
        }
      }));
    },
  };
  build(o); return o;
}

const GOLDH = [255, 226, 122], DARKG = [150, 100, 24], SNOW = [246, 248, 255];
const em = (c) => ({ c, e: true });
// Grundform der allerersten Erzbomber-Bombe (2.80): Würfel mit drei überkreuzten Blöcken, dünnes Farbband, Kappe, Lunte.
// a = halbe Kernbreite, b = halbe Gesamtbreite, c = halbe Armbreite. Bewusst wenige, klare Formen ohne Muster.
function block(o, a, b, c, band) {
  const q = (x, y, z) => (Math.abs(x) <= a && Math.abs(y) <= a && Math.abs(z) <= a) || (Math.abs(x) <= b && Math.abs(y) <= c && Math.abs(z) <= c) || (Math.abs(x) <= c && Math.abs(y) <= b && Math.abs(z) <= c) || (Math.abs(x) <= c && Math.abs(y) <= c && Math.abs(z) <= b);
  o.fill(-b, -b, -b, b, b, b, (x, y, z) => (Math.abs(y) <= band && Math.abs(x) <= b && Math.abs(z) <= b && Math.abs(x) + Math.abs(z) < b * 2 - 1 && (q(x, y, z) || Math.max(Math.abs(x), Math.abs(z)) >= a) ? 'a' : q(x, y, z) ? 'b' : null));
  for (const t of [1, -1]) for (const [x, z] of [[-c * t, t * b], [t * b, c * t]]) if (o.get(x, c, z)) o.set(x, c, z, [150, 158, 178]);   // ein klarer Glanzpunkt je Seite
}
const top = (o, y, r = 1, h = 2) => { o.fill(-r, y, -r, r, y, r, () => 'm'); for (let k = 1; k <= h; k++) o.set(0, y + k, 0, 'f'); o.tip = [0, y + h + 1, 0]; };
const BUILD = {
  std(o) { block(o, 3, 4, 2, 0); top(o, 5); },
  shard(o) { o.fill(-2, -2, -2, 2, 2, 2, (x, y, z) => ((Math.abs(x) === 2) + (Math.abs(y) === 2) + (Math.abs(z) === 2) > 1 && y ? null : y === 0 ? 'a' : 'b')); o.set(0, 3, 0, 'm'); o.tip = [0, 4, 0]; },
  scatter(o) { block(o, 3, 4, 2, 0); for (const [x, z] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) o.fill(x - 1, -2, z - 1, x + 1, 0, z + 1, () => 'a'); top(o, 5); },
  mega(o) { block(o, 6, 7, 4, 1); o.fill(-2, 8, -2, 2, 9, 2, () => 'm'); o.set(0, 10, 0, 'f'); o.set(0, 11, 0, 'f'); o.set(0, 12, 0, 'f'); o.tip = [0, 13, 0]; },
  drill(o) {   // schlichter Motorblock wie 2.80: grauer Quader, rotes Band, Kernfenster, Warnlicht
    o.fill(-3, 0, -3, 3, 8, 3, (x, y, z) => (Math.abs(x) === 3 && Math.abs(z) === 3 ? null : y === 6 || y === 7 ? 'a' : 'b'));
    o.fill(-4, 6, -4, 4, 7, 4, (x, y, z) => (Math.abs(x) + Math.abs(z) < 7 && Math.max(Math.abs(x), Math.abs(z)) === 4 ? 'a' : null));
    o.fill(-4, 0, -4, 4, 0, 4, (x, y, z) => (Math.abs(x) + Math.abs(z) < 7 ? DARK : null));
    o.fill(-1, 9, -1, 1, 9, 1, () => 'm'); o.set(0, 10, 0, [255, 214, 80], 1, true);
  },
  drillh(o) {   // Bohrkopf: vier eckige Stufen, die sich drehen, mit einer dunklen Rille und heller Spitze
    [[4, -1, -3], [3, -4, -5], [2, -6, -7], [1, -8, -9]].forEach(([r, a, b]) => o.fill(-r, b, -r, r, a, r, (x, y, z) => (Math.abs(x) === r && Math.abs(z) === r && r > 1 ? null : y === b && Math.max(Math.abs(x), Math.abs(z)) === r ? [92, 98, 114] : 'm')));
    o.set(0, -10, 0, WHITE); o.set(0, -11, 0, WHITE);
  },
  napalm(o) { o.fill(-3, -5, -3, 3, 4, 3, (x, y, z) => (Math.abs(x) === 3 && Math.abs(z) === 3 ? null : y === 2 || y === -3 ? DARK : 'a')); o.fill(-1, 5, -1, 1, 5, 1, () => 'm'); o.flame = 6; o.icon = [[0, 6, 0, FIRE], [-1, 6, 0, FIRE], [1, 6, 0, FIRE], [0, 7, 0, FIRE2], [1, 7, 0, FIRE], [-1, 7, 0, FIRE], [0, 8, 0, FIRE2], [0, 9, 0, FIRE]]; },
  quake(o) { block(o, 3, 4, 2, 0); for (const [x, z] of [[4, 4], [4, -4], [-4, 4], [-4, -4]]) o.fill(Math.min(x, x), -5, Math.min(z, z), x, 0, z, () => 'm'); o.fill(-1, 5, -1, 1, 5, 1, () => 'm'); o.set(0, 6, 0, 'a'); },
  laser(o) { o.fill(-4, -4, -4, 4, 4, 4, (x, y, z) => { const e = (Math.abs(x) === 4) + (Math.abs(y) === 4) + (Math.abs(z) === 4); return e >= 2 ? (e === 3 ? null : 'm') : 'b'; }); o.face(['xxx', 'xox', 'xxx'], 1, { x: 'a', o: em(WHITE) }); o.fill(-1, 5, -1, 1, 5, 1, () => 'm'); },
  recy(o) { block(o, 3, 4, 2, 0); for (const y of [-2, 2]) o.fill(-4, y, -4, 4, y, 4, (x, _, z) => (Math.max(Math.abs(x), Math.abs(z)) === 4 && Math.abs(x) + Math.abs(z) < 7 ? 'a' : null)); o.fill(-2, 5, -2, 2, 5, 2, () => 'm'); o.set(0, 6, 0, 'a'); },
  bh(o) {   // schwarzer Block mit leuchtender, schräger Scheibe (goldener Skin = White Hole)
    block(o, 2, 3, 2, -1); o.fill(-6, 0, -6, 6, 0, 6, (x, y, z) => { const d = Math.hypot(x, z); if (d < 4.4 || d > 6.6) return null; o.set(x, Math.round(x * 0.34), z, d < 5.3 ? 'm' : 'a'); return null; });
  },
  // ---------- Geschenk „Santas Rache“: Kiste und Deckel getrennt (der Deckel fliegt weg), dazu die Wichtel in Einzelteilen ----------
  gift(o) {   // rotes Papier mit grünen Streifen und Sternen, goldenes Band über Kreuz, innen warmes Licht
    const R = 5; o.fill(-R, -5, -R, R, 3, R, (x, y, z) => {
      const ax = Math.abs(x), az = Math.abs(z), rand = Math.max(ax, az) === R; if (!rand) return y === -5 ? 'b' : y === -4 && ax < 5 && az < 5 ? [255, 214, 110] : null;
      const u = ax === R ? z : x; if (Math.abs(u) <= 1) return Math.abs(u) === 1 ? 'm' : GOLDH; return (u + y + 40) % 5 === 0 ? 'a' : 'b'; });
    for (const [u, y] of [[3, 1], [-3, -2]]) for (const [f, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const p = f ? [s * R, y, u * s] : [u * s, y, s * R]; o.set(p[0], p[1], p[2], [255, 244, 190], 1, true); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) o.set(p[0] + (f ? 0 : a), p[1] + c, p[2] + (f ? a : 0), GOLDH); }
  },
  gift_d(o) {   // Deckel mit großer Schleife
    o.fill(-6, 0, -6, 6, 2, 6, (x, y, z) => { const ax = Math.abs(x), az = Math.abs(z); if (y < 2 && Math.max(ax, az) < 6) return null; if (ax <= 1 || az <= 1) return (ax === 1 && az >= 1) || (az === 1 && ax >= 1) ? 'm' : GOLDH; return y === 0 ? 'a' : 'b'; });
    for (const s of [1, -1]) { o.fill(Math.min(s, s * 4), 3, -1, Math.max(s, s * 4), 5, 1, (x, y, z) => { const q = Math.abs(x); return q === 1 && y !== 3 ? null : q > 1 && q < 4 && y === 4 && z ? DARKG : y === 5 || q === 4 ? GOLDH : 'm'; }); o.fill(-1, 3, Math.min(s, s * 3), 1, 4, Math.max(s, s * 3), (x, y, z) => (Math.abs(z) === 3 && y === 4 ? null : y === 4 ? GOLDH : 'm')); }
    o.fill(-1, 3, -1, 1, 5, 1, () => 'm'); o.set(0, 6, 0, [255, 246, 200], 1, true); o.set(0, 5, 0, GOLDH);
  },
  el_rumpf(o) {   // Mantel mit weißem Saum, Knöpfen und schwarzem Gürtel
    o.fill(-2, 0, -1, 2, 5, 1, (x, y, z) => (y === 0 ? SNOW : y === 2 ? (z === 1 && !x ? GOLDH : [34, 30, 38]) : z === 1 && !x ? (y === 4 ? GOLDH : 'a') : 'b')); o.fill(-3, 0, -2, 3, 0, 2, (x, y, z) => (Math.abs(x) + Math.abs(z) < 5 ? SNOW : null)); o.fill(-2, 5, -2, 2, 5, 2, (x, y, z) => (Math.abs(x) === 2 && Math.abs(z) === 2 ? null : (x + z) % 2 ? 'a' : 'b'));
  },
  el_kopf(o) {   // großer Kopf, spitze Ohren, rote Nase, Wangen, Zipfelmütze mit Bommel
    o.fill(-3, 0, -3, 3, 5, 3, (x, y, z) => { const ax = Math.abs(x), az = Math.abs(z); if (ax === 3 && az === 3) return null; if (z === 3) { if (ax === 1 && y === 1) return [150, 40, 46]; if (!x && y === 1) return [250, 250, 250]; if (ax === 1 && y === 3) return [24, 22, 30]; if (ax === 2 && y === 2) return [238, 120, 112]; } if (z < -1 || (z < 1 && y > 3)) return 'f'; return 'm'; });
    o.set(0, 2, 4, [236, 74, 62]); for (const s of [1, -1]) { o.set(4 * s, 2, 0, 'm'); o.set(4 * s, 3, 0, 'm'); o.set(5 * s, 3, 0, 'm'); o.set(6 * s, 4, 0, 'm'); }
    o.fill(-4, 5, -4, 4, 6, 4, (x, y, z) => { const d = Math.abs(x) + Math.abs(z); return Math.max(Math.abs(x), Math.abs(z)) >= 3 && d < 7 ? SNOW : y === 6 && d < 7 ? 'b' : null; });
    o.fill(-3, 7, -3, 3, 8, 3, (x, y, z) => (Math.abs(x) === 3 && Math.abs(z) === 3 ? null : 'b')); o.fill(-2, 9, -2, 2, 10, 2, (x, y, z) => (Math.abs(x) === 2 && Math.abs(z) === 2 ? null : y === 9 ? 'a' : 'b')); o.fill(-1, 11, -2, 1, 12, 0, () => 'b'); o.fill(-1, 12, -4, 0, 12, -2, () => 'b');
    o.fill(-1, 10, -6, 1, 12, -4, (x, y, z) => (Math.abs(x) + Math.abs(y - 11) + Math.abs(z + 5) < 3 ? GOLDH : null));
  },
  el_arm(o) { o.fill(-1, -4, -1, 0, 0, 0, (x, y) => (y === -4 ? 'm' : y === -3 ? SNOW : 'b')); },
el_ober(o) { o.fill(-1, -3, -1, 0, 0, 0, (x, y) => (y % 2 ? SNOW : 'a')); },   // Oberschenkel, Drehpunkt Hüfte
  el_unter(o) { o.fill(-1, -2, -1, 0, 0, 0, (x, y) => (y % 2 ? 'a' : SNOW)); },   // Unterschenkel, Drehpunkt Knie
  el_schuh(o) { o.fill(-1, -1, -1, 0, -1, 2, () => 'b'); o.fill(-1, 0, 2, 0, 0, 2, () => 'b'); o.set(0, 1, 2, GOLDH, 1, true); o.set(-1, 1, 2, GOLDH, 1, true); },   // Schnabelschuh mit Glöckchen, Drehpunkt Knöchel
};
BUILD.rain = BUILD.std;
const FULL = { drill: ['drill', 'drillh'], gift: ['gift', 'gift_d'] }, HOCH = { gift_d: 4 };   // Icons aus mehreren Teilen

const cache = {};
const get = (k) => cache[k] || (cache[k] = model(BUILD[k] || BUILD.std));
// fast einfarbig: nur ein Hauch Unterschied je Würfel (3.0: ruhiger, wie das erste Design)
const jit = (x, y, z) => [0.97, 1, 1, 0.98][((x * 73 ^ y * 151 ^ z * 283) >>> 1) & 3];

// Farben der Bombe: 4 Färbungen für den Stadt-Shader (uT)
export function bombTint(k, acc, gold, head) {
  if (k === 'bh') return gold ? [[1, 1, 1], [0.72, 0.87, 1], [1, 0.9, 0.5], [0.6, 0.45, 0.26]] : [[0.05, 0.04, 0.09], acc, [1, 0.72, 0.3], [0.6, 0.45, 0.26]];
  if (k === 'gift' && !gold) return [[0.84, 0.12, 0.16], [0.1, 0.52, 0.24], [0.96, 0.72, 0.2], [1, 1, 1]];
  if (gold) return [[1, 0.76, 0.2], [1, 0.95, 0.66], [0.9, 0.6, 0.12], [0.6, 0.4, 0.16]];
  const body = { drill: [0.6, 0.63, 0.7], laser: [0.24, 0.25, 0.3] }[k] || [0.17, 0.18, 0.22];
  return [body, acc, head || [0.78, 0.81, 0.87], [0.74, 0.54, 0.3]];
}

const CODE = { b: 1, a: 2, m: 3, f: 4 };
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// Netz im Format der Stadt-Modelle: int16-Position (×64), int8-Normale, RGBA (Alpha 1–4 = Färbung, 254 = leuchtend). 16 Byte je Ecke.
function meshOf(k) {
  const o = get(k), quads = [], S = VOX * 64, has = (x, y, z) => (o.get(x, y, z) ? 1 : 0);
  for (const v of o.M.values()) for (const n of FACES) {
    if (has(v.x + n[0], v.y + n[1], v.z + n[2])) continue;
    const ax = n[0] ? 0 : n[1] ? 1 : 2, u = [0, 0, 0], w = [0, 0, 0]; u[(ax + 1) % 3] = 1; w[(ax + 2) % 3] = 1;
    const sg = n[ax], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const q = (i, j) => has(v.x + n[0] + u[0] * i + w[0] * j, v.y + n[1] + u[1] * i + w[1] * j, v.z + n[2] + u[2] * i + w[2] * j);
      const s1 = q(a, 0), s2 = q(0, b), ao = [1, 0.86, 0.74, 0.62][s1 && s2 ? 3 : s1 + s2 + q(a, b)];
      return { p: [0, 1, 2].map((i) => Math.round(([v.x, v.y, v.z][i] + 0.5 * (n[i] + u[i] * a + w[i] * b)) * S)), ao };
    });
    const base = Array.isArray(v.c) ? v.c : [255, 255, 255], al = v.e ? 254 : Array.isArray(v.c) ? 255 : CODE[v.c], j = v.e ? 1 : v.s * jit(v.x, v.y, v.z);
    const order = c[0].ao + c[2].ao >= c[1].ao + c[3].ao ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
    if (sg < 0) order.reverse();
    quads.push(order.map((i) => ({ p: c[i].p, n, rgb: base.map((q) => Math.round(q * j * (v.e ? 1 : c[i].ao))), al })));
  }
  return quads.flat();
}
// Alle Modelle in einen Puffer: { data, idx: { name: { o, n } } }
export function bombMeshes() {
  const idx = {}, parts = []; let off = 0;
  for (const k of Object.keys(BUILD)) { if (k === 'rain') continue; const vs = meshOf(k); idx[k] = { o: off, n: vs.length }; off += vs.length; parts.push(vs); }
  idx.rain = idx.std;
  const data = new ArrayBuffer(off * 16), dv = new DataView(data); let p = 0;
  for (const vs of parts) for (const v of vs) {
    for (let i = 0; i < 3; i++) { dv.setInt16(p + i * 2, v.p[i], true); dv.setInt8(p + 8 + i, v.n[i] * 127); dv.setUint8(p + 12 + i, v.rgb[i]); }
    dv.setUint8(p + 15, v.al); p += 16;
  }
  return { data, idx };
}
// Funkenspitze der Lunte in Modell-Koordinaten (null = keine Lunte), Flammenhöhe beim Kanister
export const bombTip = (k) => { const o = get(k); return o.tip ? o.tip.map((q) => q * VOX) : null; };
export const bombFlame = (k) => (get(k).flame || 0) * VOX;

// Pixel-Icon: Blick von vorn, jeder Modell-Pixel = ein Bild-Pixel, Licht von links oben in festen Stufen, dunkler Umriss
const icons = {};
export function bombIcon(k, accHex, gold, head, hid = '') {
  const id = k + (gold ? 'g' : '') + hid; if (icons[id]) return icons[id];
  const o = get(k), acc = [1, 3, 5].map((i) => parseInt(accHex.slice(i, i + 2), 16) / 255), T = bombTint(k, acc, gold, head), px = new Map();
  const put = (x, y, z, c, lit) => { const q = x + ',' + y, a = px.get(q); if (!a || z > a.z) px.set(q, { x, y, z, c, lit }); };
  const flat = k === 'bh' ? (v) => Math.round(-v.z * 0.36) * (v.c !== 'b') : () => 0;   // Scheibe des Black Hole schräg von oben zeigen
  for (const q of FULL[k] || [k]) for (const v of get(q).M.values()) put(v.x, v.y + (HOCH[q] || 0) + flat(v), v.z, Array.isArray(v.c) ? v.c.map((q) => q * v.s) : T[CODE[v.c] - 1].map((q) => q * 255 * v.s), !v.e);
  if (o.tip) { const [x, y] = o.tip; for (const [a, b, c] of [[0, 0, WHITE], [1, 0, FIRE2], [-1, 0, FIRE2], [0, 1, FIRE2], [0, -1, FIRE2], [1, 1, FIRE], [-1, 1, FIRE], [1, -1, FIRE]]) put(x + a, y + b, 20 - Math.abs(a) - Math.abs(b), c, false); }
  for (const [x, y, z, c] of o.icon) put(x, y, z + 20, c, false);
  const all = [...px.values()], x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x)), y0 = Math.min(...all.map((p) => p.y)), y1 = Math.max(...all.map((p) => p.y));
  const n = Math.max(x1 - x0, y1 - y0) + 3, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), ox = Math.floor((n - (x1 - x0 + 1)) / 2) - x0, oy = Math.floor((n - (y1 - y0 + 1)) / 2) + y1;
  g.fillStyle = k === 'bh' ? (gold ? '#5f86c8' : '#5a2a8c') : gold ? '#5a3600' : '#0b0c12';
  for (const p of all) if (p.lit) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!px.has((p.x + a) + ',' + (p.y + b))) g.fillRect(p.x + a + ox, oy - p.y - b, 1, 1);
  const zAt = (x, y, d) => { const a = px.get(x + ',' + y); return a ? a.z : d; };
  for (const p of all) {
    let c = p.c;
    if (p.lit) {   // Neigung der Oberfläche aus der Tiefe der Nachbarn → 5 feste Helligkeiten
      const cl = (q) => Math.max(-2, Math.min(2, q)), dx = cl(zAt(p.x + 1, p.y, p.z - 2) - zAt(p.x - 1, p.y, p.z - 2)), dy = cl(zAt(p.x, p.y + 1, p.z - 2) - zAt(p.x, p.y - 1, p.z - 2));
      const l = dx * 0.5 - dy * 0.75, f = [0.62, 0.8, 1, 1.25, 1.6][Math.max(0, Math.min(4, Math.round(l) + 2))] * jit(p.x, p.y, 0);
      c = c.map((q) => Math.min(255, q * f + (f > 1.3 ? 26 : 0)));
    }
    g.fillStyle = `rgb(${c.map((q) => Math.round(q)).join(',')})`; g.fillRect(p.x + ox, oy - p.y, 1, 1);
  }
  return (icons[id] = `<svg viewBox="0 0 64 64" class="eb-bic"><image width="64" height="64" style="image-rendering:pixelated" href="${cv.toDataURL()}"/></svg>`);
}
