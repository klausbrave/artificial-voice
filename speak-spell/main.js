import { mountEmbeddedLaboratory } from "./embedded.js";
import "./presentation.css";
import { SpeakSpellModel, KEY_ROWS } from "./model.js";
import { SpeechPlayer } from "./audio.js";
import { StoryPlayer } from "./story-player.js";
import { renderSpeech } from "./lpc.js";
import rom from "./data/rom.json";
import chapters from "./data/chapters.json";
import references from "./data/references.json";
import chipTables from "./data/tables.json";
import mameLicenseText from "./vendor/mame-LICENSE?raw";
import synthesisSource from "./lpc.js?raw";
import provenanceUrl from "./vendor/README.md?url&no-inline";
import mameLicenseUrl from "./vendor/mame-LICENSE?url&no-inline";
import encoderLicenseUrl from "./vendor/python-wizard-LICENSE?url&no-inline";

import { createLessons } from "./lessons.js";
import { createListeningLab } from "./listening-lab.js";
import { examples } from "./sound-examples.js";
import { textToLpc } from "./text-speech.js";
import { sourceSections } from "./source-view.js";

const storyFiles = import.meta.glob("./media/story-{use,origin,build}.mp3", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
const story = new StoryPlayer(
  chapters,
  chapters.map((chapter) => storyFiles["./media/story-" + chapter.id + ".mp3"]),
);
const guideAudio = story.audio;
const codeFor = sourceSections(synthesisSource);
const $ = (id) => document.getElementById(id);
const sourceUrl = URL.createObjectURL(
  new Blob([synthesisSource], { type: "text/plain" }),
);
document
  .querySelectorAll('a[href="./lpc.js"]')
  .forEach((a) => (a.href = sourceUrl));
document.querySelector('a[href="./vendor/README.md"]').href = provenanceUrl;
$("mame-license").href = mameLicenseUrl;
$("encoder-license").href = encoderLicenseUrl;
window.addEventListener("beforeunload", () => URL.revokeObjectURL(sourceUrl));
const speechRom = { ...rom, ...examples };
const player = new SpeechPlayer(speechRom);
player.addEventListener("error", (event) => error(event.detail));
const stageData = {
  rom: {
    heading: "A whole word in a stream of numbers.",
    copy: "Engineers analyzed a recorded voice into 25 ms frames. Each frame stores an energy level, a pitch period and up to ten filter coefficients. The ROM feeds those bits to the speech chip.",
    label: "Speech waveform · decoded from these bits",
    name: "readFrame(reader, previous)",
  },
  excitation: {
    heading: "A buzz, a hiss, the start of a voice.",
    copy: "A repeating chirp supplies voiced sounds. A noise generator supplies unvoiced sounds. The filter will give these simple sources the resonance of speech.",
    label: "Excitation · before the filter",
    name: "Exciter.sample(period)",
  },
  filter: {
    heading: "Ten stages give the sound its shape.",
    copy: "Reflection coefficients K1–K10 control a lattice filter. Its forward and backward paths shape resonances in the voice. The chip interpolates between frames to move from one sound to the next.",
    label: "Filtered output · before the speaker",
    name: "latticeStep(excitation, energy, k, memory, u)",
  },
  speaker: {
    heading: "Eight thousand samples. Every second.",
    copy: "The chip clips and quantizes the filtered signal for its analogue output. The speaker turns those electrical changes into sound. Here, Web Audio plays the PCM that the same lattice algorithm produces.",
    label: "Speaker output · 8 kHz LPC synthesis",
    name: "clipOutput(sample)",
  },
};
let selectedStage = "excitation",
  view = "signal",
  power = true,
  typed = "",
  mode = "letter",
  target = "cat",
  lastPhrase = "hello",
  clues = 0;
const captureMode = document.body.dataset.capture === "true";
let capturedClock = null;
let storyDemoKey = "", storySceneKey = "";
let phraseRequest = 0;
let guide = false,
  chapterIndex = 0,
  open = false;
const model = new SpeakSpellModel(
  $("device"),
  (key) => pressKey(key),
  (stage) => {
    pauseStory();
    selectStage(stage);
  },
);
const lessons = createLessons({
  playWord: (id) => speak(id),
  stopAudio: () => pauseStory(),
  openChip: (id) => {
    pauseStory();
    open = true;
    model.setOpen(true);
    $("open-case").textContent = "Close the case";
    $("open-case").setAttribute("aria-pressed", "true");
    selectStage(id === "speech" ? "filter" : "rom");
    model.activeChip = id;
    $("device").scrollIntoView({ behavior: "smooth", block: "center" });
    status(
      "1978 US hardware · " +
        {
          controller: "TMC0271NL controller",
          speech: "TMC0281 speech processor",
          rom1: "TMC0351NL voice ROM",
          rom2: "TMC0352NL voice ROM",
        }[id],
    );
  },
});
const listening = createListeningLab({
  speechRom,
  play: (id, raw) => {
    power = true;
    player.raw = raw;
    $("raw").checked = raw;
    player.pitch = 1;
    $("pitch").value = "1";
    $("pitch-value").value = "1.00×";
    model.display(examples[id].text.toUpperCase());
    speak(id);
  },
  stop: () => pauseStory(),
});
for (const id of ["memory-demo", "hardware-demo", "build-demo"]) $(id).addEventListener("click", () => {
  power = true; player.raw = false; $("raw").checked = false;
  speak("cat");
});
function reveal(target) {
  let parent = target?.parentElement;
  while (parent) { if (parent.tagName === "DETAILS") parent.open = true; parent = parent.parentElement; }
}
window.addEventListener("hashchange", () => reveal(document.getElementById(location.hash.slice(1))));
$("device").querySelector(".loading")?.remove();
const status = (text) => ($("device-status").textContent = text);
function error(e) {
  $("audio-error").hidden = false;
  $("audio-error").textContent = e.message || String(e);
  guide = false;
  updateTour();
}
function pauseStory() {
  phraseRequest++;
  model.storyKey = null;
  story.pause();
  lessons.stop();
  player.stop();
  document.body.classList.remove("guiding");
  $("pitch").disabled = false;
  $("raw").disabled = false;
  updateTour();
}
$("phrase-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = $("phrase-input").value.trim();
  if (!text) { $("phrase-result").textContent = "Type a letter or phrase first."; return; }
  pauseStory();
  const request = phraseRequest;
  const button = $("phrase-play");
  button.disabled = true; button.textContent = "Preparing…";
  $("phrase-result").textContent = "Preparing speech locally, then encoding its LPC recipe…";
  try {
    power = true;
    player.context ||= new AudioContext({ latencyHint: "interactive" });
    await player.context.resume();
    const letter = /^[a-z]$/i.test(text) ? 'letter_' + text.toUpperCase() : null;
    const bytes = letter ? Uint8Array.from(rom[letter].bytes) : await textToLpc(text, player.context);
    if (request !== phraseRequest) { $("phrase-result").textContent = "Preparation cancelled. Press Speak to try again."; return; }
    speechRom.custom = { bytes: Array.from(bytes), text };
    player.raw = false; player.pitch = 1; player.speed = 1;
    $("raw").checked = false; $("pitch").value = "1"; $("pitch-value").value = "1.00×";
    model.display(text.toUpperCase().slice(0, 8));
    lastPhrase = "custom";
    await player.play("custom");
    listening.preview("custom", player.trace);
    $("phrase-result").textContent = `${bytes.length.toLocaleString()} LPC bytes · ${player.trace.duration.toFixed(1)} seconds · generated on your device`;
    status("Speaking your phrase through the LPC circuit.");
  } catch (e) {
    $("phrase-result").textContent = e.message || "Could not prepare that phrase. Please try again.";
  } finally { button.disabled = false; button.textContent = "▶ Speak"; }
});
async function speak(id, queued = false) {
  if (!power) return;
  if (!guideAudio.paused || !queued) pauseStory();
  $("audio-error").hidden = true;
  lastPhrase = id;
  if (!examples[id]) { player.raw = false; $("raw").checked = false; }
  try {
    await (queued ? player.enqueue(id) : player.play(id));
  } catch (e) {
    error(e);
  }
}
function displayInput() {
  model.display(
    mode === "code"
      ? typed.replace(/[A-Z]/g, (c) =>
          String.fromCharCode(((c.charCodeAt(0) - 64) % 26) + 65),
        )
      : typed || "READY",
    power,
  );
}
function startSpelling(word = $("word").value) {
  power = true;
  mode = "spell";
  target = word.toUpperCase();
  typed = "";
  clues = 0;
  model.display("SPELL");
  status("Spell the word you hear, then press Enter.");
  speak("spell_" + word.toLowerCase());
}
function checkAnswer() {
  if (mode === "spell" || mode === "mystery") {
    if (typed === target) {
      model.display("CORRECT");
      status("Correct. Press GO for another word.");
      speak("correct", true);
    } else {
      model.display("TRY AGAIN");
      status("Try again, or press CLUE for the next letter.");
      typed = "";
      speak("incorrect", true);
    }
  } else sayTyped();
}
function sayTyped() {
  const id = typed.toLowerCase();
  if (rom[id]) {
    model.display(typed);
    speak(id);
    status("Speaking " + typed + ". Select a stage to follow the synthesis.");
  } else if (typed.length === 1) {
    speak("letter_" + typed);
  } else {
    status(
      "The ROM knows the words in the word bank. Choose one and press Speak.",
    );
    speak("choose");
  }
}
function pressKey(key) {
  model.press(key);
  if (key === "OFF") {
    pauseStory();
    power = false;
    typed = "";
    model.display("", false);
    status("Power off. Press ON to wake the unit.");
    return;
  }
  if (key === "ON") {
    power = true;
    startSpelling();
    return;
  }
  if (!power) {
    status("Power off. Press ON first.");
    return;
  }
  if (/^[A-Z]$/.test(key)) {
    typed = (typed + key).slice(0, 8);
    displayInput();
    speak("letter_" + key, true);
    status(
      mode === "spell" || mode === "mystery"
        ? "Your answer: " + typed + ". Press Enter to check."
        : mode === "code"
          ? "Secret code · each letter shifts forward by one."
          : "Letter mode · type a word, then press SAY IT.",
    );
    return;
  }
  switch (key) {
    case "GO":
      if (mode === "spell" || mode === "mystery") {
        const select = $("word");
        select.selectedIndex =
          (select.selectedIndex + 1) % select.options.length;
        startSpelling();
      } else {
        typed = "";
        startSpelling();
      }
      break;
    case "REPLAY":
      speak(lastPhrase);
      break;
    case "REPEAT":
      speak(
        mode === "spell" || mode === "mystery"
          ? "spell_" + target.toLowerCase()
          : lastPhrase,
      );
      break;
    case "CLUE":
      if (mode !== "spell" && mode !== "mystery") {
        startSpelling();
        break;
      }
      clues = Math.min(target.length, clues + 1);
      model.display(target.slice(0, clues) + "_".repeat(target.length - clues));
      status(
        "Clue: the first " +
          clues +
          " letter" +
          (clues === 1 ? " is " : "s are ") +
          target.slice(0, clues) +
          ".",
      );
      speak("letter_" + target[clues - 1]);
      break;
    case "MYSTERY":
      startSpelling();
      mode = "mystery";
      model.display("_".repeat(target.length));
      status("Mystery word. Listen, type your answer, or press CLUE.");
      break;
    case "CODE":
      mode = "code";
      typed = "";
      model.display("CODE");
      status("Secret code · each letter shifts forward by one.");
      speak("secret");
      break;
    case "LETTER":
      mode = "letter";
      typed = "";
      model.display("LETTER");
      status("Letter mode · press any letter to hear its name.");
      speak("letters");
      break;
    case "SAY IT":
      sayTyped();
      break;
    case "MODULE":
      $("word").selectedIndex =
        ($("word").selectedIndex + 1) % $("word").options.length;
      typed = $("word").value.toUpperCase();
      displayInput();
      status("Selected word: " + typed + ". Press SAY IT to hear it.");
      break;
    case "ERASE":
      typed = typed.slice(0, -1);
      displayInput();
      break;
    case "ENTER":
      checkAnswer();
      break;
    case "'":
      typed = (typed + "'").slice(0, 8);
      displayInput();
      break;
  }
}
const stageReferences = {
  rom: ["wiggins", "encoder", "tables"],
  excitation: ["mame", "tables", "chip-patent"],
  filter: ["mame", "interpolation"],
  speaker: ["mame", "chip-patent"],
};
const chapterReferences = [
  ["wiggins", "ti"],
  ["wiggins"],
  ["chip-patent", "encoder"],
  ["machine", "tables"],
  ["chip-patent", "mame"],
  ["mame", "tables"],
  ["chip-patent", "mame"],
  ["wiggins", "mame"],
];
function showReferences(element, ids) {
  element.replaceChildren(document.createTextNode("Sources · "));
  ids.forEach((id, index) => {
    if (index) element.append(document.createTextNode(" · "));
    const link = document.createElement("a");
    link.href = references[id].url;
    link.textContent = references[id].title;
    link.target = "_blank";
    link.rel = "noopener";
    element.append(link);
  });
}
function selectStage(stage) {
  showReferences($("stage-sources"), stageReferences[stage]);
  selectedStage = stage;
  const data = stageData[stage];
  $("stage-heading").textContent = data.heading;
  $("stage-copy").textContent = data.copy;
  $("scope-label").textContent = data.label;
  $("code-name").textContent = data.name;
  $("coefficients").hidden = stage !== "filter";
  $("rom-bits").hidden = stage !== "rom";
  document
    .querySelectorAll("[data-stage]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.stage === stage)),
    );
  model.selectStage(stage);
  renderCode();
}
function renderCode() {
  const code = codeFor[selectedStage];
  const escape = (s) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const pattern =
    /(\/\/[^\n]*|'[^'\n]*'|\b(?:return|const|let|for|if|else|new|throw)\b|\b\d+(?:\.\d+)?\b)/g;
  let html = "",
    end = 0;
  for (const match of code.matchAll(pattern)) {
    html += escape(code.slice(end, match.index));
    const cls = match[0].startsWith("//")
      ? "comment"
      : /^\d/.test(match[0])
        ? "number"
        : "keyword";
    html += '<span class="' + cls + '">' + escape(match[0]) + "</span>";
    end = match.index + match[0].length;
  }
  $("live-code").innerHTML = html + escape(code.slice(end));
}
function setView(next) {
  view = next;
  for (const name of ["signal", "code"]) {
    $(name + "-tab").setAttribute("aria-selected", String(view === name));
    $(name + "-panel").hidden = view !== name;
  }
}
function formatStoryTime(seconds) {
  const value = Math.max(0, Math.floor(seconds));
  return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
}
function updateStoryProgress() {
  $("story-progress").max = story.duration;
  $("story-progress").value = capturedClock ? capturedClock.total : story.position;
  $("story-time").textContent =
    formatStoryTime(capturedClock ? capturedClock.total : story.position) + " / " + formatStoryTime(story.duration);
  $("story-chapter").textContent = story.complete
    ? "Story complete"
    : story.started
      ? `${story.index + 1}/${chapters.length} · ${chapters[story.index].title}`
      : `1/${chapters.length} · ${chapters[0].title}`;
}
function updateTour() {
  guide = story.started;
  const playing = story.started && !guideAudio.paused && !story.complete;
  $("tour-label").textContent = story.complete
    ? "Replay"
    : playing
      ? "Pause"
      : story.started
        ? "Resume"
        : "Play story";
  $("tour").querySelector(".play-icon").textContent = playing ? "Ⅱ" : "▶";
  $("end-tour").hidden = !story.started;
  document.body.classList.toggle("guiding", playing);
  $("pitch").disabled = playing;
  $("raw").disabled = playing;
  updateStoryProgress();
}
story.addEventListener("change", updateTour);
story.addEventListener("error", (event) => error(event.detail));
story.addEventListener("complete", () =>
  status("Story complete. Try the keys or explore a circuit below."),
);
function showChapter(index, instant = false) {
  chapterIndex = index;
  player.stop();
  lessons.stop();
  guide = true;
  power = true;
  const chapter = chapters[index];
  document.body.classList.add("guiding");
  player.pitch = 1;
  player.speed = 1;
  player.raw = false;
  $("pitch").value = "1";
  $("pitch-value").value = "1.00×";
  $("raw").checked = false;
  $("pitch").disabled = true;
  $("raw").disabled = true;
  $("narration").hidden = false;
  $("chapter-number").textContent =
    "CHAPTER " + (index + 1) + " / " + chapters.length;
  $("chapter-title").textContent = chapter.title;
  $("transcript").textContent = chapter.text;
  document
    .querySelectorAll("#chapters button")
    .forEach((button, i) =>
      button.setAttribute("aria-current", String(i === index)),
    );
  selectStage(chapter.stage);
  if (chapter.id === "build") {
    player.id = "cat";
    player.trace = renderSpeech(Uint8Array.from(rom.cat.bytes));
    player.offset = 0;
    listening.preview("cat", player.trace);
  }
  showReferences($("chapter-sources"), chapter.references || chapterReferences[index] || ["mame"]);
  open = chapter.id === "hardware" || chapter.id === "closing";
  model.setOpen(open);
  $("open-case").setAttribute("aria-pressed", String(open));
  $("open-case").textContent = open ? "Close the case" : "Open the case";
  model.display(chapter.display);
  status("Guided tour · " + chapter.title);
  reveal($(chapter.section));
  if (!captureMode) $(chapter.section).scrollIntoView({
    behavior: instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
  guideAudio.volume = player.volume;
}
story.addEventListener("chapter", () => showChapter(story.index));
async function playChapter(index) {
  phraseRequest++;
  try {
    await story.playChapter(index);
  } catch (e) {
    error(e);
  }
}
$("tour").addEventListener("click", async () => {
  if (!guideAudio.paused) {
    pauseStory();
    return;
  }
  player.stop();
  lessons.stop();
  storyDemoKey = "";
  try {
    phraseRequest++;
    await story.resume();
  } catch (e) {
    error(e);
  }
});
$("end-tour").addEventListener("click", () => playChapter(0));
chapters.forEach((chapter, index) => {
  const b = document.createElement("button");
  b.textContent = chapter.title;
  b.setAttribute("aria-current", String(index === 0));
  b.addEventListener("click", () => playChapter(index));
  $("chapters").append(b);
});
$("open-case").addEventListener("click", () => {
  pauseStory();
  open = !open;
  model.setOpen(open);
  $("open-case").textContent = open ? "Close the case" : "Open the case";
  $("open-case").setAttribute("aria-pressed", String(open));
  status(
    open
      ? "Click a chip to inspect its role. Internal board positions are illustrative."
      : "Letter mode · your keyboard works, too.",
  );
});
$("reset-view").addEventListener("click", () => {
  pauseStory();
  model.reset();
});
document.querySelectorAll("[data-stage]").forEach((b) =>
  b.addEventListener("click", () => {
    pauseStory();
    selectStage(b.dataset.stage);
  }),
);
$("signal-tab").addEventListener("click", () => {
  pauseStory();
  setView("signal");
});
$("code-tab").addEventListener("click", () => {
  pauseStory();
  setView("code");
});
for (const tab of [$("signal-tab"), $("code-tab")])
  tab.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setView(view === "signal" ? "code" : "signal");
      $(view + "-tab").focus();
    }
  });
document.querySelectorAll("[data-sample]").forEach((b) =>
  b.addEventListener("click", () => {
    power = true;
    model.display(b.dataset.sample === "hello" ? "HELLO" : "TRY AGAIN");
    speak(b.dataset.sample);
  }),
);
$("spell-sample").addEventListener("click", () => startSpelling());
$("try-spelling").addEventListener("click", () => startSpelling());
$("say-word").addEventListener("click", () => {
  power = true;
  typed = $("word").value.toUpperCase();
  model.display(typed);
  speak(typed.toLowerCase());
});
$("stop-audio").addEventListener("click", pauseStory);
$("raw").addEventListener("change", () => player.setRaw($("raw").checked));
$("volume").addEventListener(
  "input",
  () => (
    player.setVolume(Number($("volume").value)),
    (guideAudio.volume = Number($("volume").value))
  ),
);
$("pitch").addEventListener("input", () => {
  player.pitch = Number($("pitch").value);
  $("pitch-value").value = player.pitch.toFixed(2) + "×";
});
$("pitch").addEventListener("change", () => {
  if (player.id) {
    const id = player.id;
    if (player.playing) speak(id);
    else {
      player.trace = renderSpeech(Uint8Array.from(speechRom[id].bytes), {
        pitch: player.pitch,
      });
      player.offset = 0;
    }
  }
});
for (const row of KEY_ROWS)
  for (const key of row) {
    const b = document.createElement("button");
    b.textContent = key;
    b.setAttribute("aria-label", key.length === 1 ? "Letter " + key : key);
    b.addEventListener("click", () => pressKey(key));
    $("accessible-keys").append(b);
  }
function pauseForInteraction(event) {
  if (
    event.target.closest("button, input, select, summary, canvas") &&
    !event.target.closest(".masthead, #chapters")
  )
    story.pause();
}
document.addEventListener("pointerdown", pauseForInteraction);
document.addEventListener("click", pauseForInteraction);
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName))
    return;
  if (/^[a-z]$/i.test(e.key)) {
    e.preventDefault();
    document.activeElement?.blur?.();
    pressKey(e.key.toUpperCase());
  } else if (e.key === "Backspace") {
    e.preventDefault();
    pressKey("ERASE");
  } else if (
    e.key === "Enter" &&
    !["BUTTON", "A", "SUMMARY"].includes(document.activeElement?.tagName)
  ) {
    e.preventDefault();
    pressKey("ENTER");
  } else if (e.key === "Escape") {
    pauseStory();
  }
});
player.addEventListener("change", () => {
  $("playing-status").textContent = player.playing
    ? "Speaking"
    : player.offset && player.offset < player.trace?.duration
      ? "Paused"
      : "Ready";
  $("playing-status").classList.toggle("active", player.playing);
  updateTour();
});

const canvas = $("scope"),
  ctx = canvas.getContext("2d"),
  kCanvas = $("coefficient-chart"),
  kc = kCanvas.getContext("2d");
function applyStoryScene(chapter, time, force = false) {
  const scene = [...(chapter.scenes || [])].reverse().find(item => item.start <= time);
  if (!scene) return chapter.section;
  const key = chapter.id + ":" + scene.start;
  if (force || key !== storySceneKey) {
    storySceneKey = key;
    open = Boolean(scene.open);
    model.setOpen(open);
    model.display(scene.display || chapter.display);
    if (scene.preview) {
      player.id = scene.preview;
      player.trace = renderSpeech(Uint8Array.from(speechRom[scene.preview].bytes));
      player.offset = 0;
      listening.preview(scene.preview, player.trace);
    }
    $("open-case").setAttribute("aria-pressed", String(open));
    $("open-case").textContent = open ? "Close the case" : "Open the case";
    if (!captureMode) {
      const focus = scene.phase && window.innerWidth <= 600
        ? [...document.querySelectorAll("[data-lab-stage]")].find(node => node.dataset.labStage === scene.phase)
        : $(scene.section);
      focus?.scrollIntoView({ behavior: force ? "instant" : "smooth", block: "start" });
    }
  }
  return scene.section;
}
function drawScope() {
  const narrationTime = capturedClock ? capturedClock.local : guideAudio.currentTime;
  const narrationPlaying = capturedClock ? true : !guideAudio.paused;
  if (guide && narrationPlaying) {
    const chapter = chapters[chapterIndex];
    if (!captureMode) applyStoryScene(chapter, narrationTime);
    const demo = (chapter.demos || (chapter.demo ? [chapter.demo] : [])).find(d => narrationTime >= d.start && narrationTime < d.start + (d.duration || 3));
    model.storyKey = demo?.key || null;
    if (demo && demo.id !== 'reference') {
      if (player.id !== demo.id) {
        player.id = demo.id;
        player.trace = renderSpeech(Uint8Array.from(speechRom[demo.id].bytes));
      }
      const demoKey = chapterIndex + ":" + demo.start;
      if (examples[demo.id] && storyDemoKey !== demoKey) listening.select(demo.id, Boolean(demo.raw));
      if (demo.display) model.display(demo.display);
      model.storyKey = demo.key || null;
      storyDemoKey = demoKey;
      player.offset = Math.min(
        player.trace.duration,
        narrationTime - demo.start,
      );
    }
  }
  const state = player.state(),
    w = canvas.width,
    h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "#3d453b";
  ctx.setLineDash([5, 9]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (state) {
    const { trace, values, frame, index, time } = state;
    const samples =
      selectedStage === "excitation" ? trace.excitation : trace.pcm;
    const start = Math.min(
      Math.max(0, Math.floor(time * 8000)),
      Math.max(0, samples.length - 256),
    );
    let max = 0.03;
    for (let i = 0; i < 256; i++)
      max = Math.max(max, Math.abs(samples[start + i] || 0));
    ctx.beginPath();
    ctx.strokeStyle = "#eac368";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 256; i++) {
      const x = (i * w) / 255,
        y = h / 2 - ((samples[start + i] || 0) / max) * h * 0.36;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    const pitch = values?.pitch || frame.pitch;
    $("pitch-stat").textContent =
      "PITCH " +
      (pitch ? Math.round((8000 / pitch) * player.pitch) + " Hz" : "—");
    $("frame-stat").textContent = "FRAME " + String(index + 1).padStart(3, "0");
    $("voicing-stat").textContent = frame.kind.toUpperCase();
    $("time-stat").textContent =
      time.toFixed(2) + " s / " + trace.duration.toFixed(2) + " s";
    if (selectedStage === "rom") {
      const bytes = speechRom[player.id]?.bytes || [];
      let bits = "";
      for (let bit = frame.startBit; bit < frame.startBit + frame.bits; bit++)
        bits += (bytes[bit >> 3] >> (bit & 7)) & 1;
      $("bits").textContent = bits.replace(/(.{4})/g, "$1 ");
      $("bit-summary").textContent =
        frame.bits +
        " bits · energy " +
        frame.energy +
        " · " +
        frame.kind +
        " frame";
    }
    if (selectedStage === "filter") {
      kc.clearRect(0, 0, kCanvas.width, kCanvas.height);
      const width = kCanvas.width / 10;
      for (let i = 0; i < 10; i++) {
        const k = (values?.k || frame.k)[i] / 512,
          bar = k * 43,
          x = width * i + width * 0.23;
        kc.fillStyle = k < 0 ? "#267974" : "#b5441c";
        kc.fillRect(x, 66 - Math.max(0, bar), width * 0.54, Math.abs(bar) || 1);
        kc.fillStyle = "#746c60";
        kc.font = "19px monospace";
        kc.textAlign = "center";
        kc.fillText("K" + (i + 1), width * (i + 0.5), 121);
      }
      kc.strokeStyle = "#b7b0a5";
      kc.beginPath();
      kc.moveTo(0, 66);
      kc.lineTo(kCanvas.width, 66);
      kc.stroke();
    }
    if (guide)
      $("tour-progress").value =
        narrationTime / chapters[story.index].duration;
  }
  if (guide && narrationPlaying) {
    $("tour-progress").value = guideAudio.duration
      ? narrationTime / guideAudio.duration
      : 0;
    const chapter = chapters[chapterIndex];
    if (chapter.id === "analysis" && $("analysis").closest("details").open)
      lessons.showFrame(
        Math.floor(narrationTime * 3) % lessons.trace.frames.length,
      );
  }
  updateStoryProgress();
  const chapter = chapters[chapterIndex];
  const demo = narrationPlaying && (chapter.demos || (chapter.demo ? [chapter.demo] : [])).find(d => narrationTime >= d.start && narrationTime < d.start + (d.duration || 3));
  listening.draw(state, player.playing || Boolean(demo), player.id);
  lessons.drawSpeaker(state);
  document.querySelectorAll('[data-build-step]').forEach((step, i) => step.classList.toggle('build-active', guide && chapter.id === 'build' && i === Math.min(2, Math.floor(narrationTime / 4))));
  const labScene = [...(chapter.scenes || [])].reverse().find(scene => scene.start <= narrationTime);
  const labActive = guide && narrationPlaying && labScene?.section === 'recording';
  const nextScene = (chapter.scenes || []).find(scene => scene.start > narrationTime);
  lessons.drawLaboratory(labActive ? {
    phase: labScene.phase || 'record',
    progress: demo ? (narrationTime - demo.start) / demo.duration : (narrationTime - labScene.start) / ((nextScene?.start || chapter.duration) - labScene.start),
    active: labScene.phase === 'analyze' || Boolean(demo),
  } : null, state, player.playing && player.id === 'cat');
  if (!captureMode) requestAnimationFrame(drawScope);
}
const query = new URLSearchParams(location.search);
if (query.has("presentation")) {
  document.body.classList.add("presentation");
  const link = document.createElement("a");
  link.className = "recording-link";
  link.href = "https://speak-spell.hackhumanity.workers.dev/";
  link.textContent = "speak-spell.hackhumanity.workers.dev";
  document.body.append(link);
  const selectPresentation = () => {
    const section = location.hash.slice(1) || "explore";
    document.body.dataset.presentation = section;
    document
      .querySelectorAll(".presentation-active")
      .forEach((node) => node.classList.remove("presentation-active"));
    $(section)?.classList.add("presentation-active");
    model.resize();
  };
  window.addEventListener("hashchange", selectPresentation);
  selectPresentation();
  if (query.has("open")) {
    open = true;
    model.setOpen(true);
    model.open = 1;
    $("open-case").textContent = "Close the case";
    $("open-case").setAttribute("aria-pressed", "true");
  }
  if (query.has("code")) setView("code");
}
player.id = "hello";
player.trace = renderSpeech(Uint8Array.from(rom.hello.bytes));
player.offset = Math.min(0.28, player.trace.duration / 2);
if (query.has("presentation") && query.has("display"))
  model.display(query.get("display"));
reveal(document.getElementById(location.hash.slice(1)));
selectStage(query.has("code") ? "filter" : "excitation");
drawScope();
$("tour").disabled = false;
updateTour();
function seekStoryFrame(total) {
  let start = 0, index = chapters.length - 1;
  for (let i = 0; i < chapters.length; i++) {
    if (total < start + chapters[i].duration) { index = i; break; }
    if (i < chapters.length - 1) start += chapters[i].duration;
  }
  const chapter = chapters[index], local = Math.max(0, total - start);
  capturedClock = { total, local };
  if (story.index !== index || !story.started) {
    story.index = index; story.started = true; story.complete = false;
    showChapter(index, true);
  }
  guide = true;
  $("tour-label").textContent = "Playing the story";
  $("tour").querySelector(".play-icon").textContent = "Ⅱ";
  $("story-chapter").textContent = `${index + 1}/${chapters.length} · ${chapter.title}`;
  const sceneSection = applyStoryScene(chapter, local, true);
  const section = $(sceneSection === "listen" ? "explore" : sceneSection);
  const viewport = $("capture-page");
  viewport.scrollTop += section.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 88;
  model.open = open ? 1 : 0;
  model.automatic = false;
  cancelAnimationFrame(model.frame);
  model.last = total * 1000;
  model.resize();
  drawScope();
  model.render(total * 1000);
}
if (captureMode) { model.automatic = false; cancelAnimationFrame(model.frame); }
window.exhibit = {
  seekStoryFrame,
  player,
  story,
  model,
  pressKey,
  playChapter,
  getState: () => ({
    power,
    typed,
    mode,
    target,
    guide,
    chapterIndex,
    stage: selectedStage,
    view,
    open,
    playing: player.playing,
    id: player.id,
    time: player.time,
    duration: player.trace?.duration,
  }),
};


const starterSource = synthesisSource.replace('import tables from "./data/tables.json";', 'const tables = ' + JSON.stringify(chipTables) + ';');
const starterHtml = `<!doctype html><meta charset="utf-8"><title>Talking toy starter</title>
<style>body{font:20px system-ui;max-width:760px;margin:70px auto;padding:20px;background:#f5f2ea;color:#24201b}button{font:inherit;padding:12px 24px}pre{white-space:pre-wrap;font-size:12px}</style>
<h1>Make something talk.</h1><p>This small example synthesizes “cat” from a short sequence of LPC instructions. It uses a TI-style signal renderer with simplified chip timing and new speech data.</p><button id="play">Play cat</button>
<details><summary>Renderer licence</summary><pre>${mameLicenseText.replaceAll('<', '&lt;')}</pre></details>
<script type="module">${starterSource}
const catBytes = Uint8Array.from(${JSON.stringify(rom.cat.bytes)});
document.querySelector('#play').onclick = async () => {
 const audio = new AudioContext(); await audio.resume();
 const {pcm} = renderSpeech(catBytes);
 const buffer = audio.createBuffer(1,pcm.length,8000); buffer.copyToChannel(pcm,0);
 const source = audio.createBufferSource();source.buffer = buffer;
 const gain=audio.createGain();gain.gain.value=.55;
 source.connect(gain);gain.connect(audio.destination);source.onended=()=>audio.close();source.start();
};
<\/script>`;
const starterUrl = URL.createObjectURL(new Blob([starterHtml], {type:'text/html'}));
$("download-starter").href = starterUrl;
window.addEventListener('beforeunload',()=>URL.revokeObjectURL(starterUrl));

window.dispatchEvent(new Event("exhibit-ready"));

mountEmbeddedLaboratory(pauseStory);
