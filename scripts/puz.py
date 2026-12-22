import json,chess,chess.engine,math,datetime,multiprocessing as mp
D='work/data'
res=json.load(open(D+'/engine.json'))
def wp(cp): return 1/(1+math.exp(-0.00368208*cp))
cands=[]
for r in res:
    for e in r['errs']:
        if e['drop']>=0.25 and e['before']>=-150:
            cands.append(dict(e,url=r['url'],t=r['t'],side=r['side'],out=r['out']))
cands.sort(key=lambda c:-c['t'])
VAL={chess.PAWN:1,chess.KNIGHT:3,chess.BISHOP:3,chess.ROOK:5,chess.QUEEN:9,chess.KING:0}
def chk(c):
    eng=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Hash':64})
    b=chess.Board(c['fen']); me=b.turn
    inf=eng.analyse(b,chess.engine.Limit(depth=18),multipv=4)
    sc=[i['score'].pov(me).score(mate_score=100000) for i in inf]
    best=inf[0]['pv'][0]; bs=sc[0]
    ok=[b.san(i['pv'][0]) for i,s in zip(inf,sc) if (wp(bs)-wp(s))<0.06 or (s>=600 and bs>=600 and s>=bs-300)]
    played=b.parse_san(c['played']); b2=b.copy(); b2.push(played)
    inf2=eng.analyse(b2,chess.engine.Limit(depth=16)); ps=inf2['score'].pov(me).score(mate_score=100000)
    oppbest=inf2.get('pv',[None])[0]
    eng.quit()
    if c['played'] in ok or wp(bs)-wp(ps)<0.22: return None
    mate=inf[0]['score'].pov(me).mate()
    pv=inf[0]['pv'][:6]; bb=b.copy(); pvs=[]
    for m in pv: pvs.append(bb.san(m)); bb.push(m)
    tag='tatica'
    if mate and mate>0: tag='mate'
    elif b.is_capture(best): tag='ganhe'
    oppsan=b2.san(oppbest) if oppbest else None
    if tag=='tatica' and oppbest and b2.is_capture(oppbest): tag='pendurou'
    if tag=='tatica' and oppbest and b2.gives_check(oppbest) and inf2['score'].pov(me).mate(): tag='mateado'
    return dict(fen=c['fen'],side=c['side'],ply=c['ply'],phase=c['phase'],played=c['played'],ok=ok,best=b.san(best),pv=pvs,eval=bs,peval=ps,mate=mate,tag=tag,opp=oppsan,url=c['url'],date=str(datetime.date.fromtimestamp(c['t'])),out=c['out'])
if __name__=='__main__':
    import os
    # incremental: puz_done.json guarda as partidas já processadas
    done=set(json.load(open(D+'/puz_done.json'))) if os.path.exists(D+'/puz_done.json') else set()
    sel=json.load(open(D+'/puzzles_all.json')) if done and os.path.exists(D+'/puzzles_all.json') else {'abertura':[], 'meio':[], 'final':[]}
    todo=[c for c in cands if c['url'] not in done] if done else cands[:700]
    print('erros novos para verificar:',len(todo))
    with mp.Pool(4) as p:
        for c,rv in zip(todo,p.imap(chk,todo,chunksize=4)):
            if rv: sel[rv['phase']].append(rv)
    json.dump(sorted({r['url'] for r in res}),open(D+'/puz_done.json','w'))
    for k,v in sel.items(): print(k,len(v))
    json.dump(sel,open(D+'/puzzles_all.json','w'))
    import collections; print(collections.Counter(x['tag'] for v in sel.values() for x in v))
