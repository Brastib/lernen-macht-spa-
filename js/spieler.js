// „Wer spielt mit?“: Auswahl der Mitspieler für die Spiele-Seite. Danach zeigt sie nur Spiele, die mit so vielen gehen.
import { h, sheet } from './ui.js';
import { listProfiles, avatar } from './profiles.js';

const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};
// gWho = { ids: [Profil-IDs], guests: Zahl }. n = alle zusammen, 0 = kein Filter.
export function whoPlays() {
  const w = store.get('gWho', null) || {};
  const known = listProfiles().map((p) => p.id);
  const ids = (Array.isArray(w.ids) ? w.ids : []).filter((id) => known.includes(id)).slice(0, 8);
  const guests = Math.max(0, Math.min(8 - ids.length, w.guests | 0));
  return { ids, guests, n: ids.length + guests };
}
export function whoSheet() {
  const w0 = whoPlays();
  let ids = [...w0.ids], guests = w0.guests;
  return sheet('Wer spielt?', (body, close) => {
    const ps = listProfiles();
    const info = h('p.dlgtext');
    const pick = h('div.pfpick.whopick');
    const cnt = h('div.gseg.whoseg');
    const gv = h('b.whogv');
    const minus = h('button.whostep', { 'aria-label': 'Ein Gast weniger', on: { click: () => { guests = Math.max(0, guests - 1); draw(); } } }, h('span', { text: '−' }));
    const plus = h('button.whostep', { 'aria-label': 'Ein Gast mehr', on: { click: () => { if (ids.length + guests < 8) guests++; draw(); } } }, h('span', { text: '+' }));
    const draw = () => {
      const n = ids.length + guests;
      info.textContent = n ? `${n} Spieler: Es werden nur Spiele gezeigt, die genau so viele spielen können.` : 'Tippe an, wer mitspielt, oder wähle nur die Anzahl. Dann siehst du nur Spiele, die mit so vielen gehen.';
      pick.replaceChildren(...ps.map((p) => {
        const on = ids.includes(p.id);
        return h('button.pfpk' + (on ? '.on' : ''), { style: { '--pc': p.color }, 'aria-pressed': on ? 'true' : 'false', on: { click: () => {
          if (on) ids = ids.filter((x) => x !== p.id);
          else if (ids.length + guests < 8) ids.push(p.id);
          else if (guests > 0) { guests--; ids.push(p.id); }
          draw();
        } } }, avatar(p), h('b', { text: p.name }), on ? h('span.pfno', { text: String(ids.indexOf(p.id) + 1) }) : null);
      }));
      pick.hidden = !ps.length;
      gv.textContent = String(guests);
      minus.disabled = guests <= 0; plus.disabled = n >= 8;
      cnt.replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8].map((k) => h('button' + (k === n ? '.on' : ''), { text: String(k), on: { click: () => {
        if (k < ids.length) { ids = ids.slice(0, k); guests = 0; } else guests = k - ids.length;
        draw();
      } } })));
    };
    draw();
    body.append(info,
      ps.length ? h('p.glabel', { text: 'Profile' }) : null, pick,
      h('div.whoguest', null, h('span', null, h('b', { text: 'Gäste ohne Profil' }), h('small', { text: 'Spielen mit, werden aber nicht gespeichert' })), h('div.whostepper', null, minus, gv, plus)),
      h('p.glabel', { text: 'Anzahl' }), cnt,
      h('div.dlgactions', null,
        h('button.btn', { text: 'Alle Spiele zeigen', on: { click: () => { store.set('gWho', null); close(true); } } }),
        h('button.btn.primary', { text: 'Fertig', on: { click: () => { store.set('gWho', ids.length + guests ? { ids, guests } : null); close(true); } } })));
  }, { wide: true });
}
