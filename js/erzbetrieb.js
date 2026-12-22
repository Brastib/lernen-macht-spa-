// Erzbomber – Stadtbetrieb (ab 4.0): Busse, Bahn, Post, Basketball, Leute in Innenräumen.
// Jede Figur folgt einem kleinen Drehbuch (Generator): `yield` wartet ein Bild und liefert dt. So ist jeder Ablauf von oben nach unten lesbar
// und bricht nie mittendrin ab. Gezeichnet wird in erzbomber.js (drawPerson liest pose, sub, veh, gy).
import { $t } from './erzlang.js';
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), cl = (x) => Math.max(0, Math.min(1, x));

// Bahn: fester Fahrplan über die Spielzeit. Kommt aus dem Tunnel, hält, fährt weiter; die Richtung wechselt jedes Mal.
export const ZUG = { per: 78, run: 17, stop: 15, y: 0.25, len: 15.25 };
export function zugAt(t, far) {
  const n = Math.floor(t / ZUG.per), u = t - n * ZUG.per, dir = n % 2 ? -1 : 1, T = ZUG.run, v = far / (T - 4), a = v / 8;   // 8 s bremsen
  const pos = (q) => (q < T - 8 ? far - v * q : 0.5 * a * (T - q) * (T - q));   // Abstand zum Halt, q = 0…T
  if (u < T) return { n, dir, x: -dir * pos(u), v: u < T - 8 ? v : a * (T - u), door: 0, on: true, st: 'an' };
  if (u < T + ZUG.stop) { const q = u - T; return { n, dir, x: 0, v: 0, door: cl(q - 0.8) * cl(ZUG.stop - 0.8 - q), left: ZUG.stop - 1.8 - q, on: true, st: 'halt' }; }
  if (u < 2 * T + ZUG.stop) return { n, dir, x: dir * pos(2 * T + ZUG.stop - u), v, door: 0, on: true, st: 'ab' };
  return { n, dir, x: 1e4, v: 0, door: 0, on: false, st: 'weg' };
}

export function createBetrieb(X) {   // X: { CITY, R, MOBILE, newLook, ringLen, ringPos, ringS, say, size() }
  const { CITY, R, MOBILE, ringLen, ringPos, ringS } = X; let acts = [], buses = [], players = [], ball = null;
  let muell = [], tabletts = [];
  const zug = { x: 1e4, on: false, door: 0 };

  // ---------- Grundbewegungen ----------
  function actor(o, script) {
    const p = X.newLook(); Object.assign(p, { x: 0, z: 0, yaw: 0, v: 0, ph: Math.random() * 6, look: 0, tilt: 0, pose: null, sub: null, re: null, t: Math.random() * 9, hid: true, sp: rnd(1.1, 1.6), lat: rnd(0.2, 0.7), gy: 0.1, act: 'x' }, o);
    p.gen = script(p); acts.push(p); return p;
  }
  const turn = (p, a, dt, k = 8) => { p.yaw += angTo(p.yaw, a) * Math.min(1, dt * k); };
  function* wait(p, s, yaw) { p.v = 0; while (s > 0) { const dt = yield; s -= dt; if (yaw !== undefined) turn(p, yaw, dt); } }
  function* go(p, x, z, sp, weiter) {   // weiter = nur ein Zwischenpunkt: nicht abbremsen (vorher stockte der Gang an jedem Wegpunkt)
    for (;;) { const dt = yield, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (CITY.net.alarm && !p.story && !p.trupp && CITY.net.road(p.x + dx / (d || 1) * 0.6, p.z + dz / (d || 1) * 0.6) && !CITY.net.road(p.x, p.z)) { p.v = 0; continue; } const v0 = (sp || p.sp) * (weiter ? 1 : Math.min(1, 0.45 + d)), v = p.v + (v0 - p.v) * Math.min(1, dt * 7); if (d > 0.02) turn(p, Math.atan2(dx, dz), dt); if (d <= Math.max(v * dt, 0.004)) { p.x = x; p.z = z; if (!weiter) p.v = 0; return; } p.x += dx / d * v * dt; p.z += dz / d * v * dt; p.v = v; }
  }
  function* path(p, pts, sp) { for (let i = 0; i < pts.length; i++) yield* go(p, pts[i][0], pts[i][1], sp, i < pts.length - 1); }
  function* ring(p, o, s1, sp) {   // auf dem Gehweg entlang, kurzer Weg
    const L = ringLen(o); let s = ringS(o, p.x, p.z), d = ((s1 - s) % L + L) % L; const dir = d < L / 2 ? 1 : -1; if (dir < 0) d = L - d;
    while (d > 0.3) { const k = Math.min(1.2, d); s += k * dir; d -= k; const [x, z, tx, tz] = ringPos(o, s), gx = x + tz * p.lat * dir * 0.6, gz = z - tx * p.lat * dir * 0.6; if (CITY.net.road(gx, gz) && !CITY.net.road(p.x, p.z)) { let t = 0; while (!CITY.net.mayWalk(gx, gz) && t < 40) { const dt = yield; t += dt; p.v = 0; turn(p, Math.atan2(gx - p.x, gz - p.z), dt); p.look = Math.sin(p.t * 1.7) * 0.7; } p.look = 0; } yield* go(p, gx, gz, CITY.net.road(gx, gz) ? Math.max(sp || p.sp, 2) : sp, d > 0.3); } p.v = 0;   // 5.2: am Zebrastreifen warten, statt vor den Bus zu laufen
  }
  function* sit(p, s) { p.pose = 'sit'; p.sub = pick([null, 'tel2', 'lesen', null]); yield* wait(p, s); p.sub = null; p.pose = null; yield* wait(p, 0.9); }
  const GESTE = ['uhr', 'streck', 'kratz', 'schuh', 'gaehn', 'wippt'];
  function idle(p, dt) {   // Zeitvertreib beim Warten: umsehen, Uhr, Handy, trinken – mit Pausen dazwischen
    p.idT = (p.idT === undefined ? rnd(1, 6) : p.idT) - dt;
    if (p.idT <= 0) { if (p.sub || GESTE.includes(p.pose)) { p.sub = null; p.pose = null; p.idT = rnd(3, 9); } else { const k = pick(['uhr', 'tel', 'tel2', 'trinken', 'um', 'streck', 'kratz', 'schuh', 'wippt', X.spaet() ? 'gaehn' : 'um']); if (GESTE.includes(k)) p.pose = k; else p.sub = k; p.idT = k === 'schuh' ? 3.4 : GESTE.includes(k) ? 2.1 : rnd(4, 9); } }
    p.look += ((p.sub === 'um' || !p.sub ? Math.sin(p.t * 0.7 + p.lat * 9) * (p.sub === 'um' ? 0.9 : 0.3) : 0) - p.look) * Math.min(1, dt * 4);
  }
  const calm = (p) => { p.sub = null; if (GESTE.includes(p.pose)) p.pose = null; p.look = 0; };
  function* local(p, lx, lz, s) { const v = p.veh, x0 = v.lx, z0 = v.lz, a = Math.atan2(lx - x0, lz - z0); let t = 0; v.ry = a; while (t < s) { t += yield; const k = Math.min(1, t / s); v.lx = x0 + (lx - x0) * k; v.lz = z0 + (lz - z0) * k; p.v = 1.1; } p.v = 0; }
  function* steig(p, lx, lz, y, s) { const v = p.veh, x0 = v.lx, z0 = v.lz, y0 = v.y; let t = 0; v.ry = Math.atan2(lx - x0, lz - z0); while (t < s) { t += yield; const k = Math.min(1, t / s); v.lx = x0 + (lx - x0) * k; v.lz = z0 + (lz - z0) * k; v.y = y0 + (y - y0) * cl(k * 1.8); p.v = 1.5; } p.v = 0; }
  function* local2(p, lx, lz, s) { const v = p.veh, x0 = v.lx, z0 = v.lz; let t = 0; while (t < s) { t += yield; const k = Math.min(1, t / s); v.lx = x0 + (lx - x0) * k; v.lz = z0 + (lz - z0) * k; p.v = 0.7; } p.v = 0; }   // seitlich in die Sitzreihe, ohne sich zu drehen
  function* dreh(p, a, s) { const v = p.veh, a0 = v.ry; let t = 0; while (t < s) { t += yield; v.ry = a0 + angTo(a0, a) * Math.min(1, t / s); } }
  function* sinkt(p, y, s) { const v = p.veh, y0 = v.y; let t = 0; while (t < s) { t += yield; const k = Math.min(1, t / s); v.y = y0 + (y - y0) * k * k * (3 - 2 * k); } }
  const world = (c, lx, lz) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); return [c.x + lx * k + lz * s, c.z - lx * s + lz * k]; };
  function* out(p, h) { const e = h.pts[h.pts.length - 1]; p.x = e[0]; p.z = e[1]; p.hid = false; for (let i = h.pts.length - 2; i >= 0; i--) yield* go(p, h.pts[i][0], h.pts[i][1]); }
  function* inn(p, h) { for (const q of h.pts) yield* go(p, q[0], q[1]); p.hid = true; }

  // ---------- Busse ----------
  const SEATS = [[0.69, -3.95], [0.69, -2.95], [0.69, -0.7], [0.69, 0.3], [0.69, 1.3], [-0.69, -3.95], [-0.69, -0.7], [-0.69, 0.3]], DOORZ = [-2.125, 3.875];
  function busHook(c, dt) {   // liefert die freie Strecke bis zur Haltestelle; bedient Türen
    const b = c.bus, st = CITY.stops.find((q) => q.e === c.e); if (c.T || !st) { b.at = null; c.geparkt = false; return 99; }
    if (b.done === st) { c.geparkt = false; return 99; } const d = st.d - c.d; if (d < -1.5) { b.done = st; return 99; } if (d < 11) c.geparkt = true;   // 5.1: fährt an den Bordstein
    if (d > 0.12 || c.v > 0.25) return Math.max(0, d);
    b.t = (b.t || 0) + dt; const close = b.t > 6 && (!b.pend || b.t > 20) || b.closing; if (close) b.closing = true;
    b.door = Math.max(0, Math.min(1, b.door + (close ? -dt : dt) * 1.3)); b.at = !close && b.door > 0.95 ? st : null;
    if (close && b.door <= 0 && b.t > 7) { b.done = st; b.t = 0; b.closing = false; b.at = null; return 99; } return 0;
  }
  const busAt = (st) => buses.find((c) => c.bus.at === st && c.bus.t < 15);
  function* rider(p, st) {
    let h = pick(st.homes); yield* wait(p, rnd(0, 26));
    for (;;) { while (X.spaet() > 1 && Math.random() < 0.8) { p.hid = true; yield* wait(p, 9); }   // nachts fährt kaum noch jemand
      yield* out(p, h); yield* ring(p, 12.5, st.s);
      const n = st.wait.findIndex((q) => !q.by), w = st.wait[Math.max(0, n)]; w.by = p; yield* go(p, w.x, w.z); let bus;
      while (!(bus = busAt(st)) || bus.bus.free.length === 0) { const dt = yield; p.v = 0; turn(p, st.yaw + p.lat - 0.4, dt, 3); idle(p, dt); }
      calm(p); w.by = null; const B = bus.bus, seat = B.free.splice(Math.floor(Math.random() * B.free.length), 1)[0], dz = DOORZ[Math.abs(world(bus, 0, DOORZ[0])[0] - p.x) + Math.abs(world(bus, 0, DOORZ[0])[1] - p.z) < Math.abs(world(bus, 0, DOORZ[1])[0] - p.x) + Math.abs(world(bus, 0, DOORZ[1])[1] - p.z) ? 0 : 1]; B.pend++;
      const di = DOORZ.indexOf(dz); let e = world(bus, -2.35, dz); yield* go(p, e[0], e[1], 1.6); while (B.lock[di] && B.lock[di] !== p) { const dt = yield; p.v = 0; turn(p, bus.yaw + Math.PI / 2, dt); } B.lock[di] = p;   // einer nach dem anderen
      yield* wait(p, 0.25, bus.yaw + Math.PI / 2); p.veh = { v: bus, lx: -2.35, lz: dz, y: 0.1, ry: Math.PI / 2 }; yield* steig(p, -1.25, dz, 0.36, 0.55); yield* steig(p, -0.2, dz, 0.62, 0.6); B.lock[di] = null; B.pend--;   // Stufe hoch, dann in den Gang
      yield* local(p, -0.2, SEATS[seat][1] + 0.5, Math.max(0.5, Math.abs(dz - SEATS[seat][1]) * 0.42)); yield* dreh(p, 0, 0.35); yield* local2(p, SEATS[seat][0], SEATS[seat][1] + 0.1, 0.55); p.pose = 'sit'; yield* sinkt(p, 0.44, 0.8); p.sub = pick([null, 'tel2', 'lesen', null]);
      const to = pick(CITY.stops.filter((q) => q !== st)); while (!(B.at === to && B.t < 12)) { const dt = yield; p.v = 0; p.look = Math.sin(p.t * 0.35 + p.lat * 7) * 0.7; void dt; }
      B.pend++; p.sub = null; p.look = 0; p.pose = null; yield* sinkt(p, 0.62, 0.8); yield* local2(p, -0.2, SEATS[seat][1] + 0.45, 0.6); B.free.push(seat); yield* local(p, -0.2, DOORZ[0], Math.max(0.5, Math.abs(DOORZ[0] - SEATS[seat][1]) * 0.42));
      while (B.lock[0] && B.lock[0] !== p) { p.v = 0; yield; } B.lock[0] = p; yield* dreh(p, -Math.PI / 2, 0.25); yield* steig(p, -1.25, DOORZ[0], 0.36, 0.5); yield* steig(p, -2.3, DOORZ[0], 0.1, 0.55); B.lock[0] = null;
      e = world(bus, -2.3, DOORZ[0]); p.x = e[0]; p.z = e[1]; p.yaw = bus.yaw - Math.PI / 2; p.veh = null; B.pend--; st = to; h = pick(st.homes);
      yield* ring(p, 12.5, h.s); yield* inn(p, h); yield* wait(p, rnd(6, 30));
    }
  }

  // ---------- Bahn ----------
  const TSEAT = []; for (const w of [-1, 0, 1]) for (const z of [-6.25, -2.25, 0.75, 2.25, 5.75]) for (const x of [-0.75, 0.75]) TSEAT.push([w, x, z]);
  function zugPos(p) { const v = p.veh; p.x = CITY.bhf.x + zug.x + v.w * ZUG.len + v.lx; p.z = CITY.bhf.zt + v.lz; p.gy = v.y; p.yaw = v.ry; p.hid = !zug.on; }
  function* reisend(p, B) {
    yield* wait(p, rnd(0, 40)); let home = pick(B.homes);
    for (;;) {
      yield* out(p, home); yield* ring(p, 12.5, B.s); yield* path(p, B.down); p.hid = true; yield* wait(p, rnd(4, 7));   // Unterführung unter der Stadt
      p.x = B.up[0][0]; p.z = B.up[0][1]; p.plat = true; p.gy = B.h; p.hid = false; yield* path(p, B.up.slice(1));
      const wx = B.x + pick([-1, 0, 1]) * ZUG.len + pick([-3.9, 3.9]), w = [wx + rnd(-1.3, 1.3), B.z0 + rnd(1.1, 2)]; yield* go(p, w[0], w[1]);
      while (!(zug.st === 'halt' && zug.door > 0.9 && zug.left > 5)) { const dt = yield; p.v = 0; turn(p, rnd(-0.1, 0.1) + p.lat - 0.4, dt, 2); idle(p, dt); }
      calm(p); const s = pick(TSEAT); yield* go(p, wx, B.z1 - 0.15, 1.9);
      const lx = wx - B.x - s[0] * ZUG.len, w0 = Math.round((wx - B.x) / ZUG.len); p.veh = { zug: true, w: w0, lx: wx - B.x - w0 * ZUG.len, lz: -1.2, y: 1.38, ry: 0 }; void lx;
      yield* zlocal(p, p.veh.lx, 0, 0.8); yield* zlocal(p, s[2], 0, 1.4); yield* zlocal(p, s[2], s[1], 0.5); p.pose = 'sit'; p.veh.y = 1.2; p.veh.ry = Math.PI / 2; p.sub = pick([null, 'lesen', 'tel2', null]);
      while (zug.on) yield; const back = zug.n + 1 + Math.floor(rnd(0, 2)); while (!(zug.n > back && zug.st === 'halt' && zug.door > 0.9)) { p.v = 0; yield; }
      p.pose = null; p.sub = null; p.veh.y = 1.38; const dz = p.veh.lx < 0 ? -3.9 : 3.9; yield* wait(p, 0.7); yield* zlocal(p, p.veh.lx, 0, 0.5); yield* zlocal(p, dz, 0, 1.2); yield* zlocal(p, dz, -1.5, 0.7); p.veh = null; p.gy = B.h;
      yield* go(p, p.x, B.z0 + 1.6); yield* path(p, B.up.slice().reverse()); p.hid = true; p.plat = false; p.gy = 0.1; yield* wait(p, rnd(4, 7));
      const e = B.down[B.down.length - 1]; p.x = e[0]; p.z = e[1]; p.hid = false; yield* path(p, B.down.slice().reverse()); home = pick(B.homes); yield* ring(p, 12.5, home.s); yield* inn(p, home); yield* wait(p, rnd(15, 50));
    }
  }
  function* zlocal(p, x, z, s) { const v = p.veh, x0 = v.lx, z0 = v.lz; let t = 0; v.ry = Math.atan2(x - x0, z - z0); while (t < s) { t += yield; const k = Math.min(1, t / s); v.lx = x0 + (x - x0) * k; v.lz = z0 + (z - z0) * k; p.v = 1.1; } p.v = 0; }

  // ---------- Innenräume: Laden, Post, Wohnhaus ----------
  const inRoom = (k, lx, lz) => { const r = CITY.rooms[k]; return world(r, lx, lz); }, roomYaw = (k, a) => CITY.rooms[k].yaw + a;
  const keep = { body: 'p_torso_broad', hair: 'p_hair_short', acc: ['p_schuerze'], bag: false, tint: [[0.92, 0.9, 0.84], [0.25, 0.28, 0.36], [0.86, 0.66, 0.5], [0.35, 0.22, 0.12]] };
  const post = () => ({ body: pick(['p_torso_slim', 'p_torso_broad']), hair: 'p_hair_short', hat: null, acc: [], bag: false, tint: [[0.96, 0.76, 0.12], [0.18, 0.2, 0.26], pick([[0.96, 0.82, 0.7], [0.66, 0.46, 0.32], [0.86, 0.66, 0.5]]), pick([[0.12, 0.09, 0.07], [0.55, 0.18, 0.1], [0.72, 0.55, 0.3]])] });
  function* keeper(p, k, spots, talk) {   // steht hinter der Theke, räumt um, redet mit Kunden
    const [x, z] = inRoom(k, spots[0][0], spots[0][1]); p.x = x; p.z = z; p.hid = false; p.room = k;
    for (;;) {
      const s = pick(spots), q = inRoom(k, s[0], s[1]); yield* go(p, q[0], q[1], 1); let t = rnd(5, 12);
      while (t > 0) { const dt = yield; t -= dt; p.v = 0; const c = talk(); turn(p, roomYaw(k, s[2] && !c ? s[2] : 0), dt, 5); p.pose = c && Math.sin(p.t * 0.9) > 0 ? 'talk' : s[2] && !c ? 'eat0' : null; if (c) t = Math.max(t, 0.5); }
      p.pose = null;
    }
  }
  function* kunde(p, P) {   // Postkunde aus der Nachbarschaft
    yield* wait(p, rnd(0, 25));
    for (;;) {
      while (X.zu('b_post')) { p.hid = true; yield* wait(p, 6); } const h = pick(P.homes); p.drin = true; if (Math.random() < 0.6) p.carry = 'p_paket'; yield* out(p, h); yield* ring(p, P.o, P.s); yield* path(p, P.way);
      const i = P.spots.findIndex((q) => !q.by), s = P.spots[Math.max(0, i)]; s.by = p; yield* path(p, s.pts); let t = rnd(7, 13); p.v = 0;
      while (t > 0) { const dt = yield; t -= dt; turn(p, roomYaw('b_post', Math.PI), dt); if (t < 5) p.carry = null; p.pose = Math.sin(p.t * 1.1) > 0.2 && !p.carry ? 'talk' : null; }
      p.pose = null; s.by = null; yield* path(p, s.pts.slice(0, -1).reverse()); yield* path(p, P.way.slice().reverse()); p.drin = false; yield* ring(p, P.o, h.s); yield* inn(p, h); p.carry = null; yield* wait(p, rnd(10, 45));
    }
  }
  function* bewohner(p) {
    const q = (x, z) => inRoom('b_wohn', x, z); [p.x, p.z] = q(2.3, -1.9); p.hid = false; p.room = 'b_wohn';
    for (;;) {
      yield* path(p, [q(3.1, -1.8), q(3.55, -2.75)]); p.yaw = roomYaw('b_wohn', -Math.PI / 2); p.seatY = 0.12; yield* sit(p, rnd(16, 30)); p.seatY = 0;
      yield* path(p, [q(3.1, -4.9), q(-0.6, -5.8), q(-2.9, -6.7)]); yield* wait(p, 0.6, roomYaw('b_wohn', Math.PI)); p.pose = 'hammer0'; yield* wait(p, rnd(6, 11)); p.pose = null; yield* path(p, [q(-0.6, -5.8), q(1.9, -6.9)]); p.sub = 'um'; yield* wait(p, rnd(3, 6), roomYaw('b_wohn', Math.PI)); p.sub = null; yield* path(p, [q(0, -4.8), q(-0.2, -1.6)]);
    }
  }

  // ---------- Restaurants: hinein, bestellen, am Tisch essen oder mitnehmen; der Müll landet im Eimer – oder auf der Straße ----------
  const GK = {   // Plätze in Hauskoordinaten: Theke, Bedienung, Stühle (x, Blickrichtung), Tische, Eimer
    b_burger: { th: [[-0.7, -4.35], [2.8, -4.35]], bed: [[-0.7, -6.5], [1.6, -6.6], [2.8, -6.5]], kochen: [0.4, -6.75], tisch: [0.25, 3.25], z: -2.25, eimer: [-4.1, -4.4], gang: -3.55, ware: 'p_burger' },
    b_fries: { doener: true, th: [[-0.7, -4.35], [2.8, -4.35]], bed: [[-0.7, -6.5], [1.6, -6.6], [2.8, -6.5]], kochen: [0.4, -6.75], tisch: [0.25, 3.25], z: -2.25, eimer: [-4.1, -4.4], gang: -3.55, ware: 'p_doener' },
    b_cafe: { th: [[-0.4, -4.35], [1.3, -4.35]], bed: [[-0.4, -6.6], [1.2, -6.6], [-2.6, -6.6]], kochen: [0.1, -6.6], tisch: [-3.25, 0.5], z: -2.25, eimer: [4.1, -5.2], gang: -3.55, ware: 'p_becher' },
    b_drug: { th: [[1.3, -4.1]], bed: [[1.3, -6.2], [3, -6.4], [-0.8, -6.4]], kochen: [0.6, -6.9], tisch: [], z: 0, eimer: null, gang: -3.6, ware: 'p_paket' } };
  const wurf = (p, k, spread = 0.35) => { if (muell.length > 45) muell.shift(); muell.push({ x: p.x + Math.sin(p.yaw + 1.2) * 0.5 + rnd(-spread, spread) * 0.4, z: p.z + Math.cos(p.yaw + 1.2) * 0.5 + rnd(-spread, spread) * 0.4, k, r: rnd(0, 6.28), t: 0, y: CITY.net.road(p.x, p.z) ? 0.02 : 0.11 }); X.saveMuell(muell.map((m) => [+m.x.toFixed(2), +m.z.toFixed(2), m.k, +m.r.toFixed(2), m.y])); };
  function* entsorgen(p, k) {   // Eimer in der Nähe? Die meisten nehmen ihn. Manche lassen es einfach fallen.
    const L = ringLen(12.5), s0 = ringS(12.5, p.x, p.z), b = CITY.bins.filter((q) => q.x < 1e3 && Math.hypot(q.x - p.x, q.z - p.z) < 30).map((q) => ({ q, s: ringS(12.5, q.x, q.z) })).filter((q) => { const d = Math.abs(q.s - s0) % L; return Math.min(d, L - d) < 30 && gleicheSeite(p, q.q); }).sort((a, c) => Math.hypot(a.q.x - p.x, a.q.z - p.z) - Math.hypot(c.q.x - p.x, c.q.z - p.z))[0];
    if (b && Math.random() < 0.58) { yield* ring(p, 12.5, b.s); const dx = b.q.x - p.x, dz = b.q.z - p.z, d = Math.hypot(dx, dz); yield* go(p, b.q.x - dx / d * 0.75, b.q.z - dz / d * 0.75); yield* wait(p, 0.3, Math.atan2(dx, dz)); p.pose = 'griff2'; yield* wait(p, 0.6, Math.atan2(dx, dz)); p.imbiss = p.speise = null; p.sub = null; p.pose = null; stat.eimer++; }
    else { p.sub = null; yield* wait(p, 0.4); p.pose = 'werf'; yield* wait(p, 0.35); p.imbiss = p.speise = null; wurf(p, k); stat.boden++; yield* wait(p, 0.3); p.pose = null; const z = [...CITY.peds, ...acts].find((q) => q !== p && !q.hid && !q.veh && Math.hypot(q.x - p.x, q.z - p.z) < 7); if (z && Math.random() < 0.5) X.say(z, pick(T.muell), 0, 2.2); }
  }
  const stat = { essen: 0, mit: 0, eimer: 0, boden: 0, auf: 0 };
  const gleicheSeite = (a, b) => { const [W, D] = X.size(), q = (p) => (p.z < 0 ? 0 : p.z > D ? 1 : p.x < 0 ? 2 : 3); return q(a) === q(b); };
  function* esser(p, g) {
    const C = GK[g.k], r = CITY.rooms[g.k], L = (x, z) => world(r, x, z), dx = r.dx, wait0 = g.k === 'b_drug' ? 3 : 0; yield* wait(p, rnd(0, 40)); let h = pick(g.homes);
    for (;;) {
      while (X.zu(g.k) || (X.spaet() && Math.random() < 0.5)) { p.hid = true; yield* wait(p, rnd(6, 14)); }   // geschlossen, abends gehen weniger essen
      yield* out(p, h); yield* ring(p, 12.5, g.s); p.drin = g; yield* path(p, [...g.way, L(dx, -1.3), L(dx, C.gang)]);
      const t = C.th.map((q, i) => i).sort(() => Math.random() - 0.5).find((i) => !g.th[i]), i = t === undefined ? 0 : t; while (g.th[i] && g.th[i] !== p) { p.v = 0; const dt = yield; idle(p, dt); } calm(p); g.th[i] = p; const T0 = C.th[i];
      yield* path(p, [L(T0[0], C.gang), L(T0[0], T0[1])]); let q = rnd(3.5, 6) + wait0; p.v = 0; while (q > 0) { const dt = yield; q -= dt; turn(p, r.yaw + Math.PI, dt); p.pose = Math.sin(p.t * 1.7) > 0 ? 'talk' : null; } p.pose = null; g.order = { p, t: 0 };   // bestellen
      q = rnd(2.5, 4); while (q > 0) { q -= yield; } g.order = null; const seats = C.tisch.flatMap((x, n) => [-1, 1].map((sg) => ({ id: n * 2 + (sg > 0 ? 1 : 0), x: x + sg, tx: x, sg }))).filter((s) => !g.seat[s.id]), hier = seats.length && Math.random() < 0.62;
      if (hier) {
        const s = pick(seats); g.seat[s.id] = p; p.carry = C.doener ? 'p_tablett_d' : 'p_tablett'; g.th[i] = null; yield* path(p, [L(T0[0], C.gang), L(s.x, C.gang), L(s.x, C.z)]); p.carry = null; const [tx, tz] = L(s.tx + s.sg * 0.22, C.z), tab = { x: tx, z: tz, y: 1.26, k: C.doener ? 'p_tablett_d' : 'p_tablett', r: r.yaw + (s.sg > 0 ? Math.PI / 2 : -Math.PI / 2), leer: false }; if (g.k !== 'b_cafe') tabletts.push(tab);
        yield* wait(p, 0.5, r.yaw - s.sg * Math.PI / 2); p.yaw = r.yaw - s.sg * Math.PI / 2; p.seatY = 0.06; p.pose = 'sit'; yield* wait(p, 1); stat.essen++; const D = rnd(16, 28); let e = D; p.speise = C.ware; p.rest = 1;
        while (e > 0) { const dt = yield; e -= dt; const m = Math.floor(e / 7.2) % 3; p.rest = Math.max(0, e / D); p.sub = m === 1 ? 'talk' : 'essen'; if (g.k === 'b_burger' && m === 2) p.speise = 'p_pommes_stk'; else p.speise = C.ware; if (e < D * 0.4) tab.leer = true; const o = g.seat[s.id ^ 1]; p.look += ((o && o.pose === 'sit' ? 0 : Math.sin(p.t * 0.5) * 0.4) - p.look) * Math.min(1, dt * 3); }
        p.sub = null; p.speise = null; p.look = 0; p.pose = null; yield* wait(p, 0.95); p.seatY = 0; tabletts = tabletts.filter((v) => v !== tab); if (g.k !== 'b_cafe') p.carry = 'p_tablett2'; yield* path(p, [L(s.x, C.gang)]); g.seat[s.id] = null;
        if (C.eimer) { yield* path(p, [L(C.eimer[0], C.gang), L(C.eimer[0], C.eimer[1] + 0.5)]); p.pose = 'griff2'; yield* wait(p, 0.7); p.pose = null; p.carry = null; } p.carry = null; yield* path(p, [L(dx, C.gang)]);
      } else if (g.k !== 'b_drug') { stat.mit++; p.rest = 1; if (g.k === 'b_burger' && Math.random() < 0.4) p.imbiss = true; else p.speise = C.ware; g.th[i] = null; yield* path(p, [L(T0[0], C.gang), L(dx, C.gang)]); } else { p.carry = 'p_paket'; g.th[i] = null; yield* path(p, [L(T0[0], C.gang), L(dx, C.gang)]); }
      yield* path(p, [L(dx, -1.3), ...g.way.slice().reverse()]); p.drin = null;
      if (p.imbiss || p.speise) {   // im Gehen essen
        const L0 = ringLen(12.5); let e = rnd(14, 24), D = e, s = ringS(12.5, p.x, p.z), dir = Math.random() < 0.5 ? -1 : 1; p.sub = 'essen'; let n = 0;
        while (e > 0) { s = (s + dir * 1.2 + L0) % L0; const [x, z] = ringPos(12.5, s); if (CITY.net.road(x, z) || !gleicheSeite({ x, z }, { x: p.x, z: p.z }) || n++ > 40) { dir *= -1; s = (s + dir * 2.4 + L0) % L0; const t0 = p.t; yield* wait(p, 1.5); e -= p.t - t0; continue; } const t0 = p.t; yield* go(p, x, z, 0.95); e -= p.t - t0; p.rest = Math.max(0, e / D); }
        yield* entsorgen(p, g.k === 'b_cafe' ? 'm_becher' : g.k === 'b_fries' ? pick(['m_alu', 'm_alu', 'm_papier']) : p.imbiss ? 'm_tuete' : pick(['m_schachtel', 'm_papier']));
      }
      h = pick(g.homes); yield* ring(p, 12.5, h.s); yield* inn(p, h); p.carry = null; yield* wait(p, rnd(12, 50));
    }
  }
  function* bedienung(p, g) {   // nimmt Bestellungen an, bereitet zu, reicht über die Theke
    const C = GK[g.k], r = CITY.rooms[g.k]; [p.x, p.z] = world(r, C.bed[0][0], C.bed[0][1]); p.hid = false; p.room = g.k;
    for (;;) {
      if (X.zu(g.k) && !acts.some((q) => q.drin === g && !q.hid)) { p.hid = true; p.pose = null; yield* wait(p, 3); continue; } p.hid = false;   // Feierabend
      const i = g.th.findIndex((q) => q && Math.hypot(q.x - world(r, ...C.th[g.th.indexOf(q)])[0], q.z - world(r, ...C.th[g.th.indexOf(q)])[1]) < 0.6);
      if (i >= 0) { const q = world(r, C.th[i][0], C.bed[0][1]); yield* go(p, q[0], q[1], 1.5); let t = 1.2; while (t > 0 && !g.order) { t -= yield; } p.pose = 'talk'; yield* wait(p, 1.4, r.yaw); p.pose = null; if (g.order) { const k = world(r, ...C.kochen); yield* go(p, k[0], k[1], 1.6); p.pose = 'hammer0'; yield* wait(p, 1.6, r.yaw + Math.PI); p.pose = null; yield* go(p, q[0], q[1], 1.6); p.pose = 'griff2'; yield* wait(p, 0.6, r.yaw); p.pose = null; } }
      else { const b = pick(C.bed), q = world(r, b[0], b[1]); yield* go(p, q[0], q[1], 1); p.pose = Math.random() < 0.5 ? 'hammer0' : null; yield* wait(p, rnd(2, 4), r.yaw + (p.pose ? Math.PI : 0)); p.pose = null; }
    }
  }
  function* reiniger(p, n) {   // Stadtreinigung: sucht Müll am Gehweg, hebt ihn mit der Zange auf, leert den Sack am Eimer
    const L = ringLen(12.5); let s = L * n / 2, voll = 0; [p.x, p.z] = ringPos(12.5, s); p.hid = false;
    const step = function* (d) { s = (s + d + L) % L; const [x, z] = ringPos(12.5, s); while (CITY.net.road(x, z) && !CITY.net.road(p.x, p.z) && !CITY.net.mayWalk(x, z)) { const dt = yield; p.v = 0; p.look = Math.sin(p.t) * 0.6; void dt; } p.look = 0; yield* go(p, x, z, CITY.net.road(x, z) ? 2.2 : 1.15, true); };
    for (;;) {
      const m = muell.filter((q) => q.t > 14 && (!q.by || q.by === p)).map((q) => { const e = ringS(12.5, q.x, q.z), d = ((e - s) % L + L) % L; return { q, e, d: d < L / 2 ? d : d - L }; }).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
      if (!m) { for (let i = 0; i < 6; i++) yield* step(1.2); if (Math.random() < 0.2) { p.look = 0.7; yield* wait(p, 1.6); p.look = 0; } continue; }
      m.q.by = p; if (Math.abs(m.d) > 1) { yield* step(Math.sign(m.d) * Math.min(1.2, Math.abs(m.d))); continue; }
      const dx = m.q.x - p.x, dz = m.q.z - p.z, d = Math.hypot(dx, dz) || 1; yield* go(p, m.q.x - dx / d * 0.85, m.q.z - dz / d * 0.85); const a = Math.atan2(m.q.x - p.x, m.q.z - p.z); let t = 0; while (t < 0.6) { const dt = yield; t += dt; p.v = 0; turn(p, a, dt); p.greif = t / 0.6; } yield* wait(p, 0.25);
      muell = muell.filter((q) => q !== m.q); X.saveMuell(muell.map((q) => [+q.x.toFixed(2), +q.z.toFixed(2), q.k, +q.r.toFixed(2), q.y])); stat.auf++; voll++; t = 0.5; while (t > 0) { t -= yield; p.greif = Math.max(0, t / 0.5); } p.greif = 0; if (Math.random() < 0.2) X.say(p, pick(T.putz), 0, 2.4);
      if (voll >= 4) { const b = CITY.bins.filter((q) => q.x < 1e3 && gleicheSeite(p, q)).sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z))[0]; if (b) { yield* ring(p, 12.5, ringS(12.5, b.x, b.z)); s = ringS(12.5, p.x, p.z); p.pose = 'griff2'; yield* wait(p, 1.2, Math.atan2(b.x - p.x, b.z - p.z)); p.pose = null; } voll = 0; }
    }
  }

  // ---------- Postautos: halten, der Bote bringt ein Paket zur Haustür ----------
  function postHook(c, dt) {
    const v = c.post; v.cd -= dt; if (c.T) return 99;
    if (v.e !== c.e) { v.e = c.e; v.t = null; if (v.cd <= 0 && CITY.drops.length) { const l = CITY.drops.filter((q) => q.e === c.e && q.d > c.d + 9 && !CITY.stops.some((s) => s.e === c.e && Math.abs(s.d - q.d) < 11)); if (l.length) v.t = pick(l); } }
    if (!v.t) { c.geparkt = false; return 99; } const d = v.t.d - c.d; if (!c.geparkt && d < 14 && d > 0.5) { const q = c.e.cars.find((q) => q !== c && q.geparkt && q.d > c.d && q.d < v.t.d + q.hl + c.hl + 1); if (q) return Math.max(0, q.d - q.hl - c.hl - 1.4 - c.d); }   // Platz besetzt: dahinter warten, nicht hineinfahren
    if (d < 9) c.geparkt = true; c.sperr = !!(v.p && v.p.lade && !v.p.dead); if (d > 0.12 || c.v > 0.25) return Math.max(0, d);
    if (!v.busy) { v.busy = true; c.hl0 = c.hl0 || c.hl; c.hl = c.hl0 + 1.6; const t = v.t, look = post(), L = c.hl0, tz = L - 1.05, W2 = CITY.idx[c.k].b[3] + 0.55; v.p = actor({ ...look, hat: 'p_muetze_post', hair: null, role: 'bote', sp: 1.9, lade: true }, function* (p) {
      const at = (x, z) => world(c, x, z), door = function* (k, z, s = 0.6) { const a = v[k] || 0; let q = 0; while (q < s) { q += yield; v[k] = a + (z - a) * Math.min(1, q / s); } };
      p.hid = true; [p.x, p.z] = at(0.5, tz); yield* wait(p, 0.4); yield* door('tv', 1); v.out = true; p.hid = false; p.yaw = c.yaw + Math.PI / 2; p.gy = 0.5; yield* path(p, [at(W2 + 0.15, tz)], 1.2);   // aussteigen
      yield* path(p, [at(W2 + 0.25, tz - 1.25)]); p.pose = 'griff'; yield* wait(p, 0.25, c.yaw); yield* door('tv', 0, 0.45); p.pose = null;
      yield* path(p, [at(W2, -L - 0.6), at(0.15, -L - 1.25)]); yield* wait(p, 0.3, c.yaw); p.pose = 'griff'; yield* door('th', 1, 0.7); p.pose = 'griff2'; yield* wait(p, 1.1, c.yaw); p.carry = 'p_paket'; p.pose = null; yield* wait(p, 0.4, c.yaw); yield* door('th', 0, 0.7);   // Hecktüren auf, Paket nehmen, zu
      yield* path(p, [at(-W2 - 0.2, -L - 1.0), at(-W2 - 1.1, -L + 0.6)]); p.lade = false; yield* path(p, t.pts);
      p.pose = 'point'; yield* wait(p, 1.4); p.pose = null; if (Math.random() < 0.4) X.say(p, pick(T.post), 0); yield* wait(p, 1.6); p.carry = null; yield* path(p, t.pts.slice(0, -1).reverse());
      yield* path(p, [at(-W2 - 1.1, -L + 0.6)]); p.lade = true; yield* path(p, [at(-W2 - 0.2, -L - 1.0), at(W2, -L - 0.8), at(W2 + 0.25, tz - 1.25)]); p.pose = 'griff'; yield* wait(p, 0.2, c.yaw); yield* door('tv', 1, 0.45); p.pose = null; yield* path(p, [at(W2 + 0.15, tz)]); yield* path(p, [at(0.75, tz)], 1.2); p.hid = true; v.out = false; yield* door('tv', 0, 0.5);
      p.dead = true; c.hl = c.hl0; v.busy = false; v.t = null; v.cd = rnd(20, 40);
    }); }
    return 0;
  }

  // ---------- Basketball: zwei gegen zwei ----------
  const G = { st: 'los', t: 0, h: null, team: 0, score: [0, 0], to: null, from: null };
  function spielBau(c) {
    players = []; G.st = 'los'; G.t = 0; G.score = [0, 0]; if (!c) return; G.c = c; ball = { x: c[0], y: 0.3, z: c[1], vy: 0 };
    for (let i = 0; i < 4; i++) players.push(actor({ team: i % 2, hat: null, acc: [], bag: false, body: 'p_torso_slim', hair: pick(['p_hair_short', 'p_cap', 'p_hair_bun']), spieler: i, sp: rnd(2.6, 3.2), hid: false, x: c[0] + (i - 1.5) * 2, z: c[1] + (i % 2 ? 1.5 : -1.5), tx: c[0], tz: c[1], tt: 0 }, function* () { for (;;) yield; }));
    for (const p of players) { p.tint = [p.team ? [0.2, 0.42, 0.85] : [0.9, 0.3, 0.22], p.team ? [0.14, 0.2, 0.4] : [0.95, 0.94, 0.9], p.tint[2], p.tint[3]]; }
  }
  const korb = (team) => [G.c[0] + (team ? -7.2 : 7.2), 2.95, G.c[1]];
  function spiel(dt) {
    if (!players.length || !ball) return;
    const frei = !X.spaet() ; if (!frei && G.st !== 'pause') { G.st = 'pause'; G.h = null; X.say(pick(players), pick(T.schluss), 1, 2.6); for (const p of players) { p.weg = 0; p.pose = null; } }   // 5.1: wird es Abend, ist Schluss
    if (G.st === 'pause') {
      const tor = [G.c[0] + (G.c[0] > 0 ? -1 : 1) * 8.2, G.c[1]], raus = [G.c[0] + (G.c[0] > 0 ? -1 : 1) * 16, G.c[1]]; ball.weg = true; let da = 0;
      players.forEach((p, i) => { const q = frei ? (p.weg > 1 ? [tor[0], tor[1] + (i - 1.5) * 0.9] : null) : p.weg === 0 ? [tor[0], tor[1]] : p.weg === 1 ? raus : null; if (!q) { p.v = 0; if (!frei) p.hid = true; else { p.hid = false; da++; } return; } if (frei && p.hid) { p.hid = false; [p.x, p.z] = [raus[0] + i * 0.9 * (G.c[0] > 0 ? -1 : 1), raus[1]]; } const dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz), v = 1.5 - i * 0.12; p.v = v; turn(p, Math.atan2(dx, dz), dt); if (d < 0.3) { p.weg += frei ? -2 : 1; if (p.weg < 0) p.weg = 0; } else { p.x += dx / d * v * dt; p.z += dz / d * v * dt; } });
      if (frei && da === 4) { G.st = 'los'; ball.weg = false; ball.x = G.c[0]; ball.z = G.c[1]; ball.y = 0.3; } return;
    }
    const c = G.c, h = G.h; G.t += dt; const K = korb(G.team);
    for (const p of players) {   // Laufen: freie Plätze suchen, Gegner decken
      p.tt -= dt; if (p === h && (G.st === 'wurf' || G.st === 'ziel')) { p.v = 0; turn(p, Math.atan2(K[0] - p.x, K[2] - p.z), dt, 12); continue; }
      if (p.tt <= 0) {
        p.tt = rnd(1.1, 2.6); const att = p.team === G.team, k = korb(G.team);
        if (G.st === 'frei') { p.tx = ball.x + (p === G.near ? 0 : rnd(-3, 3)); p.tz = ball.z + (p === G.near ? 0 : rnd(-2, 2)); p.tt = 0.25; }
        else if (att || !h) { p.tx = k[0] - Math.sign(k[0] - c[0]) * rnd(1.6, 6.5); p.tz = c[1] + rnd(-3.6, 3.6); }
        else { const m = players.find((q) => q.team === G.team && (q === h) === (p.spieler < 2)) || h; p.tx = m.x + (k[0] - m.x) * 0.3; p.tz = m.z + (k[2] - m.z) * 0.3; p.tt = 0.4; }
      }
      let dx = p.tx - p.x, dz = p.tz - p.z; const d = Math.hypot(dx, dz), v = d < 0.25 ? 0 : p.sp * Math.min(1, d); p.v += (v - p.v) * Math.min(1, dt * 7);
      if (d > 0.05) { p.x += dx / d * p.v * dt; p.z += dz / d * p.v * dt; }
      for (const q of players) if (q !== p) { dx = p.x - q.x; dz = p.z - q.z; const e = Math.hypot(dx, dz) || 1; if (e < 1.35) { p.x += dx / e * (1.35 - e) * 0.5; p.z += dz / e * (1.35 - e) * 0.5; } }
      p.x = Math.max(c[0] - 6.7, Math.min(c[0] + 6.7, p.x)); p.z = Math.max(c[1] - 4.3, Math.min(c[1] + 4.3, p.z));
      turn(p, p.v > 0.8 ? Math.atan2(p.tx - p.x, p.tz - p.z) : Math.atan2(ball.x - p.x, ball.z - p.z), dt, 7); if (p.jub > 0) p.jub -= dt;
      p.pose = p.jub > 0 ? 'cheer' : p === h && G.st === 'drib' ? 'dribbel' : h && G.st !== 'frei' && p.team !== G.team && Math.hypot(p.x - h.x, p.z - h.z) < 1.8 ? 'abwehr' : null;
    }
    const hand = (p) => [p.x + Math.sin(p.yaw) * 0.5 + Math.cos(p.yaw) * 0.58, p.z + Math.cos(p.yaw) * 0.5 - Math.sin(p.yaw) * 0.58];   // neben dem Körper, nie durchs Bein
    if (G.st === 'los') { G.h = pick(players); G.team = G.h.team; G.st = 'drib'; G.t = 0; G.end = rnd(2.2, 4.5); }
    else if (G.st === 'drib') {
      const [x, z] = hand(h), q = Math.abs(Math.cos(p2(R.time * 1.55))); ball.x += (x - ball.x) * Math.min(1, dt * 24); ball.z += (z - ball.z) * Math.min(1, dt * 24); ball.y = 0.3 + q * 0.62; h.drib = q;
      if (G.t > G.end) { const near = Math.hypot(K[0] - h.x, K[2] - h.z); if (near < 6.2 && Math.random() < 0.62) { G.st = 'ziel'; G.t = 0; h.pose = 'zielen'; } else { G.to = players.find((q2) => q2.team === h.team && q2 !== h); G.st = 'pass'; G.from = [ball.x, 1.3, ball.z]; G.dur = Math.max(0.35, Math.hypot(G.to.x - h.x, G.to.z - h.z) / 11); h.pose = 'pass'; G.t = 0; } }
    } else if (G.st === 'pass') { const k = Math.min(1, G.t / G.dur), [x, z] = hand(G.to); ball.x = G.from[0] + (x - G.from[0]) * k; ball.z = G.from[2] + (z - G.from[2]) * k; ball.y = 1.3 + Math.sin(k * Math.PI) * 0.5; if (k >= 1) { G.h = G.to; G.st = 'drib'; G.t = 0; G.end = rnd(1.6, 3.6); } }
    else if (G.st === 'ziel') { h.pose = 'zielen'; ball.x += (h.x + Math.sin(h.yaw) * 0.35 - ball.x) * Math.min(1, dt * 12); ball.z += (h.z + Math.cos(h.yaw) * 0.35 - ball.z) * Math.min(1, dt * 12); ball.y += (2.05 - ball.y) * Math.min(1, dt * 9); if (G.t > 0.75) { G.st = 'wurf'; G.t = 0; G.from = [ball.x, ball.y, ball.z]; G.hit = Math.random() < 0.55; const m = G.hit ? 0 : pick([-1, 1]) * rnd(0.3, 0.42); G.aim = [K[0] - (G.hit ? 0 : Math.sign(K[0] - c[0]) * 0.1), K[1] + 0.1, K[2] + m]; G.dur = 0.65 + Math.hypot(K[0] - h.x, K[2] - h.z) * 0.07; } }
    else if (G.st === 'wurf') { h.pose = G.t < 0.5 ? 'wurf' : null; const k = Math.min(1, G.t / G.dur), A = G.aim, F = G.from; ball.x = F[0] + (A[0] - F[0]) * k; ball.z = F[2] + (A[2] - F[2]) * k; ball.y = F[1] + (A[1] - F[1]) * k + Math.sin(k * Math.PI) * 1.7; if (k >= 1) { G.st = 'frei'; G.t = 0; ball.vy = G.hit ? -1 : 2.6; ball.vx = G.hit ? 0 : -Math.sign(K[0] - c[0]) * rnd(1.4, 2.6); ball.vz = G.hit ? 0 : (A[2] - K[2]) * 5; if (G.hit) { G.score[G.team]++; for (const p of players) if (p.team === G.team) p.jub = 1.3; if (Math.random() < 0.5) X.say(h, pick(T.korb), 0, 1.6); } G.h = null; } }
    else if (G.st === 'frei') {   // Ball springt frei: der Nächste holt ihn (nach einem Treffer der Gegner)
      ball.vy -= 13 * dt; ball.x += ball.vx * dt; ball.z += ball.vz * dt; ball.y += ball.vy * dt; if (ball.y < 0.22) { ball.y = 0.22; ball.vy = Math.abs(ball.vy) * 0.62; ball.vx *= 0.8; ball.vz *= 0.8; } ball.x = Math.max(c[0] - 7, Math.min(c[0] + 7, ball.x)); ball.z = Math.max(c[1] - 4.5, Math.min(c[1] + 4.5, ball.z));
      const l = players.filter((p) => !G.hit || p.team !== G.team).sort((a, b) => Math.hypot(a.x - ball.x, a.z - ball.z) - Math.hypot(b.x - ball.x, b.z - ball.z)); if (G.near !== l[0]) { G.near = l[0]; l[0].tt = 0; }
      if (G.t > 0.7 && ball.y < 1.4 && Math.hypot(G.near.x - ball.x, G.near.z - ball.z) < 0.75) { G.h = G.near; G.team = G.h.team; G.near = null; G.st = 'drib'; G.t = 0; G.end = rnd(2, 4); for (const p of players) p.tt = 0; }
    }
  }
  const p2 = (x) => x * Math.PI;

  // ---------- Aufbau und Takt ----------
  function build() {
    acts = CITY.act = []; buses = []; ball = null; const n = (a, b) => (MOBILE ? b : a);
    for (const st of CITY.stops) st.wait.forEach((w) => { w.by = null; });
    if (CITY.stops.length > 1) {
      for (const c of CITY.cars) if (c.k === 'bus') { c.bus = { lock: [null, null], door: 0, t: 0, pend: 0, free: SEATS.map((_, i) => i), at: null, done: null }; c.hook = busHook; buses.push(c); actor({ role: 'fahrer', hat: 'p_cap', hair: null, bag: false, acc: [], tint: [[0.25, 0.32, 0.5], [0.2, 0.22, 0.28], [0.86, 0.66, 0.5], [0.3, 0.3, 0.34]] }, function* (p) { p.hid = false; p.pose = 'sit'; p.sub = 'lenk'; p.veh = { v: c, lx: 0.625, lz: 3.7, y: 0.44, ry: 0 }; for (;;) yield; }); }
      const l = CITY.stops.filter((q) => q.homes.length); if (l.length && buses.length) for (let i = 0; i < n(9, 5); i++) actor({ role: 'gast' }, (p) => rider(p, l[i % l.length]));
    }
    for (const c of CITY.cars) if (c.k === 'car_post' || c.k === 'car_post2') { c.post = { cd: rnd(2, 10), t: null, busy: false, e: null }; c.hook = postHook; }
    if (CITY.bhf && CITY.bhf.homes.length) for (let i = 0; i < n(6, 3); i++) actor({ role: 'reisend', bag: Math.random() < 0.6 }, (p) => reisend(p, CITY.bhf));
    if (CITY.rooms.shop) actor({ ...keep, role: 'haendler', sp: 1 }, (p) => keeper(p, 'shop', [[0.6, -6.6], [2.4, -6.7], [0.2, -7.6, Math.PI], [2.2, -7.6, Math.PI]], () => X.shopTalk()));
    if (CITY.rooms.b_post) { for (const x of n([-1.5, 3.2], [-1.5])) actor({ ...post(), role: 'schalter', sp: 1 }, (p) => keeper(p, 'b_post', [[x, -6.5], [x + 0.7, -6.5], [x, -7.3, Math.PI]], () => CITY.post && CITY.post.spots.some((q) => q.by && Math.hypot(q.by.x - p.x, q.by.z - p.z) < 3.2))); if (CITY.post && CITY.post.homes.length) for (let i = 0; i < Math.min(n(4, 2), CITY.post.homes.length * 2); i++) actor({ role: 'kunde', bag: false }, (p) => kunde(p, CITY.post)); }
    muell = X.loadMuell().map(([x, z, k, r, y]) => ({ x, z, k, r, y, t: 20 })); tabletts = [];
    for (const g of CITY.gast) { g.th = GK[g.k].th.map(() => null); g.seat = {}; g.order = null; const hut = g.k === 'b_drug' ? { hat: null, hair: 'p_hair_bun', tint: [[0.96, 0.97, 0.96], [0.3, 0.36, 0.42], [0.86, 0.66, 0.5], [0.42, 0.27, 0.15]] } : { hat: 'p_cap', hair: null, acc: ['p_schuerze'], tint: [[0.95, 0.93, 0.88], [0.2, 0.22, 0.28], pick([[0.96, 0.82, 0.7], [0.66, 0.46, 0.32]]), g.k === 'b_fries' ? [0.85, 0.25, 0.18] : [0.6, 0.2, 0.16]] }; actor({ role: 'bedienung', bag: false, acc: [], ...hut }, (p) => bedienung(p, g)); if (g.homes.length) for (let i = 0; i < (g.k === 'b_drug' ? 1 : n(4, 2)); i++) actor({ role: 'esser', bag: false }, (p) => esser(p, g)); }
    for (let i = 0; i < n(2, 1); i++) actor({ role: 'reiniger', putz: true, body: 'p_torso_broad', hat: 'p_cap', hair: null, acc: ['p_weste'], bag: false, tint: [[0.95, 0.5, 0.15], [0.2, 0.24, 0.3], pick([[0.86, 0.66, 0.5], [0.42, 0.28, 0.2]]), [0.9, 0.45, 0.12]] }, (p) => reiniger(p, i));
    if (CITY.rooms.b_wohn) actor({ role: 'bewohner', bag: false }, bewohner);
    spielBau(CITY.corn && CITY.corn[1]);
  }
  function sim(dt) {
    if (CITY.bhf) Object.assign(zug, zugAt(R.time + 40, CITY.bhf.far));
    for (const m of muell) m.t += dt;
    for (const p of acts) {
      p.t += dt; p.gen.next(dt); p.ph += p.v * 4.2 * dt; const v = p.veh;
      if (v) { if (v.zug) zugPos(p); else { const [x, z] = world(v.v, v.lx, v.lz); p.x = x; p.z = z; p.yaw = v.v.yaw + v.ry; p.gy = v.y; } }
    }
    for (const p of acts) if (!p.hid && !p.veh && !p.room && p.spieler === undefined && p.v > 0.3) for (const q of [...acts, ...CITY.peds]) {   // Platz machen: wer sich zu nahe kommt, weicht zur Seite
      if (q === p || q.hid || q.veh) continue; const dx = p.x - q.x, dz = p.z - q.z, d = dx * dx + dz * dz; if (d > 0.4 || d < 1e-6) continue; const sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw), k = (dx * sx + dz * sz >= 0 ? 1 : -1) * dt * 0.9; p.x += sx * k; p.z += sz * k;
    }
    spiel(dt); if (acts.some((p) => p.dead)) acts = CITY.act = acts.filter((p) => !p.dead);
    for (const k in CITY.rooms) {   // Türen: gehen auf, sobald jemand davor steht
      const r = CITY.rooms[k], [x, z] = world(r, r.dx, 0), near = (q) => !q.hid && Math.abs(q.x - x) < 1.9 && Math.abs(q.z - z) < 1.9 && Math.hypot(q.x - x, q.z - z) < 1.7; const on = acts.some(near) || CITY.peds.some(near) || CITY.walk.some(near); r.open = Math.max(0, Math.min(1, (r.open || 0) + (on ? dt : -dt * 0.8) * 2.4));
    }
  }
  return { werk: { actor, go, path, ring, wait, turn }, build, sim, zug, world, get ball() { return ball; }, get muell() { return muell; }, get tabletts() { return tabletts; }, stat, wurf, get buses() { return buses; }, get acts() { return acts; }, get game() { return G; } };
}
const T = { muell: ['Hey! Da vorn ist ein Eimer!', 'Na toll. Und wer räumt das weg?', 'Unmöglich, so was.', 'Das hab ich gesehen!'].map((t) => $t(t)), putz: ['Schon wieder Döner-Papier.', 'Einer muss es ja machen.', 'Die Eimer stehen doch überall!', 'So. Sauber.'].map((t) => $t(t)), post: ['Paket für Sie!', 'Einmal unterschreiben, bitte.', 'Ist schwer. Sind da Steine drin?', 'Post ist da!'].map((t) => $t(t)), schluss: ['Es wird dunkel. Morgen Revanche!', 'Letzter Korb zählt! … Zu spät.', 'Ich muss heim, Abendessen!'].map((t) => $t(t)), korb: ['Drin!', 'Ha, zwei Punkte!', 'Nichts als Netz!', 'Zu einfach!'].map((t) => $t(t)) };
