# Third-party material

- Three.js and Vite are MIT licensed. Their npm packages include the licences.
- GSAP is optional video tooling under the GreenSock standard licence.
  https://gsap.com/standard-license/
- MAME's TMS5110 arithmetic and tables are BSD-3-Clause. The retained notice is
  `speak-spell/vendor/mame-LICENSE`.
- Python Wizard is MIT licensed. Its source and notice are in
  `speak-spell/vendor/pywizard` and `speak-spell/vendor/python-wizard-LICENSE`.
- meSpeak 2.0.7 and eSpeak/speak.js are GPL-3.0. Unminified source, voices and the
  underlying source archive are in `speak-spell/static/mespeak`.
- Instrument Serif, DM Sans and IBM Plex Mono use the SIL Open Font License.
  Notices are in `speak-spell/fonts` and `speak-spell/vendor/README.md`.
- Guide narration uses [Piper LJ Speech high](https://huggingface.co/rhasspy/piper-voices/blob/0e65c26a78e9a841beb05f417d0240aca74d38cb/en/en_US/ljspeech/high/MODEL_CARD), trained on the [public-domain LJ Speech recordings](https://keithito.com/LJ-Speech-Dataset/). The model is downloaded separately when rebuilding the audio. Newly encoded speech examples are documented
  in `speak-spell/vendor/README.md`.
- Historical photographs and archival recordings remain at their source
  institutions. Exhibit links identify each source. The WaveNet sample streams
  from the URL in DeepMind's original research announcement.

## Speech lesson measurements

The Kelly–Lochbaum lesson resamples numerical vowel-area measurements from Brad H. Story (2008), Table I, https://pmc.ncbi.nlm.nih.gov/articles/PMC2377017/. The browser uses a common tract length and simplified losses. The published anatomical measurements are attributed in the exhibit.

The historical lesson controls in `artificial-voice/data/historical-controls.json` contain derived pitch, source selection, band gains and spectral amplitudes. Playback synthesizes new audio through each device model.

- Voder controls follow four short portions of the preserved 1939 demonstration. The source is the [recording excerpt preserved by Mark Liberman](https://languagelog.ldc.upenn.edu/myl/ATC_VoicesX1.wav), with [context and transcription](https://languagelog.ldc.upenn.edu/nll/?p=44036). Crop intervals in seconds are 17.45–20.15 for flat delivery, 28.12–29.75 for SHE, 31.25–32.80 for ME, and 35.42–37.20 for SAW.
- The Haskins sentence controls follow the [archive demonstration of Never kill a snake](https://www.haskinslaboratories.org/pp-neverkill). The thirteen-step consonant reconstruction follows the [published experiment](https://www.haskinslaboratories.org/pp-bdg-continuum), with newly calculated spectral bands.
- Daisy Bell tube controls were derived from eSpeak NG en-us guides reading the public-domain words and the separate syllables day, zee, give, me, your, an, sir and doo. They are new reconstruction data. The original Kelly–Lochbaum program and original tract-control data are not included.

`tools/build-historical-controls.py` reproduces the analysis from mono 24 kHz reference WAVs named in its docstring. Original recordings remain external historical references. The generated narrative guide uses Piper LJ Speech high. Its modern formant demonstration uses eSpeak NG.


## Exhibit reconstructions

Darwin’s speaking mouth follows his account in *The Temple of Nature* (1803), Additional Notes XV. The model’s layout and synthesized sound are interpretations of his written description. [Darwin’s account](https://www.gutenberg.org/cache/epub/26861/pg26861-images.html).

The earlier gallery used Heron’s *Pneumatics* (Greenwood and Woodcroft, 1851), Cincinnati Art Museum object 1947.403, Met object 1979.206.1545, and a photograph of Memnon by GT1976. The photograph was credited under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Original photograph](https://commons.wikimedia.org/wiki/File:2005-03-30_Urlaub_Aegypten_(134).jpg).

The exhibit models use two CC0 surface scans from Poly Haven. Jenelle van
Heerden made [Natural Walnut Veneer](https://polyhaven.com/a/natural_walnut_veneer)
and Rob Tuytel made [Brown Leather](https://polyhaven.com/a/brown_leather).
The distributed color, normal and roughness maps are resized WebP derivatives.
The walnut has a warm stain and the leather albedo is lightened. The studio
lighting, bronze patina, stone, molded plastic and exhibit geometry are authored
for this reconstruction. [Poly Haven asset license](https://polyhaven.com/license).
