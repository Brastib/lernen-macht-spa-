// Dev-Schule: Aufgaben-Fabrik. Setzt aus Bausteinen immer neue Programmier-Aufgaben zusammen. Reine Rechnung (Tests: tests/dev/test_fabrik.mjs, tools/dev/fabrik.py).
//   Aufgabe = Quelle (einlesen) + Filter + Umbau + Ergebnis. Jeder Baustein hat Text, C#, dieselbe Rechnung in JavaScript und die Lektionen, die er braucht.
//   tools/dev/fabrik.py vergleicht beim Bauen Hunderte davon mit dem echten Compiler. guete() verwirft Aufgaben, bei denen ein Baustein keinen Unterschied macht.
//   Arten: kombi (mehrere Themen zusammen) · blind (nur der Auftrag, geheime Tests) · rueck (Regel aus Beispielen finden)
//   st.fab = zuletzt gestellte Bauarten, damit nichts zu bald wiederkommt · st.unklar = Bauarten, die der Lernende abgelehnt hat
import { stufe, zusammen } from './wissen.js';
import { programme } from './planer.js';
import { kopfStart } from './verstehen.js';

const ZAHLEN = [['die Leben deiner Gegner', 1, 40], ['die Münzen in jeder Truhe', 0, 60], ['deine Punkte in jeder Runde', 1, 50], ['die Temperatur an jedem Tag', -9, 30], ['die Preise in Cent', 5, 99], ['deine Schritte in Hundert, Tag für Tag', 2, 80]];
const WORTE = [['Dinge in deinem Rucksack', 'Seil Lampe Karte Messer Apfel Kompass Decke Stein Flasche Brot Schaufel Kerze'], ['die Namen der Spieler', 'Mia Tom Ali Emre Lena Kim Samuel Ada Nele Sofia Ben Emil'], ['Tiere im Zoo', 'Tiger Esel Affe Elefant Pinguin Zebra Schlange Seehund Adler Tapir Nashorn Eule'], ['Befehle für deinen Roboter', 'Start Links Rechts Stopp Heben Senken Drehen Scannen Laden Ende1 Warte Zeigen']].map(([t, w]) => [t, w.split(' ').filter((x) => !/\d/.test(x))]);
const PAARE = [['Spieler und Punkte', 'Mia Tom Ali Kim Ben Ada'.split(' '), 1, 90], ['Ware und Anzahl', 'Holz Erz Seil Brot Gold Stein'.split(' '), 1, 40], ['Kunde und Euro', 'Yilmaz Berg Klein Wolf Sommer Fuchs'.split(' '), 5, 80]];
const summe = (l) => l.reduce((a, b) => a + b, 0), g1 = (x) => x.toFixed(1).replace('.', ',');
// ---------- Bausteine ----------
const QUELLE = {
  zeile: { typ: 'z', l: ['split', 'foreach', 'parse', 'list'], text: (s) => `In einer Zeile stehen Zahlen, mit Leerzeichen getrennt: ${s}.`, ein: (v) => [v.join(' ')], kopf: 'var rest = new List<int>();\nforeach (string teil in Console.ReadLine().Split(\' \'))\n{\n    int x = int.Parse(teil);', tipp: 'Zerleg die Zeile mit `Split(\' \')` und wandle jedes Stück mit `int.Parse` um.' },
  anzahl: { typ: 'z', l: ['for', 'parse', 'list'], text: (s) => `Zuerst kommt eine Zahl \`n\`, danach \`n\` Zeilen mit je einer Zahl: ${s}.`, ein: (v) => [String(v.length), ...v.map(String)], kopf: 'int n = int.Parse(Console.ReadLine());\nvar rest = new List<int>();\nfor (int i = 0; i < n; i++)\n{\n    int x = int.Parse(Console.ReadLine());', tipp: 'Lies erst `n`, dann in einer `for`-Schleife jede Zahl.' },
  bis: { typ: 'z', l: ['while', 'parse', 'list'], text: (s) => `Es kommen Zahlen, jede in einer eigenen Zeile, bis \`ende\` kommt: ${s}.`, ein: (v) => [...v.map(String), 'ende'], kopf: 'var rest = new List<int>();\nstring zeile = Console.ReadLine();\nwhile (zeile != "ende")\n{\n    int x = int.Parse(zeile);\n    zeile = Console.ReadLine();', tipp: 'Lies als Text und vergleich mit `"ende"`, bevor du umwandelst.' },
  worte: { typ: 'w', l: ['split', 'foreach', 'list'], text: (s) => `In einer Zeile stehen Wörter, mit Leerzeichen getrennt: ${s}.`, ein: (v) => [v.join(' ')], kopf: 'var rest = new List<string>();\nforeach (string w in Console.ReadLine().Split(\' \'))\n{', tipp: '`Split(\' \')` macht aus der Zeile einzelne Wörter.' },
  paare: { typ: 'p', l: ['split', 'while', 'parse', 'refout'], text: (s, b) => `Es kommen Zeilen wie \`${b}\`, bis \`ende\` kommt: ${s}.`, ein: (v) => [...v.map(([a, b]) => `${a} ${b}`), 'ende'], kopf: 'var rest = new List<(string name, int zahl)>();\nstring zeile = Console.ReadLine();\nwhile (zeile != "ende")\n{\n    string[] t = zeile.Split(\' \');\n    string name = t[0];\n    int x = int.Parse(t[1]);\n    zeile = Console.ReadLine();', tipp: 'Zerleg jede Zeile in Name und Zahl.' },
};
// p(z, s): würfelt die Werte des Bausteins · f: Rechnung · c: Bedingung oder Ausdruck in C# · nah: ähnliche, falsche Fassungen (für die Güte und für gute Eingaben)
const mitte = (z, s) => z.zahl(Math.ceil(s[1] + (s[2] - s[1]) * 0.3), Math.floor(s[1] + (s[2] - s[1]) * 0.6));
const FILTER = {
  gerade: { typ: 'z', l: ['teilen', 'if'], p: () => [], f: (x) => x % 2 === 0, c: () => 'x % 2 == 0', text: () => 'Nimm nur die geraden Zahlen.', tipp: '`x % 2 == 0` ist bei geraden Zahlen wahr.', nah: () => [[(x) => x % 2 !== 0]] },
  ungerade: { typ: 'z', l: ['teilen', 'if'], p: () => [], f: (x) => x % 2 !== 0, c: () => 'x % 2 != 0', text: () => 'Nimm nur die ungeraden Zahlen.', tipp: 'Bei ungeraden Zahlen ist `x % 2` nicht 0.', nah: () => [[(x) => x % 2 === 0]] },
  teilbar: { typ: 'z', l: ['teilen', 'if'], p: (z) => [z.wahl([3, 4, 5])], f: (x, k) => x % k === 0, c: (k) => `x % ${k} == 0`, text: (k) => `Nimm nur Zahlen, die sich ohne Rest durch ${k} teilen lassen.`, tipp: '`%` gibt den Rest beim Teilen.', wert: (k, z) => k * z.zahl(1, 8) },
  ab: { typ: 'zp', l: ['if'], p: (z, s) => [mitte(z, s)], f: (x, g) => x >= g, c: (g) => `x >= ${g}`, text: (g) => `Nimm nur Zahlen, die mindestens ${g} sind.`, tipp: '„Mindestens“ heißt: Die Zahl selbst zählt mit.', nah: (g) => [[(x) => x > g]], wert: (g) => g },
  unter: { typ: 'zp', l: ['if'], p: (z, s) => [mitte(z, s)], f: (x, g) => x < g, c: (g) => `x < ${g}`, text: (g) => `Nimm nur Zahlen, die kleiner als ${g} sind.`, tipp: '„Kleiner als“ heißt: Die Zahl selbst zählt nicht mit.', nah: (g) => [[(x) => x <= g]], wert: (g) => g },
  zwischen: { typ: 'zp', l: ['if', 'logik'], p: (z, s) => { const a = z.zahl(s[1] + 3, mitte(z, s)); return [a, a + z.zahl(6, Math.max(8, Math.floor((s[2] - s[1]) / 3)))]; }, f: (x, a, b) => x >= a && x <= b, c: (a, b) => `x >= ${a} && x <= ${b}`, text: (a, b) => `Nimm nur Zahlen von ${a} bis ${b}, beide Grenzen zählen mit.`, tipp: 'Zwei Bedingungen, verbunden mit `&&`.', nah: (a, b) => [[(x) => x > a && x <= b], [(x) => x >= a && x < b]], wert: (a, b, z) => z.wahl([a, b]) },
  laenger: { typ: 'w', l: ['if', 'stringm'], p: (z) => [z.wahl([3, 4, 5])], f: (w, n) => w.length > n, c: (n) => `w.Length > ${n}`, text: (n) => `Nimm nur Wörter mit mehr als ${n} Buchstaben.`, tipp: 'Die Anzahl der Buchstaben steht in `w.Length`.', nah: (n) => [[(w) => w.length >= n]] },
  kurz: { typ: 'w', l: ['if', 'stringm'], p: (z) => [z.wahl([4, 5])], f: (w, n) => w.length <= n, c: (n) => `w.Length <= ${n}`, text: (n) => `Nimm nur Wörter mit höchstens ${n} Buchstaben.`, tipp: '„Höchstens“ heißt: Die Zahl selbst zählt mit.', nah: (n) => [[(w) => w.length < n]] },
  mit: { typ: 'w', l: ['if', 'stringm'], p: (z) => [z.wahl(['e', 'a', 'i'])], f: (w, c) => w.includes(c), c: (c) => `w.Contains('${c}')`, text: (c) => `Nimm nur Wörter, in denen ein kleines \`${c}\` vorkommt.`, tipp: '`Contains` sagt, ob etwas darin vorkommt.' },
  ohne: { typ: 'w', l: ['if', 'logik', 'stringm'], p: (z) => [z.wahl(['e', 'a'])], f: (w, c) => !w.includes(c), c: (c) => `!w.Contains('${c}')`, text: (c) => `Lass alle Wörter weg, in denen ein kleines \`${c}\` vorkommt.`, tipp: 'Das `!` dreht eine Bedingung um.' },
};
const UMBAU = {
  mal: { typ: 'zp', l: ['rechnen'], p: (z) => [z.wahl([2, 3, 5, 10])], f: (x, k) => x * k, c: (k) => `x * ${k}`, text: (k) => `Nimm jede Zahl mal ${k}.`, tipp: 'Rechne beim Hinzufügen, nicht erst am Ende.' },
  dazu: { typ: 'zp', l: ['rechnen'], p: (z) => [z.zahl(2, 9)], f: (x, k) => x + k, c: (k) => `x + ${k}`, text: (k) => `Zähl zu jeder Zahl ${k} dazu.`, tipp: 'Rechne beim Hinzufügen, nicht erst am Ende.' },
  halb: { typ: 'zp', l: ['teilen'], p: () => [], f: (x) => Math.trunc(x / 2), c: () => 'x / 2', text: () => 'Halbiere jede Zahl. Was hinter dem Komma steht, fällt weg.', tipp: '`int` geteilt durch `int` schneidet von selbst ab.', nah: () => [[(x) => Math.round(x / 2)]] },
  quadrat: { typ: 'z', l: ['rechnen'], p: () => [], f: (x) => x * x, c: () => 'x * x', text: () => 'Nimm jede Zahl mal sich selbst.', tipp: '`x * x`' },
  abstand: { typ: 'z', l: ['rechnen', 'if'], p: (z, s) => [mitte(z, s)], f: (x, g) => Math.abs(x - g), c: (g) => `Math.Abs(x - ${g})`, text: (g) => `Ersetze jede Zahl durch ihren Abstand zu ${g}. Ein Abstand ist nie negativ.`, tipp: '`Math.Abs` macht aus einer negativen Zahl eine positive.', nah: (g) => [[(x) => x - g]] },
  deckel: { typ: 'zp', l: ['if'], p: (z, s) => [mitte(z, s)], f: (x, g) => Math.min(x, g), c: (g) => `Math.Min(x, ${g})`, text: (g) => `Zahlen über ${g} werden zu ${g}, die anderen bleiben.`, tipp: '`Math.Min` liefert die kleinere von zwei Zahlen. Ein `if` geht auch.' },
  gross: { typ: 'w', l: ['stringm'], p: () => [], f: (w) => w.toUpperCase(), c: () => 'w.ToUpper()', text: () => 'Schreib jedes Wort in Großbuchstaben.', tipp: '`ToUpper()` gibt einen neuen Text zurück.' },
  klammer: { typ: 'w', l: ['interpol'], p: () => [], f: (w) => `[${w}]`, c: () => '"[" + w + "]"', text: () => 'Setz jedes Wort in eckige Klammern, zum Beispiel `[Seil]`.', tipp: 'Texte verbindest du mit `+` oder `$"…"`.' },
  anfang: { typ: 'w', l: ['stringm'], p: (z) => [z.wahl([1, 2, 3])], f: (w, n) => w.slice(0, n), c: (n) => `w.Substring(0, ${n})`, text: (n) => (n === 1 ? 'Nimm von jedem Wort nur den ersten Buchstaben.' : `Nimm von jedem Wort nur die ersten ${n} Buchstaben.`), tipp: '`Substring(0, 2)` liefert die ersten zwei Zeichen.' },
};
const LEER = 'Bleibt nichts übrig, gib `nichts` aus.', oder = (c) => `if (rest.Count == 0) Console.WriteLine("nichts");\nelse\n{\n${c.split('\n').map((z) => '    ' + z).join('\n')}\n}`;
const ERGEBNIS = {
  summe: { typ: 'z', l: ['foreach'], f: (l) => String(summe(l)), c: 'int summe = 0;\nforeach (int r in rest) summe += r;\nConsole.WriteLine(summe);', text: 'Gib die Summe aus.', tipp: 'Fang mit 0 an und zähl jede Zahl dazu.' },
  anzahl: { typ: 'zw', l: ['list'], f: (l) => String(l.length), c: 'Console.WriteLine(rest.Count);', text: 'Gib aus, wie viele übrig sind.', tipp: '`Count` kennt die Anzahl.' },
  groesste: { typ: 'z', l: ['foreach', 'if'], leer: true, f: (l) => String(Math.max(...l)), c: 'int max = rest[0];\nforeach (int r in rest) if (r > max) max = r;\nConsole.WriteLine(max);', text: 'Gib die größte aus.', tipp: 'Fang mit der ersten an, nicht mit 0.' },
  kleinste: { typ: 'z', l: ['foreach', 'if'], leer: true, f: (l) => String(Math.min(...l)), c: 'int min = rest[0];\nforeach (int r in rest) if (r < min) min = r;\nConsole.WriteLine(min);', text: 'Gib die kleinste aus.', tipp: 'Fang mit der ersten an, nicht mit 0.' },
  spanne: { typ: 'z', l: ['foreach', 'if'], leer: true, f: (l) => String(Math.max(...l) - Math.min(...l)), c: 'int min = rest[0], max = rest[0];\nforeach (int r in rest)\n{\n    if (r < min) min = r;\n    if (r > max) max = r;\n}\nConsole.WriteLine(max - min);', text: 'Gib den Unterschied zwischen der größten und der kleinsten aus.', tipp: 'Such beide in einem Durchgang.' },
  schnitt: { typ: 'z', l: ['foreach', 'cast', 'interpol'], leer: true, f: (l) => g1(summe(l) / l.length), c: 'double summe = 0;\nforeach (int r in rest) summe += r;\nConsole.WriteLine($"{summe / rest.Count:F1}");', text: 'Gib den Durchschnitt mit genau einer Nachkommastelle aus.', tipp: 'Die Summe muss `double` sein, sonst fällt das Komma weg. `:F1` zeigt eine Stelle.' },
  reihe: { typ: 'zw', l: ['split'], leer: true, f: (l) => l.join(' '), c: 'Console.WriteLine(string.Join(" ", rest));', text: 'Gib alles in derselben Reihenfolge aus, mit Leerzeichen getrennt.', tipp: '`string.Join(" ", rest)` setzt zusammen.' },
  rueckwaerts: { typ: 'zw', l: ['split'], leer: true, f: (l) => l.slice().reverse().join(' '), c: 'rest.Reverse();\nConsole.WriteLine(string.Join(" ", rest));', text: 'Gib alles in umgekehrter Reihenfolge aus, mit Leerzeichen getrennt.', tipp: '`rest.Reverse()` dreht die Liste um.' },
  sortiert: { typ: 'zw', l: ['split', 'linq2'], leer: true, f: (l) => l.slice().sort((a, b) => (typeof a === 'number' ? a - b : a < b ? -1 : a > b ? 1 : 0)).join(' '), c: 'rest.Sort();\nConsole.WriteLine(string.Join(" ", rest));', text: 'Gib alles nach Größe sortiert aus, die kleinste Zahl zuerst, mit Leerzeichen getrennt.', textw: 'Gib alles nach dem Alphabet sortiert aus, mit Leerzeichen getrennt.', tipp: '`rest.Sort()` sortiert die Liste.' },
  verschiedene: { typ: 'zw', l: ['stackqueue'], f: (l) => String(new Set(l).size), c: 'Console.WriteLine(new HashSet<§T§>(rest).Count);', text: 'Gib aus, wie viele verschiedene übrig sind. Doppelte zählen nur einmal.', tipp: 'Ein `HashSet` wirft Doppelte von selbst weg.', doppelt: true },
  laengstes: { typ: 'w', l: ['foreach', 'if', 'stringm'], leer: true, f: (l) => l.reduce((a, b) => (b.length > a.length ? b : a)), c: 'string lang = rest[0];\nforeach (string r in rest) if (r.Length > lang.Length) lang = r;\nConsole.WriteLine(lang);', text: 'Gib das längste aus, bei Gleichstand das erste.', tipp: 'Nur bei `>` bleibt das erste stehen.', nah: (l) => l.reduce((a, b) => (b.length >= a.length ? b : a)) },
  buchstaben: { typ: 'w', l: ['foreach', 'stringm'], f: (l) => String(summe(l.map((w) => w.length))), c: 'int summe = 0;\nforeach (string r in rest) summe += r.Length;\nConsole.WriteLine(summe);', text: 'Gib aus, wie viele Zeichen das zusammen sind.', tipp: 'Zähl `Length` von jedem zusammen.' },
  psumme: { typ: 'p', l: ['foreach'], f: (l) => String(summe(l.map((x) => x[1]))), c: 'int summe = 0;\nforeach (var r in rest) summe += r.zahl;\nConsole.WriteLine(summe);', text: 'Gib die Summe der Zahlen aus.', tipp: 'Die Namen brauchst du hier nicht.' },
  bester: { typ: 'p', l: ['foreach', 'if'], leer: true, f: (l) => l.reduce((a, b) => (b[1] > a[1] ? b : a))[0], c: 'var beste = rest[0];\nforeach (var r in rest) if (r.zahl > beste.zahl) beste = r;\nConsole.WriteLine(beste.name);', text: 'Gib den Namen mit der größten Zahl aus, bei Gleichstand den ersten.', tipp: 'Merk dir Name und Zahl zusammen.', nah: (l) => l.reduce((a, b) => (b[1] >= a[1] ? b : a))[0] },
  jename: { typ: 'p', l: ['foreach', 'dict'], leer: true, f: (l) => { const m = new Map(); for (const [n, x] of l) m.set(n, (m.get(n) || 0) + x); return [...m].map(([n, x]) => `${n}: ${x}`).join('\n'); }, c: 'var je = new Dictionary<string, int>();\nforeach (var r in rest) je[r.name] = je.GetValueOrDefault(r.name) + r.zahl;\nforeach (var (name, zahl) in je) Console.WriteLine($"{name}: {zahl}");', text: 'Derselbe Name kann mehrmals kommen. Zähl die Zahlen je Name zusammen und gib sie so aus: `§B§`. Wer zuerst kam, steht zuerst.', tipp: 'Ein `Dictionary` mit dem Namen als Schlüssel sammelt die Summen.', doppelt: true },
  namen: { typ: 'p', l: ['foreach', 'split'], leer: true, f: (l) => l.map((x) => x[0]).join(' '), c: 'var namen = new List<string>();\nforeach (var r in rest) namen.Add(r.name);\nConsole.WriteLine(string.Join(" ", namen));', text: 'Gib nur die Namen aus, mit Leerzeichen getrennt.', tipp: 'Sammle die Namen in einer Liste und verbinde sie mit `string.Join`.' },
};
export const wuerfel = (zufall = Math.random) => { const zahl = (a, b) => a + Math.floor(zufall() * (b - a + 1)); return { zahl, wahl: (l) => l[zahl(0, l.length - 1)] }; };
const passt = (b, typ) => b.typ.includes(typ), kann = (b, da) => b.l.every((x) => da.has(x));
export const ANZAHL = { QUELLE, FILTER, UMBAU, ERGEBNIS };

// ---------- Zusammenbauen ----------
// b = { q, f, u, e } Namen der Bausteine, pf und pu ihre Werte, s = Thema der Zahlen oder Wörter
const rechne = (b, v, { f = null, ohneF = false, u = null, ohneU = false, e = null } = {}) => {
  const paar = QUELLE[b.q].typ === 'p', w = (x) => (paar ? x[1] : x), F = FILTER[b.f], M = UMBAU[b.u], E = ERGEBNIS[b.e], fi = f || ((x) => F.f(x, ...b.pf)), um = u || ((x) => M.f(x, ...b.pu));
  let l = v; if (F && !ohneF) l = l.filter((x) => fi(w(x))); if (M && !ohneU) l = l.map((x) => (paar ? [x[0], um(x[1])] : um(x))); return !l.length && E.leer ? 'nichts' : (e || E.f)(l);
};
function eingabe(b, z, art) {
  const typ = QUELLE[b.q].typ, s = b.s, F = FILTER[b.f], E = ERGEBNIS[b.e], n = art === 'eins' ? 1 : art === 'viele' ? z.zahl(8, 11) : z.zahl(4, 6), rein = [];
  for (let i = 0; i < n; i++) {
    let x = typ === 'w' ? z.wahl(s[1]) : typ === 'p' ? z.zahl(s[2], s[3]) : z.zahl(s[1], s[2]);
    if (F && typ !== 'w' && art !== 'leer' && F.wert && (art === 'grenze' ? i < 2 : i === 1 && z.zahl(0, 1))) x = F.wert(...b.pf, z);
    if (art === 'leer' && F) for (let k = 0; k < 60 && F.f(x, ...b.pf); k++) x = typ === 'w' ? z.wahl(s[1]) : typ === 'p' ? z.zahl(s[2], s[3]) : z.zahl(s[1], s[2]);
    rein.push(typ === 'p' ? [z.wahl(E.doppelt ? s[1].slice(0, 3) : s[1]), x] : x);
  }
  if (E.doppelt && n > 3 && typ !== 'p') rein[n - 1] = rein[z.zahl(0, 1)];
  if (typ === 'p' && !E.doppelt) { const da = new Set(); return rein.filter(([a]) => !da.has(a) && da.add(a)); }
  return rein;
}
const NAMEN = { normal: 'ein normaler Fall', grenze: 'genau auf der Grenze', leer: 'nichts bleibt übrig', eins: 'nur ein einziger Eintrag', viele: 'viele Einträge' };
// Güte: Jeder Baustein und jede knappe Verwechslung muss mindestens einen Test ändern, und schon das erste Beispiel muss etwas zeigen
export function guete(b, tests) {
  const F = FILTER[b.f], M = UMBAU[b.u], E = ERGEBNIS[b.e], merkt = (o) => tests.some((t) => rechne(b, t.v, o) !== t.aus), mangel = [];
  if (F && !merkt({ ohneF: true })) mangel.push('Filter egal'); if (M && !merkt({ ohneU: true })) mangel.push('Umbau egal');
  for (const [f] of F?.nah?.(...b.pf) || []) if (!merkt({ f })) mangel.push('Grenze nicht geprüft'); for (const [u] of M?.nah?.(...b.pu) || []) if (!merkt({ u })) mangel.push('Umbau nicht genau geprüft'); if (E.nah && !merkt({ e: E.nah })) mangel.push('Gleichstand nicht geprüft');
  if (E.doppelt && !tests.some((t) => { const l = t.v.map((x) => (Array.isArray(x) ? x[0] : x)); return new Set(l).size < l.length; })) mangel.push('nichts doppelt');
  if (b.e === 'schnitt' && tests.some((t) => { const l = t.v.filter((x) => !F || F.f(x, ...b.pf)).map((x) => (M ? M.f(x, ...b.pu) : x)), d = (Math.abs(summe(l) / l.length) * 10) % 1; return l.length && Math.abs(d - 0.5) < 0.001; })) mangel.push('genau zwischen zwei Rundungen');   // da rundet C# anders, als man es in der Schule lernt
  const erste = tests[0]; if (erste.aus === 'nichts' || erste.aus === '0' || (F && rechne(b, erste.v, { ohneF: true }) === erste.aus) || (M && rechne(b, erste.v, { ohneU: true }) === erste.aus)) mangel.push('Beispiel zeigt nichts');
  if (new Set(tests.map((t) => t.aus)).size < Math.min(3, tests.length)) mangel.push('Ausgaben zu gleich'); if (tests.some((t) => t.aus.length > 90)) mangel.push('zu lang'); return mangel;
}
function code(b) {
  const Q = QUELLE[b.q], F = FILTER[b.f], M = UMBAU[b.u], E = ERGEBNIS[b.e], v = Q.typ === 'w' ? 'w' : 'x', a = M ? M.c(...b.pu) : v, dazu = Q.typ === 'p' ? `rest.Add((name, ${a}));` : `rest.Add(${a});`, ende = E.c.replace('§T§', Q.typ === 'w' ? 'string' : 'int');
  return `${Q.kopf}\n    ${F ? `if (${F.c(...b.pf)}) ` : ''}${dazu}\n}\n${E.leer && F ? oder(ende) : ende}`;   // ohne Filter bleibt immer etwas übrig
}
const beispielPaar = (b) => `${b.s[1][0]} ${Math.round((b.s[2] + b.s[3]) / 2)}`;
const lies = (b) => QUELLE[b.q].text(b.s[0], QUELLE[b.q].typ === 'p' ? beispielPaar(b) : null);
function auftrag(b) { const F = FILTER[b.f], M = UMBAU[b.u], E = ERGEBNIS[b.e]; return [lies(b), F ? F.text(...b.pf) : '', M ? (F ? M.text(...b.pu).replace(/^(\S+)/, (x) => `${x} danach`).replace('Zahlen danach über', 'Danach werden Zahlen über').replace(/^Danach werden Zahlen über (\S+) werden zu (\S+), die anderen bleiben/, 'Danach werden Zahlen über $1 zu $2, die anderen bleiben') : M.text(...b.pu)) : '', (QUELLE[b.q].typ === 'w' && E.textw || E.text).replace('§B§', b.s[1]?.[0] ? `${b.s[1][0]}: 70` : ''), E.leer && F ? LEER : ''].filter(Boolean).join('\n'); }
export const bauart = (b) => [b.q, b.f || '-', b.u || '-', b.e].join('.');

// Welche Lektionen zählen mit? Die Bausteine, nicht das bloße Einlesen. Die anspruchsvollsten zuerst, höchstens 3
function themen(b, kurs) { const R = (kurs._R ||= new Map(kurs.kapitel.flatMap((k) => k.l).map((l, i) => [l.id, i]))), l = [...new Set([...(FILTER[b.f]?.l || []), ...(UMBAU[b.u]?.l || []), ...ERGEBNIS[b.e].l, QUELLE[b.q].l[0]])]; return l.sort((x, y) => R.get(y) - R.get(x)).slice(0, 3); }

// Eine neue Aufgabe. da = gelernte Lektionen · mit = diese Lektion soll vorkommen · Ergebnis null, wenn noch nicht genug gelernt ist
export function neu(st, kurs, { art = 'kombi', zufall = Math.random, da = new Set(Object.keys(st.lek)), mit = null } = {}) {
  const z = wuerfel(zufall), nur = (B, typ) => Object.keys(B).filter((k) => (!typ || passt(B[k], typ)) && kann(B[k], da)), zuletzt = new Set(st.fab || []), nein = new Set(Object.keys(st.unklar || {}));
  const quellen = nur(QUELLE).filter((q) => nur(ERGEBNIS, QUELLE[q].typ).length); if (!quellen.length) return null;
  for (let versuch = 0; versuch < 400; versuch++) {
    const q = z.wahl(quellen), typ = QUELLE[q].typ, fs = nur(FILTER, typ), us = nur(UMBAU, typ), b = { q, f: null, u: null, e: z.wahl(nur(ERGEBNIS, typ)), pf: [], pu: [], s: z.wahl(typ === 'z' ? ZAHLEN : typ === 'w' ? WORTE : PAARE) };
    const beides = art === 'blind' || (art === 'kombi' && z.zahl(0, 2) > 0); if (fs.length && (beides || !us.length || z.zahl(0, 1))) b.f = z.wahl(fs); if (us.length && (beides || !b.f)) b.u = z.wahl(us); if (!b.f && !b.u) continue;
    if (/anzahl|verschiedene|namen/.test(b.e) && b.u && b.e !== 'verschiedene') b.u = null; if (!b.f && !b.u) continue;
    const s2 = typ === 'p' ? [0, b.s[2], b.s[3]] : b.s; if (b.f) b.pf = FILTER[b.f].p(z, s2); if (b.u) b.pu = UMBAU[b.u].p(z, s2);
    const ba = bauart(b), leks = themen(b, kurs); if (nein.has(ba) || (zuletzt.has(ba) && versuch < 200) || (mit && !leks.includes(mit))) continue;
    if (art === 'rueck' && (b.e === 'schnitt' || b.u === 'abstand' || b.f === 'zwischen')) continue;   // aus Beispielen kaum zu erraten
    const plan = ['normal', 'normal', 'grenze', ...(b.f && ERGEBNIS[b.e].leer ? ['leer'] : []), 'eins', 'viele'];
    let tests = null; for (let k = 0; k < 12 && !tests; k++) { const l = plan.map((n) => { const v = eingabe(b, z, n); return { v, ein: QUELLE[q].ein(v), aus: rechne(b, v), name: n === 'grenze' && !FILTER[b.f]?.wert ? 'ein anderer Fall' : NAMEN[n], n }; }); if (l.every((t) => (t.n === 'leer') === (t.aus === 'nichts') || t.n === 'eins' || t.n === 'grenze') && !guete(b, l).length) tests = l; } if (!tests) continue;
    if (art === 'rueck') tests = [...tests.filter((t) => t.n === 'normal'), ...tests.filter((t) => t.n === 'leer'), ...tests.filter((t) => t.n === 'grenze'), ...tests.filter((t) => /eins|viele/.test(t.n))];
    const sicht = art === 'blind' ? 1 : art === 'rueck' ? (tests[2].n === 'leer' ? 4 : 3) : null, B = [QUELLE[q], FILTER[b.f], UMBAU[b.u], ERGEBNIS[b.e]].filter(Boolean);
    return { a: 'code', art, titel: { kombi: 'Neue Aufgabe', blind: 'Blind Coding', rueck: 'Rückwärts' }[art], f: art === 'rueck' ? `Welche Regel steckt dahinter? Schreib ein Programm, das dasselbe tut.\n${lies(b)}` : auftrag(b), s: '', l: code(b), t: tests.map(({ ein, aus, name }) => ({ ein, aus, name })), ...(sicht ? { sicht } : {}), w: ['handwerk'], e: B.map((x) => x.tipp).join('\n'), regel: auftrag(b).split('\n').slice(1).join(' '), id: `fab.${art}.${ba}.${[...b.pf, ...b.pu].join('_')}.${z.zahl(100, 999)}`, bauart: ba, leks, lek: leks[0], erzeugt: true, frisch: true, ...(art === 'kombi' ? {} : { hilfeAb: 2 }) };
  }
  return null;
}
export function gestellt(st, q) { if (q.bauart) st.fab = [...(st.fab || []).filter((x) => x !== q.bauart), q.bauart].slice(-60); }
export function unklar(st, q, tag) { (st.unklar ||= {})[q.bauart || q.id] = tag; }
// Wie viele Bauarten sind mit dem Gelernten möglich? (Themen und Werte kommen noch dazu)
export function bauarten(da) { let n = 0; for (const Q of Object.values(QUELLE)) if (kann(Q, da)) { const k = (B) => Object.values(B).filter((x) => passt(x, Q.typ) && kann(x, da)).length, f = k(FILTER), u = k(UMBAU); n += (f + u + f * u) * k(ERGEBNIS); } return n; }

// ---------- Blind Coding aus fabrik.json ----------
export const blindOffen = (st, liste) => liste.filter((d) => d.lek.every((l) => st.lek[l]) && !st.unklar?.[`blind.${d.id}`]);
export function blindNaechste(st, liste, zufall = Math.random) { const w = (d) => st.vs?.[`blind.${d.id}`]?.[0] || '', l = blindOffen(st, liste).map((d) => [w(d), zufall(), d]).sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]); return l[0]?.[2] || null; }
export const blindAufgabe = (d) => ({ a: 'code', art: 'blind', titel: 'Blind Coding', f: d.f, s: '', l: d.l, t: d.t, sicht: 1, w: ['handwerk'], e: d.e, id: `blind.${d.id}`, leks: d.lek.slice(0, 3), lek: d.lek[0], erzeugt: true, frisch: true, hilfeAb: 2 });
// Zu diesen Lektionen gibt es immer neue Aufgaben. Überall sonst zählt für Stufe 4 ein Programm aus dem Kopf (wissen.js)
export const mitNeuem = (blind, pr) => new Set([...Object.values(QUELLE).map((q) => q.l[0]), ...[FILTER, UMBAU, ERGEBNIS].flatMap((B) => Object.values(B).flatMap((x) => x.l)), ...blind.flatMap((d) => d.lek.slice(0, 3)), ...pr.map((e) => e.lek)]);

// ---------- Begründen ----------
// Ausgearbeitete Entscheidungen aus fabrik.json, sonst aus den Ankreuz-Fragen des Kurses: richtige Antwort wählen und sagen, warum die anderen falsch sind
export function begruendungen(st, kurs, liste, id, zufall = Math.random) {
  const z = wuerfel(zufall), mische = (l) => l.map((x) => [zufall(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), out = liste.filter((d) => d.lek.includes(id)).map((d) => ({ a: 'begruenden', art: 'begruenden', titel: 'Begründe deine Wahl', f: d.f, c: d.c || null, o: d.o, u: d.u, g: d.g, e: d.e, w: ['handwerk'], id: `warumwahl.${d.id}`, lek: id, erzeugt: true }));
  const l = kurs.kapitel.flatMap((k) => k.l).find((x) => x.id === id); if (!l || out.length) return out; const alle = l.q.filter((q) => q.a === 'wahl' && q.u?.length === 2 && q.u.every((x) => x && x.length > 14));
  for (const q of alle) { const fremd = kurs.kapitel.flatMap((k) => k.l).filter((x) => x.id !== id && st.lek[x.id]).flatMap((x) => x.q).filter((x) => x.u?.length === 2 && x.w[0] !== q.w[0]).flatMap((x) => x.u).filter((x) => x.length > 14); if (!fremd.length) continue;
    out.push({ a: 'widerlegen', art: 'begruenden', titel: 'Begründe deine Wahl', f: q.f, c: q.c || null, o: q.o, u: q.u, gruende: mische([...q.u, z.wahl(fremd)]), e: q.e, w: q.w, id: `warumwahl.${q.id}`, lek: id, erzeugt: true }); }
  return out;
}
// ---------- Hilfe ausblenden ----------
// 0 alles da · 1 Tipp erst nach dem ersten Versuch · 2 leerer Editor, Tipp nach zwei, Lösung nach vier Versuchen
export function hilfe(st, kurs, A, q, lek) {
  const a = A[lek] || zusammen({}, []), s = stufe(a, programme(kurs, [lek])).stufe, selbst = Object.keys(a.nw?.p || {}).length, zuletzt = st.q[q.id]; if ((zuletzt && !zuletzt[3]) || (a.s.anwenden?.[3] || '').slice(-1) === '0') return { stufe: 0, selbst };   // zuletzt schiefgegangen: volle Hilfe
  return { stufe: s >= 3 ? 2 : s >= 2 || selbst ? 1 : 0, selbst };
}
export const mitHilfe = (q, h) => { if (h.stufe < 1 || q.ohneTipp || q.erzeugt || q.a !== 'code') return q; const start = h.stufe === 2 ? kopfStart(q) : null; return { ...q, hilfeAb: h.stufe, ...(start !== null && q.s.trim() !== start.trim() ? { s: start ? start + '\n' : '', start: q.s } : {}) }; };
