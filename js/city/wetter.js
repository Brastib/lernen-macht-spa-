// Voxel City – Licht und Wetter fürs Bild: rechnet aus Uhrzeit, Jahreszeit und Wetterlage die Farben, den Wind und die Blitze aus.
// Der Spielkern (sim.js) kennt nur Zahlen von 0 bis 1; hier wird daraus, was man sieht.
import { hash } from './raster.js';
const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
const weich = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Werte über das Jahr (Frühling, Sommer, Herbst, Winter), dazwischen weich
const jahrMix = (j, l) => { const i = Math.floor(j) % 4, f = weich(0.7, 1, j - Math.floor(j)), a = l[i], b = l[(i + 1) % 4]; return Array.isArray(a) ? mix(a, b, f) : a + (b - a) * f; };

export class Wetterbild {
  constructor() { this.weg = 0; this.wx = 0; this.wz = 0; this.zug = [0, 0]; this.blitz = 0; this.naechster = 3; this.bolzen = null; this.bogen = 0; this.regenWar = 0; }
  // Wind sammelt seinen Weg auf: So wird er schneller oder langsamer, ohne dass Bäume und Wolken springen
  schritt(Z, dt, kam) {
    const w = Z.S.wx, r = Z.windRichtung, s = w.wind; this.staerke = s; this.richtung = [Math.sin(r), Math.cos(r)]; this.weg += dt * (0.9 + s * 3.4); const v = 0.6 + s * 13; this.wx += this.richtung[0] * v * dt; this.wz += this.richtung[1] * v * dt; const q = dt * (0.004 + 0.02 * s); this.zug[0] -= this.richtung[0] * q; this.zug[1] -= this.richtung[1] * q;
    this.blitz = Math.max(0, this.blitz - dt * 3.2); if (this.bolzen && (this.bolzen.t -= dt) <= 0) this.bolzen = null;
    if (w.st === 'Storm' && w.regen > 0.6 && dt > 0 && (this.naechster -= dt) < 0) this.schlage(Z, kam);
    this.regenWar = w.regen > 0.3 ? 1 : Math.max(0, this.regenWar - dt / 70); this.bogen = this.regenWar * weich(0.35, 0.05, w.regen) * weich(0.8, 0.35, w.wolken) * (1 - Z.nacht);
  }
  schlage(Z, kam) {   // Blitz: gezackter Weg aus den Wolken zum Boden, mit Seitenästen. Der Ton hört auf das Ereignis.
    this.naechster = 4 + Math.random() * 9; const a = kam.yaw + Math.PI + (Math.random() - 0.5) * 1.5, d = 70 + Math.random() * 130, x = kam.x + Math.sin(a) * d, z = kam.z + Math.cos(a) * d, l = []; let p = [x + (Math.random() - 0.5) * 40, 150, z + (Math.random() - 0.5) * 40];
    const ast = (von, tief, n, b) => { let q = von; for (let i = 0; i < n; i++) { const f = 1 / (n - i), e = [q[0] + (x - q[0]) * f * b + (Math.random() - 0.5) * 13, q[1] - tief / n, q[2] + (z - q[2]) * f * b + (Math.random() - 0.5) * 13]; l.push([q, e, b]); if (b === 1 && Math.random() < 0.35) ast(e, 34, 3, 0.4); q = e; } return q; };
    p = ast(p, 142, 13, 1); this.bolzen = { l, t: 0.34, x, z }; this.blitz = 1; Z.melde('blitz', { x, z });
  }
  licht(Z) {
    const h = Z.stunde, n = Z.nacht, x = Z.S.wx, j = Z.jahr, w = x.wolken, kurz = jahrMix(j, [0, 0.12, 0, -0.14]), a = (h - 5.3) / 15.2 * Math.PI, hoehe = Math.sin(a), sonne = norm([Math.cos(a) * 0.95, hoehe * (0.95 + kurz * 2), 0.5]), tag = weich(0.0, 0.2, hoehe), mond = weich(0.75, 1, n), warm = weich(0.78, 0.2, hoehe), grau = 1 - 0.86 * w;
    // Tagsüber wirft die Sonne den Schatten, nachts der Mond; dazwischen ist es für beide kurz dunkel, damit der Schatten nicht springt
    const s = tag > 0 && mond === 0 ? norm([sonne[0], Math.max(0.17, sonne[1]), sonne[2]]) : norm([-0.4, 0.75, 0.5]), sc = mond === 0 ? mix([3.1, 2.75, 2.2], [4.2, 1.7, 0.5], warm).map((v) => v * tag * grau) : [0.13, 0.19, 0.36].map((v) => v * mond * (1 - 0.7 * w));
    const flackern = this.blitz > 0 ? this.blitz * (hash(Math.floor(this.blitz * 14), 3) < 0.35 ? 0.35 : 1) : 0, bl = [0.5, 0.58, 0.9].map((v) => v * flackern);
    let sky = mix(mix([0.4, 0.58, 0.88], [0.55, 0.42, 0.6], warm * 0.75), [0.045, 0.062, 0.135], n); sky = mix(sky, mix([0.62, 0.68, 0.76], [0.04, 0.05, 0.085], n), w * 0.85).map((v, i) => v + bl[i] * 0.9);
    const bod = mix(mix([0.27, 0.25, 0.21], [0.55, 0.62, 0.72], x.decke * 0.8), [0.03, 0.033, 0.06], n).map((v, i) => v * (1 - 0.2 * w) + bl[i] * 0.4);
    let fog = mix(mix([0.5, 0.68, 0.88], [1.7, 0.6, 0.2], warm * 0.95), [0.014, 0.022, 0.06], n); fog = mix(fog, mix([0.43, 0.48, 0.54], [0.022, 0.027, 0.045], n), w * 0.88); fog = mix(fog, mix([0.62, 0.66, 0.69], [0.035, 0.04, 0.06], n), x.nebel * 0.8).map((v, i) => v + bl[i] * 0.25);
    let zen = mix(mix([0.07, 0.22, 0.68], [0.2, 0.17, 0.5], warm), [0.003, 0.006, 0.026], n); zen = mix(zen, fog.map((v) => v * 0.62), w * 0.88);
    const fruehnebel = weich(4.5, 6, h) * weich(9, 7, h) * 0.32 * (1 - x.wind), abend = weich(16.5, 20, h);
    this.L = { s, sc, sky, bod, fog, zen, n, w, sonne, sicht: 1 - 0.45 * Math.max(x.nebel, x.schnee * 0.6, x.regen * 0.35), dunst: Math.min(1, x.nebel + fruehnebel), flackern, bogen: this.bogen,
      wolkenschatten: 0.62 * (1 - mond) * weich(0, 0.12, w) * weich(0.75, 0.4, w) * tag + 0.35 * weich(0.12, 0, w) * tag * (1 - mond),
      an: h < 5 ? 0.16 : h < 8 ? 0.4 : abend > 0 ? 0.12 + 0.55 * abend * (h > 22 ? 0.55 : 1) : 0.1 + 0.25 * w, hell: 0.53 + 0.47 * n + 0.1 * w * (1 - n),
      gras: jahrMix(j, [[0.95, 0.68, 0.9], [1.05, 0.6, 0.95], [1.25, 0.5, 0.8], [1.2, 0.5, 1.2]]), laub: jahrMix(j, [[1.6, 0.9, 0.8, 0], [1.1, 0.72, 0.9, 0], [1.3, 0.8, 0.6, 0.86], [2.1, 0.27, 1, 0.1]]), bluete: jahrMix(j, [1, 0, 0, 0]), blumen: jahrMix(j, [0.3, 0.2, 0.05, 0]), blatt: jahrMix(j, [0.4, 0.12, 1, 0.1]), jahr: Math.floor(j) };
    return this.L;
  }
}
