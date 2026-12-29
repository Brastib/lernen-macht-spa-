// Dev-Schule: Ausbildung zum Entwickler mit C#. Eigenes System, unabhängig von den Fach-Kursen (js/course.js).
//   Inhalt: tools/dev/inhalt → js/dev/kurs.json (tools/dev/bauen.py prüft alles mit dem echten Compiler)
//   Rechnung (Wiederholung, Wochenziele): js/dev/stand.js · Aufgaben: js/dev/aufgaben.js · Doku: docs/dev-schule.md
//   Der Lernstand liegt in der Datenbank (meta, 'devschule') und ist damit in jeder Sicherung.
import * as db from '../db.js';
import { h, icon, sheet, toast, confirmSheet, plural } from '../ui.js';
import { stopCsharp, laborCsharp, tippZu } from '../csharp.js';
import * as S from './stand.js';
import * as W from './wissen.js';
import * as G from './gedaechtnis.js';
import * as P from './planer.js';
import { oeffne as zeigWissen, stufenListe } from './diagnose.js';
import * as X from './fehler.js';
import * as DN from './dna.js';
import * as U from './verstehen.js';
import * as F2 from './fabrik.js';
import * as B from './buch.js';
import { openCoder } from '../code.js';
import * as V from './varianten.js';
import * as K from './boss.js';
import { bossBild, zeigeBild, BILDER } from './pixel.js';
import { minenstand } from './roboter.js';
import { TRAINING } from './roboterlevel.js';
import { auftrag } from './auftraege.js';
import { oeffneLabor, zeigSchritte, zeigReview } from './labor.js';
import { text, inline, zeilen, beispiel, schritte, aufgabe, TITEL, istCode, selbstWeiter } from './aufgaben.js';

let kurs = null, st = null, ctx = null, loesungen = {}, grund = 0, prot = null, pr = [], DK = [], VS = { warum: [], duell: [], bild: [] }, FB = { blind: [], wahl: [] };   // loesungen: eigene Lösungen je Aufgabe (meta 'devloesungen') · grund: so viele Kapitel hat die Grundausbildung
const heute = () => S.tagVon(new Date());
async function laden() {
  for (const [id, f] of [['devcss', 'dev'], ['studiocss', 'studio']]) if (!document.getElementById(id)) document.head.append(h('link', { id, rel: 'stylesheet', href: new URL(`./${f}.css`, import.meta.url).href }));
  if (!kurs) { const r = await fetch(new URL('./kurs.json', import.meta.url)); if (!r.ok) throw new Error('Kurs nicht geladen'); kurs = await r.json(); }
  const m = await db.getMeta('devschule'); st = { ...S.neuerStand(), ...(m?.stand || {}) }; S.nachtragen(st, kurs); G.nachtragen(st); grund = kurs.kapitel.findIndex((k) => k.p); loesungen = (await db.getMeta('devloesungen'))?.code || {};
  const pm = await db.getMeta('devprotokoll'); prot = pm?.p || W.ausAltem(st, kurs); if (W.ergaenze(prot, st, kurs) || (!pm && m)) await protSichern();
  if (!DK.length) DK = await fetch(new URL('./denkfehler.json', import.meta.url)).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  if (!VS.warum.length) VS = await fetch(new URL('./verstehen.json', import.meta.url)).then((r) => (r.ok ? r.json() : VS)).catch(() => VS);
  if (!pr.length) pr = await fetch(new URL('./pruefung.json', import.meta.url)).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  if (!FB.wahl.length) FB = await fetch(new URL('./fabrik.json', import.meta.url)).then((r) => (r.ok ? r.json() : FB)).catch(() => FB);
  kurs._neu = F2.mitNeuem(FB.blind, pr);
}
const sichern = () => db.putItems('meta', { id: 'devschule', stand: st, updated: Date.now() }).catch(() => toast('Konnte nicht gespeichert werden. Ist der Speicher voll?', 5000));
const protSichern = () => db.putItems('meta', { id: 'devprotokoll', p: prot, updated: Date.now() }).catch(() => {});   // eigener Eintrag: der Lernstand bleibt klein
const merk = (o) => { W.eintrag(prot, o); protSichern(); };
const setze = (el, ...k) => el.replaceChildren(...k.filter(Boolean));   // null wäre sonst als Text zu sehen
const vorschlag = () => denkDran() || P.naechster(st, kurs, S.vorschlag(st, kurs, heute(), B.dran(st, kurs, Date.now())), heute());
let profilNr = '', profilA = {};   // Wissensprofil, neu gerechnet nur, wenn etwas dazukam
const profil = () => { const n = [prot.e.length, prot.e.at(-1)?.[0], prot.e.at(-1)?.[10]].join(); if (n !== profilNr) { profilNr = n; profilA = W.profil(prot); } return profilA; };
const merkLoesung = (id, src) => { loesungen[id] = src; db.putItems('meta', { id: 'devloesungen', code: loesungen, updated: Date.now() }).catch(() => {}); };
const lekName = (id) => S.alleLektionen(kurs).find((l) => l.id === id)?.t || id;

// Kurzer Text für die Kachel in „Lernen“
export async function kachelText() {
  const m = await db.getMeta('devschule').catch(() => null), s = m?.stand;
  if (!s?.ziel) return 'C# von null bis zum Profi';
  if (!s.plan || s.plan.id !== S.montag(heute())) return 'Neue Woche, neue Ziele';
  const p = Math.round(S.erfuellt(s.plan) * 100); return p >= 100 ? 'Wochenziel geschafft' : `Wochenziel ${p} %`;
}

// ---------- Startseite ----------
export async function renderDev(c) {
  ctx = c;
  ctx.setHeader({ back: { label: 'Lernen', go: () => ctx.go({ view: 'library' }) }, title: 'Dev-Schule' });
  const view = document.getElementById('view'); view.textContent = '';
  try { await laden(); } catch (e) { view.append(h('section.empty', null, h('h2', { text: 'Der Kurs konnte nicht geladen werden' }), h('p', { text: 'Beim ersten Mal brauchst du Internet.' }))); return; }
  if (!view.isConnected || document.querySelector('.dvlauf')) return;
  if (!st.ziel) { view.append(willkommen()); return; }
  if (S.wocheNeu(st, kurs, heute())) await sichern();
  zeichne(view);
}
function zeichne(view = document.getElementById('view')) {
  if (extraNeu()) sichern();
  const alle = S.alleLektionen(kurs), n = alle.filter((l) => st.lek[l.id]).length, ser = S.serie(st);
  ctx.setHeader({ back: { label: 'Lernen', go: () => ctx.go({ view: 'library' }) }, title: 'Dev-Schule', meta: `${n} von ${alle.length} Lektionen${ser > 1 ? ` · ${ser} Wochen in Folge` : ''}`,
    actions: [ctx.btn('Merkzettel', 'memo', merkzettel), ctx.iconBtn('sliders', 'Ziel einstellen', () => zielSheet())] });
  view.replaceChildren(h('div.dv', null, wocheKarte(), ...steine(), ...(st.buch ? buchKarte() : []), ...spass(), ...verstehen(), ...fabrik(), karteKachel(), wissenKachel(), h('h2.section', { text: 'Dein Weg' }), ...weg()));
}

const ZIEL = {
  neu: (z) => ['branch', z.soll === 1 ? 'Einen neuen Schritt lernen' : `${z.soll} neue Schritte lernen`, st.plan.bis && z.ist < z.soll ? `bis „${st.plan.bis}“` : ''],
  wdh: (z) => ['redo', z.soll === 1 ? 'Einmal wiederholen' : `${z.soll}× wiederholen`, (() => { const d = S.faellige(st, heute()).length; return d ? `${plural(d, 'Thema ist', 'Themen sind')} dran` : 'gerade ist alles frisch'; })()],
  buch: (z) => { const r = B.pauseRest(st, kurs, Date.now()); return ['book', z.soll === 1 ? 'Eine Buch-Aufgabe' : `${z.soll} Buch-Aufgaben`, r ? `Pause, noch ${r} Min.` : B.durch(st, kurs) ? 'Buch geschafft' : seitenText(B.abschnitt(st, kurs))]; },
  code: (z) => ['code', z.soll === 1 ? 'Eine Aufgabe in der Werkstatt' : `${z.soll} Aufgaben in der Werkstatt`, 'selbst programmieren, ohne Erklärung'],
  fokus: (z) => ['target', `„${lekName(z.id)}“ festigen`, 'da waren zuletzt die meisten Fehler'],
};
function wocheKarte() {
  const ex = offeneExtras()[0], v0 = vorschlag(), v = ex && /lektion|test|code/.test(v0.art) ? { art: 'extra', a: ex } : v0, fertig = S.erfuellt(st.plan) >= 1, rest = 7 - S.wochentag(heute());
  const was = { extra: () => [`Extra: ${X.ARTEN[v.a][0]}`, 'Für dich eingebaut, weil es zuletzt hakte', () => extraLektion(v.a)], denk: () => [v.kurz, v.titel, () => denkRunde(v)], voraus: () => [v.ids.length === 1 ? lekName(v.ids[0]) : v.ids.slice(0, 2).map((id) => `„${lekName(id)}“`).join(' und '), 'Erst auffrischen', () => voraus(v)], lektion: () => [v.l.t, 'Nächste Lektion', () => lektion(v.l)], test: () => [`Kapitel-Test: ${kurs.kapitel[v.kap].t}`, 'Zeig, was sitzt', () => kapTest(v.kap)],
    wdh: () => ['Wiederholen', 'Gemischt aus allem, was dran ist', wiederholen], fokus: () => [`„${lekName(v.id)}“ festigen`, 'Kurz erklärt, dann üben', () => fokus(v.id)], code: () => ['Werkstatt', 'Selbst programmieren', werkstatt], buch: () => [seitenText(B.abschnitt(st, kurs)), 'Buch-Aufgabe', buchAufgabe] }[v.art]();
  const ziele = h('ul.dvziele', null, ...st.plan.ziele.map((z) => {
    const [ic, t, sub] = ZIEL[z.a](z), ok = z.ist >= z.soll;
    const fn = { neu: () => { const x = S.naechstes(st, kurs); if (!x) return; x.art === 'test' ? kapTest(x.kap) : lektion(x.l); }, wdh: wiederholen, code: werkstatt, fokus: () => fokus(z.id), buch: () => { const r = B.pauseRest(st, kurs, Date.now()); r ? toast(`Buch-Aufgaben haben noch ${r} Min. Pause.`) : buchAufgabe(); } }[z.a];
    return h('li', null, h('button.dvzielz' + (ok ? '.ok' : ''), { on: { click: fn } }, h('span.dvzic', null, icon(ok ? 'check' : ic === 'branch' ? 'book' : ic)), h('span', null, h('b', { text: t }), sub && !ok ? h('small', { text: sub }) : null),
      h('span.dvpunkte', { 'aria-label': `${Math.min(z.ist, z.soll)} von ${z.soll}` }, ...Array.from({ length: Math.min(z.soll, 12) }, (_, i) => h('i' + (i < z.ist ? '.an' : ''))))));
  }));
  return h('section.dvwoche', null,
    h('div.dvwkopf', null, h('h2', { text: fertig ? 'Wochenziel geschafft!' : 'Deine Woche' }), h('span', { text: rest === 1 ? 'letzter Tag' : `noch ${rest} Tage` })),
    h('p.dvgrund', { text: fertig ? 'Alles ab jetzt ist Bonus. Wiederholen hilft immer.' : st.plan.grund }), ziele,
    h('button.dvweiter', { on: { click: was[2] } }, h('span', null, h('small', { text: was[1] }), h('b', { text: was[0] })), icon('right')),
    v.grund ? h('p.dvweil', null, icon('target'), h('span', { text: v.grund })) : null,
    Object.keys(st.k).length ? h('button.btn.quiet.dvextra', { on: { click: () => etwasAnderes(v) } }, icon('list'), h('span', { text: 'Etwas anderes' })) : null);
}
// Der Planer schlägt vor, entscheiden darf man selbst: alle sinnvollen Möglichkeiten mit Grund
async function etwasAnderes(v) {
  const d = S.faellige(st, heute()).length, n = S.naechstes(st, kurs), sw = X.stolpersteine(st, heute(), 1)[0], lu = W.luecken(profil(), kurs.karte.flatMap((b) => b[1]), 1)[0], w = [];
  if (v.art === 'voraus') w.push([v.l.t, 'Trotzdem weiter, ohne vorher aufzufrischen', 'book', () => { (st.vorab ||= {})[v.l.id] = heute(); sichern(); lektion(v.l); }]);
  else if (n && v.art !== n.art) w.push(n.art === 'test' ? [`Kapitel-Test: ${kurs.kapitel[n.kap].t}`, 'Alle Lektionen des Kapitels sind geschafft', 'check', () => kapTest(n.kap)] : [n.l.t, 'Die nächste Lektion auf deinem Weg', 'book', () => lektion(n.l)]);
  if (v.art !== 'denk') for (const { d, e } of DN.liste(st, DK, 'ja').slice(0, 1)) w.push([`„${d.t}“`, `Denkfehler, Schritt ${e.p + 1} von 3 vorziehen`, 'target', () => denkRunde({ id: d.id, was: ['verstehen', 'anwenden', 'kontrolle'][e.p], d })]);
  if (v.art !== 'wdh') w.push(['Wiederholen', d ? `${plural(d, 'Thema ist', 'Themen sind')} dran` : 'Nichts fällig, du arbeitest vor', 'redo', wiederholen]);
  if (lu) w.push([lu.t, `Deine größte Lücke: ${W.FAEH[lu.wo]}`, 'target', () => themaUeben(lu.t, lu.leks)]);
  if (sw) w.push([sw.name, 'Da hakte es zuletzt am öftesten', 'target', () => ueben(sw.art)]);
  if (v.art !== 'code') w.push(['Werkstatt', 'Selbst programmieren, ohne Erklärung', 'code', werkstatt]);
  if (F2.bauarten(gelernt())) w.push(['Neue Aufgabe', 'Frisch gewürfelt, das Thema verrät sie nicht', 'dice', () => fabrikRunde('kombi')]);
  if (st.buch && v.art !== 'buch' && B.dran(st, kurs, Date.now())) w.push(['Buch-Aufgabe', seitenText(B.abschnitt(st, kurs)), 'book', buchAufgabe]);
  const f = await sheet('Was möchtest du machen?', (b, close) => b.append(h('div.dvbliste.dvwahlliste', null, ...w.map(([t, g, ic, fn]) => h('button', { on: { click: () => close(fn) } }, h('i', null, icon(ic)), h('span', null, h('b', { text: t }), h('small', { text: g })), icon('right')))))); if (f) f();
}
// ---------- Der Weg wächst mit: Hakt etwas richtig oft, kommt eine eigene Extra-Lektion dazu ----------
// st.extra = { Schwäche: { k: Kapitel, t: Tag, f: fertig am } }
const offeneExtras = () => Object.entries(st.extra || {}).filter(([a, e]) => !e.f && X.ARTEN[a]).map(([a]) => a);
function extraNeu() {
  let neu = false; const kap = Math.min(S.naechstes(st, kurs)?.kap ?? kurs.kapitel.length - 1, kurs.kapitel.length - 1);
  for (const s of X.stolpersteine(st, heute(), 3.5)) { const e = st.extra?.[s.art]; if (offeneExtras().length >= 2) break; if (!st.lek[X.ARTEN[s.art][1]] || (e && (!e.f || S.plusTage(e.f, 3) > heute()))) continue; (st.extra ||= {})[s.art] = { k: kap, t: heute() }; neu = true; }
  return neu;
}
function extraLektion(art) {
  const da = gelernt(), l = S.alleLektionen(kurs).find((x) => x.id === X.ARTEN[art][1]), teile = l.k.map((k, i) => ({ karte: k, titel: i ? null : `Nochmal in Ruhe: ${X.ARTEN[art][0]}` })), ohne = new Set();
  const dazu = (q, id) => { if (q && !ohne.has(q.id + q.c)) { ohne.add(q.id + q.c); ohne.add(q.id); teile.push({ q, id, hilfe: false, gezielt: art }); } };
  for (let n = 0; n < 12 && ohne.size < 6; n++) { const g = X.gezielt(st, kurs, art, da, ohne); if (g) dazu(g.q, g.id); }
  for (const typ of ['werte', 'puzzle', 'detektiv']) { const q = V.runde(st, kurs, typ, da, 1, [art])[0]; if (q?.w[0] === art) dazu(q, q.lek); }
  runde({ titel: 'Extra-Lektion', teile, ende: ({ erg, quote }) => { S.werten(st, erg, heute()); const ok = quote >= 0.6; if (ok) { st.extra[art].f = heute(); X.buche(st, [art], heute(), -3); }
    return { schlecht: !ok, titel: ok ? 'Stolperstein weggeräumt!' : 'Noch wackelig', text: ok ? 'Kommt es wieder, baut die Dev-Schule dir eine neue Extra-Lektion.' : 'Die Extra-Lektion bleibt auf deinem Weg. Versuch es ruhig morgen nochmal.', merk: l.m, nochmal: TRAINING[art] ? () => mine(art) : ok ? null : () => extraLektion(art), nochmalText: TRAINING[art] ? 'Mit dem Roboter üben' : 'Nochmal' }; } });
}
// Was gerade oft schiefgeht
function steine() {
  const s = X.stolpersteine(st, heute()).slice(0, 3); if (!s.length) return [];
  return [h('h2.section', { text: 'Deine Stolpersteine' }), h('div.dvsteine', null, ...s.map((x) => h('button', { on: { click: () => ueben(x.art) } }, h('span', null, h('b', { text: x.name }), h('span.dvkraft', { 'aria-hidden': 'true' }, h('i', { style: { width: Math.min(100, Math.round(x.p * 10)) + '%' } }))), h('small', { text: 'Gezielt üben' }), icon('right'))))];
}
// ---------- Üben mit Spaß: Mine, Studio, Bosse und die drei Knobel-Arten ----------
const gelernt = () => new Set(Object.keys(st.lek));
const schwach = () => X.stolpersteine(st, heute(), 1).map((x) => x.art);
const bossDran = () => { const n = kurs.kapitel.findIndex((k, i) => k.l.every((l) => st.lek[l.id]) && !st.boss?.[i]); return n; };
function spass() {
  const b = bossDran(), sw = X.stolpersteine(st, heute(), 1)[0], m = minenstand(st), sterne = Object.values(m.lv).reduce((a, x) => a + x, 0), erste = kurs.kapitel[0].l[0].t;
  const gross = (bild, t, sub, fn, an = true) => h('button.dvgross', { disabled: !an, on: { click: fn } }, h('span.dvgbild', null, zeigeBild(bild, 64)), h('span', null, h('b', { text: t }), h('small', { text: sub })));
  const klein = (typ, ic, sub) => { const da = V.runde(st, kurs, typ, gelernt(), 1, []).length > 0; return h('button.dvknobel', { disabled: !da, on: { click: () => knobeln(typ) } }, icon(ic), h('span', null, h('b', { text: TITEL[typ] }), h('small', { text: da ? sub : `Ab Lektion „${erste}“ und ein paar weiteren` }))); };
  return [h('h2.section', { text: 'Üben mit Spaß' }), h('div.dvspass', null,
    gross(BILDER.robo, 'Roboter-Mine', sterne ? `${sterne} Sterne, ${m.erz} Erz` : 'Steuere einen Roboter mit echtem C#', () => mine()),
    gross(BILDER.held, 'Spiele-Studio', 'Mal eigene Figuren und bau dein 2D-Spiel, wie in Unity', () => studio()),
    gross(bossBild(b < 0 ? 0 : b), b < 0 ? 'Bosskampf' : `Boss: ${K.BOSSE[b][0]}`, b < 0 ? (Object.keys(st.boss || {}).length ? `${Object.keys(st.boss).length} von ${kurs.kapitel.length} besiegt. Der nächste wartet am Kapitelende` : 'Wartet, sobald du alle Lektionen von Kapitel 1 hast') : `Kapitel ${b + 1} ist reif für den Kampf`, () => bossKampf(b), b >= 0)),
    h('div.dvknobels', null, klein('puzzle', 'pairs', 'Zeilen sortieren, falsche aussortieren'), klein('werte', 'calc', 'Trag ein, was in den Variablen steht'), klein('detektiv', 'search', sw ? `Zuletzt knifflig: ${sw.name}` : 'Finde den Bug und reparier ihn'), h('button.dvknobel', { on: { click: () => oeffneLabor({ zu: () => zeichne() }) } }, icon('atom'), h('span', null, h('b', { text: 'Labor' }), h('small', { text: 'Deinen Code zerlegen, durchsehen, messen' }))), h('button.dvknobel', { on: { click: sandbox } }, icon('code'), h('span', null, h('b', { text: 'Sandbox' }), h('small', { text: 'Frei ausprobieren, mit Spicker' }))))];
}
// ---------- Verstehen: vorhersagen, erklären, unterscheiden (Rechnung: verstehen.js, Inhalte: verstehen.json) ----------
const loesbar = () => S.alleLektionen(kurs).flatMap((l) => l.q.filter((q) => q.a === 'code' && loesungen[q.id]).map((q) => ({ q, l })));
function verstehen() {
  if (!Object.keys(st.lek).length) return [];
  const zahl = (art, l) => { const o = U.offen(st, l); return o.length ? `${U.geschafft(st, art, o)} von ${o.length} geschafft` : null; }, kopf = U.kopfListe(st, kurs, heute()), eigene = loesbar().length;
  const klein = (t, ic, sub, da, fn) => h('button.dvknobel', { disabled: !da, on: { click: fn } }, icon(ic), h('span', null, h('b', { text: t }), h('small', { text: da ? sub : 'Kommt nach den nächsten Lektionen' })));
  return [h('h2.section', { text: 'Wirklich verstehen' }), h('div.dvknobels', null,
    klein('Was wäre, wenn?', 'swap', 'Sag voraus, was eine Änderung bewirkt', wennListe(1).length, wennRunde), klein('Speicherbild', 'blocks', `Stack, Heap und Pfeile. ${zahl('bild', VS.bild)}`, U.offen(st, VS.bild).length, bildRunde),
    klein('Warum-Kette', 'speak', `Frag dich zum Grund durch. ${zahl('warum', VS.warum)}`, U.offen(st, VS.warum).length, () => warumRunde()), klein('Begriffs-Duell', 'sword', `Zwei, die man leicht verwechselt. ${zahl('duell', VS.duell)}`, U.offen(st, VS.duell).length, () => duellRunde()),
    klein('Aus dem Kopf', 'edit', kopf[0]?.reif ? 'Ein altes Programm nochmal, ganz ohne Hilfe' : 'Ein Programm nochmal, ganz ohne Hilfe', kopf.length, kopfRunde), klein('Erklär deinen Code', 'mic', 'Drei Fragen zu deinem eigenen Programm', eigene, () => meinRunde()))];
}
const wennListe = (n) => { const l = S.alleLektionen(kurs).filter((x) => st.lek[x.id]).map((x) => [st.k[x.id]?.f || '', Math.random(), x]).sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]).slice(0, n === 1 ? 999 : 40), out = []; for (const [, , x] of l) { const q = U.wenn(st, x, { n: 1 })[0]; if (q) out.push(q); if (out.length >= n) break; } return out; };
const vTeil = (q) => ({ q, id: q.lek, hilfe: false });
function wennRunde() {
  const qs = wennListe(5); if (!qs.length) { toast('Dazu gibt es Aufgaben nach den nächsten Lektionen.'); return; }
  runde({ titel: 'Was wäre, wenn?', teile: qs.map(vTeil), ende: ({ quote }) => ({ titel: quote >= 0.8 ? 'Gut vorhergesagt!' : 'Wieder etwas klarer', text: quote >= 0.8 ? '' : 'Ändere die Beispiele ruhig selbst und schau, was passiert.', nochmal: wennRunde, nochmalText: 'Noch eine Runde' }) });
}
function bildRunde() {
  const d = U.naechstes(st, 'bild', VS.bild); if (!d) return;
  runde({ titel: 'Speicherbild', teile: [vTeil(U.bildAufgabe(d))], ende: ({ quote }) => { U.merke(st, 'bild', d.id, heute(), quote === 1 ? 1 : 0, 1); return { titel: quote === 1 ? 'Alles richtig vorhergesagt!' : 'Jetzt siehst du es', merk: d.e, ohneQuote: true, nochmal: bildRunde, nochmalText: 'Noch ein Speicherbild' }; } });
}
function warumRunde(d = U.naechstes(st, 'warum', VS.warum)) {
  if (!d) return;
  runde({ titel: 'Warum-Kette', teile: [...d.q.map((q, n) => ({ ...vTeil({ ...q, id: `warum.${d.id}.${n}`, lek: d.lek, erzeugt: true }), kette: [n + 1, d.q.length + 1, d.t] })), { worte: d }], ende: ({ richtig, falsch }) => { U.merke(st, 'warum', d.id, heute(), richtig, richtig + falsch); return { titel: 'Der Sache auf den Grund gegangen!', nochmal: () => warumRunde(), nochmalText: 'Nächste Warum-Kette' }; } });
}
function duellRunde(d = U.naechstes(st, 'duell', VS.duell)) {
  if (!d) return;
  runde({ titel: 'Begriffs-Duell', teile: [vTeil({ a: 'zuordnen', f: `\`${d.a}\` oder \`${d.b}\`: Was passt wozu?`, A: d.a, B: d.b, faelle: d.f, w: d.q.w, e: d.k, id: `duell.${d.id}`, lek: d.lek, erzeugt: true }), vTeil({ ...d.q, id: `duell.${d.id}.p`, lek: d.lek, erzeugt: true })], ende: ({ quote, code }) => { U.merke(st, 'duell', d.id, heute(), Math.round(quote * 2), 2); return { titel: quote === 1 ? 'Klar unterschieden!' : 'Der Unterschied sitzt bald', merk: d.k, woche: code.size > 0 && S.zaehle(st, 'code'), nochmal: () => duellRunde(), nochmalText: 'Nächstes Duell' }; } });
}
function kopfRunde() {
  const l = U.kopfListe(st, kurs, heute()), x = l.filter((y) => y.reif === l[0]?.reif && y.n === l[0]?.n).slice(0, 5).sort(() => Math.random() - 0.5)[0]; if (!x) return; const n = Math.round((Date.parse(heute()) - Date.parse(x.t)) / 864e5);
  runde({ titel: 'Aus dem Kopf', teile: [{ q: U.kopfAufgabe(x), id: x.lek, hilfe: false, grund: n ? `Zuletzt gelöst ${n === 1 ? 'gestern' : `vor ${n} Tagen`}, in „${lekName(x.lek)}“.` : `Heute schon gelöst, in „${lekName(x.lek)}“. Mit ein paar Tagen Abstand bringt es noch mehr.` }], ende: ({ code }) => code.size ? { titel: 'Aus dem Kopf geschafft!', text: 'Ohne Vorlage, ohne Tipp. Das ist der stärkste Nachweis.', ohneQuote: true, woche: S.zaehle(st, 'code'), nochmal: kopfRunde, nochmalText: 'Noch eins' } : { schlecht: true, titel: 'Diesmal nicht', text: 'Das Thema kommt in den nächsten Wiederholungen dran.', ohneQuote: true, nochmal: kopfRunde, nochmalText: 'Ein anderes versuchen' } });
}
// Fragen zum eigenen Programm: Das Labor lässt es laufen und kennt danach jeden Schritt
async function fragenZu(src, q, lek) { const r = await laborCsharp('Schritte', src, 20000, q.t[0].ein); return r.art !== 'ok' || r.absturz || r.schritte.length < 3 ? [] : U.meinFragen(src, r, { mehr: q.t.slice(1).map((t) => [t.ein, t.aus]), lek, w: q.w, id: q.id }); }
async function meinRunde() {
  const l = loesbar().map((x) => [st.vs?.[`mein.${x.q.id}`]?.[0] || '', Math.random(), x]).sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]); toast('Dein Programm wird untersucht …');
  for (const [, , { q, l: le }] of l.slice(0, 5)) { const fr = await fragenZu(loesungen[q.id], q, le.id); if (document.querySelector('.dvlauf') || !document.querySelector('.dv')) return; if (fr.length < 2) { U.merke(st, 'mein', q.id, heute(), 0, 0); continue; }
    runde({ titel: 'Erklär deinen Code', teile: [{ titel: `Dein Programm aus „${le.t}“`, karte: [['p', q.f.split('\n')[0]], ['c', loesungen[q.id]], ['p', 'Lies es nochmal in Ruhe. Gleich kommen Fragen dazu.']] }, ...fr.map(vTeil)], ende: ({ quote, richtig, falsch }) => { U.merke(st, 'mein', q.id, heute(), richtig, richtig + falsch); return { titel: quote === 1 ? 'Du weißt, was du da tust!' : 'Gut nachgedacht!', text: quote === 1 ? '' : 'Lass das Programm im Labor Schritt für Schritt laufen, dann wird es klar.', nochmal: meinRunde, nochmalText: 'Ein anderes Programm' }; } }); return; }
  toast('Gerade findet sich kein passendes Programm. Lös erst noch ein paar Aufgaben.');
}
// ---------- Aufgaben-Fabrik: immer neue Aufgaben, die man noch nie gesehen hat (Rechnung: fabrik.js, Inhalte: fabrik.json) ----------
function fabrik() {
  if (!Object.keys(st.lek).length) return []; const viele = F2.bauarten(gelernt()), offen = F2.blindOffen(st, FB.blind), neu = offen.filter((d) => !st.vs?.[`blind.${d.id}`]).length;
  const klein = (t, ic, sub, da, fn) => h('button.dvknobel', { disabled: !da, on: { click: fn } }, icon(ic), h('span', null, h('b', { text: t }), h('small', { text: da ? sub : 'Kommt nach den nächsten Lektionen' })));
  return [h('h2.section', { text: 'Aufgaben-Fabrik' }), h('div.dvknobels', null,
    klein('Neue Aufgabe', 'dice', viele > 1 ? `Frisch gewürfelt, aus ${viele} Bauarten` : 'Frisch gewürfelt', viele, () => fabrikRunde('kombi')), klein('Blind Coding', 'eye', neu ? `Nur ein Auftrag, geheime Tests. ${neu === 1 ? 'Einer wartet' : `${neu} warten`}` : 'Nur ein Auftrag, geheime Tests', offen.length || viele, () => fabrikRunde('blind')),
    klein('Rückwärts', 'rotate', 'Du siehst nur Beispiele. Finde die Regel', viele, () => fabrikRunde('rueck')), klein('Begründen', 'speak', 'Entscheide dich und sag, warum', begrListe(1).length, begrRunde))];
}
// Lieber ein Thema, dem noch eine ganz neue Aufgabe fehlt
function fabrikAufgabe(art, mit = null) {
  if (art === 'blind') { const d = F2.blindNaechste(st, mit ? FB.blind.filter((x) => x.lek.slice(0, 3).includes(mit)) : FB.blind); if (d && (!st.vs?.[`blind.${d.id}`] || Math.random() < 0.4)) return F2.blindAufgabe(d); }
  const A = profil(), will = mit ? [mit] : Object.keys(st.lek).filter((id) => kurs._neu.has(id) && P.stufeVon(kurs, A, [id]).fehlt.includes('neu')).sort(() => Math.random() - 0.5).slice(0, 3);
  for (const id of will) { const q = F2.neu(st, kurs, { art, mit: id }); if (q) return q; } return mit ? null : F2.neu(st, kurs, { art });
}
const fTeil = (art) => { const q = fabrikAufgabe(art); return q ? { q, id: q.lek, hilfe: false, ersatz: () => fTeil(art) } : null; };
function fabrikRunde(art) {
  const t = fTeil(art); if (!t) { toast('Dazu gibt es Aufgaben nach den nächsten Lektionen.'); return; }
  runde({ titel: TITEL[art], teile: [t], ende: ({ code, quote }) => code.size ? { titel: quote === 1 ? { kombi: 'Neu und trotzdem gelöst!', blind: 'Blind gelöst!', rueck: 'Regel gefunden!' }[art] : 'Es läuft!', text: quote === 1 ? 'Diese Aufgabe kanntest du nicht. Auswendig gelernt sein kann das also nicht.' : 'Mit Lösung zählt es noch nicht als Nachweis. Die nächste schaffst du allein.', ohneQuote: true, woche: S.zaehle(st, 'code'), nochmal: () => fabrikRunde(art), nochmalText: 'Noch eine' } : { schlecht: true, titel: 'Diesmal nicht', text: 'Kein Problem, die nächste ist wieder eine andere.', ohneQuote: true, nochmal: () => fabrikRunde(art), nochmalText: 'Eine andere' } });
}
// Entscheidungen begründen: zuerst Themen, denen genau das zu Stufe 4 fehlt, dann was am längsten her ist
function begrListe(n) {
  const l = S.alleLektionen(kurs).filter((x) => st.lek[x.id]).sort(() => Math.random() - 0.5), out = [], da = new Set(); if (n === 1) { for (const x of l) if (F2.begruendungen(st, kurs, FB.wahl, x.id).length) return [1]; return []; }
  const A = profil(), wert = (x) => (A[x.id]?.nw?.b ? 2 : P.stufeVon(kurs, A, [x.id]).stufe >= 3 ? 0 : 1);
  for (const [, x] of l.map((x) => [wert(x), x]).sort((a, b) => a[0] - b[0])) { const q = F2.begruendungen(st, kurs, FB.wahl, x.id).filter((y) => !da.has(y.id)).sort((a, b) => (st.vs?.[a.id]?.[0] || '').localeCompare(st.vs?.[b.id]?.[0] || '') || Math.random() - 0.5)[0]; if (q) { da.add(q.id); out.push([st.vs?.[q.id]?.[0] || '', q]); } if (out.length >= 30) break; }
  const reif = (q) => (q.a === 'begruenden' ? 0 : 1); return out.sort((a, b) => a[0].localeCompare(b[0]) || reif(a[1]) - reif(b[1])).slice(0, n).map((x) => x[1]);
}
function begrRunde() {
  const qs = begrListe(3); if (!qs.length) { toast('Dazu gibt es Aufgaben nach den nächsten Lektionen.'); return; }
  runde({ titel: 'Begründen', teile: qs.map(vTeil), ende: ({ quote }) => ({ titel: quote === 1 ? 'Gut begründet!' : 'Gut nachgedacht!', text: quote === 1 ? '' : 'Das Richtige zu wählen ist das eine. Zu wissen, warum, macht den Profi aus.', nochmal: begrRunde, nochmalText: 'Noch eine Runde' }) });
}
// „Aufgabe unklar?“: Diese Bauart kommt nicht mehr, und es gibt sofort eine andere
async function unklarSheet() {
  const n = Object.keys(st.unklar || {}).length;
  return sheet('Aufgabe unklar?', (b, close) => b.append(h('p', { text: 'Dann liegt es an der Aufgabe, nicht an dir. Sie zählt nicht, und so eine kommt nicht mehr.' }), h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close('weg') } }, h('span', { text: 'Weg damit, gib mir eine andere' })), n ? h('button.btn', { on: { click: () => { st.unklar = {}; sichern(); toast('Alle Arten sind wieder dabei.'); close(); } } }, h('span', { text: `Aussortierte wieder zulassen (${n})` })) : null)));
}
// Studio öffnen, auf Wunsch gleich mit dem Auftrag zu einer Lektion
function studio(id = null) {
  import('./studio.js').then((q) => q.oeffneStudio({ fehler: studioFehler, zu: () => { if (!document.querySelector('.dvlauf')) zeichne(); }, auftrag: id, fertig: st.au ||= {}, gelernt: gelernt(), geschafft: async (a) => {
    if (st.au[a]) return; st.au[a] = heute(); S.geschrieben(st, a + '.au', heute()); merk({ lek: a, art: 'auftrag', erg: 1, ort: 'a' }); const t = st.tage[heute()] || (st.tage[heute()] = { r: 0, f: 0, min: 0 }); t.r++; if (S.zaehle(st, 'code')) toast('Damit ist dein Wochenziel geschafft!'); await sichern();
  } })).catch(() => toast('Das Studio konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.', 5000));
}
async function mine(art = null) { const R = await import('./roboter.js'); R.oeffneMine({ st, heute, sichern, zu: () => zeichne(), zeit: (min) => { const t = st.tage[heute()] || (st.tage[heute()] = { r: 0, f: 0, min: 0 }); t.min += min; }, geschafft: () => { const t = st.tage[heute()] || (st.tage[heute()] = { r: 0, f: 0, min: 0 }); t.r++; if (S.zaehle(st, 'code')) toast('Damit ist dein Wochenziel geschafft!'); } }, art); }
// Fehler aus dem Spiele-Studio zählen genauso wie die aus Aufgaben
function studioFehler(liste, src) { X.buche(st, liste[0] === 'schleife' ? ['schleife'] : X.ausCode(liste, src, ['klasse']), heute()); sichern(); }
function knobeln(typ) {
  const qs = V.runde(st, kurs, typ, gelernt(), typ === 'detektiv' ? 4 : 5, schwach()); if (!qs.length) { toast('Dazu gibt es Aufgaben nach den nächsten Lektionen.'); return; }
  runde({ titel: TITEL[typ], teile: qs.map((q) => ({ q, id: q.lek, hilfe: false })), ende: ({ quote, code }) => ({ titel: quote >= 0.8 ? 'Stark geknobelt!' : 'Gut geknobelt!', text: quote >= 0.8 ? '' : 'Was schiefging, kommt in den nächsten Runden wieder dran.', woche: code.size > 0 && S.zaehle(st, 'code'), nochmal: () => knobeln(typ), nochmalText: 'Noch eine Runde' }) });
}
function bossKampf(n) {
  const teile = K.aufgaben(st, kurs, n, schwach()).map((x) => ({ ...x, hilfe: false })), a = K.arena(n), neu = !st.boss?.[n]; if (teile.length < 5) { toast('Dieser Boss schläft noch.'); return; }
  runde({ titel: `Kapitel ${n + 1}`, teile, kampf: a, ende: ({ erg }) => {
    S.werten(st, erg, heute()); const hakt = Object.entries(erg).filter(([, e]) => e[1]).map(([id]) => lekName(id));
    if (!a.besiegt) return { schlecht: true, titel: `${a.name} hat gewonnen`, text: `Er hat noch ${Math.max(1, a.hp)} Kraft. ${hakt.length ? `Frisch kurz auf: ${hakt.slice(0, 3).join(', ')}.` : ''}`, nochmal: () => bossKampf(n), nochmalText: 'Nochmal kämpfen' };
    (st.boss ||= {})[n] = st.boss?.[n] || heute(); if (neu) minenstand(st).erz += 5; return { titel: `${a.name} ist besiegt!`, text: `${a.herzen === K.LEBEN ? 'Ohne einen Kratzer! ' : ''}${neu ? 'Du bekommst 5 Erz für die Roboter-Mine.' : ''}` };
  } });
}
// Sandbox: freier Editor mit Spicker (alle gelernten Regeln). Ein eigenes Projekt im Code-Bereich, dort liegt es auch später.
async function sandbox() {
  let p = (await db.listCode()).find((x) => x.sandbox && x.lang === 'csharp');
  if (!p) [p] = await db.putItems('code', [{ title: 'Sandbox', lang: 'csharp', sandbox: true, code: '// Hier kannst du alles ausprobieren. Der Spicker oben hilft dir.\nConsole.WriteLine("Los geht\'s!");\n', updated: Date.now() }]);
  openCoder(p, { onClose: () => zeichne() });
}
// ---------- Das Buch dazu ----------
const buchOrt = (l) => (l?.b ? `Kapitel ${l.b[0]}${l.b[1] ? `, ab Seite ${l.b[1]}` : ''}` : '');
const imBuch = (nr) => S.alleLektionen(kurs).filter((l) => l.b?.[0] === nr);
const seitenText = (a) => (a ? `Kapitel ${a.kap}, Seite ${a.von} bis ${a.bis}` : 'Buch geschafft');
let takt = 0;
function buchKarte() {
  const a = B.abschnitt(st, kurs), rest = B.pauseRest(st, kurs, Date.now()), b = B.lesestand(st, kurs), n = S.naechstes(st, kurs)?.l;
  const el = h('section.dvbuch', null, h('div.dvbkopf', null, icon('book'), h('div', null, h('h2', { text: 'Dein Buch' }), h('p', { text: !a ? 'Du hast es ganz gelesen. Stark!' : rest ? `Pause: noch ${rest} Min. keine Buch-Aufgaben` : `${seitenText(a)}, danach etwa ${B.fragenZahl(st, kurs)} Fragen` }), !rest && a && b.grund ? h('small', { text: b.grund }) : null)),
    h('div.dvbleiste', null, a && !rest ? h('button.btn.primary', { on: { click: buchAufgabe } }, icon('book'), h('span', { text: 'Buch-Aufgabe starten' })) : null,
      !a ? null : rest ? h('button.btn', { on: { click: async () => { B.pauseEnde(st, kurs); await sichern(); zeichne(); } } }, icon('play'), h('span', { text: 'Pause beenden' })) : pauseKnopf(() => zeichne()),
      h('button.btn', { on: { click: buchSheet } }, icon('list'), h('span', { text: 'Kapitel' }))),
    n?.b ? h('p.calm', { text: `Zur nächsten Lektion „${n.t}“ passt ${buchOrt(n)}.` }) : null);
  // Minuten herunterzählen und nach der Pause von selbst wieder freigeben
  clearInterval(takt); if (rest) takt = setInterval(() => { if (!el.isConnected) { clearInterval(takt); return; } if (!document.querySelector('.dvlauf, .dlgscrim')) zeichne(); }, 20000);
  return [el];
}
const pauseKnopf = (danach) => h('button.btn', { on: { click: async () => { B.pausieren(st, kurs, Date.now()); await sichern(); toast(`${B.PAUSE_MIN} Minuten keine Buch-Aufgaben.`); danach(); } } }, icon('pause'), h('span', { text: `${B.PAUSE_MIN} Min. keine Buch-Aufgaben` }));
// Lesen, dann Fragen. Wie viele Seiten und Fragen, hängt vom Fortschritt ab (buch.js).
function buchAufgabe() {
  const a = B.abschnitt(st, kurs); if (!a) { toast('Du hast das Buch schon ganz gelesen.'); return; }
  const n = B.fragenZahl(st, kurs), t = B.themen(st, kurs, a), hier = S.waehle(st, kurs, t.hier, n), alt = hier.length < n ? S.waehle(st, kurs, t.frueher.slice(0, 6), Math.min(n - hier.length, 3)) : [];
  runde({ titel: 'Buch-Aufgabe', teile: [{ lesen: a, fragen: hier.length + alt.length }, ...hier.map((q) => frageTeil(q, false, !st.lek[S.lekVon(q.id)])), ...alt.map((q) => frageTeil(q))], ende: ({ erg, quote }) => {
    S.werten(st, erg, heute()); const grund = B.fertig(st, kurs, a, quote, hier.length + alt.length), w = S.zaehle(st, 'buch');
    return { titel: quote >= 0.6 ? 'Gelesen und verstanden!' : 'Gelesen!', text: grund, woche: w };
  } });
}
async function buchSheet() {
  const b = kurs.buch, nr = await sheet('Dein Buch', (body, close) => {
    const f = h('input.field', { type: 'number', inputMode: 'numeric', min: String(b.kap[0][2]), max: String(b.ende), value: String(Math.min(b.ende, B.lesestand(st, kurs).s)), 'aria-label': 'Nächste Seite' });
    const setze2 = () => { if (B.setzeSeite(st, kurs, Number(f.value))) close('seite'); else toast(`Bitte eine Seite von ${b.kap[0][2]} bis ${b.ende}.`); };
    f.addEventListener('keydown', (e) => { if (e.key === 'Enter') setze2(); });
    body.append(h('p.calm', { text: `${b.titel} (${b.autor}, ${b.auflage})` }), h('div.dvseite', null, h('label', null, h('span', { text: 'Ich lese weiter ab Seite' }), f), h('button.btn', { on: { click: setze2 } }, h('span', { text: 'Übernehmen' }))),
      h('p.calm', { text: 'Oder tipp ein Kapitel an, das du gelesen hast, und übe es.' }), h('div.dvbliste.dvkarte', null, ...b.kap.map(([k, t, s], i) => {
      const ls = imBuch(k), da = ls.filter((l) => st.lek[l.id]).length, gelesen = B.lesestand(st, kurs).s > B.kapEnde(kurs, i);
      return h('button' + (gelesen ? '.fertig' : ''), { disabled: !ls.length, on: { click: () => close(k) } }, h('i', null, gelesen ? icon('check') : String(k)), h('span', null, h('b', { text: gelesen ? `${k}. ${t}` : t }), h('small', { text: `Seite ${s} bis ${B.kapEnde(kurs, i)}` })), h('small', { text: ls.length ? `${da} von ${ls.length} gelernt` : 'nur im Buch' }));
    })));
  }, { wide: true });
  if (nr === 'seite') { await sichern(); zeichne(); return; }
  if (nr) buchKapitel(nr);
}
async function buchKapitel(nr) {
  const ls = imBuch(nr), k = kurs.buch.kap.find((x) => x[0] === nr), offen = S.naechstes(st, kurs)?.l?.id;
  const w = await sheet(`Buch-Kapitel ${nr}: ${k[1]}`, (body, close) => {
    body.append(h('h4', { text: 'Dazu gibt es hier' }), h('div.dvbliste', null, ...ls.map((l) => h('button' + (st.lek[l.id] ? '.fertig' : ''), { disabled: !st.lek[l.id] && l.id !== offen, on: { click: () => close(l) } }, h('i', null, st.lek[l.id] ? icon('check') : '·'), h('span', null, h('b', { text: l.t }), h('small', { text: l.b[1] ? `im Buch ab Seite ${l.b[1]}` : 'im ganzen Kapitel' })), h('small', { text: st.lek[l.id] ? '' : l.id === offen ? 'jetzt dran' : `kommt in Kapitel ${l.kap + 1}` })))),
      h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close('quiz') } }, icon('target'), h('span', { text: 'Gelesen! Fragen dazu' }))));
  });
  if (w === 'quiz') runde({ titel: `Buch-Kapitel ${nr}`, teile: S.waehle(st, kurs, ls.map((l) => l.id), B.fragenZahl(st, kurs) + 2).map((q) => frageTeil(q, false, true)), ende: ({ erg, quote }) => { S.werten(st, erg, heute()); return { titel: quote >= 0.8 ? 'Gut gelesen!' : 'Gelesen und geübt!', text: quote >= 0.8 ? '' : 'Die Lektionen dazu erklären es nochmal anders.' }; } });
  else if (w) lektion(w);
}
// Der Weg sieht aus wie ein Git-Verlauf: jede Lektion ein Commit, jedes Kapitel endet mit einem Test
// Erst die Grundausbildung der Reihe nach, dann Vertiefungen, die man sich aussuchen kann, sobald ihre Voraussetzungen geschafft sind
const kapListe = (ns) => { const t = ns.map((n) => n + 1).sort((a, b) => a - b); return t.length > 1 ? `${t.slice(0, -1).join(', ')} und ${t[t.length - 1]}` : String(t[0]); };
const STUFE = ['wackelt', 'frisch', 'gelernt', 'gut', 'sicher', 'sitzt', 'sitzt'];
function weg() {
  const nx = S.naechstes(st, kurs), basis = h('div.dvweg'), tief = h('div.dvweg');
  kurs.kapitel.forEach((k, i) => {
    const offen = S.kapOffen(st, kurs, i), fertig = S.kapFertig(st, kurs, i), da = k.l.filter((l) => st.lek[l.id]).length, akt = nx?.kap === i, hier = offen ? S.schrittIn(st, kurs, i) : null;
    const kr = Math.round(S.kapStaerke(st, k) * 100), fehlt = S.brauchtNoch(st, kurs, i);
    const d = h('details.dvkap' + (fertig ? '.fertig' : offen ? '.offen' : '.zu'), { open: akt },
      h('summary', null, h('span.dvnr', null, fertig ? icon('check') : String(i + 1)), h('span.dvkt', null, h('b', { text: k.t }), h('small', { text: k.p && !offen ? `Braucht Kapitel ${kapListe(fehlt)}` : k.u })), h('span.dvkz', null, fertig ? h('span.dvkraft', { title: `Sitzt zu ${kr} %`, 'aria-label': `Sitzt zu ${kr} %` }, h('i', { style: { width: kr + '%' } })) : h('small', { text: offen ? `${da}/${k.l.length}` : '' }), icon('chev-down'))));
    const l = h('ol.dvcommits');
    k.l.forEach((x) => {
      const done = !!st.lek[x.id], jetzt = hier?.art === 'lektion' && hier.l.id === x.id, darf = done || jetzt, dran = st.k[x.id]?.f <= heute(), s2 = st.k[x.id]?.s ?? 1, ohne = !st.g?.[x.id] && (S.istProjekt(x.id) || s2 >= S.OHNE_CODE);
      l.append(h('li' + (done ? '.done' : jetzt ? '.jetzt' : ''), null, h('button', { disabled: !darf, on: { click: () => (done ? lekSheet(x) : lektion(x)) } }, h('span', { text: x.t }), done && ohne ? h('small.dran', { text: 'Code offen' }) : done && !S.istProjekt(x.id) ? h('small' + (dran ? '.dran' : ''), { text: dran ? 'auffrischen' : STUFE[s2] }) : jetzt ? h('small.dran', { text: akt ? 'jetzt' : 'offen' }) : null)));
    });
    for (const [a, e] of Object.entries(st.extra || {})) if (e.k === i && X.ARTEN[a]) l.append(h('li.extra' + (e.f ? '.done' : '.jetzt'), null, h('button', { on: { click: () => extraLektion(a) } }, h('span', { text: `Extra: ${X.ARTEN[a][0]}` }), h('small' + (e.f ? '' : '.dran'), { text: e.f ? 'geschafft' : 'für dich' }))));
    const tj = hier?.art === 'test';
    const bd = k.l.every((x) => st.lek[x.id]), bs = !!st.boss?.[i];
    l.append(h('li.test' + (st.test[i] ? '.done' : tj ? '.jetzt' : ''), null, h('button', { disabled: !tj && !st.test[i], on: { click: () => kapTest(i) } }, h('span', { text: `Test zu Kapitel ${i + 1}` }), tj ? h('small.dran', { text: akt ? 'jetzt' : 'offen' }) : null)), h('li.dvboss' + (bs ? '.done' : bd ? '.jetzt' : ''), null, h('button', { disabled: !bd, on: { click: () => bossKampf(i) } }, h('span', { text: bd || bs ? `Boss: ${K.BOSSE[i][0]}` : 'Boss' }), bs ? h('small', { text: 'besiegt' }) : bd ? h('small.dran', { text: 'bereit' }) : null)));
    d.append(l);
    const knoepfe = h('div.dvkapknopf');
    if (k.p && offen && !fertig && !akt) knoepfe.append(h('button.btn.small', { on: { click: async () => { st.kap = i; if (st.plan) S.wocheNeu(st, kurs, heute(), true); await sichern(); zeichne(); toast(`Ab jetzt geht es mit „${k.t}“ weiter.`); } } }, icon('right'), h('span', { text: 'Hier weitermachen' })));
    if (!fertig && (offen || i > 0) && !tj) knoepfe.append(h('button.btn.small.quiet.dvabk', { on: { click: () => abkuerzung(i) } }, icon('bolt'), h('span', { text: offen ? 'Kann ich schon: Kapitel per Test überspringen' : 'Bis hierhin überspringen (Test)' })));
    if (knoepfe.childElementCount) d.append(knoepfe);
    (k.p ? tief : basis).append(d);
  });
  const alleBasis = kurs.kapitel.slice(0, grund).every((_, i) => S.kapFertig(st, kurs, i));   // geschafft: zugeklappt, damit die Vertiefungen oben stehen
  return [h('details.dvbasis', { open: !alleBasis }, h('summary', null, h('span', { text: alleBasis ? `Grundausbildung geschafft: Kapitel 1 bis ${grund}` : `Grundausbildung: Kapitel 1 bis ${grund}, eins nach dem anderen` }), icon('chev-down')), basis), h('h2.section', { text: 'Vertiefungen' }), h('p.calm', { text: 'Hier wirst du in jedem Bereich zum Profi. Such dir aus, womit du weitermachst, sobald ein Kapitel offen ist.' }), tief];
}
// ---------- Themenkarte: alle Themen auf einen Blick, gefärbt nach dem, was man schon kann ----------
// 0 kommt noch · 1 gelernt, noch kein Nachweis · 2 Wissen · 3 Verständnis · 4 Anwendung · 5 Meisterschaft (Nachweise: wissen.js, stufe)
const themaStand = (ids) => P.stufeVon(kurs, profil(), ids);
const themaStufe = (ids) => (ids.some((id) => st.lek[id]) ? 1 + themaStand(ids).stufe : 0);
const TSTUFE = ['kommt noch', 'gelernt', ...W.STUFEN.slice(1)], TALLE = [5, 4, 3, 2, 1, 0];
const themenZahl = () => { const z = TSTUFE.map(() => 0); for (const t of kurs.karte.flatMap((b) => b[1])) z[themaStufe(t[1])]++; return z; };
const themenBalken = (z) => h('div.tkbalken', { role: 'img', 'aria-label': TSTUFE.map((t, i) => `${z[i]} ${t}`).join(', ') }, ...TALLE.filter((i) => z[i]).map((i) => h('i.tk' + i, { style: { flexGrow: String(z[i]) } })));
function karteKachel() { const z = themenZahl(), n = z.reduce((a, b) => a + b, 0); return h('button.dvtk', { on: { click: themenkarte } }, h('span', null, h('b', { text: 'Themenkarte' }), h('small', { text: z[0] < n ? `${n - z[0]} von ${n} Themen gelernt, ${z[4] + z[5]} ab Stufe 3` : `${n} Themen, vom ersten Befehl bis zur eigenen Engine` })), icon('right'), themenBalken(z)); }
// ---------- Mein Wissen: was gemessen wurde und was die App daraus schätzt ----------
function wissenKachel() {
  const dran = W.pruefungDran(st, pr, heute()), l = W.luecken(profil(), kurs.karte.flatMap((b) => b[1]), 1)[0];
  return h('button.dvtk', { on: { click: wissen } }, h('span', null, h('b', { text: 'Mein Wissen' }), h('small', { text: dran ? (st.sp?.length ? 'Die nächste Standortprüfung ist dran' : 'Neu: Startprüfung, wo stehst du wirklich?') : l ? `Größte Lücke: ${l.t}` : 'Was du kannst, was wackelt und ob dein Gefühl stimmt' })), icon('right'));
}
function wissen() { zeigWissen({ st, kurs, A: profil(), P: prot, DK, ueben: themaUeben, denk: (d, was) => denkRunde({ id: d.id, was, d }), pr, heute: heute(), lektion, blatt: lekSheet, pruefung: standortPruefung, schalter: (an) => { st.sicherAus = !an; sichern(); }, zu: () => zeichne() }); }
// Prüfung mit eigenen Aufgaben, ohne Tipps und ohne Lösungen, damit dieselben Aufgabenarten später wieder messen können
function standortPruefung() {
  const auf = W.pruefungAufgaben(st, pr); st.spv = (st.spv ?? (st.sp?.length || 0)) + 1; sichern(); const e = new Map(auf.map((x) => [x.q.id, x.fam]));
  runde({ titel: st.sp?.length ? 'Standortprüfung' : 'Startprüfung', test: true, pruefung: true, teile: auf.map((x) => ({ q: x.q, id: x.id, hilfe: false })), ende: ({ liste }) => {
    (st.sp ||= []).push({ t: heute(), e: liste.map(([id, ok, si]) => [e.get(id), ok, si]) }); const v = W.pruefungVergleich(st), g = liste.filter((x) => x[1]).length, c = liste.filter((x) => x[0].split('.')[2] === 'c');
    return { titel: `${g} von ${liste.length} richtig`, text: v ? `Bei denselben ${v.n} Aufgabenarten waren es vorher ${v.vorher}, jetzt ${v.jetzt}.` : `Programme: ${c.filter((x) => x[1]).length} von ${c.length}. Das ist dein Startwert. In 4 Wochen siehst du, was sich verändert hat.`, ohneQuote: true, nochmal: wissen, nochmalText: 'Mein Wissen ansehen' };
  } });
}
async function themenkarte() {
  const L = new Map(S.alleLektionen(kurs).map((l) => [l.id, l])), alle = kurs.karte.flatMap((b) => b[1]), z = themenZahl();
  const w = await sheet('Themenkarte', (b, close) => b.append(h('p.calm', { text: `${alle.length} Themen, jedes mit eigener Lektion und eigenem Programmieren. Tipp eins an.` }),
    themenBalken(z),
    h('div.tklegende', null, ...TALLE.map((i) => h('span', null, h('i.tk' + i), `${z[i]} ${TSTUFE[i]}`))),
    ...kurs.karte.map(([name, ts]) => h('section.tkbereich', null, h('h4', null, name, h('small', { text: `${ts.filter((t) => themaStufe(t[1])).length} von ${ts.length}` })), h('div', null, ...ts.map((t) => { const n = themaStufe(t[1]); return h('button.tk' + n, { 'aria-label': `${t[0]}: ${TSTUFE[n]}`, text: t[0], on: { click: () => close(t) } }); }))))), { wide: true });
  if (!w) return; const ls = w[1].map((id) => L.get(id));
  const wohin = await sheet(w[0], (b, close) => b.append(themaStufe(w[1]) ? stufenListe(themaStand(w[1])) : h('p.calm', { text: 'Das Thema kommt noch.' }), h('h4', { text: 'Lektionen' }), h('div.dvbliste', null, ...ls.map((l) => { const da = !!st.lek[l.id], jetzt = !da && S.kapOffen(st, kurs, l.kap) && S.schrittIn(st, kurs, l.kap)?.l?.id === l.id;
    return h('button' + (da ? '.fertig' : ''), { disabled: !da && !jetzt, on: { click: () => close(l) } }, h('i', null, da ? icon('check') : '·'), h('span', null, h('b', { text: l.t }), h('small', { text: `Kapitel ${l.kap + 1}: ${kurs.kapitel[l.kap].t}` })), h('small', { text: da ? '' : jetzt ? 'jetzt offen' : 'kommt noch' })); }))));
  if (wohin) st.lek[wohin.id] ? lekSheet(wohin) : lektion(wohin); else themenkarte();
}
async function lekSheet(l) {
  const w = await sheet(l.t, (body, close) => {
    if (l.m) body.append(h('p.dvmerk', null, ...inline(l.m)));
    const lb = S.alleLektionen(kurs).find((x) => x.id === l.id); if (st.buch && lb.b) body.append(h('p.dvnach', null, icon('book'), h('span', { text: `Im Buch: ${buchOrt(lb)}` })));
    body.append(h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close('lesen') } }, icon('book'), h('span', { text: S.istProjekt(l.id) ? 'Nochmal programmieren' : 'Nochmal erklären und üben' })),
      S.istProjekt(l.id) ? null : h('button.btn' + (st.g?.[l.id] ? '' : '.primary'), { on: { click: () => close('code') } }, icon('code'), h('span', { text: 'Selbst programmieren' })),
      S.istProjekt(l.id) ? null : h('button.btn', { on: { click: () => close('ueben') } }, icon('redo'), h('span', { text: 'Nur üben' })), auftrag(l.id) ? h('button.btn', { on: { click: () => close('studio') } }, icon(st.au?.[l.id] ? 'check' : 'game'), h('span', { text: `Studio-Auftrag: ${auftrag(l.id).t}` })) : null));
    const eig = l.q.filter((q) => q.a === 'code' && loesungen[q.id]);
    if (eig.length) body.append(h('h4', { text: eig.length === 1 ? 'Deine Lösung' : 'Deine Lösungen' }), ...eig.map((q) => h('details.dvarchiv', null, h('summary', null, ...inline(q.f.split('\n')[0])), zeilen(loesungen[q.id]), h('div.dvbleiste', null, h('button.btn.small', { on: { click: () => { close(); oeffneLabor({ code: loesungen[q.id], was: 'durchsehen', zu: () => zeichne() }); } } }, icon('atom'), h('span', { text: 'Im Labor öffnen' }))))));
  }, { wide: l.q.some((q) => loesungen[q.id]) });
  if (w === 'lesen') lektion(l); if (w === 'ueben') fokus(l.id, false); if (w === 'code') nurCode(l); if (w === 'studio') studio(l.id);
}
// Alle Merksätze der gelernten Lektionen, durchsuchbar
function merkzettel() {
  sheet('Merkzettel', (body) => {
    const liste = h('div.dvmz'), f = h('input.field', { type: 'search', placeholder: 'Suchen, z. B. Liste oder null', 'aria-label': 'Suchen' });
    const neu = () => {
      const t = f.value.toLowerCase().trim(); liste.textContent = '';
      for (const k of kurs.kapitel) {
        const ls = k.l.filter((l) => l.m && st.lek[l.id] && (!t || (l.t + ' ' + l.m + ' ' + JSON.stringify(l.k)).toLowerCase().includes(t)));
        if (ls.length) liste.append(h('h4', { text: k.t }), ...ls.map((l) => h('details', null, h('summary', null, h('b', { text: l.t }), h('span', null, ...inline(l.m))), ...l.k.map((k) => karte(k)))));
      }
      if (!liste.childElementCount) liste.append(h('p.calm', { text: t ? 'Dazu hast du noch nichts gelernt.' : 'Hier sammelt sich nach jeder Lektion der wichtigste Satz.' }));
    };
    f.addEventListener('input', neu); neu(); body.append(f, liste);
  }, { wide: true });
}

// ---------- Start und Ziel ----------
function willkommen() {
  const n = S.alleLektionen(kurs), wahl = { tage: 3, min: 20, start: 'neu' };
  const gruppe = (k, werte) => { const g = h('div.dvsegs', { role: 'group' }, ...werte.map(([w, t, sub]) => h('button' + (wahl[k] === w ? '.on' : ''), { on: { click: (e) => { wahl[k] = w; [...g.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } } }, h('b', { text: t }), sub ? h('small', { text: sub }) : null))); return g; };
  return h('div.dv.dvstart', null,
    h('p.dvlead', { text: `Vom ersten Befehl bis zur eigenen Engine, zum eigenen Compiler und zu Profi-Handwerk. ${kurs.kapitel.length} Kapitel, ${n.length} Lektionen, ${n.reduce((a, l) => a + l.q.length, 0)} Aufgaben, davon ${n.reduce((a, l) => a + l.q.filter((q) => q.a === 'code').length, 0)} zum Selberprogrammieren. Du schreibst echten C#-Code, und er läuft direkt hier.` }),
    h('h2.section', { text: 'Was kannst du schon?' }), gruppe('start', [['neu', 'Ich fange bei null an', 'Lektion 1 erklärt alles'], ['test', 'Ich kann schon etwas', 'Kurzer Test findet deinen Einstieg']]),
    h('h2.section', { text: 'An wie vielen Tagen pro Woche?' }), gruppe('tage', [[2, '2 Tage'], [3, '3 Tage'], [5, '5 Tage'], [7, 'Jeden Tag']]),
    h('h2.section', { text: 'Wie lange am Stück?' }), gruppe('min', [[10, '10 Min.'], [20, '20 Min.'], [30, '30 Min.'], [45, '45 Min.']]),
    h('p.calm', { text: 'Daraus entstehen deine Wochenziele. Sie passen sich jede Woche an: wie gut es lief, was wiederholt werden muss und wo du gerade stehst.' }),
    h('button.dvweiter', { on: { click: async () => { st.ziel = { tage: wahl.tage, min: wahl.min }; if (wahl.start === 'test') { einstufung(); return; } S.wocheNeu(st, kurs, heute()); await sichern(); zeichne(); lektion(kurs.kapitel[0].l[0]); } } }, h('span', null, h('b', { text: 'Loslegen' })), icon('right')));
}
async function zielSheet() {
  const r = await sheet('Dein Wochenziel', (body, close) => {
    const z = { ...st.ziel }, seg = (k, w, e) => { const g = h('div.dvsegs', null, ...w.map((x) => h('button' + (z[k] === x ? '.on' : ''), { on: { click: (ev) => { z[k] = x; [...g.children].forEach((b) => b.classList.toggle('on', b === ev.currentTarget)); } } }, h('b', { text: x + e })))); return g; };
    body.append(h('p.calm', { text: `Zum Mitlesen passt „${kurs.buch.titel}“, ${kurs.buch.auflage}.` }), h('h4', { text: 'Tage pro Woche' }), seg('tage', [2, 3, 5, 7], ''), h('h4', { text: 'Minuten am Stück' }), seg('min', [10, 20, 30, 45], ''), h('p.calm', { text: 'Die Ziele dieser Woche werden neu berechnet. Was du schon geschafft hast, bleibt.' }),
      h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close(z) } }, h('span', { text: 'Übernehmen' })), h('button.btn', { on: { click: () => close('buch') } }, h('span', { text: st.buch ? 'Buch ausblenden' : 'Ich habe das Buch' })), h('button.btn.danger', { on: { click: () => close('weg') } }, h('span', { text: 'Dev-Schule zurücksetzen' }))));
  });
  if (r === 'weg') { if (await confirmSheet('Alles zurücksetzen?', 'Dein ganzer Fortschritt in der Dev-Schule wird gelöscht. Das geht nicht rückgängig.', 'Zurücksetzen')) { st = S.neuerStand(); prot = W.neuesProtokoll(); loesungen = {}; await Promise.all([sichern(), protSichern(), db.putItems('meta', { id: 'devloesungen', code: {}, updated: Date.now() })]); ctx.go({ view: 'dev' }); } return; }
  if (r === 'buch') { st.buch = !st.buch; S.wocheNeu(st, kurs, heute(), true); await sichern(); zeichne(); return; }
  if (r) { st.ziel = r; S.wocheNeu(st, kurs, heute(), true); await sichern(); zeichne(); }
}

// ---------- Karte mit Erklärung ----------
function karte(teile) {
  return h('div.dvkarte', null, ...teile.map(([a, x, aus, spur]) => a === 'c' ? beispiel(x, aus, spur)
    : a === 'i' ? h('div.dvbild', null, h('b', { text: 'Stell dir vor' }), ...text(x))
    : a === 'x' ? h('div.dvfalle', null, h('b', { text: 'Typischer Fehler' }), ...text(x))
    : a === 'd' ? h('div.dvfalle', null, h('b', { text: 'So denkt man leicht' }), ...text(x))
    : a === 'r' ? h('div.dvbild.dvso', null, h('b', { text: 'So ist es wirklich' }), ...text(x))
    : a === 't' ? h('pre.dvcode.dvroh', { text: x })
    : a === 'w' ? h('div.dvampc', null, h('b', null, icon('code'), 'Am PC'), ...text(x))
    : a === 'u' ? h('div.dvampc.studio2', null, h('b', null, icon('game'), 'Im Studio'), ...text(x), h('small', { text: 'Den Auftrag dazu findest du am Ende der Lektion und im Studio.' })) : h('div.dvtext', null, ...text(x))));
}

// ---------- Runde ----------
// Häufen sich Fehler einer Art, übt die nächste Aufgabe genau das (fehler.js). Bei vielen Fehlern steht davor eine kurze Erklärung.
// schritte: [{ karte, titel } | { q, id: Lektion, wdh?: true, hilfe? }]. Falsche Aufgaben kommen am Ende nochmal.
function runde({ titel, teile, test = false, kampf = null, pruefung = false, tausch = null, spaet = false, ende }) {
  const patzer = {}, gesamt = {}, geuebt = {}, erklaert = new Set(); let naechste = null;   // Fehler je Art: seit der letzten Übung / in der ganzen Runde / eingeschobene Aufgaben
  let i = 0, F = null, geprueft = false, richtig = 0, falsch = 0; const erg = {}, extra = new Set(), t0 = Date.now(); let warte = 0, letzte = Date.now(), seit = Date.now(), weg0 = 0; const liste = [], antworten = []; let halt = null;   // halt: erster Fehlversuch, der vielleicht nur Flüchtigkeit war · seit: Beginn der Aufgabe, ohne die Zeit mit ausgeschaltetem Bildschirm
  const balken = h('i'), body = h('div.dvrbody'), fuss = h('div.dvfuss'), kopf = h('span.dvrt', { text: titel });
  const el = h('section.dvlauf', { role: 'dialog', 'aria-modal': 'true', 'aria-label': titel }, h('div.dvrkopf', null, h('button.icbtn', { 'aria-label': 'Schließen', on: { click: raus } }, icon('close')), h('div.dvbalken', null, balken), kopf), kampf?.el || null, body, fuss); if (kampf) el.classList.add('dvkampf');
  el.teil = () => teile[i];   // für die Browser-Tests: gewürfelte Aufgaben stehen in keiner Datei
  document.body.append(el); document.body.classList.add('dvoffen'); addEventListener('keydown', taste); document.addEventListener('visibilitychange', sicht);
  function sicht() { if (document.hidden) weg0 = Date.now(); else if (weg0) { seit += Date.now() - weg0; weg0 = 0; } }
  function taste(e) {
    if (document.querySelector('.dlgscrim')) return;
    if (e.key === 'Escape') raus();
    if (e.key === 'Enter' && !/TEXTAREA|INPUT|BUTTON|SUMMARY/.test(e.target.tagName)) { const b = fuss.querySelector('.dvhaupt'); if (b && !b.disabled) { e.preventDefault(); b.click(); } }
  }
  const zeit = () => { const j = Date.now(); warte += Math.min(j - letzte, 180000); letzte = j; };
  function zu() { stopCsharp(); el.remove(); document.body.classList.remove('dvoffen'); removeEventListener('keydown', taste); document.removeEventListener('visibilitychange', sicht); }
  const sitzt = (id) => (st.k[id]?.s ?? 0) >= 3 || W.schaetze(profil()[id]?.s.anwenden) === 3;
  // Ein Fehler zählt für die Stolpersteine und als Spur für die Fehler-DNA
  function fehl(t, r) { merke(r.arten?.length ? r.arten : t.q.w.slice(0, 1)); DN.melde(st, DN.spuren(DK, st, t.q, t.id, r, t.sicher ?? null), t.q.id, heute()); }
  const haltLos = () => { if (halt) { const [t, r] = halt; halt = null; fehl(t, r); } };
  async function raus() { if (i > 0 && i < teile.length && !(await confirmSheet('Wirklich aufhören?', kampf ? 'Der Boss ist dann wieder bei voller Kraft.' : test ? 'Der Test zählt dann nicht.' : 'Diese Runde zählt dann noch nicht. Deine Antworten bleiben für die Wiederholung gespeichert.', 'Aufhören'))) return; haltLos(); zu(); await sichern(); zeichne(); }
  const haupt = (t, fn, cls = '') => h('button.dvhaupt' + cls, { on: { click: fn } }, h('span', { text: t }));
  function zeig() {
    zeit(); stopCsharp(); geprueft = false; F = null; balken.style.width = Math.round((i / teile.length) * 100) + '%'; fuss.className = 'dvfuss';
    if (kampf && (kampf.besiegt || kampf.verloren)) i = teile.length;
    if (i >= teile.length) { fertig(); return; }
    const t = teile[i];
    if (t.lesen) {
      const a = t.lesen, l = kurs.buch.kap.find((k) => k[0] === a.kap);
      body.replaceChildren(h('div.dvinnen.dvlesen', null, h('div.dvring', null, icon('book')), h('h2', { text: `Lies Seite ${a.von} bis ${a.bis}` }), h('p', { text: `Kapitel ${a.kap}: ${l[1]}` }), h('p.calm', { text: t.fragen ? `Danach ${t.fragen === 1 ? 'kommt eine Frage' : `kommen ${t.fragen} Fragen`}. Probier Code aus dem Buch gern gleich selbst aus.` : 'Dazu gibt es hier noch keine Fragen. Tipp nach dem Lesen einfach auf „Gelesen“.' })));
      setze(fuss, haupt('Gelesen', weiter), pauseKnopf(() => { zu(); zeichne(); })); body.scrollTop = 0; return;
    }
    if (t.karte) { body.replaceChildren(h('div.dvinnen', null, t.warum ? h('p.dvwarum', null, icon('target'), h('span', { text: t.warum })) : null, t.titel ? h('h2', { text: t.titel }) : null, karte(t.karte))); fuss.replaceChildren(haupt('Weiter', weiter)); body.scrollTop = 0; return; }
    if (t.worte) { eigeneWorte(t.worte); return; }
    if (!t.dran) { t.dran = true; F2.gestellt(st, t.q); if (!test && !kampf && !t.nochmal) t.q = F2.mitHilfe(t.q, F2.hilfe(st, kurs, profil(), t.q, t.id)); }   // Wer es schon gezeigt hat, bekommt weniger Hilfe
    const p = haupt(istCode(t.q) ? 'Testen' : 'Prüfen', pruefen); V.gesehen(st, t.q.id, heute()); p.disabled = true;
    seit = Date.now(); F = aufgabe(t.q, { pruefung, hilfe: t.hilfe !== false, bereit: (b) => { p.disabled = !b; }, weiter: () => { if (!geprueft) pruefen(); } });
    body.replaceChildren(h('div.dvinnen', null, h('div.dvart', null, h('span', { text: t.kette ? `${t.kette[2]} Frage ${t.kette[0]} von ${t.kette[1]}` : t.q.titel || TITEL[t.q.a] }), t.gezielt ? h('em.dvgz', null, icon('target'), h('span', { text: X.ARTEN[t.gezielt][0] })) : t.nochmal ? h('em', { text: 'Nochmal' }) : t.wdh ? h('em', { text: t.q.frisch ? 'Neu für dich' : `Wiederholung: ${lekName(t.id)}` }) : null), t.grund && !t.nochmal && !t.gezielt && !t.q.frisch ? h('p.dvweil', null, icon('target'), h('span', { text: t.grund })) : null, F.el));
    setze(fuss, selbstWeiter(t.q) ? null : p, istCode(t.q) && !test ? h('button.btn.quiet', { on: { click: () => { haltLos(); protokoll(t, -1, F.stand()); F = null; if (kampf) { kampf.angriff(); } planen(); weiter(); } } }, h('span', { text: kampf ? 'Aufgeben (kostet ein Herz)' : 'Später machen' })) : tausch && t.plan && !t.nochmal && !t.gezielt ? h('button.btn.quiet', { on: { click: () => { const x = tausch(t, teile); if (!x) { toast('Dazu gibt es gerade keine andere Aufgabe.'); return; } teile[i] = x; zeig(); } } }, h('span', { text: 'Andere Aufgabe' })) : null, t.q.frisch && !test ? h('button.btn.quiet', { on: { click: async () => { if (await unklarSheet() !== 'weg' || teile[i] !== t || geprueft) return; F2.unklar(st, t.q, heute()); const x = t.ersatz?.(); if (x) { teile[i] = x; sichern(); zeig(); } else { F = null; haltLos(); weiter(); } } } }, h('span', { text: 'Aufgabe unklar?' })) : null);
    const leise = [...fuss.querySelectorAll('.btn.quiet')]; if (leise.length > 1) fuss.append(h('div.dvneben', null, ...leise));
    body.scrollTop = 0; if (matchMedia('(hover: hover)').matches) F.fokus?.();
  }
  // Eine Zeile ins Protokoll: nur, was gemessen wurde
  function protokoll(t, erg, r = {}) { const q = t.q; if (q.art === 'blind' && q.id.startsWith('blind.')) U.merke(st, 'blind', q.id.slice(6), heute(), erg === 1 ? 1 : 0, 1); if (q.art === 'begruenden') U.merke(st, 'warumwahl', q.id.slice(10), heute(), erg === 1 ? 1 : 0, 1);
    if (erg === 1 && !t.nochmal) for (const lek of q.leks || []) if (lek !== t.id) W.eintrag(prot, { lek, art: q.art, erg, versuche: Math.max(1, r.versuche || 1), hilfe: r.gezeigt ? 2 : r.tipp ? 1 : 0, ort: t.wdh ? 'w' : 'l', id: q.id });   // eine neue Aufgabe weist alle ihre Themen nach. Geht sie schief, zählt nur das Hauptthema
    merk({ lek: t.id, art: q.art || (q.a === 'luecke' && t.hilfe !== false ? 'chips' : q.a), erg, versuche: Math.max(1, r.versuche || 1), hilfe: r.gezeigt ? 2 : r.tipp ? 1 : 0, sek: (Date.now() - seit) / 1000, sicher: t.sicher ?? null, ort: pruefung ? 's' : t.nochmal ? 'n' : kampf ? 'k' : test ? 't' : t.gezielt ? 'g' : t.wdh ? 'w' : 'l', fehler: erg === 0 ? r.arten?.[0] || q.w[0] : null, id: q.id }); }
  // Sicher oder geraten? Nach der Antwort, vor dem Ergebnis. In der Standortprüfung immer, sonst bei jeder dritten Aufgabe
  const fragSicher = (t) => { if (t.sicher !== undefined || kampf || spaet || t.nochmal || selbstWeiter(t.q) || t.q.a === 'zuordnen' || t.q.art === 'begruenden' || (st.sicherAus && !pruefung)) return false; if (pruefung) return true; st.sz = (st.sz || 0) + 1; if (st.sz % 3) { t.sicher = null; return false; } return true; };
  const wieSicher = (t) => new Promise((los) => { const alt = [...fuss.childNodes]; fuss.replaceChildren(h('div.dvsicher', { role: 'group', 'aria-label': 'Wie sicher bist du dir?' }, h('b', { text: 'Wie sicher bist du dir?' }), h('div', null, ...[[2, 'Sicher'], [1, 'Unsicher'], [0, 'Geraten']].map(([w, x]) => h('button', { text: x, on: { click: () => { t.sicher = w; fuss.replaceChildren(...alt); los(); } } }))))); fuss.querySelector('button').focus({ preventScroll: true }); });
  async function pruefen() {
    if (geprueft) return; geprueft = true;
    if (fragSicher(teile[i])) { const t = teile[i]; await wieSicher(t); if (!el.isConnected || teile[i] !== t) return; }
    const t = teile[i], b = fuss.querySelector('.dvhaupt') || haupt('Weiter', weiter); b.disabled = true; if (t.q.a === 'puzzle') b.firstChild.textContent = 'Wird geprüft …';
    const r = await F.pruefen(); if (!el.isConnected || teile[i] !== t) return;
    if (spaet) { protokoll(t, r.ok ? 1 : 0, r); antworten.push({ ok: r.ok, falle: r.falle, ein: r.ein, c: t.q.c, x: t.q.x, e: t.q.e, p: t.q.p }); r.ok ? richtig++ : falsch++; F.sperren?.(true); setze(fuss, h('div.dvurteil', { role: 'status' }, h('b', { text: 'Gemerkt' }), h('p.calm', { text: 'Die Auflösung kommt am Ende.' })), haupt('Weiter', weiter)); fuss.querySelector('.dvhaupt').focus({ preventScroll: true }); sichern(); return; }
    if (!r.ok && t.q.art === 'rueck') { /* eine Regel falsch geraten ist kein Fehler beim Programmieren */ } else if (!r.ok && !pruefung) { if (istCode(t.q) && r.offen && r.versuche === 1 && !test && !kampf && !t.q.frisch && sitzt(t.id)) halt = [t, r, Date.now()]; else { haltLos(); if (!t.nochmal) fehl(t, r); else merke(r.arten?.length ? r.arten : t.q.w.slice(0, 1)); } }
    else if (halt) { if (DN.fluechtig(true, (Date.now() - halt[2]) / 1000, r.versuche)) { st.fl = (st.fl || 0) + 1; r.fluechtig = true; halt = null; } else haltLos(); }
    if (r.offen) { geprueft = false; b.disabled = false; b.firstChild.textContent = 'Nochmal testen'; if (kampf && r.versuche % 3 === 0) { kampf.angriff(); if (kampf.verloren) { i = teile.length; setTimeout(zeig, 900); } } if (!test || r.versuche < VERSUCHE) { if (test) b.firstChild.textContent = r.versuche === VERSUCHE - 1 ? 'Letzter Versuch' : 'Nochmal testen'; return; } }   // Code: so oft probieren, wie man will. Im Test dreimal
    F.sperren(r.ok);
    const ok = r.ok && !r.gezeigt; protokoll(t, ok ? 1 : 0, r); if (pruefung) liste.push([t.q.id, ok ? 1 : 0, t.sicher ?? null]);
    if (pruefung) { ok ? richtig++ : falsch++; geprueft = true; urteil(t, r); sichern(); return; }   // misst nur: ändert weder Stufen noch Stolpersteine
    if (ok) X.gut(st, t.q, heute(), t.gezielt);
    if (t.gezielt && ok) patzer[t.gezielt] = 0;
    if (kampf) ok ? kampf.treffer(K.schaden(t.q)) : kampf.angriff();
    if (t.q.erzeugt) { ok ? richtig++ : falsch++; if (t.plan && !istCode(t.q) && !t.nochmal) { const e = erg[t.id] || (erg[t.id] = [0, 0]); e[ok ? 0 : 1]++; } if (istCode(t.q) && r.ok) extra.add(t.q.id); }
    else if (!t.nochmal) { S.antwort(st, t.q.id, ok, heute()); if (!istCode(t.q) || test) { const e = erg[t.id] || (erg[t.id] = [0, 0]); e[ok ? 0 : 1]++; } ok ? richtig++ : falsch++; if (t.q.a === 'code' && r.ok) extra.add(t.q.id); }
    if (t.q.a === 'code' && r.ok && !t.q.erzeugt) { merkLoesung(t.q.id, r.src); if (!r.gezeigt) S.geschrieben(st, t.q.id, heute()); }
    if (!test) planen(t.gezielt && !ok ? t.gezielt : null);
    if (!r.ok && !test && !kampf && !t.nochmal && (!t.gezielt || t.vor)) teile.splice(teile.at(-1).worte ? teile.length - 1 : teile.length, 0, { ...t, nochmal: true, gezielt: null });
    geprueft = true; urteil(t, r); sichern();
  }
  function merke(arten) { for (const a of arten) { patzer[a] = (patzer[a] || 0) + 1; gesamt[a] = (gesamt[a] || 0) + 1; } X.buche(st, arten, heute()); }
  // Ab 2 Fehlern einer Art kommt sofort eine passende Aufgabe, höchstens 3 je Art und 6 je Runde
  function planen(weiterMit = null) {
    naechste = null; if (test || kampf) return;
    const art = weiterMit || Object.keys(patzer).filter((a) => patzer[a] >= 2).sort((a, b) => patzer[b] - patzer[a])[0];
    if (!art || (geuebt[art] || 0) >= 3 || Object.values(geuebt).reduce((a, b) => a + b, 0) >= 6) return;
    const jetzt = teile.map((x) => x.id).filter(Boolean), da = new Set([...Object.keys(st.lek), ...jetzt]), ohne = new Set(teile.slice(0, i + 1).map((x) => x.q?.id).filter(Boolean));
    // Steht eine passende Aufgabe ohnehin noch an, wird sie vorgezogen
    const spaeter = teile.findIndex((x, n) => n > i && x.q && x.q.a !== 'code' && !x.nochmal && !x.gezielt && x.q.w[0] === art);
    let neu = null;
    if (spaeter > 0) neu = { ...teile.splice(spaeter, 1)[0], vor: true }; else { const g = X.gezielt(st, kurs, art, da, ohne); if (g) neu = { q: g.q, id: g.id, hilfe: false }; }
    if (!neu) return;
    const ein = [{ ...neu, gezielt: art }], l = S.alleLektionen(kurs).find((x) => x.id === X.ARTEN[art][1]);
    if (patzer[art] >= 3 && !erklaert.has(art) && l && da.has(l.id)) {   // viele Fehler: erst nochmal kurz erklären
      erklaert.add(art); const falle = l.k.flat().find((x) => x[0] === 'x'), bild = l.k.flat().find((x) => x[0] === 'i');
      ein.unshift({ titel: X.ARTEN[art][0], warum: `Hier gab es ${patzer[art]} Fehler. Kurz durchatmen, dann üben wir genau das.`, karte: [['p', `**Merk dir:** ${l.m}`], ...(bild ? [bild] : []), ...(falle ? [falle] : [])] });
    }
    naechste = { art, n: patzer[art] || 1 }; geuebt[art] = (geuebt[art] || 0) + 1; teile.splice(i + 1, 0, ...ein);
  }
  const LOB = ['Richtig!', 'Genau!', 'Stimmt!', 'Sehr gut!', 'Passt!'];
  function urteil(t, r) {
    const l = S.alleLektionen(kurs).find((x) => x.id === t.id), q = t.q;
    fuss.className = 'dvfuss ' + (r.ok ? 'gut' : 'schlecht');
    const box = h('div.dvurteil', { role: 'status' }, h('b', { text: r.ok ? LOB[Math.floor(Math.random() * LOB.length)] : test ? 'Leider falsch' : 'Noch nicht' }));
    if (pruefung) { box.append(h('p.calm', { text: 'Lösungen gibt es hier nicht, sonst misst die Prüfung beim nächsten Mal nichts mehr.' })); setze(fuss, box, haupt('Weiter', weiter)); fuss.querySelector('.dvhaupt').focus({ preventScroll: true }); return; }
    if (q.a === 'puzzle' && !r.ok) box.append(h('p', { text: 'So gehört es zusammen:' }), zeilen(q.l)); else if (q.a === 'wenn' && !r.ok) box.append(h('p', null, ...inline(q.wirkung === 'x' ? `${r.nah ? 'Dass sich etwas ändert, stimmt. ' : ''}Heraus kommt: \`${r.loesung.replace(/\n/g, ' ⏎ ')}\`` : `Richtig ist: ${r.loesung}.`))); else if (!r.ok && r.loesung != null) box.append(h('p', null, 'Richtig ist: ', h('code', { text: r.loesung || '(nichts)' })));
    if (!r.ok && r.grund) box.append(h('p.dvgrundf', null, h('b', { text: 'Deine Antwort passt nicht: ' }), ...inline(r.grund)));
    if (!r.ok && r.wenn) box.append(h('p.dvgrundf', null, h('b', { text: 'Deine Antwort käme heraus, ' }), `wenn Zeile ${r.wenn[1] + 1} so aussähe: `, h('code', { text: r.wenn[2] })));
    if (!r.ok && r.falle && st.dna?.[q.denk]?.z === 'ja') box.append(h('p.dvgrundf', null, h('b', { text: 'Da war er wieder: ' }), `„${DN.finde(DK, q.denk).t}“`));
    if (q.a === 'wenn' && q.meldung) box.append(h('p.dvmeld', { text: q.wirkung === 'a' ? `Beim Laufen kommt: ${q.meldung}` : `C# meldet ${q.meldung}${tippZu(q.meldung) ? `. ${tippZu(q.meldung)}` : ''}` }));
    if (q.a === 'zuordnen' && !r.ok) box.append(h('p', { text: `${r.von - r.falsch} von ${r.von} richtig. Bei den anderen steht der Grund darunter.` }));
    if (r.fluechtig) box.append(h('p.calm', { text: 'Den Tippfehler hast du sofort selbst gefunden. Er zählt nicht als Schwäche.' }));
    if (r.ok && r.genau === false) box.append(h('p', null, 'Ganz genau steht da: ', h('code', { text: r.loesung })));
    if (q.art === 'begruenden' && !r.ok) box.append(h('p', { text: r.wahlOk ? 'Die Wahl stimmt, die Begründung noch nicht ganz.' : 'Schau dir an, was für die andere Wahl spricht.' }));
    if (q.art === 'rueck' && r.ok) box.append(h('p', null, h('b', { text: 'Die Regel: ' }), ...inline(q.regel)));
    if (q.a === 'detektiv') box.append(...text(q.erkl)); else if (q.a !== 'code') box.append(...text(q.e));
    if (istCode(q) && (r.ok || test)) box.append(h('details', null, h('summary', { text: r.gezeigt || !r.ok ? 'Musterlösung' : 'Mit der Musterlösung vergleichen' }), beispiel(q.l, null, null)));
    const meins = istCode(q) && r.ok && r.src ? h('div.dvbleiste', null, h('button.btn.small', { on: { click: () => zeigReview(r.src) } }, icon('search'), h('span', { text: 'Code-Reviewer' })), h('button.btn.small', { on: { click: () => zeigSchritte(r.src, q.t[0].ein) } }, icon('list'), h('span', { text: 'Schritt für Schritt' })), !test && !kampf && !t.erklaert && q.t[0] ? h('button.btn.small', { on: { click: (e) => erklaeren(t, r.src, e.currentTarget) } }, icon('mic'), h('span', { text: 'Fragen dazu' })) : null) : null; if (meins) box.append(meins);
    if (r.meldung) box.append(h('p.dvmeld', { text: `C# meldet: ${r.meldung}` }));
    if (naechste) box.append(h('p.dvwarum', null, icon('target'), h('span', { text: naechste.n > 1 ? `${naechste.n} Fehler bei „${X.ARTEN[naechste.art][0]}“. Die nächste Aufgabe übt genau das.` : `Noch eine Aufgabe zu „${X.ARTEN[naechste.art][0]}“.` })));
    else if (t.gezielt && r.ok) box.append(h('p.dvwarum', null, icon('check'), h('span', { text: `„${X.ARTEN[t.gezielt][0]}“ klappt schon besser.` })));
    const mehr = h('div.dvbleiste');
    if (q.a === 'wenn') mehr.append(h('button.btn.small', { on: { click: () => sheet('Mit der Änderung', (b) => { b.append(beispiel(U.geaendert(q), null, null)); }, { wide: true }) } }, icon('play'), h('span', { text: 'Selbst ausprobieren' })));
    if (q.p) mehr.append(h('button.btn.small', { on: { click: () => zeigSpur(q) } }, icon('list'), h('span', { text: 'Schritt für Schritt ansehen' })));
    if (!r.ok && l && !test) mehr.append(h('button.btn.small', { on: { click: () => sheet(l.t, (b) => { setze(b, l.m ? h('p.dvmerk', null, ...inline(l.m)) : null, ...l.k.map((k) => karte(k))); }, { wide: true }) } }, icon('book'), h('span', { text: 'Erklärung' })));
    setze(fuss, h('div.dvuscroll', null, box, mehr.childElementCount ? mehr : null), haupt('Weiter', weiter));
    fuss.querySelector('.dvhaupt').focus({ preventScroll: true });
  }
  const zeigSpur = (q) => sheet('Schritt für Schritt', (b) => { b.append(schritte(q.c, q.p, q.aus && q.art === 'mein' ? q.aus : q.x + '\n')); }, { wide: true });
  // Drei Fragen zum Programm, das gerade gelöst wurde. Sie kommen als Nächstes in dieser Runde
  async function erklaeren(t, src, knopf) {
    knopf.disabled = true; knopf.lastChild.textContent = 'Moment …'; const fr = await fragenZu(src, t.q, t.id); if (!el.isConnected || teile[i] !== t) return; t.erklaert = true;
    knopf.lastChild.textContent = fr.length ? 'Kommen als Nächstes' : 'Dazu gibt es keine guten Fragen'; teile.splice(i + 1, 0, ...fr.map(vTeil));
  }
  // Eigene Worte: wird nicht bewertet, nur mit der Checkliste verglichen. Der Text bleibt zum Nachlesen da
  function eigeneWorte(d) {
    const alt = st.worte?.[d.id], f = h('textarea.field.dvworte', { rows: 5, maxLength: 600, placeholder: 'Schreib es so, wie du es einem Freund erklären würdest.', 'aria-label': 'Deine Erklärung' }), unten = h('div'), p = haupt('Vergleichen', () => {
      U.merkeWorte(st, d.id, heute(), f.value); sichern(); f.readOnly = true; const hk = d.c.map((t) => h('button.dvhaken', { 'aria-pressed': 'false', on: { click: (e) => { const an = e.currentTarget.classList.toggle('on'); e.currentTarget.setAttribute('aria-pressed', String(an)); } } }, h('i', null, icon('check')), h('span', null, ...inline(t))));
      unten.replaceChildren(h('p.dvtipp', { text: 'Was davon steht bei dir? Tipp es an. Das ist nur für dich, es zählt nicht als Nachweis.' }), ...hk, alt ? h('details.dvfrueher', null, h('summary', { text: `Deine Erklärung vom ${alt[0].split('-').reverse().join('.')}` }), h('p', { text: alt[1] })) : ''); setze(fuss, haupt('Fertig', weiter)); unten.scrollIntoView({ block: 'nearest' }); });
    p.disabled = true; f.addEventListener('input', () => { p.disabled = f.value.trim().length < 15; });
    body.replaceChildren(h('div.dvinnen', null, h('div.dvart', null, h('span', { text: 'Jetzt du' }), h('em', { text: 'In eigenen Worten' })), h('div.dvfrage', null, h('p', null, ...inline(d.w))), f, unten)); setze(fuss, p, h('button.btn.quiet', { on: { click: weiter } }, h('span', { text: 'Überspringen' }))); body.scrollTop = 0; if (matchMedia('(hover: hover)').matches) f.focus({ preventScroll: true });
  }
  function weiter() { i++; zeig(); }
  async function fertig() {
    zeit(); const tag = heute(), t = st.tage[tag] || (st.tage[tag] = { r: 0, f: 0, min: 0 }); t.min += Math.max(1, Math.round(warte / 60000));
    const quote = richtig + falsch ? richtig / (richtig + falsch) : 1;
    const e = ende({ erg, quote, richtig, falsch, code: extra, liste, antworten }) || {}; await sichern();
    balken.style.width = '100%';
    body.replaceChildren(h('div.dvinnen.dvende', null, h('div.dvring' + (e.schlecht ? '.schlecht' : ''), null, icon(e.schlecht ? 'redo' : 'check')), h('h2', { text: e.titel || 'Geschafft!' }), e.text ? h('p', { text: e.text }) : null,
      e.merk ? h('div.dvmerk', null, h('small', { text: 'Merk dir' }), h('p', null, ...inline(e.merk))) : null,
      richtig + falsch && !e.ohneQuote ? h('p.calm', { text: `${richtig} von ${richtig + falsch} beim ersten Versuch richtig` }) : null, h('div', null, ...hakt()), e.woche ? h('p.dvwok', null, icon('trophy'), h('span', { text: 'Damit ist dein Wochenziel geschafft!' })) : null, ...(e.mehr || [])));
    const nx = vorschlag();
    fuss.className = 'dvfuss'; setze(fuss, haupt('Fertig', () => { zu(); zeichne(); scrollTo(0, 0); }), e.nochmal ? h('button.btn.quiet', { on: { click: () => { zu(); e.nochmal(); } } }, h('span', { text: e.nochmalText || 'Nochmal' })) : nx.art === 'lektion' ? h('button.btn.quiet', { on: { click: () => { zu(); lektion(nx.l); } } }, h('span', { text: 'Gleich weiter: ' + nx.l.t })) : nx.art === 'denk' ? h('button.btn.quiet', { on: { click: () => { zu(); denkRunde(nx); } } }, h('span', { text: `Als Nächstes: ${nx.was === 'frage' ? 'drei kurze Fragen' : nx.titel}` })) : nx.art === 'voraus' ? h('button.btn.quiet', { on: { click: () => { zu(); voraus(nx); } } }, h('span', { text: `Als Nächstes auffrischen: ${lekName(nx.ids[0])}` })) : nx.art === 'buch' ? h('button.btn.quiet', { on: { click: () => { zu(); buchAufgabe(); } } }, h('span', { text: `Als Nächstes im Buch: ${seitenText(B.abschnitt(st, kurs))}` })) : null, nx.art === 'buch' ? pauseKnopf(() => { zu(); zeichne(); }) : null);
  }
  function hakt() {
    const a = Object.entries(gesamt).filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]).slice(0, 3); if (!a.length) return [];
    return [h('div.dvhakt', null, h('b', { text: 'Daran hakte es' }), ...a.map(([art, n]) => h('button', { on: { click: () => { zu(); ueben(art); } } }, h('span', { text: X.ARTEN[art][0] }), h('small', { text: `${n} Fehler` }), h('em', { text: 'üben' }))))];
  }
  zeig();
}

const VERSUCHE = 3;   // Programmier-Aufgaben im Test
// ---------- Die Arten von Runden ----------
const frageTeil = (q, wdh = true, hilfe = false) => ({ q, id: S.lekVon(q.id), wdh, hilfe });
// Höchstens eine Frage zum Ankreuzen, wenn es genug andere gibt. Die übrigen kommen später in der Wiederholung.
function ohneKreuze(qs) {
  const w = qs.filter((q) => q.a === 'wahl'); if (w.length < 2 || qs.length - w.length < 3) return qs;
  const da = w.slice().sort((a, b) => (st.q[a.id]?.[0] || 0) - (st.q[b.id]?.[0] || 0))[0]; return qs.filter((q) => q.a !== 'wahl' || q === da);
}
function lektion(l) {
  const neu = !st.lek[l.id], teile = l.k.map((k, i) => ({ karte: k, titel: i ? null : l.t })), qs = ohneKreuze(l.q).map((q) => frageTeil(q, false, neu));
  // Eingebaute Wiederholung: bis zu 3 Fragen, zuerst zu dem, worauf die Lektion aufbaut, verteilt zwischen den neuen
  const alt = P.vorLektion(st, kurs, profil(), l, { steine: steinListe(), tag: heute() }).map(planTeil);
  alt.forEach((a, n) => qs.splice(Math.min(qs.length, 2 + n * 3), 0, a));
  const st1 = neu && X.stolpersteine(st, heute(), 3)[0], warm = st1 && X.gezielt(st, kurs, st1.art, new Set(Object.keys(st.lek)), new Set());
  if (warm) teile.unshift({ q: warm.q, id: warm.id, hilfe: false, gezielt: st1.art });   // Aufwärmen mit der größten Baustelle
  // Zum Schluss eine Knobel-Aufgabe zu dieser Lektion: Puzzle, Sei der Computer oder Detektiv
  const kn = l.q.slice().sort(() => Math.random() - 0.5).map((q) => V.variante(q, { lek: l.id })).find(Boolean); if (kn) qs.splice(Math.max(qs.length - 1, 0), 0, { q: kn, id: l.id, hilfe: false });
  const wn = U.wenn(st, l, { n: 1 })[0]; if (wn) qs.splice(Math.max(qs.length - 1, qs.findIndex((t) => t.q.id === wn.von) + 1), 0, vTeil(wn));   // erst nach der Aufgabe, aus der sie entsteht
  const kette = VS.warum.find((d) => d.lek === l.id && !st.vs?.[`warum.${d.id}`]), dl = VS.duell.find((d) => d.lek === l.id && !st.vs?.[`duell.${d.id}`]);
  runde({ titel: l.t, teile: [...teile, ...qs], ende: ({ erg }) => {
    st.lek[l.id] = st.lek[l.id] || heute(); S.werten(st, erg, heute(), l.id);
    const w = neu && S.zaehle(st, 'neu'); return { titel: neu ? 'Lektion geschafft!' : 'Aufgefrischt!', merk: l.m, woche: w, mehr: [st.buch && l.b ? h('p.dvnach', null, icon('book'), h('span', { text: `Zum Nachlesen im Buch: ${buchOrt(l)}` })) : null, auftrag(l.id) && !st.au?.[l.id] ? h('button.btn.dvauf', { on: { click: () => studio(l.id) } }, icon('game'), h('span', { text: `Jetzt im Studio: ${auftrag(l.id).t}` })) : null, kette ? h('button.btn.dvauf', { on: { click: () => { document.querySelector('.dvlauf .icbtn').click(); warumRunde(kette); } } }, icon('speak'), h('span', { text: kette.t })) : dl ? h('button.btn.dvauf', { on: { click: () => { document.querySelector('.dvlauf .icbtn').click(); duellRunde(dl); } } }, icon('sword'), h('span', { text: `Duell: ${dl.a} oder ${dl.b}` })) : null].filter(Boolean) };
  } });
}
// ---------- Geplante Runden: Der Planer sucht die Aufgaben aus und sagt, warum ----------
const planTeil = (x) => ({ q: x.q, id: x.id, wdh: true, hilfe: false, grund: x.grund, plan: true });
const steinListe = () => [...DN.steine(st, DK), ...X.stolpersteine(st, heute(), 1)];
const zumBild = (id) => VS.bild.filter((d) => d.lek === id).map(U.bildAufgabe).sort(() => Math.random() - 0.5).slice(0, 1);
const denkExtra = (id) => [...zumBild(id), ...denkFragen(id), ...stufeVier(id)];
// Ab Stufe 3 kommen in Wiederholungen auch ganz neue Aufgaben, Begründungen und Programme aus dem Kopf
function stufeVier(id) {
  if (P.stufeVon(kurs, profil(), [id]).stufe < 3) return []; const eine = (l) => l.sort(() => Math.random() - 0.5)[0];
  return [kurs._neu.has(id) ? fabrikAufgabe(eine(['kombi', 'blind', 'rueck']), id) : eine(U.kopfListe(st, kurs, heute()).filter((x) => x.lek === id && x.reif).map(U.kopfAufgabe)), eine(F2.begruendungen(st, kurs, FB.wahl, id))].filter(Boolean);
}
const denkFragen = (id) => DK.filter((d) => d.lek === id && !['frage', 'ja'].includes(st.dna?.[d.id]?.z)).flatMap((d) => DN.aufgaben(d, 1)).sort(() => Math.random() - 0.5).slice(0, 2);
function geplant(ids, n, codes = 1) { return P.runde(st, kurs, profil(), { ids, n, codes, steine: steinListe(), tag: heute(), extra: denkExtra }).map(planTeil); }
// „Andere Aufgabe“: das Nächstbeste zum selben Thema, sonst aus den übrigen Themen der Runde
const andere = (ids) => (t, teile) => { const ohne = new Set(teile.map((x) => x.q?.id).filter(Boolean)); for (const i of [[t.id], ids.filter((x) => x !== t.id)]) { const x = P.runde(st, kurs, profil(), { ids: i, n: 1, codes: 0, steine: steinListe(), tag: heute(), ohne })[0]; if (x) return planTeil(x); } return null; };
function wiederholen() {
  const tag = heute(); if (!Object.keys(st.k).length) { toast('Mach erst eine Lektion, dann gibt es etwas zu wiederholen.'); return; }
  const { ids, frei } = P.themen(st, kurs, tag);
  runde({ titel: 'Wiederholung', teile: geplant(ids, 13), tausch: andere(ids), ende: ({ erg, code }) => {
    S.werten(st, erg, tag); const w2 = code.size > 0 && S.zaehle(st, 'code'), w = S.zaehle(st, 'wdh') || w2, rest = S.faellige(st, tag).length;
    return { titel: 'Wiederholt!', text: frei ? 'Es war noch nichts fällig, du hast vorgearbeitet.' : rest ? `Noch ${plural(rest, 'Thema', 'Themen')} dran.` : 'Für heute ist alles frisch.', woche: w, nochmal: rest ? wiederholen : null, nochmalText: 'Noch eine Runde' };
  } });
}
// Wackelt etwas, worauf die nächste Lektion aufbaut, kommt es vorher dran
function voraus(v) {
  const n = Math.min(8, 3 * v.ids.length + 1);
  runde({ titel: 'Auffrischen', teile: geplant(v.ids, n, 0).map((t) => ({ ...t, grund: `Weil du „${lekName(t.id)}“ gleich für „${v.l.t}“ brauchst.` })), tausch: andere(v.ids), ende: ({ erg, quote }) => { S.werten(st, erg, heute()); const w = S.zaehle(st, 'wdh');
    return { titel: quote >= 0.6 ? 'Wieder da!' : 'Gut, dass du nachgeschaut hast', text: quote >= 0.6 ? `Jetzt passt „${v.l.t}“.` : 'Die Themen kommen morgen nochmal. Die nächste Lektion kannst du trotzdem anfangen.', woche: w, nochmal: () => lektion(v.l), nochmalText: `Weiter: ${v.l.t}` }; } });
}
// ---------- Fehler-DNA: nachfragen, verstehen, anwenden, kontrollieren (Rechnung: dna.js) ----------
function denkDran() {
  const f = DN.faellig(st, DK, heute()); if (!f) return null; const d = DN.finde(DK, f.id), v = { art: 'denk', was: f.art, id: f.id, d };
  if (f.art === 'frage') return { ...v, titel: 'Kurze Nachfrage', kurz: 'Drei kleine Fragen', grund: 'Bei deinen letzten Fehlern möchte ich etwas genauer hinschauen. Dauert etwa zwei Minuten.' };
  return { ...v, titel: `Denkfehler auflösen, Schritt ${st.dna[f.id].p + 1} von 3`, kurz: `„${d.t}“`, grund: { verstehen: 'Den hast du gerade. Danach fallen mehrere Fehler auf einmal weg.', anwenden: 'Verstanden hast du es. Jetzt mit eigenem Code.', kontrolle: 'Drei neue Fragen zeigen, ob er wirklich weg ist.' }[f.art] };
}
// Auflösung nach Nachfrage und Kontrolle: jede Aufgabe mit deiner und der richtigen Antwort
const aufloesung = (antw) => [h('div.dvaufl', null, ...antw.map((a) => h('details' + (a.ok ? '.gut' : '.schlecht'), { open: !a.ok }, h('summary', null, icon(a.ok ? 'check' : 'close'), h('span', { text: a.ok ? `Richtig: ${a.x.replace(/\n/g, ' ⏎ ')}` : `Deine Antwort: ${a.ein.replace(/\n/g, ' ⏎ ') || '(nichts)'}. Richtig: ${a.x.replace(/\n/g, ' ⏎ ')}` })), beispiel(a.c, a.x + '\n', a.p || null), h('p', null, ...inline(a.e)))))];
function denkRunde({ id, was, d = DN.finde(DK, id) }) {
  const tag = heute(), e = st.dna[id], mischen = (l) => l.sort(() => Math.random() - 0.5), fragen = (n) => mischen(DN.aufgaben(d, n)).map((q) => ({ q, id: d.lek, hilfe: false }));
  if (was === 'frage') return runde({ titel: 'Kurze Nachfrage', spaet: true, teile: fragen(0), ende: ({ antworten }) => {
    const r = DN.werteFrage(st, id, antworten, heute()), mehr = aufloesung(antworten);
    if (r.z === 'ja') return { schlecht: true, titel: 'Gefunden!', text: `Dahinter steckt ein Denkfehler: „${d.t}“. In drei Schritten löst du ihn auf.`, ohneQuote: true, mehr, nochmal: () => denkRunde({ id, was: 'verstehen' }), nochmalText: 'Denkfehler auflösen' };
    return { titel: r.z === 'nein' ? 'Das sitzt!' : 'Danke, das hilft', text: r.z === 'nein' ? 'Kein Denkfehler dahinter. Die Fehler waren einfach Fehler.' : 'Ein festes Muster ist nicht zu sehen. Ich behalte es im Blick.', ohneQuote: true, mehr };
  } });
  if (was === 'verstehen') {
    const b = e.bel?.[0], q0 = d.q.flat().find((x) => x.c === b?.[1]) || d.q[0][0];
    return runde({ titel: 'Denkfehler auflösen', teile: [{ titel: `„${d.t}“`, karte: [['d', d.d], ['r', d.r], ['i', d.b]] }, { titel: 'Dein Beispiel nochmal', karte: [['p', b ? `Du hattest hier \`${b[2].replace(/\n/g, ' ⏎ ') || '(nichts)'}\`. Lass es laufen und geh es Schritt für Schritt durch.` : 'Lass es laufen und geh es Schritt für Schritt durch.'], ['c', q0.c, q0.x + '\n', q0.p], ['p', q0.e]] }, ...fragen(1)], ende: ({ quote }) => {
      const gut = quote >= 0.6; if (gut) DN.weiter(st, id, heute());
      return { schlecht: !gut, titel: gut ? 'Verstanden!' : 'Noch nicht ganz', text: gut ? 'Morgen wendest du es mit eigenem Code an. In ein paar Tagen prüfen drei neue Fragen, ob es hält.' : 'Lies die Erklärung nochmal in Ruhe und lass das Beispiel Schritt für Schritt laufen.', merk: d.b, ohneQuote: false, nochmal: gut ? null : () => denkRunde({ id, was }), nochmalText: 'Nochmal' };
    } });
  }
  if (was === 'anwenden') {
    const l = S.alleLektionen(kurs).find((x) => x.id === d.lek), code = l.q.filter((q) => q.a === 'code').sort((a, b) => (st.q[a.id]?.[0] || 0) - (st.q[b.id]?.[0] || 0))[0], det = V.runde(st, kurs, 'detektiv', gelernt(), 1, d.w).filter((q) => d.w.includes(q.w[0]));
    return runde({ titel: 'Selbst anwenden', teile: [{ titel: `„${d.t}“`, karte: [['r', d.r], ['i', d.b]] }, ...det.map((q) => ({ q, id: q.lek, hilfe: false })), frageTeil(code, false)], ende: ({ code: fertig }) => {
      if (fertig.size) DN.weiter(st, id, heute()); return { schlecht: !fertig.size, titel: fertig.size ? 'Angewendet!' : 'Bleibt offen', text: fertig.size ? 'In 3 Tagen kommen noch drei Kontrollfragen.' : 'Der Schritt wartet auf dich.', merk: d.b, woche: fertig.size > 0 && S.zaehle(st, 'code'), ohneQuote: true };
    } });
  }
  return runde({ titel: 'Kontrolle', spaet: true, teile: fragen(2), ende: ({ antworten }) => {
    const gut = DN.werteKontrolle(st, id, antworten, heute()); return { schlecht: !gut, titel: gut ? 'Denkfehler überwunden!' : 'Er ist noch da', text: gut ? `Drei neue Fragen, und „${d.t}“ kam nicht mehr vor. Taucht er wieder auf, fragt die Dev-Schule nach.` : 'Das ist normal, alte Gedanken sind zäh. Der Weg beginnt nochmal, diesmal geht es schneller.', ohneQuote: true, mehr: aufloesung(antworten), nochmal: gut ? null : () => denkRunde({ id, was: 'verstehen' }), nochmalText: 'Gleich nochmal auflösen' };
  } });
}
function themaUeben(t, leks) {
  const ids = leks.filter((id) => st.lek[id]); if (!ids.length) return;
  runde({ titel: t, teile: geplant(ids, 8), tausch: andere(ids), ende: ({ erg, quote }) => { S.werten(st, erg, heute()); return { titel: quote >= 0.8 ? 'Das sitzt besser!' : 'Gut geübt!', nochmal: () => wissen(), nochmalText: 'Mein Wissen ansehen' }; } });
}
function fokus(id, zaehlt = true) {
  const l = S.alleLektionen(kurs).find((x) => x.id === id), n = l.q.filter((q) => q.a !== 'code').length;
  runde({ titel: l.t, teile: [...(zaehlt ? l.k.map((k, i) => ({ karte: k, titel: i ? null : l.t })) : []), ...S.waehle(st, kurs, [id], n).map((q) => frageTeil(q, false))], ende: ({ erg, quote }) => { S.werten(st, erg, heute()); return { titel: quote >= 0.6 ? 'Gefestigt!' : 'Gut drangeblieben!', text: quote >= 0.6 ? '' : 'Das Thema wackelt noch. Morgen kommt es wieder.', merk: l.m, woche: S.zaehle(st, 'fokus', id) }; } });
}
// Eine Runde nur zu einer Schwäche: kurze Erklärung, dann 6 passende Aufgaben
function ueben(art) {
  const da = new Set(Object.keys(st.lek)), l = S.alleLektionen(kurs).find((x) => x.id === X.ARTEN[art][1]), teile = [], ohne = new Set(), code = new Set();
  if (l && da.has(l.id)) teile.push({ titel: X.ARTEN[art][0], karte: [['p', `**Merk dir:** ${l.m}`], ...l.k.flat().filter((x) => 'ix'.includes(x[0]))] });
  for (let n = 0; n < 24 && ohne.size < 6; n++) { const g = X.gezielt(st, kurs, art, da, new Set([...ohne].filter((x) => !x.startsWith('neu.')))); if (!g) break; const k = String(g.q.c); if (code.has(k + g.q.f)) continue; code.add(k + g.q.f); ohne.add(g.q.erzeugt ? 'neu.' + n : g.q.id); teile.push({ q: g.q, id: g.id, hilfe: false, gezielt: art }); }
  if (!ohne.size) { toast('Dazu gibt es Aufgaben, sobald du die passende Lektion gemacht hast.'); return; }
  runde({ titel: 'Gezielt üben', teile, ende: ({ erg, quote }) => { S.werten(st, erg, heute()); return { titel: quote >= 0.8 ? 'Das sitzt besser!' : 'Gut geübt!', text: quote >= 0.8 ? '' : 'Morgen nochmal, dann wird es leichter.', nochmal: quote < 0.8 ? () => ueben(art) : null, nochmalText: 'Noch eine Runde' }; } });
}
// Nur die Programmier-Aufgaben einer Lektion, noch nicht selbst gelöste zuerst
function nurCode(l) {
  const qs = l.q.filter((q) => q.a === 'code').sort((a, b) => (st.q[a.id]?.[0] ? 1 : 0) - (st.q[b.id]?.[0] ? 1 : 0)); if (!qs.length) return;
  runde({ titel: l.t, teile: qs.map((q) => frageTeil(q, false)), ende: ({ code }) => ({ schlecht: !code.size, titel: code.size ? 'Selbst programmiert!' : 'Bleibt offen', text: code.size ? 'Deine Lösung findest du in der Lektion wieder.' : 'Die Aufgabe wartet auf dich.', woche: code.size > 0 && S.zaehle(st, 'code') }) });
}
function werkstatt() {
  const w = S.werkstatt(st, kurs, X.stolpersteine(st, heute()).map((x) => x.art))[0];
  if (!w) { toast('Die Werkstatt öffnet nach deiner ersten Lektion.'); return; }
  runde({ titel: 'Werkstatt', teile: [frageTeil(w.q)], ende: ({ code }) => code.size ? { titel: 'Dein Programm läuft!', woche: S.zaehle(st, 'code'), nochmal: werkstatt, nochmalText: 'Noch eine Aufgabe' } : { schlecht: true, titel: 'Bleibt offen', text: 'Die Aufgabe kommt später wieder.', nochmal: werkstatt, nochmalText: 'Nochmal versuchen' } });
}
// Kapitel-Test: Fragen und eigenes Programmieren, in den Vertiefungen zwei Programme
const testCode = (i, n) => { const l = kurs.kapitel[i].l.filter((x) => !S.istProjekt(x.id)).sort(() => Math.random() - 0.5), q = l.map((x) => x.q.filter((y) => y.a === 'code').sort((a, b) => (st.q[a.id]?.[0] || 0) - (st.q[b.id]?.[0] || 0) || Math.random() - 0.5)[0]).filter(Boolean); return q.slice(0, n); };
function testFragen(i, n = kurs.kapitel[i].p ? 6 : 7, alt = 2) {
  const neu = S.waehle(st, kurs, kurs.kapitel[i].l.map((l) => l.id).sort(() => Math.random() - 0.5), n), f = Object.keys(st.k).filter((id) => !kurs.kapitel[i].l.some((l) => l.id === id));
  return [...neu, ...S.waehle(st, kurs, f.sort(() => Math.random() - 0.5).slice(0, alt), alt), ...testCode(i, kurs.kapitel[i].p ? 2 : 1)].map((q) => frageTeil(q, false));
}
function kapTest(i) {
  const k = kurs.kapitel[i], neu = !st.test[i];
  runde({ titel: `Test: ${k.t}`, test: true, teile: testFragen(i), ende: ({ erg, quote }) => {
    S.werten(st, erg, heute()); const p = Math.round(quote * 100);
    const lu = Object.entries(erg).filter(([, e]) => e[1]).map(([id]) => lekName(id)), mehr = lu.length ? [h('p.calm', { text: `Schau dir nochmal an: ${lu.join(', ')}. Diese Themen kommen morgen in die Wiederholung.` })] : [];
    if (quote < S.TEST_OK) return { schlecht: true, titel: `${p} %, noch nicht ganz`, text: 'Ab 70 % geht es weiter. Frisch die Lücken auf und versuch es nochmal.', mehr, nochmal: () => kapTest(i), nochmalText: 'Nochmal versuchen' };
    if (neu) st.test[i] = heute();
    return { titel: neu ? `Kapitel ${i + 1} geschafft!` : 'Test bestanden!', text: `${p} % richtig.`, mehr, woche: neu && S.zaehle(st, 'neu') };
  } });
}
function abkuerzung(ziel) {
  const kap = [], rein = (i) => { if (kap.includes(i) || S.kapFertig(st, kurs, i)) return; S.brauchtNoch(st, kurs, i).forEach(rein); kap.push(i); }; rein(ziel); kap.sort((a, b) => a - b);   // das Ziel und alles, was dafür noch fehlt
  const teile = kap.flatMap((i) => S.waehle(st, kurs, kurs.kapitel[i].l.map((l) => l.id).sort(() => Math.random() - 0.5), kap.length > 2 ? 4 : 7)).concat(testCode(ziel, kurs.kapitel[ziel].p ? 2 : 1)).map((q) => frageTeil(q, false));
  runde({ titel: 'Abkürzung', test: true, teile, ende: ({ erg, quote }) => {
    const p = Math.round(quote * 100);
    if (quote < S.ABK_OK) return { schlecht: true, titel: `${p} % richtig`, text: 'Zum Überspringen brauchst du 80 %. Der normale Weg erklärt dir alles in Ruhe.' };
    for (const i of kap) S.ueberspringen(st, kurs, i, heute()); S.werten(st, erg, heute()); S.wocheNeu(st, kurs, heute(), true);
    return { titel: 'Übersprungen!', text: `${p} % richtig. In den nächsten Wochen kommen daraus ab und zu Fragen, damit keine Lücke bleibt.` };
  } });
}
// Einstufung: 3 Fragen je Kapitel, bis ein Kapitel nicht mehr sitzt
function einstufung() {
  let bis = 0;
  const naechste = (i) => {
    const teile = S.waehle(st, kurs, kurs.kapitel[i].l.map((l) => l.id).sort(() => Math.random() - 0.5), 3).map((q) => frageTeil(q, false));
    runde({ titel: `Einstufung: ${kurs.kapitel[i].t}`, test: true, teile, ende: ({ richtig }) => {
      if (richtig === teile.length && i + 1 < grund) { S.ueberspringen(st, kurs, i, heute()); bis = i + 1; return { titel: 'Das sitzt!', text: `Kapitel ${i + 1} kannst du schon.`, nochmal: () => naechste(i + 1), nochmalText: 'Nächstes Kapitel testen' }; }
      return { titel: `Du startest bei Kapitel ${bis + 1}`, text: `„${kurs.kapitel[bis].t}“ ist dein Einstieg. Alles davor ist abgehakt und wird später kurz nachgeprüft.` };
    } });
  };
  S.wocheNeu(st, kurs, heute()); naechste(0);
}
