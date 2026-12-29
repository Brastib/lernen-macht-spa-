# Fehler-DNA in der App: Gründe, Nachfrage, Trainingspfad, Kontrolle, Flüchtigkeit · python3 tests/dev/test_dna.py · Bilder /tmp/dn-*.png
import asyncio, functools, http.server, json, os, sys, threading
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from loeser import LOESE, SICHER
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
D = {d['id']: d for d in json.load(open(ROOT + '/js/dev/denkfehler.json', encoding='utf8'))}; Q = {q['id']: q for k in json.load(open(ROOT + '/js/dev/kurs.json', encoding='utf8'))['kapitel'] for l in k['l'] for q in l['q']}
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-600:])
SEED = '''async (dna) => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), st = S.neuerStand(), h = S.tagVon(new Date()); st.ziel = { tage: 7, min: 30 }; for (let i = 0; i < 12; i++) S.ueberspringen(st, k, i, h); for (const x of Object.values(st.k)) { x.s = 3; x.f = S.plusTage(h, 9); } st.dna = dna; await db.putItems('meta', { id: 'devschule', stand: st }); await db.putItems('meta', { id: 'devprotokoll', p: { v: 2, alt: {}, e: [[Math.floor(Date.now() / 60000), 'for', 'wahl', 1, 1, 0, 5, null, 'l', null, 'for.1']] } }); }'''
KONTRAST = """(() => { const L = (c) => { const v = c.match(/[\\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }; return [...document.querySelectorAll('.dvinnen .dvfalle, .dvinnen .dvbild')].map((b) => { const h = L(getComputedStyle(b).backgroundColor), t = L(getComputedStyle(b.querySelector('p')).color); return (Math.max(h, t) + .05) / (Math.min(h, t) + .05); }); })()"""
META = "async (id) => (await (await import('./js/db.js')).getMeta(id))"
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1366}, has_touch=True); pg = await c.new_page(); errs = []; pg.set_default_timeout(20000)
        await pg.add_init_script(SICHER); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/dn-{n}.png'); haupt = pg.locator('.dvhaupt'); st = lambda: pg.evaluate(META, 'devschule')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click()
        async def auf(dna=None):
            if dna is not None: await pg.evaluate(SEED, dna)
            await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); await pg.wait_for_timeout(400)
        async def tipp(d, falsch):   # beantwortet eine Denkfehler-Aufgabe richtig oder genau mit dem Denkfehler
            code = await pg.evaluate("[...document.querySelectorAll('.dvaufgabe .dvz > span')].map((e) => (e.textContent === ' ' ? '' : e.textContent)).join('\\n')")
            q = next(q for f in D[d]['q'] for q in f if ''.join(q['c'].split()) == ''.join(code.split())); await pg.locator('.dvein').fill(q['f'] if falsch else q['x']); await haupt.click(); return q
        h = await pg.evaluate("(async () => (await import('./js/dev/stand.js')).tagVon(new Date()))()"); gestern = await pg.evaluate("(async () => { const S = await import('./js/dev/stand.js'); return S.plusTage(S.tagVon(new Date()), -5); })()")
        # Nachfrage
        await auf({'kopie': {'z': 'frage', 's': [[h, 1.5, 'x']], 't': h}}); t = await pg.locator('.dvwoche').inner_text(); await shot('start'); check('Startseite bietet die Nachfrage an, ohne etwas zu verraten', 'Drei kleine Fragen' in t and 'kopiert' not in t, t)
        await pg.locator('.dvweiter').click()
        for i in range(3):
            await pg.locator('.dvaufgabe').wait_for(); await tipp('kopie', i < 2); await pg.locator('.dvurteil').wait_for(); t = await pg.locator('.dvfuss').inner_text(); check(f'Frage {i + 1}: keine Auflösung', 'Gemerkt' in t and 'Richtig ist' not in t, t)
            if i == 0: await shot('frage')
            await haupt.click(); await pg.wait_for_timeout(100)
        t = await pg.locator('.dvende').inner_text(); await shot('gefunden'); check('Denkfehler wird benannt, mit Auflösung', D['kopie']['t'] in t and t.count('Deine Antwort') == 2, t); s = (await st())['stand']; check('Bestätigt mit 2 Belegen', s['dna']['kopie']['z'] == 'ja' and len(s['dna']['kopie']['bel']) == 2, s['dna'])
        # Schritt 1
        await pg.get_by_text('Denkfehler auflösen', exact=True).click(); await pg.locator('.dvkarte').wait_for(); t = await pg.locator('.dvinnen').inner_text(); await shot('verstehen'); check('Erst die Vorstellung, dann wie es ist', 'So denkt man leicht' in t and 'So ist es wirklich' in t, t); await haupt.click(); await pg.wait_for_timeout(200); t = await pg.locator('.dvinnen').inner_text(); await pg.locator('.dvlauf').get_by_text('Schritt für Schritt').first.click(); await pg.wait_for_timeout(300); await shot('beispiel'); check('Dein eigenes Beispiel mit deiner Antwort', 'Du hattest hier' in t, t); await haupt.click()
        for i in range(8):
            if await pg.locator('.dvende').count(): break
            await pg.locator('.dvaufgabe').wait_for(); await tipp('kopie', i == 0); await pg.locator('.dvurteil').wait_for(); t = await pg.locator('.dvfuss').inner_text()
            if i == 0: await shot('wieder'); check('Training sagt, wenn er wieder da ist', 'Da war er wieder' in t, t)
            await haupt.click(); await pg.wait_for_timeout(150)
        s = (await st())['stand']; check('Schritt 1 geschafft, Schritt 2 erst morgen', s['dna']['kopie']['p'] == 1, s['dna']); await pg.locator('.dvfuss .dvhaupt').click(); await pg.wait_for_timeout(400); check('Heute drängt nichts mehr', 'Denkfehler' not in await pg.locator('.dvwoche').inner_text())
        # Mein Wissen
        await pg.locator('.dvtk', has_text='Mein Wissen').click(); await pg.locator('.wsseite').wait_for(); await pg.locator('.wsseite section', has_text='Fehler-DNA').scroll_into_view_if_needed(); await shot('dna'); check('Karte: Pfeil und Punkte stehen neben dem Text', await pg.evaluate("(() => { const [t, p, i] = [...document.querySelector('.wsdenk').children].map((e) => e.getBoundingClientRect()); return p.left >= t.right && i.left >= p.right && p.width > p.height; })()")); t = await pg.locator('.wsseite').inner_text(); check('Mein Wissen zeigt den Denkfehler mit Schritt', D['kopie']['t'] in t and 'Schritt 2 von 3' in t, t[:600]); await pg.locator('.wsdenk').click(); await pg.wait_for_timeout(400); t = await pg.locator('.dlg').inner_text(); await shot('akte'); check('Symptom, Fehlerart, Denkfehler', all(x in t for x in ('Symptom', 'Fehlerart', 'So ist es wirklich')), t); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.locator('.wsseite .dvrkopf .icbtn').click(); await pg.wait_for_timeout(300)
        # Schritt 2 und 3
        e = s['dna']['kopie']; e['t'] = gestern; await auf({'kopie': e}); check('Schritt 2 ist dran', 'Schritt 2 von 3' in await pg.locator('.dvwoche').inner_text()); await pg.locator('.dvweiter').click(); await pg.locator('.dvkarte').wait_for(); await haupt.click(); await pg.wait_for_timeout(200); arten = []
        while not await pg.locator('.dvende').count():
            arten.append(await pg.evaluate(LOESE)); await pg.locator('.dvurteil').wait_for(timeout=60000); await haupt.click(); await pg.wait_for_timeout(200)
        s = (await st())['stand']; check('Mit eigenem Code angewendet', 'code' in arten and s['dna']['kopie']['p'] == 2, [arten, s['dna']['kopie']]); await pg.locator('.dvfuss .dvhaupt').click()
        e = s['dna']['kopie']; e['t'] = gestern; await auf({'kopie': e}); await pg.locator('.dvweiter').click()
        for i in range(3): await pg.locator('.dvaufgabe').wait_for(); await tipp('kopie', False); await pg.locator('.dvurteil').wait_for(); await haupt.click(); await pg.wait_for_timeout(100)
        t = await pg.locator('.dvende').inner_text(); await shot('weg'); s = (await st())['stand']; check('Kontrolle bestanden: überwunden', 'überwunden' in t and s['dna']['kopie']['z'] == 'weg', [t[:200], s['dna']]); await pg.locator('.dvfuss .dvhaupt').click(); await pg.wait_for_timeout(300)
        # Gründe zu falschen Antworten und Flüchtigkeit direkt an den Aufgaben
        r = await pg.evaluate('''async () => { const A = await import('./js/dev/aufgaben.js'), k = await (await fetch('./js/dev/kurs.json')).json(), D = await (await fetch('./js/dev/denkfehler.json')).json(), N = await import('./js/dev/dna.js'), box = document.createElement('div'), s = []; document.body.append(box); let n = 0;
          for (const q of k.kapitel.flatMap((x) => x.l).flatMap((l) => l.q)) { if (q.a === 'wahl') { for (let i = 1; i < q.o.length; i++) { const F = A.aufgabe(q); box.replaceChildren(F.el); const rein = (t) => t.replace(/`|\\*\\*/g, '').trim(); [...box.querySelectorAll('.dvopt')].find((b) => b.textContent.trim() === rein(q.o[i])).click(); const e = F.pruefen(); n++; if (e.ok || e.grund !== q.u[i - 1]) s.push([q.id, i, e]); } }
            if (q.g) for (const g of q.g) { const F = A.aufgabe(q); box.replaceChildren(F.el); box.querySelector('.dvein').value = g[0]; const e = F.pruefen(); n++; if (e.ok || !e.wenn) s.push([q.id, g, e]); } }
          for (const d of D) for (const f of [0, 1, 2]) for (const q of N.aufgaben(d, f)) for (const falsch of [true, false]) { const F = A.aufgabe(q); box.replaceChildren(F.el); box.querySelector('.dvein').value = falsch ? q.falle : q.x; const e = F.pruefen(); n++; if (e.ok === falsch || !!e.falle !== falsch) s.push([q.id, falsch, e]); }
          box.remove(); return [n, s]; }'''); check(f'{r[0]} falsche und richtige Antworten: Grund und Denkfehler stimmen', not r[1], r[1][:5])
        await pg.evaluate("document.querySelectorAll('.dvkap').forEach((d) => (d.open = true)); document.querySelectorAll('.dvbasis').forEach((d) => (d.open = true))"); await pg.locator('.dvcommits li.done button', has_text='while').first.click(); await pg.get_by_text('Selbst programmieren', exact=True).click(); await pg.locator('.dvedit').wait_for()
        q = next(q for q in Q.values() if q['id'].startswith('while.') and q['a'] == 'code'); await pg.locator('.dvedit').fill(q['l'].replace(';', '', 1)); await haupt.click(); await pg.locator('.dvtest.schlecht').first.wait_for(timeout=60000); await pg.locator('.dvedit').fill(q['l']); await haupt.click(); await pg.locator('.dvurteil').wait_for(timeout=60000); t = await pg.locator('.dvfuss').inner_text(); await shot('fluechtig'); s = (await st())['stand']; check('Schnell selbst gefunden: Flüchtigkeit, keine Schwäche', s.get('fl') == 1 and 'zeichen' not in s['w'] and 'sofort selbst gefunden' in t, [s.get('fl'), s['w'], t[:200]]); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        if await pg.locator('.dlg').count(): await pg.locator('.dlg .btn', has_text='Aufhören').click(); await pg.wait_for_timeout(300)
        # Handy und dunkel
        await auf({'kopie': {**e, 'p': 0, 't': gestern}, 'grenze': {'z': 'weg', 's': [], 't': h}}); await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(300); await shot('handy'); await pg.locator('.dvtk', has_text='Mein Wissen').click(); await pg.locator('.wsseite').wait_for(); await pg.locator('.wsseite section', has_text='Fehler-DNA').scroll_into_view_if_needed(); await shot('dna-handy'); check('Handy: nichts ragt heraus', await pg.evaluate("document.querySelector('.wsseite .dvrbody').scrollWidth <= 390")); await pg.locator('.wsseite .dvrkopf .icbtn').click(); await pg.wait_for_timeout(300); await pg.evaluate("document.documentElement.dataset.theme = 'dark'"); await pg.locator('.dvweiter').click(); await pg.locator('.dvkarte').wait_for(); await shot('verstehen-dunkel'); k = await pg.evaluate(KONTRAST); check('Dunkel: alle Kästen lesbar (Kontrast ab 4,5)', len(k) >= 3 and min(k) >= 4.5, k)
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
