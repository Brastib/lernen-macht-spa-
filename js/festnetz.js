// Verbindungsschicht für Grubenfest online. Zwei Wege, gleiche Schnittstelle:
//   1. direkt von Gerät zu Gerät (PeerJS/WebRTC), schnell, klappt im selben Netz und bei vielen Heimnetzen
//   2. Weiterleiter (worker/relay, WebSocket über Port 443), klappt auch zwischen Netzen, die Direktverbindungen sperren
// Gäste probieren erst 1, dann 2. Der Gastgeber ist auf beiden Wegen gleichzeitig erreichbar.
// Nachrichten: JSON-Objekte oder { v: Uint8Array } (Bilddaten). Große Nachrichten werden zerlegt.
import { loadPeer, peerOpts } from './net.js';
import { loadIce } from './ice.js';
const PRE = 'lmsfest-', ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', TEIL = 15000;
const ls = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
export const RELAY = () => ls('zRelay') || 'https://lernapp-relay.bastian-buchmann39.workers.dev';   // zRelay nur für Tests
const zwang = () => ls('festWeg');   // nur für Tests: 'relay' oder 'direkt'
export const festCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const zufall = (n, a = ALPHA) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => a[x % a.length]).join('');
const enc = new TextEncoder(), dec = new TextDecoder();
export async function relayDa() { try { const r = await fetch(RELAY() + '/ping', { cache: 'no-store', signal: AbortSignal.timeout(5000) }); return !!(await r.json()).relay; } catch (e) { return false; } }

// ---------- Rahmen: [Art 1 Byte][Daten]; Art 1 = JSON, 2 = Bild, 3 = Teilstück ([letztes?][Art][Daten]) ----------
const packe = (m) => { const roh = m.v ? m.v : enc.encode(JSON.stringify(m)), b = new Uint8Array(roh.length + 1); b[0] = m.v ? 2 : 1; b.set(roh, 1); return b; };
function zerlege(b, sende) { if (b.length <= TEIL) return sende(b); for (let i = 0; i < b.length; i += TEIL) { const s = b.subarray(i, i + TEIL), t = new Uint8Array(s.length + 2); t[0] = 3; t[1] = i + TEIL >= b.length ? 1 : 0; t.set(s, 2); sende(t); } }
function leser(cb) {
  let teile = [];
  const auf = (b) => { if (b[0] === 1) { let m; try { m = JSON.parse(dec.decode(b.subarray(1))); } catch (e) { return; } if (m && typeof m === 'object') cb(m); } else if (b[0] === 2) cb({ v: b.subarray(1) }); };
  return (d) => {
    const b = d instanceof Uint8Array ? d : d instanceof ArrayBuffer ? new Uint8Array(d) : null; if (!b || !b.length) return;
    if (b[0] !== 3) return auf(b);
    teile.push(b.subarray(2)); if (teile.length > 400) { teile = []; return; }
    if (b[1]) { const g = new Uint8Array(teile.reduce((n, t) => n + t.length, 0)); let o = 0; for (const t of teile) { g.set(t, o); o += t.length; } teile = []; auf(g); }
  };
}
const peerAuf = (id) => new Promise((ja, nein) => { const p = id ? new window.Peer(id, peerOpts()) : new window.Peer(peerOpts()), t = setTimeout(() => { p.destroy(); nein(new Error('zeit')); }, 12000); p.once('open', () => { clearTimeout(t); ja(p); }); p.once('error', (e) => { clearTimeout(t); p.destroy(); nein(e); }); });
const wsUrl = (code, q) => RELAY().replace(/^http/, 'ws') + '/r/' + code + '?' + new URLSearchParams(q);

// ---------- Gastgeber ----------
// ev: { kommt(g), geht(g), msg(g, m), wege({direkt, relay}) }; g = { key, weg, senden(m), stau(), zu() }
export async function festHost(ev) {
  const gaeste = new Map(), wege = { direkt: false, relay: false }, key = zufall(20); let zu = false, peer = null, ws = null, code = '', tR = 0, puls = 0, versuch = 0;
  const melde = (k, v) => { if (wege[k] === v) return; wege[k] = v; ev.wege?.({ ...wege }); };
  const rein = (g) => { gaeste.set(g.key, g); ev.kommt(g); }, raus = (g) => { if (gaeste.get(g.key) !== g) return; gaeste.delete(g.key); ev.geht(g); };
  function direkt(p) {
    p.on('connection', (c) => {
      const g = { key: 'd:' + c.connectionId, weg: 'direkt', senden: (m) => { if (c.open) zerlege(packe(m), (b) => { try { c.send(b); } catch (e) { /* zu */ } }); }, stau: () => c.dataChannel?.bufferedAmount || 0, zu: () => setTimeout(() => c.close(), 150) };
      const lies = leser((m) => ev.msg(g, m));
      c.on('open', () => rein(g)); c.on('data', lies); c.on('close', () => raus(g)); c.on('error', () => raus(g));
      c.peerConnection?.addEventListener('connectionstatechange', () => { if (c.peerConnection?.connectionState === 'failed') { c.close(); raus(g); } });
    });
    p.on('disconnected', () => { melde('direkt', false); const nochmal = () => { if (zu || p.destroyed || !p.disconnected) return; try { p.reconnect(); } catch (e) { /* später */ } setTimeout(nochmal, 5000); }; setTimeout(nochmal, 1500); });
    p.on('open', () => melde('direkt', true)); p.on('error', () => { /* einzelne Gäste */ });
  }
  function relay() {
    if (zu) return; const w = new WebSocket(wsUrl(code, { rolle: 'h', key })), plaetze = new Map(); w.binaryType = 'arraybuffer'; ws = w;
    w.onopen = () => { versuch = 0; melde('relay', true); clearInterval(puls); puls = setInterval(() => { if (w.readyState === 1) w.send('ping'); }, 20000); };
    w.onmessage = (e) => {
      if (typeof e.data === 'string') { if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.t === 'da') { const alt = plaetze.get(m.n); if (alt) raus(alt.g);
          const g = { key: 'r:' + m.n + ':' + zufall(6), weg: 'relay', senden: (x) => { if (w.readyState !== 1) return; const b = packe(x), t = new Uint8Array(b.length + 2); t[0] = (1 << m.n) & 255; t[1] = (1 << m.n) >> 8; t.set(b, 2); w.send(t); }, stau: () => w.bufferedAmount, zu: () => { g.senden({ t: 'ende' }); raus(g); } };
          plaetze.set(m.n, { g, lies: leser((x) => ev.msg(g, x)) }); rein(g); }
        if (m.t === 'weg') { const p = plaetze.get(m.n); if (p) { plaetze.delete(m.n); raus(p.g); } } return; }
      const b = new Uint8Array(e.data); plaetze.get(b[0])?.lies(b.subarray(1));
    };
    w.onclose = () => { clearInterval(puls); melde('relay', false); for (const p of plaetze.values()) raus(p.g); if (!zu && ws === w) tR = setTimeout(relay, Math.min(30000, 2000 * 2 ** versuch++)); };
  }
  const relayAn = zwang() === 'direkt' ? false : await relayDa();
  if (zwang() !== 'relay') { await loadIce(ls('zSrv') ? JSON.parse(ls('zSrv')) : 'https://lernen.bastian-buchmann39.workers.dev').catch(() => {}); try { await loadPeer(); for (let k = 0; k < 5 && !peer; k++) { code = zufall(5); try { peer = await peerAuf(PRE + code); } catch (e) { if (e.type !== 'unavailable-id') break; } } } catch (e) { /* ohne PeerJS geht noch der Weiterleiter */ } }
  if (!peer && !relayAn) throw new Error('Keine Verbindung ins Internet, oder das Netz sperrt den Dienst.');
  code = code || zufall(5); if (peer) { direkt(peer); melde('direkt', true); } if (relayAn) relay(); else if (zwang() !== 'direkt') { const suche = async () => { if (zu || ws) return; if (await relayDa()) { if (!zu) relay(); } else tR = setTimeout(suche, 60000); }; tR = setTimeout(suche, 60000); }   // wird er später eingerichtet, geht es ohne neuen Raum weiter
  const ende = () => { zu = true; clearTimeout(tR); clearInterval(puls); for (const g of gaeste.values()) g.senden({ t: 'ende' }); setTimeout(() => { peer?.destroy(); ws?.close(); }, 300); };
  return { code, wege, gaeste, relayAn, ende };
}

// ---------- Gast ----------
// ev: { msg(m), zu() }. Ergebnis: { weg, senden(m), stau(), schliessen() }. Fehler: Error mit art 'keinraum' | 'voll' | 'netz'
const fehler = (art) => Object.assign(new Error(art), { art });
async function gastDirekt(code, ev) {
  await loadIce(ls('zSrv') ? JSON.parse(ls('zSrv')) : 'https://lernen.bastian-buchmann39.workers.dev').catch(() => {});
  await loadPeer(); const peer = await peerAuf(null);
  return new Promise((ja, nein) => {
    const c = peer.connect(PRE + code, { reliable: true, serialization: 'raw' }); let offen = false, aus = false;
    const schluss = (art) => { if (aus) return; aus = true; clearTimeout(t); setTimeout(() => peer.destroy(), 100); if (offen) ev.zu(); else nein(fehler(art)); };
    const t = setTimeout(() => schluss('netz'), 22000);
    peer.on('error', (e) => { if (!offen) schluss(e.type === 'peer-unavailable' ? 'keinraum' : 'netz'); });
    c.on('data', leser(ev.msg)); c.on('close', () => schluss('netz')); c.on('error', () => schluss('netz'));
    c.peerConnection?.addEventListener('connectionstatechange', () => { if (c.peerConnection?.connectionState === 'failed') schluss('netz'); });
    c.on('open', () => { offen = true; clearTimeout(t); ja({ weg: 'direkt', senden: (m) => { if (c.open) zerlege(packe(m), (b) => { try { c.send(b); } catch (e) { /* zu */ } }); }, stau: () => c.dataChannel?.bufferedAmount || 0, schliessen: () => { aus = true; c.close(); setTimeout(() => peer.destroy(), 200); } }); });
  });
}
function gastRelay(code, id, ev) {
  return new Promise((ja, nein) => {
    const w = new WebSocket(wsUrl(code, { rolle: 'g', id })); w.binaryType = 'arraybuffer'; let offen = false, aus = false, puls = 0; const lies = leser(ev.msg);
    const schluss = (art) => { if (aus) return; aus = true; clearTimeout(t); clearInterval(puls); try { w.close(); } catch (e) { /* egal */ } if (offen) ev.zu(); else nein(fehler(art)); };
    const t = setTimeout(() => schluss('netz'), 12000);
    w.onmessage = (e) => { if (typeof e.data !== 'string') return lies(e.data); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.t === 'ok') { offen = true; clearTimeout(t); puls = setInterval(() => { if (w.readyState === 1) w.send('ping'); }, 20000); ja({ weg: 'relay', senden: (x) => { if (w.readyState === 1) w.send(packe(x)); }, stau: () => w.bufferedAmount, schliessen: () => { aus = true; clearInterval(puls); w.close(); } }); } else if (m.t === 'keinraum' || m.t === 'voll') schluss(m.t); else if (m.t === 'ende') schluss('netz'); };
    w.onclose = () => schluss('netz'); w.onerror = () => schluss('netz');
  });
}
// Direkt und (kurz danach) über den Weiterleiter gleichzeitig; wer zuerst steht, gewinnt.
export async function festGast(code, id, ev, status = () => {}) {
  const Z = zwang(), daP = Z === 'direkt' ? Promise.resolve(false) : relayDa(); let fertig = false, art = 'netz';
  // Nachrichten und das Ende des Verlierers interessieren niemanden mehr
  const weg = (start) => { const e = { tot: false }; return start({ msg: (m) => { if (!e.tot) ev.msg(m); }, zu: () => { if (!e.tot) ev.zu(); } }).then((n) => { if (fertig) { e.tot = true; n.schliessen(); throw fehler('zuspaet'); } fertig = true; return n; }); };
  status('Verbinde …'); let direktAus = null; const direktWeg = new Promise((r) => { direktAus = r; });
  const direkt = Z === 'relay' ? Promise.reject(fehler('netz')) : weg((e) => gastDirekt(code, e));
  direkt.catch((e) => { if (e.art === 'keinraum') art = 'keinraum'; direktAus(); });
  const relay = (async () => { await Promise.race([direktWeg, new Promise((r) => setTimeout(r, 3500))]); if (fertig) throw fehler('zuspaet'); if (!(await daP)) throw fehler('ohnerelay'); status('Verbinde über den Weiterleiter …'); return weg((e) => gastRelay(code, id, e)); })();
  relay.catch(() => {}); const langsam = setTimeout(() => { if (!fertig) status('Dauert etwas länger, ich probiere es weiter …'); }, 9000);
  try { return await Promise.any([direkt, relay]); } catch (x) {
    const g = (x.errors || []).map((e) => e.art); throw fehler(g.includes('voll') ? 'voll' : g.includes('keinraum') || art === 'keinraum' ? 'keinraum' : g.includes('ohnerelay') && Z !== 'direkt' ? 'ohnerelay' : 'netz');
  } finally { clearTimeout(langsam); }
}
