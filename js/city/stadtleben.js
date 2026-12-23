// Voxel City – Stadtleben: Buslinien, Müllabfuhr, Streifen und Diebe, Gespräche und Reaktionen der Leute, Bürgerpost mit Entscheidungen.
// Rechnet nur mit dem Spielstand (S.leben, Häuser, Leute), kennt keine Grafik. Einmal je Sekunde: sekunde(). Vorbild: das Stadtleben von Erzbomber.
import { slotVon, slotKey, inStadt, tuer, fussweg, hash, alleSlots, P } from './raster.js';
import { ARTEN } from './bauplan.js';
import { Geld } from './geld.js';

export const AKT = { nichts: 0, reden: 1, gucken: 2, jubeln: 4, warten: 5 };
export const LINIENFARBEN = [[0.93, 0.26, 0.2], [0.2, 0.55, 0.98], [0.2, 0.78, 0.36], [1, 0.72, 0.12], [0.7, 0.36, 0.95], [0.1, 0.78, 0.8]];
export const WARTEN = 200, JE_DEPOT = 2, HALTE_MAX = 10, MUELL_VOLL = 60, MUELLWAGEN = 3;
const PLAETZE = 24, FUSSWEIT = 80, FAHRSCHEIN = 200;   // Plätze im Bus, so weit läuft man bis zur Haltestelle, Cent je Fahrt
const abstand = (a, b) => { const p = tuer(slotVon(a)), q = tuer(slotVon(b)); return Math.abs(p.x - q.x) + Math.abs(p.z - q.z); };
const wesen = (look) => { const u = hash(look, 77); return u < 0.3 ? 'angst' : u < 0.72 ? 'neugier' : u < 0.88 ? 'cool' : 'grummel'; };

export class Stadtleben {
  constructor(St) { this.St = St; const S = St.S; if (!S.leben) S.leben = { linien: [], nr: 1, frage: null, naechste: S.t + 150, alt: [], bonus: [], dieb: null, fahrgaeste: 0, geleert: 0, gefasst: 0 }; }
  get L() { return this.St.S.leben; }
  haeuser(art) { return [...this.St.idx.values()].filter((b) => b.art === art && b.ph === 8 && b.zust > 0); }
  wagen(typ) { return this.St.S.fz.filter((f) => f.typ === typ); }

  // ---------- Buslinien ----------
  linienFrei() { return this.haeuser('busdepot').length * JE_DEPOT - this.L.linien.length; }
  neueLinie(halte) {
    const r = this.St.S.r; if (!Array.isArray(halte) || halte.length > 40) return { ok: false, grund: 'InvalidState', text: 'Das geht hier nicht.' };
    const l = [...new Set(halte)].filter((k) => typeof k === 'string' && /^-?\d+:-?\d+:[01][01]$/.test(k) && inStadt(slotVon(k), r));
    if (l.length < 2) return { ok: false, grund: 'InvalidState', text: 'Eine Linie braucht mindestens zwei Haltestellen.' }; if (l.length > HALTE_MAX) return { ok: false, grund: 'InvalidState', text: `Höchstens ${HALTE_MAX} Haltestellen.` };
    if (this.linienFrei() < 1) return { ok: false, grund: 'InvalidState', text: this.haeuser('busdepot').length ? 'Dafür brauchst du noch einen Busbahnhof.' : 'Baue zuerst einen Busbahnhof.' };
    const belegt = new Set(this.L.linien.map((q) => q.farbe)); let farbe = 0; while (belegt.has(farbe) && farbe < 5) farbe++; const n = { id: this.L.nr++, halte: l, farbe, gaeste: 0 }; this.L.linien.push(n); this.St.melde('linie', n); return { ok: true, n };
  }
  linieWeg(id) { const i = this.L.linien.findIndex((q) => q.id === id); if (i < 0) return { ok: false, grund: 'NotFound', text: 'Diese Linie gibt es nicht.' }; this.L.linien.splice(i, 1); for (const f of this.wagen('bus')) if (f.linie === id) this.busHeim(f); return { ok: true }; }
  vorschlag() {   // Haltestellen dort, wo viele wohnen oder arbeiten, mit Abstand zueinander, dann im Kreis um die Mitte sortiert
    const schon = this.L.linien.flatMap((q) => q.halte), l = [...this.St.idx.values()].filter((b) => b.ph === 8 && b.zust > 0).map((b) => [b.key, (ARTEN[b.art].wohn || 0) + (ARTEN[b.art].jobs || 0) * 1.4 + (b.art === 'park' ? 8 : 0)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), o = [];
    for (const [k] of l) { if (o.length >= 8) break; if (o.every((q) => abstand(q, k) > 58) && schon.every((q) => abstand(q, k) > 34)) o.push(k); }
    const p = o.map((k) => { const t = tuer(slotVon(k)); return [k, t.x, t.z]; }), mx = p.reduce((a, q) => a + q[1], 0) / (p.length || 1), mz = p.reduce((a, q) => a + q[2], 0) / (p.length || 1); return p.sort((a, b) => Math.atan2(a[2] - mz, a[1] - mx) - Math.atan2(b[2] - mz, b[1] - mx)).map((q) => q[0]);
  }
  fahrplan(a, b, look) {   // lohnt sich der Bus von Haus a nach Haus b? → { linie, hs, hz } oder null
    if (!this.L.linien.length || hash(look, 12) > 0.8) return null; const weit = abstand(a, b); if (weit < 60) return null; let best = null, bw = weit * 0.95;
    for (const l of this.L.linien) { if (!this.St.S.fz.some((f) => f.linie === l.id)) continue; const n = l.halte.length; for (let i = 0; i < n; i++) { const da = abstand(a, l.halte[i]); if (da > FUSSWEIT) continue; for (let j = 0; j < n; j++) { if (i === j) continue; const db = abstand(l.halte[j], b); if (db > FUSSWEIT) continue; const w = da + db + (j - i + n) % n * 5; if (w < bw) { bw = w; best = { linie: l.id, hs: i, hz: j, key: l.halte[i] }; } } } } return best;
  }
  busse() {
    const St = this.St, S = St.S, D = this.haeuser('busdepot');
    this.L.linien.forEach((l, i) => { if (Math.floor(i / JE_DEPOT) >= D.length) return; const da = this.wagen('bus').filter((f) => f.linie === l.id), soll = Math.min(5, 1 + Math.floor(l.halte.length / 2)); if (da.length >= soll || (S.t - (l.los ?? -99) < 14)) return; const d = D[Math.floor(i / JE_DEPOT)], hi = Math.floor(da.length * l.halte.length / soll), f = St.verkehr.neu('bus', d.key, l.halte[hi], { linie: l.id, hi, gaeste: [], farbe: l.farbe, depot: d.key }); if (f) l.los = S.t; });
    // Wer in einem Bus saß, den es nicht mehr gibt, steht wieder auf der Straße
    const N = S.npc, drin = new Set(); for (const f of S.fz) if (f.gaeste) for (const i of f.gaeste) drin.add(i); for (let i = 0; i < N.n; i++) if (N.an[i] && N.wo[i] === 6 && !drin.has(i)) { const b = St.haus(N.ziel[i]) || St.haus(N.home[i]); if (b) St.leute.setzAn(i, b); this.aussteigen(i); }
  }
  aussteigen(i) { const N = this.St.S.npc, z = N.ziel[i]; N.wo[i] = 0; N.bus[i] = 0; N.akt[i] = 0; N.haus[i] = -1; N.pf[i] = null; if (z >= 0) this.St.leute.suche(i, z); }
  busHeim(f) { for (const i of f.gaeste || []) { const N = this.St.S.npc; if (N.wo[i] === 6) { const k = f.ziel !== 'tor' ? f.ziel : f.depot, t = tuer(slotVon(k)); N.x[i] = t.x; N.z[i] = t.z; this.aussteigen(i); } } f.gaeste = []; f.linie = 0; f.ziel = f.depot && this.St.S.haeuser[f.depot] ? f.depot : 'tor'; f.zust = f.zust === 'dock' ? 'raus' : 'fahrt'; f.heim = true; if (!this.St.verkehr.plane(f)) f.ziel = 'tor'; }
  amHalt(f) {   // Türen auf: erst aussteigen, dann einsteigen, dann weiter zur nächsten Haltestelle. true = Bus verschwindet
    const l = this.L.linien.find((q) => q.id === f.linie), S = this.St.S, N = S.npc; if (!l) { if (f.heim) return true; this.busHeim(f); return false; }
    const t = tuer(slotVon(l.halte[f.hi])), bleibt = []; let k = 0; for (const i of f.gaeste) if (N.wo[i] === 6 && N.hz[i] === f.hi) { N.x[i] = t.x - 2.4 + (k++ % 7) * 0.8; N.z[i] = t.z; this.aussteigen(i); } else if (N.wo[i] === 6) bleibt.push(i); f.gaeste = bleibt;
    for (let i = 0; i < N.n && f.gaeste.length < PLAETZE; i++) if (N.an[i] && N.wo[i] === 0 && N.akt[i] === AKT.warten && N.bus[i] === l.id && N.hs[i] === f.hi) { N.wo[i] = 6; N.akt[i] = 0; f.gaeste.push(i); l.gaeste++; this.L.fahrgaeste++; if (!S.plan.regeln.bus) l.geld = (l.geld || 0) + FAHRSCHEIN; }
    f.hi = (f.hi + 1) % l.halte.length; f.ziel = l.halte[f.hi]; f.zust = 'raus'; f.still = 0; if (!this.St.verkehr.plane(f)) this.busHeim(f); return false;
  }

  // ---------- Müllabfuhr ----------
  muell() {
    const St = this.St, S = St.S, rang = S.plan.rang, H = this.haeuser('muellhof'), decke = rang < 2 && !H.length ? 25 : 100, N = S.npc, leute = new Map(); for (let i = 0; i < N.n; i++) if (N.an[i]) leute.set(N.home[i], (leute.get(N.home[i]) || 0) + 1);   // das Dorf nimmt die Nachbarstadt noch mit
    for (const b of St.idx.values()) { if (b.ph !== 8 || b.zust <= 0) continue; const A = ARTEN[b.art], v = (leute.get(b.id) || 0) + (A.jobs && !b.leer ? A.jobs * 0.6 : 0); if (v) b.muell = Math.min(Math.max(decke, b.muell || 0), (b.muell || 0) + 0.055 * Math.sqrt(v)); }
    if (!H.length || S.t % 2 > 1) return; const wagen = this.wagen('muell'), ziele = new Set(wagen.map((f) => f.ziel));
    for (const h of H) { if (wagen.filter((f) => f.wache === h.id).length >= MUELLWAGEN || S.t - (h.los ?? -99) < 9) continue; const z = this.vollstes(h.key, ziele, 22); if (z && St.verkehr.neu('muell', h.key, z, { wache: h.id, stopps: 0, farbe: 2 })) h.los = S.t; }
  }
  vollstes(von, ohne, ab) { let best = null, bw = 0; for (const b of this.St.idx.values()) if ((b.muell || 0) > ab && !ohne.has(b.key)) { const w = b.muell / (25 + abstand(von, b.key)); if (w > bw) { bw = w; best = b.key; } } return best; }
  leere(f) {   // Müllwagen hält: nimmt den ganzen Block und die Häuser gegenüber mit
    if (f.heim) return true; const St = this.St, t = tuer(slotVon(f.ziel)); for (const b of St.idx.values()) if (b.muell > 5) { const q = tuer(slotVon(b.key)); if (Math.abs(q.x - t.x) < 20 && Math.abs(q.z - t.z) < 36) { this.L.geleert += b.muell; b.muell = 0; } }
    St.melde('muell', St.S.haeuser[f.ziel]); f.stopps++; const z = f.stopps < 12 && this.vollstes(f.ziel, new Set(this.wagen('muell').map((q) => q.ziel)), 12), w = St.haus(f.wache); if (!z) f.heim = true; f.ziel = z || (w ? w.key : 'tor'); f.zust = 'raus'; f.still = 0; return !St.verkehr.plane(f);
  }

  // ---------- Polizei: Streife und Ladendiebe ----------
  polizei() {
    const St = this.St, S = St.S, W = this.haeuser('polizei'), alle = [...St.idx.values()].filter((b) => b.ph === 8);
    for (const w of W) if (!this.wagen('polizei').some((f) => f.wache === w.id) && S.t - (w.los ?? -99) > 45) { w.los = S.t; const z = alle[Math.floor(St.zufall() * alle.length)]; if (z && z !== w) St.verkehr.neu('polizei', w.key, z.key, { wache: w.id, streife: 2, polizei: 1 }); }
    if (St.ruhig !== true && !this.L.dieb && S.plan.rang >= 1 && St.zufall() < 0.004) { const l = alle.filter((b) => ARTEN[b.art].regal && b.ware > 4), b = l[Math.floor(St.zufall() * l.length)]; if (b && St.zufall() > ((St.plan.info.get(b.key) || {}).polizei || 0) * 0.7) this.diebstahl(b); }
  }
  diebstahl(b) {
    const St = this.St, S = St.S, l = alleSlots(S.r).filter((k) => abstand(k, b.key) > 90), z = l[Math.floor(St.zufall() * l.length)], w = z && fussweg(slotVon(b.key), slotVon(z), S.r); if (!w || this.L.dieb) return false;
    this.L.dieb = { x: w[0], z: w[1], d: 0, pf: w, pi: 0, t: 0, haus: b.id, look: 9000 + S.nr }; S.einsatz.push({ typ: 'dieb', id: b.id, t: S.t, fz: 0, st: 'offen' }); St.melde('dieb', b); return true;
  }
  jagd(dt) {   // jeder Schritt: der Dieb rennt, ein Streifenwagen in der Nähe hält ihn an
    const D = this.L.dieb, St = this.St, S = St.S; if (!D) return; D.t += dt; const q = D.pi * 3, b = St.haus(D.haus), ende = (gefasst) => {
      this.L.dieb = null; const e = S.einsatz.find((x) => x.typ === 'dieb'); if (e) { const f = S.fz.find((x) => x.id === e.fz); if (f) St.heim(f); S.einsatz = S.einsatz.filter((x) => x !== e); }
      if (gefasst) { this.L.gefasst++; if (b && b.besitz === 'du') St.buche(50000, 'Dieb gefasst'); St.melde('gefasst', b); } else { if (b) { const n = Math.min(b.ware, 6); b.ware -= n; S.wz.verloren += n; } this.bonus(-3, 60, 'dieb'); St.melde('entwischt', b); } };
    if (S.fz.some((f) => f.typ === 'polizei' && Math.hypot(f.x - D.x, f.z - D.z) < 10)) return ende(true); if (D.t > 70) return ende(false);
    const hier = () => { const i = Math.floor((D.x + 6) / P), j = Math.floor((D.z + 6) / P), r = S.r, k = slotKey(Math.max(-r, Math.min(r, i)), Math.max(-r, Math.min(r, j)), D.x - i * P < 16 ? 0 : 1, D.z - j * P < 16 ? 0 : 1); return k; };
    if (Math.floor(D.t / 1.5) !== Math.floor((D.t - dt) / 1.5)) for (const f of S.fz) if (f.typ === 'polizei' && f.einsatz && f.zust !== 'raus') { const alt = f.ziel; f.ziel = hier(); f.zust = 'fahrt'; if (!St.verkehr.plane(f)) f.ziel = alt; }   // der Streifenwagen folgt ihm
    if (q + 3 >= D.pf.length) { const l = alleSlots(S.r), w = fussweg(slotVon(hier()), slotVon(l[Math.floor(St.zufall() * l.length)]), S.r); if (w) { w[0] = D.x; w[1] = D.z; D.pf = w; D.pi = 0; } return; }
    const dx = D.pf[q + 3] - D.x, dz = D.pf[q + 4] - D.z, l = Math.hypot(dx, dz), s = Math.min(l, 5.6 * dt); if (l > 0.01) { D.x += dx / l * s; D.z += dz / l * s; D.d = Math.atan2(dx, dz); } if (l - s < 0.05) D.pi++;
  }

  // ---------- Leute reagieren ----------
  reaktionen() {
    const St = this.St, N = St.S.npc, feuer = [...St.idx.values()].filter((b) => b.feuer > 0).map((b) => { const s = slotVon(b.key); return [s.x0 + 8, s.z0 + 8]; }), D = this.L.dieb;
    for (const i of St.leute.dr) {
      if (N.wo[i] !== 0 || !N.pf[i] || N.akt[i] || N.pause[i] > 0 || !St.leute.aufWeg(i)) continue; const w = wesen(N.look[i]);
      for (const [x, z] of feuer) { const dx = x - N.x[i], dz = z - N.z[i], d = Math.hypot(dx, dz); if (d > 36) continue; if (w === 'angst' || d < 11) { N.eile[i] = 7; N.pause[i] = 12; } else if (w === 'neugier' || w === 'grummel') { N.akt[i] = AKT.gucken; N.aktT[i] = 7 + hash(i, Math.floor(St.S.t)) * 9; N.d[i] = Math.atan2(dx, dz); } break; }
      if (D && !N.akt[i] && w !== 'cool') { const dx = D.x - N.x[i], dz = D.z - N.z[i]; if (dx * dx + dz * dz < 90) { N.akt[i] = AKT.gucken; N.aktT[i] = 3.5; N.d[i] = Math.atan2(dx, dz); } }
      if (St.plan.feiert && !N.akt[i] && hash(i, Math.floor(St.S.t), 5) < 0.12) { N.akt[i] = AKT.jubeln; N.aktT[i] = 5; }
    }
  }
  spruch(i) {   // Was jemand gerade sagt: hängt davon ab, was er tut, wie er ist und was in der Stadt wirklich los ist. null = still
    const S = this.St.S, N = S.npc, Pl = this.St.plan, w = wesen(N.look[i]), T = Math.floor(S.t / 3.2), nimm = (l, k) => l[Math.floor(hash(N.look[i], k, 9) * l.length)], a = N.akt[i];
    if (N.eile[i] > 0) return nimm(REDEN.flucht, T >> 1); if (a === AKT.jubeln) return nimm(REDEN.jubel, T >> 1); if (a === AKT.gucken) return nimm(this.L.dieb ? REDEN.dieb : w === 'grummel' ? REDEN.brandG : REDEN.brand, T >> 1); if (a === AKT.warten) return N.aktT[i] < 70 ? nimm(REDEN.busSpaet, 1) : N.aktT[i] < WARTEN - 8 ? null : nimm(REDEN.bus, 1);
    if (a !== AKT.reden) return null; const j = N.mit[i]; if (((T & 1) === 0) !== (i < j)) return null;   // abwechselnd reden
    const b = this.St.haus(N.home[i]), f = b && Pl.info.get(b.key), k = Math.min(i, j) * 7 + (T >> 2), wx = S.wx, th = hash(k, 3); let l;
    if (f && f.grund && f.laune < 62 && th < 0.55) l = REDEN[f.grund] || REDEN.klage; else if (wx.schnee > 0.3) l = REDEN.schnee; else if (wx.regen > 0.3) l = REDEN.regen; else if (this.L.linien.length && th < 0.25) l = REDEN.busGut; else if (th < 0.45) l = REDEN[w]; else l = N.job[i] >= 0 && th < 0.7 ? REDEN.arbeit2 : REDEN.klatsch;
    return nimm(l, T >> 1);
  }

  // ---------- Bürgerpost: Leute schreiben dem Bürgermeister, jede Antwort hat Folgen ----------
  bonus(v, dauer, n) { this.L.bonus = this.L.bonus.filter((q) => q.n !== n); this.L.bonus.push({ v, bis: this.St.S.t + dauer, n }); }
  get laune() { const t = this.St.S.t; let s = 0; for (const b of this.L.bonus) if (b.bis > t) s += b.v; return s; }
  post() {
    const S = this.St.S, L = this.L; L.bonus = L.bonus.filter((b) => b.bis > S.t); if (L.frage) { if (S.t > L.frage.bis) { L.frage = null; L.naechste = S.t + 90; this.St.melde('frageweg', null); } return; }
    if (S.t < L.naechste || S.plan.rang < 1) return; let l = Object.keys(FRAGEN).filter((k) => !L.alt.includes(k) && FRAGEN[k].wenn(this.St)); if (!l.length) { L.alt = L.alt.slice(-2); l = Object.keys(FRAGEN).filter((k) => !L.alt.includes(k) && FRAGEN[k].wenn(this.St)); } if (!l.length) { L.naechste = S.t + 60; return; }
    const k = l[Math.floor(this.St.zufall() * l.length)]; L.frage = { k, bis: S.t + 150, geld: Math.round((200000 + this.St.pop() * 3500) / 10000) * 10000 }; L.alt.push(k); if (L.alt.length > 7) L.alt.shift(); this.St.melde('frage', L.frage);
  }
  antworte(ja) {
    const L = this.L, S = this.St.S, F = L.frage; if (!F) return { ok: false, grund: 'NotFound', text: 'Die Frage ist schon erledigt.' }; const q = FRAGEN[F.k], a = ja ? q.ja : q.nein, g = Geld.mal(F.geld, a.geld || 0); if (g < 0 && S.geld < -g) return { ok: false, grund: 'InsufficientFunds', text: 'Dafür reicht das Geld nicht.' };
    if (g) this.St.buche(g, q.n); if (a.laune) this.bonus(a.laune, a.dauer || 180, F.k); if (a.tut) a.tut(this.St); L.frage = null; L.naechste = S.t + 130 + this.St.zufall() * 120; this.St.plan.rechne(); return { ok: true, text: a.danach };
  }
  frageBild() { const F = this.L.frage; if (!F) return null; const q = FRAGEN[F.k], teil = (a) => ({ t: a.t, geld: Geld.mal(F.geld, a.geld || 0), laune: a.laune || 0 }); return { k: F.k, wer: q.wer, text: q.text, ja: teil(q.ja), nein: teil(q.nein), rest: Math.max(0, F.bis - this.St.S.t) }; }

  sekunde() { this.busse(); this.muell(); this.polizei(); this.reaktionen(); this.post(); }
  monat() { let s = 0; for (const l of this.L.linien) { s += l.geld || 0; l.geld = 0; } if (s) this.St.buche(s, 'Fahrscheine'); }
}

const FRAGEN = {
  zirkus: { n: 'Zirkus', wer: 'Zirkusdirektorin Colette', text: 'Mein Zirkus möchte eine Woche bei euch auftreten. Dafür brauchen wir etwas Hilfe beim Aufbau.', wenn: () => true, ja: { t: 'Willkommen', geld: -1, laune: 9, dauer: 240, danach: 'Der Zirkus ist da. Alle freuen sich.', tut: (Z) => { Z.plan.P.fest = Z.S.t; Z.melde('fest', { n: 1 }); } }, nein: { t: 'Lieber nicht', laune: -3, dauer: 90, danach: 'Der Zirkus zieht weiter.' } },
  film: { n: 'Filmdreh', wer: 'Regisseur Aydin', text: 'Wir wollen hier einen Actionfilm drehen. Es wird laut, aber wir zahlen gut.', wenn: () => true, ja: { t: 'Dreht los', geld: 2, laune: -5, dauer: 150, danach: 'Kamera läuft! Das Geld ist schon da.' }, nein: { t: 'Zu laut', laune: 3, dauer: 120, danach: 'Die Leute sind froh über die Ruhe.' } },
  fabrik: { n: 'Förderung', wer: 'Unternehmerin Vogel', text: 'Gebt mir einen Zuschuss, dann baue ich hier einen Betrieb auf und stelle Leute ein.', wenn: (Z) => Z.plan.ohneArbeit > 0.08, ja: { t: 'Zuschuss geben', geld: -1.5, laune: 6, dauer: 300, danach: 'Danke! Bald gibt es mehr Arbeit.' }, nein: { t: 'Kein Geld dafür', laune: -4, dauer: 120, danach: 'Sie sucht sich eine andere Stadt.' } },
  putztag: { n: 'Putztag', wer: 'Schulklasse 4b', text: 'Dürfen wir einen Putztag machen? Wir brauchen nur Säcke und Handschuhe.', wenn: (Z) => [...Z.idx.values()].some((b) => b.muell > 30), ja: { t: 'Tolle Idee', geld: -0.4, laune: 6, dauer: 200, danach: 'Die Straßen sind wieder sauber!', tut: (Z) => { for (const b of Z.idx.values()) b.muell = Math.min(b.muell || 0, 8); } }, nein: { t: 'Ein andermal', laune: -2, dauer: 90, danach: 'Die Klasse ist enttäuscht.' } },
  marathon: { n: 'Stadtlauf', wer: 'Laufclub Nord', text: 'Wir planen einen Stadtlauf. Wir brauchen Getränke und ein paar Helfer.', wenn: () => true, ja: { t: 'Mitmachen', geld: -0.7, laune: 7, dauer: 220, danach: 'Alle laufen mit!', tut: (Z) => { const N = Z.S.npc; for (const i of Z.leute.dr) if (N.wo[i] === 0) N.eile[i] = 25; } }, nein: { t: 'Absagen', laune: -2, dauer: 80, danach: 'Der Lauf fällt aus.' } },
  erbe: { n: 'Erbschaft', wer: 'Notar Petersen', text: 'Eine alte Dame hat der Stadt Geld vererbt. Soll es in die Stadtkasse oder in ein Fest für alle?', wenn: () => true, ja: { t: 'Stadtkasse', geld: 1.6, danach: 'Das Geld ist in der Kasse.' }, nein: { t: 'Fest für alle', laune: 10, dauer: 260, danach: 'Die ganze Stadt feiert!', tut: (Z) => { Z.plan.P.fest = Z.S.t; Z.melde('fest', { n: 1 }); } } },
  werbung: { n: 'Werbung', wer: 'Werbefirma Blink', text: 'Wir zahlen, wenn wir überall in der Stadt bunte Werbung aufhängen dürfen.', wenn: () => true, ja: { t: 'Einverstanden', geld: 1.3, laune: -4, dauer: 200, danach: 'Überall blinkt es jetzt.' }, nein: { t: 'Nein danke', laune: 2, dauer: 120, danach: 'Die Stadt bleibt schön.' } },
  katze: { n: 'Tierheim', wer: 'Tierfreundin Mara', text: 'Es gibt so viele Katzen ohne Zuhause. Hilfst du dem Tierheim?', wenn: () => true, ja: { t: 'Klar', geld: -0.5, laune: 5, dauer: 240, danach: 'Die Katzen sagen danke.' }, nein: { t: 'Geht nicht', laune: -3, dauer: 120, danach: 'Mara sucht woanders Hilfe.' } },
  nacht: { n: 'Nachtmarkt', wer: 'Händler am Platz', text: 'Dürfen wir am Abend länger öffnen? Dann kommen mehr Kunden, aber es bleibt länger laut.', wenn: (Z) => Z.plan.zaehle('laden') + Z.plan.zaehle('markt') > 2, ja: { t: 'Länger offen', geld: 1, laune: -2, dauer: 150, danach: 'Der Nachtmarkt läuft gut.' }, nein: { t: 'Nachts ist Ruhe', laune: 3, dauer: 150, danach: 'Alle schlafen gut.' } },
  bahnbus: { n: 'Fahrkarten', wer: 'Schülerrat', text: 'Können Kinder eine Zeit lang umsonst Bus fahren?', wenn: (Z) => Z.S.leben.linien.length > 0, ja: { t: 'Umsonst fahren', geld: -0.6, laune: 7, dauer: 260, danach: 'Die Busse sind voll und alle lachen.' }, nein: { t: 'Alle zahlen', laune: -3, dauer: 120, danach: 'Der Schülerrat ist sauer.' } },
};
const REDEN = {
  flucht: ['Weg hier!', 'Feuer! Lauft!', 'Hilfe!'], brand: ['Oh nein, da brennt es!', 'Ist da noch jemand drin?', 'Wo bleibt die Feuerwehr?'], brandG: ['Das musste ja passieren.', 'Früher hat es nie gebrannt.'], dieb: ['Haltet den Dieb!', 'Der rennt aber schnell!', 'Hey! Stehen bleiben!'], jubel: ['Juhu!', 'Was für ein Fest!', 'So schön!'],
  bus: ['Gleich kommt der Bus.', 'Wann fährt er denn?'], busSpaet: ['Der Bus kommt wieder nicht.', 'Ich warte schon ewig.'], busGut: ['Der Bus hält jetzt gleich bei mir.', 'Seit es Busse gibt, lasse ich das Auto stehen.', 'Im Bus habe ich deine Schwester getroffen.'],
  strom: ['Bei uns ist wieder der Strom weg.', 'Ich habe gestern mit Kerzen gekocht.'], wasser: ['Kommt bei dir Wasser aus dem Hahn?', 'Wir holen das Wasser im Eimer.'], schmutz: ['Riechst du das auch? Die Fabrik!', 'Meine Wäsche ist grau vom Rauch.'], steuer: ['Hast du die Steuern gesehen?', 'Der Bürgermeister wird immer teurer.'], muell: ['Der Müll stapelt sich vor der Tür.', 'Da war eine Ratte. So groß!'], arbeit: ['Ich suche immer noch Arbeit.', 'Wieder eine Absage bekommen.'], polizei: ['Bei uns wurde ein Rad geklaut.', 'Abends gehe ich nicht mehr raus.'], klinik: ['Zum Arzt fahre ich eine Stunde.', 'Wir brauchen ein Krankenhaus.'], schule: ['Die Kinder haben keine Schule hier.', 'Lernen die Kleinen eigentlich nie was?'], laden: ['Zum Einkaufen laufe ich ewig.', 'Ein Laden um die Ecke wäre was.'], feuer: ['Und wenn es mal brennt?', 'Wir haben nicht mal Feuerwehr.'], zustand: ['Bei uns tropft es durchs Dach.', 'Das Haus fällt bald um.'], klage: ['Hier müsste mal was passieren.'],
  schnee: ['Endlich Schnee!', 'Wer räumt eigentlich den Weg?', 'Vorsicht, glatt!'], regen: ['So ein Wetter!', 'Ich habe meinen Schirm vergessen.', 'Komm, stell dich unter.'],
  angst: ['Hast du das auch gehört?', 'Ich gehe lieber schnell heim.', 'Hier fahren die so schnell.'], neugier: ['Was bauen die denn da drüben?', 'Hast du schon das Neueste gehört?', 'Wer ist da neu eingezogen?'], cool: ['Läuft bei mir.', 'Alles entspannt.', 'Wir sehen uns im Park.'], grummel: ['Früher war hier alles Wiese.', 'Immer dieser Lärm.', 'Die Jugend von heute.'],
  arbeit2: ['Mein Chef will schon wieder Überstunden.', 'Heute ging die Arbeit schnell vorbei.', 'Mittag im Park?'], klatsch: ['Schön, dich zu sehen!', 'Und wie geht es den Kindern?', 'Kommst du zum Stadtfest?', 'Dein Hund ist ja groß geworden!', 'Sag mal, stimmt das wirklich?', 'Grüß alle von mir!', 'Das glaubst du nicht!', 'Nein! Wirklich?'],
};
