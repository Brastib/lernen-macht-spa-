# Test der C#-Umgebung im Browser (Chromium). Start: python3 tests/csharp/test_csharp.py
# Eigener lokaler Server, nichts geht an echte Server. Bilder landen in /tmp/cs-*.png
import asyncio, functools, http.server, os, threading
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_port}/'
ok = fail = 0
def check(n, c, info=''):
    global ok, fail
    if c: ok += 1; print('  ok   ', n)
    else: fail += 1; print('  FEHLT', n, '→', repr(info)[-900:])

# Name, Code, Eingaben, was in der Ausgabe stehen muss
P = [
 ('Text, Komma-Zahl, Umlaute', 'Console.WriteLine("Größe: " + 3.5);\nConsole.WriteLine("{0:F2} {1}", 2.345, true);', [], ['Größe: 3,5', 'True', '✓ Fertig']),
 ('Klasse mit static void Main', 'using System;\nnamespace A { class Program { static void Main(string[] args) { Console.WriteLine("Main " + args.Length); } } }', [], ['Main 0']),
 ('Listen, LINQ, Dictionary', 'var l = new List<int>{5,3,8};\nvar d = new Dictionary<string,int>{["a"]=1};\nConsole.WriteLine(string.Join("-", l.Where(x=>x>3).OrderBy(x=>x).Select(x=>x*2)) + d["a"]);', [], ['10-161']),
 ('Klassen, Vererbung, record, switch', 'Tier t = new Hund("Rex");\nConsole.WriteLine(t.Laut());\nConsole.WriteLine(new P(1,2));\nConsole.WriteLine(5 switch { > 3 => "gross", _ => "klein" });\nabstract class Tier(string n){ public string N=>n; public abstract string Laut(); }\nclass Hund(string n):Tier(n){ public override string Laut()=>$"{N}: Wuff"; }\nrecord P(int X,int Y);', [], ['Rex: Wuff', 'P { X = 1, Y = 2 }', 'gross']),
 ('Eingabe', 'Console.Write("Name? ");\nstring n = Console.ReadLine();\nConsole.Write("Alter? ");\nint a = int.Parse(Console.ReadLine());\nConsole.WriteLine($"{n} wird {a+1}");', ['Jörg', '15'], ['Jörg wird 16']),
 ('Eingabe in Methode', 'int Zahl(){ while(true){ if(int.TryParse(Console.ReadLine(), out var x)) return x; Console.WriteLine("nochmal"); } }\nConsole.WriteLine(Zahl()*2);', ['abc', '21'], ['nochmal', '42']),
 ('ReadKey', 'var k = Console.ReadKey();\nConsole.WriteLine(k.Key == ConsoleKey.W);', ['w'], ['True']),
 ('await Task.Delay', 'Console.WriteLine("a");\nawait Task.Delay(300);\nConsole.WriteLine("b");', [], ['a\nb']),
 ('async Task Main', 'class P { static async Task<int> H(){ await Task.Delay(50); return 7; }\n static async Task Main(){ Console.WriteLine(await H()); } }', [], ['7']),
 ('Thread.Sleep', 'Console.WriteLine("a");\nThread.Sleep(300);\nConsole.WriteLine("b");', [], ['a\nb', '✓ Fertig (0,']),
 ('Regex, JSON, BigInteger, DateTime', 'using System.Text.RegularExpressions; using System.Text.Json; using System.Numerics; using System.Text;\nConsole.WriteLine(Regex.Replace("a1b22","[0-9]+","#"));\nConsole.WriteLine(JsonSerializer.Serialize(new{A=1}));\nConsole.WriteLine(BigInteger.Pow(2,100));\nConsole.WriteLine(new StringBuilder("x").Append(1));\nConsole.WriteLine(new DateTime(2026,12,28).ToString("dddd"));\nConsole.WriteLine(new Vector3(1,2,3).Length() > 3);', [], ['a#b#', '{"A":1}', '1267650600228229401496703205376', 'x1', 'Montag', 'True']),
 ('Datei schreiben und lesen', 'File.WriteAllText("t.txt","hi");\nConsole.WriteLine(File.ReadAllText("t.txt"));', [], ['hi']),
 ('try/catch', 'try { int.Parse("x"); } catch (FormatException) { Console.WriteLine("gefangen"); } finally { Console.WriteLine("ende"); }', [], ['gefangen\nende']),
 ('Farbe und Clear', 'Console.WriteLine("weg");\nConsole.Clear();\nConsole.ForegroundColor = ConsoleColor.Red;\nConsole.WriteLine("rot");\nConsole.ResetColor();', [], ['rot']),
 ('dynamic', 'dynamic d = 5; d += 2; Console.WriteLine(d);', [], ['7']),
 ('Fehler: Semikolon', 'int a = 1;\nint b = 2\nConsole.WriteLine(a+b);', [], ['Zeile 2', 'Syntaxfehler', 'Semikolon', 'nicht gestartet']),
 ('Fehler: Typ', 'int a = "x";', [], ['Zeile 1', 'CS0029', 'int.Parse']),
 ('Absturz mit Zeile', 'int[] a = new int[2];\nint i = 5;\nConsole.WriteLine("vorher");\nConsole.WriteLine(a[i]);', [], ['vorher', 'Zeile 4', 'IndexOutOfRangeException', 'ab 0']),
 ('Zu viel Ausgabe', 'while(true) Console.WriteLine("x");', [], ['Zu viel Ausgabe']),
 ('Environment.Exit', 'Console.WriteLine("a");\nEnvironment.Exit(0);\nConsole.WriteLine("NIE");', [], ['a', 'Environment.Exit beendet']),
 ('danach geht es weiter', 'Console.WriteLine("lebt");', [], ['lebt']),
 ('Endlose Rekursion', 'int F(int x) => F(x+1)+1;\nConsole.WriteLine(F(1));', [], ['Tipp']),
 ('danach geht es weiter 2', 'Console.WriteLine("lebt2");', [], ['lebt2']),
 ('task.Result meldet Problem', 'async Task<int> H(){ await Task.Delay(10); return 1; }\nConsole.WriteLine(H().Result);', [], ['await']),
 ('Rechenzeit', 'long s=0; for(int i=0;i<20_000_000;i++) s+=i%7; Console.WriteLine(s);', [], ['59999']),
]

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch()
        c = await br.new_context(viewport={'width': 1366, 'height': 1024}, has_touch=True)
        pg = await c.new_page(); await pg.add_init_script("try { localStorage.setItem('checkin', JSON.stringify({ on: false })); } catch (e) { /* leere Seite */ }"); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        await pg.goto(URL); await pg.wait_for_timeout(2500)
        await pg.get_by_text('Überspringen').click()
        await pg.evaluate('navigator.serviceWorker.ready'); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate('''async () => { const db = await import('./js/db.js'), c = await import('./js/code.js'); const [p] = await db.putItems('code', [{ title: 'Test', lang: 'csharp', code: '' }]); c.openCoder(p); }''')
        out = pg.locator('#cdOut'); run = pg.locator('#cdRun')
        async def start(code):
            await pg.locator('#cdArea').fill(code); await run.click(); await pg.wait_for_timeout(200)
        async def fertig(t=60): await run.wait_for(state='visible', timeout=t * 1000)
        for n, (name, code, ein, soll) in enumerate(P):
            t = asyncio.get_event_loop().time()
            try:
                await start(code)
                for e in ein:
                    f = pg.locator('.ioin'); await f.wait_for(timeout=60000)
                    if name == 'Eingabe' and e == '15': await pg.wait_for_timeout(11000)   # länger als eine Warte-Runde
                    await f.fill(e); await f.press('Enter')
                await fertig(90); txt = await out.inner_text()
            except Exception as e: txt = 'TIMEOUT ' + str(e)[:200] + await out.inner_text(); await pg.locator('#cdStop').click() if await pg.locator('#cdStop').is_visible() else None
            check(f'{name} ({asyncio.get_event_loop().time() - t:.1f} s)', all(s in txt for s in soll) and 'NIE' not in txt and (name != 'Farbe und Clear' or 'weg' not in txt), txt)
            if name in ('Eingabe', 'Fehler: Semikolon', 'Farbe und Clear'): await pg.screenshot(path=f'/tmp/cs-{n}.png')
        # Zeile antippen
        await start('int a = 1;\nint b = 2\n'); await fertig(); await pg.locator('.csline').first.click()
        check('Zeile antippen springt hin', await pg.evaluate("document.getElementById('cdArea').value.slice(0, document.getElementById('cdArea').selectionStart).split('\\n').length") == 2)
        # Stopp bei Endlosschleife, Stopp während Eingabe
        await start('Console.WriteLine("los"); while(true){}'); await pg.wait_for_timeout(2500)
        check('Ausgabe schon während der Schleife', 'los' in await out.inner_text())
        await pg.locator('#cdStop').click(); check('Stopp bei Endlosschleife', await run.is_visible())
        await start('Console.WriteLine(Console.ReadLine());'); await pg.locator('.ioin').wait_for(timeout=60000)
        await pg.locator('#cdStop').click(); await start('Console.WriteLine("neu"+Console.ReadLine());')
        await pg.wait_for_timeout(4000); await pg.locator('.ioin').last.fill('x'); await pg.locator('.ioin').last.press('Enter'); await fertig()
        t = await out.inner_text(); check('Neu starten nach Stopp in Eingabe', 'neux' in t, t)
        # offline
        await c.set_offline(True); srv.shutdown(); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate('''async () => { const db = await import('./js/db.js'), c = await import('./js/code.js'); c.openCoder((await db.listCode())[0]); }''')
        await start('Console.WriteLine("offline " + Console.ReadLine());'); await pg.locator('.ioin').wait_for(timeout=60000); await pg.locator('.ioin').fill('da'); await pg.locator('.ioin').press('Enter'); await fertig()
        t = await out.inner_text(); check('Offline mit Eingabe', 'offline da' in t, t)
        await pg.locator('#cdDone').click(); await pg.evaluate("document.querySelector('#nav .navb[data-k=\"werkzeuge\"]').click()"); await pg.wait_for_timeout(600)
        await pg.get_by_text('Programmieren').first.click(); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/cs-liste.png')
        check('C# steht in der Übersicht', await pg.locator('.langchip', has_text='C#').count() == 1)
        await pg.get_by_text('Beispiele').first.click(); await pg.get_by_text('Zahlen raten (C#)').click(); await pg.set_viewport_size({'width': 390, 'height': 780}); await pg.wait_for_timeout(400); await run.click()
        await pg.locator('.ioin').wait_for(timeout=60000); await pg.locator('.ioin').fill('50'); await pg.locator('.ioin').press('Enter'); await pg.wait_for_timeout(700); await pg.screenshot(path='/tmp/cs-handy.png')
        t = await out.inner_text(); check('Beispiel Zahlen raten', any(s in t for s in ('Größer', 'Kleiner', 'Richtig')), t)
        check('Keine Fehler auf der Seite', not errs, errs)
        await br.close()
    print(f'{ok} ok, {fail} Fehler'); raise SystemExit(1 if fail else 0)
asyncio.run(main())
