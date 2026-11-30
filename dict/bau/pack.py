# Packt die Ergebnisse von spell.py / lex.py in die App-Dateien (dict/*-1.*). Im Repo-Ordner ausführen.
import json
O = 'dict/'
for l in ['de', 'en']:
    w = json.load(open(f'/tmp/build/{l}-words.json'))
    b = {}
    for k, z in w.items(): b.setdefault(z, []).append(k)
    with open(O + f'{l}-words-1.txt', 'w') as f:
        for z in sorted(b, reverse=True): f.write(f"{z}\t{' '.join(sorted(b[z]))}\n")
    lx = json.load(open(f'/tmp/build/{l}-lex.json'))
    if l == 'de':
        lw = {}
        for k, z in w.items(): lw[k.lower()] = max(lw.get(k.lower(), 0), z)
        lx['infl'] = {k: v for k, v in lx['infl'].items() if lw.get(k, 0) >= 18}
    json.dump(lx, open(O + f'{l}-lex-1.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# Typische englische Tippfehler: nur eindeutige, deren Ziel häufig ist
# (en-miss.json entsteht aus @cspell/dict-en-common-misspellings: "falsch->richtig", nur ein Vorschlag, falsch nicht in der Liste)
ew = json.load(open('/tmp/build/en-words.json'))
m = {k: v for k, v in json.load(open('/tmp/build/en-miss.json')).items() if ew.get(v, 0) >= 30}
json.dump(m, open(O + 'en-miss-1.json', 'w'), separators=(',', ':'))
