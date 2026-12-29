// Dev-Schule: Protokoll und Wissensprofil. Reine Rechnung ohne Oberfläche (Test: tests/dev/test_wissen.mjs).
//   Protokoll = nur Gemessenes, wird nie nachträglich geändert (meta 'devprotokoll'): { v, alt: {Lektion: Akte}, e: [Ereignis] }
//   Ereignis: [Minute, Lektion, Art, Ergebnis, Versuche, Hilfe, Sekunden, Sicherheit, Ort, Fehlerart, Aufgabe]
//     Ergebnis 1 richtig, 0 falsch, -1 übersprungen · Hilfe 0 keine, 1 Tipp, 2 Lösung gezeigt · Sicherheit 2 sicher, 1 unsicher, 0 geraten, null nicht gefragt
//     Ort: l Lektion, w Wiederholung, g gezielt, t Test, s Standortprüfung, k Boss, a Studio-Auftrag, n gleich nochmal (zählt nicht als Nachweis)
//   alt = Zusammenfassung der ältesten Ereignisse und der Zeit vor dem Protokoll. Das Profil entsteht jedes Mal neu aus alt + e.
import { lekVon, alleLektionen, plusTage, montag } from './stand.js';

export const FAEH = { wissen: 'Wissen', verstehen: 'Verstehen', anwenden: 'Anwenden', transfer: 'Transfer' };
const VON = { wahl: 'wissen', luecke: 'wissen', chips: 'wissen', ordnen: 'verstehen', ausgabe: 'verstehen', werte: 'verstehen', fehler: 'verstehen', puzzle: 'verstehen', code: 'anwenden', detektiv: 'anwenden', auftrag: 'anwenden' };
const FORM = { wahl: 'e', chips: 'e', ordnen: 'e', fehler: 'e', puzzle: 'e', luecke: 'r', ausgabe: 'r', werte: 'r', code: 'p', detektiv: 'p', auftrag: 'p' };
export const FORMEN = { e: 'erkannt', r: 'selbst erinnert', p: 'programmiert' };
export const MAX = 4000, PACK = 1000, LETZTE = 8, GENUG = 3;
const p2 = (n) => String(n).padStart(2, '0');
export const tagAus = (min) => { const d = new Date(min * 60000); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

const akte = () => ({ e: null, z: null, n: 0, s: {}, fo: {}, h: [0, 0, 0, 0], d: {}, si: [0, 0, 0, 0, 0, 0], fa: {} });
//   e erster Tag · z letzter Tag · n Antworten · s Fähigkeit → [richtig, falsch, Tag, letzte Ergebnisse] · fo Form → [richtig, falsch]
//   h [Tipps, gezeigte Lösungen, zusätzliche Versuche, übersprungen] · d Art → Sekunden · si [geraten r, f, unsicher r, f, sicher r, f] · fa Fehlerart → Anzahl
function dazu(A, ev) {
  const [min, lek, art, erg, vers, hilfe, sek, sicher, ort, fa] = ev; if (ort === 'n' || !VON[art]) return;
  const a = A[lek] || (A[lek] = akte()), tag = tagAus(min); a.e ||= tag; a.z = tag;
  if (hilfe === 1) a.h[0]++; if (hilfe === 2) a.h[1]++; if (vers > 1) a.h[2] += vers - 1;
  if (erg < 0) { a.h[3]++; return; }
  a.n++; const s = a.s[VON[art]] || (a.s[VON[art]] = [0, 0, '', '']); s[erg ? 0 : 1]++; s[2] = tag; s[3] = (s[3] + erg).slice(-LETZTE);
  const f = a.fo[FORM[art]] || (a.fo[FORM[art]] = [0, 0]); f[erg ? 0 : 1]++;
  if (sek > 0) (a.d[art] = [...(a.d[art] || []), sek].slice(-20));
  if (sicher !== null && sicher !== undefined) a.si[sicher * 2 + (erg ? 0 : 1)]++;
  if (!erg && fa) a.fa[fa] = (a.fa[fa] || 0) + 1;
}
export const neuesProtokoll = () => ({ v: 1, alt: {}, e: [] });
export function eintrag(P, { zeit = Date.now(), lek, art, erg, versuche = 1, hilfe = 0, sek = 0, sicher = null, ort = 'l', fehler = null, id = '' }) {
  P.e.push([Math.floor(zeit / 60000), lek, art, erg, versuche, hilfe, Math.min(900, Math.round(sek)), sicher, ort, fehler, id]);
  if (P.e.length > MAX) for (const ev of P.e.splice(0, PACK)) dazu(P.alt, ev);
}
// Was vor dem Protokoll gemessen wurde (st.q: je Aufgabe richtig, falsch, letzter Tag, letztes Ergebnis). Zeit, Hilfen und Sicherheit gab es da noch nicht.
export function ausAltem(st, kurs) {
  const P = neuesProtokoll(), q = new Map(alleLektionen(kurs).flatMap((l) => l.q.map((x) => [x.id, x])));
  for (const [id, [r, f, tag, gut]] of Object.entries(st.q).sort((a, b) => a[1][2].localeCompare(b[1][2]))) {
    const x = q.get(id), lek = lekVon(id); if (!x || !(r + f)) continue;
    const a = P.alt[lek] || (P.alt[lek] = akte()); a.e ||= st.lek[lek] || tag; a.z = tag; a.n += r + f;
    const s = a.s[VON[x.a]] || (a.s[VON[x.a]] = [0, 0, '', '']); s[0] += r; s[1] += f; s[2] = tag; s[3] = (s[3] + (gut ? 1 : 0)).slice(-LETZTE);
    const art = x.a === 'luecke' ? 'chips' : x.a, fo = a.fo[FORM[art]] || (a.fo[FORM[art]] = [0, 0]); fo[0] += r; fo[1] += f;   // Lücken gab es mit und ohne Vorgaben: vorsichtig als „erkannt“ gezählt
  }
  return P;
}
export function profil(P) { const A = structuredClone(P.alt); for (const ev of P.e) dazu(A, ev); return A; }
// Mehrere Lektionen zu einer Akte (Thema oder Bereich)
export function zusammen(A, leks) {
  const o = akte();
  for (const l of new Set(leks)) {
    const a = A[l]; if (!a) continue; o.n += a.n; if (a.e && (!o.e || a.e < o.e)) o.e = a.e; if (a.z && (!o.z || a.z > o.z)) o.z = a.z;
    for (const [k, s] of Object.entries(a.s)) { const x = o.s[k] || (o.s[k] = [0, 0, '', '']); x[0] += s[0]; x[1] += s[1]; if (s[2] > x[2]) x[2] = s[2]; x[3] += s[3]; }
    for (const [k, s] of Object.entries(a.fo)) { const x = o.fo[k] || (o.fo[k] = [0, 0]); x[0] += s[0]; x[1] += s[1]; }
    a.h.forEach((x, i) => { o.h[i] += x; }); a.si.forEach((x, i) => { o.si[i] += x; });
    for (const [k, d] of Object.entries(a.d)) o.d[k] = [...(o.d[k] || []), ...d]; for (const [k, n] of Object.entries(a.fa)) o.fa[k] = (o.fa[k] || 0) + n;
  }
  return o;
}
export const mitte = (l) => { if (!l?.length) return null; const s = l.slice().sort((a, b) => a - b); return s[s.length >> 1]; };

// ---------- Einschätzung (geschätzt, nicht gemessen) ----------
// Aus den letzten Ergebnissen: ab 80 % sicher (3), ab 50 % teilweise (2), sonst unsicher (1). Unter 3 Antworten: noch keine (null)
export const WORT = { 3: 'sicher', 2: 'teilweise', 1: 'unsicher' };
export function schaetze(s) { if (!s || s[0] + s[1] < GENUG) return null; const l = s[3], q = l.length >= GENUG ? [...l].filter((x) => x === '1').length / l.length : s[0] / (s[0] + s[1]); return q >= 0.8 ? 3 : q >= 0.5 ? 2 : 1; }
export function niveau(akten) {   // Bereich: Mittel über alle Fähigkeiten der gelernten Themen
  const w = akten.flatMap((a) => ['wissen', 'verstehen', 'anwenden'].map((k) => schaetze(a.s[k]))).filter(Boolean); if (w.length < GENUG) return null;
  const m = w.reduce((a, b) => a + b, 0) / w.length; return m >= 2.7 ? 'sicher' : m >= 2.2 ? 'fortgeschritten' : m >= 1.6 ? 'teilweise verstanden' : 'unsicher';
}
// Themen mit den größten Lücken: gelernt, aber eine Fähigkeit wackelt. Anwenden wiegt am schwersten
export function luecken(A, themen, n = 5) {
  const G = { wissen: 1, verstehen: 1.2, anwenden: 1.5 };
  return themen.map(([t, leks]) => { const a = zusammen(A, leks); let p = 0, wo = null; for (const k of Object.keys(G)) { const x = schaetze(a.s[k]); if (x && x < 3) { const y = (3 - x) * G[k]; if (y > p) { p = y; wo = k; } } } return { t, leks, p, wo }; }).filter((x) => x.p).sort((a, b) => b.p - a.p).slice(0, n);
}
// Selbsteinschätzung: { sicher: [r, f], unsicher, geraten, urteil }
export function selbst(si) {
  const [gr, gf, ur, uf, sr, sf] = si, S = sr + sf, U = ur + uf + gr + gf, o = { sicher: [sr, sf], unsicher: [ur, uf], geraten: [gr, gf], n: S + U, urteil: null };
  if (S >= 5 && sf / S > 0.25) o.urteil = 'ueber'; else if (U >= 5 && (ur + gr) / U > 0.7) o.urteil = 'unter'; else if (S + U >= 10) o.urteil = 'passt';
  return o;
}
export function verlauf(st, heute, wochen = 8) { const out = []; for (let i = wochen - 1; i >= 0; i--) { const m = plusTage(montag(heute), -7 * i); let r = 0, f = 0; for (let d = 0; d < 7; d++) { const t = st.tage[plusTage(m, d)]; if (t) { r += t.r; f += t.f; } } out.push({ m, r, f }); } return out; }

// ---------- Standortprüfung: eigene Aufgaben (pruefung.json), die nie zum Üben kommen ----------
export const PR_TAGE = 28, PR_ZAHL = 12, PR_MIN = 6;
const kann = (st, pr) => pr.filter((e) => st.lek[e.lek]);
export function pruefungDran(st, pr, heute) { if (kann(st, pr).length < PR_MIN) return false; const z = st.sp?.at(-1); return !z || plusTage(z.t, PR_TAGE) <= heute; }
export const pruefungMoeglich = (st, pr) => kann(st, pr).length >= PR_MIN;
// Beim nächsten Mal kommen dieselben Aufgabenarten in einer anderen Fassung, dazu bis zu 4 aus neuem Stoff. So bleiben die Ergebnisse vergleichbar.
export function pruefungAufgaben(st, pr) {
  const da = kann(st, pr), nr = st.sp?.length || 0, v = (st.spv ?? nr) % 3,   // spv zählt auch abgebrochene Prüfungen, damit nie zweimal dieselbe Fassung kommt
     alt = st.sp?.at(-1)?.e.map((x) => x[0]) || [], gleich = da.filter((e) => alt.includes(e.id)), rest = da.filter((e) => !alt.includes(e.id));
  const nimm = (l, n) => { const out = []; if (n <= 0) return out; const je = ['ausgabe', 'code'].map((a) => l.filter((e) => e.a === a)); je.forEach((x, i) => { const m = Math.min(x.length, i ? Math.floor(n / 2) : Math.ceil(n / 2)); for (let k = 0; k < m; k++) out.push(x[Math.floor(((k + 0.5) * x.length) / m)]); }); return [...new Set(out)]; };
  let w; if (!nr) w = nimm(da, PR_ZAHL); else { const neu = rest.slice(-4); w = [...gleich.slice(-(PR_ZAHL - neu.length)), ...neu]; }
  return w.sort((a, b) => a.kap - b.kap || (a.a === 'code') - (b.a === 'code')).map((e) => ({ q: e.v[v], id: e.lek, fam: e.id }));
}
export function pruefungVergleich(st) { const s = st.sp || []; if (s.length < 2) return null; const a = new Map(s.at(-2).e.map((x) => [x[0], x[1]])), g = s.at(-1).e.filter((x) => a.has(x[0])); return g.length ? { n: g.length, vorher: g.filter((x) => a.get(x[0])).length, jetzt: g.filter((x) => x[1]).length } : null; }
