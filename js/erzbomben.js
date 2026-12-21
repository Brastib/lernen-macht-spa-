// Pixel-Bomben für den Erzbomber (ab 2.98): Jede Bombe ist ein kleines Voxel-Modell aus Würfeln.
// Aus demselben Modell entstehen das 3D-Netz im Spiel (bombMesh) und das Pixel-Icon im Shop (bombIcon).
// Farb-Codes: b = Körper, a = Akzent (Farbe der Bombe, kann leuchten), m = Metall, f = Lunte, [r,g,b] = feste Farbe, e:[r,g,b] = leuchtend.
export const VOX = 0.125;   // Kantenlänge eines Pixels in Blöcken (vor der Vergrößerung im Spiel)

const DARK = [34, 36, 44], WHITE = [236, 240, 248], FIRE = [255, 132, 26], FIRE2 = [255, 218, 92];
const TAU = Math.PI * 2;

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

const em = (c) => ({ c, e: true });
const BUILD = {
  std(o) { o.ball(4.75, (x, y) => (Math.abs(y) <= 1 ? 'a' : 'b')); for (let i = 0; i < 4; i++) { const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i]; o.set(4 * c, 0, 4 * s, 'm'); } o.fuse(5); },
  shard(o) { o.ball(2.3, (x, y) => (y === 0 ? 'a' : 'b')); o.set(0, 3, 0, 'm'); o.tip = [0, 4, 0]; },
  scatter(o) {
    o.ball(4.75, (x, y) => (y === 0 ? 'm' : 'b'));
    for (let i = 0; i < 6; i++) {   // sechs Mini-Bomben am Gürtel
      const cx = Math.round(Math.cos(i / 6 * TAU) * 5.6), cz = Math.round(Math.sin(i / 6 * TAU) * 5.6);
      for (let y = -2; y <= 0; y++) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) { if (Math.abs(x) + Math.abs(y + 1) + Math.abs(z) < 3) o.set(cx + x, y, cz + z, 'a'); }
    }
    o.fuse(5);
  },
  mega(o) {
    o.ball(7.45, (x, y) => (Math.abs(y) <= 1 ? 'a' : Math.abs(y) === 5 ? 'm' : 'b'));
    o.face(['...#...', '..###..', '#######', '.#####.', '.##.##.'], 2, { '#': WHITE });   // Stern
    for (const [c, s] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const y of [-1, 1]) o.set(5 * c, y, 5 * s, 'm');
    o.disc(8, 2.3, 'm'); o.fuse(9, 1.5);
  },
  drill(o) {   // Bohrkopf mit Wendel, Motorblock, Flossen
    o.fill(-3, 0, -3, 3, 5, 3, (x, y, z) => (x * x + z * z <= 11 ? 'b' : null));
    for (const y of [0, 5]) o.disc(y, 3.65, [214, 62, 48]);
    for (let y = -1; y >= -7; y--) { const r = 3.4 + (y + 1) * 0.5; o.disc(y, Math.max(0.4, r), (x, _, z) => { const a = Math.atan2(z, x) / TAU + y * 0.17; return (((a * 2) % 1) + 1) % 1 < 0.42 && x * x + z * z > 0.5 ? DARK : 'm'; }); }
    for (const [c, s] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { for (let y = 2; y <= 6; y++) o.set(4 * c, y, 4 * s, DARK); o.set(3 * c, 3, 3 * s, 'a'); o.set(3 * c, 2, 3 * s, 'a'); }
    o.disc(6, 1.5, 'm'); o.set(0, 7, 0, 'm'); o.tip = [0, 8, 0];
  },
  napalm(o) {   // Brandstoff-Kanister
    o.fill(-3, -5, -3, 3, 5, 3, (x, y, z) => (x * x + z * z <= (Math.abs(y) === 5 ? 6 : 11) ? (Math.abs(y) === 4 ? DARK : 'a') : null));
    o.face(['..o..', '.oo..', '.ooo.', 'oo#oo', '.###.'], 2, { o: em(FIRE2), '#': em([255, 246, 200]) });
    o.disc(6, 1.5, 'm'); o.set(0, 7, 0, 'm');
    o.icon = [[0, 8, 0, FIRE], [-1, 8, 0, FIRE], [1, 8, 0, FIRE], [0, 9, 0, FIRE2], [1, 9, 0, FIRE], [-1, 9, 0, FIRE], [0, 10, 0, FIRE], [0, 8, 1, FIRE2]]; o.flame = 8;
  },
  quake(o) {   // Kugel mit leuchtendem Riss und vier Bodenkrallen
    o.ball(4.75, () => 'b');
    o.face(['....x....', '...xx....', 'x..x.x..x', '.xx..xxx.', '.x....x..'], 2, { x: 'a' });
    for (const [c, s] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { for (let y = -5; y <= 0; y++) o.set(4 * c, y, 4 * s, 'm', y < -3 ? 0.8 : 1); o.set(3 * c, 0, 3 * s, 'm'); o.set(3 * c, -1, 3 * s, 'm'); }
    o.disc(5, 1.5, 'm'); o.set(0, 6, 0, 'a');
  },
  laser(o) {   // Metallwürfel mit Linsen in alle Richtungen
    o.fill(-4, -4, -4, 4, 4, 4, (x, y, z) => { const e = (Math.abs(x) === 4) + (Math.abs(y) === 4) + (Math.abs(z) === 4); return e >= 3 ? null : e === 2 ? 'm' : 'b'; });
    const lens = ['.###.', '#xxx#', '#xox#', '#xxx#', '.###.'];
    o.face(lens, 2, { '#': DARK, x: 'a', o: em(WHITE) });
    o.fill(-2, 4, -2, 2, 4, 2, (x, y, z) => (Math.abs(x) === 2 || Math.abs(z) === 2 ? 'm' : null));
    for (const p of [[5, 0, 0], [-5, 0, 0], [0, 0, 5], [0, 0, -5]]) o.set(...p, 'a');
    o.set(0, 5, 0, 'a');
  },
  recy(o) {   // achteckiger Nano-Behälter mit Pfeil-Ring
    o.fill(-4, -4, -4, 4, 4, 4, (x, y, z) => { if (Math.abs(x) + Math.abs(z) > 6) return null; const t = Math.abs(y); if (t === 4 && Math.abs(x) + Math.abs(z) > 5) return null; return t >= 3 ? 'm' : 'b'; });
    o.face(['..xx.', '.x..x', 'xxx.x', '.x..x', '..xx.'], 2, { x: 'a' });
    for (const [c, s] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let y = -2; y <= 2; y++) o.set(3 * c, y, 3 * s, 'a');
    o.disc(5, 2.3, 'm'); o.set(0, 6, 0, 'a');
  },
  bh(o) {   // schwarze Kugel mit schräger, leuchtender Scheibe (goldener Skin = White Hole)
    o.ball(3.45, () => 'b');
    o.fill(-7, 0, -7, 7, 0, 7, (x, y, z) => { const d = Math.hypot(x, z); if (d < 4.5 || d > 7.3) return null; const c = d < 5.4 ? 'm' : 'a'; o.set(x, Math.round(x * 0.34), z, c, c === 'm' ? 1 : (x + z) & 1 ? 1 : 0.72, false); return null; });
  },
};
BUILD.rain = BUILD.std;

const cache = {};
const get = (k) => cache[k] || (cache[k] = model(BUILD[k] || BUILD.std));
// leichte, feste Helligkeits-Unterschiede je Pixel → sieht nach Pixel-Textur aus, flackert nicht
const jit = (x, y, z) => [0.86, 0.94, 1, 0.96][((x * 73 ^ y * 151 ^ z * 283) >>> 1) & 3];

// Farben der Bombe: 4 Färbungen für den Stadt-Shader (uT)
export function bombTint(k, acc, gold) {
  if (k === 'bh') return gold ? [[1, 1, 1], [0.72, 0.87, 1], [1, 0.9, 0.5], [0.6, 0.45, 0.26]] : [[0.05, 0.04, 0.09], acc, [1, 0.72, 0.3], [0.6, 0.45, 0.26]];
  if (gold) return [[1, 0.76, 0.2], [1, 0.95, 0.66], [0.9, 0.6, 0.12], [0.6, 0.4, 0.16]];
  const body = { drill: [0.6, 0.65, 0.74], mega: [0.26, 0.27, 0.33], recy: [0.2, 0.3, 0.33], laser: [0.3, 0.32, 0.4] }[k] || [0.27, 0.29, 0.36];
  return [body, acc, [0.78, 0.81, 0.87], [0.74, 0.54, 0.3]];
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
export function bombIcon(k, accHex, gold) {
  const id = k + (gold ? 'g' : ''); if (icons[id]) return icons[id];
  const o = get(k), acc = [1, 3, 5].map((i) => parseInt(accHex.slice(i, i + 2), 16) / 255), T = bombTint(k, acc, gold), px = new Map();
  const put = (x, y, z, c, lit) => { const q = x + ',' + y, a = px.get(q); if (!a || z > a.z) px.set(q, { x, y, z, c, lit }); };
  const flat = k === 'bh' ? (v) => Math.round(-v.z * 0.36) * (v.c !== 'b') : () => 0;   // Scheibe des Black Hole schräg von oben zeigen
  for (const v of o.M.values()) put(v.x, v.y + flat(v), v.z, Array.isArray(v.c) ? v.c.map((q) => q * v.s) : T[CODE[v.c] - 1].map((q) => q * 255 * v.s), !v.e);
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
