// Erzbomber – passendes Verhalten (ab 6.19): entscheidet, welche Geste, Tätigkeit oder Reaktion jetzt zur Lage passt.
// Nichts wird blind gewürfelt: Jede Regel hat einen Grund (Kälte, Warten, Müdigkeit, Musik, Knall, Arbeit …) und eine Pause, bevor dieselbe Person sie wiederholt.
// Passt nichts, steht die Figur einfach ruhig da. Der Grund steht zum Prüfen in p.warum.
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// Name: [Art (p = Haltung, s = Tätigkeit), Dauer, Pause bis zur Wiederholung]
const G = { friert: ['p', 2.6, 34], haucht: ['p', 2.4, 24], stampft: ['p', 2.2, 20], abklopfen: ['p', 1.8, 45], uhr: ['p', 2, 26], armeZu: ['p', 6, 30], spaeht: ['p', 2.8, 18], zeigt: ['p', 1.8, 40], gaehn: ['p', 2.1, 45], streck: ['p', 2.4, 70], kratz: ['p', 1.7, 60], wippt: ['p', 5, 6], klatscht: ['p', 2.2, 30], schwitzt: ['p', 1.9, 40], schuh: ['p', 3.4, 400], um: ['s', 3, 9], tel2: ['s', 9, 30], tel: ['s', 8, 90], lesen: ['s', 16, 8], trinken: ['s', 6, 40] };

export function createVerhalten(X) {   // X: { R, CITY, kalt(), schneit(), dunkel(), spaet(), musik(x, z), knall(), wesen(p) }
  const { R } = X, stat = {};
  const wer = (p) => { if (p.art === undefined) { p.art = X.wesen(p); p.gewohnt = p.lat < 0.32 ? 'lesen' : p.lat < 0.56 ? 'tel2' : 'gucken'; } return p.art; };   // feste Gewohnheit je Person: liest, schaut aufs Handy oder aus dem Fenster
  const nahe = (p, d) => { let n = 0; for (const l of [X.CITY.peds, X.CITY.act || []]) for (const q of l) if (q !== p && !q.hid && !!q.unt === !!p.unt && Math.abs(q.x - p.x) < d && Math.abs(q.z - p.z) < d) n++; return n; };
  // o: { warten (s), sitzt, drin, nach: 'arbeit' | 'reise' | null, voll: Hände voll, blick: Winkel zu dem, worauf man wartet, zuschauen }
  function geste(p, o = {}) {
    const w = wer(p), L = [], z = o.warten || 0, m = o.drin || p.unt ? 0 : X.kalt(), j = (k, g, warum) => { const c = p.gz && p.gz[k]; if (!(c > R.time)) L.push([k, g, warum]); }, allein = nahe(p, 1.7) === 0, k = X.knall(), voll = o.voll || p.carry || p.bag || p.dog;
    if (k && R.time - k.t < 9 && !p.unt && !o.drin && Math.hypot(k.x - p.x, k.z - p.z) < 60) { p.hin = Math.atan2(k.x - p.x, k.z - p.z); j('spaeht', 9, 'Knall'); if (nahe(p, 3.5) && !voll && Math.abs(Math.atan2(Math.sin(p.hin - p.yaw), Math.cos(p.hin - p.yaw))) < 0.7) j('zeigt', w === 'neugier' ? 8 : 4, 'Knall zeigen'); }
    const mu = !o.drin && !p.unt && X.musik(p.x, p.z); if (mu === 'an' && w !== 'muffel') j('wippt', 6, 'Musik'); if (mu === 'aus' && !voll) j('klatscht', 9, 'Lied zu Ende');
    if (o.nach === 'arbeit') { j('schwitzt', 8, 'Arbeit'); j('streck', 7, 'Rücken nach Arbeit'); } if (o.nach === 'reise') j('streck', 4, 'lange gesessen');
    if (m > 0.1 && !o.sitzt) { if (!voll) { j('friert', 2.2 + (z > 10 ? 2 : 0), 'Kälte'); if (z > 6) j('haucht', 2.4, 'kalte Hände'); } if (z > 12) j('stampft', 2.6, 'kalte Füße'); if (X.schneit() > 0.45 && !voll) j('abklopfen', 2, 'Schnee auf der Jacke'); }
    if (z > 9) { j('uhr', cl(z / 14, 0.6, 3), 'Wartezeit'); if (o.blick !== undefined) j('um', cl(z / 9, 1, 3.4), 'Ausschau halten'); } if (z > 26 && w !== 'froh' && !voll) j('armeZu', w === 'muffel' ? 4 : 2, 'ungeduldig');
    if (X.spaet() || (X.dunkel() && w === 'ruhe')) j('gaehn', 3.2, 'müde');
    if (o.zuschauen) { if (!X.dunkel()) j('spaeht', 1.6, 'schaut zur Mine'); if (w === 'neugier') j('zeigt', nahe(p, 3) ? 1.6 : 0, 'zeigt die Mine'); }
    if (allein && z > 5 && !p.dog && (p.gewohnt === 'tel2' || z > 20)) j('tel2', p.gewohnt === 'tel2' ? 3 : 1.2, 'Zeitvertreib'); if (o.drin && p.gewohnt === 'lesen' && z > 5) j('lesen', 3, 'Zeitung beim Warten'); if (p.durst > R.time) j('trinken', 2.6, 'hat ein Getränk');
    if (!X.kalt() && !o.sitzt && z > 14) j('kratz', 0.7, 'überlegt'); if (!X.kalt() && !p.unt && !o.sitzt && z > 18) j('schuh', 0.4, 'Schuh offen');
    const g = L.filter((q) => q[1] > 0).sort((a, b) => b[1] + ((p.lat * 7919 + b[0].length * 13) % 1) * 0.6 - a[1] - ((p.lat * 7919 + a[0].length * 13) % 1) * 0.6)[0]; if (!g) { p.warum = null; return null; }
    const [art, dur, ruhe] = G[g[0]]; (p.gz = p.gz || {})[g[0]] = R.time + dur + ruhe; p.warum = g[2]; stat[g[0]] = (stat[g[0]] || 0) + 1; return { k: g[0], art, dur, warum: g[2] };
  }
  // Beim Warten jede Runde aufrufen: setzt Haltung oder Tätigkeit, macht Pausen dazwischen und dreht den Blick
  function warte(p, dt, o = {}) {
    p.wa = R.time; p.wz = (p.wz || 0) + dt; if (p.gst) { p.gst.dur -= dt; if (p.gst.k === 'um' && o.blick !== undefined) p.look += (cl(Math.atan2(Math.sin(o.blick - p.yaw), Math.cos(o.blick - p.yaw)), -1.25, 1.25) - p.look) * Math.min(1, dt * 4); if (/^Knall/.test(p.gst.warum)) p.look += (cl(Math.atan2(Math.sin(p.hin - p.yaw), Math.cos(p.hin - p.yaw)), -1.25, 1.25) - p.look) * Math.min(1, dt * 5); if (p.gst.dur <= 0) { aus(p); p.gp = 1.6 + (p.lat * 9.7 % 1) * 3.5; } return; }
    if ((p.gp = (p.gp === undefined ? 1 + p.lat * 3 : p.gp) - dt) > 0) { p.look += (0 - p.look) * Math.min(1, dt * 3); return; }
    const g = geste(p, { ...o, warten: p.wz }); if (!g) { p.gp = 2.5; return; } p.gst = g; p.gt0 = p.t; if (g.art === 'p') p.pose = g.k; else { p.sub = g.k; p.pose = null; }
  }
  function aus(p) { if (!p.gst) return; if (p.gst.art === 'p') { if (p.pose === p.gst.k) p.pose = null; } else if (p.sub === p.gst.k) p.sub = null; p.gst = null; }
  const fertig = (p) => { aus(p); p.wz = 0; p.gp = undefined; p.look = 0; p.warum = null; };
  function pflege(l) { for (const p of l) if (p.wa !== undefined && R.time - p.wa > 0.3) { fertig(p); p.wa = undefined; } }   // wer nicht mehr wartet, hört sofort mit der Wartegeste auf
  const sitzen = (p, o = {}) => { wer(p); const hell = o.licht || !X.dunkel(); return p.durst > R.time && !o.fahrt ? 'trinken' : p.gewohnt === 'lesen' ? (hell && !(X.schneit() > 0.4 && !o.licht) ? 'lesen' : null) : p.gewohnt === 'tel2' ? 'tel2' : null; };   // im Dunkeln oder im Schneefall liest draußen niemand Zeitung
  // Reden: Haltung folgt dem Satz und der Stimmung
  function sprich(t, o = {}) { if (/^(Pssst|Nicht so laut)|leise|Leise\.|geheim/i.test(t)) return 'fluestert'; if (o.streit) return /!$/.test(t) ? 'schimpft' : 'talkruf'; if (o.gegen) return /\?$/.test(t) ? 'zuckt' : 'talk'; if (/\?!?$/.test(t)) return 'talkfrag'; if (/keine Ahnung|weiß ich nicht|Weiß nicht|Eben\.|Na ja/i.test(t)) return 'zuckt'; if (/!$/.test(t)) return 'talkruf'; return 'talk'; }
  function hoer(t, o = {}) { if (o.streit) return 'armeZu'; if (o.gegen) return 'schuettelt'; if (o.zu) return 'nickt'; if (/\?!$|Wahnsinn|riesig|kippt/.test(t)) return 'staunt'; return 'hoert'; }
  return { nahe, pflege, geste, warte, fertig, sitzen, sprich, hoer, wer, stat };
}
