"""Episode mix: score + ambience + foley + voices, all from episode.json's timeline.
    python tools/mix.py <episode.json> <voices_dir|-> <out.wav>
Score: a chamber-fantasy cue written per part from the story's mood (harp arpeggio, string pad, plucked bass, music-box motif),
with music state following the picture (plucks are Karplus-Strong strings and modal bells written here, numpy/scipy only): full at the hook, under the dialogue, silent before a light event, a hit on it,
the motif again under the end card. Everything is synthesised (physical-model plucks + additive pads): no samples, no downloads.
Loudness is set later by mux.sh (-14 LUFS); this file only keeps headroom.
"""
import sys, os, json, math
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, lfilter

LIB = os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar')
sys.path.insert(0, LIB)
from core.audio.sfx import SR, add, limit, step, ding, creak, thump, rumble, crash, whoosh, ignite, click, heartbeat, brown, noise, lp, hp, bp

ep = json.load(open(sys.argv[1], encoding='utf-8'))
VDIR = None if sys.argv[2] == '-' else sys.argv[2]
OUT = sys.argv[3]
DUR = float(ep['dur']); N = int(DUR * SR) + SR
rng = np.random.default_rng(abs(hash(ep['title'] + str(ep['n']))) % 2**32)

def buf(): return np.zeros((N, 2), np.float32)
def ramp_env(points):  # [(t, gain)] → per-sample gain (linear interpolation)
    ts = np.array([p[0] for p in points]) * SR; gs = np.array([p[1] for p in points])
    return np.interp(np.arange(N), ts, gs).astype(np.float32)

# —— 1. score ——
MOODS = {
    'cozy':        dict(bpm=76,  key=62, scale=[0, 2, 4, 5, 7, 9, 11], prog=[0, 5, 3, 4]),
    'mysterious':  dict(bpm=66,  key=57, scale=[0, 2, 3, 5, 7, 8, 10], prog=[0, 5, 2, 6]),
    'adventurous': dict(bpm=104, key=62, scale=[0, 2, 3, 5, 7, 9, 10], prog=[0, 6, 3, 0]),
    'bittersweet': dict(bpm=70,  key=60, scale=[0, 2, 4, 5, 7, 9, 11], prog=[5, 3, 0, 4]),
    'comedic':     dict(bpm=112, key=65, scale=[0, 2, 4, 5, 7, 9, 11], prog=[0, 3, 4, 0]),
}
MO = MOODS.get(ep.get('mood'), MOODS['mysterious'])
beat = 60 / MO['bpm']; bar = beat * 4
def deg(d, octv=0):  # scale degree → midi
    sc = MO['scale']; return MO['key'] + sc[d % 7] + 12 * (d // 7 + octv)
def chord(d): return [deg(d), deg(d + 2), deg(d + 4)]

def ks(m, dur, damp=.996, bright=.5, body=None):   # Karplus-Strong string via an IIR comb (fast in lfilter)
    f = 440 * 2 ** ((m - 69) / 12); P = max(2, int(round(SR / f))); n = int(dur * SR)
    ex = np.zeros(n); burst = rng.standard_normal(P); burst = lfilter([bright], [1, -(1 - bright)], burst); ex[:P] = burst
    a = np.zeros(P + 2); a[0] = 1; a[P] = -damp * .5; a[P + 1] = -damp * .5
    y = lfilter([1], a, ex)
    if body: y = y + lfilter([1], [1, -.995], y) * 0 + bp(y, *body) * .6
    return (y / max(1e-9, np.abs(y).max())).astype(np.float32)
def bell(m, dur, ratios=(1, 3.01, 5.43, 8.9), decays=(1.4, .6, .3, .15)):   # music box / celesta: inharmonic modal partials
    f = 440 * 2 ** ((m - 69) / 12); t = np.arange(int(dur * SR)) / SR; x = np.zeros_like(t)
    for i, (r, d) in enumerate(zip(ratios, decays)): x += np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) / (1 + i * 1.6)
    x *= np.minimum(1, t / .002)
    return (x / np.abs(x).max()).astype(np.float32)
_cache = {}
def note(preset, m, dur, vel):
    k = (preset, int(m), round(dur, 2))
    if k not in _cache:
        if preset == 'harp': x = ks(m, dur, .9985, .45)
        elif preset == 'upright_bass_pizz': x = lp(ks(m, dur, .993, .25), 900)
        else: x = bell(m, dur)
        n = len(x); x = x * np.minimum(1, (n - np.arange(n)) / (.05 * SR)); _cache[k] = x
    return _cache[k] * vel

def pad_tone(ms, d):   # soft string pad: detuned saws, low-passed, slow attack/release
    t = np.arange(int(d * SR)) / SR; x = np.zeros_like(t)
    for m in ms:
        f = 440 * 2 ** ((m - 69) / 12)
        for det in (-.12, 0, .1): ph = 2 * np.pi * f * (1 + det / 100) * t + rng.random() * 6; x += (2 * ((ph / (2 * np.pi)) % 1) - 1) * .18
    x = lp(x, 1400, 2) * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.0 + .001).clip(0, 1)
    return x.astype(np.float32)

import time; _T0 = time.time()
harp, padb, bass, motif = buf(), buf(), buf(), buf()
nbars = int(DUR / bar) + 2
for b in range(nbars):
    t0 = b * bar; d = MO['prog'][b % 4]; ch = chord(d)
    add(padb, pad_tone([m - 12 for m in ch] + [ch[0]], bar + 1.0), t0, .22)
    add(bass, note('upright_bass_pizz', deg(d, -2), beat * 1.8, .7), t0, .55)
    add(bass, note('upright_bass_pizz', deg(d + 4, -2), beat * 1.5, .5), t0 + 2 * beat, .4)
    arp = [ch[0], ch[1], ch[2], ch[0] + 12, ch[2], ch[1] + 12, ch[2] + 12, ch[1]]
    for i, m in enumerate(arp): add(harp, note('harp', m, 2.2, .55 + .1 * (i % 2 == 0)), t0 + i * beat / 2, .32, pan=-.3 + .6 * (i / 7))
# motif: 2 bars, deterministic per story, music box
seq = [int(x) for x in rng.integers(0, 6, 8)]; seq[0] = 4; seq[-1] = 0
def put_motif(t0, gain):
    for i, s in enumerate(seq):
        add(motif, note('music_box', deg(s, 1), 1.6, .6), t0 + i * beat, gain, pan=.15)
T = ep['T']
put_motif(0.4, .5)
put_motif(T['endA'] + .6, .55)


# music state envelope
events = [e['t'] for e in ep['events']] + list(ep.get('flashes', []))
pts = [(0, .0), (.25, 1), (T['hookB'] + .4, 1), (T['hookB'] + 1.6, .55)]
for te in sorted(set(round(x, 2) for x in events)):
    pts += [(te - 1.4, .55), (te - .5, 0), (te + 1.2, 0), (te + 3.0, .5)]
pts += [(T['endA'], .55), (T['endA'] + .8, .9), (DUR - 1.2, .8), (DUR, 0)]
pts.sort(key=lambda p: p[0])
clean = []
for p in pts:
    if clean and p[0] <= clean[-1][0]: p = (clean[-1][0] + .01, p[1])
    clean.append(p)
menv = ramp_env(clean)
motif_env = ramp_env([(0, 1), (T['hookB'] + 1, 1), (T['hookB'] + 2, 0), (T['endA'], 0), (T['endA'] + .3, 1), (DUR, 1)])
music = (harp + padb + bass) * menv[:, None] + motif * (menv * motif_env)[:, None]

# —— 2. voices (+ duck) ——
voice = buf()
if VDIR and ep.get('voice'):
    import soxr
    for L in ep['lines']:
        f = os.path.join(VDIR, L['id'] + '.wav')
        if not os.path.exists(f): print('mix: missing voice', f, file=sys.stderr); continue
        x, sr = sf.read(f, dtype='float32')
        if x.ndim > 1: x = x.mean(1)
        if sr != SR: x = soxr.resample(x, sr, SR)
        if L['who'] != 'narrator': x = lp(x, 7000, 4)
        add(voice, x / max(1e-6, np.abs(x).max()) * .7, L['a'] + .05, 1.0)
venv = np.abs(voice).max(1)
from scipy.ndimage import uniform_filter1d, maximum_filter1d
venv = uniform_filter1d(maximum_filter1d(venv, int(.05 * SR)), int(.25 * SR)); venv = np.clip(venv * 8, 0, 1)
music *= (1 - .68 * venv)[:, None]

# —— 3. ambience per set preset ——
amb = buf()
def bed(preset, weather, d):
    n = len(noise(d)); t = np.arange(n) / SR
    if preset == 'station': x = lp(brown(d), 260) * 1.2 + np.sin(2 * np.pi * 50 * t) * .01
    elif preset == 'street': x = bp(noise(d), 250, 1200) * .05 * (.6 + .4 * np.sin(t * .7) ** 2)
    elif preset == 'forest':
        x = lp(noise(d), 500) * .12 * (.5 + .5 * np.sin(t * .3) ** 2)
        x += np.sin(2 * np.pi * 4300 * t) * .006 * ((np.sin(2 * np.pi * 14 * t) > .3) * (np.sin(2 * np.pi * .8 * t) > 0))
    elif preset == 'interior':
        x = lp(brown(d), 200) * .6; cr = (rng.random(n) > .9993).astype(np.float32) * rng.random(n).astype(np.float32); x += hp(cr, 1500) * .5
    elif preset == 'shore': x = lp(noise(d), 600) * .2 * (.25 + .75 * np.sin(2 * np.pi * t / 7.5) ** 4)
    else: x = lp(brown(d), 300)
    if weather == 'rain': x += hp(noise(d), 2500) * .05
    if weather in ('fog', 'snow'): x += lp(noise(d), 350) * .06 * (.5 + .5 * np.sin(t * .23))
    return x.astype(np.float32)
for s in ep['shots']:
    st = ep['sets'][s['set']]; d = s['b'] - s['a'] + .6
    x = bed(st['preset'], st['weather'], d); x /= max(1e-6, np.sqrt(np.mean(x ** 2))); x *= .02
    fade = np.minimum(1, np.minimum(np.arange(len(x)) / (.3 * SR), (len(x) - np.arange(len(x))) / (.3 * SR)))
    add(amb, x * fade, max(0, s['a'] - .3), 1.0, pan=0)

# —— 4. foley and UI ——
fx = buf(); si = 0
def mbox(m, v): return note('music_box', m, 1.4, v)
for e in ep['sfx']:
    t, k = e['t'], e['kind']
    if k == 'step': si += 1; add(fx, step(.32), t, .5, pan=-.2 if si % 2 else .2)
    elif k == 'chime': add(fx, mbox(deg(4, 2), .45), t, .45, pan=.1)
    elif k == 'card': add(fx, mbox(deg(0, 2), .5), t, .4); add(fx, mbox(deg(4, 2), .4), t + .18, .35)
    elif k == 'hook': add(fx, whoosh(.7, .5), t + .05, .35)
    elif k == 'end': add(fx, thump(.7, 48), t, .7); add(fx, rumble(2.2, .4), t, .3)
    elif k == 'event': add(fx, thump(.9, 42), t, .8); add(fx, rumble(2.5, .5), t, .35)
    elif k == 'light_on': add(fx, ignite(.7), t, .6); add(fx, mbox(deg(4, 2), .5), t + .3, .45)
    elif k == 'light_off': add(fx, click(.7, .6), t, .5); add(fx, hp(noise(.5), 3000) * np.exp(-np.arange(int(.5 * SR)) / SR / .12) * .2, t, .6)
    elif k == 'light_flicker':
        for i in range(6): add(fx, click(1 + i * .1, .4), t + i * .21, .4)
    elif k == 'thunder': add(fx, rumble(3.5, 1.0), t, .9); add(fx, crash(.6), t, .3)
    elif k == 'door': add(fx, creak(.8), t, .6)
    elif k == 'creak': add(fx, creak(.6), t, .5)
    elif k == 'bell': add(fx, ding(.8), t, .6)
    elif k == 'train':
        add(fx, rumble(4.5, .9), t, .7); tt = np.arange(int(1.4 * SR)) / SR
        add(fx, (np.sin(2 * np.pi * 620 * tt) + .5 * np.sin(2 * np.pi * 740 * tt)) * np.minimum(1, tt / .1) * np.exp(-tt / .9) * .25, t + 1, .5)
    elif k == 'wind': add(fx, whoosh(1.6, .7), t, .5)
    elif k == 'whoosh': add(fx, whoosh(.5, .8), t, .5)
    elif k == 'crash': add(fx, crash(.8), t, .6)
    elif k == 'heartbeat':
        for i in range(3): add(fx, heartbeat(.8), t + i * .85, .6)
    elif k == 'splash': add(fx, lp(noise(.8), 1800) * np.exp(-np.arange(int(.8 * SR)) / SR / .2) * .4, t, .6)

# —— 5. space and master bus ——
def room(x, rt=1.8, mix=.2):
    n = int(rt * SR); t = np.arange(n) / SR
    ir = np.stack([rng.standard_normal(n) * np.exp(-6.9 * t / rt) for _ in range(2)], 1).astype(np.float32); 
    wet = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], 1)
    wet *= np.sqrt(np.mean(x ** 2) / max(1e-12, np.mean(wet ** 2)))
    return x * (1 - mix) + wet * mix
music = room(music, 2.4, .28)
fx = room(fx, 1.2, .15)
mix = music * .55 + amb * 1.0 + fx * .9 + voice * 1.0
mix = np.stack([limit(mix[:, c], .9) for c in range(2)], 1)
sf.write(OUT, mix[:int(DUR * SR)], SR, subtype='PCM_16')
print('mix:', OUT, f'{DUR:.1f}s')
