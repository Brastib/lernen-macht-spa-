// Voxel City – Stadtbusse, Müllwagen, Haltestellen und Müllsäcke. Alles aus Quadern wie in figuren.js, nur für das Bild.
import { SCHW, GRAU, HGRAU, WEISS, GLAS, CHROM, GELB, ORANGE, ROT, FARB, dun, hel, setze, teil, c3 } from './figuren.js';
import { G0, slotVon, tuer, hash } from './raster.js';
import { LINIENFARBEN } from './stadtleben.js';

const TAFEL = [1, 0.72, 0.15], SACK = [[0.18, 0.21, 0.25], [0.24, 0.37, 0.56], [0.88, 0.71, 0.18]];   // figuren.js lädt diese Datei: beim Laden noch nichts von dort benutzen
// B(a, h, b, …) setzt ein Teil, X(h, b, Abstand, …) dasselbe auf beiden Seiten. w, l = Breite und Länge
export function bus(B, X, f, w, l, stufe) {
  const c = LINIENFARBEN[f.farbe || 0], v = l / 2, voll = (f.gaeste || []).length; B(0, 0.34, 0, w, 0.95, l, c); B(0, 1.28, 0, w - 0.06, 1.0, l - 0.08, GLAS); B(0, 2.26, 0, w, 0.24, l, WEISS); if (stufe === 2) return;
  B(0, 1.26, 0, w + 0.02, 0.07, l + 0.02, WEISS); for (let i = 0; i < 6; i++) X(1.28, -v + 0.55 + i * (l - 1.1) / 5, w / 2, 1, 0.16, c); B(0, 2.0, v + 0.01, w - 0.4, 0.26, 0.06, SCHW); B(0, 2.05, v + 0.05, w - 0.7, 0.15, 0.03, TAFEL, 1.9); B(0, 2.5, -0.6, w - 0.5, 0.22, 2.4, HGRAU); if (stufe) return;
  // Türen rechts (zum Gehweg), beim Halten offen
  const auf = f.zust === 'dock' ? 0.42 : 0; for (const b of [v - 1.15, -0.5]) { B(-w / 2 - 0.01, 0.42, b, 0.05, 1.8, 1.24, auf ? SCHW : hel(GLAS)); for (const e of [-1, 1]) B(-w / 2 - 0.05, 0.42, b + e * (0.31 + auf), 0.05, 1.8, 0.58, CHROM); }
  B(0, 0.3, v, w + 0.03, 0.3, 0.14, dun(c)); B(0, 0.3, -v, w + 0.03, 0.3, 0.14, dun(c)); B(0, 0.95, -v - 0.02, 1.2, 0.26, 0.05, SCHW); for (const e of [-1, 1]) { B(e * (w / 2 + 0.16), 1.55, v - 0.05, 0.14, 0.42, 0.1, SCHW); B(e * 0.45, 1.34, v + 0.02, 0.6, 0.03, 0.03, SCHW, 1, -0.4); }
  for (let i = 0; i < Math.min(8, voll); i++) { const a = i & 1 ? 0.55 : -0.55, b = v - 2.3 - (i >> 1) * 1.35; for (const e of [w / 2 + 0.005]) { B(Math.sign(a) * e, 1.3, b, 0.03, 0.5, 0.42, FARB[(i * 5 + f.id) % FARB.length]); B(Math.sign(a) * e, 1.8, b, 0.03, 0.3, 0.3, [0.86, 0.66, 0.5]); } }   // Fahrgäste am Fenster
}
export function muellwagen(B, X, f, w, l, t, stufe) {
  const v = l / 2, c = ORANGE; B(0, 0.42, -0.4, w - 0.5, 0.24, l - 0.8, SCHW); B(0, 0.42, v - 0.85, w, 1.84, 1.6, c); B(0, 1.38, v - 0.09, w - 0.22, 0.72, 0.1, GLAS, 1, -0.08); X(1.4, v - 0.75, w / 2, 0.6, 0.8, GLAS); B(0, 0.7, -0.5, w + 0.06, 1.85, l - 2.9, WEISS); B(0, 0.62, -v + 0.62, w, 1.7, 1.2, c); if (stufe === 2) return;
  X(1.1, -0.5, w / 2 + 0.035, 0.3, l - 3, c, 1, 0.03); for (let i = 0; i < 4; i++) X(0.72, 0.75 - i * 0.85, w / 2 + 0.04, 1.8, 0.08, HGRAU, 1, 0.05); B(0, 2.55, -0.5, w - 0.3, 0.1, l - 3, HGRAU); B(0, 0.8, -v, w - 0.4, 0.95, 0.1, SCHW); B(0, 0.62, -v - 0.12, w, 0.14, 0.3, GELB);
  const blitz = f.zust === 'dock' || f.warn, q = t * 3 % 1 < 0.5; for (const e of [-1, 1]) { B(e * 0.7, 2.28, v - 0.8, 0.24, 0.2, 0.24, [1, 0.6, 0.05], blitz && (e > 0) === q ? 2 : 1.1); B(e * (w / 2 - 0.12), 0.7, -v - 0.06, 0.12, 1.5, 0.08, GRAU); }
  if (f.zust === 'dock') { const h = 0.5 + Math.abs(Math.sin(f.t * 1.8)) * 1.1; B(0.35, h, -v - 0.45, 0.62, 0.95, 0.6, c3('#3d6b4f'), 1, -h * 0.5); }   // Tonne wird gekippt
}
const R = {};
export function haltestelle(I, key, farben, nah) {   // Schild mit Linienfarben am Bordstein, Wartebereich gelb markiert
  const s = slotVon(key), p = tuer(s), r = s.pz ? 1 : -1; setze(R, p.x + 1, G0, p.z, s.pz ? 0 : Math.PI); const B = (a, h, b, sx, sy, sz, c, e) => teil(I, R, a * r, h, b, sx, sy, sz, c, e); B(0, 0, 0.78, 0.1, 3, 0.1, CHROM); B(0, 2.5, 0.78, 0.09, 0.8, 0.8, GELB, 1.25); if (!nah) return;
  B(0.06, 2.66, 0.78, 0.04, 0.46, 0.14, c3('#1f6b3a'), 1.2); B(-0.06, 2.66, 0.78, 0.04, 0.46, 0.14, c3('#1f6b3a'), 1.2); farben.forEach((c, i) => B(0, 2.2 - i * 0.24, 0.78, 0.12, 0.2, 0.62, c, 1.35)); B(0, 1.05, 0.78, 0.07, 0.6, 0.44, WEISS); B(3.4, 0.012, 0.95, 6.4, 0.02, 0.1, GELB);
}
export function saecke(I, b) {   // je voller, desto mehr Säcke neben der Haustür
  const s = slotVon(b.key), n = Math.min(9, Math.floor(b.muell / 12)), z = s.pz ? s.z0 + 15.5 : s.z0 + 0.5; for (let i = 0; i < n; i++) { const g = 0.36 + hash(i, b.id, 5) * 0.2, y = i > 5 ? 0.4 : 0, x = s.x0 + 9.9 + (i % 6) * 0.5 + (i > 5 ? 0.3 : 0); setze(R, x, G0 + y, z + (hash(i, b.id, 6) - 0.5) * 0.4, hash(i, b.id, 7) * 3); const c = SACK[i % 7 === 3 ? 2 : i % 5 === 1 ? 1 : 0]; teil(I, R, 0, 0, 0, g, g * 0.95, g, c); teil(I, R, 0, g * 0.95, 0, g * 0.35, 0.12, g * 0.35, dun(c)); }
  if (b.muell > 85) { setze(R, s.x0 + 13.6, G0, z, 0.4); teil(I, R, 0, 0, 0, 0.8, 0.5, 0.5, c3('#b58a55')); teil(I, R, 0, 0.5, 0, 0.5, 0.36, 0.4, ROT); }
}
