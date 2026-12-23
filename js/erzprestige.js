// Erzbomber – Prestige (ab 6.18): Neustart mit dauerhaften Vorteilen. Zustand S.prest = { lv, pts, all, up, looks, look }, S.run = Verdienst seit dem letzten Neustart.
// Alle Obergrenzen stehen hier. Die Anforderung wächst wie eine Quadratzahl (nicht exponentiell) und bleibt damit immer erreichbar.
export const PREST0 = () => ({ lv: 0, pts: 0, all: 0, up: {}, looks: {}, look: '' });
export const P_BASIS = 120000;
export const pReq = (lv) => { const v = P_BASIS * Math.pow(1 + lv * 0.8, 2); const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
// Punkte: fester Grundbetrag, der mit dem Level leicht steigt, plus Bonus fürs Weiterspielen (je Verdopplung +2, höchstens +10)
export const pGain = (lv, run) => (run < pReq(lv) ? 0 : 5 + Math.min(10, lv) + Math.min(10, Math.floor(2 * Math.log2(run / pReq(lv)))));
export const PUPS = [
  { k: 'gold', ic: 'coin', c: '#ffd84a', n: 'Goldader', d: 'Jedes Erz bringt dauerhaft mehr Münzen.', max: 10, cost: (l) => 1 + l, val: (l) => l * 0.1, fmt: (v) => '+' + Math.round(v * 100) + ' %' },
  { k: 'beute', ic: 'clover', c: '#4fd672', n: 'Reiche Beute', d: 'Mehr Chance, dass eine Explosion doppeltes Erz bringt.', max: 8, cost: (l) => 1 + l, val: (l) => l * 0.03, fmt: (v) => '+' + Math.round(v * 100) + ' %' },
  { k: 'kraft', ic: 'blast', c: '#ff5a3c', n: 'Meistersprenger', d: 'Alle Bomben machen dauerhaft mehr Schaden.', max: 10, cost: (l) => 1 + l, val: (l) => l * 0.08, fmt: (v) => '+' + Math.round(v * 100) + ' %' },
  { k: 'rabatt', ic: 'tag', c: '#2ee6a8', n: 'Mengenrabatt', d: 'Bomben und Upgrades kosten weniger.', max: 8, cost: (l) => 2 + l, val: (l) => l * 0.04, fmt: (v) => '−' + Math.round(v * 100) + ' %' },
  { k: 'foerd', ic: 'bot', c: '#5ad1ff', n: 'Förderroboter', d: 'Holt von selbst Erz aus der aktuellen Mine in deinen Rucksack, solange du spielst.', max: 6, cost: (l) => 2 + l, val: (l) => l, fmt: (v) => (v ? v + ' Erz alle 8 s' : 'aus') },
  { k: 'lager', ic: 'stack', c: '#9fb0c4', n: 'Volle Lager', d: 'Alle Bomben haben eine Ladung mehr auf Vorrat.', max: 2, cost: (l) => 6 + l * 8, val: (l) => l, fmt: (v) => '+' + v },
  { k: 'start', ic: 'bag', c: '#ffb02e', n: 'Startkapital', d: 'Mit so vielen Münzen startest du nach jedem Prestige.', max: 5, cost: (l) => 1 + l * 2, val: (l) => (l ? 500 * Math.pow(4, l - 1) : 0), fmt: (v) => v.toLocaleString('de-DE') },
  { k: 'minen', ic: 'gem', c: '#8ff0ff', n: 'Alte Karten', d: 'So viele Minen sind nach einem Prestige schon offen.', max: 4, cost: (l) => 4 + l * 4, val: (l) => 1 + l, fmt: (v) => v + (v === 1 ? ' Mine' : ' Minen') },
];
export const PUPK = Object.fromEntries(PUPS.map((u) => [u.k, u]));
// Looks: nur Aussehen – eigene Bombenfarben, Flugspur und Funken
export const LOOKS_P = {
  neon: { n: 'Neon', d: 'Leuchtendes Türkis und Pink.', cost: 3, c: [[0.08, 0.1, 0.16], [0.15, 1, 0.9], [1, 0.25, 0.75], [1, 0.25, 0.75]], f: [[0.15, 1, 0.9], [1, 0.3, 0.8]] },
  lava: { n: 'Vulkan', d: 'Dunkles Gestein mit glühenden Kanten.', cost: 5, c: [[0.14, 0.08, 0.08], [1, 0.4, 0.05], [1, 0.75, 0.2], [0.5, 0.15, 0.08]], f: [[1, 0.35, 0.05], [1, 0.8, 0.25]] },
  gal: { n: 'Galaxie', d: 'Tiefes Violett mit Sternenstaub.', cost: 8, c: [[0.16, 0.07, 0.34], [0.55, 0.4, 1], [0.95, 0.95, 1], [0.35, 0.2, 0.7]], f: [[0.6, 0.45, 1], [1, 1, 1], [0.4, 0.8, 1]] },
  // nur über Meilensteine
  stern: { n: 'Sternstunde', d: 'Weißgold mit Funkenregen.', ms: 'Eine Million Blöcke', c: [[0.95, 0.93, 0.85], [1, 0.8, 0.25], [1, 1, 1], [0.8, 0.6, 0.2]], f: [[1, 1, 0.85], [1, 0.8, 0.3]] },
  regen: { n: 'Regenbogen', d: 'Jeder Funke hat eine andere Farbe.', ms: 'Ereignishorizont', c: [[0.2, 0.2, 0.26], [1, 0.35, 0.4], [1, 0.85, 0.3], [0.3, 0.7, 1]], f: [[1, 0.3, 0.3], [1, 0.7, 0.2], [0.4, 1, 0.4], [0.3, 0.7, 1], [0.8, 0.4, 1]] },
  frost: { n: 'Eiszeit', d: 'Klares Eis mit blauem Kern.', ms: 'Legende', c: [[0.75, 0.9, 1], [0.35, 0.7, 1], [1, 1, 1], [0.6, 0.8, 0.95]], f: [[0.7, 0.92, 1], [1, 1, 1]] },
};
export const WEG = ['Münzen und Erze im Rucksack', 'Gekaufte Bomben und ihre Upgrades', 'Werkstatt-Upgrades', 'Freigeschaltete Minen und ihre Löcher'];
export const BLEIBT = ['Prestige-Upgrades und Punkte', 'Story-Fortschritt und Relikte', 'Goldene Skins und Meisterschaft', 'Power-ups, Meilensteine und Statistik'];
