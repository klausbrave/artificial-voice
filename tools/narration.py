"""Render the guide with the pinned Piper LJ Speech voice (see THIRD_PARTY.md)."""
import hashlib
import os
from pathlib import Path
import wave

from piper_tts import PiperVoice

MODEL_SHA256 = "5d4f08ba6a2a48c44592eed3ce56bf85e9de3dd4e20df90541ae68a8310c029a"


class Narrator:
    def __init__(self):
        model = Path(os.environ["PIPER_MODEL"])
        with model.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if digest != MODEL_SHA256:
            raise ValueError("PIPER_MODEL must point to the documented LJ Speech high model")
        self.voice = PiperVoice.load(model)

    def record(self, text, filename):
        with wave.open(str(filename), "wb") as stream:
            self.voice.synthesize_wav(text, stream)
