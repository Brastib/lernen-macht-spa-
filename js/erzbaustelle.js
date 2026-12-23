// Erzbomber – Baustelle (ab 5.3): Der Kran holt Material vom Lager und setzt es aufs Haus, das Haus wächst Stufe für Stufe.
// Stufe 0 = Fundament … 9 = fertig (Modelle rohbau_0 bis rohbau_9). Der Stand liegt im Spielstand: S.bau = { st, k, t }.
// Nach einer Weile wird aus dem fertigen Haus eine neue Baustelle – aber nur, wenn gerade niemand hinschaut.
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], cl = (x, a, b) => Math.max(a, Math.min(b, x));
const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const LADUNG = 4, FERTIG = 420, LAST = ['last_platte', 'last_ziegel', 'last_ziegel', 'last_ziegel', 'last_platte', 'last_ziegel', 'last_balken', 'last_dach', 'last_dach', 'last_balken'];

export function createBaustelle(X) {   // X: { CITY, R, S, MOBILE, betrieb, say, eye, seen, DS, part }
  const { CITY, R, S, MOBILE } = X, W0 = () => X.betrieb.werk; let B = null, K = null, staub = [];
  const T = { hoch: ['Langsam! Laaangsam!', 'Noch ein Stück!', 'Passt! Runter damit!', 'Weg da unten!'], bau: ['Das hält. Bestimmt.', 'Wer hat meine Wasserwaage?', 'Noch drei Steine, dann Pause.', 'Das ist gerade. Das Haus ist schief.', 'Hat hier jemand eine Genehmigung?'], richt: ['Richtfest! Wer hat die Brezeln?', 'Fertig! Fast ohne Reste!'] };
  const Q = () => (S.bau && S.bau.st >= 0 ? S.bau : (S.bau = { st: 3, k: 0, t: 0 })), nacht = () => X.DS().night > 0.35;
  const P = (lx, lz) => { const c = Math.cos(B.yaw), s = Math.sin(B.yaw); return [B.x + lx * c + lz * s, B.z - lx * s + lz * c]; };
  const etagen = () => { const s = Q().st; return s < 1 || s > 8 ? 0 : Math.min(3, Math.floor(s / 2) + 1); };
  const oben = (st = Q().st) => (st >= 7 ? 10.6 : 0.3 + 3 * Math.floor((st + 1) / 2));   // Höhe, auf der gerade gearbeitet wird

  function bau(k, { sd, c, Z, gy }) {   // steht fest in der Stadt: Boden, Mast, Zaun, Lager
    const at = (n, u, d, turn = 0, y = 0.04) => { const [x, z] = sd.pos(c + u, d); k.place(n, x, gy + y, z, sd.yaw + turn); return [x, z]; };
    const [x, z] = sd.pos(c - 1.5, Z.front); B = { x: Math.round(x * 4) / 4, z: Math.round(z * 4) / 4, yaw: sd.yaw, y: 0.04 };
    { const e = [[-6, -8.25], [6, 0.5]].map(([a, b]) => P(a, b)); CITY.foot.push({ k: 'site', x0: Math.min(e[0][0], e[1][0]), x1: Math.max(e[0][0], e[1][0]), z0: Math.min(e[0][1], e[1][1]), z1: Math.max(e[0][1], e[1][1]), y0: gy, y1: gy + 13 }); }
    const m = at('kran_mast', 5.5, Z.front + 9.6); B.mast = [Math.round(m[0] * 4) / 4, Math.round(m[1] * 4) / 4]; B.lager = at('bau_lager', 6.4, Z.front + 3.4);
    B.mix = at('mischer', 6.6, Z.front + 0.4); at('dixi', 7.1, Z.front + 6.4, -Math.PI / 2);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) at(i ? 'bauzaun' : 'bauzaun_s', s * (3.4 + i * 3.1), Z.walk + 0.55);
    const vt = Z.walk + 0.55, ht = Z.front + 11.2, n = Math.ceil((ht - vt) / 3.1); for (const s of [-1, 1]) for (let i = 0; i < n; i++) at('bauzaun', s * 8, vt + 1.6 + i * 3.1, Math.PI / 2 * s);
    if (!MOBILE) for (let i = 0; i < 5; i++) at('bauzaun', -6.2 + i * 3.1, vt + n * 3.1 + 0.05, Math.PI);
    for (const s of [-1, 1]) { at('bake', s * 1.5, Z.walk + 0.1); at('kegel', s * 2.4, Z.walk - 0.15); }
  }
  // Kranachse: beschleunigt und bremst weich ab
  const achse = (o, ziel, vmax, acc, dt, kreis) => { const d = kreis ? angTo(o.p, ziel) : ziel - o.p, w = Math.sign(d) * Math.min(vmax, Math.sqrt(2 * acc * Math.abs(d))); o.v += cl(w - o.v, -acc * dt * 1.6, acc * dt * 1.6); o.p += o.v * dt; if (Math.abs(d) < 0.02 && Math.abs(o.v) < 0.06) { o.p = ziel; o.v = 0; return true; } return Math.abs(d) < 0.05; };
  const polar = (q) => { const dx = q[0] - B.mast[0], dz = q[1] - B.mast[1]; return [Math.atan2(-dz, dx), cl(Math.hypot(dx, dz), 2.4, 11.6)]; };
  const HOCH = 20.6;   // Höhe der Laufkatze über dem Boden
  function start() {
    staub = []; if (!B) return; const pl = polar(B.lager); K = { a: { p: pl[0] + 1, v: 0 }, r: { p: 6, v: 0 }, h: { p: 16, v: 0 }, ph: 'hin', t: 0, last: null, ziel: null, sw: [0, 0, 0, 0] };
    const W = W0(), helm = { hat: 'p_helm', acc: ['p_weste'], bag: false }, ar = MOBILE ? 2 : 3;
    for (let i = 0; i < ar; i++) W.actor({ ...X.betrieb.newLook ? {} : {}, ...helm, role: 'bau', plat: true, sp: 1.1 }, function* (p) {
      let et = -1; const hin = function* (lx, lz, v) { const [x, z] = P(lx, lz); yield* W.go(p, x, z, v || 1.1); }, klett = function* (y) { const y0 = p.gy; if (Math.abs(y - y0) < 0.05) return; yield* hin(-4 + i * 0.1, 0.6); p.pose = 'klettern'; p.yaw = B.yaw + Math.PI; let t = 0; const s = Math.abs(y - y0) / 1.5; while (t < s) { t += yield; p.v = 0; p.gy = y0 + (y - y0) * Math.min(1, t / s); } p.gy = y; p.pose = null; };
      p.gy = 0.04; [p.x, p.z] = P(0, 1); p.hid = false; if (etagen() > 1) { et = etagen() - 1; p.gy = 0.04 + (et - 1) * 3 + 2.125; [p.x, p.z] = P(-3 + i * 3, 0.6); }
      for (;;) {
        const s = Q().st, soll = etagen() ? etagen() - 1 : 0;
        if (nacht() || s > 8) { if (!p.hid) { yield* W.wait(p, i * 5); yield* klett(0.04); et = 0; p.carry = null; yield* hin(0, 0.7 + i * 0.75); if (s > 0) yield* hin(0, -1.2); p.hid = true; } yield* W.wait(p, rnd(3, 6)); continue; }
        if (p.hid) { [p.x, p.z] = P(0, s > 0 ? -1.2 : 0.8); p.gy = 0.04; p.hid = false; et = 0; yield* hin(0, 0.7 + i * 0.3); yield* W.wait(p, i * 2); }
        const ho = i === 1 && !MOBILE ? Math.max(0, soll - 1) : soll; if (ho !== et) { yield* klett(ho ? 0.04 + (ho - 1) * 3 + 2.125 : 0.04); et = ho; }
        const bringt = Math.random() < 0.35; p.carry = bringt ? 'p_box' : null; yield* hin(-4.8 + (i + rnd(0.05, 0.95)) * 9.6 / ar, 0.62); p.carry = null;
        if (bringt) { p.pose = 'griff2'; yield* W.wait(p, 1.4, B.yaw + Math.PI); }   // erst die Kiste abstellen, dann arbeiten
        p.pose = 'hammer'; if (Math.random() < 0.16) X.say(p, pick(T.bau), 0, 2.8); yield* W.wait(p, rnd(4, 9), B.yaw + Math.PI); p.pose = null; yield* W.wait(p, rnd(0.4, 1.2));
      }
    });
    if (!MOBILE) W.actor({ ...helm, role: 'bau', plat: true, sp: 1.1 }, function* (p) {   // schaufelt Sand in den Mischer
      p.gy = 0.04; const [x, z] = P(7.0, 0.35), [mx, mz] = P(8.1, -0.4), a = Math.atan2(mx - x, mz - z); for (;;) { p.x = x; p.z = z; p.hid = nacht() || Q().st > 8; p.schaufel = true; p.pose = 'schaufel'; yield* W.wait(p, rnd(9, 16), a); p.schaufel = false; { const g = X.V().geste(p, { nach: 'arbeit' }); p.pose = g && g.art === 'p' ? g.k : null; yield* W.wait(p, g ? g.dur : 2, a); p.pose = null; } }
    });
    W.actor({ ...helm, hat: 'p_helm', role: 'bau', plat: true, sp: 1.2 }, function* (p) {   // Einweiser: winkt, solange etwas am Haken hängt
      p.gy = 0.04; [p.x, p.z] = P(5.9, 1.4); p.hid = false; for (;;) { const dt = yield; p.v = 0; if (nacht() || Q().st > 8) { p.hid = true; continue; } p.hid = false; const h = haken(), a = Math.atan2(h[0] - p.x, h[2] - p.z); W.turn(p, a, dt, 3); p.tilt = -0.35; const an = K.last && K.ph !== 'dreh'; p.pose = an ? 'fist' : K.ph === 'dreh' ? 'point' : null; if (an && Math.random() < dt * 0.06) X.say(p, pick(T.hoch), 0, 2.6); }
    });
  }
  const haken = () => { const a = K.a.p, r = K.r.p; return [B.mast[0] + Math.cos(a) * r + K.sw[0], CITY.G + K.h.p, B.mast[1] - Math.sin(a) * r + K.sw[1]]; };
  function wolke(x, y, z, n) { for (let i = 0; i < n; i++) staub.push({ x: x + rnd(-1.4, 1.4), y: y + rnd(0, 0.5), z: z + rnd(-1.4, 1.4), vx: rnd(-0.7, 0.7), vy: rnd(0.3, 1), vz: rnd(-0.7, 0.7), t: 0, d: rnd(0.8, 1.7), s: rnd(0.18, 0.42) }); }
  function sim(dt) {
    if (!B || !K) return; const q = Q(), ax0 = K.a.v, rx0 = K.r.v;
    for (const s of staub) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; } if (staub.length) staub = staub.filter((s) => s.t < s.d);
    if (q.st > 8) { q.t += dt; achse(K.h, 17, 1.6, 1, dt); achse(K.a, Math.sin(R.time * 0.02) * 0.6 + polar(B.lager)[0] - 1.2, 0.12, 0.05, dt, true); if (q.t > FERTIG && !X.seen(B.x, CITY.G + 5, B.z, 14)) { q.st = 0; q.k = 0; q.t = 0; K.ph = 'hin'; K.t = 0; } }
    else if (nacht() && !K.last) { achse(K.h, 17, 1.6, 1, dt); achse(K.r, 4, 1, 0.6, dt); achse(K.a, polar(B.lager)[0] - 1.6, 0.18, 0.08, dt, true); K.ph = 'hin'; }   // Feierabend
    else {
      const [la, lr] = polar(B.lager), z = K.ziel || [la, lr], tief = 1.25 + 1.1; K.t += dt; const nach = (ph) => { K.ph = ph; K.t = 0; };
      if (K.ph === 'hin') { const h = achse(K.h, Math.max(oben() + 4.5, 7), 2.4, 1.3, dt); if (K.h.p > oben() + 2.4 || h) { const a = achse(K.a, la, 0.34, 0.13, dt, true), r = achse(K.r, lr, 1.5, 0.8, dt); if (a && r && h) nach('runter'); } }
      else if (K.ph === 'runter') { if (achse(K.h, tief + 1.1, 2.2, 1.1, dt)) { if (K.t > 1.5) nach('haken'); } }
      else if (K.ph === 'haken') { K.h.v = 0; if (K.t > 2.4) { K.last = LAST[q.st]; const n = 9; let g = null; for (let i = 0; i < n && !g; i++) { const f = P(rnd(-4, 4), rnd(-6.4, -1.4)), [a, r] = polar(f); if (Math.abs(r - Math.hypot(f[0] - B.mast[0], f[1] - B.mast[1])) < 0.1) g = [a, r]; } K.ziel = g || polar(P(1, -4)); nach('hoch'); } }
      else if (K.ph === 'hoch') { if (achse(K.h, oben() + 5.4, 2, 0.9, dt)) nach('dreh'); }
      else if (K.ph === 'dreh') { const a = achse(K.a, z[0], 0.28, 0.1, dt, true), r = achse(K.r, z[1], 1.2, 0.6, dt); if (a && r) nach('senk'); }
      else if (K.ph === 'senk') { if (achse(K.h, oben() + tief + 0.15, 1.5, 0.8, dt)) nach('ab'); }
      else if (K.t > 1.8) { const h = haken(); K.last = null; K.ziel = null; wolke(h[0], h[1] - tief, h[2], 8); if (++q.k >= LADUNG) { q.k = 0; q.st++; q.t = 0; const m = P(0, -4); for (let i = 0; i < 4; i++) { const e = P(-4.5 + i * 3, 0); wolke(e[0], CITY.G + Math.min(9, oben()), e[1], MOBILE ? 4 : 8); } void m; if (q.st === 9 || q.st === 7) { const p = X.betrieb.acts.find((e) => e.role === 'bau' && !e.hid); if (p) X.say(p, T.richt[q.st === 9 ? 1 : 0], 1, 3.4); } } nach('hin'); }
    }
    // Pendeln der Last: Feder mit Dämpfung, angestoßen durch das Beschleunigen von Ausleger und Katze
    { const s = K.sw, a = K.a.p, fa = -(K.a.v - ax0) / Math.max(dt, 1e-3) * K.r.p * 0.6, fr = -(K.r.v - rx0) / Math.max(dt, 1e-3) * 0.6, fx = Math.cos(a) * fr - Math.sin(a) * fa, fz = -Math.sin(a) * fr - Math.cos(a) * fa, d2 = Math.min(dt, 0.05); s[2] += (cl(fx, -1.5, 1.5) - s[0] * 2.2 - s[2] * 0.55) * d2; s[3] += (cl(fz, -1.5, 1.5) - s[1] * 2.2 - s[3] * 0.55) * d2; s[0] = cl(s[0] + s[2] * d2, -0.9, 0.9); s[1] = cl(s[1] + s[3] * d2, -0.9, 0.9); }
  }
  const haus = (m4) => m4.mul(m4.tr(B.x, CITY.G + B.y, B.z), m4.ry(B.yaw));
  function schatten(m4, teil) { if (!B) return; teil('rohbau_' + Q().st, haus(m4)); }   // wirft echten Schatten in die Schattenkarte
  function draw(D) {   // D: { cityPart, m4, box, eye, weit }
    if (!B || !K) return; const { cityPart, m4, box } = D; const fern = Math.hypot(B.x - D.eye[0], B.z - D.eye[2]);
    if (X.seen(B.x, CITY.G + 6, B.z, 16)) {
      const H = haus(m4); cityPart('rohbau_' + Q().st, H); for (let i = 0; i < etagen(); i++) cityPart('geruest', m4.mul(H, m4.tr(0, i * 3, 0)));
      if (fern < (MOBILE ? 60 : 130)) { const dreht = Q().st < 9 && !nacht(); cityPart('mischer_t', m4.mul(m4.mul(m4.tr(Math.round(B.mix[0] * 4) / 4, CITY.G + 0.85, Math.round(B.mix[1] * 4) / 4), m4.ry(B.yaw)), m4.mul(m4.rx(-0.75), m4.rz(dreht ? R.time * 2.6 : 0.4)))); }
      for (const s of staub) { const k = s.t / s.d, g = s.s * (0.6 + k) * (k > 0.6 ? (1 - k) / 0.4 : 1); box(s.x, s.y, s.z, g, g, g, 0.78, 0.74, 0.67, 0, s.t); }
    }
    if (!X.seen(B.mast[0], CITY.G + 14, B.mast[1], 20)) return;
    const a = K.a.p, r = K.r.p, A = m4.mul(m4.tr(B.mast[0], CITY.G + 19.54, B.mast[1]), m4.ry(a)), hy = K.h.p; cityPart('kran_arm', A); cityPart('kran_katze', m4.mul(A, m4.tr(r, 1.9, 0)));
    const h = haken(), tx = B.mast[0] + Math.cos(a) * r, tz = B.mast[1] - Math.sin(a) * r, l = HOCH + 0.6 - hy, nx = (h[0] - tx) / l, nz = (h[2] - tz) / l, S0 = m4.mul(m4.tr(h[0], h[1], h[2]), m4.mul(m4.rz(nx), m4.rx(-nz)));
    for (const o of [-0.12, 0.12]) cityPart('kran_seil', m4.mul(m4.mul(S0, m4.ry(a)), m4.mul(m4.tr(o, 0, 0), m4.sc(1, l, 1))));
    cityPart('kran_haken', m4.mul(S0, m4.ry(a))); if (K.last) cityPart(K.last, m4.mul(m4.mul(S0, m4.tr(0, -0.85, 0)), m4.ry(a * 0.35 + 0.4)));
  }
  const licht = (glow, I) => { if (!B || !K) return; const p = 0.5 + 0.5 * Math.sin(R.time * 3); glow(B.mast[0], CITY.G + 24.3, B.mast[1], 1.3, 0, 0, 0, [1, 0.2, 0.12], 0.8 * p * I); glow(B.mast[0] + Math.cos(K.a.p) * 12, CITY.G + 21.9, B.mast[1] - Math.sin(K.a.p) * 12, 0.9, 0, 0, 0, [1, 0.2, 0.12], 0.7 * p * I); };
  return { bau, start, sim, draw, licht, schatten, weg: () => { B = null; }, get K() { return K; }, get B() { return B; } };
}
