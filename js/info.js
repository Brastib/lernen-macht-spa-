// Für Testpersonen: Einführung, Feedback, Testliste, Datenschutz, Nutzungsbedingungen, Impressum.
// Wichtig: Nichts hier wird von selbst verschickt. Rechtliche Angaben, die fehlen, stehen sichtbar als „OFFEN“ da.
import { h, icon, sheet, toast, saveFile } from './ui.js';

const INTRO = 'introGesehen';
const merke = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* egal */ } };
const lies = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };

// Die letzten Programmfehler (nur im Arbeitsspeicher), damit ein Feedback sie mitschicken kann
const fehler = [];
const notiere = (t) => { fehler.push(`${new Date().toISOString().slice(11, 19)} ${String(t).slice(0, 160)}`); if (fehler.length > 5) fehler.shift(); };
addEventListener('error', (e) => notiere(`${e.message} (${String(e.filename || '').split('/').pop()}:${e.lineno || 0})`));
addEventListener('unhandledrejection', (e) => notiere((e.reason && e.reason.message) || e.reason));

// ---------- Einführung ----------
const SCHRITTE = [
  ['book', 'Deine Schulsachen', 'Unter „Lernen“ legst du Fächer an. Darin liegen Bücher, Hefte und Mappen.'],
  ['camera', 'Scannen und schreiben', 'Mit „Scannen“ fotografierst du ein Blatt. Du kannst darauf mit Finger oder Stift schreiben.'],
  ['save', 'Alles bleibt auf diesem Gerät', 'Es gibt kein Konto und keine Cloud. Mach ab und zu eine Sicherung (Einstellungen), sonst kann etwas verloren gehen.'],
];
export function introSheet() {
  return sheet('Willkommen', (body, close) => {
    for (const [ic, titel, text] of SCHRITTE) body.append(h('div.setrow.infozeile', null, h('span.ptileic', null, icon(ic)), h('span', null, h('b', { text: titel }), h('small', { text }))));
    body.append(h('p.calm.small', { text: 'Etwas geht nicht oder fehlt? Einstellungen → „Feedback geben“.' }),
      h('div.dlgactions', null, h('button.btn', { text: 'Überspringen', on: { click: () => close(false) } }), h('button.btn.primary', { text: 'Los geht’s', on: { click: () => close(true) } })));
  });
}
// Nur beim allerersten Start ohne eigene Sachen; wer die App schon benutzt, wird nicht gestört
export async function ersterStart(db) {
  if (lies(INTRO)) return;
  const [faecher, seiten] = await Promise.all([db.listSubjects(), db.listAllPages()]);
  merke(INTRO, '1');
  if (faecher.length || seiten.length || lies('gProfiles') || document.querySelector('.dlgscrim, .joelfx')) return;
  await introSheet();
}

// ---------- Feedback ----------
const BEREICHE = ['Startseite', 'Fächer, Hefte, Dokumente', 'Scannen', 'Schreiben mit Stift', 'Planer und Noten', 'Werkzeuge und Rechner', 'Lernkarten und Kurse', 'Vertretungsplan', 'Spiele', 'Online spielen', 'Etwas anderes'];
export function feedbackText(f, version) {
  return [
    `Lern-App Feedback (Version ${version})`,
    `Bereich: ${f.bereich}`,
    `Problem oder Vorschlag: ${f.problem}`,
    `Erwartet: ${f.erwartet || '-'}`,
    `Passiert ist: ${f.passiert || '-'}`,
    `Zeitpunkt: ${new Date().toLocaleString('de-DE')}`,
    `Gerät/Browser: ${navigator.userAgent}`,
    `Bildschirm: ${innerWidth}×${innerHeight}, Touch: ${navigator.maxTouchPoints > 0 ? 'ja' : 'nein'}`,
    `Online: ${navigator.onLine ? 'ja' : 'nein'}`,
    fehler.length ? `Programmfehler:\n- ${fehler.join('\n- ')}` : 'Programmfehler: keine bemerkt',
  ].join('\n');
}
export function feedbackSheet(version) {
  return sheet('Feedback geben', (body, close) => {
    const wahl = h('select.input', null, ...BEREICHE.map((b) => h('option', { text: b })));
    const feld = (label, zeilen) => { const t = h('textarea.input', { rows: zeilen, maxlength: 2000 }); return [h('label.infofeld', null, h('span.fieldlabel', { text: label }), t), t]; };
    const [p, problem] = feld('Was ist das Problem oder deine Idee?', 3);
    const [e, erwartet] = feld('Was hast du erwartet? (freiwillig)', 2);
    const [q, passiert] = feld('Was ist stattdessen passiert? (freiwillig)', 2);
    const bild = h('input.input', { type: 'file', accept: 'image/*' });
    const senden = async () => {
      if (!problem.value.trim()) { toast('Schreib kurz, worum es geht.'); problem.focus(); return; }
      const text = feedbackText({ bereich: wahl.value, problem: problem.value.trim(), erwartet: erwartet.value.trim(), passiert: passiert.value.trim() }, version);
      const foto = bild.files[0];
      const dateien = [new File([text], 'lernapp-feedback.txt', { type: 'text/plain' }), ...(foto ? [foto] : [])];
      try {
        if (navigator.share && navigator.canShare && navigator.canShare({ files: dateien })) { await navigator.share({ files: dateien, title: 'Lern-App Feedback' }); close(true); return; }
      } catch (err) { if (err && err.name === 'AbortError') return; }
      // Kein Teilen-Menü: Text als Datei speichern (Screenshot bitte selbst mit anhängen)
      if (await saveFile('lernapp-feedback.txt', new Blob([text], { type: 'text/plain' }), 'text/plain')) { toast(foto ? 'Gespeichert. Häng den Screenshot selbst mit an.' : 'Gespeichert. Schick die Datei an die Person, die dir die App gegeben hat.', 5000); close(true); }
    };
    body.append(
      h('p.calm', { text: 'Es wird nichts automatisch verschickt. Du entscheidest im Teilen-Menü, an wen es geht. Schreib keine Namen oder privaten Schulsachen hinein.' }),
      h('label.infofeld', null, h('span.fieldlabel', { text: 'Bereich' }), wahl), p, e, q,
      h('label.infofeld', null, h('span.fieldlabel', { text: 'Screenshot (freiwillig)' }), bild),
      h('p.calm.small', { text: 'Dazu kommen: Gerät, Browser, Bildschirmgröße, Uhrzeit, App-Version und bemerkte Programmfehler.' }),
      h('div.dlgactions', null, h('button.btn', { text: 'Abbrechen', on: { click: () => close(false) } }), h('button.btn.primary', { text: 'Feedback teilen', on: { click: senden } })));
  }, { wide: true });
}

// ---------- Testliste ----------
export const TESTS = [
  'Fach, Heft und leeres Blatt anlegen', 'Mit Stift und Finger schreiben, radieren, rückgängig', 'App schließen und neu öffnen: Ist alles noch da?',
  'Ein Blatt scannen (Kamera und Foto)', 'PDF importieren und als PDF speichern', 'Seite verschieben, umbenennen, löschen',
  'Sicherung speichern und wieder laden', 'Hausaufgabe, Arbeit und Note eintragen', 'Rechner, Formeln und Einheiten',
  'Lernkarten anlegen und lernen', 'Eine Kurs-Lektion bis zum Ende', 'Ein Spiel allein und eins zu zweit',
  'Gerät drehen: passt alles auf den Bildschirm?', 'Flugmodus: Startet die App offline?',
];
export function testSheet() {
  return sheet('Testliste', (body) => {
    let ok = [];
    try { ok = JSON.parse(lies('testliste') || '[]'); if (!Array.isArray(ok)) ok = []; } catch (e) { ok = []; }
    for (const t of TESTS) {
      const c = h('input', { type: 'checkbox' });
      c.checked = ok.includes(t);
      c.addEventListener('change', () => { ok = c.checked ? [...ok, t] : ok.filter((x) => x !== t); merke('testliste', JSON.stringify(ok)); });
      body.append(h('label.infohaken', null, c, h('span', { text: t })));
    }
  });
}

// ---------- Rechtliches ----------
const SEITEN = {
  datenschutz: ['Datenschutz', [
    ['Stand', 'Entwurf für den geschlossenen Test. Noch nicht rechtlich geprüft. OFFEN: verantwortliche Person mit Anschrift und Kontakt.'],
    ['Auf deinem Gerät', 'Fächer, Seiten, Fotos, Notizen, Noten, Hausaufgaben, Lernkarten und Spielstände liegen nur im Speicher dieses Browsers. Sie sind nicht verschlüsselt und nicht durch ein Passwort geschützt: Wer das Gerät entsperrt, kann sie sehen.'],
    ['Aufrufen der App', 'Die App liegt auf GitHub Pages. GitHub sieht dabei wie jeder Webserver deine IP-Adresse.'],
    ['Online spielen', 'Nur wenn du es benutzt: Verbindungen laufen über den Vermittlungsdienst PeerJS, Server von Cloudflare und Google (STUN/TURN) und für Grubenfest über einen eigenen Cloudflare-Server. Mitspieler sehen Profilnamen, Profilbild und Punkte.'],
    ['Weltrangliste', 'Nur wenn du dich selbst einträgst: Freundescode, Profilname, Farbe, Profilbild und Punkte werden auf einem Cloudflare-Server gespeichert und sind für alle sichtbar. Nimm einen Spitznamen. OFFEN: Löschen ist in der App noch nicht möglich.'],
    ['Vertretungsplan', 'Nur wenn du ihn einrichtest: Die App fragt deinen eigenen Zwischenserver, der sich beim Schulportal Hessen anmeldet.'],
    ['Weitere Dienste', 'Die lokale KI und Bild-Erkennung laden beim ersten Benutzen Dateien von huggingface.co und cdn.jsdelivr.net, Wörterbücher kommen teils von raw.githubusercontent.com. Spracheingabe kann je nach Browser Ton an den Hersteller des Browsers senden.'],
    ['Keine Werbung', 'Die App hat keine Werbung und keine Besucher-Statistik.'],
    ['Löschen', 'Website-Daten im Browser löschen oder die App vom Home-Bildschirm entfernen löscht die Daten auf dem Gerät.'],
  ]],
  nutzung: ['Nutzungsbedingungen', [
    ['Stand', 'Entwurf für den geschlossenen Test. Noch nicht rechtlich geprüft.'],
    ['Testversion', 'Die App ist noch nicht fertig. Fehler und Datenverlust sind möglich. Heb wichtige Schulsachen auch woanders auf und mach Sicherungen.'],
    ['Lerninhalte', 'Kurse, Rechner und automatische Ergebnisse können falsch sein. Prüf wichtige Dinge mit Buch oder Lehrkraft.'],
    ['Fairness', 'Keine beleidigenden Namen. Lade nur Dinge, die du benutzen darfst.'],
    ['Minderjährige', 'OFFEN: ab welchem Alter getestet wird und wie die Eltern zustimmen.'],
  ]],
  impressum: ['Impressum und Kontakt', [
    ['Anbieter', 'OFFEN: Name und Anschrift der verantwortlichen Person.'],
    ['Kontakt', 'OFFEN: E-Mail-Adresse für Fragen und Löschwünsche.'],
    ['Hilfe beim Test', 'Nutze „Feedback geben“ und schick es an die Person, die dir die App gegeben hat.'],
  ]],
};
export function rechtSheet(key) {
  const [titel, absaetze] = SEITEN[key];
  return sheet(titel, (body) => { for (const [k, t] of absaetze) body.append(h('h4.infokopf', { text: k }), h('p', { text: t })); }, { wide: true });
}
