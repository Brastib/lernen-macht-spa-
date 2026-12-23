// Erzbomber – Musik in der Stadt (ab 6.19). Keine Aufnahmen: jedes Stück wird einmal aus Noten berechnet und liegt dann als Klang im Speicher.
// Lieder: gemeinfreie Weihnachtslieder (19. Jahrhundert und älter) und eigene Stücke. Quellen stehen an festen Orten in der Stadt;
// je weiter die Kamera weg ist, desto leiser. Höchstens zwei Quellen sind gleichzeitig zu hören.
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const TON = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const hz = (n) => { const m = /^([a-g])(#|b)?(\d)$/.exec(n); return 440 * Math.pow(2, (TON[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
const AK = { C: 'c3 e3 g3', G: 'g2 b2 d3', G7: 'g2 b2 f3', F: 'f2 a2 c3', Am: 'a2 c3 e3', Dm: 'd3 f3 a3', D7: 'd3 f#3 c4', Em: 'e3 g3 b3', Fm: 'f3 g#3 c4', C7: 'e3 g3 a#3', Cj: 'c3 e3 b3', Fj: 'f2 a2 e3', Bb: 'a#2 d3 f3', E7: 'e3 g#3 d4', A7: 'a2 c#3 g3', Dm9: 'd3 f3 e4' };
// t = Schläge pro Minute, k = Schläge pro Takt, m = Melodie „Note:Länge“ (r = Pause), a = ein Akkord je Takt, v = Auftakt in Schlägen
const JB = 'e4:1 e4:1 e4:2 e4:1 e4:1 e4:2 e4:1 g4:1 c4:1.5 d4:.5 e4:4 f4:1 f4:1 f4:1.5 f4:.5 f4:1 e4:1 e4:1 e4:1 ';
export const LIEDER = {
  jingle: { n: 'Jingle Bells (1857)', t: 176, k: 4, m: 'g3:1 e4:1 d4:1 c4:1 g3:3 g3:.5 g3:.5 g3:1 e4:1 d4:1 c4:1 a3:4 a3:1 f4:1 e4:1 d4:1 b3:4 g4:1 g4:1 f4:1 d4:1 e4:4 g3:1 e4:1 d4:1 c4:1 g3:4 g3:1 e4:1 d4:1 c4:1 a3:4 a3:1 f4:1 e4:1 d4:1 g4:1 g4:1 g4:1 g4:1 a4:1 g4:1 f4:1 d4:1 c4:2 g4:2 ' + JB + 'e4:1 d4:1 d4:1 e4:1 d4:2 g4:2 ' + JB + 'g4:1 g4:1 f4:1 d4:1 c4:4',
    a: 'C C C F F G G C C C C F F G G C C C C C F C D7 G C C C C F C G C', schelle: 1 },
  stille: { n: 'Stille Nacht (1818)', t: 132, k: 6, m: 'g4:3 a4:1 g4:2 e4:6 g4:3 a4:1 g4:2 e4:6 d5:4 d5:2 b4:6 c5:4 c5:2 g4:6 a4:4 a4:2 c5:3 b4:1 a4:2 g4:3 a4:1 g4:2 e4:6 a4:4 a4:2 c5:3 b4:1 a4:2 g4:3 a4:1 g4:2 e4:6 d5:4 d5:2 f5:3 d5:1 b4:2 c5:6 e5:6 c5:2 g4:2 e4:2 g4:3 f4:1 d4:2 c4:6 r:6', a: 'C C C C G G C C F F C C F F C C G G C C C G7 C C' },
  tanne: { n: 'O Tannenbaum (1824)', t: 100, k: 3, v: 1, m: 'g4:.75 g4:.25 c5:.75 c5:.25 c5:1.5 d5:.5 e5:.75 e5:.25 e5:1.5 e5:.5 d5:.5 e5:.5 f5:1 b4:1 d5:1 c5:1 r:.5 g5:.5 g5:.5 e5:.5 a5:1.5 g5:.5 g5:.5 f5:.5 f5:1 r:.5 f5:.5 f5:.5 d5:.5 g5:1.5 f5:.5 f5:.5 e5:.5 e5:1 g4:.75 g4:.25 c5:.75 c5:.25 c5:1.5 d5:.5 e5:.75 e5:.25 e5:1.5 e5:.5 d5:.5 e5:.5 f5:1 b4:1 d5:1 c5:2', a: 'C C G C C Dm G C C C G C' },
  deck: { n: 'Deck the Halls (Wales, 16. Jh.)', t: 168, k: 4, m: 'g4:1.5 f4:.5 e4:1 d4:1 c4:1 d4:1 e4:1 c4:1 d4:.5 e4:.5 f4:.5 d4:.5 e4:1.5 d4:.5 c4:1 b3:1 c4:2 g4:1.5 f4:.5 e4:1 d4:1 c4:1 d4:1 e4:1 c4:1 d4:.5 e4:.5 f4:.5 d4:.5 e4:1.5 d4:.5 c4:1 b3:1 c4:2 d4:1.5 e4:.5 f4:1 d4:1 e4:1.5 f4:.5 g4:1 d4:1 e4:.5 f#4:.5 g4:1 a4:.5 b4:.5 c5:1 b4:1 a4:1 g4:2 g4:1.5 f4:.5 e4:1 d4:1 c4:1 d4:1 e4:1 c4:1 a4:.5 a4:.5 a4:.5 a4:.5 g4:1.5 f4:.5 e4:1 d4:1 c4:2', a: 'C C G C C C G C G C C G C C F C', schelle: 1 },
  wish: { n: 'We Wish You a Merry Christmas (England, 16. Jh.)', t: 168, k: 3, v: 1, m: 'g4:1 c5:1 c5:.5 d5:.5 c5:.5 b4:.5 a4:1 a4:1 a4:1 d5:1 d5:.5 e5:.5 d5:.5 c5:.5 b4:1 g4:1 g4:1 e5:1 e5:.5 f5:.5 e5:.5 d5:.5 c5:1 a4:1 g4:.5 g4:.5 a4:1 d5:1 b4:1 c5:2 g4:1 c5:1 c5:1 c5:1 b4:2 b4:1 c5:1 b4:1 a4:1 g4:2 d5:1 e5:1 d5:1 c5:1 g5:1 g4:1 g4:.5 g4:.5 a4:1 d5:1 b4:1 c5:3', a: 'C F D7 G E7 Am Dm C C G F G C C G C', schelle: 1 },
  joy: { n: 'Joy to the World (1839)', t: 144, k: 4, m: 'c5:2 b4:1.5 a4:.5 g4:3 f4:1 e4:2 d4:2 c4:3 g4:1 a4:3 a4:1 b4:3 b4:1 c5:3 c5:1 c5:1 b4:1 a4:1 g4:1 g4:1.5 f4:.5 e4:1 c5:1 c5:1 b4:1 a4:1 g4:1 g4:1.5 f4:.5 e4:1 e4:1 e4:1 e4:1 e4:1 e4:.5 f4:.5 g4:3 f4:.5 e4:.5 d4:1 d4:1 d4:1 d4:.5 e4:.5 f4:3 e4:.5 d4:.5 c4:1 c5:2 a4:1 g4:1.5 f4:.5 e4:1 f4:1 e4:2 d4:2 c4:4', a: 'C C G C F G C C C C C C C G G F C G C' },
  flocken: { n: 'Flocken über Erzstadt (eigenes Stück)', t: 92, k: 3, m: 'e5:1 g5:1 b5:1 a5:2 g5:1 e5:1 d5:1 c5:1 d5:3 c5:1 e5:1 g5:1 f5:2 e5:1 d5:1 b4:1 g4:1 e5:3 a4:1 c5:1 e5:1 d5:2 c5:1 b4:1 d5:1 f5:1 e5:3 f5:1 e5:1 c5:1 a4:1 b4:1 c5:1 d5:1 g4:1 b4:1 c5:3', a: 'Cj Am Fj G Am Fj G7 Cj Am Dm E7 Am Fj Dm G7 Cj' },
  laterne: { n: 'Laternenwalzer (eigenes Stück)', t: 112, k: 3, m: 'g4:1.5 a4:.5 b4:1 d5:2 b4:1 c5:1 b4:1 a4:1 g4:3 e4:1.5 f4:.5 g4:1 a4:2 c5:1 b4:1 a4:1 f4:1 g4:3 c5:1.5 d5:.5 e5:1 d5:2 c5:1 a4:1 c5:1 a4:1 g4:3 f4:1 a4:1 c5:1 e4:1 g4:1 c5:1 d4:1 f4:1 b4:1 c5:3', a: 'G G7 Fj C C F G7 C Am G F C F C G7 C' },
  neujahr: { n: 'Mitternacht über dem Krater (eigenes Stück)', t: 76, k: 4, m: 'c5:2 g4:1 e5:1 d5:3 r:1 a4:2 e5:1 c5:1 b4:3 r:1 f4:1 a4:1 c5:1 e5:1 d5:2 c5:2 g5:2 e5:1 d5:1 c5:3 r:1 a4:1 c5:1 e5:2 g5:2 e5:2 f5:1 e5:1 d5:1 c5:1 d5:4', a: 'C G Am Em Fj Dm9 C Am Am Em F G', flaeche: 1 },
};
const RATE = 22050;
export function noten(id) {   // prüft und zerlegt: [Beginn, Länge, Hz] und die Gesamtdauer in Schlägen
  const L = LIEDER[id]; let t = 0; const N = []; for (const q of L.m.trim().split(/\s+/)) { const [n, d] = q.split(':'); if (n !== 'r') N.push([t, +d, hz(n)]); t += +d; } return { N, L: t, takte: (t - (L.v || 0)) / L.k, ak: L.a.split(' ').length };
}

export function createMusik(X) {   // X: { CITY, S, ac(), master(), aktiv(), silvester(), ohr(), rechts(), innen(), orte(), MOBILE }
  const lager = new Map(), quellen = []; let t = 0, bereit = null, probe = 0, OK = typeof OfflineAudioContext !== 'undefined';
  // Klangfarben: 0 Spieluhr (Läden), 1 Drehorgel (Markt), 2 Akkordeon (Straßenmusik), 3 Glocken und Fläche (Silvester)
  async function rechnen(id, art) {
    const k = id + art; if (lager.has(k)) { const b = lager.get(k); lager.delete(k); lager.set(k, b); return b; } const P = (async () => {
      const L = LIEDER[id], q = noten(id), s = 60 / L.t, dauer = q.L * s + 2.2, C = new OfflineAudioContext(1, Math.ceil(dauer * RATE), RATE), aus = C.createGain(), echo = C.createDelay(0.5), eg = C.createGain(), lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = [5200, 4200, 3300, 5000][art];
      aus.gain.value = 0.5; echo.delayTime.value = 0.21; eg.gain.value = art === 3 ? 0.4 : 0.22; aus.connect(lp); lp.connect(C.destination); lp.connect(echo); echo.connect(eg); eg.connect(C.destination); eg.connect(echo);
      const ton = (f, a, d, typ, v, an = 0.008, halt = false) => { const o = C.createOscillator(), g = C.createGain(); o.type = typ; o.frequency.value = f; g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(v, a + an); if (halt) { g.gain.setValueAtTime(v, Math.max(a + an, a + d - 0.07)); g.gain.linearRampToValueAtTime(0.0001, a + d); } else g.gain.exponentialRampToValueAtTime(0.0001, a + d); o.connect(g); g.connect(aus); o.start(a); o.stop(a + d + 0.02); };
      for (const [b, l, f] of q.N) { const a = 0.05 + b * s, d = l * s;
        if (art === 0) { ton(f * 2, a, Math.max(0.9, d * 1.6), 'sine', 0.34); ton(f * 6, a, 0.35, 'sine', 0.07); ton(f * 4, a, 0.7, 'sine', 0.08); }
        else if (art === 3) { ton(f, a, d + 1.6, 'sine', 0.3, 0.02); ton(f * 2.76, a, 0.9, 'sine', 0.05); ton(f * 2, a, d + 0.8, 'triangle', 0.05, 0.02); }
        else { const w = art === 1 ? 'square' : 'sawtooth', v = art === 1 ? 0.085 : 0.075; ton(f, a, d * 0.92, w, v, 0.02, true); ton(f * 1.004, a, d * 0.92, w, v * 0.8, 0.02, true); if (art === 1) ton(f * 2, a, d * 0.92, 'triangle', 0.12, 0.02, true); } }
      const A = L.a.split(' '); A.forEach((n, i) => { const T = AK[n].split(' ').map(hz), a = 0.05 + ((L.v || 0) + i * L.k) * s, takt = L.k * s; if (a > dauer - 1.8) return;
        if (L.flaeche || art === 3) T.forEach((f) => ton(f, a, takt * 1.05, 'triangle', 0.07, 0.5, true));
        else { const hart = L.k === 6 ? [0, 3] : L.k === 4 ? [0, 2] : [0]; for (const h of hart) ton(T[0], a + h * s, s * (L.k === 3 ? 1.4 : 1.7), 'triangle', 0.2); for (let h = 1; h < L.k; h++) if (!hart.includes(h)) T.slice(1).forEach((f) => ton(f * (art === 0 ? 2 : 1), a + h * s, s * 0.8, art === 0 ? 'sine' : 'triangle', art === 0 ? 0.075 : 0.085)); }
        if (L.schelle && art !== 3) for (let h = 0; h < L.k; h++) for (const f of [5100, 6700, 8300]) ton(f, a + h * s, 0.07, 'sine', h % 2 ? 0.012 : 0.02, 0.002); });
      const B = await C.startRendering(), D = B.getChannelData(0); let m = 0; for (let i = 0; i < D.length; i++) m = Math.max(m, Math.abs(D[i])); if (m > 0) for (let i = 0; i < D.length; i++) D[i] *= 0.85 / m;   // alle Stücke gleich laut
      return B; })(); lager.set(k, P); if (lager.size > (X.MOBILE ? 3 : 5)) lager.delete(lager.keys().next().value); return P;
  }
  // Quelle: { x, z, art, raum, liste, laut }
  function start(q) {
    const AC = X.ac(); if (q.lädt || q.src) return; q.lädt = true; const id = q.liste[q.i++ % q.liste.length];
    rechnen(id, q.art).then((b) => { q.lädt = false; if (!q.will || !X.ac()) return; const s = AC.createBufferSource(); s.buffer = b; q.lp = AC.createBiquadFilter(); q.lp.type = 'lowpass'; q.g = AC.createGain(); q.g.gain.value = 0.0001; q.pan = AC.createStereoPanner ? AC.createStereoPanner() : null; s.connect(q.lp); q.lp.connect(q.g); if (q.pan) { q.g.connect(q.pan); q.pan.connect(X.master()); } else q.g.connect(X.master()); q.src = s; q.id = id; s.onended = () => { if (q.src === s) { q.src = null; q.id = null; q.pause = 5 + Math.random() * 8; } }; s.start(); }).catch(() => { q.lädt = false; OK = false; });
  }
  function stop(q) { if (q.src) { const s = q.src; q.src = null; q.id = null; s.onended = null; try { s.stop(); } catch (e) { /* schon aus */ } q.g.disconnect(); if (q.pan) q.pan.disconnect(); } }
  function takt(dt) {
    t += dt; if (t < 0.2) return; const d = t; t = 0; const AC = X.ac(); probe = Math.max(0, probe - d); if (!OK || !AC) return;
    const an = !X.S.mute && !X.S.musikAus && !document.hidden && AC.state === 'running', silv = X.silvester(), modus = !an ? null : silv ? 'silv' : X.aktiv() || probe > 0 ? 'xmas' : null;
    if (bereit !== CITYKEY()) { bereit = CITYKEY(); quellen.forEach(stop); quellen.length = 0; for (const o of X.orte()) quellen.push({ i: Math.floor(Math.random() * 6), pause: Math.random() * 3, laut: 1, pegel: 0, ...o }); }
    const E = X.ohr(), R = X.rechts() || [1, 0, 0], innen = X.innen();
    for (const q of quellen) { const e = Math.hypot(q.x - E[0], (E[1] - q.y) * 0.8, q.z - E[2]), da = !!modus && (q.modus || 'xmas') === modus && !(q.zu && q.zu()); q.soll = da ? q.laut * (q.raum && innen !== q.raum ? 0.35 : innen && innen !== q.raum ? 0.25 : 1) / (1 + (e / 24) ** 2) : 0; if (modus === 'silv' && da) q.soll = Math.max(q.soll, 0.16); q.p = cl(((q.x - E[0]) * R[0] + (q.z - E[2]) * R[2]) / Math.max(8, e), -1, 1) * 0.75; q.dumpf = q.raum && innen !== q.raum ? 750 : innen && !q.raum ? 900 : cl(16000 - e * 120, 1800, 16000); }
    const laut = quellen.filter((q) => q.soll > 0.012).sort((a, b) => b.soll + (b.src ? 0.02 : 0) - a.soll - (a.src ? 0.02 : 0)).filter((q, i, a) => i === 0 || (modus !== 'silv' && Math.hypot(q.x - a[0].x, q.z - a[0].z) > 34)).slice(0, 2);   // zwei Lieder dicht nebeneinander klingen schief: die zweite Quelle muss weit weg sein; laufende Quellen haben Vorrang, sonst würde an der Grenze ständig gewechselt
    quellen.forEach((q) => { q.will = laut.includes(q); const z = q.will ? q.soll * (laut[0] !== q ? 0.4 : 1) * 0.42 : 0; q.pause = Math.max(0, q.pause - d); if (q.will && !q.src && q.pause <= 0) start(q); if (!q.src) { q.pegel = 0; return; } const n = AC.currentTime; q.g.gain.setTargetAtTime(Math.max(0.0001, z), n, z > q.pegel ? 0.9 : 0.6); q.lp.frequency.setTargetAtTime(q.dumpf, n, 0.4); if (q.pan) q.pan.pan.setTargetAtTime(q.p, n, 0.3); q.pegel = z; q.still = z > 0 ? 0 : (q.still || 0) + d; if (q.still > 3) stop(q); });
  }
  const CITYKEY = () => X.CITY.st && X.CITY.stN;
  return { takt, rechnen, quellen, probe: () => { probe = 180; quellen.forEach((q) => { q.pause = 0; }); }, aus: () => quellen.forEach(stop), get spielt() { return quellen.filter((q) => q.src && q.will).map((q) => ({ ort: q.n, id: q.id, pegel: q.pegel })); } };
}
