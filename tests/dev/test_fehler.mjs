// Test der Fehler-Auswertung: node tests/dev/test_fehler.mjs
import fs from 'fs';
const lade = (p) => import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync(new URL(p, import.meta.url), 'utf8')).toString('base64'));
const F = await lade('../../js/dev/fehler.js'), kurs = JSON.parse(fs.readFileSync(new URL('../../js/dev/kurs.json', import.meta.url), 'utf8'));
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log(c ? '  ok   ' : '  FEHLT', n, c ? '' : JSON.stringify(i)); };
const alle = kurs.kapitel.flatMap((k) => k.l), T = '2026-12-29', W = ['klasse'];
check('Jede Aufgabe hat eine bekannte Schwäche', alle.every((l) => l.q.every((q) => q.w?.length && q.w.every((a) => F.ARTEN[a]))));
check('Jede Schwäche hat ihre Erklär-Lektion', Object.values(F.ARTEN).every(([, l]) => alle.some((x) => x.id === l && x.m)));
check('Semikolon erkannt', F.ausCode(['; erwartet. (CS1002)'], 'int a = 1', W)[0] === 'zeichen');
check('Zwei Fehler, zwei Schwächen', F.ausCode(['; erwartet. (CS1002)', 'x (CS0029)'], '', W).join() === 'zeichen,typen');
check('Tippfehler im Namen', F.ausCode(['Der Name "punkt" ist im aktuellen Kontext nicht vorhanden. (CS0103)'], 'int punkte = 1; punkt++;', W)[0] === 'namen');
check('Name gibt es, aber woanders', F.ausCode(['Der Name "info" ist im aktuellen Kontext nicht vorhanden. (CS0103)'], 'if (a) { string info = ""; } info', W)[0] === 'scope');
check('Absturz Index', F.ausCode(['IndexOutOfRangeException: Index was outside'], '', W)[0] === 'index');
check('Unbekannt: Thema der Aufgabe', F.ausCode(['seltsam'], '', W)[0] === 'klasse');
check('Nur Leerzeichen falsch', F.vergleiche('3 x 1 = 3', '3x1=3', 'for', W)[0] === 'ausgabe');
check('Eine Runde zu viel', F.vergleiche('0 1 2', '0 1 2 3', 'for (;;)', W)[0] === 'schleife');
check('Runde zu wenig, ohne Leerzeichen', F.vergleiche('12345', '1234', 'for (;;)', W)[0] === 'schleife');
check('Teilen vergessen', F.vergleiche('3', '3,5', '7 / 2', W)[0] === 'rechnen');
check('Text statt Zahl', F.vergleiche('56', '11', '"5" + "6"', W)[0] === 'typen');
check('Sonst Thema der Aufgabe', F.vergleiche('Rex', 'Tom', 'x', W)[0] === 'klasse');
const st = { q: {}, w: undefined }; for (let i = 0; i < 4; i++) F.buche(st, ['schleife'], T); F.buche(st, ['typen'], T);
check('Größte Baustelle zuerst, kleine zählen nicht', F.stolpersteine(st, T).map((x) => x.art).join() === 'schleife', F.stolpersteine(st, T));
check('Verblasst mit der Zeit', Math.abs(F.punkte(st, 'schleife', '2027-01-08') - 2) < 0.01);
for (let i = 0; i < 3; i++) F.gut(st, null, T, 'schleife'); check('Richtige gezielte Aufgaben bauen ab', !F.stolpersteine(st, T).length, st.w);
let seed = 5; const z = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const da = new Set(alle.map((l) => l.id)); let falsch = [];
for (const [i, n] of F.NEU.entries()) for (let k = 0; k < 200; k++) { const q = F.erzeuge(null, da, z, i); if (q.x === undefined || q.x === 'NaN' || /undefined|NaN/.test(q.c + q.x + q.e) || !da.has(q.lek)) falsch.push(q); }
check(`${F.NEU.length} Erzeuger, 200× ohne Unsinn`, !falsch.length, falsch.slice(0, 2));
// In jedem Lernstand muss es zu jeder Schwäche, die dort vorkommen kann, auch etwas zu üben geben
const lücken = []; const bis = new Set();
for (const l of alle) { bis.add(l.id); for (const a of new Set([...bis].flatMap((id) => alle.find((x) => x.id === id).q.map((q) => q.w[0])))) if (!F.gezielt({ q: {} }, kurs, a, bis, new Set(), z)) lücken.push([l.id, a]); }
check('Immer eine passende Aufgabe da', !lücken.length, lücken.slice(0, 6));
const nie = []; for (let k = 0; k < 300; k++) { const g = F.gezielt({ q: {} }, kurs, 'schleife', new Set(['start', 'for']), new Set(), z); if (!['start', 'for'].includes(g.id)) nie.push(g.id); } check('Nichts, was noch nicht gelernt ist', !nie.length, nie);
console.log(`${ok} ok, ${fail} Fehler`); process.exit(fail ? 1 : 0);
