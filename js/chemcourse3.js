// Ausbau 2 Chemie-Kurs: mehr Aufgaben je Lektion, Bild-Aufgaben (img: Schaubild aus chemsvg.js) und Paare zuordnen (t:'match').
// MORE: zusätzliche Fragen für bestehende Lektionen · LESSONS: neue Lektionen je Einheit (Index wie in UNITS)

export const MORE = {
  atom: [
    { q: 'Wo sitzen die Elektronen?', a: ['in der Hülle um den Kern', 'im Kern', 'zwischen zwei Atomen im Draht'], w: 'Kern innen (positiv), Elektronen außen in der Hülle.' },
    { q: 'Was ist im Atomkern?', a: ['positive Ladung', 'nur Elektronen', 'gar nichts'], w: 'Der Kern ist positiv, die Elektronen negativ.' },
    { t: 'type', q: 'Wie heißen die negativ geladenen Teilchen in der Atomhülle?', ans: ['Elektronen', 'Elektron'], w: 'Elektronen, Zeichen e⁻.' }],
  ion: [
    { q: 'Ein Atom nimmt 1 Elektron auf. Wie ist es dann geladen?', a: ['1−', '1+', 'gar nicht'], w: 'Ein Minus dazu → 1−.' },
    { q: 'Was ist ein Anion?', a: ['ein negativ geladenes Ion', 'ein positiv geladenes Ion', 'ein Metallatom'], w: 'Anion = negativ.' },
    { t: 'type', q: 'Wie heißen positiv geladene Ionen?', ans: ['Kationen', 'Kation'], w: 'Kationen (z. B. Na⁺, Cu²⁺).' },
    { q: 'Welches Teilchen ist ein Kation?', a: ['Mg²⁺', 'Cl⁻', 'O²⁻'], w: 'Plus = Kation. Mg ist ein Metall.' }],
  alk1: [
    { t: 'type', q: 'Wie nennt man Stoffe, die nur aus Kohlenstoff und Wasserstoff bestehen?', ans: ['Kohlenwasserstoffe', 'Kohlenwasserstoff'], w: 'Kohlen-Wasser-Stoffe: C und H.' },
    { q: 'Wie viele Bindungen hat ein H-Atom?', a: ['1', '2', '4'], w: 'Wasserstoff hat immer nur 1 Bindung.' },
    { q: 'Welcher Stoff ist ein Alkan?', a: ['Propan', 'Propen', 'Propanol'], w: 'Endung -an = Alkan.' }],
  alk2: [
    { t: 'type', q: 'Wie heißt das Alkan mit 2 C-Atomen?', ans: ['Ethan'], w: '1 Meth, 2 Eth.' },
    { t: 'type', q: 'Wie heißt das Alkan mit 10 C-Atomen?', ans: ['Decan', 'Dekan'], w: 'Dec = 10 (Dezimeter = 10 cm).' },
    { q: 'Wie viele C-Atome hat Nonan?', a: ['9', '8', '10'], w: 'Non = 9.' },
    { q: 'Wie heißt die Reihe aller Alkane, geordnet nach Länge?', a: ['homologe Reihe', 'Redoxreihe', 'Ionenreihe'], w: 'Homologe Reihe: immer eine CH₂-Gruppe mehr.' }],
  alk3: [
    { t: 'type', q: 'Summenformel von Hexan (6 C)? Zahlen normal tippen.', ans: ['C6H14'], w: '2·6+2 = 14 → C₆H₁₄.' },
    { t: 'type', q: 'Summenformel von Ethan (2 C)?', ans: ['C2H6'], w: '2·2+2 = 6 → C₂H₆.' },
    { q: 'Ein Alkan hat 20 H-Atome. Wie viele C-Atome hat es?', a: ['9', '10', '8'], w: '2·9+2 = 20 → C₉H₂₀ (Nonan).' }],
  alk4: [
    { t: 'type', q: 'Wie heißt eine Seitenkette mit 1 C-Atom?', ans: ['Methyl'], w: 'Meth + yl = Methyl.' },
    { t: 'type', q: 'Wie heißt eine Seitenkette mit 2 C-Atomen?', ans: ['Ethyl'], w: 'Eth + yl = Ethyl.' },
    { q: 'Wie lang ist hier die längste Kette?', m: 'C–C–C–C\n|\nC', a: ['5', '4', '3'], w: 'Die Kette geht um die Ecke: unten links mitzählen → 5 → Pentan, keine Seitenkette!' }],
  alk5: [
    { q: 'Was ist der erste Schritt beim Benennen?', a: ['die längste Kette suchen', 'die Seitenketten zählen', 'alphabetisch sortieren'], w: 'Immer zuerst: längste Kette → Stammname.' },
    { q: 'Wofür steht „Tri“?', a: ['3 gleiche Seitenketten', '3 C-Atome in der Kette', '3. Position'], w: 'Di = 2, Tri = 3, Tetra = 4.' },
    { t: 'type', q: 'Benenne das Molekül:', m: 'C–C–C–C–C\n    |\n    C', ans: ['3-Methylpentan'], w: '5er-Kette, Methyl in der Mitte an C3.' },
    { q: 'Welcher Name ist richtig geschrieben?', a: ['3-Ethyl-2-methylhexan', '2-Methyl-3-ethylhexan', '3-Ethyl-2-Methyl-Hexan'], w: 'Alphabetisch: E vor M. Alles in einem Wort, nur Zahlen mit Bindestrich.' }],
  alk6: [
    { q: 'Welches Alkan hat den höheren Siedepunkt?', a: ['Octan', 'Propan', 'beide gleich'], w: 'Längere Kette → stärkere Van-der-Waals-Kräfte → höherer Siedepunkt.' },
    { q: 'Welcher Bindungswinkel herrscht im Methan?', a: ['109,5°', '90°', '180°'], w: 'Tetraeder: 109,5°.' },
    { t: 'type', q: 'Welcher Forscher stellte 1828 Harnstoff künstlich her?', ans: ['Wöhler', 'Friedrich Wöhler', 'Woehler'], w: 'Friedrich Wöhler.' },
    { q: 'Ist Pentan bei 20 °C …', a: ['flüssig', 'gasförmig', 'fest'], w: 'Methan bis Butan sind Gase, ab Pentan flüssig.' }],
  rx1: [
    { t: 'type', q: 'Wie heißt die Abgabe von Elektronen?', ans: ['Oxidation'], w: 'OA: Oxidation = Abgabe.' },
    { t: 'type', q: 'Wie heißt die Aufnahme von Elektronen?', ans: ['Reduktion'], w: 'RA: Reduktion = Aufnahme.' },
    { q: 'Cu²⁺ + 2 e⁻ → Cu. Was passiert mit Cu²⁺?', a: ['Es wird reduziert', 'Es wird oxidiert', 'Nichts'], w: 'Elektronen kommen dazu → Reduktion.' },
    { q: 'Wer ist der Elektronenakzeptor?', a: ['das Teilchen, das Elektronen aufnimmt', 'das Teilchen, das Elektronen abgibt', 'der Draht'], w: 'Akzeptieren = annehmen.' }],
  rx2: [
    { q: 'Welches Metall ist am unedelsten?', a: ['Magnesium', 'Kupfer', 'Silber'], w: 'Reihe: K Na Mg Al Zn Fe Pb Cu Ag Au – Mg steht weit vorne.' },
    { q: 'Ein Eisennagel kommt in Kupfersulfat-Lösung. Was passiert?', a: ['Kupfer scheidet sich am Nagel ab', 'Nichts', 'Eisen scheidet sich ab'], w: 'Eisen ist unedler → gibt Elektronen an Cu²⁺ ab.' },
    { q: 'Ein Kupferblech kommt in Zinksulfat-Lösung. Was passiert?', a: ['Nichts', 'Zink scheidet sich ab', 'Das Kupfer löst sich auf'], w: 'Kupfer ist edler als Zink → keine Reaktion.' }],
  rx3: [
    { t: 'type', q: 'Was ist bei der Zink-Kupfer-Zelle der Minuspol? (Metall)', ans: ['Zink', 'Zn', 'Zinkblech', 'Zinkelektrode'], w: 'Das unedlere Metall ist der Minuspol.' },
    { q: 'Welche Energieumwandlung passiert in der galvanischen Zelle?', a: ['chemisch → elektrisch', 'elektrisch → chemisch', 'Wärme → Licht'], w: 'Sie liefert Strom.' },
    { q: 'Wozu dient die poröse Wand (Diaphragma)?', a: ['Ionen können durch, die Lösungen mischen sich kaum', 'Sie leitet Elektronen', 'Sie hält das Zinkblech'], w: 'Ladungsausgleich durch Ionen, ohne dass sich alles vermischt.' }],
  rx4: [
    { q: 'Zu welchem Pol wandern die Cu²⁺-Ionen bei der Elektrolyse?', a: ['zum Minuspol', 'zum Pluspol', 'gar nicht'], w: 'Plus wird von Minus angezogen.' },
    { q: 'Was passiert am Pluspol der Elektrolyse?', a: ['Oxidation', 'Reduktion', 'gar nichts'], w: 'Negative Ionen geben dort Elektronen ab = Oxidation.' },
    { t: 'type', q: 'Wie heißt die Zerlegung einer Verbindung mit Strom?', ans: ['Elektrolyse'], w: 'Elektro-lyse = mit Strom lösen/zerlegen.' }],
  rx5: [
    { q: 'Was entsteht in der Brennstoffzelle?', a: ['Wasser', 'Kohlenstoffdioxid', 'Chlor'], w: '2 H₂ + O₂ → 2 H₂O.' },
    { q: 'Ein Akku wird geladen. Was läuft ab?', a: ['eine Elektrolyse', 'eine galvanische Zelle', 'eine Verbrennung'], w: 'Laden = Strom rein = Elektrolyse. Entladen = galvanische Zelle.' },
    { t: 'type', q: 'Gesamtgleichung der Brennstoffzelle? (2 H2 + O2 → …) Nur das Produkt mit Zahl.', ans: ['2H2O', '2 H2O'], w: '2 H₂ + O₂ → 2 H₂O.' }],
  rx6: [
    { q: 'Ein Schlüssel soll verkupfert werden. Wo hängt er?', a: ['am Minuspol', 'am Pluspol', 'egal'], w: 'Cu²⁺-Ionen wandern zum Minuspol und werden dort zu Kupfer.' },
    { q: 'Was passiert mit dem Kupferblech am Pluspol?', a: ['Es löst sich langsam auf', 'Es wird dicker', 'Nichts'], w: 'Cu → Cu²⁺ + 2 e⁻ (Oxidation).' },
    { q: 'Wofür nutzt man Galvanisieren?', a: ['Rostschutz und schönes Aussehen', 'um Strom zu speichern', 'um Wasser zu spalten'], w: 'Verchromen, Verzinken, Vergolden …' }],
  sz1: [
    { t: 'type', q: 'Wie heißt die Bindung zwischen den Ionen im Salz?', ans: ['Ionenbindung'], w: 'Plus zieht Minus an = Ionenbindung.' },
    { t: 'type', q: 'Wie heißt die geordnete Anordnung der Ionen im festen Salz?', ans: ['Ionengitter', 'Gitter', 'Kristallgitter'], w: 'Ionengitter: + − + − im Wechsel.' },
    { q: 'Woraus besteht Kochsalz (NaCl)?', a: ['aus Na⁺- und Cl⁻-Ionen', 'aus Na-Atomen und Cl-Atomen', 'aus NaCl-Molekülen'], w: 'Salze bestehen aus Ionen, nicht aus Molekülen.' }],
  sz2: [
    { q: 'Warum leitet Salzwasser Strom?', a: ['Die Ionen sind frei beweglich', 'Wasser leitet immer', 'Weil Elektronen im Wasser schwimmen'], w: 'Bewegliche geladene Teilchen = Strom.' },
    { t: 'type', q: 'Wie heißt das Zerfallen des Salzes in Ionen beim Lösen?', ans: ['Dissoziation'], w: 'Dissoziation = Trennung.' },
    { t: 'type', q: 'Wie heißt das Anlagern von Wassermolekülen an Ionen?', ans: ['Hydratisation', 'Hydratation'], w: 'Hydratisation → Hydrathülle.' },
    { q: 'Warum ist ein Salzkristall spröde?', a: ['Beim Verschieben liegen gleiche Ladungen nebeneinander und stoßen sich ab', 'Weil es nass ist', 'Weil die Ionen zu klein sind'], w: '+ neben + → Abstoßung → Bruch.' }],
  sz3: [
    { t: 'type', q: 'Formel des Sulfat-Ions? (z. B. SO42-)', ans: ['SO42-', 'SO4 2-', 'SO4--'], w: 'SO₄²⁻.' },
    { t: 'type', q: 'Formel des Nitrat-Ions?', ans: ['NO3-', 'NO3 -'], w: 'NO₃⁻ – nur einfach negativ!' },
    { q: 'Welche Ladung hat das Phosphat-Ion PO₄?', a: ['3−', '2−', '1−'], w: 'PO₄³⁻.' },
    { q: 'Wie heißt CO₃²⁻?', a: ['Carbonat', 'Carbid', 'Kohlenstoffdioxid'], w: 'CO₃²⁻ = Carbonat.' }],
  sz4: [
    { t: 'type', q: 'Formel von Calciumchlorid? (Ca²⁺ und Cl⁻)', ans: ['CaCl2'], w: '1 Ca²⁺ braucht 2 Cl⁻.' },
    { t: 'type', q: 'Formel von Natriumoxid? (Na⁺ und O²⁻)', ans: ['Na2O'], w: '2 Na⁺ für 1 O²⁻.' },
    { t: 'type', q: 'Formel von Magnesiumoxid?', ans: ['MgO'], w: '2+ und 2− gleichen sich aus.' },
    { q: 'Formel von Calciumnitrat?', a: ['Ca(NO₃)₂', 'CaNO₃₂', 'Ca₂NO₃'], w: 'Zwei Nitrat-Gruppen → Klammer.' }],
  sz5: [
    { q: 'HCl + NaOH → ?', a: ['NaCl + H₂O', 'NaCl + H₂', 'NaOH + Cl₂'], w: 'Säure + Lauge → Salz + Wasser.' },
    { q: 'Mg + 2 HCl → ?', a: ['MgCl₂ + H₂', 'MgCl₂ + H₂O', 'MgH₂ + Cl₂'], w: 'Metall + Säure → Salz + Wasserstoff.' },
    { t: 'type', q: '2 Na + Cl₂ → 2 …  (Formel des Salzes)', ans: ['NaCl'], w: 'Metall + Nichtmetall → Salz: NaCl.' },
    { q: 'Warum reagiert Kupfer nicht mit Salzsäure?', a: ['Kupfer ist ein edles Metall', 'Salzsäure ist zu schwach', 'Kupfer ist kein Metall'], w: 'Nur unedle Metalle bilden mit Säure Wasserstoff.' }],
};

const Z = 'zelle', E = 'elek', G = 'galv', B = 'brenn';
export const LESSONS = {
  1: [
    { id: 'paarA', t: 'Paare: Namen und Zahlen', learn: ['Neu: <b>Paare zuordnen</b>. Tippe links etwas an und dann rechts das, was dazu gehört. Falsche Paare blinken rot.'],
      qs: [
        { t: 'match', q: 'Ordne die Anzahl der C-Atome zu:', pairs: [['1', 'Methan'], ['3', 'Propan'], ['5', 'Pentan'], ['7', 'Heptan'], ['9', 'Nonan']] },
        { t: 'match', q: 'Ordne die Anzahl der C-Atome zu:', pairs: [['2', 'Ethan'], ['4', 'Butan'], ['6', 'Hexan'], ['8', 'Octan'], ['10', 'Decan']] },
        { t: 'match', q: 'Ordne die Summenformel zu:', pairs: [['CH₄', 'Methan'], ['C₂H₆', 'Ethan'], ['C₃H₈', 'Propan'], ['C₄H₁₀', 'Butan'], ['C₅H₁₂', 'Pentan']] },
        { t: 'match', q: 'Ordne die Seitenketten zu:', pairs: [['1 C', 'Methyl'], ['2 C', 'Ethyl'], ['3 C', 'Propyl'], ['2 gleiche', 'Di'], ['3 gleiche', 'Tri']] },
        { t: 'match', q: 'Ordne die Begriffe zu:', pairs: [['nur C und H', 'Kohlenwasserstoff'], ['gleiche Formel, andere Struktur', 'Isomere'], ['nach Länge geordnet', 'homologe Reihe'], ['CₙH₂ₙ₊₂', 'allgemeine Alkanformel']] }] },
  ],
  2: [
    { id: 'bild1', t: 'Bild: Galvanische Zelle', learn: [
      'Neu: <b>Bilder beschriften</b> – so kommt es oft in der Arbeit dran. Schau dir die Nummern im Bild genau an.',
      'Zink-Kupfer-Zelle: <b>Zink links = Minuspol</b> (gibt Elektronen ab), <b>Kupfer rechts = Pluspol</b>. Dazwischen die <b>poröse Wand</b>. Oben misst ein <b>Voltmeter</b> die Spannung, der Pfeil zeigt den <b>Elektronenfluss</b> von Zn nach Cu.'],
      qs: [
        { img: Z, q: 'Was ist Nummer 1?', a: ['Zink-Elektrode', 'Kupfer-Elektrode', 'poröse Wand'], w: 'Links steht das graue Zinkblech.' },
        { img: Z, q: 'Was ist Nummer 2?', a: ['Kupfer-Elektrode', 'Zink-Elektrode', 'Voltmeter'], w: 'Rechts das rotbraune Kupferblech.' },
        { img: Z, q: 'Was ist Nummer 4?', a: ['Kupfersulfat-Lösung (blau)', 'Zinksulfat-Lösung', 'Wasser'], w: 'Blau = Cu²⁺-Ionen.' },
        { img: Z, t: 'type', q: 'Wie heißt Nummer 5? (poröse …)', ans: ['Diaphragma', 'poröse Wand', 'Trennwand', 'Salzbrücke', 'poröse Trennwand'], w: 'Poröse Trennwand = Diaphragma.' },
        { img: Z, q: 'Was zeigt der Pfeil bei Nummer 7?', a: ['den Elektronenfluss von Zn zu Cu', 'den Elektronenfluss von Cu zu Zn', 'den Weg der Ionen'], w: 'Elektronen fließen im Draht vom Minuspol (Zn) zum Pluspol (Cu).' },
        { img: Z, q: 'Nummer 8 und 9 sind die Pole. Was ist Nummer 8 (Zink-Seite)?', a: ['Minuspol', 'Pluspol', 'Mittelpol'], w: 'Unedel = Minuspol.' },
        { img: Z, t: 'type', q: 'Schreib die Reaktion an Nummer 1: Zn → … (z. B. Zn2+ + 2e-)', ans: ['Zn2+ + 2e-', 'Zn2+ + 2 e-', 'Zn2+ +2e-'], w: 'Zn → Zn²⁺ + 2 e⁻ (Oxidation).' },
        { img: Z, q: 'Was passiert mit dem Blech bei Nummer 2?', a: ['Es wird schwerer (Kupfer lagert sich an)', 'Es löst sich auf', 'Nichts'], w: 'Cu²⁺ + 2 e⁻ → Cu.' }] },
    { id: 'bild2', t: 'Bild: Elektrolyse & Galvanisieren', learn: [
      'Elektrolyse von <b>Kupferchlorid</b>: Am <b>Minuspol</b> wird Kupfer abgeschieden (rotbraun), am <b>Pluspol</b> entsteht <b>Chlor</b> (Gasbläschen).',
      'Batterie-Zeichen: <b>langer Strich = Plus</b>, <b>kurzer dicker Strich = Minus</b>.',
      'Galvanisieren: <b>Gegenstand an den Minuspol</b>, Blech aus dem Überzugsmetall an den Pluspol, dazu die Salzlösung des Überzugsmetalls.'],
      qs: [
        { img: E, q: 'Elektrolyse von Kupferchlorid: Was entsteht bei Nummer 1 (Minuspol)?', a: ['Kupfer', 'Chlor', 'Wasserstoff'], w: 'Cu²⁺ + 2 e⁻ → Cu.' },
        { img: E, q: 'Was steigt bei Nummer 2 (Pluspol) auf?', a: ['Chlor', 'Sauerstoff', 'Kupfer'], w: '2 Cl⁻ → Cl₂ + 2 e⁻.' },
        { img: E, t: 'type', q: 'Was ist Nummer 3?', ans: ['Spannungsquelle', 'Batterie', 'Stromquelle', 'Netzgerät', 'Gleichspannungsquelle'], w: 'Die Elektrolyse braucht Strom von außen.' },
        { img: E, q: 'Was ist Nummer 4?', a: ['Kupferchlorid-Lösung', 'Kupfersulfat-Lösung', 'reines Wasser'], w: 'CuCl₂ gelöst: Cu²⁺ und Cl⁻.' },
        { img: E, q: 'Welche Reaktion läuft bei Nummer 1 ab?', a: ['Reduktion', 'Oxidation', 'Neutralisation'], w: 'Elektrolyse: Minuspol = Reduktion (Falle!).' },
        { img: G, q: 'Ein Schlüssel wird verkupfert. Was ist Nummer 1?', a: ['der Schlüssel am Minuspol', 'das Kupferblech am Pluspol', 'die Batterie'], w: 'Der Gegenstand hängt am Minuspol.' },
        { img: G, q: 'Was ist Nummer 2?', a: ['Kupferblech am Pluspol', 'Zinkblech am Minuspol', 'Schlüssel'], w: 'Das Überzugsmetall kommt an den Pluspol und löst sich langsam auf.' },
        { img: G, t: 'type', q: 'Welche Lösung ist bei Nummer 3? (…-Lösung)', ans: ['Kupfersulfat-Lösung', 'Kupfersulfat', 'Kupfersulfatlösung', 'CuSO4'], w: 'Die Salzlösung des Überzugsmetalls: Kupfersulfat.' }] },
    { id: 'bild3', t: 'Bild: Brennstoffzelle', learn: [
      'Brennstoffzelle: <b>A</b> Wasserstoff rein → <b>1 Minuspol</b> (H₂ gibt Elektronen ab) · <b>2 Membran</b> (lässt nur H⁺ durch) · <b>3 Pluspol</b> (O₂ nimmt Elektronen auf) ← <b>B</b> Sauerstoff rein · <b>C</b> Wasser raus · <b>4</b> Verbraucher.'],
      qs: [
        { img: B, q: 'Was strömt bei A ein?', a: ['Wasserstoff (H₂)', 'Sauerstoff (O₂)', 'Wasser'], w: 'H₂ kommt an den Minuspol.' },
        { img: B, q: 'Was strömt bei B ein?', a: ['Sauerstoff (O₂)', 'Wasserstoff (H₂)', 'Kohlenstoffdioxid'], w: 'O₂ bzw. Luft am Pluspol.' },
        { img: B, t: 'type', q: 'Was kommt bei C heraus?', ans: ['Wasser', 'H2O', 'Wasserdampf'], w: 'Nur Wasser – darum umweltfreundlich.' },
        { img: B, q: 'Was ist Nummer 2?', a: ['Membran (lässt nur H⁺-Ionen durch)', 'Kupferblech', 'Batterie'], w: 'Die Membran trennt die Seiten, H⁺ wandern hindurch.' },
        { img: B, q: 'Was ist Nummer 1?', a: ['Minuspol', 'Pluspol', 'Membran'], w: 'Dort gibt H₂ Elektronen ab: H₂ → 2 H⁺ + 2 e⁻.' },
        { img: B, t: 'type', q: 'Teilgleichung bei Nummer 1: H2 → … (Zahlen normal tippen)', ans: ['2H+ + 2e-', '2 H+ + 2 e-', '2H+ +2e-'], w: 'H₂ → 2 H⁺ + 2 e⁻ (Oxidation).' },
        { img: B, q: 'Was ist Nummer 4?', a: ['ein Verbraucher (Lampe/Motor)', 'eine Batterie zum Laden', 'ein Wassertank'], w: 'Die Zelle liefert Strom für den Verbraucher.' }] },
  ],
  3: [
    { id: 'paarS', t: 'Paare: Ionen und Namen', learn: ['Tippe links ein Ion an und rechts seinen Namen. Achtung bei <b>-id</b> und <b>-at</b>!'],
      qs: [
        { t: 'match', q: 'Ordne die Ionen ihren Namen zu:', pairs: [['Cl⁻', 'Chlorid'], ['O²⁻', 'Oxid'], ['S²⁻', 'Sulfid'], ['SO₄²⁻', 'Sulfat'], ['NO₃⁻', 'Nitrat']] },
        { t: 'match', q: 'Ordne die Ionen ihren Namen zu:', pairs: [['CO₃²⁻', 'Carbonat'], ['PO₄³⁻', 'Phosphat'], ['Br⁻', 'Bromid'], ['I⁻', 'Iodid'], ['OH⁻', 'Hydroxid']] },
        { t: 'match', q: 'Ordne die Metall-Ionen zu:', pairs: [['Na⁺', 'Natrium-Ion'], ['Mg²⁺', 'Magnesium-Ion'], ['Al³⁺', 'Aluminium-Ion'], ['Ca²⁺', 'Calcium-Ion'], ['K⁺', 'Kalium-Ion']] },
        { t: 'match', q: 'Ordne die Salze ihren Formeln zu:', pairs: [['NaCl', 'Natriumchlorid'], ['MgO', 'Magnesiumoxid'], ['CaCl₂', 'Calciumchlorid'], ['Al₂O₃', 'Aluminiumoxid'], ['Na₂SO₄', 'Natriumsulfat']] },
        { t: 'match', q: 'Welche Säure gehört zu welchem Säurerest?', pairs: [['HCl (Salzsäure)', 'Chlorid'], ['H₂SO₄ (Schwefelsäure)', 'Sulfat'], ['HNO₃ (Salpetersäure)', 'Nitrat'], ['H₃PO₄ (Phosphorsäure)', 'Phosphat'], ['H₂CO₃ (Kohlensäure)', 'Carbonat']] },
        { t: 'match', q: 'Ordne die Begriffe zu:', pairs: [['Ionen trennen sich beim Lösen', 'Dissoziation'], ['Wasser lagert sich an', 'Hydratisation'], ['positives Ion', 'Kation'], ['negatives Ion', 'Anion']] }] },
  ],
};

// Gestufte Wiederholung: 1. Mal alles, 2. Mal kurz, 3. Mal Stichworte, ab 4. Mal ohne Erklärung
const fixAbbr = (t) => t.replace(/z\. B\./g, 'z. B.');
export function shortOf(learn) {
  const parts = learn.map(fixAbbr).flatMap((t) => t.split(/<br>|(?<=[.!])\s+(?=[A-ZÄÖÜ<•⚠])/)).map((x) => x.trim()).filter((x) => /<b>/.test(x));
  return parts.length ? parts.map((x) => '• ' + x.replace(/^•\s*/, '')).join('<br>') : learn[0];
}
export function tinyOf(learn) {
  const b = [...learn.join(' ').matchAll(/<b>(.*?)<\/b>/g)].map((x) => x[1].replace(/<[^>]+>/g, '').replace(/[.:]$/, '').trim())
    .filter((x) => x.length > 2 && !/^\d+\.?$/.test(x));
  return [...new Set(b)].slice(0, 7);
}
