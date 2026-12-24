// Grubenfest: die Party- und Turnier-App (Ordner grubenfest/, eigener Spielstand) im Vollbild über der Lern-App.
// Dazu „Online spielen“: Raum öffnen (festhost.js) oder mit Code mitspielen (festgast.js). Technik: docs/grubenfest.md
import { festCode } from './festnetz.js';
let el = null;
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* egal */ } } };
let hauptName = ''; const ladeName = () => import('./online.js').then((o) => { hauptName = o.mainProfile()?.name || ''; }).catch(() => {});
const meinName = () => ls.get('festName') || hauptName;
const meineId = () => { let i = ls.get('festId'); if (!i) { i = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => (x % 36).toString(36)).join(''); ls.set('festId', i); } return i; };
export const festLink = (code) => { const u = new URL('./', document.baseURI); u.hash = 'fest=' + code; return u.href; };

function huelle() {
  const alt = document.activeElement, e = document.createElement('div'); e.className = 'grubenfx';
  e.style.cssText = 'position:fixed;inset:0;z-index:2147483000;box-sizing:border-box;display:flex;background:#141c40;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)';
  document.body.append(e); el = e; return () => { e.remove(); el = null; if (alt && alt.focus) try { alt.focus({ preventScroll: true }); } catch (er) { /* egal */ } };
}

export function openGrubenfest(o = {}) {
  if (el) return;
  ladeName();
  const zuHuelle = huelle(), f = document.createElement('iframe'); let raum = null, oeffnet = false, weg = false;
  f.src = 'grubenfest/index.html'; f.title = 'Grubenfest'; f.allow = 'autoplay; gamepad; fullscreen; clipboard-write'; f.style.cssText = 'flex:1;width:100%;height:100%;border:0;display:block';
  const zu = () => { weg = true; removeEventListener('message', post); raum?.ende(); raum = null; zuHuelle(); };
  const post = (e) => { if (e.source === f.contentWindow && e.origin === location.origin && e.data && e.data.grubenfest === 'exit') zu(); };
  addEventListener('message', post); el.append(f);
  f.addEventListener('load', async () => {
    f.focus(); const w = f.contentWindow, d = f.contentDocument; for (let i = 0; i < 600 && !weg && !(w.__gf && d.querySelector('.menue')); i++) await new Promise((r) => setTimeout(r, 100)); const gf = w.__gf; if (weg || !gf) return;
    const { U, store } = gf, c = d.createElement('link'); c.rel = 'stylesheet'; c.href = new URL('fest.css', document.baseURI).href; d.head.append(c);
    store.set('lobby', (store.get('lobby', []) || []).filter((p) => p && !String(p.id).startsWith('n-')));   // Reste, falls die App mitten im Raum geschlossen wurde
    const pille = d.createElement('button'); pille.id = 'netzraum'; pille.type = 'button'; pille.hidden = true; pille.innerHTML = '<i></i><b></b><span></span>'; pille.addEventListener('click', () => raumDialog()); d.body.append(pille);
    const stand = () => { pille.hidden = !raum; pille.style.display = raum ? '' : 'none'; if (!raum) return; const n = raum.gaeste().filter((g) => g.da).length; pille.classList.toggle('an', n > 0); pille.children[1].textContent = raum.code; pille.children[2].textContent = n ? n + ' online' : 'wartet'; if (D?.el.isConnected) { const alt = D; U.swap(alt, inhalt()); } }; stand();
    let D = null;
    const teilen = async () => { const url = festLink(raum.code), text = `Spiel mit bei Grubenfest! Code: ${raum.code}`; try { if (navigator.share) return await navigator.share({ title: 'Grubenfest', text, url }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); U.toast('Link kopiert.', 'gut'); } catch (e) { U.toast(url); } };
    const inhalt = () => { const G = raum.gaeste(), h = U.h; return h('div.dunkel', { 'data-nurhier': '' }, h('section.dlg', { role: 'dialog', 'aria-label': 'Dein Raum' }, h('h2', { text: 'Dein Raum' }), h('div.roll', null, h('output.netzcode', { text: raum.code }), h('p.netzinfo', { text: 'Freunde öffnen in der Lern-App Grubenfest, „Online spielen“, „Mit Code mitspielen“. Oder du schickst ihnen den Link.' }),
      raum.relayAn || raum.wege.relay ? null : h('p.netzinfo', { text: 'Der Weiterleiter-Server ist noch nicht eingerichtet. Im selben WLAN geht es, vom Mobilfunk oder aus anderen Netzen meistens nicht.' }), raum.relayAn || raum.wege.relay ? null : U.btn('Server einrichten (kostenlos)', () => w.open(EINRICHTEN, '_blank', 'noopener'), { k: 'server' }),
      h('ul.netzliste', null, G.length ? G.map((g) => h('li', null, h('b', { text: g.name }), h('span', { text: !g.da ? 'getrennt' : g.weg === 'direkt' ? 'direkt verbunden' : 'über Weiterleiter' }), g.da ? U.btn('Entfernen', () => raum.raus(g.id), { k: 'raus' + g.id }) : null)) : h('li', null, h('span', { text: 'Noch niemand da.' })))),
      h('div.zeile', null, U.btn('Raum schließen', () => { U.pop(D); D = null; raum.ende(); raum = null; stand(); U.toast('Der Raum ist zu.'); }, { c: 'rot' }), U.btn('Link schicken', teilen), U.btn(U.top()?.el.matches('.lobby') || d.querySelector('#ui .lobby') ? 'Weiter' : 'Spiel aussuchen', () => { U.pop(D); D = null; }, { c: 'haupt', start: true })))); };
    const raumDialog = () => { if (!raum || D?.el.isConnected || gf.lauf) return gf.lauf && raum && U.toast(raum.gaeste().filter((g) => g.da).map((g) => g.name).join(', ') || 'Gerade ist niemand online.'); D = U.push(inhalt(), { back: () => { U.pop(D); D = null; } }); };
    async function oeffnen(leise) {
      if (raum) return raumDialog(); if (oeffnet) return; oeffnet = true; U.toast('Raum wird geöffnet …');
      try { const { starteRaum } = await import('./festhost.js'); const r = await starteRaum(w, { name: hauptName || meinName() || 'Gastgeber', aend: () => stand() }); if (weg) return r.ende(); raum = r; stand(); o.code?.(r.code); if (leise !== true) raumDialog(); } catch (e) { console.error(e); U.toast(e.message || 'Das hat nicht geklappt.', 'warn'); } finally { oeffnet = false; }
    }
    const online = () => { if (raum) return raumDialog(); U.dialog('Online spielen', U.h('p', { text: 'Jeder spielt auf seinem eigenen Gerät, egal in welchem Netz. Am besten telefoniert ihr dabei, bei vielen Spielen wird geredet.' }), [['Zurück'], ['Mit Code mitspielen', () => { zu(); festBeitreten(); }], ['Raum öffnen', oeffnen, 'haupt']], { start: 2 }); };
    w.__festTest = { oeffnen, get raum() { return raum; } };
    const knopf = () => { const m = d.querySelector('.menue'); if (!m || m.querySelector('[data-k="online"]')) return; const b = U.btn('Online spielen', online, { k: 'online', s: 'Jeder auf seinem Gerät' }), nach = [...m.children].find((x) => x.dataset?.k === 'chaos'); if (nach) nach.after(b); else m.append(b); };
    knopf(); new w.MutationObserver(knopf).observe(d.getElementById('ui'), { childList: true });
    // Ziel aus der Spielezentrale: { spiel, opts }. Geht den normalen Weg durchs Menü, mit kleinen Pausen, damit der Online-Teil mitliest.
    const zumSpiel = async ({ spiel, opts }) => {
      const kurz = () => new Promise((r) => setTimeout(r, 140)), los = async (sel) => { const e = d.querySelector(sel); if (!e?._go) return false; U.setFoc(U.top(), e, true, true); e._go(null); await kurz(); return true; };
      if (opts && gf.SPIELE[spiel]) store.set('opt-' + spiel, { ...gf.SPIELE[spiel].def, ...store.get('opt-' + spiel, {}), ...opts });
      await kurz(); if (spiel === 'turnier') return los('.menue [data-k="Turnier"]'); if (spiel === 'chaos') return los('.menue [data-k="chaos"]');
      const art = spiel === 'bid' ? 'bid' : opts?.art; return (await los('.menue [data-k="Spielen"]')) && (await los('.spielkarte.' + (spiel === 'bid' ? 'brett' : spiel))) && (!['brett', 'bid', 'schach'].includes(spiel) || !art || los(`.artkarte[data-k="${art}"]`));
    };
    if (o.online) await oeffnen(!!o.ziel); if (o.ziel && !weg) { await zumSpiel(o.ziel); if (o.online) raumDialog(); }
  });
}

const EINRICHTEN = 'https://deploy.workers.cloudflare.com/?url=https://github.com/Brastib/lernen-macht-spa-/tree/main/worker/relay';
const GRUND = { keinraum: 'Unter diesem Code ist kein Raum offen. Stimmt der Code, und ist der Raum noch offen?', voll: 'Der Raum ist voll.', netz: 'Die Verbindung klappt nicht. Prüfe dein Internet und probiere es nochmal.', ohnerelay: 'Dein Netz und das vom Gastgeber lassen sich nicht direkt verbinden (oft bei Mobilfunk). Dafür braucht ihr den Weiterleiter-Server, und der ist noch nicht eingerichtet. Bis dahin: Geh ins selbe WLAN wie der Gastgeber.' };
export async function festBeitreten(start = '') {
  if (el) return; const { h, sheet } = await import('./ui.js'); await ladeName();
  const r = await sheet('Bei Grubenfest mitspielen', (body, close) => {
    const c = h('input.field', { type: 'text', value: festCode(start), placeholder: 'Code, 5 Zeichen', maxlength: 7, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Raum-Code' }), n = h('input.field', { type: 'text', value: meinName(), placeholder: 'Dein Name', maxlength: 14, autocomplete: 'off', 'aria-label': 'Dein Name' });
    const go = h('button.btn.primary', { text: 'Mitspielen', on: { click: () => { const k = festCode(c.value); if (k.length !== 5) return c.focus(); if (!n.value.trim()) return n.focus(); close({ code: k, name: n.value.trim() }); } } }); for (const x of [c, n]) x.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
    body.append(h('p.glabel', { text: 'Code vom Gastgeber' }), c, h('p.glabel', { text: 'Name' }), n, h('div.dlgactions', null, h('button.btn', { text: 'Abbrechen', on: { click: () => close(null) } }), go)); setTimeout(() => (c.value ? go : c).focus(), 60);
  });
  if (r) return gastAn(r);
}
// Aus einem offenen Raum der Spielezentrale: ohne Code-Eingabe
export const festMitspielen = (code, name) => gastAn({ code: festCode(code), name: String(name || '').slice(0, 14) || 'Gast' });
async function gastAn({ code, name }) {
  if (el) return; ls.set('festName', name); const zu = huelle(), e = el, bahn = document.createElement('div'), st = document.createElement('div'); bahn.style.cssText = 'flex:1;display:flex;min-width:0'; e.append(bahn, st);
  st.style.cssText = 'position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:18px;padding:28px;background:#141c40;color:#fff;text-align:center;font:600 19px/1.4 system-ui';
  const zeig = (t, knoepfe = []) => { st.hidden = !t; st.style.display = t ? 'grid' : 'none'; const p = document.createElement('p'); p.style.cssText = 'margin:0;max-width:34ch'; p.setAttribute('role', 'status'); p.textContent = t; st.replaceChildren(p, ...knoepfe.map(([l, f]) => { const b = document.createElement('button'); b.className = 'btn' + (l === 'Nochmal' ? ' primary' : ''); b.textContent = l; b.onclick = f; return b; })); };
  let gast = null; const raus = ['Abbrechen', () => { gast?.schluss(); zu(); }]; const ende = (g) => { if (!g) return zu(); zeig(g, [['Nochmal', () => { zu(); gastAn({ code, name }); }], ['Schließen', zu]]); };
  zeig('Verbinde …', [raus]);
  try { const { starteGast } = await import('./festgast.js'); gast = await starteGast({ code, name, id: meineId(), rahmen: bahn, status: (t) => zeig(t, t ? [raus] : []), ende }); if (!e.isConnected) gast.schluss(); e.gast = gast; } catch (x) { if (e.isConnected) { if (!x.art) console.error(x); ende(GRUND[x.art] || GRUND.netz); } }
}
