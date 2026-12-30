# Baixa as partidas do Lichess (API pública) e grava work/data/g-lichess.json
# no mesmo formato das partidas do chess.com, para o resto do pipeline usar igual.
# Uso: python3 scripts/lichess.py [usuario]   (padrão: lucasyung2012)
import json, sys, urllib.request, os
U = (sys.argv[1] if len(sys.argv) > 1 else 'lucasyung2012').lower()
url = f'https://lichess.org/api/games/user/{U}?pgnInJson=true&clocks=true&opening=true'
req = urllib.request.Request(url, headers={'Accept': 'application/x-ndjson', 'User-Agent': 'pendurou-script'})
LOSE = {'mate': 'checkmated', 'resign': 'resigned', 'outoftime': 'timeout', 'timeout': 'abandoned', 'noStart': 'abandoned'}
DRAW = {'stalemate': 'stalemate', 'draw': 'agreed', 'repetition': 'repetition', 'insufficientMaterial': 'insufficient'}
games = []
for line in urllib.request.urlopen(req, timeout=60).read().decode().splitlines():
    if not line.strip():
        continue
    g = json.loads(line)
    if g.get('variant') != 'standard' or 'pgn' not in g:
        continue
    side = {}
    for c in ('white', 'black'):
        p = g['players'][c]
        name = (p.get('user') or {}).get('name') or p.get('aiLevel') and f"Stockfish{p['aiLevel']}" or '?'
        if 'winner' in g:
            res = 'win' if g['winner'] == c else LOSE.get(g['status'], 'lose')
        else:
            res = DRAW.get(g['status'], 'agreed')
        side[c] = {'username': name, 'rating': p.get('rating', 0) + p.get('ratingDiff', 0), 'result': res}
    op = g.get('opening', {}).get('name', '')
    lim = g.get('clock', {})
    games.append({
        'url': f"https://lichess.org/{g['id']}", 'site': 'lichess', 'rules': 'chess', 'rated': g.get('rated', False),
        'time_class': g.get('speed', ''), 'time_control': f"{lim.get('initial', 0)}+{lim.get('increment', 0)}" if lim.get('increment') else str(lim.get('initial', 0)),
        'end_time': g.get('lastMoveAt', g['createdAt']) // 1000, 'eco': 'https://lichess.org/opening/' + op.replace(' ', '-').replace(':', '').replace(',', ''),
        'white': side['white'], 'black': side['black'], 'pgn': g['pgn']})
games.sort(key=lambda g: g['end_time'])
os.makedirs('work/data', exist_ok=True)
json.dump({'games': games}, open('work/data/g-lichess.json', 'w'))
print(len(games), 'partidas do Lichess', '| última:', games[-1]['url'] if games else '-')
