#!/bin/bash
# Conta as mídias (sem repetir cópias iguais) e grava stats.json para o contador da landing page.
# Uso, dentro da pasta Lu-Foot:  bash contar.sh [pasta]   (padrão: ~/Desktop/marca/marcadas)
pasta="${1:-$HOME/Desktop/marca/marcadas}"
[ -d "$pasta" ] || { echo "Pasta não encontrada: $pasta"; exit 1; }
fotos=$(find "$pasta" -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.webp' \) -exec md5sum {} + | cut -d' ' -f1 | sort -u | wc -l)
videos=$(find "$pasta" -type f \( -iname '*.mp4' -o -iname '*.mov' -o -iname '*.webm' -o -iname '*.mkv' \) -exec md5sum {} + | cut -d' ' -f1 | sort -u | wc -l)
printf '{"fotos":%s,"videos":%s,"atualizado":"%s"}\n' "$fotos" "$videos" "$(date +%Y-%m-%d)" > stats.json
echo "Fotos: $fotos | Vídeos: $videos  (gravado em stats.json)"
