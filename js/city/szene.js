// Voxel City – Szene: stellt je Bild alles zusammen, was kein Voxel ist (Leute, Fahrzeuge, Schilder, Möbel, Rauch, Ampeln).
// `statisch` = Dinge, die stehen bleiben; wird nur neu gefüllt, wenn sich etwas ändert oder die Kamera weiterwandert. `fest` und `blend` = je Bild neu.
import { MAT, M } from './material.js';
import { P, G0, hash, slotVon, kX, kZ, ampel, nachbarn, knoten, fussGruen } from './raster.js';
import { ARTEN, STOCK, breite, plan } from './bauplan.js';
import { MAXN, begleitung } from './bewohner.js';
import { Figuren, ROLLEN, stab, c3, ROT, SCHW, WEISS, CHROM, GELB, HOLZ } from './figuren.js';
import { haltestelle, saecke } from './wagen.js';
import { LINIENFARBEN } from './stadtleben.js';
import { aussen, baustelle, schild, strasse, ampelmast, einrichtung, plaetze, moebel, PARKBANK } from './ausstattung.js';

const MAXL = MAXN, PI = Math.PI, dreh = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f, RICHT = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const TEILE = { handy: 5200, ipad: 9000, pc: 14000 }, plaene = new Map();
function raum(art, f, seed) { const k = art + ':' + f + ':' + seed; let r = plaene.get(k); if (!r) { const l = einrichtung(art, f, seed); if (plaene.size > 60) plaene.clear(); plaene.set(k, r = { l, p: plaetze(l) }); } return r; }

export const Szene = {
  ...Figuren,
  startSzene(stufe) {
    this.maxTeile = TEILE[stufe] || TEILE.ipad; for (const k of ['fest', 'statisch']) { const I = this[k]; if (I) { this.gl.deleteBuffer(I.vb); this.gl.deleteVertexArray(I.vao); } } this.fest = this.instanz(stufe === 'handy' ? 7000 : 12000); this.statisch = this.instanz(this.maxTeile); this.fein = stufe === 'handy' ? 0.8 : stufe === 'pc' ? 1.3 : 1;
    this.fzBild = new WeakMap(); this.gaenge = []; for (const k of ['lx', 'lz', 'lp', 'la', 'ld']) this[k] = new Float32Array(MAXL); this.lw = new Uint8Array(MAXL); this.ll = new Int32Array(MAXL).fill(-1); this.parkP = new Map(); this.letzteT = -1; this.raumK = ''; this.sig = '';
  },
  // ---------- Stehende Dinge ----------
  stehend(Z) {
    const k = this.kam, S = Z.S, n = this.L.n > 0.3 ? 1 : 0; if (this.sig && this.bild % 8 && this.cutS === this.cut && this.statZ === Z) return;
    let s = `${S.r}|${k.x / 14 | 0}|${k.z / 14 | 0}|${Math.round(Math.log2(k.d) * 2)}|${n}|`; for (const key in S.haeuser) { const b = S.haeuser[key]; s += b.id + (b.ph < 8 ? '.' + b.ph + '.' + Math.floor(b.fort * 10) : '') + (b.verkauf ? 'v' : b.miete ? 'm' : '') + (b.schaden > 0.12 ? 's' : '') + (b.besitz === 'du' ? 'd' : '') + (b.muell > 23 ? 'm' + Math.floor(b.muell / 12) : ''); } for (const h of S.leben.linien) s += '|h' + h.id; if (this.cut) s += '|c' + this.cut.id;
    this.cutS = this.cut; this.statZ = Z; if (s === this.sig) return; this.sig = s;
    const I = this.statisch, r = S.r, D = (x, z) => Math.hypot(x - k.x, z - k.z), weit = Math.min(this.fein * 150, 50 + k.d * 1.1) + 20, tief = Math.max(0, k.d - 40), nahe = 62 * this.fein - tief * 0.6; I.n = 0;
    const bl = []; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const d = D(i * P + 16, j * P + 16); if (d < weit + 60) bl.push([d, i, j]); } bl.sort((a, b) => a[0] - b[0]); for (const [d, i, j] of bl) strasse(I, i, j, d < nahe + 16);
    for (let i = -r - 1; i <= r; i++) for (let j = -r - 1; j <= r; j++) { const kn = knoten(i, j), x = kX(kn, r), z = kZ(kn), d0 = D(x, z); if (d0 > weit) continue; this.arme(kn, r, (d, px, pz) => ampelmast(I, px, pz, RICHT[d][0], RICHT[d][1], d0 < nahe + 10)); }
    const hs = new Map(); for (const h of S.leben.linien) for (const key of h.halte) { if (!hs.has(key)) hs.set(key, []); hs.get(key).push(LINIENFARBEN[h.farbe]); } for (const [key, c] of hs) { const q = slotVon(key), d = D(q.x0 + 8, q.z0 + 8); if (d < weit) haltestelle(I, key, c, d < nahe + 16); }
    const l = []; for (const key in S.haeuser) { const b = S.haeuser[key], q = slotVon(key), d = D(q.x0 + 8, q.z0 + 8); if (d < weit) l.push([d, b, q]); } l.sort((a, b) => a[0] - b[0]);
    for (const [d, b, q] of l) { if (I.n > I.max - 420) break; if (b.ph < 8) { baustelle(I, b, q); continue; } if (b.verkauf || (b.besitz === 'du' && ARTEN[b.art].wohn && !b.miete)) schild(I, q, b.verkauf); if (b.muell > 23 && d < nahe + 20) saecke(I, b); if (b.schaden > 0.12 || b.zust <= 0 || (this.cut && this.cut.id === b.id)) continue; aussen(I, b, q, this, { n, voll: d < nahe, nah: d < nahe * 0.72 }); }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, I.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.d.subarray(0, I.n * 12));
  },
  arme(kn, r, fn) { const x = kX(kn, r), z = kZ(kn), nb = nachbarn(kn, r); for (let d = 0; d < 4; d++) { const [dx, dz] = RICHT[d]; if (nb.some((q) => Math.sign(Math.round(kX(q, r) - x)) === -dx && Math.sign(Math.round(kZ(q) - z)) === -dz)) fn(d, x - dx * 6.6 - dz * 4.4, z - dz * 6.6 + dx * 4.4); } },
  // ---------- Leute ----------
  // Bewegt das Bild einer Person zum Ziel. Schritte kommen aus dem zurückgelegten Weg: Füße rutschen nicht, an der Ampel steht man still.
  schritt(i, x, z, d, step, dt) {
    const dx = x - this.lx[i], dz = z - this.lz[i], l = Math.hypot(dx, dz), s = Math.min(l, step); if (l > 0.0005) { this.lx[i] += dx / l * s; this.lz[i] += dz / l * s; } this.lp[i] = (this.lp[i] + s * 3.65) % (PI * 200);
    const v = dt > 0 ? s / dt : 0; this.la[i] += (Math.min(1, v / 2.6) - this.la[i]) * Math.min(1, dt * 9); if (this.la[i] < 0.02) this.la[i] = 0; this.ld[i] = dreh(this.ld[i], s > 0.004 && l > 0.05 ? Math.atan2(dx, dz) : d, Math.min(1, dt * 11)); return l - s;
  },
  // In Räumen und Parks: wer unterwegs ist, weicht denen aus, die schon da sind (`da` = Liste der bereits gestellten Leute)
  abstand(i, da, rest) { if (rest > 0.3) for (const j of da) { const x = this.lx[i] - this.lx[j], z = this.lz[i] - this.lz[j], d = Math.hypot(x, z); if (d < 0.62) { const k = (0.62 - d) * 0.5, w = d < 0.02 ? hash(i, j) * 6.28 : Math.atan2(x, z) + 0.5; this.lx[i] += Math.sin(w) * k; this.lz[i] += Math.cos(w) * k; } } da.push(i); },
  stelle(i, x, z, d, look, w) { this.lx[i] = x; this.lz[i] = z; this.ld[i] = d; this.la[i] = 0; this.lw[i] = w; this.ll[i] = look; },
  stufe(x, z, nah, mittel) { const e = this.eye, d = Math.hypot(x - e[0], z - e[2], e[1] - G0) / this.fein; return d < nah ? 0 : d < mittel ? 1 : 2; },
  tuerInnen(b, seite = 0) { const s = slotVon(b.key), z0 = ARTEN[b.art].frei ? 3 : breite(b.art)[2]; return [s.x0 + 8 + seite * (s.pz ? -0.42 : 0.42), s.pz ? s.z0 + 15.2 - z0 : s.z0 + z0 + 0.8]; },
  leute(Z, I, t, da, weit) {
    const S = Z.S, N = S.npc, dt = Math.min(0.1, this.dt), gd = Math.max(0, Math.min(0.8, S.t - this.letzteT)), neu = this.letzteT < 0 || S.t < this.letzteT; this.letzteT = S.t; let zahl = 0; this.leuteBild = []; const park = new Map(), cut = this.cut, imRaum = [];
    for (let i = 0; i < N.n; i++) {
      const w = N.an[i] ? N.wo[i] : 4, look = N.look[i], alt = this.ll[i] === look && !neu ? this.lw[i] : 255; this.ll[i] = look; if (!N.an[i]) { this.lw[i] = 4; continue; }
      if (w === 0) {
        if (alt === 1) { const b = this.lh && Z.haus(this.lh[i]); if (b && !ARTEN[b.art].frei) { const q = this.tuerInnen(b, 1); this.stelle(i, q[0], q[1], b.key.endsWith('1') ? 0 : PI, look, 2); } else this.lw[i] = ARTEN[b && b.art] ? 2 : 0; } else if (alt !== 0 && alt !== 2) this.stelle(i, N.x[i], N.z[i], N.d[i], look, 0);
        const weg = Math.hypot(this.lx[i] - N.x[i], this.lz[i] - N.z[i]); if (weg > 14) this.stelle(i, N.x[i], N.z[i], N.d[i], look, 0);
        if (this.lw[i] === 2) { if (this.schritt(i, N.x[i], N.z[i], N.d[i], 6.8 * gd, dt) < 0.5) this.lw[i] = 0; } else this.schritt(i, N.x[i], N.z[i], N.d[i], weg * Math.min(1, dt * 12), dt);
        const x = this.lx[i], z = this.lz[i]; if (zahl >= this.st.fig || !da(x, z, weit)) continue; zahl++; this.draussen(I, i, x, z, look, t, S, Z); continue;
      }
      if ((alt === 0 || alt === 2 || alt === 4) && w <= 3 && this.gaenge.length < 40) { const b = Z.haus(N.haus[i]); if (b && !ARTEN[b.art].frei) { const q = this.tuerInnen(b, -1), s = slotVon(b.key), x = alt === 4 ? s.x0 + 8 : this.lx[i], z = alt === 4 ? (s.pz ? s.z0 + 17.5 : s.z0 - 1.5) : this.lz[i]; if (da(x, z, weit) && Math.hypot(x - q[0], z - q[1]) < 12) this.gaenge.push({ i, look, x, z, q, ph: this.lp[i], st: N.st[i] }); } }
      if (w >= 1 && w <= 3) { this.lh = this.lh || new Int32Array(MAXL).fill(-1); this.lh[i] = N.haus[i]; const b = Z.haus(N.haus[i]); if (b && b.art === 'park' && w === 1) { let l = park.get(b.id); if (!l) park.set(b.id, l = []); l.push(i); this.lw[i] = alt === 255 ? 1 : alt === 0 ? 3 : alt; if (this.lw[i] !== 3) this.lw[i] = 1; continue; } }
      if (cut && N.haus[i] === cut.id && w !== 4) imRaum.push(i); this.lw[i] = w === 4 || w === 6 ? 4 : 1;
    }
    for (const [id, l] of park) zahl = this.imPark(Z, Z.haus(id), l, I, t, da, weit, zahl, dt);
    this.gaenge = this.gaenge.filter((g) => { const dx = g.q[0] - g.x, dz = g.q[1] - g.z, l = Math.hypot(dx, dz), s = Math.min(l, 4.6 * gd); g.ph += s * 3.65; if (l < 0.1) return false; g.x += dx / l * s; g.z += dz / l * s; if (da(g.x, g.z, weit)) this.person(I, g.x, G0, g.z, Math.atan2(dx, dz), g.look, t, { amp: gd ? 1 : 0, ph: g.ph, stufe: this.stufe(g.x, g.z, 42, 90) }); return true; });
    const D = S.leben.dieb; if (!D) this.dieb = null; else { const q = this.dieb || (this.dieb = { x: D.x, z: D.z, ph: 0 }), a = Math.min(1, dt * 12), dx = (D.x - q.x) * a, dz = (D.z - q.z) * a; q.x += dx; q.z += dz; q.ph += Math.hypot(dx, dz) * 2.6; if (da(q.x, q.z, weit)) this.person(I, q.x, G0, q.z, D.d, D.look, t, { rolle: 'dieb', amp: 1, ph: q.ph, stufe: this.stufe(q.x, q.z, 42, 90) }); }
    if (cut) zahl = this.drinnen(Z, cut, imRaum, I, t, dt, zahl); this.bildLeute = zahl;
  },
  rolle(Z, i, streng) { const N = Z.S.npc, b = Z.haus(N.job[i]); if (!b) return undefined; const r = ROLLEN[b.art]; return streng || (N.st[i] === 1 && r !== 'feuer' && hash(N.look[i], 31) < 0.5) ? r : undefined; },
  draussen(I, i, x, z, look, t, S, Z) {
    const st = this.stufe(x, z, 42, 90), d = this.ld[i], a = this.la[i], ph = this.lp[i], regen = S.wx.regen > 0.25, rolle = this.rolle(Z, i), schirm = regen && hash(look, 9) < 0.8, akt = S.npc.akt[i]; this.person(I, x, G0, z, d, look, t, { amp: a, ph, stufe: st, schirm, rolle, pose: a > 0.2 ? 'steh' : [0, 'redet', 'zeigt', 0, 'jubelt'][akt] || 'steh' }); this.leuteBild.push([i, x, G0 + 1, z]);
    const bg = begleitung(look); if (st === 2 || rolle || schirm || !bg) return; const s = Math.sin(d), c = Math.cos(d);
    if (bg === 1) { const hx = x - c * 0.36 + s * 0.6, hz = z + s * 0.36 + c * 0.6; this.hund(I, hx, hz, d, look, t, ph, a); stab(I, x - c * 0.36, G0 + 0.85, z + s * 0.36, hx + s * 0.2, G0 + 0.5, hz + c * 0.2, 0.03, SCHW); }
    else this.person(I, x - c * 0.36 - s * 0.42, G0, z + s * 0.36 - c * 0.42, d, look * 3 + 1, t, { amp: a, ph: ph * 1.5, stufe: st, klein: 0.64 });
  },
  imPark(Z, b, l, I, t, da, weit, zahl, dt) {
    const s = slotVon(b.key); if (!da(s.x0 + 8, s.z0 + 8, weit)) return zahl; const da2 = []; let PL = this.parkP.get(b.id); if (!PL) this.parkP.set(b.id, PL = new Map()); for (const i of PL.keys()) if (!l.includes(i)) PL.delete(i); const N = Z.S.npc, f = (v) => s.z0 + (s.pz ? 16 - v : v);
    // Jeder behält seinen Platz: 0 bis 7 auf den Bänken, danach 26 Plätze auf dem Rundweg und 18 innen
    const platz = (i, look) => { let n = PL.get(i); if (n === undefined) { const weg = new Set(PL.values()), a = hash(look, 51) < 0.65 ? 0 : 8; for (n = a; weg.has(n); n++); PL.set(i, n); } return n; };
    l.forEach((i) => {
      if (zahl >= this.st.fig) return; const look = N.look[i], n = platz(i, look); let x, z, d, pose = 'steh'; if (n < 8) { const q = PARKBANK[n & 3], e = n > 3 ? 0.5 : -0.5; x = s.x0 + q[0] + e; z = f(q[1] + Math.cos(q[2]) * 0.05); d = s.pz ? PI - q[2] : q[2]; pose = 'sitz'; } else { const k = n - 8, au = k % 44 < 26, w = au ? t * 0.16 + (k * 7 % 26) / 26 * 2 * PI : t * 0.16 + (k % 44 - 26) / 18 * 2 * PI, ra = au ? 5.9 : 4.7; x = s.x0 + 8 + Math.sin(w) * ra; z = s.z0 + 8 + Math.cos(w) * ra; d = w + PI / 2; }
      if (this.lw[i] === 1 && Math.hypot(this.lx[i] - x, this.lz[i] - z) > 20) this.stelle(i, x, z, d, look, 1); const rest = this.schritt(i, x, z, d, 2.6 * dt, dt); this.abstand(i, da2, rest); if (rest > 0.25) pose = 'steh'; zahl++; this.person(I, this.lx[i], G0, this.lz[i], this.ld[i], look, t, { amp: this.la[i], ph: this.lp[i], pose, h: 0.55, stufe: this.stufe(x, z, 42, 90) }); this.leuteBild.push([i, this.lx[i], G0 + 1, this.lz[i]]);
    }); return zahl;
  },
  drinnen(Z, cut, l, I, t, dt, zahl) {   // angeschautes Stockwerk: jeder bekommt einen passenden Platz und geht dorthin
    const b = Z.haus(cut.id); if (!b) return zahl; const s = slotVon(b.key), N = Z.S.npc, A = ARTEN[b.art], R = raum(b.art, cut.f, b.seed), zf = (v) => (s.pz ? s.z0 + 16 - v : s.z0 + v), df = (d) => (s.pz ? PI - d : d), belegt = new Set(), voll = new Set(), da2 = [], frei = new Set(), key = cut.id + ':' + cut.f, neu = key !== this.raumK, y0 = G0 + cut.f * STOCK; this.raumK = key;
    for (const i of l) {
      const w = N.wo[i], look = N.look[i], f = Math.round(w === 3 ? b.lift.h : N.fl[i]); if (f !== cut.f) { this.lw[i] = 3; continue; } const kommt = this.lw[i] === 3 && !neu; let x, z, d, pose = 'steh', h = 0, e = -1, y = y0;
      if (w === 3) { const q = b.lift.drin.findIndex((v) => v[0] === i); x = s.x0 + breite(b.art)[1] - 1.3 + (q & 1) * 0.6; z = zf(breite(b.art)[3] - 1.3 + (q >> 1) * 0.6); d = df(PI); y = G0 + b.lift.h * STOCK + 0.08; this.stelle(i, x, z, d, look, 1); }
      else if (w === 2) { const q = b.lift.warte.findIndex((v) => v[0] === i); x = s.x0 + breite(b.art)[1] - 1.6 + (q % 3) * 0.7; z = zf(breite(b.art)[3] - 3.7 - Math.floor(q / 3) * 0.8); d = df(0); }
      else if (w === 5) { x = s.x0 + 7.5; z = zf(7); d = 1; pose = 'liegt'; }
      else {
        const st = N.st[i], arbeit = N.job[i] === b.id && (st === 2 || st === 3), art = st === 7 ? ['schlaf', 'sitz'] : arbeit && st === 2 ? ['arbeit', 'steh', 'sitz'] : st === 4 ? ['kunde', 'steh'] : ['sitz', 'steh', 'arbeit', 'kunde'], start = Math.floor(hash(look, arbeit || st === 7 ? 0 : Math.floor(t / 16 + hash(look, 61)), 62) * R.p.length);
        for (const a of art) { for (let q = 0; q < R.p.length && e < 0; q++) { const j = (start + q) % R.p.length; if (!belegt.has(j) && R.p[j].art === a) e = j; } if (e >= 0) break; }
        if (e >= 0) { belegt.add(e); const p = R.p[e]; x = s.x0 + p.x; z = zf(p.z); d = df(p.d); pose = p.pose; h = p.h; } else { let k = Math.floor(hash(look, Math.floor(t * 0.1 + look), 1) * 49); for (let q = 0; q < 49 && frei.has(k); q++) k = (k + 1) % 49; frei.add(k); x = s.x0 + 4.5 + k % 7; z = zf(4.5 + Math.floor(k / 7)); d = look; }
      }
      if (neu || this.lw[i] === 0 || Math.hypot(this.lx[i] - x, this.lz[i] - z) > 22) this.stelle(i, x, z, d, look, 1); else if (kommt) { this.stelle(i, s.x0 + breite(b.art)[1] - 1, zf(breite(b.art)[3] - 3.6), d, look, 1); if (!b.lift) this.stelle(i, s.x0 + 8, zf(breite(b.art)[2] + 1), d, look, 1); } this.lw[i] = 1;
      const rest = this.schritt(i, x, z, d, 3.2 * dt, dt); if (w !== 3) this.abstand(i, da2, rest); if (rest > 0.12) pose = 'steh'; else if (e >= 0) voll.add(R.p[e].e); if (pose === 'sitz' && b.art === 'buero') pose = 'tipp'; const lieg = pose === 'bett';
      this.person(I, this.lx[i], y + (lieg ? h : 0), this.lz[i], this.ld[i], look, t, { amp: lieg || pose === 'liegt' ? 0 : this.la[i], ph: this.lp[i], pose: pose === 'tipp0' ? 'schiebt' : pose, h, rolle: this.rolle(Z, i, N.job[i] === b.id && N.st[i] !== 5) }); this.leuteBild.push([i, this.lx[i], y + 1, this.lz[i]]); zahl++;
    }
    // Schulkinder und Patienten gehören zum Haus, sie sind keine Einwohner
    const std = Z.stunde, kinder = b.art === 'schule' && std > 7.8 && std < 15; if (kinder || b.art === 'klinik') R.p.forEach((p, j) => { if (belegt.has(j) || p.art !== (kinder ? 'schueler' : 'patient') || hash(j, b.seed + cut.f * 7, Math.floor(Z.S.t / 600)) > (kinder ? 0.85 : 0.5)) return; voll.add(p.e); this.person(I, s.x0 + p.x, y0 + (kinder ? 0 : p.h), zf(p.z), df(p.d), 900 + j * 13 + b.seed % 500 + cut.f * 71, t, { pose: p.pose, h: p.h, klein: kinder ? 0.76 : 1 }); });
    moebel(I, R.l, s, cut.f, voll, { t, an: !b.feuer && std > 6 && std < 20, fuell: A.regal ? b.ware / A.regal : b.art === 'lager' ? 0.15 + b.ware / 120 : 0.8 });
    if (b.art === 'feuer' && !cut.f && !Z.S.fz.some((f) => f.wache === b.id)) this.auto(I, { typ: 'feuer', x: s.x0 + 4, z: zf(7.2), d: df(PI), v: 0, blink: 0, parkt: true, farbe: 0 }, t, 0, 0);
    if (b.lift && Math.abs(b.lift.h - cut.f) < 0.9) { const [, x1, , z1] = breite(b.art), x = s.x0 + x1 - 1, z = zf(z1 - 1), y = G0 + b.lift.h * STOCK; this.box(I, x, y - 0.1, z, 1.9, 0.16, 1.9, 0, 0, CHROM); this.box(I, x, y + 2.3, z, 1.7, 0.08, 1.7, 0, 0, [1, 0.95, 0.8], 1.8); for (const a of [-0.88, 0.88]) for (const c of [-0.88, 0.88]) this.box(I, x + a, y, z + c, 0.08, 2.35, 0.08, 0, 0, GELB); }
    return zahl;
  },
  // ---------- Alles je Bild ----------
  sammle(Z, welt, koerper, ui) {
    const I = this.fest, B = this.blend, k = this.kam, S = Z.S, t = this.zeit, n = this.L.n, r = S.r, weit = Math.min(230, 60 + k.d * 1.1), wind = this.wetter, wx = wind.richtung[0] * (2 + wind.staerke * 9), wz = wind.richtung[1] * (2 + wind.staerke * 9); this.dt = this.vorT === undefined ? 0.016 : t - this.vorT; this.vorT = t; this.stehend(Z); I.n = 0; B.n = 0;
    const da = (x, z, w) => { const dx = x - k.x, dz = z - k.z; return dx * dx + dz * dz < w * w; }, rauch = (x, y, z, i, m, hoch, g, c, a, tempo) => { const v = (t * tempo + i / m + hash(i, x | 0)) % 1, q = g * (0.6 + v * 2.2); this.box(B, x + v * v * wx, y + v * hoch, z + v * v * wz, q, q, q, i + v * 2, 0, c, a * (1 - v) * Math.min(1, v * 8)); };
    for (const f of S.fz) if (da(f.x, f.z, weit)) this.auto(I, f, t, n, this.stufe(f.x, f.z, 52, 120));
    this.leute(Z, I, t, da, weit);
    for (const key in S.haeuser) {
      const b = S.haeuser[key], s = slotVon(key), mx = s.x0 + 8, mz = s.z0 + 8; if (!da(mx, mz, weit + 20)) continue; const zf = (v) => (s.pz ? s.z0 + 16 - v : s.z0 + v), A = ARTEN[b.art];
      if (b.ph >= 3 && b.ph < 7 && A.st) this.kran(I, b, s, t); if (b.ph === 2) this.bagger(I, s.x0 + 12.4, zf(3.4), s.pz ? 0.5 : PI - 0.5 + PI, t, !!b.pause);
      if (b.ph > 0 && b.ph < 8) this.bauleute(I, b, s, zf, t);
      if (b.feuer > 0) { const h = A.st * 4 + 2, m = Math.floor((40 + b.feuer * 110) * (this.klasse === 'handy' ? 0.7 : 1)), [x0, x1, z0, z1] = A.frei ? [2, 13, 2, 13] : breite(b.art); for (let i = 0; i < m; i++) {   // Zungen an Wänden und Dach: unten breit und hell, oben spitz und rot
        const u = hash(i, b.id), v = (t * (0.7 + u * 0.7) + u * 9) % 1, q = i & 3, l = hash(i, b.id, 2), x = q === 0 ? x0 - 0.1 : q === 1 ? x1 + 1.1 : x0 + l * (x1 - x0 + 1), z = q < 2 ? z0 + l * (z1 - z0 + 1) : q === 2 ? z0 - 0.1 : z0 + hash(i, b.id, 3) * (z1 - z0), y = q === 3 ? h - 2 : hash(i, b.id, 4) * h, g = (0.42 + u * 0.6) * (1 - v * 0.75);
        this.box(I, s.x0 + x + Math.sin(t * 6 + i) * 0.12 + v * v * wx * 0.15, G0 + y + v * 2.4, zf(z) + v * v * wz * 0.15, g, g * 2.4, g, u * 6 + t, 0, v < 0.3 ? [1, 0.86, 0.36] : v < 0.68 ? [1, 0.52, 0.1] : [0.88, 0.2, 0.06], v < 0.3 ? 1.7 : 1.9); }
      for (let i = 0; i < 16; i++) rauch(mx + Math.sin(i * 2) * 3, G0 + h, mz + Math.cos(i * 3) * 3, i, 16, 24, 1.7, [0.14, 0.13, 0.14], 0.6, 0.16); }
      if (b.ph === 8 && (b.art === 'fabrik' || b.art === 'werk' || b.art === 'kraftwerk') && b.dienst) { const l = b.art === 'kraftwerk' ? [[3, 6, 18.4], [3, 11, 18.4]] : b.art === 'fabrik' ? [[3, 12, 17.4], [6, 12, 17.4]] : [[4, 12, 18.2]]; for (const [x, z, y] of l) for (let i = 0; i < 6; i++) rauch(s.x0 + x, G0 + y, zf(z), i, 6, 12, 1, n > 0.5 ? [0.3, 0.31, 0.36] : [0.86, 0.87, 0.9], 0.42, 0.13); if (b.art === 'kraftwerk') for (let i = 0; i < 9; i++) rauch(s.x0 + 9.5 + Math.sin(i * 2.4) * 1.3, G0 + 20.5, zf(9.5) + Math.cos(i * 2.4) * 1.3, i, 9, 11, 2.1, n > 0.5 ? [0.4, 0.42, 0.48] : [0.96, 0.97, 1], 0.4, 0.09); }
      else if (b.ph === 8 && b.art === 'wind') this.windrad(I, b, s, zf);
      else if (b.ph === 8 && b.art === 'haus' && b.miete && !b.feuer && (n > 0.2 || Z.jahr >= 3 || S.wx.schnee > 0.1) && da(mx, mz, 80)) { const x1 = plan(b.art, b.seed), kx = kamin(b); for (let i = 0; i < 4; i++) rauch(s.x0 + kx[0], G0 + x1.h + 0.1, zf(kx[1]), i, 4, 5, 0.42, [0.8, 0.82, 0.86], 0.35, 0.16); }
      if (b.art === 'park' && b.ph === 8 && da(mx, mz, 70)) this.parkleben(I, B, b, s, zf, t, n);
    }
    for (const f of S.fz) if (da(f.x, f.z, weit)) this.einsatz(I, B, f, S, t);
    // Ampeln: nur die leuchtenden Lampen, Mast und Gehäuse stehen in `statisch`
    const ai = Math.round((k.x - 38) / P), aj = Math.round((k.z - 38) / P), w = Math.ceil(Math.min(weit, 130) / P); for (let i = Math.max(-r - 1, ai - w); i <= Math.min(r, ai + w); i++) for (let j = Math.max(-r - 1, aj - w); j <= Math.min(r, aj + w); j++) { const kn = knoten(i, j), fg = fussGruen(kn, S.t); this.arme(kn, r, (d, px, pz) => { const [dx, dz] = RICHT[d], a = ampel(kn, S.t, d), c = [[1, 0.13, 0.08], [1, 0.72, 0.1], [0.2, 1, 0.42]][a], rx = -dz, rz = dx; this.box(I, px - dx * 0.21, G0 + 3.94 - a * 0.45, pz - dz * 0.21, dx ? 0.1 : 0.32, 0.32, dz ? 0.1 : 0.32, 0, 0, c, 2); const ex = px + rx * 0.26, ez = pz + rz * 0.26; this.box(I, ex, G0 + (fg ? 1.96 : 2.34), ez, dx ? 0.34 : 0.38, 0.28, dz ? 0.34 : 0.38, 0, 0, fg ? [0.2, 1, 0.42] : [0.95, 0.13, 0.08], 2); }); }
    for (let i = 0; i < koerper.n; i++) { const g = koerper.g[i]; this.box(I, koerper.x[i], koerper.y[i], koerper.z[i], g, g, g, i, 0, (MAT[koerper.m[i]] || MAT[M.beton]).c); }
    if (ui.wahl) { const s = slotVon(ui.wahl), c = ui.farbe || [1, 0.85, 0.25], a = 0.5 + 0.2 * Math.sin(t * 4); for (const [x, z, sx, sz] of [[8, 0, 16.4, 0.4], [8, 16, 16.4, 0.4], [0, 8, 0.4, 16.4], [16, 8, 0.4, 16.4]]) this.box(B, s.x0 + x, G0 + 0.05, s.z0 + z, sx, 0.5, sz, 0, 0, c, a + 0.2); if (ui.flaeche) this.box(B, s.x0 + 8, G0 + 0.05, s.z0 + 8, 16, 0.1, 16, 0, 0, c, 0.3); }
    if (ui.flaechen) for (const [x, z, sx, sz, hh, c, a] of ui.flaechen) if (da(x, z, weit + 40)) this.box(B, x, G0 + 0.05, z, sx, hh, sz, 0, 0, c, a);   // farbige Karten (planer.js)
    if (ui.frei) for (const key of ui.frei) { const s = slotVon(key); if (da(s.x0 + 8, s.z0 + 8, weit)) this.box(B, s.x0 + 8, G0 + 0.05, s.z0 + 8, 15, 0.12, 15, 0, 0, [0.35, 1, 0.5], 0.26 + 0.08 * Math.sin(t * 3)); }
    const gl = this.gl; for (const Q of [I, B]) if (Q.n) { gl.bindBuffer(gl.ARRAY_BUFFER, Q.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Q.d.subarray(0, Q.n * 12)); }
  },
  windrad(I, b, s, zf) {   // Tempo kommt aus dem Wind; defekt oder abgebrannt steht es still
    const x = s.x0 + 8, y = G0 + 24, z = zf(4.7), w = b.zust > 0 && !b.feuer ? this.wetter.weg * 1.3 + b.id : b.id; this.box(I, x, y - 0.7, z, 1.4, 1.4, 0.9, 0, 0, WEISS); this.box(I, x, y - 0.45, zf(4.1), 0.9, 0.9, 0.5, 0, 0, ROT);
    for (let i = 0; i < 3; i++) { const a = w + i * PI * 2 / 3, c = Math.cos(a), h = Math.sin(a); for (const [v, bis, d, f] of [[0.4, 4, 0.62, WEISS], [3.9, 7.6, 0.46, WEISS], [7.5, 9.2, 0.34, ROT], [9.1, 10.4, 0.28, WEISS]]) stab(I, x + c * v, y + h * v, z, x + c * bis, y + h * bis, z, d, f); }
  },
  bauleute(I, b, s, zf, t) {
    const [x0, x1, z0, z1] = breite(b.art), ruh = !!b.pause, st = (x, z) => this.stufe(x, z, 42, 90), wer = (n, x, y, z, d, o) => this.person(I, x, y, z, d, 4000 + n + b.id * 7, t, { rolle: 'bau', stufe: st(x, z), ...o }), d0 = s.pz ? PI : 0;
    const u = (t * 0.07 + b.id * 0.13) % 1, hin = u < 0.5, a = hin ? u * 2 : 2 - u * 2, x = s.x0 + 2.4 + a * 10; wer(0, ruh ? s.x0 + 6 : x, G0, zf(1.3), ruh ? d0 + PI : hin ? PI / 2 : -PI / 2, { amp: ruh ? 0 : 0.55, ph: a * 10 * 3.65, pose: hin && !ruh ? 'traegt' : 'steh', kiste: MAT[b.ph === 5 ? M.ziegel : b.ph === 6 ? M.dachR : M.holz].c });
    if (b.ph < 4) { wer(1, s.x0 + 2.4, G0, zf(8.5), PI / 2, { pose: ruh ? 'steh' : 'schaufel' }); wer(2, s.x0 + 6, G0, zf(1.9), d0, { pose: 'steh' }); }
    else { wer(1, s.x0 + x0 + 1.6, G0, zf(z0 - 0.45), d0, { pose: ruh ? 'steh' : 'hammer' }); if (b.ph < 7) { const h = Math.min(ARTEN[b.art].st * STOCK + 1, b.ph === 4 ? Math.ceil((ARTEN[b.art].st * STOCK + 1) * (b.fort || 0)) : 99), y = Math.floor((h - 1.8) / 2) * 2 + 1.89, v = Math.sin(t * 0.25 + b.id); if (h > 2) wer(2, s.x0 + 8 + v * (x1 - x0) * 0.35, G0 + y, zf(z0 - 0.42), Math.cos(t * 0.25 + b.id) > 0 ? PI / 2 : -PI / 2, { amp: ruh ? 0 : 0.35, ph: v * (x1 - x0) * 1.3 }); if (h > 2 && b.ph > 4) wer(3, s.x0 + x1 - 0.5, G0 + y, zf(z0 - 0.42), d0, { pose: ruh ? 'steh' : 'hammer' }); } else wer(2, s.x0 + 10.4, G0, zf(z0 - 0.6), d0 + PI, { pose: 'traegt', kiste: HOLZ }); }
  },
  parkleben(I, B, b, s, zf, t, n) {
    const k = Math.floor(hash(b.seed, 30, 77) * 3); if (k === 0) for (let i = 0; i < 18; i++) { const v = (t * 0.9 + i / 18) % 1, a = i * 2.4; this.box(B, s.x0 + 8 + Math.sin(a) * v * 1.9, G0 + 2.9 + Math.sin(Math.min(1, v * 1.25) * PI) * 1.1 - v * v * 2.4, zf(8) + Math.cos(a) * v * 1.9, 0.14, 0.2, 0.14, a, 0, [0.8, 0.93, 1], 0.75); }
    else if (k === 1) for (let i = 0; i < 3; i++) { const a = t * 0.22 + i * 2.1 + b.id, x = s.x0 + 8 + Math.sin(a) * 2.9, z = zf(8) + Math.cos(a) * 2.2, d = a + PI / 2, c = i ? [0.95, 0.94, 0.9] : [0.45, 0.33, 0.22], sx = Math.sin(d), cz = Math.cos(d), y = G0 - 0.02 + Math.sin(t * 2 + i) * 0.02; this.box(I, x, y, z, 0.32, 0.24, 0.58, d, 0, c); this.box(I, x - sx * 0.3, y + 0.14, z - cz * 0.3, 0.2, 0.12, 0.16, d, -0.4, c); this.box(I, x + sx * 0.24, y + 0.16, z + cz * 0.24, 0.13, 0.32, 0.13, d, 0, c); this.box(I, x + sx * 0.27, y + 0.42, z + cz * 0.27, 0.2, 0.19, 0.22, d, 0, i ? c : [0.12, 0.42, 0.26]); this.box(I, x + sx * 0.43, y + 0.46, z + cz * 0.43, 0.13, 0.06, 0.14, d, 0, [0.96, 0.6, 0.1]); }
    else { const std = 1 - n; if (std > 0.5) for (let i = 0; i < 2; i++) { const a = Math.sin(t * 2.1 + i * 1.5) * 0.5, x = s.x0 + (i ? 11.5 : 10.4), z = zf(4.8) + Math.sin(a) * 1.1; this.person(I, x, G0 + 0.12 + (1 - Math.cos(a)) * 1.2, z, s.pz ? PI : 0, b.id * 5 + i, t, { klein: 0.62, pose: 'sitz', h: 0.55, stufe: this.stufe(x, z, 42, 90) }); } }
  },
  einsatz(I, B, f, S, t) {   // Löschen mit Leiter und Schläuchen, Rettung mit Trage
    if (!f.loescht && !(f.typ === 'rettung' && f.einsatz && f.zust === 'dock')) return; const b = S.haeuser[f.ziel]; if (!b) return; const s = slotVon(b.key), stl = this.stufe(f.x, f.z, 42, 90), nz = s.pz ? s.z0 + 16 : s.z0, zu = s.pz ? PI : 0;
    if (f.loescht) {
      const h = ARTEN[b.art].st * STOCK * 0.6 + 1, v = this.fzBild.get(f), start = [[f.x - 3, G0 + 1.05, nz + (s.pz ? 0.9 : -0.9)], [f.x + 3, G0 + 1.05, nz + (s.pz ? 0.9 : -0.9)]]; start.forEach((q, i) => { this.person(I, q[0], G0, q[2], zu + (i ? -0.2 : 0.2), 7000 + i + f.id * 3, t, { rolle: 'feuer', pose: 'schlauch', stufe: stl }); stab(I, q[0], G0 + 1.0, q[2], q[0], G0 + 1.1, q[2] + (s.pz ? -0.9 : 0.9), 0.12, ROT); stab(I, q[0], G0 + 0.08, q[2], f.x, G0 + 0.08, f.z, 0.12, GELB); }); if (v && v.spitze && v.leiter > 0.5) start.push(v.spitze);
      start.forEach((q, j) => { for (let i = 0; i < 20; i++) { const u = (t * 1.5 + i / 20) % 1, zx = s.x0 + 8 + Math.sin(t * 0.7 + j) * 3, zz = s.z0 + 8; this.box(B, q[0] + (zx - q[0]) * u, q[1] + (G0 + h - q[1]) * u + Math.sin(u * PI) * 2.6, q[2] + (zz - q[2]) * u, 0.22 + u * 0.4, 0.22 + u * 0.4, 0.22 + u * 0.4, i, 0, [0.75, 0.9, 1], 0.65 * (1 - u * 0.5)); } });
    } else { const z = nz + (s.pz ? 0.8 : -0.8), x = f.x - 1; for (const e of [-1, 1]) this.person(I, x + e * 1.5, G0, z, -e * PI / 2, 7100 + e + f.id, t, { rolle: 'arzt', pose: 'schiebt', stufe: stl }); this.box(I, x, G0 + 0.75, z, 1.9, 0.12, 0.62, 0, 0, WEISS); this.box(I, x, G0 + 0.87, z, 1.3, 0.12, 0.56, 0, 0, [0.95, 0.45, 0.15]); for (const e of [-0.7, 0.7]) { this.box(I, x + e, G0, z, 0.06, 0.75, 0.5, 0, 0, CHROM); this.box(I, x + e, G0, z, 0.16, 0.16, 0.56, 0, 0, SCHW); } this.box(I, x - 2.4, G0, z, 0.5, 0.4, 0.34, 0, 0, ROT); this.box(I, x - 2.4, G0 + 0.12, z, 0.52, 0.1, 0.36, 0, 0, WEISS); }
  },
};
const kamin = (b) => { const [x0, x1, , z1] = breite(b.art), gi = Math.floor(hash(b.seed, 20, 77) * 3) === 1; return [(gi ? x0 + 2 : x1 - 2) + 0.5, z1 - 2.5]; };
