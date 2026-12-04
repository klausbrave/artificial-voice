import * as THREE from "three";
import { SpeakSpellModel } from "../../speak-spell/model.js";
import { nets } from "./parts.js";
import { buildAssembly } from "./assembly.js";

export class HardwareScene extends SpeakSpellModel {
  get automatic() {
    return false;
  }

  constructor(container, pick) {
    super(
      container,
      () => pick("keys"),
      () => pick(this.hover.userData.id),
    );
    this.mode = "board";
    this.root.rotation.set(0.08, -0.12, -0.026);
    this.controls.enableZoom = this.controls.enablePan = true;
    this.controls.enableDamping = false;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 38;
    this.renderer.domElement.setAttribute(
      "aria-label",
      "3D Speak & Spell circuit board. Drag to orbit, scroll to zoom, or select a component.",
    );
    this.renderer.domElement.style.touchAction = "none";
    this.paths = new Map();
    this.addWiring();
    this.controls.addEventListener("change", () => this.draw());
    this.display("", false);
    this.setMode("board");
  }

  markPart(id, mesh) {
    mesh.userData = { id, stage: id };
    this.components.set(id, mesh);
    this.hitTargets.push(mesh);
    return mesh;
  }

  buildBoard() {
    this.components = new Map();
    buildAssembly(this);
  }

  driveDisplay({ grids, plates, filament }) {
    const drive = [grids, plates, filament].join("/");
    if (drive === this.displayDrive) return;
    this.displayDrive = drive;
    // The original OPLA wires its outputs to segment plates in this order.
    const outputs = [5, 4, 2, 1, 0, 14, 3, 13, 6, 9, 10, 8, 11, 7];
    const segments = outputs.reduce(
      (mask, pin, index) => mask | (((plates >> pin) & 1) << index),
      0,
    );
    const masks = Array.from({ length: 8 }, (_, digit) =>
      grids & (1 << digit) ? segments : 0,
    );
    this.display("", filament, masks);
    this.exposedDisplay.visible = filament && grids !== 0;
    this.draw();
  }

  addWiring() {
    for (const net of nets) {
      const group = new THREE.Group();
      const material = new THREE.MeshBasicMaterial({ color: net.color });
      const lanes = net.id === "serial" || net.id === "control" ? 3 : 2;
      const routes = [...net.routes];
      if (net.id === "vfd") {
        // Fan the grid/plate signal group between the long rows of package pins.
        for (let i = 0; i < 9; i++) {
          const x = -0.62 + i * 0.27;
          routes.push([
            [x, 1.15],
            [x, 1.23 + i * 0.018],
            [x - 0.36, 1.58 + i * 0.018],
            [x - 0.36, 1.79],
          ]);
        }
        for (let i = 0; i < 5; i++) {
          const x = 1.71 + i * 0.07;
          routes.push([
            [x, 0.18],
            [2.12 + i * 0.064, 0.18 + i * 0.07],
            [2.12 + i * 0.064, 3.1],
            [1.9 + i * 0.064, 3.32],
            [-1.42 + i * 0.08, 3.32],
            [-1.69 + i * 0.08, 3.05],
            [-1.69 + i * 0.08, 2.96],
          ]);
        }
      }
      for (const route of routes)
        for (
          let lane = 0;
          lane < (route === routes[0] || net.id !== "vfd" ? lanes : 1);
          lane++
        ) {
          const offset = (lane - (lanes - 1) / 2) * 0.042;
          const points = route.map(
            ([x, y]) => new THREE.Vector3(x + offset, y + offset, 0.096),
          );
          for (let i = 1; i < points.length; i++) {
            const a = points[i - 1],
              b = points[i];
            const mesh = new THREE.Mesh(
              new THREE.CylinderGeometry(0.011, 0.011, a.distanceTo(b), 6),
              material,
            );
            mesh.position.copy(a).lerp(b, 0.5);
            mesh.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              b.clone().sub(a).normalize(),
            );
            group.add(mesh);
          }
          for (const p of [points[0], points.at(-1)]) {
            const pad = new THREE.Mesh(
              new THREE.RingGeometry(0.018, 0.046, 12),
              material,
            );
            pad.position.copy(p);
            group.add(pad);
          }
        }
      this.board.add(group);
      this.paths.set(net.id, { group, material });
    }
  }

  highlight(part, selectedNet) {
    this.selected = part;
    for (const n of nets) {
      const selected = selectedNet
        ? n.id === selectedNet
        : n.ends.includes(part);
      this.paths
        .get(n.id)
        .material.color.set(n.color)
        .multiplyScalar(selected ? 1.12 : 0.35);
    }
    for (const [id, mesh] of this.components) {
      mesh.material.emissive?.setHex(id === part ? 0x614018 : 0);
    }
    this.draw();
  }

  trace(netId, reverse = false) {
    this.stopTrace();
    const net = nets.find((n) => n.id === netId);
    if (!net || this.mode === "case") return;
    const coords = [...net.routes[0]];
    if (reverse) coords.reverse();
    const path = new THREE.CurvePath();
    for (let i = 1; i < coords.length; i++)
      path.add(
        new THREE.LineCurve3(
          new THREE.Vector3(...coords[i - 1], 0.14),
          new THREE.Vector3(...coords[i], 0.14),
        ),
      );
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 8),
      new THREE.MeshBasicMaterial({ color: net.color }),
    );
    this.board.add(dot);
    this.pulse = dot;
    const start = performance.now();
    const advance = (now) => {
      const t = (now - start) / 1500;
      dot.position.copy(
        path.getPointAt(this.reducedMotion.matches ? 0.55 : Math.min(1, t % 1)),
      );
      this.draw();
      if (!this.reducedMotion.matches && t < 2.98)
        this.pulseFrame = requestAnimationFrame(advance);
    };
    advance(start);
  }
  stopTrace() {
    cancelAnimationFrame(this.pulseFrame);
    if (this.pulse) {
      this.pulse.removeFromParent();
      this.pulse.geometry.dispose();
      this.pulse.material.dispose();
      this.pulse = null;
    }
  }

  setMode(mode) {
    this.mode = mode;
    this.open = mode === "case" ? 0 : 1;
    this.front.visible = mode !== "board";
    this.board.visible = mode !== "case";
    this.back.visible = mode !== "board";
    this.front.position.set(
      mode === "exploded" ? -3.7 : 0,
      0,
      mode === "exploded" ? 1.35 : 0,
    );
    this.front.rotation.y = mode === "exploded" ? -0.46 : 0;
    this.board.position.set(
      mode === "exploded" ? 2.8 : 0,
      0,
      mode === "exploded" ? 0.8 : 0,
    );
    this.back.position.set(
      this.board.position.x,
      0,
      mode === "exploded" ? -0.3 : 0,
    );
    this.keySheets.visible = mode === "exploded";
    this.fit();
  }

  fit() {
    this.focused = null;
    this.framePart();
  }

  focusPart(id) {
    if (this.mode === "case") this.setMode("board");
    this.focused = id;
    this.framePart();
  }

  framePart() {
    if (!this.components || !this.container.clientWidth) return;
    const part = this.focused,
      aspect = this.camera.aspect;
    const height = part ? 3.12 : this.mode === "board" ? 8.5 : 10.5;
    const width = part ? 4.1 : this.mode === "exploded" ? 15.3 : 8.75;
    const distance =
      Math.max(height, width / aspect) /
      (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    const target = new THREE.Vector3(
      0,
      this.mode === "board" ? -0.02 : -0.05,
      0.05,
    );
    this.scene.updateMatrixWorld(true);
    if (part) this.components.get(part).getWorldPosition(target);
    else if (this.mode === "board") target.x = 0.32;
    this.controls.target.copy(target);
    this.camera.position
      .copy(target)
      .addScaledVector(new THREE.Vector3(0.13, -0.36, 1).normalize(), distance);
    this.controls.update();
    this.draw();
  }

  zoom(factor) {
    const v = this.camera.position.clone().sub(this.controls.target);
    v.setLength(
      THREE.MathUtils.clamp(
        v.length() * factor,
        this.controls.minDistance,
        this.controls.maxDistance,
      ),
    );
    this.camera.position.copy(this.controls.target).add(v);
    this.controls.update();
    this.draw();
  }
  resize() {
    super.resize();
    if (this.components) this.framePart();
  }
  draw() {
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.stopTrace();
    const textures = new Set(),
      materials = new Set(),
      geometries = new Set();
    this.scene.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material)
        for (const m of [].concat(object.material)) {
          materials.add(m);
          if (m.map) textures.add(m.map);
        }
    });
    for (const item of [...textures, ...materials, ...geometries])
      item.dispose();
    super.dispose();
  }
}
