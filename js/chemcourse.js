// Chemie-Kurs: nur noch Inhalt. Der Lernpfad (Stufen, Fragen, Fortschritt) steckt im Kurs-Baukasten js/course.js.
// Fortschritt in localStorage (chemCourse) – Schlüssel und Lektions-IDs bleiben gleich, damit alter Fortschritt erhalten bleibt.
import { openCourse } from './course.js';
import { EXTRA } from './chemcourse2.js';
import { MORE, LESSONS } from './chemcourse3.js';
import { SVG } from './chemsvg.js';

// q: Frage, a: [richtig, falsch, falsch …], w: kurze Erklärung (wird nach der Antwort gezeigt), m: Strukturbild (optional)
const UNITS = [
  { name: 'Start: Die Bausteine', color: '#5b6cff', staged: false, lessons: [
    { id: 'atom', t: 'Atome und Elektronen', learn: [
      'Alles besteht aus winzigen <b>Atomen</b>. Jedes Atom hat einen Kern (positiv) und darum herum <b>Elektronen</b>.',
      '<b>Elektronen sind negativ geladen.</b> Das Zeichen dafür ist <b>e⁻</b>. In fast allen Themen der Arbeit geht es darum, wer Elektronen abgibt und wer sie aufnimmt.'],
      qs: [
        { q: 'Welche Ladung hat ein Elektron?', a: ['negativ (−)', 'positiv (+)', 'gar keine'], w: 'Elektronen sind immer negativ: e⁻.' },
        { q: 'Wie schreibt man ein Elektron?', a: ['e⁻', 'E⁺', 'El'], w: 'Kleines e mit Minus oben: e⁻.' },
        { q: 'Woraus bestehen alle Stoffe?', a: ['aus Atomen', 'aus Strom', 'aus Wasser'], w: 'Atome sind die Grundbausteine.' }] },
    { id: 'ion', t: 'Was ist ein Ion?', learn: [
      'Ein <b>Ion</b> ist ein Atom, das Elektronen <b>abgegeben</b> oder <b>aufgenommen</b> hat. Dadurch ist es geladen.',
      '<b>Elektronen abgeben → positiv</b> (z. B. Na⁺). Positive Ionen heißen <b>Kationen</b>.<br><b>Elektronen aufnehmen → negativ</b> (z. B. Cl⁻). Negative Ionen heißen <b>Anionen</b>.',
      'Merke: <b>Metalle</b> geben Elektronen ab → immer <b>positiv</b>. <b>Nichtmetalle</b> nehmen auf → <b>negativ</b>.'],
      qs: [
        { q: 'Ein Atom gibt 2 Elektronen ab. Wie ist es dann geladen?', a: ['2+', '2−', 'gar nicht'], w: 'Minus weg = es wird positiv: 2+.' },
        { q: 'Was ist ein Kation?', a: ['ein positiv geladenes Ion', 'ein negativ geladenes Ion', 'ein Elektron'], w: 'Kation = positiv (Merkhilfe: Ka-TION hat ein „t“ wie ein Plus +).' },
        { q: 'Metall-Ionen sind immer …', a: ['positiv', 'negativ', 'neutral'], w: 'Metalle geben Elektronen ab → positiv. Darum ist Al³⁺ richtig, nicht Al³⁻.' },
        { q: 'Cl⁻ ist ein …', a: ['Anion', 'Kation', 'Atom ohne Ladung'], w: 'Negativ = Anion.' }] },
  ] },
  { name: 'Alkane', color: '#16a37f', tid: 't-alk', short: 'Alkane', lessons: [
    { id: 'alk1', t: 'Was sind Alkane?', learn: [
      '<b>Alkane</b> bestehen nur aus <b>Kohlenstoff (C)</b> und <b>Wasserstoff (H)</b>. Darum heißen sie <b>Kohlenwasserstoffe</b>.',
      'Jedes C-Atom hat <b>immer 4 Bindungen</b>. Bei Alkanen gibt es nur <b>Einfachbindungen</b> (ein Strich zwischen den Atomen).',
      'Alle Alkan-Namen enden auf <b>-an</b>: Meth<b>an</b>, Eth<b>an</b>, Prop<b>an</b> …'],
      qs: [
        { q: 'Aus welchen Elementen bestehen Alkane?', a: ['Kohlenstoff und Wasserstoff', 'Kohlenstoff und Sauerstoff', 'Wasser und Salz'], w: 'Nur C und H → Kohlenwasserstoffe.' },
        { q: 'Wie viele Bindungen hat ein C-Atom?', a: ['4', '2', '3'], w: 'Kohlenstoff bildet immer 4 Bindungen.' },
        { q: 'Welche Bindungen gibt es in Alkanen?', a: ['nur Einfachbindungen', 'Doppelbindungen', 'Ionenbindungen'], w: 'Alkane: nur Einfachbindungen.' },
        { q: 'Auf welche Silbe enden alle Alkane?', a: ['-an', '-en', '-yl'], w: '-an wie Methan. (-yl ist für Seitenketten!)' }] },
    { id: 'alk2', t: 'Die Namen 1 bis 10', learn: [
      'Die Anzahl der C-Atome gibt den Namen:<br><b>1 Meth · 2 Eth · 3 Prop · 4 But</b><br>Merksatz: <i>„Mein Esel prustet bunt“</i>.',
      'Ab 5 wird gezählt wie auf Griechisch: <b>5 Pent · 6 Hex · 7 Hept · 8 Oct · 9 Non · 10 Dec</b>.<br>Also: 5 C = Pentan, 8 C = Octan.',
      'Alle Alkane nach Länge geordnet heißen <b>homologe Reihe</b>. Jedes nächste Alkan hat eine <b>CH₂-Gruppe</b> mehr.'],
      qs: [
        { q: 'Wie heißt das Alkan mit 3 C-Atomen?', a: ['Propan', 'Butan', 'Ethan'], w: '1 Meth, 2 Eth, 3 Prop.' },
        { q: 'Wie viele C-Atome hat Hexan?', a: ['6', '5', '7'], w: 'Hex = 6 (wie Hexagon, Sechseck).' },
        { q: 'Wie heißt das Alkan mit 4 C-Atomen?', a: ['Butan', 'Pentan', 'Propan'], w: '4 = But (Butangas im Feuerzeug).' },
        { q: 'Wie viele C-Atome hat Octan?', a: ['8', '9', '6'], w: 'Oct = 8 (Oktopus hat 8 Arme).' },
        { q: 'Um welche Gruppe unterscheiden sich Nachbarn in der homologen Reihe?', a: ['CH₂', 'CH₄', 'H₂O'], w: 'Immer eine CH₂-Gruppe mehr.' }] },
    { id: 'alk3', t: 'Die Formel CₙH₂ₙ₊₂', learn: [
      'Für alle Alkane gilt: <b>CₙH₂ₙ₊₂</b>. n ist die Anzahl der C-Atome.',
      'So rechnest du die H-Atome: <b>H = 2 · C + 2</b>.<br>Beispiel Propan: 3 C → 2·3+2 = <b>8 H</b> → C₃H₈.'],
      qs: [
        { q: 'Wie viele H-Atome hat ein Alkan mit 4 C-Atomen?', a: ['10', '8', '12'], w: '2·4+2 = 10 → C₄H₁₀ (Butan).' },
        { q: 'Welche Formel hat Pentan (5 C)?', a: ['C₅H₁₂', 'C₅H₁₀', 'C₅H₁₄'], w: '2·5+2 = 12.' },
        { q: 'Welche Formel hat Methan?', a: ['CH₄', 'CH₂', 'C₂H₆'], w: '1 C → 2·1+2 = 4 H.' },
        { q: 'Ist C₆H₁₂ ein Alkan?', a: ['Nein, es müssten 14 H sein', 'Ja', 'Nur bei Kälte'], w: '2·6+2 = 14. C₆H₁₂ hat zu wenig H.' },
        { q: 'Welche Formel hat Octan?', a: ['C₈H₁₈', 'C₈H₁₆', 'C₈H₂₀'], w: '2·8+2 = 18.' }] },
    { id: 'alk4', t: 'Seitenketten', learn: [
      'Manche Alkane sind <b>verzweigt</b>: An der Hauptkette hängen <b>Seitenketten</b>.',
      'Seitenketten enden auf <b>-yl</b>:<br><b>1 C = Methyl</b> · <b>2 C = Ethyl</b> · <b>3 C = Propyl</b>',
      'Wichtig: Die <b>Hauptkette ist die längste Kette</b>. Sie kann auch <b>um die Ecke</b> gehen! Zähle alle Wege ab.'],
      qs: [
        { q: 'Eine Seitenkette mit 1 C-Atom heißt …', a: ['Methyl', 'Methan', 'Ethyl'], w: 'Seitenkette = -yl: Methyl.' },
        { q: 'Eine Seitenkette mit 2 C-Atomen heißt …', a: ['Ethyl', 'Ethan', 'Propyl'], w: '2 = Eth → Ethyl.' },
        { q: 'Wie findest du die Hauptkette?', a: ['die längste durchgehende C-Kette suchen', 'die waagerechte Reihe nehmen', 'die kürzeste Kette nehmen'], w: 'Immer die längste – auch wenn sie abknickt.' },
        { q: 'Wie lang ist die längste Kette?', m: 'C–C–C–C\n  |\n  C\n  |\n  C', a: ['5', '4', '6'], w: 'Von unten 2 C, dann um die Ecke nach rechts 3 C: 2+3 = 5. Das ist 3-Methylpentan.' }] },
    { id: 'alk5', t: 'Benennen Schritt für Schritt', learn: [
      '<b>1.</b> Längste Kette → Stammname (z. B. 5 C = pentan)<br><b>2.</b> Nummerieren, sodass die Seitenkette eine <b>kleine Nummer</b> bekommt<br><b>3.</b> Seitenkette benennen (Methyl …)',
      'Zusammensetzen: <b>Nummer - Seitenkette + Stammname</b><br>Beispiel: <b>2-Methylbutan</b>',
      'Mehrere gleiche Seitenketten: <b>Di</b> (2), <b>Tri</b> (3), <b>Tetra</b> (4). Jede Position wird genannt: <b>2,2-Dimethylpropan</b>.<br>Verschiedene: <b>alphabetisch</b> – <b>E</b>thyl vor <b>M</b>ethyl (das Di zählt nicht).'],
      qs: [
        { q: 'Wie heißt dieses Molekül?', m: 'C–C–C–C\n  |\n  C', a: ['2-Methylbutan', '3-Methylbutan', '2-Methylpentan'], w: 'Hauptkette 4 C (Butan), Methyl an C2. Von rechts wäre es 3 – zu groß.' },
        { q: 'Wie heißt dieses Molekül?', m: 'C–C–C–C–C\n    |\n    C', a: ['3-Methylpentan', '2-Ethylbutan', '3-Methylbutan'], w: '5 C in der Kette, Methyl in der Mitte an C3.' },
        { q: 'Was stimmt NICHT?', a: ['2-Methyl-3-ethylpentan', '3-Ethyl-2-methylpentan', '2,3-Dimethylbutan'], w: 'Ethyl muss vor Methyl stehen (alphabetisch).' },
        { q: 'Zwei Methylgruppen an C2. Wie schreibt man das?', a: ['2,2-Dimethyl…', '2-Dimethyl…', '2,2-Methyl…'], w: 'Jede Position nennen + Di für zwei.' },
        { q: 'Wie heißt dieses Molekül?', m: '  C\n  |\nC–C–C\n  |\n  C', a: ['2,2-Dimethylpropan', '2-Methylbutan', 'Pentan'], w: 'Längste Kette 3 C (Propan), zwei Methyl an C2.' }] },
    { id: 'alk6', t: 'Siedepunkte und Methan', learn: [
      'Je <b>länger</b> die Kette, desto <b>höher</b> der Siedepunkt. Grund: Lange Moleküle ziehen sich stärker an (<b>Van-der-Waals-Kräfte</b>).',
      'Bei 20 °C: <b>Methan bis Butan</b> sind Gase, <b>Pentan bis Hexadecan</b> flüssig, längere sind fest.',
      '<b>Methan (CH₄)</b>: Tetraeder, Winkel 109,5°, unpolar, Hauptteil von Erdgas, starkes <b>Treibhausgas</b>.<br><b>Wöhler</b> stellte 1828 Harnstoff künstlich her → Ende des „Lebenskraft“-Glaubens (Vitalismus).'],
      qs: [
        { q: 'Welches Alkan hat den höchsten Siedepunkt?', a: ['Decan (10 C)', 'Propan (3 C)', 'Methan (1 C)'], w: 'Längste Kette → höchster Siedepunkt.' },
        { q: 'Welcher Stoff ist bei 20 °C ein Gas?', a: ['Butan', 'Octan', 'Decan'], w: 'Methan bis Butan sind gasförmig.' },
        { q: 'Wie ist Methan gebaut?', a: ['als Tetraeder', 'als Kette', 'als Ring'], w: 'C in der Mitte, 4 H in den Ecken, 109,5°.' },
        { q: 'Was bewies Wöhler?', a: ['Organische Stoffe kann man künstlich herstellen', 'Methan ist giftig', 'Salze leiten Strom'], w: 'Er stellte Harnstoff aus Ammoniumcyanat her.' }] },
  ] },
  { name: 'Elektronen wandern: Redox', color: '#e0812a', tid: 't-rx', short: 'Redox & Strom', lessons: [
    { id: 'rx1', t: 'Oxidation und Reduktion', learn: [
      '<b>Oxidation = Elektronen ABGEBEN.</b><br><b>Reduktion = Elektronen AUFNEHMEN.</b>',
      'Merksatz: <b>„OA – RA“</b>: <b>O</b>xidation <b>A</b>bgabe, <b>R</b>eduktion <b>A</b>ufnahme.',
      'Beides passiert immer gleichzeitig = <b>Redoxreaktion</b>. Wer abgibt, ist der <b>Elektronendonator</b>; wer aufnimmt, der <b>Elektronenakzeptor</b>.'],
      qs: [
        { q: 'Oxidation bedeutet …', a: ['Elektronen abgeben', 'Elektronen aufnehmen', 'Sauerstoff einatmen'], w: 'OA: Oxidation = Abgabe.' },
        { q: 'Zn → Zn²⁺ + 2 e⁻ ist eine …', a: ['Oxidation', 'Reduktion', 'Elektrolyse'], w: 'Die e⁻ stehen rechts = werden abgegeben.' },
        { q: 'Cu²⁺ + 2 e⁻ → Cu ist eine …', a: ['Reduktion', 'Oxidation', 'Verbrennung'], w: 'e⁻ links = werden aufgenommen.' },
        { q: 'Der Elektronendonator …', a: ['gibt Elektronen ab', 'nimmt Elektronen auf', 'ist immer Wasser'], w: 'Donator = Spender.' },
        { q: 'Wie viele Elektronen gibt Al ab, um Al³⁺ zu werden?', a: ['3', '1', '2'], w: 'Ladung 3+ = 3 Elektronen abgegeben.' }] },
    { id: 'rx2', t: 'Edel und unedel', learn: [
      '<b>Unedle</b> Metalle geben gern Elektronen ab. <b>Edle</b> Metalle behalten sie lieber.',
      'Redoxreihe (unedel → edel):<br><b>K · Na · Mg · Al · Zn · Fe · Pb · Cu · Ag · Au</b>',
      'Ein unedles Metall gibt seine Elektronen an die Ionen eines edleren Metalls ab. Zink in Kupfersulfat-Lösung → Kupfer setzt sich ab.'],
      qs: [
        { q: 'Was ist unedler?', a: ['Zink', 'Kupfer', 'Silber'], w: 'Zn steht vor Cu und Ag.' },
        { q: 'Was ist am edelsten?', a: ['Gold', 'Eisen', 'Magnesium'], w: 'Au steht ganz am Ende.' },
        { q: 'Zink-Blech in Kupfersulfat-Lösung. Was passiert?', a: ['Kupfer setzt sich ab', 'nichts', 'Zink setzt sich ab'], w: 'Zn gibt e⁻ an Cu²⁺ ab: Zn + Cu²⁺ → Zn²⁺ + Cu.' },
        { q: 'Kupfer-Blech in Zinksulfat-Lösung. Was passiert?', a: ['nichts', 'Zink setzt sich ab', 'Kupfer löst sich schnell'], w: 'Kupfer ist edler, es gibt keine e⁻ an Zn²⁺ ab.' }] },
    { id: 'rx3', t: 'Die galvanische Zelle', learn: [
      'Eine <b>galvanische Zelle</b> liefert Strom. Zwei Metalle stehen in ihren Salzlösungen, getrennt durch eine <b>poröse Wand</b>.',
      'Das <b>unedle Metall = Minuspol</b> (gibt Elektronen ab, Oxidation): Zn → Zn²⁺ + 2 e⁻<br>Das <b>edle Metall = Pluspol</b> (Reduktion): Cu²⁺ + 2 e⁻ → Cu',
      'Die Elektronen fließen <b>im Draht</b> von Minus (Zink) nach Plus (Kupfer). Das Zinkblech wird <b>leichter</b>, das Kupferblech <b>schwerer</b>.<br>Je weiter die Metalle in der Redoxreihe auseinander, desto <b>mehr Spannung</b>.'],
      qs: [
        { q: 'Zink-Kupfer-Zelle: Was ist der Minuspol?', a: ['Zink', 'Kupfer', 'die poröse Wand'], w: 'Unedel = Minuspol.' },
        { q: 'Was passiert am Pluspol?', a: ['Cu²⁺ + 2 e⁻ → Cu (Reduktion)', 'Zn → Zn²⁺ + 2 e⁻', 'gar nichts'], w: 'Am Pluspol nehmen die Kupfer-Ionen Elektronen auf.' },
        { q: 'Wodurch fließen die Elektronen?', a: ['durch den Draht', 'durch die poröse Wand', 'durch die Luft'], w: 'Durch die Wand wandern nur Ionen.' },
        { q: 'Welches Blech wird leichter?', a: ['Zink', 'Kupfer', 'keins'], w: 'Zink-Atome gehen als Zn²⁺ in Lösung.' },
        { q: 'Wozu ist die poröse Wand?', a: ['trennt die Lösungen, lässt aber Ionen durch', 'hält alle Ionen auf', 'erzeugt den Strom'], w: 'Ladungsausgleich, damit der Stromkreis geschlossen ist.' },
        { q: 'Welche Zelle hat mehr Spannung?', a: ['Magnesium/Kupfer', 'Zink/Kupfer', 'Eisen/Kupfer'], w: 'Mg und Cu stehen am weitesten auseinander.' }] },
    { id: 'rx4', t: 'Elektrolyse', learn: [
      '<b>Elektrolyse</b> = eine Verbindung wird mit <b>Strom zerlegt</b>. Hier wird die Reaktion erzwungen (umgekehrt zur galvanischen Zelle).',
      '<b>Positive Ionen → zum Minuspol</b>, dort nehmen sie Elektronen auf (Reduktion).<br><b>Negative Ionen → zum Pluspol</b>, dort geben sie Elektronen ab (Oxidation).',
      'Beispiel Zinkiodid: Minuspol: Zn²⁺ + 2 e⁻ → Zn (grauer Belag). Pluspol: 2 I⁻ → I₂ + 2 e⁻ (braun).<br>⚠️ Falle: Bei der Elektrolyse ist am Minuspol die <b>Reduktion</b>!'],
      qs: [
        { q: 'Was ist Elektrolyse?', a: ['Zerlegung einer Verbindung mit Strom', 'Strom aus Zitronen', 'Lösen von Salz'], w: 'Strom zerlegt eine Verbindung.' },
        { q: 'Wohin wandern positive Ionen bei der Elektrolyse?', a: ['zum Minuspol', 'zum Pluspol', 'nirgendwohin'], w: 'Plus und Minus ziehen sich an.' },
        { q: 'Was passiert bei der Elektrolyse am Minuspol?', a: ['Reduktion', 'Oxidation', 'Verbrennung'], w: 'Die Ionen nehmen dort Elektronen auf.' },
        { q: 'Elektrolyse von Zinkiodid: Was entsteht am Pluspol?', a: ['Iod (braun)', 'Zink (grau)', 'Wasserstoff'], w: '2 I⁻ → I₂ + 2 e⁻.' },
        { q: 'Warum geht Elektrolyse nicht mit festem Salz?', a: ['Die Ionen sind im Gitter festgehalten', 'Salz ist zu schwer', 'Salz hat keine Ionen'], w: 'Ionen müssen beweglich sein: Lösung oder Schmelze.' }] },
    { id: 'rx5', t: 'Batterie, Akku, Brennstoffzelle', learn: [
      '<b>Batterie</b>: liefert Strom, nur <b>einmal</b> nutzbar.<br><b>Akku</b>: kann man <b>wieder aufladen</b>. Entladen = galvanische Zelle, Laden = Elektrolyse.',
      '<b>Brennstoffzelle</b>: 3 Schichten: Minuspol – Membran – Pluspol.<br>Minuspol: <b>H₂ → 2 H⁺ + 2 e⁻</b><br>Die H⁺ wandern durch die Membran zum Pluspol.',
      'Pluspol: <b>O₂ + 4 H⁺ + 4 e⁻ → 2 H₂O</b><br>Gesamt: <b>2 H₂ + O₂ → 2 H₂O</b>. Es entsteht nur <b>Wasser</b>!'],
      qs: [
        { q: 'Was kann ein Akku, was eine Batterie nicht kann?', a: ['wieder aufgeladen werden', 'Strom liefern', 'leuchten'], w: 'Akku = wiederaufladbar.' },
        { q: 'Beim Laden eines Akkus läuft ab …', a: ['eine Elektrolyse', 'eine Verbrennung', 'nichts'], w: 'Strom von außen erzwingt die Rückreaktion.' },
        { q: 'Welches Gas gibt in der Brennstoffzelle am Minuspol Elektronen ab?', a: ['Wasserstoff', 'Sauerstoff', 'Kohlenstoffdioxid'], w: 'H₂ → 2 H⁺ + 2 e⁻.' },
        { q: 'Was entsteht in der Brennstoffzelle?', a: ['Wasser', 'CO₂', 'Salz'], w: '2 H₂ + O₂ → 2 H₂O.' }] },
    { id: 'rx6', t: 'Galvanisieren', learn: [
      '<b>Galvanisieren</b> = einen Gegenstand mit Strom mit Metall überziehen (z. B. verkupfern, verchromen).',
      'Der <b>Gegenstand</b> kommt an den <b>Minuspol</b>. Ein <b>Blech aus dem Überzugsmetall</b> kommt an den <b>Pluspol</b>. Dazu eine Salzlösung des Metalls.',
      'Pluspol: Cu → Cu²⁺ + 2 e⁻ (Blech löst sich)<br>Minuspol: Cu²⁺ + 2 e⁻ → Cu (Schicht auf dem Gegenstand)'],
      qs: [
        { q: 'Wo hängt der Gegenstand beim Galvanisieren?', a: ['am Minuspol', 'am Pluspol', 'außerhalb der Lösung'], w: 'Dort werden die Metall-Ionen zu Metall.' },
        { q: 'Was hängt am Pluspol?', a: ['ein Blech aus dem Überzugsmetall', 'der Gegenstand', 'ein Thermometer'], w: 'Es liefert neue Ionen nach.' },
        { q: 'Galvanisieren ist eine Art …', a: ['Elektrolyse', 'galvanische Zelle', 'Verbrennung'], w: 'Strom wird von außen angelegt.' },
        { q: 'Wofür nutzt man Galvanisieren?', a: ['Rostschutz und Schmuck', 'Kochen', 'Batterie laden'], w: 'z. B. Verzinken, Verchromen, Vergolden.' }] },
  ] },
  { name: 'Salze', color: '#c2417f', tid: 't-sz', short: 'Salze', lessons: [
    { id: 'sz1', t: 'Was sind Salze?', learn: [
      '<b>Salze</b> bestehen aus <b>Ionen</b>: positive <b>Kationen</b> (meist Metall) und negative <b>Anionen</b>.',
      'Im festen Salz sitzen die Ionen ordentlich im <b>Ionengitter</b> (+ − + −). Sie halten durch die <b>Ionenbindung</b> zusammen (Plus zieht Minus an).'],
      qs: [
        { q: 'Woraus bestehen Salze?', a: ['aus Ionen', 'aus Molekülen wie Zucker', 'nur aus Metall'], w: 'Kationen + Anionen.' },
        { q: 'Wie heißt die Anordnung im festen Salz?', a: ['Ionengitter', 'Hauptkette', 'Halbzelle'], w: 'Regelmäßig in alle 3 Richtungen.' },
        { q: 'Was hält das Ionengitter zusammen?', a: ['Anziehung zwischen + und −', 'Klebstoff', 'Wasser'], w: 'Ionenbindung = elektrostatische Anziehung.' }] },
    { id: 'sz2', t: 'Eigenschaften und Lösen', learn: [
      '<b>Hoher Schmelzpunkt</b>: Die Anziehung im Gitter ist sehr stark.<br><b>Spröde</b>: Verschiebt man die Schichten, liegen + neben + → Abstoßung → bricht.',
      '<b>Strom</b>: Festes Salz leitet <b>nicht</b>. Gelöst oder geschmolzen leitet es, weil die Ionen dann <b>frei beweglich</b> sind.',
      'Beim Lösen: <b>Dissoziation</b> = Ionen trennen sich. <b>Hydratisation</b> = Wassermoleküle lagern sich an (Hydrathülle).'],
      qs: [
        { q: 'Leitet festes Kochsalz Strom?', a: ['Nein', 'Ja', 'Nur nachts'], w: 'Ionen sitzen fest im Gitter.' },
        { q: 'Warum leitet Salzwasser Strom?', a: ['Die Ionen sind frei beweglich', 'Wasser ist ein Metall', 'Es ist warm'], w: 'Bewegliche geladene Teilchen leiten.' },
        { q: 'Warum zerspringt ein Salzkristall?', a: ['Gleiche Ladungen stoßen sich nach dem Verschieben ab', 'Er ist hohl', 'Er schmilzt'], w: '+ neben + → Abstoßung.' },
        { q: 'Wassermoleküle lagern sich an Ionen an. Das heißt …', a: ['Hydratisation', 'Oxidation', 'Galvanisieren'], w: 'Es entsteht eine Hydrathülle.' },
        { q: 'Die Ionen trennen sich beim Lösen. Das heißt …', a: ['Dissoziation', 'Reduktion', 'Elektrolyse'], w: 'Dissoziation = Auseinandergehen.' }] },
    { id: 'sz3', t: 'Die wichtigen Ionen', learn: [
      'Ladung aus dem Periodensystem: <b>Na⁺, K⁺</b> (1+) · <b>Mg²⁺, Ca²⁺, Zn²⁺</b> (2+) · <b>Al³⁺</b> (3+)<br><b>Cl⁻</b> Chlorid · <b>O²⁻</b> Oxid · <b>S²⁻</b> Sulfid',
      'Säurereste (bleiben als Gruppe zusammen):<br><b>SO₄²⁻ Sulfat</b> · <b>NO₃⁻ Nitrat</b> (nur einfach minus!) · <b>CO₃²⁻ Carbonat</b> · <b>PO₄³⁻ Phosphat</b>'],
      qs: [
        { q: 'Welche Ladung hat das Aluminium-Ion?', a: ['Al³⁺', 'Al³⁻', 'Al⁺'], w: 'Metall = positiv, 3 Elektronen abgegeben.' },
        { q: 'Wie lautet Nitrat?', a: ['NO₃⁻', 'NO³⁻', 'NO₃²⁻'], w: 'Nitrat ist nur einfach negativ.' },
        { q: 'Wie lautet Sulfat?', a: ['SO₄²⁻', 'SO₄⁻', 'S²⁻'], w: 'S²⁻ ist Sulfid, nicht Sulfat!' },
        { q: 'Welches Ion ist Carbonat?', a: ['CO₃²⁻', 'PO₄³⁻', 'Cl⁻'], w: 'Carbonat von der Kohlensäure H₂CO₃.' },
        { q: 'Welche Ladung hat das Magnesium-Ion?', a: ['2+', '1+', '2−'], w: 'Mg²⁺.' }] },
    { id: 'sz4', t: 'Formeln aufstellen', learn: [
      'Regel: <b>Plus und Minus müssen zusammen 0 ergeben.</b>',
      'Na⁺ und Cl⁻: 1 + 1 → <b>NaCl</b><br>Mg²⁺ und Cl⁻: ein Mg braucht 2 Cl → <b>MgCl₂</b>',
      'Trick <b>„über Kreuz“</b>: Al³⁺ und O²⁻ → 2 Al und 3 O → <b>Al₂O₃</b>.<br>Braucht man eine Gruppe mehrmals, kommt sie in <b>Klammern</b>: <b>Al₂(SO₄)₃</b>, <b>Ca(NO₃)₂</b>.'],
      qs: [
        { q: 'Formel von Magnesiumchlorid?', a: ['MgCl₂', 'MgCl', 'Mg₂Cl'], w: 'Mg²⁺ braucht zwei Cl⁻.' },
        { q: 'Formel von Aluminiumoxid?', a: ['Al₂O₃', 'Al₃O₂', 'AlO'], w: 'Über Kreuz: 2·(3+) = 6, 3·(2−) = 6.' },
        { q: 'Formel von Natriumsulfat?', a: ['Na₂SO₄', 'NaSO₄', 'Na(SO₄)₂'], w: 'SO₄²⁻ braucht zwei Na⁺.' },
        { q: 'Formel von Calciumnitrat?', a: ['Ca(NO₃)₂', 'CaNO₃', 'CaNO₃₂'], w: 'Ca²⁺ braucht zwei NO₃⁻ → Klammer.' },
        { q: 'Formel von Aluminiumsulfat?', a: ['Al₂(SO₄)₃', 'AlSO₄', 'Al₃(SO₄)₂'], w: '2·(3+) = 6 und 3·(2−) = 6.' },
        { q: 'Wie heißt NaCl?', a: ['Natriumchlorid', 'Natriumchlor', 'Kochchlorat'], w: 'Metall + Nichtmetall mit -id.' }] },
    { id: 'sz5', t: 'Wie Salze entstehen', learn: [
      'Vier Wege:<br>1) <b>Säure + Lauge → Salz + Wasser</b><br>2) <b>Metall + Nichtmetall → Salz</b>',
      '3) <b>Metall + Säure → Salz + Wasserstoff</b> (nur unedle Metalle!)<br>4) <b>Metalloxid + Säure → Salz + Wasser</b>',
      'Beispiele: HCl + NaOH → NaCl + H₂O · Zn + 2 HCl → ZnCl₂ + H₂ · ZnO + 2 HCl → ZnCl₂ + H₂O'],
      qs: [
        { q: 'Säure + Lauge → ?', a: ['Salz + Wasser', 'Salz + Wasserstoff', 'nur Salz'], w: 'Neutralisation.' },
        { q: 'Metall + Säure → ?', a: ['Salz + Wasserstoff', 'Salz + Wasser', 'Metalloxid'], w: 'z. B. Mg + 2 HCl → MgCl₂ + H₂.' },
        { q: 'Metalloxid + Säure → ?', a: ['Salz + Wasser', 'Salz + Wasserstoff', 'Lauge'], w: 'z. B. CuO + H₂SO₄ → CuSO₄ + H₂O.' },
        { q: 'Warum reagiert Kupfer nicht mit Salzsäure?', a: ['Kupfer ist edel', 'Kupfer ist zu groß', 'Salzsäure ist zu kalt'], w: 'Nur unedle Metalle reagieren mit Säuren.' },
        { q: 'Wie weist man Wasserstoff nach?', a: ['Knallgasprobe', 'Glimmspanprobe', 'Kalkwasser'], w: 'Es ploppt.' }] },
  ] },
];

for (const [ui, ls] of Object.entries(EXTRA)) UNITS[ui].lessons.push(...ls);
for (const [ui, ls] of Object.entries(LESSONS)) UNITS[ui].lessons.push(...ls);
UNITS.forEach((u) => u.lessons.forEach((l) => { if (MORE[l.id]) l.qs.push(...MORE[l.id]); }));

export const CHEM = {
  key: 'chemCourse', title: 'Chemie-Kurs', units: UNITS, svg: SVG, subj: /chem/i, migrate: true,
  typeHint: 'Tipp: Tiefgestellte Zahlen und Hochzahlen einfach normal tippen (C4H10, Ca2+). Groß/Klein ist egal.',
};
export function openChemCourse() { return openCourse(CHEM); }
