// Erzbomber – Alltag (ab 5.1): Laub, Gras und Rasenmäher, Öffnungszeiten, Streife, Verkehrspolizei, Taxi.
// Figuren sind Drehbücher wie in erzbetrieb.js (yield = ein Bild warten). Gezeichnet wird hier über die Helfer aus erzbomber.js.
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], cl = (x) => Math.max(0, Math.min(1, x));
const T = {
  eilig: ['Ich hab’s eilig!', 'Platz da!', 'Bin spät dran!'], erwischt: ['Oh nein …', 'War ich zu schnell?', 'Mist, die Polizei.'],
  raser: ['Guten Tag. Wissen Sie, wie schnell das war?', 'Das ist hier keine Rennstrecke.', 'Führerschein, bitte.'], rot: ['Die Ampel war rot. Sehr rot.', 'Rot heißt stehen. Seit immer.'],
  aus: ['Kommt nicht wieder vor.', 'Ich dachte, das war Dunkelgrün.', 'Ich bezahle ja schon.'], zettel: ['Hier, Ihr Strafzettel.', 'Gute Fahrt. Langsam.'],
  streife: ['Guten Tag. Alles in Ordnung?', 'Kurze Kontrolle, bitte.', 'Haben Sie das Loch gesehen?', 'Ist das Ihr Müll?'], antwort: ['Alles gut hier!', 'Ich war den ganzen Tag zu Hause.', 'Welches Loch?', 'Äh … nein?'], gut: ['Schönen Tag noch.', 'Weitergehen, bitte.'],
  maeh: ['Der Rasen wächst schneller, als ich laufe.', 'Schön gerade Bahnen.', 'Fast fertig. Dann fang ich wieder vorne an.'], laub: ['Und morgen liegt alles wieder da.', 'Danke, Baum.', 'Ein Blatt. Noch eins. Und noch eins.'],
};
// Ladenschluss: Anteil des Tages (0,76 = Sonnenuntergang). Der Erzhandel hat immer auf.
const ZU = { b_post: 0.68, f_h09: 0.66, f_h10: 0.7, b_cafe: 0.74, b_drug: 0.76, b_burger: 0.81, b_fries: 0.83 }, AUF = 0.035, TAG = 600;
export const ROLLO = { b_post: [[-1.5, 5.25], [-4.4, -2.6]], b_burger: [[-1.5, 4.5], [-4.4, -2.6]], b_fries: [[-1.5, 4.5], [-4.4, -2.6]], b_drug: [[-1.5, 4.5], [-4.4, -2.6]], b_cafe: [[-4.75, 2.25], [3, 4.5]], f_h09: [[-4.25, 4.25]], f_h10: [[-4, 4]] };

export function createAlltag(X) {   // X: { CITY, R, MOBILE, betrieb, life, ringLen, ringPos, ringS, say, size, DS, seen, hsh, GRAS, surf, S }
  const { CITY, R, MOBILE, ringLen, ringPos, ringS, say } = X, W0 = () => X.betrieb.werk, world = (...a) => X.betrieb.world(...a);
  const spaet = () => { const p = X.DS().p; return p > 0.755 || p < 0.012 ? 2 : p > 0.62 ? 1 : 0; }, bisMorgen = () => { const p = X.DS().p; return Math.max(8, (p > 0.5 ? 1.03 - p : 0.03 - p) * TAG); };
  const zu = (k) => { const p = X.DS().p, z = ZU[k]; return !!z && (p > z || p < AUF); };
  let laub = [], blatt = [], blT = 0, fall = null, cool = 12, rollo = {}, stat = { laub: 0, gestoppt: 0, geflitzt: 0, rot: 0, streife: 0, gemaeht: 0 };

  // ---------- Gras: wächst bis zu einer Grenze, der Mäher setzt es zurück ----------
  const N = 160; let H = new Float32Array(N * N), wT = 0, dirty = true; const bytes = new Uint8Array(N * N), geo = () => { const [W, D] = X.size(); return [-64, -64, W + 128, D + 128]; };
  function grasStart() { for (let i = 0; i < N * N; i++) { const a = i % N, b = Math.floor(i / N); H[i] = 0.35 + 0.4 * X.hsh(Math.floor(a / 9) * 3.1 + Math.floor(b / 9) * 7.7) + 0.25 * X.hsh(i * 1.37); } dirty = true; }
  function maehen(x, z, r) { const [x0, z0, w, d] = geo(), a = (x - x0) / w * N, b = (z - z0) / d * N, ra = r / w * N, rb = r / d * N; for (let i = Math.floor(a - ra); i <= a + ra; i++) for (let j = Math.floor(b - rb); j <= b + rb; j++) if (i >= 0 && j >= 0 && i < N && j < N && ((i + 0.5 - a) / ra) ** 2 + ((j + 0.5 - b) / rb) ** 2 <= 1.1) H[j * N + i] = 0; dirty = true; }
  const hoehe = (x, z) => { const [x0, z0, w, d] = geo(), i = Math.floor((x - x0) / w * N), j = Math.floor((z - z0) / d * N); return H[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))]; };
  function grasTex(gl, u) {   // Höhenkarte für den Gras-Shader
    if (!X.GRAS.tex) { X.GRAS.tex = gl.createTexture(); dirty = true; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, X.GRAS.tex); for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); }
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, X.GRAS.tex); if (dirty) { const sq = X.schnee() > 0.5 ? 0 : 255 * (1 - X.schnee() * 1.7); for (let i = 0; i < N * N; i++) bytes[i] = H[i] * sq; const al = gl.getParameter(gl.UNPACK_ALIGNMENT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, bytes); gl.pixelStorei(gl.UNPACK_ALIGNMENT, al); dirty = false; }
    const [x0, z0, w, d] = geo(); gl.uniform1i(u.uGh, 4); gl.uniform4f(u.uGr, x0, z0, 1 / w, 1 / d); gl.activeTexture(gl.TEXTURE0);
  }
  // Mähplan für einen Eckpark: gerade Bahnen nur dort, wo mit Abstand nichts steht; dazwischen kürzester freier Weg
  function plan(cx, cz) {
    const B = 13.5, st = 0.5, n = Math.round(B * 2 / st), hart = CITY.foot.filter((f) => !/^(flower|cloud)/.test(f.k) && f.x1 > cx - 16 && f.x0 < cx + 16 && f.z1 > cz - 16 && f.z0 < cz + 16 && f.y0 < CITY.G + 2);
    const steht = (x, z, m) => hart.some((f) => { if (f.k === 'weg') return false; const s = /^tree/.test(f.k), a = s ? (f.x0 + f.x1) / 2 : 0, b = s ? (f.z0 + f.z1) / 2 : 0, q = 0.5; return s ? Math.abs(x - a) < q + m && Math.abs(z - b) < q + m : x > f.x0 - m && x < f.x1 + m && z > f.z0 - m && z < f.z1 + m; });
    const P = (i) => cx - B + i * st, Q = (j) => cz - B + j * st, frei = new Uint8Array(n * n), gras = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = P(i), z = Q(j), s = X.surf(x, z); frei[j * n + i] = (s === 'grass') && !steht(x, z, 0.75) ? 1 : 0; gras[j * n + i] = frei[j * n + i] && !(Math.abs(x - cx) < 6 && Math.abs(z - cz) < 6) && !hart.some((f) => f.k === 'weg' && x > f.x0 - 0.7 && x < f.x1 + 0.7 && z > f.z0 - 0.7 && z < f.z1 + 0.7) ? 1 : 0; }
    const bahn = []; for (let j = 1; j < n; j += 2) { let a = -1; for (let i = 0; i <= n; i++) { const g = i < n && gras[j * n + i]; if (g && a < 0) a = i; if (!g && a >= 0) { if (i - a > 9) bahn.push([a + 2, i - 4, j]); a = -1; } } }
    const weg = (a, b) => { const v = new Int32Array(n * n).fill(-1), q = [a]; v[a] = a; for (let h = 0; h < q.length; h++) { const c = q[h]; if (c === b) break; const x = c % n, y = (c - x) / n; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const i = x + dx, k = y + dy, e = k * n + i; if (i < 0 || k < 0 || i >= n || k >= n || !frei[e] || v[e] >= 0 || (dx && dy && (!frei[y * n + i] || !frei[k * n + x]))) continue; v[e] = c; q.push(e); } } if (v[b] < 0) return null; const o = []; for (let c = b; c !== a; c = v[c]) o.push([P(c % n), Q((c - c % n) / n)]); return o.reverse().filter((_, k, l) => k % 2 === 1 || k === l.length - 1); };
    return { bahn, weg, P, Q, n };
  }
  function* maeher(p, c) {
    const M = plan(c[0], c[1]); if (M.bahn.length < 4) { p.dead = true; return; } let i = Math.floor(Math.random() * M.bahn.length), hin = true; const at = ([a, b, j], e) => (e ? j * M.n + b : j * M.n + a); [p.x, p.z] = [M.P(M.bahn[i][0]), M.Q(M.bahn[i][2])]; p.hid = false; let pos = at(M.bahn[i], 0);
    for (;;) {
      const b = M.bahn[i], von = at(b, hin ? 0 : 1), nach = at(b, hin ? 1 : 0), w = pos === von ? [] : M.weg(pos, von);
      if (w) { yield* W0().path(p, w, 1.5); pos = von; const mid = (M.P(b[0]) + M.P(b[1])) / 2; if (hoehe(mid, M.Q(b[2])) > 0.3) { p.maeht = true; yield* W0().go(p, M.P(hin ? b[1] : b[0]), M.Q(b[2]), 1.35); p.maeht = false; pos = nach; stat.gemaeht++; } if (Math.random() < 0.08) say(p, pick(T.maeh), 0, 2.6); }
      i = (i + 1) % M.bahn.length; hin = !hin; if (Math.random() < 0.1) yield* W0().wait(p, rnd(2, 5)); while (spaet() > 1) { p.v = 0; if (!p.hid && !X.seen(p.x, CITY.G + 1, p.z, 3)) p.hid = true; yield; } if (p.hid) { while (X.seen(p.x, CITY.G + 1, p.z, 3) && spaet() > 0) yield; p.hid = false; }
    }
  }

  // ---------- Laub ----------
  function laubStart() {
    laub = []; blatt = []; const [W, D] = X.size(), L = CITY.foot.filter((f) => /^tree_(s|s2|k|b|o2)$/.test(f.k) && f.x1 > -46 && f.x0 < W + 46 && f.z1 > -46 && f.z0 < D + 46);
    L.forEach((f, i) => { if (laub.length >= (MOBILE ? 18 : 60)) return; const x = (f.x0 + f.x1) / 2, z = (f.z0 + f.z1) / 2, s = ringS(12.5, x, z), q = ringPos(12.5, s), dx = q[0] - x, dz = q[1] - z, d = Math.hypot(dx, dz) || 1, r = d < 4 ? 0.95 : 0, a = X.hsh(i * 3.7) * 6.28, px = x + (r ? dx / d * r : Math.cos(a) * 1.1), pz = z + (r ? dz / d * r : Math.sin(a) * 1.1); if (CITY.foot.some((g) => g !== f && !/^(weg|tree|cloud|flower|baumscheibe)/.test(g.k) && px > g.x0 - 0.45 && px < g.x1 + 0.45 && pz > g.z0 - 0.45 && pz < g.z1 + 0.45 && g.y0 < CITY.G + 1.5) || CITY.net.road(px, pz)) return; laub.push({ x: px, z: pz, tx: x, tz: z, h: f.y1 - CITY.G, n: X.hsh(i * 1.9) * 0.9, r: X.hsh(i) * 6.28, y: X.surf(px, pz) === 'walk' ? 0.11 : -0.01, s, nah: r > 0, sp: 0.6 + X.hsh(i * 5.1) * 0.9, k: f.k === 'tree_k' ? 1 : f.k === 'tree_o2' ? 2 : 0 }); });
  }
  function* laubmann(p) {   // recht das Laub der Straßenbäume zusammen und nimmt es mit
    const L = ringLen(12.5); let s = Math.random() * L; [p.x, p.z] = ringPos(12.5, s); p.hid = false; let voll = 0;
    for (;;) {
      s = ringS(12.5, p.x, p.z); const m = laub.filter((q) => q.nah && q.n > 0.4).map((q) => { const d = Math.abs(q.s - s) % L; return { q, w: q.n * 22 - Math.min(d, L - d) }; }).sort((a, b) => b.w - a.w)[0];
      if (!m) { yield* W0().ring(p, 12.5, (s + 6) % L); yield* W0().wait(p, 2); continue; } const q = m.q; yield* W0().ring(p, 12.5, q.s); const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 5) { yield; continue; } yield* W0().go(p, q.x - dx / d * 1.15, q.z - dz / d * 1.15);
      const a = Math.atan2(q.x - p.x, q.z - p.z); p.pose = 'rechen'; let t = 0; const n0 = q.n; while (q.n > 0.02) { const dt = yield; t += dt; p.v = 0; W0().turn(p, a, dt); q.n = Math.max(0, n0 - t * 0.13); } q.n = 0; p.pose = 'griff2'; yield* W0().wait(p, 0.8, a); p.pose = null; voll++; stat.laub++; if (Math.random() < 0.3) say(p, pick(T.laub), 0, 2.6);
      if (voll >= 3) { const b = CITY.bins.filter((e) => e.x < 1e3 && Math.hypot(e.x - p.x, e.z - p.z) < 22).sort((e, f) => Math.hypot(e.x - p.x, e.z - p.z) - Math.hypot(f.x - p.x, f.z - p.z))[0]; if (b) { yield* W0().ring(p, 12.5, ringS(12.5, b.x, b.z)); p.pose = 'griff2'; yield* W0().wait(p, 1.4, Math.atan2(b.x - p.x, b.z - p.z)); p.pose = null; } voll = 0; }
    }
  }

  // ---------- Verkehr: Raser, Rotfahrer, Polizeikontrolle, Taxi ----------
  const ruhig = () => CITY.net.alarm || (CITY.jagd || []).some((c) => c.fahrt === undefined && !c.leer && c.v > 0.5);
  const normal = (c) => !c.bus && !c.post && !c.linie && !c.taxi && !c.blau && !c.geparkt && c.hl < 3.2 && !/police|fin|swat|_x|truck/.test(c.k);
  function route(c, z) {   // nächste Straße auf dem kürzesten Weg zum Ziel-Auto
    const start = Object.values(c.e.b.arms).filter((e) => e.b !== c.e.a), q = start.map((e) => [e, e]), da = new Set(start); for (let h = 0; h < q.length; h++) { const [e, f] = q[h]; if (e === z.e) return f; for (const n of Object.values(e.b.arms)) if (n.b !== e.a && !da.has(n)) { da.add(n); q.push([n, f]); } } return start[0];
  }
  const parken = (c, on, art) => { c.geparkt = on; if (!on) c.sperr = false; void art; };
  function halt(c) {   // Haken: fährt rechts ran, sobald ein freies Stück Straße da ist
    if (c.T || !c.halt) return 99; const e = c.e, h = c.halt; if (h.e !== e) { h.e = e; h.d = null; if (!e.outer && e.L > 22) { const a = Math.max(c.d + 6, 9), b = e.L - 11; for (let d = a; d < b; d += 1.5) if (!(e.zeb && d > e.zeb.d - 8 && d < e.zeb.d + 6) && !CITY.stops.some((s) => s.e === e && Math.abs(s.d - d) < 11)) { h.d = d; break; } } }
    if (h.d === null) return 99; const r = h.d - c.d; if (r < 7) c.geparkt = true; if (r > 0.12 || c.v > 0.25) return Math.max(0, r); h.da = true; return 0;
  }
  function verkehr(dt) {
    for (const c of CITY.cars) { if (c.eile > 0) { c.eile -= dt; if (c.beiRot) { c.beiRot = 0; c.rotSuender = true; stat.rot++; } } if (c.taxi) taxi(c, dt); }
    if (ruhig()) { if (fall) fertig(); return; } cool -= dt;
    if (!fall) {
      if (cool > 0) return; const pol = CITY.cars.filter((c) => c.k === 'car_police' && !c.T), l = CITY.cars.filter((c) => normal(c) && !c.hook); if (!l.length) { cool = 10; return; }
      const P = pol.length ? pick(pol) : null, c = P && Math.random() < 0.75 ? l.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[Math.floor(Math.random() * Math.min(3, l.length))] : pick(l);
      c.eile = rnd(9, 15); c.rot = Math.random() < 0.6; c.rotSuender = false; stat.geflitzt++; if (Math.random() < 0.6) say(c, pick(T.eilig), 0, 2); fall = { c, P, ph: 'raser', t: 0 }; return;
    }
    const f = fall, c = f.c; f.t += dt; if (!CITY.cars.includes(c)) { fertig(); return; }
    if (f.ph === 'raser') {
      const P = f.P && CITY.cars.includes(f.P) ? f.P : null; if (P && f.t > 2 && Math.hypot(P.x - c.x, P.z - c.z) < 46 && !P.hook) { f.ph = 'jagd'; f.t = 0; P.blau = true; P.rot = true; P.folgt = c; P.wahl = (q) => route(q, c); if (!P.T && !P.ok) P.next = route(P, c); X.ton(660, 0.2); }
      else if (f.t > 16) fertig(rnd(8, 20));
    } else if (f.ph === 'jagd') {
      const P = f.P; P.rot = true; if (Math.floor(f.t * 2) !== Math.floor((f.t - dt) * 2) && f.t < 14) X.ton(Math.floor(f.t * 2) % 2 ? 660 : 495, 0.42, Math.hypot(P.x - X.eye()[0], P.z - X.eye()[2]));
      if (f.t > 2.5 && !c.halt) { c.halt = {}; c.hook = halt; c.eile = 0; c.rot = false; say(c, pick(T.erwischt), 1, 2.2); }
      if (c.halt && c.halt.da && P.e === c.e && !P.T && c.d - P.d < c.hl + P.hl + 4.5 && P.d < c.d) { P.halt = { e: P.e, d: P.d + 0.2 }; P.geparkt = true; P.hook = () => (P.geparkt ? 0 : 99); if (P.v < 0.15) { f.ph = 'kontrolle'; f.t = 0; kontrolle(f); } }
      else if (f.t > 75) fertig(rnd(10, 20));
    } else if (f.t > 60) fertig(20);
  }
  function kontrolle(f) {
    const { c, P } = f; stat.gestoppt++; const st = (q, x, z) => world(q, x, z);
    f.p = W0().actor({ body: 'p_torso_broad', hair: null, hat: 'p_muetze_pol', acc: ['p_polizei'], bag: false, h: 1.02, w: 1.04, uni: 'pol', tint: [[0.62, 0.74, 0.88], [0.12, 0.17, 0.3], [0.86, 0.66, 0.5], [0.35, 0.22, 0.12]], role: 'verkehr', sp: 1.7, lade: true }, function* (p) {
      yield* W0().wait(p, 1.6); [p.x, p.z] = st(P, -1.45, 0.3); p.yaw = P.yaw - Math.PI / 2; P.leer = true; p.hid = false; yield* W0().wait(p, 0.5); const B = [c.x, c.z]; yield* W0().path(p, [st(c, -1.75, -c.hl - 0.4), st(c, -1.6, 0.1)]); const a = Math.atan2(B[0] - p.x, B[1] - p.z); yield* W0().wait(p, 0.4, a);
      p.pose = 'talk'; say(p, pick(c.rotSuender ? T.rot : T.raser), 2, 3); yield* W0().wait(p, 3.4, a); p.pose = null; say(c, pick(T.aus), 1, 2.6); yield* W0().wait(p, 3, a); p.pose = 'hammer0'; p.sub = null; yield* W0().wait(p, 2.6, a); p.pose = 'griff'; say(p, pick(T.zettel), 2, 2.6); yield* W0().wait(p, 2, a); p.pose = null;
      c.geparkt = false; c.halt = null; c.hook = null; yield* W0().path(p, [st(P, -1.75, P.hl + 0.4), st(P, -1.45, 0.3)]); yield* W0().wait(p, 0.4, P.yaw + Math.PI / 2); p.hid = true; P.leer = false; p.dead = true; if (fall === f) fertig(rnd(22, 45));
    });
  }
  function fertig(t = 15) {
    const f = fall; fall = null; cool = t; if (!f) return; const { c, P } = f; if (f.p && !f.p.hid) f.p.dead = true;
    if (c.halt) { c.halt = null; c.hook = null; c.geparkt = false; } c.eile = 0; c.rot = false; if (P) { P.blau = false; P.rot = false; P.folgt = null; P.wahl = null; P.geparkt = false; P.halt = null; P.hook = null; P.leer = false; }
  }
  function taxi(c, dt) {   // hält am Rand, ein Fahrgast steigt aus und geht nach Hause
    const q = c.taxi; q.cd -= dt; if (q.cd > 0 || ruhig() || spaet() > 1) return; if (!c.halt) { c.halt = {}; c.hook = halt; q.t = 0; } if (!c.halt.da) { if ((q.t += dt) > 70) { c.halt = null; c.hook = null; c.geparkt = false; q.cd = 20; } return; }
    if (!q.p) { const h = CITY.poi.home.filter((e) => Math.hypot(e.pts[0][0] - c.x, e.pts[0][1] - c.z) < 45)[0]; q.p = W0().actor({ role: 'fahrgast', bag: true }, function* (p) { const w = W0(); yield* w.wait(p, 1.4); [p.x, p.z] = world(c, -1.35, -0.5); p.yaw = c.yaw - Math.PI / 2; p.hid = false; yield* w.wait(p, 0.7); const e = world(c, -3, -0.5); yield* w.go(p, e[0], e[1]); q.ab = true; yield* w.wait(p, 0.8, c.yaw + Math.PI / 2); if (h && !CITY.net.road(p.x, p.z)) { yield* w.ring(p, 12.5, h.s); yield* w.path(p, h.pts); } p.hid = true; p.dead = true; }); q.t = 0; q.ab = false; }
    else if (q.ab || (q.t += dt) > 14) { q.p = null; q.cd = rnd(30, 60); c.halt = null; c.hook = null; c.geparkt = false; }
  }
  function streife() {   // zwei Polizisten zu Fuß, halten ab und zu jemanden an
    const L = () => ringLen(12.5), look = () => ({ body: 'p_torso_broad', hair: null, hat: 'p_muetze_pol', acc: ['p_polizei'], bag: false, h: rnd(1, 1.05), w: 1.04, uni: 'pol', tint: [[0.62, 0.74, 0.88], [0.12, 0.17, 0.3], pick([[0.96, 0.82, 0.7], [0.66, 0.46, 0.32], [0.86, 0.66, 0.5]]), [0.3, 0.2, 0.12]] }), spur = [];
    const a = W0().actor({ ...look(), role: 'streife', sp: 1.2, lat: 0.35 }, function* (p) {
      let s = L() * 0.62, dir = 1, cd = 8; [p.x, p.z] = ringPos(12.5, s); p.hid = false;
      for (;;) {
        s = (s + dir * 1.2 + L()) % L(); const [x, z, tx, tz] = ringPos(12.5, s); while (CITY.net.road(x, z) && !CITY.net.road(p.x, p.z) && !CITY.net.mayWalk(x, z)) { p.v = 0; const dt = yield; cd -= dt; } const t0 = p.t; yield* W0().go(p, x + tz * 0.35 * dir, z - tx * 0.35 * dir, CITY.net.road(x, z) ? 2.2 : 1.2, true); cd -= p.t - t0;
        if (cd < 0 && !CITY.net.road(p.x, p.z)) { const q = CITY.peds.find((e) => !e.hid && !e.re && !e.chat && !e.pre && e.st === 'ring' && !e.dog && e.role !== 'jog' && Math.hypot(e.x - p.x, e.z - p.z) < 3.4 && !CITY.net.road(e.x, e.z)); if (q) { cd = rnd(22, 40); stat.streife++; X.life.react(q, 'stare', 8.2, p); const w = () => Math.atan2(q.x - p.x, q.z - p.z); p.pose = 'haltzeig'; say(p, pick(T.streife), 1, 2.8); yield* W0().wait(p, 3, w()); p.pose = null; say(q, pick(T.antwort), 1, 2.6); yield* W0().wait(p, 2.9, w()); say(p, pick(T.gut), 1, 2.2); p.pose = 'salut'; yield* W0().wait(p, 1.6, w()); p.pose = null; } }
        if (Math.random() < 0.02) dir *= -1;
      }
    });
    W0().actor({ ...look(), role: 'streife', sp: 1.2 }, function* (p) { while (a.hid) yield; p.x = a.x; p.z = a.z; p.hid = false; for (;;) { const dt = yield, l = spur[spur.length - 1]; if (!l || Math.hypot(l[0] - a.x, l[1] - a.z) > 0.3) { spur.push([a.x, a.z, a.yaw]); if (spur.length > 12) spur.shift(); } const q = spur[Math.max(0, spur.length - 4)], s = 0.55, gx = q[0] - Math.cos(q[2]) * s, gz = q[1] + Math.sin(q[2]) * s, dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz), v = d < 0.15 ? 0 : Math.min(3.2, d * 2.4); p.v = v; if (v) { p.x += dx / d * Math.min(d, v * dt); p.z += dz / d * Math.min(d, v * dt); } W0().turn(p, v > 0.25 ? Math.atan2(dx, dz) : a.yaw - 0.4, dt, 6); p.look = v < 0.1 ? Math.sin(p.t * 0.9) * 0.6 : 0; } });
  }

  // ---------- Abstand: niemand läuft durch andere Leute oder durch Fahrzeuge (nur die gezeichnete Position weicht aus) ----------
  const HART = /^(lamp|lamp2|ampel|fg_ampel|schild_fgu|igel|sperre|bin|hydrant|planter|bench|sign|halt_schild|wachhaus|scheinwerfer|funkmast|bake|kegel|briefkasten|baumscheibe|mast)/; let dinge = new Map();
  function trennen(dt) {
    const L = []; for (const l of [CITY.peds, X.betrieb.acts, CITY.walk]) for (const p of l) { if (p.hid || p.veh || p.fest && p.fest.an) { p.ox = p.oz = 0; continue; } if (p.plat && p.role !== 'basis' || p.maeh) continue; p.ox = p.ox || 0; p.oz = p.oz || 0; L.push(p); }
    const Z = new Map(), key = (a, b) => a * 512 + b; for (const p of L) { const k = key(Math.floor(p.x), Math.floor(p.z)); if (!Z.has(k)) Z.set(k, []); Z.get(k).push(p); p.fx = p.fz = 0; }
    const fest = (p) => p.pose === 'sit' || p.st === 'act' && p.act === 'sit' || p.room && p.v < 0.05;
    for (const p of L) { if (fest(p)) continue; const a0 = Math.floor(p.x), b0 = Math.floor(p.z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of Z.get(key(a0 + a, b0 + b)) || []) { if (q === p) continue; const eins = q.trupp && q.trupp === p.trupp; if (eins && p.v < 0.1) continue; let dx = p.x + p.ox - q.x - (q.ox || 0), dz = p.z + p.oz - q.z - (q.oz || 0); const d = Math.hypot(dx, dz), R0 = eins ? 0.64 : 0.82; if (d >= R0) continue; if (d < 1e-3) { dx = Math.cos(p.lat * 40 || 1); dz = Math.sin(p.lat * 40 || 1); } const n = Math.hypot(dx, dz), f = (R0 - d) / R0, rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw), s = p.v > 0.2 ? (dx * rx + dz * rz >= 0 ? 1 : -1) * 0.8 : 0; p.fx += (dx / n + rx * s) * f; p.fz += (dz / n + rz * s) * f; } }
    for (const c of CITY.cars) { const b = CITY.idx[c.k].b, l = b[5] + 0.4, w = Math.min(b[3], c.k === 'bus' ? 1.3 : 1.15) + 0.36, s = Math.sin(c.yaw), k = Math.cos(c.yaw); for (const p of L) { const dx = p.x + p.ox - c.x, dz = p.z + p.oz - c.z; if (Math.abs(dx) > l + 1 || Math.abs(dz) > l + 1) continue; const lx = dx * k - dz * s, lz = dx * s + dz * k; if (Math.abs(lx) < w && Math.abs(lz) < l && !(p.lade || p.role === 'fahrgast' || p.role === 'verkehr')) { const e = (lx >= 0 ? 1 : -1) * (w - Math.abs(lx)) * 5; p.fx += k * e; p.fz -= s * e; } } }
    // Masten, Bänke, Sperren und Co.: Wer daran vorbeigeht, macht einen Bogen
    if (dinge.ref !== CITY.foot) { dinge = new Map(); dinge.ref = CITY.foot; for (const f of CITY.foot) if (HART.test(f.k)) { const g = { x: (f.x0 + f.x1) / 2, z: (f.z0 + f.z1) / 2, a: 0, b: 0 }, eng = f.k === 'ampel' || f.k === 'fg_ampel' || f.k === 'schild_fgu' ? 0.3 : f.k === 'baumscheibe' ? 0.6 : 9; g.a = Math.min(eng, (f.x1 - f.x0) / 2) + 0.3; g.b = Math.min(eng, (f.z1 - f.z0) / 2) + 0.3; for (let i = Math.floor(g.x - g.a); i <= Math.floor(g.x + g.a); i++) for (let j = Math.floor(g.z - g.b); j <= Math.floor(g.z + g.b); j++) { const k = key(i, j); if (!dinge.has(k)) dinge.set(k, []); dinge.get(k).push(g); } } }
    for (const p of L) { if (fest(p) || p.st === 'leg' || p.st === 'act' || p.room) continue; const X0 = p.x + p.ox, Z0 = p.z + p.oz; for (const g of dinge.get(key(Math.floor(X0), Math.floor(Z0))) || []) { const dx = X0 - g.x, dz = Z0 - g.z, ex = g.a - Math.abs(dx), ez = g.b - Math.abs(dz); if (ex <= 0 || ez <= 0) continue; if (ex < ez) p.fx += (dx >= 0 ? 1 : -1) * ex * 5; else p.fz += (dz >= 0 ? 1 : -1) * ez * 5; } }
    const nk = Math.min(1, dt * 6), ab = Math.exp(-dt * 1.3); for (const p of L) { if (p.v > 0.2) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw), z = p.fx * s + p.fz * c; if (z < 0) { p.fx -= s * z; p.fz -= c * z; } }   // wer geht, wird nur zur Seite geschoben, nie nach hinten (sonst läuft er auf der Stelle)
     
      const gx = p.fx ? p.ox + p.fx * 0.5 : p.ox * ab, gz = p.fz ? p.oz + p.fz * 0.5 : p.oz * ab; let x = p.ox + (gx - p.ox) * nk, z = p.oz + (gz - p.oz) * nk; const d = Math.hypot(x, z); if (d > 0.95) { x *= 0.95 / d; z *= 0.95 / d; } if (!p.room && !p.plat && CITY.net.road(p.x + x, p.z + z) !== CITY.net.road(p.x, p.z) && CITY.net.road(p.x + x, p.z + z)) { x *= 0.5; z *= 0.5; } p.ox = x; p.oz = z; }
    for (const t of CITY.tueren) { const auf = (l) => l.some((p) => !p.hid && !p.room && Math.abs(p.x - t.x) < 1.7 && Math.abs(p.z - t.z) < 1.7 && Math.hypot(p.x - t.x, p.z - t.z) < 1.55); t.a = Math.max(0, Math.min(1, t.a + (auf(CITY.peds) || auf(X.betrieb.acts) ? dt : -dt) * 2.2)); }
  }
  // ---------- Echte Bewegung (5.4): Schrittfolge und Blickrichtung richten sich nach dem, was man sieht ----------
  // p.vm = Tempo (negativ = rückwärts), p.phv = Schrittphase, p.yv = gezeichnete Richtung. So läuft niemand mehr auf der Stelle oder kreiselt.
  function bewegung(dt) {
    if (dt <= 0) return; const tu = (p) => {
      if (p.hid) { p.mx = undefined; p.yv = undefined; p.vm = 0; return; } const x = p.x + (p.ox || 0), z = p.z + (p.oz || 0);
      if (p.phv === undefined) p.phv = p.ph || 0; let v = 0; if (p.veh) v = p.v || 0; else if (p.mx !== undefined) { const dx = x - p.mx, dz = z - p.mz, d = Math.hypot(dx, dz); if (d < 0.9) { v = d / dt; if (v > 0.15 && dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) < -0.35 * d) v = -v; } }
      p.mx = x; p.mz = z; p.vm = (p.vm || 0) + (Math.max(-6, Math.min(6, v)) - (p.vm || 0)) * Math.min(1, dt * 11); if (Math.abs(p.vm) < 0.05 && v === 0) p.vm = 0; const l = Math.max(0, Math.min(1, (Math.abs(p.vm) - 1.7) / 1.4)); p.phv += p.vm * (4.2 - l * 1.15) * dt;
      if (p.yv === undefined || p.veh) p.yv = p.yaw; else { const a = Math.atan2(Math.sin(p.yaw - p.yv), Math.cos(p.yaw - p.yv)), m = 5.6 * dt; p.yv += Math.max(-m, Math.min(m, a * Math.min(1, dt * 11))); }
    };
    for (const l of [CITY.peds, X.betrieb.acts, CITY.walk]) for (const p of l) tu(p);
  }
  const licht = (glow, I) => { void I; for (const c of CITY.cars) if (c.blau) glow(c.x, CITY.G + 1.8, c.z, 1.6, 0, 0, 0, [0.3, 0.5, 1], 0.8); };

  // ---------- Aufbau und Takt ----------
  function start() {
    fall = null; cool = 10; rollo = {}; laubStart(); grasStart();
    for (const c of CITY.cars) if (c.k === 'car_taxi') c.taxi = { cd: rnd(8, 25), p: null };
    const arb = (o) => ({ bag: false, body: 'p_torso_broad', hat: 'p_cap', hair: null, acc: ['p_weste'], tint: [[0.3, 0.55, 0.32], [0.25, 0.3, 0.26], pick([[0.86, 0.66, 0.5], [0.42, 0.28, 0.2], [0.96, 0.82, 0.7]]), [0.28, 0.5, 0.3]], ...o });
    const E = [0, 3].slice(0, MOBILE ? 1 : 2); if (X.schnee() < 0.15) for (const i of E) if (CITY.corn && CITY.corn[i]) W0().actor(arb({ role: 'maeher', maeh: true, sp: 1.35, plat: true, gy: 0 }), (p) => maeher(p, CITY.corn[i]));
    if (X.schnee() < 0.15 && laub.some((q) => q.nah)) W0().actor(arb({ role: 'laub', rechen: true, sp: 1.3 }), laubmann);
    if (!(X.S.sturz && X.S.sturz.dikt)) streife();
    for (const b of CITY.einb) if (/^f_h(09|10|13)$/.test(b.k)) W0().actor({ bag: false, role: 'verkauf', room: b.k, hat: b.k === 'f_h13' ? 'p_cap' : null, acc: ['p_schuerze'], sp: 0.8 }, function* (p) { const at = (x, z) => world(b, x, z); [p.x, p.z] = at(-1, -2.75); p.yaw = b.yaw; for (;;) { p.hid = zu(b.k) && (rollo[b.k] || 0) > 0.95; if (p.hid) { yield; continue; } const q = at(rnd(-2.2, 1.2), -2.75); yield* W0().go(p, q[0], q[1], 0.8); const kunde = [...CITY.peds, ...X.betrieb.acts].some((q) => q !== p && !q.hid && !q.unt && Math.hypot(q.x - b.x, q.z - b.z) < 7 && (q.v || 0) < 0.3); p.pose = kunde ? 'talk' : 'hammer0'; yield* W0().wait(p, rnd(3, 8), b.yaw);   // redet nur, wenn jemand davor steht; sonst räumt er ein
        p.pose = null; } });
  }
  function sim(dt) {
    wT += dt; if (wT > 0.5) { const w = wT / 420; wT = 0; for (let i = 0; i < N * N; i++) if (H[i] < 1) H[i] = Math.min(1, H[i] + w); dirty = true; }   // nach etwa sieben Minuten ist Schluss mit Wachsen
    for (const p of X.betrieb.acts) if (p.maeh && !p.hid) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); if (p.maeht) { maehen(p.x + s * 1.9, p.z + c * 1.9, 0.95); if (blatt.length < 40 && Math.random() < dt * 14 && X.seen(p.x, CITY.G, p.z)) blatt.push({ x: p.x + s * 1.5 + c * 0.6, y: 0.3, z: p.z + c * 1.5 - s * 0.6, vx: c * 1.4, vy: 1.2, vz: -s * 1.4, t: 0, c: [0.45, 0.75, 0.26], g: 1 }); } }
    for (const q of laub) if (q.n < 1) q.n = Math.min(1, q.n + dt * q.sp / 260);
    if (X.schnee() > 0.15) { for (const p of X.betrieb.acts) if (/^(maeher|laub)$/.test(p.role) && !X.seen(p.x, CITY.G + 1, p.z, 3)) p.dead = true; }   // im Schnee wird weder gemäht noch gerecht
    if (X.schnee() < 0.15 && (blT += dt) > (MOBILE ? 0.5 : 0.22)) { blT = 0; const e = X.eye(), l = laub.filter((q) => Math.hypot(q.tx - e[0], q.tz - e[2]) < 42); if (l.length && blatt.length < (MOBILE ? 14 : 34)) { const q = pick(l), a = Math.random() * 6.28, r = Math.random() * 1.1; blatt.push({ x: q.tx + Math.cos(a) * r, y: q.h * rnd(0.55, 0.9), z: q.tz + Math.sin(a) * r, vx: 0.18, vy: -0.75, vz: 0.1, t: 0, c: q.k === 1 ? [1, 0.72, 0.84] : pick([[0.93, 0.62, 0.18], [0.85, 0.44, 0.16], [0.95, 0.78, 0.3], [0.62, 0.74, 0.3]]), ph: Math.random() * 6 }); } }
    for (const b of blatt) { b.t += dt; if (b.g) b.vy -= 5 * dt; else { b.x += Math.sin(b.t * 2.6 + b.ph) * dt * 0.7; b.z += Math.cos(b.t * 2.1 + b.ph) * dt * 0.6; } if (b.y > 0.12 || b.vy > 0) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; } else b.lag = (b.lag || 0) + dt; } blatt = blatt.filter((b) => (b.lag || 0) < (b.g ? 0.8 : 3) && b.t < 14);
    for (const k in ROLLO) { const g = CITY.gast.find((q) => q.k === k), innen = g ? X.betrieb.acts.some((p) => p.role === 'esser' && p.drin === g && !p.hid) : k === 'b_post' && X.betrieb.acts.some((p) => p.role === 'kunde' && p.drin && !p.hid); const z = zu(k) && !innen ? 1 : 0; const v = rollo[k] === undefined ? z : rollo[k]; rollo[k] = z > v ? Math.min(1, v + dt * 0.35) : Math.max(0, v - dt * 0.35); }
    verkehr(dt);
  }
  function draw(D) {   // D: { cityPart, m4, box, eye }
    const { cityPart, m4 } = D, nah = (x, z, d) => Math.hypot(x - D.eye[0], z - D.eye[2]) < d;
    if (X.schnee() < 0.2) for (const q of laub) if (q.n > 0.12 && nah(q.x, q.z, MOBILE ? 55 : 95) && X.seen(q.x, CITY.G, q.z, 1.5)) cityPart(q.n < 0.42 ? 'laub1' : q.n < 0.75 ? 'laub2' : 'laub3', m4.mul(m4.tr(q.x, CITY.G + q.y, q.z), m4.mul(m4.ry(q.r), m4.sc(0.85 + q.n * 0.35, 0.5 + q.n * 0.6, 0.85 + q.n * 0.35))));
    for (const t of CITY.tueren) if (t.kranz && t.kst <= X.stufe() + 0.5 && nah(t.x, t.z, MOBILE ? 45 : 110) && X.seen(t.x, CITY.G + 1, t.z, 2)) { const a = t.a * t.a * (3 - 2 * t.a); cityPart(t.kranz, m4.mul(m4.mul(m4.tr(t.x, CITY.G + 2.1, t.z), m4.ry(t.yaw)), m4.mul(m4.mul(m4.tr(-t.w / 2, 0, 0.05), m4.ry(-a * 1.75)), m4.tr(t.w / 2, 0, t.a > 0.01 ? 0.19 : 0)))); }
    for (const t of CITY.tueren) if (t.a > 0.01 && nah(t.x, t.z, MOBILE ? 45 : 90) && X.seen(t.x, CITY.G + 1, t.z, 2)) { const M = m4.mul(m4.tr(t.x, CITY.G + 0.25, t.z), m4.ry(t.yaw)), a = t.a * t.a * (3 - 2 * t.a), w = t.w / 1.5; cityPart('flur', m4.mul(M, m4.mul(m4.tr(0, 0, 0.005), m4.sc(w, 1, 0.5)))); cityPart('tuer_haus', m4.mul(M, m4.mul(m4.mul(m4.tr(-t.w / 2, 0, 0.05), m4.ry(-a * 1.75)), m4.sc(w, 1, 1))), t.t); }   // Haustüren schwingen auf
    for (const b of blatt) if (b.y > 0) { const w = Math.sin(b.t * 5 + (b.ph || 0)); D.box(b.x, CITY.G + b.y, b.z, 0.12, 0.02 + Math.abs(w) * 0.08, 0.1, ...b.c, 0); }
    for (const p of X.betrieb.acts) if (p.maeh && !p.hid && X.seen(p.x, CITY.G, p.z, 2)) cityPart('maeher', m4.mul(m4.mul(m4.tr(p.x, CITY.G + (p.maeht ? Math.sin(R.time * 40) * 0.008 : 0), p.z), m4.ry(p.yaw)), m4.tr(0, 0, 1.8)));
    const laden = (k, r) => { const v = rollo[k] || 0; if (v < 0.02 || R.look === k || !X.seen(r.x, CITY.G + 2, r.z, 7)) return; const M = m4.mul(m4.tr(r.x, r.y === undefined ? CITY.G : r.y, r.z), m4.ry(r.yaw)), h = 2.85, z = /^f_/.test(k) ? 0.27 : 0.14; for (const [a, b] of ROLLO[k]) cityPart('rollo', m4.mul(M, m4.mul(m4.tr((a + b) / 2, 0.25 + h * (1 - v), z), m4.sc(b - a, h * v, 1)))); if (v > 0.9) { const [a, b] = ROLLO[k][ROLLO[k].length - 1]; cityPart('schild_zu', m4.mul(M, m4.tr((a + b) / 2, 1.5, z + 0.07))); } };
    for (const k in CITY.rooms) if (ROLLO[k]) laden(k, CITY.rooms[k]); for (const b of CITY.einb) if (ROLLO[b.k]) laden(b.k, b);
    { const r = CITY.rooms.b_fries; if (r && nah(r.x, r.z, 60) && X.seen(r.x, CITY.G + 1, r.z, 6)) for (const [x, ph] of [[-0.75, 0], [1.25, 2]]) { const q = world(r, x, -7.3); cityPart('spiess', m4.mul(m4.tr(q[0], r.y + 1.44, q[1]), m4.ry(R.time * (zu('b_fries') ? 0 : 0.8) + ph))); } }   // Dönerspieße drehen sich
    for (const c of CITY.cars) if (c.blau && X.seen(c.x, CITY.G + 1, c.z, 3)) { const an = Math.floor(R.time * 7) % 2; for (const s of [-1, 1]) if ((s > 0) === !!an) { const q = world(c, s * 0.32, 0.12); D.box(q[0], CITY.G + 1.66, q[1], 0.5, 0.2, 0.28, 0.35, 0.6, 1, 1, c.yaw); if (D.glow) D.glow(q[0], CITY.G + 1.7, q[1], [0.3, 0.55, 1], 2.2); } }
  }
  return { bewegung, trennen, licht, start, sim, draw, spaet, bisMorgen, zu, essenZu: () => ['b_burger', 'b_fries', 'b_cafe'].every(zu), grasTex, stat, get laub() { return laub; }, get blatt() { return blatt; }, get fall() { return fall; }, rollo: () => rollo, hoehe, plan, los: () => { cool = 0; } };
}
