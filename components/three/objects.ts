import * as T from "three";
import { LAB_THEMES, type LabId } from "@/components/labs/labs-meta";
import {
  bowed,
  builder,
  clamp01,
  clay,
  cloth,
  glass,
  gloss,
  lathe,
  matte,
  metal,
  mix,
  puffy,
  roundedBox,
  roundedOutline,
  smooth,
  taperedTube,
  tube,
  vec,
  type LabObject,
} from "./kit";
import type { RoomColors } from "./room";

// ─── The nine lab objects ────────────────────────────────────────────────────
// Each is an instrument: `value` is the lab's own number and the object shows it
// physically. They are illustrations, not anatomy.

/** Everything the engine can show: the nine labs, plus the homepage moon. */
export type ObjectId = LabId | "moon";

/** Per-lab shadow and edge light, so nothing is ever lit in plain gray. */
const LIGHT: Record<LabId, { floor: string; rim: string }> = {
  sleep: { floor: "#1d2456", rim: "#b9c4ff" },
  energy: { floor: "#6a3107", rim: "#fff0a6" },
  stress: { floor: "#6b1530", rim: "#ffd2c9" },
  hydration: { floor: "#0a3f74", rim: "#d5f4ff" },
  sound: { floor: "#33206e", rim: "#ecd9ff" },
  focus: { floor: "#0b4a34", rim: "#ddffd9" },
  breath: { floor: "#0d4f5a", rim: "#e6fff6" },
  caffeine: { floor: "#5b2c12", rim: "#ffe6bd" },
  vision: { floor: "#36490f", rim: "#f6ffc9" },
};

/** Everything a room needs to match the tile an object sits on. */
export const COLORS = {
  moon: { floor: "#0a0e2c", rim: "#a9b5ff", tile: "#5d62b8" },
  ...Object.fromEntries(
    Object.entries(LIGHT).map(([id, light]) => [id, { ...light, tile: LAB_THEMES[id as LabId].tile }]),
  ),
} as Record<ObjectId, RoomColors>;

const tint = (material: T.Material & { color: T.Color }, from: T.Color, to: T.Color, t: number) =>
  material.color.copy(from).lerp(to, clamp01(t));

// ─── Sleep: a moon over a pillow. Value is how rested you are. ───────────────

/** Two bowed sheets sewn at the edge, dented where something would rest. */
function cushion(a: number, b: number, h: number, dent: number) {
  const n = 44;
  const positions: number[] = [];
  const indices: number[] = [];
  const at = (i: number) => Math.sin((Math.PI / 2) * (-1 + (2 * i) / n));
  for (const side of [1, -1]) {
    const base = positions.length / 3;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n; j++) {
        const u = at(i);
        const v = at(j);
        const edge = Math.max(0, (1 - u ** 4) * (1 - v ** 4));
        const sink = side > 0 ? 1 - dent * Math.exp(-(u * u + v * v) * 3.4) : 0.72;
        positions.push(
          a * u * (1 - 0.075 * (1 - v * v)),
          side * h * edge ** 0.4 * sink,
          b * v * (1 - 0.075 * (1 - u * u)),
        );
      }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const p = base + i * (n + 1) + j;
        const q = p + n + 1;
        if (side > 0) indices.push(p, p + 1, q, q, p + 1, q + 1);
        else indices.push(p, q, p + 1, q, q + 1, p + 1);
      }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const seam: T.Vector3[] = [];
  const steps = 14;
  const corner = (u: number, v: number) =>
    vec(a * u * (1 - 0.075 * (1 - v * v)), 0, b * v * (1 - 0.075 * (1 - u * u)));
  for (let k = 0; k < steps; k++) seam.push(corner(-1 + (2 * k) / steps, -1));
  for (let k = 0; k < steps; k++) seam.push(corner(1, -1 + (2 * k) / steps));
  for (let k = 0; k < steps; k++) seam.push(corner(1 - (2 * k) / steps, 1));
  for (let k = 0; k < steps; k++) seam.push(corner(-1, 1 - (2 * k) / steps));
  return { geometry, seam };
}

const starShape = (outer: number) =>
  roundedOutline(
    Array.from({ length: 10 }, (_, i) => {
      const angle = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? outer * 0.52 : outer;
      return [Math.cos(angle) * r, Math.sin(angle) * r] as [number, number];
    }),
    outer * 0.22,
  );

/** The crescent on its own, so the homepage sky can use it too. */
export function crescent() {
  const root = new T.Group();
  const b = builder(root);
  const surface = clay("#ffd56a", 0.46);
  const pits = clay("#f0b542", 0.6);
  const R = 0.68;
  const from = 0.27 * Math.PI;
  const sweep = 1.46 * Math.PI;
  const angleAt = (s: number) => from + sweep * s;
  const radiusAt = (s: number) => 0.46 * Math.sin(Math.PI * Math.min(0.99995, Math.max(0.00005, s))) ** 0.68;
  const spine = new T.CatmullRomCurve3(
    Array.from({ length: 41 }, (_, i) => {
      const angle = angleAt(i / 40);
      return vec(Math.cos(angle) * R, Math.sin(angle) * R);
    }),
  );
  b.add(taperedTube(spine, radiusAt, 110, 44), surface);
  for (const [s, lift, size] of [
    [0.42, 0.13, 0.13],
    [0.6, -0.1, 0.085],
    [0.55, 0.2, 0.05],
    [0.3, -0.06, 0.07],
  ]) {
    const angle = angleAt(s);
    const r = radiusAt(s);
    const pit = b.add(new T.SphereGeometry(size, 28, 20), pits);
    const reach = R + lift;
    pit.position.set(
      Math.cos(angle) * reach,
      Math.sin(angle) * reach,
      Math.sqrt(Math.max(0, r * r - lift * lift)) - size * 0.18,
    );
    pit.scale.z = 0.32;
    pit.castShadow = false;
  }
  return { root, surface, pits };
}

function sleep(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const { geometry, seam } = cushion(1.24, 0.92, 0.4, 0.3);
  const pillow = b.group();
  pillow.position.y = -1.02;
  pillow.rotation.y = -0.16;
  b.add(geometry, cloth("#f1efff", "#ffffff"), pillow).receiveShadow = true;
  b.add(tube(seam, 0.026, true, 220), clay("#cdd3fb", 0.6), pillow);

  const moon = crescent();
  moon.root.scale.setScalar(0.86);
  root.add(moon.root);

  const starMaterial = clay("#fff3bf", 0.4);
  const stars = [
    { at: [0.98, 0.98, 0.25], size: 0.25, wake: 0.12 },
    { at: [0.36, 1.32, -0.35], size: 0.15, wake: 0.45 },
    { at: [1.3, 0.28, -0.25], size: 0.12, wake: 0.7 },
  ].map(({ at, size, wake }) => {
    const star = b.add(puffy(starShape(size), size * 0.12, size * 0.2, 10), starMaterial);
    star.position.set(at[0], at[1], at[2]);
    return { star, at, wake };
  });

  const bright = new T.Color("#ffd56a");
  const tired = new T.Color("#a9a7c4");
  const brightPit = new T.Color("#f0b542");
  const tiredPit = new T.Color("#8583a8");
  return {
    root,
    rest: 1,
    update({ time, hover, value }) {
      const rested = clamp01(value);
      tint(moon.surface, tired, bright, smooth(0, 0.75, rested));
      tint(moon.pits, tiredPit, brightPit, smooth(0, 0.75, rested));
      moon.root.position.set(
        -0.06,
        mix(-0.2, 0.3, rested) + Math.sin(time * 0.8) * 0.045 + hover * 0.08,
        0.05,
      );
      moon.root.rotation.set(
        0,
        0.16 + Math.sin(time * 0.5) * 0.16,
        mix(0.42, -0.2, rested) + Math.sin(time * 0.62) * 0.04 - hover * 0.16,
      );
      stars.forEach(({ star, at, wake }, i) => {
        const on = smooth(wake - 0.12, wake + 0.12, rested);
        star.scale.setScalar(Math.max(0.0001, on * (1 + Math.sin(time * 1.7 + i * 2) * 0.08 + hover * 0.22)));
        star.rotation.set(0, Math.sin(time * 0.7 + i) * 0.5, Math.sin(time * 0.6 + i) * 0.14 + hover * (i % 2 ? -0.6 : 0.6));
        star.position.y = at[1] + Math.sin(time * 0.9 + i * 1.4) * 0.05;
      });
    },
  };
}

/** The moon alone, hanging in the homepage sky. Value is how rested you are. */
function moon(): LabObject {
  const { root, surface, pits } = crescent();
  const bright = new T.Color("#ffdb7a");
  const tired = new T.Color("#9ea3c9");
  const brightPit = new T.Color("#f3b94a");
  const tiredPit = new T.Color("#787ea9");
  return {
    root,
    rest: 0.75,
    update({ time, hover, value }) {
      const rested = smooth(0, 0.8, clamp01(value));
      tint(surface, tired, bright, rested);
      tint(pits, tiredPit, brightPit, rested);
      surface.emissive.copy(surface.color);
      surface.emissiveIntensity = mix(0.02, 0.16, rested);
      root.scale.setScalar(1.2 + hover * 0.04);
      root.rotation.set(0, 0.12 + Math.sin(time * 0.5) * 0.14, -0.22 + Math.sin(time * 0.6) * 0.04);
    },
  };
}

// ─── Energy: a battery. Value is charge. ─────────────────────────────────────

function energy(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const battery = b.group();
  b.add(roundedBox(1.5, 2.16, 0.92, 0.36, 10), clay("#ff6a24", 0.34), battery);
  const cap = b.add(roundedBox(0.62, 0.34, 0.5, 0.14, 8), clay("#fff4df", 0.4), battery);
  cap.position.y = 1.16;
  const well = b.add(roundedBox(1.12, 1.72, 0.14, 0.07, 6), matte("#a8380a", 0.62), battery);
  well.position.z = 0.44;
  const cells = Array.from({ length: 4 }, (_, i) => {
    const material = clay("#ffe27a", 0.3);
    material.emissive = new T.Color("#ffb21e");
    const cell = b.add(roundedBox(0.92, 0.33, 0.18, 0.088, 8), material, battery);
    cell.position.set(0, -0.6 + i * 0.4, 0.5);
    return { cell, material };
  });
  const bolt = b.add(
    puffy(
      roundedOutline(
        [
          [0.13, 0.56],
          [-0.33, -0.08],
          [-0.03, -0.08],
          [-0.14, -0.56],
          [0.34, 0.12],
          [0.04, 0.12],
        ],
        0.05,
      ),
      0.06,
      0.075,
      8,
    ),
    gloss("#fff0a8", 0.25),
  );
  const off = new T.Color("#7d2a08");
  // The lit cells spill onto the case around them.
  const spill = new T.PointLight("#ffbf4a", 0, 1.7, 1.6);
  battery.add(spill);
  const full = new T.Color("#ffe883");
  const low = new T.Color("#ff5a3c");
  const lit = new T.Color();
  return {
    root,
    rest: 0.62,
    update({ time, hover, value }) {
      const charge = clamp01(mix(value, 1, hover));
      battery.rotation.set(0, -0.24 + Math.sin(time * 0.55) * 0.13, -0.13 + Math.sin(time * 0.42) * 0.025);
      battery.position.y = Math.sin(time * 0.85) * 0.03;
      lit.copy(low).lerp(full, smooth(0.16, 0.42, charge));
      spill.color.copy(lit);
      spill.intensity = charge * 1.5;
      spill.position.set(0, -0.75 + charge * 0.75, 0.95);
      cells.forEach(({ cell, material }, i) => {
        const fill = clamp01(charge * 4 - i);
        tint(material, off, lit, fill);
        material.emissiveIntensity = fill * (0.42 + 0.12 * Math.sin(time * 2.4 - i * 0.8));
        cell.position.z = 0.46 + fill * 0.05;
      });
      bolt.position.set(1.12, -0.5 + Math.sin(time * 1.1) * 0.07 + hover * 0.16, 0.6);
      bolt.rotation.set(0, -0.35 + Math.sin(time * 0.7) * 0.3, -0.16 - hover * 0.2);
      bolt.scale.setScalar(0.86 + hover * 0.12);
    },
  };
}

// ─── Stress: a knot. Value is pressure. ──────────────────────────────────────

function stress(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const loose = new T.TorusKnotGeometry(0.79, 0.205, 260, 32, 2, 3);
  const tight = new T.TorusKnotGeometry(0.7, 0.305, 260, 32, 2, 3);
  loose.morphAttributes.position = [tight.getAttribute("position")];
  loose.morphAttributes.normal = [tight.getAttribute("normal")];
  const material = gloss("#ff5d55", 0.2);
  const knot = b.add(loose, material);
  knot.morphTargetInfluences = [0];
  const calm = new T.Color("#ff7767");
  const hot = new T.Color("#d50f35");
  return {
    root,
    rest: 0.18,
    update({ time, hover, value }) {
      const pulse = 0.5 - 0.5 * Math.cos(time * 1.25);
      const idle = value + pulse * 0.16 * (1 - value);
      const pressure = clamp01(mix(idle, 0.72 + 0.28 * Math.sin(time * 5.5), hover));
      const shake = smooth(0.72, 1, pressure) * 0.016;
      knot.morphTargetInfluences![0] = pressure;
      tint(material, calm, hot, pressure);
      knot.scale.set(1 + pressure * 0.05, 1 - pressure * 0.1, 1);
      knot.position.set(
        Math.sin(time * 61) * shake,
        0.02 + Math.sin(time * 0.7) * 0.04 + Math.sin(time * 53) * shake,
        0,
      );
      knot.rotation.set(0.28, -0.2 + Math.sin(time * 0.32) * 0.32, -0.35 + time * 0.035);
    },
  };
}

// ─── Hydration: a bottle. Value is how full it is. ───────────────────────────

function hydration(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const bottle = b.group();
  const outline: [number, number][] = [
    [0, -1.32],
    [0.3, -1.325],
    [0.52, -1.29],
    [0.63, -1.16],
    [0.655, -0.95],
    [0.655, -0.4],
    [0.655, 0.18],
    [0.63, 0.42],
    [0.52, 0.64],
    [0.37, 0.8],
    [0.33, 0.92],
    [0.33, 1.0],
  ];
  const shell = b.add(lathe(outline, 80, 110), glass("#e8f7ff", 0.34), bottle);
  shell.castShadow = false;
  shell.renderOrder = 3;

  // Water follows the inside wall, then folds flat at the surface.
  const wall = new T.SplineCurve(
    outline.map(([x, y]) => new T.Vector2(Math.max(0, x - 0.055), y + (x < 0.1 ? 0.06 : 0.03))),
  );
  const samples = wall.getSpacedPoints(140);
  const innerRadius = (y: number) => {
    for (let i = 1; i < samples.length; i++)
      if (samples[i].y >= y && samples[i].x > 0.2) return samples[i].x;
    return 0.2;
  };
  const bottom = -1.28;
  const rows = 30;
  const lip = 8;
  const sides = 56;
  const water = new T.BufferGeometry();
  const points = new Float32Array((rows + lip + 1) * (sides + 1) * 3);
  water.setAttribute("position", new T.BufferAttribute(points, 3));
  const faces: number[] = [];
  for (let i = 0; i < rows + lip; i++)
    for (let j = 0; j < sides; j++) {
      const p = i * (sides + 1) + j;
      const q = p + sides + 1;
      faces.push(p, q, p + 1, q, q + 1, p + 1);
    }
  water.setIndex(faces);
  const liquid = gloss("#0f7cf6", 0.1);
  liquid.transparent = true;
  liquid.opacity = 0.9;
  const pool = b.add(water, liquid, bottle);
  pool.renderOrder = 1;
  pool.frustumCulled = false;
  const pour = (level: number, slopeX: number, slopeZ: number) => {
    const at = (radius: number, y: number, j: number, index: number) => {
      const angle = (j / sides) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      points[index] = x;
      points[index + 1] = Math.min(y, level + slopeX * x + slopeZ * z);
      points[index + 2] = z;
    };
    let index = 0;
    for (let i = 0; i <= rows; i++) {
      const y = mix(bottom, level + 0.1, i / rows);
      const r = i === 0 ? 0 : innerRadius(Math.min(y, level));
      for (let j = 0; j <= sides; j++, index += 3) at(r, y, j, index);
    }
    const top = innerRadius(level);
    for (let i = 1; i <= lip; i++)
      for (let j = 0; j <= sides; j++, index += 3) at(top * (1 - i / lip), 9, j, index);
    water.attributes.position.needsUpdate = true;
    water.computeVertexNormals();
  };

  for (let i = 0; i < 5; i++) {
    const arc = Array.from({ length: 9 }, (_, k) => {
      const angle = Math.PI / 2 + 0.52 + (k / 8 - 0.5) * (i % 2 ? 0.26 : 0.46);
      return vec(Math.cos(angle) * 0.662, -0.86 + i * 0.26, Math.sin(angle) * 0.662);
    });
    const mark = b.add(tube(arc, 0.014, false, 16), clay("#ffffff", 0.5), bottle);
    mark.castShadow = false;
    mark.renderOrder = 4;
  }

  const lid = clay("#fdfdff", 0.4);
  const cap = b.add(
    lathe(
      [
        [0, 1.36],
        [0.26, 1.36],
        [0.36, 1.32],
        [0.385, 1.24],
        [0.385, 1.02],
        [0.37, 0.96],
        [0, 0.96],
      ].reverse() as [number, number][],
      72,
      70,
    ),
    lid,
    bottle,
  );
  cap.renderOrder = 2;
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const rib = b.add(roundedBox(0.034, 0.2, 0.034, 0.014, 3), lid, bottle);
    rib.position.set(Math.cos(angle) * 0.385, 1.14, Math.sin(angle) * 0.385);
    rib.rotation.y = -angle;
  }
  const loop = b.add(
    tube([vec(-0.3, 1.26), vec(-0.62, 1.34), vec(-0.7, 1.02), vec(-0.4, 0.94)], 0.052, false, 60),
    clay("#1f6fe0", 0.4),
    bottle,
  );
  loop.scale.z = 1.5;

  const drop = b.add(
    lathe(
      [
        [0, -0.36],
        [0.16, -0.33],
        [0.28, -0.2],
        [0.3, -0.04],
        [0.21, 0.16],
        [0.09, 0.36],
        [0, 0.5],
      ],
      48,
      60,
    ),
    gloss("#3a9dff", 0.12),
  );
  const bubbles = Array.from({ length: 5 }, (_, i) => {
    const bubble = b.add(new T.SphereGeometry(0.022 + (i % 3) * 0.012, 16, 12), glass("#ffffff", 0.75), bottle);
    bubble.castShadow = false;
    bubble.renderOrder = 2;
    return bubble;
  });

  let lag = 0;
  let sway = 0;
  let swaySpeed = 0;
  return {
    root,
    rest: 0.66,
    update({ time, dt, hover, x, value, speed }) {
      const level = mix(-1.16, 0.62, clamp01(value));
      // The surface is a slow pendulum: moving the bottle or the level kicks it.
      const push = (x - lag) * 3.2 + speed * 0.5 + hover * Math.sin(time * 3.2) * 0.35;
      lag += (x - lag) * Math.min(1, dt * 5);
      swaySpeed += (push - sway * 34 - swaySpeed * 2.6) * dt;
      sway = Math.max(-0.45, Math.min(0.45, sway + swaySpeed * dt * 3));
      pour(level, sway + Math.sin(time * 1.6) * 0.025, Math.cos(time * 1.25) * 0.02);
      bottle.rotation.set(0, 0.1 + Math.sin(time * 0.5) * 0.12, -0.11 + Math.sin(time * 0.6) * 0.02 - hover * 0.07);
      bubbles.forEach((bubble, i) => {
        const cycle = (time * (0.11 + i * 0.018) + i * 0.23) % 1;
        const y = mix(-1.1, level - 0.05, cycle);
        bubble.position.set(Math.sin(i * 2.4 + time * 0.7) * 0.32, y, 0.3 + Math.cos(i * 1.7) * 0.14);
        bubble.visible = level > -0.95;
        bubble.scale.setScalar(smooth(0, 0.12, cycle) * (1 - smooth(0.9, 1, cycle)) + 0.001);
      });
      drop.position.set(1.12, -0.18 + Math.sin(time * 1.15) * 0.1 + hover * 0.14, 0.3);
      drop.scale.set(1 - Math.sin(time * 1.15) * 0.03, 1 + Math.sin(time * 1.15) * 0.05, 1);
      drop.rotation.z = -0.12;
    },
  };
}

// ─── Sound: headphones. Value is loudness. ───────────────────────────────────

function sound(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const headset = b.group();
  headset.scale.setScalar(1.14);
  const shell = gloss("#8257f0", 0.24);
  const cushion = cloth("#33265f", "#8f7be0");
  const fabric = cloth("#1d1540", "#5a48a8");
  const trim = metal("#efe9ff", 0.22);

  const arc = new T.Shape();
  arc.absarc(0, 0.1, 1.05, 0, Math.PI, false);
  arc.absarc(0, 0.1, 0.92, Math.PI, 0, true);
  arc.closePath();
  b.add(puffy(arc, 0.2, 0.05, 72), shell, headset);
  const pad = b.add(
    tube(
      Array.from({ length: 41 }, (_, i) => {
        const angle = 0.42 + (i / 40) * (Math.PI - 0.84);
        return vec(Math.cos(angle) * 0.875, 0.1 + Math.sin(angle) * 0.875);
      }),
      0.075,
    ),
    cushion,
    headset,
  );
  pad.scale.z = 1.7;

  const cups = [-1, 1].map((side) => {
    const cup = b.group(headset);
    const body = b.add(new T.SphereGeometry(1, 56, 40), shell, cup);
    body.scale.set(0.42, 0.57, 0.25);
    body.position.z = -0.06;
    const ring = b.add(new T.TorusGeometry(0.35, 0.02, 14, 72), trim, cup);
    ring.scale.y = 1.4;
    ring.position.z = 0.06;
    const ear = b.add(new T.TorusGeometry(0.28, 0.105, 24, 72), cushion, cup);
    ear.scale.set(1, 1.42, 0.92);
    ear.position.z = 0.18;
    const mesh = b.add(new T.SphereGeometry(1, 40, 24), fabric, cup);
    mesh.scale.set(0.25, 0.37, 0.04);
    mesh.position.z = 0.16;
    const slider = b.add(roundedBox(0.12, 0.44, 0.13, 0.05), trim, cup);
    slider.position.set(0, 0.55, -0.05);
    const disc = b.add(new T.CylinderGeometry(0.17, 0.17, 0.03, 48), trim, cup);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = -0.305;
    return { cup, side };
  });

  const waves = [-1, 1].flatMap((side) =>
    [0, 1, 2].map((order) => {
      const material = new T.MeshStandardMaterial({
        color: "#7c4df5",
        roughness: 0.4,
        transparent: true,
        depthWrite: false,
      });
      const points = Array.from({ length: 15 }, (_, k) => {
        const angle = (k / 14 - 0.5) * 1.5;
        return vec(Math.cos(angle) * 0.46 * side, Math.sin(angle) * 0.46);
      });
      const wave = b.add(tube(points, 0.034, false, 40), material);
      wave.castShadow = false;
      return { wave, material, side, order };
    }),
  );

  return {
    root,
    rest: 0.3,
    update({ time, hover, value }) {
      const loud = clamp01(mix(value, Math.max(value, 0.92), hover));
      const beat = Math.max(0, Math.sin(time * 6.2)) ** 3 * loud;
      headset.rotation.set(0.05, -0.32 + Math.sin(time * 0.45) * 0.2, -0.07 + Math.sin(time * 0.6) * 0.03);
      headset.position.y = 0.02 + Math.sin(time * 0.7) * 0.03;
      cups.forEach(({ cup, side }) => {
        cup.position.set(side * (0.97 + beat * 0.018), -0.4, 0);
        cup.rotation.set(0, -side * 1.06, side * 0.08);
        cup.scale.setScalar(1 + beat * 0.045);
      });
      waves.forEach(({ wave, material, side, order }) => {
        const phase = (time * 0.75 + order / 3) % 1;
        const reach = mix(0.72, 1.7, phase);
        wave.position.set(side * mix(0.95, 1.12, phase), -0.45, 0.1);
        wave.scale.set(reach * 0.62, reach, 1);
        material.opacity = Math.sin(phase * Math.PI) * smooth(0.02, 0.9, loud) * 0.75;
        wave.visible = material.opacity > 0.01;
      });
    },
  };
}

// ─── Focus: a stopwatch. Value is how much of the round is gone. ─────────────

function focus(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const watch = b.group();
  watch.position.y = -0.13;
  const body = clay("#12a36f", 0.34);
  const cream = clay("#fffaf0", 0.5);
  const ink = matte("#0c3d2b", 0.6);
  const coral = clay("#ff6f4d", 0.42);

  const shell = b.add(
    lathe(
      [
        [0, -0.3],
        [0.7, -0.3],
        [1.0, -0.25],
        [1.14, -0.1],
        [1.15, 0.05],
        [1.09, 0.2],
        [0.97, 0.26],
        [0.9, 0.235],
      ],
      96,
      90,
    ),
    body,
    watch,
  );
  shell.rotation.x = Math.PI / 2;
  const dial = b.add(new T.CylinderGeometry(0.95, 0.95, 0.06, 96), cream, watch);
  dial.rotation.x = Math.PI / 2;
  dial.position.z = 0.19;
  dial.receiveShadow = true;

  const segments = 180;
  const wedge = new T.CircleGeometry(0.72, segments, Math.PI / 2, Math.PI * 2);
  const slice = b.add(wedge, coral, watch);
  coral.side = T.DoubleSide;
  slice.scale.x = -1;
  slice.position.z = 0.226;
  slice.castShadow = false;

  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const major = i % 3 === 0;
    const tick = b.add(roundedBox(major ? 0.055 : 0.036, major ? 0.15 : 0.09, 0.03, 0.014, 3), ink, watch);
    tick.position.set(Math.sin(angle) * 0.835, Math.cos(angle) * 0.835, 0.23);
    tick.rotation.z = -angle;
    tick.castShadow = false;
  }
  const hand = b.group(watch);
  hand.position.z = 0.27;
  const needle = b.add(roundedBox(0.075, 0.78, 0.05, 0.03), ink, hand);
  needle.position.y = 0.31;
  const hub = b.add(new T.CylinderGeometry(0.115, 0.115, 0.09, 40), ink, hand);
  hub.rotation.x = Math.PI / 2;

  const stem = b.add(new T.CylinderGeometry(0.13, 0.13, 0.24, 40), metal("#e8fff4", 0.25), watch);
  stem.position.y = 1.2;
  const crown = b.add(roundedBox(0.44, 0.24, 0.42, 0.1), coral, watch);
  const button = b.group(watch);
  button.rotation.z = -Math.PI / 4;
  const plunger = b.add(roundedBox(0.24, 0.22, 0.3, 0.08), body, button);

  return {
    root,
    rest: 0.32,
    update({ time, hover, press, value }) {
      const spent = clamp01(mix(value, 0.86, hover));
      wedge.setDrawRange(0, Math.round(segments * spent) * 3);
      hand.rotation.z = -spent * Math.PI * 2;
      crown.position.y = 1.36 - Math.max(0, press) * 0.09;
      plunger.position.y = 1.2 - hover * 0.05;
      watch.rotation.set(-0.03, -0.3 + Math.sin(time * 0.5) * 0.15, -0.07 + Math.sin(time * 0.6) * 0.025);
    },
  };
}

// ─── Breath: a pair of lungs. Value is how full they are. ────────────────────

function breath(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const chest = b.group();
  chest.scale.setScalar(1.14);
  const tissue = clay("#ff8279", 0.32);
  const airway = clay("#fff3e2", 0.5);
  const empty = new T.Color("#ef6a64");
  const full = new T.Color("#ff9a8e");
  const lobes: T.Group[] = [];

  for (const side of [-1, 1]) {
    const lobe = b.group(chest);
    lobes.push(lobe);
    const outline = new T.Shape();
    outline.moveTo(0.24, 0.52);
    outline.bezierCurveTo(0.22, 0.91, 0.38, 1.02, 0.54, 0.85);
    outline.bezierCurveTo(0.83, 0.58, 1.05, -0.11, 1.05, -0.65);
    outline.bezierCurveTo(1.05, -0.96, 0.75, -0.99, 0.37, -0.84);
    outline.bezierCurveTo(0.18, -0.77, 0.15, -0.56, 0.18, -0.33);
    // The left lung leaves room for the heart.
    if (side === 1) outline.bezierCurveTo(0.33, -0.28, 0.39, -0.09, 0.26, 0.1);
    else outline.bezierCurveTo(0.15, -0.14, 0.19, 0.02, 0.21, 0.1);
    outline.bezierCurveTo(0.2, 0.27, 0.24, 0.4, 0.24, 0.52);
    const contour = outline.getSpacedPoints(96);
    const depth = 0.47;
    const positions: number[] = [];
    const indices: number[] = [];
    const around = 96;
    const rows = 40;
    for (let row = 0; row <= rows; row++) {
      const theta = (Math.PI * row) / rows;
      const spread = Math.sin(theta) ** 0.86;
      for (let col = 0; col <= around; col++) {
        const point = contour[col % around];
        positions.push(
          side * (0.59 + (point.x - 0.59) * spread),
          -0.06 + (point.y + 0.06) * spread,
          Math.cos(theta) * depth,
        );
      }
    }
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < around; col++) {
        const p = row * (around + 1) + col;
        const q = p + around + 1;
        if (side === 1) indices.push(p, p + 1, q, q, p + 1, q + 1);
        else indices.push(p, q, p + 1, q, q + 1, p + 1);
      }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    b.add(geometry, tissue, lobe);

    // Lay the airways along the rounded front of the lung. Every point of the
    // path is projected, not just the control points, so none dip inside.
    const frontAt = (x: number, y: number) => {
      const dx = x - 0.59;
      const dy = y + 0.06;
      let edge = Infinity;
      for (let i = 0; i < 96; i++) {
        const p = contour[i];
        const q = contour[(i + 1) % 96];
        const ex = q.x - p.x;
        const ey = q.y - p.y;
        const rx = p.x - 0.59;
        const ry = p.y + 0.06;
        const cross = dx * ey - dy * ex;
        if (Math.abs(cross) < 1e-8) continue;
        const t = (rx * ey - ry * ex) / cross;
        const u = (rx * dy - ry * dx) / cross;
        if (t > 0 && u >= 0 && u <= 1) edge = Math.min(edge, t);
      }
      const inside = Math.min(1, 1 / edge) ** (1 / 0.86);
      return depth * Math.sqrt(Math.max(0, 1 - inside * inside));
    };
    const branch = (path: number[][], radius: number) => {
      const flat = new T.CatmullRomCurve3(path.map(([x, y, z]) => vec(x, y, z)));
      const laid = flat.getPoints(22).map((p) => {
        // Near the middle the airway leaves the lung to meet the windpipe.
        const onLung = smooth(0.2, 0.36, p.x);
        return vec(side * p.x, p.y, mix(p.z, frontAt(p.x, p.y) + radius * 0.35, onLung));
      });
      b.add(
        taperedTube(new T.CatmullRomCurve3(laid), (s) => radius * mix(1, 0.6, s), 64, 14),
        airway,
        lobe,
      );
    };
    branch([[0, 0.48, 0.38], [0.22, 0.32, 0.43], [0.43, 0.05, 0.43], [0.61, -0.3, 0.42], [0.65, -0.65, 0.32]], 0.066);
    branch([[0.31, 0.21, 0.43], [0.42, 0.39, 0.35], [0.46, 0.65, 0.23]], 0.042);
    branch([[0.43, 0.05, 0.43], [0.65, 0.09, 0.41], [0.8, -0.06, 0.29]], 0.04);
    branch([[0.55, -0.19, 0.43], [0.4, -0.37, 0.39], [0.36, -0.57, 0.27]], 0.036);
    branch([[0.61, -0.35, 0.42], [0.79, -0.43, 0.36], [0.87, -0.65, 0.22]], 0.035);
    branch([[0.42, 0.4, 0.35], [0.57, 0.48, 0.29]], 0.026);
    branch([[0.65, 0.09, 0.41], [0.72, 0.26, 0.27]], 0.025);
  }
  b.add(tube([vec(0, 1.42, 0.33), vec(0, 0.92, 0.34), vec(0, 0.46, 0.39)], 0.098), airway, chest);
  for (let i = 0; i < 9; i++) {
    const ring = b.add(new T.TorusGeometry(0.1, 0.017, 10, 40), airway, chest);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.6 + i * 0.092, 0.345);
  }
  const air = Array.from({ length: 9 }, (_, i) => {
    const puff = b.add(new T.SphereGeometry(0.035 + (i % 3) * 0.012, 16, 12), glass("#ffffff", 0.8), chest);
    puff.castShadow = false;
    return puff;
  });
  let flow = 0;
  return {
    root,
    rest: 0.45,
    update({ time, dt, hover, value, speed }) {
      const idle = value + 0.22 * Math.sin(time * 0.9);
      const air01 = clamp01(mix(idle, 0.5 + 0.5 * Math.sin(time * 1.8), hover));
      const swell = mix(0.9, 1.12, air01);
      tint(tissue, empty, full, air01);
      lobes.forEach((lobe, i) => {
        const side = i ? 1 : -1;
        lobe.scale.set(swell, mix(0.93, 1.09, air01), mix(0.84, 1.18, air01));
        lobe.position.set(side * mix(0.02, -0.01, air01), mix(0.03, -0.07, air01), 0);
      });
      chest.position.y = -0.06;
      chest.rotation.set(0, -0.26 + Math.sin(time * 0.35) * 0.16, 0);
      // Air travels down the windpipe on the way in, back up on the way out.
      const rush = speed + hover * Math.cos(time * 1.8) * 0.9 + 0.2 * Math.cos(time * 0.9);
      flow += rush * dt * 0.9;
      const strength = smooth(0.03, 0.22, Math.abs(rush));
      air.forEach((puff, i) => {
        const cycle = (((flow + i / 9) % 1) + 1) % 1;
        puff.position.set(
          Math.sin(i * 2.1 + time) * mix(0.26, 0.02, smooth(0, 0.6, cycle)),
          mix(1.95, 1.4, cycle),
          0.34 + Math.cos(i * 1.7) * 0.1,
        );
        puff.scale.setScalar(Math.sin(cycle * Math.PI) * strength + 0.001);
      });
    },
  };
}

// ─── Caffeine: a mug. Value is how much is still in there. ───────────────────

function caffeine(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const cup = b.group();
  cup.position.y = -0.3;
  const glaze = clay("#d3622f", 0.32);
  const cream = clay("#fff4e2", 0.42);
  const inside: [number, number][] = [
    [0.71, 0.66],
    [0.7, 0.3],
    [0.64, -0.3],
    [0.5, -0.54],
    [0, -0.58],
  ];
  b.add(
    lathe(
      [
        [0, -0.76],
        [0.42, -0.76],
        [0.62, -0.7],
        [0.74, -0.5],
        [0.79, 0.1],
        [0.81, 0.66],
        [0.79, 0.72],
        [0.74, 0.72],
        ...inside,
      ],
      96,
      150,
    ),
    glaze,
    cup,
  );
  b.add(
    lathe([[0.795, 0.66], [0.805, 0.715], [0.765, 0.745], [0.725, 0.715], [0.72, 0.66]], 96, 30),
    cream,
    cup,
  );
  const handle = new T.CatmullRomCurve3([
    vec(0.72, 0.42),
    vec(1.08, 0.47),
    vec(1.32, 0.16),
    vec(1.18, -0.24),
    vec(0.7, -0.4),
  ]);
  b.add(taperedTube(handle, (s) => 0.118 + 0.05 * Math.abs(s - 0.5) ** 1.5, 80, 28), glaze, cup);

  const brew = clay("#5a2811", 0.5);
  brew.envMapIntensity = 0.55;
  const coffee = b.add(new T.CircleGeometry(1, 80), brew, cup);
  coffee.rotation.x = -Math.PI / 2;
  coffee.castShadow = false;
  const art = b.group(cup);
  const swirl = Array.from({ length: 90 }, (_, i) => {
    const angle = (i / 89) * Math.PI * 4.6;
    const r = 0.05 + (i / 89) * 0.46;
    return vec(Math.cos(angle) * r, 0, Math.sin(angle) * r);
  });
  const foam = b.add(tube(swirl, 0.026, false, 220), clay("#f6d9b4", 0.6), art);
  foam.scale.y = 0.45;
  foam.castShadow = false;

  const saucer = b.add(
    lathe(
      [
        [0, -1.0],
        [0.6, -1.0],
        [0.9, -0.95],
        [1.2, -0.82],
        [1.23, -0.78],
        [1.17, -0.77],
        [0.8, -0.87],
        [0, -0.87],
      ],
      96,
      80,
    ),
    cream,
    cup,
  );
  saucer.receiveShadow = true;

  const radiusAt = (y: number) => {
    for (let i = 1; i < inside.length; i++) {
      const [r0, y0] = inside[i - 1];
      const [r1, y1] = inside[i];
      if (y >= y1) return mix(r1, r0, clamp01((y - y1) / (y0 - y1)));
    }
    return 0.4;
  };
  const steam = [-0.3, 0.02, 0.33].map((x, i) => {
    const material = new T.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, depthWrite: false });
    const curve = new T.CatmullRomCurve3([
      vec(x, 0, 0),
      vec(x + 0.11, 0.24, 0),
      vec(x - 0.07, 0.5, 0),
      vec(x + 0.08, 0.78, 0),
    ]);
    const wisp = b.add(taperedTube(curve, (s) => 0.052 * Math.sin(Math.PI * clamp01(0.06 + s * 0.88)) ** 0.7, 60, 16), material);
    wisp.castShadow = false;
    return { wisp, material, i };
  });
  return {
    root,
    rest: 0.92,
    update({ time, hover, value }) {
      const left = clamp01(value);
      const y = mix(-0.5, 0.6, left);
      coffee.position.y = y;
      const r = radiusAt(y) - 0.004;
      coffee.scale.set(r, r, 1);
      art.position.y = y + 0.008;
      art.scale.setScalar(Math.max(0.001, r * smooth(0.04, 0.2, left) * 1.32));
      art.rotation.y = -time * (0.16 + hover * 0.9);
      cup.rotation.set(0.2, -0.32 + Math.sin(time * 0.5) * 0.1, Math.sin(time * 0.6) * 0.012);
      steam.forEach(({ wisp, material, i }) => {
        const drift = (time * (0.24 + hover * 0.16) + i * 0.33) % 1;
        wisp.position.set(0, 0.42 + drift * 0.42, 0);
        wisp.rotation.y = Math.sin(time * 0.9 + i) * 0.7;
        wisp.scale.set(1, 0.8 + drift * 0.4, 1);
        material.opacity = Math.sin(drift * Math.PI) * (0.5 + hover * 0.35) * smooth(0.05, 0.5, left);
        wisp.visible = material.opacity > 0.01;
      });
    },
  };
}

// ─── Vision: glasses. Value is how clear things look. ────────────────────────

function vision(): LabObject {
  const root = new T.Group();
  const b = builder(root);
  const glasses = b.group();
  glasses.scale.setScalar(1.02);
  const frame = gloss("#1f6b45", 0.2);
  const rim: [number, number][] = [
    [-0.56, 0.42],
    [0, 0.5],
    [0.56, 0.42],
    [0.58, -0.02],
    [0.34, -0.47],
    [-0.34, -0.47],
    [-0.58, -0.02],
  ];
  const loop = (scale: number) => {
    const points = new T.CatmullRomCurve3(
      rim.map(([x, y]) => vec(x * scale, y * scale)),
      true,
      "catmullrom",
      0.55,
    ).getPoints(120);
    // A closed curve repeats its first point, which would pinch the bevel.
    return points.slice(0, -1).map((p) => new T.Vector2(p.x, p.y));
  };
  const lens = glass("#c9ffd9", 0.3);
  for (const side of [-1, 1]) {
    const eye = b.group(glasses);
    eye.position.x = side * 0.72;
    eye.scale.x = side;
    const outline = new T.Shape(loop(1.02));
    outline.holes.push(new T.Path(loop(0.83)));
    b.add(puffy(outline, 0.07, 0.055, 12), frame, eye);
    const pane = b.add(bowed(new T.ShapeGeometry(new T.Shape(loop(0.86)), 24), 0.95), lens, eye);
    pane.castShadow = false;
    const hinge = b.add(roundedBox(0.12, 0.17, 0.14, 0.05), frame, glasses);
    hinge.position.set(side * 1.335, 0.33, -0.04);
    const temple = new T.CatmullRomCurve3([
      vec(side * 1.33, 0.33, -0.06),
      vec(side * 1.33, 0.32, -0.8),
      vec(side * 1.27, 0.26, -1.45),
      vec(side * 1.18, -0.06, -1.78),
    ]);
    b.add(taperedTube(temple, (s) => mix(0.062, 0.085, s) * (s > 0.985 || s < 0.01 ? 0.3 : 1), 80, 20), frame, glasses);
  }
  const bridge = b.add(
    taperedTube(
      new T.CatmullRomCurve3([vec(-0.14, 0.14), vec(-0.07, 0.27), vec(0.07, 0.27), vec(0.14, 0.14)]),
      () => 0.066,
      40,
      20,
    ),
    frame,
    glasses,
  );
  bridge.scale.z = 1.25;
  const fog = new T.Color("#ffffff");
  const clear = new T.Color("#bff7cf");
  return {
    root,
    rest: 0.85,
    update({ time, hover, value }) {
      const clarity = clamp01(value);
      tint(lens, fog, clear, clarity);
      lens.opacity = mix(0.82, 0.3, clarity);
      lens.roughness = mix(0.55, 0.04, clarity);
      const nod = hover * Math.sin(time * 3.4) * 0.05;
      glasses.position.set(-0.12, -0.08 + Math.sin(time * 0.8) * 0.045, 0.45);
      glasses.rotation.set(0.1 + nod, -0.46 + Math.sin(time * 0.5) * 0.24 + hover * 0.36, -0.07 + Math.sin(time * 0.62) * 0.03);
    },
  };
}

const MAKERS: Record<ObjectId, () => LabObject> = {
  moon,
  sleep,
  energy,
  stress,
  hydration,
  sound,
  focus,
  breath,
  caffeine,
  vision,
};

export const buildObject = (id: ObjectId) => MAKERS[id]();

/** The lowest point an object reaches, empty, resting or full. */
export function lowestPoint(object: LabObject) {
  const box = new T.Box3();
  const still = { time: 0, dt: 0, hover: 0, press: 0, x: 0, y: 0, speed: 0 };
  const lows = [0, 1, object.rest].map((value) => {
    object.update({ ...still, value });
    return box.setFromObject(object.root, true).min.y;
  });
  return Math.min(...lows);
}
