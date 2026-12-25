"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import GameShell, { type GameApi } from "@/components/labs/games/GameShell";
import { type Difficulty, randInt } from "@/components/labs/games/core";
import { playSound } from "@/lib/sleep-sound";

const ROUNDS = 3;
const VB = 280;
const DOTS = Array.from({ length: 9 }, (_, i) => ({
  i,
  x: 46 + (i % 3) * 94,
  y: 46 + Math.floor(i / 3) * 94,
}));

const CFG: Record<Difficulty, { len: number; speed: number }> = {
  "9hr": { len: 4, speed: 640 },
  "6hr": { len: 6, speed: 470 },
  "4hr": { len: 8, speed: 300 },
};

/** The dot a straight line between two others would run over, if there is one. */
const between = (a: number, b: number) => {
  const x = (a % 3) + (b % 3);
  const y = Math.floor(a / 3) + Math.floor(b / 3);
  return x % 2 || y % 2 ? -1 : (y / 2) * 3 + x / 2;
};

/** Random, but every move can be drawn straight without hitting a wrong dot. */
function newPattern(length: number): number[] {
  const path = [randInt(0, 8)];
  while (path.length < length) {
    const from = path[path.length - 1];
    const open = DOTS.map((d) => d.i).filter((i) => {
      if (path.includes(i)) return false;
      const over = between(from, i);
      return over < 0 || path.includes(over);
    });
    if (!open.length) return newPattern(length);
    path.push(open[randInt(0, open.length - 1)]);
  }
  return path;
}

function eq(a: number[], b: number[]) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function PatternGame({ difficulty, finish }: GameApi) {
  const cfg = CFG[difficulty];
  const [phase, setPhase] = useState<"idle" | "demo" | "input" | "feedback">("idle");
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [pattern, setPattern] = useState<number[]>([]);
  const [demoStep, setDemoStep] = useState(0);
  const [path, setPath] = useState<number[]>([]);
  const [ok, setOk] = useState(false);
  const dragging = useRef(false);
  const pathRef = useRef<number[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const reach = useRef<SVGLineElement>(null);
  const last = useRef({ x: 0, y: 0 });

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => () => clearTimers(), []);

  const runDemo = useCallback(
    (pat: number[]) => {
      clearTimers();
      setPhase("demo");
      setDemoStep(0);
      pathRef.current = [];
      setPath([]);
      pat.forEach((_, k) => {
        timers.current.push(
          setTimeout(() => {
            setDemoStep(k + 1);
            playSound("tick");
          }, k * cfg.speed + 400),
        );
      });
      timers.current.push(setTimeout(() => setPhase("input"), pat.length * cfg.speed + 700));
    },
    [cfg.speed],
  );

  const startRound = useCallback(() => {
    const pat = newPattern(cfg.len);
    setPattern(pat);
    runDemo(pat);
  }, [cfg.len, runDemo]);

  const pointAt = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * VB, y: ((e.clientY - r.top) / r.height) * VB };
  };

  const addDot = (i: number) => {
    // Extra dots after the last one are ignored, so overshooting costs nothing.
    if (i < 0 || pathRef.current.includes(i) || pathRef.current.length >= cfg.len) return;
    pathRef.current = [...pathRef.current, i];
    setPath(pathRef.current);
    playSound("tick");
  };

  /** Check every step since the last event, so a fast swipe can't skip a dot. */
  const sweepTo = (to: { x: number; y: number }) => {
    const from = last.current;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8));
    for (let k = 1; k <= steps; k++) {
      const x = from.x + ((to.x - from.x) * k) / steps;
      const y = from.y + ((to.y - from.y) * k) / steps;
      addDot(DOTS.findIndex((d) => (d.x - x) ** 2 + (d.y - y) ** 2 < 30 * 30));
    }
    last.current = to;
  };

  /** A loose end that follows your finger from the last dot. */
  const stretch = (to: { x: number; y: number } | null) => {
    const line = reach.current;
    const end = DOTS[pathRef.current[pathRef.current.length - 1]];
    if (!line) return;
    const show = to && end && pathRef.current.length < cfg.len;
    line.style.opacity = show ? "0.4" : "0";
    if (!show) return;
    line.setAttribute("x1", String(end.x));
    line.setAttribute("y1", String(end.y));
    line.setAttribute("x2", String(to.x));
    line.setAttribute("y2", String(to.y));
  };

  const onDown = (e: React.PointerEvent) => {
    if (phase !== "input" || e.button !== 0) return;
    // Keep following the finger, even off the edge of the grid.
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    dragging.current = true;
    last.current = pointAt(e);
    sweepTo(last.current);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragging.current || phase !== "input") return;
    const to = pointAt(e);
    sweepTo(to);
    stretch(to);
  };
  // Letting go early is not a wrong answer. The line waits for you.
  const onUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    stretch(null);
    check();
  };
  const startOver = () => {
    pathRef.current = [];
    setPath([]);
  };

  const check = () => {
    if (phase !== "input" || pathRef.current.length < cfg.len) return;
    const correct = eq(pathRef.current, pattern);
    setOk(correct);
    setPhase("feedback");
    playSound(correct ? "ding" : "fail");
    const nextScore = score + (correct ? 1 : 0);
    const nextRound = round + 1;
    timers.current.push(
      setTimeout(() => {
        if (nextRound >= ROUNDS) {
          finish({
            headline: `${nextScore}/${ROUNDS} patterns`,
            sub: `${cfg.len}-dot patterns.`,
            tone: nextScore === ROUNDS ? "good" : nextScore >= 2 ? "mid" : "bad",
          });
        } else {
          setScore(nextScore);
          setRound(nextRound);
          startRound();
        }
      }, 1100),
    );
  };

  const shown =
    phase === "demo" ? pattern.slice(0, demoStep) : phase === "input" || phase === "feedback" ? path : [];
  const lineCol = phase === "feedback" ? (ok ? "#0D9488" : "#DC2626") : phase === "demo" ? "#D97706" : "#0D9488";
  const linePts = shown.map((i) => `${DOTS[i].x},${DOTS[i].y}`).join(" ");

  return (
    <div className="game-board">
      <p className="text-sm text-center mb-4" style={{ color: "var(--ink-soft)" }} aria-live="polite">
        {phase === "idle" && `Watch the ${cfg.len}-dot pattern, then drag through the same dots. Three rounds.`}
        {phase === "demo" && `Round ${round + 1} of ${ROUNDS}. Watch the pattern.`}
        {phase === "input" && (path.length === 0
          ? `Round ${round + 1} of ${ROUNDS}. Drag through it.`
          : `${path.length} of ${cfg.len} dots. Let go whenever, then keep going.`)}
        {phase === "feedback" && (ok ? "Got it." : "Not quite.")}
      </p>

      <div className="mx-auto mb-4" style={{ maxWidth: "280px" }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VB} ${VB}`}
          width="100%"
          className="pattern-grid"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <line ref={reach} stroke={lineCol} strokeWidth="6" strokeLinecap="round" style={{ opacity: 0 }} />
          {shown.length > 1 && (
            <polyline
              points={linePts}
              fill="none"
              stroke={lineCol}
              strokeWidth="6"
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity="0.85"
            />
          )}
          {DOTS.map((d) => {
            const on = shown.includes(d.i);
            return (
              <g
                key={d.i}
                role="button"
                tabIndex={phase === "input" ? 0 : -1}
                aria-label={`Row ${Math.floor(d.i / 3) + 1}, dot ${(d.i % 3) + 1}`}
                aria-pressed={on}
                aria-disabled={phase !== "input"}
                onKeyDown={(e) => {
                  if (phase !== "input" || (e.key !== "Enter" && e.key !== " ")) return;
                  e.preventDefault();
                  addDot(d.i);
                  check();
                }}
              >
                <circle cx={d.x} cy={d.y} r="26" fill="transparent" />
                <circle
                  cx={d.x}
                  cy={d.y}
                  r={on ? 16 : 11}
                  fill={on ? lineCol : "var(--hairline)"}
                  style={{ transition: "r 0.12s ease, fill 0.12s ease" }}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {phase === "idle" && (
        <button
          onClick={startRound}
          className="button button-ink w-full"
          style={{ backgroundColor: "var(--lab-ink)", color: "#fff", padding: "13px", minHeight: "44px" }}
        >
          Start
        </button>
      )}
      {phase === "input" && (
        <div className="pattern-help">
          <button type="button" onClick={() => runDemo(pattern)} className="button button-tint">
            Watch again
          </button>
          <button type="button" onClick={startOver} className="button button-tint" disabled={path.length === 0}>
            Start over
          </button>
        </div>
      )}
    </div>
  );
}

export default function PatternPage() {
  return (
    <GameShell id="pattern">
      {(api) => <PatternGame {...api} />}
    </GameShell>
  );
}
