import { VoiceSynthesis, BAND_FREQUENCIES } from "./synthesis.js";

const steps = {
  voder: ["Source", "Ten filters", "Speaker"],
  pattern: ["Painted column", "50 tones", "Speaker"],
  daisy: ["Voice source", "Tube junctions", "Lips"],
};

export class MechanismInspector {
  constructor(id, state, host, sampleRate) {
    Object.assign(this, { id, state, sampleRate });
    this.stage = 1;
    this.engine = new VoiceSynthesis(24000);
    this.panel = document.createElement("div");
    this.panel.className = "mechanism-inspector";
    this.panel.innerHTML = `<h3>Follow the signal</h3><div class="signal-path"></div><p class="signal-explanation"></p><div class="signal-values"></div><p class="inspector-scope">Live values from this exhibit’s synthesis model. Select a stage to inspect the calculation.</p>`;
    steps[id].forEach((label, index) => {
      const button = document.createElement("button");
      button.textContent = label;
      button.addEventListener("click", () => {
        this.stage = index;
        this.draw();
      });
      this.panel.querySelector(".signal-path").append(button);
    });
    host.prepend(this.panel);
  }
  draw() {
    if (!this.panel.checkVisibility()) return;
    const p = this.state;
    const rate = this.sampleRate();
    if (rate !== this.engine.rate) this.engine = new VoiceSynthesis(rate);
    this.engine.set(p);
    let text, entries;
    if (this.id === "voder") {
      text = [
        p.noise
          ? "The wrist bar selects a noise source. Its broad spectrum supplies unvoiced consonants."
          : `A repeating buzz supplies harmonics of ${Math.round(p.pitch)} Hz. The foot pedal changes this repetition rate.`,
        `Each finger controls one band’s gain. The recurrence y = g(x − x₂) + ay₁ − by₂ shapes that frequency range. These coefficients are calculated at ${rate.toLocaleString()} samples per second.`,
        "The ten filtered bands are added and scaled. Web Audio sends the resulting waveform to your speakers.",
      ][this.stage];
      entries =
        this.stage === 1
          ? BAND_FREQUENCIES.map((f, i) => [
              `${f} Hz`,
              `gain ${p.bands[i].toFixed(3)} · a ${this.engine.coefficients[i + 3].a.toFixed(4)} · b ${this.engine.coefficients[i + 3].b.toFixed(4)}`,
            ])
          : [
              ["Source", p.noise ? "Noise" : "Periodic buzz"],
              ["Pitch", `${Math.round(p.pitch)} Hz`],
              ["Renderer", `${rate.toLocaleString()} samples per second`],
            ];
    } else if (this.id === "pattern") {
      const column = Math.min(
        p.pattern.length - 1,
        Math.max(0, Math.floor((p.scanPosition || 0) * p.pattern.length)),
      );
      text = [
        `Column ${column + 1} of ${p.pattern.length} supplies fifty brightness values. Move the demonstration scrubber to read another moment.`,
        "Each brightness value multiplies a sine wave. The frequencies are spaced 120 Hz apart. The scanner adds these weighted tones to form speech.",
        "Every output sample is the sum of the fifty oscillators, scaled for playback. Erasing a band removes its contribution to the sound.",
      ][this.stage];
      entries = p.pattern[column]
        .map((gain, i) => [`${(50 - i) * 120} Hz`, gain.toFixed(4)])
        .filter((_, i) => p.pattern[column][i] > 0.005);
    } else {
      const areas = this.engine.areas;
      text = [
        `The voice source supplies ${p.noise ? "noise" : `a buzz at ${Math.round(p.pitch)} Hz`}. The historical program changed source and tract parameters over time.`,
        `At each junction, r = (A₁ − A₂) / (A₁ + A₂). A width change reflects part of the pressure wave. The renderer uses ${areas.length} sections at ${rate.toLocaleString()} samples per second. Drag a tube to change its area.`,
        "The pressure wave reaching the final tube becomes the output. The model reflects part of it back into the tract and applies an output high-pass filter.",
      ][this.stage];
      entries = Array.from(areas.slice(0, -1), (area, i) => [
        `Junction ${i + 1}`,
        `A₁ ${area.toFixed(2)} · A₂ ${areas[i + 1].toFixed(2)} · r ${((area - areas[i + 1]) / (area + areas[i + 1])).toFixed(3)}`,
      ]);
    }
    this.panel.querySelector(".signal-explanation").textContent = text;
    this.panel.querySelector(".signal-values").replaceChildren(
      ...entries.map(([label, value]) => {
        const row = document.createElement("div");
        const name = document.createElement("span");
        const result = document.createElement("code");
        name.textContent = label;
        result.textContent = value;
        row.append(name, result);
        return row;
      }),
    );
    [...this.panel.querySelector(".signal-path").children].forEach(
      (button, index) =>
        button.setAttribute("aria-pressed", String(index === this.stage)),
    );
  }
}
