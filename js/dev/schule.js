// Dev-Schule: Ausbildung zum Entwickler mit C#. Eigenes System, unabhängig von den Fach-Kursen (js/course.js).
//   Inhalt: tools/dev/inhalt → js/dev/kurs.json (tools/dev/bauen.py prüft alles mit dem echten Compiler)
//   Rechnung (Wiederholung, Wochenziele): js/dev/stand.js · Aufgaben: js/dev/aufgaben.js · Doku: docs/dev-schule.md
//   Der Lernstand liegt in der Datenbank (meta, 'devschule') und ist damit in jeder Sicherung.
import * as db from '../db.js';
import { h, icon, sheet, toast, confirmSheet, plural } from '../ui.js';
import { stopCsharp } from '../csharp.js';
import * as S from './stand.js';
import { text, inline, beispiel, schritte, aufgabe, TITEL } from './aufgaben.js';

let kurs = null, st = null, ctx = null;
const heute = () => S.tagVon(new Date());
async function laden() {
  if (!document.getElementById('devcss')) document.head.append(h('link', { id: 'devcss', rel: 'stylesheet', href: new URL('./dev.css', import.meta.url).href }));
  if (!kurs) { const r = await fetch(new URL('./kurs.json', import.meta.url)); if (!r.ok) throw new Error('Kurs nicht geladen'); kurs = await r.json(); }
  const m = await db.getMeta('devschule'); st = { ...S.neuerStand(), ...(m?.stand || {}) };
}
const sichern = () => db.putItems('meta', { id: 'devschule', stand: st, updated: Date.now() }).catch(() => toast('Konnte nicht gespeichert werden. Ist der Speicher voll?', 5000));
const setze = (el, ...k) => el.replaceChildren(...k.filter(Boolean));   // null wäre sonst als Text zu sehen
const lekName = (id) => S.alleLektionen(kurs).find((l) => l.id === id)?.t || id;

// Kurzer Text für die Kachel in „Lernen“
export async function kachelText() {
  const m = await db.getMeta('devschule').catch(() => null), s = m?.stand;
  if (!s?.ziel) return 'C# von null bis fortgeschritten';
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
  const alle = S.alleLektionen(kurs), n = alle.filter((l) => st.lek[l.id]).length, ser = S.serie(st);
  ctx.setHeader({ back: { label: 'Lernen', go: () => ctx.go({ view: 'library' }) }, title: 'Dev-Schule', meta: `${n} von ${alle.length} Lektionen${ser > 1 ? ` · ${ser} Wochen in Folge` : ''}`,
    actions: [ctx.btn('Merkzettel', 'memo', merkzettel), ctx.iconBtn('sliders', 'Ziel einstellen', () => zielSheet())] });
  view.replaceChildren(h('div.dv', null, wocheKarte(), h('h2.section', { text: 'Dein Weg' }), weg()));
}

const ZIEL = {
  neu: (z) => ['branch', z.soll === 1 ? 'Einen neuen Schritt lernen' : `${z.soll} neue Schritte lernen`, st.plan.bis && z.ist < z.soll ? `bis „${st.plan.bis}“` : ''],
  wdh: (z) => ['redo', z.soll === 1 ? 'Einmal wiederholen' : `${z.soll}× wiederholen`, (() => { const d = S.faellige(st, heute()).length; return d ? `${plural(d, 'Thema ist', 'Themen sind')} dran` : 'gerade ist alles frisch'; })()],
  code: (z) => ['code', z.soll === 1 ? 'Eine Aufgabe in der Werkstatt' : `${z.soll} Aufgaben in der Werkstatt`, 'selbst programmieren, ohne Erklärung'],
  fokus: (z) => ['target', `„${lekName(z.id)}“ festigen`, 'da waren zuletzt die meisten Fehler'],
};
function wocheKarte() {
  const v = S.vorschlag(st, kurs, heute()), fertig = S.erfuellt(st.plan) >= 1, rest = 7 - S.wochentag(heute());
  const was = { lektion: () => [v.l.t, 'Nächste Lektion', () => lektion(v.l)], test: () => [`Kapitel-Test: ${kurs.kapitel[v.kap].t}`, 'Zeig, was sitzt', () => kapTest(v.kap)],
    wdh: () => ['Wiederholen', 'Gemischt aus allem, was dran ist', wiederholen], fokus: () => [`„${lekName(v.id)}“ festigen`, 'Kurz erklärt, dann üben', () => fokus(v.id)], code: () => ['Werkstatt', 'Selbst programmieren', werkstatt] }[v.art]();
  const ziele = h('ul.dvziele', null, ...st.plan.ziele.map((z) => {
    const [ic, t, sub] = ZIEL[z.a](z), ok = z.ist >= z.soll;
    const fn = { neu: () => { const x = S.naechstes(st, kurs); if (!x) return; x.art === 'test' ? kapTest(x.kap) : lektion(x.l); }, wdh: wiederholen, code: werkstatt, fokus: () => fokus(z.id) }[z.a];
    return h('li', null, h('button.dvzielz' + (ok ? '.ok' : ''), { on: { click: fn } }, h('span.dvzic', null, icon(ok ? 'check' : ic === 'branch' ? 'book' : ic)), h('span', null, h('b', { text: t }), sub && !ok ? h('small', { text: sub }) : null),
      h('span.dvpunkte', { 'aria-label': `${Math.min(z.ist, z.soll)} von ${z.soll}` }, ...Array.from({ length: Math.min(z.soll, 12) }, (_, i) => h('i' + (i < z.ist ? '.an' : ''))))));
  }));
  return h('section.dvwoche', null,
    h('div.dvwkopf', null, h('h2', { text: fertig ? 'Wochenziel geschafft!' : 'Deine Woche' }), h('span', { text: rest === 1 ? 'letzter Tag' : `noch ${rest} Tage` })),
    h('p.dvgrund', { text: fertig ? 'Alles ab jetzt ist Bonus. Wiederholen hilft immer.' : st.plan.grund }), ziele,
    h('button.dvweiter', { on: { click: was[2] } }, h('span', null, h('small', { text: was[1] }), h('b', { text: was[0] })), icon('right')),
    v.art !== 'wdh' && Object.keys(st.k).length ? h('button.btn.quiet.dvextra', { on: { click: wiederholen } }, icon('redo'), h('span', { text: 'Lieber wiederholen' })) : null);
}
// Der Weg sieht aus wie ein Git-Verlauf: jede Lektion ein Commit, jedes Kapitel endet mit einem Test
function weg() {
  const nx = S.naechstes(st, kurs), box = h('div.dvweg');
  kurs.kapitel.forEach((k, i) => {
    const offen = S.kapOffen(st, kurs, i), fertig = S.kapFertig(st, kurs, i), da = k.l.filter((l) => st.lek[l.id]).length, akt = nx?.kap === i;
    const kr = Math.round(S.kapStaerke(st, k) * 100);
    const d = h('details.dvkap' + (fertig ? '.fertig' : offen ? '.offen' : '.zu'), { open: akt },
      h('summary', null, h('span.dvnr', null, fertig ? icon('check') : String(i + 1)), h('span.dvkt', null, h('b', { text: k.t }), h('small', { text: k.u })), h('span.dvkz', null, fertig ? h('span.dvkraft', { title: `Sitzt zu ${kr} %`, 'aria-label': `Sitzt zu ${kr} %` }, h('i', { style: { width: kr + '%' } })) : h('small', { text: offen ? `${da}/${k.l.length}` : '' }), icon('chev-down'))));
    const l = h('ol.dvcommits');
    k.l.forEach((x) => {
      const done = !!st.lek[x.id], jetzt = nx?.art === 'lektion' && nx.l.id === x.id, darf = done || jetzt, dran = st.k[x.id]?.f <= heute();
      l.append(h('li' + (done ? '.done' : jetzt ? '.jetzt' : ''), null, h('button', { disabled: !darf, on: { click: () => (done ? lekSheet(x) : lektion(x)) } }, h('span', { text: x.t }), done && !S.istProjekt(x.id) ? h('small' + (dran ? '.dran' : ''), { text: dran ? 'auffrischen' : ['wackelt', 'frisch', 'gelernt', 'gut', 'sicher', 'sitzt', 'sitzt'][st.k[x.id]?.s ?? 1] }) : jetzt ? h('small.dran', { text: 'jetzt' }) : null)));
    });
    const tj = nx?.art === 'test' && nx.kap === i;
    l.append(h('li.test' + (st.test[i] ? '.done' : tj ? '.jetzt' : ''), null, h('button', { disabled: !tj && !st.test[i], on: { click: () => kapTest(i) } }, h('span', { text: `Test zu Kapitel ${i + 1}` }), tj ? h('small.dran', { text: 'jetzt' }) : null)));
    d.append(l);
    if (!fertig && (offen || i > 0) && !tj) d.append(h('button.btn.small.quiet.dvabk', { on: { click: () => abkuerzung(i) } }, icon('bolt'), h('span', { text: offen ? 'Kann ich schon: Kapitel per Test überspringen' : 'Bis hierhin überspringen (Test)' })));
    box.append(d);
  });
  return box;
}
async function lekSheet(l) {
  const w = await sheet(l.t, (body, close) => {
    if (l.m) body.append(h('p.dvmerk', null, ...inline(l.m)));
    body.append(h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close('lesen') } }, icon('book'), h('span', { text: S.istProjekt(l.id) ? 'Nochmal programmieren' : 'Nochmal erklären und üben' })),
      S.istProjekt(l.id) ? null : h('button.btn', { on: { click: () => close('ueben') } }, icon('redo'), h('span', { text: 'Nur üben' }))));
  });
  if (w === 'lesen') lektion(l); if (w === 'ueben') fokus(l.id, false);
}
// Alle Merksätze der gelernten Lektionen, durchsuchbar
function merkzettel() {
  sheet('Merkzettel', (body) => {
    const liste = h('div.dvmz'), f = h('input.field', { type: 'search', placeholder: 'Suchen, z. B. Liste oder null', 'aria-label': 'Suchen' });
    const neu = () => {
      const t = f.value.toLowerCase().trim(); liste.textContent = '';
      for (const k of kurs.kapitel) {
        const ls = k.l.filter((l) => l.m && st.lek[l.id] && (!t || (l.t + ' ' + l.m + ' ' + JSON.stringify(l.k)).toLowerCase().includes(t)));
        if (ls.length) liste.append(h('h4', { text: k.t }), ...ls.map((l) => h('details', null, h('summary', null, h('b', { text: l.t }), h('span', null, ...inline(l.m))), ...l.k.map(karte))));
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
    h('p.dvlead', { text: `Vom ersten Befehl bis zu Algorithmen, sauberem Code und Spiele-Logik. ${kurs.kapitel.length} Kapitel, ${n.length} Lektionen, ${n.reduce((a, l) => a + l.q.length, 0)} Aufgaben. Du schreibst echten C#-Code, und er läuft direkt hier.` }),
    h('h2.section', { text: 'Was kannst du schon?' }), gruppe('start', [['neu', 'Ich fange bei null an', 'Lektion 1 erklärt alles'], ['test', 'Ich kann schon etwas', 'Kurzer Test findet deinen Einstieg']]),
    h('h2.section', { text: 'An wie vielen Tagen pro Woche?' }), gruppe('tage', [[2, '2 Tage'], [3, '3 Tage'], [5, '5 Tage'], [7, 'Jeden Tag']]),
    h('h2.section', { text: 'Wie lange am Stück?' }), gruppe('min', [[10, '10 Min.'], [20, '20 Min.'], [30, '30 Min.'], [45, '45 Min.']]),
    h('p.calm', { text: 'Daraus entstehen deine Wochenziele. Sie passen sich jede Woche an: wie gut es lief, was wiederholt werden muss und wo du gerade stehst.' }),
    h('button.dvweiter', { on: { click: async () => { st.ziel = { tage: wahl.tage, min: wahl.min }; if (wahl.start === 'test') { einstufung(); return; } S.wocheNeu(st, kurs, heute()); await sichern(); zeichne(); lektion(kurs.kapitel[0].l[0]); } } }, h('span', null, h('b', { text: 'Loslegen' })), icon('right')));
}
async function zielSheet() {
  const r = await sheet('Dein Wochenziel', (body, close) => {
    const z = { ...st.ziel }, seg = (k, w, e) => { const g = h('div.dvsegs', null, ...w.map((x) => h('button' + (z[k] === x ? '.on' : ''), { on: { click: (ev) => { z[k] = x; [...g.children].forEach((b) => b.classList.toggle('on', b === ev.currentTarget)); } } }, h('b', { text: x + e })))); return g; };
    body.append(h('h4', { text: 'Tage pro Woche' }), seg('tage', [2, 3, 5, 7], ''), h('h4', { text: 'Minuten am Stück' }), seg('min', [10, 20, 30, 45], ''), h('p.calm', { text: 'Die Ziele dieser Woche werden neu berechnet. Was du schon geschafft hast, bleibt.' }),
      h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close(z) } }, h('span', { text: 'Übernehmen' })), h('button.btn.danger', { on: { click: () => close('weg') } }, h('span', { text: 'Dev-Schule zurücksetzen' }))));
  });
  if (r === 'weg') { if (await confirmSheet('Alles zurücksetzen?', 'Dein ganzer Fortschritt in der Dev-Schule wird gelöscht. Das geht nicht rückgängig.', 'Zurücksetzen')) { st = S.neuerStand(); await sichern(); ctx.go({ view: 'dev' }); } return; }
  if (r) { st.ziel = r; S.wocheNeu(st, kurs, heute(), true); await sichern(); zeichne(); }
}

// ---------- Karte mit Erklärung ----------
function karte(teile) {
  return h('div.dvkarte', null, ...teile.map(([a, x, aus, spur]) => a === 'c' ? beispiel(x, aus, spur)
    : a === 'i' ? h('div.dvbild', null, h('b', { text: 'Stell dir vor' }), ...text(x))
    : a === 'x' ? h('div.dvfalle', null, h('b', { text: 'Typischer Fehler' }), ...text(x)) : h('div.dvtext', null, ...text(x))));
}

// ---------- Runde ----------
// schritte: [{ karte, titel } | { q, id: Lektion, wdh?: true, hilfe? }]. Falsche Aufgaben kommen am Ende nochmal.
function runde({ titel, teile, test = false, ende }) {
  let i = 0, F = null, geprueft = false, richtig = 0, falsch = 0; const erg = {}, extra = new Set(), t0 = Date.now(); let warte = 0, letzte = Date.now();
  const balken = h('i'), body = h('div.dvrbody'), fuss = h('div.dvfuss'), kopf = h('span.dvrt', { text: titel });
  const el = h('section.dvlauf', { role: 'dialog', 'aria-modal': 'true', 'aria-label': titel }, h('div.dvrkopf', null, h('button.icbtn', { 'aria-label': 'Schließen', on: { click: raus } }, icon('close')), h('div.dvbalken', null, balken), kopf), body, fuss);
  document.body.append(el); document.body.classList.add('dvoffen'); addEventListener('keydown', taste);
  function taste(e) {
    if (document.querySelector('.dlgscrim')) return;
    if (e.key === 'Escape') raus();
    if (e.key === 'Enter' && !/TEXTAREA|INPUT|BUTTON|SUMMARY/.test(e.target.tagName)) { const b = fuss.querySelector('.dvhaupt'); if (b && !b.disabled) { e.preventDefault(); b.click(); } }
  }
  const zeit = () => { const j = Date.now(); warte += Math.min(j - letzte, 180000); letzte = j; };
  function zu() { stopCsharp(); el.remove(); document.body.classList.remove('dvoffen'); removeEventListener('keydown', taste); }
  async function raus() { if (i > 0 && i < teile.length && !(await confirmSheet('Wirklich aufhören?', test ? 'Der Test zählt dann nicht.' : 'Diese Runde zählt dann noch nicht. Deine Antworten bleiben für die Wiederholung gespeichert.', 'Aufhören'))) return; zu(); await sichern(); zeichne(); }
  const haupt = (t, fn, cls = '') => h('button.dvhaupt' + cls, { on: { click: fn } }, h('span', { text: t }));
  function zeig() {
    zeit(); stopCsharp(); geprueft = false; F = null; balken.style.width = Math.round((i / teile.length) * 100) + '%'; fuss.className = 'dvfuss';
    if (i >= teile.length) { fertig(); return; }
    const t = teile[i];
    if (t.karte) { body.replaceChildren(h('div.dvinnen', null, t.titel ? h('h2', { text: t.titel }) : null, karte(t.karte))); fuss.replaceChildren(haupt('Weiter', weiter)); body.scrollTop = 0; return; }
    const p = haupt(t.q.a === 'code' ? 'Testen' : 'Prüfen', pruefen); p.disabled = true;
    F = aufgabe(t.q, { hilfe: t.hilfe !== false, bereit: (b) => { p.disabled = !b; }, weiter: () => { if (!geprueft) pruefen(); } });
    body.replaceChildren(h('div.dvinnen', null, h('div.dvart', null, h('span', { text: TITEL[t.q.a] }), t.nochmal ? h('em', { text: 'Nochmal' }) : t.wdh ? h('em', { text: `Wiederholung: ${lekName(t.id)}` }) : null), F.el));
    setze(fuss, p, t.q.a === 'code' && !test ? h('button.btn.quiet', { on: { click: () => { F = null; weiter(); } } }, h('span', { text: 'Später machen' })) : null);
    body.scrollTop = 0; if (matchMedia('(hover: hover)').matches) F.fokus?.();
  }
  async function pruefen() {
    if (geprueft) return; geprueft = true;
    const t = teile[i], b = fuss.querySelector('.dvhaupt'); b.disabled = true;
    const r = await F.pruefen(); if (!el.isConnected || teile[i] !== t) return;
    if (r.offen) { geprueft = false; b.disabled = false; b.firstChild.textContent = 'Nochmal testen'; if (!test) return; }   // Code: so oft probieren, wie man will
    F.sperren(r.ok);
    const ok = r.ok && !r.gezeigt;
    if (!t.nochmal) { S.antwort(st, t.q.id, ok, heute()); if (t.q.a !== 'code') { const e = erg[t.id] || (erg[t.id] = [0, 0]); e[ok ? 0 : 1]++; } ok ? richtig++ : falsch++; if (t.q.a === 'code' && r.ok) extra.add(t.q.id); }
    if (!r.ok && !test && !t.nochmal) teile.push({ ...t, nochmal: true });
    geprueft = true; urteil(t, r); sichern();
  }
  const LOB = ['Richtig!', 'Genau!', 'Stimmt!', 'Sehr gut!', 'Passt!'];
  function urteil(t, r) {
    const l = S.alleLektionen(kurs).find((x) => x.id === t.id), q = t.q;
    fuss.className = 'dvfuss ' + (r.ok ? 'gut' : 'schlecht');
    const box = h('div.dvurteil', { role: 'status' }, h('b', { text: r.ok ? LOB[Math.floor(Math.random() * LOB.length)] : test ? 'Leider falsch' : 'Noch nicht' }));
    if (!r.ok && r.loesung != null) box.append(h('p', null, 'Richtig ist: ', h('code', { text: r.loesung || '(nichts)' })));
    if (r.ok && r.genau === false) box.append(h('p', null, 'Ganz genau steht da: ', h('code', { text: r.loesung })));
    if (q.a !== 'code' || r.ok && false) box.append(...text(q.e));
    if (q.a === 'code' && r.ok) box.append(h('details', null, h('summary', { text: r.gezeigt ? 'Musterlösung' : 'Mit der Musterlösung vergleichen' }), beispiel(q.l, null, null)));
    if (r.meldung) box.append(h('p.dvmeld', { text: `C# meldet: ${r.meldung}` }));
    const mehr = h('div.dvbleiste');
    if (q.p) mehr.append(h('button.btn.small', { on: { click: () => zeigSpur(q) } }, icon('list'), h('span', { text: 'Schritt für Schritt ansehen' })));
    if (!r.ok && l && !test) mehr.append(h('button.btn.small', { on: { click: () => sheet(l.t, (b) => { setze(b, l.m ? h('p.dvmerk', null, ...inline(l.m)) : null, ...l.k.map(karte)); }, { wide: true }) } }, icon('book'), h('span', { text: 'Erklärung' })));
    setze(fuss, h('div.dvuscroll', null, box, mehr.childElementCount ? mehr : null), haupt('Weiter', weiter));
    fuss.querySelector('.dvhaupt').focus({ preventScroll: true });
  }
  const zeigSpur = (q) => sheet('Schritt für Schritt', (b) => { b.append(schritte(q.c, q.p, q.x + '\n')); }, { wide: true });
  function weiter() { i++; zeig(); }
  async function fertig() {
    zeit(); const tag = heute(), t = st.tage[tag] || (st.tage[tag] = { r: 0, f: 0, min: 0 }); t.min += Math.max(1, Math.round(warte / 60000));
    const quote = richtig + falsch ? richtig / (richtig + falsch) : 1;
    const e = ende({ erg, quote, richtig, falsch, code: extra }) || {}; await sichern();
    balken.style.width = '100%';
    body.replaceChildren(h('div.dvinnen.dvende', null, h('div.dvring' + (e.schlecht ? '.schlecht' : ''), null, icon(e.schlecht ? 'redo' : 'check')), h('h2', { text: e.titel || 'Geschafft!' }), e.text ? h('p', { text: e.text }) : null,
      e.merk ? h('div.dvmerk', null, h('small', { text: 'Merk dir' }), h('p', null, ...inline(e.merk))) : null,
      richtig + falsch ? h('p.calm', { text: `${richtig} von ${richtig + falsch} beim ersten Versuch richtig` }) : null, e.woche ? h('p.dvwok', null, icon('trophy'), h('span', { text: 'Damit ist dein Wochenziel geschafft!' })) : null, ...(e.mehr || [])));
    const nx = S.vorschlag(st, kurs, tag);
    fuss.className = 'dvfuss'; setze(fuss, haupt('Fertig', () => { zu(); zeichne(); }), e.nochmal ? h('button.btn.quiet', { on: { click: () => { zu(); e.nochmal(); } } }, h('span', { text: e.nochmalText || 'Nochmal' })) : nx.art === 'lektion' ? h('button.btn.quiet', { on: { click: () => { zu(); lektion(nx.l); } } }, h('span', { text: 'Gleich weiter: ' + nx.l.t })) : null);
  }
  zeig();
}

// ---------- Die Arten von Runden ----------
const frageTeil = (q, wdh = true, hilfe = false) => ({ q, id: S.lekVon(q.id), wdh, hilfe });
function lektion(l) {
  const neu = !st.lek[l.id], teile = l.k.map((k, i) => ({ karte: k, titel: i ? null : l.t })), qs = l.q.map((q) => frageTeil(q, false, neu));
  // Eingebaute Wiederholung: bis zu 3 Fragen aus früheren Themen, verteilt zwischen den neuen
  const frueher = S.faellige(st, S.plusTage(heute(), 1)).filter((id) => id !== l.id).slice(0, 3);
  const alt = S.waehle(st, kurs, frueher, Math.min(3, frueher.length)).map((q) => frageTeil(q));
  alt.forEach((a, n) => qs.splice(Math.min(qs.length, 2 + n * 3), 0, a));
  runde({ titel: l.t, teile: [...teile, ...qs], ende: ({ erg }) => {
    st.lek[l.id] = st.lek[l.id] || heute(); S.werten(st, erg, heute(), l.id);
    const w = neu && S.zaehle(st, 'neu'); return { titel: neu ? 'Lektion geschafft!' : 'Aufgefrischt!', merk: l.m, woche: w };
  } });
}
function wiederholen() {
  const tag = heute(); let ids = S.faellige(st, tag), frei = false;
  if (!Object.keys(st.k).length) { toast('Mach erst eine Lektion, dann gibt es etwas zu wiederholen.'); return; }
  if (ids.length < 3) { frei = !ids.length; ids = [...ids, ...Object.entries(st.k).filter(([id]) => !ids.includes(id)).sort((a, b) => a[1].s - b[1].s || a[1].f.localeCompare(b[1].f)).map((x) => x[0])].slice(0, 6); }
  runde({ titel: 'Wiederholung', teile: S.waehle(st, kurs, ids.slice(0, 8), 12).map((q) => frageTeil(q)), ende: ({ erg }) => {
    S.werten(st, erg, tag); const w = S.zaehle(st, 'wdh'), rest = S.faellige(st, tag).length;
    return { titel: 'Wiederholt!', text: frei ? 'Es war noch nichts fällig, du hast vorgearbeitet.' : rest ? `Noch ${plural(rest, 'Thema', 'Themen')} dran.` : 'Für heute ist alles frisch.', woche: w, nochmal: rest ? wiederholen : null, nochmalText: 'Noch eine Runde' };
  } });
}
function fokus(id, zaehlt = true) {
  const l = S.alleLektionen(kurs).find((x) => x.id === id), n = l.q.filter((q) => q.a !== 'code').length;
  runde({ titel: l.t, teile: [...(zaehlt ? l.k.map((k, i) => ({ karte: k, titel: i ? null : l.t })) : []), ...S.waehle(st, kurs, [id], n).map((q) => frageTeil(q, false))], ende: ({ erg }) => { S.werten(st, erg, heute()); return { titel: 'Gefestigt!', merk: l.m, woche: S.zaehle(st, 'fokus', id) }; } });
}
function werkstatt() {
  const w = S.werkstatt(st, kurs)[0];
  if (!w) { toast('Die Werkstatt öffnet nach deiner ersten Lektion.'); return; }
  runde({ titel: 'Werkstatt', teile: [frageTeil(w.q)], ende: ({ code }) => code.size ? { titel: 'Dein Programm läuft!', woche: S.zaehle(st, 'code'), nochmal: werkstatt, nochmalText: 'Noch eine Aufgabe' } : { schlecht: true, titel: 'Bleibt offen', text: 'Die Aufgabe kommt später wieder.', nochmal: werkstatt, nochmalText: 'Nochmal versuchen' } });
}
function testFragen(i, n = 8, alt = 2) {
  const neu = S.waehle(st, kurs, kurs.kapitel[i].l.map((l) => l.id), n), f = Object.keys(st.k).filter((id) => !kurs.kapitel[i].l.some((l) => l.id === id));
  return [...neu, ...S.waehle(st, kurs, f.sort(() => Math.random() - 0.5).slice(0, alt), alt)].map((q) => frageTeil(q, false));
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
  const von = kurs.kapitel.findIndex((_, i) => !S.kapFertig(st, kurs, i)), kap = []; for (let i = von; i <= ziel; i++) kap.push(i);
  const teile = kap.flatMap((i) => S.waehle(st, kurs, kurs.kapitel[i].l.map((l) => l.id).sort(() => Math.random() - 0.5), kap.length > 2 ? 4 : 7)).map((q) => frageTeil(q, false));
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
      if (richtig === teile.length && i + 1 < kurs.kapitel.length) { S.ueberspringen(st, kurs, i, heute()); bis = i + 1; return { titel: 'Das sitzt!', text: `Kapitel ${i + 1} kannst du schon.`, nochmal: () => naechste(i + 1), nochmalText: 'Nächstes Kapitel testen' }; }
      return { titel: `Du startest bei Kapitel ${bis + 1}`, text: `„${kurs.kapitel[bis].t}“ ist dein Einstieg. Alles davor ist abgehakt und wird später kurz nachgeprüft.` };
    } });
  };
  S.wocheNeu(st, kurs, heute()); naechste(0);
}
