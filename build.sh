#!/bin/sh
# One command per part:  sh build.sh <epN.json> <out_dir>
# Writes out_dir/film.mp4 (1080×1920, 30 fps, −14 LUFS), out_dir/poster.jpg, out_dir/subtitles_<lang>.srt
# Env (the Lemo Studio worker sets these): LIB (Lemo-Opuscar library), STORY_DIR (folder with bible.json), PARTS
# Optional: VOICE=0|1 (override bible.json "voice"), SS=2 (supersampling; 1 = faster), FPS=30, WORKERS=3,
#           ASR=1 (check every voice line with Whisper; first use downloads a model), KEEP_WORK=1, STOP_BEFORE_VIDEO=1
# Test: sh build.sh test/story/ep1.json out/test
set -e
KIT=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-$HOME/lemo-opuscar}; export LIB
EP="$1"; OUT="$2"
[ -n "$EP" ] && [ -n "$OUT" ] || { echo "usage: sh build.sh <epN.json> <out_dir>" >&2; exit 2; }
[ -f "$EP" ] || { echo "build.sh: episode not found: $EP" >&2; exit 2; }
[ -f "$LIB/core/render/video.mjs" ] || { echo "build.sh: set LIB to the Lemo-Opuscar folder (not found at $LIB)" >&2; exit 2; }
EP=$(cd "$(dirname "$EP")" && pwd)/$(basename "$EP")
STORY_DIR=${STORY_DIR:-$(dirname "$EP")}
BIBLE="$STORY_DIR/bible.json"; [ -f "$BIBLE" ] || { echo "build.sh: no bible.json in $STORY_DIR" >&2; exit 2; }
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
PY="$LIB/.venv/bin/python"; [ -x "$PY" ] || PY=python
FPS=${FPS:-30}; SS=${SS:-2}; WORKERS=${WORKERS:-3}
WID="$(date +%Y%m%d%H%M%S)-$$"; WORK="$KIT/work/$WID"; mkdir -p "$WORK"
cleanup() { [ -n "$KEEP_WORK" ] || rm -rf "$WORK"; }
trap cleanup EXIT
VARG=""; [ -n "$VOICE" ] && VARG="--voice $VOICE"
PARG=""; [ -n "$PARTS" ] && PARG="--parts $PARTS"
step() { echo "[$(date +%H:%M:%S)] $*"; }

step "fonts"; sh "$KIT/tools/fonts.sh"
step "plan"; node "$KIT/tools/plan.mjs" "$BIBLE" "$EP" "$WORK" $VARG $PARG
LANG_=$(node -e "process.stdout.write(require(process.argv[1]).lang)" "$WORK/episode.json")
VON=$(node -e "process.stdout.write(require(process.argv[1]).voice?'1':'0')" "$WORK/episode.json")
VDIR=-
if [ "$VON" = 1 ]; then
  step "voice (edge-tts, needs internet)"
  "$PY" "$LIB/core/tts/tts_zh.py" "$WORK/lines.json" "$WORK/voices"
  if [ -n "$ASR" ]; then step "speech check"; "$PY" "$LIB/core/tts/asr_check.py" "$WORK/lines.json" "$WORK/voices" --lang auto; fi
  node "$KIT/tools/plan.mjs" "$BIBLE" "$EP" "$WORK" --dur "$WORK/voices/dur.json" $VARG $PARG
  VDIR="$WORK/voices"
fi
step "mix"; "$PY" "$KIT/tools/mix.py" "$WORK/episode.json" "$VDIR" "$WORK/mix.wav"
cp "$WORK/subtitles.srt" "$OUT/subtitles_$LANG_.srt"
[ -n "$STOP_BEFORE_VIDEO" ] && { step "stopped before the picture"; exit 0; }
step "picture ($FPS fps, ss=$SS, $WORKERS workers)"
( cd "$LIB" && node core/render/video.mjs "$KIT" --size 1080x1920 --fps "$FPS" --workers "$WORKERS" --q "content=work/$WID/episode.json&ss=$SS" --out "$WORK/video.mp4" )
step "master"; ( cd "$LIB" && sh core/render/mux.sh "$WORK/video.mp4" "$WORK/mix.wav" "$OUT/film.mp4" "$FPS" 0 )
PT=$(node -e "const e=require(process.argv[1]);const s=e.shots[Math.min(2,e.shots.length-1)];process.stdout.write(String(((s.a+s.b)/2).toFixed(2)))" "$WORK/episode.json")
ffmpeg -v error -y -ss "$PT" -i "$OUT/film.mp4" -frames:v 1 -q:v 2 "$OUT/poster.jpg"
step "done: $OUT/film.mp4"
