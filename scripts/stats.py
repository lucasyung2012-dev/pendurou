import json,glob,re,collections,datetime,io,chess.pgn,sys
D='work/data'
games=[]
for f in sorted(glob.glob(D+'/g-*.json')):
    games+=json.load(open(f)).get('games',[])
me='lucasyung12'
rows=[]
seen=set()
for g in games:
    if g.get('rules')!='chess' or g['url'] in seen: continue
    seen.add(g['url'])
    w=g['white']['username'].lower()==me
    side='white' if w else 'black'
    mine=g[side]; opp=g['black' if w else 'white']
    res=mine['result']; ores=opp['result']
    out='W' if res=='win' else ('L' if ores=='win' else 'D')
    eco=g.get('eco','').split('/')[-1]
    pgn=g.get('pgn','')
    m=re.findall(r'\n1\. (\S+).*?1\.\.\. (\S+)',pgn[:20000],re.S)
    rows.append(dict(t=g['end_time'],tc=g['time_class'],ctrl=g['time_control'],side=side,out=out,how=res if out!='W' else ores,eco=eco,rating=mine['rating'],orating=opp['rating'],pgn=pgn,url=g['url']))
json.dump(rows,open(D+'/rows.json','w'))
print('total',len(rows),collections.Counter(r['tc'] for r in rows))
rap=[r for r in rows if r['tc']=='rapid']
print('rapid ctrl',collections.Counter(r['ctrl'] for r in rap))
# rating over time
for r in rap[-150::10]: print(datetime.date.fromtimestamp(r['t']),r['rating'])
print('last',rap[-1]['rating'])
