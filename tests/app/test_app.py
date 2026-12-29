# Tests der Lern-App im Browser (Chromium). Start: python3 tests/app/test_app.py
# Startet selbst einen lokalen Server; Anfragen nach außen werden blockiert, nichts geht an echte Server.
import asyncio, functools, http.server, json, os, threading
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_port}/'
ok = fail = 0
def check(name, cond, info=''):
    global ok, fail
    if cond: ok += 1; print('  ok   ', name)
    else: fail += 1; print('  FEHLT', name, info)

DB_TEST = '''async () => {
  const db = await import('./js/db.js');
  const s = await db.addSubject({ name: 'Mathe <b>x</b>', color: '#336699' });
  const b = await db.addBook({ subjectId: s.id, title: 'Heft', kind: 'notebook' });
  const p = await db.addBlankPage({ bookId: b.id, paper: 'grid' });
  await db.saveInk(p.id, [{ tool: 'text', text: 'Hallo', x: 1, y: 1 }]);
  await db.putItems('meta', { id: 'vplancfg', url: 'https://vertretung.test.workers.dev', key: 'GEHEIM-123456789' });
  localStorage.setItem('vplanDraft', '{"key":"GEHEIM-123456789"}');
  const out = await db.exportAll(), txt = JSON.stringify(out);
  const r = { leak: txt.includes('GEHEIM'), pages: out.pages.length };
  const n = async () => (await db.listSubjects()).length;
  const vorher = await n();
  for (const [k, kaputt] of [['ohneId', { app: 'lernapp', pages: [], subjects: [{ id: 'a', name: 'neu' }, { name: 'ohne id' }] }],
    ['base64', { app: 'lernapp', subjects: [{ id: 'z', name: 'z' }], pages: [{ id: 'q' }], images: { q: '%%%' } }],
    ['fremd', { app: 'x', pages: [] }]]) {
    try { await db.importAll(kaputt); r[k] = false; } catch (e) { r[k] = (await n()) === vorher; }
  }
  await db.importAll(JSON.parse(txt));
  r.schluesselBleibt = (await db.getMeta('vplancfg')).key === 'GEHEIM-123456789';
  await db.deleteSubject(s.id);
  r.geloescht = (await n()) === 0 && (await db.listAllPages()).length === 0;
  await db.importAll(JSON.parse(txt));
  r.wieder = (await n()) === 1 && (await db.getInk(p.id))[0].text === 'Hallo';
  return r;
}'''

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch()
        for name, (w, h) in {'iPad': (1366, 1024), 'iPad hoch': (1024, 1366), 'Handy': (375, 740), 'PC': (1920, 1080)}.items():
            print(name)
            c = await br.new_context(viewport={'width': w, 'height': h}, has_touch=name != 'PC', service_workers='block', accept_downloads=True)
            await c.route(lambda u: not u.startswith(URL), lambda r: r.abort())
            pg = await c.new_page(); await pg.add_init_script("try { localStorage.setItem('checkin', JSON.stringify({ on: false })); } catch (e) { /* leere Seite */ }"); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.goto(URL); await pg.wait_for_timeout(2000)
            check('Einführung beim ersten Start', await pg.get_by_text('Überspringen').count() == 1)
            await pg.get_by_text('Überspringen').click(); await pg.wait_for_timeout(400)
            await pg.reload(); await pg.wait_for_timeout(1500)
            check('Einführung nur einmal', await pg.get_by_text('Überspringen').count() == 0)
            async def nav(k):
                if k == 'settings' and w < 700: await pg.locator('button[title="Einstellungen"]:visible, button[aria-label="Einstellungen"]:visible').first.click()
                else: await pg.locator(f'#nav .navb[data-k="{k}"]').click()
                await pg.wait_for_timeout(600)
            for k in ['faecher', 'planer', 'werkzeuge', 'spiele', 'heute', 'settings']:
                await nav(k)
                over = await pg.evaluate('document.documentElement.scrollWidth - innerWidth')
                check(f'Bereich {k} ohne Querscrollen', over <= 2, over)
            for titel in ['Einführung', 'Testliste', 'Datenschutz', 'Nutzungsbedingungen', 'Impressum und Kontakt', 'Feedback geben']:
                await pg.locator('.setrow', has_text=titel).first.click(); await pg.wait_for_timeout(300)
                d = pg.locator('.dlg')
                box = await d.bounding_box()
                check(f'Fenster „{titel}“ passt', await d.count() == 1 and box['width'] <= w and box['x'] >= 0)
                if titel != 'Feedback geben':
                    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            await pg.get_by_role('button', name='Feedback teilen').click(); await pg.wait_for_timeout(300)
            check('Leeres Feedback wird abgelehnt', await pg.locator('.dlg').count() == 1)
            await pg.locator('.dlg textarea').first.fill('Testproblem')
            await pg.evaluate('navigator.share = undefined')
            try:
                async with pg.expect_download(timeout=5000) as dl:
                    await pg.get_by_role('button', name='Feedback teilen').click()
                text = open(await (await dl.value).path(), encoding='utf-8').read()
                check('Feedback-Datei enthält Text und Gerät', 'Testproblem' in text and 'Gerät/Browser' in text)
            except Exception as e:
                check('Feedback-Datei', False, str(e)[:150])
            if name == 'iPad':
                await pg.reload(); await pg.wait_for_timeout(1500)
                r = await pg.evaluate(DB_TEST)
                for k, label in [('ohneId', 'Kaputte Sicherung (ohne ID) ändert nichts'), ('base64', 'Kaputtes Bild ändert nichts'), ('fremd', 'Fremde Datei abgelehnt'), ('schluesselBleibt', 'Schulportal-Schlüssel bleibt beim Laden'), ('geloescht', 'Fach löschen'), ('wieder', 'Wiederherstellen aus Sicherung')]:
                    check(label, r[k] is True, r)
                check('Sicherung enthält keinen Schlüssel', r['leak'] is False)
                await pg.reload(); await pg.wait_for_timeout(1500); await nav('faecher')
                check('Daten nach Neuladen da, Name wird nicht als HTML gelesen', await pg.get_by_text('Mathe <b>x</b>').count() > 0)
                welt = await pg.evaluate("async () => { const o = await import('./js/online.js'); return [o.inWorld(), await o.uploadScore(true)]; }")
                check('Ohne Ja keine Weltrangliste', welt == [False, False], welt)
            check('keine Programmfehler', not errs, errs[:4])
            await c.close()
        await br.close()
    print(f'\n{ok} ok, {fail} fehlgeschlagen'); srv.shutdown()
    raise SystemExit(1 if fail else 0)
asyncio.run(main())
