// Voxel City – Aufzug (IElevatorController): FIFO-Warteschlange, feste Kapazität, Türen nur auf, wenn die Kabine wirklich steht (|Δh| < 0,05).
export const PLAETZE = 4, TEMPO = 1.4, TUERZEIT = 1.2;
export const neuerAufzug = () => ({ h: 0, ziel: 0, tuer: 0, warte: [], drin: [] });   // warte: [npc, von, nach], drin: [npc, nach]
export function rufen(L, npc, von, nach) { if (!L.warte.some((w) => w[0] === npc) && !L.drin.some((w) => w[0] === npc)) L.warte.push([npc, von, nach]); }
export const offen = (L) => L.tuer > 0 && Math.abs(L.h - Math.round(L.h)) < 0.05;
export function fahre(L, dt, raus, rein) {   // raus(npc, stock): ausgestiegen
  if (L.tuer > 0) { L.tuer -= dt; if (L.tuer > 0) return; }
  if (!L.warte.length && !L.drin.length) return;
  // Wer zuerst einsteigt, wird zuerst gefahren; leer fährt die Kabine zum ältesten Ruf
  L.ziel = L.drin.length ? L.drin[0][1] : L.warte[0][1];
  const d = L.ziel - L.h, s = TEMPO * dt, vor = L.h; L.h = Math.abs(d) <= s ? L.ziel : L.h + Math.sign(d) * s;
  // unterwegs anhalten, wenn hier jemand aussteigt oder (bei freiem Platz) der Nächste der Schlange wartet
  const f = Math.round(L.h), hier = Math.abs(L.h - f) < 0.05 || (vor - f) * (L.h - f) < 0; if (!hier) return;
  const aus = L.drin.filter((w) => w[1] === f); const ein = [];
  for (const w of L.warte) { if (L.drin.length - aus.length + ein.length >= PLAETZE) break; if (w[1] === f) ein.push(w); }
  if (!aus.length && !ein.length) return;
  L.h = f; L.tuer = TUERZEIT; L.drin = L.drin.filter((w) => w[1] !== f); L.warte = L.warte.filter((w) => !ein.includes(w));
  for (const w of aus) raus(w[0], f); for (const w of ein) { L.drin.push([w[0], w[2]]); if (rein) rein(w[0]); }
}
export function entferne(L, npc) { L.warte = L.warte.filter((w) => w[0] !== npc); L.drin = L.drin.filter((w) => w[0] !== npc); }
