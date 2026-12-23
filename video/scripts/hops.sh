#!/bin/bash
# bash scripts/hops.sh film.mp4 [from] [to] -> every second in which the picture hops instead of gliding.
# A hop = one frame moves over 0.25 film pixels away from the middle of its two neighbours, while the whole picture is followed well.
seq ${2:-0} $((${3:-111} - 1)) | xargs -P 8 -I{} sh -c 'EACH=1 node scripts/jitter.mjs '"$1"' {} $(({}+1)) | sed "s/^/{} /"' | grep " move " | sort -n -k1,1 -k2,2 | awk '
{ s=$1; n=$2; x=$4; y=$5; off=$9; p=$11; ok=(off<0.8 && p>=20)
  if (ok && ok1 && ok2 && s==s2 && n==n2+2) { all[s]++; dx=x1-(x+x2)/2; dy=y1-(y+y2)/2; if (dx*dx+dy*dy>0.0625) { hop[s]++; if (dx*dx>0.0625) hx[s]++; if (dy*dy>0.0625) hy[s]++ } }
  s2=s1;n2=n1;x2=x1;y2=y1;ok2=ok1; s1=s;n1=n;x1=x;y1=y;ok1=ok }
END { for (s in hop) if (hop[s]>=3) printf "second %d: %d hops of %d frames (sideways %d, up-down %d)\n", s, hop[s], all[s], hx[s], hy[s] }' | sort -n -k2
