import {
  compileKempelen,
  kempelenFrame,
  renderKempelen,
} from "./kempelen-score.js";
import { kempelenMechanism } from "./synthesis.js";

function drawAirChannel(ctx, from, to, amount, time, active) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  ctx.save();
  ctx.translate(...from);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.strokeStyle = "#b3b9b4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length, 0);
  ctx.stroke();
  if (active && amount > .01) {
    const strength = Math.sqrt(amount), steps = 40;
    for (let layer = 0; layer < 4; layer++) {
      const tint = layer === 0 ? "71,143,168" : "112,182,203";
      const paint = ctx.createLinearGradient(0, 0, length, 0);
      for (const [stop, opacity] of [[0, 0], [.12, .83], [.66, 1], [1, 0]])
        paint.addColorStop(stop, `rgba(${tint},${opacity * strength * (layer ? .76 : .30)})`);
      ctx.fillStyle = paint;
      ctx.beginPath();
      for (const side of [1, -1]) {
        for (let i = 0; i <= steps; i++) {
          const u = side === 1 ? i / steps : 1 - i / steps;
          const phase = u * length / 25 - time * 2.6;
          const envelope = Math.sin(Math.PI * u) ** .6;
          const curl = Math.sin(phase + layer * 2.4 + .7 * Math.sin(phase * .56));
          const width = layer ? 1.2 + .7 * Math.cos(phase + layer) : 7;
          const y = envelope * strength * (curl * (layer ? 6 : 3) + side * width);
          if (side === 1 && i === 0) ctx.moveTo(u * length, y);
          else ctx.lineTo(u * length, y);
        }
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

export class KempelenDemo {
  constructor({ state, audio, beforePlay, ensureModel, onAir }) {
    this.state = state;
    this.audio = audio;
    this.beforePlay = beforePlay;
    this.ensureModel = ensureModel;
    this.offset = 0;
    this.pending = 0;
    this.section = document.getElementById("kempelen");
    const panel = document.createElement("div");
    panel.className = "kempelen-demo";
    panel.innerHTML = `
      <h3>Make the mechanism speak</h3>
      <div class="word-presets" aria-label="Mechanical speech examples">
        <button data-word="mama">Mama</button><button data-word="papa">Papa</button>
        <button data-word="oma">Oma</button><button data-word="mappa">Mappa</button><button type="button" data-air>Keep air flowing</button>
      </div>
      <details class="compose-word"><summary>Compose a word</summary>
      <form class="mechanical-phrase"><label for="mechanical-text">Play letters as movements of this machine</label>
        <div><input id="mechanical-text" maxlength="60" value="mama" autocomplete="off" spellcheck="false" aria-describedby="mechanical-help"><button>Play word</button></div>
      </form>
      <p id="mechanical-help">Try a e i o u m n p b r. Vowels use ah, eh, ee, oh, oo. Text sets the bellows, mouth, nose and reed interrupter.</p></details>
      <label class="separate-sounds"><input type="checkbox" data-separate> Compare separate sounds</label>
      <div class="mechanical-transport"><button type="button" data-pause disabled>Pause</button><label><input type="checkbox" data-slow> Slow demonstration</label><input type="range" min="0" max="1" step="0.001" value="0" aria-label="Mechanical word position"></div>
      <div class="phoneme-score" aria-label="Sound sequence"></div>
      <p class="mechanical-explanation" aria-live="polite">Choose Mama to hear mouth closure become a nasal hum, then open into “ah”.</p>
      <canvas width="720" height="150" aria-label="Live airflow from bellows through reed to mouth and nose"></canvas>
      <p class="mechanical-values"></p>
      <details><summary>Why these movements sound like speech</summary>
        <p>The reed vibrates at a pitch and supplies many harmonics. The mouth cavity strengthens some of those harmonics, forming a vowel. Closing the mouth and opening the nose redirects the sound into a nasal hum. Closing both outlets builds pressure. A sudden opening releases the burst at the start of “p”. The order and timing turn those sounds into syllables.</p>
        <p>These are educational acoustic approximations of the mechanism. The mouth cavity, nasal branch and pressure release are simplified. The optional gaps illustrate the problem Kempelen described in his early experiments. Keep air flowing, then drag the mouth and nasal controls to make your own transitions. The museum replica demonstrates mama, papa and oma.</p>
        <a href="https://artsandculture.google.com/story/2QUB7hLe64FKJA?hl=en" target="_blank" rel="noopener">Museum explanation and replica recording ↗</a>
      </details>`;
    this.section.querySelector(".description").after(panel);
    this.panel = panel;
    panel.querySelector("[data-air]").addEventListener("click", onAir);
    this.input = panel.querySelector("#mechanical-text");
    this.seek = panel.querySelector("input[type=range]");
    this.pauseButton = panel.querySelector("[data-pause]");
    this.explanation = panel.querySelector(".mechanical-explanation");
    this.canvas = panel.querySelector("canvas");
    panel.querySelectorAll("[data-word]").forEach((button) =>
      button.addEventListener("click", () => {
        this.input.value = button.dataset.word;
        this.play(this.input.value);
      }),
    );
    panel.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.play(this.input.value);
    });
    this.input.addEventListener("focus", () => this.beforePlay());
    this.pauseButton.addEventListener("click", () =>
      this.source ? this.pause() : this.start(this.offset),
    );
    this.seek.addEventListener("input", () => {
      if (!this.score) return;
      const playing = Boolean(this.source);
      const offset = Number(this.seek.value) * this.score.duration;
      this.stop(false);
      this.offset = offset;
      this.show(offset);
      if (playing) this.start(offset);
    });
    panel
      .querySelector("[data-separate]")
      .addEventListener("change", () => this.play(this.input.value));
    panel.querySelector("[data-slow]").addEventListener("change", () => {
      if (this.score) this.play(this.input.value);
    });
  }
  async play(text) {
    try {
      const score = compileKempelen(text, {
        separate: this.panel.querySelector("[data-separate]").checked,
      });
      this.beforePlay();
      this.score = score;
      this.speed = this.panel.querySelector("[data-slow]").checked ? 0.45 : 1;
      this.pcm = renderKempelen(score, this.speed);
      this.offset = 0;
      this.panel.querySelector(".phoneme-score").replaceChildren(
        ...score.cues.map((cue, index) => {
          const button = document.createElement("button");
          button.textContent = cue.symbol;
          button.setAttribute("aria-label", `Inspect ${cue.symbol}`);
          button.addEventListener("click", () => {
            this.pause();
            this.offset = Math.min(
              score.duration,
              cue.start + Math.min(0.08, cue.duration * 0.8),
            );
            this.show(this.offset);
          });
          return button;
        }),
      );
      this.lastCue = -1;
      await this.start(0);
    } catch (error) {
      this.explanation.textContent = error.message;
    }
  }
  async start(offset) {
    if (!this.score) return;
    const score = this.score,
      pcm = this.pcm,
      speed = this.speed;
    this.beforePlay();
    this.score = score;
    this.pcm = pcm;
    this.speed = speed;
    this.offset = offset >= score.duration ? 0 : offset;
    const pending = ++this.pending;
    await this.audio.ready();
    if (pending !== this.pending) return;
    this.ensureModel();
    this.state.cutaway = true;
    const buffer = this.audio.context.createBuffer(1, pcm.length, 24000);
    buffer.copyToChannel(pcm, 0);
    const source = this.audio.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audio.analyser);
    this.started = this.audio.context.currentTime;
    this.source = source;
    source.onended = () => {
      if (this.source !== source) return;
      this.source = null;
      this.offset = score.duration;
      this.show(score.duration);
      this.pauseButton.textContent = "Replay";
    };
    source.start(0, this.offset / speed);
    this.pauseButton.disabled = false;
    this.pauseButton.textContent = "Pause";
  }
  position() {
    return this.source
      ? Math.min(
          this.score.duration,
          this.offset +
            (this.audio.context.currentTime - this.started) * this.speed,
        )
      : this.offset;
  }
  pause() {
    this.offset = this.position();
    this.stop(false);
    this.pauseButton.textContent = "Resume";
  }
  stop(reset = true) {
    this.pending++;
    const source = this.source;
    this.source = null;
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    if (reset) {
      this.offset = 0;
      this.pauseButton.disabled = true;
      this.pauseButton.textContent = "Pause";
    }
  }
  show(time) {
    const frame = kempelenFrame(this.score, time);
    Object.assign(this.state, frame.parameters);
    this.state.guidedArticulation = frame.cue.symbol;
    this.seek.value = time / this.score.duration;
    if (this.lastCue !== frame.cueIndex) {
      this.lastCue = frame.cueIndex;
      this.explanation.textContent = frame.cue.explanation;
      this.panel
        .querySelectorAll(".phoneme-score button")
        .forEach((button, index) => {
          button.setAttribute(
            "aria-current",
            index === frame.cueIndex ? "step" : "false",
          );
        });
    }
  }
  draw(time, active) {
    if (this.source) this.show(this.position());
    this.panel.querySelector("[data-air]").textContent =
      this.audio.active === "kempelen" ? "Stop air" : "Keep air flowing";
    const m = kempelenMechanism(this.state);
    if (this.audio.active === "kempelen") {
      this.explanation.textContent =
        m.opening < 0.05
          ? "Both outlets are closed. Pressure builds behind the closure. Open the mouth quickly to hear the release."
          : m.nasalFlow > 0.5
            ? "The mouth is closed and sound leaves through the nose. Open the mouth to turn this hum into a vowel."
            : "Air drives the reed. Reshape the mouth cavity to change the vowel, or close the mouth and open the nose for a nasal sound.";
      this.lastCue = -1;
    }
    const ctx = this.canvas.getContext("2d");
    ctx.clearRect(0, 0, 720, 150);
    const nodes = [
      [65, 75, "Bellows"],
      [245, 75, "Reed"],
      [510, 40, "Mouth"],
      [510, 115, "Nose"],
    ];
    const breath = this.state.breath;
    drawAirChannel(ctx, [100, 75], [215, 75], breath * (.18 + .82 * m.opening), time, active);
    drawAirChannel(ctx, [275, 75], [470, 40], breath * m.oralFlow, time, active);
    drawAirChannel(ctx, [275, 75], [470, 115], breath * m.nasalFlow, time, active);
    ctx.font = "18px sans-serif";
    ctx.textAlign = "center";
    for (const [x, y, name] of nodes) {
      ctx.fillStyle = "#eee9dc";
      ctx.fillRect(x - 44, y - 18, 88, 36);
      ctx.fillStyle = "#34392d";
      ctx.fillText(name, x, y + 6);
    }
    ctx.textAlign = "left";
    ctx.font = "16px sans-serif";
    ctx.fillText(
      m.mouth < 0.02 ? "closed" : `${Math.round(m.mouth * 100)}% open`,
      563,
      46,
    );
    ctx.fillText(
      m.nose < 0.02 ? "closed" : `${Math.round(m.nose * 100)}% open`,
      563,
      121,
    );
    this.panel.querySelector(".mechanical-values").textContent =
      m.opening < 0.05 && this.state.breath > 0.1
        ? "Both outlets closed · pressure builds · no sustained sound escapes"
        : `Mouth resonances ${Math.round(m.formants[0])} / ${Math.round(m.formants[1])} Hz · ${m.nasalFlow > 0.5 ? "nasal hum" : "sound leaves through the mouth"}`;
  }
}
