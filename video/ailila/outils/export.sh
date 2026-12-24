#!/bin/bash
# HD + WhatsApp + vignette from out/master.mp4. Audio = original AAC of video 1, stream-copied.
set -e; cd "$(dirname "$0")/.."; O=out; N=Ailila_Or_Liquide_Rituel_du_Soir_9x16_v3
M=(-map 0:v -map 1:a -movflags +faststart -t 52.2 -metadata title="Aïlila — L'or liquide")
ffmpeg -v error -y -i $O/master.mp4 -i or-liquide/assets/musique.m4a "${M[@]}" -c:v copy -c:a copy $O/${N}_HD.mp4 &
( ffmpeg -v error -y -i $O/master.mp4 -an -c:v libx264 -preset medium -b:v 2050k -pass 1 -passlogfile $O/p -pix_fmt yuv420p -f null /dev/null
  ffmpeg -v error -y -i $O/master.mp4 -i or-liquide/assets/musique.m4a "${M[@]}" -c:v libx264 -preset medium -b:v 2050k -maxrate 4500k -bufsize 8M -pass 2 -passlogfile $O/p -pix_fmt yuv420p -profile:v high -c:a aac -b:a 160k $O/${N}_WhatsApp.mp4 ) &
ffmpeg -v error -y -i $O/master.mp4 -frames:v 1 -q:v 2 $O/${N}_Vignette.jpg &
wait; rm -f $O/p-0.log*; ls -la $O/*.mp4 $O/*.jpg
