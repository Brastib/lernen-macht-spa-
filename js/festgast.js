// Grubenfest online, Seite der Gäste: zeigt Bild und Oberfläche des Gastgebers und schickt Eingaben zurück.
// Läuft in einem eigenen Rahmen mit dem Aussehen von Grubenfest (stil.css). HTML vom Gastgeber wird gesäubert, Skripte laufen nie.
import { festGast } from './festnetz.js';
import { VERSION } from './festhost.js';
const AKT = ['a', 'b', 'x', 'y', 'start'], TASTEN = { KeyW: 'o', ArrowUp: 'o', KeyS: 'u', ArrowDown: 'u', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'a', Enter: 'a', KeyQ: 'b', Backspace: 'b', KeyE: 'x', KeyR: 'y' };
const VERBOTEN = 'script,iframe,object,embed,link,meta,base,style,form,svg script,foreignObject';

export async function starteGast({ code, name, id, rahmen, status, ende }) {
  const g = { html: '', bilder: new Map(), lage: null }; let netz = null, zu = false, doc = null, W = null, cv, cx, ui, leiste, pads, decke, dec = null, decArt = -1, letztes = 0, bildA = 1.6, padHand = null, musik = null, stumm = false, faden = 0, tBild = 0, tq = 0;
  const senden = (m) => netz?.senden(m);
  const codecs = []; if (window.VideoDecoder) for (const c of ['vp8', 'avc1.42001f']) try { if ((await VideoDecoder.isConfigSupported({ codec: c })).supported) codecs.push(c); } catch (e) { /* nicht da */ }

  // ---------- Rahmen aufbauen ----------
  async function bau(css, sv) {
    const f = document.createElement('iframe'); f.title = 'Grubenfest online'; f.allow = 'autoplay; gamepad; fullscreen'; f.style.cssText = 'flex:1;width:100%;height:100%;border:0;display:block'; rahmen.replaceChildren(f);
    doc = f.contentDocument; doc.open(); doc.write('<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="gast"><canvas id="bild"></canvas><div id="ui"></div><div class="netzdecke" hidden><i></i><b></b><span></span></div><div class="gpads"></div><footer class="gleiste"></footer></body></html>'); doc.close(); W = f.contentWindow;
    const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('grubenfest/stil.css' + sv, document.baseURI).href; const da = new Promise((r) => { link.onload = link.onerror = r; setTimeout(r, 5000); }); const l2 = doc.createElement('link'); l2.rel = 'stylesheet'; l2.href = new URL('fest.css', document.baseURI).href; doc.head.append(link); if (css) { const s = doc.createElement('style'); s.textContent = css; doc.head.append(s); } doc.head.append(l2); await da;
    const schrift = () => { doc.documentElement.style.fontSize = W.innerHeight < 480 ? '11.5px' : ''; }; schrift(); W.addEventListener('resize', schrift);   // Handy quer: alles etwas kleiner, damit die Fenster passen
    cv = doc.getElementById('bild'); cx = cv.getContext('2d', { alpha: false }); ui = doc.getElementById('ui'); leiste = doc.querySelector('.gleiste'); pads = doc.querySelector('.gpads'); decke = doc.querySelector('.netzdecke');
    ui.addEventListener('pointerdown', drueck); ui.addEventListener('pointermove', zieh); for (const n of ['pointerup', 'pointercancel']) ui.addEventListener(n, lass); ui.addEventListener('contextmenu', (e) => e.preventDefault());
    W.addEventListener('keydown', (e) => taste(e, true)); W.addEventListener('keyup', (e) => taste(e, false)); W.addEventListener('blur', () => { for (const k in gedr) delete gedr[k]; stick(); }); f.focus();
  }

  // ---------- Bild ----------
  function zeichne(q, w, h) { if (!cv) return; const r = Math.min(2, W.devicePixelRatio || 1), B = Math.round(W.innerWidth * r), H = Math.round(W.innerHeight * r); if (cv.width !== B || cv.height !== H) { cv.width = B; cv.height = H; } bildA = w / h; const f = feld(); cx.fillStyle = '#141c40'; cx.fillRect(0, 0, B, H); cx.drawImage(q, f.x * r, f.y * r, f.w * r, f.h * r); tBild = performance.now(); }
  const feld = () => { const B = W.innerWidth, H = W.innerHeight, a = B / H, v = Math.max(a / bildA, bildA / a), voll = v < 1.35, w = (a > bildA) === voll ? B : H * bildA, h = w / bildA; return { x: (B - w) / 2, y: (H - h) / 2, w, h }; };
  function bild(b) {
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength), art = d.getUint8(0), key = d.getUint8(1), n = d.getUint32(2), w = d.getUint16(6), h = d.getUint16(8), roh = b.subarray(10); letztes = n; const t = performance.now(); if (t - tq > 200 || key) { tq = t; senden({ t: 'q', n }); }
    if (art === 2) { createImageBitmap(new Blob([roh], { type: 'image/jpeg' })).then((m) => { zeichne(m, w, h); m.close(); }).catch(() => {}); return; }
    if (!dec || decArt !== art || dec.state === 'closed') { if (!key) return brauch(); try { dec?.close(); } catch (e) { /* schon zu */ } decArt = art; dec = new VideoDecoder({ output: (f) => { zeichne(f, f.displayWidth, f.displayHeight); f.close(); }, error: () => { dec = null; brauch(); } }); dec.configure({ codec: art === 0 ? 'vp8' : 'avc1.42001f', optimizeForLatency: true }); }
    try { dec.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: n * 50000, data: roh })); } catch (e) { dec = null; brauch(); }
  }
  let tK = 0; const brauch = () => { const t = performance.now(); if (t - tK > 800) { tK = t; senden({ t: 'q', n: letztes, k: 1 }); } };

  // ---------- Oberfläche: nur ändern, was sich geändert hat ----------
  const sauber = (wurzel) => { for (const e of wurzel.querySelectorAll(VERBOTEN)) e.remove(); for (const e of wurzel.querySelectorAll('*')) for (const a of [...e.attributes]) if (/^on/i.test(a.name) || (/^(href|src|xlink:href|action|formaction)$/i.test(a.name) && !/^(blob:|data:image\/)/.test(a.value))) e.removeAttribute(a.name); };
  function gleiche(alt, neu) {
    const A = [...alt.childNodes], N = [...neu.childNodes];
    for (let i = 0; i < N.length; i++) { const a = A[i], n = N[i];
      if (!a) { alt.append(n); continue; }
      if (a.nodeType !== n.nodeType || a.nodeName !== n.nodeName || (n.nodeType === 1 && a.dataset?.nid !== n.dataset?.nid && (a.nodeName === 'CANVAS' || a.classList.contains('ebene')))) { a.replaceWith(n); continue; }
      if (n.nodeType !== 1) { if (a.data !== n.data) a.data = n.data; continue; }
      for (const x of [...a.attributes]) if (!n.hasAttribute(x.name)) a.removeAttribute(x.name); for (const x of n.attributes) if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value); gleiche(a, n); }
    for (let i = N.length; i < A.length; i++) A[i].remove();
  }
  function male() { faden = 0; const t = doc.createElement('template'); t.innerHTML = g.html.replace(/netzbild:([a-z0-9]+)/g, (_, k) => g.bilder.get(k) || ''); sauber(t.content); gleiche(ui, t.content); }

  // ---------- Eingaben ----------
  let finger = null; const gedr = {};
  const inFeld = (e) => { const f = feld(); return { x: (e.clientX - f.x) / f.w, y: (e.clientY - f.y) / f.h }; };
  const inMal = (c, e) => { const r = c.getBoundingClientRect(), k = Math.min(r.width / c.width, r.height / c.height); return [(e.clientX - r.left - (r.width - c.width * k) / 2) / (c.width * k), (e.clientY - r.top - (r.height - c.height * k) / 2) / (c.height * k)]; };
  function drueck(e) { if (finger) return; const c = e.target.closest('canvas[data-nid]'), b = e.target.closest('[data-pf], .f, button');
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, b, c, p: [], t: 0, feld: !c && !b }; if (c) { e.preventDefault(); try { ui.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } const p = inMal(c, e); finger.l = p; senden({ t: 'strich', a: 'pointerdown', id: c.dataset.nid, p: [p] }); }
    else if (finger.feld) { try { ui.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } senden({ t: 'feld', a: 'pointermove', ...inFeld(e) }); senden({ t: 'feld', a: 'pointerdown', ...inFeld(e) }); } }
  function zieh(e) { const f = finger; if (!f || f.id !== e.pointerId) { if (!f && e.pointerType === 'mouse' && performance.now() - tMaus > 60 && !e.target.closest('.f')) { tMaus = performance.now(); senden({ t: 'feld', a: 'pointermove', ...inFeld(e) }); } return; }
    if (f.c) { for (const q of ((q) => (q?.length ? q : [e]))(e.getCoalescedEvents?.())) { const p = inMal(f.c, q); echo(f.c, f.l, p); f.l = p; f.p.push(p); } spuele(f); } else if (f.feld && performance.now() - f.t > 45) { f.t = performance.now(); senden({ t: 'feld', a: 'pointermove', u: 1, ...inFeld(e) }); } }
  let tMaus = 0; const spuele = (f, jetzt) => { const t = performance.now(); if (f.p.length && (jetzt || t - f.t > 40)) { f.t = t; for (let i = 0; i < f.p.length; i += 50) senden({ t: 'strich', a: 'pointermove', id: f.c.dataset.nid, p: f.p.slice(i, i + 50) }); f.p = []; } };
  function echo(c, a, b) { const x = c.getContext('2d'), k = ui.querySelector('.farben .an'); x.strokeStyle = k?.style.getPropertyValue('--f') || '#777'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(a[0] * c.width, a[1] * c.height); x.lineTo(b[0] * c.width, b[1] * c.height); x.stroke(); }
  function lass(e) { const f = finger; if (!f || f.id !== e.pointerId) return; finger = null; if (f.c) { spuele(f, true); senden({ t: 'strich', a: 'pointerup', id: f.c.dataset.nid, p: [f.l] }); return; }
    const weit = Math.hypot(e.clientX - f.x, e.clientY - f.y) > 14; if (f.feld) { senden({ t: 'feld', a: 'pointerup', ...inFeld(e) }); if (e.type === 'pointerup') senden({ t: 'feld', a: 'click', ...inFeld(e) }); return; }
    if (e.type === 'pointerup' && !weit && f.b && !f.b.hasAttribute('disabled')) { f.b.classList.add('gedrueckt'); setTimeout(() => f.b.classList.remove('gedrueckt'), 140); senden({ t: 'tipp', id: f.b.dataset.nid || f.b.closest('.f')?.dataset.nid || '' }); } }
  let sx = 0, sy = 0, lx = 0, ly = 0, tS = 0, sT = 0;
  function stick(x = (gedr.r ? 1 : 0) - (gedr.l ? 1 : 0), y = (gedr.u ? 1 : 0) - (gedr.o ? 1 : 0)) { sx = Math.round(x * 50) / 50; sy = Math.round(y * 50) / 50; const los = () => { sT = 0; if (sx === lx && sy === ly) return; tS = performance.now(); lx = sx; ly = sy; senden({ t: 'pad', x: sx, y: sy }); }; const r = 33 - (performance.now() - tS); if (r <= 0) los(); else if (!sT) sT = setTimeout(los, r); }
  const knopf = (a, d) => senden({ t: 'taste', a, d: d ? 1 : 0 });
  // Wird gerade ein Text verlangt, drückt eine echte Tastatur die passenden Tasten auf dem Bildschirm
  function tippeText(e) { const T = ui?.querySelector('.tast'); if (!T || e.metaKey || e.ctrlKey || e.altKey) return false; const w = { Backspace: 'Löschen', Enter: 'Fertig', ' ': 'Leerzeichen' }[e.key] || (e.key.length === 1 ? e.key.toLocaleUpperCase('de') : ''), b = w && [...T.querySelectorAll('.f')].find((x) => x.textContent.trim() === (e.key === 'ß' ? 'ß' : w)); if (b) { e.preventDefault(); senden({ t: 'tipp', id: b.dataset.nid }); } return true; }
  function taste(e, d) { if (d ? tippeText(e) : ui?.querySelector('.tast')) return; const k = TASTEN[e.code]; if (!k || e.metaKey || e.ctrlKey) return; e.preventDefault(); if (e.repeat) return; if (AKT.includes(k)) return knopf(k, d); if (d) gedr[k] = 1; else delete gedr[k]; stick(); }
  let padAlt = {}; function controller() { let P = null; try { P = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected); } catch (e) { return; } if (!P) return; const b = (i) => !!P.buttons[i]?.pressed; let x = P.axes[0] || 0, y = P.axes[1] || 0; if (Math.hypot(x, y) < 0.22) x = y = 0; if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1; if (x || y || padAlt.xy) stick(x, y); const nu = { xy: !!(x || y), a: b(0), b: b(1), x: b(2) || b(5), y: b(3), start: b(9) }; for (const a of AKT) if (nu[a] !== !!padAlt[a]) knopf(a, nu[a]); padAlt = nu; }

  // ---------- Knöpfe und Hinweise ----------
  const E = (t, c, s) => { const e = doc.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  function halte(b, a) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } b.classList.add('an'); knopf(a, true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { if (!b.classList.contains('an')) return; b.classList.remove('an'); knopf(a, false); }); return b; }
  function bauPad() {
    if (pads.childElementCount) return; const w = E('div', 'tstick'), k = E('div', 'tknauf'); w.append(k); let pid = null;
    const zug = (e) => { const r = w.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.8), y = (e.clientY - r.top - R) / (R * 0.8); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } k.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`; if (l < 0.18) x = y = 0; stick(x, y); };
    w.addEventListener('pointerdown', (e) => { e.preventDefault(); if (pid != null) return; pid = e.pointerId; try { w.setPointerCapture(pid); } catch (x) { /* egal */ } zug(e); }); w.addEventListener('pointermove', (e) => { if (e.pointerId === pid) zug(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) w.addEventListener(n, (e) => { if (e.pointerId !== pid) return; pid = null; k.style.transform = ''; stick(0, 0); });
    const r = E('div', 'traute'); for (const a of ['y', 'x', 'b', 'a']) r.append(halte(E('div', 'tknopf ' + a, a.toUpperCase()), a)); pads.append(w, r);
  }
  function lageNeu() {
    const l = g.lage; if (!l || !doc) return; decke.hidden = !l.deck; decke.querySelector('b').textContent = l.deck; decke.querySelector('span').textContent = l.deck ? 'Gleich geht es für dich weiter.' : '';
    const mitPad = !l.deck && (padHand ?? (l.pad && l.spiel)); pads.hidden = !mitPad; if (mitPad) bauPad(); doc.body.classList.toggle('mitpads', mitPad);
    const chips = l.hints.filter(([a, t]) => a !== 'a' || t !== 'Auswählen').map(([a, t]) => { const b = halte(E('button', 'chip'), a); b.append(E('kbd', '', a === 'start' ? '☰' : a.toUpperCase()), E('span', '', l.mal && a === 'start' ? 'Fertig' : t)); return b; });
    const text = l.deck ? '' : !l.spiel ? (l.ok ? 'Bereit?' : 'Der Gastgeber wählt aus.') : l.dran ? `${l.dran} ist dran.` : l.ich ? 'Du bist dran.' : l.alle ? 'Alle dürfen tippen.' : l.pad ? '' : 'Gleich geht es weiter.';
    const pk = E('button', 'chip leise', mitPad ? 'Knöpfe aus' : 'Knöpfe'); pk.addEventListener('click', () => { padHand = !mitPad; lageNeu(); }); const mk = E('button', 'chip leise', stumm ? 'Musik an' : 'Musik aus'); mk.addEventListener('click', () => { stumm = !stumm; spiele(); lageNeu(); }); const x = E('button', 'chip leise', 'Verlassen'); x.addEventListener('click', () => schluss('selbst'));
    const st = E('b', l.ich ? 'an' : '', text); leiste.replaceChildren(st, ...chips, E('i'), ...(l.spiel ? [pk] : []), mk, x); spiele();
  }
  function spiele() { if (!musik) return; const k = g.lage?.mu, u = /^[a-z0-9]+$/.test(k || '') ? new URL(`grubenfest/musik/${k}.mp3`, document.baseURI).href : ''; if (stumm || !u) return musik.pause(); if (musik.src !== u) musik.src = u; if (musik.paused) musik.play().catch(() => {}); }

  // ---------- Verbindung ----------
  function msg(m) {
    if (m.v) return doc && bild(m.v); if (m.t === 'hallo') { g.host = String(m.host || 'Gastgeber'); g.da = true; g.html = ''; const fertig = () => { if (faden === 0 && g.html) { faden = W.requestAnimationFrame(male); } lageNeu(); }; if (!doc) { g.bau = bau(String(m.css || ''), /^\?v=\w+$/.test(m.sv) ? m.sv : '').then(fertig); } status(''); return; }
    if (m.t === 'bild') { const mm = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(m.d || ''); g.bilder.set(m.k, mm && mm[1] !== 'image/svg+xml' ? URL.createObjectURL(new Blob([Uint8Array.from(atob(mm[2]), (c) => c.charCodeAt(0))], { type: mm[1] })) : m.d); return; }
    if (m.t === 'ui') { const a = g.html; g.html = a.slice(0, m.p) + m.m + (m.s ? a.slice(a.length - m.s) : ''); if (g.html.length !== m.n) return neu(); if (doc && W && !faden) faden = W.requestAnimationFrame(male); return; }
    if (m.t === 'mal') { const im = new Image(); im.onload = () => { const c = ui?.querySelector(`canvas[data-nid="${+m.id}"]`); if (c && !(finger?.c === c)) c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); }; if (/^data:image\/(webp|png|jpeg);base64,/.test(m.d)) im.src = m.d; return; }
    if (m.t === 'lage') { g.lage = { hints: [], ...m }; lageNeu(); return; }
    if (m.t === 'nein') { leiste?.classList.remove('nein'); void leiste?.offsetWidth; leiste?.classList.add('nein'); return; }
    if (m.t === 'ende') return schluss('Der Gastgeber hat den Raum geschlossen.'); if (m.t === 'raus') return schluss('Der Gastgeber hat dich aus dem Raum genommen.'); if (m.t === 'voll') return schluss('Der Raum ist voll. Mehr als fünf Gäste gehen nicht.'); if (m.t === 'alt') return schluss('Ihr habt verschiedene App-Versionen. Ladet beide die App neu.');
  }
  const hier = () => senden({ t: 'hier', ver: VERSION, id, name, codecs }); const neu = () => { const n = netz; netz = null; n?.schliessen(); wieder(); };
  async function wieder() { for (let k = 0; k < 8 && !zu; k++) { status('Verbindung weg. Ich verbinde neu …'); await new Promise((r) => setTimeout(r, 800 + k * 900)); if (zu) return; try { await verbinde(() => {}); status(''); return; } catch (e) { /* nochmal */ } } schluss('Die Verbindung ist abgebrochen.'); }
  async function verbinde(st) { let ich = null; const n = await festGast(code, id, { msg: (m) => { if (!ich || netz === ich) msg(m); }, zu: () => { if (!zu && netz === ich) { netz = null; wieder(); } } }, st); if (zu) return n.schliessen(); ich = netz = n; g.html = ''; g.bilder.clear(); dec = null; hier(); }
  let puls = 0; function schluss(grund) { if (zu) return; zu = true; clearInterval(puls); musik?.pause(); const n = netz; netz = null; n?.schliessen(); try { dec?.close(); } catch (e) { /* schon zu */ } ende(grund === 'selbst' ? '' : grund); }
  musik = new Audio(); musik.loop = true; musik.volume = 0.22; musik.muted = false;
  try { await verbinde(status); } catch (e) { zu = true; throw e; }
  puls = setInterval(() => { controller(); if (g.lage?.spiel && tBild && performance.now() - tBild > 6000 && !g.lage.deck) brauch(); }, 30);
  return { schluss: () => schluss('selbst'), get weg() { return netz?.weg; }, test: { g, get doc() { return doc; }, get tBild() { return tBild; } } };
}
