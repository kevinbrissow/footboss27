#!/usr/bin/env bash
# Padroniza escudos para o jogo: remove fundo liso (se houver), corta sobras,
# limita a 512x512 mantendo a proporção e salva em WebP com o id do clube.
#
# Uso: tools/escudo.sh <imagem> <id-do-clube> [<imagem> <id-do-clube> ...]
# Ex.: tools/escudo.sh ~/Downloads/santa.png santa-cruz
set -euo pipefail
DESTINO="$(dirname "$0")/../apps/client/src/assets/clubes"
FUZZ="${FUZZ:-12%}"   # tolerância de cor para considerar "fundo"
CONTORNO="${CONTORNO:-0}"  # 1 = contorno branco, para escudos escuros sem borda (ex.: Athletico)
ESPESSURA="${ESPESSURA:-2.5}"  # espessura do contorno em px (num escudo de 512 px)

while [ $# -ge 2 ]; do
  entrada="$1"; id="$2"; shift 2
  # Imagem que já tem transparência (não é totalmente opaca) não precisa remover fundo.
  opaca=$(identify -format '%[opaque]' "$entrada" | head -c 5)
  if [ "$opaca" = "False" ]; then
    # Já tem fundo transparente: só corta e redimensiona.
    convert "$entrada" -alpha set -trim +repage -resize '512x512>' -quality 90 "$DESTINO/$id.webp"
  else
    # Fundo opaco: apaga a cor do canto a partir das bordas (o miolo do escudo fica intacto).
    cor=$(convert "$entrada" -format '%[pixel:p{0,0}]' info:)
    convert "$entrada" -alpha set -bordercolor "$cor" -border 1 -fuzz "$FUZZ" -fill none \
      -draw "color 0,0 floodfill" -shave 1x1 -trim +repage -resize '512x512>' -quality 90 "$DESTINO/$id.webp"
  fi
  if [ "$CONTORNO" = "1" ]; then
    f="$DESTINO/$id.webp"
    convert "$f" -bordercolor none -border 6 \( +clone -alpha extract -morphology Dilate "Disk:$ESPESSURA" -background white -alpha shape \) \
      +swap -compose over -composite -trim +repage -resize '512x512>' -quality 90 "$f"
  fi
  echo "$id: $(identify -format '%wx%h' "$DESTINO/$id.webp")"
done
