// Joel-Modus: Joels eigenes Spiel „Blast Isle“ (joel.html) im Vollbild, mit seiner Oberfläche und eigenem Spielstand.
// Heißt ein Profil „Jöhl“, startet nur dieser Modus: beim Tippen auf Erzbomber, nach dem Anlegen des Profils
// und beim Öffnen der App, wenn auf dem Gerät allein Jöhl spielt.
export const isJoel = (name) => /^j(ö|o\u0308|oe)hl$/i.test(String(name || '').trim());
let el = null;
export function openJoel() {
  if (el) return;
  const dunkel = matchMedia('(prefers-color-scheme: dark)').matches, f = document.createElement('iframe'), alt = document.activeElement;
  el = document.createElement('div'); el.className = 'joelfx';
  el.style.cssText = `position:fixed;inset:0;z-index:2147483000;box-sizing:border-box;display:flex;background:${dunkel ? '#1b2a4a' : '#9fd8ef'};padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)`;
  f.src = 'joel.html'; f.title = 'Blast Isle'; f.allow = 'clipboard-write; autoplay'; f.style.cssText = 'flex:1;width:100%;height:100%;border:0;display:block';
  f.addEventListener('load', () => f.focus());
  const zu = (e) => { if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data || e.data.joel !== 'exit') return; removeEventListener('message', zu); el.remove(); el = null; if (alt && alt.focus) try { alt.focus({ preventScroll: true }); } catch (er) { /* egal */ } };
  addEventListener('message', zu); el.append(f); document.body.append(el);
}
// Beim Start der App: nur wenn hier niemand außer Jöhl ein Profil hat
export function joelStart() {
  try { const l = JSON.parse(localStorage.getItem('gProfiles')) || []; if (l.length && l.every((p) => isJoel(p.name))) openJoel(); } catch (e) { /* egal */ }
}
