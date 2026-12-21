# Aulas de abertura (app/course.js): a teoria escrita lance a lance, conferida com o Stockfish.
# Formato de cada linha: lances em SAN; um comentário {entre chaves} logo depois de um lance explica aquele lance.
# "+N" no fim estende a linha com N lances do Stockfish (explicados automaticamente).
# Uso: python3 scripts/course.py   (avisa se algum lance da teoria perde mais de 1,5 peão)
import json, re, sys, chess, chess.engine
sys.path.insert(0, 'scripts')
from openings import why

C = {}
def op(oid, idea, plan, chapters):
    C[oid] = dict(idea=idea, plan=plan, ch=chapters)
def ch(name, kind, line):
    return dict(name=name, kind=kind, line=line)

# =================== VOCÊ DE BRANCAS ===================
op('ponz', 'Com 3.c3 você prepara d4 para ter dois peões no centro (e4 e d4). Se ele não fizer nada, você fica com o centro e mais espaço.',
   ['Jogue d4 o mais rápido possível.', 'Se ele capturar em d4, recapture com o peão (cxd4) para manter dois peões no centro.', 'Bispo em d3 ou c4, depois roque.'], [
 ch('3…Nf6 4.d4 Nxe4: empurre com d5', 'principal',
    'e4 e5 Nf3 Nc6 c3 {A Ponziani. O peão em c3 prepara d4.} Nf6 {A resposta mais comum: ele ataca o seu peão e4.} '
    'd4 {Não perca tempo defendendo e4. Contra-ataque no centro!} Nxe4 {Ele pega o peão.} '
    'd5 {Empurre: o peão ataca o cavalo de c6, que precisa fugir.} Ne7 {O cavalo foge para e7.} '
    'Nxe5 {Agora você recupera o peão. Material igual e você tem mais espaço.} Ng6 {Ele ataca o seu cavalo.} '
    'Bd3 {O bispo ataca o cavalo de e4 e prepara o roque.} Nxe5 Bxe4 {Você recaptura e o seu bispo fica forte no centro.} Bc5 O-O {Roque: rei seguro. Posição equilibrada e fácil de jogar.} +4'),
 ch('3…Nf6 4.d4 exd4: avance com e5', 'variante',
    'e4 e5 Nf3 Nc6 c3 Nf6 d4 exd4 {Ele captura no centro.} e5 {Avance! O peão ataca o cavalo de f6.} Nd5 {O cavalo vai para o centro.} '
    'cxd4 {Recapture com o peão c3: você fica com dois peões no centro (d4 e e5).} d6 {Ele ataca o seu peão e5.} '
    'Bc4 {O bispo ataca o cavalo de d5.} Nb6 {O cavalo foge.} Bb5 {O bispo crava o cavalo de c6 e aumenta a pressão em e5.} +4'),
 ch('3…Bc5: abra o centro com d4', 'variante',
    'e4 e5 Nf3 Nc6 c3 Bc5 {O bispo mira f2.} d4 {Mesmo plano: d4, e agora o peão ainda ataca o bispo.} exd4 '
    'cxd4 {Recapture com o peão: dois peões no centro e o bispo dele é atacado de novo.} Bb4+ {Ele dá xeque.} '
    'Bd2 {Bloqueie com o bispo: oferece a troca.} Bxd2+ Nbxd2 {Recapture com o cavalo: ele se desenvolve.} d5 {Ele ataca o seu centro.} '
    'exd5 Qxd5 Bc4 {O bispo sai com ataque na dama dele: você ganha tempo.} +4'),
 ch('3…Bc5 4.d4 exd4 5.cxd4 Bb6: empurre com d5', 'armadilha',
    'e4 e5 Nf3 Nc6 c3 Bc5 d4 exd4 cxd4 Bb6 {Ele recua o bispo.} d5 {Empurre: o peão ataca o cavalo de c6.} '
    'Ne5? {Erro comum: o cavalo vai para o centro, mas ali você captura.} Nxe5 {Você ganha o cavalo dele.} +4'),
 ch('3…d5: ataque com a dama em a4', 'variante',
    'e4 e5 Nf3 Nc6 c3 d5 {Ele ataca o seu peão e4 na hora.} Qa4 {A dama crava o cavalo de c6, que protege e5.} f6 {Ele protege e5 com um peão.} '
    'Bb5 {Aumente a pressão no cavalo cravado.} Nge7 {Ele defende o cavalo.} exd5 {Capture no centro.} Qxd5 d4 {Abra o jogo: as peças dele ainda estão presas.} +4'),
 ch('3…Qf6 ou 3…Qe7: a dama cedo', 'estranho',
    'e4 e5 Nf3 Nc6 c3 Qf6 {A dama sai cedo. Não é proibido, mas tira a casa f6 do cavalo dele.} '
    'd4 {Continue o plano: d4. As suas peças vão sair atacando a dama.} exd4 Bg5 {O bispo sai com ataque na dama: você ganha tempo.} +6'),
])

op('estr', 'Ele saiu da teoria cedo. A regra: não tenha medo. Desenvolva peças que ameaçam alguma coisa, de preferência a dama dele. Cada vez que ela foge, você ganha um lance.',
   ['Desenvolva com ameaça (Nc3, Bc4, d4).', 'Não pegue peão se isso atrasar o desenvolvimento.', 'Roque cedo e abra o centro.'], [
 ch('2…Qf6: a dama na frente do cavalo', 'estranho',
    'e4 e5 Nf3 Qf6 {A dama sai cedo e tira a casa f6 do cavalo dele.} Nc3 {Desenvolva. A ameaça é Nd5, atacando a dama e o peão c7.} c6 {Ele tira a casa d5 do seu cavalo.} '
    'd4 {Abra o centro: a dama dele vai ficar exposta.} exd4 e5 {Avance com ataque na dama!} Qg6? Nxd4 {Recupere o peão. Você está bem desenvolvido e a dama dele perdeu tempo.} +4'),
 ch('2…Bc5: pegue o peão e5', 'estranho',
    'e4 e5 Nf3 Bc5 {Ele deixa o peão e5 sem proteção.} Nxe5 {Pegue o peão! Ele ficou de graça.} Qe7 {Ele ataca o seu cavalo.} '
    'd4 {Proteja o cavalo e ataque o bispo ao mesmo tempo.} Bd6 Nf3 {Recue o cavalo: você ganhou um peão e tem o centro.} +4'),
 ch('2…d5: o Gambito Elefante', 'estranho',
    'e4 e5 Nf3 d5 {Ele oferece um peão para abrir o jogo.} exd5 {Capture.} e4 {Ele ataca o seu cavalo.} Qe2 {A dama ataca o peão e4 e protege o cavalo indiretamente.} '
    'Nf6 d3 {Ataque o peão de novo e abra o caminho do bispo c1.} +6'),
 ch('2…Qe7: a dama na frente do bispo', 'estranho',
    'e4 e5 Nf3 Qe7 {A dama tranca o bispo de f8.} Nc3 {Desenvolva com calma.} Nf6 Bc4 {O bispo mira f7.} c6 d4 {Abra o centro: o bispo dele em f8 ainda não saiu.} +4'),
 ch('2…f5: o Gambito Letão', 'estranho',
    'e4 e5 Nf3 f5 {Gambito agressivo, mas arriscado para ele.} Nxe5 {Pegue o peão e5. O cavalo fica forte no centro.} Qf6 d4 {Proteja o cavalo com o peão.} d6 '
    'Nc4 {Recue o cavalo para uma casa segura.} fxe4 Nc3 {Desenvolva e ataque o peão e4.} +4'),
])

op('ital', 'O bispo vai para c4 e mira f7, o ponto fraco das pretas. Na versão tranquila (Giuoco Piano) você monta o centro com c3 e d3/d4 e faz o roque.',
   ['Bc4, c3, d3, roque.', 'Torre em e1, cavalo b1-d2-f1-g3.', 'Só depois abra o jogo com d4.'], [
 ch('Giuoco Piano: c3 e d3', 'principal',
    'e4 e5 Nf3 Nc6 Bc4 {O bispo mira f7.} Bc5 {Ele faz o mesmo, mirando f2.} c3 {Prepara d4 e dá casa de recuo para o bispo (c2).} Nf6 '
    'd3 {Protege e4. Sem pressa: desenvolva tudo primeiro.} d6 O-O {Rei seguro antes de atacar.} O-O Re1 {Torre na coluna e, apoiando e4.} a6 '
    'Bb3 {Recue o bispo antes de ele trocar com …Na5.} Ba7 Nbd2 {O cavalo vai para f1 e g3.} +2'),
 ch('Dois Cavalos: 3…Nf6 4.d3', 'variante',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 {Ele ataca e4.} d3 {Proteja e4 com calma. Evita complicações.} Be7 O-O O-O Re1 d6 c3 {Dá a casa c2 para o bispo.} Na5 {Ele quer trocar o seu bispo.} Bb5 {Fuja: o bispo vai para b5.} a6 Ba4 b5 Bc2 +2'),
 ch('Armadilha: 3…Nd4 (não pegue o peão!)', 'armadilha',
    'e4 e5 Nf3 Nc6 Bc4 Nd4 {Ele deixa e5 sem proteção, mas é uma armadilha.} Nxd4 {Troque os cavalos. Se você jogar Nxe5?? vem …Qg5! atacando o cavalo e o peão g2.} exd4 '
    'O-O {Roque e depois c3 para abrir o jogo.} +4'),
])

op('esco', 'Com 3.d4 você abre o centro na hora. As peças saem rápido e o jogo fica aberto.',
   ['Depois de 3…exd4, recapture com o cavalo (Nxd4).', 'Desenvolva com Nc3, Be2 ou Bc4 e roque.', 'Contra …Bc5, jogue Be3 para trocar o bispo dele.'], [
 ch('3…exd4 4.Nxd4 Nf6: troque e avance', 'principal',
    'e4 e5 Nf3 Nc6 d4 {A Escocesa: abra o centro na hora.} exd4 Nxd4 {Recapture com o cavalo, bem no centro.} Nf6 {Ele ataca o seu peão e4.} '
    'Nxc6 {Troque os cavalos: os peões dele ficam dobrados.} bxc6 e5 {Avance com ataque no cavalo de f6.} Qe7 {Ele crava o seu peão.} Qe2 {Proteja o peão e5.} Nd5 c4 {Expulse o cavalo do centro.} +4'),
 ch('3…exd4 4.Nxd4 Bc5: Be3', 'variante',
    'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 {O bispo ataca o seu cavalo.} Be3 {Proteja o cavalo com o bispo.} Qf6 {Ele ataca d4 de novo.} c3 {O peão protege o cavalo.} Nge7 Bc4 {Desenvolva e prepare o roque.} +4'),
])

op('espa', 'O bispo vai para b5 e ataca o cavalo que protege e5. É a abertura mais clássica do xadrez: pressão lenta e duradoura.',
   ['Bb5, roque, Re1, c3 e d4.', 'Contra …a6, recue o bispo para a4.', 'Não troque o bispo pelo cavalo sem motivo.'], [
 ch('3…a6: a Defesa Morphy', 'principal',
    'e4 e5 Nf3 Nc6 Bb5 {A Espanhola: o bispo ataca o defensor de e5.} a6 {Ele pergunta ao bispo o que ele quer.} Ba4 {Mantenha a pressão.} Nf6 O-O {Roque cedo. O peão e4 está protegido indiretamente.} Be7 '
    'Re1 {Agora sim proteja e4.} b5 Bb3 {O bispo continua mirando f7.} d6 c3 {Prepara d4.} O-O h3 {Tira a casa g4 do bispo dele antes de jogar d4.} +2'),
 ch('3…Nf6: a Berlinense', 'variante',
    'e4 e5 Nf3 Nc6 Bb5 Nf6 {Ele ataca e4.} O-O {Roque. Se ele pegar o peão, você recupera.} Nxe4 d4 {Abra o centro.} Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 +4'),
])

op('grei', 'Você dá o peão f4 para tirar o peão e5 dele do centro e abrir a coluna f. É um gambito de ataque: mais risco, mais diversão.',
   ['Se ele aceitar (…exf4), jogue Nf3 para impedir …Qh4+.', 'Depois d4 e Bxf4 para recuperar o peão.', 'Se ele recusar com …Bc5, não roque cedo: jogue Nf3, c3 e d4.'], [
 ch('Gambito aceito: 2…exf4 3.Nf3', 'principal',
    'e4 e5 f4 {O Gambito do Rei.} exf4 {Ele aceita o peão.} Nf3 {Impede …Qh4+ e prepara d4.} g5 {Ele protege o peão f4 com outro peão.} h4 {Ataque a corrente de peões dele.} g4 Ne5 {O cavalo vai para o centro. Ele mira f7 e g4.} Nf6 d4 {Centro forte. Depois Bxf4 recupera o peão.} +4'),
 ch('Gambito recusado: 2…Bc5', 'variante',
    'e4 e5 f4 Bc5 {O bispo impede o seu roque.} Nf3 {Desenvolva.} d6 c3 {Prepara d4 para tirar o bispo dele de c5.} Nf6 d4 +4'),
])

op('petr', 'A Petrov é sólida: ele copia você e ataca e4. Você pega o peão e5 primeiro e, se ele copiar de novo, há uma armadilha.',
   ['3.Nxe5: pegue o peão.', 'Se ele copiar com 3…Nxe4?, jogue Qe2!', 'Contra o certo (3…d6), recue o cavalo e jogue d4.'], [
 ch('Armadilha: 3…Nxe4? 4.Qe2!', 'armadilha',
    'e4 e5 Nf3 Nf6 {A Petrov.} Nxe5 {Pegue o peão e5.} Nxe4? {Ele copia, mas é um erro.} Qe2 {A dama ataca o cavalo na coluna e.} Nf6? {O cavalo foge… (o certo era …Qe7).} '
    'Nc6+ {…e o xeque descoberto ataca a dama dele: você ganha a dama!} +2'),
 ch('O certo: 3…d6', 'principal',
    'e4 e5 Nf3 Nf6 Nxe5 d6 {Ele ataca o seu cavalo primeiro.} Nf3 {Recue o cavalo para casa.} Nxe4 {Agora ele pega o peão.} d4 {Centro forte.} d5 Bd3 {Ataque o cavalo de e4.} Be7 O-O O-O c4 +2'),
])

op('phil', 'Com 2…d6 ele protege e5 de um jeito passivo. Ataque o centro com d4 na hora.',
   ['d4 imediatamente.', 'Recapture com o cavalo (Nxd4).', 'Nc3, Be2 ou Bc4, roque. Mais espaço para você.'], [
 ch('Philidor: 3.d4', 'principal',
    'e4 e5 Nf3 d6 {A Philidor.} d4 {Ataque o centro na hora.} exd4 Nxd4 {Recapture com o cavalo, bem no centro.} Nf6 Nc3 Be7 Be2 O-O O-O {Desenvolvido e com mais espaço.} +4'),
])

op('dami', 'Com 2…f6 ele protege e5 com um peão e enfraquece o rei. Dá para sacrificar o cavalo e atacar.',
   ['Nxe5! fxe5 e Qh5+.', 'Se o rei fugir para e7, Qxe5+ e Bc4+.', 'Se ele não capturar o cavalo, recue com Nf3: você ganhou um peão.'], [
 ch('O sacrifício Nxe5', 'armadilha',
    'e4 e5 Nf3 f6? {Enfraquece o rei. É um erro.} Nxe5 {Sacrifique o cavalo!} fxe5? Qh5+ {Xeque.} Ke7 {Se 4…g6, Qxe5+ ganha a torre de h8.} Qxe5+ Kf7 Bc4+ {O rei dele está sem proteção.} d5 Bxd5+ Kg6 +3'),
])

op('vesc', 'Na Escandinava ele captura em d5 e a dama dele vai para o centro cedo. Você desenvolve com ataque na dama.',
   ['exd5 e depois Nc3 com ataque na dama.', 'd4, Nf3, Bc4 ou Bd3, roque.', 'Contra 2…Nf6, jogue d4 e recupere o tempo.'], [
 ch('2…Qxd5 3.Nc3', 'principal',
    'e4 d5 {A Escandinava.} exd5 Qxd5 {A dama dele vai para o centro.} Nc3 {Desenvolva com ataque na dama: você ganha um tempo.} Qa5 {A casa mais segura para a dama.} '
    'd4 Nf6 Nf3 Bf5 Bc4 {Bispo ativo, mirando f7.} e6 Bd2 {Prepara Nd5 ou Nb5, ameaçando a dama.} c6 Qe2 +2'),
 ch('2…Nf6 3.d4', 'variante',
    'e4 d5 exd5 Nf6 {Ele quer recuperar o peão com o cavalo.} d4 {Ocupe o centro.} Nxd5 Nf3 Bg4 Be2 e6 O-O +2'),
])

op('vcar', 'A Caro-Kann (1…c6 e 2…d5) é sólida. Com o Avanço (3.e5) você ganha espaço e deixa o jogo fechado. Se preferir jogo mais tranquilo, 3.Nc3 também é ótimo.',
   ['2.d4 e 3.e5.', 'Nf3, Be2, roque. Depois c3 e Nbd2.', 'O bispo dele vai para f5: não deixe ele trocar de graça.'], [
 ch('Avanço: 3.e5', 'principal',
    'e4 c6 {A Caro-Kann.} d4 {Centro.} d5 e5 {Avance: ganha espaço.} Bf5 {O bispo dele sai antes de …e6.} Nf3 e6 Be2 {Desenvolvimento calmo.} c5 O-O Nc6 c3 {Mantenha o peão d4 protegido.} +2'),
 ch('Clássica: 3.Nc3 e Ng3', 'variante',
    'e4 c6 d4 d5 Nc3 {Proteja e4 com o cavalo.} dxe4 Nxe4 {Recapture: o cavalo fica no centro.} Bf5 {O bispo ataca o cavalo.} Ng3 {Fuja e ataque o bispo.} Bg6 Nf3 Nd7 h4 {Ameaça h5, prendendo o bispo.} h6 h5 Bh7 Bd3 {Troque o bispo dele, que é a peça boa das pretas.} Bxd3 Qxd3 +2'),
 ch('Troca: 3.exd5', 'variante',
    'e4 c6 d4 d5 exd5 {A Troca: jogo simples.} cxd5 Bd3 {O bispo mira h7.} Nc6 c3 {Proteja d4.} Nf6 Bf4 {Bispo ativo.} Bg4 Qb3 {A dama ataca b7.} +2'),
])

op('alie', 'O Gambito Alien (do Witty Alien) é uma armadilha contra a Caro-Kann. O cavalo vai para g5 de olho em f7. Se ele jogar …h6, você sacrifica o cavalo em f7 e ataca o rei.',
   ['5.Ng5 e espere …h6.', '6.Nxf7! Kxf7 7.Bc4+.', 'Traga a dama e o outro cavalo rápido. Atenção: o Stockfish acha o sacrifício duvidoso. É arma surpresa.'], [
 ch('5…h6 6.Nxf7!', 'principal',
    'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 {O Gambito Alien: o cavalo mira f7.} h6 {Ele ataca o cavalo, que é o que você quer.} '
    'Nxf7 {O sacrifício! Você dá o cavalo para tirar o rei preto de casa.} Kxf7 Bc4+ {Xeque, e o bispo mira o rei.} e6 Nf3 {Traga o outro cavalo para atacar.} +4'),
 ch('5…Bf5: jogo normal', 'variante',
    'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 Bf5 {Ele desenvolve e não cai na armadilha.} Bd3 {Troque os bispos.} Bxd3 Qxd3 h6 N5f3 {O cavalo volta. Jogo normal e equilibrado.} +4'),
])

op('vfra', 'Na Francesa o peão dele em e6 tranca o bispo de c8. Com o Avanço (3.e5) você ganha espaço; ele vai atacar o seu peão d4.',
   ['2.d4 e 3.e5.', 'c3 e Nf3 para proteger d4.', 'Bd3 ou Be2 e roque. Cuidado com …Qb6 atacando b2 e d4.'], [
 ch('Avanço: 3.e5', 'principal',
    'e4 e6 {A Francesa.} d4 d5 e5 {Avance: ganha espaço.} c5 {Ele ataca d4.} c3 {Proteja d4 com o peão.} Nc6 Nf3 Qb6 {Ele ataca d4 e b2.} a3 {Prepara b4 e ganha espaço.} c4 Nbd2 +2'),
])

op('vsic', 'Contra a Siciliana (1…c5) o jeito mais fácil para você é a Alapin: 2.c3, a mesma ideia da Ponziani. O c3 prepara d4 e você fica com dois peões no centro.',
   ['2.c3 e depois d4.', 'Se ele capturar em d4, recapture com o peão (cxd4).', 'Nf3, Bd3 ou Bc4, roque. A Siciliana Aberta é a outra opção, com mais teoria.'], [
 ch('Alapin 2.c3: contra 2…Nf6, avance com e5', 'principal',
    'e4 c5 {A Siciliana: ele ataca o centro pelo lado.} c3 {A Alapin: igual à Ponziani, o c3 prepara d4.} Nf6 {Ele ataca o seu peão e4.} '
    'e5 {Avance com ataque no cavalo.} Nd5 d4 {Agora sim, d4: dois peões no centro.} cxd4 Nf3 {Desenvolva. Você recaptura em d4 depois.} Nc6 cxd4 {Recapture com o peão.} d6 Bc4 {O bispo ataca o cavalo de d5.} Nb6 Bb5 {O bispo crava o cavalo de c6, que protegia e5.} +2'),
 ch('Alapin 2.c3: contra 2…d5', 'variante',
    'e4 c5 c3 d5 {Ele ataca e4 na hora.} exd5 Qxd5 {A dama dele vai para o centro.} d4 {Centro! E a dama dele não tem um bom lugar.} Nf6 Nf3 e6 Be2 Nc6 O-O {Roque. Depois Be3 e Na3 ou Nbd2.} cxd4 cxd4 +2'),
 ch('Alapin 2.c3: contra 2…Nc6', 'variante',
    'e4 c5 c3 Nc6 d4 {O plano de sempre: d4.} cxd4 cxd4 {Dois peões no centro.} d5 exd5 Qxd5 Nf3 {Desenvolva com calma.} e5 Nc3 {O cavalo sai com ataque na dama.} Bb4 Be2 +2'),
 ch('Siciliana Aberta', 'principal',
    'e4 c5 {A Siciliana.} Nf3 d6 d4 {Abra o centro.} cxd4 Nxd4 {Recapture com o cavalo.} Nf6 Nc3 a6 Be2 {Desenvolvimento simples.} e5 Nb3 Be7 O-O +2'),
])

op('vale', 'Na Alekhine ele provoca você a avançar os peões. Avance com calma e mantenha o centro protegido.',
   ['e5 empurrando o cavalo.', 'd4 e Nf3.', 'Be2 e roque.'], [
 ch('Variante moderna: 4.Nf3', 'principal',
    'e4 Nf6 {A Alekhine: ele ataca e4.} e5 {Avance com ataque no cavalo.} Nd5 d4 d6 Nf3 {Desenvolva e proteja e5.} Bg4 Be2 e6 O-O Be7 c4 {Expulse o cavalo do centro.} Nb6 +2'),
])

op('vpir', 'Na Pirc ou na Moderna ele deixa você montar o centro e ataca depois. Monte o centro e desenvolva com calma.',
   ['d4 e Nc3.', 'Nf3 e Be2, roque.', 'Mantenha os dois peões centrais (e4 e d4).'], [
 ch('Sistema clássico', 'principal',
    'e4 d6 {A Pirc.} d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 {Desenvolvimento clássico.} O-O O-O c6 a4 {Impede …b5.} Nbd7 h3 +2'),
 ch('Contra 1…g6 (Moderna)', 'variante',
    'e4 g6 {A Moderna.} d4 Bg7 Nc3 d6 Nf3 Nf6 Be2 O-O O-O +2'),
])

op('lond', 'O London é um sistema: você joga quase sempre os mesmos lances, não importa o que ele faça. Bom para quem não quer decorar muita teoria.',
   ['d4, Bf4, e3, Nf3, c3, Bd3, Nbd2, roque.', 'O bispo sai para f4 ANTES de e3.', 'Contra …c5 e …Qb6, proteja b2 com Qb3 ou Qc1.'], [
 ch('Contra …d5 e …e6', 'principal',
    'd4 d5 Bf4 {O bispo sai antes de e3.} Nf6 e3 e6 Nf3 c5 c3 {Mantenha d4 protegido.} Nc6 Nbd2 Bd6 Bg3 {Não deixe ele trocar o bispo e dobrar os seus peões.} O-O Bd3 +2'),
 ch('Contra …Bf5', 'variante',
    'd4 d5 Bf4 Bf5 {Ele copia você.} e3 e6 Nf3 Nf6 c4 {Ataque d5: o bispo dele saiu e b7 está fraco.} c6 Nc3 Nbd7 Qb3 {Ataca b7.} +2'),
 ch('Contra …g6 (Índia do Rei)', 'variante',
    'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 {Dá casa para o bispo em h2.} c5 c3 +2'),
])

op('gdam', 'No Gambito da Dama você oferece o peão c4 para tirar o peão d5 dele do centro. Não é um gambito de verdade: você quase sempre recupera o peão.',
   ['d4 e c4.', 'Nc3, Bg5, e3, Nf3.', 'Contra …dxc4, jogue e3 ou e4 e Bxc4.'], [
 ch('Recusado: 2…e6', 'principal',
    'd4 d5 c4 {O Gambito da Dama.} e6 {Ele protege d5.} Nc3 Nf6 Bg5 {Crava o cavalo de f6.} Be7 e3 O-O Nf3 Nbd7 Rc1 +2'),
 ch('Aceito: 2…dxc4', 'variante',
    'd4 d5 c4 dxc4 {Ele pega o peão.} e4 {Ocupe o centro. Você recupera c4 depois.} e5 Nf3 exd4 Bxc4 {Recupere o peão com o bispo.} Nc6 O-O +2'),
 ch('Eslava: 2…c6', 'variante',
    'd4 d5 c4 c6 {A Eslava.} Nf3 Nf6 Nc3 dxc4 a4 {Impede …b5, que protegeria o peão.} Bf5 e3 e6 Bxc4 +2'),
])

# =================== VOCÊ DE PRETAS ===================
op('fran', 'Na Francesa você joga …e6 e …d5 e ataca o centro dele. A ideia mais importante: …c5 cedo, atacando o peão d4.',
   ['1…e6 e 2…d5.', '…c5 cedo para atacar d4.', '…Nc6 e …Qb6 aumentam a pressão em d4.'], [
 ch('3.e5 (Avanço): …c5 já!', 'principal',
    'e4 e6 d4 d5 e5 {Ele avança e ganha espaço.} c5 {Ataque o peão d4 na hora. Esta é a ideia principal da Francesa!} c3 Nc6 Nf3 Qb6 {Mais pressão em d4 e ataque em b2.} Be2 cxd4 cxd4 Nge7 {O cavalo vai para f5, atacando d4 mais uma vez.} +2'),
 ch('3.exd5 (Troca)', 'variante',
    'e4 e6 d4 d5 exd5 exd5 {Recapture com o peão: posição simétrica e tranquila.} Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4 {Copie: desenvolvimento simples.} +2'),
 ch('3.Nc3: a Rubinstein (…dxe4)', 'variante',
    'e4 e6 d4 d5 Nc3 dxe4 {Troque no centro: o jogo fica mais simples.} Nxe4 Nd7 Nf3 Ngf6 Nxf6+ Nxf6 Bd3 c5 {De novo …c5 atacando d4.} +2'),
 ch('2.Nf3: …d5 do mesmo jeito', 'variante',
    'e4 e6 Nf3 d5 {Ataque e4.} Nc3 Nf6 e5 Nfd7 d4 c5 {…c5: a ideia de sempre.} +2'),
 ch('2.Qh5 ou 2.Qf3: a dama cedo', 'estranho',
    'e4 e6 Qf3 {A dama sai cedo.} d5 {Ataque o centro.} exd5 exd5 d4 Nf6 Bd3 Bd6 Ne2 O-O {Desenvolva tudo: a dama dele só perdeu tempo.} +2'),
 ch('2.Bc4: …d5 com ataque no bispo', 'estranho',
    'e4 e6 Bc4 d5 {O peão ataca o bispo e o peão e4.} exd5 exd5 Bb3 Nf6 d4 Bd6 Nf3 O-O O-O +2'),
 ch('2.d3 e g3: o Ataque Índio do Rei', 'variante',
    'e4 e6 d3 {Ele não joga d4: quer colocar o bispo em g2.} d5 Nd2 Nf6 Ngf3 c5 {…c5: ganhe espaço.} g3 Nc6 Bg2 Be7 O-O O-O {Desenvolvido. Depois …b5 e ataque no lado da dama.} +2'),
])

op('caro', 'Na Caro-Kann você joga …c6 e …d5. É sólida: o bispo de c8 sai antes de você fechar com …e6.',
   ['1…c6 e 2…d5.', 'Bispo para f5 antes de …e6.', 'Depois …Nd7, …Ngf6, …e6 e roque.'], [
 ch('Clássica: 4…Bf5', 'principal',
    'e4 c6 {A Caro-Kann.} d4 d5 Nc3 dxe4 Nxe4 Bf5 {O bispo sai com ataque no cavalo.} Ng3 Bg6 h4 h6 {Dá casa para o bispo em h7.} Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 +2'),
 ch('Avanço: 3.e5 Bf5', 'variante',
    'e4 c6 d4 d5 e5 Bf5 {O bispo sai antes de …e6.} Nf3 e6 Be2 c5 {Ataque o centro dele.} O-O Nc6 c3 cxd4 cxd4 Nge7 +2'),
 ch('Troca: 3.exd5', 'variante',
    'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 {O bispo sai ativo.} Qb3 Qd7 +2'),
])

op('sici', 'Na Siciliana você responde 1.e4 com …c5: ataca o centro pelo lado. É a defesa mais combativa, mas tem muita teoria.',
   ['1…c5 e …d6 ou …Nc6.', 'Troque o peão c pelo peão d dele (…cxd4).', 'Desenvolva e use a coluna c semiaberta.'], [
 ch('Aberta: Najdorf (5…a6)', 'principal',
    'e4 c5 {A Siciliana.} Nf3 d6 d4 cxd4 {Troque o seu peão de lado pelo peão central dele.} Nxd4 Nf6 Nc3 a6 {A Najdorf: tira b5 das peças dele.} Be2 e5 Nb3 Be7 O-O O-O +2'),
 ch('Alapin: 2.c3', 'variante',
    'e4 c5 c3 {Ele quer d4 com apoio.} Nf6 {Ataque e4 antes.} e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 +2'),
 ch('2.Nc3 (Grand Prix)', 'variante',
    'e4 c5 Nc3 Nc6 f4 g6 Nf3 Bg7 Bc4 e6 {Fecha a diagonal do bispo dele.} f5 Nge7 +2'),
])

op('escb', 'Na Escandinava você ataca e4 com …d5 no primeiro lance. A dama vai para d5 e depois para a5, uma casa segura.',
   ['…d5 e …Qxd5.', 'Contra Nc3, dama em a5.', '…Nf6, …Bf5, …e6, …c6.'], [
 ch('2…Qxd5 3.Nc3 Qa5', 'principal',
    'e4 d5 {A Escandinava.} exd5 Qxd5 Nc3 Qa5 {A casa mais segura para a dama.} d4 Nf6 Nf3 Bf5 {O bispo sai antes de …e6.} Bc4 e6 Bd2 c6 {Agora a dama tem para onde fugir (c7).} +2'),
 ch('2.e5: …Bf5 e …e6', 'variante',
    'e4 d5 e5 {Ele avança: fica parecido com a Caro-Kann.} Bf5 d4 e6 Nf3 c5 {Ataque o centro.} c3 Nc6 +2'),
 ch('2.Nc3: …d4 ou …dxe4', 'variante',
    'e4 d5 Nc3 dxe4 Nxe4 Bf5 {Ataque o cavalo.} Ng3 Bg6 Nf3 Nd7 d4 e6 +2'),
])

op('e5pr', 'Com 1…e5 o jogo fica aberto. Proteja f7 e e5, desenvolva os cavalos antes dos bispos e faça o roque cedo.',
   ['…Nc6 e …Nf6.', 'Contra a dama cedo, desenvolva com ataque nela.', 'Contra Ng5 atacando f7, …d5!'], [
 ch('Contra a Italiana: Giuoco Piano', 'principal',
    'e4 e5 Nf3 Nc6 Bc4 Bc5 {Copie: o seu bispo mira f2.} c3 Nf6 d3 d6 O-O O-O {Jogo tranquilo e equilibrado.} Re1 a6 +2'),
 ch('Contra 2.Qh5 (mate pastor)', 'armadilha',
    'e4 e5 Qh5 {A dama ataca e5 e f7.} Nc6 {Proteja e5.} Bc4 {Agora a ameaça é Qxf7#!} g6 {Bloqueie a dama.} Qf3 {A ameaça continua em f7.} Nf6 {Proteja f7 com o cavalo e desenvolva.} '
    'Ne2 Bg7 {Bispo no fianchetto. A dama dele só perdeu tempo.} +4'),
 ch('Contra 4.Ng5 (Fried Liver)', 'armadilha',
    'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 {O cavalo ataca f7.} d5 {Bloqueie o bispo!} exd5 Na5 {Não recapture com o cavalo (…Nxd5? permite Nxf7!). Ataque o bispo.} '
    'Bb5+ c6 dxc6 bxc6 Be2 h6 {Expulse o cavalo.} Nf3 e4 {Você ganha tempo e espaço pelo peão.} +2'),
 ch('Contra a Escocesa (3.d4)', 'variante',
    'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 {Ataque e4.} Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6 {Crava o peão c4.} +2'),
])

op('d4d5', 'Contra 1.d4, …d5 e …e6: é a mesma estrutura da Francesa. Depois …c5 e …Nc6 pressionam o centro.',
   ['…d5, …Nf6, …e6.', '…c5 para atacar d4.', '…Nc6, …Bd6 e roque.'], [
 ch('Contra 2.Nf3 e 3.e3 (Colle)', 'principal',
    'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 {Ataque o centro.} c3 Nc6 Nbd2 Bd6 O-O O-O +2'),
])

op('gdr', 'No Gambito da Dama Recusado você protege d5 com …e6. É sólido e é a mesma ideia da Francesa.',
   ['…d5 e …e6.', '…Nf6, …Be7, roque.', 'Depois …c5 ou …c6 e …dxc4 para liberar o jogo.'], [
 ch('Ortodoxa: 4.Bg5', 'principal',
    'd4 d5 c4 e6 {Proteja d5.} Nc3 Nf6 Bg5 Be7 {Desfaça a cravada.} e3 O-O Nf3 h6 Bh4 b6 {O bispo vai para b7.} +2'),
 ch('Troca: 4.cxd5', 'variante',
    'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 O-O Bd3 c6 +2'),
])

op('vlon', 'Contra o London, a melhor ideia é atacar o centro com …c5 e pressionar b2 com …Qb6.',
   ['…d5, …Nf6, …e6.', '…c5 e …Nc6.', '…Qb6 atacando b2.'], [
 ch('…c5 e …Qb6', 'principal',
    'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 {Ataque o centro.} c3 Nc6 Nbd2 Bd6 {Ofereça a troca do bispo dele.} Bg3 O-O Bd3 Qe7 +2'),
])

op('hola', 'Na Holandesa você joga …f5 e controla e4. É agressiva: muitas vezes você ataca no lado do rei.',
   ['…f5, …Nf6, …e6, …Be7, roque.', 'Depois …d6 e …Qe8-h5 para atacar.', 'Contra 2.e4 (gambito), aceite e devolva o peão na hora certa.'], [
 ch('Contra g3 e Bg2', 'principal',
    'd4 f5 {A Holandesa.} g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6 Nc3 Qe8 {A dama vai para h5.} +2'),
 ch('Contra 2.Bg5', 'variante',
    'd4 f5 Bg5 {O bispo ataca e7.} h6 Bh4 g5 Bg3 Nf6 e3 d6 +2'),
])

op('indr', 'Na Índia do Rei você deixa ele montar o centro e depois ataca com …e5 ou …c5. O bispo em g7 é a peça mais forte.',
   ['…Nf6, …g6, …Bg7, …d6, roque.', 'Depois …e5 para atacar o centro.', 'Se o centro fechar, ataque no lado do rei com …f5.'], [
 ch('Clássica', 'principal',
    'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 {Ataque o centro.} O-O Nc6 d5 Ne7 {O cavalo vai para o lado do rei.} +2'),
])

op('ingl', 'Contra a Inglesa (1.c4) ou contra 1.Nf3 e g3 (o bispo dele no fianchetto, em g2): jogue …e6 e …d5, a sua estrutura de sempre.',
   ['…e6 e …d5.', '…Nf6, …Be7, roque.', 'Se ele jogar d4, vira um Gambito da Dama Recusado.'], [
 ch('…e6 e …d5', 'principal',
    'c4 e6 Nc3 d5 d4 Nf6 Nf3 Be7 Bg5 O-O {Virou um Gambito da Dama Recusado.} +2'),
 ch('Contra 1.Nf3 e g3 (bispo em g2)', 'variante',
    'Nf3 d5 {Ocupe o centro.} g3 {Ele vai colocar o bispo em g2 (fianchetto).} Nf6 Bg2 e6 {A sua estrutura da Francesa: sólida contra o bispo de g2.} O-O Be7 d3 O-O Nbd2 c5 {Ganhe espaço. Depois …Nc6 e …b5.} +2'),
])


# ----------------------------------------------------------------
def parse(line):
    toks = re.findall(r'\{[^}]*\}|\+\d+$|\S+', line.strip())
    moves, notes, ext = [], {}, 0
    for t in toks:
        if t.startswith('{'): notes[len(moves) - 1] = t[1:-1].strip()
        elif re.fullmatch(r'\+\d+', t): ext = int(t[1:])
        else: moves.append(t)
    return moves, notes, ext


def main():
    opens = {o['id']: o for o in json.loads(re.search(r'const OPEN=(.*);\n', open('app/openings.js').read()).group(1))}
    eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads': 4, 'Hash': 256})
    out = {}; warn = 0
    for oid, o in C.items():
        assert oid in opens, oid
        me = chess.WHITE if opens[oid]['side'] == 'w' else chess.BLACK
        chs = []
        for i, c in enumerate(o['ch']):
            moves, notes, ext = parse(c['line'])
            b = chess.Board(); sans = []
            for j, s in enumerate(moves):
                bad = s.endswith('?'); s0 = s.rstrip('?!')
                try: mv = b.parse_san(s0)
                except ValueError: sys.exit(f'ILEGAL {oid} "{c["name"]}" lance {j} {s}')
                inf = eng.analyse(b, chess.engine.Limit(depth=14), multipv=1)[0]
                best = inf['score'].pov(b.turn).score(mate_score=10000)
                got = eng.analyse(b, chess.engine.Limit(depth=14), root_moves=[mv])['score'].pov(b.turn).score(mate_score=10000)
                if best - got > 150 and not bad and oid != "alie":
                    print(f'AVISO {oid} "{c["name"]}" {j}:{s} perde {best - got} (melhor {b.san(inf["pv"][0])})'); warn += 1
                if j not in notes: notes[j] = why(b, mv, False)
                sans.append(b.san(mv)); b.push(mv)
            for _ in range(ext):
                if b.is_game_over(): break
                inf = eng.analyse(b, chess.engine.Limit(depth=16))
                mv = inf['pv'][0]; notes[len(sans)] = why(b, mv, False); sans.append(b.san(mv)); b.push(mv)
            # termina num lance seu e numa posição calma (sem troca pela metade)
            extra = 0
            def unsettled():
                if not b.move_stack: return False
                lm = b.pop(); cap = b.is_capture(lm); b.push(lm)
                return cap or b.is_check() or ((len(sans) % 2 == 1) != (me == chess.WHITE))
            while unsettled() and extra < 8 and not b.is_game_over():
                inf = eng.analyse(b, chess.engine.Limit(depth=16)); mv = inf['pv'][0]
                notes[len(sans)] = why(b, mv, False); sans.append(b.san(mv)); b.push(mv); extra += 1
            ev = eng.analyse(b, chess.engine.Limit(depth=16))['score'].pov(me).score(mate_score=10000)
            print(f'{oid:5} {ev:+5} {c["name"]}: ...{" ".join(sans[-6:])}')
            chs.append(dict(id=f'{oid}-{i}', name=c['name'], kind=c['kind'], moves=sans, notes={str(k): v for k, v in notes.items()},
                            bad=[j for j, s in enumerate(moves) if s.endswith('?')]))
        out[oid] = dict(idea=o['idea'], plan=o['plan'], ch=chs)
    eng.quit()
    open('app/course.js', 'w').write('const COURSE=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(out), 'aberturas,', sum(len(v['ch']) for v in out.values()), 'capítulos,', warn, 'avisos')


if __name__ == '__main__':
    main()
