// Notenwürfel: für jedes Fach eine Note von 1 bis 6 würfeln und ein Zeugnis bekommen.
// Allein: Würfel-Zeugnis mit Schnitt (je kleiner, desto besser). Jedes Fach darf einmal neu gewürfelt werden (3 Joker).
// Zu zweit: beide würfeln abwechselnd dieselben Fächer, der bessere Schnitt gewinnt.
import { h } from './ui.js';

const FAECHER = ['Deutsch', 'Mathe', 'Englisch', 'Religion', 'Geschichte', 'Bio', 'Chemie', 'Physik', 'Erdkunde', 'Sport', 'Kunst', 'Musik'];
const WORT = ['', 'sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'];
const FARBE = ['', '#1f9a4c', '#5bb342', '#d8a31a', '#e07f1f', '#d9452f', '#8f1d1d'];
const SPRUCH = { 1: 'Streber-Alarm! 🤓', 2: 'Läuft bei dir.', 3: 'Solide Mitte.', 4: 'Gerade so durch.', 5: 'Uff … Nachhilfe?', 6: 'Würfel ist schuld! 🎲' };
// Augen-Positionen 3×3 für 1–6
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function css() {
  if (document.getElementById('nw-css')) return;
  const s = document.createElement('style'); s.id = 'nw-css';
  s.textContent = `
  .nw { max-width:760px; margin:0 auto; padding:14px; display:flex; flex-direction:column; gap:14px; width:100%; box-sizing:border-box; max-height:100%; overflow-y:auto; }
  .nw-top { display:flex; justify-content:space-between; align-items:center; font:700 15px var(--font); color:var(--muted); }
  .nw-top b { color:var(--ink); font-size:18px; }
  .nw-stage { display:flex; flex-direction:column; align-items:center; gap:12px; padding:18px; border-radius:22px; background:var(--surface); box-shadow:0 0 0 1px var(--line), 0 6px 18px rgba(0,0,0,.06); }
  .nw-fach { font:800 26px var(--font); color:var(--ink); }
  .nw-die { width:130px; height:130px; border-radius:26px; background:#fff; box-shadow:inset 0 -8px 0 rgba(0,0,0,.08), 0 10px 24px rgba(0,0,0,.18); display:grid; grid-template-columns:repeat(3,1fr); grid-template-rows:repeat(3,1fr); padding:16px; box-sizing:border-box; gap:6px; transition:transform .12s; }
  .nw-die i { display:block; border-radius:50%; }
  .nw-die i.on { background:var(--c,#1b2433); box-shadow:inset 0 -3px 0 rgba(0,0,0,.25); }
  .nw-die.roll { animation:nwroll .5s ease-in-out infinite; }
  @keyframes nwroll { 0%{transform:rotate(0) scale(1)} 25%{transform:rotate(90deg) scale(.92)} 50%{transform:rotate(180deg) scale(1.05)} 75%{transform:rotate(270deg) scale(.95)} 100%{transform:rotate(360deg) scale(1)} }
  .nw-note { font:800 22px var(--font); min-height:30px; }
  .nw-btns { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; }
  .nw-btns button { height:58px; padding:0 26px; border-radius:18px; border:0; font:800 19px var(--font); color:#fff; cursor:pointer; box-shadow:0 4px 0 rgba(0,0,0,.18); background:var(--accent); }
  .nw-btns button.alt { background:#7a4fd6; } .nw-btns button:disabled { opacity:.4; }
  .nw-zeug { border-radius:18px; background:#fffdf6; color:#222; box-shadow:0 0 0 1px #e5dcc3, 0 6px 18px rgba(0,0,0,.08); padding:16px 18px; font:600 16px var(--font); }
  .nw-zeug h3 { margin:0 0 8px; font:800 20px var(--font); text-align:center; letter-spacing:.5px; }
  .nw-row { display:flex; justify-content:space-between; padding:6px 2px; border-bottom:1px dashed #e3d9be; }
  .nw-row b { font-weight:800; } .nw-row:last-child { border-bottom:0; }
  .nw-sum { text-align:center; font:800 22px var(--font); margin-top:6px; }
  .nw-chips { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; }
  .nw-chips button { padding:8px 12px; border-radius:12px; border:0; background:var(--surface); box-shadow:0 0 0 1px var(--line); font:700 15px var(--font); color:var(--ink); cursor:pointer; }
  .nw-chips button.on { background:var(--accent); color:#fff; box-shadow:none; }`;
  document.head.append(s);
}

const dieEl = () => { const d = h('div.nw-die'); for (let k = 0; k < 9; k++) d.append(h('i')); return d; };
function showDie(d, n) { d.style.setProperty('--c', FARBE[n]); [...d.children].forEach((p, k) => p.classList.toggle('on', PIPS[n].includes(k))); }
const wait = (ms, sig) => new Promise((r) => { const t = setTimeout(r, ms); sig.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true }); });
const roll6 = () => 1 + Math.floor(Math.random() * 6);
const schnitt = (ns) => ns.reduce((a, b) => a + b, 0) / ns.length;
const fmt = (x) => x.toFixed(2).replace('.', ',');

// würfelt mit Animation, gibt die Note zurück
async function rollAnim(fx, d, out) {
  d.classList.add('roll'); out.textContent = '…';
  const end = performance.now() + 900;
  while (performance.now() < end && !fx.signal.aborted) { showDie(d, roll6()); await wait(80, fx.signal); }
  d.classList.remove('roll');
  const n = roll6(); showDie(d, n);
  out.textContent = `${n} – ${WORT[n]}`; out.style.color = FARBE[n];
  if (navigator.vibrate) navigator.vibrate(n <= 2 ? [20, 30, 20] : 25);
  return n;
}
function zeugnis(title, fach, ns) {
  const s = schnitt(ns);
  return h('div.nw-zeug', null, h('h3', { text: title }),
    ...fach.map((f, k) => h('div.nw-row', null, h('span', { text: f }), h('b', { text: `${ns[k]} (${WORT[ns[k]]})`, style: `color:${FARBE[ns[k]]}` }))),
    h('div.nw-sum', { text: `Schnitt: ${fmt(s)}`, style: `color:${FARBE[Math.round(s)]}` }), h('div', { style: 'text-align:center;margin-top:4px', text: SPRUCH[Math.round(s)] }));
}
// Fächer auswählen (Standard: 8)
function chooseFaecher(fx) {
  return new Promise((res) => {
    const sel = new Set(FAECHER.slice(0, 8));
    const chips = h('div.nw-chips');
    const draw = () => chips.replaceChildren(...FAECHER.map((f) => h('button' + (sel.has(f) ? '.on' : ''), { text: f, on: { click: () => { sel.has(f) ? sel.delete(f) : sel.add(f); if (!sel.size) sel.add(f); draw(); } } })));
    draw();
    const go = h('button', { text: '🎲 Los würfeln' }); go.onclick = () => res(FAECHER.filter((f) => sel.has(f)));
    fx.signal.addEventListener('abort', () => res(null), { once: true });
    fx.stage.replaceChildren(h('div.nw', null, h('div.nw-stage', null, h('div.nw-fach', { text: 'Notenwürfel' }), h('div', { text: 'Welche Fächer kommen aufs Zeugnis?', style: 'font:700 16px var(--font);color:var(--muted)' }), chips, h('div.nw-btns', null, go))));
  });
}
// ein Zeugnis würfeln; jokers = wie oft neu würfeln erlaubt
async function playZeugnis(fx, who, fach, jokers) {
  const ns = [];
  for (let k = 0; k < fach.length; k++) {
    const d = dieEl(), out = h('div.nw-note'), rollB = h('button', { text: '🎲 Würfeln' }), reB = h('button.alt', { text: `↺ Nochmal (${jokers} Joker)` }), nextB = h('button', { text: k + 1 < fach.length ? 'Nächstes Fach' : 'Zeugnis ansehen' });
    showDie(d, 1);
    const box = h('div.nw', null, h('div.nw-top', null, h('span', { text: who ? `${who} würfelt` : 'Würfel-Zeugnis' }), h('span', null, `Fach ${k + 1}/${fach.length}`, ns.length ? ` · Schnitt ${fmt(schnitt(ns))}` : '')),
      h('div.nw-stage', null, h('div.nw-fach', { text: fach[k] }), d, out, h('div.nw-btns', null, rollB)));
    fx.stage.replaceChildren(box);
    const btns = box.querySelector('.nw-btns');
    const click = (b) => new Promise((r) => { b.onclick = () => r(true); fx.signal.addEventListener('abort', () => r(false), { once: true }); });
    if (!await click(rollB)) return null;
    let n = await rollAnim(fx, d, out);
    for (;;) {
      reB.textContent = `↺ Nochmal (${jokers} Joker)`; reB.disabled = !jokers || n === 1;
      btns.replaceChildren(reB, nextB);
      const r = await Promise.race([click(reB).then((ok) => ok && 're'), click(nextB).then((ok) => ok && 'next')]);
      if (!r) return null;
      if (r === 'next') break;
      jokers--; btns.replaceChildren(); n = await rollAnim(fx, d, out);
    }
    ns.push(n);
  }
  return ns;
}

export function notenwurf(fx, A, B) {
  css();
  return (async () => {
    const fach = await chooseFaecher(fx); if (!fach) return null;
    if (!B) {
      const ns = await playZeugnis(fx, '', fach, 3); if (!ns) return null;
      const s = schnitt(ns), done = h('button', { text: 'Fertig' });
      fx.stage.replaceChildren(h('div.nw', null, zeugnis('ZEUGNIS', fach, ns), h('div.nw-btns', null, done)));
      await new Promise((r) => { done.onclick = r; fx.signal.addEventListener('abort', r, { once: true }); });
      // Punkte für den Rekord: Schnitt 1,0 = 100, 6,0 = 0
      return fx.signal.aborted ? null : { score: Math.round((6 - s) * 20) };
    }
    const nsA = await playZeugnis(fx, A.name, fach, 2); if (!nsA) return null;
    const nsB = await playZeugnis(fx, B.name, fach, 2); if (!nsB) return null;
    const sA = schnitt(nsA), sB = schnitt(nsB), done = h('button', { text: 'Ergebnis' });
    fx.stage.replaceChildren(h('div.nw', null, h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px' }, zeugnis(A.name, fach, nsA), zeugnis(B.name, fach, nsB)), h('div.nw-btns', null, done)));
    await new Promise((r) => { done.onclick = r; fx.signal.addEventListener('abort', r, { once: true }); });
    if (fx.signal.aborted) return null;
    return { w: sA < sB ? 0 : sB < sA ? 1 : null, detail: `Schnitt ${A.name} ${fmt(sA)} · ${B.name} ${fmt(sB)}` };
  })();
}
