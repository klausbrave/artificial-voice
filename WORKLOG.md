# Artificial Voice work log

The main gallery opens with Erasmus Darwin and visits eight playable exhibits. Five earlier sound-making devices are preserved in this checkout as a working local archive. Their models, controls, lessons, references and narration belong to the project. [Historical research](docs/synthetic-voice-history.md) · [Open the archive](artificial-voice/archive/README.md)

## 9 November 2026 · The Speak & Spell laboratory

The first exhibit was a standalone reconstruction of the 1978 US Speak & Spell, developed alongside the CHIMERA vocal synthesizer. Children’s spelling prompts gave the project a way to follow speech from a button press to a sound. A visitor can open the toy, select a chip, compare a reference recording with its reconstruction, inspect LPC frames and step through the filter and logic demonstrations. The complete lab and its third-party notices travelled with the exhibit into this repository. [Laboratory build notes](speak-spell/BUILD.md) · [Speech data and credits](speak-spell/vendor/README.md)

An early listening test exposed a specific encoder error. In the spoken letter C, the initial *s* needs noise and the following *ee* needs periodic excitation. Measuring periodicity on the original waveform kept the sustained vowel voiced. Regression tests also cover keys pressed while a prompt is playing and narration that resumes at the same place after a sound example. [Encoder](speak-spell/encode-lpc.js) · [Speech tests](tests/speak-spell-lpc.test.js) · [Playback tests](tests/speak-spell-audio.test.js) · [Story tests](tests/speak-spell-story.test.js)

Three standalone film exports survive from this stage. Each captures the lab at 1920 × 1080 with its device audio and guide narration. The first runs 88.3 seconds, the second 89.5 seconds and the third 89.9 seconds. [First cut](docs/media/archive/speak-spell-explainer.mp4) · [Second cut](docs/media/archive/speak-spell-explainer-v2.mp4) · [Third cut](docs/media/archive/speak-spell-explainer-v3.mp4)

## 9 November 2026 · Seven instruments become a gallery

The first independent site put Kempelen, Kratzenstein, Voder, Pattern Playback, “Daisy Bell”, Speak & Spell and modern voices on one page. A roughly 150-second score drove both narration and on-screen demonstrations. Chapter links then gained the ability to seek within the current playback session. 

The next pass moved controls onto the 3D objects. Visitors could squeeze bellows, use the Voder keys and wrist bar, paint the optical belt and change the width of a vocal-tract section. Archival photographs, operator actions and power sources sat alongside the objects. The standalone lab became available inside the Speak & Spell chapter. 

## 9 November 2026 · Thirteen exhibits and an executable speech chip

The sistrum, bullroarer, hydraulis, Memnon and Heron’s birds joined the gallery, followed by Darwin’s speaking mouth. The resulting thirteen-exhibit tour had 50 cues and ran about 4 minutes 51 seconds. New lessons tied gestures to sound. Voder stress patterns and a Haskins sentence used measurements from historical demonstrations. The sung “Daisy” used new guide recordings and a computational vocal tract. [Acoustic measurements and provenance](THIRD_PARTY.md#speech-lesson-measurements) · [Preserved cue sheet](artificial-voice/archive/story.json)

The first Renode workbench ran the TI-style LPC peripheral from Monitor commands. It packed 74 newly encoded phrases into a 32 KiB image. The validation compared the C# output with the browser renderer across 582,600 PCM samples. The saved HOUSE trace lets a visitor step through the command pins, serial bits, filter and waveform. This comparison establishes agreement between the two implementations. Comparing either one with original silicon requires independent hardware measurements. [Bench validation](renode/verify-bench.mjs) · [Recorded trace](renode/viewer/trace.json) · [Workbench guide](renode/README.md)

## 10 November 2026 · Darwin opens the current tour

The main film and gallery were edited to start at the first articulated mouth in this selection. The current score has eight exhibits and 17 cues over approximately 99 seconds. A pressure-driven animation shows air moving through the instruments. Vork studio portraits use geometry exported from the interactive 3D models. The earlier contact sheet preserves all thirteen subjects together. [Current film](docs/media/artificial-voice.mp4) · [Airflow film](docs/media/airflow-in-motion.mp4) · [Thirteen-exhibit studio sheet](docs/media/archive/studio-sheet-before-darwin-cut.jpg)

The full-board workbench added a TMS0270-family controller, two separately addressed serial speech ROM banks, key contacts and display wiring. In the official Renode UI the **Follow HOUSE** action connects the 3D packages to live machine state. Its controller runs a project diagnostic and programmable logic tables. The board check exercises both ROM banks, observes keyboard returns and compares all 6,200 HOUSE samples. The analog supply, oscillator timing and speaker mechanics still have scope limits documented with the model. [Board wiring](renode/hardware/speak-spell.repl) · [Board check](renode/hardware/verify-board.py) · [Open the 3D workbench](renode/README.md#explore-the-1978-speak--spell-in-3d)

The five earlier exhibits now live on the main branch behind a development-only preview. The preview restores the thirteen-exhibit running order with its original timing and updated narration. The public tour and its film use their own eight-exhibit cue sheet. For any restoration or new work on early instruments, start with the [archive inventory and launch instructions](artificial-voice/archive/README.md).

All five archived 3D models and sound demonstrations were exercised in Chrome. The production preview showed eight chapters even when opened with the archive query. The 45-test suite passed, the sistrum rendered through Vork in a separate copy, and both Renode checks reproduced their expected samples.

## Public audio edition

The gallery, archive and Speak & Spell lab use Piper LJ Speech narration. The release regenerates the toy vocabulary and reference audio with eSpeak NG. The public films use replacement audio. The Renode bench reproduced all 530,400 samples of the new vocabulary, including 5,400 for HOUSE.
