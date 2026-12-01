// Chemie-Kurs: Lernpfad wie eine Sprach-App. Kurze Erklärung → Antipp-Fragen mit sofortigem Feedback.
// Fortschritt in localStorage (chemCourse). Falsche Fragen kommen am Ende der Lektion noch einmal.
import { h } from './ui.js';
import { EXTRA } from './chemcourse2.js';
import { MORE, LESSONS, shortOf, tinyOf } from './chemcourse3.js';
import { SVG } from './chemsvg.js';

const KEY = 'chemCourse';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { done: {}, xp: 0 }; } catch { return { done: {}, xp: 0 }; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

// q: Frage, a: [richtig, falsch, falsch …], w: kurze Erklärung (wird nach der Antwort gezeigt), m: Strukturbild (optional)
const UNITS = [
  { name: 'Start: Die Bausteine', color: '#5b6cff', lessons: [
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
  { name: 'Alkane', color: '#16a37f', lessons: [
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
  { name: 'Elektronen wandern: Redox', color: '#e0812a', lessons: [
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
  { name: 'Salze', color: '#c2417f', lessons: [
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
UNITS.forEach((u) => u.lessons.forEach((l) => l.qs.forEach((q, i) => { q.k = l.id + ':' + i; q.src = l; })));
const ALL = UNITS.flatMap((u, ui) => u.lessons.map((l, li) => ({ ...l, unit: ui, color: u.color })));
const FINAL = { id: 'final', t: 'Abschluss-Test', color: '#1f2a44', learn: ['Jetzt kommt alles gemischt – wie in der Arbeit. 15 Fragen aus allen Lektionen. Du schaffst das!'], pick: () => shuffle(ALL.flatMap((x) => x.qs)).slice(0, 15) };
// Stufen je Thema (Einheit 1–3): wenig → keine Hilfe. help: 1 Erklärung+Hilfe · 2 weniger Hilfe · 3 Hinweise · 4 Tipp-Knopf · 5 Tipp nur auf Wunsch (zählt als Hilfe)
const STG = [
  { n: 5, name: 'Mit Erklärung und Hilfe', help: 1, q: 8 },
  { n: 6, name: 'Weniger Hilfe', help: 2, q: 8 },
  { n: 7, name: 'Nur noch Hinweise', help: 3, q: 8 },
  { n: 10, name: 'Nur noch Tipps', help: 4, q: 8 },
  { n: 12, name: 'Ohne Hilfe – Tipp auf Wunsch', help: 5, q: 10 },
];
const seenOf = (st, q) => (st.seen && st.seen[q.k]) || 0;
// am wenigsten gesehene Fragen zuerst, falsche bevorzugt
function pickFrom(qs, n) {
  const st = load(); const w = new Set(st.wrong || []);
  return shuffle(qs).sort((a, b) => (seenOf(st, a) - (w.has(a.k) ? 1 : 0)) - (seenOf(st, b) - (w.has(b.k) ? 1 : 0))).slice(0, n);
}
function groups(arr, n) { const out = []; for (let i = 0; i < n; i++) out.push(arr.slice(Math.floor((i * arr.length) / n), Math.max(Math.floor(((i + 1) * arr.length) / n), Math.floor((i * arr.length) / n) + 1))); return out; }
const STAGED = {};
UNITS.forEach((u, ui) => {
  if (ui === 0) return;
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
        pick: () => pickFrom(gl.flatMap((x) => x.qs), g.q) });
    }
  });
  STAGED[ui] = list;
});
const unitQs = (ui) => ALL.filter((x) => x.unit === ui).flatMap((x) => x.qs);
const QBYKEY = () => new Map(ALL.flatMap((x) => x.qs).map((q) => [q.k, q]));
const TRAIN = [
  { id: 't-fehler', t: 'Meine Fehler', color: '#e0453a', learn: ['Hier kommen genau die Fragen, die du schon mal falsch hattest. Jede, die du jetzt richtig beantwortest, verschwindet aus der Liste.'], pick: () => { const m = QBYKEY(); return shuffle((load().wrong || []).map((k) => m.get(k)).filter(Boolean)).slice(0, 15); } },
  { id: 't-alk', t: 'Schnelltest Alkane', color: '#16a37f', learn: ['10 gemischte Fragen zu Alkanen.'], pick: () => shuffle(unitQs(1)).slice(0, 10) },
  { id: 't-rx', t: 'Schnelltest Redox & Strom', color: '#e0812a', learn: ['10 gemischte Fragen zu Redox, Zellen, Elektrolyse.'], pick: () => shuffle(unitQs(2)).slice(0, 10) },
  { id: 't-sz', t: 'Schnelltest Salze', color: '#c2417f', learn: ['10 gemischte Fragen zu Salzen.'], pick: () => shuffle(unitQs(3)).slice(0, 10) },
  { id: 't-morgen', t: 'Morgen-Check (15 Fragen)', color: '#7a4fd6', learn: ['Für morgen früh vor der Arbeit: 15 Fragen, zuerst deine Fehler, dann gemischt aus allem – mit Bildern und Schreibaufgaben.'], pick: () => {
    const m = QBYKEY(); const wr = shuffle((load().wrong || []).map((k) => m.get(k)).filter(Boolean)).slice(0, 6);
    const rest = shuffle(ALL.flatMap((x) => x.qs).filter((q) => !wr.includes(q)));
    const img = rest.filter((q) => q.img).slice(0, 2), typ = rest.filter((q) => q.t === 'type' && !q.img).slice(0, 3);
    const more = rest.filter((q) => !img.includes(q) && !typ.includes(q));
    return shuffle([...wr, ...img, ...typ, ...more.slice(0, 15 - wr.length - img.length - typ.length)]);
  } },
  { id: 't-probe', t: 'Probetest (20 Fragen)', color: '#1f2a44', learn: ['Wie eine kleine Klassenarbeit: 20 Fragen aus allem. Jedes Mal andere Fragen!'], pick: () => shuffle(ALL.flatMap((x) => x.qs)).slice(0, 20) },
];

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
.cc-reset{margin:26px auto 0;display:block;border:0;background:none;color:var(--muted,#888);font:inherit;font-size:14px;text-decoration:underline}
`;
  document.head.append(s);
}

function shell(title, right) {
  root.innerHTML = '';
  const top = h('div.cc-top', null, h('button.cc-x', { 'aria-label': 'Schließen', text: '✕', on: { click: () => (title === null ? close() : openPath()) } }), right);
  root.append(top);
  return top;
}

export function openChemCourse() {
  css();
  root?.remove();
  root = h('div.cc');
  document.body.append(root);
  openPath();
}
function close() { root?.remove(); root = null; }

function openPath() {
  const st = load();
  shell(null, h('div.cc-tt', { text: 'Chemie-Kurs' }));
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
  sc.append(h('div.cc-unit', { style: { background: '#1f2a44' } }, 'Training', h('small', { text: 'Immer offen – für die Wiederholung' })));
  sc.append(h('div.cc-train', null, ...TRAIN.filter((t) => t.id !== 't-fehler' || nw).map((t) => h('button.cc-tbtn', { style: { background: t.color }, on: { click: () => startLesson(t) } },
    t.id === 't-fehler' ? `Meine Fehler (${nw})` : t.t, h('small', { text: st.done[t.id] ? '★'.repeat(st.done[t.id]) + '☆'.repeat(3 - st.done[t.id]) : 'noch nicht gemacht' })))));
  // alte Spielstände: alle alten Lektionen einer Einheit fertig → Stufe 1 gilt als geschafft
  if (!st.migr) { st.migr = 1; for (const ui in STAGED) if (UNITS[ui].lessons.every((l) => st.done[l.id])) STAGED[ui].filter((l) => l.stage === 0).forEach((l) => { st.done[l.id] = st.done[l.id] || 2; }); save(st); }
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
  sc.append(h('button.cc-reset', { text: 'Fortschritt zurücksetzen', on: { click: () => { if (confirm('Fortschritt im Chemie-Kurs löschen?')) { save({ done: {}, xp: 0, wrong: [] }); openPath(); } } } }));
  root.append(sc);
  // zur ersten offenen Lektion scrollen
  setTimeout(() => { const n = [...sc.querySelectorAll('.cc-node')].find((x) => x.querySelector('.cc-dot')?.textContent === '★'); n?.scrollIntoView({ block: 'center' }); }, 30);
}

const HELPTAG = { 3: 'Stufe 3: nur Hinweise', 4: 'Stufe 4: Tipps per Knopf', 5: 'Stufe 5: ohne Hilfe – Tipp nur, wenn du ihn brauchst' };
function startLesson(l) {
  const qs = l.pick ? l.pick() : shuffle(l.qs);
  if (!qs.length) { openPath(); return; }
  const steps = [...l.learn.map((t) => ({ learn: t })), ...qs.map((q) => ({ q }))];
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
  if (q.img && SVG[q.img]) body.append(html('div.cc-img', SVG[q.img]));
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
  if (q.t === 'type') {
    const inp = h('input.cc-in', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'Hier schreiben (Tastatur oder Pencil)' });
    inp.addEventListener('input', () => { go.disabled = !inp.value.trim(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !go.disabled) go.click(); });
    body.append(inp, h('div.cc-hint', { text: 'Tipp: Tiefgestellte Zahlen und Hochzahlen einfach normal tippen (C4H10, Ca2+). Groß/Klein ist egal.' }));
    setTimeout(() => inp.focus(), 50);
    rightText = q.ans[0];
    check = () => { inp.disabled = true; const r = typedOk(inp.value, q.ans); inp.classList.add(r ? 'ok' : 'bad'); return r; };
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
    rightText = q.seq.join(' ');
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
      if (!right) { S.wrong++; if (!S.q2) S.q2 = new Set(); if (!S.q2.has(q)) { S.q2.add(q); S.steps.push({ q }); S.total++; S.firstTry--; } go.classList.add('red'); }
      go.textContent = 'Weiter'; go.disabled = false;
      if (navigator.vibrate) navigator.vibrate(right ? 15 : [30, 40, 30]);
      return;
    }
    S.i++; step(S);
  };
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
function typedOk(val, answers) {
  return answers.some((ans) => {
    const charge = /[+]|\d-$|^\d+$/.test(ans) || /[A-Z][a-z]?\d*[+-]$/.test(ans);
    const a = normT(ans, charge), v = normT(val, charge);
    if (a === v) return true;
    const nonLetters = (x) => x.replace(/[a-zäöüß]/g, '');
    if (nonLetters(a) !== nonLetters(v)) return false;
    const letters = a.replace(/[^a-zäöüß]/g, '');
    const tol = letters.length >= 5 ? 1 : 0;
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
  const msg = stars === 3 ? 'Perfekt! Das sitzt.' : stars === 2 ? 'Gut gemacht! Die Fehler hast du am Ende schon wiederholt.' : 'Geschafft! Mach die Lektion gern noch einmal – beim zweiten Mal geht es leichter.';
  const body = h('div.cc-body', null, h('div.cc-end', null,
    h('div.big', { text: stars === 3 ? '🏆' : stars === 2 ? '🎉' : '💪' }),
    h('h2', { text: 'Lektion geschafft!' }),
    h('p', { text: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} · +${xp} XP · ${Math.max(0, S.firstTry)} von ${n} beim ersten Versuch richtig` }),
    h('p', { text: msg })));
  const go = h('button.cc-go', { text: 'Weiter zum Lernpfad', on: { click: openPath } });
  root.append(body, h('div.cc-foot', null, go));
}
export { typedOk as _typedOk };
