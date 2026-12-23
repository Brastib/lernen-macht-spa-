// Voxel City – Musik: ein einziges eigenes Lied für das ganze Spiel. Tageszeit, Wetter und Ereignisse ziehen ihm nur ein anderes Gewand an.
// Immer gleich bleiben: Tempo 92, D-Dur (H-Moll in der Krise), dieselben Akkorde an derselben Stelle, dieselben Instrumente. Darum passt jede Überblendung im Takt.
// Berechnet wird in Teilen von 8 Takten (baueTeil), immer erst kurz bevor ein Teil gebraucht wird.
import { SR, leer, rausch, filter, huelle, glocken, formen, schwing, dazu, wuerfel } from './klang.js';
const { sin, exp, pow, min, max, floor, tanh, abs } = Math, PI2 = Math.PI * 2;

// ---------- Das Lied ----------
// Ein Takt je |. Melodie: Note:Schläge, r = Pause
export const TEILE = {
  A: ['Dmaj9|Bm7|Gmaj7|A13|Dmaj9|F#m7|Em9|A7sus', 'r:1 F#5:.5 A5:1 F#5:.5 E5:1|D5:1.5 B4:.5 D5:2|r:1 B4:.5 D5:1 F#5:.5 E5:1|C#5:1.5 E5:.5 A4:2|r:1 F#5:.5 A5:1 B5:.5 A5:1|A5:.5 E5:1.5 C#5:2|r:.5 D5:.5 E5:.5 G5:1 F#5:.5 D5:1|E5:3 r:1'],
  B: ['Gmaj7|F#m7|Em7|A13|Gmaj7|F#7|Bm9|E9 A7', 'B5:1.5 A5:.5 F#5:1 D5:1|C#5:1.5 E5:.5 A5:2|G5:1.5 F#5:.5 E5:1 B4:1|C#5:2 r:2|B5:1.5 A5:.5 F#5:1 A5:1|A#5:1.5 C#6:.5 F#5:2|F#5:1 D5:1 C#5:1 B4:1|G#4:1 B4:1 C#5:2'],
  C: ['Em9|A13|F#m7|Bm7|Gmaj7|Gm6|Dmaj9|A7sus', 'r:1 F#5:.5 G5:.5 B5:1 G5:1|F#5:1.5 E5:.5 C#5:2|r:1 E5:.5 F#5:.5 A5:1 F#5:1|D5:3 r:1|r:1 F#5:.5 A5:.5 B5:1 D6:1|A#5:1.5 A5:.5 G5:2|F#5:1 A5:1 F#5:1 E5:1|D5:2 E5:2'],
  D: ['Gmaj7|A7sus|F#m7|Bm9|Gmaj7|A7sus|Dmaj9|Dmaj9', ''],   // Atempause ohne Melodie
  K: ['Bm|Bm|Gmaj7|Gmaj7|Em7|Em7|F#7|F#7', 'r:1 F#5:.5 B5:1 F#5:.5 E5:1|D5:4|r:1 F#5:.5 B5:1 F#5:.5 D5:1|B4:4|r:1 E5:.5 G5:1 E5:.5 D5:1|B4:4|r:1 F#5:.5 A#5:1 F#5:.5 E5:1|C#5:4'],   // Krise: der Anfang der Melodie in Moll
};
export const FORM = ['D', 'A', 'A', 'B', 'A', 'D', 'C', 'A', 'B', 'D', 'C', 'A'];
export const BPM = 92, TEIL_SEK = 32 * 60 / BPM, SECHZEHNTEL = 15 / BPM;
// Gewänder. sch: b Bass, d Schlagzeug, k Akkorde, p Fläche, s Streicher. Schlagzeug: k Trommel, s Besen, r Holz, h Hi-Hat, b Becken, t Pauke, g Schellen
export const LAGEN = {
  Day: { sch: 'kbd', km: 'bossa', bm: 'bossa', mel: ['vibra', 'floete'], dr: { k: 'x.....x.x.....x.', r: '...x..x...x..x..', h: 'x.x.x.x.x.x.x.x.' } },
  Construction: { sch: 'kbd', km: 'bossa', bm: 'bossa', mel: ['vibra', 'floete'], dr: { k: 'x.....x.x.....x.', s: '....x.......x...', r: 'x..x..x...x..x..', h: 'x.xxx.x.x.xxx.x.' } },
  Evening: { sch: 'kbdp', km: 'jazz', bm: 'bossa', mel: ['vibra', 'rhodes'], dr: { k: 'x.........x.....', b: 'x...x.x.x...x.x.', r: '....x.......x...' } },
  Night: { sch: 'kbp', km: 'ruhig', bm: 'lang', mel: ['vibra'], duenn: true, laut: 0.8, dr: {} },
  Rain: { sch: 'kbdp', km: 'ruhig', bm: 'lang', mel: ['rhodes', 'vibra'], dr: { k: 'x.......x.......', r: '....x.......x...' } },
  Snow: { sch: 'kbdp', km: 'ruhig', bm: 'lang', mel: ['vibra'], hoch: 12, dr: { g: 'x...x...x...x...' } },
  Crisis: { sch: 'kbds', km: 'puls', bm: 'puls', mel: ['floete'], krise: true, dr: { k: 'x.......x.......', t: 'x.....x.....x.xx', h: '..x...x...x...x.' } },
};

// ---------- Noten lesen ----------
const TON = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, klasse = (s) => TON[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
const ART = { m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], '7sus': [0, 5, 7, 10], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], 9: [0, 4, 7, 10, 14], 13: [0, 4, 10, 14, 21] };
export function akkord(s) { const [a, bass] = s.split('/'), m = /^([A-G][#b]?)(.*)$/.exec(a); if (!m || !ART[m[2]]) throw new Error('Akkord ' + s); const w = (klasse(m[1]) + 12) % 12; return { w, toene: ART[m[2]].map((i) => (w + i) % 12), bass: bass ? (klasse(bass) + 12) % 12 : w }; }
export const midi = (s) => { const m = /^([A-G][#b]?)(\d)$/.exec(s); if (!m) throw new Error('Note ' + s); return klasse(m[1]) + 12 * (+m[2] + 1); };
export const takte = (s) => s.split('|').map((t) => { const l = t.trim().split(' '); return l.map((a, i) => ({ t: i * 4 / l.length, d: 4 / l.length, ...akkord(a) })); });
export const melodie = (s) => { const o = []; s.split('|').forEach((t, i) => { let b = i * 4; for (const x of t.trim().split(' ')) { const [n, d] = x.split(':'); if (n !== 'r') o.push({ t: b, d: +d, m: midi(n) }); b += +d; } if (abs(b - i * 4 - 4) > 1e-6) throw new Error('Takt ' + (i + 1) + ' hat ' + (b - i * 4) + ' Schläge'); }); return o; };
const hz = (m) => 440 * pow(2, (m - 69) / 12);

// ---------- Instrumente: (Hz, Dauer in s, Stärke 0–1, Zufall) → einkanalige Aufnahme ----------
const los = (x, d, rel) => { const a = floor(d * SR), n = floor(rel * SR); for (let i = a; i < x.length; i++) x[i] *= i - a < n ? 1 - (i - a) / n : 0; return x; };   // Taste loslassen
export const INST = {
  rhodes(f, d, v) { const x = leer(d + 0.25), T = 1.9 * pow(220 / f, 0.35), h = f * 14 < 9000 ? 0.1 * v : 0; for (let i = 0; i < x.length; i++) { const t = i / SR, p = PI2 * f * t; x[i] = (sin(p + (0.25 + 1.5 * v * exp(-t / 0.45)) * sin(p)) + 0.3 * sin(p * 2.002) * exp(-t / 0.5) + h * sin(p * 14) * exp(-t / 0.06)) * min(1, t / 0.004) * exp(-t / T); } return los(x, d, 0.22); },
  vibra(f, d, v) { return los(formen(glocken(d + 0.8, [[f, 1, 1.5], [f * 3.98, 0.2 * v, 0.35], [f * 10.2, 0.05 * v, 0.06]]), (t) => 1 + 0.18 * sin(PI2 * 4.8 * t)), d + 0.1, 0.7); },
  floete(f, d, v, r) { const x = leer(d + 0.12), z = filter(rausch(d + 0.12, r), 'bp', min(6000, f * 2), 2); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += PI2 * f * (1 + 0.0045 * sin(PI2 * 5.1 * t) * min(1, max(0, t - 0.18) * 4)) / SR; x[i] = (sin(p) + 0.22 * sin(2 * p) + 0.09 * sin(3 * p) + z[i] * (0.05 + 0.25 * exp(-t / 0.04))) * min(1, t / 0.045) * (0.86 + 0.14 * sin(PI2 * 5.1 * t) * min(1, t)); } return los(x, d, 0.11); },
  flaeche(f, d) { const D = d + 0.9, x = dazu(dazu(schwing(D, f * 0.9965, 'z', 0.1), schwing(D, f * 1.0035, 'z', 0.6)), schwing(D, f, 'd', 0.3)); return los(formen(filter(x, 'lp', (t) => 520 + 420 * min(1, t / 1.2), 0.6), (t) => min(1, t / 0.5)), d, 0.85); },
  streicher(f, d, v) { const D = d + 0.25, vi = (t) => 1 + 0.004 * sin(PI2 * 5.4 * t) * min(1, t * 2), x = dazu(schwing(D, (t) => f * 0.998 * vi(t), 'z', 0.2), schwing(D, (t) => f * 1.003 * vi(t + 0.05), 'z', 0.7)), a = d < 0.3 ? 0.012 : 0.14; return los(formen(filter(filter(x, 'lp', 1500 + 2200 * v, 0.6), 'hp', 160), (t) => min(1, t / a) * (d < 0.3 ? exp(-t / 0.13) : 1)), d, d < 0.3 ? 0.08 : 0.24); },
  bass(f, d, v, r) { const D = d + 0.1, x = formen(filter(schwing(D, f, 'z'), 'lp', (t) => 260 + 900 * v * exp(-t / 0.09), 0.8), (t) => exp(-t / 0.9)); dazu(x, schwing(D, f), 0, 0.75); dazu(x, huelle(filter(rausch(0.03, r), 'bp', 1200), 0.001, 0.005), 0, 0.2); for (let i = 0; i < x.length; i++) x[i] = tanh(x[i] * 1.5) * 0.75 * min(1, i / 90); return los(x, d, 0.09); },
};
const TROMMEL = {
  k: (r) => { const x = huelle(schwing(0.4, (t) => 48 + 95 * exp(-t / 0.028)), 0.001, 0.095); return dazu(x, huelle(filter(rausch(0.02, r), 'bp', 2200), 0.0005, 0.003), 0, 0.35); },
  s: (r) => { const x = huelle(filter(rausch(0.3, r), 'bp', 2400, 0.5), 0.002, 0.055); return dazu(x, huelle(schwing(0.2, (t) => 185 + 60 * exp(-t / 0.02)), 0.001, 0.04), 0, 0.5); },
  r: (r) => dazu(glocken(0.09, [[1720, 0.6, 0.012], [520, 0.5, 0.012]]), huelle(filter(rausch(0.03, r), 'bp', 2500), 0.0005, 0.004), 0, 0.5),
  h: (r) => huelle(filter(rausch(0.12, r), 'hp', 7200), 0.001, 0.016 + r() * 0.01),
  b: (r) => { const x = huelle(filter(rausch(0.9, r), 'hp', 6200), 0.001, 0.12); return dazu(x, glocken(0.9, [[3700, 0.12, 0.25], [5230, 0.1, 0.2], [7810, 0.08, 0.15]])); },   // Ride-Becken
  t: () => huelle(schwing(0.5, (t) => 82 + 60 * exp(-t / 0.05)), 0.002, 0.13),
  g: (r) => { const x = leer(0.16); for (let k = 0; k < 4; k++) dazu(x, glocken(0.12, [[5200 + r() * 2600, 0.4, 0.025]]), r() * 0.02); return x; },   // Schellen
};
const TV = { k: 0.9, s: 0.34, r: 0.26, h: 0.12, b: 0.13, t: 0.6, g: 0.14 }, TP = { h: 0.25, r: -0.3, b: 0.3, g: 0.2, t: -0.1 };
// Instrument: [Stärke, Platz links/rechts, Hallanteil]
const PLATZ = { rhodes: [0.17, -0.15, 0.25], vibra: [0.2, 0.15, 0.32], floete: [0.17, 0.08, 0.34], flaeche: [0.035, 0, 0.45], streicher: [0.045, -0.2, 0.4], bass: [0.33, 0, 0.03] };

// ---------- Begleitung ----------
// Muster in Sechzehnteln: [Stelle, Länge, Stärke]
const KM = { bossa: [[0, 3, 0.7], [3, 3, 0.5], [6, 4, 0.6], [10, 5, 0.55]], jazz: [[0, 5, 0.6], [6, 2, 0.4], [11, 4, 0.5]], ruhig: [[0, 6, 0.6], [7, 8, 0.42]], puls: [0, 3, 6, 8, 11, 14].map((t) => [t, 1.6, t % 8 ? 0.42 : 0.6]) };
const BM = {   // [Stelle, Länge, Stufe (0 Grundton, 5 Quinte, n = Leitton zum nächsten Akkord), Stärke]
  bossa: [[0, 5, 0, 0.8], [6, 2, 5, 0.6], [8, 5, 5, 0.7], [14, 2, 'n', 0.55]], lang: [[0, 9, 0, 0.7], [10, 5, 5, 0.5]], puls: [0, 2, 4, 6, 8, 10, 12, 14].map((t) => [t, 1.4, 0, t % 8 ? 0.55 : 0.8]),
};
export const enge = (toene, m = 63) => [...new Set(toene)].map((t) => m - 6 + ((t - (m - 6)) % 12 + 12) % 12).sort((a, b) => a - b);   // enge Lage um einen festen Ton: die Stimmen gehen von selbst kleine Schritte
const SWING = 0.16, sw = (s) => s / 4 + (floor(s) % 4 === 2 ? SWING * 0.5 : 0) + (floor(s) % 2 === 1 ? SWING * 0.12 : 0);

/** Alle Noten eines Teils, ohne Klang (für Tests lesbar): N [{ i, t (Schläge), d, m, v }] und Trommeln T [{ z, t, v }]. nr zählt vom Spielstart an. */
export function noten(lage, nr) {
  const G = LAGEN[lage], platz = nr % FORM.length, name = G.krise ? 'K' : FORM[platz], r = wuerfel(nr * 977 + 11), [ak, me] = TEILE[name], tk = takte(ak), N = [], T = [], pause = name === 'D', da = (c) => G.sch.includes(c), akBei = (i, t) => tk[i].filter((a) => a.t <= t + 1e-6).pop();
  for (let i = 0; i < 8; i++) {
    const next = tk[(i + 1) % 8][0];
    for (const [s, d, v] of KM[pause && !G.krise ? 'ruhig' : G.km]) { const a = akBei(i, s / 4); enge(a.toene.length > 4 ? a.toene.slice(1) : a.toene).forEach((m, k) => N.push({ i: 'rhodes', t: i * 4 + sw(s) + k * 0.004, d: d / 4, m, v: v * (0.88 + r() * 0.2) })); }
    for (const [s, d, st, v] of BM[pause ? 'lang' : G.bm]) { const a = akBei(i, s / 4), g = 28 + ((a.bass - 28) % 12 + 12) % 12, q = g + 7 > 45 ? g - 5 : g + 7; let m = g; if (st === 5 && a.toene.includes(q % 12) && !(tk[i].length > 1 && s >= 8)) m = q; else if (st === 'n') { const z = 28 + ((next.bass - 28) % 12 + 12) % 12; m = z === g ? q : z + (z > g ? -1 : 1); } N.push({ i: 'bass', t: i * 4 + sw(s), d: d / 4 * 0.95, m: max(m, 26), v: v * (0.92 + r() * 0.12) }); }
    if (da('p') || pause) for (const a of tk[i]) for (const m of enge(a.toene.slice(0, 4), 60)) N.push({ i: 'flaeche', t: i * 4 + a.t, d: a.d, m, v: 0.5 });
    if (da('s')) for (const a of tk[i]) for (const m of enge(a.toene.slice(0, 3), 62)) N.push({ i: 'streicher', t: i * 4 + a.t, d: a.d * 0.97, m, v: 0.4 });
    if (da('d')) for (const z in G.dr) { if (pause && z !== 'h' && z !== 'g' && z !== 'b') continue; for (let s = 0; s < 16; s++) if (G.dr[z][s] === 'x') T.push({ z, t: i * 4 + sw(s) + (r() - 0.5) * 0.012, v: (s % 4 === 0 ? 1 : 0.68) * (0.85 + r() * 0.25) }); }
  }
  if (me) for (const n of melodie(me)) { if (G.duenn && n.d < 1 && n.t % 1) continue; N.push({ i: G.mel[floor(nr / 2) % G.mel.length], t: n.t % 1 === 0.5 ? n.t + SWING * 0.5 : n.t, d: n.d * 0.94, m: n.m + (G.hoch || 0), v: 0.75 * (0.9 + r() * 0.15), mel: true }); }
  return { N, T, name };
}
function raum(L, R, n) {   // Hall in Stereo
  const eine = (x, l) => { const s = new Float32Array(n); for (const z of l) { const d = floor(z * SR), g = pow(0.001, z / 1.9), b = new Float32Array(d); let p = 0, t = 0; for (let i = 0; i < n; i++) { const o = b[p]; t += (o - t) * 0.42; b[p] = x[i] + t * g; s[i] += o * 0.25; if (++p === d) p = 0; } } for (const z of [0.0051, 0.0017]) { const d = floor(z * SR), b = new Float32Array(d); let p = 0; for (let i = 0; i < n; i++) { const o = b[p], v = s[i] + o * 0.65; b[p] = v; s[i] = o - 0.65 * v; if (++p === d) p = 0; } } return s; };
  return [eine(L, [0.0353, 0.0411, 0.0467, 0.0531]), eine(R, [0.0367, 0.0427, 0.0449, 0.0557])];
}
/** Einen Teil berechnen. Die Aufnahme ist 2,6 s länger als TEIL_SEK, damit Töne in den nächsten Teil ausklingen. */
export function baueTeil(lage, nr) {
  const { N, T } = noten(lage, nr), b = 60 / BPM, laut = LAGEN[lage].laut || 1, n = floor((TEIL_SEK + 2.6) * SR), L = new Float32Array(n), R = new Float32Array(n), HL = new Float32Array(n), HR = new Float32Array(n), r = wuerfel(nr * 31 + 5), lager = new Map();
  const lege = (x, t, v, pan, hall) => { const o = max(0, floor(t * SR)), e = min(x.length, n - o), l = v * Math.cos((pan + 1) * Math.PI / 4), q = v * sin((pan + 1) * Math.PI / 4); for (let i = 0; i < e; i++) { const w = x[i]; L[o + i] += w * l; R[o + i] += w * q; HL[o + i] += w * l * hall; HR[o + i] += w * q * hall; } };
  for (const e of N) { const d = e.d * b, st = Math.round(e.v * 8) / 8, k = `${e.i}${e.m}_${d.toFixed(2)}_${st}`; let x = lager.get(k); if (!x) lager.set(k, x = INST[e.i](hz(e.m), d, st, r)); const [v, pan, h] = PLATZ[e.i]; lege(x, e.t * b + (e.i === 'bass' ? 0 : r() * 0.008), v * (0.35 + 0.65 * e.v) * (e.mel ? 1.25 : 1), e.mel ? pan * 0.5 : pan + (e.i === 'flaeche' || e.i === 'streicher' ? ((e.m * 7) % 5 - 2) * 0.22 : 0), h); }
  const tr = {}; for (const e of T) { const l = tr[e.z] || (tr[e.z] = [0, 1, 2].map(() => TROMMEL[e.z](r))); lege(l[floor(r() * 3)], e.t * b, TV[e.z] * e.v * 0.62, TP[e.z] || 0, e.z === 'k' ? 0.02 : 0.14); }
  const [a, c] = raum(HL, HR, n); let spitze = 0; for (let i = 0; i < n; i++) { const f = min(1, (n - i) / 3000); L[i] = tanh((L[i] + a[i]) * laut) * f; R[i] = tanh((R[i] + c[i]) * laut) * f; spitze = max(spitze, abs(L[i]), abs(R[i])); } return { l: L, r: R, spitze };
}
