#!/bin/sh
# Contact sheet for a story pack (one still per part, from the middle of its third shot, no voice needed):
#   sh preview.sh <pack_dir> <out.jpg>
set -e
KIT=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-$HOME/lemo-opuscar}; export LIB
PACK=$(cd "$1" && pwd); OUTJ="$2"
[ -f "$PACK/bible.json" ] || { echo "preview.sh: no bible.json in $PACK" >&2; exit 2; }
PY="$LIB/.venv/bin/python"; [ -x "$PY" ] || PY=python
WID="pv-$(date +%Y%m%d%H%M%S)-$$"; WORK="$KIT/work/$WID"; mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT
sh "$KIT/tools/fonts.sh"
i=1
while [ -f "$PACK/ep$i.json" ]; do
  node "$KIT/tools/plan.mjs" "$PACK/bible.json" "$PACK/ep$i.json" "$WORK/ep$i" --voice 0 > /dev/null || { echo "preview.sh: ep$i skipped (see above)" >&2; i=$((i+1)); continue; }
  T=$(node -e "const e=require(process.argv[1]);const s=e.shots[Math.min(2,e.shots.length-1)];process.stdout.write(((s.a+s.b)/2).toFixed(2))" "$WORK/ep$i/episode.json")
  ( cd "$LIB" && node core/render/still.mjs "$KIT" "$T" --size 1080x1920 --q "content=work/$WID/ep$i/episode.json&ss=1" --out "$WORK/stills" --prefix "p$i-" > /dev/null )
  i=$((i+1))
done
[ "$i" -gt 1 ] || { echo "preview.sh: no ep1.json in $PACK" >&2; exit 2; }
"$PY" - "$WORK/stills" "$OUTJ" <<'EOF'
import sys, glob, os
from PIL import Image
fs = sorted(glob.glob(os.path.join(sys.argv[1], 'p*-*.jpg')), key=lambda f: int(os.path.basename(f)[1:].split('-')[0]))
ims = [Image.open(f).resize((360, 640)) for f in fs]
s = Image.new('RGB', (360 * len(ims) + 12 * (len(ims) - 1), 640), (8, 8, 12))
for i, im in enumerate(ims): s.paste(im, (i * 372, 0))
s.save(sys.argv[2], quality=86)
EOF
echo "$OUTJ"
