// Voxel City – zusätzliche Gebäude für Strom, Wasser und Sicherheit. bauplan.js ruft zeichneZusatz() für diese Arten auf.
import { M } from './material.js';
export const ZUSATZ = {
  wind: { n: 'Windrad', d: 'Sauberer Strom für 120 Leute.', typ: 'PublicService', preis: 26000, dauer: 6, mat: [30, 0, 40, 0, 0], st: 0, unterhalt: 250, strom: 120, frei: 1, brand: 0 },
  kraftwerk: { n: 'Kraftwerk', d: 'Strom für 600 Leute, macht aber Schmutz.', typ: 'PublicService', preis: 98000, dauer: 11, mat: [110, 60, 90, 0, 10], st: 2, halle: 1, jobs: 8, unterhalt: 1100, strom: 600, schmutz: 45, brand: 0.3, stufe: 2 },
  wasserturm: { n: 'Wasserturm', d: 'Sauberes Wasser für 200 Leute.', typ: 'PublicService', preis: 30000, dauer: 6, mat: [50, 10, 40, 0, 0], st: 0, unterhalt: 260, wasser: 200, frei: 1, brand: 0 },
  polizei: { n: 'Polizeiwache', d: 'Macht die Nachbarschaft sicher.', typ: 'PublicService', preis: 76000, dauer: 9, mat: [60, 50, 30, 20, 30], st: 2, jobs: 6, unterhalt: 800, brand: 0.1 },
};
export function zeichneZusatz(art, quader, setz) {   // quader(x0, x1, y0, y1, z0, z1, Material, Bauphase)
  if (art === 'wind') {
    quader(5, 10, -3, -1, 5, 10, M.beton, 3); quader(6, 9, 0, 0, 6, 9, M.betonD, 4); quader(7, 8, 1, 22, 7, 8, M.weiss, 4); quader(6, 9, 23, 24, 6, 10, M.putzA, 5); quader(7, 8, 23, 24, 5, 5, M.rot, 6);
    for (let i = 1; i < 11; i++) { const w = i < 7 ? 1 : 0; quader(7, 7 + w, 24 + i, 24 + i, 5, 5, i > 8 ? M.rot : M.weiss, 6); const x = Math.round(i * 0.86), y = Math.round(i * 0.5); for (const s of [-1, 1]) { const X = (s > 0 ? 8 : 7) + s * x; if (X >= 0 && X < 16) { setz(X, 23 - y, 5, i > 6 ? M.rot : M.weiss, 6); setz(X, 24 - y, 5, i > 6 ? M.rot : M.weiss, 6); } } }
    quader(7, 8, -1, -1, 0, 4, M.gehweg, 7); for (const [x, z] of [[2, 3], [13, 4], [3, 12], [12, 13]]) setz(x, 0, z, M.blumeG, 7); return true;
  }
  if (art === 'wasserturm') {
    quader(3, 12, -3, -1, 3, 12, M.beton, 3); for (const x of [4, 11]) for (const z of [4, 11]) quader(x, x, 0, 13, z, z, M.stahl, 4); for (const y of [4, 9]) { quader(4, 11, y, y, 4, 4, M.stahl, 4); quader(4, 11, y, y, 11, 11, M.stahl, 4); quader(4, 4, y, y, 4, 11, M.stahl, 4); quader(11, 11, y, y, 4, 11, M.stahl, 4); } quader(7, 8, 0, 13, 7, 8, M.blau, 5);
    for (let y = 14; y <= 20; y++) for (let x = 2; x <= 13; x++) for (let z = 2; z <= 13; z++) { const d = Math.hypot(x - 7.5, z - 7.5); if (d < (y === 14 ? 4.6 : 5.9)) setz(x, y, z, y === 17 ? M.blau : M.putzB, 5); }
    for (let y = 21; y <= 23; y++) for (let x = 2; x <= 13; x++) for (let z = 2; z <= 13; z++) if (Math.hypot(x - 7.5, z - 7.5) < 5.4 - (y - 21) * 1.9) setz(x, y, z, M.dachB, 6); quader(7, 8, -1, -1, 0, 3, M.gehweg, 7); return true;
  }
  return false;
}
