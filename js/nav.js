// Übersicht: Bereiche auf der Startseite, Schnellzugriff, Funktions-Suche und Spiele-Kategorien.
import { h, icon, sheet } from './ui.js';
import { TABS as KIT_TABS } from './kit.js';
import { COURSES } from './courses.js';
import { listProfiles, avatar } from './profiles.js';
import { M, gameLang, trMenu, deText } from './gamelang.js';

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
  ['spiele', M('Spiele'), 'game'],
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
    { id: 'fehler', area: 'Lernen', name: 'Fehler aus Arbeiten', ic: 'pen', kw: 'fehlertraining klassenarbeit verbesserung fehler wiederholen ka berichtigung', run: () => import('./fehler.js').then((m) => m.openFehler()) },
    ...COURSES.map((c) => ({ id: 'course-' + c.id, area: 'Lernen', name: c.name, ic: c.ic, kw: c.kw + ' kurs', run: c.open })),
    { id: 'code', area: 'Werkzeuge', name: 'Programmieren', ic: 'code', kw: 'code python lua web', run: () => a.go({ view: 'code' }) },
    { id: 'zentrale', area: 'Spiele', name: 'Spielezentrale online', ic: 'user', kw: 'online freunde lobby spielersuche rangliste scoreboard profil', run: () => a.go({ view: 'zentrale' }) },
    { id: 'games', area: 'Spiele', name: M('Alle Spiele'), ic: 'game', kw: 'games alle spiele spielen pause turnier', run: () => a.go({ view: 'games' }) },
    { id: 'backup', area: 'Einstellungen', name: 'Sicherung', ic: 'save', kw: 'backup speichern wiederherstellen', run: a.backup },
    { id: 'theme', area: 'Einstellungen', name: 'Darstellung', ic: 'moon', kw: 'hell dunkel dark mode', run: a.theme },
    { id: 'ai', area: 'Einstellungen', name: 'Lokale KI', ic: 'bolt', kw: 'ki lernkarten automatisch', run: a.ai },
  ].filter(Boolean);
  for (const [name, cat] of Object.entries(GAME_CAT)) {
    f.push({ id: 'game-' + name, area: 'Spiele', name: M(name), ic: CAT_IC[cat] || 'game', kw: name + ' ' + CATS.find((c) => c[0] === cat)?.[1] || '', game: true, run: () => a.go({ view: 'games', launch: name }) });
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
  ['alle', M('Alle')],
  ['zuletzt', M('Zuletzt')],
  ['tempo', M('Fliegen & Rennen'), 'plane', M('Flieger, Rennen, Parkour')],
  ['denken', M('Denken & Brett'), 'chess', M('Schach, Dame, Mühle, Rätsel')],
  ['geschick', M('Geschick'), 'target', M('Zielen, stapeln, reagieren')],
  ['kampf', M('Kampf & Sport'), 'sword', M('Duelle, Hockey, Fußball')],
  ['malen', M('Malen & Raten'), 'pen', M('Malraten und Partyspiele')],
];
const GAME_CAT = {
  'Windflug': 'tempo', 'Papierflieger': 'tempo', 'Kritzelsprint': 'tempo', 'Papierrennen': 'tempo', 'Kritzel-Parkour': 'tempo', 'Kritzel-Kart': 'tempo', 'Schlangenduell': 'tempo', 'Leuchtspur': 'tempo', 'Korbwurf': 'geschick', 'Stiftezupfen': 'geschick', 'Tintenbahn': 'denken', 'Pärchenjagd': 'denken',
  'Tic-Tac-Toe': 'denken', 'Schach': 'denken', 'Chessforge': 'denken', 'Mauerlauf': 'denken', 'Vier in einer Reihe': 'denken', 'Kästchen erobern': 'denken', 'Dame': 'denken', 'Mühle': 'denken', 'Schiffe versenken': 'denken', 'Galgenmännchen': 'denken', 'Verdoppler': 'denken',
  'Hochstapler': 'geschick', 'Erzbomber': 'geschick', 'Reaktionstest': 'geschick', 'Klötzchenregen': 'geschick', 'Blockknacker': 'geschick', 'Kritzelflipper': 'geschick', 'Karo-Billard': 'geschick', 'Kritzelgolf': 'geschick', 'Windbogen': 'geschick',
  'Strichkampf': 'kampf', 'Tischtennis': 'kampf', 'Lufthockey': 'kampf', 'Pixel Panzer': 'kampf', 'Kritzelkick': 'kampf', 'Bombenlabyrinth': 'kampf', 'Kissenschlacht': 'kampf', 'Sternenduell': 'kampf', 'Burgwache': 'kampf', 'Radierer-Rabatz': 'kampf',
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
  return sheet(M('Wer spielt?'), (body, close) => {
    const ps = listProfiles();
    const info = h('p.dlgtext');
    const pick = h('div.pfpick.whopick');
    const cnt = h('div.gseg.whoseg');
    const gv = h('b.whogv');
    const minus = h('button.whostep', { 'aria-label': M('Ein Gast weniger'), on: { click: () => { guests = Math.max(0, guests - 1); draw(); } } }, h('span', { text: '−' }));
    const plus = h('button.whostep', { 'aria-label': M('Ein Gast mehr'), on: { click: () => { if (ids.length + guests < 8) guests++; draw(); } } }, h('span', { text: '+' }));
    const draw = () => {
      const n = ids.length + guests;
      info.textContent = n ? M`${n} Spieler: Es werden nur Spiele gezeigt, die genau so viele spielen können.` : M('Tippe an, wer mitspielt, oder wähle nur die Anzahl. Dann siehst du nur Spiele, die mit so vielen gehen.');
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
      ps.length ? h('p.glabel', { text: M('Profile') }) : null, pick,
      h('div.whoguest', null, h('span', null, h('b', { text: M('Gäste ohne Profil') }), h('small', { text: M('Spielen mit, werden aber nicht gespeichert') })), h('div.whostepper', null, minus, gv, plus)),
      h('p.glabel', { text: M('Anzahl') }), cnt,
      h('div.dlgactions', null,
        h('button.btn', { text: M('Alle Spiele zeigen'), on: { click: () => { store.set('gWho', null); close(true); } } }),
        h('button.btn.primary', { text: M('Fertig'), on: { click: () => { store.set('gWho', ids.length + guests ? { ids, guests } : null); close(true); } } })));
  }, { wide: true });
}
const tileName = (t) => deText(t.querySelector('b'));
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
  const head = (s) => deText(s?.querySelector('h2.section'));
  // Große Einstiege (Zentrale, Papierpanzer, Turnier, Quiz) als eine Kachelreihe oben
  const hub = h('div.ghub');
  for (const hero of [...view.querySelectorAll('.ghero')]) {
    const s = hero.closest('.gsec');
    const hd = s?.querySelector('h2.section');
    if (hd?.dataset.min) { hero.dataset.min = hd.dataset.min; hero.dataset.max = hd.dataset.max; }
    hub.append(hero);
    // kurze Texte, damit die Kacheln gleich hoch bleiben
    const sm = hero.querySelector('.gherotx small');
    const short = hero.matches('.zhero') ? M('Profil, Freunde, Spielersuche und Rangliste') : hero.matches('.tkhero') ? M('Modi, Karten, Waffen, Liga und Garage') : hero.matches('.qhero') ? M('Fragen aus deinen Lernkarten, auf Zeit') : /Turnier/.test(hero.textContent) ? M('Jeder gegen jeden, mit Tabelle') : '';
    if (sm && short) { if (gameLang === 'de') sm.title = sm.textContent; sm.textContent = short; }
    if (s && ![...s.children].some((c) => c !== hd)) { s.remove(); secs.splice(secs.indexOf(s), 1); }
  }
  // Laufendes Turnier ganz nach oben
  const tourSec = secs.find((s) => head(s) === 'Turnier');
  // Spieler, Skin-Hub und Bestenliste ans Ende
  const tailSecs = secs.filter((s) => ['Spieler', 'Skin-Hub', 'Bestenliste'].includes(head(s)));
  for (const s of tailSecs) { s.classList.add('gtail'); view.append(s); }
  if (tailSecs.length) tailSecs[0].before(h('div.gtailhead', null, h('h2.gtailtitle', { text: M('Spieler, Skins und Bestenliste') })));
  // Spielart: welche Abschnitte zu welcher Wahl gehören
  const MODES = [['allein', M('Allein'), M('Gegen den Computer oder auf Rekord')], ['duell', M('Zu zweit'), M('Duelle an einem iPad')], ['gruppe', M('Gruppe (3–8)'), M('Partyspiele und Turniere')]];
  const modeOf = (t) => (t === 'Allein spielen' ? 'allein' : t === 'Duell zu zweit' ? 'duell' : /^Partyspiele|^Als Turnier/.test(t) ? 'gruppe' : '');
  for (const s of secs) { const m = modeOf(head(s)); if (m) s.dataset.mode = m; }
  // Spiele im Abschnitt alphabetisch, doppelte Namen (Rekord / gegen Computer) kenntlich machen
  for (const box of view.querySelectorAll('.gsec .ptiles.gtiles')) {
    const ts = [...box.children].filter((t) => t.matches('.ptile:not(.hubtile)'));
    ts.sort((a, b) => M(tileName(a)).localeCompare(M(tileName(b)), 'de'));
    box.append(...ts);
    const seen = {};
    for (const t of ts) seen[tileName(t)] = (seen[tileName(t)] || 0) + 1;
    for (const t of ts) if (seen[tileName(t)] > 1 && /Computer/.test(t.querySelector('small')?.textContent || '')) t.querySelector('b')?.after(h('span.gtag', { text: M('vs. Computer') }));
  }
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
    const sec = deText(t.closest('.gsec')?.querySelector('h2.section'));
    const key = t.dataset.gname + '|' + sec;
    store.set('gRecent', [key, ...recentGames().filter((k) => k !== key)].slice(0, 8));
    markLast();
  }, true);
  const markLast = () => {
    const [ln, ls] = (recentGames()[0] || '').split('|');
    for (const t of tiles) t.classList.toggle('glast', t.dataset.gname === ln && head(t.closest('.gsec')) === ls);
  };

  // 2. Filterleiste
  let mode = store.get('gMode', 'allein');
  if (!MODES.some((m) => m[0] === mode)) mode = 'allein';
  const modeSeg = h('div.gmodes', { role: 'tablist', 'aria-label': M('Spielart') }, ...MODES.map(([k, l, sub]) => h('button.gmode', { 'data-mode': k, role: 'tab', on: { click: () => {
    mode = k; store.set('gMode', k);
    const w = whoPlays();
    if (w.n && (w.n === 1 ? 'allein' : w.n === 2 ? 'duell' : 'gruppe') !== k) store.set('gWho', null);
    apply();
  } } }, h('b', { text: l }), h('small', { text: sub }))));
  let cat = store.get('gCat', 'alle');
  if (!CATS.some((c) => c[0] === cat)) cat = 'alle';
  const input = h('input.field.gfind', { type: 'search', placeholder: M('Spiel suchen …'), autocomplete: 'off', 'aria-label': M('Spiel suchen') });
  const chips = h('div.gcats');
  const empty = h('p.calm.gempty', { text: M('Kein Spiel passt dazu.'), hidden: true });
  const recentWrap = h('div.gsec.grecent');
  const fits = (el, n) => !n || (+el.dataset.min <= n && n <= +el.dataset.max);
  const apply = () => {
    const q = norm(input.value.trim());
    const rec = recentGames();
    const who = whoPlays(), n = who.n;
    const filtering = !!q || cat !== 'alle' || !!n;
    if (n) mode = n === 1 ? 'allein' : n === 2 ? 'duell' : 'gruppe';
    const useMode = !q;
    let shown = 0;
    for (const t of tiles) {
      const sec = deText(t.closest('.gsec')?.querySelector('h2.section'));
      const ok = (!q || norm(t.dataset.gname + ' ' + M(t.dataset.gname) + ' ' + (t.querySelector('small')?.textContent || '')).includes(q))
        && (cat === 'alle' || (cat === 'zuletzt' ? rec.includes(t.dataset.gname + '|' + sec) : t.dataset.gcat === cat))
        && fits(t, n) && !(t.dataset.onlywho && !n && mode !== 'gruppe');
      t.hidden = !ok;
      if (ok) shown++;
    }
    for (const s of secs) {
      const hd = s.querySelector('h2.section');
      if (s.classList.contains('gamesec')) s.hidden = (useMode && s.dataset.mode && s.dataset.mode !== mode) || ![...s.querySelectorAll('.ptile[data-gname]')].some((t) => !t.hidden);
      else if (n && !q && cat === 'alle' && hd?.dataset.min) s.hidden = !fits(hd, n);
      else s.hidden = filtering;
      if (!s.hidden && hd?.dataset.min) shown++;
    }
    for (const hero of hub.children) hero.hidden = (filtering && !n) || (n && hero.dataset.min ? !fits(hero, n) : false);
    hub.hidden = ![...hub.children].some((x) => !x.hidden);
    // nur sichtbare Spiele zählen fürs „Kein Spiel“
    shown = [...view.querySelectorAll('.gamesec:not([hidden]) .ptile[data-gname]:not([hidden])')].length + [...hub.children].filter((x) => !x.hidden).length + (tourSec && !tourSec.hidden ? 1 : 0);
    modeSeg.hidden = !!q;
    for (const b of modeSeg.children) { b.classList.toggle('on', b.dataset.mode === mode); b.setAttribute('aria-selected', b.dataset.mode === mode ? 'true' : 'false'); }
    recentWrap.hidden = filtering || !recentWrap.childElementCount;
    empty.hidden = shown > 0;
    empty.textContent = n && !q && cat === 'alle' ? M`Für ${n} Spieler gibt es hier kein Spiel.` : M('Kein Spiel passt dazu.');
    for (const b of chips.children) b.classList.toggle('on', b.dataset.cat === cat);
    drawWho(who);
  };
  // Knopf „Wer spielt?“: zeigt die Auswahl und öffnet das Blatt
  const whoBtn = h('button.btn.gwho', { on: { click: async () => { if (await whoSheet()) apply(); } } });
  const whoClear = h('button.gwhox', { 'aria-label': M('Alle Spiele zeigen'), title: M('Alle Spiele zeigen'), on: { click: () => { store.set('gWho', null); apply(); } } }, icon('close'));
  const drawWho = (w) => {
    const ps = listProfiles();
    const avs = w.ids.slice(0, 3).map((id) => ps.find((p) => p.id === id)).filter(Boolean).map((p) => avatar(p, 'small'));
    whoBtn.classList.toggle('on', !!w.n);
    whoBtn.replaceChildren(...(w.n ? [h('span.whoavs', null, ...avs, w.guests && avs.length < 3 ? h('span.pfav.small.whoguestav', null, icon('user')) : null)] : [icon('user')]),
      h('span', { text: w.n ? M`${w.n} Spieler` : M('Wer spielt?') }));
    whoClear.hidden = !w.n;
  };
  for (const [k, l] of CATS) chips.append(h('button.gcat', { 'data-cat': k, text: l, on: { click: () => { cat = k; store.set('gCat', k); apply(); } } }));
  input.addEventListener('input', apply);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const t = tiles.find((x) => !x.hidden); if (t) { input.blur(); t.click(); } } });
  const setCompact = (on) => { view.classList.toggle('gcompact', on); sizeBtn.replaceChildren(icon(on ? 'grid' : 'list'), h('span', { text: on ? M('Große Kacheln') : M('Kompakt') })); };
  const sizeBtn = h('button.btn.gsize', { on: { click: () => { const on = !view.classList.contains('gcompact'); store.set('gCompact', on); setCompact(on); } } });
  setCompact(store.get('gCompact', true));

  // 3. Zuletzt gespielt (Kopien, die das Original antippen)
  const rec = recentGames().map((key) => {
    const [name, sec] = key.split('|');
    return tiles.find((t) => t.dataset.gname === name && (deText(t.closest('.gsec')?.querySelector('h2.section'))) === sec);
  }).filter(Boolean).slice(0, 4);
  if (rec.length) {
    recentWrap.append(h('h2.section', { text: M('Zuletzt gespielt') }), h('div.ptiles.grecenttiles', null, ...rec.map((t, i) => {
      const c = h('button.ptile' + (i === 0 ? '.glast' : ''), { on: { click: () => t.click() } });
      for (const k of t.childNodes) c.append(k.cloneNode(true));
      const where = (deText(t.closest('.gsec')?.querySelector('h2.section'))).replace(/\s*\(.*\)$/, '');
      const sm = c.querySelector('small'); if (sm) sm.textContent = M(where);
      return c;
    })));
  }
  view.prepend(h('div.gfilter', null, h('div.gfindrow', null, input, h('div.gwhowrap', null, whoBtn, whoClear), sizeBtn), chips), hub, empty, recentWrap, modeSeg);
  if (tourSec) recentWrap.before(tourSec);
  apply();
  markLast();
  trMenu(view);

  // 4. Direkt starten (aus Suche oder Schnellzugriff)
  if (launch) {
    const [ln, ls] = launch.split('|');
    const secOf = (x) => deText(x.closest('.gsec')?.querySelector('h2.section'));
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
  if (rec.length) out.push(h('h2.section', { text: M('Zuletzt gespielt') }), h('div.ptiles.rowtiles', null, ...rec.map((key, i) => {
    const [name, sec] = key.split('|');
    return h('button.ptile' + (i === 0 ? '.glast' : ''), { on: { click: () => go({ view: 'games', launch: key }) } },
      h('span.ptileic', null, icon(CAT_IC[GAME_CAT[name]] || 'game')), h('b', { text: M(name) }), h('small', { text: M((sec || '').replace(/\s*\(.*\)$/, '')) }));
  })));
  out.push(h('h2.section', { text: M('Kategorien') }), h('div.ptiles.rowtiles', null, ...CATS.filter((c) => c[2]).map(([k, l, ic, sub]) =>
    h('button.ptile', { on: { click: () => { store.set('gCat', k); go({ view: 'games' }); } } },
      h('span.ptileic', null, icon(ic)), h('b', { text: l }), h('small', { text: M`${counts[k] || 0} Spiele · ${sub}` })))));
  return out;
}
const CAT_IC = Object.fromEntries(CATS.filter((c) => c[2]).map((c) => [c[0], c[2]]));
