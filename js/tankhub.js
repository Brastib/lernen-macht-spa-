// Papierpanzer-Bereich: Spiel einrichten (Modus, Karte, Wetter, Spieler, Optionen), Liga mit Tabelle und Rangverlauf,
// Garage mit Upgrades (Schrauben aus Liga-Siegen oder Lern-Coins), Rangliste und Waffenbuch.
import { h, icon, toast, confirmSheet, menu, sheet } from './ui.js';
import { isDark, inkOf, rng } from './sketch.js';
import { battle, paintTank, glyph } from './tanks.js';
import { editMap } from './tankedit.js';
import { netHost } from './net.js';
import { CHAPTERS, MISSIONS, CAST, loadStory, saveStory, unlocked } from './tankstory.js';
import { recordDuel, recordCpu, recordScore } from './profiles.js';
import { CARDS as ROGUE_CARDS, CATS as ROGUE_CATS, RARE as ROGUE_RARE } from './rogcards.js';
const ROGUE_KEYS = {
  p1: 'A/D fahren · W springen (halten = Düse) · Q/E zielen · S oder Leertaste schießen · Maus zielt, Klick schießt',
  p2: 'J/L oder ←/→ fahren · I oder ↑ springen · U/O oder ,/. zielen · K, ↓ oder Enter schießen',
};
import { WEAPONS, W, CLASSES, CLS, EXTRAS, MAPS, MODES, MODE, WEATHER, OPTS, UPGRADES, UPCOST, BODIES, PATTERNS, COIN_PER_BOLT, garage, saveGarage, ladder, recordLadder, clearLadder, LIGA_PTS, liga, saveLiga, BOT_NAMES, COLORS, store, findMap, loadMyMaps, saveMyMaps, myMapObj } from './tankdata.js';

const TEAM_NAMES = ['Blau', 'Rot', 'Grün', 'Gelb'];
const TEAM_COL = ['#4f7cff', '#ff6b5a', '#2fbf71', '#f2b632'];
const LIGA_MODES = ['ffa', 'points', 'hill', 'lotto', 'bounty', 'crates', 'glass', 'ink'];
const defOpts = () => Object.fromEntries(OPTS.map((o) => [o.id, o.def]));

export function tankHub(openFx, players, me, auto = null) {
  const fx = openFx('Pixel Panzer', 'Modi, Liga, Garage');
  fx.root.classList.add('tkfx');
  const ps = players.length ? players : [me];
  let lob = store.get('tkLobby', null);
  if (!lob || !Array.isArray(lob.roster)) lob = { mode: 'ffa', map: 'random', weather: 'map', opts: defOpts(), roster: [{ id: ps[0].id, name: ps[0].name, color: ps[0].color, cpu: 0, team: 0 }, { name: 'Computer', color: '#8a8f98', cpu: 2, team: 1 }] };
  lob.opts = { ...defOpts(), ...lob.opts };
  if (!MODE[lob.mode]) lob.mode = 'ffa';
  // Namen und Farben aus den Spielerprofilen übernehmen (falls umbenannt), gelöschte Profile rausnehmen
  lob.roster = lob.roster.filter((r) => { if (r.cpu || !r.id) return true; const p = ps.find((q) => q.id === r.id); if (!p) return false; r.name = p.name; r.color = p.color; return true; });
  lob.roster = lob.roster.filter((r) => !r.net);   // Online-Gäste gelten nur, solange sie verbunden sind
  if (!lob.roster.length) lob.roster = [{ id: ps[0].id, name: ps[0].name, color: ps[0].color, cpu: 0, team: 0 }];
  const saveLob = () => store.set('tkLobby', lob);
  // ---------- Online: Gäste per Code ----------
  let net = null, netBusy = false, inMatch = false;
  fx.signal.addEventListener('abort', () => { if (net) net.close(); net = null; });
  const netLobby = () => { if (net) net.broadcast({ t: 'lobby', mode: tab === 'rogue' ? 'Kartenkrieg (Echtzeit)' : MODE[lob.mode].name, players: lob.roster.map((r) => [r.name, r.color, r.net ? 1 : 0, r.cpu ? 1 : 0]) }); };
  async function openNet() {
    if (net || netBusy) return; netBusy = true; render();
    try {
      net = await netHost({
        onJoin: (g) => {
          if (lob.roster.length >= 8) { net.kick(g.id); return; }
          let nm = g.name; for (let k = 2; lob.roster.some((r) => r.name.toLowerCase() === nm.toLowerCase()); k++) nm = `${g.name} ${k}`;
          const col = COLORS.find((c) => !lob.roster.some((r) => r.color === c)) || '#8a8f98';
          lob.roster.push({ name: nm, color: col, cpu: 0, team: nextTeam(), net: g.id });
          toast(`${nm} ist online dabei`); if (!inMatch) render(); netLobby();
        },
        onLeave: (g) => { const r = lob.roster.find((q) => q.net === g.id); if (r) { lob.roster.splice(lob.roster.indexOf(r), 1); toast(`${r.name} ist nicht mehr verbunden`); } if (!inMatch) render(); netLobby(); },
        onError: (e) => { if (e && e.type === 'network') toast('Online-Verbindung gestört'); },
      });
    } catch (e) { toast('Online-Spiel konnte nicht starten. Bist du im Internet?'); net = null; }
    netBusy = false; render();
  }
  function closeNet() { if (!net) return; net.close(); net = null; lob.roster = lob.roster.filter((r) => !r.net); if (!lob.roster.length) lob.roster = [{ id: ps[0].id, name: ps[0].name, color: ps[0].color, cpu: 0, team: 0 }]; render(); }
  function netCard() {
    if (!net) return h('div.tknet', null, h('div.tknettx', null, h('b', { text: 'Online mitspielen' }), h('small', { text: 'Freunde spielen vom Handy, Laptop oder PC mit: Link öffnen, Code eingeben, fertig. Dieses Gerät ist der Gastgeber und muss offen bleiben.' })),
      h('button.btn', { disabled: netBusy, on: { click: openNet } }, icon('share'), h('span', { text: netBusy ? 'Verbinde …' : 'Online-Spiel öffnen' })));
    const n = net.guests.size;
    const copy = async () => { try { await navigator.clipboard.writeText(net.link); toast('Link kopiert'); } catch (e) { toast(net.link); } };
    const share = async () => { try { await navigator.share({ title: 'Pixel Panzer', text: `Spiel mit! Code: ${net.code}`, url: net.link }); } catch (e) { /* abgebrochen */ } };
    return h('div.tknet.on', null,
      h('div.tknetcode', null, h('small', { text: 'Code' }), h('b', { text: net.code })),
      h('div.tknettx', null, h('b', { text: n ? `${n} online verbunden` : 'Warte auf Mitspieler …' }), h('small.tknetlink', { text: net.link.replace(/^https?:\/\//, '') }),
        h('div.tknetbtns', null, navigator.share ? h('button.btn', { on: { click: share } }, icon('share'), h('span', { text: 'Teilen' })) : null, h('button.btn', { on: { click: copy } }, icon('page'), h('span', { text: 'Link kopieren' })), h('button.btn', { on: { click: closeNet } }, icon('close'), h('span', { text: 'Beenden' })))));
  }
  let tab = store.get('tkHubTab', 'play');

  function render() {
    fx.stage.replaceChildren();
    const tabs = h('div.gseg.tktabs');
    const T = [['play', 'Spielen'], ['rogue', 'Kartenkrieg'], ['story', 'Story'], ['liga', 'Liga'], ['garage', 'Garage'], ['ladder', 'Rangliste'], ['arms', 'Waffen']];
    tabs.append(...T.map(([k, l]) => h('button' + (k === tab ? '.on' : ''), { text: l, on: { click: () => { tab = k; store.set('tkHubTab', k); render(); } } })));
    const body = h('div.tkhubbody');
    const hub = h('div.tkhub', null, h('div.tkhubin', null, tabs, body));
    fx.stage.append(hub);
    ({ play: playTab, rogue: rogueTab, story: storyTab, liga: ligaTab, garage: garageTab, ladder: ladderTab, arms: armsTab })[tab](body);
  }

  // ---------- Spielen ----------
  // Spiel einrichten Schritt für Schritt: Spieler → Spielart → Modus → Karte → Wetter → Regeln → Start
  const STEPS = [['players', 'Spieler'], ['kind', 'Spielart'], ['mode', 'Modus'], ['map', 'Karte'], ['weather', 'Wetter'], ['rules', 'Regeln'], ['start', 'Start']];
  let step = store.get('tkStep', 0);
  function go(d, abs) { step = Math.max(0, Math.min(STEPS.length - 1, abs != null ? abs : step + d)); store.set('tkStep', step); render(); fx.stage.scrollTop = 0; }
  const mapName = () => (lob.map === 'random' || !findMap(lob.map) ? 'Zufallskarte' : findMap(lob.map).name);
  const kindName = () => (lob.ranked === false ? 'Freundschaftsspiel' : 'Rangspiel');
  // Klasse wählen (nur im Bosskampf)
  function clsBtn(r) {
    const cl = CLS[r.cls || ''] || CLS[''], isB = lob.opts.bossBy === r.name;
    return h('button.tkrtype.tkrcls' + (r.cls || isB ? '.on' : ''), { title: isB ? 'Steuert den Riesenpanzer' : cl.d, on: { click: (e) => menu(e.currentTarget, [...CLASSES.map((c) => ({ label: c.id ? `${c.name}: ${c.shots === 1 ? '1 Aktion' : `${c.shots} Aktionen`}` : c.name, icon: c.id === 'medic' ? 'heart' : c.id === 'sniper' ? 'target' : c.id === 'rocket' ? 'bomb' : c.id === 'assassin' ? 'sword' : c.id ? 'star' : 'game', onClick: () => { r.cls = c.id; if (isB) lob.opts.bossBy = ''; saveLob(); render(); } })),
      ...(MODE[lob.mode].waves ? [] : [{ label: 'Riesenpanzer: spielt gegen alle anderen', icon: 'shield', onClick: () => { lob.opts.bossBy = r.name; r.cls = ''; saveLob(); render(); } }])]) } }, h('span', { text: isB ? 'Riesenpanzer' : cl.id ? cl.name : 'Klasse wählen' }), icon('chev-down'));
  }
  function playTab(body) {
    const mode = MODE[lob.mode] || MODE.ffa;
    const solo = mode.kind === 'solo';
    const problem = rosterProblem(mode);
    body.append(h('div.tksteps', null, ...STEPS.map(([id, name], k) => h('button.tkstep' + (k === step ? '.on' : k < step ? '.done' : ''), { on: { click: () => go(0, k) } }, h('i', { text: String(k + 1) }), h('span', { text: name })))));
    const sv = loadSave();
    if (sv) body.append(saveCard(sv));
    const id = STEPS[step][0];
    const head = (t, d) => body.append(h('div.tkstephead', null, h('h2', { text: t }), d ? h('p', { text: d }) : null));
    if (id === 'players') {
      head('Wer spielt mit?', 'Spieler aus den Profilen und Computer-Gegner. Bis zu 8 Panzer.');
    // Spieler
    body.append(h('h3.tksec', { text: solo ? 'Spieler (Zielscheiben spielt man allein)' : `Spieler (${lob.roster.length} von 8)` }));
    const list = h('div.tkroster');
    lob.roster.forEach((r, k) => {
      const typeBtn = h('button.tkrtype', { on: { click: (e) => menu(e.currentTarget, [
        { label: 'Mensch', icon: 'game', onClick: () => { r.cpu = 0; saveLob(); render(); } },
        ...[1, 2, 3, 4].map((lv) => ({ label: `Computer: ${['', 'Leicht', 'Mittel', 'Schwer', 'Profi'][lv]}`, icon: 'bolt', onClick: () => { r.cpu = lv; saveLob(); render(); } })),
      ]) } }, h('span', { text: r.cpu ? `Computer · ${['', 'Leicht', 'Mittel', 'Schwer', 'Profi'][r.cpu]}` : 'Mensch' }), icon('chev-down'));
      const g = garage(r.name);
      list.append(h('div.tkrrow', null,
        h('span.gdot', { style: { background: r.color } }), h('b.tkrname', { text: r.name }),
        !r.cpu && Object.values(g.up).some(Boolean) ? h('span.tkuptag', { title: 'Hat Upgrades aus der Garage' }, icon('arup'), h('span', { text: String(Object.values(g.up).reduce((a, b) => a + b, 0)) })) : null,
        mode.coop ? clsBtn(r) : null, solo ? null : r.net ? h('span.tkrnet', { text: 'Online' }) : typeBtn,
        lob.roster.length > (solo ? 1 : 2) || (mode.coop && lob.roster.length > 1) ? h('button.icbtn.tkrdel', { 'aria-label': `${r.name} entfernen`, on: { click: () => { if (r.net && net) net.kick(r.net); lob.roster.splice(k, 1); saveLob(); render(); netLobby(); } } }, icon('close')) : null));
    });
    if (mode.rush) list.append(h('div.tkrrow.boss', null, h('span.gdot', { style: { background: '#d8431c' } }), h('b.tkrname', { text: '3 Bosse' }), h('span.tkrnote', { text: 'Sandkönig, Sturmkönig, Lavakönig' })));
    else if (mode.waves) list.append(h('div.tkrrow.boss', null, h('span.gdot', { style: { background: '#c0392b' } }), h('b.tkrname', { text: '5 Wellen' }), h('span.tkrnote', { text: 'Computer-Panzer, jede Welle stärker, am Ende der Riesenpanzer' })));
    else if (mode.coop) {
      const bb = lob.roster.find((r) => r.name === lob.opts.bossBy);
      if (!bb) list.append(h('div.tkrrow.boss', null, h('span.gdot', { style: { background: '#e0a106' } }), h('b.tkrname', { text: 'Riesenpanzer' }), h('span.tkrnote', { text: 'Computer, viel Leben, doppelte Munition' })));
    }
    body.append(list);
    if (!solo) body.append(netCard());
    if (mode.coop && !mode.waves && lob.roster.some((r) => r.name === lob.opts.bossBy)) body.append(h('p.tksizehint', { text: `${lob.opts.bossBy} steuert den Riesenpanzer: viel Leben, 3 Aktionen pro Zug, dazu Schwarm-Angriff, Riesenkanone und Rammstoß. Alle anderen spielen zusammen gegen ihn. Zurück zum Computer-Boss: bei ${lob.opts.bossBy} eine andere Klasse wählen.` }));
    if (!solo && lob.roster.length < (mode.coop ? 7 : 8)) {
      const free = ps.filter((p) => !lob.roster.some((r) => r.name.toLowerCase() === p.name.toLowerCase()));
      body.append(h('div.tkaddrow', null,
        h('button.btn', { disabled: !free.length, on: { click: (e) => menu(e.currentTarget, free.map((p) => ({ label: p.name, icon: 'game', onClick: () => { lob.roster.push({ id: p.id, name: p.name, color: p.color, cpu: 0, team: nextTeam() }); saveLob(); render(); } }))) } }, icon('plus'), h('span', { text: free.length ? 'Spieler dazu' : 'Alle Spieler sind drin' })),
        h('button.btn', { on: { click: () => { const used = lob.roster.map((r) => r.name); const nm = BOT_NAMES.find((n) => !used.includes(n)) || `Bot ${lob.roster.length}`; const col = COLORS.find((c) => !lob.roster.some((r) => r.color === c)) || '#8a8f98'; lob.roster.push({ name: nm, color: col, cpu: lob.opts.cpu || 2, team: nextTeam() }); saveLob(); render(); } } }, icon('plus'), h('span', { text: 'Computer dazu' }))));
    }
    } else if (id === 'kind') {
      head('Was für ein Spiel?', 'Ein Rangspiel zählt für die Rangliste und die Spieler-Statistik.');
      const card = (on, ic, t, d, fn) => h('button.tkmode.tkkind' + (on ? '.on' : ''), { on: { click: fn } }, h('span.tkmodeic', null, icon(ic)), h('span.tkmodetx', null, h('b', { text: t }), h('small', { text: d })));
      body.append(h('div.tkmodes', null,
        card(lob.ranked !== false, 'trophy', 'Rangspiel', 'Zählt für Rangliste und Statistik', () => { lob.ranked = true; saveLob(); go(+1); }),
        card(lob.ranked === false, 'heart', 'Freundschaftsspiel', 'Nur zum Spaß, zählt nicht', () => { lob.ranked = false; saveLob(); go(+1); }),
        card(false, 'list', 'Liga starten', 'Mehrere Spieltage mit Tabelle, Auf- und Abstieg, Schrauben für die Garage', () => { tab = 'liga'; store.set('tkHubTab', 'liga'); render(); })));
    } else if (id === 'mode') {
      head('Welcher Modus?', null);
    // Modi
    body.append(h('div.tkmodes', null, ...MODES.map((m) => h('button.tkmode' + (m.id === lob.mode ? '.on' : ''), { on: { click: () => { lob.mode = m.id; fixRoster(); saveLob(); go(+1); } } },
      h('span.tkmodeic', null, icon(m.ic)), h('span.tkmodetx', null, h('b', { text: m.name }), h('small', { text: m.d })), m.own ? h('em.tknew', { text: 'Neu' }) : null))));
    } else if (id === 'map') {
      head('Welche Karte?', 'Fertige Karten oder eine eigene malen.');
      { const o = OPTS.find((q) => q.id === 'size'); body.append(h('div.tkopts', null, h('div.tkoptrow', null, h('span.tkoptlab', { text: 'Kartengröße' }), h('div.tkoptvals', null, ...o.vals.map(([v, l]) => h('button' + (lob.opts.size === v ? '.on' : ''), { text: l, on: { click: () => { lob.opts.size = v; saveLob(); render(); } } })))))); }
      if (lob.opts.size > 1) body.append(h('p.tksizehint', { text: 'Große Karten sind breiter als der Bildschirm: Die Kamera fährt mit. Zum Umsehen unten die Übersicht antippen oder mit zwei Fingern ziehen. Es gibt mehr Sprit.' }));
    // Karten
    body.append(h('h3.tksec', { text: 'Fertige Karten' }), h('div.tkmaps', null,
      mapCard({ id: 'random', name: 'Zufall', d: 'Jedes Mal eine andere Karte' }),
      ...MAPS.map(mapCard)));
    // Eigene Karten
    const mine = loadMyMaps();
    body.append(h('h3.tksec', { text: mine.length ? `Eigene Karten (${mine.length})` : 'Eigene Karten' }), h('div.tkmaps', null,
      h('button.tkmap.tknewmap', { on: { click: () => openEditor(null) } }, h('span.tknewmapic', null, icon('pen')), h('b', { text: 'Neue Karte malen' }), h('small', { text: 'Mit Stift oder Finger' })),
      ...mine.map((dm) => mapCard(myMapObj(dm)))));
    const sel = mine.find((dm) => dm.id === lob.map);
    if (sel) body.append(h('div.tkmymapbar', null, h('span', { text: `„${sel.name}“` }),
      h('button.tkoptreset', { on: { click: () => openEditor(sel) } }, icon('pen'), h('span', { text: 'Bearbeiten' })),
      h('button.tkoptreset', { on: { click: async () => { if (await confirmSheet('Karte löschen?', `„${sel.name}“ wird gelöscht.`, 'Löschen')) { saveMyMaps(loadMyMaps().filter((q) => q.id !== sel.id)); lob.map = 'random'; saveLob(); render(); } } } }, icon('trash'), h('span', { text: 'Löschen' }))));
    } else if (id === 'weather') {
      head('Welches Wetter?', 'Bei Regen sammelt sich Wasser in Mulden, Schnee bleibt liegen.');
    // Wetter
    body.append(h('div.tkchips', null, ...WEATHER.map((w) => h('button.tkchip' + (w.id === lob.weather ? '.on' : ''), { title: w.d, on: { click: () => { lob.weather = w.id; saveLob(); go(+1); } } }, h('b', { text: w.name }), h('small', { text: w.d })))));
    } else if (id === 'rules') {
      head('Regeln', 'Alles hat gute Standardwerte. Ändern ist freiwillig.');
      if (mode.coop) {
        body.append(h('h3.tksec', { text: 'Klassen' }), h('p.tksizehint', { text: 'Jeder sucht sich eine Klasse aus. Die Klasse bestimmt Waffen und wie viele Aktionen man pro Zug hat. Die Boss-Karte ist deutlich größer.' }));
        body.append(h('div.tkroster', null, ...lob.roster.map((r) => { const cl = CLS[r.cls || ''] || CLS['']; return h('div.tkrrow.tkclsrow', null, h('span.gdot', { style: { background: r.color } }), h('b.tkrname', { text: r.name }), clsBtn(r), h('span.tkrnote', { text: cl.d })); })));
        body.append(h('h3.tksec', { text: 'Optionen' }));
      }
      if (mode.teams) {
        body.append(h('h3.tksec', { text: 'Teams' }));
        if (mode.castle) body.append(h('p.tksizehint', { text: 'Blau verteidigt die Burg, Rot greift an.' }));
        if (mode.fort) body.append(h('p.tksizehint', { text: 'Blau gegen Rot, jedes Team hat eine Festung. Der erste Mensch im Team sucht den Platz aus.' }));
        if (mode.ctf) body.append(h('p.tksizehint', { text: 'Zwei Teams, jedes hat eine Basis mit Flagge.' }));
        body.append(h('div.tkroster', null, ...lob.roster.map((r) => h('div.tkrrow', null, h('span.gdot', { style: { background: r.color } }), h('b.tkrname', { text: r.name }),
          h('div.tkteams', null, ...TEAM_NAMES.slice(0, mode.castle || mode.ctf || mode.fort ? 2 : 4).map((tn, ti) => h('button' + ((r.team ?? 0) === ti ? '.on' : ''), { style: { '--tc': TEAM_COL[ti] }, 'aria-label': `Team ${tn}`, title: `Team ${tn}`, on: { click: () => { r.team = ti; saveLob(); render(); } } }, h('i'), h('span', { text: tn }))))))));
        body.append(h('h3.tksec', { text: 'Optionen' }));
      }
    // Optionen
    const opt = h('div.tkopts');
    [...OPTS].sort((a, b) => (b.id === 'ff') - (a.id === 'ff')).forEach((o) => {
      if (o.id === 'rounds' && mode.kind !== 'score') return;
      if (o.id === 'ff' && !mode.teams && !mode.coop) return;
      if (o.id === 'cpu' || o.id === 'size') return;
      opt.append(h('div.tkoptrow', null, h('span.tkoptlab', { text: o.name }), h('div.tkoptvals', null, ...o.vals.map(([v, l]) => h('button' + (lob.opts[o.id] === v ? '.on' : ''), { text: l, on: { click: () => { lob.opts[o.id] = v; saveLob(); render(); } } })))));
    });
    body.append(opt, h('button.tkoptreset', { text: 'Optionen zurücksetzen', on: { click: () => { lob.opts = defOpts(); saveLob(); render(); } } }));
    } else {
      head('Alles bereit?', 'Tipp auf eine Zeile, um sie zu ändern.');
      const row = (k, lab, val) => h('button.tksumrow', { on: { click: () => go(0, k) } }, h('small', { text: lab }), h('b', { text: val }), icon('right'));
      body.append(h('div.tksum', null,
        row(0, 'Spieler', lob.roster.map((r) => r.name).join(', ') + (mode.rush ? ' + 3 Bosse' : mode.waves ? ' + 5 Wellen' : mode.coop ? ' + Riesenpanzer' : '')),
        row(1, 'Spielart', kindName()),
        row(2, 'Modus', mode.name),
        row(3, 'Karte', mapName() + (lob.opts.size > 1 ? ` · ${lob.opts.size >= 2.6 ? 'Riesig' : 'Groß'}` : '')),
        row(4, 'Wetter', WEATHER.find((w) => w.id === lob.weather).name),
        mode.teams || mode.coop ? row(5, 'Team-Schaden', lob.opts.ff ? 'An' : 'Aus') : null,
        row(5, 'Regeln', OPTS.filter((o) => o.id !== 'cpu' && o.id !== 'size' && lob.opts[o.id] !== o.def).length ? `${OPTS.filter((o) => o.id !== 'cpu' && o.id !== 'size' && lob.opts[o.id] !== o.def).length} geändert` : 'Standard')));
    }
    // Leiste unten
    const last = step === STEPS.length - 1;
    body.append(h('div.tkstartbar', null,
      step > 0 ? h('button.btn.tkback', { on: { click: () => go(-1) } }, icon('left'), h('span', { text: 'Zurück' })) : null,
      problem ? h('small.tkwarn', { text: problem }) : h('small', { text: `${kindName()} · ${mode.name} · ${mapName()} · ${WEATHER.find((w) => w.id === lob.weather).name}` }),
      last ? null : h('button.btn.tknext', { on: { click: () => go(+1) } }, h('span', { text: 'Weiter' }), icon('right')),
      h('button.btn.primary.tkgo', { disabled: !!problem, on: { click: () => startMatch() } }, icon('play'), h('span', { text: last ? 'Los geht’s' : 'Start' }))));
  }
  // ---------- Gespeichertes Spiel ----------
  function loadSave() {
    try { const s = JSON.parse(localStorage.getItem('tkSave') || 'null'); return s && s.v === 1 && s.cfg && s.tanks ? s : null; } catch (e) { return null; }
  }
  function dropSave() { try { localStorage.removeItem('tkSave'); } catch (e) { /* egal */ } }
  function saveCard(sv) {
    const m = MODE[sv.cfg.mode] || MODE.ffa, mp = findMap(sv.cfg.map);
    const liga = sv.ctx && sv.ctx.kind === 'liga';
    const when = new Date(sv.time), today = new Date().toDateString() === when.toDateString();
    const t = `${today ? 'heute' : when.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}, ${when.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
    const alive = sv.tanks.filter((q) => !q.dead).length;
    const names = sv.cfg.players.map((p) => p.name).join(', ');
    return h('div.tksavecard', null,
      h('span.tksaveic', null, icon('restore')),
      h('div.tksavetx', null, h('b', { text: liga ? `Liga-Spieltag ${sv.ctx.day + 1} weiterspielen` : 'Gespeichertes Spiel weiterspielen' }),
        h('small', { text: `${m.name} · ${mp ? mp.name : 'Karte'} · Runde ${Math.floor(sv.turnsDone / Math.max(1, sv.tanks.length)) + 1} · ${alive} von ${sv.tanks.length} Panzern übrig` }),
        h('small', { text: `${names} · gespeichert ${t}` })),
      h('button.btn.tksavedel', { on: { click: async () => { if (await confirmSheet('Gespeichertes Spiel löschen?', 'Das Spiel kann danach nicht mehr weitergespielt werden.', 'Löschen')) { dropSave(); render(); } } } }, icon('trash'), h('span', { text: 'Löschen' })),
      h('button.btn.primary.tksavego', { on: { click: () => resumeSave(sv) } }, icon('play'), h('span', { text: 'Weiter' })));
  }
  function resumeSave(sv) {
    if (sv.ctx && sv.ctx.kind === 'liga') {
      const L = liga();
      if (L.day !== sv.ctx.day || L.days !== sv.ctx.days) { toast('Dieser Liga-Spieltag passt nicht mehr zur aktuellen Liga'); dropSave(); render(); return; }
      playDay(L, sv); return;
    }
    if (sv.ctx && sv.ctx.lob) { lob = { ...lob, ...sv.ctx.lob }; lob.opts = { ...defOpts(), ...lob.opts }; saveLob(); }
    startMatch(sv);
  }
  function nextTeam() { const m = MODE[lob.mode]; if (!m.teams) return 0; const c = [0, 0]; lob.roster.forEach((r) => { if (r.team < 2) c[r.team || 0]++; }); return c[0] <= c[1] ? 0 : 1; }
  function fixRoster() {
    const m = MODE[lob.mode];
    if (m.kind === 'solo') { const hmn = lob.roster.find((r) => !r.cpu) || { name: ps[0].name, color: ps[0].color, cpu: 0 }; lob.roster = [{ ...hmn, cpu: 0 }]; }
    else if (lob.roster.length < 2 && !m.coop) lob.roster.push({ name: 'Computer', color: '#8a8f98', cpu: 2, team: 1 });
    if (m.teams) lob.roster.forEach((r, k) => { if (r.team == null || r.team > 3) r.team = k % 2; });
  }
  function rosterProblem(m) {
    if (m.kind === 'solo') return lob.roster.length === 1 && !lob.roster[0].cpu ? '' : 'Zielscheiben spielt man allein.';
    if (m.waves) return lob.roster.some((r) => !r.cpu) ? '' : 'Mindestens ein Mensch muss mitspielen.';
    if (m.coop) { const bb = lob.roster.find((r) => r.name === lob.opts.bossBy); if (bb) return lob.roster.length >= 2 ? '' : 'Gegen den Spieler-Boss braucht es mindestens einen weiteren Panzer.'; return lob.roster.length >= 1 && lob.roster.some((r) => !r.cpu) ? '' : 'Mindestens ein Mensch muss mitspielen.'; }
    if (lob.roster.length < 2) return 'Mindestens zwei Panzer.';
    if (m.ctf && (!lob.roster.some((r) => !r.team) || !lob.roster.some((r) => r.team))) return 'Mindestens ein Panzer in Blau und einer in Rot.';
    if (m.fort && (!lob.roster.some((r) => !r.team) || !lob.roster.some((r) => r.team))) return 'Mindestens ein Panzer in Blau und einer in Rot.';
    if (m.castle && (!lob.roster.some((r) => !r.team) || !lob.roster.some((r) => r.team))) return 'Mindestens ein Panzer in Blau (verteidigt) und einer in Rot (greift an).';
    if (m.teams && new Set(lob.roster.map((r) => r.team || 0)).size < 2) return 'Verteil die Spieler auf mindestens zwei Teams.';
    if (!lob.roster.some((r) => !r.cpu)) return '';
    return '';
  }
  function mapCard(m) {
    const cv = h('canvas.tkmapcv', { width: 240, height: 120 });
    drawMapPreview(cv, m);
    return h('button.tkmap' + (m.id === lob.map ? '.on' : ''), { on: { click: () => { lob.map = m.id; saveLob(); render(); } } }, cv, h('b', { text: m.name }), h('small', { text: m.d }));
  }
  async function openEditor(dm) {
    const scroll = fx.stage.scrollTop;
    const id = await editMap(fx, dm);
    if (fx.signal.aborted) return;
    if (id) { lob.map = id; saveLob(); }
    render(); if (!id) fx.stage.scrollTop = scroll;
  }
  function buildCfg(mode, mapId, weather, roster, opts) {
    const bb = mode.coop && !mode.waves ? roster.find((r) => r.name === opts.bossBy) : null;
    const players = roster.filter((r) => r !== bb).map((r) => ({ name: r.name, color: r.color, cpu: r.cpu || 0, team: mode.castle || mode.ctf || mode.fort ? (r.team ? 1 : 0) : r.team ?? 0, cls: mode.coop ? r.cls || '' : '', net: r.net || null }));
    if (bb) players.push({ name: bb.name, color: bb.color, cpu: bb.cpu ? Math.min(4, bb.cpu + 1) : 0, boss: true, team: 1, egg: !!opts.egg });
    else if (mode.castle) players.push({ name: 'Burg', color: '#4f7cff', cpu: 1, team: 0, castle: true });
    else if (mode.fort) players.push({ name: 'Festung Blau', color: '#4f7cff', cpu: 1, team: 0, castle: true }, { name: 'Festung Rot', color: '#e0483e', cpu: 1, team: 1, castle: true });
    else if (mode.rush) { const cpu = Math.min(4, (opts.cpu || 2) + 1); [['Sandkönig', '#d9a441', 'sand'], ['Sturmkönig', '#3d7fd6', 'rain'], ['Lavakönig', '#d8431c', 'lava']].forEach(([name, color, bk]) => players.push({ name, color, cpu, boss: true, team: 1, foe: true, bk })); }
    else if (mode.waves) {   // Wellen-Überleben: Gegner-Vorrat, wird pro Welle neu ins Spiel geholt
      const n = Math.min(5, 2 + players.length), cpu = Math.min(4, opts.cpu || 2), nm = ['Rost', 'Krawall', 'Schrott', 'Brummer', 'Rabauke'], col = ['#c0392b', '#8e44ad', '#d35400', '#7f8c8d', '#a93226'];
      for (let k = 0; k < n; k++) players.push({ name: nm[k], color: col[k], cpu, team: 1, foe: true });
      players.push({ name: 'Riesenpanzer', color: '#e0a106', cpu: Math.min(4, cpu + 1), boss: true, team: 1, foe: true });
    }
    else if (mode.coop) players.push({ name: 'Riesenpanzer', color: '#e0a106', cpu: Math.min(4, (opts.cpu || 2) + 1), boss: true, team: 1 });
    return { players, mode: mode.id, map: mapId, weather, opts };
  }
  async function startMatch(resume) {
    const mode = MODE[lob.mode];
    // Easter Egg: Joel als Riesenpanzer wird gefragt, ob er winzig spielen will
    let egg = false;
    if (!resume && mode.coop && !mode.waves && /^joel$/i.test((lob.opts.bossBy || '').trim()) && lob.roster.some((r) => r.name === lob.opts.bossBy)) egg = !!(await sheet('Easter Egg gefunden!', (body, close) => body.append(
      h('p.dlgtext', { text: 'Joel, willst du das Easter Egg spielen? Dann bist du kein Riesenpanzer, sondern ein winziger Panzer, aber mit doppelt so viel Leben, doppeltem Tempo und doppelter Reichweite.' }),
      h('div.dlgactions', null, h('button.btn', { text: 'Nein', on: { click: () => close(false) } }), h('button.btn.primary', { text: 'Ja, winzig!', on: { click: () => close(true) } })))));
    for (;;) {
      fx.stage.replaceChildren();
      const cfg = resume ? { ...resume.cfg, resume } : buildCfg(mode, lob.map, lob.weather, lob.roster, { ...lob.opts, egg });
      cfg.saveCtx = { kind: 'match', lob: JSON.parse(JSON.stringify(lob)) };
      const online = !!(net && cfg.players.some((p) => p.net));
      if (online) { cfg.net = net; cfg.noSave = true; }
      resume = null; inMatch = true;
      const res = await battle(fx, cfg);
      inMatch = false;
      if (!res || fx.signal.aborted) return;
      if (res.solo) { const old = store.get('tkTargetBest', 0), rec = res.solo.all && (!old || res.solo.shots < old); if (rec) store.set('tkTargetBest', res.solo.shots); res.rec = rec; res.old = old; if (res.solo.all) try { recordScore('tanksTargets', lob.roster[0], res.solo.shots, true); } catch (e) { /* egal */ } }
      else if (lob.ranked !== false && !online) { recordLadder(res.ranking); recordProfiles(res); }
      if (online) net.broadcast({ t: 'res', txt: res.ranking[0] ? (res.ranking[0].tie ? 'Unentschieden' : res.ranking[0].name) : '' });
      const next = await resultCard(res, mode);
      if (next !== 'again') { render(); return; }
    }
  }
  // Ergebnis auch in den Spielerprofilen zählen (nur bei genau zwei Panzern, wie bei Duellen)
  function recordProfiles(res) {
    if (lob.roster.length !== 2 || MODE[lob.mode].coop) return;
    const [A, B] = lob.roster, w = res.winner;
    try {
      if (!A.cpu && !B.cpu) recordDuel('tanks', A, B, { w });
      else if (!A.cpu) recordCpu('tanks', A, { w }, false);
      else if (!B.cpu) recordCpu('tanks', B, { w }, true);
    } catch (e) { /* Profile sind optional */ }
  }
  function resultCard(res, mode, extra, doneLabel = 'Zur Tabelle', againLabel = '') {
    return new Promise((resolve) => {
      const tm = mode.teams || mode.coop;
      const w0 = res.ranking[0];
      let title, sub = '';
      if (res.solo) { title = res.solo.all ? `${res.solo.shots} Schüsse` : `${res.solo.hit} von 7 Scheiben`; sub = res.solo.all ? (res.rec ? (res.old ? `Neuer Rekord! Vorher ${res.old}.` : 'Dein erster Rekord.') : `Rekord: ${res.old} Schüsse`) : 'Nicht alle getroffen. Nochmal?'; }
      else if (w0.tie) title = 'Unentschieden';
      else if (mode.fort) { title = w0.team === 0 ? 'Blau gewinnt!' : 'Rot gewinnt!'; sub = 'Festungskrieg'; }
      else if (mode.castle) { title = w0.team === 0 ? 'Die Burg hält!' : 'Die Burg ist gefallen!'; sub = w0.team === 0 ? 'Team Blau hat die Burg verteidigt.' : 'Team Rot hat die Burg erobert.'; }
      else if (mode.rush) { const bn = ['Sandkönig', 'Sturmkönig', 'Lavakönig'][(res.wave || 1) - 1] || 'Der Boss'; title = w0.team === 0 ? 'Alle Bosse besiegt!' : `${bn} war zu stark`; sub = w0.team === 0 ? 'Sandkönig, Sturmkönig und Lavakönig sind Geschichte.' : `Besiegt: ${Math.max(0, (res.wave || 1) - 1)} von 3 Bossen.`; }
      else if (mode.waves) { title = w0.team === 0 ? 'Alle Wellen überlebt!' : `Welle ${res.wave || '?'} war zu stark`; sub = w0.team === 0 ? 'Das Team hat alle 5 Wellen und den Riesenpanzer geschafft.' : `Geschafft: ${Math.max(0, (res.wave || 1) - 1)} von 5 Wellen.`; }
      else if (mode.coop) title = w0.team === 0 ? 'Das Team gewinnt!' : 'Der Riesenpanzer gewinnt!';
      else if (tm) title = `Team ${TEAM_NAMES[w0.team] || w0.team + 1} gewinnt!`;
      else title = `${w0.name} gewinnt!`;
      if (mode.ctf && res.caps) sub = `Flaggen: Blau ${res.caps[0]} zu ${res.caps[1]} Rot`;
      const card = h('div.grescard.tkres', null,
        h('span.gresic', { style: { color: res.solo ? '#e0a106' : w0.color } }, icon(res.solo ? 'target' : 'trophy')),
        h('b', { text: title }), sub ? h('small', { text: sub }) : null);
      if (!res.solo) {
        const sc = mode.kind === 'score';
        card.append(h('div.tkrestab', null,
          h('div.tkresrow.head', null, h('span', { text: 'Platz' }), h('span', { text: 'Spieler' }), h('span', { text: sc ? 'Punkte' : 'Leben' }), h('span', { text: 'Abschüsse' }), h('span', { text: 'Schaden' })),
          ...res.ranking.map((r) => h('div.tkresrow', null, h('span.tkplace', { text: `${r.place}.` }), h('span.tkresname', null, h('span.gdot', { style: { background: r.color } }), h('b', { text: r.name }), tm ? h('small', { text: mode.coop ? (r.team ? (mode.waves && !mode.rush ? 'Welle' : 'Boss') : 'Team') : TEAM_NAMES[r.team] }) : null), h('span', { text: String(sc ? r.score : r.hp) }), h('span', { text: String(r.kills) }), h('span', { text: String(r.dmg) })))));
      }
      if (extra) card.append(extra);
      card.append(h('div.gresbtns', null,
        h('button.btn', { text: extra ? doneLabel : 'Zum Menü', on: { click: () => resolve('done') } }),
        extra && !againLabel ? null : h('button.btn.primary', { text: againLabel || 'Nochmal', on: { click: () => resolve('again') } })));
      fx.stage.querySelectorAll('.gres').forEach((el) => el.remove());
      fx.stage.append(h('div.gres.tkresbg', null, card));
    });
  }

  // ---------- Liga ----------
  // ---------- Story-Kampagne ----------
  // ---------- Kartenkrieg (Echtzeit-Roguelike, js/tankrogue.js) ----------
  function rogueTab(body) {
    const st = store.get('tkRogue', { pick: ps.slice(0, 1).map((p) => p.name), bots: 1, cpu: 2, target: 5, who: 'all' });
    st.pick = st.pick.filter((n) => ps.some((p) => p.name === n)).slice(0, 2);
    const save = () => store.set('tkRogue', st);
    body.append(h('div.ghero.tkligahero', null, h('span.gheroic', null, icon('cards')),
      h('div.gherotx', null, h('b', { text: 'Kartenkrieg' }), h('small', { text: 'Echtzeit: alle fahren, springen und schießen gleichzeitig. Jeder startet nur mit der Standardkanone. Nach jeder Runde wählst du 1 von 5 Karten, die deinen Panzer verändern. Wer zuerst genug Runden gewinnt, gewinnt.' }))));
    body.append(h('h3.tksec', { text: 'Wer spielt an diesem Gerät? (höchstens 2)' }), h('div.tkchips', null, ...ps.map((p) => h('button.tkchip' + (st.pick.includes(p.name) ? '.on' : ''), { on: { click: () => {
      if (st.pick.includes(p.name)) st.pick = st.pick.filter((n) => n !== p.name); else { st.pick.push(p.name); if (st.pick.length > 2) st.pick.shift(); }
      save(); render(); } } }, h('span.gdot', { style: { background: p.color } }), h('b', { text: p.name })))));
    const row = (lab, vals, cur, set) => h('div.tkoptrow', null, h('span.tkoptlab', { text: lab }), h('div.tkoptvals', null, ...vals.map(([v, l]) => h('button' + (cur === v ? '.on' : ''), { text: l, on: { click: () => { set(v); save(); render(); } } }))));
    body.append(h('div.tkopts', null,
      row('Spielart', [['real', 'Echtzeit'], ['turn', 'Runden (abwechselnd)']], st.mode || 'real', (v) => { st.mode = v; }),
      row('Computer-Gegner', [0, 1, 2, 3].map((n) => [n, String(n)]), st.bots, (v) => { st.bots = v; }),
      row('Computer-Stärke', [[1, 'Leicht'], [2, 'Mittel'], [3, 'Schwer']], st.cpu, (v) => { st.cpu = v; }),
      row('Siege zum Gewinnen', [[3, '3'], [5, '5'], [7, '7'], [10, '10'], [0, 'Endlos']], st.target, (v) => { st.target = v; }),
      row('Wer wählt Karten?', [['all', 'Alle'], ['lose', 'Nur Verlierer']], st.who, (v) => { st.who = v; })));
    const onl = lob.roster.filter((r) => r.net);
    body.append(h('h3.tksec', { text: 'Online mitspielen' }), netCard());
    if (onl.length) body.append(h('div.tkchips', null, ...onl.map((r) => h('span.tkchip.on', null, h('span.gdot', { style: { background: r.color } }), h('b', { text: `${r.name} (online)` })))));
    const total = st.pick.length + st.bots + onl.length;
    const bad = !st.pick.length ? 'Wähle mindestens einen Spieler.' : st.mode === 'turn' && onl.length ? 'Runden-Modus geht noch nicht online – stell auf Echtzeit.' : total < 2 ? 'Mindestens zwei Panzer (nimm einen Computer dazu oder lade jemanden online ein).' : total > 8 ? 'Höchstens 8 Panzer: nimm Computer-Gegner raus.' : '';
    body.append(h('div.tkstartbar', null, h('small' + (bad ? '.tkwarn' : ''), { text: bad || `${total} Panzer · ${st.mode === 'turn' ? 'Runden · ' : ''}${st.target ? `${st.target} Siege` : 'endlos'}` }),
      h('button.btn.primary.tkgo', { disabled: !!bad, on: { click: () => playRogue(st) } }, icon('play'), h('span', { text: 'Kartenkrieg starten' }))));
    body.append(h('h3.tksec', { text: 'Steuerung' }), h('div.tkrkeys', null,
      h('p', null, h('b', { text: 'Runden: ' }), h('span', { text: 'Abwechselnd, wie bei Angry Birds: Am eigenen Panzer ziehen und loslassen = Sprung (einmal pro Zug). Woanders ziehen und loslassen = Schuss, je weiter gezogen, desto stärker. Die Flugbahn siehst du vorher. Nach dem Schuss ist der Nächste dran.' })),
      h('p', null, h('b', { text: 'Touch: ' }), h('span', { text: 'Pro Spieler zwei Sticks. Links fahren, nach oben schieben = springen (halten = Düse). Rechts zielen, Knopf ganz nach außen = Dauerfeuer. Zu zweit: Spieler 1 links, Spieler 2 rechts.' })),
      h('p', null, h('b', { text: 'Spieler 1: ' }), h('span', { text: ROGUE_KEYS.p1 })),
      h('p', null, h('b', { text: 'Spieler 2: ' }), h('span', { text: ROGUE_KEYS.p2 }))));
    const cat = store.get('tkRogueCat', 'all'), shown = ROGUE_CARDS.filter((c) => cat === 'all' || c.cat === cat);
    body.append(h('h3.tksec', { text: `Alle ${ROGUE_CARDS.length} Karten` }), h('div.tkchips.tkrcats', null,
      ...[['all', 'Alle', '#8a8f98'], ...Object.entries(ROGUE_CATS).map(([k, v]) => [k, v.name, v.col])].map(([k, l, col]) => h('button.tkchip' + (cat === k ? '.on' : ''), { on: { click: () => { store.set('tkRogueCat', k); render(); } } }, h('span.gdot', { style: { background: col } }), h('b', { text: `${l} (${k === 'all' ? ROGUE_CARDS.length : ROGUE_CARDS.filter((c) => c.cat === k).length})` })))),
      h('div.tkrbook', null, ...shown.map((c) => h('div.tkrcard', { style: { '--c': ROGUE_CATS[c.cat].col } },
      h('span.tkrcardtop', null, h('i', { text: ROGUE_CATS[c.cat].name }), h('em', { text: ROGUE_RARE[c.rar].name })), h('b', { text: c.name }), h('small', { text: c.d }),
      h('span.trgcardstats', null, ...c.up.map((t) => h('span.up', { text: t })), ...c.down.map((t) => h('span.down', { text: t })))))));
  }
  async function playRogue(st) {
    const players = st.pick.map((n) => { const p = ps.find((q) => q.name === n); const g = garage(p.name); return { id: p.id, name: p.name, color: p.color, cpu: 0, body: g.body, pat: g.pat }; });
    for (const r of lob.roster.filter((q) => q.net && net && net.guests.has(q.net))) players.push({ name: r.name, color: players.some((p) => p.color === r.color) ? (COLORS.find((c) => !players.some((p) => p.color === c)) || r.color) : r.color, cpu: 0, net: r.net });
    for (let k = 0; k < st.bots; k++) { const nm = BOT_NAMES.find((n) => !players.some((p) => p.name === n)) || `Bot ${k + 1}`; players.push({ name: nm, color: COLORS.find((c) => !players.some((p) => p.color === c)) || '#8a8f98', cpu: st.cpu }); }
    fx.stage.replaceChildren();
    const m = await import('./tankrogue.js');
    const online = !!(net && players.some((p) => p.net));
    inMatch = true;
    try { await m.rogue(fx, { players, target: st.target, pick: st.who, turns: st.mode === 'turn' && !online, net: online ? net : null, debug: window.__rgDebug }); } finally { inMatch = false; }
    if (!fx.signal.aborted) render();
  }
  function storyTab(body) {
    const S = loadStory(), n = S.done.length, all = MISSIONS.length;
    body.append(h('div.tkligahead', null,
      h('div', null, h('b', { text: 'Der Tintenkaiser' }), h('small', { text: n >= all ? 'Kampagne geschafft! Du hast das Papierland befreit.' : `${n} von ${all} Missionen geschafft` })),
      n < all ? h('button.btn.primary.tkgo', { on: { click: () => missionSheet(MISSIONS.findIndex((m, k) => !S.done.includes(k) && unlocked(S, k))) } }, icon('play'), h('span', { text: n ? 'Weiter' : 'Story starten' })) : null));
    body.append(h('div.tkstbar', null, h('i', { style: { width: `${Math.round(n / all * 100)}%` } })));
    for (const c of CHAPTERS) {
      body.append(h('h3.tksec', { text: `Kapitel ${c.id}: ${c.name}` }), h('p.tksizehint', { text: c.d }));
      body.append(h('div.tkstory', null, ...MISSIONS.map((m, k) => [m, k]).filter(([m]) => m.ch === c.id).map(([m, k]) => {
        const done = S.done.includes(k), open = unlocked(S, k);
        return h('button.tkmis' + (done ? '.done' : '') + (open ? '' : '.lock'), { disabled: !open, on: { click: () => missionSheet(k) } },
          h('span.tkmisn', { text: done ? '✓' : String(k + 1) }),
          h('span.tkmistx', null, h('b', { text: m.title }), h('small', { text: open ? `${MODE[m.mode].name} · ${findMap(m.map) ? findMap(m.map).name : m.map}` : 'Noch gesperrt' })));
      })));
    }
  }
  async function missionSheet(k) {
    const m = MISSIONS[k]; if (!m) return;
    const go = await sheet(`Mission ${k + 1}: ${m.title}`, (b, close) => b.append(
      h('p.dlgtext', { text: m.text }),
      h('p.tkmisgoal', null, h('b', { text: 'Ziel: ' }), h('span', { text: m.goal })),
      h('small.tksizehint', { text: `${MODE[m.mode].name} · ${findMap(m.map) ? findMap(m.map).name : m.map}${m.allies && m.allies.length ? ` · mit ${m.allies.map((a) => a.name).join(', ')}` : ''}` }),
      h('div.dlgactions', null, h('button.btn', { text: 'Später', on: { click: () => close(false) } }), h('button.btn.primary', { text: 'Los!', on: { click: () => close(true) } }))));
    if (!go) return;
    if (m.talk && m.talk.length) { const ok = await talkScene(m.talk); if (ok === 'quit') { render(); return; } }
    playMission(k);
  }
  // Gespräch vor der Mission: Figurenbilder links/rechts, Sprechblase, Tippen = weiter
  function portrait(c, on) {
    const cv = h('canvas.tktalkpic', { width: 360, height: 300 }), x = cv.getContext('2d'), dark = isDark(), ink = inkOf(dark);
    const g = x.createRadialGradient(180, 170, 20, 180, 170, 170); g.addColorStop(0, c.color + '55'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 360, 300);
    if (c.kind === 'dwarf') {
      const P = 16, X0 = 180, Y0 = 280, f = c.side ? -1 : 1, px = (cx, cy, col, w = 1, hh = 1) => { x.fillStyle = col; x.fillRect(X0 + (f > 0 ? cx : -cx - w) * P, Y0 - cy * P, w * P, hh * P); };
      px(-4, 1, '#3a2a1e', 3, 1); px(1, 1, '#3a2a1e', 3, 1); px(-4, 8, '#6b4a2e', 8, 7); px(-3, 12, '#f1c9a5', 6, 4); px(-4, 10, '#e8e2d6', 8, 3); px(-2, 8, '#e8e2d6', 4, 2);
      px(-4, 14, c.color, 8, 2); px(-3, 15, c.color, 6, 1); px(-1, 16, c.color, 2, 1); px(-1, 12, '#1d1d1d', 1, 1); px(2, 12, '#1d1d1d', 1, 1);
      x.save(); x.translate(X0 + f * 10, Y0 - 9 * P); x.rotate(f > 0 ? -0.45 : Math.PI + 0.45); x.fillStyle = '#3d4a2e'; x.fillRect(-60, -14, 170, 28); x.fillStyle = '#e0483e'; x.fillRect(100, -14, 14, 28); x.restore();
    } else {
      x.save(); x.translate(180, 250); const sc = c.kind === 'boss' ? 4.6 : 3.6; x.scale(c.side ? -sc : sc, sc);
      paintTank(x, { color: c.color, body: c.kind === 'boss' ? 'crown' : 'classic', pat: c.kind === 'boss' ? 'gold' : '', ang: 40, roll: 0, kick: 0, wind: 1, tm: 0 }, dark, ink); x.restore();
    }
    cv.classList.toggle('on', !!on); return cv;
  }
  function talkScene(lines) {
    return new Promise((resolve) => {
      let i = 0; const me0 = ps[0];
      const who = (k) => (k === 'du' ? { ...CAST.du, name: me0.name, color: me0.color || CAST.du.color } : CAST[k] || { name: k, color: '#888', kind: 'tank', side: 1 });
      const wrap = h('div.tktalk'), L = h('div.tktalkL'), Rr = h('div.tktalkR'), bub = h('div.tktalkbub'), nm = h('b'), tx = h('p');
      const next = h('button.btn.primary', { text: 'Weiter', on: { click: (e) => { e.stopPropagation(); step(); } } });
      const skip = h('button.btn', { text: 'Überspringen', on: { click: (e) => { e.stopPropagation(); done('ok'); } } });
      bub.append(nm, tx, h('div.tktalkbtns', null, skip, next));
      wrap.append(h('div.tktalkstage', null, L, Rr), bub);
      wrap.addEventListener('click', () => step());
      function done(v) { wrap.remove(); resolve(v); }
      function show() {
        const [k, t] = lines[i], c = who(k);
        const left = lines.map((l) => who(l[0])).filter((q) => !q.side), right = lines.map((l) => who(l[0])).filter((q) => q.side);
        const lc = c.side ? (left[0] || null) : c, rc = c.side ? c : (right[0] || null);
        L.replaceChildren(...(lc ? [portrait(lc, !c.side)] : [])); Rr.replaceChildren(...(rc ? [portrait(rc, !!c.side)] : []));
        nm.textContent = c.name; nm.style.color = c.color; tx.textContent = t; bub.classList.toggle('right', !!c.side);
        next.textContent = i === lines.length - 1 ? 'Los geht\u2019s!' : 'Weiter';
      }
      function step() { i++; if (i >= lines.length) done('ok'); else show(); }
      fx.stage.append(wrap); show();
    });
  }
  async function playMission(k) {
    const m = MISSIONS[k], mode = MODE[m.mode], me0 = ps[0];
    for (;;) {
      fx.stage.replaceChildren();
      const roster = [{ name: me0.name, color: me0.color, cpu: 0, team: 0, cls: mode.coop ? 'assault' : '' }, ...(m.allies || []).map((a, j) => ({ ...a, team: 0, cls: mode.coop ? ['engineer', 'medic'][j % 2] : '' })), ...(m.foes || []).map((f) => ({ ...f, team: 1 }))];
      const cfg = buildCfg(mode, m.map, m.weather, roster, { ...defOpts(), cpu: m.cpu || 2 });
      if (m.boss) { const b = cfg.players.find((p) => p.boss); if (b) Object.assign(b, m.boss, { cpu: Math.min(4, (m.cpu || 2) + 1) }); }
      cfg.noSave = true; if (m.squads && m.squads.length) cfg.squads = m.squads;
      const res = await battle(fx, cfg);
      if (!res || fx.signal.aborted) { if (!fx.signal.aborted) render(); return; }
      const mine = res.ranking.find((r) => r.name === me0.name && !r.cpu), win = !!(mine && mine.place === 1 && !res.ranking[0].tie);
      const S = loadStory(); let reward = '';
      if (win && !S.done.includes(k)) { S.done.push(k); saveStory(S); const g = garage(me0.name), add = k === MISSIONS.length - 1 ? 10 : 2; g.bolts += add; saveGarage(me0.name, g); reward = `+${add} Schrauben für die Garage`; }
      const last = k === MISSIONS.length - 1;
      const extra = h('div.tkresextra', null, h('b', { text: win ? (last ? 'Der Tintenkaiser ist besiegt! Das Papierland ist frei!' : 'Mission geschafft!') : 'Mission nicht geschafft' }), h('small', { text: win ? (reward || 'Schon früher geschafft') + (last ? '' : ` · Nächste: ${MISSIONS[k + 1].title}`) : `Ziel: ${m.goal} Versuch es nochmal!` }));
      const next = await resultCard(res, mode, extra, 'Zur Story', win ? (last ? '' : 'Nächste Mission') : 'Nochmal');
      if (next !== 'again') { tab = 'story'; render(); return; }
      if (!win) continue;
      tab = 'story'; render(); return missionSheet(k + 1);
    }
  }
  function ligaTab(body) {
    const L = liga();
    if (!L) return ligaSetup(body);
    const done = L.day >= L.days;
    const rows = ligaTable(L);
    body.append(h('div.tkligahead', null,
      h('div', null, h('b', { text: done ? 'Liga beendet' : `Spieltag ${L.day + 1} von ${L.days}` }), h('small', { text: done ? `Meister: ${rows[0].name}` : nextDayText(L) })),
      done ? h('button.btn.primary', { text: 'Neue Liga', on: { click: () => { saveLiga(null); render(); } } })
        : h('button.btn.primary.tkgo', { on: { click: () => playDay(L) } }, icon('play'), h('span', { text: `Spieltag ${L.day + 1} spielen` }))));
    if (done) body.append(h('div.tkchamp', null, h('span.tkchampic', null, icon('trophy')), h('div', null, h('b', { text: `${rows[0].name} ist Liga-Meister!` }), h('small', { text: L.rewardText || '' }))));
    body.append(h('h3.tksec', { text: 'Tabelle' }), tableEl(rows, L));
    if (L.hist.length) body.append(h('h3.tksec', { text: 'Rangverlauf' }), chartEl(L));
    if (L.log.length) body.append(h('h3.tksec', { text: 'Spieltage' }), h('div.tklog', null, ...L.log.slice().reverse().map((d, k) => h('div.tklogrow', null, h('b', { text: `${L.log.length - k}.` }), h('span', { text: `${MODE[d.mode].name} · ${findMap(d.map) ? findMap(d.map).name : d.map}` }), h('span.tklogwin', null, h('span.gdot', { style: { background: d.winColor } }), h('span', { text: d.winner }))))));
    body.append(h('button.tkoptreset', { text: done ? 'Liga löschen' : 'Liga abbrechen', on: { click: async () => { if (await confirmSheet(done ? 'Liga löschen?' : 'Liga abbrechen?', 'Tabelle und Rangverlauf dieser Liga werden gelöscht. Schrauben gibt es nur am Ende einer Liga.', 'Abbrechen')) { saveLiga(null); render(); } } } }));
  }
  const nextDayText = (L) => { const d = L.plan[L.day]; return `Nächster: ${MODE[d.mode].name} auf ${(findMap(d.map) || { name: 'Zufall' }).name}`; };
  function ligaSetup(body) {
    const st = store.get('tkLigaSetup', { pick: ps.slice(0, 2).map((p) => p.name), bots: ps.length < 2 ? 3 : 2, days: 6, mix: 'mix', cpu: 2 });
    const save = () => store.set('tkLigaSetup', st);
    body.append(h('div.ghero.tkligahero', null, h('span.gheroic', null, icon('trophy')),
      h('div.gherotx', null, h('b', { text: 'Panzer-Liga' }), h('small', { text: `Alle spielen an jedem Spieltag gegeneinander. Punkte nach Platz (${LIGA_PTS.slice(0, 4).join(', ')} …) plus 1 pro Abschuss. Am Ende gibt es Schrauben für die Garage: Platz 1 bekommt 3, Platz 2 bekommt 2, Platz 3 bekommt 1.` }))));
    body.append(h('h3.tksec', { text: 'Wer spielt mit?' }), h('div.tkchips', null, ...ps.map((p) => h('button.tkchip' + (st.pick.includes(p.name) ? '.on' : ''), { on: { click: () => { st.pick = st.pick.includes(p.name) ? st.pick.filter((n) => n !== p.name) : [...st.pick, p.name]; save(); render(); } } }, h('span.gdot', { style: { background: p.color } }), h('b', { text: p.name })))));
    const total = st.pick.length + st.bots;
    const row = (lab, vals, cur, set) => h('div.tkoptrow', null, h('span.tkoptlab', { text: lab }), h('div.tkoptvals', null, ...vals.map(([v, l]) => h('button' + (cur === v ? '.on' : ''), { text: l, on: { click: () => { set(v); save(); render(); } } }))));
    body.append(h('div.tkopts', null,
      row('Computer-Gegner', [0, 1, 2, 3, 4, 5, 6].map((n) => [n, String(n)]), st.bots, (v) => { st.bots = v; }),
      row('Computer-Stärke', [[1, 'Leicht'], [2, 'Mittel'], [3, 'Schwer'], [4, 'Profi']], st.cpu, (v) => { st.cpu = v; }),
      row('Spieltage', [[4, '4'], [6, '6'], [8, '8'], [10, '10']], st.days, (v) => { st.days = v; }),
      row('Modi', [['mix', 'Gemischt'], ['ffa', 'Jeder gegen jeden'], ['points', 'Punktejagd']], st.mix, (v) => { st.mix = v; })));
    const bad = total < 2 ? 'Mindestens zwei Teilnehmer.' : total > 8 ? 'Höchstens 8 Teilnehmer.' : '';
    body.append(h('div.tkstartbar', null, h('small' + (bad ? '.tkwarn' : ''), { text: bad || `${total} Teilnehmer, ${st.days} Spieltage` }),
      h('button.btn.primary.tkgo', { disabled: !!bad, on: { click: () => {
        const used = [];
        const parts = [...st.pick.map((n) => { const p = ps.find((q) => q.name === n); return { name: p.name, color: p.color, cpu: 0 }; })];
        for (let k = 0; k < st.bots; k++) { const nm = BOT_NAMES.find((n) => !used.includes(n) && !parts.some((p) => p.name === n)); used.push(nm); parts.push({ name: nm, color: COLORS.find((c) => !parts.some((p) => p.color === c)) || '#8a8f98', cpu: st.cpu }); }
        const plan = Array.from({ length: st.days }, (_, k) => ({ mode: st.mix === 'mix' ? LIGA_MODES[k % LIGA_MODES.length] : st.mix, map: MAPS[(Math.random() * MAPS.length) | 0].id }));
        if (st.mix === 'mix') plan.sort(() => Math.random() - 0.5);
        saveLiga({ parts: parts.map((p) => ({ ...p, pts: 0, wins: 0, kills: 0, dmg: 0, played: 0 })), days: st.days, day: 0, plan, hist: [], log: [] });
        render();
      } } }, icon('play'), h('span', { text: 'Liga starten' }))));
  }
  function ligaTable(L) {
    return L.parts.map((p, i) => ({ ...p, i })).sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.kills - a.kills || b.dmg - a.dmg);
  }
  function tableEl(rows, L) {
    const prev = L.hist.length > 1 ? L.hist[L.hist.length - 2] : null;
    return h('div.tktable', null,
      h('div.tktrow.head', null, h('span', { text: '#' }), h('span'), h('span', { text: 'Spieler' }), h('span', { text: 'Sp' }), h('span', { text: 'Siege' }), h('span', { text: 'Absch.' }), h('span', { text: 'Punkte' })),
      ...rows.map((r, k) => {
        const was = prev ? prev[r.i] : null, mv = was ? was - (k + 1) : 0;
        return h('div.tktrow' + (k === 0 && L.hist.length ? '.lead' : ''), null,
          h('span.tkrank', { text: String(k + 1) }),
          h('span.tkmove' + (mv > 0 ? '.up' : mv < 0 ? '.down' : ''), { title: mv > 0 ? `${mv} Plätze gestiegen` : mv < 0 ? `${-mv} Plätze gefallen` : 'gleich geblieben', text: mv > 0 ? `▲${mv}` : mv < 0 ? `▼${-mv}` : '–' }),
          h('span.tkresname', null, h('span.gdot', { style: { background: r.color } }), h('b', { text: r.name }), r.cpu ? h('small', { text: 'CPU' }) : null),
          h('span', { text: String(r.played) }), h('span', { text: String(r.wins) }), h('span', { text: String(r.kills) }), h('b.tkpts', { text: String(r.pts) }));
      }));
  }
  function chartEl(L) {
    const n = L.parts.length, days = L.hist.length, W2 = 640, H2 = 40 + n * 34, padL = 34, padR = 130, padT = 20;
    const X = (d) => padL + (days <= 1 ? 0 : d / (days - 1) * (W2 - padL - padR)), Y = (r) => padT + (r - 1) * ((H2 - padT - 24) / Math.max(1, n - 1));
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W2} ${H2}`); svg.setAttribute('class', 'tkchart'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Rangverlauf der Liga');
    const el = (tag, at, txt) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); if (txt != null) e.textContent = txt; svg.append(e); return e; };
    for (let r = 1; r <= n; r++) { el('line', { x1: padL, x2: W2 - padR + 10, y1: Y(r), y2: Y(r), class: 'tkgrid' }); el('text', { x: padL - 10, y: Y(r) + 4, 'text-anchor': 'end', class: 'tkax' }, `${r}.`); }
    for (let d = 0; d < days; d++) el('text', { x: X(d), y: H2 - 4, 'text-anchor': 'middle', class: 'tkax' }, `T${d + 1}`);
    L.parts.forEach((p, i) => {
      const pts = L.hist.map((hh, d) => `${X(d)},${Y(hh[i])}`).join(' ');
      if (days > 1) el('polyline', { points: pts, fill: 'none', stroke: p.color, 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      L.hist.forEach((hh, d) => el('circle', { cx: X(d), cy: Y(hh[i]), r: 5, fill: p.color, class: 'tkdot' }));
      const lastR = L.hist[days - 1][i];
      el('text', { x: X(days - 1) + 12, y: Y(lastR) + 4, class: 'tklabel', fill: p.color }, p.name.length > 12 ? p.name.slice(0, 11) + '…' : p.name);
    });
    return h('div.tkchartwrap', null, svg);
  }
  async function playDay(L, resume) {
    const d = L.plan[L.day], mode = MODE[d.mode];
    const roster = L.parts.map((p) => ({ name: p.name, color: p.color, cpu: p.cpu, team: 0 }));
    fx.stage.replaceChildren();
    const cfg = resume ? { ...resume.cfg, resume } : buildCfg(mode, d.map, 'map', roster, { ...defOpts(), ups: 1, rounds: 6 });
    cfg.saveCtx = { kind: 'liga', day: L.day, days: L.days };
    const res = await battle(fx, cfg);
    if (!res || fx.signal.aborted) { if (!fx.signal.aborted) render(); return; }
    const before = ligaTable(L).map((r) => r.i);
    res.ranking.forEach((r) => {
      const p = L.parts[r.i];
      const add = (LIGA_PTS[r.place - 1] ?? 1) + r.kills;
      p.pts += add; p.kills += r.kills; p.dmg += r.dmg; p.played++; if (r.place === 1) p.wins++;
      r.add = add;
    });
    recordLadder(res.ranking);
    const order = ligaTable(L); const ranks = []; order.forEach((r, k) => { ranks[r.i] = k + 1; });
    L.hist.push(ranks);
    L.log.push({ mode: d.mode, map: d.map, winner: res.ranking[0].name, winColor: res.ranking[0].color });
    L.day++;
    let rewardText = '';
    if (L.day >= L.days) {
      const gifts = [3, 2, 1];
      const txt = [];
      order.slice(0, 3).forEach((r, k) => { if (!r.cpu) { const g = garage(r.name); g.bolts += gifts[k]; if (!k) g.cups = (g.cups || 0) + 1; saveGarage(r.name, g); txt.push(`${r.name} +${gifts[k]}`); } });
      rewardText = txt.length ? `Schrauben für die Garage: ${txt.join(', ')}` : 'Ein Computer hat gewonnen, darum gibt es diesmal keine Schrauben.';
      L.rewardText = rewardText;
    }
    saveLiga(L);
    const moves = h('div.tkmoves', null, ...order.map((r, k) => { const was = before.indexOf(r.i) + 1, mv = was - (k + 1); const rr = res.ranking.find((q) => q.i === r.i); return h('div.tkmoverow', null, h('span.tkrank', { text: `${k + 1}.` }), h('span.tkmove' + (mv > 0 ? '.up' : mv < 0 ? '.down' : ''), { text: mv > 0 ? `▲${mv}` : mv < 0 ? `▼${-mv}` : '–' }), h('span.tkresname', null, h('span.gdot', { style: { background: r.color } }), h('b', { text: r.name })), h('em', { text: `+${rr.add}` }), h('b.tkpts', { text: String(r.pts) })); }));
    const extra = h('div.tkresextra', null, h('small', { text: L.day >= L.days ? rewardText : 'Neue Tabelle' }), moves);
    await resultCard(res, mode, extra);
    tab = 'liga'; render();
  }

  // ---------- Garage ----------
  function garageTab(body) {
    let who = store.get('tkGarageWho', ps[0].name);
    if (!ps.some((p) => p.name === who)) who = ps[0].name;
    const p = ps.find((q) => q.name === who);
    const g = garage(who);
    body.append(h('div.tkchips.tkwho', null, ...ps.map((q) => h('button.tkchip' + (q.name === who ? '.on' : ''), { on: { click: () => { store.set('tkGarageWho', q.name); render(); } } }, h('span.gdot', { style: { background: q.color } }), h('b', { text: q.name })))));
    const cv = h('canvas.tkgaragecv', { width: 560, height: 300 });
    const coinEl = h('b', { text: '…' });
    const buyBtn = h('button.btn', { disabled: true, on: { click: async () => { const { addCoins, getCoins } = await import('./cards.js'); if ((await getCoins()) < COIN_PER_BOLT) { toast('Nicht genug Coins'); return; } await addCoins(-COIN_PER_BOLT); g.bolts++; saveGarage(who, g); toast('1 Schraube gekauft'); render(); } } }, h('span', { text: `1 Schraube für ${COIN_PER_BOLT} Coins` }));
    import('./cards.js').then(async (m) => { const c = await m.getCoins(); coinEl.textContent = String(c); buyBtn.disabled = c < COIN_PER_BOLT; }).catch(() => { coinEl.textContent = '0'; });
    body.append(h('div.tkgaragetop', null,
      h('div.tkgaragepv', null, cv),
      h('div.tkwallet', null,
        h('div.tkbolts', null, boltIcon(), h('div', null, h('b', { text: String(g.bolts) }), h('small', { text: g.bolts === 1 ? 'Schraube' : 'Schrauben' }))),
        h('div.tkbolts.cups', null, h('span.tkcupic', null, icon('trophy')), h('div', null, h('b', { text: String(g.cups || 0) }), h('small', { text: 'Liga-Titel' }))),
        h('p.tkhint', { text: 'Schrauben gibt es für die ersten drei Plätze am Ende einer Liga. Oder du tauschst Lern-Coins ein (die bekommst du beim Lernkarten-Lernen).' }),
        h('div.tkcoinrow', null, h('span', null, h('small', { text: 'Deine Lern-Coins: ' }), coinEl), buyBtn))));
    drawGaragePreview(cv, p, g);
    body.append(h('h3.tksec', { text: 'Upgrades' }), h('div.tkups', null, ...UPGRADES.map((u) => {
      const lv = g.up[u.id] || 0, cost = UPCOST[lv];
      return h('div.tkup', null, h('span.tkupic', null, icon(u.ic)),
        h('div.tkuptx', null, h('b', { text: u.name }), h('small', { text: lv ? `Jetzt: ${u.d[lv - 1]}` : 'Noch nicht ausgebaut' }), lv < 3 ? h('small.tknext', { text: `Nächste Stufe: ${u.d[lv]}` }) : h('small.tknext', { text: 'Voll ausgebaut' })),
        h('span.tklv', null, ...[0, 1, 2].map((k) => h('i' + (k < lv ? '.on' : '')))),
        lv < 3 ? h('button.btn' + (g.bolts >= cost ? '.primary' : ''), { disabled: g.bolts < cost, on: { click: () => { g.bolts -= cost; g.up[u.id] = lv + 1; saveGarage(who, g); toast(`${u.name} Stufe ${lv + 1}`); render(); } } }, boltIcon(), h('span', { text: String(cost) })) : h('span.tkmax', { text: 'Max' }));
    })));
    const look = (list, cur, key) => h('div.tklooks', null, ...list.map((b) => {
      const own = g.own.includes(b.id);
      return h('button.tklook' + (cur === b.id ? '.on' : ''), { on: { click: () => {
        if (!own) { if (g.bolts < b.cost) { toast(`Kostet ${b.cost} Schrauben`); return; } g.bolts -= b.cost; g.own.push(b.id); }
        g[key] = b.id; saveGarage(who, g); render();
      } } }, h('b', { text: b.name }), own ? h('small', { text: cur === b.id ? 'Ausgewählt' : 'Gehört dir' }) : h('small.tkcost', null, boltIcon(), h('span', { text: String(b.cost) })));
    }));
    body.append(h('h3.tksec', { text: 'Panzer-Form' }), look(BODIES, g.body, 'body'), h('h3.tksec', { text: 'Muster' }), look(PATTERNS, g.pat, 'pat'));
    body.append(h('p.tkhint', { text: 'Upgrades wirken in eigenen Spielen und in der Liga, wenn bei Optionen „Garage-Upgrades: An“ gewählt ist. Im normalen Turnier und im Duell zählen sie nicht. Form und Muster sieht man immer.' }));
  }

  // ---------- Rangliste ----------
  function ladderTab(body) {
    const L = Object.values(ladder()).sort((a, b) => b.rating - a.rating);
    body.append(h('div.ghero.tkligahero', null, h('span.gheroic', null, icon('list')), h('div.gherotx', null, h('b', { text: 'Ewige Rangliste' }), h('small', { text: 'Jede Partie mit mindestens zwei Panzern zählt. Wer vor anderen landet, steigt, wer hinten landet, fällt. Alle starten bei 1000.' }))));
    if (!L.length) { body.append(h('p.calm', { text: 'Noch keine Partien gespielt.' })); return; }
    body.append(h('div.tktable.tkladder', null,
      h('div.tktrow.head', null, h('span', { text: '#' }), h('span'), h('span', { text: 'Spieler' }), h('span', { text: 'Wertung' }), h('span', { text: 'Spiele' }), h('span', { text: 'Siege' }), h('span', { text: 'Verlauf' })),
      ...L.map((e, k) => { const mv = e.prev ? e.prev - (k + 1) : 0; return h('div.tktrow', null, h('span.tkrank', { text: String(k + 1) }), h('span.tkmove' + (mv > 0 ? '.up' : mv < 0 ? '.down' : ''), { text: mv > 0 ? `▲${mv}` : mv < 0 ? `▼${-mv}` : '–' }), h('span.tkresname', null, h('span.gdot', { style: { background: e.color } }), h('b', { text: e.name }), e.cpu ? h('small', { text: 'CPU' }) : null), h('b.tkpts', { text: String(e.rating) }), h('span', { text: String(e.games) }), h('span', { text: String(e.wins) }), spark(e.hist || [], e.color, L.length)); })));
    body.append(h('button.tkoptreset', { text: 'Rangliste leeren', on: { click: async () => { if (await confirmSheet('Rangliste leeren?', 'Alle Wertungen und Verläufe werden gelöscht.', 'Leeren')) { clearLadder(); render(); } } } }));
  }
  function spark(hist, color, n) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 80 24'); svg.setAttribute('class', 'tkspark');
    if (hist.length > 1) { const pl = document.createElementNS(ns, 'polyline'); pl.setAttribute('points', hist.map((r, k) => `${k / (hist.length - 1) * 76 + 2},${2 + (r - 1) / Math.max(1, n - 1) * 20}`).join(' ')); pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', color); pl.setAttribute('stroke-width', '2.2'); pl.setAttribute('stroke-linecap', 'round'); pl.setAttribute('stroke-linejoin', 'round'); svg.append(pl); }
    return svg;
  }

  // ---------- Waffenbuch ----------
  function armsTab(body) {
    const best = store.get('tkTargetBest', 0);
    body.append(h('div.ghero.tkligahero', null, h('span.gheroic', null, icon('bomb')), h('div.gherotx', null, h('b', { text: `${WEAPONS.filter((w) => !w.op && !w.cls).length} Waffen, ${CLASSES.length - 1} Klassen, ${WEAPONS.filter((w) => w.op).length} OP-Waffen und ${EXTRAS.length} Extras` }), h('small', { text: `Kisten bringen Nachschub. Ein Extra pro Zug.${best ? ` Zielscheiben-Rekord: ${best} Schüsse.` : ''}` }))));
    const card = (w) => {
      const cv = h('canvas', { width: 96, height: 96 }); glyph(cv.getContext('2d'), w, 96, isDark());
      return h('div.tkarm' + (w.op ? '.op' : ''), null, cv, h('div.tkarmtx', null, h('b', { text: w.name }), h('small', { text: w.d }),
        h('span.tkstats', null, w.dmg > 0 ? h('em', { text: w.op ? `bis ${Math.min(50, w.dmg)} Schaden` : `Schaden ${w.dmg}` }) : w.dmg < 0 ? h('em', { text: `Heilt ${-w.dmg}` }) : null, w.r && !w.heal ? h('em', { text: `Radius ${w.r}` }) : null, h('em', { text: w.op ? 'Goldene Kiste' : w.n === Infinity ? 'immer' : `${w.n}× pro Spiel` }))));
    };
    body.append(h('div.tkarms', null, ...WEAPONS.filter((w) => !w.op && !w.cls).map(card)));
    body.append(h('h3.tksec', { text: 'Klassen (nur im Bosskampf, in den Regeln wählen)' }));
    for (const c of CLASSES.slice(1)) body.append(h('div.tkclsbook', null, h('b', { text: c.name }), h('small', { text: c.d })), h('div.tkarms', null, ...c.ars.map((id) => card(W[id]))));
    body.append(h('h3.tksec', { text: 'Kisten' }), h('div.tkarms', null,
      h('div.tkarm', null, h('span.tkexic.tkcrate', null, icon('boxes')), h('div.tkarmtx', null, h('b', { text: 'Nachschub-Kiste' }), h('small', { text: 'Leben, ein Extra oder Munition für eine Waffe.' }))),
      h('div.tkarm.epic', null, h('span.tkexic.tkcrate', null, icon('boxes')), h('div.tkarmtx', null, h('b', { text: 'Epische Kiste (lila)' }), h('small', { text: 'Zwei starke Waffen, aber keine OP-Waffe.' }))),
      h('div.tkarm.op', null, h('span.tkexic.tkcrate', null, icon('star')), h('div.tkarmtx', null, h('b', { text: 'Goldene Kiste' }), h('small', { text: 'Eine von 11 OP-Waffen. Selten! Höchstens 70 Schaden pro Panzer.' })))));
    body.append(h('h3.tksec', { text: 'OP-Waffen (nur aus goldenen Kisten)' }), h('div.tkarms', null, ...WEAPONS.filter((w) => w.op).map(card)));
    body.append(h('h3.tksec', { text: 'Extras' }), h('div.tkarms', null, ...EXTRAS.map((e) => h('div.tkarm', null, h('span.tkexic', null, icon(e.ic)), h('div.tkarmtx', null, h('b', { text: e.name }), h('small', { text: e.d }))))));
  }

  // Start aus der Online-Spielezentrale: Modus/Karte setzen, Bots auffüllen, Online-Spiel öffnen, Code zurückgeben
  if (auto && auto.still) { if (MODE[auto.mode]) { lob.mode = auto.mode; saveLob(); } tab = auto.tab || 'play'; }   // nur vorwählen, an diesem Gerät
  else if (auto) {
    if (auto.mode === 'rogue') { const rs = store.get('tkRogue', null) || { pick: [], bots: 0, cpu: 2, target: 5, who: 'all' }; rs.pick = [ps[0].name]; rs.bots = Math.min(3, Math.max(0, auto.bots | 0)); store.set('tkRogue', rs); }
    else if (auto.mode && MODE[auto.mode] && MODE[auto.mode].kind !== 'solo') lob.mode = auto.mode;
    if (auto.map && (auto.map === 'random' || findMap(auto.map))) lob.map = auto.map;
    lob.roster = [{ id: ps[0].id, name: ps[0].name, color: ps[0].color, cpu: 0, team: 0 }];
    for (let k = 0; k < (auto.mode === 'rogue' ? 0 : Math.min(6, Math.max(0, auto.bots | 0))); k++) lob.roster.push({ name: `Bot ${k + 1}`, color: COLORS.find((c) => !lob.roster.some((r) => r.color === c)) || '#8a8f98', cpu: 2, team: nextTeam() });
    saveLob(); tab = auto.mode === 'rogue' ? 'rogue' : 'play';
  }
  render();
  if (auto && !auto.still) openNet().then(() => { try { auto.onReady && auto.onReady(net ? { code: net.code, link: net.link } : null); } catch (e) { /* egal */ } });
  return fx;
}
// Für die Online-Spielezentrale: Papierpanzer als Gastgeber öffnen und den Code für die Gäste liefern.
// players: [{ name }] nur zur Anzeige (Gäste treten selbst per Code bei), bots: Anzahl Computer-Gegner.
// Ergebnis: { code, link } oder null, wenn die Verbindung nicht klappt.
export async function startOnline({ players = [], bots = 0, mode = 'ffa', map = 'random' } = {}) {
  const g = await import('./games.js');
  return new Promise((res) => g.openTankHubWith({ players, bots, mode, map, onReady: res }));
}

const boltIcon = () => { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'tkbolt'); s.innerHTML = '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" fill="#c9ccd6" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9.5 12h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'; return s; };

function drawMapPreview(cv, m) {
  const x = cv.getContext('2d'), dark = isDark(), ink = inkOf(dark), Wd = 240, Ht = 120;
  if (m.id === 'random') {
    const gr = x.createLinearGradient(0, 0, Wd, Ht); gr.addColorStop(0, dark ? '#2a2f3e' : '#e8eefc'); gr.addColorStop(1, dark ? '#3a2f3e' : '#fde8f0'); x.fillStyle = gr; x.fillRect(0, 0, Wd, Ht);
    x.fillStyle = ink; x.font = '800 54px "Noteworthy","Marker Felt",system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', Wd / 2, Ht / 2 + 4); return;
  }
  const TW = 1200, TH = 696, R = rng(7 + m.id.length * 13), f = m.gen(R, TW, TH);
  const sk = dark || m.night ? m.skyD : m.sky, gr = x.createLinearGradient(0, 0, 0, Ht); gr.addColorStop(0, sk[0]); gr.addColorStop(1, sk[1]); x.fillStyle = gr; x.fillRect(0, 0, Wd, Ht);
  const s = Wd / TW;
  const g2 = x.createLinearGradient(0, Ht * 0.3, 0, Ht); g2.addColorStop(0, m.soil[0]); g2.addColorStop(1, m.soil[1]);
  const topC = m.top === '#ffffff' && !dark ? '#c4dff0' : m.top;
  if (f.cave) {   // schwebende Inseln: nur die Inseln, ohne Verbindung nach unten
    let run = null; const segs = [];
    for (let i = 0; i <= TW; i += 4) { const c = i < TW ? f.cave(i) : null; if (c && !run) run = [[i, f(i), c[0]]]; else if (c) run.push([i, f(i), c[0]]); else if (run) { segs.push(run); run = null; } }
    for (const sg of segs) {
      x.beginPath(); sg.forEach(([i, g], k) => (k ? x.lineTo(i * s, g * s) : x.moveTo(i * s, g * s))); for (let k = sg.length - 1; k >= 0; k--) x.lineTo(sg[k][0] * s, sg[k][2] * s); x.closePath();
      x.fillStyle = g2; x.fill(); x.strokeStyle = ink; x.lineWidth = 1.1; x.stroke();
      x.beginPath(); sg.forEach(([i, g], k) => (k ? x.lineTo(i * s, g * s) : x.moveTo(i * s, g * s))); x.strokeStyle = topC; x.lineWidth = 2.5; x.stroke();
    }
  } else {
    x.beginPath(); x.moveTo(0, Ht); for (let i = 0; i <= TW; i += 10) x.lineTo(i * s, Math.max(14, Math.min(TH - 24, f(i))) * s); x.lineTo(Wd, Ht); x.closePath();
    x.fillStyle = g2; x.fill(); x.strokeStyle = topC; x.lineWidth = 3; x.stroke(); x.strokeStyle = ink; x.lineWidth = 1.2; x.stroke();
  }
  if (m.water) { x.fillStyle = 'rgba(70,150,235,.55)'; x.fillRect(0, TH * m.water * s, Wd, Ht); }
  if (m.lava) { x.fillStyle = 'rgba(255,90,20,.8)'; x.fillRect(0, TH * m.lava * s, Wd, Ht); }
}

function drawGaragePreview(cv, p, g) {
  const x = cv.getContext('2d'), dark = isDark(), ink = inkOf(dark);
  const Wd = 280, Ht = 150; x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, Wd, Ht);
  const gr = x.createLinearGradient(0, 0, 0, Ht); gr.addColorStop(0, dark ? '#1c2740' : '#d9ecff'); gr.addColorStop(1, dark ? '#2a2f3e' : '#fdf6e3'); x.fillStyle = gr; x.fillRect(0, 0, Wd, Ht);
  x.fillStyle = dark ? '#4a3d2c' : '#e8d3a8'; x.beginPath(); x.moveTo(0, 118); x.quadraticCurveTo(Wd / 2, 106, Wd, 118); x.lineTo(Wd, Ht); x.lineTo(0, Ht); x.closePath(); x.fill();
  x.strokeStyle = dark ? '#6fbf73' : '#3f9a4b'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 120); x.quadraticCurveTo(Wd / 2, 108, Wd, 120); x.stroke(); x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 118); x.quadraticCurveTo(Wd / 2, 106, Wd, 118); x.stroke();
  x.save(); x.translate(Wd / 2, 112); x.scale(2.1, 2.1);
  paintTank(x, { color: p.color, body: g.body, pat: g.pat, ang: 35, roll: 0, kick: 0, wind: 1, tm: 0 }, dark, ink);
  x.restore();
}
