// Schach zu dritt: sechseckiges Brett, drei Spieler sitzen wie ein Dreieck an drei Seiten.
// Jeder Spieler hat 4 Reihen × 8 Linien (32 Felder). Die vorderen Reihen treffen sich in der Mitte:
// Linien a–d führen zum linken Nachbarn, e–h zum rechten. Diagonal genau durch den Mittelpunkt geht nicht.
import { h, icon } from './ui.js';

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const VAL = { p: 100, n: 300, b: 320, r: 500, q: 900, k: 20000 };
const NAMEP = { q: 'Dame', r: 'Turm', b: 'Läufer', n: 'Springer', p: 'Bauer', k: 'König' };
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ALL = [...ORTH, ...DIAG];
const SEC = (i) => (i / 32) | 0, ROW = (i) => ((i % 32) / 8) | 0, COL = (i) => i % 8;
const IX = (k, r, c) => k * 32 + r * 8 + c;
const FILES = 'abcdefgh';
export const cellName = (i) => `${'ABC'[SEC(i)]}·${FILES[COL(i)]}${ROW(i) + 1}`;

// Ein Schritt von Feld i in Richtung (dr, dc). Über die Mitte: neues Feld + gespiegelte Richtung. null = Rand / Mitte-diagonal.
export function step(i, dr, dc) {
  const k = SEC(i), r = ROW(i), c = COL(i), nr = r + dr, nc = c + dc;
  if (nr < 0 || nc < 0 || nc > 7) return null;
  if (nr <= 3) return { i: IX(k, nr, nc), dr, dc };
  if (dc !== 0 && (c <= 3) !== (nc <= 3)) return null;   // diagonal genau durch den Mittelpunkt
  const k2 = nc <= 3 ? (k + 2) % 3 : (k + 1) % 3;
  return { i: IX(k2, 7 - nr, 7 - nc), dr: -dr, dc: -dc };
}

export function startPos() {
  const b = new Array(96).fill(null), back = 'rnbqkbnr';
  for (let o = 0; o < 3; o++) for (let c = 0; c < 8; c++) { b[IX(o, 0, c)] = { t: back[c], o, m: false }; b[IX(o, 1, c)] = { t: 'p', o, m: false }; }
  return b;
}
const clone = (b) => b.map((p) => (p ? { ...p } : null));

// Ziel-Felder einer Figur (ohne Rücksicht auf Schach). attackOnly: Bauern nur schräg.
function targets(b, i, attackOnly = false) {
  const p = b[i]; if (!p) return [];
  const out = [];
  const slide = (dirs) => { for (const [dr0, dc0] of dirs) { let cur = i, dr = dr0, dc = dc0; for (let n = 0; n < 16; n++) { const s = step(cur, dr, dc); if (!s) break; out.push(s.i); if (b[s.i]) break; cur = s.i; dr = s.dr; dc = s.dc; } } };
  if (p.t === 'r') slide(ORTH); else if (p.t === 'b') slide(DIAG); else if (p.t === 'q') slide(ALL);
  else if (p.t === 'k') { for (const [dr, dc] of ALL) { const s = step(i, dr, dc); if (s) out.push(s.i); } }
  else if (p.t === 'n') {
    const walk = (dirs) => { let cur = i, sg = 1; for (const [dr, dc] of dirs) { const s = step(cur, dr * sg, dc * sg); if (!s) return null; if (s.dr !== dr * sg || s.dc !== dc * sg) sg = -sg; cur = s.i; } return cur; };
    for (const [ar, ac] of ORTH) for (const [pr, pc] of ORTH) {
      if (ar * pr + ac * pc !== 0) continue;
      for (const path of [[[ar, ac], [ar, ac], [pr, pc]], [[ar, ac], [pr, pc], [pr, pc]]]) { const t = walk(path); if (t != null && !out.includes(t)) out.push(t); }
    }
  } else if (p.t === 'p') {
    const f = SEC(i) === p.o ? 1 : -1;
    for (const dc of [-1, 1]) { const s = step(i, f, dc); if (s) out.push(s.i); }
    if (!attackOnly) return out.filter((t) => b[t] && b[t].o !== p.o);
  }
  return out;
}
export function attacked(b, sq, byOwners) {
  for (let i = 0; i < 96; i++) { const p = b[i]; if (!p || !byOwners.includes(p.o)) continue; if (targets(b, i, true).includes(sq)) return true; }
  return false;
}
const kingOf = (b, o) => b.findIndex((p) => p && p.o === o && p.t === 'k');

function pseudo(b, o) {
  const ms = [];
  for (let i = 0; i < 96; i++) {
    const p = b[i]; if (!p || p.o !== o) continue;
    if (p.t === 'p') {
      const f = SEC(i) === o ? 1 : -1, s1 = step(i, f, 0);
      if (s1 && !b[s1.i]) {
        ms.push({ from: i, to: s1.i });
        if (SEC(i) === o && ROW(i) === 1) { const s2 = step(s1.i, 1, 0); if (s2 && !b[s2.i]) ms.push({ from: i, to: s2.i }); }
      }
      for (const t of targets(b, i)) ms.push({ from: i, to: t });
    } else for (const t of targets(b, i)) { if (!b[t] || b[t].o !== o) ms.push({ from: i, to: t }); }
  }
  for (const m of ms) { const p = b[m.from]; if (p.t === 'p' && SEC(m.to) !== o && ROW(m.to) === 0) m.promo = 'q'; if (b[m.to]) m.cap = b[m.to]; }
  return ms;
}
function castles(b, o, foes) {
  const k = IX(o, 0, 4), K = b[k], out = [];
  if (!K || K.t !== 'k' || K.m || attacked(b, k, foes)) return out;
  for (const [rc, between, pass, to] of [[0, [1, 2, 3], [3, 2], 2], [7, [5, 6], [5, 6], 6]]) {
    const R = b[IX(o, 0, rc)];
    if (!R || R.t !== 'r' || R.o !== o || R.m) continue;
    if (between.some((c) => b[IX(o, 0, c)])) continue;
    if (pass.some((c) => attacked(b, IX(o, 0, c), foes))) continue;
    out.push({ from: k, to: IX(o, 0, to), castle: rc });
  }
  return out;
}
export function apply(b0, m) {
  const b = clone(b0), p = b[m.from];
  b[m.to] = { ...p, m: true, t: m.promo || p.t }; b[m.from] = null;
  if (m.castle != null) { const o = p.o, rf = IX(o, 0, m.castle), rt = IX(o, 0, m.castle === 0 ? 3 : 5); b[rt] = { ...b[rf], m: true }; b[rf] = null; }
  return b;
}
export function legal(b, o, alive) {
  const foes = alive.filter((x) => x !== o);
  return [...pseudo(b, o), ...castles(b, o, foes)].filter((m) => { if (m.cap && m.cap.t === 'k') return true; const nb = apply(b, m), k = kingOf(nb, o); return k >= 0 && !attacked(nb, k, foes); });
}

// Computer: eine Zugtiefe mit Blick auf hängende Figuren, Schach und Mattgefahr
export function cpuMove(b, o, alive) {
  const ms = legal(b, o, alive); if (!ms.length) return null;
  const foes = alive.filter((x) => x !== o);
  const hanging = (nb, who, enemies) => { let s = 0; for (let i = 0; i < 96; i++) { const p = nb[i]; if (!p || p.o !== who || p.t === 'k') continue; if (attacked(nb, i, enemies)) s += attacked(nb, i, [who]) ? VAL[p.t] * 0.35 : VAL[p.t] * 0.9; } return s; };
  let best = null, bs = -Infinity;
  for (const m of ms) {
    let sc = m.cap ? VAL[m.cap.t] * (m.cap.t === 'k' ? 1 : 1.05) : 0;
    if (m.promo) sc += 800;
    const nb = apply(b, m);
    sc -= hanging(nb, o, foes);
    for (const f of foes) { const k = kingOf(nb, f); if (k >= 0 && attacked(nb, k, [o])) { sc += 40; if (!legal(nb, f, alive).length) sc += 5000; } }
    const p = b[m.from];
    if (p.t === 'p') sc += 6 + (SEC(m.to) !== o ? 10 : ROW(m.to) * 3);
    if (m.castle != null) sc += 30;
    if ((p.t === 'n' || p.t === 'b') && SEC(m.from) === o && ROW(m.from) === 0) sc += 15;
    if (p.t === 'k' && m.castle == null) sc -= 12;
    sc += Math.random() * 8;
    if (sc > bs) { bs = sc; best = m; }
  }
  return best;
}

// ---------- Brett zeichnen (SVG) ----------
const SVGNS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
function geometry(R = 100) {
  const V = Array.from({ length: 6 }, (_, j) => { const a = (120 - 60 * j) * Math.PI / 180; return [R * Math.cos(a), R * Math.sin(a)]; });
  const M = Array.from({ length: 6 }, (_, j) => [(V[j][0] + V[(j + 1) % 6][0]) / 2, (V[j][1] + V[(j + 1) % 6][1]) / 2]);
  const O = [0, 0], L = (a, b2, t) => [a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t];
  const kite = (k, right) => (right ? [M[2 * k], V[2 * k + 1], M[(2 * k + 1) % 6], O] : [V[2 * k], M[2 * k], O, M[(2 * k + 5) % 6]]);   // BL, BR, FR, FL
  const P = (q, u, v) => L(L(q[0], q[1], u), L(q[3], q[2], u), v);
  const cells = [];
  for (let i = 0; i < 96; i++) {
    const k = SEC(i), r = ROW(i), c = COL(i), right = c >= 4, q = kite(k, right), u0 = (right ? c - 4 : c) / 4, u1 = u0 + 0.25, v0 = r / 4, v1 = v0 + 0.25;
    const pts = [P(q, u0, v0), P(q, u1, v0), P(q, u1, v1), P(q, u0, v1)];
    const cx = pts.reduce((a, p) => a + p[0], 0) / 4, cy = pts.reduce((a, p) => a + p[1], 0) / 4;
    cells.push({ pts, cx, cy });
  }
  return { V, cells };
}

export function chess3Game(fx, players, { cpu = [false, false, false] } = {}) {
  return new Promise((resolve) => {
    let b = startPos(), turn = 0, sel = -1, last = null, over = false, ply = 0, busy = false;
    const alive = [0, 1, 2], out = [null, null, null];   // out[o] = Text, warum raus
    const G = geometry(100);
    const svg = S('svg', { viewBox: '-104 -96 208 188', class: 'c3board' });
    const cellEls = G.cells.map((g, i) => {
      const poly = S('polygon', { points: g.pts.map((p) => p.map((v) => v.toFixed(2)).join(',')).join(' '), class: 'c3sq ' + ((ROW(i) + COL(i)) % 2 ? 'lt' : 'dk') });
      poly.addEventListener('click', () => tap(i));
      svg.append(poly); return poly;
    });
    svg.append(S('polygon', { points: G.V.map((p) => p.join(',')).join(' '), class: 'c3rim' }));
    const layer = S('g', { class: 'c3pcs' }); svg.append(layer);
    const chips = players.map((p, o) => h('span.gturn.c3chip', null, h('span.gdot', { style: { background: p.color } }), h('b', { text: p.name }), h('small', { text: cpu[o] ? 'Computer' : ['unten', 'rechts', 'links'][o] })));
    const msg = h('p.gmsg');
    const giveUp = h('button.btn', { on: { click: () => { if (over || busy || cpu[turn]) return; knockOut(turn, `${players[turn].name} hat aufgegeben`); afterMove(); } } }, icon('close'), 'Aufgeben');
    const foot = h('div.c3foot', null, msg, giveUp);
    const wrap = h('div.c3wrap', null, h('div.c3chips', null, ...chips), h('div.c3boardwrap', null, svg), foot);
    fx.stage.append(wrap);

    function render() {
      while (layer.firstChild) layer.firstChild.remove();
      const ms = sel >= 0 ? legal(b, turn, alive).filter((m) => m.from === sel) : [];
      const chk = alive.map((o) => { const k = kingOf(b, o); return k >= 0 && attacked(b, k, alive.filter((x) => x !== o)) ? k : -1; });
      cellEls.forEach((el, i) => { el.classList.toggle('sel', i === sel); el.classList.toggle('last', !!last && (last.from === i || last.to === i)); el.classList.toggle('chk', chk.includes(i)); });
      const fs = 11;
      for (let i = 0; i < 96; i++) {
        const p = b[i], g = G.cells[i];
        if (p) { const t = S('text', { x: g.cx.toFixed(2), y: (g.cy + fs * 0.36).toFixed(2), class: 'c3pc', 'font-size': fs, fill: players[p.o].color }); t.textContent = GLYPH[p.t] + '︎'; layer.append(t); }
        const m = ms.find((x) => x.to === i);
        if (m) layer.append(S('circle', { cx: g.cx, cy: g.cy, r: m.cap ? 5.2 : 2.2, class: 'c3dot' + (m.cap ? ' cap' : '') }));
      }
      chips.forEach((c, o) => { c.classList.toggle('on', !over && turn === o); c.classList.toggle('out', !!out[o]); });
      if (!over) msg.textContent = (cpu[turn] ? `${players[turn].name} überlegt …` : `${players[turn].name} ist dran`) + (chk[alive.indexOf(turn)] >= 0 ? ' · Schach!' : '');
      giveUp.disabled = over || cpu[turn];
    }
    function knockOut(o, why) {
      if (out[o]) return; out[o] = why; alive.splice(alive.indexOf(o), 1);
      for (let i = 0; i < 96; i++) if (b[i] && b[i].o === o) b[i] = null;   // Figuren verschwinden vom Brett
    }
    function nextTurn() { for (let s = 1; s <= 3; s++) { const o = (turn + s) % 3; if (!out[o]) { turn = o; return; } } }
    function afterMove() {
      sel = -1;
      if (alive.length <= 1) return finish(alive[0]);
      nextTurn();
      // Wer nicht mehr ziehen kann, ist raus: im Schach = matt, sonst patt
      for (let guard = 0; guard < 3 && alive.length > 1; guard++) {
        if (legal(b, turn, alive).length) break;
        const k = kingOf(b, turn), mate = k >= 0 && attacked(b, k, alive.filter((x) => x !== turn));
        knockOut(turn, mate ? `${players[turn].name} ist schachmatt` : `${players[turn].name} kann nicht mehr ziehen (patt)`);
        toastMsg(out[turn]);
        if (alive.length <= 1) return finish(alive[0]);
        nextTurn();
      }
      if (++ply >= 450) return finish(null);
      render();
      if (cpu[turn]) cpuTurn();
    }
    let note = '';
    const toastMsg = (t) => { note = t; };
    function doMove(m) {
      const mover = turn;
      if (m.cap && m.cap.t === 'k') { const v = m.cap.o; b = apply(b, m); last = m; knockOut(v, `${players[v].name}s König wurde von ${players[mover].name} geschlagen`); toastMsg(out[v]); }
      else { b = apply(b, m); last = m; }
      afterMove();
      if (note && !over) { msg.textContent = note + ' · ' + msg.textContent; note = ''; }
    }
    function cpuTurn() {
      busy = true; render();
      setTimeout(() => {
        busy = false; if (fx.signal.aborted || over) return;
        const m = cpuMove(b, turn, alive);
        if (m) doMove(m); else afterMove();
      }, 450);
    }
    function tap(i) {
      if (over || busy || cpu[turn]) return;
      if (sel >= 0) { const m = legal(b, turn, alive).find((x) => x.from === sel && x.to === i); if (m) { doMove(m); return; } }
      sel = b[i] && b[i].o === turn && i !== sel ? i : -1;
      render();
    }
    function finish(w) {
      over = true; render();
      msg.textContent = w == null ? 'Unentschieden: zu viele Züge.' : `${note ? note + '. ' : ''}${players[w].name} gewinnt!`;
      const again = h('button.btn.primary', { text: 'Nochmal', on: { click: () => resolve('again') } });
      const done = h('button.btn', { text: 'Fertig', on: { click: () => resolve('done') } });
      giveUp.replaceWith(h('span.c3end', null, done, again));
    }
    fx.signal.addEventListener('abort', () => { over = true; resolve(null); });
    render();
    if (cpu[turn]) cpuTurn();
  });
}

// Start aus dem Spiele-Menü: 1–3 Spieler wählen, Rest spielt der Computer
export async function chess3Start(openFx, pickPlayers) {
  const pick = await pickPlayers({ title: 'Schach zu dritt: Wer spielt?', min: 1, max: 3, key: 'chess3', hint: 'Tippe 1 bis 3 Spieler an. Fehlende Plätze übernimmt der Computer. Nummer 1 sitzt unten und fängt an.' });
  if (!pick || !pick.length) return;
  const cpuP = [{ name: 'Computer Rot', color: '#d9534f' }, { name: 'Computer Gelb', color: '#d4a017' }];
  const ps = pick.slice(0, 3).map((p) => ({ name: p.name, color: p.color })), cpu = ps.map(() => false);
  for (let k = 0; ps.length < 3; k++) { ps.push(cpuP[k]); cpu.push(true); }
  const fx = openFx('Schach zu dritt', ps.map((p) => p.name).join(', '));
  for (;;) {
    fx.stage.replaceChildren();
    const r = await chess3Game(fx, ps, { cpu });
    if (r !== 'again' || fx.signal.aborted) { fx.close(); return; }
  }
}
