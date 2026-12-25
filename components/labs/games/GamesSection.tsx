"use client";

import { useEffect, useRef, ViewTransition, type RefObject } from "react";
import Link from "next/link";
import { useCoverMotion } from "@/components/home/CoverMotion";
import { labVars } from "@/components/labs/labs-meta";
import { GAMES } from "./core";
import { CoverDefs, COVERS } from "./covers";
import "@/app/games.css";

/** Let the pointer settle first, so crossing the grid doesn't set off every card. */
const HOVER_WAIT = 90;
/** Same idea for a thumb: wait until the scroll has clearly stopped on a row. */
const SCROLL_WAIT = 420;
/** Stillness between two plays. */
const REST = 1300;

/**
 * Plays one miniature at a time: the card under the mouse, else the card with
 * keyboard focus, else (on touch screens) the row in the middle of the screen,
 * taking turns across the row. Writes straight to the DOM, so a demo never
 * re-renders the page.
 */
function useDemos(grid: RefObject<HTMLUListElement | null>, still: boolean) {
  useEffect(() => {
    const root = grid.current;
    if (!root || still) return;

    const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-game]"));
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const centered = new Set<HTMLElement>();
    let hovered: HTMLElement | null = null;
    let focused: HTMLElement | null = null;
    let queue: HTMLElement[] = [];
    let timers: number[] = [];

    const later = (run: () => void, ms: number) => {
      timers.push(window.setTimeout(run, ms));
    };
    const stop = () => {
      timers.forEach(clearTimeout);
      timers = [];
      cards.forEach((card) => card.removeAttribute("data-cue"));
    };
    const play = (turn: number) => {
      const card = queue[turn % queue.length];
      const { cues, end } = COVERS[card.dataset.game!];
      timers = [];
      cues.forEach(([, at], i) => {
        const reached = cues.slice(0, i + 1).map(([name]) => name).join(" ");
        later(() => card.setAttribute("data-cue", reached), at);
      });
      later(() => card.removeAttribute("data-cue"), end);
      later(() => play(turn + 1), end + REST);
    };
    const update = () => {
      const lead = hovered ?? focused;
      const next = document.hidden
        ? []
        : lead
          ? [lead]
          : canHover.matches
            ? []
            : cards.filter((card) => centered.has(card));
      if (next.length === queue.length && next.every((card, i) => card === queue[i])) return;
      stop();
      queue = next;
      if (queue.length) later(() => play(0), lead ? HOVER_WAIT : SCROLL_WAIT);
    };

    const cardAt = (event: Event) =>
      (event.target as Element).closest<HTMLElement>("[data-game]");
    const onOver = (event: PointerEvent) => {
      if (!canHover.matches || event.pointerType === "touch") return;
      hovered = cardAt(event);
      update();
    };
    const onLeave = () => {
      hovered = null;
      update();
    };
    const onFocus = (event: FocusEvent) => {
      const card = cardAt(event);
      focused = card?.matches(":focus-visible") ? card : null;
      update();
    };
    const onBlur = () => {
      focused = null;
      update();
    };

    // A root squeezed to a line across the middle of the screen.
    const middle = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          if (isIntersecting) centered.add(target as HTMLElement);
          else centered.delete(target as HTMLElement);
        });
        update();
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    cards.forEach((card) => middle.observe(card));

    root.addEventListener("pointerover", onOver);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("focusin", onFocus);
    root.addEventListener("focusout", onBlur);
    document.addEventListener("visibilitychange", update);
    return () => {
      stop();
      middle.disconnect();
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", onBlur);
      document.removeEventListener("visibilitychange", update);
    };
  }, [grid, still]);
}

export default function GamesSection() {
  const grid = useRef<HTMLUListElement>(null);
  const { paused, reduced } = useCoverMotion();
  useDemos(grid, paused || reduced);

  // Scroll here when arriving back from a game page (/labs/sleep#games).
  useEffect(() => {
    if (window.location.hash !== "#games") return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => {
      document
        .getElementById("games")
        ?.scrollIntoView({ behavior: calm ? "instant" : "smooth", block: "start" });
    }, 60);
    return () => clearTimeout(t);
  }, []);

  return (
    <div id="games" className="brain-games">
      <CoverDefs />
      <ul ref={grid} className="brain-grid">
        {GAMES.map((game) => {
          const { theme, Art } = COVERS[game.id];
          return (
            <li key={game.id}>
              <Link href={game.route} className="brain-card" style={labVars(theme)} data-game={game.id}>
                <ViewTransition name={`game-${game.id}`} share="morph" default="none">
                  <span className="brain-tile">
                    <Art />
                  </span>
                </ViewTransition>
                <h3 className="brain-title">{game.title}</h3>
                <p className="brain-tagline">{game.tagline}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
