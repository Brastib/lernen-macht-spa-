// Prüft Klang und Musik ohne Browser. Aufruf: node --test tests/city/klang.test.mjs
import test from 'node:test';
import A from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { KATALOG, baue, lautheit, rate, SR } from '../../js/city/klang.js';
import { STUECKE, LAGEN, noten, baueTeil, takte, melodie } from '../../js/city/musik.js';
import { Regie } from '../../js/city/regie.js';
import { Stadt } from '../../js/city/sim.js';
const REIHE = Object.keys(KATALOG);
const lies = (f) => readFileSync(new URL('../../js/city/' + f, import.meta.url), 'utf8');

test('F-AUDIO-001 bis 006: über 200 Fassungen, sauber und nicht übersteuert', (t) => {
  let n = 0; for (const id of REIHE) for (let k = 0; k < KATALOG[id].n; k++) { const x = baue(id, k); n++; let p = 0; for (const v of x) { A.ok(Number.isFinite(v), id); p = Math.max(p, Math.abs(v)); } A.ok(p > 0.02 && p <= 1.05, `${id} Spitze ${p}`); if (!KATALOG[id].schleife) A.ok(Math.abs(x[x.length - 1]) < 0.02 && Math.abs(x[0]) < 0.06, id + ' knackt'); } A.ok(n >= 200); t.diagnostic(`${REIHE.length} Klänge, ${n} Fassungen`);
});
test('Schleifen laufen nahtlos', () => { for (const id of REIHE.filter((q) => KATALOG[q].schleife)) { const x = baue(id); let g = 0; for (let i = 1; i < x.length; i++) g = Math.max(g, Math.abs(x[i] - x[i - 1])); A.ok(Math.abs(x[0] - x[x.length - 1]) <= g * 1.01, id); A.ok(lautheit(x) > 0.01, id); A.ok([SR, SR / 2].includes(rate(id))); } });
test('F-AUDIO-007: jede Lage hat Musik, jeder Takt geht auf, keine schiefen langen Töne', () => {
  for (const l of ['Day', 'Evening', 'Night', 'Rain', 'Snow', 'Construction', 'Crisis']) A.ok(LAGEN[l].length); for (const id of Object.values(LAGEN).flat()) for (const q of ['A', 'B']) { const tk = takte(STUECKE[id][q][0]); A.equal(tk.length, 8); for (const n of melodie(STUECKE[id][q][1])) { const a = tk[Math.floor(n.t / 4)].filter((x) => x.t <= n.t % 4).pop(); if (n.d >= 1 && !a.toene.includes(n.m % 12)) A.ok(!a.toene.some((z) => (n.m - z + 120) % 12 === 1), `${id} ${q} Takt ${Math.floor(n.t / 4) + 1}`); } }
});
test('Musikteile: hörbar, nicht übersteuert, zweite Runde klingt anders', () => { for (const id in STUECKE) { const x = baueTeil(id, 1); A.ok(x.spitze > 0.2 && x.spitze < 1, id); A.ok(x.l.length / SR > x.sek + 2); } A.notDeepEqual(noten('lichter', 4, 0).N, noten('lichter', 4, 1).N); });
test('Jeder Klangname in Spiel und Regie existiert', () => { const s = lies('spiel.js') + lies('regie.js'); for (const m of s.matchAll(/(?:sfx|los|ort)\('([a-zA-Z]+)'/g)) A.ok(KATALOG[m[1]], m[1]); for (const m of s.matchAll(/befehl\(\{[^}]*\}, '([a-z]+)'\)/g)) A.ok(KATALOG[m[1]], m[1]); for (const z of lies('regie.js').split('\n').filter((q) => /^const (BAU|HAUS) /.test(q))) for (const m of z.slice(z.indexOf('{')).matchAll(/'([a-z]+)'/g)) A.ok(KATALOG[m[1]], m[1]); });
test('Regie: Musik folgt der Lage, ändert den Spielstand nicht', () => {
  const ruf = [], ton = { lage: null, ctx: null, an: true, hoerer() {}, takt() {}, musik(l) { this.lage = l; ruf.push(l); } }, Z = new Stadt({ seed: 3 }), R = new Regie(ton), K = { x: 0, z: 0, d: 80, yaw: 0 }, vor = JSON.stringify(Z.S), lauf = (n) => { for (let i = 0; i < n; i++) R.takt(Z, K, 1, null); };
  lauf(5); A.equal(ton.lage, 'Day'); A.equal(JSON.stringify(Z.S), vor); Z.S.wx.regen = 1; lauf(300); A.equal(ton.lage, 'Day', 'zu früh gewechselt'); lauf(300); A.equal(ton.lage, 'Rain'); const b = Object.values(Z.S.haeuser)[0]; b.besitz = 'du'; b.feuer = 0.5; lauf(10); A.equal(ton.lage, 'Crisis'); b.feuer = 0; lauf(150); A.equal(ton.lage, 'Rain');
});
test('F-AUDIO-010, Gate H: jede Klangdatei des Spiels steht in AUDIO_LICENSES.md', () => { const l = readFileSync(new URL('../../docs/city/AUDIO_LICENSES.md', import.meta.url), 'utf8'), d = readdirSync(new URL('../../js/city/', import.meta.url), { recursive: true }).filter((f) => /\.(mp3|ogg|wav|m4a|aac|flac|opus|webm)$/i.test(f)); for (const f of d) A.ok(l.includes(f), f); for (const id of REIHE) A.ok(l.includes('`' + id + '`'), id); for (const s of Object.values(STUECKE)) A.ok(l.includes(s.n), s.n); });
