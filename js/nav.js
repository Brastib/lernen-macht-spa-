// Übersicht: Bereiche auf der Startseite, Schnellzugriff, Funktions-Suche und Spiele-Kategorien.
import { h, icon, sheet } from './ui.js';
import { TABS as KIT_TABS } from './kit.js';
import { listProfiles, avatar } from './profiles.js';

const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// ---------- Bereiche der Startseite ----------
export const AREAS = [
  ['heute', 'Heute', 'clock'],
  ['faecher', 'Fächer', 'book'],
  ['planer', 'Planer', 'grid'],
  ['werkzeuge', 'Werkzeuge', 'calc'],
  ['spiele', 'Spiele', 'game'],
];
export const homeTab = () => { const t = store.get('homeTab', 'heute'); return AREAS.some((a) => a[0] === t) ? t : 'heute'; };
export function areaBar(cur, onPick, badges = {}) {
  return h('nav.areabar', { 'aria-label': 'Bereiche' }, h('div.areaseg', null,
    ...AREAS.map(([k, l, ic]) => h('button' + (k === cur ? '.on' : ''), {
      'aria-current': k === cur ? 'page' : null,
      on: { click: () => { if (k === cur) return; store.set('homeTab', k); onPick(k); } },
    }, icon(ic), h('span', { text: l }), badges[k] ? h('em.areabadge', { text: String(badges[k]) }) : null))));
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
    { id: 'faecher', area: 'Lernen', name: 'Fächer', ic: 'book', kw: 'buecher hefte mappen bibliothek', run: () => a.tab('faecher') },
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
    { id: 'code', area: 'Werkzeuge', name: 'Programmieren', ic: 'code', kw: 'code python lua web', run: () => a.go({ view: 'code' }) },
    { id: 'zentrale', area: 'Spiele', name: 'Spielezentrale online', ic: 'user', kw: 'online freunde lobby spielersuche rangliste scoreboard profil', run: () => a.go({ view: 'zentrale' }) },
    { id: 'games', area: 'Spiele', name: 'Alle Spiele', ic: 'game', kw: 'games spielen pause turnier', run: () => a.go({ view: 'games' }) },
    { id: 'backup', area: 'Einstellungen', name: 'Sicherung', ic: 'save', kw: 'backup speichern wiederherstellen', run: a.backup },
    { id: 'theme', area: 'Einstellungen', name: 'Darstellung', ic: 'moon', kw: 'hell dunkel dark mode', run: a.theme },
    { id: 'ai', area: 'Einstellungen', name: 'Lokale KI', ic: 'bolt', kw: 'ki lernkarten automatisch', run: a.ai },
  ].filter(Boolean);
  for (const [name, cat] of Object.entries(GAME_CAT)) {
    f.push({ id: 'game-' + name, area: 'Spiele', name, ic: CAT_IC[cat] || 'game', kw: CATS.find((c) => c[0] === cat)?.[1] || '', game: true, run: () => a.go({ view: 'games', launch: name }) });
  }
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
  const grid = h('div.qgrid', { style: { '--n': String(Math.max(ids.length, 4)) } });
  for (const id of ids) {
    const f = byId.get(id);
    grid.append(h('button.qtile', { on: { click: () => f.run() } }, h('span.qic', null, icon(f.ic)), h('span.qname', { text: f.name })));
  }
  if (!ids.length) grid.append(h('p.calm', { text: 'Noch nichts angeheftet. Tippe auf „Anpassen“.' }));
  return h('section.quick', null,
    h('div.colhead', null, h('h2.section', { text: 'Schnellzugriff' }),
      h('button.txt', { on: { click: async () => { if (await quickEditor(list)) onChange(); } } }, 'Anpassen')),
    grid);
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

// ---------- Spiele: Kategorien, Suche, zuletzt gespielt ----------
export const CATS = [
  ['alle', 'Alle'],
  ['zuletzt', 'Zuletzt'],
  ['tempo', 'Fliegen & Rennen', 'plane', 'Flieger, Rennen, Parkour'],
  ['denken', 'Denken & Brett', 'chess', 'Schach, Dame, Mühle, Rätsel'],
  ['geschick', 'Geschick', 'target', 'Zielen, stapeln, reagieren'],
  ['kampf', 'Kampf & Sport', 'sword', 'Duelle, Hockey, Fußball'],
  ['malen', 'Malen & Raten', 'pen', 'Malraten und Partyspiele'],
];
const GAME_CAT = {
  'Windflug': 'tempo', 'Papierflieger': 'tempo', 'Kritzelsprint': 'tempo', 'Papierrennen': 'tempo', 'Kritzel-Parkour': 'tempo', 'Kritzel-Kart': 'tempo', 'Schlangenduell': 'tempo', 'Leuchtspur': 'tempo', 'Korbwurf': 'geschick', 'Stiftezupfen': 'geschick', 'Tintenbahn': 'denken', 'Pärchenjagd': 'denken',
  'Tic-Tac-Toe': 'denken', 'Schach': 'denken', 'Mauerlauf': 'denken', 'Vier in einer Reihe': 'denken', 'Kästchen erobern': 'denken', 'Dame': 'denken', 'Mühle': 'denken', 'Schiffe versenken': 'denken', 'Galgenmännchen': 'denken', 'Verdoppler': 'denken',
  'Hochstapler': 'geschick', 'Reaktionstest': 'geschick', 'Klötzchenregen': 'geschick', 'Blockknacker': 'geschick', 'Kritzelflipper': 'geschick', 'Karo-Billard': 'geschick', 'Kritzelgolf': 'geschick', 'Windbogen': 'geschick',
  'Strichkampf': 'kampf', 'Tischtennis': 'kampf', 'Lufthockey': 'kampf', 'Papierpanzer': 'kampf', 'Kritzelkick': 'kampf', 'Bombenlabyrinth': 'kampf', 'Kissenschlacht': 'kampf', 'Sternenduell': 'kampf', 'Burgwache': 'kampf', 'Radierer-Rabatz': 'kampf',
  'Quiz': 'denken', 'Malraten': 'malen', 'Stirnraten': 'malen', 'Wort-Verbot': 'malen', 'Kritzel-Würfel': 'malen', 'Kritzel-Stille-Post': 'malen',
};
// ---------- Wer spielt? (filtert die Spiele nach Spielerzahl) ----------
// gWho = { ids: [Profil-IDs], guests: Zahl }. n = alle zusammen, 0 = kein Filter.
export function whoPlays() {
  const w = store.get('gWho', null) || {};
  const known = listProfiles().map((p) => p.id);
  const ids = (Array.isArray(w.ids) ? w.ids : []).filter((id) => known.includes(id)).slice(0, 8);
  const guests = Math.max(0, Math.min(8 - ids.length, w.guests | 0));
  return { ids, guests, n: ids.length + guests };
}
function whoSheet() {
  const w0 = whoPlays();
  let ids = [...w0.ids], guests = w0.guests;
  return sheet('Wer spielt?', (body, close) => {
    const ps = listProfiles();
    const info = h('p.dlgtext');
    const pick = h('div.pfpick.whopick');
    const cnt = h('div.gseg.whoseg');
    const gv = h('b.whogv');
    const minus = h('button.whostep', { 'aria-label': 'Ein Gast weniger', on: { click: () => { guests = Math.max(0, guests - 1); draw(); } } }, h('span', { text: '−' }));
    const plus = h('button.whostep', { 'aria-label': 'Ein Gast mehr', on: { click: () => { if (ids.length + guests < 8) guests++; draw(); } } }, h('span', { text: '+' }));
    const draw = () => {
      const n = ids.length + guests;
      info.textContent = n ? `${n} Spieler: Es werden nur Spiele gezeigt, die genau so viele spielen können.` : 'Tippe an, wer mitspielt, oder wähle nur die Anzahl. Dann siehst du nur Spiele, die mit so vielen gehen.';
      pick.replaceChildren(...ps.map((p) => {
        const on = ids.includes(p.id);
        return h('button.pfpk' + (on ? '.on' : ''), { style: { '--pc': p.color }, 'aria-pressed': on ? 'true' : 'false', on: { click: () => {
          if (on) ids = ids.filter((x) => x !== p.id);
          else if (ids.length + guests < 8) ids.push(p.id);
          else if (guests > 0) { guests--; ids.push(p.id); }
          draw();
        } } }, avatar(p), h('b', { text: p.name }), on ? h('span.pfno', { text: String(ids.indexOf(p.id) + 1) }) : null);
      }));
      pick.hidden = !ps.length;
      gv.textContent = String(guests);
      minus.disabled = guests <= 0; plus.disabled = n >= 8;
      cnt.replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8].map((k) => h('button' + (k === n ? '.on' : ''), { text: String(k), on: { click: () => {
        if (k < ids.length) { ids = ids.slice(0, k); guests = 0; } else guests = k - ids.length;
        draw();
      } } })));
    };
    draw();
    body.append(info,
      ps.length ? h('p.glabel', { text: 'Profile' }) : null, pick,
      h('div.whoguest', null, h('span', null, h('b', { text: 'Gäste ohne Profil' }), h('small', { text: 'Spielen mit, werden aber nicht gespeichert' })), h('div.whostepper', null, minus, gv, plus)),
      h('p.glabel', { text: 'Anzahl' }), cnt,
      h('div.dlgactions', null,
        h('button.btn', { text: 'Alle Spiele zeigen', on: { click: () => { store.set('gWho', null); close(true); } } }),
        h('button.btn.primary', { text: 'Fertig', on: { click: () => { store.set('gWho', ids.length + guests ? { ids, guests } : null); close(true); } } })));
  }, { wide: true });
}
const tileName = (t) => (t.querySelector('b')?.textContent || '').trim();
export const recentGames = () => store.get('gRecent', []);

// Baut die fertige Spiele-Seite um: Abschnitte gruppieren, Filterleiste, „Zuletzt gespielt“.
export function enhanceGames(view, launch) {
  // 1. Abschnitte (Überschrift + Inhalt bis zur nächsten Überschrift) in Gruppen packen
  const kids = [...view.children];
  view.textContent = '';
  let sec = null;
  const secs = [];
  for (const el of kids) {
    if (el.matches('h2.section, .gsechead')) { sec = h('div.gsec'); secs.push(sec); view.append(sec); }
    (sec || view).append(el);
  }
  // Spiele nach oben: Turnier (wenn keins läuft) und Quiz rutschen unter die Spiele
  const head = (s) => s.querySelector('h2.section')?.textContent || '';
  const lastGame = [...secs].reverse().find((s) => s.querySelector('.ptiles.gtiles > .ptile:not(.hubtile)'));
  for (const s of [...secs].reverse()) {
    const t = head(s);
    if ((t === 'Turnier' && s.querySelector('.ghero')) || t === 'Für eine Arbeit üben') if (lastGame) lastGame.after(s);
  }
  secs.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const tiles = [];
  for (const s of secs) {
    const ts = [...s.querySelectorAll('.ptiles.gtiles > .ptile:not(.hubtile)')];
    if (ts.length) s.classList.add('gamesec');
    for (const t of ts) {
      const name = tileName(t);
      t.dataset.gname = name;
      t.dataset.gcat = GAME_CAT[name] || 'sonst';
      if (!t.dataset.min) { t.dataset.min = '1'; t.dataset.max = '8'; }
      tiles.push(t);
    }
  }
  // Merken, was zuletzt gespielt wurde
  view.addEventListener('click', (e) => {
    const t = e.target.closest('.gamesec .ptile[data-gname]');
    if (!t) return;
    const sec = t.closest('.gsec')?.querySelector('h2.section')?.textContent || '';
    const key = t.dataset.gname + '|' + sec;
    store.set('gRecent', [key, ...recentGames().filter((k) => k !== key)].slice(0, 8));
    markLast();
  }, true);
  const markLast = () => {
    const [ln, ls] = (recentGames()[0] || '').split('|');
    for (const t of tiles) t.classList.toggle('glast', t.dataset.gname === ln && head(t.closest('.gsec')) === ls);
  };

  // 2. Filterleiste
  let cat = store.get('gCat', 'alle');
  if (!CATS.some((c) => c[0] === cat)) cat = 'alle';
  const input = h('input.field.gfind', { type: 'search', placeholder: 'Spiel suchen …', autocomplete: 'off', 'aria-label': 'Spiel suchen' });
  const chips = h('div.gcats');
  const empty = h('p.calm.gempty', { text: 'Kein Spiel passt dazu.', hidden: true });
  const recentWrap = h('div.gsec.grecent');
  const fits = (el, n) => !n || (+el.dataset.min <= n && n <= +el.dataset.max);
  const apply = () => {
    const q = norm(input.value.trim());
    const rec = recentGames();
    const who = whoPlays(), n = who.n;
    const filtering = !!q || cat !== 'alle' || !!n;
    let shown = 0;
    for (const t of tiles) {
      const sec = t.closest('.gsec')?.querySelector('h2.section')?.textContent || '';
      const ok = (!q || norm(t.dataset.gname + ' ' + (t.querySelector('small')?.textContent || '')).includes(q))
        && (cat === 'alle' || (cat === 'zuletzt' ? rec.includes(t.dataset.gname + '|' + sec) : t.dataset.gcat === cat))
        && fits(t, n) && !(t.dataset.onlywho && !n);
      t.hidden = !ok;
      if (ok) shown++;
    }
    for (const s of secs) {
      const hd = s.querySelector('h2.section');
      if (s.classList.contains('gamesec')) s.hidden = ![...s.querySelectorAll('.ptile[data-gname]')].some((t) => !t.hidden);
      else if (n && !q && cat === 'alle' && hd?.dataset.min) s.hidden = !fits(hd, n);
      else s.hidden = filtering;
      if (!s.hidden && hd?.dataset.min) shown++;
    }
    recentWrap.hidden = filtering || !recentWrap.childElementCount;
    empty.hidden = shown > 0;
    empty.textContent = n && !q && cat === 'alle' ? `Für ${n} Spieler gibt es hier kein Spiel.` : 'Kein Spiel passt dazu.';
    for (const b of chips.children) b.classList.toggle('on', b.dataset.cat === cat);
    drawWho(who);
  };
  // Knopf „Wer spielt?“: zeigt die Auswahl und öffnet das Blatt
  const whoBtn = h('button.btn.gwho', { on: { click: async () => { if (await whoSheet()) apply(); } } });
  const whoClear = h('button.gwhox', { 'aria-label': 'Alle Spiele zeigen', title: 'Alle Spiele zeigen', on: { click: () => { store.set('gWho', null); apply(); } } }, icon('close'));
  const drawWho = (w) => {
    const ps = listProfiles();
    const avs = w.ids.slice(0, 3).map((id) => ps.find((p) => p.id === id)).filter(Boolean).map((p) => avatar(p, 'small'));
    whoBtn.classList.toggle('on', !!w.n);
    whoBtn.replaceChildren(...(w.n ? [h('span.whoavs', null, ...avs, w.guests && avs.length < 3 ? h('span.pfav.small.whoguestav', null, icon('user')) : null)] : [icon('user')]),
      h('span', { text: w.n ? `${w.n} Spieler` : 'Wer spielt?' }));
    whoClear.hidden = !w.n;
  };
  for (const [k, l] of CATS) chips.append(h('button.gcat', { 'data-cat': k, text: l, on: { click: () => { cat = k; store.set('gCat', k); apply(); } } }));
  input.addEventListener('input', apply);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const t = tiles.find((x) => !x.hidden); if (t) { input.blur(); t.click(); } } });
  const setCompact = (on) => { view.classList.toggle('gcompact', on); sizeBtn.replaceChildren(icon(on ? 'grid' : 'list'), h('span', { text: on ? 'Große Kacheln' : 'Kompakt' })); };
  const sizeBtn = h('button.btn.gsize', { on: { click: () => { const on = !view.classList.contains('gcompact'); store.set('gCompact', on); setCompact(on); } } });
  setCompact(store.get('gCompact', true));

  // 3. Zuletzt gespielt (Kopien, die das Original antippen)
  const rec = recentGames().map((key) => {
    const [name, sec] = key.split('|');
    return tiles.find((t) => t.dataset.gname === name && (t.closest('.gsec')?.querySelector('h2.section')?.textContent || '') === sec);
  }).filter(Boolean).slice(0, 4);
  if (rec.length) {
    recentWrap.append(h('h2.section', { text: 'Zuletzt gespielt' }), h('div.ptiles.grecenttiles', null, ...rec.map((t, i) => {
      const c = h('button.ptile' + (i === 0 ? '.glast' : ''), { on: { click: () => t.click() } });
      for (const k of t.childNodes) c.append(k.cloneNode(true));
      const where = (t.closest('.gsec')?.querySelector('h2.section')?.textContent || '').replace(/\s*\(.*\)$/, '');
      const sm = c.querySelector('small'); if (sm) sm.textContent = where;
      return c;
    })));
  }
  view.prepend(h('div.gfilter', null, h('div.gfindrow', null, input, h('div.gwhowrap', null, whoBtn, whoClear), sizeBtn), chips), empty, recentWrap);
  apply();
  markLast();

  // 4. Direkt starten (aus Suche oder Schnellzugriff)
  if (launch) {
    const [ln, ls] = launch.split('|');
    const secOf = (x) => x.closest('.gsec')?.querySelector('h2.section')?.textContent;
    const t = tiles.find((x) => x.dataset.gname === ln && secOf(x) === (ls || 'Allein spielen'))
      || tiles.find((x) => x.dataset.gname === ln);
    if (t) setTimeout(() => t.click(), 30);
  }
}

// Für die Startseite: Kategorien und zuletzt gespielte Spiele
export function gameHome(go) {
  const counts = {};
  for (const c of Object.values(GAME_CAT)) counts[c] = (counts[c] || 0) + 1;
  const out = [];
  const rec = recentGames().slice(0, 4);
  if (rec.length) out.push(h('h2.section', { text: 'Zuletzt gespielt' }), h('div.ptiles', null, ...rec.map((key, i) => {
    const [name, sec] = key.split('|');
    return h('button.ptile' + (i === 0 ? '.glast' : ''), { on: { click: () => go({ view: 'games', launch: key }) } },
      h('span.ptileic', null, icon(CAT_IC[GAME_CAT[name]] || 'game')), h('b', { text: name }), h('small', { text: (sec || '').replace(/\s*\(.*\)$/, '') }));
  })));
  out.push(h('h2.section', { text: 'Kategorien' }), h('div.ptiles', null, ...CATS.filter((c) => c[2]).map(([k, l, ic, sub]) =>
    h('button.ptile', { on: { click: () => { store.set('gCat', k); go({ view: 'games' }); } } },
      h('span.ptileic', null, icon(ic)), h('b', { text: l }), h('small', { text: `${counts[k] || 0} Spiele · ${sub}` })))));
  return out;
}
const CAT_IC = Object.fromEntries(CATS.filter((c) => c[2]).map((c) => [c[0], c[2]]));
