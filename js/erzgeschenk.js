// Erzbomber – Geschenkbombe „Santas Rache“: Paket landet, wackelt, der Deckel fliegt weg, Wichtel springen heraus.
// Jeder Wichtel ist eine eigene Figur mit Platz, Tempo, Laune und Zeitzünder. Er läuft wirklich über die Blöcke der Mine.
// Alle Zeiten, Mengen und Reichweiten stehen in GCFG.
import { VOX } from './erzbomben.js';

export const GCFG = {
  zuenden: 2.1,            // Sekunden wackeln bis zum Aufspringen
  raus: 0.16,              // Abstand zwischen zwei Wichteln beim Herausspringen
  lunte: [3.4, 4.6],       // der erste Wichtel knallt nach 3,4 bis 4,6 s ...
  folge: [0.55, 1.15],     // ... danach immer einer nach dieser Pause
  tempo: [2.7, 5.4],       // Lauftempo in Blöcken je Sekunde
  jagd: 11,                // so nah muss dein Ziel (Maus oder letzter Tipp) sein, damit sie ihm nachlaufen
  jagdAnteil: 0.4,         // Chance, dass ein neuer Plan „hinterher!“ heißt
  lauf: 11,                // so weit entfernen sie sich höchstens vom Paket
  panik: 1.1,              // letzte Sekunden: blinken, hüpfen, Arme hoch
  schwerkraft: 24, sprung: 8.4, breite: 0.3, hoehe: 1.35,
  fertig: 0.9,             // Pause vor dem großen Finale
  finaleKraft: 1.5,
  maxPakete: 4, maxWichtel: 40,
  groesse: 0.72,
};

const rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[(Math.random() * l.length) | 0], TAU = Math.PI * 2;
const FARBE = [[0.8, 0.12, 0.15], [0.1, 0.5, 0.24], [0.16, 0.34, 0.76], [0.55, 0.2, 0.62], [0.88, 0.5, 0.1], [0.1, 0.55, 0.58]];
const HAUT = [[0.98, 0.8, 0.66], [0.9, 0.68, 0.52], [0.68, 0.46, 0.33], [0.46, 0.3, 0.22]], HAAR = [[0.95, 0.72, 0.3], [0.45, 0.26, 0.14], [0.8, 0.36, 0.14], [0.16, 0.13, 0.13], [0.94, 0.93, 0.9]];
const RUF = ['Hihihi!', 'Frohes Fest!', 'Fang mich!', 'Juhuu!', 'Hinterher!', 'Überraschung!', 'Wo ist Santa?', 'Plätzchen!'], BUNT = [[1, 0.24, 0.26], [0.24, 0.85, 0.36], [1, 0.82, 0.25], [0.35, 0.7, 1], [1, 0.5, 0.85], [1, 1, 1]];

export function createGeschenk(X) {
  const { R, m4, MOBILE } = X, stat = { pakete: 0, wichtel: 0, knall: 0, finale: 0, hilfe: 0 }; let P = [];
  const fest = (x, y, z) => { const w = X.welt(); return x < 0 || z < 0 || x >= w.W || z >= w.D || y < 0 || X.solid(Math.floor(x), Math.floor(y), Math.floor(z)); };   // der Rand der Mine zählt als Wand

  // ---------- Klang ----------
  // „Ho“ aus Kehlkopfton, Hauchgeräusch und drei Formanten (tiefes, rundes O). Einmal in sechs Varianten berechnet, danach nur noch abgespielt.
  let HO = null, holt = false;
  function stimme() {
    const AC = X.AC(); if (!AC || HO || holt) return; holt = true; const sr = AC.sampleRate, O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const eine = (n, grund, takt) => { const d = n * takt + 0.5, c = new O(1, Math.ceil(sr * d), sr), aus = c.createGain(); aus.gain.value = 0.9; aus.connect(c.destination); const nb = c.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
      for (let i = 0; i < n; i++) { const t = 0.02 + i * takt * (1 + (Math.random() - 0.5) * 0.08), l = i === n - 1, dau = takt * (l ? 1.25 : 0.74), f0 = grund * (i ? 1 - i * 0.035 : 1.1) * rnd(0.97, 1.03);
        const h = c.createBufferSource(); h.buffer = nb; h.loop = true; const hf = c.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 720; hf.Q.value = 0.8; const hg = c.createGain(); hg.gain.setValueAtTime(0.0001, t); hg.gain.linearRampToValueAtTime(0.42, t + 0.03); hg.gain.linearRampToValueAtTime(0.04, t + 0.1); hg.gain.linearRampToValueAtTime(0.0001, t + dau); h.connect(hf); hf.connect(hg); hg.connect(aus); h.start(t); h.stop(t + dau + 0.05);
        const o = c.createOscillator(), o2 = c.createOscillator(), v = c.createGain(); o.type = 'sawtooth'; o2.type = 'sawtooth'; for (const [q, k] of [[o, 1], [o2, 1.007]]) { q.frequency.setValueAtTime(f0 * 1.16 * k, t + 0.04); q.frequency.exponentialRampToValueAtTime(f0 * k, t + 0.13); q.frequency.exponentialRampToValueAtTime(f0 * 0.8 * k, t + 0.05 + dau); q.connect(v); q.start(t + 0.04); q.stop(t + dau + 0.12); }
        v.gain.setValueAtTime(0.0001, t + 0.04); v.gain.linearRampToValueAtTime(1, t + 0.09); v.gain.setValueAtTime(0.9, t + 0.05 + dau * 0.45); v.gain.linearRampToValueAtTime(0.0001, t + 0.09 + dau);
        for (const [f, q, g] of [[440, 5, 2.6], [820, 6, 2.2], [2450, 7, 0.7], [170, 1, 0.12]]) { const b = c.createBiquadFilter(), gg = c.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(f * 1.12, t + 0.04); b.frequency.linearRampToValueAtTime(f, t + 0.14); b.Q.value = q; gg.gain.value = g; v.connect(b); b.connect(gg); gg.connect(aus); } }
      return c.startRendering(); };
    Promise.all([eine(4, 104, 0.27), eine(4, 122, 0.23), eine(3, 96, 0.31), eine(4, 138, 0.21), eine(3, 112, 0.25), eine(5, 88, 0.34)]).then((l) => { for (const b of l) { const d = b.getChannelData(0); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= 0.9 / (m || 1); } HO = l; }).catch(() => { holt = false; });
  }
  let zuletzt = -1;
  function hoho(x, y, z, gross) {
    const AC = X.AC(); stat.ho = (stat.ho || 0) + 1; if (!AC || X.stumm()) return; if (!HO) { stimme(); return; } let i = 5; if (!gross) { do i = (Math.random() * 5) | 0; while (i === zuletzt); zuletzt = i; }
    const s = AC.createBufferSource(), g = AC.createGain(), d = Math.hypot(x - X.cam.tg[0], z - X.cam.tg[2]) + X.cam.dist * 0.25; s.buffer = HO[i]; s.playbackRate.value = gross ? 1 : pick([0.92, 1, 1.12, 1.3, 1.55]) * rnd(0.96, 1.04); g.gain.value = gross ? 0.95 : 0.55 / (1 + d * 0.018); s.connect(g);
    if (AC.createStereoPanner && X.cam.r) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, ((x - X.cam.tg[0]) * X.cam.r[0] + (z - X.cam.tg[2]) * X.cam.r[2]) / 22)); g.connect(p); p.connect(X.aus()); } else g.connect(X.aus()); s.start();
  }
  const glocke = (f, v = 0.07, d = 0) => { X.ton(f, 0.5, 'sine', v, d); X.ton(f * 2.76, 0.28, 'sine', v * 0.4, d); X.ton(f * 5.4, 0.12, 'sine', v * 0.22, d); };
  const MELO = [784, 988, 1175, 988, 1319, 1175, 1568, 1760];   // Countdown: eigene kleine Glockenfigur, wird schneller

  // ---------- Teilchen ----------
  function bunt(x, y, z, r, gold) {
    const q = X.fx(), n = Math.round((gold ? 150 : 42) * q); R.fl.push({ x, y, z, r: r * 4, i: gold ? 1.6 : 0.9 }); if (R.fl.length > 4) R.fl.shift();
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = Math.random(), v = (2.5 + Math.random() * 5) * (0.5 + r * 0.28), g = gold ? i % 3 !== 0 : i % 3 === 0; X.part({ k: 5, x, y: y + 0.4, z, vx: Math.cos(a) * v * (1 - u * 0.5), vy: 2 + u * (gold ? 13 : 7), vz: Math.sin(a) * v * (1 - u * 0.5), s: g ? rnd(0.1, 0.2) : rnd(0.16, 0.3), c: g ? [1, 0.84, 0.36] : pick(BUNT), e: 1, life: rnd(0.8, gold ? 2.6 : 1.5), t: 0, rot: Math.random() * 6, rs: rnd(-6, 6), ph: Math.random() * 6 }); }
    for (let i = 0; i < n * 0.45; i++) { const a = Math.random() * TAU, v = rnd(1, 4) * (0.6 + r * 0.2); X.part({ k: 5, x, y: y + 0.8, z, vx: Math.cos(a) * v, vy: rnd(2, gold ? 9 : 5), vz: Math.sin(a) * v, s: rnd(0.07, 0.14), c: [0.92, 0.97, 1], e: 0.7, life: rnd(1.6, 3.4), t: 0, rot: 0, rs: 3, ph: Math.random() * 6 }); }   // Schneeflocken
  }
  function ring(x, y, z, v, n, c) { for (let i = 0; i < n * X.fx(); i++) { const a = i / n * TAU; X.part({ k: 6, x, y: y + 0.4, z, vx: Math.cos(a) * v, vy: 0.5, vz: Math.sin(a) * v, s: rnd(0.16, 0.3), c: i % 4 ? c : [1, 1, 1], e: 1, life: 0.55, t: 0, rot: a, rs: 6 }); } }   // Lichtring, der über den Boden läuft
  function konfetti(x, y, z, r, n) { for (let i = 0; i < n * X.fx(); i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; X.part({ k: 6, x: x + Math.cos(a) * d, y: y + rnd(5, 13), z: z + Math.sin(a) * d, vx: rnd(-0.6, 0.6), vy: -rnd(1.6, 3), vz: rnd(-0.6, 0.6), s: rnd(0.1, 0.19), c: pick(BUNT), e: 0.35, life: rnd(2.6, 4.6), t: 0, rot: Math.random() * 6, rs: rnd(-9, 9) }); } }
  const papier = (x, y, z, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rnd(2, 5); X.part({ k: 0, x: x + Math.cos(a) * 0.5, y: y + rnd(0, 0.8), z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * v, vy: rnd(3, 7), vz: Math.sin(a) * v, s: rnd(0.12, 0.24), c: pick([[0.84, 0.12, 0.16], [0.1, 0.52, 0.24], [0.96, 0.76, 0.26]]), e: 0, life: rnd(1.2, 2.2), t: 0, rot: 0, rs: rnd(-12, 12) }); } };

  // ---------- Paket ----------
  function start(b, y) {
    stimme(); for (const o of P.filter((q) => q.ph !== 'ende').slice(0, Math.max(0, P.filter((q) => q.ph !== 'ende').length - GCFG.maxPakete + 1))) { for (const e of o.W) puff(e); o.W = []; o.deckel = null; o.ph = 'ende'; o.t = 0; }   // zu viele Pakete: das älteste zieht sein Finale vor
    const frei = GCFG.maxWichtel - P.reduce((a, q) => a + q.soll, 0), soll = Math.max(1, Math.min(frei, Math.round(X.anzahl())));
    P.push({ x: b.x, y, z: b.z, t: 0, ph: 'wackel', soll, W: [], ton: 0, naechst: 0.1, deckel: null, sub: b.sub, kr: X.kraft(), ra: X.radius(), yaw: Math.random() * TAU, vy: 0 }); stat.pakete++; X.ton(180, 0.12, 'triangle', 0.12, 0, 90);
  }
  function wichtel(p) {
    const n = p.W.length, a = (n / p.soll) * TAU + rnd(-0.5, 0.5), v = rnd(2.4, 4.6);
    const e = { x: p.x, y: p.y + 0.9, z: p.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(8, 11), yaw: Math.PI / 2 - a, dreh: rnd(-1, 1), sp: rnd(...GCFG.tempo), plan: 'raus', pt: 0, ph: Math.random() * 6, t: Math.random() * 9, boden: false, ruhe: 0, fest: 0, lx: p.x, lz: p.z, lt: 0, g: GCFG.groesse * rnd(0.88, 1.14), lunte: 99, pak: p, lat: Math.random(), hz: 0,
      T: new Float32Array([FARBE[(n + p.soll) % 6], FARBE[(n * 5 + 1 + p.soll) % 6], pick(HAUT), pick(HAAR)].flat()) };
    p.W.push(e); stat.wichtel++; X.ton(rnd(500, 900), 0.14, 'square', 0.03, 0, rnd(1100, 1700)); return e;
  }
  const puff = (e) => { for (let i = 0; i < 6; i++) X.part({ k: 2, x: e.x, y: e.y + 0.5, z: e.z, vx: rnd(-1, 1), vy: rnd(0.4, 1.4), vz: rnd(-1, 1), s: 0.3, c: [0.9, 0.93, 1], hell: true, e: 0, life: 0.6, t: 0, rot: 0, rs: 1 }); };

  // ---------- Köpfchen: ein Wichtel schaut voraus, plant und weicht aus ----------
  const boden = (x, y, z) => { let q = Math.floor(y + 0.05); while (q > 0 && !fest(x, q - 0.5, z)) q--; return q; };   // Oberkante unter diesem Punkt
  function weit(e, a) {   // wie viele Blöcke geht es in Richtung a frei weiter? Stufen von einem Block zählen als begehbar, tiefe Löcher und Wände nicht
    let y = Math.floor(e.y + 0.05); const dx = Math.sin(a), dz = Math.cos(a);
    for (let d = 0.7; d < 4.4; d += 0.6) { const x = e.x + dx * d, z = e.z + dz * d; if (fest(x, y + 0.5, z)) { if (fest(x, y + 1.5, z) || fest(x, y + 2.4, z) || fest(e.x, e.y + 2, e.z)) return d; y++; } else if (fest(x, y + 1.4, z)) return d; const b = boden(x, y + 0.2, z); if (y - b > 4) return d; y = Math.min(y, b); }
    return 4.6;
  }
  function richtung(e, wunsch, streng) {   // beste von zehn Richtungen: freie Bahn, nah am Wunsch, weg von den anderen
    const p = e.pak; let best = wunsch, bw = -1e9; for (let i = 0; i < 10; i++) { const a = wunsch + (i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.62 : 0), f = weit(e, a), x = e.x + Math.sin(a) * 2, z = e.z + Math.cos(a) * 2; let w = f * (streng ? 2.2 : 1.5) + Math.cos(a - wunsch) * 2.4 + Math.random() * 0.8; for (const o of p.W) if (o !== e) { const d = Math.hypot(o.x - x, o.z - z); if (d < 1.6) w -= (1.6 - d) * 1.6; } const r = Math.hypot(x - p.x, z - p.z); if (r > GCFG.lauf) w -= (r - GCFG.lauf) * 1.4; if (w > bw) { bw = w; best = a; } } return best;
  }
  function planen(e) {
    const p = e.pak, z = X.ziel(), dz = z ? Math.hypot(z.x - e.x, z.z - e.z) : 99, w = Math.random(); e.sp = rnd(...GCFG.tempo); e.zick = 0;
    if (z && dz < GCFG.jagd && dz > 0.8 && w < GCFG.jagdAnteil) { e.plan = 'jagd'; e.pt = rnd(1.2, 2.6); e.sp = Math.max(e.sp, 4.2); if (Math.random() < 0.3) ruf(e, 'Hinterher!'); }
    else if (w < 0.62) { e.plan = 'renn'; e.pt = rnd(0.7, 2); e.wunsch = richtung(e, e.yaw + rnd(-2, 2)); }
    else if (w < 0.76) { e.plan = 'zick'; e.pt = rnd(1.2, 2.4); e.wunsch = richtung(e, Math.random() * TAU); }
    else if (w < 0.86 && p.W.length > 1) { e.plan = 'fang'; e.opfer = pick(p.W.filter((o) => o !== e)); e.pt = rnd(1.2, 2.2); e.sp += 0.5; }   // Wichtel jagen sich auch gegenseitig
    else { e.plan = pick(['tanz', 'guck']); e.pt = rnd(0.6, 1.2); if (Math.random() < 0.6) ruf(e); }
  }
  let rufT = 0; const ruf = (e, t) => { if (R.time - rufT < 0.9) return; rufT = R.time; X.text(e.x, e.y + 2.3, e.z, t || pick(RUF), '#fff3c4'); X.ton(rnd(900, 1300), 0.07, 'triangle', 0.035); X.ton(rnd(1200, 1700), 0.08, 'triangle', 0.035, 0.09); };
  const dreh = (a, b, m) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + Math.max(-m, Math.min(m, d)); };
  function schritt(e, dt) {
    e.t += dt; e.lunte -= dt; e.pt -= dt; const C = GCFG, panik = e.lunte < C.panik; let v = 0, hoch = 0;
    if (e.plan === 'raus') { e.yaw += e.dreh * 9 * dt; if (e.boden) { e.plan = 'land'; e.pt = rnd(0.15, 0.4); } }
    else if (e.plan === 'land') { if (e.pt <= 0) planen(e); }
    else {
      if (e.pt <= 0 && !panik) planen(e); if (panik && e.plan !== 'panik') { e.plan = 'panik'; e.pt = 9; e.sp = C.tempo[1]; e.wunsch = e.yaw; }
      if (e.plan === 'jagd') { const z = X.ziel(); if (!z || Math.hypot(z.x - e.x, z.z - e.z) < 0.9) { e.plan = 'tanz'; e.pt = 0.8; } else e.wunsch = Math.atan2(z.x - e.x, z.z - e.z); }
      if (e.plan === 'fang') { if (!e.opfer || e.opfer.weg) e.pt = 0; else e.wunsch = Math.atan2(e.opfer.x - e.x, e.opfer.z - e.z); }
      if (e.plan === 'panik') e.wunsch += Math.sin(e.t * 7) * 5 * dt;
      if (e.plan === 'tanz') { e.yaw += dt * 9; if (e.boden && Math.random() < dt * 5) hoch = 5; } else if (e.plan !== 'guck') {
        e.ck = (e.ck || 0) - dt; if (e.boden && (e.ck <= 0 || e.ziel === undefined)) { e.ck = 0.14; const w = e.wunsch + (e.plan === 'zick' ? Math.sign(Math.sin(e.t * 6)) * 0.8 : 0); e.ziel = weit(e, w) > 1.5 ? w : richtung(e, w, true); if (e.plan === 'renn' && e.ziel !== w) e.wunsch = e.ziel; }
        e.yaw = dreh(e.yaw, e.ziel === undefined ? e.yaw : e.ziel, dt * 8); v = e.sp; if (e.boden && Math.random() < dt * (panik ? 3.5 : 0.7)) hoch = 6; }
    }
    if (e.boden) { const s = Math.sin(e.yaw), c = Math.cos(e.yaw), schief = e.ziel === undefined ? 0 : Math.abs(Math.atan2(Math.sin(e.ziel - e.yaw), Math.cos(e.ziel - e.yaw))); e.tv = (e.tv || 0) + (v * Math.max(0.3, 1 - schief * 0.45) - (e.tv || 0)) * Math.min(1, dt * (v ? 7 : 12)); e.vx = s * e.tv; e.vz = c * e.tv;   // läuft immer dahin, wohin er schaut, und bremst in engen Kurven
      if (v) { const x = e.x + s * 0.62, z = e.z + c * 0.62, y = e.y + 0.5; if (fest(x, y, z) && !fest(x, y + 1, z) && !fest(x, y + 1.9, z) && !fest(e.x, e.y + 2, e.z)) hoch = C.sprung; } if (hoch) { e.vy = hoch; e.boden = false; } }
    const x0 = e.x, z0 = e.z; bewege(e, dt); const weg = Math.hypot(e.x - x0, e.z - z0), tat = weg / Math.max(dt, 1e-4); e.v = (e.v || 0) + (tat - (e.v || 0)) * Math.min(1, dt * 14); if (e.boden) { const h = Math.floor(e.ph * 2); if (h !== e.tr && weg > 0) { e.tr = h; const s = h ? 0.1 : -0.1; X.spur && X.spur(e.x + Math.cos(e.yaw) * s, e.z - Math.sin(e.yaw) * s); } e.ph = (e.ph + weg / schrittL(e)) % 1; if (tat < 0.3 && e.tv > 1) e.tv *= 0.5; }   // der Schrittzähler folgt dem wirklich gelaufenen Weg
    e.lt += dt;
    if (e.lt > 0.7) {   // kommt er nicht voran, dreht er um, beim dritten Mal springt er mit einem Riesensatz aus der Enge
      const w = Math.hypot(e.x - e.lx, e.z - e.lz); if (v > 0 && w < 0.35) { e.hz++; stat.hilfe++; e.wunsch = e.ziel = richtung(e, e.yaw + Math.PI + rnd(-0.8, 0.8), true); if (e.plan !== 'panik') { e.plan = 'renn'; e.pt = 1; } if (e.hz > 1) { e.hz = 0; satz(e); } } else e.hz = 0; e.lx = e.x; e.lz = e.z; e.lt = 0; }
  }
  function satz(e) { let h = 1; while (h < 9 && fest(e.x + Math.sin(e.yaw), e.y + h, e.z + Math.cos(e.yaw))) h++; for (let q = 1; q < h + 2; q++) if (fest(e.x, e.y + q + 0.4, e.z)) { frei(e); return; } e.vy = Math.sqrt(2 * GCFG.schwerkraft * (h + 0.9)); e.boden = false; e.schub = 1.2; X.ton(300, 0.3, 'triangle', 0.06, 0, 1100); }
  function frei(e) {   // Decke über dem Kopf: Er taucht mit einer Schneewolke auf der nächsten freien Fläche wieder auf
    puff(e); for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, d = 1.5 + i * 0.25, x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d, w = X.welt(); if (x < 1 || z < 1 || x > w.W - 1 || z > w.D - 1) continue; e.x = x; e.z = z; e.y = X.oben(x, z) + 1.02; e.vy = 7; e.boden = false; e.ziel = undefined; puff(e); return; } }
  function bewege(e, dt) {   // Stoß-Abfrage gegen die echten Blöcke, jede Achse einzeln
    const C = GCFG, B = C.breite, frei = (x, y, z) => { for (const a of [-B, B]) for (const b of [-B, B]) for (const c of [0.002, 0.7, C.hoehe]) if (fest(x + a, y + c, z + b)) return false; return true; };
    if (!frei(e.x, e.y, e.z)) { for (let q = 0.25; q < 24; q += 0.25) if (frei(e.x, e.y + q, e.z)) { e.y += q; e.vy = 0; break; } }   // steckt er in einem Block (Gelände hat sich geändert), kommt er oben wieder heraus
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy), Math.abs(e.vz)) * dt / 0.3)), d = dt / n;
    for (let i = 0; i < n; i++) {
      if (e.schub > 0) { e.schub -= d; const s = Math.sin(e.yaw) * 3, c = Math.cos(e.yaw) * 3; e.vx += (s - e.vx) * 0.2; e.vz += (c - e.vz) * 0.2; }
      const x = e.x + e.vx * d, z = e.z + e.vz * d; if (frei(x, e.y, e.z)) e.x = x; else { e.vx *= e.boden ? 0 : -0.2; e.an = true; } if (frei(e.x, e.y, z)) e.z = z; else { e.vz *= e.boden ? 0 : -0.2; e.an = true; }
      e.vy -= C.schwerkraft * d; const y = e.y + e.vy * d; if (frei(e.x, y, e.z)) { e.y = y; e.boden = false; } else { if (e.vy < 0) { if (e.vy < -7) { e.stauch = 1; X.ton(rnd(140, 190), 0.06, 'triangle', 0.05); } const g = Math.ceil(y - 1e-4); if (g >= y && frei(e.x, g, e.z)) e.y = g; e.boden = true; } e.vy = 0; }
    }
    e.stauch = Math.max(0, (e.stauch || 0) - dt * 5);
  }

  // ---------- Gang: ein Zyklus = zwei Schritte. In der Standphase bleibt der Fuß genau dort, wo er aufsetzt ----------
  const BL = 2.8 * VOX, HUEFT = 6 * VOX, stand = (e) => 0.6 - 0.24 * Math.min(1, (e.v || 0) / 4.5), reich = (e) => (0.3 + 0.16 * Math.min(1, (e.v || 0) / 4)) * HUEFT * 2 * e.g, schrittL = (e) => reich(e) / stand(e);
  function fuss(e, u) {   // u = 0…1: Fußpunkt vor/hinter der Hüfte und Höhe (in Körpergröße 1)
    const d = stand(e), r = reich(e) / e.g / 2; u = ((u % 1) + 1) % 1; if (u < d) return [r - 2 * r * (u / d), 0]; const q = (u - d) / (1 - d), s = q * q * (3 - 2 * q); return [-r + 2 * r * s, Math.sin(q * Math.PI) * (0.13 + 0.12 * Math.min(1, (e.v || 0) / 4.5))]; }
  function knie(z, y) {   // zwei gleich lange Beinteile bis zum Fußpunkt (z nach vorn, y nach oben von der Hüfte): Winkel für Hüfte und Knie, Knie zeigt nach vorn
    const l = Math.min(Math.hypot(z, y), BL * 1.999), a = Math.acos(Math.min(1, l / (2 * BL))), w = Math.atan2(z, -y); return [-(w + a), 2 * a]; }

  // ---------- Ablauf ----------
  function sim(dt) {
    for (const p of [...P]) {
      p.t += dt; const C = GCFG;
      if (p.ph !== 'ende' && !fest(p.x, p.y - 0.05, p.z)) { p.vy -= 24 * dt; p.y = Math.max(p.y + p.vy * dt, boden(p.x, p.y, p.z)); } else p.vy = 0;   // wird der Boden weggesprengt, fällt das Paket nach
      if (p.ph === 'wackel') { if (p.t >= p.naechst) { glocke(MELO[p.ton % 8], 0.06); if (p.ton % 2) X.ton(4200, 0.05, 'square', 0.012); p.ton++; p.naechst += Math.max(0.11, 0.4 - p.ton * 0.04); } if (Math.random() < dt * 14) X.part({ k: 5, x: p.x + rnd(-0.8, 0.8), y: p.y + rnd(0.3, 1.6), z: p.z + rnd(-0.8, 0.8), vx: 0, vy: 1, vz: 0, s: 0.1, c: [1, 0.86, 0.4], e: 1, life: 0.8, t: 0, rot: 0, rs: 4, ph: 0 });
        if (p.t >= C.zuenden) { p.ph = 'auf'; p.t = 0; const a = Math.random() * TAU; p.deckel = { x: p.x, y: p.y + 1.3, z: p.z, vx: Math.cos(a) * 3.4, vy: 12, vz: Math.sin(a) * 3.4, rx: 0, rz: 0, wx: rnd(4, 8) * pick([1, -1]), wz: rnd(3, 6), t: 0 }; X.ton(420, 0.35, 'sine', 0.16, 0, 1300); X.ton(90, 0.25, 'triangle', 0.2, 0, 50); for (let i = 0; i < 5; i++) glocke(1175 * Math.pow(1.122, i * 2), 0.05, i * 0.05); bunt(p.x, p.y + 1, p.z, 1.6, false); } }
      if (p.ph === 'auf') { while (p.W.length + (p.tot || 0) < p.soll && p.t > (p.W.length + (p.tot || 0)) * C.raus) wichtel(p);
        if (p.W.length + (p.tot || 0) >= p.soll && !p.luntig) { p.luntig = true; const L = [...p.W].sort(() => Math.random() - 0.5); let t = rnd(...C.lunte); for (const e of L) { e.lunte = t; t += rnd(...C.folge); } }
        if (p.luntig && p.t > p.soll * C.raus + 0.7) { p.ph = 'lauf'; papier(p.x, p.y, p.z, MOBILE ? 10 : 22); X.ton(260, 0.12, 'square', 0.05, 0, 120); } }
      const d = p.deckel; if (d) { d.t += dt; d.vy -= 22 * dt; const x = d.x + d.vx * dt, z = d.z + d.vz * dt, y = d.y + d.vy * dt; if (fest(x, d.y + 0.1, d.z)) d.vx *= -0.4; else d.x = x; if (fest(d.x, d.y + 0.1, z)) d.vz *= -0.4; else d.z = z; if (fest(d.x, y, d.z)) { if (d.vy < -3) { X.ton(200, 0.06, 'triangle', 0.08); d.vy *= -0.38; d.wx *= 0.5; d.wz *= 0.5; } else { d.vy = 0; d.wx = d.wz = 0; const g = (a) => a + (Math.round(a / TAU) * TAU - a) * Math.min(1, dt * 10); d.rx = g(d.rx); d.rz = g(d.rz); } d.vx *= 0.7; d.vz *= 0.7; } else d.y = y; d.rx += d.wx * dt; d.rz += d.wz * dt; if (d.t > 5) { papier(d.x, d.y, d.z, 6); p.deckel = null; } }
      for (let i = p.W.length - 1; i >= 0; i--) { const e = p.W[i]; schritt(e, dt); if (e.lunte <= 0) { e.weg = true; p.W.splice(i, 1); p.tot = (p.tot || 0) + 1; stat.knall++; p.lx = e.x; p.ly = e.y; p.lz = e.z; X.knall(e.x, e.y + 0.2, e.z, p.ra, p.kr, false); } }
      if (p.ph === 'lauf' && !p.W.length) { p.ph = 'ende'; p.t = 0; for (let i = 0; i < 6; i++) glocke(880 * Math.pow(1.0595, i * 2), 0.05, i * 0.12); }
      if (p.ph === 'ende') { if (Math.random() < dt * 60) { const a = Math.random() * TAU, r = 3 * (1 - p.t / C.fertig) + 0.4; X.part({ k: 6, x: p.x + Math.cos(a) * r, y: p.y + rnd(0.2, 2), z: p.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 2.4, vy: 0.6, vz: -Math.sin(a) * r * 2.4, s: 0.16, c: [1, 0.86, 0.4], e: 1, life: 0.4, t: 0, rot: 0, rs: 6 }); }
        if (p.t >= C.fertig) { P.splice(P.indexOf(p), 1); stat.finale++; X.knall(p.x, boden(p.x, p.y + 0.4, p.z) + 0.2, p.z, p.ra * X.finale(), p.kr * C.finaleKraft, true, p.sub); } }
    }
  }
  // Wird genau in dem Bild aufgerufen, in dem die Explosion wirklich passiert: Bild und „Ho ho ho“ sind dadurch gleichzeitig.
  function effekt(x, y, z, r, gross) { bunt(x, y, z, r, gross); ring(x, y, z, gross ? 15 : 7, gross ? 70 : 20, gross ? [1, 0.82, 0.3] : pick(BUNT)); hoho(x, y, z, gross); if (gross) { konfetti(x, y, z, r * 2.6, MOBILE ? 90 : 220); X.text(x, y + 5, z, 'HO HO HO HO HO!', '#ffd84a', true); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => glocke(f, 0.07, 0.15 + i * 0.09)); [523, 659, 784].forEach((f) => X.ton(f, 1.1, 'triangle', 0.05, 0.75)); } else X.text(x, y + 2.2, z, 'HO HO HO!', '#ffffff'); }

  // ---------- Zeichnen ----------
  function kiste(M, T, o) { X.teil('gift', M, T, o); }
  function bombe(M, T, o) { kiste(M, T, o); X.teil('gift_d', m4.mul(M, m4.tr(0, 4 * VOX, 0)), T, o); }   // im Fall und in der Hand: geschlossenes Paket
  function draw() {
    for (const p of P) {
      const T = X.farbe(), S = 1.25, o = X.glanz();
      if (p.ph === 'wackel' || p.ph === 'auf') { const u = p.ph === 'wackel' ? Math.min(1, p.t / GCFG.zuenden) : 0, w = Math.sin(p.t * (18 + u * 26)) * (0.02 + u * u * 0.13), hop = p.ph === 'wackel' ? Math.abs(Math.sin(p.t * (5 + u * 6))) * u * 0.22 : 0, sq = 1 + (p.ph === 'auf' ? Math.max(0, 0.25 - p.t) * 0.9 : -hop * 0.3), M = m4.mul(m4.mul(m4.tr(p.x, p.y + hop, p.z), m4.mul(m4.ry(p.yaw + w * 0.6), m4.rz(w))), m4.mul(m4.sc(S * (2 - sq), S * sq, S * (2 - sq)), m4.tr(0, 5.5 * VOX, 0)));
        o.gl = 0.3 + u * 0.7 * (0.5 + 0.5 * Math.sin(p.t * 20)); if (p.ph === 'wackel') { X.teil('gift', M, T, o); X.teil('gift_d', m4.mul(M, m4.mul(m4.tr(0, (4 + u * Math.abs(w) * 9) * VOX, 0), m4.rx(w * 0.8))), T, o); } else kiste(M, T, o); }
      const d = p.deckel; if (d) X.teil('gift_d', m4.mul(m4.mul(m4.tr(d.x, d.y + 0.2, d.z), m4.ry(p.yaw)), m4.mul(m4.mul(m4.rx(d.rx), m4.rz(d.rz)), m4.sc(S, S, S))), T, o);
      for (const e of p.W) figur(e);
    }
  }
  function figur(e) {
    if (X.sieht && !X.sieht(e.x, e.y + 0.8, e.z)) return; const S1 = Math.sin, v = Math.min(1, (e.v || 0) / 4.5), geht = Math.min(1, (e.v || 0) / 0.8), luft = !e.boden, panik = e.lunte < GCFG.panik, g = e.g; e.lu = (e.lu || 0) + ((luft ? 1 : 0) - (e.lu || 0)) * Math.min(1, (R.dt || 0.016) * 14);
    const zw = e.ph * Math.PI * 2, hebe = Math.abs(S1(zw * 1 + 0.6)) * 0.055 * v * geht, tief = 0.05 + 0.05 * v * geht, H = HUEFT * (1 - tief) + hebe;   // Hüfte senkt sich beim Laufen etwas und federt zweimal je Zyklus
    let f1 = fuss(e, e.ph), f2 = fuss(e, e.ph + 0.5); f1 = [f1[0] * geht, f1[1] * geht]; f2 = [f2[0] * geht, f2[1] * geht];
    let arm = S1(zw + 0.9) * (0.35 + 0.75 * v) * geht, a1 = arm, a2 = -arm, lean = 0.05 + v * geht * 0.24, ny = 0, roll = S1(zw + 0.4) * 0.05 * geht, wind = S1(zw + 0.9) * 0.16 * geht, el = 0;
    if (e.plan === 'tanz' && !luft) { a1 = -2.6 + S1(e.t * 14) * 0.5; a2 = -2.6 - S1(e.t * 14) * 0.5; f1 = [0.05, Math.max(0, S1(e.t * 14)) * 0.2]; f2 = [0.05, Math.max(0, -S1(e.t * 14)) * 0.2]; roll = S1(e.t * 14) * 0.1; }
    else if ((e.plan === 'guck' || e.plan === 'land') && !luft) { ny = S1(e.t * 5) * 0.8; a1 = -0.15; a2 = e.plan === 'guck' ? -2.3 + S1(e.t * 11) * 0.3 : -0.15; roll = S1(e.t * 3) * 0.04; }
    else if (e.plan === 'jagd' || e.plan === 'fang') { a1 = -1.45 + arm * 0.3; a2 = -1.45 - arm * 0.3; lean += 0.08; }
    if (panik && !luft) { a1 = -2.8 + S1(e.t * 27) * 0.3; a2 = -2.8 - S1(e.t * 27) * 0.3; }
    if (e.lu > 0.01) { const q = e.lu, h = e.vy > 0 ? 1 : 0.4, m = (a, b) => a + (b - a) * q; f1 = [m(f1[0], 0.12), m(f1[1], 0.2 * h + 0.05)]; f2 = [m(f2[0], -0.14), m(f2[1], 0.12 * h)]; a1 = m(a1, -2.3 + S1(e.t * 20) * 0.2); a2 = m(a2, -2.3 - S1(e.t * 20) * 0.2); lean = m(lean, e.plan === 'raus' ? S1(e.t * 8) * 0.35 : e.vy > 0 ? -0.05 : 0.14); }
    const blink = panik ? 0.5 + 0.5 * S1(e.lunte * e.lunte * 26) : 0, st = (e.stauch || 0) * 0.22 - (panik ? (1 - e.lunte / GCFG.panik) * 0.2 : 0), o = { spec: 0, rim: [blink, blink * 0.8, blink * 0.35], gl: 0.5 + blink * 0.5 }, T = e.T;
    const wurzel = m4.mul(m4.mul(m4.tr(e.x, e.y, e.z), m4.ry(e.yaw)), m4.sc(g * (1 + st * 0.7), g * (1 - st), g * (1 + st * 0.7))), huefte = m4.mul(wurzel, m4.tr(0, H, 0));
    for (const [x, f] of [[-0.5, f1], [2.5, f2]]) {   // Knöchel liegt eine Sohlendicke über dem Fußpunkt; der Schuh bleibt am Boden flach und kippt nur in der Luft
      const [w, k] = knie(f[0], f[1] - H + 1.5 * VOX), B = m4.mul(huefte, m4.mul(m4.tr(x * VOX, 0, 0.3 * VOX), m4.rx(w))), U = m4.mul(B, m4.mul(m4.tr(0, -BL, 0), m4.rx(k))), kipp = Math.min(0.7, f[1] * 3.4) * (f[0] < 0.05 ? 1 : -0.4);
      X.teil('el_ober', m4.mul(B, m4.sc(1.06, 1, 1.06)), T, o); X.teil('el_unter', U, T, o); X.teil('el_schuh', m4.mul(U, m4.mul(m4.tr(0, -BL + 0.5 * VOX, 0), m4.rx(-w - k + kipp))), T, o); }
    const rumpf = m4.mul(huefte, m4.mul(m4.rx(lean), m4.mul(m4.rz(roll), m4.ry(wind)))); X.teil('el_rumpf', m4.mul(rumpf, m4.tr(0, -0.2 * VOX, 0)), T, o);
    for (const [x, a, s] of [[-3, a1, 1], [4, a2, -1]]) X.teil('el_arm', m4.mul(rumpf, m4.mul(m4.tr(x * VOX, 4.7 * VOX, 0.5 * VOX), m4.mul(m4.rx(a), m4.rz(s * -0.12)))), T, o);
    X.teil('el_kopf', m4.mul(rumpf, m4.mul(m4.tr(0, 6 * VOX, 0), m4.mul(m4.ry(ny - wind + (panik ? S1(e.t * 24) * 0.25 : 0)), m4.rx(-lean * 0.85 + S1(zw * 2) * 0.03 * geht)))), T, o);
  }
  return { fuss, knie, schrittL, stand, HUEFT, fest, start, sim, draw, bombe, effekt, stat, clear: () => { P = []; }, get P() { return P; }, get HO() { return HO; }, stimme, CFG: GCFG };
}
