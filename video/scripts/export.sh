#!/bin/sh
# out/film.mp4 (master) + out/voice/all.wav -> final/apexcaliber-short.mp4 and its poster picture.
set -e
cd "$(dirname "$0")/.."
mkdir -p final
S=out/film.mp4; N=final/apexcaliber-short; COLOR="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -v error -y -i $S -i out/voice/all.wav -filter_complex "[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad[a]" -map 0:v -map '[a]' -shortest \
  -vf format=yuv420p -c:v libx264 -preset slow -crf 25 -profile:v high $COLOR -c:a aac -b:a 128k -ac 2 -movflags +faststart $N.mp4
# The poster is the film's first frame, so nothing jumps when the video starts.
ffmpeg -v error -y -i $S -frames:v 1 -q:v 3 -update 1 $N-poster.jpg
ls -l final
