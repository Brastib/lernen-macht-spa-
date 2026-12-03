// Alle Stufen-Kurse an einer Stelle: für Werkzeuge, Fach-Seite und Suche.
export const COURSES = [
  { id: 'chem', name: 'Chemie-Kurs', short: 'Chemie', emoji: '🧪', ic: 'atom', re: /chem/i, sub: 'Alkane, Redox, Salze', kw: 'chemie alkane redox salze ionen lektionen stufen', open: () => import('./chemcourse.js').then((m) => m.openChemCourse()) },
  { id: 'mathe', name: 'Mathe-Kurs', short: 'Mathe', emoji: '📐', ic: 'sigma', re: /mathe|mathematik/i, sub: 'KA Parabeln, Terme, Funktionen', kw: 'mathe gleichungen funktionen prozent potenzen pythagoras wahrscheinlichkeit lektionen stufen', open: () => import('./mathcourse.js').then((m) => m.openMathCourse()) },
  { id: 'physik', name: 'Physik-Kurs', short: 'Physik', emoji: '⚡', ic: 'phys', re: /physik/i, sub: 'Mechanik, Energie, Strom', kw: 'physik kraft energie strom spannung ohm licht linsen lektionen stufen', open: () => import('./physcourse.js').then((m) => m.openPhysCourse()) },
  { id: 'englisch', name: 'Englisch-Kurs', short: 'Englisch', emoji: '🇬🇧', ic: 'speak', re: /engl/i, sub: 'Verben, Zeiten, Vokabeln', kw: 'englisch vokabeln irregular verbs zeiten tenses grammatik if passiv lektionen stufen', open: () => import('./engcourse.js').then((m) => m.openEngCourse()) },
  { id: 'reli', name: 'Religion-Kurs', short: 'Religion', emoji: '✝️', ic: 'book', re: /reli/i, sub: 'Jesus, Hildegard, Kirche im NS', kw: 'religion reli jesus christus hildegard bingen bekennende kirche deutsche christen bonhoeffer lernkontrolle lektionen stufen', open: () => import('./relicourse.js').then((m) => m.openReliCourse()) },
];
export const courseFor = (subjectName) => COURSES.find((c) => c.re.test(subjectName || '')) || null;
