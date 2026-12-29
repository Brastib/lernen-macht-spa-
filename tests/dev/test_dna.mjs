// node tests/dev/test_dna.mjs – Fehler-DNA: Spuren, Nachfrage, Trainingspfad, Flüchtigkeit, künstliche Lernende
import fs from 'fs'; import * as S from '../../js/dev/stand.js'; import * as W from '../../js/dev/wissen.js'; import * as P from '../../js/dev/planer.js'; import * as X from '../../js/dev/fehler.js'; import * as N from '../../js/dev/dna.js';
const lade = (f) => JSON.parse(fs.readFileSync(new URL('../../js/dev/' + f, import.meta.url))), kurs = lade('kurs.json'), D = lade('denkfehler.json'), alle = S.alleLektionen(kurs), Q = new Map(alle.flatMap((l) => l.q).map((q) => [q.id, q]));
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log(c ? '  ok   ' : '  FEHLT', n, c ? '' : JSON.stringify(i)?.slice(0, 600)); };
const wuerfel = (saat) => { let z = saat; return () => (z = (z * 16807) % 2147483647) / 2147483647; }, T = '2026-12-29', neu = (n = 19) => { const st = S.neuerStand(); for (let i = 0; i < n; i++) S.ueberspringen(st, kurs, i, '2026-12-01'); return st; };

// ---------- Inhalt ----------
check(`${D.length} Denkfehler, je 3 Aufgaben in 3 Fassungen`, D.length >= 40 && D.every((d) => d.q.length === 3 && d.q.every((f) => f.length === 3 && f.every((q) => q.x && q.f != null && q.x !== q.f))));
check('Jede Fehlerart gibt es, jede Lektion auch', D.every((d) => d.w.every((w) => X.ARTEN[w]) && alle.some((l) => l.id === d.lek)));
check('Jede Ankreuz-Frage begründet jede falsche Antwort', [...Q.values()].filter((q) => q.a === 'wahl').every((q) => q.u?.length === q.o.length - 1 && q.u.every((x) => x.length > 8) && (!q.ud || q.ud.every((x) => !x || N.finde(D, x)))));
check('Fehlerwege: nie die richtige Antwort', [...Q.values()].filter((q) => q.g).every((q) => q.g.every((g) => g[0].trim() !== q.x.trim() && q.c.split('\n')[g[1]].trim() !== g[2])));

// ---------- Spuren ----------
const st = neu(), sp = (q, lek, r, s) => Object.fromEntries(N.spuren(D, st, q, lek, r, s)), frei = { w: ['handwerk'] };
check('Genau die Denkfehler-Antwort ist die stärkste Spur', sp({ w: ['verweis'], denk: 'kopie' }, 'wertref', { falle: true }).kopie === 1.5); check('Sicher und falsch wiegt mehr, geraten weniger', sp({ w: ['verweis'], denk: 'kopie' }, 'wertref', { falle: true }, 2).kopie === 1.95 && sp({ w: ['verweis'], denk: 'kopie' }, 'wertref', { falle: true }, 0).kopie === 0.75);
const wq = Q.get('stackqueue.2'); check('Ankreuzen: Die gewählte Antwort zeigt den Denkfehler', sp(wq, 'stackqueue', { wahl: 1 }).stapel === 1 && !Object.keys(sp(wq, 'git', { wahl: 2 })).length, sp(wq, 'git', { wahl: 2 }));
check('< als <= gelesen: Spur zur Grenze. Umgekehrt nicht', sp({ w: ['schleife'] }, 'for', { wenn: ['1', 0, 'for (int i = 0; i <= 5; i++)', 'grenze'] }).grenze === 1 && sp({ w: ['schleife'] }, 'for', { wenn: ['1', 0, 'for (int i = 0; i < 5; i++)', 'grenze'], arten: ['x'] }).grenze === undefined);
check('Meldung NullReferenceException führt zu null', sp({ w: ['verweis'] }, 'null', { codes: ['NullReferenceException'], arten: ['verweis'] }).leernull === 0.7); check('CS0103 nur, wenn es die Variable woanders gibt', sp({ w: ['scope'] }, 'scope', { codes: ['CS0103'], arten: ['scope'] }).gleichername === 0.7 && sp({ w: ['namen'] }, 'schreiben', { codes: ['CS0103'], arten: ['namen'] }).gleichername === undefined);
check('Noch nicht gelernt: keine Spur', !N.spuren(D, neu(3), { w: ['verweis'], denk: 'kopie' }, 'wertref', { falle: true }).length);

// ---------- Verdacht und Nachfrage ----------
{ const s = neu(); check('Ein Fehler mit schwacher Spur ist kein Verdacht', !N.melde(s, [['kopie', 1.3]], 'a', T).length && !N.faellig(s, D, T)); check('Dieselbe Aufgabe am selben Tag zählt nur einmal', !N.melde(s, [['kopie', 1.3]], 'a', T).length && s.dna.kopie.s.length === 1);
  check('Zwei verschiedene Aufgaben: Verdacht, Nachfrage ist dran', N.melde(s, [['kopie', 1]], 'b', T).join() === 'kopie' && N.faellig(s, D, T).art === 'frage'); const f = N.aufgaben(N.finde(D, 'kopie'), 0); check('Nachfrage: 3 Aufgaben, Denkfehler-Antwort steht fest', f.length === 3 && f.every((q) => q.falle !== q.x && q.denk === 'kopie'));
  const A = (x) => x.map((y) => ({ ok: y === 'r', falle: y === 'd', c: 'c', ein: 'e', x: 'x', e: 'e' })), t = (x) => { const z = structuredClone(s); const r = N.werteFrage(z, 'kopie', A(x), T); return [r.z, z.dna.kopie.z]; };
  check('2-mal Denkfehler-Antwort: bestätigt', t(['d', 'd', 'r']).join() === 'ja,ja'); check('1-mal Denkfehler, 1-mal anders falsch: bestätigt', t(['d', 'f', 'r'])[0] === 'ja'); check('1 Fehler bei 3 richtigen Gedanken: nicht bestätigt', t(['d', 'r', 'r']).join() === 'nein,'); check('Falsch, aber anders: unklar, keine Behauptung', t(['f', 'f', 'r']).join() === 'unklar,');
  // Pfad
  N.werteFrage(s, 'kopie', A(['d', 'd', 'r']), T); check('Belege gespeichert', s.dna.kopie.bel.length === 2); check('Schritt 1 sofort', N.faellig(s, D, T).art === 'verstehen'); N.weiter(s, 'kopie', T); check('Schritt 2 erst am nächsten Tag', !N.faellig(s, D, T) && N.faellig(s, D, S.plusTage(T, 1)).art === 'anwenden');
  N.weiter(s, 'kopie', '2026-12-30'); check('Kontrolle nach 3 Tagen', !N.faellig(s, D, '2027-01-01') && N.faellig(s, D, '2027-01-02').art === 'kontrolle'); check('Der Planer gibt ihm Gewicht', N.steine(s, D)[0].art === 'verweis');
  const z = structuredClone(s); check('Kontrolle mit Fehler: Pfad beginnt neu', !N.werteKontrolle(z, 'kopie', A(['r', 'd', 'r']), '2027-01-02') && z.dna.kopie.z === 'ja' && z.dna.kopie.p === 0); check('Alles richtig: überwunden', N.werteKontrolle(s, 'kopie', A(['r', 'r', 'r']), '2027-01-02') && s.dna.kopie.z === 'weg' && !N.faellig(s, D, '2027-02-01'));
  check('Genau die Denkfehler-Antwort reicht für eine Nachfrage', N.melde(neu(), [['kopie', 1.5]], 'x', T).length === 1); check('Kommt er zurück, fragt die App wieder', N.melde(s, [['kopie', 1.5]], 'y', '2027-02-02').join() === 'kopie'); const v = neu(); N.melde(v, [['kopie', 1.3]], 'a', '2026-11-01'); check('Alte Fehler verblassen', !N.melde(v, [['kopie', 1]], 'b', T).length); }
check('Flüchtig: nur bei sicherem Thema, beim 2. Versuch, schnell', N.fluechtig(true, 40, 2) && !N.fluechtig(false, 40, 2) && !N.fluechtig(true, 40, 3) && !N.fluechtig(true, 200, 2));

// ---------- Künstliche Lernende: 30 Runden Wiederholung ----------
// denkt = hat diesen Denkfehler und antwortet entsprechend. Wer keinen hat, macht zufällige Fehler.
function lerne(denkt, quote, saat, runden = 30) {
  const zuf = wuerfel(saat), s = neu(12), P0 = W.neuesProtokoll(); let tag = T, fragen = 0; const bestaetigt = new Set(); let wann = null;
  for (let i = 0; i < runden; i++, tag = S.plusTage(tag, 1)) {
    const { ids } = P.themen(s, kurs, tag), erg = {}, extra = (id) => D.filter((d) => d.lek === id && !['frage', 'ja'].includes(s.dna?.[d.id]?.z)).flatMap((d) => N.aufgaben(d, 1)).sort(() => zuf() - 0.5).slice(0, 2);
    for (const k of P.runde(s, kurs, W.profil(P0), { ids, n: 13, tag, zufall: zuf, extra })) { const falle = k.q.denk && denkt && k.q.denk === denkt && zuf() < 0.9, gut = !falle && zuf() < quote; if (k.q.erzeugt) (s.va ||= {})[k.q.id] = tag; else S.antwort(s, k.q.id, gut, tag); if (!gut) N.melde(s, N.spuren(D, s, k.q, k.id, { falle, wahl: k.q.a === 'wahl' ? 1 + Math.floor(zuf() * 2) : 0, arten: [k.q.w[0]] }), k.q.id, tag); if (!/^(code|detektiv)$/.test(k.art)) (erg[k.id] ||= [0, 0])[gut ? 0 : 1]++; }
    S.werten(s, erg, tag);
    for (let f; (f = N.faellig(s, D, tag))?.art === 'frage';) { fragen++; const a = N.aufgaben(N.finde(D, f.id), 0).map((q) => { const falle = q.denk === denkt ? zuf() < 0.9 : zuf() < (1 - quote) / 2; return { ok: !falle && zuf() < quote, falle, c: q.c, ein: '', x: q.x }; }); if (N.werteFrage(s, f.id, a, tag).z === 'ja') { bestaetigt.add(f.id); if (f.id === denkt) wann ??= i + 1; } }
    if (Object.values(s.dna || {}).some((e) => e.z === 'ja')) for (const e of Object.values(s.dna)) if (e.z === 'ja') e.t = '2099-01-01';   // hier geht es nur ums Finden
  } return { bestaetigt, fragen, wann };
}
{ const pruef = ['kopie', 'grenze', 'abnull', 'draussen', 'ganzteil', 'textzahl', 'einzelif', 'unveraendert', 'variablentyp', 'nachreturn', 'luecke', 'gleichername']; let gef = 0, falsch = 0, n = 0; const w = []; for (const d of pruef) for (let k = 1; k <= 5; k++) { const r = lerne(d, 0.88, k * 7919 + d.length * 31); n++; if (r.bestaetigt.has(d)) { gef++; w.push(r.wann); } falsch += [...r.bestaetigt].filter((x) => x !== d).length; } w.sort((a, b) => a - b);
  console.log(`   mit Denkfehler: ${gef} von ${n} gefunden, Mitte nach ${w[w.length >> 1]} Runden, dazu ${falsch} falsche`); check('Mindestens 80 % der Denkfehler werden in 30 Runden gefunden', gef >= n * 0.8, [gef, n]); check('… fast keine falschen dazu', falsch <= n * 0.1, falsch);
  let f2 = 0, fr = 0; const m = 40; for (let k = 1; k <= m; k++) { const r = lerne(null, 0.8, k * 104729); f2 += r.bestaetigt.size; fr += r.fragen; } console.log(`   ohne Denkfehler, 20 % Zufallsfehler: ${f2} falsche Befunde bei ${m} Lernenden, ${(fr / m).toFixed(1)} Nachfragen je 30 Runden`); check('Wer nur zufällig Fehler macht, bekommt fast nie einen Denkfehler angehängt', f2 <= m * 0.15, f2); }
console.log(`${ok} ok, ${fail} Fehler`); process.exit(fail ? 1 : 0);
