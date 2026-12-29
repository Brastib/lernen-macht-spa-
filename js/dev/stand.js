// Dev-Schule: Lernstand, Wiederholungs-Plan und Wochenziele. Reine Rechnung ohne Oberfläche (Test: tests/dev/test_stand.mjs).
// Stand: { v, ziel: {tage, min}, lek: {id: Tag}, test: {kapitelNr: Tag}, k: {lektionsId: {s: Stufe 0–6, f: fällig am}},
//          q: {frageId: [richtig, falsch, Tag, zuletzt richtig?]}, tage: {Tag: {r, f, min}}, plan: Wochenplan, wochen: [{id, erf}],
//          w: {Schwäche: [Punkte, Tag]} (js/dev/fehler.js), buch: true, wenn man das Buch hat, b: Lesestand (js/dev/buch.js),
//          g: {lektionsId: Tag} = dort selbst programmiert, kap: Kapitel, bei dem es weitergehen soll (Vertiefungen), au: {Studio-Auftrag: Tag} }
export const ABSTAND = [1, 2, 5, 12, 25, 50, 90];   // Tage bis zur nächsten Wiederholung je Stufe
export const OHNE_CODE = 3;   // höchste Stufe („gut“), solange man in einer Lektion noch nichts selbst programmiert hat
export const TEST_OK = 0.7, ABK_OK = 0.8;

const p2 = (n) => String(n).padStart(2, '0');
export const tagVon = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const alsDatum = (tag, n = 0) => { const [y, m, d] = tag.split('-').map(Number); return new Date(y, m - 1, d + n, 12); };
export const plusTage = (tag, n) => tagVon(alsDatum(tag, n));
export const wochentag = (tag) => (alsDatum(tag).getDay() + 6) % 7;   // 0 = Montag
export const montag = (tag) => plusTage(tag, -wochentag(tag));

export const neuerStand = () => ({ v: 1, ziel: null, lek: {}, test: {}, k: {}, q: {}, tage: {}, plan: null, wochen: [], w: {}, buch: false, b: null, g: {}, kap: null, au: {} });

// ---------- Weg ----------
export const alleLektionen = (kurs) => kurs.kapitel.flatMap((k, n) => k.l.map((l) => ({ ...l, kap: n })));
export const lekVon = (qid) => qid.slice(0, qid.lastIndexOf('.'));
export const kapFertig = (st, kurs, n) => n < 0 || (!!st.test[n] && kurs.kapitel[n].l.every((l) => st.lek[l.id]));
// Grundausbildung (Kapitel 1–19): eins nach dem anderen. Vertiefungen (k.p) öffnen, sobald ihre Voraussetzungen (k.v) geschafft sind.
export const brauchtNoch = (st, kurs, n) => (kurs.kapitel[n].v || (n ? [n - 1] : [])).filter((v) => !kapFertig(st, kurs, v));
export const kapOffen = (st, kurs, n) => !brauchtNoch(st, kurs, n).length;
const reihe = (st, kurs) => { const alle = kurs.kapitel.map((_, n) => n); return st.kap != null && kurs.kapitel[st.kap] ? [st.kap, ...alle.filter((n) => n !== st.kap)] : alle; };
export function schrittIn(st, kurs, n) {
  const l = kurs.kapitel[n].l.find((x) => !st.lek[x.id]);
  return l ? { art: 'lektion', kap: n, l } : st.test[n] ? null : { art: 'test', kap: n };
}
// nächster Schritt auf dem Weg: Lektion oder Kapitel-Test. Zuerst im Kapitel, das man sich ausgesucht hat
export function naechstes(st, kurs) {
  for (const n of reihe(st, kurs)) if (kapOffen(st, kurs, n)) { const s = schrittIn(st, kurs, n); if (s) return s; }
  return null;
}

// ---------- Wiederholen ----------
// Projekte (p-…) haben nur Programmier-Aufgaben: die kommen in der Werkstatt wieder, nicht in der Wiederholung
export const istProjekt = (id) => id.startsWith('p-');
export const faellige = (st, tag) => Object.entries(st.k).filter(([, k]) => k.f <= tag).sort((a, b) => a[1].f.localeCompare(b[1].f) || a[1].s - b[1].s).map(([id]) => id);
export function antwort(st, qid, ok, tag) {
  const q = st.q[qid] || (st.q[qid] = [0, 0, '', 0]);
  q[ok ? 0 : 1]++; q[2] = tag; q[3] = ok ? 1 : 0;
  const t = st.tage[tag] || (st.tage[tag] = { r: 0, f: 0, min: 0 });
  t[ok ? 'r' : 'f']++;
}
// Nach einer Runde: erg = { lektionsId: [richtig, falsch] }. Alles richtig: Abstand wächst. Fehler: morgen wieder.
export function werten(st, erg, tag, neu = null) {
  for (const [id, [r, f]] of Object.entries(erg)) {
    const k = st.k[id];
    if (!k) continue;
    if (f) { k.s = Math.max(0, k.s - (r ? 1 : 2)); k.f = plusTage(tag, 1); }
    else if (r && k.f <= tag) { k.s = Math.min(st.g?.[id] ? ABSTAND.length - 1 : OHNE_CODE, k.s + 1); k.f = plusTage(tag, ABSTAND[k.s]); }
  }
  if (neu && !st.k[neu] && !istProjekt(neu)) { const [r, f] = erg[neu] || [1, 0]; st.k[neu] = { s: f > r ? 0 : 1, f: plusTage(tag, 1) }; }
}
// Selbst programmiert zählt als Nachweis. Ohne ihn bleibt ein Thema höchstens „gut“
export const geschrieben = (st, qid, tag) => { (st.g ||= {})[lekVon(qid)] ||= tag; };
export function nachtragen(st, kurs) { if (st.g && Object.keys(st.g).length) return; st.g = {}; for (const l of alleLektionen(kurs)) for (const q of l.q) if (q.a === 'code' && st.q[q.id]?.[0]) st.g[l.id] ||= st.q[q.id][2]; }
export const staerke = (st, id) => (st.k[id] ? Math.min(1, st.k[id].s / 5) : 0);
export const kapStaerke = (st, kap) => { const l = kap.l.filter((x) => !istProjekt(x.id)); return l.reduce((a, x) => a + staerke(st, x.id), 0) / l.length; };
// Thema mit den meisten Fehlern (mindestens 5 Antworten, unter 75 % richtig)
export function schwach(st) {
  const s = {};
  for (const [q, v] of Object.entries(st.q)) { const id = lekVon(q), a = s[id] || (s[id] = [0, 0]); a[0] += v[0]; a[1] += v[1]; }
  let best = null;
  for (const [id, [r, f]] of Object.entries(s)) {
    const n = r + f, q = r / n;
    if (st.k[id] && st.k[id].s < 4 && n >= 5 && q < 0.75 && (!best || q < best.q)) best = { id, q };
  }
  return best;
}
// Fragen zum Wiederholen, gemischt aus den Themen ids: zuletzt falsche zuerst, dann nie gesehene, dann die ältesten
export function waehle(st, kurs, ids, n, zufall = Math.random) {
  const L = new Map(alleLektionen(kurs).map((l) => [l.id, l]));
  const stapel = ids.map((id) => (L.get(id)?.q || []).filter((q) => q.a !== 'code').map((q) => {
    const v = st.q[q.id];
    return { q, w: (v ? (v[3] ? 2 : 0) : 1) + (q.a === 'wahl' ? 0.5 : 0),   // Ankreuzen kommt erst nach allem anderen dran
      tag: v ? v[2] : '', z: zufall() };
  }).sort((a, b) => a.w - b.w || a.tag.localeCompare(b.tag) || a.z - b.z).map((x) => x.q));
  const out = [];
  while (out.length < n && stapel.some((s) => s.length)) for (const s of stapel) if (s.length && out.length < n) out.push(s.shift());
  return out;
}

// ---------- Wochenziele ----------
const MIN = { neu: 9, wdh: 6, code: 9, fokus: 6, buch: 7 };   // geschätzte Minuten
export function quote7(st, tag) {
  let r = 0, f = 0;
  for (let i = 0; i < 7; i++) { const t = st.tage[plusTage(tag, -i)]; if (t) { r += t.r; f += t.f; } }
  return { n: r + f, q: r + f ? r / (r + f) : null };
}
export const erfuellt = (plan) => { const s = plan.ziele.reduce((a, z) => a + z.soll, 0); return s ? plan.ziele.reduce((a, z) => a + Math.min(z.ist, z.soll), 0) / s : 1; };

// Baut die Ziele aus: Zeit pro Woche, letzter Woche, Trefferquote, fälligen Themen und dem nächsten Stoff.
export function wochenplan(st, kurs, tag) {
  const id = montag(tag), rest = 7 - wochentag(tag), ende = plusTage(id, 6);
  const tage = Math.min(st.ziel.tage, rest), cap = tage * st.ziel.min;
  const letzte = st.wochen[st.wochen.length - 1] || null;
  const pause = letzte ? Math.round((alsDatum(id) - alsDatum(letzte.id)) / 6048e5) - 1 : 0;
  const { q, n: antw } = quote7(st, tag), gelernt = Object.keys(st.k).length, wackelt = antw >= 15 && q < 0.7;
  let faktor = 1, grund;
  if (!gelernt) grund = 'Dein Start: ein ruhiges Tempo zum Reinkommen.';
  else if (pause >= 1) { faktor = 0.7; grund = 'Schön, dass du wieder da bist. Erst auffrischen, dann weiter.'; }
  else if (wackelt) { faktor = 0.8; grund = `Zuletzt waren ${Math.round(q * 100)} % richtig. Darum wird diese Woche mehr gefestigt und weniger Neues gelernt.`; }
  else if (letzte && letzte.erf < 0.5) { faktor = 0.7; grund = 'Letzte Woche war es zu viel. Darum ist diese Woche kleiner.'; }
  else if (letzte && letzte.erf >= 1 && (q === null || q >= 0.85)) { faktor = 1.25; grund = 'Letzte Woche lief richtig gut. Diese Woche geht es etwas schneller voran.'; }
  else grund = 'Neues und Wiederholung im Gleichgewicht.';
  if (st.ziel.tage > rest) grund += ' Die Woche läuft schon, darum sind es weniger Ziele.';
  const festigen = gelernt && (pause >= 1 || wackelt);
  const offen = alleLektionen(kurs).filter((l) => !st.lek[l.id]).length + kurs.kapitel.filter((_, i) => !st.test[i]).length;
  const dran = Object.values(st.k).filter((k) => k.f <= ende).length;
  let budget = cap * faktor, wdh = 0;
  if (dran) wdh = Math.max(1, Math.min(Math.ceil(dran / 7), Math.floor((budget * (festigen ? 0.6 : 0.4)) / MIN.wdh)));
  else if (budget >= 30 && tage > 1) wdh = 1;   // was am Anfang der Woche gelernt wird, kommt am Ende nochmal
  if (festigen && gelernt >= 2) wdh = Math.max(2, wdh);
  budget -= wdh * MIN.wdh;
  const buch = st.buch && !(st.b && st.b.s > kurs.buch.ende) ? Math.min(4, Math.max(1, Math.round(tage * 0.7))) : 0; budget -= buch * MIN.buch;
  const sw = schwach(st), fokus = sw && budget >= 15 ? 1 : 0; budget -= fokus * MIN.fokus;
  const code = budget >= 25 && (gelernt >= 2 || tage > 1) ? (budget >= 90 ? 2 : 1) : 0; budget -= code * MIN.code;
  const neu = Math.min(offen, Math.max(1, Math.floor((budget * (festigen ? 0.6 : 1)) / MIN.neu)));
  const ziele = [];
  if (neu) ziele.push({ a: 'neu', soll: neu, ist: 0 });
  if (wdh) ziele.push({ a: 'wdh', soll: wdh, ist: 0 });
  if (buch) ziele.push({ a: 'buch', soll: buch, ist: 0 });
  if (code) ziele.push({ a: 'code', soll: code, ist: 0 });
  if (fokus) ziele.push({ a: 'fokus', soll: 1, ist: 0, id: sw.id });
  if (!ziele.length) ziele.push({ a: 'wdh', soll: 1, ist: 0 });
  return { id, grund, ziele, bis: bisWohin(st, kurs, neu) };
}
// Bis zu welchem Schritt führt das Wochenziel?
function bisWohin(st, kurs, n) {
  const s = [];
  for (const i of reihe(st, kurs)) { for (const l of kurs.kapitel[i].l) if (!st.lek[l.id]) s.push(l.t); if (!st.test[i]) s.push(`Kapitel-Test ${i + 1}`); }
  return s[Math.min(n, s.length) - 1] || null;
}
// Beim Öffnen: neue Woche? Dann die alte abschließen und neu planen. Gibt true zurück, wenn sich etwas geändert hat.
export function wocheNeu(st, kurs, tag, erzwingen = false) {
  if (!st.ziel) return false;
  const id = montag(tag);
  if (st.plan && st.plan.id === id && !erzwingen) return false;
  if (st.plan && st.plan.id !== id) st.wochen = [...st.wochen, { id: st.plan.id, erf: Math.round(erfuellt(st.plan) * 100) / 100 }].slice(-60);
  const alt = st.plan && st.plan.id === id ? st.plan.ziele : [];
  st.plan = wochenplan(st, kurs, tag);
  for (const z of st.plan.ziele) { const a = alt.find((x) => x.a === z.a); if (a) { z.ist = a.ist; if (z.a === 'neu') z.soll += a.ist; } }
  return true;
}
// Fortschritt zählen. Gibt true zurück, wenn das Wochenziel genau jetzt geschafft ist.
export function zaehle(st, art, id = null) {
  if (!st.plan) return false;
  const vorher = erfuellt(st.plan) >= 1;
  for (const z of st.plan.ziele) if (z.a === art && (art !== 'fokus' || z.id === id)) z.ist++;
  return !vorher && erfuellt(st.plan) >= 1;
}
export function serie(st) {   // geschaffte Wochen hintereinander
  if (!st.plan) return 0;
  let n = erfuellt(st.plan) >= 1 ? 1 : 0, soll = plusTage(st.plan.id, -7);
  for (let i = st.wochen.length - 1; i >= 0; i--) { const w = st.wochen[i]; if (w.id !== soll || w.erf < 1) break; n++; soll = plusTage(soll, -7); }
  return n;
}
// Was ist jetzt am sinnvollsten? Viel fällig: erst wiederholen. Sonst offene Ziele der Reihe nach, dann einfach weiter.
// buch: Dürfen gerade Buch-Aufgaben kommen (nicht pausiert)? Sie wechseln sich mit den Lektionen ab.
export function vorschlag(st, kurs, tag, buch = false) {
  const dran = faellige(st, tag), z = (a) => st.plan?.ziele.find((x) => x.a === a && x.ist < x.soll), n = naechstes(st, kurs);
  if (dran.length >= (z('wdh') ? 6 : 16) || (dran.length && (!n || (z('wdh') && !z('neu'))))) return { art: 'wdh' };
  const zb = buch && z('buch'), zn = z('neu');
  if (zb && (!zn || zb.ist / zb.soll < zn.ist / zn.soll)) return { art: 'buch' };
  if (n && z('neu')) return n;
  if (z('fokus')) return { art: 'fokus', id: z('fokus').id };
  if (z('code') && werkstatt(st, kurs).length) return { art: 'code' };
  if (dran.length) return { art: 'wdh' };
  return n || { art: 'code' };
}
// Programmier-Aufgaben aus gelernten Lektionen: ungelöste zuerst, dann die ältesten
// arten: Schwächen, die zuerst drankommen sollen
export const werkstatt = (st, kurs, arten = []) => alleLektionen(kurs).filter((l) => st.lek[l.id]).flatMap((l) => l.q.filter((q) => q.a === 'code').map((q) => ({ q, l })))
  .sort((a, b) => { const x = st.q[a.q.id], y = st.q[b.q.id]; const s = (z) => (z.w.some((w) => arten.includes(w)) ? 0 : 1); return (x?.[0] ? 1 : 0) - (y?.[0] ? 1 : 0) || s(a.q) - s(b.q) || (x?.[2] || '').localeCompare(y?.[2] || ''); });
// Programmier-Aufgaben für Wiederholung und Tests: zuerst Themen, in denen noch nichts selbst geschrieben wurde, dann die ältesten
export const codeFuer = (st, kurs, ids, n) => werkstatt(st, kurs).filter((x) => ids.includes(x.l.id) && !istProjekt(x.l.id)).sort((a, b) => (st.g?.[a.l.id] ? 1 : 0) - (st.g?.[b.l.id] ? 1 : 0)).filter((x, i, a) => a.findIndex((y) => y.l.id === x.l.id) === i).slice(0, n).map((x) => x.q);
// Kapitel überspringen (Abkürzung oder Einstufung): gilt als gelernt, wird aber in den nächsten Wochen nachgeprüft
export function ueberspringen(st, kurs, n, tag) {
  kurs.kapitel[n].l.forEach((l, i) => {
    if (!st.lek[l.id]) st.lek[l.id] = tag;
    if (!st.k[l.id] && !istProjekt(l.id)) st.k[l.id] = { s: 2, f: plusTage(tag, 2 + ((i * 3 + n * 2) % 14)) };
  });
  st.test[n] = tag;
}
