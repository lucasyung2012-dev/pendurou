#!/usr/bin/env bash
# Baixa todas as partidas de um usuário do chess.com (API pública) para work/data/.
# Uso: scripts/baixar.sh lucasyung12
set -euo pipefail
U="${1:?informe o usuário do chess.com}"
mkdir -p work/data
curl -s -A "pendurou-script" "https://api.chess.com/pub/player/$U/games/archives" > work/data/archives.json
for url in $(python3 -c "import json;print(' '.join(json.load(open('work/data/archives.json'))['archives']))"); do
  f=$(echo "$url" | awk -F/ '{print $(NF-1)"-"$NF}')
  curl -s -A "pendurou-script" "$url" > "work/data/g-$f.json"
done
echo "ok: $(ls work/data/g-*.json | wc -l) meses baixados"
