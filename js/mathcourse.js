// Mathe-Kurs (Mittelstufe, etwa Klasse 8–10): Inhalt für den Kurs-Baukasten (js/course.js).
// Rechenaufgaben werden mit gen jedes Mal neu erzeugt – die Lösung wird exakt ausgerechnet, nicht geraten.
import { openCourse } from './course.js';
import { rnd, pick, nz, de, opts, sgn, coef } from './coursekit.js';

const T = (q, ans, w, extra = {}) => ({ t: 'type', q, ans: [String(ans)], w, ...extra });

const UNITS = [
  { name: 'Terme und Gleichungen', short: 'Terme & Gleichungen', color: '#3b6fd8', lessons: [
    { id: 'm-terme', t: 'Terme zusammenfassen', learn: [
      'Ein <b>Term</b> ist ein Rechenausdruck mit Zahlen und Variablen, z. B. 3x + 5.',
      'Du darfst nur <b>Gleichartiges zusammenfassen</b>: x zu x, x² zu x², Zahlen zu Zahlen.<br>Beispiel: 3x + 4 + 2x − 1 = <b>5x + 3</b>',
      'Achtung: 3x + 4 ist <b>nicht</b> 7x. Zahl und x bleiben getrennt.'],
      qs: [
        { q: 'Fasse zusammen: 4x + 3x', a: ['7x', '7x²', '12x'], w: '4 + 3 = 7, das x bleibt.' },
        { q: 'Fasse zusammen: 2x + 5 + x', a: ['3x + 5', '8x', '2x + 6'], w: '2x + x = 3x, die 5 bleibt.' },
        { q: 'Was stimmt?', a: ['3x + 4 lässt sich nicht weiter zusammenfassen', '3x + 4 = 7x', '3x + 4 = 7'], w: 'x-Glieder und Zahlen sind nicht gleichartig.' },
        { q: 'Fasse zusammen: 5a − 2b + a + 3b', a: ['6a + b', '7ab', '4a + 5b'], w: '5a + a = 6a, −2b + 3b = b.' }],
      gen: [() => {
        const a = nz(-6, 9), b = nz(-9, 9), c = nz(-6, 9), d = nz(-9, 9);
        const A = a + c, B = b + d;
        const res = (A ? coef(A, 'x', true) : '') + (B ? (A ? sgn(B) : de(B)) : '') || '0';
        return { q: `Fasse zusammen: ${coef(a, 'x', true)}${sgn(b)}${coef(c)}${sgn(d)}`, a: opts(res, [(A ? coef(A + 1, 'x', true) : 'x') + sgn(B || 1), coef(A || 1, 'x', true) + sgn(-B || 2), coef(A + B || 2, 'x', true)]), w: `x-Glieder: ${a} + ${c} = ${A}. Zahlen: ${b} + ${d} = ${B}.` };
      }] },
    { id: 'm-klammer', t: 'Klammern auflösen', learn: [
      '<b>Ausmultiplizieren</b>: Die Zahl vor der Klammer wird mit <b>jedem</b> Glied in der Klammer malgenommen.<br>3·(x + 4) = <b>3x + 12</b>',
      '<b>Minus vor der Klammer</b>: Alle Vorzeichen in der Klammer drehen sich um.<br>−(x − 5) = <b>−x + 5</b>',
      'Rückwärts heißt das <b>Ausklammern</b>: 6x + 9 = <b>3·(2x + 3)</b>'],
      qs: [
        { q: 'Löse die Klammer auf: 4·(x + 2)', a: ['4x + 8', '4x + 2', 'x + 8'], w: '4·x und 4·2.' },
        { q: 'Löse auf: −(2x − 3)', a: ['−2x + 3', '−2x − 3', '2x − 3'], w: 'Minus vor der Klammer dreht beide Vorzeichen.' },
        { q: 'Klammere aus: 5x + 10', a: ['5·(x + 2)', '5·(x + 10)', '10·(x + 5)'], w: 'Beide Glieder sind durch 5 teilbar.' },
        { q: 'Löse auf: (x + 2)·(x + 3)', a: ['x² + 5x + 6', 'x² + 6', 'x² + 6x + 5'], w: 'Jeder mit jedem: x·x + 3x + 2x + 6.' }],
      gen: [() => {
        const a = nz(-5, 7), b = nz(1, 6), c = nz(-9, 9);
        const r = coef(a * b, 'x', true) + sgn(a * c);
        return { q: `Löse die Klammer auf: ${a < 0 ? '(' + de(a) + ')' : a}·(${coef(b, 'x', true)}${sgn(c)})`, a: opts(r, [coef(a * b, 'x', true) + sgn(c), coef(a + b, 'x', true) + sgn(a * c), coef(a * b, 'x', true) + sgn(-a * c)]), w: `${a}·${b}x und ${a}·${c} = ${a * c}.` };
      }] },
    { id: 'm-binom', t: 'Binomische Formeln', learn: [
      '<b>1. binomische Formel</b>: (a + b)² = <b>a² + 2ab + b²</b>',
      '<b>2. binomische Formel</b>: (a − b)² = <b>a² − 2ab + b²</b>',
      '<b>3. binomische Formel</b>: (a + b)·(a − b) = <b>a² − b²</b><br>Typischer Fehler: (x + 3)² ist <b>nicht</b> x² + 9 – das Mittelglied 6x fehlt!'],
      qs: [
        { q: '(x + 3)² = ?', a: ['x² + 6x + 9', 'x² + 9', 'x² + 3x + 9'], w: '2·x·3 = 6x ist das Mittelglied.' },
        { q: '(x − 5)² = ?', a: ['x² − 10x + 25', 'x² − 25', 'x² + 10x − 25'], w: '2. binomische Formel: −2·x·5 = −10x, (−5)² = +25.' },
        { q: '(x + 4)·(x − 4) = ?', a: ['x² − 16', 'x² + 16', 'x² − 8x − 16'], w: '3. binomische Formel: a² − b².' },
        { q: 'Welche Formel passt zu x² − 49?', a: ['(x + 7)·(x − 7)', '(x − 7)²', '(x + 7)²'], w: 'Differenz von zwei Quadraten → 3. Formel.' },
        { t: 'match', q: 'Ordne zu:', pairs: [['(a + b)²', 'a² + 2ab + b²'], ['(a − b)²', 'a² − 2ab + b²'], ['(a + b)(a − b)', 'a² − b²']] }],
      gen: [() => {
        const k = rnd(2, 9), s = pick([1, -1]);
        const r = `x² ${s > 0 ? '+' : '−'} ${2 * k}x + ${k * k}`;
        return { q: `(x ${s > 0 ? '+' : '−'} ${k})² = ?`, a: opts(r, [`x² + ${k * k}`, `x² ${s > 0 ? '+' : '−'} ${k}x + ${k * k}`, `x² ${s > 0 ? '−' : '+'} ${2 * k}x − ${k * k}`]), w: `a² ${s > 0 ? '+' : '−'} 2ab + b² mit b = ${k}: 2·${k} = ${2 * k}, ${k}² = ${k * k}.` };
      }, () => {
        const k = rnd(2, 12);
        return { q: `(x + ${k})·(x − ${k}) = ?`, a: opts(`x² − ${k * k}`, [`x² + ${k * k}`, `x² − ${2 * k}`, `x² − ${2 * k}x − ${k * k}`]), w: `3. binomische Formel: x² − ${k}² = x² − ${k * k}.` };
      }] },
    { id: 'm-gl1', t: 'Gleichungen lösen', learn: [
      'Ziel: <b>x allein</b> auf eine Seite bringen. Was du links machst, musst du auch rechts machen (<b>Äquivalenzumformung</b>).',
      'Reihenfolge: zuerst <b>Plus/Minus</b> wegrechnen, dann <b>Mal/Geteilt</b>.<br>3x + 5 = 20 &nbsp;| −5<br>3x = 15 &nbsp;| :3<br><b>x = 5</b>',
      '<b>Probe</b>: Setz die Lösung ein. 3·5 + 5 = 20 ✓'],
      qs: [
        { q: 'Was ist der erste Schritt bei 4x − 7 = 13?', a: ['auf beiden Seiten +7', 'auf beiden Seiten :4', 'auf beiden Seiten −13'], w: 'Erst Plus/Minus, dann Mal/Geteilt.' },
        T('Löse: 2x + 4 = 18', 7, '2x = 14, x = 7.'),
        { q: 'Was heißt Äquivalenzumformung?', a: ['auf beiden Seiten dasselbe rechnen', 'nur links rechnen', 'x raten'], w: 'Die Waage bleibt im Gleichgewicht.' }],
      gen: [() => {
        const a = nz(2, 9) * pick([1, 1, -1]), x = nz(-9, 12), b = nz(-20, 20), c = a * x + b;
        return T(`Löse: ${coef(a, 'x', true)}${sgn(b)} = ${de(c)}`, x, `${b > 0 ? '−' + b : '+' + -b} auf beiden Seiten: ${a}x = ${c - b}. Dann :${a} → x = ${x}.`, { hint: 'Nur die Zahl für x eintippen, z. B. 4 oder −3.' });
      }] },
    { id: 'm-gl2', t: 'x auf beiden Seiten', learn: [
      'Steht x <b>auf beiden Seiten</b>, bring zuerst alle x-Glieder nach links und alle Zahlen nach rechts.',
      '5x + 2 = 2x + 14 &nbsp;| −2x<br>3x + 2 = 14 &nbsp;| −2<br>3x = 12 &nbsp;| :3<br><b>x = 4</b>',
      'Mit Klammern: <b>zuerst Klammern auflösen</b>, dann wie gewohnt lösen.'],
      qs: [
        { q: 'Was rechnest du zuerst bei 7x − 3 = 4x + 9?', a: ['−4x', '+3x', ':7'], w: 'So verschwindet x von der rechten Seite.' },
        T('Löse: 2·(x + 3) = 14', 4, '2x + 6 = 14 → 2x = 8 → x = 4.'),
        { q: 'Was kommt bei 3x + 1 = 3x + 5 heraus?', a: ['keine Lösung', 'x = 4', 'x = 0'], w: '1 = 5 ist falsch → keine Lösung.' }],
      gen: [() => {
        const x = nz(-8, 10), a = rnd(3, 9), c = rnd(1, a - 1), b = rnd(-15, 15), d = (a - c) * x + b;
        return T(`Löse: ${a}x${sgn(b)} = ${c === 1 ? '' : c}x${sgn(d)}`, x, `−${c}x: ${a - c}x${sgn(b)} = ${de(d)}. Dann ${b > 0 ? '−' + b : '+' + -b}: ${a - c}x = ${d - b} → x = ${x}.`, { hint: 'Nur die Zahl für x eintippen.' });
      }] },
  ] },
  { name: 'Funktionen', short: 'Funktionen', color: '#16a37f', lessons: [
    { id: 'f-lin', t: 'Lineare Funktionen', learn: [
      'Eine <b>lineare Funktion</b> hat die Form <b>y = m·x + b</b>. Ihr Graph ist eine <b>Gerade</b>.',
      '<b>m = Steigung</b>: Geht man 1 nach rechts, geht es m nach oben (bei negativem m nach unten).<br><b>b = y-Achsenabschnitt</b>: Dort schneidet die Gerade die y-Achse.',
      'Funktionswert ausrechnen: x einsetzen. y = 2x + 1 bei x = 3: 2·3 + 1 = <b>7</b>'],
      qs: [
        { q: 'Was gibt m in y = mx + b an?', a: ['die Steigung', 'den y-Achsenabschnitt', 'die Nullstelle'], w: 'm = Steigung.' },
        { q: 'Wo schneidet y = 3x − 2 die y-Achse?', a: ['bei −2', 'bei 3', 'bei 2'], w: 'b = −2.' },
        { q: 'Welche Gerade fällt?', a: ['y = −2x + 5', 'y = 2x − 5', 'y = 0,5x'], w: 'Negative Steigung → fällt.' },
        { q: 'Welche Gerade ist parallel zu y = 4x + 1?', a: ['y = 4x − 3', 'y = −4x + 1', 'y = x + 4'], w: 'Parallel = gleiche Steigung.' }],
      gen: [() => {
        const m = nz(-5, 5), b = rnd(-9, 9), x = rnd(-5, 6);
        return T(`f(x) = ${coef(m, 'x', true)}${b ? sgn(b) : ''}. Berechne f(${x}).`, m * x + b, `${m}·${x < 0 ? '(' + x + ')' : x}${b ? sgn(b) : ''} = ${m * x + b}.`);
      }] },
    { id: 'f-steig', t: 'Steigung aus zwei Punkten', learn: [
      'Steigung aus zwei Punkten P(x₁|y₁) und Q(x₂|y₂):<br><b>m = (y₂ − y₁) : (x₂ − x₁)</b>',
      'Merke: <b>„Höhe durch Breite“</b> im Steigungsdreieck.<br>P(1|2), Q(3|8): m = (8 − 2) : (3 − 1) = 6 : 2 = <b>3</b>',
      'Danach b: Punkt einsetzen. 2 = 3·1 + b → <b>b = −1</b>'],
      qs: [
        { q: 'Wie rechnet man die Steigung aus zwei Punkten?', a: ['(y₂ − y₁) : (x₂ − x₁)', '(x₂ − x₁) : (y₂ − y₁)', 'y₁ · x₁'], w: 'Höhe durch Breite.' },
        T('Steigung durch P(0|1) und Q(2|7)?', 3, '(7 − 1) : (2 − 0) = 3.')],
      gen: [() => {
        const m = nz(-4, 4), x1 = rnd(-4, 3), dx = rnd(1, 4), y1 = rnd(-6, 6);
        const x2 = x1 + dx, y2 = y1 + m * dx;
        return T(`Steigung der Geraden durch P(${x1}|${y1}) und Q(${x2}|${y2})?`, m, `(${y2} − ${y1 < 0 ? '(' + y1 + ')' : y1}) : (${x2} − ${x1 < 0 ? '(' + x1 + ')' : x1}) = ${m * dx} : ${dx} = ${m}.`);
      }] },
    { id: 'f-null', t: 'Nullstellen und Schnittpunkte', learn: [
      'Die <b>Nullstelle</b> ist der x-Wert, bei dem die Gerade die x-Achse schneidet. Setze <b>y = 0</b> und löse nach x.',
      'y = 2x − 6 → 0 = 2x − 6 → <b>x = 3</b>',
      '<b>Schnittpunkt zweier Geraden</b>: beide Terme <b>gleichsetzen</b>. 2x + 1 = −x + 7 → 3x = 6 → x = 2, dann y = 5 → <b>S(2|5)</b>'],
      qs: [
        { q: 'Was setzt man für die Nullstelle ein?', a: ['y = 0', 'x = 0', 'm = 0'], w: 'Auf der x-Achse ist y = 0.' },
        { q: 'Wie findet man den Schnittpunkt zweier Geraden?', a: ['Terme gleichsetzen', 'Steigungen addieren', 'beide Nullstellen nehmen'], w: 'Am Schnittpunkt sind beide y gleich.' }],
      gen: [() => {
        const m = nz(-5, 5), x0 = rnd(-6, 6), b = -m * x0;
        return T(`Nullstelle von y = ${coef(m, 'x', true)}${b ? sgn(b) : ''}?`, x0, `0 = ${m}x${b ? sgn(b) : ''} → x = ${x0}.`, { hint: 'Nur den x-Wert eintippen.' });
      }, () => {
        const x = rnd(-4, 5), a = nz(-4, 4); let c = nz(-4, 4); if (c === a) c = a + 1; const b = rnd(-6, 6), d = (a - c) * x + b;
        return T(`Bei welchem x schneiden sich y = ${coef(a, 'x', true)}${b ? sgn(b) : ''} und y = ${coef(c, 'x', true)}${d ? sgn(d) : ''}?`, x, `Gleichsetzen: ${a - c}x = ${d - b} → x = ${x}.`, { hint: 'Nur den x-Wert eintippen.' });
      }] },
    { id: 'f-quad', t: 'Parabeln', learn: [
      'Die <b>Normalparabel</b> ist y = x². Ihr tiefster Punkt ist der <b>Scheitelpunkt S(0|0)</b>.',
      '<b>Scheitelpunktform</b>: y = a·(x − d)² + e → <b>S(d|e)</b>. Achtung: Bei (x − 2)² ist d = <b>+2</b>, bei (x + 2)² ist d = <b>−2</b>.',
      '<b>a</b> streckt oder staucht. Ist a <b>negativ</b>, ist die Parabel <b>nach unten geöffnet</b>.'],
      qs: [
        { q: 'Scheitelpunkt von y = (x − 3)² + 1?', a: ['S(3|1)', 'S(−3|1)', 'S(1|3)'], w: '(x − d)² → d = 3.' },
        { q: 'Wie ist y = −2x² geöffnet?', a: ['nach unten', 'nach oben', 'nach rechts'], w: 'a ist negativ.' },
        { q: 'Scheitelpunkt von y = x² − 4?', a: ['S(0|−4)', 'S(4|0)', 'S(−4|0)'], w: 'Nur nach unten verschoben.' }],
      gen: [() => {
        const d = nz(-5, 5), e = rnd(-6, 6);
        return { q: `Scheitelpunkt von y = (x ${d > 0 ? '−' : '+'} ${Math.abs(d)})²${e ? sgn(e) : ''}?`, a: opts(`S(${de(d)}|${de(e)})`, [`S(${de(-d)}|${de(e)})`, `S(${de(e)}|${de(d)})`, `S(${de(d)}|${de(-e || 1)})`]), w: `(x − d)²: d = ${d}, e = ${e}.` };
      }] },
    { id: 'f-pq', t: 'Quadratische Gleichungen', learn: [
      'Normalform: <b>x² + px + q = 0</b>. Lösung mit der <b>pq-Formel</b>:<br><b>x = −p/2 ± √((p/2)² − q)</b>',
      'Unter der Wurzel steht die <b>Diskriminante</b> D = (p/2)² − q.<br>D > 0: <b>zwei</b> Lösungen · D = 0: <b>eine</b> · D < 0: <b>keine</b>',
      'Steht vor x² eine Zahl, erst <b>durch diese Zahl teilen</b>. Ohne Zahl (x² = 9): direkt Wurzel → x = 3 oder x = −3.'],
      qs: [
        { q: 'x² = 25. Welche Lösungen?', a: ['x = 5 und x = −5', 'nur x = 5', 'x = 12,5'], w: 'Plus und minus!' },
        { q: 'Die Diskriminante ist negativ. Wie viele Lösungen?', a: ['keine', 'eine', 'zwei'], w: 'Wurzel aus negativer Zahl geht nicht.' },
        { q: 'Was macht man zuerst bei 2x² + 8x − 10 = 0?', a: ['durch 2 teilen', 'Wurzel ziehen', '+10 rechnen'], w: 'Für die pq-Formel muss vor x² eine 1 stehen.' }],
      gen: [() => {
        const r1 = rnd(-7, 7); let r2 = rnd(-7, 7); if (r2 === r1) r2 = r1 + 2;
        const p = -(r1 + r2), q = r1 * r2;
        const lo = Math.min(r1, r2), hi = Math.max(r1, r2);
        return { q: `Löse: x²${p ? coef(p) : ''}${q ? sgn(q) : ''} = 0`, a: opts(`x = ${de(lo)} und x = ${de(hi)}`, [`x = ${de(-lo)} und x = ${de(-hi)}`, `x = ${de(lo)} und x = ${de(-hi)}`, `x = ${de(p)} und x = ${de(q)}`]), w: `p = ${p}, q = ${q}: x = ${de(-p / 2)} ± √(${de((p / 2) ** 2)} − ${q < 0 ? '(' + q + ')' : q}) = ${de(-p / 2)} ± ${de(Math.abs(hi - lo) / 2)}.` };
      }] },
  ] },
  { name: 'Prozent, Potenzen, Wurzeln', short: 'Prozent & Potenzen', color: '#e0812a', lessons: [
    { id: 'p-proz', t: 'Prozentrechnung', learn: [
      'Drei Größen: <b>Grundwert G</b> (das Ganze, 100 %), <b>Prozentsatz p %</b>, <b>Prozentwert W</b> (der Teil).',
      '<b>W = G · p : 100</b><br>20 % von 80 € = 80 · 20 : 100 = <b>16 €</b>',
      'Rückwärts: <b>G = W · 100 : p</b> und <b>p = W : G · 100</b>.<br>Trick: 10 % = durch 10, 50 % = Hälfte, 25 % = Viertel.'],
      qs: [
        { q: 'Was ist der Grundwert?', a: ['das Ganze (100 %)', 'der Teil', 'die Prozentzahl'], w: 'G = 100 %.' },
        T('Wie viel sind 25 % von 60?', 15, '60 : 4 = 15.'),
        { q: 'Ein Preis steigt um 10 % von 50 € auf …', a: ['55 €', '60 €', '51 €'], w: '10 % von 50 = 5.' }],
      gen: [() => {
        const p = pick([5, 10, 15, 20, 25, 30, 40, 50, 75]), G = pick([20, 40, 60, 80, 120, 160, 200, 240, 300, 400]);
        return T(`Wie viel sind ${p} % von ${G} €?`, de(G * p / 100), `${G} · ${p} : 100 = ${de(G * p / 100)} €.`, { hint: 'Nur die Zahl, Komma ist okay.' });
      }, () => {
        const G = pick([40, 50, 80, 200, 250, 400, 500]), p = pick([10, 20, 25, 40, 50]), W = G * p / 100;
        return T(`${W} von ${G} Schülern fahren Bus. Wie viel Prozent sind das?`, p, `${W} : ${G} · 100 = ${p} %.`);
      }] },
    { id: 'p-zins', t: 'Zinsen', learn: [
      '<b>Zinsen Z = K · p : 100</b> (für ein Jahr). K = Kapital, p = Zinssatz.',
      '<b>Zinseszins</b>: Die Zinsen werden mitverzinst. Nach n Jahren: <b>Kₙ = K · (1 + p/100)ⁿ</b>',
      'Beispiel: 1000 € bei 2 % für 2 Jahre: 1000 · 1,02² = <b>1040,40 €</b>'],
      qs: [
        { q: 'Was bedeutet Zinseszins?', a: ['auch die Zinsen bekommen Zinsen', 'Zinsen werden doppelt abgezogen', 'Zinsen nur im ersten Jahr'], w: 'Darum wächst das Geld immer schneller.' },
        { q: 'Welcher Faktor gehört zu 3 % Zinsen?', a: ['1,03', '1,3', '0,03'], w: '1 + 3/100 = 1,03.' }],
      gen: [() => {
        const K = pick([200, 500, 800, 1000, 1500, 2000, 2500]), p = pick([1, 2, 3, 4, 5]);
        return T(`${K} € liegen ein Jahr lang zu ${p} % auf dem Konto. Wie viel Zinsen gibt es?`, de(K * p / 100), `${K} · ${p} : 100 = ${de(K * p / 100)} €.`);
      }] },
    { id: 'p-pot', t: 'Potenzen', learn: [
      '<b>aⁿ</b> heißt: a wird n-mal mit sich selbst malgenommen. 2⁴ = 2·2·2·2 = <b>16</b>',
      'Gleiche Basis: <b>aᵐ · aⁿ = aᵐ⁺ⁿ</b> · <b>aᵐ : aⁿ = aᵐ⁻ⁿ</b> · <b>(aᵐ)ⁿ = aᵐ·ⁿ</b>',
      '<b>a⁰ = 1</b> · <b>a⁻ⁿ = 1 : aⁿ</b>, z. B. 2⁻³ = 1/8'],
      qs: [
        { q: '2³ · 2⁴ = ?', a: ['2⁷', '2¹²', '4⁷'], w: 'Hochzahlen addieren.' },
        { q: '(3²)³ = ?', a: ['3⁶', '3⁵', '9⁵'], w: 'Hochzahlen malnehmen.' },
        { q: '5⁰ = ?', a: ['1', '0', '5'], w: 'Alles hoch 0 ist 1.' },
        { q: '10⁻² = ?', a: ['0,01', '−100', '−20'], w: '1 : 10² = 1/100.' }],
      gen: [() => {
        const a = pick([2, 3, 5, 7, 'x', 'a']), m = rnd(2, 7), n = rnd(2, 6), op = pick(['·', ':', '()']);
        const sup = (k) => String(k).replace('-', '⁻').split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c] ?? c).join('');
        if (op === '·') return { q: `${a}${sup(m)} · ${a}${sup(n)} = ?`, a: opts(`${a}${sup(m + n)}`, [`${a}${sup(m * n)}`, `${a}${sup(Math.abs(m - n) || 1)}`, `${a}${sup(m + n + 1)}`]), w: `Gleiche Basis: ${m} + ${n} = ${m + n}.` };
        if (op === ':') return { q: `${a}${sup(m + n)} : ${a}${sup(n)} = ?`, a: opts(`${a}${sup(m)}`, [`${a}${sup(m + 2 * n)}`, `${a}${sup(Math.round((m + n) / n))}`, `${a}${sup(m + 1)}`]), w: `${m + n} − ${n} = ${m}.` };
        return { q: `(${a}${sup(m)})${sup(n)} = ?`, a: opts(`${a}${sup(m * n)}`, [`${a}${sup(m + n)}`, `${a}${sup(m * n + 1)}`, `${a}${sup(m)}`]), w: `${m} · ${n} = ${m * n}.` };
      }] },
    { id: 'p-wurz', t: 'Wurzeln', learn: [
      '<b>√a</b> ist die positive Zahl, die mit sich selbst malgenommen a ergibt. √49 = <b>7</b>, weil 7·7 = 49.',
      'Quadratzahlen auswendig: 1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196, 225',
      'Regeln: <b>√a · √b = √(a·b)</b> · <b>√(a²) = a</b>. Aus negativen Zahlen gibt es keine Wurzel.'],
      qs: [
        { q: '√2 · √8 = ?', a: ['4', '√10', '16'], w: '√16 = 4.' },
        { q: 'Was ist √(−9)?', a: ['nicht definiert', '−3', '3'], w: 'Keine reelle Zahl mal sich selbst gibt −9.' }],
      gen: [() => { const r = rnd(2, 15); return T(`√${r * r} = ?`, r, `${r} · ${r} = ${r * r}.`); }] },
    { id: 'p-zehn', t: 'Zehnerpotenzen', learn: [
      '<b>Wissenschaftliche Schreibweise</b>: eine Zahl zwischen 1 und 10 mal einer Zehnerpotenz.<br>350 000 = <b>3,5 · 10⁵</b>',
      'Kleine Zahlen: negative Hochzahl. 0,004 = <b>4 · 10⁻³</b>',
      'Die Hochzahl sagt, <b>wie weit das Komma wandert</b>: positiv nach rechts, negativ nach links.'],
      qs: [
        { q: '3 · 10⁴ = ?', a: ['30 000', '3 000', '300 000'], w: 'Komma 4 Stellen nach rechts.' },
        { q: 'Wie schreibt man 0,0007?', a: ['7 · 10⁻⁴', '7 · 10⁴', '7 · 10⁻³'], w: 'Komma 4 Stellen nach rechts schieben → 10⁻⁴.' }],
      gen: [() => {
        const a = rnd(11, 99) / 10, n = rnd(2, 6);
        const sup = (k) => String(k).split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
        const v = Math.round(a * 10 ** n);
        return T(`${de(a)} · 10${sup(n)} = ? (als normale Zahl)`, v, `Komma ${n} Stellen nach rechts: ${v}.`, { hint: 'Ohne Leerzeichen tippen, z. B. 45000.' });
      }] },
  ] },
  { name: 'Geometrie und Wahrscheinlichkeit', short: 'Geometrie & Zufall', color: '#c2417f', lessons: [
    { id: 'g-pyth', t: 'Satz des Pythagoras', learn: [
      'Im <b>rechtwinkligen Dreieck</b> gilt: <b>a² + b² = c²</b>. c ist die längste Seite, die <b>Hypotenuse</b>. Sie liegt gegenüber dem rechten Winkel.',
      'c ausrechnen: <b>c = √(a² + b²)</b>. Beispiel a = 3, b = 4: √(9 + 16) = √25 = <b>5</b>',
      'Kathete ausrechnen: <b>a = √(c² − b²)</b> – hier wird <b>minus</b> gerechnet!'],
      qs: [
        { q: 'Wie heißt die längste Seite im rechtwinkligen Dreieck?', a: ['Hypotenuse', 'Kathete', 'Höhe'], w: 'Sie liegt gegenüber dem rechten Winkel.' },
        { q: 'Für welches Dreieck gilt der Satz des Pythagoras?', a: ['nur für rechtwinklige', 'für alle', 'nur für gleichseitige'], w: 'Es braucht einen 90°-Winkel.' }],
      gen: [() => {
        const [a, b, c] = pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [6, 8, 10], [9, 12, 15], [20, 21, 29]]); const k = pick([1, 1, 2]);
        return pick([T(`Katheten a = ${a * k} cm, b = ${b * k} cm. Wie lang ist c (in cm)?`, c * k, `√(${(a * k) ** 2} + ${(b * k) ** 2}) = √${(c * k) ** 2} = ${c * k}.`),
          T(`Hypotenuse c = ${c * k} cm, Kathete a = ${a * k} cm. Wie lang ist b (in cm)?`, b * k, `√(${(c * k) ** 2} − ${(a * k) ** 2}) = √${(b * k) ** 2} = ${b * k}.`)]);
      }] },
    { id: 'g-flae', t: 'Flächen', learn: [
      '<b>Rechteck</b>: A = a · b · <b>Dreieck</b>: A = g · h : 2',
      '<b>Trapez</b>: A = (a + c) : 2 · h · <b>Parallelogramm</b>: A = g · h',
      '<b>Kreis</b>: A = π · r² und Umfang <b>u = 2 · π · r</b> (π ≈ 3,14)'],
      qs: [
        { q: 'Fläche eines Kreises?', a: ['π · r²', '2 · π · r', 'π · d²'], w: '2πr ist der Umfang.' },
        { q: 'Warum teilt man beim Dreieck durch 2?', a: ['Es ist ein halbes Parallelogramm', 'weil es 3 Ecken hat', 'Das macht man gar nicht'], w: 'Zwei gleiche Dreiecke ergeben ein Parallelogramm.' }],
      gen: [() => {
        const g = rnd(3, 14), hh = rnd(2, 12) * 2;
        return T(`Dreieck mit g = ${g} cm und h = ${hh} cm. Fläche in cm²?`, g * hh / 2, `${g} · ${hh} : 2 = ${g * hh / 2}.`);
      }, () => {
        const a = rnd(4, 12), c = rnd(2, a), hh = rnd(2, 8) * 2;
        return T(`Trapez mit a = ${a} cm, c = ${c} cm, h = ${hh} cm. Fläche in cm²?`, (a + c) * hh / 2, `(${a} + ${c}) : 2 · ${hh} = ${(a + c) * hh / 2}.`);
      }] },
    { id: 'g-koer', t: 'Körper und Volumen', learn: [
      '<b>Quader</b>: V = a · b · c · <b>Würfel</b>: V = a³',
      '<b>Prisma und Zylinder</b>: V = <b>Grundfläche · Höhe</b>. Zylinder: V = π · r² · h',
      '<b>Pyramide und Kegel</b>: V = <b>⅓ · G · h</b>. Einheiten: 1 dm³ = <b>1 Liter</b>, 1 m³ = 1000 l'],
      qs: [
        { q: 'Wie viele Liter sind 1 dm³?', a: ['1 Liter', '10 Liter', '1000 Liter'], w: '1 dm³ = 1 l.' },
        { q: 'Volumen eines Kegels?', a: ['⅓ · π · r² · h', 'π · r² · h', '2 · π · r · h'], w: 'Spitze Körper: ein Drittel.' }],
      gen: [() => {
        const a = rnd(2, 9), b = rnd(2, 9), c = rnd(2, 9);
        return T(`Quader ${a} cm × ${b} cm × ${c} cm. Volumen in cm³?`, a * b * c, `${a} · ${b} · ${c} = ${a * b * c}.`);
      }] },
    { id: 'g-strahl', t: 'Ähnlichkeit und Strahlensatz', learn: [
      '<b>Ähnliche Figuren</b> haben gleiche Winkel. Alle Seiten sind mit demselben <b>Faktor k</b> vergrößert.',
      '<b>Strahlensatz</b>: Zwei parallele Geraden schneiden zwei Strahlen. Dann sind die Abschnitte <b>im gleichen Verhältnis</b>.',
      'Rechentrick: <b>Verhältnis aufstellen</b> und über Kreuz lösen. 2 : 5 = 6 : x → x = 15'],
      qs: [
        { q: 'Was bleibt bei ähnlichen Figuren gleich?', a: ['die Winkel', 'die Seitenlängen', 'die Fläche'], w: 'Nur die Größe ändert sich.' },
        { q: 'Seiten werden mit k = 2 vergrößert. Die Fläche wird …', a: ['4-mal so groß', '2-mal so groß', '8-mal so groß'], w: 'Fläche wächst mit k² = 4.' }],
      gen: [() => {
        const a = rnd(2, 6), k = rnd(2, 4), b = rnd(3, 9);
        return T(`Strahlensatz: ${a} : ${a * k} = ${b} : x. Wie groß ist x?`, b * k, `Faktor ${k}: x = ${b} · ${k} = ${b * k}.`);
      }] },
    { id: 'g-wahr', t: 'Wahrscheinlichkeit', learn: [
      '<b>P = günstige Ergebnisse : mögliche Ergebnisse</b> (wenn alle gleich wahrscheinlich sind).<br>Würfel, eine 6: P = <b>1/6</b>',
      'Wahrscheinlichkeiten liegen zwischen <b>0</b> (unmöglich) und <b>1</b> (sicher). Gegenteil: <b>1 − P</b>',
      '<b>Baumdiagramm</b>: Entlang eines Pfades <b>malnehmen</b> (Pfadregel). Mehrere Pfade <b>addieren</b> (Summenregel).'],
      qs: [
        { q: 'Wahrscheinlichkeit für eine gerade Zahl beim Würfeln?', a: ['1/2', '1/6', '1/3'], w: '2, 4, 6 → 3 von 6.' },
        { q: 'Zweimal Münze: Wie groß ist P(zweimal Kopf)?', a: ['1/4', '1/2', '1/3'], w: '1/2 · 1/2 = 1/4.' },
        { q: 'P(Regen) = 0,3. Wie groß ist P(kein Regen)?', a: ['0,7', '0,3', '1,3'], w: '1 − 0,3.' }],
      gen: [() => {
        const r = rnd(1, 6), b = rnd(1, 6), g = rnd(1, 5), n = r + b + g, k = pick(['rote', 'blaue', 'grüne']), f = k === 'rote' ? r : k === 'blaue' ? b : g;
        const gcd = (x, y) => (y ? gcd(y, x % y) : x), d = gcd(f, n);
        return { q: `In einer Urne sind ${r} rote, ${b} blaue und ${g} grüne Kugeln. Wie wahrscheinlich ist eine ${k.slice(0, -1)} Kugel?`, a: opts(`${f / d}/${n / d}`, [`${f}/${n - f}`, `1/${n}`, `${f}/${n + 1}`].filter((x) => x !== `${f / d}/${n / d}`)), w: `${f} günstige von ${n} möglichen = ${f}/${n}${d > 1 ? ` = ${f / d}/${n / d}` : ''}.` };
      }] },
  ] },
];

export const MATHE = { key: 'mathCourse', title: 'Mathe-Kurs', units: UNITS, subj: /mathe|mathematik/i,
  typeHint: 'Nur das Ergebnis eintippen – Komma oder Punkt ist egal, „x = 4“ geht auch.' };
export function openMathCourse() { return openCourse(MATHE); }
