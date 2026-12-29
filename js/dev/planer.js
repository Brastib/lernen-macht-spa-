// Dev-Schule: Planer. Rechnet für jede mögliche Aufgabe einen Nutzen aus und sagt, warum sie kommt. Reine Rechnung (Test: tests/dev/test_planer.mjs).
//   Nutzen = Vergessen + fehlender Nachweis + Stolperstein + Bedeutung für das, was als Nächstes kommt + Probe auf Denkfehler, minus Eintönigkeit.
//   Voraussetzungen (l.v in kurs.json, aus tools/dev/voraus.py) werden nie übersprungen: Wackelt eine, kommt sie vor der neuen Lektion.
import * as S from './stand.js';
import * as G from './gedaechtnis.js';
import * as W from './wissen.js';
import * as V from './varianten.js';
import { wenn } from './verstehen.js';

const zw = (x, a, b) => Math.min(b, Math.max(a, x));
export const GEWICHT = { vergessen: 3, falsch: 1.4, nachweis: 2, stein: 2, bedeutung: 1.5, probe: 1.6 };
const karte = (kurs) => (kurs._L ||= new Map(S.alleLektionen(kurs).map((l) => [l.id, l])));   // einmal je Sitzung
// Lektionen, die direkt oder über andere auf id aufbauen
export function gebrauchtFuer(kurs, id) { if (!kurs._F) { kurs._F = {}; for (const l of karte(kurs).values()) for (const v of l.v || []) (kurs._F[v] ||= []).push(l.id); } return kurs._F[id] || []; }
export function bautAufIhm(kurs, id, da = new Set()) { for (const x of gebrauchtFuer(kurs, id)) if (!da.has(x)) { da.add(x); bautAufIhm(kurs, x, da); } return da; }
export function grundlagen(kurs, id, da = new Set()) { for (const x of karte(kurs).get(id)?.v || []) if (!da.has(x)) { da.add(x); grundlagen(kurs, x, da); } return da; }
export const programme = (kurs, leks) => leks.reduce((n, id) => n + (karte(kurs).get(id)?.q.filter((q) => q.a === 'code').length || 0), 0);
// Gibt es zu dem Thema ganz neue Aufgaben? kurs._neu setzt schule.js beim Laden
export const neuDa = (kurs, leks) => !kurs._neu || leks.some((id) => kurs._neu.has(id));
export const stufeVon = (kurs, A, leks) => W.stufe(leks.length === 1 && A[leks[0]] || W.zusammen(A, leks), programme(kurs, leks), neuDa(kurs, leks));
const kommt = (st, kurs, n = 5) => { const x = S.naechstes(st, kurs); if (!x) return []; const l = kurs.kapitel[x.kap].l.filter((y) => !st.lek[y.id]); return l.slice(0, n); };   // die nächsten Lektionen auf dem Weg

// Wackelt ein Thema? Zuletzt falsch oder schon weit verblasst. Heute schon geübt zählt als erledigt
export const wackelt = (st, id, tag) => !!st.k[id] && G.seit(st, id, tag) >= 1 && (st.k[id].s === 0 || (G.abrufbar(st, id, tag) ?? 1) < 0.8);
export const schwacheGrundlagen = (st, kurs, l, tag) => (l.v || []).filter((id) => wackelt(st, id, tag));

const vorTagen = (n) => (n === 1 ? 'gestern' : `vor ${n} Tagen`);
const FEHLT = { abruf: 'Zu Stufe 1 fehlen noch richtige Antworten.', frei: 'Zu Stufe 1 fehlt eine Antwort ohne Vorgaben.', verstehen: 'Zu Stufe 2 fehlt noch, dass du fremden Code liest und verstehst.', erklaeren: 'Zu Stufe 2 fehlt noch, dass du vorhersagst, was eine Änderung bewirkt.', programm: 'Zu Stufe 3 fehlt noch ein eigenes Programm ohne Hilfe.', programm2: 'Zu Stufe 3 fehlt ein zweites Programm nach einer Pause.', detektiv: 'Zu Stufe 4 fehlt noch, dass du einen fremden Fehler findest.', neu: 'Zu Stufe 4 fehlt noch eine ganz neue Aufgabe ohne Hilfe.', kopf: 'Zu Stufe 4 fehlt noch ein Programm ganz aus dem Kopf.', begruenden: 'Zu Stufe 4 fehlt noch, dass du eine Entscheidung begründest.', spaeter: 'Zu Stufe 4 fehlt noch eine Probe mit viel Abstand.' };
const passt = { abruf: () => true, frei: (q) => /^(ausgabe|luecke|werte|code|wenn|bild)$/.test(q.a), verstehen: (q) => /^(ausgabe|werte|fehler|wenn|bild)$/.test(q.a), erklaeren: (q) => /^(wenn|bild)$/.test(q.a), programm: (q) => q.a === 'code', programm2: (q) => q.a === 'code', detektiv: (q) => q.a === 'detektiv', neu: (q) => !!q.frisch, kopf: (q) => q.art === 'kopf', begruenden: (q) => q.art === 'begruenden', spaeter: (q) => !!q.frisch || q.art === 'kopf' || q.a === 'detektiv' };

// Alles, was der Nutzen über ein Thema wissen muss
function lage(st, kurs, A, id, tag, bald) {
  const s = stufeVon(kurs, A, [id]), zuFrueh = s.programmTag && G.tageZwischen(s.programmTag, tag) < W.PAUSE;
  const naechste = bald.findIndex((l) => l.v?.includes(id)), spaeter = bald.some((l) => grundlagen(kurs, l.id).has(id));
  return { id, p: G.abrufbar(st, id, tag) ?? 0.9, d: G.seit(st, id, tag) ?? 0, fehlt: s.fehlt.filter((x) => passt[x] && !(x === 'programm2' && zuFrueh) && !(x === 'spaeter' && !(s.erst && G.tageZwischen(s.erst, tag) >= W.LANGE))), faellig: st.k[id]?.f <= tag, bald: naechste < 0 ? null : bald[naechste], b: naechste === 0 ? 1 : naechste > 0 ? 0.7 : spaeter ? 0.45 : zw(bautAufIhm(kurs, id).size / 60, 0, 0.35) };
}
// Nutzen einer Aufgabe: { n: Zahl, t: Teile, gruende: Sätze, der wichtigste zuerst }
export function nutzen(st, q, L, steine, tag) {
  const alt = st.q[q.id], zuletzt = q.erzeugt ? st.va?.[q.id] : alt?.[2], name = (x) => `„${x}“`, t = { vergessen: Math.max(zw((1 - L.p) / 0.25, 0, 1), L.faellig ? 0.35 : 0), falsch: alt && !alt[3] ? 1 : 0 };
  const f = L.fehlt.find((x) => passt[x](q)), si = steine.findIndex((x) => x.art === q.w[0]); t.nachweis = f ? (f === 'abruf' ? 0.5 : 1) : 0; t.stein = si >= 0 ? zw(steine[si].p / 6, 0.2, 1) : 0; t.bedeutung = L.b; t.probe = q.denk && !zuletzt ? 1 : 0;   // zeigt, wie man es sich vorstellt
 
  let n = 0; const wo = []; for (const k in GEWICHT) { const x = GEWICHT[k] * t[k]; n += x; if (x >= 0.6 && k !== 'probe' && (k !== 'bedeutung' || L.bald)) wo.push([x, k]); }
  if (zuletzt) { const d = G.tageZwischen(zuletzt, tag); n -= d < 1 ? 4 : t.falsch ? 0 : zw(1 - d / 21, 0, 1); }   // gerade erst gesehen
  if (q.a === 'wahl') n -= 1.2;   // Ankreuzen nur, wenn es nichts Besseres gibt
  const SATZ = { vergessen: L.d ? `Weil du ${name(L.t)} zuletzt ${vorTagen(L.d)} geübt hast.` : `Weil ${name(L.t)} wieder dran ist.`, falsch: 'Weil diese Aufgabe beim letzten Mal schiefging.', nachweis: `${name(L.t)}: ${FEHLT[f]}`, stein: steine[si]?.denk ? `Das hilft gegen den Denkfehler ${name(steine[si].name)}.` : `Weil es bei ${name(steine[si]?.name)} zuletzt öfter hakte.`, bedeutung: L.bald ? `${name(L.t)} brauchst du bald für ${name(L.bald.t)}.` : '' };
  const gruende = wo.sort((a, b) => b[0] - a[0]).map((x) => SATZ[x[1]]); if (!gruende.length) gruende.push(`Damit ${name(L.t)} frisch bleibt.`);
  return { n, t, gruende, grund: gruende[0] };
}

// Eine Runde aus den Themen ids: jedes kommt mindestens einmal dran, dann das Nützlichste, gemischt. steine = Stolpersteine aus fehler.js
export function runde(st, kurs, A, { ids, n = 12, codes = 1, steine = [], tag, ohne = new Set(), nur = null, extra = null, zufall = Math.random }) {
  const bald = kommt(st, kurs), M = karte(kurs), kand = [];
  for (const id of ids) {
    const l = M.get(id); if (!l) continue; const L = { ...lage(st, kurs, A, id, tag, bald), t: l.t };
    const qs = [...l.q, ...V.vorhersagen(st, l).sort(() => zufall() - 0.5).slice(0, 2)]; for (const typ of V.TYPEN) { const v = l.q.slice().sort(() => zufall() - 0.5).map((q) => V.variante(q, { typ, lek: id, zufall })).find(Boolean); if (v) qs.push(v); }
    qs.push(...wenn(st, l, { zufall }));   // „Was wäre, wenn?“
    if (extra) qs.push(...extra(id));   // weitere Lese-Aufgaben, bei denen man einen Denkfehler erkennt (dna.js), und Speicherbilder (verstehen.js)
    for (const q of qs) if (!ohne.has(q.id) && (!nur || nur.test(q.a))) { const u = nutzen(st, q, L, steine, tag); kand.push({ q, id, ...u, n: u.n + zufall() * 0.2, art: q.a }); }
  }
  const aus = [], zahl = (f) => aus.filter(f).length, frei = (k) => !aus.includes(k) && (k.art === 'code' ? zahl((x) => x.art === 'code') < codes : true) && !(k.art === 'detektiv' && zahl((x) => x.art === 'detektiv') >= 1) && !(k.art === 'puzzle' && zahl((x) => x.art === 'puzzle') >= 2) && !(k.art === 'wenn' && zahl((x) => x.art === 'wenn') >= 2) && !(k.art === 'bild' && zahl((x) => x.art === 'bild') >= 1) && !(k.q.art === 'begruenden' && zahl((x) => x.q.art === 'begruenden') >= 1) && !(k.q.von && aus.some((x) => x.q.id === k.q.von || x.q.von === k.q.von)) && !aus.some((x) => x.q.von === k.q.id);
  const nimm = (l) => { let b = null, bn = -Infinity; for (const k of l) if (frei(k)) { const v = k.n - 0.8 * zahl((x) => x.id === k.id) - 0.35 * zahl((x) => x.art === k.art); if (v > bn) { bn = v; b = k; } } if (b) aus.push(b); return b; };
  for (const id of ids) if (aus.length < n) nimm(kand.filter((k) => k.id === id && !/^(code|detektiv)$/.test(k.art))) ||   // Fragen entscheiden, wann ein Thema wiederkommt
    nimm(kand.filter((k) => k.id === id));
  for (let i = 0; i < codes; i++) if (aus.length <= n) nimm(kand.filter((k) => k.art === 'code'));
  while (aus.length < n && nimm(kand));
  return ordne(aus);
}
// Reihenfolge: Programmieren ans Ende, sonst nie zweimal hintereinander dasselbe Thema, wenn es anders geht
function ordne(l) {
  const code = l.filter((x) => x.art === 'code'), rest = l.filter((x) => x.art !== 'code').sort((a, b) => b.n - a.n), out = []; const auf = rest.findIndex((x) => x.art !== 'detektiv'); if (auf > 0) out.push(rest.splice(auf, 1)[0]);   // nie gleich mit dem Schwersten anfangen
  while (rest.length) { const z = out.at(-1), i = Math.max(0, rest.findIndex((x) => x.id !== z?.id && x.art !== z?.art), 0), j = rest.findIndex((x) => x.id !== z?.id); out.push(rest.splice(rest[i].id !== z?.id ? i : Math.max(0, j), 1)[0]); }
  const da = new Set(); return [...out, ...code].map((x) => { const g = x.gruende.find((y) => !da.has(y)) || x.grund; da.add(g); return { ...x, grund: g }; });   // nicht zweimal derselbe Satz, wenn es noch einen anderen guten Grund gibt
}
// Themen für eine Wiederholung: was fällig ist, das Dringendste zuerst. Ist wenig fällig, kommen die schwächsten dazu
export function themen(st, kurs, tag, max = 8) {
  const bald = kommt(st, kurs), drang = (id) => (1 - (G.abrufbar(st, id, tag) ?? 1)) * 3 + (st.k[id].s === 0 ? 0.8 : 0) + (bald.some((l) => l.v?.includes(id)) ? 0.5 : 0), da = (l) => l.filter((id) => karte(kurs).has(id)).sort((a, b) => drang(b) - drang(a));
  const f = da(S.faellige(st, tag)); if (f.length >= 3) return { ids: f.slice(0, max), frei: false };
  return { ids: [...f, ...da(Object.keys(st.k).filter((id) => !f.includes(id)))].slice(0, 6), frei: !f.length };
}
// Eingebaute Wiederholung in einer Lektion: zuerst das, was sie gleich braucht, dann Fälliges
export function vorLektion(st, kurs, A, l, { steine = [], tag, n = 3, zufall = Math.random }) {
  const g = (l.v || []).filter((id) => st.k[id] && G.seit(st, id, tag) >= 1).sort((a, b) => G.abrufbar(st, a, tag) - G.abrufbar(st, b, tag)), f = S.faellige(st, S.plusTage(tag, 1)).filter((id) => id !== l.id && !g.includes(id)), ids = [...g, ...f].slice(0, n);
  return runde(st, kurs, A, { ids, n: ids.length, codes: 0, nur: /^(ausgabe|luecke|fehler|ordnen|wahl)$/, steine, tag, zufall }).map((x) => (g.includes(x.id) ? { ...x, grund: `Weil du das gleich für „${l.t}“ brauchst.` } : x));
}
// Was ist jetzt am sinnvollsten, und warum? v = Vorschlag aus stand.js
export function naechster(st, kurs, v, tag) {
  const d = S.faellige(st, tag).length;
  if (v.art === 'lektion') {
    const w = schwacheGrundlagen(st, kurs, v.l, tag); if (w.length && st.vorab?.[v.l.id] !== tag) return { art: 'voraus', l: v.l, ids: w, grund: `„${v.l.t}“ baut darauf auf, und ${w.length === 2 ? 'beides' : 'das'} wackelt gerade.` };
    const b = (v.l.v || []).map((id) => karte(kurs).get(id)?.t).filter(Boolean); return { ...v, grund: b.length ? `Baut auf ${b.slice(0, 2).map((x) => `„${x}“`).join(' und ')} auf. ${b.length === 1 ? 'Das sitzt' : 'Beides sitzt'} noch gut genug.` : 'Hier fängt alles an.' };
  }
  const g = { test: 'Alle Lektionen des Kapitels sind geschafft.', wdh: d ? `${d === 1 ? 'Ein Thema verblasst' : `${d} Themen verblassen`} gerade, Zeit zum Auffrischen.` : 'Heute ist nichts fällig. Du arbeitest vor.', fokus: 'Da waren zuletzt die meisten Fehler.', code: 'Selbst programmieren ist der stärkste Nachweis.', buch: 'Lesen und Lektionen wechseln sich ab.' }[v.art];
  return { ...v, grund: g || '' };
}
