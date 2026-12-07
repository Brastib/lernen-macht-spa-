// Duo-Paket 3: Völkerball, Ballon-Lanzen, Lava steigt – zu zweit an einem Gerät, im Papier-Look.
import { isDark, inkOf, paper, pline, pcirc, hatch, shade, rng } from './sketch.js';
import { arena, onPointer, label, banner, cdText, clamp } from './duo1.js';

const muted = (dark) => (dark ? '#aab' : '#556');
const lives = (n, max) => '♥'.repeat(n) + '♡'.repeat(Math.max(0, max - n));

// ---------- Völkerball ----------
// Von oben, jeder auf seiner Hälfte. Finger halten = Figur läuft dorthin. Schnell wischen = Ball werfen (wenn man einen hat).
// Ball liegt still auf deiner Seite → hinlaufen und aufheben. Getroffen = ein Leben weg. 3 Leben.
export function voelkerball(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], MAX = 3;
  const W = 160, H = 90, PR = 4.5, BR = 2.2;
  const pl = [{ x: 30, y: 45, tx: 30, ty: 45, hp: MAX, ball: null, inv: 0, hit: 0 }, { x: 130, y: 45, tx: 130, ty: 45, hp: MAX, ball: null, inv: 0, hit: 0 }];
  const balls = [{ x: 50, y: 45, vx: 0, vy: 0, live: false, from: -1 }, { x: 110, y: 45, vx: 0, vy: 0, live: false, from: -1 }];
  let t = 0, win = null, endT = 0, sc = 1, ox = 0, oy = 0;
  const ptr = new Map();
  const toW = (sx, sy) => [(sx - ox) / sc, (sy - oy) / sc];
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark);
    sc = Math.max(0.5, Math.min((cw - 30) / W, (ch - 90) / H)); ox = (cw - W * sc) / 2; oy = (ch - H * sc) / 2 + 20;
    x.fillStyle = dark ? '#243026' : '#e6f2df'; x.fillRect(ox, oy, W * sc, H * sc);
    [0, 1].forEach((i) => hatch(x, ox + i * W / 2 * sc, oy, W / 2 * sc, H * sc, P[i].color, 14, 0.08));
    x.strokeStyle = ink; x.lineWidth = 2.5; x.strokeRect(ox, oy, W * sc, H * sc); pline(x, ox + W / 2 * sc, oy, ox + W / 2 * sc, oy + H * sc, 4);
    for (const b of balls) {
      if (pl.some((p) => p.ball === b)) continue;
      const bx = ox + b.x * sc, by = oy + b.y * sc;
      x.fillStyle = 'rgba(0,0,0,.15)'; x.beginPath(); x.arc(bx + 2, by + 3, BR * sc, 0, Math.PI * 2); x.fill();
      x.fillStyle = b.live ? '#f2b632' : '#d9822b'; pcirc(x, bx, by, BR * sc, 3); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
    }
    pl.forEach((p, i) => {
      const px = ox + p.x * sc, py = oy + p.y * sc, r = PR * sc;
      if (p.inv > 0 && Math.floor(t * 12) % 2) return;
      x.fillStyle = 'rgba(0,0,0,.15)'; x.beginPath(); x.ellipse(px + 2, py + r * 0.9, r * 0.9, r * 0.35, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = shade(P[i].color, dark ? -0.1 : 0.1); pcirc(x, px, py, r, 10 + i); x.fill(); x.strokeStyle = ink; x.lineWidth = 2.5; x.stroke();
      const face = i ? -1 : 1; x.fillStyle = '#fff'; x.beginPath(); x.arc(px + face * r * 0.35, py - r * 0.2, r * 0.2, 0, Math.PI * 2); x.fill();
      x.fillStyle = ink; x.beginPath(); x.arc(px + face * r * 0.42, py - r * 0.2, r * 0.09, 0, Math.PI * 2); x.fill();
      if (p.ball) { x.fillStyle = '#d9822b'; pcirc(x, px + face * r * 0.95, py + r * 0.4, BR * sc * 0.9, 5); x.fill(); x.strokeStyle = ink; x.lineWidth = 1.5; x.stroke(); }
      label(x, `${P[i].name} ${lives(p.hp, MAX)}`, i ? cw - 20 : 20, 26, 20, P[i].color, i ? 'right' : 'left');
    });
    label(x, 'Finger halten = laufen · schnell wischen = werfen · Ball liegen sehen = hinlaufen', cw / 2, ch - 22, 15, muted(dark));
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (win !== null) banner(x, cw, ch, `${P[win].name} gewinnt!`, P[win].color, dark);
  };
  const step = (dt) => {
    t += dt;
    if (win !== null) return (endT += dt) > 2.2 ? { w: win, detail: `${P[0].name} ${pl[0].hp} Leben · ${P[1].name} ${pl[1].hp} Leben` } : false;
    if (t < 3) return false;
    pl.forEach((p, i) => {
      p.inv = Math.max(0, p.inv - dt);
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), sp = 55 * dt;
      if (d > 0.5) { p.x += dx / d * Math.min(d, sp); p.y += dy / d * Math.min(d, sp); }
      p.x = clamp(p.x, i ? W / 2 + PR : PR, i ? W - PR : W / 2 - PR); p.y = clamp(p.y, PR, H - PR);
      // aufheben
      if (!p.ball) for (const b of balls) if (!b.live && !pl.some((q) => q.ball === b) && Math.hypot(b.x - p.x, b.y - p.y) < PR + BR + 1) { p.ball = b; break; }
    });
    for (const b of balls) {
      if (pl.some((p) => p.ball === b)) continue;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy); } if (b.y > H - BR) { b.y = H - BR; b.vy = -Math.abs(b.vy); }
      if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.6; b.live = false; } if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx) * 0.6; b.live = false; }
      const v = Math.hypot(b.vx, b.vy), fr = (b.live ? 6 : 60) * dt;
      if (v <= fr) { b.vx = b.vy = 0; b.live = false; } else { b.vx -= b.vx / v * fr; b.vy -= b.vy / v * fr; }
      if (b.live) pl.forEach((p, i) => {
        if (i === b.from || p.inv > 0) return;
        if (Math.hypot(b.x - p.x, b.y - p.y) < PR + BR) { p.hp--; p.inv = 1.2; b.live = false; b.vx *= -0.3; b.vy *= -0.3; if (p.hp <= 0) win = 1 - i; }
      });
      if (!b.live && Math.hypot(b.vx, b.vy) < 25) { b.vx *= Math.pow(0.02, dt); b.vy *= Math.pow(0.02, dt); }
    }
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py, e) => {
    if (t < 3 || win !== null) return;
    const [wx, wy] = toW(px, py), now = performance.now();
    if (k === 'down') { const i = wx < W / 2 ? 0 : 1; ptr.set(e.pointerId, { i, sx: wx, sy: wy, t0: now }); pl[i].tx = wx; pl[i].ty = wy; return; }
    const q = ptr.get(e.pointerId); if (!q) return;
    const p0 = pl[q.i];
    if (k === 'move') { p0.tx = wx; p0.ty = wy; return; }
    ptr.delete(e.pointerId);
    const dx = wx - q.sx, dy = wy - q.sy, d = Math.hypot(dx, dy), dtm = now - q.t0;
    if (p0.ball && d > 8 && dtm < 280) {   // Wurf
      const b = p0.ball, sp = clamp(d / (dtm / 1000) * 0.9, 90, 170);
      p0.ball = null; b.x = p0.x + dx / d * (PR + BR + 1); b.y = p0.y + dy / d * (PR + BR + 1); b.vx = dx / d * sp; b.vy = dy / d * sp; b.live = true; b.from = q.i;
      p0.tx = p0.x; p0.ty = p0.y;
    }
  });
  return p;
}

// ---------- Ballon-Lanzen ----------
// Von der Seite. Jeder hat zwei Flatter-Knöpfe unten auf seiner Seite (◀ ▶). Wer höher ist, sticht beim Zusammenstoß
// einen Ballon des anderen kaputt. 3 Ballons, ohne Ballon fällt man – wer zuerst 2 Runden gewinnt.
export function ballonLanzen(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], wins = [0, 0];
  const BAL = ['#ff6b8a', '#ffd166', '#5ad1ff'];
  function round(rn) {
    const W = 160, H = 100, G = 70;
    const pl = [{ x: 35, y: 60, vx: 0, vy: 0, n: 3, inv: 0, fall: false, dir: 1 }, { x: 125, y: 60, vx: 0, vy: 0, n: 3, inv: 0, fall: false, dir: -1 }];
    const pops = [];
    let t = 0, sc = 1, ox = 0, oy = 0, win = null, endT = 0, btn = [];
    const flap = (i, d) => { const p = pl[i]; if (t < 3 || win !== null || p.fall) return; p.vy = Math.min(p.vy, 0) - 38; p.vx = clamp(p.vx + d * 14, -45, 45); p.dir = d; p.flapT = 0.15; };
    const draw = (x, cw, ch) => {
      paper(x, cw, ch, dark);
      sc = Math.max(0.5, Math.min((cw - 20) / W, (ch - 150) / H)); ox = (cw - W * sc) / 2; oy = 40;
      const S = (wx, wy) => [ox + wx * sc, oy + wy * sc];
      // Wasser unten, Plattformen
      x.fillStyle = dark ? '#1e3550' : '#cfe6f7'; x.fillRect(ox, oy + (H - 6) * sc, W * sc, 6 * sc);
      x.strokeStyle = ink; x.lineWidth = 2; for (const [px0, py0, pw] of [[20, 70, 30], [110, 70, 30], [65, 42, 30]]) { x.fillStyle = dark ? '#5a4632' : '#c9a57a'; x.fillRect(...S(px0, py0), pw * sc, 3 * sc); x.strokeRect(...S(px0, py0), pw * sc, 3 * sc); }
      pl.forEach((p, i) => {
        if (p.inv > 0 && Math.floor(t * 12) % 2) return;
        const [px, py] = S(p.x, p.y), u = sc;
        // Ballons
        for (let k = 0; k < p.n; k++) {
          const bx = px + (k - (p.n - 1) / 2) * 3.2 * u, by = py - 11 * u - Math.abs(k - (p.n - 1) / 2) * 0.8 * u;
          x.strokeStyle = ink; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py - 4 * u); x.lineTo(bx, by + 2.6 * u); x.stroke();
          x.fillStyle = BAL[k]; x.beginPath(); x.ellipse(bx, by, 2.2 * u, 2.7 * u, 0, 0, Math.PI * 2); x.fill(); x.stroke();
        }
        // Reiter mit Lanze
        x.fillStyle = P[i].color; pcirc(x, px, py, 3.2 * u, 20 + i); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
        x.strokeStyle = ink; x.lineWidth = 2.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + p.dir * 7 * u, py - 1.5 * u); x.stroke();
        const wing = p.flapT > 0 ? -1 : 1; x.strokeStyle = P[i].color; x.lineWidth = 3; x.beginPath(); x.moveTo(px - 3 * u, py); x.lineTo(px - 6 * u, py - wing * 2.5 * u); x.moveTo(px + 3 * u, py); x.lineTo(px + 6 * u, py - wing * 2.5 * u); x.stroke();
        label(x, `${P[i].name}  ${'●'.repeat(wins[i])}${'○'.repeat(2 - wins[i])}`, i ? cw - 20 : 20, 22, 20, P[i].color, i ? 'right' : 'left');
      });
      for (const q of pops) { const [qx, qy] = S(q.x, q.y); x.strokeStyle = q.c; x.lineWidth = 3; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, r = (1 - q.l) * 30; x.beginPath(); x.moveTo(qx + Math.cos(a) * r * 0.5, qy + Math.sin(a) * r * 0.5); x.lineTo(qx + Math.cos(a) * r, qy + Math.sin(a) * r); x.stroke(); } }
      // Knöpfe
      btn = [];
      [0, 1].forEach((i) => {
        const bw = Math.min(120, cw * 0.12), by = ch - 70, base = i ? cw - 2 * bw - 30 : 20;
        [-1, 1].forEach((d, k) => {
          const bx = base + k * (bw + 10); btn.push({ i, d, x: bx, y: by, w: bw, h: 56 });
          x.fillStyle = shade(P[i].color, dark ? -0.35 : 0.7); x.fillRect(bx, by, bw, 56); x.strokeStyle = P[i].color; x.lineWidth = 2.5; x.strokeRect(bx, by, bw, 56);
          label(x, d < 0 ? '◀ flattern' : 'flattern ▶', bx + bw / 2, by + 28, 17, ink);
        });
      });
      const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
      else if (win !== null) banner(x, cw, ch, `${P[win].name} holt die Runde`, P[win].color, dark);
    };
    const step = (dt) => {
      t += dt;
      for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].l -= dt * 2) <= 0) pops.splice(i, 1);
      if (t < 3) return false;
      pl.forEach((p) => {
        p.inv = Math.max(0, p.inv - dt); p.flapT = Math.max(0, (p.flapT || 0) - dt);
        p.vy += (p.fall ? G * 2 : G) * dt; p.vy = clamp(p.vy, -60, 90); p.vx *= Math.pow(0.6, dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < -4) p.x = W + 4; if (p.x > W + 4) p.x = -4;   // links raus = rechts rein
        if (p.y < 14) { p.y = 14; p.vy = Math.abs(p.vy) * 0.3; }
        for (const [px0, py0, pw] of [[20, 70, 30], [110, 70, 30], [65, 42, 30]]) if (!p.fall && p.vy > 0 && p.x > px0 && p.x < px0 + pw && p.y > py0 - 3.5 && p.y < py0 + 1) { p.y = py0 - 3.5; p.vy = 0; }
        if (p.y > H - 6) { p.y = H - 6; p.vy = -32; if (!p.fall && p.inv <= 0 && p.n > 0) { p.n--; p.inv = 1.5; pops.push({ x: p.x, y: p.y - 11, l: 1, c: '#5ad1ff' }); if (p.n === 0) p.fall = true; } }   // Wasser kostet einen Ballon
      });
      const [a, b] = pl;
      if (win === null && !a.fall && !b.fall && Math.hypot(a.x - b.x, a.y - b.y) < 8) {
        if (Math.abs(a.y - b.y) > 1.2) {
          const lo = a.y > b.y ? 0 : 1, L = pl[lo];
          if (L.inv <= 0) { L.n--; L.inv = 1.2; pops.push({ x: L.x, y: L.y - 11, l: 1, c: BAL[L.n] || '#fff' }); if (L.n <= 0) L.fall = true; }
        }
        const dx = Math.sign(a.x - b.x) || 1; a.vx = dx * 40; b.vx = -dx * 40; a.vy -= 10; b.vy -= 10;
      }
      if (win === null) pl.forEach((p, i) => { if (p.fall && p.y >= H - 6.5) win = 1 - i; });
      if (win !== null && (endT += dt) > 2) return { win };
      return false;
    };
    const p = arena(fx, draw, step);
    const cv = fx.stage.querySelector('canvas');
    onPointer(cv, (k, px, py) => { if (k !== 'down') return; const b = btn.find((q) => px >= q.x && px <= q.x + q.w && py >= q.y && py <= q.y + q.h); if (b) flap(b.i, b.d); });
    return p;
  }
  return (async () => {
    for (let rn = 0; wins[0] < 2 && wins[1] < 2; rn++) { const r = await round(rn); if (!r) return null; wins[r.win]++; }
    return { w: wins[0] >= 2 ? 0 : 1, detail: `${P[0].name} ${wins[0]} : ${wins[1]} ${P[1].name}` };
  })();
}

// ---------- Lava steigt ----------
// Jeder hat seine eigene Spalte mit denselben Plattformen. Die Figur hüpft von selbst.
// Finger links oder rechts in deiner Spalte halten = in diese Richtung steuern. Die Lava steigt immer schneller.
export function lavaSteigt(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B];
  const CW = 60, seed = (Date.now() & 0xffff) + 1;
  const plats = []; { const R = rng(seed); let y = 0; plats.push({ x: 18, y: 8, w: 24 }); while (y < 3000) { y += 9 + R() * 9; plats.push({ x: 3 + R() * (CW - 21), y, w: 13 + R() * 6 }); } }
  const pl = [0, 1].map(() => ({ x: 30, y: 10, vy: 0, steer: 0, best: 10, dead: false }));
  let t = 0, lava = -15, win = null, endT = 0;
  const hold = new Map();
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark);
    const colW = cw / 2, sc = colW / CW, viewH = ch / sc;
    [0, 1].forEach((i) => {
      const p = pl[i], x0 = i * colW, cam = Math.max(0, p.y - viewH * 0.4);
      const S = (wx, wy) => [x0 + wx * sc, ch - (wy - cam) * sc];
      x.save(); x.beginPath(); x.rect(x0, 0, colW, ch); x.clip();
      hatch(x, x0, 0, colW, ch, P[i].color, 16, 0.07);
      x.strokeStyle = ink; x.lineWidth = 2;
      for (const q of plats) { if (q.y < cam - 5 || q.y > cam + viewH + 5) continue; const [qx, qy] = S(q.x, q.y); x.fillStyle = dark ? '#6b5640' : '#b8916a'; x.fillRect(qx, qy, q.w * sc, 2.2 * sc); x.strokeRect(qx, qy, q.w * sc, 2.2 * sc); }
      // Lava
      const [, ly] = S(0, lava);
      if (ly < ch) {
        const g = x.createLinearGradient(0, ly, 0, ch); g.addColorStop(0, '#ff8a3d'); g.addColorStop(1, '#b3261e'); x.fillStyle = g;
        x.beginPath(); x.moveTo(x0, ch); for (let k = 0; k <= 12; k++) { const xx = x0 + k / 12 * colW; x.lineTo(xx, ly + Math.sin(t * 4 + k * 1.3) * 4); } x.lineTo(x0 + colW, ch); x.fill();
      }
      // Figur
      const [px, py] = S(p.x, p.y), r = 3 * sc;
      if (!p.dead) { x.fillStyle = P[i].color; pcirc(x, px, py - r, r, 30 + i); x.fill(); x.strokeStyle = ink; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(px + p.steer * r * 0.4, py - r * 1.2, r * 0.25, 0, Math.PI * 2); x.fill(); }
      x.restore();
      label(x, `${P[i].name}  ${Math.round(p.best)} m`, x0 + colW / 2, 24, 20, P[i].color);
    });
    x.strokeStyle = ink; x.lineWidth = 3; pline(x, cw / 2, 0, cw / 2, ch, 9);
    label(x, 'Finger links/rechts in deiner Spalte halten = steuern', cw / 2, ch - 18, 14, muted(dark));
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (win !== null) banner(x, cw, ch, win === 2 ? 'Unentschieden!' : `${P[win].name} gewinnt!`, win === 2 ? ink : P[win].color, dark);
  };
  const step = (dt) => {
    t += dt;
    if (win !== null) return (endT += dt) > 2.2 ? { w: win === 2 ? null : win, detail: `${P[0].name} ${Math.round(pl[0].best)} m · ${P[1].name} ${Math.round(pl[1].best)} m` } : false;
    if (t < 3) return false;
    const el = t - 3;
    lava += (2.2 + el * 0.12) * dt;
    pl.forEach((p) => {
      if (p.dead) return;
      p.x += p.steer * 38 * dt; if (p.x < 0) p.x += CW; if (p.x > CW) p.x -= CW;
      const oldY = p.y; p.vy -= 95 * dt; p.y += p.vy * dt;
      if (p.vy < 0) for (const q of plats) if (oldY >= q.y && p.y <= q.y && p.x > q.x - 1 && p.x < q.x + q.w + 1) { p.y = q.y; p.vy = 52; break; }
      p.best = Math.max(p.best, p.y);
      if (p.y < lava) p.dead = true;
    });
    const d = pl.map((p) => p.dead);
    if (d[0] && d[1]) win = pl[0].best > pl[1].best ? 0 : pl[1].best > pl[0].best ? 1 : 2;
    else if (d[0]) win = 1; else if (d[1]) win = 0;
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  const upd = () => { pl[0].steer = 0; pl[1].steer = 0; for (const v of hold.values()) pl[v.i].steer = v.d; };
  onPointer(cv, (k, px, py, e) => {
    const w = cv.getBoundingClientRect().width, i = px < w / 2 ? 0 : 1, rel = (px - i * w / 2) / (w / 2);
    if (k === 'up') hold.delete(e.pointerId); else if (k === 'down' || hold.has(e.pointerId)) hold.set(e.pointerId, { i, d: rel < 0.5 ? -1 : 1 });
    upd();
  });
  return p;
}
