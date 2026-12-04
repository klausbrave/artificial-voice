import { renderSpeech, clockNoise, SAMPLE_RATE } from "./lpc.js";
import rom from "./data/rom.json";
import reference from "./data/reference.json";
import referenceUrl from "./media/cat-reference.mp3?url&no-inline";
import { createLaboratory } from "./laboratory.js";

export function fullAdder(a, b, carry) {
  const xor = a ^ b;
  return {
    xor,
    and: a & b,
    carryAnd: xor & carry,
    sum: xor ^ carry,
    carry: (a & b) | (xor & carry),
  };
}

export function createLessons({ playWord, openChip, stopAudio }) {
  const byId = (id) => document.getElementById(id);
  const trace = renderSpeech(Uint8Array.from(rom.cat.bytes));
  const recording = new Audio(referenceUrl);
  const laboratory = createLaboratory(reference, trace);
  const fields = byId("frame-fields");
  let register = 0x1fff;
  let ticks = 0;
  const bits = { a: 1, b: 1, carry: 0 };

  function wave(canvas, samples, highlight = -1) {
    const c = canvas.getContext("2d");
    const w = canvas.width,
      h = canvas.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#eee7da";
    c.fillRect(0, 0, w, h);
    if (highlight >= 0) {
      c.fillStyle = "#e6bf9a";
      c.fillRect(
        ((highlight * 200) / samples.length) * w,
        0,
        (200 / samples.length) * w,
        h,
      );
    }
    c.strokeStyle = "#b5441c";
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 0; x < w; x++) {
      const sample =
        samples[
          Math.min(samples.length - 1, Math.floor((x / w) * samples.length))
        ];
      const y = h / 2 - sample * h * 0.45;
      if (x === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  byId("play-reference").addEventListener("click", () => {
    stopAudio();
    laboratory.select('record');
    recording.currentTime = 0;
    recording.play().catch((error) => {
      byId("audio-error").hidden = false;
      byId("audio-error").textContent = error.message;
    });
  });
  byId("play-rebuilt").addEventListener("click", () => {
    recording.pause();
    laboratory.select('rebuild');
    playWord("cat");
  });
  byId("speaker-demo").addEventListener("click", () => {
    recording.pause();
    playWord("cat");
  });
  document
    .querySelectorAll("[data-chip]")
    .forEach((button) =>
      button.addEventListener("click", () => openChip(button.dataset.chip)),
    );

  function showFrame(index) {
    index = Math.max(0, Math.min(trace.frames.length - 1, index));
    byId("frame-select").value = String(index);
    const frame = trace.frames[index];
    byId("frame-position").textContent =
      `${index + 1} / ${trace.frames.length} · ${index * 25} ms`;
    wave(byId("analysis-wave"), trace.pcm, index);
    fields.replaceChildren();
    const values = [
      ["Energy", String(frame.energy), "4 bits"],
      [
        "Pitch",
        frame.pitch ? `${Math.round(SAMPLE_RATE / frame.pitch)} Hz` : "noise",
        "5 bits",
      ],
      [
        "Filter",
        frame.kind === "voiced"
          ? "10 coefficients"
          : frame.kind === "unvoiced"
            ? "4 coefficients"
            : "silence",
        `${frame.bits} bits in this frame`,
      ],
    ];
    for (const [label, value, detail] of values) {
      const row = document.createElement("div");
      const name = document.createElement("span");
      name.textContent = label;
      const output = document.createElement("strong");
      output.textContent = value;
      const small = document.createElement("small");
      small.textContent = detail;
      row.append(name, output, small);
      fields.append(row);
    }
  }
  byId("frame-select").max = String(trace.frames.length - 1);
  byId("frame-select").addEventListener("input", (event) =>
    showFrame(Number(event.target.value)),
  );
  showFrame(12);

  for (let value = 0; value < 8; value++) {
    const a = (value >> 2) & 1,
      b = (value >> 1) & 1,
      carry = value & 1;
    const result = fullAdder(a, b, carry);
    const row = document.createElement("tr");
    row.dataset.inputs = String(value);
    for (const bit of [a, b, carry, result.sum, result.carry]) {
      const cell = document.createElement("td");
      cell.textContent = String(bit);
      row.append(cell);
    }
    byId("truth-rows").append(row);
  }
  function showAdder(a = bits.a, b = bits.b, carry = bits.carry) {
    Object.assign(bits, { a, b, carry });
    const value = fullAdder(a, b, carry);
    for (const [id, result] of [
      ["xor-one", value.xor],
      ["and-one", value.and],
      ["and-two", value.carryAnd],
      ["sum-bit", value.sum],
      ["carry-bit", value.carry],
    ]) {
      byId(id).textContent = String(result);
      byId(id).dataset.on = String(result);
    }
    document.querySelectorAll("[data-bit]").forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(Boolean(bits[button.dataset.bit])),
      );
      button.querySelector("strong").textContent = String(
        bits[button.dataset.bit],
      );
    });
    byId("adder-equation").textContent =
      `${a} + ${b} + ${carry} = ${value.carry}${value.sum}₂`;
    document
      .querySelectorAll("#truth-rows tr")
      .forEach((row) =>
        row.classList.toggle(
          "active",
          Number(row.dataset.inputs) === a * 4 + b * 2 + carry,
        ),
      );
  }
  document.querySelectorAll("[data-bit]").forEach((button) =>
    button.addEventListener("click", () => {
      bits[button.dataset.bit] ^= 1;
      showAdder();
    }),
  );
  showAdder();

  function showRegister() {
    byId("register-bits").replaceChildren();
    for (let bit = 12; bit >= 0; bit--) {
      const cell = document.createElement("span");
      cell.className = [12, 3, 2, 0].includes(bit) ? "tap" : "";
      const number = document.createElement("small");
      number.textContent = String(bit);
      cell.append(
        number,
        document.createTextNode(String((register >> bit) & 1)),
      );
      byId("register-bits").append(cell);
    }
    const taps = [12, 3, 2, 0].map((bit) => (register >> bit) & 1);
    byId("register-feedback").textContent =
      `${taps.join(" ⊕ ")} = ${taps.reduce((a, b) => a ^ b)} · next input bit`;
    byId("register-count").textContent =
      `${ticks} clock steps · current excitation ${register & 1 ? "−64" : "+64"}`;
  }
  function clock(steps) {
    for (let i = 0; i < steps; i++) register = clockNoise(register);
    ticks += steps;
    showRegister();
  }
  byId("clock-bit").addEventListener("click", () => clock(1));
  byId("clock-sample").addEventListener("click", () => clock(20));
  byId("reset-register").addEventListener("click", () => {
    register = 0x1fff;
    ticks = 0;
    showRegister();
  });
  showRegister();

  function drawSpeaker(state) {
    const canvas = byId("speaker-diagram"),
      c = canvas.getContext("2d");
    const sample =
      state?.trace.pcm[
        Math.min(
          state.trace.pcm.length - 1,
          Math.floor(state.time * SAMPLE_RATE),
        )
      ] || 0;
    c.fillStyle = "#171a17";
    c.fillRect(0, 0, 1000, 500);
    c.font = '24px "DM Sans"';
    c.fillStyle = "#ddd7c6";
    c.fillText("Electrical signal", 45, 58);
    c.fillText("Coil + magnet", 350, 58);
    c.fillText("Air pressure", 730, 58);
    c.strokeStyle = "#c8aa68";
    c.lineWidth = 3;
    c.beginPath();
    for (let x = 0; x < 220; x++) {
      const index = Math.max(
        0,
        Math.floor((state?.time || 0) * SAMPLE_RATE) - 220 + x,
      );
      const y = 250 - (state?.trace.pcm[index] || 0) * 100;
      if (x === 0) c.moveTo(45 + x, y);
      else c.lineTo(45 + x, y);
    }
    c.stroke();
    c.strokeStyle = "#858d82";
    c.strokeRect(340, 175, 130, 150);
    c.strokeStyle = "#ca6840";
    for (let i = 0; i < 8; i++) c.strokeRect(430 + i * 8, 208, 5, 84);
    const cone = 600 + sample * 55;
    c.beginPath();
    c.moveTo(490, 215);
    c.lineTo(cone, 115);
    c.lineTo(cone, 385);
    c.lineTo(490, 285);
    c.stroke();
    c.strokeStyle = "#a8c1b4";
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.arc(cone - 95, 250, 170 + i * 55 + sample * 12, -0.7, 0.7);
      c.stroke();
    }
    c.fillStyle = "#a7ada2";
    c.font = '21px "IBM Plex Mono"';
    c.fillText("8,000 samples / second", 340, 450);
  }
  drawSpeaker(null);
  return {
    showFrame,
    showAdder,
    clock,
    drawSpeaker,
    drawLaboratory(storyState, state, playing) {
      if (storyState) laboratory.draw(storyState);
      else if (!recording.paused) laboratory.draw({phase:'record', progress:recording.currentTime / (recording.duration || 1), active:true});
      else if (playing && state?.trace) laboratory.draw({phase:'rebuild', progress:state.time / trace.duration, active:true});
      else laboratory.draw();
    },
    stop: () => recording.pause(),
    trace,
  };
}
