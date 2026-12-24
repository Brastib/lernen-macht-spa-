// Grubenfest online, Seite des Gastgebers. Grubenfest selbst (grubenfest/grubenfest.js) bleibt unverändert:
// Dieses Modul greift von außen über window.__gf zu. Jeder Gast ist ein zusätzliches Eingabegerät („netz0“ …) und ein Spieler in der Lobby.
// Gäste bekommen: das 3D-Bild als Videostrom, die Oberfläche als HTML, und nur das, was sie sehen dürfen (sichtFuer).
import { festHost } from './festnetz.js';
export const VERSION = 1;
const AKT = ['a', 'b', 'x', 'y', 'start'], RATEN = [1600e3, 900e3, 500e3, 260e3], BREIT = [960, 960, 720, 540], TAKT = [1, 1, 1, 2];

export async function starteRaum(win, info) {
  const gf = win.__gf, doc = win.document, { I, U } = gf, gaeste = [];   // gaeste: Plätze, bleiben bei Abbruch reserviert
  let netz = null, zu = false, lauf = null, basis = null, letzteEbene = null, vorLobby = null, blind = null, decke = null, deckText = '', video = null;
  const lebt = (p) => { const g = p && gaeste.find((x) => x.dev.id === p.dev); return g && g.da ? g : null; };
  const netzId = (id) => typeof id === 'string' && id.startsWith('netz');

  // ---------- Spielstart abhören: wer spielt was ----------
  const alteStarts = new Map();
  for (const [gid, g] of Object.entries(gf.SPIELE)) { const alt = g.start; alteStarts.set(g, alt); g.start = (ctx) => {
    const darf = ctx.darf; ctx.darf = (p, d) => (netzId(d.id) ? p.dev === d.id : lebt(p) ? false : darf(p, d));   // jeder nur für sich; ist ein Gast weg, darf der Gastgeber einspringen
    lauf = { gid, eigen: !!g.eigen, players: ctx.players, menschen: ctx.players.filter((p) => !p.bot) }; basis = null; blind = null; return alt.call(g, ctx); }; }

  // ---------- Wer darf gerade? Wer darf was sehen? ----------
  const kopfVon = (L) => L?.el.querySelector('.dlg h2')?.textContent || '';
  const partyV = () => (lauf && gf.lauf && basis?.el.classList.contains('party') && gf.V?.el === basis.el ? gf.V : null);
  function darf(g, tippen) {
    const L = U.top(); if (!L || !g.da) return false;
    if (!gf.lauf) return !tippen && L.el.matches('.regeln') && !!L.hints?.some((x) => x[0] === 'x');   // „Bereit“ bei Spielen mit eigenem Gerät
    if (!lauf || (blind && blind === g.dev.id)) return false;
    if (lauf.eigen && L === basis) return true;
    const V = partyV();
    if (V && V.q?.p != null) return kopfVon(L) !== 'Pause' && V.F.P[V.q.p]?.dev === g.dev.id;
    if (L.allow) return L.allow(g.dev) || (!tippen && L === basis && !!L.vor);
    if (L === basis) return true;
    return kopfVon(L) !== 'Pause' && !!basis?.allow?.(g.dev);
  }
  // Geheimes: { p: Spieler, dem es gehört } oder null
  function geheimnis() {
    if (!gf.lauf || !lauf) return null; const V = partyV();
    if (V) return V.q?.p != null && lauf.menschen.length > 1 && basis.el.querySelector('.mitte.zu') ? V.F.P[V.q.p] : null;
    const L = U.top(); if (!/ schaut hin!$|^Geheimakte /.test(kopfVon(L)) || !L.allow) return null;
    return lauf.menschen.find((p) => L.allow({ id: p.dev || '*', kind: 'xb' }) && p.dev && p.dev !== '*') || lauf.menschen.find((p) => !lebt(p)) || null;
  }
  const name = (p) => p?.name || 'Jemand';
  function wortSchutz() { const V = gf.V; if (!V || V._netz || !V.anim?.wort) return; V._netz = true; const { wort, verdeckt, gut } = V.anim;   // „Wer bin ich?“: wer rät, sieht das Wort nicht
    V.anim.wort = (a, F) => { blind = F.P[a.p]?.dev || '*'; bildAus(); return wort(a, F); }; for (const [k, f] of [['verdeckt', verdeckt], ['gut', gut]]) V.anim[k] = (a, F) => { blind = null; return f(a, F); }; }
  const lokale = () => (lauf ? lauf.menschen.filter((p) => !lebt(p)).length : 0);
  function sichtFuer(g, geh) { if (blind === g.dev.id) return 'Augen zu! Die anderen sehen jetzt deinen Begriff. Lass ihn dir erklären.'; if (geh && geh.dev !== g.dev.id) return `${name(geh)} sieht gerade etwas Geheimes.`; return ''; }
  const bildAus = () => { for (const g of gaeste) if (g.dev.id === blind) g.braucht = true; };

  // ---------- Abdeckung auf dem Bildschirm des Gastgebers ----------
  function deckeZeigen(t) { if (t === deckText) return; deckText = t; if (!t) { decke?.remove(); decke = null; return; } if (!decke) { decke = doc.createElement('div'); decke.className = 'netzdecke'; decke.innerHTML = '<i></i><b></b><span>Auf diesem Bildschirm ist es verdeckt.</span>'; doc.body.append(decke); } decke.querySelector('b').textContent = t; }

  // ---------- Bild: ein Strom für alle, WebCodecs, sonst JPEG ----------
  function neuesVideo() {
    const cv = doc.createElement('canvas'), cx = cv.getContext('2d', { alpha: false }); let enc = null, codec = '', stufe = 0, bild = 0, n = 0, schluessel = true, letzt = 0, ruhig = 0, jpeg = false, jb = false, lastKey = 0;
    const aktiv = () => gaeste.filter((g) => g.da && g.bereit && blind !== g.dev.id);
    function an(c, w, h) { try { enc?.close(); } catch (e) { /* schon zu */ } enc = null; codec = c; if (c === 'jpeg' || !win.VideoEncoder) { jpeg = true; return; } jpeg = false;
      enc = new win.VideoEncoder({ error: () => { enc = null; codec = 'jpeg'; jpeg = true; for (const g of gaeste) g.braucht = true; }, output: (k) => { const kopf = 10, b = new Uint8Array(k.byteLength + kopf), d = new DataView(b.buffer); d.setUint8(0, codec === 'vp8' ? 0 : 1); d.setUint8(1, k.type === 'key' ? 1 : 0); d.setUint32(2, ++bild); d.setUint16(6, w); d.setUint16(8, h); k.copyTo(b.subarray(kopf)); verteile(b, k.type === 'key'); } });
      enc.configure({ codec: c, width: w, height: h, bitrate: RATEN[stufe], framerate: 20, latencyMode: 'realtime', ...(c.startsWith('avc') ? { avc: { format: 'annexb' } } : {}) }); schluessel = true; }
    function verteile(b, key) { for (const g of aktiv()) { const voll = g.netz.stau() > 350e3; if (g.braucht) { if (!key || voll) continue; g.braucht = false; g.quittung = bild; } else if (voll || bild - g.quittung > 34) { g.braucht = true; g.stau++; continue; } g.netz.senden({ v: b }); } }
    const wahl = () => { const A = gaeste.filter((g) => g.da && g.bereit); if (!win.VideoEncoder) return 'jpeg'; return ['vp8', 'avc1.42001f'].find((c) => !video.kann || video.kann[c] !== false ? A.every((g) => g.codecs.includes(c)) : false) || 'jpeg'; };
    return { kann: null, async init() { this.kann = {}; if (win.VideoEncoder) for (const c of ['vp8', 'avc1.42001f']) try { this.kann[c] = (await win.VideoEncoder.isConfigSupported({ codec: c, width: 960, height: 540, bitrate: 1e6, framerate: 20 })).supported; } catch (e) { this.kann[c] = false; } },
      takt(t) { const A = aktiv(); if (!A.length || !this.kann) return; const src = doc.getElementById('bild'); if (!src?.width) return; const jp = jpeg || wahl() === 'jpeg'; if (t - letzt < (jp ? 120 : 48 * TAKT[stufe])) return; letzt = t;
        const st = A.reduce((s, g) => { const x = g.stau; g.stau = 0; return s + x; }, 0); if (st > 2) { ruhig = 0; if (stufe < 3) { stufe++; codec = ''; } } else if (++ruhig > 900 && stufe > 0) { ruhig = 0; stufe--; codec = ''; }
        const b = Math.min(jp ? 640 : BREIT[stufe], src.width), w = b & ~1, h = Math.round(b * src.height / src.width) & ~1, c = wahl(); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; codec = ''; } if (codec !== c && !(jpeg && codec === 'jpeg')) an(c, w, h);
        cx.drawImage(src, 0, 0, w, h);
        if (jpeg) { if (jb) return; jb = true; cv.toBlob(async (bl) => { jb = false; if (!bl) return; const r = new Uint8Array(await bl.arrayBuffer()), o = new Uint8Array(r.length + 10), d = new DataView(o.buffer); d.setUint8(0, 2); d.setUint8(1, 1); d.setUint32(2, ++bild); d.setUint16(6, w); d.setUint16(8, h); o.set(r, 10); verteile(o, true); }, 'image/jpeg', 0.5); return; }
        if (!enc || enc.encodeQueueSize > 3) return; const key = schluessel || (A.some((g) => g.braucht) && t - lastKey > 700); if (key) lastKey = t; schluessel = false; const f = new win.VideoFrame(cv, { timestamp: n++ * 50000 }); try { enc.encode(f, { keyFrame: key }); } finally { f.close(); } },
      ende() { try { enc?.close(); } catch (e) { /* schon zu */ } } };
  }

  // ---------- Oberfläche als HTML ----------
  let nid = 0, dreck = true, html0 = ''; const bilder = new Map();   // Kürzel -> data-Adresse, wird je Gast nur einmal geschickt
  const beob = new win.MutationObserver(() => { dreck = true; }); beob.observe(doc.getElementById('ui'), { subtree: true, childList: true, attributes: true, characterData: true }); beob.observe(doc.getElementById('toasts'), { childList: true });
  const kurz = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i += s.length > 4000 ? 11 : 3) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return (x >>> 0).toString(36) + s.length.toString(36); };
  function abbild() {
    if (!dreck) return html0; const ui = doc.getElementById('ui');
    for (const e of ui.querySelectorAll('.f, button, [data-pf], canvas')) if (!e.dataset.nid) e.dataset.nid = String(++nid);
    beob.takeRecords(); dreck = false; const roh = [...ui.children].filter((e) => !('nurhier' in e.dataset)).map((e) => e.outerHTML).join('') + (gf.lauf ? `<div id="toasts">${[...doc.querySelectorAll('#toasts .gut, #toasts .warn')].map((e) => e.outerHTML).join('')}</div>` : '');
    return (html0 = roh.replace(/data:image\/[^"')\s&]{160,}/g, (d) => { const k = kurz(d); if (!bilder.has(k)) bilder.set(k, d); return 'netzbild:' + k; }));
  }
  function schickeHtml(g, h) {
    for (const m of h.matchAll(/netzbild:([a-z0-9]+)/g)) if (!g.hat.has(m[1])) { g.hat.add(m[1]); g.netz.senden({ t: 'bild', k: m[1], d: bilder.get(m[1]) }); }
    const a = g.html, n = Math.min(a.length, h.length); let p = 0, s = 0; while (p < n && a.charCodeAt(p) === h.charCodeAt(p)) p++; while (s < n - p && a.charCodeAt(a.length - 1 - s) === h.charCodeAt(h.length - 1 - s)) s++;
    g.html = h; g.netz.senden({ t: 'ui', p, s, m: h.slice(p, h.length - s), n: h.length });
  }
  const mal = new Map();
  function schickeMalen(g, t) { for (const c of doc.querySelectorAll('#ui canvas[data-nid]')) { if (!c.width || c.offsetParent === null) continue; let m = mal.get(c); if (!m || t - m.t > 250) { const d = c.toDataURL('image/webp', 0.7); m = { t, d, k: kurz(d) }; mal.set(c, m); } const id = c.dataset.nid; if (g.mal[id] !== m.k) { g.mal[id] = m.k; g.netz.senden({ t: 'mal', id, d: m.d }); } } }

  // ---------- Eingaben der Gäste ----------
  const finde = (id) => (/^\d+$/.test(id) ? doc.querySelector(`#ui [data-nid="${id}"]`) : null);
  function zeiger(ziel, art, x, y, unten) { const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 990, pointerType: 'mouse', isPrimary: true, button: art === 'pointermove' ? -1 : 0, buttons: unten ? 1 : 0, movementX: 1, view: win }; ziel.dispatchEvent(art === 'click' ? new win.MouseEvent('click', o) : new win.PointerEvent(art, art === 'pointermove' ? { ...o, coalescedEvents: [new win.PointerEvent(art, o)] } : o)); }
  function eingabe(g, m) {
    const zahl = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(2, v)) : 0);
    if (m.t === 'pad') { g.x = zahl(m.x); g.y = zahl(m.y); const l = Math.hypot(g.x, g.y); if (l > 1) { g.x /= l; g.y /= l; } return; }
    if (m.t === 'taste' && AKT.includes(m.a)) { if (m.d) { g.gedr[m.a] = true; g.los[m.a] = true; } else g.gedr[m.a] = false; return; }
    if (!darf(g, true)) { if (m.t === 'tipp' || (m.t === 'feld' && m.a === 'pointerdown')) g.netz.senden({ t: 'nein' }); return; }
    if (m.t === 'tipp') { const e = finde(m.id), L = U.top(); if (e && L.el.contains(e)) e.click(); return; }
    if (m.t === 'feld' && gf.lauf && ['pointermove', 'pointerdown', 'pointerup', 'click'].includes(m.a)) zeiger(doc.getElementById('bild'), m.a, zahl(m.x) * win.innerWidth, zahl(m.y) * win.innerHeight, m.a === 'pointerdown' || m.u);
    if (m.t === 'strich' && ['pointerdown', 'pointermove', 'pointerup'].includes(m.a)) { const c = finde(m.id); if (c?.tagName !== 'CANVAS') return; if (!c._netz) { c._netz = true; const alt = c.setPointerCapture.bind(c); c.setPointerCapture = (i) => { if (i !== 990) alt(i); }; } const r = c.getBoundingClientRect(), k = Math.min(r.width / c.width, r.height / c.height), ox = (r.width - c.width * k) / 2, oy = (r.height - c.height * k) / 2; for (const q of (Array.isArray(m.p) ? m.p : []).slice(0, 60)) zeiger(c, m.a, r.left + ox + zahl(q[0]) * c.width * k, r.top + oy + zahl(q[1]) * c.height * k, m.a !== 'pointerup'); }
  }
  function geraete() { for (const g of gaeste) { const d = g.dev, ok = darf(g, false), mv = partyV()?.mal; d.live = g.da; d.x = ok && gf.lauf ? g.x : 0; d.y = ok && gf.lauf ? g.y : 0; d.now = {}; for (const a of AKT) d.now[a] = ok && (a !== 'start' || !!mv) && (gf.lauf || a === 'a') && !!(g.gedr[a] || g.los[a]); g.los = {}; } }

  // ---------- Gäste in die Lobby setzen ----------
  const S = gf.store, FARBEN = 8, FIG = 8;
  function setzeDazu(g) {
    const L = (S.get('lobby', []) || []).filter((p) => p && p.id); let p = L.find((x) => x.id === 'n-' + g.id); const frei = (k, n) => { for (let i = 0; i < n; i++) if (!L.some((x) => x !== p && x[k] === i)) return i; return 0; };
    if (!p) { if (!L.some((x) => !netzId(x.dev) && !x.bot)) { const q = S.keys('p-').map((k) => S.get(k)).filter((x) => x?.id && x.name).sort((a, b) => (b.last || 0) - (a.last || 0))[0]; L.unshift(q ? { id: q.id, pid: q.id, name: q.name, color: q.color ?? 0, fig: q.fig ?? 0, gold: !!q.gold, dice: q.dice ?? 0, bot: 0, dev: '*', team: 0 } : { id: 'g-host', pid: null, name: info.name, color: 0, fig: 0, gold: false, dice: 0, bot: 0, dev: '*', team: 0 }); }
      if (L.length >= 6) { const b = L.findLastIndex((x) => x.bot); if (b < 0) return false; L.splice(b, 1); }
      p = { id: 'n-' + g.id, pid: null, color: 0, fig: 0, gold: false, dice: 0, bot: 0, team: 0 }; p.color = frei('color', FARBEN); p.fig = frei('fig', FIG); L.push(p); }
    p.name = g.name; p.dev = g.dev.id; S.set('lobby', L); g.drin = true; return true;
  }
  const raeumeLobby = (nur) => S.set('lobby', (S.get('lobby', []) || []).filter((p) => p && !(netzId(p.dev) || String(p.id).startsWith('n-')) || (nur && p.id !== 'n-' + nur)));
  // Die Lobby liest ihre Liste nur beim Öffnen. Kommt jemand dazu, geht es unsichtbar einen Schritt zurück und wieder hinein; Einstellungen bleiben.
  let stand = 0;   // zählt jeden Beitritt; eine Lobby, die davor geöffnet wurde, wird neu geladen, sobald sie oben liegt
  function lobbyNeu() {
    const L = U.top(); if (!L?.el.matches('.lobby')) return; const werte = Object.fromEntries([...L.el.querySelectorAll('.wahl[data-k]')].map((e) => [e.dataset.k, e.querySelector('.wert b')?.textContent])), v = vorLobby;
    const i = v ? [...v.el.querySelectorAll('.f')].indexOf(v.foc) : -1; if (i < 0 || !L.back) return U.toast('Geh einmal zurück und wieder rein, dann sind alle neuen Spieler dabei.');
    L.back(); const Z = U.top(), f = Z.el.className === v.el.className ? [...Z.el.querySelectorAll('.f')][i] : null; if (!f?._go) return U.toast('Öffne das Spiel nochmal, dann sind alle neuen Spieler dabei.'); U.setFoc(Z, f, true, true); f._go(null);
    for (const [k, w] of Object.entries(werte)) for (let n = 0; n < 16; n++) { const e = [...U.top().el.querySelectorAll('.wahl[data-k]')].find((x) => x.dataset.k === k); if (!e?._lr || !w || e.querySelector('.wert b')?.textContent === w) break; e._lr(1); }
  }
  // Namen kommen beim ersten Gruß; dieselbe Kennung bekommt nach einem Abbruch ihren alten Platz zurück
  function hallo(n, m) {
    if (n.g) return; if (m.ver !== VERSION) { n.senden({ t: 'alt' }); return n.zu(); } const id = String(m.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 16); if (!id) return n.zu(); let g = gaeste.find((x) => x.id === id);
    if (!g && gaeste.filter((x) => x.da).length >= 5) { n.senden({ t: 'voll' }); return n.zu(); }
    if (!g) { const i = gaeste.length; g = { id, i, dev: { id: 'netz' + i, kind: 'xb', x: 0, y: 0, held: {}, prev: {}, hit: {}, rep: {}, live: true, idx: -1, now: {} } }; gaeste.push(g); I.devs.set(g.dev.id, g.dev); } else if (g.da && g.netz !== n) { const alt = g.netz; alt.g = null; alt.zu(); }
    const roh = String(m.name || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Gast'; Object.assign(g, { netz: n, da: true, bereit: true, name: roh, codecs: Array.isArray(m.codecs) ? m.codecs : [], html: '', hat: new Set(), mal: {}, x: 0, y: 0, gedr: {}, los: {}, quittung: 0, braucht: true, stau: 0, lage: '', gelesen: 0 });
    n.g = g; g.dev.name = roh + ' (online)'; g.dev.live = true; g.neuBild = true; const alt = doc.querySelectorAll('head style'); n.senden({ t: 'hallo', host: info.name, i: g.i, sv: new URL(doc.querySelector('link[href*="stil.css"]')?.href || 'x:').search, css: [...alt].map((s) => s.textContent).join('\n') });
    const passt = setzeDazu(g); if (!passt) n.senden({ t: 'zuschauer' }); U.toast(`${roh} ist online dabei.`, 'gut'); stand++; info.aend?.();
  }
  function weg(n) { const g = n.g; if (!g || g.netz !== n) return; g.da = false; g.gedr = {}; g.x = g.y = 0; g.dev.live = false; U.toast(`${g.name} ist getrennt.`, 'warn'); info.aend?.(); }
  function nachricht(n, m) { if (m.v && m.v.length) return; if (m.t === 'hier') return hallo(n, m); const g = n.g; if (!g || g.netz !== n) return; if (m.t === 'q') { if (m.n > g.quittung) g.quittung = m.n; if (m.k) g.braucht = true; return; } if (m.t === 'puls') return n.senden({ t: 'puls', z: m.z }); eingabe(g, m); }

  // ---------- Takt ----------
  let tHtml = 0;
  function takt(t) {
    if (zu) return; win.requestAnimationFrame(takt);
    try {
      const L = U.top(); if (gf.lauf && L?.el.classList.contains('spiel') && L !== basis && L.pad) basis = basis && basis.el.isConnected ? basis : L; if (!gf.lauf && lauf) { lauf = null; basis = null; blind = null; }
      if (L !== letzteEbene) { letzteEbene = L; if (L && !L.el.matches('.lobby, .dunkel')) vorLobby = L; if (!gf.lauf && !L?.el.matches('.lobby, .dunkel')) { const da = new Set((S.get('lobby', []) || []).map((p) => p?.id)); for (const g of gaeste) if (g.da && g.drin && !da.has('n-' + g.id) && !L?.el.matches('.regeln, .ergebnis')) setzeDazu(g); } }
      if (!gf.lauf && L?.el.matches('.lobby')) { if (L._stand == null) L._stand = stand; else if (L._stand !== stand) { L._stand = stand; lobbyNeu(); } }
      wortSchutz(); const geh = geheimnis(), gG = geh && lebt(geh), w = basis?.el.querySelector('.weiter .f') || (geh && / schaut hin!$/.test(kopfVon(L)) ? L.el.querySelector('.zeile .f') : null);
      if (geh && w && !w._netz && (gG || lokale() === 1)) { w._netz = true; w.click(); }   // „Alle schauen weg“ ist unnötig, wenn hier niemand mitliest
      deckeZeigen(gG && !w ? `${name(geh)} sieht gerade etwas Geheimes.` : blind && !netzId(blind) && lokale() === 1 ? 'Augen zu! Die anderen sehen jetzt deinen Begriff.' : '');
      const pads = doc.querySelector('.tpads.p2'), hier = lauf ? lokale() : (S.get('lobby', []) || []).filter((p) => p && !p.bot && !netzId(p.dev)).length; if (pads && gaeste.some((g) => g.da) && hier < 2) { pads.className = 'tpads p1'; pads.querySelector('.s2')?.remove(); }
      geraete(); video.takt(t);
      if (t - tHtml > 90 && gaeste.some((g) => g.da)) { tHtml = t; const h = abbild(), hints = (U.top()?.hints || []).filter((x) => AKT.includes(x[0])), mu = gf.musik;
        for (const g of gaeste) { if (!g.da || g.netz.stau() > 1.5e6) continue; const deck = sichtFuer(g, geh), ok = darf(g, false), V = partyV(), dran = V?.q?.p != null ? V.F.P[V.q.p] : lauf?.menschen.find((p) => basis?.allow?.({ id: p.dev, kind: 'xb' }) && netzId(p.dev));
          if (!deck) { if (g.html !== h) schickeHtml(g, h); schickeMalen(g, t); } else if (g.html) schickeHtml(g, '');
          const lage = { t: 'lage', deck, ok, alle: ok && !!V?.q && V.q.p == null && ['uhr', 'wahl'].includes(V.q.t), ich: ok && !!gf.lauf && !lauf?.eigen && (V?.q?.p != null || !!(U.top()?.allow || basis?.allow)), spiel: !!gf.lauf, pad: !!(gf.lauf ? lauf?.eigen : U.top()?.el.matches('.regeln') && ok), hints: ok ? hints.filter((x) => (x[0] !== 'start' || !!V?.mal) && (gf.lauf || x[0] === 'a')).slice(0, 5) : [], dran: dran && dran.dev !== g.dev.id ? name(dran) : '', mu: mu?.spielt !== false && mu?.k ? mu.k : '', mal: !!V?.mal }, j = JSON.stringify(lage); if (j !== g.lage) { g.lage = j; g.netz.senden(lage); } } }
    } catch (e) { console.error('Grubenfest online:', e); }
  }
  video = neuesVideo(); await video.init();
  netz = await festHost({ kommt: () => {}, geht: weg, msg: nachricht, wege: () => info.aend?.() });
  win.requestAnimationFrame(takt);
  const api = { code: netz.code, wege: netz.wege, relayAn: netz.relayAn, gaeste: () => gaeste.map((g) => ({ id: g.id, name: g.name, da: g.da, weg: g.netz.weg })),
    raus(id) { const g = gaeste.find((x) => x.id === id); if (!g) return; const n = g.netz; n.senden({ t: 'raus' }); n.zu(); weg(n); raeumeLobby(id); stand++; },
    ende() { if (zu) return; zu = true; netz.ende(); beob.disconnect(); video.ende(); deckeZeigen(''); for (const [g, f] of alteStarts) g.start = f; for (const g of gaeste) { g.dev.live = false; I.devs.delete(g.dev.id); } raeumeLobby(); }, test: { darf, geheimnis, gaeste, get lauf() { return lauf; }, get basis() { return basis; } } };
  return api;
}
