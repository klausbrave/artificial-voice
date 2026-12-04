import * as THREE from "three";
import { sistrum, bullroarer, memnon } from "../ancient-objects.js";
import { pipe as tube } from "../model-forms.js";
import { MuseumModel } from "../models.js";

function sphere(m, radius, position, material = m.brass, parent = m.root) {
  return m.mesh(
    new THREE.SphereGeometry(radius, 24, 16),
    material,
    position,
    parent,
  );
}
function waterMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0x459aaf,
    transparent: true,
    opacity: 0.45,
    roughness: 0.2,
    depthWrite: false,
  });
}
function bird(m, position, owl = false) {
  const group = new THREE.Group();
  group.position.set(...position);
  m.root.add(group);
  const body = sphere(m, 0.34, [0, 0.3, 0], m.brass, group);
  body.scale.set(owl ? 0.8 : 1.4, 1, 0.8);
  sphere(m, owl ? 0.27 : 0.21, [-0.2, 0.68, 0], m.brass, group);
  const beak = m.mesh(
    new THREE.ConeGeometry(0.08, 0.26, 12),
    m.brass,
    [-0.43, 0.67, 0],
    group,
  );
  beak.rotation.z = Math.PI / 2;
  for (const z of [-0.15, 0.15])
    sphere(m, 0.035, [-0.3, 0.75, z], m.dark, group);
  if (!owl) {
    const tail = m.mesh(
      new THREE.ConeGeometry(0.18, 0.6, 4),
      m.brass,
      [0.5, 0.4, 0],
      group,
    );
    tail.rotation.z = -Math.PI / 2;
  }
  return group;
}
function hydraulis(m) {
  m.camera.position.set(6.4, 5, 11);
  m.controls.target.set(0, 2.3, 0);
  m.box([5.5, 0.18, 2.4], [0, 0, 0]);
  m.box([4, 0.22, 1.8], [0, 2.2, 0]);
  for (const x of [-1.85, 1.85]) m.box([0.16, 2.2, 0.18], [x, 1.1, -0.6]);
  m.parts.pipeKeys = [];
  m.parts.organPipes = [];
  for (let i = 0; i < 5; i++) {
    const height = 2.5 / [1, 1.122, 1.26, 1.498, 1.682][i];
    const x = -1.1 + i * 0.55;
    const pipe = m.mesh(
      new THREE.CylinderGeometry(0.13, 0.13, height, 24, 1, true),
      m.brass,
      [x, 2.5 + height / 2, -0.2],
    );
    pipe.material = pipe.material.clone();
    m.parts.organPipes.push(pipe);
    const key = m.box([0.42, 0.1, 0.7], [x, 2.43, 0.6], m.ivory);
    m.target(key, "pipe", i);
    m.parts.pipeKeys.push(key);
    m.plaque(["C", "D", "E", "G", "A"][i], [x, 2.23, 0.99], 0.4);
  }
  const water = waterMaterial();
  m.cylinder(0.78, 1.2, [0, 0.75, 0], m.glass);
  m.cylinder(0.73, 0.8, [0, 0.56, 0], water);
  m.parts.airBell = m.mesh(
    new THREE.CylinderGeometry(0.3, 0.65, 0.9, 24, 1, true),
    m.brass,
    [0, 0.95, 0],
  );
  tube(m, [
    [0, 1.4, 0],
    [0, 2.3, 0],
  ]);
  m.parts.pumpHandles = [];
  for (const x of [-1.4, 1.4]) {
    m.cylinder(0.27, 1, [x, 0.9, 0], m.glass);
    const handle = m.box([0.65, 0.09, 0.22], [x, 1.65, 0], m.wood);
    m.target(handle, "wind");
    m.parts.pumpHandles.push(handle);
    tube(m, [
      [x, 0.45, 0],
      [x / 2, 0.4, 0],
      [0, 0.65, 0],
    ]);
  }
  m.plaque("WATER / AIR", [0, 0.25, 1.2], 1.8);
}
function heron(m) {
  m.camera.position.set(7, 5.3, 11);
  m.controls.target.set(0, 2, 0);
  m.box([5.8, 0.14, 2.6], [0, 0, 0]);
  m.box([4.8, 1.75, 2], [0, 1, 0], m.glass);
  m.parts.water = m.box([4.6, 0.55, 1.8], [0, 0.43, 0], waterMaterial());
  m.box([4.9, 0.12, 2.1], [0, 1.94, 0], m.wood);
  tube(
    m,
    [
      [-1.5, 0.2, 0],
      [-1.5, 2.25, 0],
    ],
    0.08,
  );
  const funnel = m.mesh(
    new THREE.ConeGeometry(0.58, 0.58, 32, 1, true),
    m.brass,
    [-1.5, 2.35, 0],
  );
  funnel.rotation.z = Math.PI;
  m.target(funnel, "pour");
  const stream = m.cylinder(0.035, 1.4, [-1.5, 3.3, 0], waterMaterial());
  m.parts.stream = stream;
  m.box([0.6, 0.4, 0.4], [-1.5, 4.05, 0], m.brass);
  tube(
    m,
    [
      [-2.2, 0.1, -0.75],
      [-2.2, 4.05, -0.75],
      [-1.5, 4.05, 0],
    ],
    0.12,
  );
  tube(m, [
    [1.3, 1.6, 0],
    [1.3, 3.3, 0],
    [0.7, 3.3, 0],
    [0.6, 2.55, 0.4],
  ]);
  const bowl = m.mesh(
    new THREE.SphereGeometry(
      0.42,
      24,
      16,
      0,
      Math.PI * 2,
      Math.PI / 2,
      Math.PI / 2,
    ),
    m.brass,
    [0.55, 2.6, 0.45],
  );
  m.cylinder(0.35, 0.04, [0.55, 2.56, 0.45], waterMaterial());
  const outlet = m.cylinder(0.055, 0.6, [0.6, 2.9, 0.4], m.brass);
  m.target(outlet, "immersion");
  m.parts.outlet = outlet;
  m.parts.bird = bird(m, [1.45, 3.1, 0]);
  tube(
    m,
    [
      [1.3, 2, 0],
      [2, 2.65, 0],
      [2.4, 2.95, 0],
    ],
    0.055,
  );
  m.parts.owl = bird(m, [2.3, 2.9, 0], true);
  m.parts.airDots = [];
  for (let i = 0; i < 16; i++)
    m.parts.airDots.push(
      sphere(
        m,
        0.035,
        [0, 0, 0],
        new THREE.MeshBasicMaterial({ color: 0xd9a242 }),
      ),
    );
}
const builders = { sistrum, bullroarer, hydraulis, memnon, heron };

function drawMechanism(m, time, p, active) {
  const t = p.mechanismTime ?? time;
  const motion = p.motion ?? 0.45;
  if (m.kind === "sistrum") {
    const angle = active
      ? Math.sin(t * (1.5 + 8 * motion) * Math.PI) * 0.16
      : 0;
    m.parts.shaker.rotation.z = angle;
    m.parts.rings.forEach((r, i) => {
      r.position.x = r.userData.baseX + angle * Math.sin(i + 1) * 0.8;
    });
  }
  if (m.kind === "bullroarer") {
    m.parts.swivel.rotation.y = active
      ? t * (0.6 + motion * 2) * Math.PI * 2
      : 0;
    m.parts.blade.rotation.y = active ? t * (5 + motion * 20) : 0;
  }
  if (m.kind === "hydraulis") {
    m.parts.pipeKeys.forEach((key, i) => {
      key.position.y =
        2.43 - (active && i === Math.round(p.pipe ?? 0) ? 0.09 : 0);
    });
    m.parts.organPipes.forEach((pipe, i) => {
      pipe.material.emissive.setHex(
        active && i === Math.round(p.pipe ?? 0) ? 0x734717 : 0,
      );
    });
    m.parts.pumpHandles.forEach((handle, i) => {
      handle.position.y =
        1.65 + (active ? 0.13 * Math.sin(t * 5 + i * Math.PI) : 0);
    });
  }
  if (m.kind === "heron") {
    const flowing = active && p.breath > 0.01;
    m.parts.stream.visible = flowing;
    m.parts.water.scale.y = 0.65 + (flowing ? (t * 0.13) % 1 : 0.2);
    m.parts.outlet.position.y = 3.03 - (p.immersion ?? 0.7) * 0.47;
    m.parts.owl.rotation.y = flowing ? Math.PI : 0;
    m.parts.airDots.forEach((dot, i) => {
      const progress = (t * 0.7 + i / 16) % 1;
      dot.visible = flowing;
      dot.position.set(1.3, 1.1 + progress * 2.1, 0);
    });
  }
  if (m.kind === "memnon") {
    m.parts.sun.position.y = 0.5 + (p.sun ?? 0.2) * 4;
    m.parts.soundRings.forEach((r, i) => {
      r.visible = active && p.sun >= 0.5;
      r.scale.setScalar(1 + ((t + i * 0.3) % 1));
    });
  }
}

export class PrecursorModel extends MuseumModel {
  build(kind) {
    builders[kind](this);
  }
  draw(time, parameters, active = false) {
    drawMechanism(this, time, parameters, active);
    super.draw(time, parameters, active);
  }
}
