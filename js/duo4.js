// Duo-Paket 4: Hürdenlauf, Farbe erobern, Kniffel – zu zweit an einem Gerät, im Papier-Look.
import { h } from './ui.js';
import { isDark, inkOf, paper, pline, pcirc, shade } from './sketch.js';
import { arena, onPointer, label, banner, cdText, clamp } from './duo1.js';

const muted = (dark) => (dark ? '#aab' : '#556');
const hitIn = (hit, px, py) => hit.filter((q) => px >= q.X && px <= q.X + q.W && py >= q.Y && py <= q.Y + q.H);

// ---------- Hürdenlauf ----------
// Zwei Bahnen übereinander. „Laufen“ schnell tippen = schneller, „Springen“ rechtzeitig vor der Hürde.
// Gegen eine Hürde laufen = stolpern (langsam). 300 m, wer zuerst im Ziel ist, gewinnt.
export function huerdenlauf(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], LEN = 300, HUR = [40, 75, 108, 140, 170, 202, 232, 260];
  const R = P.map(() => ({ x: 0, v: 0, y: 0, vy: 0, stumble: 0, fin: 0, hits: 0, leg: 0 }));
  let t = 0, win = null, endT = 0, hit = [];
  const run = (i) => { const r = R[i]; if (t < 3 || r.fin) return; r.v = Math.min(11, r.v + (r.stumble > 0 ? 0.25 : 0.9)); };
  const jump = (i) => { const r = R[i]; if (t < 3 || r.fin || r.y > 0.01 || r.stumble > 0) return; r.vy = 5.2; };
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark); hit = [];
    const laneH = Math.max(60, (ch - 150) / 2), view = 40;   // Meter im Bild
    [0, 1].forEach((i) => {
      const r = R[i], y0 = 40 + i * (laneH + 10), gy = y0 + laneH - 24, cam = r.x - 8, sc = cw / view;
      x.fillStyle = shade(P[i].color, dark ? -0.6 : 0.85); x.fillRect(0, y0, cw, laneH);
      x.strokeStyle = ink; x.lineWidth = 2; pline(x, 0, gy, cw, gy, 3 + i);
      for (let m = Math.ceil(cam / 10) * 10; m < cam + view; m += 10) { const sx = (m - cam) * sc; x.strokeStyle = 'rgba(0,0,0,.15)'; x.beginPath(); x.moveTo(sx, gy); x.lineTo(sx, gy + 18); x.stroke(); label(x, `${m} m`, sx + 4, gy + 12, 11, muted(dark), 'left'); }
      for (const hx of HUR) { if (hx < cam - 2 || hx > cam + view) continue; const sx = (hx - cam) * sc; x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.moveTo(sx - 10, gy); x.lineTo(sx - 10, gy - 30); x.moveTo(sx + 10, gy); x.lineTo(sx + 10, gy - 30); x.stroke(); x.fillStyle = '#d2453a'; x.fillRect(sx - 14, gy - 34, 28, 6); }
      if (LEN >= cam && LEN <= cam + view) { const sx = (LEN - cam) * sc; for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? ink : (dark ? '#fff' : '#fff'); x.fillRect(sx, gy - laneH + 30 + k * ((laneH - 30) / 6), 8, (laneH - 30) / 6); } }
      // Läufer
      const rx = (r.x - cam) * sc, ry = gy - r.y * 22, sw = Math.sin(r.leg) * (r.y > 0 ? 0.3 : 1);
      x.save(); x.translate(rx, ry); x.rotate(r.stumble > 0 ? 0.6 : Math.min(0.3, r.v * 0.03));
      x.strokeStyle = P[i].color; x.lineWidth = 4; x.lineCap = 'round';
      pcirc(x, 0, -46, 9, 7 + i); x.stroke(); x.beginPath(); x.moveTo(0, -37); x.lineTo(0, -16); x.moveTo(0, -16); x.lineTo(sw * 12, 0); x.moveTo(0, -16); x.lineTo(-sw * 12, 0); x.moveTo(0, -30); x.lineTo(-sw * 12, -20); x.moveTo(0, -30); x.lineTo(sw * 12, -22); x.stroke();
      x.restore();
      label(x, `${P[i].name}  ${Math.min(LEN, Math.round(r.x))} m${r.fin ? ' · im Ziel!' : r.stumble > 0 ? ' · gestolpert' : ''}`, 12, y0 + 16, 16, P[i].color, 'left');
    });
    // Knöpfe: Spieler 1 links unten, Spieler 2 rechts unten
    const bw = Math.min(150, cw * 0.16), by = ch - 92;
    [0, 1].forEach((i) => {
      const base = i ? cw - 2 * bw - 30 : 20;
      [['Laufen', () => run(i)], ['Springen', () => jump(i)]].forEach(([txt, on], k) => {
        const X = base + k * (bw + 10);
        x.fillStyle = shade(P[i].color, dark ? -0.35 : 0.7); x.fillRect(X, by, bw, 76); x.strokeStyle = P[i].color; x.lineWidth = 3; x.strokeRect(X, by, bw, 76);
        label(x, txt, X + bw / 2, by + 38, 20, ink); hit.push({ X, Y: by, W: bw, H: 76, on });
      });
    });
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (win !== null) banner(x, cw, ch, win === 2 ? 'Gleichzeitig!' : `${P[win].name} gewinnt!`, win === 2 ? ink : P[win].color, dark);
  };
  const step = (dt) => {
    t += dt;
    if (win !== null) return (endT += dt) > 2.2 ? { w: win === 2 ? null : win, detail: R.map((r, i) => `${P[i].name} ${r.fin ? r.fin.toFixed(2).replace('.', ',') + ' s' : '–'} (${r.hits} Hürden gerissen)`).join(' · ') } : false;
    if (t < 3) return false;
    R.forEach((r) => {
      if (r.fin) return;
      r.stumble = Math.max(0, r.stumble - dt);
      r.v = Math.max(0, r.v - dt * 2.2);
      const old = r.x; r.x += r.v * dt; r.leg += r.v * dt * 1.6;
      if (r.y > 0 || r.vy > 0) { r.y += r.vy * dt; r.vy -= 14 * dt; if (r.y <= 0) { r.y = 0; r.vy = 0; } }
      for (const hx of HUR) if (old < hx && r.x >= hx && r.y < 0.5) { r.stumble = 0.8; r.v *= 0.25; r.hits++; }
      if (r.x >= LEN) r.fin = t - 3;
    });
    if (R[0].fin || R[1].fin) win = R[0].fin && R[1].fin && Math.abs(R[0].fin - R[1].fin) < 0.01 ? 2 : R[0].fin && (!R[1].fin || R[0].fin < R[1].fin) ? 0 : 1;
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py) => { if (k === 'down') hitIn(hit, px, py).forEach((q) => q.on()); });
  return p;
}

// ---------- Farbe erobern ----------
// Von oben. Jeder fährt mit seiner Farbrolle und färbt Felder ein. Steuern mit den vier Pfeilen auf seiner Seite.
// Blitz = kurz schneller, Bombe = färbt einen Kreis. 60 s, wer mehr Felder hat, gewinnt.
export function farbeErobern(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], GW = 28, GH = 16, DUR = 60;
  const grid = new Int8Array(GW * GH).fill(-1);
  const pl = [{ x: 3, y: 8, dx: 1, dy: 0, nx: 1, ny: 0, fast: 0, mv: 0 }, { x: GW - 4, y: 7, dx: -1, dy: 0, nx: -1, ny: 0, fast: 0, mv: 0 }];
  const items = [];
  let t = 0, done = false, endT = 0, hit = [], nextItem = 3;
  const count = (i) => grid.reduce((a, v) => a + (v === i), 0);
  const paint = (cx, cy, i, r = 0) => { for (let y = cy - r; y <= cy + r; y++) for (let x2 = cx - r; x2 <= cx + r; x2++) if (x2 >= 0 && y >= 0 && x2 < GW && y < GH && (x2 - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.5) grid[y * GW + x2] = i; };
  pl.forEach((p, i) => paint(p.x, p.y, i, 1));
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark); hit = [];
    const cs = Math.max(6, Math.min((cw - 20) / GW, (ch - 170) / GH)), ox = (cw - GW * cs) / 2, oy = 44;
    for (let y = 0; y < GH; y++) for (let x2 = 0; x2 < GW; x2++) {
      const v = grid[y * GW + x2];
      x.fillStyle = v < 0 ? (dark ? '#232835' : '#f6f3ea') : shade(P[v].color, dark ? -0.1 : 0.15);
      x.fillRect(ox + x2 * cs + 1, oy + y * cs + 1, cs - 2, cs - 2);
    }
    for (const it of items) { const ix = ox + (it.x + 0.5) * cs, iy = oy + (it.y + 0.5) * cs; label(x, it.k === 'bolt' ? '⚡' : '💣', ix, iy, cs * 0.8, ink); }
    pl.forEach((p, i) => {
      const px = ox + (p.x + 0.5 + p.dx * p.mv) * cs, py = oy + (p.y + 0.5 + p.dy * p.mv) * cs;
      x.fillStyle = P[i].color; pcirc(x, px, py, cs * 0.45, 3 + i); x.fill(); x.strokeStyle = ink; x.lineWidth = 2.5; x.stroke();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(px + p.dx * cs * 0.2, py + p.dy * cs * 0.2, cs * 0.12, 0, Math.PI * 2); x.fill();
      if (p.fast > 0) { x.strokeStyle = '#f2b632'; x.lineWidth = 3; x.beginPath(); x.arc(px, py, cs * 0.6, 0, Math.PI * 2); x.stroke(); }
    });
    const n0 = count(0), n1 = count(1), tot = GW * GH;
    label(x, `${P[0].name} ${Math.round(n0 / tot * 100)} %`, 20, 22, 18, P[0].color, 'left'); label(x, `${Math.round(n1 / tot * 100)} % ${P[1].name}`, cw - 20, 22, 18, P[1].color, 'right');
    if (!done && t > 3) label(x, `${Math.max(0, Math.ceil(DUR - (t - 3)))} s`, cw / 2, 22, 18, ink);
    // Steuerkreuze
    const bs = Math.max(30, Math.min(56, (ch - oy - GH * cs - 20) / 2)), by = ch - bs * 2 - 10;
    [0, 1].forEach((i) => {
      const cx = i ? cw - bs * 2 - 20 : bs * 2 + 20;
      [[0, -1, '▲'], [0, 1, '▼'], [-1, 0, '◀'], [1, 0, '▶']].forEach(([dx, dy, s]) => {
        const X = cx + dx * bs * 1.05 - bs / 2, Y = by + bs / 2 + dy * bs * 0.75 - bs / 2;
        x.fillStyle = shade(P[i].color, dark ? -0.35 : 0.7); x.fillRect(X, Y, bs, bs * 0.9); x.strokeStyle = P[i].color; x.lineWidth = 2; x.strokeRect(X, Y, bs, bs * 0.9);
        label(x, s, X + bs / 2, Y + bs * 0.45, bs * 0.4, ink);
        hit.push({ X, Y, W: bs, H: bs * 0.9, on: () => { pl[i].nx = dx; pl[i].ny = dy; } });
      });
    });
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (done) banner(x, cw, ch, n0 === n1 ? 'Unentschieden!' : `${P[n0 > n1 ? 0 : 1].name} gewinnt!`, n0 === n1 ? ink : P[n0 > n1 ? 0 : 1].color, dark);
  };
  const step = (dt) => {
    t += dt;
    if (done) return (endT += dt) > 2.4 ? { w: count(0) > count(1) ? 0 : count(1) > count(0) ? 1 : null, detail: `${P[0].name} ${count(0)} · ${P[1].name} ${count(1)} Felder` } : false;
    if (t < 3) return false;
    nextItem -= dt; if (nextItem <= 0) { nextItem = 4 + Math.random() * 3; if (items.length < 3) items.push({ k: Math.random() < 0.5 ? 'bolt' : 'bomb', x: Math.floor(Math.random() * GW), y: Math.floor(Math.random() * GH) }); }
    pl.forEach((p, i) => {
      p.fast = Math.max(0, p.fast - dt);
      p.mv += dt * (p.fast > 0 ? 9 : 5.5);
      while (p.mv >= 1) {
        p.mv -= 1; p.x = clamp(p.x + p.dx, 0, GW - 1); p.y = clamp(p.y + p.dy, 0, GH - 1); paint(p.x, p.y, i);
        const k = items.findIndex((it) => it.x === p.x && it.y === p.y);
        if (k >= 0) { const it = items.splice(k, 1)[0]; if (it.k === 'bolt') p.fast = 3; else paint(p.x, p.y, i, 3); }
        p.dx = p.nx; p.dy = p.ny;
        const nx = p.x + p.dx, ny = p.y + p.dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) p.mv = 0;
      }
    });
    if (t - 3 >= DUR) done = true;
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py) => { if (k === 'down') hitIn(hit, px, py).forEach((q) => q.on()); });
  return p;
}

// ---------- Kniffel ----------
// Klassische Regeln: 5 Würfel, bis zu 3 Würfe pro Zug, Würfel antippen = behalten. 13 Felder, Bonus 35 ab 63 oben.
const CATS = [
  ['1', 'Einser', (d) => sumOf(d, 1)], ['2', 'Zweier', (d) => sumOf(d, 2)], ['3', 'Dreier', (d) => sumOf(d, 3)],
  ['4', 'Vierer', (d) => sumOf(d, 4)], ['5', 'Fünfer', (d) => sumOf(d, 5)], ['6', 'Sechser', (d) => sumOf(d, 6)],
  ['3p', 'Dreierpasch', (d) => (maxSame(d) >= 3 ? sum(d) : 0)], ['4p', 'Viererpasch', (d) => (maxSame(d) >= 4 ? sum(d) : 0)],
  ['fh', 'Full House', (d) => { const c = counts(d).filter(Boolean).sort(); return c.length === 2 && c[0] === 2 && c[1] === 3 ? 25 : 0; }],
  ['ks', 'Kleine Straße', (d) => (straight(d) >= 4 ? 30 : 0)], ['gs', 'Große Straße', (d) => (straight(d) >= 5 ? 40 : 0)],
  ['k', 'Kniffel', (d) => (maxSame(d) === 5 ? 50 : 0)], ['ch', 'Chance', (d) => sum(d)],
];
const sum = (d) => d.reduce((a, b) => a + b, 0);
const sumOf = (d, n) => d.filter((v) => v === n).length * n;
const counts = (d) => { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach((v) => c[v]++); return c; };
const maxSame = (d) => Math.max(...counts(d));
const straight = (d) => { const s = new Set(d); let best = 0, run = 0; for (let v = 1; v <= 6; v++) { run = s.has(v) ? run + 1 : 0; best = Math.max(best, run); } return best; };
export const kniffelScore = (key, d) => CATS.find((c) => c[0] === key)[2](d);
const upper = (sc) => ['1', '2', '3', '4', '5', '6'].reduce((a, k) => a + (sc[k] ?? 0), 0);
const total = (sc) => Object.values(sc).reduce((a, b) => a + b, 0) + (upper(sc) >= 63 ? 35 : 0);

function kniffelCss() {
  if (document.getElementById('knCss')) return;
  const s = h('style', { id: 'knCss' });
  s.textContent = `
.kn{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,420px);gap:16px;padding:14px;overflow:auto}
.kndice{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}
.knrow{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
.knd{width:clamp(58px,9vmin,84px);aspect-ratio:1;border-radius:16px;border:3px solid var(--ink);background:var(--surface);display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);padding:9px;gap:2px;transition:transform .15s}
.knd.hold{border-color:var(--pc);background:color-mix(in srgb,var(--pc) 18%,var(--surface));transform:translateY(-6px)}
.knd.roll{animation:knroll .45s}
@keyframes knroll{0%{transform:rotate(0) scale(1)}50%{transform:rotate(200deg) scale(.85)}100%{transform:rotate(360deg) scale(1)}}
.knd i{border-radius:50%;background:var(--ink);width:72%;height:72%;margin:auto;visibility:hidden}
.knd i.on{visibility:visible}
.knturn{font-size:20px;font-weight:800;text-align:center}
.knhint{color:var(--muted);font-size:14px;text-align:center}
.kntab{border-collapse:collapse;width:100%;font-size:15px;background:var(--surface);border-radius:14px;overflow:hidden}
.kntab th,.kntab td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:right}
.kntab th:first-child,.kntab td:first-child{text-align:left}
.kntab td.pick{cursor:pointer;color:var(--muted);font-style:italic}
.kntab td.pick:hover,.kntab td.pick:active{background:color-mix(in srgb,var(--pc) 20%,transparent);color:var(--ink)}
.kntab tr.sum td{font-weight:800}
@media (max-width:760px){.kn{grid-template-columns:1fr}}
`;
  document.head.append(s);
}
export function kniffel(fx, A, B) {
  kniffelCss();
  const P = [A, B], sc = [{}, {}];
  return new Promise((resolve) => {
    let cur = 0, dice = [1, 2, 3, 4, 5], hold = [false, false, false, false, false], rolls = 0;
    // Geheim-Glück: Taste ^ (oder lange auf „… ist dran“ drücken) schaltet für den, der gerade dran ist, Glück an/aus
    const luck = [false, false];
    const toggleLuck = () => { luck[cur] = !luck[cur]; if (navigator.vibrate) navigator.vibrate(luck[cur] ? [10, 40, 10] : 10); render(); };
    const onKey = (e) => { if (e.key === '^' || e.code === 'Backquote' || (e.key === 'Dead' && e.code === 'Backquote')) toggleLuck(); };
    document.addEventListener('keydown', onKey); fx.signal.addEventListener('abort', () => document.removeEventListener('keydown', onKey), { once: true });
    const luckyRoll = () => {
      const base = dice.filter((_, i) => hold[i] && rolls > 0), pool = base.length ? base : dice, cnt = {};
      pool.forEach((v) => { cnt[v] = (cnt[v] || 0) + 1; });
      const target = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || b - a)[0];
      for (let i = 0; i < 5; i++) if (!hold[i] || rolls === 0) dice[i] = Math.random() < (rolls === 0 ? 0.4 : 0.6) ? target : 1 + Math.floor(Math.random() * 6);
    };
    const wrap = h('div.kn');
    fx.stage.replaceChildren(wrap);
    fx.signal.addEventListener('abort', () => resolve(null), { once: true });
    const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
    function render(anim) {
      const p = P[cur]; wrap.style.setProperty('--pc', p.color);
      const dl = h('div.knrow', null, ...dice.map((v, i) => h('div.knd' + (hold[i] ? '.hold' : '') + (anim && !hold[i] ? '.roll' : ''), { on: { click: () => { if (rolls > 0 && rolls < 3) { hold[i] = !hold[i]; render(); } } } },
        ...Array.from({ length: 9 }, (_, k) => h('i' + (rolls > 0 && PIPS[v].includes(k) ? '.on' : ''))))));
      const rollB = h('button.btn.primary', { text: rolls === 0 ? 'Würfeln' : rolls < 3 ? `Nochmal würfeln (${3 - rolls} übrig)` : 'Keine Würfe mehr – Feld wählen', disabled: rolls >= 3, on: { click: () => {
        if (luck[cur]) luckyRoll(); else for (let i = 0; i < 5; i++) if (!hold[i] || rolls === 0) dice[i] = 1 + Math.floor(Math.random() * 6);
        if (rolls === 0) hold = [false, false, false, false, false];
        rolls++; render(true);
      } } });
      const turnEl = h('div.knturn', { style: { color: p.color }, text: `${p.name} ist dran${luck[cur] ? ' ·' : ''}` });   // der Punkt verrät nur dem Eingeweihten das Glück
      let lp = 0; turnEl.addEventListener('pointerdown', () => { lp = setTimeout(toggleLuck, 700); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => turnEl.addEventListener(ev, () => clearTimeout(lp)));
      const left = h('div.kndice', null, turnEl, dl, rollB,
        h('p.knhint', { text: rolls === 0 ? 'Würfeln, dann Würfel antippen zum Behalten.' : 'Würfel antippen = behalten. Rechts ein Feld antippen = eintragen.' }));
      const tab = h('table.kntab', null, h('tr', null, h('th', { text: '' }), ...P.map((q) => h('th', { style: { color: q.color }, text: q.name }))));
      const row = ([key, name, fn]) => h('tr', null, h('td', { text: name }), ...P.map((q, i) => {
        const v = sc[i][key];
        if (v != null) return h('td', { text: String(v) });
        if (i === cur && rolls > 0) return h('td.pick', { text: String(fn(dice)), on: { click: () => { sc[i][key] = fn(dice); next(); } } });
        return h('td', { text: '' });
      }));
      CATS.slice(0, 6).forEach((c) => tab.append(row(c)));
      tab.append(h('tr.sum', null, h('td', { text: 'Bonus (ab 63)' }), ...P.map((q, i) => h('td', { text: upper(sc[i]) >= 63 ? '35' : `${upper(sc[i])}/63` }))));
      CATS.slice(6).forEach((c) => tab.append(row(c)));
      tab.append(h('tr.sum', null, h('td', { text: 'Gesamt' }), ...P.map((q, i) => h('td', { text: String(total(sc[i])) }))));
      wrap.replaceChildren(left, tab);
    }
    function next() {
      rolls = 0; hold = [false, false, false, false, false];
      if (Object.keys(sc[0]).length === CATS.length && Object.keys(sc[1]).length === CATS.length) {
        const a = total(sc[0]), b = total(sc[1]);
        render();
        setTimeout(() => resolve({ w: a > b ? 0 : b > a ? 1 : null, detail: `${P[0].name} ${a} · ${P[1].name} ${b} Punkte` }), 900);
        return;
      }
      cur = 1 - cur; render();
    }
    render();
  });
}
