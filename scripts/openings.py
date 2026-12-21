# Monta a biblioteca de aberturas (app/openings.js):
# - para cada abertura, uma árvore: em cada lance do adversário, os lances que a faixa 500-900
#   mais joga (ou, sem dados, os melhores do Stockfish); em cada lance seu, o lance a jogar e por quê;
# - seus resultados e seus erros em cada abertura.
# Uso: python3 scripts/openings.py   (precisa de work/data/{bandpos.pkl,mepos.pkl,lines.json,rows.json,puzzles_all.json})
import json, pickle, re, sys, chess, chess.engine
from multiprocessing import Pool

S = 'work/data'
SF = '/usr/games/stockfish'

# id, lado (quem você é), grupo, nome, subtítulo, lances que definem a abertura, lances do ícone, plano (lances preferidos)
OPENINGS = [
 # ---------- você de brancas ----------
 ('ital', 'w', '1.e4 e5', 'Italiana', 'Giuoco Piano e Dois Cavalos', 'e4 e5 Nf3 Nc6 Bc4', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', ''),
 ('ponz', 'w', '1.e4 e5', 'Ponziani', 'A sua abertura: 3.c3 e d4', 'e4 e5 Nf3 Nc6 c3', 'e4 e5 Nf3 Nc6 c3 Nf6 d4 exd4 e5 Nd5', ''),
 ('esco', 'w', '1.e4 e5', 'Escocesa', '3.d4 abre o centro na hora', 'e4 e5 Nf3 Nc6 d4', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4', ''),
 ('espa', 'w', '1.e4 e5', 'Espanhola (Ruy López)', '3.Bb5 pressiona o cavalo', 'e4 e5 Nf3 Nc6 Bb5', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', ''),
 ('grei', 'w', '1.e4 e5', 'Gambito do Rei', '2.f4: dá um peão para atacar', 'e4 e5 f4', 'e4 e5 f4 exf4 Nf3 d6 d4 g5', ''),
 ('estr', 'w', '1.e4 e5', 'Contra lances estranhos', '2…Qf6, 2…Bc5, 2…d5, 2…Qe7…', 'e4 e5 Nf3', 'e4 e5 Nf3 Qf6 Nc3 c6 d4 exd4 e5 Qg6', ''),
 ('petr', 'w', '1.e4 e5', 'Contra a Petrov', '2…Nf6 e a armadilha Qe2', 'e4 e5 Nf3 Nf6', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5', ''),
 ('phil', 'w', '1.e4 e5', 'Contra a Philidor', '2…d6: ataque com d4', 'e4 e5 Nf3 d6', 'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7', ''),
 ('dami', 'w', '1.e4 e5', 'Contra a Damiano', '2…f6? perde para Nxe5', 'e4 e5 Nf3 f6', 'e4 e5 Nf3 f6 Nxe5 fxe5 Qh5+ Ke7', ''),
 ('vesc', 'w', '1.e4 outros', 'Contra a Escandinava', '1…d5: capture e ganhe tempo', 'e4 d5', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3', ''),
 ('vcar', 'w', '1.e4 outros', 'Contra a Caro-Kann', 'Avanço: 2.d4 e 3.e5', 'e4 c6', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2', ''),
 ('vfra', 'w', '1.e4 outros', 'Contra a Francesa', 'Avanço: 3.e5', 'e4 e6', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3', ''),
 ('vsic', 'w', '1.e4 outros', 'Contra a Siciliana', 'Aberta: Nf3 e d4', 'e4 c5', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', ''),
 ('alie', 'w', '1.e4 outros', 'Gambito Alien', 'Do Witty Alien: 5.Ng5 na Caro-Kann', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Bc4+', ''),
 ('vale', 'w', '1.e4 outros', 'Contra a Alekhine', '1…Nf6: empurre o cavalo', 'e4 Nf6', 'e4 Nf6 e5 Nd5 d4 d6 Nf3', ''),
 ('vpir', 'w', '1.e4 outros', 'Contra a Pirc / Moderna', '1…d6 ou 1…g6: centro grande', 'e4 d6', 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2', ''),
 ('lond', 'w', '1.d4', 'Sistema London', 'Bf4, e3, Nf3, c3, Bd3: sempre igual', 'd4', 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bd3',
  'Bf4 e3 Nf3 c3 Bd3 Nbd2 O-O h3'),
 ('gdam', 'w', '1.d4', 'Gambito da Dama', '1.d4 d5 2.c4', 'd4 d5 c4', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3', ''),
 # ---------- você de pretas ----------
 ('fran', 'b', 'Contra 1.e4', 'Francesa', 'A sua defesa: 1…e6 e …d5', 'e4 e6', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6', ''),
 ('caro', 'b', 'Contra 1.e4', 'Caro-Kann', '1…c6 e …d5, bem sólida', 'e4 c6', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6', ''),
 ('sici', 'b', 'Contra 1.e4', 'Siciliana', '1…c5: luta pelo centro de lado', 'e4 c5', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', ''),
 ('escb', 'b', 'Contra 1.e4', 'Escandinava', '1…d5 na hora', 'e4 d5', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5', ''),
 ('e5pr', 'b', 'Contra 1.e4', '1…e5 (jogo aberto)', 'Contra Italiana, Escocesa, Espanhola…', 'e4 e5', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6', ''),
 ('d4d5', 'b', 'Contra 1.d4', '1.d4 d5', 'Colle, Nf3 e sistemas', 'd4 d5', 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6', ''),
 ('gdr', 'b', 'Contra 1.d4', 'Gambito da Dama Recusado', '2.c4 e6: a mesma ideia da Francesa', 'd4 d5 c4 e6', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O', ''),
 ('vlon', 'b', 'Contra 1.d4', 'Contra o London', '2.Bf4: …c5 e …Qb6', 'd4 d5 Bf4', 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6', ''),
 ('hola', 'b', 'Contra 1.d4', 'Holandesa', '1…f5: ataque no lado do rei', 'd4 f5', 'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O', ''),
 ('indr', 'b', 'Contra 1.d4', 'Índia do Rei', '…Nf6, …g6, …Bg7 e …O-O', 'd4 Nf6 c4 g6', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O', ''),
 ('ingl', 'b', 'Outras', 'Contra a Inglesa', '1.c4: volte para …e6 e …d5', 'c4', 'c4 e6 Nc3 d5 d4 Nf6 Nf3 Be7', ''),
]

# linhas de livro extras: o que a abertura quer jogar mesmo que o Stockfish prefira outra coisa
EXTRA = {
 'alie': [('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7 Kxf7 Bc4+',
           {8: 'O lance do Gambito Alien: o cavalo vai para g5 de olho em f7, o ponto fraco das pretas.',
            10: 'O sacrifício! Você dá o cavalo para tirar o rei preto de casa. Ele fica exposto no meio do tabuleiro.',
            12: 'Xeque, e o bispo mira o rei. Agora traga a dama (Qe2/Qf3) e o outro cavalo (Nf3) para atacar.'})],
}
# lances que já têm a sua própria abertura (não repetir na raiz)
EXCL = {'estr': ['Nc6', 'Nf6', 'd6', 'f6']}
# dica geral mostrada no topo da abertura
TIPS = {
 'estr': 'A dama dele saiu cedo? Não tenha medo dela: desenvolva peças que atacam a dama (Nc3, d4, Nd5). Cada vez que ela foge, você ganha um lance.',
 'ponz': 'Se ele tirar a dama cedo (…Qf6, …Qe7), siga o plano: d4 abre o centro e as suas peças saem atacando a dama.',
 'e5pr': 'Contra 2.Qh5 e 2.Qf3: proteja e5 e f7 com peças (…Nc6, …g6, …Nf6) e depois ataque a dama dele.',
 'fran': 'Contra a dama cedo (2.Qh5, 2.Qf3): …d5 e …Nf6 atacam a dama e você ganha tempo.',
}
MAX_MY = 7          # quantos lances seus depois da abertura, no máximo
MIN_P = 0.03        # ramos mais raros que isso param
MAX_NODES = 120
PIECE = {chess.PAWN: 'peão', chess.KNIGHT: 'cavalo', chess.BISHOP: 'bispo', chess.ROOK: 'torre', chess.QUEEN: 'dama', chess.KING: 'rei'}
ART = {chess.PAWN: 'o', chess.KNIGHT: 'o', chess.BISHOP: 'o', chess.ROOK: 'a', chess.QUEEN: 'a', chess.KING: 'o'}
VAL = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 0}
k4 = lambda b: ' '.join(b.fen().split()[:4])
pn = lambda t: f'{ART[t]} {PIECE[t]}'


def why(b, mv, punish):
    """Frase curta e concreta sobre o lance."""
    p = b.piece_at(mv.from_square); me = b.turn; sq = chess.square_name(mv.to_square)
    parts = []
    prev = b.peek() if b.move_stack else None
    if b.is_check():
        if p.piece_type == chess.KING: parts.append(f'Tira o rei do xeque (vai para {sq}).')
        elif b.is_capture(mv): parts.append(f'Captura a peça que dava xeque.')
        else: parts.append(f'Bloqueia o xeque com {pn(p.piece_type)}.')
    elif b.is_castling(mv):
        parts.append('Roque: o rei fica seguro e a torre entra no jogo.')
    elif b.is_capture(mv):
        cap = chess.PAWN if b.is_en_passant(mv) else b.piece_at(mv.to_square).piece_type
        free = not b.is_en_passant(mv) and not b.attackers(not me, mv.to_square)
        bb = b.copy(); pm = bb.pop() if bb.move_stack else None
        if prev and prev.to_square == mv.to_square and pm and bb.is_capture(pm): parts.append(f'Recaptura {pn(cap)} em {sq}: a troca fica igual.')
        else: parts.append(f'Captura {pn(cap)} em {sq}' + (' de graça.' if free else '.'))
    elif p.piece_type == chess.PAWN and chess.square_file(mv.to_square) in (3, 4) and chess.square_rank(mv.to_square) in (2, 3, 4, 5):
        parts.append('Peão no centro: ganha espaço.')
    elif p.piece_type in (chess.KNIGHT, chess.BISHOP) and chess.square_rank(mv.from_square) in (0, 7):
        parts.append(f'Desenvolve {pn(p.piece_type)} para {sq}.')
    elif p.piece_type == chess.PAWN and sq in ('c3', 'c6'):
        parts.append('Apoia o centro e prepara d4.' if me == chess.WHITE else 'Apoia o centro e prepara …d5.')
    elif p.piece_type == chess.PAWN and sq in ('h3', 'h6'):
        parts.append('Tira a casa g4/g5 das peças dele.' if me == chess.WHITE else 'Tira a casa g5/g4 das peças dele.')
    elif p.piece_type == chess.PAWN and sq in ('a3', 'a6'):
        parts.append('Tira a casa b4/b5 das peças dele.')
    elif p.piece_type == chess.QUEEN:
        parts.append(f'A dama vai para {sq}.')
    elif p.piece_type == chess.ROOK:
        parts.append(f'A torre vai para {sq}, numa coluna mais aberta.')
    else:
        parts.append(f'{PIECE[p.piece_type].capitalize()} para {sq}.')
    b2 = b.copy(); b2.push(mv)
    if b2.is_check():
        parts.append('E dá xeque.')
    else:
        for t in b2.attacks(mv.to_square):
            q = b2.piece_at(t)
            if q and q.color != me and q.piece_type != chess.KING and b2.is_pinned(not me, t):
                parts.append(f'E crava {pn(q.piece_type)} em {chess.square_name(t)}: ele não pode sair dali.'); break
        else:
          for t in b2.attacks(mv.to_square):
            q = b2.piece_at(t)
            if q and q.color != me and q.piece_type != chess.KING and (VAL[q.piece_type] > VAL[p.piece_type] or not b2.attackers(not me, t)):
                parts.append(f'E ataca {pn(q.piece_type)} em {chess.square_name(t)}.'); break
    s = ' '.join(parts)
    return ('Pune o erro dele! ' + s) if punish else s


def stats(band, k, white_pov):
    d = band.get(k, {}); tot = sum(sum(v) for v in d.values()); out = []
    for s, v in sorted(d.items(), key=lambda x: -sum(x[1]))[:10]:
        n = sum(v); sc = (v[0] + .5 * v[1]) / n if white_pov else (v[2] + .5 * v[1]) / n
        out.append([s, round(100 * n / tot, 1), n, round(100 * sc)])
    return tot, out


def build(op):
    oid, side, grp, name, sub, pre, icon, plan = op
    band = pickle.load(open(S + '/bandpos.pkl', 'rb')); mine = pickle.load(open(S + '/mepos.pkl', 'rb'))
    lines = json.load(open(S + '/lines.json'))
    me = chess.WHITE if side == 'w' else chess.BLACK
    pre = pre.split(); plan = plan.split()
    # lances de livro: das linhas com explicação que começam com esta abertura
    book, notes = {}, {}
    for l in lines:
        if l['side'] != side or l['moves'][:len(pre)] != pre: continue
        b = chess.Board()
        for i, s in enumerate(l['moves']):
            if b.turn == me:
                book.setdefault(k4(b), s)
                if str(i) in l['notes']: notes[(k4(b), s)] = l['notes'][str(i)]
            b.push_san(s)
    xopp = {}
    for xl, xn in EXTRA.get(oid, []):
        b = chess.Board()
        for i, s in enumerate(xl.split()):
            if b.turn == me:
                book[k4(b)] = s
                if i in xn: notes[(k4(b), s)] = xn[i]
            else:
                xopp.setdefault(k4(b), []).append(s)
            b.push_san(s)
    eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 1, 'Hash': 64})
    lim = chess.engine.Limit(depth=14)
    root = chess.Board()
    for s in pre: root.push_san(s)
    nodes = {}
    import heapq, itertools
    cnt = itertools.count()
    q = [(-1.0, next(cnt), root.copy(), 0, None)]
    while q and len(nodes) < MAX_NODES:
        negp, _, b, depth, prevev = heapq.heappop(q); prob = -negp
        k = k4(b)
        if k in nodes or b.is_game_over(): continue
        tot, bs = stats(band, k, me == chess.WHITE)
        if b.turn == me:
            inf = eng.analyse(b, lim, multipv=3)
            sc = [i['score'].pov(me).score(mate_score=10000) for i in inf]
            sans = [b.san(i['pv'][0]) for i in inf]
            good = [s for s, x in zip(sans, sc) if x >= sc[0] - 30]
            freq = {x[0]: x[2] for x in stats(band, k, True)[1]}
            mv = None
            if k in book: mv = book[k]
            if not mv:
                for s in plan:
                    try: m = b.parse_san(s)
                    except ValueError: continue
                    x = eng.analyse(b, chess.engine.Limit(depth=12), root_moves=[m])['score'].pov(me).score(mate_score=10000)
                    if x >= sc[0] - 50: mv = s; break
            if not mv:
                mv = max(good, key=lambda m: freq.get(m, 0)) if any(freq.get(m, 0) >= 15 for m in good) else sans[0]
            punish = prevev is not None and sc[0] >= 150 and prevev < 100
            N = {'m': mv, 'ev': sc[0], 'w': notes.get((k, mv)) or why(b, b.parse_san(mv), punish)}
            if punish: N['p'] = 1
            alt = [s for s, x in zip(sans, sc) if x >= sc[0] - 25 and s != mv]
            if alt: N['a'] = alt
            nodes[k] = N
            if depth < MAX_MY:
                b2 = b.copy(); b2.push_san(mv); heapq.heappush(q, (-prob, next(cnt), b2, depth + 1, sc[0]))
        else:
            ch = []
            root = depth == 0
            maxc = 10 if root else 4
            for s, pct, n, _ in bs:
                if root and s in EXCL.get(oid, []): continue
                if (n >= 10 and pct >= 4) or (root and n >= 2 and pct >= 0.7):
                    if len(ch) < maxc: ch.append([s, pct])
            # o que os seus adversários já jogaram contra você aqui (pelo menos 2 vezes)
            for s, v in sorted(mine.get(k, {}).items(), key=lambda x: -sum(x[1])):
                if root and s in EXCL.get(oid, []): continue
                if sum(v) >= 2 and s not in [c[0] for c in ch] and len(ch) < maxc + 2:
                    ch.append([s, next((x[1] for x in bs if x[0] == s), 0)])
            if tot < 40 or not ch:
                inf = eng.analyse(b, lim, multipv=3)
                sc = [i['score'].pov(b.turn).score(mate_score=10000) for i in inf]
                for i, x in zip(inf, sc):
                    s = b.san(i['pv'][0])
                    if x >= sc[0] - 80 and s not in [c[0] for c in ch] and len(ch) < 4: ch.append([s, 0])
            for s in xopp.get(k, []):
                if s not in [c[0] for c in ch]: ch.append([s, 0])
            m = mine.get(k, {})
            h = [[s, sum(v), round(100 * (v[0] + .5 * v[1]) / sum(v))] for s, v in sorted(m.items(), key=lambda x: -sum(x[1]))[:5]]
            N = {'c': ch, 'b': bs, 'n': tot}
            if h: N['h'] = h
            nodes[k] = N
            tw = sum(c[1] for c in ch) or 1
            for i, (s, pct) in enumerate(ch):
                p = prob * (pct / tw if pct else 1 / len(ch))
                if root or (N.get('h') and any(x[0] == s for x in N['h'])): p = max(p, MIN_P * 1.01)
                if p < MIN_P and i > 0: continue
                b2 = b.copy(); b2.push_san(s); heapq.heappush(q, (-p, next(cnt), b2, depth, prevev))
    eng.quit()
    # tira ramos que ficaram sem resposta (nó do adversário cujo filho não foi expandido continua válido: o treino termina ali)
    return oid, nodes


def mvs(pgn):
    body = pgn.split('\n\n', 1)[-1]; body = re.sub(r'\{[^}]*\}', '', body); body = re.sub(r'\d+\.\.\.', '', body)
    return [t for t in body.split() if not re.match(r'^\d+\.$', t) and t not in ('1-0', '0-1', '1/2-1/2', '*')]


def which(side, m):
    best = None
    for o in OPENINGS:
        p = o[5].split()
        if o[1] == side and m[:len(p)] == p and (best is None or len(p) > len(best[5].split())): best = o
    return best[0] if best else None


if __name__ == '__main__':
    only = sys.argv[1:]
    todo = [o for o in OPENINGS if not only or o[0] in only]
    with Pool(4) as pool:
        trees = dict(pool.map(build, todo))
    # seus resultados e seus erros por abertura
    rows = json.load(open(S + '/rows.json'))
    rec = {o[0]: [0, 0, 0] for o in OPENINGS}; byurl = {}
    for r in rows:
        if r['tc'] != 'rapid': continue
        s = 'w' if r['side'] == 'white' else 'b'; o = which(s, mvs(r['pgn'])); byurl[r['url']] = o
        if o: rec[o][{'W': 0, 'D': 1}.get(r['out'], 2)] += 1
    puz = [x for v in json.load(open(S + '/puzzles_all.json')).values() for x in v]
    errs = {o[0]: 0 for o in OPENINGS}
    for p in puz:
        o = byurl.get(p['url'])
        if o: errs[o] += 1
    out = []
    for oid, side, grp, name, sub, pre, icon, plan in OPENINGS:
        b = chess.Board()
        for s in icon.split(): b.push_san(s)
        out.append(dict(id=oid, side=side, group=grp, name=name, sub=sub, pre=pre.split(), icon=b.board_fen(), rec=rec[oid], errs=errs[oid], tip=TIPS.get(oid, '')))
    old = {}
    try:
        old = json.loads(re.search(r'const OT=(.*);\n', open('app/openings.js').read()).group(1))
    except Exception:
        pass
    old.update(trees)
    old = {k: v for k, v in old.items() if k in {o[0] for o in OPENINGS}}
    opz = {p['url']: byurl.get(p['url']) for p in puz if byurl.get(p['url'])}
    with open('app/openings.js', 'w') as f:
        f.write('const OPEN=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write('const OT=' + json.dumps(old, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write('const OPZ=' + json.dumps(opz, separators=(',', ':')) + ';\n')
    for o in out: print(f"{o['id']:5s} {o['name']:28s} jogos {sum(o['rec']):3d} erros {o['errs']:3d} nós {len(old.get(o['id'], {}))}")
