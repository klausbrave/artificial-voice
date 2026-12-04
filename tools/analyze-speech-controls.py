"""Measure speech into Voder gains and Haskins paint amplitudes.

Usage: python tools/analyze-speech-controls.py REFERENCE_DIRECTORY OUTPUT_JSON
Requires numpy and scipy. Input files are reference-see.wav, reference-mama.wav,
and reference-we.wav, mono PCM16 at 24 kHz. Generate the references
locally with eSpeak NG at 150 words/minute. The output contains control values
only. Playback synthesizes new audio from these values using the device model.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d


def measure(path):
    rate, samples = wavfile.read(path)
    if rate != 24000 or samples.ndim != 1 or samples.dtype != np.int16:
        raise ValueError(f"Expected mono 24 kHz PCM16 at {path}")
    samples = samples.astype(float) / 32768
    audible = np.flatnonzero(np.abs(samples) > 0.005)
    if not audible.size:
        raise ValueError(f"No audible speech in {path}")
    samples = samples[max(0, audible[0] - 1200):min(len(samples), audible[-1] + 1800)]
    centres = np.array([180, 300, 450, 650, 900, 1250, 1750, 2450, 3400, 4700])
    hop, fft_size, window_size = 120, 4096, 1440
    frames, painting = [], []
    frequencies = np.fft.rfftfreq(fft_size, 1 / rate)
    for start in range(0, len(samples), hop):
        left, right = max(0, start - window_size // 2), min(len(samples), start + window_size // 2)
        window = np.zeros(window_size)
        window[left - start + window_size // 2:right - start + window_size // 2] = samples[left:right]
        window *= np.hanning(window_size)
        spectrum = np.abs(np.fft.rfft(window, fft_size))
        envelope = gaussian_filter1d(spectrum, 100 / (rate / fft_size))
        correlation = np.correlate(window, window, 'full')[window_size - 1:]
        low, high = int(rate / 280), int(rate / 70)
        lag = low + np.argmax(correlation[low:high])
        voiced = bool(correlation[lag] > correlation[0] * 0.5)
        gains = [np.interp(f, frequencies, envelope) * (f / 300) ** 0.65 for f in centres]
        frames.append({'pitch': round(rate / lag, 1), 'noise': not voiced, 'bands': gains})
        painting.append([np.interp(f, frequencies, envelope) for f in range(6000, 0, -120)])
    gain_scale = np.percentile([max(frame['bands']) for frame in frames], 99)
    for frame in frames:
        frame['bands'] = [round(min(1, gain / gain_scale), 4) for gain in frame['bands']]
    paint_scale = np.percentile(np.array(painting).ravel(), 99.5)
    painting = (np.array(painting) / paint_scale * 0.6).clip(0, 1).round(4).tolist()
    return {'duration': len(samples) / rate, 'frames': frames, 'pattern': painting}


def calibrate(words):
    # Accent the low nasal murmur and labial transitions in the ten-band model.
    # The optical pattern retains the measured amplitudes.
    for index, frame in enumerate(words['mama']['frames']):
        time = index * 0.005
        if time < 0.07 or 0.22 < time < 0.285:
            frame['bands'] = [round(gain * (1.5 if band == 0 else 0.65 if band == 1 else 0.2), 4)
                              for band, gain in enumerate(frame['bands'])]
        elif 0.07 <= time < 0.12 or 0.285 <= time < 0.33:
            frame['bands'][6] *= 0.3
            frame['bands'][7] *= 0.3
    for index, frame in enumerate(words['see']['frames']):
        if index * 0.005 < 0.16:
            frame['bands'][7] *= 0.1
            frame['bands'][8] *= 0.25
            frame['bands'][9] *= 1.8
    for word in words.values():
        for frame in word['frames']:
            frame['bands'] = [round(min(1, max(0, gain)), 4) for gain in frame['bands']]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference_directory', type=Path)
    parser.add_argument('output_json', type=Path)
    args = parser.parse_args()
    words = {word: measure(args.reference_directory / f'reference-{word}.wav') for word in ['see', 'mama', 'we']}
    calibrate(words)
    result = {'source': 'Control envelopes analysed from eSpeak NG reference speech at 150 words per minute. No reference audio is played or included.',
              'frameSeconds': 0.005, 'words': words}
    args.output_json.write_text(json.dumps(result, separators=(',', ':')) + '\n')
