// C# im Code-Bereich: startet js/csharp-worker.js, zeigt Ausgabe, Eingabe und Fehler.
const HINWEISE = {
  CS1002: 'Am Ende der Zeile fehlt ein Semikolon ;',
  CS1003: 'Oft fehlt am Ende der Zeile ein Semikolon ;',
  CS1513: 'Es fehlt eine schließende Klammer }.',
  CS1514: 'Es fehlt eine öffnende Klammer {.',
  CS1022: 'Es gibt eine Klammer } zu viel.',
  CS1026: 'Es fehlt eine schließende Klammer ).',
  CS1010: 'Ein Text ist nicht zu Ende: Es fehlt ein Anführungszeichen ".',
  CS1012: 'Einfache Anführungszeichen sind nur für ein Zeichen. Für Text nimm ".',
  CS0103: 'Diesen Namen kennt das Programm nicht. Tippfehler, Groß- und Kleinschreibung oder noch nicht angelegt?',
  CS0246: 'Diesen Typ gibt es nicht. Tippfehler oder fehlt oben ein using?',
  CS0117: 'Diesen Befehl gibt es dort nicht. Achte auf Groß- und Kleinschreibung.',
  CS1061: 'Das gibt es bei diesem Typ nicht. Achte auf Groß- und Kleinschreibung.',
  CS0029: 'Die Typen passen nicht. Aus Text wird mit int.Parse(…) eine Zahl, aus einer Zahl mit .ToString() ein Text.',
  CS0266: 'Hier geht etwas verloren, zum Beispiel Kommastellen. Mit (int) davor wandelst du bewusst um.',
  CS0165: 'Die Variable hat noch keinen Wert.',
  CS0128: 'Diesen Namen gibt es schon. Beim zweiten Mal den Typ (int, string …) weglassen.',
  CS0161: 'Die Methode muss auf jedem Weg etwas mit return zurückgeben.',
  CS5001: 'Es gibt keinen Startpunkt. Schreib Befehle direkt in die Datei oder eine Methode static void Main().',
  FormatException: 'Der Text ist keine gültige Zahl. Mit int.TryParse(…) kannst du das vorher prüfen.',
  DivideByZeroException: 'Durch 0 teilen geht nicht.',
  IndexOutOfRangeException: 'Der Platz im Array ist nicht da. Gezählt wird ab 0.',
  ArgumentOutOfRangeException: 'Der Platz in der Liste ist nicht da. Gezählt wird ab 0.',
  NullReferenceException: 'Etwas ist leer (null), wird aber benutzt.',
  KeyNotFoundException: 'Diesen Schlüssel gibt es im Dictionary nicht.',
  InvalidCastException: 'Dieser Wert lässt sich nicht in den Typ umwandeln.',
  OverflowException: 'Die Zahl ist zu groß oder zu klein für den Typ.',
  PlatformNotSupportedException: 'Das geht im Browser nicht. Statt task.Wait() oder .Result nimm await, statt neuer Threads nimm Task und await.',
  ZuVielAusgabe: 'Prüf, ob deine Schleife irgendwann aufhört.',
};

// Viele kleine Ausgaben sammeln und einmal pro Bild zeigen, sonst ruckelt die Seite
function gesammelt(ui) {
  let teile = [], bild = 0;
  const raus = () => { cancelAnimationFrame(bild); bild = 0; const t = teile; teile = []; for (const [s, k] of t) ui.aus(s, k); };
  return { ...ui,
    aus(s, k = '') { const l = teile[teile.length - 1]; if (l && l[1] === k) l[0] += s; else teile.push([s, k]); if (!bild) bild = requestAnimationFrame(raus); },
    leeren() { raus(); ui.leeren(); }, stelle(...a) { raus(); ui.stelle(...a); }, frage() { raus(); return ui.frage(); }, raus };
}

let w = null, bereit = false, jetzt = null;
const antworten = new Map(), wartende = new Map();   // Eingaben je Nummer; bleiben liegen, bis der Lauf zu Ende ist

// Der Service Worker fragt nach einer Eingabe (siehe sw.js, csharp-eingabe)
navigator.serviceWorker?.addEventListener('message', (e) => {
  const id = e.data && e.data.csEingabe, port = e.ports && e.ports[0];
  if (!id || !port || !jetzt || !jetzt.ids.has(id)) return;
  if (antworten.has(id)) { port.postMessage({ text: antworten.get(id) }); return; }
  const t = setTimeout(() => { wartende.delete(id); port.postMessage({ spaeter: 1 }); }, 8000);
  wartende.set(id, (text) => { clearTimeout(t); port.postMessage({ text }); });
});

function neuerWorker() {
  bereit = false;
  w = new Worker(new URL('./csharp-worker.js', import.meta.url), { type: 'module' });
  w.addEventListener('message', (e) => empfang(e.data));
  w.addEventListener('error', (e) => { e.preventDefault(); empfang({ kaputt: bereit ? 'lauf' : 'laden', text: e.message || '' }); });
}
const labore = new Map(); let laborNr = 0;
function weg() { if (w) w.terminate(); w = null; bereit = false; for (const f of labore.values()) f({ art: 'geht nicht', text: 'Das Programm wurde nicht fertig. Läuft irgendwo eine Schleife endlos?' }); labore.clear(); }
function ende() {
  const j = jetzt; if (j) j.ui.raus(); jetzt = null; antworten.clear(); wartende.clear();
  if (j) j.los();
}

// Stopp: Worker beenden, das klappt immer
export const csharpBereit = () => bereit;
export function stopCsharp() { if (!jetzt) return; weg(); ende(); }

const komma = (ms) => (ms / 1000).toFixed(1).replace('.', ',');

function empfang(d) {
  if (d.labor !== undefined) { const f = labore.get(d.labor); labore.delete(d.labor); f?.(JSON.parse(d.erg)); return; }
  if (d.bereit) { bereit = true; if (jetzt) jetzt.ui.laden(null); return; }
  if (!jetzt) { if (d.kaputt) weg(); return; }
  const { ui } = jetzt;
  if (d.lade !== undefined) ui.laden(d.lade, d.von);
  else if (d.farbe === 99) { ui.raus(); ui.roh?.(d.text); }   // Daten statt Text: Roboter und Spiele-Studio
  else if (d.text !== undefined && !d.kaputt) ui.aus(d.text, 'cs' + d.farbe);
  else if (d.leeren) ui.leeren();
  else if (d.lesen) {
    const id = d.lesen;
    jetzt.ids.add(id);
    ui.frage().then((t) => { if (!jetzt || !jetzt.ids.has(id)) return; antworten.set(id, t); const f = wartende.get(id); if (f) { wartende.delete(id); f(t); } });
  } else if (d.fertig) { if (ui.fertig) ui.fertig(d.fertig); else zeigen(d.fertig, ui); ende(); }
  else if (d.kaputt) {
    weg();
    if (d.kaputt === 'laden') ui.aus('C# konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.\n' + (d.text ? '(' + d.text + ')\n' : ''), 'err');
    else if (d.name === 'ExitStatus') ui.aus('\nProgramm mit Environment.Exit beendet.\n', 'sys');
    else if (/EINGABE_GEHT_NICHT/.test(d.text)) ui.aus('\nDie Eingabe ist gerade nicht bereit. Lade die App einmal neu und starte dann nochmal.\n', 'err');
    else {
      ui.aus('\nDas Programm ist abgestürzt.\n', 'err');
      ui.aus('Tipp: Ruft sich eine Methode immer wieder selbst auf? Oder wird eine Liste endlos größer?\n', 'hint');
    }
    ende();
  }
}

function zeigen(r, ui) {
  const fehler = r.meldungen.filter((m) => m.fehler), warn = r.meldungen.filter((m) => !m.fehler);
  if (r.art !== 'ok') ui.aus('\n');
  const gezeigt = new Set();
  for (const m of fehler) {
    ui.stelle(m.zeile, m.spalte, 'err');
    ui.aus((r.art === 'absturz' ? m.id + ': ' : '') + m.text + (r.art === 'schreibfehler' ? ` (${m.id})` : '') + '\n', 'err');
    if (HINWEISE[m.id] && !gezeigt.has(m.id)) { gezeigt.add(m.id); ui.aus('Tipp: ' + HINWEISE[m.id] + '\n', 'hint'); }
  }
  for (const m of warn) { ui.stelle(m.zeile, m.spalte, 'warn'); ui.aus('Hinweis: ' + m.text + '\n', 'warn'); }
  if (r.art === 'ok') ui.aus(`\n✓ Fertig (${komma(r.ms)} s)\n`, 'sys');
  else if (r.art === 'schreibfehler') ui.aus('\nDas Programm wurde nicht gestartet.\n', 'sys');
}

// ui: { aus(text, klasse), laden(n, von), leeren(), frage() → Promise<string>, stelle(zeile, spalte, klasse) }
// eingaben: Liste fertiger Eingaben; ohne sie wird auf der Seite gefragt
// live: Startzustand für Spiele; danach schickt liveCsharp() Tasten und Zeiger. ui.roh(text) bekommt die Bilder, ui.fertig(r) das Ergebnis
export const liveCsharp = (t) => { if (jetzt && bereit) w.postMessage({ live: t }); };
export const tippZu = (id) => HINWEISE[id] || '';
export function runCsharp(code, ui, eingaben = null, live = null) {
  if (jetzt) stopCsharp();
  return new Promise((los) => {
    jetzt = { ui: gesammelt(ui), los, ids: new Set() };
    if (!w) neuerWorker();
    if (!bereit) jetzt.ui.laden(0, 0);
    w.postMessage({ code, eingaben, live });
  });
}
// Labor: art = 'Schritte' (eigener Code mit Schritt-Ansicht), 'Zerlegen' (Wörter, Baum, Zwischencode), 'Durchsehen' (Code-Reviewer). Siehe tools/csharp/Labor.cs
export function laborCsharp(art, code, ms = 20000, eingaben = []) {
  if (jetzt) stopCsharp();
  return new Promise((los) => {
    const nr = ++laborNr; if (!w) neuerWorker(); const da = bereit;
    const t = setTimeout(() => { if (labore.has(nr)) weg(); }, da ? ms : ms + 60000);
    labore.set(nr, (x) => { clearTimeout(t); los(x); }); w.postMessage({ labor: art, nr, code, eingaben });
  });
}
