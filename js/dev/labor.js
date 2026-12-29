// Labor der Dev-Schule: eigenen Code untersuchen. Schritte, Compiler-Labor (Wörter, Baum, Zwischencode), Code-Reviewer, Vergleich zweier Lösungen.
//   Die Arbeit macht tools/csharp/Labor.cs über laborCsharp(); Startseite und gelöste Aufgaben (schule.js) rufen hier an.
import { h, icon, sheet } from '../ui.js';
import { laborCsharp, stopCsharp } from '../csharp.js';
import { editor, schritte, zeilen, laufen } from './aufgaben.js';

const START = 'int summe = 0;\nfor (int i = 1; i <= 3; i++)\n{\n    summe += i;\n}\nConsole.WriteLine(summe);\n';
const VERGLEICH = ['string s = "";\nfor (int i = 0; i < 500; i++)\n{\n    s += "x";\n}\nConsole.WriteLine(s.Length);', 'var sb = new System.Text.StringBuilder();\nfor (int i = 0; i < 500; i++)\n{\n    sb.Append("x");\n}\nConsole.WriteLine(sb.Length);'];
const warte = (t) => h('p.csload', { text: t });
const hoppla = (r) => h('div.dvtest.schlecht', null, icon('close'), h('span', null, h('b', { text: r.zeile ? `Zeile ${r.zeile}: Da passt noch etwas nicht` : 'Das geht gerade nicht' }), h('small', { text: r.text || r.fehler || '' })));
const LADEN = 'C# arbeitet … (beim ersten Mal wird es geladen, ca. 27 MB)';

// ---------- Schritte ----------
export async function schrittAnsicht(ziel, code, eingaben = []) {
  ziel.replaceChildren(warte(LADEN)); const r = await laborCsharp('Schritte', code, 20000, eingaben); if (!ziel.isConnected) return;
  if (r.art !== 'ok') { ziel.replaceChildren(hoppla(r)); return; }
  if (r.schritte.length < 2) { ziel.replaceChildren(h('p.calm', { text: 'Dieses Programm hat keine Schritte, die man einzeln zeigen kann.' })); return; }
  ziel.replaceChildren(...[r.absturz ? h('div.dvtest.schlecht', null, icon('close'), h('span', null, h('b', { text: `Absturz: ${r.absturz}` }), h('small', { text: 'Geh ans Ende: Die letzte Zeile hat ihn ausgelöst.' }))) : null, r.voll ? h('p.calm', { text: `Zu sehen sind die ersten ${r.schritte.length} Schritte.` }) : null, schritte(code, r.schritte, r.aus)].filter(Boolean));
}
// ---------- Code-Reviewer ----------
const GEWICHT = ['', 'Kleinigkeit', 'Verbessern', 'Wichtig'];
export async function durchsehen(ziel, code) {
  ziel.replaceChildren(warte('Dein Code wird durchgesehen …')); const r = await laborCsharp('Durchsehen', code); if (!ziel.isConnected) return;
  if (!Array.isArray(r)) { ziel.replaceChildren(hoppla(r)); return; }
  const zs = code.split('\n'); r.sort((a, b) => b[3] - a[3] || a[0] - b[0]);
  ziel.replaceChildren(r.length ? h('div.lbfunde', null, ...r.map(([z, bereich, t, g]) => h('div.lbfund.g' + g, null, h('div', null, h('b', { text: bereich }), h('small', { text: `Zeile ${z}` }), h('em', { text: GEWICHT[g] })), h('p', { text: t }), zs[z - 1]?.trim() ? h('code', { text: zs[z - 1].trim() }) : null)))
    : h('div.dvtest.gut', null, icon('check'), h('span', null, h('b', { text: 'Nichts gefunden' }), h('small', { text: 'Keine der festen Regeln hat angeschlagen.' }))),
  h('p.calm', { text: 'Der Reviewer prüft feste Regeln: Namen, Aufbau, Tempo, Sicherheit. Ob dein Programm das Richtige tut, prüft er nicht.' }));
}
// ---------- Compiler-Labor ----------
async function zerlegen(ziel, code, was) {
  ziel.replaceChildren(warte(LADEN)); const r = await laborCsharp('Zerlegen', code); if (!ziel.isConnected) return;
  if (!r.woerter) { ziel.replaceChildren(hoppla(r)); return; }
  const art = (a) => a.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[^a-z]/g, '');
  if (was === 'woerter') {
    const arten = [...new Set(r.woerter.map((w) => w[0]))];
    ziel.replaceChildren(h('p.calm', { text: `Schritt 1: Der Lexer zerlegt deinen Text in ${r.woerter.length} Wörter (Tokens).` }), h('div.lbarten', null, ...arten.map((a) => h('span.lbw.' + art(a), { text: a }))), h('div.lbwoerter', null, ...r.woerter.map(([a, t]) => h('span.lbw.' + art(a), { title: a, text: t }))));
  } else if (was === 'baum') ziel.replaceChildren(h('p.calm', { text: 'Schritt 2: Der Parser baut daraus einen Baum. Was weiter eingerückt ist, steckt in dem darüber.' }), h('div.lbbaum', null, ...r.baum.map(([t, a, x]) => h('div', { style: { paddingLeft: `${t * 15}px` } }, h('b', { text: a }), x ? h('code', { text: x }) : null))));
  else if (r.fehler || !r.il?.length) ziel.replaceChildren(hoppla({ text: r.fehler || 'Erst wenn das Programm ohne Fehler ist, entsteht Zwischencode.' }));
  else ziel.replaceChildren(h('p.calm', { text: 'Schritt 3: Der Compiler schreibt Zwischencode (IL). Den übersetzt .NET beim Starten in Befehle für deinen Prozessor.' }), ...r.il.map(([m, bs], i) => h('details.lbil', { open: i === 0 }, h('summary', null, h('b', { text: m }), h('small', { text: `${bs.length} Befehle` })), h('div', null, ...bs.map(([s, b, w]) => h('div', null, h('i', { text: s }), h('b', { text: b }), h('span', { text: (w || '').replace(/\bKonsole\./g, 'Console.') })))))));
}
// ---------- Zwei Lösungen vergleichen ----------
// Beide laufen erst einmal normal (Ausgabe vergleichen), dann so oft hintereinander, bis die Zeit genau genug ist. Ausgaben zählen dabei nicht mit.
export function vergleichsProgramm(a, b) {
  const kopf = ['using System.Diagnostics;', 'var __echt = Console.Out;', 'void __A()', '{'], mitte = ['}', 'void __B()', '{'];
  const ende = `}
(string, string) __Aus(Action f) { var w = new System.IO.StringWriter(); Console.SetOut(w); try { f(); return (w.ToString(), ""); } catch (Exception e) { return (w.ToString(), e.GetType().Name); } finally { Console.SetOut(__echt); } }
(double, double) __Messen(Action f)
{
    Console.SetOut(System.IO.TextWriter.Null);
    try
    {
        int n = 1; var u = new Stopwatch();
        while (true)
        {
            long v = GC.GetAllocatedBytesForCurrentThread(); u.Restart();
            for (int i = 0; i < n; i++) f();
            u.Stop(); long s = GC.GetAllocatedBytesForCurrentThread() - v;
            if (u.ElapsedMilliseconds > 250 || n > 2000000) return (u.Elapsed.TotalMilliseconds / n, (double)s / n);
            n = u.ElapsedMilliseconds < 5 ? n * 10 : n * 3;
        }
    }
    finally { Console.SetOut(__echt); }
}
var (__a, __fa) = __Aus(__A); var (__b, __fb) = __Aus(__B);
Console.WriteLine("@@" + System.Text.Json.JsonSerializer.Serialize(new[] { __a, __fa, __b, __fb }));
if (__fa == "" && __fb == "") { __Messen(__A); __Messen(__B); var (__t1, __s1) = __Messen(__A); var (__t2, __s2) = __Messen(__B); Console.WriteLine("@@" + System.Text.Json.JsonSerializer.Serialize(new[] { __t1, __s1, __t2, __s2 })); }`;
  return { code: [...kopf, a, ...mitte, b, ende].join('\n'), abA: kopf.length, abB: kopf.length + a.split('\n').length + mitte.length };
}
const zeitText = (ms) => (ms >= 1 ? `${ms.toFixed(2)} ms` : ms >= 0.001 ? `${(ms * 1000).toFixed(1)} µs` : `${(ms * 1e6).toFixed(0)} ns`).replace('.', ',');
const speicherText = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${(b / 1024).toFixed(1)} KB` : `${Math.round(b)} Byte`).replace('.', ',');
export async function vergleichen(ziel, a, b, namen = ['Lösung A', 'Lösung B']) {
  ziel.replaceChildren(warte('Beide laufen jetzt sehr oft hintereinander …')); const p = vergleichsProgramm(a, b), stellen = [], r = await laufen(p.code, [], null, null, 25000, (z) => stellen.push(z)); if (!ziel.isConnected) return null;
  const [x, m] = r.aus.split('\n').filter((z) => z.startsWith('@@')).map((z) => JSON.parse(z.slice(2)));
  if (!x) { const z = stellen[0], wo = z > p.abB ? `${namen[1]}, Zeile ${z - p.abB}` : z ? `${namen[0]}, Zeile ${Math.max(1, z - p.abA)}` : ''; ziel.replaceChildren(hoppla({ text: r.zeit ? 'Eine der beiden Lösungen hört nicht auf.' : `${wo ? wo + ': ' : ''}${r.fehler[0] || 'Das Programm läuft nicht.'}` })); return null; }
  if (!m) { ziel.replaceChildren(hoppla({ text: `${x[1] ? `${namen[0]} stürzt ab: ${x[1]}. ` : ''}${x[3] ? `${namen[1]} stürzt ab: ${x[3]}.` : ''}` })); return null; }
  const balken = (titel, w1, w2, f, satz) => { const max = Math.max(w1, w2) || 1, [k, g] = w1 <= w2 ? [w1, w2] : [w2, w1], [gut, viel] = w1 <= w2 ? namen : [namen[1], namen[0]], q = k > 0 ? g / k : 0;
    return h('div.lbmess', null, h('h4', { text: titel }), ...[[namen[0], w1], [namen[1], w2]].map(([n, w]) => h('div', null, h('span', { text: n }), h('div.lbbalken', null, h('i' + (w === k ? '.gut' : ''), { style: { width: `${Math.max(1.5, (w / max) * 100)}%` } })), h('b', { text: f(w) }))), h('p', { text: g === 0 || (q && q < 1.15) ? 'Kaum ein Unterschied.' : q ? satz(gut, viel, `${q >= 10 ? Math.round(q) : q.toFixed(1).replace('.', ',')}-mal`) : `${gut} braucht gar keinen neuen Speicher.` })); };
  ziel.replaceChildren(x[0] === x[2] ? h('div.dvtest.gut', null, icon('check'), h('span', { text: 'Beide geben dasselbe aus.' })) : h('div.dvtest.schlecht', null, icon('close'), h('span', null, h('b', { text: 'Die Ausgaben sind verschieden.' }), h('small', { text: 'Dann ist der Vergleich nicht ganz fair.' }))), balken('Zeit pro Durchlauf', m[0], m[2], zeitText, (g, v, q) => `${g} ist ${q} so schnell.`), balken('Neuer Speicher pro Durchlauf', m[1], m[3], speicherText, (g, v, q) => `${v} braucht ${q} so viel Speicher.`),
    h('p.calm', { text: 'Gemessen hier im Browser. Am PC ist alles deutlich schneller, und die Abstände können anders ausfallen.' })); return m;
}
// ---------- Seite ----------
const WAS = [['schritte', 'Schritt für Schritt', 'Sieh zu, wie sich deine Variablen ändern.'], ['durchsehen', 'Code-Reviewer', 'Lass deinen Code nach festen Regeln durchsehen.'], ['woerter', 'Wörter', 'So liest der Compiler deinen Text.'], ['baum', 'Baum', 'So versteht er den Aufbau.'], ['il', 'Zwischencode', 'Das kommt am Ende heraus.'], ['vergleich', 'Vergleich', 'Welche von zwei Lösungen ist schneller und sparsamer?']];
export function oeffneLabor({ code = null, was = 'schritte', zu = null } = {}) {
  let text = code || START; const paar = VERGLEICH.slice();
  const reiter = h('div.lbreiter', { role: 'group', 'aria-label': 'Werkzeug' }), body = h('div.dvinnen'), el = h('section.dvlauf.lblabor', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Labor' }, h('div.dvrkopf', null, h('button.icbtn', { 'aria-label': 'Schließen', on: { click: raus } }, icon('close')), h('b.lbtitel', { text: 'Labor' })), reiter, h('div.dvrbody', null, body));
  const taste = (e) => { if (e.key === 'Escape' && !document.querySelector('.dlgscrim')) raus(); }; addEventListener('keydown', taste);
  function raus() { stopCsharp(); el.remove(); removeEventListener('keydown', taste); if (!document.querySelector('.dvlauf, .studio')) document.body.classList.remove('dvoffen'); zu?.(); }
  function zeig() {
    stopCsharp(); reiter.replaceChildren(...WAS.map(([w, t]) => h('button' + (w === was ? '.on' : ''), { 'aria-pressed': String(w === was), text: t, on: { click: () => { was = w; zeig(); } } })));
    reiter.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const ziel = h('div.lbziel', { 'aria-live': 'polite' }), info = h('p.calm', { text: WAS.find((w) => w[0] === was)[2] });
    if (was === 'vergleich') {
      const [e1, e2] = paar.map((c) => editor(c, { ohneStart: true })); [e1, e2].forEach((e, i) => { e.ta.setAttribute('aria-label', `Lösung ${'AB'[i]}`); e.ta.addEventListener('input', () => { paar[i] = e.ta.value; }); });
      body.replaceChildren(info, h('div.lbpaar', null, h('div', null, h('h4', { text: 'Lösung A' }), e1.el), h('div', null, h('h4', { text: 'Lösung B' }), e2.el)), h('button.btn.primary', { on: { click: () => { paar[0] = e1.ta.value; paar[1] = e2.ta.value; vergleichen(ziel, ...paar); } } }, icon('clock'), h('span', { text: 'Gegeneinander antreten' })), h('p.calm', { text: 'Schreib nur die Befehle hinein, ohne eigene Klassen. Methoden gehen.' }), ziel); return;
    }
    const ed = editor(text, { ohneStart: true }); const merk = () => { text = ed.ta.value; }; ed.ta.addEventListener('input', merk);
    const los = () => { merk(); if (was === 'schritte') schrittAnsicht(ziel, text); else if (was === 'durchsehen') durchsehen(ziel, text); else zerlegen(ziel, text, was); };
    body.replaceChildren(info, ed.el, h('button.btn.primary', { on: { click: los } }, icon(was === 'durchsehen' ? 'search' : 'play'), h('span', { text: was === 'durchsehen' ? 'Durchsehen' : was === 'schritte' ? 'Schritte zeigen' : 'Zerlegen' })), ziel);
    if (code) { code = null; los(); }
  }
  document.body.append(el); document.body.classList.add('dvoffen'); zeig();
}
// Aus einer gelösten Aufgabe heraus: eigene Lösung ansehen, durchsehen, mit der Musterlösung vergleichen
export const zeigSchritte = (code, eingaben) => sheet('Dein Code Schritt für Schritt', (b) => { const z = h('div'); b.append(z); setTimeout(() => schrittAnsicht(z, code, eingaben)); }, { wide: true }).then(stopCsharp);
export const zeigReview = (code) => sheet('Code-Reviewer', (b) => { const z = h('div'); b.append(z, h('details', null, h('summary', { text: 'Dein Code' }), zeilen(code))); setTimeout(() => durchsehen(z, code)); }, { wide: true }).then(stopCsharp);
