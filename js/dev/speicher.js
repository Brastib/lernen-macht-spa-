// Dev-Schule: Speicherbild. Links der Stack (Methoden mit ihren Variablen), rechts der Heap (Objekte), dazwischen Pfeile für Verweise.
//   Daten kommen aus tools/csharp/Schritte.cs: [Stapel, Heap] · Stapel [[Methode, [[Name, Wert]…]]…] · Heap [[Nummer, Typ, [[Feld, Wert]…], mehr?]…] · Wert: Text oder Zahl = Nummer eines Objekts
import { h } from '../ui.js';

const FARBEN = 6;   // Farben je Objekt, siehe .sp-f0 bis .sp-f5 in dev.css
const punkt = (nr) => h('span.sppfeil.sp-f' + ((nr - 1) % FARBEN), { 'data-ziel': nr, 'aria-label': `zeigt auf Objekt ${nr}` }, h('i'), String(nr));
const wertEl = (w) => (typeof w === 'number' ? punkt(w) : h('span.spwert' + (w === 'null' ? '.null' : ''), { text: w }));
const feldName = (typ, f) => (/^\d+$/.test(f) && /\[\]$|^(List|HashSet|Queue|Stack|LinkedList|SortedSet)</.test(typ) ? `[${f}]` : f);

// bild: Zustand jetzt · vor: Zustand davor (für „neu“ und „nicht mehr erreichbar“) · tippen(nr): Objekte sind antippbar
export function speicherbild(bild, { vor = null, tippen = null } = {}) {
  const [stapel, heap] = bild, altH = new Map((vor?.[1] || []).map((o) => [o[0], o])), altS = new Map((vor?.[0] || []).map((r, i) => [i + r[0], new Map(r[1].map((x) => [x[0], x[1]]))]));
  const rahmen = stapel.map(([name, vars], i) => { const alt = vor && altS.get(i + name), lauf = i === stapel.length - 1;
    return h('div.sprahmen' + (lauf ? '.lauf' : ''), null, h('small', { text: lauf ? name : `${name} (wartet, Stand beim Aufruf)` }), ...(vars.length ? vars.map(([n, w]) => h('div.spzeile' + (vor && alt?.get(n) !== w ? '.neu' : ''), null, h('b', { text: n === 'this' ? 'this' : n }), wertEl(w))) : [h('em', { text: 'noch leer' })])); }).reverse();
  const weg = [...altH.values()].filter((o) => !heap.some((x) => x[0] === o[0]));
  const kasten = ([nr, typ, felder, mehr], tot = false) => { const alt = altH.get(nr), am = new Map((alt?.[2] || []).map((x) => [x[0], x[1]]));
    return h((tippen ? 'button' : 'div') + '.spobjekt.sp-f' + ((nr - 1) % FARBEN) + (tot ? '.tot' : vor && !alt ? '.neu' : ''), { 'data-nr': nr, on: tippen ? { click: () => tippen(nr) } : {} }, h('small', null, h('i', { text: nr }), typ, tot ? h('em', { text: 'nicht mehr erreichbar' }) : null),
      ...(felder.length ? felder.map(([f, w]) => h('div.spzeile' + (!tot && alt && am.get(f) !== w ? '.neu' : ''), null, h('b', { text: feldName(typ, f) }), wertEl(w))) : [h('em', { text: 'leer' })]), mehr ? h('em', { text: `und ${mehr} weitere` }) : null); };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'sppfeile'); svg.setAttribute('aria-hidden', 'true');
  const el = h('div.spbild', null, h('div.spstack', null, h('h4', { text: 'Stack' }), ...rahmen), h('div.spheap', null, h('h4', { text: 'Heap' }), ...(heap.length || weg.length ? [...heap.map((o) => kasten(o)), ...weg.map((o) => kasten(o, true))] : [h('em.spnix', { text: 'Hier liegt noch nichts.' })])), svg);
  // Pfeile erst zeichnen, wenn klar ist, wo alles steht
  const male = () => {
    if (!el.isConnected) return; const r = el.getBoundingClientRect(); svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`); svg.setAttribute('width', r.width); svg.setAttribute('height', r.height); svg.replaceChildren();
    for (const p of el.querySelectorAll('.spobjekt.tot .sppfeil')) p.classList.add('tot');
    for (const p of el.querySelectorAll('.sppfeil:not(.tot)')) {
      const z = el.querySelector(`.spobjekt[data-nr="${p.dataset.ziel}"]`); if (!z) continue; const a = p.getBoundingClientRect(), b = z.getBoundingClientRect(), drin = !!p.closest('.spheap');
      const x1 = a.right - r.left + 2, y1 = a.top - r.top + a.height / 2, y2 = b.top - r.top + 15, x2 = drin ? b.right - r.left + 1 : b.left - r.left - 1, bogen = drin ? Math.min(26, r.width - x2 - 1) : 0;
      const weg2 = drin ? `M${x1},${y1} C${x2 + bogen},${y1} ${x2 + bogen},${y2} ${x2 + 6},${y2}` : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2 - 6},${y2}`, sp = drin ? `M${x2},${y2} l8,-4.5 l0,9 z` : `M${x2},${y2} l-8,-4.5 l0,9 z`;
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'sp-f' + ((p.dataset.ziel - 1) % FARBEN)); for (const [d, c] of [[weg2, 'linie'], [sp, 'spitze']]) { const x = document.createElementNS('http://www.w3.org/2000/svg', 'path'); x.setAttribute('d', d); x.setAttribute('class', c); g.append(x); } svg.append(g);
    }
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(male).observe(el); requestAnimationFrame(male); return el;
}
