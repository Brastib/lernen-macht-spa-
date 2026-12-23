// Voxel City – Figuren: Bewohner, Hunde, Autos, Laster, Einsatzfahrzeuge, Baumaschinen. Alles besteht aus Quadern (Instanzen).
// Drei Genauigkeiten: nah (Gesicht, Knie, Räder), mittel, fern. Kennt keine Shader, schreibt nur in Instanz-Puffer { n, max, d }.
import { hash, G0 } from './raster.js';
import { TYP } from './verkehr.js';
import { ARTEN } from './bauplan.js';
import { MAT, M } from './material.js';
import { bus, muellwagen } from './wagen.js';

export const c3 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const l3 = (...h) => h.map(c3);
// ---------- Rahmen: Ort + Drehung (ry) + Kippen (rx). Teile werden relative zum Rahmen gesetzt ----------
export const rahmen = () => ({ x: 0, y: 0, z: 0, ry: 0, rx: 0, s: 0, c: 1, sp: 0, cp: 1 });
export function setze(f, x, y, z, ry = 0, rx = 0) { f.x = x; f.y = y; f.z = z; f.ry = ry; f.rx = rx; f.s = Math.sin(ry); f.c = Math.cos(ry); f.sp = Math.sin(rx); f.cp = Math.cos(rx); return f; }
export function gelenk(f, p, a, h, b, rx = 0) { const y = h * p.cp - b * p.sp, z = h * p.sp + b * p.cp; return setze(f, p.x + a * p.c + z * p.s, p.y + y, p.z - a * p.s + z * p.c, p.ry, p.rx + rx); }
export function teil(I, f, a, h, b, sx, sy, sz, c, e = 1, kipp = 0, dreh = 0) {   // Quader: Mitte unten bei (a, h, b) im Rahmen
  if (I.n >= I.max) return; const y = h * f.cp - b * f.sp, z = h * f.sp + b * f.cp, d = I.d; let o = I.n++ * 12;
  d[o++] = f.x + a * f.c + z * f.s; d[o++] = f.y + y; d[o++] = f.z - a * f.s + z * f.c; d[o++] = sx; d[o++] = sy; d[o++] = sz; d[o++] = f.ry + dreh; d[o++] = f.rx + kipp; d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o] = e;
}
const RS = rahmen();
export function stab(I, x1, y1, z1, x2, y2, z2, dick, c, e = 1) { const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, l = Math.hypot(dx, dy, dz) || 1; setze(RS, (x1 + x2) / 2, (y1 + y2) / 2 - dick / 2, (z1 + z2) / 2, Math.atan2(dx, dz), -Math.asin(dy / l)); teil(I, RS, 0, 0, 0, dick, dick, l, c, e); }
const DUNKEL = new WeakMap(), HELL = new WeakMap();
export const dun = (c) => { let d = DUNKEL.get(c); if (!d) DUNKEL.set(c, d = c.map((v) => v * 0.68)); return d; };
export const hel = (c) => { let d = HELL.get(c); if (!d) HELL.set(c, d = c.map((v) => v + (1 - v) * 0.32)); return d; };

export const FARB = l3('#d8433b', '#2f6fc4', '#34a05b', '#f0b429', '#8a55c9', '#ef7d2a', '#f4f1ea', '#3b4254', '#4fb3c9', '#e87fa5', '#7d9b4e', '#b5533c'), HOSE = l3('#2b3a5c', '#4a4c55', '#7a6648', '#33343c', '#506a86', '#8b8f98'), HAUT = l3('#f5d1b3', '#e6b48e', '#c58f64', '#9a6843', '#734b30'), HAAR = l3('#3b2618', '#1f1814', '#a8743a', '#8f9096', '#8c3b20', '#e0c070', '#5a3a22'), SCHUH = l3('#2a2320', '#f1f0ec', '#7a4a2c', '#c23b34');
export const SCHW = c3('#22252c'), GRAU = c3('#6d7683'), HGRAU = c3('#aeb5bf'), WEISS = c3('#f4f4f2'), GLAS = c3('#31465c'), CHROM = c3('#c9d0d8'), GELB = c3('#f2b81f'), ORANGE = c3('#ef7d2a'), ROT = c3('#d2261f'), BLAU = c3('#2f6fc4'), HOLZ = c3('#a8743f'), HOLZD = c3('#6d4527'), GRUEN = c3('#2f9a55');
const AUGE = c3('#1d1a1c'), MUND = c3('#a24a42'), WARN = c3('#d9f03a'), REFLEX = c3('#eef2f4'), REIFEN = c3('#1b1d22'), KASTEN = c3('#15181d');
// Arbeitskleidung: [Oberteil, Hose, Kopfbedeckung, Zubehör]
export const ROLLEN = { feuer: 'feuer', klinik: 'arzt', fabrik: 'arbeiter', lager: 'arbeiter', werk: 'bau', buero: 'buero', laden: 'verkauf', markt: 'verkauf', schule: 'lehrer', kraftwerk: 'arbeiter', polizei: 'polizei', muellhof: 'arbeiter', busdepot: 'arbeiter' };
const TRACHT = { dieb: l3('#2a2d36', '#23262d', '#1b1d22'), polizei: l3('#2b4a86', '#1f2a44', '#1f3566'), feuer: l3('#2c3140', '#2c3140', '#d2261f'), arzt: l3('#f4f7f8', '#7fb8c9', '#f4f7f8'), arbeiter: l3('#3f66a0', '#3f66a0', '#e0a92a'), bau: l3('#ef7d2a', '#3c4a63', '#f5c521'), buero: l3('#363d52', '#363d52', '#363d52'), verkauf: l3('#f1ede4', '#3c414d', '#2f9a55'), lehrer: l3('#8c6a4a', '#4a4c55', '#8c6a4a') };

const K = rahmen(), G = rahmen(), U = rahmen(), H = rahmen();
export const Figuren = {
  // o: pose ('steh' | 'sitz' | 'tipp' | 'liegt' | 'hammer' | 'schaufel' | 'traegt' | 'schlauch' | 'bett'), amp (0–1 Gehen), ph (Schrittphase), stufe (0 nah, 1 mittel, 2 fern), rolle, schirm
  person(I, x, y, z, d, look, t, o = {}) {
    const R = (k) => hash(look, k, 21), g = (0.93 + R(5) * 0.14) * (o.klein || 1), br = 0.92 + R(6) * 0.2, haut = HAUT[Math.floor(R(3) * HAUT.length)], haar = HAAR[Math.floor(R(4) * HAAR.length)], tr = TRACHT[o.rolle], hemd = tr ? tr[0] : FARB[Math.floor(R(1) * FARB.length)], hose = tr ? tr[1] : HOSE[Math.floor(R(2) * HOSE.length)], amp = o.amp || 0, ph = o.ph || 0, pose = o.pose || 'steh', sitzt = pose === 'sitz' || pose === 'tipp', liegt = pose === 'liegt' || pose === 'bett';
    const wipp = amp * Math.abs(Math.cos(ph)) * 0.05 * g + (amp ? 0 : Math.sin(t * 1.9 + look) * 0.006);
    if (liegt) setze(K, x + Math.sin(d) * 0.85 * g, y + 0.18, z + Math.cos(d) * 0.85 * g, d, -Math.PI / 2); else setze(K, x, y + wipp + (sitzt ? (o.h || 0.52) - 0.66 * g : 0), z, d, amp * 0.07 + (pose === 'schaufel' ? 0.3 + 0.15 * Math.sin(t * 5 + look) : 0));
    const B = (a, h, b, sx, sy, sz, c, e, k) => teil(I, K, a * g, h * g, b * g, sx * g, sy * g, sz * g, c, e, k), E = (f, a, h, b, sx, sy, sz, c, e, k) => teil(I, f, a * g, h * g, b * g, sx * g, sy * g, sz * g, c, e, k);
    if (o.stufe === 2) { B(0, 0, 0, 0.42, 0.74, 0.26, hose); B(0, 0.72, 0, 0.6 * br, 0.64, 0.32, hemd); B(0, 1.36, 0, 0.42, 0.42, 0.4, haut); B(0, 1.68, -0.02, 0.46, 0.14, 0.46, tr && tr[2] !== hemd ? tr[2] : haar); return; }
    const nah = !o.stufe, kleid = !tr && R(7) < 0.2, kurz = !tr && !kleid && R(8) < 0.3, bein = kleid || (!tr && R(9) < 0.18) ? haut : hose, schuh = tr ? SCHUH[0] : SCHUH[Math.floor(R(10) * 4)];
    // Beine mit Knie
    for (const e of [-1, 1]) {
      const p = ph + (e > 0 ? Math.PI : 0), huefte = sitzt ? -1.5 : liegt ? 0 : -Math.sin(p) * 0.62 * amp + (pose === 'schaufel' ? -0.3 - e * 0.15 : 0), knie = sitzt ? 1.5 : 0.95 * amp * Math.max(0, Math.cos(p));
      gelenk(G, K, e * 0.13 * br * g, 0.76 * g, 0, huefte);
      if (!nah) { E(G, 0, 0, 0, 0.21, sitzt ? -0.45 : -0.76, 0.23, bein); if (sitzt) { gelenk(U, G, 0, -0.42 * g, 0, 1.5); E(U, 0, 0, 0, 0.2, -0.42, 0.2, bein); } continue; }
      E(G, 0, 0, 0, 0.22, -0.4, 0.25, hose); gelenk(U, G, 0, -0.38 * g, 0, knie); E(U, 0, 0, 0, 0.19, -0.36, 0.21, bein); E(U, 0, -0.38, 0.05, 0.2, 0.11, 0.33, schuh); E(U, 0, -0.395, 0.05, 0.21, 0.035, 0.35, tr ? SCHW : WEISS);
    }
    // Rumpf
    const bw = 0.5 * br, th = 0.6; B(0, 0.75, 0, bw, th, 0.29, hemd);
    if (kleid) { B(0, 0.5, 0, bw + 0.08, 0.28, 0.36, hemd); B(0, 0.38, 0, bw + 0.15, 0.16, 0.42, dun(hemd)); } else if (nah) { B(0, 0.73, 0, bw + 0.02, 0.09, 0.31, o.rolle === 'feuer' ? GELB : SCHUH[0]); if (!tr || o.rolle === 'buero') B(0, 0.74, 0.155, 0.08, 0.07, 0.02, CHROM); }
    if (nah) {
      B(0, 1.32, 0, 0.17, 0.08, 0.17, haut); const art = tr ? o.rolle : Math.floor(R(11) * 6);
      if (art === 'buero') { B(0, 0.86, 0.146, 0.16, 0.48, 0.02, WEISS); B(0, 0.92, 0.158, 0.06, 0.4, 0.015, FARB[Math.floor(R(1) * 5)]); for (const e of [-1, 1]) B(e * 0.09, 0.95, 0.156, 0.07, 0.38, 0.02, dun(hemd)); }
      else if (art === 'bau' || art === 'feuer') { for (const h of [0.86, 1.08]) B(0, h, 0, bw + 0.02, 0.07, 0.31, art === 'bau' ? WARN : REFLEX, 1.15); B(0, 0.8, 0.15, 0.03, 0.52, 0.015, dun(hemd)); }
      else if (art === 'arzt') { B(0, 0.52, 0, bw + 0.05, 0.28, 0.33, hemd); B(0, 0.55, 0.168, 0.02, 0.78, 0.015, HGRAU); B(0.13, 1.08, 0.155, 0.1, 0.1, 0.02, ROT); B(0, 1.18, 0.16, 0.26, 0.03, 0.03, SCHW); B(-0.1, 0.98, 0.16, 0.03, 0.2, 0.03, SCHW); }
      else if (art === 'verkauf') { B(0, 0.56, 0.155, bw - 0.08, 0.58, 0.03, tr[2]); for (const e of [-1, 1]) B(e * 0.13, 1.1, 0.152, 0.05, 0.25, 0.02, tr[2]); B(0, 0.74, 0.175, 0.24, 0.13, 0.02, dun(tr[2])); }
      else if (art === 'arbeiter') { for (const e of [-1, 1]) B(e * 0.15, 1.02, 0, 0.07, 0.34, 0.31, CHROM); B(0, 0.8, 0.15, 0.3, 0.3, 0.02, dun(hemd)); }
      else if (art === 'lehrer') { B(0, 0.8, 0.15, 0.18, 0.52, 0.02, WEISS); B(0, 1.24, 0.16, 0.14, 0.06, 0.03, ROT); }
      else if (art === 0) { for (const h of [0.84, 1.0, 1.16]) B(0, h, 0, bw + 0.012, 0.07, 0.302, WEISS); } else if (art === 1) { B(0, 0.78, 0.146, 0.14, 0.55, 0.02, WEISS); B(0, 1.26, 0, bw * 0.7, 0.1, 0.33, dun(hemd)); } else if (art === 2) { B(0, 1.24, -0.1, 0.36, 0.14, 0.2, dun(hemd)); B(0, 0.8, 0.15, 0.3, 0.15, 0.02, dun(hemd)); for (const e of [-1, 1]) B(e * 0.05, 1.1, 0.152, 0.02, 0.16, 0.02, WEISS); } else if (art === 3) { B(0, 1.05, 0.15, 0.16, 0.16, 0.015, FARB[(look + 3) % FARB.length]); } else if (art === 4) B(0, 0.76, 0, bw + 0.012, 0.28, 0.302, dun(hemd));
    }
    // Arme mit Ellenbogen
    const aermel = tr || !kurz ? hemd : haut, schulter = bw / 2 + 0.075; let hx = 0, hy = 0, hz = 0;
    for (const e of [-1, 1]) {
      const p = ph + (e > 0 ? 0 : Math.PI); let o1 = Math.sin(p + Math.PI) * -0.55 * amp, u1 = -0.2 - 0.45 * amp;
      if (sitzt) { o1 = pose === 'tipp' ? -0.75 : -0.45; u1 = pose === 'tipp' ? -0.85 + Math.sin(t * 11 + e * 1.4 + look) * 0.07 : -0.7; } else if (liegt) { o1 = u1 = 0; } else if (pose === 'hammer') { o1 = e > 0 ? -1.25 + Math.sin(t * 8 + look) * 0.6 : -0.9; u1 = -0.6; } else if (pose === 'schaufel') { o1 = -0.8 - e * 0.25; u1 = -0.5; } else if (pose === 'traegt' || pose === 'schlauch' || pose === 'schiebt') { o1 = -0.95; u1 = -0.55; }
      else if (pose === 'jubelt') { o1 = -2.75 + Math.sin(t * 9 + look + e) * 0.3; u1 = -0.15; } else if (pose === 'redet') { o1 = -0.45 - (e > 0 ? 0.35 : 0) * (1 + Math.sin(t * 3.1 + look)); u1 = -0.9 + Math.sin(t * 4.3 + look + e) * 0.45; } else if (pose === 'zeigt' && e > 0) { o1 = -1.45 + Math.sin(t * 2 + look) * 0.08; u1 = -0.05; }
      else if (e > 0 && o.schirm) { o1 = -0.5; u1 = -1.9; } else if (e > 0 && !amp && !tr && R(12) < 0.35) { o1 = -0.45; u1 = -1.7; }
      gelenk(G, K, e * schulter * g, 1.31 * g, 0, o1); if (!nah) { E(G, 0, 0, 0, 0.14, -0.58, 0.17, hemd); if (e > 0) { hx = G.x; hy = G.y - 0.4 * g; hz = G.z; } continue; }
      E(G, 0, 0.02, 0, 0.16, -0.32, 0.19, hemd); gelenk(U, G, 0, -0.29 * g, 0, u1); E(U, 0, 0, 0, 0.13, -0.24, 0.15, aermel); E(U, 0, -0.23, 0, 0.13, -0.12, 0.14, o.rolle === 'arbeiter' || o.rolle === 'bau' || o.rolle === 'feuer' ? HOLZ : haut); gelenk(H, U, 0, -0.3 * g, 0, 0); if (e > 0) { hx = H.x; hy = H.y; hz = H.z;
        if (pose === 'hammer') { E(U, 0, -0.32, 0.2, 0.05, 0.05, 0.5, HOLZ); E(U, 0, -0.4, 0.44, 0.1, 0.2, 0.12, GRAU); } else if (pose === 'schaufel') { E(U, -0.12, -1, 0.1, 0.05, 1.1, 0.05, HOLZ); E(U, -0.12, -1.25, 0.1, 0.26, 0.32, 0.05, GRAU); } else if (u1 === -1.7) { E(U, 0, -0.44, 0.04, 0.12, 0.2, 0.03, SCHW); E(U, 0, -0.43, 0.02, 0.1, 0.17, 0.01, [0.55, 0.8, 1], 1.6); } else if (o.rolle === 'buero' && !sitzt && !liegt) { E(U, 0, -0.62, 0, 0.1, 0.27, 0.42, HOLZD); E(U, 0, -0.36, 0, 0.05, 0.05, 0.14, SCHW); } else if (!tr && !sitzt && !liegt && amp && R(13) < 0.16) { E(U, 0, -0.66, 0, 0.18, 0.32, 0.26, FARB[(look + 5) % FARB.length]); } }
    }
    if (o.rolle === 'dieb') { B(0.2, 0.9, -0.36, 0.5, 0.56, 0.42, HOLZ); B(0.2, 1.46, -0.3, 0.16, 0.12, 0.16, HOLZD); }
    if (pose === 'traegt') B(0, 0.92, 0.42, 0.62, 0.32, 0.36, o.kiste || HOLZ);
    if (nah && !tr && !liegt && !sitzt && R(14) < 0.2) { const c = FARB[(look + 7) % FARB.length]; B(0, 0.82, -0.24, 0.36, 0.46, 0.2, c); B(0, 0.86, -0.36, 0.26, 0.2, 0.06, dun(c)); for (const e of [-1, 1]) B(e * 0.15, 0.9, 0.15, 0.05, 0.42, 0.02, dun(c)); }
    // Kopf: schaut sich um, blinzelt
    gelenk(H, K, 0, 1.38 * g, 0, -amp * 0.05 + (pose === 'tipp' ? 0.16 : 0)); if (!liegt && !amp) { const u = Math.sin(t * 0.55 + look * 1.7); setze(H, H.x, H.y, H.z, H.ry + (Math.abs(u) > 0.55 ? Math.sign(u) * (Math.abs(u) - 0.55) * 1.3 : 0), H.rx); }
    const Q = (a, h, b, sx, sy, sz, c, e) => E(H, a, h, b, sx, sy, sz, c, e); Q(0, 0, 0, 0.43, 0.41, 0.4, haut);
    const helm = o.rolle === 'bau' || o.rolle === 'feuer' || o.helm, kappe = o.rolle === 'arbeiter' || o.rolle === 'dieb' || o.rolle === 'polizei' || (!tr && R(15) < 0.12), stil = Math.floor(R(16) * 8);
    if (nah) {
      const zu = pose === 'bett' || (t * 0.37 + R(17)) % 1 < 0.035; for (const e of [-1, 1]) { Q(e * 0.1, zu ? 0.2 : 0.17, 0.2, 0.065, zu ? 0.02 : 0.085, 0.02, AUGE); Q(e * 0.1, 0.285, 0.2, 0.1, 0.025, 0.02, haar); Q(e * 0.22, 0.14, 0, 0.04, 0.11, 0.1, haut); } Q(0, 0.12, 0.21, 0.07, 0.07, 0.05, dun(haut)); Q(0, 0.055, 0.2, 0.13, 0.03, 0.015, MUND);
      if (R(18) < 0.22) { for (const e of [-1, 1]) { Q(e * 0.1, 0.15, 0.215, 0.14, 0.02, 0.02, SCHW); Q(e * 0.1, 0.27, 0.215, 0.14, 0.02, 0.02, SCHW); Q(e * 0.17, 0.15, 0.215, 0.02, 0.13, 0.02, SCHW); } Q(0, 0.22, 0.22, 0.07, 0.02, 0.02, SCHW); }
      if ((stil === 0 || stil === 3) && R(19) < 0.55) { Q(0, -0.03, 0.03, 0.45, 0.09, 0.38, haar); Q(0, 0.09, 0.2, 0.2, 0.03, 0.03, haar); }
    }
    if (helm) { const c = tr ? tr[2] : GELB; Q(0, 0.3, 0, 0.5, 0.17, 0.48, c); Q(0, 0.46, 0, 0.34, 0.06, 0.36, hel(c)); Q(0, 0.29, 0.06, 0.52, 0.04, 0.62, dun(c)); if (o.rolle === 'feuer') Q(0, 0.2, -0.24, 0.42, 0.14, 0.05, dun(c)); return; }
    if (kappe) { const c = tr ? tr[2] : FARB[(look + 2) % FARB.length]; Q(0, 0.31, -0.01, 0.46, 0.14, 0.44, c); Q(0, 0.31, 0.29, 0.38, 0.04, 0.2, dun(c)); if (nah) Q(0, 0.1, -0.2, 0.44, 0.2, 0.05, haar); }
    else if (stil === 3) { if (nah) { Q(0, 0.12, -0.19, 0.46, 0.14, 0.08, haar); for (const e of [-1, 1]) Q(e * 0.215, 0.14, -0.08, 0.04, 0.12, 0.2, haar); } }
    else if (stil === 4) { Q(0, 0.27, -0.03, 0.62, 0.32, 0.56, haar); Q(0, 0.08, -0.15, 0.58, 0.3, 0.3, haar); }
    else {
      Q(0, 0.35, -0.01, 0.47, 0.12, 0.45, haar); Q(0, 0.12, -0.19, 0.47, 0.26, 0.09, haar); if (nah) { for (const e of [-1, 1]) Q(e * 0.225, 0.2, -0.07, 0.035, 0.18, 0.25, haar); Q(R(20) < 0.5 ? 0.09 : -0.09, 0.33, 0.19, 0.26, 0.09, 0.05, haar); }
      if (stil === 1 || stil === 6) { Q(0, -0.18, -0.2, 0.46, 0.34, 0.1, haar); if (nah) for (const e of [-1, 1]) Q(e * 0.225, -0.12, -0.05, 0.05, 0.34, 0.16, haar); } else if (stil === 2) Q(0, 0.42, -0.12, 0.22, 0.19, 0.22, haar); else if (stil === 5) { Q(0, 0.24, -0.27, 0.13, 0.12, 0.1, haar); Q(0, -0.12 , -0.31, 0.12, 0.38, 0.09, haar); }
    }
    if (o.schirm) { const c = FARB[(look >>> 2) % FARB.length]; setze(H, hx, hy, hz, d, 0.06); teil(I, H, 0, -0.12, 0, 0.045, 1.25, 0.045, GRAU); teil(I, H, 0, 1.02, 0, 1.36, 0.07, 1.36, c); teil(I, H, 0, 1.02, 0, 1.36, 0.075, 1.36, c, 1, 0, Math.PI / 4); teil(I, H, 0, 1.09, 0, 0.95, 0.08, 0.95, hel(c)); teil(I, H, 0, 1.17, 0, 0.5, 0.08, 0.5, c); teil(I, H, 0, 1.25, 0, 0.06, 0.1, 0.06, SCHW); }
  },
  hund(I, x, z, d, look, t, ph, amp, y = G0) {
    const c = l3('#a8743f', '#3a2f2a', '#efe6d6', '#c9a06a')[look & 3], g = 0.8 + (look >>> 2 & 3) * 0.12; setze(K, x, y, z, d); const B = (a, h, b, sx, sy, sz, q, k = 0) => teil(I, K, a * g, h * g, b * g, sx * g, sy * g, sz * g, q, 1, k);
    for (const a of [-1, 1]) for (const b of [-1, 1]) B(a * 0.09, 0.3, b * 0.24, 0.09, -0.3, 0.1, dun(c), Math.sin(ph * 1.6 + (a * b > 0 ? 0 : Math.PI)) * 0.6 * amp);
    B(0, 0.27, 0, 0.28, 0.25, 0.68, c); B(0, 0.42, 0.42, 0.25, 0.25, 0.26, c); B(0, 0.43, 0.6, 0.14, 0.12, 0.16, hel(c)); B(0, 0.52, 0.68, 0.07, 0.06, 0.04, SCHW); B(0, 0.4, 0.29, 0.27, 0.08, 0.06, ROT); for (const a of [-1, 1]) { B(a * 0.12, 0.6, 0.38, 0.07, 0.14, 0.1, dun(c)); B(a * 0.07, 0.56, 0.555, 0.04, 0.05, 0.02, AUGE); }
    setze(H, K.x - K.s * 0.34 * g, y + 0.48 * g, K.z - K.c * 0.34 * g, d + Math.sin(t * 12 + look) * 0.45, 0.7); teil(I, H, 0, 0, -0.12 * g, 0.07 * g, 0.07 * g, 0.28 * g, c);
  },
  // ---------- Fahrzeuge ----------
  rad(I, a, b, r, br, dreh, lenk = 0) {   // achteckig, dreht sich mit der gefahrenen Strecke
    gelenk(G, K, a, r, b); setze(G, G.x, G.y, G.z, K.ry + lenk, 0); setze(U, G.x, G.y, G.z, G.ry, dreh); for (let i = 0; i < 2; i++) { if (i) setze(U, G.x, G.y, G.z, G.ry, dreh + Math.PI / 4); teil(I, U, 0, -r * 0.96, 0, br - i * 0.01, r * 1.92, r * 0.8, REIFEN); teil(I, U, 0, -r * 0.4, 0, br - i * 0.01, r * 0.8, r * 1.92, REIFEN); } const s = Math.sign(a) * (br / 2 - 0.01); teil(I, U, s, -r * 0.6, 0, 0.05, r * 1.2, r * 0.5, CHROM); teil(I, U, s, -r * 0.25, 0, 0.06, r * 0.5, r * 1.2, CHROM); teil(I, U, s, -r * 0.42, 0, 0.04, r * 0.84, r * 0.84, HGRAU); teil(I, U, s * 1.15, -r * 0.16, 0, 0.05, r * 0.32, r * 0.32, GRAU);
  },
  auto(I, f, t, n, stufe = 0) {
    const T = TYP[f.typ], l = T.l, lk = f.typ === 'lkw', fw = f.typ === 'feuer', rw = f.typ === 'rettung', bu = f.typ === 'bus', mu = f.typ === 'muell', gross = lk || fw || bu || mu, w = bu ? 2.2 : gross ? 2 : 1.8;
    let v = this.fzBild.get(f); if (!v) this.fzBild.set(f, v = { d: f.d, v: f.v, lenk: 0, nick: 0, weg: 0, x: f.x, z: f.z, leiter: 0 });
    const strecke = Math.hypot(f.x - v.x, f.z - v.z), dd = Math.atan2(Math.sin(f.d - v.d), Math.cos(f.d - v.d)); if (strecke < 6) v.weg += strecke; if (strecke > 0.002) v.lenk += (Math.max(-0.5, Math.min(0.5, dd / strecke * 2.4)) - v.lenk) * 0.25; v.nick += (Math.max(-0.035, Math.min(0.035, (v.v - f.v) * 0.12)) - v.nick) * 0.15; v.v = f.v; v.d = f.d; v.x = f.x; v.z = f.z;
    setze(K, f.x, G0, f.z, f.d); const dreh = v.weg / (gross ? 0.46 : 0.36);
    const farbe = lk ? [c3('#e39a2c'), BLAU, GRUEN, WEISS][f.farbe & 3] : fw ? ROT : rw || f.polizei ? WEISS : (f.farbe >>> 0) % 13 === 5 ? c3('#f4c21d') : AUTO[(f.farbe >>> 0) % AUTO.length], d = dun(farbe);
    const B = (a, h, b, sx, sy, sz, c, e, k) => teil(I, H, a, h, b, sx, sy, sz, c, e, k), X = (h, b, sx, sy, sz, c, e, k) => { for (const a of [-1, 1]) teil(I, H, a * sx, h, b, k || 0.05, sy, sz, c, e); };   // X: beide Seiten, sx = Abstand von der Mitte
    if (stufe < 2) { const r = gross ? 0.46 : 0.36, ach = gross ? [l * 0.33, -l * 0.18, -l * 0.35] : [l * 0.31, -l * 0.3]; if (stufe) for (const b of ach) for (const a of [-1, 1]) teil(I, K, a * (w / 2 - 0.12), 0, b, 0.28, r * 2, r * 1.9, REIFEN); else ach.forEach((b, i) => { for (const a of [-1, 1]) this.rad(I, a * (w / 2 - 0.12), b, r, 0.28, dreh, i ? 0 : v.lenk); }); } else teil(I, K, 0, 0, 0, w - 0.1, 0.4, l * 0.8, REIFEN);
    setze(H, f.x, G0, f.z, f.d, stufe || f.parkt ? 0 : v.nick);
    if (bu) bus(B, X, f, w, l, stufe); else if (mu) muellwagen(B, X, f, w, l, t, stufe); else if (gross) this.laster(B, X, f, l, w, farbe, d, t, stufe, v, I); else if (rw) this.rettungswagen(B, X, l, w, stufe); else this.pkw(B, X, f, l, w, farbe, d, stufe);
    // Lichter: Scheinwerfer, Rücklicht, Bremse, Blinker
    const an = t * 2.6 % 1 < 0.5, hv = gross ? 0.72 : 0.6, licht = f.parkt ? 1 : n > 0.3 ? 2 : 1.15; if (stufe < 2 || n > 0.3) for (const a of [-1, 1]) {
      B(a * (w / 2 - 0.26), hv, l / 2 + 0.01, 0.34, 0.2, 0.06, [1, 0.96, 0.82], licht); B(a * (w / 2 - 0.24), hv, -l / 2 - 0.01, 0.3, 0.2, 0.06, f.brems && !f.parkt ? [1, 0.12, 0.08] : [0.62, 0.06, 0.06], f.brems && !f.parkt ? 2 : f.parkt ? 1 : 1 + n * 0.6);
      if (an && (f.warn || f.blink === (a < 0 ? 1 : -1))) for (const e of [1, -1]) B(a * (w / 2 - 0.04), hv, e * (l / 2 - 0.06), 0.14, 0.2, 0.2, [1, 0.6, 0.05], 2);
    }
    if (f.sirene) { const q = t * 5 % 1 < 0.5; for (const a of [-1, 1]) B(a * 0.42, gross ? 2.62 : 2.36, l / 2 - (gross ? 1 : 1.35), 0.5, 0.2, 0.34, [0.15, 0.42, 1], (a > 0) === q ? 2 : 1.1); if (stufe < 2) for (const a of [-1, 1]) B(a * 0.45, 1.0, l / 2 + 0.04, 0.16, 0.1, 0.05, [0.2, 0.45, 1], (a > 0) === q ? 1.1 : 2); }
    if (n > 0.3 && !f.parkt) this.box(this.blend, f.x + K.s * (l / 2 + 3.4), G0 + 0.06, f.z + K.c * (l / 2 + 3.4), 2.3, 0.02, 6.4, f.d, 0, [1, 0.92, 0.66], 1 + 0.5 * n);
  },
  pkw(B, X, f, l, w, c, d, stufe) {   // Limousine, Kombi, Kleinwagen, Geländewagen, Pritsche; Gelb = Taxi
    const taxi = !f.polizei && (f.farbe >>> 0) % 13 === 5, k = f.polizei ? 1 : taxi ? 0 : (f.farbe >>> 3) % 5, hoch = k === 3 ? 0.12 : 0, kl = [0.44, 0.6, 0.52, 0.6, 0.32][k] * l, kz = [-0.22, -0.52, -0.3, -0.42, 0.2][k], y = 0.3 + hoch, dachy = [1.36, 1.38, 1.46, 1.6, 1.46][k];
    B(0, y, 0, w, 0.44, l - 0.12, c); if (stufe === 2) { B(0, 0.74, kz, w - 0.2, dachy - 0.74, kl, GLAS); B(0, dachy - 0.04, kz, w - 0.24, 0.1, kl * 0.86, c); return; }
    const vorn = l / 2 - (kz + kl / 2), hint = l / 2 + (kz - kl / 2);
    B(0, y + 0.44, l / 2 - vorn / 2 - 0.04, w - 0.12, 0.12, vorn, c); if (k === 4) { B(0, y + 0.44, -l / 2 + hint / 2, w - 0.3, 0.02, hint - 0.15, SCHW); for (const a of [-1, 1]) B(a * (w / 2 - 0.09), y + 0.42, -l / 2 + hint / 2, 0.14, 0.2, hint, c); B(0, y + 0.42, -l / 2 + 0.12, w - 0.1, 0.2, 0.12, c); } else if (hint > 0.3) B(0, y + 0.44, -l / 2 + hint / 2 + 0.04, w - 0.12, 0.14, hint, c);
    // Kabine: schräge Scheiben, Holme, Dach
    const u = y + 0.5, hh = dachy - u; B(0, u, kz, w - 0.26, hh, kl - 0.36, GLAS); B(0, u - 0.02, kz + kl / 2 - 0.2, w - 0.3, hh * 1.12, 0.1, hel(GLAS), 1, -0.5); if (k !== 4) B(0, u - 0.02, kz - kl / 2 + 0.2, w - 0.3, hh * 1.1, 0.1, GLAS, 1, k === 1 || k === 3 ? 0.16 : 0.5);
    B(0, dachy, kz - 0.02, w - 0.24, 0.08, kl - 0.5, c); for (const b of [kz + kl * 0.04, ...(k === 1 || k === 3 ? [kz - kl * 0.27] : [])]) X(u, b, w / 2 - 0.12, hh, 0.1, c); if (stufe) return;
    for (const a of [-1, 1]) { B(a * (w / 2 - 0.16), u, kz + kl / 2 - 0.18, 0.08, hh * 1.12, 0.12, c, 1, -0.5); B(a * (w / 2 + 0.06), u + 0.06, kz + kl / 2 - 0.42, 0.18, 0.14, 0.1, c); B(a * (w / 2 + 0.06), u + 0.07, kz + kl / 2 - 0.48, 0.14, 0.11, 0.02, CHROM); }
    B(0, y - 0.04, l / 2 - 0.06, w + 0.02, 0.2, 0.16, k === 3 ? SCHW : d); B(0, y - 0.04, -l / 2 + 0.06, w + 0.02, 0.2, 0.16, k === 3 ? SCHW : d); B(0, y + 0.2, l / 2 - 0.03, 0.86, 0.17, 0.08, SCHW); B(0, y + 0.265, l / 2 - 0.02, 0.8, 0.03, 0.08, CHROM); for (const e of [1, -1]) { B(0, y + 0.03, e * (l / 2 + 0.03), 0.5, 0.12, 0.03, WEISS); B(-0.225 * e, y + 0.03, e * (l / 2 + 0.035), 0.06, 0.12, 0.03, BLAU); }
    for (const b of [l * 0.31, -l * 0.3]) X(y - 0.02, b, w / 2, 0.36, 0.86, KASTEN, 1, 0.02); X(y, 0, w / 2, 0.1, l * 0.3, d, 1, 0.03); X(y + 0.12, kz + kl * 0.04, w / 2 + 0.002, 0.34, 0.025, d, 1, 0.01); X(y + 0.12, kz + kl * 0.36, w / 2 + 0.002, 0.34, 0.025, d, 1, 0.01); X(y + 0.33, kz + kl * 0.1, w / 2 + 0.01, 0.045, 0.2, CHROM, 1, 0.03); B(0.5, y - 0.1, -l / 2 - 0.02, 0.12, 0.08, 0.14, GRAU);
    if (f.polizei) { X(y + 0.16, 0, w / 2 + 0.006, 0.2, l - 0.3, BLAU, 1, 0.012); B(0, y + 0.57, l / 2 - vorn / 2 - 0.04, w * 0.5, 0.02, vorn * 0.8, BLAU); B(0, dachy + 0.08, kz + kl * 0.1, 1.1, 0.08, 0.3, SCHW); for (const a of [-1, 1]) B(a * 0.38, dachy + 0.14, kz + kl * 0.1, 0.36, 0.16, 0.28, [0.15, 0.42, 1], 1.3); } else if (taxi) { B(0, dachy + 0.08, kz + 0.05, 0.62, 0.18, 0.24, [1, 0.95, 0.6], 1.6); for (let i = 0; i < 6; i++) X(y + 0.24 + (i & 1) * 0.07, -0.75 + i * 0.3, w / 2 + 0.006, 0.07, 0.3, SCHW, 1, 0.012); } else if (k === 1 || k === 3) for (const a of [-1, 1]) B(a * 0.6, dachy + 0.09, kz, 0.05, 0.05, kl * 0.62, CHROM); if (k === 3) { B(0, y + 0.1, -l / 2 - 0.1, 0.62, 0.62, 0.18, REIFEN); B(0, y + 0.25, -l / 2 - 0.2, 0.32, 0.32, 0.04, CHROM); } if (k === 2) B(0.55, dachy + 0.05, kz - kl * 0.3, 0.03, 0.42, 0.03, SCHW, 1, -0.4);
  },
  laster(B, X, f, l, w, c, d, t, stufe, v, I) {
    const fw = f.typ === 'feuer', vz = l / 2 - 0.85, last = f.last, bau = !fw && (f.farbe & 3) === 3;
    B(0, 0.42, -0.4, w - 0.5, 0.24, l - 0.8, SCHW); B(0, 0.42, vz, w, 0.9, 1.7, c); B(0, 1.3, vz - 0.06, w, 0.96, 1.56, c); B(0, 2.24, vz - 0.12, w - 0.14, 0.1, 1.4, c); B(0, 1.38, l / 2 - 0.09, w - 0.22, 0.72, 0.1, GLAS, 1, -0.08); X(1.4, vz + 0.1, w / 2, 0.6, 0.86, GLAS);
    if (!stufe) {
      B(0, 0.3, l / 2 - 0.02, w + 0.04, 0.3, 0.2, fw ? WEISS : d); B(0, 0.72, l / 2 - 0.01, 0.9, 0.36, 0.06, SCHW); for (const h of [0.8, 0.92, 1.0]) B(0, h, l / 2 + 0.015, 0.84, 0.035, 0.05, CHROM); B(0, 2.08, l / 2 + 0.04, w - 0.1, 0.07, 0.3, d, 1, 0.25); X(0.5, vz + 0.02, w / 2 + 0.005, 0.8, 0.03, d, 1, 0.01); X(0.5, vz - 0.72, w / 2 + 0.005, 0.8, 0.03, d, 1, 0.01); X(1.12, vz - 0.5, w / 2 + 0.02, 0.05, 0.2, CHROM, 1, 0.03); for (const a of [-1, 1]) { B(a * (w / 2 + 0.16), 1.5, l / 2 - 0.14, 0.14, 0.46, 0.1, SCHW); B(a * (w / 2 + 0.08), 1.86, l / 2 - 0.2, 0.2, 0.04, 0.04, SCHW); B(a * 0.45, 1.42, l / 2 - 0.02, 0.6, 0.03, 0.03, SCHW, 1, -0.4); }
      X(0.32, -0.05, w / 2 - 0.22, 0.34, 0.9, fw ? SCHW : CHROM, 1, 0.34); for (const e of [1, -1]) B(0, 0.36, e * (l / 2 + (e > 0 ? 0.1 : 0.02)), 0.52, 0.13, 0.03, WEISS); B(0, 0.36, -l / 2 + 0.06, w, 0.16, 0.14, SCHW); if (!fw) { B(w / 2 - 0.18, 0.7, vz - 0.95, 0.14, 1.9, 0.14, CHROM); }
    }
    const bz = -0.92, bl = l - 2.05;
    if (fw) {
      B(0, 0.66, bz, w, 1.5, bl, c); B(0, 0.86, bz, w + 0.02, 0.16, bl, WEISS); B(0, 1.06, bz, w + 0.02, 0.08, bl, GELB); if (stufe < 2) { for (let i = 0; i < 4; i++) { const b = bz - bl / 2 + 0.66 + i * (bl - 0.4) / 4; X(1.22, b, w / 2 + 0.005, 0.8, (bl - 0.9) / 4, HGRAU, 1, 0.03); if (!stufe) for (const h of [1.38, 1.58, 1.78]) X(h, b, w / 2 + 0.015, 0.03, (bl - 0.9) / 4, GRAU, 1, 0.03); } B(0, 1.0, -l / 2 + 0.08, 0.9, 0.9, 0.06, HGRAU); }
      // Drehleiter: hebt sich beim Löschen
      const s = f.loescht ? 1 : 0; v.leiter += (s - v.leiter) * 0.03; const kipp = -0.02 - v.leiter * 0.75, ziel = f.loescht && f.zielX !== undefined ? 0 : 0; B(0, 2.16, -l / 2 + 1.1, 1, 0.22, 1, SCHW); setze(U, H.x, H.y, H.z, H.ry + ziel, H.rx); gelenk(G, H, 0, 2.42, -l / 2 + 1.1, kipp); const L = bl + 1.0; for (const a of [-1, 1]) { teil(I, G, a * 0.3, 0, L / 2 - 0.5, 0.08, 0.08, L, CHROM); teil(I, G, a * 0.3, 0.2, L / 2 - 0.5, 0.05, 0.05, L, HGRAU); } if (stufe < 2) for (let i = 0; i < 10; i++) teil(I, G, 0, 0.02, -0.4 + i * L / 10, 0.6, 0.05, 0.06, HGRAU); teil(I, G, 0, -0.05, L - 0.5, 0.75, 0.55, 0.5, c); gelenk(U, G, 0, 0.3, L - 0.4); v.spitze = [U.x, U.y, U.z];
    } else if (bau || (last && last.mat != null)) {
      const m = last ? last.mat : -1; if (m !== 0) { B(0, 0.7, bz, w, 0.12, bl, HOLZD); for (const e of [-1, 1]) { B(e * (w / 2 - 0.04), 0.82, bz, 0.07, m < 0 ? 0.3 : 0.24, bl, d); } B(0, 0.82, bz + bl / 2 - 0.05, w, 0.9, 0.08, d); B(0, 0.82, bz - bl / 2 + 0.05, w, 0.3, 0.08, d); }
      if (m === 0) {   // Betonmischer: Trommel dreht sich um die Längsachse
        B(0, 0.7, bz, 1.2, 0.3, bl, c); setze(G, H.x, H.y, H.z, H.ry, 0); const lauf = [0.5, 0.72, 0.86, 0.9, 0.86, 0.74, 0.56, 0.4], q = (bl - 0.5) / lauf.length; lauf.forEach((r, i) => {   // acht Ringe, jeder achteckig, abwechselnd hell und farbig
          const b = bz + bl / 2 - 0.35 - (i + 0.5) * q, cc = i === 2 || i === 5 ? ORANGE : i & 1 ? c : hel(HGRAU); gelenk(U, G, 0, 1.68 + (bz - b) * 0.09, b); for (let e = 0; e < 2; e++) { setze(U, U.x, U.y, U.z, H.ry + Math.PI / 2, t * 1.6 + e * Math.PI / 4 + i * 0.12); teil(I, U, 0, -r, 0, q + 0.04 - e * 0.01, 2 * r, r * 0.83, cc); teil(I, U, 0, -r * 0.415, 0, q + 0.04 - e * 0.01, r * 0.83, 2 * r, cc); } });
        B(0, 1.0, bz - bl / 2 - 0.05, 0.5, 0.9, 0.12, GRAU, 1, 0.5); B(0, 0.9, bz + bl / 2 - 0.12, 0.9, 0.7, 0.2, GRAU);
      } else if (m === 1) for (let i = 0; i < 3; i++) { const b = bz - 1.45 + i * 1.45, z = MAT[M.ziegel].c; B(0, 0.84, b, 1.6, 0.12, 1.2, HOLZ); for (let q = 0; q < 3; q++) B((q & 1) * 0.04, 0.96 + q * 0.3, b, 1.5, 0.27, 1.12, q & 1 ? dun(z) : z); if (stufe < 1) B(0, 0.96, b, 1.54, 0.92, 0.06, SCHW); }
      else if (m === 2) { for (let i = 0; i < 6; i++) { const a = -0.62 + (i % 3) * 0.6, h = 0.86 + Math.floor(i / 3) * 0.36; B(a, h, bz - 0.25, 0.42, 0.06, bl + 0.5, GRAU); B(a, h + 0.05, bz - 0.25, 0.08, 0.22, bl + 0.5, dun(GRAU)); B(a, h + 0.26, bz - 0.25, 0.42, 0.06, bl + 0.5, STAHL); } B(0.62, 0.9, -l / 2 - 0.42, 0.12, 0.35, 0.03, ROT); }
      else if (m === 3) { for (let i = 0; i < 9; i++) { const a = -0.62 + (i % 3) * 0.6 + (Math.floor(i / 3) & 1) * 0.05, h = 0.84 + Math.floor(i / 3) * 0.33; B(a, h, bz, 0.54, 0.3, bl - 0.3, i & 1 ? HOLZ : hel(HOLZ)); } for (const b of [bz - 1.4, bz + 1.2]) { X(0.8, b, w / 2 - 0.06, 1.15, 0.1, SCHW, 1, 0.08); B(0, 1.84, b, w - 0.1, 0.04, 0.08, ORANGE); } }
      else if (m === 4) { B(0, 0.84, bz, 0.3, 1.3, bl - 0.4, HOLZ); for (const a of [-1, 1]) for (let i = 0; i < 2; i++) for (const b of [-1, 1]) B(a * (0.3 + i * 0.14), 0.86, bz + b * bl * 0.23, 0.06, 1.3, bl * 0.42, i ? [0.72, 0.9, 0.97] : [0.5, 0.75, 0.88]); }
    } else {
      const k = last ? WEISS : c3('#e2e5ea'); B(0, 0.7, bz, w + 0.1, 1.95, bl, k); if (stufe === 2) return; B(0, 2.6, bz, w + 0.14, 0.08, bl + 0.04, HGRAU); B(0, 0.68, bz, w + 0.14, 0.1, bl + 0.04, HGRAU); B(0, 2.3, vz - 0.35, w - 0.3, 0.32, 0.8, c, 1, 0.3); X(1.0, bz, w / 2 + 0.055, 0.34, bl - 0.1, c, 1, 0.03); X(1.42, bz, w / 2 + 0.055, 0.1, bl - 0.1, hel(c), 1, 0.03);
      if (!stufe) { for (const e of [-1, 1]) { B(e * 0.5, 0.86, -l / 2 - 0.02, 0.92, 1.65, 0.05, WEISS); B(e * 0.12, 0.9, -l / 2 - 0.05, 0.05, 1.55, 0.04, CHROM); } X(1.62, bz, w / 2 + 0.065, 0.62, 0.62, ORANGE, 1, 0.03); X(1.72, bz, w / 2 + 0.08, 0.42, 0.08, WEISS, 1, 0.03); X(1.88, bz, w / 2 + 0.08, 0.08, 0.6, WEISS, 1, 0.03); }
    }
  },
  rettungswagen(B, X, l, w, stufe) {
    const g = l / 2; B(0, 0.32, 0, w, 0.6, l - 0.1, WEISS); B(0, 0.9, -0.62, w + 0.08, 1.35, l - 1.75, WEISS); B(0, 0.9, g - 1.2, w - 0.04, 1.05, 1.1, WEISS); B(0, 0.96, g - 0.6, w - 0.2, 0.92, 0.1, GLAS, 1, -0.45); B(0, 0.9, g - 0.3, w - 0.1, 0.12, 0.6, WEISS); X(1.2, g - 1.3, w / 2 - 0.02, 0.5, 0.7, GLAS); B(0, 0.78, 0, w + 0.03, 0.16, l - 0.14, ROT); B(0, 0.6, 0, w + 0.03, 0.12, l - 0.14, WARN, 1.1); B(0, 2.24, -0.62, w - 0.1, 0.08, l - 1.9, HGRAU); if (stufe) return;
    X(1.28, -0.9, w / 2 + 0.05, 0.72, 0.22, ROT, 1, 0.03); X(1.53, -0.9, w / 2 + 0.05, 0.22, 0.72, ROT, 1, 0.03); X(1.55, -2.0, w / 2 + 0.05, 0.4, 0.6, GLAS, 1, 0.03); for (const e of [-1, 1]) { B(e * 0.46, 1.0, -g + 0.2, 0.84, 1.18, 0.06, WEISS); B(e * 0.46, 1.6, -g + 0.16, 0.6, 0.4, 0.05, GLAS); B(e * (w / 2 + 0.08), 1.2, g - 0.85, 0.16, 0.24, 0.1, SCHW); B(e * 0.6, 2.24, -g + 0.35, 0.3, 0.14, 0.2, [0.15, 0.42, 1], 1.2); }
    B(0, 1.1, -g + 0.15, 0.03, 1.0, 0.05, GRAU); B(0, 0.28, g - 0.06, w + 0.02, 0.24, 0.16, GRAU); B(0, 0.28, -g + 0.04, w + 0.02, 0.2, 0.2, GRAU); B(0, 0.55, g - 0.02, 0.8, 0.16, 0.06, SCHW); for (const e of [1, -1]) B(0, 0.32, e * (g + 0.04), 0.5, 0.12, 0.03, WEISS); for (const b of [l * 0.31, -l * 0.3]) X(0.3, b, w / 2, 0.38, 0.86, KASTEN, 1, 0.02);
  },
  // ---------- Baumaschinen ----------
  kran(I, b, s, t) {   // Turmdrehkran: dreht sich nur, wenn wirklich gebaut wird
    const h = G0 + ARTEN[b.art].st * 4 + 11, x = s.x0 + 14.6, z = s.z0 + (s.pz ? 1.4 : 14.6), w = b.kran = (b.kran || 0) + (b.pause ? 0 : 0.006), n = Math.sin(w) * 0.9 + (s.pz ? 0.75 : 2.4) + Math.PI, sx = Math.sin(n), sz = Math.cos(n), D = c3('#b8870f');
    this.box(I, x, G0, z, 2.1, 0.5, 2.1, 0, 0, HGRAU); for (const a of [-0.42, 0.42]) for (const c of [-0.42, 0.42]) this.box(I, x + a, G0 + 0.5, z + c, 0.14, h - G0 - 0.5, 0.14, 0, 0, GELB);
    for (let y = G0 + 0.6, i = 0; y < h - 1.4; y += 1.7, i++) { const u = i & 1 ? -0.42 : 0.42; stab(I, x - u, y, z - 0.42, x + u, y + 1.7, z - 0.42, 0.08, D); stab(I, x - u, y, z + 0.42, x + u, y + 1.7, z + 0.42, 0.08, D); stab(I, x - 0.42, y, z - u, x - 0.42, y + 1.7, z + u, 0.08, D); stab(I, x + 0.42, y, z - u, x + 0.42, y + 1.7, z + u, 0.08, D); }
    setze(K, x, h, z, n); const B = (a, q, c, l, m, o, f, e) => teil(I, K, a, q, c, l, m, o, f, e); B(0, -0.35, 0, 1.3, 0.3, 1.3, SCHW); B(0.95, -0.25, 0.35, 0.8, 1.1, 1, GELB); B(0.95, 0.15, 0.87, 0.7, 0.6, 0.05, GLAS); B(1.36, 0.15, 0.35, 0.05, 0.6, 0.8, GLAS);
    for (const a of [-0.35, 0.35]) B(a, 0, 4.6, 0.12, 0.12, 14.2, GELB); B(0, 0.75, 4.2, 0.12, 0.12, 13.2, GELB); for (let i = 0; i < 13; i++) { const c = -2 + i; stab(I, x + sx * c, h + 0.1, z + sz * c, x + sx * (c + 0.5), h + 0.8, z + sz * (c + 0.5), 0.07, D); stab(I, x + sx * (c + 0.5), h + 0.8, z + sz * (c + 0.5), x + sx * (c + 1), h + 0.1, z + sz * (c + 1), 0.07, D); }
    B(0, 0, -3, 0.9, 0.12, 2.6, GELB); B(0, -0.75, -3.5, 1.2, 1.3, 0.9, HGRAU); B(0, 0.1, 0, 0.2, 2.7, 0.2, GELB); stab(I, x, h + 2.75, z, x + sx * 8.5, h + 0.85, z + sz * 8.5, 0.05, SCHW); stab(I, x, h + 2.75, z, x - sx * 3.6, h + 0.2, z - sz * 3.6, 0.05, SCHW); B(0, 2.8, 0, 0.18, 0.18, 0.18, [1, 0.2, 0.15], 1.9);
    const k = 7 + Math.sin(w * 1.7) * 3.2, tief = 4 + Math.sin(w * 2.6) * 2.6; B(0, -0.2, k, 0.8, 0.2, 0.8, SCHW); for (const a of [-0.12, 0.12]) B(a, -tief, k, 0.04, tief, 0.04, SCHW); B(0, -tief - 0.25, k, 0.35, 0.3, 0.35, GELB); const c = MAT[b.ph === 5 ? M.ziegel : b.ph === 6 ? M.holz : b.ph === 3 ? M.stahl : M.beton].c, y = -tief - 1.4; for (const a of [-0.7, 0.7]) stab(I, x + sx * k, h - tief - 0.2, z + sz * k, x + sx * k + K.c * a, h + y + 0.5, z + sz * k - K.s * a, 0.04, SCHW); for (let i = 0; i < 3; i++) B(0, y + i * 0.18, k, 1.9 - i * 0.2, 0.16, 0.9 - i * 0.12, i & 1 ? dun(c) : c);
  },
  bagger(I, x, z, d, t, pause) {
    const u = pause ? 0.3 : (t * 0.16) % 1, q = pause ? 0 : Math.sin(u * Math.PI * 2), dreh = u < 0.5 ? 0 : Math.sin((u - 0.5) * 2 * Math.PI) * 1.3; setze(K, x, G0, z, d); for (const a of [-1, 1]) { teil(I, K, a * 0.72, 0, 0, 0.44, 0.5, 2.5, REIFEN); teil(I, K, a * 0.72, 0.12, 0, 0.47, 0.26, 2.1, GRAU); for (let i = 0; i < 7; i++) teil(I, K, a * 0.72, 0.5, -1.1 + ((i * 0.36) % 2.3), 0.44, 0.04, 0.12, GRAU); } teil(I, K, 0, 0.3, 0, 1.1, 0.35, 1.4, SCHW);
    setze(K, x, G0 + 0.62, z, d + dreh); const B = (a, h, b, sx, sy, sz, c, e) => teil(I, K, a, h, b, sx, sy, sz, c, e); B(0, 0, -0.2, 1.7, 0.6, 2.1, GELB); B(0.3, 0.6, -0.7, 1, 0.5, 1.1, GELB); B(0, 0.05, -1.3, 1.6, 0.5, 0.25, SCHW); B(-0.45, 0.6, 0.15, 0.78, 1.05, 1, GLAS); B(-0.45, 1.62, 0.15, 0.86, 0.1, 1.1, GELB); for (const e of [-1, 1]) for (const c of [-1, 1]) B(-0.45 + e * 0.38, 0.6, 0.15 + c * 0.48, 0.07, 1.05, 0.07, SCHW); B(0.6, 1.1, -0.9, 0.1, 0.35, 0.1, SCHW); B(-0.45, 1.72, 0.1, 0.16, 0.14, 0.16, ORANGE, 1.8);
    gelenk(G, K, 0.35, 0.5, 0.7, -0.75 + q * 0.18); teil(I, G, 0, -0.15, 0.95, 0.28, 0.34, 2.1, GELB); teil(I, G, 0, 0.2, 0.7, 0.1, 0.1, 1.2, CHROM); gelenk(U, G, 0, 0, 1.95, 1.75 + q * 0.35); teil(I, U, 0, -0.12, 0.65, 0.22, 0.26, 1.5, GELB); gelenk(H, U, 0, 0, 1.35, 0.7 + q * 0.6); teil(I, H, 0, -0.3, 0.2, 0.75, 0.5, 0.5, GRAU); for (const a of [-0.28, 0, 0.28]) teil(I, H, a, -0.34, 0.5, 0.1, 0.08, 0.2, CHROM); if (q > -0.2 && !pause) teil(I, H, 0, 0.12, 0.2, 0.6, 0.2, 0.4, MAT[M.erde].c);
  },
};
const STAHL = c3('#8a95a3'), AUTO = l3('#d8433b', '#2f6fc4', '#eceeee', '#30353f', '#1f7a6c', '#3c9c58', '#9aa3ad', '#7a3fa8', '#ef7d2a', '#7fb3dc', '#6b2430', '#e3d6b8');
