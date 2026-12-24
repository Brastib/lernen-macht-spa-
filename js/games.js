// Games: Spieler, Duelle (Tic-Tac-Toe, Windflug, Papierflieger) und Turnier „jeder gegen jeden“.
import { frageGeraet } from './geraet.js';
import { isJoel, openJoel } from './joel.js';
import { openGrubenfest } from './grubenfest.js';
import { h, icon, sheet, toast, confirmSheet } from './ui.js';
import { whoPlays } from './spieler.js';
import { GAMES, SOLO, SPIELE, KATEGORIEN } from './katalog.js';
export { GAMES };
import { listProfiles, pickPlayers, pickerGrid, recordDuel, recordCpu, recordScore, registerGames } from './profiles.js';

const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};
const MIX = ['ttt', 'wind', 'stack', 'four', 'pong', 'run', 'react', 'snake', 'plane', 'boxes', 'hockey', 'wall', 'trail', 'double', 'blocks', 'brick', 'golf', 'tanks', 'paint', 'ships', 'pool', 'kick', 'bombs', 'race', 'sumo', 'archery', 'space', 'tower', 'dame', 'muehle', 'flipper', 'hang', 'parkour', 'erasers', 'kart', 'inkpath', 'memo', 'bin', 'pick', 'arena'];

// Spieler kommen aus den festen Profilen (js/profiles.js)
const players = () => listProfiles();
const addStat = (key, A, B, res) => recordDuel(key, A, B, res);
export const openHubFor = (p) => { const fx = openFx(`Skin-Hub: ${p.name}`, 'Skins und eigene Karten'); import('./hub.js').then((m) => m.openHub(fx, p, { skinEditor, windSkin: skinOf })); };

// ---------- eigene Skins (Windflug) ----------
const skins = () => store.get('gSkins', {});
export const skinOf = (name) => skins()[name.toLowerCase()] || null;
function setSkin(name, url) {
  const all = skins();
  if (url) all[name.toLowerCase()] = url; else delete all[name.toLowerCase()];
  try { localStorage.setItem('gSkins', JSON.stringify(all)); return true; } catch (e) { toast('Kein Platz mehr für Skins. Lösch einen alten Skin.'); return false; }
}
const skinImgs = new Map();
function skinImage(name) {
  const url = skinOf(name);
  if (!url) return null;
  let im = skinImgs.get(url);
  if (!im) { im = new Image(); im.src = url; skinImgs.set(url, im); }
  return im;
}
const SKIN_MIN = 0.5;   // Zeichnung muss mindestens die Hälfte der Malfläche überspannen
// Skin malen. Ergebnis: true, wenn gespeichert oder gelöscht
export async function skinEditor(p) {
  const { paintSheet } = await import('./gpaint.js');
  const r = await paintSheet({ title: `Skin für ${p.name}`, color: p.color, old: skinOf(p.name), min: SKIN_MIN, saveLabel: 'Skin sichern', removeLabel: 'Standard-Flieger',
    text: 'Mal deine Spielfigur. Sie fliegt nach rechts. Die Zeichnung muss mindestens bis zur gestrichelten Linie reichen.' });
  if (r === 'remove') { setSkin(p.name, null); toast('Skin entfernt'); return true; }
  if (r && setSkin(p.name, r.url)) { toast('Skin gesichert'); return true; }
  return false;
}

const dot = (p) => h('span.gdot', { style: { background: p.color } });

// ---------- Turnier: Profile und Spiel wählen ----------
function playerSheet(title, { okLabel = 'Turnier starten', game: game0 = 'mix' } = {}) {
  const guests = presetWho('tour', 8);
  return sheet(title, (body, close) => {
    let game = game0, power = store.get('gPower', true);
    const ok = h('button.btn.primary', { text: okLabel, on: { click: () => {
      if (grid.count() < 2) { toast('Mindestens 2 Spieler antippen.'); return; }
      grid.remember();
      store.set('gPower', power);
      close({ players: grid.result(), game, power });
    } } });
    const lab = h('p.glabel');
    const grid = pickerGrid({ min: 2, max: 8, key: 'tour', guests, onChange: (n) => { lab.textContent = `Wer spielt mit? ${n} von 2 bis 8 gewählt`; ok.disabled = n < 2; } });
    // Spielauswahl nach Kategorien, damit sie auch mit 60 Spielen übersichtlich bleibt
    const seg = h('select.field.gselect', { 'aria-label': 'Spiel', on: { change: (e) => { game = e.target.value; pw.hidden = game !== 'plane' && game !== 'mix'; } } },
      h('option', { value: 'mix', text: 'Gemischt: jedes Duell ein anderes Spiel' }), h('option', { value: 'tanks', text: 'Pixel Panzer' }),
      ...KATEGORIEN.map(([k, l]) => h('optgroup', { label: l }, ...SPIELE.filter((s) => s.kat === k && s.arten.some((a) => a.art === 'turnier:' + s.id)).map((s) => h('option', { value: s.id, text: s.name })))));
    seg.value = game;
    const pw = h('label.gswitch', null, h('span', null, h('b', { text: 'Power-ups beim Papierflieger' }), h('small', { text: 'Vor jedem Wurf eins aus drei wählen, dazu Kugeln in der Luft' })),
      h('input', { type: 'checkbox', checked: power, on: { change: (e) => { power = e.target.checked; } } }));
    pw.hidden = game !== 'plane' && game !== 'mix';
    body.append(lab, grid.el, h('p.glabel', { text: 'Welches Spiel?' }), seg, pw,
      h('div.dlgactions', null, h('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }), ok));
  }, { wide: true });
}

export async function newTournament(game) {
  const r = await playerSheet(game ? `Turnier: ${GAMES[game].name}` : 'Neues Turnier', game ? { game } : {});
  if (!r) return false;
  const n = r.players.length;
  const pairs = roundRobin(n);
  store.set('gTour', {
    game: r.game, power: r.power !== false, players: r.players, done: false, started: Date.now(),
    matches: pairs.map(([a, b], i) => ({ a, b, game: r.game === 'mix' ? MIX[i % MIX.length] : r.game, res: null })),
  });
  return true;
}
// Turnier mit einem bestimmten Spiel (aus „Als Turnier“). Ein laufendes Turnier wird nur nach Nachfrage ersetzt.
async function tourFor(k) {
  const t = store.get('gTour', null);
  if (t && !t.done && !(await confirmSheet('Laufendes Turnier ersetzen?', 'Es läuft schon ein Turnier. Wenn du ein neues startest, werden Tabelle und Ergebnisse gelöscht.', 'Neues Turnier'))) return false;
  return newTournament(k);
}
// „Wer spielt?“ von der Spiele-Seite in die Auswahl übernehmen: Profile vorwählen, Gäste zurückgeben
function presetWho(key, max) {
  const w = whoPlays();
  if (!w.n) return 0;
  store.set('gPick_' + key, w.ids.slice(0, max));
  return Math.max(0, Math.min(w.guests, max - w.ids.length));
}
function presetParty() {
  const w = whoPlays();
  if (!w.ids.length) return;
  const names = w.ids.map((id) => listProfiles().find((p) => p.id === id)?.name).filter(Boolean);
  store.set('gPartySet', { ...store.get('gPartySet', {}), names });
}
// Jeder gegen jeden (Kreis-Verfahren), damit niemand zweimal direkt hintereinander spielt
function roundRobin(n) {
  const ids = Array.from({ length: n }, (_, i) => i);
  if (n % 2) ids.push(-1);
  const m = ids.length, out = [];
  for (let r = 0; r < m - 1; r++) {
    for (let i = 0; i < m / 2; i++) {
      const a = ids[i], b = ids[m - 1 - i];
      if (a >= 0 && b >= 0) out.push(r % 2 ? [b, a] : [a, b]);
    }
    ids.splice(1, 0, ids.pop());
  }
  return out;
}
function table(t) {
  const rows = t.players.map((p, i) => ({ i, p, sp: 0, w: 0, d: 0, l: 0, pts: 0 }));
  for (const m of t.matches) {
    if (!m.res) continue;
    const A = rows[m.a], B = rows[m.b];
    A.sp++; B.sp++;
    if (m.res.w == null) { A.d++; B.d++; A.pts++; B.pts++; }
    else { const W = m.res.w ? B : A, L = m.res.w ? A : B; W.w++; W.pts += 3; L.l++; }
  }
  return rows.sort((a, b) => b.pts - a.pts || b.w - a.w || a.l - b.l || a.i - b.i);
}

export function tourPanel(t, again) {
  const rows = table(t);
  const next = t.matches.find((m) => !m.res);
  const played = t.matches.filter((m) => m.res).length;
  const box = h('div.gtour');
  if (next) {
    const A = t.players[next.a], B = t.players[next.b], g = GAMES[next.game];
    box.append(h('div.gnext', null,
      h('div.gnexthead', null, h('small', { text: `Duell ${played + 1} von ${t.matches.length}` }), h('span.gtag', null, icon(g.icon), g.name)),
      h('div.gnextvs', null, h('span.gpl', null, dot(A), h('b', { text: A.name })), h('span.gvs', { text: 'gegen' }), h('span.gpl', null, dot(B), h('b', { text: B.name }))),
      h('button.btn.primary.gstart', { on: { click: async () => {
        const res = await runDuel(next.game, A, B, { tour: true, power: t.power !== false });
        if (!res) return;
        const t2 = store.get('gTour', null);
        if (!t2) return;
        const m2 = t2.matches.find((m) => !m.res && m.a === next.a && m.b === next.b);
        if (m2) m2.res = res;
        if (t2.matches.every((m) => m.res)) t2.done = true;
        store.set('gTour', t2);
        again();
      } } }, icon('play'), 'Duell starten')));
  } else {
    const top = rows[0], shared = rows.filter((r) => r.pts === top.pts && r.w === top.w && r.l === top.l);
    box.append(h('div.gchamp', null,
      h('span.gchampic', { style: { color: top.p.color } }, icon('trophy')),
      h('b', { text: shared.length > 1 ? `Geteilter Sieg: ${shared.map((r) => r.p.name).join(' und ')}` : `${top.p.name} gewinnt das Turnier!` }),
      h('small', { text: `${top.pts} Punkte aus ${top.sp} Duellen` }),
      h('div.gchampbtns', null,
        h('button.btn', { text: 'Turnier schließen', on: { click: () => { store.set('gTour', null); again(); } } }),
        h('button.btn.primary', { text: 'Neues Turnier', on: { click: async () => { if (await newTournament()) again(); } } }))));
  }
  // Tabelle
  box.append(h('div.gtable', null,
    h('div.gtr.gth', null, h('span', { text: '#' }), h('span.gtn', { text: 'Name' }), h('span', { text: 'Sp' }), h('span', { text: 'S' }), h('span', { text: 'U' }), h('span', { text: 'N' }), h('span.gtp', { text: 'Pkt' })),
    ...rows.map((r, k) => h('div.gtr' + (k === 0 && played ? '.lead' : ''), null,
      h('span', { text: String(k + 1) }), h('span.gtn', null, dot(r.p), h('b', { text: r.p.name })),
      h('span', { text: String(r.sp) }), h('span', { text: String(r.w) }), h('span', { text: String(r.d) }), h('span', { text: String(r.l) }), h('span.gtp', { text: String(r.pts) })))));
  // Duelle
  box.append(h('details.gmatches', null, h('summary', { text: `Alle Duelle (${played} von ${t.matches.length} gespielt)` }),
    h('div', null, ...t.matches.map((m) => {
      const A = t.players[m.a], B = t.players[m.b];
      const res = m.res ? (m.res.w == null ? 'Unentschieden' : `${(m.res.w ? B : A).name} gewinnt`) : 'offen';
      return h('div.gmatch' + (m.res ? '.done' : ''), null, icon(GAMES[m.game].icon), h('span.gmn', { text: `${A.name} gegen ${B.name}` }), h('small', { text: m.res && m.res.detail ? `${res} · ${m.res.detail}` : res }));
    }))));
  return box;
}

// ---------- freies Duell ----------
async function freeDuel(key) {
  const guests = presetWho('duel', 2);
  const pick = await pickPlayers({ title: `${GAMES[key].name}: Wer spielt?`, min: 2, max: 2, key: 'duel', guests });
  if (!pick || pick.length !== 2) return;
  await runDuel(key, pick[0], pick[1], { tour: false });
}

// Tastatur-Schloss: Spiele mit kbd zeigen ein Schloss, bis einmal eine Taste gedrückt wurde.
export const kbdSeen = () => { try { return sessionStorage.getItem('gKbd') === '1'; } catch (e) { return !!window.__gKbd; } };
function noteKbd(e) { if (!e.key || e.key === 'Unidentified' || kbdSeen()) return; window.__gKbd = true; try { sessionStorage.setItem('gKbd', '1'); } catch (er) { /* egal */ } document.querySelectorAll('.kbbadge').forEach((b) => b.remove()); }
document.addEventListener('keydown', noteKbd);

// ---------- Allein spielen ----------
// Wer spielt allein? Bei nur einem Profil direkt los, sonst kurz antippen.
async function me(title) {
  const ps = players();
  if (ps.length === 1) return { id: ps[0].id, name: ps[0].name, color: ps[0].color, av: ps[0].av || '' };
  const w = whoPlays(), only = w.n === 1 && w.ids.length === 1 && ps.find((p) => p.id === w.ids[0]);
  if (only) return { id: only.id, name: only.name, color: only.color, av: only.av || '' };
  const r = await pickPlayers({ title: `${title}: Wer spielt?`, min: 1, max: 1, key: 'solo' });
  return r && r[0];
}
const CPU0 = { name: 'Computer', color: '#8a8f98' };
async function soloScore(k, p0) {
  const g = SOLO[k], p = p0 || await me(g.title);
  if (!p) return;
  const fx = openFx(g.title, `${p.name} · allein`);
  for (;;) {
    fx.stage.replaceChildren();
    const r = await g.run(fx, p);
    if (!r || fx.signal.aborted) return;
    const old = store.get(g.key, 0), rec = g.low ? r.score > 0 && (!old || r.score < old) : r.score > old;
    if (rec) store.set(g.key, r.score);
    const mine = recordScore(k, p, r.score, g.low);   // Rekord pro Profil
    const pre = !p.guest && mine ? (mine.rec && mine.old != null && !rec ? `Neuer Rekord für ${p.name}! ` : !mine.rec && mine.old != null ? `Bester von ${p.name}: ${g.fmt(mine.old)}. ` : '') : '';
    const again = await new Promise((res) => {
      fx.stage.querySelectorAll('.gres').forEach((el) => el.remove());
      fx.stage.append(h('div.gres', null, h('div.grescard', null,
        h('span.gresic', { style: { color: rec ? '#e0a106' : p.color } }, icon(rec ? 'trophy' : (GAMES[k] ? GAMES[k].icon : k))),
        h('b', { text: g.fmt(r.score) }),
        h('small', { text: pre + (rec ? (old ? `Neuer Rekord! Vorher ${g.fmt(old)}.` : 'Dein erster Rekord.') : old ? `Rekord von allen: ${g.fmt(old)}` : 'Noch kein Rekord. Versuch es nochmal!') }),
        h('div.gresbtns', null, h('button.btn', { text: 'Fertig', on: { click: () => res(false) } }), h('button.btn.primary', { text: 'Nochmal', on: { click: () => res(true) } })))));
    });
    if (!again) { fx.close(); return; }
  }
}
// Gegen den Computer (Tic-Tac-Toe, Strichkampf, Mauerlauf)
// Chessforge: eigenständiges 3D-Spiel (Ordner chessforge/, eigener Spielstand). Technik: docs/chessforge.md
function openForge() {
  const fx = openFx('Chessforge', 'Speichert automatisch');
  const f = h('iframe', { src: 'chessforge/index.html', title: 'Chessforge', allow: 'autoplay; fullscreen', style: 'flex:1;width:100%;height:100%;min-width:0;border:0;display:block;background:#0b0d10' });
  f.addEventListener('load', () => f.focus());
  fx.stage.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)'; fx.stage.style.background = '#0b0d10';
  fx.stage.append(f);
}
function openTankHub() { import('./tankhub.js').then((m) => m.tankHub(openFx, players(), { name: 'Du', color: '#4f7cff' })); }
export function openTankHubWith(auto) { return import('./tankhub.js').then((m) => m.tankHub(openFx, players(), { name: 'Du', color: '#4f7cff' }, auto)); }
async function vsCpu(k, p0, cpu0) {
  const g = GAMES[k], p = p0 || await me(g.name), CPU = cpu0 || CPU0;
  if (!p) return;
  const fx = openFx(g.name, `${p.name} gegen ${cpu0 ? cpu0.name : 'den Computer'}`);
  if (k === 'arena') {   // Computer bekommt jedes Mal eine zufällige fertige Waffe, man kann sie in der Vorbereitung ändern
    const { PRESET_IDS } = await import('./weapons.js');
    try { const all = JSON.parse(localStorage.getItem('gFighters') || '{}'); const c = all.computer || {}; c.weap = { preset: PRESET_IDS[(Math.random() * PRESET_IDS.length) | 0] }; all.computer = c; localStorage.setItem('gFighters', JSON.stringify(all)); } catch (e) { /* egal */ }
  }
  const aborted = new Promise((r) => { fx.onClose = () => r(null); });
  for (;;) {
    fx.stage.replaceChildren();
    const res = await Promise.race([g.run(fx, p, CPU, { cpu: 1 }), aborted]);
    if (!res || fx.signal.aborted) return;
    recordCpu(k, p, res, false);
    const next = await Promise.race([resultCard(fx, res, p, CPU, false), aborted]);
    if (next !== 'again') { fx.close(); return; }
  }
}
async function soloStack(p0) {
  const p = p0 || await me('Hochstapler');
  if (!p) return;
  const fx = openFx('Hochstapler', `${p.name} · so hoch wie möglich`);
  const m = await import('./stack.js');
  await m.stackSolo(fx, p, (score) => recordScore('stack', p, score));
}
async function soloChess(p0) {
  const p = p0 || await me('Schach');
  if (!p) return;
  const lv = await sheet('Schach gegen Computer', (body, close) => {
    let level = store.get('gChessLv', 2), color = 'w';
    const seg = h('div.gseg.chlvseg'), seg2 = h('div.gseg.chlvseg');
    const draw = () => {
      seg.replaceChildren(...[[1, 'Leicht'], [2, 'Mittel'], [3, 'Schwer']].map(([k, l]) => h('button' + (k === level ? '.on' : ''), { text: l, on: { click: () => { level = k; draw(); } } })));
      seg2.replaceChildren(...[['w', 'Weiß (fängt an)'], ['b', 'Schwarz']].map(([k, l]) => h('button' + (k === color ? '.on' : ''), { text: l, on: { click: () => { color = k; draw(); } } })));
    };
    draw();
    body.append(h('p.glabel', { text: 'Wie stark?' }), seg, h('p.glabel', { text: 'Du spielst' }), seg2,
      h('div.dlgactions', null, h('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }),
        h('button.btn.primary', { text: 'Los geht’s', on: { click: () => { store.set('gChessLv', level); close({ level, color }); } } })));
  });
  if (!lv) return;
  const fx = openFx('Schach', `gegen Computer · ${['', 'Leicht', 'Mittel', 'Schwer'][lv.level]}`);
  const m = await import('./chess.js');
  const cpu = { name: 'Computer', color: '#8a8f98' };
  for (let white = lv.color;;) {
    fx.stage.replaceChildren();
    const A = white === 'w' ? p : cpu, B = white === 'w' ? cpu : p;
    const aborted = new Promise((r) => { fx.onClose = () => r(null); });
    const res = await Promise.race([m.chessGame(fx, A, B, { ai: white === 'w' ? 'b' : 'w', level: lv.level }), aborted]);
    if (!res || fx.signal.aborted) return;
    recordCpu('chess', p, res, white !== 'w');
    const next = await resultCard(fx, res, A, B, false);
    if (next !== 'again') { fx.close(); return; }
  }
}

// ---------- Starten (von der Spiele-Seite, aus Suche und Schnellzugriff) ----------
// art: 'rekord:…', 'computer:…', 'duell:…', 'turnier:…', 'party:…' oder ein Spiel mit eigenem Menü. true = ein neues Turnier wurde angelegt.
export async function starte(art) {
  const [typ, k] = art.split(':');
  if (typ === 'rekord') return k === 'stack' ? soloStack() : soloScore(k);
  if (typ === 'computer') return k === 'chess' ? soloChess() : vsCpu(k);
  if (typ === 'duell') return freeDuel(k);
  if (typ === 'turnier') return tourFor(k);
  if (typ === 'party') { presetParty(); return (await import('./p8.js')).party(k, openFx, players()); }
  if (typ === 'chess3') return (await import('./chess3.js')).chess3Start(openFx, pickPlayers);
  if (typ === 'quizsolo') return (await import('./quiz.js')).quizSolo();
  if (typ === 'tanks') return openTankHub();
  if (typ === 'forge') return openForge();
  if (typ === 'fest') return openGrubenfest();
  if (typ === 'show') return (await import('./groesse.js')).groesseShow(openFx('Größen-Show', 'Zoomen mit Regler, Mausrad oder zwei Fingern'));
  if (typ === 'keks') return (await import('./keks.js')).keksGame(openFx('Krümelreich', 'Speichert automatisch · backt auch, wenn du weg bist'));
  if (typ === 'ore') return erzbomber();
  if (typ === 'city') return voxelCity();
  return null;
}
// Voxel City: Stadtbau-Spiel mit eigener Voxel-Engine (Ordner js/city/). Technik: docs/city/README.md
async function voxelCity() {
  const p = await me('Voxel City');
  if (!p) return;
  await frageGeraet();
  const fx = openFx('Voxel City', `${p.name} · Speichert automatisch`);
  const r = await (await import('./city/spiel.js')).city(fx, p);
  if (r && r.score) recordScore('city', p, r.score);
}
async function erzbomber() {
  const p = await me('Erzbomber');
  if (!p) return;
  if (isJoel(p.name)) { openJoel(); return; }
  await frageGeraet();   // einmal fragen: Handy, iPad oder PC?
  const fx = openFx('Erzbomber', `${p.name} · Bomben werfen · Erze sammeln`);
  const r = await (await import('./erzbomber.js')).erzbomber(fx, p);
  if (r && r.score) recordScore('erzbomber', p, r.score);
}

// ---------- Spielfenster ----------
export function openFx(title, sub) {
  const ac = new AbortController();
  let onClose = null;
  const stage = h('div.gstage');
  const close = () => { if (ac.signal.aborted) return; ac.abort(); if (document.querySelectorAll('.gamefx').length <= 1) document.documentElement.classList.remove('fxopen'); root.classList.remove('in'); setTimeout(() => root.remove(), 220); document.removeEventListener('keydown', onKey); if (onClose) onClose(); };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.planefx')) close(); };
  const root = h('div.gamefx', null,
    h('div.gtop', null, h('div.gtitle', null, h('b', { text: title }), h('small', { text: sub })),
      h('button.btn.round.gclose', { 'aria-label': 'Schließen', title: 'Schließen', on: { click: close } }, icon('close'))),
    stage);
  document.body.append(root);
  document.documentElement.classList.add('fxopen');   // Seite dahinter festhalten, damit oben nichts durchscheint
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => root.classList.add('in'));
  return { root, stage, signal: ac.signal, close, set onClose(f) { onClose = f; } };
}

// Spielt ein Duell. Ergebnis {w: 0|1|null, detail} oder null, wenn abgebrochen.
async function runDuel(key, A, B, { tour, power }) {
  const g = GAMES[key];
  const fx = openFx(g.name, `${A.name} gegen ${B.name}`);
  let round = 0, last = null;
  const aborted = new Promise((r) => { fx.onClose = () => r(null); });
  for (;;) {
    fx.stage.replaceChildren();
    const res = await Promise.race([g.run(fx, round % 2 ? B : A, round % 2 ? A : B, { power: tour ? power : null }), aborted]);
    if (!res || fx.signal.aborted) return last;
    // Ergebnis auf A/B zurückrechnen, falls getauscht wurde
    const r = round % 2 && res.w != null ? { ...res, w: 1 - res.w } : res;
    addStat(key, A, B, r);
    last = r;
    const next = await Promise.race([resultCard(fx, r, A, B, tour), aborted]);
    if (next !== 'again') { fx.close(); return r; }
    round++;
  }
}

function resultCard(fx, res, A, B, tour) {
  return new Promise((resolve) => {
    const W = res.w == null ? null : (res.w ? B : A);
    fx.stage.querySelectorAll('.gres').forEach((el) => el.remove());
    fx.stage.append(h('div.gres', null, h('div.grescard', null,
      h('span.gresic', { style: { color: W ? W.color : 'var(--muted)' } }, icon(W ? 'trophy' : 'pairs')),
      h('b', { text: W ? `${W.name} gewinnt!` : 'Unentschieden' }),
      res.detail ? h('small', { text: res.detail }) : null,
      h('div.gresbtns', null,
        tour ? null : h('button.btn', { text: 'Fertig', on: { click: () => resolve('done') } }),
        h('button.btn.primary', { text: tour ? 'Zurück zur Tabelle' : 'Nochmal', on: { click: () => resolve(tour ? 'done' : 'again') } })))));
  });
}

// ---------- Tic-Tac-Toe ----------
// Computer: meistens der beste Zug (Minimax), manchmal ein zufälliger, damit man auch gewinnen kann
function tttMove(cells, me) {
  const free = cells.map((c, i) => (c == null ? i : -1)).filter((i) => i >= 0);
  if (Math.random() < 0.22) return free[(Math.random() * free.length) | 0];
  const win = (b, w) => LINES.some((l) => l.every((k) => b[k] === w));
  const mm = (b, t) => {
    if (win(b, me)) return 1; if (win(b, 1 - me)) return -1;
    const f = b.map((c, i) => (c == null ? i : -1)).filter((i) => i >= 0);
    if (!f.length) return 0;
    const vals = f.map((i) => { b[i] = t; const v = mm(b, 1 - t); b[i] = null; return v; });
    return t === me ? Math.max(...vals) : Math.min(...vals);
  };
  let best = free[0], bv = -2;
  for (const i of free.sort(() => Math.random() - 0.5)) { const b = cells.slice(); b[i] = me; const v = mm(b, 1 - me); if (v > bv) { bv = v; best = i; } }
  return best;
}
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export function ticTacToe(fx, A, B, o = {}) {
  return new Promise((resolve) => {
    const cpu = o.cpu ? 1 : null;
    const cells = Array(9).fill(null);
    let turn = 0, over = false;
    const pa = h('span.gturn', null, dot(A), h('b', { text: A.name }), h('small', { text: '✕' }));
    const pb = h('span.gturn', null, dot(B), h('b', { text: B.name }), h('small', { text: '◯' }));
    const msg = h('p.gmsg');
    const board = h('div.tttboard');
    const btns = cells.map((_, i) => h('button.tttcell', { 'aria-label': `Feld ${i + 1}`, on: { click: () => { if (turn !== cpu) play(i); } } }));
    board.append(...btns);
    fx.stage.append(h('div.tttwrap', null, h('div.gturns', null, pa, pb), board, msg));
    const svg = (p, who) => {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('viewBox', '0 0 100 100');
      s.setAttribute('class', 'tttmark');
      s.style.color = p.color;
      s.innerHTML = who ? '<circle cx="50" cy="50" r="28" pathLength="1"/>' : '<path d="M27 27L73 73" pathLength="1"/><path d="M73 27L27 73" pathLength="1" style="animation-delay:.12s"/>';
      return s;
    };
    const show = () => {
      pa.classList.toggle('on', !over && turn === 0); pb.classList.toggle('on', !over && turn === 1);
      if (!over) msg.textContent = `${turn ? B.name : A.name} ist dran`;
    };
    function play(i) {
      if (over || cells[i] != null || fx.signal.aborted) return;
      cells[i] = turn;
      btns[i].append(svg(turn ? B : A, turn));
      btns[i].disabled = true;
      const line = LINES.find((l) => l.every((k) => cells[k] === turn));
      if (line) return end(turn, line);
      if (cells.every((c) => c != null)) return end(null);
      turn = 1 - turn; show();
      if (turn === cpu) setTimeout(() => { if (!over && !fx.signal.aborted) play(tttMove(cells, cpu)); }, 450);
    }
    function end(w, line) {
      over = true; show();
      btns.forEach((b) => { b.disabled = true; });
      if (line) {
        line.forEach((k) => btns[k].classList.add('win'));
        const c = (k) => [(k % 3) * 100 + 50, Math.floor(k / 3) * 100 + 50];
        const [x1, y1] = c(line[0]), [x2, y2] = c(line[2]);
        const dx = Math.sign(x2 - x1) * 30, dy = Math.sign(y2 - y1) * 30;
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('viewBox', '0 0 300 300'); s.setAttribute('class', 'tttline');
        s.style.color = (w ? B : A).color;
        s.innerHTML = `<path d="M${x1 - dx} ${y1 - dy}L${x2 + dx} ${y2 + dy}" pathLength="1"/>`;
        board.append(s);
      }
      msg.textContent = w == null ? 'Alle Felder voll.' : `${(w ? B : A).name} hat drei in einer Reihe.`;
      setTimeout(() => resolve({ w, detail: w == null ? 'Alle Felder voll' : 'Drei in einer Reihe' }), 900);
    }
    show();
  });
}

// ---------- Windflug ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const PENCILS = [['#f4c430', '#d9a90f'], ['#3f7be0', '#2b5fb8'], ['#e25645', '#b93a2c'], ['#2fa56a', '#1f7f4f'], ['#8f63d8', '#6d45b6']];
const BOOKS = ['#2f4a7a', '#8b2e3c', '#2c6b57', '#b8772a', '#4b3f72', '#6a7383', '#a5462b', '#1f5f7a'];

export function windflug(fx, A, B) {
  return new Promise((resolve) => {
    const seed = (Math.random() * 1e9) | 0;      // beide bekommen dieselbe Strecke
    const dark = document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    const cv = h('canvas.wfcv');
    const score = h('div.wfscore', { hidden: true });
    const card = h('div.gres');
    const wrap = h('div.wfwrap', null, cv, score, card);
    fx.stage.append(wrap);
    const ctx = cv.getContext('2d');
    const scores = [];
    let who = 0, st = null, raf = 0, last = 0, cw = 0, ch = 0, U = 1, W = 800;

    const size = () => {
      const r = wrap.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      cw = r.width; ch = r.height;
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      U = ch / 600; W = cw / U;
      ctx.setTransform(dpr * U, 0, 0, dpr * U, 0, 0);
      if (st) draw();
    };
    const ro = new ResizeObserver(size); ro.observe(wrap);

    function reset() {
      const R = rng(seed);
      st = { R, y: 280, vy: 0, t: 0, run: false, dead: false, pts: 0, dist: 0, obs: [], next: 520, idx: 0, shake: 0, flapT: 1 };
      spawnTo(W + 400);
    }
    function spawnTo(xmax) {
      while (st.next < st.dist + xmax) {
        const R = st.R, i = st.idx++;
        const gs = Math.max(150, 220 - i * 4);
        const prev = st.obs.length ? st.obs[st.obs.length - 1].gy : 300;
        let gy = 110 + gs / 2 + R() * (600 - 150 - gs);
        gy = Math.max(prev - 170, Math.min(prev + 170, gy));
        const books = []; let y = 600;
        while (y > gy + gs / 2 + 4) {
          let hh = 26 + R() * 22; if (y - hh < gy + gs / 2 + 18) hh = y - (gy + gs / 2);
          books.push({ y: y - hh, h: hh, w: 60 + R() * 14, off: (R() - 0.5) * 10, c: BOOKS[(R() * BOOKS.length) | 0] });
          y -= hh;
        }
        st.obs.push({ x: st.next, gy, gs, pc: PENCILS[(R() * PENCILS.length) | 0], books, passed: false });
        st.next += 270 + R() * 40;
      }
      st.obs = st.obs.filter((o) => o.x - st.dist > -120);
    }
    const PX = () => Math.min(W * 0.3, 260);

    function turnCard() {
      const p = who ? B : A;
      score.hidden = true;
      card.hidden = false;
      card.replaceChildren(h('div.grescard', null,
        h('span.gresic', { style: { color: p.color } }, icon('wind')),
        h('b', { text: `${p.name} ist dran` }),
        h('small', { text: !B && store.get('gWindBest', 0) ? `Dein Rekord: ${store.get('gWindBest', 0)} Punkte. Tippe oder drücke die Leertaste, damit der Flieger steigt.` : who ? `Zu schlagen: ${scores[0]} ${scores[0] === 1 ? 'Punkt' : 'Punkte'}` : 'Tippe auf den Bildschirm oder drücke die Leertaste, damit der Flieger steigt. Weich den Stiften und Büchern aus.' }),
        h('div.gresbtns', null,
          h('button.btn', { on: { click: async (e) => { e.stopPropagation(); if (await skinEditor(p)) turnCard(); } } }, skinOf(p.name) ? 'Skin ändern' : 'Skin malen'),
          h('button.btn.primary', { text: 'Start', on: { click: (e) => { e.stopPropagation(); begin(); } } }))));
      const im = skinImage(p.name);
      if (im && !im.complete) im.onload = () => { if (st && !st.run) draw(); };
      reset(); draw();
    }
    function begin() {
      card.hidden = true; score.hidden = false; score.textContent = '0';
      st.run = true; flap();
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }
    function flap() { if (!st || !st.run || st.dead) return; st.vy = -440; st.flapT = 0; }
    function crash() {
      st.dead = true; st.shake = 1;
      scores.push(st.pts);
      setTimeout(() => {
        if (fx.signal.aborted) return;
        if (!B) { cleanup(); resolve({ score: scores[0] }); return; }
        if (who === 0) { who = 1; turnCard(); return; }
        cleanup();
        const [a, b] = scores;
        resolve({ w: a > b ? 0 : b > a ? 1 : null, detail: `${a} : ${b} Punkte` });
      }, 1100);
    }
    function loop(now) {
      if (fx.signal.aborted) return;
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      step(dt); draw();
      if (st.run || st.shake > 0) raf = requestAnimationFrame(loop);
    }
    function step(dt) {
      st.t += dt; st.flapT += dt;
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 2.2);
      if (!st.run) return;
      st.vy = Math.min(720, st.vy + 1650 * dt);
      st.y += st.vy * dt;
      if (st.dead) { if (st.y > 590) { st.y = 590; st.run = false; } return; }
      const speed = 190 + Math.min(80, st.pts * 3);
      st.dist += speed * dt;
      spawnTo(W + 400);
      if (st.y < 12) { st.y = 12; st.vy = Math.max(0, st.vy); }
      if (st.y > 588) return crash();
      const px = PX();
      for (const o of st.obs) {
        const x = o.x - st.dist;
        if (!o.passed && x + 56 < px - 14) { o.passed = true; st.pts++; score.textContent = String(st.pts); score.classList.remove('pop'); void score.offsetWidth; score.classList.add('pop'); }
        if (hit(o, x, px, st.y)) return crash();
      }
    }
    function hit(o, x, px, py) {
      const r = 11, top = o.gy - o.gs / 2, bot = o.gy + o.gs / 2;
      if (px + r < x - 8 || px - r > x + 72) return false;
      // Stift: Körper und spitz zulaufende Spitze
      if (px + r > x && px - r < x + 56) {
        if (py - r < top - 46) return true;
        if (py - r < top) { const half = 28 * Math.max(0, (top - (py - r)) / 46); if (Math.abs(px - (x + 28)) < half + r * 0.6) return true; }
      }
      // Bücher
      for (const b of o.books) if (py + r > b.y + 2 && px + r > x + 28 - b.w / 2 + b.off && px - r < x + 28 + b.w / 2 + b.off) return true;
      return false;
    }

    // Zeichnen
    function draw() {
      const shx = st.shake ? (Math.sin(st.t * 70) * 6 * st.shake) : 0;
      ctx.save(); ctx.translate(shx, 0);
      ctx.fillStyle = dark ? '#1b1f28' : '#fbfaf5'; ctx.fillRect(-10, 0, W + 20, 600);
      ctx.strokeStyle = dark ? 'rgba(140,170,255,.14)' : 'rgba(70,120,210,.20)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); for (let y = 66; y < 600; y += 30) { ctx.moveTo(-10, y); ctx.lineTo(W + 10, y); } ctx.stroke();
      // Heftrand und Lochung scrollen mit
      const page = 760, off = -(st.dist * 0.6 % page);
      for (let x = off; x < W + page; x += page) {
        ctx.strokeStyle = dark ? 'rgba(255,120,120,.22)' : 'rgba(225,80,80,.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x + 90, 0); ctx.lineTo(x + 90, 600); ctx.stroke();
        ctx.fillStyle = dark ? '#12151c' : '#ebe8df';
        for (const hy of [150, 300, 450]) { ctx.beginPath(); ctx.arc(x + 40, hy, 9, 0, Math.PI * 2); ctx.fill(); }
      }
      for (const o of st.obs) { const x = o.x - st.dist; if (x > -100 && x < W + 100) { drawBooks(o, x); drawPencil(o, x); } }
      drawPlane(PX(), st.y, who ? B : A);
      ctx.restore();
    }
    function drawPencil(o, x) {
      const top = o.gy - o.gs / 2, [c1, c2] = o.pc, cone = 46;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 8; ctx.shadowOffsetX = 3;
      ctx.fillStyle = c1; ctx.fillRect(x, -10, 56, top - cone + 10);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x + 4, -10, 12, top - cone + 10);
      ctx.fillStyle = c2; ctx.fillRect(x + 38, -10, 18, top - cone + 10);
      ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(x + 18, -10, 2, top - cone + 10); ctx.fillRect(x + 36, -10, 2, top - cone + 10);
      // Holz
      ctx.fillStyle = dark ? '#d9b37c' : '#ecc994';
      ctx.beginPath(); ctx.moveTo(x, top - cone);
      for (let i = 0; i <= 4; i++) ctx.quadraticCurveTo(x + i * 14 - 7, top - cone + 7, x + i * 14, top - cone);
      ctx.lineTo(x + 28, top); ctx.closePath(); ctx.fill();
      // Mine
      ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(x + 28 - 9, top - 15); ctx.lineTo(x + 28 + 9, top - 15); ctx.lineTo(x + 28, top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(x + 28 - 9, top - 15); ctx.lineTo(x + 28 + 9, top - 15); ctx.lineTo(x + 28, top); ctx.closePath(); ctx.fill();
    }
    function drawBooks(o, x) {
      for (const b of o.books) {
        const bx = x + 28 - b.w / 2 + b.off;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
        ctx.fillStyle = b.c; rr(bx, b.y, b.w, b.h, 4); ctx.fill(); ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(bx + 2, b.y + 2, b.w - 4, 3);
        ctx.fillStyle = 'rgba(255,214,130,.75)'; ctx.fillRect(bx + 8, b.y + 3, 3, b.h - 6); ctx.fillRect(bx + b.w - 11, b.y + 3, 3, b.h - 6);
        if (b.h > 30) { ctx.fillStyle = 'rgba(255,255,255,.78)'; rr(bx + b.w / 2 - 13, b.y + b.h / 2 - 5, 26, 10, 2); ctx.fill(); }
      }
    }
    function rr(x, y, w, hh, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function drawPlane(px, py, p) {
      const col = p.color;
      const ang = st.dead ? Math.min(1.2, 0.2 + st.vy / 600) : Math.max(-0.45, Math.min(0.8, st.vy / 900));
      const flapK = Math.max(0, 1 - st.flapT * 5);
      ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
      const im = skinImage(p.name);
      if (im && im.complete && im.naturalWidth) {
        const k = 60 / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * k, hh = im.naturalHeight * k;
        ctx.scale(1 + flapK * 0.08, 1 - flapK * 0.1);
        ctx.shadowColor = dark ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.22)'; ctx.shadowBlur = dark ? 4 : 6; ctx.shadowOffsetY = dark ? 0 : 3;
        ctx.drawImage(im, -w / 2, -hh / 2, w, hh);
        ctx.restore(); return;
      }
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(2, 14, 18, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineJoin = 'round'; ctx.lineWidth = 1.4; ctx.strokeStyle = dark ? '#cdd6e6' : '#334';
      // unterer Flügel (Farbe des Spielers)
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-17, 4); ctx.lineTo(-11, 11 - flapK * 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      // oberer Flügel (Papier)
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-18, -13 + flapK * 5); ctx.lineTo(-11, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-11, 2); ctx.stroke();
      ctx.restore();
    }
    const onDown = (e) => { if (card.hidden && !e.target.closest('button')) { e.preventDefault(); flap(); } };
    const onKey = (e) => { if ((e.code === 'Space' || e.key === 'ArrowUp') && card.hidden) { e.preventDefault(); flap(); } };
    wrap.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    function cleanup() { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('keydown', onKey); }
    fx.signal.addEventListener('abort', cleanup);
    size(); turnCard();
  });
}

// ---------- Papierflieger-Duell ----------

// Namen, Icons und Rekord-Formate für die Profil-Ansicht
// ---------- Papierflieger-Duell ----------
function noteCanvas(p, i) {
  const c = document.createElement('canvas'); c.width = 840; c.height = 1188;
  const x = c.getContext('2d');
  x.fillStyle = '#fffdf7'; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = 'rgba(70,120,210,.25)'; x.lineWidth = 2;
  for (let y = 160; y < c.height; y += 48) { x.beginPath(); x.moveTo(0, y); x.lineTo(c.width, y); x.stroke(); }
  x.strokeStyle = 'rgba(225,80,80,.4)'; x.beginPath(); x.moveTo(110, 0); x.lineTo(110, c.height); x.stroke();
  x.fillStyle = p.color; x.fillRect(0, 0, c.width, 26);
  x.fillStyle = '#1d1d1f'; x.font = '600 44px -apple-system, "Segoe UI", Roboto, sans-serif'; x.fillText('Turnier-Flieger', 150, 140);
  x.fillStyle = p.color; x.font = '700 120px -apple-system, "Segoe UI", Roboto, sans-serif'; x.fillText(p.name, 150, 400, 640);
  x.fillStyle = '#6e6e76'; x.font = '400 40px -apple-system, "Segoe UI", Roboto, sans-serif'; x.fillText(i ? 'wirft als Zweites' : 'wirft als Erstes', 150, 488);
  return c;
}

export async function planeDuel(fx, A, B, o = {}) {
  const { paperPlane, POWERS, powersFor, WORLDS, sizeText } = await import('./plane.js');
  const fmt = (m) => m.toFixed(1).replace('.', ',') + ' m';
  const dist = [];
  let power = o.power != null ? o.power : store.get('gPower', true);
  const free = o.power == null;
  let world = store.get('gPlaneWorld', 'desk');
  if (!WORLDS.some((w) => w.id === world)) world = 'desk';
  for (const [i, p] of [A, B].filter(Boolean).entries()) {
    let offer = [...powersFor(world)].sort(() => Math.random() - 0.5).slice(0, 3);
    let pick = offer[0];
    const r0 = await new Promise((r) => {
      const card = h('div.grescard.pdcard');
      const draw = () => card.replaceChildren(
        h('span.gresic', { style: { color: p.color } }, icon('plane')),
        h('b', { text: `${p.name} wirft` }),
        h('small', { text: i ? `Zu schlagen: ${fmt(dist[0])} · Welt: ${WORLDS.find((w) => w.id === world).name}` : !B ? (store.get(SOLO.plane.key, 0) ? `Dein Rekord hier: ${fmt(store.get(SOLO.plane.key, 0))}` : 'Ein Wurf, so weit wie möglich. Sterne, Ringe und Papierkörbe geben Bonus-Meter.') : 'Jeder hat einen Wurf. Der weiteste Flieger gewinnt. Sterne und Ringe geben Bonus-Meter.' }),
        i ? null : h('p.glabel', { text: 'Welt' }),
        i ? null : h('div.pdworlds', null, ...WORLDS.map((w) => h('button.pdworld' + (w.id === world ? '.on' : ''), { title: w.desc, on: { click: () => { world = w.id; store.set('gPlaneWorld', world); offer = [...powersFor(world)].sort(() => Math.random() - 0.5).slice(0, 3); if (!offer.includes(pick)) pick = offer[0]; draw(); } } },
          h('span.pdwsw', { style: { background: w.color } }), h('b', { text: w.name }), h('small', { text: sizeText(w) })))),
        free ? h('label.gswitch.small', null, h('span', null, h('b', { text: 'Power-ups' })), h('input', { type: 'checkbox', checked: power, on: { change: (e) => { power = e.target.checked; store.set('gPower', power); draw(); } } })) : null,
        power ? h('p.glabel', { text: 'Such dir ein Power-up aus' }) : null,
        power ? h('div.pdpicks', null, ...offer.map((id) => h('button.pdpick' + (id === pick ? '.on' : ''), { style: { '--pc': POWERS[id].color }, on: { click: () => { pick = id; draw(); } } },
          h('span.pdpickic', null, icon(POWERS[id].icon)), h('b', { text: POWERS[id].name }), h('small', { text: POWERS[id].desc })))) : null,
        h('div.gresbtns', null, h('button.btn.primary', { text: 'Falten und werfen', on: { click: () => r(true) } })));
      draw();
      fx.stage.replaceChildren(h('div.gres', null, card));
      fx.signal.addEventListener('abort', () => r(false));
    });
    if (!r0) return null;
    const m = await paperPlane(noteCanvas(p, i), { power, world, pick: power ? pick : null, duel: { name: p.name, note: i ? `Zu schlagen: ${fmt(dist[0])}` : 'Ein Wurf, so weit wie möglich' } });
    if (m == null || fx.signal.aborted) return null;
    dist.push(Math.round(m * 10) / 10);
  }
  const [a, b] = dist;
  if (!B) return { score: a };
  return { w: a > b ? 0 : b > a ? 1 : null, detail: `${fmt(a)} : ${fmt(b)}` };
}

registerGames({
  names: Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [k, { name: g.name, icon: g.icon }])),
  fmt: { ...Object.fromEntries(Object.entries(SOLO).map(([k, g]) => [k, g.fmt])), stack: (x) => `${x} ${x === 1 ? 'Block' : 'Blöcke'}` },
});

// ---------- für die Online-Spielezentrale (js/zentrale.js) ----------
export const CPU_GAMES = ['ttt', 'arena', 'wall', 'four', 'boxes', 'pong', 'hockey', 'trail', 'ships', 'kick', 'bombs', 'sumo', 'space', 'dame', 'muehle', 'erasers', 'kart', 'memo', 'pick', 'chess'];
export const zentraleApi = {
  duel: (k, A, B) => runDuel(k, A, B, {}),
  cpu: (k, p, bot) => (k === 'chess' ? soloChess(p) : vsCpu(k, p, bot)),
  solo: (k, p) => (k === 'stack' ? soloStack(p) : soloScore(k, p)),
  hasSolo: (k) => k === 'stack' || !!SOLO[k],
  tanks: (auto) => (auto ? openTankHubWith({ ...auto, still: true }) : openTankHub()),
};
