# Dev-Schule: Worauf baut eine Lektion direkt auf? Nur das, was man dort wirklich braucht, das Nächstliegende zuerst.
# bauen.py prüft: Lektion gibt es, kein Kreis, und die Voraussetzung ist auf dem Weg immer schon dran gewesen.
ROH = '''
schreiben: start | kommentar: schreiben | fehler: schreiben
var1: schreiben | typen: var1 | namen: var1 | rechnen: typen | teilen: rechnen | interpol: typen schreiben | p-kasse: interpol teilen
readline: interpol | parse: readline rechnen | tryparse: parse | cast: teilen typen | p-bmi: parse cast interpol
if: typen rechnen | elseif: if | logik: if | switch: elseif | p-taschen: elseif parse
while: if rechnen | for: while | break: for if | verschachtelt: for | zufall: rechnen if | p-raten: while zufall elseif parse
array: for typen | foreach: array | list: array foreach | dict: list foreach | grid: array verschachtelt | p-inventar: list dict foreach
methode: interpol for | parameter: methode typen | return: parameter | scope: methode if | mehr-param: parameter return | refout: return | rekursion: return if | p-kampf: return while zufall
stringm: typen return | split: stringm array foreach | sbuilder: for stringm | datum: interpol methode | p-text: split dict
klasse: methode typen | ctor: klasse parameter | props: ctor if | static: klasse return | tostring: props list | p-haustier: props tostring
erben: ctor props | poly: erben | abstrakt: poly | interface: abstrakt | komposition: interface list | p-dungeon: poly list zufall
wertref: klasse list | null: wertref if | enum: switch props | struct: wertref ctor | generics: list klasse return
trycatch: parse methode | throw: trycatch ctor | using: trycatch interface | debug: trycatch fehler
lambda: return list | events: lambda klasse | linq1: lambda list | linq2: linq1 dict | pattern: switch erben null | extend: static foreach linq1
async: methode trycatch return | whenall: async list | threads: async wertref
bigo: verschachtelt list | suche: array while bigo | sortieren: array verschachtelt bigo | stackqueue: list bigo | baum: klasse rekursion null | wege: stackqueue grid
datei: using split | json: datei props list | sql: linq2 klasse | web: async json | p-save: json linq2
clean: namen return klasse | git: datei | tests: return throw | solid: interface clean | muster: interface events static | projekt: clean using
loop: while methode | vektor: rechnen struct | kollision: vektor logik | zustand: enum switch loop | unity: loop vektor erben | p-snake: stackqueue loop enum
speicher: wertref using | zahlen: rechnen cast | compiler: fehler speicher | weiter: compiler | p-final: dict interface json
namespace: klasse using | record: props struct | tupel: refout struct | nrt: null | delegat: lambda | iterator: extend foreach | operator: struct static | attribut: klasse props | reflexion: attribut dict | ausdruck: delegat linq1 | p-dateien: record iterator delegat
uml: interface komposition | leben: ctor static | di: interface ctor | mvc: klasse interface | mvvm: mvc props | repo: interface list | schichten: di repo | p-rechner: mvc switch
render: grid methode | sprite: render | kacheln: render grid | zeitschritt: while rechnen | kraft: zeitschritt klasse | eingabe: dict klasse | szenen: abstrakt poly | animation: sprite zeitschritt | klang: array rechnen | spielstand: split props | p-minispiel: szenen eingabe kacheln kraft
alloc: wertref sbuilder | boxing: wertref generics | gen: alloc | finalizer: gen using | leck: events gen | pool: alloc stackqueue | span: array stringm alloc | stackalloc: span | layout: struct alloc | zeiger: span layout | p-verwalter: span pool
lexer: stringm while enum | parser: lexer rekursion | ast: parser baum abstrakt | il: ast stackqueue | assembly: klasse using | metadaten: assembly props | clr: il | jit: clr | aot: jit | roslyn: ast linq1 | srcgen: roslyn sbuilder | reflintern: metadaten lambda | nuget: assembly | p-compiler: ast il | p-sprache: parser dict
kette: klasse null | hashtab: array dict teilen | bst: baum | heap: array baum | graph: dict list wege | dijkstra: graph heap | astern: dijkstra | dynprog: rekursion dict | backtrack: rekursion grid | p-datenbank: hashtab bst
binaer: teilen for | hexa: binaer | boole: logik | gatter: boole binaer | cpu: gatter array | ram: array cpu | cache: ram grid | os: klasse list | prozess: os | zeitscheibe: prozess stackqueue | dateisystem: os dict | verwalter: ram dict | netztechnik: binaer split | p-computer: cpu ram
ecs: komposition dict struct | physik: kraft kollision | partikel: kraft list | culling: render | ressourcen: dict using | assets: ressourcen sbuilder | leveledit: kacheln stackqueue | shader: render lambda | tempo: bigo zeitschritt | p-physik: physik | p-ecs: ecs tempo
threadpool: threads whenall | synccontext: async threads | sicher: threads | mutex: sicher using | semaphor: sicher whenall | deadlock: mutex | concurrent: sicher dict | plinq: threadpool linq2 | kanal: whenall concurrent | abbruch: async trycatch | p-downloader: semaphor abbruch
logbuch: interface enum | integtest: tests json | mock: tests interface | profil: bigo dict | benchmark: profil | github: git | doku: clean methode | review: clean solid | cicd: github tests | docker: cicd | p-notfall: logbuch debug
bezug: sql linq2 | dbdesign: bezug | sqlite: sql using | efcore: sqlite klasse | migration: dbdesign
paket: array cast using | clientserver: paket web | tcp: clientserver | udp: clientserver | websocket: tcp async | mehrspieler: udp rechnen | hash: dict using | krypto: hash paket | anmelden: hash dict | angriff: sql anmelden | p-protokoll: tcp | p-mehrspieler: tcp whenall
solution: projekt using | uievents: events | xaml: klasse props | wpf: xaml uievents | binding: mvvm uievents | befehl: binding lambda | winui: wpf | uiarch: binding | aspnet: web dict lambda | webapi: aspnet json | p-webshop: webapi repo
'''
VOR = {k.strip(): v.split() for k, v in (x.split(':') for z in ROH.strip().split('\n') for x in z.split('|'))}

def pruefe(kapitel):
    """Gibt Fehler zurück. kapitel: [{l: [{id}], v: [Kapitel-Nummern ab 0] oder None}]"""
    f, wo = [], {l['id']: (n, i) for n, k in enumerate(kapitel) for i, l in enumerate(k['l'])}
    def huelle(n, da=None):   # alle Kapitel, die vor Kapitel n sicher geschafft sind
        da = set() if da is None else da
        for v in (kapitel[n].get('v') or ([n - 1] if n else [])):
            if v not in da: da.add(v); huelle(v, da)
        return da
    for i, (n, p) in wo.items():
        if i not in VOR and i != 'start': f.append(f'voraus.py: {i} fehlt')
        for v in VOR.get(i, []):
            if v not in wo: f.append(f'voraus.py: {i} braucht {v}, das gibt es nicht'); continue
            vn, vp = wo[v]
            if not (vn == n and vp < p or vn in huelle(n)): f.append(f'voraus.py: {i} (Kapitel {n + 1}) braucht {v} (Kapitel {vn + 1}), das ist da noch nicht sicher dran gewesen')
    return f + [f'voraus.py: Lektion {i} gibt es nicht' for i in VOR if i not in wo]
