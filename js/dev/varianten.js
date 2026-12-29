// Dev-Schule: aus einer Aufgabe andere machen. Reine Rechnung ohne Oberfläche (Test: tests/dev/test_varianten.py).
//   puzzle   Zeilen ordnen, falsche Zeilen liegen dazwischen (aus Musterlösungen und Lese-Aufgaben)
//   werte    „Sei der Computer“: nach jeder Zeile den Wert der Variablen eintragen (aus der Schritt-Ansicht q.p)
//   detektiv ein eingebauter, vom Compiler geprüfter Fehler (q.b aus tools/dev/mutanten.py) muss gefunden und repariert werden
export const TYPEN = ['puzzle', 'werte', 'detektiv'];
const WAS = {
  semi: 'Da fehlte das Semikolon am Ende.', klammer: 'Eine schließende Klammer hat gefehlt.', anf: 'Das zweite Anführungszeichen hat gefehlt.', gross: 'Es heißt `WriteLine`, mit großem L.', klein: '`Console` beginnt mit großem C.', befehl: 'Befehle beginnen in C# mit einem großen Buchstaben.',
  grenze: 'Die Grenze der Schleife stimmte nicht: `<` hört vor der Zahl auf, `<=` nimmt sie noch mit.', anfang: 'Die Schleife hat beim falschen Wert angefangen.', dreh: 'Die Bedingung war verdreht: Größer und kleiner waren vertauscht.', gleich: 'Es kommt auf die Grenze an: `>=` nimmt die Zahl selbst mit, `>` nicht.', nicht: '`!=` heißt „ist nicht“, `==` heißt „ist gleich“.', undoder: 'Bei `&&` müssen beide Seiten stimmen, bei `||` reicht eine.', einfach: 'Ein einzelnes `=` speichert. Verglichen wird mit `==`.',
  teilen: '`/` teilt, `%` gibt den Rest.', mal: 'Da stand Plus statt Mal.', plus: 'Da stand Minus statt Plus.', ersetzt: '`=` überschreibt den alten Wert. `+=` rechnet dazu.', zurueck: '`++` zählt hoch, `--` zählt runter.', null: 'Der Zähler muss bei 0 anfangen.', eins: 'Der Platz stimmte nicht. Gezählt wird ab 0.', ende: 'Der letzte Platz ist immer die Anzahl minus 1.',
  parse: 'Text wird erst mit `Parse` zu einer Zahl.', komma: '`int` kann keine Kommazahlen.', dollar: 'Ohne `$` vor dem Text werden die `{ }` nicht ausgerechnet.', return: 'Ohne `return` gibt die Methode nichts zurück.', void: '`void` gibt nichts zurück. Hier wird aber ein Ergebnis gebraucht.', private: 'Mit `private` kommt man von außen nicht heran.', neu: 'Mit `new` entsteht erst ein Objekt.', override: 'Ohne `override` wird die Methode der Eltern benutzt.', base: 'Mit `base.` läuft auch die Version der Eltern.', kopie: '`new List<…>(…)` baut eine Kopie. Ohne das zeigen beide auf dieselbe Liste.', filter: 'Der Filter war verdreht.', reihe: 'Die Reihenfolge war verkehrt herum.', await: 'Ohne `await` bekommst du die Aufgabe statt des Ergebnisses.',
};
const nurText = (f) => String(f).split('\n')[0];
const tests = (q) => (q.a === 'code' ? q.t : [{ ein: [], aus: q.x }]), quelle = (q) => (q.a === 'code' ? q.l : q.c);

// ---------- Fehler-Detektiv ----------
function detektiv(q, art, z) {
  const b = (q.b || []).filter((m) => !art || m[0] === art); if (!b.length) return null; const [w, was, n, neu, sym] = z.wahl(b), l = quelle(q), zs = l.split('\n'); zs[n] = neu;
  const soll = q.a === 'code' ? nurText(q.f) : 'Dieses Programm soll genau das ausgeben:';
  return { a: 'detektiv', f: `${{ c: 'Dieses Programm startet nicht.', a: 'Dieses Programm stürzt ab.', x: 'Dieses Programm läuft, macht aber das Falsche.' }[sym]} Finde den einen Fehler und reparier ihn.`, soll, s: zs.join('\n'), l, t: tests(q), w: [w, ...q.w.filter((x) => x !== w)],
    e: { c: 'Tipp auf „Testen“ und lies die Meldung. Die Zeilennummer hilft, der Fehler kann aber auch eine Zeile davor stecken.', a: 'Tipp auf „Testen“. Die Meldung sagt, in welcher Zeile es abstürzt.', x: 'Vergleiche „Soll“ und „Deine Ausgabe“. Geh dann das Programm Zeile für Zeile durch.' }[sym], erkl: `Zeile ${n + 1}: ${WAS[was]}` };
}
// ---------- Code-Puzzle ----------
// Klammern allein in einer Zeile gehören zur Zeile davor, sonst wäre es Ratespiel
export function bloecke(code) { const out = []; code.split('\n').forEach((z, i) => { if (out.length && /^\s*[{}][;)]*\s*$/.test(z)) { out[out.length - 1].t += '\n' + z; out[out.length - 1].rein = false; } else if (z.trim()) out.push({ t: z, i, rein: true }); }); return out; }
function puzzle(q, art, z) {
  if (!/^(code|ausgabe)$/.test(q.a) || (art && q.w[0] !== art)) return null; const l = quelle(q), b = bloecke(l); if (b.length < 3 || b.length > 8 || new Set(b.map((x) => x.t)).size < b.length || (q.a !== 'code' && !q.x)) return null;
  const falsch = (q.b || []).map((m) => [m, b.find((x) => x.i === m[2] && x.rein)]).filter(([, x]) => x).map(([m]) => m[3]).filter((t) => t.trim() && !b.some((x) => x.t === t)); const d = [...new Set(falsch)].slice(0, b.length > 5 ? 1 : 2);
  if (!d.length && b.length < 4) return null;
  return { a: 'puzzle', f: q.a === 'code' ? nurText(q.f) : 'Bau das Programm zusammen. Es soll genau das ausgeben:', zeig: q.a === 'code' ? null : q.x, c: b.map((x) => x.t), d, l, t: tests(q), w: q.w, r: q.r, e: q.a === 'code' ? 'Lies es von oben nach unten: Erst muss etwas da sein, dann kannst du es benutzen.' : q.e };
}
// ---------- Sei der Computer ----------
const einfach = (w) => /^(-?\d+(,\d+)?|True|False|"[^"\n]{0,14}")$/.test(w);
export function fragen(spur) {   // [[Schritt, Name, Wert]]: alles, was nach einem Schritt neu oder anders ist
  const out = []; for (let i = 1; i < spur.length; i++) { const vor = new Map(spur[i - 1][1]); for (const [n, w] of spur[i][1]) if (n !== 'this' && vor.get(n) !== w) out.push([i, n, w]); } return out;
}
function werte(q, art, z) {
  if (q.a !== 'ausgabe' || !q.p || (art && q.w[0] !== art && !(q.w.includes(art) && /^(variable|schleife|bedingung|rechnen)$/.test(art)))) return null;
  const f = fragen(q.p); if (f.length < 3 || f.length > 10 || q.p.length > 34 || !f.every(([, , w]) => einfach(w))) return null;
  return { a: 'werte', f: 'Sei der Computer: Was steht nach jeder Zeile in den Variablen?', c: q.c, p: q.p, x: q.x, w: q.w, e: q.e };
}
// ---------- Vorhersage: Was gibt dieses Programm aus? ----------
// Aus Beispielen der Lektion und aus schon gelösten Programmier-Aufgaben (sonst wäre die Lösung verraten). Die Ausgabe hat der Compiler beim Bauen berechnet.
const LAUNE = /Random|Zufall|\.Now|UtcNow|Ticks|Stopwatch|GetTotal|GetHashCode|NewGuid|ProcessorCount|Environment|Collect\(|Thread|Parallel|Task\.Run|WhenAny|DateTime/;
export function vorhersagen(st, l) {
  const out = [], dazu = (id, c, aus, ein, w) => { const x = String(aus ?? '').replace(/\s+$/, ''); if (!x || c.split('\n').length > 30 || x.split('\n').length > 6 || x.length > 110) return; out.push({ a: 'ausgabe', f: ein.length ? `Eingegeben wird ${ein.map((e) => '`' + e + '`').join(', ')}. Was gibt das Programm genau aus?` : 'Was gibt das Programm genau aus?', c, x, w, e: 'Geh das Programm Zeile für Zeile durch, so wie der Computer.', id: `var.vor.${id}`, lek: l.id, erzeugt: true }); };
  l.k.flat().forEach((t, i) => { if (t[0] === 'c' && typeof t[2] === 'string' && !LAUNE.test(t[1])) dazu(`${l.id}.k${i}`, t[1], t[2], [], l.q[0].w); });
  for (const q of l.q) if (q.a === 'code' && st.q[q.id]?.[0]) q.t.forEach((t, i) => dazu(`${q.id}.${i}`, q.l, t.aus, t.ein, q.w));
  return out;
}
// Frisch erzeugt, mit eigener Schritt-Liste
const NEU = {
  schleife(z) {
    const a0 = z.zahl(0, 3), b0 = z.zahl(1, 3), g = z.zahl(8, 13), c = `int a = ${a0};\nint b = ${b0};\nwhile (a < ${g})\n{\n    a += b;\n    b++;\n}\nConsole.WriteLine(a);`; let a = a0, b = b0; const V = () => [['a', String(a)], ['b', String(b)]], p = [[1, [], 0], [2, [['a', String(a)]], 0], [3, V(), 0]];
    while (a < g) { p.push([5, V(), 0]); a += b; p.push([6, V(), 0]); b++; p.push([3, V(), 0]); } p.push([8, V(), 0], [0, V(), String(a).length + 1]); return { c, p, x: String(a), w: ['schleife', 'variable'], e: `Vor jeder Runde wird geprüft, ob a kleiner als ${g} ist. Bei ${a} ist Schluss.` };
  },
  variable(z) {
    const x0 = z.zahl(3, 9), y0 = z.zahl(2, 6), m = z.zahl(2, 3); let x = x0, y = y0, t; const p = [[1, [], 0], [2, [['x', String(x)]], 0]], V = () => [['x', String(x)], ['y', String(y)], ...(t === undefined ? [] : [['t', String(t)]])]; p.push([3, V(), 0]); t = x; p.push([4, V(), 0]); x = y; p.push([5, V(), 0]); y = t; p.push([6, V(), 0]); x *= m; p.push([7, V(), 0], [0, V(), `${x} ${y}`.length + 1]);
    return { c: `int x = ${x0};\nint y = ${y0};\nint t = x;\nx = y;\ny = t;\nx *= ${m};\nConsole.WriteLine($"{x} {y}");`, p, x: `${x} ${y}`, w: ['variable', 'rechnen'], e: 'So tauscht man zwei Werte. t hebt den alten Wert von x auf, bevor er überschrieben wird.' };
  },
  bedingung(z) {
    const h0 = z.zahl(4, 18), s = z.zahl(2, 6), g = z.zahl(8, 12); let h = h0, k = 0; const p = [[1, [], 0], [2, [['hp', String(h)]], 0]], V = () => [['hp', String(h)], ['treffer', String(k)]]; p.push([3, V(), 0]); if (h > g) { p.push([4, V(), 0]); h -= s; } else { p.push([6, V(), 0]); h += s; } p.push([7, V(), 0]); if (h >= g) { p.push([8, V(), 0]); k++; } p.push([9, V(), 0]); h *= 2; p.push([10, V(), 0], [0, V(), `${h} ${k}`.length + 1]);
    return { c: `int hp = ${h0};\nint treffer = 0;\nif (hp > ${g})\n    hp -= ${s};\nelse\n    hp += ${s};\nif (hp >= ${g})\n    treffer++;\nhp *= 2;\nConsole.WriteLine($"{hp} {treffer}");`, p, x: `${h} ${k}`, w: ['bedingung', 'variable'], e: 'Beim ersten if läuft nur einer der beiden Wege. Das zweite if prüft den neuen Wert von hp.' };
  },
};
export const neueWerte = (art, z) => (NEU[art] ? { a: 'werte', f: 'Sei der Computer: Was steht nach jeder Zeile in den Variablen?', ...NEU[art](z) } : null);
const BRAUCHT = { schleife: 'while', variable: 'var1', bedingung: 'elseif' };

export const wuerfel = (zufall = Math.random) => { const zahl = (a, b) => a + Math.floor(zufall() * (b - a + 1)); return { zahl, wahl: (l) => l[zahl(0, l.length - 1)] }; };
const BAU = { detektiv, puzzle, werte };
// Eine Variante von q. art: nur wenn sie diese Schwäche übt. typ: nur diese Art. Gibt null, wenn es nicht geht.
export function variante(q, { art = null, typ = null, zufall = Math.random, lek = null } = {}) {
  const z = wuerfel(zufall), t = typ ? [typ] : TYPEN.slice().sort(() => zufall() - 0.5);
  for (const n of t) { const v = BAU[n](q, art, z); if (v) return { ...v, id: `var.${n}.${q.id}`, lek, erzeugt: true, von: q.id }; }
  return null;
}
// n Aufgaben einer Art aus gelernten Lektionen: erst die Schwächen, dann lange nicht Gesehenes. st.va = { id: Tag } merkt sich, was dran war.
export function runde(st, kurs, typ, erlaubt, n, schwach, zufall = Math.random) {
  const kand = kurs.kapitel.flatMap((k) => k.l).filter((l) => erlaubt.has(l.id)).flatMap((l) => l.q.map((q) => ({ q, l: l.id }))).map((x) => {
    const art = schwach.find((a) => BAU[typ](x.q, a, wuerfel(zufall))), v = art || BAU[typ](x.q, null, wuerfel(zufall)) ? variante(x.q, { typ, art: art || null, lek: x.l, zufall }) : null; return v && { v, s: art ? schwach.indexOf(art) : 9, t: st.va?.[v.id] || '', z: zufall() };
  }).filter(Boolean).sort((a, b) => (a.t ? 1 : 0) - (b.t ? 1 : 0) || a.s - b.s || a.t.localeCompare(b.t) || a.z - b.z).map((x) => x.v);
  const out = []; for (const v of kand) if (out.length < n && out.filter((o) => o.lek === v.lek).length < 2) out.push(v);
  if (typ === 'werte') for (const a of [...schwach, 'variable', 'bedingung', 'schleife']) if (out.length < n && NEU[a] && erlaubt.has(BRAUCHT[a]) && !out.some((o) => o.id === 'var.werte.neu.' + a)) out.push({ ...neueWerte(a, wuerfel(zufall)), id: 'var.werte.neu.' + a, lek: BRAUCHT[a], erzeugt: true });
  return out;
}
export const gesehen = (st, id, tag) => { if (id.startsWith('var.')) (st.va ||= {})[id] = tag; };
