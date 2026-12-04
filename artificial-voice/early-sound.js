// Acoustic illustrations of the sound-producing parts described by the sources.
// Frequencies are demonstration values, not measurements of surviving objects.
export class EarlySound {
  constructor(rate) {
    this.rate = rate;
    this.time = 0;
    this.phase = 0;
    this.pulse = -1;
    this.strikeTime = 0;
    this.lastSun = 0;
    this.level = 0;
  }
  sample(p) {
    const t = this.time;
    this.time += 1 / this.rate;
    const motion = Math.max(0, Math.min(1, p.motion ?? 0.45));
    let value = 0;
    if (p.mode === "sistrum") {
      const pulse = Math.floor(t * (1.5 + 8 * motion));
      if (pulse !== this.pulse) {
        this.pulse = pulse;
        this.strikeTime = t;
      }
      const age = t - this.strikeTime;
      value =
        [1480, 2137, 3029, 4163, 5381].reduce(
          (sum, f, i) =>
            sum +
            Math.sin(2 * Math.PI * f * age + i) * Math.exp(-age * (28 + 8 * i)),
          0,
        ) * 0.14;
      value *= motion;
    } else if (p.mode === "bullroarer") {
      const swing = 0.6 + motion * 2;
      const pulse = 0.25 + 0.75 * Math.sin(Math.PI * t * swing) ** 2;
      const frequency =
        (45 + 115 * motion) * (1 + 0.09 * Math.sin(2 * Math.PI * t * swing));
      this.phase += (2 * Math.PI * frequency) / this.rate;
      value =
        (Math.sin(this.phase) +
          0.35 * Math.sin(2 * this.phase) +
          0.16 * Math.sin(3 * this.phase)) *
        pulse *
        motion *
        0.34;
    } else if (p.mode === "hydraulis") {
      const frequency =
        [261.63, 293.66, 329.63, 392, 440][Math.round(p.pipe ?? 0)] || 261.63;
      this.level += ((p.breath ?? 0.7) - this.level) / (this.rate * 0.14);
      this.phase += (2 * Math.PI * frequency) / this.rate;
      value =
        (Math.sin(this.phase) +
          0.23 * Math.sin(2 * this.phase) +
          0.09 * Math.sin(3 * this.phase)) *
        this.level *
        0.3;
    } else if (p.mode === "heron") {
      const immersion = Math.max(0, Math.min(1, p.immersion ?? 0.7));
      const bubble = Math.sin(t * Math.PI * 2 * (16 + 9 * immersion));
      const frequency = 1550 - 220 * immersion + 180 * immersion * bubble;
      this.phase += (2 * Math.PI * frequency) / this.rate;
      value =
        (Math.sin(this.phase) + 0.1 * Math.sin(2 * this.phase)) *
        (1 - immersion * 0.75 * (0.5 + bubble * 0.5)) *
        (p.breath ?? 0.7) *
        0.28;
    } else if (p.mode === "memnon") {
      const sun = p.sun ?? 0.6;
      if (sun >= 0.5 && this.lastSun < 0.5) this.strikeTime = t;
      this.lastSun = sun;
      const age = t - this.strikeTime;
      value =
        sun >= 0.5
          ? [360, 583, 929].reduce(
              (sum, f, i) =>
                sum +
                (Math.sin(2 * Math.PI * f * age) *
                  Math.exp(-age * (1.5 + i * 0.6))) /
                  (i + 1),
              0,
            ) * 0.3
          : 0;
    }
    return value;
  }
}
