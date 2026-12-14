// Mathe-Kurs (Mittelstufe, etwa Klasse 8–10): Inhalt für den Kurs-Baukasten (js/course.js).
// Rechenaufgaben werden mit gen jedes Mal neu erzeugt – die Lösung wird exakt ausgerechnet, nicht geraten.
import { openCourse } from './course.js';
import { rnd, pick, nz, de, opts, sgn, coef } from './coursekit.js';

const T = (q, ans, w, extra = {}) => ({ t: 'type', q, ans: [String(ans)], w, ...extra });


// ---------- pq-Formel: Gleichungen würfeln, Lösung exakt (Nullstellen ganzzahlig gewählt) ----------
const fx2 = (a, b, c) => (a === 1 ? 'x²' : a === -1 ? '−x²' : `${de(a)}x²`) + (b ? coef(b) : '') + (c ? sgn(c) : '');
function pqEq(kind) {
  kind = kind || pick(['norm', 'norm', 'norm', 'teil', 'teil', 'um', 'doppel', 'keine']);
  let p, q, a = 1, text;
  if (kind === 'keine') { const hh = nz(-5, 5); p = 2 * hh; q = hh * hh + rnd(1, 9); text = `${fx2(1, p, q)} = 0`; }
  else {
    const r1 = rnd(-9, 9); let r2 = kind === 'doppel' ? r1 : rnd(-9, 9); while (kind !== 'doppel' && r2 === r1) r2 = rnd(-9, 9);
    p = -(r1 + r2); q = r1 * r2;
    if (kind === 'teil') { a = pick([2, 3, -1, -2, 4, 5]); text = `${fx2(a, a * p, a * q)} = 0`; }
    else if (kind === 'um' && q) text = `${fx2(1, p, 0)} = ${de(-q)}`;
    else text = `${fx2(1, p, q)} = 0`;
  }
  const D = (p / 2) ** 2 - q, sq = Math.sqrt(Math.max(0, D));
  const sol = D < 0 ? [] : D === 0 ? [-p / 2] : [-p / 2 + sq, -p / 2 - sq];
  const norm = `${fx2(1, p, q)} = 0`;
  const pre = a !== 1 ? `Erst durch ${de(a)} teilen: ${norm}. ` : text !== norm ? `Erst alles auf eine Seite: ${norm}. ` : '';
  const dTxt = `D = (${de(p / 2)})² − (${de(q)}) = ${de((p / 2) ** 2)} − (${de(q)}) = ${de(D)}`;
  const how = `${pre}p = ${de(p)}, q = ${de(q)}. ${dTxt}. ` + (D < 0 ? 'D < 0 → keine Lösung.' : D === 0 ? `D = 0 → nur eine Lösung: x = ${de(-p / 2)}.` : `x = ${de(-p / 2)} ± √${de(D)} = ${de(-p / 2)} ± ${de(sq)} → x₁ = ${de(sol[0])}, x₂ = ${de(sol[1])}.`);
  const solTxt = !sol.length ? 'keine Lösung' : sol.length === 1 ? `x = ${de(sol[0])}` : `x₁ = ${de(sol[0])}; x₂ = ${de(sol[1])}`;
  return { text, p, q, a, D, sol, how, solTxt, norm, pre, dTxt };
}
const PQH = 'Beide Lösungen eintippen, z. B. „4; −2“ (Reihenfolge egal). Nur eine Lösung: eine Zahl. Keine Lösung: „keine“.';
const pqFull = () => { const e = pqEq(); return { t: 'type', q: `Löse mit der pq-Formel: ${e.text}`, ans: [e.solTxt], set: e.sol, hint: PQH, w: e.how }; };
const pqP = () => { const e = pqEq(pick(['norm', 'teil', 'teil', 'um'])); return T(`${e.text}: Was ist p? (vorher in Normalform bringen)`, e.p, `${e.pre}${e.norm} → p = ${de(e.p)}.`); };
const pqQ = () => { const e = pqEq(pick(['norm', 'teil', 'teil', 'um'])); return T(`${e.text}: Was ist q? (vorher in Normalform bringen)`, e.q, `${e.pre}${e.norm} → q = ${de(e.q)}.`); };
const pqD = () => { const e = pqEq(); return T(`${e.text}: Wie groß ist D = (p/2)² − q?`, e.D, `${e.pre}${e.dTxt}.`); };
const pqWert = () => { const e = pqEq(pick(['norm', 'teil'])); return T(`${e.text}: Wie groß ist −p/2 (der Teil vor dem ±)?`, -e.p / 2, `${e.pre}p = ${de(e.p)} → −p/2 = ${de(-e.p / 2)}.`); };
// Schritt-Kette zu EINER Gleichung (für den Drill): p, q, D, Lösungen
function pqChain(k) {
  const e = pqEq(pick(['norm', 'norm', 'teil', 'teil', 'um', 'doppel', 'keine']));
  return [
    { ...T(`${e.text} · Schritt 1/4: Was ist p?`, e.p, `${e.pre}${e.norm} → p = ${de(e.p)} (Vorzeichen gehört dazu).`), k },
    { ...T(`${e.text} · Schritt 2/4: Was ist q?`, e.q, `${e.norm} → q = ${de(e.q)}.`), k },
    { ...T(`${e.text} · Schritt 3/4: D = (p/2)² − q = ?`, e.D, `${e.dTxt}. ${e.D > 0 ? 'D > 0 → zwei Lösungen.' : e.D === 0 ? 'D = 0 → eine Lösung.' : 'D < 0 → keine Lösung.'}`), k },
    { t: 'type', q: `${e.text} · Schritt 4/4: Lösungen?`, ans: [e.solTxt], set: e.sol, hint: PQH, w: e.how, k },
  ];
}
// Sonderfälle ohne pq-Formel (K12)
const sonder = () => {
  const t = rnd(0, 2);
  if (t === 0) { const r = rnd(1, 12), a = pick([1, 1, 2, 3]); return { t: 'type', q: `Löse ohne pq-Formel: ${fx2(a, 0, -a * r * r)} = 0`, ans: [`x₁ = ${r}; x₂ = −${r}`], set: [r, -r], hint: PQH, w: `${a !== 1 ? `Durch ${a} teilen: ` : ''}x² = ${r * r} → x = ±${r}.` }; }
  if (t === 1) { const p = nz(-12, 12); return { t: 'type', q: `Löse ohne pq-Formel: ${fx2(1, p, 0)} = 0`, ans: [`x₁ = 0; x₂ = ${de(-p)}`], set: [0, -p], hint: PQH, w: `x ausklammern: x · (x${sgn(p)}) = 0 → x = 0 oder x = ${de(-p)}.` }; }
  const d = nz(-6, 6), w = rnd(1, 5); return { t: 'type', q: `Löse ohne pq-Formel: (x${sgn(-d)})² = ${w * w}`, ans: [`x₁ = ${de(d + w)}; x₂ = ${de(d - w)}`], set: [d + w, d - w], hint: PQH, w: `Wurzel ziehen: x${sgn(-d)} = ±${w} → x = ${de(d)} ± ${w} → ${de(d + w)} oder ${de(d - w)}.` };
};

// ---------- Im Heft rechnen: Aufgabe → selbst lösen → Lösung zeigen → selbst bewerten ----------
const OL = (li) => '<b>Lösung</b><ol>' + li.map((x) => `<li>${x}</li>`).join('') + '</ol>';
function pqSelf() {
  const e = pqEq(), li = [];
  if (e.pre) li.push(e.pre.trim());
  li.push(`Ablesen: p = <b>${de(e.p)}</b>, q = <b>${de(e.q)}</b>`);
  li.push(`Einsetzen: x = −p/2 ± √((p/2)² − q) = ${de(-e.p / 2)} ± √(${de((e.p / 2) ** 2)} − (${de(e.q)}))`);
  li.push(`Unter der Wurzel: D = ${de(e.D)} → ${e.D > 0 ? 'zwei Lösungen' : e.D === 0 ? 'nur eine Lösung' : 'keine Lösung (Wurzel aus Minus geht nicht)'}`);
  if (e.D > 0) li.push(`x = ${de(-e.p / 2)} ± ${de(Math.sqrt(e.D))}`);
  li.push(`<b>${e.D < 0 ? 'L = { } – keine Lösung' : e.solTxt}</b>`);
  return { t: 'self', q: `Löse mit der pq-Formel: ${e.text}`, sol: OL(li), steps: li, solTxt: e.solTxt };
}
function ergSelf() {
  const d = nz(-6, 6), e = rnd(-9, 9), b = -2 * d, c = d * d + e, h2 = b / 2;
  return { t: 'self', q: `Bring y = ${fx2(1, b, c)} mit quadratischer Ergänzung in die Scheitelpunktform und gib den Scheitelpunkt an.`, solTxt: `y = (x${sgn(-d)})²${e ? sgn(e) : ''}, S(${de(d)}|${de(e)})`,
    steps: [`Hälfte der Zahl vor x: ${de(b)} : 2 = ${de(h2)}`, `Ergänzen: + (${de(h2)})² − (${de(h2)})² → y = x²${coef(b)} + ${de(h2 * h2)} − ${de(h2 * h2)}${sgn(c)}`,
      `Klammer bilden: y = (x${sgn(h2)})² − ${de(h2 * h2)}${sgn(c)}`, `<b>y = (x${sgn(-d)})²${e ? sgn(e) : ''}</b>`, `Scheitelpunkt <b>S(${de(d)}|${de(e)})</b> – Tiefpunkt (a = 1 > 0)`],
    get sol() { return OL(this.steps); } };
}
function tabSelf() {
  const a = pick([1, -1, 2, -2, 0.5]), d = rnd(-3, 3), e = rnd(-4, 4), xs = [d - 2, d - 1, d, d + 1, d + 2], ys = xs.map((x) => a * (x - d) ** 2 + e);
  const fa = a === 1 ? '' : a === -1 ? '−' : de(a), fx = d ? `(x${sgn(-d)})²` : 'x²';
  return { t: 'self', q: `y = ${fa}${fx}${e ? sgn(e) : ''}: Erstelle eine Wertetabelle für x = ${xs.map((x) => de(x)).join('; ')}, gib den Scheitelpunkt an und sag, ob er Hoch- oder Tiefpunkt ist.`,
    solTxt: `S(${de(d)}|${de(e)}), ${a > 0 ? 'Tiefpunkt' : 'Hochpunkt'}`,
    table: xs,
    steps: [`Setze x ein: erst Klammer, dann hoch 2, dann mal ${de(a)}, dann ${e < 0 ? '−' : '+'} ${de(Math.abs(e))}. Beispiel: x = ${de(xs[0])} → ${de(a)} · (${de(xs[0] - d)})² ${e < 0 ? '−' : '+'} ${de(Math.abs(e))} = ${de(ys[0])}`, `Scheitelpunkt ablesen: S(${de(d)}|${de(e)})`, `${a > 0 ? 'a > 0 → Tiefpunkt' : 'a < 0 → Hochpunkt'}`],
    sol: `<b>Lösung</b><table><tr><td>x</td>${xs.map((x) => `<td>${de(x)}</td>`).join('')}</tr><tr><td>y</td>${ys.map((y) => `<td>${de(y)}</td>`).join('')}</tr></table>` +
      OL([`Scheitelpunkt ablesen (Vorzeichen in der Klammer umdrehen): <b>S(${de(d)}|${de(e)})</b>`, `a = ${de(a)} ${a > 0 ? '> 0 → nach oben offen → <b>Tiefpunkt</b>' : '< 0 → nach unten offen → <b>Hochpunkt</b>'}`, `${Math.abs(a) > 1 ? 'gestreckt (schmaler)' : Math.abs(a) < 1 ? 'gestaucht (breiter)' : 'so breit wie die Normalparabel'}`]).replace('<b>Lösung</b>', '') };
}
const sonderSelf = () => { const q = sonder(); return { t: 'self', q: q.q, solTxt: q.ans[0], sol: OL([q.w, `<b>${q.ans[0]}</b>`]), steps: [q.w.split(' → ')[0], q.ans[0]] }; };
const PQ_LEARN = ['<b>Die pq-Formel</b><br>Für Gleichungen der Form <b>x² + px + q = 0</b>:<br><br><b>x = −p/2 ± √((p/2)² − q)</b>',
  '<b>So gehst du vor</b><br>1. <b>Normalform</b>: alles auf eine Seite (= 0), vor x² muss 1 stehen → sonst durch die Zahl teilen.<br>2. <b>p und q ablesen</b> – mit Vorzeichen!<br>3. <b>Einsetzen</b> und das unter der Wurzel ausrechnen (D).<br>4. D > 0: zwei Lösungen · D = 0: eine · D < 0: keine.',
  '<b>Beispiel</b>: 2x² − 4x − 30 = 0<br>1. Durch 2 teilen: x² − 2x − 15 = 0<br>2. p = −2, q = −15<br>3. x = 1 ± √(1 + 15) = 1 ± √16 = 1 ± 4<br>4. <b>x₁ = 5, x₂ = −3</b><br><br>Gleich kommt eine Aufgabe: direkt auf der Schreibfläche mit dem Pencil rechnen, dann „Lösung zeigen“ und ehrlich sagen, ob du es richtig hattest. Falsche kommen am Ende nochmal.'];

const UNITS = [
  { name: 'Selbst rechnen: Klassenarbeit 15.12.', short: 'Selbst rechnen (KA)', color: '#2a6f5e', lessons: [
    { id: 'h-pq', t: 'pq-Formel selbst rechnen', learn: PQ_LEARN, gen: [pqSelf, pqSelf, pqSelf, pqSelf] },
    { id: 'h-sonder', t: 'Ohne pq-Formel lösen', learn: [
      '<b>Manche Gleichungen gehen schneller ohne pq-Formel:</b><br><br><b>x² = 49</b> → Wurzel ziehen: x = ±7 (zwei Lösungen!)<br><b>2x² − 18 = 0</b> → durch 2 teilen, x² = 9 → x = ±3',
      '<b>Kein q (keine Zahl ohne x)</b>: x ausklammern.<br>x² − 7x = 0 → x · (x − 7) = 0 → <b>x = 0</b> oder <b>x = 7</b><br>(Ein Produkt ist 0, wenn ein Faktor 0 ist.)',
      '<b>Klammer hoch 2</b>: Wurzel ziehen.<br>(x − 2)² = 9 → x − 2 = ±3 → <b>x = 5</b> oder <b>x = −1</b><br><br>Jetzt selbst rechnen, Lösung zeigen, selbst bewerten.'],
      gen: [sonderSelf, sonderSelf, sonderSelf] },
    { id: 'h-qe', t: 'Quadratische Ergänzung selbst rechnen', learn: [
      '<b>Ziel:</b> aus y = x² + bx + c wird die Scheitelpunktform <b>y = (x − d)² + e</b> mit Scheitel <b>S(d|e)</b>.',
      '<b>Beispiel</b>: y = x² + 6x + 5<br>1. Hälfte von 6 ist 3 → ergänzen: + 3² − 3²<br>2. y = x² + 6x + 9 − 9 + 5<br>3. Klammer: y = (x + 3)² − 4<br>4. <b>S(−3|−4)</b> – Vorzeichen in der Klammer umdrehen!'],
      gen: [ergSelf, ergSelf, ergSelf] },
    { id: 'h-tab', t: 'Wertetabelle & Scheitelpunkt', learn: [
      '<b>y = a(x − d)² + e</b>: Scheitel <b>S(d|e)</b>. a > 0 → nach oben offen → <b>Tiefpunkt</b>; a < 0 → <b>Hochpunkt</b>.',
      '<b>Wertetabelle</b>: x einsetzen – erst Klammer, dann hoch 2, dann mal a, dann + e. Links und rechts vom Scheitel kommen die gleichen y-Werte raus (symmetrisch).'],
      gen: [tabSelf, tabSelf, tabSelf] },
    { id: 'h-mix', t: 'Alles gemischt', learn: ['<b>Alles gemischt</b> – wie in der Arbeit. Rechne jede Aufgabe direkt auf der Schreibfläche, dann Lösung zeigen und ehrlich bewerten. Falsche kommen am Ende nochmal.'],
      gen: [pqSelf, pqSelf, ergSelf, tabSelf, sonderSelf] },
  ] },
  { name: 'Klassenarbeit: Quadratische Funktionen', short: 'KA Parabeln', color: '#7a4fd0', lessons: [
    { id: 'ka-punkt', t: 'Punkt auf der Normalparabel?', learn: [
      'Normalparabel: <b>y = x²</b>. Scheitel <b>S(0|0)</b>, nach oben geöffnet, symmetrisch zur y-Achse. Wertetabelle: (±1|1), (±2|4), (±3|9).',
      'Liegt <b>P(a|b)</b> drauf? <b>x-Wert einsetzen</b>: Ist <b>a² = b</b>, liegt P auf der Parabel, sonst nicht.',
      'Achtung bei Minus: (−3)² = <b>+9</b>. Ein Punkt mit <b>negativem y</b> liegt nie auf y = x².'],
      qs: [
        { q: 'Liegt P(3|9) auf y = x²?', a: ['ja', 'nein'], w: '3² = 9.' },
        { q: 'Liegt P(−2|−4) auf y = x²?', a: ['nein', 'ja'], w: '(−2)² = 4, nicht −4.' },
        { q: 'Scheitelpunkt der Normalparabel?', a: ['S(0|0)', 'S(1|1)', 'S(0|1)'], w: 'Tiefster Punkt im Ursprung.' }],
      gen: [() => { const a = nz(-6, 6), on = Math.random() < 0.5, b = on ? a * a : a * a + pick([-3, -1, 1, 2, 5]) * (Math.random() < 0.5 ? 1 : -1) || a * a + 1;
        return { q: `Liegt P(${de(a)}|${de(b)}) auf der Normalparabel y = x²?`, a: b === a * a ? ['ja', 'nein'] : ['nein', 'ja'], w: `(${de(a)})² = ${a * a}${b === a * a ? ' ✓' : ' ≠ ' + de(b)}.` }; },
        () => { const a = nz(-9, 9); return T(`P(${de(a)}|y) liegt auf y = x². Wie groß ist y?`, a * a, `y = (${de(a)})² = ${a * a}.`); }] },
    { id: 'ka-tab', t: 'Wertetabelle', learn: [
      'Für eine Wertetabelle setzt du nacheinander x-Werte ein, z. B. <b>−3 bis 3</b>, und rechnest y aus.',
      'Bei <b>y = a·(x − d)² + e</b>: erst die <b>Klammer</b>, dann <b>hoch 2</b>, dann <b>mal a</b>, dann <b>+ e</b>.',
      'Tipp: Die Werte sind <b>symmetrisch</b> um den Scheitel – links und rechts vom Scheitel kommt dasselbe y heraus.'],
      qs: [
        { q: 'y = x² + 1. Was ist y bei x = 2?', a: ['5', '3', '9'], w: '2² + 1 = 5.' },
        { q: 'y = 2x². Was ist y bei x = −3?', a: ['18', '−18', '36'], w: '(−3)² = 9, mal 2 = 18.' }],
      gen: [() => { const a = pick([1, 1, 2, -1, 0.5]), d = rnd(-3, 3), e = rnd(-4, 4), x = rnd(-4, 4);
        const fa = a === 1 ? '' : a === -1 ? '−' : de(a) + '·', fx = d ? `(x ${d > 0 ? '−' : '+'} ${Math.abs(d)})²` : 'x²';
        return T(`y = ${fa}${fx}${e ? sgn(e) : ''}. Wie groß ist y bei x = ${de(x)}?`, Math.round((a * (x - d) ** 2 + e) * 100) / 100, `y = ${de(a)} · (${de(x - d)})²${e ? sgn(e) : ''} = ${de(a * (x - d) ** 2 + e)}.`); }] },
    { id: 'ka-zuord', t: 'Graph und Gleichung zuordnen', learn: [
      '<b>y = a·(x − d)² + e</b>: Scheitel <b>S(d|e)</b>. a > 0: nach <b>oben</b> offen, a < 0: nach <b>unten</b>.',
      '|a| > 1: <b>gestreckt</b> (schmaler). 0 < |a| < 1: <b>gestaucht</b> (breiter). a = 1: Normalparabel.',
      'Vorgehen: 1. Scheitel ablesen. 2. Öffnung prüfen. 3. Vom Scheitel <b>1 nach rechts</b>: so viele Kästchen hoch/runter = <b>a</b>.'],
      qs: [
        { q: 'Parabel nach unten offen, Scheitel S(0|2), Form wie Normalparabel. Gleichung?', a: ['y = −x² + 2', 'y = x² + 2', 'y = −(x − 2)²'], w: 'a = −1, e = 2.' },
        { q: 'Welche Parabel ist schmaler als die Normalparabel?', a: ['y = 3x²', 'y = 0,5x²', 'y = x² + 3'], w: '|a| > 1 → gestreckt.' },
        { q: 'Vom Scheitel 1 nach rechts geht es 2 Kästchen hoch. a = ?', a: ['2', '1', '0,5'], w: 'Das ist der Streckfaktor.' }],
      gen: [() => { const d = nz(-4, 4), e = rnd(-4, 4), a = pick([1, -1, 2, -2, 0.5]);
        const eq = (A, D, E) => `y = ${A === 1 ? '' : A === -1 ? '−' : de(A)}(x ${D > 0 ? '−' : '+'} ${Math.abs(D)})²${E ? sgn(E) : ''}`;
        const desc = `Scheitel S(${de(d)}|${de(e)}), ${a > 0 ? 'nach oben' : 'nach unten'} offen, ${Math.abs(a) === 1 ? 'Form der Normalparabel' : Math.abs(a) > 1 ? 'schmaler (gestreckt, |a| = 2)' : 'breiter (gestaucht, |a| = 0,5)'}`;
        return { q: `${desc}. Welche Gleichung passt?`, a: opts(eq(a, d, e), [eq(a, -d, e), eq(-a, d, e), eq(a, e || 1, d)]), w: `S(${de(d)}|${de(e)}) → (x ${d > 0 ? '−' : '+'} ${Math.abs(d)})²${e ? sgn(e) : ''}, a = ${de(a)}.` }; }] },
    { id: 'ka-qe', t: 'Quadratische Ergänzung', learn: [
      'Ziel: <b>x² + bx + c</b> in die <b>Scheitelpunktform</b> (x − d)² + e bringen.',
      'Rezept: 1. <b>Hälfte von b</b> nehmen, quadrieren: (b/2)². 2. Diese Zahl <b>addieren und wieder abziehen</b>. 3. Binomische Formel: x² + bx + (b/2)² = <b>(x + b/2)²</b>. 4. Rest zusammenrechnen.',
      'Beispiel: x² + 6x + 5 = x² + 6x <b>+ 9 − 9</b> + 5 = <b>(x + 3)² − 4</b> → S(−3|−4).',
      'Steht vor x² eine Zahl a, <b>erst a ausklammern</b> (nur aus den x-Teilen).'],
      qs: [
        { q: 'x² + 4x + 1: Welche Zahl ergänzt man?', a: ['4', '2', '16'], w: '(4/2)² = 4.' },
        { q: 'x² − 8x + 10 = ?', a: ['(x − 4)² − 6', '(x − 8)² + 10', '(x + 4)² − 6'], w: '(8/2)² = 16, 10 − 16 = −6.' },
        { q: 'Scheitel von y = x² + 6x + 5?', a: ['S(−3|−4)', 'S(3|−4)', 'S(−3|5)'], w: '(x + 3)² − 4.' }],
      gen: [() => { const h = nz(-5, 5), b = 2 * h, c = rnd(-8, 12), e = c - h * h;
        const sp = (H, E) => `(x ${H > 0 ? '+' : '−'} ${Math.abs(H)})²${E ? sgn(E) : ''}`;
        return { q: `Schreibe in Scheitelpunktform: y = x²${coef(b)}${c ? sgn(c) : ''}`, a: opts(sp(h, e), [sp(-h, e), sp(h, c), sp(h, c + h * h)]), w: `(${de(b)}/2)² = ${h * h}: x²${coef(b)} + ${h * h} − ${h * h}${c ? sgn(c) : ''} = ${sp(h, e)}.` }; },
        () => { const h = nz(-5, 5), c = rnd(-8, 12), e = c - h * h; return T(`y = x²${coef(2 * h)}${c ? sgn(c) : ''}. Wie groß ist die y-Koordinate des Scheitels?`, e, `(x ${h > 0 ? '+' : '−'} ${Math.abs(h)})²${sgn(e)} → e = ${de(e)}.`); }] },
    { id: 'ka-zeich', t: 'Zeichnerisch lösen', learn: [
      '<b>x² + px + q = 0 zeichnerisch</b>: Die Lösungen sind die <b>Nullstellen</b> – wo die Parabel die <b>x-Achse schneidet</b>.',
      'Oder umstellen: <b>x² = −px − q</b>. Normalparabel und Gerade zeichnen. Die <b>x-Werte der Schnittpunkte</b> sind die Lösungen.',
      '2 Schnittpunkte = 2 Lösungen · Berühren = 1 Lösung · kein Schnittpunkt = keine Lösung. Zeichnerisch ist es oft nur <b>ungefähr</b> genau.'],
      qs: [
        { q: 'Was sind die Lösungen zeichnerisch?', a: ['x-Werte der Schnittpunkte', 'y-Werte der Schnittpunkte', 'der Scheitelpunkt'], w: 'Nur die x-Werte.' },
        { q: 'Parabel berührt die x-Achse nur im Scheitel. Wie viele Lösungen?', a: ['eine', 'zwei', 'keine'], w: 'Berühren = 1 Lösung.' },
        { q: 'Scheitel S(0|3), nach oben offen. Nullstellen?', a: ['keine', 'zwei', 'eine'], w: 'Die Parabel liegt ganz über der x-Achse.' }],
      gen: [() => { const d = rnd(-4, 4), e = pick([-9, -4, -1, 0, 1, 4]), up = Math.random() < 0.7;
        const n = e === 0 ? 'eine' : (up ? e < 0 : e > 0) ? 'zwei' : 'keine';
        return { q: `Parabel mit Scheitel S(${de(d)}|${de(e)}), nach ${up ? 'oben' : 'unten'} offen. Wie viele Nullstellen?`, a: opts(n, ['zwei', 'eine', 'keine'].filter((x) => x !== n)), w: e === 0 ? 'Scheitel auf der x-Achse.' : n === 'zwei' ? 'Sie läuft von der anderen Seite durch die x-Achse.' : 'Sie läuft von der x-Achse weg.' }; }] },
    { id: 'ka-pq', t: 'pq-Formel rechnen', learn: [
      '<b>x² + px + q = 0</b> → <b>x₁,₂ = −p/2 ± √((p/2)² − q)</b>',
      'Schritte: 1. Normalform (vor x² eine 1, rechts 0). 2. <b>p und q mit Vorzeichen</b> ablesen. 3. Einsetzen. 4. Erst Wurzel, dann einmal <b>+</b> und einmal <b>−</b>.',
      'Beispiel: x² − 2x − 8 = 0 → p = −2, q = −8. x = 1 ± √(1 + 8) = 1 ± 3 → <b>x₁ = 4, x₂ = −2</b>.',
      'Probe: Lösung einsetzen, es muss 0 herauskommen.'],
      qs: [
        { q: 'x² − 6x + 5 = 0. Was ist p?', a: ['−6', '6', '5'], w: 'Vorzeichen gehört dazu.' },
        { q: 'x² + 4x − 12 = 0. Was ist q?', a: ['−12', '12', '4'], w: 'Vorzeichen gehört dazu.' },
        { q: '3x² + 12x − 15 = 0. Was zuerst?', a: ['durch 3 teilen', 'pq-Formel sofort', 'Wurzel ziehen'], w: 'Vor x² muss 1 stehen.' }],
      gen: [() => { const r1 = rnd(-8, 8); let r2 = rnd(-8, 8); if (r2 === r1) r2 = r1 + 3; const p = -(r1 + r2), q = r1 * r2;
        return T(`Löse x²${p ? coef(p) : ''}${q ? sgn(q) : ''} = 0. Gib die GRÖSSERE Lösung an.`, Math.max(r1, r2), `x = ${de(-p / 2)} ± √(${de((p / 2) ** 2)} ${q < 0 ? '+ ' + -q : '− ' + q}) = ${de(-p / 2)} ± ${de(Math.abs(r1 - r2) / 2)} → x₁ = ${de(Math.max(r1, r2))}, x₂ = ${de(Math.min(r1, r2))}.`); },
        () => { const r1 = rnd(-8, 8); let r2 = rnd(-8, 8); if (r2 === r1) r2 = r1 - 2; const p = -(r1 + r2), q = r1 * r2;
        return T(`Löse x²${p ? coef(p) : ''}${q ? sgn(q) : ''} = 0. Gib die KLEINERE Lösung an.`, Math.min(r1, r2), `x = ${de(-p / 2)} ± ${de(Math.abs(r1 - r2) / 2)} → x₁ = ${de(Math.max(r1, r2))}, x₂ = ${de(Math.min(r1, r2))}.`); },
        () => { const k = pick([2, 3]), r1 = rnd(-5, 5); let r2 = rnd(-5, 5); if (r2 === r1) r2 = r1 + 1; const p = -(r1 + r2), q = r1 * r2;
        return T(`Löse ${k}x²${p ? coef(k * p) : ''}${q ? sgn(k * q) : ''} = 0. Gib die GRÖSSERE Lösung an.`, Math.max(r1, r2), `Erst durch ${k} teilen: x²${p ? coef(p) : ''}${q ? sgn(q) : ''} = 0 → x₁ = ${de(Math.max(r1, r2))}, x₂ = ${de(Math.min(r1, r2))}.`); },
        pqFull, pqFull, pqP, pqQ, pqD, pqWert] },
    { id: 'ka-anz', t: 'Wie viele Lösungen? (Diskriminante)', learn: [
      '<b>D = (p/2)² − q</b> (das unter der Wurzel).',
      '<b>D > 0</b>: zwei Lösungen · <b>D = 0</b>: eine Lösung · <b>D < 0</b>: keine Lösung.',
      'Sonderfälle ohne pq-Formel: <b>x² = 16</b> → x = ±4. <b>x² + 5x = 0</b> → x ausklammern: x(x + 5) = 0 → x = 0 oder x = −5.'],
      qs: [
        { q: 'x² + 2x + 5 = 0: Wie viele Lösungen?', a: ['keine', 'eine', 'zwei'], w: 'D = 1 − 5 = −4 < 0.' },
        { q: 'x² − 6x + 9 = 0: Wie viele Lösungen?', a: ['eine', 'zwei', 'keine'], w: 'D = 9 − 9 = 0.' },
        { q: 'x² − 7x = 0. Lösungen?', a: ['x = 0 und x = 7', 'x = 7', 'x = 0 und x = −7'], w: 'x(x − 7) = 0.' }],
      gen: [() => { const h = nz(-5, 5), p = 2 * h, q = h * h + pick([-9, -4, -1, 0, 0, 2, 5]), D = h * h - q, n = D > 0 ? 'zwei' : D === 0 ? 'eine' : 'keine';
        return { q: `x²${coef(p)}${q ? sgn(q) : ''} = 0: Wie viele Lösungen?`, a: opts(n, ['zwei', 'eine', 'keine'].filter((x) => x !== n)), w: `D = (${de(p)}/2)² − ${q < 0 ? '(' + q + ')' : q} = ${D}.` }; },
        () => { const r = rnd(2, 12); return T(`x² = ${r * r}. Gib die positive Lösung an.`, r, `x = ±√${r * r} = ±${r}.`); }, sonder, sonder] },
  ] },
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
  typeHint: 'Nur das Ergebnis eintippen – Komma oder Punkt ist egal, „x = 4“ geht auch.',
  // Schnell-Wiederholung für die KA: pq-Formel immer wieder, jedes Mal neue Zahlen
  extra: async () => {
    const ka = UNITS.find((u) => u.short === 'KA Parabeln').lessons, pqL = ka.find((l) => l.id === 'ka-pq'), K = `ka-pq:g${pqL.gen.indexOf(pqFull)}`;
    const full = () => ({ ...pqFull(), k: K });
    const kaQ = () => { const ls = ka.filter((l) => l.gen && l.gen.length), l = pick(ls), gi = rnd(0, l.gen.length - 1); const q = l.gen[gi](); q.k = `${l.id}:g${gi}`; return q; };
    const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return { train: [
      { id: 't-pqdrill', t: '★ pq-Formel Drill (Schritt für Schritt)', color: '#7a4fd0', learn: ['<b>pq-Formel:</b> x² + px + q = 0 → <b>x = −p/2 ± √((p/2)² − q)</b><br><br>1. Normalform: alles auf eine Seite, durch die Zahl vor x² teilen.<br>2. p und q ablesen – <b>mit Vorzeichen</b>.<br>3. D = (p/2)² − q: D > 0 zwei, D = 0 eine, D < 0 keine Lösung.<br>4. x₁ und x₂ ausrechnen.<br><br>Hier: 4 Gleichungen Schritt für Schritt, dann 4 am Stück. Danach „Nochmal“ – immer neue Zahlen.'],
        pick: () => [...pqChain(K), ...pqChain(K), ...pqChain(K), ...pqChain(K), full(), full(), full(), full()] },
      { id: 't-pqschnell', t: '★ pq-Formel Schnellrunde (15)', color: '#5b3bb0', learn: ['15 Gleichungen, nur die Lösungen eintippen, z. B. „4; −2“. Keine Lösung: „keine“. Danach „Nochmal“ für neue Zahlen.'],
        pick: () => Array.from({ length: 15 }, full) },
      { id: 't-kamix', t: 'KA-Mix: alles zur Arbeit (20)', color: '#3b2a7a', learn: ['20 Aufgaben quer durch die Klassenarbeit: Punktprobe, Wertetabelle, Graphen, Scheitelpunkt, quadratische Ergänzung, zeichnerisch, rechnerisch und viel pq-Formel.'],
        pick: () => mix([...Array.from({ length: 8 }, full), ...Array.from({ length: 4 }, () => ({ ...sonder(), k: `ka-anz:g${ka.find((l) => l.id === 'ka-anz').gen.indexOf(sonder)}` })), ...Array.from({ length: 8 }, kaQ)]) },
    ] };
  } };
export function openMathCourse() { return openCourse(MATHE); }
