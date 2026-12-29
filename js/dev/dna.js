// Dev-Schule: Fehler-DNA. Findet den Denkfehler hinter den Fehlern. Reine Rechnung ohne Oberfläche (Test: tests/dev/test_dna.mjs).
//   Drei Ebenen: Symptom (Meldung, falsche Ausgabe) → Fehlerart (fehler.js) → Denkfehler (denkfehler.json aus tools/dev/inhalt/denkfehler.txt)
//   1. spuren() liest aus einer falschen Antwort, welche Denkfehler dazu passen. Verdacht = genau die Antwort, die dieser Denkfehler erzeugt, oder zwei verschiedene Aufgaben mit zusammen 2 Punkten
//   2. Nachfrage: 3 kurze Aufgaben. Bei jeder steht vorher fest, was herauskommt, wenn man diesen Denkfehler hat. Erst das bestätigt ihn
//   3. Trainingspfad: verstehen (sofort) → selbst anwenden (ab dem nächsten Tag) → Kontrolle (3 Tage später). Klappt die Kontrolle, ist er überwunden
//   st.dna = { Denkfehler: { z: '' | 'frage' | 'ja' | 'weg', s: [[Tag, Punkte, Aufgabe]], t: Tag des letzten Wechsels, p: Schritt 0–2, bel: [[Tag, Programm, deine Antwort, richtig]] } }
//   st.fl = Zahl der Flüchtigkeitsfehler (bei sicheren Themen schnell selbst bemerkt; zählen nicht als Schwäche)
import { plusTage } from './stand.js';
const tage = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const VERDACHT = 2, GENAU = 1.5, WARTEN = [0, 1, 3], SCHRITTE = ['Verstehen', 'Selbst anwenden', 'Kontrolle'], FLUECHTIG = 90;
export const finde = (D, id) => D.find((d) => d.id === id);
export const punkte = (e, tag) => (e?.s || []).reduce((a, [t, p]) => a + p * 0.5 ** (Math.max(0, tage(t, tag)) / 14), 0);

// Welche Denkfehler passen zu dieser falschen Antwort? → [[Denkfehler, Punkte]]
//   r aus aufgaben.js: wahl (gewählte Nummer), wenn (passender Umbau), codes (Meldungen), arten, falle (Antwort passt zum Denkfehler q.falle)
export function spuren(D, st, q, lek, r, sicher = null) {
  const out = new Map(), da = (d) => d && st.lek[d.lek], plus = (d, p) => { if (da(d)) out.set(d.id, Math.max(out.get(d.id) || 0, p)); }, nah = (d) => d.lek === lek || d.w.some((w) => q.w.includes(w));
  if (r.falle && q.denk) plus(finde(D, q.denk), 1.5);   // genau die Antwort, die der Denkfehler erzeugt
  if (r.wahl && q.ud?.[r.wahl - 1]) plus(finde(D, q.ud[r.wahl - 1]), 1);
  // Nur Umbauten, die genau diesen Gedanken zeigen: < als <= gelesen, % als / gelesen, override übersehen
  if (r.wenn && { grenze: /<=/, teilen: /\/ /, override: /./ }[r.wenn[3]]?.test(r.wenn[2])) for (const d of D) if (d.sp.includes(r.wenn[3]) && nah(d)) plus(d, 1);
  for (const c of r.codes || []) if (c !== 'CS0103' || r.arten?.[0] === 'scope') for (const d of D) if (d.sp.includes(c) && (nah(d) || d.w.includes(r.arten?.[0]))) plus(d, 0.7);
  if (!out.size) for (const d of D) if (d.lek === lek && d.w[0] === (r.arten?.[0] || q.w[0])) plus(d, 0.4);   // nur dasselbe Thema: schwache Spur
  const f = sicher === 2 ? 1.3 : sicher === 0 ? 0.5 : 1;   // sicher und trotzdem falsch spricht für eine falsche Vorstellung, Raten nicht
  return [...out].map(([id, p]) => [id, Math.round(p * f * 100) / 100]);
}
export function melde(st, spur, aufgabe, tag) {   // Gibt die Denkfehler zurück, die jetzt neu unter Verdacht stehen
  const neu = []; st.dna ||= {};
  for (const [id, p] of spur) {
    const e = st.dna[id] ||= { z: '', s: [], t: tag }; if (e.z === 'ja' || e.z === 'frage') continue;
    e.s = [...e.s.filter((x) => tage(x[0], tag) <= 30 && !(x[0] === tag && x[2] === aufgabe)), [tag, p, aufgabe]].slice(-8);
    if (p >= GENAU || (punkte(e, tag) >= VERDACHT && new Set(e.s.map((x) => x[2])).size >= 2)) { e.z = 'frage'; e.t = tag; neu.push(id); }
  }
  return neu;
}
// Die 3 Aufgaben eines Denkfehlers. fassung 0 Nachfrage, 1 Training, 2 Kontrolle
export const aufgaben = (d, fassung) => d.q.map((f, n) => ({ a: 'ausgabe', f: 'Was gibt das Programm genau aus?', c: f[fassung].c, x: f[fassung].x, p: f[fassung].p, e: f[fassung].e, falle: f[fassung].f, denk: d.id, w: d.w, id: `denk.${d.id}.${n}.${fassung}`, lek: d.lek, erzeugt: true }));
// Auswertung der Nachfrage. erg = [{ ok, falle, c, x, ein }]
export function werteFrage(st, id, erg, tag) {
  const e = st.dna[id], treffer = erg.filter((x) => !x.ok && x.falle).length, falsch = erg.filter((x) => !x.ok).length;
  const z = treffer >= 2 || (treffer && falsch >= 2) ? 'ja' : falsch <= 1 ? 'nein' : 'unklar';
  if (z === 'ja') { e.z = 'ja'; e.p = 0; e.t = tag; e.seit ||= tag; e.bel = erg.filter((x) => !x.ok).map((x) => [tag, x.c, x.ein, x.x]).slice(0, 3); }
  else { e.z = ''; e.t = tag; e.s = z === 'nein' ? [] : e.s.slice(-1); }   // nicht bestätigt: Es bleibt bei den einfachen Fehlern
  return { z, treffer, falsch };
}
export function weiter(st, id, tag) { const e = st.dna[id]; e.p++; e.t = tag; }
// Kontrolle: Nur wer alle drei richtig hat, hat ihn überwunden. Sonst beginnt der Pfad von vorn
export function werteKontrolle(st, id, erg, tag) { const e = st.dna[id], gut = erg.every((x) => x.ok); e.t = tag; if (gut) { e.z = 'weg'; e.s = []; } else { e.p = 0; e.bel = erg.filter((x) => !x.ok).map((x) => [tag, x.c, x.ein, x.x]); } return gut; }
export const ab = (e) => plusTage(e.t, WARTEN[e.p]);   // ab diesem Tag ist der nächste Schritt dran
// Was ist als Nächstes dran? { id, art: 'frage' | 'verstehen' | 'anwenden' | 'kontrolle' }. Bestätigte zuerst
export function faellig(st, D, tag) {
  const l = Object.entries(st.dna || {}).filter(([id]) => finde(D, id)), ja = l.filter(([, e]) => e.z === 'ja' && ab(e) <= tag).sort((a, b) => b[1].p - a[1].p || a[1].t.localeCompare(b[1].t))[0];
  if (ja) return { id: ja[0], art: ['verstehen', 'anwenden', 'kontrolle'][ja[1].p] };
  const f = l.filter(([, e]) => e.z === 'frage').sort((a, b) => a[1].t.localeCompare(b[1].t))[0]; return f ? { id: f[0], art: 'frage' } : null;
}
export const liste = (st, D, z) => Object.entries(st.dna || {}).filter(([id, e]) => e.z === z && finde(D, id)).map(([id, e]) => ({ d: finde(D, id), e }));
// Bestätigte Denkfehler geben dem Planer Gewicht, so wie Stolpersteine
export const steine = (st, D) => liste(st, D, 'ja').map(({ d }) => ({ art: d.w[0], name: d.t, p: 6, denk: true }));
// Flüchtig: das Thema sitzt sonst, und der Fehler wurde beim nächsten Versuch schnell selbst gefunden
export const fluechtig = (sicher, sekunden, versuche) => sicher && versuche === 2 && sekunden <= FLUECHTIG;
