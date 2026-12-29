// Spicker für die C#-Sandbox (js/code.js): alle Regeln aus der Dev-Schule, die man schon gelernt hat.
//   Nur im freien Editor, nie in Aufgaben oder Tests. Die Muster kommen aus tools/dev/inhalt/spick.txt (vom Compiler geprüft) → l.r in kurs.json
import * as db from '../db.js';
import { h, icon, toast } from '../ui.js';
import { farbig, inline } from './aufgaben.js';
import { ARTEN, ausCode } from './fehler.js';

let kurs = null, el = null;
// Woran man im Code erkennt, welche Regel gerade passt
const ZEICHEN = [['for', /\bfor\s*\(/], ['foreach', /\bforeach\b/], ['while', /\bwhile\b|\bdo\b/], ['break', /\b(break|continue)\b/], ['if', /\bif\b/], ['elseif', /\belse\b/], ['logik', /&&|\|\|/], ['switch', /\bswitch\b/], ['pattern', /\bis\b|\bwhen\b/],
  ['tryparse', /TryParse/], ['parse', /\.Parse\(/], ['readline', /ReadLine/], ['interpol', /\$"/], ['zufall', /Random/], ['grid', /\[,|GetLength/], ['list', /List</], ['dict', /Dictionary</], ['array', /\w\[\]|\w\[/], ['stackqueue', /Stack<|Queue<|HashSet</],
  ['split', /\.(Split|Join)\(/], ['stringm', /\.(Trim|Replace|Substring|ToUpper|ToLower|IndexOf)\(/], ['sbuilder', /StringBuilder/], ['datum', /DateTime|TimeSpan/], ['cast', /\((int|double)\)|Math\./], ['teilen', /[%/](?!\/)/], ['linq2', /\.(OrderBy|GroupBy|Any|All|First|Sum)/], ['linq1', /\.(Where|Select)\(/], ['lambda', /=>|Func<|Action/],
  ['events', /\bevent\b/], ['abstrakt', /\babstract\b/], ['poly', /\b(virtual|override)\b/], ['interface', /\binterface\b/], ['erben', /class \w+[^{]*:/], ['props', /\bget\b|\bset\b/], ['static', /\bstatic\b/], ['klasse', /\bclass\b|\bnew\b/], ['enum', /\benum\b/], ['struct', /\b(struct|record)\b/], ['generics', /<T>/], ['null', /\bnull\b|\?\./],
  ['trycatch', /\b(try|catch|finally)\b/], ['throw', /\bthrow\b/], ['async', /\b(async|await)\b/], ['whenall', /WhenA/], ['datei', /\bFile\./], ['json', /Json/], ['return', /\breturn\b/], ['methode', /\bvoid\b/], ['schreiben', /Console\.Write/], ['typen', /\b(int|double|decimal|bool|char|string)\b/]];

// Muster an die richtige Stelle setzen: using nach oben, Klassen ans Ende, der Rest zur Schreibmarke
const TYP = /^(?:\[\w.*\]\s*)?(?:(?:public|internal|static|abstract|sealed|readonly|partial|unsafe|file)\s+)*(?:class|record|struct|enum|interface|namespace|delegate)\b|^\[\w.*\]\s*$/;   // auch mit [Attribut] davor
export function einbauen(alt, pos, muster) {
  const zs = muster.split('\n'), us = zs.filter((z) => /^(?:using [\w. =<>,]+;\s*)+(\/\/.*)?$/.test(z) && !/^using var /.test(z)), rest = zs.filter((z) => !us.includes(z));
  const t = rest.findIndex((z) => TYP.test(z)), befehle = (t < 0 ? rest : rest.slice(0, t)).join('\n').trim(), typen = t < 0 ? '' : rest.slice(t).join('\n').trim();
  let text = alt, p = Math.max(0, Math.min(alt.length, pos));
  if (befehle) {
    const vor = text.slice(0, p).replace(/\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'/g, ''), tief = (vor.match(/\{/g) || []).length - (vor.match(/\}/g) || []).length;
    if (tief <= 0) { let s = 0; for (const z of text.split('\n')) { if (TYP.test(z)) { if (p > s) p = s; break; } s += z.length + 1; } }   // Befehle müssen vor den Klassen stehen
    const a = text.lastIndexOf('\n', p - 1) + 1, e0 = text.indexOf('\n', p), e = e0 < 0 ? text.length : e0, zeile = text.slice(a, e);
    const ein = ' '.repeat(Math.max(0, tief) * 4), block = befehle.split('\n').map((z) => (z ? ein + z : z)).join('\n');
    if (!zeile.trim()) { text = text.slice(0, a) + block + text.slice(e); p = a + block.length; }
    else if (TYP.test(zeile)) { text = text.slice(0, a) + block + '\n\n' + text.slice(a); p = a + block.length; }
    else { text = text.slice(0, e) + '\n' + block + text.slice(e); p = e + 1 + block.length; }
  }
  if (typen && !text.includes(typen)) { const leer = !text.trim(); text = (leer ? '' : text.replace(/\s+$/, '') + '\n\n') + typen + '\n'; if (!befehle) p = text.length; }
  for (const u of us.reverse()) if (!text.split('\n').includes(u)) { text = u + '\n' + text; p += u.length + 1; }
  return { text, pos: Math.min(p, text.length) };
}

// Was passt gerade? Erst der letzte Fehler, dann die Zeile an der Schreibmarke
export function passend(code, pos, fehler, gelernt) {
  const out = [], neu = (id, warum) => { if (gelernt.has(id) && !out.some((x) => x.id === id)) out.push({ id, warum }); };
  for (const a of fehler.length ? ausCode(fehler, code, [null]) : []) if (ARTEN[a]) { if (a === 'zeichen') neu('start', 'zu deinem letzten Fehler'); neu(ARTEN[a][1], 'zu deinem letzten Fehler'); }
  const z = code.slice(code.lastIndexOf('\n', pos - 1) + 1, code.indexOf('\n', pos) < 0 ? code.length : code.indexOf('\n', pos)).replace(/"(?:\\.|[^"\\])*"/g, (x) => (x.length ? '""' : x));
  const roh = code.slice(code.lastIndexOf('\n', pos - 1) + 1).split('\n')[0];
  for (const [id, rx] of ZEICHEN) if (rx.test(id === 'interpol' ? roh : z)) neu(id, 'zu dieser Zeile');
  return out.slice(0, 3);
}

export const spickerZu = () => { el?.remove(); el = null; document.getElementById('coder').classList.remove('spickt'); document.getElementById('cdSpick').setAttribute('aria-pressed', 'false'); };
export const spickerOffen = () => !!el;

// ta: Textfeld des Editors · geaendert(): nach dem Einfügen aufrufen (speichern, Zeilennummern)
export async function spicker(ta, geaendert) {
  if (el) { spickerZu(); return; }
  if (!document.getElementById('devcss')) document.head.append(h('link', { id: 'devcss', rel: 'stylesheet', href: new URL('./dev.css', import.meta.url).href }));
  try { kurs ||= await (await fetch(new URL('./kurs.json', import.meta.url))).json(); } catch (e) { toast('Der Spicker konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.'); return; }
  const st = (await db.getMeta('devschule'))?.stand || {}, gelernt = new Set(Object.keys(st.lek || {})), alle = kurs.kapitel.flatMap((k) => k.l).filter((l) => l.m), da = alle.filter((l) => gelernt.has(l.id));
  if (el) return;
  let vorher = null;
  const suche = h('input.field', { type: 'search', placeholder: 'Suchen, z. B. Liste', 'aria-label': 'Im Spicker suchen', autocomplete: 'off' }), liste = h('div.spliste');
  const zurueck = h('button.btn.small', { hidden: true, on: { click: () => { ta.value = vorher[0]; ta.setSelectionRange(vorher[1], vorher[1]); zurueck.hidden = true; geaendert(); } } }, icon('undo'), h('span', { text: 'Einfügen rückgängig' }));
  const ein = (c) => { vorher = [ta.value, ta.selectionStart]; const r = einbauen(ta.value, ta.selectionStart, c); ta.value = r.text; ta.setSelectionRange(r.pos, r.pos); const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20; ta.scrollTop = Math.max(0, (r.text.slice(0, r.pos).split('\n').length - 6) * lh); zurueck.hidden = false; geaendert(); toast('Eingefügt'); };
  const block = (c, text) => h('div.spcode', null, h('pre.dvcode.dvfrei', null, ...(text ? [c] : farbig(c))), text ? null : h('button.btn.small', { on: { click: () => ein(c) } }, icon('plus'), h('span', { text: 'Einfügen' })));
  const eintrag = (l, warum, auf = false) => {
    const d = h('details.spregel', { open: auf }, h('summary', null, h('b', { text: l.t }), warum ? h('em', { text: warum }) : null, h('span', null, ...inline(l.m))));
    const fuell = () => { if (d.childElementCount > 1) return; const x = l.k.flat().find((t) => t[0] === 'x');
      d.append(...[l.r ? block(l.r[1], !l.r[0]) : null, x ? h('div.dvfalle', null, h('b', { text: 'Typischer Fehler' }), ...x[1].split('\n').map((z) => h('p', null, ...inline(z)))) : null, st.buch && l.b ? h('p.calm', { text: `Im Buch: Kapitel ${l.b[0]}${l.b[1] ? `, ab Seite ${l.b[1]}` : ''}` }) : null].filter(Boolean)); };
    if (auf) fuell(); d.addEventListener('toggle', () => { if (d.open) fuell(); }); return d;
  };
  const zeichne = () => {
    const t = suche.value.toLowerCase().trim(); liste.textContent = '';
    if (!da.length) { liste.append(h('p.calm', { text: 'Noch leer. Nach jeder Lektion in der Dev-Schule kommt hier ihre Regel dazu.' })); return; }
    if (!t) { const f = [...document.querySelectorAll('#cdOut .err')].map((e) => e.textContent.trim()).filter((x) => x && !/^Zeile \d+$/.test(x)), p = passend(ta.value, ta.selectionStart, f, gelernt); if (p.length) liste.append(h('h4', { text: 'Passt gerade' }), ...p.map((x, i) => eintrag(alle.find((l) => l.id === x.id), x.warum, i === 0))); }
    for (const k of kurs.kapitel) { const ls = k.l.filter((l) => da.includes(l) && (!t || (l.t + ' ' + l.m + ' ' + (l.r?.[1] || '') + ' ' + k.t).toLowerCase().includes(t))); if (ls.length) liste.append(h('h4', { text: k.t }), ...ls.map((l) => eintrag(l, null, !!t && ls.length === 1))); }
    if (!liste.childElementCount) { const spaeter = alle.find((l) => !gelernt.has(l.id) && (l.t + ' ' + l.m).toLowerCase().includes(t)); liste.append(h('p.calm', { text: spaeter ? `Das lernst du noch: „${spaeter.t}“.` : 'Dazu steht nichts im Spicker.' })); }
    else if (!t && da.length < alle.length) liste.append(h('p.calm', { text: `${da.length} von ${alle.length} Regeln. Mit jeder Lektion kommt eine dazu.` }));
  };
  suche.addEventListener('input', zeichne);
  let warte = 0; const nach = () => { clearTimeout(warte); warte = setTimeout(() => { if (el?.isConnected && !suche.value && liste.scrollTop < 40 && !liste.contains(document.activeElement)) zeichne(); }, 500); };
  for (const e of ['keyup', 'click']) ta.addEventListener(e, nach);
  el = h('aside.spicker', { 'aria-label': 'Spicker' }, h('div.spkopf', null, h('b', { text: 'Spicker' }), zurueck, h('button.icbtn', { 'aria-label': 'Spicker schließen', on: { click: spickerZu } }, icon('close'))), suche, liste);
  document.querySelector('#coder .cdbody').append(el); document.getElementById('coder').classList.remove('fullout'); document.getElementById('coder').classList.add('spickt'); document.getElementById('cdSpick').setAttribute('aria-pressed', 'true');
  zeichne();
}
