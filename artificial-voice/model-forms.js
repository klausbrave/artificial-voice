import * as THREE from "three";

export function turned(
  m,
  profile,
  position,
  material,
  parent = m.root,
  segments = 48,
) {
  return m.mesh(
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      segments,
    ),
    material,
    position,
    parent,
  );
}

export function bead(
  m,
  radius,
  thickness,
  position,
  material = m.bright,
  parent = m.root,
) {
  const mesh = m.mesh(
    new THREE.TorusGeometry(radius, thickness, 8, 40),
    material,
    position,
    parent,
  );
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function oval(m, radii, position, material, parent = m.root) {
  const mesh = m.mesh(
    new THREE.SphereGeometry(1, 28, 18),
    material,
    position,
    parent,
  );
  mesh.scale.set(...radii);
  return mesh;
}

export function pipe(
  m,
  points,
  radius = 0.07,
  material = m.brass,
  parent = m.root,
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((point) => new THREE.Vector3(...point)),
  );
  return m.mesh(
    new THREE.TubeGeometry(
      curve,
      Math.min(40, points.length * 6),
      radius,
      8,
      false,
    ),
    material,
    [0, 0, 0],
    parent,
  );
}

// Aspect ratios follow the vessel's actual size, including the return around its open lip.
export function vessel(m, outer, wall, position, material, parent = m.root) {
  const inner = outer
    .slice()
    .reverse()
    .map(([r, y]) => [Math.max(0.001, r - wall), y]);
  return turned(m, [...outer, ...inner], position, material, parent);
}
