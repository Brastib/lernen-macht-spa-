// Fehlertraining aus zurückgegebenen Klassenarbeiten:
//   1. Arbeit fotografieren (oder einen Scan aus der App nehmen)
//   2. Fehler mit Pencil/Finger einrahmen, Thema wählen, kurz notieren: Was war falsch? So ist es richtig.
//   3. Üben: Fehler wiederholen (Ausschnitt ansehen, selbst überlegen, dann aufdecken),
//      ähnliche Aufgaben aus dem passenden Kurs (neue Zahlen), Lernkarten daraus machen.
// Gespeichert im Speicher „meta“ (Teil der Sicherung): { id: 'fehler-…', kind: 'fehler', title, subjectId, examId, date, pages: [JPEG-DataURL], marks: [...] }
import * as db from './db.js';
import { h, icon, toast, sheet, confirmSheet, plural } from './ui.js';
import { loadPhoto } from './scanner.js';
import { courseFor, COURSES } from './courses.js';

const PAGE_MAX = 1600;                      // längste Seite des gespeicherten Fotos (px)
const LEARNED = 2;                          // so oft „Kann ich jetzt“ → gilt als gelernt
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = (n) => String(n).padStart(2, '0');
const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fmtDate = (s) => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${+d}.${+m}.${y}`; };
const learned = (m) => (m.ok || 0) >= LEARNED;

let root = null, subjects = [], back = null;
const imgCache = new Map();
function imgOf(src) {
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Bild fehlt')); i.src = src; });
  imgCache.set(src, p);
  return p;
}
// Ausschnitt eines Fehlers als Bild (mit etwas Rand)
async function cropURL(rec, m, max = 900) {
  const img = await imgOf(rec.pages[m.page]);
  const W = img.naturalWidth, H = img.naturalHeight, padF = 0.012;
  const x = Math.max(0, (m.x - padF) * W), y = Math.max(0, (m.y - padF) * H);
  const w = Math.min(W - x, (m.w + 2 * padF) * W), hh = Math.min(H - y, (m.h + 2 * padF) * H);
  const s = Math.min(1, max / Math.max(w, hh));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(hh * s));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, hh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}
function cropImg(rec, m, cls = 'img.ftcrop', max) {
  const im = h(cls, { alt: 'Ausschnitt' });
  cropURL(rec, m, max).then((u) => { im.src = u; }).catch(() => {});
  return im;
}
async function fileToPage(file) {
  const c = await loadPhoto(file);
  const s = Math.min(1, PAGE_MAX / Math.max(c.width, c.height));
  const o = document.createElement('canvas'); o.width = Math.round(c.width * s); o.height = Math.round(c.height * s);
  const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL('image/jpeg', 0.82);
}
async function blobToPage(blob) { return fileToPage(new File([blob], 'scan.jpg', { type: blob.type || 'image/jpeg' })); }
function rotatePage(src) {
  return imgOf(src).then((img) => {
    const c = document.createElement('canvas'); c.width = img.naturalHeight; c.height = img.naturalWidth;
    const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(img, 0, 0);
    return c.toDataURL('image/jpeg', 0.82);
  });
}
const listRecs = async () => (await db.listMeta()).filter((m) => m.kind === 'fehler').sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.created - a.created);
const saveRec = (rec) => db.putItems('meta', rec);
const subjOf = (rec) => subjects.find((s) => s.id === rec.subjectId) || null;
const courseOfRec = (rec) => { const s = subjOf(rec); return s ? courseFor(s.name) : null; };

function pickFiles(multiple = true) {
  return new Promise((resolve) => {
    const inp = h('input', { type: 'file', accept: 'image/*', hidden: true });
    if (multiple) inp.multiple = true;
    inp.addEventListener('change', () => { const f = [...inp.files]; inp.remove(); resolve(f); });
    inp.addEventListener('cancel', () => { inp.remove(); resolve([]); });
    document.body.append(inp); inp.click();
  });
}

// ---------- Rahmen ----------
function css() {
  if (document.getElementById('ftCss')) return;
  const s = h('style', { id: 'ftCss' });
  s.textContent = `
.ft{position:fixed;inset:0;z-index:396;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;overflow:hidden}
.fttop{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 12px) 18px 10px;border-bottom:1px solid var(--line);background:var(--surface);min-width:0}
.fttop .fttt{flex:1;min-width:0;display:flex;flex-direction:column}
.fttop .fttt b{font-size:19px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fttop .fttt small{color:var(--muted);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ftx{flex:none;width:44px;height:44px;border-radius:50%;border:0;background:var(--surface-2);color:inherit;display:grid;place-items:center}
.ftx .ic{width:20px;height:20px}
.ftbtns{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.ftscroll{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:18px 18px calc(env(safe-area-inset-bottom,0px) + 40px)}
.ftwrap{max-width:760px;margin:0 auto;display:flex;flex-direction:column;gap:14px}
.ftintro{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:18px 20px;line-height:1.5}
.ftintro ol{margin:8px 0 0;padding-left:22px}
.ftcard{display:flex;align-items:center;gap:14px;width:100%;text-align:left;background:var(--surface);border:1px solid var(--line);border-left:5px solid var(--c,var(--line-strong));border-radius:16px;padding:14px 16px;color:inherit;font:inherit;min-width:0}
.ftcard .ftct{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.ftcard b,.ftcard small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ftcard small{color:var(--muted);font-size:13px}
.ftbar{flex:none;width:90px;height:8px;border-radius:5px;background:var(--surface-2);overflow:hidden}
.ftbar i{display:block;height:100%;background:#2fb36b}
.ftacts{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}
.ftact{display:flex;align-items:center;gap:12px;min-height:64px;padding:12px 14px;border-radius:16px;border:1px solid var(--line);background:var(--surface);color:inherit;font:inherit;text-align:left;min-width:0}
.ftact:disabled{opacity:.45}
.ftact .ftic{flex:none;width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:var(--accent-soft,rgba(49,87,224,.12));color:var(--accent)}
.ftact .ftic .ic{width:20px;height:20px}
.ftact span:last-child{display:flex;flex-direction:column;gap:2px;min-width:0}
.ftact small{color:var(--muted);font-size:13px}
.ftact.main{background:var(--accent);color:var(--on-accent);border-color:transparent}
.ftact.main .ftic{background:rgba(255,255,255,.18);color:inherit}
.ftact.main small{color:inherit;opacity:.85}
.ftmark{display:flex;gap:14px;align-items:flex-start;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px;width:100%;text-align:left;color:inherit;font:inherit;min-width:0}
.ftmark .ftthumb{flex:none;width:150px;max-height:110px;border-radius:10px;overflow:hidden;background:#fff;display:grid;place-items:center;border:1px solid var(--line)}
.ftmark .ftthumb img{max-width:100%;max-height:110px;display:block}
.ftmark .ftmt{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;line-height:1.4}
.ftmark .ftmt small{color:var(--muted)}
.ftnum{display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:12px;background:#e0453a;color:#fff;font-size:13px;font-weight:700;padding:0 6px;margin-right:6px}
.ftnum.ok{background:#2fb36b}
.ftwrong{color:#d2453a}.ftright{color:#1f9a5a}
.ftpages{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px}
.ftpages img{height:120px;border-radius:10px;border:1px solid var(--line);background:#fff}
/* Markieren */
.ftstage{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;background:var(--surface-2);display:flex;justify-content:center;padding:16px}
.ftpage{position:relative;width:min(100%,900px);height:max-content;align-self:flex-start;box-shadow:0 2px 12px rgba(0,0,0,.18);background:#fff;user-select:none;-webkit-user-select:none}
.ftpage img{display:block;width:100%;pointer-events:none;-webkit-user-drag:none}
.ftpage.mark{touch-action:none;cursor:crosshair}
.ftbox{position:absolute;border:3px solid #e0453a;border-radius:8px;background:rgba(224,69,58,.10);box-sizing:border-box}
.ftbox.ok{border-color:#2fb36b;background:rgba(47,179,107,.10)}
.ftbox b{position:absolute;left:-3px;top:-28px;min-width:24px;height:24px;padding:0 6px;border-radius:12px;background:#e0453a;color:#fff;font-size:13px;display:grid;place-items:center}
.ftbox.ok b{background:#2fb36b}
.ftbox.draft{border-style:dashed}
.ftseg{display:flex;background:var(--surface-2);border-radius:12px;padding:3px;gap:3px}
.ftseg button{border:0;background:none;color:inherit;font:inherit;font-weight:600;font-size:14px;min-height:38px;padding:0 12px;border-radius:9px;display:flex;align-items:center;gap:6px}
.ftseg button.on{background:var(--surface);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.ftseg .ic{width:16px;height:16px}
.fthint{padding:8px 18px;font-size:14px;color:var(--muted);background:var(--surface);border-bottom:1px solid var(--line)}
/* Wiederholen */
.ftrev{flex:1;overflow:auto;padding:18px;display:flex;flex-direction:column;align-items:center;gap:14px}
.ftrev .ftbig{max-width:min(100%,760px);background:#fff;border-radius:14px;padding:8px;box-shadow:0 1px 6px rgba(0,0,0,.12)}
.ftrev .ftbig img{display:block;max-width:100%;max-height:46vh}
.ftrev .ftq{font-size:20px;font-weight:700;text-align:center;max-width:640px}
.ftsol{width:100%;max-width:640px;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:14px 18px;line-height:1.5;display:flex;flex-direction:column;gap:6px}
.ftfoot{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;padding:12px 18px calc(env(safe-area-inset-bottom,0px) + 16px);border-top:1px solid var(--line);background:var(--surface)}
.ftfoot .btn{min-width:180px;min-height:52px}
.ftdlgcrop{display:grid;place-items:center;background:#fff;border-radius:12px;padding:6px;margin-bottom:6px;border:1px solid var(--line)}
.ftdlgcrop img{max-width:100%;max-height:180px}
.ftempty{text-align:center;color:var(--muted);padding:30px 10px}
body:has(.ft) .dlgscrim{z-index:420}
body:has(.ft) .cc{z-index:397}
body:has(.ft) .toast{z-index:430}
body:has(.ft) .menu{z-index:425}
@media (max-width:700px){.ftmark .ftthumb{width:110px}.ftfoot .btn{min-width:140px}}
`;
  document.head.append(s);
}
function open() {
  css();
  if (!root) { root = h('div.ft'); document.body.append(root); }
  root.replaceChildren();
  return root;
}
function close() { root?.remove(); root = null; if (back) back(); }
function top(title, sub, onX, ...right) {
  return h('div.fttop', null,
    h('button.ftx', { 'aria-label': 'Zurück', on: { click: onX } }, icon('close')),
    h('div.fttt', null, h('b', { text: title }), sub ? h('small', { text: sub }) : null),
    right.length ? h('div.ftbtns', null, ...right) : null);
}
const act = (ic, title, sub, onClick, cls = '') => h('button.ftact' + cls, { on: { click: onClick } }, h('span.ftic', null, icon(ic)), h('span', null, h('b', { text: title }), h('small', { text: sub })));

// ---------- Einstieg ----------
export async function openFehler({ examId, onClose } = {}) {
  back = onClose || null;
  subjects = await db.listSubjects();
  if (examId) {
    const rec = (await listRecs()).find((r) => r.examId === examId);
    if (rec) return showRec(rec);
    const ex = (await db.listExams()).find((x) => x.id === examId);
    return newRec(ex || null);
  }
  return showList();
}

async function showList() {
  const recs = await listRecs();
  const r = open();
  r.append(top('Fehler aus Arbeiten', 'Aus Fehlern lernen, damit sie nicht wieder passieren', close,
    h('button.btn.primary', { on: { click: () => newRec(null) } }, icon('plus'), h('span', { text: 'Arbeit auswerten' }))));
  const w = h('div.ftwrap');
  if (!recs.length) {
    w.append(h('div.ftintro', null, h('b', { text: 'So geht’s' }), h('ol', null,
      h('li', { text: 'Zurückbekommene Arbeit fotografieren (oder einen Scan aus der App nehmen).' }),
      h('li', { text: 'Jeden Fehler mit dem Pencil oder Finger einrahmen und kurz notieren, was falsch war und wie es richtig ist.' }),
      h('li', { text: 'Üben: Fehler wiederholen, ähnliche Aufgaben aus dem Kurs rechnen, Lernkarten daraus machen.' }))));
  }
  for (const rec of recs) {
    const s = subjOf(rec), n = rec.marks.length, ok = rec.marks.filter(learned).length;
    w.append(h('button.ftcard', { style: s ? { '--c': s.color } : {}, on: { click: () => showRec(rec) } },
      h('span.ftct', null, h('b', { text: rec.title }), h('small', { text: [s && s.name, fmtDate(rec.date), n ? `${plural(n, 'Fehler', 'Fehler')} · ${ok} gelernt` : 'noch keine Fehler markiert'].filter(Boolean).join(' · ') })),
      n ? h('span.ftbar', { 'aria-label': `${ok} von ${n} gelernt` }, h('i', { style: { width: `${Math.round((ok / n) * 100)}%` } })) : null));
  }
  r.append(h('div.ftscroll', null, w));
}

// neue Auswertung: Fach + Titel, dann Fotos
async function newRec(ex) {
  if (!subjects.length) { toast('Leg zuerst ein Fach an'); return; }
  const res = await sheet('Arbeit auswerten', (body, done) => {
    const subj = h('select.field', { id: 'ftSubj' }, ...subjects.map((s) => h('option', { value: s.id, text: s.name })));
    if (ex && ex.subjectId) subj.value = ex.subjectId;
    const title = h('input.field', { id: 'ftTitle', type: 'text', value: ex ? `${ex.kind || 'Arbeit'}${ex.topic ? ': ' + ex.topic.split('\n')[0].slice(0, 50) : ''}` : 'Klassenarbeit', autocomplete: 'off' });
    const date = h('input.field', { id: 'ftDate', type: 'date', value: (ex && ex.date) || isoToday() });
    const go = (src) => done({ src, subjectId: subj.value, title: title.value.trim() || 'Klassenarbeit', date: date.value });
    body.append(
      h('label.fieldlabel', { for: 'ftSubj', text: 'Fach' }), subj,
      h('label.fieldlabel', { for: 'ftTitle', text: 'Name' }), title,
      h('label.fieldlabel', { for: 'ftDate', text: 'Datum der Arbeit' }), h('div.datewrap', null, date),
      h('p.calm', { text: 'Nimm alle Seiten auf, auf denen Fehler sind. Die Fotos bleiben nur in dieser App, nicht in deiner Fotos-Mediathek.' }),
      h('div.dlgactions', null,
        h('button.btn', { on: { click: () => go('app') } }, icon('book'), h('span', { text: 'Scan aus der App' })),
        h('button.btn.primary', { on: { click: () => go('photo') } }, icon('camera'), h('span', { text: 'Fotos wählen' }))));
  });
  if (!res) return;
  const rec = { id: 'fehler-' + uid(), kind: 'fehler', title: res.title, subjectId: res.subjectId, examId: ex ? ex.id : null, date: res.date, pages: [], marks: [], created: Date.now() };
  const ok = await addPages(rec, res.src);
  if (!ok) { toast('Keine Seite gewählt'); return; }
  await saveRec(rec);
  markView(rec, 0);
}
async function addPages(rec, src) {
  try {
    if (src === 'app') {
      const { pickPageSheet } = await import('./editor.js');
      const p = await pickPageSheet({ title: 'Seite der Arbeit wählen' });
      if (!p) return false;
      const blob = await db.getImage(p.id);
      if (!blob) { toast('Diese Seite hat kein Bild'); return false; }
      rec.pages.push(await blobToPage(blob));
      return true;
    }
    const files = await pickFiles(true);
    if (!files.length) return false;
    toast(files.length > 1 ? `${files.length} Seiten werden geladen …` : 'Seite wird geladen …', 1500);
    for (const f of files) rec.pages.push(await fileToPage(f));
    return true;
  } catch (e) { toast(e.message || 'Bild ging nicht'); return false; }
}

// ---------- Übersicht einer Arbeit ----------
async function showRec(rec) {
  const r = open();
  const s = subjOf(rec), crs = courseOfRec(rec);
  const n = rec.marks.length, ok = rec.marks.filter(learned).length;
  const topics = [...new Set(rec.marks.filter((m) => m.lesson && m.course).map((m) => m.course + '|' + m.lesson))];
  r.append(top(rec.title, [s && s.name, fmtDate(rec.date), n ? `${ok} von ${plural(n, 'Fehler', 'Fehlern')} gelernt` : ''].filter(Boolean).join(' · '), showList));
  const w = h('div.ftwrap');
  const acts = h('div.ftacts', null,
    act('pen', 'Fehler markieren', n ? `${plural(n, 'Fehler', 'Fehler')} auf ${plural(rec.pages.length, 'Seite', 'Seiten')}` : 'Fehler einrahmen', () => markView(rec, 0), n ? '' : '.main'),
    n ? act('cards', 'Fehler wiederholen', ok < n ? `${n - ok} noch nicht sicher` : 'Alles gelernt – trotzdem nochmal?', () => review(rec), '.main') : null,
    topics.length ? act('bolt', 'Ähnliche Aufgaben', `${plural(topics.length, 'Thema', 'Themen')} aus dem ${crs ? crs.name : 'Kurs'}`, () => drill(rec)) : null,
    n ? act('save', 'Als Lernkarten', 'Fehler mit „So ist es richtig“ als Karten', () => toCards(rec)) : null);
  w.append(acts);
  if (n && !topics.length && crs) w.append(h('p.calm', { text: `Tipp: Wenn du beim Fehler ein Thema aus dem ${crs.name} wählst, bekommst du dazu ähnliche Aufgaben mit neuen Zahlen.` }));
  if (!crs && n) w.append(h('p.calm', { text: 'Für dieses Fach gibt es noch keinen Kurs. Ähnliche Aufgaben gibt es für Mathe, Physik, Chemie und Englisch.' }));
  rec.marks.forEach((m, i) => {
    w.append(h('button.ftmark', { on: { click: async () => { await editMark(rec, m, i); showRec(rec); } } },
      h('span.ftthumb', null, cropImg(rec, m, 'img', 360)),
      h('span.ftmt', null,
        h('b', null, h('span.ftnum' + (learned(m) ? '.ok' : ''), { text: String(i + 1) }), m.topicT || m.task || 'Fehler'),
        m.why ? h('span.ftwrong', { text: '✗ ' + m.why }) : null,
        m.fix ? h('span.ftright', { text: '✓ ' + m.fix }) : null,
        h('small', { text: learned(m) ? 'gelernt' : m.ok ? '1× richtig gewusst' : 'noch nicht geübt' }))));
  });
  w.append(h('div.dlgactions.left', null,
    h('button.btn', { on: { click: async () => { if (await addPages(rec, 'photo')) { await saveRec(rec); markView(rec, rec.pages.length - 1); } } } }, icon('plus'), h('span', { text: 'Seite hinzufügen' })),
    h('button.btn.danger', { on: { click: async () => { if (await confirmSheet('Auswertung löschen?', `„${rec.title}“ mit allen markierten Fehlern löschen? Lernkarten, die du schon gemacht hast, bleiben.`)) { await db.deleteItems('meta', rec.id); showList(); } } } }, icon('trash'), h('span', { text: 'Löschen' }))));
  r.append(h('div.ftscroll', null, w));
}

// ---------- Fehler einrahmen ----------
function markView(rec, pi) {
  const r = open();
  let mode = 'mark';
  const seg = h('div.ftseg', null);
  const mk = h('button', { on: { click: () => setMode('mark') } }, icon('pen'), 'Einrahmen');
  const sc = h('button', { on: { click: () => setMode('scroll') } }, icon('hand'), 'Blättern');
  seg.append(mk, sc);
  const pageSel = rec.pages.length > 1 ? h('div.ftseg', null, ...rec.pages.map((_, k) => h('button' + (k === pi ? '.on' : ''), { text: `S. ${k + 1}`, on: { click: () => markView(rec, k) } }))) : null;
  const rot = h('button.btn.small', { 'aria-label': 'Seite drehen', on: { click: async () => {
    rec.pages[pi] = await rotatePage(rec.pages[pi]);
    rec.marks.filter((m) => m.page === pi).forEach((m) => { const { x, y, w, h: hh } = m; m.x = 1 - (y + hh); m.y = x; m.w = hh; m.h = w; });
    await saveRec(rec); markView(rec, pi);
  } } }, icon('rotate'));
  r.append(top(rec.title, `Seite ${pi + 1} von ${rec.pages.length}`, () => showRec(rec), pageSel, rot, seg, h('button.btn.primary', { text: 'Fertig', on: { click: () => showRec(rec) } })));
  r.append(h('div.fthint', { text: 'Ziehe einen Rahmen um jeden Fehler. Mit dem Pencil geht das immer, mit dem Finger im Modus „Einrahmen“. Antippen eines Rahmens: ändern.' }));
  const page = h('div.ftpage.mark');
  const img = h('img', { alt: `Seite ${pi + 1}`, src: rec.pages[pi], draggable: false });
  page.append(img);
  const stage = h('div.ftstage', null, page);
  r.append(stage);
  function setMode(m) { mode = m; mk.classList.toggle('on', m === 'mark'); sc.classList.toggle('on', m === 'scroll'); page.classList.toggle('mark', m === 'mark'); }
  setMode('mark');
  const boxes = () => {
    page.querySelectorAll('.ftbox').forEach((b) => b.remove());
    rec.marks.forEach((m, i) => {
      if (m.page !== pi) return;
      const b = h('div.ftbox' + (learned(m) ? '.ok' : ''), { style: { left: m.x * 100 + '%', top: m.y * 100 + '%', width: m.w * 100 + '%', height: m.h * 100 + '%' } }, h('b', { text: String(i + 1) }));
      b.dataset.i = i;
      page.append(b);
    });
  };
  boxes();
  let drag = null;
  const pos = (e) => { const b = page.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) }; };
  page.addEventListener('pointerdown', (e) => {
    if (mode !== 'mark' && e.pointerType !== 'pen') return;
    if (e.target.closest('.ftbox')) return;      // Antippen eines Rahmens: siehe pointerup
    e.preventDefault();
    const p = pos(e);
    const el = h('div.ftbox.draft');
    page.append(el);
    drag = { p, el, id: e.pointerId };
    page.setPointerCapture(e.pointerId);
  });
  page.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const q = pos(e), x = Math.min(drag.p.x, q.x), y = Math.min(drag.p.y, q.y);
    Object.assign(drag.el.style, { left: x * 100 + '%', top: y * 100 + '%', width: Math.abs(q.x - drag.p.x) * 100 + '%', height: Math.abs(q.y - drag.p.y) * 100 + '%' });
    drag.q = q;
  });
  const end = async (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { p, q, el } = drag; drag = null; el.remove();
    if (!q) return;
    const b = page.getBoundingClientRect();
    const w = Math.abs(q.x - p.x), hh = Math.abs(q.y - p.y);
    if (w * b.width < 24 || hh * b.height < 18) return;     // zu klein: war wohl ein Tippen
    const m = { id: uid(), page: pi, x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w, h: hh, ok: 0 };
    rec.marks.push(m);
    const kept = await editMark(rec, m, rec.marks.length - 1, true);
    if (!kept) rec.marks.splice(rec.marks.indexOf(m), 1);
    await saveRec(rec);
    boxes();
  };
  page.addEventListener('pointerup', end);
  page.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) { drag.el.remove(); drag = null; } });
  page.addEventListener('click', async (e) => {
    const b = e.target.closest('.ftbox'); if (!b || b.classList.contains('draft')) return;
    const i = +b.dataset.i;
    await editMark(rec, rec.marks[i], i);
    await saveRec(rec); boxes();
  });
}

// Thema + Notizen zu einem Fehler. Gibt false zurück, wenn ein neuer Fehler verworfen wurde.
async function editMark(rec, m, i, isNew = false) {
  const crs = courseOfRec(rec);
  let lessons = [];
  if (crs) { try { const { courseLessons } = await import('./course.js'); lessons = courseLessons(await crs.def()); } catch (e) { lessons = []; } }
  const res = await sheet(isNew ? `Fehler ${i + 1}` : `Fehler ${i + 1} ändern`, (body, done) => {
    const crop = h('div.ftdlgcrop', null, cropImg(rec, m, 'img', 700));
    let topic = null;
    if (lessons.length) {
      topic = h('select.field', { id: 'ftTopic' }, h('option', { value: '', text: 'Kein Kurs-Thema' }));
      const units = [...new Set(lessons.map((l) => l.unit))];
      for (const u of units) topic.append(h('optgroup', { label: u }, ...lessons.filter((l) => l.unit === u).map((l) => h('option', { value: l.id, text: l.t }))));
      topic.value = m.lesson || '';
    }
    const task = h('input.field', { id: 'ftTask', type: 'text', value: m.task || '', placeholder: 'z. B. Aufgabe 3b: Steigung berechnen', autocomplete: 'off' });
    const why = h('textarea.field.area', { id: 'ftWhy', rows: 2, placeholder: 'z. B. Vorzeichen vergessen' }); why.value = m.why || '';
    const fix = h('textarea.field.area', { id: 'ftFix', rows: 2, placeholder: 'z. B. m = (8 − 2) : (3 − 1) = 3' }); fix.value = m.fix || '';
    body.append(crop,
      topic ? h('label.fieldlabel', { for: 'ftTopic', text: `Thema im ${crs.name} (für ähnliche Aufgaben)` }) : null, topic,
      h('label.fieldlabel', { for: 'ftTask', text: 'Worum ging es? (kurz)' }), task,
      h('label.fieldlabel', { for: 'ftWhy', text: 'Was war falsch?' }), why,
      h('label.fieldlabel', { for: 'ftFix', text: 'So ist es richtig' }), fix,
      h('p.calm', { text: 'Alles ist freiwillig. Schon der Ausschnitt allein reicht zum Wiederholen.' }),
      h('div.dlgactions', null,
        h('button.btn.danger', { text: isNew ? 'Verwerfen' : 'Löschen', on: { click: () => done('delete') } }),
        h('button.btn.primary', { text: 'Sichern', on: { click: () => {
          const l = topic && lessons.find((x) => x.id === topic.value);
          done({ lesson: l ? l.id : null, course: l ? crs.id : null, topicT: l ? l.t : null, task: task.value.trim(), why: why.value.trim(), fix: fix.value.trim() });
        } } })));
  });
  if (res === 'delete') { const k = rec.marks.indexOf(m); if (k >= 0) rec.marks.splice(k, 1); await saveRec(rec); return false; }
  if (!res) { if (!isNew) return true; Object.assign(m, { task: '', why: '', fix: '' }); return true; }   // ohne Notiz behalten
  Object.assign(m, res);
  await saveRec(rec);
  return true;
}

// ---------- Fehler wiederholen ----------
function review(rec) {
  const order = [...rec.marks].sort((a, b) => (a.ok || 0) - (b.ok || 0) || (a.last || 0) - (b.last || 0));
  let k = 0, good = 0;
  const step = () => {
    const r = open();
    if (k >= order.length) {
      r.append(top(rec.title, 'Wiederholung fertig', () => showRec(rec)));
      r.append(h('div.ftrev', null, h('div.ftq', { text: good === order.length ? 'Alles gewusst! 🎉' : `${good} von ${order.length} sicher gewusst` }),
        h('p.calm', { text: 'Morgen noch einmal wiederholen – dann bleibt es hängen.' })));
      r.append(h('div.ftfoot', null, h('button.btn.primary', { text: 'Zur Übersicht', on: { click: () => showRec(rec) } })));
      return;
    }
    const m = order[k], idx = rec.marks.indexOf(m) + 1;
    r.append(top(rec.title, `Fehler ${k + 1} von ${order.length}`, () => showRec(rec)));
    const box = h('div.ftrev', null,
      h('div.ftq', { text: m.task ? m.task : 'Was war hier falsch – und wie geht es richtig?' }),
      h('div.ftbig', null, cropImg(rec, m, 'img', 1100)));
    const sol = h('div.ftsol', null,
      h('b', null, h('span.ftnum' + (learned(m) ? '.ok' : ''), { text: String(idx) }), m.topicT || 'Dein Fehler'),
      m.why ? h('span.ftwrong', { text: '✗ ' + m.why }) : null,
      m.fix ? h('span.ftright', { text: '✓ ' + m.fix }) : null,
      !m.why && !m.fix ? h('small', { text: 'Du hast dazu nichts notiert. Schau in deine Verbesserung.' }) : null);
    const foot = h('div.ftfoot');
    const rate = async (yes) => { m.ok = yes ? (m.ok || 0) + 1 : 0; m.last = Date.now(); if (yes) good++; await saveRec(rec); k++; step(); };
    foot.append(h('button.btn.primary', { text: 'Lösung zeigen', on: { click: () => {
      box.append(sol);
      foot.replaceChildren(h('button.btn', { text: 'Noch unsicher', on: { click: () => rate(false) } }), h('button.btn.primary', { text: 'Kann ich jetzt', on: { click: () => rate(true) } }));
      sol.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } } }));
    r.append(box, foot);
  };
  step();
}

// ---------- Ähnliche Aufgaben aus dem Kurs ----------
async function drill(rec) {
  const byCourse = {};
  rec.marks.forEach((m) => { if (m.course && m.lesson) (byCourse[m.course] = byCourse[m.course] || new Set()).add(m.lesson); });
  const cid = Object.keys(byCourse)[0];
  const c = COURSES.find((x) => x.id === cid);
  if (!c) return;
  const { openCourseDrill } = await import('./course.js');
  const ok = openCourseDrill(await c.def(), [...byCourse[cid]], { title: 'Ähnliche Aufgaben: ' + rec.title, n: 12 });
  if (!ok) toast('Zu diesen Themen gibt es keine Aufgaben');
}

// ---------- Lernkarten ----------
async function toCards(rec) {
  const ms = rec.marks.filter((m) => m.fix);
  if (!ms.length) { toast('Trag bei einem Fehler „So ist es richtig“ ein, dann wird eine Karte daraus.', 3500); return; }
  const decks = await db.listDecks(rec.subjectId);
  const title = 'Fehler aus Arbeiten';
  let deck = decks.find((d) => d.title === title);
  if (!deck) [deck] = await db.putItems('decks', [{ subjectId: rec.subjectId, title }]);
  const have = new Set((await db.listCards(deck.id)).map((c) => c.front + '|' + c.back));
  const fresh = ms.map((m) => ({ deckId: deck.id, front: m.task || m.why || m.topicT || rec.title, back: m.fix, box: 0, due: 0, right: 0, wrong: 0 }))
    .filter((c) => !have.has(c.front + '|' + c.back));
  if (fresh.length) await db.putItems('cards', fresh);
  toast(fresh.length ? `${plural(fresh.length, 'Karte', 'Karten')} im Stapel „${title}“ angelegt` : 'Die Karten gibt es schon', 3500);
}
