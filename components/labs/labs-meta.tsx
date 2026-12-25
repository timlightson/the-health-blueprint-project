import type { CSSProperties } from "react";
import { Moon, Zap, Brain, Droplet, Ear, Target, Wind, Coffee, Eye, type LucideIcon } from "lucide-react";

// ─── Single source of truth for lab identity ─────────────────────────────────
// Homepage cards and lab headers all read from here. Add a lab once, it shows
// up everywhere. Labs stand alone, PhET-style; the homepage is the catalog.

export type LabId =
  | "sleep"
  | "energy"
  | "stress"
  | "hydration"
  | "sound"
  | "focus"
  | "breath"
  | "caffeine"
  | "vision";

/**
 * One color family per lab, used everywhere that lab appears. Checked for
 * contrast: ink on tile, accent on white, and glow on deep all clear 4.5:1.
 */
export interface LabTheme {
  /** Pastel field behind the 3D object. */
  tile: string;
  /** Text on the tile. */
  ink: string;
  /** Dark stage for games and simulations. */
  deep: string;
  /** Bright color for text, lines and buttons on the dark stage. */
  glow: string;
  /** Text and controls on white. */
  accent: string;
}

export interface LabMeta {
  id: LabId;
  name: string;
  headline: string;
  description: string;
  icon: LucideIcon;
}

export const LAB_THEMES: Record<LabId, LabTheme> = {
  sleep: { tile: "#c9d0ff", ink: "#1b2152", deep: "#141a3f", glow: "#aab6ff", accent: "#4450c8" },
  energy: { tile: "#ffd68f", ink: "#4a2404", deep: "#33190a", glow: "#ffc24d", accent: "#a05200" },
  stress: { tile: "#ffc9c2", ink: "#571022", deep: "#3a0d1c", glow: "#ff8d82", accent: "#c4303f" },
  hydration: { tile: "#b9e2fb", ink: "#07325c", deep: "#06264a", glow: "#6cc4ff", accent: "#1268c4" },
  sound: { tile: "#dccfff", ink: "#2b1760", deep: "#1f1147", glow: "#b79bff", accent: "#6a3fd6" },
  focus: { tile: "#bdeccf", ink: "#063b29", deep: "#06291d", glow: "#6fe3a7", accent: "#0c7a50" },
  breath: { tile: "#b5ebe8", ink: "#07414b", deep: "#062f37", glow: "#6fe0da", accent: "#0b7482" },
  caffeine: { tile: "#f1d7ba", ink: "#4a220c", deep: "#2e170b", glow: "#f0a566", accent: "#a34a18" },
  vision: { tile: "#dbeb9f", ink: "#2b3a08", deep: "#1d2a08", glow: "#c3e05a", accent: "#4f6d09" },
};

/** Hand a lab's colors to CSS. Put on any element that wraps lab content. */
export const labVars = (id: LabId) => {
  const { tile, ink, deep, glow, accent } = LAB_THEMES[id];
  return {
    "--lab-tile": tile,
    // The tile as a surface: lit from the upper left like the object on it, and
    // a touch deeper toward the floor. Use it as a whole `background`.
    "--lab-surface": `radial-gradient(130% 120% at 16% -14%, rgb(255 255 255 / 0.46), transparent 60%), linear-gradient(180deg, transparent 55%, color-mix(in oklab, ${ink} 7%, transparent)), ${tile}`,
    "--lab-ink": ink,
    "--lab-deep": deep,
    "--lab-glow": glow,
    "--lab-accent": accent,
  } as CSSProperties;
};

export const LABS: LabMeta[] = [
  {
    id: "sleep",
    name: "Sleep",
    headline: "What short nights add up to",
    description:
      "Set a normal school night and watch what stacks up by Friday, what it does to your attention, and whether a weekend can fix it.",
    icon: Moon,
  },
  {
    id: "energy",
    name: "Energy",
    headline: "Why your energy climbs, dips and crashes",
    description:
      "Build your day and watch the curve respond. Meet the 24-hour clock behind your afternoon slump, and the three engines that fire when you sprint.",
    icon: Zap,
  },
  {
    id: "stress",
    name: "Stress",
    headline: "When pressure stops helping",
    description:
      "Do quick math while the clock shrinks. A little pressure sharpens you, too much takes your focus offline, and a break brings it back.",
    icon: Brain,
  },
  {
    id: "hydration",
    name: "Hydration",
    headline: "What losing water does to you",
    description:
      "Play a school day on one bottle of water, then drag the level down and see where mood, focus and endurance start to slip.",
    icon: Droplet,
  },
  {
    id: "sound",
    name: "Sound",
    headline: "How loud is too loud, and for how long",
    description:
      "Rebuild a tone from memory, find the top of your hearing, and see how fast a loud concert uses up a day's limit.",
    icon: Ear,
  },
  {
    id: "focus",
    name: "Focus",
    headline: "What notifications cost you",
    description:
      "Tap the dots in a quiet room, then do it again with your phone going off. Your own reaction times show the difference.",
    icon: Target,
  },
  {
    id: "breath",
    name: "Breath",
    headline: "The one body system you can steer",
    description:
      "Pick a rhythm and breathe with a pair of 3D lungs. Slow breathing makes your heart rate swing more with every breath.",
    icon: Wind,
  },
  {
    id: "caffeine",
    name: "Caffeine",
    headline: "Where your caffeine actually goes",
    description:
      "Add what you drank, drag it to when you had it, and see how much is still in you at bedtime.",
    icon: Coffee,
  },
  {
    id: "vision",
    name: "Vision",
    headline: "Why the board gets blurry",
    description:
      "Trade close-up time for daylight and watch the pattern researchers keep finding. Then find your own blind spot.",
    icon: Eye,
  },
];

export const labMeta = (id: LabId): LabMeta => LABS.find((l) => l.id === id)!;

/** Page metadata for a lab route. Each lab's layout.tsx exports this so the
 *  client page still gets a real title/description for search and sharing. */
export const labPageMetadata = (id: LabId) => {
  const m = labMeta(id);
  return {
    title: `${m.name} Blueprint · The Health Blueprint`,
    description: `${m.headline}. ${m.description}`,
  };
};

/** Which homepage filter a lab sits under. */
export const LAB_TAGS: Record<LabId, string> = {
  sleep: "Recovery",
  energy: "Fuel",
  stress: "Mind",
  hydration: "Fuel",
  sound: "Senses",
  focus: "Mind",
  breath: "Reset",
  caffeine: "Fuel",
  vision: "Senses",
};
