# Writer rules for the 2.5D pixel series kit

You write the story pack: `bible.json` and `ep1.json` … `epN.json`. The kit renders each part from these files alone,
so use only the values listed here. Anything else is replaced by a default (and the build log says so).

## Format of a part

Every part is 35–60 s and follows the same shape:
hook typed over a high wide shot (0–3 s) → chapter card "BAGIAN n/N" → recap (parts ≥ 2) → 4–7 beats → a light changes
→ cliffhanger card ("BERSAMBUNG" + next part's title; the last part ends on "TAMAT").

- **Hook** (≤ 10 words): a fact or a question the viewer must answer. It must make sense with no context.
- **Lines**: ≤ 12 words each, spoken language, 3–9 lines per part. One speaker per line.
- **Each part has one light event** (lamps go out, a window lights, the landmark lights, lightning). It is the turn of the
  part; put it in the last or second-to-last beat. The cliffhanger card follows it.
- **Cliffhanger** (≤ 14 words): states the new question the light event raised. The last part's cliffhanger is the resolution line.
- **Recap** (parts ≥ 2, ≤ 18 words): what the previous part ended on.
- Keep one set per part (two at most: the second only for the last beat).
- Never write the words "HD-2D" or name a video game.

## bible.json

```json
{
  "title": "Series title",
  "logline": "One sentence.",
  "language": "id",
  "voice": true,
  "parts": 5,
  "mood": "mysterious",
  "palette": { "ambient": "#8fa8e0", "practical": "#ffb050", "fog": "#16223a", "hero": "#c9503f" },
  "cast": [
    { "id": "nara", "name": "Nara", "role": "young lamp keeper", "voice": "female",
      "sprite": { "body": "adult", "hair": "#3a2418", "hairStyle": "bun", "skin": "#e0a882",
                  "outfit": "cloak", "outfitColor": "#9a2e34", "accent": "#e0b640", "hat": "scarf", "prop": "lantern", "beard": false } }
  ],
  "sets": [ { "id": "platform", "name": "Senjakala", "preset": "station", "time": "night", "weather": "fog" } ],
  "arc": ["part 1 in one line", "part 2", "part 3", "part 4", "part 5"],
  "ending": "How it ends."
}
```

| Field | Allowed values |
|---|---|
| `language` | `id` (Indonesian) or `en` |
| `voice` | `true` = voiced lines (edge-tts) with the dialogue box; `false` = dialogue box only, typed text and a chime |
| `mood` | `cozy` `mysterious` `adventurous` `bittersweet` `comedic` (sets the score's tempo and key) |
| `palette.*` | `#rrggbb`. `ambient` = moonlight/sky light, `practical` = lamp colour, `fog`, `hero` (use it in the hero's `outfitColor`) |
| `cast[].voice` | `female` `male` `child` `elder_male` `elder_female` |
| `sprite.body` | `adult` `child` `elder` `cat` |
| `sprite.hairStyle` | `short` `long` `bun` `bald` `spiky` |
| `sprite.outfit` | `coat` `dress` `cloak` `uniform` `apron` `tunic` |
| `sprite.hat` | `none` `cap` `hood` `wide` `scarf` |
| `sprite.prop` | `none` `lantern` `cane` `suitcase` `book` `staff` |
| `sprite.*` colours | `hair`, `skin`, `outfitColor`, `accent` as `#rrggbb` |
| `sets[].preset` | `station` (platform, tracks, station house, signal tower) · `street` (cobbled square, houses, well) · `forest` (path, pines, stone shrine) · `interior` (cottage room, fireplace, table with candle, moonlit window) · `shore` (beach, pier, lighthouse, cottage) |
| `sets[].time` | `night` `dusk` `dawn` `day` (night shows the lights best) |
| `sets[].weather` | `clear` `fog` `rain` `snow` |
| `sets[].name` | shown on the station or inn sign |

Give every character a different `outfitColor`; only the hero uses the `hero` colour. At most 4 characters on screen.

## epN.json

```json
{
  "n": 1,
  "title": "Part title",
  "hook": "At 01:12 every lamp in this station went out.",
  "recap": "",
  "summary": "Two sentences for the review screen.",
  "cliffhanger": "The tower has been locked for twenty years. Who is inside?",
  "lights_start": { "lamps": "on", "window": "on", "landmark": "off", "lantern": "on" },
  "beats": [
    { "set": "platform", "shot": "establish", "focus": ["nara"],
      "cast": [ { "who": "nara", "mark": "left", "pose": "idle" }, { "who": "sule", "mark": "back" } ],
      "lines": [ { "speaker": "narrator", "text": "…" } ] },
    { "set": "platform", "shot": "two_shot", "focus": ["nara", "sule"],
      "walk": { "who": "sule", "to": "right" },
      "lines": [ { "speaker": "Pak Sule", "text": "…" }, { "speaker": "Nara", "text": "…", "say": "spoken form if different" } ] },
    { "set": "platform", "shot": "reveal", "focus": ["nara"], "light": { "target": "landmark", "to": "on" },
      "lines": [ { "speaker": "Nara", "text": "…" } ] }
  ]
}
```

| Beat field | Meaning |
|---|---|
| `set` | a set `id` from the bible |
| `shot` | `establish` (high wide, slow push) · `two_shot` (two people talking) · `close` (low and close on one face) · `track` (follows a walk) · `reveal` (pulls back from a person to the landmark) · `orbit` (half circle round the landmark) · `overhead` (top-down) |
| `focus` | cast ids the camera frames, or `["landmark"]` |
| `cast` | who is on screen. Leave it out to keep the previous beat's people where they ended. `mark`: `left` `center` `right` `front` `front-left` `front-right` `far-left` `far-right` `back` `door` `bench`. `pose`: `idle` `point` `surprised` `sad` `kneel` `holdup` `think` `lookup` (`sit` for a cat). `face`: `left`, `right` or a cast id to look at |
| `walk` | `{ "who", "to": mark }` (or a list). Pair it with `track` or `two_shot` |
| `lines` | `speaker` = a cast name or id, or `narrator` (narration band, no name plate). `say` = how to pronounce it, if the text has numbers or abbreviations |
| `light` | `{ "target": "lamps" | "window" | "landmark" | "lantern" | "all", "to": "on" | "off" | "flicker", "at": "start" }` — without `at` it happens after the beat's lines; with `"at": "start"` before them (so lines can react to it) |
| `lightning` | `true` adds a flash and thunder (use with rain) |
| `sfx` | any of `door` `bell` `thunder` `steps` `train` `wind` `chime` `crash` `heartbeat` `whoosh` `creak` `splash` |
| `hold` | minimum seconds for the beat (rarely needed; timing comes from the lines) |

Landmarks by preset: station = signal tower, street = the well's lantern, forest = stone shrine light, interior = fireplace,
shore = lighthouse (its beam sweeps). `lamps` are the street/platform lamps (forest: fireflies; interior: the candle).
`window` = lit windows (interior: the moonlit window). `lantern` = any character carrying `prop: lantern`.

Timing is automatic: a line stays up for its voice length + 0.6 s (or reading time without voice). Aim for 6–9 lines.
