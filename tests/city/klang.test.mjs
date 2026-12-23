// Prüft Klang und Musik ohne Browser. Aufruf: node --test tests/city/klang.test.mjs
import test from 'node:test';
import A from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { KATALOG, baue, lautheit, rate, SR } from '../../js/city/klang.js';
import { TEILE, FORM, LAGEN, TEIL_SEK, noten, baueTeil, takte, melodie } from '../../js/city/musik.js';
import { Regie } from '../../js/city/regie.js';
import { Stadt } from '../../js/city/sim.js';
const REIHE = Object.keys(KATALOG);
const lies = (f) => readFileSync(new URL('../../js/city/' + f, import.meta.url), 'utf8');

test('F-AUDIO-001 bis 006: alle Geräusche sauber und nicht übersteuert', (t) => {
  let n = 0; for (const id of REIHE) for (let k = 0; k < KATALOG[id].n; k++) { const x = baue(id, k); n++; let p = 0; for (const v of x) { A.ok(Number.isFinite(v), id); p = Math.max(p, Math.abs(v)); } A.ok(p > 0.02 && p <= 1.05, `${id} Spitze ${p}`); if (!KATALOG[id].schleife) A.ok(Math.abs(x[x.length - 1]) < 0.02 && Math.abs(x[0]) < 0.06, id + ' knackt'); } t.diagnostic(`${REIHE.length} Klänge, ${n} Fassungen`);
});
test('Schleifen laufen nahtlos', () => { for (const id of REIHE.filter((q) => KATALOG[q].schleife)) { const x = baue(id); let g = 0; for (let i = 1; i < x.length; i++) g = Math.max(g, Math.abs(x[i] - x[i - 1])); A.ok(Math.abs(x[0] - x[x.length - 1]) <= g * 1.01, id); A.ok(lautheit(x) > 0.01, id); A.ok([SR, SR / 2].includes(rate(id))); } });
test('F-AUDIO-007: jeder Takt geht auf, keine schiefen langen Töne', () => { for (const q in TEILE) { const tk = takte(TEILE[q][0]); A.equal(tk.length, 8); if (TEILE[q][1]) for (const n of melodie(TEILE[q][1])) { const a = tk[Math.floor(n.t / 4)].filter((x) => x.t <= n.t % 4).pop(); if (n.d >= 1 && !a.toene.includes(n.m % 12)) A.ok(!a.toene.some((z) => (n.m - z + 120) % 12 === 1), `${q} Takt ${Math.floor(n.t / 4) + 1}`); } } });
test('Ein Lied für alles: gleiche Akkorde an gleicher Stelle, höchstens 5 Instrumente, alle Teile hörbar', () => {
  const inst = new Set(); for (const l in LAGEN) for (let nr = 0; nr < FORM.length; nr++) { const x = noten(l, nr); for (const n of x.N) if (n.i !== 'streicher') inst.add(n.i); A.equal(x.name, LAGEN[l].krise ? 'K' : FORM[nr]); } A.ok(inst.size <= 5, [...inst].join());
  for (const l in LAGEN) { const x = baueTeil(l, 1); A.ok(x.spitze > 0.2 && x.spitze < 1, l); A.ok(x.l.length / SR > TEIL_SEK + 2); }
});
test('Alle Töne der Geräusche liegen in der Tonart: das Stärkste an Klick, Kauf, Stahl, Sirene ist D, E, F#, A oder H', () => {
  for (const [id, nr] of [['klick', 0], ['klick', 1], ['stahl', 0], ['stahl', 1], ['stahl', 2], ['hammer', 0], ['ziegel', 1], ['hupe', 0], ['sireneS', 0]]) { const x = baue(id, nr), sr = rate(id), n = Math.min(x.length, Math.floor(sr * 0.1)); let best = 0, note = 0; for (let m = 55; m < 100; m++) { const w = 2 * Math.PI * 440 * 2 ** ((m - 69) / 12) / sr; let a = 0, b = 0; for (let i = 0; i < n; i++) { a += x[i] * Math.cos(w * i); b += x[i] * Math.sin(w * i); } if (a * a + b * b > best) { best = a * a + b * b; note = m; } } A.ok([2, 4, 6, 9, 11].includes(note % 12), `${id} ${nr}: ${note}`); }
});
test('Jeder Klangname in Spiel und Regie existiert', () => { const s = lies('spiel.js') + lies('regie.js'); for (const m of s.matchAll(/(?:sfx|los|ort|stadt|da)\('([a-zA-Z]+)'/g)) A.ok(KATALOG[m[1]], m[1]); for (const m of s.matchAll(/befehl\(\{[^}]*\}, '([a-z]+)'\)/g)) A.ok(KATALOG[m[1]], m[1]); for (const z of lies('regie.js').split('\n').filter((q) => /^const BAU /.test(q))) for (const m of z.slice(z.indexOf('{')).matchAll(/'([a-z]+)'/g)) A.ok(KATALOG[m[1]], m[1]); });
test('Regie: Musik folgt der Lage, ändert den Spielstand nicht', () => {
  const ruf = [], ton = { lage: null, ctx: null, an: true, hoerer() {}, takt() {}, musik(l) { this.lage = l; ruf.push(l); } }, Z = new Stadt({ seed: 3 }), R = new Regie(ton), K = { x: 0, z: 0, d: 80, yaw: 0 }, vor = JSON.stringify(Z.S), lauf = (n) => { for (let i = 0; i < n; i++) R.takt(Z, K, 1, null); };
  lauf(5); A.equal(ton.lage, 'Day'); A.equal(JSON.stringify(Z.S), vor); Z.S.wx.regen = 1; lauf(300); A.equal(ton.lage, 'Day', 'zu früh gewechselt'); lauf(300); A.equal(ton.lage, 'Rain'); const b = Object.values(Z.S.haeuser)[0]; b.besitz = 'du'; b.feuer = 0.5; lauf(10); A.equal(ton.lage, 'Crisis'); b.feuer = 0; lauf(150); A.equal(ton.lage, 'Rain');
});
test('F-AUDIO-010, Gate H: jede Klangdatei des Spiels steht in AUDIO_LICENSES.md', () => { const l = readFileSync(new URL('../../docs/city/AUDIO_LICENSES.md', import.meta.url), 'utf8'), d = readdirSync(new URL('../../js/city/', import.meta.url), { recursive: true }).filter((f) => /\.(mp3|ogg|wav|m4a|aac|flac|opus|webm)$/i.test(f)); for (const f of d) A.ok(l.includes(f), f); for (const id of REIHE) A.ok(l.includes('`' + id + '`'), id); });
