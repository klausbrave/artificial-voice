import * as THREE from "three";

// Each knot gives the centre of the airway and the radius available for drift.
// Separately phased folds share one mesh and one draw call per airway.
function currentGeometry(knots) {
  const curve = new THREE.CatmullRomCurve3(
    knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  const length = curve.getLength();
  const steps = Math.max(32, Math.ceil(length * 14));
  const folds = 5;
  const row = folds * 2;
  const frames = curve.computeFrenetFrames(steps, false);
  const positions = [], normals = [], tangents = [], uv = [], air = [], indices = [];
  const point = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = curve.getUtoTmapping(u);
    curve.getPoint(t, point);
    const k = t * (knots.length - 1);
    const left = Math.min(Math.floor(k), knots.length - 2);
    const radius = THREE.MathUtils.lerp(knots[left][3], knots[left + 1][3], k - left);
    for (let layer = 0; layer < folds; layer++) {
      const first = positions.length / 3;
      for (const side of [-1, 1]) {
        positions.push(point.x, point.y, point.z);
        normals.push(...frames.normals[i].toArray());
        tangents.push(...frames.tangents[i].toArray());
        uv.push(u, side);
        air.push(radius, u * length, layer);
      }
      if (i) {
        const previous = first - row;
        indices.push(previous, previous + 1, first, first, previous + 1, first + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("along", new THREE.Float32BufferAttribute(tangents, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("air", new THREE.Float32BufferAttribute(air, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 2 * Math.max(...knots.map(k => k[3]));
  return geometry;
}

const vertexShader = /* glsl */ `
  attribute vec3 along;
  attribute vec3 air; // radius, distance along the route, fold index
  uniform float clock;
  uniform float strength;
  #ifdef BORE_COUNT
    uniform vec2 boreEnds;
    uniform float bore[BORE_COUNT];
  #endif
  varying vec4 veil;
  varying float travel;

  void main() {
    float radius = air.x;
    #ifdef BORE_COUNT
      float sampleAt = clamp((position.x - boreEnds.x) / (boreEnds.y - boreEnds.x), 0., 1.) * float(BORE_COUNT - 1);
      int left = int(floor(sampleAt));
      float clearance = mix(bore[left], bore[min(left + 1, BORE_COUNT - 1)], fract(sampleAt));
      float outside = smoothstep(boreEnds.y + .12, boreEnds.y + .85, position.x);
      radius = mix(min(radius, clearance * .68), radius, outside);
    #endif
    radius *= mix(.59, 1., strength);
    float seed = air.z * 2.39996;
    travel = air.y - clock * 1.18;
    float roll = 2.55 * travel + .87 * sin(1.46 * travel + .5);
    float fine = step(.5, air.z);
    vec2 bend = vec2(sin(roll), cos(roll * .73 + .8)) * .26;
    bend += fine * vec2(sin(roll + seed), cos(roll + seed + .65 * sin(travel + seed))) * .56;
    vec3 across = cross(along, normal);
    vec3 centre = position + radius * (normal * bend.x + across * bend.y);
    vec4 eye = modelViewMatrix * vec4(centre, 1.);
    vec3 direction = normalize(mat3(modelViewMatrix) * along);
    vec3 facing = cross(direction, normalize(-eye.xyz));
    // Keep a stable width even when looking almost directly down the pipe.
    float alignment = length(facing);
    facing += mat3(modelViewMatrix) * normal * max(0., .04 - alignment);
    float foldWidth = .29 + .12 * sin(roll * .83 + seed);
    float width = radius * mix(1.17, foldWidth, fine);
    eye.xyz += facing / max(length(facing), .0001) * width * uv.y;
    gl_Position = projectionMatrix * eye;
    veil = vec4(uv, seed, fine);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 shade;
  uniform vec3 light;
  uniform float strength;
  varying vec4 veil;
  varying float travel;
  void main() {
    float crosswise = veil.y;
    float seed = veil.z;
    float fine = veil.w;
    float eddy = sin(travel * 2.1 + seed + .74 * sin(travel * 1.37));
    float fold = crosswise + .21 * sin(travel * 3.05 + seed + crosswise);
    float soft = exp(-3.4 * fold * fold) * (1. - smoothstep(.66, 1., abs(crosswise)));
    float density = smoothstep(-1.18, .93, eddy + .37 * sin(travel * 4.37 + seed));
    float filament = exp(-12. * fold * fold);
    float ends = smoothstep(0., .04, veil.x) * (1. - smoothstep(.81, 1., veil.x));
    float alpha = strength * ends * soft * mix(.36, .67, fine) * mix(.24, 1., density);
    vec3 color = mix(shade, light, mix(.12, .79, fine * filament) * (.72 + .28 * density));
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

export class AirCurrent extends THREE.Mesh {
  constructor(parent, knots, { phase = 0, bore } = {}) {
    const uniforms = {
      clock: { value: phase },
      strength: { value: 0 },
      shade: { value: new THREE.Color(0x478fa8) },
      light: { value: new THREE.Color(0xc6eff9) },
    };
    if (bore) {
      uniforms.bore = { value: new Float32Array(bore.count) };
      uniforms.boreEnds = { value: new THREE.Vector2(bore.first, bore.last) };
    }
    super(currentGeometry(knots), new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms,
      defines: bore ? { BORE_COUNT: bore.count } : {},
      transparent: true, depthWrite: false, toneMapped: false,
      side: THREE.DoubleSide, forceSinglePass: true,
    }));
    this.phase = phase;
    this.bore = uniforms.bore?.value;
    // The cutaway tube walls are transparent. Composite the current consistently
    // through them as the viewer orbits. Opaque rims still write their own depth.
    if (bore) this.renderOrder = 1;
    this.visible = false;
    parent.add(this);
  }

  update(time, amount) {
    this.visible = amount > .01;
    this.material.uniforms.strength.value = Math.sqrt(THREE.MathUtils.clamp(amount, 0, 1));
    this.material.uniforms.clock.value = time + this.phase;
  }

  // The air occupies the same space as the playable hardware.
  raycast() {}
}
