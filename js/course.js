// Kurs-Baukasten: Lernpfad wie eine Sprach-App für jedes Fach (Chemie, Mathe, Physik, Englisch …).
// Kurze Erklärung → Antipp-/Schreib-/Zuordnen-/Reihenfolge-Aufgaben mit sofortigem Feedback.
// Stufen je Einheit: 5 Lektionen mit Erklärung, 6 mit weniger Hilfe, 7 nur Hinweise, 10 nur Tipps, 12 ohne Hilfe (Tipp auf Wunsch).
// Ein Kurs ist ein Objekt (def):
//   key      localStorage-Schlüssel für den Fortschritt
//   title    z. B. 'Mathe-Kurs'
//   units    [{ name, color, tid?, short?, staged?: false, lessons: [{ id, t, learn: [html…], qs: [Frage…], gen?: [() => Frage] }] }]
//   svg      Bilder für Fragen mit img (optional)
//   subj     RegExp für den Fachnamen (Hinweis auf die nächste Arbeit im Fach)
//   extra    async () => { train: [...], qs: [...] } – z. B. eigene Vokabeln (optional)
// Frage: { q, a: [richtig, falsch …], w } · { t:'type', q, ans: [...] } · { t:'match', q, pairs } · { t:'order', q, seq, extra } · m: Textbild, img: Bild-Schlüssel
// gen: Funktionen, die jedes Mal neue Zahlen-Aufgaben bauen (für Mathe/Physik) – darum gibt es nie zweimal genau dieselbe Liste.
import { h } from './ui.js';
import * as db from './db.js';

let D = null;              // aktueller Kurs
let C = null;              // vorbereitete Daten des aktuellen Kurses
let drill = false;         // gezieltes Üben: Schließen führt zurück, nicht zum Lernpfad
const load = () => { try { return JSON.parse(localStorage.getItem(D.key)) || { done: {}, xp: 0 }; } catch { return { done: {}, xp: 0 }; } };
const save = (s) => { try { localStorage.setItem(D.key, JSON.stringify(s)); } catch {} };

// Gestufte Wiederholung: 1. Mal alles, 2. Mal kurz, 3. Mal Stichworte, ab 4. Mal ohne Erklärung
const fixAbbr = (t) => t.replace(/z\. B\./g, 'z.\u00a0B.');
export function shortOf(learn) {
  const parts = learn.map(fixAbbr).flatMap((t) => t.split(/<br>|(?<=[.!]) +(?=[A-ZÄÖÜ<•⚠])/)).map((x) => x.trim()).filter((x) => /<b>/.test(x));
  return parts.length ? parts.map((x) => '• ' + x.replace(/^•\s*/, '')).join('<br>') : learn[0];
}
export function tinyOf(learn) {
  const b = [...learn.join(' ').matchAll(/<b>(.*?)<\/b>/g)].map((x) => x[1].replace(/<[^>]+>/g, '').replace(/[.:]$/, '').trim())
    .filter((x) => x.length > 2 && !/^\d+\.?$/.test(x));
  return [...new Set(b)].slice(0, 7);
}

// help: 1 Erklärung+Hilfe · 2 weniger Hilfe · 3 Hinweise · 4 Tipp-Knopf · 5 Tipp nur auf Wunsch (zählt als Hilfe)
export const STG = [
  { n: 5, name: 'Mit Erklärung und Hilfe', help: 1, q: 8 },
  { n: 6, name: 'Weniger Hilfe', help: 2, q: 8 },
  { n: 7, name: 'Nur noch Hinweise', help: 3, q: 8 },
  { n: 10, name: 'Nur noch Tipps', help: 4, q: 8 },
  { n: 12, name: 'Ohne Hilfe – Tipp auf Wunsch', help: 5, q: 10 },
];
function groups(arr, n) { const out = []; for (let i = 0; i < n; i++) out.push(arr.slice(Math.floor((i * arr.length) / n), Math.max(Math.floor(((i + 1) * arr.length) / n), Math.floor((i * arr.length) / n) + 1))); return out; }

// erzeugte Aufgabe mit Schlüssel und Quelle versehen
function made(l, gi) { const q = l.gen[gi](); q.k = `${l.id}:g${gi}`; q.src = l; q.gen = 1; return q; }
// feste + neu erzeugte Fragen einer Lektion (n Stück je Erzeuger)
function qsOf(l, n = 2) {
  const out = l.qs.slice();
  (l.gen || []).forEach((_, gi) => { for (let i = 0; i < n; i++) { try { out.push(made(l, gi)); } catch (e) { /* Erzeuger kaputt: überspringen */ } } });
  return out;
}

// Kurs einmal vorbereiten (Schlüssel, Stufen-Lektionen, Training)
function prepare(def) {
  if (def._prep) return def._prep;
  const UNITS = def.units;
  UNITS.forEach((u) => u.lessons.forEach((l) => { l.qs = l.qs || []; l.qs.forEach((q, i) => { q.k = l.id + ':' + i; q.src = l; }); }));
  const ALL = UNITS.flatMap((u, ui) => u.lessons.map((l) => Object.assign(l, { unit: ui, color: u.color })));
  const allQs = (n = 1) => ALL.flatMap((x) => qsOf(x, n));
  const STAGED = {};
  UNITS.forEach((u, ui) => {
    if (u.staged === false) return;
    const ls = u.lessons; const list = [];
    STG.forEach((g, si) => {
      const grp = g.help <= 3 ? groups(ls, g.n) : null;
      for (let li = 0; li < g.n; li++) {
        const gl = grp ? grp[li] : ls;
        const name = grp ? gl.map((x) => x.t).join(' + ') : (g.help === 4 ? 'Gemischt mit Tipps' : 'Gemischt ohne Hilfe');
        const learn = g.help === 1 ? gl.flatMap((x) => x.learn)
          : g.help === 2 ? [`<div class="cc-tag">Kurze Wiederholung</div>` + gl.map((x) => shortOf(x.learn)).join('<br>')]
          : [];
        list.push({ id: `u${ui}s${si}l${li}`, t: name, stage: si, num: li + 1, help: g.help, color: u.color, learn, staged: true,
          pick: () => pickFrom(gl.flatMap((x) => qsOf(x, 4)), g.q) });
      }
    });
    STAGED[ui] = list;
  });
  const unitQs = (ui) => ALL.filter((x) => x.unit === ui).flatMap((x) => qsOf(x, 1));
  const byKey = () => {
    const m = new Map(ALL.flatMap((x) => x.qs).map((q) => [q.k, q]));
    ALL.forEach((l) => (l.gen || []).forEach((_, gi) => m.set(`${l.id}:g${gi}`, { lazy: () => made(l, gi) })));
    (C && C.extraQs || []).forEach((q) => m.set(q.k, q));
    return m;
  };
  const wrongQs = () => { const m = byKey(); return (load().wrong || []).map((k) => m.get(k)).filter(Boolean).map((q) => (q.lazy ? q.lazy() : q)); };
  const FINAL = { id: 'final', t: 'Abschluss-Test', color: '#1f2a44', learn: ['Jetzt kommt alles gemischt – wie in der Arbeit. 15 Fragen aus allen Lektionen. Du schaffst das!'], pick: () => shuffle(allQs(1)).slice(0, 15) };
  const TRAIN = [
    { id: 't-fehler', t: 'Meine Fehler', color: '#e0453a', learn: ['Hier kommen genau die Fragen, die du schon mal falsch hattest. Jede, die du jetzt richtig beantwortest, verschwindet aus der Liste. Bei Rechenaufgaben bekommst du neue Zahlen.'], pick: () => shuffle(wrongQs()).slice(0, 15) },
    ...UNITS.map((u, ui) => (u.staged === false ? null : { id: u.tid || `t-u${ui}`, t: `Schnelltest ${u.short || u.name}`, color: u.color, learn: [`10 gemischte Fragen zu ${u.short || u.name}.`], pick: () => shuffle(unitQs(ui)).slice(0, 10) })).filter(Boolean),
    { id: 't-morgen', t: 'Morgen-Check (15 Fragen)', color: '#7a4fd6', learn: ['Für morgen früh vor der Arbeit: 15 Fragen, zuerst deine Fehler, dann gemischt aus allem – mit Bildern und Schreibaufgaben.'], pick: () => {
      const wr = shuffle(wrongQs()).slice(0, 6);
      const rest = shuffle(allQs(1).filter((q) => !wr.some((w) => w.k === q.k)));
      const img = rest.filter((q) => q.img).slice(0, 2), typ = rest.filter((q) => q.t === 'type' && !q.img).slice(0, 3);
      const more = rest.filter((q) => !img.includes(q) && !typ.includes(q));
      return shuffle([...wr, ...img, ...typ, ...more.slice(0, 15 - wr.length - img.length - typ.length)]);
    } },
    { id: 't-probe', t: 'Probetest (20 Fragen)', color: '#1f2a44', learn: ['Wie eine kleine Klassenarbeit: 20 Fragen aus allem. Jedes Mal andere Fragen!'], pick: () => shuffle(allQs(1)).slice(0, 20) },
    // Testarbeiten: nur Ankreuzen und Schreiben (Tastatur), keine Wiederholung, Note am Ende
    ...(() => { const mc = () => allQs(1).filter((q) => !q.t), ty = () => allQs(1).filter((q) => q.t === 'type');
      const mix = (nT, n) => { const t = shuffle(ty()).slice(0, nT); return shuffle([...t, ...shuffle(mc()).slice(0, n - t.length)]); };
      return [
        { id: 't-arb1', exam: true, t: 'Testarbeit 1 (Note)', color: '#b5492b', learn: ['Testarbeit: 15 Aufgaben zum Ankreuzen und Schreiben. Jede Aufgabe zählt nur beim ersten Versuch – am Ende bekommst du deine Note. Jedes Mal andere Fragen!'], pick: () => mix(4, 15) },
        { id: 't-arb2', exam: true, t: 'Testarbeit 2 (Note)', color: '#8a3b8f', learn: ['Große Testarbeit: 25 Aufgaben aus allen Themen, Ankreuzen und Schreiben. Am Ende gibt es eine Note.'], pick: () => mix(7, 25) },
        { id: 't-arb3', exam: true, t: 'Testarbeit 3: nur Schreiben (Note)', color: '#2b6f8f', learn: ['Alles mit der Tastatur eintippen – keine Antworten zum Ankreuzen. Groß/Klein ist egal. Am Ende gibt es eine Note.'], pick: () => { const t = shuffle(ty()).slice(0, 15); return t.length >= 8 ? t : mix(t.length, 15); } },
      ]; })(),
  ];
  def._prep = { UNITS, ALL, STAGED, FINAL, TRAIN };
  return def._prep;
}
const seenOf = (st, q) => (st.seen && st.seen[q.k]) || 0;
// am wenigsten gesehene Fragen zuerst, falsche bevorzugt; dieselbe erzeugte Aufgabenart höchstens 3× pro Lektion
function pickFrom(qs, n) {
  const st = load(); const w = new Set(st.wrong || []);
  const sorted = shuffle(qs).sort((a, b) => (seenOf(st, a) - (w.has(a.k) ? 1 : 0)) - (seenOf(st, b) - (w.has(b.k) ? 1 : 0)));
  const out = [], cnt = {};
  const skip = [];
  for (const q of sorted) { if (out.length >= n) break; if (q.gen) { cnt[q.k] = (cnt[q.k] || 0) + 1; if (cnt[q.k] > 3) { skip.push(q); continue; } } out.push(q); }
  return out.concat(skip.slice(0, n - out.length));
}

const html = (tag, markup) => { const e = h(tag); e.innerHTML = markup; return e; };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let root = null;
function css() {
  if (document.getElementById('ccCss')) return;
  const s = document.createElement('style'); s.id = 'ccCss';
  s.textContent = `
.cc{position:fixed;inset:0;z-index:395;background:var(--bg,#f5f5f7);color:var(--ink,#1d1d1f);display:flex;flex-direction:column;overflow:hidden;font-size:18px}
.cc-top{display:flex;align-items:center;gap:12px;padding:calc(env(safe-area-inset-top,0px) + 14px) 20px 12px}
.cc-x{width:44px;height:44px;border-radius:50%;border:0;background:var(--surface,#fff);font-size:22px;color:inherit;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.cc-tt{font-weight:750;font-size:20px;flex:1}
.cc-xp{font-weight:700;color:#d18b00;white-space:nowrap}
.cc-scroll{flex:1;overflow:auto;padding:8px 20px calc(env(safe-area-inset-bottom,0px) + 40px)}
.cc-unit{max-width:560px;margin:10px auto 4px;padding:14px 18px;border-radius:18px;color:#fff;font-weight:700}
.cc-unit small{display:block;font-weight:500;opacity:.9;font-size:14px}
.cc-path{max-width:560px;margin:0 auto;display:flex;flex-direction:column;align-items:center;gap:14px;padding:16px 0 10px}
.cc-node{display:flex;flex-direction:column;align-items:center;gap:6px;border:0;background:none;color:inherit;font:inherit}
.cc-dot{width:78px;height:78px;border-radius:50%;display:grid;place-items:center;font-size:30px;color:#fff;box-shadow:0 6px 0 rgba(0,0,0,.18);transition:transform .1s}
.cc-node:active .cc-dot{transform:translateY(3px);box-shadow:0 3px 0 rgba(0,0,0,.18)}
.cc-node.lock .cc-dot{background:#c9ccd3!important;box-shadow:0 6px 0 #a9adb6}
.cc-node.lock{opacity:.75}
.cc-lab{font-size:15px;font-weight:650;max-width:200px;text-align:center}
.cc-stars{font-size:14px;color:#d18b00;height:16px}
.cc-bar{flex:1;height:14px;border-radius:8px;background:rgba(127,127,127,.2);overflow:hidden}
.cc-bar i{display:block;height:100%;background:#2fb36b;border-radius:8px;transition:width .3s}
.cc-body{flex:1;overflow:auto;padding:10px 20px;display:flex;flex-direction:column;align-items:center}
.cc-card{width:100%;max-width:620px;background:var(--surface,#fff);border-radius:20px;padding:22px 24px;line-height:1.5;box-shadow:0 1px 4px rgba(0,0,0,.08)}
.cc-card b{color:var(--accent,#2a55d4)}
.cc-sol{margin-top:14px}.cc-sol ol{margin:8px 0 0;padding-left:22px}.cc-sol li{margin:4px 0}.cc-sol table{border-collapse:collapse;margin-top:8px}.cc-sol td{border:1px solid #c9cfdc;padding:4px 10px;text-align:center}
.cc-pad{width:100%;max-width:900px;margin:4px 0 8px}.cc-padcv{display:block;width:100%;height:min(56vh,560px);touch-action:none;border-radius:16px;border:1px solid #d5dbea;background-color:#fff;background-image:linear-gradient(#e3e8f3 1px,transparent 1px),linear-gradient(90deg,#e3e8f3 1px,transparent 1px);background-size:22px 22px;cursor:crosshair}.cc-padbar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px}.cc-padbar button.on{background:#1b1f28;color:#fff;border-color:#1b1f28}.cc-tipbox{width:100%;max-width:620px;margin:0 0 8px}.cc-tipbox .cc-tip:disabled{opacity:.6}.cc-tips{margin:6px 0 0;padding-left:22px;background:#fff8e1;border-radius:12px}.cc-tips:empty{display:none}.cc-tips li{margin:4px 0;padding-right:10px}.cc-padbar button{min-height:40px;padding:0 14px;border-radius:12px;border:1px solid #c9cfdc;background:#fff;color:#1b1f28;font:inherit;font-weight:650}
.cc-selfrow{display:flex;gap:10px;width:100%;max-width:620px}.cc-selfrow .cc-go{flex:1;min-width:0}
.cc-q{width:100%;max-width:620px;font-size:22px;font-weight:700;margin:6px 0 14px;line-height:1.35}
.cc-mol{font-family:ui-monospace,Menlo,monospace;font-size:22px;line-height:1.15;background:var(--surface,#fff);border-radius:14px;padding:14px 22px;margin:0 0 14px;white-space:pre}
.cc-opts{width:100%;max-width:620px;display:flex;flex-direction:column;gap:12px}
.cc-opt{min-height:60px;padding:14px 18px;border-radius:16px;border:2px solid var(--line,rgba(0,0,0,.12));border-bottom-width:5px;background:var(--surface,#fff);color:inherit;font:inherit;font-weight:600;text-align:left}
.cc-opt.sel{border-color:#2a8ce0;background:rgba(42,140,224,.1)}
.cc-opt.ok{border-color:#2fb36b;background:rgba(47,179,107,.14)}
.cc-opt.bad{border-color:#e0453a;background:rgba(224,69,58,.12)}
.cc-foot{padding:14px 20px calc(env(safe-area-inset-bottom,0px) + 18px);display:flex;flex-direction:column;align-items:center;gap:10px}
.cc-foot.ok{background:rgba(47,179,107,.16)} .cc-foot.bad{background:rgba(224,69,58,.13)}
.cc-msg{width:100%;max-width:620px;font-size:17px;line-height:1.4}
.cc-msg b{font-size:20px}
.cc-go{width:100%;max-width:620px;min-height:56px;border:0;border-radius:16px;background:#2fb36b;color:#fff;font:inherit;font-weight:750;font-size:19px;box-shadow:0 5px 0 #23864f}
.cc-go:disabled{background:#c9ccd3;box-shadow:0 5px 0 #a9adb6}
.cc-go.red{background:#e0453a;box-shadow:0 5px 0 #a8342b}
.cc-end{text-align:center;max-width:520px;margin:auto}
.cc-end .big{font-size:64px}
.cc-train{max-width:560px;margin:6px auto 10px;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cc-tbtn{min-height:62px;border:0;border-radius:16px;color:#fff;font:inherit;font-weight:700;font-size:16px;padding:10px 12px;text-align:left;box-shadow:0 4px 0 rgba(0,0,0,.18)}
.cc-tbtn small{display:block;font-weight:500;font-size:13px;opacity:.9}
.cc-in{width:100%;max-width:620px;font:inherit;font-size:24px;padding:16px 18px;border-radius:16px;border:2px solid var(--line,rgba(0,0,0,.15));background:var(--surface,#fff);color:inherit}
.cc-in.ok{border-color:#2fb36b}.cc-in.bad{border-color:#e0453a}
.cc-hint{width:100%;max-width:620px;font-size:14px;color:var(--muted,#888);margin-top:8px}
.cc-row{width:100%;max-width:620px;min-height:70px;border-bottom:2px solid var(--line,rgba(0,0,0,.15));display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0;margin-bottom:18px}
.cc-row.ok{border-color:#2fb36b}.cc-row.bad{border-color:#e0453a}
.cc-bank{width:100%;max-width:620px;display:flex;flex-wrap:wrap;gap:10px}
.cc-tile{min-height:52px;min-width:52px;padding:8px 16px;border-radius:14px;border:2px solid var(--line,rgba(0,0,0,.15));border-bottom-width:4px;background:var(--surface,#fff);color:inherit;font:inherit;font-weight:650;font-size:20px}
.cc-tile.used{visibility:hidden}
.cc-img{width:100%;max-width:620px;background:#fff;border-radius:16px;padding:10px;margin:0 0 14px;color:#1c2230}
.cc-match{width:100%;max-width:620px;display:grid;grid-template-columns:1fr 1fr;gap:12px}
.cc-match>div{display:flex;flex-direction:column;gap:10px}
.cc-mt{min-height:58px;text-align:center;padding:10px}
.cc-mt.ok{opacity:.55}
.cc-tag{display:inline-block;background:#7a4fd6;color:#fff;border-radius:999px;padding:3px 12px;font-size:14px;font-weight:700;margin-bottom:10px}
.cc-chips{display:flex;flex-wrap:wrap;gap:8px}
.cc-chips span{background:rgba(42,85,212,.1);color:var(--accent,#2a55d4);border-radius:12px;padding:6px 12px;font-weight:650}
.cc-stg{max-width:560px;margin:8px auto 0;padding:10px 14px;border-radius:14px;background:var(--surface,#fff);display:flex;gap:6px;align-items:center;font-size:15px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.cc-stg span{margin-left:auto;font-weight:700;color:var(--muted,#888)}
.cc-stg.cur{outline:3px solid #2fb36b}
.cc-mini{max-width:560px;margin:6px auto 4px;display:flex;flex-wrap:wrap;gap:6px}
.cc-mini button{width:34px;height:34px;border-radius:50%;border:0;background:#2fb36b;color:#fff;font-weight:700}
.cc-help{width:100%;max-width:620px;margin:0 0 14px;padding:12px 16px;border-radius:14px;background:rgba(255,196,0,.14);font-size:16px;line-height:1.45}
.cc-help summary{font-weight:700;cursor:pointer}
.cc-help.small{font-size:15px}
.cc-tip{align-self:flex-start;margin:0 auto 14px;min-height:44px;padding:8px 18px;border-radius:999px;border:2px solid #e0b000;background:none;color:inherit;font:inherit;font-weight:650}
.cc-exam{max-width:560px;margin:6px auto 12px;padding:12px 16px;border-radius:16px;background:rgba(224,69,58,.1);border:2px solid rgba(224,69,58,.35);display:flex;flex-direction:column;gap:2px}
.cc-exam small{font-size:14px;color:var(--muted,#777)}
.cc-reset{margin:26px auto 0;display:block;border:0;background:none;color:var(--muted,#888);font:inherit;font-size:14px;text-decoration:underline}
`;
  document.head.append(s);
}

function shell(title, right) {
  root.innerHTML = '';
  const top = h('div.cc-top', null, h('button.cc-x', { 'aria-label': 'Schließen', text: '✕', on: { click: () => (title === null || drill ? close() : openPath()) } }), right);
  root.append(top);
  return top;
}

export async function openCourse(def) {
  css();
  D = def; C = prepare(def); drill = false;
  C.extraQs = []; C.extraTrain = [];
  if (def.extra) { try { const x = await def.extra(); C.extraQs = x.qs || []; C.extraTrain = x.train || []; } catch (e) { /* ohne Extras */ } }
  C.exam = null;
  if (def.subj) {
    try {
      const [ex, subs] = await Promise.all([db.listExams(), db.listSubjects()]);
      const ids = new Set(subs.filter((s) => def.subj.test(s.name || '')).map((s) => s.id));
      const t0 = new Date(); t0.setHours(0, 0, 0, 0);
      const next = ex.filter((x) => ids.has(x.subjectId) && x.date).map((x) => ({ x, n: Math.round((new Date(x.date + 'T00:00') - t0) / 864e5) }))
        .filter((o) => o.n >= 0 && o.n <= 21).sort((a, b) => a.n - b.n)[0];
      C.exam = next || null;
    } catch (e) { /* ohne Hinweis */ }
  }
  root?.remove();
  root = h('div.cc');
  document.body.append(root);
  openPath();
}
function close() { root?.remove(); root = null; }

// Gezieltes Üben zu einzelnen Lektionen (z. B. aus dem Fehlertraining einer Klassenarbeit)
export function courseLessons(def) { return prepare(def).ALL.map((l) => ({ id: l.id, t: l.t, unit: def.units[l.unit].name, color: l.color })); }
export function openCourseDrill(def, ids, { title = 'Ähnliche Aufgaben', n = 12 } = {}) {
  css();
  D = def; C = prepare(def); C.extraQs = []; C.extraTrain = []; C.exam = null; drill = true;
  const ls = C.ALL.filter((l) => ids.includes(l.id));
  if (!ls.length) return false;
  root?.remove();
  root = h('div.cc');
  document.body.append(root);
  startLesson({ id: 't-drill', t: title, color: ls[0].color, learn: [`<div class="cc-tag">Aus deinen Fehlern</div>Jetzt kommen Aufgaben zu: <b>${ls.map((l) => l.t).join('</b>, <b>')}</b>. Rechenaufgaben haben neue Zahlen – so übst du genau das, was in der Arbeit schiefging.`],
    pick: () => pickFrom(ls.flatMap((x) => qsOf(x, 4)), n) });
  return true;
}

function openPath() {
  const st = load();
  const { UNITS, ALL, STAGED, FINAL } = C;
  const TRAIN = [...C.TRAIN.slice(0, 1), ...C.extraTrain, ...C.TRAIN.slice(1)];
  shell(null, h('div.cc-tt', { text: D.title }));
  root.firstChild.append(h('div.cc-xp', { text: `⚡ ${st.xp} XP` }));
  const sc = h('div.cc-scroll');
  let prevDone = true, idx = 0;
  const node = (l, label) => {
    const done = st.done[l.id];
    const avail = !!done || prevDone;
    prevDone = !!done;
    const side = [0, 60, 90, 60, 0, -60, -90, -60][idx++ % 8];
    return h('button.cc-node' + (avail ? '' : '.lock'), { style: { transform: `translateX(${side}px)` }, on: { click: () => (avail ? startLesson(l) : null) } },
      h('div.cc-dot', { style: { background: l.color }, text: done ? '✓' : avail ? '★' : '🔒' }),
      h('div.cc-lab', { text: label || l.t }),
      h('div.cc-stars', { text: done ? '★'.repeat(done) + '☆'.repeat(3 - done) : '' }));
  };
  const nw = (st.wrong || []).length;
  if (C.exam) {
    const { x, n } = C.exam;
    const when = n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`;
    const tip = n <= 1 ? 'Mach jetzt den Morgen-Check.' : n <= 5 ? 'Jeden Tag ein Probetest oder deine Fehler – das reicht.' : 'Jeden Tag eine Lektion, dann bist du entspannt bereit.';
    sc.append(h('div.cc-exam', null, h('b', { text: `${x.kind || 'Arbeit'} ${when}` + (x.topic ? ` · ${x.topic.split('\n')[0].slice(0, 60)}` : '') }), h('small', { text: tip })));
  }
  sc.append(h('div.cc-unit', { style: { background: '#1f2a44' } }, 'Training', h('small', { text: 'Immer offen – für die Wiederholung' })));
  sc.append(h('div.cc-train', null, ...TRAIN.filter((t) => t.id !== 't-fehler' || nw).map((t) => h('button.cc-tbtn', { style: { background: t.color }, on: { click: () => startLesson(t) } },
    t.id === 't-fehler' ? `Meine Fehler (${nw})` : t.t, h('small', { text: st.done[t.id] ? '★'.repeat(st.done[t.id]) + '☆'.repeat(3 - st.done[t.id]) : 'noch nicht gemacht' })))));
  // alte Spielstände: alle alten Lektionen einer Einheit fertig → Stufe 1 gilt als geschafft
  if (!st.migr && D.migrate) { st.migr = 1; for (const ui in STAGED) if (UNITS[ui].lessons.every((l) => st.done[l.id])) STAGED[ui].filter((l) => l.stage === 0).forEach((l) => { st.done[l.id] = st.done[l.id] || 2; }); save(st); }
  UNITS.forEach((u, ui) => {
    if (!STAGED[ui]) {
      sc.append(h('div.cc-unit', { style: { background: u.color } }, u.name, h('small', { text: `${u.lessons.length} Lektionen` })));
      const p = h('div.cc-path');
      u.lessons.forEach((l) => p.append(node(ALL.find((x) => x.id === l.id))));
      sc.append(p);
      return;
    }
    const L = STAGED[ui]; const nd = L.filter((l) => st.done[l.id]).length;
    sc.append(h('div.cc-unit', { style: { background: u.color } }, u.name, h('small', { text: `${nd} von ${L.length} Lektionen · 5 Stufen` })));
    prevDone = true; idx = 0;
    const cur = (L.find((l) => !st.done[l.id]) || { stage: 99 }).stage;
    STG.forEach((g, si) => {
      const sl = L.filter((l) => l.stage === si); const sd = sl.filter((l) => st.done[l.id]).length;
      sc.append(h('div.cc-stg' + (si === cur ? '.cur' : ''), null, h('b', { text: `Stufe ${si + 1}` }), ` · ${g.name}`, h('span', { text: `${sd}/${sl.length}` })));
      if (si === cur) { const p = h('div.cc-path'); sl.forEach((l) => p.append(node(l, `${l.num}. ${l.t}`))); sc.append(p); }
      else if (si < cur) { const r = h('div.cc-mini'); sl.forEach((l) => r.append(h('button', { text: '✓', title: l.t, on: { click: () => startLesson(l) } }))); sc.append(r); prevDone = true; }
      else prevDone = false;
    });
  });
  sc.append(h('div.cc-unit', { style: { background: FINAL.color } }, 'Abschluss', h('small', { text: 'Alles gemischt' })));
  prevDone = true;
  sc.append(h('div.cc-path', null, node(FINAL)));
  sc.append(h('button.cc-reset', { text: 'Fortschritt zurücksetzen', on: { click: () => { if (confirm(`Fortschritt im ${D.title} löschen?`)) { save({ done: {}, xp: 0, wrong: [] }); openPath(); } } } }));
  root.append(sc);
  // zur ersten offenen Lektion scrollen
  setTimeout(() => { const n = [...sc.querySelectorAll('.cc-node')].find((x) => x.querySelector('.cc-dot')?.textContent === '★'); n?.scrollIntoView({ block: 'center' }); }, 30);
}

const HELPTAG = { 3: 'Stufe 3: nur Hinweise', 4: 'Stufe 4: Tipps per Knopf', 5: 'Stufe 5: ohne Hilfe – Tipp nur, wenn du ihn brauchst' };
function startLesson(l, again = false) {
  const qs = l.pick ? l.pick() : shuffle(qsOf(l, 2));
  if (!qs.length) { openPath(); return; }
  const steps = [...(again ? [] : l.learn.map((t) => ({ learn: t }))), ...qs.map((q) => ({ q }))];
  const S = { l, steps, i: 0, wrong: 0, firstTry: qs.length, total: steps.length, n: qs.length };
  step(S);
}

function step(S) {
  const top = shell('x', h('div.cc-bar', null, h('i', { style: { width: `${Math.round((S.i / S.total) * 100)}%` } })));
  if (S.i >= S.steps.length) return finish(S);
  const s = S.steps[S.i];
  const body = h('div.cc-body');
  const foot = h('div.cc-foot');
  const go = h('button.cc-go', { text: 'Weiter' });
  root.append(body, foot);
  if (s.learn) {
    body.append(html('div.cc-card', s.learn));
    foot.append(go);
    go.onclick = () => { S.i++; step(S); };
    return;
  }
  const q = s.q;
  if (S.i === 0 && HELPTAG[S.l.help]) body.append(h('div.cc-tag', { text: HELPTAG[S.l.help] }));
  body.append(h('div.cc-q', { text: q.q }));
  if (q.img && D.svg && D.svg[q.img]) body.append(html('div.cc-img', D.svg[q.img]));
  if (q.m) body.append(h('div.cc-mol', { text: q.m }));
  go.textContent = 'Prüfen'; go.disabled = true;
  foot.append(go);
  let check, rightText, cut = null;
  const hl = S.l.help || 0, src = q.src;
  const chips = (n) => '<div class="cc-chips">' + tinyOf(src.learn).slice(0, n).map((x) => `<span>${x}</span>`).join('') + '</div>';
  let helpBox = null;
  if (src && hl === 1) helpBox = html('details.cc-help', '<summary>💡 Hilfe</summary>' + shortOf(src.learn));
  else if (src && hl === 2) helpBox = html('details.cc-help', '<summary>💡 Hilfe</summary>' + chips(7));
  else if (src && hl === 3) helpBox = html('div.cc-help.small', '<b>Hinweis:</b> ' + chips(3));
  else if (src && hl >= 4) {
    helpBox = h('button.cc-tip', { text: hl === 4 ? '💡 Tipp zeigen' : '💡 Tipp anfordern' });
    helpBox.onclick = () => {
      if (go.dataset.done) return;
      const box = html('div.cc-help.small', chips(4)); helpBox.replaceWith(box);
      if (cut) cut();
      if (hl === 5) S.helped = (S.helped || 0) + 1, q._helped = S;
    };
  }
  if (helpBox) { if (hl <= 2) helpBox.open = hl === 1; body.append(helpBox); }
  let selfVerdict = false;
  if (q.t === 'self') {   // im Heft rechnen: Lösung zeigen, dann selbst bewerten (richtig/falsch)
    if (helpBox && helpBox.tagName === 'DETAILS') helpBox.open = false;   // Platz zum Schreiben
    const pad = writePad({ table: q.table });
    if (q.steps && q.steps.length > 1) {   // Tipp: Lösungsweg Schritt für Schritt aufdecken
      const tipList = h('ol.cc-tips'); let shownN = 0;
      const tipBtn = h('button.cc-tip', { text: '💡 Tipp: ersten Schritt zeigen', on: { click: () => {
        if (shownN >= q.steps.length - 1) return;
        tipList.append(html('li', q.steps[shownN++])); q._helped = S;
        tipBtn.textContent = shownN >= q.steps.length - 1 ? 'Den Rest schaffst du! (oder Lösung zeigen)' : '💡 Nächsten Schritt zeigen';
        if (shownN >= q.steps.length - 1) tipBtn.disabled = true;
      } } });
      body.append(h('div.cc-tipbox', null, tipBtn, tipList));
    }
    body.append(pad, h('div.cc-hint', { text: 'Rechne direkt hier mit dem Pencil. Fertig? „Lösung zeigen“ und ehrlich sagen, ob du es richtig hattest.' }));
    S._pad = pad;
    rightText = q.solTxt || ''; check = () => selfVerdict;
    go.textContent = 'Lösung zeigen'; go.disabled = false;
  } else if (q.t === 'type') {
    const inp = h('input.cc-in', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'Hier schreiben (Tastatur oder Pencil)' });
    inp.addEventListener('input', () => { go.disabled = !inp.value.trim(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !go.disabled) go.click(); });
    body.append(inp, h('div.cc-hint', { text: q.hint || D.typeHint || 'Groß/Klein ist egal. Kleine Tippfehler bei langen Wörtern sind okay.' }));
    setTimeout(() => inp.focus(), 50);
    rightText = q.ans[0];
    check = () => { inp.disabled = true; const r = q.set ? setOk(inp.value, q.set) : typedOk(inp.value, q.ans); inp.classList.add(r ? 'ok' : 'bad'); return r; };
  } else if (q.t === 'match') {
    const L = shuffle(q.pairs.map((p, i) => ({ t: p[0], i }))), R = shuffle(q.pairs.map((p, i) => ({ t: p[1], i })));
    let sel = null, bad = 0, got = 0;
    const grid = h('div.cc-match'), cl = h('div'), cr = h('div');
    const mk = (it, side) => {
      const b = h('button.cc-opt.cc-mt', { text: it.t });
      b.onclick = () => {
        if (b.classList.contains('ok') || go.dataset.done) return;
        if (!sel || sel.side === side) { if (sel) sel.b.classList.remove('sel'); sel = { it, b, side }; b.classList.add('sel'); return; }
        const a = sel; sel = null; a.b.classList.remove('sel');
        if (a.it.i === it.i) {
          a.b.classList.add('ok'); b.classList.add('ok'); got++;
          if (got === q.pairs.length) { go.disabled = false; go.click(); }
        } else {
          bad++; a.b.classList.add('bad'); b.classList.add('bad');
          if (navigator.vibrate) navigator.vibrate(30);
          setTimeout(() => { a.b.classList.remove('bad'); b.classList.remove('bad'); }, 550);
        }
      };
      return b;
    };
    L.forEach((it) => cl.append(mk(it, 'l'))); R.forEach((it) => cr.append(mk(it, 'r')));
    grid.append(cl, cr); body.append(grid);
    rightText = q.pairs.map((p) => p[0] + ' = ' + p[1]).join(' · ');
    check = () => bad === 0;
  } else if (q.t === 'order') {
    const row = h('div.cc-row'), bank = h('div.cc-bank');
    const tiles = shuffle([...q.seq, ...(q.extra || [])]);
    const chosen = [];
    const upd = () => { go.disabled = !chosen.length; };
    tiles.forEach((t) => {
      const b = h('button.cc-tile', { text: t });
      b.onclick = () => {
        if (go.dataset.done || b.classList.contains('used')) return;
        b.classList.add('used');
        const c = h('button.cc-tile', { text: t });
        const item = { t, c, b }; chosen.push(item);
        c.onclick = () => { if (go.dataset.done) return; chosen.splice(chosen.indexOf(item), 1); c.remove(); b.classList.remove('used'); upd(); };
        row.append(c); upd();
      };
      bank.append(b);
    });
    body.append(row, bank);
    rightText = q.seq.join(q.sep || ' ');
    check = () => { const r = chosen.length === q.seq.length && chosen.every((x, i) => x.t === q.seq[i]); row.classList.add(r ? 'ok' : 'bad'); return r; };
  } else {
    const opts = shuffle(q.a.map((t, k) => ({ t, ok: k === 0 })));
    let pick = null;
    const box = h('div.cc-opts');
    const btns = opts.map((o, k) => h('button.cc-opt', { text: o.t, on: { click: () => { if (go.dataset.done) return; pick = o; btns.forEach((b) => b.classList.remove('sel')); btns[k].classList.add('sel'); go.disabled = false; } } }));
    box.append(...btns); body.append(box);
    cut = () => { const k = opts.findIndex((o) => !o.ok); if (opts.length > 2 && k >= 0) btns[k].style.display = 'none'; };
    if (hl === 1) cut();
    rightText = q.a[0];
    check = () => { btns.forEach((b, k) => { if (opts[k].ok) b.classList.add('ok'); else if (opts[k] === pick) b.classList.add('bad'); }); return pick.ok; };
  }
  go.onclick = () => {
    if (!go.dataset.done) {
      go.dataset.done = '1';
      const right = check();
      const st = load(); const w = new Set(st.wrong || []);
      st.seen = st.seen || {}; st.seen[q.k] = (st.seen[q.k] || 0) + 1;
      if (right && q._helped === S && !(S.q2 && S.q2.has(q))) { S.firstTry--; q._helped = null; }
      if (right) w.delete(q.k); else w.add(q.k);
      st.wrong = [...w]; save(st);
      foot.classList.add(right ? 'ok' : 'bad');
      foot.prepend(html('div.cc-msg', (right ? '<b>Super! ✓</b><br>' : `<b>Fast!</b> Richtig ist: ${esc(rightText)}<br>`) + (q.w || '')));
      if (!right) { S.wrong++; if (S.l.exam) { S.firstTry--; (S.miss = S.miss || []).push({ q: q.q, r: rightText }); } else { if (!S.q2) S.q2 = new Set(); if (!S.q2.has(q)) { S.q2.add(q); S.steps.push({ q }); S.total++; S.firstTry--; } } go.classList.add('red'); }
      go.textContent = 'Weiter'; go.disabled = false;
      if (navigator.vibrate) navigator.vibrate(right ? 15 : [30, 40, 30]);
      return;
    }
    S.i++; step(S);
  };
  if (q.t === 'self') {
    const base = go.onclick; let shown = false;
    go.onclick = () => {
      if (shown) return base();
      shown = true; const solEl = html('div.cc-card.cc-sol', q.sol || esc(q.solTxt || '')); body.querySelector('.cc-tipbox')?.remove(); (S._pad && S._pad.isConnected ? S._pad.before(solEl) : body.append(solEl)); go.style.display = 'none';
      const done = (r) => { selfVerdict = r; row.remove(); go.style.display = ''; base(); };
      const row = h('div.cc-selfrow', null,
        h('button.cc-go', { text: '✓ Hatte ich richtig', on: { click: () => done(true) } }),
        h('button.cc-go.red', { text: '✗ Hatte ich falsch', on: { click: () => done(false) } }));
      foot.append(row);
      body.scrollTo({ top: 0, behavior: 'smooth' });
    };
  }
}

// Schreibfläche (Karopapier) für den Pencil: Druckstärke, Handballen wird ignoriert, sobald ein Stift benutzt wurde
function writePad(opt = {}) {
  const cv = h('canvas.cc-padcv'), strokes = []; let cur = null, penSeen = false, dpr = 1, mode = 'pen', erasing = false;
  const g = cv.getContext('2d');
  const W = (p) => 1.1 + 2.6 * p;
  const seg = (a, b, c) => { g.lineWidth = W(b.p); g.beginPath(); g.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); g.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2); g.stroke(); };   // geglättet
  const dot = (a) => { g.beginPath(); g.arc(a.x, a.y, W(a.p) / 2, 0, Math.PI * 2); g.fill(); };
  const prep = () => { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#1b1f28'; };
  const tail = (st) => { const n = st.length; if (n < 2) return; const a = st[n - 2], b = st[n - 1]; g.lineWidth = W(b.p); g.beginPath(); g.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); g.lineTo(b.x, b.y); g.stroke(); };
  const drawStroke = (st) => { if (st.length === 1) return dot(st[0]); seg(st[0], st[0], st[1]); for (let i = 2; i < st.length; i++) seg(st[i - 2], st[i - 1], st[i]); tail(st); };
  // Vorgedruckte Wertetabelle (nur bei Wertetabellen-Aufgaben): x-Werte stehen da, y-Zeile ist leer zum Reinschreiben
  const table = () => {
    const xs = opt.table; if (!xs) return; const w = cv.clientWidth, n = xs.length + 1, cw = Math.min(110, (w - 24) / n), ch = 54, x0 = 12, y0 = 12;
    g.save(); g.fillStyle = '#ffffff'; g.fillRect(x0, y0, cw * n, ch * 2); g.fillStyle = '#eef2ff'; g.fillRect(x0, y0, cw, ch * 2);
    g.strokeStyle = '#5b6170'; g.lineWidth = 1.5; g.strokeRect(x0, y0, cw * n, ch * 2);
    g.beginPath(); g.moveTo(x0, y0 + ch); g.lineTo(x0 + cw * n, y0 + ch); for (let i = 1; i < n; i++) { g.moveTo(x0 + cw * i, y0); g.lineTo(x0 + cw * i, y0 + ch * 2); } g.stroke();
    g.fillStyle = '#1b1f28'; g.font = '600 20px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('x', x0 + cw / 2, y0 + ch / 2); g.fillText('y', x0 + cw / 2, y0 + ch * 1.5);
    xs.forEach((v, i) => g.fillText(String(v).replace('-', '−').replace('.', ','), x0 + cw * (i + 1.5), y0 + ch / 2));
    g.restore(); prep();
  };
  const redraw = () => { prep(); g.clearRect(0, 0, cv.width / dpr, cv.height / dpr); table(); strokes.forEach(drawStroke); };
  const fit = () => { dpr = window.devicePixelRatio || 1; const w = cv.clientWidth, hh = cv.clientHeight; if (!w) return; cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); redraw(); };
  const pt = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pointerType === 'pen' ? Math.max(0.15, e.pressure || 0.5) : 0.5 }; };
  const eraseAt = (p) => { const n = strokes.length; for (let i = n - 1; i >= 0; i--) if (strokes[i].some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 12)) strokes.splice(i, 1); if (strokes.length !== n) redraw(); };
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') penSeen = true; else if (penSeen && e.pointerType === 'touch') return;   // Handballen
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    if (mode === 'erase' || e.button === 5 || e.buttons === 32) { erasing = true; eraseAt(pt(e)); return; }   // Radierer (auch Stift-Radiertaste)
    cur = [pt(e)]; strokes.push(cur); prep(); dot(cur[0]);
  });
  cv.addEventListener('pointermove', (e) => {
    if (erasing) { e.preventDefault(); eraseAt(pt(e)); return; }
    if (!cur) return; e.preventDefault(); prep();
    for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) { cur.push(pt(ev)); const n = cur.length; if (n >= 3) seg(cur[n - 3], cur[n - 2], cur[n - 1]); else seg(cur[0], cur[0], cur[1]); }
  });
  const end = () => { if (cur) { prep(); tail(cur); } cur = null; erasing = false; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const tb = (txt, fn) => h('button', { text: txt, on: { click: fn } });
  const penB = tb('✎ Stift', () => setMode('pen')), erB = tb('⌫ Radierer', () => setMode('erase'));
  const setMode = (m) => { mode = m; penB.classList.toggle('on', m === 'pen'); erB.classList.toggle('on', m === 'erase'); cv.style.cursor = m === 'erase' ? 'cell' : 'crosshair'; };
  const bar = h('div.cc-padbar', null, penB, erB, h('span', { style: 'flex:1' }),
    tb('↶ Zurück', () => { strokes.pop(); redraw(); }),
    tb('＋ Platz', () => { cv.style.height = (cv.clientHeight + 320) + 'px'; }),
    tb('Löschen', () => { strokes.length = 0; redraw(); }));
  setMode('pen');
  const wrap = h('div.cc-pad', null, bar, cv);
  if (window.ResizeObserver) { const ro = new ResizeObserver(fit); ro.observe(cv); } else setTimeout(fit, 50);
  return wrap;
}
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const SUBS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-', '−': '-', '–': '-', '—': '-' };
function normT(s, charge) {
  let t = String(s).toLowerCase().replace(/./g, (c) => SUBS[c] ?? c).replace(/\s+/g, '').replace(/[.;]/g, ',');
  if (!charge) t = t.replace(/-/g, '');
  return t;
}
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// tolerant (LRS): Zahlen/Ladungen müssen stimmen, bei Buchstaben sind kleine Tippfehler erlaubt
const NUM = /^-?\d+([.,]\d+)?$/;
function numOf(v) {
  const t = String(v).replace(/\s+/g, '').replace(/−/g, '-').replace(/^[a-zA-Zₐ-ₜ]+=/, '').replace(',', '.');
  const m = t.match(/^-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}
// mehrere Zahlen als Lösungsmenge (z. B. „4; −2“, Reihenfolge egal); leere Menge = „keine“
function setOk(val, sol) {
  const v = String(val).replace(/[−–]/g, '-').replace(/x\s*[₁₂12]?\s*=/gi, ' ').toLowerCase();
  if (!sol.length) return /kein|leer|\{\s*\}|∅|nicht/.test(v);
  const r2 = (x) => Math.round(x * 100) / 100;
  const want = [...new Set(sol.map(r2))], got = [...new Set((v.match(/-?\d+(?:[.,]\d+)?/g) || []).map((t) => r2(parseFloat(t.replace(',', '.')))))];
  return got.length === want.length && want.every((w) => got.some((g) => Math.abs(g - w) < 0.011));
}
function typedOk(val, answers) {
  return answers.some((ans) => {
    // Zahl als Antwort: Wert vergleichen (Komma oder Punkt, „x = 4“ und Einheit dahinter sind erlaubt)
    if (NUM.test(String(ans))) { const v = numOf(val), a = parseFloat(String(ans).replace(',', '.')); return !isNaN(v) && Math.abs(v - a) <= Math.max(1e-9, Math.abs(a) * 1e-6); }
    const charge = /[+]|\d-$|^\d+$/.test(ans) || /[A-Z][a-z]?\d*[+-]$/.test(ans);
    const a = normT(ans, charge), v = normT(val, charge);
    if (a === v) return true;
    const nonLetters = (x) => x.replace(/[a-zäöüß]/g, '');
    if (nonLetters(a) !== nonLetters(v)) return false;
    const letters = a.replace(/[^a-zäöüß]/g, '');
    const tol = letters.length >= 10 ? 3 : letters.length >= 7 ? 2 : letters.length >= 5 ? 1 : 0;   // großzügig bei Rechtschreibung (LRS)
    return lev(a, v) <= tol;
  });
}

function finish(S) {
  const st = load();
  const n = S.n;
  const ratio = Math.max(0, S.firstTry) / n;
  const stars = ratio >= 0.95 ? 3 : ratio >= 0.6 ? 2 : 1;
  const xp = 10 + stars * 5;
  st.done[S.l.id] = Math.max(st.done[S.l.id] || 0, stars);
  st.xp += xp;
  save(st);
  shell('x', h('div.cc-tt', { text: S.l.t }));
  if (S.l.exam) {   // Testarbeit: Note nach Prozent (übliche Schulstaffel, ungefähr)
    const p = Math.round(ratio * 100), note = p >= 92 ? 1 : p >= 81 ? 2 : p >= 67 ? 3 : p >= 50 ? 4 : p >= 30 ? 5 : 6;
    const word = ['', 'sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'][note];
    const list = (S.miss || []).map((m) => h('li', null, h('b', { text: m.q }), h('br'), h('span', { text: 'Richtig: ' + m.r })));
    const body = h('div.cc-body', null, h('div.cc-end', null,
      h('div.big', { text: note <= 2 ? '🏆' : note <= 4 ? '📝' : '💪' }),
      h('h2', { text: `Note ${note} (${word})` }),
      h('p', { text: `${Math.max(0, S.firstTry)} von ${n} richtig · ${p} % · +${xp} XP` }),
      list.length ? h('div', { style: 'text-align:left;max-width:560px;margin:14px auto 0' }, h('p', null, h('b', { text: 'Das solltest du nochmal anschauen:' })), h('ol', { style: 'padding-left:20px;line-height:1.45' }, ...list)) : h('p', { text: 'Alles richtig – stark!' }),
      h('p', { style: 'opacity:.7;font-size:13px', text: 'Notenstaffel: ab 92 % = 1, 81 % = 2, 67 % = 3, 50 % = 4, 30 % = 5.' })));
    const go = h('button.cc-go', { text: 'Fertig', on: { click: () => (drill ? close() : openPath()) } });
    root.append(body, h('div.cc-foot', null, go)); return;
  }
  const msg = stars === 3 ? 'Perfekt! Das sitzt.' : stars === 2 ? 'Gut gemacht! Die Fehler hast du am Ende schon wiederholt.' : 'Geschafft! Mach die Lektion gern noch einmal – beim zweiten Mal geht es leichter.';
  const body = h('div.cc-body', null, h('div.cc-end', null,
    h('div.big', { text: stars === 3 ? '🏆' : stars === 2 ? '🎉' : '💪' }),
    h('h2', { text: 'Lektion geschafft!' }),
    h('p', { text: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} · +${xp} XP · ${Math.max(0, S.firstTry)} von ${n} beim ersten Versuch richtig` }),
    h('p', { text: msg })));
  const go = h('button.cc-go', { text: drill ? 'Fertig' : 'Weiter zum Lernpfad', on: { click: () => (drill ? close() : openPath()) } });
  const again = h('button.cc-go', { text: 'Nochmal – neue Aufgaben', style: { background: S.l.color || '#1f2a44', marginBottom: '8px' }, on: { click: () => startLesson(S.l, true) } });
  root.append(body, h('div.cc-foot', null, again, go));
}
export { typedOk as _typedOk, setOk as _setOk, qsOf as _qsOf };
