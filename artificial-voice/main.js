import {
  mountStudioViews,
  showLiveModel,
  showStudioFallback,
} from "./studio-views.js";
import { earlyIds } from "./early-exhibits.js";
import { mountExhibitPanels } from "./exhibit-panels.js";
import { MechanismInspector } from "./mechanism-inspector.js";
import {
  scoreForCue,
  renderCueScore,
  frameForCue,
  chapterRange,
} from "./story-sequence.js";
import { SpeechLesson } from "./speech-lesson-ui.js";
import { KempelenDemo } from "./kempelen-demo.js";
import { KEMPELEN_VOWELS } from "./kempelen-score.js";
import { addHistoryReferences } from "./history-references.js";
import { mountSpeakTabs } from "./speak-tabs.js";
import { attachCaseHandle } from "./device-interaction.js";
import synthesisText from "./synthesis.js?raw";
import lpcText from "../speak-spell/lpc.js?raw";
import { exhibits as publicExhibits } from "./exhibits.js";
import { MuseumModel } from "./models.js";
import { studioReady } from "./materials.js";
import { MuseumAudio, prepareText } from "./audio.js";
import {
  VoiceSynthesis,
  renderVoice,
  makePattern,
  BAND_FREQUENCIES,
  VOWELS,
} from "./synthesis.js";
import { SpeakSpellModel } from "../speak-spell/model.js";
import { SpeechPlayer } from "../speak-spell/audio.js";
import { textToLpc } from "../speak-spell/text-speech.js";
import rom from "../speak-spell/data/rom.json";
import { renderSpeech } from "../speak-spell/lpc.js";
import publicStory from "./media/story.json";
import publicSoundtrack from "./media/story.mp3?url";

const archive =
  import.meta.env.DEV && new URLSearchParams(location.search).get("archive") === "early"
    ? await import("./archive/tour.js")
    : null;
const exhibits = archive?.exhibits ?? publicExhibits;
const storyData = archive?.storyData ?? publicStory;
const $ = (id) => document.getElementById(id);
const capture = document.body.dataset.capture === "true";
let speakTabs, kempelen, panelViews, storyScore;
let storyRange = { start: 0, end: storyData.duration };
let chapterOnly = false;
const inspectors = [];
let lastInspect = 0;
let spellingWord = "house",
  attempts = 0;
const lessons = new Map();
const lessonActive = (id) =>
  id === "kempelen"
    ? Boolean(kempelen?.source)
    : Boolean(lessons.get(id)?.source);
const audio = new MuseumAudio();
const speech = new SpeechPlayer({ ...rom });
const story = new Audio(archive?.soundtrack ?? publicSoundtrack);
const states = new Map(),
  models = new Map(),
  previews = new Map();
let visible = new Set([exhibits[0].id]),
  textSource = null,
  request = 0,
  lastCue = -1,
  currentId = exhibits[0].id,
  spelling = false,
  typed = "",
  captureTime = 0;
function escape(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
}
function makeState(id) {
  return {
    mode: id,
    pitch: id === "kempelen" ? 330 : id === "voder" ? 140 : 160,
    breath: 0.7,
    motion: 0.45,
    immersion: 0.7,
    sun: 0.2,
    pipe: 0,
    mechanismTime: null,
    mouth: id === "kempelen" ? 0.85 : 0.7,
    cavity: 0.26,
    rattle: 0,
    areaProfile: null,
    guidedArticulation: null,
    resonances: null,
    patternDuration: 2.4,
    patternLoop: true,
    scanPosition: null,
    nose: 0,
    vowel: "ah",
    formants: [...VOWELS.ah],
    tubeWidths: Array(24).fill(1),
    noise: false,
    melody: id === "daisy",
    speed: 1,
    bands: [0.15, 0.3, 0.6, 0.9, 0.7, 0.3, 0.15, 0.08, 0.03, 0.02],
    pattern: makePattern(),
    cutaway: false,
  };
}
const vowelButtons = (id) =>
  `<div class="presets" aria-label="Vowels"><span>Vowels</span>${["ah", "eh", "ee", "oh", "oo"].map((v) => `<button data-vowel="${v}" aria-pressed="${v === "ah"}">${v}</button>`).join("")}</div>`;
function implementation(id) {
  if (id === "speak")
    return lpcText.slice(
      lpcText.indexOf("export function renderSpeech"),
      lpcText.indexOf("export function renderSpeech") + 2400,
    );
  const start = synthesisText.indexOf(
    id === "daisy" ? "  tube(input)" : "  sample()",
  );
  return synthesisText.slice(
    start,
    id === "daisy"
      ? synthesisText.indexOf("  sample()", start)
      : synthesisText.indexOf("export function renderVoice", start),
  );
}
function special(exhibit) {
  const id = exhibit.id;
  if (id === "voder")
    return `<div class="band-controls">${BAND_FREQUENCIES.map((f, i) => `<label>${f}<input aria-label="Voder band ${i + 1}, ${f} hertz" type="range" min="0" max="1" step=".01" value="${makeState(id).bands[i]}" data-band="${i}"></label>`).join("")}</div>`;
  if (id === "pattern")
    return '<canvas class="paint" id="paint-pattern" width="720" height="300" tabindex="0" aria-label="Paint frequencies. Preset vowel buttons offer a keyboard accessible alternative."></canvas><div class="paint-axis"><span>6,000 Hz ↑ frequency ↓ 120 Hz</span><span>Time →</span></div>';
  if (id === "speak")
    return `<div class="keyboard" aria-label="Speak and Spell keyboard">${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"
      .split("")
      .map((v) => `<button data-key="${v}">${v}</button>`)
      .join("")}<button data-key="ENTER">↵</button></div>`;
  if (id === "formant")
    return `<div class="comparison"><article><h3>Voicebanks</h3><p>Early Vocaloid joined recorded sounds and adjusted their pitch and timing. This demo replays one synthesized vowel sample at several pitches.</p><button data-action="sing">Play a sample as notes</button></article><article><h3>Neural voices</h3><p>WaveNet learned to generate the waveform from examples of speech.</p><audio class="archive-audio" controls preload="none" aria-label="Original 2016 WaveNet speech sample" src="https://storage.googleapis.com/gdm-deepmind-com-prod-public/media/media/us-english-wavenet-1.wav"></audio><a href="https://deepmind.google/blog/wavenet-a-generative-model-for-raw-audio/" target="_blank" rel="noopener">Original 2016 audio · DeepMind</a></article></div>`;
  return "";
}
$("exhibits").innerHTML = exhibits
  .map((exhibit) => {
    const id = exhibit.id;
    states.set(id, makeState(id));
    return `<section class="exhibit" id="${id}"><div class="exhibit-grid"><div class="visual"><div class="stage" id="model-${id}"></div><p class="performance-caption" hidden></p><div class="model-tools"><p>${exhibit.instruction}</p><button data-action="reset">Reset view</button></div><canvas class="scope" id="scope-${id}" width="1000" height="100" aria-label="Synthesized waveform"></canvas><div class="scope-label"><span id="scope-label-${id}">Preview waveform</span><span>${id === "speak" ? "LPC · 8,000 samples/s" : "Sound calculated in your browser"}</span></div></div><div class="copy"><p class="date">${exhibit.date} · ${exhibit.name}</p><h2>${exhibit.title}</h2><p class="description">${exhibit.description}</p><div class="controls">${exhibit.controls.map(([key, label, min, max, step, value]) => `<label class="slider">${label}<input type="range" data-param="${key}" aria-label="${escape(exhibit.name + " " + label)}" min="${min}" max="${max}" step="${step}" value="${value}"><output>${key === "pitch" ? value : Math.round(value * 100)}</output></label>`).join("")}</div>${special(exhibit)}<div class="actions"><button class="primary" data-action="play">${id === "pattern" ? "Scan the painting" : id === "daisy" ? "Play Daisy’s melody" : id === "speak" ? "Spell HOUSE" : earlyIds.includes(id) ? "Play sound" : "Play voice"}</button>${id === "kempelen" ? '<button data-action="pump">Hold to squeeze</button><button data-action="cutaway" aria-pressed="false">Lift the cover</button>' : id === "voder" ? '<button data-action="noise" aria-pressed="false">Buzz → Hiss</button>' : id === "pattern" ? '<button data-action="clear">Clear painting</button>' : id === "speak" ? '<button data-action="cutaway" aria-pressed="false">Open the case</button>' : ""}</div>${id === "speak" || earlyIds.includes(id) ? "" : vowelButtons(id)}${["speak", "formant"].includes(id) ? `<form class="phrase-form" data-engine="${id}"><input aria-label="${id === "formant" ? "Text for the rule-based voice" : "Text for the LPC voice"}" maxlength="140" placeholder="Type a letter or phrase…" value="${id === "formant" ? "Can you hear me?" : ""}"><button type="submit">Speak</button></form><p class="result"></p>` : ""}<p class="exhibit-status" id="status-${id}" aria-live="polite"></p><p class="method">${exhibit.method}</p></div></div><details class="read-more"><summary>How it works, historical sources & code</summary><p>${exhibit.detail}</p><details class="source-code"><summary>Read the running synthesis code</summary><pre><code>${escape(implementation(id))}</code></pre></details><div class="citations">${exhibit.sources.map(([label, url]) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`).join("")}<a href="https://github.com/klausbrave/artificial-voice" target="_blank" rel="noopener">Explore the source code</a>${id === "speak" ? '<a href="/speak-spell/" target="_blank">Open the complete Speak & Spell laboratory</a>' : ""}</div></details></section>`;
  })
  .join("");
document.querySelector(".timeline").innerHTML = exhibits
  .map(
    (e) =>
      `<a href="#${e.id}">${e.shortName || (e.id === "resonators" ? "Vowel tubes" : e.id === "formant" ? "Modern voices" : e.name.replace("Texas Instruments ", "").replace("Bell Labs ", "").replace("Kelly–Lochbaum vocal tract", "Daisy Bell").replace("Kempelen’s speaking machine", "Kempelen").replace("Haskins Pattern Playback", "Painted speech"))}</a>`,
  )
  .join("");
if (!capture) mountStudioViews(exhibits, archive?.studioPlate);

function fail(error) {
  $("error").hidden = false;
  $("error").textContent = error.message || String(error);
}
function stopSound(pauseStory = true, stopEmbedded = true) {
  kempelen?.stop();
  for (const lesson of lessons.values()) lesson.stop();
  if (stopEmbedded) speakTabs?.stop();
  request++;
  document
    .querySelectorAll(".archive-audio")
    .forEach((player) => player.pause());
  audio.stop();
  speech.stop();
  if (textSource) {
    textSource.onended = null;
    textSource.stop();
    textSource = null;
  }
  if (pauseStory) {
    story.pause();
    document.querySelectorAll(".performance-caption").forEach((label) => {
      label.hidden = true;
    });
  }
  refresh();
}
function ensureModel(id) {
  if (models.has(id)) return models.get(id);
  const Model = archive?.precursorIds.has(id)
    ? archive.PrecursorModel
    : MuseumModel;
  let model;
  try {
    model =
      id === "speak"
        ? new SpeakSpellModel(
            $("model-speak"),
            (key) => pressKey(key),
            (chip) => {
              story.pause();
              const names = {
                controller: "TMC0271 controller",
                speech: "TMC0281 speech processor",
                rom1: "TMC0351 speech ROM",
                rom2: "TMC0352 speech ROM",
              };
              model.activeChip = chip;
              $("status-speak").textContent = names[chip] || chip;
              speakTabs?.showView(chip === "speech" ? "recipe" : "chips");
              refresh();
            },
          )
        : new Model($("model-" + id), id, (action, value) =>
            interact(id, action, value),
          );
  } catch (error) {
    models.set(id, null);
    showStudioFallback($("model-" + id));
    return null;
  }
  if (id === "speak") {
    model.automatic = false;
    model.display("HELLO");
    model.caseHandle = attachCaseHandle(model, () => toggleCutaway("speak"));
  }
  showLiveModel($("model-" + id), model.renderer.domElement);
  models.set(id, model);
  if (id === "pattern") model.setPattern(states.get(id).pattern);
  return model;
}
function refresh() {
  for (const e of exhibits) {
    const running =
      audio.active === e.id || (e.id === "speak" && speech.playing);
    const btn = $(e.id).querySelector("[data-action=play]");
    btn.textContent = running
      ? "Stop"
      : e.id === "pattern"
        ? "Scan the painting"
        : e.id === "daisy"
          ? "Play Daisy’s melody"
          : e.id === "speak"
            ? "Spell HOUSE"
            : earlyIds.includes(e.id)
              ? "Play sound"
              : "Play voice";
  }
  $("story-play").textContent = story.paused
    ? story.currentTime > 0
      ? "Resume story"
      : "Play story"
    : "Pause";
}
function preview(id) {
  if (id === "speak") {
    previews.set(id, renderSpeech(Uint8Array.from(rom.house.bytes)).pcm);
    return;
  }
  previews.set(id, renderVoice(states.get(id), 0.05, 24000));
}
async function play(id) {
  const was = audio.active === id;
  stopSound();
  if (was) return;
  currentId = id;
  ensureModel(id);
  if (id === "speak") {
    spelling = true;
    spellingWord = "house";
    attempts = 0;
    typed = "";
    models.get(id)?.display("SPELL");
    await speech.play("spell_house");
    $("status-speak").textContent =
      "Spell HOUSE on the toy, then press Enter. The manual’s next word is APPLE.";
  } else await audio.play(id, states.get(id));
  refresh();
}
function sync(id) {
  const state = states.get(id);
  preview(id);
  if (audio.active === id) audio.update(state);
  $(id)
    .querySelectorAll("[data-param]")
    .forEach((input) => {
      input.value = state[input.dataset.param];
      input.nextElementSibling.value =
        input.dataset.param === "pitch"
          ? Math.round(input.value)
          : Math.round(input.value * 100);
    });
  $(id)
    .querySelectorAll("[data-vowel]")
    .forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.vowel === state.vowel),
      ),
    );
  $(id)
    .querySelectorAll("[data-band]")
    .forEach(
      (input) => (input.value = state.bands[Number(input.dataset.band)]),
    );
  if (id === "pattern") {
    models.get(id)?.setPattern(state.pattern);
    drawPainting(0);
  }
}
function toggleCutaway(id) {
  story.pause();
  const state = states.get(id);
  state.cutaway = !state.cutaway;
  ensureModel(id)?.setOpen?.(state.cutaway);
  const button = $(id).querySelector("[data-action=cutaway]");
  button.setAttribute("aria-pressed", String(state.cutaway));
  button.textContent = state.cutaway
    ? id === "speak"
      ? "Close the case"
      : "Replace the cover"
    : id === "speak"
      ? "Open the case"
      : "Lift the cover";
  refresh();
}
function setVowel(id, vowel) {
  story.pause();
  const state = states.get(id);
  state.vowel = vowel;
  state.areaProfile = null;
  state.resonances = null;
  if (id === "kempelen") {
    kempelen?.stop();
    Object.assign(
      state,
      KEMPELEN_VOWELS[{ ah: "a", eh: "e", ee: "i", oh: "o", oo: "u" }[vowel]],
      { nose: 0, rattle: 0, breath: 0.8 },
    );
  }
  if (id === "formant") state.formants = [...VOWELS[vowel]];
  if (id === "pattern") state.pattern = makePattern(vowel);
  if (id === "voder") {
    const centres = {
      ah: [730, 1090],
      eh: [530, 1840],
      ee: [270, 2290],
      oh: [570, 840],
      oo: [300, 870],
    }[vowel];
    state.bands = BAND_FREQUENCIES.map((f) =>
      Math.max(
        0.03,
        ...centres.map((c) => Math.exp(-(((f - c) / (c * 0.35)) ** 2))),
      ),
    );
  }
  sync(id);
  if (audio.active !== id) play(id).catch(fail);
}
async function pressKey(key) {
  kempelen?.stop();
  for (const lesson of lessons.values()) lesson.stop();
  story.pause();
  audio.stop();
  currentId = "speak";
  ensureModel("speak");
  if (/^[A-Z]$/.test(key)) {
    typed = (typed + key).slice(-8);
    models.get("speak")?.display(typed);
    await speech.enqueue("letter_" + key);
  } else if (key === "ENTER") {
    if (spelling) {
      const answer = typed.toLowerCase();
      if (!answer) return;
      typed = "";
      models.get("speak")?.display("");
      if (answer === spellingWord) {
        attempts = 0;
        const completed = spellingWord;
        spellingWord = completed === "house" ? "apple" : "house";
        await speech.enqueue("correct");
        await speech.enqueue("spell_" + spellingWord);
        $("status-speak").textContent =
          `Correct. ${completed.toUpperCase()}. Now spell ${spellingWord.toUpperCase()}.`;
      } else {
        attempts++;
        if (attempts >= 2 && spellingWord === "apple") {
          await speech.enqueue("apple_correction");
          attempts = 0;
          $("status-speak").textContent =
            "The correct spelling is A · P · P · L · E. Try APPLE again.";
        } else {
          await speech.enqueue("wrong_again");
          await speech.enqueue("spell_" + spellingWord);
          $("status-speak").textContent =
            `Try ${spellingWord.toUpperCase()} again. Every key speaks its letter.`;
        }
      }
    }
  } else if (key === "ERASE") {
    typed = typed.slice(0, -1);
    models.get("speak")?.display(typed);
  } else if (key === "OFF") {
    stopSound();
    models.get("speak")?.display("");
  } else if (key === "ON") {
    models.get("speak")?.display("HELLO");
    await speech.play("hello");
  } else if (["GO", "REPLAY", "REPEAT"].includes(key)) await play("speak");
  else if (key === "LETTER") {
    spelling = false;
    typed = "";
    $("status-speak").textContent = "Letter mode. Press any letter.";
  }
  refresh();
}
async function speakText(form) {
  const text = form.querySelector("input").value.trim();
  if (!text) return;
  stopSound();
  spelling = false;
  const token = request;
  const button = form.querySelector("button"),
    result = form.nextElementSibling;
  button.disabled = true;
  result.textContent = "Preparing the voice…";
  try {
    await audio.ready();
    if (form.dataset.engine === "formant") {
      const buffer = await prepareText(
        text,
        audio.context,
        Math.round(states.get("formant").pitch / 3),
      );
      if (token !== request) return;
      textSource = audio.context.createBufferSource();
      textSource.buffer = buffer;
      textSource.connect(audio.analyser);
      textSource.start();
      textSource.onended = () => {
        textSource = null;
      };
      result.textContent = "Rule-based eSpeak/meSpeak synthesis.";
    } else {
      const bytes = await textToLpc(text, audio.context);
      if (token !== request) return;
      speech.rom.custom = { text, bytes: Array.from(bytes) };
      await speech.play("custom");
      models.get("speak")?.display(text.toUpperCase().slice(0, 8));
      result.textContent =
        bytes.length.toLocaleString() + " bytes of LPC data.";
    }
  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;
    refresh();
  }
}
async function playVoicebank() {
  stopSound();
  const token = request;
  await audio.ready();
  if (token !== request) return;
  const sample = renderVoice(
    { vowel: states.get("formant").vowel, pitch: 160 },
    0.7,
    24000,
  );
  const buffer = audio.context.createBuffer(1, sample.length, 24000);
  buffer.copyToChannel(sample, 0);
  const sequence = audio.context.createBuffer(
    1,
    Math.ceil(audio.context.sampleRate * 3.3),
    audio.context.sampleRate,
  );
  const output = sequence.getChannelData(0),
    notes = [0, 4, 7, 12, 7, 4, 0];
  for (let n = 0; n < notes.length; n++)
    for (let i = 0; i < audio.context.sampleRate * 0.43; i++) {
      const index =
        ((i * 24000) / audio.context.sampleRate) * 2 ** (notes[n] / 12);
      const left = Math.floor(index) % sample.length,
        right = (left + 1) % sample.length,
        blend = index - Math.floor(index);
      output[Math.floor(n * 0.46 * audio.context.sampleRate) + i] =
        (sample[left] * (1 - blend) + sample[right] * blend) *
        Math.min(1, i / 300, (audio.context.sampleRate * 0.43 - i) / 600);
    }
  textSource = audio.context.createBufferSource();
  textSource.buffer = sequence;
  textSource.connect(audio.analyser);
  textSource.start();
  textSource.onended = () => {
    textSource = null;
  };
  $("status-formant").textContent =
    "One vowel sample, replayed at seven pitches.";
}
let directGesture = null;
function interact(id, action, value) {
  const state = states.get(id);
  story.pause();
  if (action === "gesture-start") {
    state.guidedArticulation = null;
    state.mechanismTime = null;
    const keepPlaying = audio.active === id;
    stopSound();
    currentId = id;
    directGesture = { id, keepPlaying };
    if (id === "kempelen" && state.breath < 0.01) state.breath = 0.8;
    audio.play(id, state).then(refresh).catch(fail);
    return;
  }
  if (action === "gesture-end") {
    if (value.action === "band") state.bands[value.index] = value.original;
    if (!directGesture?.keepPlaying) stopSound(false);
    sync(id);
    refresh();
    directGesture = null;
    return;
  }
  if (action === "adjust") {
    if (value.parameter === "band") state.bands[value.index] = value.value;
    else if (value.parameter === "tube")
      state.tubeWidths[value.index] = value.value;
    else if (value.parameter === "formant")
      state.formants[value.index] = value.value;
    else state[value.parameter] = value.value;
    sync(id);
    const label =
      value.parameter === "tube"
        ? "Tube " + (value.index + 1)
        : value.parameter === "formant"
          ? "F" + (value.index + 1)
          : value.parameter === "band"
            ? "Band " + (value.index + 1)
            : value.parameter;
    const shown =
      typeof value.value === "number"
        ? ["pitch", "formant"].includes(value.parameter)
          ? Math.round(value.value) + " Hz"
          : Math.round(value.value * 100) + "%"
        : String(value.value);
    $("status-" + id).textContent = label + " · " + shown;
    if (value.parameter === "noise")
      $(id)
        .querySelector("[data-action=noise]")
        ?.setAttribute("aria-pressed", String(value.value));
    return;
  }
  if (action === "paint-film") {
    state.pattern[value.column][value.row] = value.erase ? 0 : 1;
    sync(id);
    return;
  }
  if (action === "pump") {
    if (value) {
      stopSound();
      audio.play(id, state).then(refresh).catch(fail);
    } else {
      stopSound();
    }
    return;
  }
  if (action === "cutaway") {
    toggleCutaway(id);
    return;
  }
  if (action === "vowel") {
    setVowel(id, value);
    return;
  }
  if (action === "band") {
    state.bands[value] = state.bands[value] > 0.4 ? 0.05 : 0.9;
    sync(id);
    if (audio.active !== id) play(id).catch(fail);
    return;
  }
  if (action === "noise") {
    state.noise = !state.noise;
    $(id)
      .querySelector("[data-action=noise]")
      .setAttribute("aria-pressed", String(state.noise));
    sync(id);
    if (audio.active !== id) play(id).catch(fail);
    return;
  }
  if (action === "pitch") {
    state.pitch = state.pitch > 180 ? 110 : 230;
    sync(id);
  }
  if (action === "mouth") {
    state.mouth = state.mouth > 0.5 ? 0.2 : 0.9;
    sync(id);
  }
  if (action === "nose") {
    state.nose = 1 - state.nose;
    sync(id);
  }
  if (action === "paint") {
    $("paint-pattern").focus();
    return;
  }
  if (audio.active !== id) play(id).catch(fail);
}
for (const exhibit of exhibits) {
  const id = exhibit.id,
    section = $(id);
  preview(id);
  section.addEventListener("input", (event) => {
    const input = event.target;
    // Text entry must not run the device-control update path on every keystroke.
    if (!input.matches("[data-param], [data-band]")) return;
    kempelen?.stop();
    for (const lesson of lessons.values()) lesson.stop();
    story.pause();
    if (input.dataset.param)
      states.get(id)[input.dataset.param] = Number(input.value);
    if (input.dataset.band)
      states.get(id).bands[Number(input.dataset.band)] = Number(input.value);
    sync(id);
    refresh();
  });
  section.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.vowel) {
      setVowel(id, button.dataset.vowel);
      return;
    }
    if (button.dataset.key) {
      pressKey(button.dataset.key).catch(fail);
      return;
    }
    const action = button.dataset.action;
    if (action === "play") play(id).catch(fail);
    if (action === "cutaway") toggleCutaway(id);
    if (action === "noise") interact(id, "noise");
    if (action === "reset") ensureModel(id)?.reset();
    if (action === "clear") {
      states.get(id).pattern = Array.from({ length: 24 }, () =>
        Array(50).fill(0),
      );
      sync(id);
    }
    if (action === "sing") playVoicebank().catch(fail);
  });
  const phraseForm = section.querySelector(".phrase-form");
  // Pause before the first keystroke, so a narration cue cannot move the page
  // or switch the Speak & Spell panel while someone is entering a phrase.
  phraseForm?.addEventListener("focusin", () => {
    story.pause();
    refresh();
  });
  phraseForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    speakText(event.target);
  });
  const pump = section.querySelector("[data-action=pump]");
  if (pump) {
    pump.addEventListener("pointerdown", (event) => {
      pump.setPointerCapture(event.pointerId);
      interact(id, "pump", true);
    });
    pump.addEventListener("pointerup", () => interact(id, "pump", false));
    pump.addEventListener("pointercancel", () => interact(id, "pump", false));
    pump.addEventListener("keydown", (event) => {
      if ([" ", "Enter"].includes(event.key) && !event.repeat) {
        event.preventDefault();
        interact(id, "pump", true);
      }
    });
    pump.addEventListener("keyup", () => interact(id, "pump", false));
  }
}
for (const exhibit of exhibits) {
  const section = $(exhibit.id);
  const extra = document.createElement("details");
  extra.className = "fine-controls";
  const summary = document.createElement("summary");
  summary.textContent = "Fine controls";
  extra.append(summary);
  const controls = section.querySelector(".controls");
  controls.before(extra);
  extra.append(controls);
  const bands = section.querySelector(".band-controls");
  if (bands) extra.append(bands);
  for (const selector of [".keyboard", ".actions", ".presets"]) {
    const group = section.querySelector(selector);
    if (group) extra.append(group);
  }
  if (exhibit.id === "speak") extra.before(section.querySelector(".actions"));
}
const paint = $("paint-pattern");
let painting = false;
function drawAt(event) {
  const r = paint.getBoundingClientRect();
  const columns = states.get("pattern").pattern.length;
  const x = Math.max(
      0,
      Math.min(
        columns - 1,
        Math.floor(((event.clientX - r.left) / r.width) * columns),
      ),
    ),
    y = Math.max(
      0,
      Math.min(49, Math.floor(((event.clientY - r.top) / r.height) * 50)),
    );
  const state = states.get("pattern");
  state.pattern[x][y] = event.shiftKey ? 0 : 1;
  sync("pattern");
}
paint.addEventListener("pointerdown", (event) => {
  story.pause();
  for (const lesson of lessons.values()) lesson.stop();
  painting = true;
  paint.setPointerCapture(event.pointerId);
  drawAt(event);
});
paint.addEventListener("pointermove", (event) => {
  if (painting) drawAt(event);
});
paint.addEventListener("pointerup", () => (painting = false));
paint.addEventListener("pointercancel", () => (painting = false));
function drawPainting(time) {
  const ctx = paint.getContext("2d"),
    state = states.get("pattern");
  ctx.fillStyle = "#252d26";
  ctx.fillRect(0, 0, 720, 300);
  for (let x = 0; x < state.pattern.length; x++)
    for (let y = 0; y < 50; y++) {
      ctx.fillStyle = `rgba(231,201,119,${Math.log1p(99 * state.pattern[x][y]) / Math.log(100)})`;
      ctx.fillRect(
        (x * 720) / state.pattern.length,
        y * 6,
        720 / state.pattern.length,
        6,
      );
    }
  if (
    audio.active === "pattern" ||
    lessonActive("pattern") ||
    Boolean(lessons.get("pattern")?.score) ||
    (!story.paused && currentId === "pattern") ||
    (capture && currentId === "pattern")
  ) {
    ctx.fillStyle = "#fff4d0";
    const lesson = lessons.get("pattern");
    const progress =
      (!story.paused || capture) && currentId === "pattern"
        ? state.scanPosition || 0
        : lesson?.score
          ? lesson.position() / lesson.score.duration
          : ((time * state.speed) / 2.4) % 1;
    ctx.fillRect(Math.min(718, progress * 720), 0, 2, 300);
  }
}
function liveSignal(id) {
  return audio.active === id || lessonActive(id) || (id === "formant" && Boolean(textSource));
}
function scope(id, time, active) {
  const canvas = $("scope-" + id),
    ctx = canvas.getContext("2d");
  let samples =
    id === "speak" && speech.playing ? speech.trace.pcm : previews.get(id);
  const isLive = liveSignal(id);
  if (isLive && audio.analyser) {
    samples = new Float32Array(audio.analyser.fftSize);
    audio.analyser.getFloatTimeDomainData(samples);
  }
  ctx.clearRect(0, 0, 1000, 100);
  ctx.strokeStyle = active ? "#a7431e" : "#767961";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  let peak = 0.05;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  for (let x = 0; x < 1000; x++) {
    const cue = storyData.cues[lastCue];
    const rate =
      id === "speak"
        ? 8000
        : (cue?.exhibit === id && cue.sound?.previewSampleRate) || 24000;
    const offset =
      !isLive && active
        ? Math.floor(Math.max(0, time - (cue?.start || 0)) * rate) %
          samples.length
        : 0;
    const width = isLive
      ? samples.length
      : Math.min(samples.length, Math.round(rate * 0.045));
    const index = (Math.floor((x / 1000) * width) + offset) % samples.length;
    const y = 50 - (samples[index] / peak) * 37;
    x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
  $("scope-label-" + id).textContent = active
    ? "Playing waveform"
    : "Preview waveform";
}
function timeLabel(seconds) {
  return (
    Math.floor(seconds / 60) +
    ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0")
  );
}
function cueAt(time) {
  let index = -1;
  for (let i = 0; i < storyData.cues.length; i++) {
    if (storyData.cues[i].start <= time + 0.0001) index = i;
  }
  return index;
}
function applyStory(time, force = false) {
  const index = cueAt(
    chapterOnly ? Math.min(time, storyRange.end - 0.001) : time,
  );
  if (index < 0) return;
  const cue = storyData.cues[index];
  currentId = cue.exhibit;
  if (index !== lastCue || force) {
    lastCue = index;
    document.querySelectorAll(".performance-caption").forEach((label) => {
      label.hidden = true;
    });
    const performance = $(cue.exhibit).querySelector(".performance-caption");
    performance.hidden = !cue.sound;
    performance.textContent = "Listen · " + cue.caption;
    if (capture)
      document
        .querySelectorAll(".exhibit")
        .forEach((section) =>
          section.classList.toggle("film-active", section.id === cue.exhibit),
        );
    const state = states.get(cue.exhibit);
    Object.assign(state, makeState(cue.exhibit));
    for (const previous of storyData.cues.slice(0, index + 1)) {
      if (previous.exhibit === cue.exhibit)
        Object.assign(state, previous.parameters || {});
    }
    sync(cue.exhibit);
    storyScore = scoreForCue(cue);
    if (cue.sound?.preview)
      previews.set(cue.exhibit, Float32Array.from(cue.sound.preview));
    if (cue.sound && !cue.sound.text) {
      previews.set(
        cue.exhibit,
        storyScore
          ? renderCueScore(cue, storyScore)
          : cue.sound.lpc
            ? renderSpeech(Uint8Array.from(rom[cue.sound.lpc].bytes)).pcm
            : renderVoice(
                {
                  mode: cue.exhibit,
                  pitch: cue.exhibit === "voder" ? 140 : 160,
                  ...cue.parameters,
                },
                cue.sound.duration,
                24000,
              ),
      );
    }
    panelViews?.get(cue.exhibit)?.choose("play");
    if (cue.exhibit === "speak") speakTabs?.showPlay();
    ensureModel(cue.exhibit);
    if (storyScore?.pattern) {
      states.get(cue.exhibit).pattern = storyScore.pattern;
      models.get(cue.exhibit)?.setPattern(storyScore.pattern);
    }
    if (cue.exhibit === "speak") {
      models.get("speak")?.setOpen(Boolean(state.cutaway));
      if (capture && models.get("speak"))
        models.get("speak").open = state.cutaway ? 1 : 0;
      models.get("speak")?.display(cue.display || "HELLO");
    }
    const section = $(cue.exhibit),
      container = $("capture-page");
    if (capture && container)
      container.scrollTop =
        section.offsetTop - document.querySelector(".masthead").offsetHeight;
    else
      section.scrollIntoView({
        block: "start",
        behavior: force ? "instant" : "smooth",
      });
    document
      .querySelectorAll(".timeline a")
      .forEach((link) =>
        link.classList.toggle("active", link.hash === "#" + cue.exhibit),
      );
    $("status-" + cue.exhibit).textContent = cue.caption;
  }
  if (storyScore) {
    const elapsed = Math.min(
      storyScore.duration,
      Math.max(0, time - cue.start),
    );
    const frame = frameForCue(cue, storyScore, elapsed);
    const state = states.get(cue.exhibit);
    Object.assign(state, frame.parameters);
    if (cue.exhibit === "kempelen") {
      state.guidedArticulation = frame.cue.symbol;
      kempelen.explanation.textContent = frame.cue.explanation;
      kempelen.seek.value = elapsed / storyScore.duration;
    } else {
      const lesson = lessons.get(cue.exhibit);
      if (lesson) {
        lesson.explanation.textContent = frame.cue.cause;
        lesson.seek.value = elapsed / storyScore.duration;
      }
    }
    if (cue.exhibit === "pattern")
      state.scanPosition = elapsed / storyScore.duration;
  }
  const chapter = exhibits.find((e) => e.id === cue.exhibit).chapter;
  $("story-chapter").textContent =
    (chapterOnly ? "Chapter · " : "Tour · ") +
    exhibits.find((e) => e.id === cue.exhibit).name;
  $("story-jump").value = cue.exhibit;
  document.querySelectorAll(".masthead nav a").forEach((link) => {
    const destination = exhibits.find((item) => item.id === link.hash.slice(1));
    if (destination?.chapter === chapter)
      link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  });
  $("story-time").textContent =
    timeLabel(time - storyRange.start) +
    " / " +
    timeLabel(storyRange.end - storyRange.start);
  $("story-seek").value = time;
}
$("story-seek").max = storyData.duration;
$("story-time").textContent = "0:00 / " + timeLabel(storyData.duration);
$("story-play").addEventListener("click", async () => {
  if (!story.paused) {
    story.pause();
    refresh();
    return;
  }
  stopSound(false);
  if (
    story.currentTime >= storyRange.end - 0.1 ||
    story.currentTime < storyRange.start
  )
    story.currentTime = storyRange.start;
  lastCue = -1;
  await story.play().catch(fail);
  applyStory(story.currentTime);
  refresh();
});
$("story-seek").addEventListener("input", (event) => {
  stopSound(false);
  story.currentTime = Number(event.target.value);
  applyStory(story.currentTime, true);
  refresh();
});
for (const event of ["play", "pause", "ended"])
  story.addEventListener(event, refresh);
window.addEventListener("keydown", (event) => {
  if (
    event.target.matches("input,textarea,select,button") ||
    event.ctrlKey ||
    event.metaKey
  )
    return;
  if (currentId === "speak" && /^[a-z]$/i.test(event.key))
    pressKey(event.key.toUpperCase()).catch(fail);
  if (currentId === "speak" && event.key === "Enter")
    pressKey("ENTER").catch(fail);
  if (currentId === "speak" && event.key === "Backspace") {
    event.preventDefault();
    pressKey("ERASE").catch(fail);
  }
  if (event.key === "Escape") stopSound();
});
document.querySelectorAll('a[href^="#"]').forEach((link) =>
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    const id = link.hash.slice(1);
    const cue = storyData.cues.find((item) => item.exhibit === id);
    if (!cue) return;
    event.preventDefault();
    stopSound(false);
    setStoryRange(id, chapterOnly);
    story.currentTime = cue.start;
    currentId = id;
    applyStory(cue.start, true);
    history.replaceState(null, "", link.hash);
    refresh();
  }),
);
document.querySelectorAll(".stage").forEach((stage) => {
  stage.addEventListener("pointerdown", () => {
    story.pause();
    refresh();
  });
});
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        visible.add(entry.target.id);
        ensureModel(entry.target.id);
      } else visible.delete(entry.target.id);
    }
  },
  { rootMargin: "100px" },
);
if (!capture) for (const e of exhibits) observer.observe($(e.id));
function draw(time) {
  if (!story.paused && !capture && !story.seeking) {
    if (story.currentTime >= storyRange.end) {
      story.pause();
      story.currentTime = storyRange.end;
    }
    applyStory(Math.min(story.currentTime, storyRange.end - 0.001));
  }
  if (time - lastInspect > 0.12) {
    inspectors.forEach((inspector) => inspector.draw());
    lastInspect = time;
  }
  kempelen?.draw(
    time,
    Boolean(kempelen?.source) ||
      audio.active === "kempelen" ||
      (!story.paused && currentId === "kempelen"),
  );
  for (const lesson of lessons.values()) lesson.draw();
  const ids = capture ? [currentId] : visible;
  for (const id of ids) {
    const model = ensureModel(id),
      state = states.get(id);
    const active =
      liveSignal(id) ||
      (id === "speak" && speech.playing) ||
      ((!story.paused || capture) && currentId === id);
    if (id === "speak") {
      model?.render(time * 1000);
      model?.caseHandle?.draw();
    } else {
      const lesson = lessons.get(id);
      const modelTime =
        id === "pattern" && lesson?.score
          ? (lesson.position() * 2.4) / lesson.score.duration
          : time;
      model?.draw(modelTime, state, active, state.cutaway);
    }
    scope(
      id,
      time,
      active &&
        (!(capture || !story.paused) ||
          Boolean(storyData.cues[lastCue]?.sound)),
    );
  }
  if (ids.has?.("pattern") || currentId === "pattern") drawPainting(time);
}
function frame(time) {
  draw(time / 1000);
  if (!capture) requestAnimationFrame(frame);
}
if (capture) {
  // A film chapter can be sampled first or out of order. Load its stage lighting
  // and surfaces before the first captured frame of any chapter.
  for (const { id } of exhibits) ensureModel(id);
} else {
  requestAnimationFrame(frame);
  ensureModel(exhibits[0].id);
}
drawPainting(0);
window.exhibit = {
  ready: studioReady(),
  seekStoryFrame(time) {
    captureTime = time;
    applyStory(time);
    draw(time);
  },
  states,
  models,
  stop: stopSound,
};
window.dispatchEvent(new Event("exhibit-ready"));

document.querySelectorAll(".archive-audio").forEach((player) =>
  player.addEventListener("play", () => {
    story.pause();
    for (const lesson of lessons.values()) lesson.stop();
    kempelen?.stop();
    audio.stop();
    speech.stop();
    if (textSource) {
      textSource.onended = null;
      textSource.stop();
      textSource = null;
    }
    refresh();
  }),
);

if (!capture) addHistoryReferences(() => stopSound());
speakTabs = mountSpeakTabs((stopEmbedded = true) =>
  stopSound(true, stopEmbedded),
);

kempelen = new KempelenDemo({
  state: states.get("kempelen"),
  audio,
  onAir: () => {
    if (states.get("kempelen").breath < 0.01)
      states.get("kempelen").breath = 0.8;
    play("kempelen").catch(fail);
  },
  beforePlay: () => stopSound(),
  ensureModel: () => {
    currentId = "kempelen";
    return ensureModel("kempelen");
  },
});

for (const id of [...earlyIds, "resonators", "voder", "pattern", "daisy"]) {
  if (!states.has(id)) continue;
  lessons.set(
    id,
    new SpeechLesson({
      id,
      state: states.get(id),
      audio,
      beforePlay: () => stopSound(),
      ensureModel: () => {
        currentId = id;
        return ensureModel(id);
      },
      playKempelen: () => {
        panelViews.get("kempelen").choose("play");
        $("kempelen").scrollIntoView({ block: "start", behavior: "instant" });
        kempelen.input.value = "a. ma. mama.";
        kempelen.panel.querySelector("[data-separate]").checked = false;
        kempelen.panel.querySelector("[data-slow]").checked = true;
        kempelen.play(kempelen.input.value);
      },
      updatePattern: () => {
        ensureModel(id)?.setPattern(states.get(id).pattern);
        drawPainting(0);
      },
    }),
  );
}

function setStoryRange(id, single) {
  chapterOnly = single;
  storyRange = single
    ? chapterRange(storyData, id)
    : { start: 0, end: storyData.duration };
  $("story-seek").min = storyRange.start;
  $("story-seek").max = storyRange.end;
  $("story-full").hidden = !single;
}
async function playChapter(id) {
  stopSound();
  setStoryRange(id, true);
  story.currentTime = storyRange.start;
  lastCue = -1;
  applyStory(story.currentTime, true);
  await story.play().catch(fail);
  refresh();
}
$("story-jump").innerHTML = exhibits
  .map((e) => `<option value="${e.id}">${e.name}</option>`)
  .join("");
$("story-jump").addEventListener("change", (event) => {
  const id = event.target.value;
  stopSound(false);
  setStoryRange(id, chapterOnly);
  story.currentTime = chapterRange(storyData, id).start;
  applyStory(story.currentTime, true);
});
$("story-full").addEventListener("click", () => {
  setStoryRange(currentId, false);
  applyStory(story.currentTime, true);
});
panelViews = mountExhibitPanels(exhibits, playChapter, () => {
  story.pause();
  refresh();
});
for (const id of ["voder", "pattern", "daisy"]) {
  inspectors.push(
    new MechanismInspector(id, states.get(id), panelViews.get(id).inside, () =>
      audio.active === id ? audio.context.sampleRate : 24000,
    ),
  );
}

const initialId = location.hash.slice(1);
if (states.has(initialId)) {
  story.currentTime = chapterRange(storyData, initialId).start;
  requestAnimationFrame(() => applyStory(story.currentTime, true));
}
