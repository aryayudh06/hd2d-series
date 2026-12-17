# Treatment: the 2.5D pixel mini-series kit

This is not one film but the **format** every part of every story follows. Claude writes the story
data (`bible.json`, `epN.json`). The kit turns one part into a 1080×1920 vertical film of 30–60 s.
The test story at the end proves the format.

## 1. Three candidate structures for one part

1. **The lit stage.** Cold open on a wide diorama → chapter card → 3–6 dialogue beats on one set →
   a light changes → cliffhanger card. One place per part, one light event per part.
2. **The overworld hop.** Each part opens top-down on a small map, dives into one location, plays a
   scene, pulls back to the map with a new marker lit. Strong series identity, but every part repeats
   the same 6–8 s of map footage, which costs too much time inside 45 s.
3. **Two places, one cut.** Each part intercuts two sets (A wants something, B blocks it) and the
   cliffhanger is the moment they meet. More drama, but twice the sets per part and harder for a
   writer to keep straight across five parts.

**Choice: 1, the lit stage, with one rule from 3.** A part may use a second set only once, as its
last beat, to plant the next part. Reasons: a Reels viewer needs the place and the character in the
first second; one set keeps the light readable; and "a light changes" is a clean, data-driven
cliffhanger the writer can always deliver (`light` event on the last beat).

## 2. Logline and arc of a part

A character on a lit diorama wants one thing → a light changes → we cut on the change.

- **Setup (0–3 s):** a high wide of the set with the hook typed over it.
- **Turn:** the beats follow the writer's lines; the camera moves closer as the stakes rise.
- **Ending:** the last beat carries a light event (a lamp goes out, a window lights, lightning),
  then the cliffhanger card. The last part ends on a save point instead.

## 3. Benchmark (grammar only)

- **Eastward** (Pixpil, 2021): how pixel sprites read at night under warm practicals, and how small
  light events carry plot. *Learn:* light as plot, warm/cold contrast. *Don't take:* characters,
  places, palette, music, UI.
- **Tilt-shift miniature timelapses** (e.g. Keith Loutit's work): the toy-world feeling from a high
  far camera and a narrow focus band. *Learn:* height, band width, slow pushes. *Don't take:* shots.

## 4. Shot grammar (what the writer can ask for)

| `shot` | Camera | Duration | Why |
|---|---|---|---|
| `establish` | very high, far, slow push; band on the focus character | 2.5–4 s | where we are; the hook |
| `two_shot` | medium-high 3/4, near-static drift; band on both | 2.5–6 s | conversation |
| `close` | dive low and close on the focus character | 2–4 s | emotion, a secret, a reaction |
| `track` | lateral track leading the walking character | 3–6 s | travel across the set |
| `reveal` | rising pull-back; focus handed from character to object | 3–5 s | consequence, the light event |
| `orbit` | half orbit around a landmark | 3–5 s | a machine, a monument |
| `overhead` | straight top-down; band as a strip | 2–4 s | a plan, a map, a route |

Framing in 9:16: at key moments the focus character is ≥ 1/8 of frame height (style says 1/12–1/8,
raised for phone screens). Text never covers the sharp band: dialogue box in the lower third,
chapter card in the upper fifth.

## 5. Beat sheet template (45 s part)

| t (s) | Beat | Picture | Text | Sound |
|---|---|---|---|---|
| 0.0–3.0 | hook | `establish`, push | hook line typed in the dialogue box, no name plate | ambience in, music downbeat at 0 |
| 0.4–3.4 | chapter | — | chapter card "PART 2/5 · title" top | soft chime |
| 3.0–5.0 | recap (parts ≥ 2) | same wide | italic band "Sebelumnya…" | — |
| 5–38 | beats | writer's shots | dialogue box per line, name plate | foley per action, voice or chime |
| 38–41 | light event | `reveal` | — | silence ≤ 1 s, then the light's sound |
| 41–45 | cliffhanger card | frozen-feel slow push, fade to ink | "BERSAMBUNG · Part 3: title" | reverb tail |

Durations scale with the lines: each line is on screen for max(1.8 s, voice + 0.6 s) or, without
voice, letters ÷ 15 + 1.2 s. A beat holds at least its shot's minimum.

## 6. Cue map

- Tempo from the bible's mood: cozy 76, mysterious 66, adventurous 104, bittersweet 70, comedic 112.
- Bars of 4 beats; every chapter card, cut and light event is snapped to the nearest beat.
- Instruments: harp arpeggio (bed), string pad (sustain), celesta motif (melody), timpani on light
  events, low choir only in the last part.
- Music state: full at the hook → drops to pad during dialogue → silence ≤ 1 s before the light event
  → one bell/boom on the event → reverb tail under the cliffhanger card.

## 7. Sound design

| Section | Ambience | Foley | Music |
|---|---|---|---|
| hook | set bed (station: distant hum; street: crowd murmur; forest: wind + crickets; interior: fire; shore: waves) | — | full motif |
| dialogue | same bed, −6 dB | footsteps per surface on walks; chime when a box opens (no voice) | pad + harp, ducked 10 dB under voice |
| light event | bed cut | bell/ignite for on, thump + fizz for out, thunder after lightning | silence, then a timpani hit |
| card | bed tail | — | reverb tail |

Voice (when the story asks for it): narrator slow (rate −10%), characters low-passed at 7 kHz; edge-tts
Indonesian voices (`id-ID-GadisNeural`, `id-ID-ArdiNeural`, pitch-shifted per character), Kokoro for
English. Without voice, the box types its text and a chime marks each new line.

## 8. Type and titles

- Chapter and end cards: Cinzel, wide tracking, gold on a dark plate.
- Dialogue: Cormorant Garamond, ~44 px on 1080 width, in a dark plate with a thin gold border, corner
  ornaments and a name plate; typed over ~90 % of the line's time; blinking caret.
- Recap band: Cormorant Garamond italic, centred.
- Never the words "HD-2D" on screen. Fonts are OFL, self-hosted in `fonts/`.

## 9. Test story (proves the kit)

**"Lampu Terakhir di Stasiun Senjakala"**, part 1 of 5 (Indonesian): at 01:12 every lamp on a
small night station goes out; Nara, the young lamp keeper, and Pak Sule, the old conductor, have
one lantern and nine minutes before the last train. Part 1 ends when a light moves inside the
locked signal tower.
