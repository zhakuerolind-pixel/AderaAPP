#!/bin/bash
# Runde 43: clip.sh <master> <ziel.mp4> <W> <H> <bitrate> <maxrate> <bufsize> <standbild.webp> <qualität> <709|bleibt> [crop=w:h:x:y]
# Wie r39 endkodieren709.sh (zwei Durchgänge, keyint 48, BT.709 eingetragen, ohne Metadaten, +faststart), dazu Skalieren.
# 709: Master mit BT.601 ohne Angabe (bgr24 -> yuv420p, wie in Runde 39) wird nach BT.709 umgerechnet.
# bleibt: Quelle ist schon BT.709 (Higgsfield), nur skalieren. Das Standbild ist das erste Bild des fertigen Films
# (mit SW und SH in der Umgebung in einer anderen Grösse).
set -euo pipefail
m="$1"; z="$2"; W="$3"; H="$4"; b="$5"; mx="$6"; bs="$7"; st="$8"; sq="$9"; modus="${10}"; crop="${11:-}"
tmp=$(mktemp -d)
vf="${crop:+$crop,}scale=$W:$H:flags=lanczos"
if [ "$modus" = 709 ]; then
  vf="$vf,colorspace=space=bt709:trc=bt709:primaries=bt709:range=tv:ispace=bt470bg:itrc=bt709:iprimaries=bt709:irange=tv:format=yuv420p"
else
  vf="$vf,format=yuv420p"
fi
tags=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv)
common=(-an -sn -dn -map 0:v:0 -map_metadata -1 -map_chapters -1 -vf "$vf" -c:v libx264 -preset veryslow -pix_fmt yuv420p -profile:v high -level:v 5.1 -x264-params keyint=48:min-keyint=24 "${tags[@]}")
ffmpeg -y -loglevel error -i "$m" "${common[@]}" -b:v "$b" -pass 1 -passlogfile "$tmp/pl" -f mp4 /dev/null
ffmpeg -y -loglevel error -i "$m" "${common[@]}" -b:v "$b" -maxrate "$mx" -bufsize "$bs" -pass 2 -passlogfile "$tmp/pl" \
  -bsf:v filter_units=remove_types=6 -fflags +bitexact -flags:v +bitexact -movflags +faststart -tag:v avc1 "$tmp/a.mp4"
ffmpeg -y -loglevel error -i "$tmp/a.mp4" -map 0:v:0 -c copy -map_metadata -1 -metadata:s:v:0 encoder= -metadata:s:v:0 handler_name= \
  -fflags +bitexact -flags:v +bitexact -movflags +faststart "$z"
ffmpeg -y -loglevel error -i "$z" -frames:v 1 -f rawvideo -pix_fmt rgb24 - > "$tmp/s.rgb"
python3 -I -c "
from PIL import Image
im = Image.frombytes('RGB', ($W, $H), open('$tmp/s.rgb', 'rb').read())
sw, sh = int('${SW:-0}') or $W, int('${SH:-0}') or $H
if (sw, sh) != im.size: im = im.resize((sw, sh), Image.LANCZOS)
im.save('$st', quality=$sq, method=6)
"
rm -rf "$tmp"
echo "$(stat -c %s "$z") $z | $(stat -c %s "$st") $st"
