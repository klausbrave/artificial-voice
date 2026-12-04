#!/usr/bin/env python3
"""Build Antmicro's official Renode UI and open a live TI speech workbench.

The upstream source remains in a disposable external cache. The project adds
a dockable 3D hardware panel alongside the official Monitor and Logs.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
from board.install_panel import install as install_hardware_panel

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = 'https://github.com/antmicro/renode-ui.git'
# The UI submodule pinned by the official Renode v1.17.0 release.
REVISION = '06a463bca72161f3f1803ab5f7b05f05aa9bf30b'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--renode', default=os.environ.get('RENODE_BIN') or shutil.which('renode'))
parser.add_argument('--cache', type=Path, default=Path('/tmp/artificial-voice-renode/renode-ui'))
parser.add_argument('--port', type=int, default=5334)
parser.add_argument('--backend-port', type=int, default=21234)
parser.add_argument('--build-only', action='store_true')
parser.add_argument('--reuse-backend', action='store_true', help='Use an already running Renode server on the selected port')
args = parser.parse_args()
cache = args.cache.resolve()
frontend = cache / 'frontend'
generated = ROOT / 'renode/generated'
generated.mkdir(exist_ok=True)


def run(command, **kwargs):
    subprocess.run(command, check=True, **kwargs)


def port_open(port):
    with socket.socket() as connection:
        connection.settimeout(0.25)
        return connection.connect_ex(('127.0.0.1', port)) == 0


def prepare():
    if not cache.exists():
        cache.parent.mkdir(parents=True, exist_ok=True)
        run(['git', 'clone', UPSTREAM, str(cache)])
        run(['git', '-C', str(cache), 'checkout', REVISION])
        run(['git', '-C', str(cache), 'submodule', 'update', '--init', '--recursive', '--depth', '1'])
    actual = subprocess.check_output(['git', '-C', str(cache), 'rev-parse', 'HEAD'], text=True).strip()
    if actual != REVISION:
        raise RuntimeError('The UI cache is at another revision. Select a fresh --cache directory to keep that checkout intact.')
    run([sys.executable, str(ROOT / 'renode/prepare-bench.py')])
    startup = generated / 'live-session.resc'
    manifest = json.loads((generated / 'manifest.json').read_text())
    address = manifest['phrases']['house']['address']
    def pulse(value):
        return [f'speech WriteCtl {value}', 'speech SetPdc 1', 'speech SetPdc 0']
    house_commands = pulse(0)
    for shift in range(0, 16, 4):
        house_commands += pulse(2) + pulse((address >> shift) & 15)
    house_commands += pulse(10) + ['speech ClockSamples 25', 'speech Inspect']
    (generated / 'house.resc').write_text('\n'.join(house_commands) + '\n')
    house_macro = generated / 'house-macro.resc'
    house_macro.write_text('macro house\n"""\ninclude @' + str(generated / 'house.resc') + '\n"""\n')
    configuration = [
        'mach create "TI-LPC-inspection-bench"',
        f'machine LoadPlatformDescription @{ROOT / "renode/speech-bench.repl"}',
        f'speech LoadRom @{generated / "speech.bin"}',
        f'include @{house_macro}',
        'runMacro $house',
    ]
    speech_source = 'include @' + str(ROOT / 'renode/TiLpcBench.cs')
    startup.write_text('\n'.join([speech_source, *configuration]) + '\n')
    original = subprocess.check_output([
        'git', '-C', str(cache), 'show', 'HEAD:frontend/src/routes/+page.svelte'
    ], text=True)
    needle = "  renodePort={Number(args['--renode-port'])}"
    if original.count(needle) != 1:
        raise RuntimeError('The pinned upstream component interface changed unexpectedly.')
    # Monitor command batches continue past an already-registered C# type
    # after a frontend reconnect. Machine setup still needs to run in that case.
    commands = json.dumps([speech_source, *configuration])
    hook = "\n".join([
        "  renodePort={Number(args['--renode-port']) || " + str(args.backend_port) + "}",
        '  onLoad={async (ws) => {',
        '    const machines = await ws.getMachines();',
        "    if (!machines.includes('TI-LPC-inspection-bench')) {",
        '      await ws.execMonitor(' + commands + ');',
        '    }',
        '  }}',
    ])
    (frontend / 'src/routes/+page.svelte').write_text(original.replace(needle, hook))
    install_hardware_panel(frontend, ROOT)
    dependency_stamp = frontend / '.artificial-voice-dependencies'
    if not (frontend / 'node_modules').exists() or not dependency_stamp.exists() or dependency_stamp.read_text() != REVISION:
        # The pinned upstream package-lock contains a self-reference which npm ci
        # rejects. npm install is also the installation method in its README.
        run(['npm', 'install', '--prefix', str(frontend)])
        dependency_stamp.write_text(REVISION)
    run(['npm', 'run', 'build:web', '--prefix', str(frontend)])
    print('Built official Renode UI at ' + str(frontend / 'build'), flush=True)


try:
    prepare()
    if args.build_only:
        sys.exit(0)
    if not args.renode:
        portable = Path('/Volumes/Renode_1.17.0/Renode.app/Contents/MacOS/renode')
        if portable.exists():
            args.renode = str(portable)
        else:
            raise RuntimeError('Set RENODE_BIN or --renode to an installed Renode executable. Official releases: https://github.com/renode/renode/releases')
    if port_open(args.port):
        raise RuntimeError(f'Port {args.port} is already serving a page. Stop that server or choose --port.')
    if port_open(args.backend_port) and not args.reuse_backend:
        raise RuntimeError(f'Port {args.backend_port} already has a server. Pass --reuse-backend if it is the Renode session you intend to use.')
    children = []
    try:
        if not args.reuse_backend:
            children.append(subprocess.Popen([
                args.renode, '--server-mode', '--server-mode-port', str(args.backend_port),
                '--server-mode-work-dir', str(generated / 'live-workspace'),
                '--disable-gui', '--plain',
            ], cwd=ROOT))
            deadline = time.monotonic() + 15
            while not port_open(args.backend_port):
                if children[0].poll() is not None or time.monotonic() > deadline:
                    raise RuntimeError('Renode server did not start.')
                time.sleep(0.1)
        children.append(subprocess.Popen([
            sys.executable, '-m', 'http.server', str(args.port), '--bind', '127.0.0.1',
            '--directory', str(frontend / 'build'),
        ]))
        print(f'Official Renode UI: http://127.0.0.1:{args.port}/', flush=True)
        print(f'WebSocket backend: ws://localhost:{args.backend_port}/proxy', flush=True)
        print('The TI speech workbench loads when the UI connects. Ctrl-C stops the processes launched here.', flush=True)
        while all(child.poll() is None for child in children):
            time.sleep(0.5)
    finally:
        for child in children:
            if child.poll() is None:
                child.terminate()
        for child in children:
            try:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                child.kill()
except KeyboardInterrupt:
    pass
except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
    print(str(error), file=sys.stderr)
    sys.exit(1)
