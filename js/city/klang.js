// Voxel City – Klang-Werkstatt: berechnet jedes Geräusch einmal als fertige Aufnahme (Float32Array). Keine Klangdateien, keine fremden Rechte.
// Eine Klangfamilie wie in Erzbomber: kurze Töne aus Sinus und Dreieck, ein dumpfer Schlag, ein weiches Rauschen, für alle derselbe Raum.
// Alle Töne liegen auf D E F# A H (D-Dur-Pentatonik), derselben Tonart wie die Musik. Neue Geräusche nur aus ton_, bumm und staub bauen.
// Kein Zugriff auf Browser-Ton: läuft im Hintergrund-Faden (klang-worker.js) und in Node (Tests). Abspielen: ton.js. Wann was klingt: regie.js.
export const SR = 32000;
const PI2 = Math.PI * 2, { sin, exp, max, min, abs, floor, tanh, pow } = Math;
export const wuerfel = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- Bausteine ----------
export const leer = (sek) => new Float32Array(Math.ceil(sek * SR));
export function dazu(z, q, t = 0, v = 1) { const o = floor(t * SR), n = min(q.length, z.length - o); for (let i = max(0, -o); i < n; i++) z[i + o] += q[i] * v; return z; }
export function rausch(sek, r, art = 'w') {   // w weiß, p rosa, b braun
  const x = leer(sek); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { const w = r() * 2 - 1; if (art === 'w') x[i] = w; else if (art === 'b') { a = a * 0.996 + w * 0.09; x[i] = a; } else { a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527; x[i] = (a + b + c + w * 0.1848) * 0.25; } } return x;
}
const wert = (f, t) => (typeof f === 'function' ? f(t) : f);
export function filter(x, art, f, q = 0.7) {   // Zustandsfilter: lp, hp, bp. f fest oder f(t); darf sich schnell ändern.
  const y = new Float32Array(x.length), fest = typeof f !== 'function', k = 1 / q; let s1 = 0, s2 = 0, g = 0, h = 0;
  for (let i = 0; i < x.length; i++) { if (i === 0 || (!fest && (i & 15) === 0)) { g = Math.tan(Math.PI * min(0.47, max(10, wert(f, i / SR)) / SR)); h = 1 / (1 + g * (g + k)); } const v3 = x[i] - s2, v1 = h * (s1 + g * v3), v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; y[i] = art === 'lp' ? v2 : art === 'bp' ? v1 * k : x[i] - k * v1 - v2; } return y;
}
export function huelle(x, an, ab, form = 1) { const n = x.length, a = max(1, an * SR), T = ab * SR; for (let i = 0; i < n; i++) x[i] *= (i < a ? i / a : pow(exp(-(i - a) / T), form)) * min(1, (n - i) / 160); return x; }   // Anstieg, dann Ausklingen
export function formen(x, f) { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; }
export function schwing(sek, f, welle = 's', ph = 0) {   // s Sinus, z Säge, q Rechteck, d Dreieck; Säge und Rechteck geglättet (PolyBLEP)
  const x = leer(sek); let p = ph; for (let i = 0; i < x.length; i++) { const d = wert(f, i / SR) / SR; p += d; p -= floor(p); if (welle === 's') x[i] = sin(PI2 * p); else if (welle === 'd') x[i] = 1 - 4 * abs(p - 0.5); else { const bl = (t) => (t < d ? (t /= d, t + t - t * t - 1) : t > 1 - d ? (t = (t - 1) / d, t * t + t + t + 1) : 0); x[i] = welle === 'z' ? 2 * p - 1 - bl(p) : (p < 0.5 ? 1 : -1) + bl(p) - bl((p + 0.5) % 1); } } return x;
}
export function glocken(sek, l) {   // schwingende Körper: [Hz, Stärke, Ausklingzeit]
  const x = leer(sek); for (const [f, a, d, ph = 0] of l) { if (f > SR * 0.46) continue; const w = PI2 * f / SR, r = exp(-1 / (d * SR)), c = 2 * r * Math.cos(w); let y1 = a * sin(ph - w) / r, y2 = a * sin(ph - 2 * w) / (r * r); for (let i = 0; i < x.length; i++) { const y = c * y1 - r * r * y2; x[i] += y; y2 = y1; y1 = y; } } const n = min(200, x.length); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; for (let i = 0; i < 20; i++) x[i] *= i / 20; return x;
}
export function hall(x, sek = 0.8, anteil = 0.25, hell = 3500) {   // kurzer Raum, einkanalig
  const n = floor(sek * SR), y = new Float32Array(x.length + n); y.set(x); const s = new Float32Array(y.length);
  for (const z of [0.0297, 0.0371, 0.0411, 0.0437]) { const d = floor(z * SR), g = pow(0.001, z / sek), b = new Float32Array(d); let p = 0, l = 0; const k = 1 - exp(-PI2 * hell / SR); for (let i = 0; i < y.length; i++) { const o = b[p]; l += (o - l) * k; b[p] = y[i] + l * g; s[i] += o * 0.25; if (++p === d) p = 0; } }
  for (const z of [0.005, 0.0017]) { const d = floor(z * SR), b = new Float32Array(d); let p = 0; for (let i = 0; i < s.length; i++) { const o = b[p], v = s[i] + o * 0.7; b[p] = v; s[i] = o - 0.7 * v; if (++p === d) p = 0; } }
  for (let i = 0; i < y.length; i++) y[i] += s[i] * anteil * 2; const e = min(1600, y.length); for (let i = 0; i < e; i++) y[y.length - 1 - i] *= i / e; return y;
}
export function schleife(x, ueber = 0.5) { const n = floor(ueber * SR), m = x.length - n, y = x.slice(0, m); for (let i = 0; i < n; i++) { const t = i / n; y[i] = x[i] * Math.sqrt(t) + x[m + i] * Math.sqrt(1 - t); } return y; }   // Ende weich in den Anfang legen: nahtlos
export function lautheit(x) {   // lautestes Stück von 60 ms, tiefe Töne zählen weniger (so hört es auch ein Handy-Lautsprecher)
  const y = filter(x, 'hp', 220, 0.7), w = floor(0.06 * SR); let s = 0, m = 0; for (let i = 0; i < y.length; i++) { s += y[i] * y[i]; if (i >= w) s -= y[i - w] * y[i - w]; if (s > m) m = s; } return Math.sqrt(m / min(w, y.length));
}
function pegel(x, ziel) { const l = lautheit(x) || 1e-6; let p = 0; for (const v of x) p = max(p, abs(v)); const g = min(ziel / l, 0.95 / (p || 1)); for (let i = 0; i < x.length; i++) x[i] *= g; return x; }

// ---------- Die drei Grundklänge ----------
const zw = (r, a, b) => a + (b - a) * r();
const note = (m) => 440 * pow(2, (m - 69) / 12);
const D3 = 50, A3 = 57, D4 = 62, E4 = 64, FIS4 = 66, A4 = 69, H4 = 71, D5 = 74, E5 = 76, FIS5 = 78, A5 = 81, H5 = 83, D6 = 86, E6 = 88, FIS6 = 90, A6 = 93, HOCH = [D6, E6, FIS6, A6, 95, 98];
/** Ton wie sTone in Erzbomber: schneller Anstieg, gleichmäßiges Ausklingen. m = Note, nach = Zielnote */
const ton_ = (m, d, w = 'd', v = 1, nach = m) => formen(schwing(d + 0.02, (t) => note(m + (nach - m) * min(1, t / d)), w), (t) => v * min(1, t / 0.006) * exp(-6.5 * t / d) * min(1, max(0, d + 0.02 - t) / 0.02));
/** Dumpfer Schlag wie sBoom in Erzbomber: fallender Sinus und dunkler werdendes Rauschen. g = Größe 0 bis 1 */
function bumm(r, g) { const d = 0.12 + g * 1.1, x = formen(schwing(d, (t) => 32 + (80 + 60 * (1 - g)) * exp(-t / (0.03 + 0.12 * g))), (t) => min(1, t / 0.004) * exp(-5.5 * t / d)); return dazu(x, staub(r, d, 1500, 90 + 250 * (1 - g)), 0, 0.8); }
/** Weiches Rauschen, das von f0 nach f1 dunkler (oder heller) wird */
const staub = (r, d, f0, f1 = f0) => formen(filter(rausch(d, r), 'lp', (t) => f0 * pow(f1 / f0, t / d), 0.6), (t) => min(1, t / 0.005) * exp(-5 * t / d) * min(1, (d - t) / 0.01));
const holz = (r, m, v = 1) => dazu(ton_(m, 0.09, 's', v), staub(r, 0.03, 2600, 700), 0, 0.5 * v);   // Klopfen mit Tonhöhe
const folge = (l, sek, d = 0.3, w = 'd') => { const x = leer(sek); for (const [m, t, v = 1, e = d] of l) { dazu(x, ton_(m, e, w, v), t); dazu(x, ton_(m + 12, e * 0.7, 's', v * 0.3), t); } return x; };
const boe = (r, sek) => { const p = [1, 2, 3, 5].map((k) => [k, r() * PI2, 1 / k]); return (t) => { let v = 0; for (const [k, h, a] of p) v += a * sin(PI2 * k * t / sek + h); return 0.5 + 0.24 * v; }; };   // langsames Auf und Ab, passt genau in die Schleife
function motor(r, m, n) {   // rundes Brummen: ganze Zahl von Schwingungen, dadurch nahtlos
  const f = note(m), x = leer(n / f); for (let i = 0; i < x.length; i++) { const t = i / x.length * n, p = PI2 * t; x[i] = (sin(p) * 0.7 + sin(2 * p) * 0.6 + sin(3 * p) * 0.35 + sin(4 * p) * 0.25 + sin(6 * p) * 0.1) * (0.8 + 0.2 * sin(p / 2)); } return x;
}

// ---------- Die Geräusche ----------
// Name: [Gruppe, Fassungen, Zielpegel, Bau(r, Nr. der Fassung)]. Schleifen heißen am Ende S und laufen nahtlos.
// Lautstärke-Ordnung: eigene Aktion 0,1 bis 0,2 · Geschehen in der Stadt 0,06 bis 0,1 · Grundrauschen darunter
const K = {
  // Antworten auf das, was der Spieler tut
  klick: ['Ui', 2, 0.08, (r, i) => ton_(i ? A5 : D6, 0.05, 's')],
  waehlen: ['Ui', 1, 0.09, () => folge([[A5, 0], [D6, 0.04, 0.6]], 0.3, 0.12, 's')],
  zu: ['Ui', 1, 0.08, () => folge([[D6, 0], [A5, 0.05, 0.7]], 0.3, 0.12, 's')],
  ja: ['Ui', 1, 0.13, () => folge([[D5, 0], [A5, 0.08]], 0.4, 0.2)],
  nein: ['Ui', 1, 0.12, () => filter(folge([[D4, 0], [A3, 0.1]], 0.35, 0.18, 'q'), 'lp', 1100)],
  kauf: ['Ui', 2, 0.15, (r) => { const x = folge([[D5, 0], [A5, 0.08], [D6, 0.16, 0.7]], 0.6, 0.2); for (let k = 0; k < 4; k++) dazu(x, ton_(HOCH[floor(r() * 6)], 0.09, 's', 0.3), 0.2 + k * 0.05); return x; }],
  einnahme: ['Ui', 3, 0.1, (r) => { const x = leer(0.6); for (let k = 0; k < 6; k++) dazu(x, ton_(HOCH[floor(r() * 6)], 0.11, 'd', 1 - k * 0.1), k * 0.055); return x; }],
  platzieren: ['Ui', 2, 0.17, (r, i) => dazu(dazu(bumm(r, 0.12), holz(r, D4 + i * 7), 0, 0.7), staub(r, 0.2, 1200, 300), 0.02, 0.3)],
  hinweis: ['Ui', 1, 0.1, () => folge([[A5, 0], [H5, 0.1]], 0.5, 0.28, 's')],
  warnung: ['Ui', 1, 0.12, () => folge([[FIS5, 0], [D5, 0.14], [FIS5, 0.28, 0.8]], 0.7, 0.24)],
  monat: ['Ui', 1, 0.1, () => folge([[D5, 0], [FIS5, 0.08], [A5, 0.16], [D6, 0.24]], 0.8, 0.3, 's')],
  verlust: ['Ui', 1, 0.13, () => folge([[A5, 0], [FIS5, 0.16], [E5, 0.32], [H4, 0.48, 1, 0.6]], 1.2, 0.3)],
  einzug: ['Ui', 1, 0.11, () => folge([[D5, 0], [FIS5, 0.09], [A5, 0.18]], 0.6, 0.25)],
  // Anfang der Titelmelodie: klein beim fertigen Haus, länger beim Ziel, groß beim Aufstieg
  fertig: ['Ui', 1, 0.15, () => folge([[FIS5, 0], [A5, 0.16], [D6, 0.32, 1, 0.7]], 1.2, 0.35)],
  ziel: ['Ui', 1, 0.17, () => folge([[FIS5, 0], [A5, 0.16], [FIS5, 0.33, 0.8], [E5, 0.49, 0.8], [D5, 0.65, 0.6, 1.1], [A5, 0.65, 0.8, 1.1], [D6, 0.65, 1, 1.1]], 1.9, 0.35)],
  rang: ['Ui', 1, 0.19, (r) => { const x = leer(3); for (const [m, t, d] of [[FIS5, 0, 0.35], [A5, 0.33, 0.6], [FIS5, 0.98, 0.3], [E5, 1.14, 0.4], [D6, 1.47, 1.4]]) { dazu(x, ton_(m, d), t); dazu(x, ton_(m - 12, d, 's', 0.5), t); } for (const m of [D4, FIS4, A4, D5]) dazu(x, ton_(m, 1.4, 's', 0.5), 1.47); dazu(x, bumm(r, 0.3), 0, 0.6); dazu(x, bumm(r, 0.5), 1.47, 0.9); for (let k = 0; k < 10; k++) dazu(x, ton_(HOCH[k % 6], 0.15, 's', 0.25), 1.55 + k * 0.08); return x; }],
  hallo: ['Ui', 6, 0.1, (r, i) => { const x = leer(0.5), g = i % 2 ? 0 : 12; let k = floor(r() * 3); for (let n = 0; n < 3 + (i % 3 === 0 ? 1 : 0); n++) { const m = [A3, D4, E4, FIS4, A4][k] + g; dazu(x, ton_(m, 0.1, 'd', 1, m + (n % 2 ? -1 : 1.5)), n * 0.085); k = min(4, max(0, k + (r() < 0.5 ? 1 : -1))); } return filter(x, 'lp', 2600); }],
  // Baustelle: je Phase ein Klang, gestimmt, spielt im Takt der Musik
  hammer: ['Bau', 3, 0.1, (r, i) => { const x = leer(0.6); for (const [t, v] of [[0, 1], [0.163, 0.7], ...(i ? [[0.326, 0.85]] : [])]) dazu(x, holz(r, [A4, D5, H4][i], v), t); return x; }],
  bagger: ['Bau', 2, 0.09, (r) => { const x = formen(filter(rausch(0.9, r, 'p'), 'lp', (t) => 500 + 900 * sin(PI2 * t / 1.8)), (t) => sin(Math.PI * min(1, t / 0.9))); dazu(x, bumm(r, 0.2), 0.65, 0.35); return x; }],
  mischer: ['Bau', 2, 0.07, (r) => { const x = leer(1); for (let k = 0; k < 6; k++) dazu(x, staub(r, 0.16, 1100, 350), k * 0.163, k % 2 ? 0.6 : 1); return x; }],
  stahl: ['Bau', 3, 0.075, (r, i) => { const m = [D5, A5, FIS5][i], x = ton_(m, 0.7, 's'); dazu(x, ton_(m + 12, 0.4, 's', 0.35)); return dazu(x, holz(r, m - 12), 0, 0.5); }],
  ziegel: ['Bau', 3, 0.09, (r, i) => { const x = leer(0.35); for (const t of [0, 0.163]) dazu(x, holz(r, [D5, E5, A5][i], t ? 0.7 : 1), t); return x; }],
  saege: ['Bau', 2, 0.065, (r) => { const x = leer(0.9); for (let k = 0; k < 4; k++) dazu(x, formen(filter(rausch(0.15, r), 'bp', k % 2 ? 1500 : 2100, 0.8), (t) => sin(Math.PI * min(1, t / 0.15))), k * 0.163, k % 2 ? 0.6 : 1); return x; }],
  abriss: ['Bau', 2, 0.2, (r) => { const x = leer(2); dazu(x, bumm(r, 0.8)); for (let k = 0; k < 9; k++) dazu(x, bumm(r, 0.08 + r() * 0.15), 0.12 + pow(r(), 1.4) * 1.1, 0.4 * (1 - k / 12)); return x; }],
  // Leute und Häuser
  schritt: ['Leute', 5, 0.03, (r) => dazu(staub(r, 0.05, zw(r, 700, 1000), 300), ton_(D3, 0.05, 's', 0.4))],
  tuer: ['Leute', 1, 0.1, (r) => { const x = leer(0.5); dazu(x, holz(r, A4), 0, 0.5); return dazu(x, bumm(r, 0.1), 0.18); }],
  aufzug: ['Leute', 1, 0.09, () => folge([[A5, 0], [FIS5, 0.22, 0.8]], 1, 0.6, 's')],
  kasse: ['Leute', 3, 0.055, (r) => { const m = HOCH[floor(r() * 4)]; return folge([[m, 0], [m + (m === FIS6 ? 3 : 5), 0.06, 0.8]], 0.3, 0.14, 's'); }],
  // Straße
  autoS: ['Straße', 1, 0.07, (r) => motor(r, 33, 60)],
  lkwS: ['Straße', 1, 0.08, (r) => motor(r, 26, 40)],
  reifenS: ['Straße', 1, 0.05, (r) => schleife(filter(rausch(3.4, r, 'p'), 'lp', 900, 0.6), 0.4)],
  hupe: ['Straße', 2, 0.055, (r, i) => { const x = leer(0.4); for (const t of [0, 0.163]) for (const m of i ? [A4, D5] : [FIS4, A4]) dazu(x, ton_(m, 0.16), t); return filter(x, 'lp', 1900); }],
  // Rettung: das Martinshorn wechselt zwischen A und D, passt also von selbst in die Tonart
  sireneS: ['Rettung', 1, 0.1, () => { const h = 0.5, x = leer(h * 2); for (let i = 0; i < x.length; i++) { const t = i / SR, k = floor(t / h), u = t - k * h, p = 2 * u * note(k ? D5 : A4); x[i] = (1 - 4 * abs(p / 2 % 1 - 0.5)) * min(1, u * 60, (h - u) * 60); } return filter(x, 'lp', 2400); }],
  brandS: ['Rettung', 1, 0.1, (r) => { const d = 5, b = boe(r, 4.5), x = formen(filter(rausch(d, r, 'p'), 'lp', 650), (t) => 0.5 + b(t)); for (let k = 0; k < 60; k++) dazu(x, staub(r, 0.03, zw(r, 1500, 3000), 600), r() * (d - 0.1), pow(r(), 2) * 1.2); return schleife(x, 0.5); }],
  wasserS: ['Rettung', 1, 0.07, (r) => schleife(filter(rausch(3.5, r, 'p'), 'bp', 1500, 0.5), 0.5)],
  alarm: ['Rettung', 1, 0.13, () => { const x = leer(1.1); for (let k = 0; k < 6; k++) dazu(x, ton_(k % 2 ? D5 : FIS5, 0.17), k * 0.163); return x; }],
  gerettet: ['Rettung', 1, 0.14, () => folge([[D5, 0], [FIS5, 0.1], [A5, 0.2], [D6, 0.3, 1, 0.6]], 1.1, 0.3)],
  // Wetter und Natur: leise Flächen unter der Musik
  regenS: ['Umgebung', 1, 0.07, (r) => { const d = 6, x = filter(filter(rausch(d, r, 'p'), 'hp', 500, 0.6), 'lp', 4200, 0.6); for (let k = 0; k < 90; k++) dazu(x, ton_(HOCH[floor(r() * 4)] - 12, 0.04, 's', 0.05 + r() * 0.1), r() * (d - 0.1)); return schleife(x, 0.6); }],
  windS: ['Umgebung', 1, 0.07, (r) => { const d = 9, b = boe(r, 8.2); return schleife(formen(filter(rausch(d, r, 'p'), 'lp', (t) => 260 + 420 * b(t), 0.9), (t) => 0.4 + 0.7 * b(t)), 0.8); }],
  stadtS: ['Umgebung', 1, 0.045, (r) => { const d = 9, b = boe(r, 8.2); return schleife(formen(filter(rausch(d, r, 'p'), 'lp', 480, 0.6), (t) => 0.7 + 0.4 * b(t)), 0.8); }],
  grillenS: ['Umgebung', 1, 0.02, () => { const p = 60 / 92, x = leer(p * 8); for (let k = 0; k < 8; k++) if (k % 4 !== 3) for (let n = 0; n < 3; n++) dazu(x, ton_(k % 2 ? 105 : 102, 0.03, 's'), k * p + n * 0.045 + 0.02); return x; }],
  donner: ['Umgebung', 3, 0.16, (r) => { const d = 4.5, x = leer(d), h = Array.from({ length: 4 }, () => [zw(r, 0.2, 2.2), zw(r, 0.3, 0.7), zw(r, 0.3, 0.7)]); dazu(x, bumm(r, 1), 0, 0.7); return dazu(x, formen(filter(rausch(d, r, 'b'), 'lp', (t) => 500 * exp(-t / 1.2) + 90, 0.6), (t) => { let v = min(1, t / 0.02) * exp(-t / 1.2); for (const [m, w, a] of h) v += a * exp(-pow((t - m) / w, 2) * 3); return v * min(1, (d - t) / 1.5); }), 0, 1.6); }],
  vogel: ['Umgebung', 6, 0.032, (r) => { const x = leer(0.8); let k = floor(r() * 6); for (let n = 0; n < 2 + floor(r() * 3); n++) { const m = HOCH[k]; dazu(x, ton_(m, 0.09, 's', zw(r, 0.6, 1), m + (r() < 0.5 ? 2 : -2)), n * 0.163); k = (k + 1 + floor(r() * 2)) % 6; } return x; }],
  feuerwerk: ['Umgebung', 3, 0.15, (r, i) => { const x = leer(2.2); dazu(x, ton_(D5, 0.55, 's', 0.25, D6)); dazu(x, bumm(r, 0.6), 0.6); for (let k = 0; k < 14; k++) dazu(x, ton_(HOCH[floor(r() * 6)], 0.2, 's', 0.3 * (1 - k / 18)), 0.72 + k * 0.07 + r() * 0.03); return x; }],
};
export const KATALOG = Object.fromEntries(Object.entries(K).map(([id, [gruppe, n]]) => [id, { gruppe, n, schleife: id.endsWith('S') }]));
// Dumpfe, lange Klänge brauchen nur die halbe Abtastrate: halber Speicher auf dem Handy, kein hörbarer Unterschied
const HALB = new Set(['donner', 'windS', 'stadtS', 'autoS', 'lkwS', 'reifenS', 'sireneS', 'brandS', 'wasserS', 'abriss', 'bagger']);
export const rate = (id) => (HALB.has(id) ? SR / 2 : SR);
const rund = (x, id, f) => { if (!id.endsWith('S')) return f(x); const d = new Float32Array(x.length * 2); d.set(x); d.set(x, x.length); return f(d).slice(x.length); };   // Schleifen im Kreis filtern, sonst knackt die Naht
const RAUM = { Ui: [0.45, 0.1], Bau: [0.6, 0.16], Leute: [0.6, 0.16], Straße: [0.6, 0.16], Rettung: [0.6, 0.16], Umgebung: [1, 0.22] };   // ein Raum für alle: Länge und Anteil
export function baue(id, nr = 0) {
  const [gruppe, , ziel, f] = K[id]; let h = 7; for (const c of id) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; let q = f(wuerfel((h ^ (nr * 7919)) >>> 0), nr); if (!id.endsWith('S')) q = hall(q, ...RAUM[gruppe], 2600);
  const x = pegel(rund(q, id, (y) => filter(filter(y, 'hp', 35, 0.7), 'lp', 6000, 0.6)), ziel); if (!HALB.has(id)) return x;   // eine gemeinsame, weiche Höhengrenze
  const g = x.length & 1 ? x.subarray(0, x.length - 1) : x, t = rund(g, id, (y) => filter(filter(y, 'lp', 6600, 0.54), 'lp', 6600, 1.3)), y = new Float32Array(g.length >> 1); let p = 0.95; for (let i = 0; i < y.length; i++) { y[i] = t[i * 2]; p = max(p, abs(y[i])); } for (let i = 0; i < y.length; i++) y[i] *= 0.95 / p; return y;
}
