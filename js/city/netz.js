// Voxel-Engine – Vernetzung: Binary Greedy Meshing. Läuft im Web Worker (netz-worker.js) und zur Not im Hauptfaden.
// Eingabe: Chunk mit Rand (34³, Uint16, unteres Byte = Material). Sichtbare Flächen entstehen 32 auf einmal aus Bitmasken (UND + NICHT),
// danach werden gleiche Flächen zu großen Rechtecken verschmolzen. Umgebungsverdeckung (0–3) steckt in jeder Ecke.
// Ausgabe je Ecke 8 Byte: x, y, z, Richtung | Verdeckung << 3, Material, 0, 0, 0 (plus Versatz des Chunks in seiner Region).
export const CS = 32, PAD = 34;
const S1 = 1, S2 = PAD, S3 = PAD * PAD;   // Index = x + z * 34 + y * 34²
export const pidx = (x, y, z) => (x + 1) + (z + 1) * S2 + (y + 1) * S3;
//        Achse d, u, v als Schrittweiten; Reihenfolge so, dass u × v nach außen zeigt
const ACHSEN = [{ d: 0, u: 1, v: 2 }, { d: 1, u: 2, v: 0 }, { d: 2, u: 0, v: 1 }], SCHRITT = [S1, S3, S2];
let buf = new Uint8Array(1 << 18);
const masken = new Uint32Array(CS * CS), rand0 = new Uint8Array(CS * CS), rand1 = new Uint8Array(CS * CS), plan = new Uint32Array(CS * CS * CS), key = new Uint32Array(CS * CS * CS);
export const statistik = { flaechen: 0, quads: 0 };

export function vernetze(p, N = CS, skala = 1, ox = 0, oy = 0, oz = 0) {
  let n = 0; statistik.flaechen = 0; statistik.quads = 0;
  const voll = N === 32 ? 0xffffffff : ((1 << N) >>> 0) - 1;
  for (let a = 0; a < 3; a++) {
    const { d, u, v } = ACHSEN[a], sd = SCHRITT[d], su = SCHRITT[u], sv = SCHRITT[v], o0 = S1 + S2 + S3;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let m = 0, q = o0 + i * su + j * sv; const r = i + j * N;
      rand0[r] = p[q - sd] & 255 ? 1 : 0; rand1[r] = p[q + N * sd] & 255 ? 1 : 0;
      for (let k = 0; k < N; k++, q += sd) if (p[q] & 255) m |= 1 << k;
      masken[r] = m;
    }
    for (let seite = 0; seite < 2; seite++) {
      const dir = a * 2 + seite, sn = seite ? sd : -sd; let belegt = 0; plan.fill(0, 0, N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const r = i + j * N, m = masken[r]; if (!m) continue;
        let f = seite ? m & ~((m >>> 1) | (rand1[r] << (N - 1))) : m & ~((m << 1) | rand0[r]);
        f = (f & voll) >>> 0;
        while (f) {
          const k = 31 - Math.clz32(f & -f); f = (f & (f - 1)) >>> 0; statistik.flaechen++;
          const q = o0 + i * su + j * sv + k * sd, w = q + sn;
          const l = p[w - su] & 255 ? 1 : 0, re = p[w + su] & 255 ? 1 : 0, un = p[w - sv] & 255 ? 1 : 0, ob = p[w + sv] & 255 ? 1 : 0;
          const a00 = l && un ? 0 : 3 - l - un - (p[w - su - sv] & 255 ? 1 : 0), a10 = re && un ? 0 : 3 - re - un - (p[w + su - sv] & 255 ? 1 : 0), a01 = l && ob ? 0 : 3 - l - ob - (p[w - su + sv] & 255 ? 1 : 0), a11 = re && ob ? 0 : 3 - re - ob - (p[w + su + sv] & 255 ? 1 : 0);
          plan[j + k * N] |= 1 << i; belegt |= 1 << k;
          key[i + (j + k * N) * N] = (p[q] & 255) | a00 << 8 | a10 << 10 | a01 << 12 | a11 << 14;
        }
      }
      for (let k = 0; k < N; k++) {
        if (!(belegt & (1 << k))) continue;
        for (let j = 0; j < N; j++) {
          let z = plan[j + k * N] >>> 0;
          while (z) {
            const i = 31 - Math.clz32(z & -z), base = (j + k * N) * N, c = key[i + base];
            const a00 = c >> 8 & 3, a10 = c >> 10 & 3, a01 = c >> 12 & 3, a11 = c >> 14 & 3;
            let w = 1, hh = 1;
            if (a00 === a10 && a01 === a11) while (i + w < N && (z >>> (i + w)) & 1 && key[i + w + base] === c) w++;
            const bits = (w === 32 ? 0xffffffff : ((1 << w) - 1) << i) >>> 0;
            if (a00 === a01 && a10 === a11) hoch: while (j + hh < N) {
              const zz = plan[j + hh + k * N]; if (((zz & bits) >>> 0) !== bits) break;
              for (let e = 0; e < w; e++) if (key[i + e + (j + hh + k * N) * N] !== c) break hoch;
              hh++;
            }
            for (let e = 0; e < hh; e++) plan[j + e + k * N] &= ~bits;
            z = (z & ~bits) >>> 0;
            if (n + 32 > buf.length) { const b = new Uint8Array(buf.length * 2); b.set(buf); buf = b; }
            const t = k + seite, u1 = i + w, v1 = j + hh, mat = c & 255; statistik.quads++;
            // Ecken 00, 10, 11, 01; bei schräger Verdeckung wird die Diagonale gedreht, sonst entstehen sichtbare Kanten
            const dreh = a00 + a11 < a10 + a01 ? 1 : 0;
            for (let e = 0; e < 4; e++) {
              let g = (e + dreh) & 3; if (!seite) g = (4 - g + 2 * dreh) & 3;
              const uu = g === 1 || g === 2 ? u1 : i, vv = g > 1 ? v1 : j, ao = g === 0 ? a00 : g === 1 ? a10 : g === 2 ? a11 : a01;
              buf[n + d] = t * skala; buf[n + u] = uu * skala; buf[n + v] = vv * skala;
              buf[n] += ox; buf[n + 1] += oy; buf[n + 2] += oz; buf[n + 3] = dir | ao << 3; buf[n + 4] = mat; buf[n + 5] = (uu === u1 ? 1 << u : 0) | (vv === v1 ? 1 << v : 0); buf[n + 6] = 0; buf[n + 7] = 0; n += 8;
            }
          }
        }
      }
    }
  }
  return buf.slice(0, n);
}
// Halbe Auflösung für die Ferne (LOD 1): 2 × 2 × 2 Voxel werden einer. Der Rand bleibt Luft, dadurch sind die Seiten immer geschlossen.
export function vergroebere(p) {
  const o = new Uint16Array(PAD * PAD * PAD);
  for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    let m = 0; for (let b = 7; b >= 0 && !m; b--) m = p[pidx(x * 2 + (b & 1), y * 2 + (b >> 2), z * 2 + (b >> 1 & 1))] & 255;
    o[pidx(x, y, z)] = m;
  }
  return o;
}
