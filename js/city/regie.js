// Voxel City – Klangregie: entscheidet zehnmal je Sekunde, was zu hören ist. Liest den Spielstand nur, ändert nie etwas.
// Regeln (Vorbild Erzbomber): Es klingt nur, was man sieht oder selbst getan hat. Höchstens ein Geräusch der Stadt je halbe Sekunde. Eigene Aktionen gehen immer vor.
import { slotVon } from './raster.js';
import { TYP } from './verkehr.js';
const klemm = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wahl = (l) => l[Math.floor(Math.random() * l.length)];
const BAU = { 1: 'hammer', 2: 'bagger', 3: 'mischer', 4: 'stahl', 5: 'ziegel', 6: 'hammer', 7: 'saege' };   // je Bauphase genau ein Klang
const PAUSE = 0.5;

export class Regie {
  constructor(ton) { this.ton = ton; this.motor = new Map(); this.wunsch = ''; this.seit = 0; this.zeit = 0; this.blitze = false; this.donner = []; this.stadtAb = 0; this.lift = new Map(); this.fest = 0; }
  mitte(b) { const s = slotVon(b.key); return [s.x0 + 8, s.z0 + 8]; }
  mal(sek) { return Math.random() < 0.1 / sek; }   // Zufall mit mittlerem Abstand in Sekunden
  /** Geräusch der Stadt: teilt sich mit allen anderen einen Platz, damit nie Durcheinander entsteht */
  stadt(id, x, z, laut = 1, weit = 60) { if (this.zeit < this.stadtAb) return false; if (!this.ton.ort(id, x, z, laut, { weit })) return false; this.stadtAb = this.zeit + PAUSE; return true; }

  lage(Z, tempo) {   // welches Gewand das Lied trägt
    const S = Z.S, w = S.wx, H = Object.values(S.haeuser), h = Z.stunde; if (H.some((b) => b.feuer && b.besitz === 'du')) return 'Crisis'; if (w.st === 'Storm' || w.regen > 0.4) return 'Rain'; if (w.schnee > 0.35) return 'Snow'; if (h >= 21.5 || h < 5.5) return 'Night'; if (h >= 18) return 'Evening';
    return tempo && H.filter((b) => b.ph > 0 && b.ph < 8 && !b.pause && b.besitz === 'du').length >= 2 ? 'Construction' : 'Day';
  }
  musik(Z, tempo) {   // Wechsel erst, wenn die neue Lage anhält; sonst springt die Musik bei hohem Tempo hin und her
    const l = this.lage(Z, tempo); if (l !== this.wunsch) { this.wunsch = l; this.seit = this.zeit; } const T = this.ton, halt = l === 'Crisis' ? 0.5 : 3, spiel = this.zeit - (this.start ?? -99); if (!T.lage) { T.musik(l); this.start = this.zeit; } else if (l !== T.lage && this.zeit - this.seit >= halt && (l === 'Crisis' || spiel > (T.lage === 'Crisis' ? 10 : 40))) { T.musik(l, l === 'Crisis' ? 2 : 5); this.start = this.zeit; }
  }
  /** Alle 0,1 s: Z Spielkern, K Kamera, tempo 0 = Pause, cut = Innenansicht oder null */
  takt(Z, K, tempo, cut) {
    this.zeit += 0.1; const T = this.ton; T.hoerer(K); this.musik(Z, tempo); T.takt(); if (!T.ctx || !T.an || T.ctx.state !== 'running') return;
    const S = Z.S, w = S.wx, n = Z.nacht, nah = klemm(1 - (K.d - 20) / 150), L = tempo ? 1 : 0.35, regen = klemm(w.regen), schnee = klemm(w.schnee || 0), wind = klemm(w.wind ?? (w.st === 'Storm' ? 0.9 : 0.12 + regen * 0.4)), jahr = Z.jahr === undefined ? 1 : Z.jahr % 4, winter = jahr >= 3, ruhig = regen < 0.2 && schnee < 0.3 && wind < 0.75; T.drinnen(!!cut);
    // Grundfläche: Stadt, Regen, Wind, Grillen. Alles leise unter der Musik.
    T.dauer('stadt', 'stadtS', (0.35 + 0.5 * klemm(Z.pop() / 220)) * (1 - 0.6 * n) * (1 - 0.4 * schnee) * L, { weich: 1 }); T.dauer('regen', 'regenS', regen * (0.5 + 0.25 * nah), { weich: 0.8 }); T.dauer('wind', 'windS', klemm((wind - 0.2) * 1.25) * 0.8, { weich: 1, rate: 0.9 + 0.25 * wind }); T.dauer('grillen', 'grillenS', tempo && ruhig && !winter ? klemm((n - 0.5) * 2) * (0.3 + 0.5 * nah) : 0, { weich: 1.5 });
    if (tempo && w.st === 'Storm' && !this.blitze && regen > 0.5 && this.mal(14)) this.donnere(K.x + (Math.random() - 0.5) * 500, K.z + (Math.random() - 0.5) * 500);
    this.donner = this.donner.filter((d) => { if (this.zeit < d.t) return true; T.los('donner', { laut: d.v, bus: 'Ambience', pan: d.pan, hz: d.hz, hall: 0.2, aussen: true }, 1.2); T.ducke('Music', 0.75, 200, 1.4); return false; });
    this.verkehr(Z, tempo, cut); this.rettung(Z, tempo); if (!tempo) return;
    if (this.fest > 0 && this.mal(0.9)) { this.fest--; T.ort('feuerwerk', K.x + (Math.random() - 0.5) * 110, K.z + (Math.random() - 0.5) * 110, 0.9, { weit: 150, abst: 0.5 }); }
    if (cut) { this.lifte(Z, cut); return; }
    if (ruhig && n < 0.4 && this.mal(winter ? 30 : jahr < 1 ? 9 : 13)) this.stadt('vogel', K.x + (Math.random() - 0.5) * 80, K.z + (Math.random() - 0.5) * 80, 1, 80);
    // Baustellen: nur die nächste, die man sieht
    if (this.mal(1.1)) { let b = null, d = 75; for (const q of Object.values(S.haeuser)) if (BAU[q.ph] && !q.pause) { const [x, z] = this.mitte(q), e = Math.hypot(x - K.x, z - K.z) * (q.besitz === 'du' ? 0.6 : 1); if (e < d) { d = e; b = q; } } if (b) this.stadt(BAU[b.ph], ...this.mitte(b), b.besitz === 'du' ? 1 : 0.7); }
    // Schritte, wenn man ganz nah dran ist
    if (K.d < 45 && Math.random() < 0.3) { const N = S.npc, l = []; for (let i = 0; i < N.n && l.length < 12; i++) if (N.an[i] && N.wo[i] === 0 && N.pf[i] && Math.abs(N.x[i] - K.x) < 14 && Math.abs(N.z[i] - K.z) < 14) l.push(i); if (l.length) { const i = wahl(l); T.ort('schritt', N.x[i], N.z[i], 1, { weit: 24, abst: 0.16 }); } }
  }
  donnere(x, z) { const K = this.ton.ohr, d = Math.hypot(x - K.x, z - K.z), re = (x - K.x) * Math.cos(K.yaw) - (z - K.z) * Math.sin(K.yaw); this.donner.push({ t: this.zeit + Math.min(4, d / 110), v: klemm(1 - d / 520, 0.35), pan: klemm(re / 260, -0.7, 0.7), hz: 900 + 9000 * Math.exp(-d / 110) }); if (this.donner.length > 3) this.donner.shift(); }   // Licht zuerst, Donner je nach Entfernung später
  verkehr(Z, tempo, cut) {   // die zwei nächsten Fahrzeuge brummen leise, der Rest ist ein gemeinsames Rollen
    const T = this.ton, l = []; if (tempo) for (const f of Z.S.fz) { const o = T.raum(f.x, f.z, f.typ === 'auto' ? 30 : 40); if (o && o.v > 0.04) l.push([o.v, f, o]); } l.sort((a, b) => b[0] - a[0]); const zwei = l.slice(0, 2), ids = new Set(zwei.map((q) => q[1].id));
    for (const [id, p] of this.motor) if (!ids.has(id)) { T.dauer('motor' + p, T.schleifen.get('motor' + p)?.id || 'autoS', 0, { weich: 0.25 }); this.motor.delete(id); }
    for (const [v, f, o] of zwei) { let p = this.motor.get(f.id); if (p === undefined) { p = [...this.motor.values()].includes(0) ? 1 : 0; this.motor.set(f.id, p); } const q = klemm(f.v / TYP[f.typ].v); T.dauer('motor' + p, f.typ === 'auto' ? 'autoS' : 'lkwS', v * q * 0.55, { pan: o.pan, hz: Math.min(o.hz, 900 + 1800 * q), rate: 0.8 + 0.45 * q, bus: 'Sfx', weich: 0.3 }); }
    let s = 0; for (const [v, f] of l) s += v * klemm(f.v / 11); T.dauer('reifen', 'reifenS', klemm(s * 0.4, 0, 0.7), { bus: 'Sfx', weich: 0.6 }); if (!cut) for (const [, f] of l) if (f.still > 14 && f.zust === 'fahrt' && this.mal(40)) this.stadt('hupe', f.x, f.z, 0.9);
  }
  rettung(Z, tempo) {
    const T = this.ton; let s = null, w = null, b = null; if (tempo) { for (const f of Z.S.fz) { if (f.sirene && f.zust !== 'dock') { const o = T.raum(f.x, f.z, 110); if (o && (!s || o.v > s.v)) s = o; } if (f.loescht) { const o = T.raum(f.x, f.z, 50); if (o && (!w || o.v > w.v)) w = o; } } for (const q of Object.values(Z.S.haeuser)) if (q.feuer) { const o = T.raum(...this.mitte(q), 65); if (o && (!b || o.v * (0.5 + q.feuer / 2) > b.k)) b = { ...o, k: o.v * (0.5 + q.feuer / 2) }; } }
    const lauf = (name, id, o, v) => T.dauer(name, id, o ? klemm(v) : 0, o ? { pan: o.pan, hz: o.hz, bus: 'Sfx', weich: 0.35 } : { bus: 'Sfx', weich: 0.35 }); lauf('sirene', 'sireneS', s, s && s.v * 0.8); lauf('brand', 'brandS', b, b && b.k); lauf('wasser', 'wasserS', w, w && w.v * 0.9); if (s && s.v > 0.3) T.ducke('Music', 0.6, 200, 0.6);
  }
  lifte(Z, cut) { const b = Object.values(Z.S.haeuser).find((q) => q.id === cut.id); if (!b || !b.lift) return; const o = b.lift.tuer > 0; if (o && !this.lift.get(b.id)) this.ton.sfx('aufzug', 0.6, 'Sfx', 2); this.lift.set(b.id, o); }
  /** Ereignisse aus dem Spielkern. mein = gehört dem Spieler */
  ereignis(k, b, mein) {
    const T = this.ton, da = (id, laut = 1) => this.stadt(id, ...this.mitte(b), laut);
    switch (k) {
      case 'fertig': if (mein) T.sfx('fertig', 1, 'Ui', 1); break;
      case 'renoviert': if (mein) T.sfx('fertig', 0.8, 'Ui', 1); break;
      case 'phase': if (mein && BAU[b.ph]) da(BAU[b.ph]); break;
      case 'bau': if (!mein) da('platzieren', 0.4); break;
      case 'aufwertung': da('einnahme', 0.8); break;
      case 'kasse': if (mein && this.zeit > (this.kasse || 0) && da('kasse')) this.kasse = this.zeit + 3; break;
      case 'abriss': case 'ruine': T.ort('abriss', ...this.mitte(b), 1, { weit: 130 }); break;
      case 'verlassen': case 'raeumung': da('tuer'); break;
      case 'brand': T.sfx('alarm', mein ? 1 : 0.4, 'Ui', 3); break;
      case 'sirene': T.ducke('Music', 0.6, 200, 2); break;
      case 'geloescht': T.sfx('gerettet', 1, 'Ui', 2); break;
      case 'gerettet': T.sfx('gerettet', 0.6, 'Ui', 2); break;
      case 'pause': if (mein) T.sfx('hinweis', 0.8, 'Ui', 5); break;
      case 'funk': T.sfx('hinweis', 0.45, 'Ui', 8); break;
      case 'mahnung': case 'notfall': T.sfx('warnung', k === 'notfall' ? 0.5 : 0.9, 'Ui', 4); break;
      case 'monat': T.sfx(b.rein >= b.raus ? 'monat' : 'warnung', 0.8, 'Ui', 2); break;
      case 'minus': case 'versteigert': T.sfx('verlust', 1, 'Ui', 1); break;
      case 'vermietet': T.sfx('einzug', 0.7, 'Ui', 2); break;
      case 'ziel': T.sfx('ziel', 1, 'Ui', 1); T.ducke('Music', 0.6, 200, 1.5); break;
      case 'rang': T.sfx('rang', 1, 'Ui', 1); T.ducke('Music', 0.35, 200, 2.6); this.fest = Math.max(this.fest, 5); break;
      case 'fest': this.fest = 14; break;
      case 'blitz': this.blitze = true; this.donnere(b.x, b.z); break;
      default:
    }
  }
}
