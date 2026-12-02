// Alle Stufen-Kurse an einer Stelle: für Werkzeuge, Fach-Seite und Suche.
export const COURSES = [
  { id: 'chem', name: 'Chemie-Kurs', short: 'Chemie', emoji: '🧪', ic: 'atom', re: /chem/i, sub: 'Alkane, Redox, Salze', kw: 'chemie alkane redox salze ionen lektionen stufen', open: () => import('./chemcourse.js').then((m) => m.openChemCourse()), def: () => import('./chemcourse.js').then((m) => m.CHEM) },
  { id: 'mathe', name: 'Mathe-Kurs', short: 'Mathe', emoji: '📐', ic: 'sigma', re: /mathe|mathematik/i, sub: 'Terme, Funktionen, Geometrie', kw: 'mathe gleichungen funktionen prozent potenzen pythagoras wahrscheinlichkeit lektionen stufen', open: () => import('./mathcourse.js').then((m) => m.openMathCourse()), def: () => import('./mathcourse.js').then((m) => m.MATHE) },
  { id: 'physik', name: 'Physik-Kurs', short: 'Physik', emoji: '⚡', ic: 'phys', re: /physik/i, sub: 'Mechanik, Energie, Strom', kw: 'physik kraft energie strom spannung ohm licht linsen lektionen stufen', open: () => import('./physcourse.js').then((m) => m.openPhysCourse()), def: () => import('./physcourse.js').then((m) => m.PHYSIK) },
  { id: 'englisch', name: 'Englisch-Kurs', short: 'Englisch', emoji: '🇬🇧', ic: 'speak', re: /engl/i, sub: 'Verben, Zeiten, Vokabeln', kw: 'englisch vokabeln irregular verbs zeiten tenses grammatik if passiv lektionen stufen', open: () => import('./engcourse.js').then((m) => m.openEngCourse()), def: () => import('./engcourse.js').then((m) => m.ENGLISCH) },
];
export const courseFor = (subjectName) => COURSES.find((c) => c.re.test(subjectName || '')) || null;
