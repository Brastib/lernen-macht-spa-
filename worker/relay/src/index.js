// Weiterleiter für Online-Spiele der Lern-App (Cloudflare Worker + Durable Object, läuft im kostenlosen Tarif).
// Reicht Nachrichten zwischen Gastgeber und Gästen eines Raums weiter. Speichert nichts, kennt keine Namen.
//   GET /ping                                    -> { ok: true, relay: 1 }
//   WS  /r/<CODE>?rolle=h&key=<geheim>           Gastgeber (key: nur er darf den Raum wieder übernehmen)
//   WS  /r/<CODE>?rolle=g&id=<gast>              Gast
// Binär vom Gastgeber: Byte 0–1 = Bitmaske der Empfänger, Rest = Nutzdaten. Beim Gast kommt nur die Nutzlast an.
// Binär vom Gast: kommt beim Gastgeber mit einem Byte (Platznummer) davor an.
// Text vom Server: {t:'da',n,id} {t:'weg',n} an den Gastgeber, {t:'ok'} {t:'keinraum'} {t:'voll'} {t:'ende'} an Gäste.
import { DurableObject } from 'cloudflare:workers';
const ERLAUBT = [/^https:\/\/brastib\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/];
const MAX_GAESTE = 8, MAX_BYTES = 1 << 20;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '', gut = ERLAUBT.some((r) => r.test(origin));
    const cors = { 'Access-Control-Allow-Origin': gut ? origin : 'https://brastib.github.io', Vary: 'Origin', 'Cache-Control': 'no-store' };
    if (url.pathname === '/ping') return Response.json({ ok: true, relay: 1 }, { headers: cors });
    const m = /^\/r\/([A-Z0-9]{5})$/.exec(url.pathname);
    if (!m) return new Response('Weiterleiter läuft.', { headers: cors });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Nur WebSocket', { status: 426 });
    if (!gut) return new Response('Fremde Seite', { status: 403 });
    return env.RAUM.get(env.RAUM.idFromName(m[1])).fetch(req);
  },
};

export class Raum extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));   // hält die Leitung wach, ohne zu rechnen
  }
  host() { return this.ctx.getWebSockets('h').find((w) => w.readyState === 1); }
  gaeste() { return this.ctx.getWebSockets('g').filter((w) => w.readyState === 1); }
  fetch(req) {
    const q = new URL(req.url).searchParams, [aussen, ws] = Object.values(new WebSocketPair());
    const nein = (t) => { ws.accept(); ws.send(JSON.stringify({ t })); ws.close(4000, t); return new Response(null, { status: 101, webSocket: aussen }); };
    if (q.get('rolle') === 'h') {
      const key = String(q.get('key') || '').slice(0, 40), alt = this.host();
      if (!key) return nein('keinschluessel');
      if (alt) { if (alt.deserializeAttachment()?.key !== key) return nein('belegt'); alt.close(4001, 'ersetzt'); }
      this.ctx.acceptWebSocket(ws, ['h']); ws.serializeAttachment({ h: 1, key });
      for (const g of this.gaeste()) { const a = g.deserializeAttachment(); ws.send(JSON.stringify({ t: 'da', n: a.n, id: a.id })); }
      return new Response(null, { status: 101, webSocket: aussen });
    }
    const h = this.host(), da = this.gaeste(), id = String(q.get('id') || '').slice(0, 24);
    if (!h) return nein('keinraum');
    const alt = da.find((w) => w.deserializeAttachment().id === id);   // gleicher Gast kommt nach Abbruch zurück
    const belegt = new Set(da.filter((w) => w !== alt).map((w) => w.deserializeAttachment().n));
    if (alt) alt.close(4001, 'ersetzt');
    let n = 0; while (belegt.has(n)) n++;
    if (n >= MAX_GAESTE) return nein('voll');
    this.ctx.acceptWebSocket(ws, ['g']); ws.serializeAttachment({ n, id });
    ws.send(JSON.stringify({ t: 'ok', n })); h.send(JSON.stringify({ t: 'da', n, id }));
    return new Response(null, { status: 101, webSocket: aussen });
  }
  webSocketMessage(ws, m) {
    if (typeof m === 'string' || m.byteLength > MAX_BYTES) return;
    const a = ws.deserializeAttachment(), u = new Uint8Array(m);
    if (a.h) { if (u.length < 3) return; const maske = u[0] | (u[1] << 8), teil = m.slice(2); for (const g of this.gaeste()) if (maske & (1 << g.deserializeAttachment().n)) try { g.send(teil); } catch (e) { /* gerade weg */ } return; }
    const h = this.host(); if (!h) return;
    const b = new Uint8Array(u.length + 1); b[0] = a.n; b.set(u, 1); try { h.send(b); } catch (e) { /* gerade weg */ }
  }
  webSocketClose(ws) { this.weg(ws); }
  webSocketError(ws) { this.weg(ws); }
  weg(ws) {
    const a = ws.deserializeAttachment(); if (!a) return;
    try { ws.close(1000); } catch (e) { /* schon zu */ }
    if (a.h) { const neu = this.ctx.getWebSockets('h').some((w) => w !== ws && w.readyState === 1); if (!neu) for (const g of this.gaeste()) try { g.send('{"t":"ende"}'); } catch (e) { /* egal */ } return; }
    const ersetzt = this.gaeste().some((w) => w !== ws && w.deserializeAttachment().n === a.n);
    if (!ersetzt) try { this.host()?.send(JSON.stringify({ t: 'weg', n: a.n })); } catch (e) { /* egal */ }
  }
}
