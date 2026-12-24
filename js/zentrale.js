// Online-Spielezentrale: Lobby mit Hauptprofil in der Mitte, Freunden links und Spielen rechts.
// Online-Teil: js/online.js (Freunde, Räume, Spielersuche), Spiegel: js/mirror.js.
import { $, h, icon, toast, menu, sheet, confirmSheet } from './ui.js';
import { listProfiles, avatar, editProfile, pickPlayers, getProfile } from './profiles.js';
import { GAMES, CPU_GAMES, zentraleApi, openFx } from './games.js';
import * as on from './online.js';
import { hasTurn, loadIce, testRelay } from './ice.js';
import { PARTY } from './p8.js';

// Alle Spiele der Lobby: Duell-Spiele + Partyspiele (Schlüssel p_…)
const ALL = {
  ...Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [k, { name: g.name, icon: g.icon, sub: g.sub }])),
  ...Object.fromEntries(Object.entries(PARTY).map(([k, g]) => ['p_' + k, { name: g.name, icon: g.ic, sub: g.sub, party: k, min: g.min }])),
};

const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};
on.setGameNames((k) => (GAMES[k] ? GAMES[k].name : k));

// ---------- Wofür taugt welches Spiel? [Handy, PC, iPad]: 2 gut, 1 geht, 0 eher nicht ----------
const DEV = {
  ttt: [2, 2, 2], four: [2, 2, 2], boxes: [1, 2, 2, 'Am Handy sind die Linien klein. Quer halten hilft.'], chess: [2, 2, 2], dame: [2, 2, 2], muehle: [2, 2, 2],
  ships: [2, 2, 2], wall: [2, 2, 2], hang: [2, 2, 2], memo: [2, 2, 2], quiz: [2, 2, 2, 'Die Fragen kommen aus den Lernkarten des Gastgebers.'],
  wind: [2, 2, 2], plane: [1, 2, 2, 'Zum Werfen ziehen. Am Handy ist alles kleiner.'], react: [2, 2, 2], double: [2, 2, 2], blocks: [1, 2, 2], brick: [1, 2, 2],
  run: [1, 2, 2, 'Zu zweit tippt jeder auf seine Hälfte.'], pong: [1, 2, 2, 'Sehr schnell: online merkt man etwas Verzögerung.'], hockey: [1, 2, 2, 'Sehr schnell: online merkt man etwas Verzögerung.'],
  snake: [1, 2, 2], trail: [1, 2, 2], stack: [2, 2, 2], kick: [1, 2, 2, 'Sehr schnell: online merkt man etwas Verzögerung.'], bombs: [1, 2, 2], space: [1, 2, 2],
  arena: [1, 1, 2, 'Figur und Waffe malen geht am besten mit dem Pencil.'], golf: [1, 2, 2, 'Bahn malen: Pencil oder Maus.'], paint: [1, 1, 2, 'Malen geht am besten mit dem Pencil.'],
  inkpath: [1, 2, 2, 'Linien malen: Pencil oder Maus.'], tower: [1, 2, 2], kart: [1, 2, 2], pool: [1, 2, 2], bin: [2, 2, 2], pick: [1, 2, 2, 'Man muss genau tippen. Am Handy klein.'],
  archery: [2, 2, 2], flipper: [2, 2, 2], erasers: [1, 2, 2], parkour: [1, 2, 2],
  race: [0, 2, 1, 'Braucht eine Tastatur. Am iPad nur mit Tastatur.'], sumo: [0, 2, 1, 'Braucht eine Tastatur. Am iPad nur mit Tastatur.'],
  tanks: [2, 2, 2, 'Hat eine eigene Online-Seite mit Zoom fürs Handy.'],
  p_stirn: [2, 2, 2, 'Online: Der Rater sieht den Begriff nicht. Tipps und Raten laufen übers Tippfeld.'], p_verbot: [2, 2, 2, 'Online: Erklären per Tippfeld, verbotene Wörter werden blockiert.'],
  p_wuerfel: [1, 2, 2, 'Malen geht am besten mit Pencil oder Maus. Vormachen gibt es online nicht.'], p_post: [1, 2, 2, 'Malen geht am besten mit Pencil oder Maus. Jeder sieht nur seinen Schritt.'],
};
const DEVN = [['Handy', 'phone'], ['PC', 'pc'], ['iPad', 'ipad']];
const RATE = ['eher nicht', 'geht', 'gut'];
const CATS = [['', 'Alle'], ['denken', 'Denken'], ['tempo', 'Tempo'], ['geschick', 'Geschick'], ['kampf', 'Kampf'], ['malen', 'Malen']];
const CAT = {
  ttt: 'denken', four: 'denken', boxes: 'denken', chess: 'denken', dame: 'denken', muehle: 'denken', ships: 'denken', wall: 'denken', hang: 'denken', memo: 'denken', quiz: 'denken', double: 'denken', inkpath: 'denken',
  wind: 'tempo', plane: 'tempo', run: 'tempo', snake: 'tempo', trail: 'tempo', race: 'tempo', parkour: 'tempo', kart: 'tempo',
  react: 'geschick', blocks: 'geschick', brick: 'geschick', stack: 'geschick', golf: 'geschick', pool: 'geschick', bin: 'geschick', pick: 'geschick', archery: 'geschick', flipper: 'geschick',
  arena: 'kampf', pong: 'kampf', hockey: 'kampf', kick: 'kampf', bombs: 'kampf', space: 'kampf', sumo: 'kampf', tower: 'kampf', erasers: 'kampf', tanks: 'kampf',
  paint: 'malen',
};
const BOTS = ['Bot Kritzel', 'Bot Radiergummi', 'Bot Spitzer', 'Bot Tintenklecks', 'Bot Lineal', 'Bot Büroklammer', 'Bot Textmarker'];
const botFor = () => ({ name: BOTS[(Math.random() * BOTS.length) | 0], color: '#8a8f98' });
const modesOf = (k) => (ALL[k] && ALL[k].party ? { party: true } : { solo: zentraleApi.hasSolo(k), cpu: CPU_GAMES.includes(k), duel: k !== 'tanks' });

// ---------- Online im Hintergrund (Einladungen auch außerhalb der Zentrale) ----------
let booted = false;
export function bootOnline() {
  if (booted) return;
  booted = true;
  on.ui.toast = (m) => toast(m, 3200);
  on.ui.invite = inviteBanner;
  on.ui.joinedAsGuest = guestScreen;
  on.ui.panzer = panzerGuest;
  if (store.get('zMe', null) && on.mainProfile()) on.goOnline();
}

function inviteBanner(card, gname) {
  document.querySelectorAll('.zinv').forEach((e) => e.remove());
  const el = h('div.zinv', { role: 'alert' },
    avatar(card, 'small'),
    h('div.zinvtx', null, h('b', { text: `${card.name} lädt dich ein` }), h('small', { text: gname ? `zu ${gname}` : 'in den Raum' })),
    h('button.btn', { text: 'Nein', on: { click: () => el.remove() } }),
    h('button.btn.primary', { text: 'Annehmen', on: { click: async () => { el.remove(); const err = await on.joinRoom(card.code); if (err) toast(err); } } }));
  document.body.append(el);
  setTimeout(() => el.remove(), 30000);
}

// Gast: Spiel des Gastgebers sehen und mitspielen
function guestScreen(hostCard, send, slot) {
  document.querySelectorAll('.zguest').forEach((e) => e.remove());
  const idle = h('div.zidle', null, avatar(hostCard, 'zidav'), h('b', { text: `Raum von ${hostCard.name}` }), h('p', { text: `${hostCard.name} wählt gerade ein Spiel. Sobald es losgeht, siehst du es hier und spielst mit.` }),
    h('small', { text: matchMedia('(orientation: portrait)').matches && innerWidth < 700 ? 'Tipp: Handy quer halten, dann wird das Spiel größer.' : '' }));
  const body = h('div.zgbody');
  const zoomBtn = h('button.btn.round', { title: 'Lupe', 'aria-label': 'Lupe', on: { click: () => { const z = v.zoom >= 2 ? 1 : v.zoom + 0.5; v.setZoom(z); zoomBtn.classList.toggle('on', z > 1); toast(z > 1 ? `Lupe ${String(z).replace('.', ',')}×: folgt deinem Finger` : 'Lupe aus'); } } }, icon('zoom-in'));
  const root = h('div.zguest', null,
    h('div.zgtop', null, avatar(hostCard, 'small'), h('div.zgtitle', null, h('b', { text: `Raum von ${hostCard.name}` }), h('small', { text: 'Du spielst online mit' })),
      zoomBtn, h('button.btn', { text: 'Verlassen', on: { click: () => on.leaveRoom() } })),
    body);
  document.body.append(root);
  document.documentElement.classList.add('fxopen');
  const v = on.mirrorView(body, { send, slot, idle });
  return { msg: (m) => v.msg(m), stream: (id, st) => v.stream(id, st), close: () => { v.close(); root.remove(); if (!document.querySelector('.gamefx')) document.documentElement.classList.remove('fxopen'); } };
}
function panzerGuest(code) {
  if (!/^[A-Z0-9]{4}$/.test(code)) return;
  const p = on.mainProfile();
  try { if (p) localStorage.setItem('ppName', p.name.slice(0, 14)); } catch (e) { /* egal */ }
  document.querySelectorAll('.zpanzer').forEach((e) => e.remove());
  const root = h('div.zpanzer', null, h('iframe', { src: 'panzer.html#' + code, title: 'Pixel Panzer online', allow: 'autoplay; fullscreen' }),
    h('button.btn.round.zpzclose', { 'aria-label': 'Schließen', on: { click: () => root.remove() } }, icon('close')));
  document.body.append(root);
}

// ---------- Verbindung prüfen: Was geht, was fehlt? ----------
function pruefSheet() {
  return sheet('Verbindung prüfen', (body, close) => {
    const liste = h('div.zpruef'), fazit = h('p.dlgtext', { role: 'status', text: 'Einen Moment, ich teste alles einmal durch …' });
    const zeile = (titel) => { const s = h('small', { text: 'wird geprüft …' }), z = h('div.zpr', null, h('i'), h('span', null, h('b', { text: titel }), s)); liste.append(z); return (art, text) => { z.className = 'zpr ' + art; s.textContent = text; }; };
    const lauf = async () => {
      liste.replaceChildren(); nochmal.disabled = true;
      const a = zeile('Vermittlung'), b = zeile('Eigener Server'), c = zeile('Verbindungshilfe');
      on.goOffline();
      const an = !!(await on.goOnline());
      a(an ? 'ok' : 'nein', an ? 'Freunde können dich finden.' : on.status() === 'twice' ? 'Du bist schon auf einem anderen Gerät oder in einem anderen Tab online.' : 'Nicht erreichbar. Kein Internet, oder das Netz sperrt den Dienst (z. B. Schul-WLAN).');
      const url = on.serverUrl(); let ping = null;
      try { ping = url ? await (await fetch(url + '/ping', { cache: 'no-store', signal: AbortSignal.timeout(6000) })).json() : null; } catch (e) { /* nicht erreichbar */ }
      b(ping && ping.ok ? 'ok' : 'nein', ping && ping.ok ? 'Läuft. Die Weltrangliste geht.' : 'Nicht erreichbar. Die Weltrangliste geht gerade nicht.');
      if (ping && ping.turn) await loadIce(url);
      const r = await testRelay(), hilfe = r.eigene || r.notloesung;
      c(r.eigene ? 'ok' : hilfe ? 'mittel' : 'nein', r.eigene ? 'Läuft. Auch verschiedene Netze gehen.' : hilfe ? 'Nur die freie Notlösung. Klappt oft, aber nicht immer.' : ping && ping.turn ? 'Eingerichtet, aber dieses Netz blockiert sie.' : 'Fehlt noch auf dem Server (TURN-Schlüssel).');
      fazit.textContent = !an ? 'Online spielen geht gerade nicht.' : r.eigene ? 'Alles bereit: Du kannst mit Freunden an anderen Orten spielen.' : hilfe ? 'Im selben WLAN geht es. Von anderen Orten klappt es meistens.' : 'Im selben WLAN geht es. Von anderen Orten klappt es nur manchmal, solange die Verbindungshilfe fehlt.';
      nochmal.disabled = false;
    };
    const nochmal = h('button.btn', { text: 'Nochmal prüfen', on: { click: lauf } });
    body.append(fazit, liste, h('div.dlgactions', null, nochmal, h('button.btn.primary', { text: 'Fertig', on: { click: () => close(true) } })));
    lauf();
  });
}

// ---------- Lobby ----------
let selGame = store.get('zGame', 'ttt');
if (!ALL[selGame]) selGame = 'ttt';
let leftTab = 'friends', cat = '', q = '', rankGame = '', rankWho = 'friends';

export async function renderZentrale(ctx, opts = {}) {
  bootOnline();
  const again = () => renderZentrale(ctx);
  ctx.setHeader({
    back: { label: 'Bibliothek', go: () => ctx.go({ view: 'library' }) },
    eyebrow: 'Online', title: 'Spielezentrale',
    meta: '',
    actions: [ctx.iconBtn('more', 'Mehr', (e) => menu(e.currentTarget, [
      { label: 'Neues Profil', icon: 'plus', onClick: async () => { if (await editProfile()) again(); } },
      { label: 'Verbindung prüfen', icon: 'check', onClick: () => pruefSheet() },
      { label: 'Server für Weltrangliste', icon: 'trophy', onClick: async () => { const { promptSheet } = await import('./ui.js'); const v = await promptSheet('Server für Weltrangliste', { label: 'Adresse (…workers.dev)', value: on.serverUrl(), placeholder: 'https://spiele.name.workers.dev', ok: 'Sichern' }); if (v == null) return; if (!on.setServer(v)) toast('Die Adresse muss auf .workers.dev enden.'); else { toast(v ? 'Gesichert.' : 'Entfernt.'); on.uploadScore(true); } } },
      { label: on.status() === 'off' ? 'Online gehen' : 'Offline gehen', icon: 'user', onClick: () => { if (on.status() === 'off') on.goOnline(); else on.goOffline(); } },
    ]))],
  });
  const view = $('view');
  view.textContent = '';
  const me = on.mainProfile();
  if (!me) {
    view.append(h('div.zempty', null, h('span.zemptyic', null, icon('user')), h('h2', { text: 'Willkommen in der Spielezentrale' }),
      h('p', { text: 'Leg dein Profil an. Dann bekommst du einen Freundescode, kannst Freunde hinzufügen, online spielen und in der Rangliste aufsteigen.' }),
      h('button.btn.primary.big', { text: 'Profil anlegen', on: { click: async () => { const p = await editProfile(); if (p) { on.setMainProfile(p.id || (listProfiles().slice(-1)[0] || {}).id); again(); } } } })));
    if (opts.addFriend) store.set('zPendingFriend', opts.addFriend);
    return;
  }
  const pend = opts.addFriend || store.get('zPendingFriend', '');
  if (pend) { store.set('zPendingFriend', ''); on.addFriend(pend).then((err) => toast(err || 'Freund hinzugefügt. Sobald ihr beide online seid, seht ihr euch.')); }
  on.goOnline();
  on.uploadScore();

  const left = h('aside.zcol.zleft');
  const center = h('section.zcol.zcenter');
  const right = h('aside.zcol.zright');
  const lobby = h('div.zlobby', null, left, center, right);
  view.append(lobby);

  const draw = () => { if (!lobby.isConnected) { off(); return; } drawLeft(left); drawCenter(center, again); };
  const off = on.onChange(() => draw());
  drawRight(right, () => { drawCenter(center, again); drawLeft(left); });
  draw();
}

// ---------- Mitte: Profil, Spiel, Knöpfe ----------
function drawCenter(c, again) {
  const me = on.mainProfile();
  const sc = on.scoreOf(me.id), lv = on.levelOf(sc.tr);
  const st = on.status();
  const stTxt = { on: 'Online', connecting: 'Verbinde …', reconnecting: 'Verbinde neu …', twice: 'Schon auf einem anderen Gerät online', error: 'Offline (keine Verbindung)', off: 'Offline' }[st] || 'Offline';
  const g = ALL[selGame], m = modesOf(selGame), dev = DEV[selGame] || [1, 1, 1];
  const room = on.roomInfo();
  const profs = listProfiles();
  c.replaceChildren(...[
    h('div.zstage', { style: { '--pc': me.color } },
      h('div.zstatus.' + (st === 'on' ? 'ok' : st === 'connecting' || st === 'reconnecting' ? 'wait' : 'bad'), null, h('i'), h('span', { text: stTxt })),
      h('button.zavbtn', { 'aria-label': 'Profil wechseln oder bearbeiten', on: { click: (e) => menu(e.currentTarget, [
        ...profs.filter((p) => p.id !== me.id).map((p) => ({ label: `Als ${p.name} spielen`, icon: 'user', onClick: () => { on.setMainProfile(p.id); on.goOffline(); on.goOnline(); again(); } })),
        { label: 'Profil bearbeiten', icon: 'edit', onClick: async () => { if (await editProfile(getProfile(me.id))) again(); } },
      ]) } }, avatar(me, 'zbigav')),
      h('h2.zname', { text: me.name }),
      h('div.zlevel', null, h('span.zlv', { text: `Level ${lv.lv}` }), h('div.zprog', null, h('i', { style: { width: Math.round(lv.frac * 100) + '%' } })), h('span.ztr', null, icon('trophy'), h('b', { text: String(sc.tr) }))),
      h('div.zstats', null, stat(sc.w, 'Siege'), stat(sc.cw, 'gegen Bots'), stat(Object.keys(sc.best).length, 'Rekorde')),
      h('button.zcode', { title: 'Freundescode teilen', on: { click: () => shareCode() } }, h('small', { text: 'Dein Freundescode' }), h('b', { text: on.myCode() }), icon('share'))),
    room ? roomBar(room) : null,
    h('div.zgame', null,
      h('div.zgamehead', null, h('span.zgameic', null, icon(g.icon)), h('div', null, h('b', { text: g.name }), h('small', { text: g.sub }))),
      h('div.zdev', null, ...DEVN.map(([n, k], i) => h('span.zdevb.r' + dev[i], { title: `${n}: ${RATE[dev[i]]}` }, h('i.zdevic.' + k), h('b', { text: n }), h('small', { text: RATE[dev[i]] })))),
      dev[3] ? h('p.zdevnote', { text: dev[3] }) : null,
      h('div.zplay', null,
        room && room.host && m.duel ? h('button.btn.primary.big.zmain', { on: { click: () => playRoom() } }, icon('play'), h('span', { text: `Mit ${room.guests[0].name} spielen` })) : null,
        m.party ? h('button.btn.primary.big.zmain', { disabled: !!(room && !room.host), on: { click: () => playParty(!!(room && room.host)) } }, icon('play'), h('span', { text: room && room.host ? `Mit deinem Raum spielen (${room.guests.length + 1})` : room ? 'Der Gastgeber startet' : 'Hier am Gerät spielen' })) : null,
        m.party && !room ? h('p.zdevnote', { text: `Online: Lade Freunde in deinen Raum ein (links bei Freunden). Ab ${g.min} Spielern geht es los. Geheime Begriffe sieht dann nur, wer sie sehen darf.` }) : null,
        selGame === 'tanks' ? h('button.btn.primary.big.zmain', { on: { click: () => playTanks() } }, icon('play'), h('span', { text: 'Pixel Panzer öffnen' })) : null,
        selGame === 'tanks' && room && room.host ? h('button.btn.big.zmain', { on: { click: () => playTanks('rogue') } }, icon('cards'), h('span', { text: 'Kartenkrieg mit dem Raum' })) : null,
        !m.party && (!room || !room.host) ? h('button.btn.primary.big.zmain', { disabled: room && !room.host, on: { click: () => startSearch() } }, icon('search'), h('span', { text: 'Spielersuche' })) : null,
        h('div.zmodes', null,
          m.solo ? h('button.btn', { on: { click: () => zentraleApi.solo(selGame, pl(me)) } }, icon('user'), h('span', { text: 'Allein' })) : null,
          m.cpu ? h('button.btn', { on: { click: () => zentraleApi.cpu(selGame, pl(me), botFor()) } }, icon('bot'), h('span', { text: 'Gegen Bot' })) : null,
          m.duel ? h('button.btn', { on: { click: () => localDuel() } }, icon('pairs'), h('span', { text: 'Zu zweit hier' })) : null))),
    h('div.zfest', null, h('img', { src: './img/spiele/grubenfest.webp', alt: '' }), h('div', null, h('b', { text: 'Grubenfest online' }), h('small', { text: 'Spieleabend zu sechst, jeder an seinem Gerät' })),
      h('button.btn', { text: 'Code eingeben', on: { click: () => import('./grubenfest.js').then((f) => f.festBeitreten()) } }), h('button.btn.primary', { text: 'Raum öffnen', on: { click: () => import('./grubenfest.js').then((f) => f.openGrubenfest({ online: true })) } })),
    h('p.zhint', { text: 'Online: Wer einlädt, ist Gastgeber. Die anderen sehen sein Spiel und spielen mit, egal ob Handy, PC oder iPad.' })].filter(Boolean));
}
const stat = (n, l) => h('div.zstat', null, h('b', { text: String(n) }), h('small', { text: l }));
const pl = (p) => ({ id: p.id, name: p.name, color: p.color, av: p.av || '' });
const isFriend = (c) => on.friends().some((f) => f.code === c.code);
function addBtn(c) {   // Mitspieler aus der Lobby als Freund speichern
  if (!c || !c.code || isFriend(c)) return null;
  return h('button.btn.zaddf', { title: `${c.name} als Freund hinzufügen`, on: { click: async (e) => { const err = await on.addFriendCard(c); toast(err || `${c.name} ist jetzt dein Freund.`); if (!err) e.currentTarget.remove(); } } }, icon('plus'), h('span', { text: 'Freund' }));
}
function roomBar(room) {
  if (!room.host) return h('div.zroom', null, h('b', { text: `Du bist im Raum von ${room.hostCard.name}` }), addBtn(room.hostCard), h('button.btn', { text: 'Verlassen', on: { click: () => on.leaveRoom() } }));
  return h('div.zroom', null, h('span.zroomlbl', { text: 'Dein Raum' }), h('div.zroomav', null, ...room.guests.map((c) => h('span.zrgw', null, h('button.zrg', { title: `${c.name} rauswerfen`, on: { click: async () => { if (await confirmSheet(`${c.name} aus dem Raum nehmen?`, '', 'Rauswerfen')) on.kick(c.code); } } }, avatar(c, 'small'), h('span', { text: c.name })), addBtn(c)))),
    h('button.btn', { text: 'Raum schließen', on: { click: () => on.closeRoom() } }));
}
async function shareCode() {
  const url = on.inviteLink(), text = `Spiel mit mir! Mein Freundescode: ${on.myCode()}`;
  try { if (navigator.share) { await navigator.share({ title: 'Spielezentrale', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Code und Link kopiert.'); } catch (e) { toast(`Dein Code: ${on.myCode()}`); }
}
function playRoom() {
  const me = on.mainProfile(), gs = on.roomPlayers();
  if (!gs.length) return;
  zentraleApi.duel(selGame, pl(me), gs[0]);
}
function playParty(withRoom) {
  const me = on.mainProfile(), k = ALL[selGame].party;
  const local = listProfiles().map(pl);
  const all = withRoom ? [pl(me), ...on.roomPlayers(), ...local.filter((p) => p.id !== me.id)] : local;
  import('./p8.js').then((m) => m.party(k, openFx, all));
}
async function localDuel() {
  const r = await pickPlayers({ title: `${GAMES[selGame].name}: Wer spielt?`, min: 2, max: 2, key: 'zduel' });
  if (r && r.length === 2) zentraleApi.duel(selGame, r[0], r[1]);
}
async function playTanks(mode) {
  const room = on.roomInfo();
  if (room && room.host) {
    try {
      const m = await import('./tankhub.js');
      if (typeof m.startOnline === 'function') {
        const r = await m.startOnline({ players: room.guests.map((c) => ({ name: c.name })), bots: 0, mode: mode || 'ffa' });
        if (r && r.code) { on.sendPanzerCode(r.code); return; }
      }
    } catch (e) { /* dann normal */ }
  }
  zentraleApi.tanks();
}

// Spielersuche mit Radar
async function startSearch() {
  const g = GAMES[selGame], m = modesOf(selGame);
  const ring = h('div.zradar', null, h('i'), h('i'), h('i'), h('span.zradarav', null, avatar(on.mainProfile(), 'zradav')));
  const txt = h('b', { text: 'Suche Mitspieler …' }), sub = h('small', { text: 'Wenn niemand kommt, spielt ein Bot mit.' }), bar = h('div.zprog', null, h('i'));
  const box = h('div.zsearch', { role: 'dialog', 'aria-label': 'Spielersuche' }, h('div.zsearchcard', null, h('small.zsgame', null, icon(g.icon), h('span', { text: g.name })), ring, txt, sub, bar,
    h('button.btn', { text: 'Abbrechen', on: { click: () => on.cancelSearch() } })));
  document.body.append(box);
  const r = await on.search(selGame, { wait: 25, onTick: (s, w) => { bar.firstChild.style.width = Math.min(100, (s / w) * 100) + '%'; txt.textContent = `Suche Mitspieler … ${w - s} s`; } });
  box.remove();
  if (r.kind === 'cancel') return;
  if (r.kind === 'error') { toast('Keine Verbindung zum Internet oder zum Vermittlungsdienst.'); return; }
  const me = on.mainProfile();
  if (r.kind === 'host') { toast(`${r.guest.name} gefunden!`); setTimeout(() => zentraleApi.duel(selGame, pl(me), on.roomPlayers().find((p) => p.net === r.guest.code) || on.roomPlayers()[0]), 600); return; }
  if (r.kind === 'guest') return;   // Gast sieht gleich das Spiel des anderen
  // jemand war da, aber das Netz hat die Verbindung blockiert: ehrlich sagen statt „niemand gefunden“
  if (r.why === 'net') {
    toast(hasTurn() ? 'Jemand wurde gefunden, aber die Verbindung kam nicht zustande. Versuch es gleich nochmal.' : 'Jemand wurde gefunden, aber eure Netze lassen keine direkte Verbindung zu. Dafür braucht die App den Spiele-Server (Verbindungshilfe).', 6000);
    return;
  }
  // niemand da: Bot
  if (m.cpu) { const b = botFor(); toast(`Niemand gefunden. ${b.name} spielt mit.`); zentraleApi.cpu(selGame, pl(me), b); }
  else if (m.solo) { toast('Niemand gefunden. Für dieses Spiel gibt es keinen Bot, du spielst auf Rekord.'); zentraleApi.solo(selGame, pl(me)); }
  else toast('Niemand gefunden, und für dieses Spiel gibt es keinen Bot. Lade einen Freund ein oder versuch es gleich nochmal.', 4500);
}

// ---------- Links: Freunde und Rangliste ----------
function drawLeft(c) {
  const seg = h('div.zseg', null, ...[['friends', 'Freunde'], ['rank', 'Rangliste']].map(([k, l]) => h('button' + (leftTab === k ? '.on' : ''), { text: l, on: { click: () => { leftTab = k; drawLeft(c); } } })));
  c.replaceChildren(seg, leftTab === 'friends' ? friendsPanel(() => drawLeft(c)) : rankPanel(() => drawLeft(c)));
}
function friendsPanel(redraw) {
  const inp = h('input.zin', { type: 'text', maxlength: 8, placeholder: 'Freundes- oder Lobby-Code', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Freundescode' });
  inp.addEventListener('input', () => { inp.value = on.cleanFriendCode(inp.value); });
  const add = h('form.zadd', { on: { submit: async (e) => { e.preventDefault(); const v = inp.value.trim().toUpperCase(); if (/^[A-Z0-9]{4}$/.test(v)) { inp.value = ''; panzerGuest(v); return; }   // 4 Zeichen = Panzer-/Kartenkrieg-Lobby
      const err = await on.addFriend(inp.value); if (err) toast(err); else { inp.value = ''; toast('Hinzugefügt. Sobald ihr beide online seid, seht ihr euch.'); redraw(); } } } },
    inp, h('button.btn.primary', { type: 'submit', 'aria-label': 'Freund hinzufügen' }, icon('plus')));
  const fs = on.friends().slice().sort((a, b) => (on.isOnline(b.code) - on.isOnline(a.code)) || (b.sc?.tr || 0) - (a.sc?.tr || 0));
  const room = on.roomInfo();
  return h('div.zpanel', null, add,
    h('button.zlink', { on: { click: () => shareCode() } }, icon('share'), h('span', { text: 'Link schicken: Freunde ohne iPad spielen am Handy oder PC mit' })),
    fs.length ? h('div.zfriends', null, ...fs.map((f) => {
      const onl = on.isOnline(f.code), inRoom = room && room.host && room.guests.some((x) => x.code === f.code);
      return h('div.zfriend' + (onl ? '.onl' : ''), null,
        h('span.zfav', null, avatar(f, 'small'), h('i.zdot')),
        h('div.zftx', null, h('b', { text: f.name }), h('small', { text: inRoom ? 'In deinem Raum' : onl ? 'Online' : f.seen ? `Zuletzt ${ago(f.seen)}` : 'Noch nie gesehen' })),
        h('span.zftr', null, icon('trophy'), h('span', { text: String(f.sc?.tr || 0) })),
        onl && !inRoom ? h('button.btn.zinvbtn', { text: 'Einladen', on: { click: () => { if (on.invite(f.code, selGame)) toast(`Einladung an ${f.name} geschickt.`); } } }) : null,
        h('button.btn.round.zfmore', { 'aria-label': 'Mehr', on: { click: (e) => menu(e.currentTarget, [
          onl ? { label: 'Seinem Raum beitreten', icon: 'user', onClick: async () => { const err = await on.joinRoom(f.code, 'ask'); if (err) toast(err); } } : null,
          { label: 'Entfernen', icon: 'trash', onClick: async () => { if (await confirmSheet(`${f.name} entfernen?`, 'Ihr seht euch dann nicht mehr in der Freundesliste.', 'Entfernen')) { on.removeFriend(f.code); redraw(); } } },
        ].filter(Boolean)) } }, icon('more')));
    })) : h('p.zcalm', { text: 'Noch keine Freunde. Gib oben ihren Freundescode ein oder schick ihnen deinen Link.' }));
}
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 2) return 'gerade eben';
  if (m < 60) return `vor ${m} Min.`;
  const hh = Math.round(m / 60);
  if (hh < 24) return `vor ${hh} Std.`;
  const d = Math.round(hh / 24);
  return d === 1 ? 'gestern' : `vor ${d} Tagen`;
}
function rankPanel(redraw) {
  const me = on.mainProfile();
  const mine = { code: on.myCode(), name: me.name, color: me.color, av: me.av || '', sc: on.scoreOf(me.id), me: true };
  const all = [mine, ...on.friends()];
  const sel = h('select.zin', { 'aria-label': 'Rangliste für' , on: { change: () => { rankGame = sel.value; redraw(); } } },
    h('option', { value: '', text: 'Gesamt (Trophäen)' }), ...Object.entries(GAMES).map(([k, g]) => h('option', { value: k, text: g.name })));
  sel.value = rankGame;
  const val = (p) => {
    if (!rankGame) return { v: p.sc?.tr || 0, t: String(p.sc?.tr || 0), ic: 'trophy' };
    const per = (p.sc?.per || {})[rankGame] || {}, best = (p.sc?.best || {})[rankGame];
    const w = (per.w || 0) + (per.cw || 0);
    return { v: w * 1000 + (best != null ? 1 : 0), t: `${w} ${w === 1 ? 'Sieg' : 'Siege'}` + (best != null ? ` · Rekord ${String(best).replace('.', ',')}` : ''), ic: 'star' };
  };
  const who = h('div.zseg.zseg2', null, ...[['friends', 'Freunde'], ['world', 'Welt']].map(([k, l]) => h('button' + (rankWho === k ? '.on' : ''), { text: l, on: { click: () => { rankWho = k; redraw(); } } })));
  if (rankWho === 'world') return worldPanel(sel, who);
  const rows = all.map((p) => ({ p, ...val(p) })).sort((a, b) => b.v - a.v);
  return h('div.zpanel', null, who, sel,
    h('div.zrank', null, ...rows.map((r, i) => h('div.zrrow' + (r.p.me ? '.me' : ''), null,
      h('span.zrpos.p' + (i + 1), { text: String(i + 1) }), avatar(r.p, 'small'),
      h('div.zftx', null, h('b', { text: r.p.me ? `${r.p.name} (du)` : r.p.name }), h('small', { text: r.p.me ? 'Jetzt' : r.p.seen ? `Stand ${ago(r.p.seen)}` : 'Noch nie gesehen' })),
      h('span.zrval', null, icon(r.ic), h('span', { text: r.t }))))),
    h('p.zcalm', { text: 'Die Rangliste zeigt dich und deine Freunde. Ihre Werte kommen an, wenn ihr gleichzeitig online seid.' }));
}

function worldPanel(sel, who) {
  const list = h('div.zrank', null, h('p.zcalm', { text: 'Lade Weltrangliste …' }));
  const box = h('div.zpanel', null, who, sel, list);
  const g = rankGame;
  on.uploadScore().then(() => on.worldTop(g)).then((r) => {
    if (!list.isConnected) return;
    if (r.none) { list.replaceChildren(h('p.zcalm', { text: 'Die Weltrangliste ist noch nicht eingerichtet. Sobald der Server läuft, erscheinen hier alle Spieler.' })); return; }
    if (r.error) { list.replaceChildren(h('p.zcalm', { text: 'Weltrangliste gerade nicht erreichbar. Kein Internet?' })); return; }
    const mine = on.myCode();
    const rows = r.rows.filter((x) => x && typeof x.code === 'string');
    if (!rows.length) { list.replaceChildren(h('p.zcalm', { text: 'Noch niemand in der Weltrangliste. Spiel eine Runde, dann bist du drin.' })); return; }
    list.replaceChildren(...rows.map((x, i) => {
      const p = { name: String(x.name || 'Spieler').slice(0, 16), color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#8a8f98', av: [...String(x.av || '')].length <= 2 ? String(x.av || '') : '' };
      const t = g ? `${x.gw || 0} ${x.gw === 1 ? 'Sieg' : 'Siege'}` + (x.best != null ? ` · Rekord ${String(x.best).replace('.', ',')}` : '') : String(x.tr || 0);
      return h('div.zrrow' + (x.code === mine ? '.me' : ''), null,
        h('span.zrpos.p' + (i + 1), { text: String(i + 1) }), avatar(p, 'small'),
        h('div.zftx', null, h('b', { text: x.code === mine ? `${p.name} (du)` : p.name }), h('small', { text: x.updated ? ago(+x.updated) : '' })),
        h('span.zrval', null, icon(g ? 'star' : 'trophy'), h('span', { text: t })));
    }));
  });
  return box;
}

// ---------- Rechts: Spiele ----------
function drawRight(c, onPick) {
  const list = h('div.zglist');
  const search = h('input.zin', { type: 'text', enterkeyhint: 'search', placeholder: 'Spiel suchen', 'aria-label': 'Spiel suchen', value: q });
  const chips = h('div.zcats');
  const fill = () => {
    chips.replaceChildren(...CATS.map(([k, l]) => h('button.zcat' + (cat === k ? '.on' : ''), { text: l, on: { click: () => { cat = k; fill(); } } })));
    const n = q.trim().toLowerCase();
    const ks = Object.keys(ALL).filter((k) => (!cat || (CAT[k] || (ALL[k].party ? 'malen' : '')) === cat) && (!n || ALL[k].name.toLowerCase().includes(n)));
    list.replaceChildren(...ks.map((k) => {
      const g = ALL[k], d = DEV[k] || [1, 1, 1], m = modesOf(k);
      return h('button.zgrow' + (k === selGame ? '.on' : ''), { on: { click: () => { selGame = k; store.set('zGame', k); fill(); onPick(); if (innerWidth < 900) document.querySelector('.zcenter')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } },
        h('span.zgic', null, icon(g.icon)),
        h('span.zgtx', null, h('b', { text: g.name }), h('small', { text: m.party ? `Party · ${g.min} bis 8` : [m.cpu ? 'Bot' : '', m.solo ? 'Allein' : '', m.duel ? 'Zu zweit' : ''].filter(Boolean).join(' · ') || 'Eigener Bereich' })),
        h('span.zgdev', { title: DEVN.map(([nm], i) => `${nm}: ${RATE[d[i]]}`).join(', ') }, ...d.slice(0, 3).map((r, i) => h('i.r' + r, { title: `${DEVN[i][0]}: ${RATE[r]}` }))));
    }));
    if (!ks.length) list.append(h('p.zcalm', { text: 'Kein Spiel gefunden.' }));
  };
  search.addEventListener('input', () => { q = search.value; fill(); });
  c.replaceChildren(h('div.zpanel', null, h('h3.zhead', { text: 'Spiele' }), search, chips, list, h('p.zlegend', null, h('i.r2'), h('span', { text: 'gut' }), h('i.r1'), h('span', { text: 'geht' }), h('i.r0'), h('span', { text: 'eher nicht' }), h('span', { text: '· Handy, PC, iPad' }))));
  fill();
}

export { openFx };
