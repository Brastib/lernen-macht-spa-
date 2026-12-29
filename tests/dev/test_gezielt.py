# Test „Fehler → nächste Aufgabe übt genau das“ und Buch: python3 tests/dev/test_gezielt.py · Bilder /tmp/dg-*.png
import asyncio, functools, http.server, json, os, re, threading
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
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
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1180}, has_touch=True); pg = await c.new_page(); await pg.add_init_script(__import__('loeser').SICHER); errs = []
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
        async def weiter():   # nach einer übersprungenen Detektiv-Aufgabe ist man schon weiter
            if await pg.locator('.dvurteil').count() or not await pg.locator('.dvaufgabe').count(): await haupt.click()
        async def falsch():
            if await pg.locator('.dvwfrage').count():
                while await pg.locator('.dvwfrage .dvein').count(): await pg.locator('.dvwfrage .dvein').fill('999'); await pg.locator('.dvwfrage .btn').click()
                await pg.locator('.dvurteil').wait_for(); return
            if await pg.locator('.dvedit').count():
                await haupt.click(); await pg.locator('.dvtest.schlecht').first.wait_for(timeout=60000); await pg.get_by_text('Später machen').click(); await pg.wait_for_timeout(100); return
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
        await pg.evaluate("[...document.querySelectorAll('.dvkap')][4].open = true"); await pg.get_by_text('for: zählen', exact=True).click(); await pg.get_by_text('Nur üben').click()
        m = 0
        while m < 4:   # die Fragen kommen gemischt: spätestens der dritte Fehler ist der zweite bei „Schleifen“
            m += 1; await falsch(); da = await pg.locator('.dvurteil .dvwarum').count()
            if m == 1: check('Ein Fehler: noch normal weiter', da == 0)
            if da: break
            await haupt.click()
        t = await pg.locator('.dvurteil').inner_text(); check('Zwei Fehler einer Art: nächste Aufgabe wird angekündigt', m in (2, 3) and 'übt genau das' in t, [m, t]); await shot('ansage'); await haupt.click()
        g = pg.locator('.dvgz'); check('Nächste Aufgabe ist gezielt', await g.count() == 1 and 'Schleifen' in await g.inner_text(), await pg.locator('.dvart').inner_text()); await shot('gezielt')
        await falsch(); await weiter(); await pg.wait_for_timeout(100); t = await pg.locator('.dvinnen').inner_text(); check('Drei Fehler: kurze Erklärung davor', 'Kurz durchatmen' in t and 'Typischer Fehler' in t, t); await shot('erklaert'); await haupt.click(); check('Danach wieder gezielt', await g.count() == 1)
        n = 0
        while await pg.locator('.dvende').count() == 0 and n < 30: n += 1; (await falsch()) if await pg.locator('.dvaufgabe').count() else None; await weiter(); await pg.wait_for_timeout(60)
        check('Runde endet, auch wenn alles falsch ist', n < 30, n); t = await pg.locator('.dvende').inner_text(); check('Ende zeigt, woran es hakte', 'Daran hakte es' in t and 'Schleifen und ihre Grenzen' in t, t); await shot('ende'); await haupt.click()
        await pg.locator('.dvsteine').wait_for(); await shot('home'); await pg.locator('.dvsteine button').first.click(); await pg.wait_for_timeout(150); await haupt.click(); check('Stolperstein öffnet eigene Runde', await g.count() == 1); await pg.locator('.dvrkopf button').click(); await pg.wait_for_timeout(200); await pg.locator('.dlgscrim button', has_text='Aufhören').click(); await pg.wait_for_timeout(300)
        # Neue Lektion wärmt mit der Baustelle auf
        await pg.locator('.dvcommits li.jetzt:not(.extra, .dvboss) button').first.click(); await pg.wait_for_timeout(150); check('Neue Lektion beginnt mit der größten Baustelle', await g.count() == 1); await pg.locator('.dvrkopf button').click(); await pg.wait_for_timeout(300)
        # Programmieren: Fehler werden aus den Compiler-Meldungen erkannt
        await pg.locator('.dvzielz', has_text='Werkstatt').click(); await pg.locator('.dvedit').wait_for()
        vor = await pg.evaluate("async () => (await (await import('./js/db.js')).getMeta('devschule')).stand.w.zeichen || null")
        for _ in range(3): await pg.locator('.dvedit').fill('int a = 1\nConsole.WriteLine(a)'); await haupt.click(); await pg.locator('.dvtest.schlecht, .dvtest').first.wait_for(timeout=60000); await pg.wait_for_function("!document.querySelector('.dvhaupt').disabled", timeout=60000)
        await pg.get_by_text('Später machen').click(); await pg.wait_for_timeout(200); t = await pg.locator('.dvinnen').inner_text(); check('Drei Fehlversuche beim Programmieren: passende Übung folgt', 'Semikolon' in t, [vor, t[:300]]); await shot('code')
        await pg.locator('.dvrkopf button').click(); await pg.wait_for_timeout(200)
        if await pg.locator('.dlgscrim').count(): await pg.locator('.dlgscrim button', has_text='Aufhören').click(); await pg.wait_for_timeout(300)
        # Buch
        async def stand(js): await pg.evaluate("async (js) => { const db = await import('./js/db.js'), m = await db.getMeta('devschule'); new Function('st', js)(m.stand); await db.putItems('meta', m); }", js)
        buch = pg.locator('.dvbuch'); check('Buch ist erst aus', await buch.count() == 0); await pg.get_by_label('Ziel einstellen').click(); await pg.get_by_text('Ich habe das Buch').click(); await buch.wait_for(); t = await buch.inner_text()
        check('Buch-Aufgabe: kurzer Anfang', 'Seite 25 bis 27' in t and '4 Fragen' in t and 'Kapitel 6' in t, t); check('Buch ist ein Wochenziel', 'Buch-Aufgabe' in await pg.locator('.dvziele').inner_text())
        await buch.get_by_text('Kapitel', exact=True).click(); await pg.wait_for_timeout(300); check('Alle 26 Buch-Kapitel', await pg.locator('.dvbliste button').count() == 26); await shot('buch')
        await pg.locator('.dvseite input').fill('9999'); await pg.get_by_text('Übernehmen').click(); check('Falsche Seite wird abgelehnt', await pg.locator('.dlgscrim').count() == 1)
        await pg.locator('.dvseite input').fill('65'); await pg.get_by_text('Übernehmen').click(); await pg.wait_for_timeout(300); t = await buch.inner_text(); check('Seite gesetzt', 'Kapitel 3, Seite 65 bis 67' in t, t); await shot('buchkarte')
        async def loese():   # richtige Antwort aus dem Kurs suchen
            await pg.evaluate('''async () => { const k = await (await fetch('./js/dev/kurs.json')).json(), q$ = (s) => document.querySelector('.dvaufgabe ' + s), alle = (s) => [...document.querySelectorAll('.dvaufgabe ' + s)], nur = (s) => s.replace(/[^\\p{L}\\p{N}<>=+%*/-]/gu, ''), f = nur(q$('.dvfrage').textContent), code = nur(alle('.dvz > span').map((e) => e.textContent).join('') || (q$('.dvfrei')?.textContent ?? ''));
              const art = q$('.dvopts') ? 'wahl' : q$('.dvein') ? 'ausgabe' : q$('.dvfrei') ? 'luecke' : q$('.dvquelle') ? 'ordnen' : 'fehler'; let ks = k.kapitel.flatMap((x) => x.l).flatMap((l) => l.q).filter((q) => q.a === art && nur(q.f.replace(/[`]|[*][*]/g, '')) === f);
              if (art === 'ausgabe' || art === 'fehler') ks = ks.filter((q) => nur(q.c) === code); if (art === 'luecke') ks = ks.filter((q) => code.startsWith(nur(q.c[0]))); const q = ks[0]; if (!q) throw new Error('nicht gefunden: ' + art + ' ' + f + ' ' + code);
              const setz = (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }; if (art === 'wahl') alle('.dvopt').find((b) => b.textContent.trim() === q.o[0].replace(/[`]|[*][*]/g, '').trim()).click(); if (art === 'ausgabe') setz(q$('.dvein'), q.x); if (art === 'fehler') alle('.dvz')[q.x].click(); if (art === 'luecke') { const e = q$('.dvlochein'); e ? setz(e, q.x[0]) : alle('.dvchip').find((b) => q.x.includes(b.dataset.t)).click(); } if (art === 'ordnen') for (const z of q.c) alle('.dvquelle .dvzeile').find((b) => b.dataset.t === z).click(); }''')
            await haupt.click(); await pg.locator('.dvurteil').wait_for()
        await buch.get_by_text('Buch-Aufgabe starten').click(); t = await pg.locator('.dvlesen').inner_text(); check('Erst lesen', 'Lies Seite 65 bis 67' in t, t); await shot('lesen'); await haupt.click(); n = 0
        while await pg.locator('.dvende').count() == 0 and n < 12: n += 1; await loese(); await haupt.click(); await pg.wait_for_timeout(60)
        t = await pg.locator('.dvende').inner_text(); check('Alles richtig: 4 Fragen, nächste wird länger', n == 4 and 'länger' in t, [n, t]); await shot('buchende'); await haupt.click(); t = await buch.inner_text(); check('Mehr Seiten und Fragen', 'Seite 68 bis 71' in t and '5 Fragen' in t, t)
        await buch.get_by_text('Buch-Aufgabe starten').click(); await haupt.click(); n = 0
        while await pg.locator('.dvende').count() == 0 and n < 30: n += 1; (await falsch()) if await pg.locator('.dvaufgabe').count() else None; await weiter(); await pg.wait_for_timeout(60)
        await haupt.click(); t = await buch.inner_text(); check('Alles falsch: gleiche Stelle, kürzer', 'Seite 68 bis 70' in t and '4 Fragen' in t, t)
        # Pause
        await buch.get_by_text('15 Min. keine Buch-Aufgaben').click(); await pg.wait_for_timeout(200); t = await pg.locator('.dv').inner_text(); check('Pause läuft', 'noch 15 Min. keine Buch-Aufgaben' in t and 'Buch-Aufgabe starten' not in t, t[:500]); await shot('pause')
        await pg.reload(); await pg.wait_for_timeout(1200); await heim(); check('Pause bleibt nach Neuladen', 'Pause' in await buch.inner_text())
        check('Kein Vorschlag aus dem Buch in der Pause', 'Seite' not in await pg.locator('.dvweiter').inner_text()); await pg.locator('.dvzielz', has_text='Buch').click(); check('Wochenziel startet in der Pause nichts', await pg.locator('.dvlauf').count() == 0)
        await stand('st.b.pause = Date.now() - 1000'); await heim(); check('Nach 15 Minuten wieder da', 'Buch-Aufgabe starten' in await buch.inner_text())
        await buch.get_by_text('Buch-Aufgabe starten').click(); await pg.locator('.dvfuss').get_by_text('15 Min. keine Buch-Aufgaben').click(); await pg.wait_for_timeout(200); check('Pause auch beim Lesen möglich', await pg.locator('.dvlauf').count() == 0 and 'Pause' in await buch.inner_text()); await buch.get_by_text('Pause beenden').click(); await pg.wait_for_timeout(200); check('Pause vorzeitig beenden', 'Buch-Aufgabe starten' in await buch.inner_text())
        await buch.get_by_text('Kapitel', exact=True).click(); await pg.wait_for_timeout(300); await pg.locator('.dvbliste button').nth(2).click(); await pg.wait_for_timeout(300); await pg.get_by_text('Gelesen! Fragen dazu').click(); check('Fragen zum Buch-Kapitel', await pg.locator('.dvaufgabe').count() == 1); await pg.locator('.dvrkopf button').click(); await pg.wait_for_timeout(300)
        await pg.set_viewport_size({'width': 390, 'height': 780}); await pg.wait_for_timeout(200); await pg.evaluate("document.querySelector('.dvbuch').scrollIntoView({ block: 'center' })"); await shot('handy'); check('Handy: nichts ragt heraus', await pg.evaluate('document.documentElement.scrollWidth') <= 390)
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
