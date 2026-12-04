import * as THREE from "three";

function formantControl(index) {
  return {
    label: "F" + (index + 1),
    hint: "Drag up to raise this resonance",
    cursor: "ns-resize",
    parameter: "formant",
    min: [200, 600, 1500][index],
    max: [1100, 3000, 4000][index],
  };
}
const controls = {
  shake: {
    label: "Shake handle",
    hint: "Hold and drag up to shake faster",
    cursor: "ns-resize",
    parameter: "motion",
    min: 0.1,
    max: 1,
  },
  swing: {
    label: "Swing the cord",
    hint: "Hold and drag up to swing faster",
    cursor: "ns-resize",
    parameter: "motion",
    min: 0.1,
    max: 1,
  },
  wind: {
    label: "Pump air",
    hint: "Hold and drag up for more wind",
    cursor: "ns-resize",
    parameter: "breath",
    min: 0,
    max: 1,
  },
  pour: {
    label: "Pour water",
    hint: "Hold and drag up for more flow",
    cursor: "ns-resize",
    parameter: "breath",
    min: 0,
    max: 1,
  },
  immersion: {
    label: "Dip the outlet",
    hint: "Drag down to immerse the outlet",
    cursor: "ns-resize",
    parameter: "immersion",
    min: 0,
    max: 1,
  },
  sunrise: {
    label: "Move the sun",
    hint: "Drag up to bring the dawn",
    cursor: "ns-resize",
    parameter: "sun",
    min: 0,
    max: 1,
  },
  pipe: {
    label: "Play pipe",
    hint: "Hold the key to sound this pipe",
    cursor: "pointer",
  },
  cavity: {
    label: "Cup the mouth",
    hint: "Drag to reshape the mouth cavity and its resonances",
    cursor: "ns-resize",
    parameter: "cavity",
    min: 0,
    max: 1,
  },
  rattle: {
    label: "Reed interrupter",
    hint: "Drag up to disturb the reed for a rolled r",
    cursor: "ns-resize",
    parameter: "rattle",
    min: 0,
    max: 1,
  },
  tube: {
    label: "Shape this tube",
    hint: "Drag up to widen this section",
    cursor: "ns-resize",
    parameter: "tube",
    min: 0.35,
    max: 1.8,
  },
  pump: {
    label: "Squeeze bellows",
    hint: "Hold and drag down to squeeze",
    cursor: "grab",
    parameter: "breath",
    min: 0,
    max: 1,
  },
  mouth: {
    label: "Shape mouth",
    hint: "Drag up to open · down to close",
    cursor: "ns-resize",
    parameter: "mouth",
    min: 0,
    max: 1,
  },
  nose: {
    label: "Nose openings",
    hint: "Drag up to uncover the nose",
    cursor: "ns-resize",
    parameter: "nose",
    min: 0,
    max: 1,
  },
  pitch: {
    label: "Change pitch",
    hint: "Drag up to raise the pitch",
    cursor: "ns-resize",
    parameter: "pitch",
    min: 80,
    max: 300,
  },
  band: {
    label: "Press key",
    hint: "Hold key · drag up for more energy",
    cursor: "pointer",
    parameter: "band",
    min: 0,
    max: 1,
  },
  noise: {
    label: "Buzz / hiss",
    hint: "Press the wrist bar to switch source",
    cursor: "pointer",
  },
  vowel: {
    label: "Sound this tube",
    hint: "Hold to sound this resonator",
    cursor: "pointer",
  },
  cutaway: {
    label: "Lift cover",
    hint: "Click to lift or replace the cover",
    cursor: "grab",
  },
  paint: {
    label: "Paint sound",
    hint: "Draw on the film · Shift erases",
    cursor: "crosshair",
  },
};

function visible(object) {
  for (let parent = object; parent; parent = parent.parent)
    if (!parent.visible) return false;
  return true;
}

const keyPosition = new THREE.Vector3();
const labelOffsets = {
  sistrum: { shake: [-54, 27] },
  bullroarer: { swing: [-16, -46] },
  hydraulis: { wind: [-24, 72], pipe: [0, -44] },
  heron: { pour: [-22, -45], immersion: [25, 45] },
  memnon: { sunrise: [-15, -36] },
  darwin: { mouth: [-27, 63], nose: [-18, -53], pump: [30, -63] },
  kempelen: {
    pump: [14, 52],
    mouth: [-40, 29],
    cavity: [-16, 72],
    nose: [-22, -48],
    rattle: [22, -80],
    cutaway: [0, -45],
  },
  resonators: { vowel: [0, -30] },
  voder: { noise: [48, -43], pitch: [52, 44] },
  pattern: { paint: [0, -56] },
  daisy: { pitch: [-12, -45], tube: [7, 48] },
  formant: { formant: [0, 49] },
};

function makeLeader(container) {
  const line = document.createElement("span");
  line.className = "part-leader";
  line.setAttribute("aria-hidden", "true");
  container.append(line);
  return line;
}

function placeHandle(
  button,
  line,
  width,
  height,
  anchorX,
  anchorY,
  x,
  y,
  shown,
) {
  button.hidden = line.hidden = !shown;
  if (!shown) return;
  const halfWidth =
    button.dataset.part === "pipe" || button.dataset.part === "vowel" ? 18 : 58;
  x = Math.max(halfWidth, Math.min(width - halfWidth, x));
  y = Math.max(21, Math.min(height - 21, y));
  button.style.left = `${x}px`;
  button.style.top = `${y}px`;
  line.style.left = `${anchorX}px`;
  line.style.top = `${anchorY}px`;
  line.style.width = `${Math.hypot(x - anchorX, y - anchorY)}px`;
  line.style.transform = `rotate(${Math.atan2(y - anchorY, x - anchorX)}rad)`;
}

export class DeviceInteraction {
  constructor(model) {
    this.model = model;
    this.canvas = model.renderer.domElement;
    this.drag = null;
    this.hover = null;
    this.parameters = {};
    this.tooltip = document.createElement("div");
    this.tooltip.className = "device-tooltip";
    this.tooltip.hidden = true;
    model.container.append(this.tooltip);
    this.handles = [];
    this.highlightMaterials = new Map();
    for (const object of model.targets) {
      // Give each touchable part its own highlight, without tinting shared wood or brass.
      if (object.material?.emissive) {
        object.material = object.material.clone();
        this.highlightMaterials.set(object, object.material.emissive.clone());
      }
    }
    this.makeHandles();
    this.canvas.addEventListener(
      "pointerdown",
      (event) => {
        const hit = this.pick(event);
        if (!hit) return;
        event.stopImmediatePropagation();
        this.begin(event, hit.object, hit.uv);
      },
      true,
    );
    this.canvas.addEventListener("pointermove", (event) => this.move(event));
    this.canvas.addEventListener("pointerup", (event) => this.end(event));
    this.canvas.addEventListener("pointercancel", (event) =>
      this.end(event, true),
    );
    this.canvas.addEventListener("lostpointercapture", (event) =>
      this.end(event, true),
    );
    this.canvas.addEventListener("pointerleave", () => {
      if (!this.drag) this.highlight(null);
    });
    window.addEventListener("blur", () => this.end(null, true));
  }

  pick(event) {
    const model = this.model;
    const rect = this.canvas.getBoundingClientRect();
    model.raycaster.setFromCamera(
      new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((event.clientY - rect.top) / rect.height) * 2,
      ),
      model.camera,
    );
    const hits = model.raycaster.intersectObjects(model.root.children, true);
    for (const hit of hits) {
      if (!visible(hit.object)) continue;
      // Rims, fasteners and engravings on a moving part belong to that control.
      for (
        let part = hit.object;
        part && part !== model.root;
        part = part.parent
      ) {
        if (part.userData.action) return { ...hit, object: part };
      }
      if (hit.object.material?.transparent) continue;
      return null;
    }
    return null;
  }

  makeHandles() {
    const groups = new Map();
    for (const object of this.model.targets) {
      const action = object.userData.action;
      if (action === "band") continue;
      const key = ["vowel", "formant", "pipe"].includes(action)
        ? action + object.userData.value
        : action;
      if (!groups.has(key)) groups.set(key, object);
      if (action === "tube" && this.model.kind === "daisy")
        groups.set(key, this.model.parts.sections[12]);
    }
    for (const object of groups.values()) {
      const action = object.userData.action,
        config =
          action === "formant"
            ? formantControl(object.userData.value)
            : controls[action];
      if (!config) continue;
      const button = document.createElement("button");
      button.className = "part-handle";
      button.type = "button";
      button.dataset.part = action;
      button.textContent =
        action === "pipe"
          ? ["C", "D", "E", "G", "A"][object.userData.value]
          : action === "vowel"
            ? object.userData.value
            : action === "mouth" && this.model.kind === "formant"
              ? "Shape resonance"
              : config.label;
      button.setAttribute("aria-label", config.label + ". " + config.hint);
      button.style.cursor = config.cursor;
      this.model.container.append(button);
      button.addEventListener("pointerenter", () => this.highlight(object));
      button.addEventListener("pointerleave", () => {
        if (!this.drag) this.highlight(null);
      });
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.begin(event, object);
      });
      button.addEventListener("pointermove", (event) => this.move(event));
      button.addEventListener("pointerup", (event) => this.end(event));
      button.addEventListener("pointercancel", (event) =>
        this.end(event, true),
      );
      button.addEventListener("lostpointercapture", (event) =>
        this.end(event, true),
      );
      button.addEventListener("keydown", (event) => this.key(event, object));
      button.addEventListener("keyup", (event) => {
        if (
          [
            " ",
            "Enter",
            "ArrowUp",
            "ArrowDown",
            "ArrowLeft",
            "ArrowRight",
          ].includes(event.key)
        )
          this.end();
      });
      button.addEventListener("blur", () => this.end(null, true));
      this.handles.push({
        object,
        button,
        line: makeLeader(this.model.container),
        center: new THREE.Vector3(),
      });
    }
  }

  valueFor(object) {
    const { action, value } = object.userData;
    if (action === "formant") return this.parameters.formants[value];
    if (action === "tube") return this.parameters.tubeWidths[value];
    return action === "band"
      ? this.parameters.bands[value]
      : this.parameters[controls[action]?.parameter] || 0;
  }

  begin(event, object, uv) {
    if (this.drag) return;
    const { action, value } = object.userData;
    const config =
      action === "formant"
        ? formantControl(object.userData.value)
        : controls[action];
    this.drag = {
      object,
      action,
      config,
      startY: event?.clientY || 0,
      startValue: this.valueFor(object),
      moved: false,
      target: event?.currentTarget,
      pointerId: event?.pointerId,
    };
    this.model.controls.enabled = false;
    if (event?.pointerId !== undefined)
      event.currentTarget.setPointerCapture(event.pointerId);
    this.highlight(object);
    this.canvas.style.cursor =
      config.cursor === "grab" ? "grabbing" : config.cursor;
    if (action === "cutaway") return;
    this.model.interact("gesture-start", { action, index: value });
    if (action === "pipe")
      this.model.interact("adjust", { parameter: "pipe", value });
    if (action === "vowel")
      this.model.interact("adjust", { parameter: "vowel", value });
    if (action === "band") this.adjust(Math.max(0.7, this.drag.startValue));
    if (action === "noise")
      this.model.interact("adjust", {
        parameter: "noise",
        value: !this.parameters.noise,
      });
    if (action === "paint" && uv) this.paint(uv, event.shiftKey);
    this.showHint(event, object);
  }

  adjust(value) {
    const { config, object } = this.drag;
    const bounded = Math.max(config.min, Math.min(config.max, value));
    this.model.interact("adjust", {
      parameter: config.parameter,
      value: bounded,
      index: object.userData.value,
    });
  }

  paint(uv, erase) {
    const columns = this.parameters.pattern.length;
    this.model.interact("paint-film", {
      column: Math.min(columns - 1, Math.max(0, Math.floor(uv.x * columns))),
      row: Math.min(49, Math.max(0, Math.floor((1 - uv.y) * 50))),
      erase,
    });
  }

  move(event) {
    if (!this.drag) {
      const hit = this.pick(event);
      this.highlight(hit?.object || null);
      if (hit) this.showHint(event, hit.object);
      return;
    }
    const drag = this.drag;
    const dy = event.clientY - drag.startY;
    drag.moved ||= Math.abs(dy) > 5;
    if (drag.config.parameter) {
      const direction = ["pump", "immersion"].includes(drag.action) ? 1 : -1;
      this.adjust(
        drag.startValue +
          ((direction * dy) / 140) * (drag.config.max - drag.config.min),
      );
    }
    if (drag.action === "paint") {
      const hit = this.pick(event);
      if (hit?.object === drag.object && hit.uv)
        this.paint(hit.uv, event.shiftKey);
    }
    this.showHint(event, drag.object);
  }

  end(event, cancelled = false) {
    if (!this.drag) return;
    const drag = this.drag;
    this.drag = null;
    this.model.controls.enabled = true;
    if (drag.target?.hasPointerCapture?.(drag.pointerId))
      drag.target.releasePointerCapture(drag.pointerId);
    if (drag.action === "cutaway" && !cancelled) this.model.interact("cutaway");
    if (drag.action !== "cutaway")
      this.model.interact("gesture-end", {
        action: drag.action,
        index: drag.object.userData.value,
        original: drag.startValue,
      });
    this.highlight(null);
  }

  key(event, object) {
    if (
      ![
        " ",
        "Enter",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Escape",
      ].includes(event.key)
    )
      return;
    event.preventDefault();
    if (event.key === "Escape") {
      this.end(null, true);
      return;
    }
    if (!this.drag) this.begin(null, object);
    if (event.key.startsWith("Arrow") && this.drag.config.parameter) {
      const config = this.drag.config;
      const direction = ["ArrowUp", "ArrowRight"].includes(event.key) ? 1 : -1;
      this.adjust(
        this.valueFor(object) + (direction * (config.max - config.min)) / 20,
      );
    }
  }

  highlight(object) {
    if (this.hover && this.highlightMaterials.has(this.hover))
      this.hover.material.emissive.copy(
        this.highlightMaterials.get(this.hover),
      );
    this.hover = object;
    if (object?.material?.emissive) object.material.emissive.setHex(0x6c370c);
    this.canvas.style.cursor = object
      ? (object.userData.action === "formant"
          ? formantControl(object.userData.value)
          : controls[object.userData.action]
        ).cursor
      : "grab";
    if (!object) this.tooltip.hidden = true;
    for (const handle of this.handles)
      handle.button.classList.toggle("engaged", handle.object === object);
  }

  showHint(event, object) {
    if (!event) return;
    const rect = this.model.container.getBoundingClientRect();
    const config =
      object.userData.action === "formant"
        ? formantControl(object.userData.value)
        : controls[object.userData.action];
    const number = config.parameter ? this.valueFor(object) : null;
    const value =
      number === null
        ? ""
        : ["pitch", "formant"].includes(config.parameter)
          ? ` · ${Math.round(number)} Hz`
          : ` · ${Math.round(number * 100)}%`;
    this.tooltip.textContent = config.hint + value;
    this.tooltip.hidden = false;
    this.tooltip.style.left =
      Math.min(rect.width - 250, Math.max(8, event.clientX - rect.left + 14)) +
      "px";
    this.tooltip.style.top = Math.max(8, event.clientY - rect.top - 48) + "px";
  }

  draw(parameters) {
    this.parameters = parameters;
    this.model.root.updateMatrixWorld(true);
    const { kind, container, camera } = this.model;
    const width = container.clientWidth,
      height = container.clientHeight;
    let noteCentre = 0,
      noteSpacing = 36,
      noteRow = height;
    if (kind === "hydraulis") {
      const keys = this.model.parts.pipeKeys;
      const projectX = (key) =>
        key.getWorldPosition(keyPosition).project(camera).x;
      noteCentre = (projectX(keys[2]) * 0.5 + 0.5) * width;
      noteSpacing *= Math.sign(projectX(keys[4]) - projectX(keys[0])) || 1;
      for (const pipe of this.model.parts.organPipes) {
        if (!pipe.geometry.boundingBox) pipe.geometry.computeBoundingBox();
        keyPosition.set(0, pipe.geometry.boundingBox.max.y, 0);
        pipe.localToWorld(keyPosition).project(camera);
        noteRow = Math.min(noteRow, (0.5 - keyPosition.y * 0.5) * height - 26);
      }
    }
    for (const handle of this.handles) {
      const action = handle.object.userData.action;
      let shown = visible(handle.object);
      if (this.model.kind === "kempelen") {
        if (["mouth", "nose", "cavity", "rattle"].includes(action))
          shown = !this.model.parts.cover.visible;
        if (action === "cutaway") shown = true;
        if (parameters.guidedArticulation && action === "cavity") shown = false;
        if (parameters.guidedArticulation && action === "rattle")
          shown = parameters.guidedArticulation === "rr";
      }
      // The anchor belongs to the playable surface. Child trim can extend beyond it.
      const geometry = handle.object.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      geometry.boundingBox.getCenter(handle.center);
      if (action === "vowel") handle.center.y = geometry.boundingBox.max.y;
      handle.object.localToWorld(handle.center).project(camera);
      const anchorX = (handle.center.x * 0.5 + 0.5) * width,
        anchorY = (-handle.center.y * 0.5 + 0.5) * height;
      const [dx, dy] = labelOffsets[kind]?.[action] ?? [0, -36];
      let x = anchorX + dx,
        y = anchorY + dy;
      if (kind === "hydraulis" && action === "pipe") {
        // Fan the five notes out in screen space; their leader dots remain on the keys.
        x = noteCentre + (handle.object.userData.value - 2) * noteSpacing;
        y = noteRow;
      }
      if (kind === "kempelen" && action === "cutaway" && parameters.cutaway)
        y = anchorY - 108;
      shown &&=
        handle.center.z < 1 &&
        anchorX > 2 &&
        anchorX < width - 2 &&
        anchorY > 2 &&
        anchorY < height - 2;
      placeHandle(
        handle.button,
        handle.line,
        width,
        height,
        anchorX,
        anchorY,
        x,
        y,
        shown,
      );
      if (action === "cutaway")
        handle.button.textContent = parameters.cutaway
          ? "Replace cover"
          : "Lift cover";
    }
    if (this.hover?.material?.emissive)
      this.hover.material.emissive.setHex(0x6c370c);
  }
}

export function attachCaseHandle(model, toggle) {
  const button = document.createElement("button");
  button.className = "part-handle";
  button.type = "button";
  button.dataset.part = "case";
  button.setAttribute("aria-label", "Open or close the Speak and Spell case");
  for (const type of ["pointerdown", "pointerup"])
    button.addEventListener(type, (event) => event.stopPropagation());
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    toggle();
  });
  model.container.append(button);
  const anchor = new THREE.Vector3();
  const line = makeLeader(model.container);
  return {
    draw() {
      model.root.updateMatrixWorld(true);
      anchor.set(2.8, 1.6, 0.8);
      model.front.localToWorld(anchor);
      anchor.project(model.camera);
      const width = model.container.clientWidth,
        height = model.container.clientHeight;
      const x = (anchor.x * 0.5 + 0.5) * width,
        y = (-anchor.y * 0.5 + 0.5) * height;
      placeHandle(
        button,
        line,
        width,
        height,
        x,
        y,
        x + 60,
        y - 33,
        anchor.z < 1,
      );
      button.textContent = model.openTarget ? "Close case" : "Open case";
    },
  };
}
