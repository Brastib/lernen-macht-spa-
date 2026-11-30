// Wörterbuch (Deutsch + Englisch), Text prüfen und Einstellungen der Autokorrektur.
// Ehrlich: Das ist KEIN Duden. Duden-Inhalte sind urheberrechtlich geschützt.
// Hier stecken freie Wortlisten und Wörterbücher (Quellen unten in der App und in dict/LIZENZEN.txt).
import { h, icon, toast } from './ui.js';
import { loadSpell, loadLex, known, skip, suggest, lookup, prefixWords, checkText, zipf, offlineState, downloadAll, userWords, removeUserWord, learnFix, ownFixes, presetFixes, forgetFix, LANG_NAME } from './lang.js';
import { acCfg, setAcCfg, MODES, acLabel } from './autocorrect.js';

const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } } };
export const subjLang = (name) => (/deutsch|german/i.test(name || '') ? 'de' : /englisch|english/i.test(name || '') ? 'en' : null);
const isCap = (w) => w && w[0] !== w[0].toLowerCase();

function speak(text, l) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = l === 'en' ? 'en-GB' : 'de-DE';
    u.rate = 0.9;
    speechSynthesis.speak(u);
  } catch (e) { toast('Vorlesen geht hier nicht'); }
}

// ================= Werkzeug-Seite =================
export function dictWidget(root) {
  let l = store.get('dictLang', document.documentElement.dataset.subjlang === 'en' ? 'en' : 'de');
  let mode = store.get('dictMode', 'look');
  const top = h('div.dxtop');
  const body = h('div.dxbody');
  root.append(top, body);
  const draw = () => {
    top.textContent = '';
    const langs = h('div.seg');
    for (const [k, t] of [['de', 'Deutsch'], ['en', 'Englisch']]) langs.append(h('button' + (k === l ? '.on' : ''), { type: 'button', text: t, on: { click: () => { l = k; store.set('dictLang', k); draw(); } } }));
    const modes = h('div.seg');
    for (const [k, t] of [['look', 'Nachschlagen'], ['check', 'Text prüfen'], ['set', 'Autokorrektur']]) modes.append(h('button' + (k === mode ? '.on' : ''), { type: 'button', text: t, on: { click: () => { mode = k; store.set('dictMode', k); draw(); } } }));
    top.append(langs, modes);
    body.textContent = '';
    if (mode === 'look') lookPane(body, l);
    else if (mode === 'check') checkPane(body, l, (q) => { store.set('dictQ_' + l, q); mode = 'look'; store.set('dictMode', 'look'); draw(); });
    else settingsPane(body);
  };
  draw();
}

function loading(box, l) {
  box.textContent = '';
  box.append(h('div.dxload', null, h('span.spin'), h('span', { text: `${LANG_NAME[l]}es Wörterbuch wird geladen … (nur beim ersten Mal, danach offline)` })));
}

// ---------- Nachschlagen ----------
function lookPane(root, l) {
  const q = h('input.field.dxq', { type: 'text', placeholder: l === 'de' ? 'Wort eingeben, z. B. Rhythmus' : 'Type a word, e.g. beautiful', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'data-aclang': 'off', 'aria-label': 'Wort suchen', value: store.get('dictQ_' + l, '') });
  const res = h('div.dxres');
  const field = h('div.dxsearch', null, icon('search'), q,
    h('button.icbtn', { type: 'button', 'aria-label': 'Leeren', on: { click: () => { q.value = ''; store.set('dictQ_' + l, ''); run(); q.focus(); } } }, icon('close')));
  root.append(field, res);
  let timer = 0, seq = 0;
  const run = async () => {
    const my = ++seq;
    const text = q.value.trim();
    store.set('dictQ_' + l, q.value);
    if (!text) { res.textContent = ''; res.append(h('p.calm.dxhint', { text: l === 'de' ? 'Tippe oder schreib ein Wort. Du siehst, wie man es schreibt und trennt, die Wortart, ähnliche Wörter und was es auf Englisch heißt.' : 'Tippe ein englisches Wort. Du siehst, was es auf Deutsch heißt, die Wortart, Silben und eine Erklärung auf Englisch.' })); return; }
    let sp;
    try {
      if (!(await Promise.race([loadSpell(l).then(() => true), new Promise((r) => setTimeout(() => r(false), 80))]))) loading(res, l);
      sp = await loadSpell(l);
      await loadLex(l);
    } catch (e) { res.textContent = ''; res.append(h('p.calm', { text: 'Das Wörterbuch konnte nicht geladen werden. Beim ersten Mal braucht es Internet (danach geht es offline).' })); return; }
    if (my !== seq) return;
    res.textContent = '';
    const word = text.split(/\s+/)[0];
    const hit = await lookup(l, word);
    if (my !== seq) return;
    const ok = skip(word) || known(sp, word, true);
    if (!ok) {
      const s = suggest(sp, word, { start: true });
      const box = h('div.dxcard.dxwrong', null, h('h3', null, icon('close'), ` So schreibt man „${word}“ nicht.`));
      if (s.list.length) {
        box.append(h('p.calm', { text: 'Meintest du:' }), h('div.dxchips', null, ...s.list.slice(0, 5).map((x) => h('button.dxchip.big', { type: 'button', text: x.w, on: { click: () => { q.value = x.w; run(); } } }))));
      } else box.append(h('p.calm', { text: 'Kein ähnliches Wort gefunden.' }));
      res.append(box);
    } else if (hit) {
      res.append(entryCard(l, hit, sp, word, (w) => { q.value = w; run(); }));
    } else {
      res.append(h('div.dxcard', null, h('h3.dxok', null, icon('check'), ` „${word}“ ist richtig geschrieben.`), h('p.calm', { text: 'Zu diesem Wort gibt es hier keine Erklärung (zum Beispiel bei seltenen oder zusammengesetzten Wörtern).' })));
    }
    const more = prefixWords(sp, word, 10).filter((w) => w.toLowerCase() !== word.toLowerCase());
    if (more.length) res.append(h('div.dxmore', null, h('h4', { text: `Wörter mit „${word.toLowerCase()} …“` }), h('div.dxchips', null, ...more.map((w) => h('button.dxchip', { type: 'button', text: w, on: { click: () => { q.value = w; run(); } } })))));
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 160); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(timer); run(); q.blur(); } });
  run();
}

function freqLabel(z) {
  if (z >= 5) return ['sehr häufig', 3];
  if (z >= 3.8) return ['häufig', 2];
  if (z >= 2.5) return ['gelegentlich', 1];
  return ['selten', 0];
}

function entryCard(l, hit, sp, typed, go) {
  const [forms, syl, ipa, pos, mean, extra] = hit.entry;
  const noun = pos[0] === 'Nomen' || pos[0] === 'Name';
  const head = (l === 'de' ? (noun ? forms.find(isCap) : forms.find((f) => !isCap(f))) : null) || forms[0];
  const z = zipf(sp, head);
  const [fl, fn] = freqLabel(z);
  const card = h('article.dxcard.dxentry');
  const sylText = matchCase(syl || '', head);
  card.append(h('div.dxhead', null,
    h('div.dxtitle', null, h('h2', { text: head }), h('div.dxsub', null, sylText && sylText.includes('·') ? h('span.dxsyl', { text: sylText.replace(/·/g, ' · ') }) : null, ipa ? h('span.dxipa', { text: ipa }) : null)),
    h('button.btn.dxspeak', { type: 'button', 'aria-label': 'Vorlesen', on: { click: () => speak(head, l) } }, icon('speak'), h('span', { text: 'Anhören' }))));
  if (hit.from && hit.from.toLowerCase() !== head.toLowerCase()) card.append(h('p.dxfrom', { text: `„${hit.from}“ ist eine Form von „${head}“${hit.note ? ` (${hit.note})` : ''}.` }));
  const tags = h('div.dxtags', null, ...pos.map((p) => h('span.dxtag', { text: p })), h('span.dxfreq', { title: 'Wie oft das Wort vorkommt' }, h('i' + (fn >= 1 ? '.on' : '')), h('i' + (fn >= 2 ? '.on' : '')), h('i' + (fn >= 3 ? '.on' : '')), h('span', { text: fl })));
  card.append(tags);
  if (l === 'de') {
    const small = forms.find((f) => !isCap(f)), big = forms.find(isCap);
    if (small && big) card.append(h('p.dxnote', { text: `Beides gibt es: „${small}“ klein (z. B. als ${pos.find((p) => p !== 'Nomen') || 'Verb'}) und „${big}“ groß als Nomen (z. B. „das ${big}“).` }));
    else if (noun) card.append(h('p.dxnote', { text: 'Nomen – wird großgeschrieben.' }));
    if (typed && typed !== head && typed.toLowerCase() === head.toLowerCase() && !forms.includes(typed) && !isCap(typed) && big) card.append(h('p.dxnote.warn', { text: `Achtung: „${typed}“ klein ist falsch, richtig ist „${big}“.` }));
  }
  if (l === 'de') {
    if (mean.length) card.append(sec('Auf Englisch', h('ol.dxlist', null, ...mean.map((m) => h('li', { text: m })))));
    if (extra.length) card.append(sec('Ähnliche Wörter (Synonyme)', h('div.dxsyn', null, ...extra.map((g) => h('div.dxchips', null, ...g.map((w) => (/\s/.test(w) ? h('span.dxchip.flat', { text: w }) : h('button.dxchip', { type: 'button', text: w, on: { click: () => go(w) } }))))))));
  } else {
    if (mean.length) card.append(sec('Auf Deutsch', h('ol.dxlist', null, ...mean.map(([de, hint]) => h('li', null, h('b', { text: de }), hint ? h('small', { text: hint }) : null)))));
    if (extra.length) card.append(sec('Erklärung auf Englisch', h('ol.dxlist', null, ...extra.map((m) => h('li', { text: m })))));
  }
  return card;
}
// Silben "Ge·hen" an die gezeigte Schreibweise anpassen ("ge·hen")
function matchCase(syl, head) {
  if (syl.replace(/·/g, '').toLowerCase() !== head.toLowerCase()) return '';
  let j = 0, out = '';
  for (const c of syl) out += c === '·' ? c : head[j++];
  return out;
}
const sec = (title, el) => h('section.dxsec', null, h('h4', { text: title }), el);

// ---------- Text prüfen ----------
function checkPane(root, l, toLook) {
  const ta = h('textarea.field.area.dxtext', { rows: 7, placeholder: l === 'de' ? 'Text hier hineinschreiben oder einfügen, dann „Prüfen“.' : 'Englischen Text hier hineinschreiben oder einfügen, dann „Prüfen“.', 'data-aclang': 'off', spellcheck: false, autocapitalize: 'sentences' });
  ta.value = store.get('dictText_' + l, '');
  const out = h('div.dxcheck');
  const fixAll = h('button.btn', { type: 'button', hidden: true }, icon('check'), h('span', { text: 'Alle sicheren Fehler verbessern' }));
  const run = async () => {
    store.set('dictText_' + l, ta.value);
    out.textContent = '';
    if (!ta.value.trim()) { fixAll.hidden = true; return; }
    loading(out, l);
    let sp, other = null;
    try { sp = await loadSpell(l); other = await loadSpell(l === 'de' ? 'en' : 'de').catch(() => null); } catch (e) { out.textContent = 'Das Wörterbuch konnte nicht geladen werden.'; return; }
    const errs = checkText(sp, ta.value, other);
    out.textContent = '';
    const text = ta.value;
    const p = h('div.dxmarked');
    let i = 0;
    for (const e of errs) {
      p.append(text.slice(i, e.i));
      const mark = h('button.dxerr' + (e.auto ? '' : '.unsure'), { type: 'button', text: e.w, on: { click: () => pick(mark, e) } });
      p.append(mark);
      i = e.i + e.w.length;
    }
    p.append(text.slice(i));
    out.append(h('p.dxsum', { text: errs.length ? `${errs.length} ${errs.length === 1 ? 'Stelle' : 'Stellen'} gefunden. Tippe ein markiertes Wort an.` : 'Keine Fehler gefunden.' }), p);
    if (errs.length) out.append(h('p.calm.small', { text: 'Rot = ziemlich sicher falsch, gelb = unbekanntes Wort (vielleicht ein Name). Grammatik (z. B. das/dass) prüft das Wörterbuch nicht.' }));
    const sure = errs.filter((e) => e.auto);
    fixAll.hidden = !sure.length;
    fixAll.onclick = () => {
      let t = ta.value;
      for (const e of [...sure].sort((a, b) => b.i - a.i)) t = t.slice(0, e.i) + e.auto + t.slice(e.i + e.w.length);
      ta.value = t; run(); toast(`${sure.length} verbessert`);
    };
  };
  const pick = (mark, e) => {
    document.querySelector('.dxpop')?.remove();
    const pop = h('div.dxpop', null,
      e.sugg.length ? h('div.dxchips', null, ...e.sugg.slice(0, 5).map((s) => h('button.dxchip.big', { type: 'button', text: s, on: { click: () => { ta.value = ta.value.slice(0, e.i) + s + ta.value.slice(e.i + e.w.length); learnFix(l, e.w, s); pop.remove(); run(); } } }))) : h('p.calm', { text: 'Keine Vorschläge.' }),
      h('div.dxpopfoot', null,
        h('button.txt', { type: 'button', text: 'Ist richtig (merken)', on: { click: async () => { (await import('./lang.js')).addUserWord(l, e.w); pop.remove(); run(); } } }),
        h('button.txt', { type: 'button', text: 'Nachschlagen', on: { click: () => { pop.remove(); toLook(e.sugg[0] || e.w); } } })));
    // als Blase unter dem Wort (der Text darunter verschiebt sich nicht)
    const box = mark.closest('.dxmarked');
    box.append(pop);
    const top = mark.offsetTop + mark.offsetHeight + 6;
    pop.style.top = top + 'px';
    pop.style.left = Math.max(8, Math.min(box.clientWidth - pop.offsetWidth - 8, mark.offsetLeft - 12)) + 'px';
    const need = top + pop.offsetHeight + 12;
    if (need > box.clientHeight) box.style.paddingBottom = (need - box.clientHeight + 16) + 'px';
    setTimeout(() => document.addEventListener('pointerdown', function off(ev) { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('pointerdown', off); } }), 0);
  };
  root.append(ta, h('div.dxactions', null, h('button.btn.primary', { type: 'button', on: { click: run } }, icon('search'), h('span', { text: 'Prüfen' })), fixAll), out);
  if (ta.value.trim()) run();
}

// ---------- Einstellungen ----------
async function settingsPane(root) {
  const cfg = acCfg();
  const row = (title, sub, key, opts) => {
    const seg = h('div.seg.wrap');
    for (const [k, t] of opts) seg.append(h('button' + (cfg[key] === k ? '.on' : ''), { type: 'button', text: t, on: { click: () => { setAcCfg({ [key]: k }); cfg[key] = k; [...seg.children].forEach((b, i) => b.classList.toggle('on', opts[i][0] === k)); } } }));
    return h('div.dxset', null, h('div.dxsettext', null, h('b', { text: title }), h('small', { text: sub })), seg);
  };
  root.append(h('div.dxcard', null,
    h('h3', { text: 'Autokorrektur beim Schreiben' }),
    h('p.calm', { text: 'Wirkt in Textfeldern (auch wenn du mit dem Pencil in ein Textfeld schreibst). Sichere Fehler werden verbessert, kurz siehst du „Rückgängig“. Bei unsicheren Wörtern kommen nur Vorschläge zum Antippen.' }),
    row('Im Fach Deutsch', 'Deutsche Rechtschreibung', 'de', MODES),
    row('Im Fach Englisch', 'Englische Rechtschreibung (britisch und amerikanisch)', 'en', MODES),
    row('Englisch: Deutsch übersetzen', 'Schreibst du im Fach Englisch ein deutsches Wort, wird es direkt durch das englische ersetzt (mit Rückgängig)', 'trans', [['off', 'Aus'], ['on', 'An']]),
    row('Überall sonst', 'Andere Fächer, Startseite, Hausaufgaben ohne Fach', 'other', [['off', 'Aus'], ['de', 'Deutsch'], ['en', 'Englisch']]),
    h('p.calm.small', { text: 'Bei Lernkarten gilt die Sprache der Kartenseite. Wörter der jeweils anderen Sprache (z. B. deutsche Wörter im Englisch-Heft) werden nie verändert.' })));
  const learned = h('div.dxchips');
  const drawLearned = () => {
    learned.textContent = '';
    const all = [...userWords('de').map((w) => ['de', w]), ...userWords('en').map((w) => ['en', w])];
    if (!all.length) learned.append(h('p.calm', { text: 'Noch keine. Wenn du bei einem Vorschlag „Ist richtig“ oder „Rückgängig“ tippst, landet das Wort hier und wird nicht mehr verändert.' }));
    for (const [ll, w] of all) learned.append(h('span.dxchip.flat', null, h('span', { text: w }), h('small', { text: ll.toUpperCase() }), h('button.acx', { type: 'button', 'aria-label': 'Entfernen', on: { click: () => { removeUserWord(ll, w); drawLearned(); } } }, icon('close'))));
  };
  drawLearned();
  root.append(h('div.dxcard', null, h('h3', { text: 'Gemerkte Wörter' }), learned));
  // Deine typischen Fehler: fest eingebaut + was die App von dir gelernt hat
  const mine = h('div.dxfixes');
  const drawMine = () => {
    mine.textContent = '';
    const own = [...Object.entries(ownFixes('de')).map(([a, b]) => ['de', a, b]), ...Object.entries(ownFixes('en')).map(([a, b]) => ['en', a, b])];
    if (own.length) {
      mine.append(h('h4', { text: 'Von dir gelernt' }), h('div.dxchips', null, ...own.reverse().map(([ll, a, b]) => h('span.dxchip.flat.fix', null, h('s', { text: a }), h('b', { text: b }), h('small', { text: ll.toUpperCase() }), h('button.acx', { type: 'button', 'aria-label': 'Vergessen', on: { click: () => { forgetFix(ll, a); drawMine(); } } }, icon('close'))))));
    } else mine.append(h('p.calm', { text: 'Noch nichts gelernt. Wenn du bei einem Vorschlag das richtige Wort antippst, merkt sich die App das und verbessert es beim nächsten Mal sofort.' }));
    const pre = Object.entries(presetFixes('de'));
    mine.append(h('h4', { text: 'Fest eingebaut (aus deinen Nachrichten)' }), h('div.dxchips', null, ...pre.map(([a, b]) => h('span.dxchip.flat.fix', null, h('s', { text: a }), h('b', { text: b })))));
  };
  drawMine();
  root.append(h('div.dxcard', null, h('h3', { text: 'Deine typischen Fehler' }),
    h('p.calm', { text: 'Diese Fehler verbessert die App immer sofort. Außerdem rechnet sie bei allen Wörtern mit deinen typischen Mustern: Buchstaben-Dreher (Englsich), Nachbartaste mitgetippt (scvhalten), ie/ei, i/ü/y, vergessene Buchstaben (Radirgummi), Dehnungs-h, fehlender Doppelkonsonant.' }), mine));
  const st = h('p.calm');
  const dl = h('button.btn', { type: 'button', on: { click: async () => {
    dl.disabled = true; st.textContent = 'Wird geladen … (ca. 8 MB)';
    try { await downloadAll(); st.textContent = 'Deutsch und Englisch sind offline gespeichert.'; } catch (e) { st.textContent = 'Laden hat nicht geklappt. Ist Internet da?'; }
    dl.disabled = false;
  } } }, icon('save'), h('span', { text: 'Jetzt offline speichern' }));
  offlineState().then((s) => { st.textContent = s.de && s.en ? 'Deutsch und Englisch sind offline gespeichert.' : `Offline gespeichert: Deutsch ${s.de ? 'ja' : 'nein'}, Englisch ${s.en ? 'ja' : 'nein'}. Die App lädt die Wörterbücher von selbst, sobald Internet da ist.`; });
  root.append(h('div.dxcard', null, h('h3', { text: 'Offline' }), st, dl));
  root.append(h('div.dxcard.dxsrc', null, h('h3', { text: 'Woher kommen die Wörter?' }),
    h('p', { text: 'Das ist kein Duden: Die Inhalte vom Duden sind urheberrechtlich geschützt und dürfen nicht in eine eigene App. Stattdessen nutzt die App freie Wörterbücher:' }),
    h('ul.dxlist', null,
      h('li', { text: 'Rechtschreibung Deutsch: igerman98 / LibreOffice-Wörterbuch (Björn Jacke, GPL) – geprüft mit Wort-Häufigkeiten aus wordfreq (Robyn Speer, CC BY-SA 4.0).' }),
      h('li', { text: 'Rechtschreibung Englisch: SCOWL / Hunspell en_US und en_GB (Kevin Atkinson u. a., frei) und typische Tippfehler aus cspell (CC BY-SA 4.0).' }),
      h('li', { text: 'Bedeutungen, Übersetzungen, Wortarten, Lautschrift: Wiktionary (über kaikki.org / Langle, CC BY-SA 4.0).' }),
      h('li', { text: 'Synonyme: OpenThesaurus (Daniel Naber, LGPL). Silbentrennung: Trennmuster aus LibreOffice (pyphen).' })),
    h('p.calm.small', { text: 'Grenzen: Grammatik (das/dass, seid/seit) und Kommas prüft die App nicht. Der Artikel (der/die/das) fehlt in diesen Quellen. Die deutschen Bedeutungen sind auf Englisch erklärt, weil es keine freie deutsche Erklärungs-Sammlung zum Mitnehmen gibt.' })));
}

// ================= Kacheln im Fach Deutsch / Englisch =================
export function langTools(l, go) {
  const tile = (ic, title, sub, fn) => h('button.ptile', { type: 'button', on: { click: fn } }, h('span.ptileic', null, icon(ic)), h('b', { text: title }), h('small', { text: sub }));
  const open = (mode) => { store.set('dictLang', l); store.set('dictMode', mode); go({ view: 'kit', tab: 'dict' }); };
  const acTile = tile('check', 'Autokorrektur', '', () => {
    const now = acCfg()[l];
    setAcCfg({ [l]: now === 'off' ? 'auto' : 'off' });
    upd();
    toast(`Autokorrektur ${LANG_NAME[l]}: ${acCfg()[l] === 'off' ? 'aus' : 'an'}`);
  });
  const upd = () => {
    const on = acCfg()[l] !== 'off';
    acTile.classList.toggle('acoff', !on);
    acTile.querySelector('small').textContent = `${acLabel(l)} · tippen zum ${on ? 'Ausschalten' : 'Einschalten'}`;
  };
  upd();
  let trTile = null;
  if (l === 'en') {
    trTile = tile('swap', 'Deutsch → Englisch', '', () => {
      setAcCfg({ trans: acCfg().trans === 'on' ? 'off' : 'on' });
      updTr();
      toast(acCfg().trans === 'on' ? 'Deutsche Wörter werden jetzt direkt übersetzt' : 'Übersetzen aus');
    });
  }
  const updTr = () => {
    if (!trTile) return;
    const on = acCfg().trans === 'on';
    trTile.classList.toggle('acoff', !on);
    trTile.querySelector('small').textContent = `${on ? 'An' : 'Aus'} · deutsche Wörter beim Schreiben übersetzen`;
  };
  updTr();
  return h('section.subsec', null, h('h2.section', { text: 'Werkzeuge' }), h('div.ptiles', null,
    tile('abc', 'Wörterbuch', l === 'de' ? 'Rechtschreibung, Silben, Synonyme, Englisch' : 'Deutsch, Wortart, Erklärung, Silben', () => open('look')),
    tile('search', 'Text prüfen', l === 'de' ? 'Fehler im Text finden' : 'Spelling im Text finden', () => open('check')),
    acTile, trTile));
}

// Wörterbücher im Hintergrund holen, damit sie offline da sind (einmal, nur mit Internet)
export function prefetchDicts() {
  const go = async () => {
    try {
      if (!navigator.onLine) return;
      const s = await offlineState();
      if (s.de && s.en) return;
      await downloadAll();
    } catch (e) { /* nächstes Mal */ }
  };
  (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(() => setTimeout(go, 8000));
}
