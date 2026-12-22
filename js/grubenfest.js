// Grubenfest: die Party- und Turnier-App (Ordner grubenfest/, eigener Spielstand) im Vollbild über der Lern-App.
// Technik und Aktualisieren: docs/grubenfest.md
let el = null;
export function openGrubenfest() {
  if (el) return;
  const f = document.createElement('iframe'), alt = document.activeElement;
  el = document.createElement('div'); el.className = 'grubenfx';
  el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;box-sizing:border-box;display:flex;background:#141c40;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)';
  f.src = 'grubenfest/index.html'; f.title = 'Grubenfest'; f.allow = 'autoplay; gamepad; fullscreen; clipboard-write'; f.style.cssText = 'flex:1;width:100%;height:100%;border:0;display:block';
  f.addEventListener('load', () => f.focus());
  const zu = (e) => { if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data || e.data.grubenfest !== 'exit') return; removeEventListener('message', zu); el.remove(); el = null; if (alt && alt.focus) try { alt.focus({ preventScroll: true }); } catch (er) { /* egal */ } };
  addEventListener('message', zu); el.append(f); document.body.append(el);
}
