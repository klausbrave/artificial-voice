#!/usr/bin/env python3
"""Generate synthetic PLA/program fixtures exercising the real TMS0270 datapath.

These diagnostic words and Boolean maps are authored tests. They are not a TI
mask-ROM dump or the original Speak & Spell instruction decoding tables.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'renode/generated/hardware'
OUT.mkdir(parents=True, exist_ok=True)

def reverse(value, count):
    return int(f'{value:0{count}b}'[::-1], 2)

def pla(path, inputs, outputs, mapping):
    rows = [f'.i {inputs}', f'.o {outputs}', f'.p {len(mapping)}']
    rows += [f'{value:0{inputs}b}'[::-1] + ' ' + f'{result:0{outputs}b}'[::-1]
             for value, result in mapping.items()]
    path.write_text('\n'.join(rows) + '\n.e\n')

# Raw MPLA output line numbers from tms0980.cpp, before negative-line inversion.
# 0 nop; 1 CKP+AUTA; 2 CKP+AUTY; 3 RSTR; 4 STO; 5 MTP+AUTA.
micro = {0: 0, 1: (1 << 6) | (1 << 3), 2: (1 << 6) | (1 << 2),
         3: 1 << 20, 4: 1 << 19, 5: (1 << 8) | (1 << 3),
         6: (1 << 9) | (1 << 14), 7: (1 << 0) | (1 << 3)}
pla(OUT / 'diagnostic-micro.pla', 6, 22,
    {reverse(i, 6): micro.get(i, 0) ^ 0x43fc3 for i in range(64)})
instructions = {0: 0, 1: 128 << 7, 2: 3, 3: 128 << 10, 4: 4, 5: 5,
                6: 6, 7: 7, 8: (1 << 6) | 1}
for value in range(16):
    instructions[0x40 | value] = 1
    instructions[0x50 | value] = 2
    instructions[0x60 | value] = 128 << 13
    instructions[0x70 | value] = 128
pla(OUT / 'diagnostic-instruction.pla', 9, 22, instructions)
pla(OUT / 'diagnostic-output.pla', 6, 16, {i: i * 257 for i in range(64)})

def load_a(value): return 0x40 | reverse(value, 4)
def load_y(value): return 0x50 | reverse(value, 4)
def load_x(value): return 0x60 | reverse(value, 4)

def next_pc(pc):
    feedback = int(((pc << 1) & 64) == (pc & 64))
    if pc == 63: feedback = 1
    elif pc == 127: feedback = 0
    return ((pc << 1) | feedback) & 127

# Real R12 selects speech, R11 selects CTL output, R10 drives PDC.
# Issue reset, four address nibbles, then SPEAK by instructions alone.
manifest = json.loads((ROOT / 'renode/generated/manifest.json').read_text())
address = manifest['phrases']['house']['address']
sequence = [load_y(12), 1, load_y(11), 1, load_y(10)]
commands = [0]
for shift in range(0, 16, 4): commands += [2, (address >> shift) & 15]
commands += [10]
for command in commands: sequence += [load_a(command), 1, 2]
# Exercise RAM write/read and the shared 16-cell DAM mirror.
sequence += [load_y(0), load_a(5), 4, load_a(0), 5, load_x(8), load_y(3), load_a(9), 4, load_x(15), 5, 0]
words = [0] * 2048
pc = 0
for word in sequence:
    words[0x780 | pc] = word
    pc = next_pc(pc)
(OUT / 'diagnostic-program.bin').write_bytes(b''.join(word.to_bytes(2, 'little') for word in words))
(OUT / 'fixture.json').write_text(json.dumps({'instructions': len(sequence), 'cycles': 5 + len(sequence) * 6,
                                           'commands': commands, 'houseAddress': address}, indent=2) + '\n')
# Deterministic bank contents for serial-bit, address, branch and bank tests.
for bank in range(2):
    data = bytearray((i * 37 + bank * 91) & 255 for i in range(16384))
    data[0x100:0x102] = bytes([0x34, 0x12])
    (OUT / f'bank{bank}.bin').write_bytes(data)

# The board uses the project's encoded phrases, split at physical bank boundaries.
packed = (OUT.parent / 'speech.bin').read_bytes()
if len(packed) != 32768:
    raise ValueError('Prepare the 32 KiB speech image before building the board')
for bank in range(2):
    (OUT / f'voice-bank{bank}.bin').write_bytes(packed[bank * 16384:(bank + 1) * 16384])

hardware = ROOT / 'renode/hardware'
restart = OUT / 'restart-board.resc'
restart.write_text('\n'.join([
    'frontPanel Reset', 'controller PowerCycle', 'vsm Reset', 'speech Reset',
    f'controller StepCycles {5 + len(sequence) * 6}', 'speech ClockSamples 200',
]) + '\n')
sources = [ROOT / 'renode/TiLpcBench.cs', hardware / 'Tms0270Controller.cs',
           hardware / 'Tms6100Bus.cs', hardware / 'SpeakSpellFrontPanel.cs']
platform = hardware / 'speak-spell.repl'
# Renode's interactive C# compiler retains loaded assemblies across machine
# resets. Compile the interconnected board as one unit, in its own namespace,
# so a previously loaded standalone speech bench can coexist with this model.
board_source = OUT / 'SpeakSpellBoard.cs'
units = []
for file in sources:
    preamble, body = file.read_text().split('namespace Antmicro.Renode.Peripherals.', 1)
    body = body.split('{', 1)[1]
    units.append('namespace Antmicro.Renode.Peripherals.SpeakSpellBoard\n{\n' + preamble + body)
board_source.write_text('\n'.join(units))
configure = [
    *(f'vsm LoadBank {i} @{OUT / ("voice-bank" + str(i) + ".bin")}' for i in range(2)),
    'controller LoadConfiguration ' + ' '.join('@' + str(OUT / name) for name in
        ['diagnostic-program.bin', 'diagnostic-instruction.pla', 'diagnostic-micro.pla', 'diagnostic-output.pla']),
    f'include @{restart}',
]
machine_file = OUT / 'configure-board.resc'
machine_file.write_text('\n'.join(configure) + '\n')
(OUT / 'board.resc').write_text('\n'.join([
    f'include @{board_source}', 'mach create "Speak-and-Spell-1978"',
    f'machine LoadPlatformDescription @{platform}', f'include @{machine_file}', '']))
(OUT / 'board-config.json').write_text(json.dumps({
    'source': str(board_source), 'platform': str(platform), 'configure': str(machine_file), 'restart': str(restart),
    'phases': {'select': 5 + 5 * 6, 'address': 5 + (5 + 3 * (len(commands) - 1)) * 6,
               'speak': 5 + len(sequence) * 6},
}))
print(f'Diagnostic fixture ready with {len(sequence)} instructions / {len(sequence) * 6 + 5} phases')
