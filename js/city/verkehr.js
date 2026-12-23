// Voxel City – Verkehr: Fahrzeuge folgen Fahrspuren, halten Abstand, beachten Ampeln, liefern am Bordstein, machen Platz für Blaulicht.
// Alle Fahrzeuge sind einfache Objekte im Spielstand. s = Strecke auf der Kante a → b; s < 5 = noch in der Kurve davor.
import { kX, kZ, TOR, halt, route, ampel, nachbarn, gibts, slotVon } from './raster.js';
export const TYP = { auto: { l: 4.2, v: 11 }, lkw: { l: 7, v: 8.5 }, feuer: { l: 7.5, v: 14 }, rettung: { l: 5.4, v: 15 }, polizei: { l: 4.4, v: 14 }, bus: { l: 8.4, v: 9.5 }, muell: { l: 7, v: 8.5 } };
const EIN = 5, LINIE = 7.2, BORD = 3.3, kk = (a, b) => a * 4096 + b;
export const richtung = (a, b, r) => { const dx = kX(b, r) - kX(a, r), dz = kZ(b) - kZ(a); return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 2) : dz > 0 ? 1 : 3; };
const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1];
const laenge = (a, b, r) => Math.abs(kX(b, r) - kX(a, r)) + Math.abs(kZ(b) - kZ(a));
function spur(a, b, s, lat, r) { const d = richtung(a, b, r); return [kX(a, r) + DX[d] * s - DZ[d] * (2 + lat), kZ(a) + DZ[d] * s + DX[d] * (2 + lat), d]; }
export function kurve(c, a, b, r) {   // Länge und Stützpunkte der Kurve c → a → b
  const L = laenge(c, a, r), p = spur(c, a, L - EIN, 0, r), q = spur(a, b, EIN, 0, r), gerade = p[2] === q[2], m = gerade ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : DX[p[2]] ? [q[0], p[1]] : [p[0], q[1]];
  const len = gerade ? 2 * EIN : (Math.hypot(m[0] - p[0], m[1] - p[1]) + Math.hypot(q[0] - m[0], q[1] - m[1])) * 0.85; return { p, q, m, len };
}
export function ort(f, r) {   // Sollposition auf der Spur: [x, z, Winkel]
  if (f.s < EIN && f.c != null) {
    const k = kurve(f.c, f.a, f.b, r), t = Math.max(0, Math.min(1, 1 - (EIN - f.s) / k.len)), u = 1 - t, x = u * u * k.p[0] + 2 * u * t * k.m[0] + t * t * k.q[0], z = u * u * k.p[1] + 2 * u * t * k.m[1] + t * t * k.q[1];
    const dx = 2 * u * (k.m[0] - k.p[0]) + 2 * t * (k.q[0] - k.m[0]), dz = 2 * u * (k.m[1] - k.p[1]) + 2 * t * (k.q[1] - k.m[1]); return [x, z, Math.atan2(dx, dz)];
  }
  const p = spur(f.a, f.b, f.s, f.lat || 0, r); return [p[0], p[1], Math.atan2(DX[p[2]], DZ[p[2]])];
}
export class Verkehr {
  constructor(St) { this.St = St; this.kanten = new Map(); }
  get L() { return this.St.S.fz; }
  sortiere() { for (const l of this.kanten.values()) l.length = 0; for (const f of this.L) { const k = kk(f.a, f.b); let l = this.kanten.get(k); if (!l) this.kanten.set(k, l = []); l.push(f); } for (const l of this.kanten.values()) if (l.length > 1) l.sort((p, q) => q.s - p.s); }
  // start: 'tor' oder Grundstück; ziel: Grundstück oder 'tor'
  neu(typ, start, ziel, extra = {}) {
    const r = this.St.S.r, S = this.St.S; let e;
    if (start === 'tor') e = { a: TOR, b: nachbarn(TOR, r)[0], s: 4 + (this.L.filter((f) => f.a === TOR && f.s < 40).length ? -9 * this.L.filter((f) => f.a === TOR && f.s < 40).length : 0), lat: 0 };
    else { const h = halt(slotVon(start), r); if (!['feuer', 'rettung', 'polizei'].includes(typ) && this.L.some((f) => f.a === h.a && f.b === h.b && f.lat > 2 && Math.abs(f.s - h.s) < 7)) return null; e = { a: h.a, b: h.b, s: h.s, lat: BORD }; }
    const f = { id: S.nr++, typ, a: e.a, b: e.b, c: null, s: e.s, v: 0, lat: e.lat, w: [], ziel, zust: start === 'tor' ? 'fahrt' : 'raus', t: 0, still: 0, weg: 0, x: 0, z: 0, d: 0, ...extra };
    if (!this.plane(f)) return null; [f.x, f.z, f.d] = ort(f, r); this.L.push(f); return f;
  }
  zielKante(f) { const r = this.St.S.r; if (f.ziel === 'tor') { const n = nachbarn(TOR, r)[0]; return { a: n, b: TOR, s: 140 }; } return halt(slotVon(f.ziel), r); }
  plane(f) {
    const r = this.St.S.r, z = this.zielKante(f);
    if (f.a === z.a && f.b === z.b && f.s < z.s - 1) { f.w = []; return true; }
    const w = route({ a: f.a, b: f.b }, z, r, () => this.St.zufall()); if (!w) return false; f.w = w.slice(1).concat(z.b === w[w.length - 1] ? [] : [z.b]); return true;
  }
  tick(dt) {
    const S = this.St.S, r = S.r, weg = []; this.sortiere();
    const sirenen = this.L.filter((f) => f.sirene);
    for (const liste of [...this.kanten.values()]) for (let i = 0; i < liste.length; i++) {
      const f = liste[i], T = TYP[f.typ], L = laenge(f.a, f.b, r), sir = f.sirene, letzte = !f.w.length, z = letzte ? this.zielKante(f) : null; let soll = T.v * ((S.wx.nass > 0.5 || S.wx.decke > 0.4) && !sir ? 0.82 : 1), frei = 1e9, latZ = 0; f.blink = 0; f.warn = false;
      // abseits der Spur (ERR-TRAF-02): zurückfahren, nach 5 s auf den nächsten Knoten setzen
      const o = ort(f, r), ab = Math.hypot(f.x - o[0], f.z - o[1]);
      if (ab > 3) { f.ab = (f.ab || 0) + dt; if (f.ab > 5) { f.ab = 0; f.s = Math.max(EIN, Math.min(f.s, L - LINIE)); [f.x, f.z, f.d] = ort(f, r); this.St.warne('ERR-TRAF-02', 'High', 'Fahrzeug war neben der Spur, zurückgesetzt'); } f.v = 0; continue; } f.ab = 0;
      if (f.zust === 'dock') { f.v = 0; f.lat = BORD; f.warn = f.typ === 'lkw' || f.typ === 'muell'; f.t -= dt; if (f.t <= 0 && this.St.angekommen(f)) weg.push(f); this.setz(f, r, dt); continue; }
      // Vordermann auf der Spur (wer am Bordstein steht, zählt nicht)
      const gl = f.lat > 2;
      for (let j = i - 1; j >= 0; j--) { const g = liste[j]; if (sir && ((g.lat || 0) > 1.4 || f.durch > 0)) continue; if (((g.lat || 0) > 2) !== gl) continue; frei = g.s - TYP[g.typ].l / 2 - f.s - T.l / 2 - 1.4; break; }
      if (f.zust === 'raus') {   // vom Bordstein in den Verkehr einfädeln
        const eng = liste.some((g) => g !== f && (g.lat || 0) < 2 && g.s > f.s - (sir ? 7 : 14) && g.s < f.s + 8); f.blink = -1;
        const beruehrt = liste.some((g) => g !== f && (g.lat || 0) < 2 && Math.abs(g.s - f.s) < (TYP[g.typ].l + T.l) / 2 + 1), voll = !sir && liste.filter((g) => (g.lat || 0) < 2).length > 3;
        if (beruehrt || voll || (eng && f.still < 25)) { f.v = 0; f.still += dt; this.setz(f, r, dt); continue; } f.zust = 'fahrt'; frei = 1e9;
      }
      if (letzte) {
        if (f.ziel === 'tor') { if (f.s > z.s - 4) { this.St.angekommen(f); weg.push(f); continue; } }
        else {
          // Lieferplatz: einer dockt, die anderen warten dahinter mit Warnblinker
          let vor = 0; for (let j = i - 1; j >= 0; j--) if (liste[j].ziel === f.ziel && (liste[j].zust === 'dock' || liste[j].zust === 'anfahrt')) vor++;
          const hs = z.s - vor * 9, rest = hs - f.s; if (rest < 13) { latZ = BORD; f.blink = 1; f.zust = 'anfahrt'; } if (!(f.lat > 2 && frei < rest)) frei = Math.min(frei, rest);
          if (rest < 0.4) { f.v = 0; f.lat += (BORD - f.lat) * Math.min(1, dt * 4); if (vor) { f.warn = true; f.zust = 'anfahrt'; } else { f.zust = 'dock'; f.t = f.typ === 'auto' ? 0.8 : { lkw: 4, bus: 4.5, muell: 3.5, polizei: 1.5 }[f.typ] || 0.2; f.still = 0; } this.setz(f, r, dt); continue; }
        }
      } else {
        const rest = L - LINIE - f.s, n = f.w[0], d0 = richtung(f.a, f.b, r), d1 = richtung(f.b, n, r), dd = (d1 - d0 + 4) % 4;
        if (L - f.s < 22 && dd) f.blink = dd === 1 ? 1 : -1;   // Blinker 15 Voxel vor der Haltelinie
        if (dd && rest < 9) soll = Math.min(soll, 6);
        const gr = sir || f.b === TOR || ampel(f.b, S.t, d0) === 2 || (ampel(f.b, S.t, d0) === 1 && rest < 1);
        const nl = this.kanten.get(kk(f.b, n)); let platz = true; if (nl) for (const g of nl) if ((g.lat || 0) < 2 && g.s < EIN + T.l + TYP[g.typ].l / 2 + 2 && !(sir && (g.lat > 1.4 || f.durch > 0))) { platz = false; break; }
        if (platz && dd === 3 && !sir && rest < 2 && this.gegen(f, d0, r)) platz = false;   // links abbiegen: Gegenverkehr zuerst
        if (rest > -0.5 && (!gr || !platz)) frei = Math.min(frei, rest);
        if (f.s >= L - EIN) {   // in die Kurve: ab jetzt auf der nächsten Kante
          const K = kurve(f.a, f.b, n, r), rest2 = f.s - (L - EIN); f.c = f.a; f.a = f.b; f.b = n; f.w.shift(); f.s = EIN - K.len + rest2; f.lat = 0; this.setz(f, r, dt); continue;
        }
      }
      if (f.s < EIN && f.c != null) soll = Math.min(soll, richtung(f.c, f.a, r) === richtung(f.a, f.b, r) ? soll : 6);
      if (!sir && sirenen.some((g) => g.a === f.a && g.b === f.b && g.s < f.s && f.s - g.s < 26)) { latZ = Math.max(latZ, 1.9); soll = Math.min(soll, 3); }   // Rettungsgasse
      const brems = Math.max(0, frei), ziel = Math.min(soll, Math.sqrt(2 * 9 * brems)); f.brems = ziel < f.v - 0.3 || f.v < 0.2;
      f.v = ziel > f.v ? Math.min(ziel, f.v + (sir ? 9 : 5) * dt) : Math.max(ziel, f.v - 22 * dt); f.s += Math.min(f.v * dt, Math.max(0, frei)); f.weg += f.v * dt;
      f.lat += Math.max(-4 * dt, Math.min(4 * dt, latZ - f.lat)) * (f.s < EIN ? 0 : 1);
      if (f.durch > 0) f.durch -= dt;
      if (f.v < 0.15) { f.still += dt; if (sir && f.still > 15) { f.durch = 6; f.still = 0; f.v = 3; this.St.warne('ERR-SAFE-02', 'Medium', 'Blaulicht fährt vorsichtig am Stau vorbei'); } else if (!sir && Math.abs(f.still - 25) < dt && !letzte) this.umweg(f, r); else if (f.still > 60 && f.zust !== 'raus') { f.still = 0; this.umweg(f, r) || this.plane(f); this.St.warne('TC-TRAF-01', 'Low', 'Fahrzeug stand 60 s, neue Route'); } } else f.still = 0;
      this.setz(f, r, dt);
    }
    if (weg.length) { const w = new Set(weg); S.fz = S.fz.filter((f) => !w.has(f)); }
  }
  umweg(f, r) {   // nächste Straße ist voll: über eine freie Nachbarstraße fahren
    if (f.b === TOR) return false; const alt = f.w; let best = null, bn = 3;
    for (const n of nachbarn(f.b, r)) { if (n === f.a || n === alt[0] || n === TOR) continue; const l = (this.kanten.get(kk(f.b, n)) || []).filter((g) => (g.lat || 0) < 2).length; if (l < bn) { const p = { a: f.b, b: n, s: EIN, ziel: f.ziel, w: [] }; if (this.plane(p)) { bn = l; best = [n, ...p.w]; } } }
    if (best) f.w = best; return !!best;
  }
  gegen(f, d0, r) {   // kommt jemand entgegen, der die Kreuzung gerade nutzt oder gleich nutzt?
    for (const n of nachbarn(f.b, r)) {
      if (richtung(f.b, n, r) !== d0) continue; const L = laenge(n, f.b, r);
      for (const g of this.kanten.get(kk(n, f.b)) || []) { if (L - g.s > 24 || g.lat > 2 || !g.w.length || g.v < 1 && L - g.s > LINIE + 1) continue; if ((richtung(f.b, g.w[0], r) - richtung(n, f.b, r) + 4) % 4 !== 3 && (g.sirene || ampel(f.b, this.St.S.t, richtung(n, f.b, r)))) return true; }
      for (const e of nachbarn(f.b, r)) for (const g of this.kanten.get(kk(f.b, e)) || []) if (g.c === n && g.s < EIN && (richtung(f.b, e, r) - richtung(n, f.b, r) + 4) % 4 !== 3) return true;
    }
    return false;
  }
  setz(f, r) { const o = ort(f, r); let q = Math.atan2(Math.sin(o[2] - f.d), Math.cos(o[2] - f.d)); f.x = o[0]; f.z = o[1]; f.d += q * 0.5; }
  umplanen() { const r = this.St.S.r; this.St.S.fz = this.L.filter((f) => { if (f.a === TOR) f.b = nachbarn(TOR, r)[0]; else if (f.b === TOR) f.a = nachbarn(TOR, r)[0]; else if (!gibts(f.a, r) || !gibts(f.b, r)) return false; f.c = null; f.s = Math.max(EIN, f.s); if (f.zust !== 'dock' && !this.plane(f)) { this.St.verloren(f); return false; } [f.x, f.z, f.d] = ort(f, r); return true; }); }
}
