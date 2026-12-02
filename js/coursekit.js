// Kleine Helfer für Kurs-Inhalte (Mathe, Physik …): Zufallszahlen und Antwort-Listen ohne doppelte Einträge.
export const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const nz = (a, b) => { let x = 0; while (!x) x = rnd(a, b); return x; };
// Zahl schön auf Deutsch: Komma statt Punkt, höchstens 2 Nachkommastellen, Minus als −
export const de = (x, d = 2) => { const r = Math.round(x * 10 ** d) / 10 ** d; return (r < 0 ? '−' : '') + String(Math.abs(r)).replace('.', ','); };
// Mehrfachauswahl: richtige Antwort zuerst, dann bis zu 3 verschiedene falsche
export function opts(right, wrongs, n = 3) {
  const out = [String(right)];
  for (const w of wrongs) { const s = String(w); if (!out.includes(s) && out.length <= n) out.push(s); }
  return out;
}
// Vorzeichen-Term: 3x, −x, + 5 …
export const sgn = (n, first = false) => (n < 0 ? (first ? '−' : ' − ') : first ? '' : ' + ') + Math.abs(n);
export const coef = (n, v = 'x', first = false) => (n < 0 ? (first ? '−' : ' − ') : first ? '' : ' + ') + (Math.abs(n) === 1 ? '' : Math.abs(n)) + v;
