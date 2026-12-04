import * as THREE from "three";
import { AirCurrent } from "./air-current.js";
import { bead, oval, pipe, vessel } from "./model-forms.js";
import { surface } from "./materials.js";

function ring(
  m,
  radius,
  thickness,
  position,
  material = m.brass,
  parent = m.root,
) {
  return m.mesh(
    new THREE.TorusGeometry(radius, thickness, 10, 40),
    material,
    position,
    parent,
  );
}
export function buildDarwin(m) {
  m.camera.position.set(-6, 5, 9);
  m.controls.target.set(0, 1.4, 0);
  m.box([6.8, 0.15, 2.5], [0, 0, 0]);
  m.parts.bellows = new THREE.Group();
  m.root.add(m.parts.bellows);
  const leather = surface("leather", 0, 0.81, 0.66);
  // The air outlet is at the narrow hinge. The opposite end opens further.
  function bellowsLayer(profile, mat) {
    const positions = [],
      uvs = [],
      indices = [];
    const segments = 48;
    for (const [row, [radius, h]] of profile.entries()) {
      for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        const dx = radius * Math.cos(angle);
        const x = 1.9 + 1.21 * dx,
          z = radius * Math.sin(angle) * (0.69 + 0.24 * Math.cos(angle));
        positions.push(x, 0.2 + h * (0.59 + 0.27 * dx), z);
        if (mat === leather) uvs.push((i / segments) * 2, h);
        else uvs.push((x - 0.61) / 2.54, z / 1.6 + 0.5);
        if (row && i) {
          const k = row * (segments + 1) + i;
          indices.push(
            k - segments - 2,
            k - 1,
            k - segments - 1,
            k - segments - 1,
            k - 1,
            k,
          );
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return m.mesh(geometry, mat, [0, 0, 0], m.parts.bellows);
  }
  const pleats = [[0.87, 0.05]];
  for (let i = 0; i < 6; i++)
    pleats.push(
      [1, 0.1 + i * 0.22],
      [1, 0.13 + i * 0.22],
      [0.86, 0.26 + i * 0.22],
    );
  bellowsLayer(pleats, leather);
  bellowsLayer(
    [
      [0.001, -0.17],
      [0.98, -0.17],
      [1.025, -0.125],
      [1.025, 0.045],
      [0.99, 0.08],
      [0.001, 0.08],
    ],
    m.wood,
  );
  const board = bellowsLayer(
    [
      [0.001, 1.37],
      [0.98, 1.37],
      [1.025, 1.42],
      [1.025, 1.52],
      [0.98, 1.55],
      [0.001, 1.55],
    ],
    m.wood,
  );
  m.target(board, "pump");
  m.parts.bellows.userData.action = "pump";
  pipe(
    m,
    [
      [1.58, 1.01, 0],
      [1.69, 1.24, 0],
      [1.93, 1.36, 0],
      [2.24, 1.37, 0],
      [2.37, 1.29, 0],
    ],
    0.068,
    leather,
    board,
  );
  for (const x of [1.58, 2.37])
    m.cylinder(
      0.072,
      0.022,
      [x, 0.22 + 1.55 * (0.59 + (0.27 * (x - 1.9)) / 1.21), 0],
      m.bright,
      board,
    );
  pipe(
    m,
    [
      [0.9, 0.5, 0],
      [0.1, 0.8, 0],
      [-0.5, 0.8, 0],
    ],
    0.14,
  );
  for (const x of [-1.7, -0.73]) {
    m.box([0.18, 0.39, 1.03], [x, 0.26, 0], m.wood);
    m.box([0.26, 0.065, 1.15], [x, 0.11, 0], m.brass);
  }
  m.box([1.4, 0.14, 1.3], [-1.2, 0.5, 0]);
  m.box([1.4, 0.1, 1.3], [-1.2, 1.05, 0]);
  m.parts.ribbon = m.box([0.95, 0.02, 0.22], [-1.2, 0.85, 0], m.ivory);
  m.box([0.16, 0.5, 1.3], [-0.5, 0.8, 0]);
  for (const x of [-1.76, -0.65])
    for (const z of [-0.52, 0.52]) {
      m.cylinder(0.046, 0.6, [x, 0.77, z], m.brass);
      m.cylinder(0.077, 0.036, [x, 1.12, z], m.bright);
    }
  const lipMaterial = leather;
  const lips = ring(m, 0.53, 0.12, [-2.2, 0.9, 0], lipMaterial);
  lips.rotation.y = Math.PI / 2;
  m.target(lips, "mouth");
  m.parts.lips = lips;
  for (const side of [-1, 1])
    oval(m, [0.43, 0.13, 0.12], [0, side * 0.41, 0], leather, lips);
  const socket = vessel(
    m,
    [
      [0.24, 0],
      [0.29, 0.04],
      [0.28, 0.12],
      [0.22, 0.23],
    ],
    0.04,
    [-1.87, 0.86, 0],
    m.brass,
  );
  socket.rotation.z = Math.PI / 2;
  bead(m, 0.135, 0.025, [-1.6, 1.5, 0]);
  pipe(
    m,
    [
      [-1.6, 1, 0],
      [-1.6, 1.55, 0],
    ],
    0.12,
  );
  m.parts.valve = m.box([0.4, 0.06, 0.35], [-1.6, 1.65, 0], lipMaterial);
  m.target(m.parts.valve, "nose");
  m.plaque("SILK RIBBON", [-1.16, 0.05, 1.258], 0.95);
  m.parts.reedAir = new AirCurrent(m.root, [
    [1.51, .45, 0, .14], [.90, .50, 0, .10], [.10, .80, 0, .10],
    [-.52, .80, 0, .10], [-1.24, .87, 0, .15],
  ]);
  m.parts.mouthAir = new AirCurrent(m.root, [
    [-1.23, .87, 0, .11], [-1.87, .86, 0, .15], [-2.20, .90, 0, .18],
    [-2.67, .93, .03, .28], [-3.29, 1.04, .09, .40],
    [-3.87, 1.24, .21, .53], [-4.26, 1.47, .36, .56],
  ], { phase: .4 });
  m.parts.noseAir = [new AirCurrent(m.root, [
    [-1.60, 1.46, 0, .065], [-1.64, 1.58, .05, .09],
    [-1.80, 1.78, .14, .15], [-1.92, 2.12, .20, .24],
    [-2.13, 2.45, .20, .32], [-2.38, 2.75, .10, .41],
  ], { phase: 2.3 })];
}

export function drawDarwin(m, time, p, active) {
  const t = p.mechanismTime ?? time;
  m.parts.lips.scale.y = 0.08 + p.mouth * 0.92;
  m.parts.valve.rotation.z = -p.nose * 0.8;
  m.parts.ribbon.position.y = 0.85 + (active ? 0.035 * Math.sin(t * 40) : 0);
  m.parts.bellows.scale.y = active ? 0.85 + 0.15 * Math.sin(t * 3) : 1;
}
