import json,collections,datetime,re
D='work/data'
rows=[r for r in json.load(open(D+'/rows.json')) if r['tc']=='rapid']
eng={r['url']:r for r in json.load(open(D+'/engine.json'))}
prev=None;after=collections.defaultdict(lambda:[0,0])
streak=0;afterstreak=[0,0]
for r in rows:
    if prev: after[prev][0]+=r['out']=='W'; after[prev][1]+=1
    if streak>=2: afterstreak[0]+=r['out']=='W'; afterstreak[1]+=1
    streak=streak+1 if r['out']=='L' else 0
    prev=r['out']
print({k:f'{v[0]}/{v[1]}={v[0]/v[1]:.0%}' for k,v in after.items()}, 'apos 2+ derrotas seguidas',afterstreak, f'{afterstreak[0]/afterstreak[1]:.0%}')
# games per day & win rate by daily count index
days=collections.defaultdict(list)
for r in rows: days[datetime.date.fromtimestamp(r['t']-3*3600)].append(r)
idx=collections.defaultdict(lambda:[0,0])
for d,gs in days.items():
    for i,g in enumerate(gs): k=min(i+1,6); idx[k][0]+=g['out']=='W'; idx[k][1]+=1
print('win% pelo nº do jogo no dia:',{k:f'{v[0]/v[1]:.0%} ({v[1]})' for k,v in sorted(idx.items())})
print('dez dias:',[(str(d),len(g)) for d,g in sorted(days.items()) if d.month==12 and d.year==2026])
# hour
hr=collections.defaultdict(lambda:[0,0])
for r in rows: h=datetime.datetime.utcfromtimestamp(r['t']-3*3600).hour; hr[h][0]+=r['out']=='W'; hr[h][1]+=1
print('hora:',{h:f'{v[0]/v[1]:.0%}({v[1]})' for h,v in sorted(hr.items())})
# clock usage
spent_bl=[];spent_all=[];endclk=[]
for r in rows:
    clk=[int(a)*3600+int(b)*60+float(c) for a,b,c in re.findall(r'\[%clk (\d+):(\d+):([\d.]+)\]',r['pgn'])]
    off=0 if r['side']=='white' else 1
    mine=clk[off::2]
    if not mine: continue
    if r['ctrl']!='600': continue
    endclk.append(mine[-1])
    e=eng.get(r['url'])
    bl={x['ply'] for x in e['errs'] if x['drop']>=0.2} if e else set()
    prevc=600
    for i,c in enumerate(mine):
        ply=2*i+1+off; s=prevc-c; prevc=c
        if ply<=4: continue
        spent_all.append(s)
        if ply in bl: spent_bl.append(s)
import statistics as st
print('tempo medio por lance',round(st.mean(spent_all),1),'mediana',st.median(spent_all),'| em blunders: media',round(st.mean(spent_bl),1),'mediana',st.median(spent_bl))
print('relogio restante no fim (mediana s):',st.median(endclk))
