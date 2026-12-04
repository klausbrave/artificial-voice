import template from "./panel.html?raw";
import css from "./board.css?inline";
import { HardwareScene } from "./scene.js";
import { BoardMonitor } from "./monitor.js";
import { nets, parts } from "./parts.js";

const hex = (n, width = 2) => n.toString(16).toUpperCase().padStart(width, "0");
const photos = {
  inside: [
    "sas1",
    "Back cover removed, exposing the board, speaker and module.",
  ],
  boards: [
    "sas2",
    "The original logic board, power board and two keyboard switch sheets.",
  ],
  chips: [
    "sas4",
    "Original component side, with the controller beneath the glass display, the speech chip at left and two ROMs at right.",
  ],
};
const chapters = [
  {
    part: "controller",
    net: "control",
    phase: "select",
    title: "The controller selects the speech chip",
    describe: (s) =>
      "The diagnostic has executed " +
      s.controller.cycles +
      " controller phases. R12 selects the speech interface. Four CTL lines carry each command and PDC latches it.",
  },
  {
    part: "rom1",
    net: "serial",
    phase: "address",
    title: "The ROM receives an address",
    describe: (s) =>
      "The controller has sent the address for HOUSE. The memory counter now reads $" +
      hex(s.vsm.address, 4) +
      " in bank " +
      s.vsm.bank +
      ".",
  },
  {
    part: "speech",
    net: "serial",
    phase: "speak",
    samples: 200,
    title: "Bits become a speech frame",
    describe: (s) =>
      "ROM has clocked out the parameters for frame " +
      s.speech.frame +
      ". The ten filter stages use those values to calculate the first " +
      s.speech.sample +
      " output samples.",
  },
  {
    part: "speaker",
    net: "audio",
    phase: "speak",
    samples: 9600,
    title: "The speaker receives the word",
    describe: (s) =>
      "Renode produced " +
      s.speech.sample.toLocaleString() +
      " samples of HOUSE. The waveform shows the signal that you hear.",
  },
];

export function mountHardware(host, port) {
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = "<style>" + css + "</style>" + template;
  const $ = (selector) => root.querySelector(selector);
  const all = (selector) => [...root.querySelectorAll(selector)];
  const make = (tag, value) => {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  };
  let part = "speech",
    signal = null,
    mode = "board",
    state,
    monitor,
    context,
    source,
    closed = false,
    busy = false,
    scene;
  let currentChapter = -1,
    photoId = "chips";
  function error(message) {
    $(".error").textContent = message;
    $(".error").hidden = !message;
  }
  function choose(id, zoom = true) {
    if (!parts[id]) return;
    part = id;
    signal = null;
    if (zoom && ["case", "photo"].includes(mode)) setMode("board");
    scene?.highlight(part, signal);
    if (zoom) scene?.focusPart(part);
    $("#component").value = part;
    $(".part-name").textContent = parts[id].name;
    $(".role").textContent = parts[id].role;
    $(".description").textContent = parts[id].detail;
    showConnections();
    showState();
  }
  function setMode(next) {
    mode = next;
    all("[data-mode]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.mode === mode)),
    );
    const isPhoto = mode === "photo";
    $(".photograph").hidden = !isPhoto;
    $(".canvas").hidden = isPhoto;
    $(".viewport-tools").hidden = isPhoto;
    if (isPhoto) showPhoto(photoId);
    else {
      scene?.setMode(next);
      scene?.highlight(part, signal);
    }
  }
  function showPhoto(id) {
    photoId = id;
    const [file, description] = photos[id];
    const image = $(".photograph img");
    image.alt = description;
    image.src =
      "https://www.bigmessowires.com/wp-content/uploads/2013/09/" +
      file +
      ".jpg";
    all("[data-photo]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.photo === id)),
    );
  }
  function showConnections() {
    const box = $(".connections"),
      detail = $(".net-detail");
    box.replaceChildren();
    detail.replaceChildren();
    const attached = nets.filter((n) => n.ends.includes(part));
    for (const net of attached) {
      const b = make("button", "");
      b.className = "connection";
      const swatch = make("i", "");
      swatch.style.background = net.color;
      b.append(swatch, document.createTextNode(net.name));
      b.setAttribute("aria-pressed", String(signal === net.id));
      b.onclick = () => {
        signal = signal === net.id ? null : net.id;
        scene?.highlight(part, signal);
        if (signal) scene?.trace(signal);
        else scene?.stopTrace();
        showConnections();
      };
      box.append(b);
      if (signal !== net.id) continue;
      detail.append(make("span", net.text), document.createElement("br"));
      for (const id of net.ends.filter((id) => id !== part)) {
        const follow = make("button", parts[id].name + " ↗");
        follow.className = "peer";
        follow.onclick = () => choose(id);
        detail.append(follow);
      }
    }
    if (!signal)
      detail.textContent =
        "Select a signal to highlight its wiring and follow it to another part.";
  }
  function showState() {
    const visual = $(".inside-visual"),
      readouts = $(".readouts");
    visual.replaceChildren();
    readouts.replaceChildren();
    const title = $(".inside-heading");
    if (!state) {
      title.textContent = "Waiting for Renode";
      return;
    }
    const { controller: c, speech: s, vsm } = state;
    const fields = (...items) =>
      readouts.replaceChildren(...items.map((value) => make("span", value)));
    if (part === "speech") {
      title.textContent = "Lattice filter · 10 stages";
      const bars = make("div", "");
      bars.className = "bars";
      bars.setAttribute("aria-label", "Ten live reflection coefficients");
      for (let i = 1; i <= 10; i++) {
        const v = s["k" + i],
          bar = make("i", "");
        bar.title = "K" + i + " = " + v;
        const h = Math.max(1, (Math.abs(v) / 512) * 18);
        bar.style.height = h + "px";
        bar.style.transform = "translateY(" + (v < 0 ? h / 2 : -h / 2) + "px)";
        bars.append(bar);
      }
      visual.append(bars);
      fields(
        "Frame " + s.frame,
        "Energy " + s.energy,
        "Pitch " + s.pitch,
        "PCM " + s.pcm16,
      );
    } else if (part === "controller") {
      title.textContent = "Controller RAM · 144 nibbles";
      const ram = make("div", "");
      ram.className = "ram";
      c.ram.forEach((v, i) => {
        const bit = make("i", "");
        bit.className = v ? "set" : "";
        bit.title = hex(i) + " = " + hex(v, 1);
        ram.append(bit);
      });
      visual.append(ram);
      fields(
        "PC $" + hex(c.pc),
        "A $" + hex(c.a, 1),
        "R $" + hex(c.r, 4),
        "Phase " + c.phase,
      );
    } else if (part === "rom1" || part === "rom2") {
      const bank = part === "rom1" ? 0 : 1,
        addr = (bank << 14) | (vsm.address & 0x3ff0);
      title.textContent = "Memory at $" + hex(addr, 4);
      const bytes = make("div", "");
      bytes.className = "bytes";
      vsm.windows[bank].forEach((byte, i) => {
        const el = make("code", hex(byte));
        el.title = "$" + hex(addr + i, 4);
        if (addr + i === vsm.address) el.className = "active";
        bytes.append(el);
      });
      visual.append(bytes);
      fields(
        "Bank " + bank,
        "DATA " + vsm.data,
        "ROMCLK edges " + vsm.edges,
        vsm.bank === bank ? "Driving bus" : "Idle",
      );
    } else if (part === "speaker") {
      title.textContent = "Speaker waveform";
      const cv = document.createElement("canvas");
      cv.className = "scope";
      cv.width = 460;
      cv.height = 90;
      cv.setAttribute("aria-label", "Waveform of Renode speaker samples");
      visual.append(cv);
      const xy = cv.getContext("2d"),
        values = s.pcm,
        peak = values.reduce((max, v) => Math.max(max, Math.abs(v)), 512);
      xy.beginPath();
      xy.strokeStyle = "#ffaa8f";
      xy.lineWidth = 2;
      values.forEach((v, i) => {
        const x = (i * 459) / Math.max(1, values.length - 1),
          y = 45 - (v * 40) / peak;
        i ? xy.lineTo(x, y) : xy.moveTo(x, y);
      });
      xy.stroke();
      fields(
        "Sample " + s.sample,
        "PCM " + s.pcm16,
        "8,000 Hz",
        s.talking ? "TALK high" : "TALK low",
      );
    } else if (part === "keys") {
      title.textContent = "Keyboard contacts";
      const b = make(
        "button",
        state.rows[8] & 1 ? "Release MYSTERY" : "Press MYSTERY",
      );
      b.onclick = () => operate("key");
      visual.append(b);
      fields(
        "K $" + hex(state.keyboard),
        "Scan $" + hex(c.r & 255),
        "VSS row $" + hex(state.rows[8]),
      );
    } else if (part === "display") {
      title.textContent = "Display drive pins";
      fields(
        "Grids $" + hex(state.grids),
        "Plates $" + hex(state.plates, 4),
        state.filament ? "Filament on" : "Filament off",
      );
    } else if (part === "module") {
      title.textContent = "Cartridge connector";
      fields(
        "Socket empty",
        "Bank 2+",
        "DATA " + vsm.data,
        "ROMCLK " + vsm.edges,
      );
    } else if (part === "clock") {
      title.textContent = "Clock domains";
      fields("LPC 8 kHz", "CPU phases " + c.cycles, "ROM edges " + vsm.edges);
    } else {
      title.textContent = "Power latch";
      fields(
        "R13 " + ((c.r >> 13) & 1),
        "R15 " + ((c.r >> 15) & 1),
        "4 × C cells",
      );
    }
  }
  function report(snapshot) {
    state = snapshot;
    scene?.driveDisplay(snapshot);
    $(".engine").dataset.live = "true";
    $(".engine span").textContent = "Live Renode";
    $(".guide-start").disabled = false;
    $(".stamp").textContent =
      "CPU " +
      state.controller.cycles +
      " phases · speech sample " +
      state.speech.sample;
    all("[data-action]").forEach((b) => (b.disabled = false));
    showState();
  }
  function play(samples) {
    if (!samples.length) return;
    const buffer = context.createBuffer(1, samples.length, 8000);
    buffer.copyToChannel(
      Float32Array.from(samples, (x) => x / 32768),
      0,
    );
    source?.stop();
    source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
  }
  function exitGuide() {
    currentChapter = -1;
    $(".guide").hidden = true;
    $(".stage").classList.remove("guiding");
    scene?.stopTrace();
    $(".guide-start").textContent = "Follow HOUSE →";
  }
  async function operate(action, index) {
    if (busy || closed) return;
    busy = true;
    try {
      error("");
      if (!monitor || !state) {
        monitor?.close();
        const response = await fetch("/hardware/config.json", {
          cache: "no-store",
        });
        if (!response.ok)
          throw Error("The local board configuration could not load.");
        const config = await response.json();
        if (closed) return;
        monitor = new BoardMonitor(port, config);
        const snapshot = await monitor.open();
        if (!closed) report(snapshot);
        return;
      }
      let commands = [];
      if (action === "guide") {
        const chapter = chapters[index];
        if (chapter.part === "speaker") {
          context ||= new AudioContext();
          await context.resume();
        }
        commands = [
          "frontPanel Reset",
          "controller PowerCycle",
          "vsm Reset",
          "speech Reset",
          "controller StepCycles " + monitor.config.phases[chapter.phase],
        ];
        if (chapter.samples)
          commands.push("speech ClockSamples " + chapter.samples);
      }
      if (action === "reset") commands = ["include @" + monitor.config.restart];
      if (action === "step")
        commands = state.speech.talking
          ? ["speech ClockSamples 200"]
          : ["include @" + monitor.config.restart, "speech ClockSamples 200"];
      if (action === "cpu") commands = ["controller StepInstructions 1"];
      if (action === "key")
        commands = ["frontPanel SetKey 8 0 " + !(state.rows[8] & 1)];
      if (action === "play") {
        context ||= new AudioContext();
        await context.resume();
        commands = [
          "include @" + monitor.config.restart,
          "speech ClockSamples 9600",
        ];
      }
      const snapshot = await monitor.inspect(commands);
      if (closed) return;
      report(snapshot);
      if (action === "guide") {
        currentChapter = index;
        const chapter = chapters[index];
        $(".guide").hidden = false;
        $(".stage").classList.add("guiding");
        if (mode !== "board") setMode("board");
        choose(chapter.part, true);
        signal = chapter.net;
        showConnections();
        scene?.highlight(part, signal);
        scene?.trace(signal, index === 2);
        $(".guide-title").textContent = chapter.title;
        $(".guide-caption").textContent = chapter.describe(snapshot);
        $(".guide-count").textContent = index + 1 + " / " + chapters.length;
        $("[data-guide=prev]").disabled = index === 0;
        $("[data-guide=next]").textContent =
          index === chapters.length - 1 ? "Back to board" : "Next →";
        $(".guide-start").textContent = "Restart walkthrough";
        if (chapter.part === "speaker") play(snapshot.speech.pcm);
      } else if (action === "play") play(snapshot.speech.pcm);
    } catch (e) {
      if (closed) return;
      state = null;
      monitor?.close();
      monitor = null;
      showState();
      $(".guide-start").disabled = true;
      exitGuide();
      $(".engine").dataset.live = "false";
      $(".engine span").textContent = "Renode disconnected";
      all("[data-action]").forEach(
        (b) => (b.disabled = b.dataset.action !== "refresh"),
      );
      error(e.message);
      $(".stamp").textContent = "";
    } finally {
      busy = false;
    }
  }
  for (const [id, p] of Object.entries(parts)) {
    const o = make("option", p.name + " · " + p.role);
    o.value = id;
    $("#component").append(o);
  }
  $("#component").onchange = (e) => {
    exitGuide();
    choose(e.target.value);
  };
  all("[data-mode]").forEach(
    (b) =>
      (b.onclick = () => {
        exitGuide();
        setMode(b.dataset.mode);
      }),
  );
  all("[data-photo]").forEach(
    (b) => (b.onclick = () => showPhoto(b.dataset.photo)),
  );
  all("[data-zoom]").forEach(
    (b) =>
      (b.onclick = () => scene?.zoom(b.dataset.zoom === "in" ? 0.72 : 1.38)),
  );
  $("[data-fit]").onclick = () => scene?.fit();
  all("[data-action]").forEach(
    (b) =>
      (b.onclick = () => {
        exitGuide();
        operate(b.dataset.action);
      }),
  );
  $(".guide-start").onclick = () => operate("guide", 0);
  $("[data-guide=prev]").onclick = () =>
    operate("guide", Math.max(0, currentChapter - 1));
  $("[data-guide=next]").onclick = () =>
    currentChapter < chapters.length - 1
      ? operate("guide", currentChapter + 1)
      : finishGuide();
  function finishGuide() {
    exitGuide();
    setMode("board");
    choose("speech", false);
  }
  $("[data-guide=close]").onclick = finishGuide;
  $(".photograph img").onerror = () =>
    error(
      "The teardown photograph needs an internet connection. Its source is linked below the image.",
    );
  try {
    scene = new HardwareScene($(".canvas"), (id) => {
      exitGuide();
      choose(id);
    });
  } catch (e) {
    error("3D rendering failed: " + e.message);
  }
  choose("speech", false);
  operate("refresh");
  return () => {
    closed = true;
    monitor?.close();
    scene?.dispose();
    source?.stop();
    context?.close();
  };
}
