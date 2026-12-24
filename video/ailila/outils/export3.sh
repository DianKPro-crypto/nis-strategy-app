#!/bin/bash
# HD + WhatsApp + vignette from out/v2_master.mp4. Audio = original AAC of video 1, stream-copied.
set -e; cd "$(dirname "$0")/.."; O=out; N=Ailila_Une_Goutte_Trois_Bienfaits_9x16_v2
M=(-map 0:v -map 1:a -movflags +faststart -t 79.0333 -metadata title="Aïlila — Une goutte, trois bienfaits")
ffmpeg -v error -y -i $O/v2_master.mp4 -i une-goutte/assets/musique.m4a "${M[@]}" -c:v libx264 -preset medium -crf 18 -maxrate 9M -bufsize 18M -pix_fmt yuv420p -profile:v high -c:a copy $O/${N}_HD.mp4 &
( ffmpeg -v error -y -i $O/v2_master.mp4 -an -c:v libx264 -preset slow -b:v 1420k -pass 1 -passlogfile $O/p -pix_fmt yuv420p -f null /dev/null
  ffmpeg -v error -y -i $O/v2_master.mp4 -i une-goutte/assets/musique.m4a "${M[@]}" -c:v libx264 -preset slow -b:v 1420k -maxrate 4000k -bufsize 8M -pass 2 -passlogfile $O/p -pix_fmt yuv420p -profile:v high -c:a aac -b:a 160k $O/${N}_WhatsApp.mp4 ) &
ffmpeg -v error -y -i $O/v2_master.mp4 -frames:v 1 -q:v 2 $O/${N}_Vignette.jpg &
wait; rm -f $O/p-0.log*; ls -la $O/*.mp4 $O/*.jpg
