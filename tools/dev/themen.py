# Zuordnungen für die Dev-Schule: Welche Schwäche übt eine Aufgabe? Wo steht das Thema im Buch?
import re
# Schwächen-Namen stehen in js/dev/fehler.js (ARTEN)
LEK = {
 'start': 'zeichen', 'schreiben': 'ausgabe', 'kommentar': 'namen', 'fehler': 'zeichen', 'var1': 'variable', 'typen': 'typen', 'namen': 'variable', 'rechnen': 'rechnen', 'teilen': 'rechnen', 'interpol': 'ausgabe',
 'readline': 'typen', 'parse': 'typen', 'tryparse': 'typen', 'cast': 'typen', 'if': 'bedingung', 'elseif': 'bedingung', 'logik': 'bedingung', 'switch': 'bedingung',
 'while': 'schleife', 'for': 'schleife', 'break': 'schleife', 'verschachtelt': 'schleife', 'zufall': 'rechnen', 'array': 'index', 'foreach': 'index', 'list': 'index', 'dict': 'index', 'grid': 'index',
 'methode': 'methode', 'parameter': 'methode', 'return': 'methode', 'scope': 'scope', 'mehr-param': 'methode', 'refout': 'methode', 'rekursion': 'methode', 'stringm': 'text', 'split': 'text', 'sbuilder': 'text', 'datum': 'text',
 'klasse': 'klasse', 'ctor': 'klasse', 'props': 'klasse', 'static': 'klasse', 'tostring': 'klasse', 'erben': 'erben', 'poly': 'erben', 'abstrakt': 'erben', 'interface': 'erben', 'komposition': 'erben',
 'wertref': 'verweis', 'null': 'verweis', 'enum': 'typen', 'struct': 'verweis', 'generics': 'typen', 'trycatch': 'ausnahme', 'throw': 'ausnahme', 'using': 'ausnahme', 'debug': 'ausnahme',
 'lambda': 'linq', 'events': 'linq', 'linq1': 'linq', 'linq2': 'linq', 'pattern': 'bedingung', 'extend': 'linq', 'async': 'async', 'whenall': 'async', 'threads': 'async',
 'bigo': 'denken', 'suche': 'denken', 'sortieren': 'denken', 'stackqueue': 'denken', 'baum': 'denken', 'wege': 'denken', 'datei': 'daten', 'json': 'daten', 'sql': 'daten', 'web': 'daten',
 'clean': 'handwerk', 'git': 'handwerk', 'tests': 'handwerk', 'solid': 'handwerk', 'muster': 'handwerk', 'projekt': 'handwerk', 'loop': 'spiele', 'vektor': 'spiele', 'kollision': 'spiele', 'zustand': 'spiele', 'unity': 'spiele',
 'p-kasse': 'rechnen', 'p-bmi': 'rechnen', 'p-taschen': 'bedingung', 'p-raten': 'schleife', 'p-inventar': 'index', 'p-kampf': 'methode', 'p-text': 'text', 'p-haustier': 'klasse', 'p-dungeon': 'erben', 'p-save': 'daten', 'p-snake': 'spiele', 'p-final': 'klasse',
 'speicher': 'verweis', 'zahlen': 'rechnen', 'compiler': 'handwerk', 'weiter': 'handwerk'}
CS = {'zeichen': '1001 1002 1003 1010 1012 1022 1026 1031 1513 1514 1519 1525', 'namen': '0103 0234 0246 0117 1061', 'typen': '0019 0029 0030 0266 0664 1503', 'variable': '0131 0165', 'scope': '0128 0136 0841',
      'methode': '0126 0127 0161 1501 1620 1737 1739 7036', 'klasse': '0120 0122 0200 0272 1729', 'erben': '0115 0144 0506 0534 0535'}
CSART = {'CS' + n: a for a, ns in CS.items() for n in ns.split()}
# Was im Code vorkommt, wird mitgeübt (zweitrangig)
NEBEN = [('schleife', r'\b(for|while)\s*\('), ('index', r'\w\[[\w^]|\.(Add|RemoveAt|Count|Length)\b'), ('rechnen', r'\w\s*[%/]\s*\w'), ('bedingung', r'\bif\s*\(|\?.+:'), ('text', r'\.(Split|Substring|Replace|Trim|ToUpper|ToLower)\('), ('linq', r'=>.*\)|\.(Where|Select|OrderBy)\('), ('typen', r'\.Parse\(|TryParse|\((int|double)\)'), ('klasse', r'\bclass \w'), ('erben', r'class \w+[^{]*: \w|override')]

def arten(lid, q, code, csid=None, meldung=''):
    w = []
    n = re.search(r'["„\'](\w+)["“\'”]', meldung or '')
    if csid == 'CS0103' and n and re.search(r'\b(int|string|double|bool|char|var)\s+' + n[1] + r'\b', code): w.append('scope')   # gibt es, aber nicht hier
    elif csid in CSART: w.append(CSART[csid])
    if lid in LEK and LEK[lid] not in w: w.append(LEK[lid])
    if q['a'] in ('ausgabe', 'code', 'luecke'):
        c = re.sub(r'//[^\n]*|"(?:\\.|[^"\\\n])*"', '""', code)
        w += [a for a, rx in NEBEN if a not in w and re.search(rx, c)]
    return w[:4]

# Buch: Schrödinger programmiert C#, 4. Auflage. Nur Kapitel- und Seitenzahlen (Quelle: Inhaltsverzeichnis des Verlags), Kurznamen selbst gewählt.
BUCH = {'titel': 'Schrödinger programmiert C#', 'autor': 'Bernhard Wurm', 'auflage': '4. Auflage', 'kap': [[1, 'Werkzeuge und erstes Projekt', 25], [2, 'Datentypen', 43], [3, 'Bedingungen, Schleifen, Arrays', 65], [4, 'Texte, Zeichen und null', 105], [5, 'Enums', 125],
 [6, 'Methoden', 145], [7, 'Klassen und Objekte', 173], [8, 'Namespaces', 225], [9, 'Vererbung', 237], [10, 'Abstrakte Klassen und Interfaces', 259], [11, 'Records', 289], [12, 'Fehler abfangen', 297], [13, 'Sammlungen und Laufzeit', 321], [14, 'Generics', 375],
 [15, 'LINQ', 401], [16, 'Delegates und Ereignisse', 421], [17, 'Erweiterungen und Lambdas', 443], [18, 'Attribute', 467], [19, 'Dateien und Internet', 489], [20, 'async und parallel', 539], [21, 'NuGet-Pakete', 581], [22, 'Oberflächen mit XAML', 593], [23, 'MVVM', 639], [24, 'MVVM Toolkit', 695], [25, 'Unit-Tests', 715], [26, 'Ausblick auf C# 13', 733]], 'ende': 742}
# Lektion → [Kapitel, Seite]. Seite nur, wenn der Abschnitt im Inhaltsverzeichnis eindeutig ist, sonst 0.
IMBUCH = {'start': [1, 33], 'schreiben': [1, 33], 'kommentar': [2, 61], 'var1': [2, 0], 'typen': [2, 0], 'namen': [2, 0], 'rechnen': [2, 0], 'teilen': [2, 0], 'interpol': [4, 112], 'tryparse': [6, 159], 'cast': [2, 0],
 'if': [3, 66], 'elseif': [3, 66], 'logik': [3, 66], 'switch': [3, 77], 'pattern': [3, 78], 'while': [3, 87], 'for': [3, 0], 'break': [3, 88], 'verschachtelt': [3, 0], 'array': [3, 82], 'foreach': [3, 0], 'grid': [3, 0], 'debug': [3, 86],
 'stringm': [4, 106], 'sbuilder': [4, 107], 'null': [4, 120], 'enum': [5, 0], 'methode': [6, 146], 'parameter': [6, 0], 'return': [6, 0], 'mehr-param': [6, 163], 'refout': [6, 155], 'klasse': [7, 0], 'ctor': [7, 0], 'props': [7, 178], 'static': [7, 0], 'wertref': [7, 208],
 'struct': [11, 289], 'erben': [9, 0], 'poly': [9, 0], 'abstrakt': [10, 260], 'interface': [10, 0], 'trycatch': [12, 0], 'throw': [12, 311], 'list': [13, 334], 'dict': [13, 351], 'bigo': [13, 0], 'sortieren': [13, 342], 'stackqueue': [13, 357], 'baum': [13, 355],
 'generics': [14, 0], 'linq1': [15, 0], 'events': [16, 0], 'extend': [17, 444], 'lambda': [17, 452], 'linq2': [17, 456], 'compiler': [18, 0], 'datei': [19, 490], 'json': [19, 524], 'web': [19, 532], 'async': [20, 560], 'whenall': [20, 0], 'threads': [20, 0], 'projekt': [21, 0], 'muster': [23, 0], 'tests': [25, 716]}
