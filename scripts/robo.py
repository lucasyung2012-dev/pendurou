# Gera app/robo.js: o "livro" e o perfil que os robôs do app usam.
#  - opp: em cada posição de abertura (até o lance 10), o que os ADVERSÁRIOS jogaram contra o Lucas
#         e quanto o Lucas fez (pontos) depois daquele lance  -> Robô Contra-Lucas
#  - me:  o que o LUCAS jogou em cada posição                -> Robô Lucas (clone)
#  - prof: com que frequência ele erra, por lance (o tipo de erro o app tira dos exercícios)
# Uso: python3 scripts/robo.py   (lê work/data/g-*.json e engine.json)
import json, glob, io, collections, chess, chess.pgn
S = 'work/data'; USER = 'lucasyung12'; MAXPLY = 20
def k4(b):
    p = b.fen().split(' ')
    if p[3] != '-' and not any(b.is_en_passant(m) for m in b.legal_moves): p[3] = '-'
    return ' '.join(p[:4])
games = {}
for f in sorted(glob.glob(S + '/g-*.json')):
    try: gs = json.load(open(f)).get('games', [])
    except Exception: continue
    for g in gs:
        if g.get('rules') == 'chess' and g.get('pgn') and '[SetUp "1"]' not in g['pgn']: games[g['url']] = g
opp = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0.0]))
me = collections.defaultdict(lambda: collections.defaultdict(int))
ply = {}
for g in games.values():
    side = chess.WHITE if g['white']['username'].lower() == USER else chess.BLACK
    if g['white' if side else 'black']['username'].lower() != USER: continue
    mine = g['white' if side else 'black']['result']; oth = g['black' if side else 'white']['result']
    pts = 1.0 if mine == 'win' else 0.0 if oth == 'win' else 0.5
    pg = chess.pgn.read_game(io.StringIO(g['pgn']))
    if not pg: continue
    b = pg.board()
    for i, mv in enumerate(pg.mainline_moves()):
        if i >= MAXPLY: break
        k = k4(b); san = b.san(mv); ply[k] = min(ply.get(k, 99), i)
        if b.turn == side: me[k][san] += 1
        else: e = opp[k][san]; e[0] += 1; e[1] += pts
        b.push(mv)
# posições vistas uma vez só, depois do 5º lance, são ruído: ficam de fora (o arquivo fica menor)
OPP = {k: sorted([[s, n, round(p / n, 2)] for s, (n, p) in v.items()], key=lambda x: -x[1]) for k, v in opp.items() if sum(n for n, _ in v.values()) >= 2 or ply[k] < 10}
ME = {k: sorted([[s, n] for s, n in v.items()], key=lambda x: -x[1]) for k, v in me.items() if sum(v.values()) >= 2 or ply[k] < 10}
# perfil de erros: últimas 150 partidas analisadas
eng = sorted(json.load(open(S + '/engine.json')), key=lambda r: r['t'])[-150:]
moves = sum(r['plies'] // 2 for r in eng) or 1
bl = sum(1 for r in eng for e in r['errs'] if e['drop'] >= .2); mi = sum(1 for r in eng for e in r['errs'] if .1 <= e['drop'] < .2)
prof = {'games': len(eng), 'moves': moves, 'pBlun': round(bl / moves, 4), 'pMist': round(mi / moves, 4),
        'blunPerGame': round(bl / len(eng), 2)}
open('app/robo.js', 'w').write('const ROBO=' + json.dumps({'opp': OPP, 'me': ME, 'prof': prof}, separators=(',', ':'), ensure_ascii=False) + ';\n')
print(len(games), 'partidas |', len(OPP), 'posições (adversários) |', len(ME), 'posições (Lucas) |', prof)
