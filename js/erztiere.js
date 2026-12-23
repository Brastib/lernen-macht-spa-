// Erzbomber 5.5: Tierwelt. Weiden mit Kühen, Schafen und Pferden samt Bauern und Spaziergängern, Rehe am Waldrand,
// Katzen und Ratten in der Stadt, Schmetterlinge an den Blumen. Leute und Tiere reagieren aufeinander.

const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], cl = (v) => Math.max(0, Math.min(1, v)), ang = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), L = (a) => a;
const T = {
  kuh: L(['Muh!', 'Muuuh.', 'Muh?']), schaf: L(['Mäh!', 'Määäh.', 'Mäh?']), pferd: L(['Wiehiehie!', 'Prrrt.', 'Schnaub.']), katze: L(['Miau!', 'Mrrrau.', 'Schnurr …']), ratte: L(['Fiep!', 'Quiek!']),
  futter: L(['Essen ist fertig!', 'Frisches Heu, bitte anstellen!', 'Nicht drängeln, reicht für alle.']), wasser: L(['So, frisches Wasser.', 'Trinken nicht vergessen!']),
  kuhp: L(['Na, Berta? Gut geschlafen?', 'Du gibst die beste Milch der Stadt.', 'Halt still, das kitzelt nur kurz.']), schafp: L(['Flauschig wie eine Wolke.', 'Bald ist Friseurtermin.', 'Na, Wolle?']), pferdp: L(['Braves Pferd.', 'So, jetzt glänzt du wieder.', 'Heute kein Galopp durchs Beet, ja?']),
  gast: { kuh: L(['Schau mal, die Kuh guckt mich an!', 'Die ist ja riesig!', 'Hallo, Kuh!']), schaf: L(['Oh, wie flauschig!', 'Eins, zwei, drei … jetzt bin ich müde.', 'Hallo, Schaf!']), pferd: L(['Was für ein schönes Pferd!', 'Darf man das reiten?', 'Hallo, Pferd!']) },
  mieze: L(['Oh, eine Katze!', 'Na, du?', 'Miez, miez, miez!', 'Wem gehörst du denn?']), iih: L(['Iiiih, eine Ratte!', 'Huch! Was war das?', 'Die war so groß wie mein Schuh!', 'Aaah! Ratte!']), jagd: L(['Schnapp sie dir!', 'Lauf, Katze, lauf!']), falter: L(['Oh, ein Schmetterling!', 'Wie hübsch!']), wuff: L(['Wuff! Wuff!', 'Wau!']), bravo: L(['Brave Katze!', 'Endlich tut mal jemand was!']),
};
// Maße wie in tools/city_voxel.py: h = Kopfgelenk, b = Beine, s = Schwanz, bh = Beinlänge, fr = Kopf beim Fressen, v = Schritt, r = Platzbedarf
const U = 1 / 16, UK = 1 / 22, ART = {
  kuh: { h: [20 * U, 11 * U], b: [[-4 * U, 8 * U], [2 * U, 8 * U], [-4 * U, -11 * U], [2 * U, -11 * U]], bh: 11 * U, s: [21 * U, -13 * U], fr: 1.32, v: 0.55, r: 1, takt: 4.2, farbe: [[[0.95, 0.94, 0.91], [0.13, 0.12, 0.13]], [[0.94, 0.9, 0.84], [0.55, 0.3, 0.17]], [[0.58, 0.34, 0.2], [0.95, 0.92, 0.86]]] },
  schaf: { h: [12 * U, 7 * U], b: [[-3 * U, 5 * U], [3 * U, 5 * U], [-3 * U, -5 * U], [3 * U, -5 * U]], bh: 6 * U, fr: 1.15, v: 0.6, r: 0.65, takt: 7, farbe: [[[0.96, 0.94, 0.89], [0.2, 0.18, 0.17]], [[0.96, 0.94, 0.89], [0.86, 0.76, 0.64]], [[0.3, 0.27, 0.26], [0.14, 0.13, 0.13]]] },
  pferd: { h: [22 * U, 9 * U], b: [[-3 * U, 7 * U], [2 * U, 7 * U], [-3 * U, -10 * U], [2 * U, -10 * U]], bh: 14 * U, s: [24 * U, -12 * U], fr: 2.05, v: 0.9, r: 0.95, takt: 3.6, farbe: [[[0.5, 0.29, 0.16], [0.13, 0.1, 0.09], [0.95, 0.93, 0.9]], [[0.86, 0.84, 0.82], [0.62, 0.6, 0.6], [0.7, 0.68, 0.68]], [[0.17, 0.14, 0.14], [0.08, 0.07, 0.08], [0.95, 0.93, 0.9]], [[0.74, 0.5, 0.27], [0.95, 0.88, 0.72], [0.95, 0.93, 0.9]]] },
  reh: { h: [14 * U, 5 * U], b: [[-2 * U, 4 * U], [2 * U, 4 * U], [-2 * U, -7 * U], [2 * U, -7 * U]], bh: 10 * U, fr: 1.95, v: 0.8, r: 0.7, takt: 5, farbe: [[[0.7, 0.45, 0.24]], [[0.62, 0.39, 0.21]]] },
  katze: { h: [9 * UK, 5 * UK], b: [[-2 * UK, 4 * UK], [2 * UK, 4 * UK], [-2 * UK, -5 * UK], [2 * UK, -5 * UK]], bh: 4 * UK, s: [8 * UK, -6 * UK], fr: 0.5, v: 0.9, r: 0.3, takt: 13, farbe: [[[0.93, 0.6, 0.25], [0.74, 0.4, 0.14]], [[0.5, 0.5, 0.53], [0.3, 0.3, 0.33]], [[0.16, 0.15, 0.17], [0.08, 0.08, 0.09]], [[0.93, 0.91, 0.87], [0.8, 0.62, 0.42]]] },
};
const tint = (f) => { const t = new Float32Array(12).fill(1); f.forEach((c, i) => t.set(c, i * 3)); return t; };

export function createTiere(X) {   // X: { CITY, R, MOBILE, betrieb, life, say, size, DS, eye, seen, ringPos, ringLen, part, ton, sicht, heli, surf }
  const { CITY, R, MOBILE, say, ringPos, ringLen } = X; let weiden = [], tiere = [], katzen = [], ratten = [], falter = [], blumen = [], hart = [], rotte = null;
  const stat = { gefuettert: 0, gestreichelt: 0, gefangen: 0, entwischt: 0, schreck: 0, falter: 0 }, nacht = () => X.DS().night > 0.35, YB = 0.02;   // Boden der Weiden liegt etwas tiefer als der Gehweg

  // ---------- Bauen (vor Hügeln und Wald, damit dort nichts hineinwächst) ----------
  function bau({ place, quad, gy }) {
    const [W, D] = X.size(); weiden = [];
    const feld = (k, x0, z0, w, d, seite) => {   // seite: wo Tor und Spaziergänger sind (zur Stadt)
      const x1 = x0 + w, z1 = z0 + d, P = { k, x0, z0, x1, z1, seite, mx: (x0 + x1) / 2, mz: (z0 + z1) / 2, futter: 0 }; weiden.push(P); CITY.foot.push({ k: 'weide', x0: x0 - 2.5, x1: x1 + 2.5, z0: z0 - 2.5, z1: z1 + 2.5, y0: gy - 1, y1: gy + 4 });
      quad(x0, gy - 0.12, z0, x1, z1, k === 'schaf' ? [124, 196, 78] : k === 'pferd' ? [150, 196, 92] : [116, 186, 74], 0.14);
      const n = Math.round(w / 3), m = Math.round(d / 3), y = gy - 0.04;
      for (let i = 0; i < n; i++) for (const [z, s] of [[z0, 0], [z1, 1]]) { const x = x0 + 1.5 + i * 3; if (seite === (s ? 'z+' : 'z-') && i === n >> 1) place('wz_tor', x, y, z, 0); else place('wz_zaun', x, y, z, 0); }
      for (let i = 0; i < m; i++) for (const [x, s] of [[x0, 0], [x1, 1]]) { const z = z0 + 1.5 + i * 3; if (seite === (s ? 'x+' : 'x-') && i === m >> 1) place('wz_tor', x, y, z, Math.PI / 2); else place('wz_zaun', x, y, z, Math.PI / 2); }
      const q = seite[0] === 'x', v = seite[1] === '+' ? -1 : 1, tief = q ? w : d, lang = q ? d : w;   // Unterstand an der Rückseite, offen zur Stadt; a = längs, b = Tiefe ab Rückseite
      const pt = (a, b) => (q ? [v < 0 ? x0 + b : x1 - b, P.mz + a] : [P.mx + a, v < 0 ? z0 + b : z1 - b]), yaw = q ? (v < 0 ? Math.PI / 2 : -Math.PI / 2) : v < 0 ? 0 : Math.PI; P.pt = pt; P.yaw = yaw; P.tief = tief; P.lang = lang;
      const [sx, sz] = pt(-lang / 2 + 6, 3.4), [tx, tz] = pt(lang / 2 - 4.5, 2), [rx, rz] = pt(1.5, tief * 0.42); place('wz_stall', sx, y, sz, yaw); place('wz_trog', tx, y, tz, yaw); place('wz_raufe', rx, y, rz, yaw);
      quad(rx - 2.6, gy - 0.05, rz - 2.6, rx + 2.6, rz + 2.6, [150, 134, 84], 0.085); P.raufe = [rx, rz]; P.trog = [tx, tz]; P.stall = [sx, sz]; P.dinge = [[sx, sz, q ? 3 : 4.3, q ? 4.3 : 3], [tx, tz, q ? 0.7 : 1.3, q ? 1.3 : 0.7], [rx, rz, q ? 0.8 : 1.5, q ? 1.5 : 0.8]];
    };
    feld('kuh', -85, Math.round(D / 2) - 15, 24, 30, 'x+'); feld('schaf', Math.round(W / 2) - 13, -83, 27, 21, 'z+'); if (!MOBILE) feld('pferd', W + 60, -34, 27, 27, 'x-');
    CITY.foot.push({ k: 'weide', x0: -95, x1: -75.5, z0: -74, z1: -53, y0: gy - 1, y1: gy + 2 }); rotte = { x: -85.5, z: -63, rx: 7.5, rz: 9 };   // Lichtung für die Rehe
  }

  // ---------- Loslegen ----------
  const neu = (k, x, z, o = {}) => { const a = ART[k], g = { k, x, z, yaw: rnd(0, 6.28), v: 0, ph: rnd(0, 6), fr: 0, lie: 0, si: 0, kopf: 0, kz: 0, t: rnd(0, 9), st: 'steht', d: rnd(0, 5), s: 1, gy: YB, tint: tint(pick(a.farbe)), bh: k === 'schaf' ? 1.6 : k === 'katze' ? 1.2 : 2.3, dreh: rnd(0.8, 1.2), ...o }; return g; };
  function start() {
    tiere = []; katzen = []; ratten = []; falter = []; const [W, D] = X.size(), werk = X.betrieb.werk;
    for (const P of weiden) {
      const n = MOBILE ? { kuh: 3, schaf: 4, pferd: 0 }[P.k] : { kuh: 5, schaf: 8, pferd: 4 }[P.k]; P.herde = []; P.gast = [];
      for (let i = 0; i < n; i++) { const [x, z] = frei(P); const g = neu(P.k, x, z, { P, s: rnd(0.95, 1.05) }); P.herde.push(g); tiere.push(g); }
      if (P.herde.length) for (let i = 0; i < (P.k === 'schaf' && !MOBILE ? 2 : 1); i++) { const m = P.herde[i], g = neu(P.k, m.x + 1, m.z + 1, { P, s: 0.58, mama: m, tint: m.tint }); P.herde.push(g); tiere.push(g); }
      pfleger(P, werk); gaeste(P, werk);
    }
    if (rotte) { rotte.herde = []; for (let i = 0; i < (MOBILE ? 2 : 5); i++) { const g = neu('reh', rotte.x + rnd(-6, 6), rotte.z + rnd(-6, 6), { P: rotte, s: i === 4 ? 0.66 : rnd(0.92, 1.04), bock: i === 0, gy: -0.1 }); rotte.herde.push(g); tiere.push(g); } }
    hart = CITY.foot.filter((f) => f.y0 < CITY.G + 0.5 && f.y1 > CITY.G + 0.25 && !/^(flower|tree|weg|basis|weide|dorf|kanal|baumscheibe|gully|deckel|cloud|bush)/.test(f.k));
    blumen = CITY.foot.filter((f) => f.k === 'flower' || f.k === 'planter').map((f) => [(f.x0 + f.x1) / 2, f.k === 'planter' ? 0.95 : 0.5, (f.z0 + f.z1) / 2]); for (const P of weiden) for (let i = 0; i < 5; i++) blumen.push([rnd(P.x0 + 2, P.x1 - 2), 0.6, rnd(P.z0 + 2, P.z1 - 2)]);
    for (let i = 0; i < (MOBILE ? 1 : 3); i++) { const q = ort(); if (q) katzen.push(neu('katze', q[0], q[1], { s: rnd(0.95, 1.1), gy: 0, st: 'sitzt', d: rnd(3, 9) })); }
    for (let i = 0; i < (MOBILE ? 2 : 4); i++) { const q = ort(); if (q) ratten.push({ k: 'ratte', x: q[0], z: q[1], yaw: 0, v: 0, t: rnd(0, 9), d: rnd(1, 5), st: 'schnuppert', s: rnd(0.95, 1.25), bh: 0.9, tint: tint([pick([[0.42, 0.37, 0.35], [0.3, 0.28, 0.29], [0.55, 0.47, 0.4]])]) }); }
    const F = [[[1, 0.55, 0.12], [1, 0.8, 0.3]], [[0.3, 0.6, 1], [0.7, 0.88, 1]], [[1, 0.93, 0.35], [1, 1, 0.8]], [[0.95, 0.95, 0.98], [1, 0.75, 0.4]], [[0.86, 0.36, 0.8], [1, 0.72, 0.95]]];
    if (blumen.length) for (let i = 0; i < (MOBILE ? 5 : 16); i++) { const b = pick(blumen); falter.push({ x: b[0], y: 1, z: b[2], yaw: 0, t: rnd(0, 9), ziel: b, sitz: 0, s: rnd(0.55, 0.85), tint: tint(F[i % F.length]) }); }
  }
  const belegt = (P, x, z, r) => P.dinge && P.dinge.some(([a, b, c, d]) => Math.abs(x - a) < c + r && Math.abs(z - b) < d + r);
  function frei(P, r = 1.2) { for (let i = 0; i < 30; i++) { const x = rnd(P.x0 + 1.8, P.x1 - 1.8), z = rnd(P.z0 + 1.8, P.z1 - 1.8); if (!belegt(P, x, z, r)) return [x, z]; } return [P.mx, P.mz]; }
  const stadtFrei = (x, z, r = 0.25) => !CITY.net.road(x, z) && !hart.some((f) => x > f.x0 - r && x < f.x1 + r && z > f.z0 - r && z < f.z1 + r);
  function ort(nah, weit = 14) {   // Platz auf dem Rasenstreifen vor den Häusern
    for (let i = 0; i < 40; i++) { const o = rnd(14.4, 17.2), LL = ringLen(o); let x, z; if (nah) { x = nah.x + rnd(-weit, weit); z = nah.z + rnd(-weit, weit); const [W, D] = X.size(), q = Math.max(-x, x - W, -z, z - D); if (q < 14.3 || q > 17.4) continue; } else [x, z] = ringPos(o, Math.random() * LL); if (!stadtFrei(x, z, 0.35)) continue; if (nah) { let ok = true; for (let k = 1; k < 8; k++) if (!stadtFrei(nah.x + (x - nah.x) * k / 8, nah.z + (z - nah.z) * k / 8, 0.1)) ok = false; if (!ok) continue; } return [x, z]; }
    return null;
  }

  // ---------- Menschen auf der Weide ----------
  function pfleger(P, w) {
    const look = { hat: 'p_strohhut', hair: 'p_hair_short', acc: [], bag: false, tint: [pick([[0.75, 0.25, 0.2], [0.25, 0.45, 0.7], [0.86, 0.68, 0.3]]), [0.2, 0.32, 0.52], pick([[0.95, 0.82, 0.7], [0.62, 0.44, 0.32]]), [0.4, 0.26, 0.16]] };
    w.actor({ ...look, role: 'bauer', plat: true, gy: YB, sp: 1.25 }, function* (p) {
      const [hx, hz] = P.pt(-P.lang / 2 + 6, 5.8); p.x = hx; p.z = hz; const um = function* (x, z) { const [rx, rz] = P.raufe; if (Math.hypot(rx - (p.x + x) / 2, rz - (p.z + z) / 2) < 2.4 && Math.hypot(x - rx, z - rz) > 2.6) { const n = [-(z - p.z), x - p.x], l = Math.hypot(...n) || 1; yield* w.go(p, rx + n[0] / l * 3, rz + n[1] / l * 3, undefined, true); } yield* w.go(p, x, z); };
      for (;;) {
        while (nacht()) { p.hid = true; yield* w.wait(p, 4); } p.hid = false;
        // Heu holen und verteilen: alle Tiere kommen
        yield* um(hx, hz); p.pose = 'schuh'; yield* w.wait(p, 0.9, P.yaw + Math.PI); p.pose = null; p.carry = 'p_heu'; yield* w.wait(p, 0.5); const [rx, rz] = P.raufe, dx = p.x - rx, dz = p.z - rz, l = Math.hypot(dx, dz) || 1; yield* w.go(p, rx + dx / l * 2.1, rz + dz / l * 2.1); p.carry = null; P.futter = 26; P.voll = 60; stat.gefuettert++; say(p, pick(T.futter), 0, 3); yield* w.wait(p, 3.5, Math.atan2(rx - p.x, rz - p.z)); p.pose = 'streck'; yield* w.wait(p, 2); p.pose = null;
        // zwei Tiere streicheln oder bürsten
        for (let i = 0; i < 2; i++) {
          const g = pick(P.herde); if (!g || g.halt || g.st === 'flieht') continue; g.halt = p; let n = 0; while (n++ < 9) { const s = Math.cos(g.yaw), c = -Math.sin(g.yaw), r = ART[g.k].r * g.s * 0.62 + 0.42, sg = Math.sign((p.x - g.x) * s + (p.z - g.z) * c) || 1; const tx = g.x + s * r * sg, tz = g.z + c * r * sg; if (Math.hypot(tx - p.x, tz - p.z) < 0.35) break; yield* um(tx, tz); }
          p.yaw = Math.atan2(g.x - p.x, g.z - p.z); if (g.k !== 'schaf') p.buerste = true; p.pose = g.s < 0.8 || g.k === 'schaf' ? 'hockt' : 'putzt'; if (say(p, pick(T[g.k + 'p']), 0, 3)) g.ruf = 3.4; yield* w.wait(p, rnd(6, 9), Math.atan2(g.x - p.x, g.z - p.z)); p.buerste = false; p.pose = null; g.halt = null; stat.gestreichelt++; yield* w.wait(p, 0.6);
        }
        // Wasser
        const [tx, tz] = P.trog, q = P.pt(P.lang / 2 - 4.5, 3.6); p.eimer = true; yield* um(q[0], q[1]); p.pose = 'giesst'; yield* w.wait(p, 2.6, Math.atan2(tx - p.x, tz - p.z)); p.pose = null; p.eimer = false; if (Math.random() < 0.5) say(p, pick(T.wasser), 0, 2.4); yield* w.wait(p, rnd(3, 7));
        // Pause am Unterstand
        yield* um(hx, hz); for (let i = 0; i < 3; i++) { const g = X.V().geste(p, { nach: i ? null : 'arbeit', warten: i * 9 }); if (g && g.art === 'p') p.pose = g.k; yield* w.wait(p, g ? g.dur : 2, P.yaw); p.pose = null; yield* w.wait(p, rnd(5, 12), P.yaw + rnd(-0.6, 0.6)); } }
    });
  }
  function gaeste(P, w) {   // Spaziergänger am Zaun: schauen, zeigen, fotografieren, streicheln
    const q = P.seite[0] === 'x', aus = P.seite[1] === '+' ? 1 : -1, ln = q ? P.z1 - P.z0 : P.x1 - P.x0, am = (a, o = 0.75) => (q ? [(aus > 0 ? P.x1 : P.x0) + aus * o, P.mz + a] : [P.mx + a, (aus > 0 ? P.z1 : P.z0) + aus * o]), rein = q ? (aus > 0 ? -Math.PI / 2 : Math.PI / 2) : aus > 0 ? Math.PI : 0;
    for (let i = 0; i < (MOBILE ? 1 : 3); i++) w.actor({ role: 'besuch', plat: true, gy: YB, hat: null, bag: false, h: i === 2 ? 0.66 : rnd(0.92, 1.03), w: i === 2 ? 0.8 : 1 }, function* (p) {
      let a = (i - 1) * 3 + (i ? 2 : -2); [p.x, p.z] = am(a, 1.6); for (;;) {
        while (nacht()) { p.hid = true; yield* w.wait(p, 4); } p.hid = false; const g = [...P.herde].sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - Math.hypot(v.x - p.x, v.z - p.z))[0];
        a = Math.max(-ln / 2 + 2, Math.min(ln / 2 - 2, (g && Math.random() < 0.7 ? (q ? g.z - P.mz : g.x - P.mx) : a) + rnd(-2, 2))); for (let v = 0; v < 12 && P.gast.some((b, j) => j !== i && b !== undefined && Math.abs(b - a) < 1.3); v++) a = a > ln / 2 - 3.4 ? -ln / 2 + 2 : a + 1.4; P.gast[i] = a; const z1 = am(a, 1.7), z2 = am(a, 0.62); yield* w.go(p, z1[0], z1[1], undefined, true); yield* w.go(p, z2[0], z2[1]);
        const nah = g && Math.hypot(g.x - p.x, g.z - p.z), zu = () => (g ? Math.atan2(g.x - p.x, g.z - p.z) : rein); if (Math.random() < 0.6) say(p, pick(T.gast[P.k]), 0, 3);
        const art = X.V().wer(p), k = !g ? null : i === 2 || nah < 7 ? 'lockt' : art === 'neugier' ? 'film' : X.V().nahe(p, 4) ? 'point' : null;   // nah genug: locken; sonst fotografieren oder dem Nachbarn zeigen
        p.pose = k; if (k === 'lockt' && g && !g.halt && nah < 14) { g.halt = p; g.lock = am(a, -1.15 - ART[g.k].r * 0.5); }
        for (let t = rnd(5, 9); t > 0;) { const dt = yield; t -= dt; p.v = 0; w.turn(p, k === 'lockt' ? rein : zu(), dt); if (g && g.lock && g.da && p.pose === 'lockt') { p.pose = 'putzt'; stat.gestreichelt++; g.ruf = 1.2; } } if (g && g.halt === p) { g.halt = null; g.lock = null; g.da = false; }
        p.pose = null; yield* w.go(p, z1[0], z1[1]); { const g2 = X.V().geste(p, { warten: 4 }); if (g2 && g2.art === 'p') { p.pose = g2.k; yield* w.wait(p, g2.dur); p.pose = null; } } }
    });
  }

  // ---------- Bewegung ----------
  function lauf(g, tx, tz, v, dt, ok) {   // (wer schon falsch steht, darf hinaus) läuft zum Ziel; true = angekommen. ok(x, z) sagt, ob dort Platz ist
    const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz); if (d < 0.25) { g.v += (0 - g.v) * Math.min(1, dt * 5); return true; } let a = Math.atan2(dx, dz);
    if (ok && (g.P || ok(g.x, g.z)) && !ok(g.x + Math.sin(a) * 0.8, g.z + Math.cos(a) * 0.8)) { let best = null; for (const o of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) if (ok(g.x + Math.sin(a + o * (g.hand || 1)) * 0.8, g.z + Math.cos(a + o * (g.hand || 1)) * 0.8)) { best = a + o * (g.hand || 1); break; } if (best === null) { g.v = 0; g.fest = (g.fest || 0) + dt; return g.fest > 1.5 ? ((g.fest = 0), true) : false; } a = best; }
    const da = ang(g.yaw, a); g.yaw += da * Math.min(1, dt * (g.k === 'katze' || g.k === 'ratte' ? 9 : 2.4 + v)); const z = v * cl(1.25 - Math.abs(da)) * Math.min(1, 0.3 + d); g.v += (z - g.v) * Math.min(1, dt * 4); g.x += Math.sin(g.yaw) * g.v * dt; g.z += Math.cos(g.yaw) * g.v * dt; return false;
  }
  function simWeide(dt) {
    const n = nacht(), h = X.heli && X.heli();
    for (const P of weiden) { P.futter = Math.max(0, P.futter - dt); P.voll = Math.max(0, (P.voll || 0) - dt); }
    for (const g of tiere) {
      const a = ART[g.k], P = g.P, wild = g.k === 'reh'; g.t += dt; g.d -= dt; let fr = 0, lie = 0, kopf = 0, v = 0; const ok = wild ? (x, z) => Math.abs(x - P.x) < P.rx + (g.st === 'flieht' ? 3 : 0) && Math.abs(z - P.z) < P.rz + (g.st === 'flieht' ? 3 : 0) : (x, z) => x > P.x0 + 1.1 && x < P.x1 - 1.1 && z > P.z0 + 1.1 && z < P.z1 - 1.1 && !belegt(P, x, z, 0.75 * g.s);
      if (g.ruf > 0 && (g.ruf -= dt) <= 0) say(g, pick(T[g.k] || ['…']), 0, 1.8);
      if (h && h.y > 3 && h.y < 40 && Math.hypot(h.x - g.x, h.z - g.z) < 24 && g.st !== 'flieht') scheu(g, h.x, h.z);
      if (g.st === 'flieht') { if (lauf(g, g.zx, g.zz, wild ? 5.2 : g.k === 'pferd' ? 5.4 : g.k === 'schaf' ? 3 : 2.3, dt, ok) || g.d < 0) { g.st = 'steht'; g.d = rnd(1.5, 3); } }
      else if (g.halt) { if (g.lock && !g.da) { if (lauf(g, g.lock[0], g.lock[1], a.v * 1.3, dt, null)) g.da = true; } else { g.v *= Math.exp(-dt * 5); const w = ang(g.yaw, Math.atan2(g.halt.x - g.x, g.halt.z - g.z)); if (g.lock) g.yaw += w * Math.min(1, dt * 2); else kopf = Math.max(-0.75, Math.min(0.75, w)); fr = g.lock ? 0.1 : 0; } }
      else if (P.futter > 0 && !wild && !n) {   // zum Heu
        if (!g.fp) { const i = P.herde.indexOf(g), w = i / P.herde.length * 6.283 + 0.4, [rx, rz] = P.raufe; g.fp = [rx + Math.cos(w) * (1.9 + a.r * 0.6), rz + Math.sin(w) * (1.9 + a.r * 0.6)]; } const da = Math.hypot(g.fp[0] - g.x, g.fp[1] - g.z) < 0.5; if (!da) lauf(g, g.fp[0], g.fp[1], a.v * 1.7, dt, (x, z) => !belegt(P, x, z, 0.1)); else { g.v *= Math.exp(-dt * 5); g.yaw += ang(g.yaw, Math.atan2(P.raufe[0] - g.x, P.raufe[1] - g.z)) * Math.min(1, dt * 3); fr = 0.45 + 0.12 * Math.sin(g.t * 2.2); } g.st = 'steht'; g.d = 1;
      } else { g.fp = null;
        if (n && g.st !== 'liegt' && g.d < 0) { g.st = g.k === 'pferd' && Math.random() < 0.6 ? 'steht' : 'liegt'; g.d = rnd(30, 60); }
        if (g.st === 'geht' || g.st === 'rennt') { const s = g.st === 'rennt'; if (g.mama) { const m = g.mama; g.zx = m.x - Math.sin(m.yaw) * 0.6 + Math.cos(m.yaw) * 1.2; g.zz = m.z - Math.cos(m.yaw) * 0.6 - Math.sin(m.yaw) * 1.2; } if (lauf(g, g.zx, g.zz, s ? (g.k === 'pferd' ? 4.6 : g.k === 'reh' ? 3.6 : 2.2) : a.v * (g.mama ? 1.5 : 1), dt, ok) || g.d < -6) { g.st = pick(['frisst', 'frisst', 'steht']); g.d = rnd(4, 12); } }
        else { g.v *= Math.exp(-dt * 5); if (g.st === 'frisst') fr = 1; else if (g.st === 'liegt') { lie = 1; kopf = Math.sin(g.t * 0.3) * 0.3; } else { kopf = Math.sin(g.t * 0.5 * g.dreh) * 0.55; if (g.k === 'reh' && Math.sin(g.t * 0.9) > 0.2) kopf *= 1.4; }
          if (g.d < 0) { const q = Math.random(); if (g.mama && Math.hypot(g.mama.x - g.x, g.mama.z - g.z) > 3) { g.st = 'geht'; g.d = 6; } else if (q < 0.42) { g.st = 'geht'; g.d = 8; let z; if (wild) z = [P.x + rnd(-1, 1) * P.rx * 0.9, P.z + rnd(-1, 1) * P.rz * 0.9]; else if (g.k === 'schaf' && Math.random() < 0.75) { const m = P.herde[0]; z = m === g ? frei(P) : [m.x + rnd(-3.5, 3.5), m.z + rnd(-3.5, 3.5)]; if (!ok(...z)) z = frei(P); } else z = frei(P); [g.zx, g.zz] = z; }
            else if (q < 0.48 && g.k === 'pferd' || g.mama && q < 0.62) { for (const m of g.mama ? [g] : P.herde) if (!m.halt && Math.random() < 0.8 && (m.st === 'steht' || m.st === 'frisst' || m === g)) { m.st = 'rennt'; m.d = 7; [m.zx, m.zz] = frei(P); } if (!g.mama && Math.random() < 0.4) say(g, T.pferd[0], 0, 1.8); }
            else if (q < 0.76) { g.st = 'frisst'; g.d = rnd(5, 14); } else if (q < 0.86 && g.k !== 'pferd' && !wild) { g.st = 'liegt'; g.d = rnd(12, 26); } else { g.st = 'steht'; g.d = rnd(2, 6); if (!wild && Math.random() < 0.22) say(g, pick(T[g.k]), 0, 1.9); } } }
      }
      for (const m of P.herde) if (m !== g) { const dx = g.x - m.x, dz = g.z - m.z, d = Math.hypot(dx, dz), r = (a.r * g.s + ART[m.k].r * m.s) * 0.82; if (d < r && d > 1e-3) { const k = (r - d) * Math.min(1, dt * 3); if (ok(g.x + dx / d * k, g.z + dz / d * k)) { g.x += dx / d * k; g.z += dz / d * k; } } }   // stehen nicht ineinander
      if (!g.mama && !wild) for (const p of X.betrieb.acts) if (p.role === 'bauer' && !p.hid && g.halt !== p) { const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz), r = a.r * 0.8 + 0.35; if (d < r && d > 1e-3) { const k = (r - d) * Math.min(1, dt * 6); if (ok(g.x + dx / d * k, g.z + dz / d * k)) { g.x += dx / d * k; g.z += dz / d * k; } } }
      const e = Math.min(1, dt * 2.6); g.fr += ((g.v > 0.25 && fr === 1 ? 0 : fr) - g.fr) * e; g.lie += (lie - g.lie) * Math.min(1, dt * 1.8); g.kopf += (kopf - g.kopf) * e; g.ph += g.v * dt * a.takt / g.s; void v;
    }
  }
  function scheu(g, x, z) { const P = g.P, a = Math.atan2(g.x - x, g.z - z) + rnd(-0.6, 0.6); g.st = 'flieht'; g.d = rnd(2.5, 4.5); g.lie = 0; stat.schreck++; if (g.k === 'reh') { g.zx = Math.max(P.x - P.rx, Math.min(P.x + P.rx, g.x + Math.sin(a) * 14)); g.zz = Math.max(P.z - P.rz, Math.min(P.z + P.rz, g.z + Math.cos(a) * 14)); } else { g.zx = Math.max(P.x0 + 2, Math.min(P.x1 - 2, g.x + Math.sin(a) * 12)); g.zz = Math.max(P.z0 + 2, Math.min(P.z1 - 2, g.z + Math.cos(a) * 12)); } }
  function schreck(x, z, r) { for (const g of tiere) if (!g.halt && Math.hypot(g.x - x, g.z - z) < 48 + r * 5) { if (Math.random() < (g.k === 'kuh' ? 0.3 : 0.75)) scheu(g, x, z); else g.kopf = 0; } for (const k of katzen) if (Math.hypot(k.x - x, k.z - z) < 20 + r * 3) { k.st = 'flieht'; k.d = 3; k.beute = null; } }

  // ---------- Katzen und Ratten ----------
  const leute = () => CITY.peds.filter((p) => !p.hid && p.st === 'ring' && !p.re && !p.pre && !p.chat && !(p.cd > 0) && !p.opfer && !p.fest && !p.flieht && !CITY.net.road(p.x, p.z));
  function simStadt(dt) {
    const n = nacht(), L = leute(); const okS = (x, z) => stadtFrei(x, z, 0.12);
    for (const r of ratten) {
      r.t += dt; r.d -= dt; if (r.weg > 0) { if ((r.weg -= dt) <= 0) { if (!n && Math.random() < 0.55) { r.weg = rnd(8, 16); continue; } const q = ort();   // Ratten kommen vor allem nachts heraus
        if (q && !X.seen(q[0], CITY.G, q[1], 1)) { r.x = q[0]; r.z = q[1]; r.st = 'schnuppert'; r.d = 3; } else r.weg = 1; } continue; } if (r.maul) continue;
      const jaeger = katzen.find((k) => k.beute === r && k.st === 'jagt'), nah = L.find((p) => Math.hypot(p.x - r.x, p.z - r.z) < 1.9);
      if (nah && !(r.cd > R.time)) { r.cd = R.time + 9; nah.cd = 14; X.life.react(nah, 'jump', 1.1, r); if (Math.random() < 0.8) say(nah, pick(T.iih), 1, 2.4); r.d = 0; r.st = 'schnuppert'; r.eilig = 1; }
      if (r.st === 'huscht') { if (lauf(r, r.zx, r.zz, jaeger ? (r.flink ? 5.2 : 3.6) : r.eilig ? 4.2 : 2.6, dt, okS) || r.d < -5) { r.st = 'schnuppert'; r.d = jaeger ? 0.05 : rnd(1.5, 6); r.eilig = 0; } }
      else { r.v *= Math.exp(-dt * 9); if (r.d < 0 || jaeger && r.d < 0.4) { const q = ort(r, jaeger ? 9 : 12); if (q) { [r.zx, r.zz] = q; r.st = 'huscht'; r.d = 0; r.hand = Math.random() < 0.5 ? 1 : -1; } else { r.d = 1; r.fehl = (r.fehl || 0) + 1; if (r.fehl > 6 && !X.seen(r.x, CITY.G, r.z, 1)) { r.fehl = 0; r.weg = 1; } } } }
    }
    for (const k of katzen) {
      k.t += dt; k.d -= dt; let si = 0, fr = 0, kopf = 0, duck = 0; const b = k.beute;
      if (!b && (k.st === 'sitzt' || k.st === 'geht') && !(k.pause > R.time)) { const r = ratten.find((q) => !(q.weg > 0) && !q.maul && Math.hypot(q.x - k.x, q.z - k.z) < 15); if (r) { k.beute = r; k.st = 'lauert'; k.d = rnd(1.4, 2.6); } }
      if (k.st === 'lauert') { duck = 1; if (b) k.yaw += ang(k.yaw, Math.atan2(b.x - k.x, b.z - k.z)) * Math.min(1, dt * 5); k.v *= Math.exp(-dt * 8); if (k.d < 0) { k.st = 'jagt'; k.d = rnd(4, 7); if (b) b.flink = Math.random() < 0.45; const p = L.find((q) => Math.hypot(q.x - k.x, q.z - k.z) < 6); if (p && Math.random() < 0.5) say(p, pick(T.jagd), 0, 2); } }
      else if (k.st === 'jagt') { if (!b || b.weg > 0) { k.st = 'geht'; k.beute = null; } else { lauf(k, b.x, b.z, 4.5, dt, okS); if (b.flink && Math.hypot(b.x - k.x, b.z - k.z) < 0.6) { b.flink = false; stat.entwischt++; say(b, pick(T.ratte), 0, 1.4); const q = ort(b, 14); if (q) { [b.zx, b.zz] = q; b.st = 'huscht'; b.d = 0; b.eilig = 1; } k.beute = null; k.st = 'sitzt'; k.d = rnd(6, 12); k.pause = R.time + 14; if (Math.random() < 0.6) k.ruf = 1; }   // Haken geschlagen: vorbei
        else if (Math.hypot(b.x - k.x, b.z - k.z) < 0.42) { b.maul = k; k.st = 'traegt'; stat.gefangen++; say(b, pick(T.ratte), 0, 1.4); for (let i = 0; i < 7; i++) X.part({ k: 0, x: b.x, y: CITY.G + 0.25, z: b.z, vx: rnd(-1.6, 1.6), vy: rnd(1, 2.6), vz: rnd(-1.6, 1.6), s: 0.07, c: [0.85, 0.78, 0.66], e: 0, life: 0.7, t: 0, rot: 0, rs: 4 }); const p = L.find((q) => Math.hypot(q.x - k.x, q.z - k.z) < 7); if (p) { X.life.react(p, 'cheer', 1.8, k); p.cd = 12; say(p, pick(T.bravo), 1, 2.2); } const q = ort(k, 16) || [k.x, k.z]; [k.zx, k.zz] = q; k.d = 9; } else if (k.d < 0) { stat.entwischt++; k.beute = null; if (!X.seen(b.x, CITY.G, b.z, 1)) b.weg = 6; k.st = 'sitzt'; k.d = rnd(6, 12); k.pause = R.time + 14; if (Math.random() < 0.6) say(k, T.katze[1], 0, 1.8); } } }
      else if (k.st === 'traegt') { if (lauf(k, k.zx, k.zz, 1.5, dt, okS) || k.d < 0) { if (b) { b.maul = null; b.weg = rnd(14, 30); } k.beute = null; k.st = 'sitzt'; k.d = rnd(10, 18); k.pause = R.time + 12; say(k, T.katze[2], 0, 2); } }
      else if (k.st === 'flieht') { if (!k.fz) k.fz = ort(k, 18) || ort(); if (lauf(k, k.fz[0], k.fz[1], 4.6, dt, okS) || k.d < 0) { k.st = 'sitzt'; k.d = rnd(4, 8); k.fz = null; } }
      else if (k.st === 'geht') { if (lauf(k, k.zx, k.zz, 0.9, dt, okS) || k.d < -8) { k.st = 'sitzt'; k.d = rnd(6, 16); } }
      else { k.v *= Math.exp(-dt * 7); si = 1; if (k.halt) { kopf = Math.max(-0.7, Math.min(0.7, ang(k.yaw, Math.atan2(k.halt.x - k.x, k.halt.z - k.z)))); if (k.halt.re === null || k.halt.hid) k.halt = null; } else { const w = (k.t * 0.16) % 1; if (w > 0.6) { fr = 1; kopf = 0.4; } else kopf = Math.sin(k.t * 0.6) * 0.8; if (k.d < 0) { const r = ratten.find((q) => !(q.weg > 0) && !q.maul && Math.hypot(q.x - k.x, q.z - k.z) < 40), q = (r && Math.random() < 0.6 && ort({ x: k.x + (r.x - k.x) * 0.3, z: k.z + (r.z - k.z) * 0.3 }, 6)) || ort(k); if (q) { [k.zx, k.zz] = q; k.st = 'geht'; k.d = 0; k.hand = Math.random() < 0.5 ? 1 : -1; } else k.d = 4; } } }   // sitzt, putzt sich, schaut
      if (!k.halt && k.st !== 'jagt' && k.st !== 'flieht' && !(k.gruss > R.time)) for (const p of CITY.peds) { if (p.hid) continue; const d = Math.hypot(p.x - k.x, p.z - k.z);
        if (p.dog && Math.hypot(p.dog.x - k.x, p.dog.z - k.z) < 3.4) { k.gruss = R.time + 15; k.st = 'flieht'; k.d = 4; if (b) { b.maul = null; k.beute = null; } p.dog.hop = 1; say(p.dog, pick(T.wuff), 0, 1.6); break; }
        if (d < 2.6 && k.st === 'sitzt' && L.includes(p)) { k.gruss = R.time + 26; const st = d < 2.6 && Math.random() < 0.65 && !p.bag; p.cd = 16; X.life.react(p, st ? 'hockt' : 'stare', st ? 5.2 : 2.6, k); say(p, pick(T.mieze), 0, 2.6); if (st) { k.halt = p; k.d = 7; k.ruf = 3; stat.gestreichelt++; } break; } }
      if (k.ruf > 0 && (k.ruf -= dt) <= 0) say(k, T.katze[2], 0, 2);
      const e = Math.min(1, dt * 5); k.si += (si - k.si) * e; k.fr += (fr - k.fr) * e; k.kopf += (kopf - k.kopf) * e; k.duck = (k.duck || 0) + (duck - (k.duck || 0)) * e; k.ph += k.v * dt * ART.katze.takt * (k.v > 2 ? 0.55 : 1);
    }
    void n;
  }

  // ---------- Schmetterlinge ----------
  function simFalter(dt) {
    const aus = X.DS().night > 0.25, e = X.eye();
    for (const f of falter) {
      f.t += dt; f.aus = aus; if (aus) continue;
      if (f.sitz > 0) { f.sitz -= dt; if (f.sitz <= 0) { const nah = blumen.filter((b) => Math.hypot(b[0] - f.x, b[2] - f.z) < 14 && b !== f.ziel); f.ziel = nah.length ? pick(nah) : pick(blumen); } continue; }
      const z = f.ziel, dx = z[0] - f.x, dy = z[1] - f.y, dz = z[2] - f.z, d = Math.hypot(dx, dz); if (Math.hypot(f.x - e[0], f.z - e[2]) > 80 && Math.random() < dt * 0.3) { const b = blumen.filter((q) => Math.hypot(q[0] - e[0], q[2] - e[2]) < 45); if (b.length) { const q = pick(b); f.x = q[0]; f.z = q[2]; f.y = 1.2; f.ziel = q; continue; } }   // immer dort, wo man hinschaut
      if (d < 0.14 && Math.abs(dy) < 0.12) { f.x = z[0]; f.z = z[2]; f.y = z[1]; f.sitz = rnd(2, 7); stat.falter++; continue; }
      const w = Math.atan2(dx, dz) + (d > 1 ? Math.sin(f.t * 2.3) * 0.9 + Math.sin(f.t * 5.1) * 0.35 : 0), v = Math.min(1.5, 0.35 + d); f.yaw += ang(f.yaw, w) * Math.min(1, dt * 5); f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt; if (d < 0.5) { f.x += dx * dt * 3; f.z += dz * dt * 3; }
      const hoch = d > 1.6 ? 1.5 + Math.sin(f.t * 1.3) * 0.5 : z[1]; f.y += (hoch - f.y) * Math.min(1, dt * 1.8) + Math.sin(f.t * 11) * 0.35 * dt;
      if (Math.random() < dt * 0.12) { const p = leute().find((q) => Math.hypot(q.x - f.x, q.z - f.z) < 2.4); if (p) { p.cd = 14; X.life.react(p, X.V().nahe(p, 3) && !p.bag ? 'point' : 'stare', 2.4, f); if (Math.random() < 0.7) say(p, pick(T.falter), 0, 2.4); } }
    }
  }
  function sim(dt) { if (!weiden.length) return; simWeide(dt); simStadt(dt); simFalter(dt); }

  // ---------- Zeichnen ----------
  function einTier(D, g, nah, flach) {
    const { cityPart, m4 } = D, a = ART[g.k], s = g.s, S = Math.sin, lie = g.lie || 0, si = g.si || 0, du = g.duck || 0, renn = cl((g.v - a.v * 1.8) / 1.5), v = cl(g.v * (g.k === 'katze' ? 1.4 : 1.8)), t = g.t;
    const sink = lie * (a.bh - 0.1) + du * a.bh * 0.35, hop = renn * Math.abs(S(g.ph)) * a.bh * 0.28, M = m4.mul(m4.mul(m4.tr(g.x, CITY.G + g.gy + (g.k === 'katze' ? 0.1 : 0) + (hop - sink) * s, g.z), m4.ry(g.yaw)), m4.sc(s, s, s));
    const N = g.k === 'kuh' && g.mama ? 'kalb' : g.k === 'reh' && g.s < 0.8 ? 'kitz' : g.k;   // Jungtiere: ohne Hörner und Euter, Kitze gepunktet
    if (!nah) { cityPart(N + '_f', M, g.tint); return; }
    const hz = a.b[2][1], K = m4.mul(M, m4.mul(m4.mul(m4.tr(0, a.bh, hz), m4.rx(renn * S(g.ph + 0.7) * 0.1 - si * 0.62)), m4.tr(0, -a.bh - si * a.bh * 0.55, -hz)));   // beim Sitzen kippt der Rumpf um die Hinterbeine
    cityPart(N + '_k', K, g.tint);
    const kau = g.fr > 0.5 && g.k !== 'katze' ? S(t * 7) * 0.03 : 0, fr = g.k === 'katze' ? g.fr * 0.5 : g.fr, ny = g.fr > 0.6 ? S(t * 0.9) * 0.22 : 0; cityPart(N + (g.bock ? '_h2' : '_h'), m4.mul(K, m4.mul(m4.mul(m4.tr(0, a.h[0], a.h[1]), m4.ry(g.kopf + ny)), m4.rx(fr * a.fr + kau + si * 0.6 + S(g.ph * 2) * 0.05 * v - renn * 0.12 + lie * 0.08 + (g.fr < 0.2 ? S(t * 1.1) * 0.03 : 0)))));
    if (a.s) cityPart(g.k + '_s', m4.mul(K, m4.mul(m4.mul(m4.tr(0, a.s[0], a.s[1]), m4.ry(g.k === 'katze' ? S(t * 1.6) * (0.35 + du * 0.5) : 0)), m4.mul(m4.rz(g.k === 'katze' ? 0 : S(t * 1.7 * g.dreh) * (0.12 + 0.4 * cl(S(t * 0.37) * 3))), m4.rx(renn * (g.k === 'katze' ? -0.2 : 0.8) + (g.k === 'katze' ? si * 0.9 : 0))))));
    for (let i = 0; i < 4; i++) { const [x, z] = a.b[i], vorn = i < 2, d = i === 0 || i === 3 ? 1 : -1, w = renn > 0.3 ? S(g.ph + (vorn ? 0 : 2.4) + (i % 2) * 0.5) * 0.85 : S(g.ph) * d * 0.5 * v, q = -lie * (vorn ? 1.45 : -1.45) + (si ? (vorn ? si * 0.62 : -si * 1.35) : 0) + (g.k === 'katze' && g.fr > 0.5 && i === 0 ? -1.5 * g.fr : 0) + (g.k === 'pferd' && g.st === 'steht' && i === 0 && S(t * 0.4) > 0.8 ? -0.35 + S(t * 9) * 0.2 : 0);
      cityPart(g.k + '_b', m4.mul(vorn || !si ? K : M, m4.mul(m4.mul(m4.tr(x, a.bh + lie * (0.1 - 0.02), z + (si && !vorn ? si * 0.05 : 0)), m4.rx(w + q)), du ? m4.sc(1, 1 - du * 0.35, 1) : m4.sc(1, 1, 1)))); }
    if (!flach && g.k === 'kuh' && !MOBILE && !nacht()) for (let i = 0; i < 3; i++) { const w = t * (2.4 + i) + i * 2; D.box(g.x + S(w) * 0.9 + S(w * 2.7) * 0.2, CITY.G + 1.5 * s + S(w * 1.9) * 0.35, g.z + Math.cos(w * 1.1) * 0.9, 0.026, 0.022, 0.026, 0.08, 0.08, 0.09, 0, 0); }   // Fliegen
  }
  function draw(D, flach) {
    if (!weiden.length) return; const { cityPart, m4 } = D, e = X.eye(), dist = (g) => Math.hypot(g.x - e[0], g.z - e[2]), [N, F, KL] = MOBILE ? [20, 85, 26] : [48, 170, 60], fern = flach ? N * 0.8 : X.sicht(F);
    for (const g of tiere) { const d = dist(g); if (d < fern && X.seen(g.x, CITY.G + 0.8, g.z, 2.2)) einTier(D, g, d < X.sicht(N), flach); }
    for (const P of weiden) if (!flach && P.voll > 0 && Math.hypot(P.raufe[0] - e[0], P.raufe[1] - e[2]) < X.sicht(F) && X.seen(P.raufe[0], CITY.G + 0.5, P.raufe[1], 2)) { const q = 0.35 + cl(P.voll / 45) * 0.65; cityPart('wz_heu', m4.mul(m4.mul(m4.tr(P.raufe[0], CITY.G + YB + 0.56, P.raufe[1]), m4.ry(P.yaw)), m4.sc(0.92, q, 0.95))); }
    for (const k of katzen) { const d = dist(k); if (d < X.sicht(KL) && X.seen(k.x, CITY.G + 0.4, k.z, 1)) einTier(D, k, d < X.sicht(KL * 0.6), flach); }
    for (const r of ratten) { if (r.weg > 0) continue; const k = r.maul; if (k) { const s = Math.sin(k.yaw), c = Math.cos(k.yaw); r.x = k.x + s * 0.5; r.z = k.z + c * 0.5; } if (dist(r) > X.sicht(KL * 0.7) || !X.seen(r.x, CITY.G + 0.2, r.z, 0.6)) continue;
      const M = k ? m4.mul(m4.mul(m4.tr(r.x, CITY.G + 0.4, r.z), m4.ry(k.yaw + 1.57)), m4.mul(m4.rx(Math.sin(r.t * 14 + R.time * 9) * 0.2), m4.sc(r.s, r.s, r.s))) : m4.mul(m4.mul(m4.tr(r.x, CITY.G + 0.1 + Math.abs(Math.sin(r.t * 22)) * 0.03 * cl(r.v), r.z), m4.ry(r.yaw + (r.st === 'schnuppert' ? Math.sin(r.t * 3) * 0.25 : 0))), m4.mul(m4.rx(r.st === 'schnuppert' ? Math.max(-0.35, Math.sin(r.t * 1.3) * -0.5) : 0), m4.sc(r.s, r.s, r.s))); cityPart('ratte', M, r.tint); cityPart('ratte_s', m4.mul(M, m4.mul(m4.tr(0, 2 / 26, -6 / 26), m4.ry(Math.sin(r.t * (r.v > 1 ? 16 : 3)) * 0.45)))); }
    if (!flach) for (const f of falter) { if (f.aus || dist(f) > X.sicht(MOBILE ? 24 : 45) || !X.seen(f.x, CITY.G + f.y, f.z, 0.5)) continue; const w = f.sitz > 0 ? 0.75 + Math.sin(f.t * 2.2) * 0.65 : Math.sin(f.t * 26) * 0.95, M = m4.mul(m4.mul(m4.tr(f.x, CITY.G + f.y, f.z), m4.ry(f.yaw)), m4.mul(m4.rx(-0.15), m4.sc(f.s, f.s, f.s))); cityPart('falter_r', m4.mul(M, m4.rz(w)), f.tint); cityPart('falter_l', m4.mul(M, m4.rz(-w)), f.tint); }
  }
  return { bau, start, sim, draw, schreck, stat, get tiere() { return tiere; }, get weiden() { return weiden; }, get katzen() { return katzen; }, get ratten() { return ratten; }, get falter() { return falter; }, get rotte() { return rotte; } };
}
