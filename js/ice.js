// Verbindungshilfe für Online-Spiele (Spielezentrale und Papierpanzer).
// Geräte in verschiedenen Netzen (z. B. Handy im Mobilfunk und PC bei einem Freund) können sich oft nicht direkt
// erreichen. Dann braucht WebRTC einen TURN-Server, der die Daten weiterreicht. Die kostenlosen TURN-Server von
// PeerJS sind unzuverlässig, deshalb holt die App sich Zugangsdaten für Cloudflare TURN von unserem Worker (/turn).
// Die Zugangsdaten gelten 24 Stunden und werden im Gerät gemerkt.
const KEY = 'zIce';
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
// die Standard-Server von PeerJS bleiben als Notlösung dabei
const PEERJS_TURN = { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' };

function cached() {
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Array.isArray(c.ice) && Date.now() - c.t < 20 * 3600e3) return c.ice; } catch (e) { /* egal */ }
  return null;
}
export const hasTurn = () => !!cached();

// PeerJS-Einstellung „config“: eigene TURN-Daten (falls da), STUN, PeerJS-TURN
export function iceConfig() {
  return { iceServers: [...(cached() || []), ...STUN, PEERJS_TURN] };
}

let busy = null;
// Zugangsdaten vom Worker holen (still, ohne Fehlermeldung). url = Adresse des Spiele-Workers
export function loadIce(url) {
  if (cached()) return Promise.resolve(true);
  if (!url) return Promise.resolve(false);
  if (busy) return busy;
  busy = (async () => {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
      const r = await fetch(url + '/turn', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
      const d = await r.json();
      if (!d || !d.ok || !Array.isArray(d.iceServers) || !d.iceServers.length) return false;
      const ice = d.iceServers.filter((s) => s && s.urls).slice(0, 4);
      localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), ice }));
      return true;
    } catch (e) { return false; } finally { busy = null; }
  })();
  return busy;
}

// Echter Test: bekommt dieses Gerät eine Weiterleitungs-Adresse vom TURN-Server? Nur dann klappt es sicher zwischen verschiedenen Netzen.
function relay(servers, ms = 7000) {
  return new Promise((res) => {
    let pc, t = 0, fertig = false;
    const ende = (ok) => { if (fertig) return; fertig = true; clearTimeout(t); try { pc.close(); } catch (e) { /* egal */ } res(ok); };
    try {
      pc = new RTCPeerConnection({ iceServers: servers, iceTransportPolicy: 'relay' });
      t = setTimeout(() => ende(false), ms);
      pc.onicecandidate = (e) => { if (e.candidate && / typ relay /.test(e.candidate.candidate)) ende(true); };
      pc.createDataChannel('test');
      pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(() => ende(false));
    } catch (e) { ende(false); }
  });
}
// { eigene, notloesung }: eigene Verbindungshilfe bzw. die freien Server von PeerJS
export async function testRelay() {
  const c = cached();
  const [eigene, notloesung] = await Promise.all([c ? relay(c) : false, relay([PEERJS_TURN])]);
  return { eigene, notloesung };
}
