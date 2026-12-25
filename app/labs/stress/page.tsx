"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Delete, Play, RotateCcw } from "lucide-react";
import { Facts, LabBanner, LabBody, LabShell, Panel, Science, Stage } from "@/components/labs/kit";
import LabObject from "@/components/three/LabObject";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

// ─── Rounds: pressure climbs, then a breather, then one more at Focus speed ──
// Round 5 repeats round 2's clock, so those two are the fair comparison. The
// jump from round 4 to 5 is mostly the easier clock, not the breathing.
const ROUNDS = [
  { label: "Warm-up", ms: 5500, pressure: 0.15 },
  { label: "Focus", ms: 3200, pressure: 0.4 },
  { label: "Crunch", ms: 2000, pressure: 0.68 },
  { label: "Overload", ms: 1200, pressure: 1 },
  { label: "Recovery", ms: 3200, pressure: 0.4 },
] as const;
const PER_ROUND = 6;
const BREATHE_SEC = 15;

function makeProblem() {
  const kind = Math.random();
  let a: number, b: number, ans: number, text: string;
  if (kind < 0.4) { a = 6 + Math.floor(Math.random() * 18); b = 7 + Math.floor(Math.random() * 18); ans = a + b; text = `${a} + ${b}`; }
  else if (kind < 0.7) { a = 12 + Math.floor(Math.random() * 18); b = 3 + Math.floor(Math.random() * 11); ans = a - b; text = `${a} − ${b}`; }
  else { a = 3 + Math.floor(Math.random() * 9); b = 3 + Math.floor(Math.random() * 9); ans = a * b; text = `${a} × ${b}`; }
  const opts = new Set<number>([ans]);
  while (opts.size < 3) opts.add(ans + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 6)));
  return { text, ans, opts: [...opts].sort(() => Math.random() - 0.5) };
}

// ─── The Pressure Chamber ─────────────────────────────────────────────────────
type Phase = "intro" | "playing" | "between" | "breathe" | "done";

function PressureChamber() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [round, setRound] = useState(0);
  const [problem, setProblem] = useState(makeProblem());
  const [scores, setScores] = useState<number[]>([]);
  const [breatheLeft, setBreatheLeft] = useState(BREATHE_SEC);
  const stage = useRef<HTMLDivElement>(null);
  const [barKey, setBarKey] = useState(0);

  const qNo = useRef(0);
  const pts = useRef<number[]>([]);
  const qStart = useRef(0);
  const timer = useRef<number | null>(null);
  const reduced = useReducedMotion();

  /** A wrong or late answer jolts the board. Interruptible, and nothing remounts. */
  const jolt = useCallback(() => {
    if (reduced) return;
    stage.current?.animate(
      [{ transform: "none" }, { transform: "translateX(-8px)" }, { transform: "translateX(7px)" }, { transform: "none" }],
      { duration: 220, easing: "ease-out" },
    );
  }, [reduced]);

  const clearT = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  useEffect(() => clearT, []);

  const finishRound = useCallback((r: number) => {
    clearT();
    const score = Math.round(pts.current.reduce((a, b) => a + b, 0) / PER_ROUND);
    setScores((s) => [...s, score]);
    if (r === ROUNDS.length - 1) { setPhase("done"); return; }
    if (r === 3) {
      // overload done → guided breather, then the recovery round
      setPhase("breathe");
      setBreatheLeft(BREATHE_SEC);
      return;
    }
    setPhase("between");
    timer.current = window.setTimeout(() => beginRound(r + 1), 1300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nextProblem = useCallback((r: number) => {
    if (qNo.current >= PER_ROUND) { finishRound(r); return; }
    qNo.current += 1;
    setProblem(makeProblem());
    setBarKey((k) => k + 1);
    qStart.current = performance.now();
    clearT();
    timer.current = window.setTimeout(() => { pts.current.push(0); jolt(); nextProblem(r); }, ROUNDS[r].ms);
  }, [finishRound, jolt]);

  const beginRound = useCallback((r: number) => {
    qNo.current = 0;
    pts.current = [];
    setRound(r);
    setPhase("playing");
    nextProblem(r);
  }, [nextProblem]);

  // breathe countdown
  useEffect(() => {
    if (phase !== "breathe") return;
    if (breatheLeft <= 0) { beginRound(4); return; }
    const t = window.setTimeout(() => setBreatheLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, breatheLeft, beginRound]);

  const answer = (v: number) => {
    if (phase !== "playing") return;
    clearT();
    const limit = ROUNDS[round].ms;
    const left = Math.max(0, 1 - (performance.now() - qStart.current) / limit);
    if (v === problem.ans) pts.current.push(Math.round(55 + 45 * left));
    else { pts.current.push(0); jolt(); }
    nextProblem(round);
  };

  const start = () => { setScores([]); beginRound(0); };
  const reset = () => { clearT(); setPhase("intro"); setScores([]); setRound(0); };

  const pressure = phase === "playing" ? ROUNDS[round].pressure : phase === "breathe" ? 0.12 : phase === "done" ? 0.2 : 0.15;
  const peak = scores.length ? scores.indexOf(Math.max(...scores.slice(0, 4))) : -1;

  const x = (i: number) => 44 + i * 98;
  const y = (score: number) => 168 - (score / 100) * 122;

  return (
    <Stage className="chamber">
      <div ref={stage}>
        {phase === "intro" && (
          <div className="stage-center">
            <h2>Try the pressure chamber.</h2>
            <p>
              Quick math, five rounds, and the clock keeps shrinking. A little pressure will sharpen you. Then it won&apos;t.
              After the worst round you get 15 seconds to breathe, then a round at an easier speed again.
            </p>
            <button type="button" className="button button-glow" onClick={start}>
              <Play size={17} fill="currentColor" aria-hidden="true" /> Enter the chamber
            </button>
          </div>
        )}

        {phase === "playing" && (
          <div className="chamber-play">
            <div className="hud">
              <span>Round {round + 1} of 5: {ROUNDS[round].label}</span>
              <span className="tabular-nums">{qNo.current} of {PER_ROUND}</span>
            </div>
            <div className="chamber-clock" aria-hidden="true">
              <i key={barKey} style={{ animationDuration: `${ROUNDS[round].ms}ms` }} />
            </div>
            <div className="chamber-ask">
              <div className="chamber-knot"><LabObject id="stress" value={pressure} zoom={1.1} /></div>
              <strong className="round tabular-nums">{problem.text}</strong>
            </div>
            <div className="chamber-answers">
              {problem.opts.map((option) => (
                <button key={option} type="button" onClick={() => answer(option)}>{option}</button>
              ))}
            </div>
          </div>
        )}

        {phase === "between" && (
          <div className="stage-center">
            <strong className="figure round">{scores[scores.length - 1]}</strong>
            <p>out of 100. The next clock is faster.</p>
          </div>
        )}

        {phase === "breathe" && (
          <div className="stage-center">
            <div className="chamber-knot"><LabObject id="stress" value={breatheLeft / BREATHE_SEC * 0.7} zoom={1.1} /></div>
            <strong className="figure round">{breatheLeft}</strong>
            <p>Slow breath in, longer breath out. Watch the knot let go.</p>
          </div>
        )}

        {phase === "done" && scores.length === 5 && (
          <div className="stage-center">
            <h2>Your pressure curve</h2>
            <svg className="chamber-curve" viewBox="0 0 480 206" role="img" aria-label={ROUNDS.map((r, i) => `${r.label} ${scores[i]}`).join(", ")}>
              <polyline points={scores.map((score, i) => `${x(i)},${y(score)}`).join(" ")} pathLength={1} />
              {scores.map((score, i) => (
                <g key={i} className={i === peak ? "is-peak" : i === 4 ? "is-back" : ""}>
                  <circle cx={x(i)} cy={y(score)} r="7" />
                  <text x={x(i)} y={y(score) - 16}>{score}</text>
                  <text x={x(i)} y="198" className="is-label">{ROUNDS[i].label}</text>
                </g>
              ))}
            </svg>
            <p>
              Your best round was {ROUNDS[peak]?.label.toLowerCase()}, then the clock beat your brain.{" "}
              Round 5 ran on the same clock as round 2, so compare those: {scores[1]} before the crunch, {scores[4]} after your break.
            </p>
            <button type="button" className="button button-glow" onClick={reset}>
              <RotateCcw size={17} aria-hidden="true" /> Run it back
            </button>
          </div>
        )}
      </div>
    </Stage>
  );
}

// ─── The Load Test — digit span while the world pokes you ────────────────────
const DIGITS = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");

function LoadTest() {
  const [stage, setStage] = useState<0 | 1>(0); // 0: 5 digits, 1: 7 digits
  const [phase, setPhase] = useState<"idle" | "show" | "distract" | "recall" | "result">("idle");
  const [digits, setDigits] = useState("");
  const [entry, setEntry] = useState("");
  const [dot, setDot] = useState<{ x: number; y: number } | null>(null);
  const [taps, setTaps] = useState(0);
  const [results, setResults] = useState<{ ok: boolean; digits: string; entry: string }[]>([]);
  const timer = useRef<number | null>(null);
  const clearT = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  useEffect(() => clearT, []);

  const len = stage === 0 ? 5 : 7;

  const begin = (s: 0 | 1) => {
    clearT();
    setStage(s);
    const d = DIGITS(s === 0 ? 5 : 7);
    setDigits(d); setEntry(""); setTaps(0);
    setPhase("show");
    timer.current = window.setTimeout(() => { setPhase("distract"); spawnDot(s, 0); }, 2600);
  };

  const spawnDot = (s: 0 | 1, n: number) => {
    if (n >= 4) { setDot(null); setPhase("recall"); return; }
    setDot({ x: 12 + Math.random() * 76, y: 15 + Math.random() * 60 });
    timer.current = window.setTimeout(() => spawnDot(s, n + 1), s === 0 ? 1100 : 700);
  };

  const hitDot = () => { setTaps((t) => t + 1); setDot(null); };

  const submit = () => {
    const ok = entry === digits;
    setResults((r) => [...r, { ok, digits, entry }]);
    setPhase("result");
  };

  const latest = results[results.length - 1];

  return (
    <Panel
      title="The load test"
      note="Hold numbers in your head while something keeps poking you. Both jobs use the same working memory, so watch what happens when the load goes up."
    >
      <div className="load-board">
        {phase === "idle" && (
          <>
            <p>Memorize the digits, tap the dots that pop up, then type the digits back.</p>
            <button type="button" className="button button-ink" onClick={() => begin(0)}>
              <Play size={17} fill="currentColor" aria-hidden="true" /> Start with five digits
            </button>
          </>
        )}
        {phase === "show" && <strong className="load-digits round">{digits}</strong>}
        {phase === "distract" && (
          <>
            <p className="load-hint">Hold the digits. Tap the dots. {taps} of 4</p>
            {dot && (
              <button type="button" className="load-dot" onPointerDown={hitDot} aria-label="Tap the dot" style={{ left: `${dot.x}%`, top: `${dot.y}%` }} />
            )}
          </>
        )}
        {phase === "recall" && (
          <>
            <strong className={`load-digits round ${entry ? "" : "is-empty"}`}>{entry.padEnd(len, "·")}</strong>
            <div className="load-pad">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
                <button key={n} type="button" onClick={() => entry.length < len && setEntry(entry + n)}>{n}</button>
              ))}
            </div>
            <div className="load-actions">
              <button type="button" className="button button-quiet" onClick={() => setEntry(entry.slice(0, -1))} aria-label="Delete last digit">
                <Delete size={20} aria-hidden="true" />
              </button>
              <button type="button" className="button button-ink" onClick={submit} disabled={entry.length !== len}>Check</button>
            </div>
          </>
        )}
        {phase === "result" && latest && (
          <>
            <strong className="load-verdict round">{latest.ok ? "Held it." : "It slipped."}</strong>
            <p>It was <b>{latest.digits}</b>. You typed <b>{latest.entry}</b>.</p>
            {stage === 0 ? (
              <button type="button" className="button button-ink" onClick={() => begin(1)}>Now seven, with faster dots</button>
            ) : (
              <button type="button" className="button button-ink" onClick={() => { setResults([]); begin(0); }}>
                <RotateCcw size={17} aria-hidden="true" /> Start over
              </button>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}

export default function StressLab() {
  return (
    <LabShell lab="stress">
      <LabBanner
        lab="stress"
        title="Pressure changes your focus"
        subtitle="A little sharpens you. Too much takes your brain offline, and a real break brings it back. Feel the whole curve happen to you."
      />
      <LabBody>
        <PressureChamber />
        <LoadTest />
        <Facts
          items={[
            { value: "Up, then down", label: "on hard tasks, some pressure helps and too much hurts" },
            { value: "Fast", label: "is how quickly even mild stress can weaken your focus" },
            { value: "It reverses", label: "focus comes back once the pressure clears" },
          ]}
        />
        <Science
          intro="Under pressure, your prefrontal cortex gets flooded with noradrenaline and dopamine. That's the part right behind your forehead that plans and focuses. A little sharpens it. Too much hands control to faster, more reactive circuits: you rush, blank, and misread easy questions. When the chemicals clear, it comes back online."
          points={[
            { text: "Two stress chemicals, noradrenaline and dopamine, follow an inverted U in your prefrontal cortex. Too little or too much and working memory gets worse.", cite: "Arnsten, Nat Rev Neurosci 2009", url: "https://pubmed.ncbi.nlm.nih.gov/19455173/" },
            { text: "Even mild stress can quickly weaken the prefrontal cortex, especially when you can't control it.", cite: "Arnsten, Nat Rev Neurosci 2009", url: "https://pubmed.ncbi.nlm.nih.gov/19455173/" },
            { text: "The tipping point depends on the task. On easy ones, more pressure can keep helping.", cite: "Diamond et al., Neural Plast 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17641736/" },
            { text: "A month of real exam stress weakened attention control in students. A month after it ended, they were back to normal.", cite: "Liston et al., PNAS 2009", url: "https://pubmed.ncbi.nlm.nih.gov/19139412/" },
            { text: "31% of US teens said stress had left them feeling overwhelmed in the past month.", cite: "APA, Stress in America, surveyed August 2013", url: "https://www.apa.org/news/press/releases/2014/02/teen-stress" },
          ]}
          note="A game, not a diagnosis. If the pressure feels like too much for real, talk to someone you trust."
        />
      </LabBody>
    </LabShell>
  );
}
