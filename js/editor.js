// Schreib-Ansicht: mit Apple Pencil (oder Finger) auf Blätter und Scans schreiben.
import * as db from './db.js';
import { fillHit } from './paper.js';
import { SHEET_GAP, SHEET_P, isSheets, sheetsHeight, sheetCountOf, sheetIndex, sheetTop, drawPageBg, flowLines } from './paper.js';
import { PAGE_W, A4_H, drawPaper, drawStroke, drawStrokes, drawMarkerLayer, renderPage, pageHeight, blobToImage, paperLines, fitText, lhOf, lineHeight, textWidthMax, FONT } from './paper.js';
import { makeTool, drawTool, hitTool, findEdge, snapPoint, niceAngle, niceRadius, magnetTool, TOOL_NAMES, KNOB_OFF, MM } from './tools.js';
import { menu, sheet, h as el, toast, busy, promptSheet, shareReady, zoomBar } from './ui.js';
import { compile, mathify, expoInput, supify } from './mathfn.js';
import { axesBox, axesFrame } from './paper.js';
import { detectGaps, textForGap, baselineShift, gapAt } from './gaps.js';

// Geteilte Ansicht: Es gibt zwei Blatt-Bereiche (links/rechts). Die Kennungen der Zeichenflächen
// zeigen immer auf den Bereich, in dem gerade geschrieben wird (pane 0 = links, 1 = rechts).
const PANE_IDS = new Set(['edScroll', 'edPage', 'edBg', 'edInk', 'edLive', 'edTpl', 'edSel']);
let pane = 0, split = false;
const $ = (id) => document.getElementById(pane && PANE_IDS.has(id) ? id + '2' : id);
const COLORS = [
  ['#1d1d1f', 'Graphit'], ['#1f4fbf', 'Blau'], ['#c62f2f', 'Rot'],
  ['#23764a', 'Grün'], ['#f2c230', 'Gelb'], ['#e2679f', 'Rosa'],
];
const SIZES = { pen: [0.8, 1.6, 3, 5], marker: [9, 14, 22, 32], text: [14, 18, 24, 34] };
const TOOLS = ['pen', 'marker', 'eraser', 'lasso', 'text', 'fill'];
const FANG = 1.8 * MM;          // Fangweite der Karo-Hilfe
const ERASER_R = 10;

let page = null, bg = null, strokes = [], undo = [], redo = [];
let tool = 'pen', color = COLORS[0][0], sizeIdx = (() => { try { const v = +localStorage.getItem('edSize'); return localStorage.getItem('edSize') !== null && v >= 0 && v <= 3 ? v : 2; } catch (err) { return 2; } })(), markerColor = COLORS[4][0];
let fingerDraws = true, penSeen = false;
let zoom = 1, onCloseCb = null, saveTimer = null, dirty = false;
let cur = null;               // Strich, der gerade gezeichnet wird
let liveFrom = 3;             // ab hier ist der Stift-Strich noch nicht gezeichnet
let rafId = 0;
const touches = new Map();    // Finger zum Schieben/Zoomen
let pinch = null;
let tpl = null;              // angelegtes Mathe-Werkzeug
let tplDrag = null;
let sel = null;              // Lasso-Auswahl { strokes: Set, box: [x0, y0, x1, y1] }
let textEd = null;           // offenes Textfeld { st, isNew, before, ta }
let gapMode = false, gaps = [], gapGroups = new Map(), gapTimer = 0, touchTap = null;
let gridAssist = true;       // Karo-Hilfe: Lineal und gerade Striche rasten an den Linien ein

try { const f = localStorage.getItem('fingerDraws'); if (f !== null) fingerDraws = f === '1'; } catch (e) { /* egal */ }
try { const g = localStorage.getItem('gridAssist'); if (g !== null) gridAssist = g === '1'; } catch (e) { /* egal */ }
// Linien des Papiers, an denen die Karo-Hilfe einrastet (oder null)
// Bei A4-Seiten beginnen die Linien auf jedem Blatt neu: y = Stelle, um die es geht.
const assistLines = (y = 0) => (page && page.kind === 'blank' && gridAssist ? sheetLines(paperLines(page.paper), y) : null);
function sheetLines(L, y) {
  if (!L || !isSheets(page)) return L;
  const t = sheetTop(y);
  return { gx: L.gx, gy: L.gy ? [L.gy[0], L.gy[1] + t] : null };
}

export async function openEditor(p, { onClose } = {}) {
  if (split) endSplit(false);
  pane = 0;
  onCloseCb = onClose; usedSplit = false;
  await loadInto(p);
  $('editor').hidden = false;
  buildPalette();
  layout(true);
  restoreView();
  updatePaneHeads();
}

// Lädt ein Blatt in den aktiven Bereich
async function loadInto(p) {
  if (page) rememberView();
  const [ink, blob] = await Promise.all([db.getInk(p.id), p.kind !== 'blank' ? db.getImage(p.id) : null]);
  const img = blob ? await blobToImage(blob) : null;
  page = p; strokes = ink; bg = img;
  undo = []; redo = []; dirty = false; zoom = 1;
  $('edPage').style.transform = ''; zAnim = false;
  cur = null; markLive = null; touches.clear(); pinch = null; tpl = null; tplDrag = null; sel = null; textEd = null;
  band = { x0: 0, x1: 0, y0: 0, y1: 0, s: 0 };
  exitGapMode();
}

async function close() {
  finishStroke();
  snapAllGaps();
  exitGapMode();
  commitText();
  const saves = [flushSave()];
  rememberView();
  if (split) withPane(1 - pane, () => { saves.push(flushSave()); rememberView(); });
  await Promise.all(saves);
  // A4-Seiten: Beim Verlassen wird jedes Blatt mit Inhalt eine eigene Seite (direkt dahinter im Heft)
  let splitDone = false, made = 0;
  try {
    const { splitPage } = await import('./sheetsplit.js');
    const jobs = [[page, strokes]];
    if (split) withPane(1 - pane, () => jobs.push([page, strokes]));
    for (const [pg, list] of jobs) {
      if (!pg || !isSheets(pg) || sheetCountOf(pageHeight(pg)) < 2) continue;
      busy(true, 'Blätter werden zu einzelnen Seiten …');
      made += await splitPage(pg, list); splitDone = true;
    }
  } catch (err) { console.warn(err); toast('Aufteilen in einzelne Seiten hat nicht geklappt: ' + err.message, 4000); }
  busy(false);
  if (made) toast(made === 1 ? 'Das zweite Blatt ist jetzt eine eigene Seite im Heft.' : `Die Blätter sind jetzt ${made + 1} einzelne Seiten im Heft.`, 3000);
  const closed = usedSplit || splitDone ? null : page;   // null: Bibliothek erneuert alle Vorschaubilder
  if (split) endSplit(false);
  if (LP.on) lpShow(false);
  import('./fcalc.js').then((m) => m.hideFloatCalc());
  import('./ftool.js').then((m) => m.hideFloatTools());
  $('editor').hidden = true;
  page = null; bg = null; strokes = [];
  if (onCloseCb) onCloseCb(closed);
}

// ---------- Geteilte Ansicht: zwei Blätter nebeneinander ----------
const stash = [null, null];   // Zustand des gerade nicht aktiven Bereichs
let usedSplit = false;
const grab = () => ({ page, bg, strokes, undo, redo, dirty, zoom, tpl, band });
function put(s) { ({ page, bg, strokes, undo, redo, dirty, zoom, tpl, band } = s); }
const paneEl = (i) => document.querySelector(`#edPanes .edpane[data-pane="${i}"]`);

// Kurz in den anderen Bereich wechseln (ohne Nebenwirkungen), z. B. zum Neuzeichnen beim Scrollen
function withPane(i, fn) {
  if (!split || i === pane) { fn(); return; }
  const mine = grab(), keepSel = sel, old = pane;
  sel = null;
  put(stash[i]); pane = i;
  try { fn(); } finally { stash[i] = grab(); pane = old; put(mine); sel = keepSel; }
}

// Bereich i zum Schreiben auswählen (Werkzeugleiste wirkt dann dort)
function activate(i) {
  if (!split || i === pane) return;
  finishStroke(); commitText(); exitGapMode();
  if (sel) { sel = null; drawSel(); }
  flushSave();
  touches.clear(); if (pinch) endPinch(); tplDrag = null; cur = null; endMarkLive();
  stash[pane] = grab();
  pane = i;
  put(stash[i]); stash[i] = null;
  updateToolbar(); updatePaneHeads();
  lpSync();
}

async function startSplit() {
  const p2 = await pickPage({ title: 'Zweites Blatt daneben', exclude: page.id, startBook: page.bookId });
  if (!p2 || !page) return;
  finishStroke(); commitText(); exitGapMode();
  if (sel) { sel = null; drawSel(); }
  flushSave();
  split = true; usedSplit = true;
  $('editor').classList.add('split');
  $('edPanes').classList.add('split');
  paneEl(1).hidden = false;
  stash[0] = grab();
  pane = 1;
  await loadInto(p2);
  layout(true);
  $('edScroll').scrollTop = 0;
  restoreView();
  withPane(0, () => layout(true));
  updateToolbar(); updatePaneHeads();
}

// Rechtes Blatt schließen; das linke bleibt offen
function endSplit(relayout = true) {
  if (!split) return;
  if (pane === 1) {
    finishStroke(); commitText(); exitGapMode();
    if (sel) { sel = null; drawSel(); }
    flushSave();
    put(stash[0]); pane = 0;
  } else { flushSave(); withPane(1, () => flushSave()); }
  stash[0] = stash[1] = null;
  split = false;
  for (const id of ['edBg2', 'edInk2', 'edLive2']) { const c = document.getElementById(id); c.width = c.height = 1; }
  paneEl(1).hidden = true;
  $('editor').classList.remove('split');
  $('edPanes').classList.remove('split');
  if (relayout) { layout(true); updateToolbar(); updatePaneHeads(); }
}

// Seiten links und rechts tauschen
function swapPanes() {
  if (!split) return;
  finishStroke(); commitText(); exitGapMode();
  if (sel) { sel = null; drawSel(); }
  const o = 1 - pane, mine = grab();
  put(stash[o]); stash[o] = mine;          // Inhalte tauschen, aktiver Bereich bleibt
  layout(true);
  withPane(o, () => layout(true));
  updateToolbar(); updatePaneHeads();
}

// Im Bereich i ein anderes Blatt öffnen
async function showInPane(i, p) {
  activate(i);
  finishStroke(); commitText();
  flushSave();
  await loadInto(p);
  layout(true);
  $('edScroll').scrollTop = 0;
  restoreView();
  updateToolbar(); updatePaneHeads();
}

const bookCache = new Map();
async function bookTitle(id) {
  if (id === db.INBOX_BOOK) return 'Eingang';
  if (!bookCache.has(id)) bookCache.set(id, (await db.getBook(id).catch(() => null))?.title || 'Blatt');
  return bookCache.get(id);
}
async function updatePaneHeads() {
  updateZbar();
  for (const i of [0, 1]) paneEl(i).classList.toggle('active', split && i === pane);
  if (!split) return;
  for (const i of [0, 1]) {
    let pg = null;
    withPane(i, () => { pg = page; });
    if (!pg) continue;
    const list = await db.listPages(pg.bookId);
    const k = list.findIndex((x) => x.id === pg.id);
    const head = paneEl(i).querySelector('.edphead');
    head.querySelector('.edpname').textContent = await bookTitle(pg.bookId);
    head.querySelector('.edpnum').textContent = k >= 0 ? `Seite ${k + 1} von ${list.length}` : '';
    const other = () => { let o = null; withPane(1 - i, () => { o = page; }); return o; };
    const step = (d) => { let j = k + d; if (list[j] && other() && list[j].id === other().id) j += d; return list[j] || null; };
    head.querySelector('[data-act="prev"]').disabled = !step(-1);
    head.querySelector('[data-act="next"]').disabled = !step(1);
    head._step = step;
  }
}
for (const i of [0, 1]) {
  paneEl(i).querySelector('.edphead').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const head = e.currentTarget, act = b.dataset.act;
    if (act === 'close') { endSplit(); return; }
    if (act === 'swap') { swapPanes(); return; }
    if (act === 'prev' || act === 'next') { const p = head._step && head._step(act === 'prev' ? -1 : 1); if (p) showInPane(i, p); return; }
    if (act === 'pick') {
      let mine = null, other = null;
      withPane(i, () => { mine = page; }); withPane(1 - i, () => { other = page; });
      const p = await pickPage({ title: i ? 'Blatt rechts wählen' : 'Blatt links wählen', exclude: other && other.id, current: mine && mine.id, startBook: mine && mine.bookId });
      if (p && (!mine || p.id !== mine.id)) showInPane(i, p);
    }
  });
}

// Auswahl: erst Buch/Heft/Mappe, dann die Seite (mit Vorschaubildern)
export const pickPageSheet = (o = {}) => pickPage(o);
async function pickPage({ title, exclude, current, startBook }) {
  const [subjects, books] = await Promise.all([db.listSubjects(), db.listAllBooks()]);
  const subj = new Map(subjects.map((s) => [s.id, s]));
  const order = (b) => [subjects.findIndex((s) => s.id === b.subjectId), b.title || ''];
  books.sort((a, b) => { const [x1, y1] = order(a), [x2, y2] = order(b); return x1 - x2 || y1.localeCompare(y2, 'de'); });
  const places = [{ id: db.INBOX_BOOK, title: 'Eingang', color: 'var(--muted)', kind: 'inbox' },
    ...books.map((b) => ({ id: b.id, title: b.title || 'Ohne Namen', color: subj.get(b.subjectId)?.color || 'var(--muted)', sub: subj.get(b.subjectId)?.name || '', kind: b.kind }))];
  const urls = [];
  const res = await sheet(title, (body, done) => {
    const list = el('div.pickbooks', { role: 'listbox', 'aria-label': 'Bücher und Hefte' });
    const grid = el('div.pickpages');
    let token = 0;
    const show = async (pl) => {
      list.querySelectorAll('.pickbook').forEach((x) => x.classList.toggle('on', x.dataset.id === pl.id));
      const my = ++token;
      grid.replaceChildren(el('p.pickempty', { text: 'Lädt …' }));
      const pages = await db.listPages(pl.id);
      if (my !== token) return;
      grid.replaceChildren();
      if (!pages.length) { grid.append(el('p.pickempty', { text: 'Hier sind noch keine Seiten.' })); return; }
      pages.forEach((p, k) => {
        const busyHere = p.id === exclude, here = p.id === current;
        const img = el('img', { alt: '' });
        const tile = el('button.picktile' + (here ? '.on' : ''), { disabled: busyHere, on: { click: () => done(p) } },
          el('span.pickthumb', null, img),
          el('small', { text: busyHere ? 'schon offen' : here ? `Seite ${k + 1} · offen` : `Seite ${k + 1}` }));
        grid.append(tile);
        db.getThumb(p.id).then((t) => { if (t && my === token) { const u = URL.createObjectURL(t); urls.push(u); img.src = u; } }).catch(() => {});
      });
    };
    for (const pl of places) {
      list.append(el('button.pickbook', { 'data-id': pl.id, style: { '--c': pl.color }, on: { click: () => show(pl) } },
        el('i.dot'), el('span', null, el('b', { text: pl.title }), pl.sub ? el('small', { text: pl.sub }) : null)));
    }
    body.append(el('div.pickcols', null, list, grid));
    show(places.find((x) => x.id === startBook) || places[0]);
    setTimeout(() => list.querySelector('.pickbook.on')?.scrollIntoView({ block: 'nearest' }), 30);
  }, { wide: true });
  for (const u of urls) URL.revokeObjectURL(u);
  return res || null;
}

// ---------- Werkzeugleiste ----------
function buildPalette() {
  const box = $('edColors');
  if (box.children.length) { updateToolbar(); return; }
  COLORS.forEach(([c, name]) => {
    const b = document.createElement('button');
    b.className = 'swatch'; b.style.setProperty('--sw', c);
    b.setAttribute('aria-label', name); b.title = name;
    b.dataset.color = c;
    b.addEventListener('click', () => {
      if (tool === 'marker') markerColor = c;
      else { color = c; if (tool === 'eraser' || tool === 'lasso') setTool('pen'); }
      if (textEd) { textEd.st.color = c; styleText(); }
      updateToolbar();
    });
    box.append(b);
  });
  // Eigene Farbe (Farbwähler)
  const inp = document.createElement('input');
  inp.type = 'color'; inp.value = '#7a5cff'; inp.setAttribute('aria-label', 'Eigene Farbe');
  const lab = document.createElement('label');
  lab.className = 'swatch custom'; lab.title = 'Eigene Farbe'; lab.dataset.custom = '1';
  lab.append(inp);
  inp.addEventListener('input', () => {
    const c = inp.value;
    if (tool === 'marker') markerColor = c;
    else { color = c; if (tool === 'eraser' || tool === 'lasso') setTool('pen'); }
    if (textEd) { textEd.st.color = c; styleText(); }
    updateToolbar();
  });
  box.append(lab);
  updateToolbar();
}

function setTool(t) { if (t !== 'text') commitText(); tool = t; if (t !== 'lasso' && sel) { sel = null; drawSel(); } updateToolbar(); }

function updateToolbar() {
  for (const t of TOOLS) {
    $('ed_' + t).classList.toggle('on', tool === t);
    $('ed_' + t).setAttribute('aria-pressed', tool === t);
  }
  const active = tool === 'marker' ? markerColor : color;
  const known = COLORS.some(([c]) => c === active);
  [...$('edColors').children].forEach((b) => {
    if (b.dataset.custom) { b.classList.toggle('on', tool !== 'eraser' && !known); b.classList.toggle('set', !known); if (!known) b.style.setProperty('--sw', active); return; }
    b.classList.toggle('on', tool !== 'eraser' && b.dataset.color === active);
  });
  [...$('edSizes').children].forEach((b, i) => b.classList.toggle('on', i === sizeIdx));
  $('edTools').classList.toggle('erasing', tool === 'eraser' || tool === 'lasso');
  $('edTools').classList.toggle('texting', tool === 'text');
  $('edTools').classList.toggle('filling', tool === 'fill');
  $('edMath').classList.toggle('on', !!tpl && tpl.type !== 'ruler' && tpl.type !== 'triangle');
  $('edQRuler').classList.toggle('on', !!tpl && tpl.type === 'ruler');
  $('edQTri').classList.toggle('on', !!tpl && tpl.type === 'triangle');
  $('edQRuler').setAttribute('aria-pressed', String(!!tpl && tpl.type === 'ruler'));
  $('edQTri').setAttribute('aria-pressed', String(!!tpl && tpl.type === 'triangle'));
  $('edSelDelete').hidden = !sel;
  $('edUndo').disabled = !undo.length;
  $('edRedo').disabled = !redo.length;
  $('edFinger').classList.toggle('on', fingerDraws);
  $('edFinger').setAttribute('aria-pressed', fingerDraws);
  $('edFingerLabel').textContent = fingerDraws ? 'Finger schreibt' : 'Finger blättert';
  $('edSplit').classList.toggle('on', split);
  $('edSplit').setAttribute('aria-label', split ? 'Geteilte Ansicht beenden' : 'Zweites Blatt daneben');
  $('edSplit').title = split ? 'Rechtes Blatt schließen' : 'Zweites Blatt daneben öffnen';
  lpUpdateUi();
}

$('ed_pen').addEventListener('click', () => setTool('pen'));
$('ed_marker').addEventListener('click', () => {
  setTool('marker');
  // Einmaliger Tipp: Markiertes auf Scans wird zu Lernkarten
  try {
    if (page && page.kind !== 'blank' && !localStorage.getItem('tipMarkCards')) { localStorage.setItem('tipMarkCards', '1'); toast('Tipp: Was du auf Scans markierst, wird unter „Werkzeuge“ → „Lernkarten aus Markiertem“ zu Karteikarten.', 5500); }
  } catch (err) { /* egal */ }
});
$('ed_eraser').addEventListener('click', () => setTool('eraser'));
$('ed_lasso').addEventListener('click', () => setTool('lasso'));
$('ed_text').addEventListener('click', () => setTool('text'));
$('ed_fill').addEventListener('click', () => {
  setTool('fill');
  try { if (!localStorage.getItem('tipFill')) { localStorage.setItem('tipFill', '1'); toast('Farbeimer: Tippe in eine umrandete Fläche. Jede Farbe geht über den bunten Kreis.', 4500); } } catch (err) { /* egal */ }
});
[...$('edSizes').children].forEach((b, i) => b.addEventListener('click', () => {
  sizeIdx = i;
  try { localStorage.setItem('edSize', String(i)); } catch (err) { /* egal */ }
  if (textEd) { setTextSize(textEd.st, SIZES.text[i]); styleText(); }
  updateToolbar();
}));
$('edUndo').addEventListener('click', doUndo);
$('edRedo').addEventListener('click', doRedo);
$('edDone').addEventListener('click', close);
$('edSplit').addEventListener('click', () => { if (split) endSplit(); else startSplit(); });
// ---------- Arbeitsblatt: Name/Datum einsetzen, als PDF teilen ----------
$('edShare').addEventListener('click', (e) => {
  menu(e.currentTarget, [
    { label: 'Als PDF teilen', icon: 'share', onClick: sharePagePdf },
    { label: 'Name und Datum einsetzen', icon: 'text', onClick: stampName },
    { label: 'Namen ändern', icon: 'edit', onClick: () => { try { localStorage.removeItem('myName'); } catch (err) { /* egal */ } stampName(); } },
    { label: 'Stichworte für die Suche …', icon: 'search', onClick: tagsFlow },
    ...(page && page.kind === 'blank' ? ['sep',
      { label: (isSheets(page) ? '✓ ' : '') + 'A4-Seiten untereinander', icon: 'page', onClick: () => setFlow('a4') },
      { label: (!isSheets(page) ? '✓ ' : '') + 'Endlose Seite (ohne Seitenränder)', icon: 'page', onClick: () => setFlow('endless') },
      ...(isSheets(page) ? [
        { label: 'Neue A4-Seite unten anhängen', icon: 'plus', onClick: addSheet },
        ...(sheetCountOf(pageHeight(page)) > 1 ? [{ label: 'Letzte leere Seite entfernen', icon: 'trash', onClick: dropSheet }] : []),
      ] : [])] : []),
    'sep',
    { label: 'Als Papierflieger falten', icon: 'plane', onClick: planeFlow },
  ]);
});
// ---------- A4-Seiten / endlose Seite ----------
function setFlow(mode) {
  if (!page || page.kind !== 'blank') return;
  finishStroke(); commitText();
  if ((mode === 'a4') === isSheets(page)) return;
  if (mode === 'a4') {
    const b = contentBottom();
    const n = Math.max(1, sheetIndex(b) + 1);
    // Steht etwas genau im Spalt zwischen zwei Blättern? Dann ehrlich Bescheid sagen.
    let inGap = false;
    for (const st of strokes) {
      const p = st.pts || [];
      for (let i = 1; i < p.length && !inGap; i += 3) { const r = p[i] - sheetTop(p[i]); if (r > A4_H && st.tool !== 'text') inGap = true; }
    }
    setSheets(n);
    redrawInk(); changed();
    toast(inGap ? 'Jetzt A4-Seiten. Ein paar Striche liegen genau auf einer Seitengrenze – mit dem Lasso kannst du sie verschieben.' : 'Jetzt A4-Seiten untereinander. Unten kommt automatisch ein neues Blatt dazu.', 4500);
  } else {
    page.flow = 'endless';
    db.updatePage(page.id, { flow: 'endless', h: pageHeight(page) }).catch((e) => console.warn(e));
    page.h = pageHeight(page);
    const sc = $('edScroll'), top = sc.scrollTop;
    layout(true); sc.scrollTop = top;
    redrawInk(); changed();
    toast('Jetzt eine endlose Seite ohne Seitenränder.', 3000);
  }
  updateToolbar();
}
function addSheet() {
  if (!page || !isSheets(page)) return;
  finishStroke(); commitText();
  const n = sheetCountOf(pageHeight(page)) + 1;
  setSheets(n);
  const sc = $('edScroll'), pr = $('edPage').getBoundingClientRect(), sr = sc.getBoundingClientRect();
  const k = pr.width / PAGE_W;
  sc.scrollTo({ top: sc.scrollTop + (pr.top - sr.top) + (n - 1) * SHEET_P * k - 16, behavior: 'smooth' });
  toast(`Seite ${n} angehängt.`, 2000);
}
function dropSheet() {
  if (!page || !isSheets(page)) return;
  finishStroke(); commitText();
  const n = sheetCountOf(pageHeight(page));
  if (n < 2) return;
  if (contentBottom() > (n - 1) * SHEET_P - SHEET_GAP / 2) { toast('Auf der letzten Seite steht noch etwas. Erst löschen, dann geht es.', 3500); return; }
  setSheets(n - 1);
  toast('Letzte Seite entfernt.', 2000);
}
async function tagsFlow() {
  const pg = page; if (!pg) return;
  const res = await sheet('Stichworte für die Suche', (body, close) => {
    const input = el('textarea.field.tagfield', { rows: 3, id: 'tagField', placeholder: 'z. B. Photosynthese, Zellatmung, Test 12.3.' });
    input.value = pg.tags || '';
    body.append(
      el('p.dlgtext', { text: 'Die Suche findet diese Seite über die Wörter hier. Schreib einfach mit dem Pencil ins Feld, das iPad macht daraus Text (Kritzeln/Scribble).' }),
      input,
      el('div.dlgactions', null,
        el('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }),
        el('button.btn.primary', { text: 'Sichern', on: { click: () => close({ v: input.value.replace(/\s+/g, ' ').trim() }) } })));
    setTimeout(() => input.focus(), 50);
  });
  if (!res) return;
  await db.updatePage(pg.id, { tags: res.v });
  pg.tags = res.v;
  toast(res.v ? 'Stichworte gesichert. Die Suche findet die Seite jetzt.' : 'Stichworte entfernt.');
}
async function planeFlow() {
  finishStroke(); commitText();
  await flushSave();
  const c = renderPage(page, bg, strokes, 720);
  const m = await import('./plane.js');
  await m.paperPlane(c);
}
async function sharePagePdf() {
  finishStroke(); commitText();
  await flushSave();
  busy(true, 'PDF wird erstellt …');
  try {
    const { exportPdf } = await import('./pdfio.js');
    const blob = await exportPdf([page]);
    busy(false);
    const d = new Date();
    const name = `Arbeitsblatt ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}.pdf`;
    await shareReady('Arbeitsblatt ist bereit', name, blob, { hint: 'Im Teilen-Menü kannst du es per Mail, AirDrop oder Teams an deine Lehrkraft schicken oder „In Dateien sichern“ wählen.' });
  } catch (err) { busy(false); toast('PDF fehlgeschlagen: ' + err.message, 5000); }
}
async function stampName() {
  commitText();
  let name = '';
  try { name = localStorage.getItem('myName') || ''; } catch (err) { /* egal */ }
  if (!name) {
    name = await promptSheet('Dein Name', { label: 'So steht er auf deinen Arbeitsblättern', placeholder: 'Vorname Nachname', ok: 'Einsetzen' });
    if (!name || !name.trim()) return;
    name = name.trim();
    try { localStorage.setItem('myName', name); } catch (err) { /* egal */ }
  }
  const d = new Date();
  const text = `${name} · ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
  const x = PAGE_W - 30 * MM - Math.min(320, text.length * 10), y = 12 * MM;
  const st = { tool: 'text', color, size: 18, text, pts: [x, y, 0, x, y + 24, 0] };
  fitText(st);
  const w = st.pts[3] - st.pts[0];
  if (w > 0 && st.pts[0] + w > PAGE_W - 8 * MM) { const dx = PAGE_W - 8 * MM - w - st.pts[0]; st.pts[0] += dx; st.pts[3] += dx; }
  strokes.push(st); undo.push({ type: 'add', stroke: st }); redo = []; changed(); redrawInk(); updateToolbar();
  toast('Name und Datum stehen oben rechts. Mit dem Lasso kannst du sie verschieben.', 3500);
}
// ---------- Vorlesen und Diktieren ----------
$('edSpeak').addEventListener('click', (e) => {
  menu(e.currentTarget, [
    { label: 'Seite vorlesen', icon: 'speak', onClick: speakPage },
    { label: 'Diktieren: Text einfügen', icon: 'mic', onClick: dictateText },
  ]);
});
async function speakPage() {
  finishStroke(); commitText();
  const own = strokes.filter((x) => x.tool === 'text').sort((a, b) => a.pts[1] - b.pts[1] || a.pts[0] - b.pts[0]).map((x) => x.text);
  let ocr = page.ocr;
  if (page.kind !== 'blank' && ocr == null) {
    busy(true, 'Text auf der Seite wird erkannt …');
    try { const { ocrPages } = await import('./ocr.js'); await ocrPages([page], (t) => { const b = $('busyText'); if (b) b.textContent = t; }); ocr = page.ocr; }
    catch (err) { toast('Texterkennung fehlgeschlagen: ' + err.message, 4000); }
    busy(false);
  }
  const text = [ocr, ...own].filter(Boolean).join('\n\n');
  const { readAloud } = await import('./speech.js');
  readAloud(text, { title: 'Seite vorlesen', emptyHint: page.kind === 'blank' ? 'Auf dieser Seite gibt es noch keinen getippten Text. Handschrift kann die App nicht vorlesen.' : 'Auf dieser Seite wurde kein gedruckter Text gefunden. Handschrift kann die App nicht vorlesen.' });
}
async function dictateText() {
  finishStroke(); commitText();
  const { dictate } = await import('./speech.js');
  const text = await dictate({ title: 'Diktieren' });
  if (!text) return;
  const sc = $('edScroll').getBoundingClientRect(), pr = $('edPage').getBoundingClientRect();
  const k = pr.width / PAGE_W, H = pageHeight(page);
  const x = Math.max(15 * MM, Math.min(PAGE_W - 80 * MM, (sc.left + 40 - pr.left) / k));
  const y = Math.max(12 * MM, Math.min(H - 30 * MM, (sc.top + sc.height * 0.3 - pr.top) / k));
  const st = { tool: 'text', color, size: SIZES.text[sizeIdx] || 18, text, pts: [x, y, 0, x, y + 24, 0] };
  fitText(st);
  strokes.push(st); undo.push({ type: 'add', stroke: st }); redo = []; changed(); redrawInk(); updateToolbar();
  toast('Text eingefügt. Mit dem Lasso kannst du ihn verschieben.', 3000);
}
$('edFinger').addEventListener('click', () => {
  fingerDraws = !fingerDraws;
  try { localStorage.setItem('fingerDraws', fingerDraws ? '1' : '0'); } catch (e) { /* egal */ }
  updateToolbar();
});

// ---------- Größe und Zeichnen der Ebenen ----------
function fitWidth() {
  const sc = $('edScroll');
  // Heftseiten: Breite wie bei einem A4-Blatt, auch wenn die Seite nach unten länger wird
  const h = page.kind === 'blank' ? A4_H : pageHeight(page);
  // unten bleibt Platz für die Zoom-Leiste
  return Math.min(sc.clientWidth - 48, (sc.clientHeight - 24 - 96) * PAGE_W / h) || 600;
}

function setZoom(z, rerender = true) {
  zoom = Math.max(ZMIN, Math.min(ZMAX, z));
  layout(rerender);
}

function layout(rerender) {
  if (!page) return;
  const h = pageHeight(page);
  const cssW = Math.round(fitWidth() * zoom);
  const cssH = Math.round(cssW * h / PAGE_W);
  const wrap = $('edPage');
  wrap.style.width = cssW + 'px';
  wrap.style.height = cssH + 'px';
  drawSheetDivs();
  if (!rerender) return;
  for (const id of ['edTpl', 'edSel']) $(id).setAttribute('viewBox', `0 0 ${PAGE_W} ${h}`);
  drawTool($('edTpl'), tpl);
  drawSel();
  styleText();
  renderBand(true);
  lpSync();
}

// Lange Seiten: Die Zeichenflächen decken nur den sichtbaren Bereich (plus Rand) ab, nicht die ganze Seite.
// Sonst würde eine endlose Heftseite den Speicher des iPads sprengen. band = { y0, y1 } in Seiten-Einheiten.
let band = { x0: 0, x1: 0, y0: 0, y1: 0, s: 0 };
const MAX_PX = 9e6;   // höchstens so viele Pixel pro Zeichenfläche
// Auch beim starken Heranzoomen scharf: Die Flächen haben immer die volle Bildschirm-Auflösung,
// decken dann aber nur den sichtbaren Ausschnitt ab (auch waagerecht).
function renderBand(force) {
  if (!page) return;
  if (!force && zAnim) return;
  const h = pageHeight(page), wrap = $('edPage'), sc = $('edScroll');
  const cssW = parseFloat(wrap.style.width) || wrap.clientWidth || 1;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const s = Math.min(16000, cssW * dpr) / PAGE_W;   // Geräte-Pixel pro Seiten-Einheit
  const k = cssW / PAGE_W;                 // CSS-Pixel pro Seiten-Einheit
  let x0 = 0, x1 = PAGE_W, y0 = 0, y1 = h;
  if (PAGE_W * h * s * s > MAX_PX) {
    const pr = wrap.getBoundingClientRect(), sr = sc.getBoundingClientRect();
    const vL = (sr.left - pr.left) / k, vW = sr.width / k, vT = (sr.top - pr.top) / k, vH = sr.height / k;
    let bw = PAGE_W;
    if (PAGE_W * vH * 2.2 * s * s > MAX_PX) bw = Math.min(PAGE_W, vW * 1.6);
    const bh = Math.min(h, Math.max(vH * 1.25, MAX_PX / (bw * s * s)));
    const nx0 = Math.max(0, vL - vW * 0.1), nx1 = Math.min(PAGE_W, vL + vW * 1.1);
    const ny0 = Math.max(0, vT - vH * 0.1), ny1 = Math.min(h, vT + vH * 1.1);
    if (!force && band.s === s && band.x0 <= nx0 && band.x1 >= nx1 && band.y0 <= ny0 && band.y1 >= ny1 && band.y1 > band.y0) return;
    x0 = Math.max(0, vL + vW / 2 - bw / 2); x1 = Math.min(PAGE_W, x0 + bw); x0 = Math.max(0, x1 - bw);
    y0 = Math.max(0, vT + vH / 2 - bh / 2); y1 = Math.min(h, y0 + bh); y0 = Math.max(0, y1 - bh);
  } else if (!force && band.s === s && band.x0 === 0 && band.x1 === PAGE_W && band.y0 === 0 && band.y1 === h) return;
  band = { x0, x1, y0, y1, s };
  const pxW = Math.max(1, Math.round((x1 - x0) * s)), pxH = Math.max(1, Math.round((y1 - y0) * s));
  for (const id of ['edBg', 'edInk', 'edLive']) {
    const c = $(id); c.width = pxW; c.height = pxH;
    c.style.left = (x0 * k) + 'px'; c.style.width = ((x1 - x0) * k) + 'px'; c.style.right = 'auto';
    c.style.top = (y0 * k) + 'px'; c.style.height = ((y1 - y0) * k) + 'px'; c.style.bottom = 'auto';
    c.getContext('2d').setTransform(1, 0, 0, 1, -x0 * s, -y0 * s);
  }
  const bctx = $('edBg').getContext('2d');
  if (bg) { bctx.fillStyle = '#fff'; bctx.fillRect(x0 * s, y0 * s, pxW, pxH); bctx.drawImage(bg, 0, 0, PAGE_W * s, h * s); }
  else drawPageBg(bctx, page, s, y0, y1, null);
  redrawInk();
}
// Leinwand leeren (unabhängig vom Ausschnitt)
function wipe(c) { const x = c.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.restore(); }
const bandRaf = [0, 0];
for (const i of [0, 1]) {
  document.getElementById(i ? 'edScroll2' : 'edScroll').addEventListener('scroll', (ev) => {
    // Während der Pencil schreibt, bleibt das Blatt stehen (nichts darf es wegschieben)
    if (i === pane && cur && cur.lock && !cur.lupe) {
      const sc = ev.currentTarget;
      if (Math.abs(sc.scrollTop - cur.lock[1]) > 1 || Math.abs(sc.scrollLeft - cur.lock[0]) > 1) { sc.scrollLeft = cur.lock[0]; sc.scrollTop = cur.lock[1]; return; }
    }
    if (!bandRaf[i]) bandRaf[i] = requestAnimationFrame(() => { bandRaf[i] = 0; if (page && (i === pane || split)) withPane(i, () => renderBand(false)); });
  }, { passive: true });
}

// Endlose Heftseite: Wenn unten geschrieben wird, kommt neues Papier dazu (in halben Seiten).
function contentBottom() {
  let b = 0;
  for (const st of strokes) {
    const p = st.pts || [];
    for (let i = 1; i < p.length; i += 3) if (p[i] > b) b = p[i];
    if (st.tool === 'text') b = Math.max(b, (p[4] || 0), (p[1] || 0) + (st.lh || 40) * (String(st.text || '').split('\n').length + 1));
  }
  return b;
}
function growPage() {
  if (!page || page.kind !== 'blank') return;
  if (isSheets(page)) {
    // A4-Seiten: Kommt man unten aufs letzte Blatt, liegt darunter schon ein neues A4-Blatt bereit
    const H = pageHeight(page), b = contentBottom(), n = sheetCountOf(H);
    const need = sheetIndex(b) + 1 + (b > sheetTop(b) + A4_H * 0.55 ? 1 : 0);
    if (need <= n) return;
    setSheets(need);
    return;
  }
  const H = pageHeight(page), b = contentBottom(), step = A4_H / 2;
  if (b < H - A4_H * 0.4) return;
  const nh = Math.ceil((b + A4_H * 0.6) / step) * step;
  if (nh <= H) return;
  page.h = nh;
  db.updatePage(page.id, { h: nh }).catch((e) => console.warn(e));
  const sc = $('edScroll'), top = sc.scrollTop;
  layout(true);
  sc.scrollTop = top;
}
// Anzahl der A4-Blätter setzen (speichert mit), Blatt bleibt an seiner Stelle
function setSheets(n) {
  const nh = sheetsHeight(n);
  page.h = nh; page.flow = 'a4';
  db.updatePage(page.id, { h: nh, flow: 'a4' }).catch((e) => console.warn(e));
  const sc = $('edScroll'), top = sc.scrollTop, left = sc.scrollLeft;
  layout(true);
  sc.scrollTop = top; sc.scrollLeft = left;
}
// Text auf A4-Seiten bricht auf das nächste Blatt um (Merkmal flow am Textfeld, wird mit gespeichert)
function syncFlow() {
  if (!page || page.kind !== 'blank') return;
  const want = isSheets(page) ? 1 : 0;
  for (const st of strokes) {
    if (st.tool !== 'text' || (st.flow ? 1 : 0) === want) continue;
    if (want) st.flow = 1; else delete st.flow;
    fitText(st); dirty = true;
  }
}
// Blatt-Hintergründe (weiß mit Schatten) für die A4-Ansicht
function drawSheetDivs() {
  const wrap = $('edPage');
  const on = isSheets(page);
  wrap.classList.toggle('sheets', on);
  const old = [...wrap.querySelectorAll(':scope > .edsheet')], nos = [...wrap.querySelectorAll(':scope > .edsheetno')];
  const n = on ? sheetCountOf(pageHeight(page)) : 0, H = pageHeight(page);
  while (old.length > n) old.pop().remove();
  while (nos.length > n) nos.pop().remove();
  for (let i = 0; i < n; i++) {
    let d = old[i], t = nos[i];
    if (!d) { d = el('div.edsheet', { 'aria-hidden': 'true' }); wrap.prepend(d); old.push(d); }
    if (!t) { t = el('span.edsheetno', { 'aria-hidden': 'true' }); wrap.append(t); nos.push(t); }
    d.style.top = (i * SHEET_P / H * 100) + '%';
    d.style.height = (A4_H / H * 100) + '%';
    // Seitenzahl unten rechts auf dem Blatt (nur Anzeige, kommt nicht ins PDF)
    t.style.bottom = ((H - i * SHEET_P - A4_H) / H * 100) + '%';
    t.textContent = n > 1 ? `${i + 1} / ${n}` : '';
  }
}
window.addEventListener('resize', () => { if (!page) return; layout(true); if (split) withPane(1 - pane, () => layout(true)); });

const scale = () => band.s || $('edInk').width / PAGE_W;

function redrawInk() {
  syncFlow();
  const c = $('edInk'), ctx = c.getContext('2d');
  wipe(c);
  const s = scale(), y0 = band.y0, y1 = band.y1, vis = [];
  for (const st of strokes) {
    if (textEd && st === textEd.st) continue;
    if (y0 > 0 || y1 < pageHeight(page) || band.x0 > 0 || band.x1 < PAGE_W) {
      // nur Striche im Ausschnitt zeichnen (schneller bei langen Seiten)
      const p = st.pts || []; let lo = Infinity, hi = -Infinity;
      let lx = Infinity, hx = -Infinity;
      for (let i = 1; i < p.length; i += 3) { if (p[i] < lo) lo = p[i]; if (p[i] > hi) hi = p[i]; if (p[i - 1] < lx) lx = p[i - 1]; if (p[i - 1] > hx) hx = p[i - 1]; }
      const pad = st.tool === 'text' ? 400 : (st.size || 10) * 4 + 20;
      if (st.tool !== 'fill' && (hi < y0 - pad || lo > y1 + pad)) continue;
      if (st.tool !== 'fill' && st.tool !== 'text' && (hx < band.x0 - pad || lx > band.x1 + pad)) continue;
    }
    vis.push(st);
  }
  // Beim Markern liegen die alten Marker solange auf der Live-Ebene (zusammen mit dem neuen Strich)
  drawStrokes(ctx, vis, s, { noMarkers: !!markLive });
  if (markLive) markLive.list = vis.filter((st) => st.tool === 'marker');
  lpRefresh();
}

// Marker-Strich läuft: Marker sind aus der Tinten-Ebene genommen und liegen auf der Live-Ebene
let markLive = null;
function startMarkLive() { markLive = { list: [] }; redrawInk(); }
function endMarkLive() { if (!markLive) return; markLive = null; redrawInk(); }
function clearLive() {
  wipe($('edLive'));
  if (LP.on) lpWipe('lpLive');
}

// Zeichnet höchstens einmal pro Bildschirm-Bild (schnell, auch bei langen Strichen).
function scheduleLive() {
  if (rafId) return;
  rafId = requestAnimationFrame(() => {
    rafId = 0;
    if (!cur || cur.erase) return;
    const ctx = $('edLive').getContext('2d');
    if (cur.tool === 'marker') {
      clearLive();
      // alte Marker + neuer Strich als EINE Ebene: Überlappen wird nicht dunkler
      drawMarkerLayer(ctx, [...(markLive ? markLive.list : []), cur], scale());
      if (cur.lupe) lpLiveDraw(cur, 3);
    } else {
      // Stift: nur die neuen Stücke zeichnen
      drawStroke(ctx, cur, scale(), liveFrom, false);
      if (cur.lupe) lpLiveDraw(cur, liveFrom);
      liveFrom = Math.max(3, cur.pts.length);
    }
  });
}

// ---------- Stift-Eingabe (Pointer Events: Pencil, Finger, Maus) ----------
function toPage(e) {
  const r = $('edPage').getBoundingClientRect();
  return [
    Math.round(((e.clientX - r.left) / r.width) * PAGE_W * 50) / 50,
    Math.round(((e.clientY - r.top) / r.width) * PAGE_W * 50) / 50,
  ];
}
function pressureOf(e) {
  if (e.pointerType === 'pen') return Math.round((e.pressure || 0.5) * 100) / 100;
  return 0.5;
}

const areas = [document.getElementById('edScroll'), document.getElementById('edScroll2')];
const area = { addEventListener: (t, fn, o) => areas.forEach((a, i) => a.addEventListener(t, (e) => onArea(i, t, e, fn), o)) };
// Ereignisse aus dem anderen Bereich: beim Aufsetzen dorthin wechseln, sonst ignorieren
function onArea(i, t, e, fn) {
  if (i !== pane && t === 'pointerdown') {
    if (!split) return;
    // Handballen im anderen Bereich, während der Pencil schreibt: nicht wechseln
    if (e.pointerType === 'touch' && (cur || touches.size || tplDrag)) return;
    activate(i);
  }
  fn(e);
}

// iPad: Scribble, Lupe und Text-Auswahl abfangen, sonst gehen Pencil-Striche verloren
for (const t of ['touchstart', 'touchmove']) {
  area.addEventListener(t, (e) => { if (page && !e.target.closest('.edtext')) e.preventDefault(); }, { passive: false });
}
area.addEventListener('contextmenu', (e) => e.preventDefault());
area.addEventListener('selectstart', (e) => { if (!e.target.closest('.edtext')) e.preventDefault(); });

area.addEventListener('pointerdown', (e) => {
  hideHover();
  if (!page) return;
  if (e.target.closest('.edtext')) return;   // im Textfeld: normal tippen/markieren
  if (textEd) {
    // Tippen daneben schließt das Textfeld
    commitText();
    e.preventDefault();
    return;
  }
  if (e.pointerType === 'pen' && !penSeen) {
    penSeen = true;
    // Wie bei Apple: sobald der Pencil benutzt wird, blättert der Finger nur noch
    if (fingerDraws) { fingerDraws = false; updateToolbar(); }
  }
  if (e.pointerType === 'pen') { lastPenAt = performance.now(); palmCancel(); }
  const onPage = !!e.target.closest('.edpage');
  const [x, y] = toPage(e);
  const drawsHere = e.pointerType !== 'touch' || fingerDraws;

  // 1) Zweiter Finger auf dem Werkzeug: drehen
  if (tplDrag && tplDrag.mode === 'body' && e.pointerType === 'touch' && tplDrag.type === 'touch' && !tplDrag.id2) {
    tplDrag.id2 = e.pointerId; tplDrag.p2 = [x, y]; tplDrag.p1 = tplDrag.last;
    tplDrag.a0 = tpl.angle; tplDrag.v0 = Math.atan2(y - tplDrag.last[1], x - tplDrag.last[0]);
    e.preventDefault();
    return;
  }

  // 2) Strich an der Kante eines Werkzeugs: einrasten (der Drehknopf hat Vorrang)
  const hit = tpl && onPage && !cur ? hitTool(tpl, x, y) : null;
  let snapEdge = null;
  if (tpl && onPage && hit !== 'knob' && drawsHere && (tool === 'pen' || tool === 'marker')) snapEdge = findEdge(tpl, x, y);

  // 3) Werkzeug anfassen (verschieben, drehen, Radius)
  if (hit && !snapEdge) {
    {
      tplDrag = { mode: hit, id: e.pointerId, type: e.pointerType, start: [x, y], last: [x, y], x0: tpl.x, y0: tpl.y, a0: tpl.angle,
        off: Math.atan2(y - tpl.y, x - tpl.x) * 180 / Math.PI - tpl.angle };
      try { $('edScroll').setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
      e.preventDefault();
      return;
    }
  }

  if (tool === 'text' && onPage && !cur && (e.pointerType !== 'touch' || touches.size === 0)) {
    // Textfeld: beim Loslassen öffnen (iPad zeigt die Tastatur nur bei einer echten Berührung)
    cur = { textTap: true, id: e.pointerId, type: e.pointerType, at: [x, y], cx: e.clientX, cy: e.clientY, scrolling: false };
    try { $('edScroll').setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    e.preventDefault();
    return;
  }

  if (tool === 'fill' && onPage && drawsHere && !cur) {
    e.preventDefault();
    fillAt(x, y);
    return;
  }
  if (e.pointerType === 'touch' && !fingerDraws) {
    // Handballen beim Schreiben mit dem Pencil: weder schieben noch zoomen
    if ((cur && cur.type === 'pen') || performance.now() - penUpAt < 350) { e.preventDefault(); return; }
    // Große Auflage (Handballen), während gerade mit dem Pencil geschrieben wird: nicht schieben
    if (writingNow() && ((e.width || 0) > 44 || (e.height || 0) > 44)) { e.preventDefault(); return; }
    if (touches.size === 0) { const sc = $('edScroll'); touchBase = { l: sc.scrollLeft, t: sc.scrollTop }; }
    ftap = touches.size === 0 ? { id: e.pointerId, cx: e.clientX, cy: e.clientY, t: performance.now() } : null;
    touchTap = (gapMode || tool === 'fill') && onPage && touches.size === 0 ? { id: e.pointerId, at: [x, y], cx: e.clientX, cy: e.clientY, t: performance.now() } : null;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, go: !writingNow() });
    if (touches.size === 2) startPinch();
    e.preventDefault();
    return;
  }
  if (!onPage) return;
  if (cur) {
    // Handballen während der Pencil schreibt: ignorieren
    if (e.pointerType === 'touch' && cur.type === 'pen') return;
    // Ein altes Ende ging verloren (passiert auf dem iPad manchmal): alten Strich abschließen
    finishStroke();
  }
  try { $('edScroll').setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
  e.preventDefault();
  if (tool === 'eraser') { cur = { erase: true, id: e.pointerId, type: e.pointerType, removed: [] }; eraseAt(x, y); return; }
  if (tool === 'lasso') {
    if (sel && inBox(sel.box, x, y)) { cur = { lassoMove: true, id: e.pointerId, type: e.pointerType, start: [x, y], dx: 0, dy: 0 }; return; }
    clearSel();
    cur = { lasso: true, id: e.pointerId, type: e.pointerType, pts: [x, y] };
    drawSel();
    return;
  }
  const [sx, sy] = snapEdge ? snapPoint(tpl, snapEdge, x, y) : [x, y];
  cur = {
    id: e.pointerId,
    type: e.pointerType,
    tool,
    color: tool === 'marker' ? markerColor : color,
    size: SIZES[tool === 'marker' ? 'marker' : 'pen'][sizeIdx],
    pts: [r1(sx), r1(sy), pressureOf(e)],
    snap: snapEdge,
    lock: e.pointerType === 'pen' ? [$('edScroll').scrollLeft, $('edScroll').scrollTop] : null,
  };
  if (cur.tool === 'marker') startMarkLive();
  liveFrom = 3;
  clearLive();
  scheduleLive();
});
const r1 = (v) => Math.round(v * 50) / 50;   // 0,02 Einheiten: fein genug auch für winzige Schrift beim Zoomen

area.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'pen') lastPenAt = performance.now();
  if (!cur && e.pointerType === 'pen' && !e.buttons) { penHover(e, ($('edPage').getBoundingClientRect().width || PAGE_W) / PAGE_W); return; }
  if (tplDrag && (e.pointerId === tplDrag.id || e.pointerId === tplDrag.id2)) { moveTpl(e); return; }
  if (touches.has(e.pointerId)) { moveTouch(e); return; }
  if (!cur || e.pointerId !== cur.id) return;
  if (cur.textTap) {
    // Mit dem Finger wischen statt tippen: Blatt schieben
    const dx = e.clientX - cur.cx, dy = e.clientY - cur.cy;
    if (cur.scrolling || Math.hypot(dx, dy) > 10) {
      if (e.pointerType === 'touch') { cur.scrolling = true; $('edScroll').scrollLeft -= dx; $('edScroll').scrollTop -= dy; cur.cx = e.clientX; cur.cy = e.clientY; }
    }
    return;
  }
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  // Mindestabstand zwischen Punkten in Bildschirm-Pixeln (beim Heranzoomen also feiner auf dem Blatt)
  const minD = 0.45 * PAGE_W / ($('edPage').getBoundingClientRect().width || PAGE_W);
  for (const ev of (evs.length ? evs : [e])) {
    let [x, y] = toPage(ev);
    if (cur.erase) { eraseAt(x, y); continue; }
    if (cur.lasso) { cur.pts.push(x, y); continue; }
    if (cur.lassoMove) { moveSel(x - cur.start[0], y - cur.start[1]); continue; }
    if (cur.snap) { [x, y] = snapPoint(tpl, cur.snap, x, y); x = r1(x); y = r1(y); }
    const n = cur.pts.length;
    if (Math.hypot(x - cur.pts[n - 3], y - cur.pts[n - 2]) < minD) continue;
    cur.pts.push(x, y, pressureOf(ev));
  }
  if (cur.lasso) drawSel();
  else if (!cur.erase && !cur.lassoMove) scheduleLive();
});

function moveTpl(e) {
  const [x, y] = toPage(e);
  const d = tplDrag;
  if (d.id2) {
    // zwei Finger: drehen um den ersten Finger herum
    if (e.pointerId === d.id) d.p1 = [x, y]; else d.p2 = [x, y];
    const v = Math.atan2(d.p2[1] - d.p1[1], d.p2[0] - d.p1[0]);
    tpl.angle = niceAngle(d.a0 + (v - d.v0) * 180 / Math.PI);
  } else if (d.mode === 'body') {
    tpl.x = d.x0 + (x - d.start[0]);
    tpl.y = d.y0 + (y - d.start[1]);
    const L = assistLines(tpl.y);
    if (L) magnetTool(tpl, L, FANG);
    d.last = [x, y];
  } else if (d.mode === 'knob') {
    const ang = Math.atan2(y - tpl.y, x - tpl.x) * 180 / Math.PI;
    if (tpl.type === 'compass') {
      tpl.angle = ang;
      tpl.r = niceRadius(Math.hypot(x - tpl.x, y - tpl.y) - KNOB_OFF);
    } else {
      tpl.angle = niceAngle(ang - d.off);
    }
  }
  drawTool($('edTpl'), tpl);
}

function finishStroke() {
  if (!cur) return;
  const c = cur;
  cur = null;
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  if (!(c.tool === 'marker' && !c.erase && !c.lasso)) endMarkLive();
  if (c.textTap) { if (!c.scrolling) { const g = gapMode && !textAt(c.at[0], c.at[1]) ? gapAt(gaps, c.at[0], c.at[1]) : null; if (g) openGapText(g); else openText(c.at[0], c.at[1]); } return; }
  if (c.lasso) { pickSel(c.pts); updateToolbar(); return; }
  if (c.lassoMove) {
    if (c.dx || c.dy) { undo.push({ type: 'move', strokes: [...sel.strokes], dx: c.dx, dy: c.dy }); redo = []; changed(); }
    updateToolbar();
    return;
  }
  if (c.erase) {
    if (c.removed.length) { undo.push({ type: 'erase', items: c.removed }); redo = []; changed(); }
  } else {
    if (gapMode && c.tool === 'pen' && gapTap(c)) { clearLive(); updateToolbar(); return; }
    if (c.tool === 'marker' && c.pts.length < 3) { endMarkLive(); clearLive(); updateToolbar(); return; }
    const st = { tool: c.tool, color: c.color, size: c.size, pts: assistStroke(c) };
    strokes.push(st);
    if (gapMode && c.tool === 'pen') gapStroke(st);
    if (st.tool === 'marker') endMarkLive(); else drawStroke($('edInk').getContext('2d'), st, scale());
    undo.push({ type: 'add', stroke: st }); redo = [];
    changed();
    if (c.lupe) lpAfter(st);
  }
  clearLive();
  updateToolbar();
  growPage();
}

// ---------- Karo-Hilfe: gerade Striche an Linien und Kästchen ausrichten ----------
// Fast gerade Striche werden gerade gezogen; waagerecht/senkrecht rasten sie auf die Linie ein,
// und beim Stift landen die Enden genau auf Karo-Kreuzungen. Handschrift (kurze/krumme Striche) bleibt unverändert.
function assistStroke(c) {
  const p = c.pts, L = assistLines(p[1] || 0);
  if (!L || p.length < 6) return p;
  if (c.snap && c.snap.kind !== 'line') return p;
  const n = p.length / 3;
  const A = [p[0], p[1]], B = [p[p.length - 3], p[p.length - 2]];
  let len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  if (len < (c.snap ? 2 * MM : 8 * MM)) return p;
  let d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  let mx = 0, my = 0, pr = 0;
  for (let i = 0; i < p.length; i += 3) { mx += p[i]; my += p[i + 1]; pr += p[i + 2]; }
  mx /= n; my /= n; pr /= n;
  if (!c.snap) {
    // gerade genug? (Abweichung von der Linie A-B und kein Hin und Her)
    let dev = 0, path = 0;
    for (let i = 0; i < p.length; i += 3) {
      dev = Math.max(dev, Math.abs((p[i] - A[0]) * d[1] - (p[i + 1] - A[1]) * d[0]));
      if (i) path += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]);
    }
    if (dev > Math.max(1 * MM, 0.04 * len) || path > 1.15 * len) return p;
    const ang = Math.abs(Math.atan2(d[1], d[0]) * 180 / Math.PI);
    const near = (v, ln) => { if (!ln) return v; const r = ln[1] + Math.round((v - ln[1]) / ln[0]) * ln[0]; return Math.abs(r - v) < FANG ? r : v; };
    if (ang < 6 || ang > 174) { d = [Math.sign(d[0]) || 1, 0]; my = near(my, L.gy); }
    else if (Math.abs(ang - 90) < 6) { d = [0, Math.sign(d[1]) || 1]; mx = near(mx, L.gx); }
  }
  // Anfang und Ende entlang der Richtung
  let t0 = Infinity, t1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    const t = (p[i] - mx) * d[0] + (p[i + 1] - my) * d[1];
    t0 = Math.min(t0, t); t1 = Math.max(t1, t);
  }
  let P0 = [mx + t0 * d[0], my + t0 * d[1]], P1 = [mx + t1 * d[0], my + t1 * d[1]];
  if (L.gx && L.gy && c.tool === 'pen') { P0 = snapEnd(P0, d, L); P1 = snapEnd(P1, d, L); }
  // Richtung wie gezeichnet beibehalten
  const fwd = (B[0] - A[0]) * d[0] + (B[1] - A[1]) * d[1] >= 0;
  const [S, E] = fwd ? [P0, P1] : [P1, P0];
  len = Math.hypot(E[0] - S[0], E[1] - S[1]);
  const steps = Math.max(1, Math.ceil(len / 6));
  const out = [];
  const pres = Math.round(pr * 100) / 100;
  for (let i = 0; i <= steps; i++) out.push(r1(S[0] + (E[0] - S[0]) * i / steps), r1(S[1] + (E[1] - S[1]) * i / steps), pres);
  return out;
}
// Linien-Ende bis zur nächsten Karo-Linie verlängern/kürzen (wenn nah genug)
function snapEnd(P, d, L) {
  let best = 0, bd = FANG;
  const tryAxis = (k, ln) => {
    if (!ln || Math.abs(d[k]) < 0.05) return;
    const r = ln[1] + Math.round((P[k] - ln[1]) / ln[0]) * ln[0];
    const t = (r - P[k]) / d[k];
    if (Math.abs(t) < bd) { bd = Math.abs(t); best = t; }
  };
  tryAxis(0, L.gx); tryAxis(1, L.gy);
  return [P[0] + best * d[0], P[1] + best * d[1]];
}

// ---------- Textfelder ----------
function setTextSize(st, size) {
  st.size = size;
  const L = assistLines();
  // Auf Karo/Linien: Zeilenabstand = ganze Kästchen bzw. Zeilen, damit Text auf den Linien sitzt
  if (L) { const step = L.gy[0]; st.lh = Math.max(1, Math.round(lineHeight(size) / step)) * step; } else delete st.lh;
}
function textAt(x, y) {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const st = strokes[i];
    if (st.tool !== 'text') continue;
    const [x0, y0, , x1, y1] = st.pts;
    if (x >= x0 - 8 && x <= x1 + 8 && y >= y0 - 6 && y <= y1 + 6) return st;
  }
  return null;
}
function openText(x, y, preset = null) {
  let st = preset ? null : textAt(x, y), isNew = false;
  if (preset) { st = preset; isNew = true; } else if (!st) {
    isNew = true;
    st = { tool: 'text', color, size: SIZES.text[sizeIdx], text: '', pts: [] };
    setTextSize(st, st.size);
    const L = assistLines(y), lh = lhOf(st);
    let tx = x - 2, ty = y - lh / 2;
    if (L) {
      // in die Zeile/das Kästchen setzen, auf der getippt wurde
      const [step, start] = L.gy;
      ty = start + Math.floor((y - start) / step) * step;
      if (ty < sheetTop(y) && isSheets(page)) ty = sheetTop(y);
      if (ty < 0) ty = 0;
      if (L.gx) tx = L.gx[1] + Math.round((x - L.gx[1]) / L.gx[0]) * L.gx[0];
    }
    tx = Math.max(4, Math.min(PAGE_W - 120, tx));
    st.pts = [r1(tx), r1(ty), 0, r1(tx), r1(ty + lh), 0];
  }
  const ta = document.createElement('textarea');
  ta.className = 'edtext';
  ta.value = st.text;
  ta.setAttribute('autocapitalize', 'sentences');
  ta.setAttribute('aria-label', 'Text');
  ta.spellcheck = false;
  ta.dataset.aclang = 'auto'; // Autokorrektur nach Fach (Deutsch/Englisch), siehe autocorrect.js
  ta.addEventListener('input', growText);
  ta.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); commitText(); } });
  textEd = { st, isNew, ta, before: { text: st.text, color: st.color, size: st.size, lh: st.lh } };
  $('edPage').append(ta);
  styleText();
  if (!isNew) redrawInk();
  ta.focus({ preventScroll: true });
  // Schreib-Marke dahin, wo getippt wurde (nicht ans Ende: bei langem Text sprang das Blatt sonst ganz nach unten)
  if (!isNew) { const o = preset ? ta.value.length : caretAt(ta, x, y); ta.setSelectionRange(o, o); }
  updateToolbar();
}
// Welche Stelle im Text liegt unter dem Seiten-Punkt (x, y)? Unsichtbare Kopie des Textfelds abfragen.
function caretAt(ta, x, y) {
  const n = ta.value.length;
  try {
    const cs = getComputedStyle(ta), m = document.createElement('div');
    for (const k of ['left', 'top', 'width', 'fontSize', 'fontFamily', 'fontWeight', 'lineHeight', 'letterSpacing', 'padding']) m.style[k] = cs[k];
    Object.assign(m.style, { position: 'absolute', zIndex: 9, opacity: 0, whiteSpace: 'pre-wrap', overflowWrap: 'break-word', pointerEvents: 'auto', userSelect: 'text', webkitUserSelect: 'text' });
    m.textContent = ta.value + ' ';
    $('edPage').append(m);
    const r = $('edPage').getBoundingClientRect(), k = r.width / PAGE_W;
    const mr = m.getBoundingClientRect();
    const cx = Math.max(mr.left + 1, Math.min(mr.right - 2, r.left + x * k)), cy = Math.max(mr.top + 1, Math.min(mr.bottom - 2, r.top + y * k));
    let o = null;
    if (document.caretPositionFromPoint) { const c = document.caretPositionFromPoint(cx, cy); if (c && m.contains(c.offsetNode)) o = c.offset; }
    if (o == null && document.caretRangeFromPoint) { const c = document.caretRangeFromPoint(cx, cy); if (c && m.contains(c.startContainer)) o = c.startOffset; }
    m.remove();
    return o == null ? n : Math.max(0, Math.min(n, o));
  } catch (e) { return n; }
}
function styleText() {
  if (!textEd) return;
  const { st, ta } = textEd;
  const k = $('edPage').clientWidth / PAGE_W, h = pageHeight(page);
  const x = st.pts[0], y = st.pts[1];
  Object.assign(ta.style, {
    left: (x / PAGE_W * 100) + '%',
    top: (y / h * 100) + '%',
    width: (textWidthMax(x) * k) + 'px',
    fontSize: (st.size * k) + 'px',
    lineHeight: (lhOf(st) * k) + 'px',
    fontFamily: FONT,
    color: st.color,
  });
  growText();
}
function growText() {
  if (!textEd) return;
  const ta = textEd.ta, sc = $('edScroll'), l = sc.scrollLeft, t = sc.scrollTop;
  ta.style.height = '0px';
  ta.style.height = Math.max(ta.scrollHeight, parseFloat(ta.style.lineHeight) || 20) + 'px';
  // Beim Messen kurz 0 hoch: das darf das Blatt nicht verschieben (iPad sprang sonst nach oben/unten)
  if (sc.scrollTop !== t || sc.scrollLeft !== l) { sc.scrollLeft = l; sc.scrollTop = t; }
}
function commitText() {
  if (!textEd) return;
  const { st, isNew, ta, before } = textEd;
  textEd = null;
  const text = mathify(ta.value.replace(/\s+$/, ''));
  ta.remove();
  if (isNew) {
    if (text) { st.text = text; fitText(st); strokes.push(st); undo.push({ type: 'add', stroke: st }); redo = []; changed(); }
  } else if (!text) {
    const index = strokes.indexOf(st);
    if (index >= 0) { strokes.splice(index, 1); undo.push({ type: 'erase', items: [{ stroke: st, index }] }); redo = []; changed(); }
  } else {
    st.text = text; fitText(st);
    const after = { text: st.text, color: st.color, size: st.size, lh: st.lh };
    if (JSON.stringify(after) !== JSON.stringify(before)) { undo.push({ type: 'text', stroke: st, before, after }); redo = []; changed(); }
  }
  redrawInk();
  updateToolbar();
  growPage();
}
function applyText(st, v) {
  Object.assign(st, v);
  if (v.lh == null) delete st.lh;
  fitText(st);
}

function endPointer(e) {
  if (tplDrag && (e.pointerId === tplDrag.id || e.pointerId === tplDrag.id2)) {
    if (e.pointerId === tplDrag.id2) { tplDrag.id2 = null; tplDrag.x0 = tpl.x; tplDrag.y0 = tpl.y; tplDrag.start = tplDrag.p1 || tplDrag.last; }
    else tplDrag = null;
    return;
  }
  if (touches.has(e.pointerId)) {
    touches.delete(e.pointerId);
    if (touchTap && touchTap.id === e.pointerId && e.type === 'pointerup' && Math.hypot(e.clientX - touchTap.cx, e.clientY - touchTap.cy) < 10 && performance.now() - touchTap.t < 450) {
      const [tx, ty] = touchTap.at; touchTap = null;
      if (tool === 'fill') { fillAt(tx, ty); return; }
      const g = textAt(tx, ty) ? null : gapAt(gaps, tx, ty);
      if (g) openGapText(g); else if (textAt(tx, ty)) openText(tx, ty);
      return;
    }
    touchTap = null;
    if (pinch && touches.size < 2) { endPinch(); return; }
    fingerTapUp(e);
    return;
  }
  if (cur && e.pointerId === cur.id) { if (cur.type === 'pen') penUpAt = performance.now(); finishStroke(); }
}
area.addEventListener('pointerup', endPointer);
area.addEventListener('pointercancel', endPointer);
area.addEventListener('lostpointercapture', endPointer);
// Sicherheitsnetz: Ende auch dann erkennen, wenn es außerhalb passiert
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);
window.addEventListener('blur', () => { finishStroke(); touches.clear(); if (pinch) endPinch(); tplDrag = null; });

// ---------- Mathe-Werkzeuge ----------
// Mitte des sichtbaren Bereichs in Seiten-Einheiten
function viewCenter() {
  const sc = $('edScroll').getBoundingClientRect(), pr = $('edPage').getBoundingClientRect();
  return [((sc.left + sc.width / 2) - pr.left) / pr.width * PAGE_W, ((sc.top + sc.height / 2) - pr.top) / pr.width * PAGE_W];
}

// ---------- Koordinatensystem und Funktionsgraph ----------
const num = (v) => parseFloat(String(v).replace(',', '.').replace('−', '-'));
let lastAx = { xmin: -5, xmax: 5, ymin: -5, ymax: 5, cm: 1 };
function makeAxes(ax) {
  const unit = ax.cm * 10 * MM;
  const w = (ax.xmax - ax.xmin) * unit, hh = (ax.ymax - ax.ymin) * unit, H = pageHeight(page);
  if (w > PAGE_W - 12 * MM || hh > H - 16 * MM) return null;
  const [cx, cy] = viewCenter();
  let ox = cx - w / 2 - ax.xmin * unit, oy = cy - hh / 2 + ax.ymax * unit;
  // ganz aufs Blatt
  const x0 = Math.max(4 * MM, Math.min(PAGE_W - w - 8 * MM, ox + ax.xmin * unit));
  const y0 = Math.max(8 * MM, Math.min(H - hh - 6 * MM, oy - ax.ymax * unit));
  ox = x0 - ax.xmin * unit; oy = y0 + ax.ymax * unit;
  // Ursprung auf eine Karo-Kreuzung legen
  const L = assistLines(oy);
  if (L && L.gx) ox = L.gx[1] + Math.round((ox - L.gx[1]) / L.gx[0]) * L.gx[0];
  if (L && L.gy) oy = L.gy[1] + Math.round((oy - L.gy[1]) / L.gy[0]) * L.gy[0];
  const axd = { xmin: ax.xmin, xmax: ax.xmax, ymin: ax.ymin, ymax: ax.ymax, unit };
  return { tool: 'axes', color: '#1d1d1f', size: 2, ax: axd, pts: axesBox(r1(ox + ax.xmin * unit), r1(oy - ax.ymax * unit), axd) };
}
function addGroup(list) {
  strokes.push(...list);
  undo.push({ type: 'addMany', strokes: list }); redo = [];
  redrawInk(); changed(); updateToolbar();
}
async function axesFlow() {
  commitText();
  const res = await sheet('Koordinatensystem', (body, close) => {
    const f = (id, label, v) => [el('label.fieldlabel', { for: id, text: label }), el('input.field', { id, type: 'text', inputmode: 'text', value: String(v), autocomplete: 'off' })];
    let cm = lastAx.cm;
    const seg = el('div.seg');
    for (const [v, l] of [[0.5, '1 = ½ cm'], [1, '1 = 1 cm'], [2, '1 = 2 cm']]) {
      const b = el('button' + (v === cm ? '.on' : ''), { text: l, on: { click: () => { cm = v; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); } } });
      seg.append(b);
    }
    const err = el('p.dlgtext');
    body.append(el('div.fieldgrid', null,
      el('div', null, ...f('axXmin', 'x von', lastAx.xmin)), el('div', null, ...f('axXmax', 'x bis', lastAx.xmax)),
      el('div', null, ...f('axYmin', 'y von', lastAx.ymin)), el('div', null, ...f('axYmax', 'y bis', lastAx.ymax))),
    el('p.fieldlabel', { text: 'Einheit' }), seg, err,
    el('div.dlgactions', null,
      el('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }),
      el('button.btn.primary', { text: 'Einfügen', on: { click: () => {
        const ax = { xmin: num($('axXmin').value), xmax: num($('axXmax').value), ymin: num($('axYmin').value), ymax: num($('axYmax').value), cm };
        if ([ax.xmin, ax.xmax, ax.ymin, ax.ymax].some((v) => !Number.isFinite(v)) || ax.xmin >= ax.xmax || ax.ymin >= ax.ymax) { err.textContent = 'Bitte Zahlen eintragen, „von“ kleiner als „bis“.'; return; }
        const st = makeAxes(ax);
        if (!st) { err.textContent = 'So groß passt es nicht aufs Blatt. Nimm eine kleinere Einheit oder weniger Bereich.'; return; }
        lastAx = ax;
        close(st);
      } } })));
  });
  if (res) { addGroup([res]); toast('Koordinatensystem eingefügt. Mit dem Lasso kannst du es verschieben.'); }
}

const FN_NAMES = ['f', 'g', 'h', 'k', 'p', 'q'];
async function graphFlow() {
  commitText();
  const axes = [...strokes].reverse().find((st) => st.tool === 'axes');
  const res = await sheet('Funktionsgraph', (body, close) => {
    const inp = el('input.field', { id: 'fnInput', type: 'text', placeholder: 'z. B. x² − 2x + 1', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    expoInput(inp);
    const msg = el('p.dlgtext', { text: axes ? 'Wird in das zuletzt eingefügte Koordinatensystem gezeichnet.' : 'Es gibt noch kein Koordinatensystem. Ich füge eins von −5 bis 5 ein.' });
    const ok = () => {
      try { const f = compile(inp.value); f(1); close({ f, src: inp.value.trim() }); } catch (e) { msg.textContent = e.message; msg.classList.add('err'); }
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    inp.addEventListener('input', () => {
      msg.classList.remove('err');
      if (!inp.value.trim()) return;
      try { compile(inp.value); msg.textContent = 'f(x) = ' + mathify(inp.value.trim().replace(/^(f\s*\(\s*x\s*\)|y)\s*=/i, '').trim()); } catch (e) { msg.textContent = e.message; }
    });
    const ex = el('div.chips.left', null, ...['x²', '0,5x² − 2', '2x + 1', '(x − 1)² − 3', 'sqrt(x)', 'sin(x)', '1/x'].map((t) =>
      el('button.pchip.small', { text: t, on: { click: () => { inp.value = t; inp.dispatchEvent(new Event('input')); inp.focus(); } } })));
    body.append(el('label.fieldlabel', { for: 'fnInput', text: 'f(x) =' }), inp, msg, ex,
      el('div.dlgactions', null,
        el('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }),
        el('button.btn.primary', { text: 'Zeichnen', on: { click: ok } })));
  });
  if (!res) return;
  const group = [];
  let ax = axes;
  if (!ax) { ax = makeAxes({ xmin: -5, xmax: 5, ymin: -5, ymax: 5, cm: 1 }); if (!ax) { toast('Kein Platz für ein Koordinatensystem'); return; } group.push(ax); }
  if (!plotInto(ax, res.f, res.src, color, group)) { toast('Der Graph liegt ganz außerhalb des Koordinatensystems'); if (group.length) addGroup(group); return; }
  addGroup(group);
}
// Aus dem Funktionsplotter: Koordinatensystem passend zum Ausschnitt plus alle Graphen in ihren Farben
async function plotterFlow() {
  commitText();
  const { plotterSheet } = await import('./plotter.js');
  const res = await plotterSheet();
  if (!res) return;
  const b = res.bounds;
  const ax = { xmin: Math.floor(b.x0), xmax: Math.ceil(b.x1), ymin: Math.floor(b.y0), ymax: Math.ceil(b.y1) };
  if (ax.xmin >= 0) ax.xmin = -1; if (ax.xmax <= 0) ax.xmax = 1; if (ax.ymin >= 0) ax.ymin = -1; if (ax.ymax <= 0) ax.ymax = 1;
  if (ax.xmax - ax.xmin > 40 || ax.ymax - ax.ymin > 56) { toast('Der Ausschnitt ist zu groß fürs Blatt. Zoom im Plotter etwas hinein (höchstens etwa 40 Einheiten breit).', 6000); return; }
  let st = null;
  for (const cm of [1, 0.5, 0.25]) { st = makeAxes({ ...ax, cm }); if (st) break; }
  if (!st) { toast('Kein Platz für das Koordinatensystem auf dieser Seite'); return; }
  const group = [st];
  for (const fn of res.fns) plotInto(st, fn.f, fn.src, fn.color, group);
  addGroup(group);
  toast('Graphen eingezeichnet. Mit dem Lasso kannst du sie verschieben.');
}
function plotInto(ax, fnc, src, color, group) {
  const res = { f: fnc, src };
  const { xmin, xmax, ymin, ymax, unit } = ax.ax;
  const { ox, oy } = axesFrame(ax);
  const N = 800, segs = [];
  let seg = [], prevY = null;
  for (let i = 0; i <= N; i++) {
    const x = xmin + (xmax - xmin) * i / N;
    let y; try { y = res.f(x); } catch (e) { y = NaN; }
    const ok = Number.isFinite(y) && y >= ymin && y <= ymax;
    const jump = prevY != null && Number.isFinite(y) && Math.abs(y - prevY) > (ymax - ymin) * 0.5;
    if (!ok || jump) { if (seg.length > 3) segs.push(seg); seg = []; }
    if (ok) seg.push(r1(ox + x * unit), r1(oy - y * unit), 0.5);
    prevY = Number.isFinite(y) ? y : null;
  }
  if (seg.length > 3) segs.push(seg);
  if (!segs.length) return false;
  for (const pts of segs) {
    // Punkte ausdünnen (fast gerade Stücke brauchen weniger Punkte)
    const out = [pts[0], pts[1], pts[2]];
    for (let i = 3; i < pts.length; i += 3) {
      const n = out.length;
      if (i === pts.length - 3 || Math.hypot(pts[i] - out[n - 3], pts[i + 1] - out[n - 2]) > 2.5) out.push(pts[i], pts[i + 1], pts[i + 2]);
    }
    group.push({ tool: 'pen', color, size: SIZES.pen[2], pts: out });
  }
  // Beschriftung am Ende des Graphen
  const used = strokes.concat(group).filter((st) => st.fnOf === ax.pts.join(',')).length;
  const name = FN_NAMES[used % FN_NAMES.length];
  const last = segs[segs.length - 1];
  const ex = last[last.length - 3], ey = last[last.length - 2];
  const label = { tool: 'text', color, size: 18, text: `${name}(x) = ${mathify(res.src.replace(/^(f\s*\(\s*x\s*\)|y)\s*=/i, '').trim())}`, pts: [], fnOf: ax.pts.join(',') };
  const lx = Math.max(ax.pts[0], Math.min(ax.pts[3] - 150, ex - 160)), ly = Math.max(ax.pts[1], Math.min(ax.pts[4] - 24, ey - 30));
  label.pts = [r1(lx), r1(ly), 0, r1(lx), r1(ly + 24), 0];
  fitText(label);
  group.push(label);
  return true;
}

function showTool(type) {
  if (!type) { tpl = null; drawTool($('edTpl'), null); updateToolbar(); return; }
  // in die Mitte des sichtbaren Bereichs legen
  const sc = $('edScroll').getBoundingClientRect(), pr = $('edPage').getBoundingClientRect();
  const cx = ((sc.left + sc.width / 2) - pr.left) / pr.width * PAGE_W;
  const cy = ((sc.top + sc.height / 2) - pr.top) / pr.width * PAGE_W;
  const h = pageHeight(page);
  tpl = makeTool(type, Math.max(80, Math.min(PAGE_W - 80, cx)), Math.max(80, Math.min(h - 80, cy)));
  if (type === 'compass') tpl.angle = 0;
  drawTool($('edTpl'), tpl);
  if (tool === 'eraser' || tool === 'lasso') setTool('pen');
  updateToolbar();
}
// Umschalter: antippen = Werkzeug zeigen, nochmal antippen = ausblenden
function toggleTool(k) { showTool(tpl && tpl.type === k ? null : k); }
$('edQRuler').addEventListener('click', () => toggleTool('ruler'));
$('edQTri').addEventListener('click', () => toggleTool('triangle'));
$('edCalc').addEventListener('click', () => { finishStroke(); commitText(); import('./fcalc.js').then((m) => m.toggleFloatCalc()); });
$('edKit').addEventListener('click', () => { finishStroke(); commitText(); import('./ftool.js').then((m) => m.toggleFloatTools()); });
$('edMath').addEventListener('click', (e) => {
  menu(e.currentTarget, [
    { label: 'Koordinatensystem …', icon: 'axes', onClick: axesFlow },
    { label: 'Funktionsgraph …', icon: 'graph', onClick: graphFlow },
    { label: 'Funktionsplotter …', icon: 'graph', onClick: plotterFlow },
    { label: 'Taschenrechner aufs Blatt legen', icon: 'calc', onClick: () => import('./fcalc.js').then((m) => m.toggleFloatCalc(true)) },
    { label: 'Physik-Formelrechner aufs Blatt legen', icon: 'phys', onClick: () => import('./ftool.js').then((m) => m.toggleFloatTools(true, 'phys')) },
    { label: 'Formelsammlung aufs Blatt legen', icon: 'sigma', onClick: () => import('./ftool.js').then((m) => m.toggleFloatTools(true, 'formulas')) },
    { label: 'Einheiten, Chemie, Wörterbuch …', icon: 'ruler2', onClick: () => import('./ftool.js').then((m) => m.toggleFloatTools(true)) },
    ...(page && page.kind !== 'blank' ? [{ label: (gapMode ? '✓ ' : '') + 'Lücken ausfüllen', icon: 'text', onClick: () => (gapMode ? exitGapMode() : enterGapMode()) }] : []),
    ...(page && page.kind !== 'blank' ? [{ label: 'Vokabeln herausholen …', icon: 'cards', onClick: async () => { finishStroke(); commitText(); await flushSave(); const m = await import('./vocabscan.js'); m.vocabFlow(page); } }] : []),
    ...(page && page.kind !== 'blank' ? [{ label: 'Lernkarten aus Markiertem', icon: 'cards', onClick: async () => { finishStroke(); commitText(); await flushSave(); const m = await import('./markcards.js'); m.cardsFromMarks({ page, strokes, pageW: PAGE_W }); } }] : []),
    ...(page ? [{ label: 'Neue Aufgaben wie dieses Blatt (KI) …', icon: 'page', onClick: async () => { finishStroke(); commitText(); await flushSave(); const tb = strokes.filter((x) => x.tool === 'text').map((x) => x.text).join('\n'); const m = await import('./morework.js'); m.moreTasksFlow([{ ...page, textBoxes: tb, strokes: strokes.length }], { title: (await db.getBook(page.bookId).catch(() => null))?.title || '' }); } }] : []),
    ...(page ? [{ label: 'Seite abschreiben (Handschrift lesen, KI) …', icon: 'eye', onClick: async () => { finishStroke(); commitText(); await flushSave(); const m = await import('./morework.js'); m.transcribeFlow({ ...page, strokes: strokes.length }); } }] : []),
    ...(page ? [{ label: 'Lernkarten automatisch (KI) …', icon: 'bolt', onClick: async () => { finishStroke(); commitText(); await flushSave(); const tb = strokes.filter((x) => x.tool === 'text').map((x) => x.text).join('\n'); const m = await import('./autocards.js'); m.autoCardsFlow([{ ...page, textBoxes: tb }]); } }] : []),
    'sep',
    ...Object.entries(TOOL_NAMES).map(([k, label]) => ({ label: (tpl && tpl.type === k ? '✓ ' : '') + label, icon: 'tool-' + k, onClick: () => toggleTool(k) })),
    'sep',
    { label: 'Werkzeug weglegen', icon: 'close', onClick: () => showTool(null) },
    ...(page && page.kind === 'blank' && paperLines(page.paper) ? ['sep', {
      label: (gridAssist ? '✓ ' : '') + (paperLines(page.paper).gx ? 'Karo-Hilfe' : 'Linien-Hilfe'), icon: 'grid',
      onClick: () => {
        gridAssist = !gridAssist;
        try { localStorage.setItem('gridAssist', gridAssist ? '1' : '0'); } catch (err) { /* egal */ }
        updateToolbar();
      },
    }] : []),
  ]);
});

// ---------- Lücken ausfüllen ----------
// Findet Schreiblinien auf Scans. Tippen öffnet ein Textfeld genau auf der Linie,
// Handschrift mit dem Stift wird nach einer kurzen Pause auf die Linie gesetzt.
function enterGapMode() {
  if (!page || !bg) { toast('Das geht auf gescannten Arbeitsblättern.', 3500); return; }
  commitText();
  gaps = detectGaps(bg, PAGE_W);
  if (!gaps.length) { toast('Auf dieser Seite wurden keine leeren Schreiblinien gefunden.', 4000); return; }
  gapMode = true; gapGroups = new Map();
  drawGaps();
  const bar = el('div.gapbar', { id: 'gapBar' },
    el('div.gapinfo', null,
      el('b', { text: gaps.length === 1 ? '1 Lücke gefunden' : `${gaps.length} Lücken gefunden` }),
      el('small', { text: 'Tippen: Textfeld auf der Linie. Mit dem Stift schreiben: rastet auf der Linie ein.' })),
    el('button.btn.primary.small', { text: 'Fertig', on: { click: exitGapMode } }));
  $('editor').append(bar);
}
function exitGapMode() {
  if (gapMode) snapAllGaps();
  gapMode = false; gaps = []; gapGroups = new Map(); touchTap = null;
  clearTimeout(gapTimer);
  document.getElementById('edGaps')?.remove();
  document.getElementById('gapBar')?.remove();
}
function drawGaps() {
  document.getElementById('edGaps')?.remove();
  if (!gapMode) return;
  const ph = pageHeight(page);
  const layer = el('div.gaplayer', { id: 'edGaps', 'aria-hidden': 'true' });
  gaps.forEach((g, i) => {
    const m = el('span.gapmark');
    Object.assign(m.style, {
      left: (g.x0 / PAGE_W * 100) + '%', width: ((g.x1 - g.x0) / PAGE_W * 100) + '%',
      top: ((g.y - g.avail) / ph * 100) + '%', height: ((g.avail + 1.5) / ph * 100) + '%',
      animationDelay: Math.min(i * 30, 400) + 'ms',
    });
    layer.append(m);
  });
  $('edPage').append(layer);
}
function openGapText(g) {
  commitText();
  const t = textForGap(g, lineHeight);
  const st = { tool: 'text', color, size: t.size, lh: t.lh, text: '', pts: [r1(t.x), r1(t.y), 0, r1(t.x), r1(t.y + t.lh), 0] };
  openText(t.x, t.y, st);
}
// Kurzer Tipp mit dem Stift in eine Lücke: Textfeld statt Punkt
function gapTap(c) {
  const p = c.pts;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  if (x1 - x0 > 3 || y1 - y0 > 3 || p.length > 30) return false;
  const g = gapAt(gaps, p[0], p[1]);
  if (!g) return false;
  if (textAt(p[0], p[1])) openText(p[0], p[1]); else openGapText(g);
  return true;
}
function gapStroke(st) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < st.pts.length; i += 3) { x0 = Math.min(x0, st.pts[i]); x1 = Math.max(x1, st.pts[i]); y0 = Math.min(y0, st.pts[i + 1]); y1 = Math.max(y1, st.pts[i + 1]); }
  const g = gapAt(gaps, (x0 + x1) / 2, (y0 + y1) / 2, 14);
  if (!g) return;
  if (!gapGroups.has(g)) gapGroups.set(g, []);
  gapGroups.get(g).push(st);
  clearTimeout(gapTimer);
  gapTimer = setTimeout(snapAllGaps, 700);
}
function snapAllGaps() {
  clearTimeout(gapTimer);
  let moved = false;
  for (const [g, list0] of gapGroups) {
    const list = list0.filter((s) => strokes.includes(s));
    gapGroups.set(g, list);
    const dy = baselineShift(list, g);
    if (!dy) continue;
    translate(list, 0, dy);
    undo.push({ type: 'move', strokes: [...list], dx: 0, dy }); redo = [];
    moved = true;
  }
  if (moved && page) { changed(); redrawInk(); updateToolbar(); }
}

// ---------- Farbeimer ----------
// Füllt die umrandete Fläche unter dem Finger/Stift. Grenzen sind dunkle oder kräftig farbige Linien
// (Scan, eigene Striche); helle Karo- und Linien-Papierlinien zählen nicht als Grenze.
function fillAt(x, y) {
  if (!page) return;
  finishStroke(); commitText();
  const W = PAGE_W, H = Math.round(pageHeight(page));
  const X = Math.round(x), Y = Math.round(y);
  if (X < 0 || Y < 0 || X >= W || Y >= H) return;
  const c = renderPage(page, bg, strokes.filter((s) => s.tool !== 'fill' && s.tool !== 'marker'), W);
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const wall = new Uint8Array(W * H);
  for (let i = 0, j = 0; j < wall.length; i += 4, j++) {
    const r = d[i], g = d[i + 1], b = d[i + 2], l = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    wall[j] = l < 165 || (sat > 90 && l < 225) ? 1 : 0;
  }
  // A4-Seiten: Der Spalt zwischen den Blättern ist eine Grenze (Farbe läuft nicht aufs nächste Blatt)
  if (isSheets(page)) for (let t = A4_H; t < H; t += SHEET_P) wall.fill(1, Math.floor(t) * W, Math.min(H, Math.ceil(t + SHEET_GAP)) * W);
  // kleine Lücken in Linien schließen
  const wall2 = wall.slice();
  for (let yy = 1; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) {
    const j = yy * W + xx;
    if (wall[j] && !(wall[j - 1] && wall[j + 1] && wall[j - W] && wall[j + W])) { wall2[j - 1] = wall2[j + 1] = wall2[j - W] = wall2[j + W] = 1; }
  }
  if (wall2[Y * W + X]) { toast('Tippe in eine leere Fläche, nicht auf eine Linie.', 2500); return; }
  const mark = new Uint8Array(W * H);
  const stack = [X, Y];
  let count = 0;
  const limit = W * H * 0.6;
  while (stack.length) {
    const sy = stack.pop(), sx0 = stack.pop();
    let sx = sx0;
    while (sx > 0 && !wall2[sy * W + sx - 1] && !mark[sy * W + sx - 1]) sx--;
    let upOpen = false, downOpen = false;
    for (; sx < W && !wall2[sy * W + sx] && !mark[sy * W + sx]; sx++) {
      mark[sy * W + sx] = 1; count++;
      if (sy > 0) { const o = !wall2[(sy - 1) * W + sx] && !mark[(sy - 1) * W + sx]; if (o && !upOpen) stack.push(sx, sy - 1); upOpen = o; }
      if (sy < H - 1) { const o = !wall2[(sy + 1) * W + sx] && !mark[(sy + 1) * W + sx]; if (o && !downOpen) stack.push(sx, sy + 1); downOpen = o; }
    }
    if (count > limit) break;
  }
  if (count > limit) { toast('Diese Fläche ist nicht geschlossen. Zieh die Umrandung zu und tipp nochmal.', 3500); return; }
  // Farbe 2 Pixel unter die Linien ziehen, damit kein weißer Rand bleibt
  for (let it = 0; it < 2; it++) {
    const add = [];
    for (let yy = 1; yy < H - 1; yy++) for (let xx = 1; xx < W - 1; xx++) {
      const j = yy * W + xx;
      if (!mark[j] && (mark[j - 1] || mark[j + 1] || mark[j - W] || mark[j + W])) add.push(j);
    }
    for (const j of add) mark[j] = 1;
  }
  const spans = [];
  for (let yy = 0; yy < H; yy++) {
    let s0 = -1;
    for (let xx = 0; xx <= W; xx++) {
      const on = xx < W && mark[yy * W + xx];
      if (on && s0 < 0) s0 = xx;
      else if (!on && s0 >= 0) { spans.push(yy, s0, xx - 1); s0 = -1; }
    }
  }
  const st = { tool: 'fill', color, size: 0, pts: [X, Y, 0], spans };
  strokes.push(st);
  undo.push({ type: 'add', stroke: st }); redo = [];
  changed(); redrawInk(); updateToolbar();
}

// ---------- Lasso: Striche auswählen und verschieben ----------
const inBox = (b, x, y) => x >= b[0] - 8 && x <= b[2] + 8 && y >= b[1] - 8 && y <= b[3] + 8;

function bboxOf(list) {
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const st of list) {
    const p = st.pts, m = st.tool === 'text' || st.tool === 'axes' ? 2 : st.size / 2;
    for (let i = 0; i < p.length; i += 3) {
      b = [Math.min(b[0], p[i] - m), Math.min(b[1], p[i + 1] - m), Math.max(b[2], p[i] + m), Math.max(b[3], p[i + 1] + m)];
    }
  }
  return b;
}
function pickSel(loop) {
  const poly = [];
  for (let i = 0; i < loop.length; i += 2) poly.push([loop[i], loop[i + 1]]);
  const chosen = new Set();
  if (poly.length > 2) {
    for (const st of strokes) {
      const p = st.pts;
      let inside = 0, total = 0;
      for (let i = 0; i < p.length; i += 3) { total++; if (pip(p[i], p[i + 1], poly)) inside++; }
      if (total && inside / total >= 0.5) chosen.add(st);
    }
  }
  sel = chosen.size ? { strokes: chosen, box: bboxOf(chosen) } : null;
  drawSel();
}
function pip(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function moveSel(dx, dy) {
  if (!sel || !cur) return;
  const ddx = dx - cur.dx, ddy = dy - cur.dy;
  cur.dx = dx; cur.dy = dy;
  translate(sel.strokes, ddx, ddy);
  sel.box = bboxOf(sel.strokes);
  redrawInk(); drawSel();
}
function translate(list, dx, dy) {
  for (const st of list) if (st.spans) st.off = [r1((st.off ? st.off[0] : 0) + dx), r1((st.off ? st.off[1] : 0) + dy)];
  for (const st of list) for (let i = 0; i < st.pts.length; i += 3) { st.pts[i] = r1(st.pts[i] + dx); st.pts[i + 1] = r1(st.pts[i + 1] + dy); }
}
function clearSel() { sel = null; drawSel(); updateToolbar(); }
function drawSel() {
  const svg = $('edSel');
  svg.textContent = '';
  const NS = 'http://www.w3.org/2000/svg';
  if (cur && cur.lasso && cur.pts.length > 2) {
    const pl = document.createElementNS(NS, 'polyline');
    pl.setAttribute('points', cur.pts.join(' '));
    pl.setAttribute('class', 'lassoline');
    svg.append(pl);
  }
  if (sel) {
    const [x0, y0, x1, y1] = sel.box;
    const r = document.createElementNS(NS, 'rect');
    Object.entries({ x: x0 - 6, y: y0 - 6, width: x1 - x0 + 12, height: y1 - y0 + 12, rx: 6, class: 'selbox' }).forEach(([k, v]) => r.setAttribute(k, v));
    svg.append(r);
  }
}
$('edSelDelete').addEventListener('click', () => {
  if (!sel) return;
  const items = [];
  for (let i = strokes.length - 1; i >= 0; i--) if (sel.strokes.has(strokes[i])) { items.push({ stroke: strokes[i], index: i }); strokes.splice(i, 1); }
  undo.push({ type: 'erase', items }); redo = [];
  clearSel(); redrawInk(); changed(); updateToolbar();
});

// Radierer: entfernt ganze Striche, die berührt werden (wie der Objekt-Radierer bei Apple)
function eraseAt(x, y) {
  let hit = false;
  for (let i = strokes.length - 1; i >= 0; i--) {
    const st = strokes[i], p = st.pts, r = ERASER_R + st.size / 2;
    if (st.tool === 'axes') {
      // nur an den Achsen radieren (nicht überall im Kasten, sonst verschwindet es beim Radieren eigener Striche)
      const { ox, oy } = axesFrame(st);
      const ay = Math.min(p[4], Math.max(p[1], oy)), axx = Math.min(p[3], Math.max(p[0], ox));
      if (segDist(x, y, p[0], ay, p[3], ay) < ERASER_R || segDist(x, y, axx, p[1], axx, p[4]) < ERASER_R) {
        cur.removed.push({ stroke: st, index: i }); strokes.splice(i, 1); hit = true;
      }
      continue;
    }
    if (st.tool === 'fill') {
      if (fillHit(st, x, y)) { cur.removed.push({ stroke: st, index: i }); strokes.splice(i, 1); hit = true; }
      continue;
    }
    if (st.tool === 'text') {
      if (x >= p[0] - ERASER_R && x <= p[3] + ERASER_R && y >= p[1] - ERASER_R && y <= p[4] + ERASER_R) {
        cur.removed.push({ stroke: st, index: i }); strokes.splice(i, 1); hit = true;
      }
      continue;
    }
    for (let k = 0; k < p.length; k += 3) {
      const k2 = k + 3 < p.length ? k + 3 : k;
      if (segDist(x, y, p[k], p[k + 1], p[k2], p[k2 + 1]) < r) {
        cur.removed.push({ stroke: st, index: i });
        strokes.splice(i, 1);
        hit = true;
        break;
      }
    }
  }
  if (hit) redrawInk();
}

// Abstand Punkt -> Linienstück (damit auch schnelle Striche mit großen Lücken getroffen werden)
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function doUndo() {
  finishStroke();
  commitText();
  const a = undo.pop(); if (!a) return;
  if (a.type === 'text') applyText(a.stroke, a.before);
  else if (a.type === 'addMany') { for (const st of a.strokes) { const i = strokes.indexOf(st); if (i >= 0) strokes.splice(i, 1); } }
  else if (a.type === 'add') strokes.splice(strokes.lastIndexOf(a.stroke), 1);
  else if (a.type === 'move') translate(a.strokes, -a.dx, -a.dy);
  else for (const it of [...a.items].reverse()) strokes.splice(it.index, 0, it.stroke);
  if (sel) clearSel();
  redo.push(a); redrawInk(); changed(); updateToolbar();
}
function doRedo() {
  finishStroke();
  commitText();
  const a = redo.pop(); if (!a) return;
  if (a.type === 'text') applyText(a.stroke, a.after);
  else if (a.type === 'addMany') strokes.push(...a.strokes);
  else if (a.type === 'add') strokes.push(a.stroke);
  else if (a.type === 'move') translate(a.strokes, a.dx, a.dy);
  else for (const it of a.items) { const i = strokes.indexOf(it.stroke); if (i >= 0) strokes.splice(i, 1); }
  undo.push(a); redrawInk(); changed(); updateToolbar();
}

// ---------- Finger: schieben und mit zwei Fingern zoomen ----------
// Beim Zoomen mit zwei Fingern wird das Blatt nur verschoben/skaliert angezeigt (ruckelfrei).
// Erst beim Loslassen wird scharf neu gezeichnet. Der Punkt zwischen den Fingern bleibt unter den Fingern.
const ZMIN = 0.5, ZMAX = 5;
let zAnim = false, zLocked = false, penUpAt = 0, ftap = null, lastFtap = null;
// Handballen-Schutz: lastPenAt = letzte Pencil-Bewegung (auch Schweben), touchBase = Stelle beim ersten Finger
let lastPenAt = 0, touchBase = null;
function writingNow() { return penSeen && performance.now() - lastPenAt < 2500; }
// Pencil setzt auf, während noch "Finger" liegen: das waren Handballen. Schieben/Zoomen zurücknehmen.
function palmCancel() {
  ftap = null; lastFtap = null; touchTap = null;
  if (!touches.size) return;
  if (pinch) {
    pinch = null;
    const w = $('edPage'); w.style.transform = ''; w.style.transition = '';
    zAnim = false; updateZbar();
  }
  touches.clear();
  if (touchBase) { const sc = $('edScroll'); sc.scrollLeft = touchBase.l; sc.scrollTop = touchBase.t; touchBase = null; renderBand(false); }
}
try { zLocked = localStorage.getItem('zoomLock') === '1'; } catch (e) { /* egal */ }

function moveTouch(e) {
  const t = touches.get(e.pointerId);
  // Kurz nach dem Schreiben schiebt ein Finger erst nach einem deutlichen Wisch (Handballen ruckeln nur wenig)
  if (!t.go && !pinch) {
    if (Math.hypot(e.clientX - t.sx, e.clientY - t.sy) < 18) return;
    t.go = true; t.x = e.clientX; t.y = e.clientY;
  }
  const dx = e.clientX - t.x, dy = e.clientY - t.y;
  t.x = e.clientX; t.y = e.clientY;
  if (ftap && ftap.id === e.pointerId && Math.hypot(e.clientX - ftap.cx, e.clientY - ftap.cy) > 10) ftap = null;
  if (pinch) {
    const [a, b] = [...touches.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    let r = zLocked ? 1 : d / pinch.d;
    r = Math.max(ZMIN / pinch.zoom, Math.min(ZMAX / pinch.zoom, r));
    // leicht einrasten bei "ganze Seite" und "Breite einpassen"
    for (const snap of [1, fitWidthZoom()]) if (Math.abs(pinch.zoom * r / snap - 1) < 0.04) r = snap / pinch.zoom;
    pinch.r = r;
    pinch.tx = mx - pinch.left - (pinch.mx - pinch.left) * r;
    pinch.ty = my - pinch.top - (pinch.my - pinch.top) * r;
    const w = $('edPage');
    w.style.transformOrigin = '0 0';
    w.style.transition = 'none';
    w.style.transform = `translate3d(${pinch.tx}px, ${pinch.ty}px, 0) scale(${r})`;
    updateZbar(pinch.zoom * r);
    return;
  }
  $('edScroll').scrollLeft -= dx; $('edScroll').scrollTop -= dy;
}
function startPinch() {
  const [a, b] = [...touches.values()];
  const r = $('edPage').getBoundingClientRect();
  ftap = null; lastFtap = null;
  zAnim = true;
  pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, left: r.left, top: r.top, r: 1, tx: 0, ty: 0 };
}
function endPinch() {
  const p = pinch; pinch = null;
  if (!p) return;
  const w = $('edPage');
  const target = { left: p.left + p.tx, top: p.top + p.ty, width: w.getBoundingClientRect().width };
  w.style.transform = ''; w.style.transition = '';
  zAnim = false;
  commitZoom(p.zoom * p.r, target);
}

// Zoom übernehmen: Blatt so legen, dass seine linke obere Ecke bei target liegt (Bildschirm-Punkte),
// soweit das Scrollen das zulässt. Danach weich vom alten Bild ins neue gleiten (FLIP).
function commitZoom(z, target, anim = true) {
  const sc = $('edScroll'), w = $('edPage');
  const before = target || w.getBoundingClientRect();
  setZoom(z, false);
  const r1 = w.getBoundingClientRect();
  sc.scrollLeft += r1.left - before.left;
  sc.scrollTop += r1.top - before.top;
  layout(true);
  updateZbar();
  if (!anim) return;
  const r2 = w.getBoundingClientRect(), k = before.width / r2.width;
  if (Math.abs(k - 1) < 0.002 && Math.abs(r2.left - before.left) < 1 && Math.abs(r2.top - before.top) < 1) return;
  zAnim = true;
  w.style.transformOrigin = '0 0';
  w.style.transition = 'none';
  w.style.transform = `translate3d(${before.left - r2.left}px, ${before.top - r2.top}px, 0) scale(${k})`;
  void w.offsetWidth;
  w.style.transition = 'transform .24s cubic-bezier(.2,.8,.2,1)';
  w.style.transform = '';
  const done = () => { w.removeEventListener('transitionend', done); clearTimeout(tm); if (!w.style.transform) w.style.transition = ''; zAnim = false; renderBand(false); };
  const tm = setTimeout(done, 320);
  w.addEventListener('transitionend', done);
}
// Zoomen, wobei der Bildschirmpunkt (cx, cy) fest bleibt (ohne Punkt: Mitte des Bereichs)
function zoomAround(z, cx, cy, anim = true) {
  if (!page) return;
  z = Math.max(ZMIN, Math.min(ZMAX, z));
  const sc = $('edScroll').getBoundingClientRect(), r0 = $('edPage').getBoundingClientRect();
  if (cx == null) { cx = sc.left + sc.width / 2; cy = sc.top + sc.height / 2; }
  const k = z / zoom;
  commitZoom(z, { left: cx - (cx - r0.left) * k, top: cy - (cy - r0.top) * k, width: r0.width * k }, anim);
}
// Zoomstufe, bei der das Blatt genau die Breite des Bereichs füllt
function fitWidthZoom() {
  const sc = $('edScroll');
  return Math.max(ZMIN, Math.min(ZMAX, (sc.clientWidth - 48) / fitWidth()));
}
function fitPage() {
  if (!page) return;
  setZoom(1, false);
  const sc = $('edScroll'), w = $('edPage');
  const before = w.getBoundingClientRect();
  sc.scrollLeft = 0; sc.scrollTop = Math.max(0, w.offsetTop - 24 + 0 * before.top);
  commitZoom(1, null);
}
function fitPageWidth() {
  if (!page) return;
  const sc = $('edScroll'), sr = sc.getBoundingClientRect(), r0 = $('edPage').getBoundingClientRect();
  const z = fitWidthZoom(), k = z / zoom;
  // obere Kante des sichtbaren Teils bleibt, Blatt links bündig
  const cy = sr.top + 24;
  commitZoom(z, { left: sr.left + 24, top: cy - (cy - r0.top) * k, width: r0.width * k });
}

// Zoom-Leiste unten rechts in jedem Blatt-Bereich
const zbars = [0, 1].map((i) => {
  const run = (fn) => () => { if (split && i !== pane) activate(i); fn(); };
  let liveZ = null;
  const zb = zoomBar({
    min: ZMIN, max: ZMAX,
    get: () => (i === pane ? zoom : (stash[i] ? stash[i].zoom : zoom)),
    set: (z, live) => {
      if (split && i !== pane) activate(i);
      if (live) {
        // Regler wird gezogen: nur anzeigen, beim Loslassen scharf zeichnen
        const w = $('edPage'), sr = $('edScroll').getBoundingClientRect(), r0 = w.getBoundingClientRect();
        if (liveZ == null) { liveZ = { zoom, left: r0.left, top: r0.top, cx: sr.left + sr.width / 2, cy: sr.top + sr.height / 2 }; zAnim = true; }
        const r = Math.max(ZMIN, Math.min(ZMAX, z)) / liveZ.zoom;
        w.style.transformOrigin = '0 0'; w.style.transition = 'none';
        w.style.transform = `translate3d(${(liveZ.cx - liveZ.left) * (1 - r)}px, ${(liveZ.cy - liveZ.top) * (1 - r)}px, 0) scale(${r})`;
        updateZbar(liveZ.zoom * r);
        return;
      }
      if (liveZ) {
        const L = liveZ; liveZ = null;
        const w = $('edPage'); w.style.transform = ''; w.style.transition = ''; zAnim = false;
        const k = Math.max(ZMIN, Math.min(ZMAX, z)) / L.zoom;
        commitZoom(z, { left: L.cx - (L.cx - L.left) * k, top: L.cy - (L.cy - L.top) * k, width: $('edPage').getBoundingClientRect().width * k }, false);
        return;
      }
      zoomAround(z);
    },
    presets: [[0.75, '75 %'], [1, '100 %'], [1.5, '150 %'], [2, '200 %'], [3, '300 %'], [4, '400 %']],
    extras: [
      { key: 'page', icon: 'fitpage', label: 'Ganze Seite', title: 'Ganze Seite zeigen', act: run(fitPage) },
      { key: 'width', icon: 'fitwidth', label: 'Breite einpassen', title: 'Blatt so breit wie der Bildschirm', act: run(fitPageWidth) },
      { key: 'lock', icon: 'lock', label: 'Zoom sperren', title: 'Zoom sperren: zwei Finger schieben dann nur', act: () => {
        zLocked = !zLocked;
        try { localStorage.setItem('zoomLock', zLocked ? '1' : '0'); } catch (e) { /* egal */ }
        updateZbar(); toast(zLocked ? 'Zoom gesperrt. Zwei Finger schieben nur noch das Blatt.' : 'Zoom wieder frei.', 2600);
      } },
    ],
  });
  document.querySelector(`#edPanes .edpane[data-pane="${i}"]`).append(zb.el);
  return zb;
});
function updateZbar(live) {
  zbars.forEach((zb, i) => {
    const z = i === pane ? (live != null ? live : zoom) : (stash[i] ? stash[i].zoom : 1);
    zb.update(z);
    zb.extra.lock.classList.toggle('on', zLocked);
    zb.extra.lock.setAttribute('aria-pressed', zLocked ? 'true' : 'false');
  });
}

// Doppeltipp mit dem Finger: heranzoomen (200 %) bzw. zurück zur ganzen Seite
function fingerTapUp(e) {
  if (!ftap || ftap.id !== e.pointerId) return false;
  const t = ftap; ftap = null;
  if (e.type !== 'pointerup' || Math.hypot(e.clientX - t.cx, e.clientY - t.cy) > 10 || performance.now() - t.t > 300) { lastFtap = null; return false; }
  const now = performance.now();
  // Doppeltipp-Zoom nicht, wenn gerade geschrieben wird (sonst springt das Blatt durch den Handballen)
  if (writingNow()) { lastFtap = null; return false; }
  if (lastFtap && now - lastFtap.t < 380 && Math.hypot(e.clientX - lastFtap.cx, e.clientY - lastFtap.cy) < 50) {
    lastFtap = null;
    if (zoom > 1.05) fitPage(); else zoomAround(2, e.clientX, e.clientY);
    return true;
  }
  lastFtap = { t: now, cx: e.clientX, cy: e.clientY };
  return false;
}

// Trackpad / Mausrad am Computer: Strg + Rad (oder Zwei-Finger-Pinch am Trackpad) zoomt am Mauszeiger
let wheelZ = null;
for (const [i, a] of areas.entries()) {
  a.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey) || !page) return;
    e.preventDefault();
    if (split && i !== pane) activate(i);
    if (zLocked) return;
    const w = $('edPage');
    if (!wheelZ) { const r = w.getBoundingClientRect(); wheelZ = { zoom, left: r.left, top: r.top, r: 1, cx: e.clientX, cy: e.clientY }; zAnim = true; }
    wheelZ.r = Math.max(ZMIN / wheelZ.zoom, Math.min(ZMAX / wheelZ.zoom, wheelZ.r * Math.exp(-e.deltaY * 0.01)));
    const r = wheelZ.r;
    w.style.transformOrigin = '0 0'; w.style.transition = 'none';
    w.style.transform = `translate3d(${(wheelZ.cx - wheelZ.left) * (1 - r)}px, ${(wheelZ.cy - wheelZ.top) * (1 - r)}px, 0) scale(${r})`;
    updateZbar(wheelZ.zoom * r);
    clearTimeout(wheelZ.tm);
    wheelZ.tm = setTimeout(() => {
      const W = wheelZ; wheelZ = null;
      const target = { left: W.left + (W.cx - W.left) * (1 - W.r), top: W.top + (W.cy - W.top) * (1 - W.r), width: w.getBoundingClientRect().width };
      w.style.transform = ''; w.style.transition = ''; zAnim = false;
      commitZoom(W.zoom * W.r, target, false);
    }, 160);
  }, { passive: false });
  // Safari: eigene Seiten-Zoom-Geste abfangen
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) a.addEventListener(ev, (e) => e.preventDefault());
}

// Zoom und Stelle pro Blatt merken (nur auf diesem Gerät)
const VIEW_KEY = 'edViews';
function readViews() { try { return JSON.parse(localStorage.getItem(VIEW_KEY) || '{}') || {}; } catch (e) { return {}; } }
function rememberView() {
  if (!page || !page.id) return;
  const sc = $('edScroll'), w = $('edPage');
  const cssW = parseFloat(w.style.width) || w.clientWidth; if (!cssW) return;
  const k = cssW / PAGE_W;
  const sr = sc.getBoundingClientRect(), pr = w.getBoundingClientRect();
  const v = readViews();
  if (Math.abs(zoom - 1) < 0.01 && sc.scrollTop < 30) delete v[page.id];
  else v[page.id] = [Math.round(zoom * 1000) / 1000, Math.round((sr.left - pr.left) / k), Math.round((sr.top - pr.top) / k), Date.now()];
  const ids = Object.keys(v);
  if (ids.length > 300) ids.sort((x, y) => v[x][3] - v[y][3]).slice(0, ids.length - 300).forEach((id) => delete v[id]);
  try { localStorage.setItem(VIEW_KEY, JSON.stringify(v)); } catch (e) { /* egal */ }
}
function restoreView() {
  if (!page) return;
  const v = readViews()[page.id];
  if (v) {
    const [z, vx, vy] = v;
    setZoom(z, false);
    const sc = $('edScroll'), w = $('edPage'), k = (parseFloat(w.style.width) || w.clientWidth) / PAGE_W;
    const sr = sc.getBoundingClientRect(), pr = w.getBoundingClientRect();
    sc.scrollLeft += (pr.left + vx * k) - sr.left;
    sc.scrollTop += (pr.top + vy * k) - sr.top;
  }
  layout(true);
  updateZbar();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && page) { rememberView(); if (split) withPane(1 - pane, rememberView); } });

// ---------- Speichern ----------
function changed() {
  dirty = true;
  // A4-Seiten: neuer Inhalt unten (eingefügter Text, Verschieben, Rückgängig …) bekommt sofort ein Blatt darunter
  if (!cur && page && isSheets(page)) growPage();
  lpRefresh();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 900);
}

async function flushSave() {
  clearTimeout(saveTimer);
  if (!dirty || !page) return;
  dirty = false;
  const pg = page, list = strokes.map((s) => ({ ...s }));
  let thumbCanvas = renderPage(pg, bg, list, 260);
  if (pg.kind === 'blank' && thumbCanvas.height > Math.round(260 * A4_H / PAGE_W) + 1) {
    // lange Heftseite: Vorschaubild zeigt den Anfang im A4-Format
    const t = document.createElement('canvas'); t.width = 260; t.height = Math.round(260 * A4_H / PAGE_W);
    t.getContext('2d').drawImage(thumbCanvas, 0, 0); thumbCanvas = t;
  }
  const thumb = await new Promise((r) => thumbCanvas.toBlob(r, 'image/jpeg', 0.7));
  await db.saveInk(pg.id, list, thumb);
}

// Bei Wechsel in eine andere App sofort sichern
document.addEventListener('visibilitychange', () => { if (document.hidden) { finishStroke(); commitText(); flushSave(); } });

// für Tests
window.__editorState = () => ({ texts: strokes.filter((s) => s.tool === 'text').map((s) => ({ text: s.text, pts: s.pts.slice(), lh: s.lh })), editing: !!textEd, gridAssist, cur: !!cur, strokes: strokes.length, touches: touches.size, tpl: tpl && { ...tpl }, last: strokes.length ? strokes[strokes.length - 1].pts.slice() : null, sel: sel ? sel.strokes.size : 0 });

// ---------- Für Big Boy (Chat-Helfer) ----------
export function edState() { return { open: !$('editor').hidden && !!page, page, strokes }; }
export async function edFlush() { finishStroke(); commitText(); await flushSave(); return { ...page, strokes: strokes.length }; }
// Text als Textfeld sichtbar auf die Seite setzen (rückgängig machbar wie jedes Textfeld)
export function edInsertText(text) {
  if ($('editor').hidden || !page) return false;
  finishStroke(); commitText();
  const sc = $('edScroll').getBoundingClientRect(), pr = $('edPage').getBoundingClientRect();
  const k = pr.width / PAGE_W, H = pageHeight(page);
  const x = Math.max(15 * MM, Math.min(PAGE_W - 80 * MM, (sc.left + 40 - pr.left) / k));
  const y = Math.max(12 * MM, Math.min(H - 30 * MM, (sc.top + sc.height * 0.35 - pr.top) / k));
  const st = { tool: 'text', color, size: SIZES.text[sizeIdx] || 18, text, pts: [x, y, 0, x, y + 24, 0] };
  fitText(st);
  strokes.push(st); undo.push({ type: 'add', stroke: st }); redo = []; changed(); redrawInk(); updateToolbar();
  return true;
}

// Text genau an eine angetippte Stelle setzen (schwebender Rechner: „Aufs Blatt“).
// cx/cy = Bildschirmpunkt; der Text beginnt dort (links, mittig zur Zeile). false, wenn daneben getippt.
export function edInsertAt(text, cx, cy, paneIdx = pane) {
  if ($('editor').hidden || !page) return false;
  if (split && paneIdx !== pane) activate(paneIdx);
  finishStroke(); commitText();
  const pr = $('edPage').getBoundingClientRect();
  const k = pr.width / PAGE_W, H = pageHeight(page);
  let x = (cx - pr.left) / k, y = (cy - pr.top) / k;
  if (x < 0 || y < 0 || x > PAGE_W || y > H) return false;
  const size = SIZES.text[sizeIdx] || 18;
  y = Math.max(0, y - size * 0.75);
  const st = { tool: 'text', color, size, text, pts: [x, y, 0, x, y + 24, 0] };
  fitText(st);
  const w = st.pts[3] - st.pts[0];
  if (w > 0 && st.pts[0] + w > PAGE_W - 4 * MM) { const dx = Math.max(4 * MM, PAGE_W - 4 * MM - w) - st.pts[0]; st.pts[0] += dx; st.pts[3] += dx; }
  strokes.push(st); undo.push({ type: 'add', stroke: st }); redo = []; changed(); redrawInk(); updateToolbar();
  return true;
}

// ---------- Schreib-Lupe ----------
// Unten ein großes Schreibfeld: Was man dort groß schreibt, landet klein auf dem Blatt (im Rahmen).
// Schreibt man nach rechts, rückt der Rahmen automatisch weiter; am Zeilenende geht es in die nächste Zeile.
const LP_M = [2, 2.5, 3, 4, 5, 6.5, 8];      // Blattbreite / Rahmenbreite
const LP = { on: false, x: 0, y: 0, w: 250, h: 60, m: 4, auto: true, pid: null, pane: 0, lineX: 0, P: 1, dpr: 1, reach: 0, timer: 0, raf: 0, pan: null, drag: null };
try {
  const m = +localStorage.getItem('lupeM'); if (LP_M.includes(m)) LP.m = m;
  LP.auto = localStorage.getItem('lupeAuto') !== '0';
} catch (e) { /* egal */ }
const lpEl = (id) => document.getElementById(id);
const LP_BASE = 0.7;   // Schreiblinie in der Lupe (Anteil der Höhe)
const lpFrame = el('div.lupeframe', { 'aria-hidden': 'true' });
const lpGrip = el('button.lupegrip', { type: 'button', title: 'Ziehen, um die Lupe zu verschieben', 'aria-label': 'Lupe verschieben' });
lpGrip.innerHTML = '<svg class="ic"><use href="#i-loupe"/></svg><span>ziehen</span>';
lpFrame.append(lpGrip);

function lpLines(y = 0) {
  if (!page || page.kind !== 'blank') return null;
  const L = paperLines(page.paper);
  if (!L || !L.gy) return null;
  return isSheets(page) ? [L.gy[0], L.gy[1] + sheetTop(y)] : L.gy;   // [Abstand, Versatz]; A4: Linien je Blatt
}
// Abstand für „Neue Zeile“
function lpStep() {
  const g = lpLines();
  if (g && g[0] > 3) return g[0] * Math.max(1, Math.round(LP.h * 0.78 / g[0]));
  return LP.h * 0.8;
}
// Rahmen so legen, dass eine Papierlinie auf der Schreiblinie liegt
function lpSnapY(y) {
  // A4-Seiten: Liegt die Schreiblinie im unteren Rand oder im Spalt, geht es oben auf dem nächsten Blatt weiter
  if (isSheets(page)) {
    const base = y + LP.h * LP_BASE, t = sheetTop(base);
    if (base > t + A4_H - 10 * MM) {
      if (sheetIndex(base) + 1 >= sheetCountOf(pageHeight(page))) setSheets(sheetIndex(base) + 2);
      y = t + SHEET_P + 26 * MM - LP.h * LP_BASE;
    }
  }
  const g = lpLines(y + LP.h * LP_BASE);
  if (!g || g[0] <= 3) return y;
  const step = lpStep() > g[0] * 1.5 ? g[0] * 2 : g[0];
  const n = Math.round((y + LP.h * LP_BASE - g[1]) / step);
  return g[1] + n * step - LP.h * LP_BASE;
}
function lpClamp() {
  const H = pageHeight(page);
  LP.x = Math.max(0, Math.min(PAGE_W - LP.w, LP.x));
  LP.y = Math.max(-LP.h * 0.2, Math.min(H - LP.h * 0.8, LP.y));
}
function lpSize() {
  const st = lpEl('lpStage');
  const cw = st.clientWidth || 600, ch = st.clientHeight || 200;
  LP.dpr = Math.min(3, window.devicePixelRatio || 1);
  LP.w = PAGE_W / LP.m; LP.P = cw / LP.w; LP.h = ch / LP.P;
  for (const id of ['lpBg', 'lpInk', 'lpLive']) { const c = lpEl(id); c.width = Math.round(cw * LP.dpr); c.height = Math.round(ch * LP.dpr); }
  lpEl('editor').style.setProperty('--lupe-h', lpEl('edLupe').offsetHeight + 'px');
}
// Sichtbarer Teil des Blatts (ohne die Lupe unten), in Seiten-Einheiten
function lpView() {
  const sr = $('edScroll').getBoundingClientRect(), pr = $('edPage').getBoundingClientRect(), k = pr.width / PAGE_W;
  const bottom = Math.min(sr.bottom, lpEl('edLupe').getBoundingClientRect().top - 8);
  return { l: (sr.left - pr.left) / k, t: (sr.top - pr.top) / k, w: sr.width / k, h: Math.max(40, (bottom - sr.top) / k), k, sr, bottom };
}
function lpReset() {
  const v = lpView();
  LP.x = Math.max(0, v.l) + (v.l <= 0 ? 12 * MM : 8);
  LP.y = lpSnapY(Math.max(0, v.t) + Math.min(v.h * 0.15, 40 * MM));
  lpClamp();
  LP.lineX = LP.x; LP.pid = page.id; LP.pane = pane; LP.reach = 0;
}
function lpPlace() {
  const wrap = $('edPage'), H = pageHeight(page);
  if (lpFrame.parentNode !== wrap) wrap.append(lpFrame);
  Object.assign(lpFrame.style, { left: LP.x / PAGE_W * 100 + '%', width: LP.w / PAGE_W * 100 + '%', top: LP.y / H * 100 + '%', height: LP.h / H * 100 + '%' });
  lpDrawBg(); lpDrawInk(); lpWipe('lpLive');
}
function lpWipe(id) { const c = lpEl(id); c.getContext('2d').clearRect(0, 0, c.width, c.height); }
function lpDrawBg() {
  const c = lpEl('lpBg'), ctx = c.getContext('2d'), S = LP.P * LP.dpr, H = pageHeight(page);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  if (bg) {
    const f = bg.width / PAGE_W;
    ctx.drawImage(bg, LP.x * f, LP.y * f, LP.w * f, LP.h * f, 0, 0, c.width, c.height);
  } else {
    ctx.save(); ctx.translate(-LP.x * S, -LP.y * S);
    drawPageBg(ctx, page, S, LP.y, LP.y + LP.h);
    ctx.restore();
  }
  // Seitenrand sichtbar machen
  ctx.fillStyle = 'rgba(120, 130, 150, .18)';
  if (LP.y < 0) ctx.fillRect(0, 0, c.width, -LP.y * S);
  if (LP.y + LP.h > H) ctx.fillRect(0, (H - LP.y) * S, c.width, c.height);
  // Leeres Blatt oder Scan: zarte Schreiblinie als Hilfe (wird nicht gespeichert)
  if (!lpLines()) {
    ctx.strokeStyle = 'rgba(42, 85, 212, .28)'; ctx.lineWidth = Math.max(1, LP.dpr);
    ctx.setLineDash([8 * LP.dpr, 8 * LP.dpr]);
    ctx.beginPath(); ctx.moveTo(0, c.height * LP_BASE); ctx.lineTo(c.width, c.height * LP_BASE); ctx.stroke();
    ctx.setLineDash([]);
  }
}
function lpDrawInk() {
  const c = lpEl('lpInk'), ctx = c.getContext('2d'), S = LP.P * LP.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
  ctx.setTransform(1, 0, 0, 1, -LP.x * S, -LP.y * S);
  const x0 = LP.x, x1 = LP.x + LP.w, y0 = LP.y, y1 = LP.y + LP.h, vis = [];
  for (const st of strokes) {
    if (textEd && st === textEd.st) continue;
    if (st.tool !== 'fill' && st.tool !== 'text' && st.tool !== 'axes') {
      const p = st.pts || [], pad = (st.size || 10) * 2;
      let lo = Infinity, hi = -Infinity, lx = Infinity, hx = -Infinity;
      for (let i = 1; i < p.length; i += 3) { if (p[i] < lo) lo = p[i]; if (p[i] > hi) hi = p[i]; if (p[i - 1] < lx) lx = p[i - 1]; if (p[i - 1] > hx) hx = p[i - 1]; }
      if (hi < y0 - pad || lo > y1 + pad || hx < x0 - pad || lx > x1 + pad) continue;
    }
    vis.push(st);
  }
  drawStrokes(ctx, vis, S, { noMarkers: !!markLive });
  LP.marks = vis.filter((st) => st.tool === 'marker');
}
function lpRefresh() {
  if (!LP.on || LP.raf) return;
  LP.raf = requestAnimationFrame(() => { LP.raf = 0; if (LP.on && page && LP.pane === pane) lpDrawInk(); });
}
function lpLiveDraw(c, from) {
  if (!LP.on) return;
  const cv = lpEl('lpLive'), ctx = cv.getContext('2d'), S = LP.P * LP.dpr;
  if (c.tool === 'marker' || from <= 3) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); from = 3; }
  ctx.setTransform(1, 0, 0, 1, -LP.x * S, -LP.y * S);
  if (c.tool === 'marker') drawMarkerLayer(ctx, [...(LP.marks || []), c], S);
  else drawStroke(ctx, c, S, from, false);
}
function lpToPage(e) {
  const r = lpEl('lpStage').getBoundingClientRect();
  return [r1(LP.x + (e.clientX - r.left) / LP.P), r1(LP.y + (e.clientY - r.top) / LP.P)];
}
// Rahmen bewegen; dx in Seiten-Einheiten (für die kleine Gleit-Bewegung)
function lpMoveTo(nx, ny, { wrap = true, slide = true } = {}) {
  clearTimeout(LP.timer); LP.timer = 0;
  if (wrap && nx + LP.w > PAGE_W - 3 * MM && nx > LP.x) { nx = LP.lineX; ny = LP.y + lpStep(); }
  const ox = LP.x, oy = LP.y;
  LP.x = nx; LP.y = ny; lpClamp(); LP.reach = 0;
  lpPlace(); lpShowFrame(); lpEnsureVisible();
  if (slide && Math.abs(LP.y - oy) < 0.5 && Math.abs(LP.x - ox) > 0.5) {
    const st = lpEl('lpStage'), d = (LP.x - ox) * LP.P;
    st.classList.remove('lpslide'); st.style.setProperty('--lp-dx', d + 'px');
    void st.offsetWidth; st.classList.add('lpslide');
  }
}
function lpShowFrame() { lpFrame.classList.remove('pulse'); void lpFrame.offsetWidth; lpFrame.classList.add('pulse'); }
// Rahmen im sichtbaren Bereich halten (nicht hinter der Lupe)
function lpEnsureVisible() {
  const sc = $('edScroll'), fr = lpFrame.getBoundingClientRect(), sr = sc.getBoundingClientRect();
  const bottom = Math.min(sr.bottom, lpEl('edLupe').getBoundingClientRect().top - 16);
  let dx = 0, dy = 0;
  if (fr.right > sr.right - 16) dx = fr.right - sr.right + 40; else if (fr.left < sr.left + 16) dx = fr.left - sr.left - 40;
  if (fr.bottom > bottom) dy = fr.bottom - bottom + 30; else if (fr.top < sr.top + 12) dy = fr.top - sr.top - 30;
  if (dx || dy) sc.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
}
// Nach jedem Strich: weiter rechts als ~70 % geschrieben? Dann kurz danach weiterrücken.
function lpAfter(st) {
  if (!LP.auto || st.tool === 'eraser') return;
  const p = st.pts; let hx = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] > hx) hx = p[i];
  LP.reach = Math.max(LP.reach, hx);
  clearTimeout(LP.timer);
  if (LP.reach - LP.x > LP.w * 0.7) {
    const target = LP.reach - LP.w * 0.22;
    LP.timer = setTimeout(() => { if (!cur) lpMoveTo(target, LP.y); }, 420);
  }
}
function lpSync() {
  if (!LP.on || !page) return;
  lpSize();
  if (LP.pid !== page.id || LP.pane !== pane) lpReset(); else lpClamp();
  lpPlace();
}
function lpShow(on) {
  LP.on = on;
  lpEl('edLupe').hidden = !on;
  lpEl('editor').classList.toggle('lupeon', on);
  if (!on) { lpFrame.remove(); clearTimeout(LP.timer); }
  else {
    LP.pid = null; lpSync();
    requestAnimationFrame(() => { lpSync(); lpEnsureVisible(); lpShowFrame(); });
    try { if (!localStorage.getItem('tipLupe')) { localStorage.setItem('tipLupe', '1'); toast('Schreib-Lupe: Unten groß schreiben, es landet klein im blauen Rahmen. Den Rahmen am Griff ziehen oder unten mit dem Finger schieben.', 6500); } } catch (e) { /* egal */ }
  }
  updateToolbar();
}
function lpUpdateUi() {
  const b = lpEl('edLupeBtn');
  b.classList.toggle('on', LP.on); b.setAttribute('aria-pressed', String(LP.on));
  lpEl('lpAuto').classList.toggle('on', LP.auto); lpEl('lpAuto').setAttribute('aria-pressed', String(LP.auto));
  lpEl('edLupe').classList.toggle('noauto', !LP.auto);
  lpEl('lpBigger').disabled = LP.m >= LP_M[LP_M.length - 1];
  lpEl('lpSmaller').disabled = LP.m <= LP_M[0];
}
lpEl('edLupeBtn').addEventListener('click', () => { if (!page) return; finishStroke(); commitText(); lpShow(!LP.on); });
lpEl('lpClose').addEventListener('click', () => lpShow(false));
lpEl('lpNext').addEventListener('click', () => lpMoveTo(LP.x + LP.w * 0.6, LP.y));
lpEl('lpBack').addEventListener('click', () => {
  if (LP.x <= 0.5) { lpMoveTo(PAGE_W - LP.w, LP.y - lpStep(), { wrap: false, slide: false }); return; }
  lpMoveTo(LP.x - LP.w * 0.6, LP.y, { wrap: false });
});
lpEl('lpLine').addEventListener('click', () => lpMoveTo(LP.lineX, LP.y + lpStep(), { wrap: false, slide: false }));
lpEl('lpAuto').addEventListener('click', () => {
  LP.auto = !LP.auto;
  try { localStorage.setItem('lupeAuto', LP.auto ? '1' : '0'); } catch (e) { /* egal */ }
  toast(LP.auto ? 'Die Lupe rückt beim Schreiben von selbst weiter.' : 'Die Lupe bleibt stehen. Weiter geht es mit dem Pfeil.', 2600);
  lpUpdateUi();
});
function lpZoom(dir) {
  const i = Math.max(0, Math.min(LP_M.length - 1, LP_M.indexOf(LP.m) + dir));
  if (LP_M[i] === LP.m) return;
  const bx = LP.x, by = LP.y + LP.h * LP_BASE;     // Anfang der Schreiblinie bleibt
  LP.m = LP_M[i];
  try { localStorage.setItem('lupeM', String(LP.m)); } catch (e) { /* egal */ }
  lpSize();
  LP.x = bx; LP.y = lpSnapY(by - LP.h * LP_BASE); lpClamp();
  lpPlace(); lpEnsureVisible(); lpUpdateUi();
}
lpEl('lpBigger').addEventListener('click', () => lpZoom(1));
lpEl('lpSmaller').addEventListener('click', () => lpZoom(-1));

// Schreiben in der Lupe
const lpStage = lpEl('lpStage');
for (const t of ['touchstart', 'touchmove']) lpStage.addEventListener(t, (e) => e.preventDefault(), { passive: false });
lpStage.addEventListener('contextmenu', (e) => e.preventDefault());
lpStage.addEventListener('pointerdown', (e) => {
  hideHover();
  if (!page || !LP.on) return;
  e.preventDefault();
  if (e.pointerType === 'pen' && !penSeen) { penSeen = true; if (fingerDraws) { fingerDraws = false; updateToolbar(); } }
  if (e.pointerType === 'pen') { lastPenAt = performance.now(); palmCancel(); if (LP.pan) { LP.x = LP.pan.x; LP.y = LP.pan.y; LP.pan = null; lpClamp(); lpPlace(); } }
  if (e.pointerType === 'touch' && !fingerDraws) {
    // Finger schiebt den Ausschnitt (Handballen beim Schreiben wird ignoriert)
    if ((cur && cur.type === 'pen') || performance.now() - penUpAt < 350 || LP.pan) return;
    if (writingNow() && ((e.width || 0) > 44 || (e.height || 0) > 44)) return;
    LP.pan = { id: e.pointerId, cx: e.clientX, cy: e.clientY, x: LP.x, y: LP.y };
    try { lpStage.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    return;
  }
  if (cur) { if (e.pointerType === 'touch' && cur.type === 'pen') return; finishStroke(); }
  if (textEd) commitText();
  if (sel) clearSel();
  clearTimeout(LP.timer); LP.timer = 0;
  try { lpStage.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
  const [x, y] = lpToPage(e);
  if (tool === 'eraser') { cur = { erase: true, lupe: true, id: e.pointerId, type: e.pointerType, removed: [] }; eraseAt(x, y); return; }
  const t = tool === 'marker' ? 'marker' : 'pen';
  cur = { id: e.pointerId, type: e.pointerType, tool: t, lupe: true, color: t === 'marker' ? markerColor : color, size: SIZES[t][sizeIdx], pts: [x, y, pressureOf(e)], snap: null };
  if (t === 'marker') startMarkLive();
  liveFrom = 3;
  clearLive();
  scheduleLive();
});
lpStage.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'pen') lastPenAt = performance.now();
  if (!cur && e.pointerType === 'pen' && !e.buttons) { penHover(e, LP.P); return; }
  if (LP.pan && e.pointerId === LP.pan.id) {
    LP.x = LP.pan.x - (e.clientX - LP.pan.cx) / LP.P;
    LP.y = LP.pan.y - (e.clientY - LP.pan.cy) / LP.P;
    lpClamp(); lpPlace();
    return;
  }
  if (!cur || !cur.lupe || e.pointerId !== cur.id) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const ev of (evs.length ? evs : [e])) {
    const [x, y] = lpToPage(ev);
    if (cur.erase) { eraseAt(x, y); continue; }
    const n = cur.pts.length;
    if (Math.hypot(x - cur.pts[n - 3], y - cur.pts[n - 2]) < 0.45 / LP.P) continue;
    cur.pts.push(x, y, pressureOf(ev));
  }
  if (!cur.erase) scheduleLive();
});
function lpUp(e) {
  if (LP.pan && e.pointerId === LP.pan.id) {
    const moved = Math.hypot(LP.x - LP.pan.x, LP.y - LP.pan.y) > 0.5;
    LP.pan = null;
    if (moved) { LP.y = lpSnapY(LP.y); lpClamp(); LP.lineX = LP.x; LP.reach = 0; lpPlace(); lpEnsureVisible(); }
    return;
  }
  if (cur && cur.lupe && e.pointerId === cur.id) { if (cur.type === 'pen') penUpAt = performance.now(); finishStroke(); }
}
lpStage.addEventListener('pointerup', lpUp);
lpStage.addEventListener('pointercancel', lpUp);

// Rahmen auf dem Blatt am Griff verschieben
lpGrip.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  const k = $('edPage').getBoundingClientRect().width / PAGE_W;
  LP.drag = { id: e.pointerId, cx: e.clientX, cy: e.clientY, x: LP.x, y: LP.y, k };
  try { lpGrip.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
});
lpGrip.addEventListener('pointermove', (e) => {
  const d = LP.drag; if (!d || e.pointerId !== d.id) return;
  e.stopPropagation();
  LP.x = d.x + (e.clientX - d.cx) / d.k; LP.y = d.y + (e.clientY - d.cy) / d.k;
  lpClamp(); lpPlace();
});
function lpGripUp(e) {
  const d = LP.drag; if (!d || e.pointerId !== d.id) return;
  e.stopPropagation();
  LP.drag = null; LP.y = lpSnapY(LP.y); lpClamp(); LP.lineX = LP.x; LP.reach = 0; lpPlace();
}
lpGrip.addEventListener('pointerup', lpGripUp);
lpGrip.addEventListener('pointercancel', lpGripUp);
for (const t of ['touchstart', 'touchmove']) lpGrip.addEventListener(t, (e) => { e.stopPropagation(); e.preventDefault(); }, { passive: false });
window.addEventListener('resize', () => { if (LP.on && page) requestAnimationFrame(lpSync); });
window.__lupe = () => ({ on: LP.on, x: LP.x, y: LP.y, w: LP.w, h: LP.h, m: LP.m, lineX: LP.lineX, auto: LP.auto });

// ---------- Pencil schwebt über dem Blatt (iPad Pro mit Pencil Pro/2): Punkt zeigt, wo der Strich landet ----------
const hoverDot = document.createElement('div');
hoverDot.className = 'penhover';
hoverDot.hidden = true;
document.body.append(hoverDot);
let hoverT = 0;
function penHover(e, k) {
  // k = CSS-Pixel pro Seiten-Einheit
  if (!page || !['pen', 'marker', 'eraser'].includes(tool)) { hideHover(); return; }
  const t = tool;
  const d = t === 'eraser' ? ERASER_R * 2 * k : t === 'marker' ? SIZES.marker[sizeIdx] * k : Math.max(2, SIZES.pen[sizeIdx] * 0.8 * k);
  hoverDot.hidden = false;
  hoverDot.className = 'penhover ' + t;
  hoverDot.style.setProperty('--c', t === 'marker' ? markerColor : color);
  hoverDot.style.width = hoverDot.style.height = Math.max(3, d) + 'px';
  hoverDot.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
  clearTimeout(hoverT);
  hoverT = setTimeout(hideHover, 450);
}
function hideHover() { hoverDot.hidden = true; clearTimeout(hoverT); }
for (const el of [...areas, lpStage]) el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'pen') hideHover(); });
