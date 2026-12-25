import * as T from "three";
import {
  builder,
  clamp01,
  clay,
  gloss,
  matte,
  metal,
  mix,
  puffy,
  roundedBox,
  roundedOutline,
  smooth,
  vec,
  weldSeam,
  type Builder,
} from "./kit";

// ─── The sixteen sports ──────────────────────────────────────────────────────
// Built in the same soft studio style as the lab objects, but only ever rendered
// to still images, so geometry goes to looks and nothing here has to move.
// After changing one, save its still again from /studio/sports.

type P2 = [number, number];
const TAU = Math.PI * 2;

// ─── Geometry ────────────────────────────────────────────────────────────────

/** Give every vertex of one row the same normal, so tips and poles stay round. */
function weldPole(geometry: T.BufferGeometry, row: number, cols: number) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal") as T.BufferAttribute;
  const first = row * (cols + 1);
  const a = new T.Vector3().fromBufferAttribute(position, first);
  const b = new T.Vector3().fromBufferAttribute(position, first + (cols >> 1));
  if (a.distanceTo(b) > 1e-5) return;
  const sum = new T.Vector3();
  for (let j = 0; j <= cols; j++) sum.add(b.fromBufferAttribute(normal, first + j));
  sum.normalize();
  for (let j = 0; j <= cols; j++) normal.setXYZ(first + j, sum.x, sum.y, sum.z);
}

/** A smooth skin over a grid of points. Going up a row, columns turn left. */
function skin(
  rows: number,
  cols: number,
  at: (row: number, col: number, out: T.Vector3) => void,
  { wrap = false, loop = false, flip = false } = {},
) {
  const positions: number[] = [];
  const indices: number[] = [];
  const p = new T.Vector3();
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      at(i, j, p);
      positions.push(p.x, p.y, p.z);
    }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + cols + 1;
      if (flip) indices.push(a, b, a + 1, b, b + 1, a + 1);
      else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (wrap) weldSeam(geometry, rows, cols);
  if (loop) {
    const normal = geometry.getAttribute("normal") as T.BufferAttribute;
    const a = new T.Vector3();
    const b = new T.Vector3();
    for (let j = 0; j <= cols; j++) {
      const last = rows * (cols + 1) + j;
      a.fromBufferAttribute(normal, j).add(b.fromBufferAttribute(normal, last)).normalize();
      normal.setXYZ(j, a.x, a.y, a.z);
      normal.setXYZ(last, a.x, a.y, a.z);
    }
  } else {
    weldPole(geometry, 0, cols);
    weldPole(geometry, rows, cols);
  }
  return geometry;
}

/** Cross-sections for `sweep`, listed counterclockwise. */
const oval = (w: number, h = w, n = 26): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    return [(Math.cos(a) * w) / 2, (Math.sin(a) * h) / 2];
  });
const slab = (w: number, h: number, r = Math.min(w, h) / 2, n = 7): P2[] =>
  [0, 1, 2, 3].flatMap((corner) =>
    Array.from({ length: n + 1 }, (_, i): P2 => {
      const a = ((corner + i / n) * Math.PI) / 2;
      const sx = corner === 0 || corner === 3 ? 1 : -1;
      const sy = corner < 2 ? 1 : -1;
      return [sx * (w / 2 - r) + Math.cos(a) * r, sy * (h / 2 - r) + Math.sin(a) * r];
    }),
  );

interface SweepOptions {
  rows?: number;
  closed?: boolean;
  /** Use only part of the path, 0 to 1. */
  from?: number;
  to?: number;
  /** Length at the start and end that rounds off to a soft tip. */
  tip?: number | P2;
  /** Direction for the profile's y axis. */
  up?: T.Vector3;
  /** Direction for the profile's x axis, at a point on the path. */
  out?: (p: T.Vector3) => T.Vector3;
  /** Width and height multipliers along the path. */
  scale?: (s: number) => number | P2;
}

/** Push a cross-section along a path. Straps, tubes, frames and shafts. */
function sweep(path: T.Curve<T.Vector3>, profile: P2[], options: SweepOptions = {}) {
  const { rows = 120, closed = false, from = 0, to = 1, tip = 0, up, out, scale } = options;
  path.arcLengthDivisions = 600;
  path.updateArcLengths();
  const length = path.getLength();
  const [head, tail] = typeof tip === "number" ? [tip, tip] : tip;
  const a = from + head / length;
  const b = to - tail / length;
  const stops: [number, number][] = [];
  const cap = 10;
  if (head)
    for (let k = 0; k < cap; k++) {
      const angle = ((k / cap) * Math.PI) / 2;
      stops.push([from + (head / length) * (1 - Math.cos(angle)), Math.sin(angle)]);
    }
  for (let k = 0; k <= rows; k++) stops.push([mix(a, b, k / rows), 1]);
  if (tail)
    for (let k = cap - 1; k >= 0; k--) {
      const angle = ((k / cap) * Math.PI) / 2;
      stops.push([to - (tail / length) * (1 - Math.cos(angle)), Math.sin(angle)]);
    }

  let carried: T.Vector3 | undefined;
  const frames = stops.map(([s, k]) => {
    const p = path.getPointAt(clamp01(s));
    const t = path.getTangentAt(clamp01(s)).normalize();
    let y: T.Vector3;
    if (out) y = t.clone().cross(out(p)).normalize();
    else {
      const aim = up ?? carried ?? (Math.abs(t.y) < 0.9 ? vec(0, 1) : vec(1, 0));
      y = aim.clone().addScaledVector(t, -aim.dot(t)).normalize();
      if (!up) carried = y;
    }
    const x = y.clone().cross(t);
    const size = scale?.(s) ?? 1;
    const [w, h] = typeof size === "number" ? [size, size] : size;
    return { p, x, y, w: w * k, h: h * k };
  });
  const cols = profile.length;
  return skin(
    stops.length - 1,
    cols,
    (i, j, o) => {
      const { p, x, y, w, h } = frames[i];
      const [u, v] = profile[j % cols];
      o.copy(p).addScaledVector(x, u * w).addScaledVector(y, v * h);
    },
    { wrap: true, loop: closed },
  );
}

const spline = (points: T.Vector3[], closed = false) =>
  new T.CatmullRomCurve3(points, closed, "centripetal");

/** A path of straight runs with each corner eased off. */
function bend(points: T.Vector3[], radius: number) {
  const path = new T.CurvePath<T.Vector3>();
  let start = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = [points[i - 1], points[i], points[i + 1]];
    const a = corner.distanceTo(before);
    const b = corner.distanceTo(after);
    const enter = corner.clone().lerp(before, Math.min(radius / a, 0.49));
    const leave = corner.clone().lerp(after, Math.min(radius / b, 0.49));
    path.add(new T.LineCurve3(start, enter));
    path.add(new T.QuadraticBezierCurve3(enter, corner, leave));
    start = leave;
  }
  path.add(new T.LineCurve3(start, points[points.length - 1]));
  return path;
}

/** A round bar with soft ends. */
function rod(a: T.Vector3, b: T.Vector3, r: number, sides = 20) {
  const geometry = new T.CapsuleGeometry(r, a.distanceTo(b), 8, sides);
  const turn = new T.Quaternion().setFromUnitVectors(vec(0, 1), b.clone().sub(a).normalize());
  geometry.applyQuaternion(turn);
  const middle = a.clone().lerp(b, 0.5);
  geometry.translate(middle.x, middle.y, middle.z);
  return geometry;
}

/** Spin a profile whose corners are eased by `r`. Points run bottom to top. */
function turned(points: P2[], r: number, segments = 110) {
  const line: T.Vector2[] = [new T.Vector2(...points[0])];
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = [points[i - 1], points[i], points[i + 1]].map(
      (p) => new T.Vector2(...p),
    );
    const enter = corner.clone().lerp(before, Math.min(r / corner.distanceTo(before), 0.49));
    const leave = corner.clone().lerp(after, Math.min(r / corner.distanceTo(after), 0.49));
    line.push(...new T.QuadraticBezierCurve(enter, corner, leave).getPoints(8));
  }
  line.push(new T.Vector2(...points[points.length - 1]));
  return new T.LatheGeometry(line, segments);
}

/** A soft dome over a closed counterclockwise outline, like a pressed lens. */
function dome(outline: P2[], height: number, rings = 26) {
  const cols = outline.length;
  return skin(
    rings,
    cols,
    (i, j, o) => {
      const a = ((i / rings) * Math.PI) / 2;
      const [x, y] = outline[j % cols];
      o.set(x * Math.sin(a), y * Math.sin(a), height * Math.cos(a));
    },
    { wrap: true, flip: true },
  );
}

/** Sample a closed smooth outline through a few points. */
const smoothLoop = (points: P2[], count = 110, scale = 1): P2[] =>
  spline(points.map(([x, y]) => vec(x * scale, y * scale)), true)
    .getPoints(count)
    .slice(0, count)
    .map((p) => [p.x, p.y]);
const flatLoop = (points: P2[], z = 0) => spline(points.map(([x, y]) => vec(x, y, z)), true);

/** Color a mesh by position instead of by texture. */
function paint(geometry: T.BufferGeometry, at: (p: T.Vector3) => T.Color) {
  const position = geometry.getAttribute("position");
  const colors: number[] = [];
  const p = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    const c = at(p.fromBufferAttribute(position, i));
    colors.push(c.r, c.g, c.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return geometry;
}
const painted = <M extends T.Material>(material: M) => {
  material.vertexColors = true;
  return material;
};

// ─── Balls ───────────────────────────────────────────────────────────────────

/** Distance from a unit direction to the nearest point of a seam. */
function nearest(p: T.Vector3, seam: T.Vector3[]) {
  let best = Infinity;
  for (const q of seam) best = Math.min(best, p.distanceToSquared(q));
  return Math.sqrt(best);
}

/** A sphere that dips wherever `dip` says so. */
function ball(R: number, dip: (dir: T.Vector3) => number, detail = 420) {
  const rows = detail / 2;
  const dir = new T.Vector3();
  return skin(
    rows,
    detail,
    (i, j, o) => {
      const polar = (i / rows) * Math.PI;
      const a = (j / detail) * TAU;
      dir.set(Math.sin(polar) * Math.sin(a), -Math.cos(polar), Math.sin(polar) * Math.cos(a));
      o.copy(dir).multiplyScalar(R - dip(dir));
    },
    { wrap: true },
  );
}

const rounded = (e: number, w: number) => {
  const t = clamp01(e / w);
  return Math.sqrt(1 - (1 - t) ** 2);
};

/** One stitched panel, puffed up in the middle and rolled under at its rim. */
function puffedPanel(corners: T.Vector3[], R: number, roll: number, depth: number) {
  const per = 16;
  const rim = corners.flatMap((corner, i) =>
    Array.from({ length: per }, (_, k) =>
      corner.clone().lerp(corners[(i + 1) % corners.length], k / per).normalize(),
    ),
  );
  const middle = rim.reduce((sum, p) => sum.add(p), new T.Vector3()).normalize();
  const flat = 12;
  const edge = 10;
  return skin(
    flat + edge,
    rim.length,
    (i, j, o) => {
      const p = rim[j % rim.length];
      const reach = p.distanceTo(middle) * R;
      const angle = (Math.max(0, i - flat) / edge) * (Math.PI / 2);
      const e = i <= flat ? mix(reach, roll, i / flat) : roll * (1 - Math.sin(angle));
      const height = i <= flat ? R : R - depth * (1 - Math.cos(angle));
      o.copy(middle).lerp(p, 1 - e / reach).normalize().multiplyScalar(height);
    },
    { wrap: true, flip: true },
  );
}

/** The one continuous seam on a baseball or a tennis ball. */
const seamLoop = (b: number, count = 400) =>
  Array.from({ length: count }, (_, i) => {
    const t = (i / count) * TAU;
    const a = 1 - b;
    return vec(
      a * Math.cos(t) + b * Math.cos(3 * t),
      a * Math.sin(t) - b * Math.sin(3 * t),
      2 * Math.sqrt(a * b) * Math.sin(2 * t),
    );
  });

const onBall = (points: T.Vector3[], r: number) =>
  spline(points.map((p) => p.clone().normalize().multiplyScalar(r)), true);

function soccer(b: Builder) {
  const R = 1.04;
  const white = clay("#ffffff", 0.36);
  const navy = clay("#1c2747", 0.32);
  const solid = new T.IcosahedronGeometry(1, 0).getAttribute("position");
  const tips: T.Vector3[] = [];
  for (let i = 0; i < solid.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(solid, i).normalize();
    if (!tips.some((q) => q.distanceTo(p) < 0.01)) tips.push(p);
  }
  const near = (p: T.Vector3, q: T.Vector3) => p !== q && p.distanceTo(q) < 1.1;
  const ballGroup = b.group();
  const core = b.add(new T.SphereGeometry(R - 0.045, 80, 50), matte("#8f9bb0", 0.9), ballGroup);
  core.castShadow = false;

  for (const tip of tips) {
    const around = tips.filter((q) => near(tip, q));
    const x = around[0].clone().addScaledVector(tip, -around[0].dot(tip)).normalize();
    const y = tip.clone().cross(x);
    around.sort((p, q) => Math.atan2(p.dot(y), p.dot(x)) - Math.atan2(q.dot(y), q.dot(x)));
    b.add(
      puffedPanel(around.map((q) => tip.clone().lerp(q, 1 / 3).normalize()), R, 0.075, 0.05),
      navy,
      ballGroup,
    );
  }
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++)
      for (let k = j + 1; k < 12; k++) {
        if (!near(tips[i], tips[j]) || !near(tips[j], tips[k]) || !near(tips[i], tips[k])) continue;
        const face = [tips[i], tips[j], tips[k]];
        if (face[0].clone().cross(face[1]).dot(face[2]) < 0) face.reverse();
        const corners = face.flatMap((p, n) => {
          const q = face[(n + 1) % 3];
          return [p.clone().lerp(q, 1 / 3).normalize(), p.clone().lerp(q, 2 / 3).normalize()];
        });
        b.add(puffedPanel(corners, R, 0.075, 0.05), white, ballGroup);
      }
  // Turn one dark panel almost to face you.
  ballGroup.quaternion.setFromUnitVectors(tips[0], vec(0.02, 0.26, 1).normalize());
  ballGroup.rotateOnWorldAxis(vec(0, 0, 1), 0.2);
  ballGroup.position.set(-0.24, 0.0, 0);
}

function basketball(b: Builder) {
  const R = 1.05;
  const group = b.group();
  const count = 260;
  const loop = (at: (a: number) => T.Vector3) =>
    Array.from({ length: count }, (_, i) => at((i / count) * TAU));
  const side = (sign: number) =>
    loop((a) => {
      const tilt = mix(1.06, 0.78, Math.sin(a) ** 2);
      return vec(sign * Math.cos(tilt), Math.sin(tilt) * Math.sin(a), Math.sin(tilt) * Math.cos(a));
    });
  const seams = [
    loop((a) => vec(0, Math.sin(a), Math.cos(a))),
    loop((a) => vec(Math.sin(a), 0, Math.cos(a))),
    side(1),
    side(-1),
  ];
  const all = seams.flat();
  const width = 0.085;
  b.add(
    ball(R, (dir) => 0.05 * (1 - rounded(nearest(dir, all), width)), 360),
    clay("#ff7a24", 0.5),
    group,
  );
  const ink = matte("#3b1a10", 0.6);
  for (const seam of seams)
    b.add(sweep(onBall(seam, R - 0.03), oval(0.052), { closed: true, rows: 300 }), ink, group);
  group.rotation.set(0.42, -0.12, 0.34);
  group.position.set(-0.24, 0.0, 0);
}

function volleyball(b: Builder) {
  const R = 1.05;
  const group = b.group();
  const colors = [clay("#2f62e8", 0.38), clay("#ffffff", 0.38), clay("#ffc72e", 0.38)];
  const core = b.add(new T.SphereGeometry(R - 0.045, 80, 50), matte("#7c88a6", 0.9), group);
  core.castShadow = false;
  // Three strips on each side of a cube, blown up to a sphere.
  const roll = 0.085;
  const along = (length: number, inner: number) => {
    const stops: number[] = [];
    for (let k = 0; k < 9; k++) stops.push((roll * (1 - Math.cos((k / 9) * (Math.PI / 2)))) / length);
    for (let k = 0; k <= inner; k++) stops.push(mix(roll / length, 1 - roll / length, k / inner));
    for (let k = 8; k >= 0; k--) stops.push(1 - (roll * (1 - Math.cos((k / 9) * (Math.PI / 2)))) / length);
    return stops;
  };
  const wide = (R * Math.PI) / 6;
  const long = (R * Math.PI) / 2;
  const across = along(wide, 10);
  const down = along(long, 40);
  const axes = [vec(1, 0, 0), vec(0, 1, 0), vec(0, 0, 1)];
  for (let n = 0; n < 6; n++) {
    const sign = n < 3 ? 1 : -1;
    const axis = axes[n % 3].clone().multiplyScalar(sign);
    const run = axes[(n + 1) % 3];
    const cross = run.clone().cross(axis);
    for (let strip = 0; strip < 3; strip++) {
      b.add(
        skin(
          down.length - 1,
          across.length - 1,
          (i, j, o) => {
            const u = ((strip + across[j]) / 3) * 2 - 1;
            const v = down[i] * 2 - 1;
            // A little bow in the strips, like the real thing.
            const angle = (u * Math.PI) / 4;
            o.copy(axis)
              .addScaledVector(cross, Math.tan(angle))
              .addScaledVector(run, Math.tan((v * Math.PI) / 4))
              .normalize();
            const eu = Math.min(across[j], 1 - across[j]) * wide;
            const ev = Math.min(down[i], 1 - down[i]) * long;
            o.multiplyScalar(R - 0.05 * Math.min(1, 2 - rounded(eu, roll) - rounded(ev, roll)));
          },
        ),
        colors[strip],
        group,
      );
    }
  }
  group.rotation.set(0.5, -0.42, 0.22);
  group.position.set(-0.24, 0.0, 0);
}

function football(b: Builder) {
  const group = b.group();
  const L = 1.36;
  const R = 0.78;
  const radius = (x: number) => R * Math.max(0, 1 - (x / L) ** 2) ** 0.74;
  const cols = 240;
  // Rows land exactly on the edges of the two white stripes.
  const marks = [-1, -0.75, -0.6, 0.6, 0.75, 1];
  const counts = [34, 12, 90, 12, 34];
  const xs = [-L];
  counts.forEach((n, m) => {
    for (let k = 1; k <= n; k++) {
      let s = k / n;
      if (m === 0) s = 1 - Math.cos((s * Math.PI) / 2);
      if (m === 4) s = Math.sin((s * Math.PI) / 2);
      xs.push(mix(marks[m], marks[m + 1], s) * L);
    }
  });
  const at = (x: number, a: number, lift: number, o = new T.Vector3()) => {
    const r = radius(x);
    let dip = 0;
    for (let q = 0; q < 4; q++) {
      const d = Math.abs(((a - (q * TAU) / 4 + TAU * 1.5) % TAU) - Math.PI);
      dip = Math.max(dip, 1 - rounded(d * r, 0.06));
    }
    const h = Math.max(0, r - dip * Math.min(0.026, r * 0.1) + lift);
    return o.set(x, h * Math.cos(a), h * Math.sin(a));
  };
  const geometry = skin(xs.length - 1, cols, (i, j, o) => void at(xs[i], (j / cols) * TAU, 0, o), {
    wrap: true,
  });
  let row = 0;
  counts.forEach((n, m) => {
    geometry.addGroup(row * cols * 6, n * cols * 6, m % 2);
    row += n;
  });
  const white = clay("#fffaf2", 0.42);
  const skinMesh = new T.Mesh(geometry, [clay("#9a4a22", 0.46), white]);
  skinMesh.castShadow = true;
  group.add(skinMesh);

  const spine = spline(Array.from({ length: 12 }, (_, i) => at(mix(-0.44, 0.44, i / 11), 0, 0.03)));
  b.add(sweep(spine, slab(0.05, 0.07, 0.022), { up: vec(0, 0, 1), tip: 0.03 }), white, group);
  for (let i = 0; i < 7; i++) {
    const x = mix(-0.36, 0.36, i / 6);
    const lace = spline(
      Array.from({ length: 9 }, (_, k) => {
        const s = k / 8 - 0.5;
        return at(x, s * 0.5, 0.055 - 0.075 * (2 * Math.abs(s)) ** 5);
      }),
    );
    b.add(sweep(lace, oval(0.068, 0.076), { rows: 40, tip: 0.036 }), white, group);
  }
  group.rotation.set(0.72, 0.36, 0.5, "ZYX");
  group.scale.setScalar(0.92);
  group.position.set(-0.3, 0.04, 0);
}

function baseball(b: Builder) {
  const wood = clay("#e9b06c", 0.36);
  const grip = clay("#d9342f", 0.6);
  const bat = b.group();
  b.add(
    turned(
      [
        [0, -1.5],
        [0.15, -1.5],
        [0.15, -1.4],
        [0.075, -1.33],
        [0.07, -0.7],
        [0.125, 0],
        [0.2, 0.72],
        [0.205, 1.24],
        [0.14, 1.38],
        [0, 1.4],
      ],
      0.09,
    ),
    wood,
    bat,
  );
  const wrapRows = 160;
  b.add(
    skin(
      wrapRows,
      48,
      (i, j, o) => {
        const s = i / wrapRows;
        const a = (j / 48) * TAU;
        const ridge = Math.abs((((s * 11 - j / 48) % 1) + 1) % 1);
        const r = 0.083 + 0.012 * Math.sin(ridge * Math.PI) ** 0.5;
        const end = Math.min(1, s * 40, (1 - s) * 40);
        o.set(Math.sin(a) * r * end, mix(-1.3, -0.62, s), Math.cos(a) * r * end);
      },
      { wrap: true },
    ),
    grip,
    bat,
  );
  b.add(new T.TorusGeometry(0.206, 0.012, 12, 80).rotateX(Math.PI / 2), grip, bat).position.y = 1.04;
  bat.rotation.set(-0.1, 0, 0.7);
  bat.scale.setScalar(0.92);
  bat.position.set(-0.42, 0.2, -0.62);

  const R = 0.74;
  const group = b.group();
  const seam = seamLoop(0.3);
  b.add(
    ball(R, (dir) => 0.02 * (1 - rounded(nearest(dir, seam), 0.05)), 360),
    clay("#fffdf8", 0.46),
    group,
  );
  const red = clay("#e0282f", 0.4);
  const path = onBall(seam, R);
  const stitches = 60;
  for (let i = 0; i < stitches; i++) {
    const s = i / stitches;
    const p = path.getPointAt(s);
    const t = path.getTangentAt(s);
    const n = p.clone().normalize();
    const w = n.clone().cross(t);
    for (const side of [-1, 1]) {
      const thread = Array.from({ length: 5 }, (_, k) => {
        const reach = mix(0.014, 0.105, k / 4);
        return p
          .clone()
          .addScaledVector(w, side * reach)
          .addScaledVector(t, reach * 0.55)
          .normalize()
          .multiplyScalar(R + 0.012 * Math.sin(((k + 0.4) / 4.8) * Math.PI));
      });
      b.add(sweep(spline(thread), oval(0.026, 0.026, 10), { rows: 10, tip: 0.012 }), red, group);
    }
  }
  group.rotation.set(0.3, 0.55, 0.5);
  group.position.set(0.16, -0.38, 0.45);
}

function tennis(b: Builder) {
  const racket = b.group();
  const frame = gloss("#ff5a48", 0.24);
  const string = clay("#ffffff", 0.5);
  const dark = matte("#233252", 0.75);
  const [a, c] = [0.68, 0.84];
  const loop = (scale = 1) =>
    flatLoop(
      Array.from({ length: 72 }, (_, i): P2 => {
        const t = (i / 72) * TAU;
        return [Math.cos(t) * a * scale, Math.sin(t) * c * scale];
      }),
    );
  b.add(sweep(loop(), slab(0.115, 0.15, 0.055), { closed: true, rows: 240, up: vec(0, 0, 1) }), frame, racket);
  const inside = 0.94;
  const lines = (count: number, reach: number, other: number, upright: boolean) => {
    for (let i = 0; i < count; i++) {
      const at = mix(-1, 1, (i + 0.5) / count) * reach * inside;
      const half = other * inside * Math.sqrt(1 - (at / (reach * inside)) ** 2) + 0.01;
      const z = upright ? 0.006 : -0.006;
      b.add(
        upright ? rod(vec(at, -half, z), vec(at, half, z), 0.0095, 8) : rod(vec(-half, at, z), vec(half, at, z), 0.0095, 8),
        string,
        racket,
      );
    }
  };
  lines(10, a, c, true);
  lines(12, c, a, false);
  for (const side of [-1, 1])
    b.add(
      sweep(
        spline([vec(side * 0.43, -0.65), vec(side * 0.27, -0.9), vec(side * 0.1, -1.14), vec(side * 0.045, -1.34)]),
        slab(0.1, 0.13, 0.045),
        { up: vec(0, 0, 1) },
      ),
      frame,
      racket,
    );
  const rows = 220;
  b.add(
    skin(
      rows,
      60,
      (i, j, o) => {
        const s = i / rows;
        const turn = (j / 60) * TAU;
        const ridge = (((s * 9 - j / 60) % 1) + 1) % 1;
        const flare = 0.018 * smooth(0.1, 0, s);
        const r = 0.09 + flare + 0.01 * Math.sin(ridge * Math.PI) ** 0.4;
        const end = Math.min(rounded(s, 0.03), rounded(1 - s, 0.02));
        o.set(Math.sin(turn) * r * end, mix(-2.1, -1.24, s), Math.cos(turn) * r * 1.12 * end);
      },
      { wrap: true },
    ),
    dark,
    racket,
  );
  racket.position.set(-0.02, 0.42, -0.2);
  racket.scale.setScalar(0.92);
  const pose = b.group();
  pose.add(racket);
  pose.rotation.set(-0.12, 0.1, 0.56);
  pose.scale.setScalar(1.1);
  pose.position.set(-0.08, 0.1, -0.15);

  const R = 0.37;
  const group = b.group();
  const seam = seamLoop(0.27);
  b.add(ball(R, (dir) => 0.012 * (1 - rounded(nearest(dir, seam), 0.09)), 240), matte("#d9f03a", 0.8), group);
  b.add(sweep(onBall(seam, R - 0.004), oval(0.036), { closed: true, rows: 260 }), matte("#ffffff", 0.7), group);
  group.rotation.set(0.2, 0.5, 0.5);
  group.position.set(-0.6, -0.84, 0.5);
}

// ─── Gear ────────────────────────────────────────────────────────────────────

function track(b: Builder) {
  const hurdle = b.group();
  const white = clay("#ffffff", 0.36);
  const coral = clay("#ff5545", 0.34);
  const frame = clay("#5a4be0", 0.32);
  const rubber = matte("#2b2a52", 0.7);
  const steel = metal("#eef0ff", 0.28);

  const board = new T.LineCurve3(vec(-1.2, 0.72), vec(1.2, 0.72));
  const cuts = [0, 0.17, 0.34, 0.66, 0.83, 1];
  cuts.slice(1).forEach((to, i) =>
    b.add(
      sweep(board, slab(0.17, 0.56, 0.075), {
        from: cuts[i],
        to,
        rows: 12,
        up: vec(0, 1),
        tip: [i === 0 ? 0.075 : 0, i === 4 ? 0.075 : 0],
      }),
      i % 2 ? white : coral,
      hurdle,
    ),
  );
  for (const side of [-1, 1]) {
    const x = side * 0.93;
    b.add(
      sweep(bend([vec(x, 0.06, -0.02), vec(x, -1.2, -0.02), vec(x, -1.2, 1.1)], 0.24), oval(0.17), { tip: 0.08, rows: 160 }),
      frame,
      hurdle,
    );
    const post = b.add(new T.CylinderGeometry(0.062, 0.062, 0.6, 40), steel, hurdle);
    post.position.set(x, 0.3, -0.02);
    const clamp = b.add(roundedBox(0.25, 0.16, 0.25, 0.06), rubber, hurdle);
    clamp.position.set(x, 0.02, -0.02);
    const foot = b.add(roundedBox(0.25, 0.2, 0.36, 0.08), rubber, hurdle);
    foot.position.set(x, -1.2, 1.0);
  }
  b.add(rod(vec(-0.93, -0.72, -0.02), vec(0.93, -0.72, -0.02), 0.05), frame, hurdle);
  hurdle.rotation.set(0.02, -0.34, 0);
  hurdle.scale.setScalar(0.88);
  hurdle.position.set(-0.32, 0.08, -0.2);
}

function swimming(b: Builder) {
  const goggles = b.group();
  const shell = gloss("#1f6df2", 0.2);
  const strapMaterial = clay("#174bb0", 0.5);
  const silicone = clay("#dff1ff", 0.4);
  const shape: P2[] = [
    [0.52, 0.04],
    [0.38, 0.29],
    [0.02, 0.36],
    [-0.33, 0.25],
    [-0.47, 0],
    [-0.33, -0.22],
    [0.02, -0.34],
    [0.38, -0.25],
  ];
  const warm = new T.Color("#ffb13d");
  const hot = new T.Color("#ff4f7b");
  const cool = new T.Color("#8a4dff");
  for (const side of [-1, 1]) {
    const eye = b.group(goggles);
    eye.position.set(side * 0.62, 0, 0);
    eye.rotation.y = side * 0.2;
    eye.scale.x = side;
    const up = vec(0, 0, 1);
    b.add(sweep(flatLoop(smoothLoop(shape, 60, 0.9), -0.17), oval(0.2, 0.24), { closed: true, rows: 200, up }), silicone, eye);
    b.add(sweep(flatLoop(smoothLoop(shape, 60, 0.93)), slab(0.17, 0.25, 0.075), { closed: true, rows: 200, up }), shell, eye);
    const lens = paint(dome(smoothLoop(shape, 120, 0.8), 0.13), (p) => {
      const t = clamp01(0.5 + p.x * 0.5 * side - p.y * 1.1);
      return t < 0.5 ? warm.clone().lerp(hot, t * 2) : hot.clone().lerp(cool, t * 2 - 1);
    });
    b.add(lens, painted(gloss("#ffffff", 0.1)), eye).position.z = 0.06;
    const buckle = b.add(roundedBox(0.2, 0.3, 0.16, 0.06), strapMaterial, eye);
    buckle.position.set(0.55, 0.02, -0.08);
  }
  b.add(
    sweep(spline([vec(-0.26, 0.05, 0), vec(-0.1, 0.14, 0.07), vec(0.1, 0.14, 0.07), vec(0.26, 0.05, 0)]), slab(0.12, 0.15, 0.055), { up: vec(0, 1) }),
    shell,
    goggles,
  );
  const around = (lift: number) =>
    spline(
      Array.from({ length: 33 }, (_, i) => {
        const angle = mix(-0.02, 1.02, i / 32) * Math.PI;
        const x = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.75;
        const back = Math.max(0, Math.sin(angle)) ** 0.85;
        return vec(x * 1.17, 0.02 + lift * smooth(0.25, 0.9, back), -0.14 - back * 1.5);
      }),
    );
  for (const lift of [0.17, -0.15])
    b.add(sweep(around(lift), slab(0.06, 0.19, 0.03), { rows: 200, up: vec(0, 1) }), strapMaterial, goggles);
  goggles.rotation.set(0.5, -0.3, 0.05, "YXZ");
  goggles.scale.setScalar(0.96);
  goggles.position.set(-0.3, -0.2, 0.4);
}

function rowing(b: Builder) {
  const boat = b.group();
  const hull = gloss("#ff5442", 0.24);
  const deck = clay("#fff3df", 0.42);
  const inside = matte("#8c2a22", 0.8);
  const steel = metal("#f1f6f6", 0.25);
  const shaft = clay("#ffd27a", 0.4);
  const blade = matte("#1d4fd0", 0.62);
  blade.envMapIntensity = 0.45;
  const L = 1.95;
  const beam = (x: number) => 0.215 * Math.max(0, 1 - Math.abs(x / L) ** 1.9) ** 0.95;
  const keel = (x: number) => 0.24 * Math.max(0, 1 - Math.abs(x / L) ** 3) ** 0.7;
  // The bow and stern sweep up a little.
  const lift = (x: number) => 0.1 * Math.abs(x / L) ** 3;
  const rows = 140;
  b.add(
    skin(
      rows,
      40,
      (i, j, o) => {
        const x = -L * Math.cos((i / rows) * Math.PI);
        const a = Math.PI + (j / 40) * Math.PI;
        o.set(x, lift(x) + keel(x) * Math.sin(a), -beam(x) * Math.cos(a));
      },
      { flip: true },
    ),
    hull,
    boat,
  );
  const pit: P2[] = Array.from({ length: 80 }, (_, i) => {
    const a = (i / 80) * TAU;
    return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * 0.6, Math.sin(a) * 0.135];
  });
  // Bow and stern decks, with the cockpit left open between them.
  for (const end of [-1, 1])
    b.add(
      skin(
        60,
        20,
        (i, j, o) => {
          const x = end * mix(0.5, L, i / 60);
          const u = (j / 20) * 2 - 1;
          o.set(x, lift(x) + 0.05 * (1 - u * u) * Math.min(1, beam(x) / 0.1), end * u * beam(x));
        },
        { flip: true },
      ),
      hull,
      boat,
    );
  for (const side of [-1, 1])
    b.add(
      skin(
        40,
        4,
        (i, j, o) => {
          const x = mix(-0.62, 0.62, i / 40);
          const open = 0.135 * Math.sqrt(Math.max(0, 1 - Math.abs(x / 0.6) ** 2.86));
          o.set(x, lift(x) + 0.004, side * mix(open, beam(x), side > 0 ? j / 4 : 1 - j / 4));
        },
        { flip: true },
      ),
      hull,
      boat,
    );
  const edgeAt = (x: number, side: number) => vec(x, lift(x), side * beam(x));
  const steps = 60;
  const edge = spline(
    [
      ...Array.from({ length: steps }, (_, i) => edgeAt(-L * Math.cos((i / steps) * Math.PI), 1)),
      ...Array.from({ length: steps }, (_, i) => edgeAt(L * Math.cos((i / steps) * Math.PI), -1)),
    ],
    true,
  );
  b.add(sweep(edge, oval(0.045), { closed: true, rows: 360 }), deck, boat);
  inside.side = T.DoubleSide;
  b.add(dome(pit, -0.17).rotateX(-Math.PI / 2), inside, boat);
  b.add(sweep(spline(pit.map(([x, y]) => vec(x, 0.02, -y)), true), oval(0.05), { closed: true, rows: 200 }), deck, boat);
  const seat = b.add(roundedBox(0.2, 0.08, 0.21, 0.036), clay("#ffc233", 0.4), boat);
  seat.position.set(-0.26, 0.02, 0);

  for (const side of [-1, 1]) {
    const lock = vec(0, 0.17, side * 0.52);
    for (const x of [-0.26, 0.26]) b.add(rod(vec(x, 0.03, side * 0.2), lock, 0.024), steel, boat);
    const gate = b.add(roundedBox(0.13, 0.17, 0.1, 0.04), steel, boat);
    gate.position.copy(lock);
    // Both oars trail toward the stern, so they can never read as one paddle.
    const run = vec(-0.62, -0.03, side * 1).normalize();
    const at = (d: number) => lock.clone().addScaledVector(run, d);
    b.add(rod(at(-0.4), at(1.0), 0.038), shaft, boat);
    b.add(rod(at(-0.42), at(-0.2), 0.052), blade, boat);
    const paddle = b.group(boat);
    paddle.position.copy(at(0.98));
    paddle.rotation.y = Math.atan2(-run.z, run.x);
    const cut = roundedOutline([[-0.02, -0.06], [0.14, -0.17], [0.6, -0.17], [0.6, 0.17], [0.14, 0.17], [-0.02, 0.06]], 0.09);
    b.add(puffy(cut, 0.012, 0.024, 20).rotateX(-Math.PI / 2), blade, paddle);
    const stripe = b.add(roundedBox(0.09, 0.068, 0.375, 0.02), deck, paddle);
    stripe.position.x = 0.42;
  }
  boat.rotation.set(0.86, -0.62, 0, "XYZ");
  boat.scale.setScalar(0.8);
  boat.position.set(-0.04, -0.02, 0);
}

function crossCountry(b: Builder) {
  const scene = b.group();
  const [A, B, H] = [1.36, 1.02, 0.4];
  const heightAt = (x: number, z: number) => H * Math.max(0, 1 - (x / A) ** 2 - (z / B) ** 2) ** 0.5;
  const rows = 60;
  const ground = b.add(
    skin(
      rows,
      140,
      (i, j, o) => {
        const polar = (i / rows) * Math.PI;
        const a = (j / 140) * TAU;
        const y = -Math.cos(polar);
        const r = Math.sin(polar);
        o.set(Math.sin(a) * r * A, y * (y > 0 ? H : 0.16), Math.cos(a) * r * B);
      },
      { wrap: true },
    ),
    clay("#8fd05a", 0.6),
    scene,
  );
  ground.receiveShadow = true;
  const trail = spline([vec(-0.62, 0, 0.7), vec(-0.2, 0, 0.7), vec(0.34, 0, 0.56), vec(0.3, 0, 0.3), vec(-0.02, 0, 0.1), vec(0.02, 0, -0.16), vec(0.4, 0, -0.5)]);
  const path = b.add(
    skin(90, 10, (i, j, o) => {
      const s = i / 90;
      const p = trail.getPointAt(s);
      const t = trail.getTangentAt(s);
      const w = mix(0.17, 0.08, s) * rounded(s, 0.11) * (j / 5 - 1);
      o.set(p.x + t.z * w, 0, p.z - t.x * w);
      const k = Math.hypot(o.x / A, o.z / B);
      if (k > 0.985) o.multiplyScalar(0.985 / k);
      o.y = heightAt(o.x, o.z) + 0.012;
    }),
    clay("#fff0cf", 0.7),
    scene,
  );
  path.castShadow = false;
  path.receiveShadow = true;
  (path.material as T.Material).side = T.DoubleSide;

  const bark = clay("#a5673a", 0.6);
  const tree = (x: number, z: number, size: number, color: string, turn: number) => {
    const group = b.group(scene);
    group.position.set(x, heightAt(x, z) - 0.04, z);
    group.scale.setScalar(size);
    group.rotation.y = turn;
    const green = clay(color, 0.44);
    b.add(new T.CylinderGeometry(0.085, 0.11, 0.4, 32), bark, group).position.y = 0.16;
    // Three skirts, each scalloped at the hem.
    [
      { y: 0.26, r: 0.5, h: 0.72 },
      { y: 0.66, r: 0.41, h: 0.64 },
      { y: 1.04, r: 0.31, h: 0.6 },
    ].forEach(({ y, r, h }, n) => {
      const line = new T.SplineCurve(
        ([[0, 0.1], [0.55, 0.05], [0.9, 0], [1.0, 0.07], [0.88, 0.2], [0.56, 0.5], [0.24, 0.84], [0.1, 0.97], [0, 1]] as P2[]).map(
          ([px, py]) => new T.Vector2(px * r, py * h),
        ),
      ).getSpacedPoints(60);
      b.add(
        skin(
          60,
          120,
          (i, j, o) => {
            const a = (j / 120) * TAU;
            const p = line[i];
            const hem = (clamp01(p.x / r) ** 3) * Math.cos(a * 8 + n);
            const pr = Math.max(0, p.x) * (1 + 0.05 * hem);
            o.set(Math.sin(a) * pr, y + p.y - 0.035 * hem, Math.cos(a) * pr);
          },
          { wrap: true },
        ),
        green,
        group,
      );
    });
  };
  tree(-0.42, -0.24, 1.32, "#149a5b", 0.3);
  tree(0.66, -0.36, 0.98, "#0f8650", 1);
  tree(-0.94, 0.16, 0.66, "#1fae69", 0.6);

  const flagAt = vec(0.68, 0, 0.42);
  const base = heightAt(flagAt.x, flagAt.z) - 0.03;
  const pole = b.group(scene);
  pole.position.set(flagAt.x, base, flagAt.z);
  b.add(rod(vec(0, 0), vec(0, 1.02), 0.034), clay("#fffaf0", 0.4), pole);
  const cloth = roundedOutline([[0, 0.24], [0.6, 0], [0, -0.24]], 0.06);
  const flag = b.add(puffy(cloth, 0.02, 0.028, 20), clay("#ff5230", 0.4), pole);
  flag.position.set(0.02, 0.76, 0);
  flag.rotation.y = -0.1;
  scene.rotation.y = 0.04;
  scene.scale.setScalar(0.94);
  scene.position.set(-0.16, -0.98, 0);
}

function cycling(b: Builder) {
  const bike = b.group();
  const paintwork = gloss("#ff4f3d", 0.2);
  const rubber = matte("#272b3f", 0.75);
  const steel = metal("#f3f5f8", 0.24);
  const rimPaint = clay("#fffaf0", 0.36);
  const dark = clay("#272b3f", 0.45);
  const back = vec(-0.86, -0.42);
  const front = vec(0.86, -0.42);
  const bottom = vec(-0.17, -0.5);
  const seat = vec(-0.42, 0.42);
  const headTop = vec(0.47, 0.46);
  const headLow = vec(0.55, 0.2);
  const r = 0.62;

  for (const hub of [back, front]) {
    const wheel = b.group(bike);
    wheel.position.copy(hub);
    wheel.rotation.z = hub === back ? 0.1 : 0.3;
    b.add(new T.TorusGeometry(r - 0.055, 0.056, 24, 160), rubber, wheel);
    b.add(new T.TorusGeometry(r - 0.122, 0.034, 18, 160), rimPaint, wheel);
    const axle = b.add(new T.CylinderGeometry(0.05, 0.05, 0.17, 32), steel, wheel);
    axle.rotation.x = Math.PI / 2;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      const lean = i % 2 ? 0.32 : -0.32;
      const z = i % 4 < 2 ? 0.05 : -0.05;
      b.add(
        rod(
          vec(Math.cos(a + lean) * 0.045, Math.sin(a + lean) * 0.045, z),
          vec(Math.cos(a) * (r - 0.13), Math.sin(a) * (r - 0.13), 0),
          0.0085,
          8,
        ),
        steel,
        wheel,
      );
    }
  }
  const bar = (p: T.Vector3, q: T.Vector3, size: number, material: T.Material = paintwork) =>
    b.add(rod(p, q, size, 28), material, bike);
  bar(seat, headTop.clone().lerp(headLow, 0.18), 0.052);
  bar(bottom, headLow.clone().lerp(headTop, 0.1), 0.062);
  bar(bottom, seat, 0.054);
  bar(headLow, headTop, 0.066);
  for (const z of [-1, 1]) {
    bar(vec(seat.x + 0.02, seat.y - 0.05, z * 0.04), back.clone().setZ(z * 0.085), 0.027);
    bar(bottom.clone().setZ(z * 0.05), back.clone().setZ(z * 0.085), 0.03);
    b.add(
      sweep(
        spline([vec(headLow.x + 0.012, headLow.y - 0.03, z * 0.04), vec(0.64, -0.08, z * 0.085), front.clone().setZ(z * 0.085)]),
        oval(0.066),
        { tip: 0.03, rows: 50 },
      ),
      paintwork,
      bike,
    );
  }
  const post = vec(-0.488, 0.68);
  bar(seat, post, 0.032, steel);
  const saddle = spline([vec(-0.76, 0.75), vec(-0.6, 0.745), vec(-0.42, 0.73), vec(-0.22, 0.735)]);
  b.add(
    sweep(saddle, oval(0.24, 0.1), { up: vec(0, 1), tip: [0.09, 0.05], scale: (s) => [mix(1.15, 0.34, smooth(0.1, 0.75, s)), mix(1.1, 0.8, s)] }),
    dark,
    bike,
  );
  const stem = vec(0.445, 0.6);
  const clampAt = vec(0.66, 0.64);
  bar(headTop, stem, 0.04, steel);
  bar(stem, clampAt, 0.04, steel);
  for (const z of [-1, 1]) {
    const drop = spline([
      vec(0.66, 0.64, 0),
      vec(0.66, 0.64, z * 0.17),
      vec(0.72, 0.64, z * 0.24),
      vec(0.88, 0.62, z * 0.25),
      vec(0.95, 0.5, z * 0.25),
      vec(0.87, 0.38, z * 0.25),
      vec(0.7, 0.37, z * 0.25),
    ]);
    b.add(sweep(drop, oval(0.074), { tip: 0.03 }), dark, bike);
  }
  // Drive side: chainring, cog, chain and cranks.
  const z = 0.1;
  const ring = b.add(new T.TorusGeometry(0.15, 0.022, 14, 80), steel, bike);
  ring.position.set(bottom.x, bottom.y, z);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    b.add(rod(vec(bottom.x, bottom.y, z), vec(bottom.x + Math.cos(a) * 0.14, bottom.y + Math.sin(a) * 0.14, z), 0.018, 12), steel, bike);
  }
  const cog = b.add(new T.CylinderGeometry(0.075, 0.075, 0.05, 40), steel, bike);
  cog.rotation.x = Math.PI / 2;
  cog.position.set(back.x, back.y, z);
  for (const s of [-1, 1])
    b.add(rod(vec(back.x, back.y + s * 0.075, z), vec(bottom.x, bottom.y + s * 0.165, z), 0.014, 10), dark, bike);
  for (const s of [-1, 1]) {
    const tip = vec(bottom.x + s * 0.2, bottom.y - s * 0.16, s * 0.15);
    bar(bottom.clone().setZ(s * 0.13), tip, 0.03, steel);
    const pedal = b.add(roundedBox(0.2, 0.05, 0.12, 0.022), dark, bike);
    pedal.position.set(tip.x, tip.y, s * 0.22);
  }
  bike.rotation.set(0, -0.2, 0);
  bike.scale.setScalar(1.03);
  bike.position.set(-0.24, -0.04, 0);
}

function weightlifting(b: Builder) {
  const bar = b.group();
  const steel = metal("#f4f3fb", 0.22);
  const plate = (at: number, r: number, thick: number, color: string) => {
    const rubber = clay(color, 0.36);
    const t = thick / 2;
    const side = turned(
      [
        [0.08, -t * 0.55],
        [r * 0.34, -t * 0.55],
        [r * 0.36, -t * 0.4],
        [r * 0.66, -t * 0.4],
        [r * 0.74, -t],
        [r, -t],
        [r, t],
        [r * 0.74, t],
        [r * 0.66, t * 0.4],
        [r * 0.36, t * 0.4],
        [r * 0.34, t * 0.55],
        [0.08, t * 0.55],
      ],
      0.045,
      140,
    );
    const mesh = b.add(side, rubber, bar);
    mesh.rotation.z = -Math.PI / 2;
    mesh.position.x = at;
    const hub = b.add(turned([[0, -t * 0.72], [r * 0.24, -t * 0.72], [r * 0.24, t * 0.72], [0, t * 0.72]], 0.02), steel, bar);
    hub.rotation.z = -Math.PI / 2;
    hub.position.x = at;
  };
  const tube = (from: number, to: number, r: number) => b.add(rod(vec(from, 0), vec(to, 0), r, 40), steel, bar);
  tube(-1.72, 1.72, 0.075);
  for (const side of [-1, 1]) {
    tube(side * 0.82, side * 1.72, 0.11);
    const collar = b.add(turned([[0, -0.05], [0.185, -0.05], [0.185, 0.05], [0, 0.05]], 0.02), steel, bar);
    collar.rotation.z = Math.PI / 2;
    collar.position.x = side * 0.83;
    plate(side * 1.02, 0.86, 0.25, "#f2383f");
    plate(side * 1.25, 0.68, 0.19, "#3767ea");
    plate(side * 1.43, 0.48, 0.15, "#ffc42e");
  }
  // Knurled grip.
  for (const side of [-1, 1]) {
    const grip = b.add(new T.CylinderGeometry(0.082, 0.082, 0.36, 40), metal("#b9b6d2", 0.5), bar);
    grip.rotation.z = Math.PI / 2;
    grip.position.x = side * 0.3;
  }
  bar.rotation.set(0, -0.36, 0.05);
  bar.scale.setScalar(0.86);
  bar.position.set(-0.28, -0.02, 0);
}

function gymnastics(b: Builder) {
  const set = b.group();
  const wood = clay("#edb878", 0.34);
  const web = clay("#ef3f72", 0.55);
  const stitch = clay("#ffe3ea", 0.6);
  const steel = metal("#fff3f4", 0.24);
  const beam = b.add(roundedBox(2.2, 0.26, 0.3, 0.12, 10), clay("#b81f56", 0.36), set);
  beam.position.y = 1.3;
  for (const side of [-1, 1]) {
    const x = side * 0.62;
    const hang = b.group(set);
    hang.position.set(x, 1.3, 0);
    hang.rotation.z = side * 0.035;
    hang.rotation.y = 0.08;
    const R = 0.52;
    const drop = -1.9;
    // One long loop of webbing that goes round the ring.
    const loop = bend(
      [
        vec(0, 0.17, 0),
        vec(0, 0.17, 0.18),
        vec(0, drop + R, 0.12),
        vec(0, drop + R - 0.12, 0.12),
        vec(0, drop + R - 0.12, -0.12),
        vec(0, drop + R, -0.12),
        vec(0, 0.17, -0.18),
        vec(0, 0.17, 0),
      ],
      0.07,
    );
    b.add(sweep(loop, slab(0.2, 0.034, 0.015), { closed: true, rows: 260, out: () => vec(1, 0) }), web, hang);
    for (const edge of [-1, 1])
      b.add(rod(vec(edge * 0.07, 0.1, 0.196), vec(edge * 0.07, drop + R + 0.16, 0.146), 0.008, 8), stitch, hang);
    const buckle = sweep(
      flatLoop(slab(0.32, 0.26, 0.06).map(([px, py]) => [px, py] as P2)),
      oval(0.05),
      { closed: true, rows: 120, up: vec(0, 0, 1) },
    );
    const clip = b.add(buckle, steel, hang);
    clip.position.set(0, -0.72, 0.165);
    b.add(rod(vec(-0.13, -0.72, 0.185), vec(0.13, -0.72, 0.185), 0.024), steel, hang);
    const ring = b.add(new T.TorusGeometry(R, 0.09, 36, 160), wood, hang);
    ring.position.y = drop;
    ring.rotation.y = side < 0 ? 0.3 : 0.12;
  }
  set.rotation.set(0, -0.1, 0);
  set.scale.setScalar(0.88);
  set.position.set(-0.4, 0.14, 0);
}

function hockey(b: Builder) {
  const stick = b.group();
  const red = gloss("#f0363c", 0.24);
  const white = clay("#ffffff", 0.5);
  const dark = matte("#262b3c", 0.6);
  const path = new T.CurvePath<T.Vector3>();
  const heel = bend([vec(0.98, 1.5), vec(-0.2, -1.1), vec(-0.72, -1.16)], 0.26);
  heel.curves.forEach((curve) => path.add(curve));
  path.add(new T.QuadraticBezierCurve3(vec(-0.72, -1.16), vec(-0.98, -1.19, 0.02), vec(-1.2, -1.13, 0.16)));
  const up = (s: number): P2 => [mix(1, 0.62, smooth(0.62, 0.8, s)), mix(1, 1.62, smooth(0.66, 0.84, s))];
  const face = () => vec(0, 0, 1);
  const profile = slab(0.15, 0.21, 0.05);
  b.add(sweep(path, profile, { from: 0.006, rows: 260, out: face, scale: up, tip: [0.03, 0.12] }), red, stick);
  const grow = (k: number, ridges: number) => (s: number): P2 => {
    const [w, h] = up(s);
    const ridge = 1 + 0.03 * Math.abs(Math.sin(s * ridges * Math.PI));
    return [w * (k + 0.05) * ridge, h * k * ridge];
  };
  b.add(sweep(path, profile, { from: 0.8, to: 0.955, rows: 240, out: face, scale: grow(1.05, 58), tip: 0.01 }), white, stick);
  b.add(sweep(path, profile, { from: 0.0, to: 0.15, rows: 200, out: face, scale: grow(1.1, 60), tip: [0.04, 0.01] }), white, stick);
  b.add(sweep(path, profile, { from: 0.3, to: 0.335, rows: 10, out: face, scale: grow(1.015, 0) }), white, stick);
  b.add(sweep(path, profile, { from: 0.35, to: 0.45, rows: 10, out: face, scale: grow(1.015, 0) }), dark, stick);
  b.add(sweep(path, profile, { from: 0.465, to: 0.5, rows: 10, out: face, scale: grow(1.015, 0) }), white, stick);
  stick.rotation.set(0, 0.1, 0);
  stick.scale.set(-0.95, 0.95, 0.95);
  stick.position.set(-0.12, 0.0, -0.1);

  const puck = b.group();
  const R = 0.46;
  const rows = 60;
  const line: P2[] = [];
  const half = 0.15;
  const corner = 0.05;
  for (let k = 0; k <= 10; k++) line.push([(R - corner) * (k / 10), -half]);
  for (let k = 1; k <= 8; k++) line.push([R - corner + Math.sin((k / 8) * (Math.PI / 2)) * corner, -half + corner - Math.cos((k / 8) * (Math.PI / 2)) * corner]);
  const lower = line.length;
  for (let k = 1; k < rows; k++) line.push([R, mix(-half + corner, half - corner, k / rows)]);
  for (let k = 0; k <= 8; k++) line.push([R - corner + Math.cos((k / 8) * (Math.PI / 2)) * corner, half - corner + Math.sin((k / 8) * (Math.PI / 2)) * corner]);
  for (let k = 9; k >= 0; k--) line.push([(R - corner) * (k / 10), half]);
  const cols = 480;
  b.add(
    skin(
      line.length - 1,
      cols,
      (i, j, o) => {
        const [r, y] = line[i];
        const a = (j / cols) * TAU;
        const band = i > lower + 8 && i < lower + rows - 10 ? 1 : 0;
        const cut = band * 0.012 * Math.max(0, Math.sin(a * 52 + y * 60)) * Math.max(0, Math.sin(a * 52 - y * 60));
        o.set(Math.sin(a) * (r + cut), y, Math.cos(a) * (r + cut));
      },
      { wrap: true },
    ),
    clay("#2b3044", 0.42),
    puck,
  );
  puck.position.set(-0.62, -0.98, 0.4);
  puck.rotation.set(0.16, 0, -0.08);
}

function lacrosse(b: Builder) {
  const stick = b.group();
  const plastic = gloss("#7c4bf0", 0.24);
  const mesh = clay("#ffffff", 0.55);
  const shaft = metal("#e8e2ff", 0.26);
  const grip = matte("#2c1d63", 0.75);
  const H = 1.36;
  const wide = (v: number) => mix(0.13, 0.5, smooth(0, 0.78, v) ** 0.9) * Math.sqrt(Math.max(0, 1 - clamp01((v - 0.74) / 0.26) ** 2.4));
  const rim: P2[] = [];
  for (let i = 0; i <= 46; i++) {
    const v = i <= 28 ? (i / 28) * 0.74 : 0.74 + 0.26 * Math.sin((((i - 28) / 18) * Math.PI) / 2);
    rim.push([wide(v), v * H]);
  }
  const left = rim.slice(0, -1).reverse().map(([x, y]) => [-x, y] as P2);
  const head = flatLoop([...rim, ...left]);
  const centerZ = vec(0, 0, 1);
  b.add(
    sweep(head, slab(0.085, 0.24, 0.04), {
      closed: true,
      rows: 300,
      up: centerZ,
      scale: (s) => {
        const scoop = smooth(0.34, 0.5, s) * smooth(0.66, 0.5, s);
        return [1 + scoop * 0.5, 1 - scoop * 0.45];
      },
    }),
    plastic,
    stick,
  );
  const sag = (u: number, v: number) => -0.02 - 0.36 * (1 - u * u) * Math.sin(Math.PI * clamp01(v)) ** 0.8;
  const point = (u: number, v: number) => vec(u * wide(v), v * H, sag(u, v));
  const cords = 9;
  for (const lean of [-1, 1])
    for (let i = -cords; i <= cords; i++) {
      const points: T.Vector3[] = [];
      for (let k = 0; k <= 60; k++) {
        const v = 0.02 + (k / 60) * 0.95;
        const u = (i / cords) * 2.4 + lean * (v - 0.5) * 2.7;
        if (Math.abs(u) <= 1) points.push(point(u, v));
      }
      if (points.length > 3) b.add(sweep(spline(points), oval(0.034, 0.034, 10), { rows: 50 }), mesh, stick);
    }
  const throat = b.add(roundedBox(0.3, 0.2, 0.26, 0.08), plastic, stick);
  throat.position.y = -0.02;
  const handle = new T.LineCurve3(vec(0, -1.24), vec(0, 0.02));
  b.add(sweep(handle, oval(0.17, 0.17, 24), { tip: 0.03, up: centerZ }), shaft, stick);
  b.add(sweep(handle, oval(0.22, 0.22, 24), { from: 0.88, to: 1, tip: 0.04, up: centerZ }), plastic, stick);
  b.add(
    sweep(handle, oval(0.205, 0.205, 24), { from: 0, to: 0.44, rows: 260, tip: 0.05, up: centerZ, scale: (s) => 1 + 0.05 * Math.abs(Math.sin(s * 58)) }),
    grip,
    stick,
  );
  const shot = b.add(new T.SphereGeometry(0.235, 64, 44), clay("#ff8a1f", 0.4), stick);
  shot.position.set(0.02, 0.82, 0.0);
  const pose = b.group();
  pose.add(stick);
  stick.position.y = 0.02;
  pose.rotation.set(0.1, 0.05, 0.6);
  pose.scale.setScalar(1.2);
  pose.position.set(-0.05, -0.02, 0);
}

function wrestling(b: Builder) {
  const bust = b.group();
  const form = clay("#fff1e0", 0.5);
  const red = gloss("#ee3340", 0.24);
  const pad = matte("#27304f", 0.7);
  const web = clay("#27304f", 0.55);
  const R = (d: T.Vector3) => {
    const jaw = smooth(0.1, -0.85, d.y);
    const a = 0.7 * (1 - 0.2 * jaw);
    const c = 0.8 * (1 - 0.1 * jaw);
    return 1 / Math.sqrt((d.x / a) ** 2 + (d.y / 0.94) ** 2 + (d.z / c) ** 2);
  };
  const dir = new T.Vector3();
  b.add(
    skin(
      120,
      200,
      (i, j, o) => {
        const polar = (i / 120) * Math.PI;
        const a = (j / 200) * TAU;
        dir.set(Math.sin(polar) * Math.sin(a), -Math.cos(polar), Math.sin(polar) * Math.cos(a));
        o.copy(dir).multiplyScalar(R(dir));
      },
      { wrap: true },
    ),
    form,
    bust,
  );
  b.add(turned([[0, -1.42], [0.62, -1.42], [0.6, -1.3], [0.36, -1.12], [0.32, -0.6], [0, -0.5]], 0.14), form, bust);
  /** Lay a path through a few directions onto the head. */
  const lay = (points: T.Vector3[], lift: number) =>
    spline(
      spline(points.map((p) => p.clone().normalize()))
        .getPoints(90)
        .map((p) => p.normalize().multiplyScalar(R(p) + lift)),
    );
  const strap = (points: T.Vector3[], width: number, material: T.Material, lift = 0.025) =>
    b.add(sweep(lay(points, lift), slab(0.055, width, 0.025), { rows: 160, out: (p) => p.clone() }), material, bust);
  const ear = vec(1, -0.02, -0.02);
  const mirror = (p: T.Vector3) => vec(-p.x, p.y, p.z);
  strap([ear, vec(0.75, 0.75, 0.05), vec(0, 1, 0.08), vec(-0.75, 0.75, 0.05), mirror(ear)], 0.19, red);
  strap([ear, vec(0.75, 0.4, 0.62), vec(0, 0.5, 1), vec(-0.75, 0.4, 0.62), mirror(ear)], 0.17, red);
  strap([ear, vec(0.7, 0.0, -0.7), vec(0, 0, -1), vec(-0.7, 0, -0.7), mirror(ear)], 0.17, red);
  strap([ear, vec(0.75, -0.42, 0.3), vec(0.42, -0.7, 0.6), vec(0, -0.76, 0.72), vec(-0.42, -0.7, 0.6), vec(-0.75, -0.42, 0.3), mirror(ear)], 0.13, web);
  strap([vec(0.3, -0.72, 0.64), vec(0, -0.76, 0.72), vec(-0.3, -0.72, 0.64)], 0.27, red, 0.055);
  for (const side of [-1, 1]) {
    const cup = b.group(bust);
    cup.position.set(side * 0.7, 0, -0.02);
    cup.rotation.y = (side * Math.PI) / 2;
    const outline: P2[] = [[0.36, 0.02], [0.27, 0.32], [0, 0.44], [-0.27, 0.32], [-0.36, 0.02], [-0.26, -0.3], [0, -0.43], [0.26, -0.3]];
    b.add(sweep(flatLoop(smoothLoop(outline, 60, 0.92), 0.03), oval(0.18, 0.2), { closed: true, rows: 200, up: vec(0, 0, 1) }), pad, cup);
    const shell = b.add(dome(smoothLoop(outline, 120, 0.94), 0.17), red, cup);
    shell.position.z = 0.09;
    b.add(sweep(flatLoop(smoothLoop(outline, 60, 0.93), 0.1), oval(0.07), { closed: true, rows: 200, up: vec(0, 0, 1) }), red, cup);
    const holes: P2[] = [[0, 0], ...Array.from({ length: 6 }, (_, i): P2 => [Math.sin((i / 6) * TAU) * 0.17, Math.cos((i / 6) * TAU) * 0.21])];
    for (const [x, y] of holes) {
      const k = Math.sqrt(1 - (x / 0.34) ** 2 - (y / 0.41) ** 2);
      const hole = b.add(new T.SphereGeometry(0.05, 28, 20), pad, cup);
      hole.scale.z = 0.35;
      hole.position.set(x, y, 0.09 + 0.17 * k);
    }
  }
  bust.rotation.set(0.04, -0.62, 0.04);
  bust.scale.setScalar(1.06);
  bust.position.set(-0.24, 0.24, 0);
}

const MAKERS: Record<string, (b: Builder) => void> = {
  track,
  swimming,
  rowing,
  "cross-country": crossCountry,
  cycling,
  weightlifting,
  gymnastics,
  soccer,
  basketball,
  football,
  hockey,
  lacrosse,
  tennis,
  volleyball,
  baseball,
  wrestling,
};

export function buildSport(id: string): T.Group {
  const root = new T.Group();
  MAKERS[id]?.(builder(root));
  return root;
}
