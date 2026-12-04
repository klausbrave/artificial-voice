import { EarlySound } from "./early-sound.js";
// Educational reconstructions of source-filter, optical and tube synthesis.
// These models expose the historical mechanisms with browser-sized calculations.
export const VOWELS = {
  ah: [730, 1090, 2440],
  eh: [530, 1840, 2480],
  ee: [270, 2290, 3010],
  oh: [570, 840, 2410],
  oo: [300, 870, 2240],
};
export const BAND_FREQUENCIES = [
  180, 300, 450, 650, 900, 1250, 1750, 2450, 3400, 4700,
];
export const DAISY_NOTES = [
  [67, 0.9, "eh"],
  [64, 0.9, "ee"],
  [60, 0.9, "eh"],
  [55, 0.9, "ee"],
  [57, 0.3, "ih"],
  [59, 0.3, "ah"],
  [60, 0.3, "oo"],
  [57, 0.6, "ah"],
  [60, 0.3, "eh"],
  [55, 1.2, "oo"],
];
// Cross-sectional areas in cm² from Story (2008), Table I.
// https://pmc.ncbi.nlm.nih.gov/articles/PMC2377017/
// Resampled to the fixed simulation length for continuous vowel transitions.
export const TRACT_SHAPES = {
  ah: [
    0.56, 0.62, 0.66, 0.78, 0.97, 1.16, 1.12, 0.82, 0.55, 0.45, 0.37, 0.29,
    0.21, 0.15, 0.16, 0.25, 0.34, 0.43, 0.54, 0.61, 0.67, 0.98, 1.76, 2.75,
    3.52, 4.08, 4.74, 5.61, 6.6, 7.61, 8.48, 9.06, 9.29, 9.26, 9.06, 8.64, 7.91,
    6.98, 6.02, 5.13, 4.55, 4.52, 4.71, 4.72,
  ],
  ee: [
    0.51, 0.59, 0.62, 0.72, 1.24, 2.3, 3.3, 3.59, 3.22, 2.86, 3.0, 3.61, 4.39,
    4.95, 5.17, 5.16, 5.18, 5.26, 5.2, 5.02, 4.71, 4.13, 3.43, 2.83, 2.32, 1.83,
    1.46, 1.23, 1.08, 0.94, 0.8, 0.67, 0.55, 0.46, 0.4, 0.36, 0.35, 0.35, 0.38,
    0.51, 0.74, 0.92, 0.96, 0.91,
  ],
  oo: [
    0.54, 0.61, 0.66, 0.75, 1.13, 1.99, 2.83, 2.9, 2.52, 2.4, 2.83, 3.56, 3.99,
    3.89, 3.5, 3.04, 2.64, 2.44, 2.31, 2.07, 1.8, 1.52, 1.14, 0.74, 0.42, 0.22,
    0.14, 0.2, 0.47, 0.89, 1.15, 1.42, 2.17, 3.04, 3.69, 4.7, 5.74, 5.41, 3.82,
    2.34, 1.35, 0.65, 0.29, 0.16,
  ],
  eh: [
    0.37, 0.3, 0.24, 0.23, 0.29, 0.41, 0.58, 0.82, 0.97, 0.82, 0.62, 0.54, 0.54,
    0.68, 1.09, 1.62, 2.03, 2.35, 2.51, 2.39, 2.22, 2.13, 2.0, 1.78, 1.58, 1.43,
    1.31, 1.23, 1.24, 1.38, 1.61, 1.82, 1.96, 2.01, 2.0, 1.95, 1.77, 1.48, 1.3,
    1.21, 1.1, 0.99, 0.91, 0.78,
  ],
  oh: [
    0.38, 0.45, 0.57, 0.77, 1.31, 1.92, 1.74, 1.11, 0.75, 0.59, 0.57, 0.68,
    0.73, 0.67, 0.58, 0.49, 0.44, 0.42, 0.49, 0.53, 0.38, 0.3, 0.45, 0.61, 0.71,
    0.79, 0.86, 1.01, 1.41, 2.09, 3.0, 4.1, 5.16, 6.22, 7.34, 8.15, 8.61, 8.37,
    6.76, 4.37, 2.3, 1.06, 0.58, 0.47,
  ],
};
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export function makePattern(vowel = "ah") {
  const formants = VOWELS[vowel] || VOWELS.ah;
  return Array.from({ length: 24 }, (_, column) =>
    Array.from({ length: 50 }, (_, row) => {
      const frequency = (50 - row) * 120;
      const energy = formants.reduce(
        (sum, f) => sum + Math.exp(-(((frequency - f) / 160) ** 2)),
        0,
      );
      return (
        Math.min(1, energy) * Math.sin((Math.PI * (column + 1)) / 25) ** 0.3
      );
    }),
  );
}
// Normalized openings and acoustic targets shared by sound and the exhibit.
// This is a lumped, educational model, with no claim of calibrated dimensions.
export function kempelenMechanism(p) {
  const mouth = clamp(p.mouth ?? 0.85, 0, 1);
  const nose = clamp(p.nose ?? 0, 0, 1);
  const cavity = clamp(p.cavity ?? 0.25, 0, 1);
  const oral = Math.min(1, mouth * 8);
  const total = oral + nose;
  return {
    mouth,
    nose,
    cavity,
    oralFlow: oral / Math.max(1, total),
    nasalFlow: nose / Math.max(1, total),
    opening: Math.min(1, total),
    formants: [
      (280 + 600 * mouth) * 1.6,
      (650 + 1700 * cavity) * 1.6,
      (2400 + 400 * cavity) * 1.6,
    ],
  };
}
function resonance(frequency, bandwidth, rate) {
  const radius = Math.exp((-Math.PI * bandwidth) / rate);
  return {
    a: 2 * radius * Math.cos((2 * Math.PI * frequency) / rate),
    b: radius * radius,
    gain: 1 - radius,
  };
}
function blep(phase, step) {
  if (phase < step) {
    const t = phase / step;
    return t + t - t * t - 1;
  }
  if (phase > 1 - step) {
    const t = (phase - 1) / step;
    return t * t + t + t + 1;
  }
  return 0;
}
export function tractAreas(parameters, count = 24) {
  const shape =
    parameters.areaProfile || TRACT_SHAPES[parameters.vowel] || TRACT_SHAPES.ah;
  const widths = parameters.tubeWidths || Array(24).fill(1);
  return Float64Array.from({ length: count }, (_, index) => {
    const x = index / (count - 1);
    const shapePosition = x * (shape.length - 1);
    const shapeLeft = Math.floor(shapePosition);
    const shapeBlend = shapePosition - shapeLeft;
    const area =
      shape[shapeLeft] * (1 - shapeBlend) +
      shape[Math.min(shapeLeft + 1, shape.length - 1)] * shapeBlend;
    const position = count === widths.length ? index : x * (widths.length - 1);
    const left = Math.floor(position),
      blend = position - left;
    const width =
      widths[left] * (1 - blend) +
      widths[Math.min(left + 1, widths.length - 1)] * blend;
    const lipOpening =
      x > 0.9 ? Math.max(0.05, (parameters.mouth ?? 0.7) / 0.7) : 1;
    return Math.max(0.04, area * width * width * lipOpening);
  });
}

export class VoiceSynthesis {
  constructor(rate = 48000) {
    this.rate = rate;
    this.earlySound = new EarlySound(rate);
    this.phase = 0;
    this.time = 0;
    this.seed = 142857;
    this.previous = 0;
    this.dc = 0;
    this.pressure = 0;
    this.reedLevel = 0;
    this.releaseNoise = 0;
    this.burstLow = 0;
    this.lastOpening = 1;
    this.filters = Array.from({ length: 11 }, () => ({
      y1: 0,
      y2: 0,
      x1: 0,
      x2: 0,
    }));
    this.right = new Float64Array(Math.round(rate * 0.0005));
    this.left = new Float64Array(Math.round(rate * 0.0005));
    this.nextRight = new Float64Array(Math.round(rate * 0.0005));
    this.nextLeft = new Float64Array(Math.round(rate * 0.0005));
    this.parameters = {
      mode: "kempelen",
      pitch: 160,
      breath: 0.7,
      mouth: 0.7,
      nose: 0,
      vowel: "ah",
      noise: false,
      melody: false,
      speed: 1,
      bands: [0.15, 0.3, 0.6, 0.9, 0.7, 0.3, 0.15, 0.08, 0.03, 0.02],
      pattern: makePattern(),
    };
    this.set({});
  }
  set(values) {
    Object.assign(this.parameters, values);
    const p = this.parameters;
    this.mechanism = kempelenMechanism(p);
    const f = ["kempelen", "darwin"].includes(p.mode)
      ? this.mechanism.formants
      : p.resonances
        ? p.resonances
        : p.mode === "formant" && p.formants
          ? p.formants
          : VOWELS[p.vowel] || VOWELS.ah;
    this.coefficients = [
      ...f.map((value, i) =>
        resonance(
          value *
            (["kempelen", "darwin"].includes(p.mode)
              ? 1
              : 0.65 + p.mouth * 0.5),
          [85, 110, 160][i],
          this.rate,
        ),
      ),
      ...BAND_FREQUENCIES.map((value) => ({
        ...resonance(value, value * 0.3, this.rate),
        bandpass: true,
      })),
    ];
    this.nasal = resonance(260, 80, this.rate);
    this.areas = tractAreas(p, this.right.length);
  }
  noise() {
    this.seed = (1664525 * this.seed + 1013904223) >>> 0;
    return this.seed / 2147483648 - 1;
  }
  filter(input, index, coefficient) {
    const state = this.filters[index];
    const excitation = coefficient.bandpass ? input - state.x2 : input;
    state.x2 = state.x1;
    state.x1 = input;
    const y =
      excitation * coefficient.gain +
      coefficient.a * state.y1 -
      coefficient.b * state.y2;
    state.y2 = state.y1;
    state.y1 = y;
    return y;
  }
  tube(input) {
    const n = this.right.length;
    this.nextRight[0] = input * 0.3 + this.left[0] * 0.72;
    this.nextLeft[n - 1] = -0.84 * this.right[n - 1];
    for (let i = 0; i < n - 1; i++) {
      const a = this.areas[i],
        b = this.areas[i + 1];
      const pressure =
        (2 * (a * this.right[i] + b * this.left[i + 1])) / (a + b);
      this.nextLeft[i] = (pressure - this.right[i]) * 0.997;
      this.nextRight[i + 1] = (pressure - this.left[i + 1]) * 0.997;
    }
    const out = this.right[n - 1];
    [this.right, this.nextRight] = [this.nextRight, this.right];
    [this.left, this.nextLeft] = [this.nextLeft, this.left];
    return out;
  }
  sample() {
    const p = this.parameters;
    if (
      ["sistrum", "bullroarer", "hydraulis", "heron", "memnon"].includes(p.mode)
    )
      return this.earlySound.sample(p);
    let pitch = p.pitch;
    if (p.melody) {
      const duration = DAISY_NOTES.reduce((sum, note) => sum + note[1], 0);
      let local = (this.time * p.speed) % duration;
      let note = DAISY_NOTES[0];
      for (const candidate of DAISY_NOTES) {
        note = candidate;
        if (local < candidate[1]) break;
        local -= candidate[1];
      }
      pitch = (440 * 2 ** ((note[0] - 69) / 12) * p.pitch) / 160;
    }
    const step = pitch / this.rate;
    this.phase = (this.phase + step) % 1;
    const buzz = (2 * this.phase - 1 - blep(this.phase, step)) * 0.55;
    const noise = this.noise();
    let value = 0;
    if (["kempelen", "darwin"].includes(p.mode)) {
      const m = this.mechanism;
      // A closed outlet stores pressure. Opening it creates a short release.
      if (m.opening > this.lastOpening)
        this.releaseNoise += this.pressure * (m.opening - this.lastOpening) * 3;
      this.lastOpening = m.opening;
      const pressureTarget = p.breath * (1 - m.opening);
      this.pressure += (pressureTarget - this.pressure) / (this.rate * 0.035);
      this.releaseNoise *= Math.exp(-1 / (this.rate * 0.018));
      const rattle =
        (p.rattle || 0) * (0.5 + 0.5 * Math.sin(this.time * Math.PI * 2 * 28));
      const reedTarget =
        m.opening * (1 - rattle * 0.9) * Math.max(0, 1 - this.releaseNoise * 2);
      this.reedLevel += (reedTarget - this.reedLevel) / (this.rate * 0.006);
      // A softened reed excitation retains harmonics for the mouth to select.
      const source = buzz * this.reedLevel;
      const oral =
        this.filter(source, 0, this.coefficients[0]) * 2 +
        this.filter(source, 1, this.coefficients[1]) * 3 +
        this.filter(source, 2, this.coefficients[2]) * 1.5;
      const nasal = this.filter(source, 10, this.nasal) * 1.8;
      // A lip release has a diffuse, falling spectrum. Low-pass the pressure
      // burst before radiation instead of injecting full-band white noise.
      this.burstLow +=
        (1 - Math.exp((-2 * Math.PI * 1200) / this.rate)) *
        (noise - this.burstLow);
      value =
        oral * m.oralFlow +
        nasal * m.nasalFlow +
        this.burstLow * Math.min(0.8, this.releaseNoise) * m.oralFlow;
    } else if (p.mode === "pattern") {
      const progress = (this.time * p.speed) / (p.patternDuration || 2.4);
      const position =
        (p.patternLoop === false
          ? Math.min(0.999999, progress)
          : progress % 1) * p.pattern.length;
      const column = Math.floor(position);
      const blend = position - column;
      for (let row = 0; row < 50; row++) {
        const left = p.pattern[column]?.[row] || 0;
        const right =
          p.pattern[Math.min(p.pattern.length - 1, column + 1)]?.[row] || 0;
        const amplitude = left + (right - left) * blend;
        value +=
          (amplitude * Math.sin(2 * Math.PI * (50 - row) * 120 * this.time)) /
          8;
      }
    } else if (p.mode === "daisy") {
      value = this.tube(p.noise ? noise * 0.25 : buzz) * 0.8;
    } else if (p.mode === "voder") {
      const source = p.noise ? noise * 0.8 : buzz;
      for (let band = 0; band < 10; band++)
        value +=
          this.filter(source, band, this.coefficients[band + 3]) *
          p.bands[band] *
          Math.sqrt(BAND_FREQUENCIES[band] / 300);
      value *= 0.35;
    } else {
      const flue =
        (2 / Math.PI) * Math.asin(Math.sin(this.phase * 2 * Math.PI));
      const source =
        (p.mode === "resonators" && p.vowel === "ee" ? flue * 0.55 : buzz) +
        noise * 0.015;
      value =
        this.filter(source, 0, this.coefficients[0]) * 0.7 +
        this.filter(source, 1, this.coefficients[1]) * 0.4 +
        this.filter(source, 2, this.coefficients[2]) * 0.2;
      const nasal = this.filter(source, 10, this.nasal);
      value = value * (1 - p.nose * 0.7) + nasal * p.nose * 0.7;
    }
    this.time += 1 / this.rate;
    const hp = value - this.previous + 0.995 * this.dc;
    this.previous = value;
    this.dc = hp;
    return Math.tanh(hp * 2) * clamp(p.breath, 0, 1) * 0.5;
  }
}
export function renderVoice(parameters, seconds = 3, rate = 24000) {
  const voice = new VoiceSynthesis(rate);
  voice.set(parameters);
  const output = new Float32Array(Math.ceil(seconds * rate));
  for (let i = 0; i < output.length; i++)
    output[i] =
      voice.sample() *
      Math.min(1, i / (rate * 0.02), (output.length - i) / (rate * 0.04));
  return output;
}
