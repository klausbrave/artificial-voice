#!/usr/bin/env python3
"""Export actual Renode trace samples and audio for the embeddable inspector."""
import csv
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
rows = list(csv.DictReader((ROOT / 'generated/house.csv').open()))
samples = [row for row in rows if row['event'] == 'sample']
selected = [row for row in samples if int(row['sample']) % 25 == 0]
trace = []
for row in selected:
    trace.append({key: int(value) for key, value in row.items() if key != 'event'})
commands = [{key: int(value) if key != 'event' else value for key, value in row.items()}
            for row in rows if row['event'] in ('ctl', 'pdc', 'address', 'speak')]
manifest = json.loads((ROOT / 'generated/manifest.json').read_text())
data = {
    'engine': 'Renode 1.17.0 with TiLpcBench.cs',
    'phrase': 'HOUSE', 'sampleRate': 8000, 'sampleCount': len(samples),
    'romAddress': manifest['phrases']['house']['address'],
    'romBytes': manifest['phrases']['house']['length'],
    'provenance': manifest['provenance'],
    'commands': commands, 'states': trace,
    'waveform': [int(row['pcm16']) for row in samples[::4]],
}
(ROOT / 'viewer/trace.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
shutil.copyfile(ROOT / 'generated/house.wav', ROOT / 'viewer/house.wav')
print(f'Exported {len(trace)} states and {len(samples)} samples from real Renode execution.')
