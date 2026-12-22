#!/bin/sh
# out/film.mp4 (master) -> final/: MP4, WebM and the poster picture. The two videos are made at the same time.
set -e
cd "$(dirname "$0")/.."
mkdir -p final
S=out/film.mp4; N=final/apexcaliber-short; COLOR="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -v error -y -i $S -an -vf format=yuv420p -c:v libx264 -preset slow -crf 20 -profile:v high $COLOR -movflags +faststart $N.mp4 & a=$!
ffmpeg -v error -y -i $S -an -vf format=yuv420p -c:v libvpx-vp9 -b:v 0 -crf 31 -deadline good -cpu-used 3 -row-mt 1 -tile-columns 2 -threads 6 -g 240 $COLOR $N.webm & b=$!
wait $a; wait $b
# The poster is the film's first frame, so nothing jumps when the video starts.
ffmpeg -v error -y -i $S -frames:v 1 -q:v 3 -update 1 $N-poster.jpg
ls -l final
