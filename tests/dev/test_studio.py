# Test Spiele-Studio: python3 tests/dev/test_studio.py · Bilder /tmp/st-*.png
# Teil 1 prüft die Engine (js/dev/cs/engine.cs) mit kleinen Skripten, Teil 2 die Oberfläche.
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
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-900:])
# Kleines Projekt bauen, laufen lassen, Ausgabe zurückgeben. dinge: [name, Körper, x, y, skripte, extra]
LAUF = '''async ([skripte, dinge, ms, aktion, extra]) => { const L = await import('./js/dev/studiolauf.js'), V = await import('./js/dev/spielvorlagen.js');
  const c = Object.assign(document.createElement('canvas'), {}); c.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:500px;z-index:9'; document.body.append(c);
  const p = { titel: 't', himmel: '#000000', bilder: [V.ausKiste('kiste')], dinge: dinge.map(([n, k, , , fn, x], i) => ({ id: 'd' + i, name: n, bild: 'b-kiste', tag: 'Untagged', gr: 1, koerper: k, schwer: 1, schicht: 0, fn: fn.map((s) => (Array.isArray(s) ? { s: s[0], w: s[1] } : { s, w: {} })), ...x })), orte: dinge.map((d, i) => (d[2] === null ? null : ['d' + i, d[2], d[3]])).filter(Boolean), skripte: Object.entries(skripte).map(([name, code]) => ({ name, code })), merk: {}, ...extra };
  const log = [], nach = []; let ende, los; const fertig = new Promise((r) => (ende = r)), da = new Promise((r) => (los = r));
  const s = await L.starte(p, { canvas: c, log: (t) => log.push(t), nachricht: (t) => nach.push(t), merk: (k, w) => (p.merk[k] = w), los: () => los(), ende: (r) => { los(); ende(r); } });
  if (s) { await da; for (const [t, an, w] of aktion || []) { if (t === 'tipp') { const r = c.getBoundingClientRect(), k = Math.min(r.width / 16, r.height / 10), e = (a) => c.dispatchEvent(new PointerEvent(a, { clientX: r.left + r.width / 2 + an[0] * k, clientY: r.top + r.height / 2 - an[1] * k, pointerId: 1, bubbles: true })); e('pointerdown'); e('pointerup'); } else s.taste(t, an); await new Promise((r) => setTimeout(r, w)); } await Promise.race([fertig, new Promise((r) => setTimeout(r, ms))]); s.stopp(); }
  const r = await fertig; c.remove(); return { log: log.join(''), nach, r, merk: p.merk, bilder: s?.bilder() }; }'''
MB = lambda n, body: f'using UnityEngine;\nusing System.Collections;\n\npublic class {n} : MonoBehaviour\n{{\n{body}\n}}\n'
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); c = await br.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); pg = await c.new_page(); await pg.add_init_script("try { localStorage.setItem('checkin', JSON.stringify({ on: false })); } catch (e) { /* leere Seite */ }"); errs = []; pg.set_default_timeout(20000)
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); shot = lambda n: pg.screenshot(path=f'/tmp/st-{n}.png')
        await pg.goto(f'http://localhost:{srv.server_port}/'); await pg.wait_for_timeout(1500); await pg.get_by_text('Überspringen').click()
        lauf = lambda s, d, ms=600, a=None, x=None: pg.evaluate(LAUF, [s, d, ms, a or [], x or {}])
        BODEN = ['Boden', 1, 0, -2, [], {'gr': 1, 'tag': 'Boden'}]
        # Physik
        r = await lauf({'A': MB('A', 'void OnCollisionEnter2D(Collision2D c) { Debug.Log("auf " + c.gameObject.name + " " + c.GetContact(0).normal.y); }\nvoid Start() { Invoke("Wo", 0.9f); }\nvoid Wo() { Debug.Log("y=" + transform.position.y.ToString("0.00")); }')}, [['F', 2, 0, 1, ['A'], {}], BODEN], 1400)
        check('Fällt und bleibt auf dem Boden liegen', 'auf Boden 1' in r['log'] and 'y=-1,00' in r['log'] and r['log'].count('auf') == 1, r)
        r = await lauf({'A': MB('A', 'void Start() { GetComponent<Rigidbody2D>().linearVelocity = new Vector2(60, 0); GetComponent<Rigidbody2D>().gravityScale = 0; }\nvoid OnCollisionEnter2D(Collision2D c) { Debug.Log("x=" + transform.position.x.ToString("0.00") + " n=" + c.GetContact(0).normal.x); }')}, [['F', 2, -5, 0, ['A'], {}], ['Wand', 1, 5, 0, [], {}]], 700)
        check('Schnelles Ding fliegt nicht durch die Wand', 'x=4,00 n=-1' in r['log'], r)
        r = await lauf({'A': MB('A', 'void OnTriggerEnter2D(Collider2D c) { Debug.Log("rein " + c.name + c.tag); }\nvoid OnTriggerExit2D(Collider2D c) { Debug.Log("raus"); }\nvoid Update() { transform.position += Vector3.right * 6 * Time.deltaTime; }')}, [['F', 3, -2, 0, ['A'], {}], ['Muenze', 3, 0, 0, [], {'tag': 'X'}]], 1100)
        check('Auslöser: einmal rein, einmal raus', r['log'] == 'rein MuenzeX\nraus\n', r)
        # Unity-Verhalten
        r = await lauf({'A': MB('A', 'public GameObject v;\nIEnumerator Start() { Debug.Log("a"); yield return new WaitForSeconds(0.2f); Debug.Log("b"); var o = Instantiate(v, Vector3.up, Quaternion.identity); Debug.Log(o.name + o.transform.position.y); Destroy(o); yield return null; yield return null; Debug.Log(o == null); }'), 'B': MB('B', 'void Awake() { Debug.Log("wach"); }\nvoid Start() { Debug.Log("start"); }')}, [['F', 0, 0, 0, [['A', {'v': 'd1'}]], {}], ['Kugel', 0, None, 0, ['B'], {}]], 800)
        check('Coroutine, Instantiate, Destroy wie in Unity', r['log'].split() == ['a', 'b', 'wach', 'Kugel1', 'True'], r)
        r = await lauf({'A': MB('A', 'public int n = 1;\npublic float f = 0.5f;\npublic string s = "x";\npublic bool b;\nvoid Start() { Debug.Log(n + "|" + f + "|" + s + "|" + b); var z = new Vector2(3, 4); Debug.Log(z.magnitude + " " + Vector2.Distance(Vector2.zero, z) + " " + Mathf.Clamp(7, 0, 5) + " " + GameObject.Find("Zwei").transform.position.x + " " + (GetComponent<Rigidbody2D>() == null)); }')}, [['F', 0, 0, 0, [['A', {'n': 7, 'f': 2.25, 's': 'ä"ö', 'b': True}]], {}], ['Zwei', 1, 3, 0, [], {}]])
        check('Regler kommen im Skript an, Rechnen stimmt', r['log'] == '7|2,25|ä"ö|True\n5 5 5 3 True\n', r)
        r = await lauf({'A': MB('A', 'void Update() { if (Input.GetKeyDown(KeyCode.Space)) Debug.Log("runter"); if (Input.GetKeyUp(KeyCode.Space)) Debug.Log("hoch"); }\nvoid OnMouseDown() { Debug.Log("tipp"); }')}, [['F', 3, 2, 1, ['A'], {}]], 300, [[32, True, 200], [32, False, 100], ['tipp', [2, 1], 100], ['tipp', [-3, 1], 100]])
        check('Tasten und Antippen: jedes genau einmal', r['log'] == 'runter\nhoch\ntipp\n', r)
        r = await lauf({'A': MB('A', 'static int laeufe;\nvoid Start() { laeufe++; Debug.Log("lauf " + laeufe); PlayerPrefs.SetInt("Rekord", laeufe + 40); if (laeufe < 3) Invoke("Neu", 0.1f); else Nachricht.Zeige("Ende gut"); }\nvoid Neu() { SceneManager.LoadScene(0); }')}, [['F', 0, 0, 0, ['A'], {}]], 900)
        check('Neustart, Rekord, Nachricht', r['log'].count('lauf') == 3 and r['merk'] == {'Rekord': '43'} and r['nach'] == ['Ende gut'], r)
        # Fehler
        r = await lauf({'A': MB('A', 'void Start()\n{\n    int x = 1\n}')}, [['F', 0, 0, 0, ['Drehen', 'A'], {}]]); f = r['r']['fehler'][0]
        check('Schreibfehler: richtiges Skript, richtige Zeile, Tipp', f['skript'] == 'A' and f['zeile'] == 8 and f['eigen'] and 'Semikolon' in f['tipp'], r['r'])
        r = await lauf({'A': MB('A', 'int[] z = { 1, 2 };\nvoid Update()\n{\n    Debug.Log(z[2]);\n}')}, [['F', 0, 0, 0, ['Drehen', 'A'], {}]]); f = r['r']['fehler'][0]
        check('Absturz beim Spielen: richtige Zeile', r['r']['art'] == 'absturz' and f['skript'] == 'A' and f['zeile'] == 9, r['r'])
        r = await lauf({'A': MB('A', 'void Start() { while (true) { } }')}, [['F', 0, 0, 0, ['A'], {}]], 9000); check('Endlosschleife wird erkannt und beendet', r['r']['art'] == 'schleife', r['r'])
        r = await lauf({'A': 'public class Anders : MonoBehaviour { }'}, [['F', 0, 0, 0, ['A'], {}]]); check('Falscher Klassenname wird erklärt', 'Klasse' in r['r']['probleme'][0], r['r'])
        # Bausteine
        alle = await pg.evaluate("async () => (await import('./js/dev/bausteine.js')).BAUSTEINE.map((b) => b.name)")
        r = await lauf({}, [['Alles', 2, 0, 0, [n for n in alle if n not in ('Punkte', 'Erzeuger', 'Schiessen')], {'tag': 'Player'}], ['Text', 0, 0, 3, ['Punkte'], {'text': 'x'}], ['Quelle', 0, 0, 4, [['Erzeuger', {'vorlage': 'd3', 'pause': 0.2}]], {}], ['Kugel', 2, None, 0, [], {}], ['Kanone', 2, 3, 0, [['Schiessen', {'vorlage': 'd3'}]], {'schwer': 0}]], 900, [[32, True, 500], [275, True, 200]])
        check(f'Alle {len(alle)} fertigen Funktionen laufen zusammen', r['r']['art'] == 'ok' and r['bilder'] > 20, r)
        r = await lauf({}, [['Schiff', 2, 0, -3, [['Schiessen', {'vorlage': 'd1', 'pause': 5}]], {'schwer': 0, 'tag': 'Player'}], ['Kugel', 2, None, 0, [], {'schwer': 0}], ['Stein', 3, 0, 1, [['Zerstoerbar', {'treffer': 1, 'punkte': 25}]], {}], ['P', 0, 0, 4, ['Punkte', 'Horch'], {'text': 'x'}]], 900, [[32, True, 100]], {'skripte': [{'name': 'Horch', 'code': MB('Horch', 'void Start() { Invoke("Sag", 0.8f); }\nvoid Sag() { Debug.Log(GetComponent<TMP_Text>().text + " " + (GameObject.Find("Stein") == null)); }')}]})
        check('Schuss trifft, Stein weg, Punkte da', 'Punkte: 25 True' in r['log'], r)
        r = await pg.evaluate("async () => { const B = await import('./js/dev/bausteine.js'); return B.felder('public float a = 2.5f; // x\\n  public int b;\\n[SerializeField] public string c = \"hi\";\\npublic bool d = true;\\n// public int nein = 3;\\npublic GameObject e;\\nprivate int f = 2;\\npublic static int g = 1;\\npublic int H() { return 1; }'); }")
        check('Felder werden zu Reglern', [(x['name'], x['w']) for x in r] == [('a', 2.5), ('b', 0), ('c', 'hi'), ('d', True), ('e', None)], r)
        check('Große Level laufen flüssig', (r := await lauf({}, [['Held', 2, 0, 3, ['Laufen', 'Springen'], {}], ['Boden', 1, None, 0, [], {}]] + [['M', 3, i * 1.5 - 15, 2, ['Einsammeln', 'Schweben'], {}] for i in range(40)], 2000, None, {'orte': [['d0', 0, 3]] + [['d1', x, y] for x in range(-60, 60) for y in range(-6, -1)] + [[f'd{i + 2}', i * 1.5 - 15, 2] for i in range(40)]}))['bilder'] > 80, r['bilder'])

        # Oberfläche
        await pg.evaluate("async () => { document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: './js/dev/dev.css' })); window.__f = []; (await import('./js/dev/studio.js')).oeffneStudio({ fehler: (l) => window.__f.push(...l) }); }")
        await pg.get_by_text('Leeres Spiel').click(); ed = pg.locator('.stedit'); await ed.get_by_role('button', name='Neu').click(); dl = pg.locator('.dlg'); await dl.get_by_role('button', name='Selbst malen').click(); await pg.locator('.stmal').wait_for(); await pg.wait_for_timeout(200)
        b = await pg.locator('.stmal').bounding_box(); k = b['width'] / 16; m = lambda x, y: pg.mouse.move(b['x'] + x * k + k / 2, b['y'] + y * k + k / 2)
        await ed.get_by_role('button', name='Farbe 13').click(); await m(4, 4); await pg.mouse.down(); await m(11, 4); await m(11, 11); await m(4, 11); await m(4, 4); await pg.mouse.up(); await ed.get_by_role('button', name='Füllen').click(); await m(7, 7); await pg.mouse.down(); await pg.mouse.up()
        P = "async () => { const p = (await import('./js/db.js')); return (await p.getMeta('devstudio')).projekte.at(-1); }"
        await pg.wait_for_timeout(700); p = await pg.evaluate(P); check('Gemalt, gefüllt und gespeichert', p['bilder'][0]['f'][0].count('c') == 64, p['bilder'][0]['f'][0].count('c')); await shot('malen')
        await ed.get_by_role('button', name='Szene').click(); await pg.wait_for_timeout(200); await ed.get_by_role('button', name='Stempeln').click(); s = await pg.locator('.stszene').bounding_box(); await pg.mouse.move(s['x'] + 100, s['y'] + 300); await pg.mouse.down(); await pg.mouse.move(s['x'] + 400, s['y'] + 300, steps=20); await pg.mouse.up()
        await pg.wait_for_timeout(700); p = await pg.evaluate(P); n = len(p['orte']); check('Stempeln malt eine Reihe', n >= 6 and len({tuple(o) for o in p['orte']}) == n, p['orte'])
        await ed.get_by_role('button', name='Radieren').click(); await pg.mouse.move(s['x'] + 100, s['y'] + 300); await pg.mouse.down(); await pg.mouse.move(s['x'] + 220, s['y'] + 300, steps=10); await pg.mouse.up(); await pg.wait_for_timeout(700); p = await pg.evaluate(P); check('Radieren nimmt weg', 0 < len(p['orte']) < n, len(p['orte']))
        await ed.get_by_role('button', name='Rückgängig').click(); await pg.wait_for_timeout(700); p = await pg.evaluate(P); check('Rückgängig', len(p['orte']) == n)
        await ed.get_by_role('button', name='Funktion geben').click(); await dl.get_by_text('Schweben', exact=True).click(); await ed.get_by_role('button', name='Hoehe größer').or_(ed.get_by_role('button', name='Höhe größer')).click(); await pg.wait_for_timeout(700); p = await pg.evaluate(P); check('Funktion gegeben, Regler wirkt', p['dinge'][0]['fn'] == [{'s': 'Schweben', 'w': {'hoehe': 0.3}}], p['dinge'][0]['fn']); await shot('szene')
        await ed.get_by_role('button', name='C#-Code ansehen').click(); await dl.get_by_role('button', name='Kopieren und umbauen').click(); ta = ed.locator('.dvedit'); check('Kopie zum Umbauen', 'class MeinSchweben : MonoBehaviour' in await ta.input_value()); await shot('code')
        await ta.fill((await ta.input_value()).replace('start = transform.position;', 'start = transform.position')); await ed.get_by_role('button', name='Spielen').click(); await dl.get_by_text('MeinSchweben, Zeile').wait_for(); await shot('fehler'); check('Fehler wird gemeldet', len(await pg.evaluate('window.__f')) == 1 and 'CS1002' in (await pg.evaluate('window.__f'))[0], await pg.evaluate('window.__f'))
        await dl.get_by_role('button', name='Zur Zeile').click(); await pg.wait_for_timeout(200); z = await ta.evaluate("(t) => t.value.slice(0, t.selectionStart).split('\\n').at(-1)"); check('Springt zur Zeile', 'start = transform.position' in z, z)
        await ta.fill((await ta.input_value()).replace('start = transform.position\n', 'start = transform.position;\n        Debug.Log("Hallo Spiel");\n')); await ed.get_by_role('button', name='Spielen').click(); await pg.locator('.stkons', has_text='Hallo Spiel').wait_for(state='attached', timeout=20000); await pg.wait_for_timeout(300); await shot('spiel'); await pg.locator('.stlauf').get_by_role('button', name='Stopp').click(); check('Repariert und gespielt', await pg.locator('.stlauf').count() == 0)
        await ed.get_by_role('button', name='Fertig', exact=True).click(); await pg.get_by_text('Deine Spiele').wait_for(); check('Steht in der Übersicht', await pg.locator('.stkachel').count() == 1); await shot('liste')
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.locator('.stneu', has_text='Hüpfspiel').click(); await pg.wait_for_timeout(300); await shot('handy1'); await ed.get_by_role('button', name='Spielen').click(); await pg.locator('.stlade').wait_for(state='detached'); await pg.wait_for_timeout(600); await shot('handy2')
        check('Knöpfe passen zum Spiel', await pg.locator('.sttaste').count() == 3, await pg.locator('.sttaste').count()); b = await pg.evaluate('document.documentElement.scrollWidth'); check('Nichts ragt über den Rand', b <= 390, b)
        check('Keine Fehler auf der Seite', not errs, errs); await br.close()
asyncio.run(main()); print(f'{ok} ok, {fail} Fehler')
