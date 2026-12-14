// Schwebende Werkzeuge im Editor (Blätter): Physik-Formelrechner, Formelsammlung, Einheiten,
// Chemie, Funktionen und Wörterbuch liegen wie der schwebende Rechner über dem Blatt.
// Verschieben am Griff, Größe Klein/Groß, Einklappen, Ergebnis oder Formel per Tipp aufs Blatt setzen.
import { h, icon, toast, menu } from './ui.js';
import { edInsertAt } from './editor.js';

const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll */ } } };
const M = 10;
const TABS = [
  ['calc', 'Rechner', 'calc'],
  ['phys', 'Physik', 'phys'],
  ['formulas', 'Formeln', 'sigma'],
  ['units', 'Einheiten', 'ruler2'],
  ['chem', 'Chemie', 'atom'],
  ['plot', 'Funktionen', 'graph'],
  ['dict', 'Wörterbuch', 'abc'],
];
let box = null, body = null, tabsEl = null, placing = null, observer = null, calcApi = null, kitM = null;
let st = store.get('ftool', { tab: 'phys', size: 'big', min: false, rx: null, ry: null });
if (!TABS.some(([k]) => k === st.tab)) st.tab = 'phys';

const ed = () => document.getElementById('editor');
const btn = () => document.getElementById('edKit');

function area() {
  const e = ed().getBoundingClientRect();
  const bar = ed().querySelector('.edbar')?.getBoundingClientRect();
  const lupe = document.getElementById('edLupe');
  const lh = lupe && !lupe.hidden ? lupe.offsetHeight : 0;
  return { l: e.left, t: (bar ? bar.bottom : e.top), r: e.right, b: e.bottom - lh, e };
}
function place(x, y) {
  const a = area(), w = box.offsetWidth, hh = box.offsetHeight;
  x = Math.max(a.l + M, Math.min(a.r - w - M, x));
  y = Math.max(a.t + M, Math.min(Math.max(a.t + M, a.b - hh - M), y));
  box.style.left = (x - a.e.left) + 'px'; box.style.top = (y - a.e.top) + 'px';
}
// Höhe an den freien Bereich anpassen: der Inhalt scrollt im Fenster, nichts ragt über den Rand
function fit() {
  const a = area();
  box.style.maxHeight = Math.max(160, a.b - a.t - 2 * M) + 'px';
  box.style.maxWidth = Math.max(240, a.r - a.l - 2 * M) + 'px';
}
function placeFromStore() {
  const a = area(), w = box.offsetWidth;
  let x = a.l + 16, y = a.t + 14;   // Standard links oben (der Rechner liegt rechts)
  if (st.rx != null) { x = a.l + st.rx * (a.r - a.l); y = a.t + st.ry * (a.b - a.t); }
  if (st.rx == null && a.r - a.l < w + 40) x = a.r - w - M;
  place(x, y);
}
function remember() {
  const a = area(), r = box.getBoundingClientRect();
  st.rx = (r.left - a.l) / Math.max(1, a.r - a.l); st.ry = (r.top - a.t) / Math.max(1, a.b - a.t);
  store.set('ftool', st);
}
function keepInside() { if (box && !box.hidden) { fit(); const r = box.getBoundingClientRect(); place(r.left, r.top); } }
const save = () => store.set('ftool', st);

function applySize() {
  box.classList.toggle('small', st.size === 'small');
  box.classList.toggle('min', !!st.min);
  const sz = box.querySelector('.fcsize'), mn = box.querySelector('.fcmin');
  sz.replaceChildren(icon(st.size === 'small' ? 'zoom-in' : 'zoom-out'));
  sz.title = st.size === 'small' ? 'Größer' : 'Kleiner'; sz.setAttribute('aria-label', sz.title);
  sz.hidden = !!st.min;
  mn.replaceChildren(icon('chev-down'));
  mn.title = st.min ? 'Ausklappen' : 'Einklappen'; mn.setAttribute('aria-label', mn.title);
}

// Kleiner Ersatz für ctx.go der Werkzeug-Seite: Links zwischen Werkzeugen bleiben im Fenster
const ctx = { go: (o) => { if (o && o.tab) showTab(o.tab); } };

async function showTab(k) {
  st.tab = k; save();
  for (const b of tabsEl.children) b.classList.toggle('on', b.dataset.k === k);
  body.textContent = '';
  body.scrollTop = 0;
  const root = h('div.ftroot');
  body.append(root);
  try {
    calcApi = null;
    if (k === 'calc') { kitM = await import('./kit.js'); calcApi = kitM.calcWidget(root, { compact: true, focus: false }); }
    else if (k === 'phys') (await import('./physik.js')).physWidget(root);
    else if (k === 'formulas') (await import('./kit.js')).formulasWidget(root, ctx);
    else if (k === 'units') (await import('./kit.js')).unitsWidget(root);
    else if (k === 'chem') (await import('./chem.js')).chemWidget(root);
    else if (k === 'plot') (await import('./plotter.js')).plotWidget(root);
    else if (k === 'dict') (await import('./dict.js')).dictWidget(root);
  } catch (e) { root.append(h('p.calm', { text: 'Konnte nicht geladen werden.' })); }
  updatePut();
}

// ---------- Was kann aufs Blatt? ----------
function options() {
  const out = [];
  if (st.tab === 'calc' && calcApi && kitM) {   // Taschenrechner: Ergebnis, mit Rechnung oder als Bruch
    const r = calcApi.result && calcApi.result();
    if (r) {
      const a = kitM.de(r.a), fr = kitM.toFrac(r.a, 1000);
      if (r.name) out.push({ label: `${r.name} = ${a}`, text: `${r.name} = ${a}` });
      else {
        out.push({ label: `Nur Ergebnis: ${a}`, text: a });
        if (r.q) out.push({ label: `Mit Rechnung: ${r.q} = ${a}`, text: `${r.q} = ${a}` });
        if (fr) { const f = `${fr.n < 0 ? '−' : ''}${Math.abs(fr.n)}/${fr.d}`; out.push({ label: `Als Bruch: ${f}`, text: f }); }
      }
    }
  }
  const sel = String(window.getSelection && window.getSelection()).trim();
  if (sel && box.contains(window.getSelection().anchorNode)) out.push({ label: 'Markierter Text: ' + sel, text: sel });
  const res = body.querySelector('.phres');
  if (res) {
    const name = res.querySelector('small')?.textContent || '';
    const sym = (name.match(/\(([^()]*)\)\s*$/) || [])[1] || '';
    const v = res.querySelector('.phresv')?.textContent.trim();
    const u = res.querySelector('select')?.value;
    if (v && v !== '–') {
      const line = `${sym ? sym + ' = ' : ''}${v}${u && u !== '1' ? ' ' + u : ''}`;
      out.push({ label: 'Ergebnis: ' + line, text: line });
      const f = body.querySelector('.phbig')?.textContent.replace(/\s+/g, ' ').trim();
      if (f) out.push({ label: 'Formel und Ergebnis', text: f + '\n' + line });
    }
  }
  const f = body.querySelector('.phbig');
  if (f && !res) out.push({ label: 'Formel: ' + f.textContent.replace(/\s+/g, ' ').trim(), text: f.textContent.replace(/\s+/g, ' ').trim() });
  return out;
}
function updatePut() {
  const put = box.querySelector('.fcput span');
  if (put) put.textContent = st.tab === 'formulas' ? 'Formel antippen = aufs Blatt' : 'Aufs Blatt';
}
function onPut(anchor) {
  const opts = options();
  if (!opts.length) { toast(st.tab === 'phys' ? 'Erst eine Formel öffnen und ausrechnen' : st.tab === 'formulas' ? 'Tipp eine Formel an' : 'Erst etwas markieren oder ausrechnen'); return; }
  if (opts.length === 1) { startPlacing(opts[0].text); return; }
  menu(anchor, opts.map((o) => ({ label: o.label.length > 46 ? o.label.slice(0, 45) + '…' : o.label, onClick: () => startPlacing(o.text) })));
}
function startPlacing(text) {
  stopPlacing();
  const panes = document.getElementById('edPanes');
  const onDown = (e) => {
    const pn = e.target.closest && e.target.closest('.edpane');
    if (!pn || !e.target.closest('.edscroll')) return;
    e.preventDefault(); e.stopPropagation();
    const ok = edInsertAt(text, e.clientX, e.clientY, +pn.dataset.pane || 0);
    stopPlacing();
    toast(ok ? 'Eingefügt. Mit dem Lasso verschiebbar, Rückgängig geht auch.' : 'Bitte direkt aufs Blatt tippen.', 2600);
  };
  panes.addEventListener('pointerdown', onDown, true);
  panes.classList.add('fcplacing');
  box.classList.add('placing');
  placing = () => { panes.removeEventListener('pointerdown', onDown, true); panes.classList.remove('fcplacing'); box.classList.remove('placing'); };
}
function stopPlacing() { if (placing) { const p = placing; placing = null; p(); } }

function build() {
  box = h('div.fcalc.ftool', { role: 'dialog', 'aria-label': 'Werkzeuge' });
  const grip = h('div.fchead', null,
    h('span.fcgrip', { 'aria-hidden': 'true' }),
    h('span.fctitle', { text: 'Werkzeuge' }),
    h('button.fcb.fcsize', { on: { click: () => { st.size = st.size === 'small' ? 'big' : 'small'; save(); applySize(); keepInside(); remember(); } } }),
    h('button.fcb.fcmin', { on: { click: () => { st.min = !st.min; save(); applySize(); keepInside(); } } }),
    h('button.fcb', { title: 'Werkzeuge schließen', 'aria-label': 'Werkzeuge schließen', on: { click: () => hideFloatTools() } }, icon('close')));
  tabsEl = h('div.fttabs');
  for (const [k, l, ic] of TABS) tabsEl.append(h('button', { 'data-k': k, title: l, 'aria-label': l, on: { click: () => showTab(k) } }, icon(ic), h('span', { text: l })));
  body = h('div.ftbody');
  const put = h('button.fcput', { on: { click: (e) => onPut(e.currentTarget) } }, icon('text'), h('span', { text: 'Aufs Blatt' }));
  const hint = h('div.fchint', null, h('span', { text: 'Jetzt aufs Blatt tippen' }), h('button.fcb.fccancel', { on: { click: () => stopPlacing() } }, 'Abbrechen'));
  box.append(grip, tabsEl, body, put, hint);

  // Formelsammlung: Karte antippen setzt die Formel aufs Blatt
  body.addEventListener('click', (e) => {
    if (st.tab !== 'formulas') return;
    const c = e.target.closest('.fcard');
    if (!c || c.classList.contains('physlink')) return;
    const n = c.querySelector('b')?.textContent || '', f = c.querySelector('.fmath')?.textContent || '';
    if (f) startPlacing(n ? `${n}: ${f}` : f);
  });

  let drag = null;
  grip.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    const r = box.getBoundingClientRect();
    drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top };
    grip.setPointerCapture(e.pointerId);
    box.classList.add('dragging');
  });
  grip.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) place(e.clientX - drag.dx, e.clientY - drag.dy); });
  const end = (e) => { if (drag && e.pointerId === drag.id) { drag = null; box.classList.remove('dragging'); remember(); } };
  grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  // Nichts ans Blatt durchreichen (kein Strich, kein Zoom), aber im Fenster scrollen erlauben
  box.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  box.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
  box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });

  ed().append(box);
  applySize();
  window.addEventListener('resize', () => requestAnimationFrame(keepInside));
  const lupe = document.getElementById('edLupe');
  if (lupe) { observer = new MutationObserver(() => requestAnimationFrame(keepInside)); observer.observe(lupe, { attributes: true, attributeFilter: ['hidden'] }); }
  showTab(st.tab);
}

export function toggleFloatTools(forceOpen = false, tab = null) {
  if (box && !box.hidden && !forceOpen && !tab) { hideFloatTools(); return; }
  const fresh = !box;
  if (fresh) build();
  box.hidden = false;
  if (st.min && tab) { st.min = false; save(); applySize(); }
  if (tab && (!fresh || tab !== st.tab)) showTab(tab);
  fit();
  placeFromStore();
  btn()?.classList.add('on'); btn()?.setAttribute('aria-pressed', 'true');
  try { if (!localStorage.getItem('tipFtool')) { localStorage.setItem('tipFtool', '1'); toast('Die Werkzeuge liegen jetzt auf dem Blatt. Oben am Griff verschieben, unten „Aufs Blatt“.', 4500); } } catch (e) { /* egal */ }
}
export function hideFloatTools() {
  stopPlacing();
  if (box) box.hidden = true;
  btn()?.classList.remove('on'); btn()?.setAttribute('aria-pressed', 'false');
}
