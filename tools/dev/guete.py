#!/usr/bin/env python3
# Güte der Programmier-Aufgaben: Merken die Tests, wenn in der Lösung ein Fehler steckt? (ca. 1 Minute)
#   python3 tools/dev/guete.py        Bericht über alle Aufgaben: Kurs, Duelle, Blind Coding
#   Überlebt ein eingebauter Fehler alle Tests, sind die Tests zu schwach, oder der Umbau ändert wirklich nichts (dann in inhalt/harmlos.txt eintragen).
import json, os, subprocess, sys
HIER = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HIER); JS = os.path.join(HIER, '../../js/dev')
import mutanten
lade = lambda f: json.load(open(os.path.join(JS, f), encoding='utf8')) if os.path.exists(os.path.join(JS, f)) else {}
HARMLOS = set(open(os.path.join(HIER, 'inhalt/harmlos.txt'), encoding='utf8').read().split('\n')) if os.path.exists(os.path.join(HIER, 'inhalt/harmlos.txt')) else set()
def aufgaben():
    for k in lade('kurs.json')['kapitel']:
        for l in k['l']:
            for q in l['q']:
                if q['a'] == 'code': yield q['id'], q
    for d in lade('verstehen.json').get('duell', []): yield 'duell.' + d['id'], d['q']
    for d in lade('fabrik.json').get('blind', []): yield 'blind.' + d['id'], {**d, 'a': 'code'}
def pruefen(auftr):
    erg, rest = {}, auftr
    while rest:   # manche Fehler reißen den Prüfer mit: dahinter weitermachen
        p = subprocess.run(['dotnet', 'run', '--project', os.path.join(HIER, 'pruefer'), '-c', 'Release'], input='\n'.join(json.dumps(a, ensure_ascii=False) for a in rest) + '\n', capture_output=True, text=True, encoding='utf8')
        for z in p.stdout.split('\n'):
            if z.startswith('{'): r = json.loads(z); erg[r['id']] = r
        n = next((i for i, a in enumerate(rest) if a['id'] not in erg), len(rest)); rest = rest[n + 1:]
    return erg
def main():
    auftr, wo = [], {}
    for i, q in aufgaben():
        for n, m in enumerate(mutanten.kandidaten({'id': i, **q}, q['l'])):
            if m[0] in ('zeichen', 'namen'): continue
            zs = q['l'].split('\n'); alt = zs[m[2]].strip(); zs[m[2]] = m[3]
            for t, test in enumerate(q['t']): auftr.append({'id': f'{i}~{n}~{t}', 'code': '\n'.join(zs), 'ein': test['ein'], 'spur': False})
            wo[f'{i}~{n}'] = (i, q, m, alt)
    erg = pruefen(auftr); lebt = []
    for k, (i, q, m, alt) in wo.items():
        rs = [erg.get(f'{k}~{t}') for t in range(len(q['t']))]
        if None in rs or any(r['fehler'] or r['absturz'] for r in rs): continue
        import re
        if any(r['aus'].rstrip('\n') != t['aus'] for r, t in zip(rs, q['t'])) or any(not re.search(rx, '\n'.join([*q['l'].split('\n')[:m[2]], m[3], *q['l'].split('\n')[m[2] + 1:]])) for rx, _ in q.get('r', [])): continue
        z = f'{i} | {alt} | {m[3].strip()}'
        if z not in HARMLOS: lebt.append((i, len(q['t']), z))
    n = len({i for i, _ in aufgaben()}); print(f'{n} Aufgaben, {len(wo)} eingebaute Fehler, {len(lebt)} bleiben unbemerkt in {len({x[0] for x in lebt})} Aufgaben')
    for x in lebt: print(f'  [{x[1]} Tests] {x[2]}')
    return 1 if lebt else 0
if __name__ == '__main__': sys.exit(main())
