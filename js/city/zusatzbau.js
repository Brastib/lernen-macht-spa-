// Voxel City – zusätzliche Gebäude für Strom, Wasser und Sicherheit. bauplan.js ruft zeichneZusatz() für diese Arten auf.
import { M } from './material.js';
export const ZUSATZ = {
  wind: { n: 'Windrad', d: 'Sauberer Strom für 120 Leute.', typ: 'PublicService', preis: 26000, dauer: 6, mat: [30, 0, 40, 0, 0], st: 0, unterhalt: 250, strom: 120, frei: 1, brand: 0 },
  kraftwerk: { n: 'Kraftwerk', d: 'Strom für 600 Leute, macht aber Schmutz.', typ: 'PublicService', preis: 98000, dauer: 11, mat: [110, 60, 90, 0, 10], st: 2, halle: 1, jobs: 8, unterhalt: 1100, strom: 600, schmutz: 45, brand: 0.3, stufe: 2 },
  wasserturm: { n: 'Wasserturm', d: 'Sauberes Wasser für 200 Leute.', typ: 'PublicService', preis: 30000, dauer: 6, mat: [50, 10, 40, 0, 0], st: 0, unterhalt: 260, wasser: 200, frei: 1, brand: 0 },
  muellhof: { n: 'Müllhof', d: 'Drei Müllwagen für etwa 100 Häuser.', typ: 'PublicService', preis: 45000, dauer: 7, mat: [50, 20, 40, 10, 0], st: 0, unterhalt: 420, schmutz: 12, frei: 1, jobs: 5, brand: 0.2 },
  busdepot: { n: 'Busbahnhof', d: 'Für zwei Buslinien. Danach antippen und Linie anlegen.', typ: 'PublicService', preis: 60000, dauer: 8, mat: [60, 20, 50, 10, 30], st: 0, unterhalt: 520, frei: 1, jobs: 5, brand: 0.1 },
  polizei: { n: 'Polizeiwache', d: 'Macht die Nachbarschaft sicher.', typ: 'PublicService', preis: 76000, dauer: 9, mat: [60, 50, 30, 20, 30], st: 2, jobs: 6, unterhalt: 800, brand: 0.1 },
};
export function zeichneZusatz(art, quader, setz) {   // quader(x0, x1, y0, y1, z0, z1, Material, Bauphase)
  if (art === 'wind') {
    quader(5, 10, -3, -1, 5, 10, M.beton, 3); quader(6, 9, 0, 0, 6, 9, M.betonD, 4); quader(7, 8, 1, 22, 7, 8, M.weiss, 4); quader(6, 9, 23, 24, 6, 10, M.putzA, 5); quader(7, 8, 23, 24, 5, 5, M.rot, 6);
    // Die drei Flügel drehen sich im Wind und stehen deshalb in szene.js (windrad)
    quader(7, 8, -1, -1, 0, 4, M.gehweg, 7); for (const [x, z] of [[2, 3], [13, 4], [3, 12], [12, 13]]) setz(x, 0, z, M.blumeG, 7); return true;
  }
  if (art === 'wasserturm') {
    quader(3, 12, -3, -1, 3, 12, M.beton, 3); for (const x of [4, 11]) for (const z of [4, 11]) quader(x, x, 0, 13, z, z, M.stahl, 4); for (const y of [4, 9]) { quader(4, 11, y, y, 4, 4, M.stahl, 4); quader(4, 11, y, y, 11, 11, M.stahl, 4); quader(4, 4, y, y, 4, 11, M.stahl, 4); quader(11, 11, y, y, 4, 11, M.stahl, 4); } quader(7, 8, 0, 13, 7, 8, M.blau, 5);
    for (let y = 14; y <= 20; y++) for (let x = 2; x <= 13; x++) for (let z = 2; z <= 13; z++) { const d = Math.hypot(x - 7.5, z - 7.5); if (d < (y === 14 ? 4.6 : 5.9)) setz(x, y, z, y === 17 ? M.blau : M.putzB, 5); }
    for (let y = 21; y <= 23; y++) for (let x = 2; x <= 13; x++) for (let z = 2; z <= 13; z++) if (Math.hypot(x - 7.5, z - 7.5) < 5.4 - (y - 21) * 1.9) setz(x, y, z, M.dachB, 6); quader(7, 8, -1, -1, 0, 3, M.gehweg, 7); return true;
  }
  if (art === 'muellhof') {   // Betonhof mit Halle hinten, davor drei Container
    quader(0, 15, -1, -1, 0, 15, M.beton, 3); quader(2, 13, 0, 0, 10, 14, M.betonD, 3); for (const x of [2, 7, 8, 13]) quader(x, x, 1, 4, 10, 10, M.stahl, 4); quader(2, 13, 1, 4, 14, 14, M.blech, 5); quader(2, 2, 1, 4, 11, 13, M.blech, 5); quader(13, 13, 1, 4, 11, 13, M.blech, 5); quader(1, 14, 5, 5, 9, 15, M.gruen, 6); quader(1, 14, 5, 5, 9, 9, M.weiss, 6);
    [[2, M.blau], [6, M.gelb], [10, M.gruen]].forEach(([x, m]) => { quader(x, x + 3, 0, 1, 5, 7, m, 7); quader(x + 1, x + 2, 1, 1, 6, 6, M.erde, 7); }); for (let i = 0; i < 16; i++) if (i < 5 || i > 10) setz(i, 0, 0, M.laub, 7); return true;
  }
  if (art === 'busdepot') {   // Bussteige mit Glasdach, Häuschen und Uhrturm
    quader(0, 15, -1, -1, 0, 15, M.betonD, 3); quader(1, 14, 0, 0, 9, 11, M.gehweg, 3); quader(1, 14, -1, -1, 1, 2, M.gehweg, 3); for (const x of [2, 7, 12]) quader(x, x, 1, 3, 10, 10, M.stahl, 4); quader(1, 13, 4, 4, 8, 12, M.glas, 6); quader(1, 13, 4, 4, 8, 8, M.stahl, 5);
    quader(2, 6, 0, 2, 13, 15, M.putzW, 5); quader(3, 5, 1, 1, 13, 13, M.glas, 5); quader(2, 6, 3, 3, 13, 15, M.blau, 6); quader(13, 14, 0, 7, 13, 14, M.putzB, 5); quader(13, 14, 8, 8, 13, 14, M.blau, 6); return true;
  }
  return false;
}
