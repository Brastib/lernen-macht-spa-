// Erzbomber – Winterdienst und Winterstimmung (ab 6.19): Schneeschipper vor den Türen, Schneeschieber auf dem Gehweg, Räumfahrzeug auf der Straße,
// Schneehaufen, Deko-Trupp, Straßenmusiker und eine Schneeballschlacht. Alles hängt an der Schneehöhe und der Weihnachtszeit aus erzwinter.js.
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const T = {
  schipp: ['Kaum fertig, schneit es wieder.', 'Mein Rücken sagt: Frühling, bitte.', 'So, hier rutscht keiner mehr aus.', 'Noch eine Schippe. Und noch eine.', 'Vorsicht, glatt!', 'Weiße Weihnachten. Wer hat das bestellt?', 'Danach gibt es Kakao.'],
  salz: ['Damit keiner ausrutscht.', 'Eine Handvoll hier, eine Handvoll da.', 'Gleich taut es.', 'Vorsicht, hier war es spiegelglatt!'],
  schieb: ['Platz da, der Schnee kommt!', 'Freie Bahn!', 'Schön gerade schieben.', 'Einmal bis zur Ecke und zurück.'],
  deko: ['Ein Stück höher!', 'Hängt das gerade?', 'Jetzt noch die Lichter!', 'Morgen leuchtet hier alles.'], ab: ['Schade, schon vorbei.', 'Vorsichtig, die Kugeln!', 'Bis nächstes Jahr, Lichterkette.'],
  ball: ['Treffer!', 'Daneben!', 'Na warte!', 'Das gibt Rache!', 'Hihi!'], musik: ['Danke schön!', 'Und jetzt eins zum Mitsingen!', 'Frohe Weihnachten!'],
};

export function createRaeumen(X) {   // X: { CITY, R, S, MOBILE, betrieb, winter, life, ringLen, ringPos, ringS, say, seen, eye, part, DS }
  const { CITY, R, MOBILE, winter, ringLen, ringPos } = X, W = () => X.betrieb.werk, liegt = () => winter.menge() > 0.1, nacht = () => X.spaet() > 1;
  let haufen = [], flug = [], hauch = 0, stat = { schipp: 0, schieb: 0, strasse: 0, haufen: 0, salz: 0 }, deko = [], musiker = null, kinder = [];
  const frei = (x, z, r) => !CITY.net.road(x, z) && !CITY.net.road(x + r, z) && !CITY.net.road(x - r, z) && !CITY.net.road(x, z + r) && !CITY.net.road(x, z - r) && !CITY.foot.some((f) => f.k !== 'weg' && f.y0 < CITY.G + 1.5 && f.y1 > CITY.G + 0.15 && x + r > f.x0 && x - r < f.x1 && z + r > f.z0 && z - r < f.z1) && !CITY.net.zebras.some((q) => Math.hypot(q.x - x, q.z - z) < 7) && !CITY.stops.some((q) => q.wait.some((w) => Math.hypot(w.x - x, w.z - z) < 1.6));
  function haeufen(x, z, n) {   // Schnee landet auf einem Haufen am Rand; ein naher Haufen wächst weiter
    let h = haufen.find((q) => Math.hypot(q.x - x, q.z - z) < 1.7); if (!h) { if (haufen.length >= (MOBILE ? 26 : 70) || !frei(x, z, 0.4)) return; h = { x, z, n: 0, art: Math.floor(Math.random() * 4), yaw: Math.random() * 6.283 }; haufen.push(h); stat.haufen++; } h.n = Math.min(1.25, h.n + n);
    if (X.seen(x, CITY.G + 1, z, 2)) for (let i = 0; i < 4; i++) X.part({ k: 0, x: x + rnd(-0.3, 0.3), y: CITY.G + 0.7, z: z + rnd(-0.3, 0.3), vx: rnd(-0.6, 0.6), vy: rnd(0.8, 1.8), vz: rnd(-0.6, 0.6), s: 0.09, c: [0.93, 0.96, 1], e: 0, life: 0.6, t: 0, rot: 0, rs: 2 });
  }
  const weste = (o) => ({ body: 'p_torso_broad', hair: null, hat: pick(['x_bommel_a', 'x_bommel_b', 'x_bommel_c']), acc: ['p_weste', 'x_schal_' + pick(['a', 'b', 'c'])], bag: false, ...o });

  function* schipper(p) {   // räumt den Weg von einer Haustür bis zum Gehweg frei
    yield* W().wait(p, rnd(0, 12));
    for (;;) {
      while (!liegt() || nacht()) { p.hid = true; yield* W().wait(p, 4); }
      const l = [...CITY.poi.home, ...CITY.poi.work, ...CITY.poi.shop].filter((q) => q.pts.length && !(q.rT > R.time)); if (!l.length) { yield* W().wait(p, 6); continue; } const q = pick(l); q.rT = R.time + 260;
      const g = ringPos(12.5, q.s), t0 = q.pts[Math.min(1, q.pts.length - 1)], l0 = Math.hypot(g[0] - t0[0], g[1] - t0[1]) || 1, tuer = [t0[0] + (g[0] - t0[0]) / l0 * 1.1, t0[1] + (g[1] - t0[1]) / l0 * 1.1], L = Math.hypot(g[0] - tuer[0], g[1] - tuer[1]), dx = (g[0] - tuer[0]) / L, dz = (g[1] - tuer[1]) / L, a = Math.atan2(dx, dz);
      if (p.hid) { p.x = tuer[0]; p.z = tuer[1]; p.hid = false; } else { yield* W().ring(p, 12.5, q.s); yield* W().go(p, tuer[0], tuer[1]); } let n = 0;
      for (let d = 0.6; d < L - 0.2 && liegt(); d += 0.75) {
        yield* W().go(p, tuer[0] + dx * (d - 0.55), tuer[1] + dz * (d - 0.55), 0.9); p.pose = 'schaufel'; p.t = 0; yield* W().wait(p, 1.25, a);
        for (const s of [-0.5, 0, 0.5]) winter.raeum(tuer[0] + dx * (d + 0.4) - dz * s, tuer[1] + dz * (d + 0.4) + dx * s, 0.42); if (n++ % 2 === 0) { const sg = n % 4 < 2 ? 1 : -1; haeufen(tuer[0] + dx * d - dz * 1.5 * sg, tuer[1] + dz * d + dx * 1.5 * sg, 0.24); } yield* W().wait(p, 0.57, a); stat.schipp++; p.pose = null;
      }
      if (Math.random() < 0.6) X.say(p, pick(T.schipp), 0, 3); { const g = X.V().geste(p, { nach: 'arbeit' }); p.pose = g && g.art === 'p' ? g.k : null; yield* W().wait(p, g ? g.dur : 1.5, a); } p.pose = null; yield* W().go(p, g[0], g[1]);
    }
  }
  function* schieber(p) {   // schiebt den Gehweg in Bahnen frei, am Ende kippt er den Schnee an den Bordstein
    const L = ringLen(12.5); p.s0 = Math.random() * L; let i = 0;
    for (;;) {
      while (!liegt() || nacht()) { p.hid = true; p.arbeitet = false; yield* W().wait(p, 4); }
      const lang = rnd(11, 19), o = [12, 12.9][i % 2]; if (p.hid) { [p.x, p.z] = ringPos(o, p.s0); p.hid = false; } const von = X.ringS(o, p.x, p.z), nach = (von + (Math.floor(i / 2) % 2 ? -1 : 1) * lang * (i % 2 ? -1 : 1) + L) % L;
      p.arbeitet = true; yield* W().ring(p, o, nach, 1.25); p.arbeitet = false; stat.schieb++; const [x, z] = ringPos(o, nach), [hx, hz] = ringPos(11.45, nach); yield* W().wait(p, 0.4, Math.atan2(hx - x, hz - z)); haeufen(hx, hz, 0.42);
      if (Math.random() < 0.35) X.say(p, pick(T.schieb), 0, 2.6); yield* W().wait(p, rnd(0.6, 2)); i++; if (i % 4 === 0) { p.arbeitet = false; yield* W().ring(p, 12.5, (nach + rnd(9, 20)) % L); }
    }
  }
  // ---------- Salz: taut die Stelle über etwa 20 Sekunden auf und hält sie danach eine Weile frei ----------
  let salz = [], sT = 0; const streu = (w, x, z, r) => { const v = w.sv; w.sv = [x, z, R.time]; if (salz.length > (MOBILE ? 160 : 460)) salz.shift(); const nah = v && R.time - v[2] < 4 && Math.hypot(v[0] - x, v[1] - z) < 4; salz.push({ a: nah ? v[0] : x, b: nah ? v[1] : z, x, z, r, t: 0 }); stat.salz++; };   // Streifen vom letzten Wurf bis hierher, keine einzelnen Punkte
  function koerner(x, y, z, vx, vz, n) { if (!X.seen(x, y, z, 2)) return; for (let i = 0; i < n; i++) X.part({ k: 0, x, y, z, vx: vx * rnd(0.5, 1.3) + rnd(-0.5, 0.5), vy: rnd(0.2, 1.1), vz: vz * rnd(0.5, 1.3) + rnd(-0.5, 0.5), s: 0.045, c: i % 3 ? [0.98, 0.98, 1] : [0.72, 0.66, 0.6], e: 0, life: 0.7, t: 0, rot: 0, rs: 4 }); }
  function* streuer(p) {   // streut dort, wo viele Leute gehen: Haltestellen, U-Bahn-Treppen, Läden und Zebrastreifen
    const L = ringLen(12.5); yield* W().wait(p, rnd(0, 8));
    for (;;) {
      while (!liegt() || nacht()) { p.hid = true; p.pose = null; yield* W().wait(p, 4); }
      const Z = [...CITY.stops.map((q) => q.s), ...X.eingaenge().map(([x, z]) => X.ringS(12.5, x, z)), ...[...CITY.poi.shop, ...CITY.poi.food, ...CITY.poi.work].map((q) => q.s)].filter((s) => !(p.war || []).some((a) => Math.min(Math.abs(a - s), L - Math.abs(a - s)) < 7) && !X.betrieb.acts.some((o) => o !== p && o.role === 'streuer' && !o.hid && o.zielS !== undefined && Math.min(Math.abs(o.zielS - s), L - Math.abs(o.zielS - s)) < 30)); if (!Z.length) { p.war = []; yield* W().wait(p, 3); continue; } const ich = X.ringS(12.5, p.x, p.z), weit = (a) => Math.min(Math.abs(a - ich), L - Math.abs(a - ich)), s = p.hid ? pick(Z) : Z.sort((a, b) => weit(a) - weit(b))[0]; p.zielS = s; (p.war = p.war || []).push(s); if (p.war.length > 7) p.war.shift();
      if (p.hid) { [p.x, p.z] = ringPos(12.5, s - 9); if (CITY.net.road(p.x, p.z)) { yield* W().wait(p, 1); continue; } p.hid = false; } else { const vor = ((s - ich + L) % L) < L / 2 ? -1 : 1; p.vor = vor; yield* W().ring(p, 12.5, (s + 5 * vor + L) % L); }
      const vor = p.vor || -1; p.streut = true; yield* W().ring(p, 12.5, (s - 5 * vor + L) % L, 0.85); p.streut = false; p.vor = 0; p.pose = null; if (Math.random() < 0.6) X.say(p, pick(T.salz), 0, 2.8); yield* W().wait(p, rnd(1, 2.5)); }
  }
  const SALZ = 600;   // so lange (Sekunden) hält eine gestreute Fläche
  function salzSim(dt) {
    for (const p of X.betrieb.acts) if (p.role === 'streuer' && !p.hid) { p.pose = null; if (!p.streut || p.v < 0.2 || CITY.net.road(p.x, p.z)) continue; p.wurf = (p.wurf || 0) + p.v * dt; const s = Math.sin(p.yaw), k = Math.cos(p.yaw), x = p.x + s * 0.85, z = p.z + k * 0.85; if (Math.random() < dt * 16) koerner(x, CITY.G + 0.32, z, rnd(-1.6, 1.6) + s * 0.6, rnd(-1.6, 1.6) + k * 0.6, 2); if (p.wurf > 0.7) { p.wurf = 0; streu(p, x, z, 1); } }   // der Streuteller wirft gleichmäßig, solange der Wagen rollt
    for (const c of CITY.cars) if (c.raeum && c.v > 0.8) { c.saW = (c.saW || 0) + c.v * dt; if (c.saW > 1.5) { c.saW = 0; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), l = -c.hl - 0.6; koerner(c.x + s * l, CITY.G + 0.6, c.z + k * l, -s * 1.5, -k * 1.5, 6); streu(c, c.x + s * l, c.z + k * l, 1.15); } }   // das Räumfahrzeug streut hinten mit
if ((sT += dt) < 0.5) return; sT = 0; const m = winter.menge(); for (const q of salz) { q.t += 0.5; if (m > 0.03 && (q.t < 16 || (q.n = (q.n || 0) + 1) % 4 === 0)) winter.taue(q.a, q.b, q.x, q.z, q.r * (0.55 + 0.45 * Math.min(1, q.t / 12)), q.t < 16 ? 9 : q.t > SALZ - 60 ? 2 : 24); } if (salz.length && salz[0].t > SALZ) salz = salz.filter((q) => q.t < SALZ);
  }
  function* dekomann(p, i) {   // hängt die Deko dort auf (oder ab), wo der Aufbau gerade ist
    for (;;) {
      const st = winter.stand(); if (!st.arbeitet || nacht()) { p.hid = true; yield* W().wait(p, 2); continue; }
      const s = X.ringS(13, ...st.ort) + i * 1.5; if (p.hid) { [p.x, p.z] = ringPos(13, s); if (!CITY.net.road(p.x, p.z)) p.hid = false; else { yield* W().wait(p, 1); continue; } } else yield* W().ring(p, 12.7, s, 1.8);
      const [x, z, tx, tz] = ringPos(13, s); const zu = Math.atan2(tz, -tx) || 0; for (const [q, d] of st.auf ? [['griff2', 1.8], ['hammer', 2.6], ['point', 1.5]] : [['griff', 1.6], ['griff2', 2]]) { p.pose = q; p.t = 0; if (q === 'point' && Math.random() < 0.6 || !st.auf && q === 'griff' && Math.random() < 0.25) X.say(p, pick(st.auf ? T.deko : T.ab), 0, 2.6); yield* W().wait(p, d, zu); } p.pose = null;   // anhalten, festmachen, prüfen ob es gerade hängt void x; void z;
    }
  }
  function musikant(b) {   // spielt Akkordeon am Brunnen, solange Weihnachten ist und es nicht mitten in der Nacht ist
    let o = null; for (let k = 0; k < 16 && !o; k++) { const a = 0.4 + k * 0.7, r = 4.6 + (k % 3) * 0.6, x = b[0] + Math.cos(a) * r, z = b[1] + Math.sin(a) * r; if (frei(x, z, 0.45)) o = [x, z]; } if (!o) return null; const yaw = Math.atan2(o[0] - b[0], o[1] - b[1]);
    const q = { x: o[0], z: o[1], yaw, spielt: false, aus: -99 }; q.p = W().actor({ ...weste({ acc: ['x_schal_a'], hat: 'x_bommel_b' }), role: 'musiker', plat: true, gy: 0.1 }, function* (p) { [p.x, p.z] = o; p.yaw = yaw; for (;;) { const an = winter.deko() && !nacht(); p.hid = !an; p.akk = an; if (!an) { q.spielt = false; yield* W().wait(p, 2, yaw); continue; }
      q.spielt = true; yield* W().wait(p, rnd(36, 48), yaw); q.spielt = false; q.aus = R.time; p.akk = false; p.pose = 'winkt'; if (Math.random() < 0.7) X.say(p, pick(T.musik), 0, 2.6); yield* W().wait(p, 2.2, yaw); p.pose = 'haucht'; yield* W().wait(p, 2.4, yaw); p.pose = null; yield* W().wait(p, 2.5, yaw); } });
    return q;
  }
  // ---------- Schneemann: zwei Kinder rollen drei Kugeln, stapeln sie und setzen Hut und Möhre auf ----------
  let maenner = []; const KU = [0.46, 0.34, 0.24], KY = [0.4, 1.02, 1.5];
  function bauplatz(b, weg) { for (let k = 0; k < 60; k++) { const a = Math.random() * 6.283, r = 7 + Math.random() * 11, x = b[0] + Math.cos(a) * r, z = b[1] + Math.sin(a) * r; if (frei(x, z, 2.6) && weg.every((q) => Math.hypot(q[0] - x, q[1] - z) > 5)) return [x, z]; } return null; }
  function schneemann(o) {
    const M = { x: o[0], z: o[1], yaw: rnd(-0.6, 0.6), n: 0, k: null, hut: false, steht: 0 }; maenner.push(M); const kind = (i, f) => W().actor({ body: i ? 'p_torso_dress' : 'p_torso_slim', hair: i ? 'p_hair_long' : null, hat: i ? null : 'x_bommel_c', acc: ['x_schal_' + 'ab'[i]], bag: false, h: i ? 0.66 : 0.74, w: 0.95, role: 'kind', plat: true, gy: 0.02, sp: 1.7 }, f);
    const pause = function* (p) { while (!liegt() || nacht()) { p.hid = true; p.pose = null; yield* W().wait(p, 3); } if (p.hid) { p.hid = false; p.x = M.x + rnd(-2, 2); p.z = M.z + 2; } };
    kind(0, function* (p) {
      p.x = M.x + 1.4; p.z = M.z + 1.4; for (;;) { yield* pause(p); if (M.n >= 3) { yield* W().wait(p, 1); if (M.steht > 150) { M.n = 0; M.hut = false; M.steht = 0; haeufen(M.x, M.z, 0.7); yield* W().wait(p, 20); } else if (Math.random() < 0.2) { const a = Math.random() * 6.283; yield* W().go(p, M.x + Math.cos(a) * 1.7, M.z + Math.sin(a) * 1.7, 2.4); } continue; }
        const i = M.n, a = rnd(0, 6.283), s = [M.x + Math.cos(a) * 3.2, M.z + Math.sin(a) * 3.2]; if (CITY.net.road(s[0], s[1])) { yield* W().wait(p, 0.3); continue; } yield* W().go(p, s[0], s[1], 2.2); p.pose = 'kauert'; yield* W().wait(p, 1.4);   // kleine Kugel formen
        const w = [[s[0] - Math.sin(a) * 1.8, s[1] + Math.cos(a) * 1.8], [M.x + Math.cos(a + 1) * 2.1, M.z + Math.sin(a + 1) * 2.1], [M.x + Math.cos(a) * 0.95, M.z + Math.sin(a) * 0.95]]; M.k = { r: 0.12, ph: 0 }; M.p = p; p.pose = 'rollt'; let lx = p.x, lz = p.z;
        for (const z of w) for (let t = 0; t < 14; ) { const dt = yield, dx = z[0] - p.x, dz = z[1] - p.z, d = Math.hypot(dx, dz); t += dt; if (d < 0.12) break; W().turn(p, Math.atan2(dx, dz), dt); const v = Math.min(0.75, d * 3); p.x += dx / d * v * dt; p.z += dz / d * v * dt; p.v = v; M.k.ph += v * dt / Math.max(0.15, M.k.r); M.k.r = Math.min(KU[i], M.k.r + v * dt * 0.075); if (Math.hypot(p.x - lx, p.z - lz) > 0.3) { winter.abdruck(p.x + Math.sin(p.yaw) * 0.5, p.z + Math.cos(p.yaw) * 0.5, M.k.r * 0.7, 150); lx = p.x; lz = p.z; } }
        p.v = 0; p.pose = 'griff2'; M.k.r = KU[i]; M.k.hoch = 0; while (M.k.hoch < 1) { const dt = yield; M.k.hoch = Math.min(1, M.k.hoch + dt / (i ? 0.9 : 0.4)); W().turn(p, Math.atan2(M.x - p.x, M.z - p.z), dt); } M.n++; M.k = null; p.pose = 'klatscht'; yield* W().wait(p, 1.2); p.pose = null;
        if (M.n === 3) { p.pose = 'kauert'; yield* W().wait(p, 1); p.pose = 'wurf'; yield* W().wait(p, 0.35, Math.atan2(M.x - p.x, M.z - p.z)); M.hut = true; stat.maenner = (stat.maenner || 0) + 1; p.pose = 'cheer'; X.say(p, pick(['Er ist fertig!', 'Guck mal, Mama!', 'Der heißt Olga!', 'Der größte Schneemann der Stadt!']), 0, 2.8); yield* W().wait(p, 1.6); p.pose = null; } }
    });
    kind(1, function* (p) {   // hilft: klopft fest, holt Schnee, freut sich mit, wirft auch mal einen Ball
      p.x = M.x - 1.5; p.z = M.z - 1; for (;;) { yield* pause(p); const a = rnd(0, 6.283), r = M.n ? 1.15 : 2; yield* W().go(p, M.x + Math.cos(a) * r, M.z + Math.sin(a) * r, 1.9); const zu = Math.atan2(M.x - p.x, M.z - p.z);
        if (M.hut && M.steht < 4) { p.pose = 'cheer'; yield* W().wait(p, 1.8, zu); } else if (M.n && M.n < 3) { p.pose = 'putzt'; yield* W().wait(p, rnd(1.6, 2.6), zu); } else if (M.n >= 3 && Math.random() < 0.4) { const z = X.betrieb.acts.find((k) => k !== p && k.role === 'kind' && !k.hid && Math.hypot(k.x - p.x, k.z - p.z) < 8); if (z) { p.pose = 'kauert'; yield* W().wait(p, 1); p.pose = 'wurf'; yield* W().wait(p, 0.3, Math.atan2(z.x - p.x, z.z - p.z)); flug.push({ a: [p.x, CITY.G + 1.2, p.z], z, t: 0, d: 0.6 + Math.hypot(z.x - p.x, z.z - p.z) * 0.05, trifft: Math.random() < 0.5, b: [z.x + rnd(-1, 1), z.z + rnd(-1, 1)], p }); } } else { p.pose = 'kauert'; yield* W().wait(p, rnd(1, 2)); }
        p.pose = null; yield* W().wait(p, rnd(0.3, 1.2)); }
    });
  }
  function maennerDraw(cityPart, m4) { for (const M of maenner) { const T = (i, y, r, x = M.x, z = M.z, ro = 0) => cityPart('x_ball', m4.mul(m4.mul(m4.tr(x, CITY.G + 0.1 + y, z), m4.ry(M.yaw + i)), m4.mul(m4.rx(ro), m4.sc(r, r, r)))); for (let i = 0; i < M.n; i++) T(i, KY[i], KU[i]);
    if (M.k) { const p = M.p, h = M.k.hoch; if (h !== undefined && M.kp) { const i = M.n, e = h * h * (3 - 2 * h); T(i, M.k.r * 0.85 + (KY[i] - M.k.r * 0.85) * e, M.k.r, M.kp[0] + (M.x - M.kp[0]) * e, M.kp[1] + (M.z - M.kp[1]) * e, M.k.ph); } else { const d = 0.3 + M.k.r, x = p.x + Math.sin(p.yaw) * d, z = p.z + Math.cos(p.yaw) * d; M.kp = [x, z]; cityPart('x_ball', m4.mul(m4.mul(m4.tr(x, CITY.G + 0.08 + M.k.r * 0.85, z), m4.ry(p.yaw)), m4.mul(m4.rx(M.k.ph), m4.sc(M.k.r, M.k.r, M.k.r)))); } }
    if (M.n >= 3) cityPart('x_mann', m4.mul(m4.tr(M.x, CITY.G + 0.1, M.z), m4.ry(M.yaw))); if (M.hut) cityPart('x_zyl', m4.mul(m4.tr(M.x, CITY.G + 0.1 + KY[2] + 0.17, M.z), m4.ry(M.yaw))); } }
  // ---------- Ausrutschen: Wer geht, kann auf glattem Boden wegrutschen. Festgetreten ist am glattesten, Salz schützt fast ganz ----------
  const glatt = (x, z) => { const v = winter.am(x, z); return v >= 244 ? 0.03 : v > 140 ? 0.3 : v > 24 ? 1.5 : 0.75; };
  let rT = 0; function rutschSim(dt) {
    if ((rT += dt) < 0.25) return; const m = winter.menge(), d = rT; rT = 0; if (m < 0.15) return;
    for (const l of [CITY.peds, X.betrieb.acts]) for (const p of l) { if (p.hid || p.veh || p.room || p.unt || p.re || p.pre || p.pose || p.dog || p.chat || p.story || p.trupp || p.streut || p.arbeitet || (p.v || 0) < 0.6 || (p.plat && p.role !== 'kind') || p.gerutscht > R.time || CITY.net.road(p.x, p.z) || CITY.net.road(p.x + Math.sin(p.yaw), p.z + Math.cos(p.yaw))) continue;
      if (Math.random() < glatt(p.x, p.z) * m * p.v * (p.v > 2 ? 1.8 : 1) * d * 0.0011) rutsch(p); }
  }
  function rutsch(p, art) { const k = art || pick(['rutscht', 'rutscht', 'faellt', 'bauch']), dur = { rutscht: 1.3, faellt: 4.2, bauch: 4 }[k]; p.gerutscht = R.time + 120; p.sub = null; p.re = { k, t: 0, dur, at: { x: p.x, z: p.z } }; stat.rutsch = (stat.rutsch || 0) + 1; p.v = 0; if (k !== 'rutscht') { winter.abdruck(p.x + Math.sin(p.yaw) * 0.3, p.z + Math.cos(p.yaw) * 0.3, 0.42, 120); if (Math.random() < 0.6) X.say(p, pick(['Autsch!', 'Uff … nichts passiert.', 'Hier gehört gestreut!', 'Alles gut, alles gut!']), 0, 2.6); } else if (Math.random() < 0.4) X.say(p, pick(['Huch!', 'Woah!', 'Fast!']), 0, 1.6); }
  function schlacht(b) {   // drei Kinder bewerfen sich am Brunnen mit Schneebällen
    const M = []; for (let k = 0; k < 24 && M.length < 3; k++) { const a = 3.6 + k * 0.5, r = 5.2 + (k % 4) * 0.9, x = b[0] + Math.cos(a) * r, z = b[1] + Math.sin(a) * r; if (frei(x, z, 0.5) && M.every((q) => Math.hypot(q[0] - x, q[1] - z) > 3)) M.push([x, z]); } if (M.length < 2) return [];
    return M.map((o, i) => W().actor({ body: 'p_torso_slim', hair: null, hat: 'x_bommel_' + 'abc'[i], acc: ['x_schal_' + 'bca'[i]], bag: false, h: 0.72, w: 0.95, role: 'kind', plat: true, gy: 0.02, sp: 2 }, function* (p) {
      [p.x, p.z] = o; for (;;) { while (!liegt() || nacht()) { p.hid = true; yield* W().wait(p, 3); } p.hid = false; const z = pick(kinder.filter((q) => q !== p && !q.hid)); if (!z) { yield* W().wait(p, 1); continue; }
        p.pose = 'kauert'; yield* W().wait(p, rnd(0.9, 1.6), Math.atan2(z.x - p.x, z.z - p.z)); p.pose = 'wurf'; yield* W().wait(p, 0.3, Math.atan2(z.x - p.x, z.z - p.z)); flug.push({ a: [p.x, CITY.G + 1.3, p.z], z, t: 0, d: 0.55 + Math.hypot(z.x - p.x, z.z - p.z) * 0.05, trifft: Math.random() < 0.6, b: [z.x + rnd(-1, 1), z.z + rnd(-1, 1)], p }); p.pose = null; yield* W().wait(p, rnd(0.8, 3)); if (p.jubel) { p.jubel = false; p.pose = 'cheer'; yield* W().wait(p, 1); p.pose = null; }
        if (Math.random() < 0.3) yield* W().go(p, o[0] + rnd(-0.7, 0.7), o[1] + rnd(-0.7, 0.7), 2); } }));
  }
  function start() {
    haufen = []; flug = []; deko = []; musiker = null; kinder = []; maenner = []; if (!CITY.idx.x_schippe) return; const w = W();
    for (let i = 0; i < (MOBILE ? 1 : 3); i++) w.actor(weste({ role: 'schipper', schaufel: 'x_schippe', sp: 1.2 }), schipper);
    for (let i = 0; i < (MOBILE ? 1 : 2); i++) w.actor(weste({ role: 'schieber', schieb: true, sp: 1.3 }), schieber);
    salz = []; for (let i = 0; i < (MOBILE ? 1 : 3); i++) w.actor(weste({ role: 'streuer', streuw: true, sp: 1.35 }), streuer);
    for (let i = 0; i < 2; i++) deko.push(w.actor(weste({ role: 'deko', sp: 1.8 }), (p) => dekomann(p, i)));
    const B = CITY.brunnen || []; if (B.length) { musiker = musikant(B[0]); kinder = []; kinder.push(...schlacht(B[1] || B[0])); const weg = []; for (let i = 0; i < (MOBILE ? 1 : 3); i++) { const o = bauplatz(B[i % B.length], weg); if (o) { weg.push(o); schneemann(o); } } }
    if (liegt()) for (const q of CITY.poi.home.slice(0, MOBILE ? 4 : 12)) { const g = ringPos(12.5, q.s), e = q.pts[0], dx = g[0] - e[0], dz = g[1] - e[1], L = Math.hypot(dx, dz) || 1; if (Math.random() < 0.7) haeufen(e[0] - dz / L * 1.5, e[1] + dx / L * 1.5, rnd(0.3, 0.8)); }
  }
  function sim(dt) {
    const m = winter.menge(); salzSim(dt); rutschSim(dt); for (const M of maenner) if (M.hut) M.steht += dt;
    for (const c of CITY.cars) if (c.k === 'car_truck') {   // Räumfahrzeug
      c.raeum = m > 0.1 && !c.hid; if (!c.raeum || c.v < 0.3) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw); c.rw = (c.rw || 0) + c.v * dt; if (c.rw < 0.35) continue; const n = Math.min(6, Math.floor(c.rw / 0.35)); c.rw -= n * 0.35; if (c.rw > 1) c.rw = 0; stat.strasse++;
      const l = c.hl + 0.4, x = c.x + s * l, z = c.z + k * l, v = c.raum; if (v && Math.hypot(v[0] - x, v[1] - z) < 4) winter.raeumZug(v[0], v[1], x, z, 1.32); c.raum = [x, z]; }   // Schaufelbreite am Stück, gerade Kanten
    for (const p of X.betrieb.acts) if (p.schieb && p.arbeitet && p.v > 0.2 && !p.hid && !CITY.net.road(p.x, p.z)) { const s = Math.sin(p.yaw), k = Math.cos(p.yaw); const x = p.x + s * 1.1, z = p.z + k * 1.1, v = p.raum; winter.raeumZug(v && Math.hypot(v[0] - x, v[1] - z) < 1 ? v[0] : x, v && Math.hypot(v[0] - x, v[1] - z) < 1 ? v[1] : z, x, z, 0.72); p.raum = [x, z]; }
    for (const h of haufen) h.n -= dt * (m < 0.08 ? 0.012 : 0.0012); if (haufen.some((h) => h.n <= 0.02)) haufen = haufen.filter((h) => h.n > 0.02);
    for (const f of flug) { f.t += dt; if (f.t >= f.d) { f.aus = true; const [x, z] = f.trifft ? [f.z.x, f.z.z] : f.b; if (f.trifft) { X.life.react(f.z, 'duck', 0.7, f.p); if (Math.random() < 0.4) X.say(f.p, pick(T.ball), 0, 1.4); f.p.jubel = Math.random() < 0.4; } for (let i = 0; i < 5; i++) X.part({ k: 0, x, y: CITY.G + (f.trifft ? 0.9 : 0.15), z, vx: rnd(-1.5, 1.5), vy: rnd(0.5, 2), vz: rnd(-1.5, 1.5), s: 0.06, c: [0.95, 0.97, 1], e: 0, life: 0.5, t: 0, rot: 0, rs: 3 }); } } if (flug.length) flug = flug.filter((f) => !f.aus);
    if (m > 0.05 && (hauch -= dt) <= 0) { hauch = 0.22; const e = X.eye(), l = [...CITY.peds, ...X.betrieb.acts].filter((p) => !p.hid && !p.veh && !p.room && Math.hypot(p.x - e[0], CITY.G + 1.6 - e[1], p.z - e[2]) < 24); if (l.length) { const p = pick(l); X.part({ k: 2, x: p.x + Math.sin(p.yaw) * 0.4, y: CITY.G + 1.72 * (p.h || 1), z: p.z + Math.cos(p.yaw) * 0.4, vx: Math.sin(p.yaw) * 0.25, vy: 0.22, vz: Math.cos(p.yaw) * 0.25, s: 0.1, c: [0.9, 0.93, 0.97], e: 0, life: 0.9, t: 0, rot: 0, rs: 0.4 }); } }   // Atemwolken
  }
  function schatten(cityPart, m4, near) { for (const p of X.betrieb.acts) if ((p.schieb || p.streuw) && !p.hid && near(p)) cityPart(p.schieb ? 'x_schieber' : 'x_streuer', m4.mul(m4.tr(p.x, CITY.G + 0.1, p.z), m4.ry(p.yaw))); for (const h of haufen) if (near(h)) haufenTeil(cityPart, m4, h); maennerDraw(cityPart, m4); }
  function haufenTeil(cityPart, m4, h) { const q = Math.pow(h.n, 0.45); cityPart('x_haufen_' + 'abcd'[h.art || 0], m4.mul(m4.mul(m4.tr(h.x, CITY.G + (CITY.net.road(h.x, h.z) ? -0.02 : 0.08), h.z), m4.ry(h.yaw)), m4.sc(q * 1.1, q, q * 1.1))); }
  function draw(D) {
    const { cityPart, m4 } = D; maennerDraw(cityPart, m4); for (const h of haufen) if (Math.hypot(h.x - D.eye[0], h.z - D.eye[2]) < (MOBILE ? 60 : 110) && X.seen(h.x, CITY.G, h.z, 2)) haufenTeil(cityPart, m4, h);
    for (const p of X.betrieb.acts) if ((p.schieb || p.streuw) && !p.hid && X.seen(p.x, CITY.G, p.z, 2)) cityPart(p.schieb ? 'x_schieber' : 'x_streuer', m4.mul(m4.tr(p.x, CITY.G + (CITY.net.road(p.x, p.z) ? 0.02 : 0.12), p.z), m4.ry(p.yaw)));
    for (const c of CITY.cars) if (c.raeum && c.KM && X.seen(c.x, CITY.G, c.z, 4)) { const b = CITY.idx[c.k].b; cityPart('x_pflug', m4.mul(c.KM, m4.tr(0, 0, b[5] + 0.1))); cityPart('x_rundum', m4.mul(c.KM, m4.tr(0, b[4] - 0.02, b[5] - 1.1))); }
    if (musiker && musiker.spielt) cityPart('wi_hut', m4.tr(musiker.x + Math.sin(musiker.yaw) * 1.1, CITY.G + 0.06, musiker.z + Math.cos(musiker.yaw) * 1.1));
    for (const f of flug) { const k = Math.min(1, f.t / f.d), [x, z] = f.trifft ? [f.z.x, f.z.z] : f.b, y = f.trifft ? 1 : 0.1; D.box(f.a[0] + (x - f.a[0]) * k, f.a[1] + (CITY.G + y - f.a[1]) * k + Math.sin(k * Math.PI) * 0.9, f.a[2] + (z - f.a[2]) * k, 0.14, 0.14, 0.14, 0.96, 0.98, 1, 0.1, f.t * 9); }
  }
  function licht(glow) { for (const c of CITY.cars) if (c.raeum && c.KM && !c.hid) { const b = CITY.idx[c.k].b, l = b[5] - 1.1, an = (R.time * 1.6) % 1 < 0.45; if (an) glow(c.x + Math.sin(c.yaw) * l, CITY.G + b[4] + 0.12, c.z + Math.cos(c.yaw) * l, 1.7, 0, 0, 0, [1, 0.6, 0.12], 0.75); } }
  return { rutsch, glatt, get maenner() { return maenner; }, schatten, start, sim, draw, licht, haeufen, stat, get haufen() { return haufen; }, get musiker() { return musiker; }, get kinder() { return kinder; } };
}
