"""Render either tour from its cue sheet, keeping the film and player in sync."""
import argparse
import array
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import wave

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / "tools"))
from narration import Narrator

parser = argparse.ArgumentParser()
parser.add_argument("--archive", action="store_true")
args = parser.parse_args()
directory = ROOT / ("archive" if args.archive else "media")
sheet_path = directory / "story.json"
story = json.loads(sheet_path.read_text())
narrator = Narrator()
rate = 24000

with tempfile.TemporaryDirectory(prefix="artificial-voice-tour-") as tmp:
    scratch = Path(tmp)
    plans = [dict(cue, file=str(scratch / f"{i}.wav")) for i, cue in enumerate(story["cues"])]
    (scratch / "plan.json").write_text(json.dumps(plans))
    subprocess.run(["bun", ROOT / "tools/render-sounds.js", scratch / "plan.json"], check=True)
    with wave.open(str(scratch / "mix.wav"), "wb") as mix:
        mix.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        for cue, plan in zip(story["cues"], plans):
            src = Path(plan["file"])
            if "text" in cue:
                narrator.record(cue["text"], src)
            with wave.open(str(src)) as rendered:
                duration = rendered.getnframes() / rendered.getframerate()
            # Respect the original edit. Leave a short pause after each spoken line.
            slot = cue["duration"]
            speed = duration / max(0.1, slot - 0.17) if "text" in cue else max(1, duration / slot)
            filters = f"atempo={speed:.6f},loudnorm=I=-18:TP=-2:LRA=6,aresample={rate}"
            pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", src, "-af", filters,
                                           "-f", "s16le", "-ac", "1", "-ar", str(rate), "-"])
            samples = round((cue["start"] + slot) * rate) - round(cue["start"] * rate)
            pcm = pcm[:samples*2].ljust(samples*2, b"\0")
            mix.writeframesraw(pcm)
            if cue.get("sound", {}).get("text"):
                cue["sound"]["preview"] = [round(a/32768, 5) for a in array.array("h", pcm)[::4]]
                cue["sound"]["previewSampleRate"] = rate // 4
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", scratch / "mix.wav", "-ar", "48000",
                    "-b:a", "128k", directory / "story.mp3"], check=True)
    sheet_path.write_text(json.dumps(story, indent=2, ensure_ascii=False) + "\n")
