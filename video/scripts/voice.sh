#!/bin/sh
# out/film.mp4 + out/voice/*.wav -> final/apexcaliber-short-voice.mp4. This one plays once: it stops on the logo instead of looping.
set -e
cd "$(dirname "$0")/.."
IN=$(node -p "JSON.parse(require('fs').readFileSync('src/data/voice.json')).map((l,i)=>'-i out/voice/'+(i+1)+'.wav').join(' ')")
MIX=$(node -p "const v=JSON.parse(require('fs').readFileSync('src/data/voice.json')); v.map((l,i)=>'['+(i+1)+':a]aresample=48000,adelay='+Math.round(l.at*1000)+':all=1[a'+i+']').join(';')+';'+v.map((_,i)=>'[a'+i+']').join('')+'amix=inputs='+v.length+':normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad[a]'")
ffmpeg -v error -y -i out/film.mp4 $IN -filter_complex "[0:v]trim=0:19.55,setpts=PTS-STARTPTS,fps=60,tpad=stop_mode=clone:stop_duration=1.95,fade=t=out:st=21.1:d=0.4,format=yuv420p[v];$MIX" \
  -map '[v]' -map '[a]' -t 21.5 -c:v libx264 -preset slow -crf 20 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 128k -ac 2 -movflags +faststart final/apexcaliber-short-voice.mp4
