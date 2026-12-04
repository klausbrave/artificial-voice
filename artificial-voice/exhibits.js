import { earlyById } from "./early-exhibits.js";
export const exhibits = [
  earlyById.darwin,
  {
    id: "resonators",
    chapter: "mechanical",
    date: "1780",
    name: "Kratzenstein’s vowel resonators",
    title: "Five shapes. Five different vowels.",
    description:
      "Choose a resonator. The cavity changes which frequencies ring out. Four historical pipes used reeds and the i pipe used a flue source.",
    instruction:
      "Touch a tube to hear its vowel. Turn the set to compare the shapes.",
    method:
      "The five profiles follow the published resonator diagrams. The sound demonstration uses formant filters to illustrate their acoustic function. Exact historical internal dimensions and sound have not been calibrated.",
    detail:
      "Christian Gottlieb Kratzenstein’s work answered a St Petersburg Academy prize question about the nature of vowels. His specially shaped resonators demonstrated that a vibrating source could acquire different vowel qualities through different cavities.",
    sources: [
      [
        "Acoustical Society history and original diagrams",
        "https://acousticstoday.org/issues/2020AT/SpecialIssue/files/basic-html/page43.html",
      ],
      [
        "Research history and resonator profiles",
        "https://research.spa.aalto.fi/publications/theses/lemmetty_mst/chap2.html",
      ],
    ],
    controls: [
      ["pitch", "Reed pitch", 90, 260, 1, 160],
      ["breath", "Air pressure", 0, 1, 0.01, 0.7],
    ],
  },
  {
    id: "kempelen",
    chapter: "mechanical",
    date: "1791",
    name: "Kempelen’s speaking machine",
    title: "A voice made by hand.",
    description:
      "Play a word, then slow it down. Watch the bellows drive the reed and the mouth and nose turn its vibration into syllables.",
    instruction:
      "Hold the bellows to breathe. Lift the cover, then drag the mouth or nose. Drag the background to turn the machine.",
    method:
      "The exterior follows the Deutsches Museum’s surviving machine, inv. 6596, dated around 1800. The removable cover reveals an explanatory arrangement of the reed and air passages. Sound is calculated from simplified reed excitation, mouth resonances, nasal routing and pressure release. Word presets automate those same controls.",
    detail:
      "Kempelen published his construction in 1791, after years of experiments. A performer coordinated breath, mouth and small valves. The museum’s replica can produce simple words such as “mama”. The attribution of the surviving object to Kempelen himself remains uncertain.",
    sources: [
      [
        "Museum object and photographs",
        "https://www.deutsches-museum.de/en/museum/collections/highlights/speech-apparatus",
      ],
      [
        "Museum research and replica recording",
        "https://artsandculture.google.com/story/2QUB7hLe64FKJA?hl=en",
      ],
      [
        "1791 treatise, translated and annotated",
        "https://www.coli.uni-saarland.de/~trouvain/Kempelen-Web_2017_07_31.pdf",
      ],
    ],
    controls: [
      ["breath", "Breath", 0, 1, 0.01, 0.7],
      ["mouth", "Mouth opening", 0, 1, 0.01, 0.85],
      ["nose", "Nose opening", 0, 1, 0.01, 0],
      ["cavity", "Mouth cavity shaping", 0, 1, 0.01, 0.26],
      ["rattle", "Reed interrupter", 0, 1, 0.01, 0],
    ],
  },
  {
    id: "voder",
    chapter: "electronic",
    date: "1939",
    name: "Bell Labs Voder",
    title: "Play speech like an instrument.",
    description:
      "Ten finger controls shape ten frequency bands. The wrist bar selects buzz or hiss. A foot pedal raises and lowers the voice.",
    instruction:
      "Hold a key, press the wrist bar, or drag the pedal up and down.",
    method:
      "The desk and hood follow the World’s Fair photographs. The accessible keyboard arrangement follows Dudley’s control schematic. Browser filters reproduce the buzz/noise and ten-band method with illustrative frequency settings.",
    detail:
      "Operators trained to coordinate rapid gestures into intelligible speech. Homer Dudley’s Voder put a human performer in charge of the speech parameters. Its related vocoder obtained those parameters by analyzing an incoming voice.",
    sources: [
      [
        "Dudley’s control diagram and demonstration",
        "https://ptolemy.berkeley.edu/eecs20/speech/voder.html",
      ],
      [
        "Original Bell Laboratories article, 1939",
        "https://www.worldradiohistory.com/Archive-Bell-Laboratories-Record/30s/Bell-Laboratories-Record-1939-12.pdf",
      ],
      [
        "NYPL historical photograph reproduced by KQED",
        "https://www.kqed.org/news/11904502/human-or-machine-why-do-we-want-robots-to-sound-like-us",
      ],
    ],
    controls: [["pitch", "Pitch pedal", 80, 300, 1, 140]],
  },
  {
    id: "pattern",
    chapter: "electronic",
    date: "Late 1940s",
    name: "Haskins Pattern Playback",
    title: "Paint something you can hear.",
    description:
      "Paint a strip of sound. As the scanner crosses it, the bright areas let frequencies through. Higher marks make higher tones.",
    instruction:
      "Draw directly on the film to hear it change. The larger canvas below gives you more space.",
    method:
      "The optical bench follows Haskins’ photographs. The editor shows the original 50 harmonic tracks, spaced 120 Hz apart. Additive synthesis calculates the light-selected tones, with a fixed fundamental as in the historical machine.",
    detail:
      "Franklin Cooper and his colleagues turned spectrograms into sound using a lamp, spinning tone wheel and photocell. Painting and editing the patterns let researchers test which acoustic features make a listener hear one speech sound instead of another.",
    sources: [
      [
        "Haskins operating principles and photographs",
        "https://www.haskinslaboratories.org/pp-operating",
      ],
      [
        "Haskins history and sound examples",
        "https://haskinslabs.org/research/features-and-demos/pattern-playback",
      ],
    ],
    controls: [["speed", "Scan speed", 0.5, 2, 0.05, 1]],
  },
  {
    id: "daisy",
    chapter: "digital",
    date: "1961",
    name: "Kelly–Lochbaum vocal tract",
    title: "A computer learns to sing.",
    description:
      "“Daisy Bell” used a mathematical vocal tract. Waves travel through connected tubes and reflect where the tube widths change.",
    instruction:
      "Hold and drag a tube to reshape it. Drag the source to change pitch.",
    method:
      "This is an interactive diagram of the Kelly–Lochbaum method. A new travelling-wave implementation sings the opening words using speech-derived tract shapes. The historic Bell Labs performance and recording are linked below.",
    detail:
      "John Kelly and Carol Lochbaum synthesized the voice and Max Mathews created the accompaniment. The Library of Congress calls the 1961 Bell Labs recording the earliest known computer-synthesized singing. It identifies an IBM 704. Other histories give different machine numbers.",
    sources: [
      [
        "Library of Congress account",
        "https://www.loc.gov/static/programs/national-recording-preservation-board/documents/DaisyBell.pdf",
      ],
      [
        "Listen in the Library of Congress collection",
        "https://www.loc.gov/programs/national-recording-preservation-board/recording-registry/listen-to-registry-titles/",
      ],
      [
        "Travelling-wave synthesis explained by Julius O. Smith",
        "https://www.dsprelated.com/freebooks/pasp/Singing_Kelly_Lochbaum_Vocal_Tract.html",
      ],
      [
        "Oxford explanation and equations",
        "https://www.phon.ox.ac.uk/jcoleman/kelly-lochbaum.htm",
      ],
      [
        "MRI vowel dimensions used in this model — Story (2008)",
        "https://pmc.ncbi.nlm.nih.gov/articles/PMC2377017/",
      ],
    ],
    controls: [
      ["mouth", "Mouth opening", 0, 1, 0.01, 0.7],
      ["pitch", "Pitch", 100, 220, 1, 160],
    ],
  },
  {
    id: "speak",
    chapter: "digital",
    date: "1978",
    name: "Texas Instruments Speak & Spell",
    title: "A voice in 32 kilobytes.",
    description:
      "Press a letter and hear the speech chip reconstruct it. Open the case to find the controller, speech processor and two speech ROMs.",
    instruction:
      "Press GO on the toy, then H, O, U, S, E and Enter. Drag the case to rotate it.",
    method:
      "A reconstruction of the 1978 US model. Its fixed-point LPC renderer follows the TI method and MAME implementation. Speech data was freshly encoded for this exhibit. The original had 32 KiB of speech ROM plus program ROM, and 72 bytes of controller RAM.",
    detail:
      "Engineers recorded a speaker, analyzed each word into pitch, energy and filter coefficients, then stored those tiny recipes. The TMC0281 speech chip reconstructed 8,000 samples each second. Free-text speech on this page is a modern extension using the same final LPC synthesis stage.",
    sources: [
      [
        "TI history and engineer interview",
        "https://www.ti.com/en-us/about-ti/behind-chip/articles/uncovering-the-legacy-of-DSP-technology-how-a-childrens-toy-sparked-the-edge-AI-revolution",
      ],
      [
        "Richard Wiggins interview",
        "https://www.vintagecomputing.com/index.php/archives/528/vcg-interview-richard-wiggins-talks-speak-spell",
      ],
      [
        "MAME hardware inventory",
        "https://github.com/mamedev/mame/blob/master/src/mame/ti/snspell.cpp",
      ],
      [
        "MAME speech-chip source",
        "https://github.com/mamedev/mame/blob/master/src/devices/sound/tms5110.cpp",
      ],
    ],
    controls: [],
  },
  {
    id: "formant",
    chapter: "digital",
    date: "1980s onward",
    name: "Text-to-speech and synthetic singers",
    title: "A voice becomes someone’s voice.",
    description:
      "Type a sentence and hear a rule-based synthesizer. Change the pitch and resonance. These controls helped turn speech synthesis into communication aids and musical instruments.",
    instruction:
      "Drag F1, F2 or F3 to tune an individual resonance. Hold a resonator to hear it.",
    method:
      "The three resonators are a diagram of formant synthesis. Text playback uses the open-source eSpeak/meSpeak engine. This demonstrates the method behind a family of speech systems. Hawking’s historic voice used Speech Plus CallText hardware based on Dennis Klatt’s work.",
    detail:
      "A synthetic voice can become part of a person’s identity. Musical systems later gave composers direct control of notes and lyrics. Early Vocaloid joined and transformed recorded voice material. WaveNet introduced learned waveform generation in 2016.",
    sources: [
      [
        "Science Museum on Hawking’s actual equipment",
        "https://journal.sciencemuseum.ac.uk/article/theory-and-every-thing-acquiring-the-office-of-professor-stephen-hawking-as-a-resource-for-history-and-museology/",
      ],
      [
        "Yamaha engineers explain Vocaloid, with demos",
        "https://www.vocaloid.com/en/creator/meets_04/",
      ],
      ["Original WaveNet paper", "https://arxiv.org/abs/1609.03499"],
      [
        "WaveNet audio comparisons",
        "https://deepmind.google/blog/wavenet-a-generative-model-for-raw-audio/",
      ],
      ["eSpeak source", "https://github.com/espeak-ng/espeak-ng"],
      ["meSpeak source and documentation", "https://www.masswerk.at/mespeak/"],
    ],
    controls: [
      ["pitch", "Pitch", 80, 320, 1, 160],
      ["mouth", "Resonance", 0, 1, 0.01, 0.7],
    ],
  },
];
