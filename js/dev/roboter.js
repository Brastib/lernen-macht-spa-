// Roboter-Mine: Der Roboter führt echten C#-Code aus. Level: roboterlevel.js · Roboter in C#: cs/roboter.cs
//   Ablauf: (Plan ordnen) → Code schreiben oder umbauen → ansehen → läuft in allen Stollen?
//   Lernstand in st.m: { erz, tech: [ids], lv: {id: Sterne}, code: {id: Text}, best }
import { h, icon, sheet, toast } from '../ui.js';
import { runCsharp, stopCsharp, tippZu, csharpBereit } from '../csharp.js';
import { editor, zeilen, text, inline } from './aufgaben.js';
import { BILDER, leinwand, zeigeBild } from './pixel.js';
import { TECHNIK, TRAINING, training, freieMine } from './roboterlevel.js';
import { ton } from './studiolauf.js';
import * as X from './fehler.js';

let cs = null;
const robotCs = async () => { if (!cs) { const r = await fetch(new URL('./cs/roboter.cs', import.meta.url)); if (!r.ok) throw new Error('Der Roboter konnte nicht geladen werden.'); cs = await r.text(); } return cs; };
export const minenstand = (st) => (st.m ||= { erz: 0, tech: ['befehle'], lv: {}, code: {}, best: 0 });
const karteVon = (k) => (Array.isArray(k) ? { k: k[0], soll: k[1] } : { k, soll: null });
export const ERZWERT = { Erz: 1, Gold: 3, Diamant: 8 };

// ---------- Programm in einem Stollen laufen lassen ----------
// Ergebnis: { schritte: [{ art, zeile, x, y, r, akku, mehr } | { aus: Text }], fehler: [{ id, text, zeile }], geschafft, warum }
export async function lasse(code, karte, akku = 120, zeit = 6000) {
  const rob = await robotCs(), schritte = []; let erg = null, uhr = null, haengt = false;
  const alles = code + '\n' + rob + `\npublic static class Mine { public const string Karte = ${JSON.stringify(karte)}; public const int Akku = ${akku}; }`;
  const los = () => { clearTimeout(uhr); uhr = setTimeout(() => { haengt = true; stopCsharp(); }, zeit); }; if (csharpBereit()) los();
  await runCsharp(alles, { laden: (n) => { if (n === null) los(); }, leeren() {}, stelle() {}, aus: (t, k) => { if (/^cs/.test(k)) schritte.push({ aus: t }); }, fertig: (r) => { erg = r; },
    roh: (t) => { const [art, zeile, x, y, r, a, ...m] = t.split(' '); schritte.push({ art, zeile: +zeile, x: +x, y: +y, r: +r, akku: +a, mehr: m.join(' ') }); } }, []);
  clearTimeout(uhr); const n = code.split('\n').length;
  const fehler = (erg?.meldungen || []).filter((m) => m.fehler).map((m) => ({ id: m.id, text: m.text, zeile: m.zeile <= n && m.zeile ? m.zeile : m.id === 'RoboterStopp' ? schritte.filter((s) => s.art).at(-1)?.zeile || 0 : 0 }));
  return { schritte, fehler, art: haengt ? 'schleife' : erg?.art || 'stopp' };
}
// Hat er das Ziel erreicht? Gibt null (geschafft) oder den Grund zurück.
export function pruefe(lv, k, lauf) {
  const { k: karte, soll } = karteVon(k), f = karte.split('/').map((z) => [...z]), s = lauf.schritte.filter((x) => x.art); let sx = 0, sy = 0;
  f.forEach((z, y) => z.forEach((c, x) => { if ('>v<^'.includes(c)) { sx = x; sy = y; f[y][x] = '.'; } }));
  if (lauf.art === 'schleife') return ['Das Programm hört nicht auf. Ändert sich in deiner Schleife etwas?', 'schleife'];
  if (lauf.fehler.length) return [lauf.fehler[0].text, null];
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], ende = s.length ? s[s.length - 1] : { x: sx, y: sy }, sagt = s.filter((x) => x.art === 'sag').map((x) => x.mehr), ab = s.filter((x) => x.art === 'ab'), wert = f.flat().filter((c) => 'egd'.includes(c)).length, z = lv.ziel;
  for (const a of ab) f[a.y + DY[a.r]][a.x + DX[a.r]] = '.';
  if (z.alles) { const rest = f.flat().filter((c) => 'egd'.includes(c)).length; if (rest) return [rest === 1 ? 'Ein Fund liegt noch da.' : `${rest} von ${wert} Funden liegen noch da.`]; }
  if (z.erz) { const n = ab.filter((a) => a.mehr === 'Erz').length; if (n !== z.erz) return [`Er hat ${n} Stück Erz geholt, bestellt sind ${z.erz}.`]; }
  if (z.ort === 'Z' && f[ende.y][ende.x] !== 'Z') return ['Er steht am Ende nicht bei der Fahne.']; if (z.ort === 'start' && (ende.x !== sx || ende.y !== sy)) return ['Er steht am Ende nicht auf dem Startfeld.'];
  if (z.geld) { if (!s.some((x) => x.art === 'geld')) return ['Er hat noch nichts verkauft.']; if (f.flat().some((c) => 'egd'.includes(c))) return ['Es liegen noch Funde im Stollen.']; }
  if (z.sagt && sagt.join('\n') !== soll.join('\n')) return [soll.length ? `Er soll sagen: ${soll.join(', ')}. Gesagt hat er: ${sagt.join(', ') || 'nichts'}.` : `Er soll hier nichts sagen. Gesagt hat er: ${sagt.join(', ')}.`];
  return null;
}
const ohneKom = (c) => c.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
const regel = (lv, code) => (lv.r || []).find(([rx]) => !new RegExp(rx).test(ohneKom(code)));
const laenge = (c) => ohneKom(c).split('\n').filter((z) => z.trim() && !/^[\s{}]*$/.test(z)).length;

// ---------- Bühne: zeichnet den Stollen und spielt die Schritte ab ----------
function buehne() {
  const c = h('canvas.rbbuehne', { 'aria-label': 'Der Stollen' }), x = c.getContext('2d'); let f = [], W = 0, H = 0, k = 32, ro = null, robo = { x: 0, y: 0, r: 0 }, sicht = null, sprich = null, wackel = 0, tasche = [], funken = [], raf = 0, an = false;
  const ZEIG = { '#': 'wand', s: 'fels', e: 'erz', g: 'gold', d: 'diamant', L: 'lava' };
  const bild = (n, X, Y, nr = 0) => x.drawImage(leinwand(BILDER[n].f[nr % BILDER[n].f.length], 16), Math.round(X), Math.round(Y), Math.ceil(k), Math.ceil(k));
  function mal() {
    if (!f.length) return; const B = f[0].length, Hh = f.length, t = performance.now(); x.imageSmoothingEnabled = false; x.fillStyle = '#12131c'; x.fillRect(0, 0, W, H); const ox = (W - B * k) / 2, oy = (H - Hh * k) / 2;
    x.globalAlpha = 0.28; for (let j = -Math.ceil(oy / k); j < Hh + oy / k; j++) for (let i = -Math.ceil(ox / k); i < B + ox / k; i++) if (j < 0 || i < 0 || j >= Hh || i >= B) bild('fels', ox + i * k, oy + j * k); x.globalAlpha = 1;   // Berg drumherum
    f.forEach((z, j) => z.forEach((c2, i) => { const X = ox + i * k, Y = oy + j * k; bild('boden', X, Y); if (ZEIG[c2]) bild(ZEIG[c2], X, Y, c2 === 'L' ? Math.floor(t / 400) : 0); if (c2 === 'Z') bild('ziel', X, Y); if (c2 === 'V') bild('lager', X, Y); }));
    const p = sicht || robo, X = ox + p.x * k + (wackel ? Math.sin(wackel * 2) * k * 0.06 : 0), Y = oy + p.y * k;
    // Lichtkegel zeigt, wohin er schaut
    x.save(); x.translate(X + k / 2, Y + k / 2); x.rotate((p.r * Math.PI) / 2); const g = x.createLinearGradient(0, 0, k * 1.7, 0); g.addColorStop(0, 'rgba(255,225,120,.55)'); g.addColorStop(1, 'rgba(255,225,120,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(k * 0.2, 0); x.lineTo(k * 1.7, -k * 0.6); x.lineTo(k * 1.7, k * 0.6); x.fill(); x.fillStyle = '#ffce4a'; x.beginPath(); x.moveTo(k * 0.72, 0); x.lineTo(k * 0.54, -k * 0.13); x.lineTo(k * 0.54, k * 0.13); x.fill(); x.restore();
    bild('robo', X, Y, an ? Math.floor(t / 180) : 0);
    for (const q of funken) { q.x += q.vx; q.y += q.vy; q.vy += 0.02; q.l -= 0.04; x.globalAlpha = Math.max(0, q.l); x.fillStyle = q.f; x.fillRect(ox + q.x * k, oy + q.y * k, k * 0.09, k * 0.09); } x.globalAlpha = 1; funken = funken.filter((q) => q.l > 0);
    if (sprich) { const s = Math.max(13, k * 0.38); x.font = `700 ${s}px "Atkinson Hyperlegible Next", system-ui, sans-serif`; const t2 = sprich.length > 24 ? sprich.slice(0, 23) + '…' : sprich, b = x.measureText(t2).width + s * 1.2, bx = Math.max(4, Math.min(W - b - 4, X + k / 2 - b / 2)), by = Y - s * 2.1 < 2 ? Y + k + s * 0.5 : Y - s * 2.1; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(bx, by, b, s * 1.7, s * 0.5); x.fill(); x.fillStyle = '#161c33'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(t2, bx + s * 0.6, by + s * 0.88); }
  }
  const schleife = () => { mal(); if (c.isConnected && (an || funken.length || f.some((z) => z.includes('L')))) raf = requestAnimationFrame(schleife); else raf = 0; };
  const wach = () => { if (!raf) raf = requestAnimationFrame(schleife); };
  const messen = () => { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width || !f.length) return; W = c.width = Math.round(r.width * d); H = c.height = Math.round(r.height * d); k = Math.min(88 * d, Math.floor(Math.min(W / f[0].length, H / f.length))); mal(); };
  ro = new ResizeObserver(messen); ro.observe(c);
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], FARB = { Erz: '#f7902d', Gold: '#ffce4a', Diamant: '#7ceadb', Stein: '#7d87a8' };
  const api = {
    el: c, wach,
    setze(karte) { f = karte.split('/').map((z) => [...z]); f.forEach((z, j) => z.forEach((a, i) => { const r = '>v<^'.indexOf(a); if (r >= 0) { robo = { x: i, y: j, r }; f[j][i] = '.'; } })); sicht = null; sprich = null; tasche = []; funken = []; an = false; messen(); wach(); },
    laeuft(b) { an = b; wach(); }, tasche: () => tasche, mal,
    // Einen Schritt anwenden; dauer in ms (0 = sofort)
    async schritt(s, dauer) {
      const von = { ...robo }, zu = { x: s.x, y: s.y, r: s.r }; sprich = s.art === 'sag' ? s.mehr : null;
      if (s.art === 'ab') { f[s.y + DY[s.r]][s.x + DX[s.r]] = '.'; if (s.mehr !== 'Stein') tasche.push(s.mehr); if (dauer) { ton(s.mehr === 'Stein' ? 'klick' : 'muenze'); for (let i = 0; i < 12; i++) funken.push({ x: s.x + DX[s.r] + 0.5, y: s.y + DY[s.r] + 0.5, vx: (Math.random() - 0.5) * 0.09, vy: -Math.random() * 0.09, l: 1, f: FARB[s.mehr] }); } }
      if (s.art === 'geld') { tasche = []; if (dauer) ton('sieg'); } if ((s.art === 'bumm' || s.art === 'lava') && dauer) ton('treffer');
      if (dauer) { const t0 = performance.now(); let dr = zu.r - von.r; if (dr === 3) dr = -1; if (dr === -3) dr = 1; const d = s.art === 'sag' ? Math.max(dauer, 650) : dauer; await new Promise((los) => { const g = () => { if (!c.isConnected) { los(); return; } const q = Math.min(1, (performance.now() - t0) / d); sicht = { x: von.x + (zu.x - von.x) * q, y: von.y + (zu.y - von.y) * q, r: von.r + dr * q }; wackel = s.art === 'bumm' ? q * 12 : 0; if (q < 1) setTimeout(g, 14); else los(); }; g(); }); }
      robo = zu; sicht = null; wackel = 0; if (!dauer) mal();
    }, aus() { ro.disconnect(); cancelAnimationFrame(raf); },
  };
  return api;
}

// ---------- Übersicht: die Mine ----------
// k: { st, heute(), sichern(), zu(), frage(art) } kommt aus schule.js
export function oeffneMine(k, direkt = null) {
  const m = minenstand(k.st); let taste;
  const inhalt = h('div.stliste'), erz = h('span.rberz'), el = h('section.studio.rbm', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Roboter-Mine' }, h('header.stkopf', null, h('button.btn.quiet', { on: { click: raus } }, icon('left'), h('span', { text: 'Dev-Schule' })), h('b.sttitel', { text: 'Roboter-Mine' }), erz), inhalt);
  function raus() { stopCsharp(); el.remove(); document.body.classList.remove('dvoffen'); removeEventListener('keydown', taste); k.zu(); }
  taste = (e) => { if (e.key === 'Escape' && !document.querySelector('.dlgscrim, .rblv')) raus(); }; addEventListener('keydown', taste);
  const start = (lv, liste) => spiele(k, lv, zeig, liste);
  function zeig() {
    erz.replaceChildren(zeigeBild({ g: 16, f: [BILDER.erz.f[0]] }, 26), h('b', { text: String(m.erz) })); erz.setAttribute('aria-label', `${m.erz} Erz`);
    const s = X.stolpersteine(k.st, k.heute(), 1).find((q) => TRAINING[q.art]), offen = TECHNIK.filter((t) => m.tech.includes(t.id)).flatMap((t) => t.level).find((l) => !m.lv[l.id]), nx = TECHNIK.find((t) => !m.tech.includes(t.id));
    inhalt.replaceChildren(h('div.stinnen', null,
      offen ? h('button.dvweiter', { on: { click: () => start(offen) } }, h('span', null, h('small', { text: 'Nächster Stollen' }), h('b', { text: offen.t })), icon('right')) : nx && m.erz >= nx.kosten ? h('button.dvweiter', { on: { click: () => kaufe(nx) } }, h('span', null, h('small', { text: `Neue Technik für ${nx.kosten} Erz` }), h('b', { text: nx.t })), icon('right')) : null,
      h('div.rbreihe', null, h('button.dvsand', { on: { click: () => stollen(s?.art) } }, icon('target'), h('span', null, h('b', { text: 'Trainings-Stollen' }), h('small', { text: s ? `Übt genau das, was zuletzt schiefging: ${s.name}` : 'Jedes Mal neu, gemischt aus deinen Techniken' })), icon('right')),
        h('button.dvsand', { disabled: !m.tech.includes('augen'), on: { click: () => frei() } }, icon('pick'), h('span', null, h('b', { text: 'Freie Mine' }), h('small', { text: m.tech.includes('augen') ? (m.best ? `Rekord: ${m.best} Münzen` : 'Verkauf so viel wie möglich, bevor der Akku leer ist') : 'Öffnet mit der Technik „Augen“' })), icon('right'))),
      ...TECHNIK.map((t) => {
        const da = m.tech.includes(t.id), dran = nx === t;
        return h('section.rbtech' + (da ? '' : '.zu'), null, h('div.rbtkopf', null, h('div', null, h('h2', { text: t.t }), h('p', null, ...inline(t.info))), da ? h('button.btn.small', { on: { click: () => karte(t) } }, h('span', { text: 'Erklärung' })) : h('button.btn.small' + (dran && m.erz >= t.kosten ? '.primary' : ''), { disabled: !dran || m.erz < t.kosten, on: { click: () => kaufe(t) } }, h('span', { text: `Freischalten: ${t.kosten} Erz` }))),
          da ? h('div.rblevel', null, ...t.level.map((l) => h('button' + (m.lv[l.id] ? '.fertig' : ''), { on: { click: () => start(l) } }, h('b', { text: l.t }), h('span.rbsterne', { 'aria-label': `${m.lv[l.id] || 0} von 3 Sternen` }, ...[1, 2, 3].map((i) => h('i' + ((m.lv[l.id] || 0) >= i ? '.an' : ''))))))) : null);
      }))); [...inhalt.firstChild.childNodes].forEach((n) => { if (n.nodeType === 3) n.remove(); });
  }
  const erklaer = (t) => [...text(t.info), zeilen(t.code), h('div.dvbild', null, h('b', { text: 'Stell dir vor' }), ...text(t.bild)), h('div.dvfalle', null, h('b', { text: 'Typischer Fehler' }), ...text(t.falle))];
  const karte = (t, neu = false) => sheet(t.t, (b, close) => b.append(...erklaer(t), h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close('los') } }, h('span', { text: neu ? 'Ersten Stollen öffnen' : 'Alles klar' })))), { wide: true });
  async function kaufe(t) { m.erz -= t.kosten; m.tech.push(t.id); ton('sieg'); await k.sichern(); zeig(); if ((await karte(t, true)) === 'los') start(t.level[0]); }
  function stollen(art) { const T = { zeichen: 'befehle', namen: 'befehle', schleife: 'zaehlen', bedingung: 'augen', variable: 'merken', scope: 'merken', rechnen: 'merken', methode: 'eigene', index: 'listen', text: 'listen' }, da = Object.keys(TRAINING).filter((a) => m.tech.includes(T[a])); const a = art && (da.includes(art) || k.st.lek[X.ARTEN[art][1]]) ? art : da[Math.floor(Math.random() * da.length)]; start(training(a), () => stollen(X.stolpersteine(k.st, k.heute(), 1).find((q) => TRAINING[q.art])?.art)); }
  function frei() { start({ id: 'frei', t: 'Freie Mine', frei: true, w: 'denken', text: 'Verkauf im Lager so viel wie möglich, bevor der Akku leer ist. Erz bringt 1 Münze, Gold 3, ein Diamant 8. Lava ist das Ende.', k: [freieMine()], akku: 250, ziel: {}, start: m.code.frei || '// Dein bester Plan?\nwhile (robo.Akku > 0)\n{\n    if (robo.Schau() == "Erz") robo.Abbauen();\n    robo.Rechts();\n}\n', l: null, tipp: 'Fang klein an: eine Reihe abräumen, umdrehen, zurück zum Lager, verkaufen. Dann die nächste Reihe.' }); }
  document.body.append(el); document.body.classList.add('dvoffen'); zeig(); if (direkt) stollen(direkt);
}

// ---------- Ein Stollen ----------
function spiele(k, lv, danach, weiter = null) {
  const m = minenstand(k.st), b = buehne(), t0 = Date.now(); let nr = 0, laeuft = false, stopp = false, hilfe = false, fehl = 0, tempo = 260, fertig = false, taste;
  const karten = lv.k.map(karteVon), entwurf = !lv.training && m.code[lv.id], ed = editor(entwurf || lv.start || '', { ohneStart: true }), marke = h('div.rbmarke', { hidden: true }); ed.ta.removeAttribute('rows');
  const huelle = h('div.rbcode', null, ed.el); ed.ta.after(marke); const meld = h('div.rbmeld', { role: 'status' }), unten = h('div'), akku = h('span.rbakku'), beutel = h('div.rbtasche', { 'aria-label': 'Tasche' }), konsole = h('pre.dvout.rbkons', { hidden: true });
  const los = h('button.btn.primary.rblos', { on: { click: () => (laeuft ? halt() : renne()) } }, icon('play'), h('span', { text: 'Starten' }));
  const tabs = h('div.stseg', { role: 'group', 'aria-label': 'Stollen', hidden: karten.length < 2 }, ...karten.map((_, i) => h('button', { on: { click: () => { if (!laeuft) { nr = i; stelle(); } } } }, h('span', { text: String(i + 1) }))));
  const flott = h('button.btn.small', { on: { click: () => { tempo = tempo === 260 ? 90 : tempo === 90 ? 560 : 260; flott.lastChild.textContent = { 260: 'Normal', 90: 'Schnell', 560: 'Langsam' }[tempo]; } } }, icon('run'), h('span', { text: 'Normal' }));
  const tippK = h('button.btn.small.quiet', { on: { click: () => { hilfe = true; unten.replaceChildren(h('div.dvhinweis', null, h('b', { text: 'Tipp' }), ...text(lv.tipp))); } } }, icon('bolt'), h('span', { text: 'Tipp' }));
  const loes = h('button.btn.small.quiet', { hidden: true, on: { click: () => { hilfe = true; unten.replaceChildren(h('div.dvhinweis', null, h('b', { text: 'So geht es zum Beispiel' }), zeilen(lv.l), h('p', { text: 'Lies es Zeile für Zeile. Schreib es dann selbst, ohne zu kopieren.' }))); } } }, icon('eye'), h('span', { text: 'Lösung ansehen' }));
  const BEFEHLE = [['Vor', 'robo.Vor();'], ['Links', 'robo.Links();'], ['Rechts', 'robo.Rechts();'], ['Abbauen', 'robo.Abbauen();'], ...(m.tech.includes('augen') || lv.training ? [['Schau', 'robo.Schau()'], ['IstFrei', 'robo.IstFrei()']] : []), ...(m.tech.includes('solange') ? [['AmZiel', 'robo.AmZiel()']] : []), ...(m.tech.includes('merken') || lv.ziel.sagt ? [['Sage', 'robo.Sage()']] : []), ...(m.tech.includes('listen') ? [['Tasche', 'robo.Tasche']] : []), ...(lv.ziel.geld || lv.frei ? [['AmLager', 'robo.AmLager()'], ['Verkaufen', 'robo.Verkaufen();']] : [])];
  const leiste = h('div.rbbefehle', { role: 'group', 'aria-label': 'Befehle einsetzen' }, ...BEFEHLE.map(([n, c]) => h('button', { on: { click: () => { const ta = ed.ta, s = ta.selectionStart, z = ta.value.slice(ta.value.lastIndexOf('\n', s - 1) + 1, s), voll = c.endsWith(';'), neu = voll && z.trim() ? '\n' + z.match(/^\s*/)[0] + c : c; ta.focus({ preventScroll: true }); ta.setRangeText(neu, s, ta.selectionEnd, 'end'); if (c === 'robo.Sage()') ta.setSelectionRange(ta.selectionEnd - 1, ta.selectionEnd - 1); } } }, n)));
  const el = h('section.studio.rblv', { role: 'dialog', 'aria-modal': 'true', 'aria-label': lv.t }, h('header.stkopf', null, h('button.btn.quiet', { on: { click: () => zu() } }, icon('left'), h('span', { text: 'Mine' })), h('b.sttitel', { text: lv.t }), lv.umbau || lv.training ? h('em.rbart', { text: lv.training ? `Übt: ${X.ARTEN[lv.w][0]}` : 'Umbauen' }) : null),
    h('div.rbkoerper', null, h('div.rblinks', null, b.el, h('div.rbunter', null, akku, tabs, beutel, flott, lv.frei ? h('button.btn.small', { on: { click: () => { if (laeuft) return; karten[0] = karteVon(freieMine()); stelle(); } } }, h('span', { text: 'Neue Mine' })) : null)), h('div.rbrechts', null, h('div.rbauftrag', null, ...text(lv.text)), leiste, huelle, h('div.rbknopf', null, los, tippK, loes, h('button.btn.small.quiet', { 'aria-label': 'Code zurücksetzen', on: { click: () => { ed.ta.value = lv.start || ''; } } }, icon('restore'), h('span', { text: 'Von vorn' }))), meld, konsole, unten)));
  [...el.querySelectorAll('*')].forEach((e) => [...e.childNodes].forEach((n) => { if (n.nodeType === 3 && n.data === 'null') n.remove(); }));
  taste = (e) => { if (document.querySelector('.dlgscrim')) return; if (e.key === 'Escape') zu(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); laeuft ? halt() : renne(); } }; addEventListener('keydown', taste);
  const halt = () => { stopp = true; stopCsharp(); };
  async function zu() { stopp = true; stopCsharp(); b.aus(); el.remove(); removeEventListener('keydown', taste); if (!lv.training && ed.ta.value.trim() && ed.ta.value !== lv.start) m.code[lv.id] = ed.ta.value.slice(0, 4000); k.zeit?.(Math.min(30, Math.round((Date.now() - t0) / 60000))); await k.sichern(); danach(); }
  function zeigBeutel() { const z = {}; b.tasche().forEach((t) => { z[t] = (z[t] || 0) + 1; }); beutel.replaceChildren(...Object.entries(z).map(([t, n]) => h('span', null, zeigeBild(BILDER[{ Erz: 'erz', Gold: 'gold', Diamant: 'diamant' }[t]], 22), String(n)))); }
  const zeigAkku = (a) => { const v = lv.akku || 120; akku.replaceChildren(h('i', null, h('u', { style: { width: Math.round((a / v) * 100) + '%' } })), h('span', { text: String(a) })); akku.setAttribute('aria-label', `Akku ${a} von ${v}`); };
  function stelle() { b.setze(karten[nr].k); zeigAkku(lv.akku || 120); zeigBeutel(); [...tabs.children].forEach((t, i) => t.classList.toggle('on', i === nr)); markiere(0); }
  function markiere(z) { marke.hidden = !z; if (!z) return; const st = getComputedStyle(ed.ta), lh = parseFloat(st.lineHeight), oben = parseFloat(st.paddingTop) + (z - 1) * lh; if (oben < ed.ta.scrollTop + 4 || oben > ed.ta.scrollTop + ed.ta.clientHeight - lh * 1.5) ed.ta.scrollTop = Math.max(0, oben - ed.ta.clientHeight / 2); marke.style.top = ed.ta.offsetTop + oben - ed.ta.scrollTop + 'px'; marke.style.height = lh + 'px'; }
  async function abspielen(schritte, dauer) { b.laeuft(!!dauer); let aus = ''; for (const s of schritte) { if (stopp || !el.isConnected) return; if (s.aus) { aus += s.aus; konsole.hidden = false; konsole.textContent = aus; continue; } if (dauer) markiere(s.zeile); await b.schritt(s, dauer); zeigAkku(s.akku); if (s.art === 'ab' || s.art === 'geld') zeigBeutel(); } b.laeuft(false); }
  const sage = (gut, kopf, ...mehr) => meld.replaceChildren(h('div.dvtest' + (gut ? '.gut' : '.schlecht'), null, icon(gut ? 'check' : 'close'), h('span', null, h('b', { text: kopf }), ...mehr.filter(Boolean))));
  async function renne() {
    if (laeuft) return; laeuft = true; stopp = false; unten.replaceChildren(); konsole.hidden = true; konsole.textContent = ''; ed.ta.blur(); los.classList.add('an'); los.lastChild.textContent = 'Stopp'; los.firstChild.replaceWith(icon('stop')); meld.replaceChildren(h('p.csload', { text: csharpBereit() ? 'Der Roboter liest deinen Code …' : 'C# wird geladen (nur beim ersten Mal, ca. 27 MB) …' }));
    const code = ed.ta.value; let gut = true;
    try {
      // Erst alle Stollen rechnen, dann den ersten zeigen, der nicht klappt (sonst den aktuellen)
      const erg = []; for (let i = 0; i < karten.length; i++) { if (stopp) break; const q = await lasse(code, karten[i].k, lv.akku || 120); erg.push({ q, w: lv.frei ? null : pruefe(lv, lv.k[i], q) }); if (q.art === 'schreibfehler') break; }
      if (stopp || !el.isConnected) return;
      const schl = erg.findIndex((e) => e.w || (lv.frei && e.q.art === 'schreibfehler')); if (schl >= 0) nr = schl; else if (nr >= erg.length) nr = 0; stelle(); const { q, w } = erg[nr]; meld.replaceChildren();
      if (q.art !== 'schreibfehler') await abspielen(q.schritte, q.schritte.filter((s) => s.art).length > 80 ? Math.min(tempo, 110) : tempo); if (stopp || !el.isConnected) return;
      const f = q.fehler[0];
      if (lv.frei) { freiFertig(q, f, code); return; }
      if (w) {
        gut = false; fehl++; markiere(f?.zeile || 0); if (f && !f.zeile) markiere(q.schritte.filter((s) => s.art).at(-1)?.zeile || 0);
        const art = q.art === 'schleife' ? ['schleife'] : f && f.id !== 'RoboterStopp' ? X.ausCode([/^CS/.test(f.id) ? `${f.text} (${f.id})` : `${f.id}: ${f.text}`], code, [lv.w]) : [w[1] || lv.w]; X.buche(k.st, art, k.heute());
        const z = f?.zeile || (f ? q.schritte.filter((s) => s.art).at(-1)?.zeile : 0);
        sage(false, q.art === 'schreibfehler' ? 'Den Code versteht C# noch nicht' : karten.length > 1 ? `Stollen ${nr + 1} klappt noch nicht` : 'Noch nicht', h('small', { text: (z ? `Zeile ${z}: ` : '') + w[0] }), tippZu(f?.id) ? h('small', { text: tippZu(f.id) }) : null); if (z) meld.querySelector('.dvtest').append(h('button.btn.small', { on: { click: () => ed.zeile(z) } }, h('span', { text: `Zu Zeile ${z}` })));
        if (fehl >= 2) loes.hidden = false; if (fehl === 3 && !hilfe) tippK.click(); return;
      }
      const r = regel(lv, code); if (r) { gut = false; markiere(0); sage(false, 'Es klappt! Aber:', h('small', null, ...inline(r[1]))); return; }
      markiere(0); geschafft(code);
    } catch (e) { if (el.isConnected) sage(false, 'Das hat nicht geklappt', h('small', { text: e.message })); } finally { laeuft = false; los.classList.remove('an'); los.lastChild.textContent = 'Starten'; los.firstChild.replaceWith(icon('play')); b.laeuft(false); if (stopp) { meld.replaceChildren(); markiere(0); } k.sichern(); }
  }
  function geschafft(code) {
    const kurz = laenge(code) <= laenge(lv.l) + 1, sterne = 1 + (hilfe ? 0 : 1) + (kurz ? 1 : 0), alt = lv.training ? 0 : m.lv[lv.id] || 0, plus = lv.training ? (fertig ? 0 : 1) : Math.max(0, sterne - alt); if (!lv.training) m.lv[lv.id] = Math.max(alt, sterne); m.erz += plus; if (!fertig) { X.buche(k.st, [lv.w], k.heute(), lv.training ? -1.2 : -0.6); k.geschafft?.(lv); } fertig = true; ton('sieg');
    const t = TECHNIK.find((q) => q.level.includes(lv)), i = t ? t.level.indexOf(lv) : -1, nx = t?.level[i + 1];
    sage(true, lv.training ? 'Repariert! 1 Erz für dich.' : ['', 'Geschafft!', 'Stark!', 'Perfekt!'][sterne], lv.training ? null : h('span.rbsterne', { 'aria-label': `${sterne} von 3 Sternen` }, ...[1, 2, 3].map((n) => h('i' + (sterne >= n ? '.an' : '')))), plus && !lv.training ? h('small', { text: `+${plus} Erz` }) : null, !kurz && !lv.training ? h('small', { text: `Für den dritten Stern: Es geht auch mit ${laenge(lv.l) + 1} Zeilen oder weniger.` }) : hilfe && !lv.training ? h('small', { text: 'Ohne Tipp gibt es noch einen Stern mehr.' }) : null);
    meld.append(h('div.dvwahl', null, weiter ? h('button.btn.primary', { on: { click: async () => { await zu(); weiter(); } } }, h('span', { text: 'Nächster Stollen' })) : nx ? h('button.btn.primary', { on: { click: async () => { await zu(); spiele(k, nx, danach); } } }, h('span', { text: `Weiter: ${nx.t}` })) : h('button.btn.primary', { on: { click: () => zu() } }, h('span', { text: 'Zur Mine' })), lv.l && !lv.training ? h('button.btn', { on: { click: () => unten.replaceChildren(h('div.dvhinweis', null, h('b', { text: 'Musterlösung zum Vergleichen' }), zeilen(lv.l))) } }, h('span', { text: 'Musterlösung' })) : null)); [...meld.lastChild.childNodes].forEach((n) => { if (n.nodeType === 3) n.remove(); });
  }
  function freiFertig(q, f, code) {
    const geld = q.schritte.filter((s) => s.art === 'geld').reduce((a, s) => a + Number(s.mehr), 0), rest = b.tasche().length, leer = q.schritte.some((s) => s.art === 'leer'); m.code.frei = code.slice(0, 4000);
    if (f && !leer) { X.buche(k.st, X.ausCode([/^CS/.test(f.id) ? `${f.text} (${f.id})` : f.id + ': '], code, ['denken']), k.heute()); sage(false, f.id === 'RoboterStopp' ? 'Schluss' : 'Der Code hat noch einen Fehler', h('small', { text: (f.zeile ? `Zeile ${f.zeile}: ` : '') + f.text }), geld ? h('small', { text: `Verkauft: ${geld} Münzen` }) : null); if (!geld) return; }
    const neu = geld > (m.best || 0); if (neu) { m.best = geld; m.erz += 2; ton('sieg'); } if (!f || leer) sage(geld > 0, `${geld} Münzen verkauft`, h('small', { text: neu ? 'Neuer Rekord! +2 Erz' : `Dein Rekord: ${m.best || 0}` }), rest ? h('small', { text: `${rest} Funde sind noch in der Tasche und zählen nicht.` }) : null);
  }
  // Erst denken, dann schreiben: die Schritte in die richtige Reihenfolge bringen. Sie stehen danach als Kommentare im Code.
  function zerlegen() {
    let da = []; const oben = h('ol.rbplan'), quelle = h('div.dvquelle'), fuss = h('div.dvwahl'), info = h('p.calm', { text: 'Bevor du schreibst: In welcher Reihenfolge muss das passieren? Tipp die Schritte an.' }), box = h('div.rbzerlegen', null, h('h2', { text: 'Erst der Plan' }), h('p', null, ...inline(lv.text)), info, oben, quelle, fuss);
    let mix = lv.plan.map((_, i) => i).sort(() => Math.random() - 0.5); if (mix.every((v, i) => v === i)) mix.reverse();
    const zeig = () => { oben.replaceChildren(...da.map((i) => h('li', null, h('button', { on: { click: () => { da = da.filter((q) => q !== i); zeig(); } } }, lv.plan[i])))); quelle.replaceChildren(...mix.filter((i) => !da.includes(i)).map((i) => h('button.dvopt', { on: { click: () => { da.push(i); zeig(); } } }, lv.plan[i]))); fuss.replaceChildren(h('button.btn.primary', { disabled: da.length < lv.plan.length, on: { click: pruef } }, h('span', { text: 'Passt das?' })), h('button.btn.quiet', { on: { click: () => fertigPlan(false) } }, h('span', { text: 'Ohne Plan starten' }))); };
    const pruef = () => { const f = da.findIndex((v, i) => v !== i); if (f < 0) { ton('muenze'); fertigPlan(true); return; } info.textContent = `Fast. Schau dir Schritt ${f + 1} nochmal an: Kann der schon dort passieren?`; info.className = 'rbfast'; da = da.slice(0, f); X.buche(k.st, ['denken'], k.heute(), 0.5); zeig(); };
    const fertigPlan = (mit) => { box.remove(); if (mit) { ed.ta.value = lv.plan.map((s, i) => `// ${i + 1}. ${s}`).join('\n') + '\n\n' + (lv.start || ''); ed.ta.setSelectionRange(ed.ta.value.length, ed.ta.value.length); toast('Dein Plan steht als Kommentar im Code. Schreib darunter los.', 3600); } };
    zeig(); el.append(box);
  }
  document.body.append(el); stelle(); if (lv.plan && !entwurf && !m.lv[lv.id]) zerlegen();
}
