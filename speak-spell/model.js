import * as THREE from "three";
import { lightStudio, moldedPlastic } from "../artificial-voice/materials.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export const KEY_ROWS = [
  [
    "OFF",
    "GO",
    "REPLAY",
    "REPEAT",
    "CLUE",
    "MYSTERY",
    "CODE",
    "LETTER",
    "SAY IT",
    "ON",
  ],
  "ABCDEFGHIJ".split(""),
  "KLMNOPQRST".split(""),
  ["U", "V", "W", "X", "Y", "Z", "'", "MODULE", "ERASE", "ENTER"],
];
const TOP_LABELS = [
  "",
  "",
  "REPLAY",
  "REPEAT",
  "CLUE",
  "MYSTERY\nWORD",
  "SECRET\nCODE",
  "LETTER",
  "SAY\nIT",
  "SPELL",
];
const SYMBOLS = {
  REPLAY: "↩",
  REPEAT: "//",
  CLUE: "—",
  MYSTERY: "?",
  CODE: "◆",
  LETTER: "??",
  "SAY IT": "◡",
  MODULE: "#",
  ERASE: "⌫",
  ENTER: "↑",
};

export class SpeakSpellModel {
  constructor(container, onKey, onChip) {
    this.container = container;
    this.onKey = onKey;
    this.onChip = onChip;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(37, 1, 0.1, 80);
    this.camera.position.set(0, 0.1, 17.2);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    container.append(this.renderer.domElement);
    this.renderer.domElement.setAttribute(
      "aria-label",
      "Interactive 3D Speak and Spell. Drag to rotate. Select its keys to speak.",
    );
    this.renderer.domElement.setAttribute("role", "img");
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.enableDamping = true;
    this.controls.minPolarAngle = 0.45;
    this.controls.maxPolarAngle = 2.5;
    this.controls.rotateSpeed = 0.6;
    lightStudio(this.scene, 0.72);
    this.scene.add(new THREE.HemisphereLight(0xfff6e4, 0x77716d, 1.05));
    const light = new THREE.DirectionalLight(0xffffff, 3.0);
    light.position.set(-5, 8, 12);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.camera.left = -11;
    light.shadow.camera.right = 11;
    light.shadow.camera.top = 9;
    light.shadow.camera.bottom = -8;
    light.shadow.normalBias = 0.035;
    this.scene.add(light);
    const fill = new THREE.DirectionalLight(0xffba84, 0.9);
    fill.position.set(6, -2, 5);
    this.scene.add(fill);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 30),
      new THREE.ShadowMaterial({ opacity: 0.14 }),
    );
    shadow.position.z = -1;
    shadow.receiveShadow = true;
    this.scene.add(shadow);
    this.root = new THREE.Group();
    this.root.rotation.set(0.1, -0.28, -0.035);
    this.scene.add(this.root);
    this.front = new THREE.Group();
    this.back = new THREE.Group();
    this.board = new THREE.Group();
    this.root.add(this.back, this.board, this.front);
    this.keys = [];
    this.chips = [];
    this.hitTargets = [];
    this.red = moldedPlastic(0xd63616, 0.36);
    this.yellow = moldedPlastic(0xffd113, 0.46);
    this.blue = moldedPlastic(0x118cba, 0.44);
    this.dark = moldedPlastic(0x191b1a, 0.32);
    this.build();
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.open = 0;
    this.openTarget = 0;
    this.hover = null;
    this.active = null;
    this.presses = new Map();
    this.power = true;
    this.ray = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.down = null;
    container.addEventListener("pointerdown", (e) => {
      this.down = { x: e.clientX, y: e.clientY };
    });
    container.addEventListener("pointermove", (e) => this.pointer(e, false));
    container.addEventListener("pointerleave", () => {
      this.hover = null;
      container.style.cursor = "grab";
    });
    container.addEventListener("pointerup", (e) => {
      if (
        this.down &&
        Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 6
      )
        this.pointer(e, true);
      this.down = null;
    });
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    this.resize();
    this.display("HELLO");
    this.last = performance.now();
    this.render = this.render.bind(this);
    if (this.automatic !== false) this.frame = requestAnimationFrame(this.render);
  }
  box(w, h, d, r, material, parent, x = 0, y = 0, z = 0) {
    let geometry;
    if (d < 0.2 && r > d / 2 && Math.min(w, h) > 0.2) {
      geometry = new THREE.ExtrudeGeometry(
        this.outline(-w / 2, -h / 2, w, h, r),
        { depth: d, bevelEnabled: false, curveSegments: 10 },
      );
      geometry.translate(0, 0, -d / 2);
    } else geometry = new RoundedBoxGeometry(w, h, d, 3, r);
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  canvasPlane(w, h, paint, parent, x, y, z, pw = 1536, ph = 384) {
    const c = document.createElement("canvas");
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext("2d");
    paint(ctx, pw, ph);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return { mesh, texture, ctx, canvas: c };
  }
  outline(x, y, w, h, r) {
    const s = new THREE.Shape();
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  build() {
    const shape = this.outline(-3.45, -4.75, 6.9, 9.5, 0.57);
    const hole = this.outline(-2.43, 3.41, 4.86, 0.98, 0.33);
    shape.holes.push(new THREE.Path(hole.getPoints(32).reverse()));
    const shell = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.44,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.11,
        bevelSegments: 4,
        steps: 1,
      }),
      this.red,
    );
    shell.castShadow = true;
    shell.receiveShadow = true;
    this.front.add(shell);
    const seam = this.outline(-3.425, -4.72, 6.85, 9.44, 0.55);
    seam.holes.push(
      new THREE.Path(
        this.outline(-3.32, -4.63, 6.64, 9.26, 0.49).getPoints(24).reverse(),
      ),
    );
    const lip = new THREE.Mesh(
      new THREE.ExtrudeGeometry(seam, {
        depth: 0.046,
        bevelEnabled: false,
        curveSegments: 16,
      }),
      moldedPlastic(0x8c2918, 0.51),
    );
    lip.position.z = -0.103;
    this.front.add(lip);
    this.box(6.62, 7.95, 0.32, 0.38, this.red, this.back, 0, -0.62, -0.3);
    this.box(
      4.2,
      2.4,
      0.04,
      0.1,
      new THREE.MeshStandardMaterial({ color: 0xc23416, roughness: 0.6 }),
      this.back,
      0,
      -2.8,
      -0.49,
    );
    // Finger grip and recessed slotted fasteners on the battery hatch.
    for (let i = 0; i < 5; i++)
      this.box(
        0.92,
        0.026,
        0.027,
        0.012,
        this.red,
        this.back,
        0,
        -2.0 - i * 0.083,
        -0.522,
      );
    const steel = new THREE.MeshStandardMaterial({
      color: 0x827b6d,
      metalness: 0.86,
      roughness: 0.33,
    });
    const slot = new THREE.MeshStandardMaterial({
      color: 0x292722,
      roughness: 0.7,
    });
    for (const x of [-2.7, 2.7])
      for (const y of [-3.85, 2.75]) {
        const screw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.072, 0.072, 0.04, 12),
          steel,
        );
        screw.rotation.x = Math.PI / 2;
        screw.position.set(x, y, -0.5);
        this.back.add(screw);
        this.box(0.094, 0.014, 0.006, 0.002, slot, this.back, x, y, -0.523);
      }
    this.box(6.9, 1.83, 0.13, 0.12, this.dark, this.front, 0, 2.1, 0.58);
    // Individual ribs expose the recessed speaker grille behind them.
    this.box(
      1.9,
      1.5,
      0.03,
      0.05,
      new THREE.MeshBasicMaterial({ color: 0x080c0c }),
      this.front,
      -2.37,
      2.1,
      0.68,
    );
    const grille = moldedPlastic(0x303333, 0.48);
    for (let i = 0; i < 12; i++)
      this.box(
        2.04,
        0.06,
        0.062,
        0.026,
        grille,
        this.front,
        -2.37,
        1.37 + i * 0.131,
        0.75,
      );
    this.displayCanvas = this.canvasPlane(
      4.26,
      1.13,
      () => {},
      this.front,
      1.05,
      2.1,
      0.672,
      1280,
      320,
    );
    this.box(6.32, 4.98, 0.07, 0.32, this.yellow, this.front, 0, -1.56, 0.59);
    this.box(5.98, 2.78, 0.032, 0.15, this.blue, this.front, 0, -0.9, 0.66);
    const x0 = -2.57,
      dx = 0.573,
      y0 = 0.17,
      dy = 0.615;
    KEY_ROWS.forEach((row, r) =>
      row.forEach((name, col) => {
        const vowel = /^[AEIOU]$/.test(name),
          functionKey = r === 0 || (r === 3 && col > 5);
        const mat = new THREE.MeshStandardMaterial({
          color: vowel ? 0xffdf18 : functionKey ? 0xed512a : 0xf27b27,
          roughness: 0.48,
        });
        const mesh = this.box(
          0.497,
          0.45,
          0.074,
          0.061,
          mat,
          this.front,
          x0 + col * dx,
          y0 - r * dy,
          0.722,
        );
        mesh.userData = { key: name, baseZ: 0.722 };
        this.keys.push(mesh);
        this.hitTargets.push(mesh);
        const mark = SYMBOLS[name] || name;
        const label = this.canvasPlane(
          0.45,
          0.36,
          (c, w, h) => {
            c.fillStyle = "#28271f";
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.font = mark.length > 2 ? "700 69px Arial" : "700 93px Arial";
            c.fillText(mark, w / 2, h / 2 + 3);
          },
          this.front,
          mesh.position.x,
          mesh.position.y,
          0.765,
          192,
          144,
        );
        mesh.userData.label = label.mesh;
      }),
    );
    this.canvasPlane(
      5.96,
      0.34,
      (c, w, h) => {
        c.fillStyle = "#ffed64";
        c.textAlign = "center";
        c.font = "700 38px Arial";
        TOP_LABELS.forEach((t, i) => {
          const lines = t.split("\n");
          lines.forEach((s, j) =>
            c.fillText(
              s,
              ((i + 0.5) * w) / 10,
              lines.length === 1 ? 82 : 42 + j * 44,
            ),
          );
        });
      },
      this.front,
      0,
      0.537,
      0.738,
      2000,
      128,
    );
    this.canvasPlane(
      1.79,
      0.35,
      (c, w, h) => {
        c.fillStyle = "#dc502d";
        c.font = "700 33px Arial";
        c.textAlign = "center";
        ["MODULE", "ERASE", "ENTER"].forEach((s, i) =>
          c.fillText(s, ((i + 0.5) * w) / 3, 47),
        );
        c.fillText("SELECT", w / 6, 87);
      },
      this.front,
      2.0,
      -2.137,
      0.728,
      780,
      128,
    );
    this.canvasPlane(
      5.75,
      1.18,
      (c, w, h) => {
        c.font = "bold 156px Georgia";
        c.fillStyle = "#df3a23";
        c.fillText("Speak", 15, 154);
        c.fillStyle = "#048fc0";
        c.fillText("& Spell", 176, 290);
        c.fillStyle = "#b84a29";
        c.font = "small-caps 51px Georgia";
        c.fillText("Texas Instruments", 836, 177);
        c.font = "27px Arial";
        c.fillText("© TI 1978", 28, 30);
      },
      this.front,
      0,
      -3.03,
      0.664,
      1536,
      330,
    );
    this.buildBoard();
  }
  buildBoard() {
    const pcb = this.box(
      6.1,
      6.9,
      0.1,
      0.12,
      new THREE.MeshStandardMaterial({ color: 0x395e42, roughness: 0.6 }),
      this.board,
      0,
      -0.62,
      -0.03,
    );
    this.board.visible = false;
    const traces = new THREE.Group();
    this.board.add(traces);
    const gold = new THREE.MeshStandardMaterial({
      color: 0xc7a86d,
      roughness: 0.55,
      metalness: 0.65,
    });
    for (let i = 0; i < 15; i++) {
      const x = -2.7 + i * 0.37;
      this.box(0.018, 5.3, 0.009, 0.001, gold, traces, x, -0.5, 0.038);
      this.box(
        1.5,
        0.018,
        0.009,
        0.001,
        gold,
        traces,
        x * 0.6,
        -3.3 + i * 0.39,
        0.038,
      );
    }
    const chips = [
      [
        -1.2,
        0.9,
        1.52,
        1.0,
        "TMC0271NL",
        "Controller",
        "rom",
        "controller",
        40,
      ],
      [1.05, 0.9, 1.65, 1.1, "TMC0281", "Speech chip", "filter", "speech", 28],
      [
        -1.2,
        -1.1,
        1.52,
        1.0,
        "TMC0351NL",
        "16 KB voice ROM",
        "rom",
        "rom1",
        28,
      ],
      [
        1.05,
        -1.1,
        1.52,
        1.0,
        "TMC0352NL",
        "16 KB voice ROM",
        "rom",
        "rom2",
        28,
      ],
    ];
    for (const [x, y, w, h, title, desc, stage, id, pins] of chips) {
      for (const side of [-1, 1])
        for (let i = 0; i < pins / 2; i++)
          this.box(
            0.19,
            0.046,
            0.035,
            0.005,
            new THREE.MeshStandardMaterial({
              color: 0xc1b6a5,
              metalness: 0.75,
              roughness: 0.35,
            }),
            this.board,
            x + side * (w / 2 + 0.065),
            y - h * 0.42 + (i * h * 0.84) / (pins / 2 - 1),
            0.13,
          );
      const chip = this.box(
        w,
        h,
        0.2,
        0.06,
        new THREE.MeshStandardMaterial({
          color: 0x242827,
          roughness: 0.56,
          emissive: 0x000000,
        }),
        this.board,
        x,
        y,
        0.16,
      );
      chip.userData = { stage, id };
      this.hitTargets.push(chip);
      this.chips.push(chip);
      this.canvasPlane(
        w * 0.9,
        h * 0.75,
        (c, pw, ph) => {
          c.fillStyle = "#ddd7c6";
          c.textAlign = "center";
          c.font = "30px monospace";
          c.fillText(title, pw / 2, ph * 0.44);
          c.font = "20px Arial";
          c.fillText(desc, pw / 2, ph * 0.74);
        },
        this.board,
        x,
        y,
        0.266,
        320,
        160,
      );
    }
    const speaker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 0.18, 48),
      new THREE.MeshStandardMaterial({ color: 0x49403a, roughness: 0.8 }),
    );
    speaker.rotation.x = Math.PI / 2;
    speaker.position.set(-1.8, 2.13, 0.13);
    this.board.add(speaker);
    this.canvasPlane(
      2.3,
      0.36,
      (c, w, h) => {
        c.fillStyle = "#efdd9c";
        c.font = "38px monospace";
        c.fillText("TEXAS INSTRUMENTS", 5, 62);
      },
      this.board,
      1.0,
      2.14,
      0.2,
      600,
      100,
    );
  }
  display(word, on = true, segmentMasks = null) {
    this.power = on;
    const { ctx: c, canvas, texture } = this.displayCanvas;
    const w = canvas.width,
      h = canvas.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#10191a";
    c.fillRect(0, 0, w, h);
    const segments = [
      [-0.32, -1, 0.32, -1],
      [0.4, -0.9, 0.4, -0.1],
      [0.4, 0.1, 0.4, 0.9],
      [-0.32, 1, 0.32, 1],
      [-0.4, 0.1, -0.4, 0.9],
      [-0.4, -0.9, -0.4, -0.1],
      [-0.32, 0, -0.04, 0],
      [0.04, 0, 0.32, 0],
      [-0.32, -0.88, -0.05, -0.1],
      [0.32, -0.88, 0.05, -0.1],
      [-0.05, 0.1, -0.32, 0.88],
      [0.05, 0.1, 0.32, 0.88],
      [0, -0.9, 0, -0.1],
      [0, 0.1, 0, 0.9],
    ];
    const glyph = {
      A: [0, 1, 2, 4, 5, 6, 7],
      B: [0, 1, 2, 3, 7, 12, 13],
      C: [0, 3, 4, 5],
      D: [0, 1, 2, 3, 12, 13],
      E: [0, 3, 4, 5, 6, 7],
      F: [0, 5, 4, 6, 7],
      G: [0, 2, 3, 4, 5, 7],
      H: [1, 2, 4, 5, 6, 7],
      I: [0, 3, 12, 13],
      J: [1, 2, 3, 4],
      K: [4, 5, 6, 9, 11],
      L: [3, 4, 5],
      M: [1, 2, 4, 5, 8, 9],
      N: [1, 2, 4, 5, 8, 11],
      O: [0, 1, 2, 3, 4, 5],
      P: [0, 1, 4, 5, 6, 7],
      Q: [0, 1, 2, 3, 4, 5, 11],
      R: [0, 1, 4, 5, 6, 7, 11],
      S: [0, 2, 3, 5, 6, 7],
      T: [0, 12, 13],
      U: [1, 2, 3, 4, 5],
      V: [4, 5, 9, 10],
      W: [1, 2, 4, 5, 10, 11],
      X: [8, 9, 10, 11],
      Y: [8, 9, 13],
      Z: [0, 3, 9, 10],
      0: [0, 1, 2, 3, 4, 5, 9, 10],
      1: [1, 2],
      2: [0, 1, 3, 4, 6, 7],
      3: [0, 1, 2, 3, 7],
      4: [1, 2, 5, 6, 7],
      5: [0, 2, 3, 5, 6, 7],
      6: [0, 2, 3, 4, 5, 6, 7],
      7: [0, 1, 2],
      8: [0, 1, 2, 3, 4, 5, 6, 7],
      9: [0, 1, 2, 3, 5, 6, 7],
      _: [3],
      "-": [6, 7],
    };
    const value = word.toUpperCase().slice(-8).padEnd(8, " ");
    c.lineCap = "round";
    c.lineWidth = 5.5;
    for (let cell = 0; cell < 8; cell++) {
      const lit = on ? glyph[value[cell]] || [] : [];
      segments.forEach((s, i) => {
        const active = segmentMasks ? on && Boolean(segmentMasks[cell] & (1 << i)) : lit.includes(i);
        c.strokeStyle = active ? "#8de9d2" : "#18312d";
        c.shadowColor = "#66e6c2";
        c.shadowBlur = active ? 8 : 0;
        c.beginPath();
        c.moveTo(((cell + 0.5) * w) / 8 + s[0] * 102, h * 0.52 + s[1] * 64);
        c.lineTo(((cell + 0.5) * w) / 8 + s[2] * 102, h * 0.52 + s[3] * 64);
        c.stroke();
      });
    }
    c.shadowBlur = 0;
    texture.needsUpdate = true;
  }
  setOpen(open) {
    this.openTarget = open ? 1 : 0;
  }
  selectStage(stage) {
    this.active = stage;
    this.activeChip = null;
  }
  press(name) {
    this.presses.set(name, performance.now() + 170);
  }
  pointer(event, click) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.mouse.set(
      ((event.clientX - r.left) / r.width) * 2 - 1,
      (-(event.clientY - r.top) / r.height) * 2 + 1,
    );
    this.ray.setFromCamera(this.mouse, this.camera);
    const hits = this.ray
      .intersectObjects(this.hitTargets, false)
      .filter(
        (h) =>
          h.object.parent.visible &&
          (this.open > 0.3
            ? Boolean(h.object.userData.stage)
            : Boolean(h.object.userData.key)),
      );
    this.hover = hits[0]?.object || null;
    this.container.style.cursor = this.hover ? "pointer" : "grab";
    if (click && this.hover) {
      const { key, stage } = this.hover.userData;
      if (key) {
        this.press(key);
        this.onKey(key);
      } else if (stage) this.onChip(stage);
    }
  }
  keyScreenPosition(name) {
    const mesh = this.keys.find((k) => k.userData.key === name);
    if (!mesh) return null;
    const p = mesh.getWorldPosition(new THREE.Vector3()).project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return {
      x: r.left + ((p.x + 1) * r.width) / 2,
      y: r.top + ((-p.y + 1) * r.height) / 2,
    };
  }
  reset() {
    this.controls.reset();
    this.camera.position.set(0, 0.1, 17.2);
    this.controls.target.set(0, 0, 0);
  }
  resize() {
    const w = this.container.clientWidth,
      h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  render(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.open +=
      (this.openTarget - this.open) *
      (this.reducedMotion.matches ? 1 : Math.min(1, dt * 5));
    this.front.position.set(-2.7 * this.open, 0, 1.7 * this.open);
    this.front.rotation.y = -0.64 * this.open;
    this.board.position.x = this.back.position.x = 1.75 * this.open;
    this.board.visible = this.open > 0.03;
    this.root.scale.setScalar(1 - this.open * 0.15);
    for (const key of this.keys) {
      const pressed = this.storyKey === key.userData.key || (this.presses.get(key.userData.key) || 0) > now;
      key.position.z = key.userData.baseZ - (pressed ? 0.043 : 0);
      key.userData.label.position.z = 0.765 - (pressed ? 0.043 : 0);
      key.material.emissive.setHex(this.hover === key ? 0x51220c : 0);
    }
    for (const chip of this.chips)
      chip.material.emissive.setHex(
        (
          this.activeChip
            ? this.activeChip === chip.userData.id
            : this.active === chip.userData.stage
        )
          ? 0x4c2c06
          : 0,
      );
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (this.automatic !== false) this.frame = requestAnimationFrame(this.render);
  }
  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
