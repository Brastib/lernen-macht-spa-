# Aufgaben-Fabrik in der App: Neue Aufgabe, Blind Coding, Rückwärts, Begründen, Hilfe ausblenden · python3 tests/dev/test_fabrik.py · Bilder /tmp/fb-*.png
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
# Alles bis Kapitel 25 gelernt. for, list, split und klasse haben Stufe 3
SEED = '''async () => { const db = await import('./js/db.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), st = S.neuerStand(), h = S.tagVon(new Date()), alt = S.plusTage(h, -30), e = []; st.ziel = { tage: 7, min: 30 }; for (let i = 0; i < 25; i++) S.ueberspringen(st, k, i, alt); for (const x of Object.values(st.k)) { x.s = 3; x.f = S.plusTage(h, 9); } for (const l of S.alleLektionen(k)) if (st.lek[l.id]) for (const q of l.q) st.q[q.id] = [1, 0, S.plusTage(h, -20), 1];
  const m = (d) => Math.floor(Date.now() / 60000) - d * 1440; for (const l of ['for', 'list', 'split', 'klasse']) for (const [d, a, n] of [[40, 'luecke', 0], [39, 'luecke', 1], [39, 'ausgabe', 0], [38, 'fehler', 0], [38, 'wenn', 0], [38, 'code', 0], [25, 'code', 1]]) e.push([m(d), l, a, 1, 1, 0, 20, null, 'l', null, `${l}.${a}${n}`]);
  await db.putItems('meta', { id: 'devschule', stand: st }); await db.putItems('meta', { id: 'devprotokoll', p: { v: 3, alt: {}, e } }); }'''
META = "async (id) => (await (await import('./js/db.js')).getMeta(id))"
KONTRAST = '''(() => { const L = (c) => { const v = c.match(/[\\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, bg = (e) => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor, a = c.match(/[\\d.]+/g); if (a.length < 4 || +a[3] > .5) return c; } return 'rgb(255,255,255)'; };
  return [...document.querySelectorAll('.dvpaar code, .dvpaar b, .dvwenig span, .dvopt span, .dvopt small, .dvwarumf h3, .dvwarumf p, .dvtest b, .dvtest small, .dvknobel small, .dvfuss p, .dvfuss b')].filter((e) => e.offsetParent).map((e) => { const h = L(bg(e)), t = L(getComputedStyle(e).color); return [(Math.max(h, t) + .05) / (Math.min(h, t) + .05), e.className || e.tagName, e.textContent.slice(0, 30)]; }).filter((x) => x[0] < 4.5); })()'''
TEIL = "() => { const q = document.querySelector('.dvlauf').teil().q; return JSON.parse(JSON.stringify(q)); }"
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1024, 'height': 1366}, has_touch=True); pg = await c.new_page(); errs = []; pg.set_default_timeout(20000)
        await pg.add_init_script(SICHER); pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/fb-{n}.png'); haupt = pg.locator('.dvhaupt'); fuss = pg.locator('.dvfuss'); st = lambda: pg.evaluate(META, 'devschule'); prot = lambda: pg.evaluate(META, 'devprotokoll')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click()
        async def auf(): await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvwoche').wait_for(); await pg.wait_for_timeout(300)
        async def los(name): await pg.locator('.dvknobel', has_text=name).click(); await pg.locator('.dvlauf').wait_for(timeout=90000); await pg.wait_for_timeout(200)
        async def tipp(code): await pg.locator('.dvedit').fill(code); await haupt.click()
        async def ergebnis(): await pg.wait_for_function("() => document.querySelector('.dvurteil') || (document.querySelector('.dvtests .dvtest') && !document.querySelector('.dvhaupt').disabled)", timeout=90000); await pg.wait_for_timeout(100); return await pg.locator('.dvtests').inner_text()
        async def fertig(): await pg.locator('.dvende').wait_for(); await pg.locator('.dvfuss .dvhaupt').click(); await pg.wait_for_timeout(500)
        await pg.evaluate(SEED); await auf(); t = await pg.locator('.dv').inner_text(); check('Startseite: vier Wege in der Aufgaben-Fabrik', all(x in t for x in ('Aufgaben-Fabrik', 'Neue Aufgabe', 'Blind Coding', 'Rückwärts', 'Begründen')) and 'Bauarten' in t, t); await pg.locator('h2.section', has_text='Aufgaben-Fabrik').scroll_into_view_if_needed(); await shot('start')
        # Neue Aufgabe
        await los('Neue Aufgabe'); q = await pg.evaluate(TEIL); await shot('neu'); t = await pg.locator('.dvaufgabe').inner_text(); check('Neue Aufgabe: Auftrag, Beispiel, leerer Editor, Tipp da', q['art'] == 'kombi' and await pg.locator('.dvedit').input_value() == '' and 'Eingabe zum Beispiel' in t and await pg.locator('.dvaufgabe').get_by_text('Tipp', exact=True).is_visible(), t)
        await pg.get_by_text('Aufgabe unklar?').click(); await pg.locator('.dlg').wait_for(); await pg.wait_for_timeout(300); await shot('unklar'); await pg.get_by_text('Weg damit').click(); await pg.wait_for_timeout(500); q2 = await pg.evaluate(TEIL); s = (await st())['stand']; check('„Aufgabe unklar?“ tauscht sofort und merkt sich die Bauart', q2['id'] != q['id'] and q['bauart'] in s['unklar'] and q2['bauart'] != q['bauart'], [q['bauart'], s.get('unklar')])
        n0 = len((await prot())['p']['e']); check('Die unklare Aufgabe zählt nicht', n0 == 28, n0)
        await tipp(q2['l']); await pg.locator('.dvurteil').wait_for(timeout=90000); t = await pg.locator('.dvtests').inner_text(); await shot('neu-geloest'); check('Alle Tests laufen im echten Compiler, mit Namen', t.count('passt') == len(q2['t']) and 'nur ein einziger Eintrag' in t, t); await haupt.click(); t = await pg.locator('.dvende').inner_text(); await shot('neu-ende'); check('Schluss sagt, was es beweist', 'gelöst' in t and 'kanntest du nicht' in t, t); await fertig()
        e = (await prot())['p']['e'][n0:]; check('Nachweis für alle Themen der Aufgabe', sorted(x[1] for x in e) == sorted(q2['leks']) and all(x[2] == 'kombi' and x[3] == 1 for x in e), [q2['leks'], e]); s = (await st())['stand']; check('Bauart gemerkt', q2['bauart'] in s['fab'], s['fab'])
        # Blind Coding
        await los('Blind Coding'); q = await pg.evaluate(TEIL); await shot('blind'); t = await pg.locator('.dvlauf').inner_text(); check('Blind: kein Tipp, kein Thema, Hinweis auf geheime Tests', 'geheimen Eingaben' in t and 'Wiederholung' not in t and not await pg.locator('.dvaufgabe').get_by_text('Tipp', exact=True).is_visible() and await pg.locator('.dvedit').input_value() == '', t)
        aus = json.dumps(q['t'][0]['aus'], ensure_ascii=False); await tipp(f'Console.WriteLine({aus});'); t = await ergebnis(); await shot('blind-falsch'); geheim = q['t'][1 if q['t'][1]['aus'] != q['t'][0]['aus'] else next(i for i, x in enumerate(q['t']) if x['aus'] != q['t'][0]['aus'])]; check('Nur das Beispiel nachgebaut: Geheimer Test merkt es und verrät die Eingabe nicht', 'Geheimer Test: ' + geheim['name'] in t and 'Soll' not in t and 'Eingabe:' not in t, t)
        await pg.get_by_text('Test zeigen').click(); t = await pg.locator('.dvtests').inner_text(); check('Auf Wunsch wird der Test gezeigt', 'Soll' in t and 'Eingabe:' in t, t); await shot('blind-gezeigt'); await tipp(q['l']); await pg.locator('.dvurteil').wait_for(timeout=90000); await haupt.click(); await fertig(); e = (await prot())['p']['e'][-1]; check('Gezeigter Test zählt als Hilfe', e[2] == 'blind' and e[5] == 1 and e[3] == 1, e); s = (await st())['stand']; check('Blind-Auftrag gemerkt', q['id'] in s['vs'] or q['id'].startswith('fab.'), [q['id'], list(s['vs'])])
        # Rückwärts
        await los('Rückwärts'); q = await pg.evaluate(TEIL); await shot('rueck'); t = await pg.locator('.dvaufgabe').inner_text(); check('Rückwärts: Beispiele ja, Regel nein', await pg.locator('.dvpaar:not(.kopf)').count() == q['sicht'] and q['regel'] not in t, t)
        faelle = ''.join(f'if (alles == {json.dumps(chr(10).join(x["ein"]), ensure_ascii=False)}) {{ Console.WriteLine({json.dumps(x["aus"], ensure_ascii=False)}); return; }}\n' for x in q['t'][:q['sicht']]); await tipp('var z = new List<string>();\nstring s;\nwhile ((s = Console.ReadLine()) != null && z.Count < %d) z.Add(s);\nstring alles = string.Join("\\n", z);\n%sConsole.WriteLine("?");' % (max(len(x['ein']) for x in q['t']), faelle)); t = await ergebnis(); await shot('rueck-falsch')
        check('Beispiele auswendig reichen nicht: ein neues Beispiel kommt dazu', 'neuen Beispiel' in t and await pg.locator('.dvpaar.neu').count() == 1, t); await pg.get_by_text('Hilfe dazuholen').click(); check('„Hilfe dazuholen“ zeigt den Tipp', await pg.locator('.dvhinweis').count() == 1); await tipp(q['l']); await pg.locator('.dvurteil').wait_for(timeout=90000); t = await fuss.inner_text(); await shot('rueck-geloest'); check('Danach steht die Regel da', 'Die Regel:' in t, t); await haupt.click(); await fertig()
        # Begründen
        await los('Begründen'); q = await pg.evaluate(TEIL); await shot('grund-1'); g = lambda x: x.replace('`', '').replace('**', ''); knopf = lambda x: type('K', (), {'click': staticmethod(lambda: pg.evaluate("(x) => { const g = (s) => s.replace(/`|\\*\\*/g, '').replace(/\\s+/g, ' ').trim(); [...document.querySelectorAll('.dvaufgabe .dvopt')].find((b) => g(b.firstChild.textContent) === g(x))?.click() ?? (() => { if (![...document.querySelectorAll('.dvaufgabe .dvopt')].some((b) => g(b.firstChild.textContent) === g(x))) throw new Error('fehlt: ' + x + ' in ' + document.querySelector('.dvaufgabe').innerText); })(); }", x))}); arten = set()
        check('Erst entscheiden: Prüfen geht noch nicht', await haupt.is_disabled() and await pg.locator('.dvwarumf').count() == 0); await knopf(q['o'][1]).click(); await pg.locator('.dvaufgabe .btn.primary').click(); await pg.wait_for_timeout(200); await shot('grund-2'); t = await pg.locator('.dvaufgabe').inner_text(); check('Falsche Wahl: Grund steht sofort da, Prüfen erst nach der Begründung', ('Nicht die beste Wahl' in t or 'Richtig wäre' in t) and await haupt.is_disabled(), t)
        if q['a'] == 'begruenden':
            for x in q['g']:
                if x[0] == 0: await knopf(x[1]).click()
        else:
            for i in (0, 1): await pg.locator('.dvwarumf').nth(i + 1).locator('.dvopt').nth(q['gruende'].index(q['u'][1 - i])).click()
        await haupt.click(); await pg.locator('.dvurteil').wait_for(); await shot('grund-3'); t = await fuss.inner_text(); check('Auflösung mit Begründung', 'Noch nicht' in t and len(t) > 60, t); await haupt.click(); await pg.wait_for_timeout(200)
        while not await pg.locator('.dvende').count(): arten.add((await pg.evaluate(TEIL))['a']); check('Begründung gelöst', await pg.evaluate(LOESE) == 'begruenden'); await pg.locator('.dvurteil').wait_for(); check('… und als richtig erkannt', 'gut' in await fuss.get_attribute('class'), await pg.locator('.dvlauf').inner_text()); await haupt.click(); await pg.wait_for_timeout(200)
        await fertig(); e = [x for x in (await prot())['p']['e'] if x[2] == 'begruenden']; check('Begründungen im Protokoll, falsche als falsch', len(e) == 4 and e[0][3] == 0, e)
        # Jede Begründung einmal richtig und einmal mit falscher Wahl durchspielen
        r = await pg.evaluate("""async () => { const A = await import('./js/dev/aufgaben.js'), F = await import('./js/dev/fabrik.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), FB = await (await fetch('./js/dev/fabrik.json')).json(), st = S.neuerStand(), f = [], da = new Set(); let n = 0; k.kapitel.forEach((_, i) => S.ueberspringen(st, k, i, '2026-12-01'));
          const g = (s) => s.replace(/`|\\*\\*/g, '').trim(), kn = (box, t) => { const b = [...box.querySelectorAll('.dvopt')].find((x) => g(x.firstChild.textContent) === g(t)); if (!b) throw new Error('Knopf fehlt: ' + t); b.click(); };
          for (const l of S.alleLektionen(k)) for (const q of F.begruendungen(st, k, FB.wahl, l.id)) { if (da.has(q.id)) continue; da.add(q.id); for (const w of [0, 1]) try { let frei = false; const a = A.aufgabe(q, { bereit: (b) => { frei = b; } }); document.body.append(a.el); kn(a.el, q.o[w]); a.el.querySelector('.btn.primary').click(); const zu = !frei; if (q.a === 'begruenden') q.g.filter((x) => x[0]).forEach((x) => kn(a.el.querySelector('.dvwarumf').parentElement, x[1])); else [...a.el.querySelectorAll('.dvwarumf')].slice(1).forEach((b, i) => kn(b, q.u[i])); const r = a.pruefen(); a.sperren(r.ok); if (!zu || !frei || r.ok !== (w === 0)) f.push([q.id, w, zu, frei, r]); a.el.remove(); n++; } catch (e) { f.push([q.id, w, String(e)]); } } return [n, f]; }"""); check(f'{r[0]} Durchgänge: jede Begründung lösbar, falsche Wahl nie richtig', r[0] > 500 and not r[1], r[1][:5])
        # Ausgearbeitete Entscheidung, falsch und richtig begründet
        q = {'a': ''}
        for _ in range(12):
            await los('Begründen'); q = await pg.evaluate(TEIL)
            if q['a'] == 'begruenden': break
            await pg.locator('.dvlauf .icbtn').first.click(); await pg.wait_for_timeout(300)
        check('Ausgearbeitete Entscheidung kommt dran', q['a'] == 'begruenden', q['a']); await knopf(q['o'][2]).click(); await pg.locator('.dvaufgabe .btn.primary').click(); await pg.wait_for_timeout(200); await shot('wahl-2'); await knopf(next(x[1] for x in q['g'] if x[0])).click(); await knopf(next(x[1] for x in q['g'] if not x[0])).click(); await haupt.click(); await pg.locator('.dvurteil').wait_for(); await shot('wahl-3'); t = await pg.locator('.dvaufgabe').inner_text(); check('Bei den schwachen Gründen steht, warum sie nicht tragen', all(g(x[2]) in t for x in q['g'] if not x[0]), t); await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.evaluate("() => { document.documentElement.dataset.theme = 'dark'; }"); await pg.wait_for_timeout(200); await shot('d-wahl'); k = await pg.evaluate(KONTRAST); check('Entscheidung auf dem Handy dunkel lesbar', not k, k[:4]); await pg.set_viewport_size({'width': 1024, 'height': 1366}); await pg.evaluate("() => { document.documentElement.dataset.theme = 'light'; }"); await pg.locator('.dvlauf .icbtn').first.click(); await pg.wait_for_timeout(300)
        if await pg.get_by_text('Aufhören', exact=True).count(): await pg.get_by_text('Aufhören', exact=True).click(); await pg.wait_for_timeout(300)
        # Hilfe ausblenden: for hat Stufe 3
        await pg.evaluate("() => { const b = [...document.querySelectorAll('.dvcommits button')].find((x) => x.textContent.includes('for-Schleife') || x.textContent.startsWith('Zählen mit for')); (b || [...document.querySelectorAll('.dvcommits button')].find((x) => /\\bfor\\b/.test(x.textContent))).click(); }"); await pg.locator('.dlg').wait_for(); await pg.locator('.dlg').get_by_text('Selbst programmieren').click(); await pg.locator('.dvlauf').wait_for(); await pg.wait_for_timeout(300); q = await pg.evaluate(TEIL); t = await pg.locator('.dvaufgabe').inner_text(); await shot('wenig'); check('Stufe 3: weniger Hilfe, mit Begründung', q.get('hilfeAb') == 2 and 'Weniger Hilfe' in t and 'Lösung ansehen' not in t and not await pg.locator('.dvaufgabe').get_by_text('Tipp', exact=True).is_visible(), [q.get('hilfeAb'), t])
        if q.get('start'): await pg.get_by_text('Hilfe dazuholen').click(); check('Hilfe dazuholen bringt den Startcode zurück', (await pg.locator('.dvedit').input_value()).strip() == q['start'].strip())
        for n in range(4): await pg.locator('.dvedit').fill(f'Console.WriteLine("falsch {n}");'); await haupt.click(); await ergebnis()
        check('Nach vier Versuchen gibt es die Lösung', await pg.get_by_text('Lösung ansehen').is_visible()); await pg.locator('.dvlauf .icbtn').first.click(); await pg.wait_for_timeout(300)
        if await pg.get_by_text('Aufhören', exact=True).count(): await pg.get_by_text('Aufhören', exact=True).click()
        await pg.wait_for_timeout(400)
        # Themenkarte: Stufe 4
        await pg.locator('.dvtk', has_text='Mein Wissen').click(); await pg.wait_for_timeout(500); await shot('wissen'); check('Mein Wissen öffnet ohne Fehler', not errs, errs); await pg.evaluate("() => { [...document.querySelectorAll('.wslauf .icbtn, .dvlauf .icbtn')][0]?.click(); }"); await pg.wait_for_timeout(400)
        # Handy und dunkel
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(200)
        for dunkel in (False, True):
            await pg.evaluate("(d) => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }", dunkel); w = 'd' if dunkel else 'h'; f = []
            for name, kurz in (('Neue Aufgabe', 'neu'), ('Blind Coding', 'blind'), ('Rückwärts', 'rueck'), ('Begründen', 'grund')):
                await los(name); await shot(f'{w}-{kurz}')
                if kurz == 'grund': q = await pg.evaluate(TEIL); await knopf(q['o'][0]).click(); await pg.locator('.dvaufgabe .btn.primary').click(); await pg.wait_for_timeout(200); await shot(f'{w}-grund-2')
                k = await pg.evaluate(KONTRAST); f += [[kurz, x] for x in k]
                if await pg.evaluate("() => document.querySelector('.dvrbody').scrollWidth > innerWidth + 1"): f.append([kurz, 'zu breit'])
                await pg.locator('.dvlauf .icbtn').first.click(); await pg.wait_for_timeout(300)
                if await pg.get_by_text('Aufhören', exact=True).count(): await pg.get_by_text('Aufhören', exact=True).click(); await pg.wait_for_timeout(300)
            check(f'Handy {"dunkel" if dunkel else "hell"}: alles lesbar, nichts zu breit', not f, f[:6])
        check('Keine Fehler in der Konsole', not errs, errs); await br.close()
asyncio.run(main()); print(f'{ok} ok, {fail} Fehler'); sys.exit(1 if fail else 0)
