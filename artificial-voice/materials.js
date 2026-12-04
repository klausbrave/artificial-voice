import * as THREE from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import studioUrl from "./media/materials/studio.hdr?url";

const files = import.meta.glob("./media/materials/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const textures = new Map();
const manager = new THREE.LoadingManager();
let mapsReady = Promise.resolve();
manager.onStart = () => {
  mapsReady = new Promise(resolve => { manager.onLoad = resolve; });
};
const loader = new THREE.TextureLoader(manager);
let studio;

export function studioReady() {
  return Promise.all([mapsReady, studio]);
}

function surfaceMap(name, channel = "color") {
  const file = channel === "color" ? name : `${name}-${channel}`;
  if (!textures.has(file)) {
    const texture = loader.load(files[`./media/materials/${file}.webp`]);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace =
      channel === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.anisotropy = 4;
    textures.set(file, texture);
  }
  return textures.get(file);
}

export function surface(name, metalness, roughness, relief = 1) {
  return new THREE.MeshStandardMaterial({
    name,
    map: surfaceMap(name),
    normalMap: surfaceMap(name, "normal"),
    roughnessMap: name === "quartzite" ? null : surfaceMap(name, "rough"),
    normalScale: new THREE.Vector2(relief, relief),
    metalness,
    roughness,
  });
}

export function moldedPlastic(color, roughness) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    normalMap: surfaceMap("polymer", "normal"),
    normalScale: new THREE.Vector2(0.38, 0.38),
  });
}

export function lightStudio(scene, intensity = 0.85) {
  // The exhibits share one decoded Vork light probe. Three prefilters it per WebGL context.
  studio ??= new HDRLoader()
    .loadAsync(studioUrl)
    .then((texture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      return texture;
    })
    .catch(() => {
      // Direct lights still work. Let the next exhibit retry a failed probe request.
      studio = undefined;
      return null;
    });
  scene.environmentIntensity = intensity;
  studio.then((texture) => {
    if (texture) scene.environment = texture;
  });
}
