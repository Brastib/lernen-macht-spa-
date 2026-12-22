// Erzbomber – Straßennetz der Stadt (ab 3.2): Flächen, Kreuzungen, Ampeln, Zebrastreifen und Verkehr.
// Raster: vier Straßen um das Grundstück laufen bis zur äußeren Ringstraße durch (Form „#“). Jede Fläche gehört genau einer Art
// (surf) – dadurch liegt nie etwas doppelt übereinander. Rechtsverkehr. Kein Zugriff auf WebGL hier.
export const RD = { wi: 3, ri: 11, sw: 14, front: 15.5, o0: 47, o1: 48.5, o2: 54.5, o3: 56, end: 75 };
const HALF = 4, HALFO = 3, BOX = 8.2, BOXO = 4.2, ZEB = 5.5;   // halbe Straßenbreite, Haltelinie, Mitte des Zebrastreifens (ab Kreuzungsmitte)
const GREEN = 11, CLEAR = 3.5, CYC = 2 * (GREEN + CLEAR);

export function surf(W, D, x, z) {   // 'plot' | 'road' | 'walk' | 'grass'
  const a = Math.max(-x, x - W), b = Math.max(-z, z - D), m = Math.max(a, b);
  if (m < 0) return 'plot';
  if ((a > RD.wi && a < RD.ri && b < RD.o2) || (b > RD.wi && b < RD.ri && a < RD.o2) || (m > RD.o1 && m < RD.o2)) return 'road';
  if (m < RD.front || (m > RD.o0 && m < RD.o3)) return 'walk';
  if ((a > 0 && a < RD.sw || b > 0 && b < RD.sw) && m < RD.o1) return 'walk';
  return 'grass';
}
export function buildRoads(W, D) {
  const xs = [-51.5, -7, W + 7, W + 51.5], zs = [-51.5, -7, D + 7, D + 51.5], nodes = [], at = {};
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const lit = i % 3 !== 0 && j % 3 !== 0, n = { id: nodes.length, x: xs[i], z: zs[j], lit, box: lit ? BOX : BOXO, off: (i * 5 + j * 9) % CYC, arms: {}, res: [] }; at[i + ',' + j] = n; nodes.push(n); }
  const edges = [], link = (a, b) => {   // zwei Richtungen; c = Tempo, w = Gewicht bei der Wegwahl
    for (const [p, q] of [[a, b], [b, a]]) {
      const dx = Math.sign(q.x - p.x), dz = Math.sign(q.z - p.z), len = Math.abs(q.x - p.x) + Math.abs(q.z - p.z), outer = !p.lit && !q.lit, off = outer ? 1.5 : 2;
      const e = { id: edges.length, a: p, b: q, dx, dz, rx: -dz, rz: dx, s0: p.box, L: len - p.box - q.box, off, outer, w: outer ? 1 : p.lit && q.lit ? 4 : 2, zeb: null, cars: [] };
      e.pos = (d) => [p.x + dx * (e.s0 + d) + e.rx * off, p.z + dz * (e.s0 + d) + e.rz * off]; edges.push(e); p.arms[dx + ',' + dz] = e;
    }
  };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if (i < 3) link(at[i + ',' + j], at[(i + 1) + ',' + j]); if (j < 3) link(at[i + ',' + j], at[i + ',' + (j + 1)]); }
  // Kurven durch die Kreuzung vorab berechnen, dazu welche sich in die Quere kommen
  for (const n of nodes) {
    n.turns = {}; const list = [];
    for (const ei of edges) if (ei.b === n) for (const eo of Object.values(n.arms)) if (eo.b !== ei.a) {
      const p0 = ei.pos(ei.L), p2 = eo.pos(0), st = ei.dx === eo.dx && ei.dz === eo.dz, c = st ? [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] : ei.dx ? [p2[0], p0[1]] : [p0[0], p2[1]], pts = [];
      let L = 0; for (let k = 0; k <= 16; k++) { const t = k / 16, u = 1 - t, q = st ? [p0[0] + (p2[0] - p0[0]) * t, p0[1] + (p2[1] - p0[1]) * t] : (ei.rx === eo.dx && ei.rz === eo.dz ? [u * u * u * p0[0] + 3 * u * t * c[0] + t * t * t * p2[0], u * u * u * p0[1] + 3 * u * t * c[1] + t * t * t * p2[1]] : [u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1]]); if (k) L += Math.hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1]); pts.push(q); }
      const T = { n, ei, eo, st, pts, L, no: new Set() }; T.id = list.length; list.push(T); n.turns[ei.id + '>' + eo.id] = T;
    }
    for (const a of list) for (const b of list) if (a !== b) { let hit = a.eo === b.eo || a.ei === b.ei; if (!hit) for (const p of a.pts) for (const q of b.pts) if (Math.abs(p[0] - q[0]) < 2.9 && Math.abs(p[1] - q[1]) < 2.9 && Math.hypot(p[0] - q[0], p[1] - q[1]) < 2.9) { hit = true; break; } if (hit) a.no.add(b.id); }
  }
  // Zebrastreifen: an jedem Arm der vier Ampelkreuzungen und einer vor dem Laden
  const zebras = [];
  for (const n of nodes) if (n.lit) for (const k in n.arms) { const e = n.arms[k]; zebras.push({ n, x: n.x + e.dx * ZEB, z: n.z + e.dz * ZEB, dx: e.dx, dz: e.dz, ax: e.dx ? 'x' : 'z', people: 0 }); }
  const shop = { n: null, x: W / 2, z: D + 7, dx: 1, dz: 0, ax: 'x', people: 0 }; zebras.push(shop);
  for (const e of edges) if (e.a.lit && e.b.lit && e.dz === 0 && e.a.z > D) e.zeb = { z: shop, d: Math.abs(shop.x - e.a.x) - e.s0 };
  for (const e of edges) { const mx = (e.a.x + e.b.x) / 2, mz = (e.a.z + e.b.z) / 2; e.linie = e.a.lit && e.b.lit && Math.hypot(mx + e.rx * 6 - W / 2, mz + e.rz * 6 - D / 2) > Math.hypot(mx - W / 2, mz - D / 2); }   // Buslinie: innere Runde, rechte Seite zeigt zu den Häusern
  const R = { W, D, nodes, edges, zebras, t: 0 };
  R.surf = (x, z) => surf(W, D, x, z); R.road = (x, z) => surf(W, D, x, z) === 'road';
  R.phase = (n, ax) => { let t = (R.t + n.off) % CYC; if (ax === 'z') t = (t + GREEN + CLEAR) % CYC; return t < GREEN ? { c: 'g', left: GREEN - t } : t < GREEN + 1.8 ? { c: 'y', left: 0 } : { c: 'r', left: CYC - t }; };   // Ampel für Verkehr auf Achse ax
  R.zebraAt = (x, z) => { let b = null, m = 1e9; for (const q of zebras) { const d = Math.hypot(q.x - x, q.z - z); if (d < m) { m = d; b = q; } } return b; };
  R.mayWalk = (x, z) => {   // darf jemand hier jetzt auf den Zebrastreifen?
    if (R.alarm) return false; const q = R.zebraAt(x, z); if (!q) return true;
    if (q.n) { const c = R.phase(q.n, q.ax === 'x' ? 'z' : 'x'), own = R.phase(q.n, q.ax); if (own.c !== 'r' || c.c !== 'g' || c.left < 5) return false; for (const T of q.n.res) if ((T.T.eo.dx === q.dx && T.T.eo.dz === q.dz) || (T.T.ei.dx === -q.dx && T.T.ei.dz === -q.dz)) return false; return true; }
    for (const e of edges) if (e.zeb) for (const c of e.cars) { const d = e.zeb.d - c.d; const q = c.hl - 2.3; if (d > -5 - q && d < 5.5 + q) return false; if (d >= 5.5 + q && d < 13 + q && c.v > 3) return false; } return true;
  };
  return R;
}

// ---------- Autos ----------
export function spawnCars(N, n, kind) {
  const cars = [], ok = N.edges.filter((e) => e.L > 12); for (const e of N.edges) e.cars = [];
  for (let i = 0; i < n; i++) {
    const inner = ok.filter((e) => e.a.lit && e.b.lit), e = i < n * 0.5 ? inner[i % inner.length] : ok[Math.floor(Math.random() * ok.length)], d = 4 + Math.random() * (e.L - 9);
    if (e.cars.some((c) => Math.abs(c.d - d) < 8)) continue;
    const c = { hl: 2.3, e, d, T: null, td: 0, next: null, v: 4, vmax: 6 + Math.random() * 3, brk: 0, x: 0, z: 0, yaw: 0, ...kind(i) }; choose(c); e.cars.push(c); cars.push(c);
  }
  return cars;
}
export function addBus(N, cars, i, props) {   // Bus auf der festen Runde, nur wo genug Platz ist
  const l = N.edges.filter((e) => e.linie), e = l[i * 2 % l.length]; for (let d = 8; d < e.L - 9; d += 2) { if (e.cars.some((c) => Math.abs(c.d - d) < 13)) continue; const c = { hl: 4.9, linie: true, e, d, T: null, td: 0, next: null, v: 2, vmax: 6.2, brk: 0, x: 0, z: 0, yaw: 0, ...props }; choose(c); e.cars.push(c); cars.push(c); place(c); return c; } return null;
}
function choose(c) {
  if (c.wahl) { c.next = c.wahl(c); return; }
  if (c.linie) { c.next = Object.values(c.e.b.arms).find((e) => e.linie && e.b !== c.e.a) || Object.values(c.e.b.arms)[0]; return; }
   const o = Object.values(c.e.b.arms).filter((e) => e.b !== c.e.a); let s = o.reduce((a, e) => a + e.w, 0) * Math.random(); c.next = o[o.length - 1]; for (const e of o) if ((s -= e.w) <= 0) { c.next = e; break; } }
export function stepRoads(N, cars, people, dt) {
  N.t += dt; N.at = N.alarm ? (N.at || 0) + dt : 0; for (const q of N.zebras) q.people = 0;
  for (const p of people) if (!p.hid && !p.veh && !p.plat && !p.lade && N.road(p.x, p.z)) { const q = N.zebraAt(p.x, p.z); if (q) q.people++; }
  for (const e of N.edges) e.cars.sort((a, b) => b.d - a.d);   // vorderstes Auto zuerst
  for (const c of cars) {
    let free = 99; const e = c.e;   // freie Strecke bis zum nächsten Hindernis (Stoßstange bis Haltepunkt)
    if (!c.T) {
      const i = e.cars.indexOf(c); let j = i - 1; c.vorbei = false;   // 5.1: an einem Auto, das rechts rangefahren ist, geht es langsam vorbei
      if (!e.outer && c.hl < 3.6 && !c.geparkt && !N.alarm) { for (; j >= 0; j--) { const q = e.cars[j], r = j > 0 ? e.cars[j - 1] : null; if (!q.geparkt || q.v > 0.05 || q.hl0 > 3.6 || q.sperr || c.folgt === q || (q.sei || 0) < 0.7) break; const hinten = q.d + q.hl + 2 * c.hl + 2; if (hinten > e.L - 1 || (r && r.d - r.hl < hinten + 1) || (e.zeb && e.zeb.d > q.d - 3 && e.zeb.d < hinten + 2)) break; if (q.d - c.d < q.hl + c.hl + 7) c.vorbei = true; }
        for (const q of e.cars) if (q !== c && q.geparkt && q.v < 0.05 && Math.abs(q.d - c.d) < q.hl + c.hl + 0.8) c.vorbei = true; }
      const f = j >= 0 ? e.cars[j] : null; if (f) free = f.d - c.d - f.hl - c.hl - 1.6;
      if (e.zeb) { const d = e.zeb.d - c.d; if (e.zeb.z.people && d > c.hl + 2.1) free = Math.min(free, d - c.hl - 2.4); }
      const end = e.L - c.d - c.hl - 0.3, n = e.b, T = n.turns[e.id + '>' + c.next.id];   // Haltelinie vor der Kreuzung
      if (!f && end < 9 && !c.ok) {
        const ph = n.lit ? N.phase(n, e.dx ? 'x' : 'z') : null, zb = n.lit ? N.zebras.filter((q) => q.n === n && ((q.dx === c.next.dx && q.dz === c.next.dz) || (q.dx === -e.dx && q.dz === -e.dz))) : [];
        const room = !c.next.cars.length || c.next.cars[c.next.cars.length - 1].d > c.next.cars[c.next.cars.length - 1].hl + 2 * c.hl + 0.6, inc = n.res.filter((r) => r.T.eo === c.next).length;
        const rot = ph && ph.c !== 'g' && c.rot;
        if (!N.alarm && !(N.zu && N.zu.has(c.next)) && (!ph || rot || (ph.c === 'g' && ph.left > 1.5)) && room && !inc && !zb.some((q) => q.people) && !n.res.some((r) => r.T.no.has(T.id))) { c.ok = true; n.res.push({ c, T }); if (rot) { c.beiRot = (c.beiRot || 0) + 1; if (!c.blau) c.rot = false; c.durch = true; } }
      }
      if (c.ok && !c.durch && (N.alarm || n.lit && N.phase(n, e.dx ? 'x' : 'z').c !== 'g') && end > c.v * c.v / 14 + 0.15) { c.ok = false; n.res = n.res.filter((r) => r.c !== c); }   // 3.9: Ampel springt um und der Bremsweg reicht noch → anhalten (vorher galt die alte Freigabe weiter)
      if (!c.ok) free = Math.min(free, end);
    } else { const l = c.T.eo.cars[c.T.eo.cars.length - 1]; if (l) free = c.T.L - c.td + l.d - l.hl - c.hl - 1.6; }
    if (c.hook) free = Math.min(free, c.hook(c, dt));   // Haltestellen und Lieferungen
    if (c.brk > 0) { c.brk -= dt; free = 0; }
    const sei0 = c.sei || 0; c.sei = sei0 + ((N.alarm ? (e.outer ? 0.8 : c.hl > 4 ? 0.6 : 0.85) : c.geparkt && !c.T ? (e.outer ? 0.45 : c.hl > 4 ? 0.6 : 0.92) : c.vorbei && !c.T ? -1.05 : 0) - sei0) * Math.min(1, dt * (N.alarm ? 1.4 : Math.min(2.6, 0.3 + c.v))); c.dsei = c.sei - sei0;   // Einsatz: alle fahren rechts ran
    const lim = N.alarm && !c.T ? (N.at < 2.4 || c.d < c.hl + 1 ? 2.6 : 0) : c.T && !c.T.st ? 4.2 : c.ok && !n0(c) ? 5 : c.vorbei ? 3.6 : c.vmax * (c.eile > 0 ? 1.75 : c.blau ? 1.5 : 1), tgt = free <= 0.05 ? 0 : Math.min(lim, Math.sqrt(2 * 7 * free));
    c.v = tgt < c.v ? Math.max(tgt, c.v - dt * 16) : Math.min(tgt, c.v + dt * 4); let st = Math.min(c.v * dt, Math.max(0, free));
    if (!c.T) { c.d += st; if (c.d >= e.L) { c.T = e.b.turns[e.id + '>' + c.next.id]; c.td = c.d - e.L; e.cars.splice(e.cars.indexOf(c), 1); } }
    else { c.td += st; if (c.td >= c.T.L) { const T = c.T; c.e = T.eo; c.d = c.td - T.L; c.T = null; c.ok = false; c.durch = false; c.lv = { n: T.n, r: 1 }; T.eo.cars.push(c); choose(c); } }
    if (c.lv && !c.T && c.d > c.hl + 0.1) { const k = c.lv.n; k.res = k.res.filter((r) => r.c !== c); c.lv = null; }
    place(c);
  }
}
const n0 = (c) => c.next && c.next.dx === c.e.dx && c.next.dz === c.e.dz;   // fährt geradeaus
function along(c, o) {   // Punkt auf der Fahrspur, o Blöcke vor/hinter der Wagenmitte
  if (c.T) { const d = c.td + o; if (d < 0) return c.T.ei.pos(c.T.ei.L + d); if (d > c.T.L) return c.T.eo.pos(d - c.T.L); const f = d / c.T.L * 16, i = Math.min(15, Math.floor(f)), t = f - i, a = c.T.pts[i], b = c.T.pts[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  if (c.lv && c.d + o < 0 && c.from) { const T = c.from, d = T.L + c.d + o; return along({ T, td: Math.max(0, d) }, 0); }
  if (c.d + o > c.e.L && c.next) { const T = c.e.b.turns[c.e.id + '>' + c.next.id]; return along({ T, td: c.d + o - c.e.L }, 0); }
  return c.e.pos(c.d + o);
}
function place(c) { if (c.T) c.from = c.T; const q = c.hl > 4 ? 3 : 1.4, a = along(c, q), b = along(c, -q); c.x = (a[0] + b[0]) / 2; c.z = (a[1] + b[1]) / 2; c.yaw = Math.atan2(a[0] - b[0], a[1] - b[1]); if (c.sei) { c.x -= Math.cos(c.yaw) * c.sei; c.z += Math.sin(c.yaw) * c.sei; const w = Math.max(-0.3, Math.min(0.3, (c.dsei || 0) / Math.max(0.02, (c.v || 0) * 0.033) * 0.8)); c.gier = (c.gier || 0) + (w - (c.gier || 0)) * 0.15; c.yaw -= c.gier; } }
export const roadGeo = { HALF, HALFO, BOX, BOXO, ZEB };
