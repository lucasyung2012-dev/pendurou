import json,pickle,chess,chess.engine,collections
S='work'
band=pickle.load(open(S+'/data/bandpos.pkl','rb')); mine=pickle.load(open(S+'/data/mepos.pkl','rb'))
LINES=json.load(open(S+'/data/lines.json'))
k4=lambda b:' '.join(b.fen().split()[:4])
rep={'w':{},'b':{}}
for l in LINES:
    b=chess.Board(); me=chess.WHITE if l['side']=='w' else chess.BLACK
    for s in l['moves']:
        if b.turn==me:
            k=k4(b); 
            if k in rep[l['side']] and rep[l['side']][k]!=s: print('CONFLITO',l['name'],s,rep[l['side']][k])
            rep[l['side']].setdefault(k,s)
        b.push_san(s)
eng=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads':4,'Hash':256})
nodes={}
def stats(k,me_white,mycolor_white):
    d=band.get(k,{}); tot=sum(sum(v) for v in d.values())
    out=[]
    for s,v in sorted(d.items(),key=lambda x:-sum(x[1]))[:7]:
        n=sum(v); sc=(v[0]+.5*v[1])/n if mycolor_white else (v[2]+.5*v[1])/n
        out.append([s,round(100*n/tot,1),n,round(100*sc)])
    m=mine.get(k,{}); mo=[]
    for s,v in sorted(m.items(),key=lambda x:-sum(x[1]))[:6]:
        n=sum(v); mo.append([s,n,round(100*(v[0]+.5*v[1])/n)])
    return tot,out,mo
def build(side):
    myc=chess.WHITE if side=='w' else chess.BLACK
    import heapq,itertools
    cnt=itertools.count()
    stack=[(-1.0,next(cnt),chess.Board(),None)]
    while stack:
        negp,_,b,prevev=heapq.heappop(stack); prob=-negp
        k=k4(b)
        if side+':'+k in nodes: continue
        tot,bs,ms=stats(k,b.turn==chess.WHITE,myc==chess.WHITE)
        N={'b':bs,'h':ms,'n':tot}
        if b.turn==myc:
            inf=eng.analyse(b,chess.engine.Limit(depth=15),multipv=3)
            sc=[i['score'].pov(myc).score(mate_score=10000) for i in inf]
            best=b.san(inf[0]['pv'][0])
            good=[b.san(i['pv'][0]) for i,s_ in zip(inf,sc) if s_>=sc[0]-30]
            freq={x[0]:x[2] for x in stats(k,True,True)[1]}
            nat=max(good,key=lambda m:freq.get(m,0)) if any(freq.get(m,0)>=20 for m in good) else best
            mv=rep[side].get(k,nat)
            N['m']=mv; N['r']=k in rep[side]
            N['ev']=sc[0]
            N['alt']=[b.san(i['pv'][0]) for i,s in zip(inf,sc) if s>=sc[0]-25 and b.san(i['pv'][0])!=mv]
            if mv!=best and not N['r']: pass
            if prevev is not None and sc[0]>=150 and prevev<100: N['punir']=1
            nodes[side+':'+k]=N
            if b.ply()<20:
                b2=b.copy(); b2.push_san(mv); heapq.heappush(stack,(-prob,next(cnt),b2,sc[0]))
        else:
            ch=[]
            for s,pct,n,_ in bs:
                if n>=12 and prob*pct/100>=0.0025: ch.append(s)
            for s,n,_ in ms:
                if n>=3 and s not in ch: ch.append(s)
            N['c']=ch; nodes[side+':'+k]=N
            if b.ply()<20:
                for s in ch:
                    b2=b.copy(); b2.push_san(s)
                    p=next((x[1] for x in bs if x[0]==s),0.5)/100
                    heapq.heappush(stack,(-prob*max(p,0.01),next(cnt),b2,prevev))
for side in 'wb':
    build(side); print(side,sum(1 for k in nodes if k.startswith(side)))
eng.quit()
json.dump(nodes,open(S+'/data/tree.json','w'),ensure_ascii=False)
