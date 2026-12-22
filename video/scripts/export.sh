#!/bin/sh
# out/film.mp4 (master) -> final/: MP4 and the poster picture.
set -e
cd "$(dirname "$0")/.."
mkdir -p final
S=out/film.mp4; N=final/apexcaliber-short; COLOR="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -v error -y -i $S -an -vf format=yuv420p -c:v libx264 -preset slow -crf 25 -profile:v high $COLOR -movflags +faststart $N.mp4
# The poster is the film's first frame, so nothing jumps when the video starts.
ffmpeg -v error -y -i $S -frames:v 1 -q:v 3 -update 1 $N-poster.jpg
ls -l final
