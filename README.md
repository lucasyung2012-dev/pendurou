# pendurou

App de treino de xadrez feito a partir das minhas próprias partidas no chess.com.
O nome vem do meu erro mais comum: deixar peça **pendurada** (43% dos meus erros graves).

## O que tem no app

| Aba | O que faz |
|---|---|
| **Início** | Gráfico do rating, treino do dia, aberturas para focar e os 3 maiores problemas |
| **Aberturas** | 29 aberturas (Italiana, Ponziani, London, Francesa, Holandesa, Gambito Alien…), cada uma com um mini-tabuleiro de ícone. Primeiro as que eu mais erro. Modos: **Aula** (a teoria lance por lance, com explicação, sem cobrança), **Praticar** (de memória; errou, tenta de novo, depois a resposta aparece), **Explorar** (todos os lances que ele pode jogar e a resposta; e jogar contra o que a faixa 500–900 joga) e **Erros**. Cada linha praticada volta para a **Revisão de hoje** em 1, 3, 7, 14 e 30 dias (repetição espaçada, como no Chessable). |
| **Erros** | 693 posições das minhas partidas em que eu errei, com explicação curta e setas |
| **Finais** | 8 finais essenciais (oposição, mates básicos, afogado) |
| **Analisar** | Tabuleiro de análise: mexa os dois lados, cole o PGN/FEN de uma partida do chess.com ou monte qualquer posição. Stockfish até profundidade 22 com as 3 melhores linhas, barra de avaliação, nome da abertura e nota de cada lance (melhor, imprecisão, erro, erro grave). |
| **Robô** | Jogue contra robôs feitos das suas partidas. **Contra-Lucas**: abre com o que seus adversários jogaram contra você, procura ameaças e sempre captura peça pendurada; o nível sobe quando você ganha. **Robô Lucas**: joga as suas aberturas e erra com a sua frequência. No fim, o **coach** mostra os 3 momentos que decidiram a partida, com explicação simples, e manda esses lances para a aba Erros. |

Em qualquer tabuleiro:

- **E se…?**: jogue qualquer lance e o Stockfish (rodando no navegador) mostra a melhor resposta e o que você perde. No modo **Eu mexo os dois** você também move as peças do adversário e vê se o lance dele é bom ou um erro, e qual é a sua melhor resposta.
- **Mostrar perigos**: pinta de vermelho as suas peças que podem ser capturadas de graça, e de verde as dele.
- **Placar de peças**: "Você está ganhando por um cavalo", em vez de números como +1,3.

## Abrir no celular

O app fica em **https://lucasyung2012-dev.github.io/pendurou/** (GitHub Pages).
No celular, abra o link e use **Adicionar à tela de início**: ele vira um ícone igual a um app.

## Como rodar

O app é só HTML + JavaScript, sem build. Precisa de um servidor local (o Stockfish roda num Web Worker, que não funciona abrindo o arquivo direto):

```bash
cd app
python3 -m http.server 8000
# abra http://localhost:8000
```

## Como atualizar os dados

Os scripts em `scripts/` geram `app/data.js`, `app/openings.js` e `app/rating.js`. Precisa de Python 3, `pip install chess` e o Stockfish instalado (`apt install stockfish`). Os dados brutos ficam em `work/`, que não vai para o Git.

```bash
scripts/baixar.sh lucasyung12        # 1. baixa as partidas do chess.com
python3 scripts/lichess.py           # 1b. baixa as partidas do Lichess (work/data/g-lichess.json)
python3 scripts/stats.py             # 2. organiza as partidas
python3 scripts/engine.py            # 3. Stockfish acha os erros (alguns minutos)
python3 scripts/puz.py               # 4. transforma os erros em exercícios
python3 scripts/explain.py           # 5. escreve a explicação de cada erro
python3 scripts/rep_lines.py         # 6. valida as linhas do repertório
python3 scripts/band.py              # 7. baixa partidas de jogadores da mesma faixa
python3 scripts/bandpos.py           # 8. estatísticas de lances da faixa
python3 scripts/openings.py          # 9. biblioteca de aberturas: gera app/openings.js
python3 scripts/course.py            # 10. aulas (teoria escrita + Stockfish): gera app/course.js
python3 scripts/eco.py               # 10a. nomes de abertura (work/eco/*.tsv do lichess-org/chess-openings): gera app/eco.js
python3 scripts/build.py             # 10b. gera app/data.js
python3 scripts/rating.py            # 11. curva do rating: gera app/rating.js
python3 scripts/robo.py              # 12. livro e perfil dos robôs: gera app/robo.js
```

O `build.py` também usa as imagens das peças do pacote npm `chessground` (`npm pack chessground@9.1.1` e extrair em `work/npm/`).

`stats.py`, `sum.py` e `tilt.py` imprimem o diagnóstico (aberturas, fase dos erros, uso do relógio).

## Créditos e licença

- Código deste projeto: **GPL-3.0** (veja `LICENSE`), porque inclui o Stockfish.
- [Stockfish.js](https://github.com/nmrugg/stockfish.js) 10: GPL-3.0.
- [chess.js](https://github.com/jhlywa/chess.js) 0.10.3: BSD-2 (licença no topo de `app/chess.js`).
- Peças **cburnett** (do pacote chessground/lichess): CC BY-SA 3.0.
- Partidas: API pública do chess.com.
