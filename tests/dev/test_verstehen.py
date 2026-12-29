# Verstehen in der App: Was wäre wenn, Speicherbild, Warum-Kette, Duell, Aus dem Kopf, Erklär deinen Code · python3 tests/dev/test_verstehen.py · Bilder /tmp/vs-*.png
import asyncio, functools, http.server, json, os, sys, threading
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
CODE = 'int summe = 0;\nfor (int i = 1; i <= 4; i++)\n{\n    summe += i;\n}\nConsole.WriteLine(summe);'
# Alles bis Kapitel 25 gelernt, alle Aufgaben vor 10 Tagen einmal richtig, eine eigene Lösung
SEED = '''async (code) => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), st = S.neuerStand(), h = S.tagVon(new Date()), alt = S.plusTage(h, -10); st.ziel = { tage: 7, min: 30 }; for (let i = 0; i < 25; i++) S.ueberspringen(st, k, i, alt); for (const x of Object.values(st.k)) { x.s = 3; x.f = S.plusTage(h, 9); } for (const l of S.alleLektionen(k)) if (st.lek[l.id]) for (const q of l.q) st.q[q.id] = [1, 0, alt, 1]; await db.putItems('meta', { id: 'devschule', stand: st }); await db.putItems('meta', { id: 'devprotokoll', p: { v: 3, alt: {}, e: [[Math.floor(Date.now() / 60000), 'for', 'wahl', 1, 1, 0, 5, null, 'l', null, 'for.1']] } }); await db.putItems('meta', { id: 'devloesungen', code: { 'for.3x': '', [S.alleLektionen(k).find((l) => l.id === 'for').q.find((q) => q.a === 'code').id]: code } }); }'''
META = "async (id) => (await (await import('./js/db.js')).getMeta(id))"
KONTRAST = '''(() => { const L = (c) => { const v = c.match(/[\\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, bg = (e) => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor, a = c.match(/[\\d.]+/g); if (a.length < 4 || +a[3] > .5) return c; } return 'rgb(255,255,255)'; };
  return [...document.querySelectorAll('.spzeile, .spobjekt small, .sprahmen > small, .dvfall p, .dvfall button, .dvfall small, .dvopt span, .dvhaken span, .dvz.neuz span, .dvz.wegz span')].filter((e) => e.offsetParent && !e.closest('.tot')).map((e) => { const h = L(bg(e)), t = L(getComputedStyle(e).color); return [(Math.max(h, t) + .05) / (Math.min(h, t) + .05), e.className || e.tagName, e.textContent.slice(0, 20)]; }).filter((x) => x[0] < 4.5); })()'''
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1366}, has_touch=True); pg = await c.new_page(); errs = []; pg.set_default_timeout(20000)
        await pg.add_init_script(SICHER); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/vs-{n}.png'); haupt = pg.locator('.dvhaupt'); fuss = pg.locator('.dvfuss'); st = lambda: pg.evaluate(META, 'devschule')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click()
        async def auf(): await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); await pg.wait_for_timeout(300)
        async def los(name): await pg.locator('.dvknobel', has_text=name).click(); await pg.locator('.dvlauf').wait_for(timeout=90000); await pg.wait_for_timeout(200)
        async def fertig(): await pg.locator('.dvende').wait_for(); await pg.locator('.dvfuss .dvhaupt').click(); await pg.wait_for_timeout(500)
        async def durch(n=20):
            arten = []
            while not await pg.locator('.dvende').count() and n:
                n -= 1; arten.append(await pg.evaluate(LOESE)); await pg.locator('.dvurteil').wait_for(timeout=90000); await haupt.click(); await pg.wait_for_timeout(200)
            return arten
        await pg.evaluate(SEED, CODE); await auf(); t = await pg.locator('.dv').inner_text(); check('Startseite: sechs Wege zum Verstehen', all(x in t for x in ('Wirklich verstehen', 'Was wäre, wenn?', 'Speicherbild', 'Warum-Kette', 'Begriffs-Duell', 'Aus dem Kopf', 'Erklär deinen Code')), t); await pg.locator('h2.section', has_text='Wirklich verstehen').scroll_into_view_if_needed(); await shot('start')
        # Was wäre, wenn?
        await los('Was wäre, wenn?'); falsch = await pg.evaluate("async () => { const k = await (await fetch('./js/dev/kurs.json')).json(), z = [...document.querySelectorAll('.dvaufgabe .dvcode .dvz')], n = z.find((x) => x.classList.contains('neuz')).lastChild.textContent; const m = k.kapitel.flatMap((x) => x.l).flatMap((l) => l.q).flatMap((q) => q.wn || []).find((x) => x[1] === n); return m[3]; }")
        check('Eingabefeld erst bei „Etwas anderes“, geändertes Stück markiert', not await pg.locator('.dvwenn .dvein').is_visible() and await pg.locator('.neuz mark, .wegz mark').count() >= 1)
        await shot('wenn'); await pg.locator(f'.dvwenn [data-w={"c" if falsch != "c" else "g"}]').click(); await haupt.click(); await pg.locator('.dvurteil').wait_for(); t = await fuss.inner_text(); await shot('wenn-falsch'); check('Falsch vorhergesagt: richtige Wirkung und Grund', 'Noch nicht' in t and ('Heraus kommt' in t or 'Richtig ist' in t) and len(t) > 60, t)
        await pg.get_by_text('Selbst ausprobieren').click(); await pg.locator('.dlg .dvbeispiel').wait_for(); check('Die geänderte Fassung lässt sich öffnen', await pg.locator('.dlg').get_by_text('Selbst ändern').count() == 1); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await haupt.click(); await pg.wait_for_timeout(200); a = await durch(); check('Runde mit Vorhersagen durchgespielt', a.count('wenn') == 5 and set(a) == {'wenn'}, a); await fertig()
        # Speicherbild
        await los('Speicherbild'); await shot('bild-1'); fr = await pg.evaluate("async () => { const U = await import('./js/dev/verstehen.js'), V = await (await fetch('./js/dev/verstehen.json')).json(), c = [...document.querySelectorAll('.dvaufgabe .dvcode .dvz > span')].map((e) => e.textContent).join('\\n'); return U.bildFragen(V.bild.find((d) => d.c === c).p); }")
        for i, f in enumerate(fr):
            if f['k'] == 'wert': await pg.locator('.dvbfrage .dvein').fill('77' if i == 0 else f['x']); await pg.locator('.dvbfrage .btn').click()
            elif i == 0: await pg.locator(f'.dvbfrage .dvopt:not([data-w="{f["x"]}"])').first.click()
            else: await pg.locator(f'.dvbfrage [data-w="{f["x"]}"]').first.click()
            await pg.wait_for_timeout(120); t = await pg.locator('.dvsinfo').inner_text()
            if i == 0: await shot('bild-falsch'); check('Falsch: richtige Antwort steht sofort da', 'Nicht ganz. Richtig ist' in t, t)
            else: check(f'Speicherfrage {i + 1} von {len(fr)}', 'Genau' in t, [f, t])
            if i == len(fr) - 1: await shot('bild-2')
            await pg.locator('.dvbfrage .btn').click(); await pg.wait_for_timeout(120)
        await pg.locator('.dvurteil').wait_for(); await haupt.click(); await pg.wait_for_timeout(200); check('Ein Fehler: kommt am Ende nochmal', await pg.locator('.dvart em', has_text='Nochmal').count() == 1); a = await durch(); check('Speicherbild gelöst', a == ['bild'], a); await fertig()
        # Pfeile treffen ihr Ziel
        r = await pg.evaluate('''async () => { const B = await import('./js/dev/speicher.js'), V = await (await fetch('./js/dev/verstehen.json')).json(), f = [], box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:720px;z-index:99'; document.body.append(box); let n = 0;
          for (const breite of [720, 350]) { box.style.width = breite + 'px'; for (const d of V.bild) for (const s of d.p) { const el = B.speicherbild(s[3]); box.replaceChildren(el); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const zeiger = el.querySelectorAll('.sppfeil').length, linien = el.querySelectorAll('.linie').length; n += linien; if (zeiger !== linien) f.push([d.id, breite, zeiger, linien]); if (el.scrollWidth > breite + 1) f.push([d.id, breite, 'zu breit', el.scrollWidth]); } } box.remove(); return [n, f]; }'''); check(f'{r[0]} Pfeile gezeichnet, keiner fehlt, nichts ragt heraus (breit und schmal)', r[0] > 200 and not r[1], r[1][:5])
        # Warum-Kette
        await auf(); await los('Warum-Kette'); await shot('warum'); t = await pg.locator('.dvart').first.inner_text(); check('Kette zeigt, wo man steht', 'Frage 1 von' in t, t); kid = await pg.evaluate("async () => { const V = await (await fetch('./js/dev/verstehen.json')).json(), t = document.querySelector('.dvart').textContent; return V.warum.find((d) => t.includes(d.t)); }")
        erste = next(n for n, q in enumerate(kid['q']) if q['a'] == 'wahl')
        for n, q in enumerate(kid['q']):
            if q['a'] == 'wahl': await pg.locator('.dvopt').filter(has_text=q['o'][1 if n == erste else 0].replace('`', '')).first.click()
            else: await pg.locator('.dvein').fill(q['x'])
            await haupt.click(); await pg.locator('.dvurteil').wait_for(); t = await fuss.inner_text()
            if n == erste: await shot('warum-falsch'); check('Falsche Antwort bekommt ihren Grund', 'Deine Antwort passt nicht' in t, t)
            await haupt.click(); await pg.wait_for_timeout(150)
        check('Falsches kommt vor dem Schluss nochmal', await pg.locator('.dvart em', has_text='Nochmal').count() == 1); await pg.evaluate(LOESE); await pg.locator('.dvurteil').wait_for(); await haupt.click(); await pg.wait_for_timeout(150)
        await pg.locator('.dvworte').wait_for(); check('Zum Schluss in eigenen Worten, Vergleichen erst mit Text', await haupt.is_disabled()); await pg.locator('.dvworte').fill('Weil beide Zahlen ganze Zahlen sind und der Rest wegfällt.'); await haupt.click(); await pg.locator('.dvhaken').first.click(); await shot('worte'); check('Checkliste mit drei Punkten', await pg.locator('.dvhaken').count() == 3); await haupt.click(); await pg.wait_for_timeout(200); await fertig(); s = (await st())['stand']; check('Kette gemerkt, eigene Worte gespeichert', f"warum.{kid['id']}" in s['vs'] and s['worte'][kid['id']][1].startswith('Weil beide'), [s.get('vs'), s.get('worte')])
        # Begriffs-Duell
        await los('Begriffs-Duell'); await shot('duell'); check('Prüfen erst, wenn alles zugeordnet ist', await haupt.is_disabled()); d = await pg.evaluate("async () => { const V = await (await fetch('./js/dev/verstehen.json')).json(), t = document.querySelector('.dvfall p').textContent; return V.duell.find((d) => d.f.some((x) => x[1].replace(/`/g, '') === t)); }"); f = {x[1].replace('`', ''): x[0] for x in d['f']}; reihen = await pg.locator('.dvfall').all()
        for i, r in enumerate(reihen): s0 = f[await r.locator('p').inner_text()]; await r.locator(f'[data-s={"ab".replace(s0, "") if i == 0 else s0}]').click()
        await haupt.click(); await pg.locator('.dvurteil').wait_for(); t = await fuss.inner_text(); await shot('duell-falsch'); check('5 von 6 und der Grund beim falschen', '5 von 6' in t and await pg.locator('.dvfall small').count() == 1, t); await haupt.click(); await pg.wait_for_timeout(200); a = await durch(); check('Danach ein Programm mit der richtigen Wahl', 'code' in a, a); await fertig()
        # Aus dem Kopf
        await los('Aus dem Kopf'); await shot('kopf'); check('Kein Tipp und keine Lösung', await pg.locator('.dvaufgabe').get_by_text('Tipp', exact=True).count() == 0); f = (await pg.locator('.dvfrage p').first.inner_text()); r = await pg.evaluate("async (f) => { const U = await import('./js/dev/verstehen.js'), k = await (await fetch('./js/dev/kurs.json')).json(), g = (s) => s.replace(/[^\\p{L}\\p{N}]/gu, ''), q = k.kapitel.flatMap((x) => x.l).flatMap((l) => l.q).find((q) => q.a === 'code' && g(q.f.split('\\n')[0]) === g(f)); return [document.querySelector('.dvedit').value.trim(), U.kopfStart(q)]; }", f); check('Im Editor steht nur, was der Auftrag nicht sagt', r[1] is not None and r[0] == r[1].strip(), r)
        await pg.evaluate("async (f) => { const k = await (await fetch('./js/dev/kurs.json')).json(), g = (s) => s.replace(/[^\\p{L}\\p{N}]/gu, ''), q = k.kapitel.flatMap((x) => x.l).flatMap((l) => l.q).find((q) => q.a === 'code' && g(q.f.split('\\n')[0]) === g(f)), e = document.querySelector('.dvedit'); e.value = q.l; e.dispatchEvent(new Event('input')); }", f); await haupt.click(); await pg.locator('.dvurteil').wait_for(timeout=90000); await haupt.click(); t = await pg.locator('.dvende').inner_text(); check('Aus dem Kopf gelöst', 'geschafft' in t, t); await fertig()
        # Erklär deinen Code
        await los('Erklär deinen Code'); await shot('mein-karte'); check('Zeigt das eigene Programm', 'summe += i;' in await pg.locator('.dvkarte').inner_text()); await haupt.click(); lauf = {'summe': [0, 1, 3, 6, 10]}; n = 0
        while not await pg.locator('.dvende').count() and n < 6:
            n += 1; t = await pg.locator('.dvfrage').inner_text(); await shot(f'mein-{n}')
            if 'Wie oft' in t: z = int(t.split('Zeile ')[1].split()[0]); w = {2: '5', 4: '4'}.get(z, '1'); alle = [w] if z == 4 else ['1']
            if 'Welche Zeile' in t: z = int(t.split('Zeile ')[1].split()[0]); ziel = await pg.evaluate("async ([c, z, t]) => { const L = await import('./js/csharp.js'), r = await L.laborCsharp('Schritte', c); const k = /zum ersten/.test(t) ? 1 : +(/zum (\\d+)\\. Mal/.exec(t)?.[1] || 1); let n = 0; for (let i = 0; i < r.schritte.length; i++) if (r.schritte[i][0] === z && ++n === k) return r.schritte[i + 1][0]; }", [CODE, z, t]); await pg.locator('.dvaufgabe .dvz').nth(ziel - 1).click()
            else:
                w = await pg.evaluate("async ([c, t]) => { const L = await import('./js/csharp.js'), r = await L.laborCsharp('Schritte', c), z = +/Zeile (\\d+)/.exec(t)[1]; if (/Wie oft/.test(t)) return String(r.schritte.filter((s) => s[0] === z).length); const k = /zum ersten/.test(t) ? 1 : +(/zum (\\d+)\\. Mal/.exec(t)?.[1] || 1), v = /Was steht danach in (\\w+)/.exec(t)[1]; let n = 0; for (let i = 0; i < r.schritte.length; i++) if (r.schritte[i][0] === z && ++n === k) return r.schritte[i + 1][1].find((x) => x[0] === v)[1]; }", [CODE, t]); await pg.locator('.dvein').fill(w)
            await haupt.click(); await pg.locator('.dvurteil').wait_for(); check(f'Frage {n} zum eigenen Code stimmt: {t.strip()[:60]}', 'gut' in await fuss.get_attribute('class'), [t, await fuss.inner_text()]); await haupt.click(); await pg.wait_for_timeout(200)
        check('Mindestens zwei Fragen', n >= 2, n); await fertig()
        p = (await pg.evaluate(META, 'devprotokoll'))['p']['e']; arten = {e[2] for e in p}; check('Alles steht im Protokoll und zählt zum Verstehen', {'wenn', 'bild', 'zuordnen', 'mein'} <= arten, arten)
        # Schritt-Ansicht mit Speicherbild für eigenen Code
        await pg.locator('.dvknobel', has_text='Labor').click(); await pg.locator('.lblabor .dvedit').fill('var a = new List<int> { 1 };\nvar b = a;\nb.Add(2);\nConsole.WriteLine(a.Count);'); await pg.locator('.lblabor .btn.primary').first.click(); await pg.locator('.dvum').wait_for(timeout=90000); await pg.locator('.dvum').get_by_text('Speicherbild').click()
        for _ in range(3): await pg.locator('.dvsknopf .btn.primary').click(); await pg.wait_for_timeout(100)
        await pg.locator('.spbild').scroll_into_view_if_needed(); await shot('labor'); check('Labor: Speicherbild vom eigenen Programm, beide zeigen auf ein Objekt', await pg.locator('.spobjekt').count() == 1 and await pg.locator('.sprahmen .sppfeil').count() == 2 and await pg.locator('.linie').count() == 2); await pg.locator('.lblabor .icbtn').first.click(); await pg.wait_for_timeout(300)
        # Handy und dunkel
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(200)
        for dunkel in (False, True):
            await pg.evaluate("(d) => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }", dunkel); n = 'dunkel' if dunkel else 'handy'
            for name, bild in (('Speicherbild', 'bild'), ('Begriffs-Duell', 'duell'), ('Was wäre, wenn?', 'wenn')):
                await los(name)
                if bild == 'bild':
                    for _ in range(2):
                        if await pg.locator('.dvbfrage .dvein').count(): await pg.locator('.dvbfrage .dvein').fill('1'); await pg.locator('.dvbfrage .btn').click()
                        else: await pg.locator('.dvbfrage .dvopt').first.click()
                        await pg.wait_for_timeout(100); await pg.locator('.dvbfrage .btn').click(); await pg.wait_for_timeout(100)
                k = await pg.evaluate(KONTRAST); check(f'{n}, {name}: alles lesbar (Kontrast ab 4,5)', not k, k[:4]); check(f'{n}, {name}: nichts ragt heraus', await pg.evaluate("document.querySelector('.dvrbody').scrollWidth <= 390 && ![...document.querySelectorAll('.umbruch')].some((e) => e.scrollWidth > e.clientWidth + 1)"))
                if bild == 'bild': await pg.locator('.spbild').scroll_into_view_if_needed()
                await shot(f'{n}-{bild}'); await pg.locator('.dvrkopf .icbtn').click(); await pg.wait_for_timeout(300)
                if await pg.locator('.dlg').count(): await pg.locator('.dlg .btn', has_text='Aufhören').click(); await pg.wait_for_timeout(300)
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
