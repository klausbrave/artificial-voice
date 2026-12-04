"""Build inspectable acoustic controls for the documented demonstration texts.

Usage: python tools/build-historical-controls.py /path/to/reference/wavs
References are mono 24 kHz PCM16. daisy.wav is an eSpeak NG guide.
never-kill.wav is the Haskins archive sentence. voder-flat.wav, voder-she.wav,
voder-saw.wav and voder-me.wav are crops of the preserved Voder recording.
The Daisy singing units additionally use daisy-{day,zee,give,me,your,an,sir,doo}.wav,
each generated with espeak-ng -v en-us -s 150, then converted to mono 24 kHz PCM16.
Sources and crop times are documented in THIRD_PARTY.md.
"""
import argparse
import importlib.util
import json
import sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
from scipy.linalg import solve_toeplitz

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('analyse', root / 'tools/analyze-speech-controls.py')
analyse = importlib.util.module_from_spec(spec)
spec.loader.exec_module(analyse)
parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path)
parser.add_argument('--daisy-only', action='store_true', help='Keep the previously measured Voder and Haskins controls.')
args = parser.parse_args()
source = args.source
output = root / 'artificial-voice/data/historical-controls.json'
result = json.loads(output.read_text()) if args.daisy_only else {'frameSeconds': 0.005}
result['source'] = 'Voder and Haskins controls measured from archive demonstrations; Daisy uses eSpeak NG. Provenance is documented in THIRD_PARTY.md.'
for name in ['never-kill', 'daisy', 'voder-flat', 'voder-she', 'voder-saw', 'voder-me'] + ['daisy-' + unit for unit in ['day', 'zee', 'give', 'me', 'your', 'an', 'sir', 'doo']]:
    if args.daisy_only and not name.startswith('daisy'):
        continue
    result[name] = analyse.measure(source / (name + '.wav'))
    rate, pcm = wavfile.read(source / (name + '.wav'))
    pcm = pcm.astype(float) / 32768
    active = np.flatnonzero(np.abs(pcm) > 0.005)
    offset = max(0, int(active[0]) - 1200)
    result[name]['sourceOffset'] = offset / rate
    if not name.startswith('daisy'):
        continue
    # An 11th-order predictor at 12 kHz gives 11 reflection junctions,
    # interpreted as 12 tube sections at the 24 kHz waveguide rate.
    signal = resample_poly(pcm, 1, 2)
    profiles = []
    levels = []
    for index in range(len(result[name]['frames'])):
        centre = round((offset / rate + index * .005) * 12000)
        segment = np.zeros(360)
        start, end = max(0, centre - 180), min(len(signal), centre + 180)
        segment[start - centre + 180:end - centre + 180] = signal[start:end]
        levels.append(float(np.sqrt(np.mean(segment ** 2))))
        emphasized = segment[1:] - .95 * segment[:-1]
        windowed = emphasized * np.hanning(len(emphasized))
        ac = np.correlate(windowed, windowed, 'full')[len(windowed)-1:len(windowed)+11]
        ac[0] += max(1e-7, ac[0] * .002)
        coefficients = np.r_[1, solve_toeplitz(ac[:11], -ac[1:12])]
        reflection = []
        for order in range(11, 0, -1):
            k = float(np.clip(coefficients[order], -.92, .92))
            reflection.append(k)
            coefficients = (coefficients[:order] - k * coefficients[order:0:-1]) / (1-k*k)
        areas = [1.]
        for k in reversed(reflection):
            areas.append(areas[-1] * (1-k) / (1+k))
        areas = np.array(areas)
        areas = np.clip(areas / np.mean(areas) * 2.5, .04, 12)
        profiles.append(areas.round(4).tolist())
    maximum = max(levels)
    result[name]['areas'] = profiles
    result[name]['levels'] = [round(min(1, value / maximum), 4) for value in levels]
output.write_text(json.dumps(result, separators=(',', ':')) + '\n')
