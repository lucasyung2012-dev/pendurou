# Gera app/rating.js com a curva de rating das partidas rápidas valendo rating (só chess.com;
# a curva do Lichess o app busca sozinho).
# Uso: python3 scripts/rating.py [pasta com os g-*.json baixados]   (padrão: work/data)
import json, glob, sys
D = sys.argv[1] if len(sys.argv) > 1 else 'work/data'
USER = 'lucasyung12'
seen = {}
for f in sorted(glob.glob(D + '/g-*.json')):
    try:
        games = json.load(open(f))['games']
    except Exception:
        continue
    for g in games:
        if g.get('site') == 'lichess' or g.get('time_class') != 'rapid' or not g.get('rated'):
            continue
        me = 'white' if g['white']['username'].lower() == USER else 'black'
        if g[me]['username'].lower() != USER:
            continue
        r = g[me]['result']
        res = 'w' if r == 'win' else 'l' if r in ('checkmated', 'resigned', 'timeout', 'abandoned', 'lose') else 'd'
        seen[g['url']] = [g['end_time'], g[me]['rating'], res]
pts = sorted(seen.values())
open('app/rating.js', 'w').write('const RATING=' + json.dumps(pts, separators=(',', ':')) + ';\n')
print(len(pts), 'partidas; última', pts[-1])
