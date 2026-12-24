#!/usr/bin/env bash
# Redraws the caption strip on already filmed scenes after the timing changes, without filming again.
set -euo pipefail
cd "$(dirname "$0")/.."
for n in ${@:-1 2 3 4 5 6 7 8}; do
  [ -f video/build/raw$n.mp4 ] || mv video/build/s$n.mp4 video/build/raw$n.mp4
  ffmpeg -y -v error -i video/build/raw$n.mp4 -vf "drawbox=x=0:y=984:w=1920:h=96:color=0x060A11:t=fill,ass=video/build/s$n.ass" -c:v libx264 -preset veryfast -crf 16 -pix_fmt yuv420p -r 30 -video_track_timescale 15360 -an video/build/s$n.part.mp4
  mv video/build/s$n.part.mp4 video/build/s$n.mp4
done
