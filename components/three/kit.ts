import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** What an object can react to on any given frame. All eased by the engine. */
export interface ObjectInput {
  /** Seconds of idle motion. Holds still when motion is paused or reduced. */
  time: number;
  dt: number;
  /** 0 to 1. The card is hovered, focused, or centered on a phone. */
  hover: number;
  /** 0 to 1, and slightly past either end while it springs. */
  press: number;
  /** Pointer position over the object, -1 to 1 on each axis. */
  x: number;
  y: number;
  /** 0 to 1. The lab's own number: charge, water, breath, pressure. */
  value: number;
  /** How fast `value` is moving, in units per second. */
  speed: number;
}

export interface LabObject {
  root: T.Object3D;
  /** Where `value` rests when no lab is driving it. */
  rest: number;
  update(input: ObjectInput): void;
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, n: number) => {
  const t = clamp01((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ─── Materials ───────────────────────────────────────────────────────────────

// Real surfaces are never perfectly even. Smooth noise, fixed to the object,
// nudges the roughness and bends the lacquer a hair, so highlights look found
// instead of computed.
const NOISE = /* glsl */ `
  float speck(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float drift(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
`;

// At an outline, a normal can tip just past sideways and the lacquer turns black.
// Tip it back until it faces the camera again.
const FACE_CAMERA = (name: string) => `
        {
          vec3 toEye = normalize(vViewPosition);
          float past = 0.04 - dot(${name}, toEye);
          if (past > 0.0) ${name} = normalize(${name} + toEye * past);
        }`;

/** `wear` varies the roughness. `ripple` bends the clear coat's reflections. */
function worn<M extends T.MeshStandardMaterial>(material: M, wear: number, ripple = 0): M {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vSpot;\n${NOISE}`)
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float worn = drift(vSpot * 2.7) * 0.65 + drift(vSpot * 9.0 + 4.0) * 0.35;
        roughnessFactor = clamp(roughnessFactor + (worn - 0.5) * ${wear.toFixed(3)}, 0.03, 1.0);`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <clearcoat_normal_fragment_begin>",
      ripple
        ? `${FACE_CAMERA("normal")}
        #include <clearcoat_normal_fragment_begin>
        clearcoatNormal = normalize(clearcoatNormal + ${ripple.toFixed(3)} * (vec3(drift(vSpot * 6.0), drift(vSpot * 6.0 + 17.0), 0.5) - 0.5));
        ${FACE_CAMERA("clearcoatNormal")}`
        : `${FACE_CAMERA("normal")}
        #include <clearcoat_normal_fragment_begin>`,
    );
  };
  material.customProgramCacheKey = () => `worn ${wear} ${ripple}`;
  return material;
}

/** Soft-touch molded plastic: the house material. */
export const clay = (color: string, roughness = 0.42) =>
  worn(
    new T.MeshPhysicalMaterial({
      color,
      roughness,
      metalness: 0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.24,
    }),
    0.16,
    0.05,
  );

/** Glazed ceramic or lacquer, with a tight highlight. */
export const gloss = (color: string, roughness = 0.2) =>
  worn(
    new T.MeshPhysicalMaterial({
      color,
      roughness: roughness + 0.12,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.045,
    }),
    0.1,
    0.07,
  );

/** Matte rubber. */
export const matte = (color: string, roughness = 0.85) =>
  worn(new T.MeshStandardMaterial({ color, roughness, metalness: 0 }), 0.12);

/** Woven cloth: no shine head on, a soft glow along the edges. */
export const cloth = (color: string, glow: string) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness: 0.92,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.45,
    sheenColor: new T.Color(glow),
  });

export const metal = (color: string, roughness = 0.24) =>
  worn(new T.MeshStandardMaterial({ color, roughness, metalness: 1, envMapIntensity: 1.25 }), 0.12);

/**
 * Clear shell. Cheap on purpose: no transmission pass. Like real glass, it is
 * nearly invisible face on, reflects more at an angle, and keeps its highlights
 * at full strength however clear it is.
 */
export const glass = (color: string, opacity = 0.22) => {
  const material = new T.MeshPhysicalMaterial({
    color,
    roughness: 0.03,
    metalness: 0,
    envMapIntensity: 1.5,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float facing = saturate(dot(normal, normalize(vViewPosition)));
      float grazing = pow(1.0 - facing, 4.0);
      vec3 shine = totalSpecular * (1.0 + grazing);
      float body = mix(diffuseColor.a, min(1.0, diffuseColor.a + 0.3), grazing);
      float cover = saturate(max(shine.r, max(shine.g, shine.b)));
      float alpha = body + (1.0 - body) * cover;
      gl_FragColor = vec4((totalDiffuse * body + shine) / max(alpha, 0.001), alpha);`,
    );
  };
  material.customProgramCacheKey = () => "clear glass";
  return material;
};

// ─── Geometry ────────────────────────────────────────────────────────────────

export interface Builder {
  add<M extends T.Material>(
    geometry: T.BufferGeometry,
    material: M,
    parent?: T.Object3D,
  ): T.Mesh<T.BufferGeometry, M>;
  group(parent?: T.Object3D): T.Group;
}

export function builder(root: T.Object3D): Builder {
  return {
    add(geometry, material, parent = root) {
      const mesh = new T.Mesh(geometry, material);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    },
    group(parent = root) {
      const group = new T.Group();
      parent.add(group);
      return group;
    },
  };
}

export const vec = (x: number, y: number, z = 0) => new T.Vector3(x, y, z);

export const roundedBox = (
  w: number,
  h: number,
  d: number,
  radius = 0.1,
  segments = 6,
) => new RoundedBoxGeometry(w, h, d, segments, radius);

export const tube = (
  points: T.Vector3[],
  radius: number,
  closed = false,
  segments = 96,
) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(points, closed),
    segments,
    radius,
    16,
    closed,
  );

/** Spin a smoothed profile. Points run bottom to top as [radius, height]. */
export function lathe(points: [number, number][], segments = 72, samples = 80) {
  const curve = new T.SplineCurve(points.map(([x, y]) => new T.Vector2(x, y)));
  const profile = curve
    .getSpacedPoints(samples)
    .map((p) => new T.Vector2(Math.max(0, p.x), p.y));
  return new T.LatheGeometry(profile, segments);
}

/** An extruded outline with a deep round bevel, so flat shapes look inflated. */
export function puffy(
  shape: T.Shape,
  depth: number,
  bevel: number,
  curveSegments = 40,
) {
  const geometry = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 12,
    curveSegments,
    steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/** Bow a flat pane's shading like a real lens, so reflections slide across it. */
export function bowed(geometry: T.BufferGeometry, curve = 0.5) {
  const at = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const n = new T.Vector3();
  for (let i = 0; i < at.count; i++) {
    n.set(at.getX(i) * curve, at.getY(i) * curve, 1).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return geometry;
}

/** A star or polygon outline with its corners rounded off. */
export function roundedOutline(points: [number, number][], radius: number) {
  const shape = new T.Shape();
  const count = points.length;
  points.forEach((point, i) => {
    const p = new T.Vector2(...point);
    const before = new T.Vector2(...points[(i + count - 1) % count]);
    const after = new T.Vector2(...points[(i + 1) % count]);
    const inward = before.clone().sub(p);
    const outward = after.clone().sub(p);
    const r = Math.min(radius, inward.length() / 2, outward.length() / 2);
    const start = p.clone().add(inward.setLength(r));
    const end = p.clone().add(outward.setLength(r));
    if (i === 0) shape.moveTo(start.x, start.y);
    else shape.lineTo(start.x, start.y);
    shape.quadraticCurveTo(p.x, p.y, end.x, end.y);
  });
  shape.closePath();
  return shape;
}

/** A tube whose thickness changes along its length, closed at both tips. */
export function taperedTube(
  curve: T.Curve<T.Vector3>,
  radiusAt: (s: number) => number,
  rows = 96,
  sides = 36,
) {
  const FINE = 400;
  const frames = curve.computeFrenetFrames(FINE, false);
  const positions: number[] = [];
  const indices: number[] = [];
  const center = new T.Vector3();
  const offset = new T.Vector3();
  for (let i = 0; i <= rows; i++) {
    // Rows bunch up toward the tips, so rounded ends really look round.
    const s = 0.5 - 0.5 * Math.cos((Math.PI * i) / rows);
    const frame = Math.round(s * FINE);
    curve.getPointAt(s, center);
    const r = radiusAt(s);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      offset
        .copy(frames.normals[frame])
        .multiplyScalar(Math.cos(a) * r)
        .addScaledVector(frames.binormals[frame], Math.sin(a) * r);
      positions.push(
        center.x + offset.x,
        center.y + offset.y,
        center.z + offset.z,
      );
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  weldSeam(geometry, rows, sides);
  return geometry;
}

/** Average the normals where a wrapped surface meets itself. */
export function weldSeam(geometry: T.BufferGeometry, rows: number, cols: number) {
  const normal = geometry.getAttribute("normal") as T.BufferAttribute;
  const a = new T.Vector3();
  const b = new T.Vector3();
  for (let i = 0; i <= rows; i++) {
    const first = i * (cols + 1);
    const last = first + cols;
    a.fromBufferAttribute(normal, first);
    b.fromBufferAttribute(normal, last);
    a.add(b).normalize();
    normal.setXYZ(first, a.x, a.y, a.z);
    normal.setXYZ(last, a.x, a.y, a.z);
  }
}
