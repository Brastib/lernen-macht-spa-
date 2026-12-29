# Test der Knobel-Aufgaben, Bosse und Extra-Lektionen: python3 tests/dev/test_varianten.py · Bilder /tmp/va-*.png
import asyncio, functools, http.server, os, threading
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-900:])
VOR = "const V = await import('./js/dev/varianten.js'), A = await import('./js/dev/aufgaben.js'), X = await import('./js/dev/fehler.js'), K = await import('./js/dev/boss.js'), S = await import('./js/dev/stand.js'), k = await (await fetch('./js/dev/kurs.json')).json(), glatt = (s) => s.split('\\n').map((z) => z.trimEnd()).join('\\n').replace(/\\n+$/, '');"
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); pg = await c.new_page(); await pg.add_init_script(__import__('loeser').SICHER); errs = []; pg.set_default_timeout(15000)
        pg.on('pageerror', lambda e: (errs.append(str(e)[:300]), print('  SEITE', str(e)[:300]))); shot = lambda n: pg.screenshot(path=f'/tmp/va-{n}.png')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click()
        r = await pg.evaluate("async () => {" + VOR + '''const s = [], n = { detektiv: 0, puzzle: 0, werte: 0, neu: 0 }; let i = 0;
          const besteht = async (code, t) => { for (const x of t) { const r = await A.laufen(code, x.ein, null, null, 6000); if (!r.ok || glatt(r.aus) !== glatt(x.aus)) return false; } return true; };
          for (const l of k.kapitel.flatMap((x) => x.l)) for (const q of l.q) for (const typ of V.TYPEN) { const v = V.variante(q, { typ }); if (!v) continue; n[typ]++;
            if (/undefined/.test(v.f + v.e + (v.erkl || '') + (v.soll || ''))) s.push([v.id, 'Text', v.erkl]);
            if (typ === 'werte') { if (V.fragen(v.p).length < 3) s.push([v.id, 'zu kurz']); continue; } if (i++ % 4) continue;   // jede vierte mit dem Compiler im Browser
            if (typ === 'detektiv') { if (await besteht(v.s, v.t)) s.push([v.id, 'Fehler wirkt nicht', v.s]); if (!(await besteht(v.l, v.t))) s.push([v.id, 'Lösung falsch']); }
            else if (!(await besteht(v.c.join('\\n'), v.t))) s.push([v.id, 'Puzzle falsch', v.c]); }
          for (const a of ['schleife', 'variable', 'bedingung']) for (let j = 0; j < 12; j++) { const v = V.neueWerte(a, V.wuerfel()); n.neu++; if (!(await besteht(v.c, [{ ein: [], aus: v.x }]))) s.push([a, 'Ausgabe', v.c, v.x]); if (V.fragen(v.p).length < 3) s.push([a, 'kurz']); }
          return [n, s]; }''')
        check(f'Varianten stimmen: {r[0]}', not r[1] and r[0]['detektiv'] > 150 and r[0]['puzzle'] > 90, r[1][:4])
        r = await pg.evaluate("async () => {" + VOR + '''const s = [], alle = new Set(S.alleLektionen(k).map((l) => l.id)); for (let n = 0; n < k.kapitel.length; n++) { const st = S.neuerStand(); alle.forEach((i) => (st.lek[i] = '2026-12-01')); const a = K.aufgaben(st, k, n, ['schleife', 'zeichen']); const da = new Set(k.kapitel[n].l.map((l) => l.id)); if (a.length < 9 || a.some((x) => !da.has(x.id)) || a.reduce((b, x) => b + K.schaden(x.q), 0) < 14) s.push([n + 1, a.length, a.reduce((b, x) => b + K.schaden(x.q), 0), a.filter((x) => !da.has(x.id)).map((x) => x.id)]); }
          const st = S.neuerStand(); const arten = {}; for (const a of Object.keys(X.ARTEN)) { const w = new Set(); for (let i = 0; i < 60; i++) { const g = X.gezielt(st, k, a, alle, new Set()); if (!g) { s.push([a, 'nichts']); break; } if (g.q.w[0] !== a && !g.q.w.includes(a)) s.push([a, g.q.id, g.q.w]); w.add(g.q.a); } arten[a] = [...w]; } return [s, arten, K.BOSSE.length]; }''')
        check('Jeder Boss hat genug passende Aufgaben', not [x for x in r[0] if isinstance(x[0], int)] and r[2] == 32, r[0]); check('Gezieltes Üben trifft immer die Schwäche', not [x for x in r[0] if isinstance(x[0], str)], r[0][:5]); check('… und wechselt die Aufgaben-Art', len(r[1]['schleife']) >= 4 and len(r[1]['bedingung']) >= 4, r[1])
        # In der App: Kapitel 1 bis 5 gelernt, Schleifen haken
        await pg.evaluate("async () => {" + VOR + '''const db = await import('./js/db.js'), st = S.neuerStand(), h = S.tagVon(new Date()); st.ziel = { tage: 3, min: 20 }; for (let n = 0; n < 5; n++) { k.kapitel[n].l.forEach((l) => { st.lek[l.id] = h; if (!S.istProjekt(l.id)) st.k[l.id] = { s: 2, f: S.plusTage(h, 5) }; }); if (n < 4) st.test[n] = h; } st.w = { schleife: [5, h] }; S.wocheNeu(st, k, h); await db.putItems('meta', { id: 'devschule', stand: st, updated: Date.now() }); }''')
        await pg.locator('#nav .navb[data-k="faecher"]').click(); await pg.wait_for_timeout(300); await pg.get_by_text('Dev-Schule').first.click(); await pg.locator('.dvspass').wait_for(); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/va-start.png', full_page=True)
        check('Extra-Lektion steht auf dem Weg und ist als Nächstes dran', await pg.locator('.dvcommits li.extra.jetzt').count() == 1 and 'Extra: Schleifen' in await pg.locator('.dvweiter').inner_text(), await pg.locator('.dvweiter').inner_text())
        L = pg.locator('.dvlauf'); ST = "async () => (await (await import('./js/db.js')).getMeta('devschule')).stand"
        async def zu():   # bei der ersten Aufgabe kommt keine Nachfrage
            await L.get_by_label('Schließen').click(); await pg.wait_for_timeout(250)
            if await pg.locator('.dlg').count(): await pg.locator('.dlg').get_by_role('button', name='Aufhören').click()
            await L.wait_for(state='detached')
        # Sei der Computer
        await pg.locator('.dvknobel', has_text='Sei der Computer').click(); await pg.locator('.dvwfrage').wait_for(); await shot('werte'); n = 0
        while await L.locator('.dvwfrage .dvein').count() and n < 12: await L.locator('.dvwfrage .dvein').fill('99999'); await L.locator('.dvwfrage').get_by_role('button', name='OK').click(); n += 1
        await L.locator('.dvfuss.schlecht').wait_for(); await shot('werte2'); check('Sei der Computer: falsche Werte zählen als Fehler', n >= 3, n); await zu()
        # Puzzle: mit der Lösung aus den Daten
        await pg.locator('.dvknobel', has_text='Code-Puzzle').click(); await L.locator('.dvpuzzle').wait_for(); await shot('puzzle')
        loes = await pg.evaluate("async () => {" + VOR + "const da = new Set([...document.querySelectorAll('.dvquelle .dvzeile')].map((b) => b.dataset.t)); for (const l of k.kapitel.flatMap((x) => x.l)) for (const q of l.q) { const v = V.variante(q, { typ: 'puzzle' }); if (v && v.c.length + v.d.length === da.size && v.c.every((t) => da.has(t))) return v.c; } return null; }")
        for t in loes: await pg.evaluate("(t) => [...document.querySelectorAll('.dvquelle .dvzeile')].find((b) => b.dataset.t === t).click()", t)
        await L.locator('.dvhaupt').click(); await L.locator('.dvfuss.gut').wait_for(); await shot('puzzle2'); check('Puzzle gelöst', True); await zu()
        # Detektiv
        await pg.locator('.dvknobel', has_text='Fehler-Detektiv').click(); await L.locator('.dvedit').wait_for(); await shot('detektiv'); kaputt = await L.locator('.dvedit').input_value(); await L.locator('.dvhaupt').click(); await L.locator('.dvtest.schlecht').wait_for(timeout=30000)
        gut = await pg.evaluate("async (s) => {" + VOR + "for (const l of k.kapitel.flatMap((x) => x.l)) for (const q of l.q) for (const b of q.b || []) { const a = q.a === 'code' ? q.l : q.c, z = a.split('\\n'); z[b[2]] = b[3]; if (z.join('\\n') === s) return a; } }", kaputt)
        await L.locator('.dvedit').fill(gut); await L.locator('.dvhaupt').click(); await L.locator('.dvfuss.gut').wait_for(timeout=30000); check('Detektiv: repariert, Erklärung nennt die Zeile', 'Zeile' in await L.locator('.dvurteil').inner_text(), await L.locator('.dvurteil').inner_text()); await shot('detektiv2'); await zu()
        # Boss: absichtlich verlieren, dann mit eingebauter Lösung gewinnen
        await pg.locator('.dvgross', has_text='Boss').click(); await pg.locator('.boarena').wait_for(); await shot('boss'); herz = await pg.locator('.boherz .an').count()
        await pg.evaluate('''async () => { const F = HTMLButtonElement.prototype.click, w = (ms) => new Promise((r) => setTimeout(r, ms)); for (let i = 0; i < 40 && !document.querySelector('.dvende'); i++) { const L = document.querySelector('.dvlauf'), auf = [...L.querySelectorAll('.dvfuss button')].find((b) => /Aufgeben/.test(b.textContent)); if (auf) auf.click(); else { const o = L.querySelector('.dvopt:not(:disabled), .dvtap .dvz:not(:disabled)'), t = L.querySelector('.dvaufgabe .dvein:not(:disabled), .dvlochein:not(:disabled)'), z = [...L.querySelectorAll('.dvquelle .dvzeile')]; if (o) o.click(); if (t) { t.value = 'xx'; t.dispatchEvent(new Event('input', { bubbles: true })); L.querySelector('.dvwfrage .btn')?.click(); } z.forEach((b) => b.click()); await w(80); L.querySelector('.dvhaupt:not(:disabled)')?.click(); } await w(350); } }''')
        await pg.locator('.dvende').wait_for(timeout=40000); t = await pg.locator('.dvende').inner_text(); check('Drei Herzen, falsche Antworten verlieren den Kampf', herz == 3 and 'hat gewonnen' in t, t); await shot('boss2'); await L.locator('.dvhaupt').click()
        # Gewinnen: jede Aufgabe mit der richtigen Lösung aus den Kursdaten beantworten
        await pg.locator('.dvgross', has_text='Boss').click(); await pg.locator('.boarena').wait_for()
        art = await pg.evaluate("async () => {" + VOR + '''const w = (ms) => new Promise((r) => setTimeout(r, ms)), alle = k.kapitel[0].l.flatMap((l) => l.q), norm = (s) => s.replace(/\\s+/g, ' ').trim(), zeige = (s) => A.text(s).map((p) => p.textContent).join(' '), tat = [];
          for (let i = 0; i < 25 && !document.querySelector('.dvende'); i++) { const L = document.querySelector('.dvlauf'), typ = L.querySelector('.dvart span').textContent, frage = norm([...L.querySelectorAll('.dvfrage p')].map((p) => p.textContent).join(' ')), cod = [...L.querySelectorAll('.dvaufgabe .dvcode .dvz > span')].map((e) => e.textContent.trim()).join('|'), T = A.TITEL; tat.push(typ);
            const q = alle.find((x) => T[x.a] === typ && norm(zeige(x.f)) === frage && (!cod || (typeof x.c === 'string' && x.c.split('\\n').map((z) => z.trim()).join('|') === cod)));
            if (typ === T.wahl) { const t = norm(A.inline(q.o[0]).map((n) => n.textContent ?? n).join('')); [...L.querySelectorAll('.dvopt')].find((b) => norm(b.textContent) === t).click(); }
            else if (typ === T.ausgabe) { const f = L.querySelector('.dvein'); f.value = q.x; f.dispatchEvent(new Event('input')); }
            else if (typ === T.luecke) { const f = L.querySelector('.dvlochein'), a = norm(L.querySelector('.dvfrei').textContent), u = alle.find((x) => x.a === 'luecke' && norm(x.c.join('')) === a); f.value = u.x[0]; f.dispatchEvent(new Event('input')); }
            else if (typ === T.fehler) L.querySelectorAll('.dvtap .dvz')[q.x].click();
            else if (typ === T.ordnen) for (const t of q.c) [...L.querySelectorAll('.dvquelle .dvzeile')].find((b) => b.dataset.t === t).click();
            else if (typ === T.puzzle) { const da = new Set([...L.querySelectorAll('.dvquelle .dvzeile')].map((b) => b.dataset.t)), v = alle.map((x) => V.variante(x, { typ: 'puzzle' })).find((v) => v && v.c.length + v.d.length === da.size && v.c.every((t) => da.has(t))); for (const t of v.c) [...L.querySelectorAll('.dvquelle .dvzeile')].find((b) => b.dataset.t === t).click(); }
            else if (typ === T.detektiv) { const ta = L.querySelector('.dvedit'); for (const x of alle) for (const b of x.b || []) { const a = x.a === 'code' ? x.l : x.c, z = a.split('\\n'); z[b[2]] = b[3]; if (z.join('\\n') === ta.value) ta.value = a; } }
            await w(60); L.querySelector('.dvhaupt').click(); for (let n = 0; n < 100 && !L.querySelector('.dvfuss.gut, .dvfuss.schlecht'); n++) await w(100); if (L.querySelector('.dvfuss.schlecht')) tat.push('FALSCH ' + frage); L.querySelector('.dvhaupt').click(); await w(120); }
          return tat; }''')
        await pg.locator('.dvende').wait_for(); t = await pg.locator('.dvende').inner_text(); st = await pg.evaluate(ST); check('Boss besiegt, 5 Erz bekommen', 'ist besiegt' in t and st['boss'].get('0') and st['m']['erz'] == 5, [t, art]); await shot('sieg'); await L.locator('.dvhaupt').click(); check('Der nächste Boss wartet', 'Kommaschreck' in await pg.locator('.dvspass').inner_text())
        # Extra-Lektion öffnen
        await pg.locator('.dvweiter').click(); await L.get_by_text('Nochmal in Ruhe').wait_for(); await shot('extra'); check('Extra-Lektion erklärt zuerst', True); await zu()
        # Mine und Studio von hier aus
        await pg.locator('.dvgross', has_text='Roboter-Mine').click(); await pg.locator('.rbm').wait_for(); await pg.locator('.rbm').get_by_role('button', name='Dev-Schule').click(); await pg.locator('.dvgross', has_text='Spiele-Studio').click(); await pg.get_by_text('Womit willst du anfangen?').wait_for(); await pg.locator('.studio').get_by_role('button', name='Dev-Schule').click(); check('Mine und Studio öffnen und schließen', await pg.locator('.studio').count() == 0)
        st = await pg.evaluate(ST); check('Knobel-Aufgaben werden gemerkt', len(st.get('va', {})) >= 3 and st['extra']['schleife'], st.get('va'))
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/va-handy.png', full_page=True); w = await pg.evaluate('document.documentElement.scrollWidth'); check('Handy: nichts ragt über den Rand', w <= 390, w); await pg.locator('.dvgross', has_text='Boss').click(); await pg.wait_for_timeout(400); await shot('handyboss')
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
asyncio.run(main()); print(f'{ok} ok, {fail} Fehler')
