// Duo-Paket 1: Tauziehen, Armdrücken, Dart-Duell – zu zweit an einem Gerät, im Papier-Look.
// Jedes Spiel: run(fx, A, B) → Promise<{ w: 0|1|null, detail } | null bei Abbruch>
import { FONT, isDark, inkOf, paper, pline, pcirc, hatch, shade, canvasBox, turnCard } from './sketch.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Gemeinsamer Rahmen: Canvas, Schleife, Abbruch. step(dt, now) → true = fertig
export function arena(fx, draw, step) {
  fx.stage.replaceChildren();
  const C = canvasBox(fx.stage);
  let last = performance.now(), raf = 0, done = false;
  const stop = () => { done = true; cancelAnimationFrame(raf); C.ro.disconnect(); };
  return new Promise((resolve) => {
    const loop = (now) => {
      if (done) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const r = step(dt, now);
      draw(C.begin(), C.cw, C.ch, now);
      if (r !== undefined && r !== false) { stop(); resolve(r); return; }
      raf = requestAnimationFrame(loop);
    };
    fx.signal.addEventListener('abort', () => { stop(); resolve(null); }, { once: true });
    raf = requestAnimationFrame(loop);
  }).then((r) => r);
}
// Zeiger auf dem Canvas in CSS-Pixeln
export function onPointer(cv, fn) {
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } fn('down', ...at(e), e); });
  cv.addEventListener('pointermove', (e) => fn('move', ...at(e), e));
  cv.addEventListener('pointerup', (e) => fn('up', ...at(e), e));
  cv.addEventListener('pointercancel', (e) => fn('up', ...at(e), e));
}
export function label(x, txt, cx, cy, size, col, align = 'center') { x.font = `700 ${size}px ${FONT}`; x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(txt, cx, cy); }
export function banner(x, cw, ch, txt, col, dark) {
  x.save(); x.font = `800 ${Math.min(72, cw / 9)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = dark ? '#1b1f28' : '#fbfaf5'; x.strokeText(txt, cw / 2, ch * 0.24); x.fillStyle = col; x.fillText(txt, cw / 2, ch * 0.24); x.restore();
}
// Countdown-Phase: liefert Text für die ersten 3 s
export const cdText = (t) => (t < 1 ? '3' : t < 2 ? '2' : t < 3 ? '1' : t < 3.6 ? 'Los!' : '');

// ---------- Tauziehen ----------
// Beide tippen auf ihre Hälfte. Volltreffer: tippen, wenn der eigene Kraftring voll ist = doppelter Zug.
export function tauziehen(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B];
  let t = 0, pos = 0, vel = 0, win = null, endT = 0, cv = null;
  const ring = [0, 0.5], flash = [0, 0], taps = [0, 0], perfect = [0, 0];
  const pull = (i) => {
    if (t < 3 || win !== null) return;
    const ph = ring[i] % 1, good = ph > 0.8;
    const f = good ? 0.075 : 0.035;
    vel += (i === 0 ? -1 : 1) * f * 6; taps[i]++; if (good) { perfect[i]++; flash[i] = 1; }
  };
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark);
    const cy = ch * 0.5, mid = cw / 2, span = cw * 0.36, mx = mid + pos * span;
    // Zonen
    [0, 1].forEach((i) => { const zx = i ? mid + span : 0, zw = mid - span; hatch(x, zx, cy - 70, zw, 140, P[i].color, 8, 0.25); });
    x.strokeStyle = ink; x.lineWidth = 2; pline(x, mid - span, cy - 90, mid - span, cy + 90, 3); pline(x, mid + span, cy - 90, mid + span, cy + 90, 4);
    // Seil
    x.strokeStyle = dark ? '#c9a46a' : '#9c7440'; x.lineWidth = 7; x.lineCap = 'round';
    x.beginPath(); x.moveTo(cw * 0.04, cy + Math.sin(t * 7) * 2); x.quadraticCurveTo(mx, cy + 8 + Math.abs(vel) * 10, cw * 0.96, cy - Math.sin(t * 7) * 2); x.stroke();
    // Figuren
    [0, 1].forEach((i) => {
      const fx0 = clamp(mx + (i ? 1 : -1) * span * 0.8, 70, cw - 70), lean = (i ? 1 : -1) * (0.35 + Math.min(0.4, Math.abs(vel) * 0.4)), col = P[i].color;
      x.save(); x.translate(fx0, cy + 6); x.rotate(lean); x.strokeStyle = col; x.lineWidth = 4;
      pcirc(x, 0, -62, 13, i + 2); x.stroke(); pline(x, 0, -49, 0, -10, 5 + i); pline(x, 0, -10, -14, 22, 7 + i); pline(x, 0, -10, 14, 22, 9 + i); pline(x, 0, -38, (i ? -1 : 1) * 30, -24, 11 + i);
      x.restore();
    });
    // Markierung am Seil
    x.fillStyle = '#e0453a'; pcirc(x, mx, cy + 4, 11, 21); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
    // Tipp-Felder mit Kraftring
    [0, 1].forEach((i) => {
      const bx = i ? cw * 0.75 : cw * 0.25, by = ch * 0.82, r = Math.min(64, cw * 0.07), ph = ring[i] % 1;
      x.fillStyle = shade(P[i].color, dark ? -0.35 : 0.75); pcirc(x, bx, by, r, 30 + i); x.fill();
      x.strokeStyle = P[i].color; x.lineWidth = 6; x.beginPath(); x.arc(bx, by, r + 8, -Math.PI / 2, -Math.PI / 2 + ph * Math.PI * 2); x.stroke();
      if (ph > 0.8) { x.strokeStyle = '#2fa463'; x.lineWidth = 3; x.beginPath(); x.arc(bx, by, r + 15, 0, Math.PI * 2); x.stroke(); }
      if (flash[i] > 0) label(x, 'Volltreffer!', bx, by - r - 32, 18, '#2fa463');
      label(x, P[i].name, bx, by, 20, ink); label(x, 'tippen', bx, by + 22, 13, dark ? '#aab' : '#667');
    });
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (win !== null) banner(x, cw, ch, `${P[win].name} gewinnt!`, P[win].color, dark);
    else if (t > 3) label(x, 'Tippe, wenn dein Ring voll ist = doppelter Zug', cw / 2, ch * 0.1, 16, dark ? '#aab' : '#556');
  };
  const step = (dt) => {
    t += dt; flash[0] = Math.max(0, flash[0] - dt * 2); flash[1] = Math.max(0, flash[1] - dt * 2);
    ring[0] += dt * 0.9; ring[1] += dt * 0.9;
    if (win === null) {
      pos = clamp(pos + vel * dt, -1, 1); vel *= Math.pow(0.08, dt);
      if (pos <= -1) win = 0; else if (pos >= 1) win = 1;
      if (t > 63 && win === null) win = pos < 0 ? 0 : pos > 0 ? 1 : 2;   // nach 60 s entscheidet die Seite
    } else if ((endT += dt) > 2) return { w: win === 2 ? null : win, detail: `${P[0].name} ${taps[0]} Züge (${perfect[0]} Volltreffer) · ${P[1].name} ${taps[1]} Züge (${perfect[1]} Volltreffer)` };
    return false;
  };
  const p = arena(fx, draw, step);
  cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px) => { if (k === 'down') pull(px < cv.getBoundingClientRect().width / 2 ? 0 : 1); });
  return p;
}

// ---------- Armdrücken ----------
// Ein Zeiger pendelt auf jedem Kraftbalken. Tippen im grünen Bereich drückt den Arm des anderen runter,
// daneben verliert man etwas Kraft. Der grüne Bereich wird kleiner, je näher man am Sieg ist.
export function armdruecken(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B];
  let t = 0, ang = 0, win = null, endT = 0, shake = 0;
  const needle = [0, 0.37], spd = [1.1, 1.1], hits = [0, 0], miss = [0, 0], fb = [null, null];
  const zone = (i) => { const lead = i === 0 ? -ang : ang; return 0.16 - Math.max(0, lead) * 0.08; };   // Breite des grünen Bereichs
  const ndl = (i) => (Math.sin(needle[i] * Math.PI) + 1) / 2;   // 0..1
  const tap = (i) => {
    if (t < 3 || win !== null) return;
    const ok = Math.abs(ndl(i) - 0.5) < zone(i) / 2;
    if (ok) { ang += (i === 0 ? -1 : 1) * 0.16; hits[i]++; shake = 6; spd[i] = Math.min(2.2, spd[i] + 0.08); fb[i] = { t: 0.6, ok: true }; }
    else { ang += (i === 0 ? 1 : -1) * 0.04; miss[i]++; fb[i] = { t: 0.6, ok: false }; }
  };
  const draw = (x, cw, ch) => {
    paper(x, cw, ch, dark);
    const cx = cw / 2 + (shake > 0.3 ? (Math.random() - 0.5) * shake : 0), cy = ch * 0.42;
    // Tisch
    x.fillStyle = dark ? '#5a4632' : '#c9a57a'; x.strokeStyle = ink; x.lineWidth = 2.5;
    x.beginPath(); x.rect(cw * 0.2, cy + 40, cw * 0.6, 26); x.fill(); x.stroke();
    // Arme von der Seite: Ellbogen auf dem Tisch, Hände treffen sich oben. Gewinnt A (ang → -1), wird die Hand auf B's Seite gedrückt.
    const L = Math.min(150, cw * 0.13), top = cy + 40, d = clamp(-ang, -1, 1);
    const hx = cx + d * L * 0.85, hy = top - Math.sqrt(Math.max(0, 1 - d * d * 0.72)) * L - 8;
    [0, 1].forEach((i) => {
      const ex = cx + (i ? 1 : -1) * L * 0.6, sx = cx + (i ? 1 : -1) * L * 1.7, sy = top + 70;
      x.lineCap = 'round'; x.lineJoin = 'round';
      x.strokeStyle = P[i].color; x.lineWidth = 24; x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, top - 6); x.lineTo(hx, hy); x.stroke();
      x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, top - 6); x.lineTo(hx, hy); x.stroke();
    });
    x.fillStyle = dark ? '#e8c9a0' : '#f2d2a9'; pcirc(x, hx, hy, 22, 7); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke();
    // Kraftbalken
    [0, 1].forEach((i) => {
      const bw = Math.min(320, cw * 0.36), bx = i ? cw * 0.75 - bw / 2 : cw * 0.25 - bw / 2, by = ch * 0.78, z = zone(i);
      x.fillStyle = dark ? '#2a2f3b' : '#eceae2'; x.fillRect(bx, by, bw, 26);
      x.fillStyle = '#2fa463'; x.fillRect(bx + bw * (0.5 - z / 2), by, bw * z, 26);
      x.strokeStyle = ink; x.lineWidth = 2; x.strokeRect(bx, by, bw, 26);
      const nx = bx + bw * ndl(i); x.fillStyle = P[i].color; x.beginPath(); x.moveTo(nx, by - 4); x.lineTo(nx - 9, by - 18); x.lineTo(nx + 9, by - 18); x.fill(); x.fillRect(nx - 2, by - 4, 4, 34);
      label(x, `${P[i].name} – tippe im Grünen`, bx + bw / 2, by + 52, 17, ink);
      if (fb[i]) label(x, fb[i].ok ? 'Drück!' : 'Daneben', bx + bw / 2, by - 36, 20, fb[i].ok ? '#2fa463' : '#d2453a');
    });
    const c = cdText(t); if (c) banner(x, cw, ch, c, ink, dark);
    if (win !== null) banner(x, cw, ch, `${P[win].name} gewinnt!`, P[win].color, dark);
  };
  const step = (dt) => {
    t += dt; shake = Math.max(0, shake - dt * 30);
    [0, 1].forEach((i) => { needle[i] += dt * spd[i]; if (fb[i] && (fb[i].t -= dt) <= 0) fb[i] = null; });
    if (win === null && t > 3) {
      ang += Math.sin(t * 2.3) * 0.004;   // leichtes Zittern
      if (ang <= -1) win = 0; else if (ang >= 1) win = 1;
    } else if (win !== null && (endT += dt) > 2) return { w: win, detail: `${P[0].name} ${hits[0]} Treffer, ${miss[0]} daneben · ${P[1].name} ${hits[1]} Treffer, ${miss[1]} daneben` };
    return false;
  };
  const p = arena(fx, draw, step);
  const cv = fx.stage.querySelector('canvas');
  onPointer(cv, (k, px) => { if (k === 'down') tap(px < cv.getBoundingClientRect().width / 2 ? 0 : 1); });
  return p;
}

// ---------- Dart-Duell ----------
// Echte Dartscheibe. Finger auflegen = zielen (die Hand zittert), loslassen = werfen.
// Abwechselnd je 3 Pfeile, 5 Runden. Mehr Punkte gewinnt.
const SEG = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// Radien relativ zum Außenrand des Doppelrings (offizielle Maße in mm / 170)
const RB = 6.35 / 170, RO = 15.9 / 170, T1 = 99 / 170, T2 = 107 / 170, D1 = 162 / 170;
export function scoreAt(dx, dy) {   // dx, dy relativ zur Scheibenmitte, Einheit = Radius Doppelring außen
  const d = Math.hypot(dx, dy);
  if (d <= RB) return { v: 50, t: 'Bull' };
  if (d <= RO) return { v: 25, t: '25' };
  if (d > 1) return { v: 0, t: 'Daneben' };
  let a = Math.atan2(dx, -dy) * 180 / Math.PI; a = (a + 360 + 9) % 360;
  const n = SEG[Math.floor(a / 18)];
  if (d >= D1) return { v: n * 2, t: `D${n}` };
  if (d >= T1 && d <= T2) return { v: n * 3, t: `T${n}` };
  return { v: n, t: String(n) };
}
export function dartduell(fx, A, B) {
  const dark = isDark(), ink = inkOf(dark), P = [A, B], ROUNDS = 5;
  const tot = [0, 0];
  const playTurn = (pi, rnd) => {
    let t = 0, aim = null, darts = [], left = 3, pend = 0, msg = null;
    const draw = (x, cw, ch) => {
      paper(x, cw, ch, dark);
      const R = Math.min(cw, ch) * 0.34, cx = cw / 2, cy = ch * 0.53;
      // Scheibe
      x.fillStyle = '#1c1c1c'; x.beginPath(); x.arc(cx, cy, R * 1.12, 0, Math.PI * 2); x.fill();
      for (let k = 0; k < 20; k++) {
        const a0 = (k * 18 - 9 - 90) * Math.PI / 180, a1 = a0 + Math.PI / 10, even = k % 2 === 0;
        const ring = (r0, r1, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r1 * R, a0, a1); x.arc(cx, cy, r0 * R, a1, a0, true); x.closePath(); x.fill(); };
        ring(RO, T1, even ? '#1d1d1d' : '#efe3c4'); ring(T1, T2, even ? '#d2453a' : '#2fa463'); ring(T2, D1, even ? '#1d1d1d' : '#efe3c4'); ring(D1, 1, even ? '#d2453a' : '#2fa463');
        x.save(); x.translate(cx + Math.cos(a0 + Math.PI / 20) * R * 1.06, cy + Math.sin(a0 + Math.PI / 20) * R * 1.06); x.fillStyle = '#fff'; x.font = `700 ${R * 0.07}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(SEG[k], 0, 0); x.restore();
      }
      x.fillStyle = '#2fa463'; x.beginPath(); x.arc(cx, cy, RO * R, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#d2453a'; x.beginPath(); x.arc(cx, cy, RB * R, 0, Math.PI * 2); x.fill();
      // Pfeile
      for (const d of darts) {
        const px = cx + d.x * R, py = cy + d.y * R;
        x.strokeStyle = P[pi].color; x.lineWidth = 4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 18, py + 26); x.stroke();
        x.fillStyle = ink; x.beginPath(); x.arc(px, py, 3.5, 0, Math.PI * 2); x.fill();
      }
      // Zielkreuz mit Zittern
      if (aim) {
        const w = wob(), px = aim.x + w[0], py = aim.y + w[1];
        x.strokeStyle = P[pi].color; x.lineWidth = 2.5; x.beginPath(); x.arc(px, py, 14, 0, Math.PI * 2); x.moveTo(px - 22, py); x.lineTo(px + 22, py); x.moveTo(px, py - 22); x.lineTo(px, py + 22); x.stroke();
      }
      label(x, `${P[pi].name} · Runde ${rnd + 1} von ${ROUNDS} · noch ${left} ${left === 1 ? 'Pfeil' : 'Pfeile'}`, cw / 2, 28, 18, ink);
      label(x, `${P[0].name} ${tot[0]}   ·   ${P[1].name} ${tot[1]}`, cw / 2, 54, 15, dark ? '#aab' : '#556');
      label(x, darts.length ? darts.map((d) => d.s.t).join('  ·  ') : 'Finger auflegen = zielen, loslassen = werfen', cw / 2, ch - 30, 17, ink);
      if (msg) banner(x, cw, ch, msg.txt, msg.col, dark);
    };
    const wob = () => { const k = 7 + darts.length * 2; return [Math.sin(t * 3.1) * k + Math.sin(t * 7.3) * k * 0.4, Math.cos(t * 2.6) * k + Math.sin(t * 5.9) * k * 0.4]; };
    const step = (dt) => {
      t += dt;
      if (msg) { msg.l -= dt; if (msg.l <= 0) msg = null; }
      if (left === 0 && !msg && (pend += dt) > 0.9) return { pts: darts.reduce((s, d) => s + d.s.v, 0) };
      return false;
    };
    const p = arena(fx, draw, step);
    const cv = fx.stage.querySelector('canvas');
    onPointer(cv, (k, px, py) => {
      if (left <= 0) return;
      if (k === 'down' || (k === 'move' && aim)) aim = { x: px, y: py - 60 };   // Ziel etwas über dem Finger, damit man es sieht
      if (k === 'up' && aim) {
        const r = cv.getBoundingClientRect(), R = Math.min(r.width, r.height) * 0.34, w = wob();
        const dx = (aim.x + w[0] - r.width / 2) / R, dy = (aim.y + w[1] - r.height * 0.53) / R, s = scoreAt(dx, dy);
        darts.push({ x: dx, y: dy, s }); left--; aim = null;
        msg = { txt: s.v ? `${s.t === 'Bull' ? 'BULLSEYE!' : s.t} · ${s.v}` : 'Daneben', col: s.v >= 50 ? '#d2453a' : s.v ? P[pi].color : '#888', l: 0.7 };
      }
    });
    return p;
  };
  return (async () => {
    for (let rnd = 0; rnd < ROUNDS; rnd++) {
      for (const pi of [0, 1]) {
        if (!await turnCard(fx, P[pi], `${P[pi].name} wirft`, `Runde ${rnd + 1} von ${ROUNDS} · Stand ${tot[0]} : ${tot[1]}`, 'Werfen', 'target')) return null;
        const r = await playTurn(pi, rnd);
        if (!r) return null;
        tot[pi] += r.pts;
      }
    }
    return { w: tot[0] > tot[1] ? 0 : tot[1] > tot[0] ? 1 : null, detail: `${P[0].name} ${tot[0]} · ${P[1].name} ${tot[1]} Punkte` };
  })();
}
