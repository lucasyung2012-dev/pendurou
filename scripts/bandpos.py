import json,glob,io,re,collections,chess,pickle
S='work'
seen=set(); n=0
pos=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0,0]))  # fen -> san -> [w,d,l] from white pov
def mv(p):
    body=p.split('\n\n',1)[-1]; body=re.sub(r'\{[^}]*\}','',body); body=re.sub(r'\d+\.\.\.','',body)
    return [t for t in body.split() if not re.match(r'^\d+\.$',t) and t not in('1-0','0-1','1/2-1/2','*')]
rts=[]
for f in glob.glob(S+'/band/*.json'):
    try: gs=json.load(open(f)).get('games',[])
    except: continue
    for g in gs:
        if g.get('rules')!='chess' or g.get('time_class')!='rapid' or g['url'] in seen: continue
        wr,br=g['white']['rating'],g['black']['rating']
        if not(500<=wr<=900 and 500<=br<=900): continue
        if 'lucasyung12' in (g['white']['username'].lower(),g['black']['username'].lower()): continue
        seen.add(g['url']); n+=1; rts.append((wr+br)/2)
        res=g['white']['result']; s=0 if res=='win' else (2 if g['black']['result']=='win' else 1)
        b=chess.Board()
        for i,m in enumerate(mv(g.get('pgn',''))[:24]):
            k=' '.join(b.fen().split()[:4])
            try: mm=b.parse_san(m)
            except: break
            pos[k][b.san(mm)][s]+=1; b.push(mm)
print('jogos faixa',n,'rating medio',sum(rts)/len(rts))
pickle.dump({k:dict(v) for k,v in pos.items()},open(S+'/data/bandpos.pkl','wb'))
# his own
me=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0,0]))
for r in json.load(open(S+'/data/rows.json')):
    if r['tc']!='rapid': continue
    b=chess.Board(); s={'W':0,'D':1,'L':2}[r['out']]  # from Lucas pov: 0 win
    for m in mv(r['pgn'])[:24]:
        k=' '.join(b.fen().split()[:4])
        try: mm=b.parse_san(m)
        except: break
        me[k][b.san(mm)][s]+=1; b.push(mm)
pickle.dump({k:dict(v) for k,v in me.items()},open(S+'/data/mepos.pkl','wb'))
st=pos[' '.join(chess.Board().fen().split()[:4])]
print(sorted(((k,sum(v)) for k,v in st.items()),key=lambda x:-x[1])[:8])
b=chess.Board(); b.push_san('e4'); st=pos[' '.join(b.fen().split()[:4])]
print(sorted(((k,sum(v)) for k,v in st.items()),key=lambda x:-x[1])[:8])
