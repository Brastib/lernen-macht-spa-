// Dev-Schule: Verstehen statt nur Können. Reine Rechnung ohne Oberfläche (Test: tests/dev/test_verstehen.mjs).
//   wenn    „Was wäre, wenn?“: Umbauten aus q.wn (tools/dev/bauen.py hat beide Fassungen laufen lassen)
//   bild    Speicherbild vorhersagen: Fragen entstehen aus dem Unterschied zwischen zwei Schritten
//   mein    „Erklär deinen Code“: Fragen aus der Schritt-Ansicht des eigenen Programms
//   kopf    „Aus dem Kopf“: eine gelöste Aufgabe nochmal, ohne Startcode, Tipp und Lösung
//   warum, duell, bild: Inhalte in verstehen.json (tools/dev/verstehen.py). st.vs = { 'warum.teilen': [Tag, richtig, von] } · st.worte = { id: [Tag, Text] }
import { plusTage } from './stand.js';

export const TEXT = {
  grenze: '`<` hört vor der Grenze auf, `<=` nimmt sie noch mit.', anfang: 'Die Schleife beginnt bei einer anderen Zahl.', dreh: 'Größer und kleiner sind vertauscht.', gleich: 'Der Unterschied zeigt sich nur, wenn beide Werte genau gleich sind.', nicht: '`==` fragt „ist gleich“, `!=` fragt „ist nicht gleich“.', undoder: 'Bei `&&` müssen beide Seiten stimmen, bei `||` reicht eine.', einfach: 'Ein einzelnes `=` speichert. Im `if` wird aber ein Ja oder Nein gebraucht.',
  teilen: '`/` teilt, `%` gibt den Rest.', mal: 'Aus Malnehmen wird Plusrechnen.', plus: 'Aus Plus wird Minus.', ersetzt: '`+=` rechnet dazu, `=` überschreibt, was vorher da war.', zurueck: '`++` zählt hoch, `--` zählt runter.', null: 'Der Startwert ist 1 statt 0.', eins: 'Es geht um einen Platz weiter hinten. Gezählt wird ab 0.', ende: 'Der letzte Platz ist die Anzahl minus 1.',
  parse: 'Ein Text ist keine Zahl, auch wenn nur Ziffern darin stehen.', komma: 'Eine `int`-Variable kann keine Nachkommastellen aufnehmen.', dollar: 'Ohne `$` werden die `{ }` nicht ausgerechnet.', return: 'Ohne `return` gibt die Methode nichts zurück.', void: '`void` heißt: Es kommt nichts zurück.', private: 'Mit `private` kommt man nur noch von innen heran.', neu: '`null` heißt: Es ist kein Objekt da.', override: 'Ohne `override` gibt es zwei Methoden mit gleichem Namen. Über den Elterntyp läuft dann die der Eltern.', base: 'Ohne `base` fehlt der Teil der Eltern.', kopie: 'Ohne `new List<…>(…)` entsteht keine Kopie. Beide zeigen auf dieselbe Liste.', filter: 'Der Filter lässt jetzt die anderen durch.', reihe: '`OrderBy` beginnt mit dem Kleinsten, `OrderByDescending` mit dem Größten.', await: 'Ohne `await` geht es sofort weiter, statt zu warten.',
};
export const WIRKUNG = { x: 'Etwas anderes', g: 'Genau dasselbe', a: 'Es stürzt beim Laufen ab', c: 'Es startet gar nicht' };
const mische = (l, zufall) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- Was wäre, wenn? ----------
// Eigene Lösungen und Musterlösungen nur von Aufgaben, die schon gelöst sind, sonst wäre die Lösung verraten
export function wenn(st, l, { zufall = Math.random, n = 2, art = null } = {}) {
  const out = [];
  for (const q of l.q) {
    if (!q.wn || (q.a === 'code' && !st.q[q.id]?.[0])) continue; const c = q.a === 'code' ? q.l : q.c, t = q.a === 'code' ? q.t[0] : { ein: [], aus: q.x };
    q.wn.forEach(([z, neu, was, w, aus], i) => { if (!art || q.w[0] === art) out.push({ a: 'wenn', f: 'Eine Zeile wird geändert. Was kommt dann heraus?', c, z, neu, was, wirkung: w, aus: w === 'x' ? aus : null, meldung: w === 'x' || w === 'g' ? null : aus, vorher: t.aus, ein: t.ein, w: q.w, e: `${w === 'g' ? 'Mit diesen Werten macht es keinen Unterschied. ' : ''}${TEXT[was]}`, id: `wenn.${q.id}.${i}`, von: q.id, lek: l.id, erzeugt: true }); });
  }
  // Jede Aufgabe höchstens einmal, und nicht nur Umbauten, bei denen etwas anderes herauskommt
  const da = new Set(), wahl = []; for (const q of mische(out, zufall).sort((a, b) => (st.va?.[a.id] || '').localeCompare(st.va?.[b.id] || ''))) if (!da.has(q.von)) { da.add(q.von); wahl.push(q); if (wahl.length >= n) break; } return wahl;
}
const eng = (s) => String(s).replace(/\r/g, '').split('\n').map((z) => z.trim()).join('\n').replace(/[„“”]/g, '"').replace(/\n+$/, '').replace(/[ \t]+/g, ' ').trim();
const locker = (s) => eng(s).replace(/(\d)\.(?=\d)/g, '$1,').toLowerCase();
export function pruefeWenn(q, wahl, text) { const ok = wahl === q.wirkung && (wahl !== 'x' || locker(text) === locker(q.aus)); return { ok, nah: !ok && wahl === 'x' && q.wirkung === 'x', loesung: q.wirkung === 'x' ? q.aus : WIRKUNG[q.wirkung] }; }
// Welches Stück der Zeile ist neu? Auf ganze Wörter und Zeichenfolgen erweitert: [davor, neu, danach]
export function unterschied(alt, neu) { let a = 0, b = 0; while (a < alt.length && a < neu.length && alt[a] === neu[a]) a++; while (b < alt.length - a && b < neu.length - a && alt[alt.length - 1 - b] === neu[neu.length - 1 - b]) b++; const w = /[\w$"]/; while (a > 0 && w.test(neu[a - 1]) && w.test(neu[a] || alt[a] || '')) a--; while (b > 0 && w.test(neu[neu.length - b]) && w.test(neu[neu.length - b - 1] || '')) b--; return [neu.slice(0, a), neu.slice(a, neu.length - b), neu.slice(neu.length - b)]; }
export const geaendert = (q) => q.c.split('\n').map((z, i) => (i === q.z ? q.neu : z)).join('\n');

// ---------- Speicherbild ----------
// Schritt: [Zeile, Variablen, Ausgabe, [Stapel, Heap]] · Wert: Text, oder Zahl = Nummer eines Objekts auf dem Heap
const einfach = (w) => typeof w === 'string' && /^(-?\d+(\.\d+)?|true|false|null|"[^"]{0,14}")$/.test(w);
const oben = (b) => b[0][b[0].length - 1], alsMap = (l) => new Map(l.map((x) => [x[0], x[1]])), ohneRef = (n) => n.replace(/^ref /, '');
// Ein struct steht als Text da: „Punkt { X: 1, Y: 2 }“. Gefragt wird nach dem Feld, das sich geändert hat, sonst nach dem ersten
const teile = (w) => { const m = typeof w === 'string' && /^\w+ \{ (.+) \}$/.exec(w); return m ? m[1].split(', ').map((x) => x.split(': ')) : null; };
function feldFrage(v, w) { const n = teile(w); if (!n) return null; const alt = new Map(teile(v) || []), x = n.find(([f, y]) => alt.has(f) && alt.get(f) !== y) || n[0]; return einfach(x[1]) ? { teil: x[0], x: x[1] } : null; }
export function bildFragen(p, max = 7) {
  const out = []; let neue = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1][3], b = p[i][3], zeile = p[i - 1][0], fa = oben(a), fb = oben(b), tiefer = b[0].length - a[0].length, dazu = (o) => out.push({ i, zeile, ...o });
    const ha = new Map(a[1].map((o) => [o[0], o])), hb = new Map(b[1].map((o) => [o[0], o]));
    const pfeil = (name, w, wo) => { const neu = typeof w === 'number' && !ha.has(w) && ![...Array(i)].some((_, k) => p[k][3][1].some((o) => o[0] === w)); if (neu && ++neue > 2) return; dazu({ k: 'pfeil', name, wo, x: w === 'null' ? 'null' : neu ? 'neu' : w, p: neu ? 1 : 4 }); };
    // Variablen der laufenden Methode
    if (tiefer <= 0 || fb[1].length) {
      const alt = tiefer === 0 && fa[0] === fb[0] ? alsMap(fa[1]) : tiefer < 0 ? alsMap(a[0][b[0].length - 1]?.[1] || []) : new Map(); let n = 0;
      for (const [name, w] of fb[1]) { const v = alt.get(name), m = ohneRef(name); if (v === w && !(tiefer < 0 && einfach(w) && !n)) continue; if (n >= 2) break;
        if (m === 'this') continue;
        if (typeof w === 'number' || (w === 'null' && typeof v === 'number')) { pfeil(m, w, null); n++; } else if (einfach(w)) { dazu({ k: 'wert', name: m, x: w, p: v === w ? 5 : tiefer > 0 ? 2 : v === undefined ? 1 : 3 }); n++; } else { const t = feldFrage(v, w); if (t) { dazu({ k: 'wert', name: m, ...t, p: 3 }); n++; } } }   // nach einer Methode auch nach dem fragen, was gleich geblieben ist
    }
    // Felder von Objekten, die es schon gab
    let n = 0; for (const [nr, o] of hb) { const v = ha.get(nr); if (!v || n >= 1) continue; const alt = alsMap(v[2]); for (const [f, w] of o[2]) if (alt.get(f) !== w && n < 1) { n++; if (typeof w === 'number' || (w === 'null' && typeof alt.get(f) === 'number')) pfeil(f, w, nr); else if (einfach(w)) dazu({ k: 'wert', name: f, wo: nr, x: w, p: 4 }); else { const t = feldFrage(alt.get(f), w); if (t) dazu({ k: 'wert', name: f, wo: nr, ...t, p: 4 }); } } }
    // Was niemand mehr erreicht
    const weg = [...ha.keys()].filter((nr) => !hb.has(nr)); if (weg.length === 1 && ha.size > 1) dazu({ k: 'weg', x: weg[0], p: 6 });
  }
  const gut = out.slice().sort((x, y) => y.p - x.p).slice(0, max); return out.filter((f) => gut.includes(f));   // die wichtigsten, in der Reihenfolge des Programms
}
export const bildAufgabe = (d) => ({ a: 'bild', f: `${d.t}\nWas passiert dabei im Speicher?`, c: d.c, p: d.p, x: d.x, w: d.w, e: d.e, id: `bild.${d.id}`, lek: d.lek, erzeugt: true });
export const wertGleich = (a, b) => { const g = (s) => locker(String(s).replace(/['’]/g, '"')).replace(/^"|"$/g, ''); return g(a) === g(b); };

// ---------- Erklär deinen Code ----------
// lauf = { schritte, aus, voll } aus dem Labor · mehr = [[Eingaben, Ausgabe]…] weitere Tests der Aufgabe
export function meinFragen(code, lauf, { mehr = [], zufall = Math.random, n = 3, lek = null, w = ['handwerk'], id = '' } = {}) {
  const p = lauf.schritte, zs = code.split('\n'), kand = { oft: [], wert: [], naechste: [], aus: [] }, wieoft = {}, lief = {}; for (const s of p) if (s[0]) lief[s[0]] = (lief[s[0]] || 0) + 1;
  const stand = (v) => v.filter(([a, x]) => a !== 'this' && /^.{1,24}$/.test(x)).slice(-5).map(([a, x]) => `\`${a}\` = \`${x}\``).join(', '), malText = (k) => (k === 1 ? 'zum ersten Mal' : `zum ${k}. Mal`), tief = (s) => s[3]?.[0].length ?? 1;
  for (let i = 0; i < p.length - 1; i++) {
    const [z, v] = p[i], [z2, v2] = p[i + 1]; if (!z) continue; const k = (wieoft[z] = (wieoft[z] || 0) + 1), mal = lief[z] > 1 ? ` ${malText(k)}` : '';
    if (z2 && k <= 3 && z2 !== z) { let f = z + 1; while (f <= zs.length && !/[\w]/.test(zs[f - 1] || '')) f++; kand.naechste.push([z2 !== f ? 2 : 1, { a: 'fehler', f: `Zeile ${z} läuft gerade${mal}.${stand(v) ? ` Vorher: ${stand(v)}.` : ''} Welche Zeile kommt direkt danach?`, tipp: 'Tipp auf die Zeile, die als Nächstes läuft.', x: z2 - 1, mark: z - 1 }]); }
    if (tief(p[i]) === tief(p[i + 1])) { const alt = new Map(v); for (const [a, x] of v2) if (alt.has(a) && alt.get(a) !== x && einfach(x) && k <= 4) kand.wert.push([1 + Math.min(k, 3) / 2, { a: 'ausgabe', f: `Zeile ${z} läuft${mal}. Vorher ist \`${a}\` = \`${alt.get(a)}\`. Was steht danach in \`${a}\`?`, x, mark: z - 1 }]); }
  }
  if (!lauf.voll) for (const [z, k] of Object.entries(lief)) if (k > 1 && k <= 15) kand.oft.push([k, { a: 'ausgabe', f: `Wie oft läuft Zeile ${z} insgesamt?`, x: String(k), mark: z - 1 }]);
  for (const [ein, aus] of mehr) if (aus && ein.length && aus.length <= 60 && !aus.includes('\n')) kand.aus.push([1, { a: 'ausgabe', f: `Jetzt wird ${ein.map((x) => `\`${x || '(leer)'}\``).join(', ')} eingegeben. Was gibt dein Programm aus?`, x: aus }]);
  const beste = (l) => { if (!l.length) return null; const m = Math.max(...l.map((x) => x[0])), g = l.filter((x) => x[0] >= m - 0.5); return g[Math.floor(zufall() * g.length)][1]; };
  if (kand.oft.length + kand.wert.length + kand.aus.length > 1) kand.naechste = kand.naechste.filter((x) => x[0] > 1);   // „die Zeile darunter“ fragt nichts ab, wenn es Besseres gibt
  return mische(['oft', 'wert', 'naechste', 'aus'], zufall).map((k) => [k, beste(kand[k])]).filter((x) => x[1]).slice(0, n).map(([k, q]) => ({ ...q, art: 'mein', titel: 'Erklär deinen Code', platz: 'Deine Antwort', c: code, p, aus: lauf.aus, w, e: 'Geh dein Programm Schritt für Schritt durch und vergleiche.', id: `mein.${id}.${k}`, lek, erzeugt: true }));
}

// ---------- Aus dem Kopf ----------
const kern = (s) => s.split('\n').filter((z) => z.trim() && !z.trim().startsWith('//'));
// Was im Startcode steht und nicht aus dem Aufgabentext hervorgeht, bleibt stehen. Sonst wäre es Raten statt Erinnern
export function kopfStart(q) {
  const z = kern(q.s); if (z.length > 3 || /\bclass\b|\{\s*$|\)\s*$/m.test(z.join('\n'))) return null;   // ein ganzes Gerüst: so lassen
  const text = q.f.replace(/[`„“"]/g, '').toLowerCase(), aus = (s) => [...s.matchAll(/"([^"]*)"|\b\d+(?:\.\d+)?\b/g)].map((m) => (m[1] ?? m[0]).toLowerCase()).filter(Boolean);
  return z.filter((x) => !/^\s*using /.test(x) && aus(x).some((w) => !text.includes(w))).join('\n');
}
export function kopfListe(st, kurs, tag, pause = 3) {
  const l = []; for (const k of kurs.kapitel) for (const le of k.l) for (const q of le.q) { const s = st.q[q.id]; if (q.a !== 'code' || !s?.[0]) continue; const start = kopfStart(q); l.push({ q, lek: le.id, t: s[2], reif: s[2] <= plusTage(tag, -pause), start, n: start === null ? 1 : 0 }); }
  return l.sort((a, b) => b.reif - a.reif || a.n - b.n || a.t.localeCompare(b.t));
}
export const kopfAufgabe = (x) => ({ ...x.q, s: x.start === null ? x.q.s : x.start ? x.start + '\n' : '', f: x.q.f + (x.start === null ? '\nDas Gerüst bleibt stehen, den Rest schreibst du ohne Hilfe.' : x.start ? '' : `\nDer Editor ist leer. Schreib alles selbst${/ReadLine/.test(x.q.l) ? ', auch das Einlesen' : ''}.`), ohneTipp: true, art: 'kopf' });

// ---------- Auswahl und Merken ----------
export const offen = (st, l) => l.filter((d) => st.lek[d.lek]);
// Erst was noch nie dran war, dann was am längsten her ist oder schiefging
export function naechstes(st, art, liste, zufall = Math.random) {
  const wert = (d) => { const v = st.vs?.[`${art}.${d.id}`]; return v ? [1, v[1] < v[2] ? 0 : 1, v[0]].join() : '0'; }; const l = offen(st, liste).map((d) => [wert(d), zufall(), d]).sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]); return l[0]?.[2] || null;
}
export const geschafft = (st, art, liste) => liste.filter((d) => st.vs?.[`${art}.${d.id}`]).length;
export function merke(st, art, id, tag, richtig, von) { (st.vs ||= {})[`${art}.${id}`] = [tag, richtig, von]; }
export function merkeWorte(st, id, tag, text) { const t = text.trim().slice(0, 600); if (t) (st.worte ||= {})[id] = [tag, t]; }
