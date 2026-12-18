# 2.5D pixel series kit

Renders one part of a vertical mini-series (1080×1920, 30 fps, −14 LUFS) from a story pack written by Claude:
`bible.json` + `epN.json`. Lemo Studio's worker calls it on the Regular laptop; you can also run it by hand.

```
sh build.sh <pack>/ep1.json <out_dir>      → out_dir/film.mp4, poster.jpg, subtitles_<lang>.srt
sh preview.sh <pack> contact.jpg           → one still per part, for the review screen
```

- Story format and allowed values: [WRITER.md](WRITER.md). Format design: [TREATMENT.md](TREATMENT.md).
- Test pack: `test/story/` (`sh build.sh test/story/ep1.json out/test`).
- `kit.json` tells Lemo Studio which style this kit renders (`hd-2d`) and lists the allowed values, which the
  Studio editor turns into drop-downs. Keep it in step with `WRITER.md` and `src/marks.js`.

## Set up on device 2 (Windows, GPU)

1. Lemo-Opuscar library at `%USERPROFILE%\lemo-opuscar` with the core and voice tiers
   (`sh <skill>/scripts/setup.sh deps voice`).
2. Git for Windows (bash), Node 20+, ffmpeg + ffprobe with libx264 on PATH (e.g. `winget install Gyan.FFmpeg`).
3. Copy this folder to `C:\lemo-factory\kit\hd2d-series` (listed under `kits` in Lemo Studio's `worker/config.json`),
   or `git clone` it there.
4. Test once: `sh build.sh test/story/ep1.json out/test` from Git Bash in the kit folder.

## Options (env)

| Var | Default | |
|---|---|---|
| `LIB` | `~/lemo-opuscar` | library folder |
| `STORY_DIR` | folder of the episode | where `bible.json` is |
| `VOICE` | from bible | `0`/`1` overrides the story's voice setting (Studio's New story form sets it) |
| `SS` | `2` | supersampling. `1` is ~3× faster and softer (good for tests on a laptop) |
| `WORKERS` | `3` | parallel browser workers |
| `ASR` | off | `1` checks every voice line with Whisper (first use downloads a model) |
| `KEEP_WORK` | off | keep `work/<id>/` (episode.json, voices, mix.wav) |

## Layout

```
index.html, src/        page: main.js (timeline, camera grammar), sets.js (5 diorama presets), chars.js (sprite generator),
                        ui.js (hook, chapter card, dialogue box, end card), marks.js (shared vocabulary), px/kit/fx/post_ts.js (engine)
tools/plan.mjs          bible + episode (+ voice lengths) → timeline, lines.json, subtitles
tools/mix.py            score, ambience, foley, voices, ducking
tools/fonts.sh          fetches the two OFL fonts once
```
