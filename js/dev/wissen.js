// Dev-Schule: Protokoll und Wissensprofil. Reine Rechnung ohne Oberfläche (Test: tests/dev/test_wissen.mjs).
//   Protokoll = nur Gemessenes, wird nie nachträglich geändert (meta 'devprotokoll'): { v, alt: {Lektion: Akte}, e: [Ereignis] }
//   Ereignis: [Minute, Lektion, Art, Ergebnis, Versuche, Hilfe, Sekunden, Sicherheit, Ort, Fehlerart, Aufgabe]
//     Ergebnis 1 richtig, 0 falsch, -1 übersprungen · Hilfe 0 keine, 1 Tipp, 2 Lösung gezeigt · Sicherheit 2 sicher, 1 unsicher, 0 geraten, null nicht gefragt
//     Ort: l Lektion, w Wiederholung, g gezielt, t Test, s Standortprüfung, k Boss, a Studio-Auftrag, n gleich nochmal (zählt nicht als Nachweis)
//   alt = Zusammenfassung der ältesten Ereignisse und der Zeit vor dem Protokoll. Das Profil entsteht jedes Mal neu aus alt + e.
import { lekVon, alleLektionen, plusTage, montag } from './stand.js';

export const FAEH = { wissen: 'Wissen', verstehen: 'Verstehen', anwenden: 'Anwenden', transfer: 'Transfer' };
const VON = { wahl: 'wissen', luecke: 'wissen', chips: 'wissen', ordnen: 'verstehen', ausgabe: 'verstehen', werte: 'verstehen', fehler: 'verstehen', puzzle: 'verstehen', wenn: 'verstehen', bild: 'verstehen', mein: 'verstehen', zuordnen: 'verstehen', code: 'anwenden', detektiv: 'anwenden', auftrag: 'anwenden', kopf: 'anwenden', kombi: 'transfer', blind: 'transfer', rueck: 'transfer', begruenden: 'transfer' };
const FORM = { wahl: 'e', chips: 'e', ordnen: 'e', fehler: 'e', puzzle: 'e', zuordnen: 'e', begruenden: 'e', wenn: 'r', bild: 'r', mein: 'r', luecke: 'r', ausgabe: 'r', werte: 'r', code: 'p', detektiv: 'p', auftrag: 'p', kopf: 'p', kombi: 'p', blind: 'p', rueck: 'p' };
export const FORMEN = { e: 'erkannt', r: 'selbst erinnert', p: 'programmiert' };
export const MAX = 4000, PACK = 1000, LETZTE = 8, GENUG = 3;
const p2 = (n) => String(n).padStart(2, '0');
export const tagAus = (min) => { const d = new Date(min * 60000); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

const ERKLAERT = /^(wenn|bild|mein|zuordnen)$/, NEUE = /^(kombi|blind|rueck)$/;
const nachweis = () => ({ w: [0, '', '', 0], v: {}, p: {}, u: '', d: '', x: '', b: '', k: '', l: '' });
const akte = () => ({ e: null, z: null, n: 0, s: {}, fo: {}, h: [0, 0, 0, 0], d: {}, si: [0, 0, 0, 0, 0, 0], fa: {}, nw: nachweis() });
//   e erster Tag · z letzter Tag · n Antworten · s Fähigkeit → [richtig, falsch, Tag, letzte Ergebnisse] · fo Form → [richtig, falsch]
//   h [Tipps, gezeigte Lösungen, zusätzliche Versuche, übersprungen] · d Art → Sekunden · si [geraten r, f, unsicher r, f, sicher r, f] · fa Fehlerart → Anzahl
//   nw Nachweise für die vier Stufen: w [richtige Antworten, erster, letzter Tag, davon ohne Vorgaben] · v, p Aufgabe → [erster, letzter Tag] (verstanden / selbst programmiert, je ohne Hilfe) · u ganz neue Aufgabe gelöst (Prüfung oder Fabrik) · d fremder Fehler · k Programm aus dem Kopf · b Entscheidung begründet · l letzter Tag von u, d oder k · x Änderung vorhergesagt, Speicherbild oder eigenen Code erklärt
const merkTag = (o, id, t) => { const x = o[id]; if (x) { if (t > x[1]) x[1] = t; if (t < x[0]) x[0] = t; } else if (Object.keys(o).length < 8) o[id] = [t, t]; };
function belege(a, art, hilfe, ort, tag, id) {
  const n = a.nw ||= nachweis(); n.w[0]++; if (!n.w[1] || tag < n.w[1]) n.w[1] = tag; if (tag > n.w[2]) n.w[2] = tag; if (FORM[art] !== 'e') n.w[3]++;
  if (hilfe) return; if (ERKLAERT.test(art)) n.x ||= tag; if (ERKLAERT.test(art) || /^(ausgabe|werte|fehler)$/.test(art)) merkTag(n.v, id || art, tag); if (/^(code|auftrag|kopf)$/.test(art) || NEUE.test(art)) merkTag(n.p, id || art, tag); const neu = NEUE.test(art) || (ort === 's' && art === 'code');
  if (neu) n.u ||= tag; if (art === 'detektiv') n.d ||= tag; if (art === 'kopf') n.k ||= tag; if (art === 'begruenden') n.b ||= tag; if ((neu || /^(detektiv|kopf)$/.test(art)) && !(tag <= n.l)) n.l = tag;
}
function dazu(A, ev) {
  const [min, lek, art, erg, vers, hilfe, sek, sicher, ort, fa, id] = ev; if (ort === 'n' || !VON[art]) return;
  const a = A[lek] || (A[lek] = akte()), tag = tagAus(min); a.e ||= tag; a.z = tag;
  if (hilfe === 1) a.h[0]++; if (hilfe === 2) a.h[1]++; if (vers > 1) a.h[2] += vers - 1;
  if (erg < 0) { a.h[3]++; return; }
  a.n++; const s = a.s[VON[art]] || (a.s[VON[art]] = [0, 0, '', '']); s[erg ? 0 : 1]++; s[2] = tag; s[3] = (s[3] + erg).slice(-LETZTE);
  const f = a.fo[FORM[art]] || (a.fo[FORM[art]] = [0, 0]); f[erg ? 0 : 1]++;
  if (erg) belege(a, art, hilfe, ort, tag, id);
  if (sek > 0) (a.d[art] = [...(a.d[art] || []), sek].slice(-20));
  if (sicher !== null && sicher !== undefined) a.si[sicher * 2 + (erg ? 0 : 1)]++;
  if (!erg && fa) a.fa[fa] = (a.fa[fa] || 0) + 1;
}
export const neuesProtokoll = () => ({ v: 3, alt: {}, e: [] });
export function eintrag(P, { zeit = Date.now(), lek, art, erg, versuche = 1, hilfe = 0, sek = 0, sicher = null, ort = 'l', fehler = null, id = '' }) {
  P.e.push([Math.floor(zeit / 60000), lek, art, erg, versuche, hilfe, Math.min(900, Math.round(sek)), sicher, ort, fehler, id]);
  if (P.e.length > MAX) for (const ev of P.e.splice(0, PACK)) dazu(P.alt, ev);
}
// Was vor dem Protokoll gemessen wurde (st.q: je Aufgabe richtig, falsch, letzter Tag, letztes Ergebnis). Zeit, Hilfen und Sicherheit gab es da noch nicht.
const altBeleg = (a, st, lek, id, r, art, tag) => { const erst = st.lek[lek] && st.lek[lek] < tag && r > 1 ? st.lek[lek] : tag; belege(a, art, 0, 'l', erst, id); if (r > 1) belege(a, art, 0, 'l', tag, id); a.nw.w[0] += Math.max(0, r - 2); };
// Protokolle aus Version 2.59 kennen die Nachweise der Zeit davor noch nicht. Einmal nachtragen, was nicht schon als Ereignis dasteht
export function ergaenze(P, st, kurs) { if (P.v >= 3) return false; if (!(P.v >= 2)) nachweiseNachtragen(P, st, kurs); altVerstanden(P); P.v = 3; return true; }
// Seit 2.62 gehört zu Stufe 2, eine Änderung vorherzusagen oder Code zu erklären. Wer die alte Stufe 2 schon hatte, behält sie (P.vx)
const zweimal = (v) => v.length > 1 || v.some(([x, y]) => x !== y);
function altVerstanden(P) { const l = Object.entries(profil(P)).filter(([, a]) => zweimal(Object.values(a.nw?.v || {}))).map(([id]) => id); if (l.length) P.vx = l; }
function nachweiseNachtragen(P, st, kurs) {
  const da = new Set(P.e.map((e) => e[10])), q = new Map(alleLektionen(kurs).flatMap((l) => l.q.map((x) => [x.id, x])));
  for (const [id, [r, , tag]] of Object.entries(st.q)) { const x = q.get(id), lek = lekVon(id), a = P.alt[lek]; if (x && r && a && !da.has(id)) altBeleg(a, st, lek, id, r, x.a === 'luecke' ? 'chips' : x.a, tag); }
}
export function ausAltem(st, kurs) {
  const P = neuesProtokoll(), q = new Map(alleLektionen(kurs).flatMap((l) => l.q.map((x) => [x.id, x])));
  for (const [id, [r, f, tag, gut]] of Object.entries(st.q).sort((a, b) => a[1][2].localeCompare(b[1][2]))) {
    const x = q.get(id), lek = lekVon(id); if (!x || !(r + f)) continue;
    const a = P.alt[lek] || (P.alt[lek] = akte()); a.e ||= st.lek[lek] || tag; a.z = tag; a.n += r + f;
    const s = a.s[VON[x.a]] || (a.s[VON[x.a]] = [0, 0, '', '']); s[0] += r; s[1] += f; s[2] = tag; s[3] = (s[3] + (gut ? 1 : 0)).slice(-LETZTE);
    const art = x.a === 'luecke' ? 'chips' : x.a, fo = a.fo[FORM[art]] || (a.fo[FORM[art]] = [0, 0]); fo[0] += r; fo[1] += f; if (r) altBeleg(a, st, lek, id, r, art, tag);   // Lücken gab es mit und ohne Vorgaben: vorsichtig als „erkannt“ gezählt
  }
  altVerstanden(P); return P;
}
export function profil(P) { const A = structuredClone(P.alt); for (const ev of P.e) dazu(A, ev); for (const id of P.vx || []) if (A[id]?.nw) A[id].nw.x ||= A[id].e; return A; }
// Mehrere Lektionen zu einer Akte (Thema oder Bereich)
export function zusammen(A, leks) {
  const o = akte();
  for (const l of new Set(leks)) {
    const a = A[l]; if (!a) continue; o.n += a.n; if (a.e && (!o.e || a.e < o.e)) o.e = a.e; if (a.z && (!o.z || a.z > o.z)) o.z = a.z;
    for (const [k, s] of Object.entries(a.s)) { const x = o.s[k] || (o.s[k] = [0, 0, '', '']); x[0] += s[0]; x[1] += s[1]; if (s[2] > x[2]) x[2] = s[2]; x[3] += s[3]; }
    for (const [k, s] of Object.entries(a.fo)) { const x = o.fo[k] || (o.fo[k] = [0, 0]); x[0] += s[0]; x[1] += s[1]; }
    a.h.forEach((x, i) => { o.h[i] += x; }); a.si.forEach((x, i) => { o.si[i] += x; });
    for (const [k, d] of Object.entries(a.d)) o.d[k] = [...(o.d[k] || []), ...d]; for (const [k, n] of Object.entries(a.fa)) o.fa[k] = (o.fa[k] || 0) + n;
    const n = a.nw, m = o.nw; if (!n) continue; m.w[0] += n.w[0]; m.w[3] += n.w[3]; if (n.w[1] && (!m.w[1] || n.w[1] < m.w[1])) m.w[1] = n.w[1]; if (n.w[2] > m.w[2]) m.w[2] = n.w[2];
    for (const k of ['v', 'p']) for (const [id, t] of Object.entries(n[k])) m[k][id] = t; for (const k of ['u', 'd', 'x', 'b', 'k']) if (n[k] && (!m[k] || n[k] < m[k])) m[k] = n[k]; for (const t of [n.l, n.u, n.d]) if (t && !(t <= m.l)) m.l = t;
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
// ---------- Vier Stufen der Beherrschung ----------
// Grenzwerte sind ein Vorschlag, keine Werte aus einer Studie. programme: so viele Programmier-Aufgaben gibt es zu dem Thema.
// neuDa: Gibt es zu dem Thema immer neue Aufgaben (fabrik.js, mitNeuem)? Sonst zählt ein Programm aus dem Kopf. Das zeigt weniger als eine wirklich neue Aufgabe.
export const STUFEN = ['Noch kein Nachweis', 'Wissen', 'Verständnis', 'Anwendung', 'Meisterschaft'], PAUSE = 7, LANGE = 21;
const tage = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export function stufe(a, programme = 2, neuDa = true) {
  const n = a.nw || nachweis(), v = Object.values(n.v), p = Object.values(n.p), wackelt = (k) => { const l = (a.s[k]?.[3] || '').slice(-4); return l.length === 4 && [...l].filter((x) => x === '0').length >= 3; };
  const vTage = zweimal(v), p2 = p.some(([x], i) => p.some(([, y], j) => (i !== j || programme < 2) && tage(x, y) >= PAUSE)), lang = [n.l, n.u, n.d].some((t) => t && a.e && tage(a.e, t) >= LANGE);
  const teile = [
    { k: 'wissen', punkte: [[n.w[0] >= 3, '3-mal richtig geantwortet', 'abruf'], [!!n.w[1] && n.w[1] !== n.w[2], 'an 2 verschiedenen Tagen', 'abruf'], [n.w[3] > 0, 'einmal ohne Vorgaben', 'frei']] },
    { k: 'verstehen', punkte: [[v.length > 0, 'eine Ausgabe oder einen Fehler richtig erkannt', 'verstehen'], [vTage, 'noch eine andere, oder dieselbe an einem anderen Tag', 'verstehen'], [!!n.x, 'eine Änderung vorhergesagt oder eigenen Code erklärt', 'erklaeren']] },
    { k: 'anwenden', punkte: [[p.length > 0, 'ein eigenes Programm ohne Hilfe', 'programm'], [p2, `${programme < 2 ? 'dasselbe nochmal' : 'ein zweites'}, frühestens ${PAUSE} Tage später`, 'programm2']] },
    { k: 'transfer', punkte: [neuDa || n.u ? [!!n.u, 'eine ganz neue Aufgabe ohne Hilfe gelöst', 'neu'] : [!!n.k, 'ein Programm dazu ganz aus dem Kopf geschrieben', 'kopf'], [!!n.d, 'einen fremden Fehler gefunden und repariert', 'detektiv'], [lang, `davon eins frühestens ${LANGE} Tage nach dem ersten Mal`, 'spaeter'], [!!n.b, 'eine Entscheidung richtig begründet', 'begruenden']] },
  ];
  teile.forEach((t) => { t.wackelt = wackelt(t.k); t.ok = t.punkte.every((x) => x[0]) && !t.wackelt; });
  const st = teile.findIndex((t) => !t.ok), s = st < 0 ? 4 : st;
  return { stufe: s, teile, fehlt: s < 4 ? [...new Set([...teile[s].punkte.filter((x) => !x[0]).map((x) => x[2]), ...(teile[s].wackelt ? [{ wissen: 'frei', verstehen: 'verstehen', anwenden: 'programm' }[teile[s].k]].filter(Boolean) : [])])] : [], programmTag: p.map((x) => x[0]).sort()[0] || null, erst: a.e };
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
