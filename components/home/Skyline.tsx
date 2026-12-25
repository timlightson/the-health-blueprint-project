import type { CSSProperties, Ref } from "react";

// The neighborhood under the bedtime sky. Its lights go out one by one as the
// night gets later, until the only one still on is yours.

interface House {
  x: number;
  w: number;
  h: number;
  roof: number;
}
interface Light {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The half hour after 9 PM when this window goes dark. */
  off: number;
}

/** Small repeatable random, so the server and browser draw the same street. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const BASE = 240;
const YOURS = { x: 782, w: 96, h: 104, roof: 44 };

function street(seed: number, near: boolean) {
  const random = seeded(seed);
  const houses: House[] = [];
  const lights: Light[] = [];
  let x = near ? -46 : -20;
  while (x < 1470) {
    const w = near ? 74 + random() * 46 : 46 + random() * 34;
    const h = near ? 62 + random() * 48 : 96 + random() * 52;
    const house = { x, w, h, roof: near ? 28 + random() * 16 : 18 + random() * 14 };
    x += w + (near ? 10 + random() * 30 : random() * 14);
    if (near && house.x + w > YOURS.x - 12 && house.x < YOURS.x + YOURS.w + 12) continue;
    houses.push(house);
    const across = near ? (w > 96 ? 3 : 2) : w > 62 ? 2 : 1;
    const size = near ? 13 : 8;
    for (let row = 0; row < (near ? 2 : 3); row++)
      for (let col = 0; col < across; col++) {
        if (random() < 0.24) continue;
        lights.push({
          x: house.x + (w * (col + 1)) / (across + 1) - size / 2,
          y: BASE - h + 10 + row * (near ? 32 : 24),
          w: size,
          h: size * 1.3,
          off: 1 + Math.floor(random() * 8.99),
        });
      }
  }
  return { houses, lights };
}

const FAR = street(41, false);
const NEAR = street(1187, true);

const outline = ({ x, w, h, roof }: House) =>
  `M${x.toFixed(1)} ${BASE + 20}V${(BASE - h).toFixed(1)}l${(w / 2).toFixed(1)} ${(-roof).toFixed(1)}l${(w / 2).toFixed(1)} ${roof.toFixed(1)}V${BASE + 20}Z`;

/** One slope of every roof, along its outer edge. */
const slopes = (houses: House[], side: "left" | "right") =>
  houses
    .map(({ x, w, h, roof }) => {
      const peak = `${(x + w / 2).toFixed(1)} ${(BASE - h - roof - 4).toFixed(1)}`;
      const eave = `${(side === "left" ? x - 2 : x + w + 2).toFixed(1)} ${(BASE - h - 3.5).toFixed(1)}`;
      return `M${eave}L${peak}`;
    })
    .join("");

const NEAR_HOUSES = [...NEAR.houses, YOURS];

function Lights({ lights, step }: { lights: Light[]; step: number }) {
  return lights.map((light, i) => (
    <rect
      key={i}
      x={light.x.toFixed(1)}
      y={light.y.toFixed(1)}
      width={light.w}
      height={light.h.toFixed(1)}
      rx={light.w * 0.3}
      className={step >= light.off ? "is-out" : ""}
      style={{ "--late": `${(i % 7) * 40}ms` } as CSSProperties}
    />
  ));
}

/** `moonlight` gets the two gradients that BedtimeSky slides under the moon. */
export default function Skyline({ step, moonlight }: { step: number; moonlight: Ref<SVGDefsElement> }) {
  return (
    <svg
      style={{ "--step": step } as CSSProperties}
      className="skyline"
      viewBox={`0 0 1440 ${BASE}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs ref={moonlight}>
        {/* Zero is right under the moon. Houses to its right catch light on
            their left slope, and the other way around. */}
        <linearGradient id="lit-left" gradientUnits="userSpaceOnUse" x1="0" x2="1000" y1="0" y2="0" data-moonlight>
          <stop stopColor="#ffe9bd" stopOpacity="0" />
          <stop offset="0.07" stopColor="#ffe9bd" stopOpacity="0.85" />
          <stop offset="1" stopColor="#cfd2ff" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id="lit-right" gradientUnits="userSpaceOnUse" x1="0" x2="-1000" y1="0" y2="0" data-moonlight>
          <stop stopColor="#ffe9bd" stopOpacity="0" />
          <stop offset="0.07" stopColor="#ffe9bd" stopOpacity="0.85" />
          <stop offset="1" stopColor="#cfd2ff" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id="haze" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#6a63c0" stopOpacity="0" />
          <stop offset="1" stopColor="#6a63c0" stopOpacity="0.8" />
        </linearGradient>
        <radialGradient id="your-window">
          <stop stopColor="#ffd98a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="skyline-far">
        <path d={FAR.houses.map(outline).join("")} />
        <path className="skyline-lit" stroke="url(#lit-left)" d={slopes(FAR.houses, "left")} />
        <path className="skyline-lit" stroke="url(#lit-right)" d={slopes(FAR.houses, "right")} />
        <Lights lights={FAR.lights} step={step} />
      </g>
      {/* Night air, so the far street sits behind the near one. */}
      <path className="skyline-haze" fill="url(#haze)" d={`M0 60H1440V${BASE}H0Z`} />
      <g className="skyline-near">
        <path d={NEAR_HOUSES.map(outline).join("")} />
        <path className="skyline-lit" stroke="url(#lit-left)" d={slopes(NEAR_HOUSES, "left")} />
        <path className="skyline-lit" stroke="url(#lit-right)" d={slopes(NEAR_HOUSES, "right")} />
        <Lights lights={NEAR.lights} step={step} />
      </g>
      <g className="skyline-yours">
        <circle cx={YOURS.x + YOURS.w / 2} cy={BASE - YOURS.h + 21} r="76" fill="url(#your-window)" />
        <rect x={YOURS.x + YOURS.w / 2 - 13} y={BASE - YOURS.h + 6} width="26" height="30" rx="7" />
        <path d={`M${YOURS.x + YOURS.w / 2} ${BASE - YOURS.h + 7}v28`} />
        <text
          x={YOURS.x + YOURS.w / 2}
          y={BASE - YOURS.h - YOURS.roof - 22}
          className={step >= 9 ? "is-on" : ""}
        >
          Yours is the last light on.
        </text>
      </g>
    </svg>
  );
}
