#!/usr/bin/env python3
# Verstehen bauen: tools/dev/inhalt/warum.txt, duell.txt, bild.txt → js/dev/verstehen.json (unter einer Minute)
#   warum.txt  @id | Titel | Lektion · ? Auswahl (+ richtig, zweimal - falsch # Grund) · > Ausgabe eintippen (mit Code) · ! Erklärung · w Auftrag in eigenen Worten · c Punkt der Checkliste
#   duell.txt  @id | A | B | Lektion · k Kernsatz · a / b Fall | Grund · % Programm (Startcode, Lösung, < Eingaben, m Regex | Hinweis, ! Tipp)
#   bild.txt   @id | Titel | Lektion · Code · ! Merksatz. Die Fragen dazu leitet js/dev/speicher.js aus dem Speicherbild ab.
import json, os, re, subprocess, sys
HIER = os.path.dirname(os.path.abspath(__file__)); ZIEL = os.path.join(HIER, '../../js/dev/verstehen.json'); sys.path.insert(0, HIER)
import themen
kurs = json.load(open(os.path.join(HIER, '../../js/dev/kurs.json'), encoding='utf8')); LEK = {l['id']: l for k in kurs['kapitel'] for l in k['l']}
fehler, auftr, nach = [], [], []
def lesen(datei):
    """Zeilen als (Zeichen, Text), Code-Blöcke als ('```', code)"""
    out, code = [], None
    for z in open(os.path.join(HIER, 'inhalt', datei), encoding='utf8').read().split('\n'):
        if z.startswith('```'):
            if code is None: code = []
            else: out.append(('```', '\n'.join(code))); code = None
        elif code is not None: code.append(z)
        elif z.startswith('@'): out.append(('@', [x.strip() for x in z[1:].split(' | ')]))
        elif re.match(r'^\S ', z): out.append((z[0], z[2:]))
        elif z.strip(): fehler.append(f'{datei}: nicht verstanden: {z}')
    return out
def lauf(i, code, ein=(), fn=None, spur=False, bild=False): auftr.append({'id': i, 'code': code, 'ein': list(ein), 'spur': spur, 'bild': bild}); nach.append((i, fn))
def lek(i, l):
    if l not in LEK: fehler.append(f'{i}: Lektion {l} gibt es nicht')
    return l
art = lambda l: [themen.LEK[l]] if l in themen.LEK else ['handwerk']
def laeuft(i, r):
    if not r['ok']: fehler.append(f"{i}: läuft nicht: {r['fehler'][:1] or r['absturz']}")
    return r['ok']

warum = []
for z, t in lesen('warum.txt'):
    if z == '@': d = {'id': t[0], 't': t[1], 'lek': lek(t[0], t[2]), 'q': [], 'c': []}; warum.append(d)
    elif z in '?>': d['q'].append({'a': 'wahl' if z == '?' else 'ausgabe', 'f': t}); d['q'][-1]['w'] = art(d['lek'])
    elif z == '+': d['q'][-1]['o'] = [t]; d['q'][-1]['u'] = []
    elif z == '-':
        a, b = t.rsplit(' # ', 1) if ' # ' in t else (t, None); d['q'][-1]['o'].append(a); d['q'][-1]['u'].append(b)
        if not b: fehler.append(f"{d['id']}: Grund fehlt bei „{a}“")
    elif z == '```': d['q'][-1]['c'] = t
    elif z == '!': d['q'][-1]['e'] = t
    elif z == 'w': d['w'] = t
    elif z == 'c': d['c'].append(t)
    else: fehler.append(f"warum.txt {d['id']}: {z} {t}")
for d in warum:
    if not 3 <= len(d['q']) <= 5 or 'w' not in d or len(d['c']) != 3: fehler.append(f"{d['id']}: 3 bis 5 Fragen, Auftrag und 3 Punkte nötig")
    for n, q in enumerate(d['q']):
        i = f"{d['id']}.{n}"
        if 'e' not in q: fehler.append(i + ': Erklärung fehlt')
        if q['a'] == 'wahl' and (len(q.get('o', [])) != 3 or len(set(q['o'])) != 3): fehler.append(i + ': drei verschiedene Antworten bitte')
        if q['a'] == 'ausgabe':
            def fn(i, r, q=q):
                if laeuft(i, r):
                    q['x'] = '\n'.join(z.rstrip() for z in r['aus'].split('\n')).rstrip('\n')
                    if not q['x']: fehler.append(i + ': gibt nichts aus')
                    if r['spur'] and 2 < len(r['spur']) <= 40: q['p'] = r['spur']
            lauf('w.' + i, q['c'], fn=fn, spur=True)

duell = []
for z, t in lesen('duell.txt'):
    if z == '@': d = {'id': t[0], 'a': t[1], 'b': t[2], 'lek': lek(t[0], t[3]), 'f': []}; duell.append(d)
    elif z == 'k': d['k'] = t
    elif z in 'ab': x, g = t.rsplit(' | ', 1); d['f'].append([z, x, g])
    elif z == '%': d['q'] = {'a': 'code', 'f': t, 'w': art(d['lek']), 't': []}
    elif z == '```': d['q']['l' if 's' in d['q'] else 's'] = t
    elif z == '<': d['q']['t'].append({'ein': t.split(' ; ')})
    elif z == 'm': d['q'].setdefault('r', []).append(t.rsplit(' | ', 1))
    elif z == '!': d['q']['e'] = t
    else: fehler.append(f"duell.txt {d['id']}: {z} {t}")
for d in duell:
    q, i = d['q'], d['id']; je = [sum(x[0] == s for x in d['f']) for s in 'ab']
    if je != [3, 3]: fehler.append(f'{i}: je 3 Fälle, nicht {je}')
    if 'k' not in d or 'e' not in q or not q['t']: fehler.append(i + ': Kernsatz, Tipp und Eingaben nötig')
    besteht = {'x': all(re.search(rx, q['s']) for rx, _ in q.get('r', []))}
    for rx, _ in q.get('r', []):
        if not re.search(rx, q['l']): fehler.append(f'{i}: Lösung erfüllt {rx} nicht')
    for n, t in enumerate(q['t']):
        def fl(i, r, t=t):
            if laeuft(i, r): t['aus'] = r['aus'].rstrip('\n')
        lauf(f'd.{i}.{n}', q['l'], t['ein'], fl)
        def fs(ii, r, t=t, b=besteht, i=i, letzte=n == len(q['t']) - 1):
            if not r['ok'] or r['aus'].rstrip('\n') != t.get('aus'): b['x'] = False
            if letzte and b['x']: fehler.append(i + ': Startcode besteht schon')
        lauf(f'd.{i}.{n}s', q['s'], t['ein'], fs)

bild = []
for z, t in lesen('bild.txt'):
    if z == '@': d = {'id': t[0], 't': t[1], 'lek': lek(t[0], t[2])}; bild.append(d)
    elif z == '```': d['c'] = t
    elif z == '!': d['e'] = t
    else: fehler.append(f"bild.txt {d['id']}: {z} {t}")
for d in bild:
    d['w'] = art(d['lek'])
    def fn(i, r, d=d):
        if laeuft(i, r):
            d['x'] = r['aus'].rstrip('\n'); d['p'] = r['spur']
            if not r['spur']: fehler.append(f"{i}: kein Speicherbild: {r['spurFehler']}")
            elif len(r['spur']) > 40: fehler.append(f"{i}: {len(r['spur'])} Schritte sind zu viele")
    lauf('b.' + d['id'], d['c'], fn=fn, spur=True, bild=True)

for l in (warum, duell, bild):
    if len({d['id'] for d in l}) != len(l): fehler.append('doppelte id')
p = subprocess.run(['dotnet', 'run', '--project', os.path.join(HIER, 'pruefer'), '-c', 'Release'], input='\n'.join(json.dumps(a, ensure_ascii=False) for a in auftr) + '\n', capture_output=True, text=True, encoding='utf8')
erg = {r['id']: r for r in (json.loads(z) for z in p.stdout.split('\n') if z.startswith('{'))}
if len(erg) != len(auftr): fehler.append(f'Prüfer: {len(erg)} von {len(auftr)} {p.stdout[-300:]} {p.stderr[-500:]}')
for i, fn in nach:
    if i in erg: fn(i, erg[i])
if fehler: print(f'{len(fehler)} FEHLER', *fehler, sep='\n  '); sys.exit(1)
json.dump({'warum': warum, 'duell': duell, 'bild': bild}, open(ZIEL, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(f'{len(warum)} Warum-Ketten, {len(duell)} Duelle, {len(bild)} Speicherbilder, {len(auftr)} Programme geprüft, {os.path.getsize(ZIEL) // 1024} KB')
if '-v' in sys.argv:
    for d in warum:
        for n, q in enumerate(d['q']):
            if q['a'] == 'ausgabe': print(f"{d['id']}.{n}".ljust(18), repr(q['x']), '|', q['e'][:90])
    for d in duell: print(d['id'].ljust(18), [t['aus'] for t in d['q']['t']])
    for d in bild: print(d['id'].ljust(18), repr(d['x']), len(d['p']), 'Schritte')
