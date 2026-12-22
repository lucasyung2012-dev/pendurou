import json,re,chess,chess.engine,multiprocessing as mp
S='work'
NM={1:'peão',2:'cavalo',3:'bispo',4:'torre',5:'dama',6:'rei'}
ART={1:'o',2:'o',3:'o',4:'a',5:'a',6:'o'}
V={1:1,2:3,3:3,4:5,5:9,6:100}
def pn(p): return f"{ART[p.piece_type]} {NM[p.piece_type]}"
def sqn(s): return chess.square_name(s)
def mat(b,c): return sum(V[p.piece_type] for p in b.piece_map().values() if p.color==c and p.piece_type!=6)
def attacks_valuable(b,sq,c):
    out=[]
    for t in b.attacks(sq):
        p=b.piece_at(t)
        if p and p.color!=c and (p.piece_type==6 or V[p.piece_type]>=3): out.append((t,p))
    return out
def ex(pz):
    eng=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish')
    b=chess.Board(pz['fen']); me=b.turn
    pm=b.parse_san(pz['played']); bm=b.parse_san(pz['best'])
    b2=b.copy(); b2.push(pm)
    inf=eng.analyse(b2,chess.engine.Limit(depth=14))
    eng.quit()
    pv=inf.get('pv',[])[:6]; sc=inf['score'].pov(me)
    om=pv[0] if pv else None
    why=''; hang=None
    mover=b.piece_at(pm.from_square)
    if om is None: why='Esse lance piora muito a sua posição.'
    elif sc.mate() is not None and sc.mate()<0:
        n=-sc.mate()
        why=f"Agora ele tem {'xeque-mate com '+b2.san(om) if n==1 else f'mate em {n} lances, começando com {b2.san(om)}'}."
    else:
        b3=b2.copy(); osan=b2.san(om); b3.push(om)
        endb=b2.copy()
        for m in pv: endb.push(m)
        loss=(mat(b2,me)-mat(b2,not me))-(mat(endb,me)-mat(endb,not me))
        if b2.is_capture(om) and b2.piece_at(om.to_square):
            cap=b2.piece_at(om.to_square); s=om.to_square; hang=sqn(s)
            att=b2.piece_at(om.from_square)
            recap=any(m.to_square==s for m in b3.legal_moves if b3.is_capture(m))
            if pm.to_square==s:
                why=f"Você levou {pn(cap)} para {sqn(s)}, mas lá {pn(att)} dele captura ({osan})"
            elif b.is_attacked_by(me,s) and not b2.is_attacked_by(me,s):
                why=f"Ao mover {pn(mover)}, você deixou de proteger {pn(cap)} em {sqn(s)}. Ele captura com {osan}"
            else:
                why=f"{pn(cap).capitalize()} em {sqn(s)} estava sob ataque e você não viu. Ele captura com {osan}"
            if not recap: why+=" e você não consegue recapturar."
            elif V[att.piece_type]<V[cap.piece_type]: why+=f". Mesmo recapturando, você perde {ART[cap.piece_type]} {NM[cap.piece_type]} e só leva {ART[att.piece_type]} {NM[att.piece_type]} dele."
            else: why+=(" e você perde material na sequência." if loss>=2 else ".")
        else:
            mover2=b3.piece_at(om.to_square)
            av=attacks_valuable(b3,om.to_square,not me) if mover2 else []
            if len(av)>=2:
                alvos=' e '.join(f"{pn(p)} em {sqn(t)}" for t,p in av[:2])
                why=f"Ele joga {osan} e ataca duas coisas ao mesmo tempo ({alvos}). É um garfo: você perde uma."
            elif loss>=2:
                why=f"Ele responde {osan} e você perde material em poucos lances ({' '.join(b2.variation_san(pv).split()[:6])})."
            else:
                why=f"Ele responde {osan} e fica muito melhor."
    # fix
    cap=b.piece_at(bm.to_square); fix=''
    if pz.get('mate') and pz['mate']>0:
        fix=f"{pz['best']} {'é xeque-mate!' if pz['mate']==1 else f'leva a mate em {pz[chr(109)+chr(97)+chr(116)+chr(101)]}.'}"
    elif b.is_capture(bm) and cap:
        free=not b.is_attacked_by(not me,bm.to_square)
        fix=f"{pz['best']} captura {pn(cap)} em {sqn(bm.to_square)}"+(' de graça: ninguém defende.' if free else ' e ganha material.')
    else:
        moved=b.piece_at(bm.from_square)
        attacked=b.is_attacked_by(not me,bm.from_square) and moved.piece_type!=1
        bb=b.copy(); bb.push(bm)
        av=attacks_valuable(bb,bm.to_square,me)
        if bb.is_check() and av and any(p.piece_type!=6 for t,p in av):
            t,p=[x for x in av if x[1].piece_type!=6][0]
            fix=f"{pz['best']} dá xeque e ataca {pn(p)} em {sqn(t)} ao mesmo tempo."
        elif len(av)>=2:
            fix=f"{pz['best']} ataca {' e '.join(pn(p)+' em '+sqn(t) for t,p in av[:2])} ao mesmo tempo."
        elif hang==sqn(bm.from_square):
            fix=f"{pz['best']} tira {pn(moved)} de {hang}, onde ele seria capturado."
        elif attacked:
            fix=f"{pz['best']} tira {pn(moved)} do ataque."
        elif hang and b.piece_at(chess.parse_square(hang)) and bb.is_attacked_by(me,chess.parse_square(hang)) and not b.is_attacked_by(me,chess.parse_square(hang)):
            fix=f"{pz['best']} protege a peça em {hang}."
        else:
            fix=f"{pz['best']} é o lance mais forte aqui."
    return dict(why=why,fix=fix,pa=[sqn(pm.from_square),sqn(pm.to_square)],oa=[sqn(om.from_square),sqn(om.to_square)] if om else None,ba=[sqn(bm.from_square),sqn(bm.to_square)],hang=hang)
if __name__=='__main__':
    pz=json.load(open(S+'/data/puzzles_all.json'))
    import os
    old=json.load(open(S+'/data/explain.json')) if os.path.exists(S+'/data/explain.json') else {}
    allp=[p for ph in ['abertura','meio','final'] for p in pz[ph] if p['fen']+'|'+p['played'] not in old]
    print('exercícios novos para explicar:',len(allp))
    with mp.Pool(4) as pool: res=pool.map(ex,allp,chunksize=8)
    out=dict(old); out.update({p['fen']+'|'+p['played']:r for p,r in zip(allp,res)})
    json.dump(out,open(S+'/data/explain.json','w'),ensure_ascii=False)
    import random; random.seed(3)
    for p,r in random.sample(list(zip(allp,res)),min(8,len(allp))): print(p['tag'],'|',p['played'],'->',r['why'],'||',r['fix'])
