import * as THREE from "three";
import scores from "../../artificial-voice/data/historical-controls.json";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

// Keep the live pose and textures. Controls, HTML handles and callbacks are editor data.
function visibleCopy(object) {
  const copy = object.isMesh
    ? new THREE.Mesh(object.geometry, object.material)
    : new THREE.Group();
  copy.position.copy(object.position);
  copy.quaternion.copy(object.quaternion);
  copy.scale.copy(object.scale);
  for (const child of object.children)
    if (child.visible) copy.add(visibleCopy(child));
  return copy;
}

export async function exportModel(id, view, aspect) {
  const model = window.exhibit.models.get(id);
  const state = window.exhibit.states.get(id);
  if (id === "pattern") model.setPattern(scores["never-kill"].pattern);
  if (id === "speak") model.render(0);
  else model.draw(0, state, false, false);
  const root = visibleCopy(model.root);
  root.updateMatrixWorld(true);
  const forward = view
    ? new THREE.Vector3(...view).normalize()
    : model.camera.position.clone().sub(model.controls.target).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(forward).normalize();
  const up = forward.clone().cross(right);
  const frame = new THREE.Box3();
  let floor = Infinity;
  const point = new THREE.Vector3(),
    projected = new THREE.Vector3();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      floor = Math.min(floor, point.y);
      frame.expandByPoint(
        projected.set(point.dot(right), point.dot(up), point.dot(forward)),
      );
    }
  });
  const centre = frame.getCenter(new THREE.Vector3());
  const size = frame.getSize(new THREE.Vector3());
  const target = right
    .multiplyScalar(centre.x)
    .addScaledVector(up, centre.y)
    .addScaledVector(forward, centre.z);
  const camera = target.clone().addScaledVector(forward, 28);
  const scale = Math.max(size.x, size.y * aspect) * 1.16;
  const glb = await new GLTFExporter().parseAsync(root, { binary: true });
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.readAsDataURL(new Blob([glb]));
  });
  return {
    data,
    floor,
    scale,
    target: target.toArray(),
    camera: camera.toArray(),
  };
}
