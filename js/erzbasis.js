// Erzbomber – die Finanzamt-Basis (ab 5.1): Kaserne am Stadtrand. Keine Soldaten, sondern Beamte mit Stempel-Blastern.
// Lokale Maße: lx = quer, lz = Tiefe (0 = Mauer zur Straße, negativ = in die Basis hinein). Die Front zeigt zur Mine.
import { $t } from './erzlang.js';
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], cl = (x) => Math.max(0, Math.min(1, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const SK = [[0.96, 0.82, 0.7], [0.86, 0.66, 0.5], [0.66, 0.46, 0.32], [0.45, 0.3, 0.22]], HA = [[0.25, 0.16, 0.1], [0.12, 0.09, 0.07], [0.6, 0.42, 0.2]];
const T = {
  drill: ['Links! Rechts! Steuern! Recht!', 'Rechnung … präsentiert!', 'Lauter! Ich höre keinen Kugelschreiber!', 'Stempel … hoch!', 'Im Gleichschritt: Quittung!'].map((t) => $t(t)),
  ruf: ['Jawohl, Herr Oberprüfer!', 'Beleg dabei!', 'Netto! Brutto!'].map((t) => $t(t)), ziel: ['Mahnung zugestellt!', 'Volltreffer, mit Zinsen.', 'Frist abgelaufen!'].map((t) => $t(t)),
  tor: ['Halt! Ausweis und Steuernummer.', 'Zutritt nur mit Formular 12-C.', 'Hier gibt es nichts zu sehen. Nur Formulare.'].map((t) => $t(t)), geld: ['… vier Millionen und elf. Vier Millionen und zwölf …', 'Eine Münze fehlt. Alles noch mal von vorn.'].map((t) => $t(t)), schraub: ['Der Panzer braucht neuen TÜV.', 'Wer hat hier Kaffee in den Tank gekippt?'].map((t) => $t(t)),
};
export function createBasis(X) {   // X: { CITY, R, S, MOBILE, betrieb, say, size, DS, eye, seen, part }
  const { CITY, R, MOBILE, say } = X, W0 = () => X.betrieb.werk; let B = null, schuss = [], heli = null, sch = 0, stat = { schuss: 0, treffer: 0, flug: 0 };
  const nacht = () => X.DS().night > 0.35, P = (lx, lz) => [B.x - lz, B.z + lx], YAW = -Math.PI / 2, yawTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
  const uni = (chef) => ({ body: 'p_torso_broad', hair: null, hat: chef ? 'p_muetze_fin' : 'p_helm_fin', acc: chef ? ['p_einsatz', 'p_sonne'] : ['p_einsatz'], bag: false, uni: 'fin', h: rnd(1.02, 1.07), w: 1.06, tint: [[0.22, 0.42, 0.32], [0.19, 0.24, 0.22], pick(SK), pick(HA)], act: 'x' });

  function bau(K) {   // K: { place, quad, gy }  – vor Wald und Feldern aufrufen, damit dort nichts hineinwächst
    const [W, D] = X.size(), { place, quad, gy } = K; B = CITY.basis = { x: W + 57.6, z: D / 2, y: gy }; const at = (k, lx, lz, turn = 0, y = 0) => { const [x, z] = P(lx, lz); place(k, x, gy + 0.02 + y, z, YAW + turn); };
    const fl = (x0, z0, x1, z1, c, h, y = 0) => { const [a, b] = P(x0, z0), [c1, d] = P(x1, z1); quad(Math.min(a, c1), gy + y - 0.05, Math.min(b, d), Math.max(a, c1), Math.max(b, d), c, h + 0.05); };
    CITY.foot.push({ k: 'basis', x0: B.x - 2, x1: B.x + 37.5, z0: B.z - 23.5, z1: B.z + 23.5, y0: gy - 1, y1: gy + 9 });
    fl(-22, 0, 22, -36, [128, 131, 134], 0.03); fl(-4.2, 1.7, 4.2, 0, [104, 107, 112], 0.04); fl(-7, -4, 7, -18.6, [112, 115, 120], 0.045);
    for (const [a, b, c, d] of [[-7, -4, 7, -4.18], [-7, -18.4, 7, -18.6], [-7, -4, -6.8, -18.6], [6.8, -4, 7, -18.6]]) fl(a, b, c, d, [255, 210, 90], 0.055); for (let i = 0; i < 5; i++) fl(-5 + i * 2.5 - 0.08, -7, -5 + i * 2.5 + 0.08, -15, [150, 153, 158], 0.055);
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) at('fb_mauer', s * (8.2 + i * 4), 0); for (let i = 0; i < 9; i++) at('fb_mauer', s * 22.2, -2 - i * 4, Math.PI / 2 * s); } for (let i = 0; i < 11; i++) at('fb_mauer', -20 + i * 4, -36);
    at('fb_tor', 0, 0); at('fb_schranke_f', -4.1, 0.9); at('wachhaus', 5.6, 1.6); B.tuerme = [[-19, -3], [19, -3], [-19, -33], [19, -33]]; B.tuerme.forEach(([a, b]) => at('fb_turm', a, b, b < -9 ? Math.PI : 0));
    at('fb_haupt', 0, -21); at('fb_halle', -14.6, -8); at('fb_geld', -13.6, -28.2); at('fb_mast', 0, -18.9); at('fb_kisten', -6.2, -6.2, 0.0); at('fb_kisten', 9.4, -19.4, Math.PI / 2); at('fb_licht', -7.6, -2.2); at('fb_licht', 7.8, -2.2); at('fb_licht', 9, -31); at('fb_licht', -8.9, -33.5);
    fl(9.6, -5.6, 17, -20.4, [168, 148, 112], 0.04); B.bahn = [10.9, 13.3, 15.7]; for (const x of B.bahn) { at('fb_ziel', x, -19.2); at('fb_sack', x, -8.1); } for (const x of [11.4, 15.2]) at('fb_wand', x, -20.6);
    fl(9.4, -22, 18.6, -31, [92, 96, 102], 0.05); for (const [a, b, c, d] of [[12.4, -24.4, 12.8, -28.6], [15.2, -24.4, 15.6, -28.6], [12.8, -26.3, 15.2, -26.7]]) fl(a, b, c, d, [255, 210, 90], 0.062); B.pad = [14, -26.5];
    if (!MOBILE) { at('fb_zelt', -4.4, -32.8); at('fb_zelt', 4.4, -32.8); at('fb_reifen', 20.4, -10); at('fb_reifen', 20.4, -11.4); at('fb_reifen', 20.4, -12.8); }
    B.tueren = [0, -20.6];
  }
  // ---------- Leute ----------
  function start() {
    schuss = []; heli = null; if (!B) return; const w = W0(), A = (o, f) => w.actor({ role: 'basis', plat: true, sp: 1.4, ...o }, f), on = (p, lx, lz, y = 0.05) => { [p.x, p.z] = P(lx, lz); p.gy = y; p.hid = false; }, go = (p, l, sp) => w.path(p, l.map(([a, b]) => P(a, b)), sp);
    for (const s of MOBILE ? [1] : [-1, 1]) A({ ...uni(), waffe: 'w_stempel' }, function* (p) { on(p, s * 3.4 + 0.2, 1.2); p.yaw = YAW; let cd = 6; for (;;) { const dt = yield; cd -= dt; p.v = 0; p.pose = 'waffe'; w.turn(p, YAW, dt); p.look = Math.sin(p.t * 0.5 + s) * 0.8; if (cd < 0) { cd = rnd(18, 40); if (s > 0) say(p, pick(T.tor), 0, 2.8); } } });   // Torwache
    (MOBILE ? [0] : [0, 1, 2, 3]).forEach((i) => A({ ...uni(), waffe: 'w_ruecken', fern: true }, function* (p) { const [a, b] = B.tuerme[i], y0 = YAW + (b < -9 ? Math.PI : 0); on(p, a, b + (b < -9 ? -0.7 : 0.7), 6.3); let z = y0, t = 0; for (;;) { const dt = yield; t -= dt; if (t < 0) { t = rnd(3, 7); z = y0 + rnd(-1.1, 1.1); p.fern = Math.random() < 0.7; } p.v = 0; w.turn(p, z, dt, 1.6); p.pose = 'spaehen'; } }));
    // Zug auf dem Antreteplatz: marschiert im Rechteck, bleibt stehen, präsentiert die Stempel-Blaster; nachts in der Zentrale
    const n = MOBILE ? 3 : 6, zug = { ph: 'marsch', s: 0, t: 0, t0: 0 }, U = 2 * (10 + 8), bahn = (s) => { s = ((s % U) + U) % U; return s < 10 ? [-5 + s, -6.5] : s < 18 ? [5, -6.5 - (s - 10)] : s < 28 ? [5 - (s - 18), -14.5] : [-5, -14.5 + (s - 28)]; };
    const chef = A({ ...uni(true), megafon: true }, function* (p) {
      on(p, 0, -10.5); for (;;) {
        zug.ph = 'marsch'; zug.t = 0; for (let k = 0; k < 3; k++) { p.pose = 'mega'; say(p, pick(T.drill), 1, 2.8); for (let t = 0; t < 3; ) { const dt = yield; t += dt; const q = P(...bahn(zug.s)); w.turn(p, Math.atan2(q[0] - p.x, q[1] - p.z), dt, 3); } p.pose = null; for (let t = 0; t < 5; ) { const dt = yield; t += dt; const q = P(...bahn(zug.s)); w.turn(p, Math.atan2(q[0] - p.x, q[1] - p.z), dt, 3); } }
        zug.ph = 'reihe'; yield* w.wait(p, 6, YAW + Math.PI); p.pose = 'mega'; say(p, T.drill[1], 1, 2.6); yield* w.wait(p, 1.6, YAW + Math.PI); zug.ph = 'praesent'; p.pose = 'salut'; yield* w.wait(p, 4.5, YAW + Math.PI); p.pose = null; if (nacht()) { zug.ph = 'schlaf'; yield* go(p, [[0, -19.8]]); p.hid = true; while (nacht()) yield; p.hid = false; yield* go(p, [[0, -10.5]]); }
      }
    });
    for (let i = 0; i < n; i++) A({ ...uni(), waffe: 'w_stempel' }, function* (p) {
      on(p, ...bahn(-i * 1.35)); let drin = false; const platz = [(i - (n - 1) / 2) * 1.5, -14.6], lauf = (q, dt, sp) => { const dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz), v = d < 0.06 ? 0 : Math.min(sp, d * 4); if (v) { p.x += dx / d * Math.min(d, v * dt); p.z += dz / d * Math.min(d, v * dt); } p.v = v; if (v > 0.25) w.turn(p, Math.atan2(dx, dz), dt, 9); return d; };
      for (;;) { const dt = yield; if (zug.ph === 'marsch') { if (drin) { drin = false; p.hid = false; } p.pose = 'marsch'; lauf(P(...bahn(zug.s - i * 1.35)), dt, 3); p.ph = zug.s * 2.6; if (Math.random() < dt * 0.01) say(p, pick(T.ruf), 0, 1.8); } else if (zug.ph === 'schlaf') { if (!drin) { p.pose = 'waffe'; if (lauf(P(0, -19.8 + i * 0.01), dt, 1.6 + (n - i) * 0.12) < 0.4) { drin = true; p.hid = true; } } else p.v = 0; } else { const d = lauf(P(...platz), dt, 2); if (d < 0.1) w.turn(p, YAW, dt, 6); p.pose = zug.ph === 'praesent' ? 'praesent' : 'waffe'; } }
    });
    B.zug = zug; void chef;
    (MOBILE ? [1] : [0, 1, 2]).forEach((i) => A({ ...uni(), waffe: i === 1 ? 'w_werfer' : 'w_stempel' }, function* (p) {   // Schießstand: gestempelte Mahnungen auf Zielscheiben
      const x = B.bahn[i]; on(p, x, -6.9); for (;;) { while (nacht()) { p.hid = true; yield; } p.hid = false; p.pose = 'waffe'; yield* w.wait(p, rnd(1.5, 4), YAW + Math.PI); p.pose = 'anlegen'; yield* w.wait(p, 0.7, YAW + Math.PI); for (let k = 0, m = i === 1 ? 1 : 3; k < m; k++) { p.rueck = 1; const a = P(x + 0.18, -7.9), b = P(x + rnd(-0.45, 0.45), -19.0), y = 1.5 + rnd(-0.4, 0.4); schuss.push({ a: [a[0], 1.55, a[1]], b: [b[0], y, b[1]], t: 0, d: 12 / (i === 1 ? 15 : 26), i, g: i === 1 }); stat.schuss++; for (let t = 0; t < 0.45; ) { const dt = yield; t += dt; p.rueck = Math.max(0, 1 - t * 5); } } yield* w.wait(p, 0.8, YAW + Math.PI); if (Math.random() < 0.2) say(p, pick(T.ziel), 0, 2.2); p.pose = 'waffe'; yield* w.wait(p, rnd(1, 3), YAW + Math.PI); }
    }));
    A({ ...uni(), hat: 'p_cap', acc: ['p_weste'] }, function* (p) { on(p, -10.4, -11); for (;;) { yield* go(p, [[-12.2, -9.6 - Math.random() * 1.2]]); p.pose = 'hammer'; yield* w.wait(p, rnd(5, 10), YAW + Math.PI / 2 * -1); p.pose = null; if (Math.random() < 0.3) say(p, pick(T.schraub), 0, 2.8); yield* go(p, [[-9.6, -8.5]]); yield* w.wait(p, rnd(2, 4), YAW); } });   // Mechaniker
    A({ ...uni(true) }, function* (p) { on(p, -13.6, -23.4); for (;;) { for (const [a, b] of [[-9.1, -23.5], [-9.1, -32.4], [-18.3, -32.4], [-18.3, -23.5]]) { yield* go(p, [[a, b]]); p.pose = 'uhr'; const m = P(-13.6, -28.2); yield* w.wait(p, rnd(3, 6), Math.atan2(m[0] - p.x, m[1] - p.z)); p.pose = null; if (Math.random() < 0.25) say(p, pick(T.geld), 0, 3); } } });   // zählt das Geld
    A({ ...uni() }, function* (p) { on(p, 0, -19.8); for (;;) { p.hid = true; yield* w.wait(p, rnd(8, 25)); p.hid = false; p.carry = Math.random() < 0.6 ? 'p_paket' : null; yield* go(p, [[0, -18.2], [1.6, -17], [7.6, -16], [7.6, -3.2], [1.8, -2.4], [1.8, 1]]); yield* w.wait(p, 2.5, YAW); p.carry = null; yield* go(p, [[-1.8, 1], [-1.8, -2.4], [7.6, -3.2], [7.6, -16], [1.6, -17], [0, -18.2], [0, -19.8]]); } });   // Bote durchs Tor
    if (!MOBILE || true) heli = { t: rnd(0, 40), ph: 'steht', x: 0, z: 0, y: 0, yaw: YAW, rot: 0, drehz: 0, roll: 0 };
  }
  function sim(dt) {
    if (!B) return; if (B.zug && B.zug.ph === 'marsch') B.zug.s += dt * 1.35;
    for (const s of schuss) if ((s.t += dt) >= s.d && !s.tot) { s.tot = true; stat.treffer++; (B.wackel = B.wackel || {})[s.i] = 1; const e = X.eye(); if (Math.hypot(s.b[0] - e[0], s.b[2] - e[2]) < 70) for (let k = 0; k < (s.g ? 12 : 5); k++) X.part({ k: 0, x: s.b[0], y: CITY.G + s.b[1], z: s.b[2], vx: -rnd(0.5, 2.5), vy: rnd(0.5, 3), vz: rnd(-1.5, 1.5), s: 0.09, c: pick([[1, 0.98, 0.88], [0.85, 0.25, 0.2], [0.2, 0.55, 0.36]]), e: 0, life: 0.8, t: 0, rot: 0, rs: 4 }); } schuss = schuss.filter((s) => !s.tot);
    const [gx, gz] = P(0, 0.9), nah = X.betrieb.acts.some((p) => p.role === 'basis' && !p.hid && Math.abs(p.x - gx) < 2.6 && Math.abs(p.z - gz) < 2.6 && p.v > 0.3); sch = cl(sch + (nah ? dt : -dt) * 1.4);
    const h = heli; if (h) {   // Hubschrauber: steht, startet, dreht eine Runde um die Stadt, landet
      const [W, D] = X.size(), [px, pz] = P(...B.pad), sturm = CITY.net.alarm; h.t += dt; h.drehz += ((h.ph === 'steht' ? 0 : 1) - h.drehz) * Math.min(1, dt * 0.6); h.rot += h.drehz * dt * 26; const T1 = 7, TF = 60, a0 = Math.atan2(pz - D / 2, px - W / 2), rx = px - W / 2, R0 = Math.hypot(rx, pz - D / 2);
      if (h.ph === 'steht') { h.x = px; h.z = pz; h.y = 0; h.yaw = YAW; h.roll = 0; if (h.t > 70 && !sturm && X.DS().night < 0.5) { h.ph = 'flug'; h.t = 0; stat.flug++; } }
      else { const t = h.t, hoch = ss((t - 5) / T1) * (1 - ss((t - 5 - T1 - TF + 4) / T1)), u = cl((t - 5 - T1 * 0.6) / (TF - 2)), q = u * u * (3 - 2 * u), a = a0 + q * Math.PI * 2, r = R0 + Math.sin(q * Math.PI) * 6; const x = W / 2 + Math.cos(a) * r, z = D / 2 + Math.sin(a) * r, y = hoch * (24 + Math.sin(t * 0.5) * 1.2), vx = x - h.x, vz = z - h.z, v = Math.hypot(vx, vz) / Math.max(dt, 1e-3); if (v > 1.5) h.yaw += Math.atan2(Math.sin(Math.atan2(vx, vz) - h.yaw), Math.cos(Math.atan2(vx, vz) - h.yaw)) * Math.min(1, dt * 1.6); else if (u >= 0.98) h.yaw += Math.atan2(Math.sin(YAW - h.yaw), Math.cos(YAW - h.yaw)) * Math.min(1, dt); h.x = x; h.z = z; h.y = y; h.roll += (Math.min(1, v / 9) * 0.16 - h.roll) * Math.min(1, dt); if (t > 5 + T1 + TF + T1) { h.ph = 'steht'; h.t = 0; } }
    }
  }
  function draw(D) {   // D: { cityPart, m4, box, eye }
    if (!B || !X.seen(B.x + 18, CITY.G + 4, B.z, 34)) { if (heli && heli.ph !== 'steht') heliDraw(D); return; } const { cityPart, m4 } = D, fern = Math.hypot(B.x + 18 - D.eye[0], B.z - D.eye[2]), M = (lx, y, lz, a = 0) => { const [x, z] = P(lx, lz); return m4.mul(m4.tr(x, CITY.G + 0.02 + y, z), m4.ry(YAW + a)); };
    if (fern > 190) return;
    for (let i = 0; i < 10; i++) { const t = R.time * 3.2, w = (k) => Math.sin(t - k * 0.62) * 0.035 * k, a = Math.atan2(w(i + 1) - w(i), 0.375); cityPart('fb_fahne' + i, m4.mul(M(0.07 + i * 0.37, 9.3, -18.9 + w(i)), m4.ry(-a))); }   // Fahne im Wind
    cityPart('fb_radar', M(-4, 7, -25, R.time * 0.5)); cityPart('fb_schranke', m4.mul(M(-4.1, 1.12, 1.0), m4.rz(ss(sch) * 1.35)));
    cityPart('panzer', M(-14.6, 0, -12.6)); cityPart('panzer_turm', M(-14.6, 1.6, -12.8, Math.sin(R.time * 0.22) * 0.5));
    for (const s of schuss) { const k = s.t / s.d, x = s.a[0] + (s.b[0] - s.a[0]) * k, z = s.a[2] + (s.b[2] - s.a[2]) * k, y = s.a[1] + (s.b[1] - s.a[1]) * k + Math.sin(k * Math.PI) * (s.g ? 1.2 : 0.12); cityPart('w_brief', m4.mul(m4.mul(m4.tr(x, CITY.G + y, z), m4.ry(YAW + Math.PI)), m4.mul(m4.rz(s.t * 14), m4.sc(s.g ? 2 : 1, s.g ? 2 : 1, s.g ? 2 : 1)))); }
    if (heli) heliDraw(D);
  }
  function heliDraw(D) { const h = heli, { cityPart, m4 } = D; if (!X.seen(h.x, CITY.G + h.y + 1.5, h.z, 6)) return; const M = m4.mul(m4.mul(m4.tr(h.x, CITY.G + 0.08 + h.y, h.z), m4.ry(h.yaw)), m4.mul(m4.rx(h.roll), m4.rz(h.ph === 'steht' ? 0 : h.roll * 0.8))); cityPart('heli', M); cityPart('heli_rotor', m4.mul(M, m4.mul(m4.tr(0, 3.12, 0), m4.ry(h.rot)))); cityPart('heli_heck', m4.mul(M, m4.mul(m4.mul(m4.tr(0.16, 2.2, -5.45), m4.ry(Math.PI / 2)), m4.rz(h.rot * 1.4)))); }
  const licht = (glow, I) => { if (!B) return; for (const [a, b] of B.tuerme) { const [x, z] = P(a, b), y = YAW + (b < -9 ? Math.PI : 0) + Math.sin(R.time * 0.3 + a + b) * 0.9; if (!X.seen(x, CITY.G + 4, z, 16)) continue; glow(x + Math.sin(y) * 2, CITY.G + 0.3, z + Math.cos(y) * 2, 3, 15, y, 1, [0.92, 1, 0.8], 0.4 * I); glow(x, CITY.G + 8.8, z, 1.3, 0, 0, 0, [1, 0.95, 0.75], 0.9 * I); } for (const [a, b] of [[-7.6, -2.2], [7.8, -2.2], [9, -31], [-8.9, -33.5]]) { const [x, z] = P(a, b); glow(x, CITY.G + 6.3, z, 1.8, 0, 0, 0, [1, 0.96, 0.82], 0.9 * I); } };
  return { bau, start, sim, draw, licht, stat, P: (...a) => P(...a), get B() { return B; }, get heli() { return heli; }, get schuss() { return schuss; } };
}
