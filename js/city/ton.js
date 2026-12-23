// Voxel City – Mischpult (IAudioService): spielt die berechneten Klänge aus klang.js und die Stücke aus musik.js ab.
// Busse: Master, Sfx, Music, Ambience, Ui. Räumlich: links/rechts, Entfernung, Dämpfung. Klänge entstehen im Hintergrund-Faden und werden bei Bedarf geholt.
// Stimmen kommen aus einem festen Vorrat (kein ständiges Anlegen von Reglern). Musik wechselt mit mindestens 2 s Überblendung.
import { KATALOG, baue, rate, wuerfel, SR } from './klang.js';
import { STUECKE, LAGEN, baueTeil } from './musik.js';
const STIMMEN = 32, SPEICHER = 26e6, ZUERST = ['klick', 'waehlen', 'auf', 'zu', 'ja', 'nein', 'kauf', 'platzieren', 'hinweis', 'warnung', 'ziel', 'stadtS', 'autoS'];
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));

export class Ton {
  constructor() {
    this.an = true; this.ctx = null; this.laut = { Master: 0.8, Sfx: 0.8, Music: 0.6, Ambience: 0.7, Ui: 0.7 }; this.zuletzt = {}; this.lager = new Map(); this.bytes = 0; this.wunsch = new Map(); this.letzteNr = {}; this.stimmen = []; this.schleifen = new Map(); this.lage = null; this.spur = null; this.teilNr = 0; this.offen = new Map(); this.runde = {}; this.stand = {}; this.ohr = { x: 0, z: 0, d: 100, yaw: 0 }; this.duck = {}; this.gespielt = 0; this.r = wuerfel((Math.random() * 1e9) | 0); this.worker = null; this.zu = false;
  }
  // ---------- Start (Browser erlauben Ton erst nach einer Berührung) ----------
  starte() {
    if (this.zu || !this.an) return; const alt = this.ctx; if (alt) { if (alt.state !== 'running' && alt.state !== 'closed') alt.resume().catch(() => {}); return; }   // iPhone: auch nach Anruf („interrupted“) wieder an
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; let c; try { c = this.ctx = new A({ latencyHint: 'interactive' }); } catch (e) { return; }
    if (c.state !== 'running') c.resume().catch(() => {}); const g = (v = 1) => { const n = c.createGain(); n.gain.value = v; return n; }, b = this.bus = {};
    b.Master = g(this.laut.Master); const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.knee.value = 10; k.ratio.value = 5; k.attack.value = 0.004; k.release.value = 0.22; b.Master.connect(k).connect(c.destination);
    this.duckG = {}; for (const n of ['Sfx', 'Music', 'Ambience', 'Ui']) { b[n] = g(this.laut[n]); this.duckG[n] = g(1); b[n].connect(this.duckG[n]).connect(b.Master); }
    this.aussen = c.createBiquadFilter(); this.aussen.type = 'lowpass'; this.aussen.frequency.value = 18000; this.aussen.connect(b.Ambience); this.aussenSfx = c.createBiquadFilter(); this.aussenSfx.type = 'lowpass'; this.aussenSfx.frequency.value = 18000; this.aussenSfx.connect(b.Sfx);   // im Haus klingt die Straße dumpf
    const ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.3), c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate; l += ((this.r() * 2 - 1) - l) * (0.5 * Math.exp(-t * 2) + 0.08); d[i] = l * Math.exp(-t * 4.6) * (t < 0.012 ? 0 : 1); } } const hall = c.createConvolver(); hall.buffer = ir; this.hall = g(0.3); this.hall.connect(hall).connect(this.aussenSfx);   // Echo zwischen den Häusern
    for (let i = 0; i < STIMMEN; i++) { const s = { g: g(0), f: c.createBiquadFilter(), h: g(0), p: c.createStereoPanner ? c.createStereoPanner() : null, q: null, ende: 0, laut: 0, bus: null }; s.f.type = 'lowpass'; s.f.connect(s.g); s.aus = s.p || s.g; if (s.p) s.g.connect(s.p); s.g.connect(s.h).connect(this.hall); this.stimmen.push(s); }
    if (!this.worker) try { const w = this.worker = new Worker(new URL('./klang-worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => this.fertig(e.data); w.onerror = () => { this.worker = null; const l = [...this.wunsch.keys()]; this.wunsch.clear(); for (const s of l) { const [id, nr] = s.split(':'); this.hole(id, +nr); } for (const q of this.offen.values()) this.rechneHier(q); }; } catch (e) { this.worker = null; }
    for (const id of ZUERST) for (let i = 0; i < KATALOG[id].n; i++) this.hole(id, i); const l = this.lage; this.lage = null; if (l) this.musik(l);
  }
  schalte(an) { this.an = an; if (!an) { if (this.ctx) this.ctx.suspend().catch(() => {}); } else this.starte(); }
  pegel(b, v) { this.laut[b] = klemm(v, 0, 1); if (this.ctx) this.bus[b].gain.setTargetAtTime(this.laut[b], this.ctx.currentTime, 0.05); }
  ducke(b, f, ms = 200, halt = 3) { if (!this.ctx) return; const g = this.duckG[b].gain, t = this.ctx.currentTime, s = Math.min(200, ms) / 1000; if (this.duck[b] > t && f > this.duckF) return; this.duck[b] = t + s + halt; this.duckF = f; g.cancelScheduledValues(t); g.setTargetAtTime(f, t, s / 4); g.setTargetAtTime(1, t + s + halt, 0.7); }
  // ---------- Klänge holen ----------
  hole(id, nr) {
    const s = id + ':' + nr, l = this.lager.get(s); if (l) { l.t = this.ctx.currentTime; return l.b; } if (this.wunsch.has(s)) return null; this.wunsch.set(s, this.ctx.currentTime);
    if (this.worker) this.worker.postMessage({ typ: 'klang', id, nr }); else setTimeout(() => { if (this.ctx) this.fertig({ typ: 'klang', id, nr, x: baue(id, nr), sr: rate(id) }); }, 0); return null;
  }
  fertig(m) {
    const c = this.ctx; if (!c || this.zu) return; if (m.typ === 'fehler') { console.error('Klang', m.id || m.nr, m.text); return; }
    if (m.typ === 'teil') { const q = this.offen.get(m.nr); this.offen.delete(m.nr); if (q && q.spur === this.spur) { const b = c.createBuffer(2, m.l.length, m.sr); b.getChannelData(0).set(m.l); b.getChannelData(1).set(m.r); q.spur.bereit = { b, sek: m.sek, letzte: m.letzte }; q.spur.wartet = false; this.plane(); } return; }
    const s = m.id + ':' + m.nr, b = c.createBuffer(1, m.x.length, m.sr); b.getChannelData(0).set(m.x); this.lager.set(s, { b, t: c.currentTime }); this.wunsch.delete(s); this.bytes += m.x.byteLength;
    if (this.bytes > SPEICHER) { const l = [...this.lager].filter(([k]) => !this.schleifen.has(k.split(':')[0]) && k !== s && !ZUERST.includes(k.split(':')[0])).sort((p, q) => p[1].t - q[1].t); for (const [k, v] of l) { if (this.bytes < SPEICHER * 0.8) break; this.lager.delete(k); this.bytes -= v.b.length * 4; } }   // lange nicht Gehörtes vergessen
    const w = this.warte; if (w && w[m.id] && w[m.id].t > c.currentTime - 0.35) { const a = w[m.id]; delete w[m.id]; this.spiele(m.id, m.nr, a.o); }
  }
  // ---------- Einzelne Geräusche ----------
  /** Klang ohne Ort (Knöpfe, Meldungen). abst = kürzester Abstand zum selben Klang in s */
  sfx(id, laut = 1, bus = 'Sfx', abst = 0.06) { return this.los(id, { laut, bus, pan: 0, hz: 18000, hall: bus === 'Ui' ? 0 : 0.1 }, abst); }
  /** Klang an einem Ort der Stadt. weit = Hörweite in Voxeln */
  ort(id, x, z, laut = 1, { weit = 60, abst = 0.08, rate: ra = 1, bus = 'Sfx', innen = false } = {}) { const o = this.raum(x, z, weit); if (!o || o.v * laut < 0.02) return false; return this.los(id, { laut: laut * o.v, bus, pan: o.pan, hz: o.hz, hall: o.hall, rate: ra, aussen: !innen }, abst); }
  raum(x, z, weit = 60) { const O = this.ohr, dx = x - O.x, dz = z - O.z, h = O.d * 0.55, D = Math.hypot(dx, dz, h); if (D > weit * 4.5) return null; const re = dx * Math.cos(O.yaw) - dz * Math.sin(O.yaw), q = D / weit; return { v: 1 / (1 + q * q * 1.6) * klemm((4.5 - q) / 1.5, 0, 1), pan: klemm(re / (h + 16) * 0.75, -0.9, 0.9), hz: 700 + 16000 * Math.exp(-D / (weit * 1.5)), hall: 0.12 + 0.5 * klemm(q / 2, 0, 1), D }; }
  los(id, o, abst) {
    const c = this.ctx, K = KATALOG[id]; if (!c || !this.an || !K || c.state !== 'running' || o.laut < 0.015) return false; const t = c.currentTime; if (t - (this.zuletzt[id] ?? -99) < abst) return false; this.zuletzt[id] = t;
    let nr = Math.floor(this.r() * K.n); if (K.n > 1 && nr === this.letzteNr[id]) nr = (nr + 1) % K.n; this.letzteNr[id] = nr;   // nie zweimal dieselbe Fassung
    if (!this.hole(id, nr)) { let da = -1; for (let i = 0; i < K.n; i++) if (this.lager.has(id + ':' + i)) da = i; if (da < 0) { (this.warte || (this.warte = {}))[id] = { t, o }; return true; } nr = da; } return this.spiele(id, nr, o);
  }
  spiele(id, nr, o) {
    const c = this.ctx, l = this.lager.get(id + ':' + nr), t = c.currentTime; if (!l) return false; let s = null, w = 1e9; for (const q of this.stimmen) { if (q.ende <= t) { s = q; break; } if (q.laut < w) { w = q.laut; s = q; } } if (s.ende > t) { if (s.laut > o.laut) return false; try { s.q.stop(); } catch (e) { /* schon zu Ende */ } }
    if (s.q) s.q.disconnect(); const q = s.q = c.createBufferSource(), ra = (o.rate || 1) * (K1.has(id) ? 1 : 0.95 + this.r() * 0.1), ziel = o.bus === 'Ui' ? this.bus.Ui : o.bus === 'Ambience' ? (o.aussen ? this.aussen : this.bus.Ambience) : o.aussen ? this.aussenSfx : this.bus.Sfx; q.buffer = l.b; q.playbackRate.value = ra; q.connect(s.f);
    if (s.bus !== ziel) { if (s.bus) s.aus.disconnect(); if (!s.p) s.g.connect(s.h); s.aus.connect(ziel); s.bus = ziel; } for (const [p, v] of [[s.g.gain, o.laut], [s.f.frequency, Math.min(o.hz, c.sampleRate * 0.45)], [s.h.gain, o.hall || 0], ...(s.p ? [[s.p.pan, o.pan]] : [])]) { p.cancelScheduledValues(t); p.setValueAtTime(v, t); }
    q.start(t); s.ende = t + l.b.duration / ra + 0.02; s.laut = o.laut; this.gespielt++; return true;
  }
  // ---------- Dauerklänge ----------
  /** Schleife einblenden oder nachführen. name darf mehrfach vorkommen (Motor 1, Motor 2 …); laut 0 blendet aus und gibt sie nach 2 s frei. */
  dauer(name, id, laut, { pan = 0, hz = 18000, rate: ra = 1, bus = 'Ambience', weich = 0.4, innen = false } = {}) {
    const c = this.ctx; if (!c) return; let s = this.schleifen.get(name); const t = c.currentTime; if (s && s.id !== id) { this.loese(name, 0.12); s = null; }
    if (laut < 0.004) { if (s) { s.g.gain.setTargetAtTime(0, t, weich); if (!s.still) s.still = t; else if (t - s.still > 2 + weich * 4) this.loese(name, 0.05); } return; }
    if (!s) { const b = this.hole(id, 0); if (!b) return; s = { id, q: c.createBufferSource(), g: c.createGain(), f: c.createBiquadFilter(), p: c.createStereoPanner ? c.createStereoPanner() : null }; s.q.buffer = b; s.q.loop = true; s.f.type = 'lowpass'; s.f.frequency.value = Math.min(hz, c.sampleRate * 0.45); s.g.gain.value = 0; s.q.playbackRate.value = ra; s.q.connect(s.f).connect(s.g); const z = bus === 'Sfx' ? (innen ? this.bus.Sfx : this.aussenSfx) : innen ? this.bus.Ambience : this.aussen; if (s.p) { s.p.pan.value = pan; s.g.connect(s.p).connect(z); } else s.g.connect(z); s.q.start(t, this.r() * b.duration); this.schleifen.set(name, s); }
    s.still = 0; const l = this.lager.get(id + ':0'); if (l) l.t = t; s.g.gain.setTargetAtTime(laut, t, weich); s.f.frequency.setTargetAtTime(Math.min(hz, c.sampleRate * 0.45), t, 0.2); s.q.playbackRate.setTargetAtTime(ra, t, 0.15); if (s.p) s.p.pan.setTargetAtTime(pan, t, 0.12);
  }
  loese(name, weich) { const s = this.schleifen.get(name); if (!s) return; this.schleifen.delete(name); const t = this.ctx.currentTime; s.g.gain.cancelScheduledValues(t); s.g.gain.setTargetAtTime(0, t, weich); s.q.stop(t + weich * 6 + 0.02); s.q.onended = () => { s.q.disconnect(); s.f.disconnect(); s.g.disconnect(); if (s.p) s.p.disconnect(); }; }
  drinnen(ja) { if (!this.ctx || this.innen === ja) return; this.innen = ja; for (const f of [this.aussen, this.aussenSfx]) f.frequency.setTargetAtTime(ja ? 480 : 18000, this.ctx.currentTime, 0.25); }
  hoerer(K) { const O = this.ohr; O.x = K.x; O.z = K.z; O.d = K.d; O.yaw = K.yaw; }
  // ---------- Musik ----------
  get stueck() { return this.spur ? STUECKE[this.spur.id].n : ''; }
  musik(lage, ueber = 2.5) {
    if (lage === this.lage || !LAGEN[lage]) return; this.lage = lage; if (!this.ctx) return; const l = LAGEN[lage]; this.beginne(l[(this.stand[lage] ?? Math.floor(this.r() * l.length)) % l.length], Math.max(2, ueber));
  }
  weiter() { const l = LAGEN[this.lage]; if (!l || !this.ctx) return; const alle = [...new Set([...l, ...LAGEN.Day, ...LAGEN.Evening, ...LAGEN.Night])], i = this.spur ? alle.indexOf(this.spur.id) : -1; this.beginne(alle[(i + 1) % alle.length], 2); }   // Knopf „Nächstes Stück“
  beginne(id, ueber) {
    const c = this.ctx, t = c.currentTime, alt = this.spur; if (alt) { const g = alt.g; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + ueber); alt.quellen.forEach((q) => { try { q.stop(t + ueber + 0.05); } catch (e) { /* schon zu Ende */ } }); setTimeout(() => g.disconnect(), ueber * 1000 + 400); }
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.connect(this.bus.Music); this.spur = { id, g, teil: 0, zeit: 0, quellen: [], bereit: null, wartet: false, ueber: alt ? ueber : 1.2, erst: true }; this.hol();
  }
  hol() { const s = this.spur; if (!s || s.wartet || s.bereit) return; s.wartet = true; const q = { typ: 'teil', stueck: s.id, teil: s.teil, runde: this.runde[s.id] || 0, nr: ++this.teilNr }; this.offen.set(q.nr, { ...q, spur: s }); if (this.worker) this.worker.postMessage(q); else this.rechneHier(q); }
  rechneHier(q) { setTimeout(() => { if (this.zu || !this.offen.has(q.nr)) return; const t = baueTeil(q.stueck, q.teil, q.runde); this.fertig({ typ: 'teil', nr: q.nr, l: t.l, r: t.r, sek: t.sek, letzte: t.letzte, sr: SR }); }, 30); }
  plane() {   // nächsten Teil genau ans Ende des laufenden legen; der Ausklang überlappt
    const s = this.spur, c = this.ctx; if (!s || !s.bereit || !c) return; const jetzt = c.currentTime; if (!s.erst && s.zeit - jetzt > 6) return; const { b, sek, letzte } = s.bereit, t = Math.max(s.zeit, jetzt + 0.08); s.bereit = null; const q = c.createBufferSource(); q.buffer = b; q.connect(s.g); q.start(t); q.onended = () => { q.disconnect(); s.quellen = s.quellen.filter((x) => x !== q); }; s.quellen.push(q); this.letzterStart = t; if (s.erst) { s.erst = false; s.g.gain.setValueAtTime(0, t); s.g.gain.linearRampToValueAtTime(1, t + s.ueber); } s.zeit = t + sek; s.teil++;
    if (letzte) { this.runde[s.id] = (this.runde[s.id] || 0) + 1; const l = LAGEN[this.lage] || [s.id], i = l.indexOf(s.id); this.stand[this.lage] = (i + 1) % l.length; s.id = l[(i + 1) % l.length]; s.teil = 0; s.zeit += this.lage === 'Crisis' ? 0 : 5 + this.r() * 6; }   // Stück zu Ende: kurze Pause, in der man die Stadt hört, dann das nächste
  }
  takt() { const s = this.spur, c = this.ctx; if (!s || !c || c.state !== 'running') return; if (this.laut.Music < 0.01) return; if (!s.bereit && s.zeit - c.currentTime < 9) this.hol(); this.plane(); }   // etwa zehnmal je Sekunde
  ende() { this.zu = true; if (this.worker) this.worker.terminate(); this.worker = null; if (this.ctx) this.ctx.close().catch(() => {}); this.ctx = null; this.spur = null; this.lager.clear(); this.schleifen.clear(); }
}
const K1 = new Set(['ziel', 'rang', 'fertig', 'gerettet', 'ja', 'auf', 'zu', 'hinweis', 'monat', 'verlust', 'warnung', 'waehlen', 'schulgong', 'glocke', 'aufzug', 'telefon', 'einzug', 'speichern']);   // Klänge mit fester Tonhöhe
