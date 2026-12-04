"""Exercise the connected .repl in Renode and compare the emitted audio to the LPC reference."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import wave

root = Path(__file__).resolve().parents[2]
generated = root / "renode/generated"
renode = os.environ.get("RENODE_BIN") or shutil.which("renode") or "/Volumes/Renode_1.17.0/Renode.app/Contents/MacOS/renode"
subprocess.run([sys.executable, root / "renode/prepare-bench.py"], check=True)
subprocess.run([sys.executable, root / "renode/hardware/generate-fixture.py"], check=True)
config = json.loads((generated / "hardware/board-config.json").read_text())
with tempfile.TemporaryDirectory(prefix="speak-spell-board-") as tmp:
    path = Path(tmp)
    script = path / "verify.resc"
    script.write_text("\n".join([
        f'include @{generated}/hardware/board.resc',
        'frontPanel SetKey 8 0 true', 'frontPanel SnapshotJson 960000',
        'frontPanel SetKey 8 0 false', 'speech ClockSamples 9600',
        'frontPanel SnapshotJson 960000', f'speech SaveWave @{path}/serial.wav',
        'vsm Reset', 'vsm AddressNibble 0', 'vsm AddressNibble 0',
        'vsm AddressNibble 0', 'vsm AddressNibble 4', 'vsm DummyRead',
        'vsm ReadSerialBit', 'vsm SnapshotJson',
        'frontPanel Reset', 'controller PowerCycle', 'vsm Reset', 'speech Reset',
        f"controller StepCycles {config['phases']['address']}", 'frontPanel SnapshotJson 0', 'quit',
    ]) + "\n")
    proc = subprocess.run([renode, '--disable-gui', '--console', '--plain', script],
                          cwd=root, capture_output=True, text=True, timeout=45)
    records = [json.loads(line) for line in proc.stdout.splitlines() if line.startswith('{')]
    if len(records) != 4 or proc.returncode:
        sys.exit(proc.stdout[-3800:] + proc.stderr[-1800:])
    held, end, second_bank, addressed = records
    assert held['keyboard'] == 1 and end['keyboard'] == 0
    assert held['controller']['cycles'] == 287 and held['speech']['sample'] == 200
    assert end['vsm']['edges'] > held['vsm']['edges'] > 0
    assert end['speech']['rom_bit'] == end['vsm']['address'] * 8 + end['vsm']['bit']
    assert second_bank['bank'] == 1 and second_bank['driving'] and second_bank['data'] == 1
    assert addressed['vsm']['address'] == json.loads((generated / 'manifest.json').read_text())['phrases']['house']['address']
    assert addressed['speech']['sample'] == 0 and not addressed['speech']['talking']
    with wave.open(str(path / 'serial.wav')) as actual, wave.open(str(root / 'renode/viewer/house.wav')) as reference:
        assert actual.getparams() == reference.getparams()
        assert actual.readframes(actual.getnframes()) == reference.readframes(reference.getnframes())
        print(f"Verified {actual.getnframes()} PCM samples, both ROM banks, controller-driven speech and keyboard contacts.")
