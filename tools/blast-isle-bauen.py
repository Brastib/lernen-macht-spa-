# Baut aus joel.html blast-isle/blast-isle.html: kleine Einzeldatei zum Verschicken und Weiterbearbeiten (braucht Internet).
# Die installierbare App (blast-isle/index.html) muss nicht gebaut werden, sie lädt joel.html selbst.
# Aufruf im Hauptordner:  python3 tools/blast-isle-bauen.py
import pathlib, re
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
