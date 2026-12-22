// Erzbomber – Stadtleben (ab 3.1): Tagesabläufe, Reaktionen auf Bomben, Sprechblasen, Autos am Zebrastreifen
// und die Ämter (Bauamt, Finanzamt). Zeichnen passiert in erzbomber.js (drawPerson liest p.pose / p.tilt / p.look).
import { $t } from './erzlang.js';
import { stepRoads } from './erzstrassen.js';
import { GESPRAECH } from './erzgespraech.js';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// ---------- Texte ----------
const TX = {
  fall: { 0: ['Lauf!', 'Hilfe, von oben!', 'In Deckung!', 'Nicht schon wieder!', 'Weg hier!'], 1: ['Da! Am Himmel!', 'Schau mal hoch!', 'Oh, eine Bombe!', 'Das muss ich filmen!', 'Drei … zwei … eins …'], 2: ['Aha. Montag.', 'Kenn ich schon.', 'Pff. Klein.'], 3: ['Das gibt’s doch nicht!', 'Und wer putzt das weg?', 'Unverschämtheit!'] },
  boom: { 0: ['Mein Herz!', 'Ich hab Staub im Ohr!', 'Ich zieh um!', 'Lebe ich noch?'], 1: ['Noch mal! Noch mal!', 'Wow!', '10 von 10!', 'Hast du das gesehen?!', 'Zugabe!'], 2: ['Hab schon lauter geniest.', 'Nett.', 'Mein Kaffee schwappt.'], 3: ['Ruhe da drüben!', 'Ich ruf das Bauamt!', 'Meine Fenster!', 'Es ist Mittagsruhe!'] },
  big: ['WAS WAR DAS?!', 'Der Boden wackelt!', 'Alle weg hier!', 'Mein Hut ist weg!', 'Steht mein Haus noch?'],
  type: { mega: ['Ist das eine … ATOMBOMBE?!', 'RENNT!'], bh: ['Das saugt ja alles weg!', 'Haltet eure Hüte fest!'], drill: ['Bohrt da einer?', 'Klingt wie beim Zahnarzt.', 'Joel, lauf!', 'Nicht schon wieder der Piekser!', 'Autsch. Armer Joel.'], napalm: ['Wird das warm hier!', 'Wer grillt denn da?'], quake: ['Erdbeben!'], laser: ['Uh, Lichtshow!'], recy: ['Endlich räumt mal einer auf.'], scatter: ['Das werden ja immer mehr!'] },
  out: ['Was war das für ein Krach?', 'Wer war das?!', 'Ich wollte schlafen!'],
  work: ['Helm auf!', 'Fester!', 'Feierabend?', 'Das wird mal ein Haus.', 'Wer hat den Hammer?'],
  go: { food: ['Erst mal ein Döner!', 'Ich hab Hunger.', 'Burger-Zeit!', 'Einmal mit alles!'], bench: ['Kurz hinsetzen.', 'Meine Füße!'], work: ['Ich komm zu spät!', 'Ab zur Arbeit.'], home: ['Endlich nach Hause.', 'Feierabend!'], shop: ['Ich brauch noch Erz.', 'Ob es heute Gold gibt?'], watch: ['Ich geh mal gucken.', 'Heute wird wieder gesprengt!'] },
  bett: ['Gähn. Ab ins Bett.', 'Gute Nacht!', 'Morgen ist auch noch ein Tag.', 'Ist das spät geworden!'],
  jog: ['Noch eine Runde!', 'Puh …', 'Nur nicht stehen bleiben.'], dog: ['Wuff!', 'Wau! Wau!'], honk: ['TUUT!', 'HUUP!'],
  mood: {   // Gespräche passend zur Lage
    nacht: [['Schöne Sterne heute.', 'Und niemand sprengt. Fast niemand.'], ['Ich traue mich nachts kaum noch auf die Straße.', 'Die Laternen gehen ja auch nicht alle.'], ['Noch wach?', 'Bei dem Krach? Klar.'], ['Hast du den Mond gesehen?', 'Der ist eckig. Wie alles hier.']],
    abend: [['Schon wieder Abend.', 'Und ich hab nichts geschafft.'], ['Schöner Sonnenuntergang.', 'Fast so orange wie Napalm.']],
    fin: [['Hast du schon gehört, was das Finanzamt wieder verlangt?', 'Acht Prozent! Auf alles!'], ['Das wird langsam echt verrückt.', 'Pfennig zählt jetzt sogar Kieselsteine.'], ['Pfennig war gerade im Laden.', 'Dann schnell in die andere Richtung.'], ['Bezahlst du pünktlich?', 'Seit er bei mir im Schrank stand, ja.']],
    bau: [['Seit wann kontrolliert das Bauamt eigentlich unsere Häuser?', 'Seit das Loch da ist.'], ['Die Klöppel misst wieder nach.', 'Mein Blumentopf braucht jetzt eine Genehmigung.'], ['Brauch ich für mein Vogelhaus einen Antrag?', 'Drei. Und einen Stempel vom Vogel.']],
  },
  bank: [['Schönes Wetter heute.', 'Ja. Leicht bewölkt mit Staub.'], ['Die Stadt ist ganz schön gewachsen.', 'Nach oben. Und nach unten.'], ['Was machst du heute noch?', 'Sitzen. Vielleicht noch ein bisschen sitzen.'], ['Der Bus kommt jetzt öfter.', 'Endlich. Meine Füße danken.'], ['Mein Enkel spielt jetzt Basketball.', 'Trifft er auch?', ], ['Hast du die neue Post gesehen?', 'Mein Paket war sogar ganz.'], ['Früher war alles leiser.', 'Früher hast du auch besser gehört.'], ['Fährst du mal mit der Bahn weg?', 'Wohin? Hier ist doch was los.']],
  chat: [['Schon das Loch gesehen?', 'Welches davon?'], ['Na, viel zu tun?', 'Montag bis Montag.'], ['Mein Chef will mehr Überstunden.', 'Meiner will mehr Kaffee.'], ['Kommst du mit zum Spiel?', 'Wer spielt?'], ['Ich muss zum Bus!', 'Der wartet schon.'], ['Neues Haus?', 'Neue Farbe. Gleiche Miete.'], ['Ich nehm heute die Bahn.', 'Durch den Tunnel? Mutig.'], ['Morgen!', 'Morgen!'], ['Früher war hier Wiese.', 'Früher war hier Boden.'], ['Wie geht’s?', 'Es knallt so vor sich hin.'], ['War das Bauamt schon da?', 'Die Klöppel findet jeden.'], ['Hast du Steuern bezahlt?', 'Psst! Pfennig hört alles.'], ['Der Joel sagt, er ist ein Zwerg.', 'Er ist ein Zwerg.'], ['Mein Teppich ist voll Staub.', 'Welcher Teppich?'], ['Kommst du mit zum Imbiss?', 'Immer!'], ['Ich hab einen Kristall gefunden!', 'Das ist eine Glasscherbe.']],
};

const trAll = (o) => (typeof o === 'string' ? $t(o) : Array.isArray(o) ? o.map(trAll) : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, trAll(v)])));
const T = trAll(TX), GT = trAll(GESPRAECH);

// ---------- Stadtleben ----------
// X: { CITY, R, MOBILE, size(), ringLen, ringPos, ringS, newLook, project, eye(), layer, h, talk() }
export function createLife(X) {
  const { CITY, R, MOBILE, ringLen, ringPos, ringS } = X, OUT = 12.5, INN = 1.5;
  let bubs = [], lastInc = -9, lastBoom = -9, lastSay = -9;

  // Sprechblasen: höchstens 3 gleichzeitig, folgen der Figur
  const seen = (p) => { if (p.hid) return null; const e = X.eye(); if (Math.hypot(p.x - e[0], p.z - e[2]) > 105) return null; const q = X.project(p.x, CITY.G + (p.bh || 2.6), p.z), [w, h] = X.view(); return q && q[0] > 70 && q[0] < w - 70 && q[1] > 60 && q[1] < h - 40 ? q : null; };
  function say(p, t, prio = 0, dur = 2.6) {
    if (!X.talk() || !t || !seen(p) || bubs.some((b) => b.p === p)) return false;
    if (bubs.length >= (MOBILE ? 2 : 3)) { const i = bubs.findIndex((b) => b.prio < prio); if (i < 0) return false; bubs[i].el.remove(); bubs.splice(i, 1); }
    const el = X.h('div.eb-bub' + (prio > 1 ? '.loud' : ''), null, X.h('span', { text: t })); X.layer.append(el); bubs.push({ p, el, t: 0, dur, prio }); lastSay = R.time; return true;
  }
  function drawBubs(dt) {
    for (let i = bubs.length - 1; i >= 0; i--) {
      const b = bubs[i], q = seen(b.p); b.t += dt;
      if (b.t > b.dur || !q) { b.el.remove(); bubs.splice(i, 1); continue; }
      b.el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; b.el.style.opacity = Math.min(1, b.t * 8, (b.dur - b.t) * 5).toFixed(2);
    }
  }

  const topic = (base = T.chat) => { const m = X.mood ? X.mood().filter((k) => T.mood[k]) : []; return m.length && Math.random() < 0.55 ? pick(T.mood[pick(m)]) : pick(base); };
  // ---- Gespräche (5.4): Begrüßen, abwechselnd reden, zuhören, nicken, lachen, weitergehen ----
  let reden = [], folgeN = GT.folge.map(() => 0);
  const zuletzt = [], frisch = (l) => { const f = l.filter((e) => !zuletzt.includes(e[0])), e = pick(f.length ? f : l); zuletzt.push(e[0]); if (zuletzt.length > 26) zuletzt.shift(); return e; };
  function thema(p, q, ort) {
    const m = X.mood ? X.mood() : [], b = CITY.bau && CITY.poi.site && CITY.poi.site[0], naheBau = b && Math.hypot(p.x - b.pts[0][0], p.z - b.pts[0][1]) < 26, r = Math.random();
    if (X.trupps && X.trupps().some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 16) && r < 0.8) return frisch(GT.leise);
    if (ort === 'bank') return r < 0.5 ? frisch(GT.bank) : r < 0.75 ? topic(T.bank) : frisch(GT.alltag);
    if ((p.dog || q.dog) && r < 0.5) return p.dog ? frisch(GT.hund) && [null, ...frisch(GT.hund)] : frisch(GT.hund);
    if (p.role === 'old' && r < 0.6) return frisch(GT.alt); if (naheBau && r < 0.5) return frisch(GT.baustelle); if (m.includes('nacht') && r < 0.5) return frisch(GT.nacht);
    if (r < 0.28) { const k = Math.floor(Math.random() * GT.folge.length), e = GT.folge[k][folgeN[k] % GT.folge[k].length]; folgeN[k]++; return e; }   // Geschichte in Teilen
    return r < 0.72 ? frisch(GT.alltag) : topic();
  }
  function rede(a, b, l, o = {}) { if (reden.length >= (MOBILE ? 2 : 4) || !l) return false; if (l[0] === null) { l = l.slice(1); [a, b] = [b, a]; } const g = { a, b, l, i: -1, t: 0, d: o.gruss ? 0.9 : 0.4, o, wer: null }; a.rd = { k: o.gruss ? 'winkt' : 'hoert', g }; b.rd = { k: 'hoert', g }; reden.push(g); return true; }
  function redeEnde(g) { for (const p of [g.a, g.b]) if (p.rd && p.rd.g === g) p.rd = null; g.aus = true; }
  function redeSim(dt) {
    for (const g of reden) {
      const { a, b, o } = g; g.t += dt; if ([a, b].some((p) => p.hid || p.re || p.pre || p.fest) || Math.hypot(a.x - b.x, a.z - b.z) > 4.5 || (o.gut && !o.gut())) { redeEnde(g); continue; }
      if (g.t < g.d) continue; g.t = 0; g.i++; const letzte = g.i === g.l.length - 1;
      if (g.i > g.l.length) { redeEnde(g); continue; }
      if (g.i === g.l.length) { const w = Math.random(), k = w < 0.5 ? 'lacht' : o.gruss ? 'winkt' : 'hoert'; a.rd.k = b.rd.k = k; g.d = k === 'lacht' ? 1.5 : 0.9; continue; }   // zum Schluss lachen oder winken
      const s = g.i % 2 ? b : a, h = g.i % 2 ? a : b, t = g.l[g.i], dur = 1.25 + t.length * 0.047; s.rd.k = /\?$/.test(t) ? 'frag' : /!$/.test(t) ? 'ruf' : 'sagt'; h.rd.k = 'hoert'; say(s, t, o.prio || 0, dur); g.d = dur + (letzte ? 0.2 : 0.3 + Math.random() * 0.45);
    }
    reden = reden.filter((g) => !g.aus);
  }
  const RPOSE = { winkt: 'winkt', sagt: 'talk', frag: 'talkfrag', ruf: 'talkruf', hoert: 'hoert', lacht: 'lacht' };
  // ---- Figuren ----
  const WORKER = { body: 'p_torso_broad', hair: null, hat: 'p_helm', acc: ['p_weste'], bag: false, w: 1.06 };
  function makePed(role, i) {
    const p = X.newLook(); Object.assign(p, { role, lat: 0.2 + Math.random() * 0.5, temp: role === 'gaff' ? 1 : pick([0, 0, 1, 1, 2, 3]), o: OUT, s: ringLen(OUT) * Math.random(), dir: Math.random() < 0.5 ? 1 : -1, sp: 1.1 + Math.random() * 0.6, v: 0, st: 'ring', t: 0, ph: Math.random() * 6, look: 0, tilt: 0, pose: null, re: null, cd: 0, hab: 0, chatCd: 10 + Math.random() * 30, step: Math.floor(Math.random() * 5) });
    p.gait = role === 'old' ? 0.6 : role === 'jog' ? 1.05 : 0.75 + Math.random() * 0.5; p.subT = 4 + Math.random() * 25; if (role === 'std') p.sp = 0.95 + Math.random() * 0.95;   // jeder geht anders
    if (role === 'work') { Object.assign(p, WORKER); p.temp = 2; p.tint[0] = [0.35, 0.42, 0.55]; const s = CITY.poi.site; if (s.length) p.s = s[0].s + (i % 3 - 1) * 3; }
    if (role === 'jog') { p.sp = 3.1; if (i % 2) p.o = 1004 + i % 4; p.bag = false; p.acc = []; p.temp = 2; }
    if (role === 'dog') { const c = pick([[0.72, 0.48, 0.28], [0.25, 0.22, 0.2], [0.93, 0.88, 0.78], [0.55, 0.56, 0.6]]); const [sc, w, l] = pick([[0.7, 0.95, 0.9], [0.62, 1.05, 1.35], [0.95, 1, 1], [1.2, 0.95, 1.08], [1.32, 1.12, 1]]); p.dog = { sc, w, l, sn: 0, x: 0, z: 0, yaw: 0, ph: 0, hop: 0, tint: [c, [1, 1, 1], [1, 1, 1], [1, 1, 1]] }; p.sp = 1.1; }
    if (role === 'old') { p.sp = 0.7; p.tint[3] = [0.86, 0.86, 0.88]; p.hair = pick(['p_hair_bun', 'p_hair_short']); if (!p.acc.includes('p_glasses')) p.acc.push('p_glasses'); p.temp = 3; }
    p.home = CITY.poi.home.length ? CITY.poi.home[(i * 5 + 3) % CITY.poi.home.length] : null;
    if (role === 'gaff' || (role === 'std' && i % 4 === 0)) { p.o = INN; p.s = ringLen(INN) * Math.random(); }
    if (role === 'block') { p.o = 1000 + i % 8; p.s = ringLen(p.o) * Math.random(); if (i % 3 === 0) p.sp = 0.8; }
    const [x, z] = ringPos(p.o, p.s); p.x = x; p.z = z; p.yaw = 0; if (p.dog) { p.dog.x = x; p.dog.z = z; }
    next(p); return p;
  }
  function spawn() {
    bubs.forEach((b) => b.el.remove()); bubs = [];
    const plan = MOBILE ? ['gaff', 'work', 'work', 'jog', 'dog', 'old', 'std', 'std', 'std', 'std', 'std', 'std'] : ['gaff', 'gaff', 'gaff', 'work', 'work', 'work', 'work', 'jog', 'jog', 'dog', 'dog', 'old', 'old', 'std', 'std', 'std', 'std', 'std', 'std', 'std', 'std', 'std', 'std', 'std', ...(MOBILE ? ['block', 'block', 'block', 'block'] : ['block', 'block', 'block', 'block', 'block', 'block', 'block', 'block', 'block', 'block', 'block', 'block'])];
    CITY.peds = plan.map(makePed);
  }

  // ---- Tagesablauf: Ziel wählen → am Gehweg hinlaufen → Abstecher → etwas tun → zurück ----
  const near = (list, p, n = 5) => { const L = ringLen(OUT), d = (q) => { const a = Math.abs(q.s - p.s) % L; return Math.min(a, L - a); }; const l = list.filter((q) => !q.by && q !== p.lastPoi && d(q) > 4).sort((a, b) => d(a) - d(b)).slice(0, n); return l.length ? pick(l) : null; };
  function turn(p) { if (!p.goal || p.goal.s === undefined) return; const L = ringLen(p.o), d = ((p.goal.s - p.s) % L + L) % L; p.dir = d < L / 2 ? 1 : -1; }
  function cross(p, toIn) {   // Gehweg innen ↔ außen: über einen der neun Zebrastreifen, möglichst nah
    const [W, D] = X.size(), L = ringLen(p.o), list = CITY.net.zebras.map((q) => {
      const nx = q.dx ? 0 : q.x < W / 2 ? 1 : -1, nz = q.dx ? (q.z < D / 2 ? 1 : -1) : 0, inn = (q.dx ? q.x > -3 && q.x < W + 3 : q.z > -3 && q.z < D + 3); if (!inn) return null;   // Richtung zum Grundstück
      const j = (Math.random() - 0.5) * 1.4, jx = q.dx ? j : 0, jz = q.dx ? 0 : j, a = [q.x - nx * 4.45 + jx, q.z - nz * 4.45 + jz], b = [q.x + nx * 4.4 + jx, q.z + nz * 4.4 + jz], s = ringS(p.o, toIn ? a[0] : b[0], toIn ? a[1] : b[1]), d = Math.abs(s - p.s) % L; return { a, b, s, d: Math.min(d, L - d) };
    }).filter(Boolean).sort((u, v) => u.d - v.d), c = pick(list.slice(0, 2));
    p.goal = { k: 'cross', s: c.s, pts: toIn ? [c.a, c.b] : [c.b, c.a], o: toIn ? INN : OUT }; p.st = 'ring'; turn(p);
  }
  function next(p) {
    const P = CITY.poi; if (p.poi) { p.poi.by = null; p.lastPoi = p.poi; p.poi = null; }
    p.pose = null; p.act = null; p.st = 'ring'; p.t = 0;
    if (p.role === 'jog' || p.o >= 1000) { p.goal = null; return; }
    if (p.o === INN) {
      p.seenN = (p.seenN || 0) + 1;
      if (!(X.spaet && X.spaet()) && p.seenN < (p.role === 'gaff' ? 6 : 2) + Math.random() * 2) { const L = ringLen(INN); p.goal = { k: 'watch', s: (p.s + (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 22) + L) % L, dur: 7 + Math.random() * 12 }; turn(p); return; }
      p.seenN = 0; cross(p, false); return;
    }
    const spaet = X.spaet ? X.spaet() : 0;   // 0 Tag · 1 Abend · 2 Nacht: abends zieht es die Leute nach Hause, nachts schlafen fast alle
    if (spaet && p.home && !p.home.by && Math.random() < (spaet > 1 ? (p.role === 'gaff' ? 0.5 : 0.94) : 0.4)) { p.goal = { k: 'home', s: p.home.s, pts: p.home.pts, yaw: p.home.yaw, dur: X.bisMorgen() + Math.random() * 60 }; p.nachtruhe = true; turn(p); if (Math.random() < 0.3) say(p, pick(spaet > 1 ? T.bett : T.go.home)); return; }
    p.nachtruhe = false; let k = p.role === 'work' ? ['site', 'site', 'site', 'food'][p.step++ % 4] : p.role === 'gaff' ? ['watch', 'food', 'watch', 'bench'][p.step++ % 4] : p.role === 'old' ? ['bench', 'food', 'bench', 'home', 'watch'][p.step++ % 5] : ['work', 'food', 'bench', 'shop', 'home', 'watch'][p.step++ % 6]; if (k === 'food' && X.essenZu && X.essenZu()) k = 'home'; if (spaet > 1 && (k === 'site' || k === 'work' || k === 'bench')) k = 'home';
    if (k === 'watch') { cross(p, true); }
    else {
      const q = k === 'home' ? (p.home && !p.home.by ? p.home : null) : k === 'shop' ? (P.shop || []).filter((v) => !v.by)[0] || null : near(P[k] || [], p, k === 'site' ? 9 : 5);
      if (!q) { const L = ringLen(OUT); p.goal = { k: 'walk', s: (p.s + p.dir * (20 + Math.random() * 40) + L) % L }; }
      else { p.goal = { k, s: q.s, pts: q.pts, yaw: q.yaw, dur: k === 'bench' ? 12 + Math.random() * 16 : k === 'food' ? 9 + Math.random() * 7 : k === 'site' ? 16 + Math.random() * 18 : 8 + Math.random() * 14 }; if (k !== 'home') { q.by = p; p.poi = q; } }
      turn(p);
    }
    if (T.go[k] && Math.random() < 0.12) say(p, pick(T.go[k]));
  }
  const ACT = { food: 'eat', bench: 'sit', site: 'hammer', watch: 'watch', shop: 'browse' };   // alles andere: im Haus
  function arrive(p) {
    const g = p.goal; p.t = 0;
    if (g.k === 'cross') { p.o = g.o; const e = g.pts[g.pts.length - 1]; p.s = ringS(p.o, e[0], e[1]); next(p); return; }
    if (g.k === 'walk') { next(p); return; }
    p.sub = null; p.subT = 2; p.st = 'act'; p.act = ACT[g.k] || 'inside'; p.hid = p.act === 'inside'; p.pose = p.hid || p.act === 'browse' ? null : p.act;
  }

  function react(p, k, dur, at) { p.re = { k, t: 0, dur, at }; if (k === 'run' && p.st === 'ring') { const a = ringPos(p.o, p.s + 5), b = ringPos(p.o, p.s - 5); p.dir = Math.hypot(a[0] - at.x, a[1] - at.z) > Math.hypot(b[0] - at.x, b[1] - at.z) ? 1 : -1; } }
  const walkTo = (p, q, st) => { const dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz); if (d <= st) { p.x = q[0]; p.z = q[1]; return true; } p.x += dx / d * st; p.z += dz / d * st; p.fy = Math.atan2(dx, dz); return false; };

  // ---- Bombe fällt vom Himmel ----
  function incoming(b) {
    // 3.9: Alle in der Nähe schauen nur hoch. Wer etwas tut, tut es weiter – richtig reagiert nur, wem es zu nah kommt.
    lastInc = R.time; let spoke = R.time - lastSay < 6; const big = b.type === 'mega' || b.type === 'bh';
    for (const p of CITY.peds) {
      if (p.hid || p.re || p.pre) continue;
      const d = Math.hypot(p.x - b.x, p.z - b.z); if (d > 48) continue;
      p.eye = b;   // Kopf folgt der Bombe
      if (!spoke && Math.random() < 0.16) spoke = say(p, Math.random() < 0.6 && T.type[b.type] ? pick(T.type[b.type]) : pick(T.fall[p.temp]), 1, 2);
      if (d > (big ? 22 : 9) || p.cd > 0 || Math.random() < p.hab) continue;
      if (p.act === 'sit') { if (big && d < 18) p.leave = true; continue; }   // steht in Ruhe auf und geht
      const k = big ? 'run' : p.temp === 1 ? 'film' : p.temp === 2 ? 'stare' : p.temp === 0 && !p.act ? 'run' : 'duck';
      p.pre = { k, t: 0.08 + Math.random() * 0.45, at: { x: b.x, z: b.z } }; p.hab = Math.min(0.8, p.hab + 0.2); p.cd = 14 + Math.random() * 14;
    }
  }
  // ---- Explosion ----
  function alarm(cx, cz, r, src) {
    if (R.time - lastBoom < 0.8) return; lastBoom = R.time;
    const big = r > 8 || src === 'mega', at = { x: cx, z: cz }; let spoke = 0;
    for (const p of CITY.peds) {
      const d = Math.hypot(p.x - cx, p.z - cz);
      if (p.hid) { if (big && p.act === 'inside' && p.t > 2 && d < 60 && Math.random() < 0.3) { p.goal.dur = 0; p.peek = true; } continue; }
      if (p.dog) { if (d < 10 + r * 2) p.dog.hop = 1; if (d < 10 + r * 2 && Math.random() < 0.2) say(p, pick(T.dog), 0, 1.4); }
      if (d > (big ? 8 + r * 2.4 : 5 + r * 1.7) || p.cd > 0) continue;   // Reichweite nach Stärke
      if (p.act === 'sit') { if (big && d < 20) p.leave = true; continue; } if (p.act && !big) continue;   // Tätigkeiten laufen weiter
      const calm = Math.random() < p.hab * (big ? 0.4 : 1);
      if (calm && d > 14) continue;
      const k = big && d < 34 ? (p.temp === 1 && Math.random() < 0.5 ? 'cheer' : 'run') : p.temp === 1 ? 'cheer' : p.temp === 3 ? 'fist' : p.temp === 2 ? (d < 14 ? 'duck' : null) : d < 20 ? pick(['duck', 'run']) : 'jump';
      if (k) { p.pre = null; react(p, k, k === 'run' ? 2.4 + Math.random() * 2 : k === 'jump' ? 0.6 : 1.7 + Math.random(), at); p.cd = 16 + Math.random() * 18; p.hab = Math.min(0.8, p.hab + 0.15); }
      if (spoke < (big ? 2 : 1) && Math.random() < 0.3 && say(p, big && Math.random() < 0.6 ? pick(T.big) : pick(T.boom[p.temp]), big ? 2 : 1)) spoke++;
    }
    let h = 0; for (const c of CITY.cars) if (Math.hypot(c.x - cx, c.z - cz) < 14 + r * 2 && !(c.brk > 0)) { c.brk = 0.8 + Math.random(); if (!h && Math.random() < 0.4) { h = 1; say(c, pick(T.honk), 0, 1.2); } }
  }

  let ALLE = [];   // alle sichtbaren Leute dieser Runde
  function weich(p, dt) {   // Platz machen: seitlich ausweichen vor Leuten und Ampelmasten, nie vom Gehweg herunter
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); let z = 0;
    for (const q of ALLE) { if (q === p) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > 1.9 || d < 1e-4) continue; const v = dx * fx + dz * fz, s = dz * fx - dx * fz; if (v < -0.35 || Math.abs(s) > 0.75) continue; z += (s > 0.02 ? -1 : 1) * (0.75 - Math.abs(s)) * (1.7 - d * 0.6); }
    for (const m of CITY.lamps || []) { const dx = m.x - p.x, dz = m.z - p.z; if (Math.hypot(dx, dz) < 1.6) { const s = dz * fx - dx * fz; if (Math.abs(s) < 0.65) z += (s > 0 ? -1 : 1) * (0.75 - Math.abs(s)) * 1.7; } }
    p.aw = (p.aw || 0) + (Math.max(-1.4, Math.min(1.4, z)) - (p.aw || 0)) * Math.min(1, dt * (z ? 5 : 1.4)); return p.aw;
  }
  function geste(p, dt) {   // kleine Gesten beim Stehen: strecken, kratzen, Schuh binden, gähnen, auf die Uhr schauen
    p.gT = (p.gT === undefined ? 1 + Math.random() * 6 : p.gT) - dt; if (p.gT <= 0) { if (p.ges) { p.ges = null; p.gT = 5 + Math.random() * 12; } else { p.ges = p.sub ? null : pick(X.spaet && X.spaet() ? ['gaehn', 'gaehn', 'streck', 'uhr'] : ['streck', 'kratz', 'schuh', 'uhr', 'wippt', 'wippt']); p.gT = { streck: 2.2, kratz: 1.9, schuh: 3.4, gaehn: 2.1, uhr: 1.8, wippt: 4 }[p.ges] || 2; } } return p.ges;
  }
  function simPed(p, dt) {
    if (p.weg || p.fest) return;
    p.t += dt; p.cd = Math.max(0, p.cd - dt); p.hab = Math.max(0, p.hab - dt * 0.004); p.chatCd = Math.max(0, p.chatCd - dt); p.hold = Math.max(0, (p.hold || 0) - dt);
    const [W, D] = X.size(); let face = null, tv = 0;
    if (p.pre && (p.pre.t -= dt) <= 0) { react(p, p.pre.k, p.pre.k === 'run' ? 2.2 + Math.random() : 1.9 + Math.random() * 0.6, p.pre.at); p.pre = null; }
    if (p.re && (p.re.t += dt) > p.re.dur) { p.re = null; if (p.st === 'ring') turn(p); }
    // Kleine Tätigkeiten nebenbei: telefonieren, trinken, auf der Bank Zeitung lesen – mit langen Pausen
    if (p.re || p.pre || p.chat || p.sn > 0) { if (p.sub) { p.sub = null; p.subT = 6; } }
    else if ((p.subT -= dt) <= 0) {
      if (p.sub) { p.sub = null; p.subT = p.act === 'sit' ? 3 + Math.random() * 6 : 14 + Math.random() * 40; }
      else if (p.act === 'sit' && !p.up) { p.sub = pick(['lesen', 'lesen', 'tel2', 'trinken', 'tel']); p.subT = 8 + Math.random() * 12; }
      else if (p.st === 'ring' && !p.dog && (p.role === 'std' || p.role === 'block' || p.role === 'gaff')) { p.sub = pick(['tel', 'tel2', 'trinken']); p.subT = 7 + Math.random() * 10; } else p.subT = 10;
    }
    if (p.act === 'sit' && p.poi && p.poi.mate) {   // Bankgespräch: reden, antworten, schweigen
      const q = p.poi.mate.by; if (q && q.act === 'sit' && !q.up && !p.up && p.t > 1.5 && q.t > 1.5 && !p.rd && !q.rd && p.poi === p.poi.mate.mate && p.s < q.s && (p.poi.cvT = (p.poi.cvT || 2) - dt) <= 0) { p.poi.cvT = 7 + Math.random() * 14; rede(p, q, thema(p, q, 'bank'), { sitz: p.poi.side, gut: () => p.act === 'sit' && q.act === 'sit' && !p.up && !q.up }); }
    }
    const onR = CITY.net.road(p.x, p.z), road = p.st === 'leg' && p.goal && p.goal.k === 'cross'; if (onR && p.re && p.re.k !== 'run') p.re = null; if (onR) p.chat = null; const re = p.re;   // auf der Straße bleibt niemand stehen
    if (p.st === 'ring') {
      if (p.chat) {
        const q = p.chat.q; face = Math.atan2(q.x - p.x, q.z - p.z); p.v *= Math.exp(-dt * 9); if (p.rd) p.pose = RPOSE[p.rd.k];
        if (!p.rd || re || p.pre || q.re) { p.chat = null; p.pose = null; p.chatCd = 35 + Math.random() * 40; }
      } else if (!re || re.k === 'run') {
        const L = ringLen(p.o); tv = re ? 3.6 : p.sp;
        if (p.o === OUT) {   // Gehweg quert an den Ecken die Seitenstraßen: nur bei Grün
          if (onR) tv = Math.max(tv, 2.1);
          else { const q = ringPos(p.o, p.s + p.dir * 0.75); if (CITY.net.road(q[0], q[1]) && !CITY.net.mayWalk(q[0], q[1])) { if (re) { p.dir *= -1; } else { tv = 0; p.v = 0; p.hold = 0.3; } } }
        }
        if (!re && !onR && tv) for (const q of CITY.peds) {   // Rücksicht und kleine Gespräche
          if (q === p || q.o !== p.o || q.st !== 'ring' || q.hid) continue;
          const d = ((q.s - p.s) * p.dir % L + L) % L;
          if (d < 1.5 && q.dir === p.dir && q.sp < p.sp && p.role !== 'jog') tv = Math.min(tv, q.v * 0.95);
          if (d < 1.7 && d > 0.7 && q.dir !== p.dir && !q.chat && !q.re && !CITY.net.road(q.x, q.z) && !(q.hold > 0) && p.chatCd <= 0 && q.chatCd <= 0 && p.role !== 'jog' && q.role !== 'jog' && !CITY.peds.some((r) => r.chat && r !== p && Math.hypot(r.x - p.x, r.z - p.z) < 14) && rede(p, q, thema(p, q), { gruss: true })) { p.chat = { q }; q.chat = { q: p }; tv = 0; }
        }
        if (p.sn > 0) { tv = 0; p.sn -= dt; } else if (p.dog && !re && !onR && tv && Math.random() < dt * 0.09) p.sn = 1.8 + Math.random() * 2.6;   // Hund schnüffelt, der Mensch wartet
        p.v += (tv - p.v) * Math.min(1, dt * 4); const st = p.v * dt; let end = false;
        if (p.goal && p.goal.s !== undefined && !re) { const d = ((p.goal.s - p.s) * p.dir % L + L) % L; if (d <= st + 0.02 || d > L - 0.3) end = true; }
        p.s += st * p.dir;
        const [x, z, tx, tz] = ringPos(p.o, p.s), lm = p.o >= 1000 ? 0.5 : p.o < 5 ? 0.75 : 0.95, lat = Math.max(-lm, Math.min(lm, (p.role === 'jog' ? 0.8 : 0.45) - (onR ? 0 : weich(p, dt)))) * p.dir, k = Math.min(1, dt * 7), gx = x + tz * lat, gz = z - tx * lat;
        p.x += (gx - p.x) * k; p.z += (gz - p.z) * k; face = Math.atan2(tx * p.dir, tz * p.dir);
        if (p.role === 'jog' && Math.random() < dt * 0.02) say(p, pick(T.jog));
        if (end) { if (p.goal.pts) { p.st = 'leg'; p.i = 0; p.back = false; p.t = 0; } else arrive(p); }
      }
    } else if (p.st === 'leg') {
      const g = p.goal, pts = g.pts;
      if (road && p.i === 1 && !p.go) { p.pose = geste(p, dt); face = Math.atan2(pts[1][0] - p.x, pts[1][1] - p.z); p.look = Math.sin(p.t * 3) * 1.0; if (CITY.net.mayWalk((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2)) p.go = true; }   // am Zebrastreifen gucken und warten
      else if (!re || re.k === 'run' || road) {
        tv = re ? 2.8 : road ? 2.1 : p.sp;
        const q = p.back ? (p.i >= 0 ? pts[p.i] : null) : pts[p.i];
        if (!q) { if (p.back) { if (!p.rp) p.rp = ringPos(p.o, p.goal.s); if (walkTo(p, p.rp, tv * dt)) { p.rp = null; p.s = p.goal.s; next(p); } } else arrive(p); }   // erst ganz zurück auf den Gehweg
        else if (walkTo(p, q, tv * dt)) { p.i += p.back ? -1 : 1; p.t = 0; if (p.i === 1) p.go = false; }
        face = p.fy;
      }
    } else if (p.st === 'act') {
      const g = p.goal;
      if (g.yaw !== undefined) face = g.yaw;
      if (p.act === 'watch') { face = Math.atan2(W / 2 - p.x, D / 2 - p.z); p.pose = geste(p, dt); if (!re) p.look = Math.sin(p.t * 0.9) * 0.6; }
      if (p.act === 'browse') { p.pose = Math.sin(p.t * 0.8) > 0.75 ? 'point' : null; if (!re) p.look = Math.sin(p.t * 0.6) * 0.5; }
      if (p.act === 'hammer' && Math.random() < dt * 0.015) say(p, pick(T.work));
      if (p.leave) { p.leave = false; g.dur = 0; }
      if (p.t > (g.dur || 6) && !re && p.act === 'sit' && !(p.up <= 0)) { if (p.up === undefined) p.up = 1.1; p.pose = null; p.up -= dt; }   // erst aufstehen, dann losgehen
      else if (p.t > (g.dur || 6) && !re) { p.up = undefined;
        if (p.peek) { p.peek = false; p.hid = false; p.act = 'watch'; p.t = 0; g.dur = 4; say(p, pick(T.out), 1); return; }
        p.hid = false; p.pose = null; p.act = null;
        if (g.pts) { p.st = 'leg'; p.back = true; p.i = g.pts.length - 2; p.rp = null; } else next(p);
      }
    }
    if (re && !(road && re.k !== 'run')) {
      if (re.k !== 'run') { tv = 0; p.v *= 0.8; face = Math.atan2(re.at.x - p.x, re.at.z - p.z); }
    }
    p.v = p.st === 'ring' ? (tv ? p.v : p.v * 0.7) : tv;
    if (face !== null && face !== undefined) p.yaw += angTo(p.yaw, face) * Math.min(1, dt * 9);
    if (p.rd && p.act === 'sit') p.sub = p.rd.k === 'hoert' ? null : 'talk';
    // Kopf: Bombe verfolgen, sonst geradeaus
    let ly = p.rd && p.act === 'sit' && p.poi ? 0.75 * p.poi.side : 0, lt = 0; const b = p.eye;
    if (b) { if (!R.bombs.includes(b) || p.hid) p.eye = null; else { const dx = b.x - p.x, dz = b.z - p.z; ly = Math.max(-1.3, Math.min(1.3, angTo(p.yaw, Math.atan2(dx, dz)))); lt = -Math.min(0.9, Math.atan2(b.y - CITY.G - 1.7, Math.hypot(dx, dz))); } }
    const free = !b && ((p.act === 'watch' && !re) || (road && !p.go)), hk = Math.min(1, dt * 8); if (!free) p.look += (ly - p.look) * hk; p.tilt += (lt - p.tilt) * hk;
    p.ph += p.v * 4.2 * dt;
    if (p.dog) { const g = p.dog; g.sn += ((p.sn > 0 ? 1 : 0) - g.sn) * Math.min(1, dt * 5); const bx = p.x - Math.sin(p.yaw) * 0.5 + Math.cos(p.yaw) * 0.75, bz = p.z - Math.cos(p.yaw) * 0.5 - Math.sin(p.yaw) * 0.75, dx = bx - g.x, dz = bz - g.z, d = Math.hypot(dx, dz); g.v = Math.min(4, d * 2.2); if (d > 0.08) { g.x += dx * Math.min(1, dt * 2.2); g.z += dz * Math.min(1, dt * 2.2); g.yaw += angTo(g.yaw, d > 0.4 ? Math.atan2(dx, dz) : p.yaw) * Math.min(1, dt * 7); } g.ph += g.v * dt * 7.5; g.ruh = g.v < 0.15 && !(p.sn > 0) && !g.hop ? (g.ruh || 0) + dt : 0; g.si = (g.si || 0) + ((g.ruh > 1.6 ? 1 : 0) - (g.si || 0)) * Math.min(1, dt * 4); g.hop = Math.max(0, g.hop - dt * 1.6); if (p.hid) { g.x = p.x; g.z = p.z; } }
  }

  function heim(p, dur) {   // Ausgangssperre: nach Hause gehen und dort bleiben
    if (!p.home || p.home.by || p.st !== 'ring' || p.o !== OUT || p.re || p.chat || p.hid || p.role === 'jog') return false; if (p.poi) { p.poi.by = null; p.poi = null; }
    p.goal = { k: 'home', s: p.home.s, pts: p.home.pts, yaw: p.home.yaw, dur: Math.max(10, dur) }; turn(p); p.sub = null; return true;
  }
  function sim(dt, acts = []) {
    stepRoads(CITY.net, CITY.cars, [...CITY.peds, ...CITY.walk, ...acts], dt);
    for (const b of R.bombs) if (!b.seen && !b.sub && b.type !== 'shard' && b.type !== 'mini') { b.seen = 1; if (b.y > CITY.G + 5) incoming(b); }
    ALLE = [...CITY.peds, ...acts, ...CITY.walk].filter((q) => !q.hid && !q.veh && !q.room && !q.plat); for (const p of CITY.peds) simPed(p, dt);
    if ((nachtT += dt) > 0.9) { nachtT = 0; const n = X.spaet ? X.spaet() : 0; if (n > 1) { const l = CITY.peds.filter((p, i) => i % 6 && !p.nachtruhe && !p.hid), p = l.length && pick(l); if (p && heim(p, X.bisMorgen() + Math.random() * 60)) { p.nachtruhe = true; if (Math.random() < 0.25) say(p, pick(T.bett)); } }
      for (const p of CITY.peds) if (p.o >= 1000 || p.role === 'jog') { if (n > 1 && !p.weg && !seen(p) && p.t % 3 < 2.2) { p.weg = true; p.hid = true; } else if (n < 2 && p.weg && !seen({ x: p.x, z: p.z })) { p.weg = false; p.hid = false; } } }
    drawBubs(dt);
  }
  let nachtT = 0;
  const cheer = () => { for (const p of CITY.peds) if (!p.hid && p.act !== 'sit' && !CITY.net.road(p.x, p.z)) { p.pre = null; react(p, 'cheer', 4 + Math.random() * 2, { x: p.x, z: p.z + 1 }); } };
  return { rede, redeSim, texte: () => GT, heim, react, cheer, spawn, sim, alarm, say, clear: () => { bubs.forEach((b) => b.el.remove()); bubs = []; for (const g of reden) redeEnde(g); reden = []; } };
}

// ---------- Ämter: Bauamt (Genehmigung je Mine) und Finanzamt (Steuern auf Verkäufe) ----------
// Alles läuft über Spielzeit (S.st.play): Wer nicht spielt, verpasst keine Frist. Nichts sperrt das Spiel, Beträge sind gedeckelt.
export const AMT0 = () => ({ ok: {}, m: -1, b0: 0, next: 0, finAt: 0, rev: 0, bau: null, fin: null, last: null, paid: 0, permits: 0 });
export const PERMIT = 1.05;
const RATE = 0.08, DUE = 600, CAP = 0.2;
export const AMT_WHO = {
  bau: { n: $t('Frau Klöppel'), sub: $t('Bauamt · Abteilung Löcher'), face: { skin: '#e0ac85', hair: '#6b4426', shirt: '#ff7a1a', bg: '#4a3410', helm: 1 } },
  fin: { n: $t('Herr Pfennig'), sub: $t('Finanzamt · Zimmer 3'), face: { skin: '#f2d0b1', hair: '#9aa0a8', shirt: '#46546e', bg: '#1c2740', glasses: 1, suit: 1 } },
};
const RIGHT = [['Bomben', 'Bomben für die Arbeit? Das zählt.'], ['Einen Schutzhelm', 'Sicherheit zuerst. Das zählt.'], ['Bohrer-Öl', 'Ein gut geölter Bohrer. Das zählt.'], ['Einen neuen Rucksack', 'Für das Erz? Das zählt.']];
const WRONG = [['40 Pizzen', 'Vierzig? Netter Versuch.'], ['Einen goldenen Sessel', 'Zum Sprengen im Sitzen? Nein.'], ['Eine Hüpfburg', 'Nein. Aber schicken Sie mir ein Foto.'], ['Urlaub am Meer', 'Dort gibt es kein Erz. Nein.'], ['Ein Pony', 'Wie heißt es? Egal. Nein.'], ['Joel, den Zwerg', 'Zwerge kann man nicht absetzen. Er war beleidigt, als ich fragte.']];

// Y: { S, MINES, fmtN, pend(id), busy(), arrive(who, cb), notify(title, sub, who), toast, save, money(), gift() }
export function createAmt(Y) {
  const { S, MINES, fmtN } = Y, A = () => S.amt, play = () => S.st.play || 0;
  const feeOf = (m) => Math.max(120, Math.round(MINES[m].cost * 0.03));
  const cap = (v, f = CAP) => Math.max(0, Math.min(Math.round(v), Math.floor(S.money * f)));
  const drop = (k) => { S.story.q = S.story.q.filter((q) => !q.startsWith(k)); };
  const left = (c) => Math.max(1, Math.ceil((c.due - play()) / 60));
  function take(v) { v = Math.min(v, S.money); S.money -= v; A().paid += v; Y.money(); return v; }
  function permit(m) { A().ok[m] = 1; A().permits++; A().bau = null; }

  function tick() {
    const a = A(), P = play();
    if (a.m !== S.mine) { a.m = S.mine; a.b0 = S.st.bombs; }
    if (!a.next) { a.next = P + 150; a.finAt = P + 420; }
    // Fristen
    if (a.bau && P > a.bau.due) { const v = take(cap(a.bau.fee * 1.5)); a.last = { v, m: a.bau.m }; permit(a.last.m); drop('bau'); Y.pend('bau_fine'); Y.save(); Y.arrive('bau', () => Y.notify($t('Post vom Bauamt'), $t('Die Frist ist abgelaufen'), 'bau')); return; }
    if (a.fin && P > a.fin.due) { const v = take(cap(a.fin.tax * 1.25)); a.last = { v }; a.fin = null; drop('fin'); Y.pend('fin_fine'); Y.save(); Y.arrive('fin', () => Y.notify($t('Mahnung vom Finanzamt'), $t('Die Frist ist abgelaufen'), 'fin')); return; }
    // Neuer Besuch
    if (P < a.next || S.story.q.length || Y.busy()) return;
    if (!a.bau && !a.ok[S.mine] && S.st.bombs - a.b0 >= 15) {
      a.bau = { m: S.mine, fee: feeOf(S.mine), due: P + DUE * 1.5 }; a.next = P + 420; Y.pend('bau_ask'); Y.save();
      Y.arrive('bau', () => Y.notify($t('Das Bauamt ist da!'), $t('Frau Klöppel hat Fragen zu deinem Loch.'), 'bau'));
    } else if (!a.fin && a.rev >= 1000 && P >= a.finAt && S.money >= 100) {
      const full = Math.round(a.rev * RATE), tax = Math.max(10, cap(full));
      a.fin = { rev: a.rev, tax, full, due: P + DUE * 1.5, abs: false }; a.rev = 0; a.next = P + 420; a.finAt = P + 1200; Y.pend('fin_ask'); Y.save();
      Y.arrive('fin', () => Y.notify($t('Das Finanzamt ist da!'), $t('Herr Pfennig möchte über Steuern reden.'), 'fin'));
    }
  }
  const sold = (v) => { A().rev += v; };

  // Bezahlen (aus dem Gespräch oder im Shop unter „Aufgaben“)
  function pay(k) {
    const a = A(), c = a[k]; if (!c) return null;
    const v = k === 'bau' ? c.fee : c.tax; if (S.money < v) return k + '_arm';
    take(v); drop(k);
    if (k === 'bau') { a.last = { v, m: c.m }; permit(c.m); } else { a.last = { v, g: Y.gift() }; a.fin = null; S.st.tax = (S.st.tax || 0) + 1; }
    S.st.permits = a.permits; Y.save(); return k + '_ok';
  }
  function scenes(id) {
    const a = A(), k = id.slice(0, 3), s = (t, x) => Object.assign({ who: k, t }, x), n = (t) => s(t, { note: true });
    const b = a.bau || { fee: 0, m: S.mine, due: 0 }, f = a.fin || { rev: 0, tax: 0, full: 0, due: 0 }, L = a.last || { v: 0, m: S.mine };
    const payB = { ask: true, choices: [[$t`${fmtN(b.fee)} Münzen bezahlen`, 'pay'], [$t('„Ich bezahle später.“'), 'later']] };
    const payF = { ask: true, choices: [[$t`${fmtN(f.tax)} Münzen bezahlen`, 'pay'], ...(f.abs ? [] : [[$t('„Kann ich etwas absetzen?“'), 'abs']]), [$t('„Ich bezahle später.“'), 'later']] };
    switch (id) {
      case 'bau_ask': return [s($t('Guten Tag! Klöppel, Bauamt. Uns wurde ein Loch gemeldet. Ein sehr großes Loch.')), s($t`Haben Sie für die Mine „${MINES[b.m].n}“ überhaupt eine Baugenehmigung?`, { ask: true, choices: [[$t('„Klar! Hier, bitte.“'), 'bluff'], [$t('„Nein. Ich hätte gern eine.“'), 'nein'], [$t('„Das ist kein Bau. Das ist ein Loch.“'), 'loch']] })];
      case 'bau_bluff': return [s($t('Das ist die Speisekarte vom Döner-Laden.')), s($t`Formular 47-B kostet ${fmtN(b.fee)} Münzen. Damit dürfen Sie hier für immer graben. Und genehmigtes Erz verkauft sich 5 % teurer.`, payB)];
      case 'bau_nein': return [s($t('Oh. Das sagt sonst nie jemand. Ich bin ganz gerührt.')), s($t`Formular 47-B, ${fmtN(b.fee)} Münzen, gilt für immer. Und genehmigtes Erz verkauft sich 5 % teurer.`, payB)];
      case 'bau_loch': return [s($t('Ein Loch ist ein Hochhaus nach unten. Paragraf 7, Absatz Tief.')), s($t`Also: Formular 47-B für ${fmtN(b.fee)} Münzen. Gilt für immer, und genehmigtes Erz verkauft sich 5 % teurer.`, payB)];
      case 'bau_ok': return [s($t('Stempel hier, Stempel da, Stempel auf der Hand … fertig! Weitersprengen.')), n($t`Baugenehmigung für „${MINES[L.m].n}“ erhalten: Erz bringt hier ab jetzt 5 % mehr.`)];
      case 'bau_later': return [s($t('Gut. Ich warte. Aber nicht ewig, um vier ist Feierabend.')), n($t`Du hast noch ${left(b)} Minuten Spielzeit. Bezahlen kannst du im Shop unter „Aufgaben“.`)];
      case 'bau_arm': return [s($t('Das reicht leider nicht. Verkaufen Sie erst mal etwas Erz.')), n($t`Du hast noch ${left(b)} Minuten Spielzeit. Bezahlen kannst du im Shop unter „Aufgaben“.`)];
      case 'bau_fine': return [s($t('Die Frist ist um. Ich habe das jetzt selbst ausgefüllt. In Ihrer Handschrift.')), n($t`${fmtN(L.v)} Münzen Gebühr mit Zuschlag bezahlt. Dafür ist „${MINES[L.m].n}“ jetzt genehmigt: 5 % mehr für Erz.`)];
      case 'fin_ask': return [s($t`Pfennig, Finanzamt. Sie haben Erz für ${fmtN(f.rev)} Münzen verkauft. Fleißig, fleißig.`), s(f.tax < f.full ? $t`Eigentlich wären das ${fmtN(f.full)} Münzen Steuern. Aber Ihr Geldbeutel sieht traurig aus. Sagen wir ${fmtN(f.tax)}.` : $t`Davon hätte die Stadt gern 8 %. Das macht ${fmtN(f.tax)} Münzen.`, payF)];
      case 'fin_abs': {
        const w = WRONG.slice().sort(() => Math.random() - 0.5).slice(0, 2), r = pick(RIGHT), o = [r, ...w].sort(() => Math.random() - 0.5); f.pickR = r[0];
        return [s($t('Ausgaben für die Arbeit senken die Steuer. Was haben Sie denn gekauft?'), { ask: true, choices: o.map(([t]) => [$t`„${$t(t)}.“`, 'x' + t]) })];
      }
      case 'fin_gut': return [s($t((RIGHT.find((r) => r[0] === f.said) || RIGHT[0])[1])), s($t`Dann sind es nur noch ${fmtN(f.tax)} Münzen.`, payF)];
      case 'fin_nein': return [s($t((WRONG.find((r) => r[0] === f.said) || WRONG[0])[1])), s($t`Es bleibt bei ${fmtN(f.tax)} Münzen.`, payF)];
      case 'fin_ok': return [s($t('Pünktlich bezahlt! Das muss ich meiner Mutter erzählen.')), n($t`${fmtN(L.v)} Münzen Steuern bezahlt. Als Dank gibt es: ${L.g || $t('einen Händedruck')}.`)];
      case 'fin_later': return [s($t('Wie Sie meinen. Ich zähle solange Ihre Fenster.')), n($t`Du hast noch ${left(f)} Minuten Spielzeit. Danach kommt ein Zuschlag dazu.`)];
      case 'fin_arm': return [s($t('Das reicht nicht ganz. Ich komme wieder. Ich komme immer wieder.')), n($t`Du hast noch ${left(f)} Minuten Spielzeit. Bezahlen kannst du im Shop unter „Aufgaben“.`)];
      case 'fin_fine': return [s($t('Zu spät! Ich habe mir das Geld samt Zuschlag schon geholt.')), n($t`${fmtN(L.v)} Münzen wurden abgezogen. Wer pünktlich zahlt, bekommt stattdessen ein Power-up.`)];
      default: return [];
    }
  }
  function answer(id, x) {
    const k = id.slice(0, 3), c = A()[k]; if (!c) return null;
    if (x === 'pay') return pay(k); if (x === 'later') return k + '_later';
    if (k === 'bau') return 'bau_' + x;
    if (x === 'abs') return 'fin_abs';
    if (x[0] === 'x' && !c.abs) { c.abs = true; c.said = x.slice(1); const ok = c.said === c.pickR; if (ok) c.tax = Math.max(5, Math.round(c.tax * 0.6)); Y.save(); return ok ? 'fin_gut' : 'fin_nein'; }
    return null;
  }
  const last = (id) => /_(ok|later|arm|fine)$/.test(id);
  return { tick, sold, pay, scenes, answer, last, left };
}
