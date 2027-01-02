"""The sound of the film: a calm music bed, soft interface sounds, and the voice on top. Writes mix.wav.
   python audio.py
Reads plan.json (tools/plan.mjs), cues.json (node render.mjs --cues) and vo/*.wav (vo.py). Run it after all three.
Needs: pip install numpy scipy soundfile"""
import json, os, sys
import numpy as np
import soundfile as sf
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
at_home = lambda *x: os.path.join(HERE, *x)
P = json.load(open(at_home('plan.json'), encoding='utf-8'))
if not os.path.exists(at_home('cues.json')):
    sys.exit('cues.json is missing. Run: node render.mjs --cues')
CUES = json.load(open(at_home('cues.json')))
missing = [l['id'] for l in P['lines'] if not os.path.exists(at_home('vo', l['id'] + '.wav'))]
if missing:
    sys.exit('No voice yet for: ' + ', '.join(missing) + '. Run vo.py first.')
if P['voice'] != 'measured':
    sys.exit('The plan still has estimated voice lengths. Run: node tools/plan.mjs')

sr = 48000
D = P['duration']
N = int(round(D * sr))
rng = np.random.default_rng(7)          # fixed, so the same plan always gives the same sound
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
lp = lambda x, f, o=2: signal.sosfilt(signal.butter(o, f, 'low', fs=sr, output='sos'), x)
hp = lambda x, f, o=2: signal.sosfilt(signal.butter(o, f, 'high', fs=sr, output='sos'), x)
bp = lambda x, a, b, o=2: signal.sosfilt(signal.butter(o, [a, b], 'band', fs=sr, output='sos'), x)
tt = lambda d: np.arange(int(d * sr)) / sr


def place(buf, x, at, g=1.0, pan=0.0):
    i = int(at * sr)
    if i >= N or i < 0:
        return
    x = x[:N - i]
    buf[i:i + len(x), 0] += x * g * np.sqrt((1 - pan) / 2) * 1.414
    buf[i:i + len(x), 1] += x * g * np.sqrt((1 + pan) / 2) * 1.414


dry = np.zeros((N, 2)); wet = np.zeros((N, 2)); sfx = np.zeros((N, 2)); sfxw = np.zeros((N, 2))

# ------------------------------------------------------------- music: 76 beats a minute, slow chords, more movement in some chapters
BEAT = 60 / 76
BAR = 4 * BEAT
CHORDS = [(38, [57, 60, 64, 65]), (34, [57, 58, 62, 65]), (41, [57, 60, 64, 67]), (36, [55, 60, 62, 64])]
MOVE = {'open': .5, 'github': .7, 'anim': .9, 'models': 1, 'skills': .7, 'together': 1.15, 'close': .6}
shot_at = lambda t: next((s for s in reversed(P['shots']) if s['start'] <= t), P['shots'][0])
bars = int(np.ceil(D / BAR))
for b in range(bars):
    root, notes = CHORDS[b % 4]
    at = b * BAR
    x = tt(BAR + 1.8)
    env = np.minimum(1, x / 1.3) * np.minimum(1, (BAR + 1.8 - x) / 1.8)
    for j, m in enumerate(notes):
        f = mtof(m)
        v = np.zeros_like(x)
        for det in (-.06, 0, .07):
            v += 2 * ((f * 2 ** (det / 12) * x + rng.random()) % 1) - 1
        v = lp(v, 900 + 350 * np.sin(b * .6)) * env * .034
        place(dry, v, at, .7, -.5 + .33 * j)
        place(wet, v, at, .9, .5 - .33 * j)
    f = mtof(root)
    for q, g in ((0, .15), (2.5, .09)):
        y = tt(BEAT * 2.2)
        place(dry, (np.sin(2 * np.pi * f * y) + .25 * np.sin(4 * np.pi * f * y)) * np.exp(-y * 1.5) * np.minimum(1, y / .02), at + q * BEAT, g)
    move = MOVE[shot_at(at + .01)['chapter']]
    pool = notes + [n + 12 for n in notes[:2]]
    for q in range(8):
        if move < .6 and q % 2:
            continue
        m = pool[[0, 2, 4, 1, 3, 5, 2, 4][q]] + 12
        y = tt(.9)
        v = (np.sin(2 * np.pi * mtof(m) * y) + .22 * np.sin(4 * np.pi * mtof(m) * y)) * np.exp(-y * 5.5) * np.minimum(1, y / .004)
        pan = .5 * np.sin(q * 1.3 + b)
        place(dry, v, at + q * BEAT / 2, .035 * move, pan)
        place(wet, v, at + q * BEAT / 2, .055 * move, -pan)
    if move >= .9:                       # a soft heartbeat under the busier chapters
        for q in (0, 2):
            y = tt(.4)
            place(dry, np.sin(2 * np.pi * (44 * y + 2.2 * (1 - np.exp(-30 * y)))) * np.exp(-y * 9), at + q * BEAT, .16)


# ------------------------------------------------------------- interface sounds
def whoosh(d=.8, lo=250, hi=3200):
    x = tt(d); n = rng.standard_normal(len(x)); out = np.zeros_like(x)
    for b in range(8):
        fc = lo * (hi / lo) ** (b / 8)
        out += bp(n, fc * .7, fc * 1.4) * np.exp(-((x / d - b / 8 - .06) ** 2) / (2 * .09 ** 2))
    return out * np.sin(np.pi * x / d) ** 1.5


def pop(f0=430, f1=760, d=.13):
    x = tt(d); f = f0 + (f1 - f0) * x / d
    return np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-x * 24) * np.minimum(1, x / .005)


def click():
    x = tt(.05)
    return np.sin(2 * np.pi * 1300 * x) * np.exp(-x * 220) + hp(rng.standard_normal(len(x)), 2500) * np.exp(-x * 500) * .5


def tick(f=1500):
    x = tt(.05)
    return np.sin(2 * np.pi * f * x) * np.exp(-x * 110) * np.minimum(1, x / .002)


def key():
    x = tt(.035)
    return bp(rng.standard_normal(len(x)), 1400 + 500 * rng.random(), 4200) * np.exp(-x * 190)


def bells(notes, d=2.2, step=.09):
    x = tt(d); out = np.zeros_like(x)
    for i, m in enumerate(notes):
        y = np.maximum(0, x - i * step)
        out += np.sin(2 * np.pi * mtof(m) * y) * np.exp(-y * 2.8) * (x >= i * step) * np.minimum(1, y / .005) * .25
    return out


def doors():
    x = tt(1.3)
    return lp(hp(rng.standard_normal(len(x)), 300), 1500) * np.sin(np.pi * np.clip(x / 1.3, 0, 1)) ** 2 * .6


SOUND = {
    'whoosh': (whoosh, .05, .03), 'pop': (pop, .085, .05), 'click': (click, .13, .03), 'tick': (tick, .05, .04), 'key': (key, .07, 0),
    'chapter': (lambda: bells([69, 74, 76, 81]), .10, .2), 'shimmer': (lambda: bells([81, 84, 88, 93], 1.8, .07), .07, .15), 'doors': (doors, .06, .04),
}
for i, c in enumerate(CUES):
    if c['kind'] not in SOUND:
        sys.exit(f"Unknown sound {c['kind']}")
    make, g, far = SOUND[c['kind']]
    v = make()
    pan = .25 * np.sin(i * 1.7)
    place(sfx, v, c['t'], g, pan)
    if far:
        place(sfxw, v, c['t'], far, -pan)
for s in P['shots'][1:]:                 # a breath at every change of picture
    place(sfx, whoosh(.9), s['start'] - .4, .022)

it = tt(2.6)
IR = np.stack([lp(rng.standard_normal(len(it)), 5500) * np.exp(-it * 2.4) for _ in range(2)], 1)
IR /= np.sqrt((IR ** 2).sum(0))
rev = lambda x: np.stack([signal.fftconvolve(x[:, c], IR[:, c])[:N] for c in range(2)], 1)
t = np.arange(N) / sr
music = (dry + rev(wet) * .5) * (np.minimum(1, t / 2) * np.clip((D - t) / 3, 0, 1))[:, None]
fx = sfx + rev(sfxw) * .6

# ------------------------------------------------------------- voice
vo = np.zeros(N)
for l in P['lines']:
    s, vsr = sf.read(at_home('vo', l['id'] + '.wav'))
    s = s if s.ndim == 1 else s.mean(1)
    g = np.gcd(sr, vsr)
    s = hp(signal.resample_poly(s, sr // g, vsr // g), 85)
    j = int(l['start'] * sr)
    vo[j:j + len(s)] += s[:N - j]
e = np.sqrt(np.maximum(lp(vo ** 2, 12), 1e-9))
vo *= np.minimum(1, (.12 / np.maximum(e, 1e-4)) ** .45)
vo = vo / np.abs(vo).max() * .82
vo += .22 * bp(vo, 2500, 6000)
# the music steps back a quarter of a second before each line and comes back slowly
active = np.zeros(N)
for l in P['lines']:
    active[max(0, int((l['start'] - .25) * sr)):min(N, int((l['start'] + l['len'] + .15) * sr))] = 1
duck = np.clip(signal.sosfiltfilt(signal.butter(1, 1.6, 'low', fs=sr, output='sos'), active), 0, 1)
music *= (1 - .58 * duck)[:, None]
fx *= (1 - .3 * duck)[:, None]

mix = music * .62 + fx * 1.25 + np.stack([vo, vo], 1)
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= .89 / np.abs(mix).max()           # about -1 dB
sf.write(at_home('mix.wav'), mix, sr)
rms = lambda x: round(float(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)), 1)
said = active > .5
print('mix.wav', round(D, 2), 's; loudness of voice', rms(vo[said]), 'music under it', rms((music * .62)[said]), 'sounds', rms(fx * 1.25), 'dB')
