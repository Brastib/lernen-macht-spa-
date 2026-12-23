// Voxel City – Bewohner (INpcSimulation): Tagesablauf, Bedürfnisse, Wege, Aufzug. Zahlenfelder statt Objekte (Struct of Arrays).
// Zustände: Idle, Commuting, Working, Break, Shopping, Leisure, GoingHome, Sleeping, Unemployed, Homeless
import { fussweg, fussGruen, slotVon, tuer, hash, inStadt, slotKey, flaeche, GEHWEG, P } from './raster.js';
import { ARTEN, hatAufzug } from './bauplan.js';
import { AKT, WARTEN } from './stadtleben.js';
import { rufen, entferne, neuerAufzug } from './aufzug.js';
export const ST = { Idle: 0, Commuting: 1, Working: 2, Break: 3, Shopping: 4, Leisure: 5, GoingHome: 6, Sleeping: 7, Unemployed: 8, Homeless: 9 };
export const STN = ['Hat gerade nichts vor', 'Auf dem Weg zur Arbeit', 'Arbeitet', 'Macht Pause', 'Geht einkaufen', 'Freizeit', 'Auf dem Heimweg', 'Schläft', 'Sucht Arbeit', 'Sucht eine Wohnung'];
export const MAXN = 1200, TAG = 600, STD = TAG / 24;   // ein Tag = 600 s Spielzeit, eine Stunde = 25 s
const VOR = ['Mia', 'Ben', 'Emma', 'Finn', 'Lina', 'Paul', 'Lea', 'Jonas', 'Ida', 'Emil', 'Nora', 'Theo', 'Ella', 'Max', 'Zoe', 'Ali', 'Sara', 'Can', 'Mara', 'Tom', 'Yara', 'Leon', 'Ayla', 'Oskar'], NACH = ['Keller', 'Yilmaz', 'Wagner', 'Nowak', 'Schulz', 'Haddad', 'Becker', 'Rossi', 'Krüger', 'Petrov', 'Lange', 'Demir', 'Vogel', 'Hansen'];
export const nameVon = (i, s) => VOR[Math.floor(hash(i, s, 1) * VOR.length)] + ' ' + NACH[Math.floor(hash(i, s, 2) * NACH.length)];
// wo: 0 draußen, 1 im Haus, 2 wartet auf den Aufzug, 3 im Aufzug, 4 fährt Auto, 5 zusammengebrochen (Rettung), 6 fährt Bus
const F32 = ['x', 'z', 'fl', 'hunger', 'energie', 'spass', 'takt', 'warte', 'stau', 'geist', 'd', 'seit', 'aktT', 'pause', 'eile'], I32 = ['home', 'job', 'haus', 'ziel', 'zfl', 'geld', 'look', 'mit', 'bus'], U8 = ['an', 'st', 'wo', 'pi', 'vers', 'akt', 'hs', 'hz'];   // akt = Tätigkeit unterwegs (stadtleben.js), mit = wem man zuhört, bus/hs/hz = Linie, Einstieg, Ausstieg
export const neueFelder = () => { const N = { n: 0, pf: new Array(MAXN).fill(null) }; for (const k of F32) N[k] = new Float32Array(MAXN); for (const k of I32) N[k] = new Int32Array(MAXN).fill(k === 'home' || k === 'job' || k === 'haus' || k === 'ziel' ? -1 : 0); for (const k of U8) N[k] = new Uint8Array(MAXN); return N; };
export function packe(N) { const o = { n: N.n, pf: N.pf.slice(0, N.n) }; for (const k of F32) o[k] = Array.from(N[k].subarray(0, N.n), (v) => Math.round(v * 1e4) / 1e4); for (const k of [...I32, ...U8]) o[k] = Array.from(N[k].subarray(0, N.n)); return o; }
export function entpacke(o) { const N = neueFelder(); N.n = Math.min(MAXN, o.n); for (const k of [...F32, ...I32, ...U8]) if (o[k]) N[k].set(o[k].slice(0, N.n)); (o.pf || []).slice(0, N.n).forEach((p, i) => { N.pf[i] = p; }); return N; }

// Hund oder Kind an der Seite: nur Bild, braucht aber Platz auf dem Gehweg. 0 allein, 1 Hund, 2 Kind
export const begleitung = (look) => { const u = hash(look, 41); return u < 0.09 ? 1 : u < 0.16 ? 2 : 0; };
const ZG = 1.5, ZN = 4096, zelleVon = (x, z) => (Math.imul(Math.floor(x / ZG), 73) + Math.imul(Math.floor(z / ZG), 1361)) & (ZN - 1);
// Laternen, Bänke, Hydranten und Eimer am Gehweg (strasse() in ausstattung.js): je Seite des Blocks [Stelle, halbe Länge, 1 = innen am Haus, 0 = außen am Bordstein]
const ENG = [[[3.2, 0.2, 0], [12.6, 0.3, 0], [16, 0.2, 0], [20, 0.4, 1], [28.5, 1, 1]], [[28.8, 0.2, 0], [19.4, 0.3, 0], [16, 0.2, 0], [3.5, 1, 1], [12, 1.9, 1]], [[16, 0.2, 0], [20, 0.3, 0], [25, 1.4, 0], [5, 1, 1]], [[12, 0.3, 0], [16, 0.2, 0], [27, 1, 1], [8, 0.2, 1]]];
const tempoVon = (look) => { const u = hash(look, 14); return u < 0.06 ? 6 : u < 0.16 ? 3.1 : 3.8 + hash(look, 15) * 0.8; };   // Jogger, ältere Leute, alle anderen
const RAND = 0.85, BORD = 9.1;   // so weit darf man von der Mitte des Gehwegs weg; so weit vor der anderen Ecke hält man an der roten Ampel

export class Bewohner {
  constructor(St) { this.St = St; this.kopf = new Int32Array(ZN); this.nach = new Int32Array(MAXN); this.dr = []; for (const k of ['mx', 'mz', 'rad']) this[k] = new Float32Array(MAXN); this.anfragen = 0; this.timeouts = 0; }
  get N() { return this.St.S.npc; }
  neu(home) {
    const N = this.N, S = this.St.S; let i = 0; while (i < N.n && N.an[i]) i++; if (i >= MAXN) return -1; if (i === N.n) N.n++;
    N.an[i] = 1; N.home[i] = home; N.job[i] = -1; N.haus[i] = home; N.ziel[i] = -1; N.wo[i] = 1; N.st[i] = ST.Idle; N.look[i] = S.nr++; N.geld[i] = 20000 + Math.floor(this.St.zufall() * 60000); N.hunger[i] = 60 + this.St.zufall() * 35; N.energie[i] = 70 + this.St.zufall() * 25; N.spass[i] = 50 + this.St.zufall() * 40; N.takt[i] = this.St.zufall() * 2; N.pf[i] = null; N.stau[i] = N.geist[i] = N.warte[i] = N.aktT[i] = N.pause[i] = N.eile[i] = 0; N.vers[i] = N.akt[i] = N.bus[i] = 0;
    const b = this.St.haus(home); if (b) { this.setzAn(i, b); N.fl[i] = b ? Math.floor(this.St.zufall() * Math.max(1, ARTEN[b.art].st)) : 0; } return i;
  }
  setzAn(i, b) { const t = tuer(slotVon(b.key)), N = this.N; N.x[i] = t.x; N.z[i] = t.z; N.fl[i] = 0; }
  weg(i) { const N = this.N; this.ausLift(i); N.an[i] = 0; N.home[i] = N.job[i] = N.haus[i] = N.ziel[i] = -1; N.pf[i] = null; this.St.S.fz.forEach((f) => { if (f.npc === i) f.npc = -1; }); while (N.n && !N.an[N.n - 1]) N.n--; }
  ausLift(i) { const b = this.St.haus(this.N.haus[i]); if (b && b.lift) entferne(b.lift, i); }
  stunde(i) { return (this.St.S.t % TAG) / STD + (hash(this.N.look[i], 3) - 0.5) * 1.6; }
  // Haus verschwindet (Abriss, Räumung): alle sicher auf den Gehweg, Status zurücksetzen (ERR-INT-01, ERR-NPC-01)
  hausWeg(id, b, nurWohnen = false) {
    const N = this.N; for (let i = 0; i < N.n; i++) {
      if (!N.an[i]) continue; const drin = N.haus[i] === id && N.wo[i] >= 1 && N.wo[i] <= 3;
      if (drin && (!nurWohnen || N.home[i] === id)) { this.ausLift(i); N.haus[i] = -1; N.wo[i] = 0; this.setzAn(i, b); N.x[i] += (i % 7) - 3; N.pf[i] = null; N.ziel[i] = -1; N.st[i] = ST.Idle; N.takt[i] = 0.5; }
      if (N.home[i] === id) { N.home[i] = -1; N.st[i] = ST.Homeless; }
      if (!nurWohnen && N.job[i] === id) { N.job[i] = -1; if (N.home[i] >= 0) N.st[i] = ST.Unemployed; }
      if (!nurWohnen && N.ziel[i] === id) { N.ziel[i] = -1; N.pf[i] = null; if (N.wo[i] === 4) { const f = this.St.S.fz.find((q) => q.npc === i); if (f) { f.npc = -1; N.x[i] = f.x; N.z[i] = f.z; } this.aufGehweg(i, b); N.wo[i] = 0; } N.takt[i] = 0.5; }
    }
  }
  aufGehweg(i, b) { this.setzAn(i, b); this.St.warne('ERR-INT-01', 'Low', 'Person sicher auf den Gehweg gesetzt'); }
  // Wegsuche mit drei Versuchen: Suchradius 2, 6, 18 Voxel, danach Teleport zur Haustür (ERR-NPC-02)
  suche(i, zielId) {
    const b = this.St.haus(zielId), N = this.N; N.bus[i] = 0; if (N.akt[i] === AKT.warten) N.akt[i] = 0; if (!b) return false; this.anfragen++;
    const hier = this.St.haus(N.haus[i]), S = this.St.S, z = slotVon(b.key);
    const nah = (rad) => { let best = null, bd = rad; for (let bi = Math.floor(N.x[i] / P) - 1; bi <= N.x[i] / P + 1; bi++) for (let bj = Math.floor(N.z[i] / P) - 1; bj <= N.z[i] / P + 1; bj++) for (let q = 0; q < 4; q++) { const s = slotVon(slotKey(bi, bj, q & 1, q >> 1)), t = tuer(s), d = Math.max(Math.abs(t.x - N.x[i]), Math.abs(t.z - N.z[i])); if (d <= bd && inStadt(s, S.r)) { bd = d; best = s; } } return best; };
    for (const rad of [2, 6, 18]) { const a = hier ? slotVon(hier.key) : nah(rad); const p = a && inStadt(z, S.r) ? fussweg(a, z, S.r, this.St.gesperrt) : null; if (p) { if (!hier) { p[0] = N.x[i]; p[1] = N.z[i]; } N.pf[i] = p; N.pi[i] = 0; N.vers[i] = 0; return true; } N.vers[i]++; }
    this.timeouts++; N.vers[i] = 0; this.St.warne('ERR-NPC-02', 'High', `${nameVon(N.look[i], 0)}: kein Weg, zur Haustür gesetzt`); this.setzAn(i, b); N.pf[i] = [N.x[i], N.z[i], -1]; N.pi[i] = 0; return true;
  }
  gehe(i, zielId, st) {
    const N = this.N; N.st[i] = st; if (N.haus[i] === zielId && N.wo[i] === 1) { N.ziel[i] = -1; return; } if (N.ziel[i] === zielId) return;
    const b = this.St.haus(zielId); if (!b) return; N.ziel[i] = zielId; N.zfl[i] = this.stock(i, b);
    if (N.wo[i] === 1) { const h = this.St.haus(N.haus[i]); if (h && h.lift && N.fl[i] > 0) { N.wo[i] = 2; rufen(h.lift, i, Math.round(N.fl[i]), 0); } else this.raus(i); } else if (N.wo[i] === 0) this.suche(i, zielId);
  }
  stock(i, b) { const st = Math.max(1, ARTEN[b.art].st); return ['laden', 'markt', 'park', 'fabrik', 'lager', 'werk', 'feuer', 'eigen'].includes(b.art) ? 0 : Math.floor(hash(this.N.look[i], b.id) * st); }
  raus(i) {
    const N = this.N, a = this.St.haus(N.haus[i]), b = this.St.haus(N.ziel[i]); if (!a || !b) { N.wo[i] = N.haus[i] >= 0 && a ? 1 : 0; N.ziel[i] = -1; return; }
    if (a === b) { N.wo[i] = 1; N.ziel[i] = -1; this.da(i, a); return; }   // unten angekommen und es sich anders überlegt
    if (this.St.S.t - (a.raus ?? -9) < 0.4) { N.wo[i] = 1; return; } a.raus = this.St.S.t;   // einer nach dem anderen durch die Tür, `tick` versucht es wieder
    this.setzAn(i, a); N.wo[i] = 0; this.suche(i, N.ziel[i]); N.haus[i] = -1;
    const F = this.St.leben.fahrplan(a.key, b.key, N.look[i]);
    if (F) { const z = slotVon(F.key), w = fussweg(slotVon(a.key), z, this.St.S.r, this.St.gesperrt); if (w) { const t = tuer(z), k = hash(N.look[i], 17); w[w.length - 3] = t.x + 1.6 + k * 5; w[w.length - 2] = t.z + (z.pz ? 0.4 : -0.4); N.pf[i] = w; N.pi[i] = 0; N.bus[i] = F.linie; N.hs[i] = F.hs; N.hz[i] = F.hz; return; } }
    const p = N.pf[i]; let l = 0; for (let q = 3; q < p.length; q += 3) l += Math.abs(p[q] - p[q - 3]) + Math.abs(p[q + 1] - p[q - 2]);
    if (l > 95 && this.St.S.fz.length < 70 && hash(N.look[i], 8) < (this.St.S.plan && this.St.S.plan.regeln.bus ? 0.36 : 0.62)) { const f = this.St.verkehr.neu('auto', a.key, b.key, { npc: i, farbe: N.look[i] }); if (f) N.wo[i] = 4; }
  }
  rein(i, b) {
    const N = this.N; N.haus[i] = b.id; N.ziel[i] = -1; N.pf[i] = null; N.fl[i] = 0; N.seit[i] = 0; N.warte[i] = 0;
    if (hatAufzug(b.art) && N.zfl[i] > 0) { if (!b.lift) b.lift = neuerAufzug(); N.wo[i] = 2; rufen(b.lift, i, 0, N.zfl[i]); } else { N.wo[i] = 1; N.fl[i] = ARTEN[b.art].st > 1 ? N.zfl[i] : 0; this.da(i, b); }
  }
  ausgestiegen(i, f) { const N = this.N; N.fl[i] = f; if (N.ziel[i] >= 0 && f === 0) this.raus(i); else { N.wo[i] = 1; const b = this.St.haus(N.haus[i]); if (b) this.da(i, b); } }
  da(i, b) {   // angekommen
    const N = this.N; if (N.st[i] === ST.Commuting) N.st[i] = ST.Working; else if (N.st[i] === ST.GoingHome) N.st[i] = ST.Idle; else if (N.st[i] === ST.Shopping) this.St.kaufe(i, b); N.takt[i] = 1.5 + this.St.zufall() * 2;
  }
  entscheide(i) {
    const N = this.N, S = this.St.S, h = this.stunde(i), Z = this.St; if (N.wo[i] === 5) return;
    if (N.home[i] < 0) { const w = Z.freieWohnung(); if (w) { N.home[i] = w.id; N.st[i] = ST.GoingHome; this.gehe(i, w.id, ST.GoingHome); return; } N.st[i] = ST.Homeless; N.seit[i] += 1; if (N.seit[i] > 240 && N.wo[i] === 0) { this.weg(i); Z.S.weggezogen++; return; } }
    if (N.job[i] < 0) { const j = Z.freierJob(i); if (j) N.job[i] = j.id; }
    const job = N.job[i] >= 0, arbeit = job && h >= 7.5 && h < 16.5, imJob = N.haus[i] === N.job[i] && N.wo[i] === 1;
    if (arbeit) { if (!imJob) return this.gehe(i, N.job[i], ST.Commuting); N.st[i] = h > 12 && h < 12.8 ? ST.Break : ST.Working; return; }
    const heim = N.home[i] >= 0, daheim = heim && N.haus[i] === N.home[i] && N.wo[i] === 1;
    if (h > 21.8 || h < 6.2) { if (heim) { if (daheim) N.st[i] = ST.Sleeping; else this.gehe(i, N.home[i], ST.GoingHome); } return; }
    if (N.seit[i] < 14 && N.wo[i] === 1 && !daheim && !imJob) return;   // kurz bleiben (Park, Laden)
    if (N.hunger[i] < 55 && N.geld[i] > 1500) { const l = Z.ladenFuer(i); if (l) return this.gehe(i, l.id, ST.Shopping); }
    if (N.spass[i] < 45) { const p = Z.parkFuer(i); if (p) return this.gehe(i, p.id, ST.Leisure); }
    if (heim && !daheim) return this.gehe(i, N.home[i], ST.GoingHome);
    if (daheim) N.st[i] = job ? ST.Idle : ST.Unemployed; else if (!heim && N.wo[i] === 0 && !N.pf[i]) { const p = Z.parkFuer(i); if (p) { this.gehe(i, p.id, ST.Leisure); N.st[i] = ST.Homeless; } }
  }
  tick(dt) {
    const N = this.N, S = this.St.S, st = dt / STD, dr = this.dr; dr.length = 0; this.kopf.fill(-1);
    for (let i = 0; i < N.n; i++) if (N.an[i] && N.wo[i] === 0) { dr.push(i); this.mitte(i); const k = zelleVon(this.mx[i], this.mz[i]); this.nach[i] = this.kopf[k]; this.kopf[k] = i; }
    for (let i = 0; i < N.n; i++) {
      if (!N.an[i]) continue; const s = N.st[i], im = N.wo[i] === 1; N.seit[i] += dt;
      N.hunger[i] = Math.max(5, N.hunger[i] - 4.6 * st * (s === ST.Sleeping ? 0.4 : 1)); N.energie[i] = Math.min(100, Math.max(5, N.energie[i] + (s === ST.Sleeping ? 11 : -3.6) * st)); N.spass[i] = Math.min(100, Math.max(5, N.spass[i] + (s === ST.Leisure && im ? 60 : s === ST.Sleeping ? 0 : im && N.haus[i] === N.home[i] ? 5 : -2.4) * st));
      if (im && N.haus[i] === N.home[i] && N.hunger[i] < 35) N.hunger[i] += 30 * st;   // Notvorrat daheim
      if ((N.takt[i] -= dt) <= 0) { N.takt[i] = 2 + (i % 5) * 0.2; this.entscheide(i); if (!N.an[i]) continue; }
      if (N.pause[i] > 0) N.pause[i] -= dt; if (N.eile[i] > 0) N.eile[i] -= dt;
      if (N.akt[i] && N.wo[i] === 0) { if ((N.aktT[i] -= dt) <= 0) { const w = N.akt[i] === AKT.warten; N.akt[i] = 0; N.pause[i] = 25; if (w && N.ziel[i] >= 0) this.suche(i, N.ziel[i]); } }   // steht: redet, guckt, wartet auf den Bus
      else if (N.wo[i] === 0 && N.pf[i]) this.laufe(i, dt, S); else if (N.wo[i] === 1 && N.ziel[i] >= 0) { if (N.ziel[i] === N.haus[i]) N.ziel[i] = -1; else this.raus(i); }
    }
    this.trenne(S); this.trenne(S);
  }
  // Platzbedarf: allein ein Kreis um die Person, mit Hund oder Kind ein größerer Kreis (der Hund läuft rechts voraus, das Kind rechts hinterher)
  mitte(i) { const N = this.N, g = begleitung(N.look[i]) ? 0.12 : 0, d = N.d[i]; this.rad[i] = g ? 0.46 : 0.33; this.mx[i] = N.x[i] - Math.cos(d) * g; this.mz[i] = N.z[i] + Math.sin(d) * g; }
  nachbarn(i, fn) { const x = this.mx[i], z = this.mz[i]; for (let q = 0; q < 9; q++) { const k = zelleVon(x + (q % 3 - 1) * ZG, z + (Math.floor(q / 3) - 1) * ZG); for (let j = this.kopf[k]; j >= 0; j = this.nach[j]) if (j !== i && this.N.wo[j] === 0) fn(j, this.mx[j] - x, this.mz[j] - z); } }
  // Wer hintereinander geht, hält Abstand; wer sich entgegenkommt, geht rechts vorbei; um Stehende geht man herum.
  laufe(i, dt, S) {
    const N = this.N, p = N.pf[i], q = N.pi[i] * 3;
    if (q + 3 >= p.length && N.bus[i] > 0) { N.pf[i] = null; N.akt[i] = AKT.warten; N.aktT[i] = WARTEN; N.d[i] = p[p.length - 2] % P > 16 || (p[p.length - 2] < 0 && ((p[p.length - 2] % P) + P) % P < 40) ? 0 : Math.PI; return; }
    if (q + 3 >= p.length) { const b = this.St.haus(N.ziel[i]); if (b && b.ph === 8) this.rein(i, b); else { N.pf[i] = null; N.ziel[i] = -1; } return; }
    const tx = p[q + 3], tz = p[q + 4], kr = p[q + 5], lx = tx - p[q], lz = tz - p[q + 1], l = Math.hypot(lx, lz), letzte = q + 6 >= p.length;
    if (l < 0.02) { N.pi[i]++; return; }
    const ux = lx / l, uz = lz / l, d = (tx - N.x[i]) * ux + (tz - N.z[i]) * uz, e = (N.x[i] - p[q]) * -uz + (N.z[i] - p[q + 1]) * ux, rot = kr >= 0 && d >= BORD - 0.05 && !fussGruen(kr, S.t), zwei = this.rad[i] > 0.4;
    if (d < (letzte ? 0.25 : 0.55)) { N.pi[i]++; return; }
    let spur = zwei ? 0.34 : kr >= 0 ? 0.3 + hash(N.look[i], 5) * 0.55 : 0.36 + hash(N.look[i], 5) * 0.1, eng = false; const v0 = tempoVon(N.look[i]) * (S.wx.regen > 0.3 ? 1.2 : 1) * (N.eile[i] > 0 ? 1.7 : 1); let v = v0, mit1 = -1;
    if (letzte && d < 1.2) spur *= 0.5;
    if (N.geist[i] > 0) N.geist[i] -= dt; else this.nachbarn(i, (j, x, z) => {
      const f = x * ux + z * uz, s = x * -uz + z * ux, R = this.rad[i] + this.rad[j]; if (f <= 0.05 || f > 2.4) return;
      const mit = N.pf[j] && Math.sin(N.d[j]) * ux + Math.cos(N.d[j]) * uz > 0.5, steht = !N.pf[j] || N.akt[j] > 0 || this.wartet(j, S), lahm = mit && !steht && !rot && tempoVon(N.look[j]) < v0 - 0.6;
      if (!mit || (steht && !rot) || lahm) { if (Math.abs(s) < R + 0.12) spur += (mit || (steht && s > 0) ? -1 : 1) * (R + 0.2 - Math.abs(s)) * Math.min(1, 2.6 - f); }
      if (Math.abs(s) < R * 0.86 && f < R + 0.55) { v = Math.min(v, v0 * Math.max(mit ? 0 : 0.2, (f - R) / 0.55)); if (!mit && f < R + 0.2) eng = true; }
      if (!mit && !steht && kr < 0 && f < 1.7 && N.pause[i] <= 0 && N.pause[j] <= 0 && !N.eile[i] && !N.eile[j]) mit1 = j;
    });
    if (mit1 >= 0 && N.haus[i] < 0 && this.aufWeg(i) && this.aufWeg(mit1)) { const j = mit1; if (hash(N.look[i] + N.look[j], Math.floor(S.t / 60), 23) < 0.22) { const T = 7 + hash(i, j) * 7; for (const [a, b] of [[i, j], [j, i]]) { N.akt[a] = AKT.reden; N.aktT[a] = T; N.mit[a] = b; N.d[a] = Math.atan2(N.x[b] - N.x[a], N.z[b] - N.z[a]); } return; } N.pause[i] = N.pause[j] = 4; }   // Bekannte bleiben stehen und reden
    if (eng) { N.stau[i] += dt; if (N.stau[i] >= 3) { N.stau[i] = 0; N.geist[i] = 1; this.St.warne('ERR-INT-02', 'Medium', 'Gedränge aufgelöst'); } } else N.stau[i] = Math.max(0, N.stau[i] - dt);
    let rand = kr >= 0 ? 1.3 : zwei ? 0.6 : RAND, links = -RAND; if (kr < 0) [links, rand] = this.enge(p[q], p[q + 1], ux, uz, N.x[i], N.z[i], links, rand);
    const w = Math.max(links, Math.min(rand, spur)) - e, quer = Math.max(-2.4 * dt, Math.min(2.4 * dt, w * 6 * dt)), vor = Math.min(v * dt, rot ? Math.max(0, d - BORD) : d);
    N.x[i] += ux * vor - uz * quer; N.z[i] += uz * vor + ux * quer; N.d[i] = Math.atan2(ux, uz); this.mitte(i);
  }
  // An Laternen, Bänken und Eimern wird der Gehweg schmaler: erlaubter seitlicher Bereich [links, rechts] in Laufrichtung
  enge(ax, az, ux, uz, x, z, links, rand) {
    const quer = Math.abs(ux) > 0.5, m = quer ? az : ax, u = m - Math.floor((m + 6) / P) * P, seite = quer ? (u < 16 ? 0 : 1) : u < 16 ? 2 : 3, a = quer ? x : z, s = a - Math.floor((a + 6) / P) * P, vor = quer ? ux : uz, aussen = (quer ? ux : -uz) * (u < 16 ? -1 : 1);   // aussen > 0: der Bordstein ist rechts
    for (const [o, h, innen] of ENG[seite]) { const d = (o - s) * Math.sign(vor); if (d < -h - 0.5 || d > h + 1.2) continue; if (innen === (aussen > 0 ? 1 : 0)) links = Math.max(links, innen ? 0.1 : -0.3); else rand = Math.min(rand, innen ? -0.1 : 0.3); } return [links, rand];
  }
  aufWeg(i) { const N = this.N, p = N.pf[i], q = N.pi[i] * 3; return !!p && q + 5 < p.length && p[q + 5] < 0 && Math.abs(p[q + 3] - N.x[i]) + Math.abs(p[q + 4] - N.z[i]) > 2.5 && Math.abs(p[q] - N.x[i]) + Math.abs(p[q + 1] - N.z[i]) > 2.5; }   // auf dem Gehweg, nicht an Tür, Ecke oder Zebrastreifen
  wartet(i, S) { const N = this.N, p = N.pf[i], q = N.pi[i] * 3; return !!p && q + 5 < p.length && p[q + 5] >= 0 && Math.abs(p[q + 3] - N.x[i]) + Math.abs(p[q + 4] - N.z[i]) > BORD - 0.05 && !fussGruen(p[q + 5], S.t); }
  // Letzte Sicherung: wer sich trotzdem berührt, wird auseinandergeschoben, aber nie auf die Fahrbahn
  trenne(S) {
    const N = this.N; for (const i of this.dr) { if (N.wo[i] !== 0 || N.geist[i] > 0) continue; this.nachbarn(i, (j, x, z) => {
      if (j < i || N.geist[j] > 0) return; const R = this.rad[i] + this.rad[j], d2 = x * x + z * z; if (d2 >= R * R) return; let d = Math.sqrt(d2); if (d < 0.01) { const w = hash(N.look[i], N.look[j]) * 6.283; x = Math.cos(w) * 0.01; z = Math.sin(w) * 0.01; d = 0.01; }
      const k = Math.min(0.12, (R - d) * 0.5) / d; this.schiebe(i, -x * k, -z * k, S); this.schiebe(j, x * k, z * k, S);
    }); }
  }
  schiebe(i, x, z, S) { const N = this.N, a = N.x[i] + x, b = N.z[i] + z, jetzt = flaeche(N.x[i], N.z[i], S.r) === GEHWEG; if (jetzt && flaeche(a, b, S.r) !== GEHWEG) { if (flaeche(a, N.z[i], S.r) === GEHWEG) N.x[i] = a; else if (flaeche(N.x[i], b, S.r) === GEHWEG) N.z[i] = b; } else { N.x[i] = a; N.z[i] = b; } this.mitte(i); }
  zahl() { let a = 0; for (let i = 0; i < this.N.n; i++) a += this.N.an[i]; return a; }
}
