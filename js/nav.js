// Navigation: Bereiche (Leiste links bzw. unten), Schnellzugriff und Liste aller Funktionen für die Suche.
import { h, icon, sheet } from './ui.js';
import { TABS as KIT_TABS } from './kit.js';
import { COURSES } from './courses.js';
import { SPIELE, KATEGORIEN } from './katalog.js';

const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// ---------- Bereiche ----------
export const AREAS = [
  ['heute', 'Heute', 'clock'],
  ['faecher', 'Lernen', 'book'],
  ['planer', 'Planer', 'grid'],
  ['werkzeuge', 'Werkzeuge', 'calc'],
  ['spiele', 'Spiele', 'game'],
];
export const homeTab = () => { const t = store.get('homeTab', 'heute'); return AREAS.some((a) => a[0] === t) ? t : 'heute'; };
export const setHomeTab = (k) => store.set('homeTab', k);
export const areaName = (k = homeTab()) => AREAS.find((a) => a[0] === k)[1];
// In welchen Bereich gehört eine Ansicht? (damit die Leiste auch auf Unterseiten stimmt)
const VIEW_AREA = { dev: 'faecher', subject: 'faecher', book: 'faecher', deck: 'faecher', sort: 'faecher', timetable: 'planer', exams: 'planer', plan: 'planer', talks: 'planer', talk: 'planer', grades: 'planer', gradesubj: 'planer', reminders: 'planer', messages: 'planer', kit: 'werkzeuge', code: 'werkzeuge', zentrale: 'spiele', settings: 'settings' };
export const viewArea = (view) => VIEW_AREA[view] || homeTab();

let leiste = null;
export function drawNav(view, { onArea, onSearch, onSettings }) {
  const cur = viewArea(view);
  if (!leiste) {
    leiste = document.getElementById('nav');
    const knopf = (k, l, ic, fn, cls = '') => h('button.navb' + cls, { 'data-k': k, title: l, on: { click: fn } }, h('span.navic', null, icon(ic)), h('span.navl', { text: l }));
    leiste.append(h('div.navbrand', { 'aria-hidden': 'true' }, h('i'), h('b', { text: 'Lern-App' })),
      h('div.navmain', null, ...AREAS.map(([k, l, ic]) => knopf(k, l, ic, () => onArea(k)))),
      h('div.navfoot', null, knopf('search', 'Suchen', 'search', onSearch, '.navx'), knopf('settings', 'Einstellungen', 'sliders', onSettings, '.navx')));
  }
  for (const b of leiste.querySelectorAll('.navb')) {
    const on = b.dataset.k === cur;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
}
export function navBadge(k, n) {
  const b = document.querySelector(`#nav .navb[data-k="${k}"] .navic`); if (!b) return;
  b.querySelector('em')?.remove();
  if (n) b.append(h('em', { text: n > 99 ? '99+' : String(n) }));
}

// ---------- Alle Funktionen (für Suche und Schnellzugriff) ----------
// a: { go, scan, note, worksheet, addSubject, backup, theme, ai, search, sphOn }
export function features(a) {
  const f = [
    { id: 'scan', area: 'Lernen', name: 'Scannen', ic: 'camera', kw: 'kamera foto buch seite einscannen', run: a.scan },
    { id: 'serial', area: 'Lernen', name: 'Serien-Scan (ganzes Kapitel)', ic: 'camera', kw: 'kapitel buch viele seiten automatisch doppelseite umblaettern', run: a.serial },
    { id: 'note', area: 'Lernen', name: 'Notiz', ic: 'pen', kw: 'schreiben pencil blatt heft', run: a.note },
    { id: 'worksheet', area: 'Lernen', name: 'Arbeitsblatt ausfüllen', ic: 'page', kw: 'scannen ausfuellen luecken', run: a.worksheet },
    { id: 'subject', area: 'Lernen', name: 'Fach anlegen', ic: 'plus', kw: 'neues fach hinzufuegen', run: a.addSubject },
    { id: 'sort', area: 'Lernen', name: 'Eingang einsortieren', ic: 'inbox', kw: 'sortieren eingang seiten', run: () => a.go({ view: 'sort' }) },
    { id: 'faecher', area: 'Lernen', name: 'Lernen', ic: 'book', kw: 'faecher buecher hefte mappen bibliothek', run: () => a.tab('faecher') },
    { id: 'vocabscan', area: 'Lernen', name: 'Vokabeln aus Scan', ic: 'camera', kw: 'vokabeln scannen buch seite herausholen markieren lernkarten englisch', run: () => import('./vocabscan.js').then((m) => m.startVocab({ onDone: () => {} })) },
    { id: 'cards', area: 'Lernen', name: 'Lernkarten', ic: 'cards', kw: 'vokabeln karteikarten lernen', run: () => a.tab('heute') },
    { id: 'quiz', area: 'Lernen', name: 'Quiz allein', ic: 'cards', kw: 'ueben arbeit test fragen', run: () => import('./quiz.js').then((m) => m.quizSolo()) },
    { id: 'timetable', area: 'Planer', name: 'Stundenplan', ic: 'grid', kw: 'stunden raum zeiten vertretung', run: () => a.go({ view: 'timetable' }) },
    { id: 'exams', area: 'Planer', name: 'Arbeiten', ic: 'bookmark', kw: 'klassenarbeit praesentation test termin', run: () => a.go({ view: 'exams' }) },
    { id: 'talks', area: 'Planer', name: 'Präsentations-Trainer', ic: 'speak', kw: 'praesentation referat vortrag stichworte karteikarten ablesen smartboard zeit timer', run: () => a.go({ view: 'talks' }) },
    { id: 'grades', area: 'Planer', name: 'Noten', ic: 'homework', kw: 'schnitt zeugnis notenrechner', run: () => a.go({ view: 'grades' }) },
    { id: 'reminders', area: 'Planer', name: 'Erinnerungen', ic: 'clock', kw: 'wecker termin nicht vergessen', run: () => a.go({ view: 'reminders' }) },
    a.sphOn ? { id: 'messages', area: 'Planer', name: 'Nachrichten', ic: 'inbox', kw: 'schulportal post', run: () => a.go({ view: 'messages' }) } : null,
    ...KIT_TABS.map(([k, l, ic, sub]) => ({ id: 'kit-' + k, area: 'Werkzeuge', name: l, ic, kw: sub + (k === 'dict' ? ' duden nachschlagen rechtschreibung silben synonyme vokabel übersetzen' : ''), run: () => { if (k === 'dict') { try { localStorage.setItem('dictMode', '"look"'); } catch (e) { /* egal */ } } a.go({ view: 'kit', tab: k }); } })),
    { id: 'alkane', area: 'Werkzeuge', name: 'Alkane benennen', ic: 'atom', kw: 'chemie iupac nomenklatur verzweigt methyl ethyl kette organik', run: () => { try { localStorage.setItem('chemSec', 'alk'); } catch (e) { /* egal */ } a.go({ view: 'kit', tab: 'chem' }); } },
    { id: 'dictcheck', area: 'Werkzeuge', name: 'Text prüfen', ic: 'search', kw: 'rechtschreibung fehler duden deutsch englisch spelling korrektur', run: () => { try { localStorage.setItem('dictMode', '"check"'); } catch (e) { /* egal */ } a.go({ view: 'kit', tab: 'dict' }); } },
    { id: 'autocorrect', area: 'Einstellungen', name: 'Autokorrektur', ic: 'check', kw: 'rechtschreibung korrektur ausschalten einschalten deutsch englisch duden', run: () => { try { localStorage.setItem('dictMode', '"set"'); } catch (e) { /* egal */ } a.go({ view: 'kit', tab: 'dict' }); } },
    { id: 'fehler', area: 'Lernen', name: 'Fehler aus Arbeiten', ic: 'pen', kw: 'fehlertraining klassenarbeit verbesserung fehler wiederholen ka berichtigung', run: () => import('./fehler.js').then((m) => m.openFehler()) },
    ...COURSES.map((c) => ({ id: 'course-' + c.id, area: 'Lernen', name: c.name, ic: c.ic, kw: c.kw + ' kurs', run: c.open })),
    { id: 'dev', area: 'Lernen', name: 'Dev-Schule', ic: 'code', kw: 'programmieren lernen c# csharp entwickler developer unity coden kurs ausbildung duolingo roboter mine boss puzzle detektiv spiele studio engine malen 2d spicker sandbox', run: () => a.go({ view: 'dev' }) },
    { id: 'code', area: 'Werkzeuge', name: 'Programmieren', ic: 'code', kw: 'code python lua web c# csharp', run: () => a.go({ view: 'code' }) },
    { id: 'zentrale', area: 'Spiele', name: 'Spielezentrale online', ic: 'user', kw: 'online freunde lobby spielersuche rangliste scoreboard profil', run: () => a.go({ view: 'zentrale' }) },
    { id: 'games', area: 'Spiele', name: 'Alle Spiele', ic: 'game', kw: 'games alle spiele spielen pause turnier', run: () => a.tab('spiele') },
    { id: 'backup', area: 'Einstellungen', name: 'Sicherung', ic: 'save', kw: 'backup speichern wiederherstellen', run: a.backup },
    { id: 'settings', area: 'Einstellungen', name: 'Einstellungen', ic: 'sliders', kw: 'optionen geraet version', run: () => a.go({ view: 'settings' }) },
    { id: 'theme', area: 'Einstellungen', name: 'Darstellung', ic: 'moon', kw: 'hell dunkel dark mode', run: a.theme },
    { id: 'ai', area: 'Einstellungen', name: 'Lokale KI', ic: 'bolt', kw: 'ki lernkarten automatisch', run: a.ai },
  ].filter(Boolean);
  const kat = Object.fromEntries(KATEGORIEN.map((k) => [k[0], k[1]]));
  for (const s of SPIELE) f.push({ id: 'game-' + s.name, area: 'Spiele', name: s.name, ic: s.icon, kw: `${s.sub} ${kat[s.kat] || ''} ${s.arten.map((x) => x.label).join(' ')}`, game: true, run: () => a.spiel(s.id) });
  return f;
}
export function matchFeatures(list, q) {
  const n = norm(q).trim();
  if (!n) return [];
  const words = n.split(/\s+/);
  return list.map((f) => {
    const nm = norm(f.name), all = nm + ' ' + norm(f.kw) + ' ' + norm(f.area);
    if (!words.every((w) => all.includes(w))) return null;
    return { f, score: nm.startsWith(n) ? 0 : nm.includes(n) ? 1 : 2 };
  }).filter(Boolean).sort((x, y) => x.score - y.score || (x.f.game ? 1 : 0) - (y.f.game ? 1 : 0)).map((x) => x.f);
}

// ---------- Schnellzugriff ----------
const QUICK_DEFAULT = ['scan', 'note', 'timetable', 'grades', 'kit-calc', 'games'];
export function quickRow(list, onChange) {
  const byId = new Map(list.map((f) => [f.id, f]));
  const ids = store.get('quick', QUICK_DEFAULT).filter((id) => byId.has(id));
  const grid = h('div.qgrid');
  for (const id of ids) {
    const f = byId.get(id);
    grid.append(h('button.qtile', { on: { click: () => f.run() } }, h('span.qic', null, icon(f.ic)), h('span.qname', { text: f.name })));
  }
  grid.append(h('button.qtile.qedit-btn', { 'aria-label': 'Schnellzugriff anpassen', title: 'Schnellzugriff anpassen', on: { click: async () => { if (await quickEditor(list)) onChange(); } } }, h('span.qic', null, icon('sliders')), h('span.qname', { text: 'Anpassen' })));
  return h('section.quick', { 'aria-label': 'Schnellzugriff' }, grid);
}
const QUICK_MAX = 8;
function quickEditor(list) {
  let ids = store.get('quick', QUICK_DEFAULT).filter((id) => list.some((f) => f.id === id));
  return sheet('Schnellzugriff anpassen', (body, close) => {
    const info = h('p.dlgtext');
    const wrap = h('div.qedit');
    const draw = () => {
      info.textContent = `Bis zu ${QUICK_MAX} Funktionen anheften. Ausgewählt: ${ids.length}. Die Reihenfolge folgt deinem Antippen.`;
      wrap.textContent = '';
      const groups = [...new Set(list.filter((f) => !f.game).map((f) => f.area)), 'Spiele (einzeln)'];
      for (const g of groups) {
        const items = g === 'Spiele (einzeln)' ? list.filter((f) => f.game) : list.filter((f) => f.area === g && !f.game);
        wrap.append(h('h4.qegroup', { text: g }), h('div.qechips', null, ...items.map((f) => {
          const on = ids.includes(f.id);
          return h('button.qechip' + (on ? '.on' : ''), { 'aria-pressed': on ? 'true' : 'false', on: { click: () => {
            if (on) ids = ids.filter((x) => x !== f.id);
            else if (ids.length < QUICK_MAX) ids.push(f.id);
            draw();
          } } }, icon(on ? 'check' : f.ic), h('span', { text: f.name }));
        })));
      }
    };
    draw();
    body.append(info, wrap, h('div.dlgactions', null,
      h('button.btn', { text: 'Standard', on: { click: () => { ids = [...QUICK_DEFAULT]; draw(); } } }),
      h('button.btn.primary', { text: 'Fertig', on: { click: () => { store.set('quick', ids); close(true); } } })));
  }, { wide: true });
}
