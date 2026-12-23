// Voxel City – Bedienung der Stadtplanung: Gebiete malen, farbige Karten, Zufriedenheit, Steuern, Regeln, Verlauf, Feuerwerk.
// spiel.js reicht seine Bausteine herein (X). Alle Änderungen gehen als Befehl an die Zentrale.
import { h } from '../ui.js';
import { ZONEN, ZONENPREIS, RAENGE, REGELN, KARTEN, GRUND, zoneVon } from './planung.js';
import { slotBei, slotVon, inStadt, G0 } from './raster.js';
import { ARTEN } from './bauplan.js';
import { M } from './material.js';
import { LINIENFARBEN, HALTE_MAX, MUELL_VOLL, MUELLWAGEN } from './stadtleben.js';

export function planer(X) {   // X: { Z(), ic, geld, knopf, zeile, balken, schalter, befehl, hinweis, schliesse, hoehe, ton, neu, koerper, sicht }
  const O = { pinsel: null, karte: null, linie: null }, rgb = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join()})`; let strich = new Set(), letzter = null, flaechen = null, uhr = 0, stand = '';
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
  function satz(k) { const n = X.Z().plan.netz; return k === 'strom' || k === 'wasser' ? `${n[k][0]} von ${n[k][1]} verbraucht. Rot: hier kommt nichts an.` : k === 'verkehr' ? 'Rot: hier staut es sich.' : k === 'schmutz' ? 'Rot: viel Rauch und Dreck.' : k === 'muell' ? 'Rot: hier wurde lange nicht geleert.' : k === 'bus' ? 'Grün: Haltestelle in der Nähe. Linien legst du am Busbahnhof an.' : 'Grün ist gut, Rot ist schlecht.'; }
  function flaechenFuer(dt) { if (!O.karte) { flaechen = null; return null; } uhr += dt; if (!flaechen || uhr > 0.5) { uhr = 0; flaechen = X.Z().plan.karte(O.karte, (b) => (b ? X.hoehe(b) : 0.3)); if (O.linie) for (const k of O.linie) { const s = slotVon(k); flaechen.push([s.x0 + 8, s.pz ? s.z0 + 20 : s.z0 - 4, 12, 7, 1.2, [1, 1, 1], 0.9]); } } return flaechen; }
  // ---------- Buslinie anlegen: Haltestellen der Reihe nach antippen ----------
  function linie(l = O.linie || []) {
    O.linie = l; O.karte = 'bus'; O.pinsel = null; flaechen = null; X.hinweis.hidden = false; X.hinweis.classList.add('breit');
    X.hinweis.replaceChildren(h('div.vc-pinselu', null, h('span', { text: l.length ? `${l.length} ${l.length === 1 ? 'Haltestelle' : 'Haltestellen'}. ${l.length < 2 ? 'Tippe die nächste an.' : 'Der Bus fährt sie im Kreis ab.'}` : 'Tippe die Grundstücke an, vor denen der Bus halten soll.' })),
      h('div.vc-kn', null, X.knopf('Vorschlag', () => { const v = X.Z().leben.vorschlag(); if (v.length > 1) linie(v); }), X.knopf('Letzte weg', () => linie(l.slice(0, -1)), '', { aus: !l.length }), X.knopf('Abbrechen', () => X.schliesse()), X.knopf('Linie starten', () => { if (X.befehl({ typ: 'linie', halte: l }).ok) { X.schliesse(); X.meldung('Die neue Buslinie fährt los.', 'ok'); } }, '.gold', { aus: l.length < 2 })));
  }
  function halt(k) { const l = O.linie; X.ton.sfx('waehlen', 1, 'Ui'); if (l.includes(k)) linie(l.filter((q) => q !== k)); else if (l.length < HALTE_MAX) linie([...l, k]); }
  function linienTeil() {
    const L = X.Z().leben, l = L.L.linien, frei = L.linienFrei(); return [h('h4', { text: 'Buslinien' }), ...l.map((q, i) => h('div.vc-linie', null, h('i', { style: { background: rgb(LINIENFARBEN[q.farbe]) } }), h('span', null, h('b', { text: `Linie ${i + 1}` }), h('small', { text: `${q.halte.length} Haltestellen, ${q.gaeste} Fahrgäste` })), h('button', { 'aria-label': `Linie ${i + 1} schließen`, on: { click: () => X.frage(`Linie ${i + 1} wirklich schließen?`, 'Schließen', () => X.befehl({ typ: 'linieweg', id: q.id }, 'zu')) } }, X.ic('x')))), l.length ? null : h('p.klein', { text: 'Noch fährt kein Bus.' }), h('div.vc-kn', null, X.knopf('Neue Linie', () => { X.schliesse(); linie([]); }, '.gold', { aus: frei < 1, ic: 'plus' })), frei < 1 ? h('p.klein', { text: 'Für mehr Linien brauchst du noch einen Busbahnhof.' }) : null].filter(Boolean);
  }
  // ---------- Bürgerpost ----------
  const briefEl = h('button.vc-brief', { hidden: true, on: { click: () => X.zeige('post') } }), betrag = (c) => (c ? (c > 0 ? '+' : '−') + X.geld(Math.abs(c)) : null);
  function post() {
    const F = X.Z().leben.frageBild(); if (!F) return null; const teil = (a, ja) => h('button.vc-antwort' + (ja ? '.ja' : ''), { on: { click: () => { const r = X.befehl({ typ: 'antwort', ja }); if (r.ok) { X.schliesse(); X.meldung(r.text, 'news'); } } } }, h('b', { text: a.t }), h('small', { text: [betrag(a.geld), a.laune ? `Laune ${a.laune > 0 ? '+' : '−'}${Math.abs(a.laune)}` : null].filter(Boolean).join(', ') || 'Keine Folgen' }));
    return { wer: F.wer, inhalt: [h('p.vc-brieftext', { text: F.text }), h('div.vc-antworten', null, teil(F.ja, true), teil(F.nein, false))] };
  }
  function briefZeigen() { const F = X.Z().leben.frageBild(), t = F ? F.wer : ''; briefEl.hidden = !F; X.wurzel.classList.toggle('brief', !!F); if (briefEl.dataset.t !== t) { briefEl.dataset.t = t; briefEl.replaceChildren(X.ic('news'), h('span', { text: 'Post: ' + t })); } }
  // ---------- Sprechblasen: höchstens drei, für Leute nahe der Bildmitte ----------
  const blasen = [0, 1, 2].map(() => h('div.vc-blase', { hidden: true })), blasenEl = h('div.vc-blasen', { 'aria-hidden': 'true' }, ...blasen); let gewaehlt = [], blUhr = 9;
  function sprechen(dt) {
    const Z = X.Z(), s = X.sicht, br = blasenEl.clientWidth, ho = blasenEl.clientHeight; blUhr += dt; const orte = new Map(); for (const [i, x, y, z] of s.leuteBild || []) orte.set(i, [x, y, z]);
    if (blUhr > 0.4) { blUhr = 0; gewaehlt = []; if (s.kam.d < 105 && !s.cut) { const l = []; for (const [i, o] of orte) { if (!Z.S.npc.akt[i] && !(Z.S.npc.eile[i] > 0)) continue; const t = Z.leben.spruch(i); if (!t) continue; const p = s.punkt(o[0], o[1] + 1.4, o[2]); if (p && p[0] > 70 && p[0] < br - 70 && p[1] > 150 && p[1] < ho - 110) l.push([Math.hypot(p[0] - br / 2, p[1] - ho / 2), i, t, p]); } l.sort((a, b) => a[0] - b[0]); for (const q of l) { if (gewaehlt.length >= 3) break; if (gewaehlt.every((g) => Math.abs(g[3][0] - q[3][0]) > 170 || Math.abs(g[3][1] - q[3][1]) > 46)) gewaehlt.push(q); } } }
    blasen.forEach((el, n) => { const g = gewaehlt[n], o = g && orte.get(g[1]), p = o && s.punkt(o[0], o[1] + 1.4, o[2]); el.hidden = !p; if (!p) return; if (el.dataset.t !== g[2]) { el.dataset.t = g[2]; el.textContent = g[2]; } el.style.transform = `translate(${Math.round(p[0])}px,${Math.round(p[1])}px) translate(-50%,-100%)`; });
  }
  const aus = () => { ende(); O.pinsel = O.karte = O.linie = null; flaechen = null; X.hinweis.classList.remove('breit'); };
  // ---------- Bausteine für die Tafeln ----------
  function hausTeil(b) {
    const Z = X.Z(), f = Z.plan.info.get(b.key), L = [], kn = []; if (b.ph < 8) { if (b.besitz === 'du') kn.push(X.knopf(`Sofort fertig, ${X.geld(Z.plan.sofortPreis(b))}`, () => X.befehl({ typ: 'sofort', key: b.key }, 'hammer'), '.gold', { aus: Z.S.geld < Z.plan.sofortPreis(b), ic: 'rush' })); return { L, kn }; }
    if (f && !ARTEN[b.art].frei) { L.push(X.balken('Zufrieden', f.laune, farbe(f.laune))); if (b.leer) L.push(h('p.warn', { text: `Alle sind ausgezogen. ${GRUND[f.grund] || ''}` })); else if (f.grund && (f.laune < 65 || !f.strom || !f.wasser)) L.push(h('p.warn', { text: GRUND[f.grund] + '.' })); if (b.muell > 23) L.push(X.balken('Müll', b.muell, b.muell > MUELL_VOLL ? '#ff5148' : '#ffc93d')); }
    if (b.art === 'busdepot') L.push(...linienTeil()); if (b.art === 'muellhof') L.push(X.zeile('Müllwagen unterwegs', String(Z.leben.wagen('muell').filter((q) => q.wache === b.id).length) + ` von ${MUELLWAGEN}`));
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
  const signatur = () => { const Z = X.Z(), P = Z.S.plan; return [P.rang, Z.plan.laune, P.steuer, P.regeln, P.post.length && P.post[0].zeit, Z.plan.netz, Z.plan.feiert, P.verlauf.length]; }, hausSig = (b) => { const f = X.Z().plan.info.get(b.key); return f ? [f.laune, f.grund, f.strom, f.wasser, b.leer, b.art, Math.floor((b.muell || 0) / 5), b.art === 'busdepot' ? X.Z().S.leben.linien.map((q) => q.gaeste) : 0, b.art === 'muellhof' ? X.Z().leben.wagen('muell').length : 0] : 0; };
  // ---------- Effekte ----------
  const BUNT = ['rot', 'blau', 'gelb', 'neonG', 'lila', 'orange', 'weiss'];
  function rakete(x, z, y = G0 + 34) { const m = [M[BUNT[Math.floor(Math.random() * 7)]], M[BUNT[Math.floor(Math.random() * 7)]]]; for (let i = 0; i < 44; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = 13 + Math.random() * 5; X.koerper.neu(x, y, z, Math.cos(a) * q * v, u * v + 7, Math.sin(a) * q * v, 1.1 + Math.random() * 0.9, m[i & 1], 0.5); } }
  function feuerwerk(n) { for (let i = 0; i < n; i++) setTimeout(() => { if (!X.zu()) { rakete(X.sicht.kam.x + (Math.random() - 0.5) * 60, X.sicht.kam.z + (Math.random() - 0.5) * 60, G0 + 26 + Math.random() * 22); } }, i * 420); }
  function funkeln(b) { const s = slotVon(b.key), y = G0 + X.hoehe(b); for (let i = 0; i < 18; i++) X.koerper.neu(s.x0 + 2 + Math.random() * 12, y, s.z0 + 2 + Math.random() * 12, (Math.random() - 0.5) * 6, 5 + Math.random() * 6, (Math.random() - 0.5) * 6, 0.8 + Math.random() * 0.6, M.gelb, 0.4); }
  function pin(b) { if (b.ph < 8 || b.zust <= 0 || b.besitz !== 'du' && !b.zone) return null; const f = X.Z().plan.info.get(b.key); if (!f) return null; if (!f.strom && zoneOderDu(b)) return ['bolt', 'gelb']; if (!f.wasser && zoneOderDu(b)) return ['tropfen', 'gelb']; return b.leer ? ['x', 'rot'] : null; }
  const zoneOderDu = (b) => ARTEN[b.art].wohn || zoneVon(b.art) || ARTEN[b.art].jobs;
  return { O, bedarfEl, briefEl, blasenEl, post, halt, sprechen, anzeige: () => { anzeige(); briefZeigen(); const s = JSON.stringify(X.Z().plan.nachfrage) + JSON.stringify(X.Z().plan.netz); if (s !== stand) { stand = s; if (O.pinsel && !strich.size) gebiete(); } }, gebiete, karten, punkt, sende, ende, aus, flaechenFuer, hausTeil, stadtTeil, signatur, hausSig, feuerwerk, funkeln, pin };
}
