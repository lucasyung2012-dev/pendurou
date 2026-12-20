import json,chess,chess.engine
L=[
# side, group, name, moves, notes {moveIndex: note}
("w","1.e4 e5","Italiana: Giuoco Piano tranquilo","e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 Nbd2",
 {2:"Cavalo ataca e5 e prepara o roque.",4:"O bispo mira f7, o ponto fraco das pretas. Troque o Ponziani (3.c3) por isto: seu Ponziani está 7-8.",6:"c3 prepara d4 mais tarde e dá casa ao bispo.",8:"d3 protege e4. Sem pressa: desenvolva tudo primeiro.",10:"Rei seguro antes de atacar.",12:"Torre na coluna e, apoiando e4.",14:"Bispo recua antes de ser trocado por ...Na5.",16:"Plano: Nf1-g3, h3 e só então d4."}),
("w","1.e4 e5","Italiana: Dois Cavalos (3...Nf6)","e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3 Na5 Bb5 a6 Ba4",
 {6:"Contra 3...Nf6 jogue d3: protege e4 e evita complicações.",8:"Roque cedo.",12:"c3 dá casa de recuo ao bispo (c2).",14:"...Na5 quer trocar seu bispo: fuja para b5/a4."}),
("w","1.e4 e5","Armadilha: 3...Nd4 (não pegue o peão!)","e4 e5 Nf3 Nc6 Bc4 Nd4 Nxd4 exd4 O-O",
 {6:"Se 4.Nxe5?? vem ...Qg5! atacando cavalo e g2. Troque cavalos com 4.Nxd4.",8:"Roque e depois c3 para abrir o jogo."}),
("w","1.e4 e5","Petrov (2...Nf6) com a armadilha Qe2","e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+",
 {4:"Pegue o peão e5.",6:"Se ele copia com 3...Nxe4?, a dama na coluna e é mortal.",8:"Xeque descoberto ataca a dama: ganha a dama!"}),
("w","1.e4 e5","Petrov correto (3...d6)","e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Be7 O-O O-O",
 {6:"Recue o cavalo para f3: ele estava sendo atacado.",8:"d4 toma o centro.",10:"Desenvolva e roque. Posição confortável."}),
("w","1.e4 e5","Philidor (2...d6)","e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Be2 O-O O-O",
 {4:"Contra ...d6, ataque o centro com d4 na hora.",6:"Recapture com o cavalo, bem centralizado.",8:"Desenvolva. Plano simples: Be2, O-O, f4."}),
("w","1.e4 e5","Contra 2...f6 (Damiano)","e4 e5 Nf3 f6 Nxe5 fxe5 Qh5+ Ke7 Qxe5+ Kf7 Bc4+",
 {4:"2...f6? é um erro: sacrifique o cavalo!",6:"Xeque e o rei preto fica exposto.",10:"Ataque sem parar. Mesmo sem mate, você ganha material."}),
("w","1.e4 d5","Escandinava (2...Qxd5)","e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2",
 {4:"Ataque a dama ganhando tempo (você já faz isso: 71%!).",6:"Tome o centro.",10:"Bispo ativo.",12:"Bd2 desfaz a cravada em c3 e ameaça Nd5."}),
("w","1.e4 d5","Escandinava (2...Nf6)","e4 d5 exd5 Nf6 d4 Nxd5 Nf3 Bg4 Be2 e6 O-O Be7 c4 Nb6",
 {4:"Segure o centro com d4.",12:"c4 expulsa o cavalo e ganha espaço."}),
("w","1.e4 c6","Caro-Kann: Avanço (aqui você tem 20%)","e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6 c3",
 {2:"Contra 1...c6 jogue 2.d4! Você jogava 2.Nf3 e perdia muito.",4:"3.e5 trava o centro e ganha espaço.",8:"Desenvolvimento simples: Be2 e roque.",12:"c3 sustenta d4. Plano: Be3, Nbd2, depois atacar no lado do rei."}),
("w","1.e4 e6","Francesa: Avanço","e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Bd7 b4 cxd4 cxd4",
 {4:"Avance e ganhe espaço.",6:"c3 mantém a corrente de peões.",10:"a3 e b4: ganhe espaço no lado da dama.",14:"Recapture com o peão. Depois: Bb2, Bd3, roque."}),
("w","1.e4 c5","Siciliana: sistema simples","e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O",
 {4:"Abra o jogo com d4.",10:"Be2 e roque: seguro e sólido.",12:"Recue o cavalo para b3 (não para f5/b5 sem pensar)."}),
("w","1.e4 Nc6 / outros","Contra 1...Nf6 (Alekhine)","e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7 c4 Nb6",
 {2:"Avance e expulse o cavalo.",12:"c4 ganha mais tempo contra o cavalo."}),
# BLACK
("b","1.e4","Francesa: 3.e5 (Avanço) + armadilha","e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Bd7",
 {1:"Sempre 1...e6 contra 1.e4. Com 1...e5 você tem só 36%.",3:"...d5 ataca e4.",5:"SEMPRE ...c5 contra o centro! Contra 2.d4 você tem só 33%: o ...c5 rápido é o que muda isso.",9:"Dama em b6 pressiona d4 e b2.",13:"Calma! 7...Nxd4?? 8.Nxd4 Qxd4 9.Bb5+ ganha sua dama. Jogue ...Bd7 primeiro."}),
("b","1.e4","Francesa: 3.exd5 (Troca)","e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4 Nbd2 Nbd7",
 {5:"Recapture com o peão. Posição simétrica e tranquila.",7:"Desenvolva cavalo...",9:"...e bispo.",11:"Roque cedo. Você perdeu as duas partidas que teve nesta linha: desenvolva antes de atacar.",13:"Copie: bispo ativo cravando o cavalo."}),
("b","1.e4","Francesa: 3.Nc3/3.Nd2 (Rubinstein)","e4 e6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6+ Nxf6 Bd3 c5 dxc5 Bxc5 O-O O-O",
 {5:"Plano simples: troque em e4.",7:"Nd7 prepara ...Ngf6 sem estragar os peões.",13:"...c5! libera o jogo (sempre a mesma ideia).",17:"Desenvolvido e seguro. Bispo em c5 ativo."}),
("b","1.e4","Francesa: 2.Nf3","e4 e6 Nf3 d5 Nc3 Nf6 e5 Nfd7 d4 c5 dxc5 Nc6 Bf4 Bxc5 Bd3 f6",
 {3:"...d5 sempre.",7:"Cavalo recua para d7, mirando e5 e c5.",9:"...c5 de novo!",15:"...f6 ataca a ponta da corrente."}),
("b","1.e4","Francesa: 2.Nf3 d5 3.exd5","e4 e6 Nf3 d5 exd5 exd5 d4 Nf6 Bd3 Bd6 O-O O-O",
 {5:"Igual à variante da Troca: desenvolva e roque."}),
("b","1.e4","Francesa: 2.Bc4","e4 e6 Bc4 d5 exd5 exd5 Bb5+ c6 Be2 Bd6 d4 Ne7 Nf3 O-O",
 {3:"...d5 ataca o bispo com ganho de tempo.",7:"...c6 bloqueia o xeque e expulsa o bispo.",11:"Ne7 deixa f6 livre e evita cravadas."}),
("b","1.e4","Francesa: 2.Qh5 / 2.Qf3 (dama cedo)","e4 e6 Qf3 d5 exd5 exd5 d4 Nf6 Bd3 Be7 Ne2 O-O",
 {1:"Com ...e6 o mate pastor não funciona — f7 está protegido pela dama.",3:"...d5 contra-ataca o centro.",7:"Desenvolva atacando a dama quando der (Bg4 depois)."}),
("b","1.e4","Francesa: 2.d3 (Ataque Índio do Rei)","e4 e6 d3 d5 Nd2 c5 Ngf3 Nc6 g3 Nf6 Bg2 Be7 O-O O-O",
 {5:"Ocupe o centro com ...c5 e ...Nc6.",13:"Desenvolvimento normal. Plano: ...b5 avançar no lado da dama."}),
("b","1.d4","Contra 1.d4 2.c4 (Gambito da Dama Recusado)","d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6",
 {1:"1...d5 e depois ...e6: a MESMA estrutura da Francesa.",3:"Não pegue o peão c4: recuse com ...e6.",9:"Roque cedo.",13:"...c6 deixa tudo sólido. Plano: ...dxc4 e ...Nd5."}),
("b","1.d4","Contra o London (2.Bf4)","d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3 b6",
 {5:"...e6 e depois ...c5: ideia de sempre.",11:"...Bd6 desafia o bispo de f4.",15:"...b6 e ...Bb7: desenvolvimento completo."}),
("b","1.d4","Contra 2.Nf3 / 2.e3 (sistema Colle)","d4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 Nbd2 Bd6 O-O O-O",
 {7:"...c5 de novo — atacando o centro.",13:"Roque. Quem desenvolve primeiro tem a iniciativa."}),
("b","Outras","Contra 1.e3 / 1.d3 / 1.Nf3","e3 d5 d4 Nf6 Nf3 e6 Bd3 c5 c3 Nc6 O-O Bd6",
 {1:"Contra lances calmos: ocupe o centro com ...d5. Jogando ...e5 nessas linhas você ficava abaixo de 45%.",5:"...e6, ...c5, ...Nc6, ...Bd6, roque: o mesmo plano de sempre."}),
("b","Outras","Contra 1.c4 (Inglesa)","c4 e6 Nc3 d5 d4 Nf6 Nf3 Be7 Bg5 O-O",
 {1:"...e6 e ...d5: volte para sua estrutura.",9:"Transpõe para o Gambito da Dama."}),
]
out=[]
eng=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish')
for side,grp,name,mv,notes in L:
    b=chess.Board(); sans=mv.split()
    for s in sans: b.push_san(s)
    ev=eng.analyse(b,chess.engine.Limit(depth=16))['score'].pov(chess.WHITE if side=='w' else chess.BLACK).score(mate_score=10000)
    print(f'{side} {name:45s} {ev:+5d}')
    for k in notes: assert k<len(sans),(name,k)
    out.append(dict(side=side,group=grp,name=name,moves=sans,notes={str(k):v for k,v in notes.items()}))
eng.quit()
json.dump(out,open('work/data/lines.json','w'),ensure_ascii=False)
