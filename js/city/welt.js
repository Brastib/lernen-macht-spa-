// Voxel-Engine – Welt: unbegrenzte Landschaft aus Chunks (32³), Nachladen um die Kamera, Lesen, Setzen, Strahl, Kollision.
// Kennt die Stadt nur über `ueberlagere(x0, y0, z0, daten)`: Die Funktion schreibt Häuser in frisch erzeugte Chunks.
import { CS, PAD, vernetze, vergroebere } from './netz.js';
import { verdichte, entdichte } from './dag.js';
import { flaeche, hash, von, bis, mod, AUSSEN, PLATZ, GEHWEG, G0, P, BLOCK, HB, slotBei } from './raster.js';
import { M } from './material.js';

export const NCY = Math.ceil(HB / CS);
const ck = (cx, cy, cz) => ((cx + 8192) * 16384 + (cz + 8192)) * 8 + cy;
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rausch(x, z, k) { const i = Math.floor(x), j = Math.floor(z), a = ss(0, 1, x - i), b = ss(0, 1, z - j); return (hash(i, j, k) * (1 - a) + hash(i + 1, j, k) * a) * (1 - b) + (hash(i, j + 1, k) * (1 - a) + hash(i + 1, j + 1, k) * a) * b; }
export function hoehe(x, z, r) {   // Gelände: rund um die Stadt flach, dann Hügel, Seen und Berge
  const a = von(r), b = bis(r) - 1, d = Math.hypot(Math.max(a - x, 0, x - b), Math.max(a - z, 0, z - b)), k = ss(10, 90, d);
  if (!k) return G0;
  const n = rausch(x / 74, z / 74, 1) * 0.62 + rausch(x / 31, z / 31, 2) * 0.28 + rausch(x / 11, z / 11, 3) * 0.1, berg = ss(120, 330, d) * ss(0.45, 0.8, rausch(x / 130, z / 130, 4)) * 26;
  const strasse = x < a ? ss(8, 26, Math.abs(z + 6)) : 1;
  return Math.round(G0 + ((n - 0.36) * 30 + berg) * k * strasse);
}

export class Welt {
  constructor({ r = 1, ueberlagere = null, melde = null, worker = null, jobs = 4 } = {}) {
    this.r = r; this.ueber = ueberlagere; this.melde = melde; this.chunks = new Map(); this.roh = 0; this.warte = new Set(); this.worker = worker; this.JOBS = jobs; this.lauf = 0; this.nr = 0; this.offen = new Map(); this.takt = 0;
    this.stat = { ms: 0, n: 0, bau: 0, sync: 0 }; this.radius = 6; this.lodAb = 5; this.mitte = [1e9, 1e9]; this._k = -1; this._c = null; this.pool = [];
    if (worker) { worker.onmessage = (e) => this.fertig(e.data); worker.onerror = () => { this.worker = null; for (const [, c] of this.offen) { c.job = 0; this.warte.add(c); } this.offen.clear(); this.lauf = 0; }; }
  }
  // ---------- Erzeugen ----------
  erzeuge(cx, cy, cz) {
    const a = new Uint16Array(CS * CS * CS), x0 = cx * CS, y0 = cy * CS, z0 = cz * CS, r = this.r;
    const setz = (x, y, z, m) => { x -= x0; y -= y0; z -= z0; if (x >= 0 && y >= 0 && z >= 0 && x < CS && y < CS && z < CS) a[x + z * CS + y * CS * CS] = m; };
    for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
      const x = x0 + i, z = z0 + j, f = flaeche(x, z, r), h = f === AUSSEN ? hoehe(x, z, r) : G0, see = f === AUSSEN && h < G0 - 1;
      const top = f === PLATZ ? M.gras : f === GEHWEG ? M.gehweg : f !== AUSSEN ? M.asphalt : h > 38 ? M.schnee : h > 27 ? M.stein : h < G0 ? M.sand : M.gras;
      for (let y = y0; y < Math.min(y0 + CS, Math.max(h, G0 - 1)); y++) a[i + j * CS + (y - y0) * CS * CS] = y >= h ? M.wasser : y === h - 1 ? top : y > h - 4 ? (top === M.stein ? M.stein : M.erde) : M.stein;
      if (see && G0 - 2 >= y0 && G0 - 2 < y0 + CS) a[i + j * CS + (G0 - 2 - y0) * CS * CS] = M.wasser;
    }
    // Wald: je Zelle (9 × 9) höchstens ein Baum; Bäume der Nachbarzellen ragen herein
    for (let gz = Math.floor((z0 - 4) / 9); gz <= Math.floor((z0 + CS + 4) / 9); gz++) for (let gx = Math.floor((x0 - 4) / 9); gx <= Math.floor((x0 + CS + 4) / 9); gx++) {
      if (hash(gx, gz, 9) > 0.18 + 0.5 * rausch(gx / 7, gz / 7, 8)) continue;
      const x = gx * 9 + 2 + Math.floor(hash(gx, gz, 10) * 5), z = gz * 9 + 2 + Math.floor(hash(gx, gz, 11) * 5);
      if (flaeche(x, z, r) !== AUSSEN || (x < von(r) && Math.abs(z + 6) < 9) || (x > von(r) - 4 && x < bis(r) + 3 && z > von(r) - 4 && z < bis(r) + 3)) continue;
      const h = hoehe(x, z, r); if (h < G0 || h > 27) continue; baum(setz, x, h, z, hash(gx, gz, 12), h > 17);
    }
    if (this.ueber) this.ueber(x0, y0, z0, a);
    return a;
  }
  chunk(cx, cy, cz) {
    const k = ck(cx, cy, cz); if (k === this._k) return this._c;
    let c = this.chunks.get(k); if (!c) { const d = this.erzeuge(cx, cy, cz); c = { k, cx, cy, cz, d, dag: null, leer: d.every((v) => !v), job: 0, neu: true, netz: false, lod: -1, t: 0 }; this.chunks.set(k, c); this.stat.bau++; }
    this._k = k; this._c = c; return c;
  }
  daten(c) { c.t = this.takt; if (!c.d) { c.d = entdichte(c.dag); c.dag = null; } return c.d; }
  ruhe(max = 48) {   // lange nicht gebrauchte Chunks verdichten (SVO-DAG): spart rund 97 % Speicher
    let n = 0; for (const c of this.chunks.values()) if (c.d) n++;
    for (const c of this.chunks.values()) { if (n <= max) return; if (c.d && !c.job && !this.warte.has(c) && this.takt - c.t > 120) { c.dag = verdichte(c.d); c.d = null; n--; return; } }
  }
  get(x, y, z) { if (y < 0) return M.stein; if (y >= NCY * CS) return 0; x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); const c = this.chunk(x >> 5, y >> 5, z >> 5); return c.leer ? 0 : this.daten(c)[(x & 31) + (z & 31) * CS + (y & 31) * CS * CS]; }
  fest(x, y, z) { return (this.get(x, y, z) & 255) !== 0; }
  set(x, y, z, m) {
    if (y < 0 || y >= NCY * CS) return false; const c = this.chunk(x >> 5, y >> 5, z >> 5), d = this.daten(c), i = (x & 31) + (z & 31) * CS + (y & 31) * CS * CS;
    if (d[i] === m) return false; d[i] = m; if (m) c.leer = false; this.schmutz(x, y, z); return true;
  }
  schmutz(x, y, z) {   // Chunk und berührte Nachbarn neu vernetzen
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const c = this.chunks.get(ck((x + a) >> 5, (y + b) >> 5, (z + e) >> 5)); if (c && c.netz) this.warte.add(c); }
  }
  // Grundstück (16 × H × 16) ab (x0, y0, z0) ersetzen; nur echte Änderungen kosten etwas
  schreibe(x0, y0, z0, w, hh, t, q) { let n = 0; for (let y = 0; y < hh; y++) for (let z = 0; z < t; z++) for (let x = 0; x < w; x++) if (this.set(x0 + x, y0 + y, z0 + z, q[x + z * w + y * w * t])) n++; return n; }

  // ---------- Vernetzen ----------
  rahmen(c) {   // Chunk mit einem Voxel Rand aus den Nachbarn: keine doppelten Wände, richtige Schatten an den Grenzen
    const p = this.pool.pop() || new Uint16Array(PAD * PAD * PAD); p.fill(0);
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const cy = c.cy + dy; if (cy >= NCY) continue;
      const x0 = dx < 0 ? 31 : 0, x1 = dx > 0 ? 0 : 31, y0 = dy < 0 ? 31 : 0, y1 = dy > 0 ? 0 : 31, z0 = dz < 0 ? 31 : 0, z1 = dz > 0 ? 0 : 31;
      const n = cy < 0 ? null : this.chunk(c.cx + dx, cy, c.cz + dz); if (n && n.leer) continue; const d = n && this.daten(n);
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const o = 1 + dx * 32 + (z + 1 + dz * 32) * PAD + (y + 1 + dy * 32) * PAD * PAD, i = z * CS + y * CS * CS;
        if (!d) p.fill(M.stein, o + x0, o + x1 + 1); else if (x0 === 0 && x1 === 31) p.set(d.subarray(i, i + 32), o); else for (let x = x0; x <= x1; x++) p[o + x] = d[i + x]; }
    }
    return p;
  }
  auftrag(c) {
    c.neu = false; this.warte.delete(c); c.netz = true; const lod = c.lod;
    if (c.leer) { this.melde && this.melde(c, null); return; }
    const p = this.rahmen(c), ox = mod(c.cx, 4) * 32, oy = c.cy * 32, oz = mod(c.cz, 4) * 32;
    if (this.worker) { const id = ++this.nr; c.job = id; this.offen.set(id, c); this.lauf++; this.worker.postMessage({ id, p, lod, ox, oy, oz }, [p.buffer]); } else {
      const t = performance.now(), v = lod ? vernetze(vergroebere(p), 16, 2, ox, oy, oz) : vernetze(p, 32, 1, ox, oy, oz); this.stat.ms += performance.now() - t; this.stat.n++; this.stat.sync++; this.pool.push(p); this.melde && this.melde(c, v);
    }
  }
  fertig({ id, v, p, ms }) {
    const c = this.offen.get(id); this.offen.delete(id); this.lauf--; if (this.pool.length < 8) this.pool.push(p); this.stat.ms += ms; this.stat.n++;
    if (c && c.job === id) { c.job = 0; if (this.chunks.get(c.k) === c && this.melde) this.melde(c, v); }
  }
  // ---------- Nachladen (nächste zuerst, höchstens JOBS Chunks je Bild) ----------
  strom(x, z) {
    this.takt++; const cx = Math.floor(x / CS), cz = Math.floor(z / CS), R = this.radius;
    if (cx !== this.mitte[0] || cz !== this.mitte[1] || this.neuPlanen) {
      this.mitte = [cx, cz]; this.neuPlanen = false; this.plan = [];
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j); if (d <= R + 0.4) this.plan.push([d, cx + i, cz + j]); }
      this.plan.sort((a, b) => a[0] - b[0]); this.pi = 0;
      for (const c of [...this.chunks.values()]) if (Math.hypot(c.cx - cx, c.cz - cz) > R + 2.5) { if (c.netz && this.melde) this.melde(c, null); this.chunks.delete(c.k); this.warte.delete(c); if (c.k === this._k) this._k = -1; }
    }
    let frei = this.JOBS; const frist = performance.now() + 5;
    if (this.warte.size) for (const c of [...this.warte].sort((a, b) => Math.hypot(a.cx - cx, a.cz - cz) - Math.hypot(b.cx - cx, b.cz - cz))) { if (!frei || performance.now() > frist) break; this.auftrag(c); frei--; }
    while (frei && this.pi < this.plan.length && this.lauf < 10 && performance.now() < frist) {
      const [d, a, b] = this.plan[this.pi++], lod = d > this.lodAb ? 1 : 0;
      for (let y = 0; y < NCY; y++) { const c = this.chunk(a, y, b); if (c.netz && (c.lod === lod || (c.lod === 0 && d < this.lodAb + 1.5))) continue; c.lod = lod; if (c.leer) { c.netz = true; continue; } this.auftrag(c); frei = Math.max(0, frei - 1); }
    }
    this.ruhe();
  }
  get bereit() { return this.pi >= (this.plan || []).length && !this.lauf && !this.warte.size; }
  neuBauen(r) { this.r = r; for (const c of this.chunks.values()) if (c.netz && this.melde) this.melde(c, null); this.chunks.clear(); this.warte.clear(); this._k = -1; this.mitte = [1e9, 1e9]; }

  // ---------- Strahl und Kollision ----------
  strahl(o, d, max = 400, zu = null) {   // DDA. zu(x, y, z) = true: Voxel gilt als Luft (z. B. ausgeblendete Stockwerke)
    let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]), t = 0, n = [0, 0, 0];
    const s = d.map((v) => (v > 0 ? 1 : -1)), td = d.map((v) => Math.abs(1 / (v || 1e-9))), tm = [0, 1, 2].map((i) => { const p = o[i], f = Math.floor(p); return (d[i] > 0 ? f + 1 - p : p - f) * td[i]; });
    while (t <= max) {
      if (y < NCY * CS && y >= 0 && this.fest(x, y, z) && !(zu && zu(x, y, z))) return { x, y, z, n, t, m: this.get(x, y, z) & 255 };
      if (y < 0) return null;
      if (tm[0] < tm[1] && tm[0] < tm[2]) { x += s[0]; t = tm[0]; tm[0] += td[0]; n = [-s[0], 0, 0]; } else if (tm[1] < tm[2]) { y += s[1]; t = tm[1]; tm[1] += td[1]; n = [0, -s[1], 0]; } else { z += s[2]; t = tm[2]; tm[2] += td[2]; n = [0, 0, -s[2]]; }
    }
    return null;
  }
  kiste(x, y, z, rx, h) { for (let b = Math.floor(y); b <= Math.floor(y + h - 1e-6); b++) for (let c = Math.floor(z - rx); c <= Math.floor(z + rx); c++) for (let a = Math.floor(x - rx); a <= Math.floor(x + rx); a++) if (this.fest(a, b, c)) return true; return false; }
  speicher() { let roh = 0, dicht = 0, nr = 0, nd = 0; for (const c of this.chunks.values()) { if (c.leer) continue; if (c.d) { roh += c.d.byteLength; nr++; } else { dicht += c.dag.byteLength; nd++; } } return { roh, dicht, nr, nd }; }
}
export function baum(setz, x, y, z, w, tanne) {
  if (tanne || w > 0.62) { const h = 6 + Math.floor(w * 4); for (let i = 0; i < 2; i++) setz(x, y + i, z, M.stamm); for (let i = 2; i < h; i++) { const q = i === h - 1 ? 0 : Math.max(1, Math.round((h - i) / 2.6) - (i & 1 ? 0 : 1)); for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) if (Math.abs(a) + Math.abs(b) <= q + 1) setz(x + a, y + i, z + b, M.tanne); } return; }
  const hw = hash(Math.floor(w * 9973), 7, 3);
  if (w > 0.1 && w < 0.26) {   // Birke: heller, schlanker Stamm und schmale, hohe Krone
    const h = 4 + Math.floor(hw * 2); for (let i = 0; i < h + 2; i++) setz(x, y + i, z, M.birke); for (let b = 0; b < 6; b++) { const q = [1, 2, 2, 1, 1, 0][b]; for (let a = -q; a <= q; a++) for (let c = -q; c <= q; c++) if ((a || c || b > 3) && Math.abs(a) + Math.abs(c) <= q + (b === 1 ? 0 : b === 3 ? 1 : q === 1 ? 0 : 1)) setz(x + a, y + h - 2 + b, z + c, M.laubH); } return;
  }
  const h = 3 + Math.floor(w * 4), l = w < 0.06 ? M.herbst : w < 0.34 ? M.bluete : w < 0.48 ? M.laub : M.laubD; for (let i = 0; i < h; i++) setz(x, y + i, z, M.stamm); if (h > 3) setz(x + (hw < 0.5 ? 1 : -1), y + h - 2, z, M.stamm);   // ein Ast unter der Krone
  for (let b = 0; b < 5; b++) { const q = b === 4 ? 1 : 2; for (let a = -q; a <= q; a++) for (let c = -q; c <= q; c++) { const ecke = Math.abs(a) === q && Math.abs(c) === q, rand = Math.abs(a) === 2 || Math.abs(c) === 2; if (ecke && (b !== 2 || hash(a + 9 * c, b, h) < 0.6)) continue; if (b === 4 && hash(a, c, h + 5) < 0.3) continue; if ((b === 0 || b === 3) && rand && hash(a + 5 * c, b, h) < 0.45) continue; if (a || c || b > 0) setz(x + a, y + h - 1 + b, z + c, l); } }
}
// Körper mit Voxel-Kollision (Trümmer, Funken): flache Zahlenfelder statt Objekte, dadurch keine Speicherbereinigung beim Spielen
export class Koerper {
  constructor(max = 1000) { this.max = max; this.n = 0; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't', 'g']) this[k] = new Float32Array(max); this.m = new Uint8Array(max); }
  neu(x, y, z, vx, vy, vz, t, m, g = 0.5) { const i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max); this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.t[i] = t; this.m[i] = m; this.g[i] = g; }
  weg(i) { const l = --this.n; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't', 'g', 'm']) this[k][i] = this[k][l]; }
  schritt(dt, welt) {
    for (let i = this.n - 1; i >= 0; i--) {
      if ((this.t[i] -= dt) <= 0) { this.weg(i); continue; }
      if (this.vx[i] === 0 && this.vy[i] === 0 && this.vz[i] === 0 && (this.y[i] < G0 + 0.4 || welt.fest(this.x[i], this.y[i] - 0.4, this.z[i]))) continue;   // liegt auf
      this.vy[i] -= 22 * dt; const nx = this.x[i] + this.vx[i] * dt, ny = this.y[i] + this.vy[i] * dt, nz = this.z[i] + this.vz[i] * dt;
      if (ny < G0 || (ny < HB && welt.fest(this.x[i], ny, this.z[i]))) { if (Math.abs(this.vy[i]) < 2.5) { this.vx[i] = this.vy[i] = this.vz[i] = 0; continue; } this.vy[i] *= -0.35; this.vx[i] *= 0.6; this.vz[i] *= 0.6; } else this.y[i] = ny;
      if (this.y[i] < HB && welt.fest(nx, this.y[i], this.z[i])) this.vx[i] *= -0.4; else this.x[i] = nx;
      if (this.y[i] < HB && welt.fest(this.x[i], this.y[i], nz)) this.vz[i] *= -0.4; else this.z[i] = nz;
    }
  }
}
export { slotBei, BLOCK, P };
