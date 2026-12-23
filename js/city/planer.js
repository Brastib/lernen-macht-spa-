// Voxel City – Bedienung der Stadtplanung: Gebiete malen, farbige Karten, Zufriedenheit, Steuern, Regeln, Verlauf, Feuerwerk.
// spiel.js reicht seine Bausteine herein (X). Alle Änderungen gehen als Befehl an die Zentrale.
import { h } from '../ui.js';
import { ZONEN, ZONENPREIS, RAENGE, REGELN, KARTEN, GRUND, zoneVon } from './planung.js';
import { slotBei, slotVon, inStadt, G0 } from './raster.js';
import { ARTEN } from './bauplan.js';
import { M } from './material.js';

export function planer(X) {   // X: { Z(), ic, geld, knopf, zeile, balken, schalter, befehl, hinweis, schliesse, hoehe, ton, neu, koerper, sicht }
  const O = { pinsel: null, karte: null }, rgb = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join()})`; let strich = new Set(), letzter = null, flaechen = null, uhr = 0, stand = '';
  const farbe = (v) => (v >= 65 ? '#4fd672' : v >= 45 ? '#ffc93d' : '#ff5148');
  // ---------- Anzeige oben: Nachfrage ----------
  const saeulen = Object.keys(ZONEN).map((z) => { const b = h('b', { style: { background: rgb(ZONEN[z].c) } }), el = h('i', null, b); el.b = b; return el; }), bedarfEl = h('button.vc-bedarf', { 'aria-label': 'Nachfrage', on: { click: () => X.zeige('gebiete') } }, ...saeulen);
  function anzeige() { const n = X.Z().plan.nachfrage; Object.keys(ZONEN).forEach((z, i) => { saeulen[i].b.style.height = Math.max(6, n[z]) + '%'; saeulen[i].classList.toggle('viel', n[z] > 55); }); bedarfEl.title = Object.keys(ZONEN).map((z) => `${ZONEN[z].n}: ${n[z]} %`).join(', '); }
  // ---------- Gebiete ----------
  function gebiete(z = O.pinsel || 'W') {
    O.pinsel = z; O.karte = 'zonen'; flaechen = null; const n = X.Z().plan.nachfrage; X.hinweis.hidden = false; X.hinweis.classList.add('breit');
    X.hinweis.replaceChildren(h('div.vc-pinsel', null, ...Object.keys(ZONEN).map((k) => h('button' + (z === k ? '.an' : ''), { 'aria-pressed': String(z === k), on: { click: () => { X.ton.sfx('klick', 1, 'Ui'); gebiete(k); } } }, h('i', { style: { background: rgb(ZONEN[k].c) } }), h('span', { text: ZONEN[k].n }), h('small', { text: n[k] > 55 ? 'sehr gefragt' : n[k] > 15 ? 'gefragt' : 'genug da' }))), h('button' + (z === 'weg' ? '.an' : ''), { 'aria-pressed': String(z === 'weg'), on: { click: () => { X.ton.sfx('klick', 1, 'Ui'); gebiete('weg'); } } }, X.ic('x'), h('span', { text: 'Löschen' }), h('small', { text: 'nur Gebiet' }))),
      h('div.vc-pinselu', null, h('span', { text: `Mit einem Finger malen (${X.geld(ZONENPREIS)} je Grundstück). Gebaut wird von selbst.` }), X.knopf('Fertig', () => X.schliesse(), '.gold')));
  }
  function punkt(px, py) { const p = X.sicht.boden(px, py); if (!p) return; const a = letzter || p, n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 5)); for (let i = 0; i <= n; i++) { const k = slotBei(a[0] + (p[0] - a[0]) * i / n, a[1] + (p[1] - a[1]) * i / n); if (k && inStadt(slotVon(k), X.Z().S.r) && (X.Z().S.plan.zonen[k] || 'weg') !== O.pinsel) strich.add(k); } letzter = p; }
  function sende() { if (!strich.size) return; const l = [...strich]; strich = new Set(); const r = X.befehl({ typ: 'zone', keys: l, art: O.pinsel === 'weg' ? null : O.pinsel }, null); if (r.ok && r.n) X.ton.sfx('klick', 1, 'Ui'); flaechen = null; }
  const ende = () => { sende(); letzter = null; };
  // ---------- Karten ----------
  function karten(k = O.karte && O.karte !== 'zonen' ? O.karte : 'laune') {
    O.karte = k; O.pinsel = null; flaechen = null; X.hinweis.hidden = false; X.hinweis.classList.add('breit'); const reihe = h('div.vc-kartenw', null, ...KARTEN.map(([q, n, i]) => h('button' + (q === k ? '.an' : ''), { 'aria-pressed': String(q === k), on: { click: () => { const x = reihe.scrollLeft; X.ton.sfx('klick', 1, 'Ui'); karten(q); X.hinweis.firstElementChild.scrollLeft = x; } } }, X.ic(i), h('span', { text: n }))));
    X.hinweis.replaceChildren(reihe, h('div.vc-pinselu', null, h('span', { text: k === 'zonen' ? 'Grün: Wohnen, Blau: Gewerbe, Gelb: Industrie.' : satz(k) }), X.knopf('Fertig', () => X.schliesse(), '.gold')));
  }
  function satz(k) { const n = X.Z().plan.netz; return k === 'strom' || k === 'wasser' ? `${n[k][0]} von ${n[k][1]} verbraucht. Rot: hier kommt nichts an.` : k === 'verkehr' ? 'Rot: hier staut es sich.' : k === 'schmutz' ? 'Rot: viel Rauch und Dreck.' : 'Grün ist gut, Rot ist schlecht.'; }
  function flaechenFuer(dt) { if (!O.karte) { flaechen = null; return null; } uhr += dt; if (!flaechen || uhr > 0.5) { uhr = 0; flaechen = X.Z().plan.karte(O.karte, (b) => (b ? X.hoehe(b) : 0.3)); } return flaechen; }
  const aus = () => { ende(); O.pinsel = O.karte = null; flaechen = null; X.hinweis.classList.remove('breit'); };
  // ---------- Bausteine für die Tafeln ----------
  function hausTeil(b) {
    const Z = X.Z(), f = Z.plan.info.get(b.key), L = [], kn = []; if (b.ph < 8) { if (b.besitz === 'du') kn.push(X.knopf(`Sofort fertig, ${X.geld(Z.plan.sofortPreis(b))}`, () => X.befehl({ typ: 'sofort', key: b.key }, 'hammer'), '.gold', { aus: Z.S.geld < Z.plan.sofortPreis(b), ic: 'rush' })); return { L, kn }; }
    if (f && !ARTEN[b.art].frei) { L.push(X.balken('Zufrieden', f.laune, farbe(f.laune))); if (b.leer) L.push(h('p.warn', { text: `Alle sind ausgezogen. ${GRUND[f.grund] || ''}` })); else if (f.grund && (f.laune < 65 || !f.strom || !f.wasser)) L.push(h('p.warn', { text: GRUND[f.grund] + '.' })); }
    if (b.besitz !== 'du') kn.push(X.knopf(`Platz machen, ${X.geld(Z.plan.raeumPreis(b))}`, () => X.frage(`${ARTEN[b.art].n} kaufen und abreißen? Das Grundstück ist danach frei.`, 'Abreißen', () => { if (X.befehl({ typ: 'platz', key: b.key }, 'abriss').ok) X.schliesse(); }), '', { aus: Z.S.geld < Z.plan.raeumPreis(b) })); return { L, kn };
  }
  function kurve(v, i, c) { const l = v.map((q) => q[i]); if (l.length < 2) return null; const lo = i === 2 ? 0 : Math.min(...l), hi = i === 2 ? 100 : Math.max(...l, lo + 1), pt = l.map((q, k) => `${(k / (l.length - 1) * 200).toFixed(1)},${(38 - (q - lo) / (hi - lo) * 34).toFixed(1)}`).join(' '), t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pt}" fill="none" stroke="${c}" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`; return t.content.firstElementChild; }
  function stadtTeil() {
    const Z = X.Z(), S = Z.S, P = S.plan, B = Z.plan.bilanz(), n = RAENGE[P.rang + 1], v0 = RAENGE[P.rang][0], v = P.verlauf, netz = Z.plan.netz, regler = (z) => h('div.vc-steuer', null, h('span', null, h('i', { style: { background: rgb(ZONEN[z].c) } }), ZONEN[z].n), h('button', { 'aria-label': `Steuer ${ZONEN[z].n} senken`, on: { click: () => X.befehl({ typ: 'steuer', was: z, wert: Math.max(0, P.steuer[z] - 1) }, 'klick') } }, X.ic('minus')), h('b', { text: P.steuer[z] + ' %' }), h('button', { 'aria-label': `Steuer ${ZONEN[z].n} erhöhen`, on: { click: () => X.befehl({ typ: 'steuer', was: z, wert: Math.min(20, P.steuer[z] + 1) }, 'klick') } }, X.ic('plus')));
    return [h('div.vc-rang', null, h('b', { text: RAENGE[P.rang][1] }), h('span', { text: n ? `Noch ${Math.max(0, n[0] - Z.pop())} Einwohner bis ${n[1]}` : 'Höchster Rang erreicht' }), h('i', null, h('b', { style: { width: (n ? Math.max(0, Math.min(100, (Z.pop() - v0) / (n[0] - v0) * 100)) : 100) + '%' } }))),
      X.balken('Zufrieden', Z.plan.laune, farbe(Z.plan.laune)), ...[['Strom', 'strom'], ['Wasser', 'wasser']].map(([t, k]) => X.balken(t, netz[k][0] / Math.max(1, netz[k][1]) * 100, netz[k][0] > netz[k][1] ? '#ff5148' : netz[k][0] > netz[k][1] * 0.85 ? '#ffc93d' : '#4fb3ff')),
      h('div.vc-kn', null, X.knopf(`Stadtfest, ${X.geld(Z.plan.festPreis())}`, () => X.befehl({ typ: 'fest' }, 'ja'), '', { ic: 'blast', aus: S.geld < Z.plan.festPreis() || Z.plan.feiert })),
      h('h4', { text: 'Geld im Monat' }), h('p.klein', { text: 'Ein Monat dauert eine Minute bei 1-fachem Tempo.' }), X.zeile('Steuern', '+' + X.geld(B.summe)), X.zeile('Mieten', '+' + X.geld(B.miete)), X.zeile('Ausgaben', '−' + X.geld(B.kosten)), X.zeile('Bleibt übrig', (B.netto > 0 ? '+' : '') + X.geld(B.netto)),
      h('h4', { text: 'Steuern' }), ...Object.keys(ZONEN).map(regler), h('p.klein', { text: 'Hohe Steuern bringen Geld, aber die Leute werden unzufrieden und bauen weniger.' }),
      h('h4', { text: 'Regeln' }), ...Object.entries(REGELN).map(([k, R]) => X.schalter(`${R.n}: ${R.d} ${X.geld(R.je * Z.pop())} im Monat.`, P.regeln[k], () => X.befehl({ typ: 'regel', was: k, an: !P.regeln[k] }, 'klick'))),
      ...(v.length > 1 ? [h('h4', { text: 'Verlauf' }), ...[['Einwohner', 0, '#8fd0ff'], ['Geld', 1, '#ffc93d'], ['Zufrieden', 2, '#4fd672']].map(([t, i, c]) => h('div.vc-kurve', null, h('span', { text: t }), kurve(v, i, c)))] : []),
      ...(P.post.length ? [h('h4', { text: 'Stadtfunk' }), ...P.post.slice(0, 6).map((p) => h('button.vc-post' + (p.gut ? '.gut' : ''), { on: { click: () => X.zuHaus(p.key) } }, h('b', { text: p.wer }), h('span', { text: p.t })))] : [])];
  }
  const signatur = () => { const Z = X.Z(), P = Z.S.plan; return [P.rang, Z.plan.laune, P.steuer, P.regeln, P.post.length && P.post[0].zeit, Z.plan.netz, Z.plan.feiert, P.verlauf.length]; }, hausSig = (b) => { const f = X.Z().plan.info.get(b.key); return f ? [f.laune, f.grund, f.strom, f.wasser, b.leer, b.art] : 0; };
  // ---------- Effekte ----------
  const BUNT = ['rot', 'blau', 'gelb', 'neonG', 'lila', 'orange', 'weiss'];
  function rakete(x, z, y = G0 + 34) { const m = [M[BUNT[Math.floor(Math.random() * 7)]], M[BUNT[Math.floor(Math.random() * 7)]]]; for (let i = 0; i < 44; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = 13 + Math.random() * 5; X.koerper.neu(x, y, z, Math.cos(a) * q * v, u * v + 7, Math.sin(a) * q * v, 1.1 + Math.random() * 0.9, m[i & 1], 0.5); } }
  function feuerwerk(n) { for (let i = 0; i < n; i++) setTimeout(() => { if (!X.zu()) { rakete(X.sicht.kam.x + (Math.random() - 0.5) * 60, X.sicht.kam.z + (Math.random() - 0.5) * 60, G0 + 26 + Math.random() * 22); X.ton.sfx('fertig', 0.35); } }, i * 420); }
  function funkeln(b) { const s = slotVon(b.key), y = G0 + X.hoehe(b); for (let i = 0; i < 18; i++) X.koerper.neu(s.x0 + 2 + Math.random() * 12, y, s.z0 + 2 + Math.random() * 12, (Math.random() - 0.5) * 6, 5 + Math.random() * 6, (Math.random() - 0.5) * 6, 0.8 + Math.random() * 0.6, M.gelb, 0.4); }
  function pin(b) { if (b.ph < 8 || b.zust <= 0 || b.besitz !== 'du' && !b.zone) return null; const f = X.Z().plan.info.get(b.key); if (!f) return null; if (!f.strom && zoneOderDu(b)) return ['bolt', 'gelb']; if (!f.wasser && zoneOderDu(b)) return ['tropfen', 'gelb']; return b.leer ? ['x', 'rot'] : null; }
  const zoneOderDu = (b) => ARTEN[b.art].wohn || zoneVon(b.art) || ARTEN[b.art].jobs;
  return { O, bedarfEl, anzeige: () => { anzeige(); const s = JSON.stringify(X.Z().plan.nachfrage) + JSON.stringify(X.Z().plan.netz); if (s !== stand) { stand = s; if (O.pinsel && !strich.size) gebiete(); } }, gebiete, karten, punkt, sende, ende, aus, flaechenFuer, hausTeil, stadtTeil, signatur, hausSig, feuerwerk, funkeln, pin };
}
