# Baut aus joel.html die eigenständige Version in blast-isle/:
#   index.html       installierbare App, alles eingebaut, läuft offline
#   blast-isle.html  kleine Einzeldatei zum Verschicken und Weiterbearbeiten (braucht Internet)
# Aufruf im Hauptordner:  python3 tools/blast-isle-bauen.py
import base64, pathlib, re
src = pathlib.Path('joel.html').read_text()
out = pathlib.Path('blast-isle'); out.mkdir(exist_ok=True)
FONTS = ['pixelify-sans-latin-500-normal.woff2', 'pixelify-sans-latin-700-normal.woff2']
THREE = '<script src="vendor/three-r128.min.js"></script>'

def rep(s, a, b):
    assert a in s, a
    return s.replace(a, b)

def base():   # eigener Spielstand, keine Verbindung zur Lern-App
    s = src
    s = rep(s, "'blast-accounts'", "'blastisle-accounts'")
    s = rep(s, "getItem('blast')", "getItem('blastisle')")
    s = rep(s, "setItem('blast',", "setItem('blastisle',")
    s = rep(s, "e.key=='blast'", "e.key=='blastisle'")
    s = rep(s, "german=JSON.parse(localStorage.getItem('gLang'))==='de'", "german=/^de/i.test(navigator.language)")
    s = rep(s, "if(parent!=window){", "if(false){")   # kein „Zurück zur App“
    s = re.sub(r'<!-- Joel-Modus:.*?-->', '<!-- Blast Isle. Ein Spiel in einer Datei: Bomben stehen bei „BOMBS“, Erze bei „ORES“, Gold-Quests bei „QUESTS“, deutsche Texte bei „DE“. -->', s, flags=re.S)
    return s

s = base()
s = rep(s, THREE, '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>')
s = rep(s, '<link rel="icon" href="icons/icon-192.png">', '')
for f in FONTS:
    s = rep(s, 'vendor/' + f, 'https://cdn.jsdelivr.net/npm/@fontsource/pixelify-sans/files/' + f)
(out / 'blast-isle.html').write_text(s)

s = base()
s = rep(s, THREE, '<script>' + pathlib.Path('vendor/three-r128.min.js').read_text().replace('</script', '<\\/script') + '</script>')
for f in FONTS:
    s = rep(s, 'vendor/' + f, 'data:font/woff2;base64,' + base64.b64encode(pathlib.Path('vendor', f).read_bytes()).decode())
s = rep(s, '<link rel="icon" href="icons/icon-192.png">',
        '<link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png"><link rel="manifest" href="manifest.webmanifest">'
        '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Blast Isle"><meta name="theme-color" content="#9fd8ef">')
s = rep(s, '</body>', "<script>if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{})</script>\n</body>")
(out / 'index.html').write_text(s)
