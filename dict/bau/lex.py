import json, glob, re, pyphen, wordfreq
P='/tmp/dl/'
def load(pat):
    d={}
    for f in sorted(glob.glob(P+pat)): d.update(json.load(open(f)))
    return d
POS={'noun':'Nomen','proper noun':'Name','name':'Name','verb':'Verb','adjective':'Adjektiv','adverb':'Adverb','pronoun':'Pronomen','preposition':'Präposition',
 'conjunction':'Konjunktion','interjection':'Ausruf','article':'Artikel','numeral':'Zahlwort','particle':'Partikel','determiner':'Begleiter','abbreviation':'Abkürzung',
 'symbol':'Zeichen','character':'Buchstabe','phrase':'Wendung','prefix':'Vorsilbe','suffix':'Nachsilbe','contraction':'Kurzform','participle':'Partizip'}
def gpos(p): return POS.get(p, p)
def short(s, n=110):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return s if len(s) <= n else s[:n].rsplit(' ', 1)[0] + ' …'

# ---------- Deutsch ----------
words = json.load(open('/tmp/build/de-words.json'))
de_en = load('_langle_de-en/package/dict-*.json')
ipa = json.load(open(P+'_langle_de/package/ipa.json'))
pos = json.load(open(P+'_langle_de/package/pos.json'))
lem = load('_langle_de/package/lemmas/dict-*.json')
hy = pyphen.Pyphen(lang='de_DE')
# OpenThesaurus
syn = {}
for line in open(P+'germansynonyms/package/openthesaurus.txt', encoding='utf-8'):
    if line.startswith('#'): continue
    g = [re.sub(r'\s*\([^)]*\)\s*', ' ', x).strip() for x in line.strip().split(';')]
    g = [x for x in g if x and len(x) < 40]
    if len(g) < 2: continue
    for x in g:
        if ' ' in x: continue
        syn.setdefault(x.lower(), []).append(g)
lex = {}
lower_words = {}
for w, z in words.items(): lower_words.setdefault(w.lower(), []).append(w)
heads = set(k for k in de_en if ' ' not in k) | set(k for k in pos if ' ' not in k) | set(k for k in syn)
for k in heads:
    forms = lower_words.get(k)
    if not forms: continue  # nicht in der Rechtschreibliste -> weglassen
    z = max(words[f] for f in forms)
    ents = de_en.get(k, [])
    ps = []
    for e in ents:
        p = gpos(e[0])
        if p not in ps: ps.append(p)
    for p in pos.get(k, []):
        p = gpos(p)
        if p not in ps: ps.append(p)
    caps = any(len(e) > 2 and e[2] == 'capital' for e in ents)
    noun = 'Nomen' in ps or 'Name' in ps
    disp = sorted(forms, key=lambda f: (-words[f], f))
    en = []
    for e in ents[:6]:
        t = short(e[1], 80)
        if t and t not in en: en.append(t)
        if len(en) >= 4: break
    sg = []
    for g in syn.get(k, [])[:4]:
        gg = [x for x in g if x.lower() != k][:7]
        if gg: sg.append(gg)
    if not en and not sg and z < 25: continue
    lex[k] = [disp, hy.inserted(disp[0], '·'), ipa.get(k, ''), ps[:4], en, sg]
# Grundformen für gebeugte Wörter (nur die, die man schreibt und deren Grundform drin ist)
infl = {}
for w in lower_words:
    if w in lex: continue
    l = lem.get(w)
    if isinstance(l, list): l = l[0] if l else None
    if l and l in lex: infl[w] = l
json.dump({'lex': lex, 'infl': infl}, open('/tmp/build/de-lex.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('de lex', len(lex), 'infl', len(infl))

# ---------- Englisch ----------
words = json.load(open('/tmp/build/en-words.json'))
en_de = load('_langle_en-de/package/dict-*.json'); en_de.update(load('_langle_en-de/package/capital*.json'))
en_defs = load('_langle_en-defs/package/dict-*.json')
hy = pyphen.Pyphen(lang='en_GB')
lex = {}; infl = {}
for k, v in en_de.items():
    if ' ' in k or k not in words: continue
    ents = v[0]
    # gebeugte Form ("went" -> go)
    if len(ents) == 1 and len(ents[0]) > 3 and ents[0][3] and ents[0][3] != k:
        infl[k.lower()] = [ents[0][3], short(ents[0][1], 70)]
        continue
    if words[k] < 20 and k[0].isupper(): continue
    ps = []; de = []; hint = []
    for e in ents[:6]:
        p = gpos(e[0])
        if p not in ps: ps.append(p)
        t = short(e[1], 70)
        if t: de.append([t, short(e[2] if len(e) > 2 and e[2] else '', 70)])
        if len(de) >= 5: break
    defs = [short(d[1], 130) for d in en_defs.get(k, [])[:2]]
    lex[k.lower()] = [[k], hy.inserted(k, '·'), '', ps[:4], de, defs]
for k, v in en_defs.items():
    kl = k.lower()
    if ' ' in k or k not in words or kl in lex or kl in infl or words[k] < 22: continue
    ps = []
    for d in v[:3]:
        p = gpos(d[0])
        if p not in ps: ps.append(p)
    lex[kl] = [[k], hy.inserted(k, '·'), '', ps, [], [short(d[1], 130) for d in v[:3]]]
for k in list(infl):
    l = infl[k][0]
    if l.lower() not in lex: del infl[k]
json.dump({'lex': lex, 'infl': infl}, open('/tmp/build/en-lex.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('en lex', len(lex), 'infl', len(infl))
