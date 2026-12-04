import * as THREE from "three";
import { bead, pipe, turned } from "./model-forms.js";

export function finishSpeakingMachine(m, cover) {
  // Nails and joinery travel with the removable cover; bellows tacks travel with its folds.
  for (const x of [-3.98, -1.52])
    for (const y of [0.18, 0.66, 1.84, 2.42]) {
      const pin = m.cylinder(0.035, 0.021, [x, y, 1.233], m.brass, cover);
      pin.rotation.x = Math.PI / 2;
    }
  for (const z of [-1.08, 1.08])
    m.box([2.72, 0.065, 0.09], [-2.75, 2.54, z], m.wood, cover);
  for (const z of [-1, 1])
    for (let i = 1; i <= 9; i++) {
      const u = i / 10;
      const tack = m.cylinder(
        0.037,
        0.031,
        [4.65 * u, 0.19 + 1.66 * u, z * (0.33 + 0.8 * u)],
        m.brass,
        m.parts.bellows,
      );
      tack.rotation.x = Math.PI / 2;
      m.target(tack, "pump");
    }
  for (const z of [-0.4, 0.4]) {
    const caps = m.cylinder(0.115, 0.064, [3.85, 5.23, z], m.brass);
    caps.rotation.x = Math.PI / 2;
    m.box([0.28, 0.12, 0.27], [3.85, 0.24, z], m.brass);
  }
  m.box([2.02, 0.1, 1.21], [-2.65, 0.59, 0], m.wood);
  for (const x of [-3.43, -1.85])
    for (const z of [-0.52, 0.52])
      m.cylinder(0.052, 0.028, [x, 0.66, z], m.bright);
}

export function finishVoder(m, enamel) {
  const chrome = new THREE.MeshStandardMaterial({
    color: 0xbcc5bd,
    metalness: 0.86,
    roughness: 0.26,
  });
  const black = new THREE.MeshStandardMaterial({
    color: 0x262820,
    roughness: 0.39,
  });
  const shape = new THREE.Shape();
  shape.moveTo(-1.08, 2.53);
  shape.lineTo(-1.08, 2.69);
  shape.bezierCurveTo(-0.77, 2.7, -0.56, 2.87, -0.24, 3.14);
  shape.bezierCurveTo(0.19, 3.52, 0.45, 3.7, 0.84, 3.74);
  shape.lineTo(0.91, 2.53);
  shape.closePath();
  for (const x of [-2.31, 2.31]) {
    const cheek = m.mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelSize: 0.036,
        bevelThickness: 0.029,
        bevelSegments: 3,
        curveSegments: 14,
      }),
      enamel,
      [x, 0, 0],
    );
    cheek.rotation.y = -Math.PI / 2;
  }
  m.box([5.77, 0.035, 3.18], [0, 2.408, 0], chrome);
  m.box([4.21, 0.047, 1.4], [0, 2.52, -0.32], black);
  m.box([4.56, 0.035, 0.8], [0, 2.53, 0.46], enamel);
  for (let i = 0; i < 3; i++)
    m.box([4.42, 0.025, 0.021], [0, 3.41 + i * 0.09, 0.712], chrome);
  for (const x of [-2.51, 2.51])
    for (const z of [-1.25, 1.25]) {
      m.box([0.26, 0.26, 0.26], [x, 0.16, z], black);
      m.box([0.23, 0.09, 0.23], [x, 0.32, z], chrome);
    }
  for (const x of [-2.5, 2.5]) m.box([0.134, 0.12, 2.42], [x, 0.43, 0], enamel);
  m.box([4.95, 0.16, 0.14], [0, 0.44, 1.27], enamel);
  for (const key of m.parts.keys) {
    const socket = m.box(
      [0.32, 0.045, 0.93],
      [key.position.x, 2.538, key.position.z],
      black,
    );
    socket.rotation.y = key.rotation.y;
  }
  m.box([1.08, 0.095, 1.48], [0.9, 0.066, -0.18], black);
  for (let i = 0; i < 7; i++)
    m.box(
      [0.68, 0.022, 0.027],
      [0, 0.081, -0.45 + i * 0.14],
      chrome,
      m.parts.pedal,
    );
  pipe(
    m,
    [
      [1.0, 0.11, 0.34],
      [1.24, 0.085, 0.66],
      [1.95, 0.089, 0.88],
      [2.39, 0.13, 1.06],
      [2.45, 1.72, 1.06],
    ],
    0.028,
    black,
  );
}

export function finishPlayback(m, motor, enamel) {
  const steel = new THREE.MeshStandardMaterial({
    color: 0x9caba6,
    metalness: 0.86,
    roughness: 0.32,
  });
  const field = new THREE.MeshStandardMaterial({
    color: 0x293132,
    roughness: 0.48,
  });
  for (const z of [-1.38, 1.38])
    m.box([7.71, 0.06, 0.065], [0, 0.817, z], steel);
  for (const x of [-3.5, 3.5])
    for (const z of [-1.21, 1.21])
      m.cylinder(0.14, 0.18, [x, 0.043, z], m.dark);
  for (const z of [-0.78, 0.18])
    m.box([1.49, 0.13, 0.16], [-2.77, 0.89, z], field);
  m.box([1.18, 0.09, 1.22], [-2.8, 2.6, -0.3], enamel);
  for (let i = 0; i < 7; i++)
    m.box([0.77, 0.032, 0.041], [-2.8, 1.65 + i * 0.1, 0.376], m.dark);
  for (const x of [-2.1, -1.83, -1.63]) {
    const barrel = m.cylinder(
      x === -2.1 ? 0.31 : 0.264,
      0.062,
      [x, 1.6, -0.3],
      steel,
    );
    barrel.rotation.z = Math.PI / 2;
  }
  const lens = m.cylinder(
    0.211,
    0.023,
    [-1.508, 1.6, -0.3],
    new THREE.MeshStandardMaterial({
      color: 0x244a50,
      metalness: 0.75,
      roughness: 0.12,
    }),
  );
  lens.rotation.z = Math.PI / 2;
  for (let i = 0; i < 7; i++)
    bead(m, 0.595, 0.025, [0, -0.52 + i * 0.17, 0], field, motor);
  for (const x of [1.82, 3.18]) {
    const end = m.cylinder(0.54, 0.12, [x, 1.5, 1], enamel);
    end.rotation.z = Math.PI / 2;
    m.box([0.23, 0.31, 1.14], [x, 1.0, 1], enamel);
  }
  for (const z of [-1.04, 1.04])
    m.box([2.4, 0.069, 0.055], [0.1, 1.645, z], steel);
  for (const x of [-1.43, 1.69]) {
    m.box([0.14, 0.15, 1.18], [x, 0.91, -0.15], field);
    m.cylinder(0.088, 0.57, [x, 1.255, -0.3], steel);
  }
  m.box([0.075, 0.74, 0.065], [2.84, 1.17, -0.3], steel);
  pipe(
    m,
    [
      [2.86, 0.99, 0.87],
      [3.12, 0.92, 0.68],
      [3.43, 0.89, 0.32],
      [3.69, 0.85, -0.25],
      [3.82, 0.8, -0.61],
    ],
    0.026,
    m.dark,
  );
  // The optical tracks are interrupted around the wheel so its rotation is visible.
  const disc = new THREE.Shape();
  disc.absarc(0, 0, 0.836, 0, Math.PI * 2, false);
  const hub = new THREE.Path();
  hub.absarc(0, 0, 0.131, 0, Math.PI * 2, true);
  disc.holes.push(hub);
  const wheel = m.mesh(
    new THREE.ShapeGeometry(disc, 64),
    new THREE.MeshStandardMaterial({
      map: wheelTracks(),
      metalness: 0.51,
      roughness: 0.35,
      side: THREE.DoubleSide,
    }),
    [0.047, 0, 0],
    m.parts.wheel,
  );
  wheel.rotation.y = Math.PI / 2;
  const uv = wheel.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + uv.getX(i) / 1.672, 0.5 + uv.getY(i) / 1.672);
  const spindle = m.cylinder(0.135, 0.29, [0.07, 0, 0], steel, m.parts.wheel);
  spindle.rotation.z = Math.PI / 2;
  for (const x of [-0.92, 1.12])
    for (const z of [-0.97, 0.97])
      m.box([0.23, 0.78, 0.16], [x, 1.18, z], enamel);
}

function wheelTracks() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#383a31";
  ctx.fillRect(0, 0, 512, 512);
  ctx.translate(256, 256);
  for (let ring = 0; ring < 50; ring++) {
    const radius = 52 + ring * 3.94,
      count = ring + 1;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = ring % 2 ? "#b9a775" : "#ddcca1";
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * Math.PI) / count;
      ctx.moveTo(radius * Math.cos(a), radius * Math.sin(a));
      ctx.arc(0, 0, radius, a, a + (1.04 * Math.PI) / count);
    }
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function tubeMount(m, x, height) {
  return turned(
    m,
    [
      [0, 0],
      [0.26, 0],
      [0.28, 0.035],
      [0.25, 0.09],
      [0.125, 0.13],
      [0.085, 0.21],
      [0.085, height - 0.09],
      [0.14, height - 0.06],
      [0.14, height],
    ],
    [x, 0.15, 0],
    m.brass,
  );
}
