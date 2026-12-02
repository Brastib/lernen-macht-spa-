// Papierpanzer online: Seite für Gäste (Handy, Laptop, PC). Zeigt das Spielfeld als Video vom Gastgeber
// und schickt die eigenen Eingaben zurück. Bedienung per Touch oder Maus + Tastatur.
import { netJoin, cleanCode, cleanName } from './net.js';

const $ = (sel, root = document) => root.querySelector(sel);
function el(tag, attrs, ...kids) {
  const [t, ...cls] = tag.split('.');
  const e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k === 'text') e.textContent = v;
    else if (k === 'style') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) e.style.setProperty(sk, sv); else e.style[sk] = sv; }
    else if (v === false || v == null) continue;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* egal */ } } };
const app = $('#app');
const fine = matchMedia('(pointer: fine)').matches;
let link = null, st = null, lastMine = false, touchT = { ang: 0, pow: 0 };

// ---------- Beitreten ----------
function joinScreen(err) {
  const nameIn = el('input.pgin', { type: 'text', maxlength: 14, placeholder: 'Dein Name', autocomplete: 'nickname', value: store.get('ppName', '') });
  const codeIn = el('input.pgin.pgcodein', { type: 'text', maxlength: 4, placeholder: 'CODE', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', value: cleanCode(location.hash.slice(1)) });
  const msg = el('p.pgerr', { text: err || '' });
  const btn = el('button.pgbtn.pgprimary', { type: 'submit', text: 'Beitreten' });
  codeIn.addEventListener('input', () => { codeIn.value = cleanCode(codeIn.value); });
  const form = el('form.pgjoin', { on: { submit: async (e) => {
    e.preventDefault();
    const name = cleanName(nameIn.value), code = cleanCode(codeIn.value);
    if (!nameIn.value.trim()) { msg.textContent = 'Bitte gib deinen Namen ein.'; nameIn.focus(); return; }
    if (code.length !== 4) { msg.textContent = 'Der Code hat 4 Zeichen. Du siehst ihn beim Gastgeber.'; codeIn.focus(); return; }
    store.set('ppName', name); btn.disabled = true; btn.textContent = 'Verbinde …'; msg.textContent = '';
    try { await connect(code, name); } catch (er) { btn.disabled = false; btn.textContent = 'Beitreten'; msg.textContent = er && er.message ? er.message : 'Verbindung hat nicht geklappt.'; }
  } } },
    el('div.pglogo', null, tankSvg(), el('div', null, el('h1', { text: 'Papierpanzer' }), el('p', { text: 'Online mitspielen' }))),
    el('label.pglab', null, el('span', { text: 'Name' }), nameIn),
    el('label.pglab', null, el('span', { text: 'Code vom Gastgeber' }), codeIn),
    btn, msg,
    el('p.pgnote', { text: 'Der Gastgeber öffnet in der Lern-App bei Papierpanzer unter „Spieler“ ein Online-Spiel und sieht dort den Code.' }));
  app.replaceChildren(el('div.pgcenter', null, form));
  (nameIn.value ? codeIn : nameIn).focus();
}
function tankSvg() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 64 40'); s.setAttribute('class', 'pgtank');
  s.innerHTML = '<rect x="6" y="20" width="52" height="12" rx="6" fill="#4f7cff" stroke="#fff" stroke-width="2"/><path d="M18 20 q14 -16 28 0z" fill="#4f7cff" stroke="#fff" stroke-width="2"/><path d="M38 12 L58 4" stroke="#fff" stroke-width="4" stroke-linecap="round"/><g fill="#fff"><circle cx="14" cy="26" r="2.5"/><circle cx="24" cy="26" r="2.5"/><circle cx="34" cy="26" r="2.5"/><circle cx="44" cy="26" r="2.5"/><circle cx="52" cy="26" r="2.5"/></g>';
  return s;
}

// ---------- Verbinden ----------
async function connect(code, name) {
  let stream = null;
  link = await netJoin(code, name, {
    onStream: (s) => { stream = s; const v = $('video.pgvideo'); if (v) { v.srcObject = s; v.play().catch(() => {}); } if (rg) rg.stream(s); },
    onMsg: (m) => onMsg(m, code),
    onClose: () => { link = null; if (rg) { rg.close(); rg = null; } joinScreen('Die Verbindung zum Gastgeber ist weg. Du kannst neu beitreten.'); },
  });
  history.replaceState(null, '', '#' + code);
  waitScreen(code, null);
  connect.stream = () => stream;
}
function waitScreen(code, lobby) {
  const list = lobby ? el('div.pgplist', null, ...lobby.players.map(([n, c, on, cpu]) => el('div.pgpl', null, el('i', { style: { background: c } }), el('b', { text: n }), el('small', { text: on ? 'online' : cpu ? 'Computer' : 'am Gastgeber' })))) : null;
  app.replaceChildren(el('div.pgcenter', null, el('div.pgwait', null,
    el('div.pglogo', null, tankSvg(), el('div', null, el('h1', { text: 'Verbunden!' }), el('p', { text: `Spiel ${code}` }))),
    el('p.pgnote', { text: 'Warte, bis der Gastgeber das Spiel startet. Lass diese Seite offen.' }),
    lobby ? el('p.pgmode', { text: `Modus: ${lobby.mode}` }) : null, list,
    el('div.pgdots', null, el('i'), el('i'), el('i')))));
}
let waitCode = '';
function onMsg(m, code) {
  waitCode = code;
  if (m.t === 'lobby') { if (!$('.pg') && !rg) waitScreen(code, m); return; }
  if (m.t === 'full') { link && link.close(); joinScreen('Das Spiel ist voll (höchstens 8 Panzer).'); return; }
  if (m.t === 'bye') { if (rg) { rg.close(); rg = null; } link && link.close(); link = null; joinScreen('Der Gastgeber hat das Online-Spiel beendet.'); return; }
  if (m.t === 'st' && m.kind === 'rogue') { rogueMsg(m, code); return; }
  if (m.t === 'st') { if (rg) { rg.close(); rg = null; } if (!$('.pg')) gameScreen(); st = m; render(); return; }
  if (m.t === 'res') { const b = $('.pgover'); if (b) b.textContent = `Spiel vorbei: ${m.txt} gewinnt! Warte auf das nächste Spiel …`; }
}

// ---------- Kartenkrieg (Echtzeit, eigene Ansicht in js/rogueguest.js) ----------
let rg = null, rgLoading = null, rgLast = null;
function rogueMsg(m, code) {
  rgLast = m;
  if (rg) { if (rg.update(m) === 'over') { rg = null; waitScreen(code, null); } return; }
  if (m.over) return;
  if (!rgLoading) rgLoading = import('./rogueguest.js').then((mod) => {
    rgLoading = null; ui.ctrl = null;
    rg = mod.rogueGuest({ app, el, send: (a) => link && link.act(a), stream: connect.stream && connect.stream() });
    if (rgLast && rg.update(rgLast) === 'over') { rg = null; waitScreen(code, null); }
  }).catch(() => { rgLoading = null; });
}

// ---------- Spiel ----------
const send = (a) => link && link.act(a);
const ui = {};
function gameScreen() {
  const video = el('video.pgvideo', { autoplay: true, muted: true, playsinline: true });
  video.muted = true;
  const s = connect.stream && connect.stream(); if (s) { video.srcObject = s; video.play().catch(() => {}); }
  ui.video = video;
  ui.players = el('div.pgplayers');
  ui.info = el('small.pginfo');
  ui.msg = el('div.pgmsg');
  ui.turn = el('div.pgturn');
  ui.over = el('div.pgover', { hidden: true });
  ui.clip = el('div.pgclip', null, video);
  ui.zoom = el('button.pgzoom', { on: { click: () => { const L = [1, 1.5, 2, 2.6], k = L.indexOf(zoomLv); zoomLv = L[(k + 1) % L.length]; try { localStorage.setItem('ppZoom', String(zoomLv)); } catch (e) { /* egal */ } lastLay = ''; layout(); zoomTxt(); } } });
  ui.zoom.addEventListener('pointerdown', (e) => e.stopPropagation());
  zoomTxt();
  ui.view = el('div.pgview', null, ui.clip, ui.zoom, ui.msg, ui.turn, ui.over, el('div.pgwaitvid', { text: 'Bild kommt gleich …' }));
  // Steuerung
  const hold = (b, d) => {
    const up = () => { b.classList.remove('down'); send({ t: 'drive', d: 0 }); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (b.disabled) return; b.classList.add('down'); send({ t: 'drive', d }); try { b.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } });
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  ui.bL = el('button.pgbtn.pgdrive', { 'aria-label': 'Nach links fahren', text: '◀' }); hold(ui.bL, -1);
  ui.bR = el('button.pgbtn.pgdrive', { 'aria-label': 'Nach rechts fahren', text: '▶' }); hold(ui.bR, 1);
  ui.fuel = el('div.pgfuel', null, el('small', { text: 'Sprit' }), el('b'), el('span.pgbar', null, el('i')));
  ui.ang = el('input.pgrange', { type: 'range', min: 0, max: 180, step: 1, 'aria-label': 'Winkel' });
  ui.pow = el('input.pgrange', { type: 'range', min: 10, max: 100, step: 1, 'aria-label': 'Kraft' });
  ui.angV = el('b'); ui.powV = el('b');
  let tA = 0, tP = 0;
  ui.ang.addEventListener('input', () => { touchT.ang = Date.now(); ui.angV.textContent = `${ui.ang.value}°`; clearTimeout(tA); tA = setTimeout(() => send({ t: 'ang', v: +ui.ang.value }), 40); });
  ui.pow.addEventListener('input', () => { touchT.pow = Date.now(); ui.powV.textContent = ui.pow.value; clearTimeout(tP); tP = setTimeout(() => send({ t: 'pow', v: +ui.pow.value }), 40); });
  ui.wep = el('button.pgbtn.pgwep', { on: { click: () => weaponSheet() } }, el('small', { text: 'Waffe' }), el('b'));
  ui.fire = el('button.pgbtn.pgfire', { text: 'Feuer!', on: { click: () => send({ t: 'fire' }) } });
  ui.ex = el('div.pgex');
  ui.dw = el('button.pgbtn.pgsmall', { text: 'Bau-Zwerge', on: { click: () => buildSheet() } });
  ui.end = el('button.pgbtn.pgsmall', { text: 'Zug beenden', on: { click: () => send({ t: 'end' }) } });
  ui.tip = el('p.pgtip');
  const ctrl = el('div.pgctrl', null,
    el('div.pgrow', null, ui.bL, ui.bR, ui.fuel, ui.fire),
    el('div.pgrow.pgsl', null, el('label.pglabr', null, el('span', null, el('small', { text: 'Winkel' }), ui.angV), ui.ang), el('label.pglabr', null, el('span', null, el('small', { text: 'Kraft' }), ui.powV), ui.pow)),
    el('div.pgrow', null, ui.wep, ui.dw, ui.end),
    ui.ex, ui.tip,
    fine ? el('p.pgkeys', { text: 'Tastatur: A/D oder ←/→ fahren · W/S oder ↑/↓ Winkel · Q/E oder Mausrad Kraft · Klick ins Bild zielen · Leertaste Feuer · R Waffe wechseln · 1–5 Extras · B Bauen · Enter Zug beenden' }) : null);
  ui.ctrl = ctrl;
  app.replaceChildren(el('div.pg' + (fine ? '.pgpc' : ''), null, el('header.pgtop', null, ui.players, ui.info, el('small.pgrot', { text: 'Tipp: Handy quer drehen = größeres Bild' })), ui.view, ctrl));
  // Zielen durch Tippen/Klicken ins Bild
  let aimPtr = null;
  const norm = (e) => {   // Punkt im sichtbaren Spielfeld → Anteil am ganzen Bild des Gastgebers
    const r = ui.video.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  new ResizeObserver(layout).observe(ui.view); video.addEventListener('loadedmetadata', layout); video.addEventListener('resize', layout);
  let aimT = 0;
  const aim = (e) => { const p = norm(e); if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return; const now = Date.now(); if (now - aimT < 45) return; aimT = now; send({ t: 'aim', x: p.x, y: p.y }); };
  ui.view.addEventListener('pointerdown', (e) => { if (!mine()) return; e.preventDefault(); aimPtr = e.pointerId; aimT = 0; aim(e); try { ui.view.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } });
  ui.view.addEventListener('pointermove', (e) => { if (aimPtr === e.pointerId) aim(e); });
  const endAim = (e) => { if (aimPtr === e.pointerId) aimPtr = null; };
  ui.view.addEventListener('pointerup', endAim); ui.view.addEventListener('pointercancel', endAim);
  ui.view.addEventListener('wheel', (e) => { if (!mine()) return; e.preventDefault(); setPow(+ui.pow.value + (e.deltaY < 0 ? 2 : -2)); }, { passive: false });
}
const crop = () => (st && st.crop && st.crop[2] > 0.05 && st.crop[3] > 0.05 ? st.crop : [0, 0, 1, 1]);
// nur das Spielfeld zeigen: Bild so groß skalieren und verschieben, dass der Feld-Ausschnitt genau in die Fläche passt
let lastLay = '';
// Zoom: am Handy größer, Bild folgt dem Panzer, der gerade dran ist
let zoomLv = (() => { try { const v = +localStorage.getItem('ppZoom'); if (v) return v; } catch (e) { /* egal */ } return Math.min(innerWidth, innerHeight) < 560 ? 1.5 : 1; })();
function zoomTxt() { if (ui.zoom) ui.zoom.textContent = `Zoom ${String(zoomLv).replace('.', ',')}×`; }
function layout() {
  if (!ui.view || !ui.video) return;
  const W = ui.view.clientWidth, H = ui.view.clientHeight, vw = ui.video.videoWidth || 1280, vh = ui.video.videoHeight || 690, [cx, cy, cw, ch] = crop();
  const on = st && st.pl ? st.pl.find((q) => q[4]) : null, fx = on && on[5] != null ? Math.round(on[5] * 50) / 50 : 0.5, fy = on && on[6] != null ? Math.round(on[6] * 50) / 50 : 0.5;
  const key = [W, H, vw, vh, cx, cy, cw, ch, zoomLv, zoomLv > 1 ? fx : 0, zoomLv > 1 ? fy : 0].join(); if (key === lastLay) return; lastLay = key;
  const K = Math.min(W / (cw * vw), H / (ch * vh)) * zoomLv, fW = cw * vw * K, fH = ch * vh * K, w = Math.min(W, fW), hh = Math.min(H, fH);
  const offX = Math.max(w - fW, Math.min(0, w / 2 - fx * fW)), offY = Math.max(hh - fH, Math.min(0, hh / 2 - fy * fH));
  Object.assign(ui.clip.style, { width: `${w}px`, height: `${hh}px`, left: `${(W - w) / 2}px`, top: `${(H - hh) / 2}px` });
  Object.assign(ui.video.style, { width: `${vw * K}px`, height: `${vh * K}px`, left: `${offX - cx * vw * K}px`, top: `${offY - cy * vh * K}px` });
}
const mine = () => !!(st && st.mine && (st.phase === 'aim' || st.phase === 'place') && !st.over);
function setAng(v) { if (!st) return; v = Math.max(st.lo, Math.min(180 - st.lo, v)); ui.ang.value = v; ui.angV.textContent = `${v}°`; touchT.ang = Date.now(); send({ t: 'ang', v }); }
function setPow(v) { v = Math.max(10, Math.min(100, v)); ui.pow.value = v; ui.powV.textContent = String(v); touchT.pow = Date.now(); send({ t: 'pow', v }); }

function render() {
  if (!st || !ui.ctrl) return;
  layout();
  const my = mine(), now = Date.now();
  ui.players.replaceChildren(...st.pl.map(([n, c, hp, dead, on]) => el('div.pgp' + (on ? '.on' : '') + (dead ? '.dead' : ''), { style: { '--pc': c } }, el('b', { text: n }), el('span.pgbar', null, el('i', { style: { width: `${hp}%`, background: c } })))));
  ui.info.textContent = st.info + (st.timer ? ` · ${st.timer} s` : '');
  ui.msg.textContent = st.msg || ''; ui.msg.hidden = !st.msg;
  ui.over.hidden = !st.over; if (st.over && !ui.over.textContent) ui.over.textContent = 'Spiel vorbei. Warte auf das nächste Spiel …';
  if (!st.over) ui.over.textContent = '';
  if (my && !lastMine) { ui.turn.textContent = 'Du bist dran!'; ui.turn.classList.remove('show'); void ui.turn.offsetWidth; ui.turn.classList.add('show'); try { navigator.vibrate && navigator.vibrate(60); } catch (e) { /* egal */ } }
  lastMine = my;
  ui.ctrl.classList.toggle('off', !my);
  ui.ctrl.style.setProperty('--pc', st.color);
  ui.ang.min = String(st.lo); ui.ang.max = String(180 - st.lo);
  if (now - touchT.ang > 700) { ui.ang.value = String(st.ang); ui.angV.textContent = `${st.ang}°`; }
  if (now - touchT.pow > 700) { ui.pow.value = String(st.pow); ui.powV.textContent = String(st.pow); }
  ui.wep.lastChild.textContent = st.wn;
  const fuelOn = st.fuel !== 0;
  ui.fuel.children[1].textContent = st.fuel < 0 ? '∞' : String(st.fuel);
  ui.fuel.querySelector('i').style.width = `${st.fuel < 0 ? 100 : Math.max(0, Math.min(100, st.fuel / Math.max(1, st.fuelMax) * 100))}%`;
  [ui.ang, ui.pow, ui.fire, ui.wep].forEach((b) => { b.disabled = !my; });
  [ui.bL, ui.bR].forEach((b) => { b.disabled = !my || !fuelOn; });
  ui.dw.disabled = !my || !st.dw; ui.end.hidden = !(my && st.canEnd);
  ui.ex.replaceChildren(...st.ex.map(([n, c, dis], k) => el('button.pgbtn.pgexb', { disabled: !my || dis, title: `${n} (Taste ${k + 1})`, on: { click: () => send({ t: 'ex', k }) } }, el('span', { text: n }), el('em', { text: String(c) }))), ...(st.buy ? [el('button.pgbtn.pgexb', { disabled: !my || st.buy[0] < st.buy[1], title: `Mörser kaufen (${st.buy[1]} Münzen)`, on: { click: () => send({ t: 'buy' }) } }, el('span', { text: `Mörser kaufen (${st.buy[1]})` }), el('em', { text: `${st.buy[0]} M` }))] : []));
  ui.tip.textContent = st.over ? '' : my ? `${st.act ? st.act + '. ' : ''}Ins Bild tippen zum Zielen, dann Feuer!` : `${st.turn} ist dran …`;
  if (!my) closeSheet();
  const wv = $('.pgwaitvid'); if (wv) wv.hidden = !!(ui.video.srcObject && ui.video.videoWidth);
}
setInterval(() => { const wv = $('.pgwaitvid'); if (wv && ui.video) wv.hidden = !!(ui.video.srcObject && ui.video.videoWidth); }, 500);

// Auswahl-Blätter (Waffe, Bauen)
function closeSheet() { const s = $('.pgsheet'); if (s) s.remove(); }
function sheetOf(title, items) {
  closeSheet();
  const sh = el('div.pgsheet', { on: { click: (e) => { if (e.target === sh) closeSheet(); } } }, el('div.pgsheetin', null, el('div.pgsheethead', null, el('b', { text: title }), el('button.pgbtn.pgsmall', { text: 'Schließen', on: { click: closeSheet } })), el('div.pgsheetlist', null, ...items)));
  document.body.append(sh);
}
function weaponSheet() {
  if (!mine()) return;
  sheetOf('Waffe wählen', st.weps.map(([id, n, c]) => el('button.pgbtn.pgitem' + (id === st.w ? '.on' : ''), { disabled: !c, on: { click: () => { send({ t: 'w', id }); closeSheet(); } } }, el('b', { text: n }), el('small', { text: c < 0 ? '∞' : `×${c}` }))));
}
function buildSheet() {
  if (!mine() || !st.dw) return;
  const opt = (kind, n, d) => el('button.pgbtn.pgitem', { on: { click: () => { send({ t: 'dw', kind }); closeSheet(); } } }, el('b', { text: n }), el('small', { text: d }));
  sheetOf('Bau-Zwerge (einmal pro Zug)', [opt('path', 'Weg zur Kiste', 'Ebener Weg, Brücke, Tunnel'), opt('bunker', 'Bunker', 'Eingegraben mit Dach'), opt('wall', 'Schutzwall', 'Mauer zum nächsten Gegner')]);
}

// ---------- Tastatur (PC) ----------
let driveKey = 0;
function onKey(e) {
  if (!st || !ui.ctrl || /INPUT/.test(e.target.tagName) && e.target.type !== 'range') return;
  const down = e.type === 'keydown', c = e.code;
  if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(c)) {
    e.preventDefault(); const d = c === 'KeyA' || c === 'ArrowLeft' ? -1 : 1;
    if (down && !e.repeat && mine()) { driveKey = d; send({ t: 'drive', d }); } else if (!down && driveKey === d) { driveKey = 0; send({ t: 'drive', d: 0 }); }
    return;
  }
  if (!down || !mine()) return;
  const stp = e.shiftKey ? 5 : 1;
  if (c === 'KeyW' || c === 'ArrowUp') { e.preventDefault(); setAng(+ui.ang.value + stp); }
  else if (c === 'KeyS' || c === 'ArrowDown') { e.preventDefault(); setAng(+ui.ang.value - stp); }
  else if (c === 'KeyE') setPow(+ui.pow.value + stp);
  else if (c === 'KeyQ') setPow(+ui.pow.value - stp);
  else if (c === 'Space') { e.preventDefault(); if (!e.repeat) send({ t: 'fire' }); }
  else if (c === 'Enter') send({ t: 'end' });
  else if (c === 'KeyB') buildSheet();
  else if (c === 'KeyR') { const av = st.weps.filter((w) => w[2]); const i = av.findIndex((w) => w[0] === st.w); if (av.length) send({ t: 'w', id: av[(i + 1) % av.length][0] }); }
  else if (/^Digit[1-5]$/.test(c)) send({ t: 'ex', k: +c.slice(5) - 1 });
}
document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKey);
window.addEventListener('blur', () => { if (driveKey) { driveKey = 0; send({ t: 'drive', d: 0 }); } });

joinScreen();
window.addEventListener('pagehide', () => { if (link) link.close(); });   // Tab zu: Gastgeber sofort Bescheid geben
