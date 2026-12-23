// Erzbomber – Kampagne „Operation Steuersturz“ (ab 6.18): acht Kapitel, eins je Mine.
// Ablauf je Kapitel: warten → auftakt (Gespräch) → mission (Bauwerk im Gelände sprengen) → ende (Gespräch) → Relikt → nächstes Kapitel.
// Zustand: S.kamp = { ch, ph, t, n, o, fl, rel }. Bauwerke liegen als echte Blöcke in der Welt (ids ab 41); was davon weg ist, steht in S.kamp.o.
// Kein Zeitdruck außerhalb von Kapitel 3, nichts sperrt das normale Spiel, kein Kapitel kann scheitern (nur neu aufgebaut werden).
export const KB = { STAHL: 41, AKTEN: 42, KERN: 43, ROT: 44, GITTER: 45, JOEL: 46, BLAU: 47, GRUEN: 48, GOLD: 49 };
const { STAHL, AKTEN, KERN, ROT, GITTER, JOEL, BLAU, GRUEN, GOLD } = KB;
export const KBLOCKS = [[STAHL, 'Panzerstahl', '#5b6676', 5, 0], [AKTEN, 'Aktenschrank', '#a8875a', 2.5, 0], [KERN, 'Kern', '#ffb52e', 5, 0.9], [ROT, 'Feuersiegel', '#ff4a3c', 5, 0.8],
  [GITTER, 'Gitter', '#3c4452', 3, 0], [JOEL, 'Joel', '#2f8a42', 9, 0.25], [BLAU, 'Eissiegel', '#5ac8ff', 5, 0.8], [GRUEN, 'Grassiegel', '#4fd672', 5, 0.8], [GOLD, 'Goldsiegel', '#ffd84a', 5, 0.9]];
export const KTEX = { 41: 3, 42: 5, 43: 7, 44: 7, 45: 3, 46: 6, 47: 7, 48: 7, 49: 7 };
const HART = new Set([KERN, ROT, BLAU, GRUEN, GOLD]);   // Blöcke, die für ein Ziel zählen

export const KAPITEL = [
  { n: 'Die Box', ic: 'box', mis: 'Stahlkammer', ziel: 'Sprenge die Stahlkammer auf', d: 'Ein Fremder im schwarzen Anzug lässt eine Box bei dir. Unter deiner Wiese liegt etwas, das dazugehört.', rel: ['Rostiger Schlüssel', 'Schatztruhen bringen 50 % mehr Münzen.'] },
  { n: 'Das Archiv im Sand', ic: 'find', mis: 'Aktenschrank', ziel: 'Finde die Aktenschränke', d: 'Auf der Akte aus der Kammer steht dein Name. Die fehlende Seite liegt irgendwo unter den Dünen.', rel: ['Geheimakte', 'Alle Erze bringen 5 % mehr Münzen.'] },
  { n: 'Funkstille', ic: 'radar', mis: 'Sender', ziel: 'Sprenge alle Sender', d: 'Das Finanzamt besetzt die Stadt und spricht sich über Funk ab. Drei Sender halten sich gegenseitig am Leben.', rel: ['Abgehörtes Funkgerät', 'Alle Bomben laden 5 % schneller nach.'] },
  { n: 'Die Maschine', ic: 'wrench', mis: 'Maschinenkern', ziel: 'Zerstöre die Kerne der Grabmaschine', d: 'Im Glutkrater gräbt sich eine Maschine nach unten. Sie repariert sich selbst. Zögern hilft ihr.', rel: ['Panzerplatte', 'Alle Bomben machen 10 % mehr Schaden.'] },
  { n: 'Der Zwerg ist weg', ic: 'user', mis: 'Käfig', ziel: 'Befreie Joel aus dem Käfig', d: 'Joel wurde verhaftet. Er sitzt tief in der Kristallmine. Sprenge das Gitter weg, aber triff möglichst nicht ihn.', rel: ['Joels Hammer', 'Alle Bomben laden 10 % schneller nach.'] },
  { n: 'Wer hört da mit?', ic: 'snd', mis: 'Wanze', ziel: 'Finde die Wanzen', d: 'Das Finanzamt weiß alles, bevor es passiert. In der Pilzgrotte sind Wanzen versteckt. Und jemand hat sie hingebracht.', rel: ['Klöppels Helm', 'Dein Rucksack fasst 20 % mehr.'] },
  { n: 'Tresor Null', ic: 'lock', mis: 'Siegel', ziel: 'Sprenge die Siegel in der richtigen Reihenfolge', d: 'Vier Siegel halten Tresor Null verschlossen. Wer sie falsch öffnet, fängt von vorne an.', rel: ['Siegelring', '5 % mehr Chance auf doppeltes Erz.'] },
  { n: 'Steuersturz', ic: 'bolt', mis: 'Pressenteil', ziel: 'Zerstöre die Stempelpresse', d: 'Im Drachenschlund steht die Stempelpresse. Was sie stempelt, gehört dem Finanzamt. Für immer.', rel: ['Der letzte Stempel', 'Deine Entscheidung am Ende gilt für immer.'] },
];
export const KAMP0 = () => ({ ch: 0, ph: 'warten', t: 0, n: 0, o: null, fl: {}, rel: 0 });
const ORDNUNG = [2, 0, 1, 3];   // Kapitel 7: Siegel-Nummern in richtiger Reihenfolge (0 Feuer, 1 Eis, 2 Gras, 3 Gold)

// ---------- Baupläne: Liste [dx, dy, dz, Block]; Block 0 = Hohlraum ----------
function quader(a, b, c, f) { const L = []; for (let y = 0; y < b; y++) for (let z = 0; z < c; z++) for (let x = 0; x < a; x++) { const t = f(x, y, z); if (t !== null) L.push([x - (a >> 1), y, z - (c >> 1), t]); } return L; }
const rand = (v, n) => v === 0 || v === n - 1;
const PLAN = {
  kammer: () => quader(7, 6, 7, (x, y, z) => (rand(x, 7) || rand(z, 7) || rand(y, 6) ? STAHL : y === 1 && x === 3 && z === 3 ? KERN : 0)),
  archiv: () => quader(7, 4, 5, (x, y, z) => (y === 3 || rand(x, 7) || rand(z, 5) ? (y === 0 ? STAHL : 0) : x % 2 === 0 ? AKTEN : x === 3 && z === 2 && y === 1 ? KERN : y === 0 ? STAHL : 0)),
  sender: () => [...quader(5, 1, 5, () => STAHL), ...quader(3, 8, 3, (x, y, z) => (x === 1 && z === 1 ? STAHL : y % 3 === 1 && (x === 1 || z === 1) ? STAHL : null)).map((q) => [q[0], q[1] + 1, q[2], q[3]]), ...quader(3, 2, 3, (x, y, z) => (y === 0 && (x === 1 || z === 1) ? KERN : y === 1 && x === 1 && z === 1 ? KERN : null)).map((q) => [q[0], q[1] + 9, q[2], q[3]])],
  bagger: () => quader(9, 7, 9, (x, y, z) => {
    const cx = Math.abs(x - 4), cz = Math.abs(z - 4); if (y === 0) return cx + cz < 2 ? STAHL : null; if (y === 1) return cx + cz < 4 ? STAHL : null; if (cx + cz > 6) return null;
    if (y >= 2 && y <= 4 && ((cx === 2 && cz === 0) || (cx === 0 && cz === 2)) && y === 3) return KERN; return y === 6 && cx > 1 && cz > 1 ? null : STAHL; }),
  kaefig: () => quader(7, 6, 7, (x, y, z) => { const e = rand(x, 7) + rand(z, 7); if (y === 0) return STAHL; if (y === 5) return (x + z) % 2 && !e ? 0 : GITTER; if (e) return e === 2 || (x + z) % 2 === 0 ? GITTER : 0; return x === 3 && z === 3 && y < 3 ? JOEL : 0; }),
  wanze: () => quader(3, 3, 3, (x, y, z) => (x === 1 && y === 1 && z === 1 ? KERN : (x === 1) + (y === 1) + (z === 1) === 2 ? STAHL : 0)),
  siegel: (c) => quader(5, 5, 5, (x, y, z) => { const n = rand(x, 5) + rand(y, 5) + rand(z, 5); return n >= 2 ? STAHL : n === 1 ? 0 : x === 2 && z === 2 ? c : (x === 2 || z === 2) && y === 2 ? c : 0; }),
  ecken: () => quader(11, 6, 11, (x, y, z) => { const a = x < 3 || x > 7, b = z < 3 || z > 7; if (y === 0) return STAHL; if (!a || !b) return x > 2 && x < 8 && z > 2 && z < 8 ? null : 0; const mx = x < 3 ? 1 : 9, mz = z < 3 ? 1 : 9; return x === mx && z === mz && y === 3 ? KERN : y === 5 && (x !== mx || z !== mz) ? 0 : STAHL; }),
  presse: () => quader(5, 8, 5, (x, y, z) => (y === 7 || y < 1 ? STAHL : rand(x, 5) && rand(z, 5) ? STAHL : rand(x, 5) || rand(z, 5) ? (y === 4 ? ROT : STAHL) : 0)),
  herz: () => quader(3, 3, 3, () => KERN).map((q) => [q[0], q[1] + 2, q[2], q[3]]),
};

// ---------- Gespräche ----------
const x = (t, o) => ({ who: 'x', t, ...o }), j = (t, o) => ({ who: 'joel', t, ...o }), p = (t, o) => ({ who: 'fin', t, ...o }), b = (t, o) => ({ who: 'bau', t, ...o }), du = (t) => ({ who: 'du', t }), note = (who, t) => ({ who, t, note: true });
const WIRT = { k0a: 'x', k0b: 'x', k0c: 'x', k0z: 'joel', k1a: 'joel', k1z: 'fin', k1n: 'fin', k1r: 'fin', k2a: 'x', k2z: 'bau', k2v: 'bau', k2m: 'bau', k3a: 'x', k3z: 'x', k4a: 'bau', k4z: 'joel', k5a: 'joel', k5z: 'joel', k5h: 'x', k5x: 'x', k5b: 'x', k6a: 'x', k6z: 'bau', k7a: 'x', k7z: 'fin', k7t: 'joel', k7m: 'joel' };
const text = (id, K) => ({
  k0a: () => [x('Guten Tag. Nicht umdrehen. Doch, Sie dürfen sich umdrehen.'), x('Ich suche jemanden, der gut im Sprengen ist und schlecht im Fragenstellen.'), x('Würden Sie diese Box für mich aufbewahren?', { ask: true, choices: [['„Na gut. Stell sie hin.“', 'ja'], ['„Was ist da drin?“', 'was']] })],
  k0b: () => [x('Ausgezeichnet. Sie sind genau der Richtige.'), ...auftragBox()],
  k0c: () => [x('Eine Frage. Das war schon eine zu viel. Ich lasse sie trotzdem hier.'), ...auftragBox()],
  k0z: () => [j('Boah, hat das geknallt! Bei mir ist der Eintopf vom Herd gefallen.'), j('Was hast du da? Einen Schlüssel?'), du('Der lag in der Kammer. Zusammen mit einer Akte.'), j('Zeig mal. Moment. Da steht dein Name drauf.'), j('Und das Datum ist dreißig Jahre alt.'), note('joel', 'In der Akte fehlt eine Seite. Am Rand steht: „Siehe Archiv, Sonnenwüste.“')],
  k1a: () => [j('Ich habe nicht geschlafen. Wegen der Akte. Und wegen dem Eintopf.'), j('Zwerge kennen jedes Loch. Unter den Dünen gibt es ein altes Archiv. Drei Räume voller Schränke.'), j('Genau weiß ich die Stellen nicht mehr. Aber ich zeichne dir Kreise in den Sand.'), note('joel', 'Drei leuchtende Kreise zeigen dir ungefähr, wo die Schränke liegen. Graben musst du selbst.')],
  k1z: () => [p('Pfennig, Finanzamt. Sie haben unser Archiv gesprengt.'), p('Darin lagen 400.000 Belege. Alphabetisch sortiert. Von mir.'), p('Das macht 999.999.000 Münzen. Bar, bitte.', { ask: true, choices: [['„Das bezahle ich nicht!“', 'nein'], ['„Geht das auch in Raten?“', 'raten']] })],
  k1n: () => [p('Interessant. Sehr interessant. Ich schreibe das auf. In Rot.'), ...pfennigGeht()],
  k1r: () => [p('Gern. Eine Münze am Tag. Dann sind Sie in 2,7 Millionen Jahren fertig.'), du('Dann bezahle ich gar nichts.'), ...pfennigGeht()],
  k2a: () => [x('Sie haben es bemerkt? Banner. Truppen. An jeder Ecke einer mit Stempel.'), x('Und das alles nur, weil Sie eine Seite Papier gefunden haben. Was steht darauf?'), du('Nur zwei Wörter: „Tresor Null“.'), x('Dann ist es wahr.', { }), x('Auf dem Frostgipfel stehen drei Sender. Damit sprechen sie sich ab. Fällt einer, bauen die anderen ihn wieder auf.'), x('Vom ersten Knall an haben Sie anderthalb Minuten für alle drei. Planen Sie gut.')],
  k2z: () => [b('Klöppel, Bauamt. Ich bin nicht hier. Sie haben mich nicht gesehen.'), b('Ich habe den letzten Funkspruch mitgeschrieben, bevor es still wurde.'), b('Die acht Minen sind keine Minen. Sie sind ein Schloss. Und tief unten liegt Tresor Null.'), b('Ich will da nicht mehr mitmachen. Glauben Sie mir?', { ask: true, choices: [['„Ja. Danke für den Mut.“', 'ja'], ['„Einer vom Amt? Niemals.“', 'nein']] })],
  k2v: () => [b('Oh. Das hat noch nie jemand zu mir gesagt. Ich habe Ihnen auch ein Formular mitgebracht. Zum Verbrennen.'), note('bau', 'Frau Klöppel schleicht hinaus und stößt dabei drei Dosen um.')],
  k2m: () => [b('Verständlich. Ich würde mir auch nicht glauben. Aber passen Sie auf Joel auf.'), note('bau', 'Frau Klöppel schleicht hinaus und stößt dabei drei Dosen um.')],
  k3a: () => [x('Schlechte Nachrichten. Sie warten nicht auf den Schlüssel. Sie graben einfach.'), x('Im Glutkrater steht eine Maschine. Sie frisst sich zu Tresor Null hinunter.'), x('Und sie flickt sich selbst. Kleine Kratzer sind nach ein paar Sekunden weg. Sie müssen schneller sein als sie.'), note('x', 'Vier Kerne treiben die Maschine an. Sind alle zerstört, ist Schluss.')],
  k3z: () => [x('Man hat den Knall bis in die Innenstadt gehört. Großartige Arbeit.'), x('Ich muss Ihnen etwas sagen. Über die Box. Und über mich. Ich bin nicht nur …'), note('x', 'Draußen quietschen Reifen. Blaulicht flackert durch das Schaufenster.'), x('Mist! Sie haben uns gefunden! Ich lenke sie ab. Passen Sie auf die Box auf!')],
  k4a: () => [b(K.fl.kloe === 'ja' ? 'Sie haben mir vertraut. Jetzt müssen Sie mir noch einmal vertrauen.' : 'Ich weiß, Sie glauben mir nicht. Aber hören Sie zu.'), b('Sie haben Joel. Er wollte Mister X helfen und hat sich ihnen in den Weg gestellt. Mit einer Bratpfanne.'), b('Er sitzt in einem Käfig in der Kristalltiefe. Ich habe den Bauplan. Ich habe ihn ja genehmigt.'), b('Das Gitter ist dünn. Aber bitte: Zielen Sie nicht auf den Zwerg.')],
  k4z: () => [...(K.fl.aua ? [j(`Freiheit! Und ${K.fl.aua === 1 ? 'eine Beule' : 'mehrere Beulen'}. Von dir! Ich zähle mit!`)] : [j('Freiheit! Und nicht mal ein Bart-Haar verbrannt. Du bist ein Künstler!')]), j('Hör zu. Da unten hat Pfennig telefoniert. Er dachte, ich schlafe. Ich schnarche immer so.'), j('Er hat über Mister X geredet. Weißt du, wie er ihn genannt hat?'), j('„Mein kleiner Bruder.“'), note('joel', 'Eine Weile sagt niemand etwas.')],
  k5a: () => [j('Die wussten, wo ich bin. Die wussten, wann du sprengst. Die hören mit!'), j('In der Pilzgrotte piept es. Pilze piepen nicht. Ich habe nachgefragt.'), j('Such die Wanzen. Mein Peilgerät zeigt dir, wie weit die nächste weg ist. Und schau sie dir genau an!')],
  k5z: () => [j('Fünf Wanzen. Und jetzt? Wer hat uns abgehört?'), j('Denk an die Spuren: ein graues Haar, der Geruch von Zimmer 3, schwarzer Filz, eine Geburtstagskarte.'), j('Was meinst du?', { ask: true, choices: [['„Mister X verrät uns.“', 'x'], ['„Es war Frau Klöppel.“', 'bau'], ['„Der Hut! Jemand hat den Hut verwanzt.“', 'hut']] })],
  k5h: () => [x('Mein Hut?! Den hat mir mein Bruder zum Geburtstag geschenkt. Oh.'), x('Sie haben es herausgefunden, bevor ich es konnte. Alle Achtung.'), ...xaver()],
  k5x: () => [x('Ich? Sie verraten? Fassen Sie mal unter meine Hutkrempe.'), note('x', 'Im schwarzen Filz steckt ein winziges Mikrofon.'), x('Ein Geburtstagsgeschenk von meinem Bruder. Ich bin ein Trottel. Aber kein Verräter.'), ...xaver()],
  k5b: () => [x('Klöppel? Die Frau stolpert über ihre eigenen Schuhe. Nein. Schauen Sie mal hier, unter meinem Hut.'), note('x', 'Im schwarzen Filz steckt ein winziges Mikrofon.'), x('Ein Geburtstagsgeschenk von meinem Bruder.'), ...xaver()],
  k6a: () => [x('Vor dreißig Jahren haben drei Leute Tresor Null gebaut. Mein Bruder. Ich. Und jemand, der so hieß wie Sie.'), du('Mein Großvater.'), x('Er war der Beste. Er hat das Schloss gebaut, damit niemand den Tresor missbraucht. Auch wir nicht.'), x('Vier Siegel im Meteoritenfeld. Und ein Spruch, den er immer gesagt hat:'), x('„Erst wächst das Gras. Dann kommt das Feuer. Dann kommt das Eis. Und Gold gibt es immer zum Schluss.“'), note('x', 'Der Spruch steht auch auf deiner Story-Seite.')],
  k6z: () => [b('Die Tür ist offen! Ich habe reingeschaut! Entschuldigung, ich konnte nicht warten!'), b('Der Tresor ist leer. Komplett. Da liegt nur ein Zettel vom Drucker.'), b('„Umzug abgeschlossen. Stempelpresse läuft ab Mitternacht. Standort: Drachenschlund.“'), du('Er hatte den Tresor die ganze Zeit schon offen.'), b('Ja. Er wollte nur, dass Sie beschäftigt sind. Es tut mir so leid.')],
  k7a: () => [x('Das ist es also. Die Presse meines Bruders. Alles, was sie stempelt, gehört dem Finanzamt.'), x('Die Häuser. Die Minen. Ihr Laden. Sogar der Döner.'), x('Erst die vier Ecken. Dann der Panzer in der Mitte. Dann das Herz. Und sie wird sich wehren.'), x('Ich habe Ihnen eine Box gegeben und keine Fragen erlaubt. Das war falsch. Danke, dass Sie trotzdem hier sind.')],
  k7z: () => [p('Kaputt. Alles kaputt. Dreißig Jahre Arbeit.'), p('Ich wollte doch nur, dass einmal alles seine Ordnung hat.'), x('Ordnung, Bruder. Nicht Angst. Das hast du verwechselt.'), p('… Kommst du am Sonntag zum Essen, Xaver?'), x('Nur ohne Hut.'), note('fin', 'Im Schutt der Presse liegt das ganze Gold der Stadt. Alle schauen dich an.'), p('Es liegt bei Ihnen. Was passiert damit?', { ask: true, choices: [['An die Stadt verteilen', 'teilen'], ['Als Finderlohn behalten', 'behalten']] })],
  k7t: () => [j('Du hast es ihnen einfach zurückgegeben. Die ganze Stadt redet davon. Jeder will jetzt bei dir einkaufen und verkaufen.'), ...box2()],
  k7m: () => [j('Na ja. Verdient hast du es. Aber den Döner bezahlst ab jetzt du.'), ...box2()],
}[id] || (() => []))();
const auftragBox = () => [x('Unter Ihrer Wiese liegt eine Stahlkammer. Etwas darin gehört zu dieser Box.'), x('Sprengen Sie sie auf. Ich melde mich.'), note('x', 'Mister X stellt die Box ins Schaufenster und geht. Ein Lichtstrahl zeigt dir, wo die Kammer liegt.')];
const pfennigGeht = () => [p('Es ändert sich gerade einiges in dieser Stadt.'), note('fin', 'Herr Pfennig klappt seinen Koffer zu und geht. Es wurde nichts abgezogen.')];
const xaver = () => [x('Dann wissen Sie es jetzt auch. Mein Name ist Xaver. Xaver Pfennig.')];
const box2 = () => [j('Und die Box? Machen wir sie jetzt auf?'), note('joel', 'Der rostige Schlüssel passt. In der Box liegt nur ein Zettel, in der Schrift deines Großvaters:'), note('joel', '„Wenn alles gesprengt ist, fang von vorne an. Beim zweiten Mal weißt du, wie es geht.“'), j('Der war genau wie du.')];
const ENDE_ID = ['k0z', 'k1z', 'k2z', 'k3z', 'k4z', 'k5z', 'k6z', 'k7z'];
const WEITER = new Set(['k0a', 'k1z', 'k2z', 'k5z', 'k7z']);   // danach folgt noch ein Gespräch
const SPUR = ['An der Wanze klebt ein Haar. Es ist grau.', 'Die hier riecht nach kaltem Kaffee. Wie Zimmer 3.', 'Schwarzer Filz. Wie von einem Hut.', 'Auf der steht: „Alles Gute zum Geburtstag“.', 'Die letzte! Und sie ist noch warm.'];

// X: Zugriff aufs Spiel (siehe erzbomber.js)
export function createKampagne(X) {
  const { S, MINES } = X, Q = () => S.kamp, play = () => S.st.play || 0;
  let Z = null, timer = 0, regen = 0, stempel = 0, peil = 0, autsch = 0, fz = 0;   // Z = Bauwerke in der aktuellen Mine: [{ k, x, y, z, cells, ziel, fertig }]
  const kap = () => KAPITEL[Q().ch] || null, da = () => !!kap() && S.mine === Q().ch, offen = () => S.unl.includes(Q().ch);

  // ---------- Bauwerke setzen ----------
  function entwurf(ch) {   // was wo steht: [Plan, Stelle 0..1, Stelle 0..1, Tiefe (Blöcke unter der Oberfläche, <0 = obendrauf), Argument]
    if (ch === 0) return [['kammer', 0.5, 0.42, 5]];
    if (ch === 1) return [['archiv', 0.26, 0.3, 7], ['archiv', 0.72, 0.38, 11], ['archiv', 0.46, 0.75, 9]];
    if (ch === 2) return [['sender', 0.24, 0.26, -1], ['sender', 0.76, 0.34, -1], ['sender', 0.48, 0.78, -1]];
    if (ch === 3) return [['bagger', 0.5, 0.5, 9]];
    if (ch === 4) return [['kaefig', 0.42, 0.58, 12]];
    if (ch === 5) return [['wanze', 0.2, 0.25, 5], ['wanze', 0.8, 0.22, 12], ['wanze', 0.5, 0.5, 18], ['wanze', 0.24, 0.78, 9], ['wanze', 0.78, 0.75, 7]];
    if (ch === 6) return [['siegel', 0.24, 0.24, 8, ROT], ['siegel', 0.76, 0.28, 8, BLAU], ['siegel', 0.26, 0.76, 8, GRUEN], ['siegel', 0.74, 0.74, 8, GOLD]];
    return [['ecken', 0.5, 0.5, 8], ['presse', 0.5, 0.5, 8], ['herz', 0.5, 0.5, 8]];
  }
  const boss = () => Q().ch === 7;
  function neuPlan(seed) {
    const W = X.W(), alt = Q().o, teile = entwurf(Q().ch).map(([k, fx, fz2, tief, arg], i) => {
      const x0 = Math.round(W * fx), z0 = Math.round(W * fz2); let y;
      if (tief < 0) { y = 99; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) y = Math.min(y, X.surf(x0 + a, z0 + c)); y += 1; } else y = Math.max(3, X.surf(x0, z0) - tief - 6);
      return { k, x: x0, y, z: z0, arg, ok: !!(alt && alt.m === Q().ch && alt.p[i] && alt.p[i].ok), weg: '' }; });
    Q().o = { m: Q().ch, seed, p: teile };
  }
  const zellen = (t) => PLAN[t.k](t.arg).map(([a, q, c, b0]) => ({ i: X.idx(t.x + a, t.y + q, t.z + c), t: b0, x: t.x + a, y: t.y + q, z: t.z + c })).filter((c) => X.inb(c.x, c.y, c.z) && c.y > 1);
  const aktivTeil = (i) => !boss() || Q().o.p.slice(0, i).every((q) => q.ok);   // Endgegner: ein Abschnitt nach dem anderen
  function laden() {   // beim Laden einer Mine, bevor die Blockhärten gesetzt werden
    Z = null; timer = 0; if (!da() || Q().ph !== 'mission') return;
    const seed = S.mines[S.mine].seed; if (!Q().o || Q().o.m !== Q().ch || Q().o.seed !== seed) neuPlan(seed);
    Z = Q().o.p.map((t, i) => teilSetzen(t, i));
  }
  function teilSetzen(t, i) {
    const cells = zellen(t), m = { t, i, cells, ziel: cells.filter((c) => HART.has(c.t)), gitter: cells.filter((c) => c.t === GITTER), da: false };
    if (!t.ok && aktivTeil(i)) hinstellen(m, t.weg);
    return m;
  }
  function hinstellen(m, weg) { m.da = true; const A = weg ? new Set(weg.split(',').map((q) => parseInt(q, 36))) : null; m.cells.forEach((c, n) => X.setze(c, A && A.has(n) ? 0 : c.t)); }
  function merken() { if (Z) for (const m of Z) if (m.da && !m.t.ok) m.t.weg = m.cells.map((c, n) => (c.t && X.T(c.i) !== c.t ? n.toString(36) : null)).filter((q) => q !== null).join(','); }
  function neu(m) { m.t.ok = false; m.t.weg = ''; hinstellen(m); X.funken(m.t.x + 0.5, m.t.y + 4, m.t.z + 0.5); }
  const rest = (m) => m.ziel.filter((c) => X.T(c.i) === c.t).length;

  // ---------- Ablauf ----------
  function phase(ph, sek = 0) { const q = Q(); q.ph = ph; q.t = play() + sek; X.save(); X.ui(); }
  const auftakt = () => `k${Q().ch}a`;
  function tick() {   // jede Sekunde
    const q = Q(); if (!kap()) return;
    if (q.ph === 'warten') { if (!offen() || play() < q.t || (q.ch === 0 && S.st.bombs < 8) || X.busy() || S.story.q.length || X.jagd()) return; phase('auftakt'); rufe(auftakt()); return; }
    if ((q.ph === 'auftakt' || q.ph === 'ende') && !S.story.q.length && !X.jagd() && !X.dialog()) rufe(q.sz || (q.ph === 'auftakt' ? auftakt() : ENDE_ID[q.ch]));   // Sicherung: verlorenes Gespräch neu einreihen
    if (q.ph === 'jagd' && !X.jagd()) { if (X.isle() || !X.stadt()) nachJagd(); else if (play() > q.t) { q.t = play() + 240; X.jagdStart(); } }
    if (q.ph === 'mission' && offen() && da() && !Z) { laden(); if (Z) X.neuZeichnen(); }
  }
  function rufe(id) { Q().sz = id; X.pend(id); X.save(); const w = WIRT[id]; X.arrive(w, () => X.notify(`Kapitel ${Q().ch + 1}: ${kap().n}`, `${X.name(w)} ist in deinem Laden.`, w)); }
  const scenes = (id) => text(id, Q());
  function answer(id, a) {
    const q = Q(); let nx = null;
    if (id === 'k0a') { S.story.box = true; nx = a === 'ja' ? 'k0b' : 'k0c'; } else if (id === 'k1z') nx = a === 'nein' ? 'k1n' : 'k1r';
    else if (id === 'k2z') { q.fl.kloe = a; nx = a === 'ja' ? 'k2v' : 'k2m'; } else if (id === 'k5z') { q.fl.tipp = a; nx = { x: 'k5x', bau: 'k5b', hut: 'k5h' }[a]; if (a === 'hut') { X.gift(); X.gift(); X.gift(); X.toast('Richtig kombiniert! Münzen als Dank.', 'trophy'); } }
    else if (id === 'k7z') { q.fl.ende = a; if (a === 'behalten') X.punkte(5); nx = a === 'teilen' ? 'k7t' : 'k7m'; }
    if (nx) q.sz = nx; X.save(); return nx;
  }
  function fertigGeredet(id) {   // ein Gespräch ist zu Ende
    const q = Q(); if (WEITER.has(id) || q.sz !== id) return; q.sz = null;
    if (q.ph === 'auftakt') { phase('mission'); if (da()) { laden(); X.neuZeichnen(); } X.kapitel(q.ch); return; }
    if (q.ph === 'ende') { if (q.ch === 3) { phase('jagd', 3); return; } abschluss(); }
  }
  function nachJagd() { if (Q().ph !== 'jagd') return; X.macht(2); abschluss(); }
  function abschluss() {
    const q = Q(), n = q.ch, k = kap(); if (q.ph === 'fertig') return;
    if (n === 1) X.macht(1); if (n === 7) { X.macht(0); S.story.box = false; }
    const lohn = Math.round(n ? MINES[n].cost * 0.08 : 150); X.geld(lohn); const g = X.gift(); q.rel = Math.max(q.rel, n + 1); q.o = null; Z = null; q.ch = n + 1;
    if (KAPITEL[q.ch]) phase('warten', 75); else phase('fertig'); X.relikt(n, k, lohn, g);
  }
  function geschafft() {
    const q = Q(); if (q.ph !== 'mission') return; Z = null; q.o = null; X.jubel(); X.toast(`${kap().ziel}: geschafft!`, 'ok'); phase('ende'); rufe(ENDE_ID[q.ch]);
  }
  // Ein Block der Kampagne wurde zerstört (aus removeBlock)
  function block() { fz = 1; }
  function pruefe() {
    if (!Z) return; const ch = Q().ch, P = Q().o.p;
    for (const m of Z) {
      if (m.t.ok || !m.da) continue;
      if (ch === 4 ? m.gitter.filter((c) => X.T(c.i) === GITTER).length > m.gitter.length * 0.4 : rest(m) > 0) continue;
      if (ch === 6 && ORDNUNG[P.filter((q) => q.ok).length] !== m.i) { X.toast('Falsche Reihenfolge! Die Siegel schließen sich wieder.', 'lock'); X.ton(false); for (const o of Z) neu(o); X.save(); return; }
      m.t.ok = true; const n = P.filter((q) => q.ok).length; Q().n = n; X.ton(true);
      if (n < P.length) {
        X.toast(`${kap().mis} ${n} von ${P.length}`, 'ok');
        if (ch === 2 && n === 1) { timer = 90; X.funk('x', 'Der erste ist weg! Anderthalb Minuten, los!'); }
        if (ch === 5) X.funk('joel', SPUR[n - 1]);
        if (ch === 1) X.funk('joel', n === 1 ? 'Nur Belege für Büroklammern. Weiter!' : 'Hier fehlt eine Schublade. Der letzte Raum muss es sein!');
        if (ch === 7) { hinstellen(Z[n]); X.neuZeichnen(); X.funk(n === 1 ? 'x' : 'fin', n === 1 ? 'Die Ecken sind weg! Jetzt der Panzer in der Mitte!' : 'NICHT DAS HERZ! Das ist handgemacht!'); }
      }
      X.save();
    }
    if (P.every((q) => q.ok)) geschafft(); else X.ui();
  }
  const naechstes = () => { if (!Z) return null; const c = X.blick(); let b2 = null, bd = 1e9; for (const m of Z) if (!m.t.ok && m.da) { const d = Math.hypot(m.t.x - c[0], m.t.z - c[2]); if (d < bd) { bd = d; b2 = m; } } return b2 && { m: b2, d: bd }; };
  function sim(dt) {   // jedes Bild
    if (autsch > 0) autsch -= dt; if (!Z) return;
    if (fz) { fz = 0; pruefe(); if (!Z) return; }
    const ch = Q().ch;
    if (ch === 2 && timer > 0) { timer -= dt; if (timer <= 0) { timer = 0; let n = 0; for (const m of Z) if (m.t.ok) { neu(m); n++; } if (n) { X.toast('Zu langsam! Die Sender wurden repariert.', 'radar'); X.ton(false); X.save(); X.ui(); } } }
    if (ch === 3 && (regen -= dt) <= 0) { regen = 2.2; const m = Z[0], L = m.cells.filter((c) => c.t === STAHL && !X.T(c.i)); if (rest(m)) for (let i = 0; i < Math.min(4, L.length); i++) { const c = L[(Math.random() * L.length) | 0]; X.setze(c, STAHL); X.funken(c.x + 0.5, c.y + 0.5, c.z + 0.5, 2); } }
    if (ch === 7 && (stempel -= dt) <= 0) { if (stempel < -50) stempel = 14; else { stempel = 16; X.stempel(); } }
    if (ch === 5 && (peil -= dt) <= 0) { const q = naechstes(); if (q) { peil = Math.max(0.35, Math.min(2.4, q.d / 14)); X.piep(q.d); X.ui(); } }
  }
  function aua() { if (Q().ch !== 4 || Q().ph !== 'mission' || autsch > 0) return; autsch = 1.5; Q().fl.aua = (Q().fl.aua || 0) + 1; X.funk('joel', ['Aua! Der Helm ist nur Deko!', 'He! Ich bin hier drin!', 'Das Gitter! Nicht mich!'][Q().fl.aua % 3]); }

  // ---------- Anzeige ----------
  function info() {   // kurzer Text fürs HUD und die Story-Seite
    const q = Q(), k = kap(); if (!k) return null; const ort = MINES[q.ch].n, kopf = `Kapitel ${q.ch + 1} · ${k.n}`;
    if (!offen()) return { kopf, t: `Schalte „${ort}“ frei`, art: 'mine' };
    if (q.ph === 'warten') return { kopf, t: q.ch === 0 ? 'Wirf ein paar Bomben. Bald kommt Besuch.' : 'Gleich geht es weiter …', art: 'warten' };
    if (q.ph === 'auftakt' || q.ph === 'ende') { const id = S.story.q[0] || q.sz; return { kopf, t: `${X.name(WIRT[id] || 'x')} wartet im Laden`, art: 'reden' }; }
    if (q.ph === 'jagd') return { kopf, t: 'Verfolgungsjagd!', art: 'warten' };
    if (S.mine !== q.ch) return { kopf, t: `Reise nach „${ort}“`, art: 'reise' };
    const P = q.o ? q.o.p : [], n = P.filter((o) => o.ok).length; let t = k.ziel + (P.length > 1 ? ` (${n}/${P.length})` : '');
    if (q.ch === 2 && timer > 0) t = `Noch ${Math.ceil(timer)} s für alle Sender (${n}/3)`;
    if (q.ch === 3 && Z) t += ` (${4 - rest(Z[0])}/4)`;
    if (q.ch === 5) { const o = naechstes(); if (o) t = `Peilgerät: nächste Wanze ${Math.round(o.d)} Blöcke, ${tiefe(o.m)} tief (${n}/5)`; }
    if (q.ch === 1) { const o = naechstes(); if (o) t += `, etwa ${tiefe(o.m)} tief`; }
    return { kopf, t, art: 'ziel' };
  }
  const tiefe = (m) => Math.max(1, X.surf(m.t.x, m.t.z) - m.t.y - 2);
  function hin() { const q = naechstes(); if (q) X.kamera(q.m.t.x + 0.5, q.m.t.y + 3, q.m.t.z + 0.5); }
  function draw(box, t) {   // Lichtstrahl bzw. Suchkreis über den Zielen, Joel im Käfig
    if (!Z) return; const ch = Q().ch;
    for (const m of Z) {
      if (m.t.ok || !m.da) continue; const px = m.t.x + 0.5, pz = m.t.z + 0.5;
      if (ch === 5) continue;
      if (ch === 1) { const cx = px + ((m.i * 5) % 7) - 3, cz = pz + ((m.i * 3) % 7) - 3; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283 + t * 0.15, gx = cx + Math.cos(a) * 8, gz = cz + Math.sin(a) * 8; box(gx, X.top(gx, gz) + 1.15, gz, 0.35, 0.16, 0.35, 1, 0.8, 0.35, 0.95, -a); } continue; }
      const y0 = Math.max(m.t.y + 6, X.top(px, pz) + 1), c = ch === 6 ? [[1, 0.35, 0.25], [0.4, 0.8, 1], [0.35, 0.9, 0.45], [1, 0.85, 0.3]][m.i] : ch === 4 ? [0.4, 0.9, 0.5] : [1, 0.75, 0.25];
      for (let i = 0; i < 7; i++) { const u = (i + t * 0.8) % 7; box(px, y0 + u * 1.7, pz, 0.34 - u * 0.03, 0.9, 0.34 - u * 0.03, ...c, 0.95, t); }
      box(px, y0 + 0.7 + Math.sin(t * 3) * 0.3, pz, 0.9, 0.9, 0.9, ...c, 1, t * 1.5);
      if (ch === 4) { const y = m.t.y + 3, w = Math.sin(t * 5) * 0.12; box(px, y + 0.3, pz, 0.75, 0.6, 0.7, 0.95, 0.75, 0.6, 0.1, 0); box(px, y + 0.1, pz, 0.8, 0.45, 0.78, 0.76, 0.44, 0.17, 0.05, 0); box(px, y + 0.85, pz, 0.6, 0.55, 0.6, 0.2, 0.55, 0.28, 0.1, 0); box(px + 0.62, y - 0.3 + w, pz, 0.25, 0.8, 0.25, 0.2, 0.55, 0.28, 0.1, 0); }
    }
  }
  return { tick, sim, laden, merken, scenes, answer, last: (id) => !WEITER.has(id), fertigGeredet, nachJagd, block, aua, info, hin, draw, naechstes, wirt: (id) => WIRT[id], pruefe,
    schummeln: () => { if (Q().ph !== 'mission') { X.toast('Gerade läuft kein Ziel. Führe erst das Gespräch.', 'help'); return; } if (Q().o) for (const t of Q().o.p) t.ok = true; geschafft(); },
    raus: () => { Z = null; timer = 0; }, get Z() { return Z; }, get timer() { return timer; }, set timer(v) { timer = v; } };
}
