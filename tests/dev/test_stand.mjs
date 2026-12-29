// Test der Lern-Rechnung: node tests/dev/test_stand.mjs
import fs from 'fs';
const quelle = fs.readFileSync(new URL('../../js/dev/stand.js', import.meta.url), 'utf8');
const S = await import('data:text/javascript;base64,' + Buffer.from(quelle).toString('base64'));
const kurs = JSON.parse(fs.readFileSync(new URL('../../js/dev/kurs.json', import.meta.url), 'utf8'));
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log(c ? '  ok   ' : '  FEHLT', n, c ? '' : JSON.stringify(i)); };
check('Montag über Jahreswechsel', S.montag('2027-01-03') === '2026-12-28' && S.montag('2026-12-28') === '2026-12-28');
check('Sommerzeit verschiebt keinen Tag', S.plusTage('2027-03-27', 2) === '2027-03-29' && S.plusTage('2026-10-24', 2) === '2026-10-26');
let st = S.neuerStand(); st.ziel = { tage: 3, min: 20 };
S.wocheNeu(st, kurs, '2026-12-28');
const p1 = st.plan; console.log('   Woche 1:', JSON.stringify(p1));
check('Woche 1 hat Neues, bis klar benannt', p1.ziele[0].a === 'neu' && p1.ziele[0].soll >= 2 && !!p1.bis, p1);
S.wocheNeu(st, kurs, '2027-01-03'); check('Gleiche Woche: Plan bleibt', st.plan === p1);
const so = S.neuerStand(); so.ziel = { tage: 5, min: 20 }; S.wocheNeu(so, kurs, '2027-01-03'); check('Start am Sonntag: kleiner Plan', so.plan.ziele.reduce((a, z) => a + z.soll, 0) <= 2, so.plan);

// Stufen
st.lek.start = '2026-12-28'; S.werten(st, { start: [6, 0] }, '2026-12-28', 'start');
check('Neu gelernt: morgen dran', st.k.start.f === '2026-12-29');
S.werten(st, { start: [2, 0] }, '2026-12-28'); check('Zu früh wiederholt zählt nicht hoch', st.k.start.s === 1);
S.werten(st, { start: [2, 0] }, '2026-12-29'); check('Richtig: Abstand wächst', st.k.start.s === 2 && st.k.start.f === '2027-01-03', st.k.start);
S.werten(st, { start: [0, 2] }, '2027-01-03'); check('Falsch: morgen wieder', st.k.start.s === 0 && st.k.start.f === '2027-01-04');

// Ein ganzes Lernleben: guter und schwacher Lerner, 60 Wochen
function leben(gut, tageProWoche, wochen = 60) {
  const s = S.neuerStand(); s.ziel = { tage: 3, min: 20 }; let tag = '2026-12-28', seed = 7; const z = () => (seed = (seed * 16807) % 2147483647) / 2147483647, L = [];
  for (let d = 0; d < wochen * 7; d++, tag = S.plusTage(tag, 1)) {
    S.wocheNeu(s, kurs, tag);
    if (d % 7 === 0) L.push(s.plan.ziele.map((x) => x.a + x.soll).join(' '));
    if (d % 7 >= tageProWoche) continue;
    for (let i = 0; i < 3; i++) {
      const v = S.vorschlag(s, kurs, tag); let qs, neu = null;
      if (v.art === 'lektion') { qs = v.l.q; neu = v.l.id; s.lek[neu] = tag; if (z() < gut) S.geschrieben(s, neu + '.0', tag); S.zaehle(s, 'neu'); }
      else if (v.art === 'test') { qs = []; s.test[v.kap] = tag; S.zaehle(s, 'neu'); }
      else if (v.art === 'wdh') { qs = S.waehle(s, kurs, S.faellige(s, tag).slice(0, 8), 12, z); S.zaehle(s, 'wdh'); }
      else if (v.art === 'fokus') { qs = S.waehle(s, kurs, [v.id], 6, z); S.zaehle(s, 'fokus', v.id); }
      else { qs = []; S.zaehle(s, 'code'); }
      const erg = {}; for (const q of qs) { const r = z() < gut, id = q.id.slice(0, q.id.lastIndexOf('.')); (erg[id] ||= [0, 0])[r ? 0 : 1]++; S.antwort(s, q.id, r, tag); }
      S.werten(s, erg, tag, neu);
    }
  }
  return { s, L, offen: S.faellige(s, tag).length };
}
const a = leben(0.95, 4, 110), b = leben(0.6, 4), c = leben(0.9, 1);
console.log('   guter Lerner:', a.L.slice(0, 4).join(' | '), '…', Object.keys(a.s.lek).length, 'Lektionen, fällig', a.offen);
console.log('   Stufen:', JSON.stringify(Object.values(a.s.k).slice(0, 6)), a.L.slice(20, 24).join(' | '), a.s.wochen.slice(10, 14).map((w) => w.erf).join());
console.log('   viele Fehler:', b.L.slice(1, 5).join(' | '), '…', Object.keys(b.s.lek).length, 'Lektionen, fällig', b.offen);
console.log('   wenig Zeit:  ', c.L.slice(1, 5).join(' | '), '…', Object.keys(c.s.lek).length);
const neu = (l) => l.reduce((x, t) => x + +(t.match(/neu(\d+)/)?.[1] || 0), 0) / l.length;
check('Guter Lerner schafft den ganzen Kurs', S.naechstes(a.s, kurs) === null, S.naechstes(a.s, kurs)?.l?.id);
check('Viele Fehler: weniger Neues pro Woche', neu(b.L.slice(1, 12)) < neu(a.L.slice(1, 12)), [neu(b.L.slice(1, 12)), neu(a.L.slice(1, 12))]);
check('Viele Fehler: es gibt Fokus-Ziele', b.L.some((x) => /fokus/.test(x)));
check('Berge an Wiederholung bleiben begrenzt', a.offen < 60, a.offen);
check('Jede Woche hat ein Ziel', [a, b, c].every((x) => x.L.every((t) => t)));
const w = S.waehle(a.s, kurs, ['if', 'for', 'list'], 9, () => 0.5).map((q) => q.id.split('.')[0]);
check('Wiederholung ist gemischt', w.slice(0, 3).join() === 'if,for,list', w);
const u = S.neuerStand(); S.ueberspringen(u, kurs, 0, '2026-12-28'); check('Übersprungenes wird nachgeprüft', S.naechstes(u, kurs).kap === 1 && Object.values(u.k).every((k) => k.f > '2026-12-28'));
// Lernpfade: Vertiefungen öffnen mit ihren Voraussetzungen, und man kann sich aussuchen, wo es weitergeht
const g = S.neuerStand(); for (let i = 0; i < 10; i++) S.ueberspringen(g, kurs, i, '2026-12-28'); const eng = kurs.kapitel.findIndex((k) => k.l[0].id === 'render');
check('Engine-Werkstatt ist nach Kapitel 10 offen, Teil 2 noch nicht', S.kapOffen(g, kurs, eng) && !S.kapOffen(g, kurs, kurs.kapitel.findIndex((k) => k.l[0].id === 'ecs')));
check('Ohne Wahl geht es mit Kapitel 11 weiter', S.naechstes(g, kurs).kap === 10); g.kap = eng; check('Mit Wahl geht es in der Werkstatt weiter', S.naechstes(g, kurs).l.id === 'render');
check('Voraussetzungen stehen immer früher', kurs.kapitel.every((k, n) => (k.v || []).every((v) => v < n)));
// Meistern: ohne eigenes Programmieren höchstens Stufe 3
const m1 = S.neuerStand(), hoch = (s) => { let t = '2026-12-28'; S.werten(s, { if: [1, 0] }, t, 'if'); for (let i = 0; i < 9; i++) { t = s.k.if.f; S.werten(s, { if: [1, 0] }, t); } return s.k.if.s; };
const m2 = S.neuerStand(); S.geschrieben(m2, 'if.5', '2026-12-28'); check('Nur Fragen: höchstens „gut“. Selbst programmiert: bis ganz oben', hoch(m1) === 3 && hoch(m2) === 6, [m1.k.if, m2.k.if]);
check('Ankreuzen kommt in der Wiederholung zuletzt', S.waehle(S.neuerStand(), kurs, ['solid'], 9, () => 0.5).map((q) => q.a).join().match(/^((?!wahl).)*(wahl,?)*$/) !== null);
console.log(`${ok} ok, ${fail} Fehler`); process.exit(fail ? 1 : 0);
