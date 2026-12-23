// Voxel City – Stadtplanung: Gebiete malen, Nachfrage, Wachstum, Zufriedenheit, Strom, Wasser, Dienste, Steuern, Regeln, Stadtränge, Stadtfunk.
// Rechnet nur mit dem Spielstand (S.plan und S.haeuser), kennt keine Grafik und läuft auch in Node. Einmal je Sekunde: sekunde().
import { slotVon, inStadt, hash, kX, kZ, knoten, nachbarn, TOR } from './raster.js';
import { ARTEN, hatAufzug } from './bauplan.js';
import { Geld } from './geld.js';
import { neuerAufzug } from './aufzug.js';
import { nameVon } from './bewohner.js';
import { MUELL_VOLL, LINIENFARBEN } from './stadtleben.js';

export const ZONEN = { W: { n: 'Wohnen', c: [0.3, 0.85, 0.4] }, G: { n: 'Gewerbe', c: [0.3, 0.6, 1] }, I: { n: 'Industrie', c: [1, 0.76, 0.2] } };
export const ZONENPREIS = 60000, NORMAL = 9;   // Cent je Grundstück; üblicher Steuersatz in Prozent
export const RAENGE = [[0, 'Dorf'], [80, 'Großes Dorf'], [130, 'Kleinstadt'], [210, 'Stadt'], [330, 'Große Stadt'], [500, 'Großstadt'], [720, 'Metropole'], [980, 'Weltstadt']];
const RANGGELD = [0, 3000000, 6000000, 12000000, 22000000, 40000000, 70000000, 120000000];
export const REGELN = {
  rauchmelder: { n: 'Rauchmelder-Pflicht', d: 'Es brennt viel seltener.', je: 400 },
  filter: { n: 'Filter für Fabriken', d: 'Halb so viel Schmutz, etwas weniger Industrie.', je: 600 },
  bus: { n: 'Kostenlose Busse', d: 'Weniger Autos, bessere Laune.', je: 900 },
};
const LEITER = { haus: ['mfh', 2, 58], mfh: ['hoch', 4, 66], laden: ['markt', 2, 58], markt: ['buero', 3, 64] };   // wird zu, ab Rang, ab Zufriedenheit
export const zoneVon = (art) => (ARTEN[art].wohn ? 'W' : ['laden', 'markt', 'buero'].includes(art) ? 'G' : ['fabrik', 'lager'].includes(art) ? 'I' : null);
// Dienste mit Reichweite in Voxeln (ein Block mit Straße = 44), nötig ab Rang
export const DIENSTE = { feuer: { n: 'Feuerwehr', r: 120, ab: 1, plus: 5 }, polizei: { n: 'Polizei', r: 110, ab: 2, plus: 8 }, klinik: { n: 'Krankenhaus', r: 130, ab: 3, plus: 8 }, schule: { n: 'Schule', r: 100, ab: 3, plus: 9 }, park: { n: 'Park', r: 62, ab: 0, plus: 12 } };
export const KARTEN = [['zonen', 'Gebiete', 'layers'], ['laune', 'Zufriedenheit', 'user'], ['strom', 'Strom', 'bolt'], ['wasser', 'Wasser', 'tropfen'], ['schmutz', 'Schmutz', 'blast'], ['wert', 'Lage', 'gem'], ['muell', 'Müll', 'box'], ['bus', 'Busse', 'swap'], ['verkehr', 'Verkehr', 'swap'], ['feuer', 'Feuerwehr', 'flame'], ['polizei', 'Polizei', 'bell'], ['klinik', 'Gesundheit', 'plus'], ['schule', 'Schule', 'news'], ['park', 'Parks', 'clover']];
const klemm = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const verbrauch = (b) => { const A = ARTEN[b.art]; return b.ph === 8 && b.zust > 0 && !b.leer ? (A.wohn || 0) + (A.jobs || 0) * 1.5 : 0; };

export class Planung {
  constructor(St) {
    this.St = St; const S = St.S; this.info = new Map(); this.nachfrage = { W: 0, G: 0, I: 0 }; this.netz = { strom: [0, 0], wasser: [0, 0] }; this.laune = 60; this.takt = 0;
    if (!S.plan) { S.plan = { zonen: {}, steuer: { W: NORMAL, G: NORMAL, I: NORMAL }, regeln: {}, rang: 0, verlauf: [], post: [], fest: 0, basis: 0 }; for (const k in S.haeuser) this.uebernimm(S.haeuser[k]); this.frisch = true; }
  }
  get P() { return this.St.S.plan; }
  uebernimm(b) { const z = zoneVon(b.art); if (b.besitz === 'stadt' && z) { b.zone = z; this.P.zonen[b.key] = z; } }
  grundlage() {   // die Nachbarstadt liefert so viel Strom und Wasser, dass es am Anfang gut reicht
    if (this.P.basis) return; let v = 0; for (const b of this.St.idx.values()) v += verbrauch(b); this.P.basis = Math.max(150, Math.round(v * 1.25)); this.rechne(); const p = this.St.pop(); while (this.P.rang < RAENGE.length - 1 && p >= RAENGE[this.P.rang + 1][0]) this.P.rang++;
  }
  // ---------- Befehle ----------
  male(keys, z) {
    const S = this.St.S, P = this.P; if (!Array.isArray(keys) || keys.length > 400 || (z !== null && !ZONEN[z])) return { ok: false, grund: 'InvalidState', text: 'Das geht hier nicht.' };
    const l = [...new Set(keys)].filter((k) => typeof k === 'string' && /^-?\d+:-?\d+:[01][01]$/.test(k) && inStadt(slotVon(k), S.r) && (P.zonen[k] || null) !== z && !(S.haeuser[k] && (S.haeuser[k].besitz === 'du' || !zoneVon(S.haeuser[k].art)))); if (!l.length) return { ok: true, n: 0 };
    const kosten = z ? ZONENPREIS * l.length : 0; if (S.geld < kosten) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' };
    for (const k of l) if (z) P.zonen[k] = z; else delete P.zonen[k]; if (kosten) this.St.buche(-kosten, 'Gebiet: ' + ZONEN[z].n); return { ok: true, n: l.length };
  }
  setzeSteuer(z, v) { if (!ZONEN[z] || !Number.isInteger(v) || v < 0 || v > 20) return { ok: false, grund: 'InvalidState', text: 'Zwischen 0 und 20 Prozent.' }; this.P.steuer[z] = v; this.rechne(); return { ok: true }; }
  setzeRegel(k, an) { if (!REGELN[k]) return { ok: false, grund: 'NotFound', text: 'Diese Regel gibt es nicht.' }; this.P.regeln[k] = !!an; this.rechne(); return { ok: true }; }
  festPreis() { return 300000 + this.St.pop() * 5000; }
  feiere() { const S = this.St.S, p = this.festPreis(); if (this.P.fest > S.t - 180 && this.P.fest) return { ok: false, grund: 'InvalidState', text: 'Das letzte Fest war gerade erst.' }; if (S.geld < p) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' }; this.St.buche(-p, 'Stadtfest'); this.P.fest = S.t; this.rechne(); this.St.melde('fest', { n: 1 }); return { ok: true }; }
  get feiert() { return this.P.fest > 0 && this.St.S.t - this.P.fest < 90; }
  sofortPreis(b) { return Geld.mal(Geld.dollar(ARTEN[b.art].preis), 0.3 * (1 - b.ph / 8)); }
  sofort(b) { if (b.ph >= 8) return { ok: false, grund: 'InvalidState', text: 'Schon fertig.' }; const p = this.sofortPreis(b); if (this.St.S.geld < p) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' }; this.St.buche(-p, 'Schnellbau'); b.pause = null; while (b.ph < 8) this.St.weiter(b, b.ph + 1); return { ok: true, preis: p }; }
  raeumPreis(b) { return b.leer || b.zust <= 0 ? Geld.mal(Geld.dollar(ARTEN[b.art].preis), 0.05) : this.St.wert(b); }
  raeume(b) { if (b.besitz === 'du') return this.St.abreissen(b); if (b.ph < 8) return { ok: false, grund: 'InvalidState', text: 'Hier wird gerade gebaut.' }; const p = this.raeumPreis(b); if (this.St.S.geld < p) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' }; this.St.buche(-p, 'Platz gemacht: ' + ARTEN[b.art].n); delete this.P.zonen[b.key]; this.St.entferne(b, false); return { ok: true, preis: p }; }

  // ---------- Versorgung, Dienste, Zufriedenheit ----------
  rechne() {
    const St = this.St, S = St.S, P = this.P, H = [...St.idx.values()], da = H.filter((b) => b.ph === 8 && b.zust > 0), info = new Map(), rang = P.rang;
    const erz = { strom: P.basis || 1e9, wasser: P.basis || 1e9 }, orte = {}, dreck = []; let leute = 0, sum = 0, arbeitslos = 0, plaetze = 0;
    for (const b of da) { const A = ARTEN[b.art], s = slotVon(b.key); if (A.strom) erz.strom += A.strom; if (A.wasser) erz.wasser += A.wasser; if (DIENSTE[b.art] && !b.feuer) (orte[b.art] = orte[b.art] || []).push(s); if (A.schmutz) dreck.push([s.x0, s.z0, A.schmutz * (P.regeln.filter ? 0.5 : 1)]); }
    const nutz = { strom: 0, wasser: 0 }, N = S.npc, wohnt = new Map(); for (let i = 0; i < N.n; i++) if (N.an[i]) { if (N.job[i] < 0) arbeitslos++; wohnt.set(N.home[i], (wohnt.get(N.home[i]) || 0) + 1); }
    const pop = St.pop(), ohne = pop ? arbeitslos / pop : 0, fest = this.feiert ? 10 : 0;
    da.sort((a, b) => a.id - b.id);   // wer zuerst da war, wird zuerst versorgt
    const halte = S.leben ? S.leben.linien.flatMap((l) => l.halte.map(slotVon)) : [], extra = St.leben ? St.leben.laune : 0, laeden = da.filter((b) => ARTEN[b.art].regal && b.ware > 0).map((b) => slotVon(b.key));
    for (const b of da) {
      const s = slotVon(b.key), A = ARTEN[b.art], v = verbrauch(b), f = { strom: true, wasser: true, grund: null }; for (const k of ['strom', 'wasser']) { nutz[k] += v; f[k] = nutz[k] <= erz[k]; }
      const nahe = (l, r) => { let best = 1e9; for (const q of l || []) best = Math.min(best, Math.hypot(q.x0 - s.x0, q.z0 - s.z0)); return best > r ? 0 : best < r * 0.5 ? 1 : 1 - (best - r * 0.5) / (r * 0.5) * 0.7; };
      f.schmutz = 0; for (const [x, z, m] of dreck) { const d = Math.hypot(x - s.x0, z - s.z0); if (d < 75 && (x !== s.x0 || z !== s.z0)) f.schmutz += m * (1 - d / 75); } f.schmutz = klemm(f.schmutz);
      let g = 62, schlimm = 0; const minus = (n, k) => { g -= n; if (n > schlimm) { schlimm = n; f.grund = k; } };
      for (const k in DIENSTE) { const D = DIENSTE[k], w = nahe(orte[k], D.r); f[k] = w; if (w) g += D.plus * w; else if (rang >= D.ab && k !== 'park') minus(D.plus * 0.8, k); }
      if (!f.strom && v) minus(34, 'strom'); if (!f.wasser && v) minus(30, 'wasser'); if (A.wohn && f.schmutz > 5) minus(f.schmutz * 0.45, 'schmutz');
      const z = zoneVon(b.art), st = z ? P.steuer[z] - NORMAL : 0; if (st > 0) minus(st * 3.2, 'steuer'); else g -= st * 1.6;
      if (A.wohn) { if (ohne > 0.15) minus((ohne - 0.15) * 50, 'arbeit'); if (nahe(laeden, 100)) g += 5; else minus(6, 'laden'); }
      f.muell = b.muell || 0; if (f.muell > MUELL_VOLL) minus((f.muell - MUELL_VOLL) * 0.5, 'muell'); f.bus = nahe(halte, 70); if (f.bus) g += 5 * f.bus;
      if (b.zust < 40) minus(8, 'zustand'); if (b.feuer) minus(25, 'feuer'); if (P.regeln.bus) g += 4; g += fest + extra;
      f.laune = Math.round(klemm(g)); f.wert = klemm(40 + f.park * 22 + f.schule * 14 + f.polizei * 10 + f.klinik * 8 - f.schmutz * 0.6); info.set(b.key, f);
      if (A.wohn) { const n = wohnt.get(b.id) || 0; leute += n; sum += n * f.laune; } plaetze += A.jobs || 0;
    }
    this.info = info; this.netz = { strom: [Math.round(nutz.strom), erz.strom], wasser: [Math.round(nutz.wasser), erz.wasser] }; this.laune = leute ? Math.round(sum / leute) : 60; this.ohneArbeit = ohne;
    // Nachfrage 0 bis 100: Leute wollen Arbeit und gute Laune, Läden wollen Kunden, Betriebe wollen Arbeiter
    const bau = { W: 0, G: 0, I: 0 }; let wohn = 0; for (const b of H) { const z = zoneVon(b.art), A = ARTEN[b.art]; if (!z || b.zust <= 0 || b.leer) continue; bau[z] += A.jobs || 0; if (A.wohn && (b.miete || b.ph < 8)) wohn += A.wohn; }
    const st = (z) => (P.steuer[z] - NORMAL) * 6, frei = Math.max(0, wohn - pop), alleJobs = plaetze;
    this.nachfrage = { W: Math.round(klemm(38 + (alleJobs - pop) * 0.7 + (this.laune - 55) * 0.9 - frei * 1.6 - st('W'))), G: Math.round(klemm((pop * 0.42 + 8 - bau.G) * 5 - st('G'))), I: Math.round(klemm((pop * 0.36 + 8 - bau.I) * 5 - st('I') - (P.regeln.filter ? 8 : 0))) };
    if (pop > 1080) this.nachfrage.W = 0;
  }
  // ---------- Steuern ----------
  steuern() {
    const S = this.St.S, P = this.P, N = S.npc, o = { W: 0, G: 0, I: 0, regeln: 0 }; o.W = Geld.mal(this.St.pop() * 6000, P.steuer.W / NORMAL);
    for (let i = 0; i < N.n; i++) if (N.an[i] && N.job[i] >= 0) { const b = this.St.haus(N.job[i]), z = b && zoneVon(b.art); if (z === 'G' || z === 'I') o[z] += z === 'G' ? 7000 : 8000; }
    for (const z of ['G', 'I']) o[z] = Geld.mal(o[z], P.steuer[z] / NORMAL); for (const k in REGELN) if (P.regeln[k]) o.regeln += REGELN[k].je * this.St.pop(); o.summe = o.W + o.G + o.I; return o;
  }
  bilanz() {   // was in einem Monat ungefähr herauskommt
    const s = this.steuern(); let miete = 0, kosten = s.regeln; for (const b of this.St.idx.values()) if (b.besitz === 'du' && b.ph === 8) { if (b.miete) miete += b.miete.betrag; kosten += Geld.dollar(ARTEN[b.art].unterhalt || 0); } return { ...s, miete, kosten, netto: s.summe + miete - kosten };
  }
  // ---------- Wachstum ----------
  wachse() {
    const St = this.St, S = St.S, P = this.P, bau = [...St.idx.values()].filter((b) => b.ph < 8 && b.zone).length; if (bau >= 4 + P.rang * 2) return;
    const l = Object.entries(this.nachfrage).filter(([, v]) => v > 12).sort((a, b) => b[1] - a[1]);
    for (const [z, v] of l) {
      if (St.zufall() * 100 > v + 25) continue; const frei = []; for (const k in P.zonen) if (P.zonen[k] === z && !S.haeuser[k] && inStadt(slotVon(k), S.r)) frei.push(k); if (!frei.length) continue;
      const key = frei[Math.floor(St.zufall() * frei.length)], art = z === 'W' ? 'haus' : z === 'G' ? 'laden' : this.zaehle('fabrik') > this.zaehle('lager') * 2 ? 'lager' : 'fabrik';
      const b = St.leg(key, art, 'stadt'); b.zone = z; b.phlog = [0]; St.zeichne(key); St.melde('bau', b); return;
    }
  }
  zaehle(art) { let n = 0; for (const b of this.St.idx.values()) if (b.art === art) n++; return n; }
  aufwerten(b, art) {   // Haus wächst sofort in die nächste Größe, die Leute bleiben
    const St = this.St; St.S.wz.verloren += b.ware; b.ware = 0; b.art = art; b.zust = 100; b.schaden = 0; b.gut = 0; if (hatAufzug(art)) { if (!b.lift) b.lift = neuerAufzug(); } if (b.miete) b.miete.betrag = St.mietwert(b); St.zeichne(b.key); St.melde('aufwertung', b);
  }
  entwickle() {
    const St = this.St, S = St.S; let auf = null;
    for (const b of [...St.idx.values()]) {
      if (b.ph < 8 || b.besitz !== 'stadt') continue;
      if (b.zust <= 0 && !b.feuer) { b.ruine = (b.ruine || 0) + 2; if (b.ruine > 40) St.entferne(b, true); continue; }   // Ruinen räumt die Stadt nach einer Weile weg
      if (!b.zone) continue; const f = this.info.get(b.key); if (!f) continue; const g = f.laune;
      if (ARTEN[b.art].wohn) {
        if (b.leer) { if (g > 42) { b.leer = 0; b.schlecht = 0; b.miete = { betrag: St.mietwert(b), kaution: 0, seit: S.t, mahn: 0, fremd: true }; } continue; }
        b.schlecht = g < 26 ? (b.schlecht || 0) + 2 : 0; if (b.schlecht > 50) { b.leer = 1; b.miete = null; St.leute.hausWeg(b.id, b, true); St.melde('verlassen', b); continue; }
      }
      const L = LEITER[b.art]; if (!L || S.plan.rang < L[1] || g < L[2] || !f.strom || !f.wasser || this.nachfrage[b.zone] < 15) { b.gut = 0; continue; } b.gut = (b.gut || 0) + 2; if (b.gut > 30 + hash(b.id, 4) * 60 && (!auf || b.gut > auf.gut)) auf = b;
    }
    if (auf) this.aufwerten(auf, LEITER[auf.art][0]);
  }
  // ---------- Stadtfunk: Bewohner sagen, was wirklich los ist ----------
  funk() {
    const S = this.St.S, N = S.npc, P = this.P; if (!N.n) return; const w = Math.floor(hash(Math.floor(S.t), 7) * N.n); let i = -1; for (let q = 0; q < N.n; q++) { const k = (w + q) % N.n; if (N.an[k] && N.home[k] >= 0) { i = k; break; } } if (i < 0) return;
    const b = this.St.haus(N.home[i]), f = b && this.info.get(b.key); if (!f) return; const T = SPRUECHE[f.laune < 58 && f.grund ? f.grund : this.feiert ? 'fest' : f.park > 0.5 && hash(S.nr, 3) < 0.4 ? 'park' : 'gut'], t = T[Math.floor(hash(Math.floor(S.t), i) * T.length)];
    if (P.post.length && P.post[0].t === t) return; P.post.unshift({ wer: nameVon(N.look[i], 0), t, key: b.key, zeit: Math.floor(S.t), gut: f.laune >= 58 ? 1 : 0 }); if (P.post.length > 12) P.post.pop(); this.St.melde('funk', P.post[0]);
  }
  // ---------- Takt ----------
  sekunde() {
    const St = this.St, S = St.S, P = this.P; this.grundlage(); this.takt++; if (this.takt % 2) this.rechne(); else { this.wachse(); this.entwickle(); }
    if (this.takt % 24 === 0) this.funk();
    if (this.takt % 10 === 0) { P.verlauf.push([St.pop(), Math.round(S.geld / 100), this.laune]); if (P.verlauf.length > 160) P.verlauf = P.verlauf.filter((_, i) => i % 2); }
    const n = P.rang + 1; if (RAENGE[n] && St.pop() >= RAENGE[n][0]) { P.rang = n; St.buche(RANGGELD[n], 'Aufstieg: ' + RAENGE[n][1]); this.rechne(); St.melde('rang', { n, name: RAENGE[n][1], geld: RANGGELD[n] }); }
  }
  // ---------- Farbige Karten: Liste aus [x, z, Breite, Tiefe, Höhe, Farbe, Deckkraft] ----------
  karte(modus, hoehe) {
    const S = this.St.S, l = [], ampel = (v) => (v < 0.5 ? [1, 0.25 + v * 1.2, 0.2] : [1 - (v - 0.5) * 1.5, 0.85, 0.3]);
    if (modus === 'zonen') { for (const k in this.P.zonen) { const s = slotVon(k); if (inStadt(s, S.r)) l.push([s.x0 + 8, s.z0 + 8, 15.4, 15.4, S.haeuser[k] ? 0.5 : 0.2, ZONEN[this.P.zonen[k]].c, 0.5]); } return l; }
    if (modus === 'verkehr') { const r = S.r, K = this.St.verkehr.kanten; for (let i = -r - 1; i <= r; i++) for (let j = -r - 1; j <= r; j++) { const a = knoten(i, j); for (const b of nachbarn(a, r)) { if (b === TOR || b < a) continue; const n = [...(K.get(a * 4096 + b) || []), ...(K.get(b * 4096 + a) || [])], steht = n.filter((f) => f.still > 3 && f.zust === 'fahrt').length, v = klemm(1 - n.length * 0.09 - steht * 0.12, 0, 1), x = (kX(a, r) + kX(b, r)) / 2, z = (kZ(a) + kZ(b)) / 2, q = Math.abs(kX(a, r) - kX(b, r)) > 5; l.push([x, z, q ? 34 : 8, q ? 8 : 34, 0.15, ampel(v), 0.5]); } } return l; }
    if (modus === 'bus') for (const L of S.leben.linien) L.halte.forEach((k) => { const s = slotVon(k); l.push([s.x0 + 8, s.pz ? s.z0 + 20 : s.z0 - 4, 9, 7, 0.4, LINIENFARBEN[L.farbe], 0.8]); });
    for (const [k, f] of this.info) { const s = slotVon(k), v = modus === 'laune' ? f.laune / 100 : modus === 'wert' ? f.wert / 100 : modus === 'schmutz' ? 1 - f.schmutz / 60 : modus === 'muell' ? 1 - f.muell / 90 : typeof f[modus] === 'boolean' ? (f[modus] ? 1 : 0) : f[modus]; l.push([s.x0 + 8, s.z0 + 8, 15.8, 15.8, hoehe(S.haeuser[k]), ampel(klemm(v, 0, 1)), 0.5]); } return l;
  }
}
export const GRUND = { strom: 'Kein Strom', wasser: 'Kein Wasser', feuer: 'Keine Feuerwehr in der Nähe', polizei: 'Keine Polizei in der Nähe', klinik: 'Kein Krankenhaus in der Nähe', schule: 'Keine Schule in der Nähe', schmutz: 'Zu viel Schmutz von Fabriken', steuer: 'Steuern zu hoch', arbeit: 'Zu wenig Arbeit in der Stadt', laden: 'Kein Laden in der Nähe', muell: 'Der Müll wird nicht abgeholt', zustand: 'Das Haus ist alt' };
const SPRUECHE = {
  strom: ['Schon wieder dunkel hier. Wir brauchen mehr Strom!', 'Mein Handy ist leer und der Strom ist weg.'], wasser: ['Aus dem Hahn kommt nichts. Bitte einen Wasserturm!', 'Duschen fällt heute aus. Kein Wasser.'], feuer: ['Wer löscht hier eigentlich, wenn es brennt?', 'Eine Feuerwache in der Nähe wäre gut.'],
  polizei: ['Mein Fahrrad ist weg. Wo ist die Polizei?', 'Nachts ist es mir hier zu unsicher.'], klinik: ['Zum Arzt ist es viel zu weit.', 'Ein Krankenhaus fehlt hier wirklich.'], schule: ['Unsere Kinder haben keine Schule in der Nähe.', 'Eine Schule würde dem Viertel guttun.'],
  muell: ['Vor meiner Tür stapelt sich der Müll!', 'Wann kommt endlich die Müllabfuhr?'], schmutz: ['Der Rauch von der Fabrik zieht direkt in mein Fenster.', 'Industrie neben Wohnhäusern? Keine gute Idee.'], steuer: ['Die Steuern sind viel zu hoch!', 'Vom Lohn bleibt kaum etwas übrig.'], arbeit: ['Ich finde keine Arbeit. Mehr Betriebe, bitte!', 'Halb so viele Jobs wie Leute, das geht nicht gut.'], laden: ['Zum nächsten Laden laufe ich ewig.', 'Hier fehlt ein Laden um die Ecke.'], zustand: ['Bei uns bröckelt der Putz.', 'Das Haus könnte eine Renovierung brauchen.'],
  gut: ['Schön hier. Ich bleibe.', 'Die Stadt wächst ja richtig!', 'Neue Nachbarn, neue Läden. Gefällt mir.', 'Heute lief alles glatt in der Stadt.'], park: ['Mittagspause im Park. Besser geht es nicht.', 'Der Park ist mein Lieblingsplatz.'], fest: ['Was für ein Fest!', 'Das Feuerwerk ist der Hammer!'],
};
