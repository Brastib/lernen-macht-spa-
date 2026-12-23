// Voxel City – Baupläne: Jedes Haus ist eine Liste von Voxeln mit Bauphase. Aus Phase + Fortschritt entsteht das Bild der Baustelle,
// aus demselben Plan das fertige Haus samt Einrichtung (für die Innenansicht).
import { M } from './material.js';
import { hash, slotVon, PLOT, G0 } from './raster.js';
import { baum } from './welt.js';
import { ZUSATZ, zeichneZusatz } from './zusatzbau.js';

export const TIEF = 3, STOCK = 4;   // Baugrube 3 tief; ein Stockwerk = 4 Voxel (3 frei + Decke)
export const PHASEN = ['Geplant', 'Eingezäunt', 'Aushub', 'Fundament', 'Rohbau', 'Fassade', 'Dach', 'Innenausbau', 'In Betrieb'];
// Preis in Dollar, Bauzeit je Phase in Sekunden, Material [Beton, Ziegel, Stahl, Holz, Glas]
export const ARTEN = {
  haus: { n: 'Einfamilienhaus', d: 'Garten, spitzes Dach, 4 Leute.', typ: 'Residential', preis: 24000, dauer: 7, mat: [20, 40, 4, 30, 8], st: 2, wohn: 4, miete: 2600, brand: 0.7 },
  mfh: { n: 'Mietshaus', d: 'Vier Stockwerke, 12 Leute.', typ: 'Residential', preis: 78000, dauer: 11, mat: [70, 120, 20, 40, 30], st: 4, wohn: 12, miete: 8800, brand: 0.4 },
  hoch: { n: 'Hochhaus', d: 'Zwölf Stockwerke mit Aufzug, 36 Leute.', typ: 'Residential', preis: 290000, dauer: 20, mat: [260, 90, 150, 40, 140], st: 12, wohn: 36, miete: 34000, brand: 0.15, stufe: 3 },
  laden: { n: 'Laden', d: 'Verkauft Waren an Kunden. Preis stellst du ein.', typ: 'Commercial', preis: 42000, dauer: 8, mat: [30, 40, 12, 20, 25], st: 2, jobs: 4, regal: 40, brand: 0.6 },
  markt: { n: 'Supermarkt', d: 'Großes Regal, viele Kunden.', typ: 'Commercial', preis: 110000, dauer: 11, mat: [80, 50, 50, 20, 45], st: 1, jobs: 8, regal: 120, brand: 0.5, stufe: 2 },
  buero: { n: 'Bürohaus', d: 'Fünf Stockwerke mit Aufzug, 20 Arbeitsplätze.', typ: 'Commercial', preis: 160000, dauer: 14, mat: [130, 40, 90, 20, 110], st: 5, jobs: 20, brand: 0.2, stufe: 2, ertrag: 480 },
  fabrik: { n: 'Fabrik', d: 'Stellt Waren für die Läden her.', typ: 'Industrial', schmutz: 30, preis: 95000, dauer: 12, mat: [110, 60, 70, 10, 15], st: 2, jobs: 10, halle: 1, brand: 0.6 },
  lager: { n: 'Lagerhaus', d: 'Zwischenlager: Fabrik, Lager, Laden.', typ: 'Industrial', schmutz: 8, preis: 52000, dauer: 9, mat: [70, 10, 60, 10, 5], st: 2, jobs: 4, halle: 1, brand: 0.5 },
  werk: { n: 'Baustoffwerk', d: 'Macht laufend Baumaterial für deine Baustellen.', typ: 'Industrial', schmutz: 26, preis: 120000, dauer: 12, mat: [90, 40, 90, 10, 10], st: 2, jobs: 8, halle: 1, brand: 0.2, stufe: 2 },
  feuer: { n: 'Feuerwache', d: 'Eigenes Löschfahrzeug, schnell am Brand.', typ: 'PublicService', preis: 88000, dauer: 10, mat: [70, 70, 30, 20, 20], st: 2, jobs: 6, unterhalt: 900, brand: 0.1 },
  klinik: { n: 'Krankenhaus', d: 'Rettungswagen und Ärzte.', typ: 'PublicService', preis: 180000, dauer: 14, mat: [150, 80, 60, 20, 70], st: 4, jobs: 16, unterhalt: 1900, brand: 0.1, stufe: 2 },
  schule: { n: 'Schule', d: 'Macht die Nachbarschaft wertvoller.', typ: 'PublicService', preis: 120000, dauer: 12, mat: [100, 110, 30, 50, 50], st: 3, jobs: 10, unterhalt: 1200, brand: 0.3, stufe: 2 },
  park: { n: 'Park', d: 'Erholung. Hebt Laune und Mieten rundum.', typ: 'PublicService', preis: 14000, dauer: 4, mat: [4, 0, 2, 20, 0], st: 0, unterhalt: 120, frei: 1, brand: 0.2 },
  eigen: { n: 'Eigenbau', d: 'Leeres Grundstück: Du setzt jeden Voxel selbst.', typ: 'LegacyDecoration', preis: 6000, dauer: 2, mat: [6, 0, 0, 0, 0], st: 0, frei: 1, brand: 0 },
  deko: { n: 'Altes Gebäude', d: 'Ohne Unterlagen. Bleibt stehen, kann nicht vermietet werden.', typ: 'LegacyDecoration', preis: 15000, dauer: 6, mat: [20, 30, 0, 20, 5], st: 2, brand: 0.6, nurAlt: 1 },
  ...ZUSATZ,
};
export const MATN = ['Beton', 'Ziegel', 'Stahl', 'Holz', 'Glas'];
export const hatAufzug = (art) => ARTEN[art].st >= 4;

export const breite = (art) => ({ haus: [3, 12, 4, 12], deko: [3, 12, 4, 12], laden: [2, 13, 2, 12], markt: [1, 14, 2, 14], hoch: [2, 13, 2, 13], buero: [2, 13, 2, 13] }[art] || [1, 14, 2, 14]);   // Außenwände x0, x1, z0, z1
function zeichne(art, seed) {
  const A = ARTEN[art], V = new Map(), rn = (k) => hash(seed, k, 77), wahl = (l, k) => M[l[Math.floor(rn(k) * l.length)]];
  const setz = (x, y, z, m, ph) => { if (x >= 0 && z >= 0 && x < 16 && z < 16 && y >= -TIEF) V.set(x + z * 16 + (y + TIEF) * 256, m | ph << 8); };
  const quader = (x0, x1, y0, y1, z0, z1, m, ph) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) setz(x, y, z, m, ph); };
  const bm = (x, z, w) => baum((a, b, c, m) => { if (b < 0 || !V.has(a + c * 16 + (b + TIEF) * 256)) setz(a, b, c, m, 7); }, x, 0, z, w, false);
  if (ZUSATZ[art] && zeichneZusatz(art, quader, setz)) return V;
  if (art === 'park') {
    for (let i = 0; i < 16; i++) { quader(i, i, -1, -1, 7, 8, M.gehweg, 3); quader(7, 8, -1, -1, i, i, M.gehweg, 3); }
    quader(5, 10, -1, -1, 5, 10, M.gehweg, 3); quader(6, 9, 0, 0, 6, 9, M.beton, 4); quader(7, 8, 0, 0, 7, 8, M.wasser, 5); quader(7, 7, 1, 1, 7, 7, M.wasser, 5);
    for (const [x, z] of [[2, 2], [13, 2], [2, 13], [13, 13]]) bm(x, z, rn(x + z * 9) * 0.6);
    for (const [x, z] of [[4, 6], [11, 9]]) { quader(x, x, 0, 0, z, z + 1, M.holz, 7); } for (let i = 0; i < 12; i++) setz(1 + Math.floor(rn(i + 40) * 14), 0, rn(i + 60) < 0.5 ? 4 : 11, i & 1 ? M.blumeR : M.blumeG, 7);
    return V;
  }
  if (art === 'eigen') { for (let i = 0; i < 16; i++) for (const [x, z] of [[i, 0], [i, 15], [0, i], [15, i]]) setz(x, -1, z, M.gehweg, 3); return V; }
  const st = A.st, halle = A.halle, breit = breite(art), [x0, x1, z0, z1] = breit, top = st * STOCK;
  const wand = art === 'haus' || art === 'deko' ? wahl(['putzW', 'putzG', 'putzR', 'putzB', 'putzM', 'ziegel'], 1) : art === 'mfh' ? wahl(['ziegel', 'ziegelG', 'putzR', 'putzG', 'ziegelD'], 1) : art === 'hoch' ? wahl(['putzA', 'putzW', 'beton'], 1)
    : art === 'buero' ? M.glas : art === 'feuer' ? M.ziegel : art === 'polizei' ? M.putzB : art === 'klinik' ? M.putzW : art === 'schule' ? M.ziegelG : art === 'laden' ? wahl(['putzW', 'putzM', 'putzB', 'ziegelG'], 1) : art === 'markt' ? M.putzA : art === 'werk' ? M.betonD : art === 'lager' ? M.putzB : M.ziegelD;
  const akz = { laden: wahl(['rot', 'blau', 'gruen', 'orange', 'lila'], 2), markt: M.gruen, feuer: M.rot, polizei: M.blau, kraftwerk: M.rot, klinik: M.rot, fabrik: M.orange, lager: M.blau, werk: M.gelb, schule: M.blau }[art];
  quader(x0, x1, -TIEF, -1, z0, z1, M.beton, 3);
  // Rohbau: Stützen und Decken
  const sx = [x0, Math.floor((x0 + x1) / 2), x1], sz = [z0, z1];
  for (let s = 0; s < st; s++) {
    for (const x of sx) for (const z of sz) quader(x, x, s * STOCK, s * STOCK + 2, z, z, halle ? M.stahl : M.beton, 4);
    if (halle && s < st - 1) continue;
    quader(x0, x1, s * STOCK + 3, s * STOCK + 3, z0, z1, art === 'haus' || art === 'deko' ? M.holz : M.beton, 4);
  }
  // Fassade mit Fenstern
  for (let s = 0; s < st; s++) for (let y = 0; y < STOCK; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const rx = x === x0 || x === x1, rz = z === z0 || z === z1; if (!rx && !rz) continue; const e = rx && rz, i = rz ? x - x0 : z - z0, Y = s * STOCK + y;
    let m = wand;
    if (art === 'buero') m = e || y === 3 ? M.stahl : (i + s) % 4 === 0 ? M.glasD : M.glas;
    else if (art === 'hoch') m = e ? M.betonD : y === 3 ? wand : i % 3 === 0 ? wand : M.fenster;
    else if (halle) m = s === 1 && y === 1 && !e && i % 3 ? M.fenster : y === 3 && s === 1 ? akz : wand;
    else if (art === 'laden' && s === 0 && z === z0 && !e) m = y < 3 ? M.glas : akz;
    else if (art === 'markt') m = z === z0 && !e && y < 3 ? M.glas : y === 3 ? akz : wand;
    else if (!e && (y === 1 || (y === 2 && art !== 'haus')) && (i % 3 === 1 || (i % 3 === 2 && art !== 'haus'))) m = M.fenster;
    else if (y === 3 && (art === 'mfh' || art === 'schule' || art === 'klinik')) m = art === 'klinik' ? M.putzB : M.putzW;
    setz(x, Y, z, m, 5);
  }
  const tor = halle || art === 'feuer';
  if (tor) for (const [a, b] of art === 'feuer' ? [[2, 5], [10, 13]] : [[9, 12]]) quader(a, b, 0, 2, z0, z0, art === 'feuer' ? M.weiss : M.stahl, 5);
  quader(7, 8, 0, 2, z0, z0, M.holzD, 5); V.delete(7 + z0 * 16 + TIEF * 256); V.delete(8 + z0 * 16 + TIEF * 256); V.delete(7 + z0 * 16 + (TIEF + 1) * 256); V.delete(8 + z0 * 16 + (TIEF + 1) * 256);   // offene Haustür
  if (art === 'mfh' || art === 'hoch') for (let s = 1; s < st; s++) for (const a of [x0 + 1, x1 - 3]) { quader(a, a + 2, s * STOCK - 1, s * STOCK - 1, z0 - 1, z0 - 1, M.beton, 5); quader(a, a + 2, s * STOCK, s * STOCK, z0 - 1, z0 - 1, s % 2 ? M.zaunW : M.stahl, 5); }   // Balkone
  // Dach
  if (art === 'haus' || art === 'deko') { const d = art === 'deko' ? M.dachG : wahl(['dachR', 'dachB', 'dachG', 'dachM'], 3), n = Math.ceil((z1 - z0 + 3) / 2); for (let i = 0; i < n; i++) quader(x0 - 1, x1 + 1, top + i, top + i, z0 - 1 + i, z1 + 1 - i, d, 6); quader(x1 - 2, x1 - 2, top, top + n, z1 - 2, z1 - 2, M.ziegelD, 6); }
  else {
    quader(x0, x1, top, top, z0, z1, art === 'hoch' || art === 'buero' ? M.dachG : M.betonD, 6);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || z === z0 || z === z1) setz(x, top + 1, z, akz || wand === M.glas ? akz || M.stahl : wand, 6);
    if (art === 'hoch') { quader(5, 10, top + 1, top + 3, 5, 10, M.putzA, 6); quader(7, 7, top + 4, top + 9, 7, 7, M.stahlR, 6); setz(7, top + 10, 7, M.neonR, 6); }
    if (art === 'buero') { quader(4, 6, top + 1, top + 2, 9, 11, M.stahl, 6); quader(9, 11, top + 1, top + 1, 5, 10, M.glasD, 6); }
    if (art === 'mfh') { quader(4, 5, top + 1, top + 3, 9, 10, M.ziegelD, 6); quader(9, 12, top + 1, top + 1, 5, 9, M.gras, 6); }
    if (art === 'fabrik' || art === 'werk' || art === 'kraftwerk') { for (const [a, b] of [[2, 11], [5, 11]]) { quader(a, a + 1, top, top + 8, b, b + 1, M.ziegel, 6); quader(a, a + 1, top + 7, top + 7, b, b + 1, M.weiss, 6); } }
    if (art === 'klinik') { quader(6, 9, top + 1, top + 1, 6, 9, M.weiss, 6); quader(7, 8, top + 2, top + 5, z0, z0, M.neonR, 6); quader(6, 9, top + 3, top + 4, z0, z0, M.neonR, 6); }
    if (art === 'feuer') { quader(12, 13, top, top + 7, 11, 12, M.ziegel, 6); quader(12, 13, top + 8, top + 8, 11, 12, M.rot, 6); setz(12, top + 9, 11, M.neonB, 6); }
    if (art === 'schule') { quader(7, 8, top + 1, top + 4, 5, 6, M.ziegelG, 6); quader(7, 8, top + 5, top + 5, 5, 6, M.dachR, 6); }
    if (art === 'laden' || art === 'markt') quader(x0 + 1, x1 - 1, top + 1, top + 2, z0, z0, art === 'markt' ? M.neonG : wahl(['neonR', 'neonB', 'neonG', 'licht'], 4), 6);
  }
  // Innenausbau: Böden, Trennwand, Möbel, Lampen; Aufzugsschacht hinten rechts
  for (let s = 0; s < st; s++) {
    if (halle && s) break; const y = s * STOCK, wohn = A.wohn;
    quader(x0 + 1, x1 - 1, y - 1, y - 1, z0 + 1, z1 - 1, wohn ? M.boden : halle ? M.beton : M.fliese, 7);
    if (wohn) { quader(x0 + 1, x0 + 2, y, y, z1 - 2, z1 - 1, M.moebelB, 7); quader(x0 + 4, x0 + 5, y, y, z1 - 1, z1 - 1, M.moebel, 7); setz(x0 + 1, y, z0 + 2, M.moebel, 7); quader(5, 6, y - 1, y - 1, 6, 8, M.teppich, 7); setz(x0 + 1, y + 1, z0 + 2, M.licht, 7); }
    else if (art === 'laden' || art === 'markt') { if (!s) { for (let x = x0 + 2; x < x1 - 1; x += 3) { quader(x, x, y, y + 1, z0 + 4, z1 - 2, M.regal, 7); for (let z = z0 + 4; z <= z1 - 2; z++) if (hash(x, z, seed) < 0.7) setz(x, y + 1, z, z & 1 ? M.ware : M.wareB, 7); } quader(x1 - 2, x1 - 1, y, y, z0 + 2, z0 + 2, M.moebel, 7); } }
    else if (halle || art === 'feuer') { if (!s) for (let x = x0 + 2; x < 8; x += 2) quader(x, x, 0, 1 + (x & 1), z1 - 4, z1 - 2, art === 'lager' ? M.ware : art === 'feuer' ? M.rot : M.stahl, 7); }
    else for (let x = x0 + 2; x < x1 - 1; x += 3) for (let z = z0 + 3; z < z1 - 3; z += 3) { quader(x, x + 1, y, y, z, z, M.moebel, 7); if (art !== 'klinik') setz(x, y + 1, z, M.schwarz, 7); else setz(x, y, z, M.weiss, 7); }
    quader(7, 7, y + 2, y + 2, 7, 7, M.licht, 7);
    if (st >= 4) { quader(x1 - 3, x1 - 1, y, y + 2, z1 - 3, z1 - 3, M.stahl, 7); quader(x1 - 3, x1 - 3, y, y + 2, z1 - 3, z1 - 1, M.stahl, 7); for (let q = 0; q < 2; q++) { V.delete(x1 - 2 + (z1 - 3) * 16 + (y + q + TIEF) * 256); } for (let q = -1; q < 4; q++) for (let a = x1 - 2; a < x1; a++) for (let b = z1 - 2; b < z1; b++) if (s || q >= 0) V.delete(a + b * 16 + (y + q + TIEF) * 256); }
  }
  // Außenanlage
  quader(7, 8, -1, -1, 0, z0 - 1, M.gehweg, 7);
  if (tor) quader(9, 13, -1, -1, 0, z0 - 1, M.asphalt === undefined ? M.beton : M.betonD, 7);
  if (art === 'haus' || art === 'deko') { for (let i = 0; i < 16; i++) if (i !== 7 && i !== 8) setz(i, 0, 0, hash(seed, i) < 0.12 ? M.blumeR : M.laub, 7); bm(2, 2, rn(8) * 0.4); setz(11, 0, 2, M.blumeG, 7); setz(12, 0, 2, M.blumeR, 7); quader(2, 4, -1, -1, 14, 15, M.boden, 7); }
  return V;
}
const cache = new Map();
export function plan(art, seed) {   // sortiert nach Phase, Höhe
  const k = art + seed; let p = cache.get(k); if (p) return p;
  const V = zeichne(art, seed), l = [...V.entries()].sort((a, b) => (a[1] >> 8) - (b[1] >> 8) || (a[0] >> 8) - (b[0] >> 8) || a[0] - b[0]);
  p = { i: Uint32Array.from(l, (e) => e[0]), m: Uint8Array.from(l, (e) => e[1] & 255), von: new Array(10).fill(l.length), h: 0 };
  for (let n = l.length - 1; n >= 0; n--) { p.von[l[n][1] >> 8] = n; p.h = Math.max(p.h, (l[n][0] >> 8) - TIEF + 1); }
  for (let n = 8; n >= 0; n--) if (p.von[n] === l.length || p.von[n] > p.von[n + 1]) p.von[n] = p.von[n + 1];
  if (cache.size > 400) cache.clear(); cache.set(k, p); return p;
}
const boden = (y) => (y === TIEF - 1 ? M.gras : y < TIEF ? M.erde : 0);
// Fertiges 16 × H × 16-Feld ab Welthöhe G0 − TIEF. b: { art, seed, ph, fort (0–1), schaden (0–1), ruine, eigen }
export function male(b, slot, hh) {
  const a = new Uint16Array(256 * hh); for (let y = 0; y < Math.min(TIEF, hh); y++) a.fill(boden(y), y * 256, y * 256 + 256);
  if (!b) { const s = hash(slot.x0, slot.z0, 5); if (s < 0.7) baum((x, y, z, m) => { if (x >= 0 && z >= 0 && x < 16 && z < 16 && y + TIEF < hh) a[x + z * 16 + (y + TIEF) * 256] = m; }, 4 + Math.floor(s * 11), 0, 4 + Math.floor(hash(slot.x0, slot.z0, 6) * 8), s, false); return a; }
  const p = plan(b.art, b.seed), ph = b.ph, frei = ARTEN[b.art].frei, fl = (i) => (slot.pz ? (i & ~240) | (15 - (i >> 4 & 15)) << 4 : i), setz = (x, y, z, m) => { const i = fl(x + z * 16 + (y + TIEF) * 256); if (i < a.length) a[i] = m; };
  if (ph >= 2 && !frei) {   // Baugrube
    const tief = ph === 2 ? Math.ceil((b.fort || 0) * TIEF) : TIEF, von = p.von[3], bis = p.von[4];
    for (let n = von; n < bis; n++) if (TIEF - 1 - (p.i[n] >> 8) < tief) a[fl(p.i[n])] = 0;
    for (let n = von; n < bis; n++) if (p.i[n] >> 8 === TIEF - tief && ph === 2) a[fl(p.i[n])] = M.grube;
  }
  let ende = 0; if (ph >= 8) ende = p.i.length; else if (ph >= 3) ende = p.von[ph] + Math.floor((p.von[ph + 1] - p.von[ph]) * (b.fort || 0));
  const S = b.schaden || 0;
  for (let n = 0; n < ende; n++) { const i = fl(p.i[n]); if (i >= a.length) continue; if (S > 0.05) { const y = i >> 8, q = hash(i, b.seed, 3); if (y >= TIEF && q < S * 0.75) { a[i] = q < S * 0.3 * (y / (p.h + 1)) * 2 ? 0 : M.asche; continue; } } a[i] = p.m[n]; }
  if (ph >= 1 && ph < 8) {
    for (let i = 0; i < 16; i++) for (const [x, z] of [[i, 0], [i, 15], [0, i], [15, i]]) if (!(z === 0 && x > 5 && x < 10)) setz(x, 0, z, (x + z) & 1 ? M.zaun : M.zaunW);
    if (ph < 7) { for (let i = 0; i < 3; i++) { setz(1, i, 14, M.ziegel); if (i < 2) setz(2, i, 14, M.stahl); if (i < 1) { setz(1, 0, 13, M.holz); setz(2, 0, 13, M.holz); } } }
    if (ph >= 4 && ph < 7 && !frei) {   // Gerüst wächst mit
      const oben = ph === 4 ? Math.ceil((p.h - 1) * (b.fort || 0)) : p.h - 1, B = { haus: [2, 13, 3, 13], deko: [2, 13, 3, 13], laden: [1, 14, 1, 13] }[b.art] || (['hoch', 'buero'].includes(b.art) ? [1, 14, 1, 14] : [0, 15, 1, 15]);
      for (let y = 0; y < Math.min(oben, ARTEN[b.art].st * STOCK + 1); y++) for (let x = B[0]; x <= B[1]; x++) for (let z = B[2]; z <= B[3]; z++) { const rx = x === B[0] || x === B[1], rz = z === B[2] || z === B[3]; if (!rx && !rz) continue; const i = rz ? x - B[0] : z - B[2]; if ((i % 4 === 0 || (rx && rz)) || (y % 4 === 3)) { const q = fl(x + z * 16 + (y + TIEF) * 256); if (q < a.length && !a[q]) a[q] = M.geruest; } }
    }
  } else if (ph === 0) for (const [x, z] of [[1, 1], [14, 1], [1, 14], [14, 14]]) { setz(x, 0, z, M.holz); setz(x, 1, z, M.rot); }
  if (b.eigen) for (const [i, m] of b.eigen) if (i < a.length) a[i] = m;   // selbst gesetzte Voxel (Weltausrichtung)
  return a;
}
export { G0, slotVon, PLOT };
