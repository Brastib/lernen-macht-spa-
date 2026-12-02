// Spiegel für Online-Spiele: Der Gastgeber spielt ganz normal. Gäste sehen das Spielfenster gespiegelt
// (Aufbau als HTML in einem iframe in Gastgeber-Größe, Malflächen als Video) und tippen mit.
// Ihre Eingaben kommen beim Gastgeber als echte Pointer-/Tasten-Ereignisse an.
// So geht jedes Spiel der App online, ohne dass jedes Spiel einzeln umgebaut werden muss.

const FAKE = 900;               // Pointer-IDs ab hier kommen von Gästen
const ROOTS = '.gamefx, .planefx, .dlgscrim, .menu, .gres';
const isRoot = (el) => el.nodeType === 1 && el.matches(ROOTS);

// ---------- Pointer-Capture für Gast-Finger (echtes setPointerCapture kennt diese IDs nicht) ----------
const caps = new Map();
let patched = false;
function patchCapture() {
  if (patched) return;
  patched = true;
  const P = Element.prototype, set = P.setPointerCapture, rel = P.releasePointerCapture, has = P.hasPointerCapture;
  P.setPointerCapture = function (id) { if (id >= FAKE) { caps.set(id, this); return; } return set.call(this, id); };
  P.releasePointerCapture = function (id) { if (id >= FAKE) { if (caps.get(id) === this) caps.delete(id); return; } return rel.call(this, id); };
  P.hasPointerCapture = function (id) { return id >= FAKE ? caps.get(id) === this : has.call(this, id); };
}

function effTheme() {
  const t = document.documentElement.dataset.theme;
  if (t) return t;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
const hash = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i += 7) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return (x >>> 0).toString(36) + s.length.toString(36); };

// ---------- Gastgeber ----------
// io: { send(id, msg), guests() -> [id], call(id, stream, meta) -> call|null }
export function mirrorHost(io) {
  patchCapture();
  let dirty = true, lastHtml = '', lastMeta = '', mid = 0, tmr = 0, closed = false;
  const assets = new Map();           // Schlüssel -> data:-URL (große Bilder nur einmal schicken)
  const sentAssets = new Map();       // Gast -> Set(Schlüssel)
  const streams = new Map();          // mid -> { cv, stream }
  const calls = new Map();            // Gast -> Map(mid -> call)
  const obs = new MutationObserver(() => { dirty = true; });
  obs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });

  function roots() { return [...document.body.children].filter(isRoot); }
  function snap() {
    const rs = roots();
    const cvs = [];
    for (const r of rs) { if (r.tagName === 'CANVAS') cvs.push(r); cvs.push(...r.querySelectorAll('canvas')); }
    for (const cv of cvs) {
      if (!cv.__mid) cv.__mid = String(++mid);
      const w = String(cv.offsetWidth), hh = String(cv.offsetHeight);
      if (cv.getAttribute('data-mid') !== cv.__mid) cv.setAttribute('data-mid', cv.__mid);
      if (cv.getAttribute('data-mw') !== w) cv.setAttribute('data-mw', w);
      if (cv.getAttribute('data-mh') !== hh) cv.setAttribute('data-mh', hh);
    }
    for (const r of rs) for (const inp of r.querySelectorAll('input, textarea, select')) {
      const v = inp.type === 'checkbox' || inp.type === 'radio' ? (inp.checked ? '1' : '0') : inp.value;
      if (inp.getAttribute('data-mv') !== v) inp.setAttribute('data-mv', v);
    }
    markSecrets(rs);
    obs.takeRecords();
    let html = rs.map((r) => r.outerHTML).join('');
    html = html.replace(/<canvas\b/g, '<video').replace(/<\/canvas>/g, '</video>');
    html = html.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{1500,}/g, (m) => { const k = hash(m); assets.set(k, m); return 'mirasset:' + k; });
    return { html, cvs };
  }
  // Geheimes (data-only = nur für diese Namen, data-hide = nicht für diese Namen, mehrere mit |)
  function guestNames() { const nm = io.names ? io.names() : null; return nm ? new Set(nm.guests.values()) : new Set(); }
  function markSecrets(rs) {
    const gn = guestNames();
    for (const r of rs) for (const el of r.querySelectorAll('[data-only], [data-hide]')) {
      const only = el.getAttribute('data-only'), hide = el.getAttribute('data-hide');
      // beim Gastgeber verstecken, was nur für Online-Gäste ist (oder vor Spielern am Gastgeber-Gerät verborgen)
      const sec = (only != null && only.split('|').every((n) => gn.has(n))) || (hide != null && hide.split('|').some((n) => !gn.has(n)));
      if (el.classList.contains('mirsecret') !== sec) el.classList.toggle('mirsecret', sec);
    }
  }
  function forGuest(html, name) {
    if (!/data-(only|hide)=/.test(html)) return html;
    const t = document.createElement('template');
    t.innerHTML = html;
    for (const el of t.content.querySelectorAll('[data-only], [data-hide]')) {
      const only = el.getAttribute('data-only'), hide = el.getAttribute('data-hide');
      const ok = (only == null || only.split('|').includes(name)) && !(hide != null && hide.split('|').includes(name));
      if (ok) { el.classList.remove('mirsecret'); continue; }
      if (el.hasAttribute('data-gone')) {  // leer lassen statt entfernen, damit die Pfade gleich bleiben
        for (const at of [...el.attributes]) el.removeAttribute(at.name);
        el.setAttribute('data-gone', ''); el.className = 'mirsecret'; el.textContent = ''; continue;
      }
      el.textContent = '';                 // Geheimes gar nicht erst verschicken
      el.classList.add('mirsecret');
    }
    return t.innerHTML;
  }
  function syncCalls(cvs) {
    const live = new Set(cvs.map((c) => c.__mid));
    for (const [k, s] of streams) if (!live.has(k) || !s.cv.isConnected) {
      for (const m of calls.values()) { const c = m.get(k); if (c) { try { c.close(); } catch (e) { /* egal */ } m.delete(k); } }
      try { s.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* egal */ }
      streams.delete(k);
    }
    for (const cv of cvs) {
      if (!cv.width || !cv.height) continue;   // leere Zeichenfläche: nichts zu senden
      if (!streams.has(cv.__mid)) { try { streams.set(cv.__mid, { cv, stream: cv.captureStream(30) }); } catch (e) { continue; } }
    }
    for (const g of io.guests()) {
      const m = calls.get(g) || new Map();
      calls.set(g, m);
      const nm = (io.nameOf ? io.nameOf(g) : '') || '';
      for (const [k, s] of streams) {
        // geheime Zeichenflächen (z. B. eigene Flotte) gar nicht erst an andere schicken
        if (!seesIt(s.cv, nm)) { const c = m.get(k); if (c) { try { c.close(); } catch (e) { /* egal */ } m.delete(k); } continue; }
        if (m.has(k)) continue;
        const c = io.call(g, s.stream, { mid: k });
        if (c) { m.set(k, c); tune(c, s.cv); }
      }
    }
  }
  function tune(call, cv) {
    const go = () => { try { const pc = call.peerConnection; if (!pc) return; pc.getSenders().forEach((sd) => { if (!sd.track || sd.track.kind !== 'video') return; try { sd.track.contentHint = 'motion'; } catch (e) { /* egal */ } const pr = sd.getParameters(); if (!pr.encodings || !pr.encodings.length) pr.encodings = [{}]; pr.encodings[0].maxBitrate = 1800000; pr.encodings[0].maxFramerate = 30; pr.encodings[0].scaleResolutionDownBy = Math.max(1, cv.width / 1280); pr.degradationPreference = 'maintain-framerate'; sd.setParameters(pr).catch(() => {}); }); } catch (e) { /* egal */ } };
    setTimeout(go, 1200); setTimeout(go, 4000);
  }
  let lastPoke = 0;
  function tick() {
    if (closed) return;
    // ruhige Zeichenflächen (z. B. Spielbretter) liefern sonst kein Bild, bis sich etwas ändert
    if (performance.now() - lastPoke > 700) {
      lastPoke = performance.now();
      for (const s of streams.values()) {
        // ein Pixel unverändert neu setzen: markiert die Fläche als geändert, ohne dass man etwas sieht
        try { const c = s.cv.getContext('2d'); if (c) { const d = c.getImageData(0, 0, 1, 1); c.putImageData(d, 0, 0); } } catch (e) { /* egal */ }
        for (const t of s.stream.getVideoTracks()) if (t.requestFrame) try { t.requestFrame(); } catch (e) { /* egal */ }
      }
    }
    const meta = JSON.stringify({ w: innerWidth, h: innerHeight, th: effTheme(), hc: document.documentElement.className });
    // Eingabefelder ändern sich ohne Mutation: ab und zu trotzdem nachsehen
    if (!dirty && meta === lastMeta && performance.now() % 600 > 80) return;
    dirty = false;
    const { html, cvs } = snap();
    syncCalls(cvs);
    if (html === lastHtml && meta === lastMeta) return;
    lastHtml = html; lastMeta = meta;
    for (const g of io.guests()) push(g, html, meta);
  }
  function push(g, html, meta) {
    const have = sentAssets.get(g) || new Set();
    sentAssets.set(g, have);
    const add = {};
    let any = false;
    for (const k of html.match(/mirasset:[a-z0-9]+/g) || []) { const key = k.slice(9); if (!have.has(key) && assets.has(key)) { add[key] = assets.get(key); have.add(key); any = true; } }
    io.send(g, { t: 'm', html: forGuest(html, io.nameOf ? io.nameOf(g) : ''), meta: JSON.parse(meta), assets: any ? add : null });
  }
  tmr = setInterval(tick, 66);

  // ---------- Zug-Sperre: Wer laut Anzeige „ist dran“, darf tippen, die anderen nicht ----------
  let owner = null, lastOwnT = 0;
  function turnOwner() {
    const nm = io.names ? io.names() : null;
    if (!nm) return null;
    const all = [nm.host, ...nm.guests.values()].filter(Boolean);
    if (new Set(all.map((x) => x.toLowerCase())).size !== all.length) return null;   // gleiche Namen: lieber nicht sperren
    const find = (txt) => { const hits = all.filter((n) => txt.includes(n)); return hits.length === 1 ? hits[0] : null; };
    for (const r of roots()) {
      const on = r.querySelector('.gturn.on');
      if (on) { const o = find(on.textContent || ''); if (o) return o; }
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        if (!/ist dran/.test(t.nodeValue)) continue;
        const el = t.parentElement;
        if (!el || !el.getClientRects().length) continue;
        const o = find(el.textContent || '') || (el.parentElement && el.parentElement.textContent.length < 300 ? find(el.parentElement.textContent) : null);
        if (o) return o;
      }
    }
    return null;
  }
  const ownerNow = () => { const t = performance.now(); if (t - lastOwnT > 150) { owner = turnOwner(); lastOwnT = t; } return owner; };
  const hostName = () => (io.names ? io.names().host : null);
  let warnT = 0;
  const guard = (e) => {
    if (closed || !e.isTrusted || !io.guests().length) return;
    const t = e.target;
    if (!t || !t.closest || !inRoots(t) || t.closest('.gtop, .dlg, [data-only]:not(.mirsecret)')) return;   // eigener geheimer Bereich bleibt bedienbar
    const o = ownerNow();
    if (!o || o === hostName()) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.type === 'pointerdown' && performance.now() - warnT > 1500) { warnT = performance.now(); if (io.toast) io.toast(`${o} ist dran.`); }
  };
  const GUARD = ['pointerdown', 'pointerup', 'pointermove', 'click', 'touchstart', 'mousedown'];
  for (const ev of GUARD) window.addEventListener(ev, guard, true);
  const keyGuard = (e) => { if (closed || !e.isTrusted || !io.guests().length || !roots().length) return; const o = ownerNow(); if (o && o !== hostName() && !(e.target && e.target.closest && e.target.closest('input, textarea'))) { e.stopImmediatePropagation(); } };
  window.addEventListener('keydown', keyGuard, true);

  // Eingaben eines Gastes ausführen
  const downs = new Map();
  const inRoots = (el) => !!el && roots().some((r) => r.contains(el));
  // netName: welcher Online-Spieler die Eingabe gemacht hat (Spiele ordnen damit Figuren zu, siehe netIdx in sketch.js)
  const tag = (ev, name) => { try { Object.defineProperty(ev, 'netName', { value: name || '' }); } catch (e) { /* egal */ } return ev; };
  let curName = '';
  function fire(type, t, x, y, id, buttons) {
    const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: x, screenY: y, pointerId: id, pointerType: 'mouse', isPrimary: true, buttons, button: type === 'pointermove' ? -1 : 0, pressure: buttons ? 0.5 : 0, width: 1, height: 1 };
    try { t.dispatchEvent(tag(new PointerEvent(type, o), curName)); } catch (e) { /* egal */ }
  }
  // darf dieser Gast das Element bedienen? (geheime Bereiche nur für die, die sie sehen)
  function seesIt(el, name) {
    for (let x = el && el.closest('[data-only], [data-hide]'); x; x = x.parentElement && x.parentElement.closest('[data-only], [data-hide]')) {
      const only = x.getAttribute('data-only'), hide = x.getAttribute('data-hide');
      if ((only != null && !only.split('|').includes(name)) || (hide != null && hide.split('|').includes(name))) return false;
    }
    return true;
  }
  const force = new Map();
  function common(a, b) { for (let x = a; x; x = x.parentElement) if (x.contains(b)) return x; return null; }
  function input(gid, m) {
    if (m.t === 'p') {
      const x = +m.x, y = +m.y, id = FAKE + ((+m.slot || 0) % 9) * 10 + ((+m.id || 0) % 10);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const gname = io.names ? io.names().guests.get(gid) : null;
      curName = gname || '?';
      let under = force.get(id) || document.elementFromPoint(x, y);
      if (m.k === 'd') {
        // Tipp in einen geheimen Bereich: beim Gastgeber liegt dort etwas anderes, deshalb über den Pfad zielen
        const pe = m.path ? byPath(m.path) : null;
        force.delete(id);
        if (pe && pe.closest('[data-only], [data-hide]')) { if (!seesIt(pe, gname || '')) return; under = pe; force.set(id, pe); }
        else if (under && !seesIt(under, gname || '')) return;
        if (!inRoots(under) || under.closest('.gtop')) return;   // Gäste schließen nicht das Spiel des Gastgebers
        const o = ownerNow(), me = io.names ? io.names().guests.get(gid) : null;
        const own = under.closest('[data-only]');   // eigener geheimer Bereich (z. B. Ratefeld) geht auch, wenn ein anderer dran ist
        if (o && me && o !== me && !under.closest('.dlg') && !(own && own.getAttribute('data-only').split('|').includes(me))) return;
        downs.set(id, under);
        fire('pointerdown', under, x, y, id, 1);
      } else if (m.k === 'm') {
        const t = caps.get(id) || under;
        if (t && (downs.has(id) || inRoots(t))) fire('pointermove', t, x, y, id, downs.has(id) ? 1 : 0);
      } else {
        const d = downs.get(id);
        if (!d) return;
        const t = caps.get(id) || under || d;
        fire(m.k === 'c' ? 'pointercancel' : 'pointerup', t, x, y, id, 0);
        caps.delete(id); downs.delete(id); force.delete(id);
        if (m.k === 'u' && under && d.isConnected) {
          const c = common(d, under);
          if (c && inRoots(c)) try { c.dispatchEvent(tag(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y }), curName)); } catch (e) { /* egal */ }
        }
      }
    } else if (m.t === 'k') {
      const o = ownerNow(), me = io.names ? io.names().guests.get(gid) : null;
      if (o && me && o !== me && !m.path) return;
      const t = byPath(m.path) || document.activeElement || document.body;
      if (!seesIt(t, me || '')) return;
      try { t.dispatchEvent(tag(new KeyboardEvent(m.k === 'u' ? 'keyup' : 'keydown', { bubbles: true, cancelable: true, key: String(m.key || ''), code: String(m.code || ''), shiftKey: !!m.shift, repeat: !!m.rep }), (io.names ? io.names().guests.get(gid) : '') || '?')); } catch (e) { /* egal */ }
    } else if (m.t === 'v') {
      const el = byPath(m.path);
      if (!el || !('value' in el) || !seesIt(el, (io.names ? io.names().guests.get(gid) : '') || '')) return;
      if (el.type === 'checkbox' || el.type === 'radio') { el.checked = m.v === '1'; el.dispatchEvent(new Event('change', { bubbles: true })); }
      else { el.value = String(m.v).slice(0, 500); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
    }
  }
  function byPath(path) {
    if (!Array.isArray(path) || !path.length) return null;
    let el = roots()[path[0]];
    for (let i = 1; el && i < path.length; i++) el = el.children[path[i]];
    return el && inRoots(el) ? el : null;
  }
  return {
    input,
    // neuer Gast: alles nochmal schicken
    hello(g) { sentAssets.delete(g); calls.delete(g); if (lastHtml) push(g, lastHtml, lastMeta); dirty = true; },
    leave(g) { const m = calls.get(g); if (m) for (const c of m.values()) try { c.close(); } catch (e) { /* egal */ } calls.delete(g); sentAssets.delete(g); },
    close() {
      closed = true; clearInterval(tmr); obs.disconnect();
      for (const ev of GUARD) window.removeEventListener(ev, guard, true);
      window.removeEventListener('keydown', keyGuard, true);
      for (const m of calls.values()) for (const c of m.values()) try { c.close(); } catch (e) { /* egal */ }
      for (const s of streams.values()) try { s.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* egal */ }
      calls.clear(); streams.clear();
    },
  };
}

// ---------- Gast ----------
// Baut die Spiegel-Ansicht in parent. send(msg) schickt Eingaben zum Gastgeber.
export function mirrorView(parent, { send, slot = 0, idle = null }) {
  const wrap = document.createElement('div');
  wrap.className = 'mirview';
  const frame = document.createElement('iframe');
  frame.className = 'mirframe';
  frame.setAttribute('sandbox', 'allow-same-origin');   // kein Skript vom Gastgeber läuft hier
  frame.setAttribute('tabindex', '-1');
  frame.setAttribute('aria-hidden', 'true');
  const pad = document.createElement('div');          // fängt alle Finger ab
  pad.className = 'mirpad';
  const idleEl = document.createElement('div');
  idleEl.className = 'miridle';
  if (idle) idleEl.append(idle);
  wrap.append(frame, pad, idleEl);
  parent.append(wrap);

  const links = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => `<link rel="stylesheet" href="${l.href}">`).join('');
  const sprite = document.querySelector('body > svg[aria-hidden="true"]');
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><base href="${document.baseURI}">${links}<style>html,body{margin:0;overflow:hidden;background:var(--bg)}video[data-mid]{object-fit:fill}.gamefx,.planefx{opacity:1!important;transform:none!important}</style></head><body>${sprite ? sprite.outerHTML : ''}<div id="mroot"></div></body></html>`;
  let doc = null, root = null, hw = 1180, hh = 820, s = 1, zoom = 1, fx = 0.5, fy = 0.5, pending = null, closed = false;
  const assets = new Map(), streams = new Map();
  frame.addEventListener('load', () => { doc = frame.contentDocument; root = doc.getElementById('mroot'); if (pending) { const p = pending; pending = null; apply(p); } });

  function layout() {
    const W = wrap.clientWidth || innerWidth, H = wrap.clientHeight || innerHeight;
    s = Math.min(W / hw, H / hh);
    const z = s * zoom;
    let ox = (W - hw * z) / 2, oy = (H - hh * z) / 2;
    if (zoom > 1) { ox = Math.min(0, Math.max(W - hw * z, W / 2 - fx * hw * z)); oy = Math.min(0, Math.max(H - hh * z, H / 2 - fy * hh * z)); }
    frame.style.width = hw + 'px'; frame.style.height = hh + 'px';
    frame.style.transform = `translate(${ox}px, ${oy}px) scale(${z})`;
    view.ox = ox; view.oy = oy; view.z = z;
  }
  const view = { ox: 0, oy: 0, z: 1 };
  const ro = new ResizeObserver(layout); ro.observe(wrap);

  function apply(m) {
    if (!doc) { pending = m; return; }
    if (m.assets) for (const [k, v] of Object.entries(m.assets)) assets.set(k, v);
    const meta = m.meta || {};
    if (meta.w && meta.h && (meta.w !== hw || meta.h !== hh)) { hw = meta.w; hh = meta.h; layout(); }
    const de = doc.documentElement;
    if (meta.th) de.dataset.theme = meta.th;
    if (typeof meta.hc === 'string') de.className = meta.hc;
    const html = String(m.html || '').replace(/mirasset:([a-z0-9]+)/g, (x, k) => assets.get(k) || '');
    const tpl = doc.createElement('template');
    tpl.innerHTML = html;
    tpl.content.querySelectorAll('script, iframe, object, embed').forEach((e) => e.remove());
    morph(root, tpl.content);
    for (const v of root.querySelectorAll('video[data-mid]')) {
      v.muted = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', '');
      v.style.setProperty('width', (v.dataset.mw || 0) + 'px'); v.style.setProperty('height', (v.dataset.mh || 0) + 'px');
      const st = streams.get(v.dataset.mid);
      if (st && v.srcObject !== st) { v.srcObject = st; v.play().catch(() => {}); }
    }
    for (const inp of root.querySelectorAll('[data-mv]')) {
      if (inp.type === 'checkbox' || inp.type === 'radio') inp.checked = inp.dataset.mv === '1'; else if (inp.value !== inp.dataset.mv) inp.value = inp.dataset.mv;
    }
    idleEl.hidden = !!root.firstElementChild;
  }
  function morph(a, b) {
    const an = [...a.childNodes], bn = [...b.childNodes];
    for (let i = 0; i < bn.length; i++) {
      const x = an[i], y = bn[i];
      if (!x) { a.append(y); continue; }
      const same = x.nodeType === y.nodeType && x.nodeName === y.nodeName && (x.nodeType !== 1 || (x.getAttribute('data-mid') || '') === (y.getAttribute('data-mid') || ''));
      if (!same) { a.replaceChild(y, x); continue; }
      if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
      for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
      for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
      if (x.tagName !== 'VIDEO') morph(x, y);
    }
    for (let i = an.length - 1; i >= bn.length; i--) an[i].remove();
  }

  // Eingaben
  const toHost = (e) => ({ x: Math.round((e.clientX - wrap.getBoundingClientRect().left - view.ox) / view.z), y: Math.round((e.clientY - wrap.getBoundingClientRect().top - view.oy) / view.z) });
  const ids = new Map();
  let lastMove = 0, moveQ = null;
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch (er) { /* egal */ }
    let n = 0; while ([...ids.values()].includes(n)) n++;
    ids.set(e.pointerId, n);
    const p = toHost(e);
    if (zoom > 1) { fx = p.x / hw; fy = p.y / hh; }
    // Eingabefeld angetippt? Dann eigenes Feld zum Tippen zeigen
    const el = doc && doc.elementFromPoint(p.x, p.y);
    const sec = el && el.closest && el.closest('[data-only], [data-hide]') ? pathOf(el) : null;
    send({ t: 'p', k: 'd', ...p, id: n, slot, ...(sec ? { path: sec } : {}) });
    if (el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea')) typeInto(el);
  });
  pad.addEventListener('pointermove', (e) => {
    const n = ids.get(e.pointerId);
    if (n == null && e.pointerType !== 'mouse') return;
    moveQ = { t: 'p', k: 'm', ...toHost(e), id: n == null ? 0 : n, slot };
    const now = performance.now();
    if (now - lastMove > 30) { lastMove = now; send(moveQ); moveQ = null; }
  });
  const up = (k) => (e) => {
    const n = ids.get(e.pointerId);
    if (n == null) return;
    if (moveQ) { send(moveQ); moveQ = null; }
    ids.delete(e.pointerId);
    send({ t: 'p', k, ...toHost(e), id: n, slot });
  };
  pad.addEventListener('pointerup', up('u'));
  pad.addEventListener('pointercancel', up('c'));
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  const pathOf = (el) => {
    const path = [];
    for (let x = el; x && x !== root; x = x.parentElement) path.unshift(x.parentElement === root ? [...root.children].indexOf(x) : [...x.parentElement.children].indexOf(x));
    return path;
  };
  // Tippen: eigenes Feld unten, Inhalt geht live zum Gastgeber
  const bar = document.createElement('form');
  bar.className = 'mirtype'; bar.hidden = true;
  const tin = document.createElement('input');
  tin.type = 'text'; tin.autocomplete = 'off'; tin.spellcheck = false;
  const tok = document.createElement('button');
  tok.type = 'submit'; tok.className = 'btn primary'; tok.textContent = 'Fertig';
  bar.append(tin, tok);
  wrap.append(bar);
  let typePath = null;
  function typeInto(el) {
    typePath = pathOf(el);
    tin.value = el.value || ''; tin.placeholder = el.placeholder || 'Hier tippen'; bar.hidden = false;
    setTimeout(() => tin.focus(), 30);
  }
  tin.addEventListener('input', () => { if (typePath) send({ t: 'v', path: typePath, v: tin.value }); });
  bar.addEventListener('submit', (e) => {
    e.preventDefault();
    if (typePath) { send({ t: 'k', k: 'd', key: 'Enter', code: 'Enter', path: typePath }); send({ t: 'k', k: 'u', key: 'Enter', code: 'Enter', path: typePath }); }
    bar.hidden = true; typePath = null; tin.blur();
  });
  // Tastatur (PC): alles weitergeben, außer beim Tippen ins eigene Feld
  const onKey = (k) => (e) => {
    if (closed || e.target === tin || (e.target.closest && e.target.closest('input, textarea'))) return;
    if (e.key === 'Escape') return;
    send({ t: 'k', k, key: e.key, code: e.code, shift: e.shiftKey, rep: e.repeat });
    if (/^(Arrow|Space| )/.test(e.key) || e.code === 'Space') e.preventDefault();
  };
  const kd = onKey('d'), ku = onKey('u');
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  return {
    el: wrap,
    msg(m) { if (m && m.t === 'm') apply(m); },
    stream(id, st) { streams.set(String(id), st); if (root) for (const v of root.querySelectorAll(`video[data-mid="${id}"]`)) { v.srcObject = st; v.play().catch(() => {}); } },
    setZoom(z) { zoom = z; layout(); },
    get zoom() { return zoom; },
    clear() { if (root) root.textContent = ''; idleEl.hidden = false; },
    close() { closed = true; ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); wrap.remove(); },
  };
}
