import * as THREE from "three";
import { bead, oval, pipe, turned } from "./model-forms.js";
import { surface } from "./materials.js";

export function sistrum(m) {
  m.camera.position.set(2.4, 3.03, 7.56);
  m.controls.target.set(0, 2.1, 0);
  const frame = new THREE.Group();
  m.root.add(frame);
  m.parts.shaker = frame;
  const bronze = surface("bronze", 0.72, 0.8, 0.42);
  const handle = turned(
    m,
    [
      [0, 0.1],
      [0.14, 0.1],
      [0.184, 0.14],
      [0.18, 0.2],
      [0.145, 0.25],
      [0.113, 0.56],
      [0.101, 1.02],
      [0.126, 1.37],
      [0.19, 1.46],
      [0.19, 1.54],
      [0.14, 1.58],
      [0, 1.59],
    ],
    [0, 0, 0],
    bronze,
    frame,
  );
  m.target(handle, "shake");
  for (const [r, y] of [
    [0.17, 0.19],
    [0.146, 0.255],
    [0.152, 1.43],
    [0.187, 1.5],
  ])
    bead(m, r, 0.014, [0, y, 0], m.bright, handle);

  // A broad cast strip returns into the capital on either side of the head.
  const arch = new THREE.Shape();
  arch.moveTo(-0.34, 2.06);
  arch.bezierCurveTo(-0.58, 2.46, -0.76, 3.03, -0.69, 3.56);
  arch.bezierCurveTo(-0.61, 4.12, -0.22, 4.3, 0, 4.32);
  arch.bezierCurveTo(0.26, 4.29, 0.62, 4.07, 0.69, 3.56);
  arch.bezierCurveTo(0.76, 3.06, 0.59, 2.45, 0.34, 2.06);
  arch.lineTo(0.248, 2.08);
  arch.bezierCurveTo(0.47, 2.55, 0.639, 3.1, 0.581, 3.55);
  arch.bezierCurveTo(0.53, 3.94, 0.248, 4.16, 0, 4.201);
  arch.bezierCurveTo(-0.25, 4.16, -0.53, 3.94, -0.581, 3.55);
  arch.bezierCurveTo(-0.639, 3.1, -0.47, 2.55, -0.248, 2.08);
  arch.closePath();
  m.mesh(
    new THREE.ExtrudeGeometry(arch, {
      depth: 0.17,
      bevelEnabled: true,
      bevelSize: 0.023,
      bevelThickness: 0.024,
      bevelSegments: 3,
      curveSegments: 18,
    }),
    bronze,
    [0, 0, -0.082],
    frame,
  );

  const face = turned(
    m,
    [
      [0.04, 0],
      [0.12, 0.035],
      [0.21, 0.15],
      [0.246, 0.28],
      [0.265, 0.39],
      [0.24, 0.5],
      [0.17, 0.55],
      [0.02, 0.56],
    ],
    [0, 1.53, 0],
    bronze,
    frame,
  );
  face.scale.z = 0.71;
  m.target(face, "shake");
  for (const side of [-1, 1]) {
    const ear = oval(
      m,
      [0.192, 0.078, 0.066],
      [side * 0.315, 1.91, 0],
      bronze,
      frame,
    );
    ear.rotation.z = side * 0.39;
    const innerEar = oval(
      m,
      [0.12, 0.031, 0.015],
      [side * 0.345, 1.925, 0.055],
      m.brass,
      frame,
    );
    innerEar.rotation.z = side * 0.39;
    for (const z of [-1, 1]) {
      const eye = oval(
        m,
        [0.061, 0.019, 0.015],
        [side * 0.092, 1.891, z * 0.153],
        m.dark,
        frame,
      );
      eye.rotation.z = side * 0.14;
      pipe(
        m,
        [
          [side * 0.029, 1.936, z * 0.16],
          [side * 0.088, 1.963, z * 0.165],
          [side * 0.167, 1.951, z * 0.135],
        ],
        0.012,
        bronze,
        frame,
      );
      pipe(
        m,
        [
          [side * 0.2, 2.0, z * 0.09],
          [side * 0.247, 1.88, z * 0.09],
          [side * 0.233, 1.67, z * 0.094],
          [side * 0.3, 1.63, z * 0.07],
          [side * 0.321, 1.68, z * 0.064],
        ],
        0.04,
        bronze,
        frame,
      );
    }
  }
  for (const z of [-1, 1]) {
    oval(m, [0.045, 0.1, 0.046], [0, 1.835, z * 0.155], bronze, frame);
    oval(m, [0.067, 0.018, 0.021], [0, 1.719, z * 0.124], m.brass, frame);
  }
  m.box([0.77, 0.105, 0.28], [0, 2.088, 0], bronze, frame);
  m.box([0.7, 0.042, 0.25], [0, 2.155, 0], m.bright, frame);
  m.parts.rings = [];
  for (const [row, [y, halfWidth]] of [
    [2.58, 0.55],
    [3.08, 0.69],
    [3.58, 0.675],
  ].entries()) {
    const rod = m.cylinder(
      0.03,
      halfWidth * 2 + 0.16,
      [0, y, 0],
      m.bright,
      frame,
    );
    rod.rotation.z = Math.PI / 2;
    for (const side of [-1, 1])
      oval(
        m,
        [0.045, 0.051, 0.049],
        [side * (halfWidth + 0.073), y, 0],
        bronze,
        frame,
      );
    for (const [i, x] of [-0.285, -0.013, 0.259].entries()) {
      const loop = m.mesh(
        new THREE.TorusGeometry(0.111 + (i % 2) * 0.013, 0.024, 10, 40),
        m.brass,
        [x, y - 0.097, 0],
        frame,
      );
      loop.rotation.set(
        0.06 * (row - 1),
        1.02 + 0.19 * Math.sin(i + row),
        0.1 * (i - 1),
      );
      loop.userData.baseX = x;
      m.parts.rings.push(loop);
    }
  }
}

export function bullroarer(m) {
  m.camera.position.set(3.12, 4.15, 8.15);
  m.controls.target.set(1.8, 2.16, 0);
  m.parts.swinging = false;
  const swivel = new THREE.Group();
  swivel.position.y = 2.2;
  m.root.add(swivel);
  m.parts.swivel = swivel;
  const cord = new THREE.MeshStandardMaterial({
    color: 0x79644a,
    roughness: 0.96,
  });
  const grip = new THREE.Group();
  m.root.add(grip);
  grip.position.set(0, 2.2, 0);
  const loop = m.mesh(
    new THREE.TorusGeometry(0.132, 0.027, 10, 40),
    cord,
    [0, 0, 0],
    grip,
  );
  loop.scale.set(0.78, 1.45, 1);
  m.target(loop, "swing");
  pipe(
    m,
    [
      [0.075, 0, 0],
      [0.52, -0.055, 0.012],
      [1.35, -0.065, 0.01],
      [2.17, 0, 0],
    ],
    0.024,
    cord,
    swivel,
  );
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.93);
  shape.bezierCurveTo(0.206, 0.86, 0.36, 0.42, 0.34, -0.18);
  shape.bezierCurveTo(0.3, -0.63, 0.15, -0.98, 0, -1.08);
  shape.bezierCurveTo(-0.14, -0.99, -0.32, -0.61, -0.34, -0.18);
  shape.bezierCurveTo(-0.37, 0.39, -0.2, 0.86, 0, 0.93);
  const hole = new THREE.Path();
  hole.absarc(0, 0.715, 0.049, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelSize: 0.024,
    bevelThickness: 0.018,
    bevelSegments: 3,
    curveSegments: 18,
  });
  const pos = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const crown =
      Math.max(0, 1 - (x / 0.36) ** 2) *
      Math.max(0, 1 - (y / 1.1) ** 2) *
      0.057;
    pos.setZ(i, z + (z > 0.03 ? crown : -crown));
    uv.setXY(i, (y + 1.1) * 0.48, x + 0.5);
  }
  geo.computeVertexNormals();
  const blade = m.mesh(geo, m.wood, [2.86, 0, 0], swivel);
  // Local Y is the blade’s long axis and runs through its tether hole.
  blade.rotation.order = "ZYX";
  blade.rotation.z = Math.PI / 2;
  m.parts.blade = blade;
  m.target(blade, "swing");
  pipe(
    m,
    [
      [-0.016, 0.72, 0.14],
      [-0.02, 0.73, -0.06],
      [0, 0.9, -0.055],
      [0.01, 1.04, 0],
      [0.01, 0.93, 0.088],
      [-0.016, 0.72, 0.14],
    ],
    0.023,
    cord,
    blade,
  );
  for (let i = 0; i < 4; i++) {
    const binding = m.mesh(
      new THREE.TorusGeometry(0.04, 0.014, 8, 20),
      cord,
      [2.03 + i * 0.025, 0, 0],
      swivel,
    );
    binding.rotation.y = Math.PI / 2;
  }
  const orbit = m.mesh(
    new THREE.TorusGeometry(2.86, 0.009, 6, 112),
    new THREE.MeshBasicMaterial({
      color: 0x817963,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
    [0, 2.2, 0],
  );
  orbit.rotation.x = Math.PI / 2;
  m.parts.orbit = orbit;
}

export function memnon(m) {
  m.camera.position.set(3.9, 3.72, 8.26);
  m.controls.target.set(-0.25, 1.9, 0.13);
  const stone = surface("quartzite", 0, 0.97, 0.78);
  m.box([2.9, 0.26, 3.2], [0, 0.04, 0], stone);
  m.box([2.08, 1.65, 1.45], [0, 0.91, -0.4], stone);
  m.box([1.92, 0.34, 1.87], [0, 1.63, -0.13], stone);
  // Irregular break between the surviving seated figure and the indicated upper body.
  const breakGeometry = new THREE.CylinderGeometry(1, 0.92, 0.46, 40, 1);
  const vertices = breakGeometry.attributes.position;
  for (let j = 0; j < vertices.count; j++) {
    const x = vertices.getX(j),
      y = vertices.getY(j),
      z = vertices.getZ(j);
    if (y > 0)
      vertices.setY(
        j,
        y +
          x * 0.23 +
          z * 0.12 +
          0.056 * Math.sin(x * 13 + z * 8) +
          0.048 * Math.cos(z * 16 - x * 5),
      );
  }
  breakGeometry.computeVertexNormals();
  const remnant = m.mesh(breakGeometry, stone, [0, 2.11, -0.03]);
  remnant.scale.set(0.66, 1, 0.5);
  const kilt = turned(
    m,
    [
      [0.61, 0],
      [0.7, 0.08],
      [0.78, 0.24],
      [0.72, 0.55],
      [0.58, 0.72],
      [0, 0.72],
    ],
    [0, 1.39, 0.12],
    stone,
  );
  kilt.scale.set(1.22, 1, 1.33);
  for (const side of [-1, 1]) {
    const x = side * 0.475;
    oval(m, [0.402, 0.285, 0.64], [x, 1.63, 0.52], stone);
    const shin = turned(
      m,
      [
        [0.17, 0],
        [0.195, 0.11],
        [0.244, 0.39],
        [0.265, 0.7],
        [0.24, 1.01],
        [0.29, 1.18],
        [0.27, 1.3],
      ],
      [x, 0.28, 0.82],
      stone,
    );
    shin.scale.z = 1.12;
    oval(m, [0.273, 0.147, 0.427], [x, 0.261, 1.02], stone);
    for (let i = 0; i < 5; i++)
      oval(
        m,
        [0.063 - i * 0.004, 0.069 - i * 0.004, 0.095],
        [x + side * (-0.18 + i * 0.084), 0.229, 1.35 - i * 0.027],
        stone,
      );
    for (let i = 0; i < 5; i++)
      pipe(
        m,
        [
          [side * (0.13 + i * 0.1), 1.99, 0.52],
          [side * (0.18 + i * 0.105), 1.87, 0.81],
          [side * (0.22 + i * 0.105), 1.7, 0.95],
        ],
        0.017,
        stone,
      );
  }
  const ghost = stone.clone();
  ghost.transparent = true;
  ghost.opacity = 0.36;
  ghost.depthWrite = false;
  const upper = new THREE.Group();
  m.root.add(upper);
  m.parts.upper = upper;
  const chest = turned(
    m,
    [
      [0.55, 0],
      [0.62, 0.18],
      [0.64, 0.43],
      [0.78, 0.74],
      [0.8, 0.87],
      [0.61, 0.99],
      [0.254, 1.1],
    ],
    [0, 1.94, -0.17],
    ghost,
    upper,
  );
  chest.scale.z = 0.63;
  for (const side of [-1, 1]) {
    const shoulder = oval(
      m,
      [0.26, 0.47, 0.26],
      [side * 0.72, 2.6, -0.095],
      ghost,
      upper,
    );
    shoulder.rotation.x = 0.2;
    const arm = oval(
      m,
      [0.19, 0.2, 0.49],
      [side * 0.75, 2.13, 0.3],
      ghost,
      upper,
    );
    arm.rotation.x = 0.33;
    oval(m, [0.16, 0.105, 0.21], [side * 0.71, 1.989, 0.68], ghost, upper);
  }
  const headdress = turned(
    m,
    [
      [0.45, 0],
      [0.48, 0.07],
      [0.4, 0.37],
      [0.36, 0.66],
      [0.3, 0.81],
      [0.15, 0.86],
      [0.02, 0.88],
    ],
    [0, 3.02, -0.19],
    ghost,
    upper,
  );
  headdress.scale.z = 0.93;
  const head = turned(
    m,
    [
      [0.07, 0],
      [0.165, 0.045],
      [0.23, 0.19],
      [0.255, 0.42],
      [0.24, 0.53],
      [0.12, 0.6],
    ],
    [0, 3.12, 0.045],
    ghost,
    upper,
  );
  head.scale.z = 0.86;
  oval(m, [0.055, 0.08, 0.06], [0, 3.4, 0.251], ghost, upper);
  for (const side of [-1, 1]) {
    oval(m, [0.081, 0.022, 0.025], [side * 0.105, 3.486, 0.22], ghost, upper);
    oval(m, [0.125, 0.31, 0.11], [side * 0.325, 3.11, 0.083], ghost, upper);
  }
  const sun = oval(
    m,
    [0.24, 0.24, 0.24],
    [-1.98, 2.7, 0],
    new THREE.MeshBasicMaterial({ color: 0xe3ad50 }),
  );
  m.target(sun, "sunrise");
  m.parts.sun = sun;
  m.parts.soundRings = [];
  for (let i = 0; i < 3; i++)
    m.parts.soundRings.push(
      m.mesh(
        new THREE.TorusGeometry(0.61 + i * 0.29, 0.014, 7, 48),
        new THREE.MeshBasicMaterial({
          color: 0xb4772e,
          transparent: true,
          opacity: 0.4,
        }),
        [0, 1.62, 1.52],
      ),
    );
}
