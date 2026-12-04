# Build the Speak & Spell exhibit

This is a client-side Vite page. Install a current Node.js and npm, then run:

    npm install vite@8.3.6 three@0.186.0
    npx vite --host 127.0.0.1

Open the local URL printed by Vite. For production run `npx vite build`; the
included config writes to `../out/speak-spell/site`.

The authored page demonstrates TI-style LPC synthesis. `lpc.js` retains the MAME
BSD-3-Clause attribution; `vendor/` records all third-party notices. The optional
text frontend is meSpeak 2.0.7 / eSpeak 1.45.04, licensed GPL-3.0. Its unmodified
runtime, unminified JavaScript, configuration, English voice and underlying
speak.js C++ source archive are in `static/mespeak/`. This source distribution
includes the page glue and preparation code for inspection and modification.

The text path is: English text -> rule-based eSpeak PCM (silent) -> 8 kHz
resampling -> LPC analysis and TI table quantization -> TMS5100-format bytes ->
the same `renderSpeech()` used for every toy sound. Single letters use the
page's existing prepared LPC vocabulary. No browser SpeechSynthesis voice or
neural model substitutes for the final LPC output.

This is not cycle-accurate hardware emulation. The original toy had a fixed
vocabulary; the text frontend and runtime analysis are modern additions.

The story uses `data/chapters.json` as the shared audio/visual timing manifest.
Its MP3s include the LPC demonstrations, so webpage and film play identical
sound. `tools/build-listening-story.py` rebuilds the Piper narration with the voice documented in the [project README](../README.md);
it is not needed to serve the included site.
