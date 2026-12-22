import json,io,chess,chess.pgn,chess.engine,multiprocessing as mp,math,sys
D='work/data'
rows=[r for r in json.load(open(D+'/rows.json')) if r['tc']=='rapid']
def wp(cp): return 1/(1+math.exp(-0.00368208*cp))
def phase(b,ply):
    if ply<=24: return 'abertura'
    npm=sum(len(b.pieces(p,c))*v for p,v in [(chess.KNIGHT,3),(chess.BISHOP,3),(chess.ROOK,5),(chess.QUEEN,9)] for c in [True,False])
    return 'final' if npm<=26 else 'meio'
def an(r):
    eng=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads':1,'Hash':32})
    g=chess.pgn.read_game(io.StringIO(r['pgn'])); b=g.board(); me=chess.WHITE if r['side']=='white' else chess.BLACK
    lim=chess.engine.Limit(depth=13)
    info=eng.analyse(b,lim); out=[]; ply=0
    for mvn in g.mainline_moves():
        ply+=1
        if b.turn==me:
            sc=info['score'].pov(me).score(mate_score=10000); best=info.get('pv',[None])[0]
            fen=b.fen(); san=b.san(mvn); bsan=b.san(best) if best else None; ph=phase(b,ply)
            b.push(mvn)
            info=eng.analyse(b,lim)
            sc2=info['score'].pov(me).score(mate_score=10000)
            drop=wp(sc)-wp(sc2)
            if drop>=0.10: out.append(dict(ply=ply,fen=fen,played=san,best=bsan,before=sc,after=sc2,drop=round(drop,3),phase=ph,pv=[]))
        else:
            b.push(mvn); info=eng.analyse(b,lim)
    eng.quit()
    r2={k:r[k] for k in ['t','side','out','how','eco','rating','orating','url']}; r2['errs']=out; r2['plies']=ply
    return r2
if __name__=='__main__':
    import os
    old={r['url']:r for r in json.load(open(D+'/engine.json'))} if os.path.exists(D+'/engine.json') else {}
    todo=[r for r in rows if r['url'] not in old]
    print('novas para analisar:',len(todo))
    with mp.Pool(4) as p: new={r['url']:r for r in p.map(an,todo)}
    res=[old.get(r['url']) or new[r['url']] for r in rows]
    json.dump(res,open(D+'/engine.json','w'))
    print('done',len(res))
