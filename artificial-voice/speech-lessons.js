import { earlyLessons, makeEarlyScore, earlyFrame } from "./early-lessons.js";
import controls from "./data/historical-controls.json" with { type: "json" };
import { VOWELS, VoiceSynthesis } from "./synthesis.js";

const vowelNames = ["ah", "eh", "ee", "oh", "oo"];
export const speechLessons = {
  ...earlyLessons,
  resonators: {
    title: "Take the Academy’s challenge",
    intro:
      "Play all five vowels, then touch the resonators to reproduce them yourself.",
    limitation:
      "The shapes follow historical diagrams. This sound model illustrates their resonances. It includes a separate flue-like excitation for i.",
    recipes: [{ label: "Play a · e · i · o · u" }],
  },
  voder: {
    title: "Answer with “She saw me”",
    intro:
      "Choose what to emphasize. Watch the finger keys, wrist bar and pitch pedal follow the answer.",
    limitation:
      "Reconstructed ten-band controls measured from the preserved demonstration. The original operator supplied the movements by hand.",
    recipes: [
      {
        label: "Flat delivery",
        key: "voder-flat",
        words: [0, 0.63, 1.67],
        question:
          "First, the machine delivers the three words without expressive emphasis.",
      },
      {
        label: "SHE saw me",
        key: "voder-she",
        words: [0, 0.52, 1],
        question: "Who saw you? The answer emphasizes the person.",
      },
      {
        label: "She SAW me",
        key: "voder-saw",
        words: [0, 0.52, 1.12],
        question:
          "Did she see you or hear you? The answer emphasizes the action.",
      },
      {
        label: "She saw ME",
        key: "voder-me",
        words: [0, 0.41, 0.81],
        question: "Whom did she see? The answer emphasizes the object.",
      },
    ],
  },
  pattern: {
    title: "Move one band. Hear a new consonant.",
    intro:
      "Drag the handle on the painting to change the second-formant onset. The lower band and the vowel stay fixed.",
    limitation:
      "A reconstruction of Haskins’ thirteen-step experiment. The linked archive contains its original paintings and recordings.",
    recipes: [
      { label: "bae", step: -6 },
      { label: "dae", step: 0 },
      { label: "gae", step: 6 },
      { label: "Never kill a snake", key: "never-kill" },
    ],
  },
  daisy: {
    title: "Sing the opening of “Daisy Bell”",
    intro:
      "Hear the words and melody, then inspect a syllable. The tube areas and the voice source follow the same score.",
    limitation:
      "A new waveguide performance of the historical song. Speech-derived tube areas provide the consonants and vowels. The original 1961 recording is linked under Original.",
    recipes: [
      { label: "Daisy, Daisy…" },
      { label: "Speak the same words", spoken: true },
    ],
  },
};

function defaults(mode) {
  return {
    mode,
    pitch: 155,
    breath: 0.8,
    mouth: 0.7,
    nose: 0,
    vowel: "ah",
    melody: false,
    noise: false,
    bands: Array(10).fill(0),
    tubeWidths: Array(24).fill(1),
    areaProfile: null,
    resonances: VOWELS.ah,
    patternLoop: false,
    speed: 1,
  };
}
function cue(label, start, duration, parameters, cause) {
  return { label, start, duration, parameters, cause };
}
function sampledFrame(data, time) {
  const position = Math.max(0, Math.min(data.frames.length - 1, time / 0.005));
  const left = Math.floor(position),
    blend = position - left;
  const a = data.frames[left],
    b = data.frames[Math.min(left + 1, data.frames.length - 1)];
  return {
    pitch: a.pitch + (b.pitch - a.pitch) * blend,
    noise: a.noise,
    bands: a.bands.map((value, i) => value + (b.bands[i] - value) * blend),
    left,
    blend,
  };
}

export function makeContinuumScore(step = 0) {
  step = Math.max(-6, Math.min(6, Math.round(step)));
  const duration = 0.5,
    onset = 1680 + step * 100,
    columns = 100;
  const pattern = Array.from({ length: columns }, (_, column) => {
    const time = ((column + 0.5) / columns) * duration;
    const transition = Math.min(1, time / 0.065);
    const f1 = 240 + (840 - 240) * transition;
    const f2 = onset + (1680 - onset) * transition;
    const envelope = Math.min(1, time / 0.008, (duration - time) / 0.025);
    return Array.from({ length: 50 }, (_, row) => {
      const f = (50 - row) * 120;
      return (
        envelope *
        (0.24 * Math.exp(-(((f - f1) / 80) ** 2)) +
          0.8 * Math.exp(-(((f - f2) / 80) ** 2)))
      );
    });
  });
  return {
    mode: "pattern",
    kind: "continuum",
    step,
    onset,
    duration,
    pattern,
    label: step < -2 ? "bae" : step > 2 ? "gae" : "dae",
    cues: [
      cue(
        "consonant",
        0,
        0.065,
        {},
        `The upper band starts at ${onset} Hz and moves to 1680 Hz. That transition changes which consonant you hear.`,
      ),
      cue(
        "ae",
        0.065,
        0.435,
        {},
        "Both frequency bands now stay fixed. The vowel is identical across the thirteen examples.",
      ),
    ],
  };
}

// The public-domain chorus, transposed to a practical range for this model.
const song = [
  ["Dai", "day", 67, 0.9],
  ["sy", "zee", 64, 0.9],
  ["Dai", "day", 60, 0.9],
  ["sy", "zee", 55, 0.9],
  ["give", "give", 57, 0.3],
  ["me", "me", 59, 0.3],
  ["your", "your", 60, 0.3],
  ["an", "an", 57, 0.6],
  ["swer", "sir", 60, 0.3],
  ["do", "doo", 55, 1.2],
];
export function makeLessonScore(mode, index = 0) {
  if (earlyLessons[mode]) return makeEarlyScore(mode, index);
  const recipe = speechLessons[mode].recipes[index];
  if (mode === "resonators") {
    const cues = vowelNames.map((vowel, i) =>
      cue(
        vowel,
        i * 0.75,
        0.75,
        { vowel, resonances: VOWELS[vowel] },
        vowel === "ee"
          ? "The historical i pipe used a flue source. Its resonator emphasizes the ee vowel."
          : "Air drives a reed. This cavity emphasizes the resonances of " +
              vowel +
              ".",
      ),
    );
    return { mode, kind: "vowels", duration: 3.75, label: recipe.label, cues };
  }
  if (mode === "pattern" && recipe.step !== undefined)
    return makeContinuumScore(recipe.step);
  if (mode === "daisy") {
    if (recipe.spoken)
      return {
        mode,
        kind: "spoken-tract",
        duration: controls.daisy.duration,
        label: recipe.label,
        data: controls.daisy,
        cues: [
          cue(
            "Daisy, Daisy, give me your answer do",
            0,
            controls.daisy.duration,
            {},
            "The same tract gestures run at speaking speed. The source follows the reference pitch.",
          ),
        ],
      };
    let start = 0;
    const cues = song.map(([label, syllable, note, duration]) => {
      const part = cue(
        label,
        start,
        duration,
        {},
        `The tract shapes “${label}” while the source holds ${Math.round(440 * 2 ** ((note - 69) / 12))} Hz. Change the tube widths to explore its resonance.`,
      );
      Object.assign(part, { sourceKey: "daisy-" + syllable, note });
      start += duration;
      return part;
    });
    return {
      mode,
      kind: "song",
      duration: start,
      label: recipe.label,
      cues,
      data: controls.daisy,
    };
  }
  const data = controls[recipe.key];
  const cues =
    mode === "voder"
      ? ["She", "saw", "me"].map((word, i) =>
          cue(
            word,
            recipe.words[i],
            (recipe.words[i + 1] ?? data.duration) - recipe.words[i],
            {},
            recipe.question,
          ),
        )
      : [
          cue(
            "Never kill a snake",
            0,
            data.duration,
            {},
            "The scanner reads the painted spectrum of the historical demonstration sentence. Erase a band and replay to hear its contribution.",
          ),
        ];
  return {
    mode,
    kind: "recorded-controls",
    duration: data.duration,
    label: recipe.label,
    cues,
    data,
    pattern:
      mode === "pattern"
        ? data.pattern.map((column) => [...column])
        : undefined,
  };
}

export function lessonFrame(score, time) {
  if (score.kind === "early") return earlyFrame(score, time);
  let index = score.cues.findIndex((c) => time < c.start + c.duration);
  if (index < 0) index = score.cues.length - 1;
  const active = score.cues[index],
    parameters = defaults(score.mode);
  if (score.kind === "vowels") Object.assign(parameters, active.parameters);
  if (score.data) {
    let sourceTime = time;
    const sourceData =
      score.kind === "song" ? controls[active.sourceKey] : score.data;
    if (score.kind === "song") {
      const local = Math.max(0, time - active.start);
      // Retain consonant onsets and releases while extending the vowel body.
      const attack = Math.min(0.13, active.duration * 0.25);
      const release = Math.min(0.09, active.duration * 0.2);
      const sourceEnd = Math.max(attack, sourceData.duration - 0.04);
      if (local < attack) sourceTime = local;
      else if (local > active.duration - release)
        sourceTime = sourceEnd - (active.duration - local);
      else
        sourceTime =
          attack +
          ((sourceEnd - attack - release) * (local - attack)) /
            (active.duration - attack - release);
    }
    const frame = sampledFrame(sourceData, sourceTime);
    Object.assign(parameters, frame, {
      breath: time >= score.duration ? 0 : 1,
    });
    if (sourceData.areas) {
      const a = sourceData.areas[frame.left],
        b =
          sourceData.areas[
            Math.min(frame.left + 1, sourceData.areas.length - 1)
          ];
      parameters.areaProfile = a.map(
        (value, i) => value + (b[i] - value) * frame.blend,
      );
      parameters.breath = Math.pow(sourceData.levels[frame.left], 0.6) * 0.8;
      if (time >= score.duration) parameters.breath = 0;
    }
    if (score.kind === "song")
      parameters.pitch = 440 * 2 ** ((active.note - 69) / 12);
  }
  if (score.pattern)
    Object.assign(parameters, {
      pattern: score.pattern,
      patternDuration: score.duration,
      patternLoop: false,
      breath: 1,
    });
  return { cue: active, index, parameters };
}
export function renderLesson(score, speed = 1, rate = 24000) {
  const voice = new VoiceSynthesis(rate),
    pcm = new Float32Array(Math.ceil((score.duration / speed) * rate));
  const step = Math.max(1, Math.round(rate / 500));
  for (let i = 0; i < pcm.length; i++) {
    if (i % step === 0) {
      const p = lessonFrame(score, (i / rate) * speed).parameters;
      if (score.pattern) p.patternDuration = score.duration / speed;
      voice.set(p);
    }
    pcm[i] = voice.sample();
  }
  return pcm;
}
