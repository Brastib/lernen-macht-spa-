# Studio-Aufträge: jede Lösung läuft in der Engine und hakt alles ab, das Start-Projekt noch nicht. python3 tests/dev/test_auftraege.py
import asyncio, functools, http.server, os, sys, threading
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = '''async (id) => { const A = await import('./js/dev/auftraege.js'), L = await import('./js/dev/studiolauf.js'), T = await import('./tests/dev/auftrag_loesungen.mjs');
  const roh = A.neuesProjekt(id), vorher = A.pruefe({ ...roh, lief: true }).filter((x) => !x[1]).length, p = A.neuesProjekt(id); T.LOESUNG[id](p);
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:500px;z-index:99'; document.body.append(c);
  const log = []; let ende, los; const fertig = new Promise((r) => (ende = r)), da = new Promise((r) => (los = r)), s = await L.starte(p, { canvas: c, log: (t) => log.push(t), nachricht: (t) => log.push('N:' + t), merk() {}, los: () => los(), ende: (r) => { los(); ende(r); } });
  if (s) { await da; const t = s.tasten.has(101) ? 101 : 275; s.taste(t, true); await Promise.race([fertig, new Promise((r) => setTimeout(r, 2300))]); s.stopp(); } const r = await fertig; c.remove(); p.lief = !(r.probleme || r.fehler?.length || r.art === 'schleife');
  return { vorher, nachher: A.pruefe(p).filter((x) => !x[1]).map((x) => x[0]), log: log.join('').slice(0, 200), r: { art: r.art, probleme: r.probleme, fehler: r.fehler } }; }'''
async def main():
    fail = 0
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); pg = await b.new_page(); await pg.add_init_script("try { localStorage.setItem('checkin', JSON.stringify({ on: false })); } catch (e) { /* leere Seite */ }"); await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(800)
        ids = await pg.evaluate("async () => (await import('./js/dev/auftraege.js')).AUFTRAEGE.map((a) => a.id)")
        kurs = await pg.evaluate("async () => { const k = await (await fetch('./js/dev/kurs.json')).json(); return k.kapitel.flatMap((c) => c.l).filter((l) => l.k.flat().some((t) => t[0] === 'u')).map((l) => l.id); }")
        if set(ids) != set(kurs): fail += 1; print('  FEHLT Aufträge und Studio-Kästen passen nicht zusammen', set(ids) ^ set(kurs))
        for i in (sys.argv[1:] or ids):
            r = await pg.evaluate(JS, i); gut = r['vorher'] > 0 and not r['nachher'] and not r['r'].get('fehler'); fail += not gut
            print('  ok   ' if gut else '  FEHLT', i, r['log'].replace('\n', ' ⏎ ')[:90] if gut else r)
        await b.close()
    print(len(ids), 'Aufträge,', fail, 'Fehler'); sys.exit(bool(fail))
asyncio.run(main())
