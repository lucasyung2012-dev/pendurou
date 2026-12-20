import json,collections,datetime
D='work/data'
res=json.load(open(D+'/engine.json'))
def summ(sub,label):
    n=len(sub); c=collections.Counter(); first=collections.Counter(); bl=collections.Counter()
    for r in sub:
        bigs=[e for e in r['errs'] if e['drop']>=0.2]
        for e in bigs: bl[e['phase']]+=1
        if r['out']=='L' and bigs:
            # decisive error: first error that dropped from >=0.4 winprob
            first[bigs[0]['phase']]+=1
    print(f'\n== {label} n={n}  blunders/jogo={sum(bl.values())/n:.2f}', dict(bl), ' fase do 1o erro grave nas derrotas:',dict(first))
summ(res,'todas')
summ([r for r in res if r['side']=='white'],'brancas')
summ([r for r in res if r['side']=='black'],'pretas')
rec=[r for r in res if r['t']>datetime.datetime(2026,12,5).timestamp()]
summ(rec,'desde 5/dez')
old=[r for r in res if datetime.datetime(2026,10,1).timestamp()<r['t']<datetime.datetime(2026,12,5).timestamp()]
summ(old,'out-nov')
# opening blunders: what moves early
ob=collections.Counter()
for r in res:
    for e in r['errs']:
        if e['phase']=='abertura' and e['drop']>=0.2: ob[(r['side'],e['ply']//2+1)]+=1
print(sorted(ob.items(),key=lambda x:-x[1])[:15])
# early losses (<=25 moves)
el=[r for r in res if r['out']=='L' and r['plies']<=50]
print('derrotas em <=25 lances',len(el),'de',sum(r['out']=='L' for r in res))
# time: losing a winning position
thrown=0
for r in res:
    if r['out']=='L' and any(e['before']>=300 for e in r['errs']): thrown+=1
print('derrotas tendo estado +3 ou mais',thrown)
# common blunder types sample
for r in rec[:0]: pass
