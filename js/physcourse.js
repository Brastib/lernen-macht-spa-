// Physik-Kurs (Mittelstufe, etwa Klasse 8–10): Inhalt für den Kurs-Baukasten (js/course.js).
// Rechenaufgaben mit gen: jedes Mal neue Zahlen, Lösung exakt gerechnet. Einheit darf mit eingetippt werden.
import { openCourse } from './course.js';
import { rnd, pick, de } from './coursekit.js';

const T = (q, ans, w) => ({ t: 'type', q, ans: [String(ans)], w });

const UNITS = [
  { name: 'Bewegung und Kraft', short: 'Mechanik', color: '#3b6fd8', lessons: [
    { id: 'ph-v', t: 'Geschwindigkeit', learn: [
      '<b>Geschwindigkeit v = Weg s : Zeit t</b>. Einheiten: <b>m/s</b> oder <b>km/h</b>.',
      'Umrechnen: <b>1 m/s = 3,6 km/h</b>. Von m/s nach km/h: <b>· 3,6</b>. Zurück: <b>: 3,6</b>.',
      'Umgestellt: <b>s = v · t</b> und <b>t = s : v</b>. Merkhilfe: Dreieck mit s oben, v und t unten.'],
      qs: [
        { q: 'Wie rechnet man die Geschwindigkeit?', a: ['v = s : t', 'v = s · t', 'v = t : s'], w: 'Weg durch Zeit.' },
        { q: '10 m/s sind wie viel km/h?', a: ['36 km/h', '3,6 km/h', '100 km/h'], w: '10 · 3,6 = 36.' },
        { q: 'Ein Auto fährt 2 h lang 50 km/h. Wie weit?', a: ['100 km', '25 km', '52 km'], w: 's = v · t.' }],
      gen: [() => { const v = rnd(2, 25), t = rnd(2, 20); return T(`Ein Radfahrer fährt ${v * t} m in ${t} s. Wie schnell ist er (in m/s)?`, v, `v = ${v * t} m : ${t} s = ${v} m/s.`); },
        () => { const v = pick([5, 10, 15, 20, 25, 30]); return T(`${v} m/s sind wie viel km/h?`, de(v * 3.6, 1), `${v} · 3,6 = ${de(v * 3.6, 1)} km/h.`); }] },
    { id: 'ph-a', t: 'Beschleunigung', learn: [
      '<b>Beschleunigung a = Δv : Δt</b> (Änderung der Geschwindigkeit pro Zeit). Einheit <b>m/s²</b>.',
      'Freier Fall: Alles fällt ohne Luftwiderstand gleich schnell, mit <b>g ≈ 9,81 m/s²</b>.',
      'Bremsen ist eine <b>negative Beschleunigung</b> (Verzögerung).'],
      qs: [
        { q: 'Einheit der Beschleunigung?', a: ['m/s²', 'm/s', 'N'], w: 'Meter pro Sekunde pro Sekunde.' },
        { q: 'Fallen eine Feder und ein Stein im Vakuum gleich schnell?', a: ['ja', 'nein, der Stein ist schneller', 'nein, die Feder ist schneller'], w: 'Ohne Luft fallen alle gleich.' }],
      gen: [() => { const a = rnd(1, 6), t = rnd(2, 10); return T(`Ein Auto wird in ${t} s von 0 auf ${a * t} m/s schneller. Beschleunigung in m/s²?`, a, `a = ${a * t} : ${t} = ${a} m/s².`); }] },
    { id: 'ph-f', t: 'Kraft und Gewichtskraft', learn: [
      '<b>Kraft</b> verändert Bewegung oder Form. Einheit <b>Newton (N)</b>. Messen mit dem <b>Federkraftmesser</b>.',
      '<b>Gewichtskraft F = m · g</b>. Auf der Erde ist g ≈ <b>9,81 N/kg</b> (oft gerundet 10 N/kg).',
      '<b>Masse</b> (kg) ist überall gleich, die <b>Gewichtskraft</b> (N) hängt vom Ort ab – auf dem Mond ist sie kleiner.<br><b>Wechselwirkung</b>: Kraft = Gegenkraft.'],
      qs: [
        { q: 'Einheit der Kraft?', a: ['Newton', 'Kilogramm', 'Joule'], w: 'N, nach Isaac Newton.' },
        { q: 'Was ändert sich auf dem Mond?', a: ['die Gewichtskraft', 'die Masse', 'beides nicht'], w: 'Masse bleibt, g ist kleiner.' },
        { q: 'Womit misst man Kräfte?', a: ['Federkraftmesser', 'Thermometer', 'Waage in kg'], w: 'Die Feder dehnt sich mit der Kraft.' }],
      gen: [() => { const m = rnd(2, 90); return T(`Welche Gewichtskraft hat ${m} kg auf der Erde (g = 10 N/kg)? In N.`, m * 10, `F = ${m} kg · 10 N/kg = ${m * 10} N.`); }] },
    { id: 'ph-rho', t: 'Dichte und Druck', learn: [
      '<b>Dichte ρ = m : V</b>. Einheit g/cm³. Wasser hat <b>1 g/cm³</b>. Was eine kleinere Dichte hat als Wasser, <b>schwimmt</b>.',
      '<b>Druck p = F : A</b> (Kraft pro Fläche). Einheit <b>Pascal</b>: 1 Pa = 1 N/m². 1 bar = 100 000 Pa.',
      'Große Fläche → kleiner Druck (Schneeschuhe). Kleine Fläche → großer Druck (Messer, Nadel).'],
      qs: [
        { q: 'Warum sinkt man mit Schneeschuhen weniger ein?', a: ['größere Fläche → kleinerer Druck', 'kleinere Masse', 'größere Kraft'], w: 'p = F : A.' },
        { q: 'Holz hat ρ = 0,6 g/cm³. Im Wasser …', a: ['schwimmt es', 'geht es unter', 'schwebt es genau'], w: 'Kleiner als 1 g/cm³.' }],
      gen: [() => { const r = pick([2, 3, 7, 8, 11]), V = rnd(2, 15); return T(`Ein Körper hat ${r * V} g und ${V} cm³. Dichte in g/cm³?`, r, `ρ = ${r * V} g : ${V} cm³ = ${r} g/cm³.`); },
        () => { const p = rnd(2, 20) * 100, A = rnd(2, 6); return T(`Kraft ${p * A} N auf ${A} m². Druck in Pa?`, p, `p = ${p * A} N : ${A} m² = ${p} Pa.`); }] },
  ] },
  { name: 'Energie', short: 'Energie', color: '#16a37f', lessons: [
    { id: 'ph-e', t: 'Energieformen', learn: [
      '<b>Energie</b> kann nicht entstehen oder verschwinden, nur <b>umgewandelt</b> werden (<b>Energieerhaltung</b>). Einheit <b>Joule (J)</b>.',
      'Formen: <b>Lageenergie</b>, <b>Bewegungsenergie</b>, <b>Spannenergie</b>, thermische, elektrische, chemische Energie, Strahlung.',
      'Bei jeder Umwandlung geht ein Teil als <b>Wärme</b> verloren (nicht mehr nutzbar). <b>Wirkungsgrad η = E_nutz : E_zu</b>.'],
      qs: [
        { q: 'Was passiert mit Energie?', a: ['Sie wird umgewandelt', 'Sie wird verbraucht und ist weg', 'Sie entsteht aus nichts'], w: 'Energieerhaltung.' },
        { q: 'Welche Umwandlung passiert in einer Glühlampe?', a: ['elektrisch → Licht + Wärme', 'Wärme → elektrisch', 'Licht → chemisch'], w: 'Viel davon ist Wärme.' },
        { t: 'match', q: 'Ordne die Energieform zu:', pairs: [['Stausee', 'Lageenergie'], ['fahrendes Auto', 'Bewegungsenergie'], ['gespannter Bogen', 'Spannenergie'], ['Batterie', 'chemische Energie']] }],
      gen: [() => { const zu = pick([100, 200, 400, 500, 1000]), p = pick([20, 25, 40, 50, 60, 80]); return T(`Ein Motor bekommt ${zu} J und gibt ${zu * p / 100} J nutzbar ab. Wirkungsgrad in %?`, p, `η = ${zu * p / 100} : ${zu} = ${p} %.`); }] },
    { id: 'ph-epot', t: 'Lage- und Bewegungsenergie', learn: [
      '<b>Lageenergie E_pot = m · g · h</b> (Höhe h in m, g ≈ 10 N/kg).',
      '<b>Bewegungsenergie E_kin = ½ · m · v²</b>. Doppelte Geschwindigkeit → <b>vierfache</b> Energie!',
      'Beim Fallen wird Lageenergie in Bewegungsenergie umgewandelt.'],
      qs: [
        { q: 'Ein Auto fährt doppelt so schnell. Die Bewegungsenergie wird …', a: ['4-mal so groß', '2-mal so groß', 'halb so groß'], w: 'v steht im Quadrat.' },
        { q: 'Ein Ball fällt. Welche Energie nimmt ab?', a: ['Lageenergie', 'Bewegungsenergie', 'keine'], w: 'Höhe sinkt, Tempo steigt.' }],
      gen: [() => { const m = rnd(1, 20), hh = rnd(2, 30); return T(`${m} kg werden ${hh} m hochgehoben (g = 10 N/kg). Lageenergie in J?`, m * 10 * hh, `E = ${m} · 10 · ${hh} = ${m * 10 * hh} J.`); },
        () => { const m = pick([2, 4, 6, 10, 20, 50]), v = rnd(2, 10); return T(`Masse ${m} kg, Geschwindigkeit ${v} m/s. Bewegungsenergie in J?`, m * v * v / 2, `½ · ${m} · ${v}² = ${m * v * v / 2} J.`); }] },
    { id: 'ph-p', t: 'Arbeit und Leistung', learn: [
      '<b>Mechanische Arbeit W = F · s</b> (Kraft in Wegrichtung mal Weg). Einheit <b>J = N·m</b>.',
      '<b>Leistung P = W : t</b> – wie schnell Arbeit verrichtet wird. Einheit <b>Watt (W)</b>: 1 W = 1 J/s.',
      'Achtung, Verwechslungsgefahr: <b>W</b> (kursiv) = Arbeit, <b>W</b> als Einheit = Watt.'],
      qs: [
        { q: 'Einheit der Leistung?', a: ['Watt', 'Joule', 'Newton'], w: '1 W = 1 J pro Sekunde.' },
        { q: 'Wer leistet mehr: gleiche Treppe, A in 10 s, B in 20 s?', a: ['A', 'B', 'beide gleich'], w: 'Gleiche Arbeit, kürzere Zeit → mehr Leistung.' }],
      gen: [() => { const F = rnd(5, 60) * 10, s = rnd(2, 10); return T(`Eine Kiste wird mit ${F} N über ${s} m geschoben. Arbeit in J?`, F * s, `W = ${F} · ${s} = ${F * s} J.`); },
        () => { const P = rnd(5, 50) * 10, t = rnd(2, 12); return T(`${P * t} J Arbeit in ${t} s. Leistung in W?`, P, `P = ${P * t} : ${t} = ${P} W.`); }] },
  ] },
  { name: 'Elektrizität', short: 'Elektrik', color: '#e0812a', lessons: [
    { id: 'ph-el', t: 'Strom und Spannung', learn: [
      '<b>Stromstärke I</b>: wie viel Ladung pro Sekunde fließt. Einheit <b>Ampere (A)</b>. Messgerät <b>in Reihe</b> schalten.',
      '<b>Spannung U</b>: der „Antrieb“ für den Strom. Einheit <b>Volt (V)</b>. Messgerät <b>parallel</b> schalten.',
      'Strom fließt nur im <b>geschlossenen Stromkreis</b>. Leiter: Metalle, Graphit, Salzwasser. Isolatoren: Kunststoff, Glas, Luft.'],
      qs: [
        { q: 'Wie schaltet man ein Amperemeter?', a: ['in Reihe', 'parallel', 'gar nicht'], w: 'Der ganze Strom muss hindurch.' },
        { q: 'Einheit der Spannung?', a: ['Volt', 'Ampere', 'Ohm'], w: 'U in V.' },
        { q: 'Was ist ein Isolator?', a: ['Kunststoff', 'Kupfer', 'Salzwasser'], w: 'Leitet (fast) keinen Strom.' }] },
    { id: 'ph-ohm', t: 'Widerstand und Ohmsches Gesetz', learn: [
      '<b>Widerstand R = U : I</b>. Einheit <b>Ohm (Ω)</b>. Merkhilfe <b>„URI“</b>: U = R · I.',
      'Großer Widerstand → bei gleicher Spannung <b>kleiner Strom</b>.',
      'Längerer, dünnerer Draht → <b>größerer Widerstand</b>.'],
      qs: [
        { q: 'Wie lautet das Ohmsche Gesetz?', a: ['U = R · I', 'U = R : I', 'R = U · I'], w: 'URI.' },
        { q: 'Draht doppelt so lang → Widerstand …', a: ['doppelt so groß', 'halb so groß', 'gleich'], w: 'Länger = mehr Widerstand.' }],
      gen: [() => { const R = pick([5, 10, 20, 25, 50, 100]), I = pick([0.1, 0.2, 0.5, 1, 2]); return T(`Ein Widerstand von ${R} Ω, Strom ${de(I)} A. Welche Spannung in V?`, de(R * I), `U = ${R} · ${de(I)} = ${de(R * I)} V.`); },
        () => { const R = pick([2, 4, 5, 10, 20, 46]), I = rnd(1, 6); return T(`Spannung ${R * I} V, Strom ${I} A. Widerstand in Ω?`, R, `R = ${R * I} : ${I} = ${R} Ω.`); }] },
    { id: 'ph-sch', t: 'Reihen- und Parallelschaltung', learn: [
      '<b>Reihenschaltung</b>: Strom überall <b>gleich</b>. Spannungen addieren sich. <b>R_ges = R₁ + R₂</b>. Eine Lampe kaputt → alle aus.',
      '<b>Parallelschaltung</b>: Spannung überall <b>gleich</b>. Ströme addieren sich. Gesamtwiderstand wird <b>kleiner</b>: 1/R = 1/R₁ + 1/R₂.',
      'Im Haus sind Geräte <b>parallel</b> geschaltet – jedes bekommt 230 V.'],
      qs: [
        { q: 'Was ist in der Reihenschaltung überall gleich?', a: ['die Stromstärke', 'die Spannung', 'nichts'], w: 'Es gibt nur einen Weg.' },
        { q: 'Wie sind Steckdosen im Haus geschaltet?', a: ['parallel', 'in Reihe', 'gar nicht'], w: 'Jedes Gerät bekommt die volle Spannung.' },
        { q: 'Zwei gleiche 10-Ω-Widerstände parallel ergeben …', a: ['5 Ω', '20 Ω', '10 Ω'], w: 'Parallel wird der Widerstand kleiner: die Hälfte.' }],
      gen: [() => { const a = rnd(2, 50), b = rnd(2, 50); return T(`Reihenschaltung: R₁ = ${a} Ω, R₂ = ${b} Ω. Gesamtwiderstand in Ω?`, a + b, `${a} + ${b} = ${a + b} Ω.`); }] },
    { id: 'ph-pel', t: 'Elektrische Leistung und Energie', learn: [
      '<b>Elektrische Leistung P = U · I</b> (Watt).',
      '<b>Elektrische Energie E = P · t</b>. Auf der Stromrechnung in <b>Kilowattstunden (kWh)</b>.',
      'Beispiel: 2000-W-Föhn, eine halbe Stunde: 2 kW · 0,5 h = <b>1 kWh</b>.'],
      qs: [
        { q: 'Wie rechnet man elektrische Leistung?', a: ['P = U · I', 'P = U : I', 'P = R · I'], w: 'Spannung mal Strom.' },
        { q: 'Was steht auf der Stromrechnung?', a: ['kWh', 'kW', 'Volt'], w: 'Energie, nicht Leistung.' }],
      gen: [() => { const U = pick([6, 12, 230]), I = pick([0.5, 1, 2, 4, 5]); return T(`Ein Gerät an ${U} V zieht ${de(I)} A. Leistung in W?`, de(U * I), `P = ${U} · ${de(I)} = ${de(U * I)} W.`); },
        () => { const P = pick([1, 2, 3]), t = pick([2, 3, 4, 5]); return T(`Ein Gerät mit ${P} kW läuft ${t} h. Energie in kWh?`, P * t, `E = ${P} kW · ${t} h = ${P * t} kWh.`); }] },
  ] },
  { name: 'Wärme und Licht', short: 'Wärme & Optik', color: '#c2417f', lessons: [
    { id: 'ph-w', t: 'Temperatur und Wärme', learn: [
      '<b>Teilchenmodell</b>: Je wärmer ein Stoff, desto <b>schneller bewegen sich die Teilchen</b>. Darum dehnen sich Stoffe beim Erwärmen aus.',
      'Wärmetransport: <b>Wärmeleitung</b> (Metall), <b>Wärmeströmung</b> (Luft, Wasser), <b>Wärmestrahlung</b> (Sonne, braucht keinen Stoff).',
      'Kelvin: 0 K = −273 °C (absoluter Nullpunkt). <b>T in K = °C + 273</b>.'],
      qs: [
        { q: 'Wie kommt die Wärme der Sonne zu uns?', a: ['Wärmestrahlung', 'Wärmeleitung', 'Wärmeströmung'], w: 'Im All gibt es keine Teilchen zum Leiten.' },
        { q: 'Warum dehnt sich ein Stoff beim Erwärmen aus?', a: ['Die Teilchen bewegen sich stärker', 'Die Teilchen werden größer', 'Es kommen Teilchen dazu'], w: 'Mehr Bewegung, mehr Abstand.' },
        T('20 °C sind wie viel Kelvin?', 293, '20 + 273 = 293 K.')] },
    { id: 'ph-licht', t: 'Licht und Reflexion', learn: [
      'Licht breitet sich <b>geradlinig</b> aus. Hinter undurchsichtigen Körpern entsteht <b>Schatten</b>.',
      '<b>Reflexionsgesetz</b>: Einfallswinkel = <b>Ausfallswinkel</b> (gemessen zum Lot).',
      '<b>Brechung</b>: Beim Übergang Luft → Wasser/Glas wird Licht <b>zum Lot hin</b> gebrochen. Darum sieht ein Stab im Wasser geknickt aus.'],
      qs: [
        { q: 'Einfallswinkel 35°. Wie groß ist der Ausfallswinkel?', a: ['35°', '55°', '70°'], w: 'Reflexionsgesetz.' },
        { q: 'Licht geht von Luft in Wasser. Es wird …', a: ['zum Lot hin gebrochen', 'vom Lot weg gebrochen', 'gar nicht abgelenkt'], w: 'Ins dichtere Medium → zum Lot hin.' },
        { q: 'Warum gibt es Schatten?', a: ['Licht breitet sich geradlinig aus', 'Licht ist zu langsam', 'Licht ist schwarz'], w: 'Es kann nicht um die Ecke.' }] },
    { id: 'ph-linse', t: 'Linsen', learn: [
      '<b>Sammellinse</b> (in der Mitte dicker): bündelt Licht im <b>Brennpunkt F</b>. Abstand Linse–F = <b>Brennweite f</b>.',
      '<b>Zerstreuungslinse</b> (in der Mitte dünner): streut Licht auseinander.',
      'Kurzsichtige brauchen <b>Zerstreuungslinsen</b>, Weitsichtige <b>Sammellinsen</b>. Lupe = Sammellinse.'],
      qs: [
        { q: 'Was für eine Linse ist eine Lupe?', a: ['Sammellinse', 'Zerstreuungslinse', 'Spiegel'], w: 'Sie vergrößert und bündelt.' },
        { q: 'Wo treffen sich parallele Strahlen hinter einer Sammellinse?', a: ['im Brennpunkt', 'in der Mitte der Linse', 'nirgends'], w: 'Brennpunkt F.' },
        { q: 'Welche Brille brauchen Kurzsichtige?', a: ['Zerstreuungslinsen', 'Sammellinsen', 'keine'], w: 'Das Bild entsteht sonst vor der Netzhaut.' }] },
  ] },
];

export const PHYSIK = { key: 'physCourse', title: 'Physik-Kurs', units: UNITS, subj: /physik/i,
  typeHint: 'Zahl eintippen, Einheit dahinter ist erlaubt (z. B. 12 V). Komma oder Punkt ist egal.' };
export function openPhysCourse() { return openCourse(PHYSIK); }
