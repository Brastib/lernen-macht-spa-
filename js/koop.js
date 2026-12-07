// Koop-Spiele: zusammen statt gegeneinander.
// Küchenchaos: Links schneidet Spieler 1 (Kisten → Schneidebrett → Ablage), rechts kocht Spieler 2
// (Ablage → Herd oder Teller → Servieren). Bestellungen kommen immer schneller. 3 Herzen.
import { isDark, inkOf, paper, pline, pcirc, hatch, shade, turnCard } from './sketch.js';
import { arena, onPointer, label, banner, cdText, clamp } from './duo1.js';

const ING = {
  tomate: { n: 'Tomate', c: '#e0453a', chop: true },
  gurke: { n: 'Gurke', c: '#2fa463', chop: true },
  karotte: { n: 'Karotte', c: '#f08a24', chop: true, cook: true },
  zwiebel: { n: 'Zwiebel', c: '#c9a46a', chop: true, cook: true },
  fleisch: { n: 'Fleisch', c: '#b5475a', cook: true },
  brot: { n: 'Brot', c: '#d9a35b' },
};
const RECIPES = [
  { n: 'Salat', need: ['tomate', 'gurke'], pts: 20 },
  { n: 'Suppe', need: ['karotte', 'zwiebel'], pts: 30 },
  { n: 'Burger', need: ['brot', 'fleisch', 'tomate'], pts: 40 },
  { n: 'Gemüsepfanne', need: ['karotte', 'zwiebel', 'gurke'], pts: 35 },
];
const CHOPS = 4, COOK = 3, BURN = 7.5;

export function kuechenchaos(fx, A, B) {
  return (async () => {
    if (!await turnCard(fx, A, 'Küchenchaos – zusammen!', `${A.name} schneidet links, ${B.name} kocht rechts. Bestellungen oben. 3 Fehler = Feierabend.`, 'Los geht’s', 'pot')) return null;
    const r = await kitchen(fx, A, B);
    if (!r) return null;
    return { w: null, detail: `Team ${A.name} + ${B.name}: ${r.served} Gerichte, ${r.pts} Punkte` };
  })();
}

function kitchen(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), soft = dark ? '#aab' : '#556';
  let t = 0, hearts = 3, pts = 0, served = 0, over = false, endT = 0, nextOrder = 1, oid = 0;
  const orders = [], shelf = [null, null, null, null], stove = [null, null], plate = [], pops = [];
  let board = null;   // { k, chop }
  let hit = [];        // Tipp-Flächen dieses Bilds
  const item = (k) => ({ k, chopped: false, cooked: false });
  const ready = (it) => (!ING[it.k].chop || it.chopped);
  const pop = (txt, x0, y0, col) => pops.push({ txt, x: x0, y: y0, l: 1, col });
  function spawnOrder() {
    const el = t - 3, r = RECIPES[Math.floor(Math.random() * Math.min(RECIPES.length, 2 + Math.floor(el / 25)))];
    orders.push({ id: ++oid, r, max: Math.max(26, 46 - el * 0.25), left: Math.max(26, 46 - el * 0.25) });
  }
  function serve(cx, cy) {
    if (!plate.length) return;
    const have = plate.map((p) => p.k).sort().join(',');
    const o = orders.find((q) => q.r.need.slice().sort().join(',') === have);
    if (o) { const bonus = Math.round(10 * o.left / o.max); pts += o.r.pts + bonus; served++; orders.splice(orders.indexOf(o), 1); pop(`+${o.r.pts + bonus}`, cx, cy, '#2fa463'); }
    else pop('Passt zu keiner Bestellung', cx, cy, '#d2453a');
    plate.length = 0;
  }
  // ---------- Zeichnen ----------
  function icon(x, k, cx, cy, r, st = {}) {
    const g = ING[k];
    x.fillStyle = st.burnt ? '#2b2b2b' : shade(g.c, st.cooked ? -0.25 : 0);
    if (st.chopped) { for (let i = 0; i < 3; i++) { pcirc(x, cx - r * 0.5 + i * r * 0.5, cy + (i % 2) * r * 0.25, r * 0.42, 5 + i); x.fill(); } }
    else { pcirc(x, cx, cy, r * 0.8, k.length); x.fill(); }
    x.strokeStyle = ink; x.lineWidth = 1.5; if (!st.chopped) x.stroke();
  }
  const btn = (x, id, X, Y, W, H, txt, col, on) => {
    x.fillStyle = shade(col, dark ? -0.4 : 0.72); x.fillRect(X, Y, W, H); x.strokeStyle = col; x.lineWidth = 2.5; x.strokeRect(X, Y, W, H);
    if (txt) label(x, txt, X + W / 2, Y + H / 2, Math.min(18, H * 0.34), ink);
    hit.push({ id, X, Y, W, H, on });
  };
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark); hit = [];
    const mid = cw / 2, top = 112;
    // Bestellungen
    label(x, `♥`.repeat(hearts) + '♡'.repeat(3 - hearts) + `   ${pts} Punkte · ${served} serviert`, cw / 2, 22, 18, ink);
    orders.forEach((o, i) => {
      const w = Math.min(230, (cw - 40) / 3 - 10), X = 20 + i * (w + 10), Y = 38;
      x.fillStyle = dark ? '#2a2f3b' : '#fffdf2'; x.fillRect(X, Y, w, 64); x.strokeStyle = ink; x.lineWidth = 2; x.strokeRect(X, Y, w, 64);
      label(x, o.r.n, X + 10, Y + 16, 16, ink, 'left');
      o.r.need.forEach((k, j) => icon(x, k, X + 22 + j * 30, Y + 42, 11, { chopped: ING[k].chop, cooked: ING[k].cook }));
      const f = o.left / o.max; x.fillStyle = f > 0.5 ? '#2fa463' : f > 0.25 ? '#e0a106' : '#d2453a'; x.fillRect(X, Y + 60, w * f, 4);
    });
    // Trennlinie mit Ablage
    x.strokeStyle = ink; x.lineWidth = 2; x.setLineDash([8, 8]); pline(x, mid, top, mid, ch - 10, 4); x.setLineDash([]);
    hatch(x, 0, top, mid, ch - top, A.color, 18, 0.06); hatch(x, mid, top, mid, ch - top, B.color, 18, 0.06);
    label(x, `${A.name} schneidet`, mid / 2, top + 14, 17, A.color); label(x, `${B.name} kocht`, mid + mid / 2, top + 14, 17, B.color);
    // Links: Kisten
    const keys = Object.keys(ING), cs = Math.min(86, (mid - 40) / 3 - 10);
    keys.forEach((k, i) => {
      const X = 20 + (i % 3) * (cs + 10), Y = top + 34 + Math.floor(i / 3) * (cs + 10);
      x.fillStyle = dark ? '#5a4632' : '#c9a57a'; x.fillRect(X, Y, cs, cs); x.strokeStyle = ink; x.lineWidth = 2; x.strokeRect(X, Y, cs, cs);
      icon(x, k, X + cs / 2, Y + cs / 2 - 8, cs * 0.3); label(x, ING[k].n, X + cs / 2, Y + cs - 12, 13, ink);
      hit.push({ id: 'crate', X, Y, W: cs, H: cs, on: () => { if (!board) board = { ...item(k), chop: 0 }; else pop('Brett ist voll', X + cs / 2, Y, '#d2453a'); } });
    });
    // Schneidebrett
    const bx = 20, by = top + 34 + 2 * (cs + 10) + 6, bw = mid - 40, bh = Math.max(90, ch - by - 90);
    x.fillStyle = dark ? '#7a5c3d' : '#e3c08f'; x.beginPath(); x.roundRect(bx, by, bw, bh, 14); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
    if (board) {
      icon(x, board.k, bx + bw / 2, by + bh / 2, Math.min(40, bh * 0.3), { chopped: board.chopped });
      if (ING[board.k].chop && !board.chopped) { label(x, `Tippen zum Schneiden ${'▮'.repeat(board.chop)}${'▯'.repeat(CHOPS - board.chop)}`, bx + bw / 2, by + 20, 15, ink); }
      else label(x, 'Fertig – weiterreichen ➜', bx + bw / 2, by + 20, 15, '#2fa463');
    } else label(x, 'Zutat aus einer Kiste nehmen', bx + bw / 2, by + bh / 2, 15, soft);
    hit.push({ id: 'board', X: bx, Y: by, W: bw, H: bh, on: () => {
      if (!board) return;
      if (ING[board.k].chop && !board.chopped) { board.chop++; if (board.chop >= CHOPS) board.chopped = true; return; }
      const free = shelf.indexOf(null); if (free < 0) { pop('Ablage voll!', bx + bw / 2, by, '#d2453a'); return; }
      shelf[free] = { k: board.k, chopped: board.chopped, cooked: false }; board = null;
    } });
    btn(x, 'bin1', bx, by + bh + 12, 120, 48, 'Wegwerfen', '#8a8f98', () => { board = null; });
    // Mitte: Ablage (gehört beiden, sitzt auf der rechten Seite oben)
    const sx0 = mid + 20, sw = (mid - 40) / 4 - 8;
    label(x, 'Ablage', sx0, top + 40, 14, soft, 'left');
    shelf.forEach((it, i) => {
      const X = sx0 + i * (sw + 8), Y = top + 52;
      x.fillStyle = dark ? '#2a2f3b' : '#f3f1ea'; x.fillRect(X, Y, sw, 70); x.strokeStyle = ink; x.lineWidth = 1.5; x.strokeRect(X, Y, sw, 70);
      if (it) icon(x, it.k, X + sw / 2, Y + 35, 18, it);
      hit.push({ id: 'shelf', X, Y, W: sw, H: 70, on: () => {
        if (!it) return;
        if (ING[it.k].cook && !it.cooked) { const s = stove.indexOf(null); if (s < 0) { pop('Herd voll!', X + sw / 2, Y, '#d2453a'); return; } stove[s] = { ...it, t: 0 }; }
        else { if (plate.length >= 4) return; plate.push(it); }
        shelf[i] = null;
      } });
    });
    // Herd
    const hy = top + 140, hw = (mid - 50) / 2;
    stove.forEach((s, i) => {
      const X = sx0 + i * (hw + 10), Y = hy, H = 110;
      x.fillStyle = dark ? '#3a3f4c' : '#d8dbe2'; x.fillRect(X, Y, hw, H); x.strokeStyle = ink; x.lineWidth = 2; x.strokeRect(X, Y, hw, H);
      x.strokeStyle = s ? '#e0453a' : soft; x.lineWidth = 3; x.beginPath(); x.arc(X + hw / 2, Y + 55, 34, 0, Math.PI * 2); x.stroke();
      if (s) {
        const burnt = s.t >= BURN, done = s.t >= COOK;
        icon(x, s.k, X + hw / 2, Y + 55, 20, { chopped: s.chopped, cooked: done, burnt });
        x.strokeStyle = burnt ? '#2b2b2b' : done ? '#2fa463' : '#e0a106'; x.lineWidth = 5; x.beginPath(); x.arc(X + hw / 2, Y + 55, 42, -Math.PI / 2, -Math.PI / 2 + Math.min(1, s.t / COOK) * Math.PI * 2); x.stroke();
        label(x, burnt ? 'Verbrannt! Tippen = weg' : done ? (s.t > BURN - 2 ? 'Schnell! Tippen' : 'Fertig – tippen') : 'kocht …', X + hw / 2, Y + 12, 13, burnt ? '#d2453a' : done ? '#2fa463' : ink);
        for (let k = 0; k < 3; k++) { const q = (t * 0.8 + k / 3) % 1; x.strokeStyle = burnt ? 'rgba(40,40,40,.5)' : 'rgba(150,150,160,.45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(X + hw / 2 - 12 + k * 12, Y + 20 - q * 16); x.lineTo(X + hw / 2 - 8 + k * 12, Y + 12 - q * 16); x.stroke(); }
      } else label(x, 'Herd frei', X + hw / 2, Y + 55, 13, soft);
      hit.push({ id: 'stove', X, Y, W: hw, H, on: () => {
        if (!s) return;
        if (s.t >= BURN) { stove[i] = null; return; }
        if (s.t < COOK) return;
        if (plate.length >= 4) return;
        plate.push({ k: s.k, chopped: s.chopped, cooked: true }); stove[i] = null;
      } });
    });
    // Teller + Servieren
    const py = hy + 128, pr = 50, pcx = sx0 + pr + 6, pcy = py + pr;
    x.fillStyle = dark ? '#e8ecf4' : '#ffffff'; x.beginPath(); x.ellipse(pcx, pcy, pr, pr * 0.62, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
    plate.forEach((p, i) => icon(x, p.k, pcx - 24 + (i % 2) * 26, pcy - 8 + Math.floor(i / 2) * 18, 13, p));
    if (!plate.length) label(x, 'Teller', pcx, pcy, 14, soft);
    btn(x, 'serve', pcx + pr + 20, py + 6, Math.max(120, mid - (pcx - mid) - pr - 60), 52, 'Servieren ✓', '#2fa463', () => serve(pcx, py));
    btn(x, 'bin2', pcx + pr + 20, py + 66, 120, 40, 'Teller leeren', '#8a8f98', () => { plate.length = 0; });
    for (const p of pops) { x.globalAlpha = Math.max(0, p.l); label(x, p.txt, p.x, p.y - (1 - p.l) * 30, 18, p.col); }
    x.globalAlpha = 1;
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (over) banner(x, cw, ch, `Feierabend! ${served} Gerichte, ${pts} Punkte`, '#2fa463', dark);
  };
  const step = (dt) => {
    t += dt;
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].l -= dt * 0.9) <= 0) pops.splice(i, 1);
    if (over) return (endT += dt) > 2.8 ? { served, pts } : false;
    if (t < 3) return false;
    const el = t - 3;
    nextOrder -= dt;
    if (nextOrder <= 0 && orders.length < 3) { spawnOrder(); nextOrder = clamp(14 - el * 0.06, 6, 14); }
    for (let i = orders.length - 1; i >= 0; i--) { const o = orders[i]; o.left -= dt; if (o.left <= 0) { orders.splice(i, 1); hearts--; pop(`${o.r.n} zu spät! −♥`, 200, 120, '#d2453a'); } }
    for (const s of stove) if (s) s.t += dt;
    if (hearts <= 0) over = true;
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py) => {
    if (k !== 'down' || t < 3 || over) return;
    const hh = hit.filter((q) => px >= q.X && px <= q.X + q.W && py >= q.Y && py <= q.Y + q.H);
    if (hh.length) hh[hh.length - 1].on();
  });
  return p;
}
