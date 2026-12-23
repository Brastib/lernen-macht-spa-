// Erzbomber – Demonstrationen (ab 6.19). Selten und nie ohne Grund: Der Unmut wächst durch echte Ereignisse (Krach, Stau, Baustelle, Formulare, kahle Mine).
// Ablauf: sammeln → Rede → Zug um die Häuser → Schluss → alle gehen heim. Passanten schauen, klatschen oder ärgern sich, und danach reden alle darüber.
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ANLASS = {
  laerm: { d: 'mehr Ruhe', s: ['ruhe', 'leiser', 'schlaf'], r: ['Ru-he! Ru-he!', 'Wir wol-len schla-fen!', 'Lei-se bom-ben!'], rede: ['Heute Nacht hat mein Bett gewackelt!', 'Wir wollen mal eine Stunde ohne Knall!', 'Sprengen ja. Aber nicht vor dem Frühstück!'] },
  verkehr: { d: 'mehr Busse', s: ['busse', 'zufuss', 'platz'], r: ['Mehr Bus! Mehr Bus!', 'Platz für Fü-ße!', 'Stau ist doof!'], rede: ['Ich stehe schneller, als die Autos fahren!', 'Mehr Busse, dann passt auch jeder rein!'] },
  bau: { d: 'leisere Baustellen', s: ['leiser', 'park', 'pause'], r: ['Kran, mach Pau-se!', 'Wir wol-len ei-nen Park!'], rede: ['Jeden Morgen dieser Hammer!', 'Wo der Kran steht, könnte eine Schaukel stehen!'] },
  natur: { d: 'mehr Bäume', s: ['baum', 'park', 'gras'], r: ['Lasst den Baum stehn!', 'Mehr Grün! Mehr Grün!'], rede: ['Da drüben standen mal Bäume. Jetzt ist da Luft!', 'Für jeden Krater einen Baum!'] },
  papier: { d: 'weniger Formulare', s: ['papier', 'pause', 'ruhe'], r: ['We-ni-ger Pa-pier!', 'Stem-pel weg!'], rede: ['Ich habe ein Formular ausgefüllt, um ein Formular zu bekommen!'] },
};
const T = { komm: ['Bin ich zu früh?', 'Hast du dein Schild dabei?', 'Heute sind wir viele!', 'Mir ist kalt, aber ich bleibe.'], gut: ['Genau!', 'Richtig so!', 'Ich komm mit!', 'Bravo!'], schlecht: ['Geht’s auch leiser?', 'Und wer lässt mich jetzt durch?', 'Habt ihr nichts zu tun?'], ende: ['Danke, dass ihr alle da wart!', 'Das hat gutgetan.', 'Beim nächsten Mal mit Trommel!'] };

export function createDemo(X) {   // X: { CITY, R, S, MOBILE, betrieb, life, klatsch, ringLen, ringPos, ringS, say, newLook, eye, seen, uhr, spaet, gesperrt, ton, wetter }
  const { CITY, R, MOBILE, ringLen, ringPos } = X, W = () => X.betrieb.werk; let D = null, unmut = {}, cool = 420, stat = { demos: 0, meter: 0, gaffer: 0 }, letzte = null;
  const mehr = (k, v) => { unmut[k] = cl((unmut[k] || 0) + v, 0, 2); };
  const platz = (s) => { const L = ringLen(12.5); for (let i = 0; i < 30; i++) { const q = (s + i * 2.5) % L; if ([-5, -2.5, 0, 2.5, 5].every((d) => { const [x, z] = ringPos(12.5, q + d); return !CITY.net.road(x, z); })) return q; } return s; };
  function starte(k, probe) {
    if (D || !CITY.idx.x_pl_ruhe) return false; const A = ANLASS[k], of = CITY.off[k === 'papier' ? 'fin' : 'bau'] || CITY.off.fin || CITY.poi.work[0]; if (!A || !of) return false;
    const L = ringLen(12.5), n = MOBILE ? 6 : 12; D = { k, A, ph: 'sammeln', t: 0, s0: platz(of.s), s: 0, dir: Math.random() < 0.5 ? 1 : -1, weg: 0, ziel: Math.min(L * 0.55, 150), v: 0, m: [], ruf: 0, probe, L }; D.s = D.s0; stat.demos++;
    X.klatsch.merke('demoplan', { d: A.d, x: ringPos(12.5, D.s0)[0], z: ringPos(12.5, D.s0)[1] }); unmut[k] = 0; const H = CITY.poi.home.filter((h) => h.pts.length);
    for (let i = 0; i < n; i++) { const h = H.length ? H[(i * 7 + 3) % H.length] : null; D.m.push(W().actor({ role: 'demo', sp: rnd(1.5, 1.9), bag: false, megafon: i === 0, plakat: i > 0 && i % 3 !== 2 ? 'x_pl_' + pick(A.s) : null, banner: false, i, story: true }, (p) => teil(p, i, h))); }
    return true;
  }
  const soll = (i) => { const r = Math.ceil(i / 2), a = i === 0 ? 0 : (i % 2 ? -0.62 : 0.62), s = D.s - D.dir * r * 1.35, [x, z, tx, tz] = ringPos(12.55, s); return [x + tz * a, z - tx * a, Math.atan2(tx * D.dir, tz * D.dir), s]; };
  const kreis = (i) => { const [x, z, tx, tz] = ringPos(12.55, D.s0); if (i === 0) return [x - tz * -0.2, z + tx * -0.2]; const r = 1 + Math.floor((i - 1) / 4), a = ((i - 1) % 4 - 1.5) * 1.25; return [x + tx * D.dir * -(1.4 + r * 1.15) + tz * a * 0.62, z + tz * D.dir * -(1.4 + r * 1.15) - tx * a * 0.62]; };
  function* teil(p, i, h) {
    const w = W(), zu = (q) => Math.atan2(q[0] - p.x, q[1] - p.z), chef = () => D && D.m[0];
    if (h) { yield* w.wait(p, rnd(0, 9)); const e = h.pts[h.pts.length - 1]; [p.x, p.z] = e; p.hid = false; for (let j = h.pts.length - 2; j >= 0; j--) yield* w.go(p, h.pts[j][0], h.pts[j][1]); } else { [p.x, p.z] = ringPos(12.5, D.s0 + 8 + i); p.hid = false; }
    if (Math.random() < 0.3) X.say(p, pick(T.komm), 0, 2.4); yield* w.ring(p, 12.5, D.s0 - D.dir * (3 + i * 0.3), 2); if (!D) { p.dead = true; return; } yield* w.go(p, ...kreis(i)); p.da = true;
    while (D && (D.ph === 'sammeln' || D.ph === 'rede')) {
      if (i === 0) { if (D.ph === 'rede') { p.pose = 'mega'; X.say(p, D.A.rede[Math.min(D.A.rede.length - 1, D.rn || 0)], 2, 3.6); D.rn = (D.rn || 0) + 1; yield* w.wait(p, 3.8, zu(kreis(3))); p.pose = null; yield* w.wait(p, 0.8); } else yield* w.wait(p, 0.6, zu(kreis(3))); }
      else { const c = chef(), dran = (Math.floor(D.t / 2.6) + i) % 2, b = D.ph === 'rede' ? (c.pose === 'mega' ? 'hoert' : 'klatscht') : dran ? 'talk' : 'nickt'; p.pose = p.plakat ? null : b;   // zuhören, solange geredet wird, in der Pause klatschen; vorher zu zweit abwechselnd reden
        const nb = D.m[i % 2 ? i + 1 : i - 1]; yield* w.wait(p, D.ph === 'rede' ? 0.5 : 1.3, zu(D.ph === 'rede' || !nb ? [c.x, c.z] : [nb.x, nb.z])); p.pose = null; if (D && D.ph === 'rede' && b === 'klatscht' && Math.random() < 0.12) X.say(p, pick(T.gut), 1, 1.6); }
    }
    while (D && D.ph === 'zug') {   // jeder hält seinen Platz im Zug
      const dt = yield, q = soll(i), dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz), v = Math.min(3, d * 2.2 + (D.v > 0.1 ? D.v * 0.6 : 0)); if (d > 0.08) { const st = Math.min(d, v * dt); p.x += dx / d * st; p.z += dz / d * st; p.v = d > 0.25 || D.v > 0.1 ? Math.max(0.4, v) : 0; w.turn(p, d > 0.6 ? Math.atan2(dx, dz) : q[2], dt, 6); } else { p.v = D.v; w.turn(p, q[2], dt, 6); } p.pose = i === 0 && D.ruf < 1.6 ? 'mega' : p.v < 0.2 && !p.plakat ? 'winkt' : null;
    }
    p.v = 0; p.pose = null; if (D && i === 0) { X.say(p, T.ende[0], 2, 3); } else if (Math.random() < 0.3) X.say(p, pick(T.ende.slice(1)), 0, 2.4); yield* w.wait(p, rnd(2, 6)); p.plakatRunter = true; p.megafon = false;
    const l = CITY.poi.home.slice().sort((a, b) => Math.hypot(a.pts[0][0] - p.x, a.pts[0][1] - p.z) - Math.hypot(b.pts[0][0] - p.x, b.pts[0][1] - p.z)), z = l[i % Math.min(6, l.length)]; if (z) { yield* w.ring(p, 12.5, z.s, 1.5); for (const q of z.pts) yield* w.go(p, q[0], q[1]); } p.hid = true; p.dead = true;
  }
  function sim(dt) {
    if (CITY.stN !== letzte) { letzte = CITY.stN; D = null; }   // Stadt neu gebaut: Figuren sind weg
    cool = Math.max(0, cool - dt); for (const k in unmut) unmut[k] = Math.max(0, unmut[k] - dt / 5000);
    if (!D) { if (cool > 0 || X.gesperrt() || X.spaet() || X.wetter() > 0.75) return; const p = X.uhr(); if (p < 0.12 || p > 0.5) return; let b = null; for (const k in unmut) if (unmut[k] >= 1 && (!b || unmut[k] > unmut[b])) b = k; if (b && starte(b)) cool = 1500 + Math.random() * 900; return; }
    const A = D.A; D.t += dt; if (D.ph !== 'schluss' && (X.gesperrt() || X.spaet() > 1) && !D.probe) { D.ph = 'schluss'; D.t = 0; }
    if (D.ph === 'sammeln') { const da = D.m.filter((p) => p.da).length; if (da >= D.m.length - 1 && D.t > 6 || (D.t > 75 && da >= 3)) { D.ph = 'rede'; D.t = 0; } else if (D.t > 110) { D.ph = 'schluss'; D.t = 0; } }
    else if (D.ph === 'rede') { if (D.t > 4 + A.rede.length * 4.6) { D.ph = 'zug'; D.t = 0; } }
    else if (D.ph === 'zug') {
      const nx = ringPos(12.55, D.s + D.dir * 1.1), hier = ringPos(12.55, D.s), rot = CITY.net.road(nx[0], nx[1]) && !CITY.net.road(hier[0], hier[1]) && !CITY.net.mayWalk(nx[0], nx[1]), hinten = D.m.some((p, i) => { if (p.hid) return false; const q = soll(i); return Math.hypot(q[0] - p.x, q[1] - p.z) > 5; });
      const auf = CITY.net.road(hier[0], hier[1]); D.v += ((rot ? 0 : hinten && !auf ? 0.25 : auf ? 1.7 : 1.15) - D.v) * Math.min(1, dt * 3); if (rot) D.v = 0; D.s = (D.s + D.dir * D.v * dt + D.L) % D.L; D.weg += D.v * dt; stat.meter += D.v * dt;
      D.ruf -= dt; if (D.ruf <= 0) { D.ruf = rnd(3.4, 5); const r = pick(A.r), M = D.m.filter((p) => !p.hid); X.say(M[0], r, 2, 2.6); for (let i = 0; i < 2 && M.length > 3; i++) X.say(pick(M.slice(1)), r, 1, 2.2); const e = X.eye(), v = cl(1.1 - Math.hypot(M[0].x - e[0], M[0].z - e[2]) / 80, 0, 1); if (v > 0.05) for (let i = 0; i < 6; i++) X.ton(i % 3 === 2 ? 150 : 98, 0.12, 0.05 * v, i * 0.24); }
      D.gT = (D.gT || 1.5) - dt; if (D.gT <= 0) { D.gT = rnd(2, 4); const c = D.m[Math.floor(D.m.length / 2)], l = CITY.peds.filter((p) => !p.hid && !p.re && !p.fest && !p.flieht && !p.act && !CITY.net.road(p.x, p.z) && Math.hypot(p.x - c.x, p.z - c.z) < 13); if (l.length) { const p = pick(l), g = X.klatsch.person(p) && X.klatsch.meinung(p, 'demolief') > 0; X.life.react(p, g ? (p.wesen === 'neugier' ? 'film' : p.wesen === 'froh' ? 'cheer' : 'klatscht') : p.wesen === 'muffel' ? 'fist' : 'schuettelt', 2.4, c); if (Math.random() < 0.6) X.say(p, pick(g ? T.gut : T.schlecht), 1, 2.2); stat.gaffer++; } }
      if (D.weg > D.ziel && !auf) { const [x, z] = ringPos(12.55, D.s); if (!CITY.net.road(x, z) && D.m.every((p) => p.hid || !CITY.net.road(p.x, p.z))) { D.ph = 'schluss'; D.t = 0; } }
      if (D.t > 400) { D.ph = 'schluss'; D.t = 0; }
    } else if (D.t > 1) { X.klatsch.vergiss('demoplan'); X.klatsch.merke('demolief', { r: pick(A.r), d: A.d }); D = null; }
  }
  return { sim, mehr, starte, stat, unmut: () => unmut, get D() { return D; }, probe: () => { const l = Object.keys(ANLASS); return starte(pick(l), true); } };
}
