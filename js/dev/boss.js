// Dev-Schule: Bosskampf am Ende jedes Kapitels. Richtige Antworten machen Schaden, falsche kosten ein Herz.
// Hier stehen Namen, Auswahl der Aufgaben und die Arena; die Runde selbst läuft in schule.js.
import { h, icon } from '../ui.js';
import { bossBild, zeigeBild } from './pixel.js';
import { ton } from './studiolauf.js';
import * as S from './stand.js';
import * as V from './varianten.js';
export const BOSSE = [['Semikolon-Fresser', 'Ich nasche an jeder Zeile ein kleines Stück weg!'], ['Kommaschreck', 'Alles hinter dem Komma gehört mir!'], ['Tipp-Kobold', 'Du willst eine Zahl? Hier hast du Buchstabensuppe!'], ['Ja-Nein-Troll', 'Wahr oder falsch? Ich verdrehe alles!'], ['Schleifen-Schlinger', 'Noch eine Runde! Und noch eine! Und noch eine!'], ['Index-Krake', 'Greif ruhig daneben, ich habe acht Arme!'], ['Methoden-Mampfer', 'Deine Rückgabewerte schmecken mir am besten!'], ['Buchstaben-Beißer', 'Ich zerlege jeden Text in Krümel!'], ['Klassen-Klops', 'Du hast mich nicht mit new gemacht. Ich war schon immer da!'], ['Erb-Schleicher', 'Ich habe das Schlimmste von allen Eltern geerbt!'], ['Null-Gespenst', 'Huuu! Hinter mir ist einfach nichts!'],
  ['Absturz-Drache', 'Gleich fliegt dir alles um die Ohren!'], ['Lambda-Lurch', 'Meine Pfeile treffen immer!'], ['Warte-Wurm', 'Ich habe Zeit. Hast du auch welche?'], ['Knobel-Koloss', 'Such mich doch! Aber bitte langsam!'], ['Daten-Dieb', 'Alles, was du speicherst, gehört mir!'], ['Chaos-Koder', 'Ordnung? Hier heißt alles x1, x2 und x3!'], ['Bild-Zerhacker', 'Bei mir ruckelt sogar der Stillstand!'], ['Der letzte Fehler', 'Ich bin der eine Bug, den alle übersehen haben.'],
  ['Syntax-Sphinx', 'Kennst du wirklich jedes Wort dieser Sprache?'], ['Spaghetti-Fürst', 'Bei mir hängt alles an allem!'], ['Pixel-Panzer', 'Bild für Bild rolle ich näher!'], ['Speicher-Sumpf', 'Was ich einmal habe, gebe ich nie wieder her!'], ['Byte-Bestie', 'Ich spreche nur IL. Und du?'], ['Graphen-Golem', 'Du findest den Weg an mir vorbei? Niemals!'], ['Null-Eins-Zyklop', '01001110 01100101 01101001 01101110!'], ['Ruckel-Riese', 'Mehr als 5 Bilder pro Sekunde bekommst du nicht!'],
  ['Deadlock-Hydra', 'Mein linker Kopf wartet auf meinen rechten!'], ['Merge-Monster', 'Konflikt! Konflikt! Überall Konflikt!'], ['Tabellen-Titan', 'Ohne Schlüssel kommst du hier nicht rein!'], ['Paket-Pirat', 'Deine Pakete kommen heute leider nicht an!'], ['Der Architekt', 'Zeig mir, dass du alles zusammensetzen kannst.']];
export const LEBEN = 3;
export const schaden = (q) => (q.a === 'code' || q.a === 'detektiv' ? 3 : q.a === 'puzzle' || q.a === 'werte' ? 2 : 1);
// Aufgaben für den Kampf gegen Boss n: aus dem Kapitel, zuerst die Schwächen des Lernenden. Gibt [{ q, id }] zurück.
export function aufgaben(st, kurs, n, schwach, zufall = Math.random) {
  const ls = kurs.kapitel[n].l, ids = new Set(ls.map((l) => l.id)), nur = { kapitel: [kurs.kapitel[n]] }, v = (typ, z) => V.runde(st, nur, typ, ids, z, schwach, zufall).filter((q) => ids.has(q.lek)).map((q) => ({ q, id: q.lek }));
  const alle = ls.filter((l) => !S.istProjekt(l.id)).map((l) => l.id).sort(() => zufall() - 0.5), schnell = S.waehle(st, kurs, alle, 14, zufall).sort((a, b) => schwach.includes(b.w[0]) - schwach.includes(a.w[0])).map((q) => ({ q, id: S.lekVon(q.id) }));
  const det = v('detektiv', 3), puz = v('puzzle', 3), wer = v('werte', 1), out = [], nimm = (l, k = 1) => { for (let i = 0; i < k; i++) if (l.length) out.push(l.shift()); };
  nimm(schnell, 2); nimm(puz); nimm(schnell); nimm(det); nimm(wer); nimm(schnell); nimm(puz); nimm(det); nimm(schnell, 2); nimm(puz); nimm(det); nimm(schnell, 8);
  return out;
}
export function arena(n) {
  const [name, spruch] = BOSSE[n % BOSSE.length], voll = 12; let hp = voll, herzen = LEBEN;
  const bild = zeigeBild(bossBild(n), 84), rede = h('p.bosprich', { text: spruch }), kraft = h('i'), herz = h('span.boherz'), el = h('div.boarena', null, h('div.bofigur', null, bild), h('div.bodaten', null, h('b', { text: name }), h('div.bokraft', { role: 'meter', 'aria-label': `Kraft von ${name}`, 'aria-valuemin': '0', 'aria-valuemax': String(voll) }, kraft), rede), herz);
  const zeig = () => { kraft.style.width = Math.max(0, (hp / voll) * 100) + '%'; kraft.parentNode.setAttribute('aria-valuenow', String(Math.max(0, hp))); herz.replaceChildren(...Array.from({ length: LEBEN }, (_, i) => h('i' + (i < herzen ? '.an' : ''), null, icon('heart')))); herz.setAttribute('aria-label', `${herzen} von ${LEBEN} Herzen`); }; zeig();
  const zuck = (k) => { bild.parentNode.classList.remove('treffer', 'angriff'); void bild.offsetWidth; bild.parentNode.classList.add(k); };
  const AU = ['Autsch!', 'He, das war meine beste Stelle!', 'Das hast du gelernt?!', 'Nicht schon wieder!'], HA = ['Haha! Daneben!', 'Lecker, ein Fehler!', 'Damit habe ich gerechnet!'];
  return { el, name, get besiegt() { return hp <= 0; }, get verloren() { return herzen <= 0; }, get hp() { return hp; }, get herzen() { return herzen; },
    treffer(s) { hp -= s; rede.textContent = hp <= 0 ? 'Neeein! Ich komme … nie wieder!' : AU[Math.floor(Math.random() * AU.length)]; ton(hp <= 0 ? 'sieg' : 'bumm'); zuck('treffer'); if (hp <= 0) el.classList.add('weg'); zeig(); },
    angriff() { herzen--; rede.textContent = HA[Math.floor(Math.random() * HA.length)]; ton('treffer'); zuck('angriff'); zeig(); } };
}
