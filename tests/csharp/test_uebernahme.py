# Neue C#-Laufzeit: Der Service Worker übernimmt unveränderte Dateien aus dem alten Speicher, statt 27 MB neu zu laden · python3 tests/csharp/test_uebernahme.py
import asyncio, functools, http.server, os, re, threading
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); geladen = []
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if '/vendor/csharp/' in self.path: geladen.append(self.path.split('/')[-1])
        super().do_GET()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
NEU = re.search(r"CSHARP = '([^']+)'", open(ROOT + '/sw.js', encoding='utf8').read())[1]; dateien = [os.path.relpath(os.path.join(o, f), ROOT + '/vendor/csharp') for o, _, fs in os.walk(ROOT + '/vendor/csharp') for f in fs if re.search(r'\.[a-z0-9]{10}\.\w+$', f)]
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(); pg = await c.new_page(); url = f'http://localhost:{srv.server_port}/'
        await pg.goto(url + 'docs/aufbau.md')   # gleiche Adresse, aber noch ohne App: so entsteht der alte Speicher
        await pg.evaluate("async ([l]) => { const a = await caches.open('lernapp-csharp-alt'), b = location.origin + '/vendor/csharp/'; for (const f of l) if (!f.startsWith('LernCs.')) await a.put(b + f, await fetch(b + f)); await a.put(b + 'dotnet.js', new Response('alt')); await a.put(b + 'LernCs.aaaaaaaaaa.wasm', new Response('alt')); }", [dateien]); geladen.clear()
        await pg.goto(url)
        for _ in range(60):
            await pg.wait_for_timeout(500); k = await pg.evaluate('caches.keys()')
            if NEU in k and 'lernapp-csharp-alt' not in k: break
        da = await pg.evaluate("async (n) => (await (await caches.open(n)).keys()).map((r) => r.url.split('/').pop())", NEU); await pg.wait_for_timeout(500)
        r = await pg.evaluate("async () => { const C = await import('./js/csharp.js'); let aus = ''; await C.runCsharp('Console.WriteLine(6 * 7);', { aus: (t) => (aus += t), laden() {}, leeren() {}, stelle() {}, fertig() {} }, []); return aus; }")
        neu = [f for f in geladen if f != 'LICENSE.txt']; pruef = [('Alter Speicher ist aufgeräumt', 'lernapp-csharp-alt' not in k, k), ('Unveränderte Dateien sind übernommen, alte Sonderfälle nicht', len(da) == len(dateien) - 1 and 'dotnet.js' not in da and not any(f.startswith('LernCs.') for f in da), [len(da), len(dateien)]), ('C# läuft danach', '42' in r, r), (f'Neu geladen nur {sorted(set(neu))}', all(f == 'dotnet.js' or f.startswith('LernCs.') for f in neu), neu)]
        for n, ok, i in pruef: print('  ok   ' if ok else '  FEHLT', n, '' if ok else i)
        await br.close(); f = sum(not p[1] for p in pruef); print(f'{len(pruef) - f} ok, {f} Fehler'); raise SystemExit(1 if f else 0)
asyncio.run(main())
