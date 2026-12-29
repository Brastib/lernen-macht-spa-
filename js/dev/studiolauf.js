// Spiele-Studio: aus einem Projekt C#-Code machen, starten, zeichnen und Tasten schicken.
// Projekt: { id, titel, himmel, bilder: [{ id, name, g, f }], dinge: [Ding], orte: [[Ding-id, x, y]], skripte: [{ name, code }], merk }
// Ding: { id, name, bild, tag, gr, koerper: 0 keiner · 1 fest · 2 Physik · 3 Auslöser, schwer, schicht, fn: [{ s: Skriptname, w: {Feld: Wert} }], text?, farbe?, fest? }
import { runCsharp, stopCsharp, liveCsharp, tippZu } from '../csharp.js';
import { baustein, felder } from './bausteine.js';
import { leinwand, umriss } from './pixel.js';

let engine = null;
async function engineText() { if (!engine) { const r = await fetch(new URL('./cs/engine.cs', import.meta.url)); if (!r.ok) throw new Error('Engine nicht geladen'); engine = await r.text(); } return engine; }
export const skriptVon = (p, n) => p.skripte.find((s) => s.name === n)?.code ?? baustein(n)?.code ?? null;
const F = (n) => { const x = Number(n); return (Number.isFinite(x) ? String(Math.round(x * 1000) / 1000) : '0') + 'f'; };
const Q = (s) => JSON.stringify(String(s ?? '')).replace(/[\u2028\u2029]/g, ' ');

// Fertiger Code + Liste, welche Zeilen zu welchem Skript gehören
export function baue(p, eng) {
  const teile = [], probleme = [], genutzt = new Set(p.skripte.map((s) => s.name));
  const nimm = (n) => { if (genutzt.has(n)) return; const b = baustein(n); if (b) { genutzt.add(n); if (b.braucht) nimm(b.braucht); } };
  for (const d of p.dinge) for (const f of d.fn || []) { if (skriptVon(p, f.s) === null) probleme.push(`Bei „${d.name}“ fehlt das Skript „${f.s}“.`); else if (!new RegExp(`\\bclass\\s+${f.s}\\b`).test(skriptVon(p, f.s))) probleme.push(`Im Skript „${f.s}“ muss die Klasse auch ${f.s} heißen, sonst findet das Studio sie nicht.`); nimm(f.s); }
  for (const s of p.skripte) for (const m of s.code.matchAll(/\b(\w+)\b/g)) if (baustein(m[1])) nimm(m[1]);   // eigenes Skript benutzt einen Baustein, z. B. Punkte.stand
  const quellen = [...genutzt].map((n) => ({ name: n, code: skriptVon(p, n), eigen: p.skripte.some((s) => s.name === n) }));
  let zeile = 1; const karte = [], usings = new Set(['System.Collections']);
  for (const q of quellen) { const c = q.code.replace(/^[ \t]*using\s+([\w.]+)\s*;/gm, (_, u) => { if (!/^(UnityEngine|TMPro)/.test(u)) usings.add(u); return ''; }), n = c.split('\n').length; karte.push({ name: q.name, eigen: q.eigen, von: zeile, bis: zeile + n - 1 }); teile.push(c); zeile += n; }
  // Szene
  const bi = new Map(p.bilder.map((b, i) => [b.id, i])), di = new Map(p.dinge.map((d, i) => [d.id, i])), s = []; let weit = 1;
  s.push('public static class Szene {');
  p.dinge.forEach((d, i) => s.push(`static GameObject V${i};`));
  p.dinge.forEach((d, i) => {
    s.push(`static void D${i}(GameObject o) { Engine.Objekt(o, ${Q(d.tag || 'Untagged')}, ${d.text != null ? -1 : bi.get(d.bild) ?? -1}, 0f, 0f, ${F(d.gr || 1)}, ${d.text != null ? 0 : d.koerper | 0}, ${F(d.schwer ?? 1)}, ${d.schicht | 0});`);
    if (d.text != null) { const c = d.farbe || '#ffffff', n = (a) => F(parseInt(c.slice(a, a + 2), 16) / 255); s.push(`{ var t = o.AddComponent<TextMeshPro>(); t.text = ${Q(d.text)}; t.color = new Color(${n(1)}, ${n(3)}, ${n(5)}); t.fest = ${!!d.fest}; }`); }
    for (const f of d.fn || []) {
      const c = skriptVon(p, f.s); if (c === null) continue; const fe = felder(c);
      s.push(`{ var c = o.AddComponent<${f.s}>(); ${fe.filter((x) => f.w && f.w[x.name] !== undefined && f.w[x.name] !== null).map((x) => { const w = f.w[x.name]; return `c.${x.name} = ${x.typ === 'float' ? F(w) : x.typ === 'int' ? Math.round(Number(w) || 0) : x.typ === 'bool' ? !!w : x.typ === 'string' ? Q(w) : x.typ === 'GameObject' ? (di.has(w) ? `V${di.get(w)}` : 'null') : bi.has(w) ? `Engine.bilder[${bi.get(w)}]` : 'null'};`; }).join(' ')} }`);
    }
    s.push('}');
  });
  s.push('public static void Bauen() {');
  const h = p.himmel || '#7cc0ff', n = (a) => F(parseInt(h.slice(a, a + 2), 16) / 255); s.push(`Camera.main.backgroundColor = new Color(${n(1)}, ${n(3)}, ${n(5)});`);
  for (const b of p.bilder) { const [l, o, w, ho] = umriss(b.f[0], b.g); s.push(`Engine.Bild(${Q(b.name)}, ${b.f.length}, ${F(w / 16)}, ${F(ho / 16)}, ${F((l + w / 2 - b.g / 2) / 16)}, ${F((b.g / 2 - o - ho / 2) / 16)});`); }
  for (const [k, w] of Object.entries(p.merk || {})) s.push(`PlayerPrefs.d[${Q(k)}] = ${Q(w)};`);
  p.dinge.forEach((d, i) => { if (!istKachel(d)) s.push(`V${i} = Engine.Vorlage(${Q(d.name)}, D${i});`); });
  p.dinge.forEach((d, i) => {
    const o = p.orte.filter((x) => x[0] === d.id); if (!o.length) return;
    if (istKachel(d)) { const b = p.bilder.find((x) => x.id === d.bild); if (!b) return; weit = Math.max(weit, (b.g / 16) * (d.gr || 1)); s.push(`Engine.Kacheln(${Q(d.name)}, ${Q(d.tag || 'Untagged')}, ${bi.get(d.bild)}, ${F(d.gr || 1)}, ${d.koerper | 0}, ${d.schicht | 0}, new int[] { ${o.map((x) => `${Math.round(x[1] * 100)}, ${Math.round(x[2] * 100)}`).join(', ')} });`); }
    else for (const x of o) s.push(`Engine.Setze(${Q(d.name)}, D${i}, ${F(x[1])}, ${F(x[2])});`);
  });
  s.push(`Engine.Reichweite(${F(weit)});`, '} }');
  teile.push(s.join('\n'), eng);
  return { code: [...usings].map((u) => `using ${u}; `).join('') + teile.join('\n'), karte, probleme, tasten: tasten(quellen, p) };
}
export const istKachel = (d) => !(d.fn || []).length && d.text == null && (d.koerper | 0) !== 2;
// Welche Knöpfe braucht das Spiel auf dem Bildschirm?
const CODE = { Space: 32, Return: 13, Escape: 27, UpArrow: 273, DownArrow: 274, RightArrow: 275, LeftArrow: 276, LeftShift: 304 };
const kc = (n) => CODE[n] ?? (/^[A-Z]$/.test(n) ? n.toLowerCase().charCodeAt(0) : /^Alpha\d$/.test(n) ? n.charCodeAt(5) : 0);
function tasten(quellen, p) {
  // Was ein Baustein nur auf Wunsch benutzt, zählt auch nur dann
  const hoch = p.dinge.some((d) => (d.fn || []).some((f) => f.s === 'Laufen' && f.w?.auchHoch)), code = quellen.map((q) => q.eigen ? q.code : q.name === 'Springen' ? 'KeyCode.Space' : q.name === 'Laufen' && !hoch ? q.code.replace('"Vertical"', '') : q.code).join('\n');
  const c = code.replace(/\/\/.*$/gm, ''), t = new Set([...c.matchAll(/KeyCode\.(\w+)/g)].map((m) => kc(m[1])).filter(Boolean));
  if (/GetAxis(Raw)?\("Horizontal"\)/.test(c)) { t.add(276); t.add(275); } if (/GetAxis(Raw)?\("Vertical"\)/.test(c)) { t.add(273); t.add(274); }
  if (/"Jump"/.test(c)) t.add(32);
  return t;
}
export const TASTE = (e) => ({ ' ': 32, Enter: 13, Escape: 27, ArrowUp: 273, ArrowDown: 274, ArrowRight: 275, ArrowLeft: 276, Shift: 304 })[e.key] ?? (/^[a-z0-9]$/i.test(e.key) ? e.key.toLowerCase().charCodeAt(0) : 0);

// ---------- Töne, klein und selbst gemacht ----------
let ac = null;
export function ton(n) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const T = { muenze: [[988, 0, 0.07], [1319, 0.07, 0.16]], sprung: [[300, 0, 0.14, 620]], treffer: [[220, 0, 0.18, 90, 'sawtooth']], bumm: [[130, 0, 0.32, 40, 'square']], sieg: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.3]], klick: [[660, 0, 0.05, 420]] }[n]; if (!T) return;
    for (const [f, ab, d, bis, art] of T) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + ab; o.type = art || 'square'; o.frequency.setValueAtTime(f, t); if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + d); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); }
  } catch (e) { /* ohne Ton weiter */ }
}

// ---------- Zeichnen ----------
export const SICHT = [16, 10];   // so viele Einheiten sind mindestens zu sehen
export function maler(canvas, p) {
  const x = canvas.getContext('2d'); let kacheln = new Map(), bild = null, wartet = false, W = 0, H = 0, basis = 50;
  const messen = () => { const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = canvas.width = Math.max(1, Math.round(r.width * d)); H = canvas.height = Math.max(1, Math.round(r.height * d)); basis = Math.min(W / SICHT[0], H / SICHT[1]); if (bild) malen(); };
  const ro = new ResizeObserver(messen); ro.observe(canvas); messen();
  const setze = (nr, n, wx, wy, sx, sy, w, flip, alpha, farbe, k) => {
    const b = p.bilder[nr]; if (!b) return; const g = (b.g / 16) * k; x.save(); x.translate(Math.round(wx), Math.round(wy)); if (w) x.rotate((-w * Math.PI) / 180); x.scale((flip & 1 ? -1 : 1) * sx, (flip & 2 ? -1 : 1) * sy); x.globalAlpha = alpha;
    let c = leinwand(b.f[n % b.f.length], b.g); if (farbe) c = gefaerbt(c, farbe); x.drawImage(c, -g / 2, -g / 2, g, g); x.restore();
  };
  const farben = new Map(), gefaerbt = (c, f) => { const s = f; let m = farben.get(c); if (!m) farben.set(c, (m = new Map())); if (m.has(s)) return m.get(s); if (m.size > 40) m.clear(); const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; const y = n.getContext('2d'); y.drawImage(c, 0, 0); y.globalCompositeOperation = 'multiply'; y.fillStyle = '#' + s; y.fillRect(0, 0, n.width, n.height); y.globalCompositeOperation = 'destination-in'; y.drawImage(c, 0, 0); m.set(s, n); return n; };
  function malen() {
    wartet = false; const { cx, cy, gr, himmel, dinge, texte } = bild, k = (basis * 5) / gr; x.imageSmoothingEnabled = false; x.fillStyle = himmel; x.fillRect(0, 0, W, H);
    const X = (a) => (a - cx) * k + W / 2, Y = (a) => (cy - a) * k + H / 2, rw = W / 2 / k + 2, rh = H / 2 / k + 2, takt = Math.floor(performance.now() / 260), l = [];
    for (const t of kacheln.values()) if (Math.abs(t.x - cx) < rw + t.gr && Math.abs(t.y - cy) < rh + t.gr) l.push(t); l.push(...dinge); l.sort((a, b) => a.s - b.s);
    for (const t of l) if (t.k) {   // Kacheln auf ganze Pixel legen, sonst gibt es feine Lücken
      const b = p.bilder[t.b]; if (!b) continue; const g = (b.g / 16) * t.gr / 2, x0 = Math.round(X(t.x - g)), y0 = Math.round(Y(t.y + g)); x.drawImage(leinwand(b.f[takt % b.f.length], b.g), x0, y0, Math.round(X(t.x + g)) - x0, Math.round(Y(t.y - g)) - y0);
    } else setze(t.b, t.n, X(t.x), Y(t.y), t.sx, t.sy, t.w, t.fl, t.al, t.f, k);
    for (const t of texte) { const g = Math.max(9, t.gr * (t.fest ? basis : k) * 0.6); x.font = `700 ${g}px "Atkinson Hyperlegible Next", system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = g / 6; x.lineJoin = 'round'; x.strokeStyle = 'rgba(10,12,25,.75)'; x.fillStyle = t.f; t.z.split('⏎').forEach((z, i) => { const a = t.fest ? t.x * basis + W / 2 : X(t.x), b = (t.fest ? H / 2 - t.y * basis : Y(t.y)) + i * g * 1.25; x.strokeText(z, a, b); x.fillText(z, a, b); }); }
  }
  return {
    neu() { kacheln = new Map(); },
    lies(zeilen, extra) {
      let da = false; const dinge = [], texte = [];
      for (const z of zeilen.split('\n')) {
        const t = z.split(' ');
        if (t[0] === 'o') { const v = t.map(Number), c = t[10]; dinge.push({ b: v[1], n: v[2], x: v[3] / 100, y: v[4] / 100, sx: v[5] / 100, sy: v[6] / 100, w: v[7], fl: v[8], s: v[9], f: c.startsWith('ffffff') ? null : c.slice(0, 6), al: parseInt(c.slice(6, 8), 16) / 255 }); }
        else if (t[0] === 'k') { const v = t.map(Number); kacheln.set(v[1], { b: v[2], x: v[3] / 100, y: v[4] / 100, gr: v[5] / 100, s: v[6], k: 1 }); }
        else if (t[0] === 'x') kacheln.delete(Number(t[1]));
        else if (t[0] === 't') { const v = t.map(Number); texte.push({ x: v[1] / 100, y: v[2] / 100, gr: v[3] / 100, fest: v[4] === 1, f: '#' + t[5], z: t.slice(6).join(' ') }); }
        else if (t[0] === 'b') { const v = t.map(Number); da = true; bild = { cx: v[1] / 100, cy: v[2] / 100, gr: v[3] / 100, himmel: '#' + t[4], dinge, texte }; }
        else if (t[0]) extra(t);
      }
      if (da && !wartet) { wartet = true; requestAnimationFrame(malen); }
      return da;
    },
    // Stelle auf dem Bildschirm → Einheiten ab der Mitte
    ort(e) { const r = canvas.getBoundingClientRect(), d = W / r.width; return [((e.clientX - r.left) * d - W / 2) / basis, (H / 2 - (e.clientY - r.top) * d) / basis]; },
    seite: () => Math.round((W / 2 / basis / 5) * 100),   // halbe Breite geteilt durch halbe Höhe der Kamera
    aus() { ro.disconnect(); },
  };
}

// ---------- Spiel starten ----------
// ui: { canvas, log(text, art), nachricht(t), merk(k, w), ende(ergebnis) }. Gibt { stopp(), taste(code, an), tasten } zurück.
export async function starte(p, ui) {
  const eng = await engineText(), b = baue(p, eng);
  if (b.probleme.length) { ui.ende({ probleme: b.probleme }); return null; }
  const m = maler(ui.canvas, p), halt = new Set(); let zx = 0, zy = 0, unten = 0, zuletzt = 0, aus = false, laeuft = false, bilder = 0, fehlt = null;
  const sende = (ev = '') => liveCsharp(`${[...halt].join(',')};${Math.round(zx * 100)};${Math.round(zy * 100)};${unten};${m.seite()}|${ev}`);
  const taste = (c, an) => { if (!c || halt.has(c) === an) return; an ? halt.add(c) : halt.delete(c); sende((an ? 'k' : 'K') + c + ';'); };
  const zeiger = (e, art) => { [zx, zy] = m.ort(e); if (art === 1) unten = 1; if (art === 2) unten = 0; sende(art === 1 ? 'm;' : art === 2 ? 'M;' : ''); };
  const hoer = [['pointerdown', (e) => { e.preventDefault(); ui.canvas.setPointerCapture?.(e.pointerId); zeiger(e, 1); }], ['pointermove', (e) => zeiger(e, 0)], ['pointerup', (e) => zeiger(e, 2)], ['pointercancel', (e) => zeiger(e, 2)]];
  for (const [n, f] of hoer) ui.canvas.addEventListener(n, f);
  // Kommt lange kein Bild, steckt ein Skript in einer Endlosschleife
  const wache = setInterval(() => { if (laeuft && !document.hidden && performance.now() - zuletzt > 4000) { fehlt = 'schleife'; stopCsharp(); } }, 500);
  const fertig = (r) => { if (aus) return; aus = true; clearInterval(wache); m.aus(); for (const [n, f] of hoer) ui.canvas.removeEventListener(n, f); ui.ende(r); };
  let erg = null;
  runCsharp(b.code, {
    aus: (t, k) => ui.log(t, k), laden: (n, von) => ui.laden?.(n, von), leeren() {}, stelle() {},
    roh: (t) => { zuletzt = performance.now(); if (t === 'a') { m.neu(); laeuft = true; return; } if (m.lies(t, (x) => { if (x[0] === 's') ton(x[1]); else if (x[0] === 'n') ui.nachricht(x.slice(1).join(' ')); else if (x[0] === 'p') ui.merk(x[1], x.slice(2).join(' ')); })) { bilder++; if (bilder === 1) ui.los?.(); } },
    fertig: (r) => { erg = r; },
  }, null, `;0;0;0;${m.seite()}|`).then(() => {
    const f = (erg?.meldungen || []).filter((x) => x.fehler).map((x) => { const q = b.karte.find((k) => x.zeile >= k.von && x.zeile <= k.bis); return { ...x, skript: q?.name, eigen: q?.eigen, zeile: q ? x.zeile - q.von + 1 : 0, tipp: tippZu(x.id) }; });
    fertig({ art: fehlt || erg?.art || 'stopp', fehler: f, bilder });
  });
  return { taste, tasten: b.tasten, bilder: () => bilder, stopp() { sende('!;'); setTimeout(() => { if (!aus) stopCsharp(); }, 400); } };
}
