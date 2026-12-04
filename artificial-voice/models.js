import { buildDarwin, drawDarwin } from "./early-models.js";
import { AirCurrent } from "./air-current.js";
import { tractAreas, kempelenMechanism } from "./synthesis.js";
import { DeviceInteraction } from "./device-interaction.js";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { lightStudio, surface } from "./materials.js";
import { bead, turned, vessel } from "./model-forms.js";
import {
  finishSpeakingMachine,
  finishVoder,
  finishPlayback,
  tubeMount,
} from "./instrument-details.js";

const up = new THREE.Vector3(0, 1, 0),
  cordDirection = new THREE.Vector3();
function setCord(cord, x1, y1, x2, y2) {
  cordDirection.set(x2 - x1, y2 - y1, 0);
  cord.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0);
  cord.scale.y = cordDirection.length();
  cord.quaternion.setFromUnitVectors(up, cordDirection.normalize());
}

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...options });
}
function labelTexture(
  text,
  color = "#eee9d8",
  background = "#272a27",
  font = "monospace",
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#9e957e";
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.font = `${Math.min(82, Math.floor(720 / text.length))}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class MuseumModel {
  constructor(container, kind, interact) {
    this.container = container;
    this.kind = kind;
    this.interact = interact;
    this.scene = new THREE.Scene();
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 70);
    this.camera.position.set(8, 5.3, 11.8);
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    container.append(this.renderer.domElement);
    this.renderer.domElement.setAttribute(
      "aria-label",
      "Interactive 3D " +
        kind +
        ". Drag to rotate. Controls are also available beside the model.",
    );
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1, 0);
    this.controls.enablePan = false;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 20;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = 1.65;
    this.controls.enableDamping = true;
    lightStudio(this.scene);
    this.scene.add(new THREE.HemisphereLight(0xfff8e9, 0x6c6152, 0.74));
    const key = new THREE.DirectionalLight(0xfff2db, 2.65);
    key.position.set(-4, 8, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.normalBias = 0.018;
    key.shadow.radius = 5;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xe1edff, 1.45);
    fill.position.set(4, 4, -5);
    this.scene.add(fill);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.ShadowMaterial({ opacity: 0.13 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.12;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.wood = surface("walnut", 0, 0.84, 0.45);
    this.brass = material(0xb39356, { metalness: 0.83, roughness: 0.32 });
    this.bright = material(0xcbb37d, { metalness: 0.86, roughness: 0.23 });
    this.dark = material(0x292723, { roughness: 0.72 });
    this.ivory = material(0xe6ddc6, { roughness: 0.3 });
    this.glass = material(0xa8c9bd, {
      transparent: true,
      opacity: 0.22,
      roughness: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.targets = [];
    this.parts = {};
    this.build(kind);
    this.controls.saveState();
    this.raycaster = new THREE.Raycaster();
    this.directInteraction = new DeviceInteraction(this);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }
  mesh(geometry, mat, position, parent = this.root) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  box(size, position, mat = this.wood, parent = this.root) {
    return this.mesh(
      new RoundedBoxGeometry(...size, 2, 0.035),
      mat,
      position,
      parent,
    );
  }
  cylinder(radius, length, position, mat = this.brass, parent = this.root) {
    return this.mesh(
      new THREE.CylinderGeometry(radius, radius, length, 32),
      mat,
      position,
      parent,
    );
  }
  target(object, action, value) {
    object.userData = { ...object.userData, action, value };
    this.targets.push(object);
    return object;
  }
  hit(event) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(
      new THREE.Vector2(
        ((event.clientX - r.left) / r.width) * 2 - 1,
        1 - ((event.clientY - r.top) / r.height) * 2,
      ),
      this.camera,
    );
    return this.raycaster.intersectObjects(this.targets, false)[0]?.object;
  }
  plaque(text, position, width = 2, texture = labelTexture(text)) {
    const plate = this.mesh(
      new THREE.PlaneGeometry(width, width / 4),
      new THREE.MeshBasicMaterial({ map: texture }),
      position,
    );
    return plate;
  }
  build(kind) {
    if (kind === "darwin") buildDarwin(this);
    if (kind === "kempelen") this.kempelen();
    if (kind === "resonators") this.resonators();
    if (kind === "voder") this.voder();
    if (kind === "pattern") this.pattern();
    if (kind === "daisy") this.daisy();
    if (kind === "formant") this.formant();
  }
  kempelen() {
    // Silhouette follows Deutsches Museum inv. 6596, photographed with its cover.
    this.camera.position.set(7.1, 4.9, 11.7);
    this.controls.target.set(0, 1.9, 0);
    this.box([9, 0.17, 2.8], [0, 0, 0]);
    this.parts.cover = new THREE.Group();
    this.root.add(this.parts.cover);
    const cover = this.parts.cover;
    this.box([2.7, 0.12, 2.35], [-2.75, 2.55, 0], this.wood, cover);
    this.box([0.12, 2.5, 2.35], [-4.04, 1.3, 0], this.wood, cover);
    this.box([2.7, 2.5, 0.12], [-2.75, 1.3, -1.12], this.wood, cover);
    const frontShape = new THREE.Shape();
    frontShape.moveTo(-1.35, 0);
    frontShape.lineTo(1.35, 0);
    frontShape.lineTo(1.35, 2.5);
    frontShape.lineTo(-1.35, 2.5);
    frontShape.closePath();
    const hole = new THREE.Path();
    hole.absarc(-0.55, 0.95, 0.43, 0, Math.PI * 2, true);
    frontShape.holes.push(hole);
    const front = this.mesh(
      new THREE.ExtrudeGeometry(frontShape, {
        depth: 0.12,
        bevelEnabled: false,
      }),
      this.wood,
      [-2.75, 0.05, 1.1],
      cover,
    );
    this.target(front, "cutaway");
    const sideShape = new THREE.Shape();
    sideShape.moveTo(-1.15, 0);
    sideShape.lineTo(1.15, 0);
    sideShape.lineTo(1.15, 2.5);
    sideShape.lineTo(-1.15, 2.5);
    sideShape.closePath();
    const arch = new THREE.Path();
    arch.moveTo(-0.38, 0.08);
    arch.lineTo(-0.38, 1.4);
    arch.absarc(0, 1.4, 0.38, Math.PI, 0, true);
    arch.lineTo(0.38, 0.08);
    arch.closePath();
    sideShape.holes.push(arch);
    const side = this.mesh(
      new THREE.ExtrudeGeometry(sideShape, { depth: 0.1, bevelEnabled: false }),
      this.wood,
      [-1.42, 0.05, 0],
      cover,
    );
    side.rotation.y = Math.PI / 2;
    const paper = this.box(
      [1, 0.015, 0.7],
      [-2.75, 2.63, 0],
      this.ivory,
      cover,
    );
    this.target(paper, "cutaway");
    const inventory = this.mesh(
      new THREE.PlaneGeometry(0.81, 0.42),
      new THREE.MeshBasicMaterial({
        map: labelTexture("6596", "#484034", "#d1c6ac"),
      }),
      [0, 0.009, 0],
      paper,
    );
    inventory.rotation.x = -Math.PI / 2;
    this.parts.lid = cover;
    this.parts.front = front;
    this.box([2.1, 0.2, 1.35], [-2.65, 0.42, 0]);
    this.parts.reed = this.box(
      [0.8, 0.025, 0.12],
      [-2.25, 0.84, 0.1],
      this.ivory,
    );
    this.cylinder(0.08, 0.25, [-2.25, 0.66, 0.1]);
    const hornPoints = [
      new THREE.Vector2(0.12, 0),
      new THREE.Vector2(0.19, 0.25),
      new THREE.Vector2(0.34, 0.6),
      new THREE.Vector2(0.4, 0.9),
    ];
    this.parts.horn = this.mesh(
      new THREE.LatheGeometry(hornPoints, 40),
      material(0x312922, { side: THREE.DoubleSide }),
      [-3.3, 1, 0.15],
    );
    this.parts.horn.rotation.x = Math.PI / 2;
    this.target(this.parts.horn, "mouth");
    this.parts.noseCaps = [];
    for (const x of [-2.8, -2.45]) {
      this.target(
        this.cylinder(0.075, 0.45, [x, 0.88, -0.35], this.ivory),
        "nose",
      );
      const cap = this.cylinder(0.1, 0.045, [x, 1.13, -0.35], this.dark);
      this.parts.noseCaps.push(cap);
      this.target(cap, "nose");
    }
    this.parts.lips = this.mesh(
      new THREE.TorusGeometry(0.4, 0.04, 12, 48),
      this.dark,
      [-3.3, 1, 1.05],
    );
    this.target(this.parts.lips, "mouth");
    this.parts.cavity = this.mesh(
      new THREE.TorusGeometry(0.25, 0.04, 12, 48),
      this.dark,
      [-3.3, 1, 0.57],
    );
    this.target(this.parts.cavity, "cavity");
    this.parts.interrupter = this.box(
      [0.07, 0.08, 0.7],
      [-2.05, 1.0, 0.1],
      this.brass,
    );
    this.target(this.parts.interrupter, "rattle");
    this.parts.bellows = new THREE.Group();
    this.parts.bellows.position.set(-1.3, 0.22, 0);
    this.root.add(this.parts.bellows);
    const surfaces = (vertices, mat) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(vertices, 3),
      );
      const uvs = [];
      const endFace = vertices.every((v, i) => i % 3 !== 0 || v === 4.65);
      for (let i = 0; i < vertices.length; i += 3) {
        const [x, y, z] = vertices.slice(i, i + 3);
        uvs.push(
          endFace ? z * 0.6 : x * 0.4,
          mat.map === this.wood.map ? z * 0.45 : y * 0.85,
        );
      }
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geometry.computeVertexNormals();
      return this.mesh(geometry, mat, [0, 0, 0], this.parts.bellows);
    };
    const leather = surface("leather", 0, 0.86, 0.65);
    leather.side = THREE.DoubleSide;
    for (let i = 0; i < 12; i++) {
      const h0 = 0.04 + i * 0.15,
        h1 = h0 + 0.15;
      const w0 = i % 2 ? 0.99 : 1.13,
        w1 = i % 2 ? 1.13 : 0.99;
      for (const side of [-1, 1])
        surfaces(
          [
            0,
            0.015 * i,
            0.33 * side,
            4.65,
            h0,
            w0 * side,
            4.65,
            h1,
            w1 * side,
            0,
            0.015 * i,
            0.33 * side,
            4.65,
            h1,
            w1 * side,
            0,
            0.015 * (i + 1),
            0.33 * side,
          ],
          leather,
        );
      surfaces(
        [
          4.65,
          h0,
          -w0,
          4.65,
          h0,
          w0,
          4.65,
          h1,
          w1,
          4.65,
          h0,
          -w0,
          4.65,
          h1,
          w1,
          4.65,
          h1,
          -w1,
        ],
        leather,
      );
      if (i % 2 === 0)
        for (const side of [-1, 1]) {
          const a = new THREE.Vector3(0, 0.015 * i, 0.33 * side),
            b = new THREE.Vector3(4.65, h0, w0 * side),
            d = b.clone().sub(a);
          const rib = this.cylinder(
            0.025,
            d.length(),
            a.clone().add(b).multiplyScalar(0.5).toArray(),
            this.wood,
            this.parts.bellows,
          );
          rib.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            d.normalize(),
          );
        }
    }
    const topBoard = this.wood.clone();
    topBoard.side = THREE.DoubleSide;
    const top = surfaces(
      [
        0, 0.18, -0.33, 4.65, 1.84, -1.13, 4.65, 1.84, 1.13, 0, 0.18, -0.33,
        4.65, 1.84, 1.13, 0, 0.18, 0.33,
      ],
      topBoard,
    );
    this.parts.bellows.userData.action = "pump";
    this.parts.pump = top;
    this.target(top, "pump");
    for (const z of [-0.38, 0.38]) this.box([0.2, 5.35, 0.22], [3.85, 2.72, z]);
    const crown = this.mesh(
      new THREE.TorusGeometry(0.38, 0.11, 10, 24, Math.PI),
      this.wood,
      [3.85, 5.35, 0],
    );
    crown.rotation.y = Math.PI / 2;
    const pulley = turned(
      this,
      [
        [0, -0.102],
        [0.22, -0.102],
        [0.31, -0.076],
        [0.314, -0.04],
        [0.283, -0.018],
        [0.283, 0.018],
        [0.314, 0.04],
        [0.31, 0.076],
        [0.22, 0.102],
        [0, 0.102],
      ],
      [3.85, 5.23, 0],
      this.wood,
    );
    pulley.rotation.x = Math.PI / 2;
    const cord = material(0xa08a62, { roughness: 0.91 });
    this.mesh(
      new THREE.TorusGeometry(0.3, 0.024, 8, 40, Math.PI),
      cord,
      [3.85, 5.23, 0],
    );
    this.parts.liftCord = this.cylinder(0.023, 1, [0, 0, 0], cord);
    this.parts.weightCord = this.cylinder(0.023, 1, [0, 0, 0], cord);
    this.parts.weight = this.mesh(
      new THREE.SphereGeometry(0.25, 28, 18),
      this.brass,
      [4.15, 0.49, 0],
    );
    this.mesh(
      new THREE.TorusGeometry(0.075, 0.022, 8, 24),
      this.brass,
      [0, 0.27, 0],
      this.parts.weight,
    );
    finishSpeakingMachine(this, cover);
    this.parts.reedAir = new AirCurrent(this.root, [
      [3.2, .66, .07, .28], [1.55, .61, .10, .22], [-.55, .61, .1, .17],
      [-1.35, .69, .10, .14], [-2.26, .87, .10, .10],
    ]);
    this.parts.mouthAir = new AirCurrent(this.root, [
      [-2.27, .87, .1, .09], [-3.10, .98, .16, .12], [-3.30, 1, .47, .12],
      [-3.30, 1, 1.07, .16], [-3.34, 1.06, 1.60, .27],
      [-3.48, 1.16, 2.21, .39], [-3.64, 1.35, 2.83, .50],
      [-3.69, 1.63, 3.35, .57],
    ], { phase: .8 });
    this.parts.noseAir = this.parts.noseCaps.map(({ position }, index) => {
      const x = position.x, side = index ? 1 : -1;
      return new AirCurrent(this.root, [
        [x, 1.09, -.35, .046], [x + side * .09, 1.22, -.31, .07],
        [x + side * .16, 1.49, -.29, .12], [x + side * .22, 1.89, -.32, .19],
        [x + side * .27, 2.26, -.38, .27], [x + side * .40, 2.61, -.46, .33],
      ], { phase: 1.7 + index });
    });
  }
  resonators() {
    this.camera.position.set(6, 4.5, 10.5);
    this.box([7.8, 0.22, 2.4], [0, 0.08, 0]);
    this.parts.tubes = [];
    const profiles = [
      [
        [0.17, 0],
        [0.2, 0.5],
        [0.24, 1.1],
        [0.3, 2.3],
      ],
      [
        [0.16, 0],
        [0.16, 0.7],
        [0.48, 1.45],
        [0.14, 2.3],
      ],
      [
        [0.16, 0],
        [0.16, 0.6],
        [0.25, 0.85],
        [0.16, 1],
        [0.48, 1.55],
        [0.14, 2.3],
      ],
      [
        [0.4, 0],
        [0.4, 2.3],
      ],
      [
        [0.16, 0],
        [0.16, 0.7],
        [0.58, 1.8],
        [0.26, 1.8],
        [0.26, 2.3],
      ],
    ];
    profiles.forEach((profile, index) => {
      const mat = this.brass.clone();
      const x = -3 + index * 1.5;
      const tube = vessel(this, profile, 0.034, [x, 0.3, 0], mat);
      const [lipRadius, lipY] = profile.at(-1);
      bead(this, lipRadius, 0.022, [0, lipY, 0], this.bright, tube);
      turned(
        this,
        [
          [0.29, 0],
          [0.34, 0.025],
          [0.33, 0.075],
          [0.26, 0.12],
          [0.22, 0.19],
        ],
        [x, 0.195, 0],
        this.brass,
      );
      bead(this, profile[0][0], 0.021, [0, 0.18, 0], this.bright, tube);
      this.target(tube, "vowel", ["ah", "eh", "ee", "oh", "oo"][index]);
      this.parts.tubes.push(tube);
      if (index === 3) {
        this.mesh(
          new THREE.CylinderGeometry(0.24, 0.05, 1.5, 24, 1, true),
          this.brass,
          [-3 + index * 1.5, 1.05, 0],
        );
      }
      this.plaque(
        ["A", "E", "I", "O", "U"][index],
        [-3 + index * 1.5, 0.083, 1.204],
        0.55,
      );
    });
  }
  voder() {
    // Fair demonstration desk and hood, with controls arranged from Dudley's schematic.
    this.camera.position.set(7, 6, -10);
    this.controls.target.set(0, 1.7, 0);
    const painted = material(0x85958b, { metalness: 0.25, roughness: 0.43 });
    this.box([5.8, 0.2, 3.2], [0, 2.4, 0], painted);
    for (const x of [-2.5, 2.5])
      for (const z of [-1.25, 1.25])
        this.box([0.2, 2.4, 0.2], [x, 1.2, z], painted);
    this.box([5.25, 1.55, 0.15], [0, 1.6, 1.15], painted);
    this.box([4.7, 1.4, 0.15], [0, 3.15, 0.8], painted);
    this.plaque(
      "THE VODER",
      [0, 3.15, 0.89],
      3.7,
      labelTexture("THE VODER", "#363831", "#c7c8b7", "Arial"),
    );

    this.parts.keys = [];
    for (let i = 0; i < 10; i++) {
      const hand = i < 5 ? -1 : 1,
        finger = i % 5;
      const key = this.box(
        [0.3, 0.1, 0.85],
        [
          hand * (0.38 + finger * 0.33),
          2.61,
          -0.2 - Math.sin(finger * 0.55) * 0.2,
        ],
        this.ivory.clone(),
      );
      key.rotation.y = hand * (finger - 2) * 0.1;
      this.target(key, "band", i);
      this.parts.keys.push(key);
    }
    this.parts.switch = this.target(
      this.box([3.8, 0.1, 0.15], [0, 2.6, -1.05], this.dark),
      "noise",
    );
    this.parts.pedal = this.target(
      this.box([0.8, 0.15, 1.25], [0.9, 0.18, -0.2], this.dark),
      "pitch",
    );
    finishVoder(this, painted);
  }
  pattern() {
    // Optical bench follows Haskins' photograph: lamp, belt, tone wheel and motor.
    this.camera.position.set(7, 6.5, 10);
    const green = material(0x526556, { metalness: 0.32, roughness: 0.45 });
    this.box([8, 0.3, 3.5], [0, 0.65, 0], green);
    for (const x of [-3.5, 3.5])
      this.box([0.2, 0.8, 3], [x, 0.22, 0], this.dark);
    this.box([1.25, 1.8, 1.3], [-2.8, 1.65, -0.3], this.dark);
    const lens = this.cylinder(0.24, 0.75, [-1.9, 1.6, -0.3], this.brass);
    lens.rotation.z = Math.PI / 2;
    this.parts.wheel = new THREE.Group();
    this.parts.wheel.position.set(2.8, 1.6, -0.25);
    this.root.add(this.parts.wheel);
    const disk = this.cylinder(
      0.85,
      0.08,
      [0, 0, 0],
      this.dark,
      this.parts.wheel,
    );
    disk.rotation.z = Math.PI / 2;
    for (let i = 0; i < 10; i++) {
      const ring = this.mesh(
        new THREE.TorusGeometry(0.25 + i * 0.055, 0.008, 4, 40),
        this.brass,
        [0, 0, 0],
        this.parts.wheel,
      );
      ring.rotation.y = Math.PI / 2;
    }
    const motor = this.cylinder(0.6, 1.3, [2.5, 1.5, 1], green);
    motor.rotation.z = Math.PI / 2;
    finishPlayback(this, motor, green);
    this.parts.patternCanvas = document.createElement("canvas");
    this.parts.patternCanvas.width = 480;
    this.parts.patternCanvas.height = 256;
    this.parts.patternTexture = new THREE.CanvasTexture(
      this.parts.patternCanvas,
    );
    this.parts.patternTexture.colorSpace = THREE.SRGBColorSpace;
    for (const x of [-0.9, 1.1]) {
      const roller = this.cylinder(0.13, 2, [x, 1.6, 0], this.brass);
      roller.rotation.x = Math.PI / 2;
    }
    const belt = this.mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({
        map: this.parts.patternTexture,
        side: THREE.DoubleSide,
      }),
      [0.1, 1.63, 0],
    );
    belt.rotation.x = -Math.PI / 2;
    this.target(belt, "paint");
    // Return run beneath the paintable upper film, with a visible edge around each roller.
    const returnRun = this.mesh(
      new THREE.PlaneGeometry(2, 1.97),
      material(0x4d493e, { side: THREE.DoubleSide }),
      [0.1, 1.365, 0],
    );
    returnRun.rotation.x = Math.PI / 2;
    this.parts.scan = this.box(
      [0.025, 0.025, 2],
      [0, 1.66, 0],
      material(0xf1cd73, { emissive: 0xf1ad23 }),
    );
  }
  daisy() {
    this.camera.position.set(6, 4.5, 12);
    this.parts.sections = [];
    this.parts.sectionStands = [2, 21].map((index) => ({
      index,
      stand: tubeMount(this, -3 + index * 0.26, 1),
    }));
    for (let i = 0; i < 24; i++) {
      const mat = material(i % 2 ? 0x59877d : 0x789e91, {
        metalness: 0.35,
        roughness: 0.32,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      });
      const tube = vessel(
        this,
        [
          [0.94, -0.116],
          [1, -0.099],
          [1, 0.099],
          [0.94, 0.116],
        ],
        0.069,
        [-3 + i * 0.26, 1.65, 0],
        mat,
      );
      bead(this, 0.958, 0.031, [0, 0.107, 0], this.brass, tube);
      tube.rotation.z = Math.PI / 2;
      this.parts.sections.push(tube);
      this.target(tube, "tube", i);
    }
    this.parts.source = this.mesh(
      new THREE.SphereGeometry(0.35, 32, 20),
      this.brass,
      [-3.5, 1.65, 0],
    );
    this.target(this.parts.source, "pitch");
    const socket = turned(
      this,
      [
        [0.22, 0],
        [0.32, 0.03],
        [0.32, 0.09],
        [0.22, 0.13],
        [0.16, 0.31],
      ],
      [-3.53, 1.65, 0],
      this.brass,
    );
    socket.rotation.z = -Math.PI / 2;
    tubeMount(this, -3.52, 1.18);
    this.box([7.8, 0.22, 1.48], [-0.18, 0.04, 0], this.wood);
    this.parts.tractAir = new AirCurrent(this.root, [
      [-3.45, 1.65, 0, .12], [-2.98, 1.65, 0, .27], [0, 1.65, 0, .39],
      [2.98, 1.65, 0, .31], [3.35, 1.67, .01, .31], [3.94, 1.74, .07, .40],
      [4.62, 1.99, .18, .54],
    ], { bore: { count: 24, first: -3, last: 2.98 } });
  }
  formant() {
    this.camera.position.set(6, 4.8, 9.5);
    this.parts.formants = [];
    this.parts.formantStands = [];
    this.box([6.5, 0.16, 2], [0, 0.08, 0], this.wood);
    for (let i = 0; i < 3; i++) {
      const radius = [0.85, 0.62, 0.45][i];
      const shell = material([0xbc8251, 0x70988b, 0xb1a06c][i], {
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
        metalness: 0.3,
        roughness: 0.31,
      });
      const body = vessel(
        this,
        [
          [radius * 0.95, -0.85],
          [radius, -0.8],
          [radius, 0.8],
          [radius * 0.95, 0.85],
        ],
        0.039,
        [-2 + i * 2, 1.25, 0],
        shell,
      );
      for (const y of [-0.82, 0.82])
        bead(this, radius * 0.967, 0.033, [0, y, 0], this.brass, body);
      body.userData.radius = radius;
      this.parts.formantStands.push(tubeMount(this, -2 + i * 2, 1));
      body.rotation.z = Math.PI / 2;
      this.target(body, "formant", i);
      this.parts.formants.push(body);
      this.plaque(["F1", "F2", "F3"][i], [-2 + i * 2, 0.08, 1.008], 0.6);
    }
    this.parts.tractAir = new AirCurrent(this.root, [
      [-3.28, 1.24, 0, .28], [-2, 1.25, 0, .44], [0, 1.25, 0, .38],
      [2, 1.25, 0, .27], [2.97, 1.27, .02, .27], [3.56, 1.36, .08, .37],
      [4.25, 1.59, .16, .49],
    ], { phase: 2.1, bore: { count: 3, first: -2, last: 2 } });
  }
  resize() {
    const w = this.container.clientWidth,
      h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.frameLens();
  }
  reset() {
    this.controls.reset();
    this.frameLens();
  }
  frameLens() {
    // Preserve a margin around the long instruments when the stage becomes nearly square.
    this.camera.zoom = Math.min(1, this.camera.aspect / 1.26);
    this.camera.updateProjectionMatrix();
  }
  draw(time, params, active = false, cutaway = false) {
    this.controls.update();
    if (this.kind === "darwin") drawDarwin(this, time, params, active);
    const breath = active ? params.breath : 0;
    // Both speaking machines use the same mouth/nose split as the sound model.
    const mechanism = this.parts.reedAir && kempelenMechanism(params);
    if (mechanism) {
      this.parts.reedAir.update(time, breath * (.18 + .82 * mechanism.opening));
      this.parts.mouthAir.update(time, breath * mechanism.oralFlow);
      for (const jet of this.parts.noseAir) jet.update(time, breath * mechanism.nasalFlow);
    }
    if (this.kind === "kempelen") {
      this.parts.cover.visible = !cutaway;
      this.parts.bellows.scale.y = active ? 1 - 0.6 * params.breath : 1;
      const travel = 1.84 * (1 - this.parts.bellows.scale.y);
      this.parts.weight.position.y = 0.49 + travel;
      setCord(this.parts.liftCord, 3.34, 2.06 - travel, 3.55, 5.23);
      setCord(this.parts.weightCord, 4.15, 0.82 + travel, 4.15, 5.23);
      // Vibration is slowed for visibility. Openings use the acoustic controls.
      this.parts.reed.rotation.z =
        0.1 + (active ? mechanism.opening * 0.06 * Math.sin(time * 50) : 0);
      this.parts.horn.scale.x = 0.25 + params.mouth * 0.85;
      this.parts.horn.scale.z = 0.03 + params.mouth * 1.07;
      this.parts.lips.scale.set(
        0.25 + params.mouth * 0.85,
        0.03 + params.mouth * 1.07,
        1,
      );
      this.parts.cavity.scale.setScalar(0.65 + (params.cavity ?? 0.26) * 0.9);
      this.parts.noseCaps.forEach((cap) => {
        cap.position.y = 1.13 + params.nose * 0.28;
        cap.material.emissive.setHex(params.nose > 0.5 ? 0x78501a : 0);
      });
      this.parts.interrupter.rotation.x = (params.rattle || 0) * -0.4;
      this.parts.reed.material.emissive.setHex(
        active && mechanism.opening > 0.05 ? 0x733500 : 0x000000,
      );
    }
    if (this.kind === "resonators")
      this.parts.tubes.forEach((part, index) =>
        part.material.emissive.setHex(
          ["ah", "eh", "ee", "oh", "oo"][index] === params.vowel ? 0x573619 : 0,
        ),
      );
    if (this.kind === "voder") {
      this.parts.keys.forEach((key, index) => {
        key.position.y = 2.61 - params.bands[index] * 0.08;
        key.material.color.setHex(
          params.bands[index] > 0.5 ? 0xd8b574 : 0xe6ddc6,
        );
      });
      this.parts.pedal.rotation.x = -(params.pitch - 80) / 900;
      this.parts.switch.position.y = params.noise ? 2.52 : 2.6;
    }
    if (this.kind === "pattern") {
      this.parts.wheel.rotation.x = active ? -time * 2 : 0;
      const position =
        typeof params.scanPosition === "number"
          ? params.scanPosition
          : ((time * params.speed) / 2.4) % 1;
      this.parts.scan.position.x = -0.9 + position * 2;
      this.parts.scan.visible =
        active || typeof params.scanPosition === "number";
    }
    if (this.kind === "daisy") {
      const areas = tractAreas(params);
      const current = this.parts.tractAir;
      current.update(time, breath);
      this.parts.sections.forEach((section, index) => {
        const radius = Math.sqrt(areas[index]) * 0.42;
        section.scale.set(radius, 1, radius);
        current.bore[index] = radius;
        section.material.depthWrite = !current.visible;
        section.material.opacity = current.visible ? .40 : .86;
      });
      for (const { index, stand } of this.parts.sectionStands) {
        stand.scale.y = Math.max(
          0.001,
          1.5 - this.parts.sections[index].scale.x,
        );
      }
    }
    if (this.kind === "formant") {
      const current = this.parts.tractAir;
      current.update(time, breath);
      this.parts.formants.forEach((part, index) => {
        const reference = [730, 1090, 2440][index];
        part.scale.setScalar(
          Math.max(
            0.55,
            Math.min(1.5, Math.sqrt(reference / params.formants[index])),
          ),
        );
        this.parts.formantStands[index].scale.y =
          1.1 - part.userData.radius * part.scale.x;
        this.parts.formantStands[index].visible =
          this.parts.formantStands[index].scale.y > 0;
        current.bore[index] = part.userData.radius * part.scale.x;
        part.material.depthWrite = !current.visible;
        part.material.opacity = current.visible ? .38 : .7;
      });
    }
    this.directInteraction.draw(params);
    this.renderer.render(this.scene, this.camera);
  }
  setPattern(pattern) {
    if (!this.parts.patternCanvas) return;
    const ctx = this.parts.patternCanvas.getContext("2d");
    ctx.fillStyle = "#202720";
    ctx.fillRect(0, 0, 480, 256);
    for (let x = 0; x < pattern.length; x++)
      for (let y = 0; y < 50; y++) {
        ctx.fillStyle = `rgba(239,218,155,${Math.log1p(99 * pattern[x][y]) / Math.log(100)})`;
        ctx.fillRect(
          (x * 480) / pattern.length,
          (y * 256) / 50,
          480 / pattern.length,
          256 / 50,
        );
      }
    this.parts.patternTexture.needsUpdate = true;
  }
}
