// Voxel City – Spielkern (ohne Grafik): Grundstücke, Bauphasen, Material, Lieferkette, Immobilien, Kredit, Feuer, Rettung, Wetter, Zeit.
// Alles, was gespeichert wird, liegt in S. Gerechnet wird in festen Schritten von höchstens 0,05 s, auch bei 8-facher Geschwindigkeit.
import { slotVon, slotBei, alleSlots, inStadt, hash, TOR, RMAX, knoten, gibts } from './raster.js';
import { ARTEN, plan, hatAufzug, MATN } from './bauplan.js';
import { MAT } from './material.js';
import { Geld } from './geld.js';
import { Verkehr } from './verkehr.js';
import { Bewohner, neueFelder, ST, TAG, STD, nameVon } from './bewohner.js';
import { neuerAufzug, fahre } from './aufzug.js';
import { Planung } from './planung.js';
import { Stadtleben } from './stadtleben.js';

export const VERSION = '6.1.0', SCHRITT = 0.05, MONAT = 60;   // abgerechnet wird jede Spielminute, nicht erst nach einem ganzen Tag
export const MATP = [1800, 900, 3200, 1400, 2600];   // Cent je Stück
export const WETTERN = { Sunny: 'Sonnig', Overcast: 'Bewölkt', LightRain: 'Nieselregen', HeavyRain: 'Starkregen', Storm: 'Gewitter', Night: 'Nacht', Snow: 'Schnee', Fog: 'Nebel', Windy: 'Windig' };
const ZIEL = {   // Nässe, Regen, Wolken, Schnee, Nebel, Wind
  Sunny: [0, 0, 0.1, 0, 0, 0.18], Overcast: [0, 0, 0.7, 0, 0.12, 0.3], LightRain: [0.6, 0.4, 0.8, 0, 0.15, 0.35], HeavyRain: [1, 1, 1, 0, 0.2, 0.6], Storm: [1, 1, 1, 0, 0.1, 1],
  Snow: [0.25, 0, 0.85, 1, 0.2, 0.3], Fog: [0.2, 0, 0.55, 0, 1, 0.06], Windy: [0, 0, 0.35, 0, 0, 0.85],
};
// Wie oft welches Wetter kommt, je Jahreszeit (Summe 1): Frühling, Sommer, Herbst, Winter
const WETTERPLAN = [
  { Sunny: 0.42, Overcast: 0.18, LightRain: 0.2, Windy: 0.1, HeavyRain: 0.05, Fog: 0.05 }, { Sunny: 0.56, Overcast: 0.14, LightRain: 0.08, Windy: 0.06, HeavyRain: 0.06, Storm: 0.1 },
  { Sunny: 0.26, Overcast: 0.18, LightRain: 0.16, Windy: 0.18, Fog: 0.12, HeavyRain: 0.07, Storm: 0.03 }, { Snow: 0.4, Sunny: 0.28, Overcast: 0.16, Fog: 0.1, Windy: 0.06 },
];
const WX0 = { st: 'Sunny', nass: 0, regen: 0, wolken: 0, schnee: 0, nebel: 0, wind: 0.18, decke: 0, bis: 260 };   // decke = liegender Schnee
export const JAHRTAGE = 2;   // so viele Spieltage dauert eine Jahreszeit
export const AUSBAU = [0, 0, 12000000, 45000000, 130000000];   // Cent für Stadtgröße 2, 3, 4
// Materialanteil je Bauphase
const ANTEIL = { 3: [0.6, 0, 0, 0, 0], 4: [0.4, 0.3, 1, 0.3, 0], 5: [0, 0.7, 0, 0, 1], 6: [0, 0, 0, 0.7, 0] };
export const bedarf = (art, ph) => (ANTEIL[ph] || [0, 0, 0, 0, 0]).map((q, i) => Math.round(ARTEN[art].mat[i] * q));
export const nachfrage = (cent) => { const d = cent / 100; return d <= 25 ? 1 : d >= 90 ? 0 : 1 - (d - 25) / 65; };
export const BAUZEIT = (art) => ARTEN[art].dauer * 0.55;
const brennCache = new Map();
export function brennbar(art, seed) { const k = art + seed; let v = brennCache.get(k); if (v === undefined) { const p = plan(art, seed); let s = 0; for (const m of p.m) s += MAT[m] ? MAT[m].brand : 0; v = p.m.length ? s / p.m.length : 0; brennCache.set(k, v); } return v; }
export const brandSchaden = (rate, brand, dt) => rate * brand * dt;   // 14.6.1

export const ZIELE = [
  ['zone1', 'Male ein Wohngebiet', 'Tippe unten auf „Gebiete“ und wische über freie Grundstücke.', 1000000, (Z) => Object.entries(Z.S.plan.zonen).filter(([k, z]) => z === 'W' && (!Z.S.haeuser[k] || Z.S.haeuser[k].phlog)).length >= 3],
  ['bau1', 'Baue dein erstes Einfamilienhaus', 'Tippe auf ein freies Grundstück.', 1500000, (Z) => Z.meine('haus').length > 0],
  ['miete1', 'Vermiete ein Haus', 'Tippe auf dein Haus und dann auf „Vermieten“.', 1000000, (Z) => Object.values(Z.S.haeuser).some((b) => b.besitz === 'du' && b.miete)],
  ['laden1', 'Eröffne einen Laden', 'Waren kommen am Anfang aus der Nachbarstadt.', 2000000, (Z) => Z.meine('laden').length + Z.meine('markt').length > 0],
  ['kauf1', 'Kaufe ein altes Gebäude', 'Achte auf Schilder „Zu verkaufen“.', 2000000, (Z) => Z.S.stat.gekauft > 0],
  ['reno1', 'Renoviere ein Gebäude auf 100 %', 'Besserer Zustand, mehr Miete.', 1500000, (Z) => Z.S.stat.renoviert > 0],
  ['feuer1', 'Baue eine Feuerwache', 'Sonst kommt Hilfe von weit weg und kostet.', 3000000, (Z) => Z.meine('feuer').length > 0],
  ['kette1', 'Fabrik und Lagerhaus', 'Eigene Waren sind billiger als gekaufte.', 5000000, (Z) => Z.meine('fabrik').length && Z.meine('lager').length],
  ['strom1', 'Baue ein Windrad oder Kraftwerk', 'Wächst die Stadt, reicht der Strom der Nachbarstadt nicht mehr.', 2000000, (Z) => Z.meine('wind').length + Z.meine('kraftwerk').length > 0],
  ['wasser1', 'Baue einen Wasserturm', 'Ohne Wasser ziehen die Leute wieder weg.', 2000000, (Z) => Z.meine('wasserturm').length > 0],
  ['laune70', 'Zufriedenheit auf 70 %', 'Parks, Polizei und Schulen helfen. Tippe auf „Karten“, um zu sehen, wo etwas fehlt.', 3000000, (Z) => Z.pop() > 60 && Z.plan.laune >= 70],
  ['muell1', 'Baue einen Müllhof', 'Ab dem Rang Kleinstadt musst du den Müll selbst abholen lassen.', 2500000, (Z) => Z.meine('muellhof').length > 0],
  ['bus1', 'Eröffne eine Buslinie', 'Baue einen Busbahnhof und tippe ihn an.', 4000000, (Z) => Z.S.leben.fahrgaeste >= 10],
  ['pop50', '60 Einwohner', 'Mehr Wohnungen vermieten.', 5000000, (Z) => Z.pop() >= 60],
  ['stufe2', 'Erweitere die Stadt', 'Im Menü „Stadt“.', 6000000, (Z) => Z.S.r >= 2],
  ['buero1', 'Baue ein Bürohaus mit Aufzug', 'Tippe es an und schau hinein.', 6000000, (Z) => Z.meine('buero').length > 0],
  ['pop150', '150 Einwohner', '', 15000000, (Z) => Z.pop() >= 150],
  ['hoch1', 'Baue ein Hochhaus', 'Ab Stadtgröße 3.', 25000000, (Z) => Z.meine('hoch').length > 0],
  ['pop400', '400 Einwohner', 'Eine echte Großstadt.', 60000000, (Z) => Z.pop() >= 400],
  ['pop1000', '1.000 Einwohner', 'Eine Weltstadt.', 200000000, (Z) => Z.pop() >= 1000],
];

export class Stadt {
  constructor({ seed = 1, melde = null, zeichne = null, S = null, leer = false } = {}) {
    this.melde = melde || (() => {}); this.zeichne = zeichne || (() => {}); this.warnungen = []; this.sperren = new Map(); this.gesperrt = null; this.idx = new Map(); this.rest = 0; this.handicap = null; this.sekunde = 0;
    this.S = S || { v: VERSION, modus: 'SP', seed, rng: seed >>> 0 || 1, nr: 1, t: TAG * 0.31, geld: 25000000, r: 1, haeuser: {}, mat: [120, 120, 40, 90, 45], npc: neueFelder(), fz: [], einsatz: [], wx: { ...WX0 }, kredit: { rest: 0, minus: 0 }, wz: { prod: 0, import: 0, verkauft: 0, verloren: 0 }, auto: { mat: true, miete: true }, ziel: {}, weggezogen: 0, monat: 0, kasse: [], stat: { gebaut: 0, gekauft: 0, renoviert: 0, braende: 0, kunden: 0, best: 0 } };
    this.S.wx = { ...WX0, ...this.S.wx };   // ältere Spielstände kennen Schnee, Nebel und Wind noch nicht
    this.index(); this.verkehr = new Verkehr(this); this.leute = new Bewohner(this); this.plan = new Planung(this); this.leben = new Stadtleben(this); if (!S && !leer) this.start();
  }
  zufall() { let a = (this.S.rng = (this.S.rng + 0x6D2B79F5) >>> 0), t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  index() { this.idx.clear(); for (const k in this.S.haeuser) this.idx.set(this.S.haeuser[k].id, this.S.haeuser[k]); }
  haus(id) { return id >= 0 ? this.idx.get(id) : undefined; }
  warne(err, sev, text) { this.warnungen.push({ err, sev, text, t: this.S.t }); if (this.warnungen.length > 5) this.warnungen.shift(); this.warnZahl = (this.warnZahl || 0) + 1; }
  meine(art) { return Object.values(this.S.haeuser).filter((b) => b.besitz === 'du' && b.ph === 8 && b.zust > 0 && (!art || b.art === art)); }
  pop() { return this.leute.zahl(); }
  buche(cent, was) { this.S.geld = Geld.plus(this.S.geld, cent); if (was) { this.S.kasse.unshift([Math.floor(this.S.t), was, cent]); if (this.S.kasse.length > 30) this.S.kasse.pop(); } }

  // ---------- Neue Stadt ----------
  start() { this.S.r = 1; this.besiedle(alleSlots(1), 0.42); for (let i = 0; i < 26; i++) { const w = this.freieWohnung(); if (w) this.leute.neu(w.id); } }
  besiedle(keys, anteil) {
    const wahl = ['haus', 'haus', 'mfh', 'laden', 'haus', 'deko', 'fabrik', 'mfh', 'haus', 'buero', 'park', 'laden', 'deko', 'lager'];
    const l = keys.filter((k) => !this.S.haeuser[k]).sort((a, b) => hash(slotVon(a).x0, slotVon(a).z0, this.S.seed + 5) - hash(slotVon(b).x0, slotVon(b).z0, this.S.seed + 5)).slice(0, Math.round(keys.length * anteil));
    l.forEach((k, i) => { const art = wahl[i % wahl.length], b = this.leg(k, art, 'stadt'); b.ph = 8; b.zust = 45 + Math.floor(this.zufall() * 50); if (['haus', 'mfh', 'laden', 'deko'].includes(art) && i % 3 === 0) { b.verkauf = true; if (i === 0) b.zust = 45; } if (ARTEN[art].wohn) b.miete = { betrag: Geld.dollar(ARTEN[art].miete), kaution: 0, seit: 0, mahn: 0, fremd: true }; if (ARTEN[art].regal) { b.ware = 20; this.S.wz.import += 20; } this.plan.uebernimm(b); this.zeichne(k); });
  }
  leg(key, art, besitz) { const b = { id: this.S.nr++, key, art, seed: Math.floor(this.zufall() * 1e6), besitz, ph: 0, fort: 0, pause: null, zust: 100, schaden: 0, feuer: 0, ware: 0, preis: 3000, verkauf: false, miete: null, lift: hatAufzug(art) ? neuerAufzug() : null, eigen: null, frist: 0, alt: 0 }; this.S.haeuser[key] = b; this.idx.set(b.id, b); return b; }

  // ---------- Grundstück und Bau (IPlotGrid, IBuildPhaseMachine) ----------
  reserviere(key) { if (this.S.haeuser[key] || !inStadt(slotVon(key), this.S.r)) return null; const b = this.leg(key, 'eigen', 'du'); return { b, gueltig: () => this.S.haeuser[key] === b, frei: () => { if (this.S.haeuser[key] === b) { delete this.S.haeuser[key]; this.idx.delete(b.id); } } }; }
  bauen(key, art) {
    const A = ARTEN[art]; if (!A || A.nurAlt) return { ok: false, grund: 'NotFound', text: 'Dieses Gebäude gibt es nicht.' };
    if ((A.stufe || 1) > this.S.r) return { ok: false, grund: 'InvalidState', text: `Dafür brauchst du Stadtgröße ${A.stufe}.` };
    const kosten = Geld.dollar(A.preis); if (this.S.geld < kosten) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' };
    const h = this.reserviere(key); if (!h) return { ok: false, grund: 'Belegt', text: 'Grundstück belegt' };
    const b = h.b; b.art = art; b.lift = hatAufzug(art) ? neuerAufzug() : null; b.bezahlt = kosten; b.phlog = [0]; this.buche(-kosten, 'Bau: ' + A.n); this.zeichne(key); this.melde('bau', b); return { ok: true, b };
  }
  weiter(b, naechste) {   // nur genau eine Phase weiter
    if (naechste !== b.ph + 1 || b.ph >= 8 || b.pause) return false; b.ph = naechste; b.fort = 0; (b.phlog = b.phlog || []).push(naechste); this.melde('phase', b);
    if (b.ph === 8) { delete b.verbaut; delete b.bestellt; b.zust = 100; b.neu = this.S.t; if (ARTEN[b.art].wohn) { b.frist = 3; if (b.zone) b.miete = { betrag: this.mietwert(b), kaution: 0, seit: this.S.t, mahn: 0, fremd: true }; } if (b.zone && this.zufall() < 0.12) b.verkauf = true; this.S.stat.gebaut++; this.melde('fertig', b); } this.zeichne(b.key); return true;
  }
  bauTick(b, dt) {
    if (b.pause === 'PlayerPaused') return; const need = b.zone ? [0, 0, 0, 0, 0] : bedarf(b.art, b.ph), ges = need.reduce((a, c) => a + c, 0), v = b.verbaut || (b.verbaut = [0, 0, 0, 0, 0]);
    const zeit = BAUZEIT(b.art) * (b.ph < 2 ? 0.4 : 1), f = Math.min(1, b.fort + dt / zeit); let fehlt = false;
    if (ges) { for (let i = 0; i < 5; i++) { const soll = Math.ceil(need[i] * f); if (soll > v[i] && this.S.mat[i] < soll - v[i]) fehlt = true; } if (!fehlt) for (let i = 0; i < 5; i++) { const soll = Math.ceil(need[i] * f); if (soll > v[i]) { this.S.mat[i] -= soll - v[i]; v[i] = soll; } } }
    if (fehlt) { if (b.pause !== 'NoMaterial') { b.pause = 'NoMaterial'; this.melde('pause', b); } if (this.S.auto.mat) { this.nachbestellen(b); b.wartet = (b.wartet || 0) + dt; if (b.wartet > 10) this.eilkauf(b); } return; }
    b.pause = null; b.wartet = 0; const alt = Math.floor(b.fort * 10); b.fort = f;
    if (f >= 1) { b.verbaut = [0, 0, 0, 0, 0]; this.weiter(b, b.ph + 1); } else if (Math.floor(f * 10) !== alt && b.ph >= 2) this.zeichne(b.key);
  }
  abbrechen(b) {   // ERR-BUILD-01: Lieferungen stornieren, 50 % zurück, Grundstück leer
    if (b.ph >= 8) return { ok: false, grund: 'InvalidState', text: 'Schon fertig. Du kannst es abreißen.' }; const zur = Geld.mal(b.bezahlt || 0, 0.5);
    for (const f of this.S.fz) if (f.ziel === b.key && f.last && f.last.mat != null) { this.buche(f.last.wert, 'Lieferung storniert'); f.last = null; f.ziel = 'tor'; f.zust = 'fahrt'; this.verkehr.plane(f); }
    this.buche(zur, 'Bau abgebrochen'); this.entferne(b, true); return { ok: true, zurueck: zur };
  }
  abreissen(b) { if (b.besitz !== 'du') return { ok: false, grund: 'InvalidState', text: 'Das gehört dir nicht.' }; if (b.ph < 8) return this.abbrechen(b); const k = Geld.mal(Geld.dollar(ARTEN[b.art].preis), 0.05); if (this.S.geld < k) return { ok: false, grund: 'InsufficientFunds', text: 'Der Abriss kostet mehr, als du hast.' }; this.buche(-k, 'Abriss: ' + ARTEN[b.art].n); this.entferne(b, false); return { ok: true }; }
  entferne(b, still) {
    this.leute.hausWeg(b.id, b); this.S.wz.verloren += b.ware; this.S.einsatz = this.S.einsatz.filter((e) => { if (e.id !== b.id) return true; const f = this.S.fz.find((q) => q.id === e.fz); if (f) this.heim(f); return false; });
    delete this.S.haeuser[b.key]; this.idx.delete(b.id);
    this.S.fz = this.S.fz.filter((f) => { if (f.ziel !== b.key) return true; if (f.last) this.verloren(f); f.ziel = 'tor'; f.zust = f.zust === 'dock' ? 'raus' : 'fahrt'; f.npc = -1; return this.verkehr.plane(f); });
    if (!still) this.melde('abriss', b); this.zeichne(b.key, b);
  }

  // ---------- Material ----------
  unterwegs(i) { let n = 0; for (const f of this.S.fz) if (f.last && f.last.mat === i) n += f.last.n; return n; }
  nachbestellen(b) { for (let i = 0; i < 5; i++) { let q = 0; for (let p = b.ph; p < 8; p++) q += bedarf(b.art, p)[i]; q -= (b.verbaut || [])[i] || 0; q -= this.S.mat[i] + this.unterwegs(i); if (q > 0) this.bestelle(i, Math.min(80, Math.max(20, q)), b.key); } }
  eilkauf(b) {   // Laster steht im Stau: Was für diese Phase fehlt, kommt nach 10 s per Eilkauf (25 % teurer), damit keine Baustelle hängen bleibt
    const need = bedarf(b.art, b.ph), l = need.map((n, i) => Math.max(0, n - ((b.verbaut || [])[i] || 0) - this.S.mat[i])), p = Geld.mal(l.reduce((a, n, i) => a + n * MATP[i], 0), 1.25); if (this.S.geld < p) return; this.buche(-p, 'Eilkauf Baumaterial'); l.forEach((n, i) => { this.S.mat[i] += n; }); b.wartet = 0;
  }
  bestelle(i, n, key) {
    n = Math.max(1, Math.min(80, Math.floor(n))); const wert = Geld.mal(MATP[i], n); if (!(i in MATP)) return { ok: false, grund: 'NotFound', text: 'Unbekanntes Material.' }; if (this.S.geld < wert) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' };
    const ziel = key || (Object.values(this.S.haeuser).find((b) => b.besitz === 'du' && b.ph < 8) || this.meine()[0] || {}).key;
    if (!ziel) { this.buche(-wert, `${n} × ${MATN[i]}`); this.S.mat[i] += n; return { ok: true, sofort: true }; }   // noch kein eigenes Grundstück: direkt ins Lager
    if (this.S.fz.filter((f) => f.last && f.last.mat != null).length >= 12) return { ok: false, grund: 'InvalidState', text: 'Es sind schon viele Laster unterwegs. Warte kurz.' };
    const f = this.verkehr.neu('lkw', 'tor', ziel, { last: { mat: i, n, wert }, farbe: 3 }); if (!f) return { ok: false, grund: 'InvalidState', text: 'Kein Weg für den Laster.' }; this.buche(-wert, `${n} × ${MATN[i]}`); return { ok: true, f };
  }
  verloren(f) { if (f.last && f.last.ware) this.S.wz.verloren += f.last.ware; if (f.last && f.last.mat != null) this.S.mat[f.last.mat] += f.last.n; f.last = null; if (f.npc >= 0) { const N = this.S.npc; N.wo[f.npc] = 0; N.x[f.npc] = f.x; N.z[f.npc] = f.z; N.pf[f.npc] = null; const z = N.ziel[f.npc]; if (z >= 0) this.leute.suche(f.npc, z); f.npc = -1; } }
  angekommen(f) {   // true = Fahrzeug verschwindet
    const b = this.S.haeuser[f.ziel];
    if (f.ziel === 'tor') { if (f.last) this.verloren(f); return true; }
    if (f.typ === 'bus') return this.leben.amHalt(f); if (f.typ === 'muell') return this.leben.leere(f); if (f.typ === 'polizei' && !f.einsatz) { if (f.heim) return true; if (--f.streife > 0) { const l = Object.keys(this.S.haeuser); f.ziel = l[Math.floor(this.zufall() * l.length)]; f.zust = 'raus'; f.still = 0; if (this.verkehr.plane(f)) return false; } this.heim(f); return false; }
    if (f.heim && b) return true;
    if (f.typ === 'auto') { if (f.npc >= 0) { if (b) { this.S.npc.wo[f.npc] = 0; this.leute.rein(f.npc, b); } f.npc = -1; } return true; }
    if (f.einsatz) return this.amEinsatz(f, b);
    if (f.last && b) { if (f.last.mat != null) { this.S.mat[f.last.mat] += f.last.n; f.last = null; } else { b.ware += f.last.ware; f.last = null; } this.melde('geliefert', b); } else if (f.last) this.verloren(f);
    f.ziel = 'tor'; f.zust = 'raus'; f.still = 0; return !this.verkehr.plane(f);
  }
  // ---------- Lieferkette: Fabrik → Laster → Lager → Laster → Regal → Kunde ----------
  transit() { let n = 0; for (const f of this.S.fz) if (f.last && f.last.ware) n += f.last.ware; return n; }
  bilanz() { let l = 0; for (const b of this.idx.values()) l += b.ware; const w = this.S.wz; return { rein: w.prod + w.import, raus: w.verkauft + w.verloren + l + this.transit() }; }
  anwesend(b) { const N = this.S.npc; let n = 0; for (let i = 0; i < N.n; i++) if (N.job[i] === b.id && N.haus[i] === b.id && (N.wo[i] === 1 || N.wo[i] === 3)) n++; return n; }
  schicke(von, nach, n) { n = Math.min(n, von.ware); if (n < 1) return false; const f = this.verkehr.neu('lkw', von.key, nach.key, { last: { ware: n }, farbe: 1 }); if (!f) return false; von.ware -= n; return true; }
  logistik() {
    const H = Object.values(this.S.haeuser).filter((b) => b.ph === 8 && b.zust > 0 && !b.feuer), kommt = (b) => this.S.fz.reduce((a, f) => a + (f.ziel === b.key && f.last && f.last.ware ? f.last.ware : 0), 0), fab = H.filter((b) => b.art === 'fabrik'), lag = H.filter((b) => b.art === 'lager');
    if (this.S.fz.filter((f) => f.typ === 'lkw').length > 16) return;
    for (const b of H) {
      const A = ARTEN[b.art]; if (!A.regal) continue; const frei = A.regal - b.ware - kommt(b); if (frei < A.regal * 0.45) continue;
      const q = [...lag, ...(lag.length ? [] : fab)].filter((l) => l.ware >= 10 && l.besitz === b.besitz).sort((a, c) => c.ware - a.ware)[0];
      if (q) { this.schicke(q, b, Math.min(30, frei)); continue; }
      if (b.ware + kommt(b) < 8) { const n = Math.min(30, frei), wert = 1200 * n; if (b.besitz === 'du') { if (this.S.geld < wert) continue; this.buche(-wert, 'Waren aus der Nachbarstadt'); } const f = this.verkehr.neu('lkw', 'tor', b.key, { last: { ware: n }, farbe: 2 }); if (f) this.S.wz.import += n; }
    }
    for (const f of fab) if (f.ware >= 20) { const l = lag.filter((x) => x.besitz === f.besitz && x.ware + kommt(x) < 200)[0]; if (l) this.schicke(f, l, 30); }
  }
  ladenFuer(i) { const N = this.S.npc; let best = null, bw = 0; for (const b of this.idx.values()) { if (!ARTEN[b.art].regal || b.ph !== 8 || b.ware < 1 || b.feuer || b.zust <= 0) continue; const q = nachfrage(b.preis); if (q <= 0) continue; const s = slotVon(b.key), w = q * (0.4 + this.zufall()) * (0.3 + hash(N.look[i], b.id, 6) * 1.7) / (90 + Math.abs(s.x0 - N.x[i]) + Math.abs(s.z0 - N.z[i])); if (w > bw) { bw = w; best = b; } } return best && this.zufall() < 0.35 + nachfrage(best.preis) ? best : null; }
  // Jeder hat einen Lieblingsladen und einen Lieblingspark, nicht immer den nächsten: so sind die Straßen und Busse voller
  parkFuer(i) { const N = this.S.npc; let best = null, bd = 260; for (const b of this.idx.values()) if (b.art === 'park' && b.ph === 8) { const s = slotVon(b.key), d = (Math.abs(s.x0 - N.x[i]) + Math.abs(s.z0 - N.z[i]) + 30) * (0.25 + hash(N.look[i], b.id, 7) * 1.5); if (d < bd) { bd = d; best = b; } } return best; }
  kaufe(i, b) {
    const N = this.S.npc; if (!ARTEN[b.art].regal) return; const q = nachfrage(b.preis); let n = Math.min(b.ware, 1 + Math.floor(this.zufall() * 4 * q)); if (q <= 0) n = 0; while (n && N.geld[i] < b.preis * n) n--;
    if (n) { b.ware -= n; this.S.wz.verkauft += n; N.geld[i] -= b.preis * n; N.hunger[i] = Math.min(100, N.hunger[i] + 25 + 15 * n); this.S.stat.kunden++; if (b.besitz === 'du') { this.buche(b.preis * n); b.umsatz = (b.umsatz || 0) + b.preis * n; } this.melde('kasse', b); } else N.hunger[i] = Math.min(100, N.hunger[i] + 12);
  }
  preis(b, cent) { b.preis = Geld.klemm(Math.round(cent), 100, 500000); return { ok: true, preis: b.preis }; }   // 1 bis 5.000 $

  // ---------- Immobilien (IRealEstateService) ----------
  lage(b) { const s = slotVon(b.key); let f = 1; for (const o of this.idx.values()) if ((o.art === 'park' || o.art === 'schule') && o.ph === 8) { const q = slotVon(o.key), d = Math.abs(q.x0 - s.x0) + Math.abs(q.z0 - s.z0); if (d < 70) f += (o.art === 'park' ? 0.08 : 0.12); } return Math.min(1.4, f); }
  wert(b) { return b.ph < 8 ? Geld.mal(b.bezahlt || 0, 0.5) : Geld.mal(Geld.dollar(ARTEN[b.art].preis), (0.3 + 0.7 * b.zust / 100) * this.lage(b)); }
  mietwert(b) { return Geld.mal(Geld.dollar(ARTEN[b.art].miete || 0), (0.4 + 0.6 * b.zust / 100) * this.lage(b)); }
  sperre(key) { const t = this.schritt || 0; if (this.sperren.get(key) >= t) return null; this.sperren.set(key, t + 5); return { frei: () => this.sperren.delete(key) }; }
  kaufen(b) {
    if (!this.sperre('kauf:' + b.key)) return { ok: false, grund: 'Locked', text: 'Kauf läuft schon.' }; if (b.besitz === 'du') return { ok: false, grund: 'AlreadyOwned', text: 'Gehört dir schon.' }; if (!b.verkauf) return { ok: false, grund: 'InvalidState', text: 'Steht nicht zum Verkauf.' };
    const p = this.wert(b); if (this.S.geld < p) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' };
    this.buche(-p, 'Kauf: ' + ARTEN[b.art].n); b.besitz = 'du'; b.verkauf = false; b.zone = null; b.bezahlt = p; this.S.stat.gekauft++; if (b.miete) b.miete.fremd = false; this.melde('gekauft', b); return { ok: true, preis: p };
  }
  renoPreis(b) { return Geld.mal(Geld.dollar(ARTEN[b.art].preis), (100 - b.zust) / 100 * 0.45); }
  renovieren(b) { if (b.besitz !== 'du' || b.ph !== 8) return { ok: false, grund: 'InvalidState', text: 'Geht hier nicht.' }; if (b.feuer) return { ok: false, grund: 'InvalidState', text: 'Es brennt noch.' }; if (b.zust >= 100 || b.reno) return { ok: false, grund: 'InvalidState', text: 'Nichts zu tun.' }; const p = this.renoPreis(b); if (this.S.geld < p) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' }; this.buche(-p, 'Renovierung'); b.reno = true; return { ok: true, preis: p }; }
  vermieten(b) {
    const A = ARTEN[b.art]; if (b.besitz !== 'du' || b.ph !== 8 || !A.wohn) return { ok: false, grund: 'InvalidState', text: 'Hier kann niemand wohnen.' }; if (b.miete) return { ok: false, grund: 'InvalidState', text: 'Ist schon vermietet.' }; if (b.zust < 20 || b.feuer) return { ok: false, grund: 'InvalidState', text: 'In diesem Zustand zieht niemand ein.' };
    const m = this.mietwert(b), kaution = Geld.mal(m, 2); b.miete = { betrag: m, kaution, seit: this.S.t, mahn: 0 }; this.buche(kaution, 'Kaution'); this.buche(m, 'Erste Miete'); this.melde('vermietet', b); return { ok: true, kaution, miete: m };
  }
  raeumen(b) { if (!b.miete || b.besitz !== 'du') return { ok: false, grund: 'InvalidState', text: 'Kein Mieter.' }; const k = b.miete.mahn ? 0 : Math.min(b.miete.kaution, Math.max(0, this.S.geld)); if (k) this.buche(-k, 'Kaution zurück'); b.miete = null; b.frist = 1e9; this.leute.hausWeg(b.id, b, true); this.melde('raeumung', b); return { ok: true }; }
  freieWohnung() { const voll = new Map(), N = this.S.npc; for (let i = 0; i < N.n; i++) if (N.an[i] && N.home[i] >= 0) voll.set(N.home[i], (voll.get(N.home[i]) || 0) + 1); for (const b of this.idx.values()) if (b.ph === 8 && b.miete && !b.feuer && b.zust > 0 && (voll.get(b.id) || 0) < ARTEN[b.art].wohn) return b; return null; }
  freierJob(i) { const voll = new Map(), N = this.S.npc; for (let j = 0; j < N.n; j++) if (N.an[j] && N.job[j] >= 0) voll.set(N.job[j], (voll.get(N.job[j]) || 0) + 1); let best = null, bd = 1e9; for (const b of this.idx.values()) if (b.ph === 8 && b.zust > 0 && ARTEN[b.art].jobs && (voll.get(b.id) || 0) < ARTEN[b.art].jobs) { const s = slotVon(b.key), d = Math.abs(s.x0 - N.x[i]) + Math.abs(s.z0 - N.z[i]) + this.zufall() * 170 - (b.besitz === 'du' ? 40 : 0); if (d < bd) { bd = d; best = b; } } return best; }

  // ---------- Kredit ----------
  vermoegen() { let v = this.S.geld - this.S.kredit.rest; for (const b of this.idx.values()) if (b.besitz === 'du') v += this.wert(b); return v; }
  kreditRahmen() { return Math.max(0, Geld.mal(Math.max(0, this.vermoegen()), 0.6) + 2000000 - this.S.kredit.rest); }
  leihen(cent) { cent = Math.floor(cent); if (!(cent > 0)) return { ok: false, grund: 'InvalidState', text: 'Kein Betrag.' }; if (cent > this.kreditRahmen()) return { ok: false, grund: 'InsufficientFunds', text: 'So viel leiht dir die Bank nicht.' }; this.S.kredit.rest = Geld.plus(this.S.kredit.rest, cent); this.buche(cent, 'Kredit'); return { ok: true }; }
  tilgen(cent) { cent = Math.min(Math.floor(cent), this.S.kredit.rest); if (!(cent > 0)) return { ok: false, grund: 'InvalidState', text: 'Kein Kredit offen.' }; if (this.S.geld < cent) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' }; this.S.kredit.rest -= cent; this.buche(-cent, 'Kredit getilgt'); return { ok: true }; }
  monatsende() {
    const S = this.S; S.monat++; let rein = 0, raus = 0;
    for (const b of [...this.idx.values()]) {
      const A = ARTEN[b.art]; if (b.ph === 8 && !b.reno && A.wohn) b.zust = Math.max(b.zone ? 45 : 5, b.zust - 0.3);
      if (b.miete && !b.miete.fremd && b.besitz === 'du') {   // Miete genau einmal im Monat
        if (b.insolvent || (this.zufall() < 0.006 && S.monat > 5)) { b.miete.mahn++; b.insolvent = b.miete.mahn < 3; this.melde('mahnung', b); if (b.miete.mahn >= 3) { this.raeumen(b); b.frist = 30; b.insolvent = false; } } else { b.miete.mahn = 0; b.miete.betrag = this.mietwert(b); rein += b.miete.betrag; }
      }
      if (b.besitz === 'du' && b.ph === 8 && A.unterhalt) raus += Geld.dollar(A.unterhalt);
    }
    const st = this.plan.steuern(); rein += st.summe; raus += st.regeln;
    this.leben.monat(); if (rein) this.buche(rein, 'Mieten und Steuern'); if (raus) this.buche(-raus, 'Unterhalt');
    if (S.kredit.rest > 0) { const zins = Geld.mal(S.kredit.rest, 0.01), rate = Math.min(S.kredit.rest, Geld.mal(S.kredit.rest, 0.05)); this.buche(-zins, 'Zinsen'); this.buche(-rate, 'Rate'); S.kredit.rest -= rate; }
    if (S.geld < 0) { S.kredit.minus++; this.warne('ERR-ECO-03', 'High', 'Konto im Minus'); this.melde('minus', S.kredit.minus); if (S.kredit.minus >= 2) this.versteigern(); } else S.kredit.minus = 0;
    this.melde('monat', { rein, raus });
  }
  versteigern() { const l = this.meine().sort((a, b) => this.wert(b) - this.wert(a)); if (!l.length) { this.S.geld = Math.max(this.S.geld, 0); this.S.kredit.minus = 0; return null; } const b = l[0], p = Geld.mal(this.wert(b), 0.6); this.buche(p, 'Zwangsversteigerung: ' + ARTEN[b.art].n); b.besitz = 'stadt'; b.verkauf = true; if (b.miete) b.miete.fremd = true; if (this.S.geld >= 0) this.S.kredit.minus = 0; this.melde('versteigert', b); return b; }

  // ---------- Feuer und Rettung ----------
  entzuende(b, staerke = 0.25) { if (!b || b.ph !== 8 || b.feuer || b.zust <= 0 || ARTEN[b.art].frei) return false; b.feuer = staerke; this.S.stat.braende++; this.S.einsatz.push({ typ: 'feuer', id: b.id, t: this.S.t, fz: 0, st: 'offen' }); this.melde('brand', b); return true; }
  notfall(i) { const N = this.S.npc, b = this.haus(N.haus[i]); if (!b || N.wo[i] !== 1) return false; N.wo[i] = 5; this.S.einsatz.push({ typ: 'medizin', id: b.id, npc: i, t: this.S.t, fz: 0, st: 'offen' }); this.melde('notfall', b); return true; }
  dispatch() {   // FIFO: der älteste offene Notruf bekommt das nächste freie Fahrzeug
    for (const typ of ['feuer', 'medizin', 'dieb']) {
      const ft = { feuer: 'feuer', medizin: 'rettung', dieb: 'polizei' }[typ], w = this.meine({ feuer: 'feuer', medizin: 'klinik', dieb: 'polizei' }[typ]), offen = this.S.einsatz.filter((e) => e.typ === typ && e.st === 'offen');
      for (const e of offen) {
        const b = this.haus(e.id); if (!b) { e.st = 'fertig'; continue; } let f = null; const streife = typ === 'dieb' && this.S.fz.find((q) => q.typ === 'polizei' && !q.einsatz && !q.heim && q.zust !== 'dock'); if (streife) { const alt = streife.ziel; streife.ziel = b.key; if (this.verkehr.plane(streife)) { f = streife; f.sirene = f.einsatz = true; f.streife = 0; } else streife.ziel = alt; } const frei = w.filter((x) => !this.S.fz.some((q) => q.typ === ft && q.wache === x.id));
        if (f) ; else if (frei.length) { const s = slotVon(b.key); frei.sort((p, q) => { const a = slotVon(p.key), c = slotVon(q.key); return Math.abs(a.x0 - s.x0) + Math.abs(a.z0 - s.z0) - Math.abs(c.x0 - s.x0) - Math.abs(c.z0 - s.z0); }); f = this.verkehr.neu(ft, frei[0].key, b.key, { sirene: true, einsatz: true, wache: frei[0].id, polizei: ft === 'polizei' ? 1 : 0 }); }
        else if (typ !== 'dieb' && !w.length && this.S.t - e.t > 6 && !this.S.fz.some((q) => q.typ === ft && q.wache === -1)) { f = this.verkehr.neu(ft, 'tor', b.key, { sirene: true, einsatz: true, wache: -1 }); if (f && b.besitz === 'du') this.buche(-200000, 'Hilfe aus der Nachbarstadt'); }
        if (!f) break; e.st = 'unterwegs'; e.fz = f.id; this.melde('sirene', b);
      }
    }
    this.S.einsatz = this.S.einsatz.filter((e) => e.st !== 'fertig');
  }
  heim(f) { f.sirene = false; f.einsatz = null; const w = this.haus(f.wache); f.ziel = w ? w.key : 'tor'; f.zust = 'raus'; f.still = 0; f.heim = true; if (!this.verkehr.plane(f)) f.ziel = 'tor'; }
  amEinsatz(f, b) {
    const e = this.S.einsatz.find((q) => q.fz === f.id); if (!e || !b) { this.heim(f); return false; }
    if (e.typ === 'dieb') { f.t = 0.5; e.da = (e.da || 0) + 1; if (e.da > 20 || !this.S.leben.dieb) { this.S.einsatz = this.S.einsatz.filter((q) => q !== e); this.heim(f); } return false; }
    e.st = 'vorort'; if (e.typ === 'feuer') { f.loescht = b.feuer > 0; if (b.feuer > 0) { b.feuer = Math.max(0, b.feuer - 0.025); f.t = 0.2; return false; } b.schadenAlt = b.schaden; this.zeichne(b.key); this.melde('geloescht', b); }
    else { e.da = (e.da || 0) + 1; if (e.da < 16) { f.t = 0.2; return false; } const N = this.S.npc; if (N.wo[e.npc] === 5) { N.wo[e.npc] = 1; N.energie[e.npc] = 90; } this.melde('gerettet', b); }
    f.loescht = false; e.st = 'fertig'; this.S.einsatz = this.S.einsatz.filter((q) => q !== e); this.heim(f); return false;
  }
  feuerTick(b, dt) {
    const vor = b.schaden, br = brennbar(b.art, b.seed); b.schaden = Math.min(1, b.schaden + brandSchaden(0.022 * (0.4 + b.feuer), br, dt)); const e = this.S.einsatz.find((q) => q.id === b.id && q.typ === 'feuer'); if (!e || e.st !== 'vorort') b.feuer = Math.min(1, b.feuer + 0.012 * dt);
    b.zust = Math.max(0, Math.min(b.zust, 100 * (1 - b.schaden))); if (Math.floor(vor * 8) !== Math.floor(b.schaden * 8)) this.zeichne(b.key);
    if (b.schaden > 0.12 && !b.geraeumt) { b.geraeumt = true; const N = this.S.npc; for (let i = 0; i < N.n; i++) if (N.an[i] && N.haus[i] === b.id && N.wo[i] >= 1 && N.wo[i] <= 3) { this.leute.ausLift(i); N.wo[i] = 0; N.haus[i] = -1; N.pf[i] = null; N.ziel[i] = -1; this.leute.setzAn(i, b); N.x[i] += (i % 9) - 4; N.takt[i] = 8; } }
    if (b.schaden >= 1) { b.feuer = 0; b.zust = 0; this.S.wz.verloren += b.ware; b.ware = 0; this.leute.hausWeg(b.id, b); b.miete = null; this.zeichne(b.key); this.melde('ruine', b); }
    if (!b.feuer) b.geraeumt = false;
  }

  // ---------- Wetter ----------
  wetter(ziel) { if (!ZIEL[ziel]) return false; this.S.wx.st = ziel; this.S.wx.bis = this.S.t + 90 + this.zufall() * 200; this.melde('wetter', ziel); return true; }
  wetterTick(dt) {   // höchstens die Hälfte je Sekunde: jeder Wechsel dauert mindestens 2 s
    const w = this.S.wx, z = ZIEL[w.st], g = (a, b, v) => a + Math.max(-v * dt, Math.min(v * dt, b - a)); w.regen = g(w.regen, z[1], 0.4); w.wolken = g(w.wolken, z[2], 0.3); w.nass = g(w.nass, z[0], z[0] > w.nass ? 0.12 : 0.03);
    const t = this.S.t, boe = 0.8 + 0.13 * Math.sin(t * 0.21) + 0.1 * Math.sin(t * 0.53 + 1); w.schnee = g(w.schnee, z[3], 0.3); w.nebel = g(w.nebel, z[4], 0.1); w.wind = Math.min(1, g(w.wind, z[5] * boe, 0.15));
    w.decke = w.schnee > 0.3 ? g(w.decke, 1, 0.022) : g(w.decke, 0, w.regen > 0.2 ? 0.05 : Math.floor(this.jahr) === 3 ? 0.003 : 0.025);
    if (t > w.bis) { let q = this.zufall(), neu = 'Sunny'; for (const [k, p] of Object.entries(WETTERPLAN[Math.floor(this.jahr)])) { neu = k; if ((q -= p) < 0) break; } this.wetter(neu); }
  }
  get jahr() { return (this.S.t / TAG / JAHRTAGE + (this.S.wx.versatz || 0)) % 4; }   // 0 Frühling, 1 Sommer, 2 Herbst, 3 Winter
  get windRichtung() { const t = this.S.t; return 0.8 + 0.7 * Math.sin(t * 0.004) + 0.3 * Math.sin(t * 0.013); }   // Bogenmaß, wohin der Wind weht
  get stunde() { return (this.S.t % TAG) / STD; } get tag() { return Math.floor(this.S.t / TAG) + 1; }
  get nacht() { const h = this.stunde; return h < 5 || h > 21 ? 1 : h < 7 ? (7 - h) / 2 : h > 19 ? (h - 19) / 2 : 0; }
  get wetterLage() { return this.nacht > 0.8 && this.S.wx.st === 'Sunny' ? 'Night' : this.S.wx.st; }

  // ---------- Ausbau ----------
  erweitern() { const S = this.S, n = S.r + 1; if (n > RMAX) return { ok: false, grund: 'InvalidState', text: 'Größer geht die Stadt im Moment nicht.' }; const p = AUSBAU[n]; if (S.geld < p) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' }; this.buche(-p, 'Stadt erweitert'); const alt = new Set(alleSlots(S.r)); S.r = n; this.verkehr.umplanen(); this.besiedle(alleSlots(n).filter((k) => !alt.has(k)), 0.14); this.melde('erweitert', n); return { ok: true }; }

  // ---------- Eigenbau ----------
  voxel(b, x, y, z, m) { if (b.besitz !== 'du' || b.art !== 'eigen' || b.ph !== 8) return { ok: false, grund: 'InvalidState', text: 'Das geht nur auf deinem Eigenbau-Grundstück.' }; if (x < 0 || z < 0 || x > 15 || z > 15 || y < 0 || y >= 60 || !(m in MAT)) return { ok: false, grund: 'InvalidState', text: 'Außerhalb des Grundstücks.' }; if (!b.eigen) b.eigen = new Map(); const i = x + z * 16 + (y + 3) * 256; if (m) b.eigen.set(i, m); else b.eigen.delete(i); this.zeichne(b.key); return { ok: true }; }

  // ---------- Takt ----------
  tick(dt) { this.rest += dt; let n = 0; while (this.rest >= SCHRITT - 1e-9 && n < 40) { this.schrittTick(SCHRITT); this.rest -= SCHRITT; n++; } if (n === 40) this.rest = 0; return n; }
  schrittTick(dt) {
    const S = this.S, monat = Math.floor(S.t / MONAT); S.t += dt; this.schritt = (this.schritt || 0) + 1; this.wetterTick(dt);
    for (const b of this.idx.values()) {
      if (b.ph < 8) { this.bauTick(b, dt); continue; }
      if (b.lift && (b.lift.warte.length || b.lift.drin.length || b.lift.tuer > 0)) fahre(b.lift, dt, (i, f) => this.leute.ausgestiegen(i, f), (i) => { S.npc.wo[i] = 3; });
      if (b.feuer) this.feuerTick(b, dt);
      if (b.reno) { b.zust = Math.min(100, b.zust + 4 * dt); if (b.zust >= 100) { b.reno = false; b.schaden = 0; S.stat.renoviert++; this.zeichne(b.key); this.melde('renoviert', b); } }
    }
    this.verkehr.tick(dt); this.leute.tick(dt); this.leben.jagd(dt); this.sekunde += dt; if (this.sekunde >= 1) { this.sekunde -= 1; this.sekundenTick(); }
    if (Math.floor(S.t / MONAT) !== monat) this.monatsende();
  }
  sekundenTick() {
    const S = this.S, h = this.stunde; this.dispatch(); this.plan.sekunde(); this.leben.sekunde();
    for (const b of this.idx.values()) {
      if (b.ph !== 8 || b.zust <= 0) continue; const A = ARTEN[b.art];
      if (b.besitz === 'du' && A.wohn && !b.miete && S.auto.miete && b.zust >= 20 && !b.feuer) { b.frist -= 1; if (b.frist <= 0) this.vermieten(b); }
      if (A.jobs && (b.art === 'fabrik' || b.art === 'werk' || A.ertrag)) {
        const n = this.anwesend(b); b.dienst = n;
        if (b.art === 'fabrik') { b.alt += n * 0.022; while (b.alt >= 1) { b.alt -= 1; if (b.ware < 80) { b.ware++; S.wz.prod++; if (b.besitz === 'du') this.buche(-400); } } }
        else if (b.art === 'werk') { b.alt += n * 0.03; if (b.alt >= 1) { b.alt -= 1; if (b.besitz === 'du') { let k = 0; for (let i = 1; i < 5; i++) if (S.mat[i] < S.mat[k]) k = i; if (S.mat[k] < 400) S.mat[k] += 2; } } }
        else if (b.besitz === 'du' && n) this.buche(Math.round(n * A.ertrag * 100 / 200)); if (n) b.umsatz = b.umsatz || 0;
      }
    }
    const N = S.npc; for (let i = 0; i < N.n; i++) if (N.an[i] && N.st[i] === ST.Working && N.wo[i] === 1) N.geld[i] = Math.min(5e8, N.geld[i] + 260);
    if (Math.floor(S.t) % 3 === 0) this.logistik();
    if (Math.floor(S.t) % 2 === 0 || this.pop() > 60) { const w = this.freieWohnung(); if (w && this.pop() < 1100) { const i = this.leute.neu(w.id); if (i >= 0) { N.fl[i] = 0; N.wo[i] = 4; N.ziel[i] = w.id; N.haus[i] = -1; N.st[i] = ST.GoingHome; if (S.fz.length > 40 || !this.verkehr.neu('auto', 'tor', w.key, { npc: i, farbe: i })) { N.wo[i] = 1; N.haus[i] = w.id; N.ziel[i] = -1; } } } }
    if (S.fz.length < Math.min(34, 6 + this.pop() / 14) * (S.plan.regeln.bus ? 0.6 : 1) && h > 5.5 && h < 23) { const l = [...this.idx.values()].filter((b) => b.ph === 8); if (l.length > 1) { const a = l[Math.floor(this.zufall() * l.length)], b = l[Math.floor(this.zufall() * l.length)]; if (a !== b) this.verkehr.neu('auto', this.zufall() < 0.3 ? 'tor' : a.key, this.zufall() < 0.25 ? 'tor' : b.key, { npc: -1, farbe: S.nr }); } }
    if (this.ruhig !== true) {
      if (S.t > TAG * 0.9 && this.zufall() < 0.0014 * (S.wx.nass > 0.5 ? 0.3 : 1) * (S.plan.regeln.rauchmelder ? 0.25 : 1) && !S.einsatz.some((e) => e.typ === 'feuer')) { const l = [...this.idx.values()].filter((b) => b.ph === 8 && b.zust > 0 && !ARTEN[b.art].frei && !b.feuer); if (l.length) this.entzuende(l[Math.floor(this.zufall() * l.length)]); }
      if (this.zufall() < 0.0012 && N.n) this.notfall(Math.floor(this.zufall() * N.n));
    }
    S.stat.best = Math.max(S.stat.best, this.vermoegen());
    for (const z of ZIELE) if (!S.ziel[z[0]] && z[4](this)) { S.ziel[z[0]] = 1; this.buche(z[3], 'Ziel: ' + z[1]); this.melde('ziel', z); break; }
  }
}
export { ST, TAG, STD, nameVon, slotBei, TOR, knoten, gibts };
