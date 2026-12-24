// Online-Spielezentrale: Online-Profil mit Freundescode, Freunde, Online-Status, Einladen, Räume,
// Spielersuche mit Bot-Auffüllen und Rangliste unter Freunden.
// Alles läuft direkt von Gerät zu Gerät über PeerJS (gleiche Technik wie Papierpanzer online, js/net.js).
// Es gibt keinen eigenen Server: Freunde sieht man nur, wenn beide gerade die Zentrale offen haben.
import { loadPeer } from './net.js';
import { iceConfig, loadIce, hasTurn } from './ice.js';
import { listProfiles, getProfile, statsOf, totals, recEvents, recordFor } from './profiles.js';
import { mirrorHost, mirrorView } from './mirror.js';

const PRE = 'lmsz-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};
export const cleanFriendCode = (c) => String(c || '').toUpperCase().replace(/O/g, '0').replace(/I/g, '1').replace(/[^A-Z0-9]/g, '').slice(0, 6);
const clean = (s, n = 16) => String(s == null ? '' : s).replace(/[<>&"]/g, '').trim().slice(0, n);
const okColor = (c) => (/^#[0-9a-f]{6}$/i.test(String(c)) ? c : '#8a8f98');
// Avatar ist ein Emoji (max. 2 Zeichen) oder leer
const okAv = (a) => { const s = String(a || ''); return [...s].length <= 2 && !/[<>&"a-z0-9]/i.test(s) ? s : ''; };

// ---------- eigenes Online-Profil ----------
function meCfg() {
  let c = store.get('zMe', null);
  if (!c || !c.code) { c = { code: Array.from({ length: 6 }, () => ALPHA[(Math.random() * ALPHA.length) | 0]).join(''), pid: null }; store.set('zMe', c); }
  return c;
}
export const myCode = () => meCfg().code;
export function mainProfile() {
  const c = meCfg(), ps = listProfiles();
  return getProfile(c.pid) || ps[0] || null;
}
export function setMainProfile(id) { const c = meCfg(); c.pid = id; store.set('zMe', c); emit(); }

// Trophäen: Siege zählen am meisten, aber auch Mitspielen bringt etwas
export function scoreOf(pid) {
  const s = statsOf(pid), t = totals(pid);
  let rec = 0;
  for (const v of Object.values(s.best || {})) if (v != null) rec++;
  const tr = t.w * 8 + t.d * 3 + t.l + t.cw * 4 + t.cd + (s.plays || 0) + rec * 5;
  const per = {};
  for (const [g, r] of Object.entries(s.games || {})) per[g] = { w: r.w, d: r.d, l: r.l };
  for (const [g, r] of Object.entries(s.cpu || {})) { const p = per[g] = per[g] || { w: 0, d: 0, l: 0 }; p.cw = r.w; }
  return { tr, w: t.w, d: t.d, l: t.l, cw: t.cw, n: t.n + t.cw + t.cd + t.cl, best: { ...(s.best || {}) }, per };
}
export const levelOf = (tr) => { const lv = Math.floor(Math.sqrt(tr / 12)) + 1; const a = 12 * (lv - 1) ** 2, b = 12 * lv ** 2; return { lv, frac: Math.max(0, Math.min(1, (tr - a) / (b - a))), next: b }; };
export function myCard() {
  const p = mainProfile();
  if (!p) return null;
  const sc = scoreOf(p.id);
  return { code: myCode(), name: p.name, color: p.color, av: p.av || '', sc, srv: serverUrl() };
}
function okCard(c) {
  if (!c || typeof c !== 'object') return null;
  const code = cleanFriendCode(c.code);
  if (code.length !== 6) return null;
  const sc = c.sc && typeof c.sc === 'object' ? c.sc : {};
  const num = (x) => Math.max(0, Math.min(1e7, Math.round(+x || 0)));
  const best = {};
  if (sc.best && typeof sc.best === 'object') for (const [k, v] of Object.entries(sc.best).slice(0, 80)) if (/^[a-z]{1,12}$/.test(k) && Number.isFinite(+v)) best[k] = +v;
  const per = {};
  if (sc.per && typeof sc.per === 'object') for (const [k, v] of Object.entries(sc.per).slice(0, 80)) if (/^[a-z]{1,12}$/.test(k) && v) per[k] = { w: num(v.w), d: num(v.d), l: num(v.l), cw: num(v.cw) };
  return { code, name: clean(c.name) || 'Spieler', color: okColor(c.color), av: okAv(c.av), sc: { tr: num(sc.tr), w: num(sc.w), d: num(sc.d), l: num(sc.l), cw: num(sc.cw), n: num(sc.n), best, per } };
}

// ---------- Freunde ----------
export const friends = () => store.get('zFriends', []);
function saveFriends(list) { store.set('zFriends', list.slice(0, 60)); }
function upsertFriend(card, add) {
  const list = friends();
  const i = list.findIndex((f) => f.code === card.code);
  if (i < 0 && !add) return false;
  const f = { ...(i >= 0 ? list[i] : { added: Date.now() }), ...card, seen: Date.now() };
  if (i >= 0) list[i] = f; else list.push(f);
  saveFriends(list);
  return i < 0;
}
export function removeFriend(code) {
  saveFriends(friends().filter((f) => f.code !== code));
  const c = links.get(code); if (c) { try { c.close(); } catch (e) { /* egal */ } links.delete(code); }
  emit();
}
export const isOnline = (code) => { const c = links.get(code); return !!(c && c.open); };

// ---------- Ereignisse an die Oberfläche ----------
const subs = new Set();
export function onChange(fn) { subs.add(fn); return () => subs.delete(fn); }
function emit(what) { for (const f of subs) try { f(what); } catch (e) { /* egal */ } }
export const ui = { toast: () => {}, invite: null, joinedAsGuest: null, guestLeft: null, matchStart: null };

// ---------- Verbindung ----------
let peer = null, peerP = null, state = 'off', pingT = 0;
export const status = () => state;
const links = new Map();     // Freundescode -> DataConnection (Freund/Raum)
function setState(s) { state = s; emit('state'); }
export async function goOnline() {
  if (peer && !peer.destroyed) return peer;
  if (peerP) return peerP;
  if (!mainProfile()) return null;
  setState('connecting');
  peerP = (async () => {
    await loadPeer();
    await loadIce(serverUrl() || (await findServer().catch(() => '')));
    const p = await new Promise((res, rej) => {
      const pp = new window.Peer(PRE + 'u-' + myCode(), peerOpts());
      const t = setTimeout(() => { try { pp.destroy(); } catch (e) { /* egal */ } rej(new Error('timeout')); }, 15000);
      pp.once('open', () => { clearTimeout(t); res(pp); });
      pp.once('error', (e) => { clearTimeout(t); try { pp.destroy(); } catch (er) { /* egal */ } rej(e); });
    });
    peer = p;
    p.on('connection', (conn) => wire(conn));
    p.on('call', onCall);
    p.on('error', (e) => {
      if (e && e.type === 'peer-unavailable') { const m = /lmsz-u-([A-Z0-9]{6})/.exec(e.message || ''); if (m) { const c = links.get(m[1]); if (c && !c.open) { c.__gone = true; links.delete(m[1]); } emit(); } }
    });
    p.on('disconnected', () => { setState('reconnecting'); setTimeout(() => { try { if (!p.destroyed) p.reconnect(); } catch (e) { /* egal */ } }, 1500); });
    p.on('open', () => setState('on'));
    setState('on');
    clearInterval(pingT);
    pingT = setInterval(pingFriends, 20000);
    pingFriends();
    return p;
  })().catch((e) => { setState(e && e.type === 'unavailable-id' ? 'twice' : 'error'); peer = null; return null; }).finally(() => { peerP = null; });
  return peerP;
}
export function goOffline() {
  clearInterval(pingT);
  leaveRoom();
  closeRoom();
  for (const c of links.values()) try { c.close(); } catch (e) { /* egal */ }
  links.clear();
  try { if (peer) peer.destroy(); } catch (e) { /* egal */ }
  peer = null; setState('off');
}
function peerOpts() {
  const o = { debug: 0, config: iceConfig() };   // mit TURN-Hilfe, damit sich auch Geräte in verschiedenen Netzen finden
  try { const hs = localStorage.getItem('ppPeerHost'); if (hs) { const [host, port] = hs.split(':'); Object.assign(o, { host, port: +port || 9000, path: '/', secure: false }); } } catch (e) { /* egal */ }
  return o;
}
// Freund ist online, aber die Verbindung kommt nicht zustande (meist verschiedene Netze ohne TURN-Hilfe)
let blockT = 0;
function netBlocked(code) {
  if (Date.now() - blockT < 600000) return;
  blockT = Date.now();
  const f = friends().find((x) => x.code === code);
  ui.toast(`Die Verbindung zu ${f ? f.name : 'deinem Freund'} wird vom Netz blockiert.` + (hasTurn() ? ' Versuch es gleich nochmal.' : ' Dafür braucht die App den Spiele-Server (Verbindungshilfe).'));
}
function connectTo(code, meta = {}) {
  if (!peer || peer.destroyed) return null;
  const old = links.get(code);
  if (old && (old.open || old.__pending)) return old;
  const c = peer.connect(PRE + 'u-' + code, { reliable: true, metadata: meta });
  c.__pending = true;
  links.set(code, c);
  setTimeout(() => { if (!c.open) { if (!c.__gone) netBlocked(code); c.__pending = false; if (links.get(code) === c) links.delete(code); try { c.close(); } catch (e) { /* egal */ } emit(); } }, 9000);
  wire(c, code);
  return c;
}
function pingFriends() {
  for (const f of friends()) if (!isOnline(f.code)) connectTo(f.code, { k: 'f' });
}
const send = (c, m) => { if (c && c.open) try { c.send(m); } catch (e) { /* egal */ } };
function wire(conn, code0 = null) {
  let code = code0;
  conn.on('open', () => {
    conn.__pending = false;
    send(conn, { t: 'hi', card: myCard(), add: !!conn.__add });
  });
  conn.on('data', (m) => {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') {
      const card = okCard(m.card);
      if (!card) return;
      if (!code) { code = card.code; const old = links.get(code); if (old && old !== conn && old.open) { /* doppelt: die neue behalten */ try { old.close(); } catch (e) { /* egal */ } } links.set(code, conn); }
      conn.__card = card;
      if (!serverUrl() && okSrv(m.card.srv)) store.set('zSrv', m.card.srv);   // Server-Adresse vom Freund übernehmen
      const isNew = upsertFriend(card, !!m.add);
      if (isNew && m.add) ui.toast(`${card.name} hat dich als Freund hinzugefügt.`);
      emit('friends');
      return;
    }
    handle(conn, code, m);
  });
  const gone = () => { if (code && links.get(code) === conn) links.delete(code); onGone(conn, code); emit(); };
  conn.on('close', gone); conn.on('error', gone);
}

// Freund per Code hinzufügen
export async function addFriend(code) {
  code = cleanFriendCode(code);
  if (code.length !== 6) return 'Der Freundescode hat 6 Zeichen.';
  if (code === myCode()) return 'Das ist dein eigener Code.';
  if (friends().some((f) => f.code === code)) return 'Den hast du schon als Freund.';
  upsertFriend({ code, name: 'Freund ' + code.slice(0, 3), color: '#8a8f98', av: '', sc: { tr: 0 } }, true);
  emit('friends');
  if (await goOnline()) { const c = connectTo(code, { k: 'f' }); if (c) c.__add = true; }
  return '';
}
// Mitspieler aus dem Raum (per Lobby-Code beigetreten) direkt als Freund speichern – mit echtem Namen
export async function addFriendCard(card) {
  if (!card || !card.code || card.code === myCode()) return 'Das geht nicht.';
  if (friends().some((f) => f.code === card.code)) return 'Den hast du schon als Freund.';
  upsertFriend({ code: card.code, name: card.name || 'Freund', color: card.color || '#8a8f98', av: card.av || '', sc: card.sc || { tr: 0 } }, true);
  emit('friends');
  if (await goOnline()) { const c = connectTo(card.code, { k: 'f' }); if (c) c.__add = true; }
  return '';
}
// Der Link nimmt die Server-Adresse mit (nur der Teil vor .workers.dev), damit Freunde gleich die Verbindungshilfe haben
export function inviteLink() {
  // s = „worker.konto“ (vor .workers.dev); alte Links mit nur „konto“ bedeuten spiele.konto
  const m = /^https:\/\/([a-z0-9-]+\.[a-z0-9-]+)\.workers\.dev$/.exec(serverUrl());
  return new URL('?z=' + myCode() + (m ? '&s=' + m[1] : ''), document.baseURI).href;
}
export function serverFromLink(sub) {
  sub = String(sub || '').toLowerCase();
  if (serverUrl()) return;
  if (/^[a-z0-9-]{1,63}\.[a-z0-9-]{1,63}$/.test(sub)) setServer(`https://${sub}.workers.dev`);
  else if (/^[a-z0-9-]{1,63}$/.test(sub)) setServer(`https://spiele.${sub}.workers.dev`);
}

// ---------- Räume: wer einlädt, ist Gastgeber; Gäste sehen sein Spiel gespiegelt ----------
let room = null;       // Gastgeber: { guests: Map(code -> {conn, card, slot}), mirror }
let guest = null;      // Gast: { conn, host: card, view }
export const roomInfo = () => (room ? { host: true, guests: [...room.guests.values()].map((g) => g.card) } : guest ? { host: false, hostCard: guest.host } : null);
export function invite(code, game) {
  const c = links.get(code);
  if (!c || !c.open) return false;
  send(c, { t: 'inv', game: game || '', gname: game ? clean(gameName(game), 30) : '' });
  return true;
}
let gameName = (k) => k;
export function setGameNames(fn) { gameName = fn; }
function ensureRoom() {
  if (room) return room;
  room = { guests: new Map(), mirror: null };
  room.mirror = mirrorHost({
    guests: () => [...room.guests.values()].map((g) => g.conn.peer),
    send: (pid, msg) => { const g = [...room.guests.values()].find((x) => x.conn.peer === pid); if (g) send(g.conn, msg); },
    names: () => ({ host: (mainProfile() || {}).name || '', guests: new Map([...room.guests.values()].map((g) => [g.card.code, g.card.name])) }),
    toast: (m) => ui.toast(m),
    nameOf: (pid) => { const g = [...room.guests.values()].find((x) => x.conn.peer === pid); return g ? g.card.name : ''; },
    call: (pid, stream, meta) => { try { return peer.call(pid, stream, { metadata: meta }); } catch (e) { return null; } },
  });
  return room;
}
function addGuest(conn, card) {
  ensureRoom();
  if (room.guests.size >= 7) { send(conn, { t: 'full' }); return; }
  const slots = [...room.guests.values()].map((g) => g.slot);
  let slot = 1; while (slots.includes(slot)) slot++;
  room.guests.set(card.code, { conn, card, slot });
  send(conn, { t: 'room', host: myCard(), slot });
  room.mirror.hello(conn.peer);
  ui.toast(`${card.name} ist in deinem Raum.`);
  emit('room');
}
export function closeRoom() {
  if (!room) return;
  for (const g of room.guests.values()) send(g.conn, { t: 'bye' });
  room.mirror.close();
  room = null;
  emit('room');
}
export function kick(code) {
  if (!room) return;
  const g = room.guests.get(code);
  if (!g) return;
  send(g.conn, { t: 'bye' });
  room.mirror.leave(g.conn.peer);
  room.guests.delete(code);
  if (!room.guests.size) closeRoom();
  emit('room');
}
// Spieler-Objekt für Spiele (Gast spielt mit, wird beim Gastgeber nicht gespeichert)
export const roomPlayers = () => (room ? [...room.guests.values()].map((g) => ({ name: g.card.name, color: g.card.color, av: g.card.av, guest: true, net: g.card.code })) : []);

// Gast: Einladung annehmen / Raum betreten
export async function joinRoom(code, how = 'inv') {
  if (!(await goOnline())) return 'Du bist nicht online.';
  leaveRoom();
  const c = connectTo(code, { k: 'f' });
  if (!c) return 'Verbindung klappt nicht.';
  const go = () => send(c, { t: 'join', card: myCard(), how });
  if (c.open) go(); else c.once('open', go);
  return '';
}
export function leaveRoom() {
  if (!guest) return;
  send(guest.conn, { t: 'leave' });
  try { guest.view && guest.view.close(); } catch (e) { /* egal */ }
  guest = null;
  emit('room');
}
const calls = new Map();
function onCall(call) {
  // nur Bilder vom eigenen Gastgeber annehmen
  if (!guest || call.peer !== guest.conn.peer) { try { call.close(); } catch (e) { /* egal */ } return; }
  call.answer();
  call.on('stream', (st) => { const mid = call.metadata && call.metadata.mid; if (guest && guest.view && mid != null) guest.view.stream(mid, st); });
}

function handle(conn, code, m) {
  switch (m.t) {
    case 'inv': if (ui.invite && conn.__card) ui.invite(conn.__card, m.gname || ''); break;
    case 'join': {
      const card = okCard(m.card) || conn.__card;
      if (!card) return;
      if (!friends().some((f) => f.code === card.code) && m.how !== 'mm') { upsertFriend(card, true); emit('friends'); }
      addGuest(conn, card);
      if (m.how === 'mm' && mm && mm.hostWait) mm.hostWait(card);
      break;
    }
    case 'leave': if (room && code && room.guests.has(code)) { const g = room.guests.get(code); room.mirror.leave(g.conn.peer); room.guests.delete(code); ui.toast(`${g.card.name} hat den Raum verlassen.`); if (!room.guests.size) closeRoom(); emit('room'); } break;
    case 'room': {
      guest = { conn, host: okCard(m.host) || conn.__card, slot: +m.slot || 1, view: null };
      if (ui.joinedAsGuest) guest.view = ui.joinedAsGuest(guest.host, (msg) => send(conn, msg), guest.slot);
      emit('room');
      break;
    }
    case 'full': ui.toast('Der Raum ist voll.'); break;
    case 'bye': if (guest && guest.conn === conn) { ui.toast('Der Gastgeber hat den Raum geschlossen.'); try { guest.view && guest.view.close(); } catch (e) { /* egal */ } guest = null; emit('room'); } break;
    case 'm': if (guest && guest.conn === conn && guest.view) guest.view.msg(m); break;
    case 'p': case 'k': case 'v': if (room && code && room.guests.has(code)) room.mirror.input(code, m); break;
    case 'res': if (guest && guest.conn === conn) { const p = mainProfile(); if (p && /^[a-z]{1,12}$/.test(m.game)) recordFor(p.id, m.game, m.f); emit('score'); setTimeout(() => uploadScore(true), 1500); } break;
    case 'pz': if (guest && guest.conn === conn && ui.panzer) ui.panzer(String(m.code || '').slice(0, 4)); break;
    case 'fz': if (guest && guest.conn === conn && ui.fest && /^[A-Z0-9]{5}$/.test(m.code)) ui.fest(m.code); break;
    case 'mm': if (mm && mm.onAsk) mm.onAsk(conn, m); break;
    case 'mmok': if (mm && mm.onOk) mm.onOk(conn, m); break;
    case 'mmno': if (mm && mm.onNo) mm.onNo(conn); break;
    default:
  }
}
function onGone(conn, code) {
  if (room && code && room.guests.has(code) && room.guests.get(code).conn === conn) { const g = room.guests.get(code); room.mirror.leave(conn.peer); room.guests.delete(code); ui.toast(`${g.card.name} ist weg.`); if (!room.guests.size) closeRoom(); }
  if (guest && guest.conn === conn) { ui.toast('Verbindung zum Gastgeber verloren.'); try { guest.view && guest.view.close(); } catch (e) { /* egal */ } guest = null; }
}
// Papierpanzer hat eigene Online-Technik: Gästen nur den Code schicken
// Grubenfest: Gäste im Raum gehen mit dem Code direkt hinüber
export function sendFestCode(code) { if (room) for (const g of room.guests.values()) send(g.conn, { t: 'fz', code }); }
export function sendPanzerCode(code) { if (room) for (const g of room.guests.values()) send(g.conn, { t: 'pz', code }); }

// Ergebnisse an Online-Gäste schicken, damit es auch in ihrer Rangliste zählt
recEvents.addEventListener('duel', (e) => {
  if (!room) return;
  const { game, A, B, res } = e.detail || {};
  for (const [p, isB] of [[A, false], [B, true]]) {
    if (!p || !p.net) continue;
    const g = room.guests.get(p.net);
    if (!g) continue;
    const f = res.w == null ? 'd' : (res.w === 1) === isB ? 'w' : 'l';
    send(g.conn, { t: 'res', game, f });
  }
});

// ---------- Spielersuche ----------
// Wer zuerst sucht, belegt einen Warteplatz (PeerJS-ID pro Spiel). Wer danach sucht, verbindet sich dorthin.
// Kommt niemand, geht es mit einem Bot los.
let mm = null;
export function cancelSearch() { if (!mm) return; mm.stop(); mm = null; emit('mm'); }
export async function search(game, { wait = 25, onTick } = {}) {
  if (mm) cancelSearch();
  if (!(await goOnline())) return { kind: 'error', why: 'offline' };
  return new Promise((resolve) => {
    let qpeer = null, done = false, t0 = Date.now(), tick = 0, blocked = false;   // blocked: jemand war da, aber die Verbindung kam nicht zustande
    const finish = (r) => { if (done) return; done = true; clearInterval(tick); try { if (qpeer) qpeer.destroy(); } catch (e) { /* egal */ } mm = null; emit('mm'); resolve(r); };
    mm = { stop: () => finish({ kind: 'cancel' }) };
    emit('mm');
    tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); if (onTick) onTick(s, wait); if (s >= wait) finish({ kind: 'bot', why: blocked ? 'net' : '' }); }, 500);
    const slotId = (k) => PRE + 'q-' + game + '-' + k;
    const tryHost = (k) => {
      if (done) return;
      if (k > 2) { finish({ kind: 'bot', why: blocked ? 'net' : '' }); return; }
      const q = new window.Peer(slotId(k), peerOpts());
      q.once('open', () => {
        if (done) { try { q.destroy(); } catch (e) { /* egal */ } return; }
        qpeer = q;
        // Jemand fragt an: Freundescode zurückgeben, dann kommt er über die normale Verbindung in den Raum
        q.on('connection', (c) => {
          c.on('data', (m) => {
            if (!m || m.t !== 'mm' || done) { if (m && m.t === 'mm') try { c.send({ t: 'mmno' }); } catch (e) { /* egal */ } return; }
            const card = okCard(m.card);
            if (!card) return;
            try { c.send({ t: 'mmok', code: myCode() }); } catch (e) { /* egal */ }
            mm.hostWait = null;
            // er kommt gleich mit „join“ (how: mm)
            const w = setTimeout(() => finish({ kind: 'bot' }), 12000);
            mm.hostWait = (who) => { if (who.code !== card.code) return; clearTimeout(w); finish({ kind: 'host', guest: who }); };
          });
        });
      });
      q.once('error', (e) => {
        try { q.destroy(); } catch (er) { /* egal */ }
        if (done) return;
        if (e && e.type === 'unavailable-id') tryJoin(k);   // da wartet schon jemand
        else finish({ kind: 'bot' });
      });
    };
    const tryJoin = (k) => {
      const c = peer.connect(slotId(k), { reliable: true });
      const t = setTimeout(() => { blocked = true; try { c.close(); } catch (e) { /* egal */ } tryHost(k + 1); }, 8000);
      c.on('open', () => { try { c.send({ t: 'mm', card: myCard() }); } catch (e) { /* egal */ } });
      c.on('data', async (m) => {
        if (!m || done) return;
        clearTimeout(t);
        if (m.t === 'mmok' && cleanFriendCode(m.code).length === 6) {
          try { c.close(); } catch (e) { /* egal */ }
          const err = await joinRoom(cleanFriendCode(m.code), 'mm');
          finish(err ? { kind: 'bot', why: 'net' } : { kind: 'guest' });
        } else { try { c.close(); } catch (e) { /* egal */ } tryHost(k + 1); }
      });
    };
    tryHost(0);
  });
}

// ---------- Weltrangliste (Cloudflare Worker: worker/spiele-worker.js, D1-Datenbank „spiele“) ----------
const SERVER = 'https://lernen.bastian-buchmann39.workers.dev';   // Worker „lernen“ (Code aus worker/spiele-worker.js, D1 spiele)
const okSrv = (u) => typeof u === 'string' && (/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(u) || (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(u) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)));   // lokal nur zum Testen
export const serverUrl = () => { const u = store.get('zSrv', ''); return okSrv(u) ? u : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '' : SERVER; };   // beim lokalen Testen nie in die echte Weltrangliste schreiben
export function setServer(u) { u = String(u || '').trim().replace(/\/+$/, ''); if (u && !/^https?:/.test(u)) u = 'https://' + u; if (u && !okSrv(u)) return false; store.set('zSrv', u); emit('srv'); return true; }
let findP = null;
export function findServer() {
  if (serverUrl()) return Promise.resolve(serverUrl());
  if (findP) return findP;
  // Wer den Vertretungsplan-Worker hat, hat dieselbe workers.dev-Adresse: spiele.<name>.workers.dev ausprobieren
  findP = (async () => {
    try {
      const c = await (await import('./vplan.js')).vplanCfg();
      const m = /^https:\/\/[a-z0-9-]+\.([a-z0-9-]+)\.workers\.dev/.exec((c && c.url) || '');
      if (!m) return '';
      for (const name of ['spiele', 'lernen']) {   // Worker-Name aus der Anleitung, sonst der, den der Nutzer schon hatte
        const u = `https://${name}.${m[1]}.workers.dev`;
        try { const r = await fetch(u + '/ping', { signal: AbortSignal.timeout(6000) }); if (r.ok && (await r.json()).ok) { store.set('zSrv', u); emit('srv'); return u; } } catch (e) { /* nächster */ }
      }
    } catch (e) { /* egal */ }
    return '';
  })().finally(() => { setTimeout(() => { findP = null; }, 60000); });
  return findP;
}
let upT = 0;
export const inWorld = () => { const c = meCfg(); return !!(c.welt || c.secret); };
export function joinWorld() { const c = meCfg(); c.welt = true; store.set('zMe', c); return uploadScore(true); }
export async function uploadScore(force = false) {
  const u = await findServer();
  const card = myCard();
  if (!u || !card) return false;
  if (!inWorld()) return false;   // Name und Punkte werden erst nach eigenem Ja öffentlich
  if (!force && Date.now() - upT < 15000) return true;
  upT = Date.now();
  const c = meCfg();
  if (!c.secret) { c.secret = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('zMe', c); }
  try {
    const r = await fetch(u + '/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: c.code, secret: c.secret, card }), signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    return !!j.ok;
  } catch (e) { return false; }
}
export async function worldTop(game = '') {
  const u = await findServer();
  if (!u) return { none: true };
  try {
    const r = await fetch(`${u}/top?n=50${game ? '&game=' + encodeURIComponent(game) : ''}`, { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    return j.ok ? { rows: Array.isArray(j.rows) ? j.rows.slice(0, 100) : [] } : { error: true };
  } catch (e) { return { error: true }; }
}
recEvents.addEventListener('duel', () => setTimeout(() => uploadScore(true), 1500));

export { mirrorView };
