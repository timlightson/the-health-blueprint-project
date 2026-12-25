"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Play, RotateCcw } from "lucide-react";
import { Panel, Segments, Stage } from "@/components/labs/kit";
import {
  type Sport,
  type Scenario,
  type LactateLevel,
  RECOVERY_CITATION,
} from "@/lib/sports-energy";

// ─── Shared three-engine exhibit, effort + intermittent ──────────────────────────

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const LAC_EFFORT: Record<LactateLevel, number> = { low: 0.3, med: 0.58, high: 0.82, extreme: 1.0 };
const LAC_INTER: Record<LactateLevel, number> = { low: 0.22, med: 0.5, high: 0.78, extreme: 1.0 };
const LAC_WORD: Record<LactateLevel, string> = { low: "low", med: "moderate", high: "high", extreme: "extreme" };

const REC = 300; // recovery window, sim seconds

const ENGINES = [
  { key: "phos" as const, name: "Phosphagen", sub: "ATP-PC", col: "#ff8a5c", ink: "#b13a0c", state: "left in the tank" },
  { key: "glyc" as const, name: "Glycolytic", sub: "anaerobic", col: "#ffc24d", ink: "#8d5200", state: "left in the tank" },
  { key: "aero" as const, name: "Aerobic", sub: "oxidative", col: "#7fe5c0", ink: "#0c7a50", state: "switched on" },
];

interface Sim {
  mode: "effort" | "intermittent";
  dt: number;
  mainLen: number;
  mainWall: number;
  recWall: number;
  series: { phos: number[]; glyc: number[]; aero: number[]; lac: number[]; dom: string[] };
  end: { phos: number; glyc: number; aero: number; lac: number };
  cycle?: number;
  work?: number;
  nCycles?: number;
}

function simulateEffort(sc: Scenario): Sim {
  const D = sc.duration, dt = 0.1, N = Math.round(D / dt);
  const ceil = clamp(0.1 + (sc.split.aero / 100) * 0.9, 0.1, 0.98);
  const lacTarget = LAC_EFFORT[sc.lactate];
  const phos: number[] = [], aero: number[] = [], lac: number[] = [], dom: string[] = [], pg: number[] = [];
  let totalWork = 0;
  for (let i = 0; i <= N; i++) {
    const t = Math.min(i * dt, D);
    const ph = clamp(1 - t / 11, 0, 1);
    const ae = 1 - Math.exp(-t / 35);
    const pP = Math.min(1, ph);
    let rem = 1 - pP;
    const pA = Math.min(rem, ae * ceil);
    rem -= pA;
    const pG = Math.max(0, rem);
    pg.push(pG);
    if (i > 0) totalWork += pG * dt;
    let d = "aero";
    if (pP >= pG && pP >= pA) d = "phos";
    else if (pG >= pA) d = "glyc";
    phos.push(ph); aero.push(ae); dom.push(d);
    lac.push(lacTarget * smoothstep(0, D * 0.9, t));
  }
  const floor = clamp(1 - sc.split.glyc / 55, 0.05, 0.97);
  const cap = totalWork > 0 ? totalWork / (1 - floor) : 1;
  const glyc: number[] = [];
  let cum = 0;
  for (let i = 0; i < pg.length; i++) {
    if (i > 0) cum += pg[i] * dt;
    glyc.push(clamp(1 - cum / cap, 0, 1));
  }
  const runWall = clamp(4 + (10 * (Math.log(D) - Math.log(10))) / (Math.log(1000) - Math.log(10)), 4, 14);
  return {
    mode: "effort", dt, mainLen: D, mainWall: runWall, recWall: 8,
    series: { phos, glyc, aero, lac, dom },
    end: { phos: phos[N], glyc: glyc[N], aero: aero[N], lac: lac[N] },
  };
}

function simulateIntermittent(sc: Scenario): Sim {
  const W = sc.work ?? 5, R = sc.rest ?? 30, cycle = W + R;
  const nCycles = clamp(Math.round(sc.duration / cycle), 6, 14);
  const segLen = nCycles * cycle;
  const dt = 0.2, N = Math.round(segLen / dt);
  const aeroBase = clamp(0.42 + (sc.split.aero / 100) * 0.52, 0.42, 0.95);
  const lacTarget = LAC_INTER[sc.lactate];
  const pRate = 0.3 / W, gRate = 0.32 / W;        // per-second drain during a burst
  const domWork = sc.split.phos >= sc.split.glyc ? "phos" : "glyc";
  const phos: number[] = [], glyc: number[] = [], aero: number[] = [], lac: number[] = [], dom: string[] = [];
  let p = 1, g = 1;
  for (let i = 0; i <= N; i++) {
    const t = i * dt;
    const cp = t % cycle;
    const inWork = cp < W;
    const ae = aeroBase * (1 - Math.exp(-t / 45));
    if (inWork) { p -= pRate * dt; g -= gRate * dt; }
    else { p += ((1 - p) / 40) * dt; g += ((1 - g) / 130) * dt; }
    p = clamp(p, 0, 1); g = clamp(g, 0, 1);
    // Lactate builds toward the cited level across the match, with a burst ripple.
    const env = lacTarget * (1 - Math.exp(-t / (segLen * 0.45)));
    const ripple = inWork ? 0.05 * lacTarget * (cp / W) : 0;
    phos.push(p); glyc.push(g); aero.push(ae);
    lac.push(clamp(env + ripple, 0, 1));
    dom.push(inWork ? domWork : "aero");
  }
  return {
    mode: "intermittent", dt, mainLen: segLen, mainWall: clamp(nCycles * 1.1, 8, 16), recWall: 7,
    series: { phos, glyc, aero, lac, dom },
    end: { phos: p, glyc: g, aero: aeroBase * (1 - Math.exp(-segLen / 45)), lac: lac[N] },
    cycle, work: W, nCycles,
  };
}

interface Frame { phase: "ready" | "main" | "rec"; phos: number; glyc: number; aero: number; lac: number; dom: string; inWork: boolean; burst: number }

function readFrame(sim: Sim, clock: number): Frame {
  if (clock <= sim.mainLen) {
    const idx = clock / sim.dt;
    const i0 = Math.floor(idx);
    const i1 = Math.min(sim.series.phos.length - 1, i0 + 1);
    const f = idx - i0;
    const lp = (a: number[]) => a[i0] + (a[i1] - a[i0]) * f;
    const inWork = sim.cycle ? clock % sim.cycle < (sim.work ?? 0) : false;
    return {
      phase: clock < 0.05 ? "ready" : "main",
      phos: lp(sim.series.phos), glyc: lp(sim.series.glyc), aero: lp(sim.series.aero), lac: lp(sim.series.lac),
      dom: sim.series.dom[Math.min(i0, sim.series.dom.length - 1)],
      inWork, burst: sim.cycle ? Math.floor(clock / sim.cycle) + 1 : 0,
    };
  }
  const td = clock - sim.mainLen;
  const e = sim.end;
  return {
    phase: "rec",
    phos: e.phos + (1 - e.phos) * (1 - Math.exp(-td / 40)),  // ~50% by 30s, ~99% by 3min
    glyc: e.glyc + (1 - e.glyc) * (1 - Math.exp(-td / 180)),
    aero: e.aero * Math.exp(-td / 60),
    lac: e.lac * Math.exp(-td / 240),                        // clears over minutes
    dom: "rec", inWork: false, burst: 0,
  };
}

function fmtMMSS(sec: number) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
}

function dominantLabel(split: { phos: number; glyc: number; aero: number }) {
  const e: [string, number][] = [["Phosphagen", split.phos], ["Glycolytic", split.glyc], ["Aerobic", split.aero]];
  e.sort((a, b) => b[1] - a[1]);
  return e[0][1] - e[1][1] <= 6 ? `${e[0][0]} and ${e[1][0]}, even` : e[0][0];
}

// ─── Component ──────────────────────────────────────────────────────────────────

export default function SportEngine({ sport }: { sport: Sport }) {
  const [scIdx, setScIdx] = useState(0);
  const sc = sport.scenarios[scIdx];
  const sim = useMemo(() => (sport.mode === "intermittent" ? simulateIntermittent(sc) : simulateEffort(sc)), [sc, sport.mode]);

  const [clock, setClock] = useState(0);
  const [playing, setPlaying] = useState(false);
  const clockRef = useRef(0);
  const lastRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const total = sim.mainLen + REC;
  const stop = () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); rafRef.current = null; };

  useEffect(() => { stop(); setPlaying(false); clockRef.current = 0; setClock(0); }, [scIdx, sport.id]);
  useEffect(() => () => stop(), []);

  const play = () => {
    stop();
    clockRef.current = 0; setClock(0); setPlaying(true); lastRef.current = 0;
    const tick = (ts: number) => {
      if (!lastRef.current) lastRef.current = ts;
      const dt = Math.min(0.05, (ts - lastRef.current) / 1000);
      lastRef.current = ts;
      let c = clockRef.current;
      c += c < sim.mainLen ? dt * (sim.mainLen / sim.mainWall) : dt * (REC / sim.recWall);
      if (c >= total) { clockRef.current = total; setClock(total); setPlaying(false); rafRef.current = null; return; }
      clockRef.current = c; setClock(c);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };
  const reset = () => { stop(); setPlaying(false); clockRef.current = 0; setClock(0); };

  const fr = readFrame(sim, clock);
  const levels: Record<string, number> = { phos: fr.phos, glyc: fr.glyc, aero: fr.aero };
  const lacPct = Math.round(clamp(fr.lac, 0, 1) * 100);
  let status: string;
  if (fr.phase === "ready") status = playing ? "On your marks" : "Ready";
  else if (fr.phase === "rec") status = `Recovering, ${fmtMMSS(clock - sim.mainLen)}`;
  else if (sim.mode === "intermittent") status = `Burst ${Math.min(fr.burst, sim.nCycles ?? 0)} of ${sim.nCycles}`;
  else status = `Running, ${fmtMMSS(clock)} of ${fmtMMSS(sim.mainLen)}`;

  const domEngine = ENGINES.find((e) => e.key === fr.dom);
  const nowCarrying = fr.phase === "rec" ? "Recovering" : domEngine ? domEngine.name : "Ready";
  const count = sport.scenarios.length;

  return (
    <>
      <Stage className="engine">
        {count > 1 && (
          <div className="engine-pick">
            <Segments
              label="Event"
              value={String(scIdx)}
              onChange={(i) => setScIdx(Number(i))}
              options={sport.scenarios.map((s, i) => ({ value: String(i), label: s.label }))}
            />
          </div>
        )}
        <div className="engine-top">
          <button type="button" className="button button-glow" onClick={playing ? reset : play}>
            {playing ? <RotateCcw size={18} aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
            {playing ? "Start over" : clock > 0 ? "Play again" : "Play"}
          </button>
          <p><b className="tabular-nums">{status}</b><span>{fr.phase === "main" ? `${nowCarrying} is carrying the load` : fr.phase === "rec" ? "Refilling" : "Press play to run it"}</span></p>
        </div>
        <div className="engine-tanks">
          {ENGINES.map((engine) => {
            const level = clamp(levels[engine.key], 0, 1);
            return (
              <div key={engine.key} className={fr.phase === "main" && fr.dom === engine.key ? "is-on" : ""}>
                <div className="tank"><i style={{ background: engine.col, transform: `translateY(${(1 - level) * 100}%)` }} /></div>
                <strong className="round">{Math.round(level * 100)}%</strong>
                <b>{engine.name}</b>
                <span>{engine.state}</span>
              </div>
            );
          })}
          <div>
            <div className="tank"><i style={{ background: "#ff7d9c", transform: `translateY(${(1 - clamp(fr.lac, 0, 1)) * 100}%)` }} /></div>
            <strong className="round">{lacPct}%</strong>
            <b>Lactate</b>
            <span>peaks {LAC_WORD[sc.lactate]}</span>
          </div>
        </div>
      </Stage>

      <Panel title="Where the energy comes from" note={sc.why} aside={<span className="engine-time">{sc.durationLabel}</span>}>
        <div className="split" aria-hidden="true">
          {ENGINES.map((engine) => <i key={engine.key} style={{ flexGrow: sc.split[engine.key], background: engine.col }} />)}
        </div>
        <dl className="trio">
          {ENGINES.map((engine) => (
            <div key={engine.key}><dd>{engine.name}</dd><dt style={{ color: engine.ink }}>{sc.split[engine.key]}%</dt></div>
          ))}
        </dl>
        <p className="aside engine-main">
          Main engine: <b>{dominantLabel(sc.split)}</b>.{" "}
          {sim.mode === "intermittent" && `Work and rest run about ${sc.work} seconds on, ${sc.rest} off. The aerobic engine refills the fast ones in between, which is why endurance helps you sprint late in a game. `}
          Our estimate, based on how long and how hard the effort is.
        </p>
        <p className="sources"><cite>{sc.citation}</cite></p>
      </Panel>

      <Panel
        title="Why rest matters"
        note="Let it play past the finish. Your phosphagen tank comes back about halfway in 30 seconds and most of the way in 3 to 5 minutes. Lactate takes longer. Your next hard effort starts from wherever you let it recover."
      >
        <p className="sources"><cite>{RECOVERY_CITATION}</cite></p>
      </Panel>
    </>
  );
}
