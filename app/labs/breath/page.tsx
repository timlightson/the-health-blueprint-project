"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { Facts, LabBanner, LabBody, LabShell, Panel, Science, Segments } from "@/components/labs/kit";
import { RollingNumber } from "@/components/ui/rolling-number";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

interface Phase {
  label: string;
  seconds: number;
  /** How full the lungs are at the end of the phase. */
  to: number;
}
type PatternId = "coherence" | "box" | "relax";

const PATTERNS: Record<PatternId, { name: string; pace: string; note: string; phases: Phase[] }> = {
  coherence: {
    name: "Even",
    pace: "6 breaths a minute",
    note: "Five seconds in, five seconds out. This is close to the pace researchers use most when they study how breathing changes heart rate.",
    phases: [
      { label: "Breathe in", seconds: 5, to: 1 },
      { label: "Breathe out", seconds: 5, to: 0 },
    ],
  },
  box: {
    name: "Box",
    pace: "3.75 breaths a minute",
    note: "Four seconds in, hold for four, four out, hold for four. One trip around the box takes 16 seconds.",
    phases: [
      { label: "Breathe in", seconds: 4, to: 1 },
      { label: "Hold", seconds: 4, to: 1 },
      { label: "Breathe out", seconds: 4, to: 0 },
      { label: "Hold", seconds: 4, to: 0 },
    ],
  },
  relax: {
    name: "4-7-8",
    pace: "3.2 breaths a minute",
    note: "Four in, hold for seven, eight out. The hold is long. If it feels bad, skip it and breathe normally.",
    phases: [
      { label: "Breathe in", seconds: 4, to: 1 },
      { label: "Hold", seconds: 7, to: 1 },
      { label: "Breathe out", seconds: 8, to: 0 },
    ],
  },
};
const ORDER = Object.keys(PATTERNS) as PatternId[];

const glide = (n: number) => 0.5 - 0.5 * Math.cos(Math.PI * n);

/** Where a pattern is, a given number of seconds after it started. */
function locate(phases: Phase[], elapsed: number) {
  const length = phases.reduce((sum, phase) => sum + phase.seconds, 0);
  let left = elapsed % length;
  let index = 0;
  while (left >= phases[index].seconds) left -= phases[index++].seconds;
  const phase = phases[index];
  const from = phases[(index + phases.length - 1) % phases.length].to;
  return {
    index,
    label: phase.label,
    remaining: Math.ceil(phase.seconds - left),
    fill: from + (phase.to - from) * glide(left / phase.seconds),
    cycles: Math.floor(elapsed / length),
  };
}

export default function BreathLab() {
  const reduced = useReducedMotion();
  const [patternId, setPatternId] = useState<PatternId>("coherence");
  const [elapsed, setElapsed] = useState<number | null>(null);
  const timer = useRef(0);

  const pattern = PATTERNS[patternId];
  const now = elapsed === null ? null : locate(pattern.phases, elapsed);

  const stop = useCallback(() => {
    clearInterval(timer.current);
    setElapsed(null);
  }, []);
  useEffect(() => () => clearInterval(timer.current), []);

  const start = () => {
    clearInterval(timer.current);
    const began = performance.now();
    setElapsed(0);
    // Read the clock every time, so a slow tab never drifts off the count.
    timer.current = window.setInterval(() => setElapsed((performance.now() - began) / 1000), 80);
  };

  return (
    <LabShell lab="breath" badge={now ? { text: `${now.cycles} done` } : undefined}>
      <LabBanner
        lab="breath"
        tall
        title="The one system you can steer"
        subtitle="Your body breathes on autopilot, but it also lets you take the wheel. Pick a rhythm and breathe with the lungs."
        value={now ? (reduced ? 0.5 : now.fill) : undefined}
        reading={
          now ? (
            <span className="breath-now round">
              {now.label} <RollingNumber value={now.remaining} />
            </span>
          ) : (
            pattern.pace
          )
        }
      >
        <div className="breath-controls">
          <Segments
            label="Breathing pattern"
            value={patternId}
            onChange={(id) => {
              stop();
              setPatternId(id);
            }}
            options={ORDER.map((id) => ({ value: id, label: PATTERNS[id].name }))}
          />
          <div className="breath-steps" aria-hidden="true">
            {pattern.phases.map((phase, i) => (
              <span
                key={i}
                className={now?.index === i ? "is-now" : ""}
                style={{ flexGrow: phase.seconds }}
              >
                {phase.label.replace("Breathe ", "")} {phase.seconds}
              </span>
            ))}
          </div>
          <button type="button" className="button button-ink" onClick={now ? stop : start}>
            {now ? <Square size={16} fill="currentColor" aria-hidden="true" /> : <Play size={17} fill="currentColor" aria-hidden="true" />}
            {now ? "Stop" : "Start breathing"}
          </button>
        </div>
      </LabBanner>

      <LabBody>
        <Panel title={`Why ${pattern.name === "4-7-8" ? "4-7-8" : pattern.name.toLowerCase()} breathing?`} note={pattern.note}>
          <p className="aside">
            If you feel dizzy, strained or short of breath, stop and breathe normally. This is a pacing tool, not therapy.
          </p>
        </Panel>
        <Facts
          items={[
            { value: "~6/min", label: "the pace researchers study most for heart-rate variability" },
            { value: "In: faster", label: "your heart speeds up a little on every inhale" },
            { value: "Out: slower", label: "and eases off on every exhale" },
          ]}
        />
        <Science
          intro="Your heart rate usually rises when you breathe in and falls when you breathe out. The name for it is respiratory sinus arrhythmia. Slow, paced breathing makes that swing bigger in many people, though how much, and which pace feels best, differs from person to person."
          points={[
            { text: "Breathing near 6 breaths a minute is the pace heart-rate-variability biofeedback is built around.", cite: "Lehrer & Gevirtz, Front Psychol 2014", url: "https://pubmed.ncbi.nlm.nih.gov/25101026/" },
            { text: "Reviews link slow breathing practices to changes in the autonomic nervous system and in how people feel.", cite: "Zaccaro et al., Front Hum Neurosci 2018", url: "https://pubmed.ncbi.nlm.nih.gov/30245619/" },
            { text: "How your body responds depends on the rate, the depth, and you.", cite: "Russo et al., Breathe 2017", url: "https://pubmed.ncbi.nlm.nih.gov/29209423/" },
          ]}
        />
      </LabBody>
    </LabShell>
  );
}
