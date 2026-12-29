# Vertiefungen, Themenkarte, Labor, Studio-Auftrag, Tests mit Programmieren: python3 tests/dev/test_academy.py · Bilder /tmp/ac-*.png
import asyncio, functools, http.server, json, os, threading
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
K = json.load(open(ROOT + '/js/dev/kurs.json', encoding='utf8')); L = {l['id']: l for k in K['kapitel'] for l in k['l']}; Q = {q['id']: q for l in L.values() for q in l['q']}
DQ = [{**q, 'a': 'ausgabe', 'f': 'Was gibt das Programm genau aus?', 'id': f"denk.{d['id']}.{i}"} for d in json.load(open(ROOT + '/js/dev/denkfehler.json', encoding='utf8')) for i, f in enumerate(d['q']) for q in f]   # eingestreute Denkfehler-Aufgaben
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-700:])
# Stand: n Kapitel übersprungen (gilt als gelernt, aber ohne eigenes Programm)
SEED = '''async ([n, mehr]) => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), st = S.neuerStand(), h = S.tagVon(new Date()); st.ziel = { tage: 3, min: 20 }; for (let i = 0; i < n; i++) S.ueberspringen(st, k, i, h); for (const id of mehr) st.lek[id] = h; st.g = { nix: h }; await db.putItems('meta', { id: 'devschule', stand: st, updated: Date.now() }); }'''
STAND = "async () => (await (await import('./js/db.js')).getMeta('devschule')).stand"
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1366}, has_touch=True); pg = await c.new_page(); await pg.add_init_script(__import__('loeser').SICHER); errs = []; pg.set_default_timeout(30000)
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/ac-{n}.png'); haupt = pg.locator('.dvhaupt')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click()
        async def auf(n, mehr=()):
            await pg.evaluate(SEED, [n, list(mehr)]); await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); await pg.wait_for_timeout(300)
        kap = lambda n: pg.locator('.dvkap').nth(n - 1)
        # Löst jede Aufgabe über die echte Rechnung: F steckt in der Seite, darum über die sichtbaren Felder
        async def schritt(falsch=False):
            if await pg.locator('.dvurteil').count() or not await pg.locator('.dvaufgabe').count(): await haupt.click(); await pg.wait_for_timeout(60); return None
            art = await pg.locator('.dvart span').first.inner_text(); tx = (await pg.locator('.dvfrage').inner_text()).strip(); glatt = lambda s: ''.join(x for x in s if x.isalnum())
            if art in ('Code-Puzzle', 'Sei der Computer', 'Fehler-Detektiv', 'Was wäre, wenn?', 'Speicherbild', 'Begriffs-Duell'): 
                from loeser import KNOBEL
                await pg.evaluate(KNOBEL); await pg.locator('.dvurteil').wait_for(timeout=60000); return art
            if art == 'Lies den Code' and await pg.evaluate(__import__('loeser').KNOBEL): await pg.locator('.dvurteil').wait_for(timeout=60000); return art   # Vorhersage aus einem Programm
            alle = await pg.evaluate("async () => (await import('./js/dev/aufgaben.js')).TITEL"); a = [k for k, v in alle.items() if v == art][0]
            code = glatt(await pg.evaluate("() => [...document.querySelectorAll('.dvaufgabe .dvcode .dvz > span, .dvaufgabe .dvfrei')].map(e => e.textContent).join('')"))
            kand = [q for q in [*Q.values(), *DQ] if q['a'] == a and glatt(q['f'].replace('`', '').replace('*', '')) == glatt(tx)]
            if a in ('ausgabe', 'fehler'): kand = [q for q in kand if glatt(q['c']) == code] or kand
            if a == 'luecke': kand = [q for q in kand if code.startswith(glatt(q['c'][0])) and code.endswith(glatt(q['c'][1]))] or kand
            if a == 'code': kand = [q for q in kand if q['s'].strip() == (await pg.locator('.dvedit').input_value()).strip()] or kand
            q = kand[0]
            if a == 'wahl': await pg.evaluate("(t) => [...document.querySelectorAll('.dvopt')].find((b) => b.innerText.trim() === t).click()", q['o'][0].replace('`', '').replace('**', ''))
            elif a == 'ausgabe': await pg.locator('.dvein').fill(q['x'])
            elif a == 'luecke':
                if await pg.locator('.dvlochein').count(): await pg.locator('.dvlochein').fill(q['x'][0])
                else: await pg.locator(f'.dvchip[data-t={json.dumps(q["x"][0])}]').click()
            elif a == 'ordnen': await pg.evaluate("(c) => c.forEach((z) => [...document.querySelectorAll('.dvquelle .dvzeile')].find((b) => b.dataset.t === z).click())", q['c'])
            elif a == 'fehler': await pg.locator('.dvz').nth(q['x']).click()
            else: await pg.locator('.dvedit').fill(q['s'] if falsch else q['l'])
            await haupt.click()
            if a == 'code' and falsch: await pg.locator('.dvtest.schlecht').first.wait_for(timeout=60000); return a
            await pg.locator('.dvurteil').wait_for(timeout=60000)
            if 'gut' not in await pg.locator('.dvfuss').get_attribute('class'): check('richtig gewertet: ' + q['id'], False, await pg.locator('.dvfuss').inner_text())
            return a
        async def durch(n=60):
            arten = []
            while await pg.locator('.dvende').count() == 0 and n: n -= 1; a = await schritt(); a and arten.append(a)
            return arten
        # Weg: Kapitel 20 bis 32 sind da, offen nach Voraussetzung
        await auf(10); check('32 Kapitel auf dem Weg', await pg.locator('.dvkap').count() == 32); await kap(22).locator('summary').click(); check('Engine-Werkstatt 1 ist nach Kapitel 10 offen', await kap(22).locator('li.jetzt').count() == 1); check('Teil 2 nennt, was fehlt', 'Braucht Kapitel 18 und 22' in await kap(27).inner_text(), await kap(27).inner_text()); await kap(27).locator('summary').click(); check('… und ist zu', await kap(27).locator('li button:enabled').count() == 0)
        await kap(22).get_by_text('Hier weitermachen').click(); await pg.wait_for_timeout(500); check('„Hier weitermachen“ gilt für die Woche', L['render']['t'] in await pg.locator('.dvwoche').inner_text(), await pg.locator('.dvwoche').inner_text())
        # Lektion mit Studio-Kasten durchspielen, gelöstes Programm ansehen und durchsehen
        await kap(22).locator('li.jetzt button').first.click(); await pg.locator('.dvlauf').wait_for(); studio = arten = 0; arten = []
        while await pg.locator('.dvende').count() == 0 and len(arten) < 40:
            studio += await pg.locator('.dvampc.studio2').count(); a = await schritt(); a and arten.append(a)
            if studio == 1 and not a: await shot('kasten')
            if a == 'code' and arten.count('code') == 1:
                await pg.locator('.dvurteil').get_by_text('Code-Reviewer').click(); await pg.locator('.dlg').locator('.lbfunde, .dvtest').first.wait_for(timeout=60000); await shot('review'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
                await pg.locator('.dvurteil').get_by_text('Schritt für Schritt').first.click(); await pg.locator('.dlg .dvschritte, .dlg .dvtest, .dlg .calm').first.wait_for(timeout=60000); await shot('schritte'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
        check('Lektion geschafft, Studio-Kasten war da', studio >= 1, studio); check('Höchstens einmal ankreuzen, aber programmiert', arten.count('wahl') <= 1 and arten.count('code') >= 1, arten); await shot('lektion-ende')
        s = await pg.evaluate(STAND); check('„Selbst programmiert“ ist vermerkt', 'render' in s['g'], s['g'])
        # Studio-Auftrag aus der Lektion: umbauen, spielen, geschafft
        await pg.locator('.dvauf').click(); await pg.locator('.stauftrag').wait_for(); check('Auftrag ist am Anfang offen', '0/3' in await pg.locator('.stauftrag').inner_text() , await pg.locator('.stauftrag').inner_text())
        async def ebene(n, w): await pg.locator('.stding', has_text=n).click(); f = pg.locator('.steig input[aria-label^="Ebene"]'); await f.fill(str(w)); await f.press('Enter'); await f.blur(); await pg.wait_for_timeout(150)
        await ebene('Baum', 8); await ebene('Wolke', 9); check('Haken kommen sofort', '2/3' in await pg.locator('.stauftrag').inner_text(), await pg.locator('.stauftrag').inner_text())
        await pg.locator('.stplay').click(); await pg.locator('.stlade').wait_for(state='detached', timeout=60000); await pg.wait_for_timeout(2600); await shot('auftrag-spiel'); await pg.locator('.stoben .btn').first.click(); await pg.get_by_text('Auftrag geschafft!').wait_for(); await shot('auftrag'); await pg.locator('.dlg .btn.primary').click(); await pg.wait_for_timeout(300)
        s = await pg.evaluate(STAND); check('Auftrag ist gespeichert', 'render' in s['au'], s['au']); await pg.locator('.stfertig').click(); await pg.wait_for_timeout(300); check('Studio zeigt ihn als erledigt', await pg.locator('.stauftraege .ok').count() == 1); await pg.locator('.studio .stkopf button').first.click(); await pg.wait_for_timeout(300)
        check('Zurück in der Runde, nichts gesperrt', await pg.locator('.dvende').count() == 1); await haupt.click(); await pg.wait_for_timeout(400)
        # Eigene Lösung liegt in der Lektion
        await kap(22).locator('li.done button').first.click(); await pg.locator('.dvarchiv').first.click(); check('Eigene Lösung ist aufgehoben', await pg.locator('.dvarchiv .dvz').count() > 3); await shot('archiv'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # Themenkarte
        await pg.locator('.dvtk', has_text='Themenkarte').click(); await pg.wait_for_timeout(300); check('Themenkarte zeigt 193 Themen', await pg.locator('.tkbereich button').count() == 193); await pg.locator('.tkbereich button:not(.tk0)').first.click(); await pg.locator('.dvbliste button').first.wait_for(); check('Thema führt zur Lektion', await pg.locator('.dvbliste button:enabled').count() >= 1); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        if await pg.locator('.dlgscrim').count(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # Kapitel-Test einer Vertiefung: zwei Programme, höchstens drei Versuche
        await auf(17, [l['id'] for l in K['kapitel'][28]['l']]); await kap(29).locator('summary').click(); await kap(29).locator('li.test button').click(); await pg.locator('.dvlauf').wait_for(); arten = await durch(); check('Test mit zwei Programmen', arten.count('code') == 2, arten); check('Test bestanden', 'Kapitel 29 geschafft' in await pg.locator('.dvende').inner_text(), await pg.locator('.dvende').inner_text()); await haupt.click(); await pg.wait_for_timeout(300)
        await kap(29).locator('summary').click(); await kap(29).locator('li.test button').click(); await pg.locator('.dvlauf').wait_for(); n = 0
        while n < 60 and await pg.locator('.dvende').count() == 0:
            n += 1
            if await pg.locator('.dvaufgabe .dvedit').count() and not await pg.locator('.dvurteil').count() and (await pg.locator('.dvart span').first.inner_text()) == 'Programmiere': break
            await schritt()
        await pg.locator('.dvedit').fill('Console.WriteLine("falsch!");')
        for i in range(3):
            await haupt.click(); await pg.wait_for_function("() => document.querySelector('.dvurteil') || (!document.querySelector('.dvtests .csload') && document.querySelector('.dvtests').childElementCount && !document.querySelector('.dvhaupt').disabled)", timeout=60000)
            check(f'Versuch {i + 1} von 3', (await pg.locator('.dvurteil').count() == 1) == (i == 2), await pg.locator('.dvfuss').inner_text())
        await shot('test-falsch'); await pg.locator('.dvrkopf .icbtn').click(); await pg.locator('.dlg .btn', has_text='Aufhören').click(); await pg.wait_for_timeout(400)
        # Wiederholung enthält ein Programm
        await pg.evaluate("async () => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), m = await db.getMeta('devschule'); for (const x of Object.values(m.stand.k).slice(0, 12)) x.f = S.tagVon(new Date()); await db.putItems('meta', m); }")
        await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); await pg.locator('.dvzielz', has_text='iederholen').first.click(); await pg.locator('.dvlauf').wait_for(); arten = await durch(); check('Wiederholung mit eigenem Programmieren', arten.count('code') == 1 and arten.count('wahl') <= 3, arten); await haupt.click(); await pg.wait_for_timeout(300)
        # Abkürzung in eine Vertiefung prüft, was dafür fehlt
        await auf(14); await kap(28).locator('.dvabk').scroll_into_view_if_needed() if await kap(28).locator('.dvabk').is_visible() else await kap(28).locator('summary').click(); await kap(28).locator('.dvabk').click(); await pg.locator('.dvlauf').wait_for(); arten = await durch(); check('Abkürzung mit Programmieren', arten.count('code') == 2, arten); s = await pg.evaluate(STAND); check('Nur Kapitel 28 übersprungen', '27' in s['test'] and '14' not in s['test'], s['test']); await haupt.click(); await pg.wait_for_timeout(300)
        # Labor
        r = await pg.evaluate('''async () => { const M = await import('./js/dev/labor.js'), z = document.createElement('div'); document.body.append(z); const out = {};
          const m = await M.vergleichen(z, 'int s = 0;\\nfor (int i = 0; i < 20000; i++) s += i;\\nConsole.WriteLine(s);', 'Console.WriteLine(19999 * 10000);'); out.schnell = [m && m[0] > m[2], z.innerText];
          await M.vergleichen(z, 'int x = 1;', 'int y = 2;\\nint z = "a";'); out.fehler = z.innerText; await M.vergleichen(z, 'while (true) { }', 'int y = 2;'); out.endlos = z.innerText; await M.vergleichen(z, 'int[] a = { 1 };\\nConsole.WriteLine(a[3]);', 'int y = 2;'); out.absturz = z.innerText;
          await M.schrittAnsicht(z, 'string n = Console.ReadLine();\\nConsole.WriteLine("Hi " + n);', ['Basti']); out.schritte = z.innerText; await M.durchsehen(z, 'for (int i = 0; i < 9; i++) { string sql = "SELECT * FROM t WHERE n = \\'" + Console.ReadLine() + "\\'"; Console.WriteLine(sql); }'); out.review = z.innerText; z.remove(); return out; }''')
        check('Vergleich misst richtig', r['schnell'][0] and 'dasselbe' in r['schnell'][1] and 'so schnell' in r['schnell'][1], r['schnell']); check('Vergleich nennt Lösung und Zeile', 'Lösung B, Zeile 2' in r['fehler'], r['fehler']); check('Vergleich: Endlosschleife', 'hört nicht auf' in r['endlos'], r['endlos']); check('Vergleich: Absturz', 'Lösung A stürzt ab: IndexOutOfRange' in r['absturz'], r['absturz']); check('Schritte mit Eingabe', '3' in r['schritte'] and 'Zeile 1' in r['schritte'], r['schritte']); check('Reviewer findet zusammengeklebtes SQL', 'Wichtig' in r['review'], r['review'])
        await pg.set_viewport_size({'width': 390, 'height': 780}); await pg.wait_for_timeout(300); b = await pg.evaluate('document.documentElement.scrollWidth'); check('Handy: nichts ragt heraus', b <= 390, b)
        await pg.evaluate("document.documentElement.dataset.theme = 'dark'"); await pg.locator('.dvtk', has_text='Themenkarte').click(); await pg.wait_for_timeout(400); await shot('karte-dunkel'); check('Themenkarte passt aufs Handy', await pg.evaluate("document.querySelector('.dlgbody').scrollWidth <= document.querySelector('.dlgbody').clientWidth + 1")); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.locator('.dvknobel', has_text='Labor').click(); await pg.locator('.lbreiter button', has_text='Wörter').click(); await pg.get_by_role('button', name='Zerlegen', exact=True).click(); await pg.locator('.lbwoerter').wait_for(timeout=60000); await shot('labor-dunkel'); check('Labor passt aufs Handy', await pg.evaluate("document.querySelector('.lblabor .dvrbody').scrollWidth <= 390"))
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
