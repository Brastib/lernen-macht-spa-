# Test „Fehler → nächste Aufgabe übt genau das“ und Buch: python3 tests/dev/test_gezielt.py · Bilder /tmp/dg-*.png
import asyncio, functools, http.server, json, os, re, threading
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
K = json.load(open(ROOT + '/js/dev/kurs.json', encoding='utf8')); QS = [q for k in K['kapitel'] for l in k['l'] for q in l['q']]
RICHTIG = {q['o'][0].replace('`', '').replace('**', '').strip() for q in QS if q['a'] == 'wahl'}; FEHL = {q['c'].replace('\n', ''): q['x'] for q in QS if q['a'] == 'fehler'}
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-600:])
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1180}, has_touch=True); pg = await c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/dg-{n}.png')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1800); await pg.get_by_text('Überspringen').click()
        # Erzeugte Aufgaben gegen den echten Compiler
        r = await pg.evaluate('''async () => { const A = await import('./js/dev/aufgaben.js'), F = await import('./js/dev/fehler.js'), k = await (await fetch('./js/dev/kurs.json')).json(), da = new Set(k.kapitel.flatMap((x) => x.l.map((l) => l.id))), s = []; let n = 0;
          for (let i = 0; i < F.NEU.length; i++) for (let j = 0; j < 12; j++) { const q = F.erzeuge(null, da, Math.random, i); n++; let zeile = 0; const r = await A.laufen(q.c, [], null, null, 8000);
            if (q.a === 'ausgabe') { if (!r.ok || r.aus.trimEnd() !== q.x) s.push([i, q.c, q.x, r.aus, r.fehler]); }
            else { const box = document.createElement('div'); await A.laufen(q.c, [], box, null, 8000); const z = [...box.querySelectorAll('.csline.err')].map((b) => +b.textContent.match(/\\d+/)[0]); if (!z.includes(q.x + 1)) s.push([i, q.c, q.x + 1, z, r.fehler]); } }
          return [n, s]; }''')
        check(f'{r[0]} erzeugte Aufgaben stimmen mit dem echten Compiler', not r[1], r[1][:3])
        # Stand: Kapitel 1 bis 6 gelernt
        await pg.evaluate('''async () => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), st = S.neuerStand(), h = S.tagVon(new Date()); st.ziel = { tage: 3, min: 20 }; for (let i = 0; i < 6; i++) S.ueberspringen(st, k, i, h); S.wocheNeu(st, k, h); await db.putItems('meta', { id: 'devschule', stand: st }); }''')
        async def heim(): await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for()
        haupt = pg.locator('.dvhaupt')
        async def falsch():
            if await pg.locator('.dvopts').count():
                for b in await pg.locator('.dvopt').all():
                    if (await b.inner_text()).strip() not in RICHTIG: await b.click(); break
            elif await pg.locator('.dvein').count(): await pg.locator('.dvein').fill('quatsch')
            elif await pg.locator('.dvlochein').count(): await pg.locator('.dvlochein').fill('quatsch')
            elif await pg.locator('.dvchip').count(): await pg.locator('.dvchip').first.click()
            elif await pg.locator('.dvquelle').count():
                for _ in range(await pg.locator('.dvquelle .dvzeile').count()): await pg.locator('.dvquelle .dvzeile').last.click()
            else: await pg.locator('.dvz').last.click() if FEHL.get(await pg.evaluate("[...document.querySelectorAll('.dvz > span')].map(e => e.textContent).join('')")) == 0 else await pg.locator('.dvz').first.click()
            await haupt.click(); await pg.locator('.dvurteil').wait_for()
        await heim(); check('Ohne Fehler keine Stolpersteine', await pg.locator('.dvsteine').count() == 0)
        await pg.evaluate("[...document.querySelectorAll('.dvkap')][4].open = true"); await pg.get_by_text('for: zählen').click(); await pg.get_by_text('Nur üben').click()
        m = 0
        while m < 4:   # die Fragen kommen gemischt: spätestens der dritte Fehler ist der zweite bei „Schleifen“
            m += 1; await falsch(); da = await pg.locator('.dvurteil .dvwarum').count()
            if m == 1: check('Ein Fehler: noch normal weiter', da == 0)
            if da: break
            await haupt.click()
        t = await pg.locator('.dvurteil').inner_text(); check('Zwei Fehler einer Art: nächste Aufgabe wird angekündigt', m in (2, 3) and 'übt genau das' in t, [m, t]); await shot('ansage'); await haupt.click()
        g = pg.locator('.dvgz'); check('Nächste Aufgabe ist gezielt', await g.count() == 1 and 'Schleifen' in await g.inner_text(), await pg.locator('.dvart').inner_text()); await shot('gezielt')
        await falsch(); await haupt.click(); await pg.wait_for_timeout(100); t = await pg.locator('.dvinnen').inner_text(); check('Drei Fehler: kurze Erklärung davor', 'Kurz durchatmen' in t and 'Typischer Fehler' in t, t); await shot('erklaert'); await haupt.click(); check('Danach wieder gezielt', await g.count() == 1)
        n = 0
        while await pg.locator('.dvende').count() == 0 and n < 30: n += 1; (await falsch()) if await pg.locator('.dvaufgabe').count() else None; await haupt.click(); await pg.wait_for_timeout(60)
        check('Runde endet, auch wenn alles falsch ist', n < 30, n); t = await pg.locator('.dvende').inner_text(); check('Ende zeigt, woran es hakte', 'Daran hakte es' in t and 'Schleifen und ihre Grenzen' in t, t); await shot('ende'); await haupt.click()
        await pg.locator('.dvsteine').wait_for(); await shot('home'); await pg.locator('.dvsteine button').first.click(); await pg.wait_for_timeout(150); await haupt.click(); check('Stolperstein öffnet eigene Runde', await g.count() == 1); await pg.locator('.dvrkopf button').click(); await pg.wait_for_timeout(200); await pg.locator('.dlgscrim button', has_text='Aufhören').click(); await pg.wait_for_timeout(300)
        # Neue Lektion wärmt mit der Baustelle auf
        await pg.locator('.dvcommits li.jetzt button').first.click(); await pg.wait_for_timeout(150); check('Neue Lektion beginnt mit der größten Baustelle', await g.count() == 1); await pg.locator('.dvrkopf button').click(); await pg.wait_for_timeout(300)
        # Programmieren: Fehler werden aus den Compiler-Meldungen erkannt
        await pg.locator('.dvzielz', has_text='Werkstatt').click(); await pg.locator('.dvedit').wait_for()
        vor = await pg.evaluate("async () => (await (await import('./js/db.js')).getMeta('devschule')).stand.w.zeichen || null")
        for _ in range(3): await pg.locator('.dvedit').fill('int a = 1\nConsole.WriteLine(a)'); await haupt.click(); await pg.locator('.dvtest.schlecht, .dvtest').first.wait_for(timeout=60000); await pg.wait_for_function("!document.querySelector('.dvhaupt').disabled", timeout=60000)
        await pg.get_by_text('Später machen').click(); await pg.wait_for_timeout(200); t = await pg.locator('.dvinnen').inner_text(); check('Drei Fehlversuche beim Programmieren: passende Übung folgt', 'Semikolon' in t, [vor, t[:300]]); await shot('code')
        await pg.locator('.dvrkopf button').click(); await pg.wait_for_timeout(200)
        if await pg.locator('.dlgscrim').count(): await pg.locator('.dlgscrim button', has_text='Aufhören').click(); await pg.wait_for_timeout(300)
        # Buch
        check('Buch ist erst aus', await pg.locator('.dvbuch').count() == 0); await pg.get_by_label('Ziel einstellen').click(); await pg.get_by_text('Ich habe das Buch').click(); await pg.locator('.dvbuch').wait_for(); t = await pg.locator('.dvbuch').inner_text(); check('Buch zeigt das passende Kapitel', 'Kapitel 6' in t, t)
        await pg.locator('.dvbuch').click(); await pg.wait_for_timeout(300); check('Alle 26 Buch-Kapitel', await pg.locator('.dvbliste button').count() == 26); await shot('buch')
        await pg.locator('.dvbliste button').nth(2).click(); await pg.wait_for_timeout(300); await shot('buch3'); await pg.get_by_text('Gelesen! Fragen dazu').click(); check('Fragen zum Buch-Kapitel', await pg.locator('.dvaufgabe').count() == 1); await pg.locator('.dvrkopf button').click(); await pg.wait_for_timeout(300)
        await pg.set_viewport_size({'width': 390, 'height': 780}); await pg.wait_for_timeout(200); await pg.evaluate("document.querySelector('.dvsteine').scrollIntoView({ block: 'center' })"); await shot('handy'); check('Handy: nichts ragt heraus', await pg.evaluate('document.documentElement.scrollWidth') <= 390)
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
