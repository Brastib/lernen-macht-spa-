# Test Sandbox und Spicker: python3 tests/dev/test_spicker.py · Bilder /tmp/ds-*.png
import asyncio, functools, http.server, os, threading
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-700:])
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); pg = await c.new_page(); await pg.add_init_script("try { localStorage.setItem('checkin', JSON.stringify({ on: false })); } catch (e) { /* leere Seite */ }"); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/ds-{n}.png')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1800); await pg.get_by_text('Überspringen').click()
        r = await pg.evaluate('''async () => { const P = await import('./js/dev/spicker.js'), A = await import('./js/dev/aufgaben.js'), k = await (await fetch('./js/dev/kurs.json')).json(), s = []; let n = 0;
          const basis = ['', '// Sandbox\\nConsole.WriteLine("Los");\\n', 'using System.Text;\\nvar testheld = new Held9();\\nif (testheld != null)\\n{\\n    Console.WriteLine("{");\\n}\\n\\nclass Held9\\n{\\n    public int Hp;\\n}\\n'];
          for (const l of k.kapitel.flatMap((x) => x.l)) if (l.r?.[0]) for (const [i, b] of basis.entries()) for (const pos of new Set([0, b.indexOf(');') + 1, b.length])) { n++; const e = P.einbauen(b, pos, l.r[1]), code = /^(\\/\\/|abstract|class|interface)/.test(l.r[1]) && !b ? 'Console.Write("");\\n' + e.text : e.text;
            const r = await A.laufen(code, ['7'], null, null, 8000); if (!r.ok && !/Einstiegspunkt/.test(r.fehler.join())) s.push([l.id, i, pos, l.r[1], r.fehler]); }
          return [n, s]; }''')
        check(f'{r[0]}× eingefügt, jedes Mal läuft das Programm', not r[1], [len(r[1]), sorted({x[0] for x in r[1]}), r[1][0][3:] if r[1] else ''])
        r = await pg.evaluate('''async () => { const P = await import('./js/dev/spicker.js'), g = new Set(['start', 'for', 'schreiben', 'fehler', 'scope']), c = 'int a = 1;\\nfor (int i = 0; i < 3; i++) Console.Write("while");\\n';
          return { tief: P.einbauen('if (true)\\n{\\n    \\n}', 16, 'int x = 1;\\nx++;').text, zeile: P.passend(c, 20, [], g).map((x) => x.id), fehl: P.passend(c, 2, ['; erwartet. (CS1002)'], g)[0], nie: P.passend('while (true)', 3, [], g).length, doppelt: P.einbauen('class A\\n{\\n}\\n', 0, 'class A\\n{\\n}').text }; }''')
        check('In Klammern wird eingerückt', r['tief'] == 'if (true)\n{\n    int x = 1;\n    x++;\n}', r['tief']); check('Passt zur Zeile, Text in Anführungszeichen zählt nicht', r['zeile'] == ['for', 'schreiben'], r['zeile']); check('Passt zum letzten Fehler', r['fehl']['id'] == 'start', r['fehl']); check('Nicht Gelerntes wird nicht verraten', r['nie'] == 0); check('Gleiche Klasse nicht doppelt', r['doppelt'].count('class A') == 1, r['doppelt'])
        # Nichts gelernt
        await pg.evaluate('''async () => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), st = S.neuerStand(), h = S.tagVon(new Date()); st.ziel = { tage: 3, min: 20 }; S.wocheNeu(st, k, h); await db.putItems('meta', { id: 'devschule', stand: st }); }''')
        await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvknobel', has_text='Sandbox').wait_for(); await pg.locator('.dvknobel', has_text='Sandbox').click(); await pg.locator('#cdSpick').click(); await pg.locator('.spicker').wait_for(); check('Am Anfang leer', 'Noch leer' in await pg.locator('.spliste').inner_text()); await pg.locator('#cdDone').click(); await pg.wait_for_timeout(400)
        # Kapitel 1 bis 7 gelernt
        await pg.evaluate('''async () => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), m = await db.getMeta('devschule'), h = S.tagVon(new Date()); for (let i = 0; i < 7; i++) S.ueberspringen(m.stand, k, i, h); m.stand.buch = true; await db.putItems('meta', m); }''')
        await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvknobel', has_text='Sandbox').wait_for(); await shot('home')
        await pg.locator('.dvknobel', has_text='Sandbox').click(); ta = pg.locator('#cdArea'); check('Sandbox ist dasselbe Projekt', await pg.evaluate("async () => (await (await import('./js/db.js')).listCode()).filter((p) => p.sandbox).length") == 1)
        await ta.fill('int[] punkte = { 3, 8, 5 };\nfor (int i = 0; i < 3; i++)\n{\n    Console.WriteLine(punkte[i]);\n}\n'); await ta.evaluate('(e) => { e.focus(); e.setSelectionRange(35, 35); }'); await pg.locator('#cdSpick').click(); sp = pg.locator('.spicker'); await sp.wait_for(); t = await sp.inner_text()
        check('Passt gerade: for', 'Passt gerade' in t and t.index('for: zählen') < t.index('Erste Schritte'), t[:300]); check('Nur Gelerntes', 'return: ein' in t and 'LINQ' not in t and 'Konstruktor' not in t); check('Code bleibt sichtbar', await ta.is_visible() and not await pg.locator('.cdrun').is_visible()); await shot('spicker')
        await sp.locator('input').fill('dictionary'); await pg.wait_for_timeout(150); await shot('suche'); check('Suche öffnet den Treffer', await sp.locator('.spcode').count() == 1); await sp.get_by_text('Einfügen', exact=True).click(); v = await ta.input_value(); check('Eingefügt', 'new Dictionary<string, int>()' in v, v)
        await sp.get_by_text('Einfügen rückgängig').click(); check('Rückgängig', 'Dictionary' not in await ta.input_value()); await sp.locator('input').fill('linq'); await pg.wait_for_timeout(100); check('Noch nicht gelernt: sagt welche Lektion', 'Das lernst du noch' in await sp.inner_text(), await sp.inner_text())
        await ta.fill('int a = 1\nConsole.WriteLine(a);'); await pg.locator('#cdRun').click(); check('Starten zeigt die Ausgabe', await sp.count() == 0); await pg.locator('#cdRun').wait_for(state='visible'); await pg.locator('#cdOut').get_by_text('nicht gestartet').wait_for(timeout=60000); await pg.wait_for_timeout(500); await pg.locator('#cdSpick').click(); await sp.wait_for(); check('Nach dem Fehler: passende Regel zuerst', 'zu deinem letzten Fehler' in await sp.locator('.spregel').first.inner_text(), (await sp.inner_text())[:200]); await shot('fehler')
        await pg.set_viewport_size({'width': 390, 'height': 780}); await pg.wait_for_timeout(200); await shot('handy'); check('Handy: Code und Spicker sichtbar, nichts ragt heraus', await ta.is_visible() and await pg.evaluate("document.querySelector('.spicker').getBoundingClientRect().right <= 391 && document.querySelector('.cdbar').scrollWidth <= 391"), await pg.evaluate("[document.querySelector('.spicker').getBoundingClientRect().right, document.querySelector('.cdbar').scrollWidth]"))
        await pg.set_viewport_size({'width': 1180, 'height': 820}); await pg.locator('#cdDone').click(); await pg.wait_for_timeout(400); check('Zurück in der Dev-Schule, gespeichert', await pg.locator('.dvknobel', has_text='Sandbox').is_visible() and 'int a = 1' in await pg.evaluate("async () => (await (await import('./js/db.js')).listCode()).find((p) => p.sandbox).code"))
        await pg.locator('.dvzielz', has_text='Werkstatt').click(); await pg.locator('.dvedit').wait_for(); check('In Aufgaben gibt es keinen Spicker', await pg.locator('.dvlauf').get_by_text('Spicker').count() == 0 and not await pg.locator('#cdSpick').is_visible()); await pg.locator('.dvrkopf button').click()
        await pg.evaluate("async () => { const c = await import('./js/code.js'); c.openCoder({ id: 'x', title: 'Py', lang: 'python', code: '' }); }"); check('Nur bei C#', not await pg.locator('#cdSpick').is_visible())
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
