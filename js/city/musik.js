// Voxel City – Musik: eigene Stücke (Akkorde, Melodien, Aufbau unten als Text) und die Instrumente dazu. Alles selbst geschrieben, keine fremden Rechte.
// Ein Stück wird in Teilen von 8 Takten berechnet (baueTeil), immer erst kurz bevor es gebraucht wird. Ab der zweiten Runde verändert der Zufall Verzierungen und Soli.
import { SR, leer, rausch, filter, huelle, glocken, formen, schwing, dazu, wuerfel } from './klang.js';
const { sin, exp, pow, min, max, floor, tanh, abs } = Math, PI2 = Math.PI * 2;

// ---------- Die Stücke ----------
// Ein Takt je |. Melodie: Note:Schläge, r = Pause. Form: [Teil, Schichten, Melodie-Instrument]
// Schichten: b Bass, d Schlagzeug, h leises Schlagwerk, k Akkorde, p Fläche, m Melodie, i Solo aus dem Zufall, a Zerlegung (Arpeggio), s Streicher
export const STUECKE = {
  morgenkaffee: { n: 'Morgenkaffee', bpm: 92, swing: 0.16, laut: 1, k: 'rhodes', km: 'bossa', bm: 'bossa', a: 'gitarre', dr: { k: 'x.....x.x.....x.', r: '...x..x...x..x..', h: 'x.x.x.x.x.x.x.x.', s: '................' },
    A: ['Dmaj9|Bm7|Gmaj7|A13|Dmaj9|F#m7|Em9|A7sus', 'r:1 F#5:.5 A5:1 F#5:.5 E5:1|D5:1.5 B4:.5 D5:2|r:1 B4:.5 D5:1 F#5:.5 E5:1|C#5:1.5 E5:.5 A4:2|r:1 F#5:.5 A5:1 B5:.5 A5:1|A5:.5 E5:1.5 C#5:2|r:.5 D5:.5 E5:.5 G5:1 F#5:.5 D5:1|E5:3 r:1'],
    B: ['Gmaj7|F#m7|Em7|A13|Gmaj7|F#7|Bm9|E9 A7', 'B5:1.5 A5:.5 F#5:1 D5:1|C#5:1.5 E5:.5 A5:2|G5:1.5 F#5:.5 E5:1 B4:1|C#5:2 r:2|B5:1.5 A5:.5 F#5:1 A5:1|A#5:1.5 C#6:.5 F#5:2|F#5:1 D5:1 C#5:1 B4:1|G#4:1 B4:1 C#5:2'],
    form: [['A', 'kh'], ['A', 'kbhm', 'floete'], ['A', 'kbdma', 'floete'], ['B', 'kbdmp', 'floete'], ['A', 'kbdma', 'vibra'], ['A', 'kbdi', 'rhodes'], ['B', 'kbdmpa', 'vibra'], ['A', 'kbdmap', 'floete'], ['A', 'kbhm', 'rhodes']] },
  boulevard: { n: 'Boulevard', bpm: 102, swing: 0.1, laut: 1, k: 'rhodes', km: 'funk', bm: 'funk', a: 'gitarre', dr: { k: 'x.....x...x.....', s: '....x.......x..x', h: 'x.xxx.x.x.xxx.x.', r: '................' },
    A: ['Fmaj7|Em7b5 A7|Dm9|Cm7 F13|Bbmaj7|Am7 Dm7|Gm9|C7sus', 'r:.5 A5:.5 C6:1 A5:.5 G5:.5 F5:1|G5:1.5 E5:.5 C#5:1 E5:1|F5:2 r:.5 A4:.5 D5:.5 E5:.5|Eb5:1.5 D5:.5 C5:1 A4:1|r:.5 D5:.5 F5:1 A5:1 F5:1|G5:1 E5:1 F5:1 D5:1|Bb5:1.5 A5:.5 G5:.5 F5:.5 D5:1|G5:3 r:1'],
    B: ['Bbmaj7|C7|Am7|Dm7|Gm7|C7|Fmaj7|F7', 'D5:1 F5:1 A5:2|G5:1.5 E5:.5 C5:2|C5:1 E5:1 G5:2|F5:1.5 E5:.5 D5:2|Bb4:1 D5:1 F5:1 G5:1|E5:1.5 F5:.5 G5:2|A5:3 C6:1|A5:2 Eb5:1 C5:1'],
    form: [['A', 'kd'], ['A', 'kbdm', 'vibra'], ['A', 'kbdma', 'vibra'], ['B', 'kbdmp', 'trompete'], ['A', 'kbdm', 'trompete'], ['A', 'kbdia', 'rhodes'], ['B', 'kbdmps', 'trompete'], ['A', 'kbdmas', 'vibra'], ['A', 'kbhm', 'rhodes']] },
  skyline: { n: 'Skyline', bpm: 100, swing: 0, laut: 0.82, k: 'klavier', km: 'achtel', bm: 'pop', a: 'marimba', dr: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', r: '................' },
    A: ['G|D/F#|Em7|Cmaj7|G|D|Cadd9|D', 'D5:1 G5:1 B5:1.5 A5:.5|A5:1 F#5:1 D5:2|E5:1 G5:1 B5:1.5 A5:.5|G5:3 r:1|D5:1 G5:1 B5:1 D6:1|A5:1.5 B5:.5 A5:1 F#5:1|G5:1.5 E5:.5 D5:1 E5:1|D5:3 r:1'],
    B: ['Em7|Bm7|Cmaj7|G|Am7|Em7|Cmaj7|D7sus', 'B5:1.5 A5:.5 G5:1 E5:1|F#5:1 A5:1 D5:2|E5:1 G5:1 B5:1 G5:1|D5:3 r:1|C5:1 E5:1 A5:1.5 G5:.5|G5:1 B4:1 E5:2|E5:1 G5:1 B5:1 C6:1|A5:2 G5:2'],
    form: [['A', 'a'], ['A', 'kab'], ['A', 'kabhm', 'klavier'], ['B', 'kabdm', 'klavier'], ['A', 'kabdms', 'floete'], ['B', 'kbps', ''], ['B', 'kabdms', 'floete'], ['A', 'kabdmsp', 'floete'], ['A', 'kam', 'klavier']] },
  feierabend: { n: 'Feierabend', bpm: 80, swing: 0.3, laut: 1.15, k: 'rhodes', km: 'jazz', bm: 'walk', a: 'gitarre', dr: { k: 'x.........x.....', s: '................', h: '................', r: '....x.......x...', b: 'x...x.x.x...x.x.' },
    A: ['Cm9|F13|Bbmaj9|Gm7|Cm9|F13|Dm7|G7', 'r:1 Eb5:.5 G5:.5 Bb5:1 G5:1|A5:1.5 G5:.5 D5:2|r:1 F5:.5 D5:.5 C5:1 D5:1|Bb4:3 r:1|r:1 Eb5:.5 G5:.5 Bb5:.5 C6:.5 D6:1|C6:1.5 A5:.5 G5:1 F5:1|A5:1.5 F5:.5 D5:1 C5:1|B4:2 D5:1 F5:1'],
    B: ['Ebmaj7|Ebm6|Dm7|G7b9|Cm7|F7|Bb6|G7', 'G5:1.5 F5:.5 D5:1 Bb4:1|Gb5:2 Eb5:1 C5:1|F5:1.5 E5:.5 D5:1 A4:1|Ab5:2 F5:1 D5:1|Eb5:1 G5:1 Bb5:1 G5:1|A5:2 C5:1 Eb5:1|D5:3 r:1|r:2 B4:1 D5:1'],
    form: [['A', 'kh'], ['A', 'kbdm', 'trompete'], ['A', 'kbdm', 'trompete'], ['B', 'kbdmp', 'trompete'], ['A', 'kbdm', 'vibra'], ['A', 'kbdi', 'klavier'], ['B', 'kbdmp', 'vibra'], ['A', 'kbdm', 'trompete']] },
  lichter: { n: 'Lichter der Stadt', bpm: 72, swing: 0.2, laut: 1.1, k: 'rhodes', km: 'lofi', bm: 'lang', a: 'gitarre', dr: { k: 'x......x..x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', r: '................' },
    A: ['Am9|Fmaj7|Cmaj7|G6|Am9|Fmaj7|Dm9|E7', 'r:1 E5:1 C5:.5 B4:1.5|A4:3 r:1|r:1 G5:1 E5:.5 D5:1.5|B4:2 D5:2|r:1 E5:1 G5:.5 B5:1.5|A5:2 E5:2|F5:1 E5:1 D5:1 A4:1|B4:2 G#4:2'],
    B: ['Fmaj7|Em7|Dm7|Cmaj7|Fmaj7|Em7|Dm7|E7sus E7', 'C5:2 A4:2|B4:2 G4:2|A4:1 C5:1 F5:2|E5:4|A5:2 G5:1 E5:1|G5:2 D5:1 B4:1|F5:2 D5:2|A4:2 B4:2'],
    form: [['A', 'kp'], ['A', 'kbpm', 'vibra'], ['A', 'kbdm', 'vibra'], ['B', 'kbdma', 'floete'], ['A', 'kbdi', 'klavier'], ['B', 'kbpma', 'vibra'], ['A', 'kbdmp', 'floete'], ['A', 'kpm', 'vibra']] },
  bahn: { n: 'Letzte Bahn', bpm: 62, swing: 0, laut: 1.05, k: 'klavier', km: 'ballade', bm: 'lang', a: 'celesta', dr: { k: '................', s: '................', h: '................', r: '................' },
    A: ['Ebmaj9|Cm9|Abmaj7|Bb7sus|Gm7|Cm7|Fm9|Bb7sus', 'Bb5:2 G5:2|D5:3 Eb5:1|C5:2 G5:2|F5:4|D5:2 F5:2|G5:3 Eb5:1|Ab5:1 G5:1 C5:2|Eb5:2 F5:2'],
    B: ['Abmaj7|Gm7|Fm7|Ebmaj7|Abmaj7|Gm7 C7|Fm7|Bb7sus', 'r:1 C5:1 Eb5:1 G5:1|F5:3 D5:1|Ab4:1 C5:1 Eb5:2|D5:4|C6:2 G5:2|Bb5:2 E5:2|Eb5:2 C5:2|F5:4'],
    form: [['A', 'kp'], ['A', 'kpm', 'klavier'], ['B', 'kpbm', 'klavier'], ['A', 'kpbma', 'floete'], ['B', 'kpbms', 'floete'], ['A', 'kpm', 'klavier']] },
  regenschirm: { n: 'Unterm Regenschirm', bpm: 78, swing: 0.14, laut: 0.92, k: 'klavier', km: 'lofi', bm: 'lang', a: 'vibra', dr: { k: 'x.....x...x.....', s: '....x.......x...', h: 'x.x.x.xxx.x.x.x.', r: '................' },
    A: ['C#m9|Amaj7|Emaj7|B6|C#m9|Amaj7|F#m9|B7sus', 'r:.5 G#4:.5 C#5:.5 E5:.5 G#5:2|E5:1.5 C#5:.5 B4:2|r:.5 G#4:.5 B4:.5 E5:.5 F#5:2|D#5:2 B4:2|r:.5 G#4:.5 C#5:.5 E5:.5 B5:2|A5:1 G#5:1 E5:2|A4:1 C#5:1 E5:1 G#5:1|F#5:4'],
    B: ['Amaj7|G#m7|F#m7|Emaj7|Amaj7|G#7|C#m7|B7sus', 'C#5:2 E5:1 G#5:1|F#5:2 D#5:2|E5:1 C#5:1 A4:2|G#4:4|C#5:1 E5:1 A5:2|G#5:2 F#5:1 D#5:1|E5:3 C#5:1|B4:4'],
    form: [['A', 'k'], ['A', 'kbm', 'klavier'], ['A', 'kbdma', 'klavier'], ['B', 'kbdmp', 'vibra'], ['A', 'kbdi', 'rhodes'], ['B', 'kbdmsa', 'floete'], ['A', 'kbdmp', 'klavier'], ['A', 'kpm', 'vibra']] },
  richtfest: { n: 'Richtfest', bpm: 114, swing: 0.08, laut: 1.35, k: 'gitarre', km: 'schrumm', bm: 'pop', a: 'marimba', dr: { k: 'x.....x.x.....x.', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx', r: '..x...x...x...x.', e: '............x...' },
    A: ['C6|C6|Bb|F|C6|Am7|F|G', 'G5:.5 G5:.5 E5:.5 G5:1 A5:.5 G5:1|E5:.5 E5:.5 C5:.5 E5:1 G5:.5 E5:1|D5:.5 D5:.5 Bb4:.5 D5:1 F5:.5 D5:1|C5:1.5 A4:.5 C5:2|G5:.5 G5:.5 E5:.5 G5:1 C6:.5 G5:1|A5:.5 G5:.5 E5:.5 C5:1 E5:.5 A4:1|A4:.5 C5:.5 F5:1 A5:1 F5:1|G5:1 D5:1 G5:2'],
    B: ['F|C/E|Dm7|C|F|C/E|D7|G7sus', 'A5:1 F5:.5 A5:.5 C6:2|G5:1 E5:.5 G5:.5 C5:2|F5:1 D5:.5 F5:.5 A5:2|G5:4|A5:1 F5:.5 A5:.5 C6:1 D6:1|C6:1 G5:1 E5:2|F#5:1 A5:1 D5:1 F#5:1|G5:4'],
    form: [['A', 'dk'], ['A', 'kbdm', 'marimba'], ['A', 'kbdma', 'floete'], ['B', 'kbdms', 'trompete'], ['A', 'kbdma', 'marimba'], ['A', 'bdi', 'marimba'], ['B', 'kbdmsa', 'trompete'], ['A', 'kbdmsa', 'floete']] },
  blaulicht: { n: 'Blaulicht', bpm: 126, swing: 0, laut: 1.05, k: 'streicher', km: 'puls', bm: 'puls', a: 'marimba', dr: { k: 'x..x..x.x..x..x.', s: '................', h: '..x...x...x...x.', t: 'x.....x.....x.xx', r: '................' },
    A: ['Dm|Dm|Bb|Bb|Gm|Gm|A7b9|A7', 'D5:3 E5:1|F5:2 E5:1 D5:1|D5:3 F5:1|Bb5:2 A5:2|G5:3 A5:1|Bb5:1 A5:1 G5:2|A5:2 Bb5:1 A5:1|C#5:4'],
    B: ['Dm|C|Bb|A|Gm|Dm|A7b9|Dm', 'A5:2 F5:1 D5:1|G5:2 E5:1 C5:1|F5:2 D5:1 Bb4:1|E5:2 C#5:2|Bb5:2 G5:1 D5:1|A5:2 F5:2|G5:1 E5:1 C#5:1 Bb4:1|D5:4'],
    form: [['A', 'kbd'], ['A', 'kbdm', 'trompete'], ['B', 'kbdma', 'trompete'], ['A', 'kbdap'], ['B', 'kbdmsa', 'floete']] },
  schneeflocken: { n: 'Schneeflocken', bpm: 84, swing: 0.1, laut: 1.1, k: 'klavier', km: 'ballade', bm: 'lang', a: 'celesta', dr: { k: 'x.......x.......', s: '................', h: '................', r: '................', g: 'x...x...x...x...' },
    A: ['Gmaj7|Em7|Cmaj7|D7sus|Bm7|Em7|Am9|D7', 'r:1 B5:.5 D6:.5 B5:1 F#5:1|G5:3 r:1|r:1 E5:.5 G5:.5 B5:1 G5:1|A5:4|r:1 F#5:.5 A5:.5 D6:1 A5:1|B5:2 G5:2|C6:1 B5:1 G5:1 E5:1|F#5:3 r:1'],
    B: ['Cmaj7|Bm7|Am7|Gmaj7|Cmaj7|Bm7|Am7|D7sus', 'E5:2 G5:1 B5:1|A5:2 F#5:2|G5:2 E5:1 C5:1|D5:4|E5:1 G5:1 C6:2|B5:2 D5:2|C5:1 E5:1 G5:2|A5:4'],
    form: [['A', 'ka'], ['A', 'kpm', 'celesta'], ['A', 'kbdma', 'celesta'], ['B', 'kbdms', 'floete'], ['A', 'kbdma', 'celesta'], ['B', 'kbpms', 'klavier'], ['A', 'kpm', 'celesta']] },
};
// Welche Stücke zu welcher Lage gehören (MASTER.md K17.4: Day, Night, Rain, Construction, Crisis; dazu Evening und Snow)
export const LAGEN = { Day: ['morgenkaffee', 'skyline', 'boulevard'], Evening: ['feierabend'], Night: ['lichter', 'bahn'], Rain: ['regenschirm'], Construction: ['richtfest'], Snow: ['schneeflocken'], Crisis: ['blaulicht'] };

// ---------- Noten lesen ----------
const TON = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, klasse = (s) => TON[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
const ART = { '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], '7sus': [0, 5, 7, 10], add9: [0, 2, 4, 7], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], 9: [0, 4, 7, 10, 14], 13: [0, 4, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], m7b5: [0, 3, 6, 10] };
export function akkord(s) { const [a, bass] = s.split('/'), m = /^([A-G][#b]?)(.*)$/.exec(a); if (!m || !ART[m[2]]) throw new Error('Akkord ' + s); const w = (klasse(m[1]) + 12) % 12; return { w, toene: ART[m[2]].map((i) => (w + i) % 12), bass: bass ? (klasse(bass) + 12) % 12 : w }; }
export const midi = (s) => { const m = /^([A-G][#b]?)(\d)$/.exec(s); if (!m) throw new Error('Note ' + s); return klasse(m[1]) + 12 * (+m[2] + 1); };
export const takte = (s) => s.split('|').map((t) => { const l = t.trim().split(' '); return l.map((a, i) => ({ t: i * 4 / l.length, d: 4 / l.length, ...akkord(a) })); });
export const melodie = (s) => { const o = []; s.split('|').forEach((t, i) => { let b = i * 4; for (const x of t.trim().split(' ')) { const [n, d] = x.split(':'); if (n !== 'r') o.push({ t: b, d: +d, m: midi(n) }); b += +d; } if (abs(b - i * 4 - 4) > 1e-6) throw new Error('Takt ' + (i + 1) + ' hat ' + (b - i * 4) + ' Schläge'); }); return o; };
const hz = (m) => 440 * pow(2, (m - 69) / 12);

// ---------- Instrumente: (Hz, Dauer in s, Stärke 0–1, Zufall) → einkanalige Aufnahme ----------
const los = (x, d, rel) => { const a = floor(d * SR), n = floor(rel * SR); for (let i = a; i < x.length; i++) x[i] *= i - a < n ? 1 - (i - a) / n : 0; return x; };   // Taste loslassen
export const INST = {
  rhodes(f, d, v) { const x = leer(d + 0.25), T = 1.9 * pow(220 / f, 0.35), h = f * 14 < 9000 ? 0.1 * v : 0; for (let i = 0; i < x.length; i++) { const t = i / SR, p = PI2 * f * t; x[i] = (sin(p + (0.25 + 1.5 * v * exp(-t / 0.45)) * sin(p)) + 0.3 * sin(p * 2.002) * exp(-t / 0.5) + h * sin(p * 14) * exp(-t / 0.06)) * min(1, t / 0.004) * exp(-t / T); } return los(x, d, 0.22); },
  klavier(f, d, v, r) { const l = []; for (let n = 1; n < 10 && f * n < 9000; n++) l.push([f * n * Math.sqrt(1 + 0.00035 * n * n), pow(n, -1.15 - (1 - v) * 0.9) * (n === 7 ? 0.3 : 1), 2.3 * pow(261 / f, 0.55) / (1 + 0.42 * (n - 1)), r() * 6]); const x = glocken(d + 0.35, l); dazu(x, huelle(filter(rausch(0.05, r), 'lp', 900), 0.001, 0.01), 0, 0.35 * v); return los(x, d, 0.3); },
  gitarre(f, d, v, r) { const N = SR / f - 0.2, n = floor(N), x = leer(min(d + 0.12, 2.5)), b = filter(rausch((n + 2) / SR, r), 'lp', 1400 + 3000 * v, 0.6); let l = 0; const da = pow(0.001, 1 / (f * 2.4)); for (let i = 0; i < x.length; i++) { const j = i - N, k = floor(j), u = j - k, o = (k > 0 ? x[k] * (1 - u) + x[k + 1] * u : 0), e = i < n ? b[i] : 0; const y = (o * 0.8 + l * 0.2) * da; l = o; x[i] = y + e; } const y = filter(x, 'hp', 90); let sp = 0; for (const q of y) sp = max(sp, abs(q)); for (let i = 0; i < y.length; i++) y[i] *= 0.9 * (0.5 + 0.5 * v) / sp; return los(y, min(d, 2.38), 0.1); },
  marimba(f, d, v, r) { const x = glocken(0.9, [[f, 1, 0.24 * pow(400 / f, 0.5)], [f * 3.93, 0.28 * v, 0.06], [f * 9.2, 0.1 * v, 0.02]]); return dazu(x, huelle(filter(rausch(0.03, r), 'lp', 1500), 0.001, 0.005), 0, 0.3 * v); },
  vibra(f, d, v) { return los(formen(glocken(d + 0.8, [[f, 1, 1.5], [f * 3.98, 0.2 * v, 0.35], [f * 10.2, 0.05 * v, 0.06]]), (t) => 1 + 0.18 * sin(PI2 * 4.8 * t)), d + 0.1, 0.7); },
  celesta(f, d, v) { return glocken(1.6, [[f, 1, 0.5], [f * 2.0, 0.25, 0.3], [f * 4.02, 0.18 * v, 0.12], [f * 6.9, 0.06 * v, 0.05]]); },
  floete(f, d, v, r) { const x = leer(d + 0.12), z = filter(rausch(d + 0.12, r), 'bp', min(6000, f * 2), 2); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; p += PI2 * f * (1 + 0.0045 * sin(PI2 * 5.1 * t) * min(1, max(0, t - 0.18) * 4)) / SR; x[i] = (sin(p) + 0.22 * sin(2 * p) + 0.09 * sin(3 * p) + z[i] * (0.05 + 0.25 * exp(-t / 0.04))) * min(1, t / 0.045) * (0.86 + 0.14 * sin(PI2 * 5.1 * t) * min(1, t)); } return los(x, d, 0.11); },
  trompete(f, d, v) { const x = leer(d + 0.1); let p = 0; for (let i = 0; i < x.length; i++) { const t = i / SR, h = min(1, t / 0.07) * (0.55 + 0.45 * v); p += PI2 * f * (1 - 0.02 * exp(-t / 0.02) + 0.005 * sin(PI2 * 5.3 * t) * min(1, max(0, t - 0.25) * 3)) / SR; let y = 0; for (let n = 1; n < 8 && n * f < 7000; n++) y += sin(n * p) * pow(h * 0.72, n - 1) * (n > 1 && n < 5 ? 1 : 0.8); x[i] = y * min(1, t / 0.03) * (0.8 + 0.2 * exp(-t / 0.2)); } return los(x, d, 0.09); },   // gedämpft gespielt: Obertöne wachsen mit der Luft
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
  e: (r) => glocken(0.7, [[1180, 0.5, 0.12], [2790, 0.35, 0.08], [4630, 0.25, 0.05], [6900, 0.15, 0.03]].map(([f, a, d]) => [f * (1 + r() * 0.01), a, d])),   // Amboss
  g: (r) => { const x = leer(0.16); for (let k = 0; k < 4; k++) dazu(x, glocken(0.12, [[5200 + r() * 2600, 0.4, 0.025]]), r() * 0.02); return x; },   // Schellen
};
const TV = { k: 0.95, s: 0.42, r: 0.3, h: 0.16, b: 0.17, t: 0.8, e: 0.3, g: 0.2 }, TP = { h: 0.25, r: -0.3, b: 0.3, e: -0.4, g: 0.2, t: -0.1 };
// Instrument: [Stärke, Platz links/rechts, Hallanteil]
const PLATZ = { rhodes: [0.17, -0.18, 0.22], klavier: [0.2, -0.12, 0.28], gitarre: [0.3, 0.35, 0.22], marimba: [0.27, 0.34, 0.25], vibra: [0.2, 0.2, 0.35], celesta: [0.17, 0.25, 0.45], floete: [0.2, 0.08, 0.38], trompete: [0.13, 0.12, 0.35], flaeche: [0.035, 0, 0.5], streicher: [0.062, -0.25, 0.45], bass: [0.34, 0, 0.03] };

// ---------- Begleitung ----------
// Muster in Sechzehnteln: [Stelle, Länge, Stärke]
const KM = {
  bossa: [[0, 3, 0.7], [3, 3, 0.5], [6, 4, 0.6], [10, 5, 0.55]], funk: [[0, 1.4, 0.7], [3, 1, 0.45], [6, 3, 0.6], [10, 1, 0.4], [13, 2, 0.5]], achtel: [[0, 2, 0.6], [2, 2, 0.35], [4, 2, 0.5], [6, 2, 0.35], [8, 2, 0.55], [10, 2, 0.35], [12, 2, 0.5], [14, 2, 0.38]],
  jazz: [[0, 5, 0.6], [6, 2, 0.4], [11, 4, 0.5]], lofi: [[0, 6, 0.6], [7, 7, 0.45]], ballade: [[0, 15, 0.5]], schrumm: [[0, 2, 0.7], [3, 1, 0.4], [4, 2, 0.6], [6, 2, 0.45], [10, 2, 0.5], [12, 2, 0.6], [14, 1.5, 0.45]], puls: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14].map((t) => [t, 1, t % 4 ? 0.45 : 0.7]),
};
const BM = {   // [Stelle, Länge, Stufe (0 Grundton, 5 Quinte, 8 Oktave, n = Leitton zum nächsten Akkord), Stärke]
  bossa: [[0, 5, 0, 0.8], [6, 2, 5, 0.6], [8, 5, 5, 0.7], [14, 2, 'n', 0.55]], funk: [[0, 2, 0, 0.9], [3, 1, 0, 0.5], [6, 2, 8, 0.7], [10, 2, 5, 0.65], [12, 1.5, 0, 0.6], [14, 1.5, 'n', 0.6]], pop: [[0, 3, 0, 0.85], [4, 2, 0, 0.55], [6, 2, 5, 0.6], [8, 3, 0, 0.75], [12, 2, 5, 0.6], [14, 2, 'n', 0.55]],
  walk: [[0, 3.6, 0, 0.8], [4, 3.6, 3, 0.65], [8, 3.6, 5, 0.75], [12, 3.6, 'n', 0.65]], lang: [[0, 9, 0, 0.7], [10, 5, 5, 0.5]], puls: [0, 2, 4, 6, 8, 10, 12, 14].map((t) => [t, 1.4, t === 14 ? 5 : 0, t % 8 ? 0.6 : 0.85]),
};
export const lage = (toene, m = 63) => [...new Set(toene)].map((t) => m - 6 + ((t - (m - 6)) % 12 + 12) % 12).sort((a, b) => a - b);   // enge Lage um einen festen Ton: die Stimmen gehen von selbst kleine Schritte
function solo(tk, r) {   // Solo: wandert über Akkordtöne, Nachbartöne nur auf leichten Schlägen, wiederholt seinen Rhythmus
  const RH = [[[0, 1], [1, 0.5], [1.5, 0.5], [2, 1.5]], [[0.5, 0.5], [1, 0.5], [1.5, 1], [2.5, 0.5], [3, 1]], [[0, 1.5], [1.5, 0.5], [2, 2]], [[0.5, 0.5], [1, 1], [2, 0.5], [2.5, 0.5], [3, 0.5]]], o = []; let m = 74, rh = RH[0]; for (let i = 0; i < 8; i++) { if (i % 2 === 0) rh = RH[floor(r() * RH.length)]; for (const [t, d] of rh) { const a = tk[i].filter((q) => q.t <= t).pop(), z = m + (r() - 0.5) * 9; let b = 74, e = 99; for (let n = 66; n < 85; n++) if (a.toene.includes(n % 12)) { const q = abs(n - z) + (n === m ? 3 : 0); if (q < e) { e = q; b = n; } } m = b; o.push({ t: i * 4 + t, d: i % 4 === 3 && t >= 2 ? 1.8 : d, m }); if (i % 4 === 3 && t >= 2) break; } } return o;
}
function verziere(l, r) { return l.flatMap((n) => { const q = r(); if (n.d >= 2 && q < 0.25) return [{ ...n, d: n.d - 1 }, { t: n.t + n.d - 1, d: 1, m: n.m, v: 0.6 }]; if (n.d === 1 && q < 0.12) return [{ ...n, d: 0.5 }, { t: n.t + 0.5, d: 0.5, m: n.m, v: 0.6 }]; return [n]; }); }

/** Alle Noten eines Teils, ohne Klang (für Tests lesbar): [{ i, t (Schläge), d, m, v }] und Trommeln [{ z, t, v }] */
export function noten(id, teil, runde = 0) {
  const S = STUECKE[id], [name, sch, mel] = S.form[teil], r = wuerfel((teil * 977 + runde * 7717 + id.length * 131) >>> 0), [ak, me] = S[name], tk = takte(ak), N = [], T = [], da = (c) => sch.includes(c), letzte = teil === S.form.length - 1;
  const sw = (s) => s / 4 + (floor(s) % 4 === 2 && S.swing ? S.swing * 0.5 : 0) + (floor(s) % 2 === 1 && S.swing ? S.swing * 0.12 : 0), akBei = (i, t) => tk[i].filter((a) => a.t <= t + 1e-6).pop();
  for (let i = 0; i < 8; i++) {
    const next = tk[(i + 1) % 8][0];
    if (da('k')) for (const [s, d, v] of KM[S.km]) { const a = akBei(i, s / 4), l = lage(a.toene.length > 4 ? a.toene.slice(1) : a.toene, S.k === 'gitarre' ? 60 : 63); l.forEach((m, k) => N.push({ i: S.k, t: i * 4 + sw(s) + k * (S.k === 'gitarre' ? 0.022 : S.km === 'ballade' ? 0.03 : 0.004), d: d / 4, m, v: v * (0.88 + r() * 0.2) })); if (S.k === 'klavier' && S.km !== 'achtel' && s === 0) N.push({ i: 'klavier', t: i * 4, d: 3.6, m: 36 + (a.bass + 12 - 0) % 12 + 12 * (a.bass < 4 ? 1 : 0), v: 0.4 }); }
    if (da('b')) for (const [s, d, st, v] of BM[S.bm]) { const a = akBei(i, s / 4), g = 28 + ((a.bass - 28) % 12 + 12) % 12, zw = tk[i].length > 1 && s >= 8 && s < 11; let m = g + 0; if (st === 8) m = g + 12; else if (st === 5) m = zw ? g : g + 7 > 45 ? g - 5 : g + 7; else if (st === 3) m = g + (a.toene.includes((a.w + 3) % 12) ? 3 : a.toene.includes((a.w + 4) % 12) ? 4 : 5); else if (st === 'n') { const z = 28 + ((next.bass - 28) % 12 + 12) % 12; m = z === g ? g + 7 > 45 ? g - 5 : g + 7 : z + (z > g ? -1 : 1); } if (st === 5 && !a.toene.includes(m % 12)) m = g; N.push({ i: 'bass', t: i * 4 + sw(s), d: d / 4 * 0.95, m: max(m, 26), v: v * (0.92 + r() * 0.12) }); }
    if (da('p')) for (const a of tk[i]) for (const m of lage(a.toene.slice(0, 4), 60)) N.push({ i: 'flaeche', t: i * 4 + a.t, d: a.d, m, v: 0.5 });
    if (da('s')) for (const a of tk[i]) for (const m of lage(a.toene.slice(0, 3), 72)) N.push({ i: 'streicher', t: i * 4 + a.t, d: a.d * 0.97, m, v: 0.4 });
    if (da('a')) for (let s = 0; s < 16; s += S.bpm < 85 ? 2 : S.a === 'marimba' ? 1 : 2) { if (S.a === 'marimba' && s % 4 === 3 && S.bpm > 110) continue; const a = akBei(i, s / 4), l = lage(a.toene.slice(0, 4), S.a === 'celesta' ? 84 : S.a === 'vibra' ? 76 : 70), n = l.length, k = floor(s / (S.a === 'marimba' ? 1 : 2)) + i, z = k % (2 * n - 2); if (S.a !== 'marimba' && r() < 0.18) continue; N.push({ i: S.a, t: i * 4 + sw(s), d: 0.5, m: l[z < n ? z : 2 * n - 2 - z], v: (s % 4 ? 0.3 : 0.45) * (S.a === 'marimba' ? 0.8 : 1) }); }
    const nur = da('d') ? 'ksrhbteg' : da('h') ? 'hrbg' : ''; for (const z of nur) { const p = S.dr[z]; if (p) for (let s = 0; s < 16; s++) if (p[s] === 'x') { if (z === 'e' && i % 2 === 0) continue; if (letzte && i === 7 && s > 0) continue; T.push({ z, t: i * 4 + sw(s) + (r() - 0.5) * 0.012, v: (s % 4 === 0 ? 1 : 0.68) * (0.85 + r() * 0.25) }); } }
    if (da('d') && i === 7 && !letzte && S.dr.s.includes('x')) for (const s of [13, 14, 15]) if (r() < 0.6) T.push({ z: 's', t: 28 + s / 4, v: 0.35 + (s - 13) * 0.15 });   // kleiner Übergang
  }
  const lied = da('m') ? (runde ? verziere(melodie(me), r) : melodie(me)) : da('i') ? solo(tk, r) : []; for (const n of lied) N.push({ i: mel || 'rhodes', t: n.t % 1 === 0.5 ? n.t + S.swing * 0.5 : n.t, d: n.d * 0.94, m: n.m, v: (n.v || 0.75) * (0.9 + r() * 0.15), mel: true });
  if (letzte) { const a = tk[0][0]; for (const m of [36 + a.w, ...lage(a.toene, 63)]) N.push({ i: S.k === 'streicher' ? 'streicher' : S.k, t: 32, d: 3.6, m, v: 0.55 }); N.push({ i: 'bass', t: 32, d: 3, m: 28 + ((a.w - 28) % 12 + 12) % 12, v: 0.7 }); }
  return { N, T, beats: letzte ? 38 : 32, letzte };
}
function raum(L, R, n) {   // Hall in Stereo
  const eine = (x, l) => { const s = new Float32Array(n); for (const z of l) { const d = floor(z * SR), g = pow(0.001, z / 1.9), b = new Float32Array(d); let p = 0, t = 0; for (let i = 0; i < n; i++) { const o = b[p]; t += (o - t) * 0.42; b[p] = x[i] + t * g; s[i] += o * 0.25; if (++p === d) p = 0; } } for (const z of [0.0051, 0.0017]) { const d = floor(z * SR), b = new Float32Array(d); let p = 0; for (let i = 0; i < n; i++) { const o = b[p], v = s[i] + o * 0.65; b[p] = v; s[i] = o - 0.65 * v; if (++p === d) p = 0; } } return s; };
  return [eine(L, [0.0353, 0.0411, 0.0467, 0.0531]), eine(R, [0.0367, 0.0427, 0.0449, 0.0557])];
}
/** Einen Teil berechnen. sek = Länge bis zum nächsten Teil; die Aufnahme ist länger, damit Töne ausklingen können. */
export function baueTeil(id, teil, runde = 0) {
  const S = STUECKE[id], { N, T, beats, letzte } = noten(id, teil, runde), b = 60 / S.bpm, sek = beats * b, n = floor((sek + 2.6) * SR), L = new Float32Array(n), R = new Float32Array(n), HL = new Float32Array(n), HR = new Float32Array(n), r = wuerfel(teil * 31 + runde * 1009 + 5), lager = new Map();
  const lege = (x, t, v, pan, hall) => { const o = max(0, floor(t * SR)), e = min(x.length, n - o), l = v * Math.cos((pan + 1) * Math.PI / 4), q = v * sin((pan + 1) * Math.PI / 4); for (let i = 0; i < e; i++) { const w = x[i]; L[o + i] += w * l; R[o + i] += w * q; HL[o + i] += w * l * hall; HR[o + i] += w * q * hall; } };
  for (const e of N) { const d = e.d * b, st = Math.round(e.v * 8) / 8, k = `${e.i}${e.m}_${d.toFixed(2)}_${st}`; let x = lager.get(k); if (!x) lager.set(k, x = INST[e.i](hz(e.m), d, st, r)); const [v, pan, h] = PLATZ[e.i]; lege(x, e.t * b + (e.i === 'bass' ? 0 : r() * 0.008), v * (0.35 + 0.65 * e.v) * (e.mel ? 1.25 : 1), e.mel ? pan * 0.5 : pan + (e.i === 'flaeche' || e.i === 'streicher' ? ((e.m * 7) % 5 - 2) * 0.22 : 0), h); }
  const tr = {}; for (const e of T) { const l = tr[e.z] || (tr[e.z] = [0, 1, 2].map(() => TROMMEL[e.z](r))); lege(l[floor(r() * 3)], e.t * b, TV[e.z] * e.v * (id === 'blaulicht' || id === 'richtfest' ? 0.9 : 0.7), TP[e.z] || 0, e.z === 'k' ? 0.02 : 0.14); }
  const [a, c] = raum(HL, HR, n); let sp = 0; for (let i = 0; i < n; i++) { const f = min(1, (n - i) / 3000); L[i] = tanh((L[i] + a[i]) * S.laut) * f; R[i] = tanh((R[i] + c[i]) * S.laut) * f; sp = max(sp, abs(L[i]), abs(R[i])); } return { l: L, r: R, sek, spitze: sp, letzte };
}
