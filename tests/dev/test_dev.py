# Test der Dev-Schule im Browser (Chromium): python3 tests/dev/test_dev.py · Bilder in /tmp/dv-*.png
import asyncio, functools, http.server, json, os, threading
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_port}/'
K = json.load(open(ROOT + '/js/dev/kurs.json', encoding='utf8')); Q = {q['id']: q for k in K['kapitel'] for l in k['l'] for q in l['q']}
DQ = [{**q, 'a': 'ausgabe', 'f': 'Was gibt das Programm genau aus?', 'id': f"denk.{d['id']}.{i}"} for d in json.load(open(ROOT + '/js/dev/denkfehler.json', encoding='utf8')) for i, f in enumerate(d['q']) for q in f]   # eingestreute Denkfehler-Aufgaben
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-700:])
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from loeser import KNOBEL
bilder = {}; knobel = []
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1366}, has_touch=True); pg = await c.new_page(); await pg.add_init_script(__import__('loeser').SICHER); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        shot = lambda n: pg.screenshot(path=f'/tmp/dv-{n}.png')
        await pg.goto(URL); await pg.wait_for_timeout(2000); await pg.get_by_text('Überspringen').click()
        await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.get_by_text('Dev-Schule').first.click()
        await pg.get_by_text('Was kannst du schon?').wait_for(); await shot('start')
        await pg.locator('.dvstart .dvweiter').click(); await pg.locator('.dvlauf').wait_for(); await pg.wait_for_timeout(300); await shot('karte')
        haupt = pg.locator('.dvhaupt')
        async def frage_id():   # welche Aufgabe steht gerade da?
            f = (await pg.locator('.dvfrage').inner_text()).strip(); cs = (await pg.locator('.dvaufgabe').inner_text())
            return f, cs
        async def loese(falsch=False):
            if not falsch and (neu := await pg.evaluate(KNOBEL)): knobel.append(neu); await pg.locator('.dvurteil').wait_for(timeout=60000); return neu, {'id': neu}, 'gut' in (await pg.locator('.dvfuss').get_attribute('class'))
            art = await pg.locator('.dvart span').first.inner_text(); f = (await pg.locator('.dvfrage').inner_text()).strip()
            alle = await pg.evaluate("async () => (await import('./js/dev/aufgaben.js')).TITEL"); a = [k for k, v in alle.items() if v == art][0]
            glatt = lambda s: ''.join(ch for ch in s if ch.isalnum())
            code = await pg.evaluate("() => [...document.querySelectorAll('.dvaufgabe .dvcode .dvz > span, .dvaufgabe .dvfrei')].map(e => e.textContent).join('')")
            kand = [q for q in [*Q.values(), *DQ] if q['a'] == a and glatt(q['f'].replace('`', '').replace('*', '')) == glatt(f)]
            if a in ('ausgabe', 'fehler'): kand = [q for q in kand if glatt(q['c']) == glatt(code)] or kand
            if a == 'luecke': kand = [q for q in kand if glatt(code).startswith(glatt(q['c'][0])) and glatt(code).endswith(glatt(q['c'][1]))] or kand
            q = kand[0]
            if a not in bilder: bilder[a] = 1; await shot('art-' + a)
            if a == 'wahl':
                t = q['o'][1 if falsch else 0].replace('`', '').replace('**', '')
                for b in await pg.locator('.dvopt').all():
                    if (await b.inner_text()).strip() == t: await b.click(); break
            elif a == 'ausgabe': await pg.locator('.dvein').fill('quatsch' if falsch else q['x'])
            elif a == 'luecke':
                if await pg.locator('.dvlochein').count(): await pg.locator('.dvlochein').fill('quatsch' if falsch else q['x'][0])
                else: await pg.locator(f'.dvchip[data-t={json.dumps(q["d"][0] if falsch else q["x"][0])}]').click()
            elif a == 'ordnen':
                for z in (q['c'][::-1] if falsch else q['c']): await pg.locator('.dvquelle .dvzeile').filter(has_text=z).first.click()
            elif a == 'fehler': await pg.locator('.dvz').nth((q['x'] + 1) % 3 if falsch else q['x']).click()
            else: await pg.locator('.dvedit').fill(q['s'] if falsch else q['l'])
            await haupt.click()
            if a == 'code':
                if falsch: await pg.locator('.dvtest.schlecht').first.wait_for(timeout=60000); await shot('code-falsch'); return a, q, False
            await pg.locator('.dvurteil').wait_for(timeout=60000)
            return a, q, 'gut' in (await pg.locator('.dvfuss').get_attribute('class'))
        # Erklärung: Ausgabe, Schritte, selbst ändern
        await haupt.click(); await pg.locator('.dvlauf').get_by_text('Ausgabe', exact=True).first.click(); check('Beispiel zeigt Ausgabe', 'Hallo Welt!' in await pg.locator('.dvbunten').inner_text())
        await pg.locator('.dvlauf').get_by_text('Schritt für Schritt').first.click(); await pg.locator('.dvsknopf .primary').click(); check('Schritt-Ansicht', 'Ausgegeben: Hallo Welt!' in await pg.locator('.dvsinfo').inner_text(), await pg.locator('.dvsinfo').inner_text())
        await haupt.click(); n = 0; falschmal = 0
        while await pg.locator('.dvende').count() == 0 and n < 25:
            n += 1; erst = n == 2; a, q, gut = await loese(falsch=erst)
            if erst: check('Falsche Antwort wird erkannt', not gut); await shot('falsch')
            elif not gut and a == 'code': pass
            elif not gut: check('Richtige Antwort zählt: ' + q['id'], False)
            await haupt.click(); await pg.wait_for_timeout(120)
        check('Lektion 1 durchgespielt, Falsches kam nochmal', n == 7 + len(knobel) and len(knobel) == 1, [n, knobel]); await shot('ende')
        await pg.locator('.dvhaupt').click(); await pg.wait_for_timeout(500); await shot('home')
        lab = await pg.locator('.dvzielz .dvpunkte').first.get_attribute('aria-label'); check('1 neuer Schritt', lab.startswith('1 von'), lab)
        # Gespeichert?
        await pg.reload(); await pg.wait_for_timeout(1500); await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(500); t = await pg.locator('#view').inner_text(); check('Kachel zeigt Stand', 'Wochenziel' in t, t[:300])
        await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); check('Stand bleibt nach Neuladen', f"1 von {len({q.rsplit('.', 1)[0] for q in Q})}" in await pg.locator('body').inner_text())
        check('In der Sicherung', await pg.evaluate("async () => JSON.stringify(await (await import('./js/db.js')).exportAll()).includes('devschule')"))
        # Alle Lösungen in der echten App-Umgebung (WebAssembly)
        r = await pg.evaluate('''async () => { const A = await import('./js/dev/aufgaben.js'), k = await (await fetch('./js/dev/kurs.json')).json(), schlecht = []; let n = 0;
          for (const l of k.kapitel.flatMap((x) => x.l)) for (const q of l.q) if (q.a === 'code') for (const t of q.t) { n++; const r = await A.laufen(q.l, t.ein, null, null, 8000); if (!r.ok || r.aus.replace(/\\n+$/, '') !== t.aus) schlecht.push([q.id, r.aus.slice(0, 80), r.fehler.slice(0, 1), t.aus.slice(0, 80)]); }
          return [n, schlecht]; }''')
        check(f'Alle {r[0]} Tests der Programmier-Aufgaben laufen in der App', not r[1], r[1])
        r = await pg.evaluate('''async () => { const A = await import('./js/dev/aufgaben.js'), k = await (await fetch('./js/dev/kurs.json')).json(), schlecht = []; let n = 0;
          for (const l of k.kapitel.flatMap((x) => x.l)) for (const c of l.k.flat()) if (c[0] === 'c' && c[2] != null && !/ReadLine|Random.Shared/.test(c[1])) { n++; const r = await A.laufen(c[1], [], null, null, 8000); if (!r.ok || r.aus !== c[2]) schlecht.push([l.id, r.aus.slice(0, 80), r.fehler.slice(0, 1), c[2].slice(0, 80)]); }
          return [n, schlecht]; }''')
        check(f'Alle {r[0]} Beispiele laufen in der App', not r[1], r[1])
        # Jede Aufgabe einmal: richtig wird richtig gewertet, falsch wird falsch gewertet (ohne Klicken durch alle Lektionen)
        r = await pg.evaluate('''async () => { const A = await import('./js/dev/aufgaben.js'), k = await (await fetch('./js/dev/kurs.json')).json(), schlecht = []; let n = 0; const box = document.createElement('div'); document.body.append(box);
          for (const q of k.kapitel.flatMap((x) => x.l).flatMap((l) => l.q)) { if (q.a === 'code') continue;
            for (const hilfe of [true, false]) for (const gut of [true, false]) { n++; const F = A.aufgabe(q, { hilfe }); box.replaceChildren(F.el); const kl = (s, f) => [...box.querySelectorAll(s)].find(f)?.click(), tx = (e) => e.textContent.trim(), rein = (s) => s.replace(/`|\\*\\*/g, '').trim();
              if (q.a === 'wahl') kl('.dvopt', (b) => tx(b) === rein(q.o[gut ? 0 : 1])); if (q.a === 'fehler') box.querySelectorAll('.dvz')[gut ? q.x : (q.x ? 0 : 1)].click();
              if (q.a === 'ausgabe') { const f = box.querySelector('.dvein'); f.value = gut ? q.x : q.x + '9'; }
              if (q.a === 'luecke') { const f = box.querySelector('.dvlochein'); if (f) f.value = gut ? q.x[0] : q.d[0]; else kl('.dvchip', (b) => b.dataset.t === (gut ? q.x[0] : q.d[0])); }
              if (q.a === 'ordnen') for (const z of gut ? q.c : q.c.slice().reverse()) kl('.dvquelle .dvzeile', (b) => b.dataset.t === z);
              let e; try { e = F.pruefen().ok; F.sperren(e); } catch (x) { e = String(x); } if (e !== gut) schlecht.push([q.id, hilfe, gut, e]); } }
          box.remove(); return [n, schlecht]; }''')
        check(f'{r[0]} Antworten richtig bewertet', not r[1], r[1][:8])
        r = await pg.evaluate('''async () => { const A = await import('./js/dev/aufgaben.js'), e = A.editor(''); document.body.append(e.el); for (const c of ['„', 'a', '“', ';', 'i', '—']) { e.ta.setRangeText(c, e.ta.value.length, e.ta.value.length, 'end'); e.ta.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: c })); } const v = e.ta.value; e.el.remove(); return v; }''')
        check('iPad-Anführungszeichen werden zu Code-Zeichen', r == '"a";i--', r)
        # Kapitel 1 bis 3 als erledigt setzen, dann Test, Wiederholung, Werkstatt, neue Woche
        await pg.evaluate('''async () => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(); const m = await db.getMeta('devschule'), st = m.stand, h = S.tagVon(new Date());
          S.ueberspringen(st, k, 0, h); S.ueberspringen(st, k, 1, h); for (const l of k.kapitel[2].l) { st.lek[l.id] = h; if (l.id[1] !== '-') st.k[l.id] = { s: 1, f: h }; } for (const x of Object.values(st.k)) x.f = h; st.plan.id = S.plusTage(S.montag(h), -7); st.plan.ziele.forEach((z) => { z.ist = z.soll; }); await db.putItems('meta', m); }''')
        await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(400); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); await pg.wait_for_timeout(300); await shot('home2')
        g = await pg.locator('.dvwoche').inner_text(); check('Neue Woche ist neu geplant', 'wiederholen' in g.lower(), g); print('   ', g.replace('\n', ' | ')[:420])
        async def durch(maxn=40):
            m = 0
            while await pg.locator('.dvende').count() == 0 and m < maxn:
                m += 1
                if await pg.locator('.dvaufgabe').count():
                    a, q, gut = await loese()
                    if not gut: check('richtig gewertet ' + q['id'], False)
                await haupt.click(); await pg.wait_for_timeout(80)
            return m
        await pg.locator('.dvzielz', has_text='iederholen').first.click(); await pg.wait_for_timeout(200); m = await durch(); check('Wiederholung durchgespielt', 12 <= m <= 15, m); await pg.locator('.dvhaupt').click()
        await pg.locator('.dvcommits li.test.jetzt button').click(); await durch(); t = await pg.locator('.dvende').inner_text(); check('Kapitel-Test bestanden', 'Kapitel 3 geschafft' in t, t); await pg.locator('.dvhaupt').click()
        await pg.evaluate("window.__x = 1"); w = pg.locator('.dvzielz', has_text='Werkstatt')
        if await w.count(): await w.click(); a, q, g2 = await loese(falsch=True); check('Falsches Programm: Fehler wird erklärt', a == 'code'); a, q, gut = await loese(); check('Werkstatt: Lösung läuft', gut); await haupt.click(); await pg.locator('.dvhaupt').click()
        await pg.get_by_text('Merkzettel').click(); await pg.wait_for_timeout(300); await shot('merk'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        if await pg.locator('.dlgscrim').count(): await pg.locator('.dlgscrim .dlghead button').first.click()
        # Handy und dunkel
        await pg.set_viewport_size({'width': 390, 'height': 780}); await pg.wait_for_timeout(200); await shot('handy-home')
        b = await pg.evaluate("document.documentElement.scrollWidth"); check('Handy: nichts ragt heraus', b <= 390, b)
        await pg.evaluate("document.documentElement.dataset.theme = 'dark'"); await pg.evaluate("document.querySelector('.dvkap').open = true"); await pg.get_by_text('Was ist ein Programm?').click(); await pg.get_by_text('Nochmal erklären').click(); await pg.locator('.dvhaupt').click(); await pg.locator('.dvlauf').get_by_text('Schritt für Schritt').first.click(); await pg.locator('.dvsknopf .primary').click(); await shot('handy-dunkel')
        check('Handy-Runde: nichts ragt heraus', await pg.evaluate("document.querySelector('.dvinnen').scrollWidth <= 390"))
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
