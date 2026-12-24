// Online-Spielen für Papierpanzer: Verbindung über PeerJS (WebRTC, direkt von Gerät zu Gerät).
// Das Gastgeber-Gerät rechnet das ganze Spiel. Gäste bekommen das Spielfeld als Video
// und schicken nur ihre Eingaben (Winkel, Kraft, Feuer, Fahren …) zurück.
// Zum Finden nutzt PeerJS seinen kostenlosen Vermittlungsdienst; die Spieldaten laufen direkt
// zwischen den Geräten (falls das Netz das nicht erlaubt, über die TURN-Server von PeerJS).
import { iceConfig } from './ice.js';
const PREFIX = 'lmspanzer-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let libP = null;

export function loadPeer() {
  if (window.Peer) return Promise.resolve();
  if (!libP) libP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = new URL('vendor/peerjs.min.js', document.baseURI).href;
    s.onload = () => res(); s.onerror = () => { libP = null; rej(new Error('PeerJS konnte nicht geladen werden')); };
    document.head.append(s);
  });
  return libP;
}
// nur für Tests: eigener Vermittlungs-Server (localStorage ppPeerHost = "localhost:9000")
export function peerOpts() {
  const o = { debug: 0, config: iceConfig() };   // TURN-Hilfe aus der Spielezentrale (js/ice.js), falls schon geholt
  try { const hs = localStorage.getItem('ppPeerHost'); if (hs) { const [host, port] = hs.split(':'); Object.assign(o, { host, port: +port || 9000, path: '/', secure: false }); } } catch (e) { /* egal */ }
  return o;
}
const mkCode = () => Array.from({ length: 4 }, () => ALPHA[(Math.random() * ALPHA.length) | 0]).join('');
export const cleanCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[O]/g, '0').replace(/[I]/g, '1').slice(0, 4);
export const cleanName = (n) => String(n || '').replace(/[<>]/g, '').trim().slice(0, 14) || 'Gast';
export const guestLink = (code) => new URL('panzer.html#' + code, document.baseURI).href;

function openPeer(id) {
  return new Promise((res, rej) => {
    const p = id ? new window.Peer(id, peerOpts()) : new window.Peer(peerOpts());
    const t = setTimeout(() => { try { p.destroy(); } catch (e) { /* egal */ } rej(Object.assign(new Error('Zeitüberschreitung'), { type: 'timeout' })); }, 15000);
    p.once('open', () => { clearTimeout(t); res(p); });
    p.once('error', (e) => { clearTimeout(t); try { p.destroy(); } catch (er) { /* egal */ } rej(e); });
  });
}

// ---------- Gastgeber ----------
// ev: { onJoin(g), onLeave(g), onError(e) } · g = { id, name }
export async function netHost(ev = {}) {
  await loadPeer();
  let peer = null, code = '';
  for (let k = 0; k < 6 && !peer; k++) {
    code = mkCode();
    try { peer = await openPeer(PREFIX + code); } catch (e) { if (e.type !== 'unavailable-id') throw e; }
  }
  if (!peer) throw new Error('Kein freier Code gefunden');
  const guests = new Map();
  let game = null, tmr = 0;
  const last = new Map();
  const send = (id, m) => { const g = guests.get(id); if (g && g.conn.open) try { g.conn.send(m); } catch (e) { /* egal */ } };
  const callGuest = (g) => {
    if (!game || !game.stream) return;
    try { if (g.call) g.call.close(); } catch (e) { /* egal */ }
    try { g.call = peer.call(g.id, game.stream); } catch (e) { g.call = null; }
    // Bild flüssig halten: lieber etwas unschärfer als ruckelig
    const tune = () => { try { const pc = g.call && g.call.peerConnection; if (!pc) return; pc.getSenders().forEach((sd) => { if (!sd.track || sd.track.kind !== 'video') return; try { sd.track.contentHint = 'motion'; } catch (e) { /* egal */ } const pr = sd.getParameters(); if (!pr.encodings || !pr.encodings.length) pr.encodings = [{}]; pr.encodings[0].maxBitrate = 2500000; pr.encodings[0].maxFramerate = 30; pr.degradationPreference = 'maintain-framerate'; sd.setParameters(pr).catch(() => {}); }); } catch (e) { /* egal */ } };
    setTimeout(tune, 1500); setTimeout(tune, 5000);
  };
  peer.on('connection', (conn) => {
    conn.on('data', (m) => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'hello') {
        if (guests.has(conn.peer)) return;
        if (guests.size >= 7) { try { conn.send({ t: 'full' }); } catch (e) { /* egal */ } return; }
        const g = { id: conn.peer, name: cleanName(m.name), conn, call: null };
        guests.set(g.id, g);
        try { ev.onJoin && ev.onJoin(g); } catch (e) { /* egal */ }
        send(g.id, { t: 'hi', code, game: !!game });
        if (game) callGuest(g);
      } else if (m.t === 'act' && game) game.act(conn.peer, m.a);
      else if (m.t === 'ping') send(conn.peer, { t: 'pong', n: m.n });
    });
    const gone = () => { const g = guests.get(conn.peer); if (!g) return; guests.delete(conn.peer); last.delete(conn.peer); try { ev.onLeave && ev.onLeave(g); } catch (e) { /* egal */ } if (game && game.leave) game.leave(conn.peer); };
    conn.on('close', gone); conn.on('error', gone);
  });
  peer.on('disconnected', () => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { /* egal */ } });
  peer.on('error', (e) => { if (ev.onError) ev.onError(e); });
  const api = {
    code, link: guestLink(code), guests,
    send, broadcast: (m) => guests.forEach((g) => send(g.id, m)),
    // ein laufendes Spiel verbinden: { stream, state(), act(id, a), leave(id) }; optional stateFor(id) = eigener Zustand pro Gast (Kartenkrieg)
    attach(gm) {
      game = gm; last.clear(); guests.forEach(callGuest);
      clearInterval(tmr);
      tmr = setInterval(() => {
        if (!game) return;
        let st; try { st = game.state(); } catch (e) { return; }
        guests.forEach((g) => { let m; try { m = game.stateFor ? { t: 'st', ...game.stateFor(g.id) } : { t: 'st', ...st, mine: st.turnNet === g.id ? 1 : 0 }; } catch (e) { return; } const j = JSON.stringify(m); if (j !== last.get(g.id)) { last.set(g.id, j); send(g.id, m); } });
      }, 110);
    },
    detach() {
      clearInterval(tmr);
      if (game) { try { guests.forEach((g) => send(g.id, { t: 'st', ...(game.stateFor ? game.stateFor(g.id) : game.state()), mine: 0, over: true })); } catch (e) { /* egal */ } }
      guests.forEach((g) => { try { if (g.call) g.call.close(); } catch (e) { /* egal */ } g.call = null; });
      game = null; last.clear();
    },
    kick(id) { const g = guests.get(id); if (!g) return; send(id, { t: 'bye' }); setTimeout(() => { try { g.conn.close(); } catch (e) { /* egal */ } }, 200); },
    close() { clearInterval(tmr); api.broadcast({ t: 'bye' }); setTimeout(() => { try { peer.destroy(); } catch (e) { /* egal */ } }, 250); },
  };
  return api;
}

// ---------- Gast ----------
// ev: { onMsg(m), onStream(stream), onClose(why) }
export async function netJoin(code, name, ev = {}) {
  await loadPeer();
  const peer = await openPeer(null);
  const conn = peer.connect(PREFIX + cleanCode(code), { reliable: true });
  peer.on('call', (call) => { call.answer(); call.on('stream', (s) => ev.onStream && ev.onStream(s)); });
  await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('Kein Spiel mit diesem Code gefunden')), 15000);
    conn.once('open', () => { clearTimeout(t); res(); });
    peer.once('error', (e) => { clearTimeout(t); rej(e.type === 'peer-unavailable' ? new Error('Kein Spiel mit diesem Code gefunden') : e); });
  });
  conn.on('data', (m) => { if (m && typeof m === 'object' && ev.onMsg) ev.onMsg(m); });
  conn.on('close', () => ev.onClose && ev.onClose('weg'));
  peer.on('disconnected', () => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { /* egal */ } });
  conn.send({ t: 'hello', name: cleanName(name) });
  return {
    act: (a) => { if (conn.open) try { conn.send({ t: 'act', a }); } catch (e) { /* egal */ } },
    close: () => { try { conn.close(); peer.destroy(); } catch (e) { /* egal */ } },
  };
}
