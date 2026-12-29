// Dev-Schule: Bausteine der Oberfläche – Text, Code mit Farben, Schritt-Ansicht, Editor und die Aufgaben-Arten.
import { h, icon } from '../ui.js';
import { vergleiche, ausCode } from './fehler.js';
import { fragen } from './varianten.js';
import { WIRKUNG, pruefeWenn, unterschied, bildFragen, wertGleich } from './verstehen.js';
import { speicherbild } from './speicher.js';
import { runCsharp, stopCsharp, csharpBereit } from '../csharp.js';

// ---------- Text: **fett** und `code` ----------
export function text(s) {
  return String(s).split('\n').map((z) => h('p', null, ...inline(z)));
}
export function inline(z) {
  return z.split(/(`[^`]+`|\*\*.+?\*\*)/).filter(Boolean).map((t) => {
    if (t[0] === '`') return h('code', { text: t.slice(1, -1) });
    if (t.startsWith('**')) return h('b', null, ...inline(t.slice(2, -2)));
    return t.replace(/\\\*/g, '*');
  });
}

// ---------- Code mit Farben ----------
const TOK = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(\$?"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])+')|\b(\d[\d_.]*[mfdL]?)\b|\b(using|namespace|class|struct|record|enum|interface|abstract|virtual|override|sealed|static|const|readonly|public|private|protected|internal|void|int|string|double|float|decimal|bool|char|long|object|dynamic|var|new|this|base|null|true|false|if|else|switch|case|default|when|while|do|for|foreach|in|is|as|and|or|not|break|continue|return|yield|try|catch|finally|throw|lock|async|await|out|ref|params|get|set|init|value|with|where|event|operator|checked|unchecked|typeof)\b|\b([A-Z]\w*)\b/g;
export function farbig(code) {
  const out = []; let i = 0;
  for (const m of code.matchAll(TOK)) {
    if (m.index > i) out.push(code.slice(i, m.index));
    out.push(h('span.dvf-' + (m[1] ? 'k' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'w' : 't'), { text: m[0] })); i = m.index + m[0].length;
  }
  if (i < code.length) out.push(code.slice(i));
  return out;
}
// Zeilen einzeln, damit man sie markieren oder antippen kann. markiert = Index oder -1
export function zeilen(code, { tippen = null } = {}) {
  const box = h('div.dvcode' + (tippen ? '.dvtap' : ''), { role: tippen ? 'group' : null });
  code.split('\n').forEach((z, i) => box.append(h(tippen ? 'button.dvz' : 'div.dvz', { on: tippen ? { click: () => tippen(i) } : {} }, h('i', { text: i + 1 }), h('span', null, ...(z ? farbig(z) : [' '])))));
  return box;
}

// ---------- Schritt für Schritt ----------
// spur: [[zeile, [[name, wert]…], Länge der Ausgabe], …] – die Zeile läuft als Nächstes; 0 = fertig
export function schritte(code, spur, aus) {
  let n = 0;
  const c = zeilen(code), info = h('p.dvsinfo', { 'aria-live': 'polite' }), vars = h('div.dvvars'), out = h('pre.dvout'), zahl = h('span.dvszahl');
  const zur = h('button.btn', { on: { click: () => geh(n - 1) } }, icon('left'), h('span', { text: 'Zurück' })), wei = h('button.btn.primary', { on: { click: () => geh(n + 1) } }, h('span', { text: 'Weiter' }), icon('right'));
  const wo = (z) => (z ? `Zeile ${z}` : 'Ende'), hatBild = !!spur[0]?.[3], mem = h('div.dvmem', { hidden: true }), links = h('div', null, h('h4', { text: 'Variablen' }), vars); let alsBild = false;
  const um = hatBild ? h('div.dvum', { role: 'group', 'aria-label': 'Ansicht' }, ...[['Variablen', false], ['Speicherbild', true]].map(([t, b]) => h('button' + (b ? '' : '.on'), { 'aria-pressed': String(b), text: t, on: { click: (e) => { alsBild = b; for (const k of um.children) { k.classList.toggle('on', k === e.currentTarget); k.setAttribute('aria-pressed', String(k === e.currentTarget)); } geh(n); } } }))) : null;
  function geh(k) {
    n = Math.max(0, Math.min(spur.length - 1, k));
    const [z, v, l] = spur[n], alt = n ? spur[n - 1] : null, vor = new Map(alt ? alt[1] : []);
    [...c.children].forEach((e, i) => { e.classList.toggle('jetzt', i === z - 1); e.classList.toggle('eben', !!alt && i === alt[0] - 1 && i !== z - 1); });
    const neu = alt ? aus.slice(alt[2], l) : '', anders = v.filter(([a, w]) => a !== 'this' && vor.get(a) !== w);
    const satz = [];
    if (!alt) satz.push(`Das Programm startet bei Zeile ${z}.`);
    else {
      satz.push(`Zeile ${alt[0]} ist gelaufen.`);
      for (const [a, w] of anders) satz.push(vor.has(a) ? `${a} ist jetzt ${w}.` : `${a} gibt es jetzt mit dem Wert ${w}.`);
      if (neu) satz.push(neu.trim() ? `Ausgegeben: ${neu.trim().replace(/\n/g, ' ⏎ ')}` : 'Eine neue Zeile beginnt.');
      const weg = alt[1].filter(([a]) => a !== 'this' && !v.some((x) => x[0] === a));
      if (weg.length && z) satz.push(`${weg.map((x) => x[0]).join(', ')} gibt es hier nicht (mehr).`);
      satz.push(z ? `Als Nächstes: ${wo(z)}.` : n === spur.length - 1 ? 'Das Programm ist fertig.' : '');
    }
    info.textContent = satz.filter(Boolean).join(' ');
    vars.replaceChildren(...(v.length ? v.map(([a, w]) => h('div.dvvar' + (alt && vor.get(a) !== w ? '.neu' : ''), null, h('b', { text: a === 'this' ? 'dieses Objekt' : a }), h('span', { text: w }))) : [h('small', { text: 'Noch keine Variablen' })]));
    mem.hidden = !alsBild; links.hidden = alsBild; reihe.classList.toggle('eins', alsBild); if (alsBild) mem.replaceChildren(speicherbild(spur[n][3], { vor: alt?.[3] || null }));
    out.textContent = aus.slice(0, l) || ' ';
    zahl.textContent = `${n + 1} von ${spur.length}`; zur.disabled = n === 0; wei.disabled = n === spur.length - 1;
  }
  const reihe = h('div.dvsreihe', null, links, h('div', null, h('h4', { text: 'Ausgabe bis hier' }), out));
  const el = h('div.dvschritte', null, c, info, um, mem, reihe, h('div.dvsknopf', null, zur, zahl, wei));
  geh(0);
  return el;
}

// ---------- Code in einer Erklärung: Ergebnis, Schritte, selbst ausprobieren ----------
export function beispiel(code, aus, spur) {
  const unten = h('div.dvbunten'), knopf = (t, ic, fn) => h('button.btn.small', { on: { click: (e) => { for (const b of leiste.children) b.classList.toggle('on', b === e.currentTarget); fn(); } } }, icon(ic), h('span', { text: t }));
  const haupt = zeilen(code), leiste = h('div.dvbleiste', null,
    aus != null ? knopf('Ausgabe', 'play', () => { haupt.hidden = false; unten.replaceChildren(h('pre.dvout', { text: aus || '(keine Ausgabe)' })); }) : null,
    spur ? knopf('Schritt für Schritt', 'list', () => { haupt.hidden = true; unten.replaceChildren(schritte(code, spur, aus)); }) : null,
    knopf('Selbst ändern', 'edit', () => { haupt.hidden = true; unten.replaceChildren(editor(code).el); }));
  return h('div.dvbeispiel', null, haupt, leiste, unten);
}

// ---------- Editor ----------
const KOPF = ['⇥', '( )', '[ ]', '{ }', '" "', ';', '=', '<', '>', '+', '-', '*', '/', '%', '!', '&&', '||', '=>', '$', '_', '.', ','];
export function editor(start, { ohneStart = false } = {}) {
  const ta = h('textarea.dvedit', { spellcheck: false, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', wrap: 'off', 'aria-label': 'Dein Code' });
  ta.value = start; ta.rows = Math.max(6, Math.min(18, start.split('\n').length + 2));
  const ein = (t, back = 0) => { ta.focus(); ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, 'end'); if (back) ta.setSelectionRange(ta.selectionEnd - back, ta.selectionEnd - back); hoch(); };
  const hoch = () => { ta.rows = Math.max(6, Math.min(22, ta.value.split('\n').length + 1)); };
  // iPad und iPhone tippen „schöne“ Zeichen: im Code müssen es die einfachen sein
  const EINFACH = { '„': '"', '“': '"', '”': '"', '‚': "'", '‘': "'", '’': "'", '—': '--', '–': '--', '…': '...' };
  ta.addEventListener('input', (e) => {
    if (/^insert(Text|ReplacementText)$/.test(e.inputType || '')) { const p = ta.selectionStart, c = EINFACH[ta.value[p - 1]]; if (c) ta.setRangeText(c, p - 1, p, 'end'); }
    hoch();
  });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); ein('    '); }
    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
      const v = ta.value, s = ta.selectionStart, z = v.slice(v.lastIndexOf('\n', s - 1) + 1, s);
      e.preventDefault(); const tief = z.match(/^\s*/)[0];
      if (/\{\s*$/.test(z) && v[s] === '}') { ein('\n' + tief + '    \n' + tief, tief.length + 1); } else ein('\n' + tief + (/\{\s*$/.test(z) ? '    ' : ''));
    }
    if (e.key === '}' && /(^|\n)( {4,})$/.test(ta.value.slice(0, ta.selectionStart))) { e.preventDefault(); ta.setSelectionRange(ta.selectionStart - 4, ta.selectionEnd); ein('}'); }
  });
  const tasten = h('div.cdkeys', null, ...KOPF.map((k) => h('button.key', { text: k, 'aria-label': k === '⇥' ? 'Einrücken' : k, on: { pointerdown: (e) => { e.preventDefault(); k === '⇥' ? ein('    ') : k.includes(' ') ? ein(k.replace(' ', ''), 1) : ein(k); } } })));
  const out = h('div.dvkons', { hidden: true });
  const zeile = (n, sp = 1) => { const zs = ta.value.split('\n'), p = zs.slice(0, n - 1).reduce((a, x) => a + x.length + 1, 0) + Math.min(sp - 1, (zs[n - 1] || '').length); ta.focus(); ta.setSelectionRange(p, p); };
  const los = h('button.btn.small', { on: { click: () => (los.dataset.an ? stopCsharp() : freiLaufen()) } }, icon('play'), h('span', { text: 'Starten' }));
  async function freiLaufen() {
    out.hidden = false; out.textContent = ''; los.dataset.an = '1'; los.lastChild.textContent = 'Stopp';
    await laufen(ta.value, null, out, zeile);
    delete los.dataset.an; los.lastChild.textContent = 'Starten';
  }
  const el = h('div.dveditor', null, tasten, ta, ohneStart ? null : h('div.dvbleiste', null, los, h('button.btn.small', { on: { click: () => { ta.value = start; hoch(); } } }, icon('restore'), h('span', { text: 'Von vorn' }))), out);
  return { el, ta, out, zeile };
}

// Programm laufen lassen. eingaben = null: es wird gefragt. Ergebnis: { aus, fehler: [Text], ok, zeit }
export function laufen(code, eingaben, ziel, zeile, zeitlimit = 0, stelle = null) {
  return new Promise((fertig) => {
    let aus = '', ok = true, uhr = null, zeit = false, lade = null; const fehler = [];
    const anf = () => { if (zeitlimit && !uhr) uhr = setTimeout(() => { zeit = true; ok = false; stopCsharp(); }, zeitlimit); };
    const pre = ziel ? h('pre.dvout') : null; if (pre) ziel.append(pre);
    if (csharpBereit()) anf();
    runCsharp(code, {
      aus: (t, k) => { if (/^cs/.test(k)) aus += t; else if (k === 'err') { ok = false; fehler.push(t.trim()); } if (pre) { pre.append(h('span.' + (k || 'cs7'), { text: t })); pre.scrollTop = pre.scrollHeight; } },
      leeren: () => { aus = ''; if (pre) pre.textContent = ''; },
      laden: (n, von) => {
        if (n === null) { lade?.remove(); lade = null; anf(); return; }
        if (!ziel) return;
        if (!lade) { lade = h('p.csload'); ziel.prepend(lade); }
        lade.textContent = von ? `C# wird geladen … ${n} von ${von} Teilen` : 'C# wird geladen (nur beim ersten Mal, ca. 27 MB) …';
      },
      stelle: (z, sp, k) => { if (k === 'err') stelle?.(z); if (pre && z) pre.append(h('button.csline.' + k, { text: 'Zeile ' + z, on: { click: () => zeile?.(z, sp) } }), ' '); },
      frage: () => new Promise((los) => {
        const f = h('input.field.ioin', { type: 'text', autocomplete: 'off', autocapitalize: 'off', placeholder: 'Eingabe, dann Enter' });
        const weg = () => { r.remove(); pre?.append(h('span.in', { text: f.value + '\n' })); los(f.value); };
        const r = h('div.iorow', null, f, h('button.btn.primary', { text: 'OK', on: { click: weg } }));
        f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); weg(); } });
        ziel?.append(r); setTimeout(() => f.focus(), 30);
      }),
    }, eingaben).then(() => { clearTimeout(uhr); lade?.remove(); fertig({ aus, fehler, ok, zeit }); });
  });
}

// ---------- Aufgaben ----------
const mischen = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const glatt = (s) => String(s).replace(/\r/g, '').split('\n').map((z) => z.trimEnd()).join('\n').replace(/\n+$/, '');
const eng = (s) => s.replace(/[„“”]/g, '"').replace(/[‚‘’]/g, "'").replace(/\s+/g, ' ').trim();
export const TITEL = { wahl: 'Wähle aus', ausgabe: 'Lies den Code', luecke: 'Füll die Lücke', ordnen: 'Sortiere', fehler: 'Finde den Fehler', code: 'Programmiere', puzzle: 'Code-Puzzle', werte: 'Sei der Computer', detektiv: 'Fehler-Detektiv', wenn: 'Was wäre, wenn?', bild: 'Speicherbild', zuordnen: 'Begriffs-Duell', begruenden: 'Begründe deine Wahl', widerlegen: 'Begründe deine Wahl', kombi: 'Neue Aufgabe', blind: 'Blind Coding', rueck: 'Rückwärts', kopf: 'Aus dem Kopf', mein: 'Erklär deinen Code' };
export const selbstWeiter = (q) => q.a === 'werte' || q.a === 'bild';   // prüft Schritt für Schritt selbst, ohne den Knopf unten
export const istCode = (q) => q.a === 'code' || q.a === 'detektiv';   // wird mit dem Compiler getestet, beliebig viele Versuche

// Jede Aufgabe: { el, pruefen() → { ok, loesung? } | null (noch nichts gewählt), sperren(), zeigen() }. bereit(b) schaltet den Prüfen-Knopf.
export function aufgabe(q, { hilfe = true, bereit = () => {}, weiter = () => {}, pruefung = false } = {}) {
  const kopf = h('div.dvfrage', null, ...text(q.f));
  const F = { wahl, ausgabe, luecke, ordnen, fehler, code, puzzle, werte, detektiv: code, wenn, bild, zuordnen, begruenden, widerlegen }[q.a](q, { hilfe, bereit, weiter, pruefung });
  return { ...F, el: h('div.dvaufgabe', null, kopf, F.el) };
}
function wahl(q, { bereit }) {
  let sel = -1; const m = mischen(q.o.map((t, i) => ({ t, i })));
  const kn = m.map((o, n) => h('button.dvopt', { 'aria-pressed': 'false', on: { click: () => { sel = n; kn.forEach((k, j) => { k.classList.toggle('on', j === n); k.setAttribute('aria-pressed', j === n); }); bereit(true); } } }, h('span', null, ...inline(o.t))));
  return { el: h('div', null, q.c ? zeilen(q.c) : null, h('div.dvopts', null, ...kn)),
    pruefen: () => ({ ok: m[sel].i === 0, wahl: m[sel].i, grund: q.u?.[m[sel].i - 1] }),
    sperren: (ok) => kn.forEach((k, j) => { k.disabled = true; if (m[j].i === 0) k.classList.add('gut'); else if (j === sel) k.classList.add('schlecht'); }) };
}
// „Erklär deinen Code“ zeigt, um welche Zeile es geht
const markiert = (q, tippen) => { const c = zeilen(q.c, { tippen }); if (q.mark != null) c.children[q.mark]?.classList.add('jetzt'); return c; };
function ausgabe(q, { bereit, weiter }) {
  const viele = [q.x, q.falle || '', ...(q.g || []).map((g) => g[0])].some((x) => x.includes('\n'));   // auch wenn nur eine falsche Antwort mehrere Zeilen hätte: Das Feld soll nichts verraten
  const f = h(viele ? 'textarea.field.dvein' : 'input.field.dvein', { rows: viele ? 3 : null, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, placeholder: q.platz || (viele ? 'Ausgabe, jede Zeile neu' : 'Das steht auf dem Bildschirm'), 'aria-label': 'Deine Antwort' });
  f.addEventListener('input', () => bereit(!!f.value.trim()));
  if (!viele) f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && f.value.trim()) { e.preventDefault(); weiter(); } });
  // Anführungszeichen, Leerzeichen am Rand und True/true sind keine echten Fehler; der Unterschied wird aber gezeigt
  const locker = (s) => eng(glatt(s).replace(/\n/g, ' ⏎ ')).replace(/^(true|false)$/i, (x) => x[0].toUpperCase() + x.slice(1).toLowerCase());
  return { el: h('div', null, markiert(q), f), fokus: () => f.focus(),
    pruefen: () => { const a = locker(f.value), b = locker(q.x); const ok = a === b, wie = (s) => locker(s).replace(/(\d)\.(?=\d)/g, '$1,') === a.replace(/(\d)\.(?=\d)/g, '$1,');
      return { ok, genau: glatt(f.value) === q.x, loesung: q.x, arten: ok ? [] : vergleiche(q.x, f.value, q.c, q.w), ein: glatt(f.value), falle: !ok && q.falle != null && wie(q.falle), wenn: ok ? null : q.g?.find((g) => wie(g[0])) }; },
    sperren: (ok) => { f.disabled = true; f.classList.add(ok ? 'gut' : 'schlecht'); } };
}
function luecke(q, { hilfe, bereit, weiter }) {
  const [v, n] = q.c, pre = h('pre.dvcode.dvfrei');
  const richtig = (s) => q.x.some((x) => eng(x) === eng(s) || eng(x).replace(/ /g, '') === eng(s).replace(/ /g, ''));
  if (hilfe) {
    let sel = null; const loch = h('span.dvloch', { text: '      ' });
    const kn = mischen([q.x[0], ...(q.d || [])]).map((t) => h('button.dvopt.dvchip', { on: { click: () => { sel = t; loch.textContent = t; loch.classList.add('voll'); kn.forEach((k) => k.classList.toggle('on', k.dataset.t === t)); bereit(true); } }, 'data-t': t }, h('code', { text: t })));
    pre.append(...farbig(v), loch, ...farbig(n));
    return { el: h('div', null, pre, h('div.dvchips', null, ...kn)), pruefen: () => ({ ok: richtig(sel), loesung: q.x[0] }),
      sperren: (ok) => { loch.classList.add(ok ? 'gut' : 'schlecht'); kn.forEach((k) => { k.disabled = true; if (richtig(k.dataset.t)) k.classList.add('gut'); }); } };
  }
  const f = h('input.dvlochein', { size: Math.max(5, q.x[0].length + 1), autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, 'aria-label': 'Was fehlt?' });
  f.addEventListener('input', () => { f.size = Math.max(5, f.value.length + 1); bereit(!!f.value.trim()); });
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && f.value.trim()) { e.preventDefault(); weiter(); } });
  pre.append(...farbig(v), f, ...farbig(n));
  return { el: pre, fokus: () => f.focus(), pruefen: () => ({ ok: richtig(f.value), loesung: q.x[0], arten: f.value.trim().toLowerCase() === q.x[0].toLowerCase() ? ['namen'] : null }), sperren: (ok) => { f.disabled = true; f.classList.add(ok ? 'gut' : 'schlecht'); } };
}
function ordnen(q, { bereit }) {
  let da = []; const oben = h('div.dvziel'), unten = h('div.dvquelle'); let m = mischen(q.c);
  if (m.join() === q.c.join()) m = [...m.slice(1), m[0]];
  const teile = m.map((t) => h('button.dvzeile', { on: { click: (e) => { const b = e.currentTarget; if (da.includes(b)) { da = da.filter((x) => x !== b); unten.append(b); } else { da.push(b); oben.append(b); } bereit(da.length === m.length); } } }, h('code', null, ...farbig(t))));
  teile.forEach((t, i) => { t.dataset.t = m[i]; }); unten.append(...teile);
  return { el: h('div', null, h('small.dvtipp', { text: 'Tipp die Zeilen in der richtigen Reihenfolge an. Nochmal tippen legt sie zurück.' }), oben, unten),
    pruefen: () => { const s = da.map((b) => b.dataset.t).join('\n'); return { ok: q.x.some((x) => x.join('\n') === s), loesung: q.c.join('\n') }; },
    sperren: (ok) => { teile.forEach((t) => { t.disabled = true; }); oben.classList.add(ok ? 'gut' : 'schlecht'); } };
}
function fehler(q, { bereit }) {
  let sel = -1;
  const c = markiert(q, (i) => { sel = i; [...c.children].forEach((e, j) => e.classList.toggle('on', j === i)); bereit(true); });
  return { el: h('div', null, h('small.dvtipp', { text: q.tipp || 'Tipp auf die Zeile.' }), c), pruefen: () => ({ ok: sel === q.x, loesung: `Zeile ${q.x + 1}`, meldung: q.n?.[0] }),
    sperren: () => [...c.children].forEach((e, j) => { e.disabled = true; e.classList.remove('on'); if (j === q.x) e.classList.add('gut'); else if (j === sel) e.classList.add('schlecht'); }) };
}
// q.sicht: so viele Tests sieht man vorher, die anderen sind geheim · q.art 'rueck': nur Beispiele, die Regel findet man selbst
// q.hilfeAb: 0 Tipp gleich, Lösung nach 2 Versuchen · 1 nach 1 und 3 · 2 nach 2 und 4 (fabrik.js, hilfe). „Hilfe dazuholen“ geht immer und zählt wie ein Tipp
const zeilig = (l) => l.map((x) => x || '(leer)').join(' ⏎ ');
function code(q, { bereit, pruefung }) {
  const ed = editor(q.s), erg = h('div.dvtests'), mehr = h('div'), geheim = (n) => q.sicht && n >= q.sicht, rueck = q.art === 'rueck'; let versuche = 0;
  const paar = (t, neu) => h('div.dvpaar' + (neu ? '.neu' : ''), null, h('code', { text: zeilig(t.ein) }), icon('right'), h('code', { text: t.aus || '(nichts)' })), tafel = rueck ? h('div.dvregel', null, h('div.dvpaar.kopf', null, h('b', { text: 'Eingabe' }), h('i'), h('b', { text: 'Ausgabe' })), ...q.t.slice(0, q.sicht).map((t) => paar(t))) : null, dazu = new Set();
  const t0 = q.t[0], zeigEin = rueck ? tafel : q.a === 'detektiv' ? h('div.dvauftrag', null, h('small', { text: 'So sollte es sein' }), q.soll.startsWith('Dieses') ? null : h('p', null, ...inline(q.soll)), t0.ein.length ? h('p', null, 'Eingabe zum Beispiel: ', h('code', { text: zeilig(t0.ein) })) : null, h('pre.dvout', { text: t0.aus || '(nichts)' })) : t0.ein.length ? h('div.dvbsp', null, h('div', null, h('h4', { text: 'Eingabe zum Beispiel' }), h('pre.dvout', { text: t0.ein.map((x) => x || '(leere Zeile)').join('\n') })), h('div', null, h('h4', { text: 'Erwartete Ausgabe' }), h('pre.dvout', { text: t0.aus || '(nichts)' }))) : null;
  bereit(true);
  let gezeigt = false, tippAuf = false; const ohne = pruefung || q.ohneTipp, ab = q.hilfeAb || 0;
  const zeigTipp = () => { tippAuf = true; mehr.replaceChildren(h('div.dvhinweis', null, h('b', { text: 'Tipp' }), ...text(q.e))); };
  const tipp = h('button.btn.small.quiet', { hidden: ab > 0, on: { click: zeigTipp } }, icon('bolt'), h('span', { text: 'Tipp' }));
  const loes = h('button.btn.small.quiet', { hidden: true, on: { click: () => { gezeigt = true; mehr.replaceChildren(h('div.dvhinweis', null, h('b', { text: 'So kann man es lösen' }), q.regel ? h('p', null, ...inline(q.regel)) : null, zeilen(q.l), h('p', { text: 'Lies sie Zeile für Zeile. Schreib sie danach selbst, ohne zu kopieren. Es gibt auch andere richtige Wege.' }))); } } }, icon('eye'), h('span', { text: 'Lösung ansehen' }));
  const holen = h('button.btn.small.quiet', { hidden: !ab, on: { click: () => { if (q.start && ed.ta.value.trim() === q.s.trim()) { ed.ta.value = q.start; ed.ta.dispatchEvent(new Event('input')); } holen.hidden = true; tipp.hidden = false; zeigTipp(); } } }, icon('bolt'), h('span', { text: 'Hilfe dazuholen' }));
  const wenig = !ab || ohne ? null : h('p.dvwenig', null, icon('target'), h('span', { text: rueck ? 'Geprüft wird auch mit Eingaben, die du nicht siehst. Passt deine Regel dort nicht, kommt das Beispiel dazu.' : q.art === 'blind' ? 'Nur der Auftrag, sonst nichts. Geprüft wird auch mit geheimen Eingaben.' : `Weniger Hilfe, weil du das schon gezeigt hast.${q.start ? ` Der Editor ist ${q.s ? 'fast ' : ''}leer, schreib alles selbst${/ReadLine/.test(q.l) ? ', auch das Einlesen' : ''}.` : ''} Der Tipp kommt nach ${ab === 1 ? 'dem ersten Versuch' : 'zwei Versuchen'}.` }));
  async function pruefen() {
    erg.replaceChildren(h('p.csload', { text: 'Dein Programm wird getestet …' })); ed.out.hidden = true; ed.out.textContent = '';
    const src = ed.ta.value; versuche++;
    if (!ohne) { if (versuche >= ab && ab) { tipp.hidden = false; holen.hidden = true; } if (versuche >= 2 + ab) loes.hidden = false; }
    const reihen = []; let ok = true, arten = [], codes = [];
    for (const [i, t] of q.t.entries()) {
      const ziel = i ? null : h('div'); if (ziel) erg.append(ziel);
      const r = await laufen(src, t.ein, ziel, ed.zeile, 8000); ziel?.remove();
      if (!erg.isConnected) return { ok: false, offen: true };
      const gut = r.ok && glatt(r.aus) === glatt(t.aus); ok = ok && gut;
      if (gut) { reihen.push(h('div.dvtest.gut', null, icon('check'), h('span', { text: q.t.length > 1 ? `Test ${i + 1} passt${t.name ? `: ${t.name}` : ''}` : 'Die Ausgabe stimmt' }))); continue; }
      const verdeckt = geheim(i) && !rueck, ein = verdeckt ? `Geheimer Test: ${t.name}` : t.ein.length ? `Eingabe: ${zeilig(t.ein)}` : '';
      if (geheim(i) && rueck && !dazu.has(i)) { dazu.add(i); tafel.append(paar(t, true)); }
      arten = r.zeit ? ['schleife'] : r.ok ? vergleiche(t.aus, r.aus, src, q.w) : ausCode(r.fehler, src, q.w);
      codes = r.fehler.flatMap((x) => x.match(/CS\d{4}|\b\w+Exception\b/g) || []);
      const vergleich = () => h('div.dvbsp', null, h('div', null, h('h4', { text: 'Soll' }), h('pre.dvout', { text: t.aus || '(nichts)' })), h('div', null, h('h4', { text: 'Deine Ausgabe' }), h('pre.dvout', { text: r.aus || '(nichts)' })));
      if (r.zeit) reihen.push(h('div.dvtest.schlecht', null, icon('close'), h('span', null, h('b', { text: 'Das Programm hört nicht auf.' }), h('small', { text: 'Wird die Bedingung deiner Schleife irgendwann falsch? ' + ein }))));
      else if (!r.ok) { const k = h('div.dvkons'); reihen.push(h('div.dvtest.schlecht', null, icon('close'), h('span', null, h('b', { text: i ? 'Hier stürzt das Programm ab.' : 'Das Programm läuft noch nicht.' }), ein ? h('small', { text: ein }) : null, k))); await laufen(src, t.ein, k, ed.zeile, 8000); }
      else if (verdeckt) { const zeig = h('button.btn.small', { on: { click: () => { tippAuf = true; zeig.replaceWith(h('small', { text: `Eingabe: ${zeilig(t.ein)}` }), vergleich()); } } }, icon('eye'), h('span', { text: 'Test zeigen (zählt als Hilfe)' })); reihen.push(h('div.dvtest.schlecht', null, icon('close'), h('span', null, h('b', { text: `Geheimer Test: ${t.name}` }), h('small', { text: 'Hier kommt etwas anderes heraus als verlangt. Denk dir so eine Eingabe aus und probier sie mit „Starten“.' }), zeig))); }
      else reihen.push(h('div.dvtest.schlecht', null, icon('close'), h('span', null, h('b', { text: geheim(i) ? 'Deine Regel passt nicht zu diesem neuen Beispiel' : `Test ${i + 1} passt noch nicht` }), ein ? h('small', { text: ein }) : null, vergleich())));
      break;   // ein Problem nach dem anderen
    }
    // Erst muss es laufen, dann zählt, ob der verlangte Weg benutzt wurde
    if (!arten.length || arten[0] !== 'zeichen') for (const [rx, was] of q.r || []) if (!new RegExp(rx).test(src)) { if (ok) arten = q.w.slice(0, 1); ok = false; reihen.push(h('div.dvtest.schlecht', null, icon('close'), h('span', null, ...inline(was)))); }
    erg.replaceChildren(...reihen);
    return { ok, offen: !ok, gezeigt, tipp: tippAuf, versuche, arten, codes, src };
  }
  return { el: h('div', null, zeigEin, wenig, ed.el, erg, ohne ? null : h('div.dvbleiste', null, holen, tipp, loes), mehr), pruefen, stand: () => ({ versuche, tipp: tippAuf, gezeigt }), sperren: () => { ed.ta.readOnly = true; } };
}
// Code-Puzzle: Zeilen in die richtige Reihenfolge bringen, falsche Zeilen bleiben übrig. Andere richtige Reihenfolgen zählen auch, dafür läuft das Programm wirklich.
function puzzle(q, { bereit }) {
  let da = []; const oben = h('div.dvziel.dvpuzzle'), unten = h('div.dvquelle'), m = mischen([...q.c, ...q.d]);
  const zeig = () => { oben.replaceChildren(...da); unten.replaceChildren(...teile.filter((t) => !da.includes(t))); bereit(da.length >= q.c.length); };
  const teile = m.map((t) => { const b = h('button.dvzeile', { on: { click: () => { da = da.includes(b) ? da.filter((x) => x !== b) : [...da, b]; zeig(); } } }, h('code', null, ...farbig(t))); b.dataset.t = t; return b; }); zeig();
  return { el: h('div', null, q.zeig != null ? h('pre.dvout', { text: q.zeig }) : null, h('small.dvtipp', { text: q.d.length ? `Tipp die Zeilen der Reihe nach an. Achtung: ${q.d.length === 1 ? 'Eine Zeile ist' : q.d.length + ' Zeilen sind'} falsch und bleib${q.d.length === 1 ? 't' : 'en'} übrig.` : 'Tipp die Zeilen der Reihe nach an. Nochmal tippen legt sie zurück.' }), oben, unten),
    pruefen: async () => {
      const s = da.map((b) => b.dataset.t), loesung = q.c.join('\n'); if (s.join('\n') === loesung) return { ok: true };
      if (s.length !== q.c.length) return { ok: false, loesung, arten: q.w.slice(0, 1) };
      let ok = true, arten = q.w.slice(0, 1); for (const t of q.t) { const r = await laufen(s.join('\n'), t.ein, null, null, 8000); if (!r.ok || glatt(r.aus) !== glatt(t.aus)) { ok = false; arten = r.zeit ? ['schleife'] : r.ok ? vergleiche(t.aus, r.aus, loesung, q.w) : ausCode(r.fehler, loesung, q.w); break; } }
      if (ok) for (const [rx] of q.r || []) if (!new RegExp(rx).test(s.join('\n'))) ok = false;
      return { ok, loesung, arten: ok ? [] : arten };
    }, sperren: (ok) => { teile.forEach((t) => { t.disabled = true; if (!q.c.includes(t.dataset.t) && da.includes(t)) t.classList.add('schlecht'); }); oben.classList.add(ok ? 'gut' : 'schlecht'); } };
}
// Sei der Computer: Zeile für Zeile, der Lernende trägt jeden neuen Wert selbst ein
function werte(q, { bereit, weiter }) {
  const fr = fragen(q.p), c = zeilen(q.c), tab = h('div.dvvars'), zeile = h('div.dvwfrage'), info = h('p.dvsinfo', { 'aria-live': 'polite' }), out = h('pre.dvout'), punkte = h('div.dvwpunkte', { 'aria-hidden': 'true' }, ...fr.map(() => h('i'))); let n = 0, falsch = 0, feld = null;
  const gleich = (a, b) => { const g = (s) => eng(String(s)).replace(/^"|"$/g, '').replace('.', ',').toLowerCase(); return g(a) === g(b); };
  const zeig = () => {
    const f = fr[n], [schritt] = f || [q.p.length - 1], lief = q.p[schritt - 1][0], stand = f ? q.p[schritt - 1][1].map(([a, w]) => [a, w]) : q.p[schritt][1];
    if (f) for (const g of fr.slice(0, n)) if (g[0] === schritt) { const x = stand.find((s) => s[0] === g[1]); x ? (x[1] = g[2]) : stand.push([g[1], g[2]]); }   // in diesem Schritt schon beantwortet
    [...c.children].forEach((e, i) => { e.classList.toggle('jetzt', !!f && i === lief - 1); }); if (f) c.children[lief - 1]?.scrollIntoView({ block: 'nearest' });
    tab.replaceChildren(...(stand.length ? stand.map(([a, w]) => h('div.dvvar', null, h('b', { text: a }), h('span', { text: w }))) : [h('small', { text: 'Noch keine Variablen' })])); out.textContent = q.x.slice(0, q.p[f ? schritt - 1 : schritt][2]) || ' ';
    if (!f) { zeile.replaceChildren(h('b', { text: falsch ? `Fertig, mit ${falsch} ${falsch === 1 ? 'Fehler' : 'Fehlern'}.` : 'Fertig, alles richtig!' })); info.textContent = `Das Programm gibt aus: ${q.x.replace(/\n/g, ' ⏎ ')}`; bereit(true); weiter(); return; }
    info.textContent = `Zeile ${lief} läuft jetzt.`; feld = h('input.field.dvein', { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, 'aria-label': `Wert von ${f[1]}` }); const ok = h('button.btn.primary', { on: { click: pruef } }, h('span', { text: 'OK' }));
    feld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); pruef(); } }); zeile.replaceChildren(h('label', null, 'Danach ist ', h('code', { text: f[1] }), ' ='), feld, ok); if (n || matchMedia('(hover: hover)').matches) feld.focus({ preventScroll: true });
  };
  function pruef() { if (!feld.value.trim()) return; const f = fr[n], ok = gleich(feld.value, f[2]); punkte.children[n].className = ok ? 'gut' : 'schlecht'; if (!ok) { falsch++; const w = feld.value; n++; zeig(); info.textContent = `Nicht ganz: ${f[1]} ist ${f[2]}, nicht ${w}. ` + info.textContent; info.classList.add('fast'); return; } info.classList.remove('fast'); n++; zeig(); }
  zeig();
  return { el: h('div', null, info, c, zeile, punkte, h('div.dvsreihe', null, h('div', null, h('h4', { text: 'Variablen bis hier' }), tab), h('div', null, h('h4', { text: 'Ausgabe bis hier' }), out))), fokus: () => feld?.focus({ preventScroll: true }), pruefen: () => ({ ok: falsch === 0, arten: falsch ? q.w.slice(0, 1) : [] }), sperren() {} };
}

// ---------- Verstehen (Rechnung: verstehen.js) ----------
// Was wäre, wenn: eine Zeile wird geändert, vorhersagen, was dann passiert
function wenn(q, { bereit, weiter }) {
  let sel = null; const c = zeilen(q.c), alt = q.c.split('\n')[q.z], stueck = (x, y) => { const [a, b, d] = unterschied(x, y); return [...farbig(a), b ? h('mark', null, ...farbig(b)) : null, ...farbig(d)].filter(Boolean); }; c.children[q.z].classList.add('wegz'); c.children[q.z].lastChild.replaceChildren(...stueck(q.neu, alt)); c.children[q.z].after(h('div.dvz.neuz', null, h('i', { text: q.z + 1 }), h('span', null, ...stueck(alt, q.neu)))); c.classList.add('umbruch');
  const f = h('textarea.field.dvein', { rows: q.vorher.includes('\n') || q.aus?.includes('\n') ? 3 : 1, hidden: true, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, placeholder: 'Das kommt jetzt heraus', 'aria-label': 'Neue Ausgabe' }), geht = () => bereit(!!sel && (sel !== 'x' || !!f.value.trim())); f.addEventListener('input', geht);
  const kn = Object.entries(WIRKUNG).map(([w, t]) => h('button.dvopt', { 'aria-pressed': 'false', 'data-w': w, on: { click: () => { sel = w; kn.forEach((k) => { k.classList.toggle('on', k.dataset.w === w); k.setAttribute('aria-pressed', String(k.dataset.w === w)); }); f.hidden = w !== 'x'; if (w === 'x') f.focus({ preventScroll: true }); geht(); } } }, h('span', { text: t })));
  return { el: h('div', null, c, h('div.dvvorher', null, q.ein.length ? h('p', null, 'Eingegeben wird: ', h('code', { text: q.ein.map((x) => x || '(leer)').join(' ⏎ ') })) : null, h('p', { text: 'Vorher kam heraus:' }), h('pre.dvout', { text: q.vorher || '(nichts)' })), h('div.dvopts.dvwenn', null, kn[0], f, ...kn.slice(1))),
    pruefen: () => ({ ...pruefeWenn(q, sel, f.value), arten: q.w.slice(0, 1) }), sperren: (ok) => { f.disabled = true; f.classList.add(ok ? 'gut' : 'schlecht'); kn.forEach((k) => { k.disabled = true; if (k.dataset.w === q.wirkung) k.classList.add('gut'); else if (k.dataset.w === sel) k.classList.add('schlecht'); }); } };
}
// Begriffs-Duell: jeden Fall einer der beiden Seiten zuordnen
function zuordnen(q, { bereit }) {
  const w = new Map(), reihen = mischen(q.faelle).map((x) => { const kn = [['a', q.A], ['b', q.B]].map(([s, t]) => h('button', { 'aria-pressed': 'false', 'data-s': s, on: { click: () => { w.set(x, s); kn.forEach((k) => { k.classList.toggle('on', k.dataset.s === s); k.setAttribute('aria-pressed', String(k.dataset.s === s)); }); bereit(w.size === q.faelle.length); } } }, h('span', { text: t })));
    return { x, kn, el: h('div.dvfall', null, h('p', null, ...inline(x[1])), h('div', { role: 'group' }, ...kn)) }; });
  const falsch = () => reihen.filter((r) => w.get(r.x) !== r.x[0]).length;
  return { el: h('div.dvfaelle', null, ...reihen.map((r) => r.el)), pruefen: () => ({ ok: falsch() === 0, falsch: falsch(), von: q.faelle.length, arten: q.w.slice(0, 1) }),
    sperren: () => reihen.forEach((r) => { const ok = w.get(r.x) === r.x[0]; r.el.classList.add(ok ? 'gut' : 'schlecht'); r.kn.forEach((k) => { k.disabled = true; if (k.dataset.s === r.x[0]) k.classList.add('gut'); else if (!ok) k.classList.add('schlecht'); }); if (!ok) r.el.append(h('small', null, ...inline(r.x[2]))); }) };
}
// Speicherbild: vor jedem wichtigen Schritt sagen, was im Speicher passiert
function bild(q, { bereit, weiter }) {
  const fr = bildFragen(q.p), c = zeilen(q.c), mem = h('div.dvmem'), feld = h('div.dvwfrage.dvbfrage'), info = h('p.dvsinfo', { 'aria-live': 'polite' }), punkte = h('div.dvwpunkte', { 'aria-hidden': 'true' }, ...fr.map(() => h('i'))); let n = 0, falsch = 0, fokus = null;
  const obj = (nr, b) => { const o = b[1].find((x) => x[0] === nr); return `Objekt ${nr}${o ? ` (${o[1]})` : ''}`; }, platz = (f, typ) => (/^\d+$/.test(f) ? `Platz ${f}` : /^"/.test(f) ? `Eintrag ${f}` : `\`${f}\``);
  const wo = (f, b) => { const t = f.teil ? ` das Feld \`${f.teil}\` von` : ''; return f.wo == null ? `${t} \`${f.name}\`` : `${t} ${platz(f.name)} von ${obj(f.wo, b)}`; };
  const antwort = (f, b) => (f.k === 'weg' ? `${obj(f.x, b)} ist nicht mehr erreichbar` : f.k === 'pfeil' ? (f.x === 'neu' ? 'auf ein neues Objekt' : f.x === 'null' ? 'nirgendwohin, also `null`' : `auf ${obj(f.x, b)}`) : `\`${f.x}\``);
  function zeig() {
    const f = fr[n]; if (!f) { c.querySelectorAll('.jetzt').forEach((e) => e.classList.remove('jetzt')); mem.replaceChildren(speicherbild(q.p.at(-1)[3])); feld.replaceChildren(h('b', { text: falsch ? `Fertig, mit ${falsch} ${falsch === 1 ? 'Fehler' : 'Fehlern'}.` : 'Fertig, alles richtig!' })); info.textContent = `Das Programm gibt aus: ${q.x.replace(/\n/g, ' ⏎ ')}`; bereit(true); weiter(); return; }
    const b = q.p[f.i - 1][3], sag = (w) => pruef(f, b, w); [...c.children].forEach((e, i) => e.classList.toggle('jetzt', i === f.zeile - 1)); info.classList.remove('fast', 'passt'); info.textContent = n ? `So sieht es vor Zeile ${f.zeile} aus.` : `Zeile ${f.zeile} läuft gleich. So sieht der Speicher davor aus:`;
    mem.replaceChildren(speicherbild(b, { tippen: f.k === 'weg' ? sag : null })); fokus = null;
    const satz = f.k === 'weg' ? `Zeile ${f.zeile} läuft. Welches Objekt erreicht danach niemand mehr?` : f.k === 'pfeil' ? `Zeile ${f.zeile} läuft. Wohin zeigt danach${wo(f, b)}?` : `Zeile ${f.zeile} läuft. Welchen Wert hat danach${wo(f, b)}?`, kopf = h('p', null, ...inline(satz));
    if (f.k === 'wert') { const e = h('input.field.dvein', { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, 'aria-label': 'Wert' }), los = () => e.value.trim() && sag(e.value); e.addEventListener('keydown', (x) => { if (x.key === 'Enter') { x.preventDefault(); x.stopPropagation(); los(); } }); feld.replaceChildren(kopf, e, h('button.btn.primary', { on: { click: los } }, h('span', { text: 'OK' }))); fokus = e; if (n || matchMedia('(hover: hover)').matches) e.focus({ preventScroll: true }); }
    else feld.replaceChildren(kopf, h('div.dvbwahl', null, ...b[1].map((o) => h('button.dvopt', { 'data-w': o[0], on: { click: () => sag(o[0]) } }, h('span', { text: obj(o[0], b) }))), ...(f.k === 'pfeil' ? [h('button.dvopt', { 'data-w': 'neu', on: { click: () => sag('neu') } }, h('span', { text: 'Auf ein neues Objekt' })), h('button.dvopt', { 'data-w': 'null', on: { click: () => sag('null') } }, h('span', { text: 'Nirgendwohin (null)' }))] : [])));
  }
  function pruef(f, b, w) {
    const ok = f.k === 'wert' ? wertGleich(w, f.x) : w === f.x; punkte.children[n].className = ok ? 'gut' : 'schlecht'; if (!ok) falsch++; const nach = q.p[f.i][3];
    info.replaceChildren(...inline(ok ? 'Genau. So sieht es jetzt aus:' : `Nicht ganz. Richtig ist: ${antwort(f, f.k === 'pfeil' && f.x !== 'neu' ? nach : b)}. So sieht es jetzt aus:`)); info.classList.add(ok ? 'passt' : 'fast'); mem.replaceChildren(speicherbild(nach, { vor: b }));
    const k = h('button.btn.primary', { on: { click: () => { n++; zeig(); } } }, h('span', { text: n === fr.length - 1 ? 'Zum Ergebnis' : 'Weiter' }), icon('right')); feld.replaceChildren(k); k.focus({ preventScroll: true });
  }
  zeig();
  return { el: h('div', null, c, info, mem, feld, punkte), fokus: () => fokus?.focus({ preventScroll: true }), pruefen: () => ({ ok: falsch === 0, falsch, von: fr.length, arten: falsch ? q.w.slice(0, 1) : [] }), sperren() {} };
}

// ---------- Begründen: erst entscheiden, dann sagen, warum ----------
function entscheide(q, danach) {
  let sel = -1; const m = mischen(q.o.map((t, i) => ({ t, i }))), info = h('div', { 'aria-live': 'polite' });
  const fest = h('button.btn.primary', { disabled: true, on: { click: () => { fest.remove(); kn.forEach((k, j) => { k.disabled = true; if (m[j].i === 0) k.classList.add('gut'); else if (j === sel) k.classList.add('schlecht'); }); const w = m[sel].i; danach(w, info); } } }, h('span', { text: 'Dafür entscheide ich mich' }));
  const kn = m.map((o, n) => h('button.dvopt', { 'aria-pressed': 'false', on: { click: () => { sel = n; kn.forEach((k, j) => { k.classList.toggle('on', j === n); k.setAttribute('aria-pressed', String(j === n)); }); fest.disabled = false; } } }, h('span', null, ...inline(o.t))));
  return { el: h('div', null, q.c ? zeilen(q.c) : null, h('div.dvopts', null, ...kn), h('div.dvbleiste', null, fest), info), wahl: () => (sel < 0 ? -1 : m[sel].i) };
}
// Zwei gute Gründe von vier. Die anderen klingen gut, stimmen aber nicht oder tragen die Wahl nicht
function begruenden(q, { bereit }) {
  let an = []; const g = mischen(q.g), kn = g.map((x) => { const k = h('button.dvopt', { 'aria-pressed': 'false', on: { click: () => { an = an.includes(k) ? an.filter((y) => y !== k) : [...an, k].slice(-2); kn.forEach((y) => { y.classList.toggle('on', an.includes(y)); y.setAttribute('aria-pressed', String(an.includes(y))); }); bereit(an.length === 2); } } }, h('span', null, ...inline(x[1]))); return k; });
  const E = entscheide(q, (w, info) => { info.replaceChildren(h('div.dvwarumf', null, h('p', null, ...inline(w ? `Nicht die beste Wahl. ${q.u[w - 1]}` : 'Gute Wahl.')), h('h3', null, 'Welche zwei Gründe sprechen wirklich für „', ...inline(q.o[0]), '“?')), h('div.dvopts', null, ...kn)); info.scrollIntoView({ block: 'nearest' }); });
  return { el: E.el, pruefen: () => ({ ok: E.wahl() === 0 && an.every((k) => g[kn.indexOf(k)][0]), arten: q.w.slice(0, 1), wahlOk: E.wahl() === 0 }),
    sperren: () => kn.forEach((k, i) => { k.disabled = true; if (g[i][0]) k.classList.add('gut'); else { if (an.includes(k)) k.classList.add('schlecht'); k.firstChild.append(h('small', null, ...inline(g[i][2]))); } }) };
}
// Richtig ankreuzen reicht nicht: zu jeder falschen Antwort den passenden Einwand finden
function widerlegen(q, { bereit }) {
  const w = new Map(), reihen = [1, 2].map((i) => { const kn = q.gruende.map((g) => h('button.dvopt', { 'aria-pressed': 'false', on: { click: () => { w.set(i, g); kn.forEach((k, j) => { k.classList.toggle('on', q.gruende[j] === g); k.setAttribute('aria-pressed', String(q.gruende[j] === g)); }); bereit(w.size === 2); } } }, h('span', null, ...inline(g)))); return { i, kn, el: h('div.dvwarumf', null, h('h3', null, 'Warum nicht „', ...inline(q.o[i]), '“?'), h('div.dvopts.eng', null, ...kn)) }; });
  const E = entscheide(q, (x, info) => { info.replaceChildren(h('div.dvwarumf', null, h('p', null, ...inline(x ? `Richtig wäre „${q.o[0]}“ gewesen.` : 'Stimmt. Jetzt die anderen beiden.'))), ...reihen.map((r) => r.el)); info.scrollIntoView({ block: 'nearest' }); });
  return { el: E.el, pruefen: () => ({ ok: E.wahl() === 0 && reihen.every((r) => w.get(r.i) === q.u[r.i - 1]), arten: q.w.slice(0, 1), wahlOk: E.wahl() === 0 }),
    sperren: () => reihen.forEach((r) => r.kn.forEach((k, j) => { k.disabled = true; if (q.gruende[j] === q.u[r.i - 1]) k.classList.add('gut'); else if (k.classList.contains('on')) k.classList.add('schlecht'); })) };
}
