// Duo-Paket 6: Wizard Wars, Pixel Knights, Shadow Master – Regeln aus der Spiele-Liste (lern-app-spiele).
import { h } from './ui.js';
import { isDark, inkOf, paper, pline, pcirc, shade, rng, turnCard } from './sketch.js';
import { arena, onPointer, label, banner, cdText, clamp } from './duo1.js';

const muted = (dark) => (dark ? '#aab' : '#556');

// ======================================================================
// Wizard Wars: jeder malt auf seiner Hälfte Zeichen. Die Form wird zum Zauber.
// Kreis = Schild, Blitz (Zickzack) = Blitz, Spirale = Tornado, Dreieck = Feuerball, Viereck = Auto.
// ======================================================================
// $1-Erkenner (Wobbrock 2007): Strich gleichmäßig abtasten, drehen, skalieren, mit Vorlagen vergleichen
const NPT = 48, SQ = 250;
function resample(pts, n = NPT) {
  const len = pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0), I = len / (n - 1), out = [pts[0]];
  let D = 0; const q = pts.map((p) => [...p]);
  for (let i = 1; i < q.length; i++) {
    const d = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    if (D + d >= I && d > 0) { const t = (I - D) / d, np = [q[i - 1][0] + t * (q[i][0] - q[i - 1][0]), q[i - 1][1] + t * (q[i][1] - q[i - 1][1])]; out.push(np); q.splice(i, 0, np); D = 0; }
    else D += d;
  }
  while (out.length < n) out.push([...pts[pts.length - 1]]);
  return out.slice(0, n);
}
const centroid = (p) => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
function normalize(raw) {
  let p = resample(raw); const c = centroid(p), th = Math.atan2(c[1] - p[0][1], c[0] - p[0][0]);
  p = p.map(([x, y]) => { const dx = x - c[0], dy = y - c[1]; return [dx * Math.cos(-th) - dy * Math.sin(-th), dx * Math.sin(-th) + dy * Math.cos(-th)]; });
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), w = Math.max(...xs) - Math.min(...xs) || 1, hh = Math.max(...ys) - Math.min(...ys) || 1;
  p = p.map(([x, y]) => [x * SQ / w, y * SQ / hh]); const c2 = centroid(p);
  return p.map(([x, y]) => [x - c2[0], y - c2[1]]);
}
const pathDist = (a, b) => a.reduce((s, p, i) => s + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0) / a.length;
function distAtBest(pts, T) {
  const rot = (p, r) => p.map(([x, y]) => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]);
  let a = -Math.PI / 4, b = Math.PI / 4; const phi = 0.5 * (-1 + Math.sqrt(5));
  let x1 = phi * a + (1 - phi) * b, f1 = pathDist(rot(pts, x1), T), x2 = (1 - phi) * a + phi * b, f2 = pathDist(rot(pts, x2), T);
  while (Math.abs(b - a) > 0.035) { if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = phi * a + (1 - phi) * b; f1 = pathDist(rot(pts, x1), T); } else { a = x1; x1 = x2; f1 = f2; x2 = (1 - phi) * a + phi * b; f2 = pathDist(rot(pts, x2), T); } }
  return Math.min(f1, f2);
}
const poly = (pp, steps = 12) => { const o = []; for (let i = 0; i < pp.length - 1; i++) for (let k = 0; k < steps; k++) o.push([pp[i][0] + (pp[i + 1][0] - pp[i][0]) * k / steps, pp[i][1] + (pp[i + 1][1] - pp[i][1]) * k / steps]); o.push(pp[pp.length - 1]); return o; };
const circ = (dir, start = 0) => Array.from({ length: 64 }, (_, k) => { const a = start + dir * k / 63 * Math.PI * 2; return [Math.cos(a) * 100, Math.sin(a) * 100]; });
const spir = (dir) => Array.from({ length: 80 }, (_, k) => { const a = dir * k / 79 * Math.PI * 5, r = 10 + k * 1.4; return [Math.cos(a) * r, Math.sin(a) * r]; });
const RAW_T = [
  ['shield', circ(1)], ['shield', circ(-1)], ['shield', circ(1, Math.PI)], ['shield', circ(-1, Math.PI / 2)],
  ['bolt', poly([[0, 0], [60, 40], [20, 60], [80, 110]])], ['bolt', poly([[80, 0], [20, 40], [60, 60], [0, 110]])], ['bolt', poly([[0, 0], [100, 30], [0, 60], [100, 90]])],
  ['tornado', spir(1)], ['tornado', spir(-1)],
  ['fire', poly([[50, 0], [100, 90], [0, 90], [50, 0]])], ['fire', poly([[50, 0], [0, 90], [100, 90], [50, 0]])],
  ['car', poly([[0, 0], [140, 0], [140, 70], [0, 70], [0, 0]])], ['car', poly([[0, 0], [0, 70], [140, 70], [140, 0], [0, 0]])], ['car', poly([[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]])],
];
const TEMPL = RAW_T.map(([k, p]) => ({ k, p: normalize(p) }));
export function recognize(raw) {
  if (raw.length < 6) return null;
  const xs = raw.map((q) => q[0]), ys = raw.map((q) => q[1]);
  if (Math.max(...xs) - Math.min(...xs) < 25 && Math.max(...ys) - Math.min(...ys) < 25) return null;
  const n = normalize(raw); let best = null, bd = 1e9;
  for (const T of TEMPL) { const d = distAtBest(n, T.p); if (d < bd) { bd = d; best = T.k; } }
  const score = 1 - bd / (0.5 * Math.sqrt(2 * SQ * SQ));
  return score > 0.72 ? { k: best, score } : null;
}
const SPELL = {
  shield: { n: 'Schild', cost: 25, c: '#5ad1ff' },
  bolt: { n: 'Blitz', cost: 20, dmg: 10, sp: 900, c: '#f2d64b' },
  fire: { n: 'Feuerball', cost: 30, dmg: 15, sp: 520, c: '#ff7a3c' },
  tornado: { n: 'Tornado', cost: 40, dmg: 18, sp: 260, c: '#9aa7b8', pierce: true },
  car: { n: 'Auto', cost: 50, dmg: 26, sp: 380, c: '#e0453a' },
};
export function wizardWars(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B];
  const wz = P.map(() => ({ hp: 100, mana: 60, shield: 0, hurt: 0, msg: null }));
  const shots = [], strokes = new Map(), fading = [];
  let t = 0, win = null, endT = 0, geo = null;
  const cast = (i, k) => {
    const w = wz[i], S = SPELL[k];
    if (w.mana < S.cost) { w.msg = { txt: 'Zu wenig Mana', l: 1, c: '#d2453a' }; return; }
    w.mana -= S.cost; w.msg = { txt: S.n + '!', l: 1, c: S.c };
    if (k === 'shield') { w.shield = 3; return; }
    shots.push({ i, k, x: i ? 0.88 : 0.12, y: 0.55, t: 0 });
  };
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark); geo = { cw, ch };
    x.strokeStyle = ink; x.lineWidth = 2; x.setLineDash([8, 8]); pline(x, cw / 2, 40, cw / 2, ch - 10, 4); x.setLineDash([]);
    wz.forEach((w, i) => {
      const wx = cw * (i ? 0.88 : 0.12), wy = ch * 0.55, s = Math.min(1.4, ch / 600);
      x.save(); x.translate(wx + (w.hurt > 0 ? (Math.random() - 0.5) * 8 : 0), wy); x.scale(i ? -s : s, s);
      x.fillStyle = P[i].color; x.beginPath(); x.moveTo(-26, 40); x.lineTo(26, 40); x.lineTo(8, -20); x.lineTo(-8, -20); x.closePath(); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
      x.fillStyle = dark ? '#e8c9a0' : '#f2d2a9'; pcirc(x, 0, -32, 12, 3 + i); x.fill(); x.stroke();
      x.fillStyle = shade(P[i].color, -0.3); x.beginPath(); x.moveTo(-18, -38); x.lineTo(18, -38); x.lineTo(4, -86); x.closePath(); x.fill(); x.stroke();
      x.strokeStyle = '#8a5a2a'; x.lineWidth = 4; x.beginPath(); x.moveTo(20, 40); x.lineTo(34, -30); x.stroke();
      x.fillStyle = '#f2d64b'; x.beginPath(); x.arc(34, -34, 6 + Math.sin(t * 6) * 1.5, 0, Math.PI * 2); x.fill();
      x.restore();
      if (w.shield > 0) { x.strokeStyle = '#5ad1ff'; x.globalAlpha = 0.5 + Math.sin(t * 8) * 0.2; x.lineWidth = 5; x.beginPath(); x.arc(wx, wy, 80 * s, 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1; }
      // Balken
      const bx = i ? cw - 220 : 20, bw = 200;
      label(x, P[i].name, bx + (i ? bw : 0), 18, 18, P[i].color, i ? 'right' : 'left');
      x.fillStyle = dark ? '#2a2f3b' : '#e6e3da'; x.fillRect(bx, 32, bw, 12); x.fillRect(bx, 48, bw, 8);
      x.fillStyle = '#d2453a'; x.fillRect(bx, 32, bw * Math.max(0, w.hp) / 100, 12); x.fillStyle = '#5a7fd6'; x.fillRect(bx, 48, bw * w.mana / 100, 8);
      if (w.msg) { x.globalAlpha = Math.min(1, w.msg.l * 2); label(x, w.msg.txt, wx, wy - 130 * s, 22, w.msg.c); x.globalAlpha = 1; }
    });
    for (const sh of shots) {
      const sx = sh.x * cw, sy = sh.y * ch + Math.sin(sh.t * 9) * (sh.k === 'tornado' ? 10 : 0), S = SPELL[sh.k], dir = sh.i ? -1 : 1;
      x.save(); x.translate(sx, sy);
      if (sh.k === 'bolt') { x.strokeStyle = S.c; x.lineWidth = 5; x.beginPath(); x.moveTo(-30 * dir, -8); x.lineTo(-10 * dir, 6); x.lineTo(5 * dir, -6); x.lineTo(25 * dir, 6); x.stroke(); }
      else if (sh.k === 'fire') { const g = x.createRadialGradient(0, 0, 2, 0, 0, 22); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, S.c); g.addColorStop(1, 'rgba(255,80,40,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 22, 0, Math.PI * 2); x.fill(); }
      else if (sh.k === 'tornado') { x.strokeStyle = S.c; x.lineWidth = 3; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(Math.sin(sh.t * 10 + k) * 4, -30 + k * 14, 26 - k * 4, 5, 0, 0, Math.PI * 2); x.stroke(); } }
      else { x.scale(dir, 1); x.rotate(Math.sin(sh.t * 8) * 0.15); x.fillStyle = S.c; x.fillRect(-28, -14, 56, 18); x.fillRect(-14, -26, 28, 14); x.strokeStyle = ink; x.lineWidth = 2; x.strokeRect(-28, -14, 56, 18); x.fillStyle = '#222'; x.beginPath(); x.arc(-16, 6, 7, 0, Math.PI * 2); x.arc(16, 6, 7, 0, Math.PI * 2); x.fill(); }
      x.restore();
    }
    // gemalte Striche
    const drawStroke = (pts, col, a) => { x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); pts.forEach((q, k) => (k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); x.globalAlpha = 1; };
    for (const s of strokes.values()) drawStroke(s.pts, P[s.i].color, 0.9);
    for (const f of fading) drawStroke(f.pts, P[f.i].color, Math.max(0, f.l));
    label(x, 'Kreis = Schild · Zickzack = Blitz · Dreieck = Feuerball · Spirale = Tornado · Viereck = Auto', cw / 2, ch - 18, 14, muted(dark));
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (win !== null) banner(x, cw, ch, `${P[win].name} gewinnt!`, P[win].color, dark);
  };
  const step = (dt) => {
    t += dt;
    for (let i = fading.length - 1; i >= 0; i--) if ((fading[i].l -= dt * 2) <= 0) fading.splice(i, 1);
    wz.forEach((w) => { if (w.msg && (w.msg.l -= dt) <= 0) w.msg = null; });
    if (win !== null) return (endT += dt) > 2.2 ? { w: win, detail: `${P[0].name} ${Math.max(0, Math.round(wz[0].hp))} LP · ${P[1].name} ${Math.max(0, Math.round(wz[1].hp))} LP` } : false;
    if (t < 3) return false;
    wz.forEach((w) => { w.mana = Math.min(100, w.mana + 11 * dt); w.shield = Math.max(0, w.shield - dt); w.hurt = Math.max(0, w.hurt - dt); });
    const cw = geo ? geo.cw : 1000;
    for (const s of shots) { s.t += dt; s.x += (s.i ? -1 : 1) * SPELL[s.k].sp * dt / cw; }
    // Zauber treffen sich in der Mitte: beide weg (Tornado fliegt durch)
    for (const s of shots) for (const o of shots) if (!s.dead && !o.dead && o.i !== s.i && Math.abs(o.x - s.x) < 0.02) { if (!SPELL[s.k].pierce) s.dead = true; if (!SPELL[o.k].pierce) o.dead = true; }
    for (const s of shots) {
      if (s.dead) continue;
      const S = SPELL[s.k], tgt = 1 - s.i, tx = tgt ? 0.88 : 0.12;
      if ((s.i === 0 && s.x >= tx - 0.05) || (s.i === 1 && s.x <= tx + 0.05)) {
        const w = wz[tgt]; s.dead = true;
        if (w.shield > 0 && !S.pierce) { w.shield = 0; w.msg = { txt: 'Abgewehrt!', l: 1, c: '#5ad1ff' }; }
        else { w.hp -= S.dmg; w.hurt = 0.3; if (w.hp <= 0 && win === null) win = s.i; }
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].dead) shots.splice(i, 1);
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py, e) => {
    if (t < 3 || win !== null) return;
    const w = cv.getBoundingClientRect().width;
    if (k === 'down') { strokes.set(e.pointerId, { i: px < w / 2 ? 0 : 1, pts: [[px, py]] }); return; }
    const s = strokes.get(e.pointerId); if (!s) return;
    if (k === 'move') { const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; const r = cv.getBoundingClientRect(); for (const ev of (evs.length ? evs : [e])) s.pts.push([ev.clientX - r.left, ev.clientY - r.top]); return; }
    strokes.delete(e.pointerId); fading.push({ ...s, l: 1 });
    const r = recognize(s.pts);
    if (r) cast(s.i, r.k); else wz[s.i].msg = { txt: 'Puff … nicht erkannt', l: 1, c: muted(dark) };
  });
  return p;
}

// ======================================================================
// Pixel Knights: geheim wählen (der andere schaut weg), dann sieht man nur den Kampf. Am Ende eine Zusammenfassung.
// Block schlägt Schlag (Schläger betäubt, Blocker darf angreifen), Ausweichen schlägt Block, Schlag schlägt Ausweichen,
// Schlag gegen Schlag = beide getroffen. Ausweichen nur einmal pro Spieler. Wer von der Mauer fällt, verliert die Runde.
// ======================================================================
const ACT = { s: 'Schlag', b: 'Block', a: 'Ausweichen' };
export function resolveKnights(a, b) {   // Ergebnis: Verschiebung (−1 = A wird zurückgedrängt), Betäubung
  if (a === b) return a === 's' ? { push: 0, both: true, txt: 'Beide treffen sich!' } : { push: 0, txt: a === 'b' ? 'Beide blocken.' : 'Beide weichen aus.' };
  const beats = { b: 's', a: 'b', s: 'a' };   // Block > Schlag, Ausweichen > Block, Schlag > Ausweichen
  const aw = beats[a] === b;
  const out = { push: aw ? 1 : -1 };
  if ((a === 'b' && b === 's') || (b === 'b' && a === 's')) { out.stun = a === 's' ? 0 : 1; out.push = 0; out.txt = 'Geblockt! Der Schläger ist betäubt.'; }
  else out.txt = aw ? `${ACT[a]} schlägt ${ACT[b]}` : `${ACT[b]} schlägt ${ACT[a]}`;
  return out;
}
function knightsCss() {
  if (document.getElementById('pkCss')) return;
  const s = h('style', { id: 'pkCss' });
  s.textContent = `.pkpick{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:20px;background:var(--bg)}
.pkpick h2{margin:0}.pkbtns{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
.pkbtns button{min-width:150px;min-height:110px;font-size:20px;font-weight:800;border-radius:18px;border:3px solid var(--pc);background:color-mix(in srgb,var(--pc) 14%,var(--surface));color:var(--ink)}
.pkbtns button:disabled{opacity:.35}.pkbtns small{display:block;font-weight:500;font-size:13px;color:var(--muted)}
.pkrecap{max-width:560px;width:100%;background:var(--surface);border-radius:16px;padding:14px 18px;line-height:1.6}`;
  document.head.append(s);
}
export function pixelKnights(fx, A, B) {
  knightsCss();
  const P = [A, B], wins = [0, 0];
  const pick = (i, dodgeLeft, stunned) => new Promise((res) => {
    if (stunned) { res('x'); return; }
    const box = h('div.pkpick', { style: { '--pc': P[i].color } }, h('h2', { style: { color: P[i].color }, text: `${P[i].name}: geheim wählen` }), h('p.calm', { text: `${P[1 - i].name} schaut weg!` }),
      h('div.pkbtns', null,
        h('button', { on: { click: () => res('s') } }, 'Schlag', h('small', { text: 'schlägt Ausweichen' })),
        h('button', { on: { click: () => res('b') } }, 'Block', h('small', { text: 'schlägt Schlag' })),
        h('button', { disabled: !dodgeLeft, on: { click: () => res('a') } }, 'Ausweichen', h('small', { text: dodgeLeft ? 'schlägt Block · nur 1×' : 'schon benutzt' }))));
    fx.stage.replaceChildren(box);
    fx.signal.addEventListener('abort', () => res(null), { once: true });
  });
  function fight(st, a, b, res) {   // Animation einer Runde, ~2,2 s
    const dark = isDark(), ink = inkOf(dark);
    let t = 0; const from = st.s, to = st.s + res.push;
    const draw = (x, cw, ch) => {
      paper(x, cw, ch, dark);
      const px = cw / 14, wallY = ch * 0.62, pix = Math.max(5, Math.round(cw / 140));
      // Burgmauer (Pixel)
      for (let k = 0; k < 7; k++) { const X = cw / 2 + (k - 3.5) * px * 1.6; x.fillStyle = dark ? '#6c6f78' : '#a7a9b2'; x.fillRect(X, wallY, px * 1.6 - 3, ch - wallY); if (k % 2 === 0) x.fillRect(X, wallY - px * 0.5, px * 1.6 - 3, px * 0.5); }
      x.fillStyle = dark ? '#1c2a44' : '#cfe0f5'; x.fillRect(0, ch - 30, cw, 30);
      const u = clamp(t / 1.4, 0, 1), s = from + (to - from) * (u < 0.5 ? 0 : (u - 0.5) * 2);
      const cx = cw / 2 + s * px * 1.6;
      const knight = (X, col, dir, act, hit, stun) => {
        const lunge = act === 's' ? Math.sin(Math.min(1, t / 0.7) * Math.PI) * px * 0.6 : act === 'a' ? -Math.sin(Math.min(1, t / 0.7) * Math.PI) * px * 0.5 : 0;
        const jump = act === 'a' ? -Math.sin(Math.min(1, t / 0.7) * Math.PI) * px * 0.8 : 0;
        const q = pix, kx = X + dir * lunge, ky = wallY - px * 0.5 - 13 * q + jump;
        x.save(); x.translate(Math.round(kx), Math.round(ky)); if (hit && t > 0.5 && t < 1) x.translate((Math.random() - 0.5) * 6, 0);
        x.fillStyle = col; x.fillRect(-3 * q, 0, 6 * q, 9 * q);               // Rüstung
        x.fillStyle = '#c9ccd3'; x.fillRect(-3 * q, -6 * q, 6 * q, 6 * q);   // Helm
        x.fillStyle = '#26262b'; x.fillRect(dir > 0 ? 0 : -3 * q, -4 * q, 3 * q, q);
        x.fillStyle = '#5a4632'; x.fillRect(-3 * q, 9 * q, 2 * q, 4 * q); x.fillRect(q, 9 * q, 2 * q, 4 * q);
        if (act === 'b') { x.fillStyle = '#8a6a3a'; x.fillRect(dir * 3 * q, -q, dir * 2 * q, 9 * q); }
        else { x.fillStyle = '#e8ecf4'; x.fillRect(dir * 3 * q, 3 * q, dir * (act === 's' ? 9 : 5) * q, q); }
        if (stun) label(x, '✦ ✦', 0, -9 * q, 16, '#e0a106');
        x.restore();
      };
      knight(cx - px * 0.9, P[0].color, 1, a, res.push < 0 || res.both, st.stunNext === 0);
      knight(cx + px * 0.9, P[1].color, -1, b, res.push > 0 || res.both, st.stunNext === 1);
      label(x, `${ACT[a] || 'betäubt'}   vs   ${ACT[b] || 'betäubt'}`, cw / 2, ch * 0.18, 24, ink);
      if (t > 0.6) label(x, res.txt, cw / 2, ch * 0.26, 20, '#2fa463');
      label(x, `${P[0].name} ${'●'.repeat(wins[0])}${'○'.repeat(2 - wins[0])}`, 20, 22, 18, P[0].color, 'left');
      label(x, `${'●'.repeat(wins[1])}${'○'.repeat(2 - wins[1])} ${P[1].name}`, cw - 20, 22, 18, P[1].color, 'right');
    };
    return arena(fx, draw, (dt) => { t += dt; return t > 2.2 ? true : false; });
  }
  return (async () => {
    for (let rn = 0; wins[0] < 2 && wins[1] < 2; rn++) {
      const st = { s: 0, dodge: [true, true], stun: [false, false], log: [] };
      for (let turn = 1; turn < 40; turn++) {
        const a = await pick(0, st.dodge[0], st.stun[0]); if (a === null) return null;
        if (!st.stun[0] && !await turnCard(fx, P[1], `${P[1].name} ist dran`, `${P[0].name} hat gewählt und schaut jetzt weg.`, 'Wählen', 'sword')) return null;
        const b = await pick(1, st.dodge[1], st.stun[1]); if (b === null) return null;
        if (a === 'a') st.dodge[0] = false; if (b === 'a') st.dodge[1] = false;
        let res;
        if (a === 'x' || b === 'x') {   // Betäubter kann nichts tun: Angriff des anderen trifft automatisch
          const att = a === 'x' ? b : a, ai = a === 'x' ? 1 : 0;
          res = att === 's' ? { push: ai === 0 ? 1 : -1, txt: 'Freier Treffer gegen den Betäubten!' } : { push: 0, txt: 'Der Betäubte erholt sich.' };
        } else res = resolveKnights(a, b);
        st.stun = [false, false]; if (res.stun !== undefined) st.stun[res.stun] = true;
        st.stunNext = res.stun;
        const r = await fight(st, a, b, res); if (r === null) return null;
        st.s += res.push;
        st.log.push(`${turn}. ${ACT[a] || 'betäubt'} gegen ${ACT[b] || 'betäubt'} – ${res.txt}`);
        if (st.s >= 4 || st.s <= -4) break;
      }
      const rw = st.s >= 4 ? 0 : st.s <= -4 ? 1 : st.s > 0 ? 0 : 1; wins[rw]++;
      const box = h('div.pkpick', { style: { '--pc': P[rw].color } }, h('h2', { style: { color: P[rw].color }, text: `${P[rw].name} stößt ${P[1 - rw].name} von der Mauer!` }),
        h('div.pkrecap', null, h('b', { text: 'Zusammenfassung' }), ...st.log.map((l) => h('div', { text: l }))),
        h('button.btn.primary', { text: wins[rw] >= 2 ? 'Fertig' : 'Nächste Runde' }));
      fx.stage.replaceChildren(box);
      const ok = await new Promise((res) => { box.querySelector('button').onclick = () => res(true); fx.signal.addEventListener('abort', () => res(false), { once: true }); });
      if (!ok) return null;
    }
    return { w: wins[0] >= 2 ? 0 : 1, detail: `${P[0].name} ${wins[0]} : ${wins[1]} ${P[1].name}` };
  })();
}

// ======================================================================
// Shadow Master: Verstecken in einer dunklen Schule (von oben). Der Schattenmeister tippt sein Versteck an (der andere schaut weg),
// dann sucht der andere 30 s mit der Laterne. Rollentausch. Wer schneller findet, gewinnt.
// ======================================================================
const TS = 24, MW = 49, MH = 30;
function schoolMap(seed) {
  const R = rng(seed), m = new Uint8Array(MW * MH).fill(1);   // 1 = Wand, 0 = Boden, 2 = Tisch
  const room = (x0, y0, w, hh) => { for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) m[y * MW + x] = 0; };
  room(1, 13, MW - 2, 4);   // Flur
  const xs = [1, 13, 25, 37];
  for (const x0 of xs) {
    room(x0, 1, 11, 11); room(x0, 18, 11, 11);
    for (const [y0, door] of [[1, 12], [18, 17]]) {
      const dx = x0 + 2 + Math.floor(R() * 7); m[door * MW + dx] = 0; m[door * MW + dx + 1] = 0;
      for (let ty = y0 + 2; ty < y0 + 10; ty += 3) for (let tx = x0 + 1; tx < x0 + 10; tx += 3) if (R() < 0.8) m[ty * MW + tx] = 2;   // Tische
    }
  }
  return m;
}
export function shadowMaster(fx, A, B) {
  const P = [A, B], times = [null, null], seed = (Date.now() & 0xffff) + 11;
  const map = schoolMap(seed);
  const floor = (tx, ty) => tx >= 0 && ty >= 0 && tx < MW && ty < MH && map[ty * MW + tx] !== 1;
  function hidePhase(hider) {
    return new Promise((resolve) => {
      const dark = isDark(), ink = inkOf(dark); let spot = null, done = false, cam = { x: 0, y: 0, sc: 1 };
      const draw = (x, cw, ch) => {
        paper(x, cw, ch, dark);
        const sc = Math.min((cw - 20) / (MW * TS), (ch - 110) / (MH * TS)), ox = (cw - MW * TS * sc) / 2, oy = 50; cam = { ox, oy, sc };
        drawMap(x, map, ox, oy, sc, dark, ink);
        if (spot) { x.fillStyle = P[hider].color; pcirc(x, ox + (spot[0] + 0.5) * TS * sc, oy + (spot[1] + 0.5) * TS * sc, TS * sc * 0.4, 2); x.fill(); }
        label(x, `${P[hider].name} versteckt sich: tippe auf ein Versteck (${P[1 - hider].name} schaut weg!)`, cw / 2, 24, 18, P[hider].color);
        if (spot) label(x, 'Nochmal tippen = woanders · unten „Fertig“', cw / 2, ch - 40, 15, muted(dark));
        if (spot) { x.fillStyle = P[hider].color; x.fillRect(cw / 2 - 80, ch - 28, 160, 24); label(x, 'Fertig', cw / 2, ch - 16, 16, '#fff'); }
      };
      const p = arena(fx, draw, () => (done ? spot : false));
      const cv = fx.stage.querySelector('canvas');
      onPointer(cv, (k, px, py) => {
        if (k !== 'down') return;
        const r = cv.getBoundingClientRect();
        if (spot && py > r.height - 30 && Math.abs(px - r.width / 2) < 80) { done = true; return; }
        const tx = Math.floor((px - cam.ox) / (TS * cam.sc)), ty = Math.floor((py - cam.oy) / (TS * cam.sc));
        if (floor(tx, ty) && map[ty * MW + tx] !== 2 && !(ty >= 13 && ty <= 16 && tx <= 3)) spot = [tx, ty];
      });
      p.then(resolve);
    });
  }
  function seekPhase(seeker, spot) {
    const dark = isDark(), ink = inkOf(dark), LIM = 30;
    const me = { x: 2 * TS, y: 15 * TS }, drag = new Map();
    let t = 0, found = null, endT = 0;
    const solid = (wx, wy) => { const tx = Math.floor(wx / TS), ty = Math.floor(wy / TS); return !floor(tx, ty) || map[ty * MW + tx] === 2; };
    const draw = (x, cw, ch) => {
      const sc = Math.min(2.2, Math.max(1, ch / (12 * TS))), camx = clamp(me.x - cw / 2 / sc, 0, MW * TS - cw / sc), camy = clamp(me.y - ch / 2 / sc, 0, MH * TS - ch / sc);
      x.fillStyle = '#000'; x.fillRect(0, 0, cw, ch);
      x.save(); x.scale(sc, sc); x.translate(-camx, -camy);
      drawMap(x, map, 0, 0, 1, dark, ink);
      const sx = (spot[0] + 0.5) * TS, sy = (spot[1] + 0.5) * TS;
      x.fillStyle = P[1 - seeker].color; pcirc(x, sx, sy, TS * 0.38, 4); x.fill();
      x.fillStyle = P[seeker].color; pcirc(x, me.x, me.y, TS * 0.38, 5); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
      x.restore();
      // Dunkelheit mit Laternen-Loch
      const lx = (me.x - camx) * sc, ly = (me.y - camy) * sc, LR = TS * 3.2 * sc;
      const g = x.createRadialGradient(lx, ly, LR * 0.35, lx, ly, LR); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(5,6,12,.97)');
      x.fillStyle = g; x.fillRect(0, 0, cw, ch);
      x.fillStyle = 'rgba(255,200,90,.08)'; x.beginPath(); x.arc(lx, ly, LR * 0.8, 0, Math.PI * 2); x.fill();
      label(x, `${P[seeker].name} sucht · ${found !== null ? `gefunden nach ${found.toFixed(1).replace('.', ',')} s` : `${Math.max(0, LIM - (t - 3)).toFixed(0)} s`}`, cw / 2, 24, 20, P[seeker].color);
      label(x, 'Finger ziehen = gehen', cw / 2, ch - 20, 15, '#aab');
      const c = cdText(t); if (c) banner(x, cw, ch, c, '#fff', true);
      if (found !== null && t > 3) banner(x, cw, ch, 'Gefunden!', P[seeker].color, true);
      else if (t - 3 >= LIM) banner(x, cw, ch, 'Zeit um!', '#fff', true);
    };
    const step = (dt) => {
      t += dt;
      if (found !== null || t - 3 >= LIM) return (endT += dt) > 1.8 ? { time: found === null ? LIM + 10 : found } : false;
      if (t < 3) return false;
      let vx = 0, vy = 0; for (const d of drag.values()) { vx += d.dx; vy += d.dy; }
      const L = Math.hypot(vx, vy); if (L > 8) { const sp = Math.min(1, L / 80) * 150 * dt; const nx = me.x + vx / L * sp, ny = me.y + vy / L * sp; if (!solid(nx, me.y)) me.x = nx; if (!solid(me.x, ny)) me.y = ny; }
      if (Math.hypot(me.x - (spot[0] + 0.5) * TS, me.y - (spot[1] + 0.5) * TS) < TS * 1.6) found = t - 3;
      return false;
    };
    const p = arena(fx, draw, step);
    const cv = fx.stage.querySelector('canvas');
    onPointer(cv, (k, px, py, e) => {
      if (k === 'down') { drag.set(e.pointerId, { x0: px, y0: py, dx: 0, dy: 0 }); return; }
      const d = drag.get(e.pointerId); if (!d) return;
      if (k === 'up') { drag.delete(e.pointerId); return; }
      d.dx = px - d.x0; d.dy = py - d.y0;
    });
    return p;
  }
  return (async () => {
    for (const hider of [0, 1]) {
      const seeker = 1 - hider;
      if (!await turnCard(fx, P[hider], `${P[hider].name} versteckt sich`, `${P[seeker].name}: bitte wegschauen!`, 'Verstecken', 'moon')) return null;
      const spot = await hidePhase(hider); if (!spot) return null;
      if (!await turnCard(fx, P[seeker], `${P[seeker].name} sucht`, 'Du hast 30 Sekunden und eine Laterne.', 'Suchen', 'moon')) return null;
      const r = await seekPhase(seeker, spot); if (!r) return null;
      times[seeker] = r.time;
    }
    const f = (v) => (v > 30 ? 'nicht gefunden' : `${v.toFixed(1).replace('.', ',')} s`);
    return { w: times[0] < times[1] ? 0 : times[1] < times[0] ? 1 : null, detail: `${P[0].name} ${f(times[0])} · ${P[1].name} ${f(times[1])}` };
  })();
}
function drawMap(x, map, ox, oy, sc, dark, ink) {
  const s = TS * sc;
  for (let y = 0; y < MH; y++) for (let x2 = 0; x2 < MW; x2++) {
    const v = map[y * MW + x2], X = ox + x2 * s, Y = oy + y * s;
    if (v === 1) { x.fillStyle = dark ? '#3a3f4c' : '#8a8f98'; x.fillRect(X, Y, s + 0.5, s + 0.5); }
    else { x.fillStyle = (x2 + y) % 2 ? (dark ? '#2a2f3b' : '#e8e2d2') : (dark ? '#262b36' : '#efe9da'); x.fillRect(X, Y, s + 0.5, s + 0.5); }
    if (v === 2) { x.fillStyle = dark ? '#6b5640' : '#b8916a'; x.fillRect(X + s * 0.1, Y + s * 0.2, s * 0.8, s * 0.6); }
  }
  x.fillStyle = '#2fa463'; x.fillRect(ox + 2 * s, oy + 1.5 * s, 7 * s, 0.5 * s);   // Tafel
}
