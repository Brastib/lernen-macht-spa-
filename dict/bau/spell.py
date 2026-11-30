# Baut die Rechtschreib-Wortlisten (Hunspell-geprüft, nach Häufigkeit)
import sys, json, wordfreq, multiprocessing as mp
from spylls.hunspell import Dictionary
lang = sys.argv[1]
DICS = {'de': ['/tmp/dl/dictionary-de/package/index'], 'en': ['/tmp/dl/dictionary-en/package/index', '/tmp/dl/dictionary-en-gb/package/index']}[lang]
D = None
def init():
    global D
    D = [Dictionary.from_files(p) for p in DICS]
def ok(w):
    return any(d.lookup(w) for d in D)
def check(w):
    res = []
    lo = ok(w)
    if lo: res.append(w)
    cap = w[:1].upper() + w[1:]
    if cap != w and not lo and ok(cap): res.append(cap)
    return res
if __name__ == '__main__':
    zmin = 1.0
    L = [w for w in wordfreq.top_n_list(lang, 10**7, wordlist='large') if wordfreq.zipf_frequency(w, lang, wordlist='large') >= zmin]
    L = [w for w in L if w.isalpha() or ("'" in w and lang == 'en') or '-' in w]
    extra = set()
    if lang == 'de':
        extra = set(json.load(open('/tmp/dl/_langle_de/package/vocab.json')))
        import glob
        for f in glob.glob('/tmp/dl/_langle_de/package/lemmas/dict-*.json'): extra |= set(k for k in json.load(open(f)) if ' ' not in k)
    else:
        import glob
        for f in glob.glob('/tmp/dl/_langle_en-de/package/dict-*.json') + glob.glob('/tmp/dl/_langle_en-defs/package/dict-*.json'): extra |= set(k for k in json.load(open(f)) if ' ' not in k and k.isalpha())
    cand = list(dict.fromkeys(L + sorted(extra - set(L))))
    print(lang, len(cand), file=sys.stderr)
    with mp.Pool(4, init) as p:
        out = p.map(check, cand, chunksize=500)
    nouns = set()
    if lang == 'de':
        pos = json.load(open('/tmp/dl/_langle_de/package/pos.json'))
        nouns = {k for k, v in pos.items() if 'noun' in v or 'name' in v or 'proper noun' in v}
    words = {}
    init()
    for w, forms in zip(cand, out):
        z = wordfreq.zipf_frequency(w, lang, wordlist='large')
        # deutsches Wort ist klein gültig, aber auch Nomen (essen/Essen)
        if lang == 'de' and w in nouns and forms == [w]:
            cap = w[:1].upper() + w[1:]
            forms = forms + [cap]
        for f in forms:
            words[f] = max(words.get(f, 0), int(round(z * 10)))
    json.dump(words, open(f'/tmp/build/{lang}-words.json', 'w'), ensure_ascii=False)
    print(lang, 'words', len(words), file=sys.stderr)
