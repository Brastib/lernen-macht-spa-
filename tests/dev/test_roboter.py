# Test Roboter-Mine: python3 tests/dev/test_roboter.py · Bilder /tmp/rb-*.png
# Jede Musterlösung läuft in jedem Stollen, jeder Startcode scheitert, 60 erzeugte Trainings-Stollen werden geprüft.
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
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-1200:])
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); pg = await c.new_page(); await pg.add_init_script("try { localStorage.setItem('checkin', JSON.stringify({ on: false })); } catch (e) { /* leere Seite */ }"); errs = []; pg.set_default_timeout(20000)
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/rb-{n}.png')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click()
        r = await pg.evaluate('''async () => { const R = await import('./js/dev/roboter.js'), L = await import('./js/dev/roboterlevel.js'), schl = [], leicht = [], regel = []; let n = 0;
          for (const lv of L.alleLevel()) { for (const k of lv.k) { n++; const q = await R.lasse(lv.l, Array.isArray(k) ? k[0] : k, lv.akku || 120), w = R.pruefe(lv, k, q); if (w || q.art !== 'ok') schl.push([lv.id, w, q.fehler, q.schritte.length]); }
            if (lv.r?.some(([rx]) => !new RegExp(rx).test(lv.l))) regel.push(lv.id);
            if (lv.start.trim()) { let alle = true; for (const k of lv.k) if (R.pruefe(lv, k, await R.lasse(lv.start, Array.isArray(k) ? k[0] : k, lv.akku || 120))) { alle = false; break; } if (alle) leicht.push(lv.id); } }
          return { n, schl, leicht, regel }; }''')
        check(f'Alle Musterlösungen klappen ({r["n"]} Stollen)', not r['schl'], r['schl']); check('Kein Startcode löst das Level schon', not r['leicht'], r['leicht']); check('Musterlösungen halten die eigenen Regeln ein', not r['regel'], r['regel'])
        r = await pg.evaluate('''async () => { const R = await import('./js/dev/roboter.js'), L = await import('./js/dev/roboterlevel.js'), s = []; let n = 0;
          for (const art of Object.keys(L.TRAINING)) for (let i = 0; i < 6; i++) { const lv = L.training(art); n++; for (const k of lv.k) { const q = await R.lasse(lv.l, Array.isArray(k) ? k[0] : k), w = R.pruefe(lv, k, q); if (w) s.push([art, 'Lösung', w, lv.l, k]); }
            if (lv.start) { let alle = true; for (const k of lv.k) if (R.pruefe(lv, k, await R.lasse(lv.start, Array.isArray(k) ? k[0] : k))) { alle = false; break; } if (alle) s.push([art, 'Start klappt schon', lv.start, lv.k]); if (!/zeichen|namen|scope/.test(art)) { const q = await R.lasse(lv.start, Array.isArray(lv.k[0]) ? lv.k[0][0] : lv.k[0]); if (q.art === 'schreibfehler') s.push([art, 'Start lässt sich nicht übersetzen', q.fehler, lv.start]); } } }
          const D = [1, 0, -1, 0]; let zu = 0; for (let i = 0; i < 200; i++) { const f = L.freieMine().split('/'); if (f.length !== 10 || f.some((z) => z.length !== 15) || !f[1].startsWith('#V>')) zu++; }
          return [n, s, zu]; }''')
        check(f'{r[0]} erzeugte Trainings-Stollen: Lösung klappt, Start nicht', not r[1], [len(r[1]), r[1][:3]]); check('Freie Mine hat immer die richtige Form', r[2] == 0, r[2])
        r = await pg.evaluate('''async () => { const R = await import('./js/dev/roboter.js'), g = (c, k = '#####/#>..#/#####', a) => R.lasse(c, k, a, 6000), f = async (...x) => { const q = await g(...x); return [q.art, q.fehler[0]?.zeile, q.fehler[0]?.text, q.schritte.filter((s) => s.art).length]; };
          return { wand: await f('robo.Vor();\\nrobo.Vor();\\nrobo.Vor();'), leer: await f('while (true)\\n{\\n    robo.Rechts();\\n}', undefined, 7), endlos: await f('while (true) { }'), schau: await f('while (robo.Schau() == "Frei") { }'), drei: await f('robo.Vor(3);'), lava: await f('robo.Vor();', '####/#>L#/####'), text: (await g('Console.WriteLine("a");\\nrobo.Vor();\\nConsole.WriteLine("b");')).schritte.map((s) => s.aus || s.art) }; }''')
        check('Wand: Zeile 3', r['wand'][:2] == ['absturz', 3] and 'Wand' in r['wand'][2], r); check('Akku leer beendet while(true)', r['leer'][3] == 8 and 'Akku' in r['leer'][2], r['leer']); check('Endlosschleife ohne Bewegung', r['endlos'][0] == 'schleife' and 'schaut nur' in r['schau'][2], [r['endlos'], r['schau']]); check('Vor(3) wird erklärt, Lava, Ausgabe in Reihenfolge', 'Schleife' in r['drei'][2] and 'Lava' in r['lava'][2] and r['text'] == ['a\n', 'vor', 'b\n'], r)
        # Oberfläche
        await pg.evaluate('''async () => { for (const c of ['dev', 'studio']) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `./js/dev/${c}.css` })); const S = await import('./js/dev/stand.js'); window.__st = S.neuerStand(); (await import('./js/dev/roboter.js')).oeffneMine({ st: window.__st, heute: () => '2026-12-29', sichern: async () => {}, zu() {} }); }''')
        await pg.wait_for_timeout(500); await shot('mine'); lv = pg.locator('.rblv'); ta = lv.locator('.dvedit'); await pg.locator('.dvweiter').click(); await pg.wait_for_timeout(300)
        await lv.locator('.rblos').click(); await lv.get_by_text('nicht bei der Fahne').wait_for(); check('Falsch: Grund steht da, Fehler ist gemerkt', (await pg.evaluate('window.__st.w')).get('zeichen', [0])[0] >= 1, await pg.evaluate('window.__st.w'))
        await ta.fill('robo.Vor()\nrobo.Vor();'); await lv.locator('.rblos').click(); await lv.get_by_text('Semikolon').first.wait_for(); await shot('fehler')
        await ta.fill('robo.Vor();'); b = lv.locator('.rbbefehle').get_by_role('button', name='Vor'); await ta.click(); await pg.keyboard.press('Control+End'); await b.click(); await b.click(); check('Befehls-Knöpfe schreiben Zeilen', await ta.input_value() == 'robo.Vor();\nrobo.Vor();\nrobo.Vor();', await ta.input_value())
        await lv.locator('.rblos').click(); await pg.wait_for_timeout(700); await shot('laeuft'); await lv.get_by_role('button', name='Weiter: Um die Ecke').wait_for(); await shot('fertig'); m = await pg.evaluate('window.__st.m'); check('Drei Sterne, 3 Erz', m['lv'] == {'b1': 3} and m['erz'] == 3, m)
        await lv.get_by_role('button', name='Weiter: Um die Ecke').click(); await pg.wait_for_timeout(300); await ta.fill('robo.Vor();\nrobo.Vor();\nrobo.Rechts();\nrobo.Vor();\nrobo.Vor();\nrobo.Links();\nrobo.Vor();'); await lv.locator('.rblos').click(); await lv.get_by_role('button', name='Weiter: Das erste Erz').click(); await pg.wait_for_timeout(300); await shot('plan')
        p = lv.locator('.rbzerlegen'); [await p.locator('.dvopt', has_text=t).click() for t in ['Durch das freie', 'Bis vor', 'Das Erz ab']]; await p.get_by_text('Passt das?').click(); check('Falscher Plan wird gemerkt', await p.get_by_text('Fast.').count() == 1); [await p.locator('.dvopt', has_text=t).click() for t in ['Bis vor', 'Das Erz ab', 'Durch das freie']]; await p.get_by_text('Passt das?').click(); check('Plan steht als Kommentar im Code', (await ta.input_value()).startswith('// 1. Bis vor das Erz gehen\n// 2.'), await ta.input_value())
        await lv.get_by_role('button', name='Mine', exact=True).click(); await pg.locator('.rbtech', has_text='Zählschleife').get_by_text('Freischalten').click(); await pg.locator('.dlg').get_by_text('Stell dir vor').wait_for(); await pg.wait_for_timeout(200); await shot('technik'); await pg.locator('.dlg').get_by_role('button', name='Ersten Stollen öffnen').click(); check('Technik gekauft', (await pg.evaluate('window.__st.m.tech')) == ['befehle', 'zaehlen']); await lv.get_by_role('button', name='Mine', exact=True).click()
        await pg.evaluate("window.__st.w = { schleife: [5, '2026-12-29'] }"); await pg.locator('.rblevel button').first.click(); await lv.get_by_role('button', name='Mine', exact=True).click(); await pg.get_by_text('Übt genau das, was zuletzt schiefging: Schleifen').click(); await lv.get_by_text('Übt: Schleifen').wait_for(); await shot('training'); check('Trainings-Stollen passt zur Schwäche', True); await lv.get_by_role('button', name='Mine', exact=True).click()
        await pg.evaluate("window.__st.m.tech.push('augen', 'solange', 'merken')"); await pg.locator('.rblevel button').first.click(); await lv.get_by_role('button', name='Mine', exact=True).click(); await pg.get_by_text('Freie Mine').click(); await ta.fill('robo.Verkaufen();'); await lv.locator('.rblos').click(); await lv.get_by_text('nur auf dem Lager').wait_for(); await shot('frei'); await lv.get_by_role('button', name='Mine', exact=True).click()
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(200); await shot('handy1'); await pg.locator('.rblevel button', has_text='Im Kreis').click(); await pg.wait_for_timeout(300); await shot('handy2'); w = await pg.evaluate('document.documentElement.scrollWidth'); check('Handy: nichts ragt über den Rand', w <= 390, w)
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
asyncio.run(main()); print(f'{ok} ok, {fail} Fehler')
