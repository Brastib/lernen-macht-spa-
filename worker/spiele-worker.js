// Weltrangliste für die Spielezentrale der Lern-App (Cloudflare Worker + D1-Datenbank „spiele“, Bindung DB).
// GET  /ping                 -> { ok: true }
// GET  /top?game=ttt&n=50     -> Rangliste (ohne game: nach Trophäen)
// POST /score {code, secret, card} -> eigenen Eintrag speichern. Der erste Upload legt das Geheimnis fest,
//                                    danach darf nur dieses Gerät den Eintrag ändern.
const ALLOWED = ['https://brastib.github.io', 'http://localhost:8123', 'http://127.0.0.1:8123'];

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.DB) return json({ ok: false, error: 'Im Worker fehlt die D1-Bindung DB.' }, 500);
    const url = new URL(request.url);
    try {
      if (url.pathname === '/ping') return json({ ok: true });
      if (url.pathname === '/top' && request.method === 'GET') return json(await top(env, url));
      if (url.pathname === '/score' && request.method === 'POST') {
        if (origin && !ALLOWED.includes(origin)) return json({ ok: false, error: 'origin' }, 403);
        const len = +(request.headers.get('Content-Length') || 0);
        if (len > 20000) return json({ ok: false, error: 'zu groß' }, 413);
        return json(await score(env, await request.json()));
      }
      return new Response('Spielezentrale-Server läuft.', { headers: cors });
    } catch (e) {
      return json({ ok: false, error: 'fehler' }, 500);
    }
  },
};

const GAME = /^[a-z]{1,12}$/;
const num = (x) => Math.max(0, Math.min(1e7, Math.round(+x || 0)));
const clean = (s, n) => String(s == null ? '' : s).replace(/[<>&"]/g, '').trim().slice(0, n);
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function score(env, body) {
  const code = String(body && body.code || '').toUpperCase();
  const secret = String(body && body.secret || '');
  const c = body && body.card;
  if (!/^[A-Z0-9]{6}$/.test(code) || secret.length < 16 || secret.length > 64 || !c || typeof c !== 'object') return { ok: false, error: 'daten' };
  const sc = c.sc && typeof c.sc === 'object' ? c.sc : {};
  const best = {}, per = {};
  if (sc.best && typeof sc.best === 'object') for (const [k, v] of Object.entries(sc.best).slice(0, 80)) if (GAME.test(k) && Number.isFinite(+v)) best[k] = Math.round(+v * 100) / 100;
  if (sc.per && typeof sc.per === 'object') for (const [k, v] of Object.entries(sc.per).slice(0, 80)) if (GAME.test(k) && v) per[k] = { w: num(v.w), d: num(v.d), l: num(v.l), cw: num(v.cw) };
  const name = clean(c.name, 16) || 'Spieler';
  const color = /^#[0-9a-f]{6}$/i.test(String(c.color)) ? c.color : '#8a8f98';
  const av = [...String(c.av || '')].length <= 2 && !/[<>&"a-z0-9]/i.test(String(c.av || '')) ? String(c.av || '') : '';
  const h = await sha(secret);
  const now = Date.now();
  const old = await env.DB.prepare('SELECT secret, updated FROM players WHERE code = ?').bind(code).first();
  if (old && old.secret !== h) return { ok: false, error: 'code vergeben' };
  if (old && now - old.updated < 10000) return { ok: true, skipped: true };
  await env.DB.prepare(`INSERT INTO players (code, secret, name, color, av, tr, w, cw, n, best, per, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
    ON CONFLICT(code) DO UPDATE SET name = ?3, color = ?4, av = ?5, tr = ?6, w = ?7, cw = ?8, n = ?9, best = ?10, per = ?11, updated = ?12`)
    .bind(code, h, name, color, av, num(sc.tr), num(sc.w), num(sc.cw), num(sc.n), JSON.stringify(best), JSON.stringify(per), now).run();
  return { ok: true };
}

async function top(env, url) {
  const game = url.searchParams.get('game') || '';
  const n = Math.max(1, Math.min(100, +url.searchParams.get('n') || 50));
  if (game && !GAME.test(game)) return { ok: false, error: 'spiel' };
  let rows;
  if (!game) rows = (await env.DB.prepare('SELECT code, name, color, av, tr, w, cw, n, updated FROM players ORDER BY tr DESC LIMIT ?').bind(n).all()).results;
  else {
    // pro Spiel: alle mit Einträgen holen und nach Siegen sortieren (bei wenigen Spielern völlig ausreichend)
    const all = (await env.DB.prepare("SELECT code, name, color, av, tr, best, per, updated FROM players WHERE per LIKE ?1 OR best LIKE ?1 LIMIT 2000").bind(`%"${game}"%`).all()).results;
    rows = all.map((r) => {
      const p = (JSON.parse(r.per || '{}')[game]) || {}, b = JSON.parse(r.best || '{}')[game];
      return { code: r.code, name: r.name, color: r.color, av: r.av, tr: r.tr, updated: r.updated, gw: (p.w || 0) + (p.cw || 0), best: b == null ? null : b };
    }).sort((a, b) => b.gw - a.gw || b.tr - a.tr).slice(0, n);
  }
  return { ok: true, rows };
}
