#!/bin/bash
cd "$(dirname "$0")/.."; F=$1
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration,bit_rate:format=duration,size -of compact "$F" &
ffmpeg -v info -i "$F" -vf "blackdetect=d=0.05:pix_th=0.06,freezedetect=n=0.0005:d=1.5" -an -f null - 2>&1 | grep -E "black_start|freeze_" | sed 's/^/VID /' &
ffmpeg -v info -i "$F" -vn -af ebur128=peak=true -f null - 2>&1 | tail -12 | grep -E "I:|Peak:|LRA:" &
ffmpeg -v error -y -i "$F" -vf "fps=1/3.3,scale=200:-1,tile=12x2" -frames:v 1 review/final.jpg &
wait
