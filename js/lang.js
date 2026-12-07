// Rechtschreibung + Wörterbuch für Deutsch und Englisch, komplett offline.
// Daten: freie Wortlisten (siehe dict/LIZENZEN.txt), KEIN Duden (dessen Inhalte sind geschützt).
// Die Dateien werden einmal geladen und im Speicher 'lernapp-dict' behalten (übersteht App-Updates).

const DV = 1; // Daten-Version: bei neuen Wortlisten erhöhen (Dateinamen ändern sich mit)
const BASE = new URL('../dict/', import.meta.url).href;
const FILES = { de: [`de-words-${DV}.txt`, `de-lex-${DV}.json`], en: [`en-words-${DV}.txt`, `en-lex-${DV}.json`, `en-miss-${DV}.json`] };
export const DICT_CACHE = 'lernapp-dict';
export const LANG_NAME = { de: 'Deutsch', en: 'Englisch' };

async function getFile(name) {
  const url = BASE + name;
  let c = null;
  try { c = await caches.open(DICT_CACHE); const hit = await c.match(url); if (hit) return hit; } catch (e) { /* kein Cache-Speicher */ }
  const res = await fetch(url);
  if (!res.ok) throw new Error('Wörterbuch-Datei fehlt: ' + name);
  if (c) { try { await c.put(url, res.clone()); } catch (e) { /* voll? egal */ } }
  return res;
}
// Alte Daten-Versionen aufräumen
async function tidy() {
  try {
    const c = await caches.open(DICT_CACHE);
    const keep = new Set(Object.values(FILES).flat().map((f) => BASE + f));
    for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
  } catch (e) { /* egal */ }
}

export async function offlineState() {
  const out = {};
  try {
    const c = await caches.open(DICT_CACHE);
    for (const [l, fs] of Object.entries(FILES)) {
      let all = true;
      for (const f of fs) if (!(await c.match(BASE + f))) all = false;
      out[l] = all;
    }
  } catch (e) { out.de = out.en = false; }
  return out;
}
export async function downloadAll() {
  for (const l of ['de', 'en']) { await loadSpell(l); await loadLex(l); }
  await tidy();
}

// ---------------- Rechtschreib-Liste ----------------
const spellP = {}, lexP = {};
export function spellReady(l) { return spellP[l]?.done ? spellP[l].v : null; }
export function loadSpell(l) {
  if (!spellP[l]) {
    const p = spellP[l] = (async () => {
      const txt = await (await getFile(FILES[l][0])).text();
      const freq = new Map();   // Schreibweise -> Häufigkeit (Zipf × 10)
      const lower = new Map();  // kleingeschrieben -> [Schreibweisen]
      let n = 0;   // in Häppchen einlesen, damit die App (und Spiele) beim Laden nicht hängen
      for (const line of txt.split('\n')) {
        const t = line.indexOf('\t');
        if (t < 0) continue;
        const z = +line.slice(0, t);
        for (const w of line.slice(t + 1).split(' ')) {
          if (!w) continue;
          if (++n % 12000 === 0) await new Promise((r) => setTimeout(r, 0));
          freq.set(w, z);
          const k = w.toLowerCase();
          const a = lower.get(k);
          if (a) a.push(w); else lower.set(k, [w]);
        }
      }
      let miss = null;
      if (l === 'en') { try { miss = await (await getFile(FILES.en[2])).json(); } catch (e) { miss = {}; } }
      const sp = { lang: l, freq, lower, miss, phon: null };
      p.v = sp; p.done = true;
      return sp;
    })();
    p.catch(() => { delete spellP[l]; });
  }
  return spellP[l];
}
export function loadLex(l) {
  if (!lexP[l]) {
    lexP[l] = getFile(FILES[l][1]).then((r) => r.json());
    lexP[l].catch(() => { delete lexP[l]; });
  }
  return lexP[l];
}

// ---------------- eigene Wörter ("Ist richtig") ----------------
const userKey = (l) => 'acUser_' + l;
export function userWords(l) { try { return JSON.parse(localStorage.getItem(userKey(l)) || '[]'); } catch (e) { return []; } }
export function addUserWord(l, w) { const a = userWords(l); if (!a.includes(w)) { a.push(w); try { localStorage.setItem(userKey(l), JSON.stringify(a.slice(-2000))); } catch (e) { /* egal */ } } }
export function removeUserWord(l, w) { try { localStorage.setItem(userKey(l), JSON.stringify(userWords(l).filter((x) => x !== w))); } catch (e) { /* egal */ } }

// ---------------- deine typischen Fehler ----------------
// Fest eingebaut: Fehler, die du oft machst (aus deinen Nachrichten). Dazu lernt die App mit:
// Wenn du einen Vorschlag antippst, merkt sie sich "so getippt -> das gemeint" und verbessert es beim nächsten Mal sofort.
const PRESET = {
  de: { englsich: 'Englisch', koretur: 'Korrektur', korektur: 'Korrektur', autokoretur: 'Autokorrektur', autokorektur: 'Autokorrektur', scvhalten: 'schalten', ausscvhalten: 'ausschalten',
    tüpische: 'typische', tüpisch: 'typisch', tüpischen: 'typischen', düden: 'Duden', radirgummi: 'Radiergummi', fleigende: 'fliegende', fleigen: 'fliegen', gößere: 'größere', gößer: 'größer',
    managmet: 'Management', ihrgen: 'irgend', ihrgendwie: 'irgendwie', ihrgendwas: 'irgendwas', ihrgendwo: 'irgendwo', einzehlne: 'einzelne', einzehln: 'einzeln',
    garnicht: 'gar nicht', ausversehen: 'aus Versehen', vieleicht: 'vielleicht', warscheinlich: 'wahrscheinlich', nähmlich: 'nämlich', ziehmlich: 'ziemlich', entgültig: 'endgültig' },
  en: { englsih: 'English', managmet: 'management' },
};
const mineKey = (l) => 'acMine_' + l;
export function myFixes(l) {
  let own = {};
  try { own = JSON.parse(localStorage.getItem(mineKey(l)) || '{}'); } catch (e) { /* egal */ }
  return { ...PRESET[l], ...own };
}
export function ownFixes(l) { try { return JSON.parse(localStorage.getItem(mineKey(l)) || '{}'); } catch (e) { return {}; } }
export function learnFix(l, typed, meant) {
  if (!typed || !meant || typed.toLowerCase() === meant.toLowerCase()) return;
  const o = ownFixes(l); o[typed.toLowerCase()] = meant;
  const keys = Object.keys(o); if (keys.length > 3000) delete o[keys[0]];
  try { localStorage.setItem(mineKey(l), JSON.stringify(o)); } catch (e) { /* egal */ }
}
export const presetFixes = (l) => ({ ...PRESET[l] });
export function forgetFix(l, typed) { const o = ownFixes(l); delete o[typed]; try { localStorage.setItem(mineKey(l), JSON.stringify(o)); } catch (e) { /* egal */ } }

// ---------------- Prüfen ----------------
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const isCap = (w) => w.length > 0 && w[0] !== w[0].toLowerCase();
export const zipf = (sp, w) => Math.max(sp.freq.get(w) || 0, ...(sp.lower.get(w.toLowerCase()) || []).map((f) => sp.freq.get(f) || 0)) / 10;

// Ist das Wort (so geschrieben) in Ordnung?  start = steht am Satzanfang
export function known(sp, w, start = false) {
  if (sp.lang === 'en' && w === 'i') return false;                   // englisch "I" immer groß
  if (sp.freq.has(w)) return true;
  if (userWords(sp.lang).includes(w)) return true;
  const lo = w.toLowerCase();
  const forms = sp.lower.get(lo);
  if (forms) {
    if (w === w.toUpperCase() && w.length > 1) return true;        // GROSS geschrieben
    if (isCap(w) && forms.some((f) => !isCap(f))) return true;      // Satzanfang / Nominalisierung ("das Gehen")
    if (isCap(w) && w.slice(1) === w.slice(1).toLowerCase() && forms.some((f) => f.toLowerCase() === lo)) return true;
  }
  if (forms) return false;                                          // Wort gibt es, nur Groß/klein ist falsch ("schule")
  if (w.includes('-')) return w.split('-').every((p) => !p || /\d/.test(p) || known(sp, p, true));
  if (sp.lang === 'de' && compound(sp, lo)) {
    // Zusammengesetzte Nomen schreibt man groß
    return isCap(w) || start || !compoundIsNoun(sp, lo);
  }
  if (sp.lang === 'en' && /'s$/i.test(w)) return known(sp, w.slice(0, -2), start);
  return false;
}
// Wörter, die man nicht prüft (Zahlen, Abkürzungen, Adressen …)
export function skip(w) {
  return (w.length < 2 && w !== 'i') || /[\d_@/\\#&+=*]/.test(w) || (w === w.toUpperCase() && w.length <= 5);
}

// Deutsch: zusammengesetzte Wörter (Fahrradschloss, Hausaufgabenheft) aus bekannten Teilen
// Teil eines zusammengesetzten Worts: bekannt und nicht zu selten. Kurze Wörtchen (aus, gar, zu) zählen nur als Nomen (Rad, Tor).
const FUNC = new Set(['aus', 'auf', 'an', 'ab', 'bei', 'mit', 'gar', 'zu', 'um', 'vor', 'nach', 'von', 'für', 'über', 'unter', 'durch', 'ohne', 'gegen', 'hin', 'her']);
function partOk(sp, p) {
  if (FUNC.has(p)) return false;
  const f = sp.lower.get(p);
  if (!f || p.length < 3 || (sp.freq.get(f[0]) || 0) < 20) return false;
  return p.length >= 4 || f.some(isCap);
}
// Letzter Teil muss ein Nomen sein (Hausaufgaben|heft, Fahrrad|schloss)
function tailOk(sp, p) { const f = sp.lower.get(p); return !!f && p.length >= 3 && (sp.freq.get(f[0]) || 0) >= 20 && f.some(isCap); }
function compound(sp, lo, depth = 0) {
  if (lo.length < 6) return false;
  for (let i = lo.length - 3; i >= 3; i--) {
    const tail = lo.slice(i);
    if (depth === 0 ? !tailOk(sp, tail) : !partOk(sp, tail)) continue;
    const head = lo.slice(0, i);
    if (partOk(sp, head)) return true;
    if (/[sn]$/.test(head) && partOk(sp, head.slice(0, -1))) return true;      // Fugen-s / Fugen-n
    if (/en$/.test(head) && partOk(sp, head.slice(0, -2))) return true;
    if (depth < 2 && compound(sp, head, depth + 1)) return true;
  }
  return false;
}
function compoundIsNoun(sp, lo) {
  for (let i = 3; i <= lo.length - 3; i++) {
    const forms = sp.lower.get(lo.slice(i));
    if (forms && (sp.freq.get(forms[0]) || 0) >= 20) return forms.every(isCap);
  }
  return false;
}

// ---------------- Vorschläge ----------------
const ALPHA = { de: 'abcdefghijklmnopqrstuvwxyzäöüß', en: "abcdefghijklmnopqrstuvwxyz'" };
// Tastatur (QWERTZ bzw. QWERTY): Nachbartasten verrutschen leicht ("scvhalten")
const ROWS = { de: ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnm'], en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'] };
const NEAR = {};
for (const l of ['de', 'en']) {
  const m = NEAR[l] = {};
  ROWS[l].forEach((row, r) => [...row].forEach((ch, c) => {
    const n = new Set([row[c - 1], row[c + 1]]);
    for (const rr of [r - 1, r + 1]) { const o = ROWS[l][rr]; if (o) { n.add(o[c]); n.add(o[c - 1]); n.add(o[c + 1]); } }
    n.delete(undefined); m[ch] = n;
  }));
}
// Laute, die gern verwechselt werden (LRS): i/ü/y, e/ä, u/ü, o/ö, s/ß, f/v, d/t, b/p, g/k
const SOUND = new Set(['iü', 'üi', 'iy', 'yi', 'üy', 'yü', 'eä', 'äe', 'uü', 'üu', 'oö', 'öo', 'sß', 'ßs', 'fv', 'vf', 'dt', 'td', 'bp', 'pb', 'gk', 'kg', 'zs', 'sz']);
// Wie "teuer" ist ein Tippfehler? Typische Fehler kosten weniger und werden eher sicher verbessert.
function edits1(w, a, lang = 'de') {
  const out = new Map();
  const put = (c, cost) => { if (c !== w && !(out.get(c) <= cost)) out.set(c, cost); };
  const near = NEAR[lang] || {};
  for (let i = 0; i <= w.length; i++) {
    const L = w.slice(0, i), R = w.slice(i);
    if (R) {
      // getippt, aber zu viel: doppelt oder Nachbartaste mitgetroffen -> billig
      const x = R[0], prev = L.slice(-1), next = R[1] || '';
      put(L + R.slice(1), x === prev || x === next || near[prev]?.has(x) || near[next]?.has(x) || x === 'h' ? 0.5 : 0.9);
    }
    if (R.length > 1) put(L + R[1] + R[0] + R.slice(2), 0.5);                       // Buchstabendreher (Englsich)
    if (R.length > 2 && R[0] !== R[2]) put(L + R[2] + R[1] + R[0] + R.slice(3), 0.9); // Dreher über einen Buchstaben
    for (const c of a) {
      if (R) put(L + c + R.slice(1), near[R[0]]?.has(c) ? 0.6 : SOUND.has(R[0] + c) ? 0.5 : 1);
      // vergessener Buchstabe: Doppelkonsonant, Dehnungs-h, e, r, n fehlen oft
      const prev = L.slice(-1);
      put(L + c + R, c === 'e' && prev === 'i' ? 0.4 : c === prev || c === R[0] ? 0.5 : 'hernl'.includes(c) ? 0.65 : 0.9);
    }
  }
  return out;
}
// Laut-Schlüssel: typische LRS-Verwechslungen landen auf demselben Schlüssel
function phonKey(lang, w) {
  let s = w.toLowerCase();
  if (lang === 'de') {
    s = s.replace(/ß/g, 'ss').replace(/äu/g, 'eu').replace(/ä/g, 'e').replace(/ai/g, 'ei').replace(/ie/g, 'i').replace(/ih/g, 'i')
      .replace(/ph/g, 'f').replace(/v/g, 'f').replace(/rh/g, 'r').replace(/th/g, 't').replace(/dt/g, 't').replace(/tz/g, 'z').replace(/ck/g, 'k').replace(/qu/g, 'kw')
      .replace(/chs/g, 'ks').replace(/x/g, 'ks').replace(/y/g, 'i')
      .replace(/([aeiouöü])h(?![aeiouäöü])/g, '$1')
      .replace(/d$/, 't').replace(/b$/, 'p').replace(/g$/, 'k').replace(/ig$/, 'ich');
  } else {
    s = s.replace(/'/g, '').replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k').replace(/x/g, 'ks')
      .replace(/^wh/, 'w').replace(/^kn/, 'n').replace(/^wr/, 'r').replace(/gh/g, '').replace(/y/g, 'i').replace(/e$/, '')
      .replace(/[aeiou]+/g, '*');
  }
  return s.replace(/(.)\1+/g, '$1');
}
function phonIndex(sp) {
  if (!sp.phon) {
    const m = new Map();
    for (const [lo, forms] of sp.lower) {
      if ((sp.freq.get(forms[0]) || 0) < 15 || lo.length > 24) continue;
      const k = phonKey(sp.lang, lo);
      const a = m.get(k);
      if (a) { if (a.length < 40) a.push(lo); } else m.set(k, [lo]);
    }
    sp.phon = m;
  }
  return sp.phon;
}
// Damerau-Levenshtein (kurze Wörter, reicht so)
export function dist(a, b) {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > 3) return 9;
  const d = Array.from({ length: n + 1 }, (_, i) => { const r = new Array(m + 1).fill(0); r[0] = i; return r; });
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[n][m];
}
// Schreibweise für einen Vorschlag wählen (groß/klein wie getippt, Nomen immer groß)
function shape(sp, lo, typed) {
  const forms = sp.lower.get(lo) || [lo];
  const exact = forms.find((f) => f === typed);
  if (exact) return exact;
  const small = forms.find((f) => !isCap(f)), big = forms.find(isCap);
  if (typed === typed.toUpperCase() && typed.length > 1) return lo.toUpperCase();
  if (isCap(typed)) return big || cap(small);
  return small || big;
}

function splitTail(sp, lo) {
  const f = sp.lower.get(lo) || [lo];
  return [...f].sort((a, b) => (sp.freq.get(b) || 0) - (sp.freq.get(a) || 0) || (isCap(b) ? 1 : 0) - (isCap(a) ? 1 : 0))[0];
}
// Liefert Vorschläge [{w, score, cost}] und ob man sicher automatisch korrigieren darf.
export function suggest(sp, typed, { start = false, noSplit = false } = {}) {
  const lo = typed.toLowerCase();
  const res = new Map();
  const add = (cand, cost) => {
    if (!sp.lower.has(cand) || (cost >= 0 && cand === lo && sp.lower.get(cand).some((f) => f === typed))) return;
    const z = Math.max(...sp.lower.get(cand).map((f) => sp.freq.get(f) || 0)) / 10;
    const score = z - 2.2 * cost;
    const old = res.get(cand);
    if (!old || old.score < score) res.set(cand, { lo: cand, score, cost, z });
  };
  // Groß/klein falsch: "haus" -> "Haus", "i" -> "I", "monday" -> "Monday"
  let caseFix = null;
  if (sp.lower.has(lo) && !known(sp, typed, start)) {
    caseFix = shape(sp, lo, typed);
    if (sp.lang === 'de' && !isCap(typed)) caseFix = sp.lower.get(lo).find(isCap) || caseFix;
    if (sp.lang === 'en' && lo === 'i') caseFix = 'I';
    add(lo, -0.5);                                                    // Groß/klein geht immer vor
  }
  if (sp.lang === 'en' && sp.miss && sp.miss[lo]) add(sp.miss[lo].toLowerCase(), 0.2);
  if (sp.lang === 'en' && /^(dont|cant|wont|doesnt|didnt|isnt|arent|wasnt|werent|im|ive|youre|theyre|thats|whats|couldnt|shouldnt|wouldnt|hasnt|havent|hadnt|youve|weve|theyve|youll|theyll|shes|hes|its)$/.test(lo)) {
    const fixed = { im: "i'm", ive: "i've", wont: "won't", its: null, shes: "she's", hes: "he's" }[lo];
    const c = fixed === undefined ? lo.replace(/nt$/, "n't").replace(/re$/, "'re").replace(/ve$/, "'ve").replace(/ll$/, "'ll").replace(/s$/, "'s") : fixed;
    if (c && sp.lower.has(c)) add(c, lo === 'wont' ? 1.5 : 0.3);
  }
  // Persönliche Fehlerliste: was du schon mal so verbessert hast, wird sofort sicher verbessert
  const mine = myFixes(sp.lang)[lo];
  if (mine && mine.includes(' ')) { const parts = mine.toLowerCase().split(' '); res.set(parts.join(' '), { lo: parts.join(' '), score: 9, cost: -1, z: 5, split: parts }); }
  else if (mine && sp.lower.has(mine.toLowerCase())) add(mine.toLowerCase(), -1);
  const e1 = edits1(lo, ALPHA[sp.lang], sp.lang);
  for (const [c, k] of e1) add(c, k);
  const ph = phonIndex(sp).get(phonKey(sp.lang, lo)) || [];
  for (const c of ph) { const d = dist(lo, c); add(c, d <= 2 ? Math.min(d, 0.5) : 1 + 0.2 * (d - 2)); }
  // Zwei Fehler im Wort ("koretur", "managmet"): nur wenn nichts Billiges gefunden wurde
  const best = () => Math.min(9, ...[...res.values()].map((r) => r.cost));
  if (best() > 0.9 && lo.length >= 4 && lo.length <= 12) {
    for (const [c, k] of e1) if (k <= 0.9) for (const [c2, k2] of edits1(c, ALPHA[sp.lang], sp.lang)) if (k2 <= 0.9 && sp.lower.has(c2)) add(c2, k + k2 + 0.1);
  }
  // Deutsch: zusammengesetztes Wort mit Fehler im hinteren Teil ("Autokoretur" -> "Autokorrektur")
  if (sp.lang === 'de' && best() > 1.2 && lo.length >= 8) {
    for (let i = 3; i <= lo.length - 4; i++) {
      const head = lo.slice(0, i);
      if (!partOk(sp, head)) continue;
      const t = suggest(sp, lo.slice(i), { noSplit: true }).list[0];
      if (t && !t.split && t.cost <= 2.2 && t.z >= 2.5) {
        const w2 = head + t.lo;
        if (!res.has(w2)) res.set(w2, { lo: w2, score: t.z - 2.2 * (t.cost + 0.3), cost: t.cost + 0.3, z: t.z, comp: true });
      }
    }
  }
  // Zusammengeschrieben, aber zwei Wörter? "garnicht" -> "gar nicht", "alot" -> "a lot"
  if (lo.length >= 4 && !noSplit) {
    for (let i = sp.lang === 'en' ? 1 : 2; i <= lo.length - 2; i++) {
      const a = lo.slice(0, i), b = lo.slice(i);
      if (sp.lang === 'en' && a.length === 1 && a !== 'a') continue;
      if (!res.has(a + ' ' + b) && sp.lower.has(a) && sp.lower.has(b) && zipf(sp, a) >= 4.5 && zipf(sp, b) >= 4.5) {
        res.set(a + ' ' + b, { lo: a + ' ' + b, score: Math.min(zipf(sp, a), zipf(sp, b)) - 1.0, cost: 1.2, z: 0, split: [a, b] });
      }
    }
  }
  const list = [...res.values()].sort((x, y) => y.score - x.score).slice(0, 6);
  const out = list.map((r) => ({ ...r, w: r.split ? shape(sp, r.split[0], typed) + ' ' + splitTail(sp, r.split[1]) : r.comp ? cap(r.lo) : shape(sp, r.lo, typed) }));
  if (caseFix) {
    const i = out.findIndex((r) => r.lo === lo);
    if (i >= 0) out[i].w = caseFix;
  }
  // Sicher genug für automatische Korrektur?
  let auto = null;
  const [b1, b2] = out;
  if (caseFix && b1 && b1.lo === lo) auto = caseFix;
  else if (b1 && b1.cost <= -1) auto = b1.w;
  else if (b1 && !b1.split && b1.cost <= 1.05 && b1.z >= 3.0 && lo.length >= 3 && (!b2 || b1.score - b2.score >= 0.9)) auto = b1.w;
  else if (b1 && sp.lang === 'en' && sp.miss && sp.miss[lo] && b1.lo === sp.miss[lo].toLowerCase()) auto = b1.w;
  return { list: out, auto };
}

// Text in Wörter zerlegen (mit Position)
export function tokens(text, lang) {
  const re = lang === 'en' ? /[A-Za-z][A-Za-z']*[A-Za-z]|[A-Za-z]/g : /[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*/g;
  const out = [];
  let m;
  while ((m = re.exec(text))) {
    const before = text.slice(0, m.index).replace(/[\s"„“»«'(]+$/, '');
    const start = !before || /[.!?:\n]$/.test(before);
    out.push({ w: m[0], i: m.index, start });
  }
  return out;
}

// Ganzen Text prüfen: [{w, i, sugg, auto}]
export function checkText(sp, text, other = null) {
  const out = [];
  for (const t of tokens(text, sp.lang)) {
    if (skip(t.w) || known(sp, t.w, t.start)) continue;
    if (other && !sp.lower.has(t.w.toLowerCase()) && known(other, t.w, true)) continue;
    const s = suggest(sp, t.w, { start: t.start });
    out.push({ ...t, sugg: s.list.map((x) => x.w), auto: s.auto });
  }
  return out;
}

// ---------------- Nachschlagen ----------------
// Liefert { key, entry, from } – from = gebeugte Form, die auf die Grundform zeigt
export async function lookup(l, q) {
  const lex = await loadLex(l);
  const k = q.trim().toLowerCase();
  if (!k) return null;
  if (lex.lex[k]) return { key: k, entry: lex.lex[k] };
  const inf = lex.infl[k];
  if (inf) {
    const base = Array.isArray(inf) ? inf[0].toLowerCase() : inf;
    if (lex.lex[base]) return { key: base, entry: lex.lex[base], from: q.trim(), note: Array.isArray(inf) ? inf[1] : '' };
  }
  return null;
}
// Deutsch -> Englisch für den Übersetzen-Modus: { list: ['house', 'building'], noun, base }
export async function translateDeEn(w) {
  const hit = await lookup('de', w);
  if (!hit) return null;
  const [, , , pos, mean] = hit.entry;
  const out = [];
  for (const m of mean) {
    for (let x of m.split(/[,;]/)) {
      x = x.replace(/\([^)]*\)|\[[^\]]*\]|…/g, '').replace(/^\s*to\s+/i, '').replace(/^(a|an|the)\s+/i, '').trim();
      if (!x || x.length > 28 || /^(abbreviation|alternative|plural|inflection|form) /i.test(x) || out.includes(x)) continue;
      out.push(x);
    }
    if (out.length >= 3) break;
  }
  return { list: out, noun: pos[0] === 'Nomen' || pos[0] === 'Name', base: hit.from ? hit.key : null };
}

// Wörter, die so anfangen (zum Durchblättern beim Tippen)
export function prefixWords(sp, q, n = 8) {
  const lo = q.trim().toLowerCase();
  if (lo.length < 2) return [];
  const out = [];
  for (const [k, forms] of sp.lower) if (k.startsWith(lo) && k !== lo) out.push([k, Math.max(...forms.map((f) => sp.freq.get(f) || 0)), forms]);
  out.sort((a, b) => b[1] - a[1]);
  return out.slice(0, n).map(([k, , forms]) => forms.find(isCap) && sp.lang === 'de' && forms.every(isCap) ? forms.find(isCap) : (forms.find((f) => !isCap(f)) || forms[0]));
}
