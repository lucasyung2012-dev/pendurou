import json,re,pickle,chess,collections
S='work'
css=open(S+'/npm/package/assets/chessground.cburnett.css').read()
P={}
for col,name,uri in re.findall(r'piece\.([a-z]+)\.([a-z]+)\s*\{\s*background-image:\s*url\(\'?"?(data:[^)\'"]+)',css):
    P[name[0]+{'pawn':'p','knight':'n','bishop':'b','rook':'r','queen':'q','king':'k'}[col]]=uri
rows={r['url']:r for r in json.load(open(S+'/data/rows.json'))}
band=pickle.load(open(S+'/data/bandpos.pkl','rb'))
def mv(p):
    body=p.split('\n\n',1)[-1]; body=re.sub(r'\{[^}]*\}','',body); body=re.sub(r'\d+\.\.\.','',body)
    return [t for t in body.split() if not re.match(r'^\d+\.$',t) and t not in('1-0','0-1','1/2-1/2','*')]
FAM=[
 dict(id='w-e5',side='w',name='Contra 1…e5',sub='Italiana, Petrov, Philidor e Damiano',pre=['e4','e5'],ex=[]),
 dict(id='w-d5',side='w',name='Contra 1…d5',sub='Escandinava',pre=['e4','d5'],ex=[]),
 dict(id='w-c6',side='w',name='Contra 1…c6',sub='Caro-Kann',pre=['e4','c6'],ex=[]),
 dict(id='w-e6',side='w',name='Contra 1…e6',sub='Francesa',pre=['e4','e6'],ex=[]),
 dict(id='w-c5',side='w',name='Contra 1…c5',sub='Siciliana',pre=['e4','c5'],ex=[]),
 dict(id='w-ot',side='w',name='Contra o resto',sub='1…Nc6, 1…d6, 1…Nf6, 1…g6…',pre=['e4'],ex=['e5','d5','c6','e6','c5']),
 dict(id='b-e4d4',side='b',name='1.e4 e6 2.d4',sub='Francesa principal: Avanço, Troca, 3.Nc3',pre=['e4','e6','d4'],ex=[]),
 dict(id='b-e4nf3',side='b',name='1.e4 e6 2.Nf3',sub='Francesa com 2.Nf3',pre=['e4','e6','Nf3'],ex=[]),
 dict(id='b-e4ot',side='b',name='1.e4 e6, outros',sub='2.Nc3, 2.d3, 2.Bc4, 2.Qf3…',pre=['e4','e6'],ex=['d4','Nf3']),
 dict(id='b-d4',side='b',name='Contra 1.d4',sub='Gambito da Dama, London, Colle',pre=['d4'],ex=[]),
 dict(id='b-ot',side='b',name='Contra o resto',sub='1.e3, 1.Nf3, 1.c4, 1.g3…',pre=[],ex=['e4','d4']),
]
k4=lambda b:' '.join(b.fen().split()[:4])
def cnt(b): return sum(sum(v) for v in band.get(k4(b),{}).values())
tot=cnt(chess.Board())
def fam_of(r):
    m=mv(r['pgn']); s='w' if r['side']=='white' else 'b'
    best=None
    for f in FAM:
        if f['side']!=s: continue
        if m[:len(f['pre'])]==f['pre'] and (len(m)<=len(f['pre']) or m[len(f['pre'])] not in f['ex']):
            if best is None or len(f['pre'])>len(best['pre']): best=f
    if s=='b' and m[:1]==['e4'] and m[1:2]!=['e6']: return 'b-e4old'
    if s=='w' and m[:1]!=['e4']: return 'w-old'
    return best['id'] if best else None
famrec=collections.defaultdict(lambda:[0,0,0])
for r in rows.values():
    if r['tc']!='rapid': continue
    f=fam_of(r); 
    if f: famrec[f]['WDL'.index(r['out'])]+=1
for f in FAM:
    b=chess.Board()
    for x in f['pre']: b.push_san(x)
    c=cnt(b)-sum(cnt((lambda bb:(bb.push_san(e),bb)[1])(b.copy())) for e in f['ex'])
    base=chess.Board()
    for x in (['e4'] if f['side']=='w' else (['e4','e6'] if f['pre'][:2]==['e4','e6'] else [])): base.push_san(x)
    f['pct']=round(100*c/cnt(base),1)
    f['base']=' '.join(['1.e4'] if f['side']=='w' else (['1.e4 e6'] if f['pre'][:2]==['e4','e6'] else []))
    w,d,l=famrec[f['id']]; f['rec']=[w,d,l]
    f['lines']=[i for i,l in enumerate(json.load(open(S+'/data/lines.json'))) if l['side']==f['side'] and l['moves'][:len(f['pre'])]==f['pre'] and (len(f['pre'])>=len(l['moves']) or l['moves'][len(f['pre'])] not in f['ex'])]
    print(f['id'],f['pct'],f['rec'],f['lines'])
print('b-e4old',famrec['b-e4old'])
pz=json.load(open(S+'/data/puzzles_all.json'))
keep=['fen','side','phase','played','ok','best','pv','tag','opp','url','date']
puz=[]
EXP=json.load(open(S+'/data/explain.json'))
for ph in ['abertura','meio','final']:
    for p in pz[ph]:
        q={k:p[k] for k in keep}; q['fam']=fam_of(rows[p['url']]) or ''; q.update(EXP[p['fen']+'|'+p['played']]); puz.append(q)
puz.sort(key=lambda p:p['date'],reverse=True)
# ids fixos: um exercício que já existia mantém o id (o progresso no app é salvo por id)
oldp=json.loads(re.search(r'const PUZ=(.*?);\nconst ENDS',open('app/data.js').read(),re.S).group(1))
oid=collections.defaultdict(list)
for q in oldp: oid[q['fen']+'|'+q['played']].append(q['id'])
nxt=max([int(q['id'][1:]) for q in oldp]+[-1])+1
for p in puz:
    k=p['fen']+'|'+p['played']
    if oid[k]: p['id']=oid[k].pop(0)
    else: p['id']='p'+str(nxt); nxt+=1
print(len(puz),collections.Counter(p['fam'] for p in puz))
ENDS=json.loads(open(S+'/data/ends.json').read()) if False else None
oldjs=open('app/data.js').read()
ends=re.search(r'const ENDS=(.*);\n',oldjs).group(1)
lines=re.search(r'const LINES=(.*);\n',oldjs).group(1)
FAM.append(dict(id='w-old',side='w',name='Sem 1.e4',sub='Partidas antigas começando com 1.d4 etc.',pre=[],ex=[],rec=famrec['w-old'],lines=[],pct=0,hide=1))
FAM.append(dict(id='b-e4old',side='b',name='1.e4 sem a Francesa',sub='Partidas antigas em que você respondeu 1…e5 etc.',pre=['e4'],ex=[],rec=famrec['b-e4old'],lines=[],pct=0,hide=1))
tree=json.load(open(S+'/data/tree.json'))
open('app/data.js','w').write('const PIECES='+json.dumps(P)+';\nconst PUZ='+json.dumps(puz,ensure_ascii=False,separators=(',',':'))+';\nconst ENDS='+ends+';\nconst LINES='+lines+';\n')
