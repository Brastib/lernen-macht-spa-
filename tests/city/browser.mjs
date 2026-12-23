// Prüfung in der echten App mit echten Fingertipps. Voraussetzung: Playwright, Server im Hauptordner (python3 -m http.server 8123).
// Aufruf: node tests/city/browser.mjs [Ordner für Bilder]
import { createRequire } from 'node:module';
import A from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/')('playwright'), bilder = process.argv[2] || '';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const fehler = [], ok = (t) => console.log('ok  ' + t);
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), p = await ctx.newPage();
p.on('pageerror', (e) => fehler.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
const foto = async (n) => { if (bilder) await p.screenshot({ path: `${bilder}/${n}.png` }); };
const warte = (f, a, ms = 60000) => p.waitForFunction(f, a, { timeout: ms, polling: 100 });
await p.addInitScript(() => { if (!localStorage.getItem('gGeraet')) { localStorage.setItem('gGeraet', '"handy"'); localStorage.setItem('gProfiles', JSON.stringify([{ id: 'test', name: 'Test', color: '#4f7cff', av: '', created: 1 }])); } });
await p.goto('http://localhost:8123/index.html?citytest');
await p.waitForTimeout(1500);
const start = () => p.evaluate(async () => { (await import('./js/games.js')).starte('city'); });
await start();
await warte(() => window.__city, null, 20000); ok('Spiel öffnet sich in der App');
await p.evaluate(() => { __city.sicht.regle = () => {}; __city.sicht.gut = false; __city.sicht.skala = 0.3; __city.Z.ruhig = true; });   // Rechner ohne Grafikkarte: kleine Auflösung, damit die Tipps ankommen
await warte(() => __city.welt.bereit); ok('Stadt vollständig geladen');
await foto('app-stadt');
// 1. Bauen: Menü, Karte, Grundstück
await p.tap('.vc-dock [data-k=bauen]'); await p.tap('.vc-karte'); await p.waitForSelector('.vc-hinweis:not([hidden])');
const ziel = await p.evaluate(() => { for (const q of ['0:0:00', '0:0:10', '0:0:01', '0:0:11', '0:-1:00', '0:-1:11', '-1:0:11', '-1:0:10']) if (!__city.Z.S.haeuser[q]) return q; });
await p.evaluate((k) => { const [i, j, q] = k.split(':'); __city.K.x = i * 44 + q[0] * 16 + 8; __city.K.z = j * 44 + q[1] * 16 + 8; }, ziel); await p.waitForTimeout(400);
let xy = await p.evaluate((k) => __city.slot(k), ziel); await p.touchscreen.tap(xy[0], xy[1]); await warte((k) => __city.Z.S.haeuser[k] && __city.Z.S.haeuser[k].art === 'haus', ziel, 8000); ok('Haus mit Fingertipp gebaut');
await p.tap('.vc-hinweis .vc-btn'); await p.tap('.vc-tempo button:nth-child(5)');
await p.waitForTimeout(1500); await p.evaluate((k) => { for (let i = 0; i < 9000 && __city.Z.S.haeuser[k].ph < 8; i++) __city.Z.tick(0.05); }, ziel); await warte((k) => __city.Z.S.haeuser[k].ph === 8, ziel, 5000); ok('Haus fertig (vorgespult)'); await foto('app-gebaut');
// 2. Haus antippen, hineinschauen
await p.tap('.vc-tempo button:nth-child(2)'); xy = await p.evaluate((k) => __city.slot(k, 12), ziel); await p.touchscreen.tap(xy[0], xy[1]); await p.waitForSelector('.vc-tafel.haus'); A.match(await p.textContent('.vc-tafel h3'), /Einfamilienhaus/); ok('Haus angetippt');
await p.getByRole('button', { name: 'Hineinschauen' }).tap(); await p.waitForSelector('.vc-stock'); await p.waitForTimeout(1500); await foto('app-innen'); await p.tap('.vc-stock button:last-child'); A.match(await p.textContent('.vc-stock b'), /1\. Stock/); A.ok(await p.evaluate(() => __city.sicht.cut.f === 1)); ok('Innenansicht und Stockwerk gewechselt');
// 3. Person antippen
await p.evaluate(() => { const c = __city, N = c.Z.S.npc; c.setTempo(0); document.querySelector('.vc-x').click(); let i = -1; for (let q = 0; q < 6000 && i < 0; q++) { c.Z.tick(0.05); for (let k = 0; k < N.n; k++) if (N.an[k] && N.wo[k] === 0 && N.pf[k]) i = k; } window.__i = i; c.K.x = N.x[i]; c.K.z = N.z[i]; c.K.d = 22; c.K.pitch = 1.1; });
await p.waitForTimeout(900); xy = await p.evaluate(() => { const e = (__city.sicht.leuteBild || []).find((q) => q[0] === __i), r = document.querySelector('.vc canvas').getBoundingClientRect(), s = __city.sicht.punkt(e[1], e[2], e[3]); return [s[0] + r.left, s[1] + r.top]; }); await p.touchscreen.tap(xy[0], xy[1]); await p.waitForSelector('.vc-tafel.person'); ok('Person angetippt: ' + await p.textContent('.vc-tafel h3')); await foto('app-person');
// 4. Gesten: schieben, zoomen, kippen und die Grenzen der Kamera
const cdp = await ctx.newCDPSession(p), finger = async (von, nach, n = 8) => { const pt = (f) => von.map((v, i) => ({ x: v[0] + (nach[i][0] - v[0]) * f, y: v[1] + (nach[i][1] - v[1]) * f, id: i })); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(0) }); for (let i = 1; i <= n; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(i / n) }); await p.waitForTimeout(30); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(150); };
await p.tap('.vc-x'); const k = () => p.evaluate(() => ({ ...__city.K })); let v = await k(); await finger([[200, 400]], [[120, 330]]); let n = await k(); A.ok(Math.hypot(n.x - v.x, n.z - v.z) > 1); ok('Ein Finger verschiebt');
v = n; await finger([[150, 400], [250, 400]], [[180, 400], [220, 400]]); n = await k(); A.ok(n.d > v.d * 1.2); ok('Zwei Finger zoomen');
for (let i = 0; i < 4; i++) await finger([[150, 600], [250, 600]], [[150, 150], [250, 150]]); n = await k(); A.ok(n.pitch >= 0.2); for (let i = 0; i < 5; i++) await finger([[190, 400], [210, 400]], [[60, 400], [340, 400]]); n = await k(); A.ok(n.d >= 12 && Math.sin(n.pitch) * n.d >= 6.9, JSON.stringify(n)); ok('Kamera bleibt über der Stadt (ERR-INT-03)');
// 4b. Gebiet malen, Karten, Stadt-Tafel
const flur = await p.evaluate(() => { const c = __city, Z = c.Z; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of ['00', '10', '01', '11']) { const s = `${i}:${j}:${q}`; if (!Z.S.haeuser[s] && !Z.S.plan.zonen[s]) { Object.assign(c.K, { x: i * 44 + q[0] * 16 + 8, z: j * 44 + q[1] * 16 + 8, d: 140, pitch: 1.2 }); return s; } } });
await p.tap('.vc-dock [data-k=gebiete]'); await p.locator('.vc-pinsel button').nth(1).tap(); await p.waitForTimeout(700); xy = await p.evaluate((s) => __city.slot(s), flur); v = await k(); await finger([xy], [[xy[0] + 14, xy[1] + 4]]); await warte((s) => __city.Z.S.plan.zonen[s] === 'G', flur, 5000); n = await k(); A.ok(Math.hypot(n.x - v.x, n.z - v.z) < 1, 'Karte darf beim Malen nicht rutschen'); ok('Gebiet mit dem Finger gemalt');
await p.tap('.vc-dock [data-k=karten]'); await p.waitForSelector('.vc-kartenw .an'); await foto('app-karten'); await p.tap('.vc-dock [data-k=stadt]'); await p.waitForSelector('.vc-steuer'); await p.locator('.vc-steuer button').nth(1).tap(); await warte(() => __city.Z.S.plan.steuer.W === 10, null, 5000); await p.tap('.vc-x'); ok('Farbige Karten und Steuern');
// 5. Schließen, neu öffnen: Stand noch da
const vor = await p.evaluate(() => ({ geld: __city.Z.S.geld, n: Object.keys(__city.Z.S.haeuser).length })); await p.evaluate(() => { window.__alt = __city; });
await foto('app-ende'); await p.evaluate(() => { document.querySelector('.gamefx .gclose').click(); }); await p.waitForFunction(() => !document.querySelector('.vc'), null, { timeout: 8000 }); ok('Spiel schließt sauber');
await p.waitForTimeout(400); await start(); await warte(() => window.__city && window.__city !== window.__alt, null, 20000); const nach = await p.evaluate(() => ({ geld: __city.Z.S.geld, n: Object.keys(__city.Z.S.haeuser).length })); A.equal(nach.n, vor.n); A.ok(Math.abs(nach.geld - vor.geld) < 5000000); ok('Stand nach dem Öffnen wieder da');
A.deepEqual(fehler, []); ok('Keine Fehlermeldung im Browser');
if (process.env.CITY_BERICHT) appendFileSync(process.env.CITY_BERICHT, JSON.stringify({ id: 'BROWSER', text: 'In der App mit echten Fingertipps: bauen, hineinschauen, Person, Gesten, speichern', status: 'BESTANDEN', wert: 'Chromium, 390 × 844, Software-Grafik', grund: '' }) + '\n');
await b.close();
