// Test der Buch-Aufgaben: node tests/dev/test_buch.mjs
import fs from 'fs';
const lade = (p) => import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync(new URL(p, import.meta.url), 'utf8')).toString('base64'));
const B = await lade('../../js/dev/buch.js'), S = await lade('../../js/dev/stand.js'), kurs = JSON.parse(fs.readFileSync(new URL('../../js/dev/kurs.json', import.meta.url), 'utf8'));
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log(c ? '  ok   ' : '  FEHLT', n, c ? '' : JSON.stringify(i)); };
const neu = (min = 45) => ({ ...S.neuerStand(), ziel: { tage: 3, min }, buch: true });
let st = neu(); let a = B.abschnitt(st, kurs); check('Start: kurz, ab Kapitel 1', a.kap === 1 && a.von === 25 && a.seiten === 3, a);
const l1 = a.seiten; B.fertig(st, kurs, a, 1, 4); a = B.abschnitt(st, kurs); check('Gut gelaufen: länger und weitergeblättert', a.seiten > l1 && a.von === 28 && B.fragenZahl(st, kurs) === 5, a);
const l2 = a.seiten; B.fertig(st, kurs, a, 0.5, 4); a = B.abschnitt(st, kurs); check('Schlecht gelaufen: kürzer, aber weiter', a.seiten < l2 && a.von === 32, a);
let von = a.von; B.fertig(st, kurs, a, 0.2, 4); a = B.abschnitt(st, kurs); check('Sehr schlecht: gleiche Stelle, noch kürzer', a.von === von && a.seiten === 2, a);
B.fertig(st, kurs, a, 0.2, 4); check('Nicht ewig an einer Stelle', B.abschnitt(st, kurs).von > von);
st = neu(10); for (let i = 0; i < 9; i++) B.fertig(st, kurs, B.abschnitt(st, kurs), 1, 5); check('Kurze Runden eingestellt: Aufgabe bleibt kurz', B.abschnitt(st, kurs).seiten <= 5 && B.fragenZahl(st, kurs) === 5, B.abschnitt(st, kurs));
st = neu(); let n = 0, seite = 25, luecke = false, quer = false; while (!B.durch(st, kurs) && n < 500) { const p = B.abschnitt(st, kurs), i = kurs.buch.kap.findIndex((k) => k[0] === p.kap); if (p.von !== seite) luecke = true; if (p.bis > B.kapEnde(kurs, i) || p.seiten < 2) quer = true; seite = p.bis + 1; B.fertig(st, kurs, p, n % 5 ? 0.9 : 0.5, 5); n++; }
check(`Ganzes Buch lesbar (${n} Aufgaben), keine Seite fehlt`, B.durch(st, kurs) && !luecke && seite === 743, [n, seite]); check('Nie über ein Kapitelende, nie nur eine Seite', !quer); check('Buch durch: keine Aufgabe mehr', B.abschnitt(st, kurs) === null && !B.dran(st, kurs, 0));
const T = Date.parse('2026-12-29T14:20:00Z'); st = neu(); check('Ohne Pause dran', B.dran(st, kurs, T)); B.pausieren(st, kurs, T);
check('Pause: 15 Minuten nichts', !B.dran(st, kurs, T) && B.pauseRest(st, kurs, T) === 15 && !B.dran(st, kurs, T + 14.9 * 60000)); check('Danach wieder dran', B.dran(st, kurs, T + 15 * 60000));
check('Uhr zurückgestellt sperrt nicht dauerhaft', B.dran(st, kurs, T - 864e5)); B.pauseEnde(st, kurs); check('Pause vorzeitig beenden', B.dran(st, kurs, T + 1000));
// Wochenplan und Vorschlag
const h = '2026-12-28'; st = neu(20); S.wocheNeu(st, kurs, h); check('Wochenziel enthält Buch', st.plan.ziele.some((z) => z.a === 'buch'), st.plan.ziele); const ohne = neu(20); ohne.buch = false; S.wocheNeu(ohne, kurs, h); check('Ohne Buch kein Buch-Ziel', !ohne.plan.ziele.some((z) => z.a === 'buch'));
check('Erst eine Lektion', S.vorschlag(st, kurs, h, true).art === 'lektion'); st.lek.start = h; S.werten(st, {}, h, 'start'); S.zaehle(st, 'neu'); check('Dann das Buch', S.vorschlag(st, kurs, h, true).art === 'buch', S.vorschlag(st, kurs, h, true)); check('In der Pause stattdessen weiter mit Lektionen', S.vorschlag(st, kurs, h, false).art === 'lektion');
// Fragen passen zum Gelesenen
st = neu(); for (let i = 0; i < 4; i++) S.ueberspringen(st, kurs, i, h); B.setzeSeite(st, kurs, 65); a = B.abschnitt(st, kurs); const t = B.themen(st, kurs, a); check('Seite 65 bis 67: Fragen zu Bedingungen', t.hier.slice(0, 3).join() === 'if,elseif,logik', t);
check('Nichts Ungelesenes und Ungelerntes', !t.hier.includes('while') && !t.hier.includes('for') && !t.hier.includes('array'), t.hier); check('Unsinnige Seiten werden abgelehnt', !B.setzeSeite(st, kurs, 5) && !B.setzeSeite(st, kurs, 9999) && !B.setzeSeite(st, kurs, NaN));
console.log(`${ok} ok, ${fail} Fehler`); process.exit(fail ? 1 : 0);
