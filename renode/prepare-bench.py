#!/usr/bin/env python3
"""Pack the site's newly encoded speech into a 32 KiB test ROM and emit pin commands."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, default=ROOT / 'renode' / 'generated')
parser.add_argument('--phrase', default='house')
args = parser.parse_args()
rom = json.loads((ROOT / 'speak-spell/data/rom.json').read_text())
if args.phrase not in rom:
    parser.error('Unknown phrase. Choose from ' + ', '.join(rom))
output = args.output.resolve()
output.mkdir(parents=True, exist_ok=True)
packed = bytearray([0xff] * 32768)
manifest = {}
cursor = 0
for name, entry in rom.items():
    data = bytes(entry['bytes'])
    if cursor + len(data) > len(packed):
        raise ValueError('Encoded vocabulary exceeds 32 KiB')
    packed[cursor:cursor + len(data)] = data
    manifest[name] = {'address': cursor, 'length': len(data), 'text': entry.get('text', name)}
    cursor += len(data)
(output / 'speech.bin').write_bytes(packed)
(output / 'manifest.json').write_text(json.dumps({
    'provenance': 'Freshly encoded Artificial Voice speech data, not the 1978 TI ROM contents',
    'size': len(packed), 'used': cursor, 'phrases': manifest,
}, indent=2) + '\n')

def pulse(ctl):
    return [f'speech WriteCtl {ctl}', 'speech SetPdc 1', 'speech SetPdc 0']

def address_commands(address):
    commands = pulse(0)
    for shift in range(0,16,4):
        commands += pulse(2) + pulse((address >> shift) & 15)
    return commands

commands = [f'include @{ROOT / "renode/speech-bench.resc"}', f'speech LoadRom @{output / "speech.bin"}']
commands += address_commands(manifest[args.phrase]['address']) + pulse(10)
commands += ['speech ClockSamples 25', 'speech Inspect', 'speech ClockSamples 959975', 'speech Inspect',
             f'speech SaveWave @{output / (args.phrase + ".wav")}',
             f'speech SaveTrace @{output / (args.phrase + ".csv")}', 'quit']
(output / 'demo.resc').write_text('\n'.join(commands) + '\n')
print(f'Packed {len(manifest)} phrases, {cursor}/{len(packed)} bytes. Run Renode with {output / "demo.resc"}')
