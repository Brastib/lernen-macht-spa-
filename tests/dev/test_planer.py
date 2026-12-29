# Planer in der App: Begründungen, „Andere Aufgabe“, „Etwas anderes“, Auffrischen vor der Lektion, vier Stufen · python3 tests/dev/test_planer.py · Bilder /tmp/pl-*.png
import asyncio, functools, http.server, os, sys, threading
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from loeser import LOESE, SICHER
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-600:])
# Stand wie aus Version 2.59: 9 Kapitel gelernt, vor 19 Tagen zuletzt geübt, Protokoll ohne Nachweise
ALT = '''async () => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), W = await import('./js/dev/wissen.js'), k = await (await fetch('./js/dev/kurs.json')).json(), st = S.neuerStand(), h = S.tagVon(new Date()), v = S.plusTage(h, -19); st.ziel = { tage: 7, min: 30 };
  for (let i = 0; i < 9; i++) S.ueberspringen(st, k, i, v); S.alleLektionen(k).filter((l) => l.kap < 9).forEach((l, n) => { if (st.k[l.id]) st.k[l.id].f = S.plusTage(h, ['ctor', 'props'].includes(l.id) ? 0 : 3 + (n % 5)); l.q.forEach((q, i) => { st.q[q.id] = [2, i % 4 ? 0 : 1, v, 1]; }); });
  const P = W.ausAltem(st, k); P.v = 1; for (const a of Object.values(P.alt)) delete a.nw; await db.putItems('meta', { id: 'devschule', stand: st }); await db.putItems('meta', { id: 'devprotokoll', p: P }); return Object.keys(st.lek).length; }'''
META = "async (id) => (await (await import('./js/db.js')).getMeta(id))"
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1366}, has_touch=True); pg = await c.new_page(); errs = []; pg.set_default_timeout(20000)
        await pg.add_init_script(SICHER); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/pl-{n}.png'); haupt = pg.locator('.dvhaupt')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click(); await pg.evaluate(ALT)
        await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); await pg.wait_for_timeout(400)
        t = await pg.locator('.dvwoche').inner_text(); await shot('start'); check('Startseite: erst auffrischen, mit Grund', 'Erst auffrischen' in t and 'baut darauf auf' in t, t)
        p = (await pg.evaluate(META, 'devprotokoll'))['p']; check('Altes Protokoll ergänzt', p['v'] == 2 and p['alt']['for'].get('nw'), p['v'])
        await pg.get_by_text('Etwas anderes', exact=True).click(); await pg.wait_for_timeout(400); t = await pg.locator('.dlg').inner_text(); await shot('anderes'); check('Etwas anderes: Lektion trotzdem, Wiederholen, Werkstatt', all(x in t for x in ('Trotzdem weiter', 'Wiederholen', 'Werkstatt')), t); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # Auffrischen vor der Lektion
        await pg.locator('.dvweiter').click(); await pg.locator('.dvaufgabe').wait_for(); t = await pg.locator('.dvinnen').inner_text(); await shot('aufgabe'); check('Über der Aufgabe steht, warum sie kommt', 'gleich für „Vererbung“' in t, t[:300])
        f1 = await pg.locator('.dvaufgabe').inner_html(); await pg.get_by_text('Andere Aufgabe').click(); await pg.wait_for_timeout(200); check('Andere Aufgabe tauscht', await pg.locator('.dvaufgabe').inner_html() != f1)
        async def durch(n=40):
            for _ in range(n):
                if await pg.locator('.dvende').count(): return True
                if await pg.locator('.dvaufgabe').count():
                    a = await pg.evaluate(LOESE); await pg.wait_for_timeout(60)
                    try: await pg.locator('.dvurteil').wait_for(timeout=60000)
                    except Exception: await shot('haengt'); print('hängt bei', a, (await pg.locator('.dvinnen').inner_text())[:300]); return False
                await haupt.click(); await pg.wait_for_timeout(80)
            return False
        check('Runde läuft durch', await durch()); t = await pg.locator('.dvlauf').inner_text(); await shot('ende'); check('Danach geht es zur Lektion', 'Weiter: Vererbung' in t, t)
        s = (await pg.evaluate(META, 'devschule'))['stand']; check('Aufgefrischt: Themen sind nicht mehr fällig, Gedächtnis gemerkt', s['gd']['l'].get('ctor') and s['gd']['l'].get('props') and s['gd']['n'] == 2 and s['k']['ctor']['f'] > s['gd']['l']['ctor'][1], [s['gd'], s['k']['ctor']])
        await pg.locator('.dvfuss .dvhaupt').click(); await pg.wait_for_timeout(400); t = await pg.locator('.dvwoche').inner_text(); await shot('start2'); check('Jetzt ist die Lektion dran', 'Nächste Lektion' in t and 'Baut auf' in t, t)
        # Wiederholung
        await pg.get_by_text('Etwas anderes', exact=True).click(); await pg.locator('.dvwahlliste button', has_text='Wiederholen').click(); await pg.locator('.dvaufgabe').wait_for(); gr = set(); n = 0
        for _ in range(30):
            if await pg.locator('.dvende').count(): break
            if await pg.locator('.dvlauf .dvweil').count(): gr.add(await pg.locator('.dvlauf .dvweil').inner_text())
            if n == 2: await shot('wdh')
            await pg.evaluate(LOESE); await pg.locator('.dvurteil').wait_for(timeout=60000); await haupt.click(); await pg.wait_for_timeout(80); n += 1
        check('Wiederholung: 13 Aufgaben, jede mit Grund', n == 13 and len(gr) >= 6, [n, list(gr)]); print('   ', *sorted(gr)[:8], sep='\n      '); await pg.locator('.dvfuss .dvhaupt').click(); await pg.wait_for_timeout(300)
        # Vier Stufen
        await pg.locator('.dvtk', has_text='Themenkarte').click(); await pg.wait_for_timeout(400); t = await pg.locator('.dlg').inner_text(); await shot('karte'); check('Themenkarte zeigt die vier Stufen', all(x in t for x in ('Wissen', 'Verständnis', 'Anwendung', 'Meisterschaft', 'kommt noch')), t[:400]); await pg.locator('.tkbereich button', has_text='Schleifen').first.click(); await pg.wait_for_timeout(400); t = await pg.locator('.dlg').last.inner_text(); await shot('thema'); check('Thema: Nachweise und was fehlt', ('von 4' in t or 'keine Stufe' in t) and 'ein eigenes Programm ohne Hilfe' in t, t); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        await pg.locator('.dvtk', has_text='Mein Wissen').click(); await pg.locator('.wsseite').wait_for(); t = await pg.locator('.wsseite').inner_text(); check('Mein Wissen: Gedächtnis ehrlich erklärt', 'feste Tabelle' in t and 'fehlen noch' in t, t[-600:]); await pg.locator('.wsseite section', has_text='Gedächtnis').scroll_into_view_if_needed(); await shot('gedaechtnis')
        await pg.locator('.wsseite section > .wsbereich').first.click(); await pg.wait_for_timeout(300); await pg.locator('.dlg .wsbereich', has_text='Schleifen').click(); await pg.wait_for_timeout(400); t = await pg.locator('.dlg').last.inner_text(); await shot('akte'); check('Akte: Stufen, Gedächtnis, Zusammenhang', all(x in t for x in ('3 Anwendung', 'Heute noch zu etwa', 'Baut auf', 'Gebraucht für')), t); await pg.get_by_text('Dieses Thema üben').click(); await pg.locator('.dvaufgabe').wait_for(); check('Thema üben startet', True); await pg.wait_for_timeout(600); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(300); await pg.evaluate('scrollTo(0,0)'); await shot('handy'); check('Handy: nichts ragt heraus', await pg.evaluate('document.documentElement.scrollWidth <= 390')); await pg.evaluate("document.documentElement.dataset.theme = 'dark'"); await pg.locator('.dvtk', has_text='Themenkarte').click(); await pg.wait_for_timeout(400); await shot('karte-dunkel'); await pg.locator('.tkbereich button', has_text='Schleifen').first.click(); await pg.wait_for_timeout(400); await shot('thema-dunkel')
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
