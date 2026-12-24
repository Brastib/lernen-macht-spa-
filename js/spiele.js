// Spiele-Seite: eine Kachel pro Spiel (Katalog: js/katalog.js). Antippen zeigt die Arten zu spielen, bei nur einer Art geht es direkt los.
import { h, icon, sheet, menu, confirmSheet } from './ui.js';
import { SPIELE, GROSSE, KATEGORIEN, rekordText, spielerText } from './katalog.js';
import { whoPlays, whoSheet } from './spieler.js';
import { starte, tourPanel, newTournament, openHubFor, skinEditor, skinOf, kbdSeen } from './games.js';
import { listProfiles, editProfile, profileSheet, avatar, totals, clearStats } from './profiles.js';

const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
};
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const TABS = [['spiele', 'Alle Spiele'], ['turnier', 'Turnier'], ['spieler', 'Spieler']];
const ANZAHL = [['0', 'Alle'], ['1', 'Allein'], ['2', 'Zu zweit'], ['3', 'Ab 3']];
let tab = 'spiele', kat = 'alle', frage = '';
export const zeigeTurnier = () => { tab = 'turnier'; };   // aus der Spielezentrale

const vonArt = (art) => { for (const s of SPIELE) { const a = s.arten.find((x) => x.art === art); if (a) return { s, a }; } return null; };
const zuletzt = () => store.get('gZuletzt', []).map(vonArt).filter(Boolean);
// n Spieler: 0 = egal, 3 = drei oder mehr (ohne genaue Auswahl)
const passt = (a, n, genau) => !n || (genau ? a.min <= n && n <= a.max : n === 3 ? a.max >= 3 : a.min <= n && n <= a.max);

export function renderSpiele(view, { go, iconBtn, kopf }) {
  const wurzel = h('div.sp');
  view.append(wurzel);
  const neu = () => { wurzel.replaceChildren(); zeichne(); };
  const los = async (art) => {
    store.set('gZuletzt', [art, ...store.get('gZuletzt', []).filter((x) => x !== art)].slice(0, 6));
    const r = await starte(art);
    if (art.startsWith('turnier:') && r) tab = 'turnier';
    if (wurzel.isConnected) neu();
  };
  const waehle = (s, n = 0, genau = false) => {
    const arten = s.arten.filter((a) => passt(a, n, genau));
    if (arten.length === 1) return los(arten[0].art);
    return artSheet(s, arten).then((art) => { if (art) los(art); });
  };

  function zeichne() {
    const tour = store.get('gTour', null);
    kopf([iconBtn('more', 'Mehr', (e) => menu(e.currentTarget, [
      { label: 'Neues Profil', icon: 'plus', onClick: async () => { if (await editProfile()) neu(); } },
      { label: 'Gerät für Spiele', icon: 'sliders', onClick: async () => { await (await import('./geraet.js')).geraetSheet(); } },
      { label: 'Bestenliste leeren', icon: 'trash', danger: true, onClick: async () => { if (await confirmSheet('Bestenliste leeren?', 'Alle Siege, Unentschieden, Niederlagen und Profil-Rekorde werden auf null gesetzt.', 'Leeren')) { clearStats(); neu(); } } },
    ]))]);
    wurzel.append(h('div.sptabs', { role: 'tablist' },
      ...TABS.map(([k, l]) => h('button' + (k === tab ? '.on' : ''), { role: 'tab', 'aria-selected': String(k === tab), on: { click: () => { if (tab !== k) { tab = k; neu(); } } } },
        h('span', { text: l }), k === 'turnier' && tour && !tour.done ? h('em', { text: `${tour.matches.filter((m) => m.res).length}/${tour.matches.length}` }) : null)),
      h('button', { on: { click: () => go({ view: 'zentrale' }) } }, h('span', { text: 'Online' }), icon('right'))));
    if (tab === 'turnier') return turnier(tour);
    if (tab === 'spieler') return spieler();
    return liste();
  }

  function liste() {
    const w = whoPlays();
    let anz = w.n ? Math.min(3, w.n) : +store.get('gAnzahl', 0) || 0;
    const inhalt = h('div.spinhalt');
    const such = h('input.field.spsuche', { type: 'search', placeholder: 'Spiel suchen', value: frage, autocomplete: 'off', 'aria-label': 'Spiel suchen' });
    const seg = h('div.seg.spanz', { role: 'group', 'aria-label': 'Anzahl der Spieler' }, ...ANZAHL.map(([k, l]) => h('button', { 'data-n': k, text: l, on: { click: () => { anz = +k; store.set('gAnzahl', anz); if (whoPlays().n) { store.set('gWho', null); neu(); } else fuelle(); } } })));
    const chips = h('div.spkats', { role: 'group', 'aria-label': 'Kategorie' }, ...[['alle', 'Alle'], ...KATEGORIEN].map(([k, l]) => h('button.spkat', { 'data-k': k, text: l, on: { click: () => { kat = k; fuelle(); } } })));
    const profile = listProfiles(), avs = w.ids.slice(0, 3).map((id) => profile.find((p) => p.id === id)).filter(Boolean);
    const wer = h('button.btn.spwer' + (w.n ? '.on' : ''), { on: { click: async () => { if (await whoSheet()) neu(); } } },
      avs.length ? h('span.whoavs', null, ...avs.map((p) => avatar(p, 'small'))) : icon('user'), h('span', { text: w.n ? `${w.n} Spieler` : 'Wer spielt?' }));

    const kachel = (s, ganz) => {
      const rek = rekordText(s), klein = ganz ? s.sub : rek ? `Rekord: ${rek}` : spielerText(s);
      return h('button.spk', { 'data-kat': s.kat, 'data-id': s.id, title: s.sub, on: { click: () => waehle(s, w.n || anz, !!w.n) } },
        h('span.spic', null, icon(s.icon)),
        h('span.sptx', null, h('b', { text: s.name }), klein ? h('small', { text: klein }) : null),
        s.kbd && !kbdSeen() ? h('span.spkbd', { text: 'Tastatur' }) : null);
    };
    const gross = (g) => h('button.spg', { 'data-id': g.id, on: { click: () => waehle(SPIELE.find((s) => s.id === g.id), w.n || anz, !!w.n) } },
      h('img', { src: `img/spiele/${g.bild}.webp`, alt: '', loading: 'lazy', decoding: 'async' }),
      h('span.spgtx', null, h('b', { text: g.name }), h('small', { text: rekordText(g) || g.sub })));

    function fuelle() {
      frage = such.value;
      const q = norm(frage.trim()), n = w.n || anz, genau = !!w.n;
      for (const b of seg.children) { const on = +b.dataset.n === anz; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
      for (const b of chips.children) { const on = b.dataset.k === kat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
      const ok = (s) => s.arten.some((a) => passt(a, n, genau));
      inhalt.replaceChildren();
      if (q) {
        const name = Object.fromEntries(KATEGORIEN.map((k) => [k[0], k[1]]));
        const treffer = SPIELE.filter((s) => ok(s) && norm(`${s.name} ${s.sub} ${name[s.kat] || ''} ${s.arten.map((a) => a.label).join(' ')}`).includes(q))
          .sort((a, b) => norm(b.name).startsWith(q) - norm(a.name).startsWith(q));
        inhalt.append(treffer.length ? h('div.spgrid', null, ...treffer.map((s) => kachel(s, true))) : leer(n));
        return;
      }
      if (kat === 'alle') {
        const gr = GROSSE.filter((g) => passt(g, n, genau));
        if (gr.length) inhalt.append(h('div.spgross', null, ...gr.map(gross)));
        const zl = zuletzt().filter(({ a }) => passt(a, n, genau)).slice(0, 4);
        if (zl.length) inhalt.append(kopfzeile('Weiterspielen'), h('div.spgrid.spzuletzt', null, ...zl.map(({ s, a }) => h('button.spk', { 'data-kat': s.kat, on: { click: () => los(a.art) } },
          h('span.spic', null, icon(s.icon)), h('span.sptx', null, h('b', { text: s.name }), h('small', { text: s.arten.length > 1 ? a.label : s.sub })), h('span.spplay', null, icon('play'))))));
      }
      for (const [k, l] of KATEGORIEN) {
        if (kat !== 'alle' && kat !== k) continue;
        const ss = SPIELE.filter((s) => s.kat === k && ok(s)).sort((a, b) => a.name.localeCompare(b.name, 'de'));
        if (ss.length) inhalt.append(kopfzeile(l, ss.length), h('div.spgrid', null, ...ss.map((s) => kachel(s, kat !== 'alle'))));
      }
      if (!inhalt.childElementCount) inhalt.append(leer(n));
    }
    such.addEventListener('input', fuelle);
    such.addEventListener('keydown', (e) => { if (e.key === 'Enter') inhalt.querySelector('.spk')?.click(); });
    wurzel.append(h('div.spleiste', null, h('div.spreihe', null, such, seg, wer), chips), inhalt);
    fuelle();
  }
  const kopfzeile = (t, n) => h('h2.section.spkopf', null, h('span', { text: t }), n ? h('small', { text: String(n) }) : null);
  const leer = (n) => h('div.spleer', null, h('p', { text: n ? 'Mit dieser Spielerzahl passt kein Spiel dazu.' : 'Dazu gibt es kein Spiel.' }),
    h('button.btn', { text: 'Alle Spiele zeigen', on: { click: () => { kat = 'alle'; frage = ''; store.set('gAnzahl', 0); store.set('gWho', null); neu(); } } }));

  function turnier(tour) {
    const start = async () => { if (await newTournament()) neu(); };
    if (tour) {
      wurzel.append(tourPanel(tour, neu));
      if (!tour.done) wurzel.append(h('button.btn.danger.spende', { text: 'Turnier beenden', on: { click: async () => { if (await confirmSheet('Turnier beenden?', 'Tabelle und Ergebnisse dieses Turniers werden gelöscht.', 'Beenden')) { store.set('gTour', null); neu(); } } } }));
    } else wurzel.append(h('section.spstart', null, h('span.spic', null, icon('trophy')), h('h2', { text: 'Jeder gegen jeden' }),
      h('p', { text: 'Wählt 2 bis 8 Spieler und ein Spiel, oder lasst mischen. Ein Sieg zählt 3 Punkte, ein Unentschieden 1 Punkt.' }),
      h('button.btn.primary', { text: 'Neues Turnier', on: { click: start } })));
  }

  function spieler() {
    const ps = listProfiles();
    if (!ps.length) {
      wurzel.append(h('section.spstart', null, h('span.spic', null, icon('user')), h('h2', { text: 'Wer spielt mit?' }),
        h('p', { text: 'Leg für jeden ein Profil an. Vor einem Spiel tippst du dann nur noch an, wer spielt, und Siege und Rekorde werden gezählt.' }),
        h('button.btn.primary', { text: 'Erstes Profil anlegen', on: { click: async () => { if (await editProfile()) neu(); } } })));
      return;
    }
    const zeilen = ps.map((p) => ({ p, s: totals(p.id) })).sort((a, b) => b.s.w - a.s.w || b.s.d - a.s.d || a.s.l - b.s.l);
    const zahl = (n, l) => h('span.gnum', null, h('b', { text: String(n) }), h('small', { text: l }));
    wurzel.append(h('div.colhead', null, h('h2.section', { text: 'Bestenliste' }), h('button.txt', { text: '+ Neues Profil', on: { click: async () => { if (await editProfile()) neu(); } } })),
      h('div.glist', null, ...zeilen.map(({ p, s }, i) => h('div.grow', null,
        h('button.growmain', { 'aria-label': `Profil von ${p.name}`, on: { click: async () => { const r = await profileSheet(p.id, { onHub: openHubFor }); if (r !== 'hub') neu(); } } },
          h('span.grank', { text: String(i + 1) }), avatar(p, 'small'), h('b.gname', { text: p.name }), h('span.gnums', null, zahl(s.w, 'Siege'), zahl(s.d, 'Unent.'), zahl(s.l, 'Nied.'))),
        h('button.gskinbtn', { 'aria-label': `Skin für ${p.name} malen`, on: { click: async () => { if (await skinEditor(p)) neu(); } } }, skinOf(p.name) ? h('img', { src: skinOf(p.name), alt: '' }) : icon('pen'), h('span', { text: 'Skin' }))))),
      h('p.calm', { text: 'Tipp ein Profil an: dort sind Rekorde pro Spiel und der Skin-Hub mit eigenen Figuren, Strecken und Bahnen.' }));
  }
  zeichne();
  return { starten: (id) => { const s = SPIELE.find((x) => x.id === id); if (s) waehle(s); } };
}

function artSheet(s, arten) {
  return sheet(s.name, (body, close) => {
    const rek = rekordText(s);
    body.append(h('p.dlgtext', { text: s.sub + (/[.!?]$/.test(s.sub) ? '' : '.') + (s.kbd ? ' Braucht eine Tastatur.' : '') }),
      h('div.spart', null, ...arten.map((a) => h('button', { on: { click: () => close(a.art) } }, h('span.spic', null, icon(a.icon)),
        h('span.sptx', null, h('b', { text: a.label }), h('small', { text: a.art.startsWith('rekord:') && rek && a.label === 'Allein' ? `Dein Rekord: ${rek}` : a.sub })), icon('right')))));
  });
}
