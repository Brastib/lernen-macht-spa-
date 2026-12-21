// Krümelreich – ein komplettes Keks-Clicker-Spiel (solo).
// Alle Grafiken sind hier selbst als SVG gezeichnet (keine fremden Bilder).
// Speichert in localStorage unter 'gKeksSave'. Läuft offline weiter (Offline-Backen).

const SAVE_KEY = 'gKeksSave';
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ───────────────────────── Zahlen ─────────────────────────
const UNITS = ['Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.', 'Quadr.', 'Quadrd.', 'Quint.', 'Quintd.', 'Sext.', 'Sextd.', 'Sept.', 'Septd.', 'Okt.', 'Oktd.'];
function fmt(n, dec) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '−' + fmt(-n, dec);
  if (n < 10 && dec) return n.toFixed(1).replace('.', ',');
  if (n < 1e6) return Math.floor(n).toLocaleString('de-DE');
  const e = Math.floor(Math.log10(n) / 3);
  const u = UNITS[e - 2];
  if (!u) return n.toExponential(2).replace('.', ',').replace('e+', 'e');
  const v = n / Math.pow(10, e * 3);
  return v.toFixed(v < 10 ? 3 : v < 100 ? 2 : 1).replace('.', ',') + ' ' + u;
}
const fmtTime = (s) => { s = Math.floor(s); if (s < 60) return s + ' s'; if (s < 3600) return Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; if (s < 86400) return Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min'; return Math.floor(s / 86400) + ' Tage ' + Math.floor(s % 86400 / 3600) + ' h'; };

// ───────────────────────── Grafik (SVG) ─────────────────────────
const urlCache = new Map();
const svgUrl = (s) => { let u = urlCache.get(s); if (!u) { u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); urlCache.set(s, u); } return u; };
const imgCache = new Map();
function imgOf(url) { let im = imgCache.get(url); if (!im) { im = new Image(); im.src = url; imgCache.set(url, im); } return im; }
// fertig gerasterte Bilder (schneller als SVG jedes Bild neu zu zeichnen)
const sprCache = new Map();
function spr(url, px) {
  px = Math.max(8, Math.round(px / 8) * 8); const key = url + '|' + px; let c = sprCache.get(key);
  if (c) return c.ready ? c : null;
  const im = imgOf(url); c = document.createElement('canvas'); c.width = c.height = px; c.ready = false; sprCache.set(key, c);
  const go = () => { c.getContext('2d').drawImage(im, 0, 0, px, px); c.ready = true; };
  if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go, { once: true });
  return null;
}
const OL = '#3b2415';  // Umrisslinie
const W = (body, vb = 64) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

// Keks (groß oder als Sorten-Symbol)
function cookieSVG(k = {}, size = 200) {
  const d1 = k.d1 || '#f2c27a', d2 = k.d2 || '#c9843a', d3 = k.d3 || '#8f5520', top = k.top || 'chips', tc = k.tc || '#4a2914', tc2 = k.tc2 || '#ffffff';
  const c = 100; let path = '';
  if (k.shape === 'star') {
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 50 : 92; path += (i ? 'L' : 'M') + (c + Math.cos(a) * r).toFixed(1) + ' ' + (c + Math.sin(a) * r).toFixed(1); }
    path += 'Z';
  } else {
    const N = 26;
    for (let i = 0; i <= N; i++) { const a = i / N * TAU, r = 88 + Math.sin(i * 2.7) * 2.6 + Math.cos(i * 1.3) * 1.8; path += (i ? 'L' : 'M') + (c + Math.cos(a) * r).toFixed(1) + ' ' + (c + Math.sin(a) * r).toFixed(1); }
    path += 'Z';
  }
  let deco = '';
  const spots = [[64, 62, 1], [118, 54, .9], [142, 92, 1.1], [92, 96, 1], [58, 120, .9], [110, 134, 1.1], [146, 136, .8], [80, 150, .8], [128, 104, .7], [100, 66, .6], [40, 92, .7]];
  if (top === 'chips') spots.forEach(([x, y, s]) => { deco += `<path d="M${x - 9 * s} ${y + 2 * s} Q${x - 7 * s} ${y - 9 * s} ${x + 1 * s} ${y - 8 * s} Q${x + 10 * s} ${y - 5 * s} ${x + 8 * s} ${y + 4 * s} Q${x + 3 * s} ${y + 10 * s} ${x - 5 * s} ${y + 8 * s}Z" fill="${tc}"/><ellipse cx="${x - 2 * s}" cy="${y - 4 * s}" rx="${3 * s}" ry="${1.6 * s}" fill="#fff" opacity=".25"/>`; });
  if (top === 'dots') { const cols = k.cols || ['#ff5c8a', '#4fc3f7', '#ffd54f', '#81c784', '#ba68c8', '#ff8a65']; for (let i = 0; i < 46; i++) { const a = i * 2.39996, r = 10 + Math.sqrt(i / 46) * 66; const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; deco += `<rect x="${(x - 5).toFixed(1)}" y="${(y - 1.6).toFixed(1)}" width="10" height="3.2" rx="1.6" fill="${cols[i % cols.length]}" transform="rotate(${(i * 47) % 180} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; } }
  if (top === 'sugar') for (let i = 0; i < 60; i++) { const a = i * 2.39996, r = 8 + Math.sqrt(i / 60) * 72; deco += `<circle cx="${(c + Math.cos(a) * r).toFixed(1)}" cy="${(c + Math.sin(a) * r).toFixed(1)}" r="${1.5 + (i % 3) * .6}" fill="${tc}" opacity=".9"/>`; }
  if (top === 'glaze' && k.shape === 'star') deco += `<path d="${path}" fill="${tc}" transform="translate(${c} ${c}) scale(.84) translate(${-c} ${-c})"/><path d="M${c - 30} ${c - 40} L${c} ${c - 70}" stroke="#fff" stroke-width="6" opacity=".9"/><circle cx="${c + 18}" cy="${c + 10}" r="3" fill="#e6dccb"/><circle cx="${c - 20}" cy="${c + 22}" r="2.4" fill="#e6dccb"/><circle cx="${c + 4}" cy="${c - 18}" r="2" fill="#e6dccb"/>`;
  else if (top === 'glaze') deco += `<path d="M${c - 66} ${c - 20} Q${c - 60} ${c - 70} ${c} ${c - 72} Q${c + 62} ${c - 70} ${c + 70} ${c - 10} Q${c + 74} ${c + 50} ${c + 30} ${c + 66} Q${c - 20} ${c + 78} ${c - 56} ${c + 46} Q${c - 74} ${c + 20} ${c - 66} ${c - 20}Z" fill="${tc}"/><path d="M${c - 40} ${c - 46} Q${c - 10} ${c - 64} ${c + 26} ${c - 54}" stroke="#fff" stroke-width="7" fill="none" opacity=".45"/>`;
  if (top === 'ring') deco += `<circle cx="${c}" cy="${c}" r="62" fill="none" stroke="${tc}" stroke-width="7" stroke-dasharray="14 9"/><circle cx="${c}" cy="${c}" r="20" fill="${tc2}"/><circle cx="${c}" cy="${c}" r="9" fill="${tc}"/>`;
  if (top === 'half') deco += `<path d="M${c} ${c - 86} A86 86 0 0 1 ${c} ${c + 86}Z" fill="${tc}"/><path d="M${c} ${c - 86} A86 86 0 0 0 ${c} ${c + 86}Z" fill="${tc2}"/>`;
  if (top === 'flakes') for (let i = 0; i < 22; i++) { const a = i * 2.39996, r = 10 + Math.sqrt(i / 22) * 64; const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; deco += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="11" ry="6" fill="${tc}" stroke="${d3}" stroke-width="1.5" transform="rotate(${(i * 61) % 180} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }
  if (top === 'cream') deco += `<circle cx="${c}" cy="${c}" r="70" fill="none" stroke="${tc2}" stroke-width="5" opacity=".8"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<circle cx="${(c + Math.cos(i * TAU / 8) * 44).toFixed(1)}" cy="${(c + Math.sin(i * TAU / 8) * 44).toFixed(1)}" r="7" fill="${tc}"/>`).join('') + `<circle cx="${c}" cy="${c}" r="12" fill="${tc}"/>`;
  if (top === 'gold') deco += spots.map(([x, y, s]) => `<path d="M${x} ${y - 9 * s}L${x + 3 * s} ${y - 3 * s}L${x + 9 * s} ${y}L${x + 3 * s} ${y + 3 * s}L${x} ${y + 9 * s}L${x - 3 * s} ${y + 3 * s}L${x - 9 * s} ${y}L${x - 3 * s} ${y - 3 * s}Z" fill="#fff8c4"/>`).join('');
  // Risse + Licht
  const cracks = top === 'glaze' || top === 'half' ? '' : `<path d="M50 80 q10 -4 16 2 M132 70 q6 8 16 6 M70 136 q8 6 18 2 M120 152 q4 -8 12 -8" stroke="${d3}" stroke-width="2.5" fill="none" opacity=".45"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}"><defs><radialGradient id="g" cx="40%" cy="36%" r="68%"><stop offset="0" stop-color="${d1}"/><stop offset=".72" stop-color="${d2}"/><stop offset="1" stop-color="${d3}"/></radialGradient><clipPath id="cl"><path d="${path}"/></clipPath></defs>
  <path d="${path}" fill="${d3}" transform="translate(0 5)" opacity=".55"/><path d="${path}" fill="url(#g)" stroke="${d3}" stroke-width="3"/>
  <g clip-path="url(#cl)">${cracks}${deco}<ellipse cx="72" cy="58" rx="40" ry="18" fill="#fff" opacity=".13" transform="rotate(-24 72 58)"/></g></svg>`;
}

// Gebäude-Symbole (64×64, Cartoon-Stil mit Umriss)
const ART = {
  hand: W(`<rect x="19" y="51" width="28" height="10" rx="3" fill="#4f7cff" stroke="${OL}" stroke-width="2"/><path d="M27 33V11a5 5 0 0 1 10 0v18" fill="#f8d3b4" stroke="${OL}" stroke-width="2"/><path d="M18 36a6 6 0 0 1 9-5v-2h10v1a5 5 0 0 1 8 2 5 5 0 0 1 6 4v8c0 6-4 10-10 10H27c-6 0-10-4-10-10z" fill="#f8d3b4" stroke="${OL}" stroke-width="2"/><path d="M37 32v8M45 34v7M27 34v5" stroke="${OL}" stroke-width="1.6" opacity=".55"/><path d="M29 13h6" stroke="#fff" stroke-width="2" opacity=".6"/>`),
  oma: W(`<path d="M8 64q2-17 24-17t24 17z" fill="#b8527c" stroke="${OL}" stroke-width="2"/><path d="M24 50l8 9 8-9" fill="#fff" stroke="${OL}" stroke-width="1.6"/><circle cx="32" cy="13" r="7.5" fill="#e4e4ec" stroke="${OL}" stroke-width="2"/><circle cx="32" cy="32" r="15" fill="#f8d6bb" stroke="${OL}" stroke-width="2"/><path d="M16.5 31q0-15 15.5-15t15.5 15q-4-9-15.5-9t-15.5 9z" fill="#e4e4ec" stroke="${OL}" stroke-width="2"/><circle cx="26" cy="32" r="4.6" fill="#fff" fill-opacity=".5" stroke="${OL}" stroke-width="1.8"/><circle cx="38" cy="32" r="4.6" fill="#fff" fill-opacity=".5" stroke="${OL}" stroke-width="1.8"/><path d="M30.5 32h3" stroke="${OL}" stroke-width="1.8"/><circle cx="26" cy="32" r="1.4" fill="${OL}"/><circle cx="38" cy="32" r="1.4" fill="${OL}"/><circle cx="22" cy="38.5" r="2.6" fill="#ff8fa8" opacity=".7"/><circle cx="42" cy="38.5" r="2.6" fill="#ff8fa8" opacity=".7"/><path d="M28 40q4 3 8 0" stroke="${OL}" stroke-width="1.8" fill="none"/>`),
  ofen: W(`<rect x="10" y="10" width="44" height="46" rx="5" fill="#7a808c" stroke="${OL}" stroke-width="2"/><rect x="10" y="10" width="44" height="9" rx="4" fill="#5d636e" stroke="${OL}" stroke-width="2"/><circle cx="18" cy="14.5" r="2" fill="#ffcf5a"/><circle cx="25" cy="14.5" r="2" fill="#ffcf5a"/><rect x="16" y="24" width="32" height="24" rx="4" fill="#ff9a2e" stroke="${OL}" stroke-width="2"/><rect x="18" y="26" width="28" height="9" rx="3" fill="#ffd36b" opacity=".8"/><circle cx="25" cy="41" r="4" fill="#d58b3c" stroke="${OL}" stroke-width="1.4"/><circle cx="35" cy="41" r="4" fill="#d58b3c" stroke="${OL}" stroke-width="1.4"/><path d="M22 23h20" stroke="${OL}" stroke-width="3"/><rect x="13" y="56" width="6" height="5" fill="${OL}"/><rect x="45" y="56" width="6" height="5" fill="${OL}"/>`),
  feld: W(`<circle cx="48" cy="14" r="7" fill="#ffd54f" stroke="${OL}" stroke-width="2"/><path d="M2 46q15-8 30-3t30-1v20H2z" fill="#7cc35a" stroke="${OL}" stroke-width="2"/>` + [12, 22, 32, 42, 52].map((x, i) => `<path d="M${x} 58V${30 + i % 2 * 4}" stroke="#a27a2a" stroke-width="2"/>` + [0, 1, 2, 3].map((j) => `<ellipse cx="${x + (j % 2 ? 3 : -3)}" cy="${30 + i % 2 * 4 + j * 5}" rx="3.2" ry="2" fill="#f2c94c" stroke="${OL}" stroke-width="1.1" transform="rotate(${j % 2 ? 35 : -35} ${x + (j % 2 ? 3 : -3)} ${30 + i % 2 * 4 + j * 5})"/>`).join('')).join('')),
  muehle: W(`<path d="M22 60l4-34h12l4 34z" fill="#efe3cd" stroke="${OL}" stroke-width="2"/><path d="M22 28l10-10 10 10z" fill="#d9534f" stroke="${OL}" stroke-width="2"/><rect x="28" y="48" width="8" height="12" rx="4" fill="#8a5a33" stroke="${OL}" stroke-width="1.6"/><g transform="translate(32 26)"><g fill="#fff6e6" stroke="${OL}" stroke-width="1.6"><path d="M0 0L-3 -24h6z"/><path d="M0 0L24 -3v6z"/><path d="M0 0L3 24h-6z"/><path d="M0 0L-24 3v-6z"/></g><circle r="3.2" fill="${OL}"/></g>`),
  baeckerei: W(`<rect x="8" y="22" width="48" height="38" fill="#f4e4c8" stroke="${OL}" stroke-width="2"/><path d="M6 14h52v10H6z" fill="#8a4f2c" stroke="${OL}" stroke-width="2"/><text x="32" y="22" font-family="Arial" font-weight="900" font-size="7.5" text-anchor="middle" fill="#ffe1a8">BÄCKEREI</text>` + [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${6 + i * 8.66} 24h8.66v6a4.33 4.33 0 0 1-8.66 0z" fill="${i % 2 ? '#fff' : '#e84c5a'}" stroke="${OL}" stroke-width="1.4"/>`).join('') + `<rect x="13" y="36" width="20" height="14" rx="2" fill="#9fd4ff" stroke="${OL}" stroke-width="1.8"/><circle cx="19" cy="45" r="3.2" fill="#d58b3c"/><circle cx="27" cy="45" r="3.2" fill="#d58b3c"/><rect x="38" y="36" width="12" height="24" rx="2" fill="#8a5a33" stroke="${OL}" stroke-width="1.8"/><circle cx="47" cy="49" r="1.2" fill="#ffd54f"/>`),
  wagen: W(`<path d="M4 46V24a4 4 0 0 1 4-4h30v26z" fill="#ff8a3d" stroke="${OL}" stroke-width="2"/><path d="M38 26h12l8 10v10H38z" fill="#ff8a3d" stroke="${OL}" stroke-width="2"/><path d="M41 29h8l5 7H41z" fill="#9fd4ff" stroke="${OL}" stroke-width="1.6"/><circle cx="20" cy="33" r="7" fill="#e9b467" stroke="${OL}" stroke-width="1.6"/><circle cx="18" cy="31" r="1.4" fill="${OL}"/><circle cx="22.5" cy="34.5" r="1.4" fill="${OL}"/><rect x="2" y="44" width="58" height="5" rx="2.5" fill="#5d636e" stroke="${OL}" stroke-width="1.6"/><circle cx="16" cy="50" r="6" fill="#33363d" stroke="${OL}" stroke-width="2"/><circle cx="16" cy="50" r="2.2" fill="#c7cbd3"/><circle cx="47" cy="50" r="6" fill="#33363d" stroke="${OL}" stroke-width="2"/><circle cx="47" cy="50" r="2.2" fill="#c7cbd3"/>`),
  fabrik: W(`<rect x="40" y="8" width="9" height="26" fill="#a65a3c" stroke="${OL}" stroke-width="2"/><circle cx="46" cy="6" r="4" fill="#e6e8ee"/><circle cx="53" cy="3" r="3" fill="#e6e8ee" opacity=".7"/><path d="M4 60V30l12 8v-8l12 8v-8l12 8V28h16v32z" fill="#9aa3b1" stroke="${OL}" stroke-width="2"/>` + [10, 22, 34].map((x) => `<rect x="${x}" y="44" width="8" height="7" rx="1" fill="#ffd54f" stroke="${OL}" stroke-width="1.4"/>`).join('') + `<rect x="44" y="44" width="8" height="16" fill="#5d636e" stroke="${OL}" stroke-width="1.6"/><circle cx="20" cy="56" r="3" fill="#d58b3c"/><circle cx="32" cy="56" r="3" fill="#d58b3c"/>`),
  schoko: W(`<rect x="20" y="54" width="24" height="7" rx="2" fill="#c7cbd3" stroke="${OL}" stroke-width="2"/><path d="M30 54V14h4v40" fill="#e0e3ea" stroke="${OL}" stroke-width="1.6"/><ellipse cx="32" cy="48" rx="20" ry="6" fill="#6b3a1e" stroke="${OL}" stroke-width="2"/><ellipse cx="32" cy="33" rx="14" ry="4.5" fill="#7b4424" stroke="${OL}" stroke-width="2"/><ellipse cx="32" cy="20" rx="8" ry="3" fill="#8b4f2b" stroke="${OL}" stroke-width="2"/><path d="M18 33q-2 8 -4 15M46 33q2 8 4 15M24 20q-2 7 -6 13M40 20q2 7 6 13" stroke="#6b3a1e" stroke-width="3.4" fill="none"/><circle cx="32" cy="12" r="3.4" fill="#8b4f2b" stroke="${OL}" stroke-width="1.6"/><ellipse cx="26" cy="47" rx="3" ry="1.2" fill="#fff" opacity=".35"/>`),
  mine: W(`<path d="M2 60L22 14l12 10 8-8 20 44z" fill="#9aa3b1" stroke="${OL}" stroke-width="2"/><path d="M22 14l-6 14 6-4 4 6 8-6z" fill="#fff" opacity=".85"/><path d="M18 60V44a14 14 0 0 1 28 0v16z" fill="#2d2f36" stroke="${OL}" stroke-width="2"/><path d="M18 44a14 14 0 0 1 28 0" stroke="#a65a3c" stroke-width="4" fill="none"/><rect x="24" y="48" width="16" height="9" rx="1.5" fill="#a65a3c" stroke="${OL}" stroke-width="1.6"/><rect x="26" y="44" width="5" height="5" fill="#fff" stroke="${OL}" stroke-width="1"/><rect x="32" y="43" width="5" height="5" fill="#fff" stroke="${OL}" stroke-width="1"/><circle cx="28" cy="58" r="2" fill="${OL}"/><circle cx="37" cy="58" r="2" fill="${OL}"/>`),
  schiff: W(`<path d="M0 54q8-4 16 0t16 0 16 0 16 0v10H0z" fill="#4fa8e0"/><path d="M4 42h56l-8 14H12z" fill="#d9534f" stroke="${OL}" stroke-width="2"/><rect x="10" y="32" width="12" height="10" fill="#4f7cff" stroke="${OL}" stroke-width="1.6"/><rect x="22" y="32" width="12" height="10" fill="#ffd54f" stroke="${OL}" stroke-width="1.6"/><rect x="16" y="22" width="12" height="10" fill="#7cc35a" stroke="${OL}" stroke-width="1.6"/><rect x="40" y="24" width="14" height="18" fill="#f4f4f6" stroke="${OL}" stroke-width="1.6"/><rect x="43" y="28" width="3" height="3" fill="#9fd4ff"/><rect x="48" y="28" width="3" height="3" fill="#9fd4ff"/><rect x="45" y="16" width="5" height="8" fill="#5d636e" stroke="${OL}" stroke-width="1.4"/>`),
  rakete: W(`<path d="M24 46l-8 10v-14l8-6zM40 46l8 10v-14l-8-6z" fill="#d9534f" stroke="${OL}" stroke-width="2"/><path d="M32 4c10 8 12 22 9 42H23C20 26 22 12 32 4z" fill="#f4f4f6" stroke="${OL}" stroke-width="2"/><path d="M26 10q6-4 12 0" stroke="#d9534f" stroke-width="5" fill="none"/><circle cx="32" cy="25" r="6" fill="#9fd4ff" stroke="${OL}" stroke-width="2"/><circle cx="30" cy="23" r="1.6" fill="#fff"/><path d="M25 46h14l-3 6h-8z" fill="#5d636e" stroke="${OL}" stroke-width="1.6"/><path d="M28 53q4 10 8 0" fill="#ffb02e"/><path d="M30 53q2 6 4 0" fill="#fff3a0"/>`),
  labor: W(`<path d="M25 6h14M27 6v16L12 52a6 6 0 0 0 5 9h30a6 6 0 0 0 5-9L37 22V6" fill="#e9f4ff" fill-opacity=".85" stroke="${OL}" stroke-width="2"/><path d="M18 42h28l6 10a6 6 0 0 1-5 9H17a6 6 0 0 1-5-9z" fill="#7be08a" stroke="${OL}" stroke-width="2"/><circle cx="27" cy="50" r="3" fill="#c9ffd1"/><circle cx="36" cy="54" r="2" fill="#c9ffd1"/><circle cx="38" cy="36" r="2.2" fill="#7be08a"/><circle cx="31" cy="30" r="1.6" fill="#7be08a"/><circle cx="22" cy="54" r="3.4" fill="#d58b3c" stroke="${OL}" stroke-width="1"/>`),
  portal: W(`<circle cx="32" cy="32" r="27" fill="#3a1c6e" stroke="${OL}" stroke-width="2"/><path d="M32 8a24 24 0 0 1 0 48 18 18 0 0 1 0-36 12 12 0 0 1 0 24 6 6 0 0 1 0-12" stroke="#c77dff" stroke-width="5" fill="none"/><path d="M32 8a24 24 0 0 0 0 48" stroke="#ff7ac8" stroke-width="2.4" fill="none" opacity=".8"/><circle cx="32" cy="32" r="3.6" fill="#fff"/><circle cx="14" cy="18" r="1.4" fill="#fff"/><circle cx="50" cy="48" r="1.4" fill="#fff"/><circle cx="48" cy="16" r="1" fill="#fff"/>`),
  zeit: W(`<rect x="12" y="4" width="40" height="6" rx="3" fill="#e0a83a" stroke="${OL}" stroke-width="2"/><rect x="12" y="54" width="40" height="6" rx="3" fill="#e0a83a" stroke="${OL}" stroke-width="2"/><path d="M17 10q0 16 13 22-13 6-13 22h30q0-16-13-22 13-6 13-22z" fill="#e9f4ff" fill-opacity=".8" stroke="${OL}" stroke-width="2"/><path d="M21 15h22q-3 9-11 13-8-4-11-13z" fill="#d58b3c"/><path d="M32 32v14" stroke="#d58b3c" stroke-width="2" stroke-dasharray="2 2"/><path d="M21 52q2-7 11-7t11 7z" fill="#d58b3c"/>`),
  galaxie: W(`<circle cx="32" cy="32" r="28" fill="#141a3a" stroke="${OL}" stroke-width="2"/><path d="M32 32c10-14 26-4 22 8M32 32c-10 14-26 4-22-8M32 32c14 10 4 26-8 22M32 32c-14-10-4-26 8-22" stroke="#9fb4ff" stroke-width="3" fill="none" opacity=".85"/><circle cx="32" cy="32" r="8" fill="#e9b467" stroke="${OL}" stroke-width="1.6"/><circle cx="30" cy="30" r="1.5" fill="${OL}"/><circle cx="34.5" cy="34" r="1.5" fill="${OL}"/>` + [[12, 20], [52, 18], [18, 50], [46, 52], [40, 10], [8, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="#fff"/>`).join('')),
  stern: W(`<path d="M32 4l7.6 17.4L58 23l-14 12.6L48 54 32 44.4 16 54l4-18.4L6 23l18.4-1.6z" fill="#ffd23f" stroke="#b9770e" stroke-width="2.4"/><path d="M32 12l4 10 10 1" stroke="#fff6b8" stroke-width="3" fill="none"/><circle cx="26" cy="30" r="1.8" fill="#7a4a0a"/><circle cx="38" cy="30" r="1.8" fill="#7a4a0a"/><path d="M27 36q5 4 10 0" stroke="#7a4a0a" stroke-width="2" fill="none"/>`),
  zeiger: W(`<path d="M20 6l28 26-13 2 8 17-7 3-8-17-9 9z" fill="#fff" stroke="${OL}" stroke-width="2.4"/>`),
  pokal: W(`<path d="M18 8h28v12a14 14 0 0 1-28 0z" fill="#ffd23f" stroke="${OL}" stroke-width="2"/><path d="M18 12H9q0 12 11 12M46 12h9q0 12-11 12" fill="none" stroke="${OL}" stroke-width="2"/><rect x="28" y="33" width="8" height="12" fill="#e0a83a" stroke="${OL}" stroke-width="1.6"/><rect x="18" y="45" width="28" height="9" rx="2" fill="#8a5a33" stroke="${OL}" stroke-width="2"/><path d="M24 12v8" stroke="#fff6b8" stroke-width="3"/>`),
  buch: W(`<path d="M8 12q12-6 24 0v44q-12-6-24 0z" fill="#b8527c" stroke="${OL}" stroke-width="2"/><path d="M56 12q-12-6-24 0v44q12-6 24 0z" fill="#d06a94" stroke="${OL}" stroke-width="2"/><path d="M14 22q6-2 12 0M14 30q6-2 12 0M38 22q6-2 12 0M38 30q6-2 12 0" stroke="#ffe1ee" stroke-width="2"/><path d="M44 38l2 5 5 .5-4 3.4 1.3 5-4.3-2.7-4.3 2.7 1.3-5-4-3.4 5-.5z" fill="#ffd23f" stroke="${OL}" stroke-width="1"/>`),
};

// ───────────────────────── Gebäude ─────────────────────────
// base: Preis · cps: Kekse pro Sekunde je Stück · bg: Farben der Zeile · anim
const B = [
  { id: 'hand', name: 'Fleißige Finger', short: 'Finger', base: 15, cps: 0.1, art: 'hand', anim: 'tap', bg: ['#e7ecff', '#cfd9ff'], desc: 'Tippt alle 10 Sekunden einmal auf den Keks.', first: 'Ein helfender Finger' },
  { id: 'oma', name: 'Oma', short: 'Oma', base: 100, cps: 1, art: 'oma', anim: 'tilt', bg: ['#ffe9f1', '#ffd0e0'], desc: 'Eine liebe Oma, die nach Familienrezept bäckt.', first: 'Hallo Oma!' },
  { id: 'ofen', name: 'Backofen', short: 'Ofen', base: 1100, cps: 8, art: 'ofen', anim: 'glow', bg: ['#fff0dc', '#ffd9a8'], desc: 'Ein Ofen, der nie kalt wird.', first: 'Es wird warm' },
  { id: 'feld', name: 'Weizenfeld', short: 'Feld', base: 12000, cps: 47, art: 'feld', anim: 'sway', bg: ['#e9f8dc', '#c9ebae'], desc: 'Hier wächst das Mehl von morgen.', first: 'Erste Ernte' },
  { id: 'muehle', name: 'Windmühle', short: 'Mühle', base: 130000, cps: 260, art: 'muehle', anim: 'bob', bg: ['#e3f3ff', '#c3e3ff'], desc: 'Mahlt Weizen zu feinstem Keksmehl.', first: 'Es dreht sich' },
  { id: 'baeckerei', name: 'Bäckerei', short: 'Bäckerei', base: 1.4e6, cps: 1400, art: 'baeckerei', anim: 'bob', bg: ['#fff3e6', '#ffe0c2'], desc: 'Ein ganzer Laden voller Backbleche.', first: 'Laden eröffnet' },
  { id: 'wagen', name: 'Lieferwagen', short: 'Wagen', base: 2e7, cps: 7800, art: 'wagen', anim: 'drive', bg: ['#eef0f4', '#d6dae2'], desc: 'Bringt Kekse in jede Stadt – noch warm.', first: 'Brumm brumm' },
  { id: 'fabrik', name: 'Keksfabrik', short: 'Fabrik', base: 3.3e8, cps: 44000, art: 'fabrik', anim: 'bob', bg: ['#eceef2', '#cfd4dd'], desc: 'Fließband, Rauch und Kekse am laufenden Band.', first: 'Industrie-Keks' },
  { id: 'schoko', name: 'Schokobrunnen', short: 'Brunnen', base: 5.1e9, cps: 260000, art: 'schoko', anim: 'bob', bg: ['#f5e6dc', '#e5c6ae'], desc: 'Flüssige Schokolade für Billionen Stückchen.', first: 'Schokoladig' },
  { id: 'mine', name: 'Zuckermine', short: 'Mine', base: 7.5e10, cps: 1.6e6, art: 'mine', anim: 'bob', bg: ['#eceef4', '#d3d8e4'], desc: 'Tief im Berg glitzert reiner Zucker.', first: 'Glück auf!' },
  { id: 'schiff', name: 'Keks-Frachter', short: 'Frachter', base: 1e12, cps: 1e7, art: 'schiff', anim: 'float', bg: ['#e0f2ff', '#b9e0fb'], desc: 'Bringt Kekse über alle sieben Meere.', first: 'Leinen los' },
  { id: 'rakete', name: 'Raketen-Lieferdienst', short: 'Rakete', base: 1.4e13, cps: 6.5e7, art: 'rakete', anim: 'fly', bg: ['#1d2547', '#2d3a6e'], desc: 'Kekse für den Mond und die Raumstation.', first: 'Abheben!' },
  { id: 'labor', name: 'Keks-Labor', short: 'Labor', base: 1.7e14, cps: 4.3e8, art: 'labor', anim: 'bob', bg: ['#e4fbe9', '#bdf0c8'], desc: 'Verwandelt Blei in Butter. Wissenschaft!', first: 'Eureka' },
  { id: 'portal', name: 'Teig-Portal', short: 'Portal', base: 2.1e15, cps: 2.9e9, art: 'portal', anim: 'spin', bg: ['#2a1450', '#45207a'], desc: 'Öffnet eine Dimension aus purem Keksteig.', first: 'Andere Welt' },
  { id: 'zeit', name: 'Zeitmaschine', short: 'Zeitmaschine', base: 2.6e16, cps: 2.1e10, art: 'zeit', anim: 'tilt', bg: ['#fff6dc', '#ffe6a3'], desc: 'Holt Kekse von morgen schon heute.', first: 'Gestern gebacken' },
  { id: 'galaxie', name: 'Galaxie-Backstube', short: 'Galaxie', base: 3.1e17, cps: 1.5e11, art: 'galaxie', anim: 'spin', bg: ['#0e1230', '#1d2457'], desc: 'Ganze Spiralarme voller Kekse.', first: 'Unendliche Weiten' },
];
const NB = B.length;
B.forEach((b) => { b.url = svgUrl(ART[b.art]); });

// ───────────────────────── Keks-Sorten ─────────────────────────
const SORTEN = [
  ['Butterkeks', { d1: '#f7d796', d2: '#e0ad5c', d3: '#a8732c', top: 'sugar', tc: '#fff3d6' }, 1],
  ['Schokokeks', { d1: '#9a5a34', d2: '#6e3a1c', d3: '#43210e', top: 'chips', tc: '#2a140a' }, 1],
  ['Haferkeks', { d1: '#e9c98f', d2: '#c59a58', d3: '#8b6430', top: 'flakes', tc: '#f4e0b4' }, 2],
  ['Zimtstern', { d1: '#c88a52', d2: '#a5652d', d3: '#6e3f17', top: 'glaze', tc: '#fffaf0', shape: 'star' }, 2],
  ['Vanillekipferl', { d1: '#fbe7b5', d2: '#ecc77a', d3: '#b48a3e', top: 'sugar', tc: '#ffffff' }, 2],
  ['Spekulatius', { d1: '#d79652', d2: '#b06e2c', d3: '#7a4515', top: 'ring', tc: '#8a4f1e', tc2: '#c78445' }, 3],
  ['Lebkuchen', { d1: '#a8633a', d2: '#844523', d3: '#552910', top: 'ring', tc: '#fffaf0', tc2: '#d9534f' }, 3],
  ['Kokosmakrone', { d1: '#fffaf0', d2: '#efe2c8', d3: '#c9b48a', top: 'flakes', tc: '#ffffff' }, 3],
  ['Florentiner', { d1: '#e8b24f', d2: '#c98a28', d3: '#8a5a10', top: 'flakes', tc: '#ffe2a0' }, 4],
  ['Amerikaner', { d1: '#f7d796', d2: '#e0ad5c', d3: '#a8732c', top: 'half', tc: '#4a2914', tc2: '#fffaf0' }, 4],
  ['Doppelkeks', { d1: '#4e3326', d2: '#33201a', d3: '#1b100c', top: 'cream', tc: '#fff', tc2: '#fff' }, 4],
  ['Erdnusskeks', { d1: '#e6b77a', d2: '#c38a45', d3: '#87591e', top: 'flakes', tc: '#d8a865' }, 5],
  ['Macadamia', { d1: '#f2c27a', d2: '#c9843a', d3: '#8f5520', top: 'chips', tc: '#fffaf0' }, 5],
  ['Matcha-Keks', { d1: '#c4e09a', d2: '#93b864', d3: '#5d7e36', top: 'chips', tc: '#fffaf0' }, 5],
  ['Himbeertraum', { d1: '#ffc2d6', d2: '#f28bb0', d3: '#b54f78', top: 'chips', tc: '#c2185b' }, 6],
  ['Zitronenkeks', { d1: '#fff3a6', d2: '#f6d55c', d3: '#c09b1e', top: 'glaze', tc: '#fffde8' }, 6],
  ['Karamellkeks', { d1: '#e8a35a', d2: '#c47a2c', d3: '#86480f', top: 'glaze', tc: '#d88a32' }, 6],
  ['Marzipankeks', { d1: '#fbe6d0', d2: '#efc9a4', d3: '#b98c64', top: 'cream', tc: '#ff8fa8', tc2: '#fff' }, 7],
  ['Pistazienkeks', { d1: '#d8ecb2', d2: '#a9cc7a', d3: '#6d9142', top: 'flakes', tc: '#7cb342' }, 7],
  ['Espressokeks', { d1: '#7a5236', d2: '#563621', d3: '#2f1c10', top: 'sugar', tc: '#c9a27a' }, 8],
  ['Honigkeks', { d1: '#ffd77a', d2: '#f0aa2e', d3: '#a86a0a', top: 'glaze', tc: '#ffc23a' }, 8],
  ['Streuselkeks', { d1: '#fff1d6', d2: '#f3cf94', d3: '#b48a4e', top: 'dots' }, 9],
  ['Mandelkeks', { d1: '#f4d3a4', d2: '#d9a866', d3: '#9a6a2c', top: 'flakes', tc: '#fbe8c6' }, 9],
  ['Sternenkeks', { d1: '#4a5bd6', d2: '#2a3496', d3: '#151b55', top: 'gold', shape: 'star' }, 10],
  ['Goldkeks', { d1: '#fff2a8', d2: '#f2c94c', d3: '#a8780a', top: 'gold' }, 12],
].map(([name, look, pct], i) => ({ name, look, pct, url: svgUrl(cookieSVG(look, 96)), i }));
const BIG_LOOK = { d1: '#f5c982', d2: '#d18e42', d3: '#93561f', top: 'chips', tc: '#4a2914' };

// ───────────────────────── Upgrades ─────────────────────────
const TIER_OWN = [1, 5, 25, 50, 100, 150, 200, 250, 300, 400];
const TIER_COST = [10, 50, 500, 5e4, 5e6, 5e8, 5e10, 5e12, 5e14, 5e17];
const TIER_NAME = ['Grundausstattung', 'Profi-Werkzeug', 'Meisterbrief', 'Turbo-Modus', 'Goldene Ausgabe', 'Diamant-Edition', 'Kosmische Kraft', 'Jenseits des Teigs', 'Unendlichkeit', 'Ur-Keks-Segen'];
const TIER_COL = ['#9aa3b1', '#7cc35a', '#4fa8e0', '#a46bff', '#ffb02e', '#4dd0e1', '#ff5c8a', '#ffd23f', '#ffffff', '#ff3b3b'];
const SPECIAL = {
  hand: ['Starker Zeigefinger', 'Doppelklick-Technik', 'Klick-Handschuh', 'Tausend Finger', 'Millionen Finger', 'Milliarden Finger', 'Billionen Finger', 'Unzählbare Finger', 'Finger-Galaxie', 'Allfinger'],
  oma: ['Lesebrille', 'Kaffeekränzchen', 'Geheimes Familienrezept', 'Rollator mit Turbo', 'Strickkreis der Backkunst', 'Oma-Gewerkschaft', 'Großoma-Rat', 'Unsterbliche Urgroßoma', 'Oma-Dynastie', 'Die Ur-Oma'],
  ofen: ['Umluft', 'Doppeltür', 'Steinofen', 'Hitzeschild', 'Lavaglut', 'Sonnenkern-Heizung', 'Plasma-Ofen', 'Ofen der Ewigkeit', 'Sternenglut', 'Urknall-Ofen'],
};
const UP = [];
const upById = {};
function addUp(u) { UP.push(u); upById[u.id] = u; }
B.forEach((b, i) => TIER_OWN.forEach((own, t) => addUp({
  id: `t${i}_${t}`, kind: 'tier', b: i, t, cost: b.base * TIER_COST[t],
  name: SPECIAL[b.id] ? SPECIAL[b.id][t] : `${b.short}: ${TIER_NAME[t]}`,
  desc: i === 0 && t < 3 ? `${b.name} und Klicks bringen doppelt so viel.` : `${b.name} backen doppelt so viel.`,
  unlock: (S) => S.owned[i] >= own, icon: b.url, ring: TIER_COL[t],
})));
// Oma-Hilfe: für jedes Gebäude ab dem Ofen
B.forEach((b, i) => { if (i < 2) return; addUp({ id: `o${i}`, kind: 'oma', b: i, cost: b.base * 40, name: `Oma hilft: ${b.short}`, desc: `Omas backen doppelt so viel. ${b.name} +1 % je Oma.`, unlock: (S) => S.owned[1] >= 1 && S.owned[i] >= 15, icon: B[1].url, sub: b.url, ring: '#ff8fa8' }); });
// Klick-Kraft
[['Mehlstaub-Hände', 5e4, 1000], ['Teig-Daumen', 5e6, 2500], ['Hypnose-Klick', 5e8, 5000], ['Quanten-Klick', 5e10, 10000], ['Klick der Götter', 5e13, 25000], ['Ur-Klick', 5e16, 50000]].forEach(([name, cost, clicks], k) => addUp({ id: `c${k}`, kind: 'click', cost, name, desc: 'Jeder Klick bringt zusätzlich 1 % deiner Kekse pro Sekunde.', unlock: (S) => S.handmade >= cost / 10 || S.clicks >= clicks, icon: svgUrl(ART.zeiger), ring: '#4f7cff' }));
// Sorten
SORTEN.forEach((s, k) => addUp({ id: `s${k}`, kind: 'sorte', s: k, cost: 9.99e4 * Math.pow(7.5, k), name: s.name, desc: `Neues Rezept: +${s.pct} % Keksproduktion. Auch als Look für den großen Keks.`, unlock: (S) => S.baked >= 9.99e4 * Math.pow(7.5, k) * 0.4, icon: s.url, ring: '#e0a83a' }));
// Glücksstern
[['Glücksbringer', 7.7e6, 'Glückssterne erscheinen doppelt so oft.'], ['Hufeisen', 7.7e8, 'Glücksstern-Effekte halten doppelt so lange.'], ['Sternschnuppe', 7.7e11, 'Glückssterne bleiben doppelt so lange sichtbar.']].forEach(([name, cost, desc], k) => addUp({ id: `g${k}`, kind: 'gold', k, cost, name, desc, unlock: (S) => S.gold >= [7, 27, 77][k], icon: svgUrl(ART.stern), ring: '#ffd23f' }));

// Rezeptbuch (Prestige) – kostet Rezeptsterne, bleibt nach Neustart
const PS = [
  { id: 'p1', name: 'Zweite Chance', cost: 1, desc: 'Offline-Backen: 75 % statt 50 %.' },
  { id: 'p2', name: 'Oma-Erbe', cost: 3, desc: 'Nach jedem Neustart: 10 Finger und 5 Omas geschenkt.' },
  { id: 'p3', name: 'Glücksklee', cost: 5, desc: 'Glückssterne kommen 25 % häufiger.' },
  { id: 'p4', name: 'Ewige Glut', cost: 10, desc: 'Offline-Backen: 100 %.' },
  { id: 'p5', name: 'Sternenteig', cost: 25, desc: '+10 % Keksproduktion.' },
  { id: 'p6', name: 'Goldene Hände', cost: 50, desc: 'Klicks bringen 3× so viel.' },
  { id: 'p7', name: 'Zeitlupe', cost: 100, desc: 'Glücksstern-Effekte halten 30 % länger.' },
  { id: 'p8', name: 'Ur-Rezept', cost: 250, desc: '+25 % Keksproduktion.' },
  { id: 'p9', name: 'Kosmischer Rabatt', cost: 1000, desc: 'Alle Gebäude 10 % billiger.' },
  { id: 'p10', name: 'Keks-Unendlichkeit', cost: 5000, desc: '+50 % Keksproduktion.' },
];

// ───────────────────────── Erfolge ─────────────────────────
const ACH = [];
const achAdd = (id, name, desc, test, art = 'pokal') => ACH.push({ id, name, desc, test, url: typeof art === 'string' && ART[art] ? svgUrl(ART[art]) : art });
['Erster Krümel', 'Naschkatze', 'Keksliebhaber', 'Backstuben-Held', 'Keks-Millionär', 'Keks-Milliardär', 'Keks-Billionär', 'Teig-Tycoon', 'Keks-Magnat', 'Krümel-Kaiser', 'Weltweiter Keks', 'Planet aus Teig', 'Sonnensystem-Bäcker', 'Galaktischer Bäcker', 'Universums-Keks', 'Jenseits der Zahlen'].forEach((n, k) => { const v = k === 0 ? 1 : k === 1 ? 1e3 : k === 2 ? 1e5 : Math.pow(10, 3 * (k - 1)); achAdd(`b${k}`, n, `Backe insgesamt ${fmt(v)} Kekse.`, (S) => S.allTime >= v); });
['Langsam warm', 'Auf Touren', 'Backmaschine', 'Kekswerk', 'Fließband-Profi', 'Keks-Kraftwerk', 'Teig-Tsunami', 'Keks-Lawine', 'Krümel-Kosmos', 'Unaufhaltsam', 'Keks-Singularität'].forEach((n, k) => { const v = Math.pow(10, k < 5 ? k : 5 + (k - 5) * 2); achAdd(`r${k}`, n, `Erreiche ${fmt(v)} Kekse pro Sekunde.`, (S, G) => G.cps >= v); });
[['Tipper', 1], ['Klicker', 100], ['Dauerklicker', 1000], ['Fingerakrobat', 5000], ['Klick-Weltmeister', 25000], ['Unermüdlich', 100000]].forEach(([n, v], k) => achAdd(`k${k}`, n, `Klicke ${fmt(v)}-mal auf den Keks.`, (S) => S.clicks >= v, 'zeiger'));
B.forEach((b, i) => [[1, b.first], [50, `${b.short}-Sammler`], [100, `${b.short}-Baron`], [200, `${b.short}-Imperium`], [400, `${b.short}-Legende`]].forEach(([v, n]) => achAdd(`h${i}_${v}`, n, `Besitze ${v} × ${b.name}.`, (S) => S.owned[i] >= v, b.url)));
[['Glückspilz', 1], ['Sternenjäger', 7], ['Sternenfänger', 27], ['Sternenkenner', 77], ['Sternenmeister', 777]].forEach(([n, v], k) => achAdd(`g${k}`, n, `Fange ${v} Glückssterne.`, (S) => S.gold >= v, 'stern'));
[['Neuanfang', 1], ['Wiedergeboren', 5], ['Ewiger Bäcker', 10]].forEach(([n, v], k) => achAdd(`n${k}`, n, `Fange ${v}-mal neu an (Rezeptbuch).`, (S) => S.resets >= v, 'buch'));
[['Rezept-Sammler', 1, 0], ['Rezept-Kenner', 10, 1], ['Großes Rezeptbuch', 100, 2], ['Sterne-Koch', 1000, 3]].forEach(([n, v, k]) => achAdd(`p${k}`, n, `Sammle ${v} Rezeptsterne.`, (S) => S.stars >= v, 'buch'));
achAdd('x0', 'Oma-Armee', 'Besitze 100 Omas und kein einziges anderes Gebäude außer Fingern.', (S) => S.owned[1] >= 100 && S.owned.every((o, i) => i < 2 || o === 0), 'oma');
achAdd('x1', 'Alle Sorten', 'Kaufe alle Keks-Sorten.', (S) => SORTEN.every((s, k) => S.up['s' + k]), SORTEN[24].url);
achAdd('x2', 'Weihnachtsbäcker', 'Backe im Dezember.', () => new Date().getMonth() === 11, SORTEN[3].url);
achAdd('x3', 'Nachteule', 'Spiele zwischen Mitternacht und 4 Uhr.', () => new Date().getHours() < 4, 'stern');
achAdd('x4', 'Geduld', 'Kehre nach mindestens 1 Stunde Pause zurück.', (S, G) => G.awayLong, 'zeit');
achAdd('x5', 'Vom Finger zur Galaxie', 'Besitze mindestens 1 von jedem Gebäude.', (S) => S.owned.every((o) => o > 0), 'galaxie');
achAdd('x6', 'Sparfuchs', 'Habe 1 Mrd. Kekse gleichzeitig auf dem Konto.', (S) => S.bank >= 1e9, SORTEN[0].url);

// ───────────────────────── Nachrichten-Ticker ─────────────────────────
const NEWS = [
  [() => true, 'Krümelreich-Tagesblatt: „Ein Keks am Tag hält schlechte Laune fern.“'],
  [(S) => S.owned[1] === 0, 'Gerücht: Irgendwo wartet eine Oma darauf, für dich zu backen.'],
  [(S) => S.owned[1] > 0, 'Oma Gertrud: „Früher haben wir alles mit der Hand gerührt!“'],
  [(S) => S.owned[1] > 0, 'Oma Hildegard verrät: Das Geheimnis ist mehr Butter. Immer mehr Butter.'],
  [(S) => S.owned[1] >= 10, 'Strickkreis meldet: Omas stricken jetzt nur noch Topflappen.'],
  [(S) => S.owned[1] >= 50, 'Eilmeldung: Omas gründen Gewerkschaft und fordern mehr Kaffeepausen.'],
  [(S) => S.owned[1] >= 100, 'Stadtrat besorgt: Es gibt mehr Omas als Bürgersteige.'],
  [(S) => S.owned[2] > 0, 'Wetter: In der Nähe deiner Öfen bleibt es warm und duftig.'],
  [(S) => S.owned[3] > 0, 'Bauern jubeln: Weizen ist das neue Gold.'],
  [(S) => S.owned[4] > 0, 'Windmühlen drehen sich – auch ohne Wind, nur aus Begeisterung.'],
  [(S) => S.owned[6] > 0, 'Verkehr: Lieferwagen-Stau auf der A5, alle riechen nach Vanille.'],
  [(S) => S.owned[7] > 0, 'Wirtschaft: Keksfabrik ist jetzt größter Arbeitgeber im Odenwald.'],
  [(S) => S.owned[8] > 0, 'Wissenschaft: Schokolade fließt bergauf, wenn man sie lieb bittet.'],
  [(S) => S.owned[10] > 0, 'Hafen meldet: Frachter mit 40 Containern Streuseln eingetroffen.'],
  [(S) => S.owned[11] > 0, 'Raumfahrt: Astronauten bestellen „das Übliche“ – Doppelkeks.'],
  [(S) => S.owned[12] > 0, 'Labor-Unfall: Forscher verwandelt aus Versehen Brokkoli in Keks. Niemand beschwert sich.'],
  [(S) => S.owned[13] > 0, 'Aus dem Teig-Portal krabbeln kleine freundliche Teigwesen.'],
  [(S) => S.owned[14] > 0, 'Zeitreisende berichten: In der Zukunft gibt es nur noch Kekse.'],
  [(S) => S.owned[15] > 0, 'Astronomen entdecken: Die Milchstraße heißt jetzt Kekstraße.'],
  [(S, G) => G.cps > 1e6, 'Börse: Keks-Aktie steigt um 4000 %. Analysten: „Lecker.“'],
  [(S, G) => G.cps > 1e9, 'Umfrage: 98 % der Menschen bestehen jetzt zu 2 % aus Keksen.'],
  [(S) => S.clicks > 500, 'Fitness-Tipp: Keks-Klicken trainiert den Zeigefinger.'],
  [(S) => S.gold > 0, 'Sterngucker: Glückssterne fallen öfter, wenn man an Kekse denkt.'],
  [() => new Date().getMonth() === 11, 'Advent: Überall riecht es nach Zimtsternen und Lebkuchen.'],
  [(S) => S.resets > 0, 'Legende: Ein Bäcker hat alles aufgegeben – und kam stärker zurück.'],
  [() => true, 'Tipp: Glückssterne fliegen manchmal über den Bildschirm. Schnell antippen!'],
  [() => true, 'Tipp: Gebäude lange gedrückt halten (oder mit Maus drüberfahren) zeigt Infos.'],
  [() => true, 'Tipp: Lernen nicht vergessen – die Omas backen auch, wenn du weg bist.'],
];

// ───────────────────────── Spielstand ─────────────────────────
function freshState(keep) {
  return {
    v: 1, bank: 0, baked: 0, handmade: 0, clicks: keep ? keep.clicks : 0, owned: new Array(NB).fill(0), up: {},
    ach: keep ? keep.ach : {}, allTime: keep ? keep.allTime : 0, stars: keep ? keep.stars : 0, spent: keep ? keep.spent : 0, ps: keep ? keep.ps : {},
    gold: keep ? keep.gold : 0, resets: keep ? keep.resets : 0, started: Date.now(), firstPlay: keep ? keep.firstPlay : Date.now(), last: Date.now(), playTime: keep ? keep.playTime : 0,
    opts: keep ? keep.opts : { sound: 1, fx: 1, skin: -1 }, bestCps: keep ? keep.bestCps : 0,
  };
}
function loadState() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; const s = JSON.parse(raw); return fixState(s); } catch (e) { return null; }
}
function fixState(s) {
  const f = freshState();
  for (const k in f) if (s[k] == null) s[k] = f[k];
  if (!Array.isArray(s.owned)) s.owned = f.owned;
  while (s.owned.length < NB) s.owned.push(0);
  s.opts = { ...f.opts, ...s.opts };
  for (const k of ['bank', 'baked', 'allTime', 'handmade']) if (!isFinite(s[k]) || s[k] < 0) s[k] = 0;
  return s;
}
const encode = (S) => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
const decode = (t) => fixState(JSON.parse(decodeURIComponent(escape(atob(t.trim())))));

// ───────────────────────── Sound ─────────────────────────
let AC = null;
function snd(kind, S) {
  if (!S.opts.sound) return;
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const t = AC.currentTime;
    const tone = (f, f2, dur, type = 'sine', vol = 0.12, at = 0) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t + at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + at + dur);
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      o.connect(g).connect(AC.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
    };
    if (kind === 'click') tone(rnd(420, 560), 180, 0.09, 'sine', 0.13);
    else if (kind === 'buy') { tone(660, 0, 0.08, 'triangle', 0.09); tone(990, 0, 0.12, 'triangle', 0.08, 0.06); }
    else if (kind === 'up') { [523, 659, 784].forEach((f, i) => tone(f, 0, 0.14, 'triangle', 0.08, i * 0.06)); }
    else if (kind === 'gold') { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0, 0.18, 'sine', 0.09, i * 0.07)); }
    else if (kind === 'ach') { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.35, 'triangle', 0.06, i * 0.05)); }
    else if (kind === 'sell') tone(500, 220, 0.14, 'square', 0.04);
    else if (kind === 'no') tone(180, 120, 0.12, 'square', 0.04);
  } catch (e) { /* kein Ton */ }
}

// ───────────────────────── CSS ─────────────────────────
let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
.kk{position:absolute;inset:0;display:grid;grid-template-columns:minmax(300px,31%) 1fr minmax(320px,30%);grid-template-rows:auto 1fr;background:#2a1a10;color:#3b2415;font-family:var(--font,system-ui);user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.kk *{box-sizing:border-box}
.kk-tick{grid-column:1/-1;height:34px;display:flex;align-items:center;gap:10px;padding:0 14px;background:linear-gradient(#3b2415,#2a1a10);color:#ffe7c2;font:600 14px var(--font,system-ui);overflow:hidden;white-space:nowrap;border-bottom:1px solid #5a3a22}
.kk-tick b{color:#ffcf5a;font-weight:800;flex:0 0 auto}
.kk-tick span{display:inline-block;animation:kkin .5s ease}
@keyframes kkin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.kk-left{position:relative;overflow:hidden;background:radial-gradient(circle at 50% 46%,#4a2c18,#24150b 75%)}
.kk-left canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:pointer}
.kk-bank{position:absolute;left:0;right:0;top:14px;text-align:center;pointer-events:none;color:#fff6e6;text-shadow:0 2px 10px rgba(0,0,0,.6)}
.kk-bank b{display:block;font:900 clamp(24px,3.4vw,38px)/1.1 var(--font,system-ui);letter-spacing:-.5px}
.kk-bank small{display:block;font:700 15px var(--font,system-ui);color:#ffd79a;margin-top:3px}
.kk-buffs{position:absolute;left:10px;right:10px;bottom:60px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;pointer-events:none}
.kk-buff{background:rgba(255,210,63,.92);color:#4a2c08;border-radius:999px;padding:5px 11px;font:800 13px var(--font,system-ui);box-shadow:0 2px 10px rgba(255,200,40,.5)}
.kk-lbar{position:absolute;left:8px;right:8px;bottom:10px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap}.kk-lbar .kk-btn{white-space:nowrap;padding:0 11px}
.kk-btn{border:0;border-radius:12px;padding:0 14px;height:40px;font:800 14px var(--font,system-ui);background:#fff3df;color:#3b2415;box-shadow:0 2px 0 #c9a27a,0 4px 14px rgba(0,0,0,.25);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.kk-btn:active{transform:translateY(2px);box-shadow:0 0 0 #c9a27a}
.kk-btn.gold{background:linear-gradient(#ffe27a,#f2b632);color:#4a2c08;box-shadow:0 2px 0 #b9770e,0 4px 14px rgba(0,0,0,.25)}
.kk-btn.dark{background:#4a2c18;color:#ffe7c2;box-shadow:0 2px 0 #24150b}
.kk-btn.on{background:#3b2415;color:#ffcf5a}
.kk-btn img{width:22px;height:22px}
.kk-mid{position:relative;overflow-y:auto;overflow-x:hidden;background:#f6e9d6;border-left:6px solid #5a3a22;border-right:6px solid #5a3a22;-webkit-overflow-scrolling:touch}
.kk-mid canvas{display:block;width:100%}
.kk-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#8a6a4a;font:700 16px var(--font,system-ui);text-align:center;padding:30px}
.kk-empty img{width:90px;opacity:.6}
.kk-shop{position:relative;display:flex;flex-direction:column;min-height:0;background:#fff8ee}
.kk-sh{padding:10px 12px 8px;background:#5a3a22;color:#ffe7c2;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.kk-sh h3{margin:0;font:900 17px var(--font,system-ui);flex:1}
.kk-seg{display:flex;background:#3b2415;border-radius:10px;padding:3px;gap:2px}
.kk-seg button{border:0;background:transparent;color:#ffe7c2;font:800 13px var(--font,system-ui);padding:6px 9px;border-radius:8px;cursor:pointer}
.kk-seg button.on{background:#ffcf5a;color:#3b2415}
.kk-scroll{flex:1;overflow-y:auto;min-height:0;-webkit-overflow-scrolling:touch}
.kk-ups{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px;background:#f3e3cc;border-bottom:2px solid #e6cfae;min-height:72px}
.kk-ups .none{color:#a68a6a;font:600 13px var(--font,system-ui);align-self:center}
.kk-up{position:relative;width:54px;height:54px;border-radius:12px;background:#fffaf2;border:3px solid var(--r,#9aa3b1);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .12s;padding:0}
.kk-up img{width:40px;height:40px;pointer-events:none}
.kk-up .sub{position:absolute;right:-4px;bottom:-4px;width:24px;height:24px;border-radius:7px;background:#fff;border:2px solid #3b2415}
.kk-up.no{filter:grayscale(.75);opacity:.55}
.kk-up.yes{box-shadow:0 0 0 3px rgba(255,207,90,.6),0 0 14px rgba(255,190,40,.7);animation:kkp 1.6s ease-in-out infinite}
@keyframes kkp{50%{transform:scale(1.06)}}
.kk-all{margin-left:auto;align-self:center}
.kk-b{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid #eedcc3;cursor:pointer;position:relative;background:#fff8ee;transition:background .15s}
.kk-b:hover{background:#fff1dc}
.kk-b.no{opacity:.55}
.kk-b.no .kk-bc{color:#c0392b}
.kk-b.lock{pointer-events:none;opacity:.5}.kk-b.lock .kk-bi{background:#e6d6bf}.kk-b.lock .kk-bi img{filter:brightness(0) opacity(.3)}
.kk-b.kk-fl{animation:kkf .4s ease}
@keyframes kkf{from{background:#ffe08a}to{background:#fff8ee}}
.kk-bi{width:52px;height:52px;flex:0 0 52px;border-radius:12px;background:linear-gradient(var(--a),var(--b));display:flex;align-items:center;justify-content:center}
.kk-bi img{width:44px;height:44px;pointer-events:none}
.kk-bt{flex:1;min-width:0}
.kk-bt b{display:block;font:800 16px var(--font,system-ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kk-bc{font:700 14px var(--font,system-ui);color:#2e7d32;display:flex;align-items:center;gap:4px}
.kk-bc img{width:16px;height:16px}
.kk-bn{font:900 30px var(--font,system-ui);color:#d9c2a2;min-width:44px;text-align:right}
.kk-info{position:absolute;left:10px;right:10px;bottom:10px;background:#3b2415;color:#fff3df;border-radius:16px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.4);z-index:5;display:none;font:500 14px/1.4 var(--font,system-ui)}
.kk-info.in{display:block;animation:kkin .18s ease}
.kk-info h4{margin:0 0 2px;font:900 17px var(--font,system-ui);color:#ffcf5a;display:flex;align-items:center;gap:8px}
.kk-info h4 img{width:34px;height:34px;background:#fff8ee;border-radius:9px;padding:2px}
.kk-info .q{color:#d9c2a2;font-style:italic;font-size:13px}
.kk-info .row{display:flex;gap:8px;margin-top:10px;align-items:center}
.kk-info .row .kk-btn{flex:1;justify-content:center}
.kk-gold{position:absolute;width:76px;height:76px;z-index:6;cursor:pointer;animation:kkg 1.2s ease-in-out infinite;filter:drop-shadow(0 0 14px rgba(255,215,60,.95))}
@keyframes kkg{50%{transform:scale(1.13) rotate(8deg)}}
.kk-toast{position:absolute;left:10px;bottom:62px;z-index:9;display:flex;flex-direction:column-reverse;gap:8px;pointer-events:none;max-width:calc(100% - 20px)}.kk.sm .kk-toast{bottom:122px}.kk.md .kk-toast{bottom:auto;top:calc(34px + 58% - 70px);flex-direction:column}
.kk-t{display:flex;gap:10px;align-items:center;background:#fff8ee;border:3px solid #ffcf5a;border-radius:14px;padding:8px 12px;box-shadow:0 8px 24px rgba(0,0,0,.35);animation:kkt .35s ease;font:600 13px var(--font,system-ui);max-width:320px}
.kk-t img{width:38px;height:38px}
.kk-t b{display:block;font:900 15px var(--font,system-ui)}
@keyframes kkt{from{transform:translateX(120%)}to{transform:none}}
.kk-modal{position:absolute;inset:0;background:rgba(20,10,4,.6);z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;animation:kkin .2s ease}
.kk-card{background:#fff8ee;border-radius:22px;width:min(760px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.kk-ch{display:flex;align-items:center;gap:8px;padding:12px 14px;background:#5a3a22;color:#ffe7c2}
.kk-ch h3{flex:1;margin:0;font:900 19px var(--font,system-ui)}
.kk-cb{padding:16px;overflow-y:auto}
.kk-stats{display:grid;grid-template-columns:1fr auto;gap:6px 16px;font:600 15px var(--font,system-ui)}
.kk-stats span:nth-child(even){font-weight:900;text-align:right}
.kk-stats h5{grid-column:1/-1;margin:12px 0 2px;font:900 14px var(--font,system-ui);color:#a0703a;text-transform:uppercase;letter-spacing:.5px}
.kk-achs{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:8px}
.kk-ach{aspect-ratio:1;border-radius:12px;background:#f3e3cc;display:flex;align-items:center;justify-content:center;border:3px solid #e6cfae;cursor:pointer}
.kk-ach img{width:70%;height:70%}
.kk-ach.off img{filter:brightness(0) opacity(.18)}
.kk-ach.on{background:#fff1c9;border-color:#ffcf5a}
.kk-ps{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.kk-p{border-radius:14px;padding:12px;background:#f3e3cc;border:3px solid #e6cfae;display:flex;flex-direction:column;gap:6px;font:600 14px var(--font,system-ui)}
.kk-p b{font:900 16px var(--font,system-ui)}
.kk-p.have{background:#fff1c9;border-color:#ffcf5a}
.kk-hint{position:absolute;left:50%;top:62%;transform:translateX(-50%);background:#fff8ee;border-radius:14px;padding:8px 14px;font:800 15px var(--font,system-ui);pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.35);animation:kkp 1.4s ease-in-out infinite;white-space:nowrap}
.kk-skins{display:flex;flex-wrap:wrap;gap:8px}
.kk-skin{width:58px;height:58px;border-radius:14px;border:3px solid #e6cfae;background:#f3e3cc;padding:4px;cursor:pointer}
.kk-skin.on{border-color:#ffcf5a;background:#fff1c9}
.kk-skin img{width:100%;height:100%}
.kk textarea{width:100%;height:90px;border-radius:12px;border:2px solid #e6cfae;padding:8px;font:12px monospace}
.kk-opt{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 16px}
.kk-tabs{display:none}
/* mittel: Keks + Laden, Bäckerei unter dem Keks */
.kk.md{grid-template-columns:44% 1fr;grid-template-rows:auto 58% 1fr}
.kk.md .kk-left{grid-column:1;grid-row:2}
.kk.md .kk-mid{grid-column:1;grid-row:3;border-left:0;border-right:6px solid #5a3a22;border-top:6px solid #5a3a22}
.kk.md .kk-shop{grid-column:2;grid-row:2/4}
/* schmal: Reiter unten */
.kk.sm{grid-template-columns:1fr;grid-template-rows:auto 1fr auto}
.kk.sm .kk-left,.kk.sm .kk-mid,.kk.sm .kk-shop{grid-column:1;grid-row:2;display:none;border:0}
.kk.sm[data-tab=keks] .kk-left,.kk.sm[data-tab=back] .kk-mid,.kk.sm[data-tab=laden] .kk-shop{display:flex;flex-direction:column}
.kk.sm[data-tab=keks] .kk-left{display:block}
.kk.sm[data-tab=back] .kk-mid{display:block}
.kk.sm .kk-tabs{display:flex;grid-row:3;background:#3b2415;padding:6px;gap:6px}
.kk-tabs button{flex:1;border:0;border-radius:10px;height:44px;background:transparent;color:#ffe7c2;font:800 14px var(--font,system-ui);display:flex;align-items:center;justify-content:center;gap:6px}
.kk-tabs button.on{background:#ffcf5a;color:#3b2415}
.kk-tabs img{width:24px;height:24px}
`;
  document.head.append(st);
}

// ───────────────────────── Spiel ─────────────────────────
export function keksGame(fx) {
  css();
  let S = loadState() || freshState();
  const G = { cps: 0, click: 1, bm: new Array(NB).fill(1), bcps: new Array(NB).fill(0), mult: 1, buffs: [], awayLong: false, buyN: 1, sell: false, dirty: true, goldNext: 0, goldEl: null, sel: null };
  const isDec = new Date().getMonth() === 11;

  // ── DOM ──
  const root = document.createElement('div'); root.className = 'kk'; root.dataset.tab = 'keks';
  const cookieUrl = () => S.opts.skin >= 0 && S.up['s' + S.opts.skin] ? SORTEN[S.opts.skin].url : svgUrl(cookieSVG(BIG_LOOK, 400));
  root.innerHTML = `
  <div class="kk-tick"><b>KRÜMELREICH</b><span></span></div>
  <div class="kk-left"><canvas></canvas>
    <div class="kk-bank"><b>0 Kekse</b><small>pro Sekunde: 0</small></div>
    <div class="kk-buffs"></div>
    <div class="kk-lbar">
      <button class="kk-btn dark" data-m="stats" title="Statistik">📊</button>
      <button class="kk-btn dark" data-m="ach"><img src="${svgUrl(ART.pokal)}" alt="">Erfolge</button>
      <button class="kk-btn gold" data-m="prest"><img src="${svgUrl(ART.buch)}" alt="">Rezeptbuch</button>
      <button class="kk-btn dark" data-m="opt" title="Optionen">⚙︎</button>
    </div></div>
  <div class="kk-mid"><canvas></canvas><div class="kk-empty"><img src="${B[1].url}" alt=""><div>Hier entsteht deine Bäckerei.<br>Kaufe rechts Finger, Omas und Öfen!</div></div></div>
  <div class="kk-shop">
    <div class="kk-sh"><h3>Laden</h3><div class="kk-seg kk-mode"><button data-s="0" class="on">Kaufen</button><button data-s="1">Verkaufen</button></div>
      <div class="kk-seg kk-n"><button data-n="1" class="on">1</button><button data-n="10">10</button><button data-n="100">100</button><button data-n="max">Max</button></div></div>
    <div class="kk-scroll"><div class="kk-ups"></div><div class="kk-blist"></div></div>
    <div class="kk-info"></div>
  </div>
  <div class="kk-tabs"><button data-t="keks" class="on"><img src="${svgUrl(cookieSVG(BIG_LOOK, 60))}" alt="">Keks</button><button data-t="back"><img src="${B[1].url}" alt="">Bäckerei</button><button data-t="laden"><img src="${B[5].url}" alt="">Laden</button></div>
  <div class="kk-toast"></div>`;
  fx.stage.replaceChildren(root);
  const $ = (s) => root.querySelector(s);
  const cvL = $('.kk-left canvas'), cxL = cvL.getContext('2d');
  const cvM = $('.kk-mid canvas'), cxM = cvM.getContext('2d');
  const elBank = $('.kk-bank b'), elCps = $('.kk-bank small'), elBuffs = $('.kk-buffs'), elTick = $('.kk-tick span');
  const elUps = $('.kk-ups'), elList = $('.kk-blist'), elInfo = $('.kk-info'), elToast = $('.kk-toast'), elEmpty = $('.kk-empty');
  const leftBox = $('.kk-left'), midBox = $('.kk-mid');

  // Größe / Layout
  let dpr = Math.min(2, window.devicePixelRatio || 1), LW = 0, LH = 0, MW = 0;
  const resize = () => {
    const w = root.clientWidth;
    root.classList.toggle('sm', w < 680); root.classList.toggle('md', w >= 680 && w < 1080);
    LW = leftBox.clientWidth; LH = leftBox.clientHeight; cvL.width = LW * dpr; cvL.height = LH * dpr;
    MW = midBox.clientWidth; G.dirty = true;
  };
  const ro = new ResizeObserver(resize); ro.observe(root);

  // ── Berechnung ──
  const hasPS = (id) => !!S.ps[id];
  function recompute() {
    const bm = new Array(NB).fill(1); let clickMul = 1, clickPct = 0, sortPct = 0;
    for (const u of UP) {
      if (!S.up[u.id]) continue;
      if (u.kind === 'tier') { bm[u.b] *= 2; if (u.b === 0 && u.t < 3) clickMul *= 2; }
      else if (u.kind === 'oma') { bm[1] *= 2; }
      else if (u.kind === 'click') clickPct += 0.01;
      else if (u.kind === 'sorte') sortPct += SORTEN[u.s].pct / 100;
    }
    // Oma-Hilfe: +1 % je Oma
    for (let i = 2; i < NB; i++) if (S.up['o' + i]) bm[i] *= 1 + 0.01 * S.owned[1];
    let mult = (1 + sortPct) * (1 + 0.01 * S.stars) * (1 + 0.01 * Object.keys(S.ach).length);
    if (hasPS('p5')) mult *= 1.1; if (hasPS('p8')) mult *= 1.25; if (hasPS('p10')) mult *= 1.5;
    let buffM = 1; for (const b of G.buffs) if (b.type === 'frenzy') buffM *= b.m;
    G.bm = bm; G.mult = mult; let cps = 0;
    for (let i = 0; i < NB; i++) { let c = B[i].cps * S.owned[i] * bm[i] * mult * buffM; for (const b of G.buffs) if (b.type === 'build' && b.i === i) c *= b.m; G.bcps[i] = c; cps += c; }
    G.cps = cps; G.cpsRaw = cps / buffM;
    let cl = clickMul * (hasPS('p6') ? 3 : 1) + G.cps * clickPct; for (const b of G.buffs) if (b.type === 'click') cl *= b.m;
    G.click = cl;
    G.goldRate = (S.up.g0 ? 2 : 1) * (hasPS('p3') ? 1.25 : 1); G.goldDur = (S.up.g1 ? 2 : 1) * (hasPS('p7') ? 1.3 : 1); G.goldStay = S.up.g2 ? 26 : 13;
    G.offline = hasPS('p4') ? 1 : hasPS('p1') ? 0.75 : 0.5; G.priceM = hasPS('p9') ? 0.9 : 1;
    if (G.cps > S.bestCps) S.bestCps = G.cps;
  }
  const price = (i, n = 1) => { const b = B[i].base * G.priceM, o = S.owned[i]; return b * Math.pow(1.15, o) * (Math.pow(1.15, n) - 1) / 0.15; };
  const maxBuy = (i) => { const b = B[i].base * G.priceM * Math.pow(1.15, S.owned[i]); if (S.bank < b) return 0; return Math.max(0, Math.floor(Math.log(S.bank * 0.15 / b + 1) / Math.log(1.15))); };
  const sellVal = (i, n) => { let v = 0; for (let k = 0; k < n && S.owned[i] - k > 0; k++) v += B[i].base * G.priceM * Math.pow(1.15, S.owned[i] - k - 1) * 0.5; return v; };
  const earn = (n) => { S.bank += n; S.baked += n; S.allTime += n; };
  const unlocked = (i) => i === 0 || S.owned[i - 1] > 0 || S.owned[i] > 0 || S.allTime >= B[i].base * 0.6;
  const availUps = () => UP.filter((u) => !S.up[u.id] && u.unlock(S)).sort((a, b) => a.cost - b.cost);

  // ── Offline-Backen ──
  recompute();
  {
    const away = (Date.now() - (S.last || Date.now())) / 1000;
    if (away > 60 && G.cps > 0) {
      const sec = Math.min(away, 7 * 86400), got = G.cps * sec * G.offline; earn(got); G.awayLong = away >= 3600;
      setTimeout(() => modal('Willkommen zurück!', (b) => { b.innerHTML = `<div style="text-align:center;font:600 16px var(--font,system-ui)"><img src="${B[1].url}" style="width:96px"><p>Du warst <b>${fmtTime(away)}</b> weg${away > 7 * 86400 ? ' (gezählt werden höchstens 7 Tage)' : ''}.<br>Deine Bäckerei hat in der Zeit <b>${fmt(got)}</b> Kekse gebacken (${Math.round(G.offline * 100)} %).</p><button class="kk-btn gold" data-x>Weiterbacken</button></div>`; b.querySelector('[data-x]').onclick = closeModal; }), 300);
    }
  }
  if (S.resets === 0 && S.clicks === 0) G.hint = true;

  // ── Speichern ──
  const save = () => { S.last = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* voll */ } };

  // ── Toasts ──
  function toast(img, title, text) {
    const t = document.createElement('div'); t.className = 'kk-t'; t.innerHTML = `<img src="${img}" alt=""><div><b></b><span></span></div>`;
    t.querySelector('b').textContent = title; t.querySelector('span').textContent = text; elToast.prepend(t);
    while (elToast.children.length > 3) elToast.lastChild.remove();
    setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 450); }, 4200);
  }
  function checkAch() {
    for (const a of ACH) if (!S.ach[a.id] && a.test(S, G)) { S.ach[a.id] = Date.now(); toast(a.url, 'Erfolg: ' + a.name, a.desc); snd('ach', S); G.dirty = true; recompute(); }
  }

  // ── Effekte: Partikel, Zahlen, Regen ──
  const parts = [], floats = [], rain = [], snow = [];
  const crumbCols = ['#d18e42', '#93561f', '#f5c982', '#4a2914'];
  function burst(x, y, n, gold) { if (!S.opts.fx) n = Math.min(n, 3); for (let k = 0; k < n; k++) { const a = rnd(0, TAU), v = rnd(80, 320); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: rnd(2, 5.5), c: gold ? (k % 2 ? '#ffd23f' : '#fff6b8') : crumbCols[k % 4], life: rnd(0.5, 1), t: 0, rot: rnd(0, TAU) }); } if (parts.length > 400) parts.splice(0, parts.length - 400); }
  function floatText(x, y, text, col = '#fff') { floats.push({ x: x + rnd(-14, 14), y, text, col, t: 0 }); if (floats.length > 40) floats.shift(); }

  // ── großer Keks ──
  let ck = { s: 1, v: 0, rot: 0, hover: false }, cookieImg = imgOf(cookieUrl());
  const ckR = () => Math.min(LW * 0.36, LH * 0.27, 190);
  const ckY = () => LH * 0.47;
  function hitCookie(x, y) { return Math.hypot(x - LW / 2, y - ckY()) < ckR() * 1.02; }
  cvL.addEventListener('pointerdown', (e) => {
    const r = cvL.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (!hitCookie(x, y)) return;
    e.preventDefault();
    const n = G.click; earn(n); S.handmade += n; S.clicks++; G.hint = false;
    ck.v -= 2.4; burst(x, y, 7); floatText(x, y - 10, '+' + fmt(n, n < 10 && n % 1 !== 0));
    snd('click', S); G.dirty = true;
  });
  cvL.addEventListener('pointermove', (e) => { const r = cvL.getBoundingClientRect(); ck.hover = hitCookie(e.clientX - r.left, e.clientY - r.top); });
  cvL.addEventListener('pointerleave', () => { ck.hover = false; });

  function drawLeft(dt, now) {
    const c = cxL; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, LW, LH);
    const R = ckR(), cx = LW / 2, cy = ckY();
    // Keks-Regen im Hintergrund (abhängig von Kekse/s)
    const want = S.opts.fx ? Math.min(46, Math.floor(Math.log10(G.cps + 1) * 6)) : 0;
    while (rain.length < want) rain.push({ x: rnd(0, LW), y: rnd(-LH, 0), v: rnd(40, 110), r: rnd(9, 18), rot: rnd(0, TAU), vr: rnd(-1, 1), s: SORTEN[Math.floor(rnd(0, Math.min(SORTEN.length, 1 + Object.keys(S.up).filter((k) => k[0] === 's').length)))] });
    if (rain.length > want) rain.length = want;
    c.globalAlpha = 0.55;
    for (const d of rain) { d.y += d.v * dt; d.rot += d.vr * dt; if (d.y > LH + 20) { d.y = -20; d.x = rnd(0, LW); } const im = spr(d.s.url, 40 * dpr); if (im) { c.save(); c.translate(d.x, d.y); c.rotate(d.rot); c.drawImage(im, -d.r, -d.r, d.r * 2, d.r * 2); c.restore(); } }
    c.globalAlpha = 1;
    // Schnee im Dezember
    if (isDec && S.opts.fx) {
      while (snow.length < 60) snow.push({ x: rnd(0, LW), y: rnd(0, LH), v: rnd(14, 36), r: rnd(1, 3), p: rnd(0, TAU) });
      c.fillStyle = 'rgba(255,255,255,.75)';
      for (const f of snow) { f.y += f.v * dt; f.p += dt; if (f.y > LH) { f.y = -4; f.x = rnd(0, LW); } c.beginPath(); c.arc(f.x + Math.sin(f.p) * 8, f.y, f.r, 0, TAU); c.fill(); }
    }
    // Strahlen + Glühen
    c.save(); c.translate(cx, cy); c.rotate(now * 0.00012);
    c.fillStyle = 'rgba(255,214,140,.07)';
    for (let k = 0; k < 12; k++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(R * 2.4, -R * 0.26); c.lineTo(R * 2.4, R * 0.26); c.fill(); }
    c.restore();
    const g = c.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 1.55); g.addColorStop(0, 'rgba(255,200,110,.45)'); g.addColorStop(1, 'rgba(255,200,110,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R * 1.55, 0, TAU); c.fill();
    // Feder-Schwingung beim Klicken
    const target = ck.hover ? 1.04 : 1; ck.v += (target - ck.s) * 260 * dt; ck.v *= Math.pow(0.0009, dt); ck.s += ck.v * dt; ck.s = clamp(ck.s, 0.82, 1.15);
    ck.rot += dt * 0.05;
    const cim = spr(cookieImg.src, Math.min(1024, R * 2 * dpr * 1.1)); if (cim) { c.save(); c.translate(cx, cy); c.rotate(ck.rot); c.scale(ck.s, ck.s); c.drawImage(cim, -R, -R, R * 2, R * 2); c.restore(); }
    // Finger um den Keks
    const nf = Math.min(S.owned[0], 50);
    if (nf > 0) {
      const hi = spr(B[0].url, 24 * dpr);
      if (hi) for (let k = 0; k < nf; k++) {
        const ring = k < 25 ? 0 : 1, kk = ring ? k - 25 : k, cnt = ring ? Math.min(25, nf - 25) : Math.min(25, nf);
        const a = kk / cnt * TAU + now * 0.00025 * (ring ? -1 : 1), tap = Math.max(0, Math.sin(now * 0.004 + k * 1.7)) * 6;
        const rr = R + 24 + ring * 26 - tap;
        c.save(); c.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); c.rotate(a - Math.PI / 2); c.drawImage(hi, -11, -11, 22, 22); c.restore();
      }
    }
    // Krümel
    c.save();
    for (let k = parts.length - 1; k >= 0; k--) { const p = parts[k]; p.t += dt; p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 6; if (p.t > p.life) { parts.splice(k, 1); continue; } c.globalAlpha = 1 - p.t / p.life; c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.r, -p.r * 0.7, p.r * 2, p.r * 1.4); c.restore(); }
    c.restore();
    // Zahlen
    c.textAlign = 'center'; c.font = '800 21px system-ui,sans-serif'; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = 'rgba(40,20,8,.8)';
    for (let k = floats.length - 1; k >= 0; k--) { const f = floats[k]; f.t += dt; if (f.t > 1.1) { floats.splice(k, 1); continue; } c.globalAlpha = 1 - f.t / 1.1; const y = f.y - f.t * 70; c.strokeText(f.text, f.x, y); c.fillStyle = f.col; c.fillText(f.text, f.x, y); }
    c.globalAlpha = 1;
  }

  // ── Bäckerei-Ansicht (Zeilen mit Gebäuden) ──
  const ROWH = 74;
  function drawMid(now) {
    const rows = []; for (let i = 0; i < NB; i++) if (S.owned[i] > 0) rows.push(i);
    elEmpty.style.display = rows.length ? 'none' : '';
    const H = Math.max(1, rows.length * ROWH);
    if (cvM.width !== MW * dpr || cvM.height !== H * dpr) { cvM.width = MW * dpr; cvM.height = H * dpr; cvM.style.height = H + 'px'; }
    const c = cxM; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, MW, H);
    const t = now / 1000;
    rows.forEach((i, r) => {
      const b = B[i], y0 = r * ROWH;
      const g = c.createLinearGradient(0, y0, 0, y0 + ROWH); g.addColorStop(0, b.bg[0]); g.addColorStop(1, b.bg[1]);
      c.fillStyle = g; c.fillRect(0, y0, MW, ROWH);
      const dark = i === 11 || i === 13 || i === 15;
      if (dark) { c.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 14; k++) { const sx = (k * 97 + i * 31) % MW, sy = y0 + (k * 37) % ROWH; c.fillRect(sx, sy, 1.6, 1.6); } }
      c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, y0 + ROWH - 10, MW, 10);
      c.fillStyle = 'rgba(59,36,21,.35)'; c.fillRect(0, y0 + ROWH - 1, MW, 1);
      const im = spr(b.url, 42 * dpr); if (!im) return;
      const step = 46, startX = 128, n = Math.min(S.owned[i], Math.max(1, Math.floor((MW - startX - 10) / step)));
      for (let k = 0; k < n; k++) {
        const ph = k * 1.37 + i; let x = startX + k * step + 4, y = y0 + 12, rot = 0, sc = 1;
        switch (b.anim) {
          case 'tilt': rot = Math.sin(t * 2 + ph) * 0.12; y += Math.abs(Math.sin(t * 2 + ph)) * -3; break;
          case 'tap': y += Math.max(0, Math.sin(t * 5 + ph)) * -6; break;
          case 'sway': rot = Math.sin(t * 1.4 + ph) * 0.06; break;
          case 'glow': sc = 1 + Math.sin(t * 3 + ph) * 0.03; break;
          case 'drive': x = startX + ((k * step + t * 40 + ph * 9) % (MW - startX)); break;
          case 'float': y += Math.sin(t * 1.6 + ph) * 3; rot = Math.sin(t * 1.6 + ph) * 0.05; break;
          case 'fly': y += Math.sin(t * 2.2 + ph) * 5; break;
          case 'spin': rot = t * (0.6 + (k % 3) * 0.2); break;
          default: y += Math.sin(t * 2 + ph) * 2.5;
        }
        c.save(); c.translate(x + 21, y + 21); c.rotate(rot); c.scale(sc, sc); c.drawImage(im, -21, -21, 42, 42); c.restore();
        // ab und zu fliegt ein Keks raus
        if (S.opts.fx && ((t * 0.7 + ph) % 3.2) < 0.6) { const q = ((t * 0.7 + ph) % 3.2) / 0.6; c.globalAlpha = 1 - q; c.fillStyle = '#d18e42'; c.beginPath(); c.arc(x + 32, y + 4 - q * 18, 4, 0, TAU); c.fill(); c.globalAlpha = 1; }
      }
      // Schild
      c.fillStyle = 'rgba(59,36,21,.88)'; roundRect(c, 8, y0 + 14, 110, 46, 12); c.fill();
      c.fillStyle = '#ffe7c2'; c.font = '800 13px system-ui,sans-serif'; c.textAlign = 'left'; c.fillText(b.short.length > 13 ? b.short.slice(0, 12) + '…' : b.short, 18, y0 + 33);
      c.fillStyle = '#ffcf5a'; c.font = '900 16px system-ui,sans-serif'; c.fillText('× ' + S.owned[i].toLocaleString('de-DE'), 18, y0 + 52);
      if (S.owned[i] > n) { c.fillStyle = 'rgba(59,36,21,.6)'; c.font = '800 12px system-ui,sans-serif'; c.textAlign = 'right'; c.fillText('+' + (S.owned[i] - n).toLocaleString('de-DE'), MW - 8, y0 + ROWH - 14); }
    });
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // ── Laden ──
  const cookieMini = svgUrl(cookieSVG(BIG_LOOK, 40));
  function buildList() {
    elList.innerHTML = B.map((b, i) => `<div class="kk-b" data-b="${i}"><div class="kk-bi" style="--a:${b.bg[0]};--b:${b.bg[1]}"><img src="${b.url}" alt=""></div><div class="kk-bt"><b></b><div class="kk-bc"><img src="${cookieMini}" alt=""><span></span></div></div><div class="kk-bn"></div></div>`).join('');
  }
  buildList();
  let lastUpKey = null;
  function updShop() {
    // Upgrades
    const av = availUps(); const key = av.map((u) => u.id).join(',');
    if (key !== lastUpKey) {
      lastUpKey = key;
      elUps.innerHTML = av.length ? av.slice(0, 40).map((u) => `<button class="kk-up" data-u="${u.id}" style="--r:${u.ring}"><img src="${u.icon}" alt="">${u.sub ? `<img class="sub" src="${u.sub}" alt="">` : ''}</button>`).join('') + (av.length > 1 ? '<button class="kk-btn kk-all" data-all>Alle günstigen</button>' : '') : '<span class="none">Neue Verbesserungen erscheinen, wenn du mehr baust und backst.</span>';
    }
    elUps.querySelectorAll('.kk-up').forEach((el) => { const u = upById[el.dataset.u]; const ok = S.bank >= u.cost; el.classList.toggle('yes', ok); el.classList.toggle('no', !ok); });
    // Gebäude
    let shownLock = 0;
    elList.querySelectorAll('.kk-b').forEach((el) => {
      const i = +el.dataset.b, b = B[i], un = unlocked(i);
      if (!un) { shownLock++; el.style.display = shownLock > 2 ? 'none' : ''; el.classList.add('lock'); el.querySelector('b').textContent = '???'; el.querySelector('.kk-bc span').textContent = fmt(B[i].base * G.priceM); el.querySelector('.kk-bn').textContent = ''; return; }
      el.style.display = ''; el.classList.remove('lock');
      el.querySelector('b').textContent = b.name;
      let n = G.buyN === 'max' ? Math.max(1, maxBuy(i)) : G.buyN, cost, ok;
      if (G.sell) { n = G.buyN === 'max' ? S.owned[i] : Math.min(n, S.owned[i]); cost = sellVal(i, n); ok = n > 0; el.querySelector('.kk-bc span').textContent = n > 0 ? '+' + fmt(cost) + (n > 1 ? ` (${n})` : '') : '–'; }
      else { cost = price(i, n); ok = S.bank >= cost; el.querySelector('.kk-bc span').textContent = fmt(cost) + (n > 1 ? ` (${n}×)` : ''); }
      el.classList.toggle('no', !ok);
      el.querySelector('.kk-bn').textContent = S.owned[i] || '';
    });
    if (G.sel) showInfo(G.sel, true);
  }
  function buyB(i) {
    if (!unlocked(i)) return;
    if (G.sell) {
      const n = G.buyN === 'max' ? S.owned[i] : Math.min(G.buyN, S.owned[i]); if (n <= 0) return snd('no', S);
      const v = sellVal(i, n); S.owned[i] -= n; S.bank += v; snd('sell', S);
    } else {
      const n = G.buyN === 'max' ? maxBuy(i) : G.buyN; if (n <= 0) return snd('no', S);
      const cost = price(i, n); if (S.bank < cost) return snd('no', S);
      S.bank -= cost; S.owned[i] += n; snd('buy', S);
    }
    const el = elList.querySelector(`[data-b="${i}"]`); el.classList.remove('kk-fl'); void el.offsetWidth; el.classList.add('kk-fl');
    recompute(); checkAch(); G.dirty = true; updShop();
  }
  function buyU(id, quiet) {
    const u = upById[id]; if (!u || S.up[id] || !u.unlock(S)) return false;
    if (S.bank < u.cost) { if (!quiet) snd('no', S); return false; }
    S.bank -= u.cost; S.up[id] = 1;
    if (u.kind === 'sorte' && S.opts.skin < 0) { /* Standard bleibt */ }
    if (!quiet) { snd('up', S); toast(u.icon, u.name, u.desc); }
    recompute(); checkAch(); G.dirty = true; return true;
  }
  // Info-Karte
  function showInfo(sel, refresh) {
    G.sel = sel; let html = '';
    if (sel.b != null) {
      const i = sel.b, b = B[i]; if (!unlocked(i)) return hideInfo();
      const each = S.owned[i] ? G.bcps[i] / S.owned[i] : B[i].cps * G.bm[i] * G.mult;
      html = `<h4><img src="${b.url}" alt="">${b.name}</h4><div class="q">${b.desc}</div><div style="margin-top:6px">Besitz: <b>${S.owned[i]}</b> · je Stück <b>${fmt(each, true)}</b>/s<br>Zusammen: <b>${fmt(G.bcps[i], true)}</b>/s${G.cps > 0 ? ` (${Math.round(G.bcps[i] / G.cps * 100)} % von allem)` : ''}</div>`;
    } else {
      const u = upById[sel.u]; if (!u || S.up[u.id]) return hideInfo();
      html = `<h4><img src="${u.icon}" alt="">${u.name}</h4><div>${u.desc}</div><div class="row"><span style="flex:1;font-weight:800">Preis: ${fmt(u.cost)}</span><button class="kk-btn ${S.bank >= u.cost ? 'gold' : ''}" data-buyu="${u.id}">${S.bank >= u.cost ? 'Kaufen' : 'Zu teuer'}</button><button class="kk-btn dark" data-close>✕</button></div>`;
    }
    if (refresh && elInfo.dataset.h === html) return;
    elInfo.dataset.h = html; elInfo.innerHTML = html; elInfo.classList.add('in');
  }
  function hideInfo() { G.sel = null; elInfo.classList.remove('in'); elInfo.dataset.h = ''; }

  // Ereignisse im Laden
  let lp = null;
  elList.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.kk-b'); if (!el) return; const i = +el.dataset.b;
    lp = { i, t: setTimeout(() => { lp.done = true; showInfo({ b: i }); }, 450), done: false };
  });
  const endLp = () => { if (lp) clearTimeout(lp.t); };
  elList.addEventListener('pointerup', (e) => { const el = e.target.closest('.kk-b'); endLp(); if (!el || !lp || lp.done) { lp = null; return; } lp = null; buyB(+el.dataset.b); });
  elList.addEventListener('pointercancel', () => { endLp(); lp = null; });
  elList.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const el = e.target.closest('.kk-b'); if (el) showInfo({ b: +el.dataset.b }); });
  elList.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && G.sel && G.sel.b != null) hideInfo(); });
  elUps.addEventListener('click', (e) => {
    if (e.target.closest('[data-all]')) { let n = 0; for (const u of availUps()) if (buyU(u.id, true)) n++; if (n) { snd('up', S); toast(svgUrl(ART.pokal), `${n} Verbesserungen gekauft`, 'Die günstigsten zuerst.'); } else snd('no', S); updShop(); return; }
    const el = e.target.closest('.kk-up'); if (el) showInfo({ u: el.dataset.u });
  });
  elInfo.addEventListener('click', (e) => {
    const b = e.target.closest('[data-buyu]'); if (b) { if (buyU(b.dataset.buyu)) hideInfo(); updShop(); return; }
    if (e.target.closest('[data-close]')) hideInfo();
  });
  $('.kk-n').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; G.buyN = b.dataset.n === 'max' ? 'max' : +b.dataset.n; $('.kk-n').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); updShop(); });
  $('.kk-mode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; G.sell = b.dataset.s === '1'; $('.kk-mode').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); updShop(); });
  $('.kk-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; root.dataset.tab = b.dataset.t; $('.kk-tabs').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); resize(); });

  // ── Glücksstern ──
  G.goldNext = performance.now() + rnd(25, 60) * 1000;
  function spawnGold() {
    const el = document.createElement('img'); el.className = 'kk-gold'; el.src = svgUrl(ART.stern); el.alt = 'Glücksstern';
    const rw = root.clientWidth, rh = root.clientHeight;
    el.style.left = rnd(20, rw - 100) + 'px'; el.style.top = rnd(50, rh - 110) + 'px';
    root.append(el); G.goldEl = el; G.goldEnd = performance.now() + G.goldStay * 1000;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); catchGold(el); });
  }
  function catchGold(el) {
    S.gold++; snd('gold', S); const r = el.getBoundingClientRect(), rr = root.getBoundingClientRect();
    el.remove(); G.goldEl = null; G.goldNext = performance.now() + rnd(70, 170) / G.goldRate * 1000;
    const x = r.left - rr.left + 38, y = r.top - rr.top + 38;
    const roll = Math.random(); let title, text;
    const owned = B.map((b, i) => i).filter((i) => S.owned[i] > 0);
    if (roll < 0.45 || G.cps <= 0) {
      const v = Math.max(13, Math.min(S.bank * 0.15, G.cpsRaw * 900) + 13); earn(v);
      title = 'Glückstreffer!'; text = `+${fmt(v)} Kekse`;
    } else if (roll < 0.8) { addBuff({ type: 'frenzy', m: 7, dur: 77 * G.goldDur, name: 'Backrausch ×7' }); title = 'Backrausch!'; text = 'Produktion ×7 für ' + Math.round(77 * G.goldDur) + ' s'; }
    else if (roll < 0.9) { addBuff({ type: 'click', m: 777, dur: 13 * G.goldDur, name: 'Klickgewitter ×777' }); title = 'Klickgewitter!'; text = 'Klicks ×777 für ' + Math.round(13 * G.goldDur) + ' s – schnell klicken!'; }
    else { const i = owned.length ? owned[Math.floor(Math.random() * owned.length)] : 1; const m = 1 + S.owned[i] / 10; addBuff({ type: 'build', i, m, dur: 30 * G.goldDur, name: `${B[i].short} ×${fmt(m, true)}` }); title = `${B[i].name}-Power!`; text = `${B[i].name} ×${fmt(m, true)} für ${Math.round(30 * G.goldDur)} s`; }
    // Teilchen über dem ganzen Feld (auf dem linken Canvas nur, wenn da)
    const lr = leftBox.getBoundingClientRect(); burst(r.left - lr.left + 38, r.top - lr.top + 38, 26, true);
    floatText(r.left - lr.left + 38, r.top - lr.top + 20, title, '#ffd23f');
    toast(svgUrl(ART.stern), title, text); checkAch(); void x; void y;
  }
  function addBuff(b) { G.buffs = G.buffs.filter((x) => !(x.type === b.type && x.i === b.i)); b.end = performance.now() + b.dur * 1000; b.total = b.dur; G.buffs.push(b); recompute(); }

  // ── Fenster: Statistik, Erfolge, Rezeptbuch, Einstellungen ──
  let modalEl = null;
  function modal(title, build) {
    closeModal();
    modalEl = document.createElement('div'); modalEl.className = 'kk-modal';
    modalEl.innerHTML = `<div class="kk-card"><div class="kk-ch"><h3></h3><button class="kk-btn dark" data-x>✕</button></div><div class="kk-cb"></div></div>`;
    modalEl.querySelector('h3').textContent = title;
    modalEl.addEventListener('pointerdown', (e) => { if (e.target === modalEl) closeModal(); });
    modalEl.querySelector('[data-x]').onclick = closeModal;
    root.append(modalEl); build(modalEl.querySelector('.kk-cb'));
  }
  function closeModal() { if (modalEl) modalEl.remove(); modalEl = null; }
  const newStars = () => Math.max(0, Math.floor(Math.cbrt(S.allTime / 1e12)) - S.stars);
  function openStats(b) {
    const ups = Object.keys(S.up).length, achN = Object.keys(S.ach).length;
    const row = (a, v) => `<span>${a}</span><span>${v}</span>`;
    b.innerHTML = `<div class="kk-stats"><h5>Kekse</h5>${row('Auf dem Konto', fmt(S.bank))}${row('In diesem Durchlauf gebacken', fmt(S.baked))}${row('Insgesamt gebacken (alle Durchläufe)', fmt(S.allTime))}${row('Kekse pro Sekunde', fmt(G.cps, true))}${row('Bester Wert pro Sekunde', fmt(S.bestCps, true))}${row('Kekse pro Klick', fmt(G.click, true))}
    <h5>Du</h5>${row('Klicks', S.clicks.toLocaleString('de-DE'))}${row('Von Hand gebacken', fmt(S.handmade))}${row('Glückssterne gefangen', S.gold)}${row('Gebäude', S.owned.reduce((a, b) => a + b, 0).toLocaleString('de-DE'))}${row('Verbesserungen', `${ups} / ${UP.length}`)}${row('Erfolge', `${achN} / ${ACH.length} (+${achN} %)`)}
    <h5>Rezeptbuch</h5>${row('Rezeptsterne', `${S.stars} (+${S.stars} %)`)}${row('Neuanfänge', S.resets)}${row('Offline-Backen', Math.round(G.offline * 100) + ' %')}
    <h5>Zeit</h5>${row('Dieser Durchlauf seit', fmtTime((Date.now() - S.started) / 1000))}${row('Gespielt (aktiv)', fmtTime(S.playTime))}${row('Erstes Spiel', new Date(S.firstPlay).toLocaleDateString('de-DE'))}</div>
    <h5 style="font:900 14px var(--font,system-ui);color:#a0703a;margin:16px 0 6px">PRODUKTION JE GEBÄUDE</h5>
    <div class="kk-stats">${B.map((x, i) => S.owned[i] ? row(`${x.name} (${S.owned[i]})`, fmt(G.bcps[i], true) + '/s') : '').join('')}</div>`;
  }
  function openAch(b) {
    const n = Object.keys(S.ach).length;
    b.innerHTML = `<p style="margin:0 0 12px;font:700 15px var(--font,system-ui)">${n} von ${ACH.length} Erfolgen · jeder Erfolg gibt +1 % Keksproduktion.</p><div class="kk-achs">${ACH.map((a) => `<div class="kk-ach ${S.ach[a.id] ? 'on' : 'off'}" data-a="${a.id}"><img src="${a.url}" alt=""></div>`).join('')}</div><div class="kk-ainfo" style="margin-top:12px;min-height:44px;font:600 15px var(--font,system-ui)">Tippe auf einen Erfolg.</div>`;
    b.querySelector('.kk-achs').addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (!el) return; const a = ACH.find((x) => x.id === el.dataset.a); const got = S.ach[a.id]; b.querySelector('.kk-ainfo').innerHTML = `<b>${got || !a.id.startsWith('x') ? a.name : '???'}</b> – ${a.desc}${got ? ` <span style="color:#2e7d32">✔ geschafft am ${new Date(got).toLocaleDateString('de-DE')}</span>` : ''}`; });
  }
  function openPrest(b) {
    const ns = newStars(), have = S.stars - S.spent;
    b.innerHTML = `<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><img src="${svgUrl(ART.buch)}" style="width:72px"><div style="flex:1;min-width:220px;font:600 15px/1.45 var(--font,system-ui)">Fange von vorne an und bekomme <b>Rezeptsterne</b>. Jeder Stern gibt für immer <b>+1 % Keksproduktion</b>. Sterne kannst du zusätzlich unten ausgeben – der Bonus bleibt trotzdem.<br>Du hast <b>${S.stars}</b> Sterne (davon <b>${have}</b> frei). Ein Neuanfang jetzt bringt <b style="color:#b9770e">${ns}</b> neue.</div></div>
    <div style="margin:12px 0 16px"><button class="kk-btn ${ns > 0 ? 'gold' : ''}" data-reset ${ns > 0 ? '' : 'disabled style="opacity:.5"'}>Neu anfangen (+${ns} ★)</button> <small style="font:600 13px var(--font,system-ui);color:#8a6a4a">Nächster Stern bei ${fmt(Math.pow(S.stars + ns + 1, 3) * 1e12)} insgesamt gebackenen Keksen.</small></div>
    <div class="kk-ps">${PS.map((p) => `<div class="kk-p ${S.ps[p.id] ? 'have' : ''}"><b>${p.name}</b><span>${p.desc}</span>${S.ps[p.id] ? '<span style="color:#2e7d32;font-weight:800">✔ freigeschaltet</span>' : `<button class="kk-btn ${have >= p.cost ? 'gold' : ''}" data-ps="${p.id}">${p.cost} ★ ausgeben</button>`}</div>`).join('')}</div>`;
    b.querySelector('[data-reset]').onclick = () => {
      if (newStars() <= 0) return;
      const box = document.createElement('div'); box.style.cssText = 'margin-top:12px;padding:12px;border-radius:14px;background:#ffe9e9;font:700 15px var(--font,system-ui)';
      box.innerHTML = 'Wirklich neu anfangen? Kekse, Gebäude und Verbesserungen sind dann weg. Erfolge, Sterne und das Rezeptbuch bleiben. <div style="margin-top:8px;display:flex;gap:8px"><button class="kk-btn gold" data-yes>Ja, neu anfangen</button><button class="kk-btn" data-no>Abbrechen</button></div>';
      b.querySelector('[data-reset]').after(box);
      box.querySelector('[data-no]').onclick = () => box.remove();
      box.querySelector('[data-yes]').onclick = () => { doReset(); closeModal(); };
    };
    b.querySelectorAll('[data-ps]').forEach((btn) => btn.onclick = () => { const p = PS.find((x) => x.id === btn.dataset.ps); if (S.stars - S.spent < p.cost) return snd('no', S); S.spent += p.cost; S.ps[p.id] = 1; snd('ach', S); recompute(); openPrest(b); save(); });
  }
  function doReset() {
    const ns = newStars();
    const keep = { ...S, stars: S.stars + ns, resets: S.resets + 1 };
    S = freshState(keep);
    if (S.ps.p2) { S.owned[0] = 10; S.owned[1] = 5; }
    G.buffs = []; lastUpKey = null; hideInfo(); recompute(); checkAch(); save(); G.dirty = true; updShop();
    toast(svgUrl(ART.buch), 'Neuanfang!', `+${ns} Rezeptsterne – jetzt +${S.stars} % für immer.`);
  }
  function openOpt(b) {
    const skins = [-1, ...SORTEN.map((s, k) => k).filter((k) => S.up['s' + k])];
    b.innerHTML = `<b style="font:900 15px var(--font,system-ui)">Einstellungen</b><div class="kk-opt"><button class="kk-btn ${S.opts.sound ? 'on' : ''}" data-o="sound">${S.opts.sound ? '🔊 Ton an' : '🔇 Ton aus'}</button><button class="kk-btn ${S.opts.fx ? 'on' : ''}" data-o="fx">${S.opts.fx ? '✨ Effekte an' : '✨ Effekte aus'}</button></div>
    <b style="font:900 15px var(--font,system-ui)">Aussehen des großen Kekses</b><p style="margin:4px 0 8px;font:600 13px var(--font,system-ui);color:#8a6a4a">Neue Looks bekommst du mit jeder gekauften Keks-Sorte.</p>
    <div class="kk-skins">${skins.map((k) => `<button class="kk-skin ${S.opts.skin === k ? 'on' : ''}" data-sk="${k}"><img src="${k < 0 ? svgUrl(cookieSVG(BIG_LOOK, 80)) : SORTEN[k].url}" alt=""></button>`).join('')}</div>
    <b style="display:block;margin-top:16px;font:900 15px var(--font,system-ui)">Spielstand sichern</b><p style="margin:4px 0 8px;font:600 13px var(--font,system-ui);color:#8a6a4a">Der Text ist dein Spielstand. Kopieren und woanders einfügen = gleiches Spiel.</p>
    <textarea readonly>${encode(S)}</textarea><div class="kk-opt"><button class="kk-btn" data-copy>Kopieren</button><button class="kk-btn" data-imp>Spielstand laden …</button><button class="kk-btn" data-del style="color:#c0392b">Alles löschen</button></div>`;
    b.querySelectorAll('[data-o]').forEach((x) => x.onclick = () => { S.opts[x.dataset.o] = S.opts[x.dataset.o] ? 0 : 1; save(); openOpt(b); });
    b.querySelectorAll('[data-sk]').forEach((x) => x.onclick = () => { S.opts.skin = +x.dataset.sk; cookieImg = imgOf(cookieUrl()); save(); openOpt(b); });
    b.querySelector('[data-copy]').onclick = () => { const ta = b.querySelector('textarea'); ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (e) { document.execCommand('copy'); } toast(cookieMini, 'Kopiert', 'Spielstand ist in der Zwischenablage.'); };
    b.querySelector('[data-imp]').onclick = () => {
      const ta = b.querySelector('textarea'); ta.readOnly = false; ta.value = ''; ta.placeholder = 'Spielstand-Text hier einfügen …'; ta.focus();
      const go = document.createElement('button'); go.className = 'kk-btn gold'; go.textContent = 'Laden'; b.querySelector('[data-imp]').replaceWith(go);
      go.onclick = () => { try { S = decode(ta.value); G.buffs = []; lastUpKey = null; cookieImg = imgOf(cookieUrl()); recompute(); save(); updShop(); closeModal(); toast(cookieMini, 'Geladen', 'Spielstand übernommen.'); } catch (e) { toast(cookieMini, 'Ups', 'Der Text ist kein gültiger Spielstand.'); } };
    };
    b.querySelector('[data-del]').onclick = () => {
      const btn = b.querySelector('[data-del]'); if (btn.dataset.sure) { localStorage.removeItem(SAVE_KEY); S = freshState(); G.buffs = []; lastUpKey = null; cookieImg = imgOf(cookieUrl()); recompute(); updShop(); closeModal(); return; }
      btn.dataset.sure = '1'; btn.textContent = 'Sicher? Nochmal tippen = alles weg';
    };
  }
  root.querySelector('.kk-lbar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const m = b.dataset.m;
    if (m === 'stats') modal('Statistik', openStats); else if (m === 'ach') modal('Erfolge', openAch); else if (m === 'prest') modal('Rezeptbuch', openPrest); else modal('Optionen', openOpt);
  });

  // ── Ticker ──
  let newsT = 0;
  let elTickRef = elTick, lastNews = '';
  const nextNews = () => { const pool = NEWS.filter(([f, t]) => f(S, G) && t !== lastNews); const t = pool[Math.floor(Math.random() * pool.length)][1]; lastNews = t; const s = document.createElement('span'); s.textContent = t; elTickRef.replaceWith(s); elTickRef = s; };

  // ── Hauptschleife ──
  let last = performance.now(), uiT = 0, saveT = 0, achT = 0, raf = 0, hintEl = null;
  function frame(now) {
    if (fx.signal.aborted) return;
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    // Zeit-Effekte
    if (G.buffs.length && G.buffs.some((b) => b.end <= now)) { G.buffs = G.buffs.filter((b) => b.end > now); recompute(); }
    if (G.cps > 0) earn(G.cps * dt);
    S.playTime += dt;
    // Glücksstern
    if (!G.goldEl && now >= G.goldNext && !document.hidden) spawnGold();
    if (G.goldEl && now > G.goldEnd) { G.goldEl.remove(); G.goldEl = null; G.goldNext = now + rnd(70, 170) / G.goldRate * 1000; }
    // Zeichnen
    const vis = (el) => el.offsetParent !== null;
    if (vis(leftBox)) drawLeft(dt, now);
    if (vis(midBox)) drawMid(now);
    uiT -= dt; saveT -= dt; achT -= dt; newsT -= dt;
    if (uiT <= 0) {
      uiT = 0.1;
      elBank.textContent = fmt(S.bank) + ' Kekse';
      elCps.textContent = 'pro Sekunde: ' + fmt(G.cps, true) + (G.buffs.some((b) => b.type === 'frenzy') ? ' 🔥' : '');
      elBuffs.innerHTML = G.buffs.map((b) => `<span class="kk-buff">${b.name} · ${Math.ceil((b.end - now) / 1000)} s</span>`).join('');
      updShop(); G.dirty = false;
      if (G.hint && !hintEl) { hintEl = document.createElement('div'); hintEl.className = 'kk-hint'; hintEl.textContent = '👆 Tippe auf den Keks!'; leftBox.append(hintEl); }
      if (!G.hint && hintEl) { hintEl.remove(); hintEl = null; }
    }
    if (achT <= 0) { achT = 1; checkAch(); }
    if (saveT <= 0) { saveT = 10; save(); }
    if (newsT <= 0) { newsT = 9; nextNews(); }
    raf = requestAnimationFrame(frame);
  }
  root.__kk = { G, get S() { return S; }, spawnGold, doReset, buyB, buyU };   // für Tests
  resize(); recompute(); updShop(); checkAch();
  raf = requestAnimationFrame(frame);

  const onVis = () => { if (document.hidden) save(); else { const away = (Date.now() - S.last) / 1000; if (away > 30 && G.cps > 0) { const got = G.cpsRaw * Math.min(away, 7 * 86400) * G.offline; earn(got); toast(B[1].url, 'Willkommen zurück!', `Während du weg warst: +${fmt(got)} Kekse.`); } last = performance.now(); } };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', save);
  const stop = () => { cancelAnimationFrame(raf); save(); ro.disconnect(); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', save); };
  fx.signal.addEventListener('abort', stop);
  return new Promise((res) => fx.signal.addEventListener('abort', () => res(null)));
}

// für Tests
export const __keks = { B, UP, ACH, SORTEN, PS, fmt, cookieSVG, ART };
