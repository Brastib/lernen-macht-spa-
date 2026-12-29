#!/usr/bin/env python3
# Aufgaben-Fabrik bauen und prüfen: tools/dev/inhalt/blind.txt, entscheiden.txt → js/dev/fabrik.json (ca. 1 Minute)
#   blind.txt        @id | Lektionen · Auftrag · ```Lösung``` · < Eingaben | Name des Tests (der erste ist das sichtbare Beispiel) · m Regex | Hinweis · ! Tipp
#   entscheiden.txt  @id | Lektionen · f Lage · + richtige Wahl · - andere Wahl # warum hier nicht · g guter Grund · n kein guter Grund # warum · ! wann es anders wäre
#   Danach würfelt js/dev/fabrik.js über tools/dev/fabrikprobe.mjs 600 Aufgaben. Der echte Compiler muss überall dasselbe ausrechnen.
import json, os, re, subprocess, sys
HIER = os.path.dirname(os.path.abspath(__file__)); ZIEL = os.path.join(HIER, '../../js/dev/fabrik.json'); sys.path.insert(0, HIER)
import guete
kurs = json.load(open(os.path.join(HIER, '../../js/dev/kurs.json'), encoding='utf8')); LEK = {l['id']: l for k in kurs['kapitel'] for l in k['l']}; fehler = []
def kopf(z, datei):
    i, l = [x.strip() for x in z[1:].split('|')]; ls = l.split()
    for x in ls:
        if x not in LEK: fehler.append(f'{datei} {i}: Lektion {x} gibt es nicht')
    return {'id': i, 'lek': ls}
blind, code = [], None
for z in open(os.path.join(HIER, 'inhalt/blind.txt'), encoding='utf8').read().split('\n'):
    if code is not None:
        if z.startswith('```'): d['l'] = '\n'.join(code); code = None
        else: code.append(z)
    elif z.startswith('@'): d = {**kopf(z, 'blind.txt'), 'f': '', 't': []}; blind.append(d)
    elif z.startswith('```'): code = []
    elif z.startswith('< '): ein, n = z[2:].rsplit(' | ', 1); d['t'].append({'ein': ein.split(' ; '), 'name': n})
    elif z.startswith('m '): d.setdefault('r', []).append(z[2:].rsplit(' | ', 1))
    elif z.startswith('! '): d['e'] = z[2:]
    elif z.strip(): d['f'] += ('\n' if d['f'] else '') + z
wahl = []
for z in open(os.path.join(HIER, 'inhalt/entscheiden.txt'), encoding='utf8').read().split('\n'):
    if z.startswith('@'): d = {**kopf(z, 'entscheiden.txt'), 'o': [], 'u': [], 'g': []}; wahl.append(d)
    elif z[:2] == 'f ': d['f'] = z[2:]
    elif z[:2] == '! ': d['e'] = z[2:]
    elif z[:2] == '+ ': d['o'].insert(0, z[2:])
    elif z[:2] == '- ': a, b = z[2:].rsplit(' # ', 1); d['o'].append(a); d['u'].append(b)
    elif z[:2] == 'g ': d['g'].append([1, z[2:], ''])
    elif z[:2] == 'n ': a, b = z[2:].rsplit(' # ', 1); d['g'].append([0, a, b])
    elif z.strip(): fehler.append('entscheiden.txt: nicht verstanden: ' + z)
for d in wahl:
    if len(d['o']) != 3 or [x[0] for x in d['g']] != [1, 1, 0, 0] or 'e' not in d or 'f' not in d: fehler.append(f"{d['id']}: 3 Möglichkeiten, 2 gute und 2 schlechte Gründe, Lage und Auflösung nötig")
# Blind-Aufträge laufen lassen
erg = guete.pruefen([{'id': f"{d['id']}~{n}", 'code': d['l'], 'ein': t['ein'], 'spur': False} for d in blind for n, t in enumerate(d['t'])])
for d in blind:
    if 'e' not in d or len(d['t']) < 4: fehler.append(f"{d['id']}: Tipp und mindestens 4 Tests nötig")
    for rx, _ in d.get('r', []):
        if not re.search(rx, d['l']): fehler.append(f"{d['id']}: Lösung erfüllt {rx} nicht")
    for n, t in enumerate(d['t']):
        r = erg.get(f"{d['id']}~{n}")
        if not r or not r['ok']: fehler.append(f"{d['id']}~{n}: läuft nicht {r and (r['fehler'][:1] or r['absturz'])}")
        else: t['aus'] = r['aus'].rstrip('\n')
    if len({t.get('aus') for t in d['t']}) < 2: fehler.append(f"{d['id']}: alle Tests geben dasselbe aus")
if fehler: print(f'{len(fehler)} FEHLER', *fehler, sep='\n  '); sys.exit(1)
json.dump({'blind': blind, 'wahl': wahl}, open(ZIEL, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
# Gewürfelte Aufgaben gegen den Compiler
p = subprocess.run(['node', os.path.join(HIER, 'fabrikprobe.mjs'), *(a for a in sys.argv[1:] if a.isdigit())], capture_output=True, text=True, encoding='utf8')
if p.returncode: print(p.stderr[-1500:]); sys.exit(1)
probe = json.loads(p.stdout); erg = guete.pruefen([{'id': f'{n}~{i}', 'code': q['l'], 'ein': t['ein'], 'spur': False} for n, q in enumerate(probe) for i, t in enumerate(q['t'])]); falsch = []
for n, q in enumerate(probe):
    for i, t in enumerate(q['t']):
        r = erg.get(f'{n}~{i}')
        if not r or not r['ok'] or r['aus'].rstrip('\n') != t['aus']: falsch.append((q['id'], t['ein'], t['aus'], r and (r['aus'] or r['fehler'][:1] or r['absturz'])))
print(f"{len(blind)} Blind-Aufträge, {len(wahl)} Entscheidungen, {len(probe)} gewürfelte Aufgaben mit {sum(len(q['t']) for q in probe)} Läufen, {len(falsch)} Abweichungen, {os.path.getsize(ZIEL) // 1024} KB")
for f in falsch[:12]: print('  ', *f, sep=' | ')
if '-v' in sys.argv:
    for d in blind: print(d['id'].ljust(14), [t['aus'] for t in d['t']])
sys.exit(bool(falsch))
