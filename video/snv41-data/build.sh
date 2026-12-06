#!/bin/sh
# Reconstruit « Moitié moins » de zéro : LIB=<bibliothèque Lemo-Opuscar> sh build.sh
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-$HOME/lemo-opuscar}; export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "définir LIB = dossier de la bibliothèque Lemo-Opuscar"; exit 1; }
cd "$LIB"
node core/render/events.mjs "$HERE"                                            # frise image → events.json
"$LIB/.venv/bin/python" "$HERE/mix.py"                                         # bande-son → out/mix.wav
node core/render/readcheck.mjs "$HERE"                                         # temps de lecture des textes
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --out "$HERE/out/video.mp4"
if sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/snv41-moitie-moins.mp4" 24 0; then :; else
  # repli ffmpeg 6.x : gain + limiteur (−14 LUFS mesuré), durée forcée à 65 s, image copiée
  ffmpeg -y -loglevel error -i "$HERE/out/mix.wav" -af "volume=7.1dB,alimiter=limit=0.80:level=false:attack=3:release=60,aresample=48000,apad,atrim=0:65" -c:a pcm_s24le "$HERE/out/mix_norm.wav"
  ffmpeg -y -loglevel error -i "$HERE/out/video.mp4" -i "$HERE/out/mix_norm.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$HERE/snv41-moitie-moins.mp4"
fi
node core/render/still.mjs "$HERE" 0 --out "$HERE/out/poster" --prefix p_ && cp "$HERE/out/poster/p_0.jpg" "$HERE/poster.jpg"
