// node tests/dev/test_wissen.mjs – Protokoll, Wissensprofil, Standortprüfung
import fs from 'fs'; import * as W from '../../js/dev/wissen.js'; import * as S from '../../js/dev/stand.js';
const kurs = JSON.parse(fs.readFileSync(new URL('../../js/dev/kurs.json', import.meta.url))), pr = JSON.parse(fs.readFileSync(new URL('../../js/dev/pruefung.json', import.meta.url)));
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log(c ? '  ok   ' : '  FEHLT', n, c ? '' : JSON.stringify(i)); };
const T = Date.parse('2026-12-29T12:00'), P = W.neuesProtokoll(), ein = (o) => W.eintrag(P, { zeit: T, lek: 'for', art: 'wahl', erg: 1, ...o });
ein({ art: 'wahl', sicher: 2 }); ein({ art: 'luecke', erg: 0, sicher: 2, fehler: 'schleife' }); ein({ art: 'chips' }); ein({ art: 'code', versuche: 3, hilfe: 1, sek: 120 }); ein({ art: 'code', erg: -1, versuche: 2 }); ein({ art: 'ausgabe', ort: 'n' }); ein({ art: 'code', erg: 1, hilfe: 2, sek: 5000 });
let a = W.profil(P).for;
check('Fähigkeiten getrennt gezählt', a.s.wissen.join() === '2,1,2026-12-29,101' && a.s.anwenden[0] === 2 && !a.s.verstehen, a);
check('Erkannt, erinnert und programmiert getrennt', a.fo.e.join() === '2,0' && a.fo.r.join() === '0,1' && a.fo.p.join() === '2,0', a.fo);
check('Hilfen, Versuche, Übersprungenes', a.h.join() === '1,1,3,1', a.h); check('Dauer höchstens 15 Minuten', a.d.code.join() === '120,900', a.d);
check('Sicher und falsch wird gemerkt', a.si.join() === '0,0,0,0,1,1' && a.fa.schleife === 1, a); check('Gleich nochmal zählt nicht als Nachweis', a.n === 5, a.n);
// Zusammenfassen ändert keine Zahl
const Q = W.neuesProtokoll(), R = W.neuesProtokoll(), leks = ['for', 'while', 'array']; let zuf = 7; const z = (n) => (zuf = (zuf * 1103515245 + 12345) % 2147483648) % n;
for (let i = 0; i < W.MAX + 1500; i++) { const o = { zeit: T + i * 6e5, lek: leks[z(3)], art: ['wahl', 'code', 'ausgabe'][z(3)], erg: z(4) ? 1 : 0, versuche: 1 + z(3), hilfe: z(3), sek: 1 + z(90), sicher: [null, 0, 1, 2][z(4)], ort: 'l', fehler: 'index', id: 'x' }; W.eintrag(Q, o); R.e.push([Math.floor(o.zeit / 60000), o.lek, o.art, o.erg, o.versuche, o.hilfe, o.sek, o.sicher, o.ort, o.fehler, o.id]); }
check('Alte Einträge werden zusammengefasst, keine Zahl ändert sich', Q.e.length <= W.MAX && JSON.stringify(W.profil(Q)) === JSON.stringify(W.profil(R)), [Q.e.length]);
check('Größe bleibt klein', JSON.stringify(Q).length < 320000, JSON.stringify(Q).length); console.log('   volles Protokoll:', Math.round(JSON.stringify(Q).length / 1024), 'KB');
check('Profil rechnen verändert das Protokoll nicht', (() => { const v = JSON.stringify(Q); W.profil(Q); return v === JSON.stringify(Q); })());
// Alten Stand übernehmen
const st = S.neuerStand(); for (let i = 0; i < 6; i++) S.ueberspringen(st, kurs, i, '2026-12-01'); const fr = S.alleLektionen(kurs).filter((l) => l.kap < 6).flatMap((l) => l.q); fr.forEach((q, i) => { st.q[q.id] = [2, i % 3 ? 0 : 1, '2026-12-0' + (1 + (i % 9)), i % 3 ? 1 : 0]; });
const alt = W.ausAltem(st, kurs), A = W.profil(alt); check('Alter Stand: jede Antwort ist da', Object.values(A).reduce((s, x) => s + x.n, 0) === Object.values(st.q).reduce((s, x) => s + x[0] + x[1], 0)); check('… nichts erfunden: keine Zeiten, Hilfen, Sicherheit', Object.values(A).every((x) => !x.h.some(Boolean) && !x.si.some(Boolean) && !Object.keys(x.d).length));
// Einschätzung
check('Unter 3 Antworten keine Einschätzung', W.schaetze([2, 0, '', '11']) === null && W.schaetze(undefined) === null); check('Die letzten Ergebnisse zählen, nicht die ersten', W.schaetze([5, 5, '', '11111']) === 3 && W.schaetze([20, 5, '', '00010']) === 1);
check('Überschätzung wird erkannt', W.selbst([0, 0, 0, 0, 4, 3]).urteil === 'ueber' && W.selbst([2, 0, 4, 0, 1, 0]).urteil === 'unter' && W.selbst([0, 1, 1, 1, 9, 1]).urteil === 'passt' && W.selbst([0, 0, 0, 0, 1, 1]).urteil === null);
const themen = kurs.karte.flatMap((b) => b[1]), B = { for: { ...W.profil(W.neuesProtokoll()).for, e: '', z: '', n: 9, s: { anwenden: [1, 5, '', '00001'], wissen: [5, 0, '', '11111'] }, fo: {}, h: [0, 0, 0, 0], d: {}, si: [0, 0, 0, 0, 0, 0], fa: {} } }; check('Lücke wird gefunden', W.luecken(B, themen)[0]?.wo === 'anwenden', W.luecken(B, themen));
check('Verlauf über 8 Wochen', W.verlauf({ tage: { '2026-12-28': { r: 3, f: 1 } } }, '2026-12-29').at(-1).r === 3 && W.verlauf({ tage: {} }, '2026-12-29').length === 8);
// Standortprüfung
const uebung = new Set(S.alleLektionen(kurs).flatMap((l) => l.q.map((q) => (q.c || q.l) + ''))); check('Prüfaufgaben kommen in keiner Übung vor', pr.every((e) => e.v.every((v) => !uebung.has(v.c || v.l))));
check('Zu wenig gelernt: keine Prüfung', !W.pruefungDran(S.neuerStand(), pr, '2026-12-29')); check('Nach 6 Kapiteln ist sie dran', W.pruefungDran(st, pr, '2026-12-29'));
const p1 = W.pruefungAufgaben(st, pr); check('12 Aufgaben, zur Hälfte programmieren, nur Gelerntes', p1.length === 12 && p1.filter((x) => x.q.a === 'code').length === 6 && p1.every((x) => st.lek[x.id]), p1.map((x) => x.fam));
st.sp = [{ t: '2026-12-29', e: p1.map((x, i) => [x.fam, i % 2]) }]; check('28 Tage Pause', !W.pruefungDran(st, pr, '2027-01-25') && W.pruefungDran(st, pr, '2027-01-26'));
S.ueberspringen(st, kurs, 6, '2027-01-01'); S.ueberspringen(st, kurs, 7, '2027-01-01'); const p2 = W.pruefungAufgaben(st, pr), g = p2.filter((x) => p1.some((y) => y.fam === x.fam)); check('Nächstes Mal: 8 gleiche Arten in neuer Fassung, 4 neue', p2.length === 12 && g.length === 8 && g.every((x) => p1.find((y) => y.fam === x.fam).q.id !== x.q.id), [p2.length, g.length]);
st.sp.push({ t: '2027-01-26', e: p2.map((x) => [x.fam, 1]) }); const v = W.pruefungVergleich(st); check('Vergleich nur über gleiche Arten', v.n === 8 && v.jetzt === 8 && v.vorher < 8, v);
console.log(`${ok} ok, ${fail} Fehler`); process.exit(fail ? 1 : 0);
