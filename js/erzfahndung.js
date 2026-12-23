// Erzbomber – Fahndung (ab 7.1): Rohbomben, begrenzte Schäden, Briefkästen, Militär-Fahndungsamt, Flucht, U-Bahn und Reparatur.
// Läuft nur, solange man selbst durch die Stadt läuft (js/erzspieler.js). Beim Verlassen wird alles zurückgesetzt, der Bomben-Modus bleibt unberührt.
// Ab 7.2 jagt jede Polizei der Stadt den Spieler, auch ohne Fahndungsstufe, und Rohbomben brechen Würfel heraus (js/erzbruch.js).
// Alle Einheiten teilen sich EINEN Funk (F.funk): Wer den Spieler sieht, meldet es dorthin, alle anderen fahren und laufen nach diesem Stand.
import { createBruch } from './erzbruch.js';
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const KIPPT = /^(bin|bench|planter|sign|schild|halt_schild|briefkasten|hydrant|bake|kegel|table|tisch|chair|stuhl|parasol|schirm|auslage|stand)/;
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
  let kasten = [], kastenMarke = null, el = null, tBombe = 0, tFunk = 0, tFlucht = 0, tSperre = 0, tSirene = 0, tKomm = 0, tHeli = 0, tAbbau = 0, tFest = 0, abzug = false, warUnten = false;
  const P = () => R.ich, G = () => CITY.G;
  const say = (p, t, prio = 1) => X.say(p, t, prio, 2.6);

  // ---------- Schäden: Würfel brechen wirklich heraus (js/erzbruch.js), kleine Dinge kippen um; alles wird exakt wiederhergestellt ----------
  const teilDa = new Map();   // Teil → { ort, kipp }
  const bruch = createBruch({ CITY, gl, attribs: () => X.attribs(), schatten: () => X.schatten() });
  let brocken = [];
  const lies = (t) => { const b = new Uint8Array(t.n * 16); gl.bindBuffer(gl.ARRAY_BUFFER, CITY.st.vbo); gl.getBufferSubData(gl.ARRAY_BUFFER, t.o * 16, b); return b; };
  const schreib = (t, b) => { gl.bindBuffer(gl.ARRAY_BUFFER, CITY.st.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, t.o * 16, b); X.schatten(); };
  function kaputt(x, y, z) {
    let ort = null; for (const o of orte.values()) if (Math.hypot(o.x - x, o.z - z) < 4) ort = o;
    if (!ort) { if (orte.size >= 10) return null; ort = { x, z, y: Math.max(G() + 0.1, X.boden(x, z, y + 0.3)), teile: [], truemmer: [], scherben: 0, crew: null, id: R.time + Math.random() }; orte.set(ort.id, ort); }
    let treffer = 0;
    for (const t of CITY.teile || []) {   // Kleinkram kippt um
      if (!t.k || !t.n || !KIPPT.test(t.k) || teilDa.has(t) || Math.hypot(t.x - x, t.z - z) > 3.2) continue;
      const orig = lies(t), weg = orig.slice(); for (let v = 1; v < t.n; v++) weg.copyWithin(v * 16, 0, 6); schreib(t, weg); teilDa.set(t, { orig, ort, kipp: { ri: Math.atan2(t.x - x, t.z - z), w: 0, ziel: 1.45 } }); ort.teile.push(t); treffer++;
    }
    const { getroffen, weg } = bruch.schlag(x, y + 0.6, z, 1.7, (t) => !KIPPT.test(t.k));
    for (const t of getroffen) { if (!teilDa.has(t)) { teilDa.set(t, { ort }); ort.teile.push(t); } treffer++; }
    for (let i = 0; i < weg.length && i < 90; i++) { const [a, b, c, r, g, bl] = weg[Math.floor(i * weg.length / Math.min(90, weg.length))], w = Math.atan2(a - x, c - z) + rnd(-0.6, 0.6), v = rnd(1.5, 6); brocken.push({ x: a, y: b, z: c, vx: Math.sin(w) * v, vy: rnd(1, 6), vz: Math.cos(w) * v, s: rnd(0.14, 0.25), c: [r, g, bl], rot: rnd(0, 6), t: 0, ort }); }
    if (brocken.length > 260) brocken.splice(0, brocken.length - 260);
    ort.scherben = Math.min(14, ort.scherben + 5);
    if (ort.crew === 'fertig') ort.crew = null; return treffer;
  }
  function brockenSim(dt) {
    for (const b of [...brocken]) {
      b.t += dt; b.vy -= 17 * dt; const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt; if (X.strahl([b.x, b.y, b.z], [nx, b.y, nz], 0) < 1) { b.vx *= -0.3; b.vz *= -0.3; } else { b.x = nx; b.z = nz; } b.y += b.vy * dt; b.rot += dt * 7;
      const g = X.boden(b.x, b.z, b.y + 0.2) + b.s / 2; if (b.y > g && b.t < 4) continue;
      if (b.vy < -4 && b.t < 3) { b.y = g; b.vy *= -0.3; b.vx *= 0.6; b.vz *= 0.6; continue; }
      brocken.splice(brocken.indexOf(b), 1); if (orte.has(b.ort.id)) { b.ort.truemmer.push([b.x, g, b.z, b.s, b.c, b.rot]); if (b.ort.truemmer.length > 110) b.ort.truemmer.shift(); }
    }
  }
  function heile(t) { const q = teilDa.get(t); if (!q) return; if (q.orig) schreib(t, q.orig); else bruch.heile(t); teilDa.delete(t); const i = q.ort.teile.indexOf(t); if (i >= 0) q.ort.teile.splice(i, 1); }
  function splitter(x, y, z, c) { X.part({ k: 0, x, y, z, vx: rnd(-2.5, 2.5), vy: rnd(1, 4), vz: rnd(-2.5, 2.5), s: rnd(0.07, 0.16), c, e: 0.1, life: rnd(1, 1.8), t: 0, rot: rnd(0, 6), rs: rnd(-8, 8) }); }
  function rauch(x, y, z, n, s = 0.3) { for (let i = 0; i < n; i++) X.part({ k: 2, x: x + rnd(-0.6, 0.6), y: y + rnd(0, 0.6), z: z + rnd(-0.6, 0.6), vx: rnd(-1.4, 1.4), vy: rnd(0.4, 2.2), vz: rnd(-1.4, 1.4), s: s * rnd(0.7, 1.4), c: [0.6, 0.58, 0.55], e: 0, life: rnd(1.2, 2.6), t: 0, rot: rnd(0, 6), rs: rnd(-1, 1) }); }

  // ---------- Verletzte: Voxel-Glieder brechen ab (ohne Blut). Die Figur selbst wird versteckt, ein Abbild liegt am Boden, bis geholfen wurde ----------
  let verletzte = [], wut = false;
  const RUF_B = ['Hilfe! Mein Bein!', 'Ich kann nicht aufstehen!', 'Hilfe! Holt jemanden!'], RUF_A = ['Aaah, mein Arm!', 'Hilfe! Mein Arm!', 'Hilfe! Holt jemanden!'];
  let zeug = [];   // weggeflogene Helme, Mützen und Ausrüstung
  const WEIT = 6.5, G_FLUG = 14;
  function wirf(q, x, z, d) {   // die Druckwelle schleudert Figuren hoch durch die Luft; Helm und Ausrüstung fliegen davon
    const w = Math.atan2(q.x - x, q.z - z) + rnd(-0.25, 0.25), k = cl(1 - d / WEIT, 0.15, 1), hor = 3 + k * 5.5; q.flug = { vx: Math.sin(w) * hor, vy: 5 + k * 4, vz: Math.cos(w) * hor, rs: rnd(6, 10) * (Math.random() < 0.5 ? -1 : 1) }; q.plat = true; q.gy = q.gy === undefined ? 0.1 : q.gy; q.pose = 'luft'; q.salto = 0;
    for (const m of [q.hat, ...(q.acc || [])]) { if (!m || !CITY.idx[m] || zeug.length >= 40) continue; zeug.push({ m, x: q.x, y: G() + (m === q.hat ? 1.9 : 1.2), z: q.z, vx: Math.sin(w) * rnd(2, 7) + rnd(-2, 2), vy: rnd(3, 8), vz: Math.cos(w) * rnd(2, 7) + rnd(-2, 2), rx: 0, ry: rnd(0, 6), rs: rnd(-12, 12), tint: new Float32Array(q.tint.flat()), t: 0 }); }
    q.hat = null; q.acc = [];
  }
  function flieg(q, dt) {   // true, solange die Figur noch fliegt
    const f = q.flug; if (!f) return false; f.vy -= G_FLUG * dt; q.salto += f.rs * dt; q.x += f.vx * dt; q.z += f.vz * dt; X.schiebe(q, 0.25, G() + 0.6, G() + 1.6); q.gy += f.vy * dt; q.v = 0;
    if (f.vy < 0 && q.gy <= 0.1) { q.gy = 0.1; q.flug = null; q.plat = false; q.pose = null; q.salto = 0; q.lg = 1; q.an = null; rauch(q.x, G() + 0.1, q.z, 4, 0.22); return false; } return true;
  }
  function zeugSim(dt) {
    for (const e of [...zeug]) { if ((e.t += dt) > 12) { zeug.splice(zeug.indexOf(e), 1); continue; } if (e.liegt) continue; e.vy -= 17 * dt; const nx = e.x + e.vx * dt, nz = e.z + e.vz * dt; if (X.strahl([e.x, e.y, e.z], [nx, e.y, nz], 0) < 1) { e.vx *= -0.4; e.vz *= -0.4; } else { e.x = nx; e.z = nz; } e.y += e.vy * dt; e.rx += e.rs * dt;
      const g = X.boden(e.x, e.z, e.y + 0.2) + 0.15; if (e.y > g) continue; e.y = g; if (e.vy < -4) { e.vy *= -0.35; e.vx *= 0.6; e.vz *= 0.6; } else { e.liegt = true; e.rx = 0; } }
  }
  function treffe(x, z) {
    const L = [...X.akteure(), ...soldaten].filter((q) => !q.hid && !q.veh && !q.room && !q.opferVon && Math.hypot(q.x - x, q.z - z) < WEIT);
    for (const q of L) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (d >= 3.2) { if (soldaten.includes(q)) wirf(q, x, z, d); else umwerfen(q, x, z, d); continue; }
      if (q.panzer && soldaten.includes(q)) { q.leben -= d < 1.2 ? 60 : d < 2.2 ? 35 : 20; wirf(q, x, z, d); if (q.leben <= 0) faellt(q); else say(q, pick(['Die Weste hält!', 'Nur ein Kratzer!', 'Weiter, mir geht es gut!']), 2); continue; }   // Rüstung: weniger Schaden, kein abgebrochenes Glied
      if (verletzte.length >= 8) { if (!soldaten.includes(q)) umwerfen(q, x, z, d); continue; } const bein = Math.random() < 0.6 || d < 1.4, arm = !bein || d < 1.4;
      const v = Object.assign({}, q, { x: q.x, z: q.z, v: 0, vm: 0, phv: 0, pose: 'liegt', re: null, sub: null, an: null, carry: null, veh: null, dog: null, chat: null, waffe: null, maeh: null, schieb: null, schild: null, plakat: null, rechen: null, schaufel: null, imbiss: null, ox: 0, oz: 0, lg: 0, plat: false, hid: false, ab: { bein: bein ? (Math.random() < 0.5 ? 0 : 1) : undefined, arm: arm ? (Math.random() < 0.5 ? 0 : 1) : undefined } });
      const o = { v, orig: q, soldat: soldaten.includes(q), von: [q.x, q.z], t: 0, ruf: 0, hilfe: 0, helfer: [], wurf: new Set(), glieder: [] };
      q.opferVon = o; if (o.soldat) { for (const w of verletzte) w.helfer = w.helfer.filter((h) => h.q !== q); soldaten.splice(soldaten.indexOf(q), 1); } else { q.hid = true; if (CITY.peds.includes(q)) { q.flieht = true; fluecht = fluecht.filter((e) => e.p !== q); } }
      const c = v.tint || [[0.3, 0.3, 0.4]]; for (const [teil, da, col] of [['p_leg', bein, c[1] || c[0]], ['p_arm', arm, c[0]]]) { if (!da) continue; const w = Math.atan2(q.x - x, q.z - z) + rnd(-0.7, 0.7), r = rnd(0.9, 1.8); o.glieder.push({ teil, x: q.x + Math.sin(w) * r, z: q.z + Math.cos(w) * r, ry: rnd(0, 6), tint: new Float32Array(v.tint.flat()) }); for (let i = 0; i < 7; i++) brocken.push({ x: q.x, y: G() + rnd(0.4, 1.3), z: q.z, vx: Math.sin(w) * rnd(1, 4) + rnd(-1, 1), vy: rnd(1, 4), vz: Math.cos(w) * rnd(1, 4) + rnd(-1, 1), s: rnd(0.1, 0.17), c: col, rot: rnd(0, 6), t: 0, ort: { id: null } }); }
      wirf(v, x, z, d); verletzte.push(o);
    }
    if (L.some((q) => Math.hypot((q.flug ? x : q.x) - x, (q.flug ? z : q.z) - z) < 3.2) || verletzte.some((o) => o.t === 0)) zorn();
  }
  let umgeworfen = [];
  function umwerfen(q, x, z, d) {   // unverletzt: fliegt, bleibt kurz liegen, steht auf und läuft weg
    if (umgeworfen.length >= 14) return; const v = Object.assign({}, q, { v: 0, vm: 0, phv: 0, re: null, sub: null, an: null, carry: null, veh: null, chat: null, ox: 0, oz: 0, lg: 0, hid: false });
    const o = { v, orig: q, von: [q.x, q.z], t: 0 }; q.opferVon = o; q.hid = true; if (CITY.peds.includes(q)) { q.flieht = true; fluecht = fluecht.filter((e) => e.p !== q); }
    wirf(v, x, z, d); umgeworfen.push(o);
  }
  function aufstehen(o) {
    const q = o.orig; q.opferVon = null; q.hid = false; umgeworfen.splice(umgeworfen.indexOf(o), 1);
    if (CITY.peds.includes(q)) { q.x = o.v.x; q.z = o.v.z; q.pose = null; fluecht.push({ p: q, ph: 'heim', weg: [o.von], tuer: null, warte: 0 }); }
  }
  function umSim(dt) {
    for (const o of [...umgeworfen]) { o.orig.hid = true; o.v.t += dt; if (flieg(o.v, dt)) continue; o.t += dt; o.v.pose = o.t < 2.2 ? 'liegt' : null; if (o.t > 2.9) aufstehen(o); }
  }
  function zorn() {   // jemand ist verletzt: jetzt sind wirklich alle Uniformierten hinter dem Spieler her
    const erst = !wut; wut = true; schonen = 0; F.heat = Math.max(F.heat, STUFE_AB[3]); if (F.stufe < 3) stufeAn(3); if (!jagd) jagdAn(); tPol = 0; if (erst) X.toast('Du hast jemanden verletzt. Jetzt jagen dich alle!', 'news');
  }
  let beute = [], gefallene = [], spuren = [], feuert = false, tSchuss = 0;
  function faellt(q) {   // ein Uniformierter ist ausgeschaltet; Soldaten lassen ihr Sturmgewehr liegen
    const i = soldaten.indexOf(q); if (i < 0) return; const flug = q.flug; soldaten.splice(i, 1); for (const o of verletzte) o.helfer = o.helfer.filter((h) => h.q !== q);
    gefallene.push({ v: Object.assign(q, { pose: flug ? 'luft' : 'liegt', v: 0, lg: 0, an: null, re: null }), t: 0 }); if (q.panzer) beute.push({ x: q.x + rnd(-0.8, 0.8), z: q.z + rnd(-0.8, 0.8), t: 0 });
  }
  let blitz = null, tEinschlag = 0;
  function einschlag(x, y, z) {   // eine Kugel reißt ein Stück aus der Wand (wird wie jeder Schaden repariert)
    rauch(x, y, z, 2, 0.14); for (let i = 0; i < 4; i++) splitter(x, y, z, [0.6, 0.57, 0.52]); if (R.time - tEinschlag < 0.25) return;
    let ort = null; for (const o of orte.values()) if (Math.hypot(o.x - x, o.z - z) < 4) ort = o;
    if (!ort && orte.size >= 10) return;
    const { getroffen, weg } = bruch.schlag(x, y, z, 0.45, (t) => !KIPPT.test(t.k)); if (!getroffen.length) return; tEinschlag = R.time;
    if (!ort) { ort = { x, z, y: Math.max(G() + 0.1, X.boden(x, z, y + 0.3)), teile: [], truemmer: [], scherben: 0, crew: null, id: R.time + Math.random() }; orte.set(ort.id, ort); }
    for (const t of getroffen) if (!teilDa.has(t)) { teilDa.set(t, { ort }); ort.teile.push(t); }
    for (const [a, b, c, r, g, bl] of weg.slice(0, 8)) brocken.push({ x: a, y: b, z: c, vx: rnd(-2, 2), vy: rnd(1, 4), vz: rnd(-2, 2), s: rnd(0.08, 0.15), c: [r, g, bl], rot: rnd(0, 6), t: 0, ort });
    if (ort.crew === 'fertig') ort.crew = null;
  }
  function gewehr(dt) {
    const p = P(); tSchuss -= dt; for (const l of [spuren, gefallene, beute]) for (const e of [...l]) if ((e.t += dt) > (l === spuren ? 0.08 : l === gefallene ? 12 : 90)) l.splice(l.indexOf(e), 1);
    for (const e of gefallene) { e.v.t += dt; if (!flieg(e.v, dt)) e.v.pose = 'liegt'; } zeugSim(dt);
    const frei2 = !(p.u || p.zug || p.auto || p.bus || p.raumK || p.sitzt || p.weg);
    if (p.rueck) p.rueck = Math.max(0, p.rueck - dt * 8);
    if (frei2) for (const b of [...beute]) if (Math.hypot(b.x - p.x, b.z - p.z) < 1.3) { beute.splice(beute.indexOf(b), 1); p.ammo = Math.min(120, (p.ammo || 0) + 30); X.ton(520, 0.1, 'square', 0.1, 0, 780); X.toast('Sturmgewehr eingesammelt! Halte „Feuern“ oder die Taste G.', 'news'); }
    if (p.ammo > 0 && frei2) { if (!p.pose || p.pose === 'waffe' || p.pose === 'anlegen') p.pose = feuert ? 'anlegen' : 'waffe'; } else { feuert = false; if (p.pose === 'waffe' || p.pose === 'anlegen') p.pose = null; }
    if (!feuert || !(p.ammo > 0) || tSchuss > 0) return;
    tSchuss = 0.14; p.ammo--; p.yaw = p.gier; p.rueck = 1; p.nick = cl(p.nick - 0.014, -1, 1.2); p.vx -= Math.sin(p.gier) * 0.6; p.vz -= Math.cos(p.gier) * 0.6; R.shake = Math.max(R.shake, 0.08); X.ton(170, 0.07, 'square', 0.14, 0, 60);
    const von = [p.x + Math.sin(p.gier) * 0.95 - Math.cos(p.gier) * 0.34, p.y + 1.4, p.z + Math.cos(p.gier) * 0.95 + Math.sin(p.gier) * 0.34];   // an der Mündung, rechts neben der Figur
    let ziel = null, m = 35; for (const q of soldaten) { const d = dist(q, p); if (d < m && !q.hid && Math.abs(wi(Math.atan2(q.x - p.x, q.z - p.z) - p.gier)) < 0.09 + 0.45 / Math.max(1, d) && frei(von, [q.x, G() + 1.3, q.z])) { ziel = q; m = d; } }   // nur auf Uniformierte, nie auf Zivilisten
    let nach; if (ziel) { nach = [ziel.x, G() + 1.3, ziel.z]; ziel.leben -= ziel.panzer ? 17 : 34; zorn(); if (ziel.leben <= 0) faellt(ziel); }
    else { const dy = -Math.sin(p.nick); nach = von; for (let d = 0.4; d <= 26; d += 0.4) { const n = [von[0] + Math.sin(p.gier) * d, von[1] + dy * d, von[2] + Math.cos(p.gier) * d]; if (n[1] < G() + 0.12) break; if (X.strahl(nach, n, 0) < 1) { einschlag(n[0], n[1], n[2]); nach = n; break; } nach = n; } }
    spuren.push({ von, nach, t: 0 }); blitz = { x: von[0], y: von[1], z: von[2], w: p.gier, t: R.time }; rauch(von[0], von[1] - 0.2, von[2], 1, 0.08);
  }
  const gewehrBild = (box, x, y, z, w) => { const s = Math.sin(w), c = Math.cos(w), t = (v, h, sx, sy, sz, f) => box(x + s * v, y + h, z + c * v, sx, sy, sz, ...f, 0, w); const M = [0.16, 0.17, 0.19], H = [0.45, 0.29, 0.16];
    t(0, 0, 0.09, 0.13, 0.42, M); t(0.36, 0.02, 0.05, 0.05, 0.32, M); t(0.19, -0.01, 0.1, 0.09, 0.14, H); t(-0.3, -0.03, 0.07, 0.11, 0.2, H); t(0.06, -0.14, 0.06, 0.18, 0.09, M); t(-0.11, -0.11, 0.06, 0.11, 0.06, H); t(0.5, 0.07, 0.03, 0.06, 0.03, M); };

  function lass(h) {   // Helfer wieder in den Alltag entlassen
    const q = h.q; if (h.soldat) { q.hilft = false; q.neu = 0; q.pose = null; return; }
    q.pose = null; if (h.ped) fluecht.push({ p: q, ph: 'heim', weg: [h.von], tuer: null, warte: 0 }); else if (h.akteur) { q.hid = false; [q.x, q.z] = h.von; h.akteur.hid = false; }
  }
  function gesund(o) {
    for (const h of o.helfer) lass(h); const q = o.orig; q.opferVon = null; verletzte.splice(verletzte.indexOf(o), 1);
    if (o.soldat) { Object.assign(q, { x: o.v.x, z: o.v.z, neu: 0, pose: null, flug: null, plat: false, gy: 0.1, hat: o.v.hat, acc: o.v.acc }); if (jagd || F.stufe) soldaten.push(q); return; }
    q.hid = false; if (CITY.peds.includes(q)) { q.x = o.v.x; q.z = o.v.z; q.pose = null; fluecht.push({ p: q, ph: 'heim', weg: [o.von], tuer: null, warte: 0 }); }
  }
  function verletzteSim(dt) {
    for (const o of [...verletzte]) {
      const v = o.v; o.t += dt; v.t = o.t; if (flieg(v, dt)) { if (!o.soldat) o.orig.hid = true; continue; } v.pose = 'liegt'; if (!o.soldat) o.orig.hid = true;
      if ((o.ruf -= dt) <= 0) { o.ruf = rnd(2, 3.5); say(v, pick(v.ab.bein !== undefined ? RUF_B : RUF_A), 3); }
      // wer in die Nähe kommt, würfelt genau einmal: Zivilisten helfen zu 5 %, Beamte zu 90 %
      if (o.helfer.length < 2 && o.t > 1) {
        for (const q of [...soldaten, ...CITY.peds]) {
          if (o.helfer.length >= 2) break; if (q.hid || q.hilft || q.opferVon || q === o.orig || o.wurf.has(q) || Math.hypot(q.x - v.x, q.z - v.z) > 20) continue; o.wurf.add(q);
          const beamt = soldaten.includes(q), amt = beamt || !!q.uni; if (Math.random() >= (amt ? 0.9 : 0.05)) continue;
          if (beamt) { if (q.flug) continue; q.hilft = true; o.helfer.push({ q, soldat: true }); } else { q.flieht = true; q.chat = null; q.sub = null; fluecht = fluecht.filter((e) => e.p !== q); o.helfer.push({ q, ped: true, von: [q.x, q.z] }); }
          say(q, amt ? 'Sanitäter hier! Ich komme!' : 'Ich helfe dir!', 3);
        }
      }
      let da = 0; for (let i = 0; i < o.helfer.length; i++) { const q = o.helfer[i].q, x = v.x + (i ? -0.8 : 0.8), z = v.z + 0.3; if (Math.hypot(q.x - x, q.z - z) < 0.7) { q.v = 0; q.pose = 'hockt'; q.yaw = Math.atan2(v.x - q.x, v.z - q.z); q.t = (q.t || 0) + dt; da++; } else { q.pose = 'run'; geh(q, x, z, 3, dt); } }
      if (da) { o.hilfe += dt * da; if (Math.random() < dt * 0.4) say(o.helfer[0].q, pick(['Halt durch!', 'Ganz ruhig, ich bin da.', 'Gleich geht es wieder.']), 2); }
      if (o.hilfe >= 8) { say(v, 'Danke …', 3); gesund(o); } else if (o.t > 60) { X.toast('Der Rettungsdienst hat einen Verletzten abgeholt.', 'news'); gesund(o); }
    }
  }

  // ---------- Rohbombe ----------
  function werfen() {
    const p = P(); if (!p || p.u || p.zug || p.auto || p.bus || tBombe > 0 || bomben.length >= 3 || p.raumK) return;
    tBombe = 1.4; const s = Math.sin(p.gier), k = Math.cos(p.gier), up = cl(-p.nick, -0.3, 0.8);
    bomben.push({ x: p.x + s * 0.5, y: p.y + 1.4, z: p.z + k * 0.5, vx: s * 9 + p.vx, vy: 4.5 + up * 7, vz: k * 9 + p.vz, t: 0 }); p.yaw = p.gier; X.ton(420, 0.12, 'triangle', 0.08, 0, 180);
  }
  let booms = [];
  function boomBild(box) {
    for (const e of booms) {
      const t = e.t;
      if (t < 0.85) { const r = 3.1 * (1 - Math.pow(1 - cl(t / 0.45), 3)), c = t < 0.12 ? [1, 0.97, 0.8] : t < 0.28 ? [1, 0.82, 0.25] : t < 0.5 ? [1, 0.48, 0.08] : [0.75, 0.2, 0.05], g = 0.72 * (1 - cl((t - 0.35) / 0.5));
        for (const [dx, dy, dz, f, ro] of e.k) { const sz = g * (0.55 + f * 0.55); if (sz > 0.05) box(e.x + dx * r * f, e.y + 0.4 + dy * r * f + t * 1.2, e.z + dz * r * f, sz, sz, sz, ...c, t < 0.6 ? 1 : 0.4, ro + t * 3); }
        if (t < 0.18) box(e.x, e.y + 0.8, e.z, 2.2 * (1 - t / 0.18), 2.2 * (1 - t / 0.18), 2.2 * (1 - t / 0.18), 1, 1, 0.92, 1, 0.8); }
      if (t < 0.5) { const r = 0.6 + t * 16, sz = 0.34 * (1 - t / 0.5); for (let i = 0; i < 40; i++) { const w = i * 0.157; box(e.x + Math.sin(w) * r, e.y + 0.1, e.z + Math.cos(w) * r, sz * 1.4, sz, sz * 1.4, 0.93, 0.9, 0.82, 0.5, w); } }
      if (t > 0.35) for (let i = 0; i < 16; i++) { const [dx, , dz, f, ro] = e.k[i], u = t - 0.35 - i * 0.05; if (u < 0 || u > 1.9) continue; const sz = (0.25 + u * 0.35) * (1 - cl((u - 1.1) / 0.8)); if (sz > 0.05) box(e.x + dx * (0.5 + u * 0.7) * f, e.y + 0.6 + u * (1.4 + f), e.z + dz * (0.5 + u * 0.7) * f, sz, sz, sz, 0.2 + i * 0.012, 0.19 + i * 0.012, 0.18 + i * 0.012, 0, ro + u); }
    }
  }
  function knall(b) {
    const { x, y, z } = b; kaputt(x, y, z); treffe(x, z);
    booms.push({ x, y, z, t: 0, k: Array.from({ length: 42 }, () => { const w = rnd(0, 6.283), h = rnd(-0.15, 1), q = Math.sqrt(1 - h * h); return [Math.sin(w) * q, h, Math.cos(w) * q, rnd(0.55, 1.15), rnd(0, 6)]; }) });
    for (let i = 0; i < 26; i++) { const w = rnd(0, 6.283), v = rnd(4, 13); X.part({ k: 1, x, y: y + 0.4, z, vx: Math.sin(w) * v, vy: rnd(3, 12), vz: Math.cos(w) * v, s: rnd(0.07, 0.15), c: [1, rnd(0.55, 0.9), 0.2], e: 1, life: rnd(0.5, 1.1), t: 0, rot: rnd(0, 6), rs: 6 }); }
    X.ton(78, 0.55, 'sawtooth', 0.26, 0, 28); X.ton(210, 0.22, 'square', 0.1, 0, 40); X.ton(46, 0.8, 'sine', 0.3, 0, 24);
    const p = P(), d = Math.hypot(p.x - x, p.z - z); R.shake = Math.max(R.shake, cl(1.1 - d / 22));
    X.alarm(x, z, 3, 'roh');
    for (const q of CITY.peds) if (!q.hid && !q.fest && !q.flieht && Math.hypot(q.x - x, q.z - z) < 15) X.schreck(q, { x, z });
    F.heat = Math.max(F.heat, Math.min(9, F.heat + 1)); F.ruhe = 0; abzug = false;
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
  const versteckt = (p) => !!(p.u || p.zug || p.raumK);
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
      if (c.leute > 0 && !c.T && (d < 13 || c.t > 30) && milZahl() < 12) { c.halt = true; while (c.leute > 0 && milZahl() < 12) { c.leute--; const s = Math.cos(c.yaw), k = Math.sin(c.yaw), q = (c.leute % 2 ? 1 : -1) * 1.7; if (c.art === 'truck') soldat(c.x + s * q + rnd(-0.4, 0.4), c.z - k * q + rnd(-0.4, 0.4), true); else beamter(c.x + s * q, c.z - k * q); } }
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
  const milZahl = () => soldaten.filter((s) => !s.polizei).length;   // Polizisten belegen keine Soldaten-Plätze
  function soldat(x, z, militaer) {
    const s = X.newLook(); Object.assign(s, { x, z, gy: 0.1, yaw: 0, v: 0, ph: rnd(0, 6), pose: null, sub: null, re: null, hid: false, t: 0, lat: 0.3, body: 'p_torso_broad', hair: null, hat: militaer ? 'p_helm_fin' : 'p_muetze_fin', acc: ['p_einsatz'], panzer: !!militaer, leben: 100, bag: false, h: 1.04, w: 1.05, tint: militaer ? [[0.24, 0.34, 0.18], [0.18, 0.22, 0.14], [0.9, 0.72, 0.6], [0.2, 0.14, 0.1]] : [[0.13, 0.22, 0.45], [0.1, 0.12, 0.2], [0.9, 0.72, 0.6], [0.2, 0.14, 0.1]], weg: [], neu: 0, fest: 0, vers: rnd(-1.6, 1.6), sp: rnd(4.3, 4.9) }); soldaten.push(s);
  }
  function route(von, nach) {   // direkt, wenn die Bahn frei ist – sonst über die Kreuzungen (die Häuser stehen nie auf der Straße)
    const y = G() + 1; if (frei([von.x, y, von.z], [nach.x, y, nach.z])) return [[nach.x, nach.z]];
    const N = CITY.net.nodes, nah = (q) => N.reduce((a, b) => (Math.hypot(b.x - q.x, b.z - q.z) < Math.hypot(a.x - q.x, a.z - q.z) ? b : a)), A = nah(von), B = nah(nach);
    let i = Math.floor(A.id / 4), j = A.id % 4; const bi = Math.floor(B.id / 4), bj = B.id % 4, L = [[A.x, A.z]]; while (i !== bi) { i += Math.sign(bi - i); L.push([N[i * 4 + j].x, N[i * 4 + j].z]); } while (j !== bj) { j += Math.sign(bj - j); L.push([N[i * 4 + j].x, N[i * 4 + j].z]); } L.push([nach.x, nach.z]); if (L.length > 1 && Math.hypot(L[1][0] - von.x, L[1][1] - von.z) < Math.hypot(L[1][0] - L[0][0], L[1][1] - L[0][1])) L.shift(); return L;   // schon auf dem Weg: nicht zur letzten Kreuzung zurückpendeln
  }
  function geh(q, x, z, sp, dt) {   // ein Schritt Richtung Ziel, Wände schieben ab; hängt jemand fest, weicht er seitlich aus
    const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d < 0.25) { q.v = 0; return true; }
    let w = Math.atan2(dx, dz); if (q.quer > 0) { q.quer -= dt; w += q.seite * 1.5; }
    const s = Math.min(d, sp * dt), x0 = q.x, z0 = q.z; q.x += Math.sin(w) * s; q.z += Math.cos(w) * s; X.schiebe(q, 0.25, G() + 0.6, G() + 1.6); q.yaw += wi(w - q.yaw) * Math.min(1, dt * 10); q.v = sp; q.ph += sp * 3.2 * dt;
    q.klemm = Math.hypot(q.x - x0, q.z - z0) < s * 0.35 ? (q.klemm || 0) + dt : 0; if (q.klemm > 0.6) { q.klemm = 0; q.quer = 0.7; q.seite = Math.random() < 0.5 ? -1 : 1; } return false;
  }
  function soldatSim(s, dt) {
    if (s.hilft || flieg(s, dt)) return; s.t += dt; s.neu -= dt; const p = P();
    if (abzug && !(s.polizei && jagd)) { if (s.neu <= 0) { s.neu = 99; const a = Math.atan2(s.x - p.x, s.z - p.z); s.weg = [[s.x + Math.sin(a) * 30, s.z + Math.cos(a) * 30]]; s.t = 0; } if (s.weg.length) geh(s, ...s.weg[0], 2.4, dt); if (s.t > 7 || (s.t > 2 && dist(s, p) > 28)) soldaten.splice(soldaten.indexOf(s), 1); return; }
    const sehe = R.time - (s.blick || 0) > 0.3 ? (s.blick = R.time, s.sehe = sieht(s.x, G() + 1.6, s.z, 24)) : s.sehe;
    if (sehe && !versteckt(p)) { melde(p.x, p.z, 'Trupp'); if (R.time - tFunk > 6) { tFunk = R.time; say(s, pick(['Zentrale, Sichtkontakt!', 'Stehen bleiben!', 'Er läuft hier lang!']), 2); } }
    const ziel = sehe ? { x: p.x, z: p.z } : { x: F.funk.x + s.vers * 2.5, z: F.funk.z + s.vers };
    if (s.neu <= 0) { s.neu = sehe ? 0.35 : 1.6; s.weg = route(s, ziel); }
    if (!s.weg.length) { s.v = 0; s.yaw += dt * 1.4 * (s.vers > 0 ? 1 : -1); s.pose = null; } else if (geh(s, ...s.weg[0], s.sp, dt)) s.weg.shift();
    for (const o of soldaten) if (o !== s && dist(o, s) < 0.7) { const d = dist(o, s) || 1; s.x += (s.x - o.x) / d * dt * 2; s.z += (s.z - o.z) / d * dt * 2; }
  }
  // ---------- Die ganze Polizei der Stadt: Streifenwagen aus dem Verkehr und Beamte zu Fuß jagen den Spieler, auch ohne Fahndungsstufe ----------
  let jagd = false, schonen = 5, neu = true, tPol = 0, tWeg = 0, leihen = [], beamte = [];   // leihen: Wagen aus dem Verkehr · beamte: versteckte Originalfiguren
  function beamter(x, z, quelle) {
    soldat(x, z, false); const s = soldaten[soldaten.length - 1]; s.polizei = true; s.sp = rnd(4.5, 5.1);
    if (quelle) { for (const k of ['tint', 'h', 'w', 'hat', 'body', 'acc']) if (quelle[k] !== undefined) s[k] = quelle[k]; s.quelle = quelle; beamte.push(quelle); quelle.hid = true; }
    return s;
  }
  function uebernimm(c) {   // Streifenwagen verlässt seine Spur und fährt frei
    const alt = { c, e: c.e, d: c.d, v: c.v };
    if (c.e) c.e.cars = c.e.cars.filter((q) => q !== c); for (const n of CITY.net.nodes) n.res = n.res.filter((r) => r.c !== c);
    CITY.cars = CITY.cars.filter((q) => q !== c); c.T = null; c.mil = true; c.blau = true; c.leer = false; c.hetz = { weg: [], neu: 0, leute: 2, ramm: 0, zurueck: 0 }; CITY.jagd.push(c); leihen.push(alt);
  }
  function gibZurueck() {
    for (const { c, e, d } of leihen) { CITY.jagd = CITY.jagd.filter((q) => q !== c); c.mil = false; c.blau = false; c.hetz = null; if (!e || CITY.cars.includes(c)) continue; const [x, z] = e.pos(d); Object.assign(c, { e, d, x, z, T: null, v: 0, next: null, hook: null, halt: null, geparkt: false, wahl: null, folgt: null, yaw: Math.atan2(e.dx, e.dz) }); const arme = Object.values(e.b.arms).filter((q) => q.b !== e.a); c.next = pick(arme.length ? arme : Object.values(e.b.arms)); e.cars.push(c); CITY.cars.push(c); }
    leihen = [];
  }
  function jagdAn() {
    jagd = true; tWeg = 0; const p = P(); melde(p.x, p.z, 'Zentrale');
    X.toast('Polizeifunk: „Alle Einheiten – zugreifen!“', 'news'); X.ton(660, 0.25, 'square', 0.08); X.ton(495, 0.3, 'square', 0.08, 0.28); X.ton(660, 0.25, 'square', 0.08, 0.6);
  }
  function jagdEnde(mitWagen) {
    jagd = false; wut = false; for (const o of verletzte) o.helfer = o.helfer.filter((h) => !h.soldat); if (mitWagen) gibZurueck(); else leihen = [];
    for (const q of beamte) q.hid = false; beamte = []; soldaten = soldaten.filter((s) => !s.polizei); if (mitWagen) for (const c of [...autos]) if (c.polizei) autoWeg(c);
  }
  const akteure = () => X.akteure().filter((q) => (wut ? q.uni : q.uni === 'pol') && !q.dead && !q.opferVon);   // nach Verletzten zählt jede Uniform
  function polizeiSim(dt) {
    const p = P(); schonen -= dt; for (const q of beamte) q.hid = true;
    if (!jagd) {
      if (schonen > 0 || versteckt(p)) return;
      if ((tPol -= dt) > 0) return; tPol = 0.4;
      // Beim Betreten weiß die Zentrale sofort Bescheid, danach reicht ein Blick einer Streife
      if (neu || akteure().some((q) => !q.hid && sieht(q.x, G() + 1.6, q.z, 24)) || CITY.cars.some((c) => c.k === 'car_police' && sieht(c.x, G() + 1.8, c.z, 32))) { neu = false; jagdAn(); }
      return;
    }
    tWeg = R.time - F.funk.t < 4 ? 0 : tWeg + dt;
    if (tWeg > 30 && !F.stufe) { jagdEnde(true); schonen = 12; X.toast('Du hast die Polizei abgeschüttelt. Vorerst.', 'news'); return; }
    if ((tPol -= dt) > 0) return; tPol = 1.2;
    for (const q of akteure()) if (!q.hid && !beamte.includes(q) && soldaten.filter((s) => s.polizei).length < (wut ? 14 : 8)) beamter(q.x, q.z, q);
    for (const c of CITY.cars.filter((q) => q.k === 'car_police' && !q.mil && !q.T)) if (leihen.length < 4) uebernimm(c);
    const wagen = leihen.length + autos.filter((c) => c.polizei).length;
    if (wagen < 3) { const c = fahrzeug('streife'); if (c) c.polizei = true; }
    if (autos.some((c) => c.polizei) || leihen.length) for (const c of [...autos, ...leihen.map((q) => q.c)]) if (c.blau && dist(c, p) < 40) { const v = 0.04 * cl(1 - dist(c, p) / 40); X.ton(660, 0.5, 'square', v); X.ton(495, 0.5, 'square', v, 0.55); break; }
  }
  function hetzSim(c, dt) {   // frei fahrender Streifenwagen: hinterher, notfalls rammen, dann steigen die Beamten aus
    const p = P(), h = c.hetz, d = dist(c, p); h.neu -= dt; h.ramm -= dt;
    const sehe = sieht(c.x, G() + 1.8, c.z, 34); if (sehe && R.time - (c.gesehen || 0) > 0.6) { c.gesehen = R.time; melde(p.x, p.z, 'Streife'); }
    if (h.neu <= 0) { h.neu = sehe ? 0.3 : 1.5; h.weg = route(c, sehe ? p : F.funk); }
    const ziel = h.weg[0]; let soll = 0;
    if (ziel) { const zx = ziel[0] - c.x, zz = ziel[1] - c.z; if (Math.hypot(zx, zz) < 2.5 && h.weg.length > 1) h.weg.shift(); const w = wi(Math.atan2(zx, zz) - c.yaw); soll = Math.hypot(zx, zz) < 2 ? 0 : Math.abs(w) > 1.2 ? 2.5 : 8.5; if (h.zurueck <= 0) c.yaw += cl(w, -2.6 * dt, 2.6 * dt); }
    if (h.zurueck > 0) { h.zurueck -= dt; soll = -3; c.yaw += dt * 1.6; }
    c.v += cl(soll - c.v, -12 * dt, 6 * dt); const s = Math.sin(c.yaw), k = Math.cos(c.yaw), x0 = c.x, z0 = c.z; c.x += s * c.v * dt; c.z += k * c.v * dt;
    const nase = { x: c.x + s * 1.3, z: c.z + k * 1.3 }, n0 = nase.x, n1 = nase.z; X.schiebe(nase, 0.9, G() + 0.5, G() + 1.5); c.x += nase.x - n0; c.z += nase.z - n1;
    h.klemm = Math.abs(c.v) > 1.5 && Math.hypot(c.x - x0, c.z - z0) < Math.abs(c.v) * dt * 0.3 ? (h.klemm || 0) + dt : 0; if (h.klemm > 0.5) { h.klemm = 0; h.zurueck = 1; }
    if (!versteckt(p) && !p.auto && d < 2.2 && c.v > 3 && h.ramm <= 0 && Math.abs(p.y - G()) < 1.5) { h.ramm = 2.5; schaden(28, c.x, c.z, 9, 'Vom Streifenwagen erwischt!'); c.v *= 0.2; }
    if (h.leute > 0 && sehe && d < 9 && Math.abs(c.v) < 4 && soldaten.filter((q) => q.polizei).length < 8) { h.leute--; const q = h.leute ? 1.7 : -1.7; beamter(c.x + k * q, c.z - s * q); }
  }
  function schaden(n, vx, vz, stoss, text) {
    const p = P(); if (!p || p.weg) return; p.hp -= n; p.schmerz = R.time; const a = Math.atan2(p.x - vx, p.z - vz); if (!p.auto) { p.vx = Math.sin(a) * stoss; p.vz = Math.cos(a) * stoss; if (stoss > 6 && !p.luft) { p.vy = 3.5; p.luft = true; } }
    R.shake = Math.max(R.shake, 0.25 + n / 80); X.ton(120, 0.14, 'square', 0.16, 0, 50); if (text) X.toast(text, 'news');
    if (p.hp <= 0) festnahme();
  }
  function angriff(dt) {
    const p = P(); if (abzug && !jagd) return;
    for (const s of soldaten) {
      if (s.hilft || s.flug) continue; s.hieb = (s.hieb || 0) - dt; s.taser = (s.taser === undefined ? rnd(2, 5) : s.taser) - dt; if (s.hieb > 0.7) s.pose = 'hammer';
      if (versteckt(p) || (abzug && !s.polizei)) continue; const d = dist(s, p); if (Math.abs(p.y - G()) > 1.8) continue;
      if (d < 1.35 && s.hieb <= 0 && (!p.auto || Math.abs(p.auto.v) < 1.5)) { s.hieb = 1.1; s.yaw = Math.atan2(p.x - s.x, p.z - s.z); schaden(12, s.x, s.z, 4.5); if (R.time - tFunk > 3) { tFunk = R.time; say(s, pick(['Auf den Boden!', 'Hab ich dich!', 'Keine Bewegung!']), 2); } }
      else if (s.sehe && d > 3 && d < 12 && s.taser <= 0 && !p.auto) { s.taser = rnd(4, 7); const von = [s.x, G() + 1.5, s.z], nach = [p.x + p.vx * 0.25, p.y + 1, p.z + p.vz * 0.25]; if (frei(von, nach)) { schuesse.push({ von, nach, t: 0, d: 0.38, taser: true }); X.ton(900, 0.12, 'sawtooth', 0.06, 0, 400); say(s, 'Taser!', 1); } }
    }
    if (p.hp < 100 && R.time - (p.schmerz || 0) > 5) p.hp = Math.min(100, p.hp + 9 * dt);
  }
  function festnahme() {
    const p = P(); X.toast('Festgenommen! Nach einer ernsten Belehrung darfst du wieder gehen.', 'news'); ruhig(); jagdEnde(true); p.ammo = 0; feuert = false; schonen = 10; neu = true; schuesse = []; X.heim(); p.hp = 100; p.benommen = 0;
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
    if ((tHeli -= dt) <= 0) { tHeli = 0.11; const l = cl(1 - Math.hypot(p.x - h.x, p.z - h.z) / 50); if (l > 0.05 && !p.u && !p.zug) X.ton(72, 0.07, 'square', 0.05 * l, 0, 46); }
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

  // ---------- Was kann man hier tun? ----------
  function angebot() {
    const p = P(); if (!p) return null;
    if (p.u || p.zug) return null;
    if (p.auto || p.bus || p.sitzt || p.weg) return null;
    for (const q of kaesten()) if (Math.hypot(q.x - p.x, q.z - p.z) < 1.5) return (q.zu || 0) > R.time && F.stufe ? { t: `${q.art.n}: Kasten ist voll`, f: () => {} } : { t: `${q.art.n}: ${q.k === 'b_fin' ? (F.stufe ? 'Selbstanzeige einwerfen' : 'Steuererklärung einwerfen') : q.k === 'b_bau' ? 'Schaden melden' : 'Brief einwerfen'}`, f: () => einwerfen(q) };
    if (zu() && p.raumK === 'shop') return { t: 'Laden wegen Einsatz geschlossen', f: () => {} };
    return null;
  }

  // ---------- Takt ----------
  function hud() {
    if (!el) { el = document.createElement('div'); el.className = 'eb-fahnd'; el.style.cssText = 'position:absolute;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 64px);display:flex;flex-direction:column;align-items:flex-end;gap:6px;z-index:6;pointer-events:none;font-weight:700;text-align:center'; el.st = document.createElement('div'); el.st.style.cssText = 'background:rgba(20,22,30,.72);color:#fff;border-radius:12px;padding:4px 12px;font-size:13px;white-space:nowrap'; el.btn = document.createElement('button'); el.btn.type = 'button'; el.btn.textContent = '💣 Rohbombe'; el.btn.style.cssText = 'pointer-events:auto;border:0;border-radius:12px;padding:8px 14px;font:inherit;font-size:14px;background:#c0392b;color:#fff'; el.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); werfen(); }); el.feuer = document.createElement('button'); el.feuer.type = 'button'; el.feuer.style.cssText = 'pointer-events:auto;border:0;border-radius:12px;padding:10px 18px;font:inherit;font-size:15px;background:#2c3e50;color:#fff;touch-action:none;user-select:none;-webkit-user-select:none'; el.feuer.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); feuert = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.feuer.addEventListener(n, () => { feuert = false; }); el.hp = document.createElement('div'); el.hp.style.cssText = 'width:130px;height:10px;border-radius:6px;background:rgba(20,22,30,.72);overflow:hidden'; el.bar = document.createElement('div'); el.bar.style.cssText = 'height:100%;background:#2ecc71'; el.hp.append(el.bar); el.append(el.st, el.hp, el.btn); X.root.append(el); }
    const p = P(), s = F.stufe ? `${'★'.repeat(F.stufe)}${'☆'.repeat(3 - F.stufe)} ${F.ungesehen > 14 ? 'Sie suchen dich' : 'Du wirst verfolgt'}` : jagd ? '🚓 Die Polizei jagt dich' : arbeiter.length || orte.size ? `🚧 ${orte.size} Baustelle(n)` : '';
    el.hp.style.display = jagd || F.stufe || p.hp < 100 ? '' : 'none'; el.bar.style.width = `${Math.max(0, p.hp)}%`; el.bar.style.background = p.hp > 55 ? '#2ecc71' : p.hp > 25 ? '#f39c12' : '#e74c3c';
    el.feuer.style.display = p.ammo > 0 && !(p.u || p.zug || p.auto || p.bus || p.raumK) ? '' : 'none'; const ft = `🔫 Feuern (${p.ammo || 0})`; if (el.feuer.textContent !== ft) el.feuer.textContent = ft; if (el.feuer.parentNode !== el) el.appendChild(el.feuer);
    if (el.st.textContent !== s) el.st.textContent = s; el.st.style.display = s ? '' : 'none'; el.btn.style.display = p.u || p.zug || p.auto || p.bus || p.raumK ? 'none' : ''; el.btn.style.opacity = tBombe > 0 ? '0.5' : '1';
  }
  function sim(dt) {
    const p = P(); if (!p) return;
    if (teileMarke !== CITY.teile) { teileMarke = CITY.teile; orte = new Map(); teilDa.clear(); bruch.vergiss(); brocken = []; jagdEnde(false); verletzte = []; beute = []; gefallene = []; spuren = []; zeug = []; blitz = null; booms = []; umgeworfen = []; p.ammo = 0; p.hp = 100; schonen = 5; arbeiter = []; fluecht = []; autos = []; soldaten = []; sperren = []; heli = null; F.heat = F.stufe = 0; }   // Stadt neu gebaut: alles ist wieder heil
    hud(); tBombe -= dt; if (p.hp === undefined) p.hp = 100;
    for (const b of [...bomben]) { b.t += dt; b.vy -= 17 * dt; const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt; if (X.strahl([b.x, b.y, b.z], [nx, ny, nz], 0) < 1) { b.vx *= -0.3; b.vz *= -0.3; b.vy *= 0.4; } else { b.x = nx; b.z = nz; b.y = ny; } const g = X.boden(b.x, b.z, b.y + 0.2) + 0.18; if (b.y < g) { b.y = g; b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.35 : 0; b.vx *= 0.6; b.vz *= 0.6; } if (Math.random() < dt * 20) splitter(b.x, b.y + 0.25, b.z, [1, 0.7, 0.2]); if (b.t > 1.7) { bomben.splice(bomben.indexOf(b), 1); knall(b); } }
    F.ruhe += dt;
    if (p.u && !warUnten && F.stufe && R.time - F.funk.t < 3) X.toast('Funk: „Zielperson geht in die U-Bahn!“', 'news'); warUnten = !!(p.u || p.zug);
    if (F.stufe) {
      F.ruhe = 0; F.ungesehen = R.time - F.funk.t < 3 && F.funk.wer !== 'Anwohner' ? 0 : F.ungesehen + dt;
      if (F.ungesehen > 26 && !p.zug) { if ((tAbbau += dt) > 8) { tAbbau = 0; F.stufe--; F.heat = STUFE_AB[F.stufe]; if (!F.stufe) { ruhig(); X.toast('Die Fahndung wird eingestellt. Langsam wird es wieder ruhig.', 'news'); } } } else tAbbau = 0;
    }
    if (F.stufe) {
      const n = (a) => autos.filter((c) => c.art === a).length;
      if ((tSirene -= dt) <= 0) { tSirene = 2.5; if (F.stufe >= 2 && !n('truck') && milZahl() < 4) fahrzeug('truck'); if (F.stufe >= 3 && n('panzer') < 2) fahrzeug('panzer'); for (const c of autos) if (c.blau && dist(c, p) < 40) { const v = 0.04 * cl(1 - dist(c, p) / 40); X.ton(660, 0.5, 'square', v); X.ton(495, 0.5, 'square', v, 0.55); break; } }
      if (F.stufe >= 2 && !heli) { heli = { x: F.funk.x - 45, z: F.funk.z - 30, y: 30, vx: 6, vz: 4, yaw: 0, rot: 0, nick: 0, meld: 1, lx: F.funk.x, lz: F.funk.z }; }
      if (F.stufe >= 2 && (tSperre -= dt) <= 0) { tSperre = 11; if (sperren.length < F.stufe - 1) sperre(); }
      if (F.stufe >= 2 && (tFlucht -= dt) <= 0) { tFlucht = 1.5; for (const q of [...autos, ...soldaten]) flucht(q.x, q.z, 10); }
    }
    polizeiSim(dt); for (const q of leihen) hetzSim(q.c, dt);
    for (const c of [...autos]) if (c.polizei && jagd) c.t = Math.min(c.t, 25);
    for (const c of [...autos]) autoSim(c, dt); for (const s of [...soldaten]) soldatSim(s, dt); if (heli) heliSim(dt); for (const s of [...sperren]) if ((s.t -= dt) <= 0) sperreWeg(s);
    for (const q of [...schuesse]) if ((q.t += dt) >= q.d) { schuesse.splice(schuesse.indexOf(q), 1); const [x, y, z] = q.nach; rauch(x, y, z, 8, 0.28); X.ton(160, 0.2, 'square', 0.08, 0, 60); if (Math.hypot(p.x - x, p.z - z) < (q.taser ? 0.9 : 1.8) && !versteckt(p)) { p.benommen = q.taser ? 0.9 : 1.6; p.vx *= 0.2; p.vz *= 0.2; schaden(q.taser ? 8 : 18, q.von[0], q.von[2], 0, q.taser ? 'Taser! Du bist kurz gelähmt.' : 'Blendgranate! Du bist kurz benommen.'); if (!schuesse.length) break; } }
    if (p.benommen > 0) { p.benommen -= dt; p.vx *= 1 - Math.min(1, dt * 6); p.vz *= 1 - Math.min(1, dt * 6); }
    angriff(dt); verletzteSim(dt); gewehr(dt); umSim(dt); for (const e of [...booms]) if ((e.t += dt) > 3.2) booms.splice(booms.indexOf(e), 1); brockenSim(dt); fluchtSim(dt); bauSim(dt);
    for (const q of teilDa.values()) if (q.kipp) q.kipp.w += (q.kipp.ziel - q.kipp.w) * Math.min(1, dt * 4);
    for (const q of kaesten()) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (!p.auto && !p.u && !p.zug && d < 0.5 && d > 1e-3) { p.x = q.x + (p.x - q.x) / d * 0.5; p.z = q.z + (p.z - q.z) / d * 0.5; } }
  }
  function aus() {   // Modus verlassen: alles restlos zurücksetzen
    for (const o of [...umgeworfen]) aufstehen(o); booms = []; for (const o of [...verletzte]) gesund(o); for (const e of fluecht) if (e.ph === 'heim' && e.weg.length) [e.p.x, e.p.z] = e.weg[e.weg.length - 1];
    beute = []; gefallene = []; spuren = []; zeug = []; blitz = null; feuert = false; if (P()) { P().ammo = 0; if (P().pose === 'waffe' || P().pose === 'anlegen') P().pose = null; }
    jagdEnde(true); brocken = []; schonen = 5; neu = true;
    if (teileMarke === CITY.teile && CITY.st) for (const t of [...teilDa.keys()]) heile(t);
    for (const c of [...autos]) autoWeg(c); for (const s of [...sperren]) sperreWeg(s); for (const e of fluecht) { e.p.flieht = false; e.p.hid = false; e.p.pose = null; if (e.tuer) { const [x, z] = X.ringPos(12.5, e.tuer.s); e.p.x = x; e.p.z = z; e.p.s = e.tuer.s; } }
    bomben = []; soldaten = []; arbeiter = []; fluecht = []; schuesse = []; heli = null; orte = new Map(); teilDa.clear(); F.heat = F.stufe = 0; F.funk.t = -99; abzug = false; if (el) { el.remove(); el = null; }
  }

  // ---------- Zeichnen ----------
  function draw(D) {
    if (!P()) return; const { cityPart, box } = D, g = G(), nah = (x, z, d = 70) => Math.hypot(x - D.eye[0], z - D.eye[2]) < d;
    for (const [t, q] of teilDa) if (q.kipp && nah(t.x, t.z)) cityPart(t.k, m4.mul(m4.mul(m4.tr(t.x, t.y, t.z), m4.ry(q.kipp.ri)), m4.mul(m4.rx(q.kipp.w), m4.mul(m4.ry(t.yaw - q.kipp.ri), m4.sc(t.sx, t.sy, t.sz)))), WEISS);
    for (const o of orte.values()) {
      if (!nah(o.x, o.z)) continue; for (const [x, y, z, s, c, r] of o.truemmer) box(x, y, z, s, s, s, ...c, 0, r);

      box(o.x, o.y + 0.012, o.z, 1.5, 0.02, 1.5, 0.14, 0.13, 0.12, 0, 0.6); for (let i = 0; i < o.scherben; i++) box(o.x + Math.sin(i * 2.4) * (0.4 + i * 0.11), o.y + 0.03, o.z + Math.cos(i * 2.4) * (0.4 + i * 0.11), 0.14, 0.04, 0.09, 0.7, 0.86, 0.96, 0.25, i);
    }
    for (const b of brocken) if (nah(b.x, b.z)) box(b.x, b.y, b.z, b.s, b.s, b.s, ...b.c, 0, b.rot);
    for (const w of arbeiter) { const o = w.ort; if (w.sch !== 'weg' && nah(o.x, o.z)) { for (const [a, b] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) if (CITY.idx.kegel) cityPart('kegel', m4.tr(o.x + a, o.y - 0.02, o.z + b), WEISS); box(w.lager[0], o.y + 0.25, w.lager[1], 1.1, 0.5, 0.8, 0.62, 0.45, 0.27, 0, 0.4); box(w.lager[0] + 0.15, o.y + 0.6, w.lager[1], 0.5, 0.2, 0.6, 0.75, 0.3, 0.2, 0, 0.9); } X.figur(w.p); }
    for (const b of bomben) { box(b.x, b.y, b.z, 0.34, 0.34, 0.34, 0.16, 0.17, 0.2, 0, b.t * 6); box(b.x, b.y + 0.23, b.z, 0.07, 0.14, 0.07, 1, 0.55 + 0.45 * Math.sin(b.t * 30), 0.1, 1, 0); }
    for (const q of kaesten()) { if (!nah(q.x, q.z, 45)) continue; const a = q.art, s = Math.sin(q.yaw), c = Math.cos(q.yaw), y = q.y; box(q.x, y + 0.35, q.z, 0.14, 0.7, 0.14, ...a.p, 0, q.yaw); box(q.x, y + 0.98, q.z, 0.66, 0.62, 0.4, ...a.c, 0, q.yaw); box(q.x, y + 1.33, q.z, 0.72, 0.1, 0.46, ...a.d, 0, q.yaw); box(q.x + s * 0.21, y + 1.12, q.z + c * 0.21, 0.42, 0.06, 0.02, 0.08, 0.08, 0.1, 0, q.yaw); if (q.k === 'b_hosp') { box(q.x + s * 0.21, y + 0.88, q.z + c * 0.21, 0.26, 0.09, 0.02, ...a.s, 0.2, q.yaw); box(q.x + s * 0.21, y + 0.88, q.z + c * 0.21, 0.09, 0.26, 0.02, ...a.s, 0.2, q.yaw); } else box(q.x + s * 0.21, y + 0.88, q.z + c * 0.21, 0.34, 0.18, 0.02, ...a.s, 0, q.yaw); }
    for (const c of autos) if (c.panzer && nah(c.x, c.z, 110)) {
      const M = m4.mul(m4.tr(c.x, g - 0.02, c.z), m4.ry(c.yaw)); cityPart('panzer', M, WEISS); cityPart('panzer_turm', m4.mul(M, m4.mul(m4.tr(0, 1.6, -0.2), m4.ry(c.turm))), WEISS);
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), I = CITY.idx.panzer.b, bx = I[3] + 0.04, L = c.hl * 1.8; for (const sx of [-bx, bx]) for (let i = 0; i < 8; i++) { const lz = ((i * L / 8 + c.roll) % L + L) % L - L / 2; box(c.x + sx * k + lz * s, g + 0.16, c.z - sx * s + lz * k, 0.1, 0.22, 0.2, 0.42, 0.42, 0.38, 0, c.yaw); }   // laufende Kettenglieder
    }
    for (const s of soldaten) { X.figur(s); if (s.panzer && nah(s.x, s.z, 40)) gewehrBild(box, s.x + Math.sin(s.yaw) * 0.3, g + 1.12, s.z + Math.cos(s.yaw) * 0.3, s.yaw + 1.1); }
    for (const e of gefallene) if (nah(e.v.x, e.v.z)) X.figur(e.v);
    for (const o of umgeworfen) if (nah(o.v.x, o.v.z)) X.figur(o.v);
    boomBild(box);
    for (const e of zeug) if (nah(e.x, e.z, 50)) cityPart(e.m, m4.mul(m4.mul(m4.mul(m4.tr(e.x, e.y, e.z), m4.ry(e.ry)), m4.rx(e.rx)), m4.tr(0, -0.3, 0)), e.tint);
    if (blitz && R.time - blitz.t < 0.06) { const s = Math.sin(blitz.w), c = Math.cos(blitz.w); box(blitz.x, blitz.y, blitz.z, 0.2, 0.2, 0.3, 1, 0.75, 0.2, 1, blitz.w); box(blitz.x + s * 0.22, blitz.y, blitz.z + c * 0.22, 0.1, 0.1, 0.24, 1, 0.95, 0.6, 1, blitz.w); box(blitz.x, blitz.y, blitz.z, 0.42, 0.06, 0.08, 1, 0.85, 0.3, 1, blitz.w); box(blitz.x, blitz.y, blitz.z, 0.06, 0.42, 0.08, 1, 0.85, 0.3, 1, blitz.w); }
    for (const b of beute) if (nah(b.x, b.z)) { gewehrBild(box, b.x, g + 0.55 + Math.sin(R.time * 3) * 0.1, b.z, R.time * 1.6); box(b.x, g + 0.12, b.z, 0.5, 0.03, 0.5, 1, 0.85, 0.2, 0.9, R.time); }
    for (const q of spuren) for (const k of [0.25, 0.5, 0.75, 1]) { const v = q.von.map((a, i) => a + (q.nach[i] - a) * k); box(v[0], v[1], v[2], 0.07, 0.07, 0.07, 1, 0.9, 0.35, 1, 0); }
    { const p = P(); if ((p.pose === 'waffe' || p.pose === 'anlegen') && p.ammo > 0 && !p.fp) { const a = p.pose === 'anlegen', w = a ? p.yaw : p.yaw - 1.1; gewehrBild(box, p.x + Math.sin(p.yaw) * 0.42 - Math.cos(p.yaw) * 0.34, p.y + (a ? 1.38 : 1.1), p.z + Math.cos(p.yaw) * 0.42 + Math.sin(p.yaw) * 0.34, w); } }
    for (const o of verletzte) { if (!nah(o.v.x, o.v.z)) continue; X.figur(o.v); for (const g2 of o.glieder) cityPart(g2.teil, m4.mul(m4.mul(m4.tr(g2.x, g + 0.14, g2.z), m4.ry(g2.ry)), m4.rx(1.5708)), g2.tint); }
    for (const s of sperren) { const c = Math.cos(s.yaw), k = Math.sin(s.yaw); for (let i = -s.breit; i <= s.breit; i += 2) for (const v of [-2.3, 2.3]) if (CITY.idx.bake) cityPart('bake', m4.mul(m4.tr(s.x + c * i + k * v, g - 0.02, s.z - k * i + c * v), m4.ry(s.yaw)), WEISS); const an = Math.sin(R.time * 8) > 0; for (const q of [-1, 1]) box(s.x + c * q * (s.breit - 0.3) - k * 2.3, g + 1.15, s.z - k * q * (s.breit - 0.3) - c * 2.3, 0.2, 0.2, 0.2, 1, an === q > 0 ? 0.75 : 0.35, 0.05, an === q > 0 ? 1 : 0.1, 0); }
    if (heli && CITY.idx.heli) { const h = heli, M = m4.mul(m4.mul(m4.tr(h.x, g + h.y, h.z), m4.ry(h.yaw)), m4.rx(h.nick)); cityPart('heli', M, WEISS); cityPart('heli_rotor', m4.mul(M, m4.mul(m4.tr(0, 3.12, 0), m4.ry(h.rot))), WEISS); cityPart('heli_heck', m4.mul(M, m4.mul(m4.mul(m4.tr(0.16, 2.2, -5.45), m4.ry(Math.PI / 2)), m4.rz(h.rot * 1.4))), WEISS); }
    for (const s of schuesse) { const k = s.t / s.d, q = s.von.map((v, i) => v + (s.nach[i] - v) * k); box(q[0], q[1], q[2], s.taser ? 0.14 : 0.28, s.taser ? 0.14 : 0.28, s.taser ? 0.14 : 0.28, ...(s.taser ? [0.4, 0.8, 1] : [1, 0.85, 0.4]), 1, R.time * 9); }
    if (zu()) for (const k in CITY.rooms) { const r = CITY.rooms[k], e = X.raum(k); if (!e || !nah(r.x, r.z, 45)) continue; const [x, z] = X.welt2(r, e.dx, 0.14); for (let i = 0; i < 8; i++) box(x, g + 0.42 + i * 0.3, z, e.dw + 0.15, 0.28, 0.08, 0.55, 0.57, 0.6, 0, r.yaw); }
  }
  function licht(glow) {
    if (!P()) return; const g = G();
    if (heli) { glow(heli.lx, g + 0.3, heli.lz, 3.4, 3.4, 0, 0, [0.9, 0.95, 1], heli.sehe ? 0.75 : 0.45); for (let i = 1; i < 6; i++) { const k = i / 6; glow(heli.x + (heli.lx - heli.x) * k, g + heli.y + (0.3 - heli.y) * k, heli.z + (heli.lz - heli.z) * k, 0.3 + k * 0.9, 0, 0, 0, [0.8, 0.88, 1], 0.14); } glow(heli.x, g + heli.y + 1, heli.z, 1.2, 0, 0, 0, [1, 0.15, 0.1], Math.sin(R.time * 9) > 0 ? 0.9 : 0.1); }
    for (const c of [...autos.filter((q) => q.blau), ...leihen.map((q) => q.c), ...sperren.flatMap((s) => s.wagen)]) { const l = Math.sin(R.time * 11 + c.x) > 0; glow(c.x + (l ? 0.45 : -0.45) * Math.cos(c.yaw), g + 2.1, c.z - (l ? 0.45 : -0.45) * Math.sin(c.yaw), 1.5, 0, 0, 0, l ? [0.2, 0.4, 1] : [1, 0.15, 0.1], 0.85); }
    for (const e of booms) if (e.t < 0.5) { const a = 1 - e.t / 0.5; glow(e.x, e.y + 1, e.z, 4 + e.t * 14, 0, 0, 0, [1, 0.65, 0.2], a); glow(e.x, e.y + 0.15, e.z, 7, 7, 0, 0, [1, 0.55, 0.15], a * 0.8); }
    for (const b of bomben) glow(b.x, b.y + 0.3, b.z, 0.8, 0, 0, 0, [1, 0.6, 0.15], 0.8);
  }
  return {
    sim, draw, licht, werfen, feuer: (an) => { feuert = !!an; }, angebot, aus, bruch: () => bruch.zeichne(),
    zu,
    // nur zum Prüfen im Test
    test: { F, knall, orte: () => orte, teilDa, autos: () => autos, soldaten: () => soldaten, sperren: () => sperren, heli: () => heli, fluecht: () => fluecht, arbeiter: () => arbeiter, kaesten, stufeAn, ruhig, bruch, jagd: () => jagd, leihen: () => leihen, beamte: () => beamte, brocken: () => brocken, verletzte: () => verletzte, treffe, beute: () => beute, gefallene: () => gefallene, zeug: () => zeug, umgeworfen: () => umgeworfen },
  };
}
