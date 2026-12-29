// Dev-Schule: Seite „Mein Wissen“. Zeigt Gemessenes und Einschätzungen getrennt. Rechnung: wissen.js, Aufruf: schule.js
//   umfeld: { st, kurs, A (Profil), P (Protokoll), pr (Prüfaufgaben), heute, name(id), lektion(l), blatt(l), pruefung(), schalter(an), ueben(thema, lektionen), DK (Denkfehler), denk(d, was), zu() }
import { h, icon, sheet, plural } from '../ui.js';
import * as W from './wissen.js';
import * as S from './stand.js';
import * as G from './gedaechtnis.js';
import * as P2 from './planer.js';
import { ARTEN } from './fehler.js';
import * as DN from './dna.js';
import { TITEL, zeilen, inline } from './aufgaben.js';

const datum = (t) => (t ? `${Number(t.slice(8))}.${Number(t.slice(5, 7))}.${t.slice(0, 4)}` : ''), proz = (r, n) => Math.round((r / n) * 100);
const dauer = (s) => (s < 60 ? `${s} Sek.` : `${Math.round(s / 60)} Min.`);
const wortKl = { sicher: 3, fortgeschritten: 3, 'teilweise verstanden': 2, teilweise: 2, unsicher: 1 };
const marke = (w) => h('span.wsmarke.w' + (wortKl[w] || 0), { text: w || 'zu wenig Daten' });
const zelle = (a, k) => { const s = a.s[k], n = s ? s[0] + s[1] : 0, w = W.schaetze(s); return h('span.wszelle.w' + (w || 0), null, h('small', { text: W.FAEH[k] }), h('b', { text: n ? `${proz(s[0], n)} %` : '–' })); };
const vier = (a) => h('span.wsvier', null, ...Object.keys(W.FAEH).map((k) => zelle(a, k)));

// Die vier Stufen mit Nachweisen: Was ist da, was fehlt noch?
export function stufenListe(s) {
  return h('div.wsstufen', null, h('p', { text: s.stufe ? `Stufe ${s.stufe} von 4: ${W.STUFEN[s.stufe]}` : 'Gelernt, aber noch keine Stufe geschafft' }), s.stufe < 4 ? h('small.calm', { text: 'Eine Stufe zählt erst, wenn es auch nach einer Pause klappt.' }) : null, ...s.teile.map((t, i) => h('div' + (t.ok && s.stufe > i ? '.da' : ''), null, h('b', { text: `${i + 1} ${W.STUFEN[i + 1]}` }), h('ul', null, ...t.punkte.map(([ok, x]) => h('li' + (ok ? '.ok' : ''), null, icon(ok ? 'check' : 'right'), h('span', { text: x }))), t.wackelt ? h('li', null, icon('redo'), h('span', { text: 'zuletzt 3 von 4 falsch, darum erst auffrischen' })) : null))));
}
export function oeffne(u) {
  const { st, kurs, A, P, pr, heute } = u, alle = kurs.karte.flatMap((b) => b[1]);
  const body = h('div.dvinnen'), el = h('section.dvlauf.wsseite', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Mein Wissen' }, h('div.dvrkopf', null, h('button.icbtn', { 'aria-label': 'Schließen', on: { click: () => zu() } }, icon('close')), h('b.lbtitel', { text: 'Mein Wissen' })), h('div.dvrbody', null, body));
  const taste = (e) => { if (e.key === 'Escape' && !document.querySelector('.dlgscrim')) zu(); }; addEventListener('keydown', taste);
  function zu(danach = null) { el.remove(); removeEventListener('keydown', taste); if (!document.querySelector('.dvlauf')) document.body.classList.remove('dvoffen'); (danach || u.zu)(); }
  const n = Object.values(A).reduce((a, x) => a + x.n, 0), seit = [...Object.values(A).map((x) => x.e), ...Object.keys(st.tage).filter((t) => st.tage[t].r + st.tage[t].f)].filter(Boolean).sort()[0], si = W.selbst(Object.values(A).reduce((a, x) => a.map((y, i) => y + x.si[i]), [0, 0, 0, 0, 0, 0]));
  const themaKnopf = (t, leks, extra) => h('button.wsthema', { on: { click: () => akte(t, leks) } }, h('span', null, h('b', { text: t }), extra ? h('small', { text: extra }) : null), icon('right'));

  const name = (id) => S.alleLektionen(kurs).find((l) => l.id === id)?.t || id;
  // Geschätzt aus dem Gedächtnis-Modell: Haltbarkeit und wie gut es heute noch da ist. Es zählt die schwächste Lektion
  function gedaechtnisTeil(da) {
    const l = da.filter((x) => st.k[x.id]).map((x) => ({ p: G.abrufbar(st, x.id, heute), h: G.haltbar(st, x.id), d: G.seit(st, x.id, heute), t: x.t })).sort((a, b) => a.p - b.p)[0]; if (!l) return [];
    return [h('h4', { text: 'Gedächtnis' }), h('p', { text: `Heute noch zu etwa ${Math.round(l.p * 100)} % da (geschätzt), ${l.d ? `zuletzt geübt vor ${plural(l.d, 'Tag', 'Tagen')}` : 'heute geübt'}. ${da.length > 1 ? `Es zählt die schwächste Lektion: „${l.t}“.` : ''}` })];
  }
  // Worauf es aufbaut und wofür man es braucht (tools/dev/voraus.py)
  function netz(leks) {
    const vor = [...new Set(leks.flatMap((id) => S.alleLektionen(kurs).find((l) => l.id === id)?.v || []))].filter((id) => !leks.includes(id)), nach = [...new Set(leks.flatMap((id) => P2.gebrauchtFuer(kurs, id)))].filter((id) => !leks.includes(id));
    const z = (t, ids) => (ids.length ? h('p.wsnetz', null, h('b', { text: t }), ...ids.slice(0, 8).map((id) => h('span' + (st.lek[id] ? (P2.wackelt(st, id, heute) ? '.wackelt' : '.da') : ''), { text: name(id) })), ids.length > 8 ? h('small', { text: `und ${ids.length - 8} weitere` }) : null) : null); const x = [z('Baut auf', vor), z('Gebraucht für', nach)].filter(Boolean); return x.length ? [h('h4', { text: 'Zusammenhang' }), ...x] : [];
  }
  // Fehler-DNA: bestätigte Denkfehler mit Belegen, überwundene und Flüchtigkeit
  function dna() {
    const ja = DN.liste(st, u.DK, 'ja'), weg = DN.liste(st, u.DK, 'weg'), fragt = DN.liste(st, u.DK, 'frage').length; if (!n) return null;
    return h('section', null, h('h2', { text: 'Fehler-DNA' }), h('p', { text: ja.length ? 'Diese Denkfehler stecken hinter deinen Fehlern. Jeder hat drei Schritte, dann ist er weg.' : `${weg.length ? 'Gerade ist keiner offen.' : 'Noch kein Denkfehler gefunden.'} Häufen sich Fehler, die zusammenpassen, fragt die App kurz nach.` }),
      ...ja.map(({ d, e }) => h('button.wsthema.wsdenk', { on: { click: () => denkAkte(d, e) } }, h('span', null, h('b', { text: `„${d.t}“` }), h('small', { text: `Schritt ${e.p + 1} von 3: ${DN.SCHRITTE[e.p]}${DN.ab(e) > heute ? `, ab ${datum(DN.ab(e))}` : ''}` })), h('span.dvpunkte', { 'aria-hidden': 'true' }, ...DN.SCHRITTE.map((_, i) => h('i' + (i < e.p ? '.an' : '')))), icon('right'))),
      fragt ? h('p.calm', { text: fragt === 1 ? 'Eine kurze Nachfrage wartet auf der Startseite.' : `${fragt} kurze Nachfragen warten auf der Startseite.` }) : null,
      weg.length ? h('p.wsnetz', null, h('b', { text: 'Überwunden' }), ...weg.map(({ d }) => h('span.da', { text: d.t }))) : null,
      st.fl ? h('p.calm', { text: `${plural(st.fl, 'Flüchtigkeitsfehler', 'Flüchtigkeitsfehler')} schnell selbst gefunden. Die zählen nicht als Schwäche.` }) : null);
  }
  async function denkAkte(d, e) {
    const w = await sheet(`„${d.t}“`, (b, close) => b.append(h('h4', { text: 'Symptom' }), ...(e.bel || []).map(([t, c, ein, x]) => h('div.wsbeleg', null, zeilen(c), h('p', null, 'Du: ', h('code', { text: ein || '(nichts)' }), ' Richtig: ', h('code', { text: x }), h('small', { text: ` ${datum(t)}` })))),
      h('h4', { text: 'Fehlerart' }), h('p', { text: d.w.map((x) => ARTEN[x][0]).join(', ') }), h('h4', { text: 'Denkfehler' }), h('p', { text: d.d }), h('p', null, h('b', { text: 'So ist es wirklich: ' }), ...inline(d.r)), h('button.btn.primary', { on: { click: () => close('los') } }, icon('target'), h('span', { text: `Schritt ${e.p + 1}: ${DN.SCHRITTE[e.p]}` })), DN.ab(e) > heute ? h('p.calm', { text: `Geplant ab ${datum(DN.ab(e))}. Mit Pause hält es besser, vorziehen geht aber.` }) : null), { wide: true });
    if (w) zu(() => { u.zu(); u.denk(d, ['verstehen', 'anwenden', 'kontrolle'][e.p]); });
  }
  function gedaechtnis() {
    const b = G.bericht(st); if (!Object.keys(st.k).length) return null; const v = `${Math.abs(b.besser * 100).toFixed(1).replace('.', ',')} %`;
    return h('section', null, h('h2', { text: 'Gedächtnis' }), h('p', { text: b.an ? `Dein eigenes Modell plant die Wiederholungen. Es sagt dein Vergessen um ${v} genauer voraus als die feste Tabelle (gemessen an ${b.n} Abrufen).` : b.fehlt ? `Zurzeit plant die feste Tabelle: 1, 2, 5, 12, 25, 50, 90 Tage. Dein eigenes Modell lernt mit. Für einen Vergleich fehlen noch ${b.fehlt} Abrufe nach mindestens einem Tag Pause.` : `Die feste Tabelle plant weiter. Dein eigenes Modell war bei ${b.n} Abrufen ${b.besser > 0 ? `um ${v} genauer, das reicht noch nicht als Beweis` : 'nicht genauer'}.` }));
  }

  // ---- Akte eines Themas ----
  async function akte(t, leks) {
    const a = W.zusammen(A, leks), ls = leks.map((id) => S.alleLektionen(kurs).find((l) => l.id === id)), da = ls.filter((l) => st.lek[l.id]), ev = P.e.filter((e) => leks.includes(e[1])).slice(-12).reverse(), z = (k, v) => (v ? h('div', null, h('dt', { text: k }), h('dd', { text: v })) : null);
    const faellig = da.map((l) => st.k[l.id]?.f).filter(Boolean).sort()[0], arten = Object.entries(a.fa).filter(([x]) => ARTEN[x]).sort((x, y) => y[1] - x[1]).slice(0, 3), dz = Object.entries(a.d).map(([k, d]) => `${k === 'chips' ? 'Lücke mit Auswahl' : k === 'luecke' ? 'Lücke' : TITEL[k] || k}: ${dauer(W.mitte(d))}`), s = W.selbst(a.si);
    const w = await sheet(t, (b, close) => b.append(...[
      da.length ? stufenListe(P2.stufeVon(kurs, A, leks)) : null, da.length ? h('button.btn.primary.wsueben', { on: { click: () => close('ueben') } }, icon('target'), h('span', { text: 'Dieses Thema üben' })) : null,
      h('h4', { text: 'Einschätzung' }), h('p.calm', { text: a.n ? 'Geschätzt aus deinen letzten Antworten. Die Prozente sind gemessen.' : 'Hier hast du noch nichts beantwortet.' }), h('div.wsliste', null, ...Object.keys(W.FAEH).map((k) => { const x = a.s[k], m = x ? x[0] + x[1] : 0; return h('div', null, h('span', null, h('b', { text: W.FAEH[k] }), h('small', { text: m ? `${x[0]} von ${m} richtig (${proz(x[0], m)} %)` : k === 'transfer' ? 'neue Aufgaben und Begründen, noch nichts davon' : 'noch keine Antwort' })), m ? marke(W.WORT[W.schaetze(x)]) : null); })),
      ...gedaechtnisTeil(da), ...netz(leks),
      a.n ? h('h4', { text: 'Gemessen' }) : null, a.n ? h('dl.wsdaten', null, ...[z('Erstkontakt', datum(a.e)), z('Zuletzt', datum(a.z)), z('Nächste Wiederholung', faellig ? (faellig <= heute ? 'jetzt dran' : datum(faellig)) : ''), ...Object.entries(W.FORMEN).map(([k, x]) => (a.fo[k] ? z(x[0].toUpperCase() + x.slice(1), `${a.fo[k][0]} von ${a.fo[k][0] + a.fo[k][1]} richtig`) : null)),
        z('Hilfen', [a.h[0] && plural(a.h[0], 'Tipp', 'Tipps'), a.h[1] && `${a.h[1]}-mal Lösung angesehen`, a.h[2] && plural(a.h[2], 'zusätzlicher Versuch', 'zusätzliche Versuche'), a.h[3] && `${a.h[3]}-mal übersprungen`].filter(Boolean).join(', ')), z('Übliche Dauer', dz.join(', ')), z('Sicher gewesen', s.sicher[0] + s.sicher[1] ? `${s.sicher[0] + s.sicher[1]}-mal, davon ${s.sicher[0]} richtig` : ''), z('Häufigste Fehler', arten.map(([x, m]) => `${ARTEN[x][0]} (${m})`).join(', '))].filter(Boolean)) : null,
      ev.length ? h('details.wsprot', null, h('summary', { text: `Protokoll: die letzten ${ev.length} Antworten` }), ...ev.map((e) => h('div', null, h('small', { text: datum(W.tagAus(e[0])) }), h('span', { text: e[2] === 'auftrag' ? 'Studio-Auftrag' : e[2] === 'chips' ? 'Lücke mit Auswahl' : TITEL[e[2]] || e[2] }), h('b.' + (e[3] === 1 ? 'gut' : e[3] === 0 ? 'schlecht' : 'egal'), { text: e[3] === 1 ? 'richtig' : e[3] === 0 ? 'falsch' : 'übersprungen' }), h('small', { text: [e[4] > 1 && `${e[4]} Versuche`, e[5] === 1 && 'mit Tipp', e[5] === 2 && 'Lösung gesehen', e[6] && dauer(e[6]), e[7] !== null && ['geraten', 'unsicher', 'sicher'][e[7]], e[8] === 'n' && 'gleich nochmal, zählt nicht'].filter(Boolean).join(', ') })))) : null,
      h('h4', { text: 'Lektionen' }), h('div.dvbliste', null, ...ls.map((l) => { const g = !!st.lek[l.id], jetzt = !g && S.kapOffen(st, kurs, l.kap) && S.schrittIn(st, kurs, l.kap)?.l?.id === l.id; return h('button' + (g ? '.fertig' : ''), { disabled: !g && !jetzt, on: { click: () => close(l) } }, h('i', null, g ? icon('check') : '·'), h('span', null, h('b', { text: l.t }), h('small', { text: `Kapitel ${l.kap + 1}` })), h('small', { text: g ? '' : jetzt ? 'jetzt offen' : 'kommt noch' })); }))].filter(Boolean)), { wide: true });
    if (w === 'ueben') { zu(() => { u.zu(); u.ueben(t, leks); }); return; }
    if (w) zu(() => { u.zu(); st.lek[w.id] ? u.blatt(w) : u.lektion(w); });
  }
  async function bereich([name, ts]) { const w = await sheet(name, (b, close) => b.append(h('div.wsthemen', null, ...ts.map(([t, leks]) => { const a = W.zusammen(A, leks); return h('button.wsbereich', { on: { click: () => close([t, leks]) } }, h('span.wsbkopf', null, h('b', { text: t }), a.n ? null : h('small', { text: leks.some((x) => st.lek[x]) ? 'noch keine Antwort' : 'kommt noch' })), a.n ? vier(a) : null); }))), { wide: true }); if (w) { await akte(...w); if (el.isConnected) bereich([name, ts]); } }

  // ---- Teile der Seite ----
  function standort() {
    const l = st.sp?.at(-1), v = W.pruefungVergleich(st), dran = W.pruefungDran(st, pr, heute), geht = W.pruefungMoeglich(st, pr), code = (s) => s.e.filter((x) => x[0].endsWith('.c')), z = (s) => `${s.e.filter((x) => x[1]).length} von ${s.e.length} richtig, davon Programme ${code(s).filter((x) => x[1]).length} von ${code(s).length}`;
    return h('section.wskarte', null, h('h2', { text: l ? 'Standortprüfung' : 'Startprüfung' }), h('p', { text: l ? `Letzte am ${datum(l.t)}: ${z(l)}.` : geht ? 'Miss zuerst, wo du stehst: 12 neue Aufgaben ohne Tipps. Sie kommen nie in den Übungen vor.' : 'Sie öffnet, sobald du ungefähr drei Kapitel gelernt hast.' }),
      v ? h('p', null, 'Bei denselben ', h('b', { text: `${v.n} Aufgabenarten` }), `: vorher ${v.vorher}, jetzt ${v.jetzt} richtig.`) : null,
      geht ? h('button.btn' + (dran ? '.primary' : ''), { disabled: !dran, on: { click: () => zu(() => { u.zu(); u.pruefung(); }) } }, icon('target'), h('span', { text: dran ? (l ? 'Prüfung starten' : 'Startprüfung machen') : `Wieder ab ${datum(S.plusTage(l.t, W.PR_TAGE))}` })) : null);
  }
  function sicherheit() {
    const zeile = (t, [r, f]) => (r + f ? h('div', null, h('span', { text: t }), h('div.lbbalken', { 'aria-hidden': 'true' }, h('i.gut', { style: { width: proz(r, r + f) + '%' } })), h('b', { text: `${r} von ${r + f}` })) : null);
    const satz = { ueber: 'Du überschätzt dich manchmal: Mehr als jede vierte Antwort, bei der du sicher warst, war falsch. Prüf solche Antworten kurz nach.', unter: 'Du kannst mehr, als du denkst: Auch wenn du unsicher bist, stimmt es meistens.', passt: 'Dein Gefühl passt gut zu deinem Können.' }[si.urteil] || (si.n ? 'Noch zu wenig Antworten für ein Urteil.' : 'Bei etwa jeder dritten Aufgabe fragt die App, wie sicher du bist. Hier siehst du dann, ob dein Gefühl stimmt.');
    const schief = alle.map(([t, l]) => [t, l, W.zusammen(A, l).si[5]]).filter((x) => x[2] >= 2).sort((a, b) => b[2] - a[2]).slice(0, 3), an = h('input', { type: 'checkbox', checked: st.sicherAus ? null : '', on: { change: (e) => u.schalter(e.target.checked) } });
    return h('section', null, h('h2', { text: 'Gefühl und Können' }), h('p', { text: satz }), si.n ? h('div.wsgefuehl', { role: 'group', 'aria-label': 'Richtige Antworten je nach Gefühl' }, zeile('Sicher', si.sicher), zeile('Unsicher', si.unsicher), zeile('Geraten', si.geraten)) : null, schief.length ? h('p', { text: 'Sicher und trotzdem falsch:' }) : null, ...schief.map(([t, l, m]) => themaKnopf(t, l, `${m}-mal`)), h('label.wsschalter', null, an, h('span', { text: 'Nach der Sicherheit fragen' })));
  }
  const lu = W.luecken(A, alle), ver = W.verlauf(st, heute), max = Math.max(1, ...ver.map((x) => x.r + x.f));
  body.replaceChildren(...[
    h('p', { text: n ? `${n} ${n === 1 ? 'Antwort' : 'Antworten'} seit dem ${datum(seit)}. Prozente sind gemessen, Wörter wie „sicher“ oder „teilweise“ sind geschätzt.` : 'Noch keine Antworten. Mach deine erste Lektion, dann füllt sich diese Seite.' }),
    standort(),
    lu.length ? h('section', null, h('h2', { text: 'Deine größten Lücken' }), ...lu.map((x) => themaKnopf(x.t, x.leks, `${W.FAEH[x.wo]}: ${W.WORT[W.schaetze(W.zusammen(A, x.leks).s[x.wo])]}`))) : null,
    dna(),
    h('section', null, h('h2', { text: 'Bereiche' }), ...kurs.karte.map((b) => { const da = b[1].filter((t) => t[1].some((x) => st.lek[x])), a = W.zusammen(A, b[1].flatMap((t) => t[1])); return h('button.wsbereich', { on: { click: () => bereich(b) } }, h('span.wsbkopf', null, h('b', { text: b[0] }), h('small', { text: `${da.length} von ${b[1].length} Themen gelernt` }), a.n ? marke(W.niveau(da.map((t) => W.zusammen(A, t[1])))) : null), a.n ? vier(a) : null); })),
    sicherheit(),
    gedaechtnis(),
    h('section', null, h('h2', { text: 'Letzte 8 Wochen' }), h('div.wswochen', { role: 'img', 'aria-label': ver.map((x) => `Woche ab ${datum(x.m)}: ${x.r + x.f} Antworten${x.r + x.f ? `, ${proz(x.r, x.r + x.f)} % richtig` : ''}`).join('; ') }, ...ver.map((x) => { const m = x.r + x.f; return h('div', null, h('b', { text: m ? `${proz(x.r, m)} %` : '' }), h('span', { style: { height: `${Math.round((m / max) * 90) + (m ? 6 : 2)}px`, background: m ? null : 'var(--line, #d5dae6)' } }, h('i', { style: { height: m ? proz(x.r, m) + '%' : '0' } })), h('small', { text: `${Number(x.m.slice(8))}.${Number(x.m.slice(5, 7))}.` })); })), h('p.calm', { text: 'Höhe: Zahl der Antworten. Grün: davon richtig.' })),
  ].filter(Boolean));
  document.body.append(el); document.body.classList.add('dvoffen');
}
