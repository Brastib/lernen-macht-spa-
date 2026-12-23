// Voxel City – Klangregie: entscheidet zehnmal je Sekunde, was die Stadt gerade von sich gibt. Liest den Spielstand nur, ändert nie etwas.
import { slotVon } from './raster.js';
import { ARTEN } from './bauplan.js';
import { TYP } from './verkehr.js';
const klemm = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wahl = (l) => l[Math.floor(Math.random() * l.length)];
// Was auf der Baustelle in welcher Phase zu hören ist
const BAU = { 1: ['geruest', 'hammer', 'nagler'], 2: ['bagger', 'bagger', 'schaufel', 'presslufthammer', 'kies'], 3: ['mischer', 'mischer', 'schaufel', 'kies', 'geruest'], 4: ['kran', 'stahl', 'schweissen', 'hammer', 'geruest'], 5: ['ziegel', 'kelle', 'ziegel', 'geruest', 'glas'], 6: ['saege', 'nagler', 'hammer', 'handsaege'], 7: ['bohrer', 'farbe', 'hammer', 'saege', 'glas'] };
// Alltag je Gebäude, von der Straße aus und beim Hineinschauen
const HAUS = { haus: ['hund', 'katze', 'geschirr', 'tuer'], mfh: ['telefon', 'tuer', 'geschirr', 'rede'], hoch: ['aufzug', 'telefon', 'tuer', 'rede'], laden: ['ladenglocke', 'piep', 'rede'], markt: ['piep', 'piep', 'rede', 'kasse'], buero: ['tasten', 'telefon', 'tasten', 'rede', 'aufzug'], fabrik: ['maschine', 'maschine', 'zischen'], lager: ['palette', 'rueck', 'palette'], werk: ['maschine', 'kies', 'mischer'], feuer: ['funk', 'telefon'], klinik: ['piep', 'telefon', 'funk'], schule: ['kinder', 'rede'], park: ['kinder', 'lachen', 'hund'] };
const LAUT = new Set(['fabrik', 'werk', 'lager', 'park', 'schule']);   // auch von draußen gut zu hören

export class Regie {
  constructor(ton) { this.ton = ton; this.motor = new Map(); this.wunsch = ''; this.seit = 0; this.zeit = 0; this.blitze = false; this.donner = []; this.stunde = -1; this.uhr = {}; this.lift = new Map(); }
  mitte(b) { const s = slotVon(b.key); return [s.x0 + 8, s.z0 + 8]; }
  an(b, id, laut = 1, o = {}) { const [x, z] = this.mitte(b); return this.ton.ort(id, x, z, laut, { weit: 75, ...o }); }
  // Zufall mit mittlerem Abstand in Sekunden
  mal(sek) { return Math.random() < 0.1 / sek; }

  lage(Z, tempo) {   // welche Musik passt
    const S = Z.S, w = S.wx, H = Object.values(S.haeuser), h = Z.stunde; if (H.some((b) => b.feuer && b.besitz === 'du')) return 'Crisis'; if (w.st === 'Storm' || w.regen > 0.4) return 'Rain'; if (w.schnee > 0.35) return 'Snow'; if (h >= 21.5 || h < 5.5) return 'Night'; if (h >= 18) return 'Evening';
    return tempo && H.filter((b) => b.ph > 0 && b.ph < 8 && !b.pause && b.besitz === 'du').length >= 2 ? 'Construction' : 'Day';
  }
  musik(Z, tempo) {   // Wechsel erst, wenn die neue Lage anhält; sonst springt die Musik bei hohem Tempo hin und her
    const l = this.lage(Z, tempo); if (l !== this.wunsch) { this.wunsch = l; this.seit = this.zeit; } const T = this.ton, halt = l === 'Crisis' ? 0.5 : 3, spiel = this.zeit - (this.start ?? -99); if (!T.lage) { T.musik(l); this.start = this.zeit; } else if (l !== T.lage && this.zeit - this.seit >= halt && (l === 'Crisis' || spiel > (T.lage === 'Crisis' ? 10 : 50))) { T.musik(l, l === 'Crisis' ? 2 : 4); this.start = this.zeit; }
  }
  /** Alle 0,1 s: Z Spielkern, K Kamera, tempo 0 = Pause, cut = Innenansicht oder null */
  takt(Z, K, tempo, cut) {
    this.zeit += 0.1; const T = this.ton; T.hoerer(K); this.musik(Z, tempo); T.takt(); if (!T.ctx || !T.an || T.ctx.state !== 'running') return;
    const S = Z.S, w = S.wx, n = Z.nacht, nah = klemm(1 - (K.d - 20) / 150), L = tempo ? 1 : 0.35, regen = klemm(w.regen), schnee = klemm(w.schnee || 0), nebel = klemm(w.nebel || 0), wind = klemm(w.wind ?? (w.st === 'Storm' ? 0.9 : 0.12 + regen * 0.4)), jahr = Z.jahr === undefined ? 1 : Z.jahr % 4, winter = jahr >= 3, h = Z.stunde, dumpf = 1 - 0.45 * schnee - 0.25 * nebel; T.drinnen(!!cut);
    // --- Grundrauschen der Stadt: je mehr Leute, desto dichter; nachts und bei Schnee leiser
    const pop = klemm(Z.pop() / 220), tag = 1 - 0.6 * n, hoch = klemm(K.d / 120, 0.35, 1); T.dauer('stadt', 'stadtS', (0.22 + 0.5 * pop) * tag * hoch * dumpf * L, { weich: 1 }); let vor = 0; const N = S.npc; if (nah > 0.15) for (let i = 0; i < N.n; i++) if (N.an[i] && N.wo[i] === 0 && Math.abs(N.x[i] - K.x) < 40 && Math.abs(N.z[i] - K.z) < 40) vor++; T.dauer('stimmen', 'stimmenS', tempo ? klemm(vor / 22) * nah * 0.8 * dumpf : 0, { weich: 0.8 });
    // --- Wetter
    T.dauer('regen', 'regenS', regen * (0.55 + 0.3 * nah), { weich: 0.7 }); T.dauer('guss', 'gussS', klemm((regen - 0.55) * 2.2) * 0.75, { weich: 0.9 }); T.dauer('wind', 'windS', Math.pow(wind, 1.3) * (0.5 + 0.5 * hoch), { weich: 0.9, rate: 0.85 + 0.35 * wind }); T.dauer('boe', 'boeS', klemm((wind - 0.45) * 1.5) * 0.7, { weich: 1.2, rate: 0.9 + 0.25 * wind }); T.dauer('blaetter', 'blaetterS', winter ? 0 : klemm(wind * 1.4) * nah * 0.6 * (1 - regen), { weich: 1 }); T.dauer('dach', 'dachS', cut ? regen * 0.9 : 0, { innen: true, weich: 0.5 });
    if (tempo) { if (w.st === 'Storm' && !this.blitze && regen > 0.5 && this.mal(11)) this.donnere(K.x + (Math.random() - 0.5) * 500, K.z + (Math.random() - 0.5) * 500); if (w.nass > 0.4 && regen < 0.3 && this.mal(1.6)) T.ort('traufe', K.x + (Math.random() - 0.5) * 50, K.z + (Math.random() - 0.5) * 50, 0.8 * nah, { bus: 'Ambience' }); }
    this.donner = this.donner.filter((d) => { if (this.zeit < d.t) return true; T.los(d.fern ? 'donnerfern' : 'donner', { laut: d.v, bus: 'Ambience', pan: d.pan, hz: d.hz, hall: 0.2, aussen: true }, 0.3); T.ducke('Music', 0.6, 200, 1.6); return false; });
    this.sirenen(Z, tempo); this.verkehr(Z, tempo, w, cut); this.feuer(Z, tempo); if (!tempo) return;
    // --- Tiere und Tageszeiten
    const ruhig = regen < 0.2 && schnee < 0.3 && wind < 0.75, irgendwo = (id, v = 1, weit = 110) => { const a = Math.random() * 6.3, d = 20 + Math.random() * 60; T.ort(id, K.x + Math.cos(a) * d, K.z + Math.sin(a) * d, v, { weit, bus: 'Ambience', abst: 0.8 }); };
    if (ruhig && n < 0.5) { const frueh = h > 5 && h < 9 ? 2.4 : 1, saison = winter ? 0.35 : jahr < 1 ? 1.5 : 1; if (this.mal(9 / frueh / saison)) irgendwo(winter ? wahl(['kraehe', 'meise', 'spatz']) : wahl(['amsel', 'amsel', 'meise', 'spatz', 'spatz', 'taube'])); if (this.mal(winter || jahr >= 2 ? 25 : 60)) irgendwo('kraehe', 0.8); }
    T.dauer('grillen', 'grillenS', ruhig && !winter ? klemm((n - 0.5) * 2) * (jahr >= 1 && jahr < 2.5 ? 0.8 : 0.35) * (0.4 + 0.6 * nah) : 0, { weich: 1.5 }); if (n > 0.7 && ruhig && this.mal(38)) irgendwo('eule', 0.9); if (this.mal(150)) T.sfx('flugzeug', 0.6, 'Ambience', 60); if (this.mal(n > 0.5 ? 60 : 40)) irgendwo('hund', 0.55); if (n < 0.5 && nah > 0.4 && this.mal(45)) irgendwo('fahrradklingel', 0.7, 50);
    const st = Math.floor(h); if (st !== this.stunde) { if (this.stunde >= 0) { if ([8, 12, 18].includes(st)) T.sfx('glocke', 0.55 * dumpf, 'Ambience', 4); if (st === 8 || st === 13) for (const b of Object.values(S.haeuser)) if (b.art === 'schule' && b.ph === 8 && b.zust > 0) this.an(b, 'schulgong', 0.8); } this.stunde = st; }
    this.haeuser(Z, K, n, cut); this.leute(Z, K, nah, w, cut);
  }
  donnere(x, z) { const K = this.ton.ohr, d = Math.hypot(x - K.x, z - K.z), re = (x - K.x) * Math.cos(K.yaw) - (z - K.z) * Math.sin(K.yaw); this.donner.push({ t: this.zeit + Math.min(4, d / 110), fern: d > 170, v: klemm(1.05 - d / 520, 0.35), pan: klemm(re / 260, -0.7, 0.7), hz: 1200 + 12000 * Math.exp(-d / 110) }); if (this.donner.length > 4) this.donner.shift(); }   // Licht zuerst, Donner je nach Entfernung später

  verkehr(Z, tempo, w, cut) {   // die vier nächsten Fahrzeuge haben einen echten Motor, der mit dem Tempo höher klingt
    const T = this.ton, l = []; if (tempo) for (const f of Z.S.fz) { const o = T.raum(f.x, f.z, f.typ === 'auto' ? 34 : 48); if (o && o.v > 0.03) l.push([o.v, f, o]); } l.sort((a, b) => b[0] - a[0]); const vier = l.slice(0, 4), ids = new Set(vier.map((q) => q[1].id));
    for (const [id, p] of this.motor) if (!ids.has(id)) { T.dauer('motor' + p, T.schleifen.get('motor' + p)?.id || 'autoS', 0, { weich: 0.15 }); this.motor.delete(id); }
    for (const [v, f, o] of vier) { let p = this.motor.get(f.id); if (p === undefined) { const b = new Set(this.motor.values()); p = [0, 1, 2, 3].find((k) => !b.has(k)); this.motor.set(f.id, p); } const q = klemm(f.v / TYP[f.typ].v); T.dauer('motor' + p, f.typ === 'auto' ? 'autoS' : 'lkwS', f.zust === 'dock' && f.typ === 'auto' ? 0 : v * (0.3 + 0.55 * q), { pan: o.pan, hz: Math.min(o.hz, 1400 + 5000 * q), rate: (0.72 + 0.62 * q) * (0.94 + (f.id % 7) * 0.02), bus: 'Sfx', weich: 0.18 }); }
    let s = 0; for (const [v, f] of l) s += v * klemm(f.v / 11); T.dauer('reifen', 'reifenS', klemm(s * 0.35, 0, 0.7), { bus: 'Sfx', weich: 0.5, rate: 0.95 }); T.dauer('nass', 'nassS', klemm(s * 0.4) * klemm(w.nass) * 0.8, { bus: 'Sfx', weich: 0.5 });
    if (cut) return; for (const [, f] of l) { if (f.brems && f.v > 4 && this.mal(9)) T.ort(f.typ === 'auto' ? 'bremse' : 'druckluft', f.x, f.z, 0.8, { weit: 45, abst: 1.5 }); if (f.still > 14 && f.zust === 'fahrt' && this.mal(30)) T.ort(f.typ === 'lkw' ? 'lkwhupe' : 'hupe', f.x, f.z, 0.9, { weit: 60, abst: 5 }); if (f.blink && f.typ !== 'auto' && this.mal(6)) T.ort('blinker', f.x, f.z, 0.8, { weit: 22, abst: 2 }); const z = this.uhr[f.id]; if (z !== f.zust) { if (z === 'fahrt' && f.zust === 'dock') T.ort(f.typ === 'auto' ? 'autotuer' : 'druckluft', f.x, f.z, 0.9, { weit: 45, abst: 0.4 }); if (z === undefined && f.zust === 'raus' && f.typ === 'auto') { T.ort('autotuer', f.x, f.z, 0.7, { weit: 35, abst: 0.5 }); T.ort('anlassen', f.x, f.z, 0.8, { weit: 40, abst: 1 }); } if (z === 'dock' && f.typ === 'lkw') T.ort('palette', f.x, f.z, 0.9, { weit: 50, abst: 0.5 }); this.uhr[f.id] = f.zust; } }
    if (Math.random() < 0.005) { const da = new Set(Z.S.fz.map((f) => f.id)); for (const k in this.uhr) if (!da.has(+k)) delete this.uhr[k]; }
  }
  sirenen(Z, tempo) {   // Martinshorn als Dauerklang am Fahrzeug, mit Dopplereffekt
    const T = this.ton, l = []; if (tempo) for (const f of Z.S.fz) if (f.sirene && f.zust !== 'dock') { const o = T.raum(f.x, f.z, 130); if (o) l.push([o.v, f, o]); } l.sort((a, b) => b[0] - a[0]); const s = l[0]; if (!s) { T.dauer('sirene', 'sireneS', 0, { weich: 0.25 }); this.sirD = null; return; } const [v, f, o] = s, dv = this.sirD && this.sirD[0] === f.id ? (this.sirD[1] - o.D) / 0.1 : 0; this.sirD = [f.id, o.D]; T.dauer('sirene', 'sireneS', klemm(v * 0.9), { pan: o.pan, hz: o.hz, rate: klemm(1 + dv * 0.0016, 0.94, 1.06), bus: 'Sfx', weich: 0.2 }); if (v > 0.25) T.ducke('Music', 0.4, 200, 0.6); if (this.mal(14)) T.ort('funk', f.x, f.z, 0.7, { weit: 45, abst: 6 });
  }
  feuer(Z, tempo) {
    const T = this.ton; let best = null, w = null; if (tempo) { for (const b of Object.values(Z.S.haeuser)) if (b.feuer) { const [x, z] = this.mitte(b), o = T.raum(x, z, 70), v = o ? o.v * (0.45 + 0.6 * b.feuer) : 0; if (!best || v > best[0]) best = [v, o, b]; } for (const f of Z.S.fz) if (f.loescht) { const o = T.raum(f.x, f.z, 55); if (o && (!w || o.v > w[0])) w = [o.v, o, f]; } }
    T.dauer('brand', 'brandS', best && best[1] ? klemm(best[0]) : 0, best && best[1] ? { pan: best[1].pan, hz: best[1].hz, bus: 'Sfx', weich: 0.4 } : { weich: 0.5 }); T.dauer('wasser', 'wasserS', w ? w[0] * 0.9 : 0, w ? { pan: w[1].pan, hz: w[1].hz, bus: 'Sfx', weich: 0.3 } : { weich: 0.4 }); if (best && best[1]) { if (this.mal(7)) this.an(best[2], 'glasbruch', 0.5, { abst: 3 }); if (w && this.mal(2.5)) this.an(best[2], 'zischen', 0.7, { abst: 1.2 }); }
  }
  haeuser(Z, K, n, cut) {
    const T = this.ton; for (const b of Object.values(Z.S.haeuser)) {
      const [x, z] = this.mitte(b), d = Math.hypot(x - K.x, z - K.z), drin = cut && cut.id === b.id; if (d > 170) continue;
      if (b.ph > 0 && b.ph < 8) { if (!b.pause && this.mal(1.7)) T.ort(wahl(BAU[b.ph]), x, z, 0.85, { weit: 62, abst: 0.9 }); continue; } if (b.zust <= 0 || b.feuer) continue; const l = HAUS[b.art]; if (!l) continue;
      const wach = ARTEN[b.art].wohn ? (n > 0.8 ? 0.15 : 1) : b.art === 'park' || b.art === 'schule' ? (n > 0.3 ? 0 : 1) : n > 0.9 ? 0.3 : 1; if (drin) { if (this.mal(1.8 / Math.max(0.3, wach))) T.los(wahl(l), { laut: 0.75, bus: 'Sfx', pan: (Math.random() - 0.5) * 0.9, hz: 12000, hall: 0 }, 0.7); } else if (!cut && d < 80 && this.mal((LAUT.has(b.art) ? 9 : 26) / Math.max(0.05, wach))) T.ort(wahl(l), x, z, LAUT.has(b.art) ? 0.7 : 0.45, { weit: 42, abst: 1.5 });
      if (b.lift) { const o = b.lift.tuer > 0; if (o && !this.lift.get(b.id) && (drin || d < 25)) { if (drin) T.los('aufzug', { laut: 0.7, bus: 'Sfx', pan: 0, hz: 12000, hall: 0 }, 1); else T.ort('aufzug', x, z, 0.4, { weit: 30, abst: 2 }); } else if (!o && drin && this.lift.get(b.id) && (b.lift.drin.length || b.lift.warte.length)) T.los('aufzugfahrt', { laut: 0.6, bus: 'Sfx', pan: 0, hz: 9000, hall: 0 }, 1.5); this.lift.set(b.id, o); }
    }
  }
  leute(Z, K, nah, w, cut) {   // Schritte und Stimmen der Leute, die wirklich vor der Kamera laufen
    if (cut || nah < 0.45) return; const N = Z.S.npc, T = this.ton, l = []; for (let i = 0; i < N.n && l.length < 24; i++) if (N.an[i] && N.wo[i] === 0 && Math.abs(N.x[i] - K.x) < 28 && Math.abs(N.z[i] - K.z) < 28) l.push(i); if (!l.length) return; const art = (w.schnee || 0) > 0.3 ? 'schrittschnee' : w.nass > 0.5 ? 'schrittnass' : 'schritt', g = l.filter((i) => N.pf[i]);
    if (g.length && Math.random() < klemm(g.length * 0.16, 0, 0.6)) { const i = wahl(g); T.ort(art, N.x[i], N.z[i], 0.9 * nah, { weit: 22, abst: 0.09 }); } if (l.length > 1 && this.mal(6)) { const i = wahl(l); T.ort(Math.random() < 0.15 ? 'lachen' : 'rede', N.x[i], N.z[i], 0.7 * nah, { weit: 26, abst: 1.4 }); } if (this.mal(35)) { const i = wahl(l); T.ort('telefon', N.x[i], N.z[i], 0.7, { weit: 24, abst: 5 }); }
  }
  /** Ereignisse aus dem Spielkern. mein = gehört dem Spieler */
  ereignis(k, b, mein) {
    const T = this.ton; if (k === 'fertig') { if (mein) T.sfx('fertig', 0.9); else this.an(b, 'fertig', 0.5); }
    else if (k === 'phase') { if (BAU[b.ph]) this.an(b, BAU[b.ph][0], 0.9, { abst: 0.3 }); } else if (k === 'geliefert') { this.an(b, 'rueck', 0.8, { weit: 45, abst: 2 }); this.an(b, 'palette', 0.8, { weit: 45, abst: 1 }); } else if (k === 'kasse') this.an(b, Math.random() < 0.5 ? 'kasse' : 'ladenglocke', 0.7, { weit: 38, abst: 0.9 });
    else if (k === 'abriss') this.an(b, 'abriss', 1, { weit: 130 }); else if (k === 'pause') { if (mein) T.sfx('hinweis', 0.6, 'Ui', 4); } else if (k === 'brand') { this.an(b, 'glasbruch', 0.8); T.sfx('alarm', mein ? 0.9 : 0.45, 'Sfx', 2); } else if (k === 'sirene') { if (b) this.an(b, 'funk', 0.5); T.ducke('Music', 0.35, 200, 3); } else if (k === 'geloescht') { this.an(b, 'zischen', 0.9); T.sfx('gerettet', 0.8); } else if (k === 'gerettet') T.sfx('gerettet', 0.6); else if (k === 'ruine') this.an(b, 'abriss', 1, { weit: 130 });
    else if (k === 'monat') { const g = b.rein - b.raus; T.sfx('monat', 0.6, 'Ui'); if (g > 0) T.sfx('einnahme', 0.7, 'Ui'); } else if (k === 'mahnung') T.sfx('warnung', 0.6, 'Ui', 3); else if (k === 'raeumung' || k === 'verlassen') this.an(b, 'tuer', 0.9); else if (k === 'minus') T.sfx('verlust', 0.9, 'Ui'); else if (k === 'versteigert') T.sfx('verlust', 1, 'Ui'); else if (k === 'renoviert') { if (mein) T.sfx('fertig', 0.6); } else if (k === 'vermietet') T.sfx('einzug', 0.8, 'Ui', 0.5);
    else if (k === 'ziel') T.sfx('ziel', 1, 'Ui'); else if (k === 'rang') { T.sfx('rang', 1, 'Ui'); T.sfx('jubel', 0.8, 'Ui'); T.ducke('Music', 0.4, 200, 3); } else if (k === 'aufwertung') { this.an(b, 'hammer', 0.8, { abst: 1 }); if (mein) T.sfx('ja', 0.6, 'Ui', 1); } else if (k === 'fest') { T.sfx('jubel', 1); this.fest = 12; const f = () => { if (T.zu || this.fest-- <= 0) return; T.ort('feuerwerk', T.ohr.x + (Math.random() - 0.5) * 120, T.ohr.z + (Math.random() - 0.5) * 120, 0.9, { weit: 150, abst: 0.2 }); setTimeout(f, 500 + Math.random() * 900); }; f(); }
    else if (k === 'notfall') this.an(b, 'telefon', 0.8, { abst: 2 }); else if (k === 'erweitert') T.sfx('jubel', 0.6); else if (k === 'blitz') { this.blitze = true; if (b) this.donnere(b.x, b.z); } else if (k === 'wetter' && b === 'Storm') this.donnere(T.ohr.x + 260, T.ohr.z + 120);
  }
}
