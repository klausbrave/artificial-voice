import { VoiceSynthesis } from "./synthesis.js";

export const KEMPELEN_VOWELS = {
  a: { mouth: 0.85, cavity: 0.26, label: "ah" },
  e: { mouth: 0.48, cavity: 0.7, label: "eh" },
  i: { mouth: 0.1, cavity: 0.96, label: "ee" },
  o: { mouth: 0.43, cavity: 0.11, label: "oh" },
  u: { mouth: 0.08, cavity: 0.1, label: "oo" },
};
const rest = {
  mouth: 0,
  nose: 0,
  cavity: 0.26,
  breath: 0,
  pitch: 330,
  rattle: 0,
};

// Text is a score of mechanism movements. Every sample and animation frame
// evaluates this score, so the displayed openings also determine the sound.
export function compileKempelen(text, { separate = false } = {}) {
  const letters = text.toLowerCase().trim();
  if (!letters) throw new Error("Enter a few letters or a word.");
  const unsupported = [...new Set(letters.replace(/[aeioumpbnr\s.,!?-]/g, ""))];
  if (unsupported.length)
    throw new Error(
      `The mechanism currently supports a e i o u m n p b r. Unavailable letters are ${unsupported.join(" ")}.`,
    );
  const cues = [];
  let time = 0;
  const add = (symbol, duration, parameters, explanation) => {
    duration /= 1.7;
    cues.push({
      symbol,
      start: time,
      duration,
      parameters: { ...rest, breath: 0.8, ...parameters },
      explanation,
    });
    time += duration;
  };
  add("breath", 0.15, { breath: 0 }, "The bellows prepare the air supply.");
  for (let i = 0; i < letters.length; i++) {
    const letter = letters[i];
    if (separate && i > 0 && /[a-z]/.test(letter))
      add(
        "gap",
        0.3,
        { breath: 0 },
        "Separate sounds leave a gap. Compare this with the connected mouth movements.",
      );
    let repetitions = 1;
    while (/[mpbnr]/.test(letter) && letters[i + 1] === letter) {
      repetitions++;
      i++;
    }
    const nextVowel =
      KEMPELEN_VOWELS[letters.slice(i + 1).match(/[aeiou]/)?.[0]] ||
      KEMPELEN_VOWELS.a;
    if (KEMPELEN_VOWELS[letter]) {
      const vowel = KEMPELEN_VOWELS[letter];
      add(
        vowel.label,
        0.34,
        vowel,
        `The mouth opens for “${vowel.label}”. Its cavity strengthens a different set of harmonics from the reed.`,
      );
    } else if (letter === "m" || letter === "n") {
      add(
        letter,
        0.22 * repetitions,
        { mouth: 0, nose: letter === "m" ? 1 : 0.65, cavity: nextVowel.cavity },
        "The mouth closes. Reed sound leaves through the open nasal passage, making a nasal hum.",
      );
    } else if (letter === "p" || letter === "b") {
      add(
        letter + " · close",
        0.15 * repetitions,
        { cavity: nextVowel.cavity, nose: letter === "b" ? 0.1 : 0 },
        "Mouth and nasal outlets close. Pressure builds behind the closure.",
      );
      add(
        letter + " · release",
        0.045,
        { mouth: Math.min(0.15, nextVowel.mouth), cavity: nextVowel.cavity },
        "The mouth opens suddenly. Stored pressure escapes as a short burst.",
      );
    } else if (letter === "r") {
      add(
        "rr",
        0.22 * repetitions,
        { mouth: 0.48, cavity: 0.35, rattle: 1 },
        "The reed interrupter repeatedly disturbs the vibration to approximate a rolled r.",
      );
    } else {
      add("pause", 0.18, { breath: 0 }, "Air supply pauses between words.");
    }
  }
  add(
    "release",
    0.16,
    { breath: 0 },
    "The bellows release and the sound fades.",
  );
  return { text: letters, separate, cues, duration: time };
}

export function kempelenFrame(score, time) {
  const index = score.cues.findIndex((cue) => time < cue.start + cue.duration);
  const cueIndex = index < 0 ? score.cues.length - 1 : index;
  const cue = score.cues[cueIndex];
  const previous = score.cues[Math.max(0, cueIndex - 1)].parameters;
  const local = Math.max(0, time - cue.start);
  const transition =
    cue.symbol.includes("release") && cue.symbol !== "release" ? 0.0035 : 0.021;
  const blend = Math.min(1, local / transition);
  const eased = blend * blend * (3 - 2 * blend);
  const parameters = { mode: "kempelen", cutaway: true };
  for (const key of Object.keys(rest))
    parameters[key] =
      previous[key] + (cue.parameters[key] - previous[key]) * eased;
  // Modest pitch movement follows the phrase, with the same clock as the mechanism.
  parameters.pitch +=
    9 * Math.sin((Math.PI * time) / score.duration) -
    (8 * time) / score.duration;
  return { cue, cueIndex, parameters };
}

export function renderKempelen(score, speed = 1, rate = 24000) {
  const voice = new VoiceSynthesis(rate);
  const pcm = new Float32Array(Math.ceil((score.duration / speed) * rate));
  // 1 ms control steps retain the quick pressure release of stop consonants.
  const step = Math.max(1, Math.round(rate / 1000));
  for (let i = 0; i < pcm.length; i++) {
    if (i % step === 0)
      voice.set(kempelenFrame(score, (i / rate) * speed).parameters);
    pcm[i] = voice.sample();
  }
  return pcm;
}
