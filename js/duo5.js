// Duo-Paket 5: Mini-Volleyball, Laser-Arena, Schwerkraft-Wechsel – zu zweit an einem Gerät, im Papier-Look.
import { isDark, inkOf, paper, pline, pcirc, shade, rng } from './sketch.js';
import { arena, onPointer, label, banner, cdText, clamp } from './duo1.js';

const muted = (dark) => (dark ? '#aab' : '#556');
// Knöpfe, die gedrückt gehalten werden können (mehrere Finger gleichzeitig)
function holdButtons() {
  const down = new Map(); let rects = [];
  return {
    set(r) { rects = r; },
    held: (id) => [...down.values()].includes(id),
    input(k, px, py, e) {
      if (k === 'up') { down.delete(e.pointerId); return null; }
      const r = rects.find((q) => px >= q.X && px <= q.X + q.W && py >= q.Y && py <= q.Y + q.H);
      if (k === 'down') { if (r) down.set(e.pointerId, r.id); return r ? r.id : null; }
      if (down.has(e.pointerId)) { if (r) down.set(e.pointerId, r.id); else down.delete(e.pointerId); }
      return null;
    },
  };
}
function drawBtn(x, X, Y, W, H, txt, col, dark, on) {
  x.fillStyle = shade(col, on ? (dark ? -0.1 : 0.3) : (dark ? -0.4 : 0.72)); x.fillRect(X, Y, W, H);
  x.strokeStyle = col; x.lineWidth = 3; x.strokeRect(X, Y, W, H);
  label(x, txt, X + W / 2, Y + H / 2, Math.min(22, H * 0.36), inkOf(dark));
}

// ---------- Mini-Volleyball ----------
// Von der Seite, Netz in der Mitte. ◀ ▶ halten = laufen, „Hoch“ = springen. Ball darf nicht auf deiner Seite den Boden berühren.
// Bis 7 Punkte.
export function volleyball(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], W = 200, H = 110, NET = 34, PR = 9, BR = 4.5, G = 160, WIN = 7;
  const pl = [{ x: 50, y: 0, vx: 0, vy: 0 }, { x: 150, y: 0, vx: 0, vy: 0 }];
  const sc = [0, 0], ball = { x: 50, y: 60, vx: 0, vy: 0 };
  let t = 0, serve = 0, pause = 1.2, win = null, endT = 0, msg = null;
  const HB = holdButtons();
  const reset = (s) => { serve = s; ball.x = s ? 150 : 50; ball.y = 70; ball.vx = 0; ball.vy = 0; pl[0].x = 50; pl[1].x = 150; pause = 1.2; };
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark);
    const u = Math.max(1, Math.min((cw - 20) / W, (ch - 140) / H)), ox = (cw - W * u) / 2, oy = 40 + H * u;
    const S = (wx, wy) => [ox + wx * u, oy - wy * u];
    x.fillStyle = dark ? '#5a4a35' : '#f1dca7'; x.fillRect(ox, oy, W * u, 14);
    x.strokeStyle = ink; x.lineWidth = 2; pline(x, ox, oy, ox + W * u, oy, 3);
    const [nx, ny] = S(W / 2, NET); x.strokeStyle = ink; x.lineWidth = 4; x.beginPath(); x.moveTo(nx, oy); x.lineTo(nx, ny); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(nx - 4, ny + k * (oy - ny) / 6); x.lineTo(nx + 4, ny + k * (oy - ny) / 6); x.stroke(); }
    pl.forEach((p, i) => {
      const [px, py] = S(p.x, p.y);
      x.fillStyle = P[i].color; x.beginPath(); x.arc(px, py, PR * u, Math.PI, 0); x.closePath(); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
      const dir = Math.sign(ball.x - p.x) || (i ? -1 : 1); x.fillStyle = '#fff'; x.beginPath(); x.arc(px + dir * PR * u * 0.35, py - PR * u * 0.55, PR * u * 0.2, 0, Math.PI * 2); x.fill();
      x.fillStyle = ink; x.beginPath(); x.arc(px + dir * PR * u * 0.42, py - PR * u * 0.55, PR * u * 0.09, 0, Math.PI * 2); x.fill();
    });
    const [bx, by] = S(ball.x, ball.y);
    x.fillStyle = 'rgba(0,0,0,.15)'; x.beginPath(); x.ellipse(bx, oy + 3, BR * u, BR * u * 0.3, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fffbe9'; pcirc(x, bx, by, BR * u, 9); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
    x.strokeStyle = '#e0a106'; x.beginPath(); x.arc(bx, by, BR * u * 0.6, t * 3, t * 3 + 2); x.stroke();
    label(x, `${P[0].name} ${sc[0]}`, 20, 22, 22, P[0].color, 'left'); label(x, `${sc[1]} ${P[1].name}`, cw - 20, 22, 22, P[1].color, 'right');
    label(x, `bis ${WIN}`, cw / 2, 22, 14, muted(dark));
    const bw = Math.min(110, cw * 0.11), bh = 64, by2 = ch - bh - 10, rects = [];
    [0, 1].forEach((i) => {
      const base = i ? cw - 3 * bw - 30 : 10;
      [['l', '◀'], ['j', 'Hoch'], ['r', '▶']].forEach(([id, txt], k) => { const X = base + k * (bw + 5); rects.push({ id: i + id, X, Y: by2, W: bw, H: bh }); drawBtn(x, X, by2, bw, bh, txt, P[i].color, dark, HB.held(i + id)); });
    });
    HB.set(rects);
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    else if (win !== null) banner(x, cw, ch, `${P[win].name} gewinnt!`, P[win].color, dark);
    else if (msg) banner(x, cw, ch, msg.txt, msg.c, dark);
  };
  const step = (dt) => {
    t += dt;
    if (win !== null) return (endT += dt) > 2.2 ? { w: win, detail: `${P[0].name} ${sc[0]} : ${sc[1]} ${P[1].name}` } : false;
    if (t < 3) return false;
    if (msg && (msg.l -= dt) <= 0) msg = null;
    pl.forEach((p, i) => {
      const dir = (HB.held(i + 'r') ? 1 : 0) - (HB.held(i + 'l') ? 1 : 0);
      p.vx = dir * 70;
      if (HB.held(i + 'j') && p.y <= 0) p.vy = 95;
      p.vy -= G * 1.4 * dt; p.y = Math.max(0, p.y + p.vy * dt); if (p.y === 0) p.vy = Math.max(0, p.vy);
      p.x = clamp(p.x + p.vx * dt, i ? W / 2 + PR + 2 : PR, i ? W - PR : W / 2 - PR - 2);
    });
    if (pause > 0) { pause -= dt; return false; }
    const N = 4, h2 = dt / N;
    for (let k = 0; k < N; k++) {
      ball.vy -= G * h2; ball.x += ball.vx * h2; ball.y += ball.vy * h2;
      if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx); } if (ball.x > W - BR) { ball.x = W - BR; ball.vx = -Math.abs(ball.vx); }
      if (ball.y < NET + BR && Math.abs(ball.x - W / 2) < BR + 1.5) {   // Netz
        if (ball.y > NET) { ball.vy = Math.abs(ball.vy) * 0.7; ball.y = NET + BR; } else { ball.vx = (ball.x < W / 2 ? -1 : 1) * Math.abs(ball.vx) * 0.8; ball.x = W / 2 + (ball.x < W / 2 ? -1 : 1) * (BR + 1.6); }
      }
      for (const p of pl) {   // Kopf-Kollision (Halbkreis)
        const dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy);
        if (d < PR + BR && dy > -1) {
          const nx = dx / d, ny = dy / d; ball.x = p.x + nx * (PR + BR); ball.y = p.y + ny * (PR + BR);
          const rv = (ball.vx - p.vx) * nx + (ball.vy - p.vy) * ny;
          if (rv < 0) { ball.vx -= 1.9 * rv * nx; ball.vy -= 1.9 * rv * ny; }
          ball.vx = clamp(ball.vx + p.vx * 0.3, -120, 120); ball.vy = clamp(Math.max(ball.vy, 70), -150, 150);
        }
      }
      if (ball.y <= BR) {
        const loser = ball.x < W / 2 ? 0 : 1; sc[1 - loser]++;
        msg = { txt: `Punkt für ${P[1 - loser].name}`, c: P[1 - loser].color, l: 1 };
        if (sc[1 - loser] >= WIN) win = 1 - loser; else reset(loser);
        break;
      }
    }
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py, e) => HB.input(k, px, py, e));
  return p;
}

// ---------- Laser-Arena ----------
// Jeder steht an seiner Seite und rutscht hoch und runter (Finger auf der eigenen Seite ziehen). „Feuer“ schießt einen Laser,
// der an den Spiegeln in der Mitte abprallt. Die Spiegel drehen sich langsam. Getroffen = ein Leben weg, 3 Leben.
export function laserArena(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], W = 200, H = 120, MAX = 3;
  const pl = [{ y: 60, hp: MAX, cd: 0, inv: 0, aim: 0 }, { y: 60, hp: MAX, cd: 0, inv: 0, aim: Math.PI }];
  const R = rng((Date.now() & 0xffff) + 3);
  const mirrors = Array.from({ length: 5 }, (_, k) => ({ x: 60 + R() * 80, y: 15 + (k + 0.5) * (H - 30) / 5, a: R() * Math.PI, w: 14 + R() * 8, sp: (R() - 0.5) * 0.6 }));
  const beams = [];
  let t = 0, win = null, endT = 0, rects = [];
  const PX = [10, W - 10];
  const segOf = (m) => [m.x - Math.cos(m.a) * m.w / 2, m.y - Math.sin(m.a) * m.w / 2, m.x + Math.cos(m.a) * m.w / 2, m.y + Math.sin(m.a) * m.w / 2];
  function cast(i) {
    let x0 = PX[i], y0 = pl[i].y, dx = i ? -1 : 1, dy = Math.tan(pl[i].aim2 || 0) * (i ? -1 : 1); const L = Math.hypot(dx, dy); dx /= L; dy /= L;
    const pts = [[x0, y0]]; let hit = null;
    for (let b = 0; b < 6; b++) {
      let best = 1e9, nrm = null, who = null;
      const walls = [[0, 0, W, 0], [0, H, W, H]];
      for (const s of [...mirrors.map(segOf), ...walls]) {
        const ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
        const tt = ((s[0] - x0) * ey - (s[1] - y0) * ex) / den, u = ((s[0] - x0) * dy - (s[1] - y0) * dx) / den;
        if (tt > 0.01 && u >= 0 && u <= 1 && tt < best) { best = tt; const l = Math.hypot(ex, ey); nrm = [-ey / l, ex / l]; who = null; }
      }
      pl.forEach((p, k) => { const px = PX[k]; if (dx === 0) return; const tt = (px - x0) / dx; if (tt > 0.01 && tt < best) { const yy = y0 + dy * tt; if (Math.abs(yy - p.y) < 6) { best = tt; who = k; nrm = null; } } });
      const sideT = dx > 0 ? (W - x0) / dx : -x0 / dx;
      if (best > sideT && who === null) { best = sideT; nrm = null; }
      x0 += dx * best; y0 += dy * best; pts.push([x0, y0]);
      if (who !== null) { hit = who; break; }
      if (!nrm) break;
      const d = dx * nrm[0] + dy * nrm[1]; dx -= 2 * d * nrm[0]; dy -= 2 * d * nrm[1];
    }
    return { pts, hit };
  }
  const fire = (i) => {
    const p = pl[i]; if (t < 3 || win !== null || p.cd > 0) return;
    p.cd = 1.1; const r = cast(i); beams.push({ i, pts: r.pts, l: 0.35 });
    if (r.hit !== null && r.hit !== undefined && pl[r.hit].inv <= 0) { const q = pl[r.hit]; q.hp--; q.inv = 1; if (q.hp <= 0) win = 1 - r.hit; }
  };
  const drag = new Map();
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark);
    const u = Math.max(1, Math.min((cw - 20) / W, (ch - 130) / H)), ox = (cw - W * u) / 2, oy = 34;
    const S = (wx, wy) => [ox + wx * u, oy + wy * u];
    x.fillStyle = dark ? '#151925' : '#1f2433'; x.fillRect(ox, oy, W * u, H * u);
    for (const m of mirrors) { const s = segOf(m); x.strokeStyle = '#bfe6ff'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(...S(s[0], s[1])); x.lineTo(...S(s[2], s[3])); x.stroke(); }
    // Zielvorschau (1. Abschnitt)
    pl.forEach((p, i) => { const r = cast(i); x.strokeStyle = shade(P[i].color, 0.3); x.globalAlpha = 0.35; x.setLineDash([4, 6]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(...S(...r.pts[0])); x.lineTo(...S(...r.pts[1])); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; });
    for (const b of beams) { x.strokeStyle = P[b.i].color; x.globalAlpha = Math.min(1, b.l * 3); x.lineWidth = 4; x.beginPath(); b.pts.forEach((q, k) => (k ? x.lineTo(...S(...q)) : x.moveTo(...S(...q)))); x.stroke(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); x.globalAlpha = 1; }
    pl.forEach((p, i) => {
      if (p.inv > 0 && Math.floor(t * 12) % 2) return;
      const [px, py] = S(PX[i], p.y); x.fillStyle = P[i].color; pcirc(x, px, py, 6 * u, 3 + i); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
      label(x, `${P[i].name} ${'♥'.repeat(p.hp)}${'♡'.repeat(MAX - p.hp)}`, i ? cw - 20 : 20, 18, 18, P[i].color, i ? 'right' : 'left');
    });
    const bw = Math.min(140, cw * 0.14), bh = 64, by = ch - bh - 8; rects = [];
    [0, 1].forEach((i) => { const X = i ? cw - bw - 10 : 10; rects.push({ i, X, Y: by, W: bw, H: bh }); drawBtn(x, X, by, bw, bh, pl[i].cd > 0 ? '…' : 'Feuer', P[i].color, dark, false); });
    label(x, 'Finger auf deiner Seite hoch/runter = bewegen · seitlich = zielen', cw / 2, ch - 40, 14, muted(dark));
    pl.forEach((p) => { p._u = u; p._oy = oy; p._ox = ox; });
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (win !== null) banner(x, cw, ch, `${P[win].name} gewinnt!`, P[win].color, dark);
  };
  const step = (dt) => {
    t += dt;
    for (let i = beams.length - 1; i >= 0; i--) if ((beams[i].l -= dt) <= 0) beams.splice(i, 1);
    if (win !== null) return (endT += dt) > 2.2 ? { w: win, detail: `${P[0].name} ${pl[0].hp} Leben · ${P[1].name} ${pl[1].hp} Leben` } : false;
    if (t < 3) return false;
    for (const m of mirrors) m.a += m.sp * dt;
    pl.forEach((p) => { p.cd = Math.max(0, p.cd - dt); p.inv = Math.max(0, p.inv - dt); });
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py, e) => {
    const w = cv.getBoundingClientRect().width, i = px < w / 2 ? 0 : 1;
    if (k === 'down') { const b = rects.find((q) => px >= q.X && px <= q.X + q.W && py >= q.Y && py <= q.Y + q.H); if (b) { fire(b.i); return; } drag.set(e.pointerId, { i, x0: px }); }
    const d = drag.get(e.pointerId); if (!d) return;
    if (k === 'up') { drag.delete(e.pointerId); return; }
    const q = pl[d.i]; if (!q._u) return;
    q.y = clamp((py - q._oy) / q._u, 6, H - 6);
    q.aim2 = clamp((px - d.x0) / 300, -0.6, 0.6) * (d.i ? -1 : 1);   // seitlich ziehen = Winkel
  });
  return p;
}

// ---------- Schwerkraft-Wechsel ----------
// Zwei Gänge übereinander. Die Figur läuft von selbst. Tippen in deinem Gang = Schwerkraft umdrehen (Boden ↔ Decke).
// Hindernisse an Boden oder Decke: umdrehen, bevor du dagegen läufst. Wer zuerst 400 m schafft, gewinnt.
export function schwerkraft(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], LEN = 400;
  const R = rng((Date.now() & 0xffff) + 7), obs = [];
  for (let m = 30; m < LEN - 10; m += 14 + R() * 14) obs.push({ x: m, top: R() < 0.5, w: 3 + R() * 3 });
  const pl = P.map(() => ({ x: 0, y: 0, vy: 0, top: false, v: 9, stun: 0, hits: 0, fin: 0 }));
  let t = 0, win = null, endT = 0;
  const flip = (i) => { const p = pl[i]; if (t < 3 || p.fin) return; if (Math.abs(p.vy) < 0.01) { p.top = !p.top; } };
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark);
    const lh = (ch - 60) / 2, view = 36, sc = cw / view;
    pl.forEach((p, i) => {
      const y0 = 40 + i * (lh + 10), cam = p.x - 8, gh = lh - 40, gy0 = y0 + 20;
      x.fillStyle = shade(P[i].color, dark ? -0.6 : 0.86); x.fillRect(0, y0, cw, lh);
      x.fillStyle = dark ? '#3a3f4c' : '#c9cbd3'; x.fillRect(0, y0, cw, 20); x.fillRect(0, y0 + lh - 20, cw, 20);
      x.strokeStyle = ink; x.lineWidth = 2; pline(x, 0, gy0, cw, gy0, 2 + i); pline(x, 0, gy0 + gh, cw, gy0 + gh, 5 + i);
      for (const o of obs) { if (o.x + o.w < cam || o.x > cam + view) continue; const sx = (o.x - cam) * sc, ww = o.w * sc, hh = gh * 0.45; x.fillStyle = '#d2453a'; x.fillRect(sx, o.top ? gy0 : gy0 + gh - hh, ww, hh); x.strokeStyle = ink; x.strokeRect(sx, o.top ? gy0 : gy0 + gh - hh, ww, hh); }
      if (LEN >= cam && LEN <= cam + view) { const sx = (LEN - cam) * sc; x.fillStyle = ink; for (let k = 0; k < 6; k++) if (k % 2) x.fillRect(sx, gy0 + k * gh / 6, 8, gh / 6); }
      const px = (p.x - cam) * sc, py = gy0 + gh - (p.y / 10) * gh, s = p.top ? -1 : 1;
      x.save(); x.translate(px, py); x.scale(1, s); x.translate(0, 0);
      x.strokeStyle = P[i].color; x.lineWidth = 4; x.lineCap = 'round'; const leg = Math.sin(p.x * 1.4) * 10;
      x.beginPath(); x.arc(0, -40, 8, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.moveTo(0, -32); x.lineTo(0, -14); x.lineTo(leg, 0); x.moveTo(0, -14); x.lineTo(-leg, 0); x.moveTo(0, -26); x.lineTo(10, -18); x.stroke();
      x.restore();
      label(x, `${P[i].name}  ${Math.min(LEN, Math.round(p.x))} m${p.fin ? ' · im Ziel!' : p.stun > 0 ? ' · autsch' : ''}  ·  Tippen = umdrehen`, 12, y0 + 10, 14, P[i].color, 'left');
    });
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (win !== null) banner(x, cw, ch, `${P[win].name} gewinnt!`, P[win].color, dark);
  };
  const step = (dt) => {
    t += dt;
    if (win !== null) return (endT += dt) > 2.2 ? { w: win, detail: pl.map((p, i) => `${P[i].name} ${p.hits}× angestoßen`).join(' · ') } : false;
    if (t < 3) return false;
    pl.forEach((p) => {
      if (p.fin) return;
      p.stun = Math.max(0, p.stun - dt);
      p.v = Math.min(14, p.v + dt * 0.5);
      const target = p.top ? 10 : 0;
      p.vy += (target > p.y ? 1 : -1) * 120 * dt; p.y += p.vy * dt;
      if ((p.top && p.y >= 10) || (!p.top && p.y <= 0)) { p.y = target; p.vy = 0; }
      const old = p.x; p.x += (p.stun > 0 ? p.v * 0.3 : p.v) * dt;
      for (const o of obs) if (old < o.x + o.w && p.x > o.x && p.stun <= 0) {
        const onSide = o.top ? p.y > 5.5 : p.y < 4.5;
        if (onSide) { p.stun = 0.9; p.hits++; p.v = Math.max(6, p.v - 3); p.x = o.x - 0.3; }
      }
      if (p.x >= LEN) p.fin = t;
    });
    if (pl[0].fin || pl[1].fin) win = pl[0].fin && (!pl[1].fin || pl[0].fin <= pl[1].fin) ? 0 : 1;
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py) => { if (k === 'down') { const r = cv.getBoundingClientRect(); flip(py < r.height / 2 ? 0 : 1); } });
  return p;
}
