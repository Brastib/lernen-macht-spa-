# Fehler einbauen: aus richtigen Programmen werden Aufgaben für den Fehler-Detektiv und falsche Zeilen fürs Code-Puzzle.
# Ergebnis je Aufgabe: q['b'] = [[Schwäche, Art, Zeile (ab 0), neue Zeile, Symptom]] · Symptom: 'c' lässt sich nicht übersetzen, 'a' stürzt ab, 'x' falsche Ausgabe
# Jeder eingebaute Fehler läuft durch den echten Compiler. Nur was wirklich schiefgeht, wird genommen.
import re, zlib
R = lambda rx, neu, n=1: lambda z: re.sub(rx, neu, z, count=n)
IN_FOR = r'^\s*for\s*\('
def nur(bed, f): return lambda z: f(z) if re.search(bed, z) else z
def ausser(bed, f): return lambda z: z if re.search(bed, z) else f(z)
MUT = [   # (Schwäche, Art, Umbau einer Zeile)
    ('zeichen', 'semi', ausser(IN_FOR, R(r';\s*$', ''))), ('zeichen', 'klammer', nur(r'^\s*Console\.', R(r'\);\s*$', ';'))), ('zeichen', 'anf', R(r'(\w)"\);\s*$', r'\1);')),
    ('namen', 'gross', R(r'Console\.WriteLine', 'Console.Writeline')), ('namen', 'klein', R(r'\bConsole\.', 'console.')), ('namen', 'befehl', R(r'\.(Length|Count|Add|Contains|ToUpper|Sum)\b', lambda m: '.' + m[1][0].lower() + m[1][1:])),
    ('schleife', 'grenze', nur(IN_FOR, R(r'(\w) <= ', r'\1 < '))), ('schleife', 'grenze', nur(IN_FOR, R(r'(\w) < ', r'\1 <= '))), ('schleife', 'anfang', nur(IN_FOR, R(r'(\w) = 0;', r'\1 = 1;'))), ('schleife', 'anfang', nur(IN_FOR, R(r'(\w) = 1;', r'\1 = 0;'))),
    ('bedingung', 'dreh', nur(r'\bif\s*\(|\?.*:', R(r' > ', ' < '))), ('bedingung', 'dreh', nur(r'\bif\s*\(|\?.*:', R(r' < ', ' > '))), ('bedingung', 'gleich', nur(r'\bif\s*\(', R(r' >= ', ' > '))), ('bedingung', 'gleich', nur(r'\bif\s*\(', R(r' <= ', ' < '))), ('bedingung', 'nicht', nur(r'\bif\s*\(', R(r' == ', ' != '))),
    ('bedingung', 'undoder', R(r' && ', ' || ')), ('bedingung', 'undoder', R(r' \|\| ', ' && ')), ('bedingung', 'einfach', nur(r'\bif\s*\(', R(r' == ', ' = '))),
    ('rechnen', 'teilen', R(r' % ', ' / ')), ('rechnen', 'teilen', ausser('"[^"]* / ', R(r' / ', ' % '))), ('rechnen', 'mal', R(r'(\w|\)) \* (\w|\()', r'\1 + \2')), ('rechnen', 'plus', ausser('"', R(r'(\w) \+ (\w)', r'\1 - \2'))),
    ('variable', 'ersetzt', R(r' \+= ', ' = ')), ('variable', 'zurueck', ausser(IN_FOR, R(r'(\w)\+\+;', r'\1--;'))), ('variable', 'null', R(r'^(\s*(?:int|double|decimal|var) (?:summe|zaehler|anzahl|n|s|punkte|gesamt) = )0;', r'\g<1>1;')),
    ('index', 'eins', R(r'\[0\]', '[1]')), ('index', 'ende', R(r'\.(Length|Count) - 1', r'.\1')), ('index', 'eins', R(r'\[i\]', '[i + 1]')), ('index', 'eins', R(r'\[(\d)\]', lambda m: f'[{int(m[1]) + 1}]')),
    ('typen', 'parse', R(r'(?:int|double)\.Parse\(([^()]*(?:\([^()]*\))?[^()]*)\)', r'\1')), ('typen', 'komma', R(r'^(\s*)(double|decimal) (\w+ = )', r'\1int \3')), ('text', 'dollar', R(r'\$"', '"')),
    ('methode', 'return', nur(r'^\s*return\b', R(r'\breturn ', ''))), ('methode', 'void', R(r'^(\s*(?:public |static )*)(int|bool|string|double) (\w+\([^)]*\)\s*(?:=>.*)?)$', r'\1void \3')),
    ('klasse', 'private', R(r'^(\s+)public (?!override|virtual|abstract)', r'\1private ')), ('klasse', 'neu', R(r'= new \w+\([^)]*\);', '= null;')), ('erben', 'override', R(r'\boverride ', '')), ('erben', 'base', R(r'\bbase\.\w+\(\) \+ ', '')),
    ('verweis', 'kopie', R(r'new List<\w+>\((\w+)\)', r'\1')), ('linq', 'filter', nur(r'\.Where\(', R(r' > ', ' < '))), ('linq', 'reihe', R(r'\.OrderBy\(', '.OrderByDescending(')), ('linq', 'reihe', R(r'\.OrderByDescending\(', '.OrderBy(')), ('async', 'await', R(r'\bawait ', '')),
]
def kandidaten(q, code):
    zs, out = code.split('\n'), []
    if re.search(r'Random|DateTime|Stopwatch|\bwhile\b|\bdo\b|Task\.Delay\(\d{4}', code) or not 2 <= len([z for z in zs if z.strip()]) <= 26: grob = False
    else: grob = True
    for n, z in enumerate(zs):
        if not z.strip() or z.strip()[:2] == '//': continue
        for w, art, f in MUT:
            if not grob and w not in ('zeichen', 'namen', 'typen', 'text'): continue
            neu = f(z)
            if neu != z: out.append([w, art, n, neu])
    out.sort(key=lambda m: zlib.crc32(f"{q['id']}{m}".encode()))   # immer dieselbe Auswahl
    je, wahl = {}, []
    for m in out:
        if je.get(m[0], 0) < 3: je[m[0]] = je.get(m[0], 0) + 1; wahl.append(m)
    return wahl[:14]
def waehle(q, gut):
    """höchstens 4 je Aufgabe, erst die Schwächen dieser Aufgabe, jede Schwäche einmal; reine Tippfehler nur einmal"""
    gut.sort(key=lambda m: (q['w'].index(m[0]) if m[0] in q['w'] else 9, m[0] in ('zeichen', 'namen')))
    out, da = [], set()
    for m in gut:
        g = 'tipp' if m[0] in ('zeichen', 'namen') else m[0]
        if g not in da: da.add(g); out.append(m)
    return out[:4]
