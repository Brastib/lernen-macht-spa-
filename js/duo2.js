// Duo-Paket 2: Mini-Curling, Heiße Kartoffel, Maulwurf hauen – zu zweit an einem Gerät, im Papier-Look.
import { isDark, inkOf, paper, pline, pcirc, hatch, shade, turnCard } from './sketch.js';
import { arena, onPointer, label, banner, cdText, clamp } from './duo1.js';

const muted = (dark) => (dark ? '#aab' : '#556');

// ---------- Mini-Curling ----------
// Von oben. Abwechselnd je 4 Steine pro Durchgang, 2 Durchgänge. Stein nach hinten ziehen und loslassen.
// Während der Stein rutscht: vor dem Stein hin und her wischen = weniger Reibung (er rutscht weiter).
// Wertung pro Durchgang: wer den Stein am nächsten zur Mitte hat, bekommt 1 Punkt für jeden eigenen Stein,
// der näher ist als der beste Stein des anderen.
export function curling(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], ENDS = 2, PER = 4;
  const total = [0, 0];
  // Feld in Welt-Einheiten: Länge 100 (x), Breite 24 (y). Haus bei x = 85.
  const W = 100, Hh = 24, HX = 85, HR = 6, SR = 1.1;
  function playEnd(endNo, first) {
    const stones = []; let turn = first, thrown = [0, 0], moving = null, aim = null, sweepT = 0, msg = null, result = null, t = 0, lastSweep = null;
    let sc = 1, ox = 0, oy = 0;
    const toS = (wx, wy) => [ox + wx * sc, oy + wy * sc], toW = (sx, sy) => [(sx - ox) / sc, (sy - oy) / sc];
    const score = () => {
      const live = stones.filter((s) => !s.out).map((s) => ({ ...s, d: Math.hypot(s.x - HX, s.y - Hh / 2) })).filter((s) => s.d <= HR + SR).sort((a, b) => a.d - b.d);
      if (!live.length) return { who: null, n: 0 };
      const who = live[0].p, other = live.find((s) => s.p !== who), lim = other ? other.d : Infinity;
      return { who, n: live.filter((s) => s.p === who && s.d < lim).length };
    };
    const draw = (x, cw, ch) => {
      paper(x, cw, ch, dark);
      sc = Math.max(0.5, Math.min((cw - 40) / W, (ch - 150) / Hh)); ox = (cw - W * sc) / 2; oy = (ch - Hh * sc) / 2 + 10;
      // Eis
      x.fillStyle = dark ? '#28344a' : '#e8f3fb'; x.fillRect(ox, oy, W * sc, Hh * sc);
      x.strokeStyle = ink; x.lineWidth = 2; x.strokeRect(ox, oy, W * sc, Hh * sc);
      // Haus
      const [hx, hy] = toS(HX, Hh / 2);
      [[HR, '#3157e0'], [HR * 0.66, dark ? '#28344a' : '#e8f3fb'], [HR * 0.36, '#d2453a'], [HR * 0.12, dark ? '#28344a' : '#e8f3fb']].forEach(([r, c]) => { x.fillStyle = c; x.beginPath(); x.arc(hx, hy, r * sc, 0, Math.PI * 2); x.fill(); });
      x.strokeStyle = shade('#3157e0', -0.3); x.lineWidth = 1; x.beginPath(); x.arc(hx, hy, HR * sc, 0, Math.PI * 2); x.stroke();
      // Abwurflinie
      x.strokeStyle = ink; x.setLineDash([6, 6]); pline(x, ...toS(15, 0), ...toS(15, Hh), 3); x.setLineDash([]);
      // Steine
      for (const s of stones) {
        if (s.out) continue;
        const [sx, sy] = toS(s.x, s.y), r = SR * sc;
        x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.arc(sx + 2, sy + 3, r, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#9aa0aa'; x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.fill();
        x.fillStyle = P[s.p].color; x.beginPath(); x.arc(sx, sy, r * 0.68, 0, Math.PI * 2); x.fill();
        x.strokeStyle = ink; x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.stroke();
        x.fillStyle = shade(P[s.p].color, -0.35); x.fillRect(sx - r * 0.12, sy - r * 0.55, r * 0.24, r * 0.6);
      }
      // Zielen
      if (aim) {
        const [sx, sy] = toS(8, Hh / 2), dx = aim.x0 - aim.x1, dy = aim.y0 - aim.y1;
        x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - dx, sy - dy); x.stroke();
        x.fillStyle = P[turn].color; for (let k = 1; k < 10; k++) { x.globalAlpha = 1 - k / 11; x.beginPath(); x.arc(sx + dx * k * 0.35, sy + dy * k * 0.35, 4, 0, Math.PI * 2); x.fill(); }
        x.globalAlpha = 1; label(x, `Kraft ${Math.round(clamp(Math.hypot(dx, dy) / (sc * 20), 0, 1) * 100)} %`, sx, sy - 40, 16, ink);
      } else if (!moving && !result) {
        const [sx, sy] = toS(8, Hh / 2); x.fillStyle = P[turn].color; x.globalAlpha = 0.6 + Math.sin(t * 5) * 0.2; x.beginPath(); x.arc(sx, sy, SR * sc, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
      }
      if (moving && sweepT > 0) { const [sx, sy] = toS(moving.x + 3, moving.y); label(x, 'Wischen!', sx, sy - SR * sc - 16, 16, '#2fa463'); }
      label(x, `Durchgang ${endNo + 1} von ${ENDS}  ·  ${P[0].name} ${total[0]} : ${total[1]} ${P[1].name}`, cw / 2, 24, 17, ink);
      label(x, result ? '' : moving ? 'Vor dem Stein hin und her wischen = er rutscht weiter' : `${P[turn].name} ist dran · Stein ${thrown[turn] + 1} von ${PER} · vom Stein nach links ziehen, loslassen`, cw / 2, ch - 26, 15, muted(dark));
      [0, 1].forEach((i) => { for (let k = 0; k < PER - thrown[i]; k++) { x.fillStyle = P[i].color; x.beginPath(); x.arc(i ? cw - 24 - k * 20 : 24 + k * 20, 54, 7, 0, Math.PI * 2); x.fill(); } });
      if (msg) banner(x, cw, ch, msg, result && result.who != null ? P[result.who].color : ink, dark);
    };
    const step = (dt) => {
      t += dt; sweepT = Math.max(0, sweepT - dt);
      if (moving || stones.some((s) => s.vx || s.vy)) {
        for (const s of stones) {
          if (s.out || (!s.vx && !s.vy)) continue;
          const v = Math.hypot(s.vx, s.vy), fr = (s === moving && sweepT > 0 ? 2.2 : 4.4) * dt;
          if (v <= fr) { s.vx = 0; s.vy = 0; continue; }
          s.vx -= s.vx / v * fr; s.vy -= s.vy / v * fr;
          if (s === moving) s.vy += s.curl * dt * Math.min(1, v / 20);   // leichte Kurve
          s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.x > W + SR || s.y < -SR || s.y > Hh + SR) { s.out = true; s.vx = s.vy = 0; }
        }
        // Zusammenstöße (gleich schwere Steine)
        for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
          const a = stones[i], b = stones[j]; if (a.out || b.out) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d > 0 && d < SR * 2) {
            const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (rel > 0) { a.vx -= rel * nx * 0.95; a.vy -= rel * ny * 0.95; b.vx += rel * nx * 0.95; b.vy += rel * ny * 0.95; }
            const push = (SR * 2 - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
          }
        }
        if (stones.every((s) => s.out || (!s.vx && !s.vy))) {
          moving = null;
          if (thrown[0] + thrown[1] >= PER * 2) { result = score(); msg = result.who == null ? 'Kein Stein im Haus' : `${P[result.who].name} +${result.n}`; }
          else turn = 1 - turn;
        }
      }
      if (result && (result.t = (result.t || 0) + dt) > 2.2) return result;
      return false;
    };
    const p = arena(fx, draw, step);
    const cv = fx.stage.querySelector('canvas');
    onPointer(cv, (k, px, py) => {
      if (result) return;
      if (moving) {   // Wischen vor dem Stein
        if (k === 'move' && lastSweep) {
          const [wx, wy] = toW(px, py), dist = Math.hypot(px - lastSweep[0], py - lastSweep[1]);
          if (wx > moving.x && wx < moving.x + 14 && Math.abs(wy - moving.y) < 5 && dist > 6) sweepT = 0.25;
        }
        lastSweep = k === 'up' ? null : [px, py];
        return;
      }
      const [sx, sy] = toS(8, Hh / 2);
      if (k === 'down' && Math.hypot(px - sx, py - sy) < Math.max(50, SR * sc * 2.5)) aim = { x0: px, y0: py, x1: px, y1: py };
      else if (k === 'move' && aim) { aim.x1 = px; aim.y1 = py; }
      else if (k === 'up' && aim) {
        const dx = aim.x0 - aim.x1, dy = aim.y0 - aim.y1, pw = clamp(Math.hypot(dx, dy) / (sc * 20), 0, 1); aim = null;
        if (pw < 0.08 || dx <= 0) return;
        const ang = Math.atan2(dy, dx), v = 12 + pw * 17;
        const s = { p: turn, x: 8, y: Hh / 2, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, curl: (Math.random() - 0.5) * 1.2 };
        stones.push(s); moving = s; thrown[turn]++;
      }
    });
    return p;
  }
  return (async () => {
    for (let e = 0; e < ENDS; e++) {
      const first = e % 2;
      if (!await turnCard(fx, P[first], `Durchgang ${e + 1} von ${ENDS}`, `${P[first].name} fängt an · Stand ${total[0]} : ${total[1]}`, 'Los', 'curling')) return null;
      const r = await playEnd(e, first);
      if (!r) return null;
      if (r.who != null) total[r.who] += r.n;
    }
    return { w: total[0] > total[1] ? 0 : total[1] > total[0] ? 1 : null, detail: `${P[0].name} ${total[0]} · ${P[1].name} ${total[1]} Punkte` };
  })();
}

// ---------- Heiße Kartoffel ----------
// Die Kartoffel fliegt hin und her. Kommt sie bei dir an, tippst du auf deine Hand = fangen und zurückwerfen.
// Zu früh getippt = sie rutscht dir aus der Hand (kurz warten). Die Zündschnur brennt heimlich ab.
// Wer sie hält, wenn sie platzt, verliert die Runde. Wer zuerst 2 Runden gewinnt, gewinnt.
export function kartoffel(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], wins = [0, 0];
  function round(rn, startSide) {
    let t = 0, side = startSide, fly = 0, flyDur = 0.9, holdT = 0, fuse = 9 + Math.random() * 10, boom = null, endT = 0, fumble = [0, 0], catches = [0, 0];
    const draw = (x, cw, ch) => {
      paper(x, cw, ch, dark);
      const hx = [cw * 0.14, cw * 0.86], hy = ch * 0.6;
      // Hände / Felder
      [0, 1].forEach((i) => {
        const r = Math.min(90, cw * 0.09), active = !boom && side === i && fly <= 0;
        x.fillStyle = shade(P[i].color, dark ? -0.3 : 0.75); pcirc(x, hx[i], hy, r, 40 + i); x.fill();
        x.strokeStyle = active ? P[i].color : ink; x.lineWidth = active ? 5 : 2; x.stroke();
        label(x, P[i].name, hx[i], hy + r + 24, 20, ink); label(x, fumble[i] > 0 ? 'Rutscht weg!' : active ? 'TIPPEN = werfen' : '', hx[i], hy - r - 22, 17, fumble[i] > 0 ? '#d2453a' : P[i].color);
        label(x, '●'.repeat(wins[i]) + '○'.repeat(2 - wins[i]), hx[i], 30, 22, P[i].color);
      });
      // Kartoffel
      let px, py;
      if (fly > 0) { const u = 1 - fly / flyDur, from = hx[1 - side], to = hx[side]; px = from + (to - from) * u; py = hy - Math.sin(u * Math.PI) * ch * 0.35; }
      else { px = hx[side]; py = hy - 10; }
      if (!boom) {
        const heat = clamp(t / fuse, 0, 1), wob = Math.sin(t * (10 + heat * 30)) * heat * 4;
        x.save(); x.translate(px + wob, py); x.rotate(t * (fly > 0 ? 8 : 0.5));
        x.fillStyle = `rgb(${190 + heat * 60 | 0},${150 - heat * 90 | 0},${90 - heat * 60 | 0})`; x.beginPath(); x.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2); x.fill();
        x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
        x.fillStyle = shade('#8a5a2a', -0.2); [[-12, -6], [8, 4], [14, -9], [-4, 10]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 2.4, 0, Math.PI * 2); x.fill(); });
        x.restore();
        // Dampf
        x.strokeStyle = dark ? 'rgba(255,255,255,.35)' : 'rgba(90,90,100,.35)'; x.lineWidth = 2;
        for (let k = 0; k < 3; k++) { const s = (t * 1.5 + k / 3) % 1; x.globalAlpha = 1 - s; x.beginPath(); x.moveTo(px - 10 + k * 10, py - 26 - s * 40); x.quadraticCurveTo(px - 4 + k * 10, py - 36 - s * 40, px - 10 + k * 10, py - 46 - s * 40); x.stroke(); }
        x.globalAlpha = 1;
      } else {
        for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, r = boom.t * 260; x.fillStyle = k % 2 ? '#f2b632' : '#d2453a'; x.beginPath(); x.arc(boom.x + Math.cos(a) * r, boom.y + Math.sin(a) * r, 10 * (1 - boom.t), 0, Math.PI * 2); x.fill(); }
      }
      const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
      else if (boom) banner(x, cw, ch, `Puff! ${P[1 - boom.loser].name} holt die Runde`, P[1 - boom.loser].color, dark);
      else label(x, `Runde ${rn + 1} · Wann platzt sie? Keiner weiß es …`, cw / 2, ch * 0.12, 16, muted(dark));
    };
    const step = (dt) => {
      t += dt; fumble[0] = Math.max(0, fumble[0] - dt); fumble[1] = Math.max(0, fumble[1] - dt);
      if (t < 3) return false;
      if (!boom) {
        if (fly > 0) fly -= dt; else holdT += dt;
        if (t - 3 > fuse && fly <= 0) { const cvs = fx.stage.querySelector('canvas'), r = cvs.getBoundingClientRect(); boom = { t: 0, loser: side, x: side ? r.width * 0.86 : r.width * 0.14, y: r.height * 0.6 }; }
      } else { boom.t = Math.min(1, boom.t + dt * 2); if ((endT += dt) > 2.2) return { loser: boom.loser, catches }; }
      return false;
    };
    const tap = (i) => {
      if (t < 3 || boom || i !== side || fumble[i] > 0) return;
      if (fly > 0.12) { fumble[i] = 0.6; return; }   // zu früh
      side = 1 - side; flyDur = Math.max(0.45, 0.9 - (t - 3) * 0.012); fly = flyDur; catches[i]++;
    };
    const p = arena(fx, draw, step);
    const cv = fx.stage.querySelector('canvas');
    onPointer(cv, (k, px) => { if (k === 'down') tap(px < cv.getBoundingClientRect().width / 2 ? 0 : 1); });
    return p;
  }
  return (async () => {
    for (let rn = 0; wins[0] < 2 && wins[1] < 2; rn++) {
      const r = await round(rn, rn % 2);
      if (!r) return null;
      wins[1 - r.loser]++;
    }
    const w = wins[0] >= 2 ? 0 : 1;
    return { w, detail: `${P[0].name} ${wins[0]} : ${wins[1]} ${P[1].name}` };
  })();
}

// ---------- Maulwurf hauen ----------
// Jeder hat 9 Löcher auf seiner Hälfte. Maulwurf hauen = +1, goldener Maulwurf = +3, Bombe hauen = −2.
// 45 Sekunden, wer mehr Punkte hat, gewinnt.
export function maulwurf(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], DUR = 45;
  const pts = [0, 0], holes = [[], []], pops = [];
  for (let i = 0; i < 2; i++) for (let k = 0; k < 9; k++) holes[i].push({ m: null, up: 0, t: 0, hit: 0 });
  let t = 0, endT = 0, done = false, spawn = [0.6, 0.6];
  let geo = null;
  const layout = (cw, ch) => {
    const half = cw / 2, size = Math.min(half * 0.8, ch * 0.7), cell = size / 3;
    return [0, 1].map((i) => { const x0 = i * half + (half - size) / 2, y0 = (ch - size) / 2 + 20; return { x0, y0, cell }; });
  };
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark); geo = layout(cw, ch);
    x.strokeStyle = ink; x.lineWidth = 2; x.setLineDash([8, 8]); pline(x, cw / 2, 50, cw / 2, ch - 20, 5); x.setLineDash([]);
    [0, 1].forEach((i) => {
      const g = geo[i];
      hatch(x, g.x0 - 10, g.y0 - 10, g.cell * 3 + 20, g.cell * 3 + 20, '#6aa84f', 10, 0.18);
      label(x, `${P[i].name}  ${pts[i]}`, g.x0 + g.cell * 1.5, g.y0 - 30, 24, P[i].color);
      holes[i].forEach((hl, k) => {
        const cx = g.x0 + (k % 3 + 0.5) * g.cell, cy = g.y0 + (Math.floor(k / 3) + 0.5) * g.cell, r = g.cell * 0.34;
        x.fillStyle = dark ? '#121212' : '#4a3626'; x.beginPath(); x.ellipse(cx, cy + r * 0.45, r, r * 0.38, 0, 0, Math.PI * 2); x.fill();
        if (hl.m && hl.up > 0) {
          x.save(); x.beginPath(); x.rect(cx - r * 1.2, cy - r * 2, r * 2.4, r * 2.45); x.clip();
          const yy = cy + r * 0.45 - hl.up * r * 1.25;
          if (hl.m === 'bomb') {
            x.fillStyle = '#26262b'; x.beginPath(); x.arc(cx, yy, r * 0.62, 0, Math.PI * 2); x.fill();
            x.strokeStyle = '#f2b632'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx + r * 0.3, yy - r * 0.5); x.quadraticCurveTo(cx + r * 0.6, yy - r * 0.9, cx + r * 0.4, yy - r * 1.05); x.stroke();
            x.fillStyle = '#ff6a3d'; x.beginPath(); x.arc(cx + r * 0.4, yy - r * 1.08, 4 + Math.sin(t * 30) * 2, 0, Math.PI * 2); x.fill();
          } else {
            const gold = hl.m === 'gold';
            x.fillStyle = gold ? '#e0a106' : dark ? '#8a6a52' : '#7a5a44'; x.beginPath(); x.ellipse(cx, yy + r * 0.2, r * 0.62, r * 0.75, 0, 0, Math.PI * 2); x.fill();
            x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
            x.fillStyle = '#f2c4b0'; x.beginPath(); x.ellipse(cx, yy + r * 0.1, r * 0.2, r * 0.14, 0, 0, Math.PI * 2); x.fill();
            x.fillStyle = ink; const eye = hl.hit > 0 ? 'x' : 'o';
            if (eye === 'o') { x.beginPath(); x.arc(cx - r * 0.22, yy - r * 0.18, 3, 0, Math.PI * 2); x.arc(cx + r * 0.22, yy - r * 0.18, 3, 0, Math.PI * 2); x.fill(); }
            else { x.lineWidth = 2; [-1, 1].forEach((s) => { const ex = cx + s * r * 0.22, ey = yy - r * 0.18; x.beginPath(); x.moveTo(ex - 4, ey - 4); x.lineTo(ex + 4, ey + 4); x.moveTo(ex + 4, ey - 4); x.lineTo(ex - 4, ey + 4); x.stroke(); }); }
          }
          x.restore();
        }
        x.strokeStyle = dark ? '#2a1d14' : '#6b4e36'; x.lineWidth = 3; x.beginPath(); x.ellipse(cx, cy + r * 0.45, r, r * 0.38, 0, 0, Math.PI); x.stroke();
      });
    });
    for (const p of pops) { x.globalAlpha = p.l; label(x, p.txt, p.x, p.y - (1 - p.l) * 40, 22, p.col); }
    x.globalAlpha = 1;
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    else if (!done) label(x, `${Math.max(0, Math.ceil(DUR - (t - 3)))} s`, cw / 2, 24, 20, ink);
    if (done) banner(x, cw, ch, pts[0] === pts[1] ? 'Unentschieden!' : `${P[pts[0] > pts[1] ? 0 : 1].name} gewinnt!`, pts[0] === pts[1] ? ink : P[pts[0] > pts[1] ? 0 : 1].color, dark);
  };
  const step = (dt) => {
    t += dt;
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].l -= dt * 1.3) <= 0) pops.splice(i, 1);
    if (t < 3) return false;
    const el = t - 3;
    if (!done) {
      [0, 1].forEach((i) => {
        spawn[i] -= dt;
        if (spawn[i] <= 0) {
          spawn[i] = Math.max(0.35, 0.9 - el * 0.012) * (0.7 + Math.random() * 0.6);
          const free = holes[i].filter((hl) => !hl.m); if (free.length) {
            const hl = free[Math.floor(Math.random() * free.length)], r = Math.random();
            hl.m = r < 0.1 ? 'gold' : r < 0.27 ? 'bomb' : 'mole'; hl.t = Math.max(0.55, 1.2 - el * 0.012); hl.up = 0; hl.hit = 0;
          }
        }
        holes[i].forEach((hl) => {
          if (!hl.m) return;
          if (hl.hit > 0) { hl.hit -= dt; hl.up = Math.max(0, hl.up - dt * 5); if (hl.hit <= 0) hl.m = null; return; }
          hl.t -= dt; hl.up = hl.t > 0.15 ? Math.min(1, hl.up + dt * 7) : Math.max(0, hl.up - dt * 7);
          if (hl.t <= 0) hl.m = null;
        });
      });
      if (el >= DUR) done = true;
    } else if ((endT += dt) > 2.2) return { w: pts[0] > pts[1] ? 0 : pts[1] > pts[0] ? 1 : null, detail: `${P[0].name} ${pts[0]} · ${P[1].name} ${pts[1]} Punkte` };
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px, py) => {
    if (k !== 'down' || t < 3 || done || !geo) return;
    const i = px < cv.getBoundingClientRect().width / 2 ? 0 : 1, g = geo[i];
    const cx = Math.floor((px - g.x0) / g.cell), cy = Math.floor((py - g.y0 + g.cell * 0.15) / g.cell);
    if (cx < 0 || cx > 2 || cy < 0 || cy > 2) return;
    const hl = holes[i][cy * 3 + cx];
    if (!hl.m || hl.hit > 0 || hl.up < 0.35) return;
    const v = hl.m === 'gold' ? 3 : hl.m === 'bomb' ? -2 : 1;
    pts[i] += v; hl.hit = 0.35;
    if (hl.m === 'bomb') hl.m = null;
    pops.push({ txt: v > 0 ? `+${v}` : String(v), x: px, y: py - 30, l: 1, col: v > 0 ? (v === 3 ? '#e0a106' : '#2fa463') : '#d2453a' });
  });
  return p;
}
