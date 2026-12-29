// C# läuft hier abgetrennt von der App (Worker). So bleibt die App bedienbar und „Stopp“ geht auch bei Endlosschleifen.
//   vendor/csharp = .NET + C#-Compiler über WebAssembly, gebaut aus tools/csharp.
//   Nachrichten: rein { code, eingaben?, live? }, { live }, { labor, nr, code } · raus { lade }, { bereit }, { text, farbe }, { leeren }, { lesen: id }, { fertig }, { kaputt }, { labor, erg }
import { dotnet } from '../vendor/csharp/dotnet.js';

const EINGABE = new URL('../csharp-eingabe', import.meta.url).href;
const lauf = Math.random().toString(36).slice(2);
let live = null;   // Spiele (js/dev/studio.js): Tasten und Zeiger als Text. lesen() gibt sofort den neuesten Stand zurück
let nr = 0, vorrat = null;   // vorrat: fertige Eingaben für geprüfte Aufgaben (Dev-Schule), dann wird nicht gefragt

// Console.ReadLine() muss warten können. Das geht im Worker nur mit einer blockierenden Anfrage;
// der Service Worker (sw.js) hält sie an, bis auf der Seite etwas eingegeben wurde.
function lesen() {
  if (live !== null) { const l = live; live = l.replace(/\|.*$/, '|'); return l; }   // hinter | stehen einmalige Dinge (gedrückt, losgelassen)
  if (vorrat) return vorrat.length ? vorrat.shift() : null;
  const id = lauf + '-' + (++nr);
  postMessage({ lesen: id });
  for (let fehl = 0; ;) {
    const x = new XMLHttpRequest();
    try { x.open('GET', EINGABE + '?id=' + id, false); x.send(); } catch (e) { x.weg = true; }
    if (!x.weg && x.status === 200 && x.getResponseHeader('X-Eingabe')) return x.responseText;
    if (!x.weg && x.status === 204) { fehl = 0; continue; }
    if (++fehl > 3) throw new Error('EINGABE_GEHT_NICHT');
  }
}

// Harte Abstürze (z. B. endlose Rekursion) schreibt .NET nur in die Konsole
let absturz = false;
for (const k of ['error', 'log', 'warn']) {
  const alt = console[k];
  console[k] = (...a) => { if (/StackOverflow|FATAL|OutOfMemory/.test(a.join(' '))) absturz = true; if (!absturz) alt.apply(console, a); };
}

let api = null;
const start = (async () => {
  const rt = await dotnet
    .withApplicationCulture('de-DE')
    .withConfig({ loadAllSatelliteResources: true })   // deutsche Fehlermeldungen
    .withModuleConfig({ onDownloadResourceProgress: (n, von) => postMessage({ lade: n, von }) })
    .create();
  rt.setModuleImports('app', {
    schreiben: (text, farbe) => postMessage({ text, farbe }),
    leeren: () => postMessage({ leeren: 1 }),
    lesen,
    beenden: () => postMessage({ kaputt: 'lauf', name: 'ExitStatus', text: '' }),
  });
  api = (await rt.getAssemblyExports(rt.getConfig().mainAssemblyName)).LernApp.Umgebung;
  postMessage({ bereit: 1 });
})();
start.catch((e) => postMessage({ kaputt: 'laden', text: String(e && e.message || e) }));

addEventListener('message', async (e) => {
  // Labor (Dev-Schule): Schritte, Zerlegen, Durchsehen. Antwort als JSON-Text
  if (e.data.labor) { vorrat = (e.data.eingaben || []).slice(); try { await start; postMessage({ labor: e.data.nr, erg: await api[e.data.labor](e.data.code) }); } catch (er) { postMessage({ labor: e.data.nr, erg: JSON.stringify({ art: 'geht nicht', text: String(er && er.message || er) }) }); } return; }
  if (e.data.code === undefined) { if (e.data.live !== undefined && live !== null) { const [a, b] = e.data.live.split('|'); live = a + '|' + (live.split('|')[1] || '') + (b || ''); } return; }
  live = e.data.live ?? null;
  vorrat = e.data.eingaben ? e.data.eingaben.slice() : null;
  try { await start; } catch (er) { return; }
  // Beendet sich .NET mitten im Programm, kommt nie eine Antwort. Darum regelmäßig nachsehen.
  let zu = false;
  const wache = setInterval(() => { try { api.Lebt(); } catch (er) { clearInterval(wache); if (!zu) { zu = true; postMessage({ kaputt: 'lauf', name: absturz ? 'Absturz' : 'ExitStatus', text: '' }); } } }, 300);
  try { postMessage({ fertig: JSON.parse(await api.Starten(e.data.code)) }); }
  catch (er) { if (!zu) postMessage({ kaputt: 'lauf', name: String(er && er.name), text: String(er && er.message || er) }); }
  zu = true; clearInterval(wache);
});
