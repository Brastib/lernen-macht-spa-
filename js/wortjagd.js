// Wortjagd: ein Wort mit 5 Buchstaben in 5 Versuchen erraten.
// Grün = richtiger Buchstabe an der richtigen Stelle, Gelb = kommt vor, aber woanders, Rot = kommt nicht vor.
// Allein: so viele Wörter am Stück wie möglich. Zu zweit: jeder bekommt ein eigenes Wort, weniger Versuche gewinnt.
import { h } from './ui.js';
import { turnCard } from './sketch.js';
import { ANSWERS, VALID } from './wortliste.js';

const TRIES = 5, LEN = 5;
const ROWS = ['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNM'];
const RANK = { r: 1, y: 2, g: 3 };

function css() {
  if (document.getElementById('wjCss')) return;
  const s = h('style', { id: 'wjCss' });
  s.textContent = `
.wj{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:14px;padding:14px 12px calc(env(safe-area-inset-bottom,0px) + 12px);overflow:auto;-webkit-user-select:none;user-select:none}
.wjhead{display:flex;align-items:center;gap:10px;font-size:15px;color:var(--muted)}
.wjhead b{color:var(--ink);font-size:17px}
.wjdot{width:12px;height:12px;border-radius:50%}
.wjgrid{display:grid;grid-template-rows:repeat(${TRIES},1fr);gap:8px;margin:auto 0}
.wjrow{display:grid;grid-template-columns:repeat(${LEN},1fr);gap:8px}
.wjrow.shake{animation:wjshake .4s}
@keyframes wjshake{0%,100%{transform:none}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
.wjt{width:clamp(48px,9vmin,68px);aspect-ratio:1;display:grid;place-items:center;font-size:clamp(24px,4.6vmin,34px);font-weight:800;border-radius:10px;border:2px solid var(--line-strong,#c9ccd3);background:var(--surface);color:var(--ink);text-transform:uppercase}
.wjt.on{border-color:var(--ink)}
.wjt.g,.wjt.y,.wjt.r{color:#fff;border-color:transparent;animation:wjflip .35s both}
.wjt.g{background:#2fa463}.wjt.y{background:#d49b0b}.wjt.r{background:#d2453a}
@keyframes wjflip{0%{transform:rotateX(90deg)}100%{transform:none}}
.wjmsg{min-height:22px;font-weight:600;text-align:center}
.wjkb{display:flex;flex-direction:column;gap:7px;width:min(100%,720px)}
.wjkr{display:flex;gap:6px;justify-content:center}
.wjk{flex:1;max-width:58px;min-height:54px;border:0;border-radius:9px;background:var(--surface-2);color:var(--ink);font:inherit;font-weight:700;font-size:18px;touch-action:manipulation;padding:0}
.wjk.wide{flex:1.6;max-width:96px;font-size:15px}
.wjk.g{background:#2fa463;color:#fff}.wjk.y{background:#d49b0b;color:#fff}.wjk.r{background:#d2453a;color:#fff;opacity:.75}
.wjsol{display:flex;flex-direction:column;align-items:center;gap:10px}
.wjsol b{font-size:20px}
.wjleg{display:flex;gap:14px;font-size:13px;color:var(--muted);flex-wrap:wrap;justify-content:center}
.wjleg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}
`;
  document.head.append(s);
}

// Bewertung mit doppelten Buchstaben: erst Grün, dann Gelb nur so oft, wie der Buchstabe noch übrig ist
export function rate(guess, sol) {
  const res = Array(LEN).fill('r'), left = {};
  for (let i = 0; i < LEN; i++) { if (guess[i] === sol[i]) res[i] = 'g'; else left[sol[i]] = (left[sol[i]] || 0) + 1; }
  for (let i = 0; i < LEN; i++) if (res[i] !== 'g' && left[guess[i]] > 0) { res[i] = 'y'; left[guess[i]]--; }
  return res;
}
const pickWord = (not) => { let w; do { w = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]; } while (not && not.includes(w) && ANSWERS.length > not.length); return w; };

// Eine Runde. Ergebnis { ok, n } oder null bei Abbruch
function round(fx, p, sol, label) {
  return new Promise((resolve) => {
    const tiles = [], rows = [], keys = {};
    let row = 0, cur = '', over = false;
    const grid = h('div.wjgrid');
    for (let r = 0; r < TRIES; r++) {
      const rw = h('div.wjrow'); rows.push(rw); tiles.push([]);
      for (let c = 0; c < LEN; c++) { const t = h('div.wjt'); tiles[r].push(t); rw.append(t); }
      grid.append(rw);
    }
    const msg = h('div.wjmsg');
    const kb = h('div.wjkb');
    ROWS.forEach((letters, i) => {
      const kr = h('div.wjkr');
      if (i === 2) kr.append(h('button.wjk.wide', { text: 'Prüfen', on: { click: () => press('Enter') } }));
      for (const L of letters) { const k = h('button.wjk', { text: L, on: { click: () => press(L) } }); keys[L] = k; kr.append(k); }
      if (i === 2) kr.append(h('button.wjk.wide', { 'aria-label': 'Löschen', text: '⌫', on: { click: () => press('Backspace') } }));
      kb.append(kr);
    });
    const leg = h('div.wjleg', null,
      h('span', null, h('i', { style: { background: '#2fa463' } }), 'richtig'),
      h('span', null, h('i', { style: { background: '#d49b0b' } }), 'kommt vor, andere Stelle'),
      h('span', null, h('i', { style: { background: '#d2453a' } }), 'kommt nicht vor'));
    const root = h('div.wj', null,
      h('div.wjhead', null, h('span.wjdot', { style: { background: p.color } }), h('b', { text: p.name }), h('span', { text: label })),
      grid, msg, kb, leg);
    fx.stage.replaceChildren(root);

    const paint = () => { for (let c = 0; c < LEN; c++) { const t = tiles[row][c]; t.textContent = cur[c] || ''; t.classList.toggle('on', !!cur[c]); } };
    const say = (t) => { msg.textContent = t; };
    function finish(ok) {
      over = true;
      document.removeEventListener('keydown', onKey);
      setTimeout(() => {
        if (fx.signal.aborted) return;
        kb.replaceWith(h('div.wjsol', null,
          h('b', { text: ok ? `Geschafft in ${row} ${row === 1 ? 'Versuch' : 'Versuchen'}!` : `Das Wort war: ${sol}` }),
          h('button.btn.primary', { text: 'Weiter', on: { click: () => resolve({ ok, n: row }) } })));
        leg.remove();
      }, 650);
    }
    function press(k) {
      if (over || fx.signal.aborted) return;
      if (k === 'Backspace') { cur = cur.slice(0, -1); say(''); paint(); return; }
      if (k === 'Enter') {
        if (cur.length < LEN) { say('Zu kurz – 5 Buchstaben'); shake(); return; }
        if (!VALID.has(cur)) { say('Das Wort kenne ich nicht'); shake(); return; }
        const res = rate(cur, sol);
        res.forEach((r, c) => {
          const t = tiles[row][c]; t.style.animationDelay = `${c * 90}ms`; t.classList.remove('on'); t.classList.add(r);
          const kk = keys[cur[c]]; if (kk) { const old = kk.dataset.s; if (!old || RANK[r] > RANK[old]) { if (old) kk.classList.remove(old); kk.classList.add(r); kk.dataset.s = r; } }
        });
        const won = cur === sol; row++; cur = '';
        if (won) { say(''); finish(true); return; }
        if (row >= TRIES) { finish(false); return; }
        say(`Noch ${TRIES - row} ${TRIES - row === 1 ? 'Versuch' : 'Versuche'}`);
        return;
      }
      const L = k.toUpperCase();
      if (L.length === 1 && /[A-ZÄÖÜ]/.test(L) && cur.length < LEN) { cur += L; say(''); paint(); }
    }
    function shake() { const r = rows[row]; r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); }
    const onKey = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Enter' || e.key === 'Backspace' || /^[a-zäöüA-ZÄÖÜ]$/.test(e.key)) { e.preventDefault(); press(e.key); } };
    document.addEventListener('keydown', onKey);
    fx.signal.addEventListener('abort', () => { document.removeEventListener('keydown', onKey); resolve(null); }, { once: true });
    say('Tippe ein Wort mit 5 Buchstaben');
  });
}

export function wortjagd(fx, A, B) {
  css();
  return (async () => {
    if (!B) {   // allein: Wörter am Stück
      let n = 0; const used = [];
      for (;;) {
        const w = pickWord(used); used.push(w);
        const r = await round(fx, A, w, n ? `Wort ${n + 1} · ${n} am Stück` : 'Wort 1');
        if (!r) return null;
        if (!r.ok) return { score: n };
        n++;
      }
    }
    const w1 = pickWord(), w2 = pickWord([w1]), res = [];
    for (const [p, q, w] of [[A, B, w1], [B, A, w2]]) {
      if (!await turnCard(fx, p, `${p.name} ist dran`, `${q.name} schaut weg. Errate dein Wort in ${TRIES} Versuchen.`, 'Los', 'wordle')) return null;
      const r = await round(fx, p, w, 'zu zweit');
      if (!r) return null;
      res.push(r);
    }
    const t = (r) => (r.ok ? r.n : TRIES + 1), txt = (p, r) => `${p.name}: ${r.ok ? `${r.n} ${r.n === 1 ? 'Versuch' : 'Versuche'}` : 'nicht erraten'}`;
    const w = t(res[0]) < t(res[1]) ? 0 : t(res[1]) < t(res[0]) ? 1 : null;
    return { w, detail: `${txt(A, res[0])} · ${txt(B, res[1])}` };
  })();
}
