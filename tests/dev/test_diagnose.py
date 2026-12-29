# „Mein Wissen“, Sicherheits-Frage, Standortprüfung, Protokoll: python3 tests/dev/test_diagnose.py · Bilder /tmp/wi-*.png
import asyncio, functools, http.server, json, os, sys, threading
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from loeser import RUHE
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
PR = {v['id']: v for e in json.load(open(ROOT + '/js/dev/pruefung.json', encoding='utf8')) for v in e['v']}
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-700:])
# Alter Stand ohne Protokoll, wie ihn Version 2.58 gespeichert hat
ALT = '''async (n) => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), st = S.neuerStand(), h = S.tagVon(new Date()); st.ziel = { tage: 3, min: 20 }; let z = 0; for (let i = 0; i < n; i++) { S.ueberspringen(st, k, i, S.plusTage(h, -20)); for (const l of k.kapitel[i].l) l.q.forEach((q, j) => { st.q[q.id] = [2, (i + j) % 4 ? 0 : 2, S.plusTage(h, -(j % 15)), (i + j) % 4 ? 1 : 0]; z += st.q[q.id][0] + st.q[q.id][1]; }); } for (let i = 0; i < 40; i++) st.tage[S.plusTage(h, -i)] = { r: 5 + (i * 7) % 12, f: (i * 3) % 6, min: 12 }; st.g = { nix: h }; await db.putItems('meta', { id: 'devschule', stand: st, updated: Date.now() }); await db.deleteItem?.('meta', 'devprotokoll'); return z; }'''
META = "async (id) => (await (await import('./js/db.js')).getMeta(id))"
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1366}, has_touch=True); pg = await c.new_page(); errs = []; pg.set_default_timeout(20000)
        await pg.add_init_script(RUHE); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/wi-{n}.png'); haupt = pg.locator('.dvhaupt')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click()
        async def auf(): await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); await pg.wait_for_timeout(300)
        z = await pg.evaluate(ALT, 8); await auf(); p = (await pg.evaluate(META, 'devprotokoll'))['p']; n = sum(a['n'] for a in p['alt'].values()); check(f'Alter Fortschritt übernommen: {z} Antworten', n == z and p['e'] == [], [n, z])
        vorher = (await pg.evaluate(META, 'devschule'))['stand']
        kachel = pg.locator('.dvtk', has_text='Mein Wissen'); check('Startprüfung wird angeboten', 'Startprüfung' in await kachel.inner_text(), await kachel.inner_text()); await kachel.click(); await pg.locator('.wsseite').wait_for(); t = await pg.locator('.wsseite').inner_text(); await shot('seite'); await pg.locator('.wsseite .dvrbody').evaluate('(e) => e.scrollTo(0, 900)'); await shot('seite2')
        check('Alle 11 Bereiche', await pg.locator('.wsseite section > .wsbereich').count() == 11); check('Zahl der Antworten steht da', f'{z} Antworten' in t, t[:200]); check('Gemessen und geschätzt erklärt', 'gemessen' in t and 'geschätzt' in t)
        await pg.locator('.wsseite section > .wsbereich').first.click(); await pg.wait_for_timeout(300); await shot('bereich'); await pg.locator('.dlg .wsbereich', has_text='Schleifen').click(); await pg.wait_for_timeout(400); a = await pg.locator('.dlg').last.inner_text(); await shot('akte'); check('Akte: Fähigkeiten, Erstkontakt, Formen', all(x in a for x in ('Wissen', 'Transfer', 'noch nichts davon', 'Erstkontakt', 'Programmiert')), a)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # Startprüfung: 12 Aufgaben, immer mit Sicherheits-Frage, ohne Tipps und Lösungen
        await pg.get_by_role('button', name='Startprüfung machen').click(); await pg.locator('.dvaufgabe').wait_for(); n = codes = 0; sauber = True
        while await pg.locator('.dvende').count() == 0 and n < 14:
            n += 1; f = ''.join(x for x in await pg.locator('.dvfrage').inner_text() if x.isalnum()); cod = await pg.locator('.dvaufgabe .dvedit').count()
            inhalt = (await pg.locator('.dvedit').input_value()) if cod else await pg.evaluate("[...document.querySelectorAll('.dvaufgabe .dvz > span')].map((e) => (e.textContent === ' ' ? '' : e.textContent)).join('\\n')")
            q = next(v for v in PR.values() if (v.get('s') if cod else v.get('c')) == inhalt and ''.join(x for x in v['f'].replace('`', '') if x.isalnum()) == f); falsch = n in (2, 5)
            if cod: codes += 1; sauber &= await pg.locator('.dvaufgabe').get_by_text('Tipp', exact=True).count() == 0; await pg.locator('.dvedit').fill('Console.WriteLine("x");' if falsch else q['l'])
            else: await pg.locator('.dvein').fill('nix' if falsch else q['x'])
            await haupt.click(); await pg.locator('.dvsicher').wait_for()
            if n == 1: await shot('sicher')
            await pg.locator('.dvsicher button', has_text='Sicher' if n != 3 else 'Geraten').first.click()
            if cod and falsch:
                for _ in range(2): await pg.wait_for_function("() => document.querySelector('.dvhaupt') && !document.querySelector('.dvhaupt').disabled && !document.querySelector('.dvtests .csload')", timeout=60000); await haupt.click(); await pg.wait_for_timeout(200)
            await pg.locator('.dvurteil').wait_for(timeout=60000); u = await pg.locator('.dvfuss').inner_text(); sauber &= 'Richtig ist' not in u and 'Musterlösung' not in u
            if n == 2: await shot('pruefung-falsch')
            if ('gut' in await pg.locator('.dvfuss').get_attribute('class')) == falsch: check('Prüfaufgabe richtig bewertet ' + q['id'], False, u)
            await haupt.click(); await pg.wait_for_timeout(100)
        check('12 Aufgaben, 6 zum Programmieren', n == 12 and codes == 6, [n, codes]); check('Keine Tipps, keine Lösungen', sauber); t = await pg.locator('.dvende').inner_text(); check('Ergebnis stimmt', '10 von 12 richtig' in t, t); await shot('pruefung-ende')
        s = (await pg.evaluate(META, 'devschule'))['stand']; check('Prüfung ändert weder Stufen noch Stolpersteine', s['k'] == vorher['k'] and s['w'] == vorher['w'] and s['q'] == vorher['q'], [s['w'], vorher['w']]); check('Ergebnis gespeichert', len(s['sp']) == 1 and len(s['sp'][0]['e']) == 12, s.get('sp'))
        p = (await pg.evaluate(META, 'devprotokoll'))['p']; check('12 Zeilen im Protokoll, mit Zeit und Sicherheit', len(p['e']) == 12 and all(e[8] == 's' and e[7] is not None for e in p['e']) and sum(e[4] == 3 for e in p['e']) >= 0, p['e'][:3])
        await pg.get_by_text('Mein Wissen ansehen').click(); await pg.locator('.wsseite').wait_for(); t = await pg.locator('.wsseite').inner_text(); check('Seite zeigt Prüfung und Selbsteinschätzung', 'Letzte am' in t and '9 von 11' in t, t[:900]); await pg.locator('.wsgefuehl').scroll_into_view_if_needed(); await shot('gefuehl')
        check('Nächste Prüfung erst in 4 Wochen', await pg.locator('.wskarte .btn').is_disabled()); await pg.locator('.wsschalter input').uncheck(); await pg.wait_for_timeout(200); check('Frage abschaltbar', (await pg.evaluate(META, 'devschule'))['stand']['sicherAus'] is True); await pg.locator('.wsschalter input').check(); await pg.wait_for_timeout(200)
        await pg.locator('.wsseite .dvrkopf .icbtn').click(); await pg.wait_for_timeout(300)
        # Normale Runde: jede dritte Aufgabe fragt nach der Sicherheit, Hilfe wird gemerkt
        await pg.evaluate("async () => { const db = await import('./js/db.js'), m = await db.getMeta('devschule'); m.stand.sz = 2; await db.putItems('meta', m); }"); await auf()
        await pg.evaluate("document.querySelectorAll('.dvkap').forEach((d) => (d.open = true)); document.querySelectorAll('.dvbasis').forEach((d) => (d.open = true))"); await pg.locator('.dvcommits li.done button', has_text='while').first.click(); await pg.get_by_text('Selbst programmieren', exact=True).click(); await pg.locator('.dvedit').wait_for(); await pg.locator('.dvaufgabe .btn.quiet:visible').first.click()
        await pg.locator('.dvedit').fill('Console.WriteLine("x");'); await haupt.click(); await pg.locator('.dvsicher button', has_text='Unsicher').click(); await pg.locator('.dvtest.schlecht').first.wait_for(timeout=60000); await pg.get_by_text('Später machen').click(); await pg.wait_for_timeout(300)
        e = (await pg.evaluate(META, 'devprotokoll'))['p']['e'][-1]; check('Übersprungen, mit Tipp, unsicher, 1 Versuch', e[2:6] == ['code', -1, 1, 1] and e[7] == 1, e)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        if await pg.locator('.dlg').count(): await pg.locator('.dlg .btn', has_text='Aufhören').click()
        await pg.wait_for_timeout(300)
        await pg.reload(); await pg.wait_for_timeout(1500); await auf(); await pg.locator('.dvtk', has_text='Mein Wissen').click(); await pg.locator('.wsseite').wait_for(); check('Nach Neuladen noch da', f'{z + 12} Antworten' in await pg.locator('.wsseite').inner_text(), (await pg.locator('.wsseite').inner_text())[:200])
        check('In der Sicherung', await pg.evaluate("async () => JSON.stringify(await (await import('./js/db.js')).exportAll()).includes('devprotokoll')"))
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(300); await shot('handy'); check('Handy: nichts ragt heraus', await pg.evaluate("document.querySelector('.wsseite .dvrbody').scrollWidth <= 390")); await pg.locator('.wswochen').scroll_into_view_if_needed(); await shot('handy2')
        await pg.evaluate("document.documentElement.dataset.theme = 'dark'"); await pg.locator('.wsseite section > .wsbereich').first.scroll_into_view_if_needed(); await shot('dunkel'); await pg.locator('.wsseite section > .wsbereich').first.click(); await pg.wait_for_timeout(300); await pg.locator('.dlg .wsbereich', has_text='Schleifen').click(); await pg.wait_for_timeout(400); await shot('akte-handy'); check('Akte passt aufs Handy', await pg.evaluate("[...document.querySelectorAll('.dlgbody')].at(-1).scrollWidth <= [...document.querySelectorAll('.dlgbody')].at(-1).clientWidth + 1"))
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
