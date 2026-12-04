import { LiveDevice } from "./live.js";
import { SpeakSpellModel } from "../../speak-spell/model.js";
const live = new LiveDevice();
const container = document.getElementById("device-model");
const status = document.getElementById("device-selection");
const stages = {
  controller: "pins",
  speech: "filter",
  rom1: "rom",
  rom2: "rom",
};
const names = {
  controller:
    "TMC0271 controller · represented visually; CPU execution awaits implementation",
  speech: "TMC0281 speech processor · LPC calculation executed in Renode",
  rom1: "TMC0351 speech ROM · represented in the workbench’s packed speech image",
  rom2: "TMC0352 speech ROM · represented in the workbench’s packed speech image",
};
try {
  const model = new SpeakSpellModel(
    container,
    (key) => {
      if (live.connected) live.key(key).catch((error) => live.fail(error));
      else if (["GO", "REPLAY", "REPEAT"].includes(key))
        document.getElementById("play").click();
    },
    () => {
      const id = model.hover?.userData.id;
      if (!stages[id]) return;
      window.dispatchEvent(
        new CustomEvent("renode-stage-select", {
          detail: { stage: stages[id] },
        }),
      );
      model.activeChip = id;
      status.textContent = names[id];
    },
  );
  model.controls.enableZoom = true;
  model.controls.minDistance = 10;
  model.controls.maxDistance = 26;
  model.open = 1;
  model.setOpen(true);
  model.display("HOUSE");
  document.getElementById("device-case").addEventListener("click", () => {
    const open = model.openTarget < 0.5;
    model.setOpen(open);
    document.getElementById("device-case").textContent = open
      ? "Close case"
      : "Open case";
  });
  document
    .getElementById("device-reset")
    .addEventListener("click", () => model.reset());
  window.addEventListener("renode-stage", (event) => {
    const chip = {
      pins: "controller",
      rom: "rom1",
      filter: "speech",
      output: null,
    }[event.detail.stage];
    model.activeChip = chip;
    model.active = event.detail.stage;
    status.textContent =
      names[chip] ||
      "Speaker output · samples exported by the Renode speech calculation";
  });
  window.addEventListener("renode-live-state", (event) => {
    const state = event.detail;
    model.activeChip = state.talking ? "speech" : null;
    model.display(
      live.select.value.replace("letter_", "").toUpperCase().slice(0, 8),
    );
  });
  window.addEventListener("renode-frame", (event) => {
    const frame = event.detail;
    document.getElementById("device-sample").textContent =
      `Sample ${frame.sample} · ROM bit ${frame.rom_bit} · output ${frame.pcm16}`;
  });
} catch (error) {
  status.textContent =
    "The 3D view could not start. The signal inspector below remains available.";
  console.error(error);
}
