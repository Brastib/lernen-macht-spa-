// Würfelt Aufgaben aus js/dev/fabrik.js für tools/dev/fabrik.py: node tools/dev/fabrikprobe.mjs [Anzahl]
import fs from 'fs'; import * as F from '../../js/dev/fabrik.js'; import * as S from '../../js/dev/stand.js';
const kurs = JSON.parse(fs.readFileSync(new URL('../../js/dev/kurs.json', import.meta.url))), st = S.neuerStand(), n = +(process.argv[2] || 600), out = []; kurs.kapitel.forEach((_, i) => S.ueberspringen(st, kurs, i, '2026-12-01'));
let z = Date.now() % 2147483646 + 1; const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < n; i++) { const q = F.neu(st, kurs, { art: ['kombi', 'blind', 'rueck'][i % 3], zufall }); if (!q) throw new Error('keine Aufgabe'); F.gestellt(st, q); out.push({ id: q.id, l: q.l, t: q.t }); }
console.log(JSON.stringify(out));
