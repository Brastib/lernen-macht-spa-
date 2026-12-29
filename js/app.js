// Hauptteil: Bibliothek mit Fächern, Büchern und Seiten.
import { ersterStart, introSheet, feedbackSheet, testSheet, rechtSheet } from './info.js';
import { geraetSheet, geraetName } from './geraet.js';
import { joelStart } from './joel.js';
import { resumeVplanSetup, vplanCfg } from './vplan.js';
import { renderMessages, unreadCount } from './messages.js';
import * as db from './db.js';
const APP_VERSION = '762';   // gleich wie VERSION in sw.js
// Anzeige: Mit dem Neubau vom 23.12.2026 beginnt die Zählung bei 1.0 (intern 600). 601 = 1.1, 610 = 1.10, 700 = 2.0
const SHOW_VERSION = Math.floor(+APP_VERSION / 100) - 5 + '.' + (+APP_VERSION % 100);
import { openEditor } from './editor.js';
import { renderPage, PAPERS } from './paper.js';
import { detectPage, defaultCorners } from './scanner.js';
import { startScan, setOnSaved } from './scan.js';
import { openReader, readerOpen, readerPages, invalidate, tocSheet } from './reader.js';
import { $, h, icon, toast, busy, kb, fmtBytes, plural, sheet, confirmSheet, promptSheet, menu, saveFile, shareReady } from './ui.js';
const LABEL_COLORS = { grau: '#8a8f98', rot: '#e0483e', orange: '#f08a24', gelb: '#e8b923', gruen: '#3fa55a', blau: '#3a7bd5', lila: '#8a5cd6' };
let labelFilter = null, labelFilterBook = null;
import { renderDeck, newDeckFlow, startStudy, dueCount, addCardsFlow } from './cards.js';
import { playerCard, profileSheet } from './game.js';
import { renderKit, TABS as KIT_TABS, focusWatch } from './kit.js';
import { backupBanner, backupSheet } from './backup.js';
import { greeting, applyTheme, themeSheet, focusPill, weekCard } from './dash.js';
import { renderGrades, renderGradeSubject } from './grades.js';
import { renderTalks, renderTalk } from './talk.js';
import { renderTimetable, renderExams, nowCard, examCard, subjectSchoolBox } from './school.js';
import { editHomework, hwList, sortHw } from './homework.js';
import { renderPlan, todayPlan } from './plan.js';
import { renderSorter, dateGroup, fmtDay } from './organize.js';
import { importPdf, exportPdf } from './pdfio.js';
import { ocrPages, needsOcr, snippet, needsInk, hasInk, readInk, fuzzyFind } from './ocr.js';
import { renderCodeList } from './code.js';
import { renderReminders, dueBanner, startReminderWatch } from './reminders.js';
import { drawNav, navBadge, viewArea, areaName, homeTab, setHomeTab, features, matchFeatures, quickRow } from './nav.js';
import { initAutocorrect } from './autocorrect.js';
import { langTools, subjLang, prefetchDicts } from './dict.js';
import { COURSES, courseFor } from './courses.js';
import { bootCheckin, openCheckin } from './checkin.js';

// ---------- Vorlagen ----------
const PALETTE = ['#3b6fd8', '#d0493f', '#2f9e8f', '#6c5bd4', '#3f9b4f', '#c0752a', '#2f8fb3', '#b0577a', '#8a6d3b', '#5f6673'];
const PRESETS = [
  ['Mathe', '#3b6fd8'], ['Deutsch', '#d0493f'], ['Englisch', '#2f9e8f'], ['Französisch', '#6c5bd4'],
  ['Latein', '#8a6d3b'], ['Spanisch', '#c0752a'], ['Biologie', '#3f9b4f'], ['Chemie', '#c0752a'],
  ['Physik', '#4b5bbf'], ['Geschichte', '#9a6b3f'], ['Erdkunde', '#2f8fb3'], ['Politik', '#5f6673'],
  ['Religion', '#b0577a'], ['Ethik', '#b0577a'], ['Kunst', '#d26a9c'], ['Musik', '#8e5bb5'],
  ['Informatik', '#2c7a7b'], ['Sport', '#e08a2e'],
];
const KINDS = {
  book: { label: 'Buch', icon: 'book', hint: 'z. B. Lambacher Schweizer 9', what: 'Gescanntes Schulbuch' },
  notebook: { label: 'Heft', icon: 'notebook', hint: 'z. B. Matheheft', what: 'Zum Schreiben mit dem Pencil' },
  folder: { label: 'Mappe', icon: 'folder', hint: 'z. B. Arbeitsblätter', what: 'Für lose Blätter und Arbeitsblätter' },
};
const INBOX = db.INBOX_BOOK;

// ---------- Zustand ----------
let nav = { view: 'library' };
// Einladungslink der Spielezentrale: ?z=FREUNDESCODE öffnet direkt die Lobby
try { const zq = new URLSearchParams(location.search).get('z'); if (zq != null) { nav = { view: 'zentrale', addFriend: zq.replace(/[^A-Za-z0-9]/g, '').slice(0, 6), srv: new URLSearchParams(location.search).get('s') || '' }; history.replaceState(null, '', location.pathname); } } catch (e) { /* egal */ }
// Einladung zu Grubenfest: #fest=CODE
const festEinladung = () => { const m = /^#fest=([A-Za-z0-9]{5})$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); import('./grubenfest.js').then((f) => f.festBeitreten(m[1])); };
addEventListener('hashchange', festEinladung); setTimeout(festEinladung, 700);
let pages = [];               // Seiten der offenen Buch-Ansicht
let selecting = false;
const selected = new Set();
const thumbUrls = new Map();

async function thumbUrl(id) {
  if (thumbUrls.has(id)) return thumbUrls.get(id);
  const blob = await db.getThumb(id);
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  thumbUrls.set(id, u);
  return u;
}
function dropThumb(id) {
  const u = thumbUrls.get(id);
  if (u) { URL.revokeObjectURL(u); thumbUrls.delete(id); }
  invalidate(id);
}
function setThumb(img, id) { thumbUrl(id).then((u) => { if (u) img.src = u; }); }

// ---------- Kopfbereich ----------
function setHeader({ back, eyebrow, title, meta = '', actions = [] }) {
  $('navBack').hidden = !back;
  if (back) { $('navBackLabel').textContent = back.label === 'Bibliothek' ? areaName() : back.label; $('navBack').onclick = back.go; }
  $('navEyebrow').textContent = eyebrow || '';
  $('navEyebrow').hidden = !eyebrow;
  $('navTitle').textContent = title;
  $('count').textContent = meta;
  const a = $('navActions');
  a.textContent = '';
  a.append(...actions);
}
const btn = (label, ic, onClick, cls = '') =>
  h('button.btn' + cls, { on: { click: onClick } }, ic ? icon(ic) : null, label ? h('span', { text: label }) : null);
const iconBtn = (ic, label, onClick) =>
  h('button.btn.round', { 'aria-label': label, title: label, on: { click: onClick } }, icon(ic));

let lastView = null;   // Startseite nur beim Hinkommen einblenden, nicht bei jedem Abhaken
// Zurück dahin, wo man herkam: Bereich, Scrollstelle und angetippte Kachel merken
const homeSpot = { scroll: {}, key: null, tab: null };
let shownView = null;
const spotKey = (el) => (el.querySelector('b, .sname, .qname, span')?.textContent || el.textContent || '').trim().slice(0, 60);
$('view').addEventListener('click', (e) => {
  if (shownView !== 'library') return;
  const b = e.target.closest('button');
  if (!b) return;
  homeSpot.key = spotKey(b); homeSpot.tab = homeTab();
}, true);
let renderNr = 0;   // jede Ansicht bekommt eine Nummer: tippt man schnell weiter, gewinnt immer die letzte
const NAV = {
  onArea: (k) => { if (nav.view === 'library' && homeTab() === k) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; } setHomeTab(k); go({ view: 'library' }); },
  onSearch: () => searchFlow(),
  onSettings: () => go({ view: 'settings' }),
};
async function render() {
  const nr = ++renderNr;
  if (shownView === 'library' && nav.view !== 'library') homeSpot.scroll[homeTab()] = window.scrollY;
  shownView = nav.view;
  // „Zurück“ führt in den Bereich, zu dem die Ansicht gehört
  if (nav.view !== 'library' && nav.view !== 'settings') setHomeTab(viewArea(nav.view));
  drawNav(nav.view, NAV);
  document.body.dataset.area = viewArea(nav.view);
  if (nav.view !== 'library') lastView = nav.view;
  setSelecting(false);
  window.scrollTo(0, 0);
  // Sprache für die Autokorrektur: Fach Deutsch -> deutsch, Fach Englisch -> englisch
  document.documentElement.dataset.subjlang = subjLang(nav.subject?.name) || '';
  if (!nav.subject && nav.book?.subjectId) db.listSubjects().then((ss) => { const s = ss.find((x) => x.id === nav.book?.subjectId); if (s) document.documentElement.dataset.subjlang = subjLang(s.name) || ''; }).catch(() => {});
  if (nav.view === 'library') return renderLibrary(nr);
  if (nav.view === 'subject') return renderSubject();
  if (nav.view === 'code') return renderCodeList({ setHeader, btn, go });
  if (nav.view === 'dev') return import('./dev/schule.js').then((m) => { if (nr === renderNr) return m.renderDev({ setHeader, btn, iconBtn, go }); });
  if (nav.view === 'reminders') return renderReminders({ setHeader, btn, go, saveFile });
  if (nav.view === 'settings') return renderSettings();
  if (nav.view === 'zentrale') { const addFriend = nav.addFriend, srv = nav.srv; delete nav.addFriend; delete nav.srv; return (srv ? import('./online.js').then((o) => o.serverFromLink(srv)) : Promise.resolve()).then(() => import('./zentrale.js')).then((m) => m.renderZentrale({ setHeader, btn, iconBtn, go }, { addFriend })); }
  if (nav.view === 'kit') return renderKit({ setHeader, btn, iconBtn, go }, nav.tab);
  if (nav.view === 'timetable') return renderTimetable({ setHeader, btn, iconBtn, go });
  if (nav.view === 'messages') return renderMessages({ setHeader, btn, iconBtn, go });
  if (nav.view === 'exams') return renderExams({ setHeader, btn, iconBtn, go });
  if (nav.view === 'sort') return renderSorter({ setHeader, btn, iconBtn, go });
  if (nav.view === 'plan') return renderPlan({ setHeader, btn, iconBtn, go }, nav.examId);
  if (nav.view === 'talks') return renderTalks({ setHeader, btn, iconBtn, go });
  if (nav.view === 'talk') return renderTalk({ setHeader, btn, iconBtn, go }, nav.examId);
  if (nav.view === 'grades') return renderGrades({ setHeader, btn, iconBtn, go });
  if (nav.view === 'gradesubj') return renderGradeSubject({ setHeader, btn, iconBtn, go }, nav.subjectId);
  if (nav.view === 'deck') return renderDeck(nav.deck, { setHeader, btn, iconBtn, go, subject: nav.subject, saveFile });
  return renderBook();
}
function go(n) { nav = n; render(); }

// ---------- Bibliothek ----------
async function renderLibrary(nr) {
  const [subjects, books, all] = await Promise.all([db.listSubjects(), db.listAllBooks(), db.listAllPages()]);
  const inbox = all.filter((p) => p.bookId === INBOX).sort((a, b) => a.index - b.index);
  if (nr !== renderNr) return;
  const tab = homeTab(), greet = greeting();
  const suchen = iconBtn('search', 'Suchen', () => searchFlow()), einst = iconBtn('sliders', 'Einstellungen', () => go({ view: 'settings' }));
  suchen.classList.add('onlyphone'); einst.classList.add('onlyphone');
  const neuMenu = btn('Neu', 'plus', (e) => menu(e.currentTarget, [
    { label: 'Notiz (leeres Blatt)', icon: 'pen', onClick: () => quickNote() },
    { label: 'Arbeitsblatt scannen und ausfüllen', icon: 'page', onClick: () => worksheetScan() },
    { label: 'Serien-Scan (ganzes Kapitel)', icon: 'camera', onClick: () => serialFromLibrary() },
    'sep',
    { label: 'Fach anlegen', icon: 'plus', onClick: () => addSubjectFlow() },
  ]), '.newbtn');
  const scannen = btn('Scannen', 'camera', () => startScan(INBOX, 'camera'), '.primary');
  const lernen = tab === 'heute' || tab === 'faecher';
  const kopf = (mehr = []) => setHeader({
    eyebrow: tab === 'heute' ? greet.eyebrow : '', title: tab === 'heute' ? greet.title : areaName(tab),
    meta: tab === 'faecher' && subjects.length ? `${plural(subjects.length, 'Fach', 'Fächer')} · ${plural(all.length, 'Seite', 'Seiten')}` : tab === 'spiele' ? `Version ${SHOW_VERSION}` : '',
    actions: [suchen, einst, ...(lernen ? [neuMenu, scannen] : []), ...mehr],
  });
  kopf();

  const seite = $('view'), view = h('div');   // erst fertig bauen, dann auf einmal zeigen
  const cameBack = lastView !== 'library' && lastTab === tab;
  const frisch = lastView !== 'library' || lastTab !== tab;
  const sphOn = !!((await vplanCfg()) || {}).url, unread = sphOn ? await unreadCount() : 0;
  const feats = features(featureActs(sphOn));
  navBadge('faecher', inbox.length); navBadge('planer', unread);

  const emptyStart = () => h('section.empty', null,
    h('div.emptyart', { 'aria-hidden': 'true' }, h('span'), h('span'), h('span')),
    h('h2', { text: 'Leg dein erstes Fach an' }),
    h('p', { text: 'In jedes Fach kommen deine Bücher, Hefte und Mappen. Tipp ein Fach an, um es anzulegen.' }),
    presetChips([], () => render()));

  const tile = (cls, ic, title, sub, onClick) => h('button.ptile' + cls, { on: { click: onClick } }, h('span.ptileic', null, icon(ic)), h('b', { text: title }), h('small', { text: sub }));

  if (tab === 'heute') {
    const banner = await dueBanner({ go });
    if (banner) view.append(banner);
    const bk = await backupBanner({ saveFile, after: render });
    if (bk) view.append(bk);
    const fp = focusPill(go);
    if (fp) view.append(fp);
    view.append(quickRow(feats, render));
    if (subjects.length) {
      view.append(h('section.dashrow', null, await nowCard({ go, subjects }), await examCard({ go, subjects })));
      await todaySection(view, subjects);
      view.append(await weekCard({ go, subjects, after: render }));
    } else view.append(emptyStart());
    if (inbox.length) view.append(inboxCard(inbox));
  }

  if (tab === 'faecher') {
    if (!subjects.length) view.append(emptyStart());
    else {
      const grid = h('div.subjects');
      const [hwAll, exAll] = await Promise.all([db.listHomework(), db.listExams()]);
      const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      for (const s of subjects) {
        const sb = books.filter((b) => b.subjectId === s.id);
        const n = all.filter((p) => sb.some((b) => b.id === p.bookId)).length;
        const nHw = hwAll.filter((x) => x.subjectId === s.id && !x.done).length;
        const nEx = exAll.filter((x) => x.subjectId === s.id && x.date >= todayIso).length;
        grid.append(h('button.subject', { style: { '--c': s.color }, on: { click: () => go({ view: 'subject', subject: s }) } },
          (nHw || nEx) ? h('span.sbadges', null, nEx ? h('em.sbadge.ex', { text: nEx > 1 ? `${nEx} Arbeiten` : 'Arbeit' }) : null, nHw ? h('em.sbadge', { text: `${nHw} HA` }) : null) : null,
          h('span.mono', { text: s.name.slice(0, 2) }),
          h('span.sname', { text: s.name }),
          h('span.smeta', { text: `${plural(sb.length, 'Buch', 'Bücher')} · ${plural(n, 'Seite', 'Seiten')}` })));
      }
      grid.append(h('button.subject.add', { on: { click: () => addSubjectFlow() } }, icon('plus'), h('span.sname', { text: 'Fach hinzufügen' })));
      if (inbox.length) view.append(inboxCard(inbox));
      view.append(h('h2.section', { text: 'Fächer' }), grid);
    }
    if (!subjects.length && inbox.length) view.append(inboxCard(inbox));
    const dev = await import('./dev/schule.js').then((m) => m.kachelText()).catch(() => 'C# von null bis fortgeschritten');
    if (nr !== renderNr) return;
    view.append(h('h2.section', { text: 'Ausbildung' }), h('div.ptiles.rowtiles', null, tile('', 'code', 'Dev-Schule', dev, () => go({ view: 'dev' }))));
    view.append(h('h2.section', { text: 'Kurse' }), h('div.ptiles.rowtiles', null,
      ...COURSES.map((c) => tile('', c.ic, c.short, c.sub, () => c.open())),
      tile('', 'pen', 'Fehler aus Arbeiten', 'Einrahmen, wiederholen, ähnliche Aufgaben', () => import('./fehler.js').then((m) => m.openFehler()))));
  }

  if (tab === 'planer') {
    const [rems, exams, grades] = await Promise.all([db.listReminders(), db.listExams(), db.listGrades()]);
    const openRems = rems.filter((r) => !r.done).length;
    if (subjects.length) view.append(await weekCard({ go, subjects, after: render }));
    view.append(h('h2.section', { text: 'Planen und nachsehen' }), h('div.ptiles.rowtiles', null,
      tile('', 'check', 'Kurz-Check', 'Was steht an? Tasche packen', () => openCheckin('manual')),
      tile('', 'grid', 'Stundenplan', 'Fächer, Räume, Zeiten', () => go({ view: 'timetable' })),
      tile('', 'bookmark', 'Arbeiten', exams.length ? plural(exams.filter((x) => x.date >= new Date().toISOString().slice(0, 10)).length, 'geplant', 'geplant') : 'Arbeiten und Präsentationen', () => go({ view: 'exams' })),
      tile('', 'speak', 'Präsentationen', (() => { const n = exams.filter((x) => /Präsentation|Referat/.test(x.kind || '') && x.date >= new Date().toISOString().slice(0, 10)).length; return n ? `${n} geplant · Karteikarten` : 'Karteikarten zum Ablesen'; })(), () => go({ view: 'talks' })),
      tile('', 'homework', 'Noten', grades.length ? plural(grades.length, 'Note', 'Noten') : 'Schnitt pro Fach', () => go({ view: 'grades' })),
      tile('.rementry', 'clock', 'Erinnerungen', openRems ? `${openRems} offen` : 'Für alles, was du nicht vergessen willst', () => go({ view: 'reminders' })),
      sphOn ? tile('', 'inbox', 'Nachrichten', unread ? `${unread} ungelesen` : 'Schulportal', () => go({ view: 'messages' })) : null));
  }

  if (tab === 'werkzeuge') {
    const nCode = (await db.listCode()).length;
    // Werkzeuge in Gruppen. Neue Werkzeuge aus kit.js landen automatisch in „Sprache, Zeit und Code“.
    const GROUPS = [['Mathe', ['calc', 'plot', 'units', 'formulas']], ['Naturwissenschaften', ['phys', 'chem']]];
    const used = new Set(GROUPS.flatMap((g) => g[1]));
    const kitTile = ([k, l, ic, sub]) => tile('', ic, l, sub, () => go({ view: 'kit', tab: k }));
    for (const [title, keys] of GROUPS) {
      const tl = keys.map((k) => KIT_TABS.find((t) => t[0] === k)).filter(Boolean).map(kitTile);
      if (title === 'Naturwissenschaften') {
        tl.push(tile('', 'atom', 'Alkane benennen', 'IUPAC-Namen üben, Moleküle bauen', () => { try { localStorage.setItem('chemSec', 'alk'); } catch (e) { /* egal */ } go({ view: 'kit', tab: 'chem' }); }));
      }
      view.append(h('h2.section', { text: title }), h('div.ptiles.rowtiles', null, ...tl));
    }
    view.append(h('h2.section', { text: 'Sprache, Zeit und Code' }), h('div.ptiles.rowtiles', null,
      ...KIT_TABS.filter((t) => !used.has(t[0])).map(kitTile),
      tile('', 'code', 'Programmieren', nCode ? `${plural(nCode, 'Projekt', 'Projekte')} · Web, Python, C#, Lua` : 'Web, Python, C#, Lua', () => go({ view: 'code' }))));
  }

  if (tab === 'spiele') {
    const start = nav.spiel; delete nav.spiel;
    const m = await import('./spiele.js');
    if (nr !== renderNr) return;
    const spiele = m.renderSpiele(view, { go, iconBtn, kopf });
    if (start) setTimeout(() => spiele.starten(start), 30);
  }

  if (nr !== renderNr) return;
  lastView = 'library'; lastTab = tab;
  seite.classList.toggle('enter', frisch);
  seite.replaceChildren(...view.childNodes);
  if (cameBack && homeSpot.tab === tab) {
    const y = homeSpot.scroll[tab] || 0;
    requestAnimationFrame(() => window.scrollTo(0, y));
    const hit = homeSpot.key && [...seite.querySelectorAll('button')].find((b) => spotKey(b) === homeSpot.key);
    if (hit) { hit.classList.remove('cameback'); void hit.offsetWidth; hit.classList.add('cameback'); }
  }
}

let lastTab = null;

// ---------- Einstellungen ----------
function renderSettings() {
  setHeader({ title: 'Einstellungen', meta: `Version ${SHOW_VERSION}` });
  const view = $('view'), nochmal = () => { if (nav.view === 'settings') renderSettings(); };
  const zeile = (ic, titel, sub, fn) => h('button.setrow', { on: { click: fn } }, h('span.ptileic', null, icon(ic)), h('span', null, h('b', { text: titel }), h('small', { text: sub })), icon('right'));
  const gruppe = (titel, ...z) => h('section.setgroup', null, h('h2.section', { text: titel }), h('div.setlist', null, ...z));
  const thema = { light: 'Immer hell', dark: 'Immer dunkel' }[document.documentElement.dataset.theme] || 'Wie am Gerät eingestellt';
  const belegt = h('p.calm');
  view.replaceChildren(h('div.settings', null,
    gruppe('Aussehen', zeile('moon', 'Darstellung', thema, async () => { await themeSheet(); nochmal(); })),
    gruppe('Deine Daten',
      zeile('save', 'Sicherung', 'Alles in eine Datei speichern', () => backupSheet({ saveFile, onLoad: () => $('fileBackup').click(), after: nochmal })),
      zeile('restore', 'Sicherung laden', 'Aus einer Datei wiederherstellen', () => $('fileBackup').click())),
    gruppe('Schreiben und Erkennen',
      zeile('check', 'Autokorrektur', 'Ein, aus, eigene Fehlerliste', () => { try { localStorage.setItem('dictMode', '"set"'); } catch (e) { /* egal */ } go({ view: 'kit', tab: 'dict' }); }),
      zeile('search', 'Texterkennung', 'Text in allen Scans erkennen', async () => ocrFlow(await db.listAllPages())),
      zeile('pen', 'Meine Schrift', 'Handschrift-Erkennung trainieren', async () => (await import('./myhand.js')).trainSheet()),
      zeile('bolt', 'Lokale KI', 'Lernkarten aus Text erstellen', async () => (await import('./autocards.js')).aiSettingsSheet())),
    gruppe('Spiele', zeile('game', 'Gerät für Spiele', geraetName(), async () => { await geraetSheet(); nochmal(); })),
    gruppe('Hilfe und Rechtliches',
      zeile('check', 'Feedback geben', 'Fehler oder Idee melden', () => feedbackSheet(SHOW_VERSION)),
      zeile('book', 'Einführung', 'So funktioniert die App', () => introSheet()),
      zeile('list', 'Testliste', 'Wichtige Funktionen durchprobieren', () => testSheet()),
      zeile('search', 'Datenschutz', 'Was gespeichert wird', () => rechtSheet('datenschutz')),
      zeile('page', 'Nutzungsbedingungen', 'Regeln für den Test', () => rechtSheet('nutzung')),
      zeile('page', 'Impressum und Kontakt', 'Wer dahintersteckt', () => rechtSheet('impressum'))),
    belegt));
  db.storageInfo().then((est) => { if (est && est.usage != null) belegt.textContent = `${fmtBytes(est.usage)} auf diesem Gerät belegt`; });
}
// Eingang: Seiten, die noch keinem Buch zugeordnet sind
function inboxCard(inbox) {
  const strip = h('div.strip');
  for (const p of inbox.slice(0, 8)) {
    const img = h('img', { alt: '' });
    setThumb(img, p.id);
    strip.append(h('span.mini', null, img));
  }
  return h('section.inboxsec', null,
    h('div.colhead.inboxhead', null, h('h2.section', { text: 'Eingang' }), h('button.txt.strong', { on: { click: () => go({ view: 'sort' }) } }, 'Einsortieren →')),
    h('button.inbox', { on: { click: () => go({ view: 'book', book: { id: INBOX, title: 'Eingang', kind: 'inbox' } }) } },
      h('span.inboxtext', null,
        h('b', { text: plural(inbox.length, 'Seite', 'Seiten') + ' noch nicht einsortiert' }),
        h('small', { text: 'Tippe auf „Einsortieren“: Die App schlägt das Fach vor' })),
      strip));
}
// Was die Funktions-Suche und der Schnellzugriff ausführen können
function featureActs(sphOn) {
  return {
    go, sphOn,
    tab: (k) => { setHomeTab(k); go({ view: 'library' }); },
    spiel: (id) => { setHomeTab('spiele'); go({ view: 'library', spiel: id }); },
    scan: () => startScan(INBOX, 'camera'),
    note: () => quickNote(),
    worksheet: () => worksheetScan(),
    serial: () => serialFromLibrary(),
    addSubject: () => addSubjectFlow(),
    backup: () => backupSheet({ saveFile, onLoad: () => $('fileBackup').click(), after: render }),
    theme: () => themeSheet(),
    ai: async () => (await import('./autocards.js')).aiSettingsSheet(),
  };
}

// "Heute": offene Hausaufgaben und fällige Lernkarten über alle Fächer
async function todaySection(view, subjects) {
  const [hw, decks, cards] = await Promise.all([db.listHomework(), db.listDecks(), db.listCards()]);
  const subjMap = new Map(subjects.map((s) => [s.id, s]));
  const open = hw.filter((x) => !x.done && subjMap.has(x.subjectId)).sort(sortHw);
  const dueDecks = decks.map((d) => ({ d, cards: cards.filter((c) => c.deckId === d.id) }))
    .map((x) => ({ ...x, due: dueCount(x.cards) })).filter((x) => x.due && subjMap.has(x.d.subjectId));
  const wrap = h('section.today');
  const col1 = h('div.todaycol', null,
    h('div.colhead', null, h('h2.section', { text: 'Hausaufgaben' }),
      h('button.txt', { on: { click: () => editHomework({}, { subjects, after: render }) } }, '+ Eintragen')));
  if (open.length) col1.append(hwList(open.slice(0, 8), { subjMap, after: render }));
  else col1.append(h('p.calm', { text: 'Nichts offen.' }));
  if (open.length > 8) col1.append(h('p.calm', { text: `… und ${open.length - 8} weitere in den Fächern` }));
  const col2 = h('div.todaycol', null, h('div.colhead', null, h('h2.section', { text: 'Heute lernen' })),
    await playerCard({ onOpen: () => profileSheet(render) }));
  const tp = await todayPlan({ go, subjects, after: render });
  if (tp) col2.append(tp);
  if (dueDecks.length) {
    const l = h('div.duelist');
    for (const x of dueDecks) {
      const s = subjMap.get(x.d.subjectId);
      l.append(h('button.duedeck', { style: { '--c': s.color }, on: { click: () => startStudy(x.d, x.cards, render) } },
        icon('cards'), h('span', null, h('b', { text: x.d.title }), h('small', { text: s.name })),
        h('span.duecount', { text: String(x.due) })));
    }
    col2.append(l);
  } else if (!tp) col2.append(h('p.calm', { text: decks.length ? 'Alle Karten sind gelernt. Morgen geht es weiter.' : 'Lernkarten legst du in einem Fach an.' }));
  wrap.append(col1, col2);
  view.append(wrap);
}

function presetChips(existing, after) {
  const names = new Set(existing.map((s) => s.name.toLowerCase()));
  const wrap = h('div.chips');
  for (const [name, color] of PRESETS) {
    if (names.has(name.toLowerCase())) continue;
    wrap.append(h('button.pchip', {
      style: { '--c': color },
      on: { click: async () => { await db.addSubject({ name, color }); toast(`${name} angelegt`); after(); } },
    }, h('i'), h('span', { text: name })));
  }
  return wrap;
}

async function addSubjectFlow() {
  const existing = await db.listSubjects();
  await sheet('Fach hinzufügen', (body, close) => {
    let color = PALETTE[existing.length % PALETTE.length];
    const input = h('input.field', { type: 'text', placeholder: 'Eigener Name, z. B. Wirtschaft', id: 'subjName', autocomplete: 'off' });
    const sw = colorPicker(color, (c) => { color = c; });
    const create = async () => {
      const name = input.value.trim();
      if (!name) { input.focus(); return; }
      await db.addSubject({ name, color });
      close(true);
      toast(`${name} angelegt`);
      render();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') create(); });
    body.append(
      h('p.fieldlabel', { text: 'Schnell wählen' }),
      presetChips(existing, () => { close(true); render(); }),
      h('label.fieldlabel', { for: 'subjName', text: 'Oder eigenes Fach' }), input,
      sw,
      h('div.dlgactions', null,
        h('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }),
        h('button.btn.primary', { text: 'Anlegen', on: { click: create } })));
  }, { wide: true });
}

function colorPicker(current, onPick) {
  const row = h('div.colorrow', { role: 'radiogroup', 'aria-label': 'Farbe' });
  for (const c of PALETTE) {
    const b = h('button.cdot' + (c === current ? '.on' : ''), { style: { '--c': c }, 'aria-label': 'Farbe', on: { click: () => {
      row.querySelectorAll('.cdot').forEach((x) => x.classList.toggle('on', x === b));
      onPick(c);
    } } });
    row.append(b);
  }
  return row;
}

// ---------- Fach ----------
async function renderSubject() {
  const s = nav.subject;
  const [books, all, hw, decks, allCards] = await Promise.all([db.listBooks(s.id), db.listAllPages(), db.listHomework(s.id), db.listDecks(s.id), db.listCards()]);
  const moreBtn = iconBtn('more', 'Mehr', (e) => menu(e.currentTarget, [
    { label: 'Umbenennen', icon: 'edit', onClick: async () => {
      const name = await promptSheet('Fach umbenennen', { value: s.name });
      if (name) { await db.updateSubject(s.id, { name }); s.name = name; render(); }
    } },
    { label: 'Farbe ändern', icon: 'select', onClick: () => sheet('Farbe wählen', (body, close) => {
      body.append(colorPicker(s.color, async (c) => { await db.updateSubject(s.id, { color: c }); s.color = c; close(true); render(); }));
    }) },
    'sep',
    { label: 'Fach löschen', icon: 'trash', danger: true, onClick: async () => {
      const n = all.filter((p) => books.some((b) => b.id === p.bookId)).length;
      const ok = await confirmSheet(`${s.name} löschen?`, `Das Fach mit ${plural(books.length, 'Buch', 'Büchern')}, ${plural(n, 'Seite', 'Seiten')}, Hausaufgaben und Lernkarten wird von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.`);
      if (ok) { await db.deleteSubject(s.id); toast(`${s.name} gelöscht`); go({ view: 'library' }); }
    } },
  ]));
  setHeader({
    back: { label: 'Bibliothek', go: () => go({ view: 'library' }) },
    eyebrow: 'Fach', title: s.name,
    meta: plural(books.length, 'Buch', 'Bücher'),
    actions: [moreBtn, btn('Neu', 'plus', (e) => newBookMenu(e.currentTarget), '.primary')],
  });
  $('navTitle').style.setProperty('--c', s.color);

  const view = $('view');
  view.textContent = '';
  view.append(await subjectSchoolBox(s, { go, after: render }));
  // Fach Deutsch / Englisch: Wörterbuch, Text prüfen, Autokorrektur
  if (subjLang(s.name)) view.append(langTools(subjLang(s.name), go));
  // Hausaufgaben
  const openHw = hw.filter((x) => !x.done).sort(sortHw), doneHw = hw.filter((x) => x.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  if (hw.length || decks.length) {
    const hwSec = h('section.subsec', null, h('div.colhead', null, h('h2.section', { text: 'Hausaufgaben' }),
      h('button.txt', { on: { click: () => editHomework({ subjectId: s.id }, { after: render }) } }, '+ Eintragen')));
    if (openHw.length) hwSec.append(hwList(openHw, { after: render })); else hwSec.append(h('p.calm', { text: 'Nichts offen.' }));
    if (doneHw.length) {
      const det = h('details.donebox', null, h('summary', { text: `Erledigt (${doneHw.length})` }), hwList(doneHw.slice(0, 30), { after: render }));
      hwSec.append(det);
    }
    view.append(hwSec);
  }
  const crs = courseFor(s.name);
  if (crs) {
    view.append(h('section.subsec', null, h('button.chemcourse', { on: { click: () => crs.open() } },
      h('span.ccbig', { text: crs.emoji }), h('span', null, h('b', { text: crs.name }), h('small', { text: 'Schritt für Schritt: kurz erklärt, dann üben – mit immer weniger Hilfe' })), h('span.ccgo', { text: 'Los →' }))));
  }
  // Lernkarten
  if (decks.length || (isChem(s) && books.length)) {
    const dg = h('div.decks');
    for (const d of decks.sort((a, b) => a.created - b.created)) {
      const cs = allCards.filter((c) => c.deckId === d.id), due = dueCount(cs);
      dg.append(h('button.deckcard', { style: { '--c': s.color }, on: { click: () => go({ view: 'deck', deck: d, subject: s }) } },
        h('span.deckstack', null, h('span'), h('span', null, icon('cards'))),
        h('span.cap', null, h('b', { text: d.title }), h('small', { text: `${plural(cs.length, 'Karte', 'Karten')}${due ? ` · ${due} fällig` : ''}` })),
        due ? h('span.duecount', { text: String(due) }) : null));
    }
    dg.append(h('button.deckcard.add', { on: { click: () => newDeck() } }, icon('plus'), h('span.cap', null, h('b', { text: 'Neuer Stapel' }))));
    if (isChem(s) && !decks.some((d) => d.title.startsWith('Chemie: '))) dg.append(h('button.deckcard.add', { on: { click: () => chemSets() } }, icon('cards'), h('span.cap', null, h('b', { text: 'Fertige Chemie-Karten' }))));
    view.append(h('section.subsec', null, h('h2.section', { text: 'Lernkarten' }), dg));
  }
  if (!books.length && !decks.length && !hw.length) {
    view.append(h('section.empty', null,
      h('h2', { text: `Noch nichts in ${s.name}` }),
      h('p', { text: 'Leg ein Buch zum Scannen, ein Heft zum Schreiben oder eine Mappe für Arbeitsblätter an.' }),
      h('div.kindrow', null, ...Object.entries(KINDS).map(([k, v]) =>
        h('button.kind', { on: { click: () => newBookFlow(k) } }, icon(v.icon), h('b', { text: v.label }), h('small', { text: v.what }))),
        h('button.kind', { on: { click: () => newDeck() } }, icon('cards'), h('b', { text: 'Lernkarten' }), h('small', { text: 'Vokabeln mit Wiederholplan' })),
        isChem(s) ? h('button.kind', { on: { click: () => chemSets() } }, icon('cards'), h('b', { text: 'Chemie-Karten' }), h('small', { text: 'Fertig für die Klassenarbeit' })) : null,
        h('button.kind', { on: { click: () => editHomework({ subjectId: s.id }, { after: render }) } }, icon('homework'), h('b', { text: 'Hausaufgabe' }), h('small', { text: 'Eintragen und abhaken' })))));
    return;
  }
  if (!books.length) {
    view.append(h('section.subsec', null, h('h2.section', { text: 'Bücher und Hefte' }),
      h('p.calm', { text: 'Noch keine. Über „Neu“ legst du ein Buch, Heft oder eine Mappe an.' })));
    return;
  }
  const grid = h('div.books');
  for (const b of books) {
    const bp = all.filter((p) => p.bookId === b.id).sort((x, y) => x.index - y.index);
    const img = h('img', { alt: '' });
    if (bp[0]) setThumb(img, bp[0].id);
    grid.append(h('button.bookcard', { style: { '--c': s.color }, on: { click: () => go({ view: 'book', book: b, subject: s }) } },
      h('span.cover' + (bp[0] ? '' : '.blank'), null,
        bp[0] ? img : h('span.covertitle', { text: b.title }),
        h('span.spine'),
        h('span.kindbadge', null, icon(KINDS[b.kind]?.icon || 'book'))),
      h('span.cap', null, h('b', { text: b.title }), h('small', { text: `${KINDS[b.kind]?.label || 'Buch'} · ${plural(bp.length, 'Seite', 'Seiten')}` }))));
  }
  view.append(h('section.subsec', null, (hw.length || decks.length) ? h('h2.section', { text: 'Bücher und Hefte' }) : null, grid));
}

function newBookMenu(anchor) {
  menu(anchor, [
    ...Object.entries(KINDS).map(([k, v]) => ({ label: `${v.label} – ${v.what}`, icon: v.icon, onClick: () => newBookFlow(k) })),
    'sep',
    { label: 'Lernkarten – Vokabeln lernen', icon: 'cards', onClick: () => newDeck() },
    { label: 'Fertige Lernkarten: Chemie-Klassenarbeit', icon: 'cards', onClick: () => chemSets() },
    { label: 'Fertige Lernkarten: Deutsch-Stilmittel', icon: 'cards', onClick: () => stilSets() },
    ...(courseFor(nav.subject && nav.subject.name) ? [{ label: courseFor(nav.subject.name).name + ': Schritt für Schritt lernen', icon: 'bolt', onClick: () => courseFor(nav.subject.name).open() }] : []),
    { label: 'Hausaufgabe eintragen', icon: 'homework', onClick: () => editHomework({ subjectId: nav.subject.id }, { after: render }) },
  ]);
}
// Fertige Chemie-Lernkarten (js/chemdeck.js) ins aktuelle Fach legen
async function chemSets() {
  const s = nav.subject;
  const m = await import('./chemdeck.js');
  const r = await m.installChemSets(s);
  toast(r.decks ? `${plural(r.decks, 'Stapel', 'Stapel')} mit ${plural(r.cards, 'Karte', 'Karten')} angelegt. Viel Erfolg!` : 'Die Chemie-Stapel sind schon da.', 4500);
  render();
}
// Fertige Deutsch-Lernkarten (js/stildeck.js): Stilmittel zum Auswendiglernen
async function stilSets() {
  const s = nav.subject;
  const m = await import('./stildeck.js');
  const r = await m.installStilSets(s);
  toast(r.decks ? `${plural(r.decks, 'Stapel', 'Stapel')} mit ${plural(r.cards, 'Karte', 'Karten')} angelegt. Viel Erfolg!` : 'Die Deutsch-Stapel sind schon da.', 4500);
  render();
}
function isChem(s) { return /chem/i.test(s.name || ''); }
async function newDeck() {
  const s = nav.subject;
  const d = await newDeckFlow(s);
  if (!d) return;
  go({ view: 'deck', deck: d, subject: s });
  setTimeout(() => addCardsFlow(d, render), 120);
}

async function newBookFlow(kind) {
  const s = nav.subject;
  const k = KINDS[kind];
  const res = await sheet({ book: 'Neues Buch', notebook: 'Neues Heft', folder: 'Neue Mappe' }[kind], (body, close) => {
    let paper = s.name.toLowerCase().startsWith('mathe') || s.name === 'Physik' || s.name === 'Chemie' ? 'grid' : 'lined';
    const input = h('input.field', { type: 'text', placeholder: k.hint, id: 'bookTitle', autocomplete: 'off' });
    const submit = () => { const t = input.value.trim() || `${k.label} ${s.name}`; close({ title: t, paper }); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    body.append(h('label.fieldlabel', { for: 'bookTitle', text: 'Titel' }), input);
    if (kind === 'notebook') {
      const seg = h('div.seg.papers2');
      for (const [p, label] of Object.entries(PAPERS)) {
        const b = h('button' + (p === paper ? '.on' : ''), { text: label, on: { click: () => { paper = p; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); } } });
        seg.append(b);
      }
      body.append(h('p.fieldlabel', { text: 'Papier' }), seg);
    }
    body.append(h('div.dlgactions', null,
      h('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }),
      h('button.btn.primary', { text: 'Anlegen', on: { click: submit } })));
  });
  if (!res) return;
  const b = await db.addBook({ subjectId: s.id, title: res.title, kind, paper: res.paper });
  go({ view: 'book', book: b, subject: s });
}

// ---------- Buch (und Eingang) ----------
async function renderBook() {
  const b = nav.book, s = nav.subject;
  const isInbox = b.id === INBOX;
  pages = await db.listPages(b.id);
  if (labelFilterBook !== b.id) { labelFilter = null; labelFilterBook = b.id; }
  const k = KINDS[b.kind];
  const actions = [];
  if (!isInbox) actions.push(iconBtn('more', 'Mehr', (e) => menu(e.currentTarget, [
    { label: 'Umbenennen', icon: 'edit', onClick: async () => {
      const t = await promptSheet(`${k?.label || 'Buch'} umbenennen`, { label: 'Titel', value: b.title });
      if (t) { await db.updateBook(b.id, { title: t }); b.title = t; render(); }
    } },
    { label: 'Blätter beschriften …', icon: 'edit', onClick: () => { setSelecting(true); toast('Blätter antippen, dann „Beschriften“'); } },
    { label: 'Inhaltsverzeichnis', icon: 'list', onClick: async () => { const i = await tocSheet(pages, b.title); if (i != null) openBook(i); } },
    { label: 'Als PDF speichern', icon: 'pdf', onClick: () => pdfExportFlow(pages, b.title) },
    { label: 'Neue Aufgaben wie dieses Blatt (KI) …', icon: 'page', onClick: async () => { const sel = selecting && selected.size ? pages.filter((p) => selected.has(p.id)) : pages.length <= 3 ? pages : null; if (!sel || sel.length > 3) { toast('Tipp auf „Auswählen“ und markiere das Arbeitsblatt (1 bis 3 Seiten).', 5000); return; } const m = await import('./morework.js'); m.moreTasksFlow(sel, { title: b.title, after: () => render() }); } },
    { label: selecting && selected.size ? `Lernkarten automatisch (${selected.size} Seiten) …` : 'Lernkarten automatisch (KI) …', icon: 'bolt', onClick: async () => { const sel = selecting && selected.size ? pages.filter((p) => selected.has(p.id)) : pages; if (sel.length > 40) { toast('Höchstens 40 Seiten auf einmal. Tipp auf „Auswählen“ und markiere die Seiten, aus denen Karten werden sollen.', 5500); return; } const m = await import('./autocards.js'); m.autoCardsFlow(sel, { title: b.title }); } },
    { label: 'Text erkennen (für die Suche)', icon: 'search', onClick: () => ocrFlow(pages) },
    ...(pages.some((p) => p.kind !== 'blank') ? [{ label: 'Seiten säubern (schärfer, weißes Papier)', icon: 'auto', onClick: () => cleanFlow(selecting && selected.size ? pages.filter((p) => selected.has(p.id)) : pages) }] : []),
    ...(pages.some((p) => p.cleaned) ? [{ label: 'Säubern rückgängig (Original)', icon: 'restore', onClick: () => uncleanFlow(selecting && selected.size ? pages.filter((p) => selected.has(p.id)) : pages) }] : []),
    ...(b.kind === 'folder' ? [{ label: 'Nach Datum sortieren', icon: 'clock', onClick: async () => {
      const ids = [...pages].sort((x, y) => (x.created || 0) - (y.created || 0)).map((x) => x.id);
      await db.setOrder(b.id, ids); toast('Nach Datum sortiert'); render();
    } }] : []),
    'sep',
    { label: `${k?.label || 'Buch'} löschen`, icon: 'trash', danger: true, onClick: async () => {
      const ok = await confirmSheet(`„${b.title}“ löschen?`, `${plural(pages.length, 'Seite', 'Seiten')} werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.`);
      if (ok) { await db.deleteBook(b.id); pages.forEach((p) => dropThumb(p.id)); toast('Gelöscht'); go({ view: 'subject', subject: s }); }
    } },
  ])));
  if (pages.some((p) => p.kind !== 'blank' && !p.cleaned)) actions.push(btn('Säubern', 'auto', () => cleanFlow(pages)));
  if (pages.length) {
    actions.push(btn('Auswählen', 'select', () => setSelecting(!selecting)));
    actions.push(btn('Lesen', 'read', () => openBook(0)));
  }
  actions.push(btn('Importieren', 'import', (e) => menu(e.currentTarget, [
    { label: 'Fotos', icon: 'import', onClick: () => startScan(b.id, 'photos') },
    { label: 'PDF-Datei', icon: 'pdf', onClick: () => { pdfTarget = b.id; $('filePdf').click(); } },
  ])));
  actions.push(btn(b.kind === 'notebook' ? 'Neue Seite' : 'Neues Blatt', 'page', (e) => {
    if (b.kind === 'notebook') newSheet(b.paper || 'lined');
    else menu(e.currentTarget, Object.entries(PAPERS).map(([p, label]) => ({ label, icon: 'page', onClick: () => newSheet(p) })));
  }));
  if (isInbox && pages.length) actions.push(btn('Einsortieren', 'folder', () => go({ view: 'sort' })));
  actions.push(btn('Serien-Scan', 'camera', () => serialScan(b.id)));
  actions.push(btn('Scannen', 'camera', () => startScan(b.id, 'camera'), '.primary'));
  setHeader({
    back: isInbox ? { label: 'Bibliothek', go: () => go({ view: 'library' }) } : { label: s.name, go: () => go({ view: 'subject', subject: s }) },
    eyebrow: isInbox ? 'Noch nicht einsortiert' : `${k?.label || 'Buch'} · ${s.name}`,
    title: b.title,
    meta: plural(pages.length, 'Seite', 'Seiten') + (pages.some((p) => p.size) ? ' · ' + fmtBytes(pages.reduce((a, p) => a + (p.size || 0), 0)) : ''),
    actions,
  });

  const view = $('view');
  view.textContent = '';
  if (!pages.length) {
    view.append(h('section.empty', null,
      h('div.emptyart', { 'aria-hidden': 'true' }, h('span'), h('span'), h('span')),
      h('h2', { text: isInbox ? 'Der Eingang ist leer' : 'Noch keine Seiten' }),
      h('p', { text: b.kind === 'notebook' ? 'Tipp auf „Neue Seite“ und schreib mit dem Pencil los.' : 'Scanne die erste Seite oder importiere Fotos.' })));
    return;
  }
  const labels = [...new Map(pages.filter((p) => p.label).map((p) => [p.label.toLowerCase(), p])).values()];
  if (labelFilter && !labels.some((p) => p.label.toLowerCase() === labelFilter)) labelFilter = null;
  if (labels.length) {
    const bar = h('div.labelbar');
    bar.append(h('button.pchip' + (!labelFilter ? '.on' : ''), { text: 'Alle', on: { click: () => { labelFilter = null; renderBookGridOnly(); } } }));
    for (const p of labels.sort((x, y) => x.label.localeCompare(y.label, 'de'))) {
      const k = p.label.toLowerCase();
      bar.append(h('button.pchip' + (labelFilter === k ? '.on' : ''), { style: { '--c': LABEL_COLORS[p.labelColor] || LABEL_COLORS.grau }, on: { click: () => { labelFilter = labelFilter === k ? null : k; renderBookGridOnly(); } } }, h('i'), h('span', { text: p.label })));
    }
    view.append(bar);
  }
  const grid = h('div.grid');
  const byDate = (b.kind === 'folder' || isInbox) && pages.length > 3 && !labelFilter;
  let lastGroup = null;
  pages.forEach((p, i) => {
    if (labelFilter && (p.label || '').toLowerCase() !== labelFilter) return;
    if (byDate) { const g = dateGroup(p.created || 0); if (g !== lastGroup) { lastGroup = g; grid.append(h('h3.gridgroup', { text: g })); } }
    const img = h('img', { alt: `Seite ${i + 1}` });
    setThumb(img, p.id);
    const tile = h('button.tile' + (selected.has(p.id) ? '.picked' : ''), { 'data-id': p.id, on: { click: () => {
      if (selecting) { toggleSel(p.id); return; }
      openBook(i);
    } } },
      h('span.sheet', null, img, h('span.check', null, icon('select')), p.mark ? h('span.ribbon') : null,
        p.label ? h('span.ptag', { style: { '--c': LABEL_COLORS[p.labelColor] || LABEL_COLORS.grau }, text: p.label }) : null,
        h('span.plabel', { role: 'button', 'aria-label': 'Blatt beschriften', title: 'Beschriften', on: { click: (e) => { e.stopPropagation(); if (!selecting) labelFlow([p]); } } }, icon('edit'))),
      h('span.cap', null,
        h('b', { text: p.label ? `${i + 1} · ${p.label}` : p.mark ? `${i + 1} · ${p.mark}` : `Seite ${i + 1}` }),
        h('small', { text: (b.kind === 'folder' || isInbox ? fmtDay(p.created || 0) + ' · ' : '') + (p.kind === 'blank' ? (PAPERS[p.paper] || 'Blatt') : `Scan · ${kb(p.size)}`) + (p.strokes ? ' · beschriftet' : '') })));
    grid.append(tile);
  });
  view.append(grid);
  view.classList.toggle('selecting', selecting);
}

// ---------- Blätter beschriften (z. B. „Bruchrechnen“, „Test 1“), mit Farbe; oben in der Mappe danach filtern ----------
async function labelFlow(list) {
  if (!list.length) return;
  const first = list[0], known = [...new Set(pages.filter((p) => p.label).map((p) => p.label))].slice(0, 12);
  const res = await sheet(list.length > 1 ? `${list.length} Blätter beschriften` : 'Blatt beschriften', (body, close) => {
    let color = first.labelColor || 'blau';
    const input = h('input.field', { type: 'text', value: list.length === 1 ? first.label || '' : '', placeholder: 'z. B. Brüche, Test 1, Hausaufgabe', autocomplete: 'off', id: 'labelField', maxlength: 40 });
    const sw = h('div.labelcolors');
    const drawSw = () => { sw.textContent = ''; for (const [k, c] of Object.entries(LABEL_COLORS)) sw.append(h('button.lcol' + (k === color ? '.on' : ''), { style: { '--c': c }, 'aria-label': k, on: { click: () => { color = k; drawSw(); } } })); };
    drawSw();
    const submit = () => { const v = input.value.trim(); if (v) close({ label: v, color }); else input.focus(); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    body.append(h('label.fieldlabel', { for: 'labelField', text: 'Beschriftung' }), input);
    if (known.length) { const kn = h('div.labelknown'); for (const t of known) kn.append(h('button.pchip', { text: t, on: { click: () => { input.value = t; const q = pages.find((p) => p.label === t); if (q && q.labelColor) { color = q.labelColor; drawSw(); } } } })); body.append(kn); }
    body.append(h('p.fieldlabel', { text: 'Farbe' }), sw,
      h('div.dlgactions', null,
        list.some((p) => p.label) ? h('button.btn.danger', { text: 'Entfernen', on: { click: () => close('clear') } }) : null,
        h('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }),
        h('button.btn.primary', { text: 'Sichern', on: { click: submit } })));
  });
  if (!res) return;
  for (const p of list) {
    const patch = res === 'clear' ? { label: null, labelColor: null } : { label: res.label, labelColor: res.color };
    Object.assign(p, patch); await db.updatePage(p.id, patch);
  }
  toast(res === 'clear' ? 'Beschriftung entfernt' : 'Beschriftet');
  if (selecting) { const keep = new Set(selected); await renderBookGridOnly(); keep.forEach((id) => selected.add(id)); setSelecting(true); } else renderBookGridOnly();
}

// Nach Lesezeichen-Änderung im Leser die Kacheln still neu zeichnen
async function renderBookGridOnly() {
  const y = window.scrollY;
  await renderBook();
  window.scrollTo(0, y);
}

function openBook(i) {
  openReader(pages, i, { title: nav.book.title, onEdit: (p) => openEditor(p, { onClose: afterEdit }), onMarks: () => { if (nav.view === 'book') renderBookGridOnly(); } });
}

// Schnellnotiz: sofort ein leeres Blatt im Eingang (Papier wie beim letzten Mal)
async function quickNote() {
  let paper = 'grid';
  try { paper = localStorage.getItem('quickPaper') || 'grid'; } catch (e) { /* egal */ }
  nav = { view: 'library' };
  await newSheet(paper);
}

async function newSheet(paper) {
  try { localStorage.setItem('quickPaper', paper); } catch (e) { /* egal */ }
  const probe = { kind: 'blank', paper, width: 1000, height: 1414 };
  const thumb = await new Promise((r) => renderPage(probe, null, [], 260).toBlob(r, 'image/jpeg', 0.7));
  const page = await db.addBlankPage({ bookId: nav.book?.id || INBOX, paper, thumb });
  await render();
  openEditor(page, { onClose: afterEdit });
}

async function afterEdit(page) {
  if (page) dropThumb(page.id);
  else { for (const id of [...thumbUrls.keys()]) dropThumb(id); }
  await render();
  if (readerOpen() && nav.view === 'book') readerPages(pages);
}

// ---------- Auswählen, sortieren, verschieben ----------
function setSelecting(on) {
  selecting = on;
  if (!on) selected.clear();
  $('view').classList.toggle('selecting', on);
  $('view').querySelectorAll('.tile').forEach((t) => t.classList.toggle('picked', selected.has(t.dataset.id)));
  $('selbar').hidden = !on;
  document.body.classList.toggle('selmode', on);
  updateSel();
}
function toggleSel(id) {
  if (selected.has(id)) selected.delete(id); else selected.add(id);
  $('view').querySelectorAll('.tile').forEach((t) => t.classList.toggle('picked', selected.has(t.dataset.id)));
  updateSel();
}
function updateSel() {
  const n = selected.size;
  $('selCount').textContent = n ? plural(n, 'Seite', 'Seiten') + ' ausgewählt' : 'Seiten antippen';
  for (const id of ['selLeft', 'selRight', 'selMove', 'selDelete', 'selPdf', 'selClean', 'selLabel']) $(id).disabled = !n;
}
async function shift(d) {
  const ids = pages.map((p) => p.id);
  const order = d < 0 ? [...ids.keys()] : [...ids.keys()].reverse();
  for (const i of order) {
    const j = i + d;
    if (!selected.has(ids[i]) || j < 0 || j >= ids.length || selected.has(ids[j])) continue;
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  await db.setOrder(nav.book.id, ids);
  const keep = new Set(selected);
  await render();
  keep.forEach((id) => selected.add(id));
  setSelecting(true);
}
$('selLeft').addEventListener('click', () => shift(-1));
$('selRight').addEventListener('click', () => shift(1));
$('selDone').addEventListener('click', () => setSelecting(false));
$('selLabel').addEventListener('click', () => labelFlow(pages.filter((p) => selected.has(p.id))));
$('selPdf').addEventListener('click', () => pdfExportFlow(pages, nav.book.title));
$('selClean').addEventListener('click', () => cleanFlow(pages.filter((p) => selected.has(p.id))));
$('selDelete').addEventListener('click', async () => {
  const n = selected.size;
  const ok = await confirmSheet(`${plural(n, 'Seite', 'Seiten')} löschen?`, 'Die Seiten werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.');
  if (!ok) return;
  for (const id of selected) { await db.deletePage(id); dropThumb(id); }
  const rest = pages.filter((p) => !selected.has(p.id)).map((p) => p.id);
  await db.setOrder(nav.book.id, rest);
  toast(plural(n, 'Seite', 'Seiten') + ' gelöscht');
  render();
});
$('selMove').addEventListener('click', async () => {
  const [subjects, books] = await Promise.all([db.listSubjects(), db.listAllBooks()]);
  const target = await sheet('Verschieben nach …', (body, close) => {
    const list = h('div.targets');
    if (nav.book.id !== INBOX) list.append(h('button.target', { on: { click: () => close({ id: INBOX, title: 'Eingang' }) } }, icon('inbox'), h('span', { text: 'Eingang' })));
    for (const s of subjects) {
      const sb = books.filter((b) => b.subjectId === s.id);
      list.append(h('p.targethead', { style: { '--c': s.color } }, h('i'), h('span', { text: s.name })));
      if (!sb.length) list.append(h('p.targetnone', { text: 'Noch keine Bücher' }));
      for (const b of sb) {
        list.append(h('button.target' + (b.id === nav.book.id ? '.current' : ''), { disabled: b.id === nav.book.id, on: { click: () => close(b) } },
          icon(KINDS[b.kind]?.icon || 'book'), h('span', { text: b.title })));
      }
    }
    if (!subjects.length) list.append(h('p.targetnone', { text: 'Leg zuerst in der Bibliothek ein Fach und ein Buch an.' }));
    body.append(list);
  });
  if (!target) return;
  const n = selected.size;
  await db.movePages([...selected].filter((id) => pages.some((p) => p.id === id)), target.id);
  toast(`${plural(n, 'Seite', 'Seiten')} nach „${target.title}“ verschoben`);
  render();
});

// ---------- Suche ----------
async function searchFlow() {
  const [subjects, books, all, decks, cards, hw] = await Promise.all([db.listSubjects(), db.listAllBooks(), db.listAllPages(), db.listDecks(), db.listCards(), db.listHomework()]);
  const sub = new Map(subjects.map((s) => [s.id, s]));
  const bookMap = new Map(books.map((b) => [b.id, b]));
  const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const feats = features(featureActs(!!((await vplanCfg()) || {}).url));
  await sheet('Suchen', (body, close) => {
    const input = h('input.field', { type: 'search', placeholder: 'Funktion, Fach, Buch, Wort auf einer Seite …', id: 'searchField', autocomplete: 'off' });
    const list = h('div.targets.results');
    const show = () => {
      const q = norm(input.value.trim());
      list.textContent = '';
      for (const f of matchFeatures(feats, q).slice(0, 8)) {
        list.append(h('button.target.feat', { on: { click: () => { close(true); f.run(); } } },
          icon(f.ic), h('span', { text: f.name }), h('small', { text: f.game ? 'Spiel' : 'Funktion · ' + f.area })));
      }
      const hitsS = subjects.filter((s) => !q || norm(s.name).includes(q));
      const hitsB = books.filter((b) => q && (norm(b.title).includes(q) || norm(sub.get(b.subjectId)?.name || '').includes(q)));
      for (const s of hitsS) {
        list.append(h('button.target', { on: { click: () => { close(true); go({ view: 'subject', subject: s }); } } },
          h('i.dot', { style: { '--c': s.color } }), h('span', { text: s.name }), h('small', { text: 'Fach' })));
      }
      for (const b of hitsB) {
        const s = sub.get(b.subjectId);
        const n = all.filter((p) => p.bookId === b.id).length;
        list.append(h('button.target', { on: { click: () => { close(true); go({ view: 'book', book: b, subject: s }); } } },
          icon(KINDS[b.kind]?.icon || 'book'), h('span', { text: b.title }), h('small', { text: `${s ? s.name + ' · ' : ''}${plural(n, 'Seite', 'Seiten')}` })));
      }
      if (q) {
        // Lesezeichen
        for (const p of all.filter((x) => x.mark && norm(x.mark).includes(q)).slice(0, 20)) {
          const b = bookMap.get(p.bookId); if (!b) continue;
          const s = sub.get(b.subjectId);
          list.append(h('button.target', { on: { click: async () => {
            close(true); nav = { view: 'book', book: b, subject: s }; await render();
            const i = pages.findIndex((x) => x.id === p.id); if (i >= 0) openBook(i);
          } } }, icon('bookmark'), h('span', { text: p.mark }), h('small', { text: `${b.title} · S. ${p.index + 1}` })));
        }
        // Beschriftungen von Blättern
        for (const p of all.filter((x) => x.label && norm(x.label).includes(q)).slice(0, 20)) {
          const b = p.bookId === INBOX ? { id: INBOX, title: 'Eingang', kind: 'inbox' } : bookMap.get(p.bookId); if (!b) continue;
          const s = sub.get(b.subjectId);
          list.append(h('button.target', { on: { click: async () => {
            close(true); nav = { view: 'book', book: b, subject: s }; labelFilter = null; await render();
            const i = pages.findIndex((x) => x.id === p.id); if (i >= 0) openBook(i);
          } } }, icon('edit'), h('span', { text: p.label }), h('small', { text: `Beschriftung · ${b.title} · S. ${p.index + 1}` })));
        }
        // Text auf Seiten (Texterkennung und Textfelder)
        let nText = 0;
        for (const p of all) {
          if (nText >= 30) break;
          const src = [p.tags, p.ocr, p.textBoxes, p.aiText].filter(Boolean).join('\n');
          if (!src || !norm(src).includes(q)) continue;
          const b = p.bookId === INBOX ? { id: INBOX, title: 'Eingang', kind: 'inbox' } : bookMap.get(p.bookId); if (!b) continue;
          const s = sub.get(b.subjectId);
          nText++;
          list.append(h('button.target', { on: { click: async () => {
            close(true); nav = b.id === INBOX ? { view: 'book', book: b } : { view: 'book', book: b, subject: s }; await render();
            const i = pages.findIndex((x) => x.id === p.id); if (i >= 0) openBook(i);
          } } }, icon('page'), h('span.snip', { text: snippet(src, q, norm) }), h('small', { text: `${b.title} · S. ${p.index + 1}` })));
        }
        // Handschrift (unsicher erkannt, unscharf gesucht)
        let nInk = 0;
        for (const p of all) {
          if (nInk >= 20) break;
          if (!p.ink) continue;
          const already = [p.tags, p.ocr, p.textBoxes, p.aiText].filter(Boolean).join('\n');
          if (already && norm(already).includes(q)) continue;
          const w = fuzzyFind(p.ink, q, norm); if (!w) continue;
          const b = p.bookId === INBOX ? { id: INBOX, title: 'Eingang', kind: 'inbox' } : bookMap.get(p.bookId); if (!b) continue;
          const s = sub.get(b.subjectId);
          nInk++;
          list.append(h('button.target', { on: { click: async () => {
            close(true); nav = b.id === INBOX ? { view: 'book', book: b } : { view: 'book', book: b, subject: s }; await render();
            const i = pages.findIndex((x) => x.id === p.id); if (i >= 0) openBook(i);
          } } }, icon('pen'), h('span.snip', { text: `„${w}“` }), h('small', { text: `Handschrift, unsicher · ${b.title} · S. ${p.index + 1}` })));
        }
        // Kartenstapel und Vokabeln
        const deckHits = new Map();
        for (const d of decks) if (norm(d.title).includes(q)) deckHits.set(d.id, null);
        for (const c of cards) if (!deckHits.has(c.deckId) && (norm(c.front).includes(q) || norm(c.back).includes(q))) deckHits.set(c.deckId, c);
        for (const [id, c] of [...deckHits].slice(0, 20)) {
          const d = decks.find((x) => x.id === id); if (!d) continue;
          const s = sub.get(d.subjectId); if (!s) continue;
          list.append(h('button.target', { on: { click: () => { close(true); go({ view: 'deck', deck: d, subject: s }); } } },
            icon('cards'), h('span', { text: c ? `${c.front} – ${c.back}` : d.title }), h('small', { text: c ? d.title : `Lernkarten · ${s.name}` })));
        }
        // Hausaufgaben
        for (const x of hw.filter((y) => norm(y.text).includes(q)).slice(0, 20)) {
          const s = sub.get(x.subjectId); if (!s) continue;
          list.append(h('button.target', { on: { click: () => { close(true); go({ view: 'subject', subject: s }); } } },
            icon('homework'), h('span', { text: x.text }), h('small', { text: `${s.name}${x.done ? ' · erledigt' : ''}` })));
        }
      }
      if (!list.children.length) list.append(h('p.targetnone', { text: q ? 'Nichts gefunden.' : 'Noch keine Fächer.' }));
    };
    input.addEventListener('input', show);
    // Handschrift lesen (Versuch)
    const inkBar = h('div.inkbar');
    const drawInkBar = () => {
      const withInk = all.filter(hasInk), todo = withInk.filter(needsInk);
      inkBar.hidden = !withInk.length;
      if (!withInk.length) return;
      const artifact = !!document.documentElement.dataset.artifact;
      const btn = h('button.btn.small', { disabled: artifact || !todo.length, on: { click: async () => {
        let stop = false;
        const msg = h('small', { text: 'Texterkennung wird geladen …' });
        const cancel = h('button.btn.small', { text: 'Abbrechen', on: { click: () => { stop = true; cancel.disabled = true; msg.textContent = 'Wird nach dieser Seite beendet …'; } } });
        inkBar.replaceChildren(h('div.inkinfo', null, h('b', { text: 'Handschrift wird gelesen' }), msg), h('span.inkspin', { 'aria-hidden': 'true' }), cancel);
        try {
          const { drawStroke } = await import('./paper.js');
          const n = await readInk(todo, drawStroke, (t) => { if (!stop) msg.textContent = t; }, () => stop);
          const found = todo.filter((p) => p.ink).length;
          toast(`${plural(n, 'Seite', 'Seiten')} gelesen, auf ${found} davon wurden Wörter erkannt.`, 4000);
        } catch (err) { toast('Handschrift lesen fehlgeschlagen: ' + err.message, 5000); }
        finally { drawInkBar(); show(); }
      } } }, icon('pen'), h('span', { text: todo.length ? `Handschrift lesen (${todo.length})` : 'Alles gelesen' }));
      inkBar.replaceChildren(
        h('div.inkinfo', null,
          h('b', { text: 'Handschrift suchen' }),
          h('small', { text: artifact
            ? 'Geht nur in der eigenen App unter brastib.github.io/lernen-macht-spa-, nicht in dieser Testversion.'
            : 'Ein Versuch: Saubere Druckbuchstaben klappen oft, Schreibschrift kaum. Sicher findest du Seiten über Stichworte (im Editor unter „Teilen“).' })),
        btn);
    };
    drawInkBar();
    body.append(input, list, inkBar);
    show();
  });
}

// ---------- Texterkennung ----------
async function ocrFlow(list) {
  if (document.documentElement.dataset.artifact) {
    toast('Texterkennung geht nur in der eigenen App unter brastib.github.io/lernen-macht-spa-, nicht in dieser Testversion.', 5000);
    return;
  }
  const todo = list.filter(needsOcr);
  if (!todo.length) { toast(list.some((p) => p.kind !== 'blank') ? 'Text ist schon erkannt' : 'Keine Scans oder PDF-Seiten'); return; }
  const ok = await confirmSheet('Text erkennen?', `${plural(todo.length, 'Seite wird', 'Seiten werden')} gelesen, damit die Suche Wörter darauf findet. Das dauert etwa 5 bis 15 Sekunden pro Seite und läuft nur auf diesem Gerät. Gedruckter Text klappt gut, Handschrift kaum.`, 'Starten', false);
  if (!ok) return;
  let stop = false;
  busy(true, 'Texterkennung wird geladen …');
  const cancel = h('button.btn.ghost.busystop', { text: 'Abbrechen', on: { click: () => { stop = true; cancel.disabled = true; $('busyText').textContent = 'Wird nach dieser Seite beendet …'; } } });
  $('busy').append(cancel);
  try {
    const n = await ocrPages(todo, (t) => { if (!stop) $('busyText').textContent = t; }, () => stop);
    toast(`Text auf ${plural(n, 'Seite', 'Seiten')} erkannt. Die Suche findet ihn jetzt.`, 3500);
  } catch (err) {
    toast('Texterkennung fehlgeschlagen: ' + err.message, 5000);
  } finally {
    cancel.remove();
    busy(false);
  }
}

// ---------- Seiten säubern ----------
async function cleanFlow(list) {
  const todo = list.filter((p) => p.kind !== 'blank' && !p.cleaned);
  if (!todo.length) { toast('Diese Seiten sind schon gesäubert.'); return; }
  const ok = await confirmSheet('Seiten säubern?', `${plural(todo.length, 'Seite wird', 'Seiten werden')} verbessert: Schatten weg, Papier weiß, Schrift schärfer, schiefe Seiten gerade. Das Original bleibt gespeichert, du kannst es jederzeit zurückholen.`, 'Säubern', false);
  if (!ok) return;
  const { cleanCanvas, compress, makeThumb } = await import('./scanner.js');
  const { blobToImage } = await import('./paper.js');
  let stop = false, n = 0;
  busy(true, 'Seiten werden gesäubert …');
  const cancel = h('button.btn.ghost.busystop', { text: 'Abbrechen', on: { click: () => { stop = true; cancel.disabled = true; } } });
  $('busy').append(cancel);
  try {
    for (const p of todo) {
      if (stop) break;
      $('busyText').textContent = `Seite ${n + 1} von ${todo.length} wird gesäubert …`;
      const blob = await db.getImage(p.id); if (!blob) continue;
      const img = await blobToImage(blob);
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      // Beschriftete Seiten nicht drehen, sonst passen die Striche nicht mehr
      const out = cleanCanvas(c, { straighten: !p.strokes });
      const { blob: nb } = await compress(out);
      const th = await makeThumb(out);
      await db.replaceImage(p.id, nb, th, { keepOrig: true, cleaned: true });
      dropThumb(p.id);
      n++;
      await new Promise((r) => setTimeout(r, 0));
    }
    toast(`${plural(n, 'Seite', 'Seiten')} gesäubert.`, 3000);
  } catch (err) { toast('Säubern fehlgeschlagen: ' + err.message, 5000); }
  finally { cancel.remove(); busy(false); render(); }
}
async function uncleanFlow(list) {
  const todo = list.filter((p) => p.cleaned);
  if (!todo.length) return;
  const ok = await confirmSheet('Originale zurückholen?', `${plural(todo.length, 'Seite bekommt', 'Seiten bekommen')} wieder das ursprüngliche Bild.`, 'Zurückholen', false);
  if (!ok) return;
  const { makeThumb } = await import('./scanner.js');
  const { blobToImage } = await import('./paper.js');
  busy(true, 'Originale werden zurückgeholt …');
  let n = 0;
  try {
    for (const p of todo) {
      const orig = await db.getOrig(p.id); if (!orig) continue;
      const img = await blobToImage(orig);
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
      await db.replaceImage(p.id, orig, await makeThumb(c), { cleaned: false });
      await db.dropOrig(p.id);
      dropThumb(p.id); n++;
    }
    toast(`${plural(n, 'Original', 'Originale')} zurückgeholt.`, 3000);
  } finally { busy(false); render(); }
}

// ---------- PDF ----------
let pdfTarget = INBOX;
$('filePdf').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  const fix = await sheet('PDF verbessern?', (body, close) => body.append(
    h('p.dlgtext', { text: 'Soll ich die Seiten scharf machen, schiefe Seiten gerade drehen und das Papier weiß machen? Das Original bleibt gespeichert. Du kannst es später zurückholen.' }),
    h('div.dlgactions', null,
      h('button.btn', { text: 'Nein, so lassen', on: { click: () => close('no') } }),
      h('button.btn.primary', { text: 'Ja, verbessern', on: { click: () => close('yes') } }))));
  if (!fix) return;
  busy(true, 'PDF wird geöffnet …');
  try {
    const added = await importPdf(f, pdfTarget, (i, n) => { $('busyText').textContent = `PDF wird ${fix === 'yes' ? 'übernommen und verbessert' : 'übernommen'} … Seite ${i} von ${n}`; }, { clean: fix === 'yes' ? 'all' : 'none' });
    busy(false);
    toast(`${plural(added.length, 'Seite', 'Seiten')} aus „${f.name}“ übernommen` + (added.cleaned ? `, ${added.cleaned === added.length ? 'alle' : added.cleaned} gesäubert` : ''), 3500);
    render();
  } catch (err) {
    busy(false);
    toast('PDF konnte nicht geöffnet werden: ' + err.message, 5000);
  }
});

async function pdfExportFlow(list, title) {
  const chosen = selecting && selected.size ? list.filter((p) => selected.has(p.id)) : list;
  if (!chosen.length) { toast('Keine Seiten'); return; }
  busy(true, 'PDF wird erstellt …');
  try {
    const blob = await exportPdf(chosen, (i, n) => { $('busyText').textContent = `PDF wird erstellt … Seite ${i} von ${n}`; });
    busy(false);
    const name = `${title.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Seiten'}.pdf`;
    if (await shareReady('PDF ist bereit', name, blob)) toast(`PDF mit ${plural(chosen.length, 'Seite', 'Seiten')} · ${fmtBytes(blob.size)}`);
  } catch (err) {
    busy(false);
    toast('PDF fehlgeschlagen: ' + err.message, 5000);
  }
}

// ---------- Sicherung ----------
$('fileBackup').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  const ok = await confirmSheet('Sicherung laden?', `„${f.name}“ wird eingespielt. Gleiche Seiten werden überschrieben, alles andere bleibt erhalten. Spielstände, Rekorde und Einstellungen aus der Sicherung ersetzen die jetzigen.`, 'Laden', false);
  if (!ok) return;
  busy(true, 'Sicherung wird geladen …');
  try {
    const r = await db.importAll(JSON.parse(await f.text()));
    for (const id of [...thumbUrls.keys()]) dropThumb(id);
    busy(false);
    const voll = r.local.fehlt ? ` Achtung: ${r.local.fehlt} Spielstand-Einträge passten nicht in den Speicher.` : '';
    toast(`Geladen: ${plural(r.subjects, 'Fach', 'Fächer')}, ${plural(r.pages, 'Seite', 'Seiten')}, ${plural(r.cards, 'Karte', 'Karten')}.${voll}`, 4000);
    go({ view: 'library' });
    // Neu starten, damit Spielstände und Einstellungen aus der Sicherung gelten
    if (r.local.ok) setTimeout(() => location.reload(), voll ? 4000 : 1500);
  } catch (err) {
    busy(false);
    toast('Laden fehlgeschlagen: ' + err.message, 5000);
  }
});

// ---------- Arbeitsblatt: scannen und gleich ausfüllen ----------
let worksheetPending = false;
function worksheetScan() {
  worksheetPending = true;
  toast('Arbeitsblatt fotografieren. Danach öffnet es sich direkt zum Ausfüllen.', 3500);
  startScan(INBOX, 'camera');
}
// ---------- Serien-Scan (Kamera bleibt offen, löst selbst aus) ----------
async function serialScan(bookId) {
  (await import('./serial.js')).startSerialScan(bookId, { onDone: () => render() });
}
async function serialFromLibrary() {
  (await import('./serial.js')).pickBookAndStart((bookId) => (bookId === INBOX ? render() : db.getBook(bookId).then(openBookById)));
}
async function openBookById(b) {
  const s = b && (await db.listSubjects()).find((x) => x.id === b.subjectId);
  if (!b || !s) return render();
  go({ view: 'book', book: b, subject: s });
}

// ---------- Scannen fertig ----------
setOnSaved(async (bookId) => {
  if (worksheetPending) {
    worksheetPending = false;
    const list = (await db.listPages(bookId)).sort((a, b) => (b.created || 0) - (a.created || 0) || b.index - a.index);
    if (list[0]) { openEditor(list[0], { onClose: () => render() }); return; }
  }
  if (nav.view === 'book' && nav.book.id === bookId) await render();
  else if (nav.view === 'library') await render();
});

// Tastatur: / oder Strg+K öffnet die Suche
document.addEventListener('keydown', (e) => {
  const kurz = (e.key === '/' && !e.ctrlKey && !e.metaKey) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey));
  if (!kurz || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable) return;
  if (document.querySelector('.dlgscrim, .gamefx, .planefx, .grubenfx, .joelfx, .screen:not([hidden]), .bbpanel.on')) return;
  e.preventDefault(); searchFlow();
});

// ---------- Start ----------
// Offline-Modus nur in der eigenen Web-App-Version (im Claude-Artefakt nicht möglich)
if ('serviceWorker' in navigator && !document.documentElement.dataset.artifact) {
  try {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      // Beim Öffnen und beim Zurückkehren in die App nach einer neuen Version suchen
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      reg.update().catch(() => {});
    }).catch((e) => console.warn('Service Worker:', e));
    // Neue Version ist aktiv: einmal neu laden, damit alle Dateien neu sind (nicht mitten im Schreiben)
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      const busyNow = document.querySelector('.dlgscrim') || !$('editor')?.hidden || document.body.classList.contains('coding');
      if (busyNow) toast('Neue Version da. Beim nächsten Öffnen ist sie aktiv.', 4000);
      else location.reload();
    });
  } catch (e) { /* egal */ }
}
db.askPersistent();
// Vertretungsplan-Einrichtung war offen, als die App weg war (z. B. zum Kopieren)? Dann wieder öffnen.
Promise.resolve(render()).then(() => ersterStart(db)).then(() => resumeVplanSetup(render)).catch(() => {});
// Erinnerungen prüfen, solange die App offen ist (Hinweis + Mitteilung, falls erlaubt)
focusWatch();
applyTheme();
joelStart();
initAutocorrect();
prefetchDicts();
// Ordnungs-Helfer: kurzer Überblick beim ersten Öffnen am Tag und abends (nur auf der Startseite)
bootCheckin({ go, saveFile, render: () => { if (nav.view === 'library') render(); }, busy: () => nav.view !== 'library' });
startReminderWatch(() => {
  if ((nav.view === 'library' || nav.view === 'reminders') && !document.querySelector('.dlgscrim')) render();
});

// Spielezentrale: wer schon ein Online-Profil hat, ist im Hintergrund erreichbar (Einladungen)
try { if (localStorage.getItem('zMe')) setTimeout(() => import('./zentrale.js').then((m) => m.bootOnline()).catch(() => {}), 2500); } catch (e) { /* egal */ }

// für Tests
window.__lernapp = { db, detectPage, defaultCorners, openEditor, nav: () => nav };

// Big Boy (Chat-Helfer)
import('./bigboy.js').then((m) => m.initBigBoy({
  go, nav: () => nav, render,
  features: async () => features(featureActs(!!((await vplanCfg()) || {}).url)),
  openBookAt: async (book, subject, page) => {
    if (!document.getElementById('editor').hidden) { toast('Schließ zuerst das Blatt, dann öffne ich es.'); return; }
    nav = { view: 'book', book, subject }; await render();
    const i = page ? pages.findIndex((p) => p.id === page.id) : 0;
    openBook(Math.max(0, i));
  },
})).catch(() => {});
