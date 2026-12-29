// Dev-Schule: Buch-Aufgaben (lesen, dann Fragen). Reine Rechnung ohne Oberfläche (Test: tests/dev/test_buch.mjs).
//   st.buch = true, wenn man das Buch hat · st.b = { s: nächste Seite, stufe: 0–6, pause: Zeitpunkt (ms), n: erledigte Aufgaben, nochmal, grund }
//   Die Stufe bestimmt die Länge: Läuft es gut, werden es mehr Seiten und Fragen, sonst weniger.
export const SEITEN = [2, 3, 4, 6, 8, 10, 12], FRAGEN = [3, 4, 5, 6, 7, 8, 10], PAUSE_MIN = 15;

export const lesestand = (st, kurs) => (st.b ||= { s: kurs.buch.kap[0][2], stufe: 1, pause: 0, n: 0, nochmal: 0, grund: '' });
// Wer kurze Runden eingestellt hat, bekommt auch bei gutem Lauf keine langen Buch-Aufgaben
const deckel = (st) => { const m = st.ziel?.min || 20; return m <= 10 ? 2 : m <= 20 ? 4 : m <= 30 ? 5 : 6; };
export const stufe = (st, kurs) => Math.min(lesestand(st, kurs).stufe, deckel(st));
export const fragenZahl = (st, kurs) => FRAGEN[stufe(st, kurs)];
export const kapEnde = (kurs, i) => (kurs.buch.kap[i + 1]?.[2] ?? kurs.buch.ende + 1) - 1;
export const durch = (st, kurs) => lesestand(st, kurs).s > kurs.buch.ende;

// ---------- Pause ----------
export const pausieren = (st, kurs, jetzt) => { lesestand(st, kurs).pause = jetzt + PAUSE_MIN * 60000; };
export const pauseEnde = (st, kurs) => { lesestand(st, kurs).pause = 0; };
export const pauseRest = (st, kurs, jetzt) => { const r = lesestand(st, kurs).pause - jetzt; return r > 0 && r <= PAUSE_MIN * 60000 ? Math.ceil(r / 60000) : 0; };   // ganze Minuten; falsch gestellte Uhr sperrt nie dauerhaft
// Dürfen Buch-Aufgaben gerade von selbst kommen?
export const dran = (st, kurs, jetzt) => !!st.buch && !durch(st, kurs) && !pauseRest(st, kurs, jetzt);

// ---------- Der nächste Abschnitt ----------
export function abschnitt(st, kurs) {
  if (durch(st, kurs)) return null;
  const b = lesestand(st, kurs), k = kurs.buch.kap; let i = 0; while (i + 1 < k.length && k[i + 1][2] <= b.s) i++;
  const ende = kapEnde(kurs, i); let bis = Math.min(ende, b.s + SEITEN[stufe(st, kurs)] - 1);
  if (ende - bis <= 1) bis = ende;   // keine einzelne Restseite übrig lassen
  return { kap: k[i][0], titel: k[i][1], von: b.s, bis, seiten: bis - b.s + 1, letzter: bis === ende };
}
// Welche Lektionen passen zum Gelesenen? Erst die aus dem Abschnitt, dann Gelerntes aus dem Kapitel, dann aus früheren Kapiteln.
export function themen(st, kurs, a) {
  const alle = kurs.kapitel.flatMap((k) => k.l).filter((l) => l.b && l.q.some((q) => q.a !== 'code'));
  const kap = alle.filter((l) => l.b[0] === a.kap), hier = kap.filter((l) => l.b[1] >= a.von && l.b[1] <= a.bis);
  const rest = kap.filter((l) => !hier.includes(l) && (st.lek[l.id] ? l.b[1] <= a.bis : a.letzter && l.b[1] === 0));
  return { hier: [...hier, ...rest].map((l) => l.id), frueher: alle.filter((l) => l.b[0] < a.kap && st.lek[l.id]).map((l) => l.id).reverse() };
}
// Nach einer Buch-Aufgabe: Länge anpassen und weiterblättern. fragen = 0: es gab nichts zu prüfen, die Länge bleibt.
export function fertig(st, kurs, a, quote, fragen) {
  const b = lesestand(st, kurs), vor = stufe(st, kurs); b.n++;
  if (fragen >= 2) {
    if (quote >= 0.8) b.stufe = Math.min(SEITEN.length - 1, vor + 1);
    else if (quote < 0.6) b.stufe = Math.max(0, vor - 1);
  }
  const nachher = stufe(st, kurs), schwer = fragen >= 2 && quote < 0.4 && !b.nochmal;
  b.nochmal = schwer ? 1 : 0;
  if (!schwer) b.s = a.bis + 1;   // ging es sehr schief, kommt derselbe Anfang noch einmal, aber kürzer
  b.grund = schwer ? 'Der Abschnitt kommt nochmal, aber kürzer.' : nachher > vor ? 'Das lief gut, darum ist die nächste Buch-Aufgabe länger.' : nachher < vor ? 'Die nächste Buch-Aufgabe ist kürzer, damit mehr hängen bleibt.' : quote >= 0.8 && fragen >= 2 && vor === deckel(st) ? 'Länger wird es bei deiner eingestellten Zeit nicht.' : '';
  return b.grund;
}
export const setzeSeite = (st, kurs, s) => { const b = lesestand(st, kurs), k = kurs.buch; if (!Number.isInteger(s) || s < k.kap[0][2] || s > k.ende) return false; b.s = s; b.nochmal = 0; return true; };
