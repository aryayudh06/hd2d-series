#!/bin/sh
# Fetch the latin slices of Cinzel 500/700 and Cormorant Garamond italic 500, 500, 600 (OFL) into fonts/h0..h4.woff2 once.
HERE=$(cd "$(dirname "$0")/.." && pwd); F="$HERE/fonts"
for i in 0 1 2 3 4; do [ -s "$F/h$i.woff2" ] || MISSING=1; done
[ -z "$MISSING" ] && exit 0
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
curl -sSf -A "$UA" 'https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&display=block' |
  awk '/\/\* latin \*\//{f=1} f&&/src:/{match($0,/https:[^)]*/); print substr($0,RSTART,RLENGTH); f=0}' |
  { i=0; while read -r u; do curl -sSfL -o "$F/h$i.woff2" "$u"; i=$((i+1)); done; }
for i in 0 1 2 3 4; do [ -s "$F/h$i.woff2" ] || { echo "fonts.sh: could not download fonts/h$i.woff2" >&2; exit 1; }; done
