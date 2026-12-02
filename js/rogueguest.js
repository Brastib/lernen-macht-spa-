// Kartenkrieg online: Gast-Ansicht (wird von js/netguest.js geladen, sobald der Gastgeber einen Kartenkrieg startet).
// Zeigt das Spielfeld als Video, eigene Anzeige oben, zwei Touch-Sticks (Fahren/Springen, Zielen/Feuern)
// bzw. Tastatur + Maus am PC, und die Kartenwahl auf dem eigenen Gerät.
import { CARD, CATS, RARE } from './rogcards.js';

export function rogueGuest({ app, el, send, stream }) {
  const fine = matchMedia('(pointer: fine)').matches;
  let st = null, done = '', ended = false;
  const ui = {};
  const video = el('video.rgvideo', { autoplay: true, muted: true, playsinline: true });
  video.muted = true;
  const setStream = (s) => { if (s && video.srcObject !== s) { video.srcObject = s; video.play().catch(() => {}); } };
  setStream(stream);
  ui.hud = el('div.rghud');
  ui.info = el('small.rginfo');
  ui.deckBtn = el('button.pgbtn.pgsmall.rgdeckbtn', { text: 'Meine Karten', on: { click: () => deckSheet() } });
  ui.ban = el('div.rgban', { hidden: true });
  ui.wait = el('div.rgwait', { hidden: true, text: 'Bild kommt gleich …' });
  ui.layer = el('div.rglayer');
  ui.box = el('div.rgbox', null, video);
  ui.view = el('div.rgview', null, ui.box, ui.ban, ui.wait);
  // Sticks (Touch)
  const stick = (cls, label) => { const knob = el('i'); const s = el('div.rgstick.' + cls, null, el('span', { text: label }), knob); s.knob = knob; return s; };
  ui.sL = stick('rgl', 'Fahren · hoch = Sprung');
  ui.sR = stick('rgr', 'Zielen · außen = Feuer');
  const root = el('div.rg' + (fine ? '.rgpc' : ''), null, el('header.rgtop', null, ui.hud, el('div.rgtopr', null, ui.info, ui.deckBtn)), ui.view, ui.sL, ui.sR, ui.layer,
    fine ? el('p.rgkeys', { text: 'A/D fahren · W oder Leertaste springen · Maus zielen · Klick oder S schießen · Q/E Rohr drehen' }) : null);
  app.replaceChildren(root);

  // ---------- Bild einpassen (Seitenverhältnis des Spielfelds) ----------
  function layout() {
    const W = ui.view.clientWidth, H = ui.view.clientHeight, vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const k = Math.min(W / vw, H / vh), w = vw * k, hh = vh * k;
    Object.assign(ui.box.style, { width: `${w}px`, height: `${hh}px`, left: `${(W - w) / 2}px`, top: `${(H - hh) / 2}px` });
  }
  new ResizeObserver(layout).observe(ui.view); video.addEventListener('loadedmetadata', layout); video.addEventListener('resize', layout);
  const vidTick = setInterval(() => { ui.wait.hidden = !!(video.srcObject && video.videoWidth); }, 500);

  // ---------- Eingaben ----------
  const inp = { d: 0, j: 0, f: 0, r: 0, a: null, p: null };
  let lastSent = '', sendT = 0, pend = 0;
  function push() {
    const now = Date.now();
    const m = { t: 'in', d: Math.round(inp.d * 100) / 100, j: inp.j ? 1 : 0, f: inp.f ? 1 : 0, r: inp.r, a: inp.a == null ? null : Math.round(inp.a), p: inp.p ? [Math.round(inp.p[0] * 1000) / 1000, Math.round(inp.p[1] * 1000) / 1000] : null };
    const j = JSON.stringify(m);
    if (j === lastSent && now - sendT < 600) return;
    if (now - sendT < 33) { if (!pend) pend = setTimeout(() => { pend = 0; push(); }, 34); return; }
    lastSent = j; sendT = now; send(m);
  }
  const pushT = setInterval(push, 300);   // gleicher Stand ab und zu nochmal (falls etwas verloren ging)
  const keys = new Set();
  function fromKeys() {
    const K = (...c) => c.some((k) => keys.has(k));
    inp.d = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0);
    inp.j = K('KeyW', 'ArrowUp', 'Space') || touchJ;
    inp.f = K('KeyS', 'ArrowDown', 'Enter') || mouseDown || touchF;
    inp.r = (K('KeyQ') ? 1 : 0) - (K('KeyE') ? 1 : 0);
    if (touchD != null) inp.d = touchD;
    push();
  }
  let mouseDown = false, touchJ = false, touchF = false, touchD = null;
  const onKey = (e) => {
    if (!st || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (pickKey && e.type === 'keydown') { pickKey(e); return; }
    if (!/^(Key[WASDQE]|Arrow\w+|Space|Enter)$/.test(e.code)) return;
    e.preventDefault();
    if (e.type === 'keydown') keys.add(e.code); else keys.delete(e.code);
    fromKeys();
  };
  document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKey);
  window.addEventListener('blur', () => { keys.clear(); mouseDown = false; fromKeys(); });
  // Maus: Zielen auf den Punkt im Bild
  const norm = (e) => { const r = ui.box.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
  ui.view.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; inp.p = norm(e); inp.a = null; push(); });
  ui.view.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; e.preventDefault(); inp.p = norm(e); inp.a = null; mouseDown = e.button === 0; fromKeys(); });
  const mUp = (e) => { if (e.pointerType === 'mouse' && mouseDown) { mouseDown = false; fromKeys(); } };
  window.addEventListener('pointerup', mUp);
  ui.view.addEventListener('contextmenu', (e) => e.preventDefault());
  // Touch-Sticks
  function bindStick(s, onMove, onEnd) {
    let id = null;
    const at = (e) => {
      const r = s.getBoundingClientRect(), R = r.width / 2;
      let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const d = Math.hypot(dx, dy);
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      s.knob.style.transform = `translate(${dx}px, ${dy}px)`; onMove(dx / R, dy / R);
    };
    s.addEventListener('pointerdown', (e) => { if (id != null) return; e.preventDefault(); id = e.pointerId; s.classList.add('on'); try { s.setPointerCapture(id); } catch (er) { /* egal */ } at(e); });
    s.addEventListener('pointermove', (e) => { if (e.pointerId === id) at(e); });
    const end = (e) => { if (e.pointerId !== id) return; id = null; s.classList.remove('on'); s.knob.style.transform = ''; onEnd(); };
    s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end); s.addEventListener('lostpointercapture', end);
    s.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  bindStick(ui.sL, (dx, dy) => { touchD = Math.abs(dx) > 0.2 ? Math.max(-1, Math.min(1, dx * 1.4)) : 0; touchJ = dy < -0.5; fromKeys(); }, () => { touchD = null; touchJ = false; fromKeys(); });
  bindStick(ui.sR, (dx, dy) => { const d = Math.hypot(dx, dy); if (d > 0.15) { inp.a = Math.atan2(-dy, dx) * 180 / Math.PI; inp.p = null; } touchF = d > 0.55; fromKeys(); }, () => { touchF = false; fromKeys(); });

  // ---------- Anzeige ----------
  const catOf = (c) => CATS[c.cat] || { name: '', col: '#4f7cff' };
  function cardEl(c, k, onClick) {
    const cat = catOf(c);
    return el('button.rgcard.r' + c.rar, { style: { '--c': cat.col, '--d': `${k * 70}ms` }, on: { click: onClick } },
      el('span.rgcardtop', null, el('i', { text: cat.name }), el('em', { text: (RARE[c.rar] || {}).name || '' })),
      el('b.rgcardname', { text: c.name }), el('span.rgcardd', { text: c.d }),
      el('span.rgcardstats', null, ...c.up.map((s) => el('span.up', { text: s })), ...c.down.map((s) => el('span.down', { text: s }))),
      el('span.rgcardk', { text: String(k + 1) }));
  }
  let pickKey = null, shown = '';
  function overlay() {
    const me = st.me >= 0 ? st.pl[st.me] : null;
    // Karten wählen
    if (st.hand && st.hand.join() !== done) {
      const key = 'hand:' + st.hand.join(); if (shown === key) return; shown = key;
      const hand = st.hand.map((id) => CARD[id]).filter(Boolean);
      let sel = 2;
      const cards = hand.map((c, k) => cardEl(c, k, () => choose(k)));
      const mark = () => cards.forEach((c, k) => c.classList.toggle('sel', k === sel));
      const choose = (k) => { done = st.hand.join(); pickKey = null; send({ t: 'pick', k }); cards[k].classList.add('took'); setTimeout(() => { shown = ''; overlay(); }, 380); try { navigator.vibrate && navigator.vibrate(30); } catch (e) { /* egal */ } };
      ui.layer.replaceChildren(el('div.rgpick', null,
        el('div.rgpickhead', null, el('i.rgdot', { style: { background: me ? me[1] : '#fff' } }), el('b', { text: 'Wähle eine Karte' }), el('small', { text: `${st.won ? 'Runde gewonnen' : 'Runde verloren'} · ${st.cards.length} Karten im Deck` })),
        el('div.rgcards', null, ...cards),
        el('small.rgpickhint', { text: fine ? 'Klicken oder Tasten 1–5' : 'Tippen zum Nehmen · seitlich wischen für mehr' })));
      mark();
      pickKey = (e) => {
        if (/^Digit[1-5]$/.test(e.code)) choose(+e.code.slice(5) - 1);
        else if (/ArrowLeft|KeyA/.test(e.code)) { sel = (sel + 4) % 5; mark(); }
        else if (/ArrowRight|KeyD/.test(e.code)) { sel = (sel + 1) % 5; mark(); }
        else if (/Enter|Space/.test(e.code)) { e.preventDefault(); choose(sel); }
      };
      return;
    }
    pickKey = null;
    if (st.res) {   // Ergebnis
      const key = 'res:' + JSON.stringify(st.res); if (shown === key) return; shown = key;
      ui.layer.replaceChildren(el('div.rgres', null, el('b.rgrestitle', { text: st.res.t }),
        el('div.rgrestable', null, ...st.res.rows.map(([n, c, w, k, d, cards], i) => el('div.rgresrow' + (i === 0 ? '.top' : ''), null,
          el('span.rgplace', { text: String(i + 1) }), el('i.rgdot', { style: { background: c } }),
          el('span.rgresname', null, el('b', { text: n }), el('small', { text: `${w} Siege · ${k} Abschüsse · ${d} Schaden` }), deckChips(cards))))),
        el('small.rgnote', { text: 'Der Gastgeber entscheidet, ob ihr nochmal spielt.' })));
      return;
    }
    if (st.ph === 'pick') {
      const txt = st.wait && st.wait.length ? `Warte auf ${st.wait.join(', ')} …` : 'Die anderen wählen Karten …';
      const key = 'wait:' + txt; if (shown === key) return; shown = key;
      ui.layer.replaceChildren(el('div.rgmsg', null, el('b', { text: 'Kartenwahl' }), el('span', { text: txt }), el('div.pgdots', null, el('i'), el('i'), el('i'))));
      return;
    }
    if (st.pause) { const key = 'pause'; if (shown === key) return; shown = key; ui.layer.replaceChildren(el('div.rgmsg', null, el('b', { text: 'Pause' }), el('span', { text: 'Der Gastgeber hat pausiert.' }))); return; }
    if (shown) { shown = ''; ui.layer.replaceChildren(); }
  }
  const deckChips = (ids) => el('span.rgdeck', null, ...(ids && ids.length ? ids.map((id) => CARD[id]).filter(Boolean).map((c) => el('em', { style: { '--c': catOf(c).col }, text: c.name })) : [el('small', { text: 'nur Standardkanone' })]));
  function deckSheet() {
    if (!st) return;
    const old = document.querySelector('.rgsheet'); if (old) { old.remove(); return; }
    const cards = (st.cards || []).map((id) => CARD[id]).filter(Boolean);
    const sh = el('div.rgsheet', { on: { click: (e) => { if (e.target === sh) sh.remove(); } } }, el('div.rgsheetin', null,
      el('div.rgsheethead', null, el('b', { text: `Meine Karten (${cards.length})` }), el('button.pgbtn.pgsmall', { text: 'Schließen', on: { click: () => sh.remove() } })),
      cards.length ? el('div.rgsheetlist', null, ...cards.map((c) => el('div.rgline', { style: { '--c': catOf(c).col } }, el('b', { text: c.name }), el('small', { text: c.d })))) : el('p.rgnote', { text: 'Noch keine Karten. Nach jeder Runde kommt eine dazu.' })));
    document.body.append(sh);
  }
  function hud() {
    const key = JSON.stringify([st.pl, st.me]);
    if (hud.k !== key) {
      hud.k = key;
      ui.hud.replaceChildren(...st.pl.map(([n, c, w, hp, dead], i) => el('div.rgp' + (i === st.me ? '.me' : '') + (dead ? '.dead' : ''), { style: { '--pc': c } },
        el('span.rgpn', null, el('b', { text: n }), el('em', { text: String(w) })), el('span.rgbar', null, el('i', { style: { width: `${hp}%` } })))));
    }
    ui.info.textContent = `Runde ${st.r}${st.tg ? ` · Ziel ${st.tg} Siege` : ' · endlos'}`;
    ui.deckBtn.textContent = `Meine Karten (${(st.cards || []).length})`;
    const b = st.ph === 'count' && st.cd ? String(st.cd) : st.ban;
    ui.ban.hidden = !b; if (b && ui.ban.textContent !== b) { ui.ban.textContent = b; ui.ban.style.color = st.bc || ''; ui.ban.classList.toggle('long', b.length > 8); ui.ban.classList.remove('pop'); void ui.ban.offsetWidth; ui.ban.classList.add('pop'); }
    root.style.setProperty('--pc', st.me >= 0 ? st.pl[st.me][1] : '#4f7cff');
    root.classList.toggle('play', st.ph === 'play' || st.ph === 'count' || st.ph === 'end');
  }
  return {
    update(m) {
      if (ended) return;
      st = m;
      if (m.over && !m.res) { this.close(); return 'over'; }
      if (st.hand == null) done = '';
      hud(); overlay();
    },
    stream: setStream,
    close() {
      ended = true; clearInterval(vidTick); clearInterval(pushT); clearTimeout(pend); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey); window.removeEventListener('pointerup', mUp);
      const s = document.querySelector('.rgsheet'); if (s) s.remove();
    },
  };
}
