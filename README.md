# Artificial Voice

A playable history of synthetic speech, built by Klaus Bravenboer / Hack Humanity.

https://artificial-voice.hackhumanity.workers.dev/

The [99-second film](docs/media/artificial-voice.mp4) tells the story in eight
instruments, starting with Erasmus Darwin's speaking mouth. A separate
[six-second airflow demo](docs/media/airflow-in-motion.mp4) shows how breath
moves through four of the models.

## Project records

- [Historical research](docs/synthetic-voice-history.md) traces the sound-making devices, speaking machines and digital voices to original accounts, museum objects, recordings and papers.
- [Dated work log](WORKLOG.md) follows the project from the standalone Speak & Spell lab through the narrated films, studio models and live Renode board.
- [Five preserved exhibits](artificial-voice/archive/README.md) contains the local preview and source inventory for the sistrum, bullroarer, hydraulis, Memnon and Heron’s birds. These are hidden from the public tour.

## Playing the exhibits

Squeeze a mechanical bellows, shape a vowel, play the Voder's frequency bands,
paint a sound, hear a travelling-wave vocal tract sing, and open a Speak & Spell.
The story player narrates the same interactive page used to produce the film.
Controls are attached to the objects. Hold the bellows, drag a tube's width,
press the Voder keys or wrist bar, and paint directly on the optical film.
The original Speak & Spell laboratory is available in fixed-height horizontal
tabs, including its sound bank, waveform analysis, chip diagrams and live code.
Each exhibit has an expandable archival image and an explanation of the human
controls and power source. Image credits and source links stay with the image.

## Run

Install Node.js 22+ and Bun. Run `bun install`, `bun run build`, then `bun run dev`. The initial build also prepares the embedded Speak & Spell laboratory.
The development page is at http://127.0.0.1:5321/.
`bun run build` produces `out/artificial-voice/site` including the complete
Speak & Spell laboratory at `/speak-spell/`. `bun run preview` serves that build.
`bun test` exercises the synthesis and LPC implementation.

## Exhibits and accuracy

- Darwin’s speaking mouth follows his written account of a silk ribbon, leather
  lips and a nasal valve. The layout and sound are reconstructed from the text.
- Kempelen follows Deutsches Museum inv. 6596, including the plain cover, wedge
  bellows, pulley and counterweight. Its internal cutaway is schematic. Its
  adjustable reed/formant sound illustrates the acoustic method.
- Kratzenstein's profiles follow published drawings. Exact dimensions and
  historic sound are approximate. Resonant filters render its vowels.
- Voder follows the fair desk photographs and Dudley's control diagram. The
  ten bands, buzz/noise switch and pitch pedal work in the browser.
- Pattern Playback follows Haskins' optical bench photographs. Additive synthesis
  reconstructs 50 harmonic channels at 120 Hz spacing. Users paint and scan them.
- Daisy uses a new Kelly–Lochbaum travelling-wave implementation and vowel melody.
  Its connected tubes visualize the mathematical model.
- Speak & Spell recreates the 1978 US enclosure and TI-format LPC synthesis.
  Chip placement is explanatory and voice data is newly encoded. Free text is
  a modern extension.
- Modern voices demonstrate eSpeak synthesis and replaying a synthesized vowel
  sample at musical pitches. WaveNet audio streams from DeepMind's original
  example. The linked Yamaha interview documents Vocaloid and its demonstrations.

Each exhibit has source citations. These educational reconstructions have not
been acoustically calibrated against the original historical apparatus.

## Source layout

`artificial-voice/models.js` contains editable Three.js models.
`synthesis.js` implements the acoustic demonstrations. `main.js` binds the
controls, sound, story and scopes. `exhibits.js` contains sourced exhibit text.
`media/story.json` controls narration and capture timing. `speak-spell/` contains
the full LPC exhibit, encoder, data and provenance.

The recordings are included. To regenerate them, install FFmpeg, eSpeak NG and
`piper-tts==1.9.0` in a Python 3.12 virtual environment. Download
[the LJ Speech high model](https://huggingface.co/rhasspy/piper-voices/resolve/0e65c26a78e9a841beb05f417d0240aca74d38cb/en/en_US/ljspeech/high/en_US-ljspeech-high.onnx)
and [its configuration](https://huggingface.co/rhasspy/piper-voices/resolve/0e65c26a78e9a841beb05f417d0240aca74d38cb/en/en_US/ljspeech/high/en_US-ljspeech-high.onnx.json)
into the same directory. Set `PIPER_MODEL` to the full path of the ONNX file.

```sh
python artificial-voice/tools/build-story.py
python artificial-voice/tools/build-story.py --archive
python speak-spell/tools/build-listening-story.py
```

The tour scripts fit fresh narration and synthesised demonstrations to the cue
sheets used by the films. The standalone lab regenerates its chapter timings
with its soundtrack. The model weights are not part of the source download.

## Credits and licensing

The authored exhibit code is GPL-3.0-only, copyright 2026 Klaus Bravenboer.
Third-party code and fonts retain their licences, listed in THIRD_PARTY.md and
adjacent notices. Inspired by Jameson Hodge's CHIMERA physical voice project,
https://github.com/jamesondh/chimera-vocal-synth.
The historical authors and institutions are credited beside each exhibit.

## Studio renders

Each playable model has a **Studio render** button. The enlarged image is a
Vork render of the same geometry. The interactive view uses an HDR light probe
baked from the same softboxes. Both views run from assets included with the site.

To regenerate the images, install [Vork 0.2.0](https://github.com/voyager-so/vork/releases/tag/v0.2.0),
Chrome and `cwebp`, then run `bun run render:studio`. Pass exhibit IDs to render
a subset, for example `bun run render:studio darwin pattern`. `VORK_BIN` and
`CHROME_BIN` can select local executables. The command uses a temporary local
Vite server to export the playable meshes, materials, textures and poses as glTF.
The Voder is photographed from the audience side and Pattern Playback shows the
exhibit's “Never kill a snake” painting.

The lighting recipe is `tools/vork/lighting.json`. To rebake the live light
probe with Vork and FFmpeg, run these commands from the repository root.

```sh
vork render tools/vork/lighting.json --profile std/path --set samples=1 --set denoise=false --frame-start 0 --frame-end 0 --out '/tmp/voice-light-%06d.exr'
ffmpeg -y -i /tmp/voice-light-000000.exr -frames:v 1 artificial-voice/media/materials/studio.hdr
```

`python3 tools/vork/make-surfaces.py` rebuilds the surface maps with NumPy,
Pillow and curl. Third-party texture credits are in `THIRD_PARTY.md`.

## Publishing this edition

The public tour and both legacy ZIP addresses link to the source archive for tag
`v1.0.0`. For a new edition, update the tag in the two HTML download links and
`worker.js`, create the tag on the release commit, then build and deploy that
same revision with `bun run build` and `bunx wrangler deploy`.
