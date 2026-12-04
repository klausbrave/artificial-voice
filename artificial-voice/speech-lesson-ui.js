import { earlyById } from "./early-exhibits.js";
import {
  speechLessons,
  makeLessonScore,
  makeContinuumScore,
  lessonFrame,
  renderLesson,
} from "./speech-lessons.js";
import { BAND_FREQUENCIES, VOWELS, tractAreas } from "./synthesis.js";

export class SpeechLesson {
  constructor({
    id,
    state,
    audio,
    beforePlay,
    ensureModel,
    updatePattern,
    playKempelen,
  }) {
    Object.assign(this, {
      id,
      state,
      audio,
      beforePlay,
      ensureModel,
      updatePattern,
    });
    this.offset = 0;
    this.pending = 0;
    const lesson = speechLessons[id];
    const panel = document.createElement("div");
    panel.className = "speech-lesson kempelen-demo";
    panel.innerHTML = `<h3>${lesson.title}</h3><p class="lesson-intro">${lesson.intro}</p>
      <div class="word-presets">${lesson.recipes.map((recipe, index) => `<button data-recipe="${index}">${recipe.label}</button>`).join("")}</div>
      <div class="mechanical-transport"><button data-pause disabled>Pause</button><label><input type="checkbox" data-slow> Slow demonstration</label><input type="range" min="0" max="1" step="0.001" value="0" aria-label="${id} demonstration position"></div>
      <div class="phoneme-score" aria-label="${id} sound sequence"></div>
      <p class="mechanical-explanation" aria-live="polite">Choose an example to hear the whole sequence, then click a sound to inspect it.</p>
      <button class="hear-held" disabled>Hear this position</button>
      <canvas class="lesson-diagram" width="720" height="150" aria-label="${id} acoustic controls"></canvas>
      <p class="mechanical-values"></p>
      <p class="lesson-limitation">${lesson.limitation}</p>`;
    document.querySelector(`#${id} .description`).after(panel);
    this.panel = panel;
    this.pauseButton = panel.querySelector("[data-pause]");
    this.seek = panel.querySelector("[type=range]");
    this.explanation = panel.querySelector(".mechanical-explanation");
    this.canvas = panel.querySelector(".lesson-diagram");
    this.hear = panel.querySelector(".hear-held");
    panel
      .querySelectorAll("[data-recipe]")
      .forEach((button) =>
        button.addEventListener("click", () =>
          this.play(Number(button.dataset.recipe)),
        ),
      );
    this.pauseButton.addEventListener("click", () =>
      this.source ? this.pause() : this.start(this.offset),
    );
    this.seek.addEventListener("input", () => {
      if (!this.score) return;
      const playing = Boolean(this.source),
        offset = Number(this.seek.value) * this.score.duration;
      this.stop(false);
      this.offset = offset;
      this.show(offset);
      if (playing) this.start(offset);
    });
    panel.querySelector("[data-slow]").addEventListener("change", () => {
      if (this.score) this.play(this.recipeIndex ?? 1, this.score);
    });
    this.hear.addEventListener("click", () => {
      if (this.audio.active === this.id) {
        this.beforePlay();
        return;
      }
      this.pause();
      const parameters = { ...this.state };
      if (id === "pattern") {
        const column = Math.min(
          this.state.pattern.length - 1,
          Math.floor(
            (this.offset / this.score.duration) * this.state.pattern.length,
          ),
        );
        parameters.pattern = Array.from({ length: 24 }, () => [
          ...this.state.pattern[column],
        ]);
        parameters.patternLoop = true;
        parameters.breath = 1;
      }
      this.beforePlay();
      this.audio.play(id, parameters).catch((error) => {
        this.explanation.textContent = error.message;
      });
      this.explanation.textContent =
        "This sound is held at the selected settings. Move the device controls to hear how the sound changes, or replay the sequence.";
    });
    if (earlyById[id]) {
      this.canvas.hidden = true;
      panel.querySelector(".lesson-intro").remove();
    }
    if (id === "resonators") {
      const explanation = document.createElement("p");
      explanation.className = "lesson-intro";
      explanation.textContent =
        "To add consonants, explore Kempelen’s separate machine. Its moving mouth and nasal passages turn a vowel into ma and mama.";
      const button = document.createElement("button");
      button.textContent = "Hear ah → ma → mama on Kempelen’s machine";
      button.addEventListener("click", playKempelen);
      panel.append(explanation, button);
    }
    if (id === "pattern") {
      this.canvas.hidden = true;
      const paint = document.getElementById("paint-pattern");
      const axis = paint.nextElementSibling;
      this.canvas.after(paint, axis);
      const button = document.createElement("button");
      button.textContent = "Play my edited painting";
      button.addEventListener("click", () => this.playEdited());
      panel.append(button);
      this.mountContinuum(paint);
    }
  }
  mountContinuum(paint) {
    const wrapper = document.createElement("div");
    wrapper.className = "continuum-paint";
    paint.before(wrapper);
    wrapper.append(paint);
    const handle = document.createElement("button");
    handle.className = "formant-handle";
    handle.textContent = "↕ F2";
    handle.setAttribute("aria-label", "Drag second-formant onset");
    wrapper.append(handle);
    const control = document.createElement("label");
    control.className = "continuum-control";
    control.innerHTML =
      'Second-formant onset <output>1680 Hz · step 0</output><input type="range" min="-6" max="6" step="1" value="0" aria-label="Haskins continuum step">';
    wrapper.before(control);
    const range = control.querySelector("input");
    const show = (step) => {
      this.score = makeContinuumScore(step);
      this.state.pattern = this.score.pattern.map((column) => [...column]);
      this.offset = 0;
      this.updatePattern();
      this.updateContinuum();
    };
    this.updateContinuum = () => {
      const active = this.score?.kind === "continuum";
      handle.hidden = !active;
      if (!active) return;
      range.value = this.score.step;
      control.querySelector("output").textContent =
        `${this.score.onset} Hz · step ${this.score.step}`;
      handle.style.top = `${(1 - this.score.onset / 6000) * 100}%`;
    };
    range.addEventListener("input", () => {
      this.beforePlay();
      show(Number(range.value));
    });
    range.addEventListener("change", () =>
      this.play(1, makeContinuumScore(Number(range.value))),
    );
    handle.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.beforePlay();
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener("pointermove", (event) => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      const bounds = paint.getBoundingClientRect();
      const hz = (1 - (event.clientY - bounds.top) / bounds.height) * 6000;
      show(Math.round((hz - 1680) / 100));
    });
    handle.addEventListener("pointerup", (event) => {
      handle.releasePointerCapture(event.pointerId);
      this.play(1, this.score);
    });
    handle.addEventListener("keydown", (event) => {
      if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      this.play(
        1,
        makeContinuumScore(
          this.score.step + (event.key === "ArrowUp" ? 1 : -1),
        ),
      );
    });
    show(0);
  }
  play(index, score = makeLessonScore(this.id, index)) {
    this.beforePlay();
    this.recipeIndex = index;
    this.score = score;
    this.speed = this.panel.querySelector("[data-slow]").checked ? 0.45 : 1;
    this.pcm = renderLesson(this.score, this.speed);
    this.offset = 0;
    this.lastCue = -1;
    this.hear.disabled = false;
    this.panel.querySelector(".phoneme-score").replaceChildren(
      ...this.score.cues.map((cue) => {
        const button = document.createElement("button");
        button.textContent = cue.label;
        button.setAttribute("aria-label", `Inspect ${cue.label}`);
        button.addEventListener("click", () => {
          this.pause();
          this.offset = cue.start + Math.min(cue.duration * 0.8, 0.3);
          this.show(this.offset);
        });
        return button;
      }),
    );
    if (this.score.pattern) {
      this.state.pattern = this.score.pattern.map((column) => [...column]);
      this.updatePattern();
    }
    this.updateContinuum?.();
    this.start(0).catch((error) => {
      this.explanation.textContent = error.message;
    });
  }
  playEdited() {
    if (!this.score) this.score = makeLessonScore("pattern", 0);
    this.score.pattern = this.state.pattern.map((column) => [...column]);
    this.score.edited = true;
    this.lastCue = -1;
    this.panel.querySelector(".phoneme-score").replaceChildren();
    this.speed = this.panel.querySelector("[data-slow]").checked ? 0.45 : 1;
    this.pcm = renderLesson(this.score, this.speed);
    this.start(0).catch((error) => {
      this.explanation.textContent = error.message;
    });
  }
  async start(offset) {
    const score = this.score,
      pcm = this.pcm;
    if (!score) return;
    this.beforePlay();
    this.score = score;
    this.offset = offset >= score.duration ? 0 : offset;
    const pending = ++this.pending;
    await this.audio.ready();
    if (pending !== this.pending) return;
    this.ensureModel();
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
      this.show(this.offset);
      this.pauseButton.textContent = "Replay";
    };
    source.start(0, this.offset / this.speed);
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
    const frame = lessonFrame(this.score, time);
    Object.assign(this.state, frame.parameters);
    if (this.id === "pattern")
      this.state.scanPosition = time / this.score.duration;
    this.seek.value = time / this.score.duration;
    if (frame.index !== this.lastCue) {
      this.lastCue = frame.index;
      this.explanation.textContent = this.score.edited
        ? "The scanner is reading your edited frequency bands. Painted areas add energy and erased areas remove it."
        : frame.cue.cause;
      this.panel
        .querySelectorAll(".phoneme-score button")
        .forEach((button, index) =>
          button.setAttribute(
            "aria-current",
            index === frame.index ? "step" : "false",
          ),
        );
    }
  }
  draw() {
    this.hear.textContent =
      this.audio.active === this.id ? "Stop held sound" : "Hear this position";
    if (this.source) this.show(this.position());
    if (earlyById[this.id]) {
      const p = this.state;
      const descriptions = {
        sistrum: `Shaking rate ${Math.round((1.5 + 8 * (p.motion ?? 0.45)) * 10) / 10} impacts/s`,
        bullroarer: `Swing speed ${Math.round((p.motion ?? 0.5) * 100)}%`,
        hydraulis: `Selected pipe ${["C", "D", "E", "G", "A"][Math.round(p.pipe ?? 0)]} · wind supply ${Math.round(p.breath * 100)}%`,
        heron: `Water flow ${Math.round(p.breath * 100)}% · outlet immersion ${Math.round((p.immersion ?? 0.7) * 100)}%`,
        memnon: "Illustrative sound · physical cause unresolved",
        darwin: `Lips ${Math.round(p.mouth * 100)}% open · nasal valve ${Math.round(p.nose * 100)}% open`,
      };
      this.panel.querySelector(".mechanical-values").textContent =
        descriptions[this.id];
      return;
    }
    const ctx = this.canvas.getContext("2d");
    ctx.clearRect(0, 0, 720, 150);
    let values, labels;
    if (this.id === "voder") {
      values = this.state.bands;
      labels = BAND_FREQUENCIES.map((f) => f + "");
      this.panel.querySelector(".mechanical-values").textContent =
        `${this.state.noise ? "Hiss source · unvoiced" : "Buzz source · voiced"} · pitch pedal ${Math.round(this.state.pitch)} Hz · bar height is each key’s filter gain`;
    } else if (this.id === "daisy") {
      values = Array.from(tractAreas(this.state));
      labels = values.map((v, i) =>
        i === 0 ? "glottis" : i === 23 ? "lips" : "",
      );
      this.panel.querySelector(".mechanical-values").textContent =
        "Tube cross-sectional areas · narrow sections create stronger wave reflections · drag a tube to hear the effect";
    } else if (this.id === "resonators") {
      values = VOWELS[this.state.vowel] || VOWELS.ah;
      labels = ["F1", "F2", "F3"];
      this.panel.querySelector(".mechanical-values").textContent =
        `Source pitch ${Math.round(this.state.pitch)} Hz · resonances ${values.join(" / ")} Hz`;
    } else {
      this.panel.querySelector(".mechanical-values").textContent =
        "Each column is a moment in time. Brightness uses a log scale to reveal quiet bands. Paint or erase a band, then play your edit.";
      return;
    }
    const maximum = Math.max(1, ...values),
      width = 680 / values.length;
    ctx.font = "14px sans-serif";
    ctx.textAlign = "center";
    values.forEach((value, index) => {
      const height = (value / maximum) * 100;
      ctx.fillStyle = "#a7431e";
      ctx.fillRect(20 + index * width, 115 - height, width - 5, height);
      ctx.fillStyle = "#474c3e";
      ctx.fillText(labels[index], 20 + (index + 0.5) * width, 139);
    });
  }
}
