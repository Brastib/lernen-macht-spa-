// Ausbau Chemie-Kurs: weitere Lektionen mit Schreib-, Ordnen- und Baufragen.
// Fragetypen: (ohne t) Antippen · t:'type' selbst schreiben (ans: erlaubte Antworten) · t:'order' Bausteine in Reihenfolge (seq, extra = Ablenker)
export const EXTRA = {
  0: [
    { id: 'hg', t: 'Ladung vorhersagen', learn: [
      'Die <b>Hauptgruppe</b> im Periodensystem verrät die Ladung.<br>Metalle geben ab: <b>I → 1+</b> (Li, Na, K) · <b>II → 2+</b> (Mg, Ca) · <b>III → 3+</b> (Al)',
      'Nichtmetalle nehmen auf, bis sie 8 Außenelektronen haben:<br><b>VII → 1−</b> (F, Cl, Br, I) · <b>VI → 2−</b> (O, S) · <b>V → 3−</b> (N)'],
      qs: [
        { q: 'Kalium steht in der I. Hauptgruppe. Welches Ion bildet es?', a: ['K⁺', 'K²⁺', 'K⁻'], w: 'I. Hauptgruppe → 1 Elektron abgeben → 1+.' },
        { q: 'Sauerstoff (VI. Hauptgruppe) wird zu …', a: ['O²⁻', 'O²⁺', 'O⁶⁻'], w: '6 Außenelektronen + 2 = 8 → 2−.' },
        { q: 'Wie viele Außenelektronen hat Chlor (VII. Hauptgruppe)?', a: ['7', '1', '8'], w: 'Darum nimmt es 1 Elektron auf → Cl⁻.' },
        { t: 'type', q: 'Schreib das Ion von Calcium (II. Hauptgruppe). Hochzahl einfach normal tippen, z. B. Ca2+', ans: ['Ca2+', 'Ca++'], w: 'Ca²⁺: zwei Elektronen abgegeben.' },
        { t: 'type', q: 'Schreib das Ion von Aluminium (III. Hauptgruppe).', ans: ['Al3+', 'Al+++'], w: 'Al³⁺ – Metall-Ionen sind immer positiv.' }] },
  ],
  1: [
    { id: 'alk7', t: 'Namen selbst schreiben', learn: [
      'Jetzt schreibst du selbst – wie in der Arbeit. Keine Sorge: Groß/Klein und kleine Tippfehler bei Buchstaben sind okay. Die <b>Zahlen</b> müssen aber stimmen.',
      'Erinnerung: <b>Zahl - Seitenkette + Stammname</b>, z. B. <b>2-Methylbutan</b>. Zwei gleiche: <b>2,3-Dimethyl…</b>'],
      qs: [
        { t: 'type', q: 'Wie heißt das Alkan mit 5 C-Atomen?', ans: ['Pentan'], w: '5 = Pent.' },
        { t: 'type', q: 'Wie heißt das Alkan mit 7 C-Atomen?', ans: ['Heptan'], w: '7 = Hept.' },
        { t: 'type', q: 'Summenformel von Butan? (Zahlen normal tippen: C4H10)', ans: ['C4H10'], w: '2·4+2 = 10 → C₄H₁₀.' },
        { t: 'type', q: 'Benenne das Molekül:', m: 'C–C–C–C\n  |\n  C', ans: ['2-Methylbutan'], w: '4er-Kette, Methyl an C2.' },
        { t: 'type', q: 'Benenne das Molekül:', m: 'C–C–C–C–C\n  |   |\n  C   C', ans: ['2,4-Dimethylpentan'], w: '5er-Kette, Methyl an C2 und C4 → Di.' },
        { t: 'type', q: 'Benenne das Molekül:', m: 'C–C–C–C–C\n    |\n    C\n    |\n    C', ans: ['3-Ethylpentan'], w: '5er-Kette, 2-C-Ast in der Mitte = Ethyl.' }] },
    { id: 'alk8', t: 'Benennen: Profi', learn: [
      'Profi-Tricks:<br>• Die längste Kette kann <b>um die Ecke</b> gehen.<br>• Wenn du von beiden Seiten nummerieren kannst: die Seite, wo die <b>erste</b> Verzweigung näher ist.<br>• <b>E</b>thyl vor <b>M</b>ethyl.'],
      qs: [
        { q: 'Wie heißt das Molekül?', m: '  C\n  |\nC–C–C–C–C\n  |   |\n  C   C', a: ['2,2,4-Trimethylpentan', '2,4,4-Trimethylpentan', '2,2,4-Methylpentan'], w: 'Von links: Positionen 2,2,4 sind kleiner als 2,4,4.' },
        { q: 'Wie heißt das Molekül?', m: 'C–C–C–C–C–C\n  | |\n  C C', a: ['2,3-Dimethylhexan', '4,5-Dimethylhexan', '2,3-Methylhexan'], w: 'Von links nummerieren, Di nicht vergessen.' },
        { q: 'Wie heißt das Molekül?', m: 'C–C–C–C–C–C–C\n    |\n    C\n    |\n    C', a: ['3-Ethylheptan', '5-Ethylheptan', '3-Methyloctan'], w: '7er-Kette (auch über den Ast sind es nur 7), Ethyl an C3.' },
        { q: 'Wie heißt das Molekül?', m: 'C–C–C–C\n  |\n  C\n  |\n  C', a: ['3-Methylpentan', '2-Ethylbutan', '2-Methylpentan'], w: 'Längste Kette geht um die Ecke: 5 C. Der Rest ist 1 Methyl an C3.' },
        { t: 'order', q: 'Bau den Namen: 2 Methylgruppen an C2 und C3 einer 5er-Kette.', seq: ['2,3-', 'Di', 'methyl', 'pentan'], extra: ['Tri', 'butan'], w: '2,3-Dimethylpentan.' },
        { t: 'order', q: 'Bau den Namen: Ethyl an C3 und Methyl an C2 einer 6er-Kette.', seq: ['3-', 'Ethyl', '-2-', 'methyl', 'hexan'], extra: ['pentan'], w: '3-Ethyl-2-methylhexan (Ethyl zuerst, alphabetisch).' }] },
    { id: 'alk9', t: 'Fehler in Namen finden', learn: [
      'Typische Fehler in der Arbeit:<br>• Kette nicht die längste („2-Ethylbutan“)<br>• falsche Richtung („4-Methylhexan“)<br>• Di vergessen („2,2-Methylpropan“)<br>• falsches Alphabet („3-Methyl-3-ethyl…“)'],
      qs: [
        { q: '„2-Ethylbutan“ ist falsch. Richtig heißt es …', a: ['3-Methylpentan', '2-Methylpentan', '„2-Ethylbutan“ stimmt doch'], w: 'Durch den Ethyl-Ast ist die Kette 5 lang.' },
        { q: '„4-Methylhexan“ ist falsch. Richtig …', a: ['3-Methylhexan', '2-Methylhexan', '4-Methylpentan'], w: 'Von der anderen Seite nummerieren: 3 ist kleiner.' },
        { q: '„1-Methylbutan“ ist falsch. Richtig …', a: ['Pentan', '2-Methylbutan', 'Methylbutan'], w: 'Ein Methyl am Ende verlängert nur die Kette.' },
        { t: 'type', q: 'Verbessere: „2,2-Methylpropan“', ans: ['2,2-Dimethylpropan'], w: 'Zwei gleiche Reste → Di.' },
        { t: 'type', q: 'Verbessere: „3-Methyl-3-ethylpentan“', ans: ['3-Ethyl-3-methylpentan'], w: 'Alphabetisch: Ethyl vor Methyl.' },
        { q: '„2,3,3-Trimethylbutan“ ist falsch. Richtig …', a: ['2,2,3-Trimethylbutan', '2,3-Trimethylbutan', '3,3,2-Trimethylbutan'], w: '2,2,3 ist kleiner als 2,3,3.' }] },
    { id: 'alk10', t: 'Isomere und Verbrennung', learn: [
      '<b>Isomere</b>: gleiche Summenformel, aber andere Struktur. Beispiel C₅H₁₂: Pentan, 2-Methylbutan, 2,2-Dimethylpropan (3 Isomere).',
      '<b>Verbrennung</b>: Alkan + Sauerstoff → <b>Kohlenstoffdioxid + Wasser</b>.<br>CH₄ + 2 O₂ → CO₂ + 2 H₂O'],
      qs: [
        { q: 'Was sind Isomere?', a: ['Stoffe mit gleicher Summenformel, aber anderer Struktur', 'Stoffe mit gleichem Namen', 'Ionen mit gleicher Ladung'], w: 'Gleiche Formel, anders gebaut.' },
        { q: 'Wie viele Isomere hat C₅H₁₂?', a: ['3', '2', '5'], w: 'Pentan, 2-Methylbutan, 2,2-Dimethylpropan.' },
        { q: 'Welche Summenformel hat 2,2-Dimethylpropan?', a: ['C₅H₁₂', 'C₃H₈', 'C₄H₁₀'], w: '3 + 2 = 5 C-Atome → C₅H₁₂.' },
        { q: 'Was entsteht bei der Verbrennung von Alkanen?', a: ['Kohlenstoffdioxid und Wasser', 'nur Wasser', 'Wasserstoff und Sauerstoff'], w: 'CO₂ + H₂O.' },
        { t: 'order', q: 'Bau die Gleichung: Verbrennung von Methan', seq: ['CH₄', '+ 2 O₂', '→', 'CO₂', '+ 2 H₂O'], extra: ['+ O₂', '+ H₂'], w: 'CH₄ + 2 O₂ → CO₂ + 2 H₂O.' }] },
  ],
  2: [
    { id: 'rx7', t: 'Teilgleichungen ergänzen', learn: [
      'Die <b>Zahl der Elektronen = die Ladung</b> des Ions.<br>Zn → Zn²⁺ + <b>2</b> e⁻ · Al → Al³⁺ + <b>3</b> e⁻ · Ag⁺ + <b>1</b> e⁻ → Ag',
      'Nichtmetalle kommen als Paar: <b>Cl₂, Br₂, I₂, O₂, H₂</b>. Darum: Cl₂ + 2 e⁻ → <b>2</b> Cl⁻'],
      qs: [
        { q: 'Mg → Mg²⁺ + ?', a: ['2 e⁻', '1 e⁻', '3 e⁻'], w: 'Ladung 2+ → 2 Elektronen.' },
        { q: 'Ag⁺ + ? → Ag', a: ['1 e⁻', '2 e⁻', '0 e⁻'], w: 'Ladung 1+ → 1 Elektron.' },
        { q: 'Cl₂ + 2 e⁻ → ?', a: ['2 Cl⁻', 'Cl⁻', 'Cl₂⁻'], w: 'Aus einem Cl₂ werden zwei Cl⁻.' },
        { t: 'order', q: 'Bau die Teilgleichung: Oxidation von Aluminium', seq: ['Al', '→', 'Al³⁺', '+ 3 e⁻'], extra: ['Al³⁻', '+ 2 e⁻'], w: 'Al → Al³⁺ + 3 e⁻.' },
        { t: 'order', q: 'Bau die Teilgleichung am Pluspol der Zink-Kupfer-Zelle', seq: ['Cu²⁺', '+ 2 e⁻', '→', 'Cu'], extra: ['Zn', '+ e⁻'], w: 'Reduktion: Cu²⁺ + 2 e⁻ → Cu.' },
        { t: 'type', q: 'Zn → Zn²⁺ + ? e⁻  (nur die Zahl)', ans: ['2'], w: 'Zwei Elektronen.' },
        { q: '2 I⁻ → I₂ + 2 e⁻ ist eine …', a: ['Oxidation', 'Reduktion', 'Neutralisation'], w: 'e⁻ rechts = abgegeben.' }] },
    { id: 'rx8', t: 'Elektronen ausgleichen', learn: [
      'Es müssen <b>genauso viele Elektronen abgegeben wie aufgenommen</b> werden.',
      'Beispiel: Mg gibt 2 e⁻ ab, ein Ag⁺ nimmt nur 1 auf → man braucht <b>2 Ag⁺</b>:<br>Mg + 2 Ag⁺ → Mg²⁺ + 2 Ag',
      'Schwer: Al (3 e⁻) und Cu²⁺ (2 e⁻) → kleinstes gemeinsames Vielfaches <b>6</b>:<br><b>2</b> Al + <b>3</b> Cu²⁺ → 2 Al³⁺ + 3 Cu'],
      qs: [
        { q: 'Mg + Ag⁺: Wie viele Ag⁺ braucht man pro Mg?', a: ['2', '1', '3'], w: 'Mg gibt 2 e⁻ ab, jedes Ag⁺ nimmt 1.' },
        { q: 'Welche Gleichung stimmt?', a: ['2 Al + 3 Cu²⁺ → 2 Al³⁺ + 3 Cu', 'Al + Cu²⁺ → Al³⁺ + Cu', '3 Al + 2 Cu²⁺ → 3 Al³⁺ + 2 Cu'], w: '2·3 = 6 e⁻ abgegeben, 3·2 = 6 e⁻ aufgenommen.' },
        { q: '2 Na + Cl₂ → ?', a: ['2 NaCl', 'NaCl₂', 'Na₂Cl'], w: 'Na⁺ und Cl⁻ im Verhältnis 1:1.' },
        { t: 'order', q: 'Bau: Magnesium verbrennt mit Sauerstoff', seq: ['2 Mg', '+ O₂', '→', '2 MgO'], extra: ['MgO₂', 'Mg'], w: '2 Mg + O₂ → 2 MgO.' },
        { t: 'type', q: 'Zn + ? Ag⁺ → Zn²⁺ + 2 Ag  (nur die Zahl)', ans: ['2'], w: 'Zn gibt 2 e⁻ ab → 2 Ag⁺.' }] },
    { id: 'rx9', t: 'Die große Pol-Falle', learn: [
      '<b>Galvanische Zelle</b> (liefert Strom): Minuspol = <b>Oxidation</b>, Pluspol = Reduktion.',
      '<b>Elektrolyse</b> (braucht Strom): Minuspol = <b>Reduktion</b>, Pluspol = Oxidation.<br>Auch Galvanisieren und Akku-Laden sind Elektrolysen.',
      'Energie: galvanische Zelle <b>chemisch → elektrisch</b>; Elektrolyse <b>elektrisch → chemisch</b>.'],
      qs: [
        { q: 'Galvanische Zelle: Was passiert am Minuspol?', a: ['Oxidation', 'Reduktion'], w: 'Das unedle Metall gibt e⁻ ab.' },
        { q: 'Elektrolyse: Was passiert am Minuspol?', a: ['Reduktion', 'Oxidation'], w: 'Kationen nehmen dort e⁻ auf.' },
        { q: 'Was liefert freiwillig Strom?', a: ['galvanische Zelle', 'Elektrolyse'], w: 'Elektrolyse braucht Strom.' },
        { q: 'Elektrolyse wandelt um …', a: ['elektrische in chemische Energie', 'chemische in elektrische Energie'], w: 'Strom rein → Stoffe entstehen.' },
        { q: 'Welcher Vorgang ist eine Elektrolyse?', a: ['einen Akku laden', 'eine Batterie entladen', 'Zink in Kupfersulfat-Lösung stellen'], w: 'Laden braucht Strom von außen → Elektrolyse.' }] },
    { id: 'rx10', t: 'Andere Zellen', learn: [
      'Jede Kombination aus zwei Metallen geht: Das <b>unedlere</b> ist immer Minuspol.<br>Reihe: K Na Mg Al Zn Fe Pb Cu Ag Au'],
      qs: [
        { q: 'Magnesium/Kupfer: Was ist der Minuspol?', a: ['Magnesium', 'Kupfer'], w: 'Mg ist unedler.' },
        { q: 'Kupfer/Silber: Was ist der Minuspol?', a: ['Kupfer', 'Silber'], w: 'Cu ist unedler als Ag.' },
        { q: 'Zink/Silber: Reaktion am Pluspol?', a: ['Ag⁺ + e⁻ → Ag', 'Zn → Zn²⁺ + 2 e⁻', 'Ag → Ag⁺ + e⁻'], w: 'Am Pluspol Reduktion der Silber-Ionen.' },
        { q: 'Eisen/Kupfer: Reaktion am Minuspol?', a: ['Fe → Fe²⁺ + 2 e⁻', 'Cu → Cu²⁺ + 2 e⁻', 'Fe²⁺ + 2 e⁻ → Fe'], w: 'Eisen ist unedler und wird oxidiert.' },
        { t: 'order', q: 'Ordne von unedel nach edel', seq: ['Mg', 'Zn', 'Fe', 'Cu', 'Ag'], extra: [], w: 'Mg < Zn < Fe < Cu < Ag.' },
        { q: 'Zink/Zink: Welche Spannung?', a: ['etwa 0 V', 'sehr hoch', '1,1 V'], w: 'Gleiche Metalle → kein Unterschied → keine Spannung.' }] },
    { id: 'rx11', t: 'Elektrolyse-Beispiele', learn: [
      '<b>Kupferchlorid</b>: Minuspol Cu²⁺ + 2 e⁻ → Cu (rotbraun) · Pluspol 2 Cl⁻ → Cl₂ + 2 e⁻ (stechend, giftig)',
      '<b>Wasser</b>: 2 H₂O → 2 H₂ + O₂. Am Minuspol Wasserstoff (doppelt so viel), am Pluspol Sauerstoff.<br>Nachweise: <b>Knallgasprobe</b> (H₂), <b>Glimmspanprobe</b> (O₂)'],
      qs: [
        { q: 'Kupferchlorid-Elektrolyse: Was entsteht am Minuspol?', a: ['Kupfer', 'Chlor', 'Wasserstoff'], w: 'Cu²⁺ wandert zum Minuspol.' },
        { q: 'Kupferchlorid-Elektrolyse: Was entsteht am Pluspol?', a: ['Chlor', 'Kupfer', 'Sauerstoff'], w: '2 Cl⁻ → Cl₂ + 2 e⁻.' },
        { q: 'Wasser-Elektrolyse: Verhältnis Wasserstoff : Sauerstoff?', a: ['2 : 1', '1 : 1', '1 : 2'], w: '2 H₂O → 2 H₂ + O₂.' },
        { q: 'Nachweis für Sauerstoff?', a: ['Glimmspanprobe', 'Knallgasprobe', 'Kalkwasser'], w: 'Glimmspan glüht auf.' },
        { t: 'order', q: 'Bau die Gleichung am Pluspol bei Zinkiodid', seq: ['2 I⁻', '→', 'I₂', '+ 2 e⁻'], extra: ['I⁻', '+ e⁻'], w: '2 I⁻ → I₂ + 2 e⁻.' }] },
  ],
  3: [
    { id: 'sz6', t: 'Namen aus Formeln', learn: [
      'Name = <b>Metall</b> + <b>Anion</b>. Einfache Anionen enden auf <b>-id</b> (Chlorid, Oxid, Sulfid). Säurereste auf <b>-at</b> (Sulfat, Nitrat, Carbonat, Phosphat).',
      'Achtung, ähnlich: <b>Sulfid S²⁻</b> ≠ <b>Sulfat SO₄²⁻</b> · <b>Nitrid N³⁻</b> ≠ <b>Nitrat NO₃⁻</b>'],
      qs: [
        { q: 'Wie heißt CaO?', a: ['Calciumoxid', 'Calciumsauerstoff', 'Kohlenoxid'], w: 'O²⁻ = Oxid.' },
        { q: 'Wie heißt Mg(NO₃)₂?', a: ['Magnesiumnitrat', 'Magnesiumnitrid', 'Magnesiumsulfat'], w: 'NO₃⁻ = Nitrat.' },
        { q: 'Wie heißt Na₂CO₃?', a: ['Natriumcarbonat', 'Natriumchlorid', 'Natriumcarbid'], w: 'CO₃²⁻ = Carbonat.' },
        { q: 'Wie heißt ZnSO₄?', a: ['Zinksulfat', 'Zinksulfid', 'Zinnsulfat'], w: 'SO₄²⁻ = Sulfat.' },
        { t: 'type', q: 'Wie heißt KCl?', ans: ['Kaliumchlorid'], w: 'K⁺ = Kalium, Cl⁻ = Chlorid.' },
        { t: 'type', q: 'Wie heißt K₃PO₄?', ans: ['Kaliumphosphat'], w: 'PO₄³⁻ = Phosphat.' }] },
    { id: 'sz7', t: 'Formeln selbst bauen', learn: [
      'Bau die Formel aus Bausteinen. Prüfe immer: <b>Plus und Minus zusammen = 0</b>.',
      'Mehrere zusammengesetzte Ionen? Dann <b>Klammer</b>: Ca(NO₃)₂, Al₂(SO₄)₃, Ca₃(PO₄)₂'],
      qs: [
        { t: 'order', q: 'Bau: Calciumchlorid', seq: ['Ca', 'Cl₂'], extra: ['Ca₂', 'Cl'], w: 'Ca²⁺ + 2 Cl⁻ → CaCl₂.' },
        { t: 'order', q: 'Bau: Aluminiumoxid', seq: ['Al₂', 'O₃'], extra: ['Al₃', 'O₂', 'Al'], w: 'Über Kreuz: Al₂O₃.' },
        { t: 'order', q: 'Bau: Calciumphosphat', seq: ['Ca₃', '(PO₄)₂'], extra: ['Ca₂', '(PO₄)₃', 'PO₄'], w: '3·(2+) = 6 und 2·(3−) = 6.' },
        { t: 'order', q: 'Bau: Kaliumnitrat', seq: ['K', 'NO₃'], extra: ['K₂', '(NO₃)₂'], w: 'K⁺ und NO₃⁻ → 1:1 → KNO₃, ohne Klammer.' },
        { t: 'type', q: 'Formel von Magnesiumoxid? (Zahlen normal tippen)', ans: ['MgO'], w: 'Mg²⁺ und O²⁻ → 1:1.' },
        { t: 'type', q: 'Formel von Aluminiumchlorid?', ans: ['AlCl3'], w: 'Al³⁺ braucht drei Cl⁻ → AlCl₃.' },
        { t: 'type', q: 'Formel von Natriumsulfat?', ans: ['Na2SO4'], w: 'SO₄²⁻ braucht zwei Na⁺ → Na₂SO₄.' }] },
    { id: 'sz8', t: 'Dissoziation', learn: [
      'Beim Lösen zerfällt das Salz in seine Ionen. <b>Säurereste bleiben zusammen!</b>',
      'CaCl₂ → Ca²⁺ + 2 Cl⁻ · Al₂(SO₄)₃ → 2 Al³⁺ + 3 SO₄²⁻',
      'Hydrathülle: Um ein <b>positives</b> Ion zeigen die Wassermoleküle mit dem <b>O (δ−)</b>, um ein <b>negatives</b> mit den <b>H (δ+)</b>.'],
      qs: [
        { q: 'CaCl₂ zerfällt in …', a: ['Ca²⁺ + 2 Cl⁻', 'Ca⁺ + Cl₂⁻', 'Ca²⁺ + Cl₂²⁻'], w: 'Zwei einzelne Chlorid-Ionen.' },
        { q: 'Na₂SO₄ zerfällt in …', a: ['2 Na⁺ + SO₄²⁻', '2 Na⁺ + S²⁻ + 4 O', 'Na₂⁺ + SO₄⁻'], w: 'Sulfat bleibt zusammen.' },
        { q: 'Um ein Na⁺-Ion zeigen die Wassermoleküle mit …', a: ['dem O-Atom (δ−)', 'den H-Atomen (δ+)'], w: 'Plus zieht Minus an.' },
        { q: 'Um ein Cl⁻-Ion zeigen die Wassermoleküle mit …', a: ['den H-Atomen (δ+)', 'dem O-Atom (δ−)'], w: 'Minus zieht Plus an.' },
        { t: 'order', q: 'Bau: Dissoziation von Aluminiumsulfat', seq: ['Al₂(SO₄)₃', '→', '2 Al³⁺', '+ 3 SO₄²⁻'], extra: ['3 Al³⁺', '+ 2 SO₄²⁻'], w: 'Al₂(SO₄)₃ → 2 Al³⁺ + 3 SO₄²⁻.' }] },
    { id: 'sz9', t: 'Gleichungen der Salzbildung', learn: [
      'Säure + Lauge → Salz + Wasser · Metall + Säure → Salz + Wasserstoff · Metalloxid + Säure → Salz + Wasser · Metall + Nichtmetall → Salz'],
      qs: [
        { t: 'order', q: 'Bau: Salzsäure + Natronlauge', seq: ['HCl', '+ NaOH', '→', 'NaCl', '+ H₂O'], extra: ['+ H₂', 'NaOH₂'], w: 'Säure + Lauge → Salz + Wasser.' },
        { t: 'order', q: 'Bau: Zink + Salzsäure', seq: ['Zn', '+ 2 HCl', '→', 'ZnCl₂', '+ H₂'], extra: ['+ H₂O', '+ HCl'], w: 'Metall + Säure → Salz + Wasserstoff.' },
        { q: 'MgO + 2 HCl → ?', a: ['MgCl₂ + H₂O', 'MgCl₂ + H₂', 'Mg + Cl₂ + H₂O'], w: 'Metalloxid + Säure → Salz + Wasser.' },
        { q: 'H₂SO₄ + 2 NaOH → ?', a: ['Na₂SO₄ + 2 H₂O', 'NaSO₄ + H₂O', 'Na₂SO₄ + H₂'], w: 'Zwei Na⁺ für ein Sulfat, zwei Wasser.' },
        { q: 'CuO + H₂SO₄ → CuSO₄ + H₂O ist welcher Typ?', a: ['Metalloxid + Säure', 'Säure + Lauge', 'Metall + Säure'], w: 'CuO ist ein Metalloxid.' },
        { t: 'type', q: 'Zn + Cl₂ → ?  (Formel des Salzes)', ans: ['ZnCl2'], w: 'Zn²⁺ + 2 Cl⁻ → ZnCl₂.' }] },
  ],
};
