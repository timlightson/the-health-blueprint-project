// Shared types, metadata and helpers for the Sleep Lab game library.

export type Difficulty = "9hr" | "6hr" | "4hr";

export interface DifficultyMeta {
  id: Difficulty;
  label: string;
  hours: number;
  color: string;
  tint: string;
  border: string;
  explainer: string;
}

export const DIFFICULTIES: DifficultyMeta[] = [
  {
    id: "9hr",
    label: "9 hours of sleep",
    hours: 9,
    color: "#0D9488",
    tint: "#0D948814",
    border: "#0D948855",
    explainer: "Relaxed mode. More time, simpler patterns. Your brain running the way it should.",
  },
  {
    id: "6hr",
    label: "6 hours of sleep",
    hours: 6,
    color: "#D97706",
    tint: "#D9770614",
    border: "#D9770655",
    explainer: "The realistic teen baseline. Moderate speed, moderate difficulty.",
  },
  {
    id: "4hr",
    label: "4 hours of sleep",
    hours: 4,
    color: "#DC2626",
    tint: "#DC262614",
    border: "#DC262655",
    explainer: "Wrecked mode. Faster, harder, barely any time. What a tired brain is up against.",
  },
];

export function diffMeta(d: Difficulty): DifficultyMeta {
  return DIFFICULTIES.find((x) => x.id === d) ?? DIFFICULTIES[1];
}

export function diffLabel(d: Difficulty): string {
  return `${diffMeta(d).hours} hours of sleep`;
}

export interface GameMeta {
  id: string;
  route: string;
  title: string;
  tagline: string;
  description: string;
  researchNote: string;
}

export const GAMES: GameMeta[] = [
  {
    id: "reaction",
    route: "/labs/sleep/games/reaction",
    title: "Reaction Time",
    tagline: "How fast you react",
    description: "Tap the circle the moment it turns green.",
    researchNote:
      "Tired people react slower, and they miss more signals altogether. This is a short version of a test sleep scientists use, the Psychomotor Vigilance Task (Basner & Dinges, 2011).",
  },
  {
    id: "memory",
    route: "/labs/sleep/games/memory",
    title: "Memory Sequence",
    tagline: "Short-term memory",
    description: "Watch the colored squares light up. Tap them back in order.",
    researchNote:
      "Short sleep makes it harder to form new memories. The effect is small, but it shows up across dozens of studies (Crowley et al., 2024).",
  },
  {
    id: "focus",
    route: "/labs/sleep/games/focus",
    title: "Focus Grid",
    tagline: "Visual attention",
    description: "Find the letter that's different. As fast as you can.",
    researchNote:
      "Teens held to 5 hours a night for a week got worse at paying attention every day, and two 9-hour nights didn't fully fix it (Lo et al., 2016).",
  },
  {
    id: "pattern",
    route: "/labs/sleep/games/pattern",
    title: "Pattern Lock",
    tagline: "Motor sequence memory",
    description: "Watch the pattern. Drag through the same dots in order.",
    researchNote:
      "In one study, people got about 20% faster at a finger-tapping pattern after a night's sleep, with no extra practice. The same hours awake did nothing (Walker et al., 2002).",
  },
  {
    id: "word",
    route: "/labs/sleep/games/word",
    title: "Word Strands",
    tagline: "Daily theme puzzle",
    description: "Find the theme words. Use every letter. One puzzle a day.",
    researchNote:
      "Word puzzles lean on attention and working memory. Attention is the one short sleep hits hardest.",
  },
  {
    id: "math",
    route: "/labs/sleep/games/math",
    title: "Quick Math",
    tagline: "Processing speed",
    description: "Simple math, fast answers. Beat the timer.",
    researchNote:
      "Losing sleep slows your thinking a little and your attention a lot. Lapses in attention take the biggest hit (Lim & Dinges, 2010).",
  },
  {
    id: "stroop",
    route: "/labs/sleep/games/stroop",
    title: "Color Match",
    tagline: "Mental flexibility",
    description: "The word says one color. The text is another. Tap the color of the text, not the word.",
    researchNote:
      "Here's a surprise: losing sleep makes you slower overall, but studies mostly find the clash between word and color doesn't get worse (Gevers et al., 2015).",
  },
  {
    id: "spot",
    route: "/labs/sleep/games/spot",
    title: "Spot the Difference",
    tagline: "Visual detail scanning",
    description: "Two pictures look almost the same. Find the 5 differences before time runs out.",
    researchNote:
      "Tired people searching a picture tend to trade accuracy for speed (Horowitz et al., 2003).",
  },
];

export function gameMeta(id: string): GameMeta {
  return GAMES.find((g) => g.id === id) ?? GAMES[0];
}

export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
