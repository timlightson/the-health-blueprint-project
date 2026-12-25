import type { ComponentType, CSSProperties, ReactNode, SVGProps } from "react";
import { LAB_THEMES, type LabId } from "@/components/labs/labs-meta";

// Eight miniatures, one per game, on a 200 by 200 field. Each drawing is the
// solved game, so it explains itself while standing still. A demo is a list of
// named cues: GamesSection adds them to `data-cue` one at a time and
// app/games.css says what each cue moves. Take the attribute away at any moment
// and every piece eases back to the drawing.

export interface Cover {
  /** The lab color family the tile borrows. */
  theme: LabId;
  Art: ComponentType;
  /** Cue name and when it lands, in ms. */
  cues: [name: string, at: number][];
  /** When the demo hands back to the still drawing, in ms. */
  end: number;
}

const CREAM = "#fff8ec";
const YELLOW = "#ffd257";

const vars = (values: Record<string, string | number>) => values as CSSProperties;

function Art({ id, children }: { id: string; children: ReactNode }) {
  return (
    <svg className={`brain-art brain-${id}`} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** Filters and gradients every miniature shares. Rendered once per page. */
export function CoverDefs() {
  return (
    <svg className="brain-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="brain-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
        <linearGradient id="brain-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.07" />
        </linearGradient>
        <linearGradient id="brain-board" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#414cb8" />
          <stop offset="0.5" stopColor="#2f389a" />
          <stop offset="1" stopColor="#293187" />
        </linearGradient>
        <linearGradient id="brain-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#222978" />
          <stop offset="1" stopColor="#3f4ab8" />
        </linearGradient>
        <linearGradient id="brain-bezel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#146a4b" />
          <stop offset="1" stopColor="#0a4531" />
        </linearGradient>
        <radialGradient id="brain-dome" cx="0.36" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.16" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/** Where the pieces block the light. Falls down and to the right, like the labs. */
function Cast({ ink, children }: { ink: string; children: ReactNode }) {
  return (
    <g className="brain-cast" fill={ink} stroke="none" filter="url(#brain-soft)">
      {children}
    </g>
  );
}

/** The player's fingertip. Only there during a demo. */
function Touch() {
  return (
    <g className="brain-touch">
      <g className="brain-tip">
        <circle cx="2" cy="4" r="13" fill="#000" opacity="0.2" />
        <circle r="13" fill="#fff" />
        <circle r="11.6" fill="none" stroke="#12212b" strokeOpacity="0.2" strokeWidth="2.2" />
      </g>
    </g>
  );
}

interface Skin {
  face: string;
  side: string;
}

interface KeyProps {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  off: Skin;
  /** The look when picked. It fades in over the resting look. */
  on?: Skin;
  depth?: number;
  className?: string;
  style?: CSSProperties;
  label?: string;
  size?: number;
  ink?: string;
}

/** A keycap: a side you can see, a face that sinks when pressed. */
function Key({ x, y, w, h, r, off, on, depth = 5, className = "", style, label, size = 22, ink }: KeyProps) {
  const box = { x, width: w, height: h, rx: r };
  const cap = (skin: Skin, color?: string) => (
    <>
      <rect {...box} y={y} fill={skin.face} />
      <rect {...box} y={y} fill="url(#brain-sheen)" />
      {label && (
        <Glyph x={x + w / 2} y={y + h / 2} size={size} fill={color}>
          {label}
        </Glyph>
      )}
    </>
  );
  return (
    <g className={`brain-key ${className}`} style={style}>
      <rect {...box} y={y + depth} fill={off.side} />
      {on && <rect {...box} y={y + depth} fill={on.side} className="brain-on" />}
      <g className="brain-cap">
        {cap(off, ink)}
        {on && <g className="brain-on">{cap(on, "#fff")}</g>}
      </g>
    </g>
  );
}

/** Text centered on a point by its capitals, which reads truer than its box. */
function Glyph({ x, y, size, children, ...rest }: { x: number; y: number; size: number; children: string } & SVGProps<SVGTextElement>) {
  return (
    <text className="brain-glyph" x={x} y={y + size * 0.355} fontSize={size} textAnchor="middle" {...rest}>
      {children}
    </text>
  );
}

/** A letter or number with thickness. */
function Block({ side, depth = 5, ...glyph }: { side: string; depth?: number; x: number; y: number; size: number; children: string; fill: string; className?: string }) {
  const { className, y, ...rest } = glyph;
  return (
    <g className={className}>
      {[1, 0.66, 0.33].map((step) => (
        <Glyph key={step} {...rest} y={y + depth * step} fill={side} />
      ))}
      <Glyph {...rest} y={y} />
    </g>
  );
}

// ─── Reaction Time ───────────────────────────────────────────────────────────

function ReactionArt() {
  const { ink } = LAB_THEMES.energy;
  return (
    <Art id="reaction">
      <circle className="brain-wave" cx="100" cy="97" r="66" fill="none" stroke="#0a6a45" strokeWidth="4" />
      <circle className="brain-ring brain-is-near" cx="100" cy="97" r="70" fill="none" stroke="#0a6a45" strokeWidth="4" strokeOpacity="0.55" />
      <circle className="brain-ring brain-is-far" cx="100" cy="97" r="84" fill="none" stroke="#0a6a45" strokeWidth="4" strokeOpacity="0.24" />
      <Cast ink={ink}>
        <circle cx="107" cy="110" r="56" opacity="0.3" />
      </Cast>
      <circle cx="100" cy="104" r="56" fill="#052a1d" />
      <circle cx="100" cy="97" r="56" fill="url(#brain-bezel)" />
      <circle cx="100" cy="98" r="45" fill="#052a1d" />
      <g className="brain-dome">
        <circle cx="100" cy="96" r="42" fill="#ddd6c8" />
        <circle className="brain-lit" cx="100" cy="96" r="42" fill="#1cc47d" />
        <circle cx="100" cy="96" r="42" fill="url(#brain-dome)" />
        <ellipse cx="84" cy="76" rx="13" ry="7" transform="rotate(-38 84 76)" fill="#fff" opacity="0.6" />
      </g>
      <Touch />
    </Art>
  );
}

// ─── Memory Sequence ─────────────────────────────────────────────────────────

const MEMORY_ORDER = [0, 4, 5];

function MemoryArt() {
  const { ink } = LAB_THEMES.sleep;
  return (
    <Art id="memory">
      <Cast ink={ink}>
        <rect x="42" y="44" width="134" height="134" rx="30" opacity="0.34" />
      </Cast>
      <rect x="32" y="35" width="136" height="136" rx="31" fill="#161b4d" />
      <rect x="32" y="27" width="136" height="136" rx="31" fill="url(#brain-board)" />
      {Array.from({ length: 9 }, (_, i) => {
        const turn = MEMORY_ORDER.indexOf(i);
        return (
          <Key
            key={i}
            x={42 + (i % 3) * 41}
            y={35 + Math.floor(i / 3) * 41}
            w={34}
            h={34}
            r={11}
            off={{ face: "#6672e0", side: "#1c2264" }}
            on={turn < 0 ? undefined : { face: YELLOW, side: "#a86a08" }}
            className={turn < 0 ? "" : `brain-is-turn-${turn + 1}`}
          />
        );
      })}
      <Touch />
    </Art>
  );
}

// ─── Focus Grid ──────────────────────────────────────────────────────────────

const ODD_ONE = 9;

function Letter({ x, y, tail, face, side }: { x: number; y: number; tail?: boolean; face: string; side: string }) {
  const shape = (
    <>
      <ellipse cx={x} cy={y} rx="9.8" ry="11.6" fill="none" />
      {tail && <path d={`M${x + 3.4} ${y + 5} L${x + 10.8} ${y + 13}`} />}
    </>
  );
  return (
    <g strokeWidth="5.4" strokeLinecap="round" fill="none">
      <g stroke={side} transform="translate(0 2.8)">{shape}</g>
      <g stroke={face}>{shape}</g>
    </g>
  );
}

function FocusArt() {
  const { ink } = LAB_THEMES.focus;
  const at = (i: number) => ({ x: 42 + (i % 4) * 38.5, y: 40 + Math.floor(i / 4) * 38.5 });
  const odd = at(ODD_ONE);
  return (
    <Art id="focus">
      <Cast ink={ink}>
        <circle cx={odd.x + 5} cy={odd.y + 9} r="20.5" opacity="0.3" className="brain-found" />
      </Cast>
      {Array.from({ length: 16 }, (_, i) =>
        i === ODD_ONE ? (
          <Letter key={i} {...odd} tail face="#0b6b49" side="#063b29" />
        ) : (
          <g key={i} className={i < ODD_ONE ? "brain-seen" : undefined} style={vars({ "--i": i })}>
            <Letter {...at(i)} face="#0b6b49" side="#063b29" />
          </g>
        ),
      )}
      <g className="brain-found">
        <circle cx={odd.x} cy={odd.y + 4} r="20.5" fill="#7d2608" />
        <circle cx={odd.x} cy={odd.y} r="20.5" fill={CREAM} />
        <circle cx={odd.x} cy={odd.y} r="20.5" fill="url(#brain-sheen)" />
        <g transform={`translate(-1 -1.6)`}>
          <Letter {...odd} tail face="#cb3d17" side="#8f2a0c" />
        </g>
      </g>
      <Touch />
    </Art>
  );
}

// ─── Pattern Lock ────────────────────────────────────────────────────────────

const Z_PATH = [0, 1, 2, 4, 6, 7, 8];

function PatternArt() {
  const { ink } = LAB_THEMES.stress;
  const at = (i: number) => ({ cx: 50 + (i % 3) * 50, cy: 47 + Math.floor(i / 3) * 50 });
  const line = Z_PATH.map((i) => `${at(i).cx} ${at(i).cy}`).join(" L");
  return (
    <Art id="pattern">
      <Cast ink={ink}>
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={at(i).cx + 4} cy={at(i).cy + 7} r="10" opacity="0.28" />
        ))}
      </Cast>
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <circle {...at(i)} cy={at(i).cy + 3.5} r="9.5" fill="#4d0d1f" />
          <circle {...at(i)} r="9.5" fill="#8a1f3b" />
        </g>
      ))}
      <g className="brain-trace" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path pathLength="683" d={`M${line}`} transform="translate(0 4)" stroke="#7a0f2b" strokeWidth="13" />
        <path pathLength="683" d={`M${line}`} stroke="#b01b41" strokeWidth="13" />
      </g>
      {Z_PATH.map((i, step) => (
        <g key={i} className={`brain-stop brain-is-stop-${step + 1}`}>
          <circle {...at(i)} cy={at(i).cy + 4} r="15" fill="#7a0f2b" />
          <circle {...at(i)} r="15" fill="#b01b41" />
          <circle {...at(i)} r="15" fill="url(#brain-dome)" />
          <circle {...at(i)} r="5.5" fill={CREAM} />
        </g>
      ))}
      <Touch />
    </Art>
  );
}

// ─── Word Strands ────────────────────────────────────────────────────────────

const LETTERS = "DRULEAKTM".split("");
const DREAM = [0, 1, 4, 5, 8];

function WordArt() {
  const { ink } = LAB_THEMES.hydration;
  const left = (i: number) => 30 + (i % 3) * 49;
  const top = (i: number) => 24 + Math.floor(i / 3) * 49;
  const path = DREAM.map((i) => `${left(i) + 20} ${top(i) + 20}`).join(" L");
  return (
    <Art id="word">
      <Cast ink={ink}>
        {LETTERS.map((_, i) => (
          <rect key={i} x={left(i) + 5} y={top(i) + 10} width="40" height="40" rx="13" opacity="0.26" />
        ))}
      </Cast>
      <g className="brain-trace" fill="none" strokeWidth="22" strokeLinejoin="round">
        <path pathLength="400" d={`M${path}`} transform="translate(0 5)" stroke="#0a3676" />
        <path pathLength="400" d={`M${path}`} stroke="#155bbb" />
      </g>
      {LETTERS.map((letter, i) => {
        const step = DREAM.indexOf(i);
        return (
          <Key
            key={letter}
            x={left(i)}
            y={top(i)}
            w={40}
            h={40}
            r={13}
            label={letter}
            size={25}
            ink={ink}
            off={{ face: CREAM, side: "#23608d" }}
            on={step < 0 ? undefined : { face: "#155bbb", side: "#0a3676" }}
            className={step < 0 ? "" : `brain-is-link brain-is-link-${step + 1}`}
          />
        );
      })}
      <Touch />
    </Art>
  );
}

// ─── Quick Math ──────────────────────────────────────────────────────────────

function MathArt() {
  const { ink } = LAB_THEMES.focus;
  const keys = [54, 63, 49, 56];
  return (
    <Art id="math">
      <Cast ink={ink}>
        {keys.map((n, i) => (
          <rect key={n} x={35 + (i % 2) * 70} y={104 + Math.floor(i / 2) * 44} width="63" height="36" rx="12" opacity="0.26" />
        ))}
      </Cast>
      <g className="brain-ask">
        <Block x={57} y={56} size={66} fill="#0b5f41" side="#052f20">8</Block>
        <Block x={101} y={59} size={46} fill="#0b5f41" side="#052f20" depth={4}>×</Block>
        <Block x={144} y={56} size={66} fill="#0b5f41" side="#052f20">7</Block>
      </g>
      {keys.map((n, i) => (
        <Key
          key={n}
          x={30 + (i % 2) * 72}
          y={94 + Math.floor(i / 2) * 44}
          w={66}
          h={36}
          r={12}
          label={String(n)}
          size={25}
          ink={ink}
          off={{ face: CREAM, side: "#266b4c" }}
          on={n === 56 ? { face: "#0a7049", side: "#05402a" } : undefined}
          className={n === 56 ? "brain-is-answer" : ""}
        />
      ))}
      <Touch />
    </Art>
  );
}

// ─── Color Match ─────────────────────────────────────────────────────────────

function StroopArt() {
  const { ink } = LAB_THEMES.energy;
  const swatches = [
    { x: 48, name: "red", face: "#b82420", side: "#7a1410" },
    { x: 100, name: "blue", face: "#1f4fd6", side: "#122f8a" },
    { x: 152, name: "green", face: "#0a6d44", side: "#064029" },
  ];
  return (
    <Art id="stroop">
      <Block x={100} y={69} size={74} depth={6} fill="#1f4fd6" side="#122f8a">RED</Block>
      <Cast ink={ink}>
        {swatches.map(({ x, name }) => (
          <circle key={name} cx={x + 5} cy="149" r="19" opacity="0.28" />
        ))}
      </Cast>
      <circle className="brain-choice" cx="100" cy="140" r="28" fill="none" stroke={ink} strokeWidth="5" />
      {swatches.map(({ x, name, face, side }) => (
        <Key key={name} x={x - 19} y={118} w={38} h={38} r={19} off={{ face, side }} className={`brain-is-${name}`} />
      ))}
      <Touch />
    </Art>
  );
}

// ─── Spot the Difference ─────────────────────────────────────────────────────

function Night({ x, awake }: { x: number; awake?: boolean }) {
  return (
    <g transform={`translate(${x} 39) scale(1.12)`}>
      <rect y="6" width="68" height="100" rx="17" fill="#141a47" />
      <rect width="68" height="100" rx="17" fill="url(#brain-night)" />
      <path d="M0 80 H68 V83 A17 17 0 0 1 51 100 H17 A17 17 0 0 1 0 83Z" fill="#7c88ec" />
      <circle className="brain-moon" cx="49" cy="21" r="9" fill={YELLOW} />
      <path className="brain-star" d="M18 13 L22.5 20 L18 27 L13.5 20Z" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <g className="brain-house">
        <rect x="15" y="53" width="38" height="33" rx="4" fill="#ccd2ff" />
        <path d="M34 35 L56 55 H12Z" fill="#f2705f" stroke="#f2705f" strokeWidth="6" strokeLinejoin="round" />
        <rect x="26" y="61" width="16" height="17" rx="4" fill={awake ? "#ffbf2e" : "#1b2152"} />
      </g>
    </g>
  );
}

function SpotArt() {
  const { ink } = LAB_THEMES.sleep;
  return (
    <Art id="spot">
      <Cast ink={ink}>
        <rect x="29" y="54" width="72" height="106" rx="19" opacity="0.32" />
        <rect x="112" y="54" width="72" height="106" rx="19" opacity="0.32" />
      </Cast>
      <Night x={20} />
      <Night x={103} awake />
      <g className="brain-circle" fill="none" strokeLinecap="round" transform="rotate(-70 141 117)">
        <circle cx="141" cy="117" r="23" pathLength="100" stroke="#fff" strokeWidth="9" />
        <circle cx="141" cy="117" r="23" pathLength="100" stroke="#d92f2f" strokeWidth="5.5" />
      </g>
      <Touch />
    </Art>
  );
}

// ─── The set ─────────────────────────────────────────────────────────────────
// Tiles are placed so no two cards that touch share a color, in two columns or
// in four.

export const COVERS: Record<string, Cover> = {
  reaction: {
    theme: "energy",
    Art: ReactionArt,
    cues: [["wait", 0], ["go", 980], ["press", 1210], ["lift", 1340]],
    end: 2050,
  },
  memory: {
    theme: "sleep",
    Art: MemoryArt,
    cues: [
      ["clear", 0], ["show-1", 220], ["show-2", 470], ["show-3", 720], ["ready", 970],
      ["tap-1", 1190], ["tap-2", 1460], ["tap-3", 1730], ["done", 1900],
    ],
    end: 2300,
  },
  focus: {
    theme: "focus",
    Art: FocusArt,
    cues: [["hide", 0], ["scan", 320], ["reach", 700], ["press", 960], ["found", 1070]],
    end: 1900,
  },
  pattern: {
    theme: "stress",
    Art: PatternArt,
    cues: [["clear", 0], ["press", 260], ["top", 360], ["cross", 740], ["bottom", 1220], ["done", 1600]],
    end: 2050,
  },
  word: {
    theme: "hydration",
    Art: WordArt,
    cues: [
      ["clear", 0], ["press", 280], ["link-1", 320], ["link-2", 500], ["link-3", 720],
      ["link-4", 940], ["link-5", 1160], ["done", 1400],
    ],
    end: 2050,
  },
  math: {
    theme: "focus",
    Art: MathArt,
    cues: [["clear", 0], ["ask", 200], ["look", 420], ["reach", 760], ["press", 1060], ["lift", 1180]],
    end: 1900,
  },
  stroop: {
    theme: "energy",
    Art: StroopArt,
    cues: [["clear", 0], ["tempt", 160], ["switch", 760], ["press", 1120], ["lift", 1240]],
    end: 2000,
  },
  spot: {
    theme: "sleep",
    Art: SpotArt,
    cues: [
      ["clear", 0], ["moons", 240], ["stars", 520], ["houses", 800], ["reach", 1000],
      ["press", 1300], ["lift", 1410],
    ],
    end: 2250,
  },
};
