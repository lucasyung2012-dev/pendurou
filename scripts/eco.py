# Nomes de abertura para a aba Analisar (app/eco.js).
# Fonte: github.com/lichess-org/chess-openings (CC0). Baixe a.tsv ... e.tsv em work/eco/.
# Os nomes das famílias mais comuns são traduzidos; o resto fica em inglês.
import glob, json, re, chess
PT = {
 "Sicilian Defense": "Defesa Siciliana", "Ruy Lopez": "Espanhola (Ruy López)", "French Defense": "Defesa Francesa",
 "Queen's Gambit Declined": "Gambito da Dama Recusado", "Queen's Gambit Accepted": "Gambito da Dama Aceito", "Queen's Gambit": "Gambito da Dama",
 "Italian Game": "Abertura Italiana", "English Opening": "Abertura Inglesa", "King's Gambit Accepted": "Gambito do Rei Aceito",
 "King's Gambit Declined": "Gambito do Rei Recusado", "King's Gambit": "Gambito do Rei", "King's Indian Defense": "Índia do Rei",
 "King's Indian Attack": "Ataque Índio do Rei", "Caro-Kann Defense": "Defesa Caro-Kann", "Nimzo-Indian Defense": "Nimzo-Índia",
 "Queen's Pawn Game": "Peão da Dama", "Semi-Slav Defense": "Semi-Eslava", "Slav Defense": "Defesa Eslava", "Dutch Defense": "Defesa Holandesa",
 "Benoni Defense": "Defesa Benoni", "Grünfeld Defense": "Defesa Grünfeld", "Queen's Indian Defense": "Índia da Dama",
 "Alekhine Defense": "Defesa Alekhine", "Scotch Game": "Abertura Escocesa", "Indian Defense": "Defesa Índia", "Petrov's Defense": "Defesa Petrov",
 "Four Knights Game": "Quatro Cavalos", "Three Knights Opening": "Três Cavalos", "Scandinavian Defense": "Defesa Escandinava", "Philidor Defense": "Defesa Philidor",
 "Nimzowitsch Defense": "Defesa Nimzowitsch", "Vienna Game": "Abertura Vienense", "Vienna Gambit": "Gambito Vienense", "Bishop's Opening": "Abertura do Bispo",
 "Modern Defense": "Defesa Moderna", "King's Pawn Game": "Peão do Rei", "Pirc Defense": "Defesa Pirc", "Ponziani Opening": "Abertura Ponziani",
 "Latvian Gambit Accepted": "Gambito Letão Aceito", "Latvian Gambit": "Gambito Letão", "Center Game": "Jogo do Centro", "London System": "Sistema London",
 "Englund Gambit": "Gambito Englund", "Elephant Gambit": "Gambito Elefante", "Owen Defense": "Defesa Owen", "Old Indian Defense": "Índia Antiga",
 "Bogo-Indian Defense": "Bogo-Índia", "Catalan Opening": "Abertura Catalã", "Tarrasch Defense": "Defesa Tarrasch", "Benko Gambit": "Gambito Benko",
 "Trompowsky Attack": "Ataque Trompowsky", "Torre Attack": "Ataque Torre", "Réti Opening": "Abertura Réti", "Bird Opening": "Abertura Bird",
 "Polish Opening": "Abertura Polonesa", "Grob Opening": "Abertura Grob", "Hungarian Opening": "Abertura Húngara", "Van Geet Opening": "Abertura Van Geet",
 "Zukertort Opening": "Abertura Zukertort", "Blackmar-Diemer Gambit": "Gambito Blackmar-Diemer", "Damiano Defense": "Defesa Damiano",
 "Giuoco Piano": "Giuoco Piano", "Two Knights Defense": "Dois Cavalos", "Scotch Gambit": "Gambito Escocês", "Danish Gambit": "Gambito Dinamarquês",
 "Evans Gambit": "Gambito Evans", "Rat Defense": "Defesa Rato", "St. George Defense": "Defesa São Jorge", "Mieses Opening": "Abertura Mieses",
 "Albin Countergambit": "Contragambito Albin", "Budapest Defense": "Defesa Budapeste", "Colle System": "Sistema Colle", "Stonewall Attack": "Ataque Stonewall",
 "Portuguese Opening": "Abertura Portuguesa", "Center Game Accepted": "Jogo do Centro Aceito", "Kádas Opening": "Abertura Kádas",
}
out = {}
for f in sorted(glob.glob('work/eco/*.tsv')):
    for line in open(f).read().splitlines()[1:]:
        eco, name, pgn = line.split('\t')
        fam, _, rest = name.partition(':')
        fam2 = fam
        for k in sorted(PT, key=len, reverse=True):
            if fam.startswith(k): fam2 = PT[k] + fam[len(k):]; break
        nm = fam2 + (':' + rest if rest else '')
        b = chess.Board()
        for t in pgn.split():
            if re.fullmatch(r'\d+\.+', t): continue
            b.push_san(t)
        k = ' '.join(b.fen().split()[:3])  # sem en passant: não depende de como o lance foi feito
        if k not in out or len(nm) > len(out[k][1]) and out[k][0] == eco: out[k] = [eco, nm]
open('app/eco.js', 'w').write('const ECO=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(out), 'posições')
