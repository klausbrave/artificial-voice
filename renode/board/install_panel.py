"""Register the board as a first-class panel of the pinned Renode UI Dockview."""
from pathlib import Path
import shutil
import subprocess


def install(frontend, root):
    panel = Path(__file__).resolve().parent
    generated = root / 'renode/generated/hardware'
    subprocess.run(['python3', root / 'renode/hardware/generate-fixture.py'], cwd=root, check=True)
    assets = frontend / 'static/hardware'
    assets.mkdir(exist_ok=True)
    subprocess.run(['node', 'node_modules/vite/bin/vite.js', 'build', '--config',
                    'renode/board/vite.config.js', '--outDir', str(assets)], cwd=root, check=True)
    shutil.copyfile(generated / 'board-config.json', assets / 'config.json')
    shutil.copyfile(panel / 'HardwareBoard.svelte', frontend / 'src/lib/components/panels/HardwareBoard.svelte')

    # All adaptations are regenerated from the release pinned by the launcher.
    # Keep Monitor and Logs available as native tabs beside the hardware panel.
    changes = {
        'lib/store.svelte.ts': [("  | 'Sensors'", "  | 'Sensors'\n  | '3D Hardware'")],
        'lib/utils.ts': [
            ("import Terminal from", "import HardwareBoard from './components/panels/HardwareBoard.svelte';\nimport Terminal from"),
            ("  Radio,", "  Radio,\n  Cpu,"),
            ("    case 'Sensors':\n      return Radio;", "    case '3D Hardware': return Cpu;\n    case 'Sensors':\n      return Radio;"),
            ("    case 'Sensors':\n      return Sensors;", "    case '3D Hardware': return HardwareBoard;\n    case 'Sensors':\n      return Sensors;"),
        ],
        'lib/components/tab/Dropdown.svelte': [
            ("    Radio,", "    Radio,\n    Cpu,"),
            ("      {@render GroupItem('Sensors', Radio)}", "      {@render GroupItem('Sensors', Radio)}\n      {@render GroupItem('3D Hardware', Cpu)}"),
        ],
        'lib/components/dockview/Dockview.svelte': [
            ("await createPanel({ panelType: 'Renode Logs', dockview });",
             "await createPanel({ panelType: 'Renode Logs', dockview, position: { referencePanel: dockview.panels[0], direction: 'within' } });"),
            ("onLoad?.(getRenodeWSManager());", """await onLoad?.(getRenodeWSManager());
      await createPanel({ panelType: '3D Hardware', dockview, position: { referencePanel: dockview.panels[0], direction: 'within' } });
""".rstrip()),
        ],
    }
    for name, replacements in changes.items():
        path = 'frontend/src/' + name
        source = subprocess.check_output(['git', '-C', frontend.parent, 'show', 'HEAD:' + path], text=True)
        for original, adapted in replacements:
            if source.count(original) != 1:
                raise ValueError(f'Unexpected upstream {path}. Check the pinned UI revision.')
            source = source.replace(original, adapted)
        (frontend / 'src' / name).write_text(source)
