// Größen-Duell: Bauwerke, Berge, Tiere und Fahrzeuge nach Höhe vergleichen und schätzen.
// Bilder: mit fal.ai erzeugt (Flux + Hintergrund entfernt), liegen als WebP in img/groesse/.
// Allein „Größer oder kleiner?“: so viele richtige am Stück wie möglich. Allein „Schätzen“: 8 Runden, bis 800 Punkte.
// Zu zweit: beide schätzen dieselben 6 Dinge (nacheinander, der andere schaut weg), wer näher dran ist, holt die Runde.
import { h } from './ui.js';
import { turnCard } from './sketch.js';

// [id, Name, Höhe in m, Ort, Seitenverhältnis des Bildes (Breite/Höhe)]
const O = [
  ['eiffel', 'Eiffelturm', 330, 'Paris', 0.486], ['owtc', 'One World Trade Center', 541, 'New York', 0.322], ['burj', 'Burj Khalifa', 828, 'Dubai', 0.25],
  ['liberty', 'Freiheitsstatue (mit Sockel)', 93, 'New York', 0.525], ['bigben', 'Big Ben (Elizabeth Tower)', 96, 'London', 0.192], ['koeln', 'Kölner Dom', 157, 'Köln', 0.794],
  ['fernseh', 'Berliner Fernsehturm', 368, 'Berlin', 0.103], ['empire', 'Empire State Building (mit Antenne)', 443, 'New York', 0.358], ['cheops', 'Cheops-Pyramide', 139, 'Gizeh', 2.158],
  ['skytree', 'Tokyo Skytree', 634, 'Tokio', 0.319], ['petronas', 'Petronas Towers', 452, 'Kuala Lumpur', 0.692], ['taipei', 'Taipei 101', 508, 'Taipeh', 0.133],
  ['cntower', 'CN Tower', 553, 'Toronto', 0.364], ['cristo', 'Christus-Statue (mit Sockel)', 38, 'Rio de Janeiro', 0.539], ['pisa', 'Schiefer Turm von Pisa', 56, 'Pisa', 0.544],
  ['ulm', 'Ulmer Münster', 162, 'Ulm', 0.761], ['saturn', 'Saturn-V-Rakete', 111, 'USA', 0.153], ['golden', 'Golden Gate Bridge (Turm)', 227, 'San Francisco', 0.186],
  ['kolosseum', 'Kolosseum', 48, 'Rom', 0], ['unity', 'Statue of Unity', 182, 'Indien', 0], ['hyperion', 'Mammutbaum „Hyperion“', 116, 'Kalifornien', 0],
  ['giraffe', 'Giraffe', 5.5, 'Afrika', 0], ['bus', 'Doppeldeckerbus', 4.4, 'London', 0], ['a380', 'Airbus A380 (Höhe)', 24, 'Flugzeug', 0],
  ['brandenburg', 'Brandenburger Tor', 26, 'Berlin', 0], ['niagara', 'Niagarafälle (Horseshoe Falls)', 51, 'Kanada/USA', 0], ['everest', 'Mount Everest', 8849, 'Himalaya', 0],
  ['zugspitze', 'Zugspitze', 2962, 'Bayern', 0], ['matterhorn', 'Matterhorn', 4478, 'Alpen', 0], ['kili', 'Kilimandscharo', 5895, 'Tansania', 0],
  ['fuji', 'Fuji', 3776, 'Japan', 0], ['katzenbuckel', 'Katzenbuckel', 626, 'Odenwald', 0], ['angel', 'Salto Ángel (Wasserfall)', 979, 'Venezuela', 0],
  ['uluru', 'Uluru (über der Ebene)', 348, 'Australien', 0], ['merdeka', 'Merdeka 118', 679, 'Kuala Lumpur', 0], ['commerz', 'Commerzbank-Tower', 259, 'Frankfurt', 0],
  ['space', 'Space Needle', 184, 'Seattle', 0], ['atomium', 'Atomium', 102, 'Brüssel', 0], ['hermann', 'Hermannsdenkmal', 53, 'Teutoburger Wald', 0],
  ['voelker', 'Völkerschlachtdenkmal', 91, 'Leipzig', 0], ['shanghai', 'Shanghai Tower', 632, 'Shanghai', 0],
  ['mensch', 'Mensch', 1.75, 'zum Vergleich', 0], ['katze', 'Katze (Schulterhöhe)', 0.25, 'zum Vergleich', 0], ['haus', 'Einfamilienhaus', 10, 'zum Vergleich', 0],
  ['mond', 'Mond (Durchmesser)', 3474000, 'Weltall', 0], ['erde', 'Erde (Durchmesser)', 12742000, 'Weltall', 0], ['jupiter', 'Jupiter (Durchmesser)', 139820000, 'Weltall', 0], ['sonne', 'Sonne (Durchmesser)', 1392700000, 'Weltall', 0],
  ['jaeger', 'Raumjäger (Länge)', 18, 'ausgedacht', 0], ['frachter', 'Raumfrachter (Länge)', 350, 'ausgedacht', 0], ['station', 'Raumstation-Turm', 900, 'ausgedacht', 0], ['kreuzer', 'Sternenkreuzer (Länge)', 2400, 'ausgedacht', 0],
].map(([id, name, m, where]) => ({ id, name, m, where, src: `img/groesse/${id}.webp` }));
// Höhen über dem Meer bei Bergen: Gipfelhöhe über Meeresspiegel
const MOUNT = new Set(['everest', 'zugspitze', 'matterhorn', 'kili', 'fuji', 'katzenbuckel']);

const R = () => Math.random();
const pick = (a) => a[(R() * a.length) | 0];
const fmtM = (m) => (m >= 100000 ? Math.round(m / 1000).toLocaleString('de-DE') + ' km' : (m < 10 ? String(m).replace('.', ',') : Math.round(m).toLocaleString('de-DE')) + ' m');
const img = (o) => { const i = new Image(); i.src = o.src; return i; };
const IMG = new Map();
const imgOf = (o) => { if (!IMG.has(o.id)) IMG.set(o.id, img(o)); return IMG.get(o.id); };

function css() {
  if (document.getElementById('gr-css')) return;
  const s = document.createElement('style'); s.id = 'gr-css';
  s.textContent = `
  .gr { display:flex; flex-direction:column; gap:12px; max-width:880px; margin:0 auto; padding:14px; width:100%; box-sizing:border-box; max-height:100%; overflow-y:auto; }
  .gr.rev .gr-card img { height:min(16vh,120px); } .gr.rev .gr-q { display:none; }
  .gr-top { display:flex; justify-content:space-between; align-items:center; font:700 15px var(--font); color:var(--muted); }
  .gr-top b { color:var(--ink); font-size:20px; }
  .gr-cards { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:14px; }
  .gr-card { background:var(--surface); border-radius:20px; box-shadow:0 0 0 1px var(--line), 0 6px 18px rgba(0,0,0,.06); padding:14px; display:flex; flex-direction:column; align-items:center; gap:6px; text-align:center; }
  .gr-card img { height:min(34vh,260px); max-width:100%; object-fit:contain; filter:drop-shadow(0 6px 8px rgba(0,0,0,.18)); }
  .gr-card b { font:800 18px var(--font); color:var(--ink); }
  .gr-card small { color:var(--muted); font:600 13px var(--font); }
  .gr-h { font:800 26px var(--font); color:var(--accent); min-height:32px; }
  .gr-q { font:800 22px var(--font); color:var(--ink); text-align:center; }
  .gr-btns { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; }
  .gr-btns button { flex:1 1 180px; max-width:280px; height:64px; border-radius:18px; border:0; font:800 20px var(--font); color:#fff; cursor:pointer; box-shadow:0 4px 0 rgba(0,0,0,.18); }
  .gr-btns button:active { transform:translateY(3px); box-shadow:0 1px 0 rgba(0,0,0,.18); }
  .gr-up { background:#2fae5b; } .gr-down { background:#e0573f; } .gr-go { background:var(--accent); }
  .gr-scale { width:100%; height:min(38vh,320px); flex:none; border-radius:18px; background:linear-gradient(#cfe7ff,#eef6ff); }
  .gr-msg { text-align:center; font:700 17px var(--font); color:var(--ink); min-height:24px; }
  .gr-msg.ok { color:#1f9a4c; } .gr-msg.bad { color:#d13f2a; }
  .gr-est { display:flex; flex-direction:column; align-items:center; gap:10px; }
  .gr-est input[type=range] { width:min(560px,100%); }
  .gr-est .num { display:flex; gap:8px; align-items:center; font:800 28px var(--font); color:var(--ink); }
  .gr-est .num input { width:150px; font:800 26px var(--font); text-align:right; padding:6px 10px; border-radius:12px; border:2px solid var(--line); background:var(--surface); color:var(--ink); }
  .gr-solo { max-width:460px; margin:0 auto; display:grid; gap:12px; }
  .gr-mode { text-align:left; padding:16px 18px; border-radius:18px; border:0; background:var(--surface); box-shadow:0 0 0 1px var(--line); cursor:pointer; color:var(--ink); }
  .gr-mode b { display:block; font:800 18px var(--font); } .gr-mode small { color:var(--muted); font:600 14px var(--font); }
  @media (max-width:560px) { .gr-card img { height:26vh; } .gr-btns button { height:56px; font-size:18px; } }`;
  document.head.append(s);
}

// Maßstabs-Bild: alle Objekte nebeneinander, gleiche Meter = gleiche Pixel; optional geschätzte Höhe als gestrichelte Linie
function drawScale(cv, items, guess) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr; const x = cv.getContext('2d'); x.scale(dpr, dpr);
  const ground = H * 0.88, top = 34, L = 66, maxM = Math.max(...items.map((o) => o.m), guess || 0), px = (ground - top) / maxM;
  for (const o of items) { const im = imgOf(o); if (!im.complete && !im._w) { im._w = 1; im.addEventListener('load', () => drawScale(cv, items, guess), { once: true }); } }
  // Meter-Linien
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((s) => maxM / s <= 6) || 5000;
  x.font = '700 12px system-ui'; x.textBaseline = 'middle';
  for (let m = step; m <= maxM * 1.001; m += step) { const y = ground - m * px; x.strokeStyle = 'rgba(30,50,80,.18)'; x.setLineDash([4, 6]); x.beginPath(); x.moveTo(L, y); x.lineTo(W - 8, y); x.stroke(); x.setLineDash([]); x.fillStyle = 'rgba(30,50,80,.6)'; x.textAlign = 'right'; x.fillText(fmtM(m), L - 4, y); }
  x.fillStyle = '#cfe3c4'; x.fillRect(0, ground, W, H - ground);
  const n = items.length, slot = (W - L - 10) / n;
  items.forEach((o, k) => {
    const im = imgOf(o), hh = Math.max(2, o.m * px), ar = im.naturalWidth ? im.naturalWidth / im.naturalHeight : 0.5;
    let ww = hh * ar, hh2 = hh; if (ww > slot * 0.92) { ww = slot * 0.92; }   // sehr breite Dinge schmaler, Höhe stimmt
    const cx = L + 4 + slot * (k + 0.5);
    if (im.complete && im.naturalWidth) x.drawImage(im, cx - ww / 2, ground - hh2, ww, hh2);
    else { x.fillStyle = '#8899aa'; x.fillRect(cx - 6, ground - hh2, 12, hh2); }
    if (hh < 10) { x.fillStyle = '#e0573f'; x.beginPath(); x.moveTo(cx, ground - hh - 4); x.lineTo(cx - 6, ground - hh - 14); x.lineTo(cx + 6, ground - hh - 14); x.fill(); }
    x.fillStyle = '#1b2433'; x.textAlign = 'center'; x.font = '800 14px system-ui'; x.fillText(fmtM(o.m), cx, Math.max(14, ground - hh - (hh < 10 ? 24 : 12)));
  });
  if (guess) { const y = ground - guess * px; x.strokeStyle = '#7a4fd6'; x.lineWidth = 3; x.setLineDash([10, 6]); x.beginPath(); x.moveTo(L, y); x.lineTo(W - 8, y); x.stroke(); x.setLineDash([]); x.fillStyle = '#7a4fd6'; x.textAlign = 'left'; x.font = '800 13px system-ui'; x.fillText('dein Tipp: ' + fmtM(guess), L + 6, y - 10); }
  x.fillStyle = 'rgba(40,70,30,.25)'; x.fillRect(0, ground, W, 2);
}
const card = (o, showH) => h('div.gr-card', null, h('img', { src: o.src, alt: o.name, draggable: false }), h('b', { text: o.name }), h('small', { text: o.where }), h('div.gr-h', { text: showH ? fmtM(o.m) : '?' }));
const wait = (fx, el) => new Promise((res) => { el.onclick = () => res(true); fx.signal.addEventListener('abort', () => res(false), { once: true }); });

// nächstes Objekt: ähnlich hoch, je länger die Serie, desto knapper
function nextPair(a, used, streak) {
  const lim = streak < 3 ? 4 : streak < 7 ? 2.5 : 1.6;
  const pool = O.filter((o) => o !== a && !used.has(o.id) && o.m !== a.m && Math.max(o.m, a.m) / Math.min(o.m, a.m) <= lim);
  return pool.length ? pick(pool) : pick(O.filter((o) => o !== a && o.m !== a.m));
}

async function higherLower(fx) {
  let a = pick(O.filter((o) => o.m > 20 && o.m < 1000)), streak = 0; const used = new Set([a.id]);
  for (;;) {
    const b = nextPair(a, used, streak); used.add(b.id); if (used.size > O.length - 3) used.clear();
    const msg = h('div.gr-msg'), up = h('button.gr-up', { text: '▲ Größer' }), down = h('button.gr-down', { text: '▼ Kleiner' });
    const cb = card(b, false);
    const box = h('div.gr', null, h('div.gr-top', null, h('span', { text: 'Größer oder kleiner?' }), h('span', null, 'Serie: ', h('b', { text: String(streak) }))),
      h('div.gr-cards', null, card(a, true), cb), h('div.gr-q', { text: `Ist ${b.name} größer oder kleiner als ${a.name}?` }), h('div.gr-btns', null, up, down), msg);
    fx.stage.replaceChildren(box);
    const ans = await new Promise((res) => { up.onclick = () => res(1); down.onclick = () => res(-1); fx.signal.addEventListener('abort', () => res(0), { once: true }); });
    if (!ans) return null;
    const ok = ans === Math.sign(b.m - a.m);
    cb.querySelector('.gr-h').textContent = fmtM(b.m);
    const f = b.m / a.m, rel = f >= 1 ? `${f < 100 ? f.toFixed(1).replace('.', ',') : Math.round(f).toLocaleString('de-DE')}× so groß wie` : `${1 / f < 100 ? (1 / f).toFixed(1).replace('.', ',') : Math.round(1 / f).toLocaleString('de-DE')}× kleiner als`;
    msg.className = 'gr-msg ' + (ok ? 'ok' : 'bad'); msg.textContent = (ok ? 'Richtig! ' : 'Leider falsch. ') + `${b.name} ist ${rel} ${a.name}.` + (MOUNT.has(b.id) ? ' (Gipfel über dem Meer)' : '');
    const cv = h('canvas.gr-scale'), go = h('button.gr-go', { text: ok ? 'Weiter' : 'Ergebnis' });
    box.classList.add('rev'); msg.remove(); box.querySelector('.gr-btns').replaceWith(msg, cv, h('div.gr-btns', null, go)); drawScale(cv, [a, b]);
    if (!await wait(fx, go)) return null;
    if (!ok) return { score: streak };
    streak++; a = b;
  }
}

// eine Schätzung: Regler (logarithmisch 1 m – 10 km) oder Zahl tippen
function estimate(fx, o, title, sub) {
  return new Promise((res) => {
    const toM = (v) => Math.round(10 ** (v / 1000 * 4) * 10) / 10, toV = (m) => Math.log10(Math.max(1, m)) / 4 * 1000;
    let m = 100;
    const num = h('input', { type: 'number', inputmode: 'decimal', min: 1, max: 10000, value: m });
    const rng = h('input', { type: 'range', min: 0, max: 1000, value: toV(m) });
    rng.oninput = () => { m = toM(+rng.value); num.value = m >= 10 ? Math.round(m) : m; };
    num.oninput = () => { const v = parseFloat(String(num.value).replace(',', '.')); if (v > 0) { m = v; rng.value = toV(v); } };
    const go = h('button.gr-go', { text: 'Tipp abgeben' });
    num.onkeydown = (e) => { if (e.key === 'Enter') go.click(); };
    go.onclick = () => res(Math.max(0.5, Math.min(20000, m)));
    fx.signal.addEventListener('abort', () => res(null), { once: true });
    fx.stage.replaceChildren(h('div.gr', null, h('div.gr-top', null, h('span', { text: title }), h('span', { text: sub || '' })),
      h('div.gr-cards', { style: 'grid-template-columns:1fr' }, card(o, false)),
      h('div.gr-q', { text: `Wie hoch ist ${o.name}?` + (MOUNT.has(o.id) ? ' (Gipfel über dem Meer)' : '') }),
      h('div.gr-est', null, rng, h('div.num', null, num, h('span', { text: 'm' }))), h('div.gr-btns', null, go)));
  });
}
const points = (g, t) => Math.max(0, Math.round(100 * (1 - Math.abs(Math.log(g / t)) / Math.log(3))));   // genau = 100, Faktor 3 daneben = 0
function reveal(fx, o, guesses, title) {
  const cv = h('canvas.gr-scale'), go = h('button.gr-go', { text: 'Weiter' }), ref = O.find((q) => q.id === (o.m > 200 ? 'eiffel' : o.m > 30 ? 'liberty' : 'bus'));
  const items = ref && ref !== o ? [ref, o] : [o];
  fx.stage.replaceChildren(h('div.gr', null, h('div.gr-top', null, h('span', { text: title }), h('b', { text: fmtM(o.m) })),
    h('div.gr-q', { text: `${o.name}: ${fmtM(o.m)}` }), cv,
    ...guesses.map(([who, g, p]) => h('div.gr-msg' + (p >= 70 ? '.ok' : p < 30 ? '.bad' : ''), { text: `${who ? who + ': ' : 'Dein Tipp: '}${fmtM(g)} → ${p} Punkte` })),
    h('div.gr-btns', null, go)));
  drawScale(cv, items, guesses.length === 1 ? guesses[0][1] : null);
  return wait(fx, go);
}
async function estimateSolo(fx) {
  const list = O.filter((o) => o.m >= 2 && o.m <= 10000).sort(() => R() - 0.5).slice(0, 8); let sum = 0;
  for (let k = 0; k < list.length; k++) {
    const o = list[k], g = await estimate(fx, o, `Schätzen · ${k + 1}/8`, `${sum} Punkte`);
    if (g == null) return null;
    const p = points(g, o.m); sum += p;
    if (!await reveal(fx, o, [['', g, p]], `Schätzen · ${k + 1}/8`)) return null;
  }
  return { score: sum };
}

export function groesseSolo(fx, A) {
  css();
  return new Promise((res) => {
    const b1 = h('button.gr-mode', null, h('b', { text: '▲▼ Größer oder kleiner?' }), h('small', { text: 'Was ist größer? So viele richtige am Stück wie möglich.' }));
    const b2 = h('button.gr-mode', null, h('b', { text: '📏 Schätzen' }), h('small', { text: '8 Dinge, Höhe in Metern schätzen. Bis 100 Punkte pro Runde.' }));
    fx.stage.replaceChildren(h('div.gr', null, h('div.gr-q', { text: 'Größen-Duell' }), h('div.gr-solo', null, b1, b2)));
    b1.onclick = () => higherLower(fx).then((r) => res(r && { score: r.score, mode: 'hl' }));
    b2.onclick = () => estimateSolo(fx).then((r) => res(r && { score: r.score, mode: 'est' }));
    fx.signal.addEventListener('abort', () => res(null), { once: true });
  });
}

// zu zweit: 6 Dinge, beide schätzen geheim, näher dran = Runde
export function groesse(fx, A, B) {
  css();
  if (!B) return groesseSolo(fx, A);
  return (async () => {
    const list = O.filter((o) => o.m >= 2 && o.m <= 10000).sort(() => R() - 0.5).slice(0, 6); const sc = [0, 0], pts = [0, 0];
    for (let k = 0; k < list.length; k++) {
      const o = list[k], gs = [];
      for (const [i, p, q] of [[0, A, B], [1, B, A]]) {
        if (!await turnCard(fx, p, `${p.name} schätzt`, `${q.name} schaut weg. Runde ${k + 1} von 6.`, 'Los', 'ruler')) return null;
        const g = await estimate(fx, o, `${p.name} · Runde ${k + 1}/6`, `${sc[0]} : ${sc[1]}`); if (g == null) return null; gs[i] = g;
      }
      const p0 = points(gs[0], o.m), p1 = points(gs[1], o.m), d0 = Math.abs(Math.log(gs[0] / o.m)), d1 = Math.abs(Math.log(gs[1] / o.m));
      pts[0] += p0; pts[1] += p1; if (d0 < d1) sc[0]++; else if (d1 < d0) sc[1]++;
      if (!await reveal(fx, o, [[A.name, gs[0], p0], [B.name, gs[1], p1]], `Runde ${k + 1}/6 · ${sc[0]} : ${sc[1]}`)) return null;
    }
    const w = sc[0] > sc[1] ? 0 : sc[1] > sc[0] ? 1 : pts[0] > pts[1] ? 0 : pts[1] > pts[0] ? 1 : null;
    return { w, detail: `Runden ${sc[0]} : ${sc[1]} · Punkte ${pts[0]} : ${pts[1]}` };
  })();
}
// ---------- Größen-Show: alles nebeneinander, rein- und rauszoomen wie in den TikTok-Größenvergleichen ----------
export function groesseShow(fx) {
  css();
  return new Promise((res) => {
    const list = [...O].sort((a, b) => a.m - b.m);
    const cv = h('canvas', { style: 'position:absolute;inset:0;width:100%;height:100%;touch-action:none' });
    const rng = h('input', { type: 'range', min: 0, max: 1000, value: 0, style: 'flex:1' });
    const play = h('button.gr-go', { text: '▶ Abspielen', style: 'height:44px;padding:0 16px;border-radius:14px;border:0;color:#fff;font:800 16px var(--font)' });
    const info = h('div', { style: 'position:absolute;left:12px;right:12px;top:10px;text-align:center;font:800 20px var(--font);color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6);pointer-events:none' });
    const bar = h('div', { style: 'position:absolute;left:10px;right:10px;bottom:10px;display:flex;gap:10px;align-items:center;background:rgba(255,255,255,.85);border-radius:16px;padding:8px 12px;box-shadow:0 2px 10px rgba(0,0,0,.12)' },
      h('b', { text: '−', style: 'font:800 22px var(--font)' }), rng, h('b', { text: '+', style: 'font:800 22px var(--font)' }), play);
    const wrap = h('div', { style: 'position:relative;width:100%;height:100%;min-height:60vh;background:linear-gradient(#0b1630,#22406e 45%,#9cc7ef 75%,#d9ecff)' }, cv, info, bar);
    fx.stage.replaceChildren(wrap);
    // Platz in Metern: jedes Ding so breit wie es ist, mit Abstand
    const ims = list.map(imgOf); let xs = [];
    const layout = () => { let x = 0; xs = list.map((o, k) => { const im = ims[k], ar = im.naturalWidth ? im.naturalWidth / im.naturalHeight : 0.6, w = o.m * ar; const c = x + w / 2; x += w + o.m * 0.25; return { c, w }; }); };
    layout(); ims.forEach((im) => im.complete || im.addEventListener('load', layout, { once: true }));
    // Zoom: Regler 0..1000 → sichtbare Höhe von 1 m bis 4 Mio. km (logarithmisch)
    const LO = Math.log(0.6), HI = Math.log(list[list.length - 1].m * 1.6);
    let z = 0, zt = 0, auto = false, raf = 0, last = 0, cam = 0;
    const viewH = (v) => Math.exp(LO + (HI - LO) * v / 1000);
    const setZ = (v) => { zt = Math.max(0, Math.min(1000, v)); rng.value = zt; };
    rng.oninput = () => { auto = false; play.textContent = '▶ Abspielen'; setZ(+rng.value); };
    play.onclick = () => { auto = !auto; if (auto && zt >= 999) { z = zt = 0; } play.textContent = auto ? '⏸ Pause' : '▶ Abspielen'; };
    cv.addEventListener('wheel', (e) => { e.preventDefault(); auto = false; play.textContent = '▶ Abspielen'; setZ(zt + e.deltaY * 0.6); }, { passive: false });
    const pts = new Map(); let pinch0 = 0, z0 = 0;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = zt; } });
    cv.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId); const dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); auto = false; setZ(z0 - Math.log(d / pinch0) / (HI - LO) * 1000); } else { auto = false; setZ(zt + dy * 1.2); } play.textContent = auto ? '⏸ Pause' : '▶ Abspielen'; });
    const up = (e) => pts.delete(e.pointerId); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    const loop = (t) => {
      if (fx.signal.aborted) return; raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      if (auto) { setZ(zt + dt * 22); if (zt >= 1000) { auto = false; play.textContent = '↺ Nochmal'; } }
      z += (zt - z) * Math.min(1, dt * 8);
      const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
      if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      const vh = viewH(z), s = (H * 0.72) / vh, ground = H * 0.84;
      // Fokus: das größte Ding, das noch ganz ins Bild passt
      let f = 0; for (let k = 0; k < list.length; k++) if (list[k].m <= vh * 0.85) f = k;
      const g = Math.min(list.length - 1, f + 1), la = Math.log(list[f].m), lb = Math.log(list[g].m), tt = g === f ? 0 : Math.max(0, Math.min(1, (Math.log(vh * 0.85) - la) / (lb - la)));
      const target = xs[f] ? xs[f].c + (xs[g].c - xs[f].c) * tt * tt : 0; cam += (target - cam) * Math.min(1, dt * 6);
      if (tt > 0.6) f = g;
      x.fillStyle = '#5d7a4a'; x.fillRect(0, ground, W, H - ground);
      x.textAlign = 'center';
      list.forEach((o, k) => {
        const hh = o.m * s; if (hh < 1.5) return; const sx = W / 2 + (xs[k].c - cam) * s, ww = xs[k].w * s;
        if (sx + ww / 2 < -50 || sx - ww / 2 > W + 50 || hh > H * 40) return;
        const im = ims[k]; if (im.complete && im.naturalWidth) x.drawImage(im, sx - ww / 2, ground - hh, ww, hh);
        if (hh > 26 && hh < H * 1.2) { x.font = `800 ${k === f ? 15 : 12}px system-ui`; x.fillStyle = k === f ? '#fff' : 'rgba(255,255,255,.85)'; x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3; const ty = Math.max(16, ground - hh - 10);
          x.strokeText(o.name, sx, ty - 14); x.fillText(o.name, sx, ty - 14); x.strokeText(fmtM(o.m), sx, ty); x.fillText(fmtM(o.m), sx, ty); }
      });
      const o = list[f]; info.textContent = `${o.name} · ${fmtM(o.m)}`;
    };
    raf = requestAnimationFrame(loop);
    fx.signal.addEventListener('abort', () => { cancelAnimationFrame(raf); res(null); }, { once: true });
  });
}
export const groesseHL = (fx) => { css(); return higherLower(fx); };
export const groesseEst = (fx) => { css(); return estimateSolo(fx); };
export const _groesseData = O;
