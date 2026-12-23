// Erzbomber – echte Tonaufnahmen für das Herumlaufen (ab 7.5). Alles CC0 von OpenGameArt, Herkunft steht in snd/erz/HERKUNFT.md.
// Geladen wird erst, wenn jemand zu Fuß unterwegs ist. Fehlt eine Datei, bleibt es an der Stelle still.
const NAMEN = ['schnee1', 'schnee2', 'schnee3', 'schnee4', 'schritt1', 'schritt2', 'schritt3', 'schritt4', 'autotuer_auf', 'autotuer_zu', 'start', 'hupe', 'knall', 'knall_fern', 'schuss', 'glas', 'stein', 'gong', 'taser', 'schlag1', 'schlag2', 'funk', 'motor', 'heli'];
const SCHLEIFE = { motor: [0.3, 2.916], heli: [0.3, 2.488] };   // nahtlos: genau eine Länge der überblendeten Aufnahme
export function createKlang(X) {   // X: ac(), ziel(), stumm(), ohr() → [x, z, gier]
  const buf = {}, laeuft = {}; let geladen = false;
  function laden() {
    const ac = X.ac(); if (geladen || !ac) return; geladen = true;
    for (const n of NAMEN) fetch(new URL('../snd/erz/' + n + '.mp3', import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => new Promise((ja, nein) => { const p = ac.decodeAudioData(b, ja, nein); if (p && p.catch) p.catch(nein); })).then((b) => { buf[n] = b; }).catch(() => {});
  }
  const ort = (x, z, weit) => { if (x === undefined) return [1, 0]; const [a, b, g] = X.ohr(), dx = x - a, dz = z - b, d = Math.hypot(dx, dz), v = Math.max(0, 1 - d / weit); return [v * v, d < 0.5 ? 0 : Math.max(-0.7, Math.min(0.7, -(dx * Math.cos(g) - dz * Math.sin(g)) / d * 0.7))]; };
  function kette(ac, v, pan) { const g = ac.createGain(); g.gain.value = v; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(X.ziel()); g.pan2 = p; } else g.connect(X.ziel()); return g; }
  function spiel(n, { v = 0.6, rate = 1, x, z, weit = 45, nach = 0 } = {}) {
    laden(); const ac = X.ac(), b = buf[n]; if (!ac || !b || X.stumm()) return false; const [l, pan] = ort(x, z, weit); if (v * l < 0.012) return false;
    const q = ac.createBufferSource(); q.buffer = b; q.playbackRate.value = rate * (0.96 + Math.random() * 0.08); q.connect(kette(ac, v * l, pan)); q.start(ac.currentTime + nach); return true;
  }
  function dauer(id, n, v, rate = 1, x, z, weit = 45) {   // Dauerton: jeden Takt mit der gewünschten Lautstärke aufrufen, 0 blendet aus
    const ac = X.ac(); let L = laeuft[id]; const [l, pan] = ort(x, z, weit), laut = X.stumm() ? 0 : v * l;
    if (laut < 0.004) { if (L) { L.g.gain.setTargetAtTime(0, ac.currentTime, 0.12); const q = L.q; delete laeuft[id]; setTimeout(() => { try { q.stop(); } catch { /* schon beendet */ } }, 700); } return; }
    laden(); if (!ac || !buf[n]) return;
    if (!L) { const q = ac.createBufferSource(); q.buffer = buf[n]; q.loop = true; [q.loopStart, q.loopEnd] = SCHLEIFE[n] || [0, buf[n].duration]; const g = kette(ac, 0, pan); q.connect(g); q.start(ac.currentTime, q.loopStart); L = laeuft[id] = { q, g }; }
    L.g.gain.setTargetAtTime(laut, ac.currentTime, 0.1); L.q.playbackRate.setTargetAtTime(rate, ac.currentTime, 0.12); if (L.g.pan2) L.g.pan2.pan.setTargetAtTime(pan, ac.currentTime, 0.15);
  }
  const still = () => { for (const id of Object.keys(laeuft)) dauer(id, '', 0); };
  return { laden, spiel, dauer, still, eins: (n, anzahl, o) => spiel(n + (1 + Math.floor(Math.random() * anzahl)), o), geladen: () => Object.keys(buf).length, laufend: () => Object.keys(laeuft) };
}
