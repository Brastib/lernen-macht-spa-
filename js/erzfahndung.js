// Erzbomber – Fahndung (ab 7.1): Rohbomben, begrenzte Schäden, Briefkästen, Militär-Fahndungsamt, Flucht, U-Bahn und Reparatur.
// Läuft nur, solange man selbst durch die Stadt läuft (js/erzspieler.js). Beim Verlassen wird alles zurückgesetzt, der Bomben-Modus bleibt unberührt.
// Alle Einheiten teilen sich EINEN Funk (F.funk): Wer den Spieler sieht, meldet es dorthin, alle anderen fahren und laufen nach diesem Stand.
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const HAUS = /^(f_h|b_|shop)/, KIPPT = /^(bin|bench|planter|sign|schild|halt_schild|briefkasten|hydrant|bake|kegel|table|tisch|chair|stuhl|parasol|schirm|auslage|stand)/;
const WEISS = new Float32Array(12).fill(1);
const STUFE_AB = [0, 2, 4, 6];   // so viele Explosionen braucht Stufe 1 (Polizei), 2 (Militär, Hubschrauber), 3 (Panzer)
const KOMMENTAR = ['Hier sieht es ja schlimm aus.', 'Die müssen das wohl wieder reparieren.', 'Schon wieder eine Baustelle!', 'Hast du die ganzen Panzer gesehen?', 'Ich bleibe heute lieber zu Hause.'];
const KASTEN = {   // jedes Amt hat seinen eigenen Kasten: Farbe, Deckel, Schild, Pfosten
  b_fin: { n: 'Finanzamt', c: [0.12, 0.33, 0.24], d: [0.83, 0.68, 0.22], s: [0.92, 0.9, 0.82], p: [0.55, 0.53, 0.5] },
  b_bau: { n: 'Bauamt', c: [0.93, 0.5, 0.1], d: [0.2, 0.2, 0.22], s: [0.98, 0.95, 0.9], p: [0.2, 0.2, 0.22] },
  b_post: { n: 'Post', c: [0.96, 0.76, 0.1], d: [0.82, 0.62, 0.06], s: [0.1, 0.1, 0.12], p: [0.42, 0.45, 0.5] },
  b_hosp: { n: 'Klinik', c: [0.95, 0.96, 0.97], d: [0.75, 0.8, 0.84], s: [0.86, 0.1, 0.1], p: [0.7, 0.72, 0.75] },
};

export function createFahndung(X) {
  const { CITY, R, gl, m4 } = X;
  const F = { heat: 0, stufe: 0, funk: { x: 0, z: 0, t: -99, wer: '' }, ungesehen: 0, ruhe: 0 };
  let bomben = [], autos = [], soldaten = [], sperren = [], heli = null, schuesse = [], fluecht = [], orte = new Map(), teileMarke = null, arbeiter = [];
  let kasten = [], kastenMarke = null, el = null, tBombe = 0, tFunk = 0, tFlucht = 0, tSperre = 0, tSirene = 0, tKomm = 0, tHeli = 0, tAbbau = 0, tFest = 0, abzug = false;
  const P = () => R.ich, G = () => CITY.G;
  const say = (p, t, prio = 1) => X.say(p, t, prio, 2.6);

  // ---------- Schäden: die echten Ecken im Stadt-Puffer werden umgefärbt und später genau so wiederhergestellt ----------
  const teilDa = new Map();   // Teil → { orig, ort, kipp }
  function lies(t) { const b = new Uint8Array(t.n * 16); gl.bindBuffer(gl.ARRAY_BUFFER, CITY.st.vbo); gl.getBufferSubData(gl.ARRAY_BUFFER, t.o * 16, b); return b; }
  function schreib(t, b) { gl.bindBuffer(gl.ARRAY_BUFFER, CITY.st.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, t.o * 16, b); X.schatten(); }
  function kaputt(x, y, z) {
    const R_ = 4.2; let ort = null; for (const o of orte.values()) if (Math.hypot(o.x - x, o.z - z) < 4) ort = o;
    if (!ort) { if (orte.size >= 10) return null; ort = { x, z, y: Math.max(G() + 0.1, X.boden(x, z, y + 0.3)), teile: [], truemmer: [], scherben: 0, crew: null, id: R.time + Math.random() }; orte.set(ort.id, ort); }
    let treffer = 0;
    for (const t of CITY.teile || []) {
      if (!t.k || !t.n) continue; const f = t.f; const dx = Math.max(f.x0 - x, 0, x - f.x1), dz = Math.max(f.z0 - z, 0, z - f.z1); if (Math.hypot(dx, dz) > R_) continue;
      const alt = teilDa.get(t);
      if (KIPPT.test(t.k)) { if (alt || Math.hypot(t.x - x, t.z - z) > 3.6) continue; const orig = lies(t), weg = orig.slice(); for (let v = 1; v < t.n; v++) weg.copyWithin(v * 16, 0, 6); schreib(t, weg); const q = { orig, ort, kipp: { ri: Math.atan2(t.x - x, t.z - z), w: 0, ziel: 1.45 } }; teilDa.set(t, q); ort.teile.push(t); treffer++; continue; }
      if (!HAUS.test(t.k)) continue;
      const b = alt ? lies(t) : lies(t), orig = alt ? alt.orig : b.slice(), D = new DataView(b.buffer); let geaendert = 0;
      for (let i = 0; i + 5 < t.n; i += 6) {
        let cx = 0, cy = 0, cz = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = 0; j < 6; j++) { const o = (i + j) * 16, a = D.getInt16(o, true) / 64, h = D.getInt16(o + 2, true) / 64, c = D.getInt16(o + 4, true) / 64; cx += a / 6; cy += h / 6; cz += c / 6; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, h); y1 = Math.max(y1, h); z0 = Math.min(z0, c); z1 = Math.max(z1, c); }
        const d = Math.hypot(cx - x, cy - y, cz - z); if (d > R_ || Math.max(x1 - x0, y1 - y0, z1 - z0) > 2.6) continue;   // große Flächen bleiben heil
        const al = b[i * 16 + 15], fenster = al >= 10 && al < 250;
        if (fenster) { for (let j = 0; j < 6; j++) { const o = (i + j) * 16; b[o + 12] = 24; b[o + 13] = 28; b[o + 14] = 36; b[o + 15] = 255; } geaendert++; ort.scherben = Math.min(14, ort.scherben + 1); if (Math.random() < 0.5) splitter(cx, cy, cz, [0.75, 0.88, 0.96]); }
        else if (d < R_ * 0.65 && Math.random() < 0.55) { const q = 0.5 + 0.35 * (d / R_); for (let j = 0; j < 6; j++) { const o = (i + j) * 16; b[o + 12] *= q; b[o + 13] *= q; b[o + 14] *= q; } geaendert++; if (Math.random() < 0.04) splitter(cx, cy, cz, [b[i * 16 + 12] / 180, b[i * 16 + 13] / 180, b[i * 16 + 14] / 180]); }
      }
      if (geaendert) { schreib(t, b); if (!alt) { teilDa.set(t, { orig, ort }); ort.teile.push(t); } treffer++; }
    }
    for (let i = 0; i < 5 && ort.truemmer.length < 14; i++) { const a = rnd(0, 6.28), r = rnd(0.2, 1.8), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = X.boden(px, pz, ort.y + 0.4); ort.truemmer.push([px, h + 0.05, pz, rnd(0.1, 0.34), rnd(0.3, 0.6), rnd(0, 6)]); }
    if (ort.crew === 'fertig') ort.crew = null; return treffer;
  }
  function heile(t) { const q = teilDa.get(t); if (!q) return; schreib(t, q.orig); teilDa.delete(t); const i = q.ort.teile.indexOf(t); if (i >= 0) q.ort.teile.splice(i, 1); }
  function splitter(x, y, z, c) { X.part({ k: 0, x, y, z, vx: rnd(-2.5, 2.5), vy: rnd(1, 4), vz: rnd(-2.5, 2.5), s: rnd(0.07, 0.16), c, e: 0.1, life: rnd(1, 1.8), t: 0, rot: rnd(0, 6), rs: rnd(-8, 8) }); }
  function rauch(x, y, z, n, s = 0.3) { for (let i = 0; i < n; i++) X.part({ k: 2, x: x + rnd(-0.6, 0.6), y: y + rnd(0, 0.6), z: z + rnd(-0.6, 0.6), vx: rnd(-1.4, 1.4), vy: rnd(0.4, 2.2), vz: rnd(-1.4, 1.4), s: s * rnd(0.7, 1.4), c: [0.6, 0.58, 0.55], e: 0, life: rnd(1.2, 2.6), t: 0, rot: rnd(0, 6), rs: rnd(-1, 1) }); }

  // ---------- Rohbombe ----------
  function werfen() {
    const p = P(); if (!p || p.zug || p.auto || p.bus || tBombe > 0 || bomben.length >= 3 || p.raumK) return;
    tBombe = 1.4; const s = Math.sin(p.gier), k = Math.cos(p.gier), up = cl(-p.nick, -0.3, 0.8);
    bomben.push({ x: p.x + s * 0.5, y: p.y + 1.4, z: p.z + k * 0.5, vx: s * 9 + p.vx, vy: 4.5 + up * 7, vz: k * 9 + p.vz, t: 0 }); p.yaw = p.gier; X.ton(420, 0.12, 'triangle', 0.08, 0, 180);
  }
  function knall(b) {
    const { x, y, z } = b; kaputt(x, y, z);
    X.part({ k: 1, x, y: y + 0.4, z, vx: 0, vy: 1, vz: 0, s: 1, c: [1, 0.7, 0.2], e: 1, life: 0.45, t: 0, rot: 0, rs: 2 });
    for (let i = 0; i < 9; i++) X.part({ k: 1, x, y: y + 0.3, z, vx: rnd(-6, 6), vy: rnd(0, 6), vz: rnd(-6, 6), s: rnd(0.3, 0.7), c: [1, 0.6, 0.15], e: 1, life: rnd(0.25, 0.55), t: 0, rot: rnd(0, 6), rs: 3 });
    rauch(x, y, z, 12, 0.36); X.ton(78, 0.55, 'sawtooth', 0.26, 0, 28); X.ton(210, 0.22, 'square', 0.1, 0, 40);
    const p = P(), d = Math.hypot(p.x - x, p.z - z); R.shake = Math.max(R.shake, cl(0.55 - d / 30));
    X.alarm(x, z, 3, 'roh');
    for (const q of CITY.peds) if (!q.hid && !q.fest && !q.flieht && Math.hypot(q.x - x, q.z - z) < 15) X.schreck(q, { x, z });
    F.heat = Math.min(9, F.heat + 1); F.ruhe = 0; abzug = false;
    melde(x + rnd(-2, 2), z + rnd(-2, 2), 'Anwohner');
    const neu = stufeFuer(F.heat); if (neu > F.stufe) stufeAn(neu); else if (F.heat === 1) X.toast('Die Nachbarschaft schaut schon. Noch so ein Knall, und die Polizei kommt.', 'news');
    flucht(x, z, 16);
  }
  const stufeFuer = (h) => (h >= STUFE_AB[3] ? 3 : h >= STUFE_AB[2] ? 2 : h >= STUFE_AB[1] ? 1 : 0);
  function stufeAn(n) {
    F.stufe = n; F.ungesehen = 0; abzug = false;
    X.toast(n === 1 ? 'Fahndung: Die Polizei ist unterwegs.' : n === 2 ? 'Militär-Fahndungsamt: Einsatzkräfte und Hubschrauber rücken aus!' : 'Großeinsatz: Panzer fahren in die Stadt ein!', 'news');
    X.ton(520, 0.3, 'square', 0.07); X.ton(390, 0.4, 'square', 0.07, 0.3);
  }

  // ---------- Funk und Sicht ----------
  function melde(x, z, wer) { F.funk.x = x; F.funk.z = z; F.funk.t = R.time; F.funk.wer = wer; }
  const frei = (a, b) => X.strahl(a, b, 0) >= 0.97;
  const versteckt = (p) => !!(p.zug || p.raumK);
  function sieht(x, y, z, weit) { const p = P(); if (!p || versteckt(p) || Math.hypot(p.x - x, p.z - z) > weit) return false; return frei([x, y, z], [p.x, p.y + 1.2, p.z]); }

  // ---------- Fahrzeuge: fahren im normalen Straßennetz mit ----------
  function zielWahl(c) {
    const arme = Object.values(c.e.b.arms).filter((e) => e.b !== c.e.a), offen = arme.filter((e) => !CITY.net.zu || !CITY.net.zu.has(e)), L = offen.length ? offen : arme;
    const ziel = abzug ? { x: c.heimX, z: c.heimZ } : F.funk; let best = L[0], m = 1e9; for (const e of L) { const q = Math.hypot(e.b.x - ziel.x, e.b.z - ziel.z) + rnd(0, 6); if (q < m) { m = q; best = e; } } return best;
  }
  function fahrzeug(art) {
    const p = P(), tank = art === 'panzer', k = tank ? 'panzer' : art === 'truck' ? 'car_swat' : 'car_police'; if (!CITY.idx[k]) return null;
    const E = CITY.net.edges.filter((e) => e.L > 14 && Math.hypot(e.a.x - p.x, e.a.z - p.z) > 30 && !e.cars.some((q) => q.d < 12)); if (!E.length) return null;
    const e = pick(E.sort((a, b) => Math.hypot(a.a.x - p.x, a.a.z - p.z) - Math.hypot(b.a.x - p.x, b.a.z - p.z)).slice(0, 6)), [x, z] = e.pos(3);
    const c = { k, col: [1, 1, 1], hl: CITY.idx[k].b[5], e, d: 3, T: null, td: 0, next: null, v: 2, vmax: tank ? 3.4 : 7.5, brk: 0, x, z, yaw: Math.atan2(e.dx, e.dz), heimX: x, heimZ: z, rot: true, blau: !tank, mil: true, panzer: tank, leer: tank, art, turm: 0, roll: 0, nachlade: rnd(5, 8), leute: tank ? 0 : art === 'truck' ? 3 : 2, t: 0 };
    c.wahl = zielWahl; c.next = zielWahl(c); c.hook = (q) => (q.halt ? 0 : 99); e.cars.push(c); CITY.cars.push(c); autos.push(c); return c;
  }
  function autoWeg(c) {
    if (c.e) c.e.cars = c.e.cars.filter((q) => q !== c); for (const n of CITY.net.nodes) { for (const e of Object.values(n.arms)) e.cars = e.cars.filter((q) => q !== c); n.res = n.res.filter((r) => r.c !== c); }
    CITY.cars = CITY.cars.filter((q) => q !== c); autos = autos.filter((q) => q !== c);
  }
  function autoSim(c, dt) {
    c.t += dt; const p = P(), d = Math.hypot(c.x - F.funk.x, c.z - F.funk.z);
    if (abzug) { c.halt = false; if (dist(c, p) > 34 || c.t > 40) autoWeg(c); return; }
    if (sieht(c.x, G() + 2.2, c.z, 30) && R.time - (c.gesehen || 0) > 0.6) { c.gesehen = R.time; melde(p.x, p.z, c.panzer ? 'Panzer' : 'Streife'); }
    if (!c.panzer) {
      c.halt = c.leute > 0 ? d < 13 && !c.T : d < 9 && !c.T;
      if (c.leute > 0 && !c.T && (d < 13 || c.t > 30) && soldaten.length < 8) { c.halt = true; while (c.leute > 0 && soldaten.length < 8) { c.leute--; const s = Math.cos(c.yaw), k = Math.sin(c.yaw), q = (c.leute % 2 ? 1 : -1) * 1.7; soldat(c.x + s * q + rnd(-0.4, 0.4), c.z - k * q + rnd(-0.4, 0.4), c.art === 'truck'); } }
      return;
    }
    c.halt = d < 10 && !c.T; if (c.v > 0.2) { c.roll += c.v * dt; if (R.time - (c.brumm || 0) > 0.28) { c.brumm = R.time; const v = cl(1 - dist(c, p) / 45); if (v > 0.05) X.ton(46 + rnd(0, 6), 0.3, 'sawtooth', 0.09 * v); } }
    const ziel = sieht(c.x, G() + 2.4, c.z, 34) ? Math.atan2(p.x - c.x, p.z - c.z) : null; c.turm += wi((ziel === null ? Math.sin(c.t * 0.5) * 0.8 : ziel - c.yaw) - c.turm) * Math.min(1, dt * 1.6);
    c.nachlade -= dt; if (ziel !== null && c.nachlade <= 0 && dist(c, p) > 7 && Math.abs(wi(ziel - c.yaw - c.turm)) < 0.12) schiess(c);
  }
  // Der Panzer schießt nur Blend-Geschosse auf den Spieler und nur bei freier Bahn. Sie richten nie Schaden an (kein Aufruf von kaputt()).
  function schiess(c) {
    const p = P(), von = [c.x + Math.sin(c.yaw + c.turm) * 2.6, G() + 2.2, c.z + Math.cos(c.yaw + c.turm) * 2.6], nach = [p.x + rnd(-1.6, 1.6), p.y + 0.15, p.z + rnd(-1.6, 1.6)];
    if (!frei(von, nach)) return; c.nachlade = rnd(6, 9); schuesse.push({ von, nach, t: 0, d: 0.45 }); rauch(von[0], von[1], von[2], 5, 0.45); X.ton(65, 0.4, 'sawtooth', 0.18 * cl(1 - dist(c, p) / 60), 0, 30); say(c, 'Panzer: Warnschuss!', 2);
  }

  // ---------- Einsatzkräfte zu Fuß ----------
  function soldat(x, z, militaer) {
    const s = X.newLook(); Object.assign(s, { x, z, gy: 0.1, yaw: 0, v: 0, ph: rnd(0, 6), pose: null, sub: null, re: null, hid: false, t: 0, lat: 0.3, body: 'p_torso_broad', hair: null, hat: militaer ? 'p_helm_fin' : 'p_muetze_fin', acc: ['p_einsatz'], bag: false, h: 1.04, w: 1.05, tint: militaer ? [[0.24, 0.34, 0.18], [0.18, 0.22, 0.14], [0.9, 0.72, 0.6], [0.2, 0.14, 0.1]] : [[0.13, 0.22, 0.45], [0.1, 0.12, 0.2], [0.9, 0.72, 0.6], [0.2, 0.14, 0.1]], weg: [], neu: 0, fest: 0, vers: rnd(-1.6, 1.6), sp: rnd(3.3, 3.9) }); soldaten.push(s);
  }
  function route(von, nach) {   // direkt, wenn die Bahn frei ist – sonst über die Kreuzungen (die Häuser stehen nie auf der Straße)
    const y = G() + 1; if (frei([von.x, y, von.z], [nach.x, y, nach.z])) return [[nach.x, nach.z]];
    const N = CITY.net.nodes, nah = (q) => N.reduce((a, b) => (Math.hypot(b.x - q.x, b.z - q.z) < Math.hypot(a.x - q.x, a.z - q.z) ? b : a)), A = nah(von), B = nah(nach);
    let i = Math.floor(A.id / 4), j = A.id % 4; const bi = Math.floor(B.id / 4), bj = B.id % 4, L = [[A.x, A.z]]; while (i !== bi) { i += Math.sign(bi - i); L.push([N[i * 4 + j].x, N[i * 4 + j].z]); } while (j !== bj) { j += Math.sign(bj - j); L.push([N[i * 4 + j].x, N[i * 4 + j].z]); } L.push([nach.x, nach.z]); return L;
  }
  function geh(q, x, z, sp, dt) {   // ein Schritt Richtung Ziel, Wände schieben ab; hängt jemand fest, weicht er seitlich aus
    const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d < 0.25) { q.v = 0; return true; }
    let w = Math.atan2(dx, dz); if (q.quer > 0) { q.quer -= dt; w += q.seite * 1.5; }
    const s = Math.min(d, sp * dt), x0 = q.x, z0 = q.z; q.x += Math.sin(w) * s; q.z += Math.cos(w) * s; X.schiebe(q, 0.25, G() + 0.6, G() + 1.6); q.yaw += wi(w - q.yaw) * Math.min(1, dt * 10); q.v = sp; q.ph += sp * 3.2 * dt;
    q.klemm = Math.hypot(q.x - x0, q.z - z0) < s * 0.35 ? (q.klemm || 0) + dt : 0; if (q.klemm > 0.6) { q.klemm = 0; q.quer = 0.7; q.seite = Math.random() < 0.5 ? -1 : 1; } return false;
  }
  function soldatSim(s, dt) {
    s.t += dt; s.neu -= dt; const p = P();
    if (abzug) { if (s.neu <= 0) { s.neu = 99; const a = Math.atan2(s.x - p.x, s.z - p.z); s.weg = [[s.x + Math.sin(a) * 30, s.z + Math.cos(a) * 30]]; s.t = 0; } if (s.weg.length) geh(s, ...s.weg[0], 2.4, dt); if (s.t > 7 || (s.t > 2 && dist(s, p) > 28)) soldaten.splice(soldaten.indexOf(s), 1); return; }
    const sehe = R.time - (s.blick || 0) > 0.3 ? (s.blick = R.time, s.sehe = sieht(s.x, G() + 1.6, s.z, 24)) : s.sehe;
    if (sehe && !versteckt(p)) { melde(p.x, p.z, 'Trupp'); if (R.time - tFunk > 6) { tFunk = R.time; say(s, pick(['Zentrale, Sichtkontakt!', 'Stehen bleiben!', 'Er läuft hier lang!']), 2); } }
    const ziel = sehe ? { x: p.x, z: p.z } : { x: F.funk.x + s.vers * 2.5, z: F.funk.z + s.vers };
    if (s.neu <= 0) { s.neu = sehe ? 0.35 : 1.6; s.weg = route(s, ziel); }
    if (!s.weg.length) { s.v = 0; s.yaw += dt * 1.4 * (s.vers > 0 ? 1 : -1); s.pose = null; } else if (geh(s, ...s.weg[0], s.sp, dt)) s.weg.shift();
    for (const o of soldaten) if (o !== s && dist(o, s) < 0.7) { const d = dist(o, s) || 1; s.x += (s.x - o.x) / d * dt * 2; s.z += (s.z - o.z) / d * dt * 2; }
  }
  function festnahme(dt) {
    const p = P(); const nah = !abzug && !versteckt(p) && (!p.auto || Math.abs(p.auto.v) < 1) && soldaten.some((s) => dist(s, p) < 1.3 && Math.abs(p.y - G()) < 1.5);
    tFest = nah ? tFest + dt : Math.max(0, tFest - dt * 2); if (tFest < 1.3) return;
    tFest = 0; X.toast('Festgenommen! Nach einer ernsten Belehrung darfst du wieder gehen.', 'news'); ruhig(); X.heim();
  }
  function ruhig() { F.heat = 0; F.stufe = 0; abzug = true; F.ruhe = 0; for (const c of autos) { c.t = 0; c.leute = 0; c.halt = false; } for (const s of soldaten) { s.neu = 0; s.weg = []; } for (const s of sperren) s.t = Math.min(s.t, 2); }

  // ---------- Straßensperren ----------
  function sperre() {
    const p = P(), sx = Math.sin(p.gier), cz = Math.cos(p.gier); if (CITY.net.zu && !CITY.net.zu.fahndung) return;   // ein anderer Einsatz sperrt schon
    let best = null, m = -1e9; for (const e of CITY.net.edges) { if (e.L < 12 || e.a.id > e.b.id || sperren.some((s) => s.e === e)) continue; const q = e.pos(e.L / 2), x = q[0] - e.rx * e.off, z = q[1] - e.rz * e.off, d = Math.hypot(x - p.x, z - p.z); if (d < 16 || d > 45) continue; if ([...CITY.cars, ...CITY.eigen].some((c) => Math.hypot(c.x - x, c.z - z) < 9)) continue; const v = ((x - p.x) * sx + (z - p.z) * cz) / d * 30 - d + rnd(0, 8); if (v > m) { m = v; best = { e, x, z }; } }
    if (!best) return; const { e, x, z } = best, rueck = Object.values(e.b.arms).find((q) => q.b === e.a), yaw = Math.atan2(e.dx, e.dz), breit = e.outer ? 3 : 4;
    const zu = CITY.net.zu || (CITY.net.zu = Object.assign(new Set(), { fahndung: true })); zu.add(e); if (rueck) zu.add(rueck);
    const wagen = [-1, 1].map((q) => ({ k: 'car_police', col: [0.16, 0.24, 0.46], x: x + e.rx * q * breit * 0.52, z: z + e.rz * q * breit * 0.52, yaw: yaw + Math.PI / 2 + q * 0.2, hl: CITY.idx.car_police.b[5], v: 0, leer: true, mil: true, sch: 0.5, blau: true }));
    CITY.jagd.push(...wagen); sperren.push({ e, rueck, x, z, yaw, breit, wagen, t: 32 });
  }
  function sperreWeg(s) { if (CITY.net.zu) { CITY.net.zu.delete(s.e); CITY.net.zu.delete(s.rueck); if (CITY.net.zu.fahndung && !CITY.net.zu.size) CITY.net.zu = null; } CITY.jagd = CITY.jagd.filter((c) => !s.wagen.includes(c)); sperren = sperren.filter((q) => q !== s); }

  // ---------- Hubschrauber ----------
  function heliSim(dt) {
    const p = P(), h = heli; h.rot += dt * 34; const sehe = !abzug && Math.hypot(p.x - h.x, p.z - h.z) < 24 && !versteckt(p) && frei([h.x, G() + h.y, h.z], [p.x, p.y + 1.4, p.z]); h.sehe = sehe;
    if (sehe) { F.ungesehen = 0; if ((h.meld -= dt) <= 0) { h.meld = 2.4; melde(p.x + rnd(-2.5, 2.5), p.z + rnd(-2.5, 2.5), 'Hubschrauber'); const s = soldaten.length && pick(soldaten); if (s && Math.random() < 0.7) say(s, 'Verstanden, Adler. Wir rücken vor.', 1); else X.toast('Funk „Adler“: Zielperson gesichtet, gebe Standort an die Bodentrupps.', 'news'); } }
    const a = R.time * 0.45, tx = abzug ? h.x + 40 : F.funk.x + Math.sin(a) * 7, tz = abzug ? h.z + 40 : F.funk.z + Math.cos(a) * 7, ax = cl((tx - h.x) * 0.9 - h.vx * 1.3, -7, 7), az = cl((tz - h.z) * 0.9 - h.vz * 1.3, -7, 7);
    h.vx += ax * dt; h.vz += az * dt; h.x += h.vx * dt; h.z += h.vz * dt; h.y += ((abzug ? 34 : 15 + Math.sin(R.time * 0.8) * 0.7) - h.y) * Math.min(1, dt * 0.6);
    const v = Math.hypot(h.vx, h.vz); if (v > 0.6) h.yaw += wi(Math.atan2(h.vx, h.vz) - h.yaw) * Math.min(1, dt * 2); h.nick = cl(v * 0.025, 0, 0.25);
    const lx = sehe ? p.x : F.funk.x + Math.sin(R.time * 0.9) * 5, lz = sehe ? p.z : F.funk.z + Math.cos(R.time * 0.7) * 5; h.lx += (lx - h.lx) * Math.min(1, dt * 2.5); h.lz += (lz - h.lz) * Math.min(1, dt * 2.5);
    if ((tHeli -= dt) <= 0) { tHeli = 0.11; const l = cl(1 - Math.hypot(p.x - h.x, p.z - h.z) / 50); if (l > 0.05 && !p.zug) X.ton(72, 0.07, 'square', 0.05 * l, 0, 46); }
    if (abzug && (h.y > 30 || Math.hypot(p.x - h.x, p.z - h.z) > 70)) heli = null;
  }

  // ---------- Bevölkerung: Flucht in Häuser oder hinter Deckung, danach zurück in den Alltag ----------
  function tueren() { return [...(CITY.poi.home || []), ...(CITY.poi.work || [])].filter((q) => typeof q.s === 'number' && q.pts); }
  function flucht(x, z, r) {
    const D = tueren(), L = X.ringLen(12.5);
    for (const p of CITY.peds) {
      if (p.hid || p.fest || p.flieht || p.veh || p.room || p.dog || p.story || p.act === 'sit' || p.st !== 'ring' || Math.abs(p.o - 12.5) > 0.3 || Math.hypot(p.x - x, p.z - z) > r || Math.random() < 0.15 || fluecht.length >= 24) continue;
      const e = { p, x, z, warte: rnd(0, 1.4), sp: rnd(2.4, 4.2), ph: 'los' };
      const deck = Math.random() < 0.3 && (CITY.parked || []).filter((c) => dist(c, p) < 9 && !fluecht.some((f) => f.deck === c)).sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (deck) { const a = Math.atan2(deck.x - x, deck.z - z); e.deck = deck; e.weg = [[deck.x + Math.sin(a) * 1.7, deck.z + Math.cos(a) * 1.7]]; e.ende = 'duck'; }
      else {
        const s0 = X.ringS(12.5, p.x, p.z), ab = (s) => { const d = ((s - s0) % L + L) % L; return d < L / 2 ? d : d - L; };
        const h = D.filter((q) => Math.hypot(q.pts[0][0] - x, q.pts[0][1] - z) > 7).sort((a, b) => Math.abs(ab(a.s)) - Math.abs(ab(b.s))).slice(0, 4); if (!h.length) continue; const t = pick(h), d = ab(t.s), W = [];
        for (let q = 1; q < Math.abs(d); q += 1.5) { const [a, b] = X.ringPos(12.5, s0 + q * Math.sign(d)); W.push([a, b]); } W.push(...t.pts); e.weg = W; e.tuer = t; e.ende = 'drin';
      }
      e.zurueck = [[p.x, p.z]]; p.flieht = true; p.chat = null; p.sub = null; fluecht.push(e); if (Math.random() < 0.22) say(p, pick(['Lauft! Weg hier!', 'Alle rein! Schnell!', 'Achtung, da drüben!', 'In Deckung!']), 2);
    }
  }
  function fluchtSim(dt) {
    const sicher = F.stufe === 0 && F.ruhe > 6;
    for (const e of [...fluecht]) {
      const p = e.p; if (!CITY.peds.includes(p)) { fluecht.splice(fluecht.indexOf(e), 1); continue; }
      if (e.alt !== e.ph) { e.alt = e.ph; e.alter = 0; } e.alter += dt;
      if (e.ph !== 'sicher' && e.alter > 25 && e.weg.length) { const [a, b] = e.weg[e.weg.length - 1]; p.x = a; p.z = b; e.weg = []; }   // Sicherung: niemand bleibt hängen
      if (e.ph === 'los') { if ((e.warte -= dt) > 0) { p.v = 0; continue; } const q = e.weg[0]; if (!q) { e.ph = 'sicher'; p.v = 0; if (e.ende === 'drin') p.hid = true; else p.pose = 'duck'; e.zeit = rnd(3, 14); continue; } p.pose = e.sp > 3 ? 'run' : null; if (geh(p, q[0], q[1], e.sp, dt)) e.weg.shift(); p.t += dt; }
      else if (e.ph === 'sicher') { if (!sicher || (e.zeit -= dt) > 0) continue; p.hid = false; p.pose = null; e.ph = 'heim'; e.weg = e.tuer ? [...e.tuer.pts].reverse() : e.zurueck; }
      else { const q = e.weg[0]; if (!q) { p.flieht = false; p.v = 0; if (e.tuer) p.s = X.ringS(12.5, p.x, p.z); fluecht.splice(fluecht.indexOf(e), 1); continue; } if (geh(p, q[0], q[1], 1.2, dt)) e.weg.shift(); }
    }
  }
  const zu = () => F.stufe >= 2;   // Läden schließen beim Militäreinsatz

  // ---------- Bauarbeiter: höchstens zwei Trupps, je Schaden genau einer ----------
  function bauSim(dt) {
    const p = P();
    if (F.stufe === 0 && F.ruhe > 10 && arbeiter.length < 2) { const ort = [...orte.values()].find((o) => !o.crew); if (ort) { const a = Math.atan2(ort.x - CITY.W / 2, ort.z - CITY.D / 2), lx = ort.x + Math.sin(a + 1.6) * 3, lz = ort.z + Math.cos(a + 1.6) * 3, s = X.newLook(); Object.assign(s, { x: lx + Math.sin(a + 1.6) * 8, z: lz + Math.cos(a + 1.6) * 8, gy: 0.1, yaw: 0, v: 0, ph: 0, pose: null, sub: null, re: null, hid: false, t: 0, lat: 0.3, hat: 'p_helm', acc: ['p_weste'], bag: false }); const w = { p: s, ort, lager: [lx, lz], sch: 'hol', zeit: 0, ziel: null, alter: 0 }; ort.crew = w; arbeiter.push(w); } }
    for (const w of [...arbeiter]) {
      const s = w.p, o = w.ort; s.t += dt; w.alter += dt;
      const lauf = (x, z) => { s.pose = null; if (w.alter > 40) { s.x = x; s.z = z; return true; } return geh(s, x, z, 1.8, dt); };
      if (w.sch === 'hol') { if (lauf(w.lager[0], w.lager[1])) { s.pose = 'griff2'; if ((w.zeit += dt) > 1.6) { w.zeit = 0; s.carry = 'p_box'; w.sch = 'hin'; w.alter = 0; w.ziel = o.teile[0] || null; } } }
      else if (w.sch === 'hin') { const t = w.ziel, f = t && t.f, x = f ? cl(o.x, f.x0 - 0.5, f.x1 + 0.5) : o.x, z = f ? cl(o.z, f.z0 - 0.5, f.z1 + 0.5) : o.z; if (lauf(x, z) || Math.hypot(s.x - x, s.z - z) < 1.3 || w.alter > 14) { s.carry = null; w.sch = 'bau'; w.zeit = 0; s.v = 0; s.yaw = Math.atan2((t ? t.x : o.x) - s.x, (t ? t.z : o.z) - s.z); s.t = 0; } }
      else if (w.sch === 'bau') {
        const t = w.ziel, q = t && teilDa.get(t); s.pose = t ? 'hammer' : 'hammer0'; w.zeit += dt; if (Math.random() < dt * 5) splitter(s.x + Math.sin(s.yaw) * 0.7, s.gy + G() + 0.9, s.z + Math.cos(s.yaw) * 0.7, [0.9, 0.8, 0.55]); if (R.time - (w.klopf || 0) > 0.74 && dist(s, p) < 22) { w.klopf = R.time; X.ton(260, 0.05, 'square', 0.05 * cl(1 - dist(s, p) / 22)); }
        if (q && q.kipp) q.kipp.ziel = w.zeit > 1 ? 0 : 1.45;
        if (w.zeit > (t ? 3.4 : 4)) { w.zeit = 0; if (t) { heile(t); rauch(t.x, t.y + 1, t.z, 2, 0.3); } if (!t) { o.truemmer.length = 0; o.scherben = 0; } w.ziel = o.teile[0] || null; w.alter = 0; if (w.ziel) { w.sch = 'hol'; } else if (!o.truemmer.length && !o.scherben) { w.sch = 'weg'; const a = Math.atan2(s.x - o.x, s.z - o.z); w.lager = [s.x + Math.sin(a) * 12, s.z + Math.cos(a) * 12]; orte.delete(o.id); } }
      } else if (lauf(w.lager[0], w.lager[1]) || w.alter > 9) { arbeiter.splice(arbeiter.indexOf(w), 1); if (!orte.size && !arbeiter.length) X.toast('Alles repariert – die Stadt ist wieder im Alltag.', 'news'); }
    }
    if ((tKomm -= dt) <= 0) { tKomm = 5; if (orte.size && F.stufe === 0) for (const q of CITY.peds) if (!q.hid && !q.flieht && [...orte.values()].some((o) => dist(o, q) < 10) && say(q, pick(KOMMENTAR), 0)) break; }
  }

  // ---------- Briefkästen ----------
  function kaesten() {
    if (kastenMarke === CITY.teile) return kasten; kastenMarke = CITY.teile; const gehabt = new Set(); kasten = [];
    for (const b of CITY.bau || []) { const art = KASTEN[b.k]; if (!art || gehabt.has(b.k)) continue; gehabt.add(b.k); const [x, z] = X.welt2(b, b.k === 'b_fin' ? 3.4 : b.k === 'b_hosp' ? 4.6 : 2.6, 0.75); kasten.push({ x, z, yaw: b.yaw, k: b.k, art, y: Math.max(G(), X.boden(x, z, G() + 0.3)) }); }
    return kasten;
  }
  function einwerfen(q) {
    X.ton(180, 0.08, 'square', 0.08); X.ton(120, 0.12, 'triangle', 0.1, 0.08); const p = P(); p.yaw = Math.atan2(q.x - p.x, q.z - p.z); p.zeigT = R.time;
    if (q.k === 'b_fin') { if (F.stufe > 0) { F.heat = STUFE_AB[F.stufe] - 1; F.stufe = stufeFuer(F.heat); if (!F.stufe) ruhig(); X.toast('Selbstanzeige beim Finanzamt: Die Fahndung wird eine Stufe zurückgefahren.', 'news'); q.zu = R.time + 90; } else X.toast('Steuererklärung eingeworfen. Das Finanzamt dankt – und prüft.', 'news'); return; }
    if (q.k === 'b_bau') { if (orte.size) { F.ruhe = Math.max(F.ruhe, 10); X.toast(`Schadensmeldung beim Bauamt: ${orte.size} Baustelle(n) vorgemerkt.`, 'news'); } else X.toast('Beim Bauamt liegt kein Schaden vor.', 'news'); return; }
    X.toast(q.k === 'b_post' ? 'Brief eingeworfen. Er wird mit der nächsten Leerung abgeholt.' : 'Genesungskarte eingeworfen.', 'news');
  }

  // ---------- U-Bahn als Fluchtweg ----------
  const B = () => X.bahn();
  const oben = (st) => B().lok(st.i, st.ue, 15.7);
  function einsteigen(st) { const p = P(), [x, z] = oben(st); p.zug = { ph: 'runter', st, t: 0, von: [p.x, p.z], nach: [x, z] }; p.vx = p.vz = p.v = 0; if (F.stufe && R.time - F.funk.t < 2) say(soldaten[0] || p, 'Er geht in die U-Bahn!', 2); }
  function halt(st) { const N = B().NETZ; for (const l in N) for (const z of N[l].zuege) if (z.halt && z.halt.k === st && z.tuer > 0.9) return z; return null; }
  function aussteigen(st) { const p = P(), [x, z] = oben(st); Object.assign(p, { veh: null, unt: false, zugUnten: false, x, z }); p.zug = { ph: 'hoch', st, t: 0, nach: [x, z] }; }
  function zugSim(p, dt) {
    const Z = p.zug; Z.t += dt;
    if (Z.ph === 'runter') { const k = cl(Z.t / 1.6); p.x = Z.von[0] + (Z.nach[0] - Z.von[0]) * k; p.z = Z.von[1] + (Z.nach[1] - Z.von[1]) * k; p.y = G() + 0.1 - Math.max(0, k - 0.45) * 4.4; p.yaw = Math.atan2(Z.nach[0] - Z.von[0], Z.nach[1] - Z.von[1]); p.ph += dt * 9; p.v = 2; if (k >= 1) { Z.ph = 'warten'; Z.t = 0; p.v = 0; X.toast('Du wartest am Bahnsteig auf den nächsten Zug.', 'news'); } }
    else if (Z.ph === 'warten') { const z = halt(Z.st.k); if (z && Z.t > 0.5) { const w = z.wagen[1]; p.veh = { wagen: w, bahn: true, lx: 0.55, lz: rnd(-2, 2), y: 0.55, ry: 0 }; Z.ph = 'fahrt'; Z.zug = z; Z.t = 0; p.pose = 'sit'; X.toast('Eingestiegen. An jeder Station kannst du aussteigen.', 'news'); } }
    else if (Z.ph === 'fahrt') { B().platzNehmen(p); p.y = G() + p.gy; p.zugUnten = p.veh.wagen.y < -2.6; p.pose = 'sit'; if (Z.zug.halt) Z.station = Z.zug.halt.k; }
    else { const k = cl(Z.t / 1.5); p.y = G() - 2.6 + 2.7 * k; p.gy = p.y - G(); p.pose = null; p.ph += dt * 9; p.v = 2; if (k >= 1) { p.zug = null; p.v = 0; p.y = G() + 0.3; X.toast(`Ausgestiegen: ${Z.st.n}.`, 'news'); } }
  }
  function kamera(cam, dt) {
    const p = P(), Z = p && p.zug; if (!Z) return false;
    if (Z.ph === 'fahrt') {   // Du sitzt IM Wagen und schaust dich frei um: draußen zieht der Tunnel bzw. die Stadt vorbei
      const w = p.veh.wagen; if (Z.blick === undefined) p.gier = w.yaw + (Z.blick = 0.9); const s = Math.sin(w.yaw), c = Math.cos(w.yaw), eye = [w.x + c * 0.45 + s * p.veh.lz, G() + w.y + 2.05, w.z - s * 0.45 + c * p.veh.lz], cp = Math.cos(p.nick);
      cam.eye = eye; cam.tg = [eye[0] + Math.sin(p.gier) * cp * 8, eye[1] - Math.sin(p.nick) * 8, eye[2] + Math.cos(p.gier) * cp * 8]; cam.pitch = p.nick; cam.fov += (1.05 - cam.fov) * Math.min(1, dt * 4); cam.yaw = p.gier + Math.PI; cam.dist = 40; return true;
    }
    else { const [x, z] = Z.nach, a = p.gier; cam.eye = [x - Math.sin(a) * 6, G() + 4.2, z - Math.cos(a) * 6]; cam.tg = [x, G() + 0.6, z]; }
    cam.yaw = p.gier + Math.PI; cam.dist = 40; cam.fov += (0.9 - cam.fov) * Math.min(1, dt * 4); return true;
  }

  // ---------- Was kann man hier tun? ----------
  function angebot() {
    const p = P(); if (!p) return null;
    if (p.zug) { const Z = p.zug; if (Z.ph === 'warten') return { t: 'Doch wieder nach oben', f: () => aussteigen(Z.st) }; if (Z.ph === 'fahrt' && Z.zug.halt && Z.zug.tuer > 0.9) { const sued = Z.zug.halt.k === 'b', st = B().ein.find((q) => q.k === (sued ? 's' : Z.zug.halt.k)); if (st) return { t: sued ? `Aussteigen: Erzstadt Süd (Ausgang ${st.n})` : `Aussteigen: ${st.n}`, f: () => aussteigen(st) }; } return { t: null }; }
    if (p.auto || p.bus || p.sitzt || p.weg) return null;
    for (const q of kaesten()) if (Math.hypot(q.x - p.x, q.z - p.z) < 1.5) return (q.zu || 0) > R.time && F.stufe ? { t: `${q.art.n}: Kasten ist voll`, f: () => {} } : { t: `${q.art.n}: ${q.k === 'b_fin' ? (F.stufe ? 'Selbstanzeige einwerfen' : 'Steuererklärung einwerfen') : q.k === 'b_bau' ? 'Schaden melden' : 'Brief einwerfen'}`, f: () => einwerfen(q) };
    if (B() && B().bereit()) for (const st of B().ein) { const [x, z] = st.schild; const [a, b] = oben(st); if (Math.min(Math.hypot(x - p.x, z - p.z), Math.hypot(a - p.x, b - p.z)) < 2.8) return { t: `In die U-Bahn (${st.n})`, f: () => einsteigen(st) }; }
    if (zu() && p.raumK === 'shop') return { t: 'Laden wegen Einsatz geschlossen', f: () => {} };
    return null;
  }

  // ---------- Takt ----------
  function hud() {
    if (!el) { el = document.createElement('div'); el.className = 'eb-fahnd'; el.style.cssText = 'position:absolute;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 64px);display:flex;flex-direction:column;align-items:flex-end;gap:6px;z-index:6;pointer-events:none;font-weight:700;text-align:center'; el.st = document.createElement('div'); el.st.style.cssText = 'background:rgba(20,22,30,.72);color:#fff;border-radius:12px;padding:4px 12px;font-size:13px;white-space:nowrap'; el.btn = document.createElement('button'); el.btn.type = 'button'; el.btn.textContent = '💣 Rohbombe'; el.btn.style.cssText = 'pointer-events:auto;border:0;border-radius:12px;padding:8px 14px;font:inherit;font-size:14px;background:#c0392b;color:#fff'; el.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); werfen(); }); el.append(el.st, el.btn); X.root.append(el); }
    const p = P(), s = F.stufe ? `${'★'.repeat(F.stufe)}${'☆'.repeat(3 - F.stufe)} ${F.ungesehen > 14 ? 'Sie suchen dich' : 'Du wirst verfolgt'}` : arbeiter.length || orte.size ? `🚧 ${orte.size} Baustelle(n)` : '';
    if (el.st.textContent !== s) el.st.textContent = s; el.st.style.display = s ? '' : 'none'; el.btn.style.display = p.zug || p.auto || p.bus || p.raumK ? 'none' : ''; el.btn.style.opacity = tBombe > 0 ? '0.5' : '1';
  }
  function sim(dt) {
    const p = P(); if (!p) return;
    if (teileMarke !== CITY.teile) { teileMarke = CITY.teile; orte = new Map(); teilDa.clear(); arbeiter = []; fluecht = []; autos = []; soldaten = []; sperren = []; heli = null; F.heat = F.stufe = 0; }   // Stadt neu gebaut: alles ist wieder heil
    hud(); tBombe -= dt;
    for (const b of [...bomben]) { b.t += dt; b.vy -= 17 * dt; const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt; if (X.strahl([b.x, b.y, b.z], [nx, ny, nz], 0) < 1) { b.vx *= -0.3; b.vz *= -0.3; b.vy *= 0.4; } else { b.x = nx; b.z = nz; b.y = ny; } const g = X.boden(b.x, b.z, b.y + 0.2) + 0.18; if (b.y < g) { b.y = g; b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.35 : 0; b.vx *= 0.6; b.vz *= 0.6; } if (Math.random() < dt * 20) splitter(b.x, b.y + 0.25, b.z, [1, 0.7, 0.2]); if (b.t > 1.7) { bomben.splice(bomben.indexOf(b), 1); knall(b); } }
    F.ruhe += dt;
    if (F.stufe) {
      F.ruhe = 0; F.ungesehen = R.time - F.funk.t < 3 && F.funk.wer !== 'Anwohner' ? 0 : F.ungesehen + dt;
      if (F.ungesehen > 26 && !p.zug) { if ((tAbbau += dt) > 8) { tAbbau = 0; F.stufe--; F.heat = STUFE_AB[F.stufe]; if (!F.stufe) { ruhig(); X.toast('Die Fahndung wird eingestellt. Langsam wird es wieder ruhig.', 'news'); } } } else tAbbau = 0;
    }
    if (F.stufe) {
      const n = (a) => autos.filter((c) => c.art === a).length;
      if ((tSirene -= dt) <= 0) { tSirene = 2.5; if (!n('streife') && F.stufe === 1 && !soldaten.length) fahrzeug('streife'); if (F.stufe >= 2 && !n('truck') && soldaten.length < 4) fahrzeug('truck'); if (F.stufe >= 3 && n('panzer') < 2) fahrzeug('panzer'); for (const c of autos) if (c.blau && dist(c, p) < 40) { const v = 0.04 * cl(1 - dist(c, p) / 40); X.ton(660, 0.5, 'square', v); X.ton(495, 0.5, 'square', v, 0.55); break; } }
      if (F.stufe >= 2 && !heli) { heli = { x: F.funk.x - 45, z: F.funk.z - 30, y: 30, vx: 6, vz: 4, yaw: 0, rot: 0, nick: 0, meld: 1, lx: F.funk.x, lz: F.funk.z }; }
      if (F.stufe >= 2 && (tSperre -= dt) <= 0) { tSperre = 11; if (sperren.length < F.stufe - 1) sperre(); }
      if (F.stufe >= 2 && (tFlucht -= dt) <= 0) { tFlucht = 1.5; for (const q of [...autos, ...soldaten]) flucht(q.x, q.z, 10); }
    }
    for (const c of [...autos]) autoSim(c, dt); for (const s of [...soldaten]) soldatSim(s, dt); if (heli) heliSim(dt); for (const s of [...sperren]) if ((s.t -= dt) <= 0) sperreWeg(s);
    for (const s of [...schuesse]) if ((s.t += dt) >= s.d) { schuesse.splice(schuesse.indexOf(s), 1); const [x, y, z] = s.nach; rauch(x, y, z, 8, 0.28); X.ton(160, 0.2, 'square', 0.08, 0, 60); if (Math.hypot(p.x - x, p.z - z) < 1.8 && !versteckt(p)) { p.vx *= 0.2; p.vz *= 0.2; p.benommen = 1.6; R.shake = Math.max(R.shake, 0.5); X.toast('Blendgranate! Du bist kurz benommen.', 'news'); } }
    if (p.benommen > 0) { p.benommen -= dt; p.vx *= 1 - Math.min(1, dt * 6); p.vz *= 1 - Math.min(1, dt * 6); }
    festnahme(dt); fluchtSim(dt); bauSim(dt);
    for (const q of teilDa.values()) if (q.kipp) q.kipp.w += (q.kipp.ziel - q.kipp.w) * Math.min(1, dt * 4);
    for (const q of kaesten()) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (!p.auto && !p.zug && d < 0.5 && d > 1e-3) { p.x = q.x + (p.x - q.x) / d * 0.5; p.z = q.z + (p.z - q.z) / d * 0.5; } }
  }
  function aus() {   // Modus verlassen: alles restlos zurücksetzen
    if (teileMarke === CITY.teile && CITY.st) for (const t of [...teilDa.keys()]) heile(t);
    for (const c of [...autos]) autoWeg(c); for (const s of [...sperren]) sperreWeg(s); for (const e of fluecht) { e.p.flieht = false; e.p.hid = false; e.p.pose = null; if (e.tuer) { const [x, z] = X.ringPos(12.5, e.tuer.s); e.p.x = x; e.p.z = z; e.p.s = e.tuer.s; } }
    bomben = []; soldaten = []; arbeiter = []; fluecht = []; schuesse = []; heli = null; orte = new Map(); teilDa.clear(); F.heat = F.stufe = 0; F.funk.t = -99; abzug = false; if (el) { el.remove(); el = null; }
  }

  // ---------- Zeichnen ----------
  function draw(D) {
    if (!P()) return; const { cityPart, box } = D, g = G(), nah = (x, z, d = 70) => Math.hypot(x - D.eye[0], z - D.eye[2]) < d;
    for (const [t, q] of teilDa) if (q.kipp && nah(t.x, t.z)) cityPart(t.k, m4.mul(m4.mul(m4.tr(t.x, t.y, t.z), m4.ry(q.kipp.ri)), m4.mul(m4.rx(q.kipp.w), m4.mul(m4.ry(t.yaw - q.kipp.ri), m4.sc(t.sx, t.sy, t.sz)))), WEISS);
    for (const o of orte.values()) {
      if (!nah(o.x, o.z)) continue; for (const [x, y, z, s, c, r] of o.truemmer) box(x, y, z, s * 1.4, s * 0.6, s, c, c * 0.95, c * 0.9, 0, r);
      box(o.x, o.y + 0.012, o.z, 1.5, 0.02, 1.5, 0.14, 0.13, 0.12, 0, 0.6); for (let i = 0; i < o.scherben; i++) box(o.x + Math.sin(i * 2.4) * (0.4 + i * 0.11), o.y + 0.03, o.z + Math.cos(i * 2.4) * (0.4 + i * 0.11), 0.14, 0.04, 0.09, 0.7, 0.86, 0.96, 0.25, i);
    }
    for (const w of arbeiter) { const o = w.ort; if (w.sch !== 'weg' && nah(o.x, o.z)) { for (const [a, b] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) if (CITY.idx.kegel) cityPart('kegel', m4.tr(o.x + a, o.y - 0.02, o.z + b), WEISS); box(w.lager[0], o.y + 0.25, w.lager[1], 1.1, 0.5, 0.8, 0.62, 0.45, 0.27, 0, 0.4); box(w.lager[0] + 0.15, o.y + 0.6, w.lager[1], 0.5, 0.2, 0.6, 0.75, 0.3, 0.2, 0, 0.9); } X.figur(w.p); }
    for (const b of bomben) { box(b.x, b.y, b.z, 0.34, 0.34, 0.34, 0.16, 0.17, 0.2, 0, b.t * 6); box(b.x, b.y + 0.23, b.z, 0.07, 0.14, 0.07, 1, 0.55 + 0.45 * Math.sin(b.t * 30), 0.1, 1, 0); }
    for (const q of kaesten()) { if (!nah(q.x, q.z, 45)) continue; const a = q.art, s = Math.sin(q.yaw), c = Math.cos(q.yaw), y = q.y; box(q.x, y + 0.35, q.z, 0.14, 0.7, 0.14, ...a.p, 0, q.yaw); box(q.x, y + 0.98, q.z, 0.66, 0.62, 0.4, ...a.c, 0, q.yaw); box(q.x, y + 1.33, q.z, 0.72, 0.1, 0.46, ...a.d, 0, q.yaw); box(q.x + s * 0.21, y + 1.12, q.z + c * 0.21, 0.42, 0.06, 0.02, 0.08, 0.08, 0.1, 0, q.yaw); if (q.k === 'b_hosp') { box(q.x + s * 0.21, y + 0.88, q.z + c * 0.21, 0.26, 0.09, 0.02, ...a.s, 0.2, q.yaw); box(q.x + s * 0.21, y + 0.88, q.z + c * 0.21, 0.09, 0.26, 0.02, ...a.s, 0.2, q.yaw); } else box(q.x + s * 0.21, y + 0.88, q.z + c * 0.21, 0.34, 0.18, 0.02, ...a.s, 0, q.yaw); }
    for (const c of autos) if (c.panzer && nah(c.x, c.z, 110)) {
      const M = m4.mul(m4.tr(c.x, g - 0.02, c.z), m4.ry(c.yaw)); cityPart('panzer', M, WEISS); cityPart('panzer_turm', m4.mul(M, m4.mul(m4.tr(0, 1.6, -0.2), m4.ry(c.turm))), WEISS);
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), I = CITY.idx.panzer.b, bx = I[3] + 0.04, L = c.hl * 1.8; for (const sx of [-bx, bx]) for (let i = 0; i < 8; i++) { const lz = ((i * L / 8 + c.roll) % L + L) % L - L / 2; box(c.x + sx * k + lz * s, g + 0.16, c.z - sx * s + lz * k, 0.1, 0.22, 0.2, 0.42, 0.42, 0.38, 0, c.yaw); }   // laufende Kettenglieder
    }
    for (const s of soldaten) X.figur(s);
    for (const s of sperren) { const c = Math.cos(s.yaw), k = Math.sin(s.yaw); for (let i = -s.breit; i <= s.breit; i += 2) for (const v of [-2.3, 2.3]) if (CITY.idx.bake) cityPart('bake', m4.mul(m4.tr(s.x + c * i + k * v, g - 0.02, s.z - k * i + c * v), m4.ry(s.yaw)), WEISS); const an = Math.sin(R.time * 8) > 0; for (const q of [-1, 1]) box(s.x + c * q * (s.breit - 0.3) - k * 2.3, g + 1.15, s.z - k * q * (s.breit - 0.3) - c * 2.3, 0.2, 0.2, 0.2, 1, an === q > 0 ? 0.75 : 0.35, 0.05, an === q > 0 ? 1 : 0.1, 0); }
    if (heli && CITY.idx.heli) { const h = heli, M = m4.mul(m4.mul(m4.tr(h.x, g + h.y, h.z), m4.ry(h.yaw)), m4.rx(h.nick)); cityPart('heli', M, WEISS); cityPart('heli_rotor', m4.mul(M, m4.mul(m4.tr(0, 3.12, 0), m4.ry(h.rot))), WEISS); cityPart('heli_heck', m4.mul(M, m4.mul(m4.mul(m4.tr(0.16, 2.2, -5.45), m4.ry(Math.PI / 2)), m4.rz(h.rot * 1.4))), WEISS); }
    for (const s of schuesse) { const k = s.t / s.d, q = s.von.map((v, i) => v + (s.nach[i] - v) * k); box(q[0], q[1], q[2], 0.28, 0.28, 0.28, 1, 0.85, 0.4, 1, R.time * 9); }
    if (zu()) for (const k in CITY.rooms) { const r = CITY.rooms[k], e = X.raum(k); if (!e || !nah(r.x, r.z, 45)) continue; const [x, z] = X.welt2(r, e.dx, 0.14); for (let i = 0; i < 8; i++) box(x, g + 0.42 + i * 0.3, z, e.dw + 0.15, 0.28, 0.08, 0.55, 0.57, 0.6, 0, r.yaw); }
  }
  function licht(glow) {
    if (!P()) return; const g = G();
    if (heli) { glow(heli.lx, g + 0.3, heli.lz, 3.4, 3.4, 0, 0, [0.9, 0.95, 1], heli.sehe ? 0.75 : 0.45); for (let i = 1; i < 6; i++) { const k = i / 6; glow(heli.x + (heli.lx - heli.x) * k, g + heli.y + (0.3 - heli.y) * k, heli.z + (heli.lz - heli.z) * k, 0.3 + k * 0.9, 0, 0, 0, [0.8, 0.88, 1], 0.14); } glow(heli.x, g + heli.y + 1, heli.z, 1.2, 0, 0, 0, [1, 0.15, 0.1], Math.sin(R.time * 9) > 0 ? 0.9 : 0.1); }
    for (const c of [...autos.filter((q) => q.blau), ...sperren.flatMap((s) => s.wagen)]) { const l = Math.sin(R.time * 11 + c.x) > 0; glow(c.x + (l ? 0.45 : -0.45) * Math.cos(c.yaw), g + 2.1, c.z - (l ? 0.45 : -0.45) * Math.sin(c.yaw), 1.5, 0, 0, 0, l ? [0.2, 0.4, 1] : [1, 0.15, 0.1], 0.85); }
    for (const b of bomben) glow(b.x, b.y + 0.3, b.z, 0.8, 0, 0, 0, [1, 0.6, 0.15], 0.8);
  }
  return {
    sim, draw, licht, werfen, angebot, kamera, aus,
    faehrt: (dt) => { const p = P(); if (!p || !p.zug) return false; zugSim(p, dt); return true; },
    zu,
    // nur zum Prüfen im Test
    test: { F, knall, orte: () => orte, teilDa, autos: () => autos, soldaten: () => soldaten, sperren: () => sperren, heli: () => heli, fluecht: () => fluecht, arbeiter: () => arbeiter, kaesten, stufeAn, einsteigen, aussteigen, ruhig },
  };
}
