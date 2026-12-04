import { earlyExhibits } from "./early-exhibits.js";
import { compileKempelen, kempelenFrame } from "./kempelen-score.js";
export const earlyLessons = Object.fromEntries(
  earlyExhibits.map((e) => [
    e.id,
    {
      title: e.exampleTitle,
      intro: e.instruction,
      limitation: e.method,
      recipes: e.exampleLabels.map((label) => ({ label })),
    },
  ]),
);
function segment(label, duration, parameters, cause) {
  return { label, duration, parameters, cause };
}
export function makeEarlyScore(mode, index = 0) {
  if (mode === "darwin") {
    const word = ["mama", "papa", "map", "pam"][index] || "mama";
    const mechanical = compileKempelen(word);
    return {
      mode,
      kind: "early",
      mechanical,
      duration: mechanical.duration,
      cues: mechanical.cues.map((c) => ({
        ...c,
        label: c.symbol,
        cause: c.explanation.replaceAll("reed", "silk ribbon"),
      })),
      label: word,
    };
  }
  const examples = {
    sistrum: [
      segment(
        "Slow shake",
        2.4,
        { motion: 0.22 },
        "Each reversal makes loose rings hit the rods. The impacts excite several metallic resonances.",
      ),
      segment(
        "Faster shake",
        2.4,
        { motion: 0.85 },
        "Faster movement produces more impacts each second.",
      ),
    ],
    bullroarer: [
      segment(
        "Gather speed",
        2.7,
        { motion: 0.3 },
        "The wooden blade travels around the hand and spins on its cord.",
      ),
      segment(
        "Faster swing",
        2.7,
        { motion: 0.8 },
        "Faster motion raises the roar. Rotation repeatedly changes how the sound radiates.",
      ),
    ],
    hydraulis: [0, 1, 2, 3, 4].map((pipe) =>
      segment(
        ["C", "D", "E", "G", "A"][pipe],
        0.75,
        { pipe, breath: 0.7 },
        "The selected key admits regulated air to one pipe. Its length sets the pitch.",
      ),
    ),
    memnon: [
      segment(
        "Before dawn",
        1.2,
        { sun: 0.2 },
        "Visitors waited for the early morning sound described by Strabo.",
      ),
      segment(
        "Reported sound",
        3.2,
        { sun: 0.75 },
        "This ringing sound illustrates the written report. The historical sound and its physical cause remain unknown.",
      ),
    ],
    heron: [
      segment(
        "Dry outlet",
        2,
        { breath: 0.7, immersion: 0 },
        "Pouring water displaces air through the whistle. A dry outlet gives a steady whistle.",
      ),
      segment(
        "Dip into water",
        2.5,
        { breath: 0.7, immersion: 0.8 },
        "Air bubbles through the small bowl. Pressure fluctuations modulate the whistle into a bird-like call.",
      ),
      segment(
        "Siphon drains",
        1.2,
        { breath: 0, immersion: 0.8 },
        "While the vessel drains, airflow stops and the owl turns toward the silent birds.",
      ),
      segment(
        "Refill",
        1.8,
        { breath: 0.7, immersion: 0.8 },
        "Water enters again. Displaced air restarts the bird call.",
      ),
    ],
  };
  let duration = 0;
  const cues = examples[mode].map((c) => {
    const result = { ...c, start: duration };
    duration += c.duration;
    return result;
  });
  return {
    mode,
    kind: "early",
    cues,
    duration,
    label: earlyLessons[mode].recipes[0].label,
  };
}
export function earlyFrame(score, time) {
  let index = score.cues.findIndex((c) => time < c.start + c.duration);
  if (index < 0) index = score.cues.length - 1;
  const cue = score.cues[index];
  const parameters = score.mechanical
    ? kempelenFrame(score.mechanical, time).parameters
    : cue.parameters;
  return {
    cue,
    index,
    parameters: { ...parameters, mode: score.mode, mechanismTime: time },
  };
}
