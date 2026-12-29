#!/usr/bin/env python3
# Dev-Schule bauen: tools/dev/inhalt/*.txt → js/dev/kurs.json
# Jedes Beispiel und jede Aufgabe läuft durch den echten C#-Compiler (pruefer/). Stimmt etwas nicht, bricht der Bau ab.
# Format steht in docs/dev-schule.md. Braucht das .NET 10 SDK (dotnet im PATH).
import glob, itertools, json, os, re, subprocess, sys
import mutanten, themen, voraus
HIER = os.path.dirname(os.path.abspath(__file__)); ZIEL = os.path.join(HIER, '../../js/dev/kurs.json')
FRAGE = re.compile(r'^(\?|>|_|=|\*[rl]?|%) (.*)')
ART = {'?': 'wahl', '>': 'ausgabe', '_': 'luecke', '=': 'ordnen', '*': 'fehler', '*r': 'fehler', '*l': 'fehler', '%': 'code'}
LUECKE = re.compile(r'\[\[(?!\[)(.+?)\]\]')
fehler, offen = [], []; SPICK = {}; TEIL = '--teil' in sys.argv   # --teil: Themenkarte darf Lücken haben
NUR = next((a[6:].split(',') for a in sys.argv if a.startswith('--nur=')), None)   # --nur=20,21: nur diese Kapitel prüfen, nichts schreiben

def karten(zeilen):
    """Text → Karten aus Teilen [art, inhalt]"""
    out, teile, absatz, code = [], [], [], None
    def fertig():
        if absatz: teile.append(['p', '\n'.join(absatz)]); absatz.clear()
    merk = None
    for z in zeilen:
        if z.startswith('```'):
            if code is None: fertig(); code = []; art = 't' if z[3:].strip() else 'c'   # ```text = Datei zum Anschauen (xml, yaml, Befehle), wird nicht übersetzt
            else: teile.append([art, '\n'.join(code)]); code = None
        elif code is not None: code.append(z)
        elif z.strip() == '---': fertig(); out.append(teile); teile = []
        elif re.match(r'^[ixkwu] \S', z):
            fertig()
            if z[0] == 'k': merk = z[2:]
            else: teile.append([z[0], z[2:]])
        elif z.strip(): absatz.append(z)
    fertig(); out.append(teile)
    # Vergleich gehört zur ersten Karte, der typische Fehler zur letzten
    bild = [t for k in out for t in k if t[0] == 'i']; pc = [t for k in out for t in k if t[0] in 'wu']
    out = [[t for t in k if t[0] not in 'iwu'] for k in out]
    out[0] += bild; out[-1] += pc   # w = „Am PC“: Schritte für Visual Studio
    return [k for k in out if k], merk

def lesen():
    plus, cur = {}, None
    for z in open(os.path.join(HIER, 'inhalt/plus.txt'), encoding='utf8').read().split('\n'):
        if z.startswith('@'): cur = plus.setdefault(z[1:], [])
        elif z: cur.append(z)
    mehr, cur, inc = {}, None, False   # mehr.txt: zusätzliche Aufgaben für bestehende Lektionen, werden hinten angehängt
    for z in open(os.path.join(HIER, 'inhalt/mehr.txt'), encoding='utf8').read().split('\n'):
        m = None if inc else FRAGE.match(z)
        if z.startswith('```'): inc = not inc
        if z.startswith('@') and not inc: cur = mehr.setdefault(z[1:], [])
        elif m: cur.append([m, []])
        elif cur: cur[-1][1].append(z)
    kap = []
    for f in sorted(glob.glob(os.path.join(HIER, 'inhalt/[0-9]*.txt'))):
        lek = None; zaun = None   # zaun: in welchem Code-Block sind wir ('s' = Muster für den Spicker)
        for z in open(f, encoding='utf8').read().split('\n'):
            if z.startswith('```'):
                if zaun is None:
                    zaun = z[3:].strip() or 'c'
                    if zaun == 's': SPICK[lek['id']] = [1, []]; continue
                else:
                    alt, zaun = zaun, None
                    if alt == 's': SPICK[lek['id']][1] = '\n'.join(SPICK[lek['id']][1]); continue
            elif zaun == 's': SPICK[lek['id']][1].append(z); continue
            elif zaun is None and z.startswith('# '):   # Titel | Untertitel | Pfad | braucht Kapitel (ab 1)
                a, b, *m = z[2:].split(' | '); kap.append({'t': a, 'u': b, 'l': []}); lek = None
                if m: kap[-1]['p'] = m[0]; kap[-1]['v'] = [int(x) - 1 for x in m[1].split(',')]
                continue
            elif zaun is None and z.startswith('## '):   # id | Titel | Schwäche
                i, t, *w = z[3:].split(' | '); lek = {'id': i, 't': t, '_': []}; kap[-1]['l'].append(lek)
                if w: themen.LEK[i] = w[0]
                continue
            if lek: lek['_'].append(z)
    for k in kap:
        for l in k['l']:
            zs = l.pop('_'); incode = False; kopf, fr = [], []
            for z in zs:
                m = None if incode else FRAGE.match(z)
                if z.startswith('```'): incode = not incode
                if m: fr.append([m, []])
                elif fr: fr[-1][1].append(z)
                else: kopf.append(z)
            l['k'], l['m'] = karten(kopf + plus.pop(l['id'], []))
            fr += mehr.pop(l['id'], [])
            l['q'] = [frage(l['id'], n, m, r) for n, (m, r) in enumerate(fr)]
    if mehr: fehler.append(f'mehr.txt: unbekannt {list(mehr)}')
    if plus: fehler.append(f'plus.txt: unbekannt {list(plus)}')
    return kap

def frage(lid, n, m, zeilen):
    q = {'id': f'{lid}.{n}', 'a': ART[m[1]], 'f': m[2]}; codes, code = [], None
    q['_z'] = m[1]
    for z in zeilen:
        if z.startswith('```'):
            if code is None: code = []
            else: codes.append('\n'.join(code)); code = None
        elif code is not None: code.append(z)
        elif re.match(r'^[+-] ', z): q.setdefault('o', []).insert(0 if z[0] == '+' else 99, z[2:])
        elif z.startswith('! '): q['e'] = z[2:]
        elif z.startswith('~ '): q['d'] = z[2:].split(' ¦ ') if '¦' in z else re.split(r', (?![^(]*\))', z[2:])
        elif z.startswith('< '): q.setdefault('t', []).append({'ein': z[2:].split(' ; ')})
        elif z.startswith('m '): a, b = z[2:].split(' | ', 1) if z.count(' | ') == 1 else z[2:].rsplit(' | ', 1); q.setdefault('r', []).append([a, b])
        elif z.strip(): q['f'] += '\n' + z
    if q['a'] == 'code': q['s'], q['l'] = codes; q.setdefault('t', [{'ein': []}])
    elif codes: q['c'] = codes[0]
    if 'e' not in q: fehler.append(q['id'] + ': Erklärung fehlt')
    return q

def spick():
    """spick.txt: kurze Muster für den Spicker. '@id !' = Text, kein Code"""
    out, cur = {}, None
    for z in open(os.path.join(HIER, 'inhalt/spick.txt'), encoding='utf8').read().split('\n'):
        if z.startswith('@'): i, *t = z[1:].split(' '); cur = out.setdefault(i, [0 if t else 1, []])
        elif cur: cur[1].append(z)
    return {**{i: [a, '\n'.join(z).strip('\n')] for i, (a, z) in out.items()}, **SPICK}

def prueflauf(auftraege):
    p = subprocess.run(['dotnet', 'run', '--project', os.path.join(HIER, 'pruefer'), '-c', 'Release'], input='\n'.join(json.dumps(a, ensure_ascii=False) for a in auftraege) + '\n', capture_output=True, text=True, encoding='utf8')
    erg = {}
    for z in p.stdout.split('\n'):
        if z.startswith('{'): r = json.loads(z); erg[r['id']] = r
    return erg, p

LAUNE = re.compile(r'Random|Zufall|\.Now|UtcNow|Ticks|Stopwatch|GetTotal|GetHashCode|NewGuid|ProcessorCount|Environment|Collect\(|Thread|Parallel|Task\.Run|WhenAny|DateTime')
def was_wenn(q, test, ms, erg):
    """„Was wäre, wenn?“: Umbauten mit bekannter Wirkung. [[Zeile, neue Zeile, Art, Wirkung, neue Ausgabe]] · Wirkung: x andere Ausgabe, g gleiche, a stürzt ab, c startet nicht"""
    aus = test['aus'].rstrip(); code = q.get('l') if q['a'] == 'code' else q['c']
    klein = lambda t: t.count('\n') < 4 and len(t) <= 70
    if LAUNE.search(code) or not aus or not klein(aus) or code.count('\n') > 22: return None
    out, da, je = [], {aus.strip()}, {}
    for n, m in enumerate(ms):
        r = erg.get(f"{q['id']}~{n}~0")
        if m[0] in ('zeichen', 'namen') or not r or r['absturz'] == 'ZEITLIMIT': continue   # Tippfehler sagen nichts übers Verstehen
        neu = r['aus'].rstrip(); w = 'c' if r['fehler'] else 'a' if r['absturz'] else 'g' if neu == aus else 'x'
        if w == 'x' and (not klein(neu) or not neu.strip() or neu.strip() in da): continue
        if je.get(w, 0) >= (3 if w == 'x' else 1): continue
        je[w] = je.get(w, 0) + 1; da.add(neu.strip()); out.append([m[2], m[3], m[1], w, *([neu] if w == 'x' else [r['absturz']] if w == 'a' else [r['fehler'][0][1]] if w == 'c' else [])])
    return sorted(out, key=lambda x: 'xagc'.index(x[3]))[:4] or None

def kaputt(kap):
    """Fehler in richtige Programme einbauen (mutanten.py) und prüfen, ob sie wirklich etwas kaputt machen"""
    auftr, zu = [], {}
    for k in kap:
        for l in k['l']:
            for q in l['q']:
                code = q.get('l') if q['a'] == 'code' else q.get('c') if q['a'] == 'ausgabe' else None
                if not code: continue
                tests = q['t'] if q['a'] == 'code' else [{'ein': [], 'aus': q['x']}]; zs = code.split('\n')
                for n, m in enumerate(mutanten.kandidaten(q, code)):
                    for t, test in enumerate(tests): auftr.append({'id': f"{q['id']}~{n}~{t}", 'code': '\n'.join([*zs[:m[2]], m[3], *zs[m[2] + 1:]]), 'ein': test['ein'], 'spur': False})
                    zu.setdefault(q['id'], (q, tests, []))[2].append(m)
    # Manche eingebauten Fehler reißen den Prüfer mit (endlose Rekursion): dann hinter dieser Stelle weitermachen
    erg, rest, anz = {}, auftr, 0
    while rest:
        e, _ = prueflauf(rest); erg.update(e); n = next((i for i, a in enumerate(rest) if a['id'] not in e), len(rest)); rest = rest[n + 1:]
    for i, (q, tests, ms) in zu.items():
        gut = []
        for n, m in enumerate(ms):
            rs = [erg.get(f'{i}~{n}~{t}') for t in range(len(tests))]
            if None in rs or any(r['absturz'] == 'ZEITLIMIT' for r in rs): continue
            sym = 'c' if rs[0]['fehler'] else 'a' if any(r['absturz'] for r in rs) else 'x' if any(r['aus'].rstrip('\n') != t['aus'] for r, t in zip(rs, tests)) else None
            if sym == 'c' and m[2] + 1 not in [f[0] for f in rs[0]['fehler']] and m[0] in ('zeichen', 'namen'): continue
            if sym: gut.append([*m, sym])
        # Lese-Aufgaben: Welche falsche Ausgabe gehört zu welchem Umbau? Daraus sagt die App, wie eine falsche Antwort zustande kommt.
        if q['a'] == 'ausgabe':
            g, da = [], {q['x'].strip()}
            for n, m in enumerate(ms):
                r = erg.get(f'{i}~{n}~0'); a = r and r['ok'] and r['aus'].rstrip()
                if a and a.strip() not in da and len(a) <= 60: da.add(a.strip()); g.append([a, m[2], m[3].strip(), m[1]])
            if g: q['g'] = g[:6]
        wn = was_wenn(q, tests[0], ms, erg)
        if wn: q['wn'] = wn
        b = mutanten.waehle(q, gut)
        if b: q['b'] = b; anz += len(b)
    return anz, len(auftr)

def gruende(kap):
    """Warum ist diese Antwort falsch? inhalt/gruende.txt: Aufgabe | Grund zu Antwort 2 | Grund zu Antwort 3, am Ende #Denkfehler"""
    G = {(t := re.split(r' \| ', z))[0]: t[1:] for z in open(os.path.join(HIER, 'inhalt/gruende.txt'), encoding='utf8').read().split('\n') if z.strip()}
    D = set(re.findall(r'^@(\w+) \|', open(os.path.join(HIER, 'inhalt/denkfehler.txt'), encoding='utf8').read(), re.M))
    for q in (q for k in kap for l in k['l'] for q in l['q'] if q['a'] == 'wahl'):
        g = G.pop(q['id'], [])
        if len(g) != len(q['o']) - 1: fehler.append(f"gruende.txt: {q['id']} braucht {len(q['o']) - 1} Gründe"); continue
        q['u'] = [re.sub(r' #\w+$', '', x) for x in g]; d = [(re.findall(r' #(\w+)$', x) or [0])[0] for x in g]
        if any(d): q['ud'] = d
        fehler.extend(f"gruende.txt: {q['id']}: Denkfehler {x} gibt es nicht" for x in d if x and x not in D)
    fehler.extend(f'gruende.txt: Aufgabe {i} gibt es nicht' for i in G)

def main():
    kap = lesen(); auftr = {}; nach = []; muster = spick()
    def lauf(i, code, ein=(), spur=False, fn=None): auftr[i] = {'id': i, 'code': code, 'ein': list(ein), 'spur': spur}; nach.append((i, fn))
    def soll_ok(i, r):
        if not r['ok']: fehler.append(f"{i}: läuft nicht: {r['fehler'][:1] or r['absturz']}"); return False
        return True
    if NUR: kap = [k for k in kap if str(kap.index(k) + 1) in NUR]; muster = {i: m for i, m in muster.items() if any(l['id'] == i for k in kap for l in k['l'])}
    for k in kap:
        for l in k['l']:
            if l['id'] in muster:
                l['r'] = muster.pop(l['id'])
                if l['r'][0]: lauf(l['id'] + '/spick', ('Console.Write("");\n' if re.match(r'(//|abstract|class|interface)', l['r'][1]) else '') + l['r'][1], ['7'] if 'ReadLine' in l['r'][1] else [], fn=lambda i, r: r['fehler'] and all(f[1] == 'CS5001' for f in r['fehler']) or soll_ok(i, r))
            elif not l['id'].startswith('p-'): fehler.append(l['id'] + ': fehlt in spick.txt')
            for a, karte in enumerate(l['k']):
                for b, teil in enumerate(karte):
                    if teil[0] != 'c': continue
                    def fn(i, r, teil=teil):
                        if 'ReadLine' in teil[1] and r['fehler'] == []: return
                        if soll_ok(i, r):
                            teil.append(r['aus'])
                            if r['spur']: teil.append(r['spur'])
                    lauf(f"{l['id']}/k{a}.{b}", teil[1], ['Mia', '7', 'stopp'] if 'ReadLine' in teil[1] else [], True, fn)
            for q in l['q']:
                art, i = q['a'], q['id']; z = q.pop('_z')
                if art == 'ausgabe':
                    def fn(i, r, q=q):
                        if soll_ok(i, r):
                            q['x'] = r['aus'].rstrip('\n')
                            if r['spur'] and len(r['spur']) > 2: q['p'] = r['spur']
                    lauf(i, q['c'], [], True, fn)
                elif art == 'luecke':
                    alts = LUECKE.search(q['c'])[1].split('|') if LUECKE.search(q['c'])[1] not in ('||',) else ['||']
                    q['x'] = alts; teile = LUECKE.split(q['c']); q['c'] = [teile[0], teile[2]]
                    if len(teile) != 3: fehler.append(i + ': genau eine Lücke bitte')
                    for n, a in enumerate(alts): lauf(f'{i}#{n}', teile[0] + a + teile[2], fn=soll_ok)
                    for n, d in enumerate(q.get('d', [])):
                        if d in alts: fehler.append(f'{i}: {d} ist richtig und falsch')
                    if len(q.get('d', [])) != 3: fehler.append(f"{i}: {q.get('d')} nicht 3 falsche")
                    q['_fd'] = [(f'{i}~{n}', teile[0] + d + teile[2]) for n, d in enumerate(q.get('d', []))]
                    ref = {}
                    def r0(ii, r, ref=ref): ref['a'] = r['aus'] if soll_ok(ii, r) else None
                    nach[-len(alts)] = (nach[-len(alts)][0], r0)
                    for ii, c in q.pop('_fd'):
                        def fd(ii, r, ref=ref):
                            if r['ok'] and r['aus'] == ref.get('a'): print('  Hinweis: falsche Wahl geht auch:', ii)
                        lauf(ii, c, fn=fd)
                elif art == 'fehler':
                    zs = q['c'].split('\n'); mk = [n for n, x in enumerate(zs) if x.rstrip().endswith('//!')]
                    if len(mk) != 1: fehler.append(i + ': eine Zeile mit //! markieren'); continue
                    q['x'] = mk[0]; q['c'] = '\n'.join(re.sub(r'\s*//!\s*$', '', x) for x in zs)
                    def fn(i, r, q=q, z=z):
                        if z == '*' and (r['ok'] or q['x'] + 1 not in [f[0] for f in r['fehler']]): fehler.append(f"{i}: Fehler nicht in Zeile {q['x']+1}: {r['fehler'][:2] or 'läuft'}")
                        if z == '*r' and (not r['absturz'] or r['zeile'] != q['x'] + 1): fehler.append(f"{i}: Absturz {r['absturz']} in Zeile {r['zeile']}, markiert {q['x']+1} {r['fehler'][:1]}")
                        if z == '*l': soll_ok(i, r)
                        if z == '*': q['n'] = [f[2] for f in r['fehler'] if f[0] == q['x'] + 1][:1]
                        if z == '*r': q['n'] = [r['absturz']]
                    lauf(i, q['c'], fn=fn)
                elif art == 'ordnen':
                    zs = q['c'].split('\n'); q['c'] = zs; q['x'] = [zs]; ref = {}
                    if len(zs) > 5: fehler.append(i + ': höchstens 5 Zeilen')
                    def fn(ii, r, q=q, ref=ref, zs=zs, i=i):
                        if ii == i: ref['a'] = r['aus'] if soll_ok(ii, r) else None
                    ein = ['Hund'] if 'ReadLine' in '\n'.join(zs) else []
                    lauf(i, '\n'.join(zs), ein, fn=fn)
                    for n, p in enumerate(itertools.permutations(zs)):
                        if list(p) == zs: continue
                        def f2(ii, r, p=list(p), q=q, ref=ref, ein=ein):
                            if not ein and r['ok'] and r['aus'] == ref['a'] and p not in q['x']: q['x'].append(p)
                        lauf(f'{i}#{n}', '\n'.join(p), ein, fn=f2)
                elif art == 'code':
                    st = {'start': all(re.search(rx, q['s']) for rx, _ in q.get('r', []))}   # Pflicht-Muster fehlt im Startcode: dann besteht er auch nicht
                    for rx, _ in q.get('r', []):
                        if not re.search(rx, q['l']): fehler.append(f'{i}: Lösung erfüllt {rx} nicht')
                    for n, t in enumerate(q['t']):
                        def fn(ii, r, t=t):
                            if soll_ok(ii, r): t['aus'] = r['aus'].rstrip('\n')
                        lauf(f'{i}#{n}', q['l'], t['ein'], fn=fn)
                        def fs(ii, r, t=t, st=st, letzte=n == len(q['t']) - 1, i=i):
                            if not r['ok'] or r['aus'].rstrip('\n') != t.get('aus'): st['start'] = False
                            if letzte and st['start']: fehler.append(i + ': Startcode besteht schon')
                        lauf(f'{i}s{n}', q['s'], t['ein'], fn=fs)
                elif art == 'wahl':
                    if len(q.get('o', [])) != 3: fehler.append(i + ': drei Antworten bitte')
    if muster: fehler.append(f'spick.txt: unbekannt {list(muster)}')
    ids = [l['id'] for k in kap for l in k['l']]
    for i in ids:
        if i not in themen.LEK: fehler.append(i + ': Schwäche in themen.py fehlt')
    for i in [] if NUR else [*themen.LEK, *themen.IMBUCH]:
        if i not in ids: fehler.append(f'themen.py: Lektion {i} gibt es nicht')
    # Themenkarte: Jedes Thema braucht eine Lektion mit eigenem Programmieren
    mitcode = {l['id'] for k in kap for l in k['l'] if any(q['a'] == 'code' for q in l['q'])}
    for b, ts in [] if NUR else themen.KARTE.items():
        for t, ls in ts:
            if not ls or any(x not in ids for x in ls): (fehler if not TEIL else offen).append(f'Themenkarte {b}: {t} {[x for x in ls if x not in ids] or "ohne Lektion"}')
            elif not any(x in mitcode for x in ls): (fehler if not TEIL else offen).append(f'Themenkarte {b}: {t} ohne Programmieren')
    for i in ids:
        if i not in mitcode: (fehler if not TEIL else offen).append(i + ': keine Programmieraufgabe')
    if not NUR and not TEIL: fehler.extend(voraus.pruefe(kap)); gruende(kap)
    if offen: print(f'{len(offen)} noch offen')
    if len(set(ids)) != len(ids): fehler.append('doppelte Lektion')
    erg, p = prueflauf([auftr[i] for i, _ in nach])
    if len(erg) != len(auftr): fehler.append(f'Prüfer: {len(erg)} von {len(auftr)}\n{p.stdout[-600:]}\n{p.stderr[-800:]}')
    ohne = [f"{i}: {r['spurFehler']}" for i, r in erg.items() if r.get('spurFehler')]
    for i, fn in nach:
        if fn and i in erg: fn(i, erg[i])
    for k in kap:
        for l in k['l']:
            if l['id'] in themen.IMBUCH: l['b'] = themen.IMBUCH[l['id']]
            if voraus.VOR.get(l['id']): l['v'] = voraus.VOR[l['id']]
            for q in l['q']:
                c = q.get('l') or q.get('c') or ''
                if isinstance(c, list): c = '\n'.join(c) if q['a'] == 'ordnen' else q['x'][0].join(c)
                f = erg.get(q['id'], {}).get('fehler') or [[0, None, '']]
                q['w'] = themen.arten(l['id'], q, c, f[0][1] if q['a'] == 'fehler' else None, f[0][2]) or ['handwerk']
    if not fehler and not NUR: kap_kaputt = kaputt(kap)
    if ohne: print('Ohne Schritt-Ansicht:', *ohne, sep='\n  ')
    if fehler: print(f'{len(fehler)} FEHLER:', *fehler, sep='\n  '); sys.exit(1)
    if NUR:
        for k in kap:
            for l in k['l']: print(l['id'], [q['a'] for q in l['q']])
        print('gut'); return
    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    json.dump({'v': 1, 'buch': themen.BUCH, 'karte': [[b, [[t, ls] for t, ls in ts]] for b, ts in themen.KARTE.items()], 'kapitel': kap}, open(ZIEL, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(f"{len(kap)} Kapitel, {len(ids)} Lektionen, {sum(len(l['q']) for k in kap for l in k['l'])} Aufgaben, {len(auftr)} Programme geprüft, {kap_kaputt[0]} eingebaute Fehler (aus {kap_kaputt[1]} Läufen), {os.path.getsize(ZIEL)//1024} KB")
main()
