// Erzbomber – Cheat-Menü nur zum Testen (ab 6.18). Zum Abschalten für alle: DEV auf false stellen, dann gibt es keinen Weg hinein.
// Öffnen: Strg + Umschalt + D, oder in der Hilfe 7-mal schnell auf die Versionszeile tippen. Schließen: dieselbe Taste oder das ×.
// Vor dem ersten Cheat wird der echte Spielstand unter <Speicherplatz>_echt gesichert. „Testmodus beenden“ stellt ihn wieder her.
import { h } from './ui.js';
export const DEV = true;
const CSS = `.eb-dev { position:absolute; right:12px; top:70px; bottom:12px; width:min(380px,calc(100% - 24px)); z-index:30; overflow-y:auto; -webkit-overflow-scrolling:touch; background:#12161f; color:#e9edf5; padding:14px; box-sizing:border-box; box-shadow:0 0 0 2px #ff5a3c, 0 20px 50px rgba(0,0,0,.6); font:500 14px/1.35 var(--bf, system-ui); }
.eb-dev header { display:flex; align-items:center; gap:8px; position:sticky; top:-14px; background:#12161f; padding:8px 0; z-index:1; } .eb-dev header b { flex:1; font-size:17px; }
.eb-dev section { border-top:1px solid #2b3345; padding:10px 0 12px; } .eb-dev h5 { margin:0 0 8px; font-size:14px; color:#ffb52e; }
.eb-dev .r { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px; } .eb-dev button { min-height:38px; padding:0 11px; border:0; background:#2a3347; color:#fff; font:600 13.5px var(--bf, system-ui); cursor:pointer; } .eb-dev button:hover { background:#37425c; }
.eb-dev button.rot { background:#7a2530; } .eb-dev button.gr { background:#256b3c; } .eb-dev input, .eb-dev select { min-height:38px; width:130px; box-sizing:border-box; padding:0 9px; border:1px solid #3a4560; background:#0c0f16; color:#fff; font:600 14px var(--bf, system-ui); }
.eb-dev p { margin:0 0 8px; opacity:.75; font-size:13px; } .eb-devm { position:absolute; left:50%; top:6px; transform:translateX(-50%); z-index:5; background:#7a2530; color:#fff; font:700 12px/1 var(--bf, system-ui); padding:6px 10px; pointer-events:none; }`;

export function createDev(X) {
  const { root, S } = X; let el = null, sicher = null, taps = [];
  if (!DEV) return { toggle() {}, tap() {}, zeichen() {} };
  if (!document.getElementById('ebDevCss')) document.head.append(h('style', { id: 'ebDevCss', text: CSS }));
  function zeichen() { root.querySelectorAll('.eb-devm').forEach((e) => e.remove()); if (S.test) root.append(h('div.eb-devm', { text: 'TESTMODUS' })); }
  const cheat = (f) => () => { X.testmodus(); f(); X.nachher(); zeichen(); };
  const frage = (b, f) => (e) => { const q = e.currentTarget; if (sicher !== q) { sicher = q; const t = q.textContent; q.textContent = 'Wirklich? Nochmal tippen'; setTimeout(() => { if (sicher === q) sicher = null; q.textContent = t; }, 2600); return; } sicher = null; f(); };
  const K = (t, f, c = '') => h('button' + c, { type: 'button', text: t, on: { click: cheat(f) } });
  const KF = (t, f) => h('button.rot', { type: 'button', text: t, on: { click: frage(t, cheat(f)) } });
  const zahl = (ph) => h('input', { type: 'number', inputMode: 'numeric', placeholder: ph, 'aria-label': ph }), wert = (i) => { const v = Math.floor(+i.value); return Number.isFinite(v) ? Math.max(0, Math.min(1e12, v)) : 0; };
  const sel = (L) => h('select', null, ...L.map(([v, t]) => h('option', { value: v, text: t })));
  const R = (...k) => h('div.r', null, ...k);
  function bauen() {
    const g = zahl('Betrag'), pp = zahl('Punkte'), pl = zahl('Level'), kp = sel(X.kapitel.map((k, i) => [i, `${i + 1} ${k}`])), bo = sel(X.bomben.map((b) => [b.k, b.n])), ms = sel(X.ziele.map((z) => [z[1], z[2]]));
    return h('div.eb-dev', { on: { pointerdown: (e) => e.stopPropagation(), wheel: (e) => e.stopPropagation() } },
      h('header', null, h('b', { text: 'Cheat-Menü' }), h('button', { type: 'button', text: '×', title: 'Schließen', on: { click: toggle } })),
      h('p', { text: 'Vor dem ersten Cheat wird dein echter Spielstand gesichert. Im Testmodus geben Meilensteine keine Belohnung.' }),
      h('section', null, h('h5', { text: 'Münzen' }), R(...[1e3, 1e4, 1e5, 1e6].map((v) => K('+' + v.toLocaleString('de-DE'), () => X.geld(S.money + v)))), R(g, K('Dazu', () => X.geld(S.money + wert(g))), K('Weg', () => X.geld(S.money - wert(g))), K('Genau so viel', () => X.geld(wert(g))))),
      h('section', null, h('h5', { text: 'Fortschritt' }), R(K('Alle Bomben', X.alleBomben), K('Alle Upgrades', X.alleUpgrades), K('Alle Minen', X.alleMinen), K('Volle Power-ups', X.powerups)),
        R(pp, K('Prestigepunkte dazu', () => X.punkte(wert(pp)))), R(pl, K('Prestige-Level setzen', () => X.level(Math.min(999, wert(pl))))), R(KF('Prestige zurücksetzen', X.prestigeWeg)),
        R(kp, K('Story hier starten', () => X.story(+kp.value))), R(K('Aktuelles Ziel erfüllen', X.missionFertig)), R(ms, K('Meilenstein-Fortschritt auf 90 %', () => X.zielFast(ms.value)), K('Meilenstein erfüllen (Probe)', () => X.zielFast(ms.value, 1)))),
      h('section', null, h('h5', { text: 'Bomben testen' }), R(bo, K('Bombe abwerfen', () => X.abwurf(bo.value)), K('Alle 9 nacheinander', X.alleTesten)), R(K('Explosion im Zentrum', X.knall), K('Bohrrausch laden', X.rausch), KF('Mine frisch aufbauen', X.neueMine))),
      h('section', null, h('h5', { text: 'Jahreszeit und Uhr' }), R(K('Schneefall an/aus', X.schnee), K('Alles einschneien', () => X.schneeMenge(1)), K('Schnee weg', () => X.schneeMenge(0))), R(K('Weihnachten an/aus', X.weihnachten), K('Silvester um Mitternacht', () => X.silvester(true)), K('Feuerwerk sofort', () => X.silvester(false)), K('Weihnachtsmusik testen', X.musik)), R(K('Morgen', () => X.uhr(8)), K('Mittag', () => X.uhr(13)), K('Abend', () => X.uhr(19)), K('Nacht', () => X.uhr(23)))),
      h('section', null, h('h5', { text: 'Leben in der Stadt' }), R(K('Demo starten', X.demo), K('U-Bahn ansehen', () => X.bahn()), K('U-Bahnhof Erzhandel', () => X.bahn('s')), K('U2 am Stadtrand', () => X.bahn('b')))),
      h('section', null, h('h5', { text: 'Testmodus' }), h('p', { text: S.test ? 'Aktiv. Beenden lädt deinen echten Spielstand von vor dem ersten Cheat.' : 'Nicht aktiv.' }), h('button.gr', { type: 'button', text: 'Testmodus beenden, echten Spielstand laden', disabled: !S.test, on: { click: frage('', X.zurueck) } })));
  }
  function toggle() { if (el) { el.remove(); el = null; return; } el = bauen(); root.append(el); }
  function neu() { if (!el) return; const t = el.scrollTop; el.remove(); el = bauen(); root.append(el); el.scrollTop = t; }
  function tap() { const n = Date.now(); taps = taps.filter((t) => n - t < 3000); taps.push(n); if (taps.length >= 7) { taps = []; X.zu(); if (!el) toggle(); } }
  return { toggle, tap, zeichen, neu, get offen() { return !!el; } };
}
