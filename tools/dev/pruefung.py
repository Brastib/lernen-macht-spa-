#!/usr/bin/env python3
# Standortprüfung bauen: tools/dev/inhalt/pruefung.txt → js/dev/pruefung.json (dauert unter einer Minute)
# Diese Aufgaben werden nie zum Üben benutzt. Jede gibt es in 3 gleich schweren Fassungen: §name§ im Text, dazu drei Zeilen „= name=Wert ; …“.
# Geprüft wird mit dem echten Compiler: Lösung läuft, Startcode besteht nicht, die Fassungen haben verschiedene Antworten.
import json, os, re, subprocess, sys
HIER = os.path.dirname(os.path.abspath(__file__)); ZIEL = os.path.join(HIER, '../../js/dev/pruefung.json')
kurs = json.load(open(os.path.join(HIER, '../../js/dev/kurs.json'), encoding='utf8')); KAP = {l['id']: n for n, k in enumerate(kurs['kapitel']) for l in k['l']}; W = {l['id']: next((q['w'][0] for q in l['q']), 'handwerk') for k in kurs['kapitel'] for l in k['l']}
fehler, fam, cur, code = [], [], None, None
for z in open(os.path.join(HIER, 'inhalt/pruefung.txt'), encoding='utf8').read().split('\n'):
    if z.startswith('```'):
        if code is None: code = []
        else: cur['c'].append('\n'.join(code)); code = None
    elif code is not None: code.append(z)
    elif z.startswith('@'): lek = z[1:]
    elif re.match(r'[>%] ', z): cur = {'lek': lek, 'a': {'>': 'ausgabe', '%': 'code'}[z[0]], 'f': z[2:], 'c': [], 'm': [], 'ein': [], 'w': []}; fam.append(cur)
    elif z.startswith('m '): cur['m'].append(z[2:].rsplit(' | ', 1))
    elif z.startswith('< '): cur['ein'].append(z[2:].split(' ; '))
    elif z.startswith('= '): cur['w'].append(dict(x.split('=', 1) for x in z[2:].split(' ; ')))
    elif z.strip(): fehler.append('Zeile nicht verstanden: ' + z)
auftr, out = [], []
for f in fam:
    i = f"pr.{f['lek']}.{'c' if f['a'] == 'code' else 'a'}"
    if f['lek'] not in KAP: fehler.append(i + ': Lektion gibt es nicht'); continue
    if len(f['w']) != 3: fehler.append(i + ': drei Fassungen bitte')
    e = {'id': i, 'lek': f['lek'], 'kap': KAP[f['lek']], 'a': f['a'], 'v': []}; out.append(e)
    for n, w in enumerate(f['w']):
        s = lambda t: re.sub(r'§(\w+)§', lambda m: w[m[1]], t); v = {'id': f'{i}.{n}', 'a': f['a'], 'f': s(f['f']), 'w': [W[f['lek']]]}; e['v'].append(v)
        if f['a'] == 'ausgabe': v['c'] = s(f['c'][0]); auftr.append((v['id'], v['c'], []))
        else:
            v['s'], v['l'] = map(s, f['c']); v['t'] = [{'ein': [s(x) for x in t]} for t in f['ein']] or [{'ein': []}]
            if f['m']: v['r'] = [[a, b] for a, b in f['m']]
            for a, _ in f['m']:
                if not re.search(a, v['l']): fehler.append(f"{v['id']}: Lösung erfüllt {a} nicht")
            for k, t in enumerate(v['t']): auftr += [(f"{v['id']}#{k}", v['l'], t['ein']), (f"{v['id']}s{k}", v['s'], t['ein'])]
p = subprocess.run(['dotnet', 'run', '--project', os.path.join(HIER, 'pruefer'), '-c', 'Release'], input='\n'.join(json.dumps({'id': i, 'code': c, 'ein': e, 'spur': False}, ensure_ascii=False) for i, c, e in auftr) + '\n', capture_output=True, text=True, encoding='utf8')
erg = {r['id']: r for r in (json.loads(z) for z in p.stdout.split('\n') if z.startswith('{'))}
if len(erg) != len(auftr): fehler.append(f'Prüfer: {len(erg)} von {len(auftr)} {p.stderr[-500:]}')
gut = lambda i: (r := erg.get(i)) and r['ok']; aus = lambda i: erg[i]['aus'].rstrip('\n')
for e in out:
    ant = []
    for v in e['v']:
        if v['a'] == 'ausgabe':
            if not gut(v['id']): fehler.append(f"{v['id']}: läuft nicht {erg.get(v['id'])}"); continue
            v['x'] = aus(v['id']); ant.append(v['x'])
        else:
            start = all(re.search(a, v['s']) for a, _ in v.get('r', []))
            for k, t in enumerate(v['t']):
                if not gut(f"{v['id']}#{k}"): fehler.append(f"{v['id']}#{k}: Lösung läuft nicht {erg.get(v['id'] + '#' + str(k))}"); continue
                t['aus'] = aus(f"{v['id']}#{k}"); start = start and gut(f"{v['id']}s{k}") and aus(f"{v['id']}s{k}") == t['aus']
            if start: fehler.append(v['id'] + ': Startcode besteht schon')
            ant.append(json.dumps([v['l'], v['t']]))
    if len(set(ant)) != len(ant): fehler.append(e['id'] + f': Fassungen haben gleiche Antworten {ant if e["a"] == "ausgabe" else ""}')
ids = [e['id'] for e in out]
if len(set(ids)) != len(ids): fehler.append('doppelt: ' + str({i for i in ids if ids.count(i) > 1}))
fehlt = [n + 1 for n in range(len(kurs['kapitel'])) if not any(e['kap'] == n for e in out)]
if fehlt: fehler.append(f'Kapitel ohne Prüfaufgabe: {fehlt}')
if fehler: print(f'{len(fehler)} FEHLER', *fehler, sep='\n  '); sys.exit(1)
json.dump(out, open(ZIEL, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(f"{len(out)} Prüfaufgaben in je 3 Fassungen, {sum(e['a'] == 'code' for e in out)} zum Programmieren, {len(auftr)} Programme geprüft, {os.path.getsize(ZIEL) // 1024} KB")
