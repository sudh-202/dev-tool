"""The voice, one file per line of narration.json.
   python vo.py --models /path/to/kokoro            (folder with kokoro-v1.0.onnx and voices-v1.0.bin)
   python vo.py --models ... --only g2 m7           (only these lines again)
Writes vo/<id>.wav and vo/dur.json. Then run: node tools/plan.mjs
Needs: pip install kokoro-onnx soundfile numpy"""
import argparse, json, os, sys
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
p = argparse.ArgumentParser()
p.add_argument('--models', default=os.environ.get('KOKORO_DIR'))
p.add_argument('--voice')
p.add_argument('--only', nargs='*')
a = p.parse_args()
if not a.models:
    sys.exit('Give the folder with the Kokoro files: --models <folder> (or set KOKORO_DIR)')

from kokoro_onnx import Kokoro
n = json.load(open(os.path.join(HERE, 'narration.json'), encoding='utf-8'))
voice = a.voice or n['voice']
k = Kokoro(os.path.join(a.models, 'kokoro-v1.0.onnx'), os.path.join(a.models, 'voices-v1.0.bin'))
out = os.path.join(HERE, 'vo')
os.makedirs(out, exist_ok=True)
file = os.path.join(out, 'dur.json')
dur = json.load(open(file)) if os.path.exists(file) else {}


def speak(text, speed):
    s, sr = k.create(text, voice=voice, speed=speed, lang='en-us')
    s = np.asarray(s, dtype=np.float32)
    loud = np.where(np.abs(s) > 0.01)[0]
    if not len(loud):
        sys.exit(f'No sound for: {text}')
    return s[max(0, loud[0] - int(.03 * sr)):loud[-1] + int(.12 * sr)], sr


for l in n['lines']:
    if a.only and l['id'] not in a.only:
        continue
    text = l.get('say', l['text'])
    s, sr = speak(text, n['speed'])
    length = len(s) / sr
    # a little faster when a line is over its time, never so much that one hears it
    if length > l['max']:
        s, sr = speak(text, min(n['speed'] * 1.07, n['speed'] * length / l['max'] * 1.01))
        length = len(s) / sr
    sf.write(os.path.join(out, f"{l['id']}.wav"), s, sr)
    dur[l['id']] = round(length, 3)
    print(f"{l['id']:4} {length:5.2f} s of {l['max']:5.2f}{'   LONGER THAN ALLOWED' if length > l['max'] else ''}  {text}")
dur = {l['id']: dur[l['id']] for l in n['lines'] if l['id'] in dur}
json.dump(dur, open(file, 'w'), indent=1)
print(voice, 'total', round(sum(dur.values()), 1), 's. Now run: node tools/plan.mjs')
