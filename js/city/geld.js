// Voxel City – Geld: immer ganze Cent, nie Kommazahlen (IMoney). Überlauf bricht ab statt falsch zu rechnen.
const pr = (c) => { if (!Number.isSafeInteger(c)) throw new RangeError('Geldbetrag zu groß'); return c === 0 ? 0 : c; };
export const Geld = {
  dollar: (d) => pr(halb(d * 100)), plus: (a, b) => pr(pr(a) + pr(b)), minus: (a, b) => pr(pr(a) - pr(b)),
  mal: (a, f) => pr(halb(pr(a) * f)), klemm: (a, lo, hi) => Math.max(lo, Math.min(hi, a)),
  text: (c, kurz = false) => { const n = c < 0, a = Math.abs(c); if (kurz && a >= 1e8) return (n ? '−' : '') + (a / 1e8).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Mio. $'; const d = Math.floor(a / 100), r = a % 100; return (n ? '−' : '') + String(d).replace(/\B(?=(\d{3})+$)/g, '.') + (kurz ? '' : ',' + String(r).padStart(2, '0')) + ' $'; },
};
export function halb(x) { const f = Math.floor(x), r = x - f; return Math.abs(r - 0.5) < 1e-9 ? (f % 2 ? f + 1 : f) : Math.round(x); }   // kaufmännisch „halb zu gerade“
// Alte Spielstände (3.0) hatten Kommabeträge in Dollar
export const ausFloat = (d) => (Number.isFinite(d) ? Geld.dollar(d) : 0);
