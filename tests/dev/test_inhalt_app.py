# Läuft jedes Beispiel und jede Musterlösung in der App genauso wie beim Bauen? Dauert einige Minuten.
#   python3 tests/dev/test_inhalt_app.py [ab-Kapitel] [bis-Kapitel]
import asyncio, functools, http.server, json, os, sys, threading
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); SEITEN = 4
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
LAUF = '''async ([code, ein]) => { const C = await import('./js/csharp.js'); let aus = '', r = null; const t = setTimeout(() => C.stopCsharp(), 25000);
  await C.runCsharp(code, { aus: (x) => (aus += x), laden() {}, leeren() {}, stelle() {}, fertig: (x) => (r = x) }, ein); clearTimeout(t); return [aus, r?.art || 'hängt', (r?.meldungen || []).filter((m) => m.fehler).map((m) => m.id + ' ' + m.text)[0] || '']; }'''
kurs = json.load(open(os.path.join(ROOT, 'js/dev/kurs.json'), encoding='utf8')); ab = int(sys.argv[1]) if len(sys.argv) > 1 else 1; bis = int(sys.argv[2]) if len(sys.argv) > 2 else 99
auftr = []
for n, k in enumerate(kurs['kapitel'], 1):
    if not ab <= n <= bis: continue
    for l in k['l']:
        for a, karte in enumerate(l['k']):
            for t in karte:
                if t[0] == 'c' and len(t) > 2 and 'Random.Shared' not in t[1]: auftr.append((f"{l['id']}/k{a}", t[1], [], t[2].rstrip('\n')))
        for q in l['q']:
            if q['a'] == 'ausgabe': auftr.append((q['id'], q['c'], [], q['x']))
            if q['a'] == 'code':
                for i, t in enumerate(q['t']): auftr.append((f"{q['id']}#{i}", q['l'], t['ein'], t['aus']))
async def main():
    falsch = []; rest = list(reversed(auftr))
    async with async_playwright() as pw:
        br = await pw.chromium.launch()
        async def arbeiter():
            pg = await br.new_page(); await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(800)
            while rest:
                i, code, ein, soll = rest.pop(); aus, art, m = await pg.evaluate(LAUF, [code, ein])
                if art != 'ok' or aus.rstrip('\n') != soll: falsch.append(i); print('FALSCH', i, art, m[:150], repr(aus)[:200], 'soll', repr(soll)[:200], flush=True)
        await asyncio.gather(*[arbeiter() for _ in range(SEITEN)]); await br.close()
    print(f'{len(auftr) - len(falsch)} von {len(auftr)} gleich'); sys.exit(bool(falsch))
asyncio.run(main())
