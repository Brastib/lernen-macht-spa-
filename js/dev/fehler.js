// Dev-Schule: Fehler auswerten und gezielt üben. Reine Rechnung ohne Oberfläche (Test: tests/dev/test_fehler.mjs).
//   1. diagnose… erkennt, WAS schiefging (Compiler-Meldung, Absturz, falsche Ausgabe) → Schwächen aus ARTEN
//   2. st.w[art] = [Punkte, Tag] sammelt das; Punkte verblassen (halb nach 10 Tagen), richtige Antworten bauen sie ab
//   3. gezielt() sucht die passende nächste Aufgabe: aus gelernten Lektionen oder frisch erzeugt (NEU)
import { variante, neueWerte, wuerfel, TYPEN } from './varianten.js';
export const ARTEN = {   // [Name, Lektion mit der Erklärung]
  zeichen: ['Semikolon, Klammern und Anführungszeichen', 'fehler'], namen: ['Namen genau schreiben', 'kommentar'], ausgabe: ['Die Ausgabe genau lesen', 'schreiben'], variable: ['Variablen verfolgen', 'var1'],
  typen: ['Typen und Umwandeln', 'parse'], rechnen: ['Rechnen, Teilen und Rest', 'teilen'], bedingung: ['Bedingungen', 'elseif'], schleife: ['Schleifen und ihre Grenzen', 'for'], index: ['Listen und der richtige Index', 'array'],
  methode: ['Methoden, Parameter und return', 'return'], scope: ['Wo eine Variable gilt', 'scope'], text: ['Texte bearbeiten', 'stringm'], klasse: ['Klassen und Objekte', 'klasse'], erben: ['Vererbung und Interfaces', 'poly'],
  verweis: ['Verweise, Kopien und null', 'wertref'], ausnahme: ['Abstürze und Exceptions', 'trycatch'], linq: ['Lambdas und LINQ', 'linq1'], async: ['async und await', 'async'], denken: ['Algorithmen', 'suche'],
  daten: ['Dateien und Daten', 'json'], spiele: ['Spiele-Logik', 'loop'], handwerk: ['Entwickler-Handwerk', 'clean'],
};
const CS = { zeichen: '1001 1002 1003 1010 1012 1022 1026 1031 1513 1514 1519 1525', namen: '0103 0234 0246 0117 1061', typen: '0019 0029 0030 0266 0664 1503', variable: '0131 0165', scope: '0128 0136 0841',
  methode: '0126 0127 0161 1501 1620 1737 1739 7036', klasse: '0120 0122 0200 0272 1729', erben: '0115 0144 0506 0534 0535' };
const CSART = Object.fromEntries(Object.entries(CS).flatMap(([a, n]) => n.split(' ').map((x) => ['CS' + x, a])));
const ABSTURZ = { IndexOutOfRangeException: 'index', ArgumentOutOfRangeException: 'index', KeyNotFoundException: 'index', FormatException: 'typen', OverflowException: 'typen', InvalidCastException: 'typen', DivideByZeroException: 'rechnen', NullReferenceException: 'verweis', InvalidOperationException: 'index' };

// ---------- Was ging schief? ----------
const kern = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}+-]/gu, '');
// Falsche Ausgabe mit der richtigen vergleichen
export function vergleiche(soll, ist, code, w) {
  const a = String(soll).trim(), b = String(ist).trim();
  if (kern(a) === kern(b)) return ['ausgabe'];   // nur Leerzeichen, Zeilen, Groß/klein oder Satzzeichen
  const schleife = /\b(for|while|foreach)\b/.test(code), x = a.split(/\s+/), y = b.split(/\s+/);
  if (schleife && b && a !== b) {
    const [kurz, lang] = a.length < b.length ? [a, b] : [b, a];
    if (Math.abs(x.length - y.length) <= 2 && x.length !== y.length && (lang.startsWith(kurz) || lang.endsWith(kurz))) return ['schleife'];   // eine Runde zu viel oder zu wenig
    if (x.length === 1 && y.length === 1 && a.length > 2 && lang.length - kurz.length <= 2 && (lang.startsWith(kurz) || lang.endsWith(kurz))) return ['schleife'];
  }
  const za = Number(a.replace(',', '.')), zb = Number(b.replace(',', '.'));
  if (a && b && !Number.isNaN(za) && !Number.isNaN(zb)) {
    if (/\/|%/.test(code) && (a.includes(',') !== b.includes(',') || Math.trunc(za) === Math.trunc(zb))) return ['rechnen'];
    if (/"\d+"/.test(code)) return ['typen'];   // "5" + "6"
  }
  return [w[0]];
}
export const ausCode = (fehler, src, w) => {   // Meldungen eines Programms, das nicht läuft
  const out = [];
  for (const f of fehler) {
    const id = (f.match(/\((CS\d{4})\)\s*$/) || [])[1], ex = (f.match(/^(\w+Exception):/) || [])[1];
    let art = id ? CSART[id] : ABSTURZ[ex];
    if (id === 'CS0103') { const n = (f.match(/["„'](\w+)["“'”]/) || [])[1]; if (n && new RegExp(`\\b(int|string|double|bool|char|decimal|var|float|long)\\s+${n}\\b`).test(src)) art = 'scope'; }   // gibt es, aber nicht hier
    if (art && !out.includes(art)) out.push(art);
  }
  return out.length ? out.slice(0, 3) : [w[0]];
};

// ---------- Punkte ----------
const tage = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 864e5));
export const punkte = (st, art, tag) => { const w = st.w?.[art]; return w ? w[0] * 0.5 ** (tage(w[1], tag) / 10) : 0; };
export function buche(st, arten, tag, wert = 1) {
  st.w ||= {};
  for (const a of arten) if (ARTEN[a]) { const p = Math.min(12, Math.max(0, punkte(st, a, tag) + wert)); if (p < 0.2) delete st.w[a]; else st.w[a] = [Math.round(p * 100) / 100, tag]; }
}
export const gut = (st, q, tag, gezieltArt = null) => (gezieltArt ? buche(st, [gezieltArt], tag, -1.2) : buche(st, q.w.slice(0, 1), tag, -0.5));
// Die größten Baustellen: [{ art, name, p }]
export const stolpersteine = (st, tag, ab = 2) => Object.keys(st.w || {}).map((art) => ({ art, name: ARTEN[art]?.[0], p: punkte(st, art, tag) })).filter((x) => x.name && x.p >= ab).sort((a, b) => b.p - a.p);

// ---------- Die passende nächste Aufgabe ----------
// erlaubt: Lektionen, die man schon kennt · ohne: Aufgaben-ids dieser Runde
export function gezielt(st, kurs, art, erlaubt, ohne, zufall = Math.random) {
  const kand = kurs.kapitel.flatMap((k) => k.l).filter((l) => erlaubt.has(l.id)).flatMap((l) => l.q.filter((q) => q.a !== 'code' && q.w.includes(art) && !ohne.has(q.id)).map((q) => {
    const v = st.q[q.id]; return { q, id: l.id, haupt: q.w[0] === art, neu: !v, w: (q.w[0] === art ? 0 : 4) + (v ? (v[3] ? 3 : 1) : 0) + zufall() };
  })).sort((a, b) => a.w - b.w);
  // Abwechslung: jede dritte Übung ist ein Puzzle, ein „Sei der Computer“ oder ein Detektiv-Fall genau zu dieser Schwäche
  if (zufall() < 0.4) {
    const l = kurs.kapitel.flatMap((k) => k.l).filter((x) => erlaubt.has(x.id)).flatMap((x) => x.q.filter((q) => q.a === 'code' || q.a === 'ausgabe').map((q) => [q, x.id])).sort((a, b) => (st.va?.['var.' + a[0].id] || '').localeCompare(st.va?.['var.' + b[0].id] || '') || zufall() - 0.5);
    const typ = TYPEN[Math.floor(zufall() * TYPEN.length)], w = typ === 'werte' && zufall() < 0.5 && erlaubt.has({ schleife: 'while', variable: 'var1', bedingung: 'elseif' }[art]) ? neueWerte(art, wuerfel(zufall)) : null; if (w) return { q: { ...w, id: 'var.werte.neu.' + art, erzeugt: true }, id: ARTEN[art][1], neu: true };
    for (const [q, lek] of l) { const v = variante(q, { art, typ, zufall, lek }); if (v && !ohne.has(v.id)) return { q: v, id: lek, neu: true }; }
  }
  const frisch = kand.find((k) => k.haupt && k.neu);
  if (frisch && zufall() < 0.6) return frisch;
  const g = erzeuge(art, erlaubt, zufall);
  if (g) return { q: g, id: g.lek, neu: true };
  return kand[0] || null;
}

// ---------- Frisch erzeugte Aufgaben ----------
// Jede: [Schwäche, nötige Lektion, (r) → Aufgabe]. Die Lösung wird hier gerechnet; test_dev.py prüft Stichproben mit dem echten Compiler.
const DINGE = ['Holz', 'Erz', 'Gold', 'Trank', 'Schild', 'Bogen', 'Karte', 'Fackel'], WORTE = ['Drache', 'Computer', 'Klasse', 'Rakete', 'Pixel', 'Schleife', 'Burgtor'];
const aus = (c, x, e, f = 'Was wird ausgegeben?') => ({ a: 'ausgabe', f, c, x: String(x), e }), feh = (z, x, e, f = 'In welcher Zeile ist der Fehler?') => ({ a: 'fehler', f, c: z.join('\n'), x, e });
// Was käme heraus, wenn man einen bestimmten Denkfehler hat (dna.js)? Tippt man genau das, ist es eine starke Spur
const mit = (q, falle, denk) => (falle != null && String(falle) !== q.x ? { ...q, falle: String(falle), denk } : q), komma = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
export const NEU = [
  ['zeichen', 'start', (r) => {
    const w = r.mehr(DINGE, 3), z = w.map((d) => `Console.WriteLine("${d}");`), i = r.zahl(0, 2), m = r.zahl(0, 2);
    z[i] = [z[i].slice(0, -1), z[i].replace('");', ');'), z[i].replace(');', ';')][m];
    return feh(z, i, [`In Zeile ${i + 1} fehlt das Semikolon am Ende.`, `In Zeile ${i + 1} fehlt das zweite Anführungszeichen.`, `In Zeile ${i + 1} fehlt die schließende Klammer.`][m]);
  }],
  ['zeichen', 'if', (r) => {
    const n = r.zahl(2, 9), z = [`int hp = ${n};`, 'if (hp > 0)', '{', '    Console.WriteLine("lebt");', '}'], i = r.wahl([0, 1, 3]);
    z[i] = i === 1 ? 'if (hp > 0' : z[i].slice(0, -1);
    return feh(z, i, i === 1 ? 'Die Klammer der Bedingung wird nicht geschlossen.' : `In Zeile ${i + 1} fehlt das Semikolon.`);
  }],
  ['namen', 'var1', (r) => {
    const v = r.wahl(['punkte', 'leben', 'gold', 'level']), z = [`int ${v} = ${r.zahl(1, 99)};`, `Console.WriteLine(${v});`, 'Console.WriteLine("Ende");'], m = r.zahl(0, 2);
    if (m === 0) z[1] = `Console.WriteLine(${v[0].toUpperCase() + v.slice(1)});`; if (m === 1) z[1] = `console.WriteLine(${v});`; if (m === 2) z[2] = 'Console.Writeline("Ende");';
    return feh(z, m === 2 ? 2 : 1, [`Die Variable heißt ${v}, klein geschrieben. Für C# ist das ein anderer Name.`, 'console muss mit großem C anfangen.', 'Es heißt WriteLine, mit großem L.'][m]);
  }],
  ['ausgabe', 'schreiben', (r) => {
    const [a, b, c] = r.mehr(DINGE, 3), u = r.wahl([0, 1]);
    return mit(aus(`Console.${u ? 'WriteLine' : 'Write'}("${a}");\nConsole.${u ? 'Write' : 'WriteLine'}("${b}");\nConsole.Write("${c}");`, u ? `${a}\n${b}${c}` : `${a}${b}\n${c}`, 'Write bleibt in der Zeile. WriteLine geht erst nach dem Text in die nächste.'), `${a}\n${b}\n${c}`, 'zeile');
  }],
  ['ausgabe', 'interpol', (r) => { const n = r.zahl(2, 9), m = r.zahl(2, 9), d = r.wahl(DINGE); return aus(`int n = ${n};\nConsole.WriteLine($"{n + ${m}} {n}x ${d}");`, `${n + m} ${n}x ${d}`, 'In den geschweiften Klammern wird gerechnet, alles andere bleibt genau so stehen.'); }],
  ['variable', 'var1', (r) => { const [a, b, c] = r.mehr([3, 5, 7, 12, 20, 40], 3), g = r.zahl(0, 1); return mit(aus(`int a = ${a};\nint b = a;\na = ${b};\n${g ? 'b = a;\n' : ''}a = ${c};\nConsole.WriteLine(b);`, g ? b : a, g ? `b bekommt zuletzt den Wert, den a in dieser Zeile hat: ${b}. Was später mit a passiert, ist egal.` : `b hat ganz am Anfang eine Kopie von a bekommen: ${a}.`), c, 'verbunden'); }],
  ['rechnen', 'teilen', (r) => { const b = r.zahl(3, 7), a = b * r.zahl(2, 5) + r.zahl(1, b - 1), m = r.zahl(0, 1), q = Math.floor(a / b); return mit(aus(`Console.WriteLine(${a} ${m ? '%' : '/'} ${b});`, m ? a % b : q, m ? `${b} passt ${q}-mal in ${a}, das sind ${q * b}. Der Rest ist ${a % b}.` : `Ganze Zahlen: ${b} passt ${q}-mal in ${a}. Alles hinter dem Komma fällt weg.`), m ? q : komma(a / b), m ? 'rest' : 'ganzteil'); }],
  ['rechnen', 'rechnen', (r) => { const a = r.zahl(2, 9), b = r.zahl(2, 6), c = r.zahl(2, 6), k = r.zahl(0, 1); return mit(aus(`int x = ${k ? `(${a} + ${b}) * ${c}` : `${a} + ${b} * ${c}`};\nx -= ${b};\nConsole.WriteLine(x);`, (k ? (a + b) * c : a + b * c) - b, k ? 'Erst die Klammer, dann mal, dann die Zeile mit -=.' : 'Punkt vor Strich, dann die Zeile mit -=.'), k ? null : (a + b) * c - b, 'reihenfolge'); }],
  ['typen', 'parse', (r) => { const a = r.zahl(2, 9), b = r.zahl(2, 9), k = r.zahl(0, 1); return mit(aus(`string a = "${a}";\nstring b = "${b}";\nConsole.WriteLine(${k ? 'int.Parse(a) + int.Parse(b)' : 'a + b'});`, k ? a + b : `${a}${b}`, k ? 'Nach int.Parse sind es Zahlen, also wird gerechnet.' : 'Beides ist Text. Mit + wird Text aneinandergehängt.'), k ? null : a + b, 'textzahl'); }],
  ['typen', 'cast', (r) => { const a = r.zahl(2, 9), n = r.zahl(5, 9); return mit(aus(`double d = ${a}.${n};\nint i = (int)d;\nConsole.WriteLine(i);`, a, `(int) schneidet ab und rundet nicht. Aus ${a},${n} wird ${a}.`), a + 1, 'abschneiden'); }],
  ['typen', 'typen', (r) => { const z = ['int a = 5;', 'string s = "Hi";', 'bool an = true;', 'double d = 2.5;'], i = r.zahl(0, 2); z[i] = [`int a = ${r.zahl(1, 9)}.5;`, `string s = ${r.zahl(1, 99)};`, 'bool an = "true";'][i]; return feh([...z, 'Console.WriteLine(d);'], i, ['In int passt keine Kommazahl.', 'Text braucht Anführungszeichen.', 'true ohne Anführungszeichen. Mit ihnen ist es Text.'][i]); }],
  ['bedingung', 'elseif', (r) => { const g = r.zahl(3, 7) * 10, x = g + r.wahl([-1, 0, 1, 20]), h = g + 15, s = x > h ? 'A' : x >= g ? 'B' : 'C'; return aus(`int x = ${x};\nif (x > ${h}) Console.WriteLine("A");\nelse if (x >= ${g}) Console.WriteLine("B");\nelse Console.WriteLine("C");`, s, `Von oben nach unten: Ist ${x} > ${h}? ${x > h ? 'Ja.' : `Nein. Ist ${x} >= ${g}? ${x >= g ? 'Ja.' : 'Nein, also else.'}`} Der erste Treffer gewinnt.`); }],
  ['bedingung', 'logik', (r) => { const a = r.zahl(1, 20), u = r.zahl(0, 1), lo = r.zahl(4, 8), hi = r.zahl(12, 16), w = u ? a > lo && a < hi : a < lo || a > hi; return aus(`int a = ${a};\nConsole.WriteLine(${u ? `a > ${lo} && a < ${hi}` : `a < ${lo} || a > ${hi}`});`, w ? 'True' : 'False', u ? 'Bei && müssen beide Seiten stimmen.' : 'Bei || reicht eine Seite.'); }],
  ['schleife', 'for', (r) => {
    const s = r.zahl(0, 3), k = r.wahl([1, 1, 2, 3]), e = s + r.zahl(3, 7), g = r.zahl(0, 1), o = []; for (let i = s; g ? i <= e : i < e; i += k) o.push(i);
    return mit(aus(`for (int i = ${s}; i ${g ? '<=' : '<'} ${e}; i${k === 1 ? '++' : ` += ${k}`})\n    Console.Write(i + " ");`, o.join(' '), `Start bei ${s}. ${g ? `<= heißt: ${e} ist noch erlaubt.` : `< heißt: ${e} selbst ist nicht mehr dabei.`} Die letzte Zahl ist ${o[o.length - 1]}.`), !g && (e - s) % k === 0 ? [...o, e].join(' ') : null, 'grenze');
  }],
  ['schleife', 'for', (r) => { const n = r.zahl(3, 6), g = r.zahl(0, 1); let s = 0; for (let i = 1; g ? i <= n : i < n; i++) s += i; return mit(aus(`int s = 0;\nfor (int i = 1; i ${g ? '<=' : '<'} ${n}; i++)\n    s += i;\nConsole.WriteLine(s);`, s, `Es wird 1 bis ${g ? n : n - 1} addiert, das ergibt ${s}.`), g ? null : s + n, 'grenze'); }],
  ['schleife', 'while', (r) => { const s = r.zahl(6, 14), k = r.zahl(2, 4), o = []; let x = s; while (x > 0) { o.push(x); x -= k; } return aus(`int x = ${s};\nwhile (x > 0)\n{\n    Console.Write(x + " ");\n    x -= ${k};\n}`, o.join(' '), `Vor jeder Runde wird geprüft. Bei ${x} stimmt x > 0 nicht mehr, darum kommt ${x} nicht mehr.`); }],
  ['schleife', 'break', (r) => { const n = r.zahl(3, 6), g = r.zahl(0, 1), o = []; for (let i = 1; i < 8; i++) { if (i === n) { if (g) break; continue; } o.push(i); } return mit(aus(`for (int i = 1; i < 8; i++)\n{\n    if (i == ${n}) ${g ? 'break' : 'continue'};\n    Console.Write(i);\n}`, o.join(''), g ? `break beendet die Schleife bei ${n} ganz.` : `continue lässt nur die ${n} aus.`), g ? null : o.filter((x) => x < n).join(''), 'weiter'); }],
  ['index', 'array', (r) => { const a = r.mehr([2, 4, 5, 8, 9, 11, 15, 20], r.zahl(3, 5)), i = r.zahl(0, a.length - 1), k = r.zahl(0, 1); return mit(aus(`int[] a = { ${a.join(', ')} };\nConsole.WriteLine(a[${k ? 'a.Length - 1' : i}]);`, k ? a[a.length - 1] : a[i], k ? `Die Länge ist ${a.length}, der letzte Platz hat also die Nummer ${a.length - 1}.` : `Gezählt wird ab 0. Platz ${i} ist die ${i + 1}. Zahl.`), k ? a[a.length - 2] : a[i - 1], k ? 'letzter' : 'abnull'); }],
  ['index', 'list', (r) => { const a = r.mehr(DINGE, 4), i = r.zahl(0, 2); return aus(`var l = new List<string> { ${a.map((x) => `"${x}"`).join(', ')} };\nl.RemoveAt(${i});\nConsole.WriteLine(l[${i}] + " " + l.Count);`, `${a[i + 1]} 3`, `${a[i]} fliegt heraus. Alles dahinter rutscht einen Platz nach vorne.`); }],
  ['methode', 'return', (r) => { const a = r.zahl(2, 5), k = r.zahl(2, 4), p = r.zahl(1, 5); return aus(`int F(int x) { return x * ${k}; }\nint G(int x) { return x + ${p}; }\nConsole.WriteLine(F(G(${a})));`, (a + p) * k, `Innen zuerst: G(${a}) ist ${a + p}. Damit wird F aufgerufen: ${a + p} * ${k}.`); }],
  ['methode', 'parameter', (r) => { const a = r.zahl(3, 20), b = r.zahl(2, 9); return mit(aus(`void Mehr(int n) { n += ${b}; Console.Write(n + " "); }\nint x = ${a};\nMehr(x);\nConsole.Write(x);`, `${a + b} ${a}`, 'Die Methode ändert nur ihre eigene Kopie. Draußen bleibt x gleich.'), `${a + b} ${a + b}`, 'draussen'); }],
  ['scope', 'scope', (r) => { const v = r.wahl(['bonus', 'extra', 'info']), z = [`int p = ${r.zahl(5, 50)};`, 'if (p > 3)', '{', `    int ${v} = p * 2;`, `    Console.WriteLine(${v});`, '}', `Console.WriteLine(${v});`]; return feh(z, 6, `${v} wurde in den Klammern vom if angelegt und lebt nur dort.`); }],
  ['text', 'stringm', (r) => { const w = r.wahl(WORTE), n = r.zahl(2, 4), k = r.zahl(0, 2); return mit(aus(`string w = "${w}";\nConsole.WriteLine(${[`w[..${n}]`, `w[${n}..]`, `w[${n}]`][k]});`, [w.slice(0, n), w.slice(n), w[n]][k], ['Von vorne bis vor diesen Platz.', 'Ab diesem Platz bis zum Ende, gezählt ab 0.', 'Ein einzelnes Zeichen, gezählt ab 0.'][k]), k ? null : w.slice(0, n + 1), 'bisplatz'); }],
  ['klasse', 'klasse', (r) => { const a = r.zahl(2, 9), b = r.zahl(2, 9); return mit(aus(`var x = new Kiste();\nvar y = new Kiste();\nx.Rein(${a});\ny.Rein(${b});\nx.Rein(1);\nConsole.WriteLine(x.Gold);\nclass Kiste\n{\n    public int Gold;\n    public void Rein(int n) { Gold += n; }\n}`, a + 1, 'x und y sind zwei Objekte mit eigenem Gold. Was bei y passiert, ist für x egal.'), a + b + 1, 'geteilt'); }],
  ['erben', 'poly', (r) => { const [a, b] = r.mehr(['Wuff', 'Miau', 'Muh', 'Quak'], 2), k = r.zahl(0, 1); return mit(aus(`Tier t = new Kind();\nConsole.WriteLine(t.Laut());\nclass Tier { public virtual string Laut() => "${a}"; }\nclass Kind : Tier { public override string Laut() => ${k ? 'base.Laut() + ' : ''}"${b}"; }`, k ? a + b : b, k ? 'Es läuft die Version von Kind. base ruft vorher die von Tier.' : 'Es zählt, was wirklich gebaut wurde: ein Kind.'), k ? null : a, 'variablentyp'); }],
  ['verweis', 'wertref', (r) => { const n = r.zahl(2, 4), k = r.zahl(0, 1), l = r.mehr([1, 2, 3, 4, 5, 6], n); return mit(aus(`var a = new List<int> { ${l.join(', ')} };\nvar b = ${k ? 'new List<int>(a)' : 'a'};\nb.Add(9);\nConsole.WriteLine(a.Count);`, k ? n : n + 1, k ? 'new List<int>(a) baut eine echte Kopie. a bleibt gleich.' : 'b = a kopiert nicht. Beide Namen zeigen auf dieselbe Liste.'), k ? null : n, 'kopie'); }],
  ['verweis', 'null', (r) => { const n = r.wahl(DINGE), k = r.zahl(0, 1); return mit(aus(`string s = ${k ? `"${n}"` : 'null'};\nConsole.WriteLine(s?.Length ?? -1);`, k ? n.length : -1, k ? 's ist nicht null, also kommt die Länge.' : 's ist null. ?. gibt null weiter, und ?? nimmt dann den Ersatz.'), k ? null : 0, 'leernull'); }],
  ['ausnahme', 'trycatch', (r) => { const k = r.zahl(0, 1), t = k ? String(r.zahl(1, 99)) : r.wahl(['abc', 'zehn', '1x']); return mit(aus(`try\n{\n    Console.Write("A");\n    int.Parse("${t}");\n    Console.Write("B");\n}\ncatch { Console.Write("C"); }\nfinally { Console.Write("D"); }`, k ? 'ABD' : 'ACD', k ? 'Das klappt, also wird catch übersprungen. finally läuft immer.' : 'Beim Fehler geht es sofort ins catch, B kommt nicht mehr. finally läuft immer.'), k ? 'AB' : 'ACBD', k ? 'finallynur' : 'imtry'); }],
  ['linq', 'linq1', (r) => { const a = r.mehr([1, 2, 3, 4, 5, 6, 7, 8, 9], 5), g = r.zahl(3, 6), k = r.zahl(2, 3); if (!a.some((x) => x > g)) a[0] = 9; return aus(`int[] a = { ${a.join(', ')} };\nvar b = a.Where(x => x > ${g}).Select(x => x * ${k});\nConsole.WriteLine(string.Join(" ", b));`, a.filter((x) => x > g).map((x) => x * k).join(' '), `Where behält nur, was größer als ${g} ist. Dann macht Select jede Zahl mal ${k}.`); }],
  ['async', 'async', (r) => { const n = r.zahl(2, 9), k = r.zahl(2, 5); return aus(`async Task<int> Lade()\n{\n    Console.Write("B ");\n    await Task.Delay(10);\n    return ${n};\n}\nConsole.Write("A ");\nint x = await Lade();\nConsole.Write(x * ${k});`, `A B ${n * k}`, 'await wartet auf das Ergebnis und packt die Zahl aus.'); }],
];
export function erzeuge(art, erlaubt, zufall = Math.random, nr = null) {
  const g = nr === null ? NEU.filter((n) => n[0] === art && erlaubt.has(n[1])) : [NEU[nr]];
  if (!g.length) return null;
  const zahl = (a, b) => a + Math.floor(zufall() * (b - a + 1)), wahl = (l) => l[zahl(0, l.length - 1)];
  const mehr = (l, n) => { const s = l.slice(), o = []; while (o.length < n) o.push(s.splice(zahl(0, s.length - 1), 1)[0]); return o; };
  const [w, lek, f] = wahl(g), q = f({ zahl, wahl, mehr });
  return { ...q, id: 'neu.' + lek, w: [w], lek, erzeugt: true };
}
