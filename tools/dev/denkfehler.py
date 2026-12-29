#!/usr/bin/env python3
# Denkfehler bauen: tools/dev/inhalt/denkfehler.txt → js/dev/denkfehler.json (unter einer Minute)
#   @id | Satz, den man fälschlich glaubt | Lektion | Fehlerarten (fehler.js) | Spuren: eingebaute Fehler (mutanten.py), Compiler-Nummern, Abstürze
#   d warum man so denkt · r wie es wirklich ist · b Merkhilfe
#   je 3 Aufgaben: „: namen“, Code, f Antwort bei diesem Denkfehler, e Erklärung, 3 Zeilen „= Werte“ (Fassung 1 Nachfrage, 2 Training, 3 Kontrolle)
#   §name§ wird ersetzt, {{…}} wird gerechnet. Geprüft: Programm läuft, Denkfehler-Antwort ist falsch, Fassungen sind verschieden.
import json, os, re, subprocess, sys
HIER = os.path.dirname(os.path.abspath(__file__)); ZIEL = os.path.join(HIER, '../../js/dev/denkfehler.json'); sys.path.insert(0, HIER)
import mutanten
kurs = json.load(open(os.path.join(HIER, '../../js/dev/kurs.json'), encoding='utf8')); LEK = {l['id'] for k in kurs['kapitel'] for l in k['l']}
ARTEN = set(re.findall(r"(\w+): \['", re.search(r'export const ARTEN = \{(.*?)\n\};', open(os.path.join(HIER, '../../js/dev/fehler.js'), encoding='utf8').read(), re.S)[1])); WAS = {m[1] for m in mutanten.MUT}
fehler, out, cur, fam, teil = [], [], None, None, None
for z in open(os.path.join(HIER, 'inhalt/denkfehler.txt'), encoding='utf8').read().split('\n'):
    if teil == 'c' and z[:2] != 'f ': fam['c'].append(z); continue
    if z.startswith('@'):
        t = [x.strip() for x in z[1:].split('|')] + ['']; cur = {'id': t[0], 't': t[1], 'lek': t[2], 'w': t[3].split(), 'sp': t[4].split(), 'q': []}; out.append(cur); teil = None
    elif re.match(r'[drb] ', z): cur[z[0]] = z[2:]
    elif z.startswith(':'): fam = {'n': z[1:].split(), 'c': [], 'v': []}; cur['q'].append(fam); teil = 'c'
    elif z.startswith('f '): fam['f'] = z[2:]; teil = None
    elif z.startswith('e '): fam['e'] = z[2:]
    elif z.startswith('= '): fam['v'].append([x.strip() for x in z[2:].split(' | ')])
    elif z.strip(): fehler.append('Zeile nicht verstanden: ' + z)
def setze(t, w):
    zahl = {k: int(v) if re.fullmatch(r'-?\d+', v) else v for k, v in w.items()}
    t = re.sub(r'\{\{(.+?)\}\}', lambda m: str(eval(m[1], {**zahl, 'range': range, 'sum': sum, 'max': max, 'str': str}, {})), t)
    return re.sub(r'§(\w+)§', lambda m: w[m[1]], t)
auftr, ziel = [], []
for d in out:
    if d['lek'] not in LEK: fehler.append(f"{d['id']}: Lektion {d['lek']} gibt es nicht")
    for a in d['w']:
        if a not in ARTEN: fehler.append(f"{d['id']}: Fehlerart {a} gibt es nicht")
    for s in d['sp']:
        if s not in WAS and not re.fullmatch(r'CS\d{4}|\w+Exception', s): fehler.append(f"{d['id']}: Spur {s} gibt es nicht")
    if len(d['q']) != 3 or any(k not in d for k in 'drb'): fehler.append(d['id'] + ': drei Aufgaben und d, r, b nötig')
    e = {k: d[k] for k in ('id', 't', 'lek', 'w', 'sp', 'd', 'r', 'b')}; e['q'] = []; ziel.append(e)
    for n, f in enumerate(d['q']):
        if len(f['v']) != 3 or any(len(v) != len(f['n']) for v in f['v']): fehler.append(f"{d['id']}.{n}: drei Zeilen mit je {len(f['n'])} Werten"); continue
        fs = []; e['q'].append(fs)
        for m, v in enumerate(f['v']):
            w = dict(zip(f['n'], v))
            try: q = {'c': setze('\n'.join(f['c']), w), 'f': setze(f['f'], w).replace('\\n', '\n'), 'e': setze(f['e'], w)}
            except Exception as x: fehler.append(f"{d['id']}.{n}.{m}: {x}"); continue
            fs.append(q); auftr.append((f"{d['id']}.{n}.{m}", q))
p = subprocess.run(['dotnet', 'run', '--project', os.path.join(HIER, 'pruefer'), '-c', 'Release'], input='\n'.join(json.dumps({'id': i, 'code': q['c'], 'ein': [], 'spur': True}, ensure_ascii=False) for i, q in auftr) + '\n', capture_output=True, text=True, encoding='utf8')
erg = {r['id']: r for r in (json.loads(z) for z in p.stdout.split('\n') if z.startswith('{'))}
if len(erg) != len(auftr): fehler.append(f'Prüfer: {len(erg)} von {len(auftr)} {p.stderr[-500:]}')
norm = lambda s: re.sub(r'^(true|false)$', lambda m: m[1].lower(), re.sub(r'\s+', ' ', s).strip(), flags=re.I)   # wie in aufgaben.js
spuren = 0
for i, q in auftr:
    r = erg.get(i)
    if not r or not r['ok']: fehler.append(f"{i}: läuft nicht {r and (r['fehler'] or r['absturz'])}"); continue
    q['x'] = '\n'.join(z.rstrip() for z in r['aus'].split('\n')).rstrip('\n')
    if not q['x'].strip(): fehler.append(i + ': gibt nichts aus')
    if norm(q['x']) == norm(q['f']) and q['x'].count('\n') == q['f'].count('\n'): fehler.append(f"{i}: Denkfehler-Antwort ist richtig: {q['x']!r}")
    if r.get('spur') and len(r['spur']) <= 40: q['p'] = r['spur']; spuren += 1
for d in ziel:
    for n, fs in enumerate(d['q']):
        if len({q['c'] for q in fs}) != len(fs): fehler.append(f"{d['id']}.{n}: Fassungen gleich")
if len({d['id'] for d in ziel}) != len(ziel): fehler.append('doppelte id')
if fehler: print(f'{len(fehler)} FEHLER', *fehler, sep='\n  '); sys.exit(1)
json.dump(ziel, open(ZIEL, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(f'{len(ziel)} Denkfehler, {len(auftr)} Programme geprüft, {spuren} mit Schritt-Ansicht, {os.path.getsize(ZIEL) // 1024} KB')
if '-v' in sys.argv:
    for i, q in auftr:
        if i.endswith('.0'): print(i.ljust(20), repr(q['x']).ljust(28), 'Denkfehler:', repr(q['f']))
