// Tintenbahn 2: Linien malen, damit flüssige Tinte aus dem Trichter ins Glas fließt. Ziel: möglichst 100 %.
// Unendlich viele Bahnen, zufällig erzeugt und mit jeder Bahn schwerer. Wenig Tinte und wenige Versuche = mehr Punkte.
// Allein: so lange, bis du eine Bahn mit weniger als 50 % nimmst oder aufgibst. Zu zweit: 3 gleiche Bahnen für beide.
import { h } from './ui.js';
import { FONT, isDark, inkOf, paper, pline, shade, canvasBox, chip, rng, turnCard } from './sketch.js';
import { banner, fit, nearest, rectSegs, drawThing } from './p9.js';

const TW = 1000, TH = 620, INK_MAX = 2400;
const AP = 5.4, SL = 0.055, RIM = 16;   // Fläche pro Teilchen, Schräge der Glaswand, unsichtbare Wand über dem Rand (gegen Überschwappen)
const NP = 720, PR = 2, EMIT = 390;             // Teilchen, Kollisionsradius, Teilchen pro Sekunde (viele kleine = feiner Strahl)
// Wasser-Physik: Double-Density-Relaxation (Clavet 2005). 1 Schritt = 1/120 s, Längen in Welt-Einheiten.
// NEG: wenig Zusammenkleben (Wasser statt Schleim) → flache Oberfläche, kaum Hochkriechen am Glas, Strahl reißt in Tropfen
const FH = 8.5, RHO0 = 4, FK = 0.016, FKN = 0.033, NEG = 0.2, CL = 0.3, FG = 900 / 14400, VISC = 0.06, VMAX = 3.2;
const LINE = 2.2, STEP = 3;                    // halbe Liniendicke (Kollision), Abstand der Linienpunkte
const NAMES = ['Klecksweg', 'Tintenfall', 'Federkiel', 'Löschblatt', 'Füllerbahn', 'Tropfenpfad', 'Kleckserei', 'Patronenpass', 'Schreibtischtal', 'Heftrand'];
const BOOKC = ['#2f7cf6', '#e0483e', '#2fbf71', '#a46bff', '#ff9a3c', '#21b8c9'];

// ---------- Bahn erzeugen ----------
export function genLevel(n, seed, two = false) {
  const R = rng(seed), diff = Math.min(1, n / 12);
  const sx = 100 + R() * 800, s = [sx, 62 + R() * 20];
  let cx; do { cx = 120 + R() * 760; } while (Math.abs(cx - sx) < 300);
  let s2 = null;
  if (two) { let x2; do { x2 = 100 + R() * 800; } while (Math.abs(x2 - sx) < 220 || Math.abs(x2 - cx) < 200); s2 = [x2, 62 + R() * 20]; }
  // Glas ist genau so groß, dass alle Tinte es randvoll macht
  const cupW = Math.round(80 - diff * 16), cupH = Math.round(NP * AP / cupW), obs = [];
  let cb = TH - 18;
  if (R() < 0.25 + diff * 0.45) {   // Glas steht auf einem Bücherstapel
    cb = Math.round(TH - 70 - R() * (120 + diff * 120));
    const bw = cupW + 70 + R() * 50;
    obs.push({ k: 'book', x: cx - bw / 2, y: cb, w: bw, h: TH - cb, c: BOOKC[Math.floor(R() * BOOKC.length)] });
  }
  const ct = cb - cupH;
  const free = (o) => {
    const pad = 26, bx0 = o.x - pad, by0 = o.y - pad, bx1 = o.x + o.w + pad, by1 = o.y + o.h + pad;
    if ([s, s2].some((f) => f && bx1 > f[0] - 90 && bx0 < f[0] + 90 && by0 < f[1] + 110)) return false;   // Trichter frei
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
  return { name: `${NAMES[Math.floor(R() * NAMES.length)]} ${n + 1}`, s, s2, cup: [cx, cb], cupW, cupH, obs, n };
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

// Im Team: zwei Trichter, zwei Tintenfarben. Jeder malt mit seiner Farbe (Knopf „Malt: …“ wechselt),
// beide Tinten müssen ins Glas – es zählt die schwächere. Endlos, bis das Team eine Bahn unter 50 % nimmt.
export function inkTeam(fx, A, B) {
  return (async () => {
    const T = [A, B], base = (Math.random() * 1e9) | 0; let pts = 0, n = 0;
    for (let li = 0; ; li++) {
      const L = genLevel(li, base + li * 7919, true);
      if (!await turnCard(fx, A, `Bahn ${li + 1} · Team`, `„${L.name}“ · Team-Punkte ${pts} · beide Tinten mindestens 50 % ins Glas`, 'Los geht’s', 'inkpath')) return null;
      const r = await inkLevel(fx, A, L, li, null, [{ name: 'Team', color: A.color }], [pts], 0, T);
      if (!r) return null;
      pts += r.pts; n++;
      if (r.quit || r.pct < 0.5) return { w: null, detail: `Team ${A.name} + ${B.name}: ${n} ${n === 1 ? 'Bahn' : 'Bahnen'}, ${pts} Punkte` };
    }
  })();
}

function inkLevel(fx, p, L, li, nL, P, pts, pi, team = null) {
  return new Promise((resolve) => {
    fx.stage.replaceChildren();
    const dark = isDark(), ink = inkOf(dark);
    const TP = team || [p], K = TP.length, IMAX = team ? INK_MAX * 0.6 : INK_MAX, usedA = TP.map(() => 0); let cp = 0;
    const strokes = []; let cur = null, used = 0, tries = 1, mode = 'draw', msg = '', msgT = 0, done = false, raf = 0, last = 0;
    let drops = [], emitted = 0, emitAcc = 0, runT = 0, calmT = 0, best = 0, lastPct = 0, segGrid = null, hover = null;
    const stats = h('div.hsstats');
    const inkEl = h('b'), triesEl = h('b'), pctEl = h('b', { text: '–' });
    const meter = h('span.inkmeter', null, h('span.inkfill'));
    const painterB = team ? h('button.btn.plbtn', { on: { click: () => { if (mode === 'draw') { cp = 1 - cp; upd(); } } } }) : null;
    const upd = () => {
      used = usedA.reduce((a, b) => a + b, 0);
      inkEl.textContent = `${Math.round(usedA[cp] / IMAX * 100)} %`; triesEl.textContent = String(tries);
      meter.firstChild.style.width = `${Math.max(0, 100 - usedA[cp] / IMAX * 100)}%`; meter.firstChild.style.background = TP[cp].color;
      if (painterB) { painterB.textContent = `Malt: ${TP[cp].name} ⇄`; painterB.style.borderColor = TP[cp].color; painterB.style.color = TP[cp].color; }
    };
    stats.append(h('span.hsstat', null, h('small', { text: 'Bahn' }), h('b', { text: nL ? `${li + 1}/${nL}` : String(li + 1) })),
      h('span.hsstat', null, h('small', { text: 'Im Glas' }), pctEl),
      h('span.hsstat.inkstat', null, h('small', { text: 'Tinte übrig' }), meter),
      h('span.hsstat', null, h('small', { text: 'Versuch' }), triesEl),
      ...P.map((q, i) => h('span.hsstat.rcstat' + (i === pi ? '.on' : ''), { style: { '--pc': q.color } }, h('small', { text: P.length > 1 ? q.name : 'Punkte' }), h('b', { text: `${pts[i]} P` }))));
    const hud = h('div.hshud', null, chip(p), stats);
    const hint = h('p.hshint', { text: team ? 'Jeder malt mit seiner Farbe (Knopf „Malt: …“). Beide Tinten müssen ins Glas – die schwächere zählt.' : 'Mal Linien, über die die Tinte ins Glas fließt. Dann „Los!“. Ziel: 100 % im Glas, mit wenig Tinte.' });
    const host = h('div.hsarea');
    const undoB = h('button.btn.plbtn', { text: 'Rückgängig', on: { click: () => { if (mode === 'draw' && strokes.length) { const st = strokes.pop(); usedA[st.o] -= st.len; upd(); } } } });
    const clearB = h('button.btn.plbtn', { text: 'Alles weg', on: { click: () => { if (mode === 'draw') { strokes.length = 0; usedA.fill(0); upd(); } } } });
    const skipB = h('button.btn.plbtn', { text: 'Aufgeben', on: { click: () => finish(0, 'Aufgegeben', true) } });
    const takeB = h('button.btn.plbtn', { text: 'Nehmen', style: { display: 'none' }, on: { click: () => take() } });
    const goB = h('button.btn.primary.plshot', { text: 'Los!', on: { click: () => (mode === 'draw' ? pour() : mode === 'pour' ? settle() : retry()) } });
    fx.stage.append(h('div.hswrap', null, hud, hint, host, h('div.plbar', null, painterB, undoB, clearB, skipB, h('span.plgap'), takeB, goB)));
    const C = canvasBox(host), x = C.x; let g = fit(C, TW, TH);
    const [cx, cb] = L.cup, CUPH = L.cupH, ct = cb - CUPH, CW2 = L.cupW / 2, SW = CUPH * SL, ctP = ct - RIM, SWP = (CUPH + RIM) * SL;
    const fixed = [[0, -400, 0, TH + 100], [TW, -400, TW, TH + 100]];
    L.obs.forEach((o) => fixed.push(...rectSegs(o)));
    const cupSegs = [[cx - CW2 - SWP, ctP, cx - CW2, cb], [cx - CW2, cb, cx + CW2, cb], [cx + CW2, cb, cx + CW2 + SWP, ctP]];   // Kollision: etwas höher als der Rand
    const glassSegs = [[cx - CW2 - SW, ct, cx - CW2, cb], [cx - CW2, cb, cx + CW2, cb], [cx + CW2, cb, cx + CW2 + SW, ct]];
    fixed.push(...cupSegs);
    const FU = team ? [L.s, L.s2] : [L.s], NPO = Math.round(NP / K), emittedA = TP.map(() => 0);
    const [sx, sy] = L.s;
    upd();
    const inCup = (d) => d.x > cx - CW2 - SWP - 2 && d.x < cx + CW2 + SWP + 2 && d.y > ctP && d.y < cb + 2;
    const pointsFor = (pct) => Math.max(0, Math.round(pct * 1000 - used / (IMAX * K) * 150 - (tries - 1) * 40));
    // Anteil im Glas: im Team zählt die schwächere Farbe
    const cupPct = () => { const c = TP.map(() => 0); for (const d of drops) if (inCup(d)) c[d.o]++; return Math.min(...c.map((v) => v / NPO)); };
    const cupTxt = () => { if (K === 1) return `${Math.round(cupPct() * 100)} %`; const c = TP.map(() => 0); for (const d of drops) if (inCup(d)) c[d.o]++; return c.map((v) => `${Math.round(v / NPO * 100)}`).join(' / ') + ' %'; };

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
      lastPct = cupPct(); best = Math.max(best, lastPct);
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
      if (usedA[cur.o] + d > IMAX) { msg = team ? `Tinte von ${TP[cur.o].name} leer!` : 'Tinte leer!'; msgT = 1; return; }
      cur.pts.push(q); cur.len += d; usedA[cur.o] += d;
    };
    const wpt = (e) => { const r = C.cv.getBoundingClientRect(); return [(e.clientX - r.left - g.ox) / g.U, (e.clientY - r.top - g.oy) / g.U]; };
    C.cv.addEventListener('pointerdown', (e) => {
      if (mode !== 'draw' || done) return; e.preventDefault();
      const q = wpt(e); cur = { id: e.pointerId, pts: [q], len: 0, o: cp }; strokes.push(cur);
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
    const hash = new Map();
    const hkey = (px, py) => (Math.floor(px / FH) + 1000) * 100000 + Math.floor((py + 1000) / FH);
    function buildHash() { hash.clear(); for (let i = 0; i < drops.length; i++) { const d = drops[i]; if (d.out) continue; const k = hkey(d.x, d.y); let a = hash.get(k); if (!a) hash.set(k, (a = [])); a.push(i); } }
    function near(i, fn) {
      const d = drops[i], kx = Math.floor(d.x / FH) + 1000, ky = Math.floor((d.y + 1000) / FH);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const a = hash.get((kx + ox) * 100000 + ky + oy); if (a) for (const j of a) if (j !== i) fn(j); }
    }
    // Hat der Weg dieses Schritts eine Strecke durchquert? Dann zurück auf die Seite, von der der Tropfen kam (kein Durchrutschen)
    function crossed(d, sg) {
      const x1 = d.px, y1 = d.py, x2 = d.x, y2 = d.y, x3 = sg[0], y3 = sg[1], x4 = sg[2], y4 = sg[3];
      const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4); if (Math.abs(den) < 1e-9) return;
      const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den, u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) return;
      const cxp = x1 + t * (x2 - x1), cyp = y1 + t * (y2 - y1), L = Math.hypot(x4 - x3, y4 - y3) || 1; let nx = -(y4 - y3) / L, ny = (x4 - x3) / L;
      if ((x1 - cxp) * nx + (y1 - cyp) * ny < 0) { nx = -nx; ny = -ny; }
      d.x = cxp + nx * sg[4]; d.y = cyp + ny * sg[4];
    }
    function wall(d) {   // aus Linien und Gegenständen herausschieben
      for (const sg of cellSegs(d.px, d.py)) crossed(d, sg);
      for (const sg of cellSegs(d.x, d.y)) {
        const [qx, qy] = nearest(d.x, d.y, sg[0], sg[1], sg[2], sg[3]); let nx = d.x - qx, ny = d.y - qy; const dd = Math.hypot(nx, ny), r = sg[4];
        if (dd >= r) continue;
        if (Math.abs(sg[3] - sg[1]) > Math.abs(sg[2] - sg[0])) d.wc = true;   // steile Wand berührt
        if (dd === 0) { nx = 0; ny = -1; } else { nx /= dd; ny /= dd; }
        d.x = qx + nx * r; d.y = qy + ny * r;
      }
    }
    function fluidStep() {
      for (const d of drops) if (!d.out) d.vy += FG;
      buildHash();
      for (let i = 0; i < drops.length; i++) {   // Zähigkeit
        const a = drops[i]; if (a.out) continue;
        near(i, (j) => { if (j < i) return; const b = drops[j], dx = b.x - a.x, dy = b.y - a.y, r = Math.hypot(dx, dy); if (r >= FH || r === 0) return;
          const q = 1 - r / FH, nx = dx / r, ny = dy / r, u = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (u > 0) { const I = q * VISC * u * 0.5; a.vx -= I * nx; a.vy -= I * ny; b.vx += I * nx; b.vy += I * ny; } });
      }
      for (const d of drops) { if (d.out) continue; d.px = d.x; d.py = d.y; d.x += d.vx; d.y += d.vy; d.ay = d.y; }
      buildHash();
      for (let i = 0; i < drops.length; i++) {   // Dichte ausgleichen = Wasser drückt sich auseinander, fließt und wird flach
        const a = drops[i]; if (a.out) continue; let rho = 0, rhoN = 0; const nb = [];
        near(i, (j) => { const b = drops[j], dx = b.x - a.x, dy = b.y - a.y, r = Math.hypot(dx, dy); if (r >= FH || r === 0) return; const q = 1 - r / FH; rho += q * q; rhoN += q * q * q; nb.push(b, dx / r, dy / r, q); });
        const pr = FK * Math.max(rho - RHO0, -NEG), prN = FKN * rhoN; let mx = 0, my = 0;
        for (let k = 0; k < nb.length; k += 4) { const b = nb[k], nx = nb[k + 1], ny = nb[k + 2], q = nb[k + 3], D = (pr * q + prN * q * q) * 0.5; b.x += nx * D; b.y += ny * D; mx -= nx * D; my -= ny * D; }
        a.x += mx; a.y += my;
      }
      for (const d of drops) {
        if (d.out) continue;
        const w0 = d.wc; d.wc = false; wall(d);
        // An steilen Wänden kein Hochdrücken durch Nachbarn (sonst kriecht Wasser als Kette am Glas hoch)
        if ((w0 || d.wc) && d.y < d.ay) { d.y = d.ay - (d.ay - d.y) * CL; wall(d); }
        d.vx = d.x - d.px; d.vy = d.y - d.py; const sp = Math.hypot(d.vx, d.vy); if (sp > VMAX) { d.vx *= VMAX / sp; d.vy *= VMAX / sp; }
        if (d.y > TH + 80 || d.x < -40 || d.x > TW + 40) d.out = true;
      }
    }
    let simAcc = 0;
    function step(dt) {
      if (mode !== 'pour') return;
      runT += dt;
      if (emitted < NP) { emitAcc += dt * EMIT * K; while (emitAcc >= 1 && emitted < NP) { emitAcc--; const o = emitted % K; if (emittedA[o] >= NPO) { emitted++; continue; } emitted++; emittedA[o]++; const f = FU[o]; drops.push({ o, x: f[0] + (Math.random() - 0.5) * 10, y: f[1] + 13 + Math.random() * 3, vx: (Math.random() - 0.5) * 0.2, vy: 1.2 }); } }
      simAcc += dt; let n = 0;
      while (simAcc >= 1 / 120 && n < 4) { fluidStep(); simAcc -= 1 / 120; n++; }
      if (n >= 4) simAcc = 0;
      pctEl.textContent = cupTxt();
      let mv = 0; for (const d of drops) if (!d.out && Math.hypot(d.vx, d.vy) > 0.25) mv++;
      const moving = mv > 3;   // ein paar zitternde Tropfen am vollen Rand zählen nicht
      calmT = emitted >= NP && !moving ? calmT + dt : 0;
      if (calmT > 0.8 || runT > 20) result();
      window.__tinte = { runT, emitted, n: drops.length };
    }
    // Flüssigkeit zeichnen wie echtes Wasser: weiche Punkte addieren sich zu einem Feld → scharfe, glatte Oberfläche,
    // oben hell, in der Tiefe dunkler, Glanzlicht an der Oberfläche, leicht durchsichtig
    const LS = 0.66, LW = Math.ceil(TW * LS), LH = Math.ceil((TH + 40) * LS);
    const liq = document.createElement('canvas'); liq.width = LW; liq.height = LH;
    const lx = liq.getContext('2d', { willReadFrequently: true });
    const SPR = 8;   // Radius eines weichen Punkts (Welt)
    const spr = document.createElement('canvas'); spr.width = spr.height = Math.ceil(SPR * 2 * LS);
    { const c = spr.getContext('2d'), r = spr.width / 2, gr = c.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(0.5, 'rgba(0,0,0,.24)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, spr.width, spr.height); }
    const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c); const n = m ? parseInt(m[1], 16) : 0x3157e0; return [n >> 16, (n >> 8) & 255, n & 255]; };
    const fld = new Uint8Array(LW * LH), topY = new Int32Array(LW);
    const T0 = 92, T1 = 118, LXd = -0.42, LYd = -0.91;   // Schwelle, weiche Kante, Licht von oben links
    function drawLiquid(own = 0) {
      lx.clearRect(0, 0, LW, LH); lx.globalCompositeOperation = 'lighter';
      const sw = spr.width;
      for (const d of drops) if (!d.out && !d.inb && d.o === own) lx.drawImage(spr, d.x * LS - sw / 2, d.y * LS - sw / 2);
      lx.globalCompositeOperation = 'source-over';
      const img = lx.getImageData(0, 0, LW, LH), u = img.data;
      for (let i = 0, j = 3; i < fld.length; i++, j += 4) fld[i] = u[j];
      const [r0, g0, b0] = hex(TP[own].color);
      const sh = [r0 * 0.95 + 22, g0 * 0.95 + 22, b0 * 0.95 + 22], dp = [r0 * 0.5, g0 * 0.5, b0 * 0.5];
      topY.fill(-1);
      for (let xx = 0; xx < LW; xx++) { u[xx * 4 + 3] = 0; u[((LH - 1) * LW + xx) * 4 + 3] = 0; }
      for (let y = 0; y < LH; y++) { u[y * LW * 4 + 3] = 0; u[(y * LW + LW - 1) * 4 + 3] = 0; }
      for (let y = 1; y < LH - 1; y++) {
        for (let xx = 1; xx < LW - 1; xx++) {
          const i = y * LW + xx, f = fld[i], k = i * 4;
          if (f < T0) { u[k + 3] = 0; if (f < T0 - 30) topY[xx] = -1; continue; }
          if (topY[xx] < 0) topY[xx] = y;
          const gx = fld[i + 1] - fld[i - 1], gy = fld[i + LW] - fld[i - LW], gl = Math.hypot(gx, gy);
          const t = Math.min(1, (y - topY[xx]) / (22 * LS));          // Tiefe unter der Oberfläche
          let r = sh[0] + (dp[0] - sh[0]) * t, gg = sh[1] + (dp[1] - sh[1]) * t, bb = sh[2] + (dp[2] - sh[2]) * t;
          if (gl > 4 && f < T1 + 70) {   // nur an der echten Oberfläche, nicht in kleinen Lücken
            const nx = -gx / gl, ny = -gy / gl, l = nx * LXd + ny * LYd, edge = Math.min(1, gl / 60);
            if (l > 0) { const s = Math.pow(l, 8) * edge * 230; r += s; gg += s; bb += s; }   // Glanzlicht
            else { const m = 1 + l * 0.35 * edge; r *= m; gg *= m; bb *= m; }                 // Schattenkante unten
          }
          const a = f >= T1 ? 1 : (f - T0) / (T1 - T0);
          u[k] = r > 255 ? 255 : r; u[k + 1] = gg > 255 ? 255 : gg; u[k + 2] = bb > 255 ? 255 : bb; u[k + 3] = 255 * a * (0.86 + 0.12 * t);
        }
      }
      lx.putImageData(img, 0, 0);
      x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(liq, 0, 0, LW / LS, LH / LS); x.restore();
    }
    // Wasser im Glas: ruhige Teilchen werden als eine Wassermasse mit glatter Oberfläche gezeichnet
    // (Höhe aus der Menge pro Spalte, geglättet → flach wie echtes Wasser, leichte Wellen beim Einschenken)
    const NC = 22, hs = new Float32Array(NC);
    function glassBody() {
      const cw = (2 * CW2) / NC, cnt = new Float32Array(NC), oc = TP.map(() => 0); let tot = 0, sp = 0;
      for (const d of drops) {
        d.inb = !d.out && inCup(d) && d.y > ct + 4 && Math.hypot(d.vx, d.vy) < 1.1;
        if (!d.inb) continue;
        const c = Math.max(0, Math.min(NC - 1, Math.floor((d.x - (cx - CW2)) / cw))); cnt[c]++; oc[d.o]++; tot++; sp += Math.hypot(d.vx, d.vy);
      }
      if (!tot) { hs.fill(0); return null; }
      let h = Array.from(cnt, (n) => n * AP / cw);
      for (let r = 0; r < 4; r++) h = h.map((v, i) => (h[Math.max(0, i - 1)] + 2 * v + h[Math.min(NC - 1, i + 1)]) / 4);
      // je ruhiger das Wasser, desto flacher die Oberfläche (Wellen nur beim Einschenken)
      const mean = h.reduce((a, v) => a + v, 0) / NC, wave = Math.min(1, (sp / tot) * 3);
      for (let i = 0; i < NC; i++) hs[i] += (Math.min(CUPH, mean + (h[i] - mean) * wave) - hs[i]) * 0.3;
      const col = [0, 0, 0]; TP.forEach((t, o) => { const c = hex(t.color); for (let k = 0; k < 3; k++) col[k] += c[k] * oc[o] / tot; });
      return col;
    }
    function drawBody([r0, g0, b0]) {
      const cw = (2 * CW2) / NC, wx = (hh) => hh * SL, top = [];
      top.push([cx - CW2 - wx(hs[0]) + 1, cb - hs[0]]);
      for (let i = 0; i < NC; i++) top.push([cx - CW2 + (i + 0.5) * cw, cb - hs[i]]);
      top.push([cx + CW2 + wx(hs[NC - 1]) - 1, cb - hs[NC - 1]]);
      const yMin = Math.min(...top.map((q) => q[1]));
      if (cb - yMin < 1) return;
      const c = (f, a) => `rgba(${Math.round(Math.min(255, r0 * f + a))},${Math.round(Math.min(255, g0 * f + a))},${Math.round(Math.min(255, b0 * f + a))},`;
      const gr = x.createLinearGradient(0, yMin, 0, cb); gr.addColorStop(0, c(0.95, 22) + '.9)'); gr.addColorStop(Math.min(1, 22 / Math.max(1, cb - yMin)), c(0.6, 0) + '.95)'); gr.addColorStop(1, c(0.5, 0) + '.97)');
      x.beginPath(); x.moveTo(cx - CW2, cb); top.forEach((q) => x.lineTo(q[0], q[1])); x.lineTo(cx + CW2, cb); x.closePath(); x.fillStyle = gr; x.fill();
      x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath(); top.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.strokeStyle = c(0.45, 0) + '.9)'; x.lineWidth = 1.4; x.stroke();
      x.beginPath(); top.forEach((q, i) => (i ? x.lineTo(q[0], q[1] + 2.2) : x.moveTo(q[0] + 2, q[1] + 2.2))); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 1.3; x.stroke();
    }
    function draw() {
      g = fit(C, TW, TH); x.setTransform(C.dpr, 0, 0, C.dpr, 0, 0);
      paper(x, C.cw, C.ch, dark, 24 * g.U, g.ox, g.oy);
      x.save(); x.translate(g.ox, g.oy); x.scale(g.U, g.U);
      x.strokeStyle = dark ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.2)'; x.lineWidth = 1.5; x.setLineDash([8, 8]); x.strokeRect(0, 0, TW, TH); x.setLineDash([]);
      L.obs.forEach((o, i) => drawThing(x, o, ink, dark, 50 + i));
      // Trichter mit Tinte (im Team zwei, je eine Farbe)
      FU.forEach(([fx0, fy0], o) => {
        x.fillStyle = dark ? '#3a3f4c' : '#efe7d4'; x.strokeStyle = ink; x.lineWidth = 2.2;
        x.beginPath(); x.moveTo(fx0 - 46, fy0 - 44); x.lineTo(fx0 + 46, fy0 - 44); x.lineTo(fx0 + 13, fy0 + 10); x.lineTo(fx0 - 13, fy0 + 10); x.closePath(); x.fill(); x.stroke();
        const k = mode === 'draw' ? 1 : 1 - emittedA[o] / NPO;
        if (k > 0) { x.fillStyle = TP[o].color; x.globalAlpha = 0.85; x.beginPath(); x.moveTo(fx0 - 46 + 30 * (1 - k), fy0 - 44 + 50 * (1 - k)); x.lineTo(fx0 + 46 - 30 * (1 - k), fy0 - 44 + 50 * (1 - k)); x.lineTo(fx0 + 13, fy0 + 10); x.lineTo(fx0 - 13, fy0 + 10); x.closePath(); x.fill(); x.globalAlpha = 1; }
        if (K > 1) { x.fillStyle = TP[o].color; x.font = `700 14px ${FONT}`; x.textAlign = 'center'; x.fillText(TP[o].name, fx0, fy0 - 52); }
      });
      // Glas
      x.fillStyle = dark ? 'rgba(160,200,255,.14)' : 'rgba(120,170,230,.16)';
      x.beginPath(); x.moveTo(cx - CW2 - SW, ct); x.lineTo(cx - CW2, cb); x.lineTo(cx + CW2, cb); x.lineTo(cx + CW2 + SW, ct); x.closePath(); x.fill();
      // gemalte Linien (genau so dick wie bei der Kollision)
      x.lineCap = 'round'; x.lineJoin = 'round';
      strokes.forEach((s) => {
        x.strokeStyle = K > 1 ? shade(TP[s.o].color, dark ? 0.2 : -0.25) : dark ? '#dfe4ee' : '#2b2f3a'; x.lineWidth = LINE * 2; x.beginPath();
        s.pts.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke();
      });
      if (hover && mode === 'draw') { x.fillStyle = TP[cp].color; x.beginPath(); x.arc(hover[0], hover[1], LINE + 1, 0, Math.PI * 2); x.fill(); }
      // Tinte: weiche Tropfen, die zu einer Fläche verschmelzen
      if (drops.length) {
        const body = glassBody();
        // nichts darf durch die Glaswand ragen: schmale Streifen außen an den Wänden und unter dem Boden ausschneiden
        x.save(); x.beginPath(); x.rect(-50, -50, TW + 100, TH + 150);
        x.moveTo(cx - CW2 - SW, ct); x.lineTo(cx - CW2, cb); x.lineTo(cx - CW2 - 16, cb + 12); x.lineTo(cx - CW2 - SW - 16, ct); x.closePath();
        x.moveTo(cx + CW2 + SW, ct); x.lineTo(cx + CW2 + SW + 16, ct); x.lineTo(cx + CW2 + 16, cb + 12); x.lineTo(cx + CW2, cb); x.closePath();
        x.rect(cx - CW2 - 16, cb, 2 * CW2 + 32, 12);
        x.clip('evenodd');
        for (let o = 0; o < K; o++) drawLiquid(o);
        x.restore();
        if (body) drawBody(body);
      } else hs.fill(0);
      // Glas-Umriss über der Tinte → Wasser sitzt im Glas
      x.strokeStyle = ink; x.lineWidth = 3; x.lineCap = 'round';
      glassSegs.forEach((s, i) => pline(x, s[0], s[1], s[2], s[3], 90 + i, 0.6));
      x.lineWidth = 1.5; x.beginPath(); x.ellipse(cx, ct, CW2 + SW, 5, 0, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - CW2 + 8, ct + 12); x.lineTo(cx - CW2 + 11, cb - 10); x.stroke();
      x.fillStyle = ink; x.font = `700 15px ${FONT}`; x.textAlign = 'center'; x.fillText(mode === 'draw' ? 'Glas' : cupTxt(), cx, ct - 14);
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
