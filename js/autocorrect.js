// Autokorrektur beim Tippen (auch Pencil-Handschrift über Scribble): Deutsch im Fach Deutsch, Englisch im Fach Englisch.
// Unaufdringlich: korrigiert nur, wenn es sehr sicher ist, und zeigt dann kurz "Rückgängig".
// Bei unsicheren Wörtern erscheinen nur Vorschläge zum Antippen.
import { h, icon } from './ui.js';
import { loadSpell, loadLex, spellReady, known, skip, suggest, addUserWord, learnFix, forgetFix, translateDeEn, LANG_NAME } from './lang.js';

const DEF = { de: 'auto', en: 'auto', other: 'off', trans: 'off' }; // trans: im Englischen deutsche Wörter übersetzen
export function acCfg() { try { return { ...DEF, ...JSON.parse(localStorage.getItem('acCfg') || '{}') }; } catch (e) { return { ...DEF }; } }
export function setAcCfg(c) { try { localStorage.setItem('acCfg', JSON.stringify({ ...acCfg(), ...c })); } catch (e) { /* egal */ } window.dispatchEvent(new Event('accfg')); }
export const MODES = [['off', 'Aus'], ['hint', 'Nur Vorschläge'], ['auto', 'Automatisch']];

// Welche Sprache gilt für dieses Feld? 'de' | 'en' | null
function fieldLang(el) {
  if (!el || el.readOnly || el.disabled) return null;
  const tag = el.tagName;
  const host = el.closest('[data-aclang]');
  let l = host ? host.dataset.aclang : null;
  if (!l) {
    if (tag !== 'TEXTAREA') return null;                               // einzeilige Felder nur, wenn sie es ausdrücklich wollen
    if (el.getAttribute('spellcheck') === 'false' || el.getAttribute('autocorrect') === 'off') return null;
    l = 'auto';
  }
  if (l === 'off') return null;
  if (tag !== 'TEXTAREA' && !(tag === 'INPUT' && /^(text|)$/.test(el.type || ''))) return null;
  const cfg = acCfg();
  if (l === 'auto') {
    const s = document.documentElement.dataset.subjlang;
    if (s === 'de' || s === 'en') l = s;
    else l = cfg.other === 'de' ? 'de' : cfg.other === 'en' ? 'en' : null;
    if (!l) return null;
  }
  if (cfg[l] === 'off') return null;
  return l;
}
const modeOf = (l) => acCfg()[l];

// ---------- kleine Leiste unter dem Feld ----------
let bar = null, barTimer = 0, barFor = null;
function hideBar() { clearTimeout(barTimer); if (bar) { bar.classList.add('out'); const b = bar; setTimeout(() => b.remove(), 180); bar = null; barFor = null; } }
function keepFocus(btn) {
  // Tippen auf die Leiste darf das Textfeld nicht verlassen (sonst schließt der Editor das Textfeld)
  btn.addEventListener('pointerdown', (e) => e.preventDefault());
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  return btn;
}
function showBar(el, kids, ms) {
  hideBar();
  bar = h('div.acbar', { role: 'status' }, ...kids);
  barFor = el;
  bar.addEventListener('pointerdown', (e) => e.preventDefault());
  document.body.append(bar);
  place(el);
  barTimer = setTimeout(hideBar, ms);
}
function place(el) {
  if (!bar) return;
  // alles in Seiten-Koordinaten (funktioniert auch, wenn die iPad-Tastatur den sichtbaren Bereich verschiebt)
  const r = el.getBoundingClientRect();
  const vv = window.visualViewport;
  const visTop = scrollY + (vv ? vv.offsetTop : 0), visH = vv ? vv.height : innerHeight;
  const visLeft = scrollX + (vv ? vv.offsetLeft : 0), visW = vv ? vv.width : innerWidth;
  const bh = bar.offsetHeight || 44, bw = bar.offsetWidth || 260;
  let y = r.bottom + scrollY + 8;
  if (y + bh > visTop + visH - 8) y = r.top + scrollY - bh - 8;
  y = Math.max(visTop + 8, Math.min(visTop + visH - bh - 8, y));
  const x = Math.max(visLeft + 8, Math.min(visLeft + visW - bw - 8, r.left + scrollX));
  bar.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

// Wort im Feld ersetzen (prüft, dass dort noch das alte Wort steht)
function replaceAt(el, i, oldW, newW) {
  let at = el.value.substr(i, oldW.length) === oldW ? i : el.value.lastIndexOf(oldW, i + 40);
  if (at < 0) return false;
  const caret = el.selectionStart, d = newW.length - oldW.length;
  el.value = el.value.slice(0, at) + newW + el.value.slice(at + oldW.length);
  const c = caret >= at + oldW.length ? caret + d : caret;
  try { el.setSelectionRange(c, c); } catch (e) { /* egal */ }
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }));
  return true;
}

function chipBtn(text, cls, fn) { return keepFocus(h('button.acchip' + cls, { type: 'button', on: { click: fn } }, text)); }

function offerFix(el, l, word, i, fixed) {
  showBar(el, [
    h('span.acmsg', null, icon('check'), h('s', { text: word }), ' ', h('b', { text: fixed })),
    chipBtn('Rückgängig', '.ghost', () => { replaceAt(el, i, fixed, word); addUserWord(l, word); forgetFix(l, word.toLowerCase()); hideBar(); }),
  ], 4200);
}
function offerSugg(el, l, word, i, list) {
  showBar(el, [
    h('span.acmsg.q', { text: `${LANG_NAME[l]}: ${word}?` }),
    ...list.slice(0, 3).map((s) => chipBtn(s, '', () => { replaceAt(el, i, word, s); learnFix(l, word, s); hideBar(); })),
    chipBtn('Ist richtig', '.ghost', () => { addUserWord(l, word); hideBar(); }),
    keepFocus(h('button.acx', { type: 'button', 'aria-label': 'Schließen', on: { click: hideBar } }, icon('close'))),
  ], 7000);
}

// Prüft die fertig getippten Wörter im Bereich [from, to)
function checkRange(el, l, from, to) {
  const sp = spellReady(l);
  if (!sp) return;
  const other = spellReady(l === 'de' ? 'en' : 'de');
  const text = el.value;
  let s = from;
  while (s > 0 && /[\p{L}'-]/u.test(text[s - 1])) s--;
  const seg = text.slice(s, to);
  const re = /[\p{L}][\p{L}'-]*/gu;
  const trans = l === 'en' && acCfg().trans === 'on';
  let m, last = null, de = null;
  while ((m = re.exec(seg))) {
    let w = m[0].replace(/['-]+$/, '');
    const i = s + m.index;
    if (i + w.length >= to && to === text.length && !/[\s.,!?;:)"“]/.test(text[i + w.length] || '')) continue; // noch nicht fertig getippt
    const before = text.slice(0, i).replace(/[\s"„“»«'(]+$/, '');
    const start = !before || /[.!?:\n]$/.test(before);
    if (skip(w) || known(sp, w, start)) continue;
    if (other && !sp.lower.has(w.toLowerCase()) && known(other, w, true)) { if (trans) de = { w, i, start }; continue; } // Wort der anderen Sprache: in Ruhe lassen (oder übersetzen)
    last = { w, i, start };
  }
  if (de && (!last || de.i > last.i)) { translateWord(el, de); return; }
  if (!last) return;
  const res = suggest(sp, last.w, { start: last.start });
  if (!res.list.length) return;
  if (res.auto && modeOf(l) === 'auto') {
    if (replaceAt(el, last.i, last.w, res.auto)) offerFix(el, l, last.w, last.i, res.auto);
  } else offerSugg(el, l, last.w, last.i, res.list.map((x) => x.w));
}

// Deutsches Wort im Englischen -> direkt übersetzen (Rückgängig + andere Bedeutungen zum Antippen)
async function translateWord(el, t) {
  const r = await translateDeEn(t.w).catch(() => null);
  if (!r || !r.list.length) return;
  let en = r.list[0];
  if (t.start) en = en.charAt(0).toUpperCase() + en.slice(1);
  if (!replaceAt(el, t.i, t.w, en)) return;
  let cur = en;
  showBar(el, [
    h('span.acmsg', null, h('span.acflag', { text: 'DE→EN' }), h('s', { text: t.w }), ' ', h('b', { text: en }), r.base ? h('small', { text: `(von ${r.base})` }) : null),
    ...r.list.slice(1, 3).map((alt) => chipBtn(alt, '', () => { if (replaceAt(el, t.i, cur, alt)) cur = alt; hideBar(); })),
    chipBtn('Rückgängig', '.ghost', () => { replaceAt(el, t.i, cur, t.w); hideBar(); }),
  ], 6000);
}

let inited = false;
export function initAutocorrect() {
  if (inited) return; inited = true;
  document.addEventListener('focusin', (e) => {
    const l = fieldLang(e.target);
    if (!l) return;
    loadSpell(l).catch(() => {});
    loadSpell(l === 'de' ? 'en' : 'de').catch(() => {});             // für "Wort der anderen Sprache"
    if (l === 'en' && acCfg().trans === 'on') loadLex('de').catch(() => {});
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!e.isTrusted || e.inputType === 'insertReplacementText' || e.inputType?.startsWith('delete') || e.inputType?.startsWith('history')) return;
    const l = fieldLang(el);
    if (!l) return;
    const pos = el.selectionStart;
    if (pos == null) return;
    const data = e.data ?? (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph' ? '\n' : '');
    if (!data || !/[\s.,!?;:)"“]$/.test(data)) return;                // erst prüfen, wenn das Wort fertig ist
    checkRange(el, l, Math.max(0, pos - data.length), pos - 1);
  }, true);
  document.addEventListener('focusout', (e) => { if (barFor && e.target === barFor) setTimeout(() => { if (document.activeElement !== barFor) hideBar(); }, 50); });
  window.visualViewport?.addEventListener('resize', () => barFor && place(barFor));
}

// Status-Text für Kacheln
export function acLabel(l) { return { off: 'Aus', hint: 'Nur Vorschläge', auto: 'An' }[acCfg()[l]] || 'An'; }
