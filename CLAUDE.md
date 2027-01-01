# Pendurou

App de treino de xadrez do Lucas (Lichess: LucasYung2012, conta nova e última; a LucasYung12 foi banida. chess.com: LucasYungChess, conta nova; a lucasyung12 foi fechada), feito das partidas dele no chess.com e no Lichess.
Objetivo: ele subir de rating (meta: Lichess ~1500, chess.com 1000). Usado quase sempre no **celular** (Safari, "Adicionar à tela de início").
No ar em https://lucasyung2012-dev.github.io/pendurou/ (GitHub Pages, da branch `main`).

## Como roda e como testar (comandos testados)
- App: HTML + JS puro, sem build. `cd app && python3 -m http.server 8000` e abrir http://localhost:8000
- Teste rápido: `node tests/smoke.js` (abre todas as abas em 390×844, falha em erro de JS, aba vazia ou largura passando do celular, e testa o Stockfish). Rodar antes de todo commit que mexe em `app/`.
- Dados: os scripts em `scripts/` geram `app/data.js`, `openings.js`, `course.js`, `eco.js`, `rating.js`, `robo.js` (passo a passo no README). Precisam de `pip install chess`, Stockfish em `/usr/games/stockfish` e dados brutos em `work/` (fora do Git, é o scratchpad da sessão e some).
- O Lichess recusa navegador "headless" e curl sem User-Agent (responde 404): nos testes usar o User-Agent de iPhone (já está em `tests/smoke.js`).
- Partidas novas: `python3 scripts/lichess.py` (Lichess) e `scripts/baixar.sh lucasyung12` (chess.com).

## Estrutura
- `app/index.html` (CSS + telas), `app/app.js` (toda a lógica), `app/chess.js` (regras), `app/stockfish.*` (motor no Web Worker).
- Arquivos gerados (não editar à mão): `data.js` (erros e peças), `openings.js`, `course.js` (aulas), `eco.js` (nomes de abertura), `rating.js`, `robo.js`. Os dois últimos e `eco.js` são carregados só quando a aba abre.
- Abas: `#inicio`, `#ultima` (Minha última partida, vem do cartão do Início), `#aberturas`, `#erros`, `#robo`, `#analisar`, `#finais` (troca por `location.hash`).
- Progresso do Lucas fica no `localStorage` do navegador (Safari e app da tela de início têm progresso separado).

## Convenções
- Tudo em português simples, frases curtas, sem jargão de motor (escrever "você ganha um cavalo", não "+3,1").
- Sem bibliotecas novas, sem framework, sem build. Lances em notação SAN inglesa (Nf3, Bxd4), como o Lichess.
- Visual: laranja Pendurou `#F2553A`, fundo claro; logo = cavalo pendurado. Animações suaves nas trocas de aba e nas peças.
- Commits pequenos, mensagem em português. Branch `claude/<assunto>-<número>`, push nela. Merge na `main` publica o site: só com pedido do Lucas (aí abrir PR e fazer merge pela API).

## O que não pode quebrar
- Abrir no celular sem rolar para o lado; Stockfish no worker (precisa de servidor, não abre por `file://`).
- Progresso salvo no `localStorage` (não mudar chaves sem migrar).
- Ícone e manifest da tela de início (`apple-touch-icon-v2.png`, `manifest.webmanifest`).
- Licença GPL-3.0 (por causa do Stockfish) e créditos no README.

## Regras de jogo limpo (pedido do próprio Lucas)
- O app fecha todas as abas, menos o Início, enquanto o Lucas joga no Lichess (`checkJogo` em app.js, `/api/users/status`). Não remover nem enfraquecer esse bloqueio.
- O bloqueio só vê partidas do Lichess: a API pública do chess.com não diz se há partida ao vivo. A API do chess.com responde 403 ao navegador headless daqui; para testar, repasse as respostas com `page.route`.
- Nunca ajudar durante uma partida em andamento, nem com dica de abertura. Só analisar depois que acabar.
- Análise no app e jogar contra o robô do app são permitidos.

## Como responder ao Lucas
- Português simples e curto. Depois de uma partida: falar no chat (precisão, o que fez de bom, o erro principal, uma dica). **Não gerar arquivo HTML de revisão.**
- Quando citar precisão ou erros graves, conferir com a análise do próprio Lichess (`/game/export/<id>?evals=true&accuracy=true`, JSON). A conta local dá números mais altos que a deles.
- Não usar música, voz ou visual de criadores/marcas (ex.: Witty Alien, chess.com) em vídeos ou no app.

## Regras de trabalho
- Priorizar o que o Lucas percebe. Sem refatorar, sem bibliotecas novas e sem documentos sem necessidade clara.
- Se o pedido agrega pouco ou há um caminho mais simples, dizer em uma frase antes de começar.
- Decidir sozinho os detalhes técnicos. Perguntar só quando muda o resultado, custa dinheiro ou é difícil de desfazer.
- Tarefa grande: plano curto antes. Tarefa pequena: fazer direto.
- Só dizer "pronto" depois de testar. Se tem tela: abrir em 390×844 e mandar print.
- Se a mesma correção falhar duas vezes: parar, achar a causa e mudar de abordagem.
- Subagentes só para partes independentes que ganhem com isso.
- Não apagar dados, não publicar e não acessar e-mail, Drive ou outros conectores sem pedido.
- Quando o Lucas corrigir algo que vale para o futuro, acrescentar a regra aqui.
- Terminar com: o que mudou, como testou e o próximo passo. Breve.
