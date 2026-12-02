// Ordnungs-Helfer („Kurz-Check“): beim ersten Öffnen am Tag und abends ein kurzer Überblick.
//   Tag:   überfällige/heutige/morgige Hausaufgaben, Arbeiten in den nächsten 7 Tagen, lose Blätter im Eingang.
//          Kommt nur, wenn etwas ansteht – sonst bleibt die App ruhig.
//   Abend: (ab einstellbarer Uhrzeit, Standard 18:00) Hausaufgaben für morgen, Tasche packen nach Stundenplan,
//          Nachhilfe morgen, Arbeiten in 3 Tagen mit Knopf zum passenden Kurs.
// Ehrlich zur Technik: Bei geschlossener App kann eine Web-App nichts anzeigen. Dafür gibt es den Knopf
// „Täglich im iPad-Kalender erinnern“ (wiederkehrender Kalender-Termin mit Alarm).
import * as db from './db.js';
import { h, icon, sheet, toast, plural } from './ui.js';
import { hwList, sortHw } from './homework.js';
import { getTimetable, tutoringOn } from './school.js';
import { toCalendar } from './reminders.js';
import { courseFor } from './courses.js';

const KEY = 'checkin';
const DAY = 864e5;
const WD = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const cfg = () => { try { return { on: true, eve: '18:00', ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return { on: true, eve: '18:00' }; } };
const saveCfg = (c) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* egal */ } };
const mins = (t) => { const [a, b] = String(t || '18:00').split(':').map(Number); return a * 60 + (b || 0); };
const isEvening = (c, now = new Date()) => now.getHours() * 60 + now.getMinutes() >= mins(c.eve);

let ctx = null, timer = null, busy = false;

// nächster Schultag (für „Tasche packen“): morgen, am Wochenende der Montag
function nextSchoolDay(tt, from = new Date()) {
  for (let k = 1; k <= 7; k++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + k);
    const di = (d.getDay() + 6) % 7;
    if (di < (tt.days || 5)) return d;
  }
  return new Date(from.getTime() + DAY);
}
function subjectsOn(tt, d, subjMap) {
  const di = (d.getDay() + 6) % 7, out = [];
  (tt.periods || []).forEach((p, i) => {
    const c = tt.cells && tt.cells[`${di}-${i}`];
    if (p.pause || !c || !c.subjectId) return;
    const s = subjMap.get(c.subjectId);
    if (s && !out.includes(s)) out.push(s);
  });
  return out;
}

// alles sammeln, was gerade ansteht
async function collect() {
  const now = new Date(), today = iso(now), tom = iso(new Date(now.getTime() + DAY));
  const [subjects, hw, exams, inbox, tt] = await Promise.all([db.listSubjects(), db.listHomework(), db.listExams(), db.listPages().catch(() => []), getTimetable()]);
  const subjMap = new Map(subjects.map((s) => [s.id, s]));
  const t0 = new Date(now); t0.setHours(0, 0, 0, 0);
  const open = hw.filter((x) => !x.done && x.due).sort(sortHw);
  const late = open.filter((x) => x.due < today), due = open.filter((x) => x.due === today), next = open.filter((x) => x.due === tom);
  const school = nextSchoolDay(tt, now), schoolIso = iso(school);
  const forSchool = open.filter((x) => x.due > today && x.due <= schoolIso);
  const soon = exams.filter((x) => x.date && x.date >= today).map((x) => ({ x, n: Math.round((new Date(x.date + 'T00:00') - t0) / DAY), s: subjMap.get(x.subjectId) }))
    .filter((o) => o.n <= 7).sort((a, b) => a.n - b.n);
  const pack = subjectsOn(tt, school, subjMap);
  const tut = tutoringOn(tt, school).map((t) => ({ t, s: subjMap.get(t.subjectId) }));
  return { subjMap, late, due, next, forSchool, school, soon, pack, tut, inbox: inbox.length };
}

const when = (n) => (n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`);
const dayName = (d) => { const k = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(new Date().toDateString())) / DAY); return k === 1 ? 'morgen' : WD[d.getDay()]; };

function block(title, ic, ...kids) {
  return h('section.ckblock', null, h('div.ckhead', null, h('span.ckic', null, icon(ic)), h('b', { text: title })), ...kids);
}
function examRows(list, close) {
  return h('div.cklist', null, ...list.map(({ x, n, s }) => {
    const crs = s ? courseFor(s.name) : null;
    return h('div.ckrow' + (n <= 2 ? '.hot' : ''), { style: s ? { '--c': s.color } : {} },
      h('span.ckday', null, h('b', { text: String(n) }), h('small', { text: n === 1 ? 'Tag' : 'Tage' })),
      h('span.cktext', null, h('b', { text: `${x.kind || 'Arbeit'}${s ? ' · ' + s.name : ''}` }), h('small', { text: x.topic ? x.topic.split('\n')[0] : when(n) })),
      crs ? h('button.btn.small.ckgo', { text: '15 Min üben', on: { click: () => { close(null); crs.open(); } } }) : null);
  }));
}

// mode: 'day' | 'eve' | 'manual'
export async function openCheckin(mode = 'manual') {
  if (busy) return; busy = true;
  try {
    const d = await collect();
    const c = cfg();
    const eve = mode === 'eve' || (mode === 'manual' && isEvening(c));
    const hwShown = eve ? [...d.late, ...d.due, ...d.forSchool] : [...d.late, ...d.due, ...d.next];
    const exShown = eve ? d.soon.filter((o) => o.n <= 3) : d.soon;
    const nothing = !hwShown.length && !exShown.length && !(eve && d.pack.length) && !d.inbox;
    if (mode === 'day' && nothing) return;
    const title = eve ? 'Abend-Check' : 'Kurz-Check';
    let changed = false;
    await sheet(title, (body, close) => {
      body.classList.add('ckbody');
      body.append(h('p.cklead', { text: eve ? `Kurz für ${dayName(d.school)} alles fertig machen – dann ist der Abend frei.` : nothing ? 'Alles erledigt. Nichts steht an. 👍' : 'Das steht als Nächstes an:' }));
      if (hwShown.length) {
        const parts = [d.late.length ? `${d.late.length} überfällig` : '', d.due.length ? `${d.due.length} für heute` : '', (eve ? d.forSchool : d.next).length ? `${(eve ? d.forSchool : d.next).length} für ${eve ? dayName(d.school) : 'morgen'}` : ''].filter(Boolean).join(' · ');
        const box = h('div');
        const draw = () => { box.replaceChildren(hwList(hwShown.slice(0, 8), { subjMap: d.subjMap, after: () => { changed = true; draw(); } })); };
        draw();
        body.append(block('Hausaufgaben', 'homework', h('small.cksub', { text: parts + ' · links abhaken, wenn erledigt' }), box));
        if (hwShown.length > 8) body.append(h('p.calm', { text: `… und ${hwShown.length - 8} weitere` }));
      }
      if (exShown.length) body.append(block(eve ? 'Arbeiten in den nächsten Tagen' : 'Arbeiten in den nächsten 7 Tagen', 'bookmark', examRows(exShown, close)));
      if (eve && (d.pack.length || d.tut.length)) {
        body.append(block(`Tasche packen für ${dayName(d.school)}`, 'book',
          h('div.ckchips', null, ...d.pack.map((s) => h('span.ckchip', { style: { '--c': s.color } }, h('i.dot', { style: { '--c': s.color } }), s.name))),
          ...d.tut.map(({ t, s }) => h('small.cksub', { text: `Nachhilfe ${t.s}–${t.e}${s ? ' · ' + s.name : ''}${t.place ? ' · ' + t.place : ''}` }))));
      }
      if (d.inbox) {
        body.append(block('Lose Blätter', 'inbox', h('div.ckrow', null,
          h('span.cktext', null, h('b', { text: `${plural(d.inbox, 'Blatt', 'Blätter')} im Eingang` }), h('small', { text: 'Kurz ins richtige Fach sortieren' })),
          h('button.btn.small.ckgo', { text: 'Sortieren', on: { click: () => { close(null); if (ctx && ctx.go) ctx.go({ view: 'sort' }); } } }))));
      }
      // Einstellungen
      const on = h('input', { type: 'checkbox', id: 'ckOn' }); on.checked = c.on;
      const tm = h('input.field', { type: 'time', id: 'ckEve', value: c.eve });
      const set = h('details.ckset', null, h('summary', { text: 'Einstellungen' }),
        h('label.checkrow', { for: 'ckOn' }, on, h('span', null, h('b', { text: 'Automatisch zeigen' }), h('small', { text: 'Beim ersten Öffnen am Tag (nur wenn etwas ansteht) und abends.' }))),
        h('div.ckeve', null, h('label.fieldlabel', { for: 'ckEve', text: 'Abend-Check ab' }), h('div.datewrap', null, tm)),
        h('button.btn.ckcal', { on: { click: async () => {
          try { await toCalendar({ id: 'abendcheck', text: 'Abend-Check: Hausaufgaben & Tasche packen', date: iso(new Date()), time: tm.value || c.eve, repeat: 'daily' }, { saveFile: ctx && ctx.saveFile }); } catch (e) { toast(e.message || 'Kalender ging nicht'); }
        } } }, icon('clock'), 'Täglich im iPad-Kalender erinnern'),
        h('small.cksub', { text: 'Der Kalender klingelt auch, wenn die App zu ist. Antippen öffnet die App aber nicht von selbst.' }));
      const store = () => { const n = cfg(); n.on = on.checked; n.eve = tm.value || '18:00'; saveCfg(n); };
      on.addEventListener('change', store); tm.addEventListener('change', store);
      body.append(set, h('div.dlgactions', null, h('button.btn.primary', { text: 'Alles klar', on: { click: () => close(null) } })));
    });
    if (changed && ctx && ctx.render) ctx.render();
  } finally { busy = false; }
}

// Automatisch: beim Start, beim Zurückkehren in die App und (bei offener App) zur Abendzeit
async function tick() {
  const c = cfg();
  if (!c.on || document.hidden) return;
  // nur auf der Startseite, nicht über Spiele, Kurse oder offene Fenster legen – später noch einmal versuchen
  if (document.querySelector('.dlgscrim, .cc, .gamefx') || (ctx && ctx.busy && ctx.busy())) return;
  const today = iso(new Date());
  if (isEvening(c)) {
    if (c.lastEve === today) return;
    c.lastEve = today; c.lastDay = today; saveCfg(c);
    await openCheckin('eve');
  } else if (c.lastDay !== today) {
    c.lastDay = today; saveCfg(c);
    await openCheckin('day');
  }
}
export function bootCheckin(opts) {
  ctx = opts;
  clearInterval(timer);
  timer = setInterval(tick, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(tick, 800); });
  setTimeout(tick, 1500);
}
