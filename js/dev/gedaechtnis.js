// Dev-Schule: Gedächtnis-Modell. Reine Rechnung ohne Oberfläche (Test: tests/dev/test_planer.mjs).
//   Haltbarkeit h eines Themas = so viele Tage, bis man es nur noch zu etwa 90 % abrufen kann. Kurvenform wie beim offenen Lernkarten-Verfahren FSRS.
//   Zwei Vorhersagen laufen nebeneinander: die feste Tabelle (h = ABSTAND je Stufe) und das eigene Modell (h wächst und schrumpft mit jedem Abruf).
//   Das eigene Modell plant erst, wenn es besser vorhersagt, wie viel man nach einer Pause richtig hat. Vorher rechnet es nur mit.
//   st.gd = { l: {Lektion: [h, letzter Abruf]}, e: wie stark h bei dir wächst, n: Abrufe mit Pause, t/m: Fehlersumme Tabelle/Modell, d/d2: Unterschied und sein Quadrat,
//             bt/bm: [richtig, erwartet] = Grundquote je Vorhersage, an: Modell plant }
export const ABSTAND = [1, 2, 5, 12, 25, 50, 90];   // Tage bis zur nächsten Wiederholung je Stufe
export const AB = 40;   // so viele Abrufe mit Pause braucht der Vergleich
const F = 19 / 81, zw = (x, a, b) => Math.min(b, Math.max(a, x));
const nr = (tag) => { const [y, m, d] = tag.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export const tageZwischen = (a, b) => nr(b) - nr(a);
export const kurve = (tage, h) => (1 + (F * Math.max(0, tage)) / h) ** -0.5;
export const neuesModell = () => ({ l: {}, e: 1, n: 0, t: 0, m: 0, d: 0, d2: 0, bt: [0, 0], bm: [0, 0], an: false });
const modell = (st) => (st.gd ||= neuesModell());
const grund = ([r, e]) => zw((9.5 + r) / (10 + e), 0.4, 1);   // auch frisch Gelerntes ist nicht immer richtig. Startet bei 95 %

// Letzter Abruf und Haltbarkeit eines Themas. Fehlt es im Modell (älterer Stand), kommt beides aus dem Wiederholungs-Plan.
export function thema(st, id) {
  const l = modell(st).l[id]; if (l) return l;
  const k = st.k[id]; if (!k) return null; let t = st.lek[id] || '';
  for (const q in st.q) if (q.startsWith(id + '.') && q.lastIndexOf('.') === id.length && st.q[q][2] > t) t = st.q[q][2];
  return t ? [ABSTAND[k.s], t] : null;
}
// Beim Öffnen: Themen aus älteren Ständen eintragen, bevor neue Antworten das Datum ändern
export function nachtragen(st) { const g = modell(st); for (const id in st.k) if (!g.l[id]) { const l = thema(st, id); if (l) g.l[id] = l; } }
export const seit = (st, id, tag) => { const l = thema(st, id); return l ? Math.max(0, tageZwischen(l[1], tag)) : null; };
// Haltbarkeit, nach der gerade geplant wird
export const haltbar = (st, id) => (st.gd?.an ? thema(st, id)?.[0] : st.k[id] && ABSTAND[st.k[id].s]) || null;
// Geschätzt: So gut ist das Thema heute noch abrufbar (0 bis 1)
export const abrufbar = (st, id, tag) => { const d = seit(st, id, tag), h = haltbar(st, id); return d === null || !h ? null : kurve(d, h); };

// Ein Abruf: y = Anteil richtiger Antworten zu diesem Thema in einer Runde. Vor dem Ändern der Stufe aufrufen.
export function abruf(st, id, y, tag) {
  const g = modell(st), alt = thema(st, id); if (!alt) { g.l[id] = [1, tag]; return; }
  let [h, t] = alt; const d = tageZwischen(t, tag);
  if (d >= 1) {
    const kt = kurve(d, ABSTAND[st.k[id]?.s ?? 1]), km = kurve(d, h), pt = grund(g.bt) * kt, pm = grund(g.bm) * km, ft = (y - pt) ** 2, fm = (y - pm) ** 2;
    g.n++; g.t += ft; g.m += fm; g.d += ft - fm; g.d2 += (ft - fm) ** 2; g.bt[0] += y; g.bt[1] += kt; g.bm[0] += y; g.bm[1] += km;
    // Wer sich nach langer Pause noch erinnert, behält es länger. Zu früh wiederholt bringt wenig.
    const auf = 1 + 1.2 * g.e * zw((1 - km) / 0.1, 0.1, 2.5);
    h = zw(h * auf ** y * 0.4 ** (1 - y), 0.5, 365); g.e = zw(g.e * Math.exp(0.08 * (y - pm)), 0.3, 3);
    vergleiche(g);
  } else if (y < 1) h = Math.max(0.5, h * 0.8 ** (1 - y));
  g.l[id] = [Math.round(h * 100) / 100, tag];
}
// Übernehmen nur, wenn der Vorsprung größer ist als das Zufallsrauschen (3 Standardfehler) und mindestens 2 % ausmacht.
// Simuliert: Bei Lernenden, die genau der Tabelle entsprechen, übernimmt es dann fälschlich nur bei etwa 1 von 100 (test_planer.mjs)
function vergleiche(g) {
  const m = g.d / g.n; if (g.an) { if (m <= 0) g.an = false; return; }
  if (g.n < AB || g.n % 10) return; const se = Math.sqrt(Math.max(0, g.d2 / g.n - m * m) / g.n); g.an = m > 3 * se && g.d > 0.02 * g.t;
}
// Tage bis zur nächsten Wiederholung nach einer fehlerfreien Runde
export const abstand = (st, id, stufe, deckel) => (st.gd?.an ? zw(Math.round(thema(st, id)?.[0] || 1), 1, deckel ?? 180) : ABSTAND[stufe]);
export function bericht(st) { const g = st.gd || neuesModell(); return { n: g.n, an: g.an, fehlt: Math.max(0, AB - g.n), besser: g.t ? (g.t - g.m) / g.t : 0 }; }
