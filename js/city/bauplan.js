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
// Fensterspalten je Art, gezählt ab der Hausecke: v = Straße und Rückseite, s = Seiten. Immer spiegelgleich zur Haustür.
export const FENSTER = { haus: { v: [1, 2, 7, 8], v1: [1, 2, 4, 5, 7, 8], s: [2, 3, 5, 6] }, deko: { v: [1, 2, 7, 8], v1: [1, 2, 4, 5, 7, 8], s: [2, 3, 5, 6] }, mfh: { v: [2, 3, 6, 7, 10, 11], s: [2, 3, 6, 9, 10] }, laden: { v: [2, 3, 5, 6, 8, 9], s: [2, 3, 7, 8] }, feuer: { v: [2, 3, 6, 7, 10, 11], s: [2, 3, 6, 9, 10] }, polizei: { v: [2, 3, 6, 7, 10, 11], s: [2, 3, 6, 9, 10] }, klinik: { v: [1, 2, 3, 5, 6, 7, 8, 10, 11, 12], s: [1, 2, 3, 5, 6, 7, 9, 10, 11] }, schule: { v: [1, 2, 3, 6, 7, 10, 11, 12], s: [1, 2, 3, 6, 9, 10, 11] } };
export const dachform = (seed) => Math.floor(hash(seed, 20, 77) * 3);   // Haus: 0 First quer zur Straße, 1 Giebel zur Straße, 2 Walmdach
export const krone = (seed) => Math.floor(hash(seed, 21, 77) * 3);      // Hochhaus: 0 Turmspitze, 1 Hubschrauberplatz, 2 Dachgarten
function zeichne(art, seed) {
  const A = ARTEN[art], V = new Map(), alt = [], rn = (k) => hash(seed, k, 77), wahl = (l, k) => M[l[Math.floor(rn(k) * l.length)]], nr = (x, y, z) => x + z * 16 + (y + TIEF) * 256;
  // Wird ein Voxel in einer späteren Phase überbaut, bleibt der frühere im Plan: Decken und Bodenplatte sind schon im Rohbau da.
  const setz = (x, y, z, m, ph) => { if (x < 0 || z < 0 || x > 15 || z > 15 || y < -TIEF) return; const i = nr(x, y, z), v = V.get(i); if (v && v >> 8 < ph) alt.push([i, v]); V.set(i, m | ph << 8); };
  const frei = new Set(), weg = (x, y, z) => { const i = nr(x, y, z); V.delete(i); frei.add(i); };
  const quader = (x0, x1, y0, y1, z0, z1, m, ph) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) setz(x, y, z, m, ph); };
  const bm = (x, z, w) => baum((a, b, c, m) => { if (b < 0 || !V.has(nr(a, b, c))) setz(a, b, c, m, 7); }, x, 0, z, w, false);
  const fertig = () => [...alt.filter((e) => !frei.has(e[0])), ...V.entries()];
  if (ZUSATZ[art] && zeichneZusatz(art, quader, setz)) return fertig();
  if (art === 'park') {
    const sorte = Math.floor(rn(30) * 3);   // 0 Brunnen, 1 Teich, 2 Spielplatz
    for (let i = 0; i < 16; i++) { quader(i, i, -1, -1, 7, 8, M.kies, 3); quader(7, 8, -1, -1, i, i, M.kies, 3); }
    if (sorte === 0) { quader(4, 11, -1, -1, 4, 11, M.gehweg, 3); for (let x = 5; x < 11; x++) for (let z = 5; z < 11; z++) { const d = Math.hypot(x - 7.5, z - 7.5); if (d < 3.2) setz(x, 0, z, d > 2.2 ? M.sandstein : M.wasser, 4); } quader(7, 8, 0, 1, 7, 8, M.sandstein, 5); }
    else if (sorte === 1) for (let x = 3; x < 13; x++) for (let z = 3; z < 13; z++) { const d = Math.hypot((x - 7.5) / 1.25, z - 7.5) + rn(x * 3 + z) * 0.6; if (d < 3.6) setz(x, -1, z, M.wasser, 4); else if (d < 4.6) setz(x, -1, z, M.sand, 3); }
    else { quader(3, 12, -1, -1, 3, 12, M.sand, 3); for (let i = 3; i < 13; i++) for (const [x, z] of [[i, 3], [i, 12], [3, i], [12, i]]) if (i !== 7 && i !== 8) setz(x, -1, z, M.holz, 4); }
    const e = [[2, 2], [13, 2], [2, 13], [13, 13]]; e.forEach(([x, z], i) => { if (i !== Math.floor(rn(31) * 4)) bm(x, z, rn(x + z * 9) * 0.62); });
    for (let i = 0; i < 16; i++) if (i < 6 || i > 9) for (const z of [0, 15]) if (!V.has(nr(i, 0, z))) setz(i, 0, z, rn(i * 5 + z) < 0.2 ? M.bluete : M.laub, 7);
    return fertig();
  }
  if (art === 'eigen') { for (let i = 0; i < 16; i++) for (const [x, z] of [[i, 0], [i, 15], [0, i], [15, i]]) setz(x, -1, z, M.gehweg, 3); return fertig(); }
  const st = A.st, halle = A.halle, breit = breite(art), [x0, x1, z0, z1] = breit, top = st * STOCK, hs = art === 'haus' || art === 'deko', F = FENSTER[art];
  const wand = art === 'deko' ? M.putzW : art === 'haus' ? wahl(['putzW', 'putzG', 'putzR', 'putzB', 'putzM', 'ziegel', 'putzO', 'sandstein'], 1) : art === 'mfh' ? wahl(['ziegel', 'ziegelG', 'putzR', 'putzG', 'ziegelD', 'putzM', 'putzB'], 1) : art === 'hoch' ? wahl(['putzA', 'putzW', 'sandstein', 'granit'], 1)
    : { buero: M.glas, feuer: M.ziegel, polizei: M.putzW, kraftwerk: M.ziegelD, klinik: M.putzW, schule: M.ziegelG, markt: M.putzA, werk: M.betonD, lager: M.blech, fabrik: M.ziegelD }[art] || wahl(['putzW', 'putzM', 'putzB', 'ziegelG', 'putzR', 'putzO'], 1);
  const akz = { laden: wahl(['rot', 'blau', 'gruen', 'orange', 'lila'], 2), markt: M.gruen, feuer: M.rot, polizei: M.blau, kraftwerk: M.rot, klinik: M.putzB, fabrik: M.orange, lager: M.blau, werk: M.gelb, schule: M.blau }[art];
  const sockel = hs || art === 'mfh' || art === 'schule' || art === 'polizei' ? M.stein : art === 'hoch' ? M.granit : 0, sims = art === 'hoch' ? (wand === M.granit ? M.putzA : M.granit) : art === 'buero' ? M.stahl : art === 'mfh' || art === 'schule' || art === 'feuer' || art === 'polizei' ? M.putzW : art === 'laden' ? M.putzW : art === 'klinik' ? M.putzW : M.betonD;
  quader(x0, x1, -TIEF, -1, z0, z1, M.beton, 3);
  // Rohbau: Stützen und Decken
  const sx = [x0, Math.floor((x0 + x1) / 2), x1], sz = [z0, z1];
  for (let s = 0; s < st; s++) {
    for (const x of sx) for (const z of sz) quader(x, x, s * STOCK, s * STOCK + 2, z, z, halle ? M.stahl : M.beton, 4);
    if (halle && s < st - 1) continue;
    quader(x0, x1, s * STOCK + 3, s * STOCK + 3, z0, z1, hs ? M.holz : M.beton, 4);
  }
  // Fassade mit Fenstern
  for (let s = 0; s < st; s++) for (let y = 0; y < STOCK; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const rx = x === x0 || x === x1, rz = z === z0 || z === z1; if (!rx && !rz) continue; const e = rx && rz, i = rz ? x - x0 : z - z0, Y = s * STOCK + y;
    const fe = F && !e && (y === 1 || y === 2) && (rz ? (s && F.v1) || F.v : F.s).includes(i); let m = wand;
    if (art === 'buero') m = e || y === 3 ? M.stahl : i === 3 || i === 8 ? M.glasD : M.glas;
    else if (art === 'hoch') m = !s ? (e || i === 3 || i === 8 ? M.granit : y === 3 ? sims : M.glasD) : e ? (wand === M.granit ? M.putzA : M.granit) : y === 3 || i === 3 || i === 8 || i === 0 || i === 11 ? wand : M.fenster;
    else if (art === 'deko') m = !Y ? M.stein : fe ? M.fenster : e || y === 3 || i === 3 || i === 6 || (y === 0 && s) ? M.fachwerk : wand;
    else if (halle) m = s === 1 && y === 1 && !e && i % 4 && i % 4 !== 3 ? M.fenster : y === 3 && s === 1 ? akz : y === 0 && !s ? M.betonD : (art === 'fabrik' || art === 'kraftwerk') && (i % 4 === 0 || e) ? M.ziegel : wand;
    else if (art === 'laden' && s === 0) m = z === z0 && !e && i !== 4 && i !== 7 ? (y < 3 ? M.glas : akz) : y === 3 ? akz : fe ? M.fenster : wand;
    else if (art === 'markt') m = z === z0 && !e && y < 3 ? (i === 4 || i === 9 ? M.putzA : M.glas) : y === 3 ? akz : !rz && !e && y === 2 && i % 4 ? M.fenster : wand;
    else if (fe) m = M.fenster;
    else if ((art === 'klinik' || art === 'polizei') && y === 3) m = akz; else if (y === 3 && (art === 'mfh' || art === 'schule') && s < st - 1) m = M.putzW;
    else if (!Y && sockel) m = sockel; else if (e && (art === 'haus' || art === 'schule' || art === 'feuer')) m = wand === M.putzW ? M.sandstein : M.putzW;
    setz(x, Y, z, m, 5);
  }
  const tor = halle || art === 'feuer' || art === 'polizei', tore = art === 'feuer' || art === 'lager' ? [[2, 5], [10, 13]] : [[10, 13]];
  if (tor) for (const [a, b] of tore) quader(a, b, 0, 2, z0, z0, art === 'feuer' ? M.rot : art === 'polizei' ? M.blau : M.stahl, 5);
  for (const x of [7, 8]) { setz(x, 2, z0, M.glas, 5); for (const y of [0, 1]) weg(x, y, z0); }   // offene Haustür
  if (art === 'mfh' || art === 'hoch') for (let s = 1; s < st; s++) for (const a of [x0 + 1, x1 - 4]) quader(a, a + 3, s * STOCK - 1, s * STOCK - 1, z0 - 1, z0 - 1, M.beton, 5);   // Balkonplatten, Geländer siehe ausstattung.js
  // Dach
  if (hs) {
    const d = art === 'deko' ? M.dachR : wahl(['dachR', 'dachB', 'dachG', 'dachM', 'ziegelD'], 3), fo = art === 'deko' ? 0 : dachform(seed), a0 = x0 - 1, a1 = x1 + 1, b0 = z0 - 1, b1 = z1 + 1; let first = 0;
    for (let x = a0; x <= a1; x++) for (let z = b0; z <= b1; z++) {
      const p = Math.min(x - a0, a1 - x), q = Math.min(z - b0, b1 - z), h = fo === 0 ? q : fo === 1 ? p : Math.min(p, q), giebel = fo === 0 ? x === x0 || x === x1 : fo === 1 && (z === z0 || z === z1), drin = x >= x0 && x <= x1 && z >= z0 && z <= z1; first = Math.max(first, h);
      if (drin) for (let y = 0; y < h; y++) setz(x, top + y, z, giebel ? (art === 'deko' && (y === 0 || (x + z + y) % 3 === 0) ? M.fachwerk : wand) : d, 6); setz(x, top + h, z, d, 6);
    }
    if (fo === 0) for (const x of [x0, x1]) setz(x, top + 2, 8, M.fenster, 6); else if (fo === 1) for (const z of [z0, z1]) { setz(7, top + 2, z, M.fenster, 6); setz(8, top + 2, z, M.fenster, 6); }
    const kx = fo === 1 ? x0 + 2 : x1 - 2; quader(kx, kx, top, top + first + 1, z1 - 3, z1 - 3, M.ziegelD, 6);
  } else {
    const belag = art === 'hoch' || art === 'buero' || art === 'mfh' ? M.kies : art === 'lager' ? M.blech : M.betonD;
    quader(x0, x1, top, top, z0, z1, belag, 6); if (art !== 'lager') for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || z === z0 || z === z1) { setz(x, top, z, akz && !['laden', 'klinik', 'schule', 'feuer', 'polizei'].includes(art) ? akz : sims, 6); if (art !== 'fabrik') setz(x, top + 1, z, art === 'feuer' || art === 'laden' ? akz : sims, 6); }
    if (art === 'hoch') { const k = krone(seed);
      if (k === 0) { quader(4, 11, top + 1, top + 3, 4, 11, M.glasD, 6); quader(4, 11, top + 4, top + 4, 4, 11, sims, 6); for (const [x, z] of [[4, 4], [11, 4], [4, 11], [11, 11]]) quader(x, x, top + 1, top + 4, z, z, sims, 6); quader(6, 9, top + 5, top + 7, 6, 9, wand, 6); quader(6, 9, top + 8, top + 8, 6, 9, sims, 6); quader(7, 8, top + 9, top + 10, 7, 8, M.kupfer, 6); }
      else if (k === 1) { quader(3, 12, top + 1, top + 2, 3, 12, wand, 6); for (let x = 2; x < 14; x++) for (let z = 2; z < 14; z++) if (Math.hypot(x - 7.5, z - 7.5) < 6) setz(x, top + 3, z, Math.hypot(x - 7.5, z - 7.5) > 4.9 ? M.weiss : M.betonD, 6); }
      else { quader(9, 11, top + 1, top + 3, 9, 11, wand, 6); quader(3, 7, top + 1, top + 1, 3, 11, M.gras, 6); quader(8, 11, top, top, 3, 8, M.holz, 6); bm2(4, 5); bm2(5, 9); } }
    if (art === 'buero') { quader(9, 11, top + 1, top + 2, 9, 11, M.betonD, 6); }
    if (art === 'mfh') { quader(10, 12, top + 1, top + 3, 10, 12, wand, 6); quader(10, 12, top + 4, top + 4, 10, 12, M.putzW, 6); quader(3, 7, top + 1, top + 1, 4, 5, M.gras, 6); quader(3, 7, top, top, 6, 12, M.holz, 6); }
    if (art === 'fabrik') { for (let x = x0 + 1; x < x1; x++) for (let z = z0; z <= 9; z++) { const t = (x - 2) % 4, h = 3 - t; for (let y = 0; y < h; y++) setz(x, top + 1 + y, z, z === z0 || z === 9 ? M.ziegel : t === 0 ? M.glas : M.blech, 6); } for (const a of [2, 5]) { quader(a, a + 1, top, top + 8, 11, 12, M.ziegel, 6); quader(a, a + 1, top + 6, top + 6, 11, 12, M.weiss, 6); quader(a, a + 1, top + 8, top + 8, 11, 12, M.betonD, 6); } }
    if (art === 'lager') for (let x = x0; x <= x1; x++) { const h = Math.round(3.2 * Math.sqrt(1 - Math.pow((x - 7.5) / 7.6, 2))); for (let z = z0; z <= z1; z++) for (let y = 1; y <= h; y++) setz(x, top + y, z, z === z0 || z === z1 ? (y === h ? akz : wand) : x === 7 || x === 8 ? M.glas : wand, 6); }
    if (art === 'werk') for (const [a, h] of [[4, 8], [10, 6]]) for (let x = a - 2; x <= a + 1; x++) for (let z = 10; z <= 13; z++) { const e = (x === a - 2 || x === a + 1) && (z === 10 || z === 13); if (e) continue; for (let y = 1; y <= h; y++) setz(x, top + y, z, y === h - 1 ? M.gelb : M.blech, 6); if (x > a - 2 && x < a + 1 && z > 10 && z < 13) setz(x, top + h + 1, z, M.betonD, 6); }
    if (art === 'klinik') { for (let x = 4; x < 12; x++) for (let z = 5; z < 13; z++) { const d = Math.hypot(x - 7.5, z - 8.5); if (d < 4.2) setz(x, top + 1, z, d > 3.3 ? M.weiss : M.betonD, 6); } quader(2, 3, top + 1, top + 2, 11, 13, M.putzW, 6); }
    if (art === 'feuer') { quader(11, 13, top + 1, top + 8, 10, 12, M.ziegel, 6); for (const y of [2, 5]) { for (const x of [11, 13]) setz(x, top + y, 11, M.fenster, 6); for (const z of [10, 12]) setz(12, top + y, z, M.fenster, 6); } quader(11, 13, top + 8, top + 8, 10, 12, M.putzW, 6); quader(11, 13, top + 9, top + 9, 10, 12, M.dachR, 6); setz(12, top + 10, 11, M.dachR, 6); }
    if (art === 'kraftwerk') {   // Kühlturm mit Taille, innen hohl, und zwei Schornsteine
      for (let y = 1; y <= 13; y++) { const r = 3 + Math.pow((y - 9) / 9, 2) * 1.6; for (let x = 5; x < 14; x++) for (let z = 6; z < 14; z++) { const d = Math.hypot(x - 9.5, z - 9.5); if (d < r && d >= r - 1.35) setz(x, top + y, z, y === 13 ? M.putzW : y === 11 ? M.rot : M.putzA, 6); } }
      for (const z of [5, 10]) { quader(2, 3, top + 1, top + 9, z, z + 1, M.ziegel, 6); quader(2, 3, top + 7, top + 7, z, z + 1, M.weiss, 6); quader(2, 3, top + 9, top + 9, z, z + 1, M.betonD, 6); } }
    if (art === 'polizei') { quader(10, 12, top + 1, top + 2, 10, 12, M.putzW, 6); quader(10, 12, top + 3, top + 3, 10, 12, M.blau, 6); }
    if (art === 'schule') { quader(6, 9, top + 1, top + 5, z0, z0 + 3, M.ziegelG, 6); quader(6, 9, top + 5, top + 5, z0, z0 + 3, M.putzW, 6); quader(6, 9, top + 6, top + 6, z0, z0 + 3, M.dachR, 6); quader(7, 8, top + 7, top + 7, z0 + 1, z0 + 2, M.dachR, 6); }
    if (art === 'markt') { quader(3, 12, top + 1, top + 1, 5, 6, M.glas, 6); quader(3, 12, top + 1, top + 1, 9, 10, M.glas, 6); quader(1, 3, top + 2, top + 3, z0, z0, akz, 6); }
  }
  function bm2(x, z) { quader(x, x, top + 2, top + 3, z, z, M.stamm, 6); quader(x - 1, x + 1, top + 4, top + 4, z - 1, z + 1, M.laub, 6); setz(x, top + 5, z, M.laub, 6); }
  // Innenausbau: Böden und Aufzugsschacht hinten rechts. Möbel sind feine Teile und stehen in ausstattung.js.
  for (let s = 0; s < st; s++) {
    if (halle && s) break; const y = s * STOCK, wohn = A.wohn;
    quader(x0 + 1, x1 - 1, y - 1, y - 1, z0 + 1, z1 - 1, wohn || art === 'deko' || (art === 'laden' && s) ? M.boden : halle || (art === 'feuer' && !s) ? M.beton : M.fliese, 7);
    if (st >= 4) { quader(x1 - 3, x1 - 1, y, y + 2, z1 - 3, z1 - 3, M.stahl, 7); quader(x1 - 3, x1 - 3, y, y + 2, z1 - 3, z1 - 1, M.stahl, 7); for (let q = 0; q < 2; q++) weg(x1 - 2, y + q, z1 - 3); for (let q = -1; q < 4; q++) for (let a = x1 - 2; a < x1; a++) for (let b = z1 - 2; b < z1; b++) if (s || q >= 0) weg(a, y + q, b); }
  }
  // Außenanlage
  quader(7, 8, -1, -1, 0, z0 - 1, M.gehweg, 7);
  if (tor) for (const [a, b] of tore) quader(a, b, -1, -1, 0, z0 - 1, M.betonD, 7);
  if (['laden', 'markt', 'buero', 'hoch', 'klinik'].includes(art)) quader(x0, x1, -1, -1, 0, z0 - 1, M.gehweg, 7);
  if (art === 'mfh') for (const x of [1, 2, 3, 4, 5, 10, 11, 12, 13, 14]) setz(x, 0, 0, M.laub, 7);
  if (hs) { for (let i = 0; i < 13; i++) for (const x of [0]) setz(x, 0, i + 2, M.laub, 7); bm(2, 13, rn(8) * 0.62); quader(13, 14, -1, -1, 0, 6, M.kies, 7); quader(5, 10, -1, -1, z1 + 1, 15, art === 'deko' ? M.kies : M.boden, 7); }
  return fertig();
}
const cache = new Map();
export function plan(art, seed) {   // sortiert nach Phase, Höhe
  const k = art + seed; let p = cache.get(k); if (p) return p;
  const l = zeichne(art, seed).sort((a, b) => (a[1] >> 8) - (b[1] >> 8) || (a[0] >> 8) - (b[0] >> 8) || a[0] - b[0]);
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
  if (ph >= 1 && ph < 7) for (let i = 0; i < 3; i++) { setz(1, i, 14, M.ziegel); if (i < 2) setz(2, i, 14, M.stahl); if (i < 1) { setz(1, 0, 13, M.holz); setz(2, 0, 13, M.holz); } }   // Materialstapel; Bauzaun und Gerüst siehe ausstattung.js
  if (b.eigen) for (const [i, m] of b.eigen) if (i < a.length) a[i] = m;   // selbst gesetzte Voxel (Weltausrichtung)
  return a;
}
export { G0, slotVon, PLOT };
