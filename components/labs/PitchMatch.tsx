"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Volume2 } from "lucide-react";
import { Stage } from "@/components/labs/kit";
import { playTone, beep, type Tone } from "@/components/labs/audio";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

// ─── Pitch Match — hear a tone, rebuild it from memory ───────────────────────
// Perceive, recreate, get scored. Humans don't carry
// absolute pitch (even most musicians don't), so every round is a fight between
// your ear and your memory. The surface IS the instrument: touch it and it
// sings at wherever your finger is.

const ROUNDS = 5;
const F_MIN = 110; // A2
const OCTAVES = 3; // up to A5 (880 Hz)

const fracToFreq = (frac: number) => F_MIN * Math.pow(2, frac * OCTAVES);
const freqToFrac = (hz: number) => Math.log2(hz / F_MIN) / OCTAVES;
const tier = (score: number) => (score >= 65 ? "good" : score >= 30 ? "ok" : "off");
const cents = (guess: number, target: number) => Math.round(1200 * Math.log2(guess / target));
const roundScore = (c: number) => Math.max(0, Math.round(100 - Math.abs(c) / 6));

function grade(avg: number): string {
  if (avg >= 85) return "Scary good ear";
  if (avg >= 65) return "Solid ear";
  if (avg >= 40) return "In the neighborhood";
  return "Vibes only";
}

type Phase = "intro" | "listen" | "guess" | "reveal" | "results";

interface RoundResult {
  target: number;
  guess: number;
  off: number; // signed cents
  score: number;
}

export default function PitchMatch() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [round, setRound] = useState(0);
  const [target, setTarget] = useState(220);
  const [frac, setFrac] = useState(0.5);
  const [touched, setTouched] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [replaysLeft, setReplaysLeft] = useState(1);
  const [results, setResults] = useState<RoundResult[]>([]);

  const toneRef = useRef<Tone | null>(null);
  const surfRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const reduced = useReducedMotion();

  const stopTone = () => {
    toneRef.current?.stop();
    toneRef.current = null;
    setPlaying(false);
  };
  useEffect(() => () => { toneRef.current?.stop(); timers.current.forEach(clearTimeout); }, []);

  const newTarget = () => F_MIN * Math.pow(2, Math.random() * OCTAVES);

  const playTarget = (hz: number, ms = 1600) => {
    stopTone();
    setPlaying(true);
    toneRef.current = playTone(hz, 0.11);
    timers.current.push(window.setTimeout(() => stopTone(), ms));
  };

  const startRound = (n: number) => {
    const t = newTarget();
    setTarget(t);
    setRound(n);
    setFrac(0.5);
    setTouched(false);
    setReplaysLeft(1);
    setPhase("listen");
    playTarget(t);
    timers.current.push(window.setTimeout(() => setPhase("guess"), 1800));
  };

  const replay = () => {
    if (replaysLeft <= 0) return;
    setReplaysLeft((r) => r - 1);
    playTarget(target, 1100);
  };

  const guessHz = fracToFreq(frac);

  const setFromClientY = (clientY: number) => {
    const el = surfRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, 1 - (clientY - r.top) / r.height));
    setFrac(f);
    setTouched(true);
    toneRef.current?.setFreq(fracToFreq(f));
  };

  const onSurfaceDown = (e: React.PointerEvent) => {
    e.preventDefault();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* synthetic or stale pointer */ }
    stopTone();
    setFromClientY(e.clientY);
    // compute the fraction directly — state `frac` is still the old value here
    const el = surfRef.current;
    const rect = el?.getBoundingClientRect();
    const f = rect ? Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height)) : frac;
    toneRef.current = playTone(fracToFreq(f), 0.1);
    setPlaying(true);
    const move = (ev: PointerEvent) => setFromClientY(ev.clientY);
    const up = () => {
      stopTone();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const onSurfaceKey = (e: React.KeyboardEvent) => {
    const fine = 20 / (1200 * OCTAVES); // 20 cents as a fraction
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const d = (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? fine * 5 : fine);
      const f = Math.min(1, Math.max(0, frac + d));
      setFrac(f);
      setTouched(true);
      if (toneRef.current) toneRef.current.setFreq(fracToFreq(f));
      else beep(fracToFreq(f), 260, 0.1);
    } else if (e.key === " ") {
      e.preventDefault();
      if (playing) stopTone();
      else { toneRef.current = playTone(guessHz, 0.1); setPlaying(true); }
    } else if (e.key === "Enter" && touched) {
      e.preventDefault();
      lockIn();
    }
  };

  const lockIn = () => {
    stopTone();
    const off = cents(guessHz, target);
    setResults((r) => [...r, { target, guess: guessHz, off, score: roundScore(off) }]);
    setPhase("reveal");
  };

  const nextOrFinish = () => {
    stopTone();
    if (round + 1 >= ROUNDS) setPhase("results");
    else startRound(round + 1);
  };

  const restart = () => {
    stopTone();
    setResults([]);
    startRound(0);
  };

  const last = results[results.length - 1];
  const avg = results.length ? Math.round(results.reduce((a, b) => a + b.score, 0) / results.length) : 0;

  // The drawn wave gets tighter as the pitch goes up. toFixed keeps the server
  // and browser markup identical.
  const cycles = 2.5 + frac * 13;
  let wave = "M-60 60";
  for (let x = -60; x <= 660; x += 5)
    wave += `L${x} ${(60 - Math.sin((x / 600) * Math.PI * 2 * cycles) * 36).toFixed(2)}`;

  return (
    <Stage className="pitch">
      {(phase === "listen" || phase === "guess") && (
        <svg className={`pitch-wave ${playing && !reduced ? "is-playing" : ""}`} viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">
          <path d={wave} vectorEffect="non-scaling-stroke" />
        </svg>
      )}

      {phase === "intro" && (
        <div className="stage-center">
          <h2>Rebuild the pitch.</h2>
          <p>
            You&apos;ll hear one tone. Hold it in your head, then touch the screen and slide until it sounds the same.
            Almost nobody can name a note cold, so this is your ear against your memory.
          </p>
          <button type="button" className="button button-glow" onClick={() => { setResults([]); startRound(0); }}>
            <Play size={17} fill="currentColor" aria-hidden="true" /> Play the first tone
          </button>
          <p className="stage-note">Sound on. Headphones make it fairer.</p>
        </div>
      )}

      {phase === "listen" && (
        <div className="stage-center">
          <h2>Listen.</h2>
          <p>Tone {round + 1} of {ROUNDS}. Lock it into your memory.</p>
        </div>
      )}

      {phase === "guess" && (
        <div className="pitch-play">
          <div className="hud">
            <span>Tone {round + 1} of {ROUNDS}</span>
            <button type="button" className="pitch-replay" onClick={replay} disabled={replaysLeft <= 0}>
              <Volume2 size={18} aria-hidden="true" /> {replaysLeft > 0 ? "Hear it once more" : "No replays left"}
            </button>
          </div>
          <div
            ref={surfRef}
            className="pitch-surface"
            onPointerDown={onSurfaceDown}
            onKeyDown={onSurfaceKey}
            tabIndex={0}
            role="slider"
            aria-label="Pitch. Up is higher, down is lower. Space plays your guess, Enter locks it in."
            aria-valuemin={F_MIN}
            aria-valuemax={880}
            aria-valuenow={Math.round(guessHz)}
            aria-valuetext={`${guessHz.toFixed(0)} hertz`}
          >
            <i className="pitch-line" style={{ top: `${(1 - frac) * 100}%` }} />
            <div className={`pitch-read ${touched ? "" : "is-idle"}`}>
              <strong className="round">{guessHz.toFixed(0)} <small>Hz</small></strong>
              <span>{touched ? "Let go when it sounds right" : "Touch and slide up or down"}</span>
            </div>
          </div>
          <button type="button" className="button button-glow pitch-lock" onClick={lockIn} disabled={!touched}>Lock it in</button>
        </div>
      )}

      {phase === "reveal" && last && (
        <div className="stage-center">
          <strong className={`figure round is-${tier(last.score)}`}>{last.score}</strong>
          <p>{Math.abs(last.off) < 10 ? "Dead on." : `You were ${Math.abs(last.off)} cents ${last.off > 0 ? "too high" : "too low"}. A piano key is 100.`}</p>
          <div className="pitch-strip" aria-hidden="true">
            <i style={{ left: `${freqToFrac(last.target) * 100}%` }} />
            <i className="is-guess" style={{ left: `${freqToFrac(last.guess) * 100}%` }} />
          </div>
          <div className="pitch-pair">
            <button type="button" onClick={() => beep(last.target, 700, 0.11)}><Play size={15} fill="currentColor" aria-hidden="true" /> The tone, {Math.round(last.target)} Hz</button>
            <button type="button" className="is-guess" onClick={() => beep(last.guess, 700, 0.11)}><Play size={15} fill="currentColor" aria-hidden="true" /> Yours, {Math.round(last.guess)} Hz</button>
          </div>
          <button type="button" className="button button-glow" onClick={nextOrFinish}>{round + 1 >= ROUNDS ? "See your score" : "Next tone"}</button>
        </div>
      )}

      {phase === "results" && (
        <div className="stage-center">
          <strong className="figure round">{avg}</strong>
          <h2 className="stage-verdict">{grade(avg)}</h2>
          <ol className="pitch-scores" aria-label="Score for each tone">
            {results.map((r, i) => <li key={i} className={`round is-${tier(r.score)}`}>{r.score}</li>)}
          </ol>
          <p>Holding on to a pitch is hard. Even among music students, only about 1 in 25 has absolute pitch.</p>
          <button type="button" className="button button-glow" onClick={restart}><RotateCcw size={17} aria-hidden="true" /> Run it back</button>
        </div>
      )}
    </Stage>
  );
}
