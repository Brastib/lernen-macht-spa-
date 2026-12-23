// Voxel-Engine – Speichern und Verdichten: Lauflängen (RLE) für Spielstände, Octree mit geteilten Knoten (SVO-DAG) für ruhende Chunks.
export const CV = 32 * 32 * 32;
export function rle(a) {   // [Wert, Anzahl, …]
  const o = []; for (let i = 0; i < a.length;) { const v = a[i]; let n = 1; while (i + n < a.length && a[i + n] === v && n < 65535) n++; o.push(v, n); i += n; } return Uint16Array.from(o);
}
export function unrle(r, len = CV) { const a = new Uint16Array(len); let p = 0; for (let i = 0; i + 1 < r.length; i += 2) { a.fill(r[i], p, p + r[i + 1]); p += r[i + 1]; } if (p !== len) throw new Error('RLE: falsche Länge'); return a; }
export const text = (u16) => { let s = ''; for (const v of u16) s += v.toString(36) + ' '; return s.trim(); };
export const vonText = (s) => Uint16Array.from(s ? s.split(' ').map((v) => parseInt(v, 36)) : []);
// Knoten = 8 Einträge. Ebene 1 enthält Voxelwerte, höhere Ebenen Knotennummern. Gleiche Teilbäume gibt es nur einmal.
export function verdichte(a) {
  const knoten = [], tab = new Map();
  const bau = (x, y, z, s) => {
    const h = s >> 1, k = new Array(8);
    for (let i = 0; i < 8; i++) { const X = x + (i & 1) * h, Z = z + (i >> 1 & 1) * h, Y = y + (i >> 2) * h; k[i] = h === 1 ? a[X + Z * 32 + Y * 1024] : bau(X, Y, Z, h); }
    const id = h + ':' + k.join(); let n = tab.get(id); if (n === undefined) { n = knoten.length / 8; for (const q of k) knoten.push(q); tab.set(id, n); } return n;
  };
  bau(0, 0, 0, 32); return Uint16Array.from(knoten);   // Wurzel = letzter Knoten
}
export function entdichte(d) {
  const a = new Uint16Array(CV);
  const lies = (n, x, y, z, s) => {
    const h = s >> 1;
    for (let i = 0; i < 8; i++) { const q = d[n * 8 + i], X = x + (i & 1) * h, Z = z + (i >> 1 & 1) * h, Y = y + (i >> 2) * h; if (h === 1) a[X + Z * 32 + Y * 1024] = q; else lies(q, X, Y, Z, h); }
  };
  lies(d.length / 8 - 1, 0, 0, 0, 32); return a;
}
export function fnv(a, h = 2166136261) { for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619); } return h >>> 0; }
