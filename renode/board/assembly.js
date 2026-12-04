import * as THREE from "three";
import { parts } from "./parts.js";

// Relative placement and package orientation follow the 1978 teardown in the
// photo view. Dimensions, copper routes and small passives are illustrative.
export function buildAssembly(model) {
  const board = model.board;
  const material = (color, metalness = 0, roughness = 0.54) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const solder = material(0xbdbba7, 0.65),
    gold = material(0xd8ad5e, 0.55),
    black = material(0x232826);
  const box = (w, h, d, mat, x, y, z, r = 0.018, parent = board) =>
    model.box(w, h, d, r, mat, parent, x, y, z);
  const mark = (id, obj) => model.markPart(id, obj);
  const circle = (radius, length, mat, x, y, z, parent = board) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, length, 32),
      mat,
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const ring = (x, y, z, r, thick, mat, parent = board) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, thick, 8, 48), mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const label = (text, x, y, w, h, z, color = "#dce2c7") =>
    model.canvasPlane(
      w,
      h,
      (c, pw, ph) => {
        c.fillStyle = color;
        c.font = "600 39px monospace";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(text, pw / 2, ph / 2);
      },
      board,
      x,
      y,
      z,
      Math.max(240, text.length * 25),
      60,
    );

  const outline = new THREE.Shape();
  const vertices = [
    [-3.03, 0.87],
    [-2.19, 0.87],
    [-2.09, 1.03],
    [-2.09, 3.7],
    [-0.73, 3.7],
    [-0.68, 3.59],
    [-0.31, 3.59],
    [-0.25, 3.7],
    [2.6, 3.7],
    [2.72, 3.56],
    [2.72, -3.87],
    [1.36, -3.87],
    [1.36, -2.94],
    [-1.32, -2.94],
    [-1.47, -3.11],
    [-1.47, -3.9],
    [-3.03, -3.9],
  ];
  vertices.forEach(([x, y], i) =>
    i ? outline.lineTo(x, y) : outline.moveTo(x, y),
  );
  outline.closePath();
  const holes = [
    [-1.89, 3.46, 0.085],
    [2.52, 3.43, 0.1],
    [-2.76, -3.61, 0.09],
    [2.49, -3.56, 0.09],
    [-2.08, -2.12, 0.18],
    [-1.32, -2.12, 0.18],
  ];
  for (const [x, y, r] of holes) {
    const hole = new THREE.Path();
    hole.absarc(x, y, r, 0, Math.PI * 2, true);
    outline.holes.push(hole);
  }
  const pcb = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outline, {
      depth: 0.09,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.012,
      bevelSegments: 1,
    }),
    material(0x225443, 0.12),
  );
  pcb.position.z = -0.07;
  pcb.receiveShadow = true;
  board.add(pcb);
  for (const [x, y, r] of holes) ring(x, y, 0.05, r + 0.02, 0.022, solder);

  // Two rows of formed leads and solder pads run along the long edges of each DIP.
  function dip(id, w, h, pins, subtitle) {
    const { x, y, name } = parts[id],
      height = 0.19;
    for (const side of [-1, 1])
      for (let i = 0; i < pins / 2; i++) {
        const px = x - w * 0.45 + (w * 0.9 * i) / (pins / 2 - 1),
          py = y + side * (h / 2 + 0.085);
        box(0.048, 0.18, 0.04, solder, px, py, 0.097, 0.009);
        box(0.045, 0.07, 0.1, solder, px, py + side * 0.04, 0.072, 0.007);
        circle(0.054, 0.018, gold, px, py + side * 0.045, 0.047);
      }
    mark(
      id,
      box(w, h, height, material(0x282626, 0.16, 0.51), x, y, 0.175, 0.036),
    );
    label(name + "NL", x, y + 0.07, w * 0.9, h * 0.48, 0.275, "#e6dac5");
    label(subtitle, x, y - 0.16, w * 0.91, h * 0.26, 0.278, "#d4cabb");
    circle(0.041, 0.012, material(0x555345), x - w * 0.42, y + h * 0.3, 0.278);
  }
  dip("controller", 2.92, 0.8, 40, "4-BIT CONTROLLER");
  dip("speech", 1.51, 0.58, 28, "LPC SPEECH");
  dip("rom1", 2.04, 0.7, 28, "VOICE ROM 0");
  dip("rom2", 2.04, 0.7, 28, "VOICE ROM 1");

  const screen = parts.display;
  mark("display", box(3.66, 1.05, 0.3, black, screen.x, screen.y, 0.23, 0.09));
  for (let i = 0; i < 18; i++)
    box(0.049, 0.18, 0.04, solder, -1.54 + 0.184 * i, 1.78, 0.085, 0.006);
  model.canvasPlane(
    3.41,
    0.77,
    (c, w, h) => {
      c.fillStyle = "#203b37";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const x = 12 + (i * (w - 20)) / 8,
          dx = (w - 52) / 8,
          top = 18,
          bt = h - 18;
        c.lineWidth = 3;
        c.strokeStyle = "#91ac9f";
        c.strokeRect(x, top, dx * 0.8, bt - top);
        c.beginPath();
        c.moveTo(x, h / 2);
        c.lineTo(x + dx * 0.8, h / 2);
        c.moveTo(x, top);
        c.lineTo(x + dx * 0.8, bt);
        c.moveTo(x + dx * 0.8, top);
        c.lineTo(x, bt);
        c.moveTo(x + dx * 0.4, top);
        c.lineTo(x + dx * 0.4, bt);
        c.stroke();
      }
      c.lineWidth = 1;
      c.strokeStyle = "#334842";
      c.beginPath();
      for (let n = 0; n < w; n += 5) {
        c.moveTo(n, 0);
        c.lineTo(n, h);
      }
      c.stroke();
    },
    board,
    screen.x,
    screen.y,
    0.391,
    700,
    130,
  );
  label("NEC  FIP8A5AR", 0.09, 3.12, 1.7, 0.17, 0.065);
  model.exposedDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(3.41, 0.77),
    new THREE.MeshBasicMaterial({ map: model.displayCanvas.texture }),
  );
  model.exposedDisplay.position.set(screen.x, screen.y, 0.394);
  model.exposedDisplay.visible = false;
  board.add(model.exposedDisplay);

  const sp = parts.speaker;
  mark(
    "speaker",
    circle(0.8, 0.19, material(0x514e40, 0.32), sp.x, sp.y, 0.13),
  );
  ring(sp.x, sp.y, 0.238, 0.75, 0.052, solder);
  for (const r of [0.32, 0.42, 0.53, 0.61])
    ring(sp.x, sp.y, 0.245, r, 0.018, black);
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.16, 44),
    material(0x464c47),
  );
  cone.rotation.x = Math.PI / 2;
  cone.position.set(sp.x, sp.y, 0.27);
  board.add(cone);
  circle(0.19, 0.075, black, sp.x, sp.y, 0.35);

  const power = parts.power;
  mark(
    "power",
    box(0.9, 2.13, 0.1, material(0x9d6338), power.x, power.y, 0.12),
  );
  for (const [x, y, r] of [
    [-2.68, 2.07, 0.21],
    [-2.52, 2.88, 0.105],
    [-2.84, 2.84, 0.1],
  ]) {
    circle(r, 0.32, black, x, y, 0.322);
    circle(r * 0.84, 0.018, solder, x, y, 0.488);
    box(r * 0.98, 0.016, 0.008, black, x, y, 0.499);
  }
  const copper = material(0xb76c36, 0.45);
  for (let n = 0; n < 6; n++)
    box(0.39, 0.032, 0.18, copper, -2.69, 1.39 + n * 0.037, 0.32, 0.012);

  const k = parts.keys;
  mark("keys", box(0.28, 2.47, 0.095, material(0xb9b5a0), k.x, k.y, 0.136));
  for (let i = 0; i < 13; i++) {
    const y = -2.72 + i * 0.19;
    box(0.4, 0.042, 0.04, solder, 2.37, y, 0.21, 0.007);
    circle(0.042, 0.022, gold, 2.16, y, 0.095);
  }
  const module = parts.module;
  mark(
    "module",
    box(1.99, 0.28, 0.06, material(0x91663e), module.x, module.y, 0.084),
  );
  for (let i = 0; i < 16; i++)
    box(0.071, 0.26, 0.027, gold, -1.04 + i * 0.12, -2.85, 0.132, 0.004);

  const clock = parts.clock;
  mark("clock", circle(0.17, 0.14, material(0xc9b37a), clock.x, clock.y, 0.13));
  box(0.19, 0.035, 0.02, black, clock.x, clock.y, 0.212);
  const body = material(0xc3a67d);
  for (const [x, y] of [
    [-2.72, 2.53],
    [-2.72, 2.37],
    [-2.69, 1.76],
    [-2.5, 0.08],
    [-2.35, -2.77],
    [1.91, -3.15],
  ]) {
    box(0.42, 0.035, 0.03, solder, x, y, 0.09, 0.004);
    box(0.25, 0.08, 0.075, body, x, y, 0.13, 0.025);
    for (const dx of [-0.075, -0.026, 0.064])
      box(0.017, 0.08, 0.076, copper, x + dx, y, 0.132, 0.005);
  }
  // The two keyboard switch sheets lift away from the logic board in the exploded view.
  model.keySheets = new THREE.Group();
  board.add(model.keySheets);
  const sheetMaterial = material(0x2c302e);
  for (const x of [-1.6, 0.05]) {
    const plate = box(
      1.61,
      1.49,
      0.06,
      sheetMaterial,
      x,
      -0.38,
      0.7,
      0.025,
      model.keySheets,
    );
    plate.userData = { id: "keys", stage: "keys" };
    model.hitTargets.push(plate);
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 5; col++)
        ring(
          x - 0.62 + col * 0.31,
          0.17 - row * 0.36,
          0.745,
          0.102,
          0.019,
          gold,
          model.keySheets,
        );
  }
  model.keySheets.position.set(-3.05, -1.43, 2.0);
  model.keySheets.rotation.y = -0.32;
  model.keySheets.visible = false;
}
