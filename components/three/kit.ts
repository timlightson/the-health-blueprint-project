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

/** Soft-touch molded plastic: the house material. */
export const clay = (color: string, roughness = 0.42) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });

/** Glazed ceramic or lacquer, with a tight highlight. */
export const gloss = (color: string, roughness = 0.2) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });

/** Matte fabric or rubber. */
export const matte = (color: string, roughness = 0.85) =>
  new T.MeshStandardMaterial({ color, roughness, metalness: 0 });

export const metal = (color: string, roughness = 0.24) =>
  new T.MeshStandardMaterial({ color, roughness, metalness: 0.95 });

/** Clear shell. Cheap on purpose: no transmission pass, just reflections. */
export const glass = (color: string, opacity = 0.22) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.7,
    transparent: true,
    opacity,
    depthWrite: false,
  });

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
