import json,subprocess,os,time,collections
S='work'
rows=json.load(open(S+'/data/rows.json'))
opps=[]
for r in reversed(rows):
    if r['tc']!='rapid': continue
    m=r['pgn']; import re
    w=re.search(r'\[White "([^"]+)"',m).group(1); b=re.search(r'\[Black "([^"]+)"',m).group(1)
    o=(b if r['side']=='white' else w).lower()
    if o not in opps: opps.append(o)
print(len(opps),'oponentes')
for i,o in enumerate(opps[:260]):
    for mon in ['2026/12','2026/11']:
        f=f'{S}/band/{o}-{mon.replace("/","-")}.json'
        if os.path.exists(f): continue
        out=subprocess.run(['curl','-s','-m','30','-A','chess-trainer-script',f'https://api.chess.com/pub/player/{o}/games/{mon}'],capture_output=True).stdout
        open(f,'wb').write(out); time.sleep(0.15)
    if i%40==0: print(i,flush=True)
