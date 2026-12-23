// Welches Gerät? Einmal gefragt (beim ersten Öffnen der Spiele), gespeichert auf dem Gerät selbst, jederzeit änderbar.
// 'handy' = eigene Oberfläche + Sparprofil · 'ipad' = große Oberfläche, mittlere Grafik · 'pc' = volle Grafik
import { h, sheet, icon } from './ui.js';
export const GERAETE = [
  ['handy', 'Handy', 'Große Knöpfe, sparsame Grafik. Läuft am flüssigsten.', 'bolt'],
  ['ipad', 'iPad oder Tablet', 'Alles zum Antippen, gute Grafik.', 'book'],
  ['pc', 'PC oder Laptop', 'Volle Grafik, Maus und Tastatur.', 'code'],
];
export function geraet() { try { const v = JSON.parse(localStorage.getItem('gGeraet')); return GERAETE.some((g) => g[0] === v) ? v : null; } catch (e) { return null; } }
export function setGeraet(v) { try { if (geraet() !== v) { localStorage.removeItem('gErzLeist'); localStorage.removeItem('gErzStufe'); } localStorage.setItem('gGeraet', JSON.stringify(v)); } catch (e) { /* egal */ } }
export function rateGeraet() {   // Vorschlag, falls noch nichts gewählt ist
  try { const c = matchMedia('(pointer: coarse)').matches; if (!c) return 'pc'; return Math.min(screen.width, screen.height) < 600 ? 'handy' : 'ipad'; } catch (e) { return 'pc'; }
}
export const geraetName = () => { const g = GERAETE.find((q) => q[0] === geraet()); return g ? g[1] : 'Noch nicht gewählt'; };
export function geraetSheet() {
  const tip = rateGeraet(), cur = geraet();
  return sheet('Worauf spielst du?', (body, close) => {
    body.append(h('p', { text: 'Danach richten sich Knöpfe und Grafik in Erzbomber. Du kannst es später unter Werkzeuge, Einstellungen ändern.' }),
      h('div.themelist', null, ...GERAETE.map(([k, l, sub, ic]) => h('button.themeopt' + ((cur || tip) === k ? '.on' : ''), { 'data-geraet': k, on: { click: () => { setGeraet(k); close(k); } } }, h('span.ptileic', null, icon(ic)), h('span', null, h('b', { text: l + (!cur && tip === k ? ' (vermutlich das hier)' : '') }), h('small', { text: sub }))))));
  });
}
let offen = null;
export function frageGeraet() { if (geraet()) return Promise.resolve(geraet()); return offen || (offen = geraetSheet().then((v) => { offen = null; return v; })); }
