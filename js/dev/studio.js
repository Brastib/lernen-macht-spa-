// Spiele-Studio: kleine 2D-Engine nach dem Vorbild von Unity. Malen, Level bauen, Funktionen geben, C#-Skripte schreiben, spielen.
//   Lauf und Zeichnen: studiolauf.js · Funktionen: bausteine.js · Beispielspiele: spielvorlagen.js · Engine in C#: cs/engine.cs · Doku: docs/spiele-studio.md
//   Gespeichert in der Datenbank (meta, 'devstudio'), damit auch in jeder Sicherung.
import * as db from '../db.js';
import { h, icon, sheet, toast, confirmSheet, promptSheet, plural } from '../ui.js';
import { editor, zeilen } from './aufgaben.js';
import { FARBEN, ZEICHEN, leer, leinwand, zeigeBild, BILDER } from './pixel.js';
import { BAUSTEINE, baustein, felder, lesbar, NEUES_SKRIPT } from './bausteine.js';
import { VORLAGEN, KISTE, ausKiste } from './spielvorlagen.js';
import { AUFTRAEGE, auftrag, neuesProjekt, pruefe } from './auftraege.js';
import { starte, skriptVon, SICHT, TASTE } from './studiolauf.js';

let alle = null, onFehler = null, onGeschafft = null;
const neuId = () => Math.random().toString(36).slice(2, 9);
async function laden() { if (!alle) alle = (await db.getMeta('devstudio'))?.projekte || []; if (!document.getElementById('studiocss')) document.head.append(h('link', { id: 'studiocss', rel: 'stylesheet', href: new URL('./studio.css', import.meta.url).href })); }
const sichern = () => db.putItems('meta', { id: 'devstudio', projekte: alle, updated: Date.now() }).catch(() => toast('Konnte nicht gespeichert werden. Ist der Speicher voll?', 5000));
const seg = (werte, akt, fn, label) => { const g = h('div.stseg', { role: 'group', 'aria-label': label || null }, ...werte.map(([w, t]) => h('button' + (w === akt ? '.on' : ''), { 'aria-pressed': String(w === akt), on: { click: (e) => { [...g.children].forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); fn(w); } } }, h('span', { text: t })))); return g; };
const bildVon = (p, d) => p.bilder.find((b) => b.id === d.bild);
const voll = (...k) => k.filter((x) => x != null && x !== false);   // null wäre sonst als Text zu sehen
const thumb = (p, d, px) => { const b = bildVon(p, d); return b ? zeigeBild(b, px) : h('span.stleer', { style: { width: px + 'px', height: px + 'px' } }, icon(d.text != null ? 'text' : 'sliders')); };

// ---------- Übersicht: deine Spiele ----------
// auftrag: gleich diesen Studio-Auftrag öffnen (Lektions-id) · fertig: {id: Tag} · gelernt: Set der Lektionen · geschafft(id)
// fehler(liste): meldet Schreibfehler und Abstürze an die Dev-Schule, damit sie genau das üben kann
export async function oeffneStudio({ fehler = null, zu = null, auftrag: gleich = null, fertig = {}, gelernt = new Set(), geschafft = null } = {}) {
  onFehler = fehler; onGeschafft = geschafft; await laden(); let taste = null;
  const inhalt = h('div.stliste'), el = h('section.studio', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Spiele-Studio' }, h('header.stkopf', null, h('button.btn.quiet', { on: { click: raus } }, icon('left'), h('span', { text: 'Dev-Schule' })), h('b.sttitel', { text: 'Spiele-Studio' })), inhalt);
  function raus() { el.remove(); if (!document.querySelector('.dvlauf')) document.body.classList.remove('dvoffen'); removeEventListener('keydown', taste); zu?.(); }
  taste = (e) => { if (e.key === 'Escape' && !document.querySelector('.dlgscrim, .stedit')) raus(); }; addEventListener('keydown', taste);
  const auf = (p) => bearbeite(p, () => zeig());
  const aufA = async (id) => { let p = alle.find((x) => x.auftrag === id); if (!p) { p = { ...neuesProjekt(id), id: neuId(), zeit: Date.now() }; alle.push(p); await sichern(); } auf(p); };
  function auftraege() {
    const da = AUFTRAEGE.filter((a) => gelernt.has(a.id) || fertig[a.id] || a.id === gleich), rest = AUFTRAEGE.length - da.length; if (!da.length) return [];
    return [h('h2.section', { text: 'Aufträge aus der Dev-Schule' }), h('div.stauftraege', null, ...da.map((a) => h('button' + (fertig[a.id] ? '.ok' : ''), { on: { click: () => aufA(a.id) } }, h('i', null, icon(fertig[a.id] ? 'check' : 'target')), h('span', null, h('b', { text: a.t }), h('small', { text: a.text })), icon('right')))), rest ? h('p.calm', { text: `${plural(rest, 'weiterer Auftrag kommt', 'weitere Aufträge kommen')} mit der Engine-Werkstatt.` }) : null].filter(Boolean);
  }
  function zeig() {
    inhalt.replaceChildren(h('div.stinnen', null, ...auftraege(),
      alle.length ? h('h2.section', { text: 'Deine Spiele' }) : null,
      alle.length ? h('div.stkacheln', null, ...alle.slice().sort((a, b) => b.zeit - a.zeit).map((p) => h('div.stkachel', null, h('button.stauf', { on: { click: () => auf(p) } }, vorschau(p), h('b', { text: p.titel }), h('small', { text: `${plural(p.dinge.length, 'Ding', 'Dinge')}, ${plural(p.skripte.length, 'eigenes Skript', 'eigene Skripte')}` })), h('button.icbtn', { 'aria-label': `${p.titel}: mehr`, on: { click: () => mehr(p) } }, icon('more'))))) : null,
      h('h2.section', { text: alle.length ? 'Neues Spiel' : 'Womit willst du anfangen?' }),
      alle.length ? null : h('p.calm', { text: 'Nimm ein fertiges Spiel und bau es um. Das ist der schnellste Weg, um zu verstehen, wie es funktioniert.' }),
      h('div.stkacheln', null, ...VORLAGEN.map((v) => h('button.stauf.stneu', { on: { click: async () => { const p = { ...v.neu(), id: neuId(), zeit: Date.now() }; alle.push(p); await sichern(); auf(p); } } }, h('span.stbild', { style: { background: v.neu().himmel } }, zeigeBild(BILDER[v.bild], 72)), h('b', { text: v.titel }), h('small', { text: v.info })))),
      h('p.calm', { text: 'Die Befehle heißen wie in Unity. Was du hier lernst, kannst du dort weiterbenutzen.' })));
  }
  async function mehr(p) {
    const w = await sheet(p.titel, (b, close) => b.append(h('div.dvwahl', null, h('button.btn', { on: { click: () => close('name') } }, icon('edit'), h('span', { text: 'Umbenennen' })), h('button.btn', { on: { click: () => close('kopie') } }, icon('plus'), h('span', { text: 'Kopie machen' })), h('button.btn.danger', { on: { click: () => close('weg') } }, icon('trash'), h('span', { text: 'Löschen' })))));
    if (w === 'name') { const n = await promptSheet('Umbenennen', { value: p.titel }); if (n) p.titel = n; }
    if (w === 'kopie') alle.push({ ...structuredClone(p), id: neuId(), titel: p.titel + ' (Kopie)', zeit: Date.now() });
    if (w === 'weg' && (await confirmSheet('Spiel löschen?', `„${p.titel}“ mit allen Bildern und Skripten wird gelöscht. Das geht nicht rückgängig.`))) alle = alle.filter((x) => x !== p);
    if (w) { await sichern(); zeig(); }
  }
  document.body.append(el); document.body.classList.add('dvoffen'); zeig(); if (gleich) aufA(gleich);
}
function vorschau(p) {
  const c = h('canvas', { width: 224, height: 140, 'aria-hidden': 'true' }), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = p.himmel; x.fillRect(0, 0, 224, 140);
  malSzene(x, p, 0, 0, 14, 224, 140); return h('span.stbild', null, c);
}
function malSzene(x, p, cx, cy, k, W, H, markiert = -1) {
  const D = new Map(p.dinge.map((d) => [d.id, d])), l = p.orte.map((o, i) => [D.get(o[0]), o, i]).filter((a) => a[0]).sort((a, b) => (a[0].schicht | 0) - (b[0].schicht | 0));
  for (const [d, o, i] of l) {
    const X = (o[1] - cx) * k + W / 2, Y = (cy - o[2]) * k + H / 2, b = bildVon(p, d), g = b ? (b.g / 16) * d.gr * k : k * d.gr;
    if (X < -g - 200 || X > W + g + 200 || Y < -g || Y > H + g) continue;
    if (d.text != null) { x.font = `700 ${Math.max(7, k * 0.6 * d.gr)}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = k * 0.1; x.strokeStyle = 'rgba(10,12,25,.75)'; x.fillStyle = d.farbe || '#fff'; x.strokeText(d.text, X, Y); x.fillText(d.text, X, Y); }
    else if (b) { const x0 = Math.round(X - g / 2), y0 = Math.round(Y - g / 2); x.drawImage(leinwand(b.f[0], b.g), x0, y0, Math.round(X + g / 2) - x0, Math.round(Y + g / 2) - y0); }
    else { x.fillStyle = 'rgba(20,24,45,.8)'; x.beginPath(); x.arc(X, Y, k * 0.4, 0, 7); x.fill(); x.fillStyle = '#ffce4a'; x.font = `700 ${k * 0.3}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('⚙', X, Y); }
    if (i === markiert) { const br = d.text != null ? k * 3 : g / 2 + 3; x.strokeStyle = '#ffce4a'; x.lineWidth = 3; x.strokeRect(X - br, Y - (d.text != null ? k * 0.5 : br), br * 2, d.text != null ? k : br * 2); }
  }
}

// ---------- Ein Spiel bearbeiten ----------
function bearbeite(p, danach) {
  let seite = 'szene', ding = p.dinge[0]?.id || null, ort = -1, werkzeug = 'hand', raster = true, cx = 0, cy = 0, zoom = 1, uhr = 0; const zurueck = [], vor = [];
  let stand = JSON.stringify([p.bilder, p.dinge, p.orte, p.skripte, p.himmel]);
  const speichern = () => { clearTimeout(uhr); uhr = setTimeout(() => { p.zeit = Date.now(); sichern(); }, 500); };
  // Nach jeder Änderung: merken für Rückgängig, speichern
  const geaendert = () => { const n = JSON.stringify([p.bilder, p.dinge, p.orte, p.skripte, p.himmel]); if (n === stand) return; p.lief = false; zurueck.push(stand); if (zurueck.length > 60) zurueck.shift(); vor.length = 0; stand = n; speichern(); knoepfe(); akNeu(); };
  const springe = (a, b) => { if (!a.length) return; b.push(stand); stand = a.pop(); [p.bilder, p.dinge, p.orte, p.skripte, p.himmel] = JSON.parse(stand); p.lief = false; if (!p.dinge.some((d) => d.id === ding)) ding = p.dinge[0]?.id || null; ort = -1; speichern(); zeig(); };
  const zb = h('button.icbtn', { 'aria-label': 'Rückgängig', on: { click: () => springe(zurueck, vor) } }, icon('undo')), vb = h('button.icbtn', { 'aria-label': 'Wiederholen', on: { click: () => springe(vor, zurueck) } }, icon('redo')); const knoepfe = () => { zb.disabled = !zurueck.length; vb.disabled = !vor.length; };
  const koerper = h('div.stkoerper'), tabs = seg([['szene', 'Szene'], ['malen', 'Malen'], ['code', 'Code']], seite, (w) => { seite = w; zeig(); }, 'Bereich');
  const el = h('section.studio.stedit', { role: 'dialog', 'aria-modal': 'true', 'aria-label': p.titel }, h('header.stkopf', null, h('button.btn.quiet.stfertig', { on: { click: zu } }, icon('left'), h('span', { text: 'Fertig' })), h('b.sttitel', { text: p.titel }), tabs, zb, vb, h('button.btn.primary.stplay', { on: { click: () => spielen() } }, icon('play'), h('span', { text: 'Spielen' }))), koerper);
  const Dv = () => p.dinge.find((d) => d.id === ding);
  // Auftrag der Dev-Schule: Liste zum Abhaken, die App prüft selbst
  const ak = p.auftrag ? h('button.btn.stauftrag', { 'aria-label': 'Auftrag ansehen', on: { click: () => zeigAuftrag() } }) : null; if (ak) el.querySelector('.sttitel').replaceWith(ak);
  const akNeu = () => { if (!ak) return; const l = pruefe(p), n = l.filter((x) => x[1]).length; ak.replaceChildren(icon(n === l.length ? 'check' : 'target'), h('span', { text: `Auftrag ${n}/${l.length}` })); ak.classList.toggle('ok', n === l.length); };
  async function zeigAuftrag(fertig = false) {
    const a = auftrag(p.auftrag), l = pruefe(p), alleDa = l.every((x) => x[1]);
    await sheet(alleDa ? 'Auftrag geschafft!' : a.t, (b, close) => b.append(...voll(h('p', { text: a.text }), h('ul.sthaken', null, ...l.map(([t, ok]) => h('li' + (ok ? '.ok' : ''), null, icon(ok ? 'check' : 'more'), h('span', { text: t }), h('small', { text: ok ? 'erledigt' : 'fehlt noch' })))), alleDa ? h('p.calm', { text: fertig ? 'Das zählt als selbst programmiert. Du kannst das Spiel behalten und weiterbauen.' : 'Schon geschafft. Bau ruhig weiter.' }) : null, h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close() } }, h('span', { text: alleDa ? 'Super' : 'Weiterbauen' }))))));
  }
  let szeneNeu = () => {}, zuMalen = null, zuSkript = null, aufr = [];
  function weg() { aufr.forEach((f) => f()); aufr = []; }
  async function zu() { weg(); clearTimeout(uhr); p.zeit = Date.now(); await sichern(); el.remove(); removeEventListener('keydown', taste); danach(); }
  function taste(e) {
    if (document.querySelector('.dlgscrim, .stlauf') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? springe(vor, zurueck) : springe(zurueck, vor); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && seite === 'szene' && ort >= 0) { p.orte.splice(ort, 1); ort = -1; geaendert(); szeneNeu(); }
  }
  addEventListener('keydown', taste);
  function zeig() { weg(); knoepfe(); akNeu(); [...tabs.children].forEach((b, i) => { const an = ['szene', 'malen', 'code'][i] === seite; b.classList.toggle('on', an); b.setAttribute('aria-pressed', String(an)); }); koerper.className = 'stkoerper st-' + seite; koerper.replaceChildren(...({ szene, malen, code }[seite])()); }
  const geh = (s) => { seite = s; zeig(); };

  // ---- Szene ----
  function szene() {
    const liste = h('div.stdinge'), eig = h('div.steig'), c = h('canvas.stszene', { tabindex: '0', 'aria-label': 'Dein Level' }), x = c.getContext('2d'); let W = 0, H = 0, k = 40;
    const wz = seg([['hand', 'Bewegen'], ['stempel', 'Stempeln'], ['weg', 'Radieren']], werkzeug, (w) => { werkzeug = w; ort = -1; malen2(); }, 'Werkzeug');
    const malen2 = () => {
      x.imageSmoothingEnabled = false; x.fillStyle = p.himmel; x.fillRect(0, 0, W, H); const X = (a) => (a - cx) * k + W / 2, Y = (a) => (cy - a) * k + H / 2;
      malSzene(x, p, cx, cy, k, W, H, ort);
      if (raster) { x.lineWidth = 1; x.strokeStyle = 'rgba(128,140,180,.28)'; x.beginPath(); for (let a = Math.floor(cx - W / 2 / k) - 0.5; a < cx + W / 2 / k + 1; a++) { const q = Math.round(X(a)) + 0.5; x.moveTo(q, 0); x.lineTo(q, H); } for (let a = Math.floor(cy - H / 2 / k) - 0.5; a < cy + H / 2 / k + 1; a++) { const q = Math.round(Y(a)) + 0.5; x.moveTo(0, q); x.lineTo(W, q); } x.stroke(); }
      x.lineWidth = 2; x.setLineDash([8, 6]); x.strokeStyle = '#ffce4a'; x.strokeRect(X(-SICHT[0] / 2), Y(SICHT[1] / 2), SICHT[0] * k, SICHT[1] * k); x.setLineDash([]); x.font = `600 ${Math.max(11, W / 90)}px system-ui`; x.textAlign = 'left'; x.textBaseline = 'bottom'; x.fillStyle = '#ffce4a'; x.shadowColor = '#0009'; x.shadowBlur = 4; x.fillText('Kamera am Anfang', X(-SICHT[0] / 2) + 4, Y(SICHT[1] / 2) - 3); x.shadowBlur = 0;
    };
    const messen = () => { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width) return; W = c.width = Math.round(r.width * d); H = c.height = Math.round(r.height * d); k = Math.min(W / (SICHT[0] + 1), H / (SICHT[1] + 1)) * zoom; malen2(); };
    const ro = new ResizeObserver(messen); ro.observe(c); aufr.push(() => ro.disconnect());
    const ortVon = (e) => { const r = c.getBoundingClientRect(), d = W / r.width; return [((e.clientX - r.left) * d - W / 2) / k + cx, cy - ((e.clientY - r.top) * d - H / 2) / k]; };
    const treffer = (a, b) => { let best = -1, s = -999; p.orte.forEach((o, i) => { const d = p.dinge.find((q) => q.id === o[0]); if (!d) return; const bi = bildVon(p, d), g = Math.max(0.45, d.text != null ? 0.5 : bi ? (bi.g / 32) * d.gr : 0.5), br = d.text != null ? 3 : g; if (Math.abs(o[1] - a) <= br && Math.abs(o[2] - b) <= g && (d.schicht | 0) >= s) { best = i; s = d.schicht | 0; } }); return best; };
    const fang = (v, f) => (raster ? Math.round(v / f) * f : Math.round(v * 100) / 100);
    const finger = new Map(); let zieh = null;
    const tue = (e) => {   // stempeln oder radieren an dieser Stelle
      const [a, b] = ortVon(e);
      if (werkzeug === 'weg') { const i = treffer(a, b); if (i >= 0) p.orte.splice(i, 1); }
      else { const d = Dv(); if (!d) return; const A = fang(a, 1), B = fang(b, 1); if (!raster && zieh?.gemalt) return; if (!p.orte.some((o) => o[0] === d.id && Math.abs(o[1] - A) < 0.01 && Math.abs(o[2] - B) < 0.01)) p.orte.push([d.id, A, B]); if (zieh) zieh.gemalt = true; }
      malen2();
    };
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault(); c.focus({ preventScroll: true }); c.setPointerCapture(e.pointerId); finger.set(e.pointerId, [e.clientX, e.clientY]);
      if (finger.size === 2) { if (zieh?.gemalt) { [p.orte] = [JSON.parse(stand)[2]]; } zieh = null; return; }
      const [a, b] = ortVon(e);
      if (werkzeug === 'hand' && e.button !== 1) { const i = treffer(a, b); if (i >= 0) { ort = i; ding = p.orte[i][0]; zieh = { i, dx: p.orte[i][1] - a, dy: p.orte[i][2] - b }; fuelle(); } else { ort = -1; zieh = { pan: [e.clientX, e.clientY], cx, cy }; } malen2(); }
      else { zieh = { mal: true }; tue(e); }
    });
    c.addEventListener('pointermove', (e) => {
      if (!finger.has(e.pointerId)) return; const alt = finger.get(e.pointerId), d = W / c.getBoundingClientRect().width;
      if (finger.size === 2) {
        const [o] = [...finger].filter(([i]) => i !== e.pointerId).map((q) => q[1]), v0 = Math.hypot(alt[0] - o[0], alt[1] - o[1]), v1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
        cx -= (((e.clientX - alt[0]) / 2) * d) / k; cy += (((e.clientY - alt[1]) / 2) * d) / k; finger.set(e.pointerId, [e.clientX, e.clientY]); if (v0 > 10) groesser(v1 / v0); return;
      }
      finger.set(e.pointerId, [e.clientX, e.clientY]);
      if (zieh?.mal) tue(e); else if (zieh?.pan) { cx = zieh.cx - ((e.clientX - zieh.pan[0]) * d) / k; cy = zieh.cy + ((e.clientY - zieh.pan[1]) * d) / k; malen2(); }
      else if (zieh) { const [a, b] = ortVon(e), o = p.orte[zieh.i]; o[1] = fang(a + zieh.dx, 0.5); o[2] = fang(b + zieh.dy, 0.5); malen2(); }
    });
    const los = (e) => { finger.delete(e.pointerId); if (zieh && !zieh.pan) geaendert(); zieh = null; }; c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los);
    const groesser = (f) => { zoom = Math.max(0.3, Math.min(5, zoom * f)); k = Math.min(W / (SICHT[0] + 1), H / (SICHT[1] + 1)) * zoom; malen2(); };
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey || e.metaKey) groesser(e.deltaY < 0 ? 1.1 : 0.9); else { cx += e.deltaX / k; cy -= e.deltaY / k; malen2(); } }, { passive: false });
    function fuelle() {
      liste.replaceChildren(...voll(h('div.stlkopf', null, h('h3', { text: 'Dinge' }), h('button.btn.small', { on: { click: neuesDing } }, icon('plus'), h('span', { text: 'Neu' }))),
        ...p.dinge.map((d) => h('button.stding' + (d.id === ding ? '.on' : ''), { 'aria-pressed': String(d.id === ding), on: { click: () => { ding = d.id; ort = -1; fuelle(); malen2(); } } }, thumb(p, d, 34), h('span', null, h('b', { text: d.name }), h('small', { text: d.fn?.length ? d.fn.map((f) => baustein(f.s)?.titel || f.s).join(', ') : d.text != null ? 'Text' : ['Deko', 'fest', 'Physik', 'Auslöser'][d.koerper | 0] })))),
        p.dinge.length ? null : h('p.calm', { text: 'Noch leer. Leg mit „Neu“ dein erstes Ding an.' })));
      eigenschaften(eig, () => { geaendert(); malen2(); }, fuelle);
    }
    async function neuesDing() {
      const w = await sheet('Neues Ding', (b, close) => {
        b.append(...voll(h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close(['malen']) } }, icon('paint'), h('span', { text: 'Selbst malen' })), h('button.btn', { on: { click: () => close(['text']) } }, icon('text'), h('span', { text: 'Text' })), h('button.btn', { on: { click: () => close(['ohne']) } }, icon('sliders'), h('span', { text: 'Unsichtbar' }))),
          p.bilder.length ? h('h4', { text: 'Deine Bilder' }) : null, p.bilder.length ? h('div.stbilder', null, ...p.bilder.map((x) => h('button', { 'aria-label': x.name, on: { click: () => close(['bild', x]) } }, zeigeBild(x, 48), h('small', { text: x.name })))) : null,
          h('h4', { text: 'Bilder-Kiste' }), h('div.stbilder', null, ...KISTE.map((x) => h('button', { 'aria-label': x.name, on: { click: () => close(['kiste', x.k]) } }, zeigeBild(BILDER[x.k], 48), h('small', { text: x.name }))))));
      }, { wide: true });
      if (!w) return; const d = { id: neuId(), name: '', bild: null, tag: 'Untagged', gr: 1, koerper: 0, schwer: 1, schicht: 0, fn: [] };
      if (w[0] === 'text') Object.assign(d, { name: 'Text', text: 'Hallo!', farbe: '#ffffff', fest: true, schicht: 20 });
      if (w[0] === 'ohne') d.name = 'Unsichtbar';
      if (w[0] === 'bild') Object.assign(d, { name: w[1].name, bild: w[1].id });
      if (w[0] === 'kiste') { let b = p.bilder.find((q) => q.id === 'b-' + w[1]); if (!b) { b = ausKiste(w[1]); p.bilder.push(b); } Object.assign(d, { name: b.name, bild: b.id, koerper: /^(fels|wand|erde|gras|kiste|gold)$/.test(w[1]) ? 1 : 0, tag: /^(fels|wand|erde|gras|kiste)$/.test(w[1]) ? 'Boden' : 'Untagged' }); }
      if (w[0] === 'malen') { const b = { id: neuId(), name: `Bild ${p.bilder.length + 1}`, g: 16, f: [leer(16)] }; p.bilder.push(b); Object.assign(d, { name: `Ding ${p.dinge.length + 1}`, bild: b.id }); zuMalen = b.id; }
      while (p.dinge.some((q) => q.name === d.name)) d.name = d.name.replace(/ ?(\d*)$/, (_, n) => ' ' + ((Number(n) || 1) + 1));
      p.dinge.push(d); ding = d.id; if (w[0] !== 'malen') p.orte.push([d.id, Math.round(cx), Math.round(cy)]); geaendert(); w[0] === 'malen' ? geh('malen') : (fuelle(), malen2());
    }
    szeneNeu = () => { fuelle(); malen2(); }; fuelle();
    const himmel = h('input', { type: 'color', value: p.himmel, 'aria-label': 'Hintergrundfarbe', on: { input: (e) => { p.himmel = e.target.value; malen2(); }, change: geaendert } });
    const rb = h('button.icbtn' + (raster ? '.on' : ''), { 'aria-label': 'Raster', 'aria-pressed': String(raster), on: { click: () => { raster = !raster; rb.classList.toggle('on', raster); rb.setAttribute('aria-pressed', String(raster)); malen2(); } } }, icon('grid'));
    return [liste, h('div.stmitte', null, h('div.stleiste', null, wz, rb, h('label.stfarbe', { title: 'Hintergrund' }, himmel), h('button.icbtn', { 'aria-label': 'Kleiner', on: { click: () => groesser(0.8) } }, icon('zoom-out')), h('button.icbtn', { 'aria-label': 'Größer', on: { click: () => groesser(1.25) } }, icon('zoom-in')), h('button.icbtn', { 'aria-label': 'Zur Kamera', on: { click: () => { cx = cy = 0; zoom = 1; messen(); } } }, icon('target'))), c), eig];
  }

  // ---- Eigenschaften eines Dings (wie der Inspector in Unity) ----
  function eigenschaften(box, neu, alles) {
    const d = Dv(); if (!d) { box.replaceChildren(h('p.calm', { text: 'Tipp ein Ding an, dann kannst du ihm hier Funktionen geben.' })); return; }
    const zahl = (label, w, fn, { schritt = 1, min = -999, max = 999 } = {}) => { const f = h('input.field', { type: 'text', inputMode: 'decimal', value: String(w).replace('.', ','), 'aria-label': label }); const setz = (n) => { n = Math.max(min, Math.min(max, Math.round(n * 1000) / 1000)); f.value = String(n).replace('.', ','); fn(n); neu(); }; f.addEventListener('change', () => { const n = Number(f.value.replace(',', '.')); setz(Number.isFinite(n) ? n : w); }); const les = () => Number(f.value.replace(',', '.')) || 0; return h('div.stfeld', null, h('span', { text: label }), h('div.stzahl', null, h('button', { 'aria-label': `${label} kleiner`, on: { click: () => setz(les() - schritt) } }, '−'), f, h('button', { 'aria-label': `${label} größer`, on: { click: () => setz(les() + schritt) } }, '+'))); };
    const ja = (label, w, fn) => h('label.stfeld', null, h('span', { text: label }), h('input', { type: 'checkbox', checked: w ? '' : null, on: { change: (e) => { fn(e.target.checked); neu(); } } }));
    const wort = (label, w, fn, danach2) => h('label.stfeld.breit', null, h('span', { text: label }), h('input.field', { type: 'text', value: w, on: { change: (e) => { fn(e.target.value); neu(); danach2?.(); } } }));
    const auswahl = (label, werte, w, fn) => { const s = h('select.field', { 'aria-label': label, on: { change: (e) => { fn(e.target.value); neu(); alles(); } } }, ...werte.map(([v, t]) => h('option', { value: v, text: t }))); s.value = w ?? ''; return h('label.stfeld', null, h('span', { text: label }), s); };
    const TAGS = ['Untagged', 'Player', 'Boden', 'Gegner', 'Schuss', 'Gefahr'], tags = [...new Set([...TAGS, d.tag || 'Untagged'])];
    const KOERPER = [['0', 'Deko'], ['1', 'Fest'], ['2', 'Physik'], ['3', 'Auslöser']], KTEXT = ['Man läuft hindurch, nichts passiert.', 'Steht fest. Andere Dinge prallen dagegen.', 'Fällt herunter und stößt gegen Festes (Rigidbody2D).', 'Man läuft hindurch, aber Skripte merken es (OnTriggerEnter2D).'];
    const fkarte = (f, i) => {
      const c = skriptVon(p, f.s), b = baustein(f.s), eigen = p.skripte.some((s) => s.name === f.s), fe = c ? felder(c) : []; f.w ||= {};
      return h('div.stfn', null, h('div.stfkopf', null, h('b', { text: eigen || !b ? f.s : b.titel }), eigen ? h('em', { text: 'dein Skript' }) : null, h('button.icbtn', { 'aria-label': `${f.s} entfernen`, on: { click: () => { d.fn.splice(i, 1); neu(); alles(); } } }, icon('trash'))),
        ...fe.map((x) => { const w = f.w[x.name] ?? x.w, l = lesbar(x.name), s = (v) => { f.w[x.name] = v; };
          return x.typ === 'bool' ? ja(l, w, s) : x.typ === 'string' ? wort(l, w, s) : x.typ === 'float' ? zahl(l, w, s, { schritt: Math.abs(w) < 1 && w !== 0 ? 0.1 : 0.5 }) : x.typ === 'int' ? zahl(l, w, (n) => s(Math.round(n))) : auswahl(l, [['', 'nichts'], ...(x.typ === 'Sprite' ? p.bilder : p.dinge.filter((q) => q.fn?.length || q.koerper === 2 || true)).map((q) => [q.id, q.name])], w, (v) => s(v || null)); }),
        h('button.btn.small.quiet', { on: { click: () => (eigen ? (zuSkript = f.s, geh('code')) : zeigCode(b, d, f)) } }, icon('code'), h('span', { text: eigen ? 'Skript öffnen' : 'C#-Code ansehen' })));
    };
    const zahlOrte = p.orte.filter((o) => o[0] === d.id).length;
    const teile = [h('div.stekopf', null, thumb(p, d, 52), h('input.field.stname', { value: d.name, 'aria-label': 'Name', on: { change: (e) => { d.name = e.target.value.trim() || d.name; neu(); alles(); } } })),
      h('h3', { text: 'Funktionen' }), ...(d.fn || []).map(fkarte), h('button.btn.stplus', { on: { click: () => neueFunktion(d, neu, alles) } }, icon('plus'), h('span', { text: 'Funktion geben' })),
      h('h3', { text: 'Aussehen und Körper' }),
      d.text != null ? wort('Text', d.text, (v) => { d.text = v; }, alles) : h('div.stfeld', null, h('span', { text: 'Bild' }), h('span.streihe', null, d.bild ? h('button.btn.small', { on: { click: () => { zuMalen = d.bild; geh('malen'); } } }, icon('pen'), h('span', { text: 'Malen' })) : null, h('button.btn.small', { on: { click: async () => { const b = await bildWahl(); if (b !== null) { d.bild = b; neu(); alles(); } } } }, h('span', { text: 'Tauschen' })))),
      d.text != null ? h('label.stfeld', null, h('span', { text: 'Farbe' }), h('input', { type: 'color', value: d.farbe || '#ffffff', on: { input: (e) => { d.farbe = e.target.value; }, change: neu } })) : null, d.text != null ? ja('Klebt am Bildschirm', d.fest, (v) => { d.fest = v; }) : null,
      zahl('Größe', d.gr, (n) => { d.gr = n; }, { schritt: 0.25, min: 0.1, max: 12 }),
      d.text == null ? h('div.stfeld.breit', null, h('span', { text: 'Körper' }), seg(KOERPER, String(d.koerper | 0), (v) => { d.koerper = Number(v); neu(); alles(); }, 'Körper'), h('small', { text: KTEXT[d.koerper | 0] })) : null,
      d.koerper === 2 ? zahl('Schwerkraft', d.schwer ?? 1, (n) => { d.schwer = n; }, { schritt: 0.5, min: -10, max: 20 }) : null,
      d.text == null ? auswahl('Tag', tags.map((t) => [t, t === 'Untagged' ? 'keiner' : t]), d.tag, (v) => { d.tag = v; }) : null, zahl('Ebene (hoch = vorne)', d.schicht | 0, (n) => { d.schicht = Math.round(n); }),
      h('div.dvwahl', null, h('button.btn.small', { on: { click: () => { const n = { ...structuredClone(d), id: neuId(), name: d.name + ' 2' }; p.dinge.push(n); ding = n.id; neu(); alles(); } } }, h('span', { text: 'Verdoppeln' })), ort >= 0 ? h('button.btn.small', { on: { click: () => { p.orte.splice(ort, 1); ort = -1; neu(); alles(); } } }, h('span', { text: 'Dieses wegnehmen' })) : null,
        h('button.btn.small.danger', { on: { click: async () => { if (zahlOrte > 1 && !(await confirmSheet('Ding löschen?', `„${d.name}“ steht ${zahlOrte}-mal im Level. Alle werden gelöscht.`))) return; p.dinge = p.dinge.filter((q) => q !== d); p.orte = p.orte.filter((o) => o[0] !== d.id); ding = p.dinge[0]?.id || null; ort = -1; neu(); alles(); } } }, icon('trash'), h('span', { text: 'Löschen' })))];
    const oben = box.scrollTop; box.replaceChildren(...teile.filter(Boolean)); box.scrollTop = box.dataset.d === d.id ? oben : 0; box.dataset.d = d.id;
  }
  const bildWahl = () => sheet('Bild wählen', (b, close) => { b.append(h('div.stbilder', null, ...p.bilder.map((x) => h('button', { on: { click: () => close(x.id) } }, zeigeBild(x, 48), h('small', { text: x.name })))), h('h4', { text: 'Bilder-Kiste' }), h('div.stbilder', null, ...KISTE.map((x) => h('button', { on: { click: () => { const id = 'b-' + x.k; if (!p.bilder.some((q) => q.id === id)) p.bilder.push(ausKiste(x.k)); close(id); } } }, zeigeBild(BILDER[x.k], 48), h('small', { text: x.name }))))); }, { wide: true });
  // Funktion hinzufügen. Fehlt dafür etwas (Physik, Auslöser), wird es gleich mit eingestellt.
  async function neueFunktion(d, neu, alles) {
    const da = new Set((d.fn || []).map((f) => f.s)), text = d.text != null;
    const n = await sheet(`„${d.name}“ eine Funktion geben`, (b, close) => {
      b.append(h('div.stfliste', null, h('button.steigen', { on: { click: () => close('+') } }, h('b', { text: 'Eigenes Skript schreiben' }), h('small', { text: 'Du programmierst selbst in C#' })), ...p.skripte.filter((s) => !da.has(s.name) && /MonoBehaviour/.test(s.code)).map((s) => h('button', { on: { click: () => close(s.name) } }, h('b', { text: s.name }), h('small', { text: 'dein Skript' }))),
        ...BAUSTEINE.filter((x) => !da.has(x.name) && !p.skripte.some((s) => s.name === x.name) && (x.name === 'Punkte') === text).map((x) => h('button', { on: { click: () => close(x.name) } }, h('b', { text: x.titel }), h('small', { text: x.info })))));
    }, { wide: true });
    if (!n) return;
    if (n === '+') { const s = await neuesSkript(); if (!s) return; d.fn.push({ s, w: {} }); neu(); zuSkript = s; geh('code'); return; }
    d.fn.push({ s: n, w: {} }); const c = skriptVon(p, n), sag = [];
    if (/Laufen|Springen/.test(n) && d.koerper !== 2) { d.koerper = 2; sag.push('Physik ist jetzt an'); }
    if (/^(Einsammeln|Ziel|Zerstoerbar|Gefaehrlich|Antippen)$/.test(n) && !d.koerper) { d.koerper = 3; sag.push('Der Körper ist jetzt ein Auslöser'); }
    if (/^(Laufen|Leben)$/.test(n) && d.tag === 'Untagged') { d.tag = 'Player'; sag.push('Tag ist jetzt Player'); }
    if (/"Player"/.test(c) && n !== 'Leben' && !p.dinge.some((q) => q.tag === 'Player')) sag.push('Gib deiner Figur noch den Tag „Player“');
    if (sag.length) toast(sag.join('. ') + '.', 3600); neu(); alles();
  }
  async function neuesSkript(vorschlag = '') {
    const roh = await promptSheet('Neues Skript', { label: 'Name (ein Wort, ohne Leerzeichen)', value: vorschlag, placeholder: 'z. B. Gegner', ok: 'Anlegen' }); if (!roh) return null;
    let n = roh.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').replace(/\W/g, ''); n = n.replace(/^\d+/, ''); if (!n) { toast('Der Name braucht mindestens einen Buchstaben.'); return null; }
    n = n[0].toUpperCase() + n.slice(1); if (p.skripte.some((s) => s.name === n) || baustein(n) || /^(Engine|Szene|Camera|Random|Input|Time|Transform|GameObject|Component|Sprite|Color|Ton|Nachricht|Vector[23]|Mathf|Debug|Scene|Console)$/.test(n)) { toast(`Den Namen ${n} gibt es schon. Nimm einen anderen.`); return null; }
    p.skripte.push({ name: n, code: NEUES_SKRIPT(n) }); geaendert(); return n;
  }
  async function zeigCode(b, d, f) {
    const w = await sheet(b.titel, (body, close) => body.append(h('p.calm', { text: 'So sieht die Funktion in C# aus. Die public-Felder oben sind die Regler im Studio.' }), zeilen(b.code), h('div.dvwahl', null, h('button.btn.primary', { on: { click: () => close(1) } }, icon('edit'), h('span', { text: 'Kopieren und umbauen' })))), { wide: true });
    if (!w) return; let n = 'Mein' + b.name; for (let i = 2; p.skripte.some((s) => s.name === n); i++) n = 'Mein' + b.name + i;
    p.skripte.push({ name: n, code: 'using UnityEngine;\n\n' + b.code.replace(new RegExp(`\\bclass ${b.name}\\b`), `class ${n}`) + '\n' }); f.s = n; geaendert(); zuSkript = n; geh('code'); toast(`„${d.name}“ benutzt jetzt deine Kopie ${n}.`);
  }

  // ---- Malen ----
  let farbe = 'p', stift = 'stift', spiegel = false;
  function malen() {
    let b = p.bilder.find((q) => q.id === zuMalen) || bildVon(p, Dv() || {}) || p.bilder[0]; if (!b) { b = { id: neuId(), name: 'Bild 1', g: 16, f: [leer(16)] }; p.bilder.push(b); geaendert(); } zuMalen = b.id; let nr = 0;
    const c = h('canvas.stmal', { 'aria-label': 'Malfläche' }), x = c.getContext('2d'), rahmen = h('div.stmalrahmen', null, c), liste = h('div.stdinge'), rechts = h('div.steig'), einzel = h('div.steinzel'); let px = 20;
    const zeichne = () => {
      const g = b.g; c.width = c.height = g * px; x.imageSmoothingEnabled = false; for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) { x.fillStyle = (i + j) % 2 ? '#d9deea' : '#eef1f7'; x.fillRect(i * px, j * px, px, px); }
      if (nr > 0) { x.globalAlpha = 0.25; x.drawImage(leinwand(b.f[nr - 1], g), 0, 0, c.width, c.height); x.globalAlpha = 1; } x.drawImage(leinwand(b.f[nr], g), 0, 0, c.width, c.height);
      x.strokeStyle = 'rgba(40,50,90,.16)'; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < g; i++) { x.moveTo(i * px + 0.5, 0); x.lineTo(i * px + 0.5, c.height); x.moveTo(0, i * px + 0.5); x.lineTo(c.width, i * px + 0.5); } x.stroke(); if (spiegel) { x.strokeStyle = '#d33a3a'; x.beginPath(); x.moveTo(c.width / 2, 0); x.lineTo(c.width / 2, c.height); x.stroke(); }
    };
    const messen = () => { const r = rahmen.getBoundingClientRect(); if (!r.width) return; const s = Math.max(4, Math.floor(Math.min(r.width - 8, r.height - 8) / b.g)), d = Math.min(2, devicePixelRatio || 1); px = Math.round(s * d); c.style.width = c.style.height = s * b.g + 'px'; zeichne(); }; const ro = new ResizeObserver(messen); ro.observe(rahmen); aufr.push(() => ro.disconnect());
    const setz = (i, j, f) => { const g = b.g; if (i < 0 || j < 0 || i >= g || j >= g) return; const a = [...b.f[nr]]; a[j * g + i] = f; if (spiegel) a[j * g + g - 1 - i] = f; b.f[nr] = a.join(''); };
    let alt = null;
    const wo = (e) => { const r = c.getBoundingClientRect(); return [Math.floor(((e.clientX - r.left) / r.width) * b.g), Math.floor(((e.clientY - r.top) / r.height) * b.g)]; };
    const mal = (e) => { const [i, j] = wo(e), f = stift === 'weg' ? '.' : farbe, [a, o] = alt || [i, j], n = Math.max(1, Math.abs(i - a), Math.abs(j - o)); for (let s = 0; s <= n; s++) setz(Math.round(a + ((i - a) * s) / n), Math.round(o + ((j - o) * s) / n), f); alt = [i, j]; zeichne(); };
    const fuellen = (i, j) => { const g = b.g, a = [...b.f[nr]], von = a[j * g + i]; if (von === farbe || von === undefined) return; const st = [[i, j]]; while (st.length) { const [u, v] = st.pop(); if (u < 0 || v < 0 || u >= g || v >= g || a[v * g + u] !== von) continue; a[v * g + u] = farbe; st.push([u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]); } b.f[nr] = a.join(''); zeichne(); };
    c.addEventListener('pointerdown', (e) => { e.preventDefault(); c.setPointerCapture(e.pointerId); const [i, j] = wo(e); if (stift === 'fuellen') { fuellen(i, j); fertig(); return; } if (stift === 'pick') { const f = b.f[nr][j * b.g + i]; if (f && f !== '.') { farbe = f; stift = 'stift'; bau(); } return; } alt = null; mal(e); alt = [i, j]; });
    c.addEventListener('pointermove', (e) => { if (alt) for (const q of e.getCoalescedEvents?.() || [e]) mal(q); }); const los = () => { if (alt) { alt = null; fertig(); } }; c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los);
    const fertig = () => { geaendert(); klein(); };
    const klein = () => { liste.replaceChildren(h('div.stlkopf', null, h('h3', { text: 'Bilder' }), h('button.btn.small', { on: { click: async () => { const n = await sheet('Neues Bild', (bd, close) => bd.append(h('p.calm', { text: 'Wie fein soll das Bild sein? 16 passt fast immer, 1 Feld im Level ist 16 Pixel groß.' }), h('div.dvwahl', null, ...[8, 16, 32].map((g) => h('button.btn' + (g === 16 ? '.primary' : ''), { on: { click: () => close(g) } }, h('span', { text: `${g} × ${g}` })))))); if (!n) return; const q = { id: neuId(), name: `Bild ${p.bilder.length + 1}`, g: n, f: [leer(n)] }; p.bilder.push(q); zuMalen = q.id; geaendert(); zeig(); } } }, icon('plus'), h('span', { text: 'Neu' }))), ...p.bilder.map((q) => h('button.stding' + (q === b ? '.on' : ''), { on: { click: () => { zuMalen = q.id; zeig(); } } }, zeigeBild(q, 34), h('span', null, h('b', { text: q.name }), h('small', { text: `${q.g} × ${q.g}${q.f.length > 1 ? `, ${q.f.length} Bilder` : ''}` })))));
      einzel.replaceChildren(...b.f.map((f, i) => h('button' + (i === nr ? '.on' : ''), { 'aria-label': `Bild ${i + 1}`, on: { click: () => { nr = i; klein(); zeichne(); } } }, zeigeBild({ g: b.g, f: [f] }, 40))), b.f.length < 8 ? h('button.stnoch', { 'aria-label': 'Nächstes Bewegungsbild', on: { click: () => { b.f.splice(nr + 1, 0, b.f[nr]); nr++; geaendert(); klein(); zeichne(); } } }, icon('plus')) : '', b.f.length > 1 ? h('button.stnoch', { 'aria-label': 'Dieses Bewegungsbild löschen', on: { click: () => { b.f.splice(nr, 1); nr = Math.max(0, nr - 1); geaendert(); klein(); zeichne(); } } }, icon('trash')) : ''); };
    const verschiebe = (dx, dy) => { const g = b.g, a = b.f[nr]; let n = ''; for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) n += a[((j - dy + g) % g) * g + ((i - dx + g) % g)]; b.f[nr] = n; zeichne(); fertig(); };
    function bau() {
      rechts.replaceChildren(h('input.field.stname', { value: b.name, 'aria-label': 'Name', on: { change: (e) => { b.name = e.target.value.trim() || b.name; geaendert(); klein(); } } }),
        h('div.stpal', { role: 'group', 'aria-label': 'Farben' }, ...FARBEN.map((f, i) => h('button' + (ZEICHEN[i] === farbe && stift !== 'weg' ? '.on' : ''), { 'aria-label': `Farbe ${i + 1}`, style: { background: f }, on: { click: () => { farbe = ZEICHEN[i]; if (stift === 'weg' || stift === 'pick') stift = 'stift'; bau(); } } }))),
        h('h3', { text: 'Bewegung' }), h('p.calm', { text: 'Mehrere Bilder hintereinander werden im Spiel zur Animation.' }), einzel,
        h('div.dvwahl', null, h('button.btn.small', { on: { click: () => { b.f[nr] = leer(b.g); zeichne(); fertig(); } } }, h('span', { text: 'Leeren' })), h('button.btn.small.danger', { disabled: p.bilder.length < 2, on: { click: async () => { const n = p.dinge.filter((d) => d.bild === b.id).length; if (n && !(await confirmSheet('Bild löschen?', `${n === 1 ? 'Ein Ding benutzt' : n + ' Dinge benutzen'} dieses Bild und wird dann unsichtbar.`))) return; p.bilder = p.bilder.filter((q) => q !== b); zuMalen = null; geaendert(); zeig(); } } }, icon('trash'), h('span', { text: 'Bild löschen' }))));
      wz.replaceChildren(...[['stift', 'pen', 'Stift'], ['weg', 'eraser', 'Radierer'], ['fuellen', 'paint', 'Füllen'], ['pick', 'loupe', 'Farbe aufnehmen']].map(([w, ic, t]) => h('button.icbtn' + (stift === w ? '.on' : ''), { 'aria-label': t, title: t, 'aria-pressed': String(stift === w), on: { click: () => { stift = w; bau(); } } }, icon(ic))), h('button.icbtn' + (spiegel ? '.on' : ''), { 'aria-label': 'Spiegeln', title: 'Links und rechts gleich', 'aria-pressed': String(spiegel), on: { click: () => { spiegel = !spiegel; bau(); zeichne(); } } }, icon('swap')), ...[['left', -1, 0, 'links'], ['right', 1, 0, 'rechts']].map(([ic, dx, dy, t]) => h('button.icbtn', { 'aria-label': `Nach ${t} schieben`, on: { click: () => verschiebe(dx, dy) } }, icon(ic))), h('button.icbtn', { 'aria-label': 'Nach unten schieben', on: { click: () => verschiebe(0, 1) } }, icon('down')));
    }
    const wz = h('div.stleiste'); bau(); klein(); return [liste, h('div.stmitte', null, wz, rahmen), rechts];
  }

  // ---- Code ----
  function code() {
    const liste = h('div.stdinge'), hilfe = h('div.steig'), s = p.skripte.find((q) => q.name === zuSkript) || p.skripte[0]; zuSkript = s?.name || null;
    liste.replaceChildren(h('div.stlkopf', null, h('h3', { text: 'Deine Skripte' }), h('button.btn.small', { on: { click: async () => { const n = await neuesSkript(); if (n) { zuSkript = n; zeig(); } } } }, icon('plus'), h('span', { text: 'Neu' }))), ...p.skripte.map((q) => { const wer = p.dinge.filter((d) => d.fn?.some((f) => f.s === q.name)).map((d) => d.name); return h('button.stding' + (q === s ? '.on' : ''), { on: { click: () => { zuSkript = q.name; zeig(); } } }, h('span.stleer', null, icon('code')), h('span', null, h('b', { text: q.name }), h('small', { text: wer.length ? 'an ' + wer.join(', ') : 'noch an keinem Ding' }))); }));
    if (!s) return [liste, h('div.stmitte.stleerseite', null, h('h2', { text: 'Noch kein eigenes Skript' }), h('p', { text: 'Tipp auf „Neu“, oder nimm in der Szene eine fertige Funktion, tipp auf „C#-Code ansehen“ und bau sie um.' })), hilfe];
    const ed = editor(s.code, { ohneStart: true }); let u = 0; ed.ta.removeAttribute('rows'); const merk = () => { s.code = ed.ta.value; clearTimeout(u); u = setTimeout(geaendert, 700); }; ed.ta.addEventListener('input', merk); aufr.push(() => { clearTimeout(u); if (s.code !== ed.ta.value) s.code = ed.ta.value; geaendert(); }); const tas = ed.el.querySelector('.cdkeys'); tas.addEventListener('pointerup', merk); tas.addEventListener('pointerdown', () => setTimeout(merk, 0));
    const einf = (t) => { const ta = ed.ta, q = ta.selectionStart, z = ta.value.slice(ta.value.lastIndexOf('\n', q - 1) + 1, q), tief = z.match(/^\s*/)[0]; ta.focus(); ta.setRangeText(t.split('\n').join('\n' + tief), q, ta.selectionEnd, 'end'); merk(); };
    hilfe.replaceChildren(h('h3', { text: 'Unity-Spicker' }), h('p.calm', { text: 'Antippen setzt den Befehl an deine Schreibmarke.' }), ...SPICK.map(([t, c2]) => h('button.stspick', { on: { click: () => einf(c2) } }, h('b', { text: t }), h('code', { text: c2 }))));
    setTimeout(() => { if (sprung) { ed.zeile(sprung[0], sprung[1]); sprung = null; } }, 30);
    return [liste, h('div.stmitte.stcode', null, h('div.stleiste', null, h('b', { text: s.name + '.cs' }), h('button.btn.small', { on: { click: () => anDing(s) } }, icon('plus'), h('span', { text: 'An ein Ding hängen' })), h('button.icbtn', { 'aria-label': 'Skript löschen', on: { click: async () => { if (!(await confirmSheet('Skript löschen?', `„${s.name}“ wird gelöscht und von allen Dingen entfernt.`))) return; p.skripte = p.skripte.filter((q) => q !== s); p.dinge.forEach((d) => { d.fn = (d.fn || []).filter((f) => f.s !== s.name); }); ed.ta.value = s.code; zuSkript = null; geaendert(); zeig(); } } }, icon('trash'))), ed.el), hilfe];
  }
  let sprung = null;
  async function anDing(s) { const id = await sheet(`„${s.name}“ anhängen an`, (b, close) => b.append(p.dinge.length ? h('div.stbilder', null, ...p.dinge.map((d) => h('button', { on: { click: () => close(d.id) } }, thumb(p, d, 48), h('small', { text: d.name })))) : h('p.calm', { text: 'Leg in der Szene erst ein Ding an.' })), { wide: true }); const d = p.dinge.find((q) => q.id === id); if (!d) return; if (d.fn.some((f) => f.s === s.name)) { toast('Das hängt dort schon.'); return; } d.fn.push({ s: s.name, w: {} }); geaendert(); zeig(); toast(`${d.name} hat jetzt das Skript ${s.name}.`); }

  // ---- Spielen ----
  async function spielen() {
    weg(); clearTimeout(uhr); sichern(); document.activeElement?.blur?.(); let lauf = null, da = false;
    const c = h('canvas.stspiel'), kons = h('div.stkons', { hidden: true }), nach = h('div.stnach', { 'aria-live': 'polite' }), lade = h('p.stlade', { text: 'Dein Spiel wird gebaut …' }), knopf = h('div.stknopf'), logb = h('button.icbtn', { 'aria-label': 'Konsole', on: { click: () => { kons.hidden = !kons.hidden; } } }, icon('list'));
    const box = h('div.stlauf', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Spiel läuft' }, c, nach, lade, h('div.stoben', null, h('button.btn', { on: { click: aus } }, icon('stop'), h('span', { text: 'Stopp' })), h('button.icbtn', { 'aria-label': 'Von vorn', on: { click: () => { aus(); spielen(); } } }, icon('rotate')), logb), knopf, kons); el.append(box); let start = 0;
    const kd = (e) => { if (e.key === 'Escape') { aus(); return; } const t = TASTE(e); if (t && lauf && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); lauf.taste(t, true); } }, ku = (e) => { const t = TASTE(e); if (t) lauf?.taste(t, false); };
    addEventListener('keydown', kd); addEventListener('keyup', ku); let nt = 0;
    function aus() { if (da) return; da = true; const gut = start && performance.now() - start > 2000; lauf?.stopp(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); box.remove(); if (!el.isConnected) return; if (gut) p.lief = true; zeig(); if (gut && p.auftrag && !p.geschafft && pruefe(p).every((x) => x[1])) { p.geschafft = true; speichern(); onGeschafft?.(p.auftrag); zeigAuftrag(true); } }
    const zeile = (t, k) => { kons.append(h('span.' + (k || 'cs7'), { text: t })); while (kons.childNodes.length > 400) kons.firstChild.remove(); kons.scrollTop = kons.scrollHeight; };
    lauf = await starte(p, { canvas: c, log: (t, k) => { logb.classList.add('on'); zeile(t, k); }, laden: (n, von) => { lade.textContent = n === null ? 'Dein Spiel wird gebaut …' : von ? `C# wird geladen … ${n} von ${von} Teilen` : 'C# wird geladen (nur beim ersten Mal, ca. 27 MB) …'; }, los: () => { lade.remove(); start = performance.now(); },
      nachricht: (t) => { nach.replaceChildren(h('b', { text: t })); clearTimeout(nt); nt = setTimeout(() => nach.replaceChildren(), 3500); }, merk: (k, w) => { (p.merk ||= {})[k] = w; speichern(); },
      ende: (r) => { if (da) return; start = 0; if (r.probleme || r.fehler?.length || r.art === 'schleife') { da = true; removeEventListener('keydown', kd); removeEventListener('keyup', ku); box.remove(); zeig(); problem(r); } else aus(); } }).catch((e) => { aus(); toast(e.message, 5000); return null; });
    if (!lauf || da) return;
    const K = { 276: ['left', 'Links'], 275: ['right', 'Rechts'], 273: ['wind', 'Hoch'], 274: ['down', 'Runter'], 32: [null, 'Leertaste', '␣'], 13: [null, 'Enter', '⏎'] }, tb = (t) => { const [ic, l, z] = K[t] || [null, String.fromCharCode(t).toUpperCase(), String.fromCharCode(t).toUpperCase()]; const b = h('button.sttaste.t' + t, { 'aria-label': l }, ic && ic !== 'wind' ? icon(ic) : ic === 'wind' ? h('span.sthoch', null, icon('down')) : h('span', { text: z })); const an = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('an'); lauf.taste(t, true); }, ab = () => { b.classList.remove('an'); lauf.taste(t, false); }; b.addEventListener('pointerdown', an); b.addEventListener('pointerup', ab); b.addEventListener('pointercancel', ab); b.addEventListener('contextmenu', (e) => e.preventDefault()); return b; };
    const tt = [...lauf.tasten].filter((t) => t !== 304 && t !== 27), kreuz = [276, 273, 274, 275].filter((t) => tt.includes(t)); knopf.append(h('div.stkreuz', null, ...kreuz.map(tb)), h('div.stak', null, ...tt.filter((t) => !kreuz.includes(t) && ![97, 100, 119, 115].includes(t)).slice(0, 4).map(tb)));
  }
  // Fehler: verständlich zeigen, zur Zeile springen, an die Dev-Schule melden
  async function problem(r) {
    const f = r.fehler?.[0];
    if (f && f.eigen !== undefined) onFehler?.(r.fehler.filter((x) => x.eigen).map((x) => (/^CS\d/.test(x.id) ? `${x.text} (${x.id})` : `${x.id}: ${x.text}`)), p.skripte.find((s) => s.name === f.skript)?.code || '');
    if (r.art === 'schleife') onFehler?.(['schleife'], '');
    const w = await sheet(r.probleme ? 'Da passt noch etwas nicht' : r.art === 'schleife' ? 'Das Spiel hängt' : r.art === 'schreibfehler' ? 'Das Skript hat noch einen Fehler' : 'Das Spiel ist abgestürzt', (b, close) => {
      if (r.probleme) b.append(...r.probleme.map((t) => h('p', { text: t })));
      else if (r.art === 'schleife') b.append(h('p', { text: 'Ein Skript kommt nicht aus einer Schleife heraus. In Unity läuft Update schon 60-mal pro Sekunde. Eine while-Schleife, die auf etwas wartet, brauchst du dort nicht.' }));
      else for (const x of r.fehler.slice(0, 4)) b.append(h('div.stfehler', null, h('b', { text: x.skript ? `${x.skript}, Zeile ${x.zeile}` : 'Im Studio' }), h('p', { text: x.text }), x.tipp ? h('p.calm', { text: x.tipp }) : null, x.id === 'CS1612' ? h('p.calm', { text: 'transform.position.x kann man nicht einzeln ändern. Schreib: transform.position = new Vector3(neuesX, transform.position.y, 0);' }) : null, /MissingComponent|NullReference/.test(x.id) ? h('p.calm', { text: 'Oft fehlt ein Teil am Ding: Für GetComponent<Rigidbody2D>() muss der Körper auf „Physik“ stehen.' }) : null, x.eigen ? h('button.btn.small', { on: { click: () => close(x) } }, icon('code'), h('span', { text: 'Zur Zeile' })) : null));
    });
    if (w?.skript) { zuSkript = w.skript; sprung = [w.zeile, w.spalte || 1]; geh('code'); }
  }
  document.body.append(el); zeig();
}
const SPICK = [['Bewegen', 'transform.position += new Vector3(1, 0, 0) * Time.deltaTime;'], ['Taste gedrückt?', 'if (Input.GetKeyDown(KeyCode.Space))\n{\n    \n}'], ['Pfeiltasten', 'float x = Input.GetAxisRaw("Horizontal");'], ['Physik holen', 'Rigidbody2D rb = GetComponent<Rigidbody2D>();'], ['Tempo setzen', 'rb.linearVelocity = new Vector2(5, rb.linearVelocity.y);'], ['Berührt (Auslöser)', 'void OnTriggerEnter2D(Collider2D c)\n{\n    if (c.CompareTag("Player"))\n    {\n        \n    }\n}'], ['Zusammenstoß', 'void OnCollisionEnter2D(Collision2D c)\n{\n    Debug.Log(c.gameObject.name);\n}'],
  ['Löschen', 'Destroy(gameObject);'], ['Neues Ding bauen', 'Instantiate(vorlage, transform.position, Quaternion.identity);'], ['Ding finden', 'GameObject spieler = GameObject.FindWithTag("Player");'], ['Abstand', 'float d = Vector2.Distance(transform.position, spieler.transform.position);'], ['Zufallszahl', 'int n = Random.Range(1, 7);'], ['Farbe ändern', 'GetComponent<SpriteRenderer>().color = Color.red;'], ['Text ändern', 'GetComponent<TMP_Text>().text = "Hallo";'], ['In 2 Sekunden', 'Invoke("MeineMethode", 2);'], ['Warten (Coroutine)', 'IEnumerator Warte()\n{\n    yield return new WaitForSeconds(1);\n    Debug.Log("fertig");\n}'], ['Etwas ausgeben', 'Debug.Log("Hier bin ich");'], ['Neu starten', 'SceneManager.LoadScene(0);'], ['Ton (nur hier)', 'Ton.Spiele("muenze");']];
