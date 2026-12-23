// Voxel City – Stadtraster: Blöcke, Grundstücke, Straßen, Gehwege, Zufahrt. Reine Rechnung, kein Zugriff auf Grafik.
// Ein Block = 2 × 2 Grundstücke (je 16 × 16 Voxel), dazwischen 12 Voxel Straße: 2 Gehweg, 8 Fahrbahn, 2 Gehweg. Rechtsverkehr.
export const PLOT = 16, BLOCK = 32, STRASSE = 12, P = BLOCK + STRASSE, G0 = 8;   // G0 = Bodenhöhe: gelaufen wird auf y = 8
export const HB = 88;   // höchste Bebauung in Voxeln (ab y = 0)
export const RMAX = 4;  // größte Stadt: 9 × 9 Blöcke = 324 Grundstücke
export const mod = (a, n) => ((a % n) + n) % n;
export const hash = (x, z, k = 0) => { let n = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(k | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const von = (r) => -r * P - STRASSE, bis = (r) => r * P + P;   // Stadtgebiet [von, bis)

export const AUSSEN = 0, PLATZ = 1, GEHWEG = 2, FAHRBAHN = 3, ZUFAHRT = 4;
export function flaeche(x, z, r) {
  const a = von(r), b = bis(r);
  if (x < a || x >= b || z < a || z >= b) return x < a && z >= -10 && z < -2 ? ZUFAHRT : AUSSEN;
  const u = mod(x, P) - BLOCK, v = mod(z, P) - BLOCK;
  if (u < 0 && v < 0) return PLATZ;
  const fu = u >= 2 && u < 10, fv = v >= 2 && v < 10;
  return fu || fv ? FAHRBAHN : GEHWEG;
}

// ---------- Grundstücke ----------
export const slotKey = (bi, bj, px, pz) => `${bi}:${bj}:${px}${pz}`;
export function slotVon(key) {
  const [bi, bj, q] = key.split(':'), i = +bi, j = +bj, px = +q[0], pz = +q[1];
  return { key, bi: i, bj: j, px, pz, x0: i * P + px * PLOT, z0: j * P + pz * PLOT };
}
export function slotBei(x, z) {
  const bi = Math.floor(x / P), bj = Math.floor(z / P), u = Math.floor(x - bi * P), v = Math.floor(z - bj * P);
  return u < BLOCK && v < BLOCK ? slotKey(bi, bj, u >> 4, v >> 4) : null;
}
export const inStadt = (s, r) => Math.abs(s.bi) <= r && Math.abs(s.bj) <= r;
export function alleSlots(r) { const o = []; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let px = 0; px < 2; px++) for (let pz = 0; pz < 2; pz++) o.push(slotKey(i, j, px, pz)); return o; }
// Haustür: Punkt auf dem Gehweg vor dem Haus. pz = 0 schaut nach Norden, pz = 1 nach Süden.
export function tuer(s) { return { x: s.x0 + 8, z: s.pz ? s.z0 + PLOT + 1 : s.z0 - 1 }; }
export const eingang = (s) => ({ x: s.x0 + 8, z: s.pz ? s.z0 + PLOT - 3 : s.z0 + 3 });

// ---------- Straßennetz: Knoten = Kreuzungen ----------
export const knoten = (i, j) => (i + 32) * 64 + (j + 32), kI = (k) => (k >> 6) - 32, kJ = (k) => (k & 63) - 32;
export const TOR = 1, TOR_X = 150;   // Knoten außerhalb (Zufahrt von Westen); so weit vor der Stadt tauchen Fahrzeuge auf
export const kX = (k, r) => k === TOR ? von(r) - TOR_X : kI(k) * P + 38, kZ = (k) => k === TOR ? -6 : kJ(k) * P + 38;
export const gibts = (k, r) => k === TOR || (kI(k) >= -r - 1 && kI(k) <= r && kJ(k) >= -r - 1 && kJ(k) <= r);
export function nachbarn(k, r) {
  if (k === TOR) return [knoten(-r - 1, -1)];
  const i = kI(k), j = kJ(k), o = [];
  if (i < r) o.push(knoten(i + 1, j)); if (i > -r - 1) o.push(knoten(i - 1, j));
  if (j < r) o.push(knoten(i, j + 1)); if (j > -r - 1) o.push(knoten(i, j - 1));
  if (i === -r - 1 && j === -1) o.push(TOR);
  return o;
}
// Lieferplatz am Bordstein: welche Kante (a → b) und welche Strecke s auf ihr
export function halt(s, r) {
  const x = s.x0 + 8;
  if (!s.pz) { const a = knoten(s.bi - 1, s.bj - 1), b = knoten(s.bi, s.bj - 1); return { a, b, s: x - kX(a, r) }; }   // Norden: Fahrt nach Osten
  const a = knoten(s.bi, s.bj), b = knoten(s.bi - 1, s.bj); return { a, b, s: kX(a, r) - x };                             // Süden: Fahrt nach Westen
}
// Weg über Kreuzungen (Breitensuche, ohne Wenden auf der Straße). from = Kante {a,b}, Ziel = Kante {a,b}. Ergebnis: Knotenliste ab b.
export function route(von_, ziel, r, zufall = Math.random) {
  if (!gibts(ziel.a, r) || !gibts(ziel.b, r)) return null;
  const start = von_.a * 4096 + von_.b, vor = new Map([[start, -1]]), q = [start], ende = ziel.a * 4096 + ziel.b;
  for (let h = 0; h < q.length; h++) {
    const e = q[h], a = Math.floor(e / 4096), b = e % 4096; let n = nachbarn(b, r).filter((c) => c !== a);
    if (n.length > 1 && zufall() < 0.5) n.reverse();
    for (const c of n) {
      const f = b * 4096 + c; if (f === ende) { const w = [c, b]; let k = e; while (k !== start) { w.push(Math.floor(k / 4096)); k = vor.get(k); } w.pop(); if (w[w.length - 1] !== von_.b) w.push(von_.b); return w.reverse(); }
      if (!vor.has(f)) { vor.set(f, e); q.push(f); }
    }
  }
  return null;
}

// ---------- Ampeln ----------
// Fünf Phasen, überall gleich: Jede Zufahrt fährt einmal allein (so kreuzt sich nie etwas), danach haben alle Fußgänger Grün.
export const GRUEN = 5, GELB = 1.5, FUSS = 7.5, UMLAUF = 4 * (GRUEN + GELB) + FUSS;
export function ampel(k, t, dir) {   // dir: 0 = Osten, 1 = Süden, 2 = Westen, 3 = Norden (Fahrtrichtung). 0 rot, 1 gelb, 2 grün
  const off = k === TOR ? 0 : ((kI(k) + kJ(k)) & 1) * (GRUEN + GELB) * 2;
  const p = mod(t + off, UMLAUF), n = Math.floor(p / (GRUEN + GELB)); if (n !== dir || n > 3) return 0;
  return p - n * (GRUEN + GELB) < GRUEN ? 2 : 1;
}
export function fussGruen(k, t) { const off = ((kI(k) + kJ(k)) & 1) * (GRUEN + GELB) * 2, p = mod(t + off, UMLAUF) - 4 * (GRUEN + GELB); return p >= 0.6 && p < FUSS - 4.2; }

// ---------- Fußwege ----------
// Ecken eines Blocks laufen im Kreis (0 NW, 1 NO, 2 SO, 3 SW); Zebrastreifen verbinden gegenüberliegende Ecken.
export const ecke = (bi, bj, q) => ((bi + 32) * 64 + bj + 32) * 4 + q;
export const eckeXZ = (e) => { const q = e & 3, k = e >> 2, bi = (k >> 6) - 32, bj = (k & 63) - 32; return [bi * P + (q === 1 || q === 2 ? BLOCK + 1 : -1), bj * P + (q > 1 ? BLOCK + 1 : -1)]; };
function eckenNachbarn(e, r) {
  const q = e & 3, k = e >> 2, bi = (k >> 6) - 32, bj = (k & 63) - 32, o = [[ecke(bi, bj, (q + 1) & 3), 34, -1], [ecke(bi, bj, (q + 3) & 3), 34, -1]];
  const di = q === 1 || q === 2 ? 1 : -1, dj = q > 1 ? 1 : -1, kr = knoten(di > 0 ? bi : bi - 1, dj > 0 ? bj : bj - 1);
  if (Math.abs(bi + di) <= r) o.push([ecke(bi + di, bj, q ^ 1), 14, kr]);        // über die Nord-Süd-Straße
  if (Math.abs(bj + dj) <= r) o.push([ecke(bi, bj + dj, 3 - q), 14, kr]);        // über die Ost-West-Straße
  return o;
}
// Fußweg von Haustür zu Haustür als flache Liste [x, z, Kreuzung oder -1, …]. Kreuzung = dort auf Fußgänger-Grün warten.
export function fussweg(a, b, r, gesperrt = null) {
  if (!inStadt(a, r) || !inStadt(b, r)) return null;
  const A = tuer(a), B = tuer(b), out = [A.x, A.z, -1];
  if (a.bi === b.bi && a.bj === b.bj && a.pz === b.pz) { out.push(B.x, B.z, -1); return out; }
  const zu = (e) => gesperrt && gesperrt.has(e);
  const sA = a.pz ? [ecke(a.bi, a.bj, 2), ecke(a.bi, a.bj, 3)] : [ecke(a.bi, a.bj, 0), ecke(a.bi, a.bj, 1)];
  const sB = b.pz ? [ecke(b.bi, b.bj, 2), ecke(b.bi, b.bj, 3)] : [ecke(b.bi, b.bj, 0), ecke(b.bi, b.bj, 1)];
  const g = new Map(), vor = new Map(), offen = [], fertig = new Set(), H = (e) => { const [x, z] = eckeXZ(e); return Math.abs(x - B.x) + Math.abs(z - B.z); };
  for (const e of sA) if (!zu(e)) { const d = Math.abs(eckeXZ(e)[0] - A.x); g.set(e, d); offen.push([d + H(e), e]); }
  while (offen.length) {
    let m = 0; for (let i = 1; i < offen.length; i++) if (offen[i][0] < offen[m][0]) m = i;
    const e = offen[m][1]; offen[m] = offen[offen.length - 1]; offen.pop(); if (fertig.has(e)) continue; fertig.add(e);
    if (sB.includes(e)) { const w = []; let c = e, nach = null; while (c !== undefined) { w.push([c, nach]); const v = vor.get(c); nach = null; if (v) { w[w.length - 1][1] = v[1]; c = v[0]; } else c = undefined; }
      for (const [c2, kr] of w.reverse()) { const [x, z] = eckeXZ(c2); out.push(x, z, kr == null ? -1 : kr); } out.push(B.x, B.z, -1); return out; }
    for (const [n, d, kr] of eckenNachbarn(e, r)) { if (zu(n)) continue; const ng = g.get(e) + d; if (ng < (g.get(n) ?? Infinity)) { g.set(n, ng); vor.set(n, [e, kr]); offen.push([ng + H(n), n]); } }
  }
  return null;
}
