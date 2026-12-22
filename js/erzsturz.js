// Erzbomber – Operation Steuersturz (ab 5.0): Finanzamt-Diktatur, Verfolgungsjagd, Patrouillen und Mister X als Spion.
// Ein Zustand (S.sturz.st) steuert alles. Zeiten sind Spielzeit (S.st.play), ein Ingame-Tag = 600 Sekunden.
//   dikt = 1 ab der Forderung (Truppen, Banner, Kontrollpunkte überall), dikt = 2 nach der Jagd (mehr Truppen, Suchscheinwerfer, Ausgangssperre, düstere Nächte)
//   warten → forderung → gemahnt → frage → plan → jagd (oder ruhig) → diktatur → weihe → widerstand
//                                                                                 └→ bedenk → nochmal ┘ (beliebig oft)
// Dialoge laufen über die vorhandene Warteschlange S.story.q (Kennung „st_…“), Figuren über erzbetrieb.js (Drehbücher).
import { $t } from './erzlang.js';
const TAG = 600, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const STURZ0 = () => ({ st: 'warten', t: 0, box: null, wusste: null, nein: 0, dikt: 0, gesehen: 0, gabe: -9999 });
const SUMME = '999.999.000 €';

const L = (a) => a.map((t) => $t(t));
const T = {
  mega: L(['ACHTUNG! Es gilt eine stadtweite Ausgangssperre!', 'Steuerhinterziehung ist ein Verbrechen!', 'Das Finanzamt beobachtet euch!', 'Bürger, meldet verdächtige Aktivitäten unverzüglich!', 'Wer nichts zu verzollen hat, hat etwas zu verbergen!', 'Lächeln ist ab heute steuerpflichtig!', 'Bitte halten Sie Ihre Kassenzettel bereit!']),
  kontrolle: L(['Ausweis. Steuernummer. Schuhgröße.', 'Was ist in der Tasche? Trinkgeld?', 'Haben Sie heute schon bezahlt?', 'Sie gehen verdächtig fröhlich.', 'Kassenzettel, bitte. Alle.']),
  buerger: L(['Ich hab doch schon bezahlt!', 'Ich … gehe nur spazieren.', 'Schuhgröße 42. Reicht das?', 'Natürlich, Herr Wachtmeister.', 'Das ist nur ein Hotdog!']),
  bau: L(['Bauamt! Keiner bewegt sich ohne Genehmigung!', 'Sektor sauber. Fast.', 'Helm sitzt. Stempel bereit.', 'Hier fehlt ein Geländer. Notieren.']),
  halt: L(['HALT! Stehen bleiben!', 'Da ist er! Steuerfahndung!', 'Sofort stehen bleiben, Mister X!']),
  weg: L(['Weg. Schon wieder.', 'Wo ist er hin?', 'Schreib auf: Er war sehr schnell.']),
  tel: L(['Ja. Nein. Um acht.', 'Der Pfennig ist gefallen. Ich wiederhole: gefallen.', 'Nicht am Telefon!', 'Bring die Akten mit. Alle.', 'Sie haben jetzt auch das Bauamt.']),
  xsieht: L(['…', 'Du hast mich nicht gesehen.', 'Psst.', 'Geh weiter.']), xfreund: L(['Psst! Ich bin gar nicht hier.', 'Gut, dass du da bist. Bleib unauffällig.', 'Drei Patrouillen, Westseite.', 'Das Team ist bereit. Bald.']),
  jagd: L(['Er biegt ab!', 'Schneller!', 'Funkspruch an alle!', 'Der hat nicht mal geblinkt!']), leute: L(['Was ist denn hier los?!', 'Zur Seite!', 'War das Mister X?', 'Die rasen ja wie verrückt!', 'Das kostet bestimmt Steuern.']),
  hoert: [L(['Hast du das gehört?', 'Was wollen die denn jetzt?', 'Schon wieder diese Durchsagen.']), L(['Jawohl!', 'Das filme ich!', 'Endlich mal was los.']), L(['Oh nein, oh nein.', 'Ich hab nichts gemacht!', 'Bloß weg hier.']), L(['Ruhe da!', 'Ihr kriegt keinen Cent!', 'So ein Unsinn!'])],
  psst: L(['Psst, da kommen sie!', 'Tu so, als wärst du arm.', 'Nicht hinsehen.', 'Kopf runter.']), plakat: L(['Steuern sind Liebe? Wer schreibt so was?', 'Das hing gestern noch nicht da.', 'Der guckt mich an.', 'Das Plakat war bestimmt teuer.', 'Zahl dich frei … wovon denn?']),
  bauruf: L(['BAUAMT! Alle Löcher sofort anmelden!', 'Wer ohne Helm lacht, zahlt!', 'Gehweg räumen! Oder beantragen!']),
  greif: L(['Der da. Holt ihn euch!', 'Umstellen!', 'Du hast deine Belege vergessen!', 'Hier wird jetzt nachgezahlt!']), klapp: L(['Aufhören! Ich zahle!', 'Hilfe!', 'Nicht die Brille!', 'Was hab ich denn getan?!']), fertigG: L(['Das war die erste Mahnung.', 'Weitergehen. Hier gibt es nichts zu sehen.', 'Der Nächste, bitte.']),
  griff: L(['DU DA. Stehen bleiben.', 'Belege. Sofort.', 'Sie stehen auf der Liste.', 'Wir haben Ihre Akte gelesen.']), mit: L(['Mitkommen. Zimmer 3.', 'Abführen!', 'Sie haben jetzt einen Termin.']), lass: L(['Verschwinden Sie.', 'Beim nächsten Mal kostet das.', 'Wir merken uns Ihr Gesicht.']), opfer: L(['Ich hab nichts getan!', 'Au! Mein Knie!', 'Bitte nicht!', 'Ich zahl ja schon!']), angst: L(['Bloß nicht hinsehen …', 'Den haben sie jetzt.', 'Schnell weiter.', 'Das ist doch nicht richtig!']), zurueck: L(['Ich … sage nichts mehr.', 'Zimmer 3. Nie wieder.', 'Sie wollten nur reden. Vier Stunden.']),
  aus: L(['Ich geh lieber rein.', 'Schnell nach Hause!', 'Ausgangssperre? Schon wieder?', 'Nicht auffallen …']),
};
// Aussehen der Einsatzkräfte (Tint: Oberteil, Hose, Haut, Haare)
const SK = [[0.96, 0.82, 0.7], [0.86, 0.66, 0.5], [0.66, 0.46, 0.32], [0.42, 0.28, 0.2]], HA = [[0.12, 0.09, 0.07], [0.35, 0.22, 0.12], [0.2, 0.18, 0.18]];
export const TRUPP = {
  fin: () => ({ uni: 'fin', body: 'p_anzug_fin', hair: null, hat: 'p_muetze_fin', acc: ['p_sonne'], bag: false, h: rnd(1.03, 1.09), w: 1.1, tint: [[0.24, 0.3, 0.27], [0.16, 0.19, 0.18], pick(SK), pick(HA)] }),
  bau: () => ({ uni: 'bau', body: 'p_torso_broad', hair: null, hat: 'p_helm_swat', acc: ['p_swat'], bag: false, h: rnd(1.03, 1.08), w: 1.12, tint: [[0.17, 0.19, 0.24], [0.13, 0.14, 0.18], pick(SK), pick(HA)] }),
  greif: () => ({ uni: 'bau', body: 'p_torso_broad', hair: null, hat: 'p_helm_greif', acc: ['p_einsatz'], bag: false, knueppel: true, h: rnd(1.08, 1.15), w: 1.18, tint: [[0.13, 0.17, 0.16], [0.1, 0.12, 0.12], pick(SK), pick(HA)] }),   // 5.3: Greiftrupp mit Schlagstöcken
  pol: () => ({ uni: 'pol', body: 'p_torso_broad', hair: null, hat: 'p_muetze_pol', acc: ['p_polizei'], bag: false, h: rnd(1, 1.05), w: 1.06, tint: [[0.62, 0.74, 0.88], [0.12, 0.17, 0.3], pick(SK), pick(HA)] }),
};

export function createSturz(X) {
  const { CITY, R, S, MOBILE, ringLen, ringPos, ringS, say } = X, W0 = () => X.betrieb.werk;
  S.sturz = Object.assign(STURZ0(), S.sturz || {}); const Q = () => S.sturz, play = () => S.st.play || 0;
  let trupps = [], spion = null, jagd = null, orte = { gasse: [], dach: [], wand: [] }, auto = null, checkT = 0;

  // ---------- Dialoge ----------
  const x = (t, o) => ({ who: 'x', t, ...o }), f = (t, o) => ({ who: 'fin', t, ...o }), du = (t) => ({ who: 'du', t }), note = (who, t) => ({ who, t, note: true });
  const JN = [[$t('Ja.'), 'ja'], [$t('Nein.'), 'nein']];
  const hast = () => !!S.story.box;
  const frage2 = () => x($t('Hast du eigentlich mitbekommen, was beim Finanzamt gerade abgeht? Die verlangen mittlerweile völlig absurde Summen von den Leuten. Überall in der Stadt drehen die durch.'), { ask: true, choices: JN });
  const HILF = [[$t('Ja, ich helfe dir.'), 'ja'], [$t('Nein, ich möchte nicht mitmachen.'), 'nein']];
  function scenes(id) {
    switch (id) {
      case 'st_fin': return [f($t('Pfennig, Finanzamt. Diesmal persönlich. Ich habe Ihre Akte noch einmal gelesen. Nachts. Mit Kerze.')), f($t`Es gibt da eine kleine Nachzahlung. ${SUMME}. Bar, bitte.`, { ask: true, choices: [[$t('„Das bezahle ich nicht!“'), 'nein'], [$t('„Wie bitte?! Wofür?“'), 'wie'], [$t('„Geht das auch in Raten?“'), 'raten']] })];
      case 'st_fin_wie': return [f($t('Lochsteuer. Knallsteuer. Staubsteuer. Und die Steuer auf Fragen nach Steuern.')), f($t`Macht ${SUMME}. Seit eben.`, { ask: true, choices: [[$t('„Das bezahle ich nicht!“'), 'nein'], [$t('„Geht das auch in Raten?“'), 'raten']] })];
      case 'st_fin_raten': return [f($t('Gern. Eine Münze am Tag. Dann sind Sie in 2,7 Millionen Jahren fertig. Zinsen kommen dazu.')), du($t('Dann bezahle ich gar nichts.')), f($t('Das wird Ihnen noch leidtun. Es ändert sich gerade einiges in dieser Stadt.')), note('fin', $t('Herr Pfennig klappt seinen Koffer zu und geht. Es wurde nichts abgezogen.'))];
      case 'st_fin_nein': return [f($t('So. Sie bezahlen also nicht. Interessant. Sehr interessant.')), f($t('Ich schreibe das auf. In Rot. Es ändert sich gerade einiges in dieser Stadt.')), note('fin', $t('Herr Pfennig klappt seinen Koffer zu und geht. Es wurde nichts abgezogen.'))];
      case 'st_frage': return [x($t('Hey, hast du die Box eigentlich noch?'), { ask: true, choices: JN })];
      case 'st_box_ja': return [x(hast() ? $t('Sehr gut. Lass sie zu. Und zeig sie niemandem vom Amt.') : $t('Lustig. Ich habe sie damals wieder mitgenommen. Aber gut, dass du sie decken würdest.')), frage2()];
      case 'st_box_nein': return [x(hast() ? $t('Sie steht hinter dir im Schaufenster. Du bist ein schlechter Lügner. Das mag ich.') : $t('Stimmt, du wolltest sie ja nicht. Vielleicht war das sogar klug.')), frage2()];
      case 'st_weiss_ja': return [du($t`Ja, von mir wollten die tatsächlich ${SUMME}. Das konnte ich natürlich nicht bezahlen.`), x($t('Was?! Bei dir auch? Ich habe einen Plan. Ich komme in ein paar Tagen wieder. Dann erzähle ich dir alles.')), note('x', $t('Mister X schaut kurz aus dem Fenster und geht.'))];
      case 'st_weiss_nein': return [x($t('Nicht? Dann schau mal auf deine Rechnungen. Die wollen von jedem Millionen.')), du($t`Moment. Von mir wollten sie ${SUMME}!`), x($t('Siehst du. Ich habe einen Plan. Ich komme in ein paar Tagen wieder. Dann erzähle ich dir alles.')), note('x', $t('Mister X schaut kurz aus dem Fenster und geht.'))];
      case 'st_ruhig': return [note('x', $t('Draußen quietschen Reifen. Vor deinem Laden steht ein schwarzer Sportwagen, dahinter Blaulicht.')), x($t('Scheiße! Sie haben uns gefunden!')), note('x', $t('Im Ruhig-Modus gibt es keine Stadt. Willst du die Verfolgungsjagd sehen?'), ), { who: 'x', t: $t('Du kannst danach jederzeit zurückschalten.'), note: true, ask: true, choices: [[$t('Zur Stadt wechseln und zusehen'), 'stadt'], [$t('Im Ruhig-Modus bleiben und lauschen'), 'ohr']] }];
      case 'st_ohr': return [note('x', $t('Mister X springt ins Auto. Finanzamt, Polizei und Bauamt rasen hinterher. Du hörst sie dreimal um den Block fahren.')), note('x', $t('Dann ein lautes Zischen. Rauch über den Dächern. Und jemand ruft: „Wo ist er hin?!“')), note('x', $t('Seit diesem Tag kontrolliert das Finanzamt die ganze Stadt.'))];
      case 'st_weihe': return [x($t('Oh, zum Glück geht es dir noch gut. Ich hatte schon befürchtet, dass sie dich ebenfalls erwischt haben.')), x($t('Wie du wahrscheinlich schon bemerkt hast, plane ich etwas Größeres.')), x($t('Ich werde dich jetzt einweihen.')),
        x($t('Das Finanzamt plant einen Putsch gegen die Regierung. Sie haben mittlerweile sämtliche Behörden unter ihre Kontrolle gebracht.')), x($t('Die Polizei, das Bauamt und vermutlich noch einige andere Organisationen.')), x($t('Und weißt du, warum sie dich bisher in Ruhe lassen? Weil du deine Steuern brav bezahlst. Sie halten dich für einen von ihnen.')),
        x($t('Aber ich bin kein gewöhnlicher Geschäftsmann. Ich bin ein Spion.')), x($t('Ich arbeite mit einem Team daran, das Finanzamt auszuschalten und diesen Putsch zu verhindern.')), x($t('Und dafür brauche ich deine Hilfe.'), { ask: true, choices: HILF })];
      case 'st_nochmal': return [x(Q().nein > 1 ? $t('Ich bin es wieder. Ja, ich weiß. Aber draußen wird es jeden Tag schlimmer.') : $t('Ich wollte dich nicht drängen. Aber hast du gesehen, was da draußen los ist?')), x($t('Ich frage dich noch einmal: Hilfst du uns?'), { ask: true, choices: HILF })];
      case 'st_ja': return [x($t('Ich wusste es. Willkommen im Widerstand.')), x($t('Regel eins: Kein Wort zu Pfennig. Regel zwei: Bezahl weiter brav deine Steuern. Du bist unsere beste Tarnung.')), x($t('Wenn du mich irgendwo in der Stadt entdeckst, tipp mich an. Ich habe manchmal etwas für dich.')), note('x', $t`Du gehörst jetzt zum Widerstand. Von Mister X bekommst du: ${Q().dank || ''}. Behalte es für dich.`)];
      case 'st_nein': return [x($t('Verstehe. Das ist gefährlich, und du hast viel zu verlieren.')), x($t('Dann haben wir uns nie getroffen. Aber falls du es dir anders überlegst: Ich finde dich.')), note('x', $t('Mister X geht. In der Stadt wird er dir jetzt aus dem Weg gehen.'))];
      default: return [];
    }
  }
  const setz = (st, tage) => { const q = Q(); q.st = st; q.t = play() + (tage || 0) * TAG; X.save(); };
  function answer(id, a) {   // jede Antwort ändert den Zustand genau einmal
    const q = Q();
    if (id === 'st_fin' || id === 'st_fin_wie') { if (q.st !== 'forderung') return null; if (a === 'wie') return 'st_fin_wie'; setz('gemahnt', 1); return a === 'raten' ? 'st_fin_raten' : 'st_fin_nein'; }
    if (id === 'st_frage') { if (q.st !== 'frage') return null; q.box = a; X.save(); return 'st_box_' + a; }
    if (id === 'st_box_ja' || id === 'st_box_nein') { if (q.st !== 'frage') return null; q.wusste = a; setz('plan', 2); return 'st_weiss_' + a; }
    if (id === 'st_weihe' || id === 'st_nochmal') { if (q.st !== 'weihe' && q.st !== 'nochmal') return null; if (a === 'ja') { q.dank = X.gift(); setz('widerstand', 1.5); return 'st_ja'; } q.nein++; setz('bedenk', 1); return 'st_nein'; }
    if (id === 'st_ruhig') { if (q.st !== 'ruhig') return null; if (a === 'stadt') { setz('jagd'); X.setGfx('stadt'); return null; } machtwechsel(true); return 'st_ohr'; }
    return null;
  }
  const last = (id) => !['st_fin', 'st_fin_wie', 'st_frage', 'st_box_ja', 'st_box_nein', 'st_weihe', 'st_nochmal', 'st_ruhig'].includes(id);

  // ---------- Ablauf ----------
  const fertig = () => { const s = S.story; return !!s.choice && !s.q.length && (s.choice === 'yes' ? s.joelAsked : s.debtPaid || s.debtExpired); };   // die alte Mister-X-Geschichte ist erzählt
  const frei = () => !S.story.q.length && !X.busy() && !X.besuch();
  const WART = { forderung: ['st_fin', 'st_fin_wie'], frage: ['st_frage', 'st_box_ja', 'st_box_nein'], weihe: ['st_weihe'], nochmal: ['st_nochmal'], ruhig: ['st_ruhig'] };
  function besuch(id, st, titel, sub) {   // Gespräch einreihen; Mister X verschwindet vorher aus der Stadt, damit es ihn nie doppelt gibt
    if (!id.startsWith('st_fin') && spion && !spion.hid) { spion.raus = true; return; }
    Q().st = st; X.pend(id); X.save(); const who = id.startsWith('st_fin') ? 'fin' : 'x'; X.arrive(who, () => X.notify(titel, sub, who));
  }
  function tick() {
    const q = Q(), P = play(), da = P >= q.t; if (jagd && (X.isle() || !CITY.ok)) { jagd = null; CITY.jagd = []; if (CITY.net) { CITY.net.alarm = false; CITY.net.zu = null; } }   // mitten in der Jagd in den Ruhig-Modus: dort geht es als Gespräch weiter
    if (!q.dikt && !['warten', 'forderung'].includes(q.st)) { if (frei()) aufmarsch(); return; }   // Pfennig ist gegangen: jetzt rücken die Truppen an
    if (WART[q.st] && !S.story.q.some((i) => WART[q.st].includes(i)) && frei()) { X.pend(WART[q.st][0]); X.save(); return; }   // Sicherung: Gespräch ging verloren → neu einreihen
    if (q.st === 'warten') { if (!fertig()) return; if (!q.t) { q.t = P + TAG * 0.5; X.save(); } else if (da && frei()) besuch('st_fin', 'forderung', $t('Das Finanzamt ist da!'), $t('Herr Pfennig will diesmal sehr viel Geld.')); return; }
    if (!da) return;
    if (q.st === 'gemahnt' && frei()) besuch('st_frage', 'frage', $t('Ein Besucher ist im Laden!'), $t('Mister X fragt nach der Box.'));
    else if ((q.st === 'plan' || q.st === 'jagd') && frei() && !jagd) {
      if (X.isle() || !CITY.ok || !CITY.st) { if (CITY.wait) return; if (X.isle()) besuch('st_ruhig', 'ruhig', $t('Lärm vor dem Laden!'), $t('Reifen quietschen, Sirenen heulen.')); return; }
      if (spion && !spion.hid) { spion.raus = true; return; } if (auto && auto.weg) return;
      setz('jagd'); jagdStart();
    } else if (q.st === 'diktatur' && frei()) besuch('st_weihe', 'weihe', $t('Ein Besucher ist im Laden!'), $t('Mister X ist zurück. Er hat etwas zu erzählen.'));
    else if (q.st === 'bedenk' && frei()) besuch('st_nochmal', 'nochmal', $t('Ein Besucher ist im Laden!'), $t('Mister X fragt noch einmal.'));
  }
  function aufmarsch() {
    Q().dikt = 1; X.save(); if (X.isle() || !CITY.ok) return;
    X.titel($t('DAS FINANZAMT GREIFT DURCH'), $t('Banner an den Häusern. Truppen an jeder Ecke. Nur wegen einer kleinen Nachzahlung.'), () => X.rebuild());
  }
  function machtwechsel(still) {   // ab jetzt dauerhaft: das Finanzamt kontrolliert die Stadt
    Q().dikt = 2; setz('diktatur', 2); jagd = null; if (CITY.net) CITY.net.alarm = false; CITY.jagd = []; if (still) return;
    X.titel($t('DAS FINANZAMT ÜBERNIMMT DIE STADT'), $t('Noch mehr Truppen. Suchscheinwerfer. Und nachts gilt Ausgangssperre.'), () => X.rebuild());
  }

  // ---------- Wege für Fahrzeuge ----------
  function bahn(P) {   // Punkte → Weg mit Länge, Richtung und erlaubtem Tempo (in Kurven langsamer)
    const p = [], l = [0]; for (let i = 0; i + 1 < P.length; i++) { const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), n = Math.max(1, Math.round(d / 0.5)); for (let k = 0; k < n; k++) p.push([P[i][0] + (P[i + 1][0] - P[i][0]) * k / n, P[i][1] + (P[i + 1][1] - P[i][1]) * k / n]); } p.push(P[P.length - 1]);
    for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const at = (s) => { s = cl(s, 0, l[l.length - 1] - 1e-3); let a = 0, b = l.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l[m] <= s) a = m; else b = m; } const t = (s - l[a]) / (l[b] - l[a] || 1); return [p[a][0] + (p[b][0] - p[a][0]) * t, p[a][1] + (p[b][1] - p[a][1]) * t]; };
    const yaw = (s) => { const a = at(s - 1.4), b = at(s + 1.4); return Math.atan2(b[0] - a[0], b[1] - a[1]); }, len = l[l.length - 1];
    const vm = []; for (let i = 0, n = Math.ceil(len); i <= n; i++) { const k = Math.abs(angTo(yaw(i - 2), yaw(i + 2))) / 4; vm.push(Math.min(15, Math.sqrt(11 / Math.max(k, 0.02)))); } for (let i = vm.length - 2; i >= 0; i--) vm[i] = Math.min(vm[i], Math.sqrt(vm[i + 1] ** 2 + 2 * 9));
    return { at, yaw, len, v: (s) => vm[cl(Math.round(s), 0, vm.length - 1)] };
  }
  function rund(P, r) {   // Ecken abrunden
    const o = [P[0]]; for (let i = 1; i + 1 < P.length; i++) { const [a, b, c] = [P[i - 1], P[i], P[i + 1]], u = Math.hypot(a[0] - b[0], a[1] - b[1]), w = Math.hypot(c[0] - b[0], c[1] - b[1]); if (Math.abs((a[0] - b[0]) * (c[1] - b[1]) - (a[1] - b[1]) * (c[0] - b[0])) < 1e-3) { o.push(b); continue; } const A = [b[0] + (a[0] - b[0]) / u * r, b[1] + (a[1] - b[1]) / u * r], C = [b[0] + (c[0] - b[0]) / w * r, b[1] + (c[1] - b[1]) / w * r]; for (let k = 0; k <= 8; k++) { const t = k / 8, q = 1 - t; o.push([q * q * A[0] + 2 * q * t * b[0] + t * t * C[0], q * q * A[1] + 2 * q * t * b[1] + t * t * C[1]]); } } o.push(P[P.length - 1]); return o;
  }
  const stell = (c, B) => { const [px, pz] = B.at(c.s), y = B.yaw(c.s); c.x = px - Math.cos(y) * c.lat; c.z = pz + Math.sin(y) * c.lat; c.yaw = y; };   // lat = Abstand nach rechts von der Straßenmitte
  const wagen = (k, o) => ({ k, col: [1, 1, 1], hl: CITY.idx[k].b[5] - 0.06, s: 0, lat: 0, v: 0, x: 0, z: 0, yaw: 0, brk: 0, ...o });

  // ---------- Verfolgungsjagd ----------
  function jagdStart() {
    const N = CITY.net, n = (i, j) => { const q = N.nodes[i * 4 + j]; return [q.x, q.z]; }, r = CITY.rooms.shop; if (!r) return;
    const [tx] = X.betrieb.world(r, -4, 2), park = tx + 5.2, sg = Math.random() < 0.5;
    const weg = sg ? [n(0, 2), n(1, 2), n(2, 2), n(2, 1), n(1, 1), n(1, 2), n(2, 2), n(3, 2), n(3, 1), n(3, 0), n(2, 0), n(1, 0), n(0, 0)] : [n(0, 1), n(0, 2), n(1, 2), n(2, 2), n(2, 1), n(3, 1), n(3, 2), n(2, 2), n(1, 2), n(1, 1), n(2, 1), n(2, 0), n(1, 0), n(0, 0), n(0, 1)];
    const B = bahn(rund(weg, 4.2)); let sP = 0; for (let s = 0; s < B.len; s += 0.5) { const q = B.at(s); if (Math.abs(q[1] - n(1, 2)[1]) < 0.5 && q[0] >= park) { sP = s; break; } }
    const J = jagd = { B, sP, end: B.len - 58, t: 0, ph: 'frei', cars: [], horn: 0 }; CITY.jagd = J.cars; N.zu = new Set(N.edges.filter((e) => e.a.lit && e.b.lit && !e.dz && e.a.z > N.D));
    const xc = J.x = wagen('car_x', { lat: 2.4, s: Math.max(0, sP - 78), hid: true }); if (auto) auto.weg0 = true;
    J.ab = [Math.max(0, sP - 80), sP + 30];
    J.gen = regie(J, xc);
  }
  const frei2 = (J) => !CITY.cars.some((c) => Math.abs(c.z - (CITY.net.D + 7)) < 3.6 && c.x > J.B.at(J.sP)[0] - 14 && c.x < J.B.at(J.sP)[0] + 9 && !(c.e && c.e.dx < 0));
  function sirene(d) { X.sTone(660, 0.32, 'square', 0.025 * d, 0, 880); X.sTone(880, 0.32, 'square', 0.025 * d, 0.33, 660); }
  const nah = (q) => cl(1.25 - Math.hypot(q.x - X.eye()[0], q.z - X.eye()[2]) / 110, 0.15, 1);
  function* regie(J, c) {   // Drehbuch der Jagd: ankommen, warten, entdeckt, Flucht, Rauch
    const N = CITY.net, warte = function* (s) { while (s > 0) s -= yield; }, B = J.B;
    let t = 0; while (!frei2(J) && t < 40) t += yield;   // Straße vor dem Laden leer werden lassen
    N.alarm = true; yield* warte(3.5); c.lat = 0; J.cars.push(c); c.hid = false; stell(c, B);
    while (c.s < J.sP - 0.05) { const dt = yield, rest = J.sP - c.s; c.v = Math.min(B.v(c.s), 10, Math.sqrt(2 * 5 * rest) + 0.15, c.v + 7 * dt); c.s += c.v * dt; c.lat += ((rest > 15 ? 0 : 2.4) - c.lat) * Math.min(1, dt * 2.2); stell(c, B); } c.v = 0;
    const r = CITY.rooms.shop, W = W0(), welt = X.betrieb.world, side = welt(c, 1.6, 0.3), tuer = welt(r, -4, 1.4), vor = [tuer[0], CITY.net.D + 12.5];
    let flucht = false; const p = J.p = W.actor({ ...X.MRXK, role: 'mrx', act: 'x', sp: 1.5, story: true }, function* (p) {
      c.leer = true; [p.x, p.z] = side; p.hid = false; p.yaw = c.yaw + Math.PI / 2; yield* W.path(p, [welt(c, 1.7, 3.2), welt(c, -1.9, 3.4), vor, tuer], 1.7); J.da = true; let q = 0;
      while (!flucht) { const dt = yield; q += dt; p.v = 0; p.look = Math.sin(q * 1.3) * 1.1; W.turn(p, r.yaw + Math.sin(q * 0.4) * 0.8, dt, 3); }
      p.look = 0; yield* W.path(p, [vor, welt(c, -1.9, 3.4), welt(c, 1.7, 3.2), side], 5.2); p.hid = true; p.dead = true; c.leer = false; J.drin = true;
    });
    X.notify($t('Vor dem Laden steht ein schwarzer Sportwagen'), $t('Mister X ist da. Tippe auf „Ansehen“.'), 'x', () => X.follow(J.drin ? c : p));
    while (!J.da) yield; yield* warte(4);
    // Die Einsatzkräfte kommen von hinten
    const V = [['car_police', 0], ['car_fin', 7.5], ['car_police', 15], ['car_swat', 24]].slice(0, MOBILE ? 4 : 4).map(([k, d], i) => wagen(k, { s: Math.max(0, J.sP - 62 - d), lat: i % 2 ? 0.35 : -0.35, i, amt: true, v: 9 })); for (const v of V) { stell(v, B); J.cars.push(v); } J.V = V; J.ph = 'kommt';
    yield* warte(1.4); say(p, $t('Scheiße! Sie haben uns gefunden!'), 2, 3); X.toast($t('Finanzamt, Polizei und Bauamt sind hinter Mister X her!'), 'bell'); flucht = true; t = 0; while (!J.drin && t < 9) t += yield; if (X.folgt(p)) X.follow(c, 13);
    J.ph = 'jagd'; X.sTone(90, 0.7, 'sawtooth', 0.05, 0, 260); J.swat = V[3];
    while (c.s < J.end) yield;
    // Nebelwand: Mister X verschwindet erst, wenn der Rauch dicht ist
    J.ph = 'rauch'; X.sTone(1800, 0.9, 'sawtooth', 0.02, 0, 300); t = 0; while (t < 1.15) { t += yield; rauch(c, MOBILE ? 7 : 13); } c.hid = true; if (X.folgt(c)) X.follow(V[0], 14); t = 0; while (t < 0.8) { t += yield; rauch(c, MOBILE ? 4 : 8); }
    J.ph = 'aus'; yield* warte(3.2); say(V[0], pick(T.weg), 2, 3); yield* warte(5); if (X.folgt(V[0])) X.lookEnd(); N.alarm = false; N.zu = null; machtwechsel();
  }
  const rauch = (c, n) => { for (let i = 0; i < n; i++) X.part({ k: 2, x: c.x + rnd(-2.2, 2.2), y: CITY.G + rnd(0.2, 2.2), z: c.z + rnd(-2.2, 2.2), vx: rnd(-0.8, 0.8), vy: rnd(0.3, 1.3), vz: rnd(-0.8, 0.8), s: rnd(0.3, 0.75), hell: true, c: pick([[0.9, 0.91, 0.94], [0.8, 0.81, 0.85], [0.7, 0.71, 0.76]]), e: 0, life: rnd(3, 5), t: 0, rot: rnd(0, 6), rs: 0.3 }); };
  function jagdSim(dt) {
    const J = jagd; if (!J) return; J.t += dt; const { B, x: c } = J, alle = [...CITY.peds, ...X.betrieb.acts, ...CITY.walk];
    const imWeg = (v) => { for (const p of alle) { if (p.hid || p.veh || p.plat || p.role === 'mrx' || p.role === 'swat') continue; const d = Math.hypot(p.x - v.x, p.z - v.z); if (d > 11 || !CITY.net.road(p.x, p.z)) continue; for (let k = 2; k < 11; k += 1.5) { const q = B.at(v.s + k); if (Math.hypot(q[0] - p.x, q[1] - p.z) < 1.7) return k; } } return 99; };   // niemand wird überfahren
    const eng = (v) => J.swat && J.swat.raus && v !== J.swat && Math.hypot(v.x - J.swat.x, v.z - J.swat.z) < 22;   // am geparkten Bauamt-Wagen links vorbei
    if ((J.ph === 'jagd' || J.ph === 'rauch') && !c.hid) {
      const k = imWeg(c), z = Math.min(B.v(c.s) * 0.92, k < 99 ? Math.max(1.5, (k - 3) * 1.6) : 99, J.ph === 'rauch' ? 7 : 99); c.v = z < c.v ? Math.max(z, c.v - 15 * dt) : Math.min(z, c.v + 7.5 * dt); c.s += c.v * dt;
      c.lat += ((eng(c) ? -1.1 : Math.sin(J.t * 0.9) * 0.2) - c.lat) * Math.min(1, dt * 0.9); stell(c, B); if (c.s < J.sP + 6) { const a = CITY.net.D + 7; c.z = Math.min(c.z, a + 2.6); }
      if (B.v(c.s + 3) < 8.5 && c.v > 6 && Math.random() < dt * 26) X.part({ k: 2, x: c.x - Math.sin(c.yaw) * 2, y: CITY.G + 0.2, z: c.z - Math.cos(c.yaw) * 2, vx: 0, vy: 0.5, vz: 0, s: 0.28, hell: true, c: [0.75, 0.75, 0.77], e: 0, life: 1.2, t: 0, rot: 0, rs: 0.4 });
      if (B.v(c.s + 3) < 8.5 && c.v > 7 && J.t > (J.qu || 0)) { J.qu = J.t + 1.6; X.sTone(1250, 0.35, 'sawtooth', 0.018 * nah(c), 0, 950); }
    }
    let vor = c, off = 0; for (const v of J.V || []) {
      let z; const want = vor === c ? 10 : v.hl + vor.hl + 2.6, gap = (vor.hid && J.ph !== 'jagd' ? J.end - 6 : vor.s) - v.s;
      if (v === J.swat) { const rest = J.sP + 1 - v.s; if (v.s > J.sP - 26) v.lat += (2.8 - v.lat) * Math.min(1, dt * 1.6); z = rest < 0.1 ? 0 : Math.min(B.v(v.s), Math.sqrt(12 * rest)); if (J.ph === 'kommt') z = Math.min(z, Math.max(0, (gap - want) * 1.2)); if (rest < 0.1 && !v.raus) { v.raus = true; absitzen(v); } }
      else { z = J.ph === 'kommt' ? (vor === c ? Math.min(9, Math.max(0, (gap - 17) * 0.9)) : Math.min(11, Math.max(0, (gap - want) * 1.2))) : J.ph === 'jagd' ? Math.min(B.v(v.s) * 1.06, Math.max(0, vor.v + (gap - want) * 0.7)) : Math.max(0, Math.min(9, (gap - want) * 0.9)); off = eng(v) ? -1.1 : Math.sin(J.t * 0.8 + v.i * 2.1) * 0.2; v.lat += (off - v.lat) * Math.min(1, dt * 0.8); }
      const k = imWeg(v); if (k < 99) z = Math.min(z, Math.max(1.2, (k - 3.2) * 1.6)); v.brk = z < v.v - 0.4 ? 0.2 : 0;
      v.v = z < v.v ? Math.max(z, v.v - 15 * dt) : Math.min(z, v.v + 8 * dt); v.s += v.v * dt; stell(v, B); if (v !== J.swat) vor = v;
    }
    if (J.V && J.ph !== 'aus' && J.t > J.horn) { J.horn = J.t + 1.3; sirene(nah(J.V[0])); if (Math.random() < 0.18) say(J.V[0], pick(T.jagd), 1, 2); }
    if (J.ph === 'jagd' && Math.random() < dt * 0.5) { const p = CITY.peds.find((q) => !q.hid && !q.re && Math.hypot(q.x - c.x, q.z - c.z) < 16 && !CITY.net.road(q.x, q.z)); if (p) { p.re = { k: Math.random() < 0.4 ? 'film' : 'stare', t: 0, dur: 3.5, at: c }; say(p, pick(T.leute), 0, 2.2); } }
    J.gen.next(dt);
  }
  function absitzen(v) {   // Bauamt-Einheit springt aus dem Wagen und sichert den Laden
    const W = W0(), at = X.betrieb.world; for (let i = 0; i < (MOBILE ? 2 : 3); i++) W.actor({ ...TRUPP.bau(), role: 'swat', trupp: true, schild: i !== 1, sp: 3.4 }, function* (p) {
      yield* W.wait(p, 0.4 + i * 0.55); [p.x, p.z] = at(v, -0.4, -v.hl - 0.5); p.hid = false; const r = CITY.rooms.shop, z = at(r, -5.6 + i * 2.6, 3.4); yield* W.path(p, [at(v, -2.0, -v.hl - 0.9), [z[0], CITY.net.D + 12.4], z], 3.6); p.pose = 'wache'; if (!i) say(p, T.bau[0], 2, 3); for (;;) { const dt = yield; p.v = 0; W.turn(p, r.yaw + (i - 1) * 0.5, dt); p.look = Math.sin(p.t * 0.7) * 0.6; }
    });
  }

  // ---------- Wie die Leute auf Durchsagen, Trupps und Plakate reagieren ----------
  let echo = [], trT = 0; const ansprech = (p, laut) => !p.hid && !p.re && !p.pre && (p.st === 'ring' || laut && p.st === 'leg') && !p.dog && !CITY.net.road(p.x, p.z) && R.time > (laut ? p.lcd || 0 : p.tcd || 0);
  function ruf(p, t, s) {   // Durchsage mit Megafon; wer in Hörweite ist, reagiert nach seinem Wesen
    p.pose = 'mega'; p.ruft = s; if (say(p, t, 2, s)) for (let k = 0; k < 9; k++) X.sTone(rnd(170, 330), 0.12, 'sawtooth', 0.022 * nah(p), k * 0.17);
    const l = CITY.peds.filter((q) => ansprech(q, true) && Math.hypot(q.x - p.x, q.z - p.z) < 16).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, MOBILE ? 4 : 8);
    l.forEach((q, i) => echo.push({ q, at: p, t: 0.5 + i * 0.22 + Math.random() * 0.5, k: pick([['stare', 'salut', 'kopf'], ['salut', 'film'], ['run', 'haende'], ['fist', 'kopf']][q.temp || 0]), txt: i < 3 ? pick(T.hoert[q.temp || 0]) : null })); return true;
  }
  function volkSim(dt) {
    for (const e of echo) if ((e.t -= dt) <= 0 && ansprech(e.q, true)) { e.q.lcd = R.time + rnd(10, 18); e.q.chat = null; X.life.react(e.q, e.k, e.k === 'run' ? 2.6 : rnd(2.6, 4), e.at); e.q.tcd = R.time + rnd(14, 26); stat[e.k] = (stat[e.k] || 0) + 1; if (e.txt) say(e.q, e.txt, 1, 2.4); } echo = echo.filter((e) => e.t > 0);
    if ((trT += dt) < 0.6) return; trT = 0;
    for (const G of trupps) { const c = G.m[0]; if (c.hid) continue; const q = CITY.peds.find((p) => ansprech(p) && Math.hypot(p.x - c.x, p.z - c.z) < 4.6); if (!q) continue; q.tcd = R.time + rnd(18, 34); if (Math.random() < 0.3) continue; q.chat = null; const k = pick([['kopf', 'salut'], ['salut', 'stare'], ['haende', 'kopf'], ['kopf', 'fist']][q.temp || 0]); X.life.react(q, k, rnd(2, 3.2), c); stat[k] = (stat[k] || 0) + 1; if (Math.random() < 0.35) say(q, pick(T.psst), 0, 2.2); }   // ein Trupp geht vorbei
    if (Math.random() < 0.05) for (const b of CITY.plakate) { const q = CITY.peds.find((p) => ansprech(p) && !p.chat && Math.hypot(p.x - b[0], p.z - b[1]) < 4.8); if (q && Math.random() < 0.4) { q.tcd = R.time + rnd(25, 45); X.life.react(q, 'stare', rnd(2.6, 4), { x: b[0], z: b[1] }); stat.plakat = (stat.plakat || 0) + 1; if (Math.random() < 0.6) say(q, b[3] === 'a' && Math.random() < 0.5 ? T.plakat[0] : b[3] === 'c' && Math.random() < 0.5 ? T.plakat[4] : pick(T.plakat.slice(1, 4)), 0, 2.6); break; } }
  }
  const stat = {};

  // ---------- Patrouillen ----------
  const spruch = (art) => (art === 'bau' ? pick(T.bauruf) : pick(Q().dikt > 1 ? T.mega : T.mega.slice(1)));
  const nacht = () => X.DS().night > 0.35;
  function aufSpur(G, ab) {   // Punkt auf der Spur des Anführers, ab Blöcke hinter ihm: [x, z, Richtung]
    const c = G.m[0], S0 = G.spur; let x = c.x, z = c.z, a = G.ri === undefined ? c.yaw : G.ri, r = ab; for (let i = S0.length - 1; i >= 0; i--) { const q = S0[i], d = Math.hypot(q[0] - x, q[1] - z); if (d < 1e-4) continue; a = Math.atan2(x - q[0], z - q[1]); if (d >= r) return [x + (q[0] - x) * r / d, z + (q[1] - z) * r / d, a]; r -= d; x = q[0]; z = q[1]; } return [x - Math.sin(a) * r, z - Math.cos(a) * r, a];
  }
  function trupp(art, n, o, i) {
    const W = W0(), G = { art, o, m: [], ziel: null, spur: [] }; trupps.push(G);
    const schritt = function* (p, d) {   // ein Stück auf dem Gehweg; an der Straße warten, bis frei ist
      const L0 = ringLen(o); p.s = (p.s + d + L0) % L0; const [px, pz, tx, tz] = ringPos(o, p.s), k = Math.sign(d) * 0.1, gx = px + tz * k, gz = pz - tx * k;
      while (CITY.net.road(gx, gz) && !CITY.net.road(p.x, p.z) && !CITY.net.mayWalk(gx, gz)) { yield; p.v = 0; p.look = Math.sin(p.t * 1.6) * 0.7; }
      yield* W.go(p, gx, gz, CITY.net.road(gx, gz) ? 2.1 : p.sp, true);
    };
    const chef = W.actor({ ...TRUPP[art](), role: 'trupp', trupp: G, sp: art === 'greif' ? 1.5 : 1.25, megafon: art === 'fin' || art === 'bau', schild: art === 'bau' }, function* (p) {
      p.s = ringLen(o) * ((i * 0.37 + 0.15) % 1); [p.x, p.z] = ringPos(o, p.s); p.hid = false; let dir = i % 2 ? 1 : -1;
      for (;;) {
        for (let k = 0, m = 8 + Math.floor(Math.random() * 14); k < m; k++) {
          if (G.ziel) { const z = G.ziel; G.ziel = null; say(p, pick(T.halt), 2, 2.6); X.sTone(420, 0.25, 'square', 0.03); const s1 = ringS(o, z[0], z[1]), L0 = ringLen(o); let d = ((s1 - p.s) % L0 + L0) % L0; if (d > L0 / 2) d -= L0; const v0 = p.sp; p.sp = 4.2; while (Math.abs(d) > 1) { const q = Math.sign(d) * Math.min(1.2, Math.abs(d)); yield* schritt(p, q); d -= q; } p.sp = v0; p.pose = null; yield* W.wait(p, 1.6, Math.atan2(z[0] - p.x, z[1] - p.z)); say(p, pick(T.weg), 1, 2.6); yield* W.wait(p, 2.4); }
          yield* schritt(p, dir * 1.2); if (p.megafon && p.t > (p.rT || 0) && !CITY.net.road(p.x, p.z)) { p.rT = p.t + rnd(13, 24); ruf(p, spruch(art), 3.6); }   // im Gehen brüllen
          if (p.t > (p.uT || 14) && !CITY.net.road(p.x, p.z) && (yield* (art === 'greif' ? pruegel(p, G) : uebergriff(p, G)))) continue;
          const b = CITY.peds.find((q) => !q.hid && !q.re && !q.chat && q.st === 'ring' && !q.dog && Math.hypot(q.x - p.x, q.z - p.z) < 3.2 && !CITY.net.road(q.x, q.z)); if (b && !CITY.net.road(p.x, p.z) && p.t > (p.kT || 0)) { p.kT = p.t + rnd(14, 30); b.re = { k: 'stare', t: 0, dur: 6.5, at: p }; say(p, pick(T.kontrolle), 1, 2.8); p.pose = 'point'; yield* W.wait(p, 3, Math.atan2(b.x - p.x, b.z - p.z)); p.pose = null; say(b, pick(T.buerger), 1, 2.6); yield* W.wait(p, 2.8); }
        }
        if (CITY.net.road(p.x, p.z)) continue; p.v = 0;
        if (art === 'fin') { p.rT = p.t + rnd(12, 20); ruf(p, spruch(art), 4.2); yield* W.wait(p, 4.2, Math.atan2(X.size()[0] / 2 - p.x, X.size()[1] / 2 - p.z)); p.pose = null; }
        else { p.pose = 'wache'; if (Math.random() < 0.5) say(p, pick(art === 'bau' ? T.bau : T.kontrolle), 1, 2.6); for (let q = 0; q < 5; ) { q += yield; p.look = Math.sin(q * 1.4) * 0.9; } p.pose = null; p.look = 0; }
        if (Math.random() < 0.25) dir *= -1;
      }
    });
    G.m.push(chef); for (let k = 1; k < n; k++) G.m.push(W.actor({ ...TRUPP[art](), ...(art === 'fin' ? { body: 'p_torso_broad', hat: 'p_helm_fin', acc: ['p_einsatz'], waffe: 'w_stempel' } : {}), role: 'trupp', trupp: G, sp: 1.3, schild: art === 'bau' && k % 2 === 0 }, function* (p) {   // läuft in der Spur des Anführers
      while (chef.hid) yield; p.x = chef.x; p.z = chef.z; p.hid = false;
      p.uT = 0; for (;;) { const dt = yield; if (G.jagd && !G.jagd.weg) { umstell(p, G, k, n, dt); continue; } {   // Platz in der Reihe: fester Abstand hinter dem Anführer, abwechselnd links und rechts – kein Gezappel, kein Kreiseln
          const [zx, zz, za] = aufSpur(G, 0.75 + Math.ceil(k / 2) * 1.15), a = (k % 2 ? 1 : -1) * 0.56, gx = zx + Math.cos(za) * a, gz = zz - Math.sin(za) * a, dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); p.steht = d < 0.1 || (p.steht && d < 0.45 && chef.v < 0.1);
          const v = p.steht ? 0 : Math.min(4.2, d * 2.6 + chef.v * 0.35); p.v += (v - p.v) * Math.min(1, dt * 8); if (v) { const st = Math.min(d, p.v * dt); p.x += dx / d * st; p.z += dz / d * st; } W.turn(p, v > 0.3 && d > 0.25 ? Math.atan2(dx, dz) : chef.v > 0.1 ? za : p.rd ? p.yaw : za + (k % 2 ? 0.55 : -0.55), dt, 5); }
        const v = p.v; p.pose = p.waffe ? 'waffe' : v < 0.1 && chef.v < 0.1 ? 'wache' : null; p.look = v < 0.1 ? Math.sin(p.t * 0.9 + k) * 0.7 : 0; if (p.rd && v < 0.1) { p.pose = p.waffe ? 'waffe' : p.rd.k === 'hoert' ? 'hoert' : 'talk'; const h = p.rd.g.a === p ? p.rd.g.b : p.rd.g.a; p.look = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(Math.atan2(h.x - p.x, h.z - p.z) - p.yaw), Math.cos(Math.atan2(h.x - p.x, h.z - p.z) - p.yaw)))); } }
    }));
  }
  // 5.2: Das Amt greift durch. Schubsen, packen, abführen – grob und unheimlich, aber ohne Blut. Danach rappelt sich jeder wieder auf.
  function* uebergriff(p, G) {
    const q = CITY.peds.find((e) => ansprech(e) && !e.dog && e.role !== 'jog' && !e.opfer && Math.hypot(e.x - p.x, e.z - p.z) < 5 && !CITY.net.road(e.x, e.z)); if (!q) return false; p.uT = p.t + rnd(24, 46); q.opfer = true; q.chat = null; const w = () => Math.atan2(q.x - p.x, q.z - p.z), W = W0(), frei = () => { q.opfer = false; q.fest = null; };
    q.fest = { pose: 'haende', t: 0 }; say(p, pick(T.griff), 2, 2.6); X.sTone(92, 0.7, 'sawtooth', Math.hypot(p.x - X.eye()[0], p.z - X.eye()[2]) < 40 ? 0.03 : 0, 0, 60); p.pose = 'droht'; yield* W.wait(p, 1.1, w());
    const d = Math.hypot(q.x - p.x, q.z - p.z) || 1; p.pose = null; yield* W.go(p, q.x - (q.x - p.x) / d * 0.95, q.z - (q.z - p.z) / d * 0.95, 2.6);
    for (const e of CITY.peds) if (e !== q && ansprech(e) && Math.hypot(e.x - q.x, e.z - q.z) < 9) echo.push({ t: rnd(0.1, 0.7), q: e, k: pick(e.temp === 3 ? ['fist', 'stare'] : e.temp === 1 ? ['film', 'stare'] : ['kauert', 'haende', 'run']), at: p, txt: Math.random() < 0.35 ? pick(T.angst) : null });
    p.pose = 'stoss'; p.t = Math.floor(p.t); yield* W.wait(p, 0.22, w()); const a = w(), sx = Math.sin(a), sz = Math.cos(a); q.fest = { pose: 'taumel', t: 0, yaw: a + Math.PI, vx: sx * 1.7, vz: sz * 1.7 }; if (Math.random() < 0.5) say(q, pick(T.opfer), 1, 2); yield* W.wait(p, 0.55, a); q.fest = { pose: 'liegt', t: 0, yaw: a + Math.PI, sterne: true }; X.sTone(70, 0.12, 'square', Math.hypot(p.x - X.eye()[0], p.z - X.eye()[2]) < 40 ? 0.04 : 0); p.pose = 'droht'; stat.stoss = (stat.stoss || 0) + 1; yield* W.wait(p, 2.4, w());
    const amt = CITY.off && CITY.off.fin; if (Math.random() < 0.45 && amt && G.o === 12.5) {   // abführen: in gebückter Haltung vor dem Anführer her, bis zur Amtstür
      q.fest = { pose: 'gepackt', t: 0, yaw: p.yaw }; say(p, pick(T.mit), 2, 2.6); p.pose = 'packt'; p.sp0 = p.sp; const o = G.o, L0 = ringLen(o); let dd = ((amt.s - p.s) % L0 + L0) % L0; if (dd > L0 / 2) dd -= L0; p.s = ringS(o, p.x, p.z); let n = 0; stat.haft = (stat.haft || 0) + 1;
      q.fest.an = p; while (Math.abs(dd) > 0.8 && n++ < 220) { const st = Math.sign(dd) * Math.min(1.2, Math.abs(dd)); p.s = (p.s + st + L0) % L0; dd -= st; const [gx, gz] = ringPos(o, p.s); while (CITY.net.road(gx, gz) && !CITY.net.road(p.x, p.z) && !CITY.net.mayWalk(gx, gz)) { yield; p.v = 0; } yield* W.go(p, gx, gz, CITY.net.road(gx, gz) ? 2.1 : 1.45, true); if (Math.random() < 0.012) say(q, pick(T.opfer), 0, 2.2); }
      p.v = 0; const end = amt.pts[amt.pts.length - 1]; q.fest = { pose: 'gepackt', t: 0, geh: [amt.pts[0], end], weg: true }; p.pose = 'point'; yield* W.wait(p, 2.5, Math.atan2(end[0] - p.x, end[1] - p.z)); p.pose = null; q.rueck = rnd(14, 30);
    } else { q.fest = { pose: 'haende', t: 0, yaw: a + Math.PI }; say(p, pick(T.lass), 2, 2.4); yield* W.wait(p, 1.6, w()); frei(); X.life.react(q, 'run', 3, p); p.pose = null; }
    return true;
  }
  // 5.3: Greiftrupp. Alle laufen los, umstellen jemanden und schlagen mit Stöcken zu – gezeigt als Comic-Staubwolke, ohne Blut.
  function umstell(p, G, k, n, dt) {
    const J = G.jagd, q = J.q, a = J.a + k / n * 6.283, gx = q.x + Math.sin(a) * 1.6, gz = q.z + Math.cos(a) * 1.6, dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz), W = W0(); p.da = d < 0.22;
    if (!p.da && !(CITY.net.road(gx, gz) && d < 1.4)) { const v = Math.min(J.schlag ? 2 : 3.9, 0.6 + d * 3); p.v = v; p.x += dx / d * Math.min(d, v * dt); p.z += dz / d * Math.min(d, v * dt); W.turn(p, Math.atan2(dx, dz), dt, 10); p.pose = null; }
    else { p.v = 0; p.da = true; W.turn(p, Math.atan2(q.x - p.x, q.z - p.z), dt, 10); p.pose = J.schlag ? 'knueppel' : 'droht'; }
  }
  function* pruegel(p, G) {
    const q = CITY.peds.find((e) => ansprech(e) && !e.dog && e.role !== 'jog' && !e.opfer && Math.hypot(e.x - p.x, e.z - p.z) < 9 && !CITY.net.road(e.x, e.z) && !CITY.net.road(e.x + (p.x - e.x) * 0.5, e.z + (p.z - e.z) * 0.5)); if (!q) return false;
    p.uT = p.t + rnd(20, 38); q.opfer = true; q.chat = null; const J = G.jagd = { q, a: Math.atan2(p.x - q.x, p.z - q.z), schlag: false, weg: false }, n = G.m.length, nah = () => Math.hypot(q.x - X.eye()[0], q.z - X.eye()[2]) < 45; say(p, pick(T.greif), 2, 2.4); q.fest = { pose: 'haende', t: 0 }; let t = 0;
    while (t < 4 && !(G.m.every((m) => m.da) && t > 0.8)) { const dt = yield; t += dt; umstell(p, G, 0, n, dt); if (t > 0.5 && !J.ruf) { J.ruf = true; say(q, pick(T.klapp), 1, 2.2); } }
    for (const e of CITY.peds) if (e !== q && ansprech(e) && Math.hypot(e.x - q.x, e.z - q.z) < 11) echo.push({ t: rnd(0.1, 0.8), q: e, k: pick(e.temp === 1 ? ['film', 'stare'] : ['kauert', 'run', 'haende', 'run']), at: p, txt: Math.random() < 0.4 ? pick(T.angst) : null });
    J.schlag = true; stat.pruegel = (stat.pruegel || 0) + 1; q.fest = { pose: 'kauert', t: 0 }; G.wolke = { x: q.x, z: q.z, t: 0, d: 3.2 }; t = 0; let s = 0; while (t < 3.2) { const dt = yield; t += dt; umstell(p, G, 0, n, dt); if ((s -= dt) < 0) { s = rnd(0.16, 0.34); if (nah()) X.sTone(rnd(70, 130), 0.07, 'square', 0.03, 0, 50); } }
    J.schlag = false; q.fest = { pose: 'liegt', t: 0, sterne: true }; t = 0; while (t < 2.6) { const dt = yield; t += dt; umstell(p, G, 0, n, dt); if (t > 0.6 && !J.sag) { J.sag = true; say(p, pick(T.fertigG), 2, 2.8); } }
    J.weg = true; G.jagd = null; for (const m of G.m) { m.pose = null; m.da = false; } q.fest = null; q.opfer = false; q.lcd = R.time + 20; yield* W0().wait(p, 0.4); X.life.react(q, 'kopf', 3.5, p); return true;
  }
  function opferSim(dt) {
    for (const q of CITY.peds) { const f = q.fest; if (!f) continue; f.t += dt; if (!f.geh && f.t > (f.an ? 150 : 14)) { q.fest = null; q.opfer = false; continue; }   // Sicherung: niemand bleibt hängen
       q.pose = f.pose; q.re = q.pre = q.sub = null; q.st = 'fest';
      if (f.an) { const p = f.an, a = p.yaw; if (p.dead) { q.fest = null; q.opfer = false; q.st = 'ring'; continue; } const gx = p.x + Math.sin(a) * 0.85, gz = p.z + Math.cos(a) * 0.85, k = Math.min(1, dt * 9); q.x += (gx - q.x) * k; q.z += (gz - q.z) * k; q.yaw = a; q.v = p.v; }
      else if (f.geh) { const g = f.geh[0]; if (!g) { q.hid = true; if ((q.rueck -= dt) <= 0) { q.hid = false; q.fest = null; q.opfer = false; q.pose = null; q.goal = { k: 'home', s: CITY.off.fin.s, pts: CITY.off.fin.pts, dur: 1 }; q.st = 'leg'; q.back = true; q.i = CITY.off.fin.pts.length - 2; q.rp = null; say(q, pick(T.zurueck), 1, 2.6); } continue; } const dx = g[0] - q.x, dz = g[1] - q.z, d = Math.hypot(dx, dz), v = 1.5; q.v = v; q.yaw = Math.atan2(dx, dz); if (d <= v * dt) { q.x = g[0]; q.z = g[1]; f.geh.shift(); } else { q.x += dx / d * v * dt; q.z += dz / d * v * dt; } }
      else { q.v = 0; if (f.yaw !== undefined) W0().turn(q, f.yaw, dt, 12); if (f.vx && f.t < 0.6) { const nx = q.x + f.vx * dt, nz = q.z + f.vz * dt; if (!CITY.net.road(nx, nz)) { q.x = nx; q.z = nz; } } }
      q.ph += q.v * 4.2 * dt; }
    for (const q of CITY.peds) if (!q.fest && q.st === 'fest') { q.st = 'ring'; q.pose = null; q.o = 12.5; q.s = ringS(12.5, q.x, q.z); if (!q.goal || q.goal.s === undefined) q.goal = null; }
  }
  function draw(D) {   // Sternchen über Gestürzten, Gullydeckel beim Spion
    const { cityPart, m4, box } = D; for (const q of CITY.peds) if (q.fest && q.fest.sterne) for (let i = 0; i < 4; i++) { const a = R.time * 4 + i * 1.571, hx = q.x - Math.sin(q.yaw) * 1.2, hz = q.z - Math.cos(q.yaw) * 1.2; box(hx + Math.cos(a) * 0.42, CITY.G + 0.85 + Math.sin(a * 2) * 0.05, hz + Math.sin(a) * 0.42, 0.11, 0.11, 0.11, 1, 0.85, 0.25, 1, a); }
    for (const G of trupps) { const w = G.wolke; if (!w) continue; if (w.t > w.d) { G.wolke = null; continue; } const k = Math.min(1, w.t * 4) * Math.min(1, (w.d - w.t) * 3), y0 = CITY.G + 0.45;   // Staubwolke, aus der Sternchen und Zettel fliegen
      for (let i = 0; i < (MOBILE ? 12 : 22); i++) { const u = (R.time * (1.1 + (i % 5) * 0.13) + i * 0.37) % 1, a = i * 2.4 + R.time * 1.7, r = 0.25 + u * 1.05, g = (0.85 - u * 0.45) * k, c = 0.94 - (i % 4) * 0.05; box(w.x + Math.cos(a) * r, y0 + 0.05 + (i % 5) * 0.4 + u * 0.55, w.z + Math.sin(a) * r, g, g, g, c, c * 0.97, c * 0.9, 0.15, a); }
      for (let i = 0; i < 6; i++) { const u = (R.time * 0.9 + i / 6) % 1, a = i * 1.05 + Math.floor(R.time * 0.9 + i / 6) * 1.7, r = 0.7 + u * 1.5, g = 0.24 * k * (1 - u * 0.5); if (i % 2) box(w.x + Math.cos(a) * r, y0 + 0.5 + Math.sin(u * 3.1) * 0.9, w.z + Math.sin(a) * r, g, g, g * 0.5, 1, 0.84, 0.2, 1, R.time * 5 + i); else box(w.x + Math.cos(a) * r, y0 + 0.5 + Math.sin(u * 3.1) * 0.8, w.z + Math.sin(a) * r, g * 1.3, g * 0.2, g, 0.98, 0.97, 0.9, 0.2, R.time * 4 + i); } }
    if (spion && CITY.loch) for (const [a, b] of CITY.loch) if (Math.hypot(spion.x - a, spion.z - b) < 0.5 && spion.pose === 'klettern' && spion.gy < 0.3) { cityPart('deckel', m4.tr(a + 0.85, CITY.G + 0.02, b + 0.2)); box(a, CITY.G + 0.012, b, 0.8, 0.02, 0.8, 0.05, 0.05, 0.06, 0); }
  }
  const truppSim = (dt) => { const n = nacht(); for (const G of trupps) { if (G.wolke) G.wolke.t += dt; const c = G.m[0]; if (c.ruft > 0 && (c.ruft -= dt) <= 0 && c.pose === 'mega') c.pose = null; const l = G.spur[G.spur.length - 1]; if (!l || Math.hypot(l[0] - c.x, l[1] - c.z) > 0.3) { G.spur.push([c.x, c.z, c.yaw]); if (G.spur.length > 40) G.spur.shift(); G.ri = c.yaw; } if (!G.jagd && c.v < 0.05 && (G.rT = (G.rT === undefined ? rnd(2, 8) : G.rT) - dt) <= 0) { G.rT = rnd(14, 30); if (G.m.length > 2 && G.m.slice(1, 3).every((p) => p.v < 0.1 && !p.rd)) X.life.rede(G.m[1], G.m[2], pick(X.life.texte().truppe), { gut: () => !G.jagd }); }
    G.m.forEach((p, i) => { p.lampe = n && !p.waffe && !p.knueppel && (!p.megafon || !p.pose) && !p.schild && (i > 0 || !p.megafon); }); } };

  // ---------- Mister X, der Spion ----------
  const amts = () => { const o = CITY.off && CITY.off.fin; return o ? o.pts[o.pts.length - 1] : [0, 0]; };
  const erlaubt = () => { const q = Q().st; return !['warten', 'forderung', 'jagd', 'ruhig'].includes(q) && !S.story.q.some((i) => X.whoOf(i) === 'x') && X.besuch() !== 'x'; };
  function* geh(p, pts, sp) { for (const [gx, gz] of pts) for (;;) { if (p.raus || p.alarm) return true; const dt = yield, dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz), v = sp * Math.min(1, 0.5 + d); if (d > 0.02) W0().turn(p, Math.atan2(dx, dz), dt, 9); if (d <= v * dt) { p.x = gx; p.z = gz; p.v = 0; break; } p.x += dx / d * v * dt; p.z += dz / d * v * dt; p.v = v; } return false; }
  function* bleib(p, s, yaw, tu) { p.v = 0; while (s > 0) { if (p.raus || p.alarm) return true; const dt = yield; s -= dt; if (yaw !== undefined) W0().turn(p, yaw, dt, 5); if (tu) tu(dt); } return false; }
  function* hoch(p, y, s) { const y0 = p.gy; let t = 0; while (t < s) { t += yield; p.gy = y0 + (y - y0) * cl(t / s); p.v = 0; } p.gy = y; }
  function* auf(p, q) { [p.x, p.z] = q; p.gy = -2.1; p.plat = true; p.hid = false; p.pose = 'klettern'; yield* hoch(p, 0, 1.3); p.pose = 'schleich'; yield* bleib(p, 0.5); }   // aus dem Gully
  function* ab(p) { p.alarm = false; p.fern = false; p.sub = null; p.pose = 'klettern'; p.v = 0; yield* hoch(p, -2.1, 1.1); p.hid = true; p.pose = null; }
  const umsehen = (p) => (dt) => { p.look = Math.sin(p.t * 1.1) * 1.0; void dt; };
  function* heim(p, pts) { const eil = p.alarm; p.alarm = p.raus = false; p.fern = false; p.sub = null; p.look = 0; p.pose = eil ? null : 'schleich'; for (const q of pts) { while (yield* geh(p, [q], eil ? 5 : 2)) { p.alarm = p.raus = false; } } yield* ab(p); }
  function* aufDach(p, o) {
    yield* auf(p, o.unten); p.pose = 'klettern'; W0().turn(p, o.yaw, 1, 99); yield* hoch(p, o.y, o.y / 2.6); [p.x, p.z] = o.rand; p.pose = 'schleich';
    let q = yield* geh(p, [o.platz], 1.1); if (!q) { p.pose = 'liegt'; p.fern = true; yield* bleib(p, 0.8, o.yaw); const s = rnd(22, 45); let blick = 0; q = yield* bleib(p, s, o.yaw, (dt) => { blick -= dt; if (blick < 0) { blick = rnd(2.5, 5); p.zl = rnd(-0.5, 0.5); } p.look += ((p.zl || 0) - p.look) * Math.min(1, dt * 1.5); }); p.fern = false; p.pose = 'schleich'; }
    p.alarm = p.raus = false; p.look = 0; while (yield* geh(p, [o.rand], 1.6)) p.alarm = p.raus = false; [p.x, p.z] = o.unten; p.yaw = o.yaw; p.pose = 'klettern'; yield* hoch(p, 0, o.y / 3.4); yield* ab(p);
  }
  function* inGasse(p, g, art) {
    yield* auf(p, g.loch); const zu = art === 'tel' ? g.mitte : g.ecke;
    if (!(yield* geh(p, [zu], 1.0))) {
      p.pose = 'wand'; const yw = g.yaw + Math.PI / 2 * g.seite;
      if (art === 'tel') { p.sub = 'tel'; const s = rnd(14, 26); let q = rnd(3, 6); yield* bleib(p, s, yw, (dt) => { q -= dt; if (q < 0) { q = rnd(6, 10); say(p, pick(T.tel), 0, 2.8); } p.look = Math.sin(p.t * 0.8) * 0.5; }); p.sub = null; }
      else {   // an der Ecke: erst umsehen, dann mit dem Fernglas die nächste Patrouille oder das Finanzamt beobachten
        yield* bleib(p, 3, yw, umsehen(p)); if (!p.alarm && !p.raus) { p.pose = 'spaeh'; p.fern = true; p.look = 0; const s = rnd(10, 22); let z = s; while (z > 0 && !p.alarm && !p.raus) { const dt = yield; z -= dt; p.v = 0; const G = trupps.map((G) => G.m[0]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], q = G && Math.hypot(G.x - p.x, G.z - p.z) < 45 ? [G.x, G.z] : amts(); const w = Math.atan2(q[0] - p.x, q[1] - p.z), a = angTo(g.yaw, w); W0().turn(p, g.yaw + cl(a, -1.2, 1.2), dt, 3); } p.fern = false; }
      }
    }
    yield* heim(p, [g.mitte, g.loch]);
  }
  function* anWand(p, w) {   // geduckt an der Rückwand entlang, zwischendurch Deckung an der Wand
    yield* auf(p, w.a); const n = w.pts.length; for (let i = 1; i < n; i++) { p.pose = 'schleich'; if (yield* geh(p, [w.pts[i]], 1.05)) break; if (Math.random() < 0.45) { p.pose = 'wand'; if (yield* bleib(p, rnd(1.5, 3.5), w.yaw, umsehen(p))) break; p.look = 0; } }
    const L2 = [w.a, w.b], z = L2.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0]; yield* heim(p, [z]);
  }
  function* mitAuto(p) {   // zum Parkplatz, einsteigen, eine Runde durch die Stadt, zurück
    const A = auto; yield* auf(p, A.loch); p.pose = null; if (yield* geh(p, A.weg1, 1.5)) { yield* heim(p, [...A.weg1.slice(0, 1), A.loch]); return; }
    p.pose = 'griff'; yield* bleib(p, 0.5, Math.PI * 1.5); p.pose = null; p.hid = true; A.c.leer = false; A.c.s = undefined; A.fahrt = { ph: 'raus', t: 0 }; p.car = A.c; while (A.fahrt) { yield; p.x = A.c.x; p.z = A.c.z; } p.car = null; p.alarm = p.raus = false; p.gy = 0; p.hid = false; [p.x, p.z] = A.weg1[A.weg1.length - 1]; yield* geh(p, [...A.weg1.slice(0, -1).reverse(), A.loch], 1.5); yield* ab(p);
  }
  function* leben(p) {
    let alt = null; yield* W0().wait(p, rnd(6, 20));
    for (;;) {
      p.raus = p.alarm = false; p.hid = true; if (!erlaubt() || jagd) { yield* W0().wait(p, 2); continue; }
      const d = Q().dikt, w = [orte.dach.length && ['dach', d ? 3 : 4], orte.gasse.length && ['tel', 2], orte.gasse.length && ['spaeh', d ? 4 : 1], orte.wand.length && ['wand', 2], auto && !auto.weg0 && ['auto', 2]].filter((q) => q && q[0] !== alt); if (!w.length) { yield* W0().wait(p, 5); continue; }
      let z = Math.random() * w.reduce((a, q) => a + q[1], 0), art = w[0][0]; for (const q of w) if ((z -= q[1]) <= 0) { art = q[0]; break; } alt = art; p.was = art;
      if (art === 'dach') yield* aufDach(p, pick(orte.dach)); else if (art === 'wand') yield* anWand(p, pick(orte.wand)); else if (art === 'auto') yield* mitAuto(p); else yield* inGasse(p, pick(orte.gasse), art);
      yield* W0().wait(p, rnd(12, 40));
    }
  }
  function spionSim(dt) {
    const p = spion; if (!p || p.hid) return; if (!erlaubt()) p.raus = true;
    if (!p.alarm && Q().dikt && (p.was === 'tel' || p.was === 'spaeh' || p.was === 'wand') && p.gy > -0.5) for (const G of trupps) { const c = G.m[0], d = Math.hypot(c.x - p.x, c.z - p.z); if (d < 8.5 && p.t > (p.eT || 0) && Math.random() < dt * 0.35) { p.eT = p.t + 40; p.alarm = true; p.flucht = true; G.ziel = [p.x, p.z]; Q().flucht = (Q().flucht || 0) + 1; break; } }
  }
  function antippen(p) {   // der Spieler tippt Mister X an: manchmal bemerkt er es
    if (p !== spion || p.hid) return; const q = Q(); if (p.zaehl !== p.was + Math.floor(p.t / 60)) { p.zaehl = p.was + Math.floor(p.t / 60); q.gesehen++; X.save(); }
    if (q.st === 'widerstand') { say(p, pick(T.xfreund), 2, 3); if (play() - q.gabe > TAG) { q.gabe = play(); X.toast($t`Mister X steckt dir etwas zu: ${X.gift()}`, 'bag'); X.save(); } return; }
    if (Math.random() < 0.5) return; say(p, pick(T.xsieht), 2, 2.4); if (q.st === 'bedenk' || q.st === 'nochmal' || q.nein) { p.alarm = true; }   // wer abgelehnt hat, dem geht er aus dem Weg
  }

  // ---------- Sportwagen auf dem Parkplatz ----------
  function autoBau() {
    auto = null; if (!CITY.drive || !CITY.idx.car_x || Q().st === 'warten') return; const cx = CITY.corn[2][0], cz = CITY.corn[2][1], sx = cx + 6.3, sz = cz - 5.85; CITY.parked = CITY.parked.filter((c) => Math.hypot(c.x - sx, c.z - sz) > 2);
    const e = CITY.net.edges.find((q) => q.a.lit && !q.b.lit && q.dz > 0 && q.a.x < 0); if (!e) return; const c = wagen('car_x', { x: sx, z: sz, yaw: 0 }); CITY.jagd = [c]; c.leer = true;
    const lx = e.a.x + e.rx * e.off, dR = cz + 5.2 - e.a.z - e.s0, dE = cz - 5.4 - e.a.z - e.s0;
    auto = { c, e, dR, dE, x: sx, z: sz, loch: [cx + 11.5, cz - 6.6], weg1: [[cx + 8.3, cz - 6.6], [sx + 1.35, cz - 5.6]], fahrt: null, raus: bahn(rund([[sx, sz], [sx, cz + 0.2], [lx, cz + 0.2], [lx, cz + 5.2]], 2.6)), rein: bahn(rund([[lx, cz - 5.4], [lx, cz - 0.4], [sx + 0.2, cz - 0.4], [sx, sz]], 2.4)) };
    CITY.loch.push(auto.loch);
  }
  const zurueck = (c) => { const e = auto.e, von = c.e.b, dist = new Map([[e.a, 0]]), q = [e.a]; while (q.length) { const n = q.shift(); for (const m of CITY.net.edges) if (m.b === n && !dist.has(m.a)) { dist.set(m.a, dist.get(n) + 1); q.push(m.a); } } const o = Object.values(von.arms).filter((m) => m.b !== c.e.a); if (von === e.a && o.includes(e)) return e; return o.sort((a, b) => (dist.get(a.b) || 0) - (dist.get(b.b) || 0))[0]; };
  function autoSim(dt) {
    const A = auto; if (!A || !A.fahrt) return; const F = A.fahrt, c = A.c, fahr = (B, vmax, halt) => { const z = Math.min(vmax, B.v(c.s) * 0.55, Math.sqrt(2 * 4 * Math.max(0, halt - c.s)) + 0.1); c.v = z < c.v ? Math.max(z, c.v - 9 * dt) : Math.min(z, c.v + 3 * dt); c.s = Math.min(halt, c.s + c.v * dt); const [px, pz] = B.at(c.s); c.x = px; c.z = pz; c.yaw = B.yaw(c.s); return c.s >= halt - 0.12; };
    F.t += dt; const frei = (d, m) => !A.e.cars.some((q) => q !== c && Math.abs(q.d - d) < m + q.hl) && !CITY.net.alarm;
    if (F.ph === 'raus') { const L0 = A.raus.len; if (c.s === undefined) { c.s = 0; c.v = 0; } if (fahr(A.raus, 4, F.los ? L0 : L0 - 10.5)) { if (!F.los) { if (frei(A.dR - 4, 7)) F.los = true; } else { Object.assign(c, { e: A.e, d: A.dR, T: null, td: 0, next: null, vmax: 6.5, brk: 0, ok: false, lv: null, from: null, k: 'car_x' }); c.wahl = (q) => (F.t > 45 ? zurueck(q) : pick(Object.values(q.e.b.arms).filter((m) => m.b !== q.e.a))); c.next = c.wahl(c); c.hook = (q) => { if (F.t < 45 || q.T || q.e !== A.e || q.d > A.dE + 0.3) return 99; return Math.max(0, A.dE - q.d); }; A.e.cars.push(c); CITY.cars.push(c); CITY.jagd = CITY.jagd.filter((q) => q !== c); F.ph = 'stadt'; } } }
    else if (F.ph === 'stadt') { if (F.t > 45 && !c.T && c.e === A.e && Math.abs(c.d - A.dE) < 0.2 && c.v < 0.4) { c.e.cars = c.e.cars.filter((q) => q !== c); CITY.cars = CITY.cars.filter((q) => q !== c); for (const n of CITY.net.nodes) n.res = n.res.filter((r) => r.c !== c); c.hook = c.wahl = null; c.e = null; c.s = 0; c.sei = 0; CITY.jagd.push(c); F.ph = 'rein'; } }
    else if (F.ph === 'rein' && fahr(A.rein, 3.4, A.rein.len)) { c.v = 0; A.fahrt = null; c.leer = true; c.x = A.x; c.z = A.z; }
  }

  // ---------- Orte finden und Stadt schmücken (läuft beim Bauen der Stadt) ----------
  const VOR = /^(weg|cloud|flower)/;
  function bau(K) {   // K: { place, placeFree, sides, doorsU, gy, Z, at }
    const { sides, gy, Z } = K, dikt = Q().dikt; orte = { gasse: [], dach: [], wand: [] }; CITY.loch = []; CITY.sucher = []; CITY.plakate = [];
    const leer = (px, pz, m = 0.42) => !CITY.foot.some((g) => !VOR.test(g.k) && px > g.x0 - m && px < g.x1 + m && pz > g.z0 - m && pz < g.z1 + m && g.y0 < gy + 2) && !CITY.net.road(px, pz);
    const strecke = (a, b) => { for (let t = 0, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4); t <= n; t++) if (!leer(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n)) return false; return true; };
    if (Q().st !== 'warten') {
      sides.forEach((sd, si) => { let lauf = []; const zu = () => { if (lauf.length) { const u = lauf[Math.floor(lauf.length / 2)], P = (d) => sd.pos(u, d); orte.gasse.push({ si, u, loch: P(27.6), mitte: P(22.5), ecke: P(18.6), yaw: Math.atan2(P(18)[0] - P(19)[0], P(18)[1] - P(19)[1]), seite: Math.random() < 0.5 ? 1 : -1 }); } lauf = []; }; for (let u = 1; u < sd.len; u += 0.25) { if (strecke(sd.pos(u, 18.2), sd.pos(u, 28))) lauf.push(u); else zu(); } zu(); });
      for (const b of CITY.bau) { const d = CITY.idx[b.k].dach; if (!d) continue; const c = Math.cos(b.yaw), s = Math.sin(b.yaw), w = (lx, lz) => [b.x + lx * c + lz * s, b.z - lx * s + lz * c], u = w(d[0], d[3] - 0.7); if (leer(...u, 0.35)) orte.dach.push({ k: b.k, yaw: b.yaw, y: d[1], unten: u, rand: w(d[0], d[3] + 0.7), platz: w(d[0], d[2] - 0.95) }); }
      sides.forEach((sd, si) => { const l = orte.gasse.filter((g) => g.si === si); for (let i = 0; i + 1 < l.length; i++) for (const d of [28.3, 28.8, 29.4]) { const n = Math.ceil(Math.abs(l[i + 1].u - l[i].u) / 2.2), P = Array.from({ length: n + 1 }, (_, k) => sd.pos(l[i].u + (l[i + 1].u - l[i].u) * k / n, d)); if (n < 3 || !P.every((q, k) => !k || strecke(P[k - 1], q))) continue; orte.wand.push({ a: P[0], b: P[n], pts: P, yaw: l[i].yaw + Math.PI }); break; } });
      const loch = (q) => CITY.loch.find((l) => Math.hypot(l[0] - q[0], l[1] - q[1]) < 1.6) || (CITY.loch.push(q), q);   // nie zwei Deckel übereinander
      for (const d of orte.dach) loch(d.unten); for (const g of orte.gasse) g.loch = loch(g.loch); for (const w of orte.wand) { w.a = loch(w.a); w.b = loch(w.b); }
      autoBau();   // 5.2: die Verstecke sind unsichtbar, der Deckel erscheint nur, wenn Mister X ihn gerade benutzt
    } else auto = null;
    if (!dikt) return;
    let bn = 0; for (const b of CITY.bau) { const f0 = CITY.idx[b.k].ban, amt = b.k === 'b_fin' || b.k === 'b_bau'; if (!f0 || (!amt && ++bn % 3 !== 1)) continue; const art = f0[3] !== 'g' ? 'fahne_klein' : b.k === 'b_bau' ? 'fahne_bau' : amt ? 'fahne_gross' : ['fahne_lang', 'fahne_rot', 'fahne_gross'][Math.floor(bn / 3) % 3];   // nicht an jedem Haus, und nebeneinander nie derselbe Entwurf
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw), z = f0[2]; K.place(art, b.x + f0[0] * c + z * s, gy + f0[1], b.z - f0[0] * s + z * c, b.yaw); }
    const an = (k, si, f, d, turn = Math.PI) => { const sd = sides[si]; for (let q = 0; q < 26; q++) { const u = sd.len * f + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * 0.9; if (u < 1 || u > sd.len - 1 || K.doorsU[si].some(([v]) => Math.abs(v - u) < 2.2)) continue; const [px, pz] = sd.pos(u, d); if (K.placeFree(k, px, gy + (d < 15.5 ? 0.1 : 0), pz, sd.yaw + turn)) return [px, pz, sd.yaw + turn]; } return null; };
    const nP = MOBILE ? 10 : 20; for (let k = 0; k < nP; k++) { const pk = 'abcdefghij'[(Math.floor(k / 4) + (k % 4) * 5 + (k % 4 > 1 ? 2 : 0)) % 10], q = an('plakat_' + pk, k % 4, ((Math.floor(k / 4) + 0.5) / Math.ceil(nP / 4) + (k % 4) * 0.05) % 1, 16.4, 0); if (q) CITY.plakate.push([q[0], q[1], q[2], pk]); }
    CITY.foot.filter((f) => f.k === 'lamp').forEach((f, k) => { if (k % (MOBILE ? 6 : 5)) return; const lx = (f.x0 + f.x1) / 2, lz = (f.z0 + f.z1) / 2; K.place(k % 2 ? 'mast_b' : 'mast_a', lx, gy, lz, lz > 0 && lz < X.size()[1] ? 0 : Math.PI / 2); });   // Schilder an den Laternen
    for (const [si, f] of [[0, 0.06], [1, 0.94], [2, 0.9], [3, 0.1]]) { an('wachhaus', si, f, 14.7, 0); an('sperre', si, f + (f < 0.5 ? 0.06 : -0.06), 14.6, 0); an('igel', si, f + (f < 0.5 ? 0.17 : -0.17), 14.75, 0.6); an('funkmast', si, f < 0.5 ? 0.42 : 0.58, 14.8, 0); const q = dikt > 1 && an('scheinwerfer', si, f + (f < 0.5 ? 0.12 : -0.12), 14.8, Math.PI); if (q) CITY.sucher.push({ x: q[0], z: q[1], yaw: sides[si].yaw, ph: si * 1.7 }); }
  }
  function start() {   // nach jedem Stadtbau: Figuren aufstellen
    trupps = []; echo = []; spion = null; if (jagd) { jagd = null; CITY.net.alarm = false; } CITY.jagd = auto ? [auto.c] : []; const q = Q();
    if (q.st !== 'warten') spion = W0().actor({ ...X.MRXK, role: 'spion', act: 'x', plat: true, sp: 1.2 }, leben);
    if (!q.dikt) return; const block = (i) => 1000 + i, T1 = MOBILE ? [['greif', 3, 12.5], ['fin', 3, 12.5], ['bau', 2, 12.5], ['pol', 2, 12.5]] : [['greif', 4, 12.5], ['fin', 3, 12.5], ['bau', 3, 12.5], ['pol', 2, 12.5], ['fin', 3, block(5)], ['bau', 2, block(1)], ['pol', 2, block(4)]], T2 = MOBILE ? [['fin', 2, 12.5]] : [['greif', 4, block(2)], ['fin', 3, 12.5], ['bau', 3, block(7)], ['fin', 2, block(3)]];
    [...T1, ...(q.dikt > 1 ? T2 : [])].forEach(([a, n, o], i) => { if (ringLen(o)) trupp(a, n, o, i); });
  }
  function sim(dt) {
    opferSim(dt); truppSim(dt); volkSim(dt); spionSim(dt); jagdSim(dt); autoSim(dt); checkT += dt;
    if (Q().dikt > 1 && checkT > 1.5) { checkT = 0; if (nacht()) { const l = CITY.peds.filter((p, i) => i % 3 && !p.nacht), p = l.length && pick(l); if (p && X.life.heim(p, (1.04 - X.DS().p) * TAG + rnd(0, 50))) { p.nacht = true; if (Math.random() < 0.3) say(p, pick(T.aus), 0, 2.4); } } else for (const p of CITY.peds) p.nacht = false; }
  }
  // Karte im Shop unter „Aufgaben“
  function karte() {
    const q = Q(), P = play(); if (q.st === 'warten' || (q.st === 'forderung' && !q.box)) return null;
    const tage = Math.max(0, (q.t - P) / TAG), bald = tage > 0.05 ? $t`in etwa ${tage < 1 ? $t('einem Tag') : $t`${Math.ceil(tage)} Tagen`} (Spielzeit)` : $t('jeden Moment');
    const txt = { gemahnt: $t('Das Finanzamt wollte 999.999.000 € von dir. Du hast abgelehnt. Seitdem stehen überall Truppen.'), frage: $t('Mister X möchte mit dir reden.'), plan: $t`Mister X hat einen Plan. Er meldet sich ${bald}.`, jagd: $t('Etwas passiert vor deinem Laden.'), ruhig: $t('Etwas passiert vor deinem Laden.'), diktatur: $t`Das Finanzamt kontrolliert die Stadt. Mister X ist untergetaucht. Vielleicht siehst du ihn irgendwo.`, weihe: $t('Mister X ist zurück und will dich einweihen.'), bedenk: $t`Du hast abgelehnt. Mister X fragt noch einmal, ${bald}.`, nochmal: $t('Mister X fragt noch einmal, ob du hilfst.'), widerstand: $t('Du gehörst zum Widerstand. Entdeckst du Mister X in der Stadt, tipp ihn an: Einmal am Tag hat er etwas für dich.') }[q.st];
    return { txt, dikt: q.dikt, gesehen: q.gesehen, drin: q.st === 'widerstand' };
  }
  return { draw, stat, scenes, answer, last, tick, bau, start, sim, karte, antippen, jagdStart: () => { setz('jagd'); jagdStart(); }, machtwechsel, get jagd() { return jagd; }, get trupps() { return trupps; }, get spion() { return spion; }, get orte() { return orte; }, get auto() { return auto; }, whoOf: (id) => (id.startsWith('st_fin') ? 'fin' : 'x') };
}
