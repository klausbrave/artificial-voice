import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { DeviceInteraction } from "../artificial-voice/device-interaction.js";
import { precursorExhibits } from "../artificial-voice/archive/exhibits.js";
import { exhibits } from "../artificial-voice/exhibits.js";

test("every playable exhibit ships a WebP studio render", () => {
  for (const { id } of [...exhibits, ...precursorExhibits]) {
    const file = new URL(
      `../artificial-voice/media/studio/${id}.webp`,
      import.meta.url,
    );
    const data = readFileSync(file);
    expect(data.toString("ascii", 0, 4)).toBe("RIFF");
    expect(data.toString("ascii", 8, 12)).toBe("WEBP");
    expect(data.readUInt32LE(4) + 8).toBe(data.length);
  }
});

test("a raised rim operates its parent control through glass and is blocked by a closed cover", () => {
  const root = new THREE.Group();
  const control = new THREE.Group();
  control.userData.action = "pump";
  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial(),
  );
  control.add(rim);
  const lid = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial(),
  );
  lid.position.z = 1;
  root.add(control, lid);
  root.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 20);
  camera.position.z = 5;
  camera.updateMatrixWorld();
  const interaction = {
    model: {
      root,
      camera,
      raycaster: new THREE.Raycaster(),
      targets: [control],
    },
    canvas: {
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 200,
        height: 200,
      }),
    },
  };
  const pick = () =>
    DeviceInteraction.prototype.pick.call(interaction, {
      clientX: 100,
      clientY: 100,
    });
  expect(pick()).toBeNull();
  lid.material.transparent = true;
  expect(pick().object).toBe(control);
  lid.visible = false;
  expect(pick().object).toBe(control);
  control.visible = false;
  expect(pick()).toBeNull();
});
