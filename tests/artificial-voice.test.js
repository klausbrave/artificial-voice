import { test, expect } from "bun:test";
import {
  VoiceSynthesis,
  renderVoice,
  makePattern,
} from "../artificial-voice/synthesis.js";
const energy = (pcm) =>
  pcm.reduce((sum, value) => sum + value * value, 0) / pcm.length;
test("every synthesis method stays finite and produces sound", () => {
  for (const mode of [
    "kempelen",
    "resonators",
    "voder",
    "pattern",
    "daisy",
    "formant",
  ]) {
    const pcm = renderVoice({ mode }, 0.5);
    expect([...pcm].every(Number.isFinite)).toBe(true);
    expect(energy(pcm)).toBeGreaterThan(0.000001);
    expect(Math.max(...pcm.map(Math.abs))).toBeLessThan(1);
  }
});
test("closed bellows are silent and pressure changes amplitude", () => {
  expect(energy(renderVoice({ breath: 0 }, 0.2))).toBe(0);
  expect(energy(renderVoice({ breath: 1 }, 0.2))).toBeGreaterThan(
    energy(renderVoice({ breath: 0.2 }, 0.2)) * 20,
  );
});
test("mouth and nasal controls change the computed waveform", () => {
  const base = renderVoice({ mouth: 0.2, nose: 0 }, 0.2);
  expect(renderVoice({ mouth: 0.9, nose: 0 }, 0.2)).not.toEqual(base);
  expect(renderVoice({ mouth: 0.2, nose: 1 }, 0.2)).not.toEqual(base);
});
test("a blank optical belt is silent and its 50 tracks respond to paint", () => {
  const blank = Array.from({ length: 24 }, () => Array(50).fill(0));
  expect(energy(renderVoice({ mode: "pattern", pattern: blank }, 0.2))).toBe(0);
  blank.forEach((column) => (column[49] = 1));
  expect(
    energy(renderVoice({ mode: "pattern", pattern: blank }, 0.2)),
  ).toBeGreaterThan(0.00001);
  expect(makePattern()[0].length).toBe(50);
});
test("tube model remains stable through extreme changes", () => {
  const voice = new VoiceSynthesis(48000);
  voice.set({ mode: "daisy" });
  for (const vowel of ["ah", "ee", "oo"])
    for (const mouth of [0, 1]) {
      voice.set({ vowel, mouth });
      for (let i = 0; i < 6000; i++)
        expect(Number.isFinite(voice.sample())).toBe(true);
    }
});
test("repeated offline renders are deterministic", () => {
  expect(renderVoice({ mode: "voder", noise: true }, 0.1)).toEqual(
    renderVoice({ mode: "voder", noise: true }, 0.1),
  );
});

test("individual formant gestures change the synthesized sound", () => {
  const base = [730, 1090, 2440];
  const reference = renderVoice({ mode: "formant", formants: base }, 0.1);
  for (let i = 0; i < 3; i++) {
    const values = [...base];
    values[i] *= 1.25;
    const changed = renderVoice({ mode: "formant", formants: values }, 0.1);
    expect(changed).not.toEqual(reference);
    expect([...changed].every(Number.isFinite)).toBe(true);
  }
});

test("dragging one tube changes its section and the resulting voice", async () => {
  const { tractAreas } = await import("../artificial-voice/synthesis.js");
  const parameters = {
    mode: "daisy",
    mouth: 0.7,
    vowel: "ah",
    tubeWidths: Array(24).fill(1),
  };
  const before = tractAreas(parameters);
  const voice = renderVoice(parameters, 0.1);
  parameters.tubeWidths[12] = 1.6;
  const after = tractAreas(parameters);
  expect(after[12]).toBeGreaterThan(before[12]);
  expect(after[11]).toBe(before[11]);
  expect(after[13]).toBe(before[13]);
  expect(renderVoice(parameters, 0.1)).not.toEqual(voice);
});

test("Kempelen closes the oral outlet and routes voiced sound through the nose", () => {
  const closed = renderVoice(
    { mode: "kempelen", mouth: 0, nose: 0, breath: 0.8 },
    0.2,
  );
  const nasal = renderVoice(
    { mode: "kempelen", mouth: 0, nose: 1, breath: 0.8 },
    0.2,
  );
  expect(energy(closed)).toBe(0);
  expect(energy(nasal)).toBeGreaterThan(0.0001);
});

test("Kempelen pressure release depends on the preceding closure", () => {
  const voice = new VoiceSynthesis(24000);
  voice.set({ mode: "kempelen", mouth: 0, nose: 0, breath: 0.8 });
  for (let i = 0; i < 4800; i++) voice.sample();
  expect(voice.pressure).toBeGreaterThan(0.75);
  voice.set({ mouth: 0.85 });
  voice.sample();
  expect(voice.releaseNoise).toBeGreaterThan(1);
  for (let i = 0; i < 4800; i++)
    expect(Number.isFinite(voice.sample())).toBe(true);
  expect(voice.releaseNoise).toBeLessThan(0.001);
});

test("mechanical word scores expose the gestures that generate every sound", async () => {
  const { compileKempelen, kempelenFrame, renderKempelen } =
    await import("../artificial-voice/kempelen-score.js");
  for (const word of ["mama", "papa", "oma", "mappa", "omar", "MAMA, PAPA!"]) {
    const score = compileKempelen(word);
    for (const cue of score.cues) {
      const frame = kempelenFrame(score, cue.start + cue.duration * 0.9);
      if (cue.symbol === "m") {
        expect(frame.parameters.mouth).toBe(0);
        expect(frame.parameters.nose).toBe(1);
      }
      if (cue.symbol === "p · close") {
        expect(frame.parameters.mouth).toBe(0);
        expect(frame.parameters.nose).toBe(0);
      }
    }
    const pcm = renderKempelen(score);
    expect(energy(pcm)).toBeGreaterThan(0.00001);
    expect([...pcm].every(Number.isFinite)).toBe(true);
    expect(renderKempelen(score, 0.45).length).toBeGreaterThan(pcm.length * 2);
  }
  expect(() => compileKempelen("xyz")).toThrow("Unavailable letters");
});

test("every guided speech lesson renders and exposes its changing mechanism", async () => {
  const { speechLessons, makeLessonScore, lessonFrame, renderLesson } =
    await import("../artificial-voice/speech-lessons.js");
  for (const [mode, lesson] of Object.entries(speechLessons)) {
    for (let index = 0; index < lesson.recipes.length; index++) {
      const score = makeLessonScore(mode, index);
      const pcm = renderLesson(score);
      expect([...pcm].every(Number.isFinite)).toBe(true);
      expect(energy(pcm)).toBeGreaterThan(0.000001);
      expect(Math.max(...pcm.map(Math.abs))).toBeLessThan(1);
      const first = lessonFrame(score, score.duration * 0.2).parameters;
      const second = lessonFrame(score, score.duration * 0.7).parameters;
      if (mode === "voder") expect(first.bands).not.toEqual(second.bands);
      if (mode === "daisy")
        expect(first.areaProfile).not.toEqual(second.areaProfile);
    }
  }
});

test("editing the Haskins score changes its sound and erasing it produces silence", async () => {
  const { makeLessonScore, renderLesson } =
    await import("../artificial-voice/speech-lessons.js");
  const score = makeLessonScore("pattern");
  const original = renderLesson(score);
  score.pattern.forEach((column) => column.fill(0));
  expect(energy(renderLesson(score))).toBe(0);
  score.pattern.forEach((column) => {
    column[40] = 1;
  });
  const changed = renderLesson(score);
  expect(energy(changed)).toBeGreaterThan(0.00001);
  expect(changed).not.toEqual(original);
});

test("fine-resolution optical paintings play columns beyond the original 24", () => {
  const pattern = Array.from({ length: 100 }, () => Array(50).fill(0));
  pattern[85][45] = 1;
  const pcm = renderVoice(
    { mode: "pattern", pattern, patternDuration: 1, patternLoop: false },
    1,
  );
  expect(energy(pcm.slice(0, 18000))).toBe(0);
  expect(energy(pcm.slice(20000, 21500))).toBeGreaterThan(0.00001);
});

test("Haskins continuum changes the onset and preserves the final vowel", async () => {
  const { makeContinuumScore } =
    await import("../artificial-voice/speech-lessons.js");
  const middle = makeContinuumScore(0);
  for (let step = -6; step <= 6; step++) {
    const score = makeContinuumScore(step);
    expect(score.onset).toBe(1680 + step * 100);
    expect(score.pattern.slice(14)).toEqual(middle.pattern.slice(14));
    if (step !== 0) expect(score.pattern[0]).not.toEqual(middle.pattern[0]);
  }
});

test("separate mechanical sounds insert silent gaps between gestures", async () => {
  const { compileKempelen } =
    await import("../artificial-voice/kempelen-score.js");
  const joined = compileKempelen("papa");
  const separate = compileKempelen("papa", { separate: true });
  expect(separate.duration).toBeGreaterThan(joined.duration);
  expect(separate.cues.filter((cue) => cue.symbol === "gap").length).toBe(3);
  expect(
    separate.cues
      .filter((cue) => cue.symbol === "gap")
      .every((cue) => cue.parameters.breath === 0),
  ).toBe(true);
});

test("chapter ranges preserve complete cues and historical scores share the renderer", async () => {
  const { chapterRange, scoreForCue, renderCueScore } =
    await import("../artificial-voice/story-sequence.js");
  const data = {
    duration: 12,
    cues: [
      { exhibit: "a", start: 0, duration: 3 },
      { exhibit: "a", start: 3, duration: 2 },
      { exhibit: "b", start: 5, duration: 7 },
    ],
  };
  expect(chapterRange(data, "a")).toEqual({ start: 0, end: 5 });
  expect(chapterRange(data, "b")).toEqual({ start: 5, end: 12 });
  const cue = { exhibit: "kempelen", sound: { kempelen: "mama" } };
  const score = scoreForCue(cue);
  expect(renderCueScore(cue, score).length).toBe(
    Math.ceil(score.duration * 24000),
  );
});

test("the tour stops narration for an instrument demonstration in every exhibit", async () => {
  const { default: story } =
    await import("../artificial-voice/media/story.json");
  const { exhibits } = await import("../artificial-voice/exhibits.js");
  for (const exhibit of exhibits) {
    const cues = story.cues.filter((cue) => cue.exhibit === exhibit.id);
    expect(cues.some((cue) => cue.text)).toBe(true);
    expect(cues.some((cue) => cue.sound && !cue.text)).toBe(true);
  }
  for (let i = 0; i < story.cues.length; i++) {
    const cue = story.cues[i];
    expect(Boolean(cue.sound) !== Boolean(cue.text)).toBe(true);
    expect(cue.duration).toBeGreaterThan(0);
    if (i > 0)
      expect(
        Math.abs(
          cue.start - story.cues[i - 1].start - story.cues[i - 1].duration,
        ),
      ).toBeLessThan(0.001);
  }
});

test("a doubled stop holds one closure before releasing", async () => {
  const { compileKempelen } =
    await import("../artificial-voice/kempelen-score.js");
  const score = compileKempelen("mappa");
  expect(score.cues.filter((cue) => cue.symbol === "p · release")).toHaveLength(
    1,
  );
  const single = compileKempelen("mapa").cues.find(
    (cue) => cue.symbol === "p · close",
  );
  expect(score.cues.find((cue) => cue.symbol === "p · close").duration).toBe(
    single.duration * 2,
  );
});

test("the tour follows the eight playable devices from Darwin onward", async () => {
  const { exhibits } = await import("../artificial-voice/exhibits.js");
  const { chapterRange, scoreForCue, renderCueScore, frameForCue } =
    await import("../artificial-voice/story-sequence.js");
  const { default: story } =
    await import("../artificial-voice/media/story.json");
  const ids = ["darwin", "resonators", "kempelen", "voder", "pattern", "daisy", "speak", "formant"];
  expect(exhibits.map(({ id }) => id)).toEqual(ids);
  expect([...new Set(story.cues.map(({ exhibit }) => exhibit))]).toEqual(ids);
  expect(story.cues[0].start).toBe(0);
  expect(story.cues.filter(cue => cue.text).every(cue => cue.duration > 1)).toBe(true);
  expect(chapterRange(story, "resonators").end).toBeCloseTo(
    chapterRange(story, "kempelen").start,
  );
  const demonstration = story.cues.find((cue) => cue.sound?.kempelen === "papa");
  expect(demonstration.exhibit).toBe("kempelen");
  const score = scoreForCue(demonstration);
  const stop = score.cues.find((cue) => cue.symbol === "p · close");
  const closure = frameForCue(demonstration, score, stop.start + stop.duration * .8);
  expect(closure.parameters.nose).toBe(0);
  expect(closure.parameters.mouth).toBe(0);
  expect(
    renderCueScore(demonstration, score).some(
      (sample) => Math.abs(sample) > 0.01,
    ),
  ).toBe(true);
});

test("the archived tour keeps all five playable precursors and their narration", async () => {
  const { precursorExhibits } = await import("../artificial-voice/archive/exhibits.js");
  const { exhibits } = await import("../artificial-voice/exhibits.js");
  const { default: archive } = await import("../artificial-voice/archive/story.json");
  const { default: publicStory } = await import("../artificial-voice/media/story.json");
  const ids = precursorExhibits.map(({ id }) => id);
  expect(ids).toEqual(["sistrum", "bullroarer", "hydraulis", "memnon", "heron"]);
  expect([...new Set(archive.cues.map(({ exhibit }) => exhibit))]).toEqual([
    ...ids, ...exhibits.map(({ id }) => id),
  ]);
  expect(publicStory.cues.some(({ exhibit }) => ids.includes(exhibit))).toBe(false);
  for (const id of ids) {
    expect(archive.cues.some((cue) => cue.exhibit === id && cue.text)).toBe(true);
  }
});

test("every early exhibit has a finite audible score and a matching tour demonstration", async () => {
  const { earlyIds } = await import("../artificial-voice/early-exhibits.js");
  const { makeLessonScore, renderLesson, lessonFrame } =
    await import("../artificial-voice/speech-lessons.js");
  const { default: story } =
    await import("../artificial-voice/media/story.json");
  const { default: archive } = await import("../artificial-voice/archive/story.json");
  for (const id of earlyIds) {
    const score = makeLessonScore(id);
    const pcm = renderLesson(score);
    expect(pcm.every(Number.isFinite)).toBe(true);
    expect(energy(pcm)).toBeGreaterThan(0.00001);
    expect(pcm.every((sample) => Math.abs(sample) < 1)).toBe(true);
    expect(archive.cues.some((c) => c.exhibit === id && c.sound?.lesson)).toBe(
      true,
    );
  }
  const darwin = makeLessonScore("darwin");
  expect(story.cues.some((c) => c.exhibit === "darwin" && c.sound?.lesson)).toBe(true);
  const nasal = darwin.cues.find((c) => c.label === "m");
  expect(
    lessonFrame(darwin, nasal.start + nasal.duration * 0.8).parameters.nose,
  ).toBe(1);
  expect(energy(renderVoice({ mode: "heron", breath: 0 }, 0.3))).toBe(0);
  expect(renderVoice({ mode: "heron", immersion: 1 }, 0.3)).not.toEqual(
    renderVoice({ mode: "heron", immersion: 0 }, 0.3),
  );
});
