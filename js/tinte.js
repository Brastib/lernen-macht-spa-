// Tintenbahn 2: Linien malen, damit flüssige Tinte aus dem Trichter ins Glas fließt. Ziel: möglichst 100 %.
// Unendlich viele Bahnen, zufällig erzeugt und mit jeder Bahn schwerer. Wenig Tinte und wenige Versuche = mehr Punkte.
// Allein: so lange, bis du eine Bahn mit weniger als 50 % nimmst oder aufgibst. Zu zweit: 3 gleiche Bahnen für beide.
import { h } from './ui.js';
import { FONT, isDark, inkOf, paper, pline, shade, canvasBox, chip, rng, turnCard } from './sketch.js';
import { banner, fit, nearest, rectSegs, drawThing } from './p9.js';

const TW = 1000, TH = 620, INK_MAX = 2400, CUPH = 110;   // Glas fasst immer mehr als alle Tropfen
const NP = 150, PR = 3.8, EMIT = 55;            // Tropfen, Radius, Tropfen pro Sekunde
const LINE = 2.2, STEP = 3;                    // halbe Liniendicke (Kollision), Abstand der Linienpunkte
const NAMES = ['Klecksweg', 'Tintenfall', 'Federkiel', 'Löschblatt', 'Füllerbahn', 'Tropfenpfad', 'Kleckserei', 'Patronenpass', 'Schreibtischtal', 'Heftrand'];
const BOOKC = ['#2f7cf6', '#e0483e', '#2fbf71', '#a46bff', '#ff9a3c', '#21b8c9'];

// ---------- Bahn erzeugen ----------
export function genLevel(n, seed) {
  const R = rng(seed), diff = Math.min(1, n / 12);
  const sx = 100 + R() * 800, s = [sx, 62 + R() * 20];
  let cx; do { cx = 120 + R() * 760; } while (Math.abs(cx - sx) < 300);
  const cupW = Math.round(130 - diff * 40), obs = [];
  let cb = TH - 18;
  if (R() < 0.25 + diff * 0.45) {   // Glas steht auf einem Bücherstapel
    cb = Math.round(TH - 70 - R() * (120 + diff * 120));
    const bw = cupW + 70 + R() * 50;
    obs.push({ k: 'book', x: cx - bw / 2, y: cb, w: bw, h: TH - cb, c: BOOKC[Math.floor(R() * BOOKC.length)] });
  }
  const ct = cb - CUPH;
  const free = (o) => {
    const pad = 26, bx0 = o.x - pad, by0 = o.y - pad, bx1 = o.x + o.w + pad, by1 = o.y + o.h + pad;
    if (bx1 > s[0] - 90 && bx0 < s[0] + 90 && by0 < s[1] + 110) return false;            // Trichter frei
    if (bx1 > cx - cupW / 2 - 50 && bx0 < cx + cupW / 2 + 50 && by1 > ct - 110) return false;   // Glas frei
    return obs.every((q) => bx1 < q.x || bx0 > q.x + q.w || by1 < q.y || by0 > q.y + q.h);
  };
  const want = 1 + Math.floor(diff * 3 + R() * 1.6);
  for (let k = 0, tries = 0; k < want && tries < 60; tries++) {
    const kind = ['book', 'ruler', 'eraser'][Math.floor(R() * 3)];
    const o = kind === 'ruler' ? { k: 'ruler', w: 200 + R() * 160, h: 30, a: (R() - 0.5) * 0.8 }
      : kind === 'eraser' ? { k: 'eraser', w: 110 + R() * 40, h: 48, a: (R() - 0.5) * 0.6 }
        : { k: 'book', w: 160 + R() * 90, h: 42 + R() * 10, a: (R() - 0.5) * 0.25, c: BOOKC[Math.floor(R() * BOOKC.length)] };
    o.x = 50 + R() * (TW - 100 - o.w); o.y = 150 + R() * (TH - 230 - o.h);
    if (free(o)) { obs.push(o); k++; }
  }
  return { name: `${NAMES[Math.floor(R() * NAMES.length)]} ${n + 1}`, s, cup: [cx, cb], cupW, obs, n };
}

export function inkpath(fx, A, B) {
  return (async () => {
    const solo = !B, P = [A, B].filter(Boolean), pts = P.map(() => 0), base = (Math.random() * 1e9) | 0;
    for (let li = 0; solo || li < 3; li++) {
      const L = genLevel(li, base + li * 7919);
      for (let pi = 0; pi < P.length; pi++) {
        if (fx.signal.aborted) return null;
        const ok = await turnCard(fx, P[pi], solo ? `Bahn ${li + 1}` : `${P[pi].name} ist dran`, `„${L.name}“ · bisher ${pts[pi]} Punkte${solo ? ' · mindestens 50 % ins Glas' : ''}`, 'Los geht’s', 'inkpath');
        if (!ok) return null;
        const r = await inkLevel(fx, P[pi], L, li, solo ? null : 3, P, pts, pi);
        if (!r) return null;
        pts[pi] += r.pts;
        if (solo && (r.quit || r.pct < 0.5)) return { score: pts[0] };
      }
    }
    return { w: pts[0] > pts[1] ? 0 : pts[1] > pts[0] ? 1 : null, detail: `${pts[0]} : ${pts[1]} Punkte` };
  })();
}

function inkLevel(fx, p, L, li, nL, P, pts, pi) {
  return new Promise((resolve) => {
    fx.stage.replaceChildren();
    const dark = isDark(), ink = inkOf(dark);
    const strokes = []; let cur = null, used = 0, tries = 1, mode = 'draw', msg = '', msgT = 0, done = false, raf = 0, last = 0;
    let drops = [], emitted = 0, emitAcc = 0, runT = 0, calmT = 0, best = 0, lastPct = 0, segGrid = null, hover = null;
    const stats = h('div.hsstats');
    const inkEl = h('b'), triesEl = h('b'), pctEl = h('b', { text: '–' });
    const meter = h('span.inkmeter', null, h('span.inkfill'));
    const upd = () => {
      inkEl.textContent = `${Math.round(used / INK_MAX * 100)} %`; triesEl.textContent = String(tries);
      meter.firstChild.style.width = `${Math.max(0, 100 - used / INK_MAX * 100)}%`; meter.firstChild.style.background = p.color;
    };
    stats.append(h('span.hsstat', null, h('small', { text: 'Bahn' }), h('b', { text: nL ? `${li + 1}/${nL}` : String(li + 1) })),
      h('span.hsstat', null, h('small', { text: 'Im Glas' }), pctEl),
      h('span.hsstat.inkstat', null, h('small', { text: 'Tinte übrig' }), meter),
      h('span.hsstat', null, h('small', { text: 'Versuch' }), triesEl),
      ...P.map((q, i) => h('span.hsstat.rcstat' + (i === pi ? '.on' : ''), { style: { '--pc': q.color } }, h('small', { text: P.length > 1 ? q.name : 'Punkte' }), h('b', { text: `${pts[i]} P` }))));
    const hud = h('div.hshud', null, chip(p), stats);
    const hint = h('p.hshint', { text: 'Mal Linien, über die die Tinte ins Glas fließt. Dann „Los!“. Ziel: 100 % im Glas, mit wenig Tinte.' });
    const host = h('div.hsarea');
    const undoB = h('button.btn.plbtn', { text: 'Rückgängig', on: { click: () => { if (mode === 'draw' && strokes.length) { used -= strokes.pop().len; upd(); } } } });
    const clearB = h('button.btn.plbtn', { text: 'Alles weg', on: { click: () => { if (mode === 'draw') { strokes.length = 0; used = 0; upd(); } } } });
    const skipB = h('button.btn.plbtn', { text: 'Aufgeben', on: { click: () => finish(0, 'Aufgegeben', true) } });
    const takeB = h('button.btn.plbtn', { text: 'Nehmen', style: { display: 'none' }, on: { click: () => take() } });
    const goB = h('button.btn.primary.plshot', { text: 'Los!', on: { click: () => (mode === 'draw' ? pour() : mode === 'pour' ? settle() : retry()) } });
    fx.stage.append(h('div.hswrap', null, hud, hint, host, h('div.plbar', null, undoB, clearB, skipB, h('span.plgap'), takeB, goB)));
    const C = canvasBox(host), x = C.x; let g = fit(C, TW, TH);
    const [cx, cb] = L.cup, ct = cb - CUPH, CW2 = L.cupW / 2;
    const fixed = [[0, -400, 0, TH + 100], [TW, -400, TW, TH + 100]];
    L.obs.forEach((o) => fixed.push(...rectSegs(o)));
    const cupSegs = [[cx - CW2 - 6, ct, cx - CW2, cb], [cx - CW2, cb, cx + CW2, cb], [cx + CW2, cb, cx + CW2 + 6, ct]];
    fixed.push(...cupSegs);
    const [sx, sy] = L.s;
    upd();
    const inCup = (d) => d.x > cx - CW2 - 2 && d.x < cx + CW2 + 2 && d.y > ct && d.y < cb + 2;
    const pointsFor = (pct) => Math.max(0, Math.round(pct * 1000 - used / INK_MAX * 150 - (tries - 1) * 40));

    // Strecken in ein Raster legen, damit jeder Tropfen nur die Strecken in seiner Nähe prüft
    const GC = 40, GX = Math.ceil(TW / GC) + 2, GY = Math.ceil((TH + 200) / GC) + 2;
    function buildGrid() {
      const all = fixed.map((s) => [...s, PR]);
      strokes.forEach((s) => { for (let i = 1; i < s.pts.length; i++) all.push([s.pts[i - 1][0], s.pts[i - 1][1], s.pts[i][0], s.pts[i][1], PR + LINE]); });
      segGrid = Array.from({ length: GX * GY }, () => []);
      for (const s of all) {
        const m = s[4] + 2, x0 = Math.floor((Math.min(s[0], s[2]) - m) / GC) + 1, x1 = Math.floor((Math.max(s[0], s[2]) + m) / GC) + 1;
        const y0 = Math.floor((Math.min(s[1], s[3]) - m + 100) / GC) + 1, y1 = Math.floor((Math.max(s[1], s[3]) + m + 100) / GC) + 1;
        for (let gx = Math.max(0, x0); gx <= Math.min(GX - 1, x1); gx++) for (let gy = Math.max(0, y0); gy <= Math.min(GY - 1, y1); gy++) segGrid[gy * GX + gx].push(s);
      }
    }
    const cellSegs = (px, py) => { const gx = Math.floor(px / GC) + 1, gy = Math.floor((py + 100) / GC) + 1; return gx < 0 || gy < 0 || gx >= GX || gy >= GY ? [] : segGrid[gy * GX + gx]; };

    const pour = () => {
      if (done) return;
      mode = 'pour'; goB.textContent = 'Stopp'; takeB.style.display = 'none'; drops = []; emitted = 0; emitAcc = 0; runT = 0; calmT = 0;
      buildGrid();
      hint.textContent = 'Die Tinte fließt … Mit „Stopp“ brichst du ab.';
    };
    const settle = () => { if (mode === 'pour') result(); };
    function result() {
      const n = drops.filter(inCup).length; lastPct = n / NP; best = Math.max(best, lastPct);
      mode = 'result'; goB.textContent = 'Nochmal'; takeB.style.display = ''; takeB.textContent = `Nehmen (${Math.round(lastPct * 100)} %)`;
      pctEl.textContent = `${Math.round(lastPct * 100)} %`;
      msg = lastPct >= 0.995 ? '100 %! Perfekt!' : `${Math.round(lastPct * 100)} % im Glas`; msgT = 2.2;
      hint.textContent = `„Nehmen“ gibt ${pointsFor(lastPct)} Punkte. „Nochmal“: Linien verbessern (jeder Versuch kostet etwas).`;
      if (lastPct >= 0.995) setTimeout(() => { if (mode === 'result' && !done) take(); }, 1400);
    }
    const retry = () => { if (done) return; mode = 'draw'; drops = []; tries++; upd(); goB.textContent = 'Los!'; takeB.style.display = 'none'; hint.textContent = 'Bahn verbessern und nochmal „Los!“. Deine Linien bleiben stehen.'; };
    const take = () => { const pt = pointsFor(lastPct); finish(pt, `${Math.round(lastPct * 100)} % · +${pt} Punkte`, false, lastPct); };
    function finish(points, txt, quit = false, pct = 0) {
      if (done) return; done = true; msg = txt; msgT = 5; hint.textContent = txt;
      [undoB, clearB, skipB, goB, takeB].forEach((b) => { b.disabled = true; });
      setTimeout(() => { cleanup(); if (!fx.signal.aborted) resolve({ pts: points, pct, quit }); }, 1500);
    }
    // Malen: jeden Zwischenpunkt mitnehmen (Apple Pencil liefert viele), Abstand STEP
    const addPt = (q) => {
      const l = cur.pts[cur.pts.length - 1], d = Math.hypot(q[0] - l[0], q[1] - l[1]);
      if (d < STEP) return;
      if (used + d > INK_MAX) { msg = 'Tinte leer!'; msgT = 1; return; }
      cur.pts.push(q); cur.len += d; used += d;
    };
    const wpt = (e) => { const r = C.cv.getBoundingClientRect(); return [(e.clientX - r.left - g.ox) / g.U, (e.clientY - r.top - g.oy) / g.U]; };
    C.cv.addEventListener('pointerdown', (e) => {
      if (mode !== 'draw' || done) return; e.preventDefault();
      const q = wpt(e); cur = { id: e.pointerId, pts: [q], len: 0 }; strokes.push(cur);
      try { C.cv.setPointerCapture(e.pointerId); } catch (er) { /* egal */ }
    });
    C.cv.addEventListener('pointermove', (e) => {
      hover = e.pointerType === 'pen' || e.pointerType === 'mouse' ? wpt(e) : null;
      if (!cur || cur.id !== e.pointerId) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) addPt(wpt(ev));
      upd();
    });
    const up = (e) => { if (cur && cur.id === e.pointerId) { addPt(wpt(e)); if (cur.pts.length < 2) strokes.pop(); cur = null; upd(); } };
    C.cv.addEventListener('pointerup', up); C.cv.addEventListener('pointercancel', up);
    C.cv.addEventListener('pointerleave', () => { hover = null; });
    function cleanup() { cancelAnimationFrame(raf); C.ro.disconnect(); }
    fx.signal.addEventListener('abort', () => { cleanup(); resolve(null); }, { once: true });

    // ---------- Flüssigkeit ----------
    const HC = PR * 2.2, hash = new Map();
    function step(dt) {
      if (mode !== 'pour') return;
      runT += dt;
      if (emitted < NP) { emitAcc += dt * EMIT; while (emitAcc >= 1 && emitted < NP) { emitAcc--; emitted++; drops.push({ x: sx + (Math.random() - 0.5) * 16, y: sy + 16 + Math.random() * 6, vx: (Math.random() - 0.5) * 16, vy: 120 }); } }
      const N = 6, h2 = dt / N;   // viele kleine Schritte, damit keine Tropfen durch dünne Kanten rutschen
      for (let k = 0; k < N; k++) {
        for (const d of drops) { if (d.out) continue; d.vy += 900 * h2; const sp = Math.hypot(d.vx, d.vy); if (sp > 650) { d.vx *= 650 / sp; d.vy *= 650 / sp; } d.x += d.vx * h2; d.y += d.vy * h2; }
        // Tropfen untereinander: auseinanderschieben, Geschwindigkeit angleichen (zäh wie Tinte)
        hash.clear();
        for (let i = 0; i < drops.length; i++) { const d = drops[i]; if (d.out) continue; const key = Math.floor(d.x / HC) * 4096 + Math.floor((d.y + 200) / HC); let a = hash.get(key); if (!a) hash.set(key, (a = [])); a.push(i); }
        for (let i = 0; i < drops.length; i++) {
          const a = drops[i]; if (a.out) continue; const kx = Math.floor(a.x / HC), ky = Math.floor((a.y + 200) / HC);
          for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
            const lst = hash.get((kx + ox) * 4096 + ky + oy); if (!lst) continue;
            for (const j of lst) {
              if (j <= i) continue; const b = drops[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = PR * 2;
              if (d2 >= m * m || d2 === 0) continue;
              const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (m - d) * 0.5;
              a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
              const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rv < 0) { const imp = rv * 0.5; a.vx += imp * nx; a.vy += imp * ny; b.vx -= imp * nx; b.vy -= imp * ny; }
              a.vx += (b.vx - a.vx) * 0.02; a.vy += (b.vy - a.vy) * 0.02; b.vx += (a.vx - b.vx) * 0.02; b.vy += (a.vy - b.vy) * 0.02;
            }
          }
        }
        for (const d of drops) {
          if (d.out) continue;
          for (const s of cellSegs(d.x, d.y)) {
            const [qx, qy] = nearest(d.x, d.y, s[0], s[1], s[2], s[3]); let nx = d.x - qx, ny = d.y - qy; const dd = Math.hypot(nx, ny), r = s[4];
            if (dd >= r || dd === 0) continue;
            nx /= dd; ny /= dd; d.x = qx + nx * r; d.y = qy + ny * r;
            const vn = d.vx * nx + d.vy * ny;
            if (vn < 0) { d.vx -= 1.1 * vn * nx; d.vy -= 1.1 * vn * ny; d.vx *= 0.995; d.vy *= 0.995; }
          }
          if (d.y > TH + 80) d.out = true;
        }
      }
      const pct = drops.filter(inCup).length / NP; pctEl.textContent = `${Math.round(pct * 100)} %`;
      const moving = drops.some((d) => !d.out && Math.hypot(d.vx, d.vy) > 28);
      calmT = emitted >= NP && !moving ? calmT + dt : 0;
      if (calmT > 0.8 || runT > 20) result();
      window.__tinte = { runT, emitted, n: drops.length };
    }
    function draw() {
      g = fit(C, TW, TH); x.setTransform(C.dpr, 0, 0, C.dpr, 0, 0);
      paper(x, C.cw, C.ch, dark, 24 * g.U, g.ox, g.oy);
      x.save(); x.translate(g.ox, g.oy); x.scale(g.U, g.U);
      x.strokeStyle = dark ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.2)'; x.lineWidth = 1.5; x.setLineDash([8, 8]); x.strokeRect(0, 0, TW, TH); x.setLineDash([]);
      L.obs.forEach((o, i) => drawThing(x, o, ink, dark, 50 + i));
      // Trichter mit Tinte
      x.fillStyle = dark ? '#3a3f4c' : '#efe7d4'; x.strokeStyle = ink; x.lineWidth = 2.2;
      x.beginPath(); x.moveTo(sx - 46, sy - 44); x.lineTo(sx + 46, sy - 44); x.lineTo(sx + 13, sy + 10); x.lineTo(sx - 13, sy + 10); x.closePath(); x.fill(); x.stroke();
      if (mode === 'draw' || emitted < NP) { const k = mode === 'draw' ? 1 : 1 - emitted / NP; x.fillStyle = p.color; x.globalAlpha = 0.85; x.beginPath(); x.moveTo(sx - 46 + 30 * (1 - k), sy - 44 + 50 * (1 - k)); x.lineTo(sx + 46 - 30 * (1 - k), sy - 44 + 50 * (1 - k)); x.lineTo(sx + 13, sy + 10); x.lineTo(sx - 13, sy + 10); x.closePath(); x.fill(); x.globalAlpha = 1; }
      // Glas
      x.fillStyle = dark ? 'rgba(160,200,255,.14)' : 'rgba(120,170,230,.16)';
      x.beginPath(); x.moveTo(cx - CW2 - 6, ct); x.lineTo(cx - CW2, cb); x.lineTo(cx + CW2, cb); x.lineTo(cx + CW2 + 6, ct); x.closePath(); x.fill();
      x.strokeStyle = ink; x.lineWidth = 3; x.lineCap = 'round';
      cupSegs.forEach((s, i) => pline(x, s[0], s[1], s[2], s[3], 90 + i, 0.6));
      x.lineWidth = 1.5; x.beginPath(); x.ellipse(cx, ct, CW2 + 6, 6, 0, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - CW2 + 8, ct + 12); x.lineTo(cx - CW2 + 11, cb - 10); x.stroke();
      x.fillStyle = ink; x.font = `700 15px ${FONT}`; x.textAlign = 'center'; x.fillText(mode === 'draw' ? 'Glas' : `${Math.round(drops.filter(inCup).length / NP * 100)} %`, cx, ct - 14);
      // gemalte Linien (genau so dick wie bei der Kollision)
      x.lineCap = 'round'; x.lineJoin = 'round';
      strokes.forEach((s) => {
        x.strokeStyle = dark ? '#dfe4ee' : '#2b2f3a'; x.lineWidth = LINE * 2; x.beginPath();
        s.pts.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke();
      });
      if (hover && mode === 'draw') { x.fillStyle = p.color; x.beginPath(); x.arc(hover[0], hover[1], LINE + 1, 0, Math.PI * 2); x.fill(); }
      // Tinte: weiche Tropfen, die zu einer Fläche verschmelzen
      if (drops.length) {
        const blob = (r, dx, dy) => { x.beginPath(); for (const d of drops) { if (d.out) continue; x.moveTo(d.x + dx + r, d.y + dy); x.arc(d.x + dx, d.y + dy, r, 0, Math.PI * 2); } x.fill(); };
        x.fillStyle = shade(p.color, dark ? -0.35 : -0.4); blob(PR * 2.15, 0, 1);      // dunkler Rand
        x.fillStyle = shade(p.color, dark ? 0 : -0.12); blob(PR * 1.95, 0, 0);            // Tinte, Tropfen verschmelzen
      }
      x.restore();
      if (msgT > 0) banner(x, C.cw, C.ch, dark, msg, C.ch - 80);
    }
    function frame(t) {
      const dt = Math.min(0.033, (t - (last || t)) / 1000); last = t;
      step(dt); msgT = Math.max(0, msgT - dt);
      draw();
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  });
}
